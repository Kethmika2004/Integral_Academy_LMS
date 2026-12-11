// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "pngjs";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { api, closeDb } from "../../server/api.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";
import { runBackup } from "../../scripts/backup.mjs";
import { runRestore } from "../../scripts/restore.mjs";

const DB_NAME = "integral_test_academic_v18";
const RESTORE_DB = "integral_test_academic_v18_restore";
const ORIGIN = "http://127.0.0.1:4173";

function cookieOf(res: Response) {
  return (res.headers.get("set-cookie") || "").split(";")[0] || "";
}

async function req(
  path: string,
  { method = "GET", body, cookie = "" }: { method?: string; body?: unknown; cookie?: string } = {},
) {
  const headers: Record<string, string> = {};
  if (cookie) headers["cookie"] = cookie;
  if (method === "POST") {
    headers["origin"] = ORIGIN;
    headers["content-type"] = "application/json";
  }
  const init: RequestInit = { method, headers };
  if (method === "POST") init.body = JSON.stringify(body ?? {});
  const res = await api(new Request(`${ORIGIN}/api/${path}`, init));
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, json, res };
}

function makePngBase64(fill: number) {
  const png = new PNG({ width: 12, height: 12 });
  png.data.fill(fill);
  return PNG.sync.write(png).toString("base64");
}

function tinyPdfBase64(label = "Integral") {
  return Buffer.from(`%PDF-1.4\n% ${label}\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n`, "utf8").toString("base64");
}

describe("Academic Learning Experience Redesign (v18) — Enrollments, Classrooms, Papers, Quizzes & Assignments", () => {
  let ownerCookie = "";
  let studentCookie = "";
  let otherCookie = "";
  let studentId = "";

  let theoryDecMonthId = 0;
  let theoryJanMonthId = 0;
  let paperBatch2027Id = 0;
  let paperDecMonthId = 0;
  let resourceId = 0;

  beforeAll(async () => {
    const adminSql = database("postgres");
    try {
      await adminSql.unsafe(`DROP DATABASE IF EXISTS "${DB_NAME}" WITH (FORCE)`);
      await adminSql.unsafe(`DROP DATABASE IF EXISTS "${RESTORE_DB}" WITH (FORCE)`);
    } finally {
      await adminSql.end();
    }
    process.env["IA_PG_DATABASE"] = DB_NAME;
    await migrate(DB_NAME);

    const sql = database(DB_NAME);
    try {
      const ownerSecret = newSecret();
      const ownerPass = await passwordHash("OwnerStrong#2027");
      const sPass = await passwordHash("StudentStrong#2027");
      await sql`
        insert into account(login, name, email, role, password, verified, secret)
        values('OWNER-AC', 'Academy Owner', 'owner.ac@test.local', 'owner', ${ownerPass}, true, ${ownerSecret})
      `;
      const [s1] = await sql`
        insert into account(login, name, email, role, password, verified, batch_label, exam_year)
        values('IA-2027-7001', 'Nimali Perera', 'nimali@test.local', 'student', ${sPass}, true, '2027 A/L', 2027)
        returning id
      `;
      await sql`
        insert into account(login, name, email, role, password, verified, batch_label, exam_year)
        values('IA-2027-7002', 'Sahan Bandara', 'sahan@test.local', 'student', ${sPass}, true, '2027 A/L', 2027)
      `;
      studentId = String(s1!["id"]);

      const loginOwner = await req("login", { method: "POST", body: { login: "OWNER-AC", password: "OwnerStrong#2027" } });
      const mfaCode = authenticator(ownerSecret, "OWNER-AC").generate();
      const mfaRes = await req("mfa", { method: "POST", cookie: cookieOf(loginOwner.res), body: { code: mfaCode } });
      ownerCookie = cookieOf(mfaRes.res);

      const loginS1 = await req("login", { method: "POST", body: { login: "IA-2027-7001", password: "StudentStrong#2027" } });
      studentCookie = cookieOf(loginS1.res);

      const loginS2 = await req("login", { method: "POST", body: { login: "IA-2027-7002", password: "StudentStrong#2027" } });
      otherCookie = cookieOf(loginS2.res);
    } finally {
      await sql.end();
    }
  }, 30000);

  afterAll(async () => {
    await closeDb();
    const adminSql = database("postgres");
    try {
      await adminSql.unsafe(`DROP DATABASE IF EXISTS "${DB_NAME}" WITH (FORCE)`);
      await adminSql.unsafe(`DROP DATABASE IF EXISTS "${RESTORE_DB}" WITH (FORCE)`);
    } finally {
      await adminSql.end();
    }
  });

  it("1. Shows 4 enrollment categories, December-to-January rollover, 3-step receipt flow, replacement request, approval, classroom access & immediate revocation", async () => {
    // Setup batch, course, Dec 2026 & Jan 2027 theory offerings + 2027 Paper Batch
    await req("batch", { method: "POST", cookie: ownerCookie, body: { name: "2027 A/L" } });
    const adm1 = await req("admin-data", { cookie: ownerCookie });
    const bId = adm1.json.batches[0].id;
    await req("course", { method: "POST", cookie: ownerCookie, body: { batch: bId, name: "2027 A/L Theory" } });
    const adm2 = await req("admin-data", { cookie: ownerCookie });
    const cId = adm2.json.courses[0].id;

    const pbRes = await req("paper-batch", {
      method: "POST",
      cookie: ownerCookie,
      body: { exam_year: 2027, class_name: "Paper Batch", title: "2027 A/L Paper Batch", active_window: "2026-T3", min_papers: 1, cohort_min: 2 },
    });
    paperBatch2027Id = pbRes.json.id;

    const decRes = await req("month-save", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        course: cId,
        name: "December 2026",
        price: 3500,
        starts: "2026-12-01",
        ends: "2027-01-31",
        category_key: "2027-theory",
        exam_year: 2027,
        calendar_year: 2026,
        month_number: 12,
        course_type: "theory",
        schedule_summary: "Friday 5.00 p.m. – 9.00 p.m.",
      },
    });
    theoryDecMonthId = decRes.json.id;

    const janRes = await req("month-save", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        course: cId,
        name: "January 2027",
        price: 3500,
        starts: "2027-01-01",
        ends: "2027-02-28",
        category_key: "2027-theory",
        exam_year: 2027,
        calendar_year: 2027,
        month_number: 1,
        course_type: "theory",
      },
    });
    theoryJanMonthId = janRes.json.id;

    const paperMonthRes = await req("month-save", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        course: cId,
        name: "Paper Batch December 2026",
        price: 2500,
        starts: "2026-12-01",
        ends: "2027-01-31",
        category_key: "2027-paper",
        exam_year: 2027,
        calendar_year: 2026,
        month_number: 12,
        course_type: "paper",
        linked_paper_batch: paperBatch2027Id,
      },
    });
    paperDecMonthId = paperMonthRes.json.id;

    // Upload a Tute PDF into Dec 2026 Theory classroom
    const tuteRes = await req("class-resource-create", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        month: theoryDecMonthId,
        kind: "tute",
        title: "Integration Tute 01",
        topic: "Integration",
        file_data: tinyPdfBase64("Tute01"),
        file_filename: "tute01.pdf",
      },
    });
    resourceId = tuteRes.json.id;

    // 1) Student sees all 4 categories + Dec 2026 & Jan 2027 rollover offerings
    const cat = await req("enrollment-catalog", { cookie: studentCookie });
    expect(cat.status).toBe(200);
    expect(cat.json.categories).toHaveLength(4);
    expect(cat.json.offerings.some((o: any) => o.id === theoryDecMonthId && o.calendar_year === 2026 && o.month_number === 12)).toBe(true);
    expect(cat.json.offerings.some((o: any) => o.id === theoryJanMonthId && o.calendar_year === 2027 && o.month_number === 1)).toBe(true);

    // 2) Student uploads a valid PDF receipt -> pending grants NO classroom access
    const sub = await req("enrollment-submit", {
      method: "POST",
      cookie: studentCookie,
      body: {
        month: theoryDecMonthId,
        receipt_data: tinyPdfBase64("BankSlip1"),
        receipt_filename: "bank-slip.pdf",
        payment_date: "2026-12-11",
        amount_paid: 3500,
        bank_reference: "BOC-99881",
        client_request_id: "req-idemp-1",
      },
    });
    expect(sub.status).toBe(200);
    expect(sub.json.reference_code).toMatch(/^ENR-/);
    expect((await req(`classroom-data?month=${theoryDecMonthId}`, { cookie: studentCookie })).status).toBe(403);
    expect((await req(`class-resource/${resourceId}`, { cookie: studentCookie })).status).toBe(403);

    // 3) Admin requests replacement receipt -> Student replaces with PNG -> Admin approves
    expect(
      (await req("enrollment-review-v2", { method: "POST", cookie: ownerCookie, body: { id: sub.json.id, status: "requested", note: "Upload clearer receipt" } })).status,
    ).toBe(200);
    expect(
      (await req("enrollment-replace", { method: "POST", cookie: studentCookie, body: { id: sub.json.id, receipt_data: makePngBase64(140), receipt_filename: "clear-slip.png" } })).status,
    ).toBe(200);
    expect(
      (await req("enrollment-review-v2", { method: "POST", cookie: ownerCookie, body: { id: sub.json.id, status: "approved" } })).status,
    ).toBe(200);

    // 4) Approved class appears in My Classes, classroom & Tute PDF unlock, OTHER student remains blocked
    const myClasses = await req("my-classes", { cookie: studentCookie });
    expect(myClasses.json.classes.some((c: any) => c.id === theoryDecMonthId)).toBe(true);
    expect((await req(`classroom-data?month=${theoryDecMonthId}`, { cookie: studentCookie })).status).toBe(200);
    expect((await req(`class-resource/${resourceId}`, { cookie: studentCookie })).status).toBe(200);
    expect((await req(`class-resource/${resourceId}`, { cookie: otherCookie })).status).toBe(403);

    // 5) Theory enrollment MUST NOT unlock separate Paper Batch!
    const papersBefore = await req("papers-overview", { cookie: studentCookie });
    expect(papersBefore.json.batches[0].status).toBe("none");

    // 6) Revocation immediately blocks protected classroom & resources
    expect(
      (await req("enrollment-review-v2", { method: "POST", cookie: ownerCookie, body: { id: sub.json.id, status: "revoked", note: "Test revoke" } })).status,
    ).toBe(200);
    expect((await req(`classroom-data?month=${theoryDecMonthId}`, { cookie: studentCookie })).status).toBe(403);
    expect((await req(`class-resource/${resourceId}`, { cookie: studentCookie })).status).toBe(403);

    // Re-grant theory access for subsequent tests
    const sql = database(DB_NAME);
    try {
      await sql`update access_grant set revoked = false where student = ${Number(studentId)} and month = ${theoryDecMonthId}`;
    } finally {
      await sql.end();
    }
  });

  it("2. Unlocks Paper Batch via paper enrollment, formats dynamic paper numbers (01, 05, 10), and protects unreleased marking schemes", async () => {
    // Enroll in linked Paper Batch month & approve
    const pSub = await req("enrollment-submit", {
      method: "POST",
      cookie: studentCookie,
      body: {
        month: paperDecMonthId,
        receipt_data: makePngBase64(200),
        receipt_filename: "paper-slip.png",
        amount_paid: 2500,
      },
    });
    expect(pSub.status).toBe(200);
    expect(
      (await req("enrollment-review-v2", { method: "POST", cookie: ownerCookie, body: { id: pSub.json.id, status: "approved" } })).status,
    ).toBe(200);

    // Create papers #1, #5, #10 with #1 scheme in the FUTURE (unreleased)
    const p1 = await req("paper-create", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        paper_batch: paperBatch2027Id,
        paper_number: 1,
        paper_type: "Combined Mathematics",
        duration_minutes: 190,
        title: "First Term Test",
        assessment_window: "2026-T3",
        max_marks: 100,
        paper_release_at: "2025-01-01T00:00:00Z",
        paper_filename: "p01.pdf",
        paper_pdf: tinyPdfBase64("Paper01"),
        scheme_release_at: "2030-01-01T00:00:00Z",
        scheme_filename: "s01.pdf",
        scheme_pdf: tinyPdfBase64("Scheme01"),
      },
    });
    const p5 = await req("paper-create", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        paper_batch: paperBatch2027Id,
        paper_number: 5,
        title: "Mechanics Mock",
        assessment_window: "2026-T3",
        max_marks: 100,
        paper_release_at: "2025-01-01T00:00:00Z",
        paper_filename: "p05.pdf",
        paper_pdf: tinyPdfBase64("Paper05"),
      },
    });
    const p10 = await req("paper-create", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        paper_batch: paperBatch2027Id,
        paper_number: 10,
        title: "Final Revision Paper",
        assessment_window: "2026-T3",
        max_marks: 100,
        paper_release_at: "2025-01-01T00:00:00Z",
        paper_filename: "p10.pdf",
        paper_pdf: tinyPdfBase64("Paper10"),
      },
    });
    expect(p1.status).toBe(200);
    expect(p5.status).toBe(200);
    expect(p10.status).toBe(200);

    const ov = await req("papers-overview", { cookie: studentCookie });
    expect(ov.json.batches[0].status).toBe("approved");
    expect(ov.json.papers.map((x: any) => x.paper_number_label)).toEqual(["01", "05", "10"]);
    expect(ov.json.papers[0].scheme_status).toBe("upcoming");

    // Approved student can read Paper 01 PDF, CANNOT read unreleased Marking Scheme!
    expect((await req(`paper-file/${p1.json.id}/paper`, { cookie: studentCookie })).status).toBe(200);
    expect((await req(`paper-file/${p1.json.id}/scheme`, { cookie: studentCookie })).status).toBe(403);
    expect((await req(`paper-file/${p1.json.id}/paper`, { cookie: otherCookie })).status).toBe(403);
  });

  it("3. Runs password-protected manual-start quiz, hides answer keys, enforces server deadline/auto-submit, grades assignments privately, and preserves v18 across backup/restore", async () => {
    const qRes = await req("quiz-save-full", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        title: "Timed Integration Quiz",
        month: theoryDecMonthId,
        batch_label: "2027 A/L Theory",
        topic: "Integration",
        max_marks: 20,
        pass_marks: 10,
        duration_minutes: 20,
        max_attempts: 1,
        password_required: true,
        password: "SECRET-MATH-2027",
        manual_start: true,
        published: true,
        show_results_immediately: false,
        questions: [
          { id: "q1", type: "mcq_single", prompt: "Evaluate $\\int_0^1 2x\\,dx$", marks: 10, options: ["1", "2", "3"], correct_answer: "1" },
          { id: "q2", type: "exact_math", prompt: "Exact value of $\\int_0^1 x^2\\,dx$", marks: 10, correct_answer: "1/3" },
        ],
      },
    });
    expect(qRes.status).toBe(200);
    const quizId = qRes.json.id;

    // Manual start blocks student until teacher starts
    const dashBefore = await req("assessments-dashboard", { cookie: studentCookie });
    expect(JSON.stringify(dashBefore.json)).not.toContain("SECRET-MATH-2027");
    expect(JSON.stringify(dashBefore.json)).not.toContain("correct_answer");
    expect(dashBefore.json.quizzes[0].status).toBe("waiting_teacher");
    expect((await req("quiz-verify-password", { method: "POST", cookie: studentCookie, body: { quiz_id: quizId, password: "SECRET-MATH-2027" } })).status).toBe(409);

    // Teacher starts quiz -> wrong password rejected (403), right password passes
    expect((await req("quiz-lifecycle", { method: "POST", cookie: ownerCookie, body: { quiz_id: quizId, op: "start" } })).status).toBe(200);
    expect((await req("quiz-verify-password", { method: "POST", cookie: studentCookie, body: { quiz_id: quizId, password: "WRONG" } })).status).toBe(403);
    expect((await req("quiz-verify-password", { method: "POST", cookie: studentCookie, body: { quiz_id: quizId, password: "SECRET-MATH-2027" } })).status).toBe(200);

    // Start official attempt -> verify answer keys absent -> autosave survives reload
    const startRes = await req("quiz-attempt-start", { method: "POST", cookie: studentCookie, body: { quiz_id: quizId, password: "SECRET-MATH-2027" } });
    expect(startRes.status).toBe(200);
    const attemptId = startRes.json.attempt_id;

    const getAtt = await req(`quiz-attempt-get?attempt_id=${attemptId}`, { cookie: studentCookie });
    expect(JSON.stringify(getAtt.json)).not.toContain("correct_answer");
    expect(getAtt.json.attempt.remaining_seconds).toBeGreaterThan(1000);

    const saveRes = await req("quiz-attempt-autosave", {
      method: "POST",
      cookie: studentCookie,
      body: { attempt_id: attemptId, version: 1, answers: { q1: "1", q2: "1/3" }, flagged: ["q2"] },
    });
    expect(saveRes.status).toBe(200);
    expect(saveRes.json.version).toBe(2);

    // Simulate expired server deadline -> autosave triggers auto-submit & blocks further edits!
    const sql = database(DB_NAME);
    try {
      await sql`update quiz_attempt set deadline_at = now() - interval '5 seconds' where id = ${attemptId}`;
    } finally {
      await sql.end();
    }
    const lateSave = await req("quiz-attempt-autosave", {
      method: "POST",
      cookie: studentCookie,
      body: { attempt_id: attemptId, version: 2, answers: { q1: "2", q2: "999" }, flagged: [] },
    });
    expect(lateSave.json.expired).toBe(true);
    expect(lateSave.json.status).toBe("auto_submitted");
    // Further post-deadline edits are strictly rejected
    expect((await req("quiz-attempt-autosave", { method: "POST", cookie: studentCookie, body: { attempt_id: attemptId, version: 2, answers: { q1: "2" } } })).status).toBe(409);

    // Unpublished results stay hidden until teacher publishes -> then student sees 20/20!
    const afterExp = await req(`quiz-attempt-get?attempt_id=${attemptId}`, { cookie: studentCookie });
    expect(afterExp.json.attempt.score).toBeNull();
    await req("quiz-lifecycle", { method: "POST", cookie: ownerCookie, body: { quiz_id: quizId, op: "publish_results" } });
    const afterPub = await req(`quiz-attempt-get?attempt_id=${attemptId}`, { cookie: studentCookie });
    expect(afterPub.json.attempt.score).toBe(20);

    // Assignment workflow: upload -> grade privately -> publish -> student sees grade
    const asgRes = await req("assignment-save", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        title: "Statics Worksheet 01",
        month: theoryDecMonthId,
        batch_label: "2027 A/L Theory",
        max_marks: 50,
        instructions: "Upload handwritten PDF.",
        attachment_data: tinyPdfBase64("Brief"),
        attachment_filename: "brief.pdf",
        published: true,
        results_published: false,
      },
    });
    const asgId = asgRes.json.id;
    const subAsg = await req("assignment-submit", {
      method: "POST",
      cookie: studentCookie,
      body: {
        assignment_id: asgId,
        mode: "submitted",
        note: "All 5 problems solved.",
        file_data: tinyPdfBase64("StudentWork"),
        file_filename: "work.pdf",
      },
    });
    expect(subAsg.status).toBe(200);
    expect(subAsg.json.submission.receipt_code).toMatch(/^ASG-/);

    await req("assignment-grade", {
      method: "POST",
      cookie: ownerCookie,
      body: { submission_id: subAsg.json.submission.id, score: 47, feedback: "Excellent free-body diagrams", reason: "Graded", publish_results: false },
    });
    const hiddenGrade = await req("assessments-dashboard", { cookie: studentCookie });
    expect(hiddenGrade.json.assignments[0].submission.score).toBeNull();

    await req("assignment-publish-results", { method: "POST", cookie: ownerCookie, body: { assignment_id: asgId, results_published: true } });
    const visibleGrade = await req("assessments-dashboard", { cookie: studentCookie });
    expect(visibleGrade.json.assignments[0].submission.score).toBe(47);

    // Backup & Restore v18 verification
    const tmpDir = await mkdtemp(join(tmpdir(), "ia-v18-bak-"));
    try {
      await runBackup({ outDir: tmpDir, dbName: DB_NAME });
      const res = await runRestore({ fromDir: tmpDir, dbName: RESTORE_DB, force: true });
      const counts = res.restoredCounts as Record<string, number>;
      expect(counts["class_resource"]).toBeGreaterThanOrEqual(1);
      expect(counts["quiz_attempt"]).toBeGreaterThanOrEqual(1);
      expect(counts["assignment"]).toBeGreaterThanOrEqual(1);
      expect(counts["assignment_submission"]).toBeGreaterThanOrEqual(1);
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });
});
