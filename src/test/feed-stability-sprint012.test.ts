// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";
// @ts-expect-error JS catalog module
import { SCIENTIFIC_ARTICLES_CATALOG } from "../../server/scientific-articles-catalog.mjs";
// @ts-expect-error JS discovery module
import { parseFeedDocument, runDiscoverySchedulerTick } from "../../server/discovery.mjs";
// @ts-expect-error JS community module
import { clearFeedSessionCache } from "../../server/community.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_sprint012_stability";

const WEB_ORIGIN = "http://127.0.0.1:5192";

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

describe("Sprint 01.2 — Feed Pagination Stability, 520-Post Stress, Scientific Articles & Discovery", () => {
  let ownerCookie = "";
  let studentACookie = "";
  let studentBCookie = "";
  let ownerId = 0;
  let studentAId = 0;
  let studentBId = 0;
  let privateBatchId = 0;

  beforeAll(async () => {
    await migrate("integral_test_sprint012_stability");
    sql = database("integral_test_sprint012_stability");
    await sql.unsafe(`
      TRUNCATE account, batch, paper_batch, email_job, attempt, math_discovery_source, discovery_import_log, evergreen_library_usage
      RESTART IDENTITY CASCADE
    `);

    const apiMod = await import("../../server/api.mjs");
    api = apiMod.api;
    closeDb = apiMod.closeDb;

    const ownerSecret = newSecret();
    const ownerHash = await passwordHash("OwnerSprint012!Strong");
    const stuHash = await passwordHash("StudentSprint012!Pass");

    const inserted = await sql`
      insert into account(role, login, name, username, batch_label, email, password, secret, verified)
      values
        ('owner', 'IA-OWN012', 'Academy Owner', 'owner_s12', '2027 A/L', 'owner012@example.test', ${ownerHash}, ${ownerSecret}, true),
        ('student', 'IA-STU012A', 'Student Alpha', 'stua_s12', '2027 A/L', 'stua012@example.test', ${stuHash}, null, true),
        ('student', 'IA-STU012B', 'Student Beta', 'stub_s12', '2028 A/L', 'stub012@example.test', ${stuHash}, null, true)
      returning id, login
    `;
    ownerId = Number(inserted.find((r) => r["login"] === "IA-OWN012")!["id"]);
    studentAId = Number(inserted.find((r) => r["login"] === "IA-STU012A")!["id"]);
    studentBId = Number(inserted.find((r) => r["login"] === "IA-STU012B")!["id"]);

    const ownerPend = await webPost("login", { login: "IA-OWN012", password: "OwnerSprint012!Strong" });
    const ownerMfa = await webPost(
      "mfa",
      { code: authenticator(ownerSecret, "IA-OWN012").generate() },
      cookieFrom(ownerPend.res),
    );
    expect(ownerMfa.status).toBe(200);
    ownerCookie = cookieFrom(ownerMfa.res);

    const pbRes = await webPost(
      "paper-batch",
      { exam_year: 2027, class_name: "2027 A/L Theory", title: "2027 A/L Private Stress Batch" },
      ownerCookie,
    );
    expect(pbRes.status).toBe(200);
    privateBatchId = Number(pbRes.json.id);

    await sql`
      insert into paper_batch_access(student, paper_batch, status)
      values(${studentAId}, ${privateBatchId}, 'approved')
    `;

    const loginA = await webPost("login", { login: "IA-STU012A", password: "StudentSprint012!Pass" });
    expect(loginA.status).toBe(200);
    studentACookie = cookieFrom(loginA.res);

    const loginB = await webPost("login", { login: "IA-STU012B", password: "StudentSprint012!Pass" });
    expect(loginB.status).toBe(200);
    studentBCookie = cookieFrom(loginB.res);
  }, 45_000);

  afterAll(async () => {
    clearFeedSessionCache();
    if (closeDb) await closeDb();
    await sql.end();
  });

  it("1. Verifies Sprint 01.2 Scientific Articles Catalog (42+ verified articles, all 7 Millennium Problems, AI, Evaluation, Nobel)", () => {
    expect(SCIENTIFIC_ARTICLES_CATALOG.length).toBeGreaterThanOrEqual(40);
    const codes = new Set(SCIENTIFIC_ARTICLES_CATALOG.map((a: { code: string }) => a.code));
    expect(codes.size).toBe(SCIENTIFIC_ARTICLES_CATALOG.length);

    const millennium = SCIENTIFIC_ARTICLES_CATALOG.filter(
      (a: { metadata?: { series?: string } }) => a.metadata?.series === "Millennium Prize Problems",
    );
    expect(millennium.length).toBe(7);

    // Exactly 1 solved Millennium Problem (Poincaré Conjecture / Grigori Perelman) and 6 unsolved!
    const solved = millennium.filter((a: { metadata?: { official_status?: string } }) =>
      String(a.metadata?.official_status || "").includes("Solved"),
    );
    expect(solved.length).toBe(1);
    expect(solved[0].title).toMatch(/Poincaré/i);
    expect(solved[0].body).toMatch(/Grigori Perelman/i);

    const aiMath = SCIENTIFIC_ARTICLES_CATALOG.filter(
      (a: { metadata?: { series?: string } }) => a.metadata?.series === "AI & Mathematics",
    );
    expect(aiMath.length).toBeGreaterThanOrEqual(8);

    const aiEval = SCIENTIFIC_ARTICLES_CATALOG.filter(
      (a: { metadata?: { series?: string } }) => a.metadata?.series === "AI Evaluation & Benchmarks",
    );
    expect(aiEval.length).toBeGreaterThanOrEqual(5);

    const nobelAndAwards = SCIENTIFIC_ARTICLES_CATALOG.filter(
      (a: { metadata?: { series?: string } }) =>
        a.metadata?.series === "Nobel Prize Discoveries" || a.metadata?.series === "Mathematics Awards",
    );
    expect(nobelAndAwards.length).toBeGreaterThanOrEqual(5);
    const mathAwards = nobelAndAwards.find((a: { code: string }) => a.code === "nobel-05-fields-abel-math-awards");
    expect(mathAwards.body).toMatch(/Fields Medal/i);
    expect(mathAwards.body).toMatch(/Abel Prize/i);
    expect(mathAwards.body).toMatch(/never be mislabelled as Nobel Prizes/i);

    // Every single article has rich multi-sentence scientific explanation + Sinhala summary + discussion prompt
    for (const art of SCIENTIFIC_ARTICLES_CATALOG) {
      expect(art.body.split(/\s+/).length).toBeGreaterThanOrEqual(75);
      expect(art.summary_si.length).toBeGreaterThan(25);
      expect(art.discussion_prompt.length).toBeGreaterThan(20);
    }
  });

  it("2. Handles empty feed, single-post feed, invalid/negative/out-of-bounds cursors safely without looping", async () => {
    // Empty feed (saved tab with 0 bookmarks)
    const emptyRes = await webGet("feed?tab=saved&limit=15&cursor=0", studentACookie);
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.json.posts).toEqual([]);
    expect(emptyRes.json.has_more).toBe(false);
    expect(emptyRes.json.next_cursor).toBeNull();

    // Create exactly 1 public/academy post
    const [single] = await sql`
      insert into community_post(author, kind, audience, topic, title, body, subject_category, media_format, status)
      values(${ownerId}, 'article', 'academy', 'UniqueSingleTopic', 'Single Post Test', 'Detailed calculus derivation for single-post feed stability verification.', 'pure_maths', 'math_diagram', 'published')
      returning id
    `;

    const oneRes = await webGet("feed?tab=for_you&topic=UniqueSingleTopic&limit=15&cursor=0", studentACookie);
    expect(oneRes.status).toBe(200);
    expect(oneRes.json.posts.length).toBe(1);
    expect(oneRes.json.posts[0].id).toBe(Number(single!["id"]));
    expect(oneRes.json.has_more).toBe(false);
    expect(oneRes.json.next_cursor).toBeNull();

    // Malformed, negative, and out-of-bounds cursors must return safe empty exhausted page (NEVER loop to 0 or 500!)
    for (const badCursor of ["-5", "abc", "1e9", "99999"]) {
      const badRes = await webGet(
        `feed?tab=for_you&limit=15&cursor=${encodeURIComponent(badCursor)}&session_id=${oneRes.json.session_id}`,
        studentACookie,
      );
      expect(badRes.status).toBe(200);
      expect(badRes.json.posts).toEqual([]);
      expect(badRes.json.has_more).toBe(false);
      expect(badRes.json.next_cursor).toBeNull();
    }
  });

  it("3. Large dataset stress test (520 posts): deterministic session pagination, zero duplicates, mid-session viewed signals don't reshuffle, and cross-batch isolation holds", async () => {
    // Seed 520 posts restricted to Student A's private batch (so Student B MUST see 0 of them!)
    const rowsToInsert = Array.from({ length: 520 }, (_, i) => ({
      author: ownerId,
      kind: "article",
      audience: "batch",
      paper_batch: privateBatchId,
      topic: i % 3 === 0 ? "Integration" : i % 3 === 1 ? "Mechanics" : "AI & Maths",
      title: `Stress Pagination Post #${String(i + 1).padStart(3, "0")}`,
      body: `Detailed mathematical derivation number ${i + 1} proving deterministic cursor stability across 520 items.`,
      subject_category: i % 2 === 0 ? "pure_maths" : "ai_cs",
      media_format: i % 4 === 0 ? "photo_story" : "math_diagram",
      status: "published",
    }));

    // Bulk insert in chunks
    for (let offset = 0; offset < rowsToInsert.length; offset += 100) {
      const chunk = rowsToInsert.slice(offset, offset + 100);
      await sql`
        insert into community_post ${sql(
          chunk,
          "author",
          "kind",
          "audience",
          "paper_batch",
          "topic",
          "title",
          "body",
          "subject_category",
          "media_format",
          "status",
        )}
      `;
    }

    // Student B (not in privateBatchId) MUST NOT receive any of the 520 batch-restricted posts!
    const studentBFeed = await webGet("feed?tab=latest&limit=40&cursor=0", studentBCookie);
    expect(studentBFeed.status).toBe(200);
    const leaked = (studentBFeed.json.posts || []).filter((p: { title: string }) =>
      p.title.startsWith("Stress Pagination Post"),
    );
    expect(leaked.length).toBe(0);

    // Student A paginates all the way through ALL 521 posts (520 batch + 1 academy) in pages of 15!
    const collectedIds: number[] = [];
    let cursor: string | null = "0";
    let sessionId = "";
    let snapshotAt = "";
    let pages = 0;

    while (cursor !== null) {
      const qs =
        pages === 0
          ? `feed?tab=for_you&sort=recommended&limit=15&cursor=0`
          : `feed?tab=for_you&sort=recommended&limit=15&cursor=${cursor}&session_id=${encodeURIComponent(sessionId)}&snapshot_at=${encodeURIComponent(snapshotAt)}`;
      const res = await webGet(qs, studentACookie);
      expect(res.status).toBe(200);
      if (pages === 0) {
        sessionId = res.json.session_id;
        snapshotAt = res.json.snapshot_at;
        expect(sessionId.length).toBeGreaterThan(6);
        expect(res.json.total_available).toBe(521);

        // Simulate scrolling & marking ALL 15 page-0 posts as "viewed" mid-session
        // PLUS inserting a brand-new post mid-session!
        for (const p of res.json.posts) {
          await webPost("feed-signal", { post_id: p.id, signal: "viewed" }, studentACookie);
        }
        await sql`
          insert into community_post(author, kind, audience, topic, title, body, subject_category, status, created)
          values(${ownerId}, 'article', 'academy', 'LiveMidSession', 'Brand New Mid-Session Post', 'Should NOT shift active pagination offsets!', 'pure_maths', 'published', now() + interval '5 seconds')
        `;
      }

      for (const p of res.json.posts) {
        collectedIds.push(p.id);
      }

      pages += 1;
      if (res.json.has_more) {
        expect(res.json.next_cursor).toBeTruthy();
        expect(res.json.next_cursor).not.toBe(cursor);
        cursor = res.json.next_cursor;
      } else {
        expect(res.json.next_cursor).toBeNull();
        cursor = null;
      }
      // Guard against infinite loops
      expect(pages).toBeLessThanOrEqual(40);
    }

    // Verify ALL 521 posts were traversed with ZERO duplicates and ZERO mid-session reshuffling!
    expect(collectedIds.length).toBe(521);
    expect(new Set(collectedIds).size).toBe(521);
    expect(pages).toBe(35); // ceil(521 / 15) = 35 pages

    // Verify server restart fallback (clearing session cache mid-session still preserves exact order via snapshot_at!)
    clearFeedSessionCache();
    const fallbackPage = await webGet(
      `feed?tab=for_you&sort=recommended&limit=15&cursor=15&session_id=${encodeURIComponent(sessionId)}&snapshot_at=${encodeURIComponent(snapshotAt)}`,
      studentACookie,
    );
    expect(fallbackPage.status).toBe(200);
    expect(fallbackPage.json.posts.map((p: { id: number }) => p.id)).toEqual(collectedIds.slice(15, 30));
  }, 45_000);

  it("4. Parses Nobel Prize Official API v2.1, flags arXiv preprints, and deduplicates cross-publisher headlines", async () => {
    const nobelPayload = JSON.stringify({
      nobelPrizes: [
        {
          awardYear: "2024",
          category: { en: "Physics" },
          laureates: [
            {
              knownName: { en: "John J. Hopfield" },
              motivation: { en: "for foundational discoveries and inventions that enable machine learning with artificial neural networks" },
            },
            {
              knownName: { en: "Geoffrey E. Hinton" },
              motivation: { en: "for foundational discoveries and inventions that enable machine learning with artificial neural networks" },
            },
          ],
        },
        {
          awardYear: "2024",
          category: { en: "Literature" },
          laureates: [{ knownName: { en: "Han Kang" }, motivation: { en: "for intense poetic prose" } }],
        },
      ],
    });
    const parsedNobel = parseFeedDocument("json_api", nobelPayload) as Array<{
      title: string;
      metadata?: { official_status?: string };
    }>;
    expect(parsedNobel.length).toBe(1); // STEM/Economics filter keeps Physics, excludes Literature
    expect(parsedNobel[0]?.title).toContain("2024 Nobel Prize in Physics");
    expect(parsedNobel[0]?.metadata?.official_status).toBe("Nobel Prize · Physics 2024");

    // Spin up a local test RSS server returning a preprint feed & two feeds with the exact same discovery headline
    const rssA = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Source A</title>
      <item>
        <title>Breakthrough Quantum Error Correction Threshold Verified in Superconducting Qubits</title>
        <link>http://127.0.0.1/news/quantum-error-threshold-a</link>
        <guid>qec-a-1</guid>
        <description>Researchers demonstrated below-threshold quantum error correction across surface-code lattices.</description>
      </item>
    </channel></rss>`;

    const rssB = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Source B</title>
      <item>
        <title>Breakthrough Quantum Error Correction Threshold Verified in Superconducting Qubits</title>
        <link>http://127.0.0.1/news/quantum-error-threshold-b</link>
        <guid>qec-b-1</guid>
        <description>Duplicate coverage of the exact same breakthrough from a second outlet.</description>
      </item>
    </channel></rss>`;

    const server = createServer((req, res) => {
      res.writeHead(200, { "content-type": "application/rss+xml" });
      res.end(req.url?.includes("/feed-b") ? rssB : rssA);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const { port } = server.address() as AddressInfo;

    try {
      const srcA = await webPost(
        "discovery-source-save",
        {
          name: "Test Science Feed A",
          kind: "rss",
          feed_url: `http://127.0.0.1:${port}/feed-a`,
          attribution: "Test Source A",
          default_topic: "Quantum Computing",
          subject_category: "physics",
          policy: "auto_publish",
        },
        ownerCookie,
      );
      expect(srcA.status).toBe(200);

      const srcB = await webPost(
        "discovery-source-save",
        {
          name: "Test Science Feed B",
          kind: "rss",
          feed_url: `http://127.0.0.1:${port}/feed-b`,
          attribution: "Test Source B",
          default_topic: "Quantum Computing",
          subject_category: "physics",
          policy: "auto_publish",
        },
        ownerCookie,
      );
      expect(srcB.status).toBe(200);

      // Explicitly promote both verified test sources to auto_publish (new sources default safely to teacher_approval!)
      await sql`update math_discovery_source set policy = 'auto_publish' where name in ('Test Science Feed A', 'Test Science Feed B')`;

      // Run scheduler tick -> Source A publishes once; Source B skips as cross-publisher duplicate!
      const tickRes = await runDiscoverySchedulerTick(sql, { force: true, fallbackBatchSize: 1 });
      expect(tickRes.ok).toBe(true);

      const qecPosts = await sql`
        select id, title, body, discussion_prompt
        from community_post
        where title ilike '%Breakthrough Quantum Error Correction Threshold%'
      `;
      expect(qecPosts.length).toBe(1);
      // Verify scientific caption enrichment added context paragraph & discussion prompt
      expect(String(qecPosts[0]?.["body"] || "").split(/\n{2,}/).length).toBeGreaterThanOrEqual(2);
      expect(String(qecPosts[0]?.["discussion_prompt"] || "").length).toBeGreaterThan(15);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 30_000);
});
