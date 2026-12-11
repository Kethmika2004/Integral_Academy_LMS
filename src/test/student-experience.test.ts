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
import { ensureShowcaseDailyQuestionFixture } from "../../server/daily-question.mjs";
import { runBackup } from "../../scripts/backup.mjs";
import { runRestore } from "../../scripts/restore.mjs";

const DB_NAME = "integral_test_student_exp";
const RESTORE_DB = "integral_test_student_exp_restore";
const ORIGIN = "http://127.0.0.1:4173";

function cookieOf(res: Response) {
  const raw = res.headers.get("set-cookie") || "";
  return raw.split(";")[0] || "";
}

async function req(
  path: string,
  {
    method = "GET",
    body,
    cookie = "",
  }: { method?: string; body?: unknown; cookie?: string } = {},
) {
  const headers: Record<string, string> = {};
  if (cookie) headers["cookie"] = cookie;
  if (method === "POST") {
    headers["content-type"] = "application/json";
    headers["origin"] = ORIGIN;
  }
  const response = await api(
    new Request(`${ORIGIN}/api/${path}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }),
  );
  const json = await response.json().catch(() => ({}));
  return { status: response.status, json, res: response };
}

function tinyPngBase64() {
  const png = new PNG({ width: 8, height: 8 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 16;
    png.data[i + 1] = 119;
    png.data[i + 2] = 255;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png).toString("base64");
}

function tinyPdfBase64() {
  return Buffer.from("%PDF-1.4\n1 0 obj <<>> endobj\ntrailer <<>>\n%%EOF").toString("base64");
}

describe("Student Experience Redesign — social, settings, privacy, quizzes, Top 3, study tools & backup", () => {
  let sql: ReturnType<typeof database>;
  let ownerCookie = "";
  let s1Cookie = "";
  let s2Cookie = "";
  let s3Cookie = "";
  let s1Id = "";
  let s2Id = "";
  let s3Id = "";
  let s1Login = "";
  let s2Login = "";

  beforeAll(async () => {
    process.env["IA_PG_DATABASE"] = DB_NAME;
    await closeDb();
    await migrate(DB_NAME);
    sql = database(DB_NAME);

    // Clean state for deterministic test run
    await sql.unsafe(`
      TRUNCATE TABLE
        study_session_log, study_timer_state, study_heartbeat_slot, study_activity_daily,
        quiz_submission, quiz, student_badge, support_ticket, user_report,
        student_block, student_follow, student_settings,
        daily_monthly_badge, daily_month_closure, daily_question_attempt, daily_question,
        notification, community_report, community_bookmark, community_reaction, community_reply, community_post,
        mark_history, paper_mark_topic, paper_mark, paper, paper_batch_history, paper_batch_access, paper_batch,
        access_grant, review_history, enrollment, lesson, month, course, batch,
        email_job, inbox, session, ticket, account, attempt
      RESTART IDENTITY CASCADE
    `);

    const pwHash = await passwordHash("StrongPass123!");
    const ownerSecret = newSecret();
    const [owner] = await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values('OWNER01', 'owner@exp.test', 'Academy Owner', 'owner', ${pwHash}, true, ${ownerSecret})
      returning id, login
    `;
    const [s1] = await sql`
      insert into account(login, email, name, role, password, verified, batch_label, exam_year)
      values('IA202701', 'amaya@exp.test', 'Amaya Perera', 'student', ${pwHash}, true, '2027 A/L', 2027)
      returning id, login
    `;
    const [s2] = await sql`
      insert into account(login, email, name, role, password, verified, batch_label, exam_year)
      values('IA202702', 'kavindu@exp.test', 'Kavindu Silva', 'student', ${pwHash}, true, '2027 A/L', 2027)
      returning id, login
    `;
    const [s3] = await sql`
      insert into account(login, email, name, role, password, verified, batch_label, exam_year)
      values('IA202703', 'nethmi@exp.test', 'Nethmi Fernando', 'student', ${pwHash}, true, '2027 A/L', 2027)
      returning id, login
    `;
    s1Id = String(s1!["id"]);
    s2Id = String(s2!["id"]);
    s3Id = String(s3!["id"]);
    s1Login = String(s1!["login"]);
    s2Login = String(s2!["login"]);
    const ownerLoginStr = String(owner!["login"]);
    const s3LoginStr = String(s3!["login"]);

    // Owner login + MFA
    const ownerLogin = await req("login", {
      method: "POST",
      body: { login: ownerLoginStr, password: "StrongPass123!" },
    });
    const pendingCookie = cookieOf(ownerLogin.res);
    const code = authenticator(ownerSecret, ownerLoginStr).generate();
    const ownerMfa = await req("mfa", {
      method: "POST",
      cookie: pendingCookie,
      body: { code },
    });
    expect(ownerMfa.status).toBe(200);
    ownerCookie = cookieOf(ownerMfa.res);

    // Student logins
    s1Cookie = cookieOf(
      (await req("login", { method: "POST", body: { login: s1Login, password: "StrongPass123!" } })).res,
    );
    s2Cookie = cookieOf(
      (await req("login", { method: "POST", body: { login: s2Login, password: "StrongPass123!" } })).res,
    );
    s3Cookie = cookieOf(
      (await req("login", { method: "POST", body: { login: s3LoginStr, password: "StrongPass123!" } })).res,
    );
  });

  afterAll(async () => {
    await closeDb();
    await sql?.end();
  });

  it("1. Persists settings across logout/login, enforces unique usernames, and keeps permanent login ID unchanged", async () => {
    const saveAcc = await req("settings-account-save", {
      method: "POST",
      cookie: s1Cookie,
      body: {
        name: "Amaya P.",
        username: "amaya.maths",
        bio: "2027 Combined Maths student",
        school: "Visakha Vidyalaya",
        exam_year: 2027,
        batch_label: "2027 A/L",
        phone: "0771234567",
        district: "Colombo",
        certificates: [{ id: "c1", title: "Private Olympiad Cert", issuer: "MOE", year: "2026" }],
      },
    });
    expect(saveAcc.status).toBe(200);

    // Duplicate username rejected for Student 2
    const dup = await req("settings-account-save", {
      method: "POST",
      cookie: s2Cookie,
      body: { username: "AMAYA.MATHS" },
    });
    expect(dup.status).toBe(409);

    // Save appearance preferences
    await req("settings-appearance-save", {
      method: "POST",
      cookie: s1Cookie,
      body: { theme_mode: "dark", language: "si", reduce_motion: true, density: "compact" },
    });

    // Logout and re-login with PERMANENT student login ID (unchanged!)
    await req("logout", { method: "POST", cookie: s1Cookie, body: {} });
    const relogin = await req("login", {
      method: "POST",
      body: { login: s1Login, password: "StrongPass123!" },
    });
    expect(relogin.status).toBe(200);
    s1Cookie = cookieOf(relogin.res);

    const got = await req("settings-get", { cookie: s1Cookie });
    expect(got.status).toBe(200);
    expect(got.json.account.login).toBe(s1Login);
    expect(got.json.account.username).toBe("amaya.maths");
    expect(got.json.settings.theme_mode).toBe("dark");
    expect(got.json.settings.language).toBe("si");
    expect(got.json.settings.reduce_motion).toBe(true);
    expect(got.json.settings.density).toBe("compact");
  });

  it("2. Supports independent avatar & cover upload/removal, safe search without PII, follow/requests, and blocking", async () => {
    const img = tinyPngBase64();
    expect(
      (await req("profile-image-upload", { method: "POST", cookie: s1Cookie, body: { kind: "avatar", image: img, mime: "image/png" } })).status,
    ).toBe(200);
    expect(
      (await req("profile-image-upload", { method: "POST", cookie: s1Cookie, body: { kind: "cover", image: img, mime: "image/png" } })).status,
    ).toBe(200);

    // Remove cover only -> avatar stays intact!
    expect(
      (await req("profile-image-remove", { method: "POST", cookie: s1Cookie, body: { kind: "cover" } })).status,
    ).toBe(200);
    const prof1 = await req("student-profile", { cookie: s1Cookie });
    expect(prof1.json.profile.has_avatar).toBe(true);
    expect(prof1.json.profile.has_cover).toBe(false);

    // Search returns Amaya without exposing email, phone, district, or permanent login ID
    const search = await req("student-search?q=amaya", { cookie: s2Cookie });
    expect(search.status).toBe(200);
    expect(search.json.results.length).toBe(1);
    const rawSearch = JSON.stringify(search.json);
    expect(rawSearch).not.toContain("amaya@exp.test");
    expect(rawSearch).not.toContain("0771234567");
    expect(rawSearch).not.toContain("Colombo");
    expect(rawSearch).not.toContain(s1Login);

    // Student 2 views Student 1's profile: private certificates & school (hidden by default) must NOT leak
    const s1View = await req(`student-profile?handle=amaya.maths`, { cookie: s2Cookie });
    expect(s1View.status).toBe(200);
    expect(s1View.json.profile.certificates).toEqual([]);
    expect(s1View.json.profile.school).toBe("");
    expect(s1View.json.profile.login).toBeUndefined();

    // Private account follow request -> accept workflow
    await req("settings-privacy-save", {
      method: "POST",
      cookie: s1Cookie,
      body: { is_private_account: true },
    });
    const followReq = await req("social-follow", {
      method: "POST",
      cookie: s2Cookie,
      body: { target_id: Number(s1Id) },
    });
    expect(followReq.status).toBe(200);
    expect(followReq.json.status).toBe("requested");

    // Non-follower cannot see details of private profile
    const gated = await req(`student-profile?handle=amaya.maths`, { cookie: s2Cookie });
    expect(gated.json.can_view_details).toBe(false);
    expect(gated.json.profile.bio).toBe("");

    // Student 1 accepts follow request -> Student 2 can now view permitted details
    const accept = await req("social-follow-respond", {
      method: "POST",
      cookie: s1Cookie,
      body: { follower_id: Number(s2Id), decision: "accept" },
    });
    expect(accept.status).toBe(200);
    const unlocked = await req(`student-profile?handle=amaya.maths`, { cookie: s2Cookie });
    expect(unlocked.json.can_view_details).toBe(true);
    expect(unlocked.json.profile.bio).toBe("2027 Combined Maths student");

    // Blocking removes follows and blocks profile/search/comparison access
    await req("social-block", { method: "POST", cookie: s1Cookie, body: { target_id: Number(s3Id) } });
    const s3Search = await req("student-search?q=amaya", { cookie: s3Cookie });
    expect(s3Search.json.results.length).toBe(0);
    const s3View = await req(`student-profile?handle=amaya.maths`, { cookie: s3Cookie });
    expect(s3View.status).toBe(404);
    const s3Follow = await req("social-follow", {
      method: "POST",
      cookie: s3Cookie,
      body: { target_id: Number(s1Id) },
    });
    expect(s3Follow.status).toBe(403);
  });

  it("3. Eliminates daily-question answer leaks, runs 70/30 weighted paper+quiz Top 3, opt-out, and mutual comparison", async () => {
    await ensureShowcaseDailyQuestionFixture(sql);
    const pubDaily = await req("daily-today");
    const studentCal = await req("daily-calendar", { cookie: s1Cookie });
    const serialized = JSON.stringify({ pubDaily: pubDaily.json, studentCal: studentCal.json });
    expect(serialized).not.toContain("ln(2)/4");
    expect(serialized).not.toContain("(1/4)*ln(2)");
    expect(serialized).not.toContain("(ln 2)/4");

    // Create paper batch, approve S1 & S2, publish 1 paper + 1 quiz (70/30 weighted)
    const batchRes = await req("paper-batch", {
      method: "POST",
      cookie: ownerCookie,
      body: { exam_year: 2027, class_name: "Combined Maths", min_papers: 1, cohort_min: 2, active_window: "2026-T1" },
    });
    const batchId = batchRes.json.id;
    await req("paper-batch-settings", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        id: batchId,
        leaderboard_enabled: true,
        min_papers: 1,
        cohort_min: 2,
        active_window: "2026-T1",
        paper_weight: 70,
        quiz_weight: 30,
      },
    });
    for (const c of [s1Cookie, s2Cookie]) {
      const r = await req("paper-access-request", { method: "POST", cookie: c, body: { paper_batch: batchId } });
      expect(r.status).toBe(200);
    }
    const adminPapers = await req("admin-papers-data", { cookie: ownerCookie });
    for (const ar of adminPapers.json.accessRequests) {
      if (ar.status === "pending") {
        const rev = await req("paper-access-review", { method: "POST", cookie: ownerCookie, body: { id: ar.id, status: "approved" } });
        expect(rev.status).toBe(200);
      }
    }

    const paperRes = await req("paper-create", {
      method: "POST",
      cookie: ownerCookie,
      body: {
        paper_batch: batchId,
        title: "Integration Paper 01",
        topic: "Integration",
        assessment_window: "2026-T1",
        max_marks: 100,
        paper_release_at: "2025-01-01T00:00:00Z",
        paper_filename: "p1.pdf",
        paper_pdf: tinyPdfBase64(),
      },
    });
    const paperId = paperRes.json.id;

    // Grade papers: S1=90%, S2=80%
    expect(
      (await req("mark-save", {
        method: "POST",
        cookie: ownerCookie,
        body: { paper: paperId, student_login: s1Login, status: "scored", score: 90, reason: "initial" },
      })).status,
    ).toBe(200);
    expect(
      (await req("mark-save", {
        method: "POST",
        cookie: ownerCookie,
        body: { paper: paperId, student_login: s2Login, status: "scored", score: 80, reason: "initial" },
      })).status,
    ).toBe(200);

    // Students cannot create or grade quizzes
    expect(
      (await req("quiz-create", { method: "POST", cookie: s1Cookie, body: { paper_batch: batchId, title: "Hack" } })).status,
    ).toBe(403);

    // Owner creates, publishes, grades, and publishes Quiz 01: S1=100%, S2=70%
    const quizRes = await req("quiz-create", {
      method: "POST",
      cookie: ownerCookie,
      body: { paper_batch: batchId, title: "Integration Quiz 1", topic: "Integration", assessment_window: "2026-T1", max_marks: 100, published: true },
    });
    const quizId = quizRes.json.id;
    expect((await req("quiz-submit", { method: "POST", cookie: s1Cookie, body: { quiz_id: quizId, answers: { q1: "A" } } })).status).toBe(200);
    await req("quiz-grade", { method: "POST", cookie: ownerCookie, body: { quiz_id: quizId, student: Number(s1Id), status: "scored", score: 100 } });
    await req("quiz-grade", { method: "POST", cookie: ownerCookie, body: { quiz_id: quizId, student: Number(s2Id), status: "scored", score: 70 } });
    await req("quiz-publish", { method: "POST", cookie: ownerCookie, body: { quiz_id: quizId, results_published: true } });

    // Both opt in to Top 3 -> S1 weighted = 90*0.7 + 100*0.3 = 93.0%; S2 weighted = 80*0.7 + 70*0.3 = 77.0%
    await req("settings-privacy-save", { method: "POST", cookie: s1Cookie, body: { leaderboard_opt_in: true, leaderboard_alias: "Amaya P." } });
    await req("settings-privacy-save", { method: "POST", cookie: s2Cookie, body: { leaderboard_opt_in: true } });

    const lb = await req("leaderboard", { cookie: s1Cookie });
    expect(lb.json.boards[0].ranking_mode).toBe("weighted");
    expect(lb.json.boards[0].entries[0].label).toBe("Amaya P.");
    expect(lb.json.boards[0].entries[0].avg_pct).toBe(93);
    expect(lb.json.boards[0].entries[1].avg_pct).toBe(77);

    // Opting out immediately removes Student 1 from Top 3
    await req("settings-privacy-save", { method: "POST", cookie: s1Cookie, body: { leaderboard_opt_in: false } });
    const lbAfter = await req("leaderboard", { cookie: s2Cookie });
    expect(lbAfter.json.boards[0].entries.some((e: { label: string }) => e.label === "Amaya P.")).toBe(false);

    // Academic Comparison requires BOTH students to opt in
    const cmpDenied = await req(`student-compare?target_id=${s1Id}`, { cookie: s2Cookie });
    expect(cmpDenied.status).toBe(403);
    await req("settings-privacy-save", { method: "POST", cookie: s1Cookie, body: { allow_academic_comparison: true } });
    await req("settings-privacy-save", { method: "POST", cookie: s2Cookie, body: { allow_academic_comparison: true } });
    const cmpOk = await req(`student-compare?target_id=${s1Id}`, { cookie: s2Cookie });
    expect(cmpOk.status).toBe(200);
    expect(cmpOk.json.comparable).toBe(true);
    expect(cmpOk.json.shared_paper_count).toBe(1);
    expect(cmpOk.json.me.paper_avg).toBe(80);
    expect(cmpOk.json.peer.paper_avg).toBe(90);
  });

  it("4. Prevents multi-tab study-time double counting, isolates timers per account, and preserves v17 data across backup/restore", async () => {
    // 3 heartbeats in the same minute from multiple tabs -> only 60 seconds credited ONCE!
    const h1 = await req("study-heartbeat", { method: "POST", cookie: s1Cookie, body: { active: true, source: "tab-1" } });
    const h2 = await req("study-heartbeat", { method: "POST", cookie: s1Cookie, body: { active: true, source: "tab-2" } });
    const h3 = await req("study-heartbeat", { method: "POST", cookie: s1Cookie, body: { active: true, source: "mobile" } });
    expect(h1.json.credited).toBe(true);
    expect(h2.json.credited).toBe(false);
    expect(h3.json.credited).toBe(false);
    expect(h3.json.totals.today_seconds).toBe(60);

    // Timer state persists for Student 1 and does NOT leak to Student 2
    await req("study-timer-save", {
      method: "POST",
      cookie: s1Cookie,
      body: { mode: "timer", timer_duration_sec: 11400, timer_remaining_sec: 11340, timer_running: true },
    });
    const d1 = await req("study-dashboard", { cookie: s1Cookie });
    const d2 = await req("study-dashboard", { cookie: s2Cookie });
    expect(d1.json.timer.timer_duration_sec).toBe(11400);
    expect(d1.json.timer.timer_running).toBe(true);
    expect(d2.json.timer.timer_duration_sec).toBe(1500);
    expect(d2.json.timer.timer_running).toBe(false);

    // Backup & Restore preserves all v17 social/settings/quiz/study data
    const tempDir = await mkdtemp(join(tmpdir(), "ia-v17-bak-"));
    try {
      await runBackup({ outDir: tempDir, dbName: DB_NAME });
      const restored = await runRestore({ fromDir: tempDir, dbName: RESTORE_DB, force: true });
      const counts = restored.restoredCounts as Record<string, number>;
      expect(counts["student_settings"]).toBeGreaterThanOrEqual(2);
      expect(counts["student_follow"]).toBeGreaterThanOrEqual(1);
      expect(counts["student_block"]).toBeGreaterThanOrEqual(1);
      expect(counts["quiz"]).toBeGreaterThanOrEqual(1);
      expect(counts["study_timer_state"]).toBeGreaterThanOrEqual(1);
      expect(counts["study_activity_daily"]).toBeGreaterThanOrEqual(1);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  }, 30000);
});
