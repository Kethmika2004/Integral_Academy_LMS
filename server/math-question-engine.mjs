// Integral Academy — Hybrid Autonomous Mathematical Question Engine
// Combines:
//   1. Admin-created questions (priority_tier = 1)
//   2. Academically curated A/L Combined Mathematics questions (priority_tier = 2)
//   3. 64 genuinely distinct parameterised mathematical templates (32 Pure + 32 Applied, priority_tier = 3)
//   4. 12 reserved emergency fallback questions (priority_tier = 4)
//   5. Optional future AI-assisted generation adapter (disabled by default, $0.00 AI spending cap)
//
// Every generated question is independently validated (algebraic / numerical / physics cross-check)
// and explicitly marked `programmatically_validated` (never claiming human `teacher_approved` review).

import crypto from "node:crypto";
import { PURE_TEMPLATES, CURATED_PURE_QUESTIONS } from "./math-templates-pure.mjs";
import {
  APPLIED_TEMPLATES,
  CURATED_APPLIED_QUESTIONS,
  EMERGENCY_FALLBACK_QUESTIONS,
} from "./math-templates-applied.mjs";
import { evaluateMathExpression, gradeStructuredAnswer } from "./math-eval.mjs";
import { ALL_SYLLABUS_CHAPTERS, DIFFICULTY_LEVELS } from "./al-syllabus-taxonomy.mjs";

export const ALL_TEMPLATES = [...PURE_TEMPLATES, ...APPLIED_TEMPLATES];
export const TEMPLATE_BY_ID = new Map(ALL_TEMPLATES.map((t) => [t.id, t]));

export function hashStringToSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function computeQuestionFingerprint(q) {
  const norm = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .replace(/\\,/g, "")
      .trim();
  const payload = [
    norm(q.subject),
    norm(q.chapter),
    norm(q.equation_latex),
    norm(q.prompt_en),
    norm(q.answer_key),
  ].join("|");
  return crypto.createHash("sha256").update(payload).digest("hex").slice(0, 32);
}

const KNOWN_CHAPTERS = new Set(ALL_SYLLABUS_CHAPTERS.map((c) => c.name_en.toLowerCase()));

function buildDefaultNotationHints(q) {
  const type = q.answer_type || "exact";
  if (type === "unit_numeric" && q.required_unit) {
    return {
      en: `Enter your numerical answer in ${q.required_unit} (e.g. number or number with unit). Formatting errors never consume an attempt.`,
      si: `ඔබේ සංඛ්‍යාත්මක පිළිතුර ${q.required_unit} ඒකකයෙන් ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.`,
    };
  }
  if (type === "pair") {
    return {
      en: "Enter an ordered pair such as (a, b). Formatting errors never consume an attempt.",
      si: "(a, b) ආකාරයෙන් පිළිවෙළ යුගලයක් ලෙස පිළිතුර ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.",
    };
  }
  if (type === "roots" || type === "set") {
    return {
      en: "Enter all roots separated by commas (order does not matter). Formatting errors never consume an attempt.",
      si: "සියලු මූල කොමාවකින් වෙන් කර ඇතුළත් කරන්න (අනුපිළිවෙළ වැදගත් නොවේ). ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.",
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
      en: "Enter a vector using components like (a, b) or ai + bj. Formatting errors never consume an attempt.",
      si: "(a, b) හෝ ai + bj ආකාරයෙන් දෛශික පිළිතුර ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.",
    };
  }
  if (type === "mcq") {
    return {
      en: "Select one option (A, B, C, or D).",
      si: "නිවැරදි විකල්පය (A, B, C, හෝ D) තෝරන්න.",
    };
  }
  return {
    en: "Enter an exact mathematical expression (fractions, √, π, ln, sin/cos). Formatting errors never consume an attempt.",
    si: "නිවැරදි ගණිත ප්‍රකාශනයක් ඇතුළත් කරන්න (භාග, √, π, ln, sin/cos). ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.",
  };
}

/**
 * Normalizes a raw template/curated/fallback item into the canonical DB record shape.
 */
export function normalizeQuestionRecord(raw, meta = {}) {
  const subject = raw.subject === "applied" ? "applied" : "pure";
  const difficulty = DIFFICULTY_LEVELS.includes(raw.difficulty) ? raw.difficulty : "medium";
  const answerType = raw.answer_type || "exact";
  const defaultNotation = buildDefaultNotationHints({
    answer_type: answerType,
    required_unit: raw.required_unit || "",
  });

  const hints = Array.isArray(raw.hints) ? raw.hints : [];
  const sol = raw.solution && typeof raw.solution === "object" ? raw.solution : null;
  const flatSolutionEn =
    raw.solution_en ||
    (sol ? `${sol.steps_en || ""}\n\nFinal Answer: ${sol.final_answer_en || ""}`.trim() : "");
  const flatSolutionSi =
    raw.solution_si ||
    (sol ? `${sol.steps_si || sol.steps_en || ""}\n\nඅවසාන පිළිතුර: ${sol.final_answer_si || sol.final_answer_en || ""}`.trim() : "");

  const requiredUnit = String(raw.required_unit || "").trim();
  let answerKeyStr = String(raw.answer_key ?? "").trim();
  let acceptedList =
    Array.isArray(raw.accepted_forms) && raw.accepted_forms.length > 0
      ? raw.accepted_forms.map((x) => String(x).trim()).filter(Boolean)
      : [answerKeyStr];

  if (answerType === "unit_numeric" && requiredUnit) {
    const hasAlpha = (s) => /[a-zA-Z°]/.test(s);
    if (answerKeyStr && !hasAlpha(answerKeyStr)) {
      answerKeyStr = `${answerKeyStr} ${requiredUnit}`;
    }
    acceptedList = acceptedList.map((f) => (hasAlpha(f) ? f : `${f} ${requiredUnit}`));
    if (!acceptedList.includes(answerKeyStr)) acceptedList.unshift(answerKeyStr);
    acceptedList = [...new Set(acceptedList)];
  }

  const record = {
    bank_code: raw.bank_code || raw.id || meta.bank_code || "",
    generation_source: meta.generation_source || raw.generation_source || "template",
    priority_tier: meta.priority_tier ?? raw.priority_tier ?? 3,
    template_id: meta.template_id ?? raw.template_id ?? null,
    template_version: meta.template_version ?? raw.template_version ?? "1.0",
    seed: meta.seed ?? raw.seed ?? null,
    subject,
    chapter: raw.chapter || "Integration",
    subtopic: raw.subtopic || raw.chapter || "",
    topic: raw.topic || raw.chapter || "Mathematics",
    syllabus_scope: raw.syllabus_scope || "syllabus",
    difficulty,
    estimated_minutes: Number(raw.estimated_minutes || 8),
    title_en: String(raw.title_en || "").trim(),
    title_si: String(raw.title_si || raw.title_en || "").trim(),
    prompt_en: String(raw.prompt_en || "").trim(),
    prompt_si: String(raw.prompt_si || raw.prompt_en || "").trim(),
    equation_latex: String(raw.equation_latex || "").trim(),
    diagram_spec: raw.diagram_spec || null,
    assumptions_en: String(raw.assumptions_en || "").trim(),
    assumptions_si: String(raw.assumptions_si || raw.assumptions_en || "").trim(),
    domain_restrictions: String(raw.domain_restrictions || "").trim(),
    notation_hint_en: String(raw.notation_hint_en || defaultNotation.en).trim(),
    notation_hint_si: String(raw.notation_hint_si || defaultNotation.si).trim(),
    required_unit: requiredUnit,
    answer_type: answerType,
    tolerance: raw.tolerance != null ? Number(raw.tolerance) : 1e-6,
    exact_required: raw.exact_required !== undefined ? Boolean(raw.exact_required) : answerType === "exact",
    answer_key: answerKeyStr,
    accepted_forms: acceptedList,
    mcq_options: Array.isArray(raw.mcq_options) ? raw.mcq_options : null,
    hint_en: hints[0]?.text_en || String(raw.hint_en || ""),
    hint_si: hints[0]?.text_si || String(raw.hint_si || ""),
    hints,
    solution_en: flatSolutionEn,
    solution_si: flatSolutionSi,
    solution_steps: sol,
    validation_method: raw.validation_method || meta.validation_method || "independent_numerical_and_grader_check",
    independentVerify: typeof raw.independentVerify === "function" ? raw.independentVerify : null,
  };

  record.content_fingerprint = computeQuestionFingerprint(record);
  return record;
}

/**
 * Independently validates a question record before it may ever enter the pool or schedule.
 * NEVER trusts a generator blindly and NEVER marks a question `teacher_approved`.
 */
export function validateQuestionIndependently(rawRecord) {
  const q = rawRecord.content_fingerprint ? rawRecord : normalizeQuestionRecord(rawRecord);
  const errors = [];
  const checks = [];

  // 1. Structural & bilingual completeness
  if (!q.title_en || !q.title_si) errors.push("Missing bilingual title");
  if (!q.prompt_en || !q.prompt_si) errors.push("Missing bilingual prompt");
  if (!q.answer_key) errors.push("Missing answer_key");
  if (!q.hints || q.hints.length < 3) errors.push("Must include at least 3 progressive hints");
  if (!q.solution_en || !q.solution_steps?.steps_en) errors.push("Missing structured worked solution");
  if (!KNOWN_CHAPTERS.has(String(q.chapter || "").toLowerCase())) {
    checks.push(`chapter_note:${q.chapter}`);
  }

  // 2. Grader self-consistency & accepted forms check
  const gradeSpec = {
    answer_type: q.answer_type,
    answer_key: q.answer_key,
    accepted_forms: q.accepted_forms,
    required_unit: q.required_unit,
    tolerance: q.tolerance,
    exact_required: q.exact_required,
  };

  const selfGrade = gradeStructuredAnswer(q.answer_key, gradeSpec);
  if (!selfGrade.ok || !selfGrade.is_correct) {
    errors.push(`Answer key "${q.answer_key}" failed structured grader (${selfGrade.message_en || "not correct"})`);
  } else {
    checks.push("answer_key_grades_correct");
  }

  for (const form of q.accepted_forms || []) {
    const g = gradeStructuredAnswer(form, gradeSpec);
    if (!g.ok || !g.is_correct) {
      errors.push(`Accepted form "${form}" failed structured grader (${g.message_en || "not correct"})`);
    }
  }
  checks.push(`accepted_forms_verified:${(q.accepted_forms || []).length}`);

  // 3. Independent mathematical / physical verifier
  if (typeof q.independentVerify === "function") {
    let verifierVal = q.answer_key;
    if (["exact", "numeric", "unit_numeric"].includes(q.answer_type)) {
      if (selfGrade.ok && typeof selfGrade.evaluated_value === "number" && Number.isFinite(selfGrade.evaluated_value)) {
        verifierVal = selfGrade.evaluated_value;
      } else {
        const ev = evaluateMathExpression(q.answer_key);
        if (ev.ok) {
          verifierVal = ev.value;
        } else {
          errors.push(`Answer key "${q.answer_key}" did not evaluate numerically for independentVerify`);
        }
      }
    }
    try {
      const passed = Boolean(q.independentVerify(verifierVal));
      if (!passed) {
        errors.push(`Independent verifier rejected answer "${q.answer_key}"`);
      } else {
        checks.push("independent_verifier_passed");
      }
    } catch (err) {
      errors.push(`Independent verifier threw error: ${err?.message || String(err)}`);
    }
  } else {
    errors.push("Missing independent verification function");
  }

  // 4. Leak check: notation hints & diagram labels must NEVER leak non-trivial answer_key
  const keyLower = q.answer_key.toLowerCase();
  if (keyLower.length >= 4) {
    if (q.notation_hint_en.toLowerCase().includes(keyLower) || q.notation_hint_si.toLowerCase().includes(keyLower)) {
      errors.push("Notation hint leaks answer_key");
    }
    if (q.diagram_spec) {
      const diagJson = JSON.stringify(q.diagram_spec).toLowerCase();
      if (diagJson.includes(keyLower)) {
        errors.push("Diagram spec leaks answer_key");
      }
    }
  }
  checks.push("no_answer_leak");

  const ok = errors.length === 0;
  return {
    ok,
    validation_status: ok ? "programmatically_validated" : "validation_failed",
    validation_method: q.validation_method,
    report: {
      checked_at: new Date().toISOString(),
      checks,
      errors,
    },
    errors,
  };
}

/**
 * Generate a single validated instance from a template ID and deterministic seed.
 */
export function generateFromTemplate(templateId, seedStr, difficultyOverride = null) {
  const tpl = TEMPLATE_BY_ID.get(templateId);
  if (!tpl) {
    throw new Error(`Unknown mathematical template: ${templateId}`);
  }
  const seedNum = hashStringToSeed(`${templateId}:${seedStr}`);
  const rng = mulberry32(seedNum);
  const built = tpl.build(rng);
  const chosenDifficulty =
    difficultyOverride && DIFFICULTY_LEVELS.includes(difficultyOverride)
      ? difficultyOverride
      : Array.isArray(tpl.difficulties) && tpl.difficulties.length > 0
        ? tpl.difficulties[seedNum % tpl.difficulties.length]
        : "medium";

  const record = normalizeQuestionRecord(
    {
      ...built,
      subject: tpl.subject,
      chapter: tpl.chapter,
      subtopic: tpl.subtopic || built.subtopic || tpl.chapter,
      syllabus_scope: tpl.syllabus_scope || built.syllabus_scope || "syllabus",
      difficulty: built.difficulty || chosenDifficulty,
      estimated_minutes: built.estimated_minutes || tpl.estimated_minutes || 8,
    },
    {
      bank_code: `${tpl.id}:${String(seedStr).slice(0, 32)}`,
      generation_source: "template",
      priority_tier: 3,
      template_id: tpl.id,
      template_version: tpl.version || "1.0",
      seed: String(seedStr),
      validation_method: built.validation_method || "independent_template_verifier",
    },
  );

  const validation = validateQuestionIndependently(record);
  return {
    record: {
      ...record,
      validation_status: validation.validation_status,
      validation_report: validation.report,
    },
    validation,
  };
}

/**
 * Generates a rich, deterministic, duplicate-free pool of independently validated A/L Combined
 * Mathematics questions across all 64 templates + curated questions + 12 emergency fallbacks.
 * Default target exceeds 365+ distinct validated instances (~430 instances).
 */
export function generateVerifiedQuestionPool({
  targetCount = 430,
  baseSeed = "ia-al-2026-v1",
} = {}) {
  const pool = [];
  const fingerprints = new Set();
  const failures = [];

  const tryAdd = (rec, val) => {
    if (!val.ok) {
      failures.push({ bank_code: rec.bank_code, template_id: rec.template_id, errors: val.errors });
      return false;
    }
    if (fingerprints.has(rec.content_fingerprint)) return false;
    fingerprints.add(rec.content_fingerprint);
    pool.push({
      ...rec,
      validation_status: val.validation_status,
      validation_report: val.report,
    });
    return true;
  };

  // 1. Add all Curated Pure & Applied challenges (priority_tier = 2)
  const curatedAll = [...CURATED_PURE_QUESTIONS, ...CURATED_APPLIED_QUESTIONS];
  for (let i = 0; i < curatedAll.length; i++) {
    const raw = curatedAll[i];
    const rec = normalizeQuestionRecord(raw, {
      bank_code: raw.bank_code || raw.id || `curated-${i + 1}`,
      generation_source: "curated",
      priority_tier: 2,
      template_id: null,
      template_version: "curated-1.0",
      seed: `curated:${i + 1}`,
    });
    const val = validateQuestionIndependently(rec);
    tryAdd(rec, val);
  }

  // 2. Add all 12 Reserved Emergency Fallbacks (priority_tier = 4)
  for (let i = 0; i < EMERGENCY_FALLBACK_QUESTIONS.length; i++) {
    const raw = EMERGENCY_FALLBACK_QUESTIONS[i];
    const rec = normalizeQuestionRecord(raw, {
      bank_code: raw.id || `emergency-${i + 1}`,
      generation_source: "emergency_fallback",
      priority_tier: 4,
      template_id: null,
      template_version: "fallback-1.0",
      seed: `fallback:${i + 1}`,
    });
    const val = validateQuestionIndependently(rec);
    tryAdd(rec, val);
  }

  // 3. Round-robin across all 64 templates to guarantee broad coverage and ~50/50 Pure/Applied balance
  const maxAttemptsPerRound = 12;
  let round = 0;
  const maxRounds = 30;
  const templateHits = new Map(ALL_TEMPLATES.map((t) => [t.id, 0]));

  while (pool.length < targetCount && round < maxRounds) {
    let addedInRound = 0;
    for (let ti = 0; ti < ALL_TEMPLATES.length; ti++) {
      if (pool.length >= targetCount) break;
      const tpl = ALL_TEMPLATES[ti];
      // Cap single low-cardinality template so pool stays genuinely diverse
      for (let attempt = 0; attempt < maxAttemptsPerRound; attempt++) {
        const seedStr = `${baseSeed}:r${round}:a${attempt}:t${ti}`;
        const { record, validation } = generateFromTemplate(tpl.id, seedStr);
        if (tryAdd(record, validation)) {
          templateHits.set(tpl.id, (templateHits.get(tpl.id) || 0) + 1);
          addedInRound++;
          break;
        }
      }
    }
    if (addedInRound === 0) break;
    round++;
  }

  const pureCount = pool.filter((q) => q.subject === "pure").length;
  const appliedCount = pool.filter((q) => q.subject === "applied").length;
  const activeTemplates = [...templateHits.values()].filter((n) => n > 0).length;

  return {
    pool,
    failures,
    stats: {
      total: pool.length,
      pure: pureCount,
      applied: appliedCount,
      curated: pool.filter((q) => q.generation_source === "curated").length,
      emergency_fallback: pool.filter((q) => q.generation_source === "emergency_fallback").length,
      template_instances: pool.filter((q) => q.generation_source === "template").length,
      total_templates: ALL_TEMPLATES.length,
      active_templates: activeTemplates,
      failure_count: failures.length,
    },
  };
}

// Optional Future AI-Assisted Question Adapter (disabled by default — $0.00 AI spending cap)
let futureAiAdapter = null;

export function registerFutureAiQuestionAdapter(adapter) {
  futureAiAdapter = adapter || null;
}

export function getFutureAiAdapterStatus() {
  return {
    enabled: false,
    registered: Boolean(futureAiAdapter),
    spending_cap_usd: 0,
    note: "External paid AI generation is disabled by default ($0.00 spending cap). Autonomous scheduling runs 100% locally using the verified mathematical engine.",
  };
}

export function listTemplateSummaries() {
  return ALL_TEMPLATES.map((t) => ({
    id: t.id,
    version: t.version || "1.0",
    subject: t.subject,
    chapter: t.chapter,
    subtopic: t.subtopic || "",
    difficulties: t.difficulties || ["medium"],
    estimated_minutes: t.estimated_minutes || 8,
  }));
}
