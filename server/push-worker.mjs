// Reliable batch announcement notification delivery worker & lifecycle controller.
//
// Accurate state meanings (never conflated):
//   - queued            : saved in outbox, waiting for worker dispatch
//   - retry             : transient error (5xx / 429 / offline), scheduled with exponential backoff
//   - provider_accepted : accepted by Web Push endpoint or Expo Push Service (NOT yet confirmed on device)
//   - receipt_ok        : Expo Push receipt confirmed handoff to FCM/APNs (still distinct from device-observed)
//   - observed          : device/app explicitly acknowledged receiving or opening the notice (POST /api/push-ack)
//   - expired           : provider reported 404/410 Gone or DeviceNotRegistered -> subscription deactivated
//   - failed            : permanent provider error or retry limit exhausted
//   - cancelled         : revoked membership, muted group, logout, or shared-phone reassignment before dispatch

import { hasPaperBatchAccess } from "./papers.mjs";
import { createConfiguredPushAdapter } from "./push-adapters.mjs";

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
  if (s.startsWith("ExponentPushToken[") || s.startsWith("ExpoPushToken[")) {
    const prefix = s.slice(0, s.indexOf("[") + 1);
    const inner = s.slice(s.indexOf("[") + 1, -1);
    const tail = inner.length > 4 ? inner.slice(-4) : "****";
    return `${prefix}…${tail}]`;
  }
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
        provider, status, attempts, max_attempts, next_retry_at
      )
      values(
        ${dedupeKey}, ${notificationId}, ${sub.id}, ${sub.account},
        ${groupId}, ${messageId}, ${sub.platform}, ${sub.endpoint},
        ${title}, ${body}, ${link},
        ${process.env.IA_PUSH_MODE === "live" ? (sub.platform === "web" ? "webpush" : "expo") : "local"},
        'queued', 0, 3, now()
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
 * Local simulated adapter (default for dev/tests; never sends external network requests).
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
      return { status: "accepted", provider: "local" };
    },
    async fetchReceipts() {
      return {};
    },
  };
}

/**
 * Processes due queued/retry push_delivery_job rows with just-in-time access, mute, and ownership rechecks.
 */
export async function processPushDeliveryQueue(
  sql,
  {
    adapter = createConfiguredPushAdapter(),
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
        where j.status in ('queued', 'retry')
        order by j.id asc
        limit ${limit}
      `
    : await sql`
        select j.*, g.paper_batch, a.role as recipient_role, a.verified as recipient_verified
        from push_delivery_job j
        join batch_group g on g.id = j.group_id
        join account a on a.id = j.recipient
        where j.status in ('queued', 'retry')
          and j.next_retry_at <= now()
        order by j.id asc
        limit ${limit}
      `;

  const stats = {
    processed: 0,
    accepted: 0,
    delivered: 0, // alias kept equal to accepted for backwards compatibility
    retried: 0,
    failed: 0,
    expired: 0,
    cancelled: 0,
  };

  for (const job of jobs) {
    stats.processed += 1;

    // 1. Recheck active subscription & exact recipient ownership (shared phone & logout guard)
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

    // 3. Recheck batch membership right before delivery (blocks removed/revoked members!)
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
    const provider = String(outcome?.provider || job.provider || "local").slice(0, 32);
    const ticketId = typeof outcome?.ticketId === "string" ? outcome.ticketId.slice(0, 120) : "";

    if (outcome?.status === "accepted" || outcome?.status === "ok") {
      const receiptStatus = provider === "expo" && ticketId ? "pending" : "";
      await sql`
        update push_delivery_job
        set status = 'provider_accepted',
            provider = ${provider},
            provider_ticket_id = ${ticketId},
            receipt_status = ${receiptStatus},
            attempts = ${nextAttempts},
            last_error = '',
            accepted_at = now(),
            delivered_at = now(),
            updated_at = now()
        where id = ${job.id}
      `;
      stats.accepted += 1;
      stats.delivered += 1;
    } else if (outcome?.status === "expired") {
      await sql`
        update push_delivery_job
        set status = 'expired',
            provider = ${provider},
            attempts = ${nextAttempts},
            last_error = ${safeErr || "subscription_expired"},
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
        set status = 'retry',
            provider = ${provider},
            attempts = ${nextAttempts},
            last_error = ${safeErr || "transient_delivery_error"},
            next_retry_at = ${nextRetry},
            updated_at = now()
        where id = ${job.id}
      `;
      stats.retried += 1;
    } else {
      await sql`
        update push_delivery_job
        set status = 'failed',
            provider = ${provider},
            attempts = ${nextAttempts},
            last_error = ${safeErr || "delivery_failed"},
            updated_at = now()
        where id = ${job.id}
      `;
      stats.failed += 1;
    }
  }

  return stats;
}

/**
 * Polls provider delivery receipts (e.g. Expo Push getReceipts) for accepted jobs with pending tickets.
 * Updates jobs accurately to `receipt_ok`, `expired` (deactivating subscription), or `failed`.
 */
export async function pollExpoPushReceipts(
  sql,
  { adapter = createConfiguredPushAdapter(), limit = 100 } = {},
) {
  const pendingJobs = await sql`
    select id, subscription_id, provider_ticket_id
    from push_delivery_job
    where status = 'provider_accepted'
      and provider = 'expo'
      and receipt_status = 'pending'
      and provider_ticket_id <> ''
    order by id asc
    limit ${limit}
  `;

  const stats = { checked: pendingJobs.length, receipt_ok: 0, expired: 0, failed: 0, pending: 0 };
  if (!pendingJobs.length || typeof adapter.fetchReceipts !== "function") {
    return stats;
  }

  const ticketIds = pendingJobs.map((j) => j.provider_ticket_id);
  const receipts = await adapter.fetchReceipts(ticketIds);

  for (const job of pendingJobs) {
    const rec = receipts[job.provider_ticket_id];
    if (!rec) {
      stats.pending += 1;
      continue;
    }
    if (rec.status === "ok") {
      await sql`
        update push_delivery_job
        set status = 'receipt_ok',
            receipt_status = 'ok',
            receipt_checked_at = now(),
            updated_at = now()
        where id = ${job.id}
      `;
      stats.receipt_ok += 1;
    } else if (rec.status === "expired") {
      const err = String(rec.error || "DeviceNotRegistered").slice(0, 200);
      await sql`
        update push_delivery_job
        set status = 'expired',
            receipt_status = 'error',
            last_error = ${err},
            receipt_checked_at = now(),
            updated_at = now()
        where id = ${job.id}
      `;
      if (job.subscription_id) {
        await sql`
          update push_subscription
          set active = false, last_error = ${err}, updated_at = now()
          where id = ${job.subscription_id}
        `;
      }
      stats.expired += 1;
    } else if (rec.status === "retry") {
      stats.pending += 1;
    } else {
      const err = String(rec.error || "expo_receipt_error").slice(0, 200);
      await sql`
        update push_delivery_job
        set status = 'failed',
            receipt_status = 'error',
            last_error = ${err},
            receipt_checked_at = now(),
            updated_at = now()
        where id = ${job.id}
      `;
      stats.failed += 1;
    }
  }

  return stats;
}

/**
 * Marks accepted/receipt-confirmed push jobs as `observed` once the device/app acknowledges opening or receiving them.
 */
export async function markPushJobObserved(sql, { accountId, messageId = null, jobId = null }) {
  if (jobId) {
    const rows = await sql`
      update push_delivery_job
      set status = 'observed',
          observed_at = coalesce(observed_at, now()),
          updated_at = now()
      where id = ${jobId}
        and recipient = ${accountId}
        and status in ('provider_accepted', 'receipt_ok')
      returning id
    `;
    return { observed: rows.length };
  }
  if (messageId) {
    const rows = await sql`
      update push_delivery_job
      set status = 'observed',
          observed_at = coalesce(observed_at, now()),
          updated_at = now()
      where message_id = ${messageId}
        and recipient = ${accountId}
        and status in ('provider_accepted', 'receipt_ok')
      returning id
    `;
    return { observed: rows.length };
  }
  return { observed: 0 };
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
        and status in ('queued', 'retry')
    `;
  }
  return { deactivated: ids.length };
}

// Guarded background worker singleton for server runtime (auto-disabled under Vitest unless started explicitly)
let workerTimer = null;
let workerRunning = false;

export function startPushDeliveryWorker(sql, { intervalMs = Number(process.env.IA_PUSH_WORKER_INTERVAL_MS || 15000) } = {}) {
  if (workerTimer || process.env.VITEST) return false;
  const safeInterval = Math.max(2000, Math.min(300_000, Number(intervalMs) || 15000));
  workerTimer = setInterval(async () => {
    if (workerRunning) return;
    workerRunning = true;
    try {
      const adapter = createConfiguredPushAdapter();
      await processPushDeliveryQueue(sql, { adapter, limit: 50 });
      if (process.env.IA_PUSH_MODE === "live") {
        await pollExpoPushReceipts(sql, { adapter, limit: 100 });
      }
    } catch {
      // Non-fatal background worker error; retried on next tick
    } finally {
      workerRunning = false;
    }
  }, safeInterval);
  if (typeof workerTimer.unref === "function") workerTimer.unref();
  return true;
}

export function stopPushDeliveryWorker() {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}

export function triggerPushDeliverySoon(sql) {
  if (process.env.VITEST || process.env.IA_PUSH_AUTO_DISPATCH === "0") return;
  setTimeout(async () => {
    if (workerRunning) return;
    workerRunning = true;
    try {
      await processPushDeliveryQueue(sql, { adapter: createConfiguredPushAdapter(), limit: 50 });
    } catch {
      // Handled by periodic retry loop
    } finally {
      workerRunning = false;
    }
  }, 50);
}
