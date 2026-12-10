// Reliable batch announcement notification delivery worker & adapters.
// - Strictly keeps lock-screen payloads neutral (no private message body, marks, or student names).
// - Enforces duplicate prevention via UNIQUE dedupe_key.
// - Rechecks batch membership, mute preference, and active device ownership right before dispatch.
// - Handles transient offline failures with bounded retries and deactivates expired subscriptions (404/410).
// - External Web Push VAPID / FCM / APNs sends remain disabled in local mode until owner configures credentials.

import { hasPaperBatchAccess } from "./papers.mjs";

export const NEUTRAL_LOCKSCREEN_TITLE = "Integral Academy";

export function neutralLockscreenBody(pinned = false) {
  return pinned
    ? "New pinned batch notice — open Integral Academy to read."
    : "New batch announcement — open Integral Academy to read.";
}

export function buildNoticeTargetLink(groupId, messageId) {
  return `/messages?group=${Number(groupId)}&notice=${Number(messageId)}`;
}

export function maskEndpoint(endpoint) {
  const s = String(endpoint || "");
  if (s.length <= 24) return s.replace(/[A-Za-z0-9_-]{8,}$/, "…");
  try {
    const u = new URL(s);
    const tail = u.pathname.slice(-6);
    return `${u.origin}/…${tail}`;
  } catch {
    return `${s.slice(0, 12)}…${s.slice(-6)}`;
  }
}

/**
 * Enqueues push delivery jobs for all active subscriptions of eligible, non-muted recipients.
 * Duplicate calls for the same (message, recipient, subscription) are idempotent via dedupe_key.
 */
export async function enqueueBatchNoticeDeliveries(
  sql,
  { groupId, messageId, pinned, notificationsByRecipient },
) {
  const recipientIds = [...notificationsByRecipient.keys()];
  if (!recipientIds.length) return { enqueued: 0, skippedDuplicates: 0 };

  const subs = await sql`
    select id, account, endpoint, platform
    from push_subscription
    where account = any(${recipientIds})
      and active = true
  `;

  let enqueued = 0;
  let skippedDuplicates = 0;
  const title = NEUTRAL_LOCKSCREEN_TITLE;
  const body = neutralLockscreenBody(pinned);
  const link = buildNoticeTargetLink(groupId, messageId);

  for (const sub of subs) {
    const notificationId = notificationsByRecipient.get(String(sub.account)) ?? null;
    const dedupeKey = `notice:${messageId}:acct:${sub.account}:sub:${sub.id}`;
    const inserted = await sql`
      insert into push_delivery_job(
        dedupe_key, notification_id, subscription_id, recipient,
        group_id, message_id, platform, endpoint,
        neutral_title, neutral_body, target_link,
        status, attempts, max_attempts, next_retry_at
      )
      values(
        ${dedupeKey}, ${notificationId}, ${sub.id}, ${sub.account},
        ${groupId}, ${messageId}, ${sub.platform}, ${sub.endpoint},
        ${title}, ${body}, ${link},
        'pending', 0, 3, now()
      )
      on conflict (dedupe_key) do nothing
      returning id
    `;
    if (inserted.length > 0) enqueued += 1;
    else skippedDuplicates += 1;
  }

  return { enqueued, skippedDuplicates };
}

/**
 * Default local adapter for development & tests: simulates delivery safely without external network calls.
 * Supports configuring IA_PUSH_MODE=local (default). Real VAPID / FCM / APNs requires explicit owner config.
 */
export function createLocalSimulatedPushAdapter(deliveredSink = []) {
  return {
    name: "local-simulated",
    async send(job) {
      const payload = {
        jobId: Number(job.id),
        platform: job.platform,
        endpoint: job.endpoint,
        title: job.neutral_title,
        body: job.neutral_body,
        data: {
          groupId: Number(job.group_id),
          messageId: Number(job.message_id),
          url: job.target_link,
        },
      };
      deliveredSink.push(payload);
      return { status: "ok" };
    },
  };
}

/**
 * Processes due pending/retry push_delivery_job rows with just-in-time access, mute, and ownership rechecks.
 * Adapter.send(job) must return:
 *   - { status: "ok" }
 *   - { status: "retry", error?: string }    // transient (offline device, timeout, 5xx)
 *   - { status: "expired", error?: string }  // 404/410 Gone or DeviceNotRegistered -> deactivates subscription
 *   - { status: "failed", error?: string }   // permanent failure
 */
export async function processPushDeliveryQueue(
  sql,
  {
    adapter = createLocalSimulatedPushAdapter(),
    limit = 50,
    ignoreBackoff = false,
    retryBaseMs = 30_000,
  } = {},
) {
  const jobs = ignoreBackoff
    ? await sql`
        select j.*, g.paper_batch, a.role as recipient_role, a.verified as recipient_verified
        from push_delivery_job j
        join batch_group g on g.id = j.group_id
        join account a on a.id = j.recipient
        where j.status in ('pending', 'retry')
        order by j.id asc
        limit ${limit}
      `
    : await sql`
        select j.*, g.paper_batch, a.role as recipient_role, a.verified as recipient_verified
        from push_delivery_job j
        join batch_group g on g.id = j.group_id
        join account a on a.id = j.recipient
        where j.status in ('pending', 'retry')
          and j.next_retry_at <= now()
        order by j.id asc
        limit ${limit}
      `;

  const stats = {
    processed: 0,
    delivered: 0,
    retried: 0,
    failed: 0,
    expired: 0,
    cancelled: 0,
  };

  for (const job of jobs) {
    stats.processed += 1;

    // 1. Recheck active subscription & exact recipient ownership (protects shared phones & logouts!)
    if (!job.subscription_id) {
      await sql`
        update push_delivery_job
        set status = 'cancelled', last_error = 'subscription_removed', updated_at = now()
        where id = ${job.id}
      `;
      stats.cancelled += 1;
      continue;
    }
    const [sub] = await sql`
      select id, account, active, endpoint, platform, p256dh, auth
      from push_subscription
      where id = ${job.subscription_id}
    `;
    if (!sub || !sub.active || String(sub.account) !== String(job.recipient)) {
      await sql`
        update push_delivery_job
        set status = 'cancelled', last_error = 'subscription_inactive_or_reassigned', updated_at = now()
        where id = ${job.id}
      `;
      stats.cancelled += 1;
      continue;
    }

    // 2. Recheck mute preference right before delivery
    const [pref] = await sql`
      select muted from group_member_pref
      where group_id = ${job.group_id} and account = ${job.recipient}
    `;
    if (pref?.muted) {
      await sql`
        update push_delivery_job
        set status = 'cancelled', last_error = 'muted', updated_at = now()
        where id = ${job.id}
      `;
      stats.cancelled += 1;
      continue;
    }

    // 3. Recheck batch membership right before delivery (blocks members removed/revoked before send!)
    const isAdminRecipient = ["owner", "admin"].includes(job.recipient_role);
    const allowed =
      Boolean(job.recipient_verified) &&
      (isAdminRecipient || (await hasPaperBatchAccess(sql, job.recipient, job.paper_batch)));
    if (!allowed) {
      await sql`
        update push_delivery_job
        set status = 'cancelled', last_error = 'membership_revoked', updated_at = now()
        where id = ${job.id}
      `;
      stats.cancelled += 1;
      continue;
    }

    // 4. Dispatch via configured adapter (never passing raw secrets into logs)
    let outcome;
    try {
      outcome = await adapter.send({
        ...job,
        p256dh: sub.p256dh,
        auth: sub.auth,
      });
    } catch (err) {
      outcome = { status: "retry", error: err instanceof Error ? err.message : "adapter_error" };
    }

    const nextAttempts = Number(job.attempts || 0) + 1;
    const maxAttempts = Number(job.max_attempts || 3);
    const safeErr = String(outcome?.error || "").slice(0, 200);

    if (outcome?.status === "ok") {
      await sql`
        update push_delivery_job
        set status = 'delivered', attempts = ${nextAttempts}, last_error = '',
            delivered_at = now(), updated_at = now()
        where id = ${job.id}
      `;
      stats.delivered += 1;
    } else if (outcome?.status === "expired") {
      await sql`
        update push_delivery_job
        set status = 'expired', attempts = ${nextAttempts}, last_error = ${safeErr || "subscription_expired"},
            updated_at = now()
        where id = ${job.id}
      `;
      await sql`
        update push_subscription
        set active = false, last_error = ${safeErr || "subscription_expired"}, updated_at = now()
        where id = ${sub.id}
      `;
      stats.expired += 1;
    } else if (outcome?.status === "retry" && nextAttempts < maxAttempts) {
      const backoffMs = retryBaseMs * Math.pow(2, nextAttempts - 1);
      const nextRetry = new Date(Date.now() + backoffMs);
      await sql`
        update push_delivery_job
        set status = 'retry', attempts = ${nextAttempts},
            last_error = ${safeErr || "transient_delivery_error"},
            next_retry_at = ${nextRetry}, updated_at = now()
        where id = ${job.id}
      `;
      stats.retried += 1;
    } else {
      await sql`
        update push_delivery_job
        set status = 'failed', attempts = ${nextAttempts},
            last_error = ${safeErr || "delivery_failed"}, updated_at = now()
        where id = ${job.id}
      `;
      stats.failed += 1;
    }
  }

  return stats;
}

/**
 * Cleans up push subscriptions and cancels pending deliveries on logout or explicit unsubscribe.
 */
export async function cleanupPushForLogout(sql, { accountId, sessionHash = "", deviceId = "", endpoint = "" }) {
  const matchedIds = new Set();
  if (sessionHash) {
    const rows = await sql`
      update push_subscription
      set active = false, session_hash = '', last_error = 'logged_out', updated_at = now()
      where session_hash = ${sessionHash}
      returning id
    `;
    for (const r of rows) matchedIds.add(Number(r.id));
  }
  if (deviceId && accountId) {
    const rows = await sql`
      update push_subscription
      set active = false, session_hash = '', last_error = 'logged_out', updated_at = now()
      where account = ${accountId} and device_id = ${deviceId}
      returning id
    `;
    for (const r of rows) matchedIds.add(Number(r.id));
  }
  if (endpoint && accountId) {
    const rows = await sql`
      update push_subscription
      set active = false, session_hash = '', last_error = 'logged_out', updated_at = now()
      where account = ${accountId} and endpoint = ${endpoint}
      returning id
    `;
    for (const r of rows) matchedIds.add(Number(r.id));
  }
  const ids = [...matchedIds];
  if (ids.length > 0) {
    await sql`
      update push_delivery_job
      set status = 'cancelled', last_error = 'logged_out', updated_at = now()
      where subscription_id = any(${ids})
        and status in ('pending', 'retry')
    `;
  }
  return { deactivated: ids.length };
}
