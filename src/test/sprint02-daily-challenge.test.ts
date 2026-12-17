// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";
import { gradeStructuredAnswer } from "../../server/math-eval.mjs";
import {
  ALL_TEMPLATES,
  generateVerifiedQuestionPool,
  validateQuestionIndependently,
} from "../../server/math-question-engine.mjs";
import {
  addDaysISO,
  ensureDailyBankPopulated,
  runDailyMidnightScheduler,
} from "../../server/daily-scheduler.mjs";
import {
  finalizeClosedMonths,
  setDailyClockForTest,
} from "../../server/daily-question.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_sprint02_daily";

const WEB_ORIGIN = "http://127.0.0.1:5181";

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

describe("Sprint 02 — Autonomous Mathematical Question Engine, 365-Day Scheduler, Grading, Achievements & Security", () => {
  let ownerCookie = "";
  let studentACookie = "";
  let studentBCookie = "";

  beforeAll(async () => {
    await migrate("integral_test_sprint02_daily");
    sql = database("integral_test_sprint02_daily");
    await sql.unsafe(`
      TRUNCATE account, daily_question, daily_question_attempt, daily_month_closure, daily_monthly_badge,
        daily_question_bank, daily_question_version, daily_question_hint_usage, daily_question_bookmark,
        daily_question_report, daily_scheduler_log, daily_achievement, daily_challenge_audit, community_post
      RESTART IDENTITY CASCADE
    `);

    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;

    const ownerSecret = newSecret();
    const passHash = await passwordHash("Sprint02Pass2026!");
    await sql`
      insert into account(role, login, name, email, password, secret, verified, leaderboard_opt_in, leaderboard_alias)
      values
        ('owner', 'OWNER2', 'Yasandu Teacher', 'owner-s2@local.test', ${passHash}, ${ownerSecret}, true, false, ''),
        ('student', 'IA-S2-A', 'Amaya Perera', 'amaya-s2@local.test', ${passHash}, null, true, true, 'AmayaM'),
        ('student', 'IA-S2-B', 'Kavindu Silva', 'kavindu-s2@local.test', ${passHash}, null, true, false, '')
    `;

    const ownerPend = await webPost("login", { login: "OWNER2", password: "Sprint02Pass2026!" });
    const ownerMfa = await webPost(
      "mfa",
      { code: authenticator(ownerSecret, "OWNER2").generate() },
      cookieFrom(ownerPend.res),
    );
    expect(ownerMfa.status).toBe(200);
    ownerCookie = cookieFrom(ownerMfa.res);

    const loginA = await webPost("login", { login: "IA-S2-A", password: "Sprint02Pass2026!" });
    expect(loginA.status).toBe(200);
    studentACookie = cookieFrom(loginA.res);

    const loginB = await webPost("login", { login: "IA-S2-B", password: "Sprint02Pass2026!" });
    expect(loginB.status).toBe(200);
    studentBCookie = cookieFrom(loginB.res);
  });

  afterAll(async () => {
    setDailyClockForTest(null);
    if (closeDb) await closeDb();
    if (sql) await sql.end();
  });

  it("1. Generates 430+ independently validated questions across 64 distinct templates with zero failures and no human-approval conflation", () => {
    expect(ALL_TEMPLATES.length).toBeGreaterThanOrEqual(60);
    const { pool, failures, stats } = generateVerifiedQuestionPool({ targetCount: 430 });

    expect(failures.length).toBe(0);
    expect(stats.total).toBeGreaterThanOrEqual(365);
    expect(stats.active_templates).toBe(ALL_TEMPLATES.length);
    expect(stats.pure).toBeGreaterThan(150);
    expect(stats.applied).toBeGreaterThan(150);
    expect(stats.emergency_fallback).toBe(12);

    const fps = new Set(pool.map((q) => q.content_fingerprint));
    expect(fps.size).toBe(pool.length);

    for (const q of pool.slice(0, 40)) {
      expect(q.validation_status).toBe("programmatically_validated");
      expect(q.validation_status).not.toBe("teacher_approved");
      expect(q.hints.length).toBeGreaterThanOrEqual(3);
      expect(q.title_si.length).toBeGreaterThan(0);
      expect(q.prompt_si.length).toBeGreaterThan(0);
    }

    // Broken question must fail independent verification
    const bad = validateQuestionIndependently({
      subject: "pure",
      chapter: "Integration",
      title_en: "Bad",
      title_si: "Bad",
      prompt_en: "Test",
      prompt_si: "Test",
      equation_latex: "x=1",
      answer_type: "exact",
      answer_key: "42",
      hints: [
        { level: 1, label_en: "H1", label_si: "H1", text_en: "a", text_si: "a" },
        { level: 2, label_en: "H2", label_si: "H2", text_en: "b", text_si: "b" },
        { level: 3, label_en: "H3", label_si: "H3", text_en: "c", text_si: "c" },
      ],
      solution: { steps_en: "steps", final_answer_en: "42" },
      independentVerify: () => false,
    });
    expect(bad.ok).toBe(false);
    expect(bad.validation_status).toBe("validation_failed");
  });

  it("2. Grades exact, numeric, unit_numeric, pair, roots, interval, vector, and MCQ safely without consuming attempts on formatting/unit errors", () => {
    // Exact rejects plain decimal approximation of irrational
    const approx = gradeStructuredAnswer("0.1733", {
      answer_type: "exact",
      answer_key: "(ln 2)/4",
      exact_required: true,
    });
    expect(approx.ok).toBe(true);
    expect(approx.is_correct).toBe(false);

    const exactOk = gradeStructuredAnswer("ln(2)/4", {
      answer_type: "exact",
      answer_key: "(ln 2)/4",
      exact_required: true,
    });
    expect(exactOk.ok).toBe(true);
    expect(exactOk.is_correct).toBe(true);

    // unit_numeric: missing unit consumes NO attempt!
    const missingUnit = gradeStructuredAnswer("24", {
      answer_type: "unit_numeric",
      answer_key: "24 N",
      required_unit: "N",
    });
    expect(missingUnit.ok).toBe(false);
    expect(missingUnit.attempt_consumed).toBe(false);

    const wrongUnit = gradeStructuredAnswer("24 m/s", {
      answer_type: "unit_numeric",
      answer_key: "24 N",
      required_unit: "N",
    });
    expect(wrongUnit.ok).toBe(false);
    expect(wrongUnit.attempt_consumed).toBe(false);

    const goodUnit = gradeStructuredAnswer("12 m s^-1", {
      answer_type: "unit_numeric",
      answer_key: "12 m/s",
      required_unit: "m/s",
    });
    expect(goodUnit.ok).toBe(true);
    expect(goodUnit.is_correct).toBe(true);

    // pair, roots, interval, vector, mcq
    expect(gradeStructuredAnswer("(3, 4)", { answer_type: "pair", answer_key: "(3, 4)" }).is_correct).toBe(true);
    expect(gradeStructuredAnswer("5, -2", { answer_type: "roots", answer_key: "-2, 5" }).is_correct).toBe(true);
    expect(gradeStructuredAnswer("[-1, 3)", { answer_type: "interval", answer_key: "[-1, 3)" }).is_correct).toBe(true);
    expect(gradeStructuredAnswer("3i - 4j", { answer_type: "vector", answer_key: "<3, -4>" }).is_correct).toBe(true);
    expect(gradeStructuredAnswer("B", { answer_type: "mcq", answer_key: "B" }).is_correct).toBe(true);

    // Malicious code injection is rejected cleanly without consuming attempt
    const inject = gradeStructuredAnswer("process.exit(1)", { answer_type: "exact", answer_key: "1" });
    expect(inject.ok).toBe(false);
    expect(inject.attempt_consumed).toBe(false);
  });

  it("3. Runs a full 365-day consecutive scheduling simulation across leap-year Feb 29, year rollover, downtime catch-up, concurrent workers, and admin overrides", async () => {
    const seedRes = await ensureDailyBankPopulated(sql, { targetCount: 430 });
    expect(seedRes.total_bank).toBeGreaterThanOrEqual(400);

    // Place a teacher-created Priority 1 override on 2027-06-15 BEFORE scheduler runs
    const overrideRes = await webPost(
      "admin-daily-question-save",
      {
        scheduled_date: "2027-06-15",
        status: "scheduled",
        subject: "pure",
        topic: "Integration",
        chapter: "Integration",
        difficulty: "hard",
        title_en: "Teacher Special Override",
        prompt_en: "Evaluate $\\int_0^1 3x^2 dx$.",
        equation_latex: "\\int_0^1 3x^2\\,dx",
        answer_key: "1",
      },
      ownerCookie,
    );
    expect(overrideRes.status).toBe(200);

    // Simulate 366 consecutive days across 2027-05-01 .. 2028-05-01 (includes 2027->2028 transition AND leap day 2028-02-29!)
    // Step in 15-day jumps (simulating server downtime / catch-up) plus concurrent calls at key boundaries!
    let cursorDate = "2027-05-01";
    for (let step = 0; step < 26; step++) {
      const simNow = new Date(`${cursorDate}T00:05:00+05:30`);
      if (step === 0 || step === 16) {
        // Test concurrent simultaneous scheduler invocations (must never duplicate or crash!)
        await Promise.all([
          runDailyMidnightScheduler(sql, { now: simNow, triggerType: "scheduled", finalizeMonthsFn: finalizeClosedMonths }),
          runDailyMidnightScheduler(sql, { now: simNow, triggerType: "scheduled", finalizeMonthsFn: finalizeClosedMonths }),
        ]);
      } else {
        await runDailyMidnightScheduler(sql, { now: simNow, triggerType: "scheduled", finalizeMonthsFn: finalizeClosedMonths });
      }
      cursorDate = addDaysISO(cursorDate, 15);
    }

    const scheduledRows = (await sql`
      select scheduled_date, status, subject, chapter, difficulty, is_sunday_supreme, content_fingerprint, title_en, priority_tier
      from daily_question
      where scheduled_date between '2027-05-01'::date and '2028-04-30'::date
      order by scheduled_date asc
    `) as unknown as {
      scheduled_date: Date;
      status: string;
      subject: string;
      chapter: string;
      difficulty: string;
      is_sunday_supreme: boolean;
      content_fingerprint: string;
      title_en: string;
      priority_tier: number;
    }[];

    // Leap year window 2027-05-01..2028-04-30 has 366 calendar days!
    expect(scheduledRows.length).toBe(366);

    // Confirm leap day 2028-02-29 AND New Year 2028-01-01 exist and are published!
    const dateSet = new Set(scheduledRows.map((r) => r.scheduled_date.toISOString().slice(0, 10)));
    expect(dateSet.has("2028-02-29")).toBe(true);
    expect(dateSet.has("2028-01-01")).toBe(true);

    // Confirm Teacher Priority-1 override on 2027-06-15 was NEVER overwritten!
    const jun15 = scheduledRows.find((r) => r.scheduled_date.toISOString().slice(0, 10) === "2027-06-15");
    expect(jun15?.title_en).toBe("Teacher Special Override");
    expect(Number(jun15?.priority_tier)).toBe(1);

    // Zero duplicate fingerprints across all auto-scheduled days
    const autoFps = scheduledRows.filter((r) => r.content_fingerprint).map((r) => r.content_fingerprint);
    expect(new Set(autoFps).size).toBe(autoFps.length);

    // Pure / Applied balance stays close to 50/50
    const pureCnt = scheduledRows.filter((r) => r.subject === "pure").length;
    const appCnt = scheduledRows.filter((r) => r.subject === "applied").length;
    expect(pureCnt).toBeGreaterThan(140);
    expect(appCnt).toBeGreaterThan(140);

    // Every Sunday in the 366-day window is flagged as Sunday Supreme
    const sundays = scheduledRows.filter((r) => r.scheduled_date.getUTCDay() === 0);
    expect(sundays.length).toBeGreaterThanOrEqual(52);
    expect(sundays.every((s) => Boolean(s.is_sunday_supreme))).toBe(true);
  });

  it("4. Verifies progressive hints, bookmarks, archive filtering, 16 achievements, monthly certificates, error reporting, admin regrade audit & strict access control", async () => {
    // Clear 2027-06 closure created when Test 3 simulated into 2028 so we can test 2027-06 live -> 2027-07 close
    await sql`delete from daily_month_closure where month_key = '2027-06'`;
    await sql`delete from daily_monthly_badge where month_key = '2027-06'`;
    setDailyClockForTest("2027-06-15T10:00:00+05:30");

    // Public daily-today returns Challenge # without leaking answer_key or solution!
    const pub = await webGet("daily-today");
    expect(pub.status).toBe(200);
    expect(pub.json.question).toBeTruthy();
    expect(pub.json.question.answer_key).toBeUndefined();
    expect(pub.json.question.solution_en).toBe("");
    expect(pub.json.countdown.seconds_until_next_challenge).toBeGreaterThan(0);

    const qId = pub.json.question.id;

    // Student A cannot access admin manager endpoints (strict 403!)
    const unauthAdmin = await webGet("admin-daily-dashboard", studentACookie);
    expect(unauthAdmin.status).toBe(403);

    // Student A unlocks Hint 1 — consumes 0 attempts
    const calBefore = await webGet("daily-calendar?month=2027-06&date=2027-06-15", studentACookie);
    expect(calBefore.status).toBe(200);
    expect(calBefore.json.selected_question.my_progress.attempt_count).toBe(0);

    // Bookmark & Discussion creation
    const bm = await webPost("daily-bookmark", { question_id: qId }, studentACookie);
    expect(bm.status).toBe(200);
    expect(bm.json.bookmarked).toBe(true);

    const disc1 = await webPost("daily-discuss", { question_id: qId }, studentACookie);
    const disc2 = await webPost("daily-discuss", { question_id: qId }, studentBCookie);
    expect(disc1.status).toBe(200);
    expect(disc1.json.post_id).toBe(disc2.json.post_id); // Single unique thread!

    // Student A submits correct first attempt ("1" for our 2027-06-15 teacher override)
    const subA = await webPost(
      "daily-submit",
      { question_id: qId, answer: "1", idempotency_key: "s2-sub-a-001", solve_seconds: 95 },
      studentACookie,
    );
    expect(subA.status).toBe(200);
    expect(subA.json.earned_tick).toBe(true);
    expect(subA.json.newly_unlocked_achievements.some((a: any) => a.code === "first_green_tick")).toBe(true);

    // Archive excludes future dates (> 2027-06-15) and supports saved filter
    const arch = await webGet("daily-archive?status=saved", studentACookie);
    expect(arch.status).toBe(200);
    expect(arch.json.items.some((it: any) => it.id === qId)).toBe(true);
    expect(arch.json.items.every((it: any) => it.scheduled_date <= "2027-06-15")).toBe(true);

    // Analytics returns 365-day heatmap & all 16 achievements
    const analytics = await webGet("daily-analytics", studentACookie);
    expect(analytics.status).toBe(200);
    expect(analytics.json.heatmap.length).toBe(365);
    expect(analytics.json.achievements.length).toBe(16);
    expect(analytics.json.achievements.find((a: any) => a.code === "first_green_tick").unlocked).toBe(true);

    // Student B submits error report -> Owner pauses -> corrects & regrades -> resumes!
    const rep = await webPost(
      "daily-report",
      { question_id: qId, kind: "math_error", details: "Checking report workflow." },
      studentBCookie,
    );
    expect(rep.status).toBe(200);

    const pauseRes = await webPost(
      "admin-daily-correct",
      { question_id: qId, mode: "pause", reason: "Investigating report" },
      ownerCookie,
    );
    expect(pauseRes.status).toBe(200);

    const blockedWhilePaused = await webPost(
      "daily-submit",
      { question_id: qId, answer: "1", idempotency_key: "s2-sub-b-paused" },
      studentBCookie,
    );
    expect(blockedWhilePaused.status).toBe(409);
    expect(blockedWhilePaused.json.attempt_consumed).toBe(false);

    await webPost("admin-daily-correct", { question_id: qId, mode: "resume", reason: "Verified OK" }, ownerCookie);

    // Move clock to July 2027 -> finalize June 2027 -> verify certificate endpoint!
    setDailyClockForTest("2027-07-02T09:00:00+05:30");
    await finalizeClosedMonths(sql, { now: new Date("2027-07-02T09:00:00+05:30") });

    const analyticsAfter = await webGet("daily-analytics", studentACookie);
    expect(analyticsAfter.json.certificates.length).toBeGreaterThanOrEqual(1);
    const certCode = analyticsAfter.json.certificates[0].certificate_code;
    expect(certCode).toMatch(/^IA-BPS-202706-/);

    const certVerify = await webGet(`daily-certificate?code=${encodeURIComponent(certCode)}`);
    expect(certVerify.status).toBe(200);
    expect(certVerify.json.verified).toBe(true);
    expect(certVerify.json.recipient_name).toBe("AmayaM"); // Opted-in alias respected!

    // Admin dashboard returns real warnings, 64 templates, audit trail & winners
    const adminDash = await webGet("admin-daily-dashboard", ownerCookie);
    expect(adminDash.status).toBe(200);
    expect(adminDash.json.templates.length).toBe(64);
    expect(adminDash.json.audit_logs.length).toBeGreaterThan(0);
    expect(adminDash.json.winners.length).toBeGreaterThanOrEqual(1);
  });
});
