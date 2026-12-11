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
import { evaluateMathExpression, isEquivalentExactAnswer } from "./math-eval.mjs";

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
function serializeQuestionForViewer(q, { todayStr, mySummary = null }) {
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
    (q.answer_key && h.toLowerCase().includes(String(q.answer_key).trim().toLowerCase()));
  return {
    id: Number(q.id),
    scheduled_date: scheduledDate,
    is_today: scheduledDate === todayStr,
    is_live_day: scheduledDate === todayStr && q.status === "published",
    is_archived: q.status === "archived",
    topic: q.topic || "Integration",
    difficulty: q.difficulty || "challenge",
    title_en: q.title_en || "",
    title_si: q.title_si || "",
    prompt_en: q.prompt_en || "",
    prompt_si: q.prompt_si || "",
    equation_latex: q.equation_latex || "",
    notation_hint_en: rawHintEn && !leaksAnswer(rawHintEn) ? rawHintEn : defaultHintEn,
    notation_hint_si: rawHintSi && !leaksAnswer(rawHintSi) ? rawHintSi : defaultHintSi,
    hint_en: q.hint_en || "",
    hint_si: q.hint_si || "",
    solution_released: Boolean(q.solution_released),
    solution_en: canRevealSolution ? q.solution_en || "" : "",
    solution_si: canRevealSolution ? q.solution_si || "" : "",
    post_id: q.linked_post_id ? Number(q.linked_post_id) : null,
    my_progress: mySummary,
  };
}

/**
 * Returns today's published public Question of the Day for Asia/Colombo.
 * Safe for signed-out visitors: never leaks answer_key, solutions, or other students' data.
 */
export async function getPublicDailyQuestion(sql, { user = null, now = currentNow() } = {}) {
  const todayStr = colomboDateString(now);
  const [q] = await sql`
    select
      id, scheduled_date, status, topic, difficulty,
      title_en, title_si, prompt_en, prompt_si, equation_latex,
      notation_hint_en, notation_hint_si, hint_en, hint_si,
      solution_en, solution_si, solution_released, linked_post_id
    from daily_question
    where scheduled_date = ${todayStr}::date
      and status = 'published'
    limit 1
  `;

  if (!q) {
    return {
      today_colombo: todayStr,
      question: null,
      viewer_role: user?.role || null,
    };
  }

  let mySummary = null;
  if (user && user.role === "student") {
    const attempts = await sql`
      select id, attempt_number, is_first_attempt, is_live_day, submitted_raw, is_correct, earned_tick, created_at
      from daily_question_attempt
      where question_id = ${q.id} and student = ${user.id}
      order by attempt_number asc
    `;
    mySummary = summarizeAttemptsForStudent(attempts);
  }

  return {
    today_colombo: todayStr,
    question: serializeQuestionForViewer(q, { todayStr, mySummary }),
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

      for (const w of winners) {
        await tx`
          insert into daily_monthly_badge(month_key, year, month, student, qualifying_count)
          values(${monthKey}, ${year}, ${month}, ${w.student}, ${maxCount})
          on conflict (month_key, student) do nothing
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
    select id, month_key, year, month, qualifying_count, awarded_at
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
      title_en: titles.title_en,
      title_si: titles.title_si,
      awarded_at: r.awarded_at,
    };
  });
}

/**
 * Returns the authenticated student's monthly calendar, qualifying tick count,
 * closed-month badge info, and the selected date's question + private attempt history.
 */
export async function getDailyCalendar(
  sql,
  { user, month = "", selectedDate = "", now = currentNow() },
) {
  requireValue(user, 401, "credentials");
  requireValue(user.role === "student", 403, "denied");

  const todayStr = colomboDateString(now);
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
    select
      id, scheduled_date, status, topic, difficulty,
      title_en, title_si, prompt_en, prompt_si, equation_latex,
      notation_hint_en, notation_hint_si, hint_en, hint_si,
      solution_en, solution_si, solution_released, linked_post_id
    from daily_question
    where scheduled_date between ${monthStart}::date and ${monthEnd}::date
      and scheduled_date <= ${todayStr}::date
      and status in ('published', 'archived')
    order by scheduled_date asc
  `;

  // Fetch THIS student's attempts in this month (strictly private to user.id)
  const monthAttempts = await sql`
    select
      id, question_id, scheduled_date, attempt_number, is_first_attempt, is_live_day,
      submitted_raw, is_correct, earned_tick, created_at
    from daily_question_attempt
    where student = ${user.id}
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
      topic: !isFuture && q && (hasPublished || hasHistory) ? q.topic : "",
      difficulty: !isFuture && q && (hasPublished || hasHistory) ? q.difficulty : "",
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
        select
          id, scheduled_date, status, topic, difficulty,
          title_en, title_si, prompt_en, prompt_si, equation_latex,
          notation_hint_en, notation_hint_si, hint_en, hint_si,
          solution_en, solution_si, solution_released, linked_post_id
        from daily_question
        where scheduled_date = ${targetDate}::date
          and scheduled_date <= ${todayStr}::date
          and status in ('published', 'archived')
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
        where question_id = ${qRow.id} and student = ${user.id}
        order by attempt_number asc
      `;
      const summary = summarizeAttemptsForStudent(qAttempts);
      if (qRow.status === "published" || summary.attempt_count > 0) {
        selectedQuestion = serializeQuestionForViewer(qRow, { todayStr, mySummary: summary });
      }
    }
  }

  // Monthly badge info for this month (only finalized for closed months)
  const [myBadgeRow] = await sql`
    select month_key, year, month, qualifying_count, awarded_at
    from daily_monthly_badge
    where month_key = ${monthKey} and student = ${user.id}
  `;
  const myBadge = myBadgeRow
    ? {
        month_key: myBadgeRow.month_key,
        year: Number(myBadgeRow.year),
        month: Number(myBadgeRow.month),
        qualifying_count: Number(myBadgeRow.qualifying_count),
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
        b.student, b.qualifying_count,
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
      };
    });
  }

  return {
    today_colombo: todayStr,
    month_key: monthKey,
    year,
    month: monthNum,
    month_status: isClosedMonth ? "closed" : "in_progress",
    selected_date: targetDate,
    days,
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

  // 1. Validate mathematical syntax BEFORE opening any attempt transaction so invalid inputs consume ZERO attempts!
  const parsed = evaluateMathExpression(rawAnswer);
  if (!parsed.ok) {
    return {
      status: 400,
      body: {
        ok: false,
        error: "format",
        format_code: parsed.code,
        attempt_consumed: false,
        message_en: parsed.message_en,
        message_si: parsed.message_si,
      },
    };
  }

  const todayStr = colomboDateString(now);

  // 2. Locate the question & verify visibility (published, and scheduled_date <= todayColombo)
  const [question] = Number.isSafeInteger(questionId) && questionId > 0
    ? await sql`
        select
          id, scheduled_date, status, answer_key, accepted_forms_json,
          solution_en, solution_si, solution_released
        from daily_question
        where id = ${questionId}
      `
    : await sql`
        select
          id, scheduled_date, status, answer_key, accepted_forms_json,
          solution_en, solution_si, solution_released
        from daily_question
        where scheduled_date = ${scheduledDateInput}::date
      `;

  if (!question) throw new Problem(404, "missing");
  const qDateStr = formatDateISO(question.scheduled_date);
  if (qDateStr > todayStr) throw new Problem(403, "denied");
  if (question.status !== "published") throw new Problem(404, "missing");

  const isLiveDay = qDateStr === todayStr;
  const acceptedForms = Array.isArray(question.accepted_forms_json)
    ? question.accepted_forms_json
    : [];
  const isCorrect = isEquivalentExactAnswer(parsed.value, question.answer_key, acceptedForms);

  const studentIdNum = Number(user.id);
  const qIdNum = Number(question.id);

  // 3. Transactional, advisory-locked insert enforcing exact idempotency and single first-attempt semantics
  const outcome = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(${studentIdNum}, ${qIdNum})`;

    const [existingIdem] = await tx`
      select
        id, attempt_number, is_first_attempt, is_live_day,
        submitted_raw, is_correct, earned_tick, created_at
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
        where question_id = ${qIdNum} and student = ${user.id}
        order by attempt_number asc
      `;
      const attemptNumber = priorAttempts.length + 1;
      const isFirstAttempt = priorAttempts.length === 0;
      const earnedTick = isFirstAttempt && isLiveDay && isCorrect;

      const [inserted] = await tx`
        insert into daily_question_attempt(
          question_id, scheduled_date, student, idempotency_key,
          attempt_number, is_first_attempt, is_live_day,
          submitted_raw, evaluated_value, is_correct, earned_tick
        )
        values(
          ${qIdNum}, ${qDateStr}::date, ${user.id}, ${idempotencyKeyRaw},
          ${attemptNumber}, ${isFirstAttempt}, ${isLiveDay},
          ${rawAnswer.trim().slice(0, 160)}, ${parsed.value}, ${isCorrect}, ${earnedTick}
        )
        returning
          id, attempt_number, is_first_attempt, is_live_day,
          submitted_raw, is_correct, earned_tick, created_at
      `;
      row = inserted;
    }

    const allAttempts = await tx`
      select
        id, attempt_number, is_first_attempt, is_live_day,
        submitted_raw, is_correct, earned_tick, created_at
      from daily_question_attempt
      where question_id = ${qIdNum} and student = ${user.id}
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

  let feedbackEn = "";
  let feedbackSi = "";
  if (row.earned_tick) {
    feedbackEn = "Correct on your first attempt! Green tick earned for today.";
    feedbackSi = "පළමු උත්සාහයෙන්ම නිවැරදියි! අද දිනයට කොළ සලකුණ ලැබුණා.";
  } else if (row.is_correct && !row.is_live_day) {
    feedbackEn = "Solved in practice! Past challenges are for practice and do not earn a green tick.";
    feedbackSi = "පුහුණුවීමේදී නිවැරදිව විසඳන ලදී! පෙර දින ගැටලු සඳහා කොළ සලකුණ නොලැබේ.";
  } else if (row.is_correct) {
    feedbackEn = "Solved in practice! Green ticks are awarded only when the first valid attempt is correct.";
    feedbackSi = "පුහුණුවීමේදී නිවැරදිව විසඳන ලදී! කොළ සලකුණ ලැබෙන්නේ පළමු වලංගු උත්සාහය නිවැරදි නම් පමණි.";
  } else if (row.is_first_attempt) {
    feedbackEn = "Not quite right. Your first attempt has been recorded — you can keep practicing below.";
    feedbackSi = "පිළිතුර නිවැරදි නොවේ. ඔබේ පළමු උත්සාහය සටහන් විය — පහතින් තවදුරටත් පුහුණු විය හැක.";
  } else {
    feedbackEn = "Not quite right yet. Check your algebra and try again in practice.";
    feedbackSi = "තවම නිවැරදි නොවේ. පියවර නැවත පරීක්ෂා කර උත්සාහ කරන්න.";
  }

  const canRevealSolution = Boolean(question.solution_released);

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
      status: summary.status,
      my_progress: summary,
      month_first_attempt_solves: monthFirstAttemptSolves,
      feedback_en: feedbackEn,
      feedback_si: feedbackSi,
      solution_released: canRevealSolution,
      solution_en: canRevealSolution ? question.solution_en || "" : "",
      solution_si: canRevealSolution ? question.solution_si || "" : "",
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
    const status = ["draft", "published", "archived"].includes(b.status) ? b.status : "published";
    const topic = typeof b.topic === "string" && b.topic.trim() ? b.topic.trim().slice(0, 80) : "Integration";
    const difficulty = ["foundation", "standard", "challenge"].includes(b.difficulty)
      ? b.difficulty
      : "challenge";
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
    const answerKey = text(b.answer_key, 160);
    const keyCheck = evaluateMathExpression(answerKey);
    requireValue(keyCheck.ok, 400, "invalid");

    const acceptedForms = Array.isArray(b.accepted_forms)
      ? b.accepted_forms
          .map((x) => (typeof x === "string" ? x.trim().slice(0, 160) : ""))
          .filter((x) => x && evaluateMathExpression(x).ok)
          .slice(0, 12)
      : [];
    const solutionEn = typeof b.solution_en === "string" ? b.solution_en.trim().slice(0, 4000) : "";
    const solutionSi = typeof b.solution_si === "string" ? b.solution_si.trim().slice(0, 4000) : "";
    const solutionReleased = Boolean(b.solution_released);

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
        scheduled_date, status, topic, difficulty,
        title_en, title_si, prompt_en, prompt_si, equation_latex,
        notation_hint_en, notation_hint_si, hint_en, hint_si,
        answer_key, accepted_forms_json, solution_en, solution_si,
        solution_released, linked_post_id, is_fixture, created_by, updated_by
      )
      values(
        ${scheduledDate}::date, ${status}, ${topic}, ${difficulty},
        ${titleEn}, ${titleSi}, ${promptEn}, ${promptSi}, ${equationLatex},
        ${notationHintEn}, ${notationHintSi}, ${hintEn}, ${hintSi},
        ${answerKey}, ${sql.json(acceptedForms)}, ${solutionEn}, ${solutionSi},
        ${solutionReleased}, ${linkedPostId}, false, ${user.id}, ${user.id}
      )
      on conflict (scheduled_date) do update set
        status = excluded.status,
        topic = excluded.topic,
        difficulty = excluded.difficulty,
        title_en = excluded.title_en,
        title_si = excluded.title_si,
        prompt_en = excluded.prompt_en,
        prompt_si = excluded.prompt_si,
        equation_latex = excluded.equation_latex,
        notation_hint_en = excluded.notation_hint_en,
        notation_hint_si = excluded.notation_hint_si,
        hint_en = excluded.hint_en,
        hint_si = excluded.hint_si,
        answer_key = excluded.answer_key,
        accepted_forms_json = excluded.accepted_forms_json,
        solution_en = excluded.solution_en,
        solution_si = excluded.solution_si,
        solution_released = excluded.solution_released,
        linked_post_id = excluded.linked_post_id,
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
    requireValue(["draft", "published", "archived"].includes(status), 400, "invalid");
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

  throw new Problem(404, "missing");
}
