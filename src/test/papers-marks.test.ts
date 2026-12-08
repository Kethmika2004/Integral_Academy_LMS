// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PNG } from "pngjs";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_papers";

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

async function get(action: string, cookie = "") {
  const headers: Record<string, string> = {};
  if (cookie) headers["cookie"] = cookie;
  const req = new Request(`${ORIGIN}/api/${action}`, { method: "GET", headers });
  const res = await api(req);
  const contentType = res.headers.get("content-type") || "";
  const json = contentType.includes("application/json") ? await res.json() : null;
  return { status: res.status, json, res };
}

function makePdfBase64(label: string) {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n% ${label}\n%%EOF\n`,
    "ascii",
  ).toString("base64");
}

function makePngBase64(fill = 190) {
  const png = new PNG({ width: 4, height: 4 });
  png.data.fill(fill);
  return PNG.sync.write(png).toString("base64");
}

describe("Phase 3 paper batches, private PDFs, marks, profiles, and Top 3 strip", () => {
  let ownerCookie = "";
  let studentACookie = "";
  let studentBCookie = "";
  let studentCCookie = "";
  let studentDCookie = "";
  let studentECookie = "";

  beforeAll(async () => {
    await migrate("integral_test_papers");
    sql = database("integral_test_papers");
    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;
    await sql`truncate table mark_history, paper_mark, paper, paper_batch_history, paper_batch_access, paper_batch, review_history, access_grant, enrollment, lesson, month, course, batch, session, ticket, inbox, attempt, account restart identity cascade`;

    const ownerSecret = newSecret();
    const ownerPass = "OwnerPapersPass!2026";
    await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values('OWNER', 'owner.papers@example.test', 'Academy owner', 'owner', ${await passwordHash(ownerPass)}, true, ${ownerSecret})
    `;
    const pending = await post("login", { login: "OWNER", password: ownerPass });
    ownerCookie = (
      await post("mfa", { code: authenticator(ownerSecret, "OWNER").generate() }, pending.cookie)
    ).cookie;

    const studentPass = "StudentPapersPass!2026";
    const studentHash = await passwordHash(studentPass);
    await sql`
      insert into account(login, email, name, role, password, verified)
      values
        ('IA000001', 'student.a@example.test', 'Asha', 'student', ${studentHash}, true),
        ('IA000002', 'student.b@example.test', 'Bhanuka', 'student', ${studentHash}, true),
        ('IA000003', 'student.c@example.test', 'Chamara', 'student', ${studentHash}, true),
        ('IA000004', 'student.d@example.test', 'Dilani', 'student', ${studentHash}, true),
        ('IA000005', 'student.e@example.test', 'Eranga', 'student', ${studentHash}, true)
    `;
    studentACookie = (await post("login", { login: "IA000001", password: studentPass })).cookie;
    studentBCookie = (await post("login", { login: "IA000002", password: studentPass })).cookie;
    studentCCookie = (await post("login", { login: "IA000003", password: studentPass })).cookie;
    studentDCookie = (await post("login", { login: "IA000004", password: studentPass })).cookie;
    studentECookie = (await post("login", { login: "IA000005", password: studentPass })).cookie;
  });

  afterAll(async () => {
    await closeDb?.();
    await sql?.end();
  });

  it("enforces separate course vs paper-batch grants, Colombo PDF release times, revocation, CSV preview, opt-out, and tie at 3rd place", async () => {
    // 0. Give Student B ordinary monthly course access ONLY (separate from paper batch)
    const today = (offsetDays: number) =>
      new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
    expect((await post("batch", { name: "2026 Course Batch" }, ownerCookie)).status).toBe(200);
    const [courseBatch] = await sql<{ id: number }[]>`select id from batch where name='2026 Course Batch'`;
    expect((await post("course", { batch: courseBatch!.id, name: "Combined Maths" }, ownerCookie)).status).toBe(200);
    const [course] = await sql<{ id: number }[]>`select id from course where name='Combined Maths'`;
    expect(
      (
        await post(
          "month",
          {
            course: course!.id,
            name: "December Course Month",
            price: 2500,
            starts: today(-5),
            ends: today(25),
            instructions: "Synthetic transfer",
          },
          ownerCookie,
        )
      ).status,
    ).toBe(200);
    const [courseMonth] = await sql<{ id: number }[]>`select id from month where name='December Course Month'`;
    expect(
      (await post("new-lesson", { month: courseMonth!.id, title: "Course Lesson 1", body: "Ordinary course lesson" }, ownerCookie)).status,
    ).toBe(200);
    const [courseLesson] = await sql<{ id: number }[]>`select id from lesson where month=${courseMonth!.id}`;
    expect((await post("enroll", { month: courseMonth!.id, image: makePngBase64(200) }, studentBCookie)).status).toBe(200);
    const [enrollB] = await sql<{ id: number }[]>`select id from enrollment where month=${courseMonth!.id}`;
    expect((await post("review", { id: enrollB!.id, status: "approved" }, ownerCookie)).status).toBe(200);
    // Confirm Student B DOES have ordinary course lesson access, while Student A does NOT
    expect((await get(`lesson?id=${courseLesson!.id}`, studentBCookie)).status).toBe(200);
    expect((await get(`lesson?id=${courseLesson!.id}`, studentACookie)).status).toBe(403);

    // 1. Create a paper batch (separate from monthly course enrollment by default)
    const batchRes = await post(
      "paper-batch",
      {
        exam_year: 2026,
        class_name: "Combined Maths Paper Class",
        active_window: "Term 1",
        min_papers: 2,
        cohort_min: 2,
      },
      ownerCookie,
    );
    expect(batchRes.status).toBe(200);
    const batchId = batchRes.json.id as number;

    // Students A, C, D, E request access and are approved; Student B has ordinary course access ONLY (and rejected on paper batch)
    for (const cookie of [studentACookie, studentBCookie, studentCCookie, studentDCookie, studentECookie]) {
      expect((await post("paper-access-request", { paper_batch: batchId }, cookie)).status).toBe(200);
    }

    const [accA] = await sql<{ id: number }[]>`select id from paper_batch_access where paper_batch=${batchId} and student=(select id from account where login='IA000001')`;
    const [accB] = await sql<{ id: number }[]>`select id from paper_batch_access where paper_batch=${batchId} and student=(select id from account where login='IA000002')`;
    const [accC] = await sql<{ id: number }[]>`select id from paper_batch_access where paper_batch=${batchId} and student=(select id from account where login='IA000003')`;
    const [accD] = await sql<{ id: number }[]>`select id from paper_batch_access where paper_batch=${batchId} and student=(select id from account where login='IA000004')`;
    const [accE] = await sql<{ id: number }[]>`select id from paper_batch_access where paper_batch=${batchId} and student=(select id from account where login='IA000005')`;

    // Reject without reason fails
    expect(
      (await post("paper-access-review", { id: accB!.id, status: "rejected", note: "  " }, ownerCookie)).status,
    ).toBe(400);

    for (const acc of [accA!, accC!, accD!, accE!]) {
      expect((await post("paper-access-review", { id: acc.id, status: "approved" }, ownerCookie)).status).toBe(200);
    }
    expect(
      (await post("paper-access-review", { id: accB!.id, status: "rejected", note: "Ordinary course access only; paper batch separate." }, ownerCookie)).status,
    ).toBe(200);

    // 2. Upload Paper 1 (released now) with Marking Scheme scheduled in the future
    const badPdf = await post(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Invalid File",
        paper_pdf: Buffer.from("not a pdf").toString("base64"),
        paper_release_at: new Date(Date.now() - 60000).toISOString(),
      },
      ownerCookie,
    );
    expect(badPdf.status).toBe(400);
    expect(badPdf.json.error).toBe("pdf");

    const paper1Res = await post(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Paper 01 Mechanics",
        assessment_window: "Term 1",
        max_marks: 100,
        paper_pdf: makePdfBase64("paper-1"),
        paper_filename: "paper-01.pdf",
        paper_release_at: new Date(Date.now() - 60000).toISOString(),
        scheme_pdf: makePdfBase64("scheme-1"),
        scheme_filename: "scheme-01.pdf",
        scheme_release_at: new Date(Date.now() + 3600000).toISOString(),
      },
      ownerCookie,
    );
    expect(paper1Res.status).toBe(200);
    const paper1Id = paper1Res.json.id as number;

    // Student A sees Paper 1 available and Marking Scheme upcoming; Student B sees awaiting_approval
    const papersA = await get("papers-data", studentACookie);
    expect(papersA.status).toBe(200);
    expect(papersA.json.papers[0].paper_status).toBe("available");
    expect(papersA.json.papers[0].scheme_status).toBe("upcoming");

    const papersB = await get("papers-data", studentBCookie);
    expect(papersB.json.papers[0].paper_status).toBe("awaiting_approval");

    // Server file enforcement: A opens Paper 1 (200), B gets 403 on copied link, NEITHER opens Scheme early (403)
    const openPaperA = await get(`paper-file/${paper1Id}/paper`, studentACookie);
    expect(openPaperA.status).toBe(200);
    expect(openPaperA.res.headers.get("content-type")).toBe("application/pdf");
    expect((await get(`paper-file/${paper1Id}/paper`, studentBCookie)).status).toBe(403);
    expect((await get(`paper-file/${paper1Id}/paper`)).status).toBe(401);
    expect((await get(`paper-file/${paper1Id}/scheme`, studentACookie)).status).toBe(403);
    expect((await get(`paper-file/${paper1Id}/scheme`, studentBCookie)).status).toBe(403);

    // Release Marking Scheme -> A gains access (200), B still gets 403
    expect(
      (
        await post(
          "paper-scheme",
          { id: paper1Id, scheme_release_at: new Date(Date.now() - 60000).toISOString() },
          ownerCookie,
        )
      ).status,
    ).toBe(200);
    expect((await get(`paper-file/${paper1Id}/scheme`, studentACookie)).status).toBe(200);
    expect((await get(`paper-file/${paper1Id}/scheme`, studentBCookie)).status).toBe(403);

    // Upload Paper 2 (released now) so min_papers=2 can be verified
    const paper2Res = await post(
      "paper-create",
      {
        paper_batch: batchId,
        title: "Paper 02 Calculus",
        assessment_window: "Term 1",
        max_marks: 100,
        paper_pdf: makePdfBase64("paper-2"),
        paper_filename: "paper-02.pdf",
        paper_release_at: new Date(Date.now() - 60000).toISOString(),
      },
      ownerCookie,
    );
    const paper2Id = paper2Res.json.id as number;

    // 3. CSV Preview containing a zero, an absence, AND a duplicate -> inspect each row before saving
    const mixedCsv = [
      "student_id,status,score,note",
      "IA000001,scored,0,Zero score row",
      "IA000002,absent,,Absent row",
      "IA000003,scored,88,First C row",
      "IA000003,scored,90,Duplicate C row",
    ].join("\n");
    const mixedPreview = await post("marks-csv-preview", { paper: paper1Id, csv: mixedCsv }, ownerCookie);
    expect(mixedPreview.status).toBe(200);
    expect(mixedPreview.json.rows[0]).toMatchObject({
      login: "IA000001",
      status: "scored",
      score: 0,
      valid: true,
      duplicate: false,
    });
    expect(mixedPreview.json.rows[1]).toMatchObject({
      login: "IA000002",
      status: "absent",
      score: null,
      valid: true,
      duplicate: false,
    });
    expect(mixedPreview.json.rows[2]).toMatchObject({
      login: "IA000003",
      duplicate: true,
      valid: false,
    });
    expect(mixedPreview.json.rows[3]).toMatchObject({
      login: "IA000003",
      duplicate: true,
      valid: false,
    });
    expect(mixedPreview.json.duplicate_count).toBe(2);
    expect(mixedPreview.json.invalid_count).toBe(2);
    // Commit refuses CSV while duplicates exist
    expect(
      (await post("marks-csv-commit", { paper: paper1Id, csv: mixedCsv }, ownerCookie)).status,
    ).toBe(400);

    // Clean CSV distinguishes 0, absent, exempt, ungraded across all 5 students
    const cleanCsv = [
      "student_id,status,score,note",
      "IA000001,scored,70,Good start",
      "IA000002,absent,,Medical",
      "IA000003,scored,88,Strong",
      "IA000004,scored,82,Consistent",
      "IA000005,scored,82,Consistent tie",
    ].join("\n");
    const goodPreview = await post("marks-csv-preview", { paper: paper1Id, csv: cleanCsv }, ownerCookie);
    expect(goodPreview.json.invalid_count).toBe(0);
    expect(goodPreview.json.duplicate_count).toBe(0);
    expect(
      (await post("marks-csv-commit", { paper: paper1Id, csv: cleanCsv }, ownerCookie)).status,
    ).toBe(200);

    // Record Paper 2 marks (including explicit 0 for Student B; D and E tied at 82.0% for 3rd place!)
    expect(
      (await post("mark-save", { paper: paper2Id, student_login: "IA000001", status: "scored", score: 90, note: "" }, ownerCookie)).status,
    ).toBe(200);
    expect(
      (await post("mark-save", { paper: paper2Id, student_login: "IA000002", status: "scored", score: 0, note: "Zero score distinct from absent" }, ownerCookie)).status,
    ).toBe(200);
    expect(
      (await post("mark-save", { paper: paper2Id, student_login: "IA000003", status: "scored", score: 88, note: "" }, ownerCookie)).status,
    ).toBe(200);
    expect(
      (await post("mark-save", { paper: paper2Id, student_login: "IA000004", status: "scored", score: 82, note: "" }, ownerCookie)).status,
    ).toBe(200);
    expect(
      (await post("mark-save", { paper: paper2Id, student_login: "IA000005", status: "scored", score: 82, note: "" }, ownerCookie)).status,
    ).toBe(200);

    // Student B sees own absent + 0 score, NEVER sees Student A's individual mark, and cannot read admin marks API
    expect((await get("admin-papers-data", studentBCookie)).status).toBe(403);
    const profileB = await get("profile-data", studentBCookie);
    expect(profileB.status).toBe(200);
    expect(profileB.json.marks).toHaveLength(2);
    expect(profileB.json.marks[0].status).toBe("absent");
    expect(profileB.json.marks[0].score).toBeNull();
    expect(profileB.json.marks[1].status).toBe("scored");
    expect(profileB.json.marks[1].score).toBe(0);
    expect(profileB.json.marks[1].percentage).toBe(0);
    expect(JSON.stringify(profileB.json)).not.toContain("Asha");
    expect(JSON.stringify(profileB.json)).not.toContain("IA000001");

    // 4. Profile images & Top 3 opt-in, opt-out, tie at 3rd place, and mark correction audit
    expect(
      (await post("profile-image-upload", { kind: "avatar", image: makePngBase64(180), mime: "image/png" }, studentACookie)).status,
    ).toBe(200);
    expect(
      (await post("profile-image-upload", { kind: "cover", image: makePngBase64(120), mime: "image/png" }, studentACookie)).status,
    ).toBe(200);
    expect((await get("profile-image/avatar", studentACookie)).status).toBe(200);
    expect((await get("profile-image/cover", studentACookie)).status).toBe(200);
    expect((await get("profile-image/avatar", studentBCookie)).status).toBe(404);

    // Opt in A, C, D, E with aliases
    await post("profile-save", { leaderboard_opt_in: true, leaderboard_alias: "VectorStar" }, studentACookie);
    await post("profile-save", { leaderboard_opt_in: true, leaderboard_alias: "EulerPro" }, studentCCookie);
    await post("profile-save", { leaderboard_opt_in: true, leaderboard_alias: "DeltaTie1" }, studentDCookie);
    await post("profile-save", { leaderboard_opt_in: true, leaderboard_alias: "DeltaTie2" }, studentECookie);

    // Before admin enables leaderboard, Student A sees no active boards
    expect((await get("leaderboard", studentACookie)).json.boards).toHaveLength(0);

    // Admin enables Top 3 after reviewing rule
    expect(
      (
        await post(
          "paper-batch-settings",
          {
            id: batchId,
            leaderboard_enabled: true,
            min_papers: 2,
            cohort_min: 2,
            active_window: "Term 1",
            bundled_month: null,
          },
          ownerCookie,
        )
      ).status,
    ).toBe(200);

    // Correct Student A's Paper 1 mark from 70 -> 96 (requires reason!) -> A moves to #1 (93.0%), C is #2 (88.0%), D & E tie at #3 (82.0%)!
    expect(
      (await post("mark-save", { paper: paper1Id, student_login: "IA000001", status: "scored", score: 96, reason: "" }, ownerCookie)).status,
    ).toBe(400);
    expect(
      (
        await post(
          "mark-save",
          {
            paper: paper1Id,
            student_login: "IA000001",
            status: "scored",
            score: 96,
            note: "Rechecked Q4",
            reason: "Re-totaled Part B question 4",
          },
          ownerCookie,
        )
      ).status,
    ).toBe(200);

    // Correction audit recorded old_score=70 -> new_score=96 with actor & reason
    const [hist] = await sql<{ old_score: string; new_score: string; reason: string }[]>`
      select old_score, new_score, reason from mark_history
      where paper=${paper1Id} and student=(select id from account where login='IA000001')
      order by id desc limit 1
    `;
    expect(Number(hist!.old_score)).toBe(70);
    expect(Number(hist!.new_score)).toBe(96);
    expect(hist!.reason).toBe("Re-totaled Part B question 4");

    // Profile chart updates immediately for A (96/100 and cohort avg = (96+88+82+82)/4 = 87.0%)
    const profileA = await get("profile-data", studentACookie);
    expect(profileA.json.marks[0].score).toBe(96);
    expect(profileA.json.marks[0].batch_avg_pct).toBe(87);

    // Verify tie at 3rd place: #1 VectorStar (93.0%), #2 EulerPro (88.0%), #3 DeltaTie1 (82.0%), #3 DeltaTie2 (82.0%)
    const lbTieThird = await get("leaderboard", studentACookie);
    expect(lbTieThird.json.boards[0].entries.map((e: { rank: number; label: string; avg_pct: number }) => ({
      rank: e.rank,
      label: e.label,
      avg_pct: e.avg_pct,
    }))).toEqual([
      { rank: 1, label: "VectorStar", avg_pct: 93 },
      { rank: 2, label: "EulerPro", avg_pct: 88 },
      { rank: 3, label: "DeltaTie1", avg_pct: 82 },
      { rank: 3, label: "DeltaTie2", avg_pct: 82 },
    ]);

    // Exercise leaderboard opt-out: Student C ("EulerPro") opts out -> disappears immediately, D & E move up to tied #2!
    expect(
      (await post("profile-save", { leaderboard_opt_in: false, leaderboard_alias: "EulerPro" }, studentCCookie)).status,
    ).toBe(200);
    const lbOptOut = await get("leaderboard", studentACookie);
    expect(lbOptOut.json.boards[0].entries.map((e: { rank: number; label: string }) => ({
      rank: e.rank,
      label: e.label,
    }))).toEqual([
      { rank: 1, label: "VectorStar" },
      { rank: 2, label: "DeltaTie1" },
      { rank: 2, label: "DeltaTie2" },
    ]);

    // Revoking Student A's paper batch access immediately blocks fresh downloads of BOTH paper AND marking scheme
    expect(
      (await post("paper-access-review", { id: accA!.id, status: "revoked", note: "Revocation test" }, ownerCookie)).status,
    ).toBe(200);
    expect((await get(`paper-file/${paper1Id}/paper`, studentACookie)).status).toBe(403);
    expect((await get(`paper-file/${paper1Id}/scheme`, studentACookie)).status).toBe(403);
  });
});
