// Integral Academy — Autonomous Midnight Daily Challenge Scheduler,
// 16 Achievement Badges, Annual Activity Heatmap, Certificates, Archive,
// Progressive Hints, Bookmarks, Reports, Discussions & 10-Tab Admin Manager.

import crypto from "node:crypto";
import { Problem, requireValue, text } from "./accounts.mjs";
import { emitFeedEvent } from "./feed-events.mjs";
import {
  WEEKLY_DIFFICULTY_DEFAULT,
  PURE_MATHS_CHAPTERS,
  APPLIED_MATHS_CHAPTERS,
  DIFFICULTY_LEVELS,
} from "./al-syllabus-taxonomy.mjs";
import {
  ALL_TEMPLATES,
  generateFromTemplate,
  generateVerifiedQuestionPool,
  getFutureAiAdapterStatus,
  listTemplateSummaries,
  normalizeQuestionRecord,
} from "./math-question-engine.mjs";
import { gradeStructuredAnswer } from "./math-eval.mjs";

export const ACHIEVEMENT_CATALOG = [
  {
    code: "first_green_tick",
    category: "milestone",
    icon: "tick_spark",
    title_en: "First Green Tick",
    title_si: "පළමු කොළ සලකුණ",
    desc_en: "Solve your first daily challenge correctly on the very first attempt.",
    desc_si: "දෛනික ගැටලුවක් පළමු උත්සාහයෙන්ම නිවැරදිව විසඳන්න.",
    target: 1,
  },
  {
    code: "streak_3",
    category: "streak",
    icon: "flame_bronze",
    title_en: "3-Day Problem Streak",
    title_si: "දින 3 අඛණ්ඩ විසඳුම්",
    desc_en: "Earn a first-attempt green tick for 3 consecutive Sri Lankan days.",
    desc_si: "අඛණ්ඩව දින 3 ක් පළමු උත්සාහයෙන්ම නිවැරදිව විසඳන්න.",
    target: 3,
  },
  {
    code: "streak_7",
    category: "streak",
    icon: "flame_silver",
    title_en: "7-Day Problem Streak",
    title_si: "දින 7 අඛණ්ඩ විසඳුම්",
    desc_en: "Maintain a 7-day consecutive first-attempt streak.",
    desc_si: "අඛණ්ඩව දින 7 ක පළමු උත්සාහ ජයග්‍රහණ රැල්ලක් පවත්වා ගන්න.",
    target: 7,
  },
  {
    code: "streak_14",
    category: "streak",
    icon: "flame_gold",
    title_en: "14-Day Problem Streak",
    title_si: "දින 14 අඛණ්ඩ විසඳුම්",
    desc_en: "Maintain a 14-day consecutive first-attempt streak.",
    desc_si: "අඛණ්ඩව දින 14 ක පළමු උත්සාහ ජයග්‍රහණ රැල්ලක් පවත්වා ගන්න.",
    target: 14,
  },
  {
    code: "streak_30",
    category: "streak",
    icon: "flame_diamond",
    title_en: "30-Day Unstoppable Streak",
    title_si: "දින 30 අඛණ්ඩ විශිෂ්ටත්වය",
    desc_en: "Earn first-attempt green ticks for 30 consecutive days.",
    desc_si: "අඛණ්ඩව දින 30 ක් පළමු උත්සාහයෙන්ම කොළ සලකුණ ලබාගන්න.",
    target: 30,
  },
  {
    code: "perfect_week",
    category: "streak",
    icon: "calendar_star",
    title_en: "Perfect Week",
    title_si: "පරිපූර්ණ සතිය",
    desc_en: "Earn green ticks on all 7 days of a Monday–Sunday week.",
    desc_si: "සඳුදා සිට ඉරිදා දක්වා සම්පූර්ණ සතියේම දින 7 හිම කොළ සලකුණ ලබාගන්න.",
    target: 7,
  },
  {
    code: "perfect_month",
    category: "championship",
    icon: "crown_emerald",
    title_en: "Perfect Month",
    title_si: "පරිපූර්ණ මාසය",
    desc_en: "Earn a green tick on every scheduled day of a calendar month (min 20 days).",
    desc_si: "කැලැන්ඩර මාසයක සියලුම නියමිත දිනවල කොළ සලකුණ ලබාගන්න.",
    target: 20,
  },
  {
    code: "sunday_supreme_slayer",
    category: "difficulty",
    icon: "trophy_gold",
    title_en: "Sunday Supreme Conqueror",
    title_si: "ඉරිදා අග්‍ර අභියෝග ජයග්‍රාහක",
    desc_en: "Solve a Sunday Supreme Challenge on your first attempt.",
    desc_si: "ඉරිදා අග්‍ර අභියෝගයක් පළමු උත්සාහයෙන්ම නිවැරදිව විසඳන්න.",
    target: 1,
  },
  {
    code: "sunday_supreme_5",
    category: "difficulty",
    icon: "crown_gold",
    title_en: "Supreme Grandmaster",
    title_si: "අග්‍ර අභියෝග මහා විශාරද",
    desc_en: "Conquer 5 Sunday Supreme Challenges on your first attempt.",
    desc_si: "ඉරිදා අග්‍ර අභියෝග 5 ක් පළමු උත්සාහයෙන්ම ජයගන්න.",
    target: 5,
  },
  {
    code: "pure_master_10",
    category: "subject",
    icon: "integral_blue",
    title_en: "Pure Mathematics Specialist",
    title_si: "ශුද්ධ ගණිත විශේෂඥ",
    desc_en: "Solve 10 Pure Mathematics daily challenges correctly.",
    desc_si: "ශුද්ධ ගණිත දෛනික ගැටලු 10 ක් නිවැරදිව විසඳන්න.",
    target: 10,
  },
  {
    code: "applied_master_10",
    category: "subject",
    icon: "vector_amber",
    title_en: "Applied Mathematics Specialist",
    title_si: "ව්‍යවහාරික ගණිත විශේෂඥ",
    desc_en: "Solve 10 Applied Mathematics daily challenges correctly.",
    desc_si: "ව්‍යවහාරික ගණිත දෛනික ගැටලු 10 ක් නිවැරදිව විසඳන්න.",
    target: 10,
  },
  {
    code: "calculus_ace",
    category: "subject",
    icon: "sigma_indigo",
    title_en: "Calculus Virtuoso",
    title_si: "කලන ශූරයා",
    desc_en: "Solve 5 Calculus (Limits, Differentiation, Integration, ODE) challenges.",
    desc_si: "කලන ගණිත දෛනික ගැටලු 5 ක් නිවැරදිව විසඳන්න.",
    target: 5,
  },
  {
    code: "mechanics_ace",
    category: "subject",
    icon: "pulley_teal",
    title_en: "Mechanics Strategist",
    title_si: "යාන්ත්‍ර විද්‍යා ශූරයා",
    desc_en: "Solve 5 Mechanics (Kinematics, Projectiles, Dynamics, SHM, Statics) challenges.",
    desc_si: "යාන්ත්‍ර විද්‍යා දෛනික ගැටලු 5 ක් නිවැරදිව විසඳන්න.",
    target: 5,
  },
  {
    code: "unassisted_5",
    category: "mastery",
    icon: "shield_pure",
    title_en: "No-Hint Purist",
    title_si: "ඉඟි රහිත ශූරයා",
    desc_en: "Solve 5 daily challenges on the first attempt without unlocking any hints.",
    desc_si: "කිසිදු ඉඟියක් භාවිත නොකර ගැටලු 5 ක් පළමු උත්සාහයෙන්ම විසඳන්න.",
    target: 5,
  },
  {
    code: "century_50",
    category: "milestone",
    icon: "medal_platinum",
    title_en: "50 Daily Solves",
    title_si: "දෛනික විසඳුම් 50",
    desc_en: "Solve 50 total daily challenges (live or archive practice).",
    desc_si: "සජීවී හෝ පුහුණු දෛනික ගැටලු 50 ක් සම්පූර්ණ කරන්න.",
    target: 50,
  },
  {
    code: "monthly_champion",
    category: "championship",
    icon: "laurel_gold",
    title_en: "Best Problem Solver of the Month",
    title_si: "මාසයේ දක්ෂතම ගැටලු විසඳන්නා",
    desc_en: "Win the closed-month Integral Academy Daily Challenge Championship.",
    desc_si: "Integral Academy මාසික ගැටලු විසඳීමේ ශූරතාව දිනාගන්න.",
    target: 1,
  },
];

// Asia/Colombo is permanently UTC+05:30 (no DST)
const COLOMBO_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

export function addDaysISO(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function dayOfWeekKeyColombo(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sunday..6=Saturday
  return ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][dow];
}

let sharedClockOverride = null;
export function setSharedDailyClock(fnOrDate) {
  if (!fnOrDate) {
    sharedClockOverride = null;
    return;
  }
  sharedClockOverride = typeof fnOrDate === "function" ? fnOrDate : () => new Date(fnOrDate);
}
export function sharedNow(explicitNow) {
  if (explicitNow instanceof Date) return explicitNow;
  if (typeof explicitNow === "string" || typeof explicitNow === "number") return new Date(explicitNow);
  return sharedClockOverride ? sharedClockOverride() : new Date();
}

export function colomboDateStrFromDate(now = sharedNow()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Returns exact server-authoritative countdown info to the next 12:00 AM Asia/Colombo midnight.
 */
export function colomboMidnightCountdown(now = new Date()) {
  const todayStr = colomboDateStrFromDate(now);
  const tomorrowStr = addDaysISO(todayStr, 1);
  const [ty, tm, td] = tomorrowStr.split("-").map(Number);
  // 00:00:00 Asia/Colombo = UTC midnight minus 5h30m
  const nextMidnightUtcMs = Date.UTC(ty, tm - 1, td, 0, 0, 0) - COLOMBO_OFFSET_MS;
  const secondsRemaining = Math.max(0, Math.ceil((nextMidnightUtcMs - now.getTime()) / 1000));
  return {
    today_colombo: todayStr,
    next_date_colombo: tomorrowStr,
    server_now: now.toISOString(),
    next_midnight_iso: new Date(nextMidnightUtcMs).toISOString(),
    seconds_until_next_challenge: secondsRemaining,
  };
}

export function generateCertificateCode(monthKey, studentId) {
  const cleanMonth = String(monthKey || "").replace("-", "");
  const hash = crypto
    .createHash("sha256")
    .update(`IA-CERT:${monthKey}:${studentId}:v21`)
    .digest("hex")
    .slice(0, 6)
    .toUpperCase();
  return `IA-BPS-${cleanMonth}-${hash}`;
}

function defaultNotationForBankRow(row) {
  const type = row.answer_type || "exact";
  if (type === "unit_numeric" && row.required_unit) {
    return {
      en: `Enter your numerical answer with unit ${row.required_unit}. Formatting errors never consume an attempt.`,
      si: `ඔබේ සංඛ්‍යාත්මක පිළිතුර ${row.required_unit} ඒකකය සමඟ ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.`,
    };
  }
  if (type === "pair") {
    return {
      en: "Enter an ordered pair such as (a, b). Formatting errors never consume an attempt.",
      si: "(a, b) ආකාරයෙන් පිළිවෙළ යුගලයක් ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.",
    };
  }
  if (type === "roots" || type === "set") {
    return {
      en: "Enter all roots separated by commas. Formatting errors never consume an attempt.",
      si: "සියලු මූල කොමාවකින් වෙන් කර ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.",
    };
  }
  if (type === "interval") {
    return {
      en: "Enter an interval such as (a, b) or [a, b]. Formatting errors never consume an attempt.",
      si: "(a, b) හෝ [a, b] ආකාරයෙන් අන්තරය ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.",
    };
  }
  if (type === "vector") {
    return {
      en: "Enter a vector such as ai + bj or <a, b>. Formatting errors never consume an attempt.",
      si: "ai + bj හෝ <a, b> ආකාරයෙන් දෛශිකය ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.",
    };
  }
  return {
    en: "Enter an exact mathematical expression (fractions, √, π, ln, sin/cos). Formatting errors never consume an attempt.",
    si: "නිවැරදි ගණිත ප්‍රකාශනයක් ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.",
  };
}

export async function getDailyChallengeConfig(sql) {
  const [row] = await sql`select * from daily_challenge_config where id = 1`;
  if (row) {
    return {
      auto_generation_enabled: Boolean(row.auto_generate_enabled),
      horizon_days: Number(row.horizon_days || 35),
      replenish_threshold: Number(row.replenish_threshold_days || 14),
      pure_target_pct: Number(row.pure_pct || 50),
      applied_target_pct: Number(row.applied_pct || 50),
      weekly_difficulty:
        row.weekly_difficulty_json && typeof row.weekly_difficulty_json === "object"
          ? { ...WEEKLY_DIFFICULTY_DEFAULT, ...row.weekly_difficulty_json }
          : { ...WEEKLY_DIFFICULTY_DEFAULT },
      syllabus_version: row.syllabus_version || "2019-lk-al",
      enabled_chapters: Array.isArray(row.enabled_chapters_json) ? row.enabled_chapters_json : [],
      hints_qualify_for_award: Boolean(row.hints_qualify_for_award),
      solution_release_policy: row.solution_release_policy || "after_close",
      spoiler_hold_enabled: Boolean(row.spoiler_hold_active_comments),
      ai_adapter_enabled: false, // Hard $0.00 AI spending cap
      last_scheduler_run_at: row.last_scheduler_run_at || null,
      last_published_date: row.last_published_date || null,
      updated_at: row.updated_at,
    };
  }
  return {
    auto_generation_enabled: true,
    horizon_days: 35,
    replenish_threshold: 14,
    pure_target_pct: 50,
    applied_target_pct: 50,
    weekly_difficulty: { ...WEEKLY_DIFFICULTY_DEFAULT },
    syllabus_version: "2019-lk-al",
    enabled_chapters: [],
    hints_qualify_for_award: true,
    solution_release_policy: "after_close",
    spoiler_hold_enabled: true,
    ai_adapter_enabled: false,
    last_scheduler_run_at: null,
    last_published_date: null,
    updated_at: null,
  };
}

export async function saveDailyChallengeConfig(sql, body, user) {
  requireValue(user && ["owner", "admin"].includes(user.role), 403, "denied");
  const cur = await getDailyChallengeConfig(sql);
  const autoGen =
    body.auto_generation_enabled !== undefined
      ? Boolean(body.auto_generation_enabled)
      : cur.auto_generation_enabled;
  const horizon = Math.min(365, Math.max(7, Number(body.horizon_days ?? cur.horizon_days) || 35));
  const threshold = Math.min(90, Math.max(3, Number(body.replenish_threshold ?? cur.replenish_threshold) || 14));
  const purePct = Math.min(100, Math.max(0, Number(body.pure_target_pct ?? cur.pure_target_pct) || 50));
  const appliedPct = 100 - purePct;
  const weeklyDiff =
    body.weekly_difficulty && typeof body.weekly_difficulty === "object"
      ? { ...WEEKLY_DIFFICULTY_DEFAULT, ...body.weekly_difficulty }
      : cur.weekly_difficulty;
  const syllabusVersion =
    typeof body.syllabus_version === "string" && body.syllabus_version.trim()
      ? body.syllabus_version.trim().slice(0, 60)
      : cur.syllabus_version;
  const enabledChapters = Array.isArray(body.enabled_chapters)
    ? body.enabled_chapters.map((c) => String(c).trim()).filter(Boolean).slice(0, 120)
    : cur.enabled_chapters;
  const hintsQualify =
    body.hints_qualify_for_award !== undefined
      ? Boolean(body.hints_qualify_for_award)
      : cur.hints_qualify_for_award;
  const releasePolicy = ["after_close", "after_attempt", "manual"].includes(body.solution_release_policy)
    ? body.solution_release_policy
    : cur.solution_release_policy;
  const spoilerHold =
    body.spoiler_hold_enabled !== undefined
      ? Boolean(body.spoiler_hold_enabled)
      : cur.spoiler_hold_enabled;

  await sql`
    insert into daily_challenge_config(
      id, auto_generate_enabled, horizon_days, replenish_threshold_days,
      pure_pct, applied_pct, weekly_difficulty_json,
      syllabus_version, enabled_chapters_json, hints_qualify_for_award,
      solution_release_policy, spoiler_hold_active_comments,
      updated_by, updated_at
    )
    values(
      1, ${autoGen}, ${horizon}, ${threshold},
      ${purePct}, ${appliedPct}, ${sql.json(weeklyDiff)},
      ${syllabusVersion}, ${sql.json(enabledChapters)}, ${hintsQualify},
      ${releasePolicy}, ${spoilerHold},
      ${user.id}, now()
    )
    on conflict (id) do update set
      auto_generate_enabled = excluded.auto_generate_enabled,
      horizon_days = excluded.horizon_days,
      replenish_threshold_days = excluded.replenish_threshold_days,
      pure_pct = excluded.pure_pct,
      applied_pct = excluded.applied_pct,
      weekly_difficulty_json = excluded.weekly_difficulty_json,
      syllabus_version = excluded.syllabus_version,
      enabled_chapters_json = excluded.enabled_chapters_json,
      hints_qualify_for_award = excluded.hints_qualify_for_award,
      solution_release_policy = excluded.solution_release_policy,
      spoiler_hold_active_comments = excluded.spoiler_hold_active_comments,
      updated_by = excluded.updated_by,
      updated_at = now()
  `;

  await sql`
    insert into daily_challenge_audit(actor, action, details)
    values(${user.id}, 'config_updated', ${sql.json({ horizon, purePct, appliedPct, hintsQualify, releasePolicy })})
  `;

  return getDailyChallengeConfig(sql);
}

/**
 * Idempotently populates `daily_question_bank` with 430+ independently validated questions
 * (curated + 64 mathematical templates + 12 emergency fallbacks). Never overwrites teacher edits.
 */
export async function ensureDailyBankPopulated(
  sql,
  { targetCount = 430, baseSeed = "ia-al-2026-v1", forceRefresh = false } = {},
) {
  const [countRow] = await sql`select count(*)::int as c from daily_question_bank where archived = false`;
  const existingCount = Number(countRow?.c || 0);
  if (!forceRefresh && existingCount >= 365) {
    return { seeded: 0, total_bank: existingCount, skipped: true };
  }

  const { pool, stats } = generateVerifiedQuestionPool({ targetCount, baseSeed });
  const existingFps = new Set(
    (await sql`select content_fingerprint from daily_question_bank`).map((r) => r.content_fingerprint),
  );
  let inserted = 0;

  for (const q of pool) {
    if (existingFps.has(q.content_fingerprint)) continue;
    const isFallback = q.generation_source === "emergency_fallback";
    const [row] = await sql`
      insert into daily_question_bank(
        bank_code, content_fingerprint, generation_source, template_id, template_version, seed,
        subject, chapter, subtopic, syllabus_scope, difficulty, estimated_minutes,
        title_en, title_si, prompt_en, prompt_si, equation_latex,
        diagram_spec, assumptions_en, assumptions_si, domain_restrictions,
        required_unit, answer_type, answer_key, accepted_forms_json, tolerance,
        exact_required, mcq_options_json, hints_json, solution_en, solution_si,
        solution_steps_json, validation_method, validation_status, validation_report,
        is_emergency_fallback, archived
      )
      values(
        ${q.bank_code}, ${q.content_fingerprint}, ${q.generation_source}, ${q.template_id || ""}, ${q.template_version || "1.0"}, ${q.seed || ""},
        ${q.subject}, ${q.chapter}, ${q.subtopic}, ${q.syllabus_scope}, ${q.difficulty}, ${q.estimated_minutes},
        ${q.title_en}, ${q.title_si}, ${q.prompt_en}, ${q.prompt_si}, ${q.equation_latex},
        ${sql.json(q.diagram_spec || {})}, ${q.assumptions_en}, ${q.assumptions_si}, ${q.domain_restrictions},
        ${q.required_unit}, ${q.answer_type}, ${q.answer_key}, ${sql.json(q.accepted_forms || [])}, ${q.tolerance},
        ${q.exact_required}, ${sql.json(q.mcq_options || [])}, ${sql.json(q.hints || [])}, ${q.solution_en}, ${q.solution_si},
        ${sql.json(q.solution_steps || {})}, ${q.validation_method}, ${q.validation_status}, ${sql.json(q.validation_report || {})},
        ${isFallback}, false
      )
      on conflict (bank_code) do nothing
      returning id
    `;
    if (row) {
      inserted++;
      existingFps.add(q.content_fingerprint);
    }
  }

  await sql`update daily_challenge_config set last_validation_at = now() where id = 1`;

  const [afterRow] = await sql`select count(*)::int as c from daily_question_bank where archived = false`;
  return {
    seeded: inserted,
    total_bank: Number(afterRow?.c || 0),
    stats,
    skipped: false,
  };
}

function tierOfBankRow(c) {
  if (c.is_emergency_fallback || c.generation_source === "emergency_fallback") return 4;
  if (c.generation_source === "manual") return 1;
  if (c.generation_source === "curated") return 2;
  return 3;
}

/**
 * Selects the best validated bank item for a given target date respecting:
 * - Priority tiers (1 manual -> 2 curated -> 3 template -> 4 emergency_fallback)
 * - Difficulty match for weekday (Monday-Sunday)
 * - Pure / Applied balance toward configured percentage
 * - Chapter & template diversity (avoiding consecutive repeats)
 * - Never repeating an already-scheduled `content_fingerprint`
 */
function pickBestBankCandidate(
  candidates,
  { targetSubject, targetDifficulty, recentChapters, recentTemplates, usedFingerprints },
) {
  const eligible = candidates.filter(
    (c) =>
      !c.archived &&
      ["programmatically_validated", "teacher_reviewed", "teacher_approved"].includes(c.validation_status) &&
      !usedFingerprints.has(c.content_fingerprint),
  );
  if (eligible.length === 0) return null;

  // Keep reserved emergency fallbacks strictly as last resort when primary pool is exhausted
  const primary = eligible.filter((c) => tierOfBankRow(c) <= 3);
  const pool = primary.length > 0 ? primary : eligible;

  let best = null;
  let bestScore = -Infinity;

  for (const c of pool) {
    let score = 0;
    const tier = tierOfBankRow(c);
    if (tier === 1) score += 40;
    else if (tier === 2) score += 18;
    else if (tier === 3) score += 10;
    else score -= 60;

    if (c.difficulty === targetDifficulty) {
      score += targetDifficulty === "supreme" ? 130 : 55;
    } else if (targetDifficulty === "supreme" && c.difficulty === "very_hard") {
      score += 40;
    } else if (
      Math.abs(DIFFICULTY_LEVELS.indexOf(c.difficulty) - DIFFICULTY_LEVELS.indexOf(targetDifficulty)) === 1
    ) {
      score += 20;
    }

    if (c.subject === targetSubject) score += 48;

    const chapIdx = recentChapters.lastIndexOf(c.chapter);
    if (chapIdx >= 0) {
      const dist = recentChapters.length - chapIdx;
      score -= dist <= 2 ? 95 : dist <= 5 ? 42 : 12;
    }
    if (c.template_id) {
      const tplIdx = recentTemplates.lastIndexOf(c.template_id);
      if (tplIdx >= 0) {
        const dist = recentTemplates.length - tplIdx;
        score -= dist <= 4 ? 105 : dist <= 10 ? 36 : 8;
      }
    }

    score -= Number(c.used_count || 0) * 60;
    score += ((Number(c.id) * 2654435761) % 997) / 10000;

    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/**
 * Autonomous Midnight Scheduler & Catch-Up Engine.
 * Safe to invoke repeatedly, concurrently (PostgreSQL advisory lock), after downtime,
 * or during a 365-day controlled-clock simulation.
 */
export async function runDailyMidnightScheduler(
  sql,
  { now = new Date(), triggerType = "scheduled", finalizeMonthsFn = null, forceReplenish = false } = {},
) {
  const startMs = Date.now();
  const todayStr = colomboDateStrFromDate(now);
  const config = await getDailyChallengeConfig(sql);

  let publishedTodayCount = 0;
  let scheduledNewCount = 0;
  let releasedSolutionsCount = 0;
  let fallbackUsedCount = 0;
  let newlyPublishedQuestion = null;

  try {
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(784209, 1)`;

      // 1. Auto-release worked solutions for closed past challenges if policy = after_close
      if (config.solution_release_policy === "after_close") {
        const released = await tx`
          update daily_question
          set solution_released = true, updated_at = now()
          where scheduled_date < ${todayStr}::date
            and status = 'published'
            and solution_released = false
          returning id
        `;
        releasedSolutionsCount = released.length;
      }

      // 2. Ensure future horizon [today .. today + horizon_days] is populated when auto_generation_enabled
      if (config.auto_generation_enabled || forceReplenish) {
        const horizonEnd = addDaysISO(todayStr, config.horizon_days);

        const existingDatesRows = await tx`
          select
            id, scheduled_date, status, subject, chapter, template_id,
            content_fingerprint, challenge_number
          from daily_question
          where scheduled_date >= ${addDaysISO(todayStr, -30)}::date
            and scheduled_date <= ${horizonEnd}::date
          order by scheduled_date asc
        `;

        const existingDateSet = new Set();
        const usedFingerprints = new Set();
        const recentChapters = [];
        const recentTemplates = [];
        let pureCount = 0;
        let appliedCount = 0;

        for (const r of existingDatesRows) {
          const dStr = typeof r.scheduled_date === "string"
            ? r.scheduled_date.slice(0, 10)
            : r.scheduled_date.toISOString().slice(0, 10);
          existingDateSet.add(dStr);
          if (r.content_fingerprint) usedFingerprints.add(r.content_fingerprint);
          if (r.chapter) recentChapters.push(r.chapter);
          if (r.template_id) recentTemplates.push(r.template_id);
          if (r.subject === "applied") appliedCount++;
          else pureCount++;
        }

        const histFpRows = await tx`
          select content_fingerprint from daily_question where content_fingerprint <> ''
        `;
        for (const h of histFpRows) {
          if (h.content_fingerprint) usedFingerprints.add(h.content_fingerprint);
        }

        const missingDates = [];
        for (let offset = 0; offset <= config.horizon_days; offset++) {
          const d = addDaysISO(todayStr, offset);
          if (!existingDateSet.has(d)) missingDates.push(d);
        }

        if (missingDates.length > 0) {
          let bankRows = await tx`
            select * from daily_question_bank
            where archived = false
              and validation_status in ('programmatically_validated', 'teacher_reviewed', 'teacher_approved')
            order by is_emergency_fallback asc, used_count asc, id asc
          `;

          if (config.enabled_chapters.length > 0) {
            const allowSet = new Set(config.enabled_chapters.map((c) => c.toLowerCase()));
            const filtered = bankRows.filter((b) => allowSet.has(String(b.chapter || "").toLowerCase()));
            if (filtered.length > 0) bankRows = filtered;
          }

          const [maxNumRow] = await tx`
            select coalesce(max(challenge_number), 0)::int as m from daily_question
          `;
          let nextChallengeNum = Number(maxNumRow?.m || 0);

          for (const targetDate of missingDates) {
            const dow = dayOfWeekKeyColombo(targetDate);
            const targetDifficulty = config.weekly_difficulty[dow] || "medium";
            const totalSoFar = pureCount + appliedCount;
            const currentPureRatio = totalSoFar === 0 ? 0 : (pureCount * 100) / totalSoFar;
            const targetSubject = currentPureRatio <= config.pure_target_pct ? "pure" : "applied";

            let chosen = pickBestBankCandidate(bankRows, {
              targetSubject,
              targetDifficulty,
              recentChapters: recentChapters.slice(-14),
              recentTemplates: recentTemplates.slice(-16),
              usedFingerprints,
            });

            // On-the-fly verified generation if bank is empty/exhausted
            if (!chosen && ALL_TEMPLATES.length > 0) {
              const matchingTpls = ALL_TEMPLATES.filter((t) => t.subject === targetSubject);
              const searchTpls = matchingTpls.length > 0 ? matchingTpls : ALL_TEMPLATES;
              for (let attempt = 0; attempt < 24; attempt++) {
                const tpl = searchTpls[(attempt + targetDate.charCodeAt(9)) % searchTpls.length];
                const { record, validation } = generateFromTemplate(
                  tpl.id,
                  `auto:${targetDate}:a${attempt}`,
                  targetDifficulty,
                );
                if (validation.ok && !usedFingerprints.has(record.content_fingerprint)) {
                  const [insertedBank] = await tx`
                    insert into daily_question_bank(
                      bank_code, content_fingerprint, generation_source, template_id, template_version, seed,
                      subject, chapter, subtopic, syllabus_scope, difficulty, estimated_minutes,
                      title_en, title_si, prompt_en, prompt_si, equation_latex,
                      diagram_spec, assumptions_en, assumptions_si, domain_restrictions,
                      required_unit, answer_type, answer_key, accepted_forms_json, tolerance,
                      exact_required, mcq_options_json, hints_json, solution_en, solution_si,
                      solution_steps_json, validation_method, validation_status, validation_report,
                      is_emergency_fallback, archived
                    )
                    values(
                      ${record.bank_code}, ${record.content_fingerprint}, 'template', ${record.template_id}, ${record.template_version}, ${record.seed},
                      ${record.subject}, ${record.chapter}, ${record.subtopic}, ${record.syllabus_scope}, ${record.difficulty}, ${record.estimated_minutes},
                      ${record.title_en}, ${record.title_si}, ${record.prompt_en}, ${record.prompt_si}, ${record.equation_latex},
                      ${tx.json(record.diagram_spec || {})}, ${record.assumptions_en}, ${record.assumptions_si}, ${record.domain_restrictions},
                      ${record.required_unit}, ${record.answer_type}, ${record.answer_key}, ${tx.json(record.accepted_forms || [])}, ${record.tolerance},
                      ${record.exact_required}, ${tx.json(record.mcq_options || [])}, ${tx.json(record.hints || [])}, ${record.solution_en}, ${record.solution_si},
                      ${tx.json(record.solution_steps || {})}, ${record.validation_method}, ${record.validation_status}, ${tx.json(record.validation_report || {})},
                      false, false
                    )
                    on conflict (bank_code) do nothing
                    returning *
                  `;
                  if (insertedBank) {
                    chosen = insertedBank;
                    bankRows.push(insertedBank);
                    break;
                  }
                }
              }
            }

            if (!chosen) continue;

            nextChallengeNum++;
            const isToday = targetDate === todayStr;
            const initialStatus = isToday ? "published" : "scheduled";
            const isSundaySupreme = dow === "sunday" || chosen.difficulty === "supreme";
            const tier = tierOfBankRow(chosen);
            if (tier === 4) fallbackUsedCount++;

            const frozenRules = {
              hints_qualify_for_award: config.hints_qualify_for_award,
              solution_release_policy: config.solution_release_policy,
              exact_required: Boolean(chosen.exact_required),
              frozen_at: now.toISOString(),
            };
            const firstHint = Array.isArray(chosen.hints_json) && chosen.hints_json[0] ? chosen.hints_json[0] : null;
            const notation = defaultNotationForBankRow(chosen);
            const hasDiagram = chosen.diagram_spec && typeof chosen.diagram_spec === "object" && Object.keys(chosen.diagram_spec).length > 0;

            const [insertedQ] = await tx`
              insert into daily_question(
                scheduled_date, status, challenge_number, version,
                topic, subject, chapter, subtopic, syllabus_scope,
                difficulty, estimated_minutes,
                title_en, title_si, prompt_en, prompt_si, equation_latex,
                diagram_spec, assumptions_en, assumptions_si, domain_restrictions,
                notation_hint_en, notation_hint_si, required_unit,
                answer_type, tolerance, exact_required,
                hint_en, hint_si, hints_json,
                answer_key, accepted_forms_json, mcq_options_json,
                solution_en, solution_si, solution_steps_json, solution_released,
                generation_source, template_id, template_version, seed, content_fingerprint,
                validation_method, validation_status, validation_report,
                scoring_rules_frozen, is_sunday_supreme, priority_tier,
                published_at, is_fixture
              )
              values(
                ${targetDate}::date, ${initialStatus}, ${nextChallengeNum}, 1,
                ${chosen.chapter}, ${chosen.subject}, ${chosen.chapter}, ${chosen.subtopic || ""}, ${chosen.syllabus_scope || "syllabus"},
                ${chosen.difficulty}, ${Number(chosen.estimated_minutes || 8)},
                ${chosen.title_en}, ${chosen.title_si}, ${chosen.prompt_en}, ${chosen.prompt_si}, ${chosen.equation_latex},
                ${tx.json(hasDiagram ? chosen.diagram_spec : {})}, ${chosen.assumptions_en || ""}, ${chosen.assumptions_si || ""}, ${chosen.domain_restrictions || ""},
                ${notation.en}, ${notation.si}, ${chosen.required_unit || ""},
                ${chosen.answer_type || "exact"}, ${Number(chosen.tolerance ?? 1e-6)}, ${Boolean(chosen.exact_required)},
                ${firstHint?.text_en || ""}, ${firstHint?.text_si || ""}, ${tx.json(chosen.hints_json || [])},
                ${chosen.answer_key}, ${tx.json(chosen.accepted_forms_json || [])}, ${tx.json(chosen.mcq_options_json || [])},
                ${chosen.solution_en || ""}, ${chosen.solution_si || ""}, ${tx.json(chosen.solution_steps_json || {})}, false,
                ${chosen.generation_source}, ${chosen.template_id || ""}, ${chosen.template_version || "1.0"}, ${chosen.seed || ""}, ${chosen.content_fingerprint || ""},
                ${chosen.validation_method || "programmatic"}, ${chosen.validation_status}, ${tx.json(chosen.validation_report || {})},
                ${tx.json(isToday ? frozenRules : {})}, ${isSundaySupreme}, ${tier},
                ${isToday ? now : null}, false
              )
              on conflict (scheduled_date) do nothing
              returning id, scheduled_date, challenge_number, title_en, title_si, subject, chapter, difficulty, is_sunday_supreme
            `;

            if (insertedQ) {
              scheduledNewCount++;
              if (isToday) {
                publishedTodayCount++;
                newlyPublishedQuestion = insertedQ;
              }
              usedFingerprints.add(chosen.content_fingerprint);
              recentChapters.push(chosen.chapter);
              if (chosen.template_id) recentTemplates.push(chosen.template_id);
              if (chosen.subject === "applied") appliedCount++;
              else pureCount++;
              chosen.used_count = Number(chosen.used_count || 0) + 1;

              await tx`
                update daily_question_bank
                set used_count = used_count + 1, last_used_date = ${targetDate}::date, updated_at = now()
                where id = ${chosen.id}
              `;
            }
          }
        }
      }

      // 3. Publish any due pre-scheduled questions for today (e.g., midnight just struck!)
      const frozenNow = {
        hints_qualify_for_award: config.hints_qualify_for_award,
        solution_release_policy: config.solution_release_policy,
        frozen_at: now.toISOString(),
      };
      const promoted = await tx`
        update daily_question
        set
          status = 'published',
          published_at = coalesce(published_at, ${now}),
          scoring_rules_frozen = case
            when scoring_rules_frozen = '{}'::jsonb then ${tx.json(frozenNow)}
            else scoring_rules_frozen
          end,
          updated_at = now()
        where scheduled_date <= ${todayStr}::date
          and status = 'scheduled'
        returning id, scheduled_date, challenge_number, title_en, title_si, subject, chapter, difficulty, is_sunday_supreme
      `;
      if (promoted.length > 0) {
        publishedTodayCount += promoted.length;
        const todayMatch = promoted.find((p) => {
          const ds = typeof p.scheduled_date === "string"
            ? p.scheduled_date.slice(0, 10)
            : p.scheduled_date.toISOString().slice(0, 10);
          return ds === todayStr;
        });
        if (todayMatch) newlyPublishedQuestion = todayMatch;
      }

      // Backfill challenge_number on any legacy published row missing one
      const missingNumRows = await tx`
        select id from daily_question where challenge_number is null order by scheduled_date asc, id asc
      `;
      if (missingNumRows.length > 0) {
        const [mx] = await tx`select coalesce(max(challenge_number), 0)::int as m from daily_question`;
        let curN = Number(mx?.m || 0);
        for (const mr of missingNumRows) {
          curN++;
          await tx`update daily_question set challenge_number = ${curN} where id = ${mr.id}`;
        }
      }

      await tx`
        update daily_challenge_config
        set last_scheduler_run_at = ${now},
            last_published_date = case when ${publishedTodayCount > 0} then ${todayStr}::date else last_published_date end
        where id = 1
      `;
    });

    // 4. Finalize any closed months (catches up cleanly after server downtime!)
    if (typeof finalizeMonthsFn === "function") {
      await finalizeMonthsFn(sql, { now });
    }

    // 5. Log scheduler run
    const durMs = Math.max(1, Date.now() - startMs);
    await sql`
      insert into daily_scheduler_log(
        trigger_type, target_date, status, questions_scheduled, questions_published,
        fallback_used, message, duration_ms
      )
      values(
        ${triggerType}, ${todayStr}::date, 'ok', ${scheduledNewCount}, ${publishedTodayCount},
        ${fallbackUsedCount}, ${`released_solutions=${releasedSolutionsCount}`}, ${durMs}
      )
    `;

    // 6. Emit real-time SSE event when today's new challenge rolls over!
    if (newlyPublishedQuestion) {
      emitFeedEvent({
        type: "daily_challenge_ready",
        post_id: Number(newlyPublishedQuestion.id),
        audience: "public",
        topic: newlyPublishedQuestion.chapter || "Mathematics",
        subject_category: newlyPublishedQuestion.subject || "pure",
        created: now.toISOString(),
      });
    }

    return {
      ok: true,
      today_colombo: todayStr,
      published_count: publishedTodayCount,
      scheduled_count: scheduledNewCount,
      released_solutions_count: releasedSolutionsCount,
      fallback_used: fallbackUsedCount,
      newly_published_id: newlyPublishedQuestion ? Number(newlyPublishedQuestion.id) : null,
    };
  } catch (err) {
    const note = err?.message || String(err);
    try {
      await sql`
        insert into daily_scheduler_log(
          trigger_type, target_date, status, questions_scheduled, questions_published, message, duration_ms
        )
        values(${triggerType}, ${todayStr}::date, 'error', ${scheduledNewCount}, ${publishedTodayCount}, ${note.slice(0, 500)}, ${Date.now() - startMs})
      `;
    } catch {
      // ignore logging error
    }
    throw err;
  }
}

/**
 * Computes separate first-attempt streak and practice streak cleanly from Asia/Colombo dates.
 */
export function computeStreaks(datesDesc, todayStr) {
  const unique = [...new Set(datesDesc)].sort().reverse();
  if (unique.length === 0) return { current: 0, longest: 0 };

  const asc = [...unique].reverse();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < asc.length; i++) {
    if (addDaysISO(asc[i - 1], 1) === asc[i]) {
      run++;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const yesterdayStr = addDaysISO(todayStr, -1);
  let current = 0;
  if (unique[0] === todayStr || unique[0] === yesterdayStr) {
    let cursor = unique[0];
    const set = new Set(unique);
    while (set.has(cursor)) {
      current++;
      cursor = addDaysISO(cursor, -1);
    }
  }
  return { current, longest };
}

const CALCULUS_CHAPTERS = new Set([
  "Limits",
  "Differentiation",
  "Applications of Differentiation",
  "Integration",
  "Definite Integrals",
  "Applications of Integration",
  "Differential Equations",
]);

const MECHANICS_CHAPTERS = new Set([
  "Rectilinear Motion",
  "Velocity-Time Graphs",
  "Displacement-Time Graphs",
  "Acceleration-Time Graphs",
  "Relative Velocity",
  "Projectiles",
  "Newton's Laws of Motion",
  "Friction",
  "Connected Particles",
  "Inclined Planes",
  "Work, Energy and Power",
  "Impulse and Momentum",
  "Collisions",
  "Circular Motion",
  "Simple Harmonic Motion",
  "Equilibrium of Rigid Bodies",
  "Moments",
  "Centre of Gravity",
]);

/**
 * Evaluates and persists all 16 Integral Academy achievement badges for a student.
 */
export async function evaluateAndAwardAchievements(sql, studentId, { now = new Date() } = {}) {
  const todayStr = colomboDateStrFromDate(now);

  const attempts = await sql`
    select
      a.question_id, a.scheduled_date, a.is_first_attempt, a.is_correct,
      a.earned_tick, a.hints_used_count, a.solve_seconds, a.invalidated,
      q.subject, q.chapter, q.difficulty, q.is_sunday_supreme
    from daily_question_attempt a
    join daily_question q on q.id = a.question_id
    where a.student = ${studentId}
      and a.invalidated = false
    order by a.scheduled_date asc, a.attempt_number asc
  `;

  const badges = await sql`
    select month_key, qualifying_count from daily_monthly_badge where student = ${studentId}
  `;

  const tickDates = [];
  const solvedDates = [];
  const solvedQuestionIds = new Set();
  const pureSolvedIds = new Set();
  const appliedSolvedIds = new Set();
  const calcSolvedIds = new Set();
  const mechSolvedIds = new Set();
  let supremeFirstSolves = 0;
  let unassistedFirstSolves = 0;

  for (const r of attempts) {
    const dStr = typeof r.scheduled_date === "string"
      ? r.scheduled_date.slice(0, 10)
      : r.scheduled_date.toISOString().slice(0, 10);
    if (r.earned_tick) {
      tickDates.push(dStr);
      if (r.is_sunday_supreme || r.difficulty === "supreme") supremeFirstSolves++;
      if (Number(r.hints_used_count || 0) === 0) unassistedFirstSolves++;
    }
    if (r.is_correct) {
      solvedDates.push(dStr);
      const qid = Number(r.question_id);
      solvedQuestionIds.add(qid);
      if (r.subject === "applied") appliedSolvedIds.add(qid);
      else pureSolvedIds.add(qid);
      if (CALCULUS_CHAPTERS.has(r.chapter)) calcSolvedIds.add(qid);
      if (MECHANICS_CHAPTERS.has(r.chapter)) mechSolvedIds.add(qid);
    }
  }

  const uniqueTickDates = [...new Set(tickDates)].sort();
  const tickSet = new Set(uniqueTickDates);
  const firstStreak = computeStreaks(uniqueTickDates, todayStr);

  let hasPerfectWeek = false;
  for (const d of uniqueTickDates) {
    if (dayOfWeekKeyColombo(d) === "monday") {
      let ok = true;
      for (let k = 0; k < 7; k++) {
        if (!tickSet.has(addDaysISO(d, k))) {
          ok = false;
          break;
        }
      }
      if (ok) {
        hasPerfectWeek = true;
        break;
      }
    }
  }

  let perfectMonthMax = 0;
  const ticksByMonth = new Map();
  for (const d of uniqueTickDates) {
    const mk = d.slice(0, 7);
    ticksByMonth.set(mk, (ticksByMonth.get(mk) || 0) + 1);
  }
  for (const [, count] of ticksByMonth) {
    if (count > perfectMonthMax) perfectMonthMax = count;
  }

  const progressMap = {
    first_green_tick: uniqueTickDates.length,
    streak_3: firstStreak.longest,
    streak_7: firstStreak.longest,
    streak_14: firstStreak.longest,
    streak_30: firstStreak.longest,
    perfect_week: hasPerfectWeek ? 7 : Math.min(6, firstStreak.longest),
    perfect_month: perfectMonthMax,
    sunday_supreme_slayer: supremeFirstSolves,
    sunday_supreme_5: supremeFirstSolves,
    pure_master_10: pureSolvedIds.size,
    applied_master_10: appliedSolvedIds.size,
    calculus_ace: calcSolvedIds.size,
    mechanics_ace: mechSolvedIds.size,
    unassisted_5: unassistedFirstSolves,
    century_50: solvedQuestionIds.size,
    monthly_champion: badges.length,
  };

  const newlyUnlocked = [];
  for (const item of ACHIEVEMENT_CATALOG) {
    const val = Number(progressMap[item.code] || 0);
    if (val >= item.target) {
      const [ins] = await sql`
        insert into daily_achievement(student, badge_code, progress_value)
        values(${studentId}, ${item.code}, ${val})
        on conflict (student, badge_code) do nothing
        returning badge_code, unlocked_at
      `;
      if (ins) {
        newlyUnlocked.push({
          ...item,
          unlocked_at: ins.unlocked_at,
        });
      }
    }
  }

  const unlockedRows = await sql`
    select badge_code, unlocked_at, progress_value
    from daily_achievement
    where student = ${studentId}
  `;
  const unlockedMap = new Map(unlockedRows.map((r) => [r.badge_code, r]));

  const catalogWithState = ACHIEVEMENT_CATALOG.map((item) => {
    const row = unlockedMap.get(item.code);
    const currentVal = Number(progressMap[item.code] || 0);
    return {
      ...item,
      unlocked: Boolean(row),
      unlocked_at: row?.unlocked_at || null,
      progress: Math.min(item.target, currentVal),
      current_value: currentVal,
      pct: Math.min(100, Math.round((currentVal / item.target) * 100)),
    };
  });

  return {
    achievements: catalogWithState,
    newly_unlocked: newlyUnlocked,
    streaks: {
      first_attempt: firstStreak,
      practice: computeStreaks(solvedDates, todayStr),
    },
  };
}

/**
 * Full Student Daily Challenge Performance Analytics + 365-Day Contribution Heatmap + Rule-Based Recommendations.
 */
export async function getStudentDailyAnalytics(sql, studentId, { now = sharedNow() } = {}) {
  const todayStr = colomboDateStrFromDate(now);
  const yearAgoStr = addDaysISO(todayStr, -364);

  const achResult = await evaluateAndAwardAchievements(sql, studentId, { now });

  const attempts = await sql`
    select
      a.question_id, a.scheduled_date, a.attempt_number, a.is_first_attempt,
      a.is_live_day, a.is_correct, a.earned_tick, a.hints_used_count,
      a.solve_seconds, a.created_at,
      q.subject, q.chapter, q.difficulty, q.is_sunday_supreme
    from daily_question_attempt a
    join daily_question q on q.id = a.question_id
    where a.student = ${studentId}
      and a.invalidated = false
    order by a.scheduled_date asc, a.attempt_number asc
  `;

  const byQ = new Map();
  for (const a of attempts) {
    const qid = Number(a.question_id);
    const list = byQ.get(qid) || [];
    list.push(a);
    byQ.set(qid, list);
  }

  let totalAttempted = byQ.size;
  let totalSolved = 0;
  let totalFirstAttemptCorrect = 0;
  let totalTicks = 0;
  let solveTimeSum = 0;
  let solveTimeCount = 0;
  let hintsUsedTotal = 0;

  const subjectStats = {
    pure: { attempted: 0, solved: 0, first_correct: 0 },
    applied: { attempted: 0, solved: 0, first_correct: 0 },
  };
  const difficultyStats = {
    foundation: { attempted: 0, solved: 0, first_correct: 0 },
    medium: { attempted: 0, solved: 0, first_correct: 0 },
    hard: { attempted: 0, solved: 0, first_correct: 0 },
    very_hard: { attempted: 0, solved: 0, first_correct: 0 },
    supreme: { attempted: 0, solved: 0, first_correct: 0 },
  };
  const chapterMap = new Map();
  const monthlyMap = new Map();
  const heatmapByDate = new Map();

  for (const [, list] of byQ) {
    const first = list[0];
    const dStr = typeof first.scheduled_date === "string"
      ? first.scheduled_date.slice(0, 10)
      : first.scheduled_date.toISOString().slice(0, 10);
    const monthKey = dStr.slice(0, 7);
    const subj = first.subject === "applied" ? "applied" : "pure";
    const diff = DIFFICULTY_LEVELS.includes(first.difficulty) ? first.difficulty : "hard";
    const chap = first.chapter || "Integration";

    const solved = list.some((x) => Boolean(x.is_correct));
    const ticked = list.some((x) => Boolean(x.earned_tick));
    const firstOk = list.some((x) => Boolean(x.is_first_attempt && x.is_correct));

    if (solved) totalSolved++;
    if (firstOk) totalFirstAttemptCorrect++;
    if (ticked) totalTicks++;
    hintsUsedTotal += Math.max(...list.map((x) => Number(x.hints_used_count || 0)), 0);

    const firstSolve = list.find((x) => x.is_correct && Number(x.solve_seconds) > 0);
    if (firstSolve) {
      solveTimeSum += Number(firstSolve.solve_seconds);
      solveTimeCount++;
    }

    subjectStats[subj].attempted++;
    if (solved) subjectStats[subj].solved++;
    if (firstOk) subjectStats[subj].first_correct++;

    difficultyStats[diff].attempted++;
    if (solved) difficultyStats[diff].solved++;
    if (firstOk) difficultyStats[diff].first_correct++;

    const ch = chapterMap.get(chap) || { chapter: chap, subject: subj, attempted: 0, solved: 0, first_correct: 0 };
    ch.attempted++;
    if (solved) ch.solved++;
    if (firstOk) ch.first_correct++;
    chapterMap.set(chap, ch);

    const m = monthlyMap.get(monthKey) || { month_key: monthKey, attempted: 0, solved: 0, ticks: 0 };
    m.attempted++;
    if (solved) m.solved++;
    if (ticked) m.ticks++;
    monthlyMap.set(monthKey, m);

    if (dStr >= yearAgoStr && dStr <= todayStr) {
      const level = ticked
        ? first.is_sunday_supreme || diff === "supreme"
          ? 4
          : 3
        : solved
          ? 2
          : 1;
      heatmapByDate.set(dStr, {
        date: dStr,
        level,
        status: ticked ? "first_attempt_correct" : solved ? "practice_solved" : "attempted",
        chapter: chap,
        subject: subj,
      });
    }
  }

  const heatmap = [];
  for (let offset = -364; offset <= 0; offset++) {
    const dStr = addDaysISO(todayStr, offset);
    heatmap.push(
      heatmapByDate.get(dStr) || {
        date: dStr,
        level: 0,
        status: "none",
        chapter: "",
        subject: "",
      },
    );
  }

  const chapters = [...chapterMap.values()].map((c) => ({
    ...c,
    accuracy_pct: c.attempted > 0 ? Math.round((c.first_correct / c.attempted) * 100) : 0,
  }));
  const strongestChapters = [...chapters]
    .filter((c) => c.attempted >= 1)
    .sort((a, b) => b.accuracy_pct - a.accuracy_pct || b.solved - a.solved)
    .slice(0, 4);
  const weakestChapters = [...chapters]
    .filter((c) => c.attempted >= 1)
    .sort((a, b) => a.accuracy_pct - b.accuracy_pct || b.attempted - a.attempted)
    .slice(0, 4);

  const recommendations = [];
  if (totalAttempted === 0) {
    recommendations.push({
      kind: "start",
      title_en: "Solve Today's Challenge",
      title_si: "අද දවසේ ගැටලුව විසඳා අරඹන්න",
      body_en: "Start your first-attempt green tick streak today and unlock your first achievement badge.",
      body_si: "අද දිනයේ පළමු උත්සාහයෙන්ම නිවැරදි පිළිතුර ලබා දී ඔබේ පළමු ජයග්‍රහණ ලාංඡනය විවෘත කරන්න.",
    });
  } else {
    if (weakestChapters[0] && weakestChapters[0].accuracy_pct < 70) {
      recommendations.push({
        kind: "chapter_focus",
        title_en: `Strengthen ${weakestChapters[0].chapter}`,
        title_si: `${weakestChapters[0].chapter} පරිච්ඡේදය ශක්තිමත් කරන්න`,
        body_en: `Your first-attempt accuracy in ${weakestChapters[0].chapter} is ${weakestChapters[0].accuracy_pct}%. Practice past archive challenges in this topic.`,
        body_si: `${weakestChapters[0].chapter} පරිච්ඡේදයේ ඔබේ පළමු උත්සාහ නිරවද්‍යතාව ${weakestChapters[0].accuracy_pct}% කි. ලේඛනාගාරයෙන් පසුගිය ගැටලු පුහුණු වන්න.`,
      });
    }
    if (subjectStats.pure.attempted > subjectStats.applied.attempted + 3) {
      recommendations.push({
        kind: "balance",
        title_en: "Balance with Applied Mathematics",
        title_si: "ව්‍යවහාරික ගණිතය සමතුලිත කරන්න",
        body_en: "You have solved more Pure Maths challenges lately — try tackling Mechanics and Probability days too.",
        body_si: "මෑතකදී ඔබ වැඩිපුර ශුද්ධ ගණිත ගැටලු විසඳා ඇත — යාන්ත්‍ර විද්‍යාව සහ සම්භාවිතා ගැටලුද උත්සාහ කරන්න.",
      });
    } else if (subjectStats.applied.attempted > subjectStats.pure.attempted + 3) {
      recommendations.push({
        kind: "balance",
        title_en: "Balance with Pure Mathematics",
        title_si: "ශුද්ධ ගණිතය සමතුලිත කරන්න",
        body_en: "You are strong on Applied days — review Calculus and Algebra archive problems to sharpen Paper I speed.",
        body_si: "ව්‍යවහාරික ගණිතයේ ඔබ ඉදිරියෙන් සිටී — I පත්‍රය සඳහා කලන හා වීජ ගණිත ගැටලුද පුහුණු වන්න.",
      });
    }
    if (achResult.streaks.first_attempt.current >= 3) {
      recommendations.push({
        kind: "streak",
        title_en: `Protect your ${achResult.streaks.first_attempt.current}-day streak!`,
        title_si: `ඔබේ දින ${achResult.streaks.first_attempt.current} අඛණ්ඩ රැල්ල රැකගන්න!`,
        body_en: "Set aside 15 quiet minutes before 11:30 PM Colombo time so you never miss a midnight rollover.",
        body_si: "රාත්‍රී 11:30 ට පෙර නිස්කලංකව මිනිත්තු 15 ක් වෙන් කර මධ්‍යම රාත්‍රියට පෙර පිළිතුරු යොමු කරන්න.",
      });
    }
  }

  const certRows = await sql`
    select month_key, year, month, qualifying_count, certificate_code, awarded_at
    from daily_monthly_badge
    where student = ${studentId}
    order by year desc, month desc
  `;

  return {
    today_colombo: todayStr,
    overview: {
      total_attempted: totalAttempted,
      total_solved: totalSolved,
      total_first_attempt_correct: totalFirstAttemptCorrect,
      total_ticks: totalTicks,
      first_attempt_accuracy_pct:
        totalAttempted > 0 ? Math.round((totalFirstAttemptCorrect / totalAttempted) * 100) : 0,
      avg_solve_seconds: solveTimeCount > 0 ? Math.round(solveTimeSum / solveTimeCount) : null,
      hints_used_total: hintsUsedTotal,
      current_first_attempt_streak: achResult.streaks.first_attempt.current,
      longest_first_attempt_streak: achResult.streaks.first_attempt.longest,
      current_practice_streak: achResult.streaks.practice.current,
      longest_practice_streak: achResult.streaks.practice.longest,
    },
    subject_breakdown: subjectStats,
    difficulty_breakdown: difficultyStats,
    monthly_trend: [...monthlyMap.values()].sort((a, b) => a.month_key.localeCompare(b.month_key)).slice(-12),
    strongest_chapters: strongestChapters,
    weakest_chapters: weakestChapters,
    recommendations,
    heatmap,
    achievements: achResult.achievements,
    certificates: certRows.map((c) => ({
      month_key: c.month_key,
      year: Number(c.year),
      month: Number(c.month),
      qualifying_count: Number(c.qualifying_count),
      certificate_code: c.certificate_code || generateCertificateCode(c.month_key, studentId),
      awarded_at: c.awarded_at,
    })),
  };
}

/**
 * Progressive Hint Unlock (Hint 1 Concept -> Hint 2 Approach -> Hint 3 First Step).
 * Consumes ZERO attempts and records hint usage for frozen award rules.
 */
export async function unlockDailyHint(sql, { user, questionId, hintLevel, now = sharedNow() }) {
  requireValue(user && user.role === "student", 403, "denied");
  const qid = Number(questionId);
  const level = Number(hintLevel);
  requireValue(Number.isSafeInteger(qid) && qid > 0, 400, "invalid");
  requireValue([1, 2, 3].includes(level), 400, "invalid");

  const todayStr = colomboDateStrFromDate(now);
  const [q] = await sql`
    select id, scheduled_date, status, hints_json, hint_en, hint_si, scoring_rules_frozen
    from daily_question
    where id = ${qid}
  `;
  if (!q) throw new Problem(404, "missing");
  const qDate = typeof q.scheduled_date === "string"
    ? q.scheduled_date.slice(0, 10)
    : q.scheduled_date.toISOString().slice(0, 10);
  if (qDate > todayStr || !["published", "archived"].includes(q.status)) {
    throw new Problem(403, "denied");
  }

  const hints = Array.isArray(q.hints_json) && q.hints_json.length > 0
    ? q.hints_json
    : q.hint_en
      ? [{ level: 1, kind: "concept", label_en: "Hint 1 — Concept", label_si: "ඉඟිය 1 — සංකල්පය", text_en: q.hint_en, text_si: q.hint_si || q.hint_en }]
      : [];

  const targetHint = hints.find((h) => Number(h.level) === level) || hints[level - 1];
  if (!targetHint) throw new Problem(404, "missing");

  await sql`
    insert into daily_question_hint_usage(question_id, student, hint_level)
    values(${qid}, ${user.id}, ${level})
    on conflict (question_id, student, hint_level) do nothing
  `;

  const unlockedRows = await sql`
    select hint_level from daily_question_hint_usage
    where question_id = ${qid} and student = ${user.id}
    order by hint_level asc
  `;
  const unlockedLevels = unlockedRows.map((r) => Number(r.hint_level));

  return {
    ok: true,
    question_id: qid,
    unlocked_levels: unlockedLevels,
    unlocked_hints: hints.filter((h, idx) => unlockedLevels.includes(Number(h.level || idx + 1))),
    hints_qualify_for_award:
      q.scoring_rules_frozen?.hints_qualify_for_award !== undefined
        ? Boolean(q.scoring_rules_frozen.hints_qualify_for_award)
        : true,
  };
}

export async function toggleDailyBookmark(sql, { user, questionId, now = sharedNow() }) {
  requireValue(user && user.role === "student", 403, "denied");
  const qid = Number(questionId);
  requireValue(Number.isSafeInteger(qid) && qid > 0, 400, "invalid");

  const todayStr = colomboDateStrFromDate(now);
  const [q] = await sql`select id, scheduled_date, status from daily_question where id = ${qid}`;
  if (!q) throw new Problem(404, "missing");
  const qDate = typeof q.scheduled_date === "string"
    ? q.scheduled_date.slice(0, 10)
    : q.scheduled_date.toISOString().slice(0, 10);
  if (qDate > todayStr) throw new Problem(403, "denied");

  const [existing] = await sql`
    select question_id from daily_question_bookmark where student = ${user.id} and question_id = ${qid}
  `;
  if (existing) {
    await sql`delete from daily_question_bookmark where student = ${user.id} and question_id = ${qid}`;
    return { ok: true, bookmarked: false, question_id: qid };
  }
  await sql`
    insert into daily_question_bookmark(student, question_id)
    values(${user.id}, ${qid})
    on conflict (question_id, student) do nothing
  `;
  return { ok: true, bookmarked: true, question_id: qid };
}

export async function submitDailyReport(sql, { user, body, now = sharedNow() }) {
  requireValue(user && ["student", "admin", "owner"].includes(user.role), 403, "denied");
  const qid = Number(body?.question_id);
  requireValue(Number.isSafeInteger(qid) && qid > 0, 400, "invalid");
  const rawKind = body?.kind || body?.category || "math_error";
  const kind = ["math_error", "answer_grading", "translation", "diagram", "typo", "other"].includes(rawKind)
    ? rawKind
    : rawKind === "grading_error"
      ? "answer_grading"
      : "math_error";
  const details = text(body?.details, 1500);

  const todayStr = colomboDateStrFromDate(now);
  const [q] = await sql`select id, scheduled_date from daily_question where id = ${qid}`;
  if (!q) throw new Problem(404, "missing");
  const qDate = typeof q.scheduled_date === "string"
    ? q.scheduled_date.slice(0, 10)
    : q.scheduled_date.toISOString().slice(0, 10);
  if (user.role === "student" && qDate > todayStr) throw new Problem(403, "denied");

  const [rep] = await sql`
    insert into daily_question_report(question_id, reporter, kind, details)
    values(${qid}, ${user.id}, ${kind}, ${details})
    returning id, status, created_at
  `;
  return { ok: true, report_id: Number(rep.id), status: rep.status };
}

/**
 * Idempotently retrieves or creates a single official community_post discussion thread for a challenge.
 * Enforces spoiler-safe banner while the challenge is live today!
 */
export async function getOrCreateChallengeDiscussion(sql, { user, questionId, now = sharedNow() }) {
  requireValue(user, 401, "credentials");
  const qid = Number(questionId);
  requireValue(Number.isSafeInteger(qid) && qid > 0, 400, "invalid");

  const todayStr = colomboDateStrFromDate(now);
  const [q] = await sql`
    select id, scheduled_date, status, challenge_number, subject, chapter, difficulty, title_en, title_si, prompt_en, equation_latex, linked_post_id
    from daily_question
    where id = ${qid}
  `;
  if (!q) throw new Problem(404, "missing");
  const qDate = typeof q.scheduled_date === "string"
    ? q.scheduled_date.slice(0, 10)
    : q.scheduled_date.toISOString().slice(0, 10);
  if (user.role === "student" && qDate > todayStr) throw new Problem(403, "denied");

  if (q.linked_post_id) {
    return {
      ok: true,
      post_id: Number(q.linked_post_id),
      is_live_spoiler_safe: qDate === todayStr,
    };
  }

  const [owner] = await sql`select id from account where role = 'owner' order by id asc limit 1`;
  const authorId = owner ? owner.id : user.id;
  const numTag = q.challenge_number ? `#${String(q.challenge_number).padStart(3, "0")}` : `#${q.id}`;
  const headline = `Daily Challenge ${numTag} Discussion — ${q.title_en || q.chapter}`;
  const spoilerNote =
    qDate === todayStr
      ? "Spoiler-Safe Discussion: Share conceptual hints and methods without posting the exact final numerical answer until midnight Asia/Colombo!"
      : "This daily challenge has closed — feel free to compare full solutions and alternative methods!";
  const body = `${spoilerNote}\n\n**${q.chapter}** (${q.subject === "applied" ? "Applied Mathematics" : "Pure Mathematics"} · ${qDate})\n\n${q.prompt_en}\n\n$$${q.equation_latex}$$`;

  const postId = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(784210, ${qid})`;
    const [recheck] = await tx`select linked_post_id from daily_question where id = ${qid}`;
    if (recheck?.linked_post_id) return Number(recheck.linked_post_id);

    const [created] = await tx`
      insert into community_post(
        author, audience, kind, topic, title, body, language, status,
        subject_category, content_format
      )
      values(
        ${authorId}, 'academy', 'question', ${q.chapter || "Mathematics"},
        ${headline.slice(0, 200)}, ${body}, 'both', 'published',
        ${q.subject === "applied" ? "applied_maths" : "pure_maths"}, 'discussion'
      )
      returning id
    `;
    await tx`update daily_question set linked_post_id = ${created.id} where id = ${qid}`;
    return Number(created.id);
  });

  return {
    ok: true,
    post_id: postId,
    is_live_spoiler_safe: qDate === todayStr,
  };
}

/**
 * Filterable Question Archive (past & today published/archived questions — NEVER future!).
 */
export async function getDailyArchive(sql, { user, params = {}, now = sharedNow() }) {
  requireValue(user, 401, "credentials");
  const todayStr = colomboDateStrFromDate(now);

  const subjectFilter = ["pure", "applied"].includes(params.subject) ? params.subject : "";
  const difficultyFilter = DIFFICULTY_LEVELS.includes(params.difficulty) ? params.difficulty : "";
  const chapterFilter = typeof params.chapter === "string" ? params.chapter.trim() : "";
  const monthFilter = typeof params.month === "string" && /^\d{4}-\d{2}$/.test(params.month.trim()) ? params.month.trim() : "";
  const yearFilter = typeof params.year === "string" && /^\d{4}$/.test(params.year.trim()) ? params.year.trim() : "";
  const statusFilter = ["solved", "first_attempt_correct", "practice_solved", "attempted", "unattempted", "saved"].includes(params.status)
    ? params.status
    : "";
  const supremeOnly = params.supreme === "1" || params.supreme === "true";
  const search = typeof params.q === "string" ? params.q.trim().toLowerCase() : "";

  const rows = await sql`
    select
      dq.id, dq.scheduled_date, dq.status, dq.challenge_number,
      dq.subject, dq.chapter, dq.subtopic, dq.topic, dq.difficulty,
      dq.estimated_minutes, dq.title_en, dq.title_si, dq.prompt_en, dq.prompt_si,
      dq.equation_latex, dq.is_sunday_supreme, dq.solution_released, dq.linked_post_id
    from daily_question dq
    where dq.scheduled_date <= ${todayStr}::date
      and dq.status in ('published', 'archived')
    order by dq.scheduled_date desc
    limit 400
  `;

  const myAttempts = user.role === "student"
    ? await sql`
        select question_id, is_correct, earned_tick, is_first_attempt
        from daily_question_attempt
        where student = ${user.id} and invalidated = false
      `
    : [];
  const myBookmarks = user.role === "student"
    ? await sql`select question_id from daily_question_bookmark where student = ${user.id}`
    : [];

  const attemptMap = new Map();
  for (const a of myAttempts) {
    const qid = Number(a.question_id);
    const cur = attemptMap.get(qid) || { count: 0, correct: false, tick: false };
    cur.count++;
    if (a.is_correct) cur.correct = true;
    if (a.earned_tick) cur.tick = true;
    attemptMap.set(qid, cur);
  }
  const bookmarkSet = new Set(myBookmarks.map((b) => Number(b.question_id)));

  const items = [];
  const chaptersAvailable = new Set();
  const yearsAvailable = new Set();

  for (const r of rows) {
    const dStr = typeof r.scheduled_date === "string"
      ? r.scheduled_date.slice(0, 10)
      : r.scheduled_date.toISOString().slice(0, 10);
    const att = attemptMap.get(Number(r.id)) || { count: 0, correct: false, tick: false };
    const isBookmarked = bookmarkSet.has(Number(r.id));
    const userState = att.tick
      ? "first_attempt_correct"
      : att.correct
        ? "practice_solved"
        : att.count > 0
          ? "attempted"
          : "unattempted";

    if (r.status === "archived" && att.count === 0) continue;

    chaptersAvailable.add(r.chapter || r.topic || "Integration");
    yearsAvailable.add(dStr.slice(0, 4));

    if (subjectFilter && (r.subject || "pure") !== subjectFilter) continue;
    if (difficultyFilter && r.difficulty !== difficultyFilter) continue;
    if (chapterFilter && (r.chapter || r.topic || "").toLowerCase() !== chapterFilter.toLowerCase()) continue;
    if (monthFilter && !dStr.startsWith(monthFilter)) continue;
    if (yearFilter && !dStr.startsWith(yearFilter)) continue;
    if (supremeOnly && !r.is_sunday_supreme && r.difficulty !== "supreme") continue;
    if (statusFilter === "saved" && !isBookmarked) continue;
    if (statusFilter === "solved" && !att.correct) continue;
    if (["first_attempt_correct", "practice_solved", "attempted", "unattempted"].includes(statusFilter) && userState !== statusFilter) continue;
    if (
      search &&
      !`${r.title_en} ${r.title_si} ${r.chapter} ${r.subtopic} ${r.prompt_en} #${r.challenge_number}`
        .toLowerCase()
        .includes(search)
    ) {
      continue;
    }

    items.push({
      id: Number(r.id),
      challenge_number: r.challenge_number ? Number(r.challenge_number) : Number(r.id),
      scheduled_date: dStr,
      is_today: dStr === todayStr,
      subject: r.subject || "pure",
      chapter: r.chapter || r.topic || "Integration",
      subtopic: r.subtopic || "",
      difficulty: r.difficulty || "medium",
      estimated_minutes: Number(r.estimated_minutes || 8),
      title_en: r.title_en || "",
      title_si: r.title_si || "",
      prompt_en: r.prompt_en || "",
      prompt_si: r.prompt_si || "",
      equation_latex: r.equation_latex || "",
      is_sunday_supreme: Boolean(r.is_sunday_supreme || r.difficulty === "supreme"),
      solution_released: Boolean(r.solution_released),
      post_id: r.linked_post_id ? Number(r.linked_post_id) : null,
      state: userState,
      attempt_count: att.count,
      bookmarked: isBookmarked,
    });
  }

  return {
    today_colombo: todayStr,
    total: items.length,
    items,
    filters: {
      chapters: [...chaptersAvailable].sort(),
      years: [...yearsAvailable].sort().reverse(),
    },
  };
}

/**
 * Verifiable Monthly Championship Certificate lookup (privacy-respecting!).
 */
export async function getMonthlyCertificate(sql, { code, user = null }) {
  const cleanCode = String(code || "").trim().toUpperCase();
  requireValue(/^IA-BPS-\d{6}-[A-F0-9]{4,8}$/.test(cleanCode), 400, "invalid");

  const [row] = await sql`
    select
      b.id, b.month_key, b.year, b.month, b.qualifying_count, b.certificate_code, b.awarded_at, b.student,
      a.name, a.leaderboard_opt_in, a.leaderboard_alias, a.batch_label
    from daily_monthly_badge b
    join account a on a.id = b.student
    where b.certificate_code = ${cleanCode}
    limit 1
  `;
  if (!row) throw new Problem(404, "missing");

  const isOwnerOrStaff =
    user && (["owner", "admin"].includes(user.role) || String(user.id) === String(row.student));
  const optedIn = Boolean(row.leaderboard_opt_in);
  const displayName = isOwnerOrStaff
    ? row.name
    : optedIn
      ? (row.leaderboard_alias || row.name)
      : "Verified Integral Academy Student";

  return {
    verified: true,
    certificate_code: row.certificate_code,
    month_key: row.month_key,
    year: Number(row.year),
    month: Number(row.month),
    qualifying_count: Number(row.qualifying_count),
    recipient_name: displayName,
    batch_label: isOwnerOrStaff || optedIn ? row.batch_label || "G.C.E. A/L Combined Mathematics" : "G.C.E. A/L Combined Mathematics",
    awarded_at: row.awarded_at,
    issuer: "Integral Academy — Sri Lanka",
    instructor: "Yasandu Kethmika",
  };
}

/**
 * 10-Tab Admin Daily Challenge Manager Backend Actions.
 */
export async function adminDailyManagerAction(sql, action, b, user, { now = sharedNow(), finalizeMonthsFn = null } = {}) {
  requireValue(user && ["owner", "admin"].includes(user.role), 403, "denied");
  const todayStr = colomboDateStrFromDate(now);

  if (action === "admin-daily-dashboard") {
    const config = await getDailyChallengeConfig(sql);
    const countdown = colomboMidnightCountdown(now);

    const [bankCounts] = await sql`
      select
        count(*)::int as total,
        count(*) filter (where archived = false and validation_status in ('programmatically_validated', 'teacher_reviewed', 'teacher_approved'))::int as valid_active,
        count(*) filter (where archived = false and validation_status = 'teacher_approved')::int as teacher_approved,
        count(*) filter (where archived = false and validation_status = 'programmatically_validated')::int as programmatically_validated,
        count(*) filter (where archived = false and validation_status = 'rejected')::int as failed_validation,
        count(*) filter (where archived = false and subject = 'pure')::int as pure_count,
        count(*) filter (where archived = false and subject = 'applied')::int as applied_count,
        count(*) filter (where archived = false and is_emergency_fallback = true)::int as emergency_count,
        count(*) filter (where archived = false and used_count = 0 and is_emergency_fallback = false)::int as unscheduled_ready
      from daily_question_bank
    `;

    const upcoming = await sql`
      select
        dq.id, dq.scheduled_date, dq.status, dq.challenge_number, dq.version,
        dq.subject, dq.chapter, dq.subtopic, dq.difficulty, dq.estimated_minutes,
        dq.title_en, dq.title_si, dq.prompt_en, dq.prompt_si, dq.equation_latex,
        dq.answer_key, dq.answer_type, dq.required_unit, dq.generation_source,
        dq.template_id, dq.priority_tier, dq.validation_status, dq.is_sunday_supreme,
        dq.solution_released, dq.invalidation_reason,
        coalesce(st.attempt_count, 0)::int as attempt_count,
        coalesce(st.student_count, 0)::int as student_count,
        coalesce(st.tick_count, 0)::int as tick_count
      from daily_question dq
      left join (
        select
          question_id,
          count(*)::int as attempt_count,
          count(distinct student)::int as student_count,
          count(*) filter (where earned_tick and invalidated = false)::int as tick_count
        from daily_question_attempt
        group by question_id
      ) st on st.question_id = dq.id
      where dq.scheduled_date >= ${addDaysISO(todayStr, -14)}::date
      order by dq.scheduled_date asc
      limit 90
    `;

    const recentLogs = await sql`
      select id, created_at as run_at, target_date as colombo_date, trigger_type, status,
        questions_published as published_count, questions_scheduled as scheduled_count,
        fallback_used, message as notes, duration_ms
      from daily_scheduler_log
      order by created_at desc
      limit 25
    `;

    const openReports = await sql`
      select
        r.id, r.question_id, r.kind as category, r.details, r.status, r.resolution_note, r.created_at,
        a.name as reporter_name, a.login as reporter_login,
        q.scheduled_date, q.challenge_number, q.title_en, q.chapter
      from daily_question_report r
      join account a on a.id = r.reporter
      join daily_question q on q.id = r.question_id
      order by case when r.status = 'open' then 0 else 1 end, r.created_at desc
      limit 50
    `;

    const auditLogs = await sql`
      select au.id, au.action, au.question_id, au.details as details_json, au.created_at, a.name as actor_name
      from daily_challenge_audit au
      left join account a on a.id = au.actor
      order by au.created_at desc
      limit 30
    `;

    const winners = await sql`
      select
        b.month_key, b.year, b.month, b.qualifying_count, b.certificate_code, b.awarded_at,
        a.name as student_name, a.login as student_login, a.batch_label
      from daily_monthly_badge b
      join account a on a.id = b.student
      order by b.year desc, b.month desc, b.id asc
      limit 36
    `;

    const chapterStats = await sql`
      select
        q.chapter, q.subject,
        count(distinct a.question_id)::int as challenges,
        count(*)::int as attempts,
        count(*) filter (where a.is_first_attempt and a.is_correct)::int as first_correct,
        count(*) filter (where a.is_first_attempt)::int as first_total
      from daily_question_attempt a
      join daily_question q on q.id = a.question_id
      where a.invalidated = false
      group by q.chapter, q.subject
      order by attempts desc
      limit 25
    `;

    const warnings = [];
    const futureScheduledCount = upcoming.filter((u) => {
      const d = typeof u.scheduled_date === "string" ? u.scheduled_date.slice(0, 10) : u.scheduled_date.toISOString().slice(0, 10);
      return d > todayStr && ["scheduled", "published"].includes(u.status);
    }).length;
    const todayQ = upcoming.find((u) => {
      const d = typeof u.scheduled_date === "string" ? u.scheduled_date.slice(0, 10) : u.scheduled_date.toISOString().slice(0, 10);
      return d === todayStr && u.status === "published";
    });
    if (!todayQ) {
      warnings.push({ severity: "critical", code: "missing_today", message: "No published challenge is currently live for today's Asia/Colombo date." });
    }
    if (futureScheduledCount < config.replenish_threshold) {
      warnings.push({ severity: "warning", code: "low_horizon", message: `Only ${futureScheduledCount} upcoming days scheduled (threshold: ${config.replenish_threshold}).` });
    }
    if (Number(bankCounts?.unscheduled_ready || 0) < 30) {
      warnings.push({ severity: "warning", code: "low_bank", message: `Unscheduled verified bank inventory is low (${bankCounts?.unscheduled_ready || 0} remaining).` });
    }
    if (Number(bankCounts?.failed_validation || 0) > 0) {
      warnings.push({ severity: "warning", code: "failed_validation", message: `${bankCounts.failed_validation} bank items are rejected and blocked from scheduling.` });
    }
    const openRepCount = openReports.filter((r) => r.status === "open").length;
    if (openRepCount > 0) {
      warnings.push({ severity: "warning", code: "open_reports", message: `${openRepCount} open student challenge error report(s) require review.` });
    }
    if (recentLogs[0]?.status === "error") {
      warnings.push({ severity: "critical", code: "scheduler_error", message: `Most recent scheduler run failed: ${recentLogs[0].notes}` });
    }

    return {
      today_colombo: todayStr,
      countdown,
      config,
      ai_adapter: getFutureAiAdapterStatus(),
      bank_summary: bankCounts,
      future_scheduled_count: futureScheduledCount,
      today_question: todayQ || null,
      upcoming: upcoming.map((u) => ({
        ...u,
        id: Number(u.id),
        scheduled_date: typeof u.scheduled_date === "string" ? u.scheduled_date.slice(0, 10) : u.scheduled_date.toISOString().slice(0, 10),
      })),
      templates: listTemplateSummaries(),
      syllabus: { pure: PURE_MATHS_CHAPTERS, applied: APPLIED_MATHS_CHAPTERS },
      recent_logs: recentLogs,
      reports: openReports.map((r) => ({
        ...r,
        id: Number(r.id),
        question_id: Number(r.question_id),
        scheduled_date: typeof r.scheduled_date === "string" ? r.scheduled_date.slice(0, 10) : r.scheduled_date.toISOString().slice(0, 10),
      })),
      audit_logs: auditLogs,
      winners,
      chapter_analytics: chapterStats,
      warnings,
    };
  }

  if (action === "admin-daily-bank") {
    const subject = ["pure", "applied"].includes(b.subject) ? b.subject : "";
    const validation = typeof b.validation_status === "string" ? b.validation_status : "";
    const search = typeof b.q === "string" ? b.q.trim().toLowerCase() : "";
    const rows = await sql`
      select
        id, bank_code, generation_source, is_emergency_fallback, template_id,
        subject, chapter, subtopic, difficulty, estimated_minutes,
        title_en, title_si, prompt_en, equation_latex, answer_key, answer_type,
        required_unit, validation_status, validation_method, validation_report,
        used_count as times_scheduled, last_used_date as last_scheduled_date,
        (not archived) as active, created_at
      from daily_question_bank
      order by
        case when validation_status = 'rejected' then 0
             when validation_status = 'pending_review' then 1
             when validation_status = 'programmatically_validated' then 2
             else 3 end,
        is_emergency_fallback asc, id desc
      limit 500
    `;
    const filtered = rows.filter((r) => {
      if (subject && r.subject !== subject) return false;
      if (validation && r.validation_status !== validation) return false;
      if (search && !`${r.title_en} ${r.chapter} ${r.bank_code} ${r.template_id || ""}`.toLowerCase().includes(search)) return false;
      return true;
    });
    return { total: filtered.length, items: filtered };
  }

  if (action === "admin-daily-config-save") {
    const saved = await saveDailyChallengeConfig(sql, b, user);
    return { ok: true, config: saved };
  }

  if (action === "admin-daily-generate-now") {
    const seedRes = await ensureDailyBankPopulated(sql, {
      targetCount: Math.min(600, Math.max(365, Number(b.target_count || 430))),
      forceRefresh: Boolean(b.force_refresh),
    });
    const schedRes = await runDailyMidnightScheduler(sql, {
      now,
      triggerType: "manual",
      finalizeMonthsFn,
      forceReplenish: true,
    });
    await sql`
      insert into daily_challenge_audit(actor, action, details)
      values(${user.id}, 'manual_replenish', ${sql.json({ seedRes, schedRes })})
    `;
    return { ok: true, bank: seedRes, scheduler: schedRes };
  }

  if (action === "admin-daily-template-preview") {
    const tplId = String(b.template_id || "");
    const seed = String(b.seed || `preview-${Date.now()}`);
    const diff = DIFFICULTY_LEVELS.includes(b.difficulty) ? b.difficulty : null;
    const { record, validation } = generateFromTemplate(tplId, seed, diff);
    return {
      ok: true,
      preview: {
        ...record,
        independentVerify: undefined,
      },
      validation,
    };
  }

  if (action === "admin-daily-validate-status") {
    const bankId = Number(b.bank_id);
    const rawStatus = String(b.validation_status || "");
    const status = rawStatus === "validation_failed" ? "rejected" : rawStatus;
    requireValue(Number.isSafeInteger(bankId) && bankId > 0, 400, "invalid");
    requireValue(
      ["teacher_approved", "teacher_reviewed", "programmatically_validated", "pending_review", "rejected"].includes(status),
      400,
      "invalid",
    );
    const archived = status === "rejected";
    const [updated] = await sql`
      update daily_question_bank
      set
        validation_status = ${status},
        archived = ${archived},
        updated_at = now()
      where id = ${bankId}
      returning id, bank_code, validation_status, (not archived) as active
    `;
    requireValue(updated, 404, "missing");
    await sql`
      insert into daily_challenge_audit(actor, action, details)
      values(${user.id}, 'bank_validation_updated', ${sql.json({ bankId, status })})
    `;
    return { ok: true, item: updated };
  }

  if (action === "admin-daily-schedule-reschedule") {
    const fromDate = String(b.from_date || "").trim();
    const toDate = String(b.to_date || "").trim();
    requireValue(/^\d{4}-\d{2}-\d{2}$/.test(fromDate) && /^\d{4}-\d{2}-\d{2}$/.test(toDate), 400, "invalid");
    requireValue(fromDate > todayStr && toDate > todayStr, 400, "invalid");
    requireValue(fromDate !== toDate, 400, "invalid");

    await sql.begin(async (tx) => {
      const [qFrom] = await tx`select id from daily_question where scheduled_date = ${fromDate}::date`;
      requireValue(qFrom, 404, "missing");
      const [qTo] = await tx`select id from daily_question where scheduled_date = ${toDate}::date`;
      if (qTo) {
        await tx`update daily_question set scheduled_date = '2099-12-31'::date where id = ${qFrom.id}`;
        await tx`update daily_question set scheduled_date = ${fromDate}::date, updated_by = ${user.id}, updated_at = now() where id = ${qTo.id}`;
        await tx`update daily_question set scheduled_date = ${toDate}::date, updated_by = ${user.id}, updated_at = now() where id = ${qFrom.id}`;
      } else {
        await tx`update daily_question set scheduled_date = ${toDate}::date, updated_by = ${user.id}, updated_at = now() where id = ${qFrom.id}`;
      }
      await tx`
        insert into daily_challenge_audit(actor, action, question_id, details)
        values(${user.id}, 'schedule_rescheduled', ${qFrom.id}, ${tx.json({ fromDate, toDate, swapped: Boolean(qTo) })})
      `;
    });
    return { ok: true, from_date: fromDate, to_date: toDate };
  }

  if (action === "admin-daily-bank-import") {
    const items = Array.isArray(b.items) ? b.items : [];
    requireValue(items.length > 0 && items.length <= 200, 400, "invalid");
    let imported = 0;
    const rejected = [];
    for (let i = 0; i < items.length; i++) {
      const raw = items[i];
      try {
        const rec = normalizeQuestionRecord(raw, {
          bank_code: raw.bank_code || `import-${Date.now()}-${i}`,
          generation_source: "manual",
          priority_tier: 1,
          validation_method: "admin_import_grader_check",
        });
        const gradeCheck = gradeStructuredAnswer(rec.answer_key, {
          answer_type: rec.answer_type,
          answer_key: rec.answer_key,
          accepted_forms: rec.accepted_forms,
          required_unit: rec.required_unit,
          tolerance: rec.tolerance,
          exact_required: rec.exact_required,
        });
        if (!rec.prompt_en || !gradeCheck.ok || !gradeCheck.is_correct) {
          rejected.push({ index: i, reason: gradeCheck.message_en || "Invalid prompt or answer_key" });
          continue;
        }
        await sql`
          insert into daily_question_bank(
            bank_code, content_fingerprint, generation_source,
            subject, chapter, subtopic, syllabus_scope, difficulty, estimated_minutes,
            title_en, title_si, prompt_en, prompt_si, equation_latex,
            required_unit, answer_type, exact_required, answer_key, accepted_forms_json,
            hints_json, solution_en, solution_si, solution_steps_json,
            validation_method, validation_status, is_emergency_fallback, archived, created_by
          )
          values(
            ${rec.bank_code}, ${rec.content_fingerprint}, 'manual',
            ${rec.subject}, ${rec.chapter}, ${rec.subtopic}, ${rec.syllabus_scope}, ${rec.difficulty}, ${rec.estimated_minutes},
            ${rec.title_en || rec.chapter}, ${rec.title_si || rec.title_en || rec.chapter},
            ${rec.prompt_en}, ${rec.prompt_si}, ${rec.equation_latex},
            ${rec.required_unit}, ${rec.answer_type}, ${rec.exact_required}, ${rec.answer_key}, ${sql.json(rec.accepted_forms)},
            ${sql.json(rec.hints)}, ${rec.solution_en}, ${rec.solution_si}, ${sql.json(rec.solution_steps || {})},
            'admin_import_grader_check', 'teacher_approved', false, false, ${user.id}
          )
          on conflict (bank_code) do nothing
        `;
        imported++;
      } catch (err) {
        rejected.push({ index: i, reason: err?.message || "Import error" });
      }
    }
    return { ok: true, imported, rejected };
  }

  if (action === "admin-daily-bank-export") {
    const rows = await sql`
      select
        bank_code, generation_source, subject, chapter, subtopic, difficulty,
        estimated_minutes, title_en, title_si, prompt_en, prompt_si, equation_latex,
        answer_type, required_unit, answer_key, accepted_forms_json,
        hints_json, solution_en, solution_si, validation_status
      from daily_question_bank
      where archived = false
      order by id asc
      limit 600
    `;
    return { ok: true, exported_at: now.toISOString(), count: rows.length, items: rows };
  }

  if (action === "admin-daily-correct") {
    const qid = Number(b.question_id);
    const mode = String(b.mode || "correct");
    requireValue(Number.isSafeInteger(qid) && qid > 0, 400, "invalid");
    requireValue(["pause", "resume", "correct_and_regrade", "invalidate"].includes(mode), 400, "invalid");
    const reason = text(b.reason || "Administrative correction", 500);

    const result = await sql.begin(async (tx) => {
      const [q] = await tx`select * from daily_question where id = ${qid}`;
      requireValue(q, 404, "missing");

      await tx`
        insert into daily_question_version(question_id, version, snapshot, reason, changed_by)
        values(${qid}, ${Number(q.version || 1)}, ${tx.json(q)}, ${reason}, ${user.id})
      `;

      let regradedCount = 0;
      let invalidatedAttempts = 0;

      if (mode === "pause") {
        await tx`update daily_question set status = 'paused', updated_by = ${user.id}, updated_at = now() where id = ${qid}`;
      } else if (mode === "resume") {
        await tx`update daily_question set status = 'published', updated_by = ${user.id}, updated_at = now() where id = ${qid}`;
      } else if (mode === "invalidate") {
        await tx`
          update daily_question
          set status = 'invalidated', invalidation_reason = ${reason}, version = version + 1, updated_by = ${user.id}, updated_at = now()
          where id = ${qid}
        `;
        const inv = await tx`
          update daily_question_attempt
          set invalidated = true, earned_tick = false, regraded_at = ${now}
          where question_id = ${qid}
          returning student
        `;
        invalidatedAttempts = inv.length;
      } else if (mode === "correct_and_regrade") {
        const newAnswerKey = typeof b.answer_key === "string" && b.answer_key.trim() ? b.answer_key.trim() : q.answer_key;
        const newAccepted = Array.isArray(b.accepted_forms) ? b.accepted_forms : (q.accepted_forms_json || []);
        const newPromptEn = typeof b.prompt_en === "string" && b.prompt_en.trim() ? b.prompt_en.trim() : q.prompt_en;
        const newPromptSi = typeof b.prompt_si === "string" && b.prompt_si.trim() ? b.prompt_si.trim() : q.prompt_si;

        await tx`
          update daily_question
          set
            prompt_en = ${newPromptEn},
            prompt_si = ${newPromptSi},
            answer_key = ${newAnswerKey},
            accepted_forms_json = ${tx.json(newAccepted)},
            version = version + 1,
            updated_by = ${user.id},
            updated_at = now()
          where id = ${qid}
        `;

        const attempts = await tx`
          select id, student, submitted_raw, is_first_attempt, is_live_day, is_correct, earned_tick
          from daily_question_attempt
          where question_id = ${qid} and invalidated = false
        `;
        for (const att of attempts) {
          const g = gradeStructuredAnswer(att.submitted_raw, {
            answer_type: q.answer_type || "exact",
            answer_key: newAnswerKey,
            accepted_forms: newAccepted,
            tolerance: Number(q.tolerance ?? 1e-6),
            exact_required: Boolean(q.exact_required),
            required_unit: q.required_unit || "",
          });
          const nowCorrect = Boolean(g.ok && g.is_correct);
          const nowTick = Boolean(att.is_first_attempt && att.is_live_day && nowCorrect);
          if (nowCorrect !== Boolean(att.is_correct) || nowTick !== Boolean(att.earned_tick)) {
            await tx`
              update daily_question_attempt
              set is_correct = ${nowCorrect}, earned_tick = ${nowTick}, regraded_at = ${now}
              where id = ${att.id}
            `;
            regradedCount++;
          }
        }
      }

      await tx`
        insert into daily_challenge_audit(actor, action, question_id, details)
        values(${user.id}, ${`challenge_${mode}`}, ${qid}, ${tx.json({ reason, regradedCount, invalidatedAttempts })})
      `;

      return { ok: true, mode, question_id: qid, regraded_count: regradedCount, invalidated_attempts: invalidatedAttempts };
    });

    return result;
  }

  if (action === "admin-daily-report-resolve") {
    const reportId = Number(b.report_id);
    const status = ["resolved", "dismissed", "open", "reviewing"].includes(b.status) ? b.status : "resolved";
    const note = typeof b.resolution_note === "string" ? b.resolution_note.trim().slice(0, 500) : "";
    requireValue(Number.isSafeInteger(reportId) && reportId > 0, 400, "invalid");

    const [updated] = await sql`
      update daily_question_report
      set status = ${status}, resolution_note = ${note}, resolved_by = ${user.id}, resolved_at = now()
      where id = ${reportId}
      returning id, status, resolution_note
    `;
    requireValue(updated, 404, "missing");
    return { ok: true, report: updated };
  }

  throw new Problem(404, "missing");
}

let schedulerTimer = null;
let schedulerRunning = false;

/**
 * Starts the autonomous background midnight scheduler worker (skipped inside Vitest).
 * Checks every 60 seconds and immediately runs catch-up on startup so missed midnights recover automatically.
 */
export function startDailyChallengeSchedulerWorker(sql, finalizeMonthsFn = null) {
  if (process.env.VITEST || process.env.NODE_ENV === "test") return;
  if (schedulerTimer) return;

  const tick = async (triggerType) => {
    if (schedulerRunning) return;
    schedulerRunning = true;
    try {
      await ensureDailyBankPopulated(sql);
      await runDailyMidnightScheduler(sql, { triggerType, finalizeMonthsFn });
    } catch {
      // Never crash host server on transient DB startup races
    } finally {
      schedulerRunning = false;
    }
  };

  setTimeout(() => {
    void tick("startup_catchup");
  }, 1500).unref?.();

  schedulerTimer = setInterval(() => {
    void tick("scheduled");
  }, 60_000);
  if (typeof schedulerTimer.unref === "function") schedulerTimer.unref();
}
