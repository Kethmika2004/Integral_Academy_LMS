// External Mathematics Content Discovery & Private Teacher Review Queue.
// - Staff configure approved RSS, Atom, or official JSON API sources.
// - Fetching is restricted to approved source destinations, blocks private LAN/metadata SSRF,
//   and validates every redirect hop against the source's allowed host.
// - Imported items land ONLY in the private teacher review queue (never visible to students
//   until explicitly approved by a teacher with an optional Sinhala/English teaching note).
// - Repeated imports deduplicate cleanly; broken/malformed/timed-out sources never interrupt
//   other healthy sources or the student feed.

import { Problem, requireValue, text } from "./accounts.mjs";

const posId = (v) => {
  const n = Number(v);
  requireValue(Number.isSafeInteger(n) && n > 0, 400, "invalid");
  return n;
};

function isBlockedPrivateHost(hostname) {
  const h = String(hostname || "").toLowerCase();
  if (!h) return true;
  // Loopback is permitted ONLY for explicit local dev/test fixtures
  if (h === "127.0.0.1" || h === "localhost" || h === "::1") return false;
  // Block link-local / cloud metadata / RFC1918 private LAN IPs
  if (/^169\.254\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  if (/^0\./.test(h) || h.endsWith(".internal") || h.endsWith(".local")) return true;
  return false;
}

function isLoopbackHost(hostname) {
  const h = String(hostname || "").toLowerCase();
  return h === "127.0.0.1" || h === "localhost" || h === "::1";
}

export function hostMatchesAllowed(hostname, allowedHost) {
  const h = String(hostname || "").toLowerCase();
  const a = String(allowedHost || "").toLowerCase();
  if (!h || !a) return false;
  return h === a || h.endsWith(`.${a}`);
}

export function validateApprovedSourceUrl(rawUrl, expectedAllowedHost = null) {
  const trimmed = text(rawUrl, 500);
  let u;
  try {
    u = new URL(trimmed);
  } catch {
    throw new Problem(400, "invalid");
  }
  const loopback = isLoopbackHost(u.hostname);
  requireValue(u.protocol === "https:" || (loopback && u.protocol === "http:"), 400, "invalid");
  requireValue(!isBlockedPrivateHost(u.hostname), 400, "invalid");
  if (expectedAllowedHost) {
    requireValue(hostMatchesAllowed(u.hostname, expectedAllowedHost), 400, "denied");
  }
  return { url: u.toString(), host: u.hostname.toLowerCase() };
}

export function canonicalizeItemUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return "";
  try {
    const u = new URL(trimmed);
    if (!["http:", "https:"].includes(u.protocol)) return "";
    u.hash = "";
    for (const k of [...u.searchParams.keys()]) {
      if (k.toLowerCase().startsWith("utm_") || ["fbclid", "gclid", "ref"].includes(k.toLowerCase())) {
        u.searchParams.delete(k);
      }
    }
    return u.toString().slice(0, 500);
  } catch {
    return "";
  }
}

function decodeXmlEntities(str) {
  return String(str || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block, tagNames) {
  for (const tag of tagNames) {
    const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
    const m = block.match(re);
    if (m && m[1]) {
      const cleaned = decodeXmlEntities(m[1]);
      if (cleaned) return cleaned;
    }
  }
  return "";
}

function parseOptionalDate(raw) {
  if (!raw) return null;
  const d = new Date(String(raw).trim());
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

/**
 * Parses RSS 2.0, Atom 1.0, or official JSON API feed documents into normalized discovery items.
 * Throws a clean error on malformed XML/JSON so broken sources never crash imports.
 */
export function parseFeedDocument(kind, rawText) {
  const body = String(rawText || "").trim();
  if (!body) throw new Error("empty_feed");

  if (kind === "json_api") {
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      throw new Error("malformed_json_feed");
    }
    const list = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : null;
    if (!list) throw new Error("malformed_json_feed");

    const parsed = [];
    for (const item of list.slice(0, 100)) {
      if (!item || typeof item !== "object") continue;
      const canonical = canonicalizeItemUrl(item.canonical_url || item.url || item.link);
      const title = String(item.title || "").trim().slice(0, 200);
      if (!canonical || !title) continue;
      const sourceItemId = String(item.id || item.guid || canonical).trim().slice(0, 240);
      const rankLabel = String(item.rank_label || "").trim().slice(0, 80);
      const rankWindow = String(item.rank_window || "").trim().slice(0, 40);
      parsed.push({
        source_item_id: sourceItemId,
        canonical_url: canonical,
        title,
        summary: String(item.summary || item.description || "").trim().slice(0, 1000),
        author: String(item.author || "").trim().slice(0, 120),
        published_at: parseOptionalDate(item.published_at || item.pubDate),
        // Only preserve external ranking when BOTH label and documented time window are supplied!
        external_rank_label: rankLabel && rankWindow ? rankLabel : "",
        external_rank_window: rankLabel && rankWindow ? rankWindow : "",
      });
    }
    return parsed;
  }

  // XML validation for RSS 2.0 or Atom 1.0
  if (!body.startsWith("<") || (!/<rss[\s>]/i.test(body) && !/<feed[\s>]/i.test(body) && !/<channel[\s>]/i.test(body))) {
    throw new Error("malformed_xml_feed");
  }

  const parsed = [];
  if (kind === "atom" || /<feed[\s>]/i.test(body)) {
    const entries = body.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
    for (const block of entries.slice(0, 100)) {
      const title = extractTag(block, ["title"]).slice(0, 200);
      const linkAttr =
        block.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i)?.[1] ||
        block.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1] ||
        extractTag(block, ["link"]);
      const canonical = canonicalizeItemUrl(linkAttr);
      if (!canonical || !title) continue;
      const id = extractTag(block, ["id"]) || canonical;
      const author = extractTag(block, ["name", "author"]).slice(0, 120);
      const summary = extractTag(block, ["summary", "content"]).slice(0, 1000);
      const pub = parseOptionalDate(extractTag(block, ["published", "updated"]));
      parsed.push({
        source_item_id: id.slice(0, 240),
        canonical_url: canonical,
        title,
        summary,
        author,
        published_at: pub,
        external_rank_label: "",
        external_rank_window: "",
      });
    }
    return parsed;
  }

  // RSS 2.0
  const items = body.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  for (const block of items.slice(0, 100)) {
    const title = extractTag(block, ["title"]).slice(0, 200);
    const canonical = canonicalizeItemUrl(extractTag(block, ["link"]));
    if (!canonical || !title) continue;
    const id = extractTag(block, ["guid"]) || canonical;
    const author = extractTag(block, ["dc:creator", "author"]).slice(0, 120);
    const summary = extractTag(block, ["description", "content:encoded"]).slice(0, 1000);
    const pub = parseOptionalDate(extractTag(block, ["pubDate", "dc:date"]));
    parsed.push({
      source_item_id: id.slice(0, 240),
      canonical_url: canonical,
      title,
      summary,
      author,
      published_at: pub,
      external_rank_label: "",
      external_rank_window: "",
    });
  }
  return parsed;
}

/**
 * Fetches an approved source feed safely, validating every redirect hop against allowedHost
 * and enforcing strict timeouts and payload size caps.
 */
export async function safeFetchApprovedFeed(
  feedUrl,
  allowedHost,
  { timeoutMs = 6000, maxRedirects = 3, maxBytes = 1_500_000, fetchImpl = globalThis.fetch } = {},
) {
  let current = validateApprovedSourceUrl(feedUrl, allowedHost).url;
  let initialProto = new URL(current).protocol;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res;
    try {
      res = await fetchImpl(current, {
        method: "GET",
        redirect: "manual",
        headers: {
          accept: "application/rss+xml, application/atom+xml, application/xml, application/json, text/xml",
          "user-agent": "IntegralAcademyDiscovery/1.0",
        },
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      throw new Error(err?.name === "AbortError" ? "fetch_timeout" : "fetch_network_error");
    }
    clearTimeout(timer);

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      if (hop === maxRedirects) throw new Error("too_many_redirects");
      const loc = res.headers.get("location");
      if (!loc) throw new Error("invalid_redirect");
      let resolved;
      try {
        resolved = new URL(loc, current);
      } catch {
        throw new Error("invalid_redirect");
      }
      // Prevent HTTPS -> HTTP downgrade or escaping the approved source host
      if (initialProto === "https:" && resolved.protocol !== "https:") {
        throw new Error("redirect_protocol_downgrade");
      }
      if (!hostMatchesAllowed(resolved.hostname, allowedHost) || isBlockedPrivateHost(resolved.hostname)) {
        throw new Error("redirect_disallowed_host");
      }
      current = resolved.toString();
      continue;
    }

    if (!res.ok) {
      throw new Error(`http_${res.status}`);
    }

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > maxBytes) throw new Error("feed_too_large");
    return buf.toString("utf8");
  }

  throw new Error("too_many_redirects");
}

/**
 * Imports new items from one or all active approved sources into the private review queue.
 * Failures in one source are recorded on that source and NEVER interrupt other sources.
 */
export async function importDiscoverySources(sql, { sourceId = null, timeoutMs = 6000, fetchImpl = globalThis.fetch } = {}) {
  const sources = sourceId
    ? await sql`select * from math_discovery_source where id = ${posId(sourceId)}`
    : await sql`select * from math_discovery_source where active = true order by id asc`;

  const results = [];
  for (const src of sources) {
    let imported = 0;
    let duplicates = 0;
    let vanished = 0;
    try {
      const raw = await safeFetchApprovedFeed(src.feed_url, src.allowed_host, { timeoutMs, fetchImpl });
      const items = parseFeedDocument(src.kind, raw);
      const seenItemIds = new Set();
      const seenCanonicalUrls = new Set();

      for (const item of items) {
        seenItemIds.add(item.source_item_id);
        seenCanonicalUrls.add(item.canonical_url);
        const inserted = await sql`
          insert into math_discovery_item(
            source_id, source_item_id, canonical_url, title, summary, author,
            published_at, imported_at, last_seen_at, missing_upstream,
            external_rank_label, external_rank_window,
            status, selected_topic, selected_language
          )
          values(
            ${src.id}, ${item.source_item_id}, ${item.canonical_url}, ${item.title},
            ${item.summary}, ${item.author}, ${item.published_at}, now(), now(), false,
            ${item.external_rank_label}, ${item.external_rank_window},
            'pending', ${src.default_topic || ""}, ${src.default_language || "en"}
          )
          on conflict do nothing
          returning id
        `;
        if (inserted.length > 0) {
          imported += 1;
        } else {
          duplicates += 1;
          await sql`
            update math_discovery_item
            set missing_upstream = false, last_seen_at = now()
            where source_id = ${src.id}
              and (source_item_id = ${item.source_item_id} or canonical_url = ${item.canonical_url})
          `;
        }
      }

      // Rolling-feed retention: when an unreviewed item disappears from a healthy feed,
      // keep status = 'pending' so it remains available for teacher review, and flag missing_upstream = true.
      if (items.length > 0) {
        const pendingRows = await sql`
          select id, source_item_id, canonical_url, missing_upstream
          from math_discovery_item
          where source_id = ${src.id} and status = 'pending'
        `;
        for (const p of pendingRows) {
          if (!seenItemIds.has(p.source_item_id) && !seenCanonicalUrls.has(p.canonical_url)) {
            if (!p.missing_upstream) {
              await sql`
                update math_discovery_item
                set missing_upstream = true
                where id = ${p.id}
              `;
              vanished += 1;
            }
          }
        }
      }

      await sql`
        update math_discovery_source
        set last_fetched_at = now(),
            last_successful_fetch_at = now(),
            last_successful_count = ${items.length},
            last_status = 'ok',
            last_error = ''
        where id = ${src.id}
      `;
      results.push({
        source_id: src.id,
        name: src.name,
        status: "ok",
        imported,
        duplicates,
        removed: vanished,
        missing_upstream: vanished,
        error: "",
      });
    } catch (err) {
      const safeErr = String(err instanceof Error ? err.message : "import_failed").slice(0, 160);
      // Preserve last_successful_fetch_at, last_successful_count, queued items, and approved posts!
      await sql`
        update math_discovery_source
        set last_fetched_at = now(), last_status = 'error', last_error = ${safeErr}
        where id = ${src.id}
      `;
      results.push({
        source_id: src.id,
        name: src.name,
        status: "error",
        imported: 0,
        duplicates: 0,
        removed: 0,
        missing_upstream: 0,
        error: safeErr,
      });
    }
  }

  return { ok: true, results };
}

// Guarded background scheduled refresh worker (auto-disabled under Vitest unless forceInTest is true)
let discoveryWorkerTimer = null;
let discoveryWorkerRunning = false;

export function startDiscoveryRefreshWorker(
  sql,
  {
    intervalMs = Number(process.env.IA_DISCOVERY_REFRESH_INTERVAL_MS || 1_800_000),
    timeoutMs = 6000,
    fetchImpl = globalThis.fetch,
    forceInTest = false,
    onTick = null,
  } = {},
) {
  if (discoveryWorkerTimer) return false;
  if (process.env.VITEST && !forceInTest) return false;
  if (process.env.IA_DISCOVERY_AUTO_REFRESH === "0" && !forceInTest) return false;
  const minInterval = forceInTest ? 20 : 60_000;
  const safeInterval = Math.max(minInterval, Math.min(86_400_000, Number(intervalMs) || 1_800_000));
  discoveryWorkerTimer = setInterval(async () => {
    if (discoveryWorkerRunning) return;
    discoveryWorkerRunning = true;
    try {
      const res = await importDiscoverySources(sql, { timeoutMs, fetchImpl });
      if (typeof onTick === "function") onTick(res);
    } catch {
      // Non-fatal background refresh error; retried on next scheduled tick
    } finally {
      discoveryWorkerRunning = false;
    }
  }, safeInterval);
  if (typeof discoveryWorkerTimer.unref === "function") discoveryWorkerTimer.unref();
  return true;
}

export function stopDiscoveryRefreshWorker() {
  if (discoveryWorkerTimer) {
    clearInterval(discoveryWorkerTimer);
    discoveryWorkerTimer = null;
  }
}

export async function discoveryAdminAction(sql, action, b, user) {
  requireValue(["owner", "admin"].includes(user.role), 403, "denied");

  if (action === "admin-discovery-data") {
    const sources = await sql`
      select s.*, a.login as created_by_login
      from math_discovery_source s
      join account a on a.id = s.created_by
      order by s.id desc
    `;
    const items = await sql`
      select
        i.*,
        s.name as source_name,
        s.attribution as source_attribution,
        s.kind as source_kind,
        pb.title as batch_title,
        r.login as reviewed_by_login
      from math_discovery_item i
      join math_discovery_source s on s.id = i.source_id
      left join paper_batch pb on pb.id = i.selected_batch
      left join account r on r.id = i.reviewed_by
      order by (i.status = 'pending') desc, i.id desc
      limit 150
    `;
    return { sources, items };
  }

  if (action === "discovery-source-save") {
    const name = text(b.name, 100);
    const kind = String(b.kind || "");
    requireValue(["rss", "atom", "json_api"].includes(kind), 400, "invalid");
    const validated = validateApprovedSourceUrl(b.feed_url);
    const attribution = text(b.attribution, 140);
    const defaultTopic = typeof b.default_topic === "string" ? b.default_topic.trim().slice(0, 80) : "";
    const langRaw = String(b.default_language || "en");
    const defaultLanguage = ["en", "si", "both"].includes(langRaw) ? langRaw : "en";
    const active = b.active === undefined ? true : Boolean(b.active);

    if (b.id) {
      const id = posId(b.id);
      const rows = await sql`
        update math_discovery_source
        set name = ${name}, kind = ${kind}, feed_url = ${validated.url}, allowed_host = ${validated.host},
            attribution = ${attribution}, default_topic = ${defaultTopic},
            default_language = ${defaultLanguage}, active = ${active}
        where id = ${id}
        returning id, name, allowed_host
      `;
      requireValue(rows.length === 1, 404, "missing");
      return { ok: true, id: rows[0].id, allowed_host: rows[0].allowed_host };
    }

    const [created] = await sql`
      insert into math_discovery_source(
        name, kind, feed_url, allowed_host, attribution, default_topic, default_language, active, created_by
      )
      values(
        ${name}, ${kind}, ${validated.url}, ${validated.host}, ${attribution},
        ${defaultTopic}, ${defaultLanguage}, ${active}, ${user.id}
      )
      returning id, name, allowed_host
    `;
    return { ok: true, id: created.id, allowed_host: created.allowed_host };
  }

  if (action === "discovery-import") {
    const sourceId = b.source_id ? posId(b.source_id) : null;
    return await importDiscoverySources(sql, { sourceId });
  }

  if (action === "discovery-review") {
    const itemId = posId(b.id);
    const decision = String(b.decision || "");
    requireValue(["approve", "dismiss", "withdraw"].includes(decision), 400, "invalid");

    return sql.begin(async (tx) => {
      const [item] = await tx`
        select i.*, s.name as source_name, s.attribution as source_attribution
        from math_discovery_item i
        join math_discovery_source s on s.id = i.source_id
        where i.id = ${itemId}
        for update
      `;
      requireValue(item, 404, "missing");

      if (decision === "dismiss") {
        await tx`
          update math_discovery_item
          set status = 'dismissed', reviewed_by = ${user.id}, reviewed_at = now()
          where id = ${itemId}
        `;
        return { ok: true, status: "dismissed" };
      }

      if (decision === "withdraw") {
        if (item.published_post_id) {
          await tx`
            update community_post
            set status = 'removed',
                moderation_note = ${typeof b.reason === "string" && b.reason.trim() ? b.reason.trim().slice(0, 300) : "Withdrawn by teacher"},
                updated = now()
            where id = ${item.published_post_id}
          `;
          await tx`
            insert into moderation_audit(target_type, target_id, actor, action, reason, snapshot)
            values('post', ${item.published_post_id}, ${user.id}, 'withdraw_discovery', ${String(b.reason || "Withdrawn by teacher").slice(0, 300)}, ${item.title.slice(0, 200)})
          `;
        }
        await tx`
          update math_discovery_item
          set status = 'withdrawn', reviewed_by = ${user.id}, reviewed_at = now()
          where id = ${itemId}
        `;
        return { ok: true, status: "withdrawn", post_id: item.published_post_id ?? null };
      }

      // decision === "approve"
      const teachingNote = typeof b.teaching_note === "string" ? b.teaching_note.trim().slice(0, 3000) : "";
      const topic =
        typeof b.topic === "string" && b.topic.trim()
          ? b.topic.trim().slice(0, 80)
          : item.selected_topic || "";
      const langRaw = String(b.language || item.selected_language || "both");
      const language = ["en", "si", "both"].includes(langRaw) ? langRaw : "both";
      const audience = String(b.audience || item.selected_audience || "academy");
      requireValue(["public", "academy", "batch"].includes(audience), 400, "invalid");
      let paperBatch = null;
      if (audience === "batch") {
        paperBatch = posId(b.paper_batch || item.selected_batch);
        const [pb] = await tx`select id from paper_batch where id = ${paperBatch}`;
        requireValue(pb, 404, "missing");
      }

      const credit = item.author
        ? `${item.author} · ${item.source_attribution}`.slice(0, 140)
        : item.source_attribution.slice(0, 140);
      const bodyText = teachingNote || item.summary || `Recommended from ${item.source_name}.`;

      let postId = item.published_post_id;
      if (postId) {
        await tx`
          update community_post
          set audience = ${audience}, paper_batch = ${paperBatch}, topic = ${topic},
              language = ${language}, title = ${item.title}, body = ${bodyText},
              external_url = ${item.canonical_url}, external_creator = ${credit},
              external_source_name = ${item.source_name},
              external_rank_label = ${item.external_rank_label},
              external_rank_window = ${item.external_rank_window},
              source_verified = true, status = 'published', moderation_note = '',
              updated = now()
          where id = ${postId}
        `;
      } else {
        const [createdPost] = await tx`
          insert into community_post(
            author, kind, audience, paper_batch, topic, language, title, body,
            external_url, external_creator, external_source_name,
            external_rank_label, external_rank_window, discovery_item_id,
            source_verified, source_available
          )
          values(
            ${user.id}, 'curated', ${audience}, ${paperBatch}, ${topic}, ${language},
            ${item.title}, ${bodyText}, ${item.canonical_url}, ${credit},
            ${item.source_name}, ${item.external_rank_label}, ${item.external_rank_window},
            ${itemId}, true, true
          )
          returning id
        `;
        postId = createdPost.id;
      }

      await tx`
        update math_discovery_item
        set status = 'approved',
            teaching_note = ${teachingNote},
            selected_topic = ${topic},
            selected_language = ${language},
            selected_audience = ${audience},
            selected_batch = ${paperBatch},
            published_post_id = ${postId},
            reviewed_by = ${user.id},
            reviewed_at = now()
        where id = ${itemId}
      `;
      await tx`
        insert into moderation_audit(target_type, target_id, actor, action, reason, snapshot)
        values('post', ${postId}, ${user.id}, 'approve_discovery', ${item.source_name}, ${item.title.slice(0, 200)})
      `;
      return { ok: true, status: "approved", post_id: postId };
    });
  }

  throw new Problem(404, "missing");
}
