// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { PNG } from "pngjs";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_profile_prog";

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
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    return { status: res.status, json: await res.json(), bytes: null as Buffer | null, res };
  }
  return { status: res.status, json: null, bytes: Buffer.from(await res.arrayBuffer()), res };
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
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    return { status: res.status, json: await res.json(), bytes: null as Buffer | null, res };
  }
  return { status: res.status, json: null, bytes: Buffer.from(await res.arrayBuffer()), res };
}

function makeMinimalPdfBase64(label: string) {
  const content = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >> endobj\n% ${label}\n%%EOF\n`;
  return Buffer.from(content, "utf8").toString("base64");
}

function makePngBytes(r: number, g: number, b: number) {
  const png = new PNG({ width: 64, height: 64 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = r;
    png.data[i + 1] = g;
    png.data[i + 2] = b;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

describe("Student Progress Profile — topic accuracy breakdown, milestones, unpublished mark isolation, and cross-platform avatar/cover", () => {
  let ownerCookie = "";
  let studentCookie = "";
  let studentToken = "";
  let otherToken = "";
  let batchId = 0;

  beforeAll(async () => {
    await migrate("integral_test_profile_prog");
    sql = database("integral_test_profile_prog");
    await sql.unsafe(`
      TRUNCATE account, batch, paper_batch, email_job RESTART IDENTITY CASCADE
    `);

    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;

    const ownerSecret = newSecret();
    const passHash = await passwordHash("ProfilePass2026!");
    await sql`
      insert into account(role, login, name, email, password, secret, verified)
      values
        ('owner', 'OWNER', 'Chief Lecturer', 'owner-prof@local.test', ${passHash}, ${ownerSecret}, true),
        ('student', 'IA-PROF-1', 'Nethmi Perera', 'nethmi@local.test', ${passHash}, null, true),
        ('student', 'IA-PROF-2', 'Kavindu Silva', 'kavindu@local.test', ${passHash}, null, true)
    `;

    const ownerLogin = await webPost("login", {
      login: "OWNER",
      password: "ProfilePass2026!",
    });
    expect(ownerLogin.status).toBe(200);
    const ownerMfa = await webPost(
      "mfa",
      { code: authenticator(ownerSecret, "OWNER").generate() },
      cookieFrom(ownerLogin.res),
    );
    expect(ownerMfa.status).toBe(200);
    ownerCookie = cookieFrom(ownerMfa.res);

    const webStudentLogin = await webPost("login", {
      login: "IA-PROF-1",
      password: "ProfilePass2026!",
    });
    expect(webStudentLogin.status).toBe(200);
    studentCookie = cookieFrom(webStudentLogin.res);

    const mobLogin1 = await mobilePost("login", {
      login: "IA-PROF-1",
      password: "ProfilePass2026!",
      client: "mobile",
    });
    expect(mobLogin1.status).toBe(200);
    studentToken = String(mobLogin1.json.token);

    const mobLogin2 = await mobilePost("login", {
      login: "IA-PROF-2",
      password: "ProfilePass2026!",
      client: "mobile",
    });
    expect(mobLogin2.status).toBe(200);
    otherToken = String(mobLogin2.json.token);

    const batchRes = await webPost(
      "paper-batch",
      {
        exam_year: 2026,
        class_name: "Combined Maths Progress Batch",
        title: "2026 Progress Paper Class",
        active_window: "Term 1",
        min_papers: 2,
        cohort_min: 2,
      },
      ownerCookie,
    );
    expect(batchRes.status).toBe(200);
    batchId = Number(batchRes.json.id);

    const [st1] = await sql`select id from account where login = 'IA-PROF-1'`;
    const [owner] = await sql`select id from account where login = 'OWNER'`;
    await sql`
      insert into paper_batch_access(student, paper_batch, status, reviewer, reviewed)
      values(${st1?.["id"]}, ${batchId}, 'approved', ${owner?.["id"]}, now())
    `;
  });

  afterAll(async () => {
    if (closeDb) await closeDb();
    if (sql) await sql.end();
  });

  it("1. Computes topic accuracy breakdown and earned milestones for >=2 scored papers without leaking unpublished paper marks", async () => {
    // Initially 0 scored papers -> topic_radar_ready is false
    const emptyProf = await mobileGet("profile-data", studentToken);
    expect(emptyProf.status).toBe(200);
    expect(emptyProf.json.topic_radar_ready).toBe(false);
    expect(emptyProf.json.topic_accuracy).toEqual([]);
    expect(emptyProf.json.milestones.find((m: { id: string }) => m.id === "first_paper").earned).toBe(false);

    // Create 3 released papers (explicit topic + inferred topic from title) AND 1 UNPUBLISHED future paper
    const past1 = "2026-01-10T09:00";
    const past2 = "2026-01-17T09:00";
    const past3 = "2026-01-24T09:00";
    const futureRelease = "2027-06-15T09:00";

    const p1 = await webPost(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Paper 01 — Definite Integration",
        topic: "Integration",
        assessment_window: "Term 1",
        max_marks: 100,
        paper_pdf: makeMinimalPdfBase64("P1"),
        paper_filename: "p1.pdf",
        paper_release_at: past1,
      },
      ownerCookie,
    );
    const p2 = await webPost(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Paper 02 — Velocity-Time Kinematics",
        // Leave topic blank to verify deterministic title-based classification -> "Kinematics"
        assessment_window: "Term 1",
        max_marks: 100,
        paper_pdf: makeMinimalPdfBase64("P2"),
        paper_filename: "p2.pdf",
        paper_release_at: past2,
      },
      ownerCookie,
    );
    const p3 = await webPost(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Paper 03 — Vectors & Dot Product",
        topic: "Vectors",
        assessment_window: "Term 1",
        max_marks: 50,
        paper_pdf: makeMinimalPdfBase64("P3"),
        paper_filename: "p3.pdf",
        paper_release_at: past3,
      },
      ownerCookie,
    );
    const pFuture = await webPost(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Unpublished Term Exam — Secret Complex Numbers",
        topic: "Secret Unpublished Topic",
        assessment_window: "Term 2",
        max_marks: 100,
        paper_pdf: makeMinimalPdfBase64("PFUTURE"),
        paper_filename: "future.pdf",
        paper_release_at: futureRelease,
      },
      ownerCookie,
    );

    expect(p1.status).toBe(200);
    expect(p2.status).toBe(200);
    expect(p3.status).toBe(200);
    expect(pFuture.status).toBe(200);

    // Record marks: 1st paper 64/100 (64%), 2nd paper 78/100 (78%), 3rd paper 44/50 (88%),
    // PLUS a 99/100 mark on the UNPUBLISHED future paper!
    expect(
      (await webPost("mark-save", { paper: p1.json.id, student_login: "IA-PROF-1", status: "scored", score: 64 }, ownerCookie)).status,
    ).toBe(200);

    // After only 1 released paper, topic_radar_ready must still be false even if unpublished future paper has a score!
    expect(
      (await webPost("mark-save", { paper: pFuture.json.id, student_login: "IA-PROF-1", status: "scored", score: 99 }, ownerCookie)).status,
    ).toBe(200);

    const onePaperProf = await webGet("profile-data", studentCookie);
    expect(onePaperProf.status).toBe(200);
    expect(onePaperProf.json.marks.length).toBe(1);
    expect(onePaperProf.json.topic_radar_ready).toBe(false);
    expect(
      onePaperProf.json.topic_accuracy.some((t: { topic: string }) => t.topic === "Secret Unpublished Topic"),
    ).toBe(false);
    // 99% on unpublished future paper must NOT unlock the 75%+ distinction milestone!
    expect(
      onePaperProf.json.milestones.find((m: { id: string }) => m.id === "high_distinction").earned,
    ).toBe(false);

    // Now score 2nd and 3rd released papers
    expect(
      (await webPost("mark-save", { paper: p2.json.id, student_login: "IA-PROF-1", status: "scored", score: 78 }, ownerCookie)).status,
    ).toBe(200);
    expect(
      (await webPost("mark-save", { paper: p3.json.id, student_login: "IA-PROF-1", status: "scored", score: 44 }, ownerCookie)).status,
    ).toBe(200);

    // Also create a community post + worked reply by IA-PROF-1 and endorse it -> unlocks endorsed_helper
    const postRes = await mobilePost(
      "post-create",
      {
        kind: "question",
        audience: "academy",
        topic: "Integration",
        language: "en",
        title: "Area check",
        body: "Find $\\int_0^1 x^2 dx$.",
      },
      otherToken,
    );
    expect(postRes.status).toBe(200);
    const repRes = await mobilePost(
      "reply-create",
      {
        post: postRes.json.id,
        body: "Step 1: $\\left[\\frac{x^3}{3}\\right]_0^1 = \\frac{1}{3}$.",
        language: "en",
        is_worked_solution: true,
      },
      studentToken,
    );
    expect(repRes.status).toBe(200);
    expect(
      (await webPost("reply-endorse", { id: repRes.json.id, endorse: true }, ownerCookie)).status,
    ).toBe(200);

    // Verify full progress summary on both web & mobile
    const profRes = await mobileGet("profile-data", studentToken);
    expect(profRes.status).toBe(200);
    expect(profRes.json.topic_radar_ready).toBe(true);
    expect(profRes.json.marks.length).toBe(3);

    // Zero leakage of unpublished future paper
    const topics = profRes.json.topic_accuracy as {
      topic: string;
      avg_pct: number;
      papers_counted: number;
      best_pct: number;
    }[];
    expect(topics.some((t) => t.topic === "Secret Unpublished Topic")).toBe(false);
    expect(topics.find((t) => t.topic === "Integration")).toMatchObject({ avg_pct: 64, papers_counted: 1 });
    expect(topics.find((t) => t.topic === "Kinematics")).toMatchObject({ avg_pct: 78, papers_counted: 1 });
    expect(topics.find((t) => t.topic === "Vectors")).toMatchObject({ avg_pct: 88, papers_counted: 1 });

    // Milestones earned accurately from released records only
    const byId = Object.fromEntries(
      (profRes.json.milestones as { id: string; earned: boolean }[]).map((m) => [m.id, m.earned]),
    );
    expect(byId["first_paper"]).toBe(true);
    expect(byId["steady_momentum"]).toBe(true);
    expect(byId["rising_curve"]).toBe(true);
    expect(byId["high_distinction"]).toBe(true);
    expect(byId["topic_explorer"]).toBe(true);
    expect(byId["endorsed_helper"]).toBe(true);
  });

  it("2. Persists mobile avatar & cover upload and serves identical private image bytes across mobile Bearer and web cookie sessions", async () => {
    const avatarPng = makePngBytes(38, 128, 214);
    const coverPng = makePngBytes(18, 42, 74);
    const avatarSha = createHash("sha256").update(avatarPng).digest("hex");
    const coverSha = createHash("sha256").update(coverPng).digest("hex");

    // Upload avatar and cover from mobile Bearer session
    const upAvatar = await mobilePost(
      "profile-image-upload",
      { kind: "avatar", image: avatarPng.toString("base64"), mime: "image/png" },
      studentToken,
    );
    expect(upAvatar.status).toBe(200);

    const upCover = await mobilePost(
      "profile-image-upload",
      { kind: "cover", image: coverPng.toString("base64"), mime: "image/png" },
      studentToken,
    );
    expect(upCover.status).toBe(200);

    // Both web and mobile profile-data show has_avatar=true, has_cover=true
    const webProf = await webGet("profile-data", studentCookie);
    expect(webProf.json.profile.has_avatar).toBe(true);
    expect(webProf.json.profile.has_cover).toBe(true);

    const mobProf = await mobileGet("profile-data", studentToken);
    expect(mobProf.json.profile.has_avatar).toBe(true);
    expect(mobProf.json.profile.has_cover).toBe(true);

    // Fetch avatar via mobile Bearer and web cookie -> identical SHA-256 bytes and no-store
    const mobAvatar = await mobileGet("profile-image/avatar", studentToken);
    expect(mobAvatar.status).toBe(200);
    expect(mobAvatar.res.headers.get("content-type")).toBe("image/png");
    expect(mobAvatar.res.headers.get("cache-control")).toContain("no-store");
    expect(createHash("sha256").update(mobAvatar.bytes!).digest("hex")).toBe(avatarSha);

    const webAvatar = await webGet("profile-image/avatar", studentCookie);
    expect(webAvatar.status).toBe(200);
    expect(createHash("sha256").update(webAvatar.bytes!).digest("hex")).toBe(avatarSha);

    const webCover = await webGet("profile-image/cover", studentCookie);
    expect(webCover.status).toBe(200);
    expect(createHash("sha256").update(webCover.bytes!).digest("hex")).toBe(coverSha);

    // Another student does NOT see IA-PROF-1's avatar (gets 404 for their own empty slot), and unauthenticated gets 401
    expect((await mobileGet("profile-image/avatar", otherToken)).status).toBe(404);
    expect((await webGet("profile-image/avatar")).status).toBe(401);
  });

  it("3. Records mixed-topic marks, aggregates weighted accuracy, audits corrections, preserves CSV/single-topic marks, and never infers from unbroken mixed totals", async () => {
    const passHash = await passwordHash("MixedTopicPass2026!");
    await sql`
      insert into account(role, login, name, email, password, secret, verified)
      values('student', 'IA-MIXED-1', 'Sahan Fernando', 'sahan@local.test', ${passHash}, null, true)
    `;
    const [stMixed] = await sql`select id from account where login = 'IA-MIXED-1'`;
    const [owner] = await sql`select id from account where login = 'OWNER'`;
    await sql`
      insert into paper_batch_access(student, paper_batch, status, reviewer, reviewed)
      values(${stMixed?.["id"]}, ${batchId}, 'approved', ${owner?.["id"]}, now())
    `;

    const mixedWeb = await webPost("login", { login: "IA-MIXED-1", password: "MixedTopicPass2026!" });
    expect(mixedWeb.status).toBe(200);
    const mixedCookie = cookieFrom(mixedWeb.res);

    const mixedMob = await mobilePost("login", { login: "IA-MIXED-1", password: "MixedTopicPass2026!" });
    expect(mixedMob.status).toBe(200);
    const mixedToken = String(mixedMob.json.token);

    // 1. Unbroken mixed-paper total MUST NOT infer any topic accuracy
    const pUnbroken = await webPost(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Term 1 Full Model Paper (Mechanics & Calculus)",
        topic: "",
        assessment_window: "Term 1",
        max_marks: 100,
        paper_pdf: makeMinimalPdfBase64("UNBROKEN"),
        paper_filename: "unbroken.pdf",
        paper_release_at: "2026-02-01T09:00",
      },
      ownerCookie,
    );
    expect(pUnbroken.status).toBe(200);
    expect(
      (
        await webPost(
          "mark-save",
          { paper: pUnbroken.json.id, student_login: "IA-MIXED-1", status: "scored", score: 70 },
          ownerCookie,
        )
      ).status,
    ).toBe(200);

    const unbrokenProf = await webGet("profile-data", mixedCookie);
    expect(unbrokenProf.status).toBe(200);
    expect(unbrokenProf.json.topic_accuracy).toEqual([]);
    expect(unbrokenProf.json.topic_radar_ready).toBe(false);

    // 2. Acceptance test: Paper A (Mechanics 8/10, Calculus 6/20) & Paper B (Mechanics 12/30)
    const paperA = await webPost(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Paper A — Mixed Paper",
        topic: "Mixed",
        assessment_window: "Term 1",
        max_marks: 30,
        paper_pdf: makeMinimalPdfBase64("PA"),
        paper_filename: "paper-a.pdf",
        paper_release_at: "2026-02-05T09:00",
      },
      ownerCookie,
    );
    const paperB = await webPost(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Paper B — Mixed Assessment",
        topic: "Mixed",
        assessment_window: "Term 1",
        max_marks: 30,
        paper_pdf: makeMinimalPdfBase64("PB"),
        paper_filename: "paper-b.pdf",
        paper_release_at: "2026-02-10T09:00",
      },
      ownerCookie,
    );
    const paperUnpublished = await webPost(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Paper Future — Unpublished Mixed",
        topic: "Mixed",
        assessment_window: "Term 2",
        max_marks: 40,
        paper_pdf: makeMinimalPdfBase64("PFUT"),
        paper_filename: "paper-fut.pdf",
        paper_release_at: "2027-07-01T09:00",
      },
      ownerCookie,
    );
    expect(paperA.status).toBe(200);
    expect(paperB.status).toBe(200);
    expect(paperUnpublished.status).toBe(200);

    // Paper A: 8/10 Mechanics + 6/20 Calculus (score auto-computed = 14)
    expect(
      (
        await webPost(
          "mark-save",
          {
            paper: paperA.json.id,
            student_login: "IA-MIXED-1",
            status: "scored",
            topic_marks: [
              { topic: "Mechanics", earned: 8, available: 10 },
              { topic: "Calculus", earned: 6, available: 20 },
            ],
          },
          ownerCookie,
        )
      ).status,
    ).toBe(200);

    // Paper B: 12/30 Mechanics
    expect(
      (
        await webPost(
          "mark-save",
          {
            paper: paperB.json.id,
            student_login: "IA-MIXED-1",
            status: "scored",
            score: 12,
            topic_marks: [{ topic: "Mechanics", earned: 12, available: 30 }],
          },
          ownerCookie,
        )
      ).status,
    ).toBe(200);

    // Unpublished future paper with Mechanics 38/40 must NEVER leak into profile accuracy
    expect(
      (
        await webPost(
          "mark-save",
          {
            paper: paperUnpublished.json.id,
            student_login: "IA-MIXED-1",
            status: "scored",
            score: 38,
            topic_marks: [{ topic: "Mechanics", earned: 38, available: 40 }],
          },
          ownerCookie,
        )
      ).status,
    ).toBe(200);

    const beforeWeb = await webGet("profile-data", mixedCookie);
    const beforeMob = await mobileGet("profile-data", mixedToken);
    expect(beforeWeb.status).toBe(200);
    expect(beforeMob.status).toBe(200);
    expect(beforeWeb.json.topic_accuracy).toEqual(beforeMob.json.topic_accuracy);
    expect(beforeWeb.json.topic_radar_ready).toBe(true);

    const mechBefore = beforeWeb.json.topic_accuracy.find((t: { topic: string }) => t.topic === "Mechanics");
    const calcBefore = beforeWeb.json.topic_accuracy.find((t: { topic: string }) => t.topic === "Calculus");
    expect(mechBefore).toMatchObject({ earned_total: 20, available_total: 40, avg_pct: 50, papers_counted: 2 });
    expect(calcBefore).toMatchObject({ earned_total: 6, available_total: 20, avg_pct: 30, papers_counted: 1 });

    // 3. Correct Paper B to 15/30: missing reason rejected (400), with reason succeeds (200)
    const noReason = await webPost(
      "mark-save",
      {
        paper: paperB.json.id,
        student_login: "IA-MIXED-1",
        status: "scored",
        score: 15,
        topic_marks: [{ topic: "Mechanics", earned: 15, available: 30 }],
      },
      ownerCookie,
    );
    expect(noReason.status).toBe(400);
    expect(noReason.json.error).toBe("reason");

    const corrected = await webPost(
      "mark-save",
      {
        paper: paperB.json.id,
        student_login: "IA-MIXED-1",
        status: "scored",
        score: 15,
        topic_marks: [{ topic: "Mechanics", earned: 15, available: 30 }],
        reason: "Re-marked Q3 force diagram",
      },
      ownerCookie,
    );
    expect(corrected.status).toBe(200);

    const afterWeb = await webGet("profile-data", mixedCookie);
    const afterMob = await mobileGet("profile-data", mixedToken);
    expect(afterWeb.json.topic_accuracy).toEqual(afterMob.json.topic_accuracy);

    const mechAfter = afterWeb.json.topic_accuracy.find((t: { topic: string }) => t.topic === "Mechanics");
    const calcAfter = afterWeb.json.topic_accuracy.find((t: { topic: string }) => t.topic === "Calculus");
    expect(mechAfter).toMatchObject({ earned_total: 23, available_total: 40, avg_pct: 57.5, papers_counted: 2 });
    expect(calcAfter).toMatchObject({ earned_total: 6, available_total: 20, avg_pct: 30, papers_counted: 1 });

    // Verify correction audit history records old_topics & new_topics
    const adminData = await webGet("admin-papers-data", ownerCookie);
    const histEntry = adminData.json.markHistory.find(
      (h: { student_login: string; paper: number; reason: string }) =>
        h.student_login === "IA-MIXED-1" && h.paper === paperB.json.id && h.reason === "Re-marked Q3 force diagram",
    );
    expect(histEntry).toBeTruthy();
    expect(histEntry.old_score).toBe(12);
    expect(histEntry.new_score).toBe(15);
    expect(histEntry.old_topics).toEqual([{ topic: "Mechanics", earned: 12, available: 30 }]);
    expect(histEntry.new_topics).toEqual([{ topic: "Mechanics", earned: 15, available: 30 }]);

    // 4. Legacy CSV import & genuinely single-topic paper continue working seamlessly
    const paperSingle = await webPost(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Paper C — Trig Identities",
        topic: "Trigonometry",
        assessment_window: "Term 1",
        max_marks: 50,
        paper_pdf: makeMinimalPdfBase64("PC"),
        paper_filename: "paper-c.pdf",
        paper_release_at: "2026-02-15T09:00",
      },
      ownerCookie,
    );
    expect(paperSingle.status).toBe(200);
    const csv = "IA-MIXED-1,scored,40,Strong trig identities";
    expect((await webPost("marks-csv-preview", { paper: paperSingle.json.id, csv }, ownerCookie)).status).toBe(200);
    expect((await webPost("marks-csv-commit", { paper: paperSingle.json.id, csv }, ownerCookie)).status).toBe(200);

    const finalProf = await webGet("profile-data", mixedCookie);
    const trig = finalProf.json.topic_accuracy.find((t: { topic: string }) => t.topic === "Trigonometry");
    expect(trig).toMatchObject({ earned_total: 40, available_total: 50, avg_pct: 80, papers_counted: 1 });
    // Paper A & Paper B mixed topics remain unaffected
    expect(
      finalProf.json.topic_accuracy.find((t: { topic: string }) => t.topic === "Mechanics"),
    ).toMatchObject({ earned_total: 23, available_total: 40, avg_pct: 57.5 });
  });
});
