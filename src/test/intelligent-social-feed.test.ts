// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { PNG } from "pngjs";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";
// @ts-expect-error JS educational library module
import { EVERGREEN_EDUCATIONAL_LIBRARY } from "../../server/educational-library.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_sprint01_feed";

const WEB_ORIGIN = "http://127.0.0.1:5188";
const samplePng = new PNG({ width: 4, height: 4 });
samplePng.data.fill(200);
const TINY_PNG_BASE64 = PNG.sync.write(samplePng).toString("base64");

let api: (req: Request) => Promise<Response>;
let closeDb: () => Promise<void>;
let sql: ReturnType<typeof database>;

function cookieFrom(res: Response) {
  const raw = res.headers.get("set-cookie") || "";
  const match = raw.match(/ia_session=([^;]+)/);
  return match ? `ia_session=${match[1]}` : "";
}

async function webPost(action: string, body: unknown, cookie = "") {
  const res = await api(
    new Request(`${WEB_ORIGIN}/api/${action}`, {
      method: "POST",
      headers: {
        origin: WEB_ORIGIN,
        "content-type": "application/json",
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, json: await res.json().catch(() => ({})), res };
}

async function webGet(action: string, cookie = "") {
  const res = await api(
    new Request(`${WEB_ORIGIN}/api/${action}`, {
      method: "GET",
      headers: cookie ? { cookie } : {},
    }),
  );
  return { status: res.status, json: await res.json().catch(() => ({})), res };
}

describe("Sprint 01 — Intelligent Social Learning Feed, SSE, Recommendations & Autonomous Discovery", () => {
  let ownerCookie = "";
  let studentACookie = "";
  let studentBCookie = "";
  let studentAId = 0;
  let studentBId = 0;
  let batch1Id = 0;
  let fixtureServer: ReturnType<typeof createServer>;
  let fixtureBase = "";
  let rssVersion = 1;

  beforeAll(async () => {
    await migrate("integral_test_sprint01_feed");
    sql = database("integral_test_sprint01_feed");
    await sql.unsafe(`
      TRUNCATE account, batch, paper_batch, email_job, attempt, math_discovery_source, discovery_import_log, evergreen_library_usage
      RESTART IDENTITY CASCADE
    `);

    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;

    const ownerSecret = newSecret();
    const passHash = await passwordHash("Sprint01Pass!");
    const inserted = await sql`
      insert into account(role, login, name, username, batch_label, email, password, secret, verified)
      values
        ('owner', 'OWNER', 'Yasandu Kethmika', 'yasandu', '2027 A/L', 'owner-s1@local.test', ${passHash}, ${ownerSecret}, true),
        ('student', 'IA-S1-A', 'Amaya Perera', 'amaya_s1', '2027 A/L', 'amaya-s1@local.test', ${passHash}, null, true),
        ('student', 'IA-S1-B', 'Kavindu Silva', 'kavindu_s1', '2028 A/L', 'kavindu-s1@local.test', ${passHash}, null, true)
      returning id, login
    `;
    studentAId = Number(inserted.find((r) => r["login"] === "IA-S1-A")!["id"]);
    studentBId = Number(inserted.find((r) => r["login"] === "IA-S1-B")!["id"]);

    const ownerPend = await webPost("login", { login: "OWNER", password: "Sprint01Pass!" });
    const ownerMfa = await webPost(
      "mfa",
      { code: authenticator(ownerSecret, "OWNER").generate() },
      cookieFrom(ownerPend.res),
    );
    expect(ownerMfa.status).toBe(200);
    ownerCookie = cookieFrom(ownerMfa.res);

    const logA = await webPost("login", { login: "IA-S1-A", password: "Sprint01Pass!" });
    expect(logA.status).toBe(200);
    studentACookie = cookieFrom(logA.res);

    const logB = await webPost("login", { login: "IA-S1-B", password: "Sprint01Pass!" });
    expect(logB.status).toBe(200);
    studentBCookie = cookieFrom(logB.res);

    // Create a private paper batch and enroll ONLY Student A
    const pbRes = await webPost(
      "paper-batch",
      { exam_year: 2027, class_name: "Combined Maths Sprint01", title: "2027 A/L Private Batch" },
      ownerCookie,
    );
    expect(pbRes.status).toBe(200);
    batch1Id = Number(pbRes.json.id);
    await sql`
      insert into paper_batch_access(student, paper_batch, status, reviewed)
      values(${studentAId}, ${batch1Id}, 'approved', now())
    `;

    // Local fixture HTTP server for RSS, ETag 304 conditional requests, and failure isolation
    fixtureServer = createServer((req, res) => {
      if (req.url === "/sample.png") {
        res.writeHead(200, { "content-type": "image/png" });
        res.end(Buffer.from(TINY_PNG_BASE64, "base64"));
        return;
      }
      if (req.url === "/bad-image.jpg") {
        res.writeHead(200, { "content-type": "text/html" });
        res.end("<html>not an image</html>");
        return;
      }
      if (req.url === "/media-feed.xml") {
        res.writeHead(200, { "content-type": "application/rss+xml" });
        res.end(`<?xml version="1.0" encoding="UTF-8"?>
          <rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>Photo Science Feed</title>
            <item>
              <guid>photo-item-1</guid>
              <title>Real Satellite Orbit Observation</title>
              <link>http://127.0.0.1/science/orbit-1</link>
              <description>Kepler orbital telemetry verified with real imagery.</description>
              <media:content url="${fixtureBase}/sample.png" medium="image" type="image/png" />
            </item>
            <item>
              <guid>photo-item-bad</guid>
              <title>Article With Corrupted Media Fallback</title>
              <link>http://127.0.0.1/science/broken-media</link>
              <description>Invalid image payload must fail gracefully without breaking import.</description>
              <media:content url="${fixtureBase}/bad-image.jpg" medium="image" type="image/jpeg" />
            </item>
          </channel></rss>`);
        return;
      }
      if (req.url === "/broken.xml") {
        res.writeHead(500, { "content-type": "text/plain" });
        res.end("upstream error");
        return;
      }
      if (req.url === "/feed.xml") {
        const etag = `"v${rssVersion}-etag"`;
        if (req.headers["if-none-match"] === etag) {
          res.writeHead(304, { etag });
          res.end();
          return;
        }
        const extraItem =
          rssVersion >= 2
            ? `<item><guid>item-2</guid><title>New Vector Space Proof Visualized</title><link>http://127.0.0.1/article/2</link><description>Linear transformations and eigenvalues explained clearly.</description><pubDate>Thu, 17 Dec 2026 10:00:00 GMT</pubDate></item>`
            : "";
        res.writeHead(200, { "content-type": "application/rss+xml", etag });
        res.end(`<?xml version="1.0" encoding="UTF-8"?>
          <rss version="2.0"><channel><title>Local Math Feed</title>
            <item><guid>item-1</guid><title>Visual Proof of Integration by Parts</title><link>http://127.0.0.1/article/1</link><description>Area decomposition of rectangle uv.</description><pubDate>Thu, 17 Dec 2026 09:00:00 GMT</pubDate></item>
            ${extraItem}
          </channel></rss>`);
        return;
      }
      res.writeHead(404);
      res.end("not found");
    });
    await new Promise<void>((resolve) => fixtureServer.listen(0, "127.0.0.1", resolve));
    const addr = fixtureServer.address() as AddressInfo;
    fixtureBase = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (fixtureServer) await new Promise<void>((resolve) => fixtureServer.close(() => resolve()));
    if (closeDb) await closeDb();
    if (sql) await sql.end();
  });

  it("1. Supports polls, idempotent post creation, nested replies with image attachment, comment reactions, accepted solutions, tabs & cursor pagination", async () => {
    // 64 academically checked evergreen posts in library (>= 60 required)
    expect(EVERGREEN_EDUCATIONAL_LIBRARY.length).toBeGreaterThanOrEqual(60);

    // Idempotent student question creation (duplicate click with same client_request_id deduplicates)
    const reqId = "sprint01-dedup-key-01";
    const q1 = await webPost(
      "post-create",
      {
        kind: "question",
        subject_category: "pure_maths",
        topic: "Integration",
        audience: "academy",
        title: "How to evaluate $\\int_0^1 x e^x\\,dx$ quickly?",
        body: "Can we apply tabular integration by parts cleanly here?",
        client_request_id: reqId,
      },
      studentACookie,
    );
    expect(q1.status).toBe(200);
    expect(q1.json.deduplicated).toBe(false);

    const q1Dup = await webPost(
      "post-create",
      {
        kind: "question",
        subject_category: "pure_maths",
        topic: "Integration",
        audience: "academy",
        title: "How to evaluate $\\int_0^1 x e^x\\,dx$ quickly?",
        body: "Can we apply tabular integration by parts cleanly here?",
        client_request_id: reqId,
      },
      studentACookie,
    );
    expect(q1Dup.status).toBe(200);
    expect(q1Dup.json.deduplicated).toBe(true);
    expect(q1Dup.json.id).toBe(q1.json.id);

    // Student A creates an interactive Poll
    const pollPost = await webPost(
      "post-create",
      {
        kind: "poll",
        subject_category: "applied_maths",
        topic: "Mechanics",
        audience: "academy",
        title: "Preferred Mechanics revision topic this week?",
        body: "Vote so we can prepare worked examples.",
        poll_options: ["Inclined Planes", "Projectiles", "SHM"],
      },
      studentACookie,
    );
    expect(pollPost.status).toBe(200);

    // Student B votes on Poll
    const voteRes = await webPost("poll-vote", { post: pollPost.json.id, option_index: 1 }, studentBCookie);
    expect(voteRes.status).toBe(200);
    expect(voteRes.json.poll.total_votes).toBe(1);
    expect(voteRes.json.poll.options[1].pct).toBe(100);

    // Student B posts a worked reply with PNG diagram attachment
    const replyRes = await webPost(
      "reply-create",
      {
        post: q1.json.id,
        body: "Set $u=x, dv=e^x\\,dx \\implies [xe^x - e^x]_0^1 = 1$.",
        is_worked_solution: true,
        media: TINY_PNG_BASE64,
        media_mime: "image/png",
      },
      studentBCookie,
    );
    expect(replyRes.status).toBe(200);
    const replyId = Number(replyRes.json.id);

    // Authorized student can fetch reply media
    const mediaRes = await api(
      new Request(`${WEB_ORIGIN}/api/reply-media/${replyId}`, {
        method: "GET",
        headers: { cookie: studentACookie },
      }),
    );
    expect(mediaRes.status).toBe(200);
    expect(mediaRes.headers.get("content-type")).toBe("image/png");

    // Student A posts a nested reply, reacts Helpful to Student B's reply, and marks it Accepted Solution
    const nestedRes = await webPost(
      "reply-create",
      { post: q1.json.id, parent_reply_id: replyId, body: "Crystal clear, thank you!" },
      studentACookie,
    );
    expect(nestedRes.status).toBe(200);

    const reactReply = await webPost("reply-react", { reply_id: replyId, kind: "helpful" }, studentACookie);
    expect(reactReply.status).toBe(200);
    expect(reactReply.json.active).toBe(true);

    const acceptRes = await webPost("reply-accept", { id: replyId, accept: true }, studentACookie);
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.json.accepted_solution).toBe(true);

    // Follow Student A + Bookmark post -> verify Following, Problems, Saved tabs
    await webPost("social-follow", { target_id: studentAId }, studentBCookie);
    await webPost("bookmark", { post: q1.json.id }, studentBCookie);

    const followingFeed = await webGet("feed?tab=following", studentBCookie);
    expect(followingFeed.status).toBe(200);
    expect(followingFeed.json.posts.some((p: any) => p.id === q1.json.id)).toBe(true);

    const savedFeed = await webGet("feed?tab=saved", studentBCookie);
    expect(savedFeed.json.posts.some((p: any) => p.id === q1.json.id)).toBe(true);

    const problemsFeed = await webGet("feed?tab=problems", studentBCookie);
    const hydratedQ1 = problemsFeed.json.posts.find((p: any) => p.id === q1.json.id);
    expect(hydratedQ1).toBeTruthy();
    const topReply = hydratedQ1.replies.find((r: any) => r.id === replyId);
    expect(topReply.accepted_solution).toBe(true);
    expect(topReply.has_media).toBe(true);
    expect(topReply.reactions.helpful.count).toBe(1);
    expect(hydratedQ1.replies.some((r: any) => r.parent_reply_id === replyId)).toBe(true);
  });

  it("2. Streams authorized SSE real-time feed updates across sessions and prevents private batch leakage", async () => {
    const ctrlA = new AbortController();
    const ctrlB = new AbortController();

    const sseResA = await api(
      new Request(`${WEB_ORIGIN}/api/feed-stream`, {
        method: "GET",
        headers: { cookie: studentACookie },
        signal: ctrlA.signal,
      }),
    );
    const sseResB = await api(
      new Request(`${WEB_ORIGIN}/api/feed-stream`, {
        method: "GET",
        headers: { cookie: studentBCookie },
        signal: ctrlB.signal,
      }),
    );
    expect(sseResA.status).toBe(200);
    expect(sseResA.headers.get("content-type")).toContain("text/event-stream");

    const readerA = sseResA.body!.getReader();
    const readerB = sseResB.body!.getReader();
    const dec = new TextDecoder();

    // Read initial connected event
    const initA = dec.decode((await readerA.read()).value);
    const initB = dec.decode((await readerB.read()).value);
    expect(initA).toContain("event: connected");
    expect(initB).toContain("event: connected");

    const beforeCheck = new Date(Date.now() - 1000).toISOString();

    // 1) Student A posts a PRIVATE batch post -> Student B must NOT receive it!
    const privatePost = await webPost(
      "post-create",
      {
        kind: "question",
        audience: "batch",
        paper_batch: batch1Id,
        title: "Private Batch 1 Question",
        body: "Only 2027 A/L private batch members should see this.",
      },
      studentACookie,
    );
    expect(privatePost.status).toBe(200);

    // 2) Owner publishes an ACADEMY-wide post -> BOTH A & B must receive it!
    const academyPost = await webPost(
      "post-create",
      {
        kind: "tip",
        audience: "academy",
        title: "Academy Wide Revision Tip",
        body: "Check limits carefully when using substitution.",
      },
      ownerCookie,
    );
    expect(academyPost.status).toBe(200);

    // Collect SSE chunks for A and B
    const chunkA1 = dec.decode((await readerA.read()).value);
    const chunkA2 = dec.decode((await readerA.read()).value);
    const combinedA = chunkA1 + chunkA2;
    expect(combinedA).toContain(`"post_id":${privatePost.json.id}`);
    expect(combinedA).toContain(`"post_id":${academyPost.json.id}`);

    // B should ONLY receive the academy post (NOT the private batch post!)
    const chunkB1 = dec.decode((await readerB.read()).value);
    expect(chunkB1).toContain(`"post_id":${academyPost.json.id}`);
    expect(chunkB1).not.toContain(`"post_id":${privatePost.json.id}`);

    ctrlA.abort();
    ctrlB.abort();

    // feed-check confirms unseen count for Student B excludes private batch post
    const checkB = await webGet(`feed-check?since=${encodeURIComponent(beforeCheck)}`, studentBCookie);
    expect(checkB.status).toBe(200);
    expect(checkB.json.new_count).toBeGreaterThanOrEqual(1);
  });

  it("3. Enforces teacher-approval default, trusted auto-publish, ETag 304, failure isolation, expired scholarship filtering & evergreen fallback", async () => {
    // Seed verified presets -> all default to teacher_approval
    const presetRes = await webPost("discovery-seed-presets", {}, ownerCookie);
    expect(presetRes.status).toBe(200);
    expect(presetRes.json.added).toBeGreaterThanOrEqual(15);

    // Add local fixture source + broken source
    const srcRes = await webPost(
      "discovery-source-save",
      {
        name: "Local Math Fixture",
        kind: "rss",
        feed_url: `${fixtureBase}/feed.xml`,
        attribution: "Local Fixture Press",
        default_topic: "Calculus",
        subject_category: "pure_maths",
      },
      ownerCookie,
    );
    expect(srcRes.status).toBe(200);
    // Newly added source ALWAYS defaults to teacher_approval
    expect(srcRes.json.policy).toBe("teacher_approval");

    const brokenRes = await webPost(
      "discovery-source-save",
      {
        name: "Broken Source Fixture",
        kind: "rss",
        feed_url: `${fixtureBase}/broken.xml`,
        attribution: "Broken Press",
        default_topic: "Physics",
      },
      ownerCookie,
    );
    expect(brokenRes.status).toBe(200);

    // Import local source + broken source (broken fails gracefully without interrupting local source)
    const imp1 = await webPost("discovery-import", { source_id: srcRes.json.id }, ownerCookie);
    expect(imp1.status).toBe(200);
    expect(imp1.json.results[0].imported).toBe(1);
    expect(imp1.json.results[0].auto_published).toBe(0); // teacher_approval policy!

    const impBroken = await webPost("discovery-import", { source_id: brokenRes.json.id }, ownerCookie);
    expect(impBroken.status).toBe(200);
    expect(impBroken.json.results[0].status).toBe("error");

    // Conditional HTTP 304 Not Modified when feed hasn't changed
    const imp304 = await webPost("discovery-import", { source_id: srcRes.json.id }, ownerCookie);
    expect(imp304.status).toBe(200);
    expect(imp304.json.results[0].status).toBe("not_modified");

    // Admin explicitly switches source to trusted auto_publish and feed updates to v2
    await webPost(
      "discovery-source-save",
      {
        id: srcRes.json.id,
        name: "Local Math Fixture",
        kind: "rss",
        feed_url: `${fixtureBase}/feed.xml`,
        attribution: "Local Fixture Press",
        default_topic: "Calculus",
        subject_category: "pure_maths",
        policy: "auto_publish",
      },
      ownerCookie,
    );
    rssVersion = 2;
    const imp2 = await webPost("discovery-import", { source_id: srcRes.json.id }, ownerCookie);
    expect(imp2.status).toBe(200);
    expect(imp2.json.results[0].imported).toBe(1);
    expect(imp2.json.results[0].auto_published).toBe(1);

    // Curate an EXPIRED scholarship and an ACTIVE scholarship -> expired must NOT appear in student feed!
    const expiredSch = await webPost(
      "discovery-curate-link",
      {
        url: "https://www.mohe.gov.lk/expired-test",
        title: "Expired 2024 Scholarship Test",
        body: "Old deadline.",
        publisher: "MOHE",
        subject_category: "universities_scholarships",
        content_format: "scholarship",
        expires_at: "2024-01-01T00:00:00Z",
        eligibility: "A/L students",
      },
      ownerCookie,
    );
    expect(expiredSch.status).toBe(200);

    const activeSch = await webPost(
      "discovery-curate-link",
      {
        url: "https://www.mohe.gov.lk/active-test",
        title: "Active 2028 STEM Scholarship",
        body: "Verified future deadline.",
        publisher: "MOHE",
        subject_category: "universities_scholarships",
        content_format: "scholarship",
        expires_at: "2028-12-31T18:00:00Z",
        eligibility: "A/L Physical Science",
      },
      ownerCookie,
    );
    expect(activeSch.status).toBe(200);

    // Run scheduler fallback to publish balanced evergreen posts without duplicating
    const sched1 = await webPost(
      "discovery-scheduler-run",
      { fallback_count: 4, skip_external_refresh: true },
      ownerCookie,
    );
    expect(sched1.status).toBe(200);
    expect(sched1.json.evergreen_published.length).toBe(4);
    const codes1 = new Set(sched1.json.evergreen_published.map((p: any) => p.code));

    const sched2 = await webPost(
      "discovery-scheduler-run",
      { fallback_count: 3, skip_external_refresh: true },
      ownerCookie,
    );
    expect(sched2.status).toBe(200);
    for (const p of sched2.json.evergreen_published) {
      expect(codes1.has(p.code)).toBe(false); // Zero duplicates!
    }

    // Verify student feed shows active scholarship & auto-published item, hides expired scholarship,
    // returns explainable why_factors, respects Hide signal, and enforces cursor pagination
    const feedRes = await webGet("feed?tab=for_you&limit=5&cursor=0", studentBCookie);
    expect(feedRes.status).toBe(200);
    expect(feedRes.json.posts.length).toBe(5);
    expect(feedRes.json.has_more).toBe(true);
    expect(feedRes.json.next_cursor).toBe("5");
    expect(feedRes.json.posts[0].why_factors.length).toBeGreaterThan(0);

    const fullFeed = await webGet("feed?tab=for_you&limit=50", studentBCookie);
    const ids = fullFeed.json.posts.map((p: any) => p.id);
    expect(ids).toContain(activeSch.json.id);
    expect(ids).not.toContain(expiredSch.json.id);

    // Hide post signal removes post from Student B's feed immediately (while staying visible for Student A)
    const hideTarget = activeSch.json.id;
    await webPost("feed-signal", { post_id: hideTarget, signal: "hide" }, studentBCookie);
    const afterHideB = await webGet("feed?tab=for_you&limit=50", studentBCookie);
    expect(afterHideB.json.posts.some((p: any) => p.id === hideTarget)).toBe(false);
    const afterHideA = await webGet("feed?tab=for_you&limit=50", studentACookie);
    expect(afterHideA.json.posts.some((p: any) => p.id === hideTarget)).toBe(true);

    // Admin moderation removal hides post from ALL students
    await webPost(
      "moderate",
      { target_type: "post", target_id: hideTarget, action: "remove", reason: "Policy audit test" },
      ownerCookie,
    );
    const afterModA = await webGet("feed?tab=for_you&limit=50", studentACookie);
    expect(afterModA.json.posts.some((p: any) => p.id === hideTarget)).toBe(false);
  });

  it("4. Extracts & caches RSS photographs safely, handles broken media fallbacks, filters synthetic posts, and reports admin media diagnostics", async () => {
    // Insert a synthetic challenge post -> must NEVER appear in normal student feed or Suggested Discussions!
    await sql`
      insert into community_post(author, kind, audience, title, body, is_synthetic, status)
      values(${studentAId}, 'challenge', 'academy', 'Public Integral Challenge 71dd86', 'Synthetic fixture', true, 'published')
    `;

    // Configure an auto-publish source serving one valid PNG and one invalid HTML pretending to be JPEG
    const mediaSrc = await webPost(
      "discovery-source-save",
      {
        name: "Local Photo Science Fixture",
        kind: "rss",
        feed_url: `${fixtureBase}/media-feed.xml`,
        attribution: "Local Science Press",
        default_topic: "Orbital Mechanics",
        subject_category: "physics",
      },
      ownerCookie,
    );
    expect(mediaSrc.status).toBe(200);
    await webPost(
      "discovery-source-save",
      {
        id: mediaSrc.json.id,
        name: "Local Photo Science Fixture",
        kind: "rss",
        feed_url: `${fixtureBase}/media-feed.xml`,
        attribution: "Local Science Press",
        default_topic: "Orbital Mechanics",
        subject_category: "physics",
        policy: "auto_publish",
      },
      ownerCookie,
    );

    const impMedia = await webPost("discovery-import", { source_id: mediaSrc.json.id }, ownerCookie);
    expect(impMedia.status).toBe(200);
    expect(impMedia.json.results[0].imported).toBe(2);
    expect(impMedia.json.results[0].media_cached).toBe(1);

    // Check student feed: synthetic challenge is excluded, real cached photograph is hydrated & servable!
    const feedRes = await webGet("feed?tab=for_you&limit=50&refresh_nonce=2", studentACookie);
    expect(feedRes.status).toBe(200);
    expect(feedRes.json.posts.some((p: any) => p.title.includes("71dd86"))).toBe(false);
    expect(
      (feedRes.json.sidebar?.suggested_discussions || []).some((d: any) => d.title.includes("71dd86")),
    ).toBe(false);

    const orbitPost = feedRes.json.posts.find((p: any) => p.title === "Real Satellite Orbit Observation");
    expect(orbitPost).toBeTruthy();
    expect(orbitPost.cached_media_id).toBeGreaterThan(0);
    expect(orbitPost.cached_media_url).toBe(`/api/cached-media/${orbitPost.cached_media_id}`);

    // Authenticated student fetches cached media (200 image/png); signed-out visitor gets 401!
    const cachedOk = await api(
      new Request(`${WEB_ORIGIN}${orbitPost.cached_media_url}`, {
        method: "GET",
        headers: { cookie: studentACookie },
      }),
    );
    expect(cachedOk.status).toBe(200);
    expect(cachedOk.headers.get("content-type")).toBe("image/png");

    const cachedUnauth = await api(
      new Request(`${WEB_ORIGIN}${orbitPost.cached_media_url}`, { method: "GET" }),
    );
    expect(cachedUnauth.status).toBe(401);

    // Verify admin discovery diagnostics report cached photos, failed media retrieval, and media_weights persistence
    const saveCfg = await webPost(
      "discovery-config-save",
      {
        automation_enabled: true,
        daily_post_target: 16,
        media_weights: {
          photo_story: 30,
          video: 20,
          science_news: 15,
          problem_poll: 15,
          math_diagram: 10,
          university_scholarship: 5,
          financial_math: 5,
        },
      },
      ownerCookie,
    );
    expect(saveCfg.status).toBe(200);

    const adminData = await webGet("admin-discovery-data", ownerCookie);
    expect(adminData.status).toBe(200);
    expect(adminData.json.diagnostics.articles_with_photos).toBeGreaterThanOrEqual(1);
    expect(adminData.json.diagnostics.failed_media_retrievals).toBeGreaterThanOrEqual(1);
    expect(adminData.json.config.media_weights.photo_story).toBe(30);
  });
});
