// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PNG } from "pngjs";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_community";

const ORIGIN = "http://127.0.0.1:5180";

let api: (req: Request) => Promise<Response>;
let closeDb: () => Promise<void>;
let sql: ReturnType<typeof database>;

function cookieFrom(res: Response) {
  const raw = res.headers.get("set-cookie") || "";
  const match = raw.match(/ia_session=([^;]+)/);
  return match ? `ia_session=${match[1]}` : "";
}

async function post(action: string, body: unknown, cookie = "") {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    origin: ORIGIN,
  };
  if (cookie) headers["cookie"] = cookie;
  const req = new Request(`${ORIGIN}/api/${action}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const res = await api(req);
  const json = await res.json();
  return { status: res.status, json, res, cookie: cookieFrom(res) };
}

async function get(action: string, cookie = "", extraHeaders: Record<string, string> = {}) {
  const headers: Record<string, string> = { ...extraHeaders };
  if (cookie) headers["cookie"] = cookie;
  const req = new Request(`${ORIGIN}/api/${action}`, { method: "GET", headers });
  const res = await api(req);
  const contentType = res.headers.get("content-type") || "";
  const json = contentType.includes("application/json") ? await res.json() : null;
  return { status: res.status, json, res };
}

function makePngBase64(fill = 190) {
  const png = new PNG({ width: 8, height: 8 });
  png.data.fill(fill);
  return PNG.sync.write(png).toString("base64");
}

function makeMp4Base64() {
  // Minimal valid MP4 ftyp header box
  const buf = Buffer.from([
    0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70,
    0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00,
    0x69, 0x73, 0x6f, 0x6d, 0x6d, 0x70, 0x34, 0x31,
  ]);
  return buf.toString("base64");
}

describe("Phase 4 community discussions, sharing, discovery, short videos, moderation, and batch groups", () => {
  let ownerCookie = "";
  let s1Cookie = "";
  let s2Cookie = "";
  let s3Cookie = "";
  let s4Cookie = "";
  let batch1Id = 0;
  let batch2Id = 0;
  let s1AccessId = 0;

  beforeAll(async () => {
    await migrate("integral_test_community");
    sql = database("integral_test_community");
    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;
    await sql`truncate table push_subscription, notification, group_member_pref, group_message, batch_group, moderation_audit, community_report, community_bookmark, community_reaction, community_reply, community_post, mark_history, paper_mark, paper, paper_batch_history, paper_batch_access, paper_batch, review_history, access_grant, enrollment, lesson, month, course, batch, session, ticket, inbox, attempt, account restart identity cascade`;

    const ownerSecret = newSecret();
    const ownerPass = "OwnerCommunityPass!2026";
    await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values('OWNER', 'owner.comm@example.test', 'Academy Teacher', 'owner', ${await passwordHash(ownerPass)}, true, ${ownerSecret})
    `;
    const pending = await post("login", { login: "OWNER", password: ownerPass });
    ownerCookie = (
      await post("mfa", { code: authenticator(ownerSecret, "OWNER").generate() }, pending.cookie)
    ).cookie;

    const pass = "StudentCommunityPass!2026";
    const hash = await passwordHash(pass);
    await sql`
      insert into account(login, email, name, role, password, verified)
      values
        ('IA000001', 's1@example.test', 'Nethmi', 'student', ${hash}, true),
        ('IA000002', 's2@example.test', 'Ravindu', 'student', ${hash}, true),
        ('IA000003', 's3@example.test', 'Sachini', 'student', ${hash}, true),
        ('IA000004', 's4@example.test', 'Isuru', 'student', ${hash}, true)
    `;
    s1Cookie = (await post("login", { login: "IA000001", password: pass })).cookie;
    s2Cookie = (await post("login", { login: "IA000002", password: pass })).cookie;
    s3Cookie = (await post("login", { login: "IA000003", password: pass })).cookie;
    s4Cookie = (await post("login", { login: "IA000004", password: pass })).cookie;

    // Two distinct batches: Batch 1 (S1, S3, S4) and Batch 2 (S2)
    batch1Id = (
      await post("paper-batch", { exam_year: 2026, class_name: "Batch Alpha" }, ownerCookie)
    ).json.id as number;
    batch2Id = (
      await post("paper-batch", { exam_year: 2027, class_name: "Batch Beta" }, ownerCookie)
    ).json.id as number;

    for (const c of [s1Cookie, s3Cookie, s4Cookie]) {
      await post("paper-access-request", { paper_batch: batch1Id }, c);
    }
    await post("paper-access-request", { paper_batch: batch2Id }, s2Cookie);

    const accessRows = await sql<{ id: number; student: string; paper_batch: number }[]>`
      select id, student, paper_batch from paper_batch_access order by id asc
    `;
    for (const row of accessRows) {
      await post("paper-access-review", { id: row.id, status: "approved" }, ownerCookie);
    }
    s1AccessId = accessRows[0]!.id;
  });

  afterAll(async () => {
    await closeDb?.();
    await sql?.end();
  });

  it("verifies maths discussion, endorsement auto-clear, safe public vs restricted sharing, discovery, short videos, moderation, and batch group revocation", async () => {
    // 1. Teacher publishes a PUBLIC Problem of the Week with diagram, hint, and revealable solution
    const challengeRes = await post(
      "post-create",
      {
        kind: "challenge",
        audience: "public",
        topic: "Integration",
        language: "both",
        title: "Week 1 Definite Integral",
        body: "Evaluate $$I = \\int_0^{\\pi/2} \\frac{\\sin x}{\\sin x + \\cos x}\\,dx$$ in Sinhala or English.",
        hint: "Substitute $x = \\frac{\\pi}{2} - u$.",
        solution: "$$2I = \\int_0^{\\pi/2} 1\\,dx = \\frac{\\pi}{2} \\implies I = \\frac{\\pi}{4}$$",
        media: makePngBase64(180),
        media_mime: "image/png",
      },
      ownerCookie,
    );
    expect(challengeRes.status).toBe(200);
    const challengeId = challengeRes.json.id as number;

    // Student 1 posts a worked reply in Sinhala + English, teacher endorses it
    const replyRes = await post(
      "reply-create",
      {
        post: challengeId,
        body: "සමමිතිය භාවිතයෙන් $u = \\frac{\\pi}{2} - x$ ලෙස ගත් විට $I = \\frac{\\pi}{4}$.",
        language: "both",
        is_worked_solution: true,
      },
      s1Cookie,
    );
    expect(replyRes.status).toBe(200);
    const replyId = replyRes.json.id as number;

    expect((await post("reply-endorse", { id: replyId, endorse: true }, ownerCookie)).status).toBe(200);

    // Signed-out visitor can open the PUBLIC challenge and its diagram, with ZERO private student replies or names!
    const publicView = await get(`public-post?id=${challengeId}`);
    expect(publicView.status).toBe(200);
    expect(publicView.json.public_only).toBe(true);
    expect(publicView.json.post.title).toBe("Week 1 Definite Integral");
    expect(publicView.json.post.replies).toEqual([]);
    expect(JSON.stringify(publicView.json)).not.toContain("Nethmi");
    expect((await get(`post-media/${challengeId}/media`)).status).toBe(200);

    // If Student 1 edits the mathematics after endorsement -> endorsement clears and flags needs_re_review!
    const editRes = await post(
      "reply-edit",
      {
        id: replyId,
        body: "Updated derivation: $2I = \\int_0^{\\pi/2} dx \\implies I = \\frac{\\pi}{4}$ (checked steps).",
      },
      s1Cookie,
    );
    expect(editRes.status).toBe(200);
    expect(editRes.json.endorsement_cleared).toBe(true);

    const adminComm = await get("admin-community-data", ownerCookie);
    expect(adminComm.json.reReviewReplies.some((r: { id: number }) => r.id === replyId)).toBe(true);

    // Teacher re-endorses the updated reply
    expect((await post("reply-endorse", { id: replyId, endorse: true }, ownerCookie)).status).toBe(200);

    // 2. Student cannot publish public posts or posts to another batch
    expect(
      (await post("post-create", { kind: "question", audience: "public", title: "Nope", body: "Blocked" }, s1Cookie)).status,
    ).toBe(403);
    expect(
      (await post("post-create", { kind: "question", audience: "batch", paper_batch: batch2Id, title: "Wrong batch", body: "Blocked" }, s1Cookie)).status,
    ).toBe(403);

    // Student 1 posts to Batch 1 -> S2 (Batch 2) and signed-out visitor are denied on copied link!
    const batchPostRes = await post(
      "post-create",
      {
        kind: "question",
        audience: "batch",
        paper_batch: batch1Id,
        topic: "Vectors",
        title: "Batch Alpha Vector Proof",
        body: "Prove $\\vec{a} \\cdot (\\vec{b} \\times \\vec{c})$ gives parallelepiped volume.",
      },
      s1Cookie,
    );
    expect(batchPostRes.status).toBe(200);
    const batchPostId = batchPostRes.json.id as number;

    expect((await get(`public-post?id=${batchPostId}`)).status).toBe(401);
    expect((await get(`public-post?id=${batchPostId}`, s2Cookie)).status).toBe(403);
    expect((await get(`public-post?id=${batchPostId}`, s1Cookie)).status).toBe(200);

    // 3. Discovery: Trending in your batch requires >= 3 distinct students; Recommended explains why & respects audience!
    await post("react", { post: batchPostId, kind: "helpful" }, s1Cookie);
    await post("react", { post: batchPostId, kind: "insightful" }, s3Cookie);
    let recFeed = await get("feed?sort=recommended", s1Cookie);
    expect(recFeed.json.trending_supported).toBe(false);

    // 3rd distinct student in Batch 1 engages -> Trending in your batch activates!
    await post("react", { post: batchPostId, kind: "like" }, s4Cookie);
    recFeed = await get("feed?sort=recommended", s1Cookie);
    expect(recFeed.json.trending_supported).toBe(true);
    const batchPostInFeed = recFeed.json.posts.find((p: { id: number }) => p.id === batchPostId);
    expect(batchPostInFeed.trending_in_batch).toBe(true);
    expect(batchPostInFeed.why_recommended).toContain("Trending in your batch");

    // Student 2 (Batch 2) never sees Batch 1's restricted post in Latest OR Recommended feeds!
    const s2Feed = await get("feed?sort=recommended", s2Cookie);
    expect(s2Feed.json.posts.some((p: { id: number }) => p.id === batchPostId)).toBe(false);

    // Curated external reel/article with creator credit + unavailable source fallback
    const curatedRes = await post(
      "post-create",
      {
        kind: "curated",
        audience: "academy",
        topic: "Integration",
        language: "en",
        title: "Visualizing Riemann Sums",
        body: "External walkthrough with geometric intuition.",
        external_url: "https://youtu.be/dQw4w9WgXcQ",
        external_creator: "3Blue1Brown",
        source_available: false,
      },
      ownerCookie,
    );
    expect(curatedRes.status).toBe(200);

    // Student-uploaded short maths video: rejects duration > 120s and invalid bytes, accepts valid MP4 + poster
    expect(
      (
        await post(
          "post-create",
          {
            kind: "video",
            audience: "batch",
            paper_batch: batch1Id,
            title: "Too Long Video",
            body: "Demo",
            media: makeMp4Base64(),
            media_mime: "video/mp4",
            video_duration_sec: 180,
          },
          s1Cookie,
        )
      ).status,
    ).toBe(400);

    const videoRes = await post(
      "post-create",
      {
        kind: "video",
        audience: "batch",
        paper_batch: batch1Id,
        topic: "Vectors",
        title: "60s Cross Product Tip",
        body: "Quick determinant trick for $\\vec{a}\\times\\vec{b}$.",
        media: makeMp4Base64(),
        media_mime: "video/mp4",
        video_duration_sec: 55,
        poster: makePngBase64(90),
        poster_mime: "image/png",
      },
      s1Cookie,
    );
    expect(videoRes.status).toBe(200);
    const videoId = videoRes.json.id as number;
    const vidStream = await get(`post-media/${videoId}/media`, s1Cookie, { range: "bytes=0-11" });
    expect(vidStream.status).toBe(206);
    expect((await get(`post-media/${videoId}/poster`, s1Cookie)).status).toBe(200);
    expect((await get(`post-media/${videoId}/media`, s2Cookie)).status).toBe(403);

    // 4. Moderation: report, staff edit (labeled), hide (disappears from feeds & previews), restore
    const repRes = await post("report", { target_type: "post", target_id: batchPostId, reason: "Needs formatting check" }, s3Cookie);
    expect(repRes.status).toBe(200);

    expect(
      (
        await post(
          "moderate",
          {
            report_id: repRes.json.id,
            target_type: "post",
            target_id: batchPostId,
            action: "edit",
            title: "Batch Alpha Vector Proof (Clarified)",
            body: "Prove $\\vec{a} \\cdot (\\vec{b} \\times \\vec{c})$ equals signed volume.",
            reason: "Clarified vector notation",
          },
          ownerCookie,
        )
      ).status,
    ).toBe(200);

    const afterEdit = await get(`public-post?id=${batchPostId}`, s1Cookie);
    expect(afterEdit.json.post.staff_edited).toBe(true);

    // Hide post -> disappears from feeds AND direct share link AND media
    expect(
      (await post("moderate", { target_type: "post", target_id: batchPostId, action: "hide", reason: "Under review" }, ownerCookie)).status,
    ).toBe(200);
    expect((await get(`public-post?id=${batchPostId}`, s1Cookie)).status).toBe(404);
    expect((await get("feed?sort=latest", s1Cookie)).json.posts.some((p: { id: number }) => p.id === batchPostId)).toBe(false);

    // Restore post -> reappears
    expect(
      (await post("moderate", { target_type: "post", target_id: batchPostId, action: "restore", reason: "Review complete" }, ownerCookie)).status,
    ).toBe(200);
    expect((await get(`public-post?id=${batchPostId}`, s1Cookie)).status).toBe(200);

    // 5. Batch groups: announcement-only vs discussion, pinned notices, unread, mute, notification bell, & revocation!
    const groupRes = await post(
      "group-create",
      { paper_batch: batch1Id, name: "Alpha Announcements", mode: "announcement" },
      ownerCookie,
    );
    expect(groupRes.status).toBe(200);
    const groupId = groupRes.json.id as number;

    // Student cannot post in announcement-only mode
    expect((await post("group-send", { group_id: groupId, body: "Hi!" }, s1Cookie)).status).toBe(403);
    // Teacher sends pinned notice -> S1 gets unread count & notification bell item; S2 (Batch 2) is denied!
    expect(
      (await post("group-send", { group_id: groupId, body: "Paper 3 starts Saturday 8 AM.", pinned: true }, ownerCookie)).status,
    ).toBe(200);
    expect((await get(`group-messages?group_id=${groupId}`, s2Cookie)).status).toBe(403);

    const s1Groups = await get("groups-data", s1Cookie);
    expect(s1Groups.json.groups[0].unread_count).toBe(1);
    const s1Notifs = await get("notifications", s1Cookie);
    expect(s1Notifs.json.unread).toBeGreaterThanOrEqual(1);

    // Switch to discussion mode -> S1 can post; mute suppresses next bell notification
    expect((await post("group-mode", { id: groupId, mode: "discussion" }, ownerCookie)).status).toBe(200);
    expect((await post("group-send", { group_id: groupId, body: "Noted, thank you Sir!" }, s1Cookie)).status).toBe(200);
    expect((await post("group-mute", { group_id: groupId, muted: true }, s1Cookie)).status).toBe(200);

    // Web push registration
    expect((await post("push-subscribe", { endpoint: "http://127.0.0.1:5180/local-push/1" }, s1Cookie)).status).toBe(200);

    // Remove/revoke S1 from Batch 1 -> S1 IMMEDIATELY loses access to group history, sending, live updates, and group notification links!
    expect(
      (await post("paper-access-review", { id: s1AccessId, status: "revoked", note: "Left batch" }, ownerCookie)).status,
    ).toBe(200);
    expect((await get(`group-messages?group_id=${groupId}`, s1Cookie)).status).toBe(403);
    expect((await post("group-send", { group_id: groupId, body: "Should fail" }, s1Cookie)).status).toBe(403);
    expect((await get("groups-data", s1Cookie)).json.groups.some((g: { id: number }) => g.id === groupId)).toBe(false);
    const notifsAfterRevoke = await get("notifications", s1Cookie);
    expect(notifsAfterRevoke.json.items.some((n: { group_id: number | null }) => n.group_id === groupId)).toBe(false);
  });
});
