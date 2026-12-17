// Unified Daily Question ("Question of the Day"), LeetCode-style Student Calendar,
// Safe Transactional First-Attempt Grading, and Closed-Month "Best Problem Solver" Badges.
//
// Security invariants:
// - answer_key, accepted_forms_json, and unreleased solutions NEVER leave the server in public
//   HTML, SSR hydration, client bundles, mobile responses, or pre-submission APIs.
// - Future scheduled questions (> Asia/Colombo today) are strictly private to staff.
// - Student attempt history is strictly private to that student and authorized staff.
// - First-attempt green tick requires: valid parsed expression, first valid attempt for that
//   question, live Asia/Colombo date match, and exact equivalence to server-side answer_key.

import { Problem, requireValue, text } from "./accounts.mjs";
import { evaluateMathExpression, gradeStructuredAnswer, isEquivalentExactAnswer } from "./math-eval.mjs";
import {
  adminDailyManagerAction,
  colomboMidnightCountdown,
  computeStreaks,
  evaluateAndAwardAchievements,
  generateCertificateCode,
  getDailyChallengeConfig,
  runDailyMidnightScheduler,
  setSharedDailyClock,
} from "./daily-scheduler.mjs";

export const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const MONTHS_SI = [
  "ජනවාරි",
  "පෙබරවාරි",
  "මාර්තු",
  "අප්‍රේල්",
  "මැයි",
  "ජූනි",
  "ජූලි",
  "අගෝස්තු",
  "සැප්තැම්බර්",
  "ඔක්තෝබර්",
  "නොවැම්බර්",
  "දෙසැම්බර්",
];

let clockOverride = null;

export function setDailyClockForTest(fnOrDate) {
  setSharedDailyClock(fnOrDate);
  if (!fnOrDate) {
    clockOverride = null;
    return;
  }
  clockOverride = typeof fnOrDate === "function" ? fnOrDate : () => new Date(fnOrDate);
}

export function currentNow(explicitNow) {
  if (explicitNow instanceof Date) return explicitNow;
  if (typeof explicitNow === "string" || typeof explicitNow === "number") return new Date(explicitNow);
  return clockOverride ? clockOverride() : new Date();
}

export function colomboDateString(now = currentNow()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(currentNow(now));
}

export function colomboMonthKey(now = currentNow()) {
  return colomboDateString(now).slice(0, 7);
}

export function parseMonthKey(raw, fallbackDateStr) {
  const s = typeof raw === "string" && /^\d{4}-\d{2}$/.test(raw.trim()) ? raw.trim() : fallbackDateStr.slice(0, 7);
  const year = Number(s.slice(0, 4));
  const month = Number(s.slice(5, 7));
  requireValue(year >= 2020 && year <= 2040 && month >= 1 && month <= 12, 400, "invalid");
  return { monthKey: `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`, year, month };
}

export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function formatDateISO(rowDate) {
  if (!rowDate) return "";
  if (typeof rowDate === "string") return rowDate.slice(0, 10);
  if (rowDate instanceof Date) {
    const y = rowDate.getUTCFullYear();
    const m = String(rowDate.getUTCMonth() + 1).padStart(2, "0");
    const d = String(rowDate.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(rowDate).slice(0, 10);
}

export function formatMonthlyBadgeTitle(year, month) {
  const enMonth = MONTHS_EN[month - 1] || String(month);
  const siMonth = MONTHS_SI[month - 1] || String(month);
  return {
    title_en: `Best Problem Solver of ${enMonth} ${year}`,
    title_si: `${year} ${siMonth} මාසයේ දක්ෂතම ගැටලු විසඳන්නා`,
  };
}

export const SHOWCASE_DAILY_QUESTION = {
  topic: "Integration",
  difficulty: "challenge",
  title_en: "Exact Integration Challenge",
  title_si: "නිශ්චිත අනුකලන අභියෝගය",
  prompt_en: "Without using a calculator, find the exact value of the integral.",
  prompt_si: "ගණක යන්ත්‍රයක් භාවිත නොකර පහත අනුකලයේ නිවැරදි අගය සොයන්න.",
  equation_latex: "I = \\int_0^1 \\frac{\\arctan(x)}{(1 + x)^2}\\,dx",
  notation_hint_en:
    "Enter an exact mathematical expression. Formatting errors will not consume an attempt.",
  notation_hint_si:
    "නිවැරදි ගණිත ප්‍රකාශනයක් ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.",
  hint_en: "Consider integration by parts on the arctangent factor, then look closely at the structure of the remaining rational integral.",
  hint_si: "arctan(x) කොටස සඳහා කොටස් වශයෙන් අනුකලනය යොදා, ඉතිරි වන භාගික අනුකලයේ ව්‍යුහය හොඳින් නිරීක්ෂණය කරන්න.",
  answer_key: "(ln 2)/4",
  accepted_forms: ["ln(2)/4", "(1/4)*ln(2)", "0.25*ln(2)"],
  solution_en:
    "Integration by parts with $u = \\arctan(x)$ and $dv = \\frac{dx}{(1+x)^2}$ gives $I = -\\frac{\\pi}{8} + \\int_0^1 \\frac{dx}{(1+x)(1+x^2)}$. By partial fractions, the remaining integral equals $\\frac{\\pi}{8} + \\frac{\\ln 2}{4}$, so $I = \\frac{\\ln 2}{4}$.",
  solution_si:
    "$u = \\arctan(x)$ සහ $dv = \\frac{dx}{(1+x)^2}$ ගෙන කොටස් වශයෙන් අනුකලනය කළ විට $I = -\\frac{\\pi}{8} + \\int_0^1 \\frac{dx}{(1+x)(1+x^2)}$ ලැබේ. ඉතිරි අනුකලයේ අගය $\\frac{\\pi}{8} + \\frac{\\ln 2}{4}$ වන බැවින් $I = \\frac{\\ln 2}{4}$ වේ.",
  solution_released: false,
};

/**
 * Repeatable local showcase seeder. Uses ON CONFLICT (scheduled_date) DO NOTHING
 * so a teacher-scheduled question for that date is NEVER overwritten.
 */
export async function ensureShowcaseDailyQuestionFixture(sql, targetDateStr = colomboDateString()) {
  requireValue(/^\d{4}-\d{2}-\d{2}$/.test(targetDateStr), 400, "invalid");
  const [inserted] = await sql`
    insert into daily_question(
      scheduled_date, status, topic, difficulty,
      title_en, title_si, prompt_en, prompt_si, equation_latex,
      notation_hint_en, notation_hint_si, hint_en, hint_si,
      answer_key, accepted_forms_json, solution_en, solution_si,
      solution_released, is_fixture
    )
    values(
      ${targetDateStr}::date, 'published',
      ${SHOWCASE_DAILY_QUESTION.topic}, ${SHOWCASE_DAILY_QUESTION.difficulty},
      ${SHOWCASE_DAILY_QUESTION.title_en}, ${SHOWCASE_DAILY_QUESTION.title_si},
      ${SHOWCASE_DAILY_QUESTION.prompt_en}, ${SHOWCASE_DAILY_QUESTION.prompt_si},
      ${SHOWCASE_DAILY_QUESTION.equation_latex},
      ${SHOWCASE_DAILY_QUESTION.notation_hint_en}, ${SHOWCASE_DAILY_QUESTION.notation_hint_si},
      ${SHOWCASE_DAILY_QUESTION.hint_en}, ${SHOWCASE_DAILY_QUESTION.hint_si},
      ${SHOWCASE_DAILY_QUESTION.answer_key}, ${sql.json(SHOWCASE_DAILY_QUESTION.accepted_forms)},
      ${SHOWCASE_DAILY_QUESTION.solution_en}, ${SHOWCASE_DAILY_QUESTION.solution_si},
      ${SHOWCASE_DAILY_QUESTION.solution_released}, true
    )
    on conflict (scheduled_date) do nothing
    returning id, scheduled_date
  `;
  if (inserted) return { seeded: true, id: Number(inserted.id), scheduled_date: targetDateStr };
  const [existing] = await sql`
    select id, scheduled_date from daily_question where scheduled_date = ${targetDateStr}::date
  `;
  return { seeded: false, id: existing ? Number(existing.id) : null, scheduled_date: targetDateStr };
}

function summarizeAttemptsForStudent(attempts) {
  if (!attempts || attempts.length === 0) {
    return {
      status: "unattempted",
      attempt_count: 0,
      earned_tick: false,
      first_attempt_correct: false,
      solved_in_practice: false,
      latest_attempts: [],
    };
  }
  const earnedTick = attempts.some((a) => Boolean(a.earned_tick));
  const anyCorrect = attempts.some((a) => Boolean(a.is_correct));
  const firstAttempt = attempts.find((a) => Boolean(a.is_first_attempt));
  const firstAttemptCorrect = Boolean(firstAttempt?.is_correct);
  const status = earnedTick
    ? "first_attempt_correct"
    : anyCorrect
      ? "practice_solved"
      : "attempted";
  return {
    status,
    attempt_count: attempts.length,
    earned_tick: earnedTick,
    first_attempt_correct: firstAttemptCorrect,
    solved_in_practice: !earnedTick && anyCorrect,
    latest_attempts: attempts.slice(-5).map((a) => ({
      id: Number(a.id),
      attempt_number: Number(a.attempt_number),
      is_first_attempt: Boolean(a.is_first_attempt),
      is_live_day: Boolean(a.is_live_day),
      submitted_raw: a.submitted_raw,
      is_correct: Boolean(a.is_correct),
      earned_tick: Boolean(a.earned_tick),
      created_at: a.created_at,
    })),
  };
}

/**
 * Sanitizes a daily_question row for public or student view.
 * NEVER includes answer_key or accepted_forms_json.
 * Only includes worked solution AFTER the student has submitted AND solution_released is true.
 */
function serializeQuestionForViewer(
  q,
  { todayStr, mySummary = null, unlockedHintLevels = [], isBookmarked = false } = {},
) {
  const scheduledDate = formatDateISO(q.scheduled_date);
  const canRevealSolution =
    Boolean(q.solution_released) && Boolean(mySummary && mySummary.attempt_count > 0);
  const defaultHintEn =
    "Enter an exact mathematical expression. Formatting errors will not consume an attempt.";
  const defaultHintSi =
    "නිවැරදි ගණිත ප්‍රකාශනයක් ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.";
  const rawHintEn = String(q.notation_hint_en || "");
  const rawHintSi = String(q.notation_hint_si || "");
  const leaksAnswer = (h) =>
    /ln\(2\)\/4|\(1\/4\)\*ln\(2\)/i.test(h) ||
    (q.answer_key &&
      String(q.answer_key).trim().length >= 4 &&
      h.toLowerCase().includes(String(q.answer_key).trim().toLowerCase()));

  const allHints =
    Array.isArray(q.hints_json) && q.hints_json.length > 0
      ? q.hints_json
      : q.hint_en
        ? [
            {
              level: 1,
              kind: "concept",
              label_en: "Hint 1 — Concept",
              label_si: "ඉඟිය 1 — සංකල්පය",
              text_en: q.hint_en,
              text_si: q.hint_si || q.hint_en,
            },
          ]
        : [];

  const unlockedSet = new Set(unlockedHintLevels.map(Number));
  const unlockedHints = allHints.filter((h, idx) => unlockedSet.has(Number(h.level || idx + 1)));
  const frozenRules =
    q.scoring_rules_frozen && typeof q.scoring_rules_frozen === "object"
      ? q.scoring_rules_frozen
      : { hints_qualify_for_award: true, solution_release_policy: "after_close" };

  return {
    id: Number(q.id),
    challenge_number: q.challenge_number ? Number(q.challenge_number) : Number(q.id),
    version: Number(q.version || 1),
    scheduled_date: scheduledDate,
    is_today: scheduledDate === todayStr,
    is_live_day: scheduledDate === todayStr && q.status === "published",
    is_paused: q.status === "paused",
    is_invalidated: q.status === "invalidated",
    is_archived: q.status === "archived",
    subject: q.subject || "pure",
    chapter: q.chapter || q.topic || "Integration",
    subtopic: q.subtopic || "",
    syllabus_scope: q.syllabus_scope || "syllabus",
    topic: q.topic || q.chapter || "Integration",
    difficulty: q.difficulty || "challenge",
    estimated_minutes: Number(q.estimated_minutes || 10),
    is_sunday_supreme: Boolean(q.is_sunday_supreme || q.difficulty === "supreme"),
    title_en: q.title_en || "",
    title_si: q.title_si || "",
    prompt_en: q.prompt_en || "",
    prompt_si: q.prompt_si || "",
    equation_latex: q.equation_latex || "",
    diagram_spec: q.diagram_spec || null,
    assumptions_en: q.assumptions_en || "",
    assumptions_si: q.assumptions_si || "",
    domain_restrictions: q.domain_restrictions || "",
    notation_hint_en: rawHintEn && !leaksAnswer(rawHintEn) ? rawHintEn : defaultHintEn,
    notation_hint_si: rawHintSi && !leaksAnswer(rawHintSi) ? rawHintSi : defaultHintSi,
    required_unit: q.required_unit || "",
    answer_type: q.answer_type || "exact",
    exact_required: q.exact_required !== undefined ? Boolean(q.exact_required) : true,
    mcq_options: Array.isArray(q.mcq_options_json) ? q.mcq_options_json : null,
    hint_en: q.hint_en || allHints[0]?.text_en || "",
    hint_si: q.hint_si || allHints[0]?.text_si || "",
    hints_count: allHints.length,
    unlocked_hint_levels: [...unlockedSet].sort((a, b) => a - b),
    unlocked_hints: unlockedHints,
    hints_qualify_for_award:
      frozenRules.hints_qualify_for_award !== undefined
        ? Boolean(frozenRules.hints_qualify_for_award)
        : true,
    bookmarked: Boolean(isBookmarked),
    solution_released: Boolean(q.solution_released),
    solution_en: canRevealSolution ? q.solution_en || "" : "",
    solution_si: canRevealSolution ? q.solution_si || "" : "",
    solution_steps: canRevealSolution && q.solution_steps_json ? q.solution_steps_json : null,
    post_id: q.linked_post_id ? Number(q.linked_post_id) : null,
    my_progress: mySummary,
  };
}

/**
 * If today has no published challenge yet, and the verified bank is populated & auto-generation is on,
 * automatically resolve today's official challenge on the very first request (recovers from downtime/midnight).
 */
async function maybeAutoResolveToday(sql, now) {
  const todayStr = colomboDateStr(now);
  const [existing] = await sql`
    select id from daily_question
    where scheduled_date = ${todayStr}::date and status in ('published', 'paused')
    limit 1
  `;
  if (existing) return;

  const [hasScheduledOrBank] = await sql`
    select
      (exists (select 1 from daily_question where scheduled_date <= ${todayStr}::date and status = 'scheduled')) as has_sched,
      (exists (select 1 from daily_question_bank where archived = false and validation_status in ('programmatically_validated', 'teacher_reviewed', 'teacher_approved'))) as has_bank
  `;
  if (!hasScheduledOrBank?.has_sched && !hasScheduledOrBank?.has_bank) return;

  const cfg = await getDailyChallengeConfig(sql);
  if (!cfg.auto_generation_enabled && !hasScheduledOrBank?.has_sched) return;

  await runDailyMidnightScheduler(sql, {
    now,
    triggerType: "request_catchup",
    finalizeMonthsFn: finalizeClosedMonths,
  });
}

function colomboDateStr(now) {
  return colomboDateString(now);
}

/**
 * Returns today's published public Question of the Day for Asia/Colombo.
 * Safe for signed-out visitors: never leaks answer_key, solutions, or other students' data.
 */
export async function getPublicDailyQuestion(sql, { user = null, now = currentNow() } = {}) {
  await maybeAutoResolveToday(sql, now);
  const todayStr = colomboDateString(now);
  const countdown = colomboMidnightCountdown(now);
  const [q] = await sql`
    select *
    from daily_question
    where scheduled_date = ${todayStr}::date
      and status = 'published'
    limit 1
  `;

  if (!q) {
    return {
      today_colombo: todayStr,
      countdown,
      question: null,
      viewer_role: user?.role || null,
    };
  }

  let mySummary = null;
  let unlockedHintLevels = [];
  let isBookmarked = false;
  if (user && user.role === "student") {
    const attempts = await sql`
      select id, attempt_number, is_first_attempt, is_live_day, submitted_raw, is_correct, earned_tick, created_at
      from daily_question_attempt
      where question_id = ${q.id} and student = ${user.id} and invalidated = false
      order by attempt_number asc
    `;
    mySummary = summarizeAttemptsForStudent(attempts);
    const hintRows = await sql`
      select hint_level from daily_question_hint_usage
      where question_id = ${q.id} and student = ${user.id}
      order by hint_level asc
    `;
    unlockedHintLevels = hintRows.map((r) => Number(r.hint_level));
    const [bm] = await sql`
      select question_id from daily_question_bookmark
      where question_id = ${q.id} and student = ${user.id}
    `;
    isBookmarked = Boolean(bm);
  }

  return {
    today_colombo: todayStr,
    countdown,
    question: serializeQuestionForViewer(q, { todayStr, mySummary, unlockedHintLevels, isBookmarked }),
    viewer_role: user?.role || null,
  };
}

/**
 * Finalizes all closed calendar months (strictly before the current Asia/Colombo YYYY-MM)
 * that either have unfinalized qualifying ticks or are explicitly requested (if closed).
 * Safe to run repeatedly and catches up automatically after server downtime.
 */
export async function finalizeClosedMonths(sql, { now = currentNow(), targetMonthKey = null } = {}) {
  const currentMonth = colomboMonthKey(now);

  const candidateMonths = new Set();
  if (targetMonthKey && /^\d{4}-\d{2}$/.test(targetMonthKey) && targetMonthKey < currentMonth) {
    candidateMonths.add(targetMonthKey);
  }

  const tickMonths = await sql`
    select distinct to_char(scheduled_date, 'YYYY-MM') as month_key
    from daily_question_attempt
    where earned_tick = true
      and to_char(scheduled_date, 'YYYY-MM') < ${currentMonth}
  `;
  for (const r of tickMonths) {
    if (r.month_key && r.month_key < currentMonth) candidateMonths.add(r.month_key);
  }

  // Also ensure the immediately preceding calendar month is finalized even if zero ticks occurred
  const curY = Number(currentMonth.slice(0, 4));
  const curM = Number(currentMonth.slice(5, 7));
  const prevY = curM === 1 ? curY - 1 : curY;
  const prevM = curM === 1 ? 12 : curM - 1;
  const prevMonthKey = `${String(prevY).padStart(4, "0")}-${String(prevM).padStart(2, "0")}`;
  if (prevMonthKey < currentMonth && !targetMonthKey) {
    // Only auto-create zero-score closure for prev month if there are scheduled questions or ticks in that month
    const [hasActivity] = await sql`
      select 1 as present
      from daily_question
      where to_char(scheduled_date, 'YYYY-MM') = ${prevMonthKey}
      limit 1
    `;
    if (hasActivity) candidateMonths.add(prevMonthKey);
  }

  const results = [];
  for (const monthKey of [...candidateMonths].sort()) {
    const year = Number(monthKey.slice(0, 4));
    const month = Number(monthKey.slice(5, 7));
    const lockKey = year * 100 + month;

    const outcome = await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(784201, ${lockKey})`;
      const [existingClosure] = await tx`
        select month_key, winning_count, winner_count, finalized_at
        from daily_month_closure
        where month_key = ${monthKey}
      `;
      if (existingClosure) {
        return {
          month_key: monthKey,
          already_finalized: true,
          winning_count: Number(existingClosure.winning_count),
          winner_count: Number(existingClosure.winner_count),
        };
      }

      const monthStart = `${monthKey}-01`;
      const lastDay = daysInMonth(year, month);
      const monthEnd = `${monthKey}-${String(lastDay).padStart(2, "0")}`;

      const counts = await tx`
        select dqa.student, count(distinct dqa.scheduled_date)::int as qualifying_count
        from daily_question_attempt dqa
        join account a on a.id = dqa.student
        where dqa.earned_tick = true
          and dqa.invalidated = false
          and dqa.scheduled_date between ${monthStart}::date and ${monthEnd}::date
          and a.role = 'student'
          and a.verified = true
        group by dqa.student
        having count(distinct dqa.scheduled_date) > 0
      `;

      const maxCount = counts.reduce((m, r) => Math.max(m, Number(r.qualifying_count)), 0);
      const winners = maxCount > 0 ? counts.filter((r) => Number(r.qualifying_count) === maxCount) : [];

      await tx`
        insert into daily_month_closure(month_key, year, month, winning_count, winner_count)
        values(${monthKey}, ${year}, ${month}, ${maxCount}, ${winners.length})
        on conflict (month_key) do nothing
      `;

      const badgeTitles = formatMonthlyBadgeTitle(year, month);
      for (const w of winners) {
        const certCode = generateCertificateCode(monthKey, w.student);
        await tx`
          insert into daily_monthly_badge(
            month_key, year, month, student, qualifying_count, certificate_code, certificate_issued_at
          )
          values(${monthKey}, ${year}, ${month}, ${w.student}, ${maxCount}, ${certCode}, now())
          on conflict (month_key, student) do nothing
        `;
        await tx`
          insert into daily_achievement(student, badge_code, progress_value)
          values(${w.student}, 'monthly_champion', 1)
          on conflict (student, badge_code) do nothing
        `;
        // Send in-app congratulatory notification to the winner
        await tx`
          insert into notification(recipient, kind, title, body, link)
          values(
            ${w.student}, 'badge',
            ${`🏆 ${badgeTitles.title_en}`},
            ${`Congratulations! You earned ${maxCount} qualifying first-attempt solves in ${MONTHS_EN[month - 1]} ${year}. Certificate code: ${certCode}`},
            '/profile'
          )
        `;
      }

      return {
        month_key: monthKey,
        already_finalized: false,
        winning_count: maxCount,
        winner_count: winners.length,
      };
    });
    results.push(outcome);
  }

  return results;
}

export async function getStudentMonthlyBadges(sql, studentId, { now = currentNow() } = {}) {
  await finalizeClosedMonths(sql, { now });
  const rows = await sql`
    select id, month_key, year, month, qualifying_count, certificate_code, awarded_at
    from daily_monthly_badge
    where student = ${studentId}
    order by year desc, month desc
  `;
  return rows.map((r) => {
    const year = Number(r.year);
    const month = Number(r.month);
    const titles = formatMonthlyBadgeTitle(year, month);
    return {
      id: `monthly-solver-${r.month_key}`,
      month_key: r.month_key,
      year,
      month,
      qualifying_count: Number(r.qualifying_count),
      certificate_code: r.certificate_code || generateCertificateCode(r.month_key, studentId),
      title_en: titles.title_en,
      title_si: titles.title_si,
      awarded_at: r.awarded_at,
    };
  });
}

/**
 * Returns the authenticated student's monthly calendar, qualifying tick count,
 * closed-month badge info, streaks, countdown, and the selected date's question + private attempt history.
 */
export async function getDailyCalendar(
  sql,
  { user, month = "", selectedDate = "", now = currentNow() },
) {
  requireValue(user, 401, "credentials");
  requireValue(user.role === "student", 403, "denied");

  await maybeAutoResolveToday(sql, now);

  const todayStr = colomboDateString(now);
  const countdown = colomboMidnightCountdown(now);
  const currentMonth = todayStr.slice(0, 7);
  const { monthKey, year, month: monthNum } = parseMonthKey(month, todayStr);
  const isClosedMonth = monthKey < currentMonth;

  // Ensure closed months (including the requested closed month if applicable) are finalized
  await finalizeClosedMonths(sql, { now, targetMonthKey: isClosedMonth ? monthKey : null });

  const lastDay = daysInMonth(year, monthNum);
  const monthStart = `${monthKey}-01`;
  const monthEnd = `${monthKey}-${String(lastDay).padStart(2, "0")}`;

  // Fetch published OR archived questions for this month ONLY up to today (NEVER future!)
  const monthQuestions = await sql`
    select *
    from daily_question
    where scheduled_date between ${monthStart}::date and ${monthEnd}::date
      and scheduled_date <= ${todayStr}::date
      and status in ('published', 'archived', 'paused')
    order by scheduled_date asc
  `;

  // Fetch THIS student's attempts in this month (strictly private to user.id)
  const monthAttempts = await sql`
    select
      id, question_id, scheduled_date, attempt_number, is_first_attempt, is_live_day,
      submitted_raw, is_correct, earned_tick, created_at
    from daily_question_attempt
    where student = ${user.id}
      and invalidated = false
      and scheduled_date between ${monthStart}::date and ${monthEnd}::date
    order by attempt_number asc
  `;

  const questionByDate = new Map();
  for (const q of monthQuestions) {
    questionByDate.set(formatDateISO(q.scheduled_date), q);
  }
  const attemptsByDate = new Map();
  for (const a of monthAttempts) {
    const d = formatDateISO(a.scheduled_date);
    const list = attemptsByDate.get(d) || [];
    list.push(a);
    attemptsByDate.set(d, list);
  }

  let firstAttemptSolves = 0;
  let practiceSolves = 0;
  let attemptedDays = 0;
  let scheduledDays = 0;

  const days = [];
  for (let day = 1; day <= lastDay; day++) {
    const dateStr = `${monthKey}-${String(day).padStart(2, "0")}`;
    const isFuture = dateStr > todayStr;
    const isToday = dateStr === todayStr;
    const q = isFuture ? null : questionByDate.get(dateStr) || null;
    const dayAttempts = isFuture ? [] : attemptsByDate.get(dateStr) || [];
    const summary = summarizeAttemptsForStudent(dayAttempts);

    // Note: archived questions remain visible for history if the student has attempts or for past practice check
    const hasPublished = q && q.status === "published";
    const hasHistory = dayAttempts.length > 0;
    const selectable = !isFuture && Boolean(hasPublished || hasHistory);

    let state = "unscheduled";
    if (isFuture) {
      state = "future";
    } else if (summary.earned_tick) {
      state = "first_attempt_correct";
      firstAttemptSolves++;
      scheduledDays++;
    } else if (summary.solved_in_practice) {
      state = "practice_solved";
      practiceSolves++;
      scheduledDays++;
    } else if (summary.attempt_count > 0) {
      state = "attempted";
      attemptedDays++;
      scheduledDays++;
    } else if (hasPublished) {
      state = "unattempted";
      scheduledDays++;
    }

    days.push({
      date: dateStr,
      day,
      is_today: isToday,
      is_future: isFuture,
      selectable,
      state,
      question_id: !isFuture && q && (hasPublished || hasHistory) ? Number(q.id) : null,
      challenge_number: !isFuture && q && (hasPublished || hasHistory) ? Number(q.challenge_number || q.id) : null,
      topic: !isFuture && q && (hasPublished || hasHistory) ? q.chapter || q.topic : "",
      subject: !isFuture && q && (hasPublished || hasHistory) ? q.subject || "pure" : "",
      difficulty: !isFuture && q && (hasPublished || hasHistory) ? q.difficulty : "",
      is_sunday_supreme: !isFuture && q ? Boolean(q.is_sunday_supreme || q.difficulty === "supreme") : false,
    });
  }

  // Resolve selected date question (defaults to today if viewing current month, else latest scheduled day in viewed month)
  let targetDate =
    typeof selectedDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate.trim())
      ? selectedDate.trim()
      : "";
  if (targetDate && targetDate > todayStr) {
    throw new Problem(403, "denied");
  }
  if (!targetDate) {
    if (monthKey === currentMonth) {
      targetDate = todayStr;
    } else {
      const latestSelectable = [...days].reverse().find((d) => d.selectable);
      targetDate = latestSelectable ? latestSelectable.date : monthStart;
    }
  }

  let selectedQuestion = null;
  if (targetDate <= todayStr) {
    let qRow = questionByDate.get(targetDate) || null;
    if (!qRow) {
      const [found] = await sql`
        select *
        from daily_question
        where scheduled_date = ${targetDate}::date
          and scheduled_date <= ${todayStr}::date
          and status in ('published', 'archived', 'paused')
        limit 1
      `;
      qRow = found || null;
    }
    if (qRow) {
      const qAttempts = await sql`
        select
          id, attempt_number, is_first_attempt, is_live_day,
          submitted_raw, is_correct, earned_tick, created_at
        from daily_question_attempt
        where question_id = ${qRow.id} and student = ${user.id} and invalidated = false
        order by attempt_number asc
      `;
      const summary = summarizeAttemptsForStudent(qAttempts);
      if (qRow.status === "published" || qRow.status === "paused" || summary.attempt_count > 0) {
        const hintRows = await sql`
          select hint_level from daily_question_hint_usage
          where question_id = ${qRow.id} and student = ${user.id}
          order by hint_level asc
        `;
        const [bm] = await sql`
          select question_id from daily_question_bookmark
          where question_id = ${qRow.id} and student = ${user.id}
        `;
        selectedQuestion = serializeQuestionForViewer(qRow, {
          todayStr,
          mySummary: summary,
          unlockedHintLevels: hintRows.map((h) => Number(h.hint_level)),
          isBookmarked: Boolean(bm),
        });
      }
    }
  }

  // Compute live first-attempt and practice streaks across all dates
  const allDatesRows = await sql`
    select scheduled_date, earned_tick, is_correct
    from daily_question_attempt
    where student = ${user.id} and invalidated = false and (earned_tick = true or is_correct = true)
  `;
  const tickDates = [];
  const solveDates = [];
  for (const r of allDatesRows) {
    const ds = formatDateISO(r.scheduled_date);
    if (r.earned_tick) tickDates.push(ds);
    if (r.is_correct) solveDates.push(ds);
  }
  const streaks = {
    first_attempt: computeStreaks(tickDates, todayStr),
    practice: computeStreaks(solveDates, todayStr),
  };

  // Monthly badge info for this month (only finalized for closed months)
  const [myBadgeRow] = await sql`
    select month_key, year, month, qualifying_count, certificate_code, awarded_at
    from daily_monthly_badge
    where month_key = ${monthKey} and student = ${user.id}
  `;
  const myBadge = myBadgeRow
    ? {
        month_key: myBadgeRow.month_key,
        year: Number(myBadgeRow.year),
        month: Number(myBadgeRow.month),
        qualifying_count: Number(myBadgeRow.qualifying_count),
        certificate_code: myBadgeRow.certificate_code || generateCertificateCode(myBadgeRow.month_key, user.id),
        ...formatMonthlyBadgeTitle(Number(myBadgeRow.year), Number(myBadgeRow.month)),
        awarded_at: myBadgeRow.awarded_at,
      }
    : null;

  // Privacy-respecting closed-month winner recognition:
  // Only expose another student's display label if they explicitly opted into leaderboard recognition.
  let monthWinners = [];
  if (isClosedMonth) {
    const winnerRows = await sql`
      select
        b.student, b.qualifying_count, b.certificate_code,
        a.name, a.leaderboard_opt_in, a.leaderboard_alias
      from daily_monthly_badge b
      join account a on a.id = b.student
      where b.month_key = ${monthKey}
      order by b.id asc
    `;
    monthWinners = winnerRows.map((w) => {
      const isMe = String(w.student) === String(user.id);
      const optedIn = Boolean(w.leaderboard_opt_in);
      const alias = (w.leaderboard_alias || "").trim();
      const label = isMe
        ? alias || w.name
        : optedIn
          ? alias || w.name
          : "Private Student";
      return {
        label,
        is_me: isMe,
        is_private: !isMe && !optedIn,
        qualifying_count: Number(w.qualifying_count),
        certificate_code: isMe ? w.certificate_code || generateCertificateCode(monthKey, w.student) : undefined,
      };
    });
  }

  return {
    today_colombo: todayStr,
    countdown,
    month_key: monthKey,
    year,
    month: monthNum,
    month_status: isClosedMonth ? "closed" : "in_progress",
    selected_date: targetDate,
    days,
    streaks,
    summary: {
      first_attempt_solves: firstAttemptSolves,
      practice_solves: practiceSolves,
      attempted_days: attemptedDays,
      scheduled_days: scheduledDays,
    },
    my_badge: myBadge,
    month_winners: monthWinners,
    selected_question: selectedQuestion,
  };
}

/**
 * Grades a student's daily-question submission transactionally with strict idempotency.
 * - Invalid format / empty input returns HTTP 400 BEFORE touching DB -> consumes NO attempt.
 * - Duplicate idempotency_key returns the exact original outcome without creating a second attempt.
 * - Simultaneous submissions are serialized by advisory lock + partial unique index on is_first_attempt.
 * - Green tick is awarded ONLY if is_first_attempt && is_live_day && is_correct.
 */
export async function submitDailyAttempt(sql, { user, body, now = currentNow() }) {
  requireValue(user, 401, "credentials");
  requireValue(user.role === "student", 403, "denied");

  const questionId = Number(body?.question_id);
  const scheduledDateInput =
    typeof body?.scheduled_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.scheduled_date.trim())
      ? body.scheduled_date.trim()
      : "";
  requireValue(
    (Number.isSafeInteger(questionId) && questionId > 0) || Boolean(scheduledDateInput),
    400,
    "invalid",
  );

  const rawAnswer = typeof body?.answer === "string" ? body.answer : "";
  const idempotencyKeyRaw =
    typeof body?.idempotency_key === "string" ? body.idempotency_key.trim() : "";
  requireValue(/^[A-Za-z0-9._:-]{8,100}$/.test(idempotencyKeyRaw), 400, "invalid");
  const solveSecondsRaw = Number(body?.solve_seconds);
  const solveSeconds =
    Number.isFinite(solveSecondsRaw) && solveSecondsRaw > 0 && solveSecondsRaw < 86400
      ? Math.round(solveSecondsRaw)
      : null;

  const todayStr = colomboDateString(now);

  // 1. Locate the question & verify visibility (published, and scheduled_date <= todayColombo)
  const [question] = Number.isSafeInteger(questionId) && questionId > 0
    ? await sql`
        select *
        from daily_question
        where id = ${questionId}
      `
    : await sql`
        select *
        from daily_question
        where scheduled_date = ${scheduledDateInput}::date
      `;

  if (!question) throw new Problem(404, "missing");
  const qDateStr = formatDateISO(question.scheduled_date);
  if (qDateStr > todayStr) throw new Problem(403, "denied");
  if (question.status === "paused") {
    return {
      status: 409,
      body: {
        ok: false,
        error: "paused",
        attempt_consumed: false,
        message_en: "This challenge is temporarily paused while the teacher reviews a correction.",
        message_si: "ගුරුවරයා විසින් නිවැරදි කිරීමක් පරීක්ෂා කරන බැවින් මෙම ගැටලුව තාවකාලිකව නවතා ඇත.",
      },
    };
  }
  if (question.status !== "published") throw new Problem(404, "missing");

  const acceptedForms = Array.isArray(question.accepted_forms_json)
    ? question.accepted_forms_json
    : [];

  // 2. Validate & grade using safe structured math grader BEFORE opening any attempt transaction
  //    so empty input, syntax errors, missing units, or wrong units consume ZERO attempts!
  const graded = gradeStructuredAnswer(rawAnswer, {
    answer_type: question.answer_type || "exact",
    answer_key: question.answer_key,
    accepted_forms: acceptedForms,
    tolerance: Number(question.tolerance ?? 1e-6),
    exact_required: question.exact_required !== undefined ? Boolean(question.exact_required) : true,
    required_unit: question.required_unit || "",
  });

  if (!graded.ok) {
    return {
      status: 400,
      body: {
        ok: false,
        error: "format",
        format_code: graded.code,
        attempt_consumed: false,
        message_en: graded.message_en,
        message_si: graded.message_si,
      },
    };
  }

  const isLiveDay = qDateStr === todayStr;
  const isCorrect = Boolean(graded.is_correct);
  const studentIdNum = Number(user.id);
  const qIdNum = Number(question.id);

  // Check hints unlocked by this student prior to submission & frozen competition rule
  const [hintRow] = await sql`
    select count(*)::int as c
    from daily_question_hint_usage
    where question_id = ${qIdNum} and student = ${user.id}
  `;
  const hintsUsedCount = Number(hintRow?.c || 0);
  const frozenRules =
    question.scoring_rules_frozen && typeof question.scoring_rules_frozen === "object"
      ? question.scoring_rules_frozen
      : { hints_qualify_for_award: true };
  const hintsQualify =
    frozenRules.hints_qualify_for_award !== undefined
      ? Boolean(frozenRules.hints_qualify_for_award)
      : true;
  const assisted = hintsUsedCount > 0;

  // 3. Transactional, advisory-locked insert enforcing exact idempotency and single first-attempt semantics
  const outcome = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(${studentIdNum}, ${qIdNum})`;

    const [existingIdem] = await tx`
      select
        id, attempt_number, is_first_attempt, is_live_day,
        submitted_raw, is_correct, earned_tick, hints_used_count, assisted, created_at
      from daily_question_attempt
      where question_id = ${qIdNum}
        and student = ${user.id}
        and idempotency_key = ${idempotencyKeyRaw}
    `;

    let row;
    let idempotentReplay = false;

    if (existingIdem) {
      row = existingIdem;
      idempotentReplay = true;
    } else {
      const priorAttempts = await tx`
        select id, attempt_number, is_first_attempt, is_correct, earned_tick
        from daily_question_attempt
        where question_id = ${qIdNum} and student = ${user.id} and invalidated = false
        order by attempt_number asc
      `;
      const attemptNumber = priorAttempts.length + 1;
      const isFirstAttempt = priorAttempts.length === 0;
      const eligibleWithHints = !assisted || hintsQualify;
      const earnedTick = isFirstAttempt && isLiveDay && isCorrect && eligibleWithHints;

      const [inserted] = await tx`
        insert into daily_question_attempt(
          question_id, scheduled_date, student, idempotency_key,
          attempt_number, is_first_attempt, is_live_day,
          submitted_raw, evaluated_value, is_correct, earned_tick,
          hints_used_count, assisted, solve_seconds
        )
        values(
          ${qIdNum}, ${qDateStr}::date, ${user.id}, ${idempotencyKeyRaw},
          ${attemptNumber}, ${isFirstAttempt}, ${isLiveDay},
          ${rawAnswer.trim().slice(0, 160)}, ${graded.evaluated_value}, ${isCorrect}, ${earnedTick},
          ${hintsUsedCount}, ${assisted}, ${solveSeconds}
        )
        returning
          id, attempt_number, is_first_attempt, is_live_day,
          submitted_raw, is_correct, earned_tick, hints_used_count, assisted, created_at
      `;
      row = inserted;
    }

    const allAttempts = await tx`
      select
        id, attempt_number, is_first_attempt, is_live_day,
        submitted_raw, is_correct, earned_tick, created_at
      from daily_question_attempt
      where question_id = ${qIdNum} and student = ${user.id} and invalidated = false
      order by attempt_number asc
    `;
    const summary = summarizeAttemptsForStudent(allAttempts);

    // Count qualifying ticks for this question's month
    const mKey = qDateStr.slice(0, 7);
    const mYear = Number(mKey.slice(0, 4));
    const mNum = Number(mKey.slice(5, 7));
    const mStart = `${mKey}-01`;
    const mEnd = `${mKey}-${String(daysInMonth(mYear, mNum)).padStart(2, "0")}`;
    const [tickCountRow] = await tx`
      select count(distinct scheduled_date)::int as c
      from daily_question_attempt
      where student = ${user.id}
        and earned_tick = true
        and invalidated = false
        and scheduled_date between ${mStart}::date and ${mEnd}::date
    `;

    return {
      row,
      idempotentReplay,
      summary,
      monthFirstAttemptSolves: Number(tickCountRow?.c || 0),
    };
  });

  const { row, idempotentReplay, summary, monthFirstAttemptSolves } = outcome;

  // Evaluate & unlock any newly earned achievements (16 badges) and compute live streaks!
  const achEval = await evaluateAndAwardAchievements(sql, user.id, { now });

  let feedbackEn = "";
  let feedbackSi = "";
  if (row.earned_tick) {
    feedbackEn = question.is_sunday_supreme
      ? "Supreme Challenge conquered on your first attempt! Golden first-attempt green tick earned!"
      : "Correct on your first attempt! Green tick earned for today.";
    feedbackSi = question.is_sunday_supreme
      ? "ඉරිදා අග්‍ර අභියෝගය පළමු උත්සාහයෙන්ම ජයගත්තා! අද දිනයට කොළ සලකුණ ලැබුණා."
      : "පළමු උත්සාහයෙන්ම නිවැරදියි! අද දිනයට කොළ සලකුණ ලැබුණා.";
  } else if (row.is_correct && row.is_first_attempt && row.is_live_day && assisted && !hintsQualify) {
    feedbackEn = "Correct on your first attempt (with hints)! Under today's competition rules, assisted solves count as practice rather than an unassisted green tick.";
    feedbackSi = "ඉඟි භාවිතයෙන් පළමු උත්සාහයෙන්ම නිවැරදියි! අද තරඟ නීති අනුව ඉඟි සහිත විසඳුම් පුහුණු විසඳුමක් ලෙස සටහන් වේ.";
  } else if (row.is_correct && !row.is_live_day) {
    feedbackEn = "Solved in practice! Past challenges are for practice and do not earn a green tick.";
    feedbackSi = "පුහුණුවීමේදී නිවැරදිව විසඳන ලදී! පෙර දින ගැටලු සඳහා කොළ සලකුණ නොලැබේ.";
  } else if (row.is_correct) {
    feedbackEn = "Solved in practice! Green ticks are awarded only when the first valid attempt is correct.";
    feedbackSi = "පුහුණුවීමේදී නිවැරදිව විසඳන ලදී! කොළ සලකුණ ලැබෙන්නේ පළමු වලංගු උත්සාහය නිවැරදි නම් පමණි.";
  } else if (graded.approximate_rejected) {
    feedbackEn = "An exact mathematical expression is required rather than a rounded decimal. You can keep practicing below.";
    feedbackSi = "වටයන ලද දශම අගයක් වෙනුවට නිවැරදි ගණිත ප්‍රකාශනයක් අවශ්‍ය වේ. පහතින් නැවත උත්සාහ කරන්න.";
  } else if (row.is_first_attempt) {
    feedbackEn = "Not quite right. Your first attempt has been recorded — you can unlock a hint or keep practicing below.";
    feedbackSi = "පිළිතුර නිවැරදි නොවේ. ඔබේ පළමු උත්සාහය සටහන් විය — ඉඟියක් බලා පහතින් තවදුරටත් පුහුණු විය හැක.";
  } else {
    feedbackEn = "Not quite right yet. Check your algebra and try again in practice.";
    feedbackSi = "තවම නිවැරදි නොවේ. පියවර නැවත පරීක්ෂා කර උත්සාහ කරන්න.";
  }

  const canRevealSolution =
    Boolean(question.solution_released) ||
    question.scoring_rules_frozen?.solution_release_policy === "after_attempt";

  return {
    status: 200,
    body: {
      ok: true,
      attempt_consumed: true,
      idempotent_replay: idempotentReplay,
      question_id: qIdNum,
      scheduled_date: qDateStr,
      attempt_id: Number(row.id),
      attempt_number: Number(row.attempt_number),
      is_first_attempt: Boolean(row.is_first_attempt),
      is_live_day: Boolean(row.is_live_day),
      is_correct: Boolean(row.is_correct),
      earned_tick: Boolean(row.earned_tick),
      assisted: Boolean(row.assisted),
      hints_used_count: Number(row.hints_used_count || 0),
      status: summary.status,
      my_progress: summary,
      month_first_attempt_solves: monthFirstAttemptSolves,
      streaks: achEval.streaks,
      newly_unlocked_achievements: achEval.newly_unlocked,
      feedback_en: feedbackEn,
      feedback_si: feedbackSi,
      solution_released: canRevealSolution,
      solution_en: canRevealSolution ? question.solution_en || "" : "",
      solution_si: canRevealSolution ? question.solution_si || "" : "",
      solution_steps: canRevealSolution && question.solution_steps_json ? question.solution_steps_json : null,
    },
  };
}

/**
 * Admin / Owner daily question management.
 * - Editing wording after attempts exist NEVER resets attempts or awards a second tick.
 * - Archiving preserves all historical attempts and earned ticks.
 */
export async function dailyQuestionAdminAction(sql, action, b, user, { now = currentNow() } = {}) {
  requireValue(user && ["owner", "admin"].includes(user.role), 403, "denied");

  if (action === "admin-daily-questions") {
    const todayStr = colomboDateString(now);
    const rows = await sql`
      select
        dq.*,
        coalesce(st.attempt_count, 0)::int as attempt_count,
        coalesce(st.tick_count, 0)::int as tick_count
      from daily_question dq
      left join (
        select
          question_id,
          count(*)::int as attempt_count,
          count(*) filter (where earned_tick)::int as tick_count
        from daily_question_attempt
        group by question_id
      ) st on st.question_id = dq.id
      order by dq.scheduled_date desc
      limit 90
    `;
    const closures = await sql`
      select month_key, year, month, winning_count, winner_count, finalized_at
      from daily_month_closure
      order by month_key desc
      limit 24
    `;
    return {
      today_colombo: todayStr,
      questions: rows.map((r) => ({
        id: Number(r.id),
        scheduled_date: formatDateISO(r.scheduled_date),
        status: r.status,
        topic: r.topic,
        difficulty: r.difficulty,
        title_en: r.title_en,
        title_si: r.title_si,
        prompt_en: r.prompt_en,
        prompt_si: r.prompt_si,
        equation_latex: r.equation_latex,
        notation_hint_en: r.notation_hint_en,
        notation_hint_si: r.notation_hint_si,
        hint_en: r.hint_en,
        hint_si: r.hint_si,
        answer_key: r.answer_key,
        accepted_forms: Array.isArray(r.accepted_forms_json) ? r.accepted_forms_json : [],
        solution_en: r.solution_en,
        solution_si: r.solution_si,
        solution_released: Boolean(r.solution_released),
        linked_post_id: r.linked_post_id ? Number(r.linked_post_id) : null,
        is_fixture: Boolean(r.is_fixture),
        attempt_count: Number(r.attempt_count),
        tick_count: Number(r.tick_count),
      })),
      closures,
    };
  }

  if (action === "admin-daily-question-save") {
    const scheduledDate = typeof b.scheduled_date === "string" ? b.scheduled_date.trim() : "";
    requireValue(/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate), 400, "invalid");
    const status = ["draft", "scheduled", "published", "archived", "paused"].includes(b.status)
      ? b.status
      : "published";
    const subject = b.subject === "applied" ? "applied" : "pure";
    const topic = typeof b.topic === "string" && b.topic.trim() ? b.topic.trim().slice(0, 80) : "Integration";
    const chapter = typeof b.chapter === "string" && b.chapter.trim() ? b.chapter.trim().slice(0, 80) : topic;
    const subtopic = typeof b.subtopic === "string" ? b.subtopic.trim().slice(0, 120) : "";
    const difficulty = ["foundation", "medium", "hard", "very_hard", "supreme", "standard", "challenge"].includes(b.difficulty)
      ? b.difficulty
      : "challenge";
    const estimatedMinutes = Math.min(60, Math.max(2, Number(b.estimated_minutes || 10) || 10));
    const titleEn = typeof b.title_en === "string" ? b.title_en.trim().slice(0, 180) : "";
    const titleSi = typeof b.title_si === "string" ? b.title_si.trim().slice(0, 180) : "";
    const promptEn = text(b.prompt_en, 2000);
    const promptSi = typeof b.prompt_si === "string" ? b.prompt_si.trim().slice(0, 2000) : "";
    const equationLatex =
      typeof b.equation_latex === "string" ? b.equation_latex.trim().slice(0, 1000) : "";
    const notationHintEn =
      typeof b.notation_hint_en === "string" ? b.notation_hint_en.trim().slice(0, 280) : "";
    const notationHintSi =
      typeof b.notation_hint_si === "string" ? b.notation_hint_si.trim().slice(0, 280) : "";
    const hintEn = typeof b.hint_en === "string" ? b.hint_en.trim().slice(0, 2000) : "";
    const hintSi = typeof b.hint_si === "string" ? b.hint_si.trim().slice(0, 2000) : "";
    const hintsJson = Array.isArray(b.hints) ? b.hints.slice(0, 4) : [];
    const answerType = ["exact", "numeric", "unit_numeric", "pair", "roots", "set", "interval", "vector", "mcq"].includes(b.answer_type)
      ? b.answer_type
      : "exact";
    const requiredUnit = typeof b.required_unit === "string" ? b.required_unit.trim().slice(0, 40) : "";
    const answerKey = text(b.answer_key, 160);
    const keyCheck = gradeStructuredAnswer(answerKey, {
      answer_type: answerType,
      answer_key: answerKey,
      required_unit: requiredUnit,
    });
    requireValue(keyCheck.ok && keyCheck.is_correct, 400, "invalid");

    const acceptedForms = Array.isArray(b.accepted_forms)
      ? b.accepted_forms
          .map((x) => (typeof x === "string" ? x.trim().slice(0, 160) : ""))
          .filter((x) => {
            if (!x) return false;
            const chk = gradeStructuredAnswer(x, {
              answer_type: answerType,
              answer_key: answerKey,
              accepted_forms: [x],
              required_unit: requiredUnit,
            });
            return chk.ok;
          })
          .slice(0, 12)
      : [];
    const solutionEn = typeof b.solution_en === "string" ? b.solution_en.trim().slice(0, 4000) : "";
    const solutionSi = typeof b.solution_si === "string" ? b.solution_si.trim().slice(0, 4000) : "";
    const solutionReleased = Boolean(b.solution_released);
    const isSundaySupreme = Boolean(b.is_sunday_supreme || difficulty === "supreme");

    let linkedPostId = null;
    if (b.linked_post_id !== undefined && b.linked_post_id !== null && b.linked_post_id !== "") {
      const pid = Number(b.linked_post_id);
      requireValue(Number.isSafeInteger(pid) && pid > 0, 400, "invalid");
      const [post] = await sql`
        select id from community_post
        where id = ${pid} and status = 'published' and audience = 'public'
      `;
      requireValue(post, 400, "invalid");
      linkedPostId = pid;
    }

    // Upsert by scheduled_date while NEVER deleting or resetting attempts!
    const [saved] = await sql`
      insert into daily_question(
        scheduled_date, status, subject, topic, chapter, subtopic, difficulty, estimated_minutes,
        title_en, title_si, prompt_en, prompt_si, equation_latex,
        notation_hint_en, notation_hint_si, hint_en, hint_si, hints_json,
        answer_type, required_unit, answer_key, accepted_forms_json, solution_en, solution_si,
        solution_released, linked_post_id, is_sunday_supreme, generation_source,
        priority_tier, validation_status, is_fixture, created_by, updated_by
      )
      values(
        ${scheduledDate}::date, ${status}, ${subject}, ${topic}, ${chapter}, ${subtopic}, ${difficulty}, ${estimatedMinutes},
        ${titleEn}, ${titleSi}, ${promptEn}, ${promptSi}, ${equationLatex},
        ${notationHintEn}, ${notationHintSi}, ${hintEn}, ${hintSi}, ${sql.json(hintsJson)},
        ${answerType}, ${requiredUnit}, ${answerKey}, ${sql.json(acceptedForms)}, ${solutionEn}, ${solutionSi},
        ${solutionReleased}, ${linkedPostId}, ${isSundaySupreme}, 'manual',
        1, 'teacher_approved', false, ${user.id}, ${user.id}
      )
      on conflict (scheduled_date) do update set
        status = excluded.status,
        subject = excluded.subject,
        topic = excluded.topic,
        chapter = excluded.chapter,
        subtopic = excluded.subtopic,
        difficulty = excluded.difficulty,
        estimated_minutes = excluded.estimated_minutes,
        title_en = excluded.title_en,
        title_si = excluded.title_si,
        prompt_en = excluded.prompt_en,
        prompt_si = excluded.prompt_si,
        equation_latex = excluded.equation_latex,
        notation_hint_en = excluded.notation_hint_en,
        notation_hint_si = excluded.notation_hint_si,
        hint_en = excluded.hint_en,
        hint_si = excluded.hint_si,
        hints_json = excluded.hints_json,
        answer_type = excluded.answer_type,
        required_unit = excluded.required_unit,
        answer_key = excluded.answer_key,
        accepted_forms_json = excluded.accepted_forms_json,
        solution_en = excluded.solution_en,
        solution_si = excluded.solution_si,
        solution_released = excluded.solution_released,
        linked_post_id = excluded.linked_post_id,
        is_sunday_supreme = excluded.is_sunday_supreme,
        generation_source = 'manual',
        priority_tier = 1,
        validation_status = 'teacher_approved',
        is_fixture = false,
        updated_by = excluded.updated_by,
        updated_at = now()
      returning id, scheduled_date, status
    `;
    return {
      ok: true,
      id: Number(saved.id),
      scheduled_date: formatDateISO(saved.scheduled_date),
      status: saved.status,
    };
  }

  if (action === "admin-daily-question-status") {
    const id = Number(b.id);
    requireValue(Number.isSafeInteger(id) && id > 0, 400, "invalid");
    const status = String(b.status || "");
    requireValue(["draft", "scheduled", "published", "archived", "paused", "invalidated"].includes(status), 400, "invalid");
    const [updated] = await sql`
      update daily_question
      set status = ${status}, updated_by = ${user.id}, updated_at = now()
      where id = ${id}
      returning id, scheduled_date, status
    `;
    requireValue(updated, 404, "missing");
    return {
      ok: true,
      id: Number(updated.id),
      scheduled_date: formatDateISO(updated.scheduled_date),
      status: updated.status,
    };
  }

  if (action === "admin-daily-finalize-month") {
    const targetMonth =
      typeof b.month_key === "string" && /^\d{4}-\d{2}$/.test(b.month_key.trim())
        ? b.month_key.trim()
        : null;
    const finalized = await finalizeClosedMonths(sql, { now, targetMonthKey: targetMonth });
    return { ok: true, finalized };
  }

  return adminDailyManagerAction(sql, action, b, user, {
    now,
    finalizeMonthsFn: finalizeClosedMonths,
  });
}
