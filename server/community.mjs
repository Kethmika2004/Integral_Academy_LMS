import { randomBytes } from "node:crypto";
import { Problem, requireValue, text } from "./accounts.mjs";
import { parseYouTubeId } from "./enrollment.mjs";
import { hasPaperBatchAccess, profileImageBytes } from "./papers.mjs";
import { emitFeedEvent } from "./feed-events.mjs";
import { CONTENT_FORMATS, SUBJECT_CATEGORIES } from "./educational-library.mjs";

const VALID_SUBJECT_CATEGORIES = new Set(SUBJECT_CATEGORIES.map((c) => c.key));
const VALID_CONTENT_FORMATS = new Set(CONTENT_FORMATS);

// Bounded LRU session cache so cursor pagination stays 100% deterministic throughout a scroll session
// without reshuffling previously loaded posts as `viewed` signals arrive.
const FEED_SESSION_TTL_MS = 25 * 60 * 1000;
const FEED_SESSION_MAX = 400;
const feedSessionCache = new Map();

function getFeedSession(key) {
  const hit = feedSessionCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.createdAt > FEED_SESSION_TTL_MS) {
    feedSessionCache.delete(key);
    return null;
  }
  // Refresh LRU order
  feedSessionCache.delete(key);
  feedSessionCache.set(key, hit);
  return hit;
}

function setFeedSession(key, value) {
  if (feedSessionCache.has(key)) feedSessionCache.delete(key);
  feedSessionCache.set(key, { ...value, createdAt: Date.now() });
  while (feedSessionCache.size > FEED_SESSION_MAX) {
    const oldestKey = feedSessionCache.keys().next().value;
    if (oldestKey === undefined) break;
    feedSessionCache.delete(oldestKey);
  }
}

export function clearFeedSessionCache() {
  feedSessionCache.clear();
}

const posId = (v) => {
  const n = Number(v);
  requireValue(Number.isSafeInteger(n) && n > 0);
  return n;
};

export function videoBytes(base64, mimeRaw, durationRaw) {
  requireValue(typeof base64 === "string" && base64.length > 0 && base64.length <= 8500000, 400, "videoFile");
  const duration = Number(durationRaw);
  requireValue(Number.isFinite(duration) && duration >= 1 && duration <= 120, 400, "videoDuration");
  const buf = Buffer.from(base64, "base64");
  requireValue(buf.length >= 16 && buf.length <= 6 * 1024 * 1024, 400, "videoFile");

  const mime = String(mimeRaw || "").toLowerCase();
  const isMp4 = buf.length >= 12 && buf.subarray(4, 8).toString("ascii") === "ftyp";
  const isWebm =
    buf.length >= 4 &&
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3;

  if (isMp4 && (!mime || mime === "video/mp4")) {
    return { bytes: buf, mime: "video/mp4", duration: Math.round(duration) };
  }
  if (isWebm && (!mime || mime === "video/webm")) {
    return { bytes: buf, mime: "video/webm", duration: Math.round(duration) };
  }
  throw new Problem(400, "videoFile");
}

function parseExternalUrl(raw) {
  const trimmed = text(raw, 500);
  let url;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Problem(400, "invalid");
  }
  requireValue(["http:", "https:"].includes(url.protocol), 400, "invalid");
  let youtubeId = "";
  try {
    youtubeId = parseYouTubeId(trimmed);
  } catch {
    youtubeId = "";
  }
  return { url: url.toString(), youtubeId };
}

export async function studentBatchIds(sql, userId) {
  const rows = await sql`
    select pb.id
    from paper_batch pb
    where exists(
      select 1 from paper_batch_access pba
      where pba.student = ${userId} and pba.paper_batch = pb.id and pba.status = 'approved'
    )
    or exists(
      select 1 from access_grant g
      join month m on m.id = g.month
      where pb.bundled_month is not null
        and g.month = pb.bundled_month
        and g.student = ${userId}
        and not g.revoked
        and (now() at time zone 'Asia/Colombo')::date between m.starts and m.ends
    )
  `;
  return rows.map((r) => Number(r.id));
}

export async function canViewPost(sql, post, user) {
  const isAdmin = user && ["owner", "admin"].includes(user.role);
  if (isAdmin) return true;
  if (post.status !== "published") return false;
  if (post.audience === "public") return true;
  if (!user) return false;
  if (post.audience === "academy") return true;
  if (post.audience === "batch" && post.paper_batch) {
    return await hasPaperBatchAccess(sql, user.id, post.paper_batch);
  }
  return false;
}

async function notifyOwners(sql, kind, title, body, link) {
  const staff = await sql`select id from account where role in ('owner','admin') and verified`;
  for (const s of staff) {
    await sql`
      insert into notification(recipient, kind, title, body, link)
      values(${s.id}, ${kind}, ${title}, ${body}, ${link})
    `;
  }
}

export async function servePostMedia(sql, action, req, user, cacheHeaders) {
  // action is "post-media/<id>/media" or "post-media/<id>/poster"
  const parts = action.split("/");
  requireValue(parts.length === 3 && /^\d{1,9}$/.test(parts[1]) && ["media", "poster"].includes(parts[2]));
  const postId = Number(parts[1]);
  const slot = parts[2];

  const [post] = await sql`
    select id, audience, paper_batch, status, media_bytes, media_mime, poster_bytes, poster_mime
    from community_post
    where id = ${postId}
  `;
  requireValue(post, 404, "missing");
  const allowed = await canViewPost(sql, post, user);
  requireValue(allowed, user ? 403 : 401, user ? "denied" : "credentials");

  const bytes = slot === "media" ? post.media_bytes : post.poster_bytes;
  const mime = slot === "media" ? post.media_mime : post.poster_mime;
  requireValue(bytes && mime, 404, "missing");

  const buf = Buffer.from(bytes);
  const range = req.headers.get("range");
  if (range && mime.startsWith("video/")) {
    const match = range.match(/^bytes=(\d+)-(\d*)$/);
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]), buf.length - 1) : buf.length - 1;
      if (start <= end && start < buf.length) {
        const chunk = buf.subarray(start, end + 1);
        return new Response(chunk, {
          status: 206,
          headers: {
            ...cacheHeaders,
            "content-type": mime,
            "accept-ranges": "bytes",
            "content-range": `bytes ${start}-${end}/${buf.length}`,
            "content-length": String(chunk.length),
          },
        });
      }
    }
  }

  return new Response(buf, {
    headers: {
      ...cacheHeaders,
      "content-type": mime,
      "accept-ranges": "bytes",
      "content-length": String(buf.length),
    },
  });
}

export async function serveReplyMedia(sql, rawId, user, cacheHeaders) {
  requireValue(/^\d{1,9}$/.test(rawId), 400, "invalid");
  const replyId = Number(rawId);
  const [row] = await sql`
    select r.id, r.media_bytes, r.media_mime, r.status as reply_status,
           p.audience, p.paper_batch, p.status as post_status
    from community_reply r
    join community_post p on p.id = r.post
    where r.id = ${replyId}
  `;
  requireValue(row, 404, "missing");
  const isAdmin = user && ["owner", "admin"].includes(user.role);
  if (!isAdmin && row.reply_status !== "published") throw new Problem(404, "missing");
  const allowed = await canViewPost(
    sql,
    { audience: row.audience, paper_batch: row.paper_batch, status: row.post_status },
    user,
  );
  requireValue(allowed, user ? 403 : 401, user ? "denied" : "credentials");
  requireValue(row.media_bytes && row.media_mime, 404, "missing");

  const buf = Buffer.from(row.media_bytes);
  return new Response(buf, {
    headers: {
      ...cacheHeaders,
      "content-type": row.media_mime,
      "content-length": String(buf.length),
    },
  });
}

function parseJsonObject(val) {
  if (!val) return {};
  if (typeof val === "object" && !Array.isArray(val)) return val;
  try {
    const parsed = JSON.parse(String(val));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

async function hydratePosts(sql, rawPosts, user) {
  if (!rawPosts.length) return [];
  const postIds = rawPosts.map((p) => p.id);
  const isAdmin = user && ["owner", "admin"].includes(user.role);

  const replies = await sql`
    select
      r.id, r.post, r.parent_reply_id, r.author, r.body, r.language, r.is_worked_solution,
      r.endorsed, r.endorsed_at, r.accepted_solution, r.needs_re_review, r.status,
      (r.media_bytes is not null) as has_media, r.media_mime,
      r.edited_by, r.edited_at, r.created, r.updated,
      a.name as author_name, a.role as author_role,
      a.username as author_username, a.batch_label as author_batch_label,
      (a.avatar_bytes is not null) as author_has_avatar,
      eb.login as endorsed_by_login,
      ed.role as edited_by_role
    from community_reply r
    join account a on a.id = r.author
    left join account eb on eb.id = r.endorsed_by
    left join account ed on ed.id = r.edited_by
    where r.post = any(${postIds})
      and (${Boolean(isAdmin)} or r.status = 'published')
    order by r.accepted_solution desc, r.endorsed desc, r.created asc, r.id asc
  `;

  const replyIds = replies.map((r) => r.id);
  const replyReactions = replyIds.length
    ? await sql`
        select reply_id, kind, count(*)::int as n,
          bool_or(account = ${user ? user.id : -1}) as mine
        from community_reply_reaction
        where reply_id = any(${replyIds})
        group by reply_id, kind
      `
    : [];

  const replyReactMap = new Map();
  for (const rr of replyReactions) {
    if (!replyReactMap.has(rr.reply_id)) {
      replyReactMap.set(rr.reply_id, {
        like: { count: 0, mine: false },
        helpful: { count: 0, mine: false },
        insightful: { count: 0, mine: false },
      });
    }
    replyReactMap.get(rr.reply_id)[rr.kind] = { count: Number(rr.n), mine: Boolean(rr.mine) };
  }

  const reactions = await sql`
    select post, kind, count(*)::int as n,
      bool_or(account = ${user ? user.id : -1}) as mine
    from community_reaction
    where post = any(${postIds})
    group by post, kind
  `;

  const pollVotes = await sql`
    select post_id, option_index, count(*)::int as n,
      bool_or(account = ${user ? user.id : -1}) as mine
    from community_poll_vote
    where post_id = any(${postIds})
    group by post_id, option_index
  `;

  const pollVoteMap = new Map();
  for (const pv of pollVotes) {
    if (!pollVoteMap.has(pv.post_id)) pollVoteMap.set(pv.post_id, []);
    pollVoteMap.get(pv.post_id).push({
      option_index: Number(pv.option_index),
      count: Number(pv.n),
      mine: Boolean(pv.mine),
    });
  }

  const bookmarks = user
    ? await sql`select post from community_bookmark where account = ${user.id} and post = any(${postIds})`
    : [];
  const bookmarkedSet = new Set(bookmarks.map((b) => b.post));

  const replyMap = new Map();
  for (const r of replies) {
    if (!replyMap.has(r.post)) replyMap.set(r.post, []);
    replyMap.get(r.post).push({
      id: r.id,
      post: r.post,
      parent_reply_id: r.parent_reply_id ? Number(r.parent_reply_id) : null,
      author_id: String(r.author),
      author_name: r.author_name,
      author_username: r.author_username || "",
      author_batch_label: r.author_batch_label || "",
      author_has_avatar: Boolean(r.author_has_avatar),
      author_role: r.author_role,
      is_mine: user ? String(r.author) === String(user.id) : false,
      body: r.body,
      language: r.language,
      is_worked_solution: Boolean(r.is_worked_solution),
      endorsed: Boolean(r.endorsed),
      accepted_solution: Boolean(r.accepted_solution),
      endorsed_by_login: r.endorsed_by_login || null,
      endorsed_at: r.endorsed_at,
      needs_re_review: Boolean(r.needs_re_review),
      has_media: Boolean(r.has_media),
      media_mime: r.media_mime || "",
      status: r.status,
      staff_edited: Boolean(r.edited_by && r.edited_by_role !== "student"),
      edited_at: r.edited_at,
      created: r.created,
      updated: r.updated,
      reactions: replyReactMap.get(r.id) || {
        like: { count: 0, mine: false },
        helpful: { count: 0, mine: false },
        insightful: { count: 0, mine: false },
      },
    });
  }

  const reactMap = new Map();
  for (const r of reactions) {
    if (!reactMap.has(r.post)) {
      reactMap.set(r.post, {
        like: { count: 0, mine: false },
        insightful: { count: 0, mine: false },
        helpful: { count: 0, mine: false },
      });
    }
    reactMap.get(r.post)[r.kind] = { count: Number(r.n), mine: Boolean(r.mine) };
  }

  return rawPosts.map((p) => {
    let youtubeId = "";
    if (p.external_url) {
      try {
        youtubeId = parseYouTubeId(p.external_url);
      } catch {
        youtubeId = "";
      }
    }
    const meta = parseJsonObject(p.metadata);
    const visualSpec = parseJsonObject(p.visual_spec);

    // Build interactive poll summary if poll_options exist
    let poll = null;
    if (Array.isArray(meta.poll_options) && meta.poll_options.length >= 2) {
      const voteRows = pollVoteMap.get(p.id) || [];
      const totalVotes = voteRows.reduce((acc, v) => acc + v.count, 0);
      let myVote = null;
      const options = meta.poll_options.map((label, idx) => {
        const found = voteRows.find((v) => v.option_index === idx);
        const count = found ? found.count : 0;
        if (found?.mine) myVote = idx;
        return {
          index: idx,
          label: String(label),
          votes: count,
          pct: totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0,
        };
      });
      poll = { options, total_votes: totalVotes, my_vote: myVote };
    }

    return {
      id: p.id,
      kind: p.kind,
      content_format: p.content_format || "discussion",
      subject_category: p.subject_category || "pure_maths",
      media_format: p.media_format || "text",
      cached_media_id: p.cached_media_id ? Number(p.cached_media_id) : null,
      cached_media_url: p.cached_media_id ? `/api/cached-media/${p.cached_media_id}` : "",
      external_media_url: p.external_media_url || "",
      media_credit: parseJsonObject(p.media_credit),
      summary_en: p.summary_en || "",
      summary_si: p.summary_si || "",
      translation_source: p.translation_source || "original",
      discussion_prompt: p.discussion_prompt || "",
      guess_prompt: p.guess_prompt || "",
      guess_reveal: p.guess_reveal || "",
      video_duration_label: p.video_duration_label || "",
      visual_spec: visualSpec,
      metadata: meta,
      poll,
      source_published_at: p.source_published_at || null,
      expires_at: p.expires_at || null,
      is_evergreen: Boolean(p.is_evergreen),
      pinned: Boolean(p.pinned),
      audience: p.audience,
      paper_batch: p.paper_batch,
      batch_title: p.batch_title || null,
      topic: p.topic,
      language: p.language,
      title: p.title,
      body: p.body,
      hint: p.hint,
      solution: p.solution,
      has_media: Boolean(p.has_media),
      media_mime: p.media_mime || "",
      media_size: Number(p.media_size || 0),
      video_duration_sec: p.video_duration_sec ? Number(p.video_duration_sec) : null,
      has_poster: Boolean(p.has_poster),
      media_status: p.media_status || "ready",
      external_url: p.external_url || "",
      external_youtube_id: youtubeId,
      external_creator: p.external_creator || "",
      external_source_name: p.external_source_name || "",
      external_rank_label: p.external_rank_label || "",
      external_rank_window: p.external_rank_window || "",
      source_badge:
        p.kind === "curated" &&
        p.external_source_name &&
        Date.now() - new Date(p.created).getTime() <= 14 * 24 * 3600 * 1000
          ? `New from ${p.external_source_name}`
          : "",
      external_popularity_badge:
        p.external_rank_label && p.external_rank_window
          ? `${p.external_rank_label} (${p.external_rank_window})`
          : "",
      source_verified: Boolean(p.source_verified),
      source_available: Boolean(p.source_available),
      status: p.status,
      moderation_note: p.moderation_note || "",
      staff_edited: Boolean(p.edited_by && p.edited_by_role !== "student"),
      edited_at: p.edited_at,
      author_id: String(p.author),
      author_name: p.author_name,
      author_username: p.author_username || "",
      author_batch_label: p.author_show_batch === false ? "" : p.author_batch_label || "",
      author_has_avatar: Boolean(p.author_has_avatar),
      author_follow_status:
        p.author_follow_status === "accepted"
          ? "following"
          : p.author_follow_status === "pending"
            ? "requested"
            : "none",
      author_role: p.author_role,
      is_mine: user ? String(p.author) === String(user.id) : false,
      created: p.created,
      updated: p.updated,
      bookmarked: bookmarkedSet.has(p.id),
      reactions: reactMap.get(p.id) || {
        like: { count: 0, mine: false },
        insightful: { count: 0, mine: false },
        helpful: { count: 0, mine: false },
      },
      replies: replyMap.get(p.id) || [],
    };
  });
}

/**
 * Explainable Personalized Recommendation Engine ("For You")
 * - Combines batch relevance, syllabus/topic affinity, saved & interested history, freshness,
 *   teacher endorsement, unanswered questions, educational quality, meaningful engagement,
 *   unseen preference, and explicit negative feedback.
 * - Enforces author/publisher diversity and topic diversity while reserving a controlled
 *   exploration percentage for cross-subject discovery.
 */
function rankRecommended(
  posts,
  {
    batchTopics,
    trendingIds,
    preferredTopics = new Set(),
    preferredCategories = new Map(),
    penalizedTopics = new Set(),
    penalizedCategories = new Set(),
    viewedIds = new Set(),
    interestedIds = new Set(),
    notInterestedIds = new Set(),
    studentBatchLabel = "",
    explorationPct = 15,
    mediaWeights = {
      photo_story: 30,
      video: 20,
      science_news: 15,
      problem_poll: 15,
      math_diagram: 10,
      university_scholarship: 5,
      financial_math: 5,
    },
    refreshNonce = 0,
    nowMs = Date.now(),
  },
) {
  const now = Number.isFinite(nowMs) ? nowMs : Date.now();
  const isColdStart =
    preferredTopics.size === 0 && preferredCategories.size === 0 && viewedIds.size === 0;

  const scored = posts.map((p) => {
    const ageHours = Math.max(0, (now - new Date(p.created).getTime()) / 3600000);
    const freshness = Math.max(0, 38 - ageHours * 0.42);
    const topicLower = (p.topic || "").toLowerCase();
    const cat = p.subject_category || "pure_maths";
    const mfmt = p.media_format || "text";
    const replyCount = Array.isArray(p.replies) ? p.replies.length : Number(p.reply_count || 0);
    const hasEndorsed = Array.isArray(p.replies)
      ? p.replies.some((r) => r.endorsed || r.accepted_solution)
      : Boolean(p.has_endorsed);
    const likeCount = p.reactions ? p.reactions.like.count : Number(p.like_count || 0);
    const insightfulCount = p.reactions ? p.reactions.insightful.count : Number(p.insightful_count || 0);
    const helpfulCount = p.reactions ? p.reactions.helpful.count : Number(p.helpful_count || 0);

    const pinnedBoost = p.pinned ? 45 : 0;
    const topicMatch = topicLower && batchTopics.has(topicLower) ? 22 : 0;
    const prefTopicBoost = topicLower && preferredTopics.has(topicLower) ? 18 : 0;
    const prefCatScore = Math.min(18, (preferredCategories.get(cat) || 0) * 6);
    const batchLabelMatch =
      studentBatchLabel && p.author_batch_label && p.author_batch_label === studentBatchLabel ? 10 : 0;
    const followBoost = p.author_follow_status === "following" ? 14 : 0;
    const endorsedBoost = hasEndorsed ? 20 : 0;
    const teacherBoost = p.source_verified && p.author_role !== "student" ? 12 : 0;
    const unansweredBoost =
      (p.kind === "question" || p.content_format === "can_you_solve" || p.content_format === "math_puzzle") &&
      replyCount === 0
        ? 18
        : 0;
    const challengeBoost = p.kind === "challenge" ? 14 : 0;
    // Strongly favor genuine cached real-world photographs & embedded educational videos over static templates!
    const realPhotoBoost = p.cached_media_id || p.has_media ? 26 : 0;
    const videoBoost = p.external_youtube_id || mfmt === "video" ? 22 : 0;
    const evergreenDampener = p.is_evergreen ? -16 : 0;
    const reactionScore = Math.min(28, (likeCount + insightfulCount * 2 + helpfulCount * 2) * 1.5);
    const unseenBoost = !viewedIds.has(p.id) ? (refreshNonce > 0 ? 28 : 16) : refreshNonce > 0 ? -24 : -12;
    const interestedBoost = interestedIds.has(p.id) ? 22 : 0;
    const penalty =
      (notInterestedIds.has(p.id) ? -45 : 0) +
      (topicLower && penalizedTopics.has(topicLower) ? -24 : 0) +
      (penalizedCategories.has(cat) ? -18 : 0);

    // Deterministic gentle shuffle on manual refresh so returning students see fresh varied top picks
    const refreshTiebreak =
      refreshNonce > 0 ? (((p.id * 2654435761 + refreshNonce * 40503) >>> 0) % 100) * 0.08 : 0;

    // Cold-start anchor: prioritize Combined Mathematics (pure + applied) + real visual media
    const coldStartBoost =
      isColdStart && (cat === "pure_maths" || cat === "applied_maths") ? 10 : 0;

    const reasons = [];
    const factors = [];
    if (p.pinned) {
      reasons.push("Pinned by academy");
      factors.push("Pinned announcement or featured study post");
    }
    if (trendingIds.has(p.id)) {
      reasons.push("Trending in your batch");
      factors.push("Active discussion among students in your batch this week");
    }
    if (p.cached_media_id && mfmt === "photo_story") {
      factors.push("Real-world visual story connecting photography to A/L Combined Mathematics");
    }
    if (p.external_youtube_id) {
      factors.push(`Verified educational video from ${p.external_source_name || p.external_creator}`);
    }
    if (p.source_badge) {
      reasons.push(p.source_badge);
      factors.push(`Verified educational source (${p.external_source_name})`);
    }
    if (p.external_popularity_badge) {
      reasons.push(p.external_popularity_badge);
      factors.push(`External editorial highlight: ${p.external_popularity_badge}`);
    }
    if (followBoost > 0) {
      factors.push(`You follow ${p.author_name}`);
    }
    if (topicMatch > 0) {
      reasons.push("Matches your batch topic");
      factors.push(`Matches your batch syllabus topic (${p.topic})`);
    }
    if (prefTopicBoost > 0 || prefCatScore > 0) {
      factors.push("Aligned with topics you saved or marked interested");
    }
    if (endorsedBoost > 0) {
      reasons.push("Has teacher endorsed solution");
      factors.push("Includes a teacher-endorsed or accepted mathematical solution");
    }
    if (unansweredBoost > 0) {
      reasons.push("Unanswered question");
      factors.push("Open mathematics question awaiting student solutions");
    }
    if (teacherBoost > 0 && reasons.length === 0) {
      reasons.push("Teacher verified");
      factors.push("Verified academy educational post");
    }
    if (isColdStart && coldStartBoost > 0) {
      factors.push("Recommended for G.C.E. A/L Combined Mathematics starters");
    }
    if (!viewedIds.has(p.id)) {
      factors.push("Unseen educational content prioritized");
    }
    if (reasons.length === 0) {
      reasons.push("Fresh academy activity");
      factors.push("Recent activity from Integral Academy");
    }

    const totalScore =
      freshness +
      pinnedBoost +
      topicMatch +
      prefTopicBoost +
      prefCatScore +
      batchLabelMatch +
      followBoost +
      endorsedBoost +
      teacherBoost +
      unansweredBoost +
      challengeBoost +
      realPhotoBoost +
      videoBoost +
      evergreenDampener +
      reactionScore +
      unseenBoost +
      interestedBoost +
      coldStartBoost +
      refreshTiebreak +
      penalty;

    return {
      post: {
        ...p,
        trending_in_batch: trendingIds.has(p.id),
        why_recommended: reasons.slice(0, 2).join(" · "),
        why_factors: factors.slice(0, 4),
      },
      score: totalScore,
      mediaFormat: mfmt,
      isExplorationCandidate:
        !isColdStart &&
        cat !== "pure_maths" &&
        cat !== "applied_maths" &&
        !preferredCategories.has(cat) &&
        !penalizedCategories.has(cat) &&
        !notInterestedIds.has(p.id),
    };
  });

  scored.sort((a, b) => b.score - a.score || b.post.id - a.post.id);

  // Media-format & publisher diversity pass:
  // 1) Target balanced presentation mix across the top 10 (30% photo_story, 20% video, 15% science_news,
  //    15% problem_poll, 10% math_diagram, 5% university_scholarship, 5% financial_math).
  // 2) Never show two identical visual templates or same publisher back-to-back where alternatives exist.
  // 3) Avoid more than 2 evergreen template cards in the top 10 when real photos/videos/news exist.
  const ordered = [];
  const pool = [...scored];
  const publisherCounts = new Map();
  const formatCounts = new Map();
  const explorationEvery = explorationPct > 0 ? Math.max(4, Math.round(100 / Math.max(5, explorationPct))) : 999;

  // Target slot schedule for the first 10 recommended posts (ensures rich visual variety!)
  const topSlotOrder = [
    "photo_story",
    "video",
    "science_news",
    "problem_poll",
    "photo_story",
    "video",
    "science_news",
    "photo_story",
    "problem_poll",
    "university_scholarship",
  ];

  while (pool.length > 0) {
    const pos = ordered.length;
    const last = ordered[pos - 1];
    const lastPub = last ? last.external_source_name || `author:${last.author_id}` : "";
    const lastFmt = last ? last.media_format || "text" : "";

    let pickIdx = -1;

    // For the first 10 slots, prefer the target presentation format when available and non-repeating!
    if (pos < topSlotOrder.length) {
      const desiredFmt = topSlotOrder[pos];
      pickIdx = pool.findIndex((item) => {
        const pub = item.post.external_source_name || `author:${item.post.author_id}`;
        const fmt = item.mediaFormat;
        const pubCount = publisherCounts.get(pub) || 0;
        const hasRealVisual = Boolean(item.post.cached_media_id || item.post.has_media || item.post.external_youtube_id);
        if (fmt !== desiredFmt) return false;
        if (desiredFmt === "photo_story" && !hasRealVisual) return false;
        return pub !== lastPub && pubCount < 2;
      });
    }

    const wantExploration = pickIdx < 0 && pos > 0 && pos % explorationEvery === 0;
    if (wantExploration) {
      pickIdx = pool.findIndex(
        (item) =>
          item.isExplorationCandidate &&
          (item.post.external_source_name || `author:${item.post.author_id}`) !== lastPub,
      );
      if (pickIdx >= 0) {
        pool[pickIdx].post.why_factors = [
          "Broaden your horizons (controlled cross-subject exploration)",
          ...pool[pickIdx].post.why_factors.slice(0, 3),
        ];
      }
    }

    if (pickIdx < 0) {
      // Pick highest-scoring item respecting mediaWeights quota, no consecutive publisher, no consecutive template
      const totalPlaced = pos + 1;
      pickIdx = pool.findIndex((item) => {
        const pub = item.post.external_source_name || `author:${item.post.author_id}`;
        const fmt = item.mediaFormat;
        const pubCount = publisherCounts.get(pub) || 0;
        const fmtShare = (formatCounts.get(fmt) || 0) / totalPlaced;
        const targetFmtShare = Math.max(0.15, Number(mediaWeights[fmt] ?? 10) / 100 + 0.1);
        const sameConsecutivePub = pub === lastPub && pool.length > 1;
        const sameConsecutiveFmt = fmt === lastFmt && fmt !== "photo_story" && pool.length > 2;
        return !sameConsecutivePub && !sameConsecutiveFmt && pubCount < 2 && fmtShare <= targetFmtShare;
      });
    }

    if (pickIdx < 0) {
      pickIdx = pool.findIndex((item) => {
        const pub = item.post.external_source_name || `author:${item.post.author_id}`;
        return pub !== lastPub;
      });
    }
    if (pickIdx < 0) pickIdx = 0;

    const [chosen] = pool.splice(pickIdx, 1);
    const pub = chosen.post.external_source_name || `author:${chosen.post.author_id}`;
    publisherCounts.set(pub, (publisherCounts.get(pub) || 0) + 1);
    formatCounts.set(chosen.mediaFormat, (formatCounts.get(chosen.mediaFormat) || 0) + 1);
    ordered.push(chosen.post);
  }

  return ordered;
}

export async function publicPostView(sql, params, user) {
  const postId = posId(params.id);
  const [post] = await sql`
    select
      p.id, p.author, p.kind, p.content_format, p.subject_category, p.media_format,
      p.cached_media_id, p.external_media_url, p.media_credit,
      p.summary_en, p.summary_si, p.translation_source,
      p.discussion_prompt, p.guess_prompt, p.guess_reveal, p.video_duration_label,
      p.visual_spec, p.source_published_at, p.expires_at, p.is_evergreen, p.pinned, p.metadata,
      p.audience, p.paper_batch, p.topic, p.language,
      p.title, p.body, p.hint, p.solution,
      (p.media_bytes is not null) as has_media, p.media_mime, p.media_size,
      p.video_duration_sec, (p.poster_bytes is not null) as has_poster, p.media_status,
      p.external_url, p.external_creator, p.external_source_name, p.external_rank_label, p.external_rank_window, p.source_verified, p.source_available,
      p.status, p.moderation_note, p.edited_by, p.edited_at, p.created, p.updated,
      a.name as author_name, a.role as author_role,
      a.username as author_username, a.batch_label as author_batch_label,
      (a.avatar_bytes is not null) as author_has_avatar,
      ed.role as edited_by_role,
      pb.title as batch_title
    from community_post p
    join account a on a.id = p.author
    left join account ed on ed.id = p.edited_by
    left join paper_batch pb on pb.id = p.paper_batch
    where p.id = ${postId}
  `;
  if (!post) throw new Problem(404, "missing");

  const isAdmin = user && ["owner", "admin"].includes(user.role);
  if (post.status !== "published" && !isAdmin) {
    throw new Problem(404, "missing");
  }

  // Signed-out visitor accessing a PUBLIC post -> NEVER expose private student replies, names, or avatars!
  if (post.audience === "public" && !user) {
    let youtubeId = "";
    if (post.external_url) {
      try {
        youtubeId = parseYouTubeId(post.external_url);
      } catch {
        youtubeId = "";
      }
    }
    return {
      public_only: true,
      post: {
        id: post.id,
        kind: post.kind,
        content_format: post.content_format || "discussion",
        subject_category: post.subject_category || "pure_maths",
        visual_spec: parseJsonObject(post.visual_spec),
        metadata: parseJsonObject(post.metadata),
        is_evergreen: Boolean(post.is_evergreen),
        audience: post.audience,
        topic: post.topic,
        language: post.language,
        title: post.title,
        body: post.body,
        hint: post.hint,
        solution: post.solution,
        has_media: Boolean(post.has_media),
        media_mime: post.media_mime || "",
        has_poster: Boolean(post.has_poster),
        external_url: post.external_url || "",
        external_youtube_id: youtubeId,
        external_creator: post.external_creator || "",
        external_source_name: post.external_source_name || "",
        external_rank_label: post.external_rank_label || "",
        external_rank_window: post.external_rank_window || "",
        source_badge:
          post.kind === "curated" && post.external_source_name
            ? `New from ${post.external_source_name}`
            : "",
        external_popularity_badge:
          post.external_rank_label && post.external_rank_window
            ? `${post.external_rank_label} (${post.external_rank_window})`
            : "",
        source_verified: Boolean(post.source_verified),
        source_available: Boolean(post.source_available),
        author_name: post.author_role === "student" ? "Academy member" : post.author_name,
        author_role: post.author_role,
        created: post.created,
        replies: [],
      },
    };
  }

  // Restricted post check
  if (!user) {
    throw new Problem(401, "credentials");
  }
  const allowed = await canViewPost(sql, post, user);
  requireValue(allowed, 403, "denied");

  const [hydrated] = await hydratePosts(sql, [post], user);
  return { public_only: false, post: hydrated };
}

async function buildSidebar(sql, user, batchIds, hydratedAll) {
  // 1. Trending topics (from currently visible published posts)
  const topicMap = new Map();
  for (const p of hydratedAll) {
    const t = (p.topic || "").trim();
    if (!t) continue;
    const prev = topicMap.get(t) || { topic: t, count: 0, subject_category: p.subject_category };
    prev.count += 1;
    topicMap.set(t, prev);
  }
  const trendingTopics = [...topicMap.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  // 2. Suggested discussions (unanswered maths questions or teacher-endorsed solutions)
  const suggestedDiscussions = hydratedAll
    .filter((p) => {
      const hasEndorsed = Array.isArray(p.replies)
        ? p.replies.some((r) => r.endorsed || r.accepted_solution)
        : Boolean(p.has_endorsed);
      return (
        p.kind === "question" ||
        p.content_format === "can_you_solve" ||
        p.content_format === "math_puzzle" ||
        hasEndorsed
      );
    })
    .slice(0, 4)
    .map((p) => {
      const replyCount = Array.isArray(p.replies) ? p.replies.length : Number(p.reply_count || 0);
      const hasEndorsed = Array.isArray(p.replies)
        ? p.replies.some((r) => r.endorsed || r.accepted_solution)
        : Boolean(p.has_endorsed);
      return {
        id: p.id,
        title: p.title,
        topic: p.topic,
        reply_count: replyCount,
        has_endorsed: hasEndorsed,
        created: p.created,
      };
    });

  // 3. Upcoming assessments (quizzes & assignments for student's eligible months/batches)
  let upcomingAssessments = [];
  try {
    const quizzes = await sql`
      select q.id, q.title, q.topic, q.opens_at, q.closes_at, q.duration_minutes, 'quiz' as item_type
      from quiz q
      where q.published = true and coalesce(q.archived, false) = false
        and coalesce(q.closed_manually, false) = false
        and (q.closes_at is null or q.closes_at > now())
        and (
          q.paper_batch is null
          or q.paper_batch = any(${batchIds})
        )
      order by coalesce(q.closes_at, q.opens_at, q.created_at) asc
      limit 3
    `;
    const assignments = await sql`
      select a.id, a.title, a.topic, a.deadline_at as closes_at, 'assignment' as item_type
      from assignment a
      where a.published = true
        and (a.deadline_at is null or a.deadline_at > now())
        and (
          a.paper_batch is null
          or a.paper_batch = any(${batchIds})
        )
      order by coalesce(a.deadline_at, a.created_at) asc
      limit 3
    `;
    upcomingAssessments = [
      ...quizzes.map((q) => ({
        id: q.id,
        type: "quiz",
        title: q.title,
        topic: q.topic || "Combined Mathematics",
        due_at: q.closes_at || q.opens_at || null,
        duration_minutes: Number(q.duration_minutes || 45),
      })),
      ...assignments.map((a) => ({
        id: a.id,
        type: "assignment",
        title: a.title,
        topic: a.topic || "Assignment",
        due_at: a.closes_at || null,
        duration_minutes: null,
      })),
    ].slice(0, 4);
  } catch {
    upcomingAssessments = [];
  }

  return {
    upcoming_assessments: upcomingAssessments,
    trending_topics: trendingTopics,
    suggested_discussions: suggestedDiscussions,
  };
}

export async function communityAction(sql, action, b, user) {
  const isAdmin = ["owner", "admin"].includes(user.role);

  if (action === "feed-check") {
    const sinceRaw = String(b.since || "").trim();
    const sinceDate = sinceRaw ? new Date(sinceRaw) : new Date(Date.now() - 60_000);
    const validSince = Number.isNaN(sinceDate.getTime()) ? new Date(Date.now() - 60_000) : sinceDate;
    const batchIds = isAdmin ? [] : await studentBatchIds(sql, user.id);

    const [row] = isAdmin
      ? await sql`
          select count(*)::int as n, max(created) as latest_at
          from community_post
          where status = 'published' and coalesce(is_synthetic, false) = false and created > ${validSince.toISOString()}
        `
      : await sql`
          select count(*)::int as n, max(p.created) as latest_at
          from community_post p
          where p.status = 'published'
            and coalesce(p.is_synthetic, false) = false
            and p.created > ${validSince.toISOString()}
            and p.author <> ${user.id}
            and (p.expires_at is null or p.expires_at > now())
            and (
              p.audience in ('public', 'academy')
              or (p.audience = 'batch' and p.paper_batch = any(${batchIds}))
            )
            and not exists (
              select 1 from feed_preference_signal s
              where s.account = ${user.id} and s.post_id = p.id and s.signal = 'hide'
            )
        `;

    return {
      new_count: Number(row?.n || 0),
      latest_at: row?.latest_at || new Date().toISOString(),
      server_time: new Date().toISOString(),
    };
  }

  if (action === "feed") {
    // Support both Sprint 01 `tab` (for_you|following|latest|problems|saved) and legacy `sort` + `filter`!
    const rawTab = String(b.tab || "").toLowerCase();
    let tab = rawTab;
    if (!["for_you", "following", "latest", "problems", "saved"].includes(tab)) {
      if (b.filter === "following") tab = "following";
      else if (b.filter === "bookmarked") tab = "saved";
      else if (b.filter === "challenges") tab = "problems";
      else if (b.sort === "latest") tab = "latest";
      else tab = "for_you";
    }
    const sort = tab === "for_you" || b.sort === "recommended" ? "recommended" : "latest";
    const filter = b.filter || "all";
    const topicFilter = typeof b.topic === "string" ? b.topic.trim().toLowerCase() : "";
    const categoryFilter = typeof b.category === "string" ? b.category.trim().toLowerCase() : "";
    const rawCursor = b.cursor === undefined || b.cursor === null ? "0" : String(b.cursor).trim();
    const validCursor = /^\d{1,7}$/.test(rawCursor);
    const cursorOffset = validCursor ? Number.parseInt(rawCursor, 10) : -1;
    const pageLimit = Math.max(5, Math.min(80, Number.parseInt(String(b.limit || "40"), 10) || 40));
    const refreshNonce = Math.max(0, Number.parseInt(String(b.refresh_nonce || b.refresh || "0"), 10) || 0);

    const eligibleBatches = isAdmin
      ? await sql`select id, title from paper_batch order by exam_year desc, id desc`
      : await sql`
          select pb.id, pb.title
          from paper_batch pb
          where exists(
            select 1 from paper_batch_access pba
            where pba.student = ${user.id} and pba.paper_batch = pb.id and pba.status = 'approved'
          )
          or exists(
            select 1 from access_grant g
            join month m on m.id = g.month
            where pb.bundled_month is not null
              and g.month = pb.bundled_month
              and g.student = ${user.id}
              and not g.revoked
              and (now() at time zone 'Asia/Colombo')::date between m.starts and m.ends
          )
          order by pb.exam_year desc, pb.id desc
        `;
    const batchIds = eligibleBatches.map((r) => Number(r.id));

    // Reject malformed/negative cursors safely without looping back to page 0 or crashing
    if (!validCursor || cursorOffset < 0) {
      return {
        tab,
        sort,
        eligible_batches: eligibleBatches,
        trending_supported: false,
        posts: [],
        next_cursor: null,
        has_more: false,
        total_available: 0,
        session_id: "",
        snapshot_at: new Date().toISOString(),
        server_time: new Date().toISOString(),
      };
    }

    const rawSessionId =
      typeof b.session_id === "string" && /^[a-z0-9-]{6,48}$/i.test(b.session_id.trim())
        ? b.session_id.trim()
        : "";
    const parsedSnapshot =
      typeof b.snapshot_at === "string" && b.snapshot_at.trim()
        ? new Date(b.snapshot_at.trim())
        : null;
    const validSnapshotIso =
      parsedSnapshot && !Number.isNaN(parsedSnapshot.getTime()) && parsedSnapshot.getTime() <= Date.now() + 60_000
        ? parsedSnapshot.toISOString()
        : null;

    const sessionId =
      cursorOffset === 0
        ? `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`
        : rawSessionId || `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;
    let snapshotAt = validSnapshotIso || "";
    if (cursorOffset === 0 || !snapshotAt) {
      // Use PostgreSQL's own clock so newly committed posts never miss the snapshot boundary due to Node/DB clock skew!
      const [clockRow] = await sql`select now() as now_ts`;
      snapshotAt = new Date(clockRow.now_ts).toISOString();
    }
    const sessionKey = `${user.id}:${tab}:${sort}:${filter}:${topicFilter}:${categoryFilter}:${sessionId}`;

    let session = cursorOffset > 0 && rawSessionId ? getFeedSession(sessionKey) : null;
    let sidebar = undefined;

    if (!session) {
      // Lightweight candidate scan (supports 500–2000+ posts cleanly without hydrating full bodies/replies up front!)
      const candidateRows = isAdmin
        ? await sql`
            select
              p.id, p.author, p.kind, p.content_format, p.subject_category, p.media_format,
              p.cached_media_id, p.is_evergreen, p.pinned, p.audience, p.paper_batch, p.topic,
              p.title, p.external_url, p.external_source_name, p.external_rank_label, p.external_rank_window,
              p.source_verified, p.created, (p.media_bytes is not null) as has_media,
              a.name as author_name, a.role as author_role, a.batch_label as author_batch_label,
              f_out.status as author_follow_status,
              exists(select 1 from community_bookmark cb where cb.account = ${user.id} and cb.post = p.id) as bookmarked,
              (select count(*)::int from community_reply r where r.post = p.id and r.status = 'published') as reply_count,
              exists(select 1 from community_reply r where r.post = p.id and r.status = 'published' and (r.endorsed or r.accepted_solution)) as has_endorsed,
              (select count(*)::int from community_reaction rx where rx.post = p.id and rx.kind = 'like') as like_count,
              (select count(*)::int from community_reaction rx where rx.post = p.id and rx.kind = 'insightful') as insightful_count,
              (select count(*)::int from community_reaction rx where rx.post = p.id and rx.kind = 'helpful') as helpful_count
            from community_post p
            join account a on a.id = p.author
            left join student_follow f_out on f_out.follower_id = ${user.id} and f_out.following_id = a.id
            where p.status = 'published'
              and coalesce(p.is_synthetic, false) = false
              and p.created <= ${snapshotAt}::timestamptz
              and (p.expires_at is null or p.expires_at > ${snapshotAt}::timestamptz)
            order by p.pinned desc, p.created desc, p.id desc
            limit 2000
          `
        : await sql`
            select
              p.id, p.author, p.kind, p.content_format, p.subject_category, p.media_format,
              p.cached_media_id, p.is_evergreen, p.pinned, p.audience, p.paper_batch, p.topic,
              p.title, p.external_url, p.external_source_name, p.external_rank_label, p.external_rank_window,
              p.source_verified, p.created, (p.media_bytes is not null) as has_media,
              a.name as author_name, a.role as author_role, a.batch_label as author_batch_label,
              f_out.status as author_follow_status,
              exists(select 1 from community_bookmark cb where cb.account = ${user.id} and cb.post = p.id) as bookmarked,
              (select count(*)::int from community_reply r where r.post = p.id and r.status = 'published') as reply_count,
              exists(select 1 from community_reply r where r.post = p.id and r.status = 'published' and (r.endorsed or r.accepted_solution)) as has_endorsed,
              (select count(*)::int from community_reaction rx where rx.post = p.id and rx.kind = 'like') as like_count,
              (select count(*)::int from community_reaction rx where rx.post = p.id and rx.kind = 'insightful') as insightful_count,
              (select count(*)::int from community_reaction rx where rx.post = p.id and rx.kind = 'helpful') as helpful_count
            from community_post p
            join account a on a.id = p.author
            left join student_follow f_out on f_out.follower_id = ${user.id} and f_out.following_id = a.id
            where p.status = 'published'
              and coalesce(p.is_synthetic, false) = false
              and p.created <= ${snapshotAt}::timestamptz
              and (p.expires_at is null or p.expires_at > ${snapshotAt}::timestamptz)
              and not exists (
                select 1 from student_block sb
                where (sb.blocker_id = ${user.id} and sb.blocked_id = p.author)
                   or (sb.blocker_id = p.author and sb.blocked_id = ${user.id})
              )
              and not exists (
                select 1 from feed_preference_signal fp
                where fp.account = ${user.id} and fp.post_id = p.id and fp.signal = 'hide'
              )
              and (
                p.audience in ('public', 'academy')
                or (p.audience = 'batch' and p.paper_batch = any(${batchIds}))
              )
            order by p.pinned desc, p.created desc, p.id desc
            limit 2000
          `;

      const normalizedAll = candidateRows.map((p) => {
        let youtubeId = "";
        if (p.external_url) {
          try {
            youtubeId = parseYouTubeId(p.external_url);
          } catch {
            youtubeId = "";
          }
        }
        return {
          ...p,
          id: Number(p.id),
          author_id: String(p.author),
          author_follow_status:
            p.author_follow_status === "accepted"
              ? "following"
              : p.author_follow_status === "pending"
                ? "requested"
                : "none",
          external_youtube_id: youtubeId,
          source_badge:
            p.kind === "curated" && p.external_source_name ? `New from ${p.external_source_name}` : "",
          external_popularity_badge:
            p.external_rank_label && p.external_rank_window
              ? `${p.external_rank_label} (${p.external_rank_window})`
              : "",
        };
      });

      let filtered = normalizedAll;
      if (tab === "following" || filter === "following") {
        filtered = filtered.filter((p) => p.author_follow_status === "following");
      } else if (tab === "saved" || filter === "bookmarked") {
        filtered = filtered.filter((p) => p.bookmarked);
      } else if (tab === "problems") {
        filtered = filtered.filter(
          (p) =>
            p.kind === "question" ||
            p.kind === "challenge" ||
            p.kind === "solution" ||
            ["can_you_solve", "math_puzzle", "common_mistake"].includes(p.content_format),
        );
      } else if (filter === "challenges") {
        filtered = filtered.filter((p) => p.kind === "challenge");
      } else if (filter === "videos") {
        filtered = filtered.filter((p) => p.kind === "video" || p.kind === "curated");
      }

      if (topicFilter) {
        filtered = filtered.filter((p) => (p.topic || "").toLowerCase().includes(topicFilter));
      }
      if (categoryFilter && VALID_SUBJECT_CATEGORIES.has(categoryFilter)) {
        filtered = filtered.filter((p) => p.subject_category === categoryFilter);
      }

      const trendingRows = batchIds.length
        ? await sql`
            with engagement as (
              select p.id as post_id, r.author as student_id
              from community_reply r
              join community_post p on p.id = r.post
              join account a on a.id = r.author
              where p.status = 'published' and r.status = 'published'
                and p.audience = 'batch' and p.paper_batch = any(${batchIds})
                and a.role = 'student'
                and r.created >= ${snapshotAt}::timestamptz - interval '7 days'
              union
              select p.id as post_id, rx.account as student_id
              from community_reaction rx
              join community_post p on p.id = rx.post
              join account a on a.id = rx.account
              where p.status = 'published'
                and p.audience = 'batch' and p.paper_batch = any(${batchIds})
                and a.role = 'student'
                and rx.created >= ${snapshotAt}::timestamptz - interval '7 days'
            )
            select post_id, count(distinct student_id)::int as distinct_students
            from engagement
            group by post_id
            having count(distinct student_id) >= 3
          `
        : [];
      const trendingIds = new Set(trendingRows.map((r) => Number(r.post_id)));

      // Lock preference signals to `<= snapshotAt` so newly viewed posts NEVER reshuffle mid-session!
      const [signals, savedTopicsRows, cfgRows, viewerRow] = await Promise.all([
        sql`
          select post_id, topic, subject_category, signal
          from feed_preference_signal
          where account = ${user.id}
            and created_at <= ${snapshotAt}::timestamptz
          order by created_at desc
          limit 250
        `,
        sql`
          select p.topic, p.subject_category
          from community_bookmark b
          join community_post p on p.id = b.post
          where b.account = ${user.id}
          limit 60
        `,
        sql`select exploration_pct, media_weights from discovery_automation_config where id = 1`,
        sql`select batch_label, favorite_topics from account where id = ${user.id}`,
      ]);

      const preferredTopics = new Set();
      const preferredCategories = new Map();
      const penalizedTopics = new Set();
      const penalizedCategories = new Set();
      const viewedIds = new Set();
      const interestedIds = new Set();
      const notInterestedIds = new Set();

      const favTopics = viewerRow[0]?.favorite_topics || "";
      if (favTopics) {
        for (const piece of String(favTopics).split(",")) {
          const clean = piece.trim().toLowerCase();
          if (clean) preferredTopics.add(clean);
        }
      }
      for (const row of savedTopicsRows) {
        if (row.topic) preferredTopics.add(String(row.topic).toLowerCase());
        if (row.subject_category) {
          preferredCategories.set(
            row.subject_category,
            (preferredCategories.get(row.subject_category) || 0) + 1,
          );
        }
      }
      for (const s of signals) {
        if (s.signal === "viewed" && s.post_id) viewedIds.add(Number(s.post_id));
        if (s.signal === "interested") {
          if (s.post_id) interestedIds.add(Number(s.post_id));
          if (s.topic) preferredTopics.add(String(s.topic).toLowerCase());
          if (s.subject_category) {
            preferredCategories.set(
              s.subject_category,
              (preferredCategories.get(s.subject_category) || 0) + 2,
            );
          }
        }
        if (s.signal === "not_interested" || s.signal === "fewer_like_this") {
          if (s.post_id) notInterestedIds.add(Number(s.post_id));
          if (s.topic) penalizedTopics.add(String(s.topic).toLowerCase());
          if (s.subject_category) penalizedCategories.add(s.subject_category);
        }
      }

      const batchTopics = new Set(
        normalizedAll
          .filter((p) => p.paper_batch && batchIds.includes(p.paper_batch) && p.topic)
          .map((p) => p.topic.toLowerCase()),
      );

      const ranked =
        tab === "for_you" && sort === "recommended"
          ? rankRecommended(filtered, {
              batchTopics,
              trendingIds,
              preferredTopics,
              preferredCategories,
              penalizedTopics,
              penalizedCategories,
              viewedIds,
              interestedIds,
              notInterestedIds,
              studentBatchLabel: viewerRow[0]?.batch_label || "",
              explorationPct: Number(cfgRows[0]?.exploration_pct ?? 15),
              mediaWeights: parseJsonObject(cfgRows[0]?.media_weights),
              refreshNonce,
              nowMs: new Date(snapshotAt).getTime(),
            })
          : filtered.map((p) => ({
              ...p,
              trending_in_batch: trendingIds.has(p.id),
              why_recommended: p.pinned ? "Pinned by academy" : "",
              why_factors: p.pinned ? ["Pinned announcement or featured study post"] : [],
            }));

      const metaById = new Map();
      const orderedIds = [];
      for (const item of ranked) {
        orderedIds.push(item.id);
        metaById.set(item.id, {
          trending_in_batch: Boolean(item.trending_in_batch),
          why_recommended: item.why_recommended || "",
          why_factors: Array.isArray(item.why_factors) ? item.why_factors : [],
        });
      }

      session = {
        ids: orderedIds,
        metaById,
        trendingSupported: trendingIds.size > 0,
        snapshotAt,
      };
      setFeedSession(sessionKey, session);

      if (cursorOffset === 0) {
        sidebar = await buildSidebar(sql, user, batchIds, normalizedAll);
      }
    }

    const totalAvailable = session.ids.length;
    if (cursorOffset >= totalAvailable) {
      return {
        tab,
        sort,
        eligible_batches: eligibleBatches,
        trending_supported: session.trendingSupported,
        posts: [],
        next_cursor: null,
        has_more: false,
        total_available: totalAvailable,
        session_id: sessionId,
        snapshot_at: session.snapshotAt,
        server_time: new Date().toISOString(),
        ...(sidebar ? { sidebar } : {}),
      };
    }

    const sliceIds = session.ids.slice(cursorOffset, cursorOffset + pageLimit);
    const hasMore = cursorOffset + pageLimit < totalAvailable;
    const nextCursor = hasMore ? String(cursorOffset + pageLimit) : null;

    // Hydrate ONLY the <= pageLimit rows for this exact page!
    const pageRows = sliceIds.length
      ? isAdmin
        ? await sql`
            select
              p.id, p.author, p.kind, p.content_format, p.subject_category, p.media_format,
              p.cached_media_id, p.external_media_url, p.media_credit,
              p.summary_en, p.summary_si, p.translation_source,
              p.discussion_prompt, p.guess_prompt, p.guess_reveal, p.video_duration_label,
              p.visual_spec, p.source_published_at, p.expires_at, p.is_evergreen, p.pinned, p.metadata,
              p.audience, p.paper_batch, p.topic, p.language,
              p.title, p.body, p.hint, p.solution,
              (p.media_bytes is not null) as has_media, p.media_mime, p.media_size,
              p.video_duration_sec, (p.poster_bytes is not null) as has_poster, p.media_status,
              p.external_url, p.external_creator, p.external_source_name, p.external_rank_label, p.external_rank_window, p.source_verified, p.source_available,
              p.status, p.moderation_note, p.edited_by, p.edited_at, p.created, p.updated,
              a.name as author_name, a.role as author_role,
              a.username as author_username, a.batch_label as author_batch_label,
              (a.avatar_bytes is not null) as author_has_avatar,
              coalesce(st.show_batch, true) as author_show_batch,
              f_out.status as author_follow_status,
              ed.role as edited_by_role,
              pb.title as batch_title
            from community_post p
            join account a on a.id = p.author
            left join student_settings st on st.account = a.id
            left join student_follow f_out on f_out.follower_id = ${user.id} and f_out.following_id = a.id
            left join account ed on ed.id = p.edited_by
            left join paper_batch pb on pb.id = p.paper_batch
            where p.id = any(${sliceIds})
              and p.status = 'published'
              and coalesce(p.is_synthetic, false) = false
          `
        : await sql`
            select
              p.id, p.author, p.kind, p.content_format, p.subject_category, p.media_format,
              p.cached_media_id, p.external_media_url, p.media_credit,
              p.summary_en, p.summary_si, p.translation_source,
              p.discussion_prompt, p.guess_prompt, p.guess_reveal, p.video_duration_label,
              p.visual_spec, p.source_published_at, p.expires_at, p.is_evergreen, p.pinned, p.metadata,
              p.audience, p.paper_batch, p.topic, p.language,
              p.title, p.body, p.hint, p.solution,
              (p.media_bytes is not null) as has_media, p.media_mime, p.media_size,
              p.video_duration_sec, (p.poster_bytes is not null) as has_poster, p.media_status,
              p.external_url, p.external_creator, p.external_source_name, p.external_rank_label, p.external_rank_window, p.source_verified, p.source_available,
              p.status, p.moderation_note, p.edited_by, p.edited_at, p.created, p.updated,
              a.name as author_name, a.role as author_role,
              a.username as author_username, a.batch_label as author_batch_label,
              (a.avatar_bytes is not null) as author_has_avatar,
              coalesce(st.show_batch, true) as author_show_batch,
              f_out.status as author_follow_status,
              ed.role as edited_by_role,
              pb.title as batch_title
            from community_post p
            join account a on a.id = p.author
            left join student_settings st on st.account = a.id
            left join student_follow f_out on f_out.follower_id = ${user.id} and f_out.following_id = a.id
            left join account ed on ed.id = p.edited_by
            left join paper_batch pb on pb.id = p.paper_batch
            where p.id = any(${sliceIds})
              and p.status = 'published'
              and coalesce(p.is_synthetic, false) = false
              and not exists (
                select 1 from student_block sb
                where (sb.blocker_id = ${user.id} and sb.blocked_id = p.author)
                   or (sb.blocker_id = p.author and sb.blocked_id = ${user.id})
              )
              and not exists (
                select 1 from feed_preference_signal fp
                where fp.account = ${user.id} and fp.post_id = p.id and fp.signal = 'hide'
              )
              and (
                p.audience in ('public', 'academy')
                or (p.audience = 'batch' and p.paper_batch = any(${batchIds}))
              )
          `
      : [];

    const hydratedPage = await hydratePosts(sql, pageRows, user);
    const byId = new Map(hydratedPage.map((p) => [p.id, p]));
    const orderedPage = [];
    for (const id of sliceIds) {
      const found = byId.get(id);
      if (!found) continue;
      const meta = session.metaById.get(id);
      orderedPage.push({
        ...found,
        trending_in_batch: meta?.trending_in_batch ?? false,
        why_recommended: meta?.why_recommended ?? "",
        why_factors: meta?.why_factors ?? [],
      });
    }

    return {
      tab,
      sort,
      eligible_batches: eligibleBatches,
      trending_supported: session.trendingSupported,
      posts: orderedPage,
      next_cursor: nextCursor,
      has_more: hasMore,
      total_available: totalAvailable,
      session_id: sessionId,
      snapshot_at: session.snapshotAt,
      server_time: new Date().toISOString(),
      ...(sidebar ? { sidebar } : {}),
    };
  }

  if (action === "feed-signal") {
    const signal = String(b.signal || "");
    requireValue(["interested", "not_interested", "fewer_like_this", "hide", "viewed"].includes(signal), 400, "invalid");
    const postId = b.post_id ? posId(b.post_id) : null;
    let topic = typeof b.topic === "string" ? b.topic.trim().slice(0, 80) : "";
    let subjectCategory = typeof b.subject_category === "string" ? b.subject_category.trim().slice(0, 40) : "";

    if (postId) {
      const [post] = await sql`select id, topic, subject_category, audience, paper_batch, status from community_post where id = ${postId}`;
      requireValue(post, 404, "missing");
      requireValue(await canViewPost(sql, post, user), 403, "denied");
      if (!topic) topic = post.topic || "";
      if (!subjectCategory) subjectCategory = post.subject_category || "pure_maths";
    }

    await sql`
      insert into feed_preference_signal(account, post_id, topic, subject_category, signal)
      values(${user.id}, ${postId}, ${topic}, ${subjectCategory}, ${signal})
      on conflict (account, post_id, signal) where post_id is not null do update
      set created_at = now()
    `;
    return { ok: true, signal, post_id: postId };
  }

  if (action === "post-create") {
    const kind = String(b.kind || "question");
    requireValue(
      ["challenge", "question", "solution", "tip", "article", "image", "video", "curated", "poll"].includes(
        kind,
      ),
    );
    if (kind === "challenge" || kind === "curated") {
      requireValue(isAdmin, 403, "denied");
    }

    const audience = String(b.audience || "academy");
    requireValue(["public", "academy", "batch"].includes(audience));
    if (audience === "public") {
      // Explicit teacher/admin publication step only!
      requireValue(isAdmin, 403, "denied");
    }

    let paperBatch = null;
    if (audience === "batch") {
      paperBatch = posId(b.paper_batch);
      const [pb] = await sql`select id from paper_batch where id = ${paperBatch}`;
      requireValue(pb, 404, "missing");
      if (!isAdmin) {
        requireValue(await hasPaperBatchAccess(sql, user.id, paperBatch), 403, "denied");
      }
    }

    const language = ["en", "si", "both"].includes(b.language) ? b.language : "both";
    const topic = typeof b.topic === "string" ? b.topic.trim().slice(0, 80) : "";
    const title = text(b.title, 180);
    const body = text(b.body, 8000);
    const hint = kind === "challenge" && typeof b.hint === "string" ? b.hint.trim().slice(0, 2000) : "";
    const solution =
      kind === "challenge" && typeof b.solution === "string"
        ? b.solution.trim().slice(0, 8000)
        : "";

    const rawFormat = String(b.content_format || (kind === "poll" ? "poll" : kind === "question" ? "can_you_solve" : "discussion"));
    const contentFormat = VALID_CONTENT_FORMATS.has(rawFormat) ? rawFormat : "discussion";
    const rawCat = String(b.subject_category || "pure_maths");
    const subjectCategory = VALID_SUBJECT_CATEGORIES.has(rawCat) ? rawCat : "pure_maths";
    const visualSpec =
      b.visual_spec && typeof b.visual_spec === "object" && !Array.isArray(b.visual_spec)
        ? b.visual_spec
        : {};
    const metadata =
      b.metadata && typeof b.metadata === "object" && !Array.isArray(b.metadata)
        ? { ...b.metadata }
        : {};

    if (kind === "poll") {
      const rawOptions = Array.isArray(b.poll_options)
        ? b.poll_options
        : Array.isArray(metadata.poll_options)
          ? metadata.poll_options
          : [];
      const cleanOptions = rawOptions
        .map((o) => String(o || "").trim().slice(0, 120))
        .filter(Boolean)
        .slice(0, 6);
      requireValue(cleanOptions.length >= 2, 400, "invalid");
      metadata.poll_options = cleanOptions;
    }

    let expiresAt = null;
    if (isAdmin && b.expires_at) {
      const d = new Date(String(b.expires_at));
      if (!Number.isNaN(d.getTime())) expiresAt = d.toISOString();
    }
    const isEvergreen = isAdmin ? Boolean(b.is_evergreen) : false;

    let mediaBytes = null;
    let mediaMime = "";
    let mediaSize = 0;
    let videoDurationSec = null;
    let posterBytes = null;
    let posterMime = "";
    let mediaStatus = "ready";

    if (kind === "video") {
      const vid = videoBytes(b.media, b.media_mime, b.video_duration_sec);
      mediaBytes = vid.bytes;
      mediaMime = vid.mime;
      mediaSize = vid.bytes.length;
      videoDurationSec = vid.duration;
      mediaStatus = "processing";
      if (b.poster) {
        const poster = profileImageBytes(b.poster, b.poster_mime);
        posterBytes = poster.bytes;
        posterMime = poster.mime;
      }
    } else if (b.media) {
      const img = profileImageBytes(b.media, b.media_mime);
      mediaBytes = img.bytes;
      mediaMime = img.mime;
      mediaSize = img.bytes.length;
    }

    let externalUrl = "";
    let externalCreator = "";
    let sourceVerified = isAdmin && kind !== "curated";
    const sourceAvailable = b.source_available === false ? false : true;
    if (kind === "curated") {
      const parsed = parseExternalUrl(b.external_url);
      externalUrl = parsed.url;
      externalCreator = text(b.external_creator, 120);
      sourceVerified = false;
    }

    let clientRequestId = null;
    if (typeof b.client_request_id === "string" && b.client_request_id.trim()) {
      const cleanReqId = b.client_request_id.trim();
      requireValue(/^[A-Za-z0-9._-]{8,80}$/.test(cleanReqId), 400, "invalid");
      clientRequestId = cleanReqId;
      const [existingPost] = await sql`
        select id from community_post where author = ${user.id} and client_request_id = ${clientRequestId}
      `;
      if (existingPost) {
        return { ok: true, id: existingPost.id, deduplicated: true };
      }
    }

    const [created] = await sql`
      insert into community_post(
        author, kind, content_format, subject_category, visual_spec, metadata,
        expires_at, is_evergreen,
        audience, paper_batch, topic, language,
        title, body, hint, solution,
        media_bytes, media_mime, media_size, video_duration_sec,
        poster_bytes, poster_mime, media_status,
        external_url, external_creator, source_verified, source_available,
        client_request_id
      )
      values(
        ${user.id}, ${kind}, ${contentFormat}, ${subjectCategory},
        ${JSON.stringify(visualSpec)}::jsonb, ${JSON.stringify(metadata)}::jsonb,
        ${expiresAt}, ${isEvergreen},
        ${audience}, ${paperBatch}, ${topic}, ${language},
        ${title}, ${body}, ${hint}, ${solution},
        ${mediaBytes}, ${mediaMime}, ${mediaSize}, ${videoDurationSec},
        ${posterBytes}, ${posterMime}, ${mediaStatus},
        ${externalUrl}, ${externalCreator}, ${sourceVerified}, ${sourceAvailable},
        ${clientRequestId}
      )
      on conflict (author, client_request_id) where client_request_id is not null do nothing
      returning id, created
    `;

    if (!created && clientRequestId) {
      const [existingPost] = await sql`
        select id from community_post where author = ${user.id} and client_request_id = ${clientRequestId}
      `;
      if (existingPost) return { ok: true, id: existingPost.id, deduplicated: true };
    }

    // Complete private local video validation/processing transition
    if (kind === "video") {
      await sql`update community_post set media_status = 'ready' where id = ${created.id}`;
    }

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

    return { ok: true, id: created.id, deduplicated: false };
  }

  if (action === "post-edit") {
    const postId = posId(b.id);
    const [existing] = await sql`select * from community_post where id = ${postId}`;
    requireValue(existing, 404, "missing");
    const isAuthor = String(existing.author) === String(user.id);
    requireValue(isAuthor || isAdmin, 403, "denied");

    const title = b.title !== undefined ? text(b.title, 180) : existing.title;
    const body = b.body !== undefined ? text(b.body, 8000) : existing.body;
    const topic = b.topic !== undefined ? String(b.topic).trim().slice(0, 80) : existing.topic;
    const hint = b.hint !== undefined && isAdmin ? String(b.hint).trim().slice(0, 2000) : existing.hint;
    const solution =
      b.solution !== undefined && isAdmin ? String(b.solution).trim().slice(0, 8000) : existing.solution;
    const sourceAvailable =
      b.source_available !== undefined && isAdmin
        ? Boolean(b.source_available)
        : existing.source_available;
    const reason = typeof b.reason === "string" ? b.reason.trim().slice(0, 300) : "";

    if (isAdmin && !isAuthor) {
      requireValue(reason.length > 0, 400, "reason");
    }

    await sql.begin(async (tx) => {
      await tx`
        update community_post
        set
          title = ${title},
          body = ${body},
          topic = ${topic},
          hint = ${hint},
          solution = ${solution},
          source_available = ${sourceAvailable},
          edited_by = ${isAdmin && !isAuthor ? user.id : existing.edited_by},
          edited_at = ${isAdmin && !isAuthor ? sql`now()` : existing.edited_at},
          updated = now()
        where id = ${postId}
      `;
      if (isAdmin && !isAuthor) {
        await tx`
          insert into moderation_audit(target_type, target_id, actor, action, reason, snapshot)
          values('post', ${postId}, ${user.id}, 'edit', ${reason}, ${existing.title + " | " + existing.body.slice(0, 200)})
        `;
      }
    });
    emitFeedEvent({
      type: "post_updated",
      post_id: postId,
      audience: existing.audience,
      paper_batch: existing.paper_batch,
      author_id: existing.author,
    });
    return { ok: true };
  }

  if (action === "post-delete") {
    const postId = posId(b.id);
    const [existing] = await sql`select * from community_post where id = ${postId}`;
    requireValue(existing, 404, "missing");
    const isAuthor = String(existing.author) === String(user.id);
    requireValue(isAuthor || isAdmin, 403, "denied");

    await sql`
      update community_post
      set status = 'removed',
          moderation_note = ${isAuthor ? "Deleted by author" : String(b.reason || "Removed by staff").slice(0, 300)},
          updated = now()
      where id = ${postId}
    `;
    emitFeedEvent({
      type: "post_removed",
      post_id: postId,
      audience: existing.audience,
      paper_batch: existing.paper_batch,
      author_id: existing.author,
    });
    return { ok: true };
  }

  if (action === "post-pin") {
    requireValue(isAdmin, 403, "denied");
    const postId = posId(b.id);
    const pinned = b.pinned !== false;
    const [existing] = await sql`select id, audience, paper_batch, author from community_post where id = ${postId}`;
    requireValue(existing, 404, "missing");
    await sql`update community_post set pinned = ${pinned}, updated = now() where id = ${postId}`;
    emitFeedEvent({
      type: "post_updated",
      post_id: postId,
      audience: existing.audience,
      paper_batch: existing.paper_batch,
      author_id: existing.author,
    });
    return { ok: true, pinned };
  }

  if (action === "poll-vote") {
    const postId = posId(b.post);
    const optionIndex = Number(b.option_index);
    requireValue(Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex <= 9, 400, "invalid");
    const [post] = await sql`select * from community_post where id = ${postId}`;
    requireValue(post, 404, "missing");
    requireValue(await canViewPost(sql, post, user), 403, "denied");
    const meta = parseJsonObject(post.metadata);
    requireValue(Array.isArray(meta.poll_options) && optionIndex < meta.poll_options.length, 400, "invalid");

    await sql`
      insert into community_poll_vote(post_id, account, option_index)
      values(${postId}, ${user.id}, ${optionIndex})
      on conflict (post_id, account) do update
      set option_index = excluded.option_index, created_at = now()
    `;
    const rows = await sql`
      select option_index, count(*)::int as n
      from community_poll_vote
      where post_id = ${postId}
      group by option_index
    `;
    const totalVotes = rows.reduce((acc, r) => acc + Number(r.n), 0);
    const options = meta.poll_options.map((label, idx) => {
      const found = rows.find((r) => Number(r.option_index) === idx);
      const count = found ? Number(found.n) : 0;
      return {
        index: idx,
        label: String(label),
        votes: count,
        pct: totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0,
      };
    });
    return { ok: true, poll: { options, total_votes: totalVotes, my_vote: optionIndex } };
  }

  if (action === "reply-create") {
    const postId = posId(b.post);
    const [post] = await sql`select * from community_post where id = ${postId}`;
    requireValue(post, 404, "missing");
    requireValue(await canViewPost(sql, post, user), 403, "denied");
    const body = text(b.body, 6000);
    const language = ["en", "si", "both"].includes(b.language) ? b.language : "both";
    const isWorked = Boolean(b.is_worked_solution);

    let parentReplyId = null;
    if (b.parent_reply_id) {
      const pid = posId(b.parent_reply_id);
      const [parentRow] = await sql`select id, post from community_reply where id = ${pid} and status = 'published'`;
      requireValue(parentRow && Number(parentRow.post) === postId, 400, "invalid");
      parentReplyId = pid;
    }

    let mediaBytes = null;
    let mediaMime = "";
    if (b.media) {
      const img = profileImageBytes(b.media, b.media_mime);
      mediaBytes = img.bytes;
      mediaMime = img.mime;
    }

    const [created] = await sql`
      insert into community_reply(post, parent_reply_id, author, body, language, is_worked_solution, media_bytes, media_mime)
      values(${postId}, ${parentReplyId}, ${user.id}, ${body}, ${language}, ${isWorked}, ${mediaBytes}, ${mediaMime})
      returning id
    `;

    emitFeedEvent({
      type: "reply_created",
      post_id: postId,
      audience: post.audience,
      paper_batch: post.paper_batch,
      author_id: user.id,
    });

    return { ok: true, id: created.id };
  }

  if (action === "reply-edit") {
    const replyId = posId(b.id);
    const [existing] = await sql`select * from community_reply where id = ${replyId}`;
    requireValue(existing, 404, "missing");
    const isAuthor = String(existing.author) === String(user.id);
    requireValue(isAuthor || isAdmin, 403, "denied");
    const newBody = text(b.body, 6000);
    const reason = typeof b.reason === "string" ? b.reason.trim().slice(0, 300) : "";
    if (isAdmin && !isAuthor) requireValue(reason.length > 0, 400, "reason");

    const mathChanged = newBody.trim() !== String(existing.body).trim();
    const clearEndorsement = Boolean(existing.endorsed && isAuthor && !isAdmin && mathChanged);

    await sql.begin(async (tx) => {
      await tx`
        update community_reply
        set
          body = ${newBody},
          endorsed = ${clearEndorsement ? false : existing.endorsed},
          endorsed_by = ${clearEndorsement ? null : existing.endorsed_by},
          endorsed_at = ${clearEndorsement ? null : existing.endorsed_at},
          needs_re_review = ${clearEndorsement ? true : existing.needs_re_review},
          edited_by = ${isAdmin && !isAuthor ? user.id : existing.edited_by},
          edited_at = ${isAdmin && !isAuthor ? sql`now()` : existing.edited_at},
          updated = now()
        where id = ${replyId}
      `;
      if (clearEndorsement) {
        await tx`
          insert into moderation_audit(target_type, target_id, actor, action, reason, snapshot)
          values('reply', ${replyId}, ${user.id}, 'clear_endorse', 'Author updated mathematics after endorsement', ${existing.body.slice(0, 240)})
        `;
      } else if (isAdmin && !isAuthor) {
        await tx`
          insert into moderation_audit(target_type, target_id, actor, action, reason, snapshot)
          values('reply', ${replyId}, ${user.id}, 'edit', ${reason}, ${existing.body.slice(0, 240)})
        `;
      }
    });

    if (clearEndorsement) {
      await notifyOwners(
        sql,
        "re_review",
        "Endorsed solution edited",
        "A student updated an endorsed worked solution. Review the updated mathematics before re-endorsing.",
        "/admin",
      );
    }

    return { ok: true, endorsement_cleared: clearEndorsement };
  }

  if (action === "reply-delete") {
    const replyId = posId(b.id);
    const [existing] = await sql`select * from community_reply where id = ${replyId}`;
    requireValue(existing, 404, "missing");
    const isAuthor = String(existing.author) === String(user.id);
    requireValue(isAuthor || isAdmin, 403, "denied");
    await sql`update community_reply set status = 'removed', updated = now() where id = ${replyId}`;
    return { ok: true };
  }

  if (action === "reply-react") {
    const replyId = posId(b.reply_id || b.id);
    const kind = String(b.kind || "like");
    requireValue(["like", "helpful", "insightful"].includes(kind), 400, "invalid");
    const [row] = await sql`
      select r.id, r.status as r_status, p.audience, p.paper_batch, p.status as p_status
      from community_reply r
      join community_post p on p.id = r.post
      where r.id = ${replyId}
    `;
    requireValue(row && row.r_status === "published", 404, "missing");
    requireValue(
      await canViewPost(sql, { audience: row.audience, paper_batch: row.paper_batch, status: row.p_status }, user),
      403,
      "denied",
    );

    const [exists] = await sql`
      select 1 from community_reply_reaction where reply_id = ${replyId} and account = ${user.id} and kind = ${kind}
    `;
    if (exists) {
      await sql`delete from community_reply_reaction where reply_id = ${replyId} and account = ${user.id} and kind = ${kind}`;
      return { ok: true, active: false };
    }
    await sql`insert into community_reply_reaction(reply_id, account, kind) values(${replyId}, ${user.id}, ${kind}) on conflict do nothing`;
    return { ok: true, active: true };
  }

  if (action === "reply-accept") {
    const replyId = posId(b.id);
    const accept = b.accept !== false;
    const [row] = await sql`
      select r.id, r.post, r.author as reply_author, p.author as post_author, p.title as post_title
      from community_reply r
      join community_post p on p.id = r.post
      where r.id = ${replyId} and r.status = 'published'
    `;
    requireValue(row, 404, "missing");
    const isPostAuthor = String(row.post_author) === String(user.id);
    requireValue(isPostAuthor || isAdmin, 403, "denied");

    await sql.begin(async (tx) => {
      if (accept) {
        await tx`update community_reply set accepted_solution = false where post = ${row.post}`;
      }
      await tx`update community_reply set accepted_solution = ${accept}, updated = now() where id = ${replyId}`;
    });
    return { ok: true, accepted_solution: accept };
  }

  if (action === "reply-endorse") {
    requireValue(isAdmin, 403, "denied");
    const replyId = posId(b.id);
    const endorse = b.endorse !== false;
    const [existing] = await sql`
      select r.*, p.title as post_title
      from community_reply r
      join community_post p on p.id = r.post
      where r.id = ${replyId}
    `;
    requireValue(existing, 404, "missing");

    await sql.begin(async (tx) => {
      await tx`
        update community_reply
        set
          endorsed = ${endorse},
          endorsed_by = ${endorse ? user.id : null},
          endorsed_at = ${endorse ? sql`now()` : null},
          needs_re_review = false
        where id = ${replyId}
      `;
      await tx`
        insert into moderation_audit(target_type, target_id, actor, action, reason, snapshot)
        values('reply', ${replyId}, ${user.id}, ${endorse ? "endorse" : "clear_endorse"}, ${endorse ? "Teacher endorsed worked solution" : "Teacher cleared endorsement"}, ${existing.body.slice(0, 200)})
      `;
      if (endorse && String(existing.author) !== String(user.id)) {
        await tx`
          insert into notification(recipient, kind, title, body, link)
          values(
            ${existing.author},
            'endorsement',
            'Worked solution endorsed',
            ${"Your worked reply on \"" + existing.post_title + "\" was endorsed by your teacher."},
            ${"/p/" + existing.post}
          )
        `;
      }
    });
    return { ok: true };
  }

  if (action === "react") {
    const postId = posId(b.post);
    const kind = String(b.kind || "like");
    requireValue(["like", "insightful", "helpful"].includes(kind));
    const [post] = await sql`select * from community_post where id = ${postId}`;
    requireValue(post, 404, "missing");
    requireValue(await canViewPost(sql, post, user), 403, "denied");

    const [exists] = await sql`
      select 1 from community_reaction where post = ${postId} and account = ${user.id} and kind = ${kind}
    `;
    if (exists) {
      await sql`delete from community_reaction where post = ${postId} and account = ${user.id} and kind = ${kind}`;
      return { ok: true, active: false };
    }
    await sql`insert into community_reaction(post, account, kind) values(${postId}, ${user.id}, ${kind}) on conflict do nothing`;
    return { ok: true, active: true };
  }

  if (action === "bookmark") {
    const postId = posId(b.post);
    const [post] = await sql`select * from community_post where id = ${postId}`;
    requireValue(post, 404, "missing");
    requireValue(await canViewPost(sql, post, user), 403, "denied");

    const [exists] = await sql`
      select 1 from community_bookmark where post = ${postId} and account = ${user.id}
    `;
    if (exists) {
      await sql`delete from community_bookmark where post = ${postId} and account = ${user.id}`;
      return { ok: true, bookmarked: false };
    }
    await sql`insert into community_bookmark(post, account) values(${postId}, ${user.id}) on conflict do nothing`;
    return { ok: true, bookmarked: true };
  }

  if (action === "report") {
    const targetType = String(b.target_type || "");
    requireValue(["post", "reply"].includes(targetType));
    const targetId = posId(b.target_id);
    const reason = text(b.reason, 400);
    if (targetType === "post") {
      const [post] = await sql`select * from community_post where id = ${targetId}`;
      requireValue(post, 404, "missing");
      requireValue(await canViewPost(sql, post, user), 403, "denied");
    } else {
      const [reply] = await sql`
        select p.* from community_reply r join community_post p on p.id = r.post where r.id = ${targetId}
      `;
      requireValue(reply, 404, "missing");
      requireValue(await canViewPost(sql, reply, user), 403, "denied");
    }
    const [created] = await sql`
      insert into community_report(target_type, target_id, reporter, reason)
      values(${targetType}, ${targetId}, ${user.id}, ${reason})
      returning id
    `;
    await notifyOwners(
      sql,
      "moderation",
      "New community report",
      `Reported ${targetType} #${targetId}: ${reason.slice(0, 120)}`,
      "/admin",
    );
    return { ok: true, id: created.id };
  }

  // Staff moderation endpoints
  requireValue(isAdmin, 403, "denied");

  if (action === "admin-community-data") {
    const rawPosts = await sql`
      select
        p.id, p.author, p.kind, p.content_format, p.subject_category, p.visual_spec,
        p.source_published_at, p.expires_at, p.is_evergreen, p.pinned, p.metadata,
        p.audience, p.paper_batch, p.topic, p.language,
        p.title, p.body, p.hint, p.solution,
        (p.media_bytes is not null) as has_media, p.media_mime, p.media_size,
        p.video_duration_sec, (p.poster_bytes is not null) as has_poster, p.media_status,
        p.external_url, p.external_creator, p.external_source_name, p.external_rank_label, p.external_rank_window, p.source_verified, p.source_available,
        p.status, p.moderation_note, p.edited_by, p.edited_at, p.created, p.updated,
        a.name as author_name, a.role as author_role,
        a.username as author_username, a.batch_label as author_batch_label,
        (a.avatar_bytes is not null) as author_has_avatar,
        ed.role as edited_by_role,
        pb.title as batch_title
      from community_post p
      join account a on a.id = p.author
      left join account ed on ed.id = p.edited_by
      left join paper_batch pb on pb.id = p.paper_batch
      order by p.created desc, p.id desc
      limit 120
    `;
    const posts = await hydratePosts(sql, rawPosts, user);
    const reports = await sql`
      select
        rep.id, rep.target_type, rep.target_id, rep.reason, rep.status,
        rep.resolution_note, rep.resolved_at, rep.created,
        a.login as reporter_login, a.name as reporter_name,
        res.login as resolver_login
      from community_report rep
      join account a on a.id = rep.reporter
      left join account res on res.id = rep.resolver
      order by (rep.status = 'open') desc, rep.id desc
      limit 120
    `;
    const audit = await sql`
      select
        m.id, m.target_type, m.target_id, m.action, m.reason, m.snapshot, m.created,
        a.login as actor_login
      from moderation_audit m
      join account a on a.id = m.actor
      order by m.id desc
      limit 150
    `;
    const reReviewReplies = await sql`
      select
        r.id, r.post, r.body, r.updated, a.login as author_login, a.name as author_name,
        p.title as post_title
      from community_reply r
      join account a on a.id = r.author
      join community_post p on p.id = r.post
      where r.needs_re_review = true and r.status = 'published'
      order by r.updated desc
    `;
    return { posts, reports, audit, reReviewReplies };
  }

  if (action === "moderate") {
    const targetType = String(b.target_type || "");
    requireValue(["post", "reply"].includes(targetType));
    const targetId = posId(b.target_id);
    const modAction = String(b.action || "");
    requireValue(["hide", "restore", "remove", "edit", "dismiss_report"].includes(modAction));
    const reason = text(b.reason, 400);

    let postMeta = null;

    await sql.begin(async (tx) => {
      if (modAction === "dismiss_report") {
        const reportId = posId(b.report_id);
        await tx`
          update community_report
          set status = 'dismissed', resolver = ${user.id}, resolution_note = ${reason}, resolved_at = now()
          where id = ${reportId}
        `;
        await tx`
          insert into moderation_audit(target_type, target_id, actor, action, reason)
          values(${targetType}, ${targetId}, ${user.id}, 'dismiss_report', ${reason})
        `;
        return;
      }

      const nextStatus =
        modAction === "hide" ? "hidden" : modAction === "restore" ? "published" : modAction === "remove" ? "removed" : null;

      if (targetType === "post") {
        const [p] = await tx`select * from community_post where id = ${targetId} for update`;
        requireValue(p, 404, "missing");
        postMeta = p;
        if (modAction === "edit") {
          const nextTitle = b.title ? text(b.title, 180) : p.title;
          const nextBody = b.body ? text(b.body, 8000) : p.body;
          await tx`
            update community_post
            set title = ${nextTitle}, body = ${nextBody}, moderation_note = ${reason}, edited_by = ${user.id}, edited_at = now(), updated = now()
            where id = ${targetId}
          `;
        } else {
          await tx`
            update community_post
            set status = ${nextStatus}, moderation_note = ${reason}, updated = now()
            where id = ${targetId}
          `;
        }
        await tx`
          insert into moderation_audit(target_type, target_id, actor, action, reason, snapshot)
          values('post', ${targetId}, ${user.id}, ${modAction}, ${reason}, ${p.title.slice(0, 160)})
        `;
      } else {
        const [r] = await tx`select * from community_reply where id = ${targetId} for update`;
        requireValue(r, 404, "missing");
        if (modAction === "edit") {
          const nextBody = text(b.body, 6000);
          await tx`
            update community_reply
            set body = ${nextBody}, edited_by = ${user.id}, edited_at = now(), updated = now()
            where id = ${targetId}
          `;
        } else {
          await tx`
            update community_reply
            set status = ${nextStatus}, updated = now()
            where id = ${targetId}
          `;
        }
        await tx`
          insert into moderation_audit(target_type, target_id, actor, action, reason, snapshot)
          values('reply', ${targetId}, ${user.id}, ${modAction}, ${reason}, ${r.body.slice(0, 160)})
        `;
      }

      if (b.report_id) {
        await tx`
          update community_report
          set status = 'resolved', resolver = ${user.id}, resolution_note = ${reason}, resolved_at = now()
          where id = ${posId(b.report_id)}
        `;
      } else {
        await tx`
          update community_report
          set status = 'resolved', resolver = ${user.id}, resolution_note = ${reason}, resolved_at = now()
          where target_type = ${targetType} and target_id = ${targetId} and status = 'open'
        `;
      }
    });

    if (postMeta && ["hide", "remove"].includes(modAction)) {
      emitFeedEvent({
        type: "post_removed",
        post_id: targetId,
        audience: postMeta.audience,
        paper_batch: postMeta.paper_batch,
        author_id: postMeta.author,
      });
    }

    return { ok: true };
  }

  throw new Problem(404, "missing");
}
