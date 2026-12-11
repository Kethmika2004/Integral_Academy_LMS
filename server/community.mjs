import { Problem, requireValue, text } from "./accounts.mjs";
import { parseYouTubeId } from "./enrollment.mjs";
import { hasPaperBatchAccess, profileImageBytes } from "./papers.mjs";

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

async function hydratePosts(sql, rawPosts, user) {
  if (!rawPosts.length) return [];
  const postIds = rawPosts.map((p) => p.id);
  const isAdmin = user && ["owner", "admin"].includes(user.role);

  const replies = await sql`
    select
      r.id, r.post, r.author, r.body, r.language, r.is_worked_solution,
      r.endorsed, r.endorsed_at, r.needs_re_review, r.status,
      r.edited_by, r.edited_at, r.created, r.updated,
      a.name as author_name, a.role as author_role,
      eb.login as endorsed_by_login,
      ed.role as edited_by_role
    from community_reply r
    join account a on a.id = r.author
    left join account eb on eb.id = r.endorsed_by
    left join account ed on ed.id = r.edited_by
    where r.post = any(${postIds})
      and (${Boolean(isAdmin)} or r.status = 'published')
    order by r.endorsed desc, r.created asc, r.id asc
  `;

  const reactions = await sql`
    select post, kind, count(*)::int as n,
      bool_or(account = ${user ? user.id : -1}) as mine
    from community_reaction
    where post = any(${postIds})
    group by post, kind
  `;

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
      author_name: r.author_name,
      author_role: r.author_role,
      is_mine: user ? String(r.author) === String(user.id) : false,
      body: r.body,
      language: r.language,
      is_worked_solution: Boolean(r.is_worked_solution),
      endorsed: Boolean(r.endorsed),
      endorsed_by_login: r.endorsed_by_login || null,
      endorsed_at: r.endorsed_at,
      needs_re_review: Boolean(r.needs_re_review),
      status: r.status,
      staff_edited: Boolean(r.edited_by && r.edited_by_role !== "student"),
      edited_at: r.edited_at,
      created: r.created,
      updated: r.updated,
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
    return {
      id: p.id,
      kind: p.kind,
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

function rankRecommended(posts, batchTopics, trendingIds) {
  const now = Date.now();
  const scored = posts.map((p) => {
    const ageHours = Math.max(0, (now - new Date(p.created).getTime()) / 3600000);
    const freshness = Math.max(0, 40 - ageHours * 0.45);
    const topicMatch =
      p.topic && batchTopics.has(p.topic.toLowerCase()) ? 24 : 0;
    const endorsedBoost = p.replies.some((r) => r.endorsed) ? 20 : 0;
    const teacherBoost = p.source_verified && p.author_role !== "student" ? 16 : 0;
    const unansweredBoost = p.kind === "question" && p.replies.length === 0 ? 18 : 0;
    const challengeBoost = p.kind === "challenge" ? 14 : 0;
    const reactionScore =
      (p.reactions.like.count + p.reactions.insightful.count * 2 + p.reactions.helpful.count * 2) *
      1.5;

    const reasons = [];
    if (trendingIds.has(p.id)) reasons.push("Trending in your batch");
    if (p.source_badge) reasons.push(p.source_badge);
    if (p.external_popularity_badge) reasons.push(p.external_popularity_badge);
    if (topicMatch > 0) reasons.push("Matches your batch topic");
    if (endorsedBoost > 0) reasons.push("Has teacher endorsed solution");
    if (unansweredBoost > 0) reasons.push("Unanswered question");
    if (teacherBoost > 0 && reasons.length === 0) reasons.push("Teacher verified");
    if (reasons.length === 0) reasons.push("Fresh academy activity");

    return {
      post: {
        ...p,
        trending_in_batch: trendingIds.has(p.id),
        why_recommended: reasons.slice(0, 2).join(" · "),
      },
      score:
        freshness +
        topicMatch +
        endorsedBoost +
        teacherBoost +
        unansweredBoost +
        challengeBoost +
        reactionScore,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  // Author diversity cap: avoid >2 posts from the same author in a row / top slice
  const ordered = [];
  const deferred = [];
  const authorCounts = new Map();
  for (const item of scored) {
    const count = authorCounts.get(item.post.author_id) || 0;
    if (count < 2) {
      ordered.push(item.post);
      authorCounts.set(item.post.author_id, count + 1);
    } else {
      deferred.push(item.post);
    }
  }
  return [...ordered, ...deferred];
}

export async function publicPostView(sql, params, user) {
  const postId = posId(params.id);
  const [post] = await sql`
    select
      p.id, p.author, p.kind, p.audience, p.paper_batch, p.topic, p.language,
      p.title, p.body, p.hint, p.solution,
      (p.media_bytes is not null) as has_media, p.media_mime, p.media_size,
      p.video_duration_sec, (p.poster_bytes is not null) as has_poster, p.media_status,
      p.external_url, p.external_creator, p.external_source_name, p.external_rank_label, p.external_rank_window, p.source_verified, p.source_available,
      p.status, p.moderation_note, p.edited_by, p.edited_at, p.created, p.updated,
      a.name as author_name, a.role as author_role,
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

export async function communityAction(sql, action, b, user) {
  const isAdmin = ["owner", "admin"].includes(user.role);

  if (action === "feed") {
    const sort = b.sort === "recommended" ? "recommended" : "latest";
    const filter = b.filter || "all";
    const eligibleBatches = isAdmin
      ? (await sql`select id, title from paper_batch order by exam_year desc, id desc`)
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

    // Apply audience and moderation filters BEFORE ranking!
    const rawPosts = isAdmin
      ? await sql`
          select
            p.id, p.author, p.kind, p.audience, p.paper_batch, p.topic, p.language,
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
          where p.status = 'published'
          order by p.created desc, p.id desc
          limit 80
        `
      : await sql`
          select
            p.id, p.author, p.kind, p.audience, p.paper_batch, p.topic, p.language,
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
          where p.status = 'published'
            and not exists (
              select 1 from student_block sb
              where (sb.blocker_id = ${user.id} and sb.blocked_id = p.author)
                 or (sb.blocker_id = p.author and sb.blocked_id = ${user.id})
            )
            and (
              p.audience in ('public', 'academy')
              or (p.audience = 'batch' and p.paper_batch = any(${batchIds}))
            )
          order by p.created desc, p.id desc
          limit 80
        `;

    let hydrated = await hydratePosts(sql, rawPosts, user);
    if (filter === "following") {
      hydrated = hydrated.filter((p) => p.author_follow_status === "following");
    } else if (filter === "bookmarked") {
      hydrated = hydrated.filter((p) => p.bookmarked);
    } else if (filter === "challenges") {
      hydrated = hydrated.filter((p) => p.kind === "challenge");
    } else if (filter === "videos") {
      hydrated = hydrated.filter((p) => p.kind === "video" || p.kind === "curated");
    }

    // Trending in your batch: ONLY when >= 3 distinct students recently engaged on a batch post within 7 days!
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
              and r.created >= now() - interval '7 days'
            union
            select p.id as post_id, rx.account as student_id
            from community_reaction rx
            join community_post p on p.id = rx.post
            join account a on a.id = rx.account
            where p.status = 'published'
              and p.audience = 'batch' and p.paper_batch = any(${batchIds})
              and a.role = 'student'
              and rx.created >= now() - interval '7 days'
          )
          select post_id, count(distinct student_id)::int as distinct_students
          from engagement
          group by post_id
          having count(distinct student_id) >= 3
        `
      : [];
    const trendingIds = new Set(trendingRows.map((r) => Number(r.post_id)));

    const batchTopics = new Set(
      hydrated
        .filter((p) => p.paper_batch && batchIds.includes(p.paper_batch) && p.topic)
        .map((p) => p.topic.toLowerCase()),
    );

    const posts =
      sort === "recommended"
        ? rankRecommended(hydrated, batchTopics, trendingIds)
        : hydrated.map((p) => ({
            ...p,
            trending_in_batch: trendingIds.has(p.id),
            why_recommended: "",
          }));

    return {
      sort,
      eligible_batches: eligibleBatches,
      trending_supported: trendingIds.size > 0,
      posts,
    };
  }

  if (action === "post-create") {
    const kind = String(b.kind || "question");
    requireValue(
      ["challenge", "question", "solution", "tip", "article", "image", "video", "curated"].includes(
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
        author, kind, audience, paper_batch, topic, language,
        title, body, hint, solution,
        media_bytes, media_mime, media_size, video_duration_sec,
        poster_bytes, poster_mime, media_status,
        external_url, external_creator, source_verified, source_available,
        client_request_id
      )
      values(
        ${user.id}, ${kind}, ${audience}, ${paperBatch}, ${topic}, ${language},
        ${title}, ${body}, ${hint}, ${solution},
        ${mediaBytes}, ${mediaMime}, ${mediaSize}, ${videoDurationSec},
        ${posterBytes}, ${posterMime}, ${mediaStatus},
        ${externalUrl}, ${externalCreator}, ${sourceVerified}, ${sourceAvailable},
        ${clientRequestId}
      )
      on conflict (author, client_request_id) where client_request_id is not null do nothing
      returning id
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
    return { ok: true };
  }

  if (action === "reply-create") {
    const postId = posId(b.post);
    const [post] = await sql`select * from community_post where id = ${postId}`;
    requireValue(post, 404, "missing");
    requireValue(await canViewPost(sql, post, user), 403, "denied");
    const body = text(b.body, 6000);
    const language = ["en", "si", "both"].includes(b.language) ? b.language : "both";
    const isWorked = Boolean(b.is_worked_solution);
    const [created] = await sql`
      insert into community_reply(post, author, body, language, is_worked_solution)
      values(${postId}, ${user.id}, ${body}, ${language}, ${isWorked})
      returning id
    `;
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
        p.id, p.author, p.kind, p.audience, p.paper_batch, p.topic, p.language,
        p.title, p.body, p.hint, p.solution,
        (p.media_bytes is not null) as has_media, p.media_mime, p.media_size,
        p.video_duration_sec, (p.poster_bytes is not null) as has_poster, p.media_status,
        p.external_url, p.external_creator, p.external_source_name, p.external_rank_label, p.external_rank_window, p.source_verified, p.source_available,
        p.status, p.moderation_note, p.edited_by, p.edited_at, p.created, p.updated,
        a.name as author_name, a.role as author_role,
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

    return { ok: true };
  }

  throw new Problem(404, "missing");
}
