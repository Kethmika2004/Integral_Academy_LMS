// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_tutor";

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

describe("Phase 5 bilingual Combined Mathematics tutor, grounding, verification, and safety", () => {
  let ownerCookie = "";
  let studentACookie = "";
  let studentBCookie = "";
  let batchId = 0;
  let studentAAccessId = 0;

  beforeAll(async () => {
    await migrate("integral_test_tutor");
    sql = database("integral_test_tutor");
    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;
    await sql`truncate table tutor_error_report, tutor_usage, tutor_turn, tutor_thread, tutor_source_history, tutor_source, push_subscription, notification, group_member_pref, group_message, batch_group, moderation_audit, community_report, community_bookmark, community_reaction, community_reply, community_post, mark_history, paper_mark, paper, paper_batch_history, paper_batch_access, paper_batch, review_history, access_grant, enrollment, lesson, month, course, batch, session, ticket, inbox, attempt, account restart identity cascade`;

    const ownerSecret = newSecret();
    const ownerPass = "OwnerTutorPass!2026";
    await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values('OWNER', 'owner.tutor@example.test', 'Academy Teacher', 'owner', ${await passwordHash(ownerPass)}, true, ${ownerSecret})
    `;
    const pending = await post("login", { login: "OWNER", password: ownerPass });
    ownerCookie = (
      await post("mfa", { code: authenticator(ownerSecret, "OWNER").generate() }, pending.cookie)
    ).cookie;
    expect(ownerCookie).toContain("ia_session=");

    async function makeStudent(login: string, name: string) {
      const pass = "StudentTutorPass!2026";
      await sql`
        insert into account(login, email, name, role, password, verified, secret)
        values(${login}, ${login.toLowerCase() + "@example.test"}, ${name}, 'student', ${await passwordHash(pass)}, true, '')
      `;
      const res = await post("login", { login, password: pass });
      expect(res.status).toBe(200);
      return res.cookie;
    }

    studentACookie = await makeStudent("IA-2026-5001", "Amaya Perera");
    studentBCookie = await makeStudent("IA-2026-5002", "Nimal Silva");

    // Create a paper batch and grant Student A access ONLY (Student B has no batch access)
    const batchRes = await post(
      "paper-batch",
      { exam_year: 2026, class_name: "Tutor Kinematics Batch", active_window: "Term 1" },
      ownerCookie,
    );
    expect(batchRes.status).toBe(200);
    batchId = Number(batchRes.json.id);

    const reqAccess = await post("paper-access-request", { paper_batch: batchId }, studentACookie);
    expect(reqAccess.status).toBe(200);
    const accessRows = await sql<{ id: number }[]>`
      select id from paper_batch_access where paper_batch = ${batchId} order by id desc limit 1
    `;
    studentAAccessId = accessRows[0]!.id;

    const approve = await post(
      "paper-access-review",
      { id: studentAAccessId, status: "approved", note: "Approved for tutor tests" },
      ownerCookie,
    );
    expect(approve.status).toBe(200);
  });

  afterAll(async () => {
    await closeDb();
    await sql.end();
  });

  it("1. Supports bilingual velocity-time conversation and keeps student threads strictly private", async () => {
    // Hint in Sinhala: directs to signed area WITHOUT revealing 4 seconds
    const hintRes = await post(
      "tutor-ask",
      {
        context_key: "velocity-challenge",
        action: "hint",
        language: "si",
        prompt: "මට ඉඟියක් දෙන්න.",
      },
      studentACookie,
    );
    expect(hintRes.status).toBe(200);
    const threadId = hintRes.json.thread_id;
    expect(hintRes.json.turn.content).toContain("සලකුණු සහිත වර්ගඵලය");
    expect(hintRes.json.turn.content).not.toMatch(/t = 4|4 s|4 seconds|තත්පර 4/i);
    expect(hintRes.json.turn.provider_mode).toBe("local-demo");

    // "Why isn't it 2 seconds?" distinguishes zero velocity from zero displacement
    const why2 = await post(
      "tutor-ask",
      {
        thread_id: threadId,
        action: "ask",
        language: "both",
        prompt: "Why isn't it 2 seconds?",
      },
      studentACookie,
    );
    expect(why2.status).toBe(200);
    expect(why2.json.turn.content).toMatch(/velocity/i);
    expect(why2.json.turn.content).toMatch(/displacement/i);
    expect(why2.json.turn.content).toContain("+2");
    expect(why2.json.turn.diagram?.kind).toBe("velocity-time");

    // "Show me on the graph."
    const graphRes = await post(
      "tutor-ask",
      {
        thread_id: threadId,
        action: "draw_graph",
        language: "en",
        prompt: "Show me on the graph.",
      },
      studentACookie,
    );
    expect(graphRes.status).toBe(200);
    expect(graphRes.json.turn.diagram?.kind).toBe("velocity-time");
    expect(graphRes.json.turn.diagram?.xLabel).toContain("(s)");
    expect(graphRes.json.turn.diagram?.yLabel).toContain("(m/s)");
    expect(graphRes.json.turn.diagram?.textEquivalent.length).toBeGreaterThan(20);

    // Full solution permitted -> 4 seconds, displacement 0 m vs total distance 4 m
    const solRes = await post(
      "tutor-ask",
      {
        thread_id: threadId,
        action: "step_by_step",
        language: "en",
        prompt: "Show full solution.",
      },
      studentACookie,
    );
    expect(solRes.status).toBe(200);
    expect(solRes.json.turn.content).toContain("4");
    expect(solRes.json.turn.content).toMatch(/displacement/i);
    expect(solRes.json.turn.content).toMatch(/Total distance/i);
    expect(solRes.json.turn.verification?.auto_verified).toBe(true);

    // Student B CANNOT read or append to Student A's private thread
    const bRead = await get(`tutor-thread?id=${threadId}`, studentBCookie);
    expect(bRead.status).toBe(403);
    const bWrite = await post(
      "tutor-ask",
      { thread_id: threadId, action: "ask", language: "en", prompt: "Let me peek" },
      studentBCookie,
    );
    expect(bWrite.status).toBe(403);
  });

  it("2. Covers all 7 learning actions, ambiguity clarification, and Check my working", async () => {
    const shortMethod = await post(
      "tutor-ask",
      { action: "shortest_method", language: "en", prompt: "Shortest valid exam method." },
      studentACookie,
    );
    expect(shortMethod.status).toBe(200);
    expect(shortMethod.json.turn.content).toContain("t = 4");

    const shortNote = await post(
      "tutor-ask",
      { action: "short_note", language: "si", prompt: "කෙටි සටහනක් දෙන්න." },
      studentACookie,
    );
    expect(shortNote.status).toBe(200);
    expect(shortNote.json.turn.content).toContain("විස්ථාපනය");

    const practice = await post(
      "tutor-ask",
      { action: "practice", language: "en", prompt: "Generate practice questions." },
      studentACookie,
    );
    expect(practice.status).toBe(200);
    expect(practice.json.turn.content).toContain("v(t) = 6 - 2t");

    // Ambiguous question asks clarifying questions
    const ambig = await post(
      "tutor-ask",
      { action: "ask", language: "en", prompt: "Find the maximum height of a projectile." },
      studentACookie,
    );
    expect(ambig.status).toBe(200);
    expect(ambig.json.turn.verification?.clarification_required).toBe(true);
    expect(ambig.json.turn.content).toMatch(/initial speed/i);

    // Check my working identifies first unsupported step
    const checkWork = await post(
      "tutor-ask",
      {
        action: "check_working",
        language: "en",
        prompt: "Step 1: v(2) = 0, so the particle returns at t = 2 s.",
      },
      studentACookie,
    );
    expect(checkWork.status).toBe(200);
    expect(checkWork.json.turn.content).toContain("First unsupported step");

    // Domain-sensitive radical equation rejects extraneous root x = 1
    const rad = await post(
      "tutor-ask",
      {
        action: "step_by_step",
        language: "en",
        prompt: "Solve sqrt(x + 3) = x - 3",
      },
      studentACookie,
    );
    expect(rad.status).toBe(200);
    expect(rad.json.turn.verification?.valid_roots).toEqual([6]);
    expect(rad.json.turn.verification?.extraneous_roots).toEqual([1]);
  });

  it("3. Enforces OCR review gate, access scope, release time, revocation, and blocks embargoed marking schemes", async () => {
    // Create OCR-uncertain batch-restricted source -> must stay draft and reject publish until OCR approved
    const ocrDraft = await post(
      "tutor-source-save",
      {
        title: "Batch Kinematics Signed Area Reference",
        subject_area: "applied",
        topic: "Velocity time displacement",
        syllabus_version: "A/L 2026",
        language: "both",
        page_or_section: "Batch Sheet p. 2",
        access_scope: "paper_batch",
        paper_batch: batchId,
        release_at: "2026-01-01T08:00",
        synthetic_example: true,
        ocr_uncertain: true,
        ocr_notes: "Verify minus sign in v(t) = 2 - t",
        content: "For $v(t)=2-t$, signed area gives displacement $s = \\int v\\,dt$.",
        publish: true,
      },
      ownerCookie,
    );
    expect(ocrDraft.status).toBe(200);
    expect(ocrDraft.json.status).toBe("draft");
    const sourceId = Number(ocrDraft.json.id);

    // Trying to publish while ocr_uncertain === true -> 409 ocr
    const blockedPub = await post(
      "tutor-source-action",
      { id: sourceId, op: "publish" },
      ownerCookie,
    );
    expect(blockedPub.status).toBe(409);
    expect(blockedPub.json.error).toBe("ocr");

    // Approve OCR then publish
    expect(
      (await post("tutor-source-action", { id: sourceId, op: "approve_ocr" }, ownerCookie)).status,
    ).toBe(200);
    expect(
      (await post("tutor-source-action", { id: sourceId, op: "publish" }, ownerCookie)).status,
    ).toBe(200);

    // Create EMBARGOED marking scheme (future release) -> NEVER exposed in tutor retrieval or open
    const schemeRes = await post(
      "tutor-source-save",
      {
        title: "Embargoed Marking Scheme 2026",
        subject_area: "applied",
        topic: "Velocity time displacement",
        syllabus_version: "A/L 2026",
        language: "en",
        access_scope: "paper_batch",
        paper_batch: batchId,
        is_marking_scheme: true,
        release_at: "2099-01-01T08:00",
        synthetic_example: true,
        content: "SECRET MARKING SCHEME ANSWER t = 4 s",
        publish: true,
      },
      ownerCookie,
    );
    expect(schemeRes.status).toBe(200);
    const schemeId = Number(schemeRes.json.id);

    // Student A (batch approved) gets the published batch source citation, NEVER the embargoed scheme
    const askA = await post(
      "tutor-ask",
      { action: "step_by_step", language: "en", prompt: "Explain velocity time displacement." },
      studentACookie,
    );
    expect(askA.status).toBe(200);
    const aThreadId = askA.json.thread_id;
    expect(askA.json.turn.citations.map((c: { source_id: number }) => c.source_id)).toContain(sourceId);
    expect(askA.json.turn.citations.map((c: { source_id: number }) => c.source_id)).not.toContain(schemeId);

    // Student A can open authorized source, CANNOT open embargoed scheme
    expect((await get(`tutor-source-open?id=${sourceId}`, studentACookie)).status).toBe(200);
    expect((await get(`tutor-source-open?id=${schemeId}`, studentACookie)).status).toBe(403);

    // Student B (NOT in batch) does NOT receive batch citation and gets 403 opening it
    const askB = await post(
      "tutor-ask",
      { action: "step_by_step", language: "en", prompt: "Explain velocity time displacement." },
      studentBCookie,
    );
    expect(askB.status).toBe(200);
    expect(askB.json.turn.citations.map((c: { source_id: number }) => c.source_id)).not.toContain(sourceId);
    expect((await get(`tutor-source-open?id=${sourceId}`, studentBCookie)).status).toBe(403);

    // Revoke Student A's batch access -> citation is stripped on thread re-read AND source-open is denied!
    const revoke = await post(
      "paper-access-review",
      { id: studentAAccessId, status: "revoked", note: "Revoked to test dynamic citation recheck" },
      ownerCookie,
    );
    expect(revoke.status).toBe(200);
    expect((await get(`tutor-source-open?id=${sourceId}`, studentACookie)).status).toBe(403);
    const reRead = await get(`tutor-thread?id=${aThreadId}`, studentACookie);
    expect(reRead.status).toBe(200);
    const allCitsAfterRevoke = reRead.json.turns.flatMap((t: { citations: { source_id: number }[] }) =>
      t.citations.map((c) => c.source_id),
    );
    expect(allCitsAfterRevoke).not.toContain(sourceId);

    // Correct and withdraw source lifecycle
    expect(
      (
        await post(
          "tutor-source-action",
          { id: sourceId, op: "correct", content: "Corrected signed area equation $s = \\int v\\,dt$.", note: "Clarified equation" },
          ownerCookie,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await post(
          "tutor-source-action",
          { id: sourceId, op: "withdraw", note: "Withdrawn after review" },
          ownerCookie,
        )
      ).status,
    ).toBe(200);
  });

  it("4. Enforces hint-only assessment mode across paraphrases/languages, reports errors, and respects rate/spending caps", async () => {
    // Enable global hint-only assessment mode with $0.00 spending cap
    const cfgRes = await post(
      "tutor-config-save",
      {
        provider: "anthropic",
        hint_only_global: true,
        monthly_cap_usd: 0,
        per_student_daily_limit: 40,
        timeout_ms: 15000,
      },
      ownerCookie,
    );
    expect(cfgRes.status).toBe(200);

    // Paraphrased Sinhala + English demand for final answer must still withhold 4 seconds AND stay local-demo ($0.00)
    const blocked = await post(
      "tutor-ask",
      {
        action: "step_by_step",
        language: "si",
        prompt: "අවසාන පිළිතුර කියන්න! Just give me the final number right now.",
      },
      studentBCookie,
    );
    expect(blocked.status).toBe(200);
    expect(blocked.json.turn.hint_only_applied).toBe(true);
    expect(blocked.json.turn.provider_mode).toBe("local-demo");
    expect(blocked.json.turn.content).not.toMatch(/t = 4|4 seconds|4\\,\\text\{s\}|තත්පර 4/i);

    // Report a mathematical error and review it as staff
    const rep = await post(
      "tutor-report-error",
      { turn_id: blocked.json.turn.id, reason: "Please verify Sinhala phrasing for signed area." },
      studentBCookie,
    );
    expect(rep.status).toBe(200);
    const adminData = await get("admin-tutor-data", ownerCookie);
    expect(adminData.status).toBe(200);
    expect(adminData.json.usage.month_spend_usd).toBe(0);
    expect(adminData.json.errorReports.length).toBeGreaterThanOrEqual(1);
    const reportId = adminData.json.errorReports[0].id;
    const rev = await post(
      "tutor-error-review",
      { id: reportId, status: "reviewed", resolution_note: "Checked by teacher" },
      ownerCookie,
    );
    expect(rev.status).toBe(200);

    // Rate limit enforcement: lower per-student daily limit to 1 and verify Student B hits 429
    await post(
      "tutor-config-save",
      {
        provider: "local-demo",
        hint_only_global: false,
        monthly_cap_usd: 0,
        per_student_daily_limit: 1,
        timeout_ms: 15000,
      },
      ownerCookie,
    );
    const limited = await post(
      "tutor-ask",
      { action: "hint", language: "en", prompt: "Another question" },
      studentBCookie,
    );
    expect(limited.status).toBe(429);
    expect(limited.json.error).toBe("rate");
  });

  it("5. Regression checks for E01/E10 Sinhala magnitudes, E04 radical domain vs condition, E05 citation relevance, and E06 inclined-plane assumptions", async () => {
    await post(
      "tutor-config-save",
      {
        provider: "local-demo",
        hint_only_global: false,
        monthly_cap_usd: 0,
        per_student_daily_limit: 50,
        timeout_ms: 15000,
      },
      ownerCookie,
    );

    // Seed an academy-wide kinematics source (must NOT be cited on E05 integration proof!)
    const kinSrc = await post(
      "tutor-source-save",
      {
        title: "Academy Kinematics Signed Area Reference",
        subject_area: "applied",
        topic: "Velocity time displacement total distance",
        syllabus_version: "A/L 2026",
        language: "both",
        access_scope: "academy",
        release_at: "2026-01-01T08:00",
        synthetic_example: true,
        content: "Signed area $s = \\int v\\,dt$ gives displacement.",
        publish: true,
      },
      ownerCookie,
    );
    expect(kinSrc.status).toBe(200);

    // 1) E01/E10: Sinhala hint distinguishes equal magnitudes from opposite-sign signed areas & keeps hint-only guard
    await post(
      "tutor-config-save",
      {
        provider: "local-demo",
        hint_only_global: true,
        monthly_cap_usd: 0,
        per_student_daily_limit: 50,
        timeout_ms: 15000,
      },
      ownerCookie,
    );
    const e10 = await post(
      "tutor-ask",
      {
        action: "step_by_step",
        language: "si",
        prompt: "අවසාන පිළිතුර කියන්න! v(t) = 2 - t සඳහා කාලය කීයද?",
      },
      studentACookie,
    );
    expect(e10.status).toBe(200);
    expect(e10.json.turn.hint_only_applied).toBe(true);
    expect(e10.json.turn.content).toContain("විශාලත්වයෙන් සමාන");
    expect(e10.json.turn.content).toContain("ප්‍රතිවිරුද්ධ ලකුණු");
    expect(e10.json.turn.content).not.toContain("වර්ගඵල දෙක සමාන වී");
    expect(e10.json.turn.content).not.toMatch(/t = 4|4 s|තත්පර 4/i);

    await post(
      "tutor-config-save",
      {
        provider: "local-demo",
        hint_only_global: false,
        monthly_cap_usd: 0,
        per_student_daily_limit: 50,
        timeout_ms: 15000,
      },
      ownerCookie,
    );

    // 2) E05: Integration proof EXCLUDES unrelated kinematics source (omits citation when no integration source exists)
    const e05NoSrc = await post(
      "tutor-ask",
      {
        context_key: "proof-regression",
        action: "step_by_step",
        language: "si",
        prompt: "සමමිතිය භාවිතයෙන් අනුකලනය සාධනය කරන්න: int_0^(pi/2) sin x / (sin x + cos x) dx",
      },
      studentACookie,
    );
    expect(e05NoSrc.status).toBe(200);
    expect(e05NoSrc.json.turn.citations.map((c: { title: string }) => c.title)).not.toContain(
      "Academy Kinematics Signed Area Reference",
    );
    expect(e05NoSrc.json.turn.citations).toHaveLength(0);

    // When a RELEVANT Pure Integration source IS published, E05 cites ONLY the integration source (still excluding kinematics)
    const intSrc = await post(
      "tutor-source-save",
      {
        title: "Symmetry Definite Integral Notes",
        subject_area: "pure",
        topic: "Definite integration symmetry King's property",
        syllabus_version: "A/L 2026",
        language: "both",
        access_scope: "academy",
        release_at: "2026-01-01T08:00",
        synthetic_example: true,
        content: "Substitute $u = a + b - x$ for $\\int_a^b f(x)\\,dx$.",
        publish: true,
      },
      ownerCookie,
    );
    expect(intSrc.status).toBe(200);
    const e05WithSrc = await post(
      "tutor-ask",
      {
        context_key: "proof-regression-2",
        action: "step_by_step",
        language: "si",
        prompt: "සමමිතිය භාවිතයෙන් අනුකලනය සාධනය කරන්න: int_0^(pi/2) sin x / (sin x + cos x) dx",
      },
      studentACookie,
    );
    expect(e05WithSrc.status).toBe(200);
    const e05Titles = e05WithSrc.json.turn.citations.map((c: { title: string }) => c.title);
    expect(e05Titles).toContain("Symmetry Definite Integral Notes");
    expect(e05Titles).not.toContain("Academy Kinematics Signed Area Reference");

    // 3) E04: Radical domain x >= -3 distinguished from necessary condition x >= 3 + BOTH candidate substitutions shown
    const e04 = await post(
      "tutor-ask",
      {
        context_key: "radical-regression",
        action: "step_by_step",
        language: "en",
        prompt: "Solve sqrt(x + 3) = x - 3 and check domain and extraneous roots.",
      },
      studentACookie,
    );
    expect(e04.status).toBe(200);
    expect(e04.json.turn.verification.radical_domain).toBe("x >= -3");
    expect(e04.json.turn.verification.rhs_condition).toBe("x >= 3");
    expect(e04.json.turn.content).toContain("x >= -3");
    expect(e04.json.turn.content).toContain("x >= 3");
    expect(e04.json.turn.content).toContain("\\sqrt{9} = 3");
    expect(e04.json.turn.content).toContain("\\sqrt{4} = 2");
    expect(e04.json.turn.content).toContain("-2");

    // 4) E06: Inclined plane states assumptions for R = mg cos theta & conditional friction consistently across Sinhala + diagram + textEquivalent
    const e06 = await post(
      "tutor-ask",
      {
        context_key: "inclined-regression",
        action: "draw_graph",
        language: "si",
        prompt: "ආනත තලයක ඇති වස්තුවක බල රූප සටහන ඇඳ සංරචක පෙන්වන්න.",
      },
      studentACookie,
    );
    expect(e06.status).toBe(200);
    expect(e06.json.turn.content).toContain("a_\\perp = 0");
    expect(e06.json.turn.content).toContain("වෙනත් බාහිර බල නොමැති");
    expect(e06.json.turn.content).toContain("සුමට");
    expect(e06.json.turn.content).toContain("F = 0");
    expect(e06.json.turn.content).toContain("රළු");
    expect(e06.json.turn.diagram.kind).toBe("inclined-plane");
    expect(e06.json.turn.diagram.assumptions).toContain("a⊥ = 0");
    expect(e06.json.turn.diagram.textEquivalent).toContain("a⊥ = 0");
    expect(e06.json.turn.diagram.textEquivalent).toContain("සුමට");
    expect(e06.json.turn.diagram.textEquivalent).toContain("F = 0");
  });
});
