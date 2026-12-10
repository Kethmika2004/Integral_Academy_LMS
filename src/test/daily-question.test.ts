// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";
import {
  ensureShowcaseDailyQuestionFixture,
  finalizeClosedMonths,
  setDailyClockForTest,
} from "../../server/daily-question.mjs";
import { evaluateMathExpression, isEquivalentExactAnswer } from "../../server/math-eval.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_daily_qotd";

const WEB_ORIGIN = "http://127.0.0.1:5180";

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

async function mobileGet(action: string, token: string) {
  const res = await api(
    new Request(`${WEB_ORIGIN}/api/${action}`, {
      method: "GET",
      headers: {
        "x-ia-client": "mobile",
        authorization: `Bearer ${token}`,
      },
    }),
  );
  return { status: res.status, json: await res.json().catch(() => ({})), res };
}

async function mobilePost(action: string, body: unknown, token?: string) {
  const res = await api(
    new Request(`${WEB_ORIGIN}/api/${action}`, {
      method: "POST",
      headers: {
        "x-ia-client": "mobile",
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, json: await res.json().catch(() => ({})), res };
}

describe("Daily Question, Safe Math Grader, LeetCode Calendar & Monthly Badges", () => {
  let ownerCookie = "";
  let studentACookie = "";
  let studentAToken = "";
  let studentBCookie = "";
  let studentCCookie = "";

  beforeAll(async () => {
    await migrate("integral_test_daily_qotd");
    sql = database("integral_test_daily_qotd");
    await sql.unsafe(`
      TRUNCATE account, daily_question, daily_question_attempt, daily_month_closure, daily_monthly_badge
      RESTART IDENTITY CASCADE
    `);

    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;

    const ownerSecret = newSecret();
    const passHash = await passwordHash("DailyQotdPass2026!");
    await sql`
      insert into account(role, login, name, email, password, secret, verified, leaderboard_opt_in, leaderboard_alias)
      values
        ('owner', 'OWNER', 'Yasandu Teacher', 'owner-dq@local.test', ${passHash}, ${ownerSecret}, true, false, ''),
        ('student', 'IA-DQ-A', 'Student Alpha', 'alpha-dq@local.test', ${passHash}, null, true, true, 'AlphaSolver'),
        ('student', 'IA-DQ-B', 'Student Beta', 'beta-dq@local.test', ${passHash}, null, true, false, ''),
        ('student', 'IA-DQ-C', 'Student Gamma', 'gamma-dq@local.test', ${passHash}, null, true, false, '')
    `;

    const ownerPend = await webPost("login", { login: "OWNER", password: "DailyQotdPass2026!" });
    const ownerMfa = await webPost(
      "mfa",
      { code: authenticator(ownerSecret, "OWNER").generate() },
      cookieFrom(ownerPend.res),
    );
    expect(ownerMfa.status).toBe(200);
    ownerCookie = cookieFrom(ownerMfa.res);

    const loginA = await webPost("login", { login: "IA-DQ-A", password: "DailyQotdPass2026!" });
    expect(loginA.status).toBe(200);
    studentACookie = cookieFrom(loginA.res);

    const mobLoginA = await mobilePost("login", { login: "IA-DQ-A", password: "DailyQotdPass2026!" });
    expect(mobLoginA.status).toBe(200);
    studentAToken = mobLoginA.json.token;

    const loginB = await webPost("login", { login: "IA-DQ-B", password: "DailyQotdPass2026!" });
    expect(loginB.status).toBe(200);
    studentBCookie = cookieFrom(loginB.res);

    const loginC = await webPost("login", { login: "IA-DQ-C", password: "DailyQotdPass2026!" });
    expect(loginC.status).toBe(200);
    studentCCookie = cookieFrom(loginC.res);
  });

  afterAll(async () => {
    setDailyClockForTest(null);
    if (closeDb) await closeDb();
    if (sql) await sql.end();
  });

  it("1. Parses and grades mathematically equivalent exact forms safely and rejects malformed input without execution", () => {
    for (const expr of [
      "ln(2)/4",
      "(1/4)*ln(2)",
      "(ln 2)/4",
      "0.25*ln(2)",
      "ln(sqrt(2))/2",
      "I = (1/4)ln(2)",
      "log(2)/4",
    ]) {
      const parsed = evaluateMathExpression(expr);
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(isEquivalentExactAnswer(parsed.value, "(ln 2)/4")).toBe(true);
      }
    }

    // Wrong valid numeric / symbolic answers
    for (const wrong of ["0.17", "pi/8", "ln(2)/2", "1/4"]) {
      const parsed = evaluateMathExpression(wrong);
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(isEquivalentExactAnswer(parsed.value, "(ln 2)/4")).toBe(false);
      }
    }

    // Malformed / injection / empty / domain errors
    for (const bad of [
      "",
      "   ",
      "process.exit(1)",
      "ln(-2)/4",
      "1/0",
      "ln(2))/4",
      "x + 1",
    ]) {
      const parsed = evaluateMathExpression(bad);
      expect(parsed.ok).toBe(false);
    }
  });

  it("2. Serves showcase question publicly without leaking answer key, preserves teacher schedule, and syncs first-attempt green tick across web & mobile", async () => {
    // Fix clock to 2026-11-29 10:00 Asia/Colombo
    setDailyClockForTest("2026-11-29T10:00:00+05:30");

    // Seed showcase fixture for 2026-11-29
    const seeded = await ensureShowcaseDailyQuestionFixture(sql, "2026-11-29");
    expect(seeded.seeded).toBe(true);
    // Calling fixture seeder again NEVER overwrites existing scheduled question
    const secondSeed = await ensureShowcaseDailyQuestionFixture(sql, "2026-11-29");
    expect(secondSeed.seeded).toBe(false);
    expect(secondSeed.id).toBe(seeded.id);

    // Signed-out visitor sees the difficult question; answer key & solution stay completely absent
    const pubToday = await webGet("daily-today");
    expect(pubToday.status).toBe(200);
    expect(pubToday.json.question.id).toBe(seeded.id);
    expect(pubToday.json.question.equation_latex).toContain("\\arctan(x)");
    expect(pubToday.json.question.solution_en).toBe("");
    expect(pubToday.json.question.solution_si).toBe("");
    expect(JSON.stringify(pubToday.json)).not.toContain("(ln 2)/4");
    expect(JSON.stringify(pubToday.json)).not.toContain("\\frac{\\ln 2}{4}");
    expect(JSON.stringify(pubToday.json)).not.toContain("\\frac{\\pi}{8}");
    expect(pubToday.json.question.answer_key).toBeUndefined();

    // Public-content returns the exact same daily_challenge ID
    const pubContent = await webGet("public-content");
    expect(pubContent.status).toBe(200);
    expect(pubContent.json.daily_challenge.id).toBe(seeded.id);
    expect(JSON.stringify(pubContent.json)).not.toContain("(ln 2)/4");

    // Student A submits correct first attempt using equivalent form (1/4)*ln(2)
    const subA = await webPost(
      "daily-submit",
      {
        question_id: seeded.id,
        answer: "(1/4)*ln(2)",
        idempotency_key: "stuA-nov29-first-001",
      },
      studentACookie,
    );
    expect(subA.status).toBe(200);
    expect(subA.json.is_first_attempt).toBe(true);
    expect(subA.json.is_correct).toBe(true);
    expect(subA.json.earned_tick).toBe(true);
    expect(subA.json.status).toBe("first_attempt_correct");

    // Retrying with the SAME idempotency key replays the exact original outcome without creating a duplicate attempt
    const replayA = await webPost(
      "daily-submit",
      {
        question_id: seeded.id,
        answer: "(1/4)*ln(2)",
        idempotency_key: "stuA-nov29-first-001",
      },
      studentACookie,
    );
    expect(replayA.status).toBe(200);
    expect(replayA.json.idempotent_replay).toBe(true);
    expect(replayA.json.attempt_number).toBe(1);
    expect(replayA.json.earned_tick).toBe(true);

    // Web calendar and Mobile companion calendar BOTH show the persisted green tick and same question ID
    const webCalA = await webGet("daily-calendar?month=2026-11", studentACookie);
    const mobCalA = await mobileGet("daily-calendar?month=2026-11", studentAToken);
    expect(webCalA.status).toBe(200);
    expect(mobCalA.status).toBe(200);
    expect(webCalA.json.selected_question.id).toBe(seeded.id);
    expect(mobCalA.json.selected_question.id).toBe(seeded.id);
    expect(webCalA.json.summary.first_attempt_solves).toBe(1);
    expect(mobCalA.json.summary.first_attempt_solves).toBe(1);
    const day29Web = webCalA.json.days.find((d: { date: string }) => d.date === "2026-11-29");
    const day29Mob = mobCalA.json.days.find((d: { date: string }) => d.date === "2026-11-29");
    expect(day29Web.state).toBe("first_attempt_correct");
    expect(day29Mob.state).toBe("first_attempt_correct");
  });

  it("3. Invalid format consumes no attempt; wrong first attempt blocks tick; later solve earns practice status only; private history stays isolated", async () => {
    setDailyClockForTest("2026-11-29T12:00:00+05:30");
    const pub = await webGet("daily-today");
    const qId = pub.json.question.id;

    // Invalid syntax -> HTTP 400, attempt_consumed = false
    const badFormat = await webPost(
      "daily-submit",
      {
        question_id: qId,
        answer: "not a valid math ???",
        idempotency_key: "stuB-nov29-bad-001",
      },
      studentBCookie,
    );
    expect(badFormat.status).toBe(400);
    expect(badFormat.json.error).toBe("format");
    expect(badFormat.json.attempt_consumed).toBe(false);

    // Student B still has 0 attempts after invalid format
    const calBefore = await webGet("daily-calendar?month=2026-11&date=2026-11-29", studentBCookie);
    expect(calBefore.json.selected_question.my_progress.attempt_count).toBe(0);
    // Student B CANNOT see Student A's attempt or tick!
    expect(calBefore.json.summary.first_attempt_solves).toBe(0);

    // First valid attempt is WRONG (pi/8)
    const wrongFirst = await webPost(
      "daily-submit",
      {
        question_id: qId,
        answer: "pi/8",
        idempotency_key: "stuB-nov29-wrong-001",
      },
      studentBCookie,
    );
    expect(wrongFirst.status).toBe(200);
    expect(wrongFirst.json.attempt_number).toBe(1);
    expect(wrongFirst.json.is_first_attempt).toBe(true);
    expect(wrongFirst.json.is_correct).toBe(false);
    expect(wrongFirst.json.earned_tick).toBe(false);
    expect(wrongFirst.json.status).toBe("attempted");

    // Second valid attempt is CORRECT (ln(2)/4) -> Solved in practice, NO green tick!
    const practiceCorrect = await webPost(
      "daily-submit",
      {
        question_id: qId,
        answer: "ln(2)/4",
        idempotency_key: "stuB-nov29-practice-002",
      },
      studentBCookie,
    );
    expect(practiceCorrect.status).toBe(200);
    expect(practiceCorrect.json.attempt_number).toBe(2);
    expect(practiceCorrect.json.is_first_attempt).toBe(false);
    expect(practiceCorrect.json.is_correct).toBe(true);
    expect(practiceCorrect.json.earned_tick).toBe(false);
    expect(practiceCorrect.json.status).toBe("practice_solved");

    const calB = await webGet("daily-calendar?month=2026-11&date=2026-11-29", studentBCookie);
    expect(calB.json.summary.first_attempt_solves).toBe(0);
    expect(calB.json.summary.practice_solves).toBe(1);
    expect(calB.json.days.find((d: { date: string }) => d.date === "2026-11-29").state).toBe(
      "practice_solved",
    );

    // Student cannot access admin daily endpoints
    expect((await webGet("admin-daily-questions", studentBCookie)).status).toBe(403);
  });

  it("4. Two simultaneous submissions cannot both become first attempt; wording edits & archiving preserve earned ticks", async () => {
    setDailyClockForTest("2026-11-30T11:00:00+05:30");

    // Teacher schedules a question for 2026-11-30 AND a future question for 2026-12-05
    const saveNov30 = await webPost(
      "admin-daily-question-save",
      {
        scheduled_date: "2026-11-30",
        status: "published",
        topic: "Integration",
        difficulty: "challenge",
        prompt_en: "Evaluate the definite integral.",
        prompt_si: "නිශ්චිත අනුකලය ගණනය කරන්න.",
        equation_latex: "I = \\int_0^{\\pi/2} \\frac{\\sin x}{\\sin x + \\cos x}\\,dx",
        answer_key: "pi/4",
      },
      ownerCookie,
    );
    expect(saveNov30.status).toBe(200);

    const saveFuture = await webPost(
      "admin-daily-question-save",
      {
        scheduled_date: "2026-12-05",
        status: "published",
        topic: "Secret Future",
        difficulty: "challenge",
        prompt_en: "FUTURE_SECRET_PROMPT_DEC05",
        answer_key: "42",
      },
      ownerCookie,
    );
    expect(saveFuture.status).toBe(200);

    // Future date is strictly inaccessible to students
    expect(
      (await webGet("daily-calendar?month=2026-12&date=2026-12-05", studentCCookie)).status,
    ).toBe(403);
    expect(
      (
        await webPost(
          "daily-submit",
          {
            question_id: saveFuture.json.id,
            answer: "42",
            idempotency_key: "stuC-future-hack-001",
          },
          studentCCookie,
        )
      ).status,
    ).toBe(403);

    // Fire two simultaneous submissions from Student C on 2026-11-30 with DIFFERENT idempotency keys
    const [r1, r2] = await Promise.all([
      webPost(
        "daily-submit",
        {
          question_id: saveNov30.json.id,
          answer: "pi/4",
          idempotency_key: "stuC-race-key-alpha",
        },
        studentCCookie,
      ),
      webPost(
        "daily-submit",
        {
          question_id: saveNov30.json.id,
          answer: "pi/4",
          idempotency_key: "stuC-race-key-beta",
        },
        studentCCookie,
      ),
    ]);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    const firstFlags = [r1.json.is_first_attempt, r2.json.is_first_attempt].filter(Boolean);
    const tickFlags = [r1.json.earned_tick, r2.json.earned_tick].filter(Boolean);
    expect(firstFlags).toHaveLength(1);
    expect(tickFlags).toHaveLength(1);

    // Teacher edits wording on 2026-11-30 and archives it -> Student C keeps their earned tick & history
    const editNov30 = await webPost(
      "admin-daily-question-save",
      {
        scheduled_date: "2026-11-30",
        status: "published",
        topic: "Integration",
        difficulty: "challenge",
        prompt_en: "Evaluate the definite integral cleanly (wording clarified).",
        prompt_si: "නිශ්චිත අනුකලය පැහැදිලිව ගණනය කරන්න.",
        equation_latex: "I = \\int_0^{\\pi/2} \\frac{\\sin x}{\\sin x + \\cos x}\\,dx",
        answer_key: "pi/4",
      },
      ownerCookie,
    );
    expect(editNov30.status).toBe(200);
    expect(editNov30.json.id).toBe(saveNov30.json.id);

    const archiveNov30 = await webPost(
      "admin-daily-question-status",
      { id: saveNov30.json.id, status: "archived" },
      ownerCookie,
    );
    expect(archiveNov30.status).toBe(200);

    const calCAfterArchive = await webGet("daily-calendar?month=2026-11", studentCCookie);
    expect(calCAfterArchive.json.summary.first_attempt_solves).toBe(1);
    expect(calCAfterArchive.json.days.find((d: { date: string }) => d.date === "2026-11-30").state).toBe(
      "first_attempt_correct",
    );
  });

  it("5. Enforces Colombo midnight rollover, past practice-only rules, unscheduled dates, tied monthly winners, zero-score months, privacy, and idempotent re-finalization", async () => {
    // At 2026-11-30 23:59:55+05:30, November is STILL in progress -> NO badge awarded yet!
    setDailyClockForTest("2026-11-30T23:59:55+05:30");
    const preClose = await finalizeClosedMonths(sql);
    expect(preClose.some((r) => r.month_key === "2026-11")).toBe(false);

    // Advance past Colombo midnight to 2026-12-01 00:00:05+05:30!
    setDailyClockForTest("2026-12-01T00:00:05+05:30");

    // 2026-12-01 is genuinely unscheduled -> public endpoint returns null cleanly
    const unscheduledToday = await webGet("daily-today");
    expect(unscheduledToday.status).toBe(200);
    expect(unscheduledToday.json.today_colombo).toBe("2026-12-01");
    expect(unscheduledToday.json.question).toBeNull();

    // Student C solves 2026-11-29 (now a PAST date!) on their first try -> earns practice ONLY, NO green tick!
    const nov29Cal = await webGet("daily-calendar?month=2026-11&date=2026-11-29", studentCCookie);
    const nov29Id = nov29Cal.json.selected_question.id;
    const pastPractice = await webPost(
      "daily-submit",
      {
        question_id: nov29Id,
        answer: "ln(2)/4",
        idempotency_key: "stuC-past-nov29-001",
      },
      studentCCookie,
    );
    expect(pastPractice.status).toBe(200);
    expect(pastPractice.json.is_live_day).toBe(false);
    expect(pastPractice.json.is_correct).toBe(true);
    expect(pastPractice.json.earned_tick).toBe(false);
    expect(pastPractice.json.status).toBe("practice_solved");

    // November 2026 has a TIE: Student A (1 tick on Nov 29) and Student C (1 tick on Nov 30); Student B has 0 ticks!
    // Re-running finalization twice MUST be idempotent and produce zero duplicates.
    await finalizeClosedMonths(sql, { targetMonthKey: "2026-11" });
    const rerun = await finalizeClosedMonths(sql, { targetMonthKey: "2026-11" });
    expect(rerun.find((r) => r.month_key === "2026-11")?.already_finalized).toBe(true);

    // Zero-score closed month (2026-10) -> finalizes with 0 winners and awards NO badges!
    const zeroMonth = await finalizeClosedMonths(sql, { targetMonthKey: "2026-10" });
    expect(zeroMonth.find((r) => r.month_key === "2026-10")?.winner_count).toBe(0);
    const octBadges = await sql`select * from daily_monthly_badge where month_key = '2026-10'`;
    expect(octBadges).toHaveLength(0);

    // Both tied winners (A and C) have the exact bilingual badge on their profile and calendar; B does not!
    const profA = await webGet("profile-data", studentACookie);
    const profB = await webGet("profile-data", studentBCookie);
    const profC = await webGet("profile-data", studentCCookie);

    expect(profA.json.monthly_solver_badges).toHaveLength(1);
    expect(profA.json.monthly_solver_badges[0].title_en).toBe("Best Problem Solver of November 2026");
    expect(profA.json.monthly_solver_badges[0].title_si).toBe(
      "2026 නොවැම්බර් මාසයේ දක්ෂතම ගැටලු විසඳන්නා",
    );
    expect(profC.json.monthly_solver_badges).toHaveLength(1);
    expect(profB.json.monthly_solver_badges).toHaveLength(0);

    // Verify leaderboard privacy on closed-month winner recognition viewed by Student B:
    // Student A opted in with alias "AlphaSolver" -> visible as "AlphaSolver"
    // Student C opted OUT -> NEVER exposes "Student Gamma" to Student B!
    const novCalViewedByB = await webGet("daily-calendar?month=2026-11", studentBCookie);
    expect(novCalViewedByB.json.month_status).toBe("closed");
    const labelsForB = novCalViewedByB.json.month_winners.map((w: { label: string }) => w.label);
    expect(labelsForB).toContain("AlphaSolver");
    expect(labelsForB).not.toContain("Student Gamma");
    expect(labelsForB).toContain("Private Student");

    // Verify Student C still sees their OWN badge on their November calendar!
    const novCalViewedByC = await webGet("daily-calendar?month=2026-11", studentCCookie);
    expect(novCalViewedByC.json.my_badge?.title_en).toBe("Best Problem Solver of November 2026");
  });
});
