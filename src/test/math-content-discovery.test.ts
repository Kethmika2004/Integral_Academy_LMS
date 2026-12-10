// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";
import { startDiscoveryRefreshWorker, stopDiscoveryRefreshWorker } from "../../server/discovery.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_discovery";

const WEB_ORIGIN = "http://127.0.0.1:5180";
const LAN_ORIGIN = "http://192.168.32.31:5180";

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

async function mobilePost(action: string, body: unknown, token = "") {
  const res = await api(
    new Request(`${LAN_ORIGIN}/api/${action}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-ia-client": "mobile",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, json: await res.json().catch(() => ({})), res };
}

async function mobileGet(action: string, token = "") {
  const res = await api(
    new Request(`${LAN_ORIGIN}/api/${action}`, {
      method: "GET",
      headers: {
        "x-ia-client": "mobile",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
    }),
  );
  return { status: res.status, json: await res.json().catch(() => ({})), res };
}

describe("External Mathematics Content Discovery — approved sources, safe fetching, deduplication, teacher review, accurate feed labels, and withdrawal", () => {
  let ownerCookie = "";
  let tokenA = "";
  let tokenB = "";
  let batchA = 0;
  let batchB = 0;
  let fixtureServer: ReturnType<typeof createServer>;
  let fixtureBase = "";
  let includeSecondRssItem = true;
  let atomStage: 1 | 2 | 3 = 1;
  let atomRequestCount = 0;

  beforeAll(async () => {
    await migrate("integral_test_discovery");
    sql = database("integral_test_discovery");
    await sql.unsafe(`
      TRUNCATE account, batch, paper_batch, email_job, attempt, math_discovery_source RESTART IDENTITY CASCADE
    `);

    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;

    const ownerSecret = newSecret();
    const passHash = await passwordHash("DiscoveryPass2026!");
    await sql`
      insert into account(role, login, name, email, password, secret, verified)
      values
        ('owner', 'OWNER', 'Chief Lecturer', 'owner-disc@local.test', ${passHash}, ${ownerSecret}, true),
        ('student', 'IA-DISC-A', 'Tharushi Batch A', 'disc-a@local.test', ${passHash}, null, true),
        ('student', 'IA-DISC-B', 'Kasun Batch B', 'disc-b@local.test', ${passHash}, null, true)
    `;

    const ownerPend = await webPost("login", { login: "OWNER", password: "DiscoveryPass2026!" });
    const ownerMfa = await webPost(
      "mfa",
      { code: authenticator(ownerSecret, "OWNER").generate() },
      cookieFrom(ownerPend.res),
    );
    expect(ownerMfa.status).toBe(200);
    ownerCookie = cookieFrom(ownerMfa.res);

    tokenA = String((await mobilePost("login", { login: "IA-DISC-A", password: "DiscoveryPass2026!" })).json.token);
    tokenB = String((await mobilePost("login", { login: "IA-DISC-B", password: "DiscoveryPass2026!" })).json.token);

    batchA = Number(
      (await webPost("paper-batch", { exam_year: 2026, class_name: "Batch A Discovery" }, ownerCookie)).json.id,
    );
    batchB = Number(
      (await webPost("paper-batch", { exam_year: 2026, class_name: "Batch B Discovery" }, ownerCookie)).json.id,
    );

    const [ownerRow] = await sql`select id from account where login = 'OWNER'`;
    const [stA] = await sql`select id from account where login = 'IA-DISC-A'`;
    const [stB] = await sql`select id from account where login = 'IA-DISC-B'`;
    await sql`
      insert into paper_batch_access(student, paper_batch, status, reviewer, reviewed)
      values
        (${stA?.["id"]}, ${batchA}, 'approved', ${ownerRow?.["id"]}, now()),
        (${stB?.["id"]}, ${batchB}, 'approved', ${ownerRow?.["id"]}, now())
    `;

    // Start local HTTP feed fixture server (RSS, malformed XML, 503 unavailable, disallowed cross-host redirect, and JSON API)
    fixtureServer = createServer((req, res) => {
      const path = req.url || "/";
      if (path === "/rss.xml") {
        res.writeHead(200, { "content-type": "application/rss+xml; charset=utf-8" });
        const secondItem = includeSecondRssItem
          ? `<item>
              <guid>mit-vec-2</guid>
              <title>Vector Projection Drill</title>
              <link>https://ocw.mit.edu/math/vector-projection</link>
              <description>Orthogonal projection notes without a pubDate.</description>
            </item>`
          : "";
        res.end(`<?xml version="1.0" encoding="UTF-8"?>
          <rss version="2.0">
            <channel>
              <title>MIT OCW Mathematics</title>
              <item>
                <guid>mit-int-1</guid>
                <title>Solving Definite Integrals with Symmetry</title>
                <link>https://ocw.mit.edu/math/definite-integrals-symmetry?utm_source=rss#top</link>
                <author>Prof. Gilbert Strang</author>
                <pubDate>Tue, 08 Dec 2026 08:00:00 GMT</pubDate>
                <description>Using odd/even symmetry to evaluate definite integrals cleanly.</description>
              </item>
              <item>
                <guid>mit-int-1-dup</guid>
                <title>Solving Definite Integrals with Symmetry (Duplicate Link)</title>
                <link>https://ocw.mit.edu/math/definite-integrals-symmetry</link>
                <author>Prof. Gilbert Strang</author>
                <pubDate>Tue, 08 Dec 2026 08:00:00 GMT</pubDate>
                <description>Same canonical URL should deduplicate.</description>
              </item>
              ${secondItem}
            </channel>
          </rss>`);
        return;
      }

      if (path === "/broken.xml") {
        res.writeHead(200, { "content-type": "application/xml" });
        res.end("NOT VALID XML AT ALL {{{");
        return;
      }

      if (path === "/unavailable") {
        res.writeHead(503);
        res.end("Service Unavailable");
        return;
      }

      if (path === "/evil-redirect") {
        res.writeHead(302, { location: "https://evil.example.test/ssrf.xml" });
        res.end();
        return;
      }

      if (path === "/api-feed.json") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            items: [
              {
                id: "quanta-1",
                url: "https://quantamagazine.org/euler-identity-explained",
                title: "Euler Identity Visual Guide",
                author: "Quanta Staff",
                summary: "Visual intuition for complex exponentials.",
                published_at: "2026-12-09T10:00:00Z",
                rank_label: "Most read #1",
                rank_window: "7-day window",
              },
              {
                id: "quanta-2",
                url: "https://quantamagazine.org/undocumented-rank-example",
                title: "Taylor Series Intuition",
                author: "Quanta Staff",
                summary: "Approximating transcendental functions.",
                // Missing rank_window -> MUST NOT emit external popularity badge!
                rank_label: "Popular",
              },
            ],
          }),
        );
        return;
      }

      if (path === "/atom.xml") {
        atomRequestCount += 1;
        if (atomStage === 3) {
          res.writeHead(503, { "content-type": "text/plain" });
          res.end("Upstream Atom feed temporarily unavailable");
          return;
        }
        res.writeHead(200, { "content-type": "application/atom+xml; charset=utf-8" });
        if (atomStage === 1) {
          res.end(`<?xml version="1.0" encoding="utf-8"?>
            <feed xmlns="http://www.w3.org/2005/Atom">
              <title>NRICH Combined Maths Problems</title>
              <id>urn:nrich:maths:feed</id>
              <updated>2026-12-09T09:00:00Z</updated>
              <entry>
                <id>atom-prob-0</id>
                <title>Problem 0: Equilibrium of a Ladder on Rough Ground</title>
                <link rel="alternate" href="https://nrich.maths.org/problems/ladder-equilibrium" />
                <author><name>NRICH Cambridge</name></author>
                <published>2026-12-07T08:00:00Z</published>
                <summary>Friction and moments problem for A/L Applied Mathematics.</summary>
              </entry>
              <entry>
                <id>atom-prob-a</id>
                <title>Problem A: Projectile Range on an Inclined Plane</title>
                <link rel="alternate" href="https://nrich.maths.org/problems/inclined-projectile?utm_medium=atom#part1" />
                <author><name>NRICH Cambridge</name></author>
                <published>2026-12-08T10:30:00Z</published>
                <summary>Finding the launch angle that maximizes range up an inclined plane.</summary>
              </entry>
            </feed>`);
          return;
        }
        // Stage 2: Rolling Atom feed — Problem A has rolled off; Problem B has arrived!
        res.end(`<?xml version="1.0" encoding="utf-8"?>
          <feed xmlns="http://www.w3.org/2005/Atom">
            <title>NRICH Combined Maths Problems</title>
            <id>urn:nrich:maths:feed</id>
            <updated>2026-12-10T09:00:00Z</updated>
            <entry>
              <id>atom-prob-0</id>
              <title>Problem 0: Equilibrium of a Ladder on Rough Ground</title>
              <link rel="alternate" href="https://nrich.maths.org/problems/ladder-equilibrium" />
              <author><name>NRICH Cambridge</name></author>
              <published>2026-12-07T08:00:00Z</published>
              <summary>Friction and moments problem for A/L Applied Mathematics.</summary>
            </entry>
            <entry>
              <id>atom-prob-b</id>
              <title>Problem B: Substitution Trick for Rational Trigonometric Integrals</title>
              <link rel="alternate" href="https://nrich.maths.org/problems/weierstrass-substitution?ref=feed" />
              <author><name>Dr. Emily Carter</name></author>
              <published>2026-12-10T07:15:00Z</published>
              <summary>Using t = tan(x/2) cleanly on A/L Pure Mathematics integration questions.</summary>
            </entry>
          </feed>`);
        return;
      }

      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => fixtureServer.listen(0, "127.0.0.1", () => resolve()));
    const { port } = fixtureServer.address() as AddressInfo;
    fixtureBase = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    stopDiscoveryRefreshWorker();
    await new Promise<void>((resolve) => fixtureServer.close(() => resolve()));
    if (closeDb) await closeDb();
    if (sql) await sql.end();
  });

  it("1. Imports RSS twice with deduplication, isolates broken/redirect sources, approves with Sinhala note, verifies accurate badges & audience, and withdraws cleanly", async () => {
    // Reject private LAN / cloud metadata SSRF destinations when saving a source
    expect(
      (
        await webPost(
          "discovery-source-save",
          {
            name: "Metadata SSRF",
            kind: "rss",
            feed_url: "https://169.254.169.254/latest/meta-data",
            attribution: "Blocked",
          },
          ownerCookie,
        )
      ).status,
    ).toBe(400);

    // Configure 1 healthy RSS source + 1 malformed source + 1 unavailable (503) + 1 cross-host redirect source
    const srcHealthy = await webPost(
      "discovery-source-save",
      {
        name: "MIT OCW Maths",
        kind: "rss",
        feed_url: `${fixtureBase}/rss.xml`,
        attribution: "MIT OpenCourseWare",
        default_topic: "Integration",
        default_language: "en",
      },
      ownerCookie,
    );
    const srcBroken = await webPost(
      "discovery-source-save",
      {
        name: "Broken Feed",
        kind: "rss",
        feed_url: `${fixtureBase}/broken.xml`,
        attribution: "Broken Org",
      },
      ownerCookie,
    );
    const srcDown = await webPost(
      "discovery-source-save",
      {
        name: "Down Source",
        kind: "rss",
        feed_url: `${fixtureBase}/unavailable`,
        attribution: "Down Org",
      },
      ownerCookie,
    );
    const srcRedirect = await webPost(
      "discovery-source-save",
      {
        name: "Disallowed Redirect Source",
        kind: "rss",
        feed_url: `${fixtureBase}/evil-redirect`,
        attribution: "Redirect Org",
      },
      ownerCookie,
    );
    expect(srcHealthy.status).toBe(200);
    expect(srcBroken.status).toBe(200);
    expect(srcDown.status).toBe(200);
    expect(srcRedirect.status).toBe(200);

    // Students cannot read review queue, add sources, import, or review (403)
    expect((await mobileGet("admin-discovery-data", tokenA)).status).toBe(403);
    expect((await mobilePost("discovery-import", {}, tokenA)).status).toBe(403);

    // Import #1 across ALL active sources: broken/down/redirect sources fail cleanly WITHOUT interrupting MIT OCW Maths!
    const imp1 = await webPost("discovery-import", {}, ownerCookie);
    expect(imp1.status).toBe(200);
    const res1 = imp1.json.results as {
      name: string;
      status: string;
      imported: number;
      duplicates: number;
      error: string;
    }[];
    const mit1 = res1.find((r) => r.name === "MIT OCW Maths");
    expect(mit1).toMatchObject({ status: "ok", imported: 2, duplicates: 1 }); // 2 unique items + 1 in-feed duplicate!
    expect(res1.find((r) => r.name === "Broken Feed")).toMatchObject({ status: "error", error: "malformed_xml_feed" });
    expect(res1.find((r) => r.name === "Down Source")).toMatchObject({ status: "error", error: "http_503" });
    expect(res1.find((r) => r.name === "Disallowed Redirect Source")).toMatchObject({
      status: "error",
      error: "redirect_disallowed_host",
    });

    // Import #2 of the SAME feed -> 0 new items, all 3 deduplicated cleanly!
    const imp2 = await webPost("discovery-import", { source_id: srcHealthy.json.id }, ownerCookie);
    expect(imp2.status).toBe(200);
    expect(imp2.json.results[0]).toMatchObject({ status: "ok", imported: 0, duplicates: 3 });

    // Inspect private review queue: verify canonical URL (utm_source & hash stripped), author, pubDate, and missing-date item
    const queue = await webGet("admin-discovery-data", ownerCookie);
    expect(queue.status).toBe(200);
    const symItem = queue.json.items.find((i: { source_item_id: string }) => i.source_item_id === "mit-int-1");
    const noDateItem = queue.json.items.find((i: { source_item_id: string }) => i.source_item_id === "mit-vec-2");
    expect(symItem).toBeTruthy();
    expect(symItem.canonical_url).toBe("https://ocw.mit.edu/math/definite-integrals-symmetry");
    expect(symItem.author).toBe("Prof. Gilbert Strang");
    expect(symItem.published_at).toBeTruthy();
    expect(symItem.imported_at).toBeTruthy();
    expect(noDateItem.published_at).toBeNull();
    expect(noDateItem.imported_at).toBeTruthy();

    // Unpublished pending items MUST stay completely invisible to students!
    const feedBefore = await mobileGet("feed?sort=recommended", tokenA);
    expect(feedBefore.status).toBe(200);
    expect(feedBefore.json.posts.some((p: { title: string }) => p.title.includes("Definite Integrals"))).toBe(false);

    // Teacher approves the new item with a Sinhala teaching note for Batch A
    const sinhalaNote = "මෙම සමමිතික අනුකලන ක්‍රමය 2026 කණ්ඩායම් ප්‍රශ්න පත්‍රයට ඉතා ප්‍රයෝජනවත්.";
    const approveRes = await webPost(
      "discovery-review",
      {
        id: symItem.id,
        decision: "approve",
        teaching_note: sinhalaNote,
        topic: "Integration",
        language: "both",
        audience: "batch",
        paper_batch: batchA,
      },
      ownerCookie,
    );
    expect(approveRes.status).toBe(200);
    const approvedPostId = Number(approveRes.json.post_id);

    // Student cannot approve or withdraw (403)
    expect(
      (await mobilePost("discovery-review", { id: noDateItem.id, decision: "approve" }, tokenA)).status,
    ).toBe(403);

    // Batch A student sees the approved item EXACTLY ONCE with Sinhala note, source credit, and accurate "New from [source]" label
    const feedA = await mobileGet("feed?sort=recommended", tokenA);
    const matchesA = feedA.json.posts.filter((p: { id: number }) => p.id === approvedPostId);
    expect(matchesA.length).toBe(1);
    expect(matchesA[0].body).toBe(sinhalaNote);
    expect(matchesA[0].external_url).toBe("https://ocw.mit.edu/math/definite-integrals-symmetry");
    expect(matchesA[0].external_creator).toContain("Prof. Gilbert Strang");
    expect(matchesA[0].external_creator).toContain("MIT OpenCourseWare");
    expect(matchesA[0].source_badge).toBe("New from MIT OCW Maths");
    expect(matchesA[0].external_popularity_badge).toBe("");
    expect(matchesA[0].trending_in_batch).toBe(false);

    // Batch B student CANNOT see Batch A's approved item (audience rules preserved!)
    const feedB = await mobileGet("feed?sort=recommended", tokenB);
    expect(feedB.json.posts.some((p: { id: number }) => p.id === approvedPostId)).toBe(false);

    // Rolling-feed retention: remove `mit-vec-2` from RSS and re-import -> pending item STAYS `pending` (reviewable!) with `missing_upstream = true`!
    includeSecondRssItem = false;
    const imp3 = await webPost("discovery-import", { source_id: srcHealthy.json.id }, ownerCookie);
    expect(imp3.json.results[0]).toMatchObject({ status: "ok", missing_upstream: 1 });
    const queueAfterRemove = await webGet("admin-discovery-data", ownerCookie);
    const vanishedVec = queueAfterRemove.json.items.find(
      (i: { source_item_id: string }) => i.source_item_id === "mit-vec-2",
    );
    expect(vanishedVec.status).toBe("pending");
    expect(vanishedVec.missing_upstream).toBe(true);

    // Teacher withdraws the approved item -> immediately disappears from Batch A student's feed!
    const withdrawRes = await webPost(
      "discovery-review",
      { id: symItem.id, decision: "withdraw", reason: "Moved to Term 2 syllabus" },
      ownerCookie,
    );
    expect(withdrawRes.status).toBe(200);

    const feedAAfterWithdraw = await mobileGet("feed?sort=recommended", tokenA);
    expect(feedAAfterWithdraw.json.posts.some((p: { id: number }) => p.id === approvedPostId)).toBe(false);
  });

  it("2. Displays external popularity labels ONLY when the source provides both a documented ranking and a time window", async () => {
    const srcJson = await webPost(
      "discovery-source-save",
      {
        name: "Quanta Math API",
        kind: "json_api",
        feed_url: `${fixtureBase}/api-feed.json`,
        attribution: "Quanta Magazine",
        default_topic: "Algebra",
        default_language: "en",
      },
      ownerCookie,
    );
    expect(srcJson.status).toBe(200);

    const imp = await webPost("discovery-import", { source_id: srcJson.json.id }, ownerCookie);
    expect(imp.status).toBe(200);
    expect(imp.json.results[0]).toMatchObject({ status: "ok", imported: 2 });

    const q = await webGet("admin-discovery-data", ownerCookie);
    const documented = q.json.items.find((i: { source_item_id: string }) => i.source_item_id === "quanta-1");
    const undocumented = q.json.items.find((i: { source_item_id: string }) => i.source_item_id === "quanta-2");

    const app1 = await webPost(
      "discovery-review",
      { id: documented.id, decision: "approve", audience: "academy", topic: "Algebra" },
      ownerCookie,
    );
    const app2 = await webPost(
      "discovery-review",
      { id: undocumented.id, decision: "approve", audience: "academy", topic: "Calculus" },
      ownerCookie,
    );
    expect(app1.status).toBe(200);
    expect(app2.status).toBe(200);

    const feed = await mobileGet("feed?sort=recommended", tokenA);
    const post1 = feed.json.posts.find((p: { id: number }) => p.id === Number(app1.json.post_id));
    const post2 = feed.json.posts.find((p: { id: number }) => p.id === Number(app2.json.post_id));

    expect(post1.source_badge).toBe("New from Quanta Math API");
    expect(post1.external_popularity_badge).toBe("Most read #1 (7-day window)");

    // Second item lacked a documented time window -> NO external popularity badge shown!
    expect(post2.source_badge).toBe("New from Quanta Math API");
    expect(post2.external_popularity_badge).toBe("");
  });

  it("3. Scheduled refresh automatically imports Problem B from an Atom 1.0 rolling feed, keeps rolled-off Problem A reviewable, and preserves approved posts & last successful snapshot on refresh failure", async () => {
    atomStage = 1;
    atomRequestCount = 0;

    // Configure an approved Atom 1.0 source
    const srcAtom = await webPost(
      "discovery-source-save",
      {
        name: "NRICH Atom Feed",
        kind: "atom",
        feed_url: `${fixtureBase}/atom.xml`,
        attribution: "University of Cambridge NRICH",
        default_topic: "Mechanics",
        default_language: "en",
      },
      ownerCookie,
    );
    expect(srcAtom.status).toBe(200);
    const atomSourceId = Number(srcAtom.json.id);

    // Response 1 (initial Atom feed): contains Problem 0 and Problem A
    const initialImp = await webPost("discovery-import", { source_id: atomSourceId }, ownerCookie);
    expect(initialImp.status).toBe(200);
    expect(initialImp.json.results[0]).toMatchObject({ status: "ok", imported: 2, duplicates: 0 });

    const q1 = await webGet("admin-discovery-data", ownerCookie);
    const prob0 = q1.json.items.find((i: { source_item_id: string }) => i.source_item_id === "atom-prob-0");
    const probA = q1.json.items.find((i: { source_item_id: string }) => i.source_item_id === "atom-prob-a");
    expect(prob0).toBeTruthy();
    expect(probA).toBeTruthy();
    expect(probA.canonical_url).toBe("https://nrich.maths.org/problems/inclined-projectile");
    expect(probA.author).toBe("NRICH Cambridge");
    expect(probA.status).toBe("pending");
    expect(probA.missing_upstream).toBe(false);

    // Teacher approves Problem 0 into Batch A student feed (Problem A remains pending for later review)
    const approve0 = await webPost(
      "discovery-review",
      {
        id: prob0.id,
        decision: "approve",
        teaching_note: "Work through this ladder equilibrium question before Friday's mechanics class.",
        topic: "Mechanics",
        language: "en",
        audience: "batch",
        paper_batch: batchA,
      },
      ownerCookie,
    );
    expect(approve0.status).toBe(200);
    const prob0PostId = Number(approve0.json.post_id);

    // Response 2 (rolling Atom feed): Problem A disappears, Problem B appears!
    // Run the scheduled refresh worker WITHOUT any teacher clicking Import.
    atomStage = 2;
    const reqBeforeScheduled = atomRequestCount;
    try {
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("scheduled_refresh_tick_timeout")), 5000);
        const started = startDiscoveryRefreshWorker(sql, {
          intervalMs: 40,
          forceInTest: true,
          onTick: (res) => {
            const atomTick = res.results.find((r) => r.source_id === atomSourceId);
            if (atomTick && atomTick.status === "ok" && atomTick.imported >= 1) {
              clearTimeout(timeout);
              resolve();
            }
          },
        });
        expect(started).toBe(true);
      });
    } finally {
      stopDiscoveryRefreshWorker();
    }
    expect(atomRequestCount).toBeGreaterThan(reqBeforeScheduled);

    // Inspect review queue & source snapshot after scheduled refresh:
    const q2 = await webGet("admin-discovery-data", ownerCookie);
    const srcAfterStage2 = q2.json.sources.find((s: { id: number }) => s.id === atomSourceId);
    const probAAfterRoll = q2.json.items.find((i: { source_item_id: string }) => i.source_item_id === "atom-prob-a");
    const probB = q2.json.items.find((i: { source_item_id: string }) => i.source_item_id === "atom-prob-b");

    // 1. Problem B was automatically imported into the private review queue without clicking Import
    expect(probB).toBeTruthy();
    expect(probB.title).toContain("Problem B");
    expect(probB.canonical_url).toBe("https://nrich.maths.org/problems/weierstrass-substitution");
    expect(probB.author).toBe("Dr. Emily Carter");
    expect(probB.published_at).toBeTruthy();
    expect(probB.status).toBe("pending");
    expect(probB.missing_upstream).toBe(false);

    // Problem B stays private until a teacher approves it
    const feedBeforeApproveB = await mobileGet("feed?sort=recommended", tokenA);
    expect(feedBeforeApproveB.json.posts.some((p: { title: string }) => p.title.includes("Problem B"))).toBe(false);

    // 2. Problem A disappeared from the rolling feed, yet REMAINED available for teacher review!
    expect(probAAfterRoll).toBeTruthy();
    expect(probAAfterRoll.status).toBe("pending");
    expect(probAAfterRoll.missing_upstream).toBe(true);

    // Record last successful snapshot metadata before Response 3 fails
    expect(srcAfterStage2.last_status).toBe("ok");
    expect(srcAfterStage2.last_successful_fetch_at).toBeTruthy();
    expect(srcAfterStage2.last_successful_count).toBe(2);
    const savedLastSuccessAt = srcAfterStage2.last_successful_fetch_at;
    const savedLastSuccessCount = srcAfterStage2.last_successful_count;

    // Response 3 (source outage — HTTP 503): run scheduled refresh again and verify nothing breaks or disappears!
    atomStage = 3;
    try {
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("scheduled_failure_tick_timeout")), 5000);
        const started = startDiscoveryRefreshWorker(sql, {
          intervalMs: 40,
          forceInTest: true,
          onTick: (res) => {
            const atomTick = res.results.find((r) => r.source_id === atomSourceId);
            if (atomTick && atomTick.status === "error") {
              clearTimeout(timeout);
              resolve();
            }
          },
        });
        expect(started).toBe(true);
      });
    } finally {
      stopDiscoveryRefreshWorker();
    }

    const q3 = await webGet("admin-discovery-data", ownerCookie);
    const srcAfterFail = q3.json.sources.find((s: { id: number }) => s.id === atomSourceId);
    const probAAfterFail = q3.json.items.find((i: { source_item_id: string }) => i.source_item_id === "atom-prob-a");
    const probBAfterFail = q3.json.items.find((i: { source_item_id: string }) => i.source_item_id === "atom-prob-b");

    // Source shows error status while strictly preserving last successful snapshot data!
    expect(srcAfterFail.last_status).toBe("error");
    expect(srcAfterFail.last_error).toBe("http_503");
    expect(srcAfterFail.last_successful_fetch_at).toBe(savedLastSuccessAt);
    expect(srcAfterFail.last_successful_count).toBe(savedLastSuccessCount);

    // Queued items Problem A and Problem B remain intact and reviewable!
    expect(probAAfterFail.status).toBe("pending");
    expect(probAAfterFail.missing_upstream).toBe(true);
    expect(probBAfterFail.status).toBe("pending");
    expect(probBAfterFail.missing_upstream).toBe(false);

    // Previously approved Problem 0 remains live in Batch A student's feed!
    const feedAfterFail = await mobileGet("feed?sort=recommended", tokenA);
    expect(feedAfterFail.status).toBe(200);
    expect(feedAfterFail.json.posts.some((p: { id: number }) => p.id === prob0PostId)).toBe(true);

    // Teacher can STILL approve rolled-off Problem A even after upstream outage, publishing it to Batch A!
    const approveA = await webPost(
      "discovery-review",
      {
        id: probAAfterFail.id,
        decision: "approve",
        teaching_note: "ආනත තල ප්‍රක්ෂිප්ත ගැටලුව — 2026 කණ්ඩායම සඳහා.",
        topic: "Mechanics",
        language: "both",
        audience: "batch",
        paper_batch: batchA,
      },
      ownerCookie,
    );
    expect(approveA.status).toBe(200);
    const probAPostId = Number(approveA.json.post_id);

    const feedAfterApproveA = await mobileGet("feed?sort=recommended", tokenA);
    const postA = feedAfterApproveA.json.posts.find((p: { id: number }) => p.id === probAPostId);
    expect(postA).toBeTruthy();
    expect(postA.title).toContain("Problem A");
    expect(postA.external_url).toBe("https://nrich.maths.org/problems/inclined-projectile");
    expect(postA.source_badge).toBe("New from NRICH Atom Feed");
  });
});
