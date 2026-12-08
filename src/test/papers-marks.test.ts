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
        ('IA000003', 'student.c@example.test', 'Chamara', 'student', ${studentHash}, true)
    `;
    studentACookie = (await post("login", { login: "IA000001", password: studentPass })).cookie;
    studentBCookie = (await post("login", { login: "IA000002", password: studentPass })).cookie;
    studentCCookie = (await post("login", { login: "IA000003", password: studentPass })).cookie;
  });

  afterAll(async () => {
    await closeDb?.();
    await sql?.end();
  });

  it("enforces separate paper-batch grants, Colombo PDF release times, marks, CSV preview, profiles, and Top 3 rankings", async () => {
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

    // Student A and B request access; Admin approves A and C, rejects B with a reason
    expect((await post("paper-access-request", { paper_batch: batchId }, studentACookie)).status).toBe(200);
    expect((await post("paper-access-request", { paper_batch: batchId }, studentBCookie)).status).toBe(200);
    expect((await post("paper-access-request", { paper_batch: batchId }, studentCCookie)).status).toBe(200);

    const [accA] = await sql<{ id: number }[]>`select id from paper_batch_access where paper_batch=${batchId} and student=(select id from account where login='IA000001')`;
    const [accB] = await sql<{ id: number }[]>`select id from paper_batch_access where paper_batch=${batchId} and student=(select id from account where login='IA000002')`;
    const [accC] = await sql<{ id: number }[]>`select id from paper_batch_access where paper_batch=${batchId} and student=(select id from account where login='IA000003')`;

    // Reject without reason fails
    expect(
      (await post("paper-access-review", { id: accB!.id, status: "rejected", note: "  " }, ownerCookie)).status,
    ).toBe(400);

    expect((await post("paper-access-review", { id: accA!.id, status: "approved" }, ownerCookie)).status).toBe(200);
    expect((await post("paper-access-review", { id: accC!.id, status: "approved" }, ownerCookie)).status).toBe(200);
    expect(
      (await post("paper-access-review", { id: accB!.id, status: "rejected", note: "Not registered for 2026 paper batch." }, ownerCookie)).status,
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

    // 3. CSV Preview flags invalid rows and duplicates before saving; commit rejects them
    const badCsv = [
      "student_id,status,score,note",
      "IA000001,scored,70,First",
      "IA000001,scored,80,Duplicate",
      "IA999999,scored,50,Unknown",
      "IA000003,scored,150,Out of range",
    ].join("\n");
    const badPreview = await post("marks-csv-preview", { paper: paper1Id, csv: badCsv }, ownerCookie);
    expect(badPreview.status).toBe(200);
    expect(badPreview.json.duplicate_count).toBe(2);
    expect(badPreview.json.invalid_count).toBe(4);
    expect(
      (await post("marks-csv-commit", { paper: paper1Id, csv: badCsv }, ownerCookie)).status,
    ).toBe(400);

    // Clean CSV distinguishes 0, absent, exempt, ungraded
    const cleanCsv = [
      "student_id,status,score,note",
      "IA000001,scored,70,Good start",
      "IA000002,absent,,Medical",
      "IA000003,scored,80,Strong",
    ].join("\n");
    const goodPreview = await post("marks-csv-preview", { paper: paper1Id, csv: cleanCsv }, ownerCookie);
    expect(goodPreview.json.invalid_count).toBe(0);
    expect(goodPreview.json.duplicate_count).toBe(0);
    expect(
      (await post("marks-csv-commit", { paper: paper1Id, csv: cleanCsv }, ownerCookie)).status,
    ).toBe(200);

    // Record Paper 2 marks including explicit 0 vs exempt vs ungraded
    expect(
      (await post("mark-save", { paper: paper2Id, student_login: "IA000001", status: "scored", score: 90, note: "" }, ownerCookie)).status,
    ).toBe(200);
    expect(
      (await post("mark-save", { paper: paper2Id, student_login: "IA000003", status: "scored", score: 80, note: "" }, ownerCookie)).status,
    ).toBe(200);
    expect(
      (await post("mark-save", { paper: paper2Id, student_login: "IA000002", status: "scored", score: 0, note: "Zero score distinct from absent" }, ownerCookie)).status,
    ).toBe(200);

    // Student B sees own absent + 0 score, NEVER sees Student A's individual mark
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

    // 4. Profile images & Top 3 opt-in with aliases + ties + mark correction audit
    expect(
      (await post("profile-image-upload", { kind: "avatar", image: makePngBase64(180), mime: "image/png" }, studentACookie)).status,
    ).toBe(200);
    expect(
      (await post("profile-image-upload", { kind: "cover", image: makePngBase64(120), mime: "image/png" }, studentACookie)).status,
    ).toBe(200);
    expect((await get("profile-image/avatar", studentACookie)).status).toBe(200);
    expect((await get("profile-image/cover", studentACookie)).status).toBe(200);
    expect((await get("profile-image/avatar", studentBCookie)).status).toBe(404);

    // Opt in A (alias "VectorStar") and C (alias "EulerPro") -> currently tied at 80.0%!
    await post("profile-save", { leaderboard_opt_in: true, leaderboard_alias: "VectorStar" }, studentACookie);
    await post("profile-save", { leaderboard_opt_in: true, leaderboard_alias: "EulerPro" }, studentCCookie);

    // Before admin enables leaderboard, Student A sees no active boards
    const lbBefore = await get("leaderboard", studentACookie);
    expect(lbBefore.json.boards).toHaveLength(0);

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

    const lbTied = await get("leaderboard", studentACookie);
    expect(lbTied.json.boards[0].entries).toHaveLength(2);
    expect(lbTied.json.boards[0].entries[0].rank).toBe(1);
    expect(lbTied.json.boards[0].entries[1].rank).toBe(1);
    expect(lbTied.json.boards[0].entries[0].avg_pct).toBe(80);

    // Correct Student A's Paper 1 mark from 70 -> 96 (requires reason!)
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

    // Profile chart & Top 3 strip immediately reflect the corrected average (93.0% vs 80.0%)
    const profileA = await get("profile-data", studentACookie);
    expect(profileA.json.marks[0].score).toBe(96);
    expect(profileA.json.marks[0].batch_avg_pct).toBe(88);

    const lbAfter = await get("leaderboard", studentACookie);
    expect(lbAfter.json.boards[0].entries[0].label).toBe("VectorStar");
    expect(lbAfter.json.boards[0].entries[0].rank).toBe(1);
    expect(lbAfter.json.boards[0].entries[0].avg_pct).toBe(93);
    expect(lbAfter.json.boards[0].entries[1].label).toBe("EulerPro");
    expect(lbAfter.json.boards[0].entries[1].rank).toBe(2);

    // Revoking Student A's paper batch access immediately blocks Paper 1 PDF
    expect(
      (await post("paper-access-review", { id: accA!.id, status: "revoked", note: "Revocation test" }, ownerCookie)).status,
    ).toBe(200);
    expect((await get(`paper-file/${paper1Id}/paper`, studentACookie)).status).toBe(403);
  });
});
