// Idempotent Real-World Educational Feed Initializer (Sprint 01.1)
// - Runs v20 migration safely.
// - Archives legacy owner demonstration questions & marks synthetic hex-suffixed test challenges.
// - Seeds all verified official RSS/Atom/YouTube feeds (defaulting to teacher_approval; enabling
//   trusted auto_publish ONLY for explicitly verified science/video starter channels so live real-world
//   science news & YouTube videos flow immediately).
// - Fetches genuine public-domain / CC-licensed photographs from NASA Image & Video Library API and
//   Wikimedia Commons API, caches them server-side in `external_media_cache` with full attribution.
// - Inserts 16 real-world photographic stories + 15 interactive puzzles/polls/official opportunities
//   idempotently via `starter_code` (repeated runs create ZERO duplicates).
// - Runs live imports across verified science RSS & YouTube Atom feeds to populate recent real articles
//   and embedded educational videos!
//
// Usage: node scripts/seed-real-feed.mjs

import { migrate } from "../server/migrate.mjs";
import { database } from "../server/local.mjs";
import { fetchAndCacheExternalMedia, sanitizePlainText } from "../server/media-extractor.mjs";
import { importDiscoverySources } from "../server/discovery.mjs";
import { VERIFIED_SOURCE_PRESETS } from "../server/educational-library.mjs";
import { REAL_WORLD_INTERACTIVE_POSTS, REAL_WORLD_PHOTO_STORIES } from "../server/real-world-catalog.mjs";
import { SCIENTIFIC_ARTICLES_CATALOG } from "../server/scientific-articles-catalog.mjs";

const UA = "IntegralAcademyLMS/1.1 (Educational LMS; https://github.com/Kethmika2004/Integral_Academy_LMS)";

async function resolveNasaPhoto(query) {
  const url = `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=image&page_size=5`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, { headers: { "user-agent": UA }, signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return null;
    const data = await res.json();
    const items = data?.collection?.items || [];
    for (const item of items) {
      const link = (item.links || []).find((l) => l.render === "image" && l.href && /\.jpg$/i.test(l.href));
      const meta = (item.data || [])[0];
      if (link?.href) {
        return {
          imageUrl: link.href,
          photographer: sanitizePlainText(meta?.photographer || meta?.secondary_creator || meta?.center || "NASA", 120),
          publisher: "NASA Image & Video Library",
          license: "Public Domain (NASA)",
          attributionText: `${sanitizePlainText(meta?.center || "NASA", 60)} · Public Domain`,
          altText: sanitizePlainText(meta?.title || query, 180),
        };
      }
    }
  } catch {
    clearTimeout(t);
  }
  return null;
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function resolveWikimediaPhoto(query, fallbackTitle) {
  // Single-call generator=search on Wikimedia Commons (returns imageinfo + license + artist in 1 polite request!)
  const tryApi = async (params) => {
    await delay(450);
    const url = `https://commons.wikimedia.org/w/api.php?action=query&${params}&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=1024&format=json`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 9000);
    try {
      const res = await fetch(url, { headers: { "user-agent": UA }, signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) return null;
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {});
      for (const page of pages) {
        const info = page?.imageinfo?.[0];
        if (!info) continue;
        const mime = String(info.mime || "");
        if (!/^image\/(jpeg|png|webp)$/.test(mime)) continue;
        if (info.width && info.width < 320) continue;
        const imgUrl = info.thumburl || info.url;
        if (!imgUrl) continue;
        const ext = info.extmetadata || {};
        const artist = sanitizePlainText(ext.Artist?.value || "Wikimedia Commons Contributor", 120);
        const license = sanitizePlainText(ext.LicenseShortName?.value || ext.License?.value || "CC / Public Domain", 100);
        return {
          imageUrl: imgUrl,
          photographer: artist,
          publisher: "Wikimedia Commons",
          license,
          attributionText: `${artist} (${license}) · Wikimedia Commons`,
          altText: sanitizePlainText(page.title?.replace(/^File:/i, "").replace(/\.[^.]+$/, "") || query, 180),
        };
      }
    } catch {
      clearTimeout(t);
    }
    return null;
  };

  if (fallbackTitle) {
    const direct = await tryApi(`titles=${encodeURIComponent(fallbackTitle)}`);
    if (direct) return direct;
  }

  const searched = await tryApi(`generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=6`);
  if (searched) return searched;

  // Fallback to NASA Image & Video Library if Wikimedia returned no usable bitmap
  return await resolveNasaPhoto(query);
}

// Explicitly trusted official public feeds enabled for starter auto-publish
// (all other presets remain on default `teacher_approval` policy!)
const TRUSTED_STARTER_AUTO_PUBLISH_NAMES = new Set([
  "Quanta Magazine",
  "NASA Breaking News",
  "NASA Image of the Day",
  "ESA Space Science",
  "MIT News — Mathematics",
  "Physics World",
  "IEEE Spectrum",
  "3Blue1Brown (YouTube)",
  "Numberphile (YouTube)",
  "Veritasium (YouTube)",
  "Kurzgesagt (YouTube)",
  "TED-Ed (YouTube)",
  "MinutePhysics (YouTube)",
  "Computerphile (YouTube)",
  "Practical Engineering (YouTube)",
  "Real Engineering (YouTube)",
  "SmarterEveryDay (YouTube)",
  "Mathologer (YouTube)",
  // Sprint 01.2 Live-Verified Nobel, Mathematics & AI Research Feeds
  "NobelPrize.org Official Feed",
  "Nobel Prize Official Open API",
  "Abel Prize Official Feed",
  "Nature — Mathematics & Computing",
  "Science Magazine News",
  "Scientific American",
  "Google DeepMind Research Blog",
  "OpenAI Research & News",
  "Microsoft Research",
  "NVIDIA Research & AI Blog",
]);

async function main() {
  await migrate();
  const sql = database();

  try {
    const [owner] = await sql`
      select id from account
      where role in ('owner', 'admin') and verified
      order by (role = 'owner') desc, id asc
      limit 1
    `;
    if (!owner) {
      throw new Error("No verified owner/admin account found. Run scripts/local.mjs owner first.");
    }

    // 1. Archive legacy demonstration posts & synthetic challenges with proper moderation_audit trail
    const demoPosts = await sql`
      select id, title, status, is_synthetic
      from community_post
      where status = 'published'
        and (
          is_synthetic = true
          or title ~* '(Public Integral Challenge|Alpha Batch Video)\\s+[0-9a-f]{5,6}$'
          or title in (
            'Integration by Parts shortcut for arctan(x)',
            'How to set up force diagrams for inclined planes'
          )
        )
    `;
    for (const p of demoPosts) {
      await sql`
        update community_post
        set status = 'hidden',
            is_synthetic = true,
            moderation_note = 'Archived legacy demonstration/test post during Sprint 01.1 feed upgrade',
            updated = now()
        where id = ${p.id}
      `;
      await sql`
        insert into moderation_audit(target_type, target_id, actor, action, reason, snapshot)
        values('post', ${p.id}, ${owner.id}, 'hide', 'Archived legacy demonstration post (Sprint 01.1)', ${p.title.slice(0, 160)})
      `;
    }
    console.log(`ARCHIVED_DEMO_POSTS=${demoPosts.length}`);

    // 2. Seed all verified official sources (idempotent)
    let sourcesAdded = 0;
    for (const preset of VERIFIED_SOURCE_PRESETS) {
      const host = new URL(preset.feed_url).hostname.toLowerCase();
      const policy = TRUSTED_STARTER_AUTO_PUBLISH_NAMES.has(preset.name)
        ? "auto_publish"
        : "teacher_approval";
      const inserted = await sql`
        insert into math_discovery_source(
          name, kind, feed_url, allowed_host, attribution, default_topic, default_language,
          active, policy, source_tier, subject_category, refresh_interval_minutes,
          terms_note, portal_url, created_by
        )
        values(
          ${preset.name}, ${preset.kind}, ${preset.feed_url}, ${host},
          ${preset.attribution}, ${preset.default_topic}, 'en',
          true, ${policy}, ${preset.source_tier}, ${preset.subject_category},
          ${preset.refresh_interval_minutes}, ${preset.terms_note}, ${preset.portal_url}, ${owner.id}
        )
        on conflict (name) do nothing
        returning id
      `;
      if (inserted.length > 0) sourcesAdded += 1;
    }
    console.log(`SOURCES_ADDED=${sourcesAdded} TOTAL_PRESETS=${VERIFIED_SOURCE_PRESETS.length}`);

    // Ensure Quanta Magazine points directly to canonical www.quantamagazine.org host
    await sql`
      update math_discovery_source
      set feed_url = 'https://www.quantamagazine.org/feed/',
          allowed_host = 'www.quantamagazine.org',
          last_error = '',
          backoff_until = null
      where name = 'Quanta Magazine' and allowed_host = 'api.quantamagazine.org'
    `;

    // Temporarily allow higher daily cap during initial starter seeding so live articles + videos publish cleanly
    await sql`update discovery_automation_config set daily_post_target = 30, automation_enabled = true where id = 1`;

    // 3. Seed 16 Real-World Photographic Stories with live NASA & Wikimedia Commons photos (idempotent + backfills missing photo cache!)
    let photoStoriesCreated = 0;
    let photosCached = 0;
    for (let idx = 0; idx < REAL_WORLD_PHOTO_STORIES.length; idx += 1) {
      const story = REAL_WORLD_PHOTO_STORIES[idx];
      const [exists] = await sql`select id, cached_media_id from community_post where starter_code = ${story.starter_code}`;
      if (exists && exists.cached_media_id) {
        // Refresh upgraded Sprint 01.2 mini-article captions in-place without duplicating
        await sql`
          update community_post
          set title = ${story.title},
              body = ${story.summary_en},
              summary_en = ${story.summary_en},
              summary_si = ${story.summary_si || ""},
              discussion_prompt = ${story.discussion_prompt || ""},
              updated = now()
          where id = ${exists.id}
        `;
        continue;
      }

      let mediaMeta = null;
      if (story.media_source.type === "nasa") {
        mediaMeta = await resolveNasaPhoto(story.media_source.query);
        if (!mediaMeta) mediaMeta = await resolveWikimediaPhoto(story.media_source.query, null);
      } else {
        mediaMeta = await resolveWikimediaPhoto(story.media_source.query, story.media_source.fallbackTitle);
      }

      let cachedMediaId = null;
      let mediaCredit = {
        publisher: story.publisher,
        photographer: "",
        license: "Public Domain / CC",
        is_illustrative: true,
      };

      if (mediaMeta?.imageUrl) {
        const cached = await fetchAndCacheExternalMedia(sql, mediaMeta.imageUrl, {
          photographer: mediaMeta.photographer,
          publisher: mediaMeta.publisher,
          articleUrl: story.external_url,
          license: mediaMeta.license,
          attributionText: mediaMeta.attributionText,
          altText: mediaMeta.altText || story.title,
          isIllustrative: true,
          timeoutMs: 9000,
        });
        if (cached.ok && cached.id) {
          cachedMediaId = cached.id;
          photosCached += 1;
          mediaCredit = {
            photographer: mediaMeta.photographer,
            publisher: mediaMeta.publisher,
            license: mediaMeta.license,
            attribution_text: mediaMeta.attributionText,
            alt_text: mediaMeta.altText,
            is_illustrative: true,
            width: cached.meta?.width || null,
            height: cached.meta?.height || null,
          };
        }
      }

      if (exists) {
        if (cachedMediaId) {
          await sql`
            update community_post
            set cached_media_id = ${cachedMediaId},
                external_media_url = ${mediaMeta?.imageUrl || ""},
                media_credit = ${JSON.stringify(mediaCredit)}::jsonb,
                external_creator = ${mediaCredit.attribution_text || story.publisher},
                updated = now()
            where id = ${exists.id}
          `;
        }
        continue;
      }

      // Stagger timestamps naturally across the last 24 hours so feed freshness feels organic
      const minutesAgo = (idx + 1) * 42;
      await sql`
        insert into community_post(
          author, kind, content_format, subject_category, media_format,
          cached_media_id, external_media_url, media_credit,
          summary_en, summary_si, translation_source,
          discussion_prompt, guess_prompt, guess_reveal,
          starter_code, is_evergreen,
          audience, topic, language, title, body,
          external_url, external_creator, external_source_name,
          source_verified, source_available, created
        )
        values(
          ${owner.id}, 'article', ${story.content_format}, ${story.subject_category}, 'photo_story',
          ${cachedMediaId}, ${mediaMeta?.imageUrl || ""}, ${JSON.stringify(mediaCredit)}::jsonb,
          ${story.summary_en}, ${story.summary_si || ""}, 'teacher',
          ${story.discussion_prompt || ""}, ${story.guess_prompt || ""}, ${story.guess_reveal || ""},
          ${story.starter_code}, false,
          'academy', ${story.topic}, 'both', ${story.title}, ${story.summary_en},
          ${story.external_url}, ${mediaCredit.attribution_text || story.publisher}, ${story.publisher},
          true, true, now() - (${minutesAgo} || ' minutes')::interval
        )
        on conflict do nothing
      `;
      photoStoriesCreated += 1;
    }
    console.log(`PHOTO_STORIES_CREATED=${photoStoriesCreated} REAL_PHOTOS_CACHED=${photosCached}`);

    // 4. Seed 15 Original Interactive Puzzles, Polls & Official Opportunities (idempotent!)
    let interactiveCreated = 0;
    for (let idx = 0; idx < REAL_WORLD_INTERACTIVE_POSTS.length; idx += 1) {
      const item = REAL_WORLD_INTERACTIVE_POSTS[idx];
      const [exists] = await sql`select id from community_post where starter_code = ${item.starter_code}`;
      if (exists) continue;
      const minutesAgo = (idx + 1) * 55 + 15;
      await sql`
        insert into community_post(
          author, kind, content_format, subject_category, media_format,
          visual_spec, metadata,
          summary_en, summary_si, translation_source,
          discussion_prompt, guess_prompt, guess_reveal,
          starter_code, is_evergreen,
          audience, topic, language, title, body,
          external_url, external_creator, external_source_name,
          source_verified, source_available, created
        )
        values(
          ${owner.id}, ${item.kind || "article"}, ${item.content_format}, ${item.subject_category}, ${item.media_format},
          ${JSON.stringify(item.visual_spec || {})}::jsonb, ${JSON.stringify(item.metadata || {})}::jsonb,
          ${item.summary_en}, ${item.summary_si || ""}, 'teacher',
          ${item.discussion_prompt || ""}, ${item.guess_prompt || ""}, ${item.guess_reveal || ""},
          ${item.starter_code}, false,
          'academy', ${item.topic}, 'both', ${item.title}, ${item.summary_en},
          ${item.external_url || ""}, ${item.publisher || "Integral Academy Editorial"}, ${item.publisher || "Integral Academy"},
          true, true, now() - (${minutesAgo} || ' minutes')::interval
        )
        on conflict do nothing
      `;
      interactiveCreated += 1;
    }
    console.log(`INTERACTIVE_AND_OPPORTUNITIES_CREATED=${interactiveCreated}`);

    // 4b. Seed Featured Sprint 01.2 Scientific Mini-Articles (Millennium Problems, AI & Maths,
    //     AI Evaluation, Nobel Prizes, Real-World Physics, Fascinating Maths, Engineering).
    //     Only `featured_immediate: true` articles (12–14 items) publish immediately; the remaining
    //     articles roll out progressively via the evergreen scheduler (never dumping everything at once!).
    let scientificArticlesCreated = 0;
    const featuredArticles = SCIENTIFIC_ARTICLES_CATALOG.filter((a) => a.featured_immediate);
    for (let idx = 0; idx < featuredArticles.length; idx += 1) {
      const art = featuredArticles[idx];
      const [exists] = await sql`select id from community_post where starter_code = ${art.code}`;
      if (exists) continue;

      let cachedMediaId = null;
      let externalMediaUrl = "";
      let mediaCredit = {
        publisher: art.publisher,
        photographer: "",
        license: "Public Domain / CC",
        is_illustrative: true,
      };

      if (art.media_source) {
        let mediaMeta = null;
        if (art.media_source.type === "nasa") {
          mediaMeta = await resolveNasaPhoto(art.media_source.query);
          if (!mediaMeta) mediaMeta = await resolveWikimediaPhoto(art.media_source.query, null);
        } else {
          mediaMeta = await resolveWikimediaPhoto(art.media_source.query, art.media_source.fallbackTitle);
        }
        if (mediaMeta?.imageUrl) {
          const cached = await fetchAndCacheExternalMedia(sql, mediaMeta.imageUrl, {
            photographer: mediaMeta.photographer,
            publisher: mediaMeta.publisher,
            articleUrl: art.external_url,
            license: mediaMeta.license,
            attributionText: mediaMeta.attributionText,
            altText: mediaMeta.altText || art.title,
            isIllustrative: true,
            timeoutMs: 9000,
          });
          if (cached.ok && cached.id) {
            cachedMediaId = cached.id;
            externalMediaUrl = mediaMeta.imageUrl;
            photosCached += 1;
            mediaCredit = {
              photographer: mediaMeta.photographer,
              publisher: mediaMeta.publisher,
              license: mediaMeta.license,
              attribution_text: mediaMeta.attributionText,
              alt_text: mediaMeta.altText,
              is_illustrative: true,
              width: cached.meta?.width || null,
              height: cached.meta?.height || null,
            };
          }
        }
      }

      const minutesAgo = (idx + 1) * 38 + 8;
      const [created] = await sql`
        insert into community_post(
          author, kind, content_format, subject_category, media_format,
          visual_spec, metadata,
          cached_media_id, external_media_url, media_credit,
          summary_en, summary_si, translation_source,
          discussion_prompt, starter_code, is_evergreen,
          audience, topic, language, title, body,
          external_url, external_creator, external_source_name,
          source_verified, source_available, created
        )
        values(
          ${owner.id}, 'article', ${art.content_format}, ${art.subject_category},
          ${cachedMediaId ? "photo_story" : art.media_format || "math_diagram"},
          ${JSON.stringify(cachedMediaId ? {} : art.visual_spec || {})}::jsonb,
          ${JSON.stringify(art.metadata || {})}::jsonb,
          ${cachedMediaId}, ${externalMediaUrl}, ${JSON.stringify(mediaCredit)}::jsonb,
          ${art.body}, ${art.summary_si || ""}, 'teacher',
          ${art.discussion_prompt || ""}, ${art.code}, true,
          'academy', ${art.topic}, 'both', ${art.title}, ${art.body},
          ${art.external_url || ""}, ${mediaCredit.attribution_text || art.publisher}, ${art.publisher},
          true, true, now() - (${minutesAgo} || ' minutes')::interval
        )
        on conflict do nothing
        returning id
      `;
      if (created?.id) {
        await sql`
          insert into evergreen_library_usage(code, post_id, subject_category, published_at, publish_count)
          values(${art.code}, ${created.id}, ${art.subject_category}, now(), 1)
          on conflict (code) do nothing
        `;
        scientificArticlesCreated += 1;
      }
    }
    console.log(
      `SCIENTIFIC_ARTICLES_CREATED=${scientificArticlesCreated} TOTAL_CATALOG=${SCIENTIFIC_ARTICLES_CATALOG.length}`,
    );

    // 5. Run live imports across trusted verified science RSS & YouTube channels (2 items per channel for clean variety!)
    const trustedSources = await sql`
      select id, name, source_tier
      from math_discovery_source
      where policy = 'auto_publish' and kind <> 'link_curated'
      order by id asc
    `;
    let liveSourcesOk = 0;
    let liveSourcesFailed = 0;
    let totalLiveImported = 0;
    let totalLiveAutoPublished = 0;
    let totalLiveMediaCached = 0;

    for (const src of trustedSources) {
      // Import up to 2 recent items per channel so starter feed has rich diversity across all publishers!
      const res = await importDiscoverySources(sql, {
        sourceId: src.id,
        triggerType: "starter_seed",
        maxItemsPerSource: src.source_tier === "video" ? 1 : 2,
        maxMediaFetchesPerSource: 2,
        timeoutMs: 8000,
      });
      const r = res.results[0];
      if (!r) continue;
      if (r.status === "ok" || r.status === "not_modified") {
        liveSourcesOk += 1;
        totalLiveImported += r.imported;
        totalLiveAutoPublished += r.auto_published || 0;
        totalLiveMediaCached += r.media_cached || 0;
      } else {
        liveSourcesFailed += 1;
      }
      console.log(`LIVE_SRC | ${r.status.padEnd(12)} | +${r.imported} imp | ${r.auto_published || 0} pub | ${r.media_cached || 0} img | ${src.name} ${r.error ? "(" + r.error + ")" : ""}`);
    }

    // Restore sensible ongoing daily target (16/day — right in the 12-20/day target range)
    await sql`update discovery_automation_config set daily_post_target = 16, last_scheduler_run_at = now() where id = 1`;

    // Final DB statistics report
    const [stats] = await sql`
      select
        count(*)::int as total_active_posts,
        count(*) filter (where cached_media_id is not null)::int as posts_with_cached_photos,
        count(*) filter (where media_format = 'photo_story' and cached_media_id is not null)::int as photo_stories_with_images,
        count(*) filter (where media_format = 'video')::int as video_posts,
        count(*) filter (where media_format = 'science_news')::int as science_news_posts,
        count(*) filter (where media_format = 'problem_poll')::int as problem_poll_posts,
        count(*) filter (where media_format = 'university_scholarship')::int as uni_scholarship_posts,
        count(*) filter (where media_format = 'financial_math')::int as financial_posts,
        count(*) filter (where is_evergreen = true)::int as evergreen_posts
      from community_post
      where status = 'published' and coalesce(is_synthetic, false) = false
    `;
    console.log("\n=== STARTER SEED SUMMARY ===");
    console.log(
      JSON.stringify(
        {
          liveSourcesOk,
          liveSourcesFailed,
          totalLiveImported,
          totalLiveAutoPublished,
          totalLiveMediaCached,
          ...stats,
        },
        null,
        2,
      ),
    );
  } finally {
    await sql.end();
  }
}

await main();
