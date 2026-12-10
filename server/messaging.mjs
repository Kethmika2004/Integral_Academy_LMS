import { Problem, cookieHash, requireValue, text } from "./accounts.mjs";
import { hasPaperBatchAccess } from "./papers.mjs";
import {
  buildNoticeTargetLink,
  cleanupPushForLogout,
  enqueueBatchNoticeDeliveries,
  markPushJobObserved,
  maskEndpoint,
  pollExpoPushReceipts,
  processPushDeliveryQueue,
  triggerPushDeliverySoon,
} from "./push-worker.mjs";
import { getPushTransportConfig } from "./push-adapters.mjs";

const posId = (v) => {
  const n = Number(v);
  requireValue(Number.isSafeInteger(n) && n > 0);
  return n;
};

async function canAccessGroup(sql, group, user) {
  if (["owner", "admin"].includes(user.role)) return true;
  return await hasPaperBatchAccess(sql, user.id, group.paper_batch);
}

export async function messagingAction(sql, action, b, user, req = null) {
  const isAdmin = ["owner", "admin"].includes(user.role);

  if (action === "groups-data") {
    const groups = isAdmin
      ? await sql`
          select
            g.id, g.paper_batch, g.name, g.mode, g.created,
            pb.title as batch_title,
            coalesce(pref.muted, false) as muted,
            coalesce(pref.last_read_id, 0)::int as last_read_id,
            (select count(*)::int from group_message gm where gm.group_id = g.id and gm.id > coalesce(pref.last_read_id, 0) and gm.author <> ${user.id}) as unread_count,
            (select body from group_message gm where gm.group_id = g.id order by gm.id desc limit 1) as last_message,
            (select created from group_message gm where gm.group_id = g.id order by gm.id desc limit 1) as last_at
          from batch_group g
          join paper_batch pb on pb.id = g.paper_batch
          left join group_member_pref pref on pref.group_id = g.id and pref.account = ${user.id}
          order by g.id desc
        `
      : await sql`
          select
            g.id, g.paper_batch, g.name, g.mode, g.created,
            pb.title as batch_title,
            coalesce(pref.muted, false) as muted,
            coalesce(pref.last_read_id, 0)::int as last_read_id,
            (select count(*)::int from group_message gm where gm.group_id = g.id and gm.id > coalesce(pref.last_read_id, 0) and gm.author <> ${user.id}) as unread_count,
            (select body from group_message gm where gm.group_id = g.id order by gm.id desc limit 1) as last_message,
            (select created from group_message gm where gm.group_id = g.id order by gm.id desc limit 1) as last_at
          from batch_group g
          join paper_batch pb on pb.id = g.paper_batch
          left join group_member_pref pref on pref.group_id = g.id and pref.account = ${user.id}
          where exists(
            select 1 from paper_batch_access pba
            where pba.student = ${user.id} and pba.paper_batch = g.paper_batch and pba.status = 'approved'
          )
          or exists(
            select 1 from access_grant ag
            join month m on m.id = ag.month
            where pb.bundled_month is not null
              and ag.month = pb.bundled_month
              and ag.student = ${user.id}
              and not ag.revoked
              and (now() at time zone 'Asia/Colombo')::date between m.starts and m.ends
          )
          order by g.id desc
        `;
    return {
      groups: groups.map((g) => ({
        ...g,
        unread_count: Number(g.unread_count || 0),
        muted: Boolean(g.muted),
      })),
    };
  }

  if (action === "group-messages") {
    const groupId = posId(b.group_id);
    const since = b.since ? Number(b.since) : 0;
    const [group] = await sql`
      select g.*, pb.title as batch_title
      from batch_group g
      join paper_batch pb on pb.id = g.paper_batch
      where g.id = ${groupId}
    `;
    requireValue(group, 404, "missing");
    requireValue(await canAccessGroup(sql, group, user), 403, "denied");

    const messages = await sql`
      select
        m.id, m.group_id, m.body, m.pinned, m.created,
        a.name as author_name, a.role as author_role,
        (m.author = ${user.id}) as is_mine
      from group_message m
      join account a on a.id = m.author
      where m.group_id = ${groupId} and m.id > ${Number.isSafeInteger(since) && since >= 0 ? since : 0}
      order by m.id asc
      limit 200
    `;
    const pinned = await sql`
      select m.id, m.body, m.created, a.name as author_name
      from group_message m
      join account a on a.id = m.author
      where m.group_id = ${groupId} and m.pinned = true
      order by m.id desc
    `;

    // Mark messages as read when fetching full thread (unless peek=1)
    if (b.peek !== "1") {
      const [latest] = await sql`select coalesce(max(id), 0)::int as max_id from group_message where group_id = ${groupId}`;
      const maxId = Number(latest?.max_id || 0);
      await sql`
        insert into group_member_pref(group_id, account, last_read_id)
        values(${groupId}, ${user.id}, ${maxId})
        on conflict (group_id, account)
        do update set last_read_id = greatest(group_member_pref.last_read_id, excluded.last_read_id)
      `;
    }

    const [pref] = await sql`
      select muted from group_member_pref where group_id = ${groupId} and account = ${user.id}
    `;

    const highlightedNoticeId =
      b.notice && Number.isSafeInteger(Number(b.notice)) && Number(b.notice) > 0
        ? Number(b.notice)
        : null;

    return {
      group: {
        id: group.id,
        name: group.name,
        mode: group.mode,
        batch_title: group.batch_title,
        paper_batch: group.paper_batch,
        muted: Boolean(pref?.muted),
        can_post: isAdmin || group.mode === "discussion",
      },
      highlighted_notice_id: highlightedNoticeId,
      pinned,
      messages,
    };
  }

  if (action === "group-send") {
    const groupId = posId(b.group_id);
    const body = text(b.body, 2000);
    const pinned = isAdmin && Boolean(b.pinned);
    const [group] = await sql`select * from batch_group where id = ${groupId}`;
    requireValue(group, 404, "missing");
    requireValue(await canAccessGroup(sql, group, user), 403, "denied");
    if (group.mode === "announcement") {
      requireValue(isAdmin, 403, "denied");
    }

    const [created] = await sql`
      insert into group_message(group_id, author, body, pinned)
      values(${groupId}, ${user.id}, ${body}, ${pinned})
      returning id
    `;

    // Update sender's own last_read_id
    await sql`
      insert into group_member_pref(group_id, account, last_read_id)
      values(${groupId}, ${user.id}, ${created.id})
      on conflict (group_id, account)
      do update set last_read_id = greatest(group_member_pref.last_read_id, excluded.last_read_id)
    `;

    // Notify active, non-muted group members (excluding sender)
    const recipients = await sql`
      select a.id
      from account a
      left join group_member_pref pref on pref.group_id = ${groupId} and pref.account = a.id
      where a.verified and a.id <> ${user.id}
        and coalesce(pref.muted, false) = false
        and (
          a.role in ('owner', 'admin')
          or exists(
            select 1 from paper_batch_access pba
            where pba.student = a.id and pba.paper_batch = ${group.paper_batch} and pba.status = 'approved'
          )
          or exists(
            select 1 from paper_batch pb
            join access_grant ag on ag.month = pb.bundled_month
            join month m on m.id = ag.month
            where pb.id = ${group.paper_batch}
              and pb.bundled_month is not null
              and ag.student = a.id
              and not ag.revoked
              and (now() at time zone 'Asia/Colombo')::date between m.starts and m.ends
          )
        )
    `;

    const targetLink = buildNoticeTargetLink(groupId, created.id);
    const notificationsByRecipient = new Map();
    for (const r of recipients) {
      const [notif] = await sql`
        insert into notification(recipient, kind, title, body, link, group_id, message_id)
        values(
          ${r.id},
          'group_message',
          ${group.name + (pinned ? " · Pinned notice" : "")},
          ${body.slice(0, 140)},
          ${targetLink},
          ${groupId},
          ${created.id}
        )
        returning id
      `;
      notificationsByRecipient.set(String(r.id), notif.id);
    }

    const pushQueued = await enqueueBatchNoticeDeliveries(sql, {
      groupId,
      messageId: created.id,
      pinned,
      notificationsByRecipient,
    });
    if (pushQueued.enqueued > 0) {
      triggerPushDeliverySoon(sql);
    }

    return { ok: true, id: created.id, link: targetLink, push_queued: pushQueued.enqueued };
  }

  if (action === "group-mute") {
    const groupId = posId(b.group_id);
    const muted = Boolean(b.muted);
    const [group] = await sql`select * from batch_group where id = ${groupId}`;
    requireValue(group, 404, "missing");
    requireValue(await canAccessGroup(sql, group, user), 403, "denied");
    await sql`
      insert into group_member_pref(group_id, account, muted)
      values(${groupId}, ${user.id}, ${muted})
      on conflict (group_id, account)
      do update set muted = excluded.muted
    `;
    return { ok: true, muted };
  }

  if (action === "notifications") {
    // Filter out any group_message notifications for groups the student is NO LONGER a member of!
    const rows = isAdmin
      ? await sql`
          select id, kind, title, body, link, group_id, message_id, read, created
          from notification
          where recipient = ${user.id}
          order by id desc
          limit 40
        `
      : await sql`
          select n.id, n.kind, n.title, n.body, n.link, n.group_id, n.message_id, n.read, n.created
          from notification n
          left join batch_group g on g.id = n.group_id
          left join paper_batch pb on pb.id = g.paper_batch
          where n.recipient = ${user.id}
            and (
              n.group_id is null
              or exists(
                select 1 from paper_batch_access pba
                where pba.student = ${user.id} and pba.paper_batch = g.paper_batch and pba.status = 'approved'
              )
              or exists(
                select 1 from access_grant ag
                join month m on m.id = ag.month
                where pb.bundled_month is not null
                  and ag.month = pb.bundled_month
                  and ag.student = ${user.id}
                  and not ag.revoked
                  and (now() at time zone 'Asia/Colombo')::date between m.starts and m.ends
              )
            )
          order by n.id desc
          limit 40
        `;
    const activeSubs = await sql`
      select id, platform, device_id, updated_at
      from push_subscription
      where account = ${user.id} and active = true
      order by updated_at desc
    `;
    return {
      unread: rows.filter((r) => !r.read).length,
      push_registered: activeSubs.length > 0,
      push_devices: activeSubs.map((s) => ({
        id: s.id,
        platform: s.platform,
        device_id: s.device_id,
        updated_at: s.updated_at,
      })),
      items: rows,
    };
  }

  if (action === "notifications-read") {
    if (b.id) {
      await sql`update notification set read = true where id = ${posId(b.id)} and recipient = ${user.id}`;
    } else {
      await sql`update notification set read = true where recipient = ${user.id}`;
    }
    return { ok: true };
  }

  if (action === "push-subscribe") {
    const endpoint = text(b.endpoint, 500);
    const p256dh = typeof b.p256dh === "string" ? b.p256dh.slice(0, 300) : "";
    const auth = typeof b.auth === "string" ? b.auth.slice(0, 300) : "";
    const platformRaw = String(b.platform || "web").toLowerCase();
    const platform = ["web", "android", "ios"].includes(platformRaw) ? platformRaw : "web";
    const deviceId = typeof b.device_id === "string" ? b.device_id.trim().slice(0, 120) : "";
    const sessionHash = req ? cookieHash(req) : "";

    return sql.begin(async (tx) => {
      // Shared phone / shared browser protection: if another account previously owned this device_id or endpoint,
      // deactivate their subscription and cancel their pending push jobs immediately!
      const reassignedIds = [];
      if (deviceId) {
        const oldByDevice = await tx`
          update push_subscription
          set active = false, session_hash = '', last_error = 'reassigned_device', updated_at = now()
          where device_id = ${deviceId} and account <> ${user.id} and active = true
          returning id
        `;
        for (const r of oldByDevice) reassignedIds.push(Number(r.id));
      }
      const oldByEndpoint = await tx`
        select id, account from push_subscription where endpoint = ${endpoint}
      `;
      if (oldByEndpoint[0] && String(oldByEndpoint[0].account) !== String(user.id)) {
        reassignedIds.push(Number(oldByEndpoint[0].id));
      }
      if (reassignedIds.length > 0) {
        await tx`
          update push_delivery_job
          set status = 'cancelled', last_error = 'device_reassigned', updated_at = now()
          where subscription_id = any(${reassignedIds})
            and recipient <> ${user.id}
            and status in ('queued', 'retry')
        `;
      }

      const [sub] = await tx`
        insert into push_subscription(account, endpoint, p256dh, auth, platform, device_id, session_hash, active, last_error, updated_at)
        values(${user.id}, ${endpoint}, ${p256dh}, ${auth}, ${platform}, ${deviceId}, ${sessionHash}, true, '', now())
        on conflict (endpoint) do update set
          account = excluded.account,
          p256dh = excluded.p256dh,
          auth = excluded.auth,
          platform = excluded.platform,
          device_id = excluded.device_id,
          session_hash = excluded.session_hash,
          active = true,
          last_error = '',
          updated_at = now()
        returning id, platform, device_id
      `;
      return { ok: true, id: sub.id, platform: sub.platform, device_id: sub.device_id };
    });
  }

  if (action === "push-unsubscribe") {
    const endpoint = typeof b.endpoint === "string" ? b.endpoint.trim().slice(0, 500) : "";
    const deviceId = typeof b.device_id === "string" ? b.device_id.trim().slice(0, 120) : "";
    const sessionHash = req && !endpoint && !deviceId ? cookieHash(req) : "";
    const res = await cleanupPushForLogout(sql, {
      accountId: user.id,
      sessionHash,
      deviceId,
      endpoint,
    });
    return { ok: true, deactivated: res.deactivated };
  }

  if (action === "push-config") {
    return getPushTransportConfig();
  }

  if (action === "push-ack") {
    const messageId = b.message_id ? posId(b.message_id) : null;
    const jobId = b.job_id ? posId(b.job_id) : null;
    requireValue(messageId || jobId, 400, "invalid");
    const res = await markPushJobObserved(sql, { accountId: user.id, messageId, jobId });
    return { ok: true, observed: res.observed };
  }

  // Admin-only group & push delivery management
  requireValue(isAdmin, 403, "denied");

  if (action === "push-delivery-status") {
    const cfg = getPushTransportConfig();
    const counts = await sql`
      select status, count(*)::int as n
      from push_delivery_job
      group by status
    `;
    const recent = await sql`
      select
        j.id, j.group_id, j.message_id, j.platform, j.endpoint,
        j.provider, j.receipt_status, j.receipt_checked_at,
        j.neutral_title, j.neutral_body, j.target_link,
        j.status, j.attempts, j.max_attempts, j.last_error,
        j.next_retry_at, j.accepted_at, j.observed_at, j.delivered_at, j.created,
        a.login as recipient_login, g.name as group_name
      from push_delivery_job j
      join account a on a.id = j.recipient
      join batch_group g on g.id = j.group_id
      order by j.id desc
      limit 50
    `;
    return {
      mode: cfg.mode,
      web_push_ready: cfg.web_push_ready,
      mobile_push_ready: cfg.mobile_push_ready,
      mobile_provider: cfg.mobile_provider,
      counts: Object.fromEntries(counts.map((r) => [r.status, Number(r.n)])),
      jobs: recent.map((j) => ({
        id: Number(j.id),
        group_id: j.group_id,
        group_name: j.group_name,
        message_id: j.message_id,
        recipient_login: j.recipient_login,
        platform: j.platform,
        provider: j.provider,
        endpoint_masked: maskEndpoint(j.endpoint),
        neutral_title: j.neutral_title,
        neutral_body: j.neutral_body,
        target_link: j.target_link,
        status: j.status,
        receipt_status: j.receipt_status || "",
        attempts: Number(j.attempts),
        max_attempts: Number(j.max_attempts),
        last_error: j.last_error,
        next_retry_at: j.next_retry_at,
        accepted_at: j.accepted_at,
        receipt_checked_at: j.receipt_checked_at,
        observed_at: j.observed_at,
        delivered_at: j.delivered_at,
        created: j.created,
      })),
    };
  }

  if (action === "push-delivery-run") {
    const stats = await processPushDeliveryQueue(sql, {
      ignoreBackoff: Boolean(b.force_retry),
    });
    const receipts = await pollExpoPushReceipts(sql);
    return { ok: true, mode: getPushTransportConfig().mode, ...stats, receipts };
  }

  if (action === "push-receipts-poll") {
    const receipts = await pollExpoPushReceipts(sql);
    return { ok: true, ...receipts };
  }

  if (action === "group-create") {
    const paperBatch = posId(b.paper_batch);
    const name = text(b.name, 120);
    const mode = b.mode === "announcement" ? "announcement" : "discussion";
    const [pb] = await sql`select id from paper_batch where id = ${paperBatch}`;
    requireValue(pb, 404, "missing");
    const [created] = await sql`
      insert into batch_group(paper_batch, name, mode, created_by)
      values(${paperBatch}, ${name}, ${mode}, ${user.id})
      returning id
    `;
    return { ok: true, id: created.id };
  }

  if (action === "group-mode") {
    const groupId = posId(b.id);
    const mode = b.mode === "announcement" ? "announcement" : "discussion";
    const rows = await sql`update batch_group set mode = ${mode} where id = ${groupId} returning id`;
    requireValue(rows.length === 1, 404, "missing");
    return { ok: true };
  }

  if (action === "group-pin") {
    const msgId = posId(b.id);
    const pinned = Boolean(b.pinned);
    const rows = await sql`update group_message set pinned = ${pinned} where id = ${msgId} returning id`;
    requireValue(rows.length === 1, 404, "missing");
    return { ok: true };
  }

  throw new Problem(404, "missing");
}
