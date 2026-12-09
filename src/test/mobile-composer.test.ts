// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PNG } from "pngjs";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";
import {
  clearComposerDraft,
  loadComposerDraft,
  memoryDraftStorage,
  newClientRequestId,
  saveComposerDraft,
} from "../../apps/mobile/src/drafts";
import {
  describeAudienceVisibility,
  formatMathPreview,
  hasMathMarkup,
} from "../../apps/mobile/src/mathPreview";
import {
  MAX_SHORT_VIDEO_BYTES,
  validateShortVideoSelection,
} from "../../apps/mobile/src/videoValidation";

process.env["IA_PG_DATABASE"] = "integral_test_mob_composer";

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
  const headers: Record<string, string> = { "content-type": "application/json", origin: WEB_ORIGIN };
  if (cookie) headers["cookie"] = cookie;
  const res = await api(
    new Request(`${WEB_ORIGIN}/api/${action}`, { method: "POST", headers, body: JSON.stringify(body) }),
  );
  return { status: res.status, json: await res.json(), cookie: cookieFrom(res) };
}

async function mobilePost(action: string, body: unknown, token = "") {
  const headers: Record<string, string> = { "content-type": "application/json", "x-ia-client": "mobile" };
  if (token) headers["authorization"] = `Bearer ${token}`;
  const res = await api(
    new Request(`${LAN_ORIGIN}/api/${action}`, { method: "POST", headers, body: JSON.stringify(body) }),
  );
  return { status: res.status, json: await res.json(), res };
}

async function mobileGet(action: string, token = "") {
  const headers: Record<string, string> = { "x-ia-client": "mobile" };
  if (token) headers["authorization"] = `Bearer ${token}`;
  const res = await api(new Request(`${LAN_ORIGIN}/api/${action}`, { method: "GET", headers }));
  const ct = res.headers.get("content-type") || "";
  const json = ct.includes("application/json") ? await res.json() : null;
  return { status: res.status, json, res };
}

function makeHandwrittenPngBase64(fill = 215) {
  const png = new PNG({ width: 16, height: 16 });
  png.data.fill(fill);
  return PNG.sync.write(png).toString("base64");
}

describe("Mobile community composer — photographed batch question, preview, and access control", () => {
  let ownerCookie = "";
  let tokenA = "";
  let tokenB = "";
  let tokenC = "";
  let batchId = 0;

  beforeAll(async () => {
    await migrate("integral_test_mob_composer");
    sql = database("integral_test_mob_composer");
    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;
    await sql`truncate table email_job, moderation_audit, community_report, community_bookmark, community_reaction, community_reply, community_post, paper_batch_history, paper_batch_access, paper_batch, review_history, access_grant, enrollment, lesson, month, course, batch, session, ticket, inbox, attempt, account restart identity cascade`;

    const ownerSecret = newSecret();
    const ownerPass = "ComposerOwnerPass!2026";
    const stuPass = "ComposerStudentPass!2026";
    await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values
        ('OWNER', 'owner.comp@example.test', 'Academy Teacher', 'owner', ${await passwordHash(ownerPass)}, true, ${ownerSecret}),
        ('IA-COMP-A', 'compa@example.test', 'Student A', 'student', ${await passwordHash(stuPass)}, true, ''),
        ('IA-COMP-B', 'compb@example.test', 'Student B', 'student', ${await passwordHash(stuPass)}, true, ''),
        ('IA-COMP-C', 'compc@example.test', 'Student C Outside', 'student', ${await passwordHash(stuPass)}, true, '')
    `;
    const pend = await webPost("login", { login: "OWNER", password: ownerPass });
    ownerCookie = (
      await webPost("mfa", { code: authenticator(ownerSecret, "OWNER").generate() }, pend.cookie)
    ).cookie;

    tokenA = (await mobilePost("login", { login: "IA-COMP-A", password: stuPass })).json.token;
    tokenB = (await mobilePost("login", { login: "IA-COMP-B", password: stuPass })).json.token;
    tokenC = (await mobilePost("login", { login: "IA-COMP-C", password: stuPass })).json.token;

    // Create batch and approve Student A + Student B ONLY (Student C is outside the batch!)
    const pb = await webPost(
      "paper-batch",
      { exam_year: 2026, class_name: "2026 Pure & Applied Batch", active_window: "Term 1" },
      ownerCookie,
    );
    batchId = Number(pb.json.id);

    for (const tok of [tokenA, tokenB]) {
      expect((await mobilePost("paper-access-request", { paper_batch: batchId }, tok)).status).toBe(200);
    }
    const reqs = await sql<{ id: number }[]>`select id from paper_batch_access where paper_batch = ${batchId}`;
    for (const r of reqs) {
      expect(
        (await webPost("paper-access-review", { id: r.id, status: "approved" }, ownerCookie)).status,
      ).toBe(200);
    }
  });

  afterAll(async () => {
    await closeDb?.();
    await sql?.end();
  });

  it("1. Formats LaTeX equations cleanly and explains exact batch vs academy audience visibility", () => {
    const raw = "Find $\\int_0^\\pi \\frac{\\sin^2\\theta}{2}\\,d\\theta$ where $\\theta \\ge 0$";
    expect(hasMathMarkup(raw)).toBe(true);
    const formatted = formatMathPreview(raw);
    expect(formatted).toContain("∫₀^π");
    expect(formatted).toContain("(sin²θ)/(2)");
    expect(formatted).toContain("θ ≥ 0");

    const batchCopy = describeAudienceVisibility("batch", "2026 Pure & Applied Batch", "en");
    expect(batchCopy).toContain("Only approved members of \"2026 Pure & Applied Batch\"");
    expect(batchCopy).toContain("cannot access it");
    expect(describeAudienceVisibility("academy", null, "si")).toContain("Integral Academy");
  });

  it("2. Publishes Student A's photographed batch question, serves post & image to same-batch Student B, and denies out-of-batch Student C", async () => {
    // Feed returns eligible_batches so Student A can select their batch
    const feedA0 = await mobileGet("feed?sort=latest", tokenA);
    expect(feedA0.status).toBe(200);
    expect(feedA0.json.eligible_batches.some((b: { id: number }) => b.id === batchId)).toBe(true);

    // Student C (outside batch) cannot publish to that batch (403)
    const deniedCreateC = await mobilePost(
      "post-create",
      {
        kind: "question",
        audience: "batch",
        paper_batch: batchId,
        topic: "Integration",
        language: "both",
        title: "Unauthorized batch post",
        body: "Should be blocked",
      },
      tokenC,
    );
    expect(deniedCreateC.status).toBe(403);

    // Student A photographs handwritten question and publishes to their batch
    const created = await mobilePost(
      "post-create",
      {
        kind: "question",
        audience: "batch",
        paper_batch: batchId,
        topic: "Integration",
        language: "both",
        title: "Handwritten question: $\\int_0^2 (2-t)\\,dt$",
        body: "මෙම ගැටලුවේ සෘණ ප්‍රදේශය පැහැදිලි කරන්න. Attached photo of working.",
        media: makeHandwrittenPngBase64(215),
        media_mime: "image/png",
      },
      tokenA,
    );
    expect(created.status).toBe(200);
    const postId = Number(created.json.id);

    // Same-batch Student B sees post AND fetches the attached photo (200 image/png, no-store)
    const feedB = await mobileGet("feed?sort=latest", tokenB);
    expect(feedB.status).toBe(200);
    const seenByB = feedB.json.posts.find((p: { id: number }) => p.id === postId);
    expect(seenByB).toBeTruthy();
    expect(seenByB.has_media).toBe(true);
    expect(seenByB.media_mime).toBe("image/png");

    const mediaB = await mobileGet(`post-media/${postId}/media`, tokenB);
    expect(mediaB.status).toBe(200);
    expect(mediaB.res.headers.get("content-type")).toBe("image/png");
    expect(mediaB.res.headers.get("cache-control")).toContain("no-store");

    // Out-of-batch Student C CANNOT see the post in feed, CANNOT view via public-post, and gets 403 on media!
    const feedC = await mobileGet("feed?sort=latest", tokenC);
    expect(feedC.status).toBe(200);
    expect(feedC.json.posts.some((p: { id: number }) => p.id === postId)).toBe(false);
    expect((await mobileGet(`public-post?id=${postId}`, tokenC)).status).toBe(403);
    expect((await mobileGet(`post-media/${postId}/media`, tokenC)).status).toBe(403);
  });

  it("3. Isolates drafts per signed-in student across account switches and prevents duplicate posts on double-tap/retry", async () => {
    // Student A saves a draft on the phone
    const reqIdA = newClientRequestId();
    await saveComposerDraft(
      "IA-COMP-A",
      {
        kind: "question",
        topic: "Vectors",
        postLang: "si",
        audience: "batch",
        selectedBatchId: batchId,
        title: "Student A private draft",
        body: "Draft steps for $\\vec{a} \\cdot \\vec{b}$",
        clientRequestId: reqIdA,
        updatedAt: new Date().toISOString(),
      },
      memoryDraftStorage,
    );

    // Switch to Student B on the same phone -> MUST NOT see Student A's draft!
    expect(await loadComposerDraft("IA-COMP-B", memoryDraftStorage)).toBeNull();

    // Student B saves their own draft -> Student A's draft remains isolated & intact
    await saveComposerDraft(
      "IA-COMP-B",
      {
        kind: "tip",
        topic: "Kinematics",
        postLang: "en",
        audience: "academy",
        selectedBatchId: null,
        title: "Student B own tip",
        body: "Always check sign of area.",
        clientRequestId: newClientRequestId(),
        updatedAt: new Date().toISOString(),
      },
      memoryDraftStorage,
    );
    const loadedA = await loadComposerDraft("IA-COMP-A", memoryDraftStorage);
    const loadedB = await loadComposerDraft("IA-COMP-B", memoryDraftStorage);
    expect(loadedA?.title).toBe("Student A private draft");
    expect(loadedB?.title).toBe("Student B own tip");

    // Duplicate-post prevention: concurrent & retried publishes with the same client_request_id create exactly ONE post
    const payload = {
      kind: "question",
      audience: "batch",
      paper_batch: batchId,
      topic: "Vectors",
      language: "both",
      title: "Idempotent batch question",
      body: "Double tap / retry test body",
      client_request_id: reqIdA,
    };
    const [r1, r2] = await Promise.all([
      mobilePost("post-create", payload, tokenA),
      mobilePost("post-create", payload, tokenA),
    ]);
    const r3 = await mobilePost("post-create", payload, tokenA);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(200);
    expect(r2.json.id).toBe(r1.json.id);
    expect(r3.json.id).toBe(r1.json.id);
    expect(r3.json.deduplicated).toBe(true);

    const [countRow] = await sql<{ n: number }[]>`
      select count(*)::int as n from community_post where client_request_id = ${reqIdA}
    `;
    expect(countRow?.n).toBe(1);

    // Clearing Student A's draft after publish leaves Student B's draft untouched
    await clearComposerDraft("IA-COMP-A", memoryDraftStorage);
    expect(await loadComposerDraft("IA-COMP-A", memoryDraftStorage)).toBeNull();
    expect((await loadComposerDraft("IA-COMP-B", memoryDraftStorage))?.title).toBe("Student B own tip");
  });

  it("4. Completes worked Sinhala/English reply, teacher endorsement, endorsement clearing on author edit, and moderation removal", async () => {
    // Student A publishes a photographed batch question
    const postRes = await mobilePost(
      "post-create",
      {
        kind: "question",
        audience: "batch",
        paper_batch: batchId,
        topic: "Integration",
        language: "both",
        title: "Integrate $\\int_0^4 (2 - t)\\,dt$",
        body: "Please show signed area steps.",
        media: makeHandwrittenPngBase64(180),
        media_mime: "image/png",
      },
      tokenA,
    );
    expect(postRes.status).toBe(200);
    const postId = Number(postRes.json.id);

    // Out-of-batch Student C cannot reply to this batch post (403)
    expect(
      (
        await mobilePost(
          "reply-create",
          { post: postId, body: "Unauthorized reply", language: "en", is_worked_solution: true },
          tokenC,
        )
      ).status,
    ).toBe(403);

    // Same-batch Student B posts a worked reply in Sinhala + English
    const replyRes = await mobilePost(
      "reply-create",
      {
        post: postId,
        body: "පියවර 1: $v(t) = 0$ වන්නේ $t = 2\\,\\text{s}$ දීය. $A_+ = +2$, $A_- = -2$, එබැවින් $A_+ + A_- = 0$.",
        language: "si",
        is_worked_solution: true,
      },
      tokenB,
    );
    expect(replyRes.status).toBe(200);
    const replyId = Number(replyRes.json.id);

    // Teacher endorses Student B's worked reply using the existing admin endpoint
    expect(
      (await webPost("reply-endorse", { id: replyId, endorse: true }, ownerCookie)).status,
    ).toBe(200);

    // Thread reflects endorsement for Student A & Student B
    const feedAfterEndorse = await mobileGet("feed?sort=latest", tokenA);
    const thread1 = feedAfterEndorse.json.posts.find((p: { id: number }) => p.id === postId);
    expect(thread1.replies[0].endorsed).toBe(true);
    expect(thread1.replies[0].endorsed_by_login).toBe("OWNER");
    expect(thread1.replies[0].is_worked_solution).toBe(true);

    // Author post edit: Student A can edit own post; Student B cannot (403)
    expect(
      (await mobilePost("post-edit", { id: postId, title: "Updated title", body: "Updated question body." }, tokenB)).status,
    ).toBe(403);
    expect(
      (await mobilePost("post-edit", { id: postId, title: "Integrate $\\int_0^4 (2 - t)\\,dt$ (clarified)", body: "Please show signed area steps clearly." }, tokenA)).status,
    ).toBe(200);

    // Author reply edit clears teacher endorsement and marks needs_re_review = true
    const editReplyRes = await mobilePost(
      "reply-edit",
      {
        id: replyId,
        body: "පියවර 1: $t = 2$ දී දිශාව මාරු වේ. $|A_+| = |A_-| = 2$ නමුත් ප්‍රතිවිරුද්ධ ලකුණු නිසා ශුද්ධ විස්ථාපනය 0 වේ.",
      },
      tokenB,
    );
    expect(editReplyRes.status).toBe(200);
    expect(editReplyRes.json.endorsement_cleared).toBe(true);

    const feedAfterEdit = await mobileGet("feed?sort=latest", tokenB);
    const thread2 = feedAfterEdit.json.posts.find((p: { id: number }) => p.id === postId);
    expect(thread2.replies[0].endorsed).toBe(false);
    expect(thread2.replies[0].needs_re_review).toBe(true);

    // Teacher moderation removes post -> disappears from feed AND media returns 403
    expect(
      (
        await webPost(
          "moderate",
          { target_type: "post", target_id: postId, action: "remove", reason: "Duplicate exam sheet photo" },
          ownerCookie,
        )
      ).status,
    ).toBe(200);

    const feedAfterMod = await mobileGet("feed?sort=latest", tokenA);
    expect(feedAfterMod.json.posts.some((p: { id: number }) => p.id === postId)).toBe(false);
    expect((await mobileGet(`post-media/${postId}/media`, tokenA)).status).toBe(403);
  });

  it("5. Validates short-video selection, streams batch MP4 with HTTP Range, enforces out-of-batch denial, and preserves draft on failed upload retry", async () => {
    // Client-side validation reuses server rules (MP4/WebM, 1..120s, <= 6 MB)
    expect(
      validateShortVideoSelection({
        mimeRaw: "video/mp4",
        fileName: "integration-tip.mp4",
        bytes: 1_500_000,
        durationSec: 45,
      }),
    ).toEqual({ ok: true, mime: "video/mp4", bytes: 1_500_000, durationSec: 45 });

    expect(
      validateShortVideoSelection({
        mimeRaw: "video/quicktime",
        fileName: "clip.mov",
        bytes: 800_000,
        durationSec: 20,
      }),
    ).toEqual({ ok: false, code: "videoFile" });

    expect(
      validateShortVideoSelection({
        mimeRaw: "video/mp4",
        fileName: "too-big.mp4",
        bytes: MAX_SHORT_VIDEO_BYTES + 1,
        durationSec: 30,
      }),
    ).toEqual({ ok: false, code: "videoFile" });

    expect(
      validateShortVideoSelection({
        mimeRaw: "video/webm",
        fileName: "too-long.webm",
        bytes: 500_000,
        durationSec: 121,
      }),
    ).toEqual({ ok: false, code: "videoDuration" });

    // Synthetic MP4 clip (valid ISO BMFF ftyp header)
    const mp4 = Buffer.concat([
      Buffer.from([0x00, 0x00, 0x00, 0x18]),
      Buffer.from("ftypisom", "ascii"),
      Buffer.from([0x00, 0x00, 0x02, 0x00]),
      Buffer.from("isomiso2mp41", "ascii"),
      Buffer.alloc(128, 0x2a),
    ]).toString("base64");

    // Simulate failed first upload (e.g., invalid duration or transient error) -> draft & clientRequestId stay preserved
    const storage = memoryDraftStorage;
    const retryReqId = newClientRequestId();
    await saveComposerDraft(
      "IA-MOB-A",
      {
        kind: "video",
        topic: "Kinematics",
        postLang: "both",
        audience: "batch",
        selectedBatchId: batchId,
        title: "60-second graph shortcut",
        body: "Watch how the area under $v(t)$ gives displacement.",
        clientRequestId: retryReqId,
        updatedAt: new Date().toISOString(),
      },
      storage,
    );

    const badDuration = await mobilePost(
      "post-create",
      {
        kind: "video",
        audience: "batch",
        paper_batch: batchId,
        topic: "Kinematics",
        language: "both",
        title: "60-second graph shortcut",
        body: "Watch how the area under $v(t)$ gives displacement.",
        media: mp4,
        media_mime: "video/mp4",
        video_duration_sec: 145,
        client_request_id: retryReqId,
      },
      tokenA,
    );
    expect(badDuration.status).toBe(400);
    expect(badDuration.json.error).toBe("videoDuration");

    // Server also rejects non-MP4/WebM bytes cleanly
    const badBytes = await mobilePost(
      "post-create",
      {
        kind: "video",
        audience: "batch",
        paper_batch: batchId,
        topic: "Kinematics",
        language: "en",
        title: "Corrupt clip",
        body: "Not a valid video container.",
        media: Buffer.from("not-a-valid-video-container-bytes").toString("base64"),
        media_mime: "video/mp4",
        video_duration_sec: 12,
      },
      tokenA,
    );
    expect(badBytes.status).toBe(400);
    expect(badBytes.json.error).toBe("videoFile");

    // Draft is still intact after the failed upload; retry with valid duration succeeds cleanly
    const preserved = await loadComposerDraft("IA-MOB-A", storage);
    expect(preserved?.title).toBe("60-second graph shortcut");
    expect(preserved?.clientRequestId).toBe(retryReqId);

    const okVideo = await mobilePost(
      "post-create",
      {
        kind: "video",
        audience: "batch",
        paper_batch: batchId,
        topic: "Kinematics",
        language: "both",
        title: preserved!.title,
        body: preserved!.body,
        media: mp4,
        media_mime: "video/mp4",
        video_duration_sec: 45,
        client_request_id: preserved!.clientRequestId,
      },
      tokenA,
    );
    expect(okVideo.status).toBe(200);
    const videoPostId = Number(okVideo.json.id);

    // Same-batch Student B sees video metadata (ready for data-saver tap) and can stream via HTTP Range
    const feedB = await mobileGet("feed?sort=latest", tokenB);
    const videoCard = feedB.json.posts.find((p: { id: number }) => p.id === videoPostId);
    expect(videoCard).toBeTruthy();
    expect(videoCard.has_media).toBe(true);
    expect(videoCard.media_mime).toBe("video/mp4");
    expect(videoCard.video_duration_sec).toBe(45);
    expect(videoCard.media_status).toBe("ready");

    const rangeRes = await api(
      new Request(`${LAN_ORIGIN}/api/post-media/${videoPostId}/media`, {
        method: "GET",
        headers: {
          authorization: `Bearer ${tokenB}`,
          range: "bytes=0-15",
        },
      }),
    );
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers.get("content-type")).toBe("video/mp4");
    expect(rangeRes.headers.get("cache-control")).toContain("no-store");
    expect(rangeRes.headers.get("content-range")).toMatch(/^bytes 0-15\//);
    const chunk = Buffer.from(await rangeRes.arrayBuffer());
    expect(chunk.length).toBe(16);
    expect(chunk.subarray(4, 8).toString("ascii")).toBe("ftyp");

    // Out-of-batch Student C cannot see the video post or stream its media
    const feedC = await mobileGet("feed?sort=latest", tokenC);
    expect(feedC.json.posts.some((p: { id: number }) => p.id === videoPostId)).toBe(false);
    expect((await mobileGet(`post-media/${videoPostId}/media`, tokenC)).status).toBe(403);

    // Clear draft only after confirmed publish
    await clearComposerDraft("IA-MOB-A", storage);
    expect(await loadComposerDraft("IA-MOB-A", storage)).toBeNull();
  });
});
