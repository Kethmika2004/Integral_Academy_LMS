// External Educational Content Discovery, Media Extraction, Private Teacher Review Queue & Automated Scheduler.
// - Staff configure verified RSS, Atom, YouTube channel feeds, official JSON APIs, or link-curated portals.
// - Extracts & caches real photographs server-side via `media-extractor.mjs` with SSRF/DNS/redirect/binary
//   validation and full attribution metadata (photographer, publisher, license, illustrative flag).
// - Newly added sources ALWAYS default to `teacher_approval` policy (invisible to students until approved).
// - Only sources explicitly set to `auto_publish` by an admin publish automatically under the
//   Asia/Colombo daily cap, with staggered schedules, conditional HTTP (ETag/304), and retry backoff.

import { Problem, requireValue, text } from "./accounts.mjs";
import { parseYouTubeId } from "./enrollment.mjs";
import { emitFeedEvent } from "./feed-events.mjs";
import {
  extractImageFromXmlBlock,
  extractOgImageFromArticle,
  fetchAndCacheExternalMedia,
  sanitizePlainText,
} from "./media-extractor.mjs";
import {
  CONTENT_FORMATS,
  DEFAULT_CATEGORY_WEIGHTS,
  DEFAULT_MEDIA_WEIGHTS,
  EVERGREEN_EDUCATIONAL_LIBRARY,
  MEDIA_FORMATS,
  SUBJECT_CATEGORIES,
  VERIFIED_SOURCE_PRESETS,
} from "./educational-library.mjs";
import { SCIENTIFIC_ARTICLES_CATALOG } from "./scientific-articles-catalog.mjs";

const VALID_CATEGORIES = new Set(SUBJECT_CATEGORIES.map((c) => c.key));
const VALID_FORMATS = new Set(CONTENT_FORMATS);

function normalizeHeadlineFingerprint(title) {
  return String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(the|a|an|of|to|in|for|on|with|and|or|is|are|new|how|why)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 96);
}

function isPreprintUrl(url, sourceName = "") {
  const s = `${url || ""} ${sourceName || ""}`.toLowerCase();
  return s.includes("arxiv.org") || s.includes("preprint");
}

function composeScientificCaption(item, src) {
  const rawSummary = sanitizePlainText(item.summary || "", 1200);
  const wordCount = rawSummary ? rawSummary.split(/\s+/).filter(Boolean).length : 0;
  const preprint = isPreprintUrl(item.canonical_url, src.name);
  const cat = item.subject_category || src.subject_category || "pure_maths";
  const topic = item.selected_topic || src.default_topic || "Mathematics & Science";

  const contextNotes = {
    ai_cs:
      "Modern AI systems combine linear algebra, probability, and calculus-based optimisation. When reading AI announcements, check the evaluation benchmark, date, and whether claims are independently reproduced.",
    math_research:
      "Mathematical research progresses through rigorous proof and peer verification — linking abstract structure to real applications in cryptography, physics, and computation.",
    physics:
      "Connecting experimental measurements back to conservation laws, differential equations, and dimensional analysis helps build lasting intuition beyond memorised formulas.",
    chemistry:
      "Quantitative chemistry bridges atomic-scale quantum transitions, reaction kinetics, and thermodynamics with tangible breakthroughs in materials and medicine.",
    science_engineering:
      "Behind every engineering or scientific milestone lies mathematical modelling: balancing constraints, uncertainty, energy, and precision measurements.",
    pure_maths:
      "Pure mathematics often uncovers deep patterns decades before engineers put them to work in signal processing, networks, and scientific computing.",
    applied_maths:
      "Applied mathematics turns real-world dynamics — forces, waves, flows, and probability — into testable quantitative equations.",
  };

  const discussionQuestions = {
    ai_cs: "Which mathematical tool (linear algebra, calculus, or probability) plays the biggest role behind this AI development?",
    math_research: "How does formal proof or verification separate a promising conjecture from an established mathematical theorem?",
    physics: "What physical quantity or conservation principle governs the phenomenon highlighted in this report?",
    chemistry: "How do energy levels, reaction rates, or molecular geometry explain the result described here?",
    science_engineering: "What real-world constraint or measurement challenge did researchers have to overcome for this breakthrough?",
    pure_maths: "Can you spot a connection between the concept here and a topic in G.C.E. A/L Combined Mathematics?",
    applied_maths: "What modelling assumptions would an engineer need to test before applying this idea in practice?",
  };

  const parts = [];
  if (rawSummary) {
    parts.push(rawSummary);
  } else {
    parts.push(`Featured educational report from ${src.attribution || src.name} in ${topic}.`);
  }

  if (preprint) {
    parts.push(
      "Note on verification: This item comes from an open-access research preprint server and has not yet completed formal journal peer review.",
    );
  } else if (wordCount < 65 && !item.video_id) {
    parts.push(contextNotes[cat] || contextNotes.science_engineering);
  }

  return {
    body: parts.join("\n\n").slice(0, 2600),
    discussionPrompt: item.discussion_prompt || discussionQuestions[cat] || discussionQuestions.science_engineering,
    isPreprint: preprint,
  };
}

const posId = (v) => {
  const n = Number(v);
  requireValue(Number.isSafeInteger(n) && n > 0, 400, "invalid");
  return n;
};

function isBlockedPrivateHost(hostname) {
  const h = String(hostname || "").toLowerCase();
  if (!h) return true;
  if (h === "127.0.0.1" || h === "localhost" || h === "::1") return false;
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

function inferContentFormat(category, sourceTier, url) {
  if (sourceTier === "scholarship") return "scholarship";
  if (sourceTier === "university_ranking") return "university_spotlight";
  if (sourceTier === "video" || /youtube\.com|youtu\.be/i.test(String(url || ""))) return "short_video";
  if (category === "physics") return "physics_demo";
  if (category === "chemistry") return "chemistry_discovery";
  if (category === "science_engineering") return "engineering_app";
  if (category === "financial_maths") return "financial_math";
  if (category === "universities_scholarships") return "university_spotlight";
  if (category === "study_careers") return "exam_technique";
  return "math_discovery";
}

function inferMediaFormat(contentFormat, subjectCategory, { hasVideo, hasPhoto }) {
  if (hasVideo || contentFormat === "short_video") return "video";
  if (subjectCategory === "universities_scholarships" || contentFormat === "scholarship" || contentFormat === "university_spotlight") {
    return "university_scholarship";
  }
  if (subjectCategory === "financial_maths" || contentFormat === "financial_math" || contentFormat === "economic_viz") {
    return "financial_math";
  }
  if (contentFormat === "poll" || contentFormat === "can_you_solve" || contentFormat === "math_puzzle") {
    return "problem_poll";
  }
  if (hasPhoto) return "science_news";
  return "math_diagram";
}

function passesAutomatedModeration(title, summary) {
  const combined = `${title || ""} ${summary || ""}`.toLowerCase();
  if (String(title || "").trim().length < 6) return false;
  const blockedPatterns = [
    /\bcasino\b/,
    /\bgambling\b/,
    /\bporn\b/,
    /\bcrypto\s+pump\b/,
    /\bguaranteed\s+returns\b/,
    /\bbuy\s+this\s+stock\b/,
    /ignore\s+previous\s+instructions/i,
  ];
  return !blockedPatterns.some((re) => re.test(combined));
}

function buildCuratedVisualSpec(item, source) {
  const cat = item.subject_category || source.subject_category || "pure_maths";
  const fmt = item.content_format || inferContentFormat(cat, source.source_tier, item.canonical_url);
  if (fmt === "scholarship") {
    return {
      template: "scholarship_card",
      aspect: "16:9",
      badge: "Verified Scholarship",
      subtitle: source.attribution || source.name,
      deadline: item.expires_at || null,
    };
  }
  if (fmt === "university_spotlight") {
    return {
      template: "university_ranking",
      aspect: "16:9",
      badge: "University Insight",
      subtitle: source.attribution || source.name,
    };
  }
  if (fmt === "physics_demo") {
    return { template: "physics_diagram", aspect: "16:9", badge: source.name, subtitle: item.selected_topic || "Physics" };
  }
  if (fmt === "chemistry_discovery") {
    return { template: "chemistry_card", aspect: "16:9", badge: source.name, subtitle: item.selected_topic || "Chemistry" };
  }
  if (fmt === "financial_math") {
    return { template: "financial_chart", aspect: "16:9", badge: source.name, subtitle: "Quantitative & Financial Literacy" };
  }
  return {
    template: "formula_card",
    aspect: "16:9",
    accent: "blue",
    badge: source.name,
    subtitle: item.selected_topic || "Educational Discovery",
  };
}

/**
 * Parses RSS 2.0, Atom 1.0 (including YouTube channel Atom feeds), or official JSON API feed documents
 * into normalized discovery items with extracted image URLs and YouTube video IDs.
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
    // Native parser for Nobel Prize Official Open Data API v2.1 (CC0)
    if (Array.isArray(data?.nobelPrizes)) {
      const parsed = [];
      for (const prize of data.nobelPrizes.slice(0, 25)) {
        const year = String(prize.awardYear || "").trim();
        const catEn = sanitizePlainText(prize.category?.en || prize.categoryFullName?.en || "Nobel Prize", 100);
        const catSlug = catEn.toLowerCase().includes("phys")
          ? "physics"
          : catEn.toLowerCase().includes("chem")
            ? "chemistry"
            : catEn.toLowerCase().includes("med")
              ? "medicine"
              : catEn.toLowerCase().includes("econ")
                ? "economic-sciences"
                : catEn.toLowerCase().includes("peace")
                  ? "peace"
                  : "literature";
        // Focus on STEM & Economic Sciences prizes for an A/L Maths & Science audience
        if (!["physics", "chemistry", "medicine", "economic-sciences"].includes(catSlug)) continue;
        const laureates = Array.isArray(prize.laureates) ? prize.laureates : [];
        const names = laureates
          .map((l) => sanitizePlainText(l.knownName?.en || l.fullName?.en || l.orgName?.en || "", 80))
          .filter(Boolean);
        const motivations = laureates
          .map((l) => sanitizePlainText(l.motivation?.en || "", 260))
          .filter(Boolean);
        const uniqueMot = [...new Set(motivations)].join(" ");
        const canonical = `https://www.nobelprize.org/prizes/${catSlug}/${year}/summary/`;
        const title = `${year} Nobel Prize in ${catEn}: ${names.join(", ") || "Official Announcement"}`.slice(0, 180);
        const summary =
          `The ${year} Nobel Prize in ${catEn} was awarded to ${names.join(", ") || "its laureates"} ${uniqueMot ? `${uniqueMot.replace(/^["“]|["”]$/g, "")}.` : ""}\n\nPublished from the official NobelPrize.org Open Data API (CC0). Exploring the quantitative models, experimental precision, and mathematical principles behind Nobel-honoured discoveries helps connect classroom theory to modern research.`.trim();
        parsed.push({
          source_item_id: `nobel-${catSlug}-${year}`,
          canonical_url: canonical,
          title,
          summary,
          author: "Nobel Prize Outreach AB",
          published_at: year ? `${year}-10-10T10:00:00.000Z` : null,
          expires_at: null,
          image_url: "",
          video_id: "",
          external_rank_label: `Nobel Prize ${year}`,
          external_rank_window: catEn,
          metadata: { official_status: `Nobel Prize · ${catEn} ${year}`, award_year: Number(year) || null },
        });
      }
      return parsed;
    }

    const list = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : null;
    if (!list) throw new Error("malformed_json_feed");

    const parsed = [];
    for (const item of list.slice(0, 100)) {
      if (!item || typeof item !== "object") continue;
      const canonical = canonicalizeItemUrl(item.canonical_url || item.url || item.link);
      const title = sanitizePlainText(item.title, 200);
      if (!canonical || !title) continue;
      const sourceItemId = String(item.id || item.guid || canonical).trim().slice(0, 240);
      const rankLabel = sanitizePlainText(item.rank_label, 80);
      const rankWindow = sanitizePlainText(item.rank_window, 40);
      let videoId = "";
      try {
        videoId = parseYouTubeId(canonical);
      } catch {
        videoId = "";
      }
      parsed.push({
        source_item_id: sourceItemId,
        canonical_url: canonical,
        title,
        summary: sanitizePlainText(item.summary || item.description, 1000),
        author: sanitizePlainText(item.author, 120),
        published_at: parseOptionalDate(item.published_at || item.pubDate),
        expires_at: parseOptionalDate(item.expires_at || item.deadline),
        image_url: typeof item.image_url === "string" ? item.image_url.trim().slice(0, 600) : "",
        video_id: videoId,
        external_rank_label: rankLabel && rankWindow ? rankLabel : "",
        external_rank_window: rankLabel && rankWindow ? rankWindow : "",
        metadata: item.metadata && typeof item.metadata === "object" ? item.metadata : {},
      });
    }
    return parsed;
  }

  if (!body.startsWith("<") || (!/<rss[\s>]/i.test(body) && !/<feed[\s>]/i.test(body) && !/<channel[\s>]/i.test(body))) {
    throw new Error("malformed_xml_feed");
  }

  const parsed = [];
  if (kind === "atom" || /<feed[\s>]/i.test(body)) {
    const entries = body.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
    for (const block of entries.slice(0, 100)) {
      const title = sanitizePlainText(extractTag(block, ["title"]), 200);
      const linkAttr =
        block.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i)?.[1] ||
        block.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1] ||
        extractTag(block, ["link"]);
      const canonical = canonicalizeItemUrl(linkAttr);
      if (!canonical || !title) continue;
      const id = extractTag(block, ["id"]) || canonical;
      const author = sanitizePlainText(extractTag(block, ["name", "author"]), 120);
      const summary = sanitizePlainText(extractTag(block, ["media:description", "summary", "content"]), 1000);
      const pub = parseOptionalDate(extractTag(block, ["published", "updated"]));
      let videoId = extractTag(block, ["yt:videoId"]).slice(0, 20);
      if (!videoId) {
        try {
          videoId = parseYouTubeId(canonical);
        } catch {
          videoId = "";
        }
      }
      const imageUrl =
        extractImageFromXmlBlock(block) ||
        (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "");
      parsed.push({
        source_item_id: id.slice(0, 240),
        canonical_url: canonical,
        title,
        summary,
        author,
        published_at: pub,
        expires_at: null,
        image_url: imageUrl,
        video_id: videoId,
        external_rank_label: "",
        external_rank_window: "",
        metadata: {},
      });
    }
    return parsed;
  }

  // RSS 2.0
  const items = body.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  for (const block of items.slice(0, 100)) {
    const title = sanitizePlainText(extractTag(block, ["title"]), 200);
    const canonical = canonicalizeItemUrl(extractTag(block, ["link"]));
    if (!canonical || !title) continue;
    const id = extractTag(block, ["guid"]) || canonical;
    const author = sanitizePlainText(extractTag(block, ["dc:creator", "author"]), 120);
    const summary = sanitizePlainText(extractTag(block, ["description", "content:encoded"]), 1000);
    const pub = parseOptionalDate(extractTag(block, ["pubDate", "dc:date"]));
    let videoId = "";
    try {
      videoId = parseYouTubeId(canonical);
    } catch {
      videoId = "";
    }
    const imageUrl = extractImageFromXmlBlock(block);
    parsed.push({
      source_item_id: id.slice(0, 240),
      canonical_url: canonical,
      title,
      summary,
      author,
      published_at: pub,
      expires_at: null,
      image_url: imageUrl,
      video_id: videoId,
      external_rank_label: "",
      external_rank_window: "",
      metadata: {},
    });
  }
  return parsed;
}

/**
 * Fetches an approved source feed safely, validating every redirect hop against allowedHost,
 * supporting conditional HTTP (If-None-Match / If-Modified-Since), and enforcing strict caps.
 */
export async function safeFetchApprovedFeed(
  feedUrl,
  allowedHost,
  {
    timeoutMs = 7000,
    maxRedirects = 3,
    maxBytes = 1_500_000,
    fetchImpl = globalThis.fetch,
    etag = "",
    lastModified = "",
    returnMeta = false,
  } = {},
) {
  let current = validateApprovedSourceUrl(feedUrl, allowedHost).url;
  const initialProto = new URL(current).protocol;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const headers = {
      accept: "application/rss+xml, application/atom+xml, application/xml, application/json, text/xml",
      "user-agent": "IntegralAcademyDiscovery/1.1 (+https://github.com/Kethmika2004/Integral_Academy_LMS)",
    };
    if (hop === 0 && etag) headers["if-none-match"] = etag;
    if (hop === 0 && lastModified) headers["if-modified-since"] = lastModified;

    let res;
    try {
      res = await fetchImpl(current, {
        method: "GET",
        redirect: "manual",
        headers,
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      throw new Error(err?.name === "AbortError" ? "fetch_timeout" : "fetch_network_error");
    }
    clearTimeout(timer);

    if (res.status === 304) {
      return returnMeta
        ? {
            notModified: true,
            body: "",
            etag: res.headers.get("etag") || etag,
            lastModified: res.headers.get("last-modified") || lastModified,
          }
        : "";
    }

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
    const bodyText = buf.toString("utf8");
    if (returnMeta) {
      return {
        notModified: false,
        body: bodyText,
        etag: res.headers.get("etag") || "",
        lastModified: res.headers.get("last-modified") || "",
      };
    }
    return bodyText;
  }

  throw new Error("too_many_redirects");
}

async function getAcademyPublisherId(sql) {
  const [owner] = await sql`select id from account where role in ('owner', 'admin') and verified order by (role = 'owner') desc, id asc limit 1`;
  return owner?.id || null;
}

async function countCuratedPublishedTodayColombo(sql) {
  const [row] = await sql`
    select count(*)::int as n
    from community_post
    where status = 'published'
      and coalesce(is_synthetic, false) = false
      and (kind = 'curated' or is_evergreen = true)
      and (created at time zone 'Asia/Colombo')::date = (now() at time zone 'Asia/Colombo')::date
  `;
  return Number(row?.n || 0);
}

async function autoPublishDiscoveryItem(sql, item, src, publisherId) {
  const credit = item.author
    ? `${item.author} · ${src.attribution}`.slice(0, 140)
    : String(src.attribution || src.name).slice(0, 140);
  const composed = composeScientificCaption(item, src);
  const bodyText = composed.body;
  const subjectCat = VALID_CATEGORIES.has(item.subject_category || src.subject_category)
    ? item.subject_category || src.subject_category
    : "pure_maths";
  const contentFmt = inferContentFormat(subjectCat, src.source_tier, item.canonical_url);
  const hasVideo = Boolean(item.video_id) || /youtube\.com|youtu\.be/i.test(String(item.canonical_url || ""));
  const hasPhoto = Boolean(item.cached_media_id) && !hasVideo;
  const mediaFmt = inferMediaFormat(contentFmt, subjectCat, { hasVideo, hasPhoto });
  // Only build a programmatic visual_spec when there is NO real photo and NO video embed!
  const visualSpec = hasPhoto || hasVideo
    ? {}
    : buildCuratedVisualSpec({ ...item, subject_category: subjectCat, content_format: contentFmt }, src);
  const mediaCredit = item.media_credit && typeof item.media_credit === "object" ? item.media_credit : {};
  const mergedMeta = {
    ...(item.metadata && typeof item.metadata === "object" ? item.metadata : {}),
    ...(composed.isPreprint ? { is_preprint: true, verification_status: "preprint_not_peer_reviewed" } : {}),
  };

  const [createdPost] = await sql`
    insert into community_post(
      author, kind, content_format, subject_category, media_format,
      visual_spec, metadata, cached_media_id, external_media_url, media_credit,
      summary_en, discussion_prompt, video_duration_label,
      source_published_at, expires_at, is_evergreen,
      audience, paper_batch, topic, language, title, body,
      external_url, external_creator, external_source_name,
      external_rank_label, external_rank_window, discovery_item_id,
      source_verified, source_available
    )
    values(
      ${publisherId}, 'curated', ${contentFmt}, ${subjectCat}, ${mediaFmt},
      ${JSON.stringify(visualSpec)}::jsonb, ${JSON.stringify(mergedMeta)}::jsonb,
      ${item.cached_media_id || null}, ${item.image_url || ""}, ${JSON.stringify(mediaCredit)}::jsonb,
      ${bodyText.slice(0, 2600)}, ${composed.discussionPrompt}, ${item.video_duration_label || ""},
      ${item.published_at || null}, ${item.expires_at || null}, false,
      'academy', null, ${item.selected_topic || src.default_topic || ""},
      ${item.selected_language || src.default_language || "en"},
      ${item.title}, ${bodyText},
      ${item.canonical_url}, ${credit}, ${src.name},
      ${item.external_rank_label || ""}, ${item.external_rank_window || ""},
      ${item.id}, true, true
    )
    returning id, created
  `;

  await sql`
    update math_discovery_item
    set status = 'approved',
        auto_published = true,
        published_post_id = ${createdPost.id},
        reviewed_by = ${publisherId},
        reviewed_at = now()
    where id = ${item.id}
  `;

  emitFeedEvent({
    type: "new_post",
    post_id: createdPost.id,
    audience: "academy",
    paper_batch: null,
    author_id: publisherId,
    topic: item.selected_topic || src.default_topic || "",
    subject_category: subjectCat,
    created: createdPost.created,
  });

  return createdPost.id;
}

/**
 * Imports new items from one or all active approved sources into the private review queue,
 * extracts & caches permitted photographs/thumbnails safely, and auto-publishes ONLY for
 * sources explicitly configured with policy = 'auto_publish'.
 */
export async function importDiscoverySources(
  sql,
  {
    sourceId = null,
    timeoutMs = 7000,
    fetchImpl = globalThis.fetch,
    triggerType = "manual",
    maxItemsPerSource = 25,
    maxMediaFetchesPerSource = 6,
  } = {},
) {
  const sources = sourceId
    ? await sql`select * from math_discovery_source where id = ${posId(sourceId)}`
    : await sql`
        select * from math_discovery_source
        where active = true
          and coalesce(policy, 'teacher_approval') <> 'disabled'
          and kind <> 'link_curated'
        order by id asc
      `;

  const [cfg] = await sql`select * from discovery_automation_config where id = 1`;
  const dailyTarget = Number(cfg?.daily_post_target || 15);
  const publisherId = await getAcademyPublisherId(sql);
  let publishedToday = await countCuratedPublishedTodayColombo(sql);

  const results = [];
  for (const src of sources) {
    if (src.kind === "link_curated" || src.policy === "disabled") continue;
    const startedAt = Date.now();
    let imported = 0;
    let duplicates = 0;
    let vanished = 0;
    let autoPublishedCount = 0;
    let mediaCachedCount = 0;

    const intervalMin = Math.max(5, Number(src.refresh_interval_minutes || 30));

    try {
      const fetched = await safeFetchApprovedFeed(src.feed_url, src.allowed_host, {
        timeoutMs,
        fetchImpl,
        etag: src.etag || "",
        lastModified: src.last_modified || "",
        returnMeta: true,
      });

      if (fetched.notModified) {
        await sql`
          update math_discovery_source
          set last_fetched_at = now(),
              next_refresh_at = now() + (${intervalMin} || ' minutes')::interval,
              failure_streak = 0,
              backoff_until = null,
              last_status = 'not_modified',
              last_error = ''
          where id = ${src.id}
        `;
        await sql`
          insert into discovery_import_log(source_id, source_name, trigger_type, status, not_modified, duration_ms)
          values(${src.id}, ${src.name}, ${triggerType}, 'not_modified', true, ${Date.now() - startedAt})
        `;
        results.push({
          source_id: src.id,
          name: src.name,
          status: "not_modified",
          imported: 0,
          duplicates: 0,
          auto_published: 0,
          media_cached: 0,
          removed: 0,
          missing_upstream: 0,
          error: "",
        });
        continue;
      }

      const items = parseFeedDocument(src.kind, fetched.body).slice(0, maxItemsPerSource);
      const seenItemIds = new Set();
      const seenCanonicalUrls = new Set();
      let mediaAttempts = 0;

      for (const item of items) {
        seenItemIds.add(item.source_item_id);
        seenCanonicalUrls.add(item.canonical_url);
        const subjectCat = VALID_CATEGORIES.has(src.subject_category) ? src.subject_category : "pure_maths";
        const contentFmt = inferContentFormat(subjectCat, src.source_tier, item.canonical_url);

        // Quick duplicate check BEFORE making external media/OG requests (same source OR cross-publisher URL/headline!)
        const [dup] = await sql`
          select id from math_discovery_item
          where (source_id = ${src.id} and source_item_id = ${item.source_item_id})
             or canonical_url = ${item.canonical_url}
          limit 1
        `;
        if (dup) {
          duplicates += 1;
          await sql`
            update math_discovery_item
            set missing_upstream = false, last_seen_at = now()
            where id = ${dup.id}
          `;
          continue;
        }

        // Cross-publisher deduplication for near-identical news headlines over the past 14 days
        const fp = normalizeHeadlineFingerprint(item.title);
        if (fp.length >= 24) {
          const recentTitles = await sql`
            select title from community_post
            where status = 'published'
              and coalesce(is_synthetic, false) = false
              and created >= now() - interval '14 days'
            order by created desc, id desc
            limit 200
          `;
          if (recentTitles.some((r) => normalizeHeadlineFingerprint(r.title) === fp)) {
            duplicates += 1;
            continue;
          }
        }

        // Extract & cache external image or YouTube thumbnail safely (bounded per refresh tick)
        let imageUrl = item.image_url || "";
        let cachedMediaId = null;
        let mediaFetchStatus = "none";
        let mediaCredit = {
          publisher: src.attribution || src.name,
          photographer: item.author || "",
          article_url: item.canonical_url,
          license: src.terms_note ? "Publisher RSS / Permitted Preview" : "Attributed Source",
          is_illustrative: false,
        };

        if (!imageUrl && !item.video_id && src.source_tier === "news" && mediaAttempts < maxMediaFetchesPerSource) {
          imageUrl = await extractOgImageFromArticle(item.canonical_url, src.allowed_host, {
            timeoutMs: 4000,
            fetchImpl,
          });
        }

        if (imageUrl && mediaAttempts < maxMediaFetchesPerSource) {
          mediaAttempts += 1;
          const cached = await fetchAndCacheExternalMedia(sql, imageUrl, {
            extraAllowedHost: src.allowed_host,
            photographer: item.author || "",
            publisher: src.attribution || src.name,
            articleUrl: item.canonical_url,
            license: item.video_id ? "Official YouTube Video Thumbnail" : "Official Publisher Feed Media",
            attributionText: item.author ? `${item.author} · ${src.attribution}` : src.attribution,
            altText: item.title,
            isIllustrative: false,
            timeoutMs: 6500,
            fetchImpl,
          });
          if (cached.ok && cached.id) {
            cachedMediaId = cached.id;
            mediaFetchStatus = item.video_id ? "video_thumb" : "cached";
            mediaCachedCount += 1;
            mediaCredit = {
              ...mediaCredit,
              width: cached.meta?.width || null,
              height: cached.meta?.height || null,
              mime: cached.meta?.mime || "",
            };
          } else {
            mediaFetchStatus = "failed";
          }
        }

        const inserted = await sql`
          insert into math_discovery_item(
            source_id, source_item_id, canonical_url, title, summary, author,
            published_at, expires_at, imported_at, last_seen_at, missing_upstream,
            external_rank_label, external_rank_window,
            status, selected_topic, selected_language,
            subject_category, content_format, metadata,
            image_url, cached_media_id, media_credit, media_fetch_status, video_id
          )
          values(
            ${src.id}, ${item.source_item_id}, ${item.canonical_url}, ${item.title},
            ${item.summary}, ${item.author}, ${item.published_at}, ${item.expires_at || null},
            now(), now(), false,
            ${item.external_rank_label}, ${item.external_rank_window},
            'pending', ${src.default_topic || ""}, ${src.default_language || "en"},
            ${subjectCat}, ${contentFmt}, ${JSON.stringify(item.metadata || {})}::jsonb,
            ${imageUrl}, ${cachedMediaId}, ${JSON.stringify(mediaCredit)}::jsonb,
            ${mediaFetchStatus}, ${item.video_id || ""}
          )
          on conflict do nothing
          returning *
        `;
        if (inserted.length > 0) {
          imported += 1;
          const row = inserted[0];
          const notExpired = !row.expires_at || new Date(row.expires_at).getTime() > Date.now();
          if (
            src.policy === "auto_publish" &&
            publisherId &&
            notExpired &&
            publishedToday < dailyTarget &&
            passesAutomatedModeration(row.title, row.summary)
          ) {
            await autoPublishDiscoveryItem(sql, row, src, publisherId);
            autoPublishedCount += 1;
            publishedToday += 1;
          }
        } else {
          duplicates += 1;
        }
      }

      if (items.length > 0) {
        const pendingRows = await sql`
          select id, source_item_id, canonical_url, missing_upstream
          from math_discovery_item
          where source_id = ${src.id} and status = 'pending'
        `;
        for (const p of pendingRows) {
          if (!seenItemIds.has(p.source_item_id) && !seenCanonicalUrls.has(p.canonical_url)) {
            if (!p.missing_upstream) {
              await sql`update math_discovery_item set missing_upstream = true where id = ${p.id}`;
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
            next_refresh_at = now() + (${intervalMin} || ' minutes')::interval,
            failure_streak = 0,
            backoff_until = null,
            etag = ${fetched.etag || src.etag || ""},
            last_modified = ${fetched.lastModified || src.last_modified || ""},
            last_status = 'ok',
            last_error = ''
        where id = ${src.id}
      `;
      await sql`
        insert into discovery_import_log(
          source_id, source_name, trigger_type, status,
          imported_count, duplicate_count, auto_published_count, duration_ms
        )
        values(
          ${src.id}, ${src.name}, ${triggerType}, 'ok',
          ${imported}, ${duplicates}, ${autoPublishedCount}, ${Date.now() - startedAt}
        )
      `;
      results.push({
        source_id: src.id,
        name: src.name,
        status: "ok",
        imported,
        duplicates,
        auto_published: autoPublishedCount,
        media_cached: mediaCachedCount,
        removed: vanished,
        missing_upstream: vanished,
        error: "",
      });
    } catch (err) {
      const safeErr = sanitizePlainText(err instanceof Error ? err.message : "import_failed", 160);
      const nextStreak = Number(src.failure_streak || 0) + 1;
      const backoffMinutes = Math.min(360, Math.pow(2, Math.min(6, nextStreak)) * 5);
      await sql`
        update math_discovery_source
        set last_fetched_at = now(),
            failure_streak = ${nextStreak},
            backoff_until = now() + (${backoffMinutes} || ' minutes')::interval,
            next_refresh_at = now() + (${backoffMinutes} || ' minutes')::interval,
            last_status = 'error',
            last_error = ${safeErr}
        where id = ${src.id}
      `;
      await sql`
        insert into discovery_import_log(
          source_id, source_name, trigger_type, status, error_message, duration_ms
        )
        values(${src.id}, ${src.name}, ${triggerType}, 'error', ${safeErr}, ${Date.now() - startedAt})
      `;
      results.push({
        source_id: src.id,
        name: src.name,
        status: "error",
        imported: 0,
        duplicates: 0,
        auto_published: 0,
        media_cached: 0,
        removed: 0,
        missing_upstream: 0,
        error: safeErr,
      });
    }
  }

  return { ok: true, results };
}

/**
 * Publishes up to `count` balanced evergreen educational posts from the 64-post library
 * respecting configured category_weights and avoiding repeats until the library cycles.
 */
export async function publishEvergreenFallbackBatch(sql, { count = 3, publisherId = null } = {}) {
  const actorId = publisherId || (await getAcademyPublisherId(sql));
  if (!actorId) return { ok: true, published: [] };

  const [cfg] = await sql`select * from discovery_automation_config where id = 1`;
  const weights =
    cfg?.category_weights && typeof cfg.category_weights === "object"
      ? cfg.category_weights
      : DEFAULT_CATEGORY_WEIGHTS;

  const usedRows = await sql`select code, subject_category, publish_count from evergreen_library_usage`;
  const usedSet = new Set(usedRows.map((r) => r.code));
  const categoryUsage = new Map();
  for (const r of usedRows) {
    categoryUsage.set(r.subject_category, (categoryUsage.get(r.subject_category) || 0) + 1);
  }

  // Combine Sprint 01.2 Scientific Mini-Articles (prioritized!) + existing 64-post evergreen library
  const existingStarterCodes = await sql`select starter_code from community_post where starter_code <> ''`;
  const existingStarterSet = new Set(existingStarterCodes.map((r) => r.starter_code));
  const combinedLibrary = [...SCIENTIFIC_ARTICLES_CATALOG, ...EVERGREEN_EDUCATIONAL_LIBRARY];
  const unused = combinedLibrary.filter((e) => !usedSet.has(e.code) && !existingStarterSet.has(e.code));
  const published = [];

  for (let i = 0; i < count; i += 1) {
    const remaining = unused.filter((u) => !published.some((p) => p.code === u.code));
    if (!remaining.length) break;

    const totalUsed = [...categoryUsage.values()].reduce((a, b) => a + b, 0) + 1;
    let bestItem = remaining[0];
    let bestDeficit = -Infinity;

    for (const candidate of remaining) {
      const targetShare = Number(weights[candidate.subject_category] ?? 5) / 100;
      const actualShare = (categoryUsage.get(candidate.subject_category) || 0) / totalUsed;
      // Gently favor rich Sprint 01.2 scientific mini-articles when deficit ties
      const richBonus = candidate.discussion_prompt ? 0.04 : 0;
      const deficit = targetShare - actualShare + richBonus;
      if (deficit > bestDeficit) {
        bestDeficit = deficit;
        bestItem = candidate;
      }
    }

    const mediaFmt =
      bestItem.media_format ||
      inferMediaFormat(bestItem.content_format, bestItem.subject_category, {
        hasVideo: false,
        hasPhoto: false,
      });

    const [created] = await sql`
      insert into community_post(
        author, kind, content_format, subject_category, media_format, visual_spec, metadata,
        summary_en, summary_si, translation_source, discussion_prompt, starter_code,
        is_evergreen, audience, topic, language, title, body,
        external_url, external_source_name, external_creator, source_verified, source_available
      )
      values(
        ${actorId}, ${bestItem.kind || "article"}, ${bestItem.content_format},
        ${bestItem.subject_category}, ${mediaFmt},
        ${JSON.stringify(bestItem.visual_spec || {})}::jsonb,
        ${JSON.stringify(bestItem.metadata || {})}::jsonb,
        ${bestItem.body}, ${bestItem.summary_si || ""}, ${bestItem.summary_si ? "teacher" : "original"},
        ${bestItem.discussion_prompt || ""}, ${bestItem.code},
        true, 'academy', ${bestItem.topic}, 'both',
        ${bestItem.title}, ${bestItem.body},
        ${bestItem.external_url || ""},
        ${bestItem.publisher || "Integral Academy Library"},
        ${bestItem.publisher || "Integral Academy Editorial"},
        true, true
      )
      returning id, created
    `;

    await sql`
      insert into evergreen_library_usage(code, post_id, subject_category, published_at, publish_count)
      values(${bestItem.code}, ${created.id}, ${bestItem.subject_category}, now(), 1)
      on conflict (code) do update
      set post_id = excluded.post_id, published_at = now(), publish_count = evergreen_library_usage.publish_count + 1
    `;

    categoryUsage.set(
      bestItem.subject_category,
      (categoryUsage.get(bestItem.subject_category) || 0) + 1,
    );

    emitFeedEvent({
      type: "new_post",
      post_id: created.id,
      audience: "academy",
      paper_batch: null,
      author_id: actorId,
      topic: bestItem.topic,
      subject_category: bestItem.subject_category,
      created: created.created,
    });

    published.push({ code: bestItem.code, post_id: created.id, title: bestItem.title, category: bestItem.subject_category });
  }

  return { ok: true, published };
}

/**
 * Persistent Asia/Colombo scheduled publication cycle (runs autonomously in background without admin login):
 * 1) Publishes due teacher-scheduled discovery items (`scheduled_for <= now()`).
 * 2) Refreshes due active sources respecting per-tier intervals & retry backoff.
 * 3) Falls back to balanced evergreen posts only if daily target still has remaining slots.
 */
let schedulerTickActive = false;

export async function runDiscoverySchedulerTick(
  sql,
  { force = false, fallbackBatchSize = 2, skipExternalRefresh = false, timeoutMs = 7000, fetchImpl = globalThis.fetch } = {},
) {
  if (schedulerTickActive && !force) {
    return { ok: true, skipped: "already_running" };
  }
  schedulerTickActive = true;
  try {
    await sql`insert into discovery_automation_config(id) values(1) on conflict do nothing`;
    const [cfg] = await sql`select * from discovery_automation_config where id = 1`;
    if (!cfg) return { ok: false, skipped: "no_config" };
    if (!cfg.automation_enabled && !force) {
      return { ok: true, skipped: "automation_disabled" };
    }

    const publisherId = await getAcademyPublisherId(sql);
    if (!publisherId) return { ok: true, skipped: "no_publisher" };

    // 1. Publish due teacher-scheduled discovery items
    const dueScheduled = await sql`
      select i.*, s.name as source_name, s.attribution as source_attribution, s.source_tier, s.subject_category as src_category
      from math_discovery_item i
      join math_discovery_source s on s.id = i.source_id
      where i.status = 'pending'
        and i.scheduled_for is not null
        and i.scheduled_for <= now()
      order by i.scheduled_for asc
      limit 10
    `;
    let scheduledPublished = 0;
    for (const item of dueScheduled) {
      await autoPublishDiscoveryItem(
        sql,
        item,
        { name: item.source_name, attribution: item.source_attribution, source_tier: item.source_tier, subject_category: item.src_category },
        publisherId,
      );
      scheduledPublished += 1;
    }

    // 2. Refresh due active sources (respecting per-tier intervals and backoff)
    const importResults = [];
    if (!skipExternalRefresh) {
      const activeSources = await sql`
        select * from math_discovery_source
        where active = true
          and coalesce(policy, 'teacher_approval') <> 'disabled'
          and kind <> 'link_curated'
        order by coalesce(last_fetched_at, '1970-01-01'::timestamptz) asc, id asc
      `;
      const nowMs = Date.now();
      // Staggered refresh: process up to 6 due sources per cycle to stay polite to external hosts
      let processed = 0;
      for (const src of activeSources) {
        if (!force && src.backoff_until && new Date(src.backoff_until).getTime() > nowMs) continue;
        const tierDefault =
          src.source_tier === "scholarship"
            ? cfg.scholarship_interval_minutes
            : src.source_tier === "university_ranking"
              ? cfg.ranking_interval_minutes
              : src.source_tier === "video"
                ? cfg.video_interval_minutes || 45
                : cfg.news_interval_minutes;
        const intervalMin = Math.max(5, Number(src.refresh_interval_minutes || tierDefault || 20));
        const lastMs = src.last_fetched_at ? new Date(src.last_fetched_at).getTime() : 0;
        if (force || nowMs - lastMs >= intervalMin * 60_000) {
          const res = await importDiscoverySources(sql, {
            sourceId: src.id,
            timeoutMs,
            fetchImpl,
            triggerType: "scheduler",
          });
          importResults.push(...res.results);
          processed += 1;
          if (!force && processed >= 6) break;
        }
      }
    }

    // 3. Fill remaining daily Asia/Colombo target with balanced evergreen fallback if needed
    const publishedToday = await countCuratedPublishedTodayColombo(sql);
    const remainingToday = Math.max(0, Number(cfg.daily_post_target || 16) - publishedToday);
    const toFallback = Math.min(remainingToday, Math.max(0, fallbackBatchSize));
    const fallback =
      toFallback > 0
        ? await publishEvergreenFallbackBatch(sql, { count: toFallback, publisherId })
        : { ok: true, published: [] };

    await sql`update discovery_automation_config set last_scheduler_run_at = now() where id = 1`;

    return {
      ok: true,
      scheduled_published: scheduledPublished,
      import_results: importResults,
      evergreen_published: fallback.published,
      published_today: publishedToday + fallback.published.length,
      daily_target: Number(cfg.daily_post_target || 16),
    };
  } finally {
    schedulerTickActive = false;
  }
}

// Guarded background scheduled refresh worker (runs autonomously without admin opening dashboard!)
let discoveryWorkerTimer = null;
let discoveryWarmupTimer = null;
let discoveryWorkerRunning = false;

export function startDiscoveryRefreshWorker(
  sql,
  {
    intervalMs = Number(process.env.IA_DISCOVERY_REFRESH_INTERVAL_MS || 600_000),
    timeoutMs = 7000,
    fetchImpl = globalThis.fetch,
    forceInTest = false,
    onTick = null,
  } = {},
) {
  if (discoveryWorkerTimer) return false;
  if (process.env.VITEST && !forceInTest) return false;
  if (process.env.IA_DISCOVERY_AUTO_REFRESH === "0" && !forceInTest) return false;
  const minInterval = forceInTest ? 20 : 60_000;
  const safeInterval = Math.max(minInterval, Math.min(86_400_000, Number(intervalMs) || 600_000));

  const runTick = async () => {
    if (discoveryWorkerRunning) return;
    discoveryWorkerRunning = true;
    try {
      const res = forceInTest
        ? await importDiscoverySources(sql, { timeoutMs, fetchImpl, triggerType: "worker" })
        : await runDiscoverySchedulerTick(sql, { force: false, fallbackBatchSize: 1, timeoutMs, fetchImpl });
      if (typeof onTick === "function") onTick(res);
    } catch {
      // Non-fatal background refresh error; retried on next tick
    } finally {
      discoveryWorkerRunning = false;
    }
  };

  discoveryWorkerTimer = setInterval(runTick, safeInterval);
  if (typeof discoveryWorkerTimer.unref === "function") discoveryWorkerTimer.unref();

  if (!forceInTest) {
    // Non-blocking startup tick after 45s so fresh deployments refresh automatically
    discoveryWarmupTimer = setTimeout(runTick, 45_000);
    if (typeof discoveryWarmupTimer.unref === "function") discoveryWarmupTimer.unref();
  }
  return true;
}

export function stopDiscoveryRefreshWorker() {
  if (discoveryWorkerTimer) {
    clearInterval(discoveryWorkerTimer);
    discoveryWorkerTimer = null;
  }
  if (discoveryWarmupTimer) {
    clearTimeout(discoveryWarmupTimer);
    discoveryWarmupTimer = null;
  }
}

export async function discoveryAdminAction(sql, action, b, user) {
  requireValue(["owner", "admin"].includes(user.role), 403, "denied");

  if (action === "admin-discovery-data") {
    const [sources, items, configRows, logs, usedRows, publishedToday, diagRows, mediaFailRows, dupSumRows, expiredRows] =
      await Promise.all([
        sql`
          select s.*, a.login as created_by_login
          from math_discovery_source s
          join account a on a.id = s.created_by
          order by s.id desc
        `,
        sql`
          select
            i.*,
            s.name as source_name,
            s.attribution as source_attribution,
            s.kind as source_kind,
            s.policy as source_policy,
            pb.title as batch_title,
            r.login as reviewed_by_login
          from math_discovery_item i
          join math_discovery_source s on s.id = i.source_id
          left join paper_batch pb on pb.id = i.selected_batch
          left join account r on r.id = i.reviewed_by
          order by (i.status = 'pending') desc, i.id desc
          limit 150
        `,
        sql`select * from discovery_automation_config where id = 1`,
        sql`select * from discovery_import_log order by id desc limit 60`,
        sql`select count(*)::int as n from evergreen_library_usage`,
        countCuratedPublishedTodayColombo(sql),
        sql`
          select
            count(*)::int as total_posts,
            count(*) filter (where cached_media_id is not null or media_bytes is not null)::int as posts_with_photos,
            count(*) filter (where media_format = 'video' or external_url ~* '(youtube\\.com|youtu\\.be)')::int as video_embeds,
            count(*) filter (where is_evergreen = true)::int as evergreen_posts
          from community_post
          where status = 'published' and coalesce(is_synthetic, false) = false
        `,
        sql`select count(*)::int as n from external_media_cache where status = 'failed'`,
        sql`select coalesce(sum(duplicate_count), 0)::int as n from discovery_import_log`,
        sql`select count(*)::int as n from community_post where expires_at is not null and expires_at <= now()`,
      ]);

    const rawCfg = configRows[0];
    const parseJsonField = (val, fallback) => {
      if (!val) return fallback;
      if (typeof val === "object" && !Array.isArray(val)) return val;
      try {
        const parsed = JSON.parse(String(val));
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : fallback;
      } catch {
        return fallback;
      }
    };
    const cfg = rawCfg
      ? {
          ...rawCfg,
          category_weights: parseJsonField(rawCfg.category_weights, DEFAULT_CATEGORY_WEIGHTS),
          media_weights: parseJsonField(rawCfg.media_weights, DEFAULT_MEDIA_WEIGHTS),
        }
      : {
          automation_enabled: true,
          daily_post_target: 15,
          news_interval_minutes: 20,
          video_interval_minutes: 45,
          scholarship_interval_minutes: 360,
          ranking_interval_minutes: 1440,
          category_weights: DEFAULT_CATEGORY_WEIGHTS,
          media_weights: DEFAULT_MEDIA_WEIGHTS,
          exploration_pct: 15,
        };

    return {
      sources,
      items,
      config: cfg,
      logs,
      presets: VERIFIED_SOURCE_PRESETS,
      evergreen_stats: {
        total_library: EVERGREEN_EDUCATIONAL_LIBRARY.length + SCIENTIFIC_ARTICLES_CATALOG.length,
        published_unique: Number(usedRows[0]?.n || 0),
        published_today_colombo: publishedToday,
      },
      diagnostics: {
        total_imported: items.length,
        published_articles: Number(diagRows[0]?.total_posts || 0),
        pending_approval: items.filter((i) => i.status === "pending").length,
        articles_with_photos: Number(diagRows[0]?.posts_with_photos || 0),
        available_video_embeds: Number(diagRows[0]?.video_embeds || 0),
        evergreen_posts: Number(diagRows[0]?.evergreen_posts || 0),
        failed_media_retrievals: Number(mediaFailRows[0]?.n || 0),
        duplicates_skipped: Number(dupSumRows[0]?.n || 0),
        expired_opportunities: Number(expiredRows[0]?.n || 0),
        automation_enabled: Boolean(cfg.automation_enabled),
        working_sources: sources.filter((s) => s.last_status === "ok" || s.last_status === "not_modified").length,
        failed_sources: sources.filter((s) => s.last_status === "error").length,
      },
    };
  }

  if (action === "discovery-config-save") {
    const automationEnabled = b.automation_enabled === undefined ? true : Boolean(b.automation_enabled);
    const dailyTarget = Math.max(1, Math.min(30, Number(b.daily_post_target || 15)));
    const newsMin = Math.max(5, Math.min(1440, Number(b.news_interval_minutes || 20)));
    const videoMin = Math.max(15, Math.min(1440, Number(b.video_interval_minutes || 45)));
    const scholarshipMin = Math.max(30, Math.min(10080, Number(b.scholarship_interval_minutes || 360)));
    const rankingMin = Math.max(60, Math.min(10080, Number(b.ranking_interval_minutes || 1440)));
    const explorationPct = Math.max(0, Math.min(40, Number(b.exploration_pct ?? 15)));

    let categoryWeights = { ...DEFAULT_CATEGORY_WEIGHTS };
    if (b.category_weights && typeof b.category_weights === "object") {
      const cleaned = {};
      for (const cat of SUBJECT_CATEGORIES) {
        const val = Number(b.category_weights[cat.key] ?? cat.defaultPct);
        cleaned[cat.key] = Math.max(0, Math.min(100, Number.isFinite(val) ? Math.round(val) : cat.defaultPct));
      }
      categoryWeights = cleaned;
    }

    let mediaWeights = { ...DEFAULT_MEDIA_WEIGHTS };
    if (b.media_weights && typeof b.media_weights === "object") {
      const cleaned = {};
      for (const mf of MEDIA_FORMATS) {
        const val = Number(b.media_weights[mf.key] ?? mf.defaultPct);
        cleaned[mf.key] = Math.max(0, Math.min(100, Number.isFinite(val) ? Math.round(val) : mf.defaultPct));
      }
      mediaWeights = cleaned;
    }

    await sql`
      insert into discovery_automation_config(
        id, automation_enabled, daily_post_target,
        news_interval_minutes, video_interval_minutes, scholarship_interval_minutes, ranking_interval_minutes,
        category_weights, media_weights, exploration_pct, updated_by, updated_at
      )
      values(
        1, ${automationEnabled}, ${dailyTarget},
        ${newsMin}, ${videoMin}, ${scholarshipMin}, ${rankingMin},
        ${JSON.stringify(categoryWeights)}::jsonb, ${JSON.stringify(mediaWeights)}::jsonb,
        ${explorationPct}, ${user.id}, now()
      )
      on conflict (id) do update
      set automation_enabled = excluded.automation_enabled,
          daily_post_target = excluded.daily_post_target,
          news_interval_minutes = excluded.news_interval_minutes,
          video_interval_minutes = excluded.video_interval_minutes,
          scholarship_interval_minutes = excluded.scholarship_interval_minutes,
          ranking_interval_minutes = excluded.ranking_interval_minutes,
          category_weights = excluded.category_weights,
          media_weights = excluded.media_weights,
          exploration_pct = excluded.exploration_pct,
          updated_by = excluded.updated_by,
          updated_at = now()
    `;
    return { ok: true };
  }

  if (action === "discovery-seed-presets") {
    let added = 0;
    for (const preset of VERIFIED_SOURCE_PRESETS) {
      const validated = validateApprovedSourceUrl(preset.feed_url);
      // Newly added sources ALWAYS default to `teacher_approval` policy!
      const inserted = await sql`
        insert into math_discovery_source(
          name, kind, feed_url, allowed_host, attribution, default_topic, default_language,
          active, policy, source_tier, subject_category, refresh_interval_minutes,
          terms_note, portal_url, created_by
        )
        values(
          ${preset.name}, ${preset.kind}, ${validated.url}, ${validated.host},
          ${preset.attribution}, ${preset.default_topic}, 'en',
          true, 'teacher_approval', ${preset.source_tier}, ${preset.subject_category},
          ${preset.refresh_interval_minutes}, ${preset.terms_note}, ${preset.portal_url}, ${user.id}
        )
        on conflict do nothing
        returning id
      `;
      if (inserted.length > 0) added += 1;
    }
    return { ok: true, added, total_presets: VERIFIED_SOURCE_PRESETS.length };
  }

  if (action === "discovery-scheduler-run") {
    const batchSize = Math.max(0, Math.min(10, Number(b.fallback_count ?? 2)));
    const skipExternalRefresh = Boolean(b.skip_external_refresh);
    return await runDiscoverySchedulerTick(sql, { force: true, fallbackBatchSize: batchSize, skipExternalRefresh });
  }

  if (action === "discovery-curate-link") {
    const validated = validateApprovedSourceUrl(b.url);
    const title = text(b.title, 180);
    const commentary = text(b.body, 6000);
    const publisher = text(b.publisher, 140);
    const author = typeof b.author === "string" ? b.author.trim().slice(0, 120) : "";
    const topic = typeof b.topic === "string" ? b.topic.trim().slice(0, 80) : "";
    const rawCat = String(b.subject_category || "pure_maths");
    const subjectCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : "pure_maths";
    const rawFmt = String(b.content_format || "math_discovery");
    const contentFormat = VALID_FORMATS.has(rawFmt) ? rawFmt : "math_discovery";
    const language = ["en", "si", "both"].includes(b.language) ? b.language : "both";
    const audience = ["public", "academy", "batch"].includes(b.audience) ? b.audience : "academy";
    let paperBatch = null;
    if (audience === "batch") {
      paperBatch = posId(b.paper_batch);
    }

    const expiresAt = parseOptionalDate(b.expires_at);
    const sourcePublishedAt = parseOptionalDate(b.source_published_at);
    const metadata = {};
    if (b.eligibility) metadata.eligibility = String(b.eligibility).trim().slice(0, 300);
    if (b.ranking_publisher) metadata.ranking_publisher = String(b.ranking_publisher).trim().slice(0, 120);
    if (b.ranking_year) metadata.ranking_year = String(b.ranking_year).trim().slice(0, 12);
    if (contentFormat === "scholarship" && expiresAt) metadata.deadline = expiresAt;
    if (contentFormat === "scholarship") {
      requireValue(Boolean(expiresAt), 400, "deadline");
    }
    if (contentFormat === "university_spotlight" && b.ranking_publisher) {
      requireValue(Boolean(metadata.ranking_year), 400, "ranking_year");
    }

    let cachedMediaId = null;
    let mediaCredit = {};
    if (typeof b.image_url === "string" && b.image_url.trim()) {
      const cached = await fetchAndCacheExternalMedia(sql, b.image_url.trim(), {
        extraAllowedHost: validated.host,
        photographer: author,
        publisher,
        articleUrl: validated.url,
        license: String(b.license || "Licensed / Attributed Source"),
        attributionText: author ? `${author} · ${publisher}` : publisher,
        altText: title,
        isIllustrative: Boolean(b.is_illustrative),
      });
      if (cached.ok && cached.id) {
        cachedMediaId = cached.id;
        mediaCredit = {
          photographer: author,
          publisher,
          license: String(b.license || "Licensed / Attributed Source"),
          is_illustrative: Boolean(b.is_illustrative),
        };
      }
    }

    const hasVideo = /youtube\.com|youtu\.be/i.test(validated.url);
    const mediaFmt = inferMediaFormat(contentFormat, subjectCategory, {
      hasVideo,
      hasPhoto: Boolean(cachedMediaId),
    });

    const visualSpec =
      cachedMediaId || hasVideo
        ? {}
        : buildCuratedVisualSpec(
            {
              subject_category: subjectCategory,
              content_format: contentFormat,
              selected_topic: topic,
              canonical_url: validated.url,
              expires_at: expiresAt,
            },
            { name: publisher, attribution: publisher, source_tier: contentFormat === "scholarship" ? "scholarship" : "news" },
          );
    if (visualSpec.template && metadata.ranking_publisher && metadata.ranking_year) {
      visualSpec.ranking_publisher = metadata.ranking_publisher;
      visualSpec.ranking_year = metadata.ranking_year;
      visualSpec.badge = `${metadata.ranking_publisher} · ${metadata.ranking_year}`;
    }

    const credit = author ? `${author} · ${publisher}`.slice(0, 140) : publisher.slice(0, 140);
    const summarySi = typeof b.summary_si === "string" ? b.summary_si.trim().slice(0, 1500) : "";

    const [created] = await sql`
      insert into community_post(
        author, kind, content_format, subject_category, media_format,
        visual_spec, metadata, cached_media_id, external_media_url, media_credit,
        summary_en, summary_si, translation_source,
        source_published_at, expires_at, is_evergreen,
        audience, paper_batch, topic, language, title, body,
        external_url, external_creator, external_source_name,
        source_verified, source_available
      )
      values(
        ${user.id}, 'curated', ${contentFormat}, ${subjectCategory}, ${mediaFmt},
        ${JSON.stringify(visualSpec)}::jsonb, ${JSON.stringify(metadata)}::jsonb,
        ${cachedMediaId}, ${typeof b.image_url === "string" ? b.image_url.trim().slice(0, 600) : ""},
        ${JSON.stringify(mediaCredit)}::jsonb,
        ${commentary.slice(0, 500)}, ${summarySi}, ${summarySi ? "teacher" : "original"},
        ${sourcePublishedAt}, ${expiresAt}, false,
        ${audience}, ${paperBatch}, ${topic}, ${language}, ${title}, ${commentary},
        ${validated.url}, ${credit}, ${publisher},
        true, true
      )
      returning id, created
    `;

    emitFeedEvent({
      type: "new_post",
      post_id: created.id,
      audience,
      paper_batch: paperBatch,
      author_id: user.id,
      topic,
      subject_category: subjectCategory,
      created: created.created,
    });

    return { ok: true, id: created.id };
  }

  if (action === "discovery-source-save") {
    const name = text(b.name, 100);
    const kind = String(b.kind || "");
    requireValue(["rss", "atom", "json_api", "link_curated"].includes(kind), 400, "invalid");
    const validated = validateApprovedSourceUrl(b.feed_url);
    const attribution = text(b.attribution, 140);
    const defaultTopic = typeof b.default_topic === "string" ? b.default_topic.trim().slice(0, 80) : "";
    const langRaw = String(b.default_language || "en");
    const defaultLanguage = ["en", "si", "both"].includes(langRaw) ? langRaw : "en";
    const active = b.active === undefined ? true : Boolean(b.active);
    const rawPolicy = String(b.policy || "teacher_approval");
    const policy = ["auto_publish", "teacher_approval", "disabled"].includes(rawPolicy)
      ? rawPolicy
      : "teacher_approval";
    const rawTier = String(b.source_tier || (kind === "link_curated" ? "link_curated" : "news"));
    const sourceTier = ["news", "scholarship", "university_ranking", "video", "link_curated"].includes(rawTier)
      ? rawTier
      : "news";
    const rawCat = String(b.subject_category || "pure_maths");
    const subjectCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : "pure_maths";
    const refreshInterval = Math.max(5, Math.min(10080, Number(b.refresh_interval_minutes || 30)));
    const termsNote = typeof b.terms_note === "string" ? b.terms_note.trim().slice(0, 400) : "";
    const portalUrl = typeof b.portal_url === "string" ? b.portal_url.trim().slice(0, 400) : "";

    if (b.id) {
      const id = posId(b.id);
      const rows = await sql`
        update math_discovery_source
        set name = ${name}, kind = ${kind}, feed_url = ${validated.url}, allowed_host = ${validated.host},
            attribution = ${attribution}, default_topic = ${defaultTopic},
            default_language = ${defaultLanguage}, active = ${policy !== "disabled" && active},
            policy = ${policy}, source_tier = ${sourceTier}, subject_category = ${subjectCategory},
            refresh_interval_minutes = ${refreshInterval}, terms_note = ${termsNote}, portal_url = ${portalUrl}
        where id = ${id}
        returning id, name, allowed_host, policy
      `;
      requireValue(rows.length === 1, 404, "missing");
      return { ok: true, id: rows[0].id, allowed_host: rows[0].allowed_host, policy: rows[0].policy };
    }

    // Newly added sources ALWAYS default to `teacher_approval` unless explicitly disabled
    const initialPolicy = b.policy === "disabled" ? "disabled" : "teacher_approval";
    const [created] = await sql`
      insert into math_discovery_source(
        name, kind, feed_url, allowed_host, attribution, default_topic, default_language,
        active, policy, source_tier, subject_category, refresh_interval_minutes,
        terms_note, portal_url, created_by
      )
      values(
        ${name}, ${kind}, ${validated.url}, ${validated.host}, ${attribution},
        ${defaultTopic}, ${defaultLanguage}, ${initialPolicy !== "disabled" && active},
        ${initialPolicy}, ${sourceTier}, ${subjectCategory}, ${refreshInterval},
        ${termsNote}, ${portalUrl}, ${user.id}
      )
      returning id, name, allowed_host, policy
    `;
    return { ok: true, id: created.id, allowed_host: created.allowed_host, policy: created.policy };
  }

  if (action === "discovery-import") {
    const sourceId = b.source_id ? posId(b.source_id) : null;
    return await importDiscoverySources(sql, { sourceId, triggerType: "manual" });
  }

  if (action === "discovery-review") {
    const itemId = posId(b.id);
    const decision = String(b.decision || "");
    requireValue(["approve", "schedule", "dismiss", "withdraw"].includes(decision), 400, "invalid");

    const result = await sql.begin(async (tx) => {
      const [item] = await tx`
        select i.*, s.name as source_name, s.attribution as source_attribution, s.source_tier, s.subject_category as src_category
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

      if (decision === "schedule") {
        const scheduledFor = parseOptionalDate(b.scheduled_for);
        requireValue(Boolean(scheduledFor), 400, "invalid");
        const teachingNote = typeof b.teaching_note === "string" ? b.teaching_note.trim().slice(0, 3000) : item.teaching_note;
        await tx`
          update math_discovery_item
          set scheduled_for = ${scheduledFor}, teaching_note = ${teachingNote},
              reviewed_by = ${user.id}, reviewed_at = now()
          where id = ${itemId}
        `;
        return { ok: true, status: "scheduled", scheduled_for: scheduledFor };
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
      const editedTitle = typeof b.title === "string" && b.title.trim() ? b.title.trim().slice(0, 180) : item.title;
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

      const subjectCategory = VALID_CATEGORIES.has(b.subject_category || item.subject_category || item.src_category)
        ? b.subject_category || item.subject_category || item.src_category
        : "pure_maths";
      const contentFormat = VALID_FORMATS.has(b.content_format || item.content_format)
        ? b.content_format || item.content_format
        : inferContentFormat(subjectCategory, item.source_tier, item.canonical_url);
      const expiresAt = parseOptionalDate(b.expires_at) || item.expires_at || null;
      const pinned = Boolean(b.pinned);

      const credit = item.author
        ? `${item.author} · ${item.source_attribution}`.slice(0, 140)
        : item.source_attribution.slice(0, 140);
      const bodyText = teachingNote || item.summary || `Recommended from ${item.source_name}.`;
      const hasVideo = Boolean(item.video_id) || /youtube\.com|youtu\.be/i.test(String(item.canonical_url || ""));
      const hasPhoto = Boolean(item.cached_media_id) && !hasVideo;
      const mediaFmt = inferMediaFormat(contentFormat, subjectCategory, { hasVideo, hasPhoto });
      const visualSpec =
        hasPhoto || hasVideo
          ? {}
          : buildCuratedVisualSpec(
              { ...item, subject_category: subjectCategory, content_format: contentFormat, selected_topic: topic, expires_at: expiresAt },
              { name: item.source_name, attribution: item.source_attribution, source_tier: item.source_tier },
            );
      const mediaCredit = item.media_credit && typeof item.media_credit === "object" ? item.media_credit : {};

      let postId = item.published_post_id;
      if (postId) {
        await tx`
          update community_post
          set audience = ${audience}, paper_batch = ${paperBatch}, topic = ${topic},
              language = ${language}, title = ${editedTitle}, body = ${bodyText},
              content_format = ${contentFormat}, subject_category = ${subjectCategory},
              media_format = ${mediaFmt}, visual_spec = ${JSON.stringify(visualSpec)}::jsonb,
              cached_media_id = ${item.cached_media_id || null},
              external_media_url = ${item.image_url || ""},
              media_credit = ${JSON.stringify(mediaCredit)}::jsonb,
              source_published_at = ${item.published_at || null},
              expires_at = ${expiresAt}, pinned = ${pinned},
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
            author, kind, content_format, subject_category, media_format,
            visual_spec, cached_media_id, external_media_url, media_credit,
            source_published_at, expires_at, is_evergreen, pinned,
            audience, paper_batch, topic, language, title, body,
            external_url, external_creator, external_source_name,
            external_rank_label, external_rank_window, discovery_item_id,
            source_verified, source_available
          )
          values(
            ${user.id}, 'curated', ${contentFormat}, ${subjectCategory}, ${mediaFmt},
            ${JSON.stringify(visualSpec)}::jsonb,
            ${item.cached_media_id || null}, ${item.image_url || ""}, ${JSON.stringify(mediaCredit)}::jsonb,
            ${item.published_at || null}, ${expiresAt}, false, ${pinned},
            ${audience}, ${paperBatch}, ${topic}, ${language},
            ${editedTitle}, ${bodyText}, ${item.canonical_url}, ${credit},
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
            title = ${editedTitle},
            teaching_note = ${teachingNote},
            selected_topic = ${topic},
            selected_language = ${language},
            selected_audience = ${audience},
            selected_batch = ${paperBatch},
            subject_category = ${subjectCategory},
            content_format = ${contentFormat},
            expires_at = ${expiresAt},
            published_post_id = ${postId},
            reviewed_by = ${user.id},
            reviewed_at = now()
        where id = ${itemId}
      `;
      await tx`
        insert into moderation_audit(target_type, target_id, actor, action, reason, snapshot)
        values('post', ${postId}, ${user.id}, 'approve_discovery', ${item.source_name}, ${editedTitle.slice(0, 200)})
      `;
      return { ok: true, status: "approved", post_id: postId, audience, paperBatch, topic, subjectCategory };
    });

    if (result.status === "approved" && result.post_id) {
      emitFeedEvent({
        type: "new_post",
        post_id: result.post_id,
        audience: result.audience,
        paper_batch: result.paperBatch,
        author_id: user.id,
        topic: result.topic,
        subject_category: result.subjectCategory,
      });
    } else if (result.status === "withdrawn" && result.post_id) {
      emitFeedEvent({
        type: "post_removed",
        post_id: result.post_id,
        audience: "academy",
      });
    }

    return { ok: true, status: result.status, post_id: result.post_id, scheduled_for: result.scheduled_for };
  }

  throw new Problem(404, "missing");
}
