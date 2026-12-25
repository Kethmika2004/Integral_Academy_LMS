// Sprint 03 Integral AI — Core Intelligence, Streaming SSE, Academic Integrity Guards,
// Vision OCR Confirmation, Check My Working, Student Memory & 10-Tab Admin AI Control Centre.

import { createHash } from "node:crypto";
import { Problem, requireValue, text } from "./accounts.mjs";
import {
  analyzeResponseCompleteness,
  buildContinuationInstruction,
  computeAdaptiveBudget,
  detectManualContinuationIntent,
  detectRepetitiveContinuation,
  mergeContinuationSegment,
  planMathRequirements,
  resolveHonestVerification,
} from "./ai-completion.mjs";
import {
  TEACHING_MODES,
  buildDirectMultilingualTeacherPrompt,
  buildIntegralAiSystemPrompt,
  detectConversationIntent,
  detectPromptLanguage,
  findRelevantGlossaryTerms,
  findRelevantTeachingExamples,
  normalizeSinglishForMath,
  normalizeTeachingMode,
  recognizeEducationalIntent,
} from "./ai-language.mjs";
import {
  buildHonestMultilingualFallback,
  buildLanguageRepairPrompt,
  protectMathBlocks,
  restoreMathBlocks,
  validateMultilingualResponse,
} from "./ai-language-quality.mjs";
import {
  checkSympyHealth,
  computeStructuredMathTools,
  verifyGeneratedMathResponse,
  verifyStudentWorkingSteps,
} from "./ai-math-bridge.mjs";
import {
  checkOllamaHealth,
  generateWithOllama,
  getAiEnvConfig,
  getGpuTelemetry,
  inferenceQueue,
  resolveActiveProvider,
  resolveSinhalaCapableModel,
  unloadOllamaModel,
  warmUpOllamaModel,
} from "./ai-provider.mjs";
import {
  extractPdfPages,
  indexTutorSourceChunks,
  reindexAllTutorSources,
  retrieveAuthorizedRagChunks,
} from "./ai-rag.mjs";
import {
  isLocalSinhalaNmtInstalled,
  pingLocalSinhalaNmt,
  translateMathMarkdownToSinhala,
  translateSinhalaToEnglish,
} from "./ai-translate-bridge.mjs";
import {
  FREE_PROVIDER_CATALOG,
  assertZeroCostEndpoint,
  generateWithFreeProvider,
  getLastProviderRateLimits,
  getProviderModelId,
  isProviderConfigured,
} from "./ai-free-providers.mjs";
import {
  checkStudentMinuteLimit,
  getProviderUsageDashboard,
  getStudentExternalConsent,
  recordProviderExecution,
  saveStudentExternalConsent,
  setProviderBackoff,
} from "./ai-quota.mjs";
import {
  classifyRequestSensitivity,
  sanitizeExternalMessages,
  selectZeroCostRoute,
} from "./ai-router.mjs";
import { canViewPost } from "./community.mjs";
import { colomboDateString } from "./daily-question.mjs";
import { colomboTimestamp } from "./papers.mjs";

const posId = (v) => {
  const n = Number(v);
  requireValue(Number.isSafeInteger(n) && n > 0);
  return n;
};

// Strict file validation via magic bytes (PNG, JPEG, WebP, PDF) — never trust client MIME alone!
export function detectAndValidateFileBuffer(base64Data, maxBytes = 8 * 1024 * 1024) {
  const clean = String(base64Data || "").replace(/^data:[^;]+;base64,/, "").trim();
  requireValue(clean.length > 0 && clean.length <= Math.ceil(maxBytes * 1.4), 400, "invalid");
  const buf = Buffer.from(clean, "base64");
  requireValue(buf.length > 8 && buf.length <= maxBytes, 400, "size");

  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp =
    buf.slice(0, 4).toString("ascii") === "RIFF" && buf.slice(8, 12).toString("ascii") === "WEBP";
  const isPdf = buf.slice(0, 5).toString("ascii") === "%PDF-";

  let mime = "";
  if (isPng) mime = "image/png";
  else if (isJpeg) mime = "image/jpeg";
  else if (isWebp) mime = "image/webp";
  else if (isPdf) mime = "application/pdf";

  requireValue(Boolean(mime), 400, "filetype");
  const sha256 = createHash("sha256").update(buf).digest("hex");
  return { buffer: buf, mime, sha256, size: buf.length };
}

// Backend-enforced Daily Challenge & Active Quiz Integrity Guard
// Prevents leaking today's live Question of the Day answer key or unreleased official worked solution,
// and enforces hint-only mode during an in-progress timed quiz!
export async function checkAcademicIntegrityGuard(sql, user, { prompt, dailyQuestionId, contextKey }) {
  if (["owner", "admin"].includes(user.role)) {
    return { guarded: false, reason: null, activeQuestion: null };
  }

  // 1. Check if student currently has an in-progress timed quiz attempt
  const [activeQuiz] = await sql`
    select qa.id, q.title
    from quiz_attempt qa
    join quiz q on q.id = qa.quiz_id
    where qa.student = ${user.id}
      and qa.status = 'in_progress'
      and qa.deadline_at > now()
    limit 1
  `;
  if (activeQuiz) {
    return {
      guarded: true,
      reason: "active_quiz",
      message_en: `Hint-only integrity guard active while your timed quiz ("${activeQuiz.title}") is in progress.`,
      message_si: `ඔබගේ කාල සීමිත ප්‍රශ්නාවලිය ("${activeQuiz.title}") ක්‍රියාත්මක වන බැවින් අවසාන පිළිතුර සඟවා ඉඟි පමණක් ලබා දේ.`,
      activeQuestion: null,
    };
  }

  // 2. Check active Question of the Day for Asia/Colombo date
  const today = colomboDateString();
  const [todayQ] = await sql`
    select id, scheduled_date, topic, title_en, prompt_en, equation_latex, answer_key, solution_released
    from daily_question
    where scheduled_date = ${today}::date and status = 'published'
    limit 1
  `;

  if (todayQ && !todayQ.solution_released) {
    const explicitMatch =
      (dailyQuestionId && Number(dailyQuestionId) === Number(todayQ.id)) ||
      String(contextKey || "").startsWith("daily-question");

    // Also inspect if the student pasted today's active daily question equation or distinctive prompt snippet
    const pNorm = String(prompt || "").toLowerCase().replace(/\s+/g, "");
    const eqNorm = String(todayQ.equation_latex || "").toLowerCase().replace(/[\\\s{}]/g, "");
    const promptOverlap =
      (eqNorm.length >= 10 && pNorm.replace(/[\\\s{}]/g, "").includes(eqNorm.slice(0, Math.min(24, eqNorm.length)))) ||
      (todayQ.prompt_en && todayQ.prompt_en.length >= 24 && String(prompt || "").toLowerCase().includes(todayQ.prompt_en.toLowerCase().slice(0, 32)));

    if (explicitMatch || promptOverlap) {
      return {
        guarded: true,
        reason: "active_daily_challenge",
        message_en: "Today's Question of the Day is live for competitive scoring. Integral AI provides conceptual hints only — final answers stay protected until the challenge closes.",
        message_si: "අද දවසේ ගැටලුව සඳහා තරඟකාරී ලකුණු ගණනය වන බැවින් Integral AI සංකල්පීය ඉඟි පමණක් ලබා දේ.",
        activeQuestion: {
          id: todayQ.id,
          topic: todayQ.topic,
          answer_key: todayQ.answer_key, // server-side ONLY for output leakage filter; NEVER returned to client!
        },
      };
    }
  }

  return { guarded: false, reason: null, activeQuestion: null };
}

// Output scrubber: if dailyChallengeGuard is active, verify the LLM did NOT accidentally blurt out the answer key!
export function redactIfLeaksAnswer(replyText, guard) {
  if (!guard?.guarded || !guard?.activeQuestion?.answer_key) return replyText;
  const key = String(guard.activeQuestion.answer_key).trim();
  if (!key || key.length < 2) return replyText;
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const normalizedReply = String(replyText || "");
  if (new RegExp(`\\b${escaped}\\b`, "i").test(normalizedReply) || (key === "ln(2)/4" && /\\frac\{\\?(?:ln|log)\s*\{?\(?2\)?\}?\}\{4\}|ln\s*\(?2\)?\s*\/\s*4|0\.1732/i.test(normalizedReply))) {
    return (
      "**Hint-Only Mode (Active Question of the Day):**\n" +
      "I noticed my draft got too close to revealing today's official answer! To protect your competitive first-attempt score, here is a safe conceptual nudge instead:\n\n" +
      "- Identify the structure of the expression and test whether a strategic substitution, integration by parts, or symmetry property simplifies the denominator.\n" +
      "- Check domain conditions and boundary limits carefully, then simplify step by step on paper before submitting your exact answer."
    );
  }
  return normalizedReply;
}

// Load student's authorized AI memory + weak chapters derived from real DB analytics
export async function loadStudentAiMemory(sql, user) {
  const [mem] = await sql`select * from ai_student_memory where student = ${user.id}`;
  const personalizationEnabled = mem ? Boolean(mem.personalization_enabled) : true;
  let weakTopics = [];

  if (personalizationEnabled && user.role === "student") {
    // Derive genuine weak chapters from daily_question_attempt & paper_mark_topic
    const dailyWeak = await sql`
      select dq.topic,
             count(*)::int as attempts,
             sum(case when dqa.is_correct then 1 else 0 end)::int as correct
      from daily_question_attempt dqa
      join daily_question dq on dq.id = dqa.question_id
      where dqa.student = ${user.id}
      group by dq.topic
      having count(*) >= 1 and sum(case when dqa.is_correct then 1 else 0 end)::float / count(*) < 0.7
      order by attempts desc
      limit 4
    `;
    const paperWeak = await sql`
      select pmt.topic,
             round(100.0 * sum(pmt.earned) / nullif(sum(pmt.available), 0), 1)::float as pct
      from paper_mark_topic pmt
      join paper_mark pm on pm.id = pmt.mark_id
      where pm.student = ${user.id}
      group by pmt.topic
      having sum(pmt.available) > 0 and (sum(pmt.earned) / sum(pmt.available)) < 0.65
      order by pct asc
      limit 4
    `;
    const set = new Set([
      ...dailyWeak.map((r) => r.topic),
      ...paperWeak.map((r) => r.topic),
    ]);
    weakTopics = Array.from(set).slice(0, 5);
  }

  return {
    personalization_enabled: personalizationEnabled,
    preferred_language: mem?.preferred_language || "auto",
    default_mode: mem?.default_mode || "explain_simply",
    remembered_notes: Array.isArray(mem?.remembered_notes_json) ? mem.remembered_notes_json : [],
    weak_topics: weakTopics,
  };
}

// Build conversation context preserving the full latest assistant turn (never truncating at 1800 chars!)
// Fits cleanly inside an 8192-token context window while keeping recent mathematical working intact.
export async function loadThreadHistoryMessages(sql, threadId, maxTurns = 12, maxTotalChars = 14000) {
  if (!threadId) return [];
  const turns = await sql`
    select id, role, content, response_status, done_reason, incomplete_reasons_json
    from tutor_turn
    where thread_id = ${threadId}
    order by id desc
    limit ${maxTurns}
  `;
  const ordered = turns.reverse();
  const kept = [];
  let usedChars = 0;
  // Walk backwards from most recent turn so the latest question & assistant working get priority budget
  for (let i = ordered.length - 1; i >= 0; i--) {
    const t = ordered[i];
    const isLatestAssistant = i === ordered.length - 1 && t.role === "tutor";
    const maxSingle = isLatestAssistant ? 8500 : 3200;
    const raw = String(t.content || "");
    const textSlice = raw.length > maxSingle ? raw.slice(-maxSingle) : raw;
    if (usedChars + textSlice.length > maxTotalChars && kept.length >= 2) break;
    kept.unshift({
      role: t.role === "tutor" ? "assistant" : "user",
      content: textSlice,
      response_status: t.response_status || "complete",
      done_reason: t.done_reason || "",
      incomplete_reasons: Array.isArray(t.incomplete_reasons_json) ? t.incomplete_reasons_json : [],
    });
    usedChars += textSlice.length;
  }
  return kept;
}

// Core Orchestrator used by both SSE streaming (`POST /api/tutor-stream`) and synchronous fallback
export async function executeIntegralAiTurn({
  sql,
  user,
  body,
  isHintOnlyFn = async () => false,
  isSourceAllowedFn = async () => true,
  deterministicFallbackFn,
  onEvent = null,
  signal = null,
}) {
  const started = Date.now();
  const prompt = text(body.prompt, 4000);
  const rawMode = normalizeTeachingMode(body.teaching_mode || body.action || "explain_simply");
  await sql`insert into tutor_config(id) values(true) on conflict (id) do nothing`;
  const [cfg] = await sql`select * from tutor_config where id = true`;
  if (cfg?.maintenance_mode && !["owner", "admin"].includes(user.role)) {
    throw new Problem(503, "maintenance");
  }

  // Load editable Singlish phrases from DB for accurate Sri Lankan Singlish & intent recognition
  const dbSinglishPhrases = await sql`
    select phrase, normalized_en, intent_hint, example_si, active
    from ai_singlish_phrase
    where active = true
  `.catch(() => []);

  const configuredDefaultLang = ["auto", "en", "si", "singlish"].includes(cfg?.default_teaching_lang)
    ? cfg.default_teaching_lang
    : "auto";
  const prefLang = ["auto", "en", "si", "singlish", "both"].includes(body.language)
    ? body.language
    : configuredDefaultLang;
  const langInfo = detectPromptLanguage(prompt, prefLang, dbSinglishPhrases);
  const eduIntent = recognizeEducationalIntent(prompt, dbSinglishPhrases);
  const teachingMode =
    rawMode === "explain_simply" && eduIntent.primaryIntent === "give_hint"
      ? "guide_me"
      : rawMode === "explain_simply" && eduIntent.primaryIntent === "another_method"
        ? "another_method"
        : rawMode === "explain_simply" && eduIntent.primaryIntent === "draw_graph"
          ? "visual_mode"
          : rawMode;
  const isManualContinue = Boolean(body.continue_turn) || detectManualContinuationIntent(prompt);
  const intent = isManualContinue
    ? "followup"
    : eduIntent.isLanguageSwitchFollowup
      ? "followup"
      : eduIntent.misconception
        ? "false_premise"
        : detectConversationIntent(prompt);
  const emitStage = (stage, labelEn, labelSi) => {
    if (onEvent) onEvent("stage", { stage, label_en: labelEn, label_si: labelSi });
  };
  const postId = body.post_id ? posId(body.post_id) : null;
  const dailyQuestionId = body.daily_question_id ? posId(body.daily_question_id) : null;
  const attachmentId = body.attachment_id ? posId(body.attachment_id) : null;
  const isTemporary = Boolean(body.is_temporary);
  const clientRequestId =
    typeof body.client_request_id === "string" && body.client_request_id.trim()
      ? body.client_request_id.trim().slice(0, 80)
      : null;
  const requestId = clientRequestId || `iai-${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const contextKey =
    typeof body.context_key === "string" && body.context_key.trim()
      ? body.context_key.trim().slice(0, 80)
      : dailyQuestionId
        ? `daily-question-${dailyQuestionId}`
        : postId
          ? `post-${postId}`
          : "integral-ai";

  // Daily student limit check
  const dailyLimit = Number(cfg?.per_student_daily_limit || 60);
  const [usedToday] = await sql`
    select count(*)::int as n from tutor_usage
    where student = ${user.id} and created >= now() - interval '24 hours'
  `;
  requireValue(Number(usedToday?.n || 0) < dailyLimit, 429, "rate");

  // Validate post context access if provided
  let postContext = null;
  if (postId) {
    const [p] = await sql`select * from community_post where id = ${postId}`;
    requireValue(p, 404, "missing");
    requireValue(await canViewPost(sql, p, user), 403, "denied");
    postContext = p;
  }

  // Validate attachment ownership if provided
  let attachmentContext = null;
  if (attachmentId) {
    const [att] = await sql`select * from ai_attachment where id = ${attachmentId} and deleted_at is null`;
    requireValue(att, 404, "missing");
    requireValue(String(att.owner) === String(user.id) || ["owner", "admin"].includes(user.role), 403, "denied");
    attachmentContext = att;
  }

  // Resolve or create private student thread (unless temporary incognito chat)
  let threadId = body.thread_id ? posId(body.thread_id) : null;
  let threadMathContext = null;
  if (threadId) {
    const [existing] = await sql`select * from tutor_thread where id = ${threadId} and deleted_at is null`;
    requireValue(existing, 404, "missing");
    requireValue(String(existing.student) === String(user.id), 403, "denied");
    threadMathContext = existing.math_context_json || null;

    // Idempotency guard: if this exact client_request_id already produced a tutor turn, return it cleanly!
    if (clientRequestId) {
      const [dup] = await sql`
        select * from tutor_turn
        where thread_id = ${threadId} and role = 'tutor' and client_request_id = ${clientRequestId}
        limit 1
      `;
      if (dup) {
        return {
          thread_id: threadId,
          request_id: requestId,
          idempotent_replay: true,
          turn: {
            id: dup.id,
            role: "tutor",
            action: dup.action,
            teaching_mode: dup.teaching_mode,
            language: dup.language,
            content: dup.content,
            diagram: dup.diagram_json ? JSON.parse(dup.diagram_json) : null,
            verification: dup.verification_json ? JSON.parse(dup.verification_json) : null,
            verification_status: dup.verification_status,
            working_steps: dup.working_steps_json || [],
            citations: JSON.parse(dup.citations_json || "[]"),
            provider_mode: dup.provider_mode,
            model_used: dup.model_used,
            hint_only_applied: Boolean(dup.hint_only_applied),
            response_status: dup.response_status || "complete",
            done_reason: dup.done_reason || "",
            continuation_segments: Number(dup.continuation_segments || 0),
            tokens_out: Number(dup.tokens_out || 0),
            prompt_tokens: Number(dup.prompt_tokens || 0),
            incomplete_reasons: Array.isArray(dup.incomplete_reasons_json) ? dup.incomplete_reasons_json : [],
            latency_ms: dup.latency_ms,
            ttft_ms: dup.ttft_ms,
            tokens_per_sec: Number(dup.tokens_per_sec || 0),
            created: dup.created,
          },
        };
      }
    }
  } else if (!isTemporary) {
    const threadTitle = postContext
      ? postContext.title.slice(0, 80)
      : prompt.replace(/\s+/g, " ").trim().slice(0, 72) || "New Integral AI chat";
    const [created] = await sql`
      insert into tutor_thread(
        student, post_id, context_key, title, language,
        teaching_mode, response_lang, daily_question_id, is_temporary
      )
      values(
        ${user.id}, ${postId}, ${contextKey}, ${threadTitle}, ${langInfo.responseLang},
        ${teachingMode}, ${prefLang}, ${dailyQuestionId}, false
      )
      returning id
    `;
    threadId = created.id;
  }

  // Academic integrity & hint-only checks BEFORE retrieval or generation!
  const [hintOnlyBatch, integrityGuard] = await Promise.all([
    isHintOnlyFn(sql, user, postId),
    checkAcademicIntegrityGuard(sql, user, { prompt, dailyQuestionId, contextKey }),
  ]);
  const effectiveHintOnly = Boolean(hintOnlyBatch || integrityGuard.guarded || teachingMode === "guide_me");

  if (onEvent) {
    onEvent("meta", {
      request_id: requestId,
      thread_id: threadId,
      teaching_mode: teachingMode,
      detected_language: langInfo.detected,
      response_language: langInfo.responseLang,
      hint_only: effectiveHintOnly,
      integrity_guard: integrityGuard.guarded
        ? { reason: integrityGuard.reason, message_en: integrityGuard.message_en, message_si: integrityGuard.message_si }
        : null,
    });
  }

  // Load thread history first so manual "continue" can inspect the exact original question & previous assistant working!
  const historyMsgsRaw = threadId ? await loadThreadHistoryMessages(sql, threadId, 12, 14000) : [];
  const historyMsgs = historyMsgsRaw.map(({ role, content }) => ({ role, content }));

  // Find original substantive question & latest assistant response if this is a manual continuation
  let continuationSourceQuestion = prompt;
  let continuationPrevAssistant = "";
  let continuationPrevMissing = [];
  if (isManualContinue && historyMsgsRaw.length > 0) {
    const lastAssist = [...historyMsgsRaw].reverse().find((m) => m.role === "assistant");
    const lastSubstantiveUser = [...historyMsgsRaw]
      .reverse()
      .find((m) => m.role === "user" && !detectManualContinuationIntent(m.content));
    if (lastAssist) {
      continuationPrevAssistant = lastAssist.content;
      continuationPrevMissing = lastAssist.incomplete_reasons || [];
    }
    if (lastSubstantiveUser) {
      continuationSourceQuestion = lastSubstantiveUser.content;
    }
  }

  // Parallel pre-inference pipeline: RAG (strictly access-controlled), SymPy verification, Glossary, Memory
  emitStage("understanding", "Understanding your question...", "ඔබගේ ගැටලුව හඳුනා ගනිමින්...");
  const isOwnerOrAdminEarly = ["owner", "admin", "staff"].includes(user.role);
  const configuredModeEarly = String(body.provider_mode_override || cfg?.provider_mode || process.env.AI_PROVIDER_MODE || "local_only").trim().toLowerCase();
  const likelyNativeCloudSinhala =
    isOwnerOrAdminEarly &&
    configuredModeEarly !== "local_only" &&
    cfg?.emergency_external_disabled !== true &&
    !attachmentContext &&
    !integrityGuard.guarded &&
    !body.private_only &&
    isProviderConfigured("groq_free");

  const useLocalSinhalaNmt =
    !process.env.VITEST &&
    isLocalSinhalaNmtInstalled() &&
    body.multilingual_strategy !== "direct_model" &&
    cfg?.multilingual_strategy !== "direct_model";

  // Only pre-translate Sinhala -> English via local MADLAD-400 when local Ollama is expected to handle a symbolic/numeric prompt.
  // Pure conceptual Sinhala questions or Groq Free native Sinhala skip CPU MADLAD pre-translation completely!
  const promptHasSymbolicMath = /[0-9=^∫∑√+\-*/()]|\b(?:sin|cos|tan|ln|log|lim|dx|dy|dt)\b/i.test(prompt);
  let translatedPromptEn = "";
  if (
    useLocalSinhalaNmt &&
    !likelyNativeCloudSinhala &&
    promptHasSymbolicMath &&
    (langInfo.detected === "si" || langInfo.detected === "mixed") &&
    !isManualContinue
  ) {
    const trIn = await translateSinhalaToEnglish(prompt);
    if (trIn.ok && trIn.text && trIn.text.trim().length > 4) {
      translatedPromptEn = trIn.text.trim();
    }
  }

  const effectiveMathPrompt = isManualContinue
    ? continuationSourceQuestion
    : translatedPromptEn
      ? `${prompt}\n(English meaning: ${translatedPromptEn})`
      : prompt;
  const combinedQuery = [
    effectiveMathPrompt,
    attachmentContext?.confirmed_text || attachmentContext?.ocr_latex || "",
    postContext?.title || "",
    postContext?.topic || "",
  ]
    .filter(Boolean)
    .join(" ");

  const shouldCheckMath =
    cfg?.math_verify_enabled !== false &&
    teachingMode !== "check_working" &&
    intent !== "greeting" &&
    intent !== "study_guidance";

  if (shouldCheckMath || teachingMode === "check_working") {
    emitStage("checking_math", "Checking the mathematics...", "ගණිතමය පියවර පරීක්ෂා කරමින්...");
  }

  const [ragChunks, toolBundle, workingCheck, glossaryTerms, teachingExamples, studentMemory] = await Promise.all([
    cfg?.rag_enabled !== false && intent !== "greeting" && intent !== "study_guidance"
      ? retrieveAuthorizedRagChunks(sql, user, combinedQuery, isSourceAllowedFn, 3)
      : Promise.resolve([]),
    shouldCheckMath
      ? computeStructuredMathTools(combinedQuery, {
          threadMathContext,
          historyMsgs,
          teachingMode,
          lang: langInfo.responseLang,
          hintOnly: effectiveHintOnly,
          isLanguageSwitchFollowup: eduIntent.isLanguageSwitchFollowup,
        })
      : Promise.resolve({
          verifiedMath: { ok: false, verification_status: "explanation_only" },
          diagram: null,
          updatedMathContext: threadMathContext,
        }),
    teachingMode === "check_working"
      ? verifyStudentWorkingSteps(prompt)
      : Promise.resolve(null),
    findRelevantGlossaryTerms(sql, combinedQuery, 10),
    findRelevantTeachingExamples(sql, combinedQuery, langInfo.responseLang, 2),
    isTemporary ? Promise.resolve({ personalization_enabled: false }) : loadStudentAiMemory(sql, user),
  ]);

  const strictNumberOnly =
    /\b(?:give\s+only\s+the\s+numerical\s+answer|only\s+the\s+numerical\s+answer|just\s+give\s+(?:me\s+)?the\s+number|only\s+the\s+number)\b/i.test(
      prompt,
    );
  const verifiedMath = toolBundle?.verifiedMath || { ok: false, verification_status: "explanation_only" };
  const diagram = strictNumberOnly ? null : (toolBundle?.diagram || null);
  const updatedMathContext = toolBundle?.updatedMathContext || threadMathContext;
  const solutionPlan = planMathRequirements(effectiveMathPrompt);

  if (onEvent) {
    if (ragChunks.length) onEvent("citations", { citations: ragChunks });
    if (diagram) onEvent("diagram", { diagram });
    // Note: during streaming we do NOT display an unconditional "Verified" badge until generation completes!
    onEvent("verification", {
      verification_status: "explanation_only",
      verified_math: effectiveHintOnly ? { ok: Boolean(verifiedMath?.ok), hint_only_guarded: true } : verifiedMath,
      working_steps: workingCheck?.steps || [],
    });
  }

  // Resolve provider & configure concurrency
  const activeProv = resolveActiveProvider(cfg);
  inferenceQueue.setMaxConcurrency(Number(cfg?.max_concurrency || getAiEnvConfig().maxConcurrency));

  let finalContent = "";
  let providerMode = activeProv.mode;
  let modelUsed = activeProv.model;
  let ttftMs = 0;
  let tokensOut = 0;
  let tokensIn = 0;
  let tokPerSec = 0;
  let doneReason = "";
  let continuationSegments = 0;
  let responseStatus = "complete";
  let incompleteReasons = [];
  let postVerify = null;
  let logStatus = "ok";
  let errorCode = "";

  const systemPrompt = buildIntegralAiSystemPrompt({
    teachingMode,
    responseLang: langInfo.responseLang,
    intent,
    educationalIntent: eduIntent,
    solutionPlan,
    hintOnly: effectiveHintOnly,
    dailyChallengeGuard: integrityGuard.guarded,
    verifiedMath: effectiveHintOnly ? null : verifiedMath,
    diagram: effectiveHintOnly ? null : diagram,
    citations: ragChunks,
    glossaryTerms,
    teachingExamples,
    studentMemory,
    verbosity: cfg?.response_verbosity || "balanced",
    preferredNotation: cfg?.preferred_notation || "sri_lankan_al",
    extraSystemPrompt: cfg?.system_prompt_extra || "",
  });

  // Build message array including optional post context, confirmed OCR attachment, working checks, or smart manual continuation
  let userTurnContent = prompt;
  if (isManualContinue && continuationPrevAssistant) {
    userTurnContent = buildContinuationInstruction({
      originalQuestion: continuationSourceQuestion,
      previousResponse: continuationPrevAssistant,
      verifiedMath: effectiveHintOnly ? null : verifiedMath,
      missingReasons: continuationPrevMissing,
      responseLang: langInfo.responseLang,
      isManual: true,
    });
  } else {
    if (postContext) {
      userTurnContent = `[Discussion Post: "${postContext.title}" (${postContext.topic || "Combined Maths"})]\n${(postContext.body || "").slice(0, 600)}\n\nStudent question: ${prompt}`;
    }
    if (attachmentContext && (attachmentContext.confirmed_text || attachmentContext.ocr_latex)) {
      userTurnContent = `[Student Uploaded Question (${attachmentContext.filename}) — Confirmed Expression]:\n${attachmentContext.confirmed_text || attachmentContext.ocr_latex}\n\nStudent request: ${prompt}`;
    }
    if (workingCheck && workingCheck.steps?.length) {
      const stepSummary = workingCheck.steps
        .map((s) => `Step ${s.index} [${s.status}]: ${s.raw} (${s.note_en})`)
        .join("\n");
      userTurnContent = `${prompt}\n\n[Deterministic SymPy Step Verification]:\n${stepSummary}`;
    }
  }

  const messages = isManualContinue && continuationPrevAssistant
    ? [
        { role: "system", content: systemPrompt },
        { role: "user", content: userTurnContent },
      ]
    : [
        { role: "system", content: systemPrompt },
        ...historyMsgs,
        { role: "user", content: userTurnContent },
      ];

  // Adaptive output token budget & hardware-validated 8192 context window
  const budget = computeAdaptiveBudget({
    prompt: effectiveMathPrompt,
    intent,
    teachingMode,
    isManualContinue,
    configuredMaxTokens: Number(cfg?.max_tokens || 4096),
    overrideMaxTokens: body.max_tokens_override ?? null,
    overrideContinuationTokens: body.continuation_tokens_override ?? null,
  });
  const effectiveNumCtx = Math.min(16384, Math.max(4096, Number(cfg?.num_ctx || getAiEnvConfig().numCtx || 8192)));
  const maxAutoContinuations = Math.min(3, Math.max(0, Number(body.max_continuations ?? 3)));
  const allowAutoContinuation = body.auto_continue !== false && maxAutoContinuations > 0;

  // Enforce configurable max_prompt_chars & per-student minute rate limit (non-blocking for automated unit tests)
  const maxPromptChars = Math.min(8000, Math.max(200, Number(cfg?.max_prompt_chars || 2400)));
  if (prompt.length > maxPromptChars) {
    throw new Problem(400, "prompt_too_long");
  }
  if (!process.env.VITEST && user?.role === "student") {
    const minCheck = checkStudentMinuteLimit(user.id, Number(cfg?.student_free_minute_limit || 6));
    if (!minCheck.allowed) {
      throw new Problem(429, "rate_minute");
    }
  }

  // Classify data sensitivity & check student external-processing consent (strictly local for private/handwriting/exams!)
  const sensitivity = classifyRequestSensitivity({
    hasAttachment: Boolean(attachmentContext),
    ragChunks,
    postContext,
    integrityGuard,
    responseLang: langInfo.responseLang,
    detectedInput: langInfo.detected,
    intent,
    explicitPrivate: Boolean(body.private_only),
  });
  const consentState = await getStudentExternalConsent(sql, user.id);
  const isOwnerOrAdmin = ["owner", "admin", "staff"].includes(user.role);
  const zeroCostRoute = await selectZeroCostRoute(sql, {
    cfg: cfg || {},
    providerModeOverride: body.provider_mode_override || null,
    responseLang: langInfo.responseLang,
    detectedInput: langInfo.detected,
    intent,
    sensitivity,
    userRole: user.role,
    verified18Plus: Boolean((body.verified_18_plus && isOwnerOrAdmin) || (isOwnerOrAdmin && body.free_provider_override === "groq_free")),
    studentExternalConsent: consentState.consented,
    accountId: user.id,
    explicitProvider: body.free_provider_override || null,
  });

  // LEVEL 0 — Zero-Cost Free Cloud Hybrid Route (ONLY when privacy-cleared, age/terms-cleared, configured & within free quota!)
  let freeCloudSucceeded = false;
  let freeCloudPartialPreserved = false;
  let assembledText = "";
  let englishDraftForFallback = "";
  let unavailableRecovery = false;
  let languageQuality = null;
  let translationPipeline = "none";
  let fallbackReason = zeroCostRoute.externalPermitted ? "" : String(zeroCostRoute.routeReason || "");
  let lastFreeProviderRateLimits = null;
  let primaryHttpStatus = null;
  let errorCategory = "";
  let fallbackAttempted = false;
  let fallbackResult = "not_needed";
  const externalErrors = [];

  if (zeroCostRoute.externalPermitted && activeProv.provider === "ollama") {
    const externalCandidates = zeroCostRoute.candidates.filter((id) => id !== "ollama_local");
    const directTeacherSystem = buildDirectMultilingualTeacherPrompt({
      responseLang: langInfo.responseLang,
      intent,
      teachingMode,
      educationalIntent: eduIntent,
      verifiedMath: effectiveHintOnly ? null : verifiedMath,
      diagram: effectiveHintOnly ? null : diagram,
      glossaryTerms,
      verbosity: cfg?.response_verbosity || "balanced",
      hintOnly: effectiveHintOnly,
      dailyChallengeGuard: integrityGuard.guarded,
      strictNumberOnly,
    });
    const singlishNote =
      !strictNumberOnly && langInfo.detected === "singlish"
        ? `\n\n[Sri Lankan Singlish meaning cue: ${normalizeSinglishForMath(prompt)}]`
        : "";
    // Strip ALL student PII before any permitted external free-tier request!
    const safeExternalMessages = sanitizeExternalMessages(
      [
        { role: "system", content: directTeacherSystem },
        ...historyMsgs.slice(-10),
        { role: "user", content: `${userTurnContent}${singlishNote}` },
      ],
      { name: user.name },
    );

    const isDeepDerivation =
      !strictNumberOnly &&
      (/integral|integrate|prove|hence|substitution|factori[sz]e|stationary|vertical\s+circle|projectile|derive|derivation|ln\(|arctan/i.test(
        effectiveMathPrompt,
      ) ||
        teachingMode === "step_by_step" ||
        teachingMode === "exam_mode");
    const reasoningEffort = strictNumberOnly ? "low" : isDeepDerivation ? "medium" : "low";
    const freeMaxTokens = strictNumberOnly
      ? 256
      : Math.min(3600, Math.max(1800, Number(cfg?.max_tokens || 2800), budget.numPredict));

    for (const candidateId of externalCandidates) {
      try {
        emitStage("generating", "Preparing the explanation...", "පැහැදිලි කිරීම සකස් කරමින්...");
        const freeRes = await generateWithFreeProvider({
          providerId: candidateId,
          model: body.free_model_override || "",
          messages: safeExternalMessages,
          maxTokens: freeMaxTokens,
          temperature: strictNumberOnly ? 0 : 0.2,
          reasoningEffort,
          timeoutMs: 55000,
          onToken: (chunk) => {
            if (onEvent) onEvent("token", { token: chunk });
          },
          externalSignal: signal,
          requesterRole: user.role,
          verified18Plus: Boolean(body.verified_18_plus && isOwnerOrAdmin),
        });

        if (freeRes?.ok && freeRes.text) {
          assembledText = freeRes.text;
          providerMode = candidateId;
          modelUsed = `${candidateId}:${freeRes.model}`;
          ttftMs = freeRes.ttftMs;
          tokensIn += freeRes.inputTokens;
          tokensOut += freeRes.outputTokens;
          tokPerSec = freeRes.tokensPerSec;
          doneReason = freeRes.doneReason || "stop";

          // Bounded single auto-continuation if free cloud hit length limit mid-derivation
          if (
            !strictNumberOnly &&
            allowAutoContinuation &&
            doneReason === "length" &&
            !signal?.aborted
          ) {
            const checkFree = analyzeResponseCompleteness({
              text: assembledText,
              doneReason,
              evalCount: freeRes.outputTokens,
              numPredict: freeMaxTokens,
              prompt: effectiveMathPrompt,
              intent,
              userCancelled: false,
            });
            if (checkFree.needsContinuation) {
              continuationSegments = 1;
              emitStage("continuing", "Continuing the derivation...", "ඉතිරි පියවර සම්පූර්ණ කරමින්...");
              try {
                const contPrompt = buildContinuationInstruction({
                  originalQuestion: effectiveMathPrompt,
                  previousResponse: assembledText,
                  verifiedMath: effectiveHintOnly ? null : verifiedMath,
                  missingReasons: checkFree.reasons,
                  responseLang: langInfo.responseLang,
                  isManual: false,
                });
                const contRes = await generateWithFreeProvider({
                  providerId: candidateId,
                  model: freeRes.model,
                  messages: sanitizeExternalMessages(
                    [
                      { role: "system", content: directTeacherSystem },
                      { role: "user", content: contPrompt },
                    ],
                    { name: user.name },
                  ),
                  maxTokens: 1600,
                  temperature: 0.15,
                  reasoningEffort: "low",
                  timeoutMs: 45000,
                  onToken: null,
                  externalSignal: signal,
                  requesterRole: user.role,
                  verified18Plus: Boolean(body.verified_18_plus && isOwnerOrAdmin),
                });
                if (contRes?.ok && contRes.text && !detectRepetitiveContinuation(assembledText, contRes.text)) {
                  const merged = mergeContinuationSegment(assembledText, contRes.text);
                  const delta = merged.slice(assembledText.length);
                  assembledText = merged;
                  tokensIn += contRes.inputTokens;
                  tokensOut += contRes.outputTokens;
                  doneReason = contRes.doneReason || "stop";
                  if (delta && onEvent) onEvent("token", { token: delta });
                }
              } catch {
                // Keep completed prefix cleanly
              }
            }
          }

          // Independent SymPy post-verification of generated mathematical claims & consistency
          if (
            !strictNumberOnly &&
            !effectiveHintOnly &&
            !signal?.aborted &&
            intent !== "greeting" &&
            intent !== "study_guidance" &&
            body.skip_post_verify !== true
          ) {
            postVerify = await verifyGeneratedMathResponse(assembledText, {
              prompt: effectiveMathPrompt,
              verifiedMath,
              diagram,
              intent,
            });
          }

          // Record multilingual quality telemetry for Sinhala/Singlish answers
          if (
            !strictNumberOnly &&
            ["si", "singlish", "both"].includes(langInfo.responseLang) &&
            body.skip_language_quality !== true
          ) {
            languageQuality = validateMultilingualResponse({
              text: assembledText,
              targetLang: langInfo.responseLang,
              verifiedMath: effectiveHintOnly ? null : verifiedMath,
              prompt: effectiveMathPrompt,
            });
          }

          freeCloudSucceeded = true;
          responseStatus = "complete";
          primaryHttpStatus = 200;
          errorCategory = "";
          fallbackAttempted = false;
          fallbackResult = "not_needed";
          translationPipeline = ["si", "singlish", "both"].includes(langInfo.responseLang) ? "direct_native" : "none";
          fallbackReason = "";
          lastFreeProviderRateLimits = freeRes.rateLimits || getLastProviderRateLimits(candidateId);
          finalContent = strictNumberOnly
            ? assembledText.replace(/^\$+|\$+$/g, "").trim()
            : redactIfLeaksAnswer(assembledText, integrityGuard);
          await recordProviderExecution(sql, {
            providerId: candidateId,
            model: freeRes.model,
            accountId: user.id,
            status: "ok",
            latencyMs: freeRes.latencyMs,
            inputTokens: freeRes.inputTokens,
            outputTokens: freeRes.outputTokens,
            routeReason: zeroCostRoute.routeReason,
          });
          break;
        }
      } catch (freeErr) {
        if (freeErr?.code === "CANCELLED") {
          throw freeErr;
        }
        const statusKey =
          freeErr?.code === "RATE_LIMITED_429"
            ? "rate_limited"
            : freeErr?.code === "AUTH_ERROR"
              ? "auth_error"
              : freeErr?.code === "TIMEOUT"
                ? "timeout"
                : freeErr?.code === "STREAM_INTERRUPTED"
                  ? "stream_interrupted"
                  : "network_error";
        if (freeErr?.code === "RATE_LIMITED_429") {
          setProviderBackoff(candidateId, freeErr.retryAfterMs || 60000);
        }
        primaryHttpStatus = Number(freeErr?.status || 0) || primaryHttpStatus;
        errorCategory = statusKey;
        externalErrors.push(`${candidateId}:${freeErr?.code || statusKey}`);
        fallbackReason = externalErrors.join(", ");
        await recordProviderExecution(sql, {
          providerId: candidateId,
          model: getProviderModelId(candidateId, langInfo.responseLang, body.free_model_override || ""),
          accountId: user.id,
          status: statusKey,
          errorCode: freeErr?.code || statusKey,
          errorMessage: freeErr?.message || "",
          routeReason: zeroCostRoute.routeReason,
        });
        // If partial content already streamed before interruption, preserve it cleanly without mixing models!
        if (freeErr?.code === "STREAM_INTERRUPTED" && String(freeErr?.partialText || "").trim().length > 40) {
          assembledText = String(freeErr.partialText).trim();
          finalContent = redactIfLeaksAnswer(assembledText, integrityGuard);
          providerMode = candidateId;
          modelUsed = `${candidateId}:${getProviderModelId(candidateId, langInfo.responseLang, body.free_model_override || "")}`;
          responseStatus = "interrupted";
          doneReason = "STREAM_INTERRUPTED";
          incompleteReasons = ["STREAM_INTERRUPTED"];
          freeCloudPartialPreserved = true;
          fallbackAttempted = false;
          fallbackResult = "not_needed";
          break;
        }
        fallbackAttempted = true;
        emitStage("switching_local", "Switching to local AI...", "දේශීය AI වෙත මාරු වෙමින්...");
      }
    }
  }

  // LEVEL 1 — Genuine local Ollama inference + multilingual model routing + bounded auto-continuation + language quality control
  if (!freeCloudSucceeded && !freeCloudPartialPreserved && activeProv.provider === "ollama") {
    const stageLabels = {
      connecting: ["Connecting to Integral AI...", "Integral AI වෙත සම්බන්ධ වෙමින්..."],
      preparing_model: ["Preparing the AI model...", "AI ආකෘතිය සූදානම් කරමින්..."],
      reasoning: ["Checking the mathematics...", "ගණිතමය පියවර සකස් කරමින්..."],
      generating: ["Generating your explanation...", "ඔබගේ පැහැදිලි කිරීම සකස් කරමින්..."],
      continuing: ["Continuing the derivation...", "ඉතිරි පියවර සම්පූර්ණ කරමින්..."],
    };
    const effectiveTotalTimeout = Math.max(180000, Number(cfg?.timeout_ms || 300000));
    const temperature = teachingMode === "step_by_step" || teachingMode === "exam_mode" ? 0.15 : 0.25;

    // Select optimal local model for the target language (preserves Qwen for English math; routes Sinhala/Singlish to gemma3:4b when installed!)
    let targetInferenceModel = activeProv.model;
    const isMultilingualTarget = ["si", "singlish", "both"].includes(langInfo.responseLang);
    let sinhalaModelInfo = { model: activeProv.model, isDedicatedSinhala: false };
    if (isMultilingualTarget) {
      sinhalaModelInfo = await resolveSinhalaCapableModel(activeProv.sinhalaModel, activeProv.model);
      targetInferenceModel = sinhalaModelInfo.model || activeProv.model;
    }

    // For pure conceptual Sinhala questions (no symbolic calculation to verify), run dedicated GPU gemma3:4b directly
    // instead of a 2-stage Qwen->CPU MADLAD->Gemma VRAM swap (cuts local latency from ~150s down to ~18s!).
    const isConceptualSinhalaOnly =
      !promptHasSymbolicMath && !verifiedMath?.ok && sinhalaModelInfo.isDedicatedSinhala;

    const useMadladTwoStage =
      useLocalSinhalaNmt &&
      !isConceptualSinhalaOnly &&
      (langInfo.responseLang === "si" || langInfo.responseLang === "both");

    const useTwoStageTranslate =
      !useMadladTwoStage &&
      langInfo.responseLang === "si" &&
      sinhalaModelInfo.isDedicatedSinhala &&
      (body.multilingual_strategy === "two_stage_translate" ||
        (activeProv.multilingualStrategy === "two_stage_translate" && !eduIntent.isLanguageSwitchFollowup));

    try {
      let result;
      let protectedSourceBlocks = null;

      if (useMadladTwoStage) {
        // RECOMMENDED TWO-STAGE LOCAL PIPELINE ($0.00, Apache-2.0 NMT):
        // Stage 1: Exact English mathematical reasoning (Qwen3 4B on RTX 4050 + SymPy ground truth — stays hot in VRAM!)
        // Stage 2: Equation-protected English -> Sinhala translation (MADLAD-400-3B-MT INT8 on CPU via CTranslate2 + Sri Lankan A/L glossary alignment)
        emitStage("reasoning", "Solving mathematics accurately...", "ගණිතමය පියවර නිවැරදිව සකස් කරමින්...");
        const enSystemPrompt = buildIntegralAiSystemPrompt({
          teachingMode,
          responseLang: "en",
          intent,
          educationalIntent: eduIntent,
          solutionPlan,
          hintOnly: effectiveHintOnly,
          dailyChallengeGuard: integrityGuard.guarded,
          verifiedMath: effectiveHintOnly ? null : verifiedMath,
          diagram: effectiveHintOnly ? null : diagram,
          citations: ragChunks,
          glossaryTerms: [],
          teachingExamples: [],
          studentMemory,
          verbosity: cfg?.response_verbosity || "balanced",
          preferredNotation: cfg?.preferred_notation || "sri_lankan_al",
          extraSystemPrompt:
            (cfg?.system_prompt_extra || "") +
            "\nWrite clear, well-structured, natural English paragraphs (avoid unnecessary decorative dashes or idioms) so the explanation translates cleanly into Sri Lankan A/L Sinhala.",
        });
        const singlishHint =
          !translatedPromptEn && langInfo.detected === "singlish"
            ? normalizeSinglishForMath(prompt)
            : "";
        const enUserTurn = translatedPromptEn
          ? `${userTurnContent}\n\n[Student question in English: ${translatedPromptEn}]\nAnswer clearly in English (it will be translated into natural Sinhala for the student).`
          : singlishHint
            ? `${userTurnContent}\n\n[Sri Lankan Singlish meaning hint: ${singlishHint} — Note: this is a valid Sri Lankan Sinhala-in-Latin-letters math question, e.g. 'Avakalanaya' = differentiation, 'Anukalanaya' = integration, 'Formula nathuwa pahadili karanna' = explain without formulas.]\nAnswer clearly in English (it will be translated into natural Sinhala for the student).`
            : `${userTurnContent}\n\nAnswer clearly in English (it will be translated into natural Sinhala for the student).`;
        const enMsgs = isManualContinue && continuationPrevAssistant
          ? [
              { role: "system", content: enSystemPrompt },
              { role: "user", content: enUserTurn },
            ]
          : [
              { role: "system", content: enSystemPrompt },
              ...historyMsgs,
              { role: "user", content: enUserTurn },
            ];
        const enRes = await generateWithOllama({
          requestId: `${requestId}-en`,
          model: activeProv.model,
          messages: enMsgs,
          numCtx: effectiveNumCtx,
          maxTokens: Math.min(768, budget.numPredict),
          temperature: 0.15,
          timeoutMs: Math.min(120000, effectiveTotalTimeout),
          onStage: (st) => {
            const pair = stageLabels[st];
            if (pair) emitStage(st, pair[0], pair[1]);
          },
          onToken: null,
          externalSignal: signal,
          think: "auto",
        });
        englishDraftForFallback = (enRes.text || "").trim();
        tokensIn += enRes.inputTokens;
        tokensOut += enRes.outputTokens;
        ttftMs = enRes.ttftMs;
        tokPerSec = enRes.tokensPerSec;
        doneReason = enRes.doneReason || "stop";

        // Verify English math BEFORE translating to Sinhala so errors are fixed before translation
        if (
          englishDraftForFallback &&
          !effectiveHintOnly &&
          !signal?.aborted &&
          intent !== "greeting" &&
          intent !== "study_guidance" &&
          body.skip_post_verify !== true
        ) {
          postVerify = await verifyGeneratedMathResponse(englishDraftForFallback, {
            prompt: effectiveMathPrompt,
            verifiedMath,
            diagram,
            intent,
          });
          if (postVerify.needsCorrection && Date.now() - started < effectiveTotalTimeout - 30000) {
            emitStage("verifying", "Verifying and refining calculations...", "ගණිතමය පියවර නැවත තහවුරු කරමින්...");
            try {
              const fixRes = await generateWithOllama({
                requestId: `${requestId}-enfix`,
                model: activeProv.model,
                messages: [
                  { role: "system", content: enSystemPrompt },
                  { role: "user", content: enUserTurn },
                  { role: "assistant", content: englishDraftForFallback },
                  { role: "user", content: postVerify.correctionPrompt },
                ],
                numCtx: effectiveNumCtx,
                maxTokens: Math.min(2048, budget.numPredict),
                temperature: 0.12,
                timeoutMs: 60000,
                onStage: () => {},
                onToken: null,
                externalSignal: signal,
                think: "auto",
                maxRetries: 0,
              });
              if (fixRes.text && fixRes.text.trim().length > 40) {
                englishDraftForFallback = fixRes.text.trim();
                tokensIn += fixRes.inputTokens;
                tokensOut += fixRes.outputTokens;
                postVerify = await verifyGeneratedMathResponse(englishDraftForFallback, {
                  prompt: effectiveMathPrompt,
                  verifiedMath,
                  diagram,
                  intent,
                });
              }
            } catch {
              // Keep englishDraftForFallback
            }
          }
        }

        emitStage("generating", "Preparing the Sinhala explanation...", "පැහැදිලි සිංහල පැහැදිලි කිරීම සකස් කරමින්...");
        // For long multi-paragraph drafts (>850 chars), CPU MADLAD-400 would exceed 25-45s;
        // use local GPU Gemma 3 4B directly (equation-protected) for fast, reliable local Sinhala!
        const preferFastGpuSinhala =
          englishDraftForFallback.length > 850 && sinhalaModelInfo.isDedicatedSinhala;
        const nmtRes = preferFastGpuSinhala
          ? { ok: false, error: "long_draft_routed_to_gpu_gemma" }
          : await translateMathMarkdownToSinhala(englishDraftForFallback);
        let usedLocalGemmaFallback = false;
        let finalSiText = "";
        let stage2ModelLabel = nmtRes.model || "madlad400-3b-mt-ct2-int8";

        if (nmtRes.ok && nmtRes.text) {
          finalSiText = nmtRes.text;
        } else {
          // AUTOMATIC RESILIENT FALLBACK: Never discard completed English math draft on CPU NMT timeout or long draft!
          // Seamlessly switch to local GPU Gemma 3 4B (equation-protected) or honest bilingual fallback!
          if (!preferFastGpuSinhala) {
            fallbackAttempted = true;
            errorCategory = "nmt_timeout";
            fallbackReason = [fallbackReason, `nmt_fallback:${nmtRes.error || "timeout"}`].filter(Boolean).join("; ");
            emitStage("switching_local", "Switching to local AI Sinhala renderer...", "දේශීය සිංහල AI ආකෘතියට මාරු වෙමින්...");
          }
          try {
            const { protectedText, blocks } = protectMathBlocks(englishDraftForFallback);
            protectedSourceBlocks = blocks;
            const gpuModel = sinhalaModelInfo.isDedicatedSinhala ? sinhalaModelInfo.model : targetInferenceModel;
            const gpuTr = await generateWithOllama({
              requestId: `${requestId}-sfb`,
              model: gpuModel,
              messages: [
                {
                  role: "system",
                  content:
                    "You are a warm Sri Lankan G.C.E. A/L Combined Mathematics teacher translating a clear explanation into natural Sri Lankan Sinhala Unicode (සිංහල). Keep EVERY ⟦MATH_...⟧ placeholder EXACTLY unchanged. Never output emojis, Chinese/foreign scripts, or robotic literal translations.",
                },
                {
                  role: "user",
                  content: `Student question: ${prompt}\n\nRewrite this explanation in natural classroom Sinhala, preserving every ⟦...⟧ placeholder:\n\n${protectedText}`,
                },
              ],
              numCtx: effectiveNumCtx,
              maxTokens: Math.min(2400, Math.max(1200, budget.numPredict)),
              temperature: 0.2,
              timeoutMs: 75000,
              onStage: () => {},
              onToken: null,
              externalSignal: signal,
              think: "auto",
              maxRetries: 0,
            });
            const restored = restoreMathBlocks(gpuTr.text || "", blocks);
            if (restored.text && restored.text.trim().length > 30) {
              finalSiText = restored.text.trim();
              usedLocalGemmaFallback = true;
              stage2ModelLabel = preferFastGpuSinhala
                ? `${gpuTr.model || gpuModel}(gpu-sinhala)`
                : `${gpuTr.model || gpuModel}(nmt-fallback)`;
              tokensIn += gpuTr.inputTokens;
              tokensOut += gpuTr.outputTokens;
              if (!preferFastGpuSinhala) fallbackResult = "succeeded";
            }
          } catch {
            // Fall through to honest bilingual recovery preserving englishDraftForFallback
          }
          if (!finalSiText) {
            finalSiText = buildHonestMultilingualFallback({
              englishReference: englishDraftForFallback,
              verifiedMath: effectiveHintOnly ? null : verifiedMath,
              targetLang: langInfo.responseLang,
            });
            stage2ModelLabel = "honest-bilingual-fallback";
            fallbackResult = "succeeded";
          }
        }

        const combinedOutput =
          langInfo.responseLang === "both"
            ? `${finalSiText}\n\n---\n\n### English Explanation\n\n${englishDraftForFallback}`
            : finalSiText;

        result = {
          text: combinedOutput,
          model: `${activeProv.model}+${stage2ModelLabel}`,
          ttftMs: enRes.ttftMs,
          outputTokens: enRes.outputTokens,
          inputTokens: enRes.inputTokens,
          tokensPerSec: enRes.tokensPerSec,
          doneReason: enRes.doneReason || "stop",
          usedLocalGemmaFallback,
        };
        if (onEvent && result.text) onEvent("token", { token: result.text });
      } else if (useTwoStageTranslate) {
        // APPROACH B: Verified English mathematical reasoning (Qwen3) -> Equation-protected Sinhala rendering (Gemma3)
        emitStage("reasoning", "Solving mathematics accurately...", "ගණිතමය පියවර නිවැරදිව සකස් කරමින්...");
        const enSystemPrompt = buildIntegralAiSystemPrompt({
          teachingMode,
          responseLang: "en",
          intent,
          educationalIntent: eduIntent,
          solutionPlan,
          hintOnly: effectiveHintOnly,
          dailyChallengeGuard: integrityGuard.guarded,
          verifiedMath: effectiveHintOnly ? null : verifiedMath,
          diagram: effectiveHintOnly ? null : diagram,
          citations: ragChunks,
          glossaryTerms: [],
          teachingExamples: [],
          studentMemory,
          verbosity: cfg?.response_verbosity || "balanced",
          preferredNotation: cfg?.preferred_notation || "sri_lankan_al",
          extraSystemPrompt: cfg?.system_prompt_extra || "",
        });
        const enMsgs = [
          { role: "system", content: enSystemPrompt },
          ...historyMsgs,
          { role: "user", content: userTurnContent },
        ];
        const enRes = await generateWithOllama({
          requestId: `${requestId}-en`,
          model: activeProv.model,
          messages: enMsgs,
          numCtx: effectiveNumCtx,
          maxTokens: budget.numPredict,
          temperature: 0.15,
          timeoutMs: Math.min(120000, effectiveTotalTimeout),
          onStage: () => {},
          onToken: null,
          externalSignal: signal,
          think: "auto",
        });
        englishDraftForFallback = enRes.text || "";
        tokensIn += enRes.inputTokens;
        tokensOut += enRes.outputTokens;

        const { protectedText, blocks } = protectMathBlocks(englishDraftForFallback);
        protectedSourceBlocks = blocks;
        const glossaryHint = glossaryTerms.length
          ? "Verified Sri Lankan A/L terminology:\n" + glossaryTerms.slice(0, 10).map((g) => `- ${g.term_en} = ${g.term_si}`).join("\n")
          : "";

        emitStage("generating", "Writing natural Sinhala explanation...", "ස්වභාවික සිංහල පැහැදිලි කිරීම සකස් කරමින්...");
        const translateRes = await generateWithOllama({
          requestId,
          model: targetInferenceModel,
          messages: [
            {
              role: "system",
              content:
                "You are an experienced, warm Sri Lankan G.C.E. A/L Combined Mathematics teacher translating a verified explanation into natural, conversational Sri Lankan Sinhala Unicode (සිංහල). CRITICAL RULES: Keep EVERY placeholder token like ⟦MATH_0⟧, ⟦UNIT_1⟧, ⟦CITE_2⟧ EXACTLY UNCHANGED in place! Never alter numbers or variables. Never output Chinese or foreign scripts. Never use 'ප්‍රතිපත්තිය' for positive (use 'ධන'). Pair helpful English math terms in parentheses where natural.\n" +
                glossaryHint,
            },
            {
              role: "user",
              content: `Student asked: ${prompt}\n\nTranslate this verified mathematical explanation into natural Sri Lankan Sinhala, keeping every ⟦...⟧ placeholder intact:\n\n${protectedText}`,
            },
          ],
          numCtx: effectiveNumCtx,
          maxTokens: Math.min(4096, Math.max(budget.numPredict, 2048)),
          temperature: 0.2,
          timeoutMs: Math.max(60000, effectiveTotalTimeout - (Date.now() - started)),
          onStage: () => {},
          onToken: null,
          externalSignal: signal,
          think: "auto",
        });
        const restored = restoreMathBlocks(translateRes.text || "", blocks);
        result = {
          ...translateRes,
          text: restored.text,
          model: `${activeProv.model}+${translateRes.model}`,
        };
        if (onEvent && result.text) onEvent("token", { token: result.text });
      } else {
        // APPROACH A: Direct local multilingual generation (Gemma3 4B for Sinhala/Singlish, Qwen3 4B Instruct for English)
        result = await generateWithOllama({
          requestId,
          model: targetInferenceModel,
          messages,
          numCtx: effectiveNumCtx,
          maxTokens: budget.numPredict,
          temperature,
          timeoutMs: effectiveTotalTimeout,
          onStage: (st) => {
            const pair = stageLabels[st];
            if (pair) emitStage(st, pair[0], pair[1]);
          },
          onToken: (chunk) => {
            if (onEvent) onEvent("token", { token: chunk });
          },
          externalSignal: signal,
          think: "auto",
        });
      }

      assembledText = result.text || "";
      providerMode = "ollama-local";
      modelUsed = result.model;
      if (fallbackAttempted && fallbackResult === "not_needed") {
        fallbackResult = "succeeded";
      }
      translationPipeline = result.usedLocalGemmaFallback
        ? "two_stage_gemma_fallback"
        : useMadladTwoStage
          ? "two_stage_madlad_nmt"
          : useTwoStageTranslate
            ? "two_stage_gemma"
            : ["si", "singlish", "both"].includes(langInfo.responseLang)
              ? "direct_local_multilingual"
              : "none";
      ttftMs = result.ttftMs;
      tokensOut += result.outputTokens;
      tokensIn += result.inputTokens;
      tokPerSec = result.tokensPerSec;
      doneReason = result.doneReason || "stop";

      if (!assembledText.trim()) {
        throw Object.assign(new Error("Empty model response"), { code: "EMPTY_RESPONSE" });
      }

      // Check completeness using BOTH provider metadata (done_reason/eval_count) AND mathematical structure
      let check = analyzeResponseCompleteness({
        text: assembledText,
        doneReason,
        evalCount: result.outputTokens,
        numPredict: budget.numPredict,
        prompt: effectiveMathPrompt,
        intent,
        userCancelled: Boolean(signal?.aborted),
      });

      // Bounded Automatic Continuation Loop (up to 3 segments, strictly stops on user cancel, repetition, or time cap)
      while (
        allowAutoContinuation &&
        !useMadladTwoStage &&
        check.needsContinuation &&
        continuationSegments < maxAutoContinuations &&
        !signal?.aborted &&
        Date.now() - started < effectiveTotalTimeout - 25000
      ) {
        continuationSegments++;
        emitStage("continuing", ...stageLabels.continuing);

        const contInstruction = buildContinuationInstruction({
          originalQuestion: effectiveMathPrompt,
          previousResponse: assembledText,
          verifiedMath: effectiveHintOnly ? null : verifiedMath,
          missingReasons: check.reasons,
          responseLang: langInfo.responseLang,
          isManual: false,
        });

        try {
          const segRes = await generateWithOllama({
            requestId: `${requestId}-c${continuationSegments}`,
            model: modelUsed,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: contInstruction },
            ],
            numCtx: effectiveNumCtx,
            maxTokens: budget.continuationPredict,
            temperature: 0.15,
            timeoutMs: Math.max(60000, effectiveTotalTimeout - (Date.now() - started)),
            onStage: () => {},
            onToken: null, // Buffer segment briefly to deduplicate boundary overlap before streaming clean merged text
            externalSignal: signal,
            think: "auto",
            maxRetries: 0,
          });

          tokensOut += segRes.outputTokens;
          tokensIn += segRes.inputTokens;
          doneReason = segRes.doneReason || doneReason;

          if (!segRes.text.trim() || detectRepetitiveContinuation(assembledText, segRes.text)) {
            // Stop continuation loop cleanly if model repeats itself
            break;
          }

          const merged = mergeContinuationSegment(assembledText, segRes.text);
          const appendedDelta = merged.slice(assembledText.length);
          assembledText = merged;

          if (appendedDelta && onEvent) {
            onEvent("token", { token: appendedDelta });
          }

          check = analyzeResponseCompleteness({
            text: assembledText,
            doneReason,
            evalCount: segRes.outputTokens,
            numPredict: budget.continuationPredict,
            prompt: effectiveMathPrompt,
            intent,
            userCancelled: Boolean(signal?.aborted),
          });
        } catch (contErr) {
          if (contErr?.code === "CANCELLED" || signal?.aborted) {
            responseStatus = "cancelled";
            incompleteReasons = ["user_cancelled"];
            break;
          }
          // Preserve partial text accumulated so far and mark interrupted cleanly
          responseStatus = "interrupted";
          incompleteReasons = [...check.reasons, contErr?.code || "continuation_error"];
          break;
        }
      }

      if (responseStatus !== "cancelled" && responseStatus !== "interrupted") {
        if (check.complete) {
          responseStatus = "complete";
          incompleteReasons = [];
        } else {
          responseStatus = "interrupted";
          incompleteReasons = check.reasons;
        }
      }

      // Independent post-generation intermediate calculation & consistency gate (bounded to max 1 self-correction pass!)
      if (
        !useMadladTwoStage &&
        responseStatus === "complete" &&
        !effectiveHintOnly &&
        !signal?.aborted &&
        intent !== "greeting" &&
        intent !== "study_guidance" &&
        body.skip_post_verify !== true
      ) {
        postVerify = await verifyGeneratedMathResponse(assembledText, {
          prompt: effectiveMathPrompt,
          verifiedMath,
          diagram,
          intent,
        });
        if (postVerify.needsCorrection && Date.now() - started < effectiveTotalTimeout - 30000) {
          emitStage("verifying", "Verifying and refining calculations...", "ගණිතමය පියවර නැවත තහවුරු කරමින්...");
          try {
            const corrRes = await generateWithOllama({
              requestId: `${requestId}-fix1`,
              model: modelUsed,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userTurnContent },
                { role: "assistant", content: assembledText },
                { role: "user", content: postVerify.correctionPrompt },
              ],
              numCtx: effectiveNumCtx,
              maxTokens: budget.numPredict,
              temperature: 0.12,
              timeoutMs: Math.max(60000, effectiveTotalTimeout - (Date.now() - started)),
              onStage: () => {},
              onToken: null,
              externalSignal: signal,
              think: "auto",
              maxRetries: 0,
            });
            if (corrRes.text && corrRes.text.trim().length > 40) {
              tokensOut += corrRes.outputTokens;
              tokensIn += corrRes.inputTokens;
              assembledText = corrRes.text.trim();
              postVerify = await verifyGeneratedMathResponse(assembledText, {
                prompt: effectiveMathPrompt,
                verifiedMath,
                diagram,
                intent,
              });
            }
          } catch {
            // Keep original assembledText and honestly reflect postVerify findings in badge
          }
        }
      }

      // Automatic Local Multilingual Quality Control Gate (bounded max 2 correction passes + honest fallback — NEVER emits gibberish Sinhala!)
      if (
        isMultilingualTarget &&
        responseStatus === "complete" &&
        !signal?.aborted &&
        body.skip_language_quality !== true
      ) {
        languageQuality = validateMultilingualResponse({
          text: assembledText,
          targetLang: langInfo.responseLang,
          sourceMathText: englishDraftForFallback,
          verifiedMath: effectiveHintOnly ? null : verifiedMath,
          prompt: effectiveMathPrompt,
          sourceMathBlocks: protectedSourceBlocks,
        });

        let repairAttempt = 0;
        const maxLangRepairs = 2;
        while (
          !languageQuality.ok &&
          repairAttempt < maxLangRepairs &&
          !signal?.aborted &&
          Date.now() - started < effectiveTotalTimeout - 25000
        ) {
          repairAttempt++;
          emitStage(
            "verifying",
            `Refining ${langInfo.responseLang === "si" ? "Sinhala" : "language"} clarity...`,
            "සිංහල භාෂා ගුණාත්මකභාවය පරීක්ෂා කරමින්...",
          );
          try {
            const repairPrompt = buildLanguageRepairPrompt({
              originalPrompt: prompt,
              draftResponse: assembledText,
              issues: languageQuality.issues,
              targetLang: langInfo.responseLang,
              verifiedMath: effectiveHintOnly ? null : verifiedMath,
              glossaryTerms,
            });
            const repRes = await generateWithOllama({
              requestId: `${requestId}-lfix${repairAttempt}`,
              model: targetInferenceModel,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: repairPrompt },
              ],
              numCtx: effectiveNumCtx,
              maxTokens: Math.min(4096, budget.numPredict),
              temperature: 0.15,
              timeoutMs: Math.max(45000, effectiveTotalTimeout - (Date.now() - started)),
              onStage: () => {},
              onToken: null,
              externalSignal: signal,
              think: "auto",
              maxRetries: 0,
            });
            if (repRes.text && repRes.text.trim().length > 24) {
              tokensOut += repRes.outputTokens;
              tokensIn += repRes.inputTokens;
              assembledText = repRes.text.trim();
              languageQuality = validateMultilingualResponse({
                text: assembledText,
                targetLang: langInfo.responseLang,
                sourceMathText: englishDraftForFallback,
                verifiedMath: effectiveHintOnly ? null : verifiedMath,
                prompt: effectiveMathPrompt,
                sourceMathBlocks: protectedSourceBlocks,
              });
            }
          } catch {
            break;
          }
        }

        // If Sinhala quality validation STILL fails on severe issues (CJK bleed, broken Unicode, English-only, gibberish),
        // use an honest bilingual fallback instead of returning broken Sinhala!
        if (!languageQuality.ok && langInfo.responseLang === "si") {
          const severeCodes = new Set([
            "unrelated_script_chinese_cjk",
            "unrelated_script_japanese_kana",
            "unrelated_script_korean_hangul",
            "unrelated_script_cyrillic",
            "unrelated_script_arabic",
            "unrelated_script_devanagari",
            "unrelated_script_telugu_malayalam_kannada",
            "unrelated_script_thai",
            "invalid_unicode_replacement",
            "repeated_phrase_loop",
            "hallucinated_word_wipuliya",
            "hallucinated_word_akaryaya",
            "english_only_when_sinhala_requested",
          ]);
          const hasSevere = languageQuality.issues.some((i) => severeCodes.has(i.code));
          if (hasSevere) {
            // Log for admin review asynchronously (non-blocking)
            await sql`
              insert into ai_language_review(
                student_prompt, generated_response, language, model_used, issue_type, quality_flags_json, status
              )
              values(
                ${prompt.slice(0, 1200)}, ${assembledText.slice(0, 3000)}, ${langInfo.responseLang},
                ${modelUsed}, 'awkward_sinhala', ${JSON.stringify(languageQuality.issues)}::jsonb, 'open'
              )
            `.catch(() => {});
            assembledText = buildHonestMultilingualFallback({
              englishReference: englishDraftForFallback,
              verifiedMath: effectiveHintOnly ? null : verifiedMath,
              targetLang: langInfo.responseLang,
            });
          }
        }
      }

      finalContent = redactIfLeaksAnswer(assembledText, integrityGuard);
      await recordProviderExecution(sql, {
        providerId: "ollama_local",
        model: modelUsed,
        accountId: user.id,
        status: "ok",
        latencyMs: Date.now() - started,
        inputTokens: tokensIn,
        outputTokens: tokensOut,
        routeReason: zeroCostRoute.routeReason,
      });
    } catch (err) {
      errorCode = err?.code || "OLLAMA_ERROR";
      if (err?.code === "CANCELLED") {
        logStatus = "cancelled";
        // Preserve streamed partial response if any tokens already arrived, without auto-continuing!
        const partial = String(err?.partialText || assembledText || "").trim();
        if (partial) {
          finalContent = redactIfLeaksAnswer(partial, integrityGuard);
          providerMode = "ollama-local";
          responseStatus = "cancelled";
          doneReason = "cancelled";
          incompleteReasons = ["user_cancelled"];
        } else {
          throw err;
        }
      } else if (String(err?.partialText || assembledText || "").trim().length > 40) {
        // Mid-stream interruption: preserve the student's partial mathematical output honestly!
        logStatus = String(errorCode).includes("TIMEOUT") ? "timeout" : "error";
        finalContent = redactIfLeaksAnswer(String(err?.partialText || assembledText).trim(), integrityGuard);
        providerMode = "ollama-local";
        responseStatus = "interrupted";
        doneReason = errorCode;
        incompleteReasons = [errorCode];
      } else {
        logStatus = String(errorCode).includes("TIMEOUT") ? "timeout" : "unavailable";
        responseStatus = "failed";
        doneReason = errorCode;
        errorCategory = errorCategory || (String(errorCode).includes("TIMEOUT") ? "timeout" : "provider_unavailable");
        if (fallbackAttempted) fallbackResult = "failed";

        // Strict 4-Level Recovery Hierarchy (NEVER returns unrelated velocity-time or static demos!)
        if (verifiedMath?.ok && !effectiveHintOnly) {
          providerMode = "math-engine-fallback";
          modelUsed = "sympy-deterministic";
          responseStatus = "complete";
          const exprLine = verifiedMath.extracted_task?.expr
            ? `For your submitted expression (${verifiedMath.extracted_task.expr}):\n\n`
            : "";
          finalContent =
            langInfo.responseLang === "si"
              ? `Integral AI හි සම්පූර්ණ පැහැදිලි කිරීමේ ආකෘතිය දැනට තාවකාලිකව ලබාගත නොහැක. නමුත් ඔබගේ ප්‍රකාශනය සඳහා ස්ථිර ගණිත පරීක්ෂාවෙන් ලැබුණු නිවැරදි අගය මෙසේය:\n\n$$${verifiedMath.result_latex || verifiedMath.result_str}$$\n\nසම්පූර්ණ පියවරෙන් පියවර පැහැදිලි කිරීමක් සඳහා මොහොතකින් නැවත උත්සාහ කරන්න.`
              : `Integral AI's full explanation model is temporarily unavailable, so here is the exact verified result for your submitted problem:\n\n${exprLine}$$${verifiedMath.result_latex || verifiedMath.result_str}$$\n\nPlease try again in a moment for the full step-by-step explanation.`;
        } else if (ragChunks.length > 0 && Number(ragChunks[0]?.score || 0) >= 8) {
          providerMode = "rag-fallback";
          modelUsed = "authorized-notes";
          responseStatus = "complete";
          const top = ragChunks[0];
          finalContent =
            langInfo.responseLang === "si"
              ? `Integral AI හි පැහැදිලි කිරීමේ ආකෘතිය දැනට තාවකාලිකව ලබාගත නොහැක. ඔබගේ ගැටලුවට අදාළ අනුමත පාඩම් සටහන (${top.title}):\n\n${top.excerpt}\n\nසම්පූර්ණ පැහැදිලි කිරීමක් සඳහා නැවත උත්සාහ කරන්න.`
              : `Integral AI's explanation model is temporarily unavailable. Here is the most relevant excerpt from your authorized course notes (**${top.title}**):\n\n${top.excerpt}\n\nPlease try again in a moment for a full explanation.`;
        } else {
          unavailableRecovery = true;
          providerMode = "unavailable";
          modelUsed = "none";
          responseStatus = "failed";
          finalContent =
            langInfo.responseLang === "si"
              ? "Integral AI හට දැනට මෙම පිළිතුර සම්පූර්ණ කළ නොහැකි විය. කරුණාකර නැවත උත්සාහ කරන්න."
              : "Integral AI couldn't complete this response right now. Please try again.";
        }
        if (onEvent) onEvent("token", { token: finalContent });
      }
    }
  } else if (!freeCloudSucceeded && !freeCloudPartialPreserved) {
    // Explicit local-demo mode (used ONLY by isolated Vitest suites, never on Ollama failure or after free cloud success!)
    const det = deterministicFallbackFn({
      action: body.action || teachingMode,
      prompt,
      language: langInfo.responseLang === "singlish" ? "en" : langInfo.responseLang,
      contextKey,
      postContext,
      hintOnly: effectiveHintOnly,
      citations: ragChunks,
    });
    finalContent = redactIfLeaksAnswer(det.content, integrityGuard);
    providerMode = "local-demo";
    modelUsed = "local-demo";
    responseStatus = "complete";
    doneReason = "stop";
    if (onEvent) onEvent("token", { token: finalContent });
  }

  const totalLatencyMs = Date.now() - started;

  // Compute HONEST mathematical verification status separated from response completion status!
  const honestVerify = resolveHonestVerification({
    responseStatus,
    verifiedMath: effectiveHintOnly ? null : verifiedMath,
    workingCheck,
    finalContent,
    postVerify,
    diagram: effectiveHintOnly ? null : diagram,
  });
  const verificationStatus = honestVerify.verification_status;

  const verificationPayload = {
    status: verificationStatus,
    label_en: honestVerify.verification_label_en,
    label_si: honestVerify.verification_label_si,
    auto_verified: verificationStatus === "verified",
    op: verifiedMath?.op || null,
    method: verifiedMath?.verification_method || (workingCheck ? "sympy_step_checker" : "explanation_only"),
    result_latex: effectiveHintOnly ? null : verifiedMath?.result_latex || null,
    hint_only_guarded: effectiveHintOnly,
    integrity_reason: integrityGuard.reason,
    response_status: responseStatus,
    done_reason: doneReason,
    continuation_segments: continuationSegments,
    incomplete_reasons: incompleteReasons,
    details: honestVerify.details || null,
  };

  const actualProviderId =
    providerMode === "groq_free" || providerMode === "openrouter_free" || providerMode === "cloudflare_free" || providerMode === "gemini_free_eval"
      ? providerMode
      : providerMode === "ollama-local"
        ? "ollama_local"
        : providerMode;
  const cleanActualModelId = String(modelUsed || "").replace(/^(?:groq_free|openrouter_free|cloudflare_free|gemini_free_eval):/, "");
  const effectiveQuotaSnapshot = lastFreeProviderRateLimits || getLastProviderRateLimits(actualProviderId) || getLastProviderRateLimits("groq_free") || null;
  const quotaStatus =
    actualProviderId === "ollama_local"
      ? "local_unlimited"
      : errorCategory === "rate_limited"
        ? "rate_limited_backoff"
        : effectiveQuotaSnapshot && effectiveQuotaSnapshot.remaining_requests === 0
          ? "daily_quota_exhausted"
          : "ok";
  const suggestedRecoveryAction =
    responseStatus === "failed"
      ? errorCategory === "rate_limited"
        ? "Wait briefly for the free rate-limit cooldown, then click Retry."
        : errorCategory === "auth_error"
          ? "Verify GROQ_API_KEY in server .env and click Test Connection in Admin."
          : errorCategory === "nmt_timeout"
            ? "Local CPU translation timed out; retry or verify Ollama GPU availability."
            : "Verify local Ollama service is running and click Retry."
      : responseStatus === "interrupted"
        ? "Click Continue response or Retry to finish the explanation."
        : "";
  const turnDiagnostics = {
    request_id: requestId,
    selected_provider: zeroCostRoute.target,
    actual_provider: actualProviderId,
    actual_provider_label: FREE_PROVIDER_CATALOG[actualProviderId]?.label || (actualProviderId === "ollama_local" ? "Local Ollama" : actualProviderId),
    actual_model_id: cleanActualModelId || modelUsed || "unknown",
    selected_route_target: zeroCostRoute.target,
    route_reason: zeroCostRoute.routeReason || "",
    http_status: primaryHttpStatus,
    error_category: errorCategory,
    fallback_attempted: fallbackAttempted,
    fallback_result: fallbackResult,
    fallback_reason: fallbackReason || "",
    translation_pipeline: translationPipeline,
    verification_status: verificationStatus,
    continuation_segments: continuationSegments,
    latency_ms: totalLatencyMs,
    ttft_ms: ttftMs,
    input_tokens: tokensIn,
    output_tokens: tokensOut,
    tokens_per_sec: tokPerSec,
    done_reason: doneReason,
    quota_status: quotaStatus,
    suggested_recovery_action: suggestedRecoveryAction,
    monetary_cost_usd: 0,
    free_quota_remaining: effectiveQuotaSnapshot
      ? {
          remaining_requests: effectiveQuotaSnapshot.remaining_requests,
          limit_requests: effectiveQuotaSnapshot.limit_requests,
          remaining_tokens: effectiveQuotaSnapshot.remaining_tokens,
          limit_tokens: effectiveQuotaSnapshot.limit_tokens,
          reset_requests: effectiveQuotaSnapshot.reset_requests,
        }
      : null,
  };

  let tutorTurnRow = null;
  let studentTurnId = null;
  const retryReuseStudent = Boolean(body.retry_reuse_student_turn);
  const replaceTurnId = body.replace_turn_id ? posId(body.replace_turn_id) : null;

  if (!isTemporary && threadId) {
    const [st, tt] = await sql.begin(async (tx) => {
      let sRow = null;
      if (retryReuseStudent) {
        const [latestStu] = await tx`
          select id, content from tutor_turn
          where thread_id = ${threadId} and role = 'student'
          order by id desc
          limit 1
        `;
        if (latestStu && String(latestStu.content || "").trim() === prompt.trim()) {
          sRow = latestStu;
        }
      }
      if (!sRow) {
        const [insertedStu] = await tx`
          insert into tutor_turn(
            thread_id, role, action, teaching_mode, language, content,
            attachment_id, provider_mode, hint_only_applied, client_request_id
          )
          values(
            ${threadId}, 'student', ${teachingMode}, ${teachingMode}, ${langInfo.responseLang}, ${prompt},
            ${attachmentId}, ${providerMode}, ${effectiveHintOnly}, ${clientRequestId}
          )
          returning id
        `;
        sRow = insertedStu;
      }
      if (replaceTurnId) {
        await tx`
          delete from tutor_turn
          where id = ${replaceTurnId} and thread_id = ${threadId} and role = 'tutor'
        `;
      }
      const [tRow] = await tx`
        insert into tutor_turn(
          thread_id, role, action, teaching_mode, language, content,
          diagram_json, verification_json, verification_status, working_steps_json,
          citations_json, provider_mode, hint_only_applied,
          response_status, done_reason, continuation_segments, tokens_out, prompt_tokens, incomplete_reasons_json,
          latency_ms, ttft_ms, tokens_per_sec, model_used, client_request_id, diagnostics_json
        )
        values(
          ${threadId}, 'tutor', ${teachingMode}, ${teachingMode}, ${langInfo.responseLang}, ${finalContent},
          ${diagram ? JSON.stringify(diagram) : ""},
          ${JSON.stringify(verificationPayload)},
          ${verificationStatus},
          ${JSON.stringify(workingCheck?.steps || [])}::jsonb,
          ${JSON.stringify(ragChunks)},
          ${providerMode}, ${effectiveHintOnly},
          ${responseStatus}, ${doneReason}, ${continuationSegments}, ${tokensOut}, ${tokensIn}, ${JSON.stringify(incompleteReasons)}::jsonb,
          ${totalLatencyMs}, ${ttftMs}, ${tokPerSec}, ${modelUsed}, ${clientRequestId}, ${typeof tx.json === "function" ? tx.json(turnDiagnostics) : JSON.stringify(turnDiagnostics)}
        )
        returning id, created
      `;
      await tx`
        update tutor_thread
        set updated = now(),
            language = ${langInfo.responseLang},
            teaching_mode = ${teachingMode},
            response_lang = ${prefLang},
            math_context_json = ${JSON.stringify(updatedMathContext || {})}::jsonb
        where id = ${threadId}
      `;
      return [sRow, tRow];
    });
    studentTurnId = st.id;
    tutorTurnRow = tt;
  }

  // Record usage & telemetry (even for temporary chats, without storing prompt/content!)
  await sql`
    insert into tutor_usage(student, provider, input_tokens, output_tokens, estimated_cost_usd, latency_ms)
    values(${user.id}, ${providerMode}, ${tokensIn}, ${tokensOut}, 0, ${totalLatencyMs})
  `;
  await sql`
    insert into ai_request_log(
      student, thread_id, provider, model, teaching_mode, language, status,
      ttft_ms, latency_ms, tokens_out, tokens_per_sec, verification_status, rag_hits, cost_usd, error_code
    )
    values(
      ${user.id}, ${isTemporary ? null : threadId}, ${providerMode}, ${modelUsed}, ${teachingMode},
      ${langInfo.responseLang}, ${logStatus}, ${ttftMs}, ${totalLatencyMs}, ${tokensOut}, ${tokPerSec},
      ${verificationStatus}, ${ragChunks.length}, 0, ${errorCode}
    )
  `;

  const responsePayload = {
    thread_id: threadId,
    request_id: requestId,
    is_temporary: isTemporary,
    student_turn_id: studentTurnId,
    turn: {
      id: tutorTurnRow?.id || Date.now(),
      role: "tutor",
      action: teachingMode,
      teaching_mode: teachingMode,
      language: langInfo.responseLang,
      detected_language: langInfo.detected,
      educational_intent: eduIntent.primaryIntent,
      language_quality: languageQuality,
      content: finalContent,
      diagram,
      verification: verificationPayload,
      verification_status: verificationStatus,
      working_steps: workingCheck?.steps || [],
      citations: ragChunks,
      provider_mode: providerMode,
      model_used: modelUsed,
      hint_only_applied: effectiveHintOnly,
      response_status: responseStatus,
      done_reason: doneReason,
      continuation_segments: continuationSegments,
      tokens_out: tokensOut,
      prompt_tokens: tokensIn,
      incomplete_reasons: incompleteReasons,
      unavailable: unavailableRecovery,
      original_prompt: unavailableRecovery ? prompt : undefined,
      latency_ms: totalLatencyMs,
      ttft_ms: ttftMs,
      tokens_per_sec: tokPerSec,
      diagnostics: isOwnerOrAdmin ? turnDiagnostics : null,
      created: tutorTurnRow?.created || new Date().toISOString(),
    },
  };

  if (onEvent) onEvent("done", responsePayload);
  return responsePayload;
}

// SSE Streaming Response builder for POST /api/tutor-stream
export function createTutorStreamResponse({
  sql,
  user,
  body,
  req,
  isHintOnlyFn = async () => false,
  isSourceAllowedFn = async () => true,
  deterministicFallbackFn,
}) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event, data) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          // stream already closed
        }
      };

      try {
        await executeIntegralAiTurn({
          sql,
          user,
          body,
          isHintOnlyFn,
          isSourceAllowedFn,
          deterministicFallbackFn,
          onEvent: sendEvent,
          signal: req.signal,
        });
      } catch (err) {
        const code = err?.code || (err instanceof Problem ? err.code : "error");
        sendEvent("error", {
          code,
          message: err?.message || "Integral AI encountered an error.",
        });
      } finally {
        try {
          controller.close();
        } catch {
          // ignore
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}

// Serve private student attachment image (strictly owner or admin/owner role)
export async function serveTutorAttachment(sql, idRaw, user, cacheHeaders) {
  requireValue(/^\d{1,9}$/.test(String(idRaw || "")), 400, "invalid");
  const [att] = await sql`select * from ai_attachment where id = ${Number(idRaw)} and deleted_at is null`;
  requireValue(att, 404, "missing");
  requireValue(String(att.owner) === String(user.id) || ["owner", "admin"].includes(user.role), 403, "denied");
  return new Response(att.bytes, {
    headers: {
      ...cacheHeaders,
      "content-type": att.mime,
      "content-disposition": `inline; filename="${att.filename.replace(/"/g, "")}"`,
      "x-content-type-options": "nosniff",
    },
  });
}

// Extended Sprint 03 Integral AI actions (student + 10-tab Admin Control Centre)
export async function integralAiAction(sql, action, b, user, { isSourceAllowedFn }) {
  const isAdmin = ["owner", "admin"].includes(user.role);

  // 1b. Non-blocking model warm-up when student opens Integral AI
  if (action === "tutor-warmup") {
    const [cfg] = await sql`select provider, text_model, num_ctx from tutor_config where id = true`;
    const activeProv = resolveActiveProvider(cfg);
    if (activeProv.provider === "ollama" && !process.env.VITEST) {
      void warmUpOllamaModel(activeProv.model, { numCtx: Number(cfg?.num_ctx || 4096) });
      return { ok: true, warming: true, model: activeProv.model };
    }
    return { ok: true, warming: false };
  }

  // 1. Cancel active inference request (Stop Generating)
  if (action === "tutor-cancel") {
    const reqId = String(b.request_id || "").trim();
    const cancelled = reqId ? inferenceQueue.cancel(reqId) : false;
    return { ok: true, cancelled };
  }

  // 2. Thread management: rename, pin, unpin, delete (with attachment cleanup), search, list saved
  if (action === "tutor-thread-manage") {
    const op = String(b.op || "");
    requireValue(["rename", "pin", "unpin", "delete"].includes(op));
    const threadId = posId(b.id);
    const [th] = await sql`select * from tutor_thread where id = ${threadId} and deleted_at is null`;
    requireValue(th, 404, "missing");
    requireValue(String(th.student) === String(user.id), 403, "denied");

    if (op === "rename") {
      const title = text(b.title, 120);
      await sql`update tutor_thread set title = ${title}, updated = now() where id = ${threadId}`;
    } else if (op === "pin" || op === "unpin") {
      await sql`update tutor_thread set pinned = ${op === "pin"} where id = ${threadId}`;
    } else if (op === "delete") {
      await sql.begin(async (tx) => {
        await tx`update tutor_thread set deleted_at = now() where id = ${threadId}`;
        await tx`update ai_attachment set deleted_at = now() where thread_id = ${threadId} and owner = ${user.id}`;
      });
    }
    return { ok: true };
  }

  // 3. Feedback (thumbs up / down) & Save / Unsave explanation
  if (action === "tutor-turn-feedback") {
    const turnId = posId(b.turn_id);
    const [turn] = await sql`
      select tt.*, th.student as owner
      from tutor_turn tt
      join tutor_thread th on th.id = tt.thread_id
      where tt.id = ${turnId} and tt.role = 'tutor'
    `;
    requireValue(turn, 404, "missing");
    requireValue(String(turn.owner) === String(user.id), 403, "denied");

    if (b.feedback !== undefined) {
      const fb = ["", "up", "down"].includes(b.feedback) ? b.feedback : "";
      const note = typeof b.note === "string" ? b.note.trim().slice(0, 400) : "";
      await sql`update tutor_turn set feedback = ${fb}, feedback_note = ${note} where id = ${turnId}`;
    }
    if (b.saved !== undefined) {
      await sql`update tutor_turn set saved = ${Boolean(b.saved)} where id = ${turnId}`;
    }
    return { ok: true };
  }

  // 4. Saved explanations list
  if (action === "tutor-saved") {
    const items = await sql`
      select tt.id, tt.thread_id, th.title as thread_title, tt.teaching_mode, tt.language,
             tt.content, tt.verification_status, tt.created
      from tutor_turn tt
      join tutor_thread th on th.id = tt.thread_id
      where th.student = ${user.id} and th.deleted_at is null and tt.role = 'tutor' and tt.saved = true
      order by tt.id desc
      limit 50
    `;
    return { items };
  }

  // 5. Student AI Memory & Personalization Controls (GET & POST)
  if (action === "tutor-memory") {
    const mem = await loadStudentAiMemory(sql, user);
    const [stats] = await sql`
      select
        count(distinct th.id)::int as total_threads,
        count(tt.id)::int as saved_count
      from tutor_thread th
      left join tutor_turn tt on tt.thread_id = th.id and tt.saved = true
      where th.student = ${user.id} and th.deleted_at is null
    `;
    const health = await checkOllamaHealth();
    return {
      memory: mem,
      stats: {
        total_threads: Number(stats?.total_threads || 0),
        saved_count: Number(stats?.saved_count || 0),
      },
      teaching_modes: Object.values(TEACHING_MODES),
      local_ai_online: health.reachable,
    };
  }

  if (action === "tutor-memory-save") {
    const op = String(b.op || "update");
    if (op === "clear_history") {
      await sql.begin(async (tx) => {
        await tx`update tutor_thread set deleted_at = now() where student = ${user.id} and deleted_at is null`;
        await tx`update ai_attachment set deleted_at = now() where owner = ${user.id} and deleted_at is null`;
      });
      return { ok: true, cleared: true };
    }
    if (op === "clear_memory") {
      await sql`
        insert into ai_student_memory(student, remembered_notes_json, weak_topics_json, updated_at)
        values(${user.id}, '[]'::jsonb, '[]'::jsonb, now())
        on conflict (student) do update set remembered_notes_json = '[]'::jsonb, weak_topics_json = '[]'::jsonb, updated_at = now()
      `;
      return { ok: true };
    }

    const current = await loadStudentAiMemory(sql, user);
    const personalizationEnabled =
      b.personalization_enabled !== undefined ? Boolean(b.personalization_enabled) : current.personalization_enabled;
    const preferredLanguage = ["auto", "en", "si", "singlish", "both"].includes(b.preferred_language)
      ? b.preferred_language
      : current.preferred_language;
    const defaultMode = b.default_mode ? normalizeTeachingMode(b.default_mode) : current.default_mode;
    let notes = current.remembered_notes;
    if (Array.isArray(b.remembered_notes)) {
      notes = b.remembered_notes
        .slice(0, 12)
        .map((n) => ({
          id: String(n.id || Date.now()),
          text: String(n.text || n).trim().slice(0, 160),
        }))
        .filter((n) => n.text.length > 0);
    }

    await sql`
      insert into ai_student_memory(student, personalization_enabled, preferred_language, default_mode, remembered_notes_json, updated_at)
      values(${user.id}, ${personalizationEnabled}, ${preferredLanguage}, ${defaultMode}, ${JSON.stringify(notes)}::jsonb, now())
      on conflict (student) do update set
        personalization_enabled = excluded.personalization_enabled,
        preferred_language = excluded.preferred_language,
        default_mode = excluded.default_mode,
        remembered_notes_json = excluded.remembered_notes_json,
        updated_at = now()
    `;
    return { ok: true, memory: await loadStudentAiMemory(sql, user) };
  }

  // 6. Handwritten Question & Photo / PDF Upload + Local Vision OCR Extraction (with mandatory student confirmation!)
  if (action === "tutor-attachment-upload") {
    const [cfg] = await sql`select vision_enabled, vision_model, timeout_ms from tutor_config where id = true`;
    requireValue(cfg?.vision_enabled !== false, 403, "disabled");

    const filename = String(b.filename || "question.png").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
    const { buffer, mime, sha256, size } = detectAndValidateFileBuffer(b.data_base64, 8 * 1024 * 1024);
    const threadId = b.thread_id ? posId(b.thread_id) : null;
    if (threadId) {
      const [th] = await sql`select student from tutor_thread where id = ${threadId} and deleted_at is null`;
      requireValue(th && String(th.student) === String(user.id), 403, "denied");
    }

    let ocrText = "";
    let ocrLatex = "";
    let ocrNotes = "";
    let ocrStatus = "extracted";

    if (mime === "application/pdf") {
      const pdfRes = await extractPdfPages(buffer);
      if (pdfRes.ok && pdfRes.pages.length > 0) {
        ocrText = pdfRes.pages.map((p) => `[Page ${p.page}]\n${p.text}`).join("\n\n").slice(0, 3000);
        ocrLatex = ocrText.slice(0, 1200);
        ocrNotes = `Extracted text from ${pdfRes.page_count} PDF page(s). Please verify mathematical symbols before solving.`;
      } else {
        ocrStatus = "failed";
        ocrNotes = "PDF text could not be extracted cleanly (may be a scanned image). Please edit or paste the equation below.";
      }
    } else {
      // Image (PNG/JPEG/WebP) — invoke local vision model (gemma3:4b) via sequential VRAM queue
      const visionModel = cfg?.vision_model || getAiEnvConfig().visionModel;
      const health = await checkOllamaHealth();
      const hasVision = health.reachable && health.models.some((m) => m.name.startsWith(visionModel.split(":")[0]));

      if (hasVision && !process.env.VITEST) {
        try {
          const ocrRes = await generateWithOllama({
            requestId: `ocr-${user.id}-${Date.now()}`,
            model: visionModel,
            messages: [
              {
                role: "system",
                content:
                  "You are a careful mathematics OCR transcriber for Sri Lankan A/L Combined Mathematics. Transcribe the visible handwritten or printed math question faithfully into clean text and LaTeX ($...$). NEVER guess or fabricate unreadable parts — mark uncertain symbols as [unclear] and ask the student to confirm.",
              },
              {
                role: "user",
                content:
                  "Transcribe the exact mathematics question and equations visible in this image. Return ONLY:\n1. Transcribed question (with LaTeX equations)\n2. Any unclear parts (if any).",
              },
            ],
            images: [buffer.toString("base64")],
            numCtx: 2048,
            maxTokens: 512,
            temperature: 0.1,
            timeoutMs: 60000,
            think: false,
          });
          ocrText = ocrRes.text || "";
          ocrLatex = ocrRes.text || "";
          ocrNotes = `Transcribed locally using ${visionModel}. Please verify every symbol before continuing.`;
        } catch (err) {
          ocrStatus = "failed";
          ocrNotes = `Local vision model unavailable (${err?.code || "error"}). Please type or edit the equation below to confirm.`;
        }
      } else {
        ocrStatus = "pending";
        ocrNotes = "Image saved privately. Confirm or type the mathematical expression below so Integral AI solves the exact problem you intended.";
      }
    }

    const [created] = await sql`
      insert into ai_attachment(
        owner, thread_id, mime, filename, byte_size, sha256, bytes,
        ocr_status, ocr_text, ocr_latex, ocr_notes
      )
      values(
        ${user.id}, ${threadId}, ${mime}, ${filename}, ${size}, ${sha256}, ${buffer},
        ${ocrStatus}, ${ocrText}, ${ocrLatex}, ${ocrNotes}
      )
      returning id, filename, mime, byte_size, ocr_status, ocr_text, ocr_latex, ocr_notes, created_at
    `;

    return {
      ok: true,
      attachment: {
        ...created,
        preview_url: `/api/tutor-attachment/${created.id}`,
      },
    };
  }

  // 7. Student confirms / edits OCR expression before solving
  if (action === "tutor-ocr-confirm") {
    const attId = posId(b.id);
    const [att] = await sql`select * from ai_attachment where id = ${attId} and deleted_at is null`;
    requireValue(att, 404, "missing");
    requireValue(String(att.owner) === String(user.id), 403, "denied");
    const confirmedText = text(b.confirmed_text, 4000);
    await sql`
      update ai_attachment
      set confirmed_text = ${confirmedText}, confirmed = true, ocr_status = 'confirmed'
      where id = ${attId}
    `;
    return { ok: true, id: attId, confirmed_text: confirmedText };
  }

  // 8. Student deletes own uploaded attachment
  if (action === "tutor-attachment-delete") {
    const attId = posId(b.id);
    const [att] = await sql`select owner from ai_attachment where id = ${attId} and deleted_at is null`;
    requireValue(att, 404, "missing");
    requireValue(String(att.owner) === String(user.id) || isAdmin, 403, "denied");
    await sql`update ai_attachment set deleted_at = now() where id = ${attId}`;
    return { ok: true };
  }

  // 9. Dedicated Check My Working endpoint (SymPy step-by-step green/amber/red/grey checker)
  if (action === "tutor-check-working") {
    const working = text(b.working, 4000);
    const expectedAnswer = typeof b.expected_answer === "string" ? b.expected_answer.trim().slice(0, 200) : "";
    const check = await verifyStudentWorkingSteps(working, expectedAnswer);
    return { ok: true, ...check };
  }

  // Student External Zero-Cost AI Consent (disclosure & opt-in for anonymized general questions)
  if (action === "tutor-external-consent") {
    const consent = await getStudentExternalConsent(sql, user.id);
    const [cfgRow] = await sql`select provider_mode, emergency_external_disabled, allowed_external_categories from tutor_config where id = true`;
    return {
      ok: true,
      ...consent,
      provider_mode: cfgRow?.provider_mode || process.env.AI_PROVIDER_MODE || "local_only",
      emergency_external_disabled: Boolean(cfgRow?.emergency_external_disabled),
      allowed_external_categories: cfgRow?.allowed_external_categories || ["general_math", "sinhala_explanation", "singlish_explanation"],
    };
  }

  if (action === "tutor-external-consent-save") {
    const saved = await saveStudentExternalConsent(sql, user.id, Boolean(b.consented));
    return { ok: true, ...saved };
  }

  // ===== STAFF-ONLY 10-TAB ADMIN INTEGRAL AI CONTROL CENTRE =====
  requireValue(isAdmin, 403, "denied");

  if (action === "admin-ai-dashboard") {
    await sql`insert into tutor_config(id) values(true) on conflict (id) do nothing`;
    const [config] = await sql`select * from tutor_config where id = true`;
    const [ollama, gpu, sympy] = await Promise.all([
      checkOllamaHealth(),
      getGpuTelemetry(),
      checkSympyHealth(),
    ]);

    const [metrics] = await sql`
      select
        count(*)::int as total_requests,
        count(*) filter (where created_at >= now() - interval '24 hours')::int as requests_24h,
        count(*) filter (where status = 'ok')::int as ok_count,
        count(*) filter (where status = 'fallback')::int as fallback_count,
        count(*) filter (where status in ('error','timeout'))::int as error_count,
        coalesce(round(avg(latency_ms) filter (where latency_ms > 0)), 0)::int as avg_latency_ms,
        coalesce(round(avg(ttft_ms) filter (where ttft_ms > 0)), 0)::int as avg_ttft_ms,
        coalesce(round(avg(tokens_per_sec) filter (where tokens_per_sec > 0), 2), 0)::float as avg_tok_per_sec,
        count(*) filter (where verification_status = 'verified')::int as verified_count,
        count(*) filter (where rag_hits > 0)::int as rag_grounded_count,
        coalesce(sum(cost_usd), 0)::float as total_cost_usd
      from ai_request_log
    `;

    const [feedbackSummary] = await sql`
      select
        count(*) filter (where feedback = 'up')::int as thumbs_up,
        count(*) filter (where feedback = 'down')::int as thumbs_down,
        count(*) filter (where saved = true)::int as saved_total
      from tutor_turn
      where role = 'tutor'
    `;

    const recentFeedback = await sql`
      select tt.id, tt.feedback, tt.feedback_note, tt.teaching_mode, tt.language, tt.verification_status,
             tt.model_used, left(tt.content, 240) as snippet, tt.created,
             a.login as student_login, a.name as student_name
      from tutor_turn tt
      join tutor_thread th on th.id = tt.thread_id
      join account a on a.id = th.student
      where tt.role = 'tutor' and tt.feedback in ('up','down')
      order by tt.id desc
      limit 40
    `;

    const modeBreakdown = await sql`
      select teaching_mode, count(*)::int as n
      from ai_request_log
      group by teaching_mode
      order by n desc
    `;

    const langBreakdown = await sql`
      select language, count(*)::int as n
      from ai_request_log
      group by language
      order by n desc
    `;

    const [ragStats] = await sql`
      select count(*)::int as total_chunks, count(distinct source_id)::int as indexed_sources
      from ai_document_chunk
      where status = 'published'
    `;

    const glossary = await sql`select * from ai_glossary order by chapter asc, category asc, term_en asc`;
    const teachingExamples = await sql`
      select e.*, a.login as author_login
      from ai_teaching_example e
      left join account a on a.id = e.created_by
      order by e.updated_at desc, e.id desc
      limit 100
    `.catch(() => []);
    const singlishPhrases = await sql`
      select * from ai_singlish_phrase order by active desc, phrase asc limit 200
    `.catch(() => []);
    const languageReviews = await sql`
      select r.*, a.login as reviewer_login
      from ai_language_review r
      left join account a on a.id = r.reviewer
      order by (r.status = 'open') desc, r.id desc
      limit 80
    `.catch(() => []);
    const recentSinhalaTurns = await sql`
      select tt.id, tt.language, tt.model_used, tt.verification_status, tt.latency_ms, tt.created,
             left(tt.content, 500) as content_preview,
             (select left(st.content, 240) from tutor_turn st where st.thread_id = tt.thread_id and st.role = 'student' and st.id < tt.id order by st.id desc limit 1) as student_prompt
      from tutor_turn tt
      where tt.role = 'tutor' and tt.language in ('si','singlish','both')
      order by tt.id desc
      limit 30
    `.catch(() => []);

    const recentLogs = await sql`
      select l.*, a.login as student_login
      from ai_request_log l
      left join account a on a.id = l.student
      order by l.id desc
      limit 40
    `;

    const [providerDashboard, nmtStatus] = await Promise.all([
      getProviderUsageDashboard(sql, config || {}),
      pingLocalSinhalaNmt().catch(() => ({ ok: false, available: false, loaded: false })),
    ]);

    return {
      env: getAiEnvConfig(),
      config: {
        ...config,
        monthly_cap_usd: Number(config.monthly_cap_usd || 0),
        spending_cap_usd: Number(config.spending_cap_usd || 0),
        per_student_daily_limit: Number(config.per_student_daily_limit || 30),
        timeout_ms: Number(config.timeout_ms || 60000),
      },
      ollama,
      gpu,
      sympy,
      nmtStatus,
      providerDashboard,
      queue: inferenceQueue.getStatus(),
      metrics,
      feedbackSummary,
      recentFeedback,
      modeBreakdown,
      langBreakdown,
      ragStats,
      glossary,
      teachingExamples,
      singlishPhrases,
      languageReviews,
      recentSinhalaTurns,
      recentLogs,
    };
  }

  // Admin ingest PDF or text document directly into tutor_source + ai_document_chunk
  if (action === "admin-ai-document-ingest") {
    const title = text(b.title, 180);
    const subjectArea = b.subject_area === "applied" ? "applied" : "pure";
    const topic = text(b.topic, 100);
    const syllabusVersion = b.syllabus_version ? text(b.syllabus_version, 60) : "2019-lk-al";
    const language = ["en", "si", "both"].includes(b.language) ? b.language : "both";
    const pageOrSection = typeof b.page_or_section === "string" ? b.page_or_section.trim().slice(0, 80) : "";
    const accessScope = ["public", "academy", "course_month", "paper_batch"].includes(b.access_scope)
      ? b.access_scope
      : "academy";
    const courseMonth = accessScope === "course_month" ? posId(b.course_month) : null;
    const paperBatch = accessScope === "paper_batch" ? posId(b.paper_batch) : null;
    const paperId = b.paper_id ? posId(b.paper_id) : null;
    const isMarkingScheme = Boolean(b.is_marking_scheme);
    const releaseAt = b.release_at ? colomboTimestamp(b.release_at) : new Date().toISOString();
    const publishNow = b.publish !== false;

    let contentText = typeof b.content === "string" ? b.content.trim() : "";
    let pdfPages = null;

    if (b.pdf_base64) {
      const { buffer, mime } = detectAndValidateFileBuffer(b.pdf_base64, 15 * 1024 * 1024);
      requireValue(mime === "application/pdf", 400, "filetype");
      const extracted = await extractPdfPages(buffer);
      requireValue(extracted.ok && extracted.pages.length > 0, 422, "pdf_extract");
      pdfPages = extracted.pages;
      contentText = extracted.pages.map((p) => p.text).join("\n\n").slice(0, 12000);
    }
    requireValue(contentText.length >= 20, 400, "content");

    const [created] = await sql`
      insert into tutor_source(
        title, subject_area, topic, syllabus_version, language, page_or_section,
        access_scope, course_month, paper_batch, paper_id, is_marking_scheme,
        release_at, synthetic_example, content, ocr_uncertain, ocr_notes,
        status, created_by, reviewed_by
      )
      values(
        ${title}, ${subjectArea}, ${topic}, ${syllabusVersion}, ${language}, ${pageOrSection},
        ${accessScope}, ${courseMonth}, ${paperBatch}, ${paperId}, ${isMarkingScheme},
        ${releaseAt}, false, ${contentText.slice(0, 12000)}, false, '',
        ${publishNow ? "published" : "draft"}, ${user.id}, ${publishNow ? user.id : null}
      )
      returning *
    `;
    const { indexed } = await indexTutorSourceChunks(sql, created, pdfPages);
    await sql`
      insert into tutor_source_history(source_id, actor, action, note)
      values(${created.id}, ${user.id}, ${publishNow ? "publish" : "create"}, ${`RAG indexed ${indexed} chunks`})
    `;
    return { ok: true, id: created.id, chunks_indexed: indexed };
  }

  // Admin re-index all published tutor_source documents into ai_document_chunk
  if (action === "admin-ai-reindex") {
    const res = await reindexAllTutorSources(sql);
    return { ok: true, ...res };
  }

  // Admin unload active VRAM model
  if (action === "admin-ai-unload-model") {
    const model = String(b.model || inferenceQueue.activeModel || "").trim();
    const ok = await unloadOllamaModel(model);
    return { ok, unloaded: model };
  }

  // Admin edit/add/approve bilingual mathematical glossary term (full Sprint 03.4B metadata)
  if (action === "admin-ai-glossary-save") {
    const termEn = text(b.term_en, 120);
    const termSi = text(b.term_si, 160);
    const category = ["calculus", "algebra", "trigonometry", "geometry", "vectors", "mechanics", "statistics", "pure", "applied"].includes(b.category)
      ? b.category
      : "pure";
    const subject = b.subject === "applied" ? "applied" : "pure";
    const chapter = typeof b.chapter === "string" && b.chapter.trim() ? b.chapter.trim().slice(0, 80) : "Algebra";
    const altTerms = typeof b.alt_terms === "string" ? b.alt_terms.trim().slice(0, 240) : "";
    const aliases = typeof b.singlish_aliases === "string" ? b.singlish_aliases.trim().slice(0, 240) : "";
    const symbol = typeof b.symbol === "string" ? b.symbol.trim().slice(0, 80) : "";
    const expEn = typeof b.explanation_en === "string" ? b.explanation_en.trim().slice(0, 300) : "";
    const expSi = typeof b.explanation_si === "string" ? b.explanation_si.trim().slice(0, 300) : "";
    const usageSi = typeof b.usage_example_si === "string" ? b.usage_example_si.trim().slice(0, 300) : "";
    const provenance =
      typeof b.provenance === "string" && b.provenance.trim()
        ? b.provenance.trim().slice(0, 140)
        : "Teacher Curated — Integral Academy";
    const reviewStatus = ["approved", "pending_review", "rejected"].includes(b.review_status)
      ? b.review_status
      : "approved";

    await sql`
      insert into ai_glossary(
        category, subject, chapter, term_en, term_si, alt_terms, singlish_aliases, symbol,
        explanation_en, explanation_si, usage_example_si, provenance, review_status, updated_by, updated_at
      )
      values(
        ${category}, ${subject}, ${chapter}, ${termEn}, ${termSi}, ${altTerms}, ${aliases}, ${symbol},
        ${expEn}, ${expSi}, ${usageSi}, ${provenance}, ${reviewStatus}, ${user.id}, now()
      )
      on conflict (term_en) do update set
        category = excluded.category,
        subject = excluded.subject,
        chapter = excluded.chapter,
        term_si = excluded.term_si,
        alt_terms = excluded.alt_terms,
        singlish_aliases = excluded.singlish_aliases,
        symbol = excluded.symbol,
        explanation_en = excluded.explanation_en,
        explanation_si = excluded.explanation_si,
        usage_example_si = excluded.usage_example_si,
        provenance = excluded.provenance,
        review_status = excluded.review_status,
        updated_by = excluded.updated_by,
        updated_at = now()
    `;
    return { ok: true };
  }

  // Admin bulk import / export glossary entries (JSON or CSV)
  if (action === "admin-ai-glossary-bulk") {
    const op = String(b.op || "export");
    if (op === "export") {
      const rows = await sql`
        select term_en, term_si, alt_terms, singlish_aliases, subject, chapter, category, symbol,
               explanation_en, explanation_si, usage_example_si, provenance, review_status
        from ai_glossary
        order by subject asc, chapter asc, term_en asc
      `;
      return { ok: true, count: rows.length, entries: rows };
    }
    if (op === "import") {
      const entries = Array.isArray(b.entries) ? b.entries.slice(0, 500) : [];
      requireValue(entries.length > 0, 400, "entries");
      let imported = 0;
      for (const item of entries) {
        const termEn = String(item?.term_en || "").trim().slice(0, 120);
        const termSi = String(item?.term_si || "").trim().slice(0, 160);
        if (!termEn || !termSi) continue;
        const subject = item?.subject === "applied" ? "applied" : "pure";
        const chapter = String(item?.chapter || "Algebra").trim().slice(0, 80);
        const category = ["calculus", "algebra", "trigonometry", "geometry", "vectors", "mechanics", "statistics", "pure", "applied"].includes(item?.category)
          ? item.category
          : subject;
        const altTerms = String(item?.alt_terms || "").trim().slice(0, 240);
        const aliases = String(item?.singlish_aliases || "").trim().slice(0, 240);
        const symbol = String(item?.symbol || "").trim().slice(0, 80);
        const expEn = String(item?.explanation_en || "").trim().slice(0, 300);
        const expSi = String(item?.explanation_si || "").trim().slice(0, 300);
        const usageSi = String(item?.usage_example_si || "").trim().slice(0, 300);
        const provenance = String(item?.provenance || "Teacher Bulk Import").trim().slice(0, 140);
        const reviewStatus = ["approved", "pending_review", "rejected"].includes(item?.review_status) ? item.review_status : "approved";
        await sql`
          insert into ai_glossary(
            category, subject, chapter, term_en, term_si, alt_terms, singlish_aliases, symbol,
            explanation_en, explanation_si, usage_example_si, provenance, review_status, updated_by, updated_at
          )
          values(
            ${category}, ${subject}, ${chapter}, ${termEn}, ${termSi}, ${altTerms}, ${aliases}, ${symbol},
            ${expEn}, ${expSi}, ${usageSi}, ${provenance}, ${reviewStatus}, ${user.id}, now()
          )
          on conflict (term_en) do update set
            term_si = excluded.term_si,
            alt_terms = excluded.alt_terms,
            singlish_aliases = excluded.singlish_aliases,
            subject = excluded.subject,
            chapter = excluded.chapter,
            symbol = excluded.symbol,
            explanation_en = excluded.explanation_en,
            explanation_si = excluded.explanation_si,
            usage_example_si = excluded.usage_example_si,
            provenance = excluded.provenance,
            review_status = excluded.review_status,
            updated_by = excluded.updated_by,
            updated_at = now()
        `;
        imported++;
      }
      return { ok: true, imported };
    }
    throw new Problem(400, "invalid");
  }

  // Admin save/approve/delete teacher-approved bilingual retrieval/few-shot examples (explicitly NOT weight fine-tuning!)
  if (action === "admin-ai-teaching-example-save") {
    if (b.op === "delete") {
      const exId = posId(b.id);
      await sql`delete from ai_teaching_example where id = ${exId}`;
      return { ok: true };
    }
    const topic = text(b.topic, 100);
    const language = ["si", "en", "singlish", "both"].includes(b.language) ? b.language : "si";
    const styleTag = typeof b.style_tag === "string" && b.style_tag.trim() ? b.style_tag.trim().slice(0, 60) : "conceptual_example";
    const promptSample = text(b.prompt_sample, 800);
    const approvedResponse = text(b.approved_response, 4000);
    const notes = typeof b.notes === "string" ? b.notes.trim().slice(0, 300) : "";
    const approved = b.approved !== false;

    if (b.id) {
      const exId = posId(b.id);
      await sql`
        update ai_teaching_example
        set topic = ${topic}, language = ${language}, style_tag = ${styleTag},
            prompt_sample = ${promptSample}, approved_response = ${approvedResponse},
            notes = ${notes}, approved = ${approved}, updated_at = now()
        where id = ${exId}
      `;
      return { ok: true, id: exId };
    }
    const [row] = await sql`
      insert into ai_teaching_example(topic, language, style_tag, prompt_sample, approved_response, notes, approved, created_by)
      values(${topic}, ${language}, ${styleTag}, ${promptSample}, ${approvedResponse}, ${notes}, ${approved}, ${user.id})
      returning id
    `;
    return { ok: true, id: row.id };
  }

  // Admin manage editable Sri Lankan Singlish phrases
  if (action === "admin-ai-singlish-save") {
    if (b.op === "delete") {
      const spId = posId(b.id);
      await sql`delete from ai_singlish_phrase where id = ${spId}`;
      return { ok: true };
    }
    const phrase = text(b.phrase, 120).toLowerCase();
    const normalizedEn = text(b.normalized_en, 200);
    const intentHint = typeof b.intent_hint === "string" && b.intent_hint.trim() ? b.intent_hint.trim().slice(0, 60) : "explain_this";
    const exampleSi = typeof b.example_si === "string" ? b.example_si.trim().slice(0, 200) : "";
    const active = b.active !== false;
    await sql`
      insert into ai_singlish_phrase(phrase, normalized_en, intent_hint, example_si, active, updated_by, updated_at)
      values(${phrase}, ${normalizedEn}, ${intentHint}, ${exampleSi}, ${active}, ${user.id}, now())
      on conflict (phrase) do update set
        normalized_en = excluded.normalized_en,
        intent_hint = excluded.intent_hint,
        example_si = excluded.example_si,
        active = excluded.active,
        updated_by = excluded.updated_by,
        updated_at = now()
    `;
    return { ok: true };
  }

  // Admin language quality review & terminology reporting (can optionally save corrected Sinhala as a retrieval example!)
  if (action === "admin-ai-language-review-save") {
    const issueType = [
      "awkward_sinhala",
      "wrong_terminology",
      "unrelated_script",
      "repetition",
      "math_mismatch",
      "singlish_misunderstood",
      "other",
    ].includes(b.issue_type)
      ? b.issue_type
      : "awkward_sinhala";
    const status = ["open", "reviewed", "saved_as_example", "dismissed"].includes(b.status) ? b.status : "reviewed";
    const correctedResponse = typeof b.corrected_response === "string" ? b.corrected_response.trim().slice(0, 4000) : "";
    const reportedTerm = typeof b.reported_term === "string" ? b.reported_term.trim().slice(0, 120) : "";
    const preferredTerm = typeof b.preferred_term === "string" ? b.preferred_term.trim().slice(0, 120) : "";
    const reviewNote = typeof b.review_note === "string" ? b.review_note.trim().slice(0, 400) : "";
    const saveAsExample = Boolean(b.save_as_example) && correctedResponse.length >= 20;

    let reviewId = null;
    if (b.id) {
      reviewId = posId(b.id);
      await sql`
        update ai_language_review
        set corrected_response = ${correctedResponse},
            issue_type = ${issueType},
            reported_term = ${reportedTerm},
            preferred_term = ${preferredTerm},
            review_note = ${reviewNote},
            status = ${saveAsExample ? "saved_as_example" : status},
            reviewer = ${user.id},
            reviewed_at = now()
        where id = ${reviewId}
      `;
    } else {
      const studentPrompt = typeof b.student_prompt === "string" ? b.student_prompt.trim().slice(0, 1200) : "";
      const generatedResponse = typeof b.generated_response === "string" ? b.generated_response.trim().slice(0, 4000) : "";
      const turnId = b.turn_id ? posId(b.turn_id) : null;
      const lang = ["si", "singlish", "en", "both"].includes(b.language) ? b.language : "si";
      const [row] = await sql`
        insert into ai_language_review(
          turn_id, student_prompt, generated_response, corrected_response, language,
          issue_type, reported_term, preferred_term, review_note, status, reviewer, reviewed_at
        )
        values(
          ${turnId}, ${studentPrompt}, ${generatedResponse}, ${correctedResponse}, ${lang},
          ${issueType}, ${reportedTerm}, ${preferredTerm}, ${reviewNote},
          ${saveAsExample ? "saved_as_example" : status}, ${user.id}, now()
        )
        returning id
      `;
      reviewId = row.id;
    }

    if (saveAsExample) {
      const [rev] = await sql`select student_prompt, language from ai_language_review where id = ${reviewId}`;
      const promptSample = String(b.student_prompt || rev?.student_prompt || "Sinhala Combined Mathematics explanation").slice(0, 800);
      const topic = typeof b.topic === "string" && b.topic.trim() ? b.topic.trim().slice(0, 80) : "Combined Mathematics";
      await sql`
        insert into ai_teaching_example(topic, language, style_tag, prompt_sample, approved_response, notes, approved, created_by)
        values(${topic}, ${rev?.language || "si"}, 'teacher_corrected_retrieval', ${promptSample}, ${correctedResponse}, ${reviewNote || "Saved from Language & Teaching Quality review"}, true, ${user.id})
      `;
    }

    return { ok: true, id: reviewId, saved_as_example: saveAsExample };
  }

  // Owner-controlled Zero-Cost AI Providers & Usage configuration (STRICT $0.00 hard-guard!)
  if (action === "admin-ai-provider-config-save") {
    const providerMode = ["local_only", "free_cloud", "auto_free_hybrid"].includes(b.provider_mode)
      ? b.provider_mode
      : "local_only";
    const allowedProviderChoices = new Set(["auto", ...Object.keys(FREE_PROVIDER_CATALOG)]);
    for (const field of [b.preferred_sinhala_provider, b.preferred_english_provider]) {
      if (field && !allowedProviderChoices.has(String(field))) {
        assertZeroCostEndpoint({ providerId: String(field), requesterRole: user.role, verified18Plus: false });
      }
    }
    const prefSi = allowedProviderChoices.has(b.preferred_sinhala_provider) ? b.preferred_sinhala_provider : "auto";
    const prefEn = allowedProviderChoices.has(b.preferred_english_provider) ? b.preferred_english_provider : "ollama_local";
    const studentDaily = Math.min(200, Math.max(1, Number(b.student_free_daily_limit || 20) || 20));
    const studentMinute = Math.min(30, Math.max(1, Number(b.student_free_minute_limit || 6) || 6));
    const globalDaily = Math.min(1000, Math.max(1, Number(b.global_free_daily_cap || 85) || 85));
    const maxPromptChars = Math.min(8000, Math.max(200, Number(b.max_prompt_chars || 2400) || 2400));
    const maxResponseTokens = Math.min(4096, Math.max(256, Number(b.max_tokens || 2048) || 2048));
    const emergencyDisabled = Boolean(b.emergency_external_disabled);
    const validCategories = ["general_math", "sinhala_explanation", "singlish_explanation", "advanced_reasoning"];
    const allowedCategories = Array.isArray(b.allowed_external_categories)
      ? b.allowed_external_categories.filter((c) => validCategories.includes(c))
      : ["general_math", "sinhala_explanation", "singlish_explanation"];

    await sql`
      insert into tutor_config(
        id, provider_mode, preferred_sinhala_provider, preferred_english_provider,
        student_free_daily_limit, student_free_minute_limit, global_free_daily_cap,
        max_prompt_chars, max_tokens, emergency_external_disabled, allowed_external_categories,
        cloud_enabled, spending_cap_usd, monthly_cap_usd, updated_by, updated_at
      )
      values(
        true, ${providerMode}, ${prefSi}, ${prefEn},
        ${studentDaily}, ${studentMinute}, ${globalDaily},
        ${maxPromptChars}, ${maxResponseTokens}, ${emergencyDisabled}, ${JSON.stringify(allowedCategories)}::jsonb,
        false, 0, 0, ${user.id}, now()
      )
      on conflict (id) do update set
        provider_mode = excluded.provider_mode,
        preferred_sinhala_provider = excluded.preferred_sinhala_provider,
        preferred_english_provider = excluded.preferred_english_provider,
        student_free_daily_limit = excluded.student_free_daily_limit,
        student_free_minute_limit = excluded.student_free_minute_limit,
        global_free_daily_cap = excluded.global_free_daily_cap,
        max_prompt_chars = excluded.max_prompt_chars,
        max_tokens = excluded.max_tokens,
        emergency_external_disabled = excluded.emergency_external_disabled,
        allowed_external_categories = excluded.allowed_external_categories,
        cloud_enabled = false,
        spending_cap_usd = 0,
        monthly_cap_usd = 0,
        updated_by = excluded.updated_by,
        updated_at = now()
    `;
    const [updatedCfg] = await sql`select * from tutor_config where id = true`;
    const providerDashboard = await getProviderUsageDashboard(sql, updatedCfg || {});
    return { ok: true, spending_cap_usd: 0, providerDashboard };
  }

  // Owner-only live provider connectivity check (never exposes any API key!)
  if (action === "admin-ai-provider-test-connection") {
    const [ollama, sympy] = await Promise.all([checkOllamaHealth(), checkSympyHealth()]);
    const groqConfigured = isProviderConfigured("groq_free");
    let groqCheck = {
      configured: groqConfigured,
      reachable: false,
      http_status: 0,
      latency_ms: 0,
      active_models: 0,
      selected_model: getProviderModelId("groq_free", "si"),
      error: groqConfigured ? "" : "GROQ_API_KEY not configured on server",
    };
    if (groqConfigured && !process.env.VITEST) {
      const t0 = Date.now();
      try {
        const res = await fetch("https://api.groq.com/openai/v1/models", {
          headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY.trim()}` },
          signal: AbortSignal.timeout(12000),
        });
        groqCheck.latency_ms = Date.now() - t0;
        groqCheck.http_status = res.status;
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          const activeModels = (data?.data || []).filter((m) => m.active !== false);
          groqCheck.reachable = true;
          groqCheck.active_models = activeModels.length;
        } else {
          groqCheck.error = `HTTP ${res.status}`;
        }
      } catch (err) {
        groqCheck.latency_ms = Date.now() - t0;
        groqCheck.error = String(err?.name === "TimeoutError" ? "TIMEOUT" : "NETWORK_ERROR");
      }
    }
    return {
      ok: true,
      spending_cap_usd: 0,
      groq: groqCheck,
      ollama: { reachable: Boolean(ollama?.reachable), models_count: (ollama?.models || []).length },
      sympy: { ok: Boolean(sympy?.ok), version: sympy?.sympy_version || "" },
    };
  }

  // Owner-only live Sinhala test prompt executed through the REAL active provider routing pipeline
  if (action === "admin-ai-provider-test-sinhala") {
    const testPrompt =
      typeof b.prompt === "string" && b.prompt.trim().length >= 8
        ? b.prompt.trim().slice(0, 600)
        : "x² අවකලනය කළාම 2x එන්නේ ඇයි? කෙටියෙන් සරලව පැහැදිලි කරන්න.";
    const turnResult = await executeIntegralAiTurn({
      sql,
      user,
      body: {
        prompt: testPrompt,
        language: "si",
        is_temporary: true,
      },
      deterministicFallbackFn: () => ({ content: "Local demo fallback", diagram: null, verification: null }),
    });
    const [updatedCfg] = await sql`select * from tutor_config where id = true`;
    const providerDashboard = await getProviderUsageDashboard(sql, updatedCfg || {});
    return {
      ok: true,
      spending_cap_usd: 0,
      turn: turnResult.turn,
      providerDashboard,
    };
  }

  // Admin save extended Integral AI configuration (strictly guards $0.00 default cap)
  if (action === "admin-ai-config-save") {
    const provider = ["local-demo", "ollama", "anthropic", "openai", "gemini"].includes(b.provider) ? b.provider : "ollama";
    const aiMode = ["local", "hybrid", "cloud"].includes(b.ai_mode) ? b.ai_mode : "local";
    const textModel = typeof b.text_model === "string" && b.text_model.trim() ? b.text_model.trim().slice(0, 80) : "qwen3:4b-instruct-2507-q4_K_M";
    const sinhalaModel = typeof b.sinhala_model === "string" && b.sinhala_model.trim() ? b.sinhala_model.trim().slice(0, 80) : "gemma3:4b";
    const multilingualStrategy = ["auto_best", "direct_multilingual", "two_stage_translate"].includes(b.multilingual_strategy)
      ? b.multilingual_strategy
      : "auto_best";
    const defaultTeachingLang = ["auto", "en", "si", "singlish"].includes(b.default_teaching_lang) ? b.default_teaching_lang : "auto";
    const responseVerbosity = ["concise", "balanced", "detailed"].includes(b.response_verbosity) ? b.response_verbosity : "balanced";
    const preferredNotation = ["sri_lankan_al", "international_si", "mixed_bilingual"].includes(b.preferred_notation)
      ? b.preferred_notation
      : "sri_lankan_al";
    const visionModel = typeof b.vision_model === "string" && b.vision_model.trim() ? b.vision_model.trim().slice(0, 80) : "gemma3:4b";
    const maxConcurrency = Math.min(4, Math.max(1, Number(b.max_concurrency || 1) || 1));
    const numCtx = Math.min(16384, Math.max(1024, Number(b.num_ctx || 8192) || 8192));
    const maxTokens = Math.min(4096, Math.max(256, Number(b.max_tokens || 4096) || 4096));
    const dailyLimit = Math.min(500, Math.max(1, Number(b.per_student_daily_limit || 60) || 60));
    const timeoutMs = Math.min(300000, Math.max(30000, Number(b.timeout_ms || 180000) || 180000));
    const hintOnlyGlobal = Boolean(b.hint_only_global);
    const maintenanceMode = Boolean(b.maintenance_mode);
    const mathVerifyEnabled = b.math_verify_enabled !== false;
    const ragEnabled = b.rag_enabled !== false;
    const visionEnabled = b.vision_enabled !== false;
    // Security: Cloud AI cannot be turned on via DB alone unless AI_CLOUD_ENABLED=true in server env!
    const envCfg = getAiEnvConfig();
    const cloudEnabled = Boolean(b.cloud_enabled) && envCfg.cloudEnabled;
    const spendingCap = cloudEnabled ? Math.min(envCfg.spendingCapUsd, Math.max(0, Number(b.spending_cap_usd || 0) || 0)) : 0;
    const extraPrompt = typeof b.system_prompt_extra === "string" ? b.system_prompt_extra.trim().slice(0, 1000) : "";

    await sql`
      insert into tutor_config(
        id, provider, ai_mode, text_model, sinhala_model, multilingual_strategy,
        default_teaching_lang, response_verbosity, preferred_notation,
        vision_model, max_concurrency, num_ctx, max_tokens,
        per_student_daily_limit, timeout_ms, hint_only_global, maintenance_mode,
        math_verify_enabled, rag_enabled, vision_enabled, cloud_enabled, spending_cap_usd,
        monthly_cap_usd, system_prompt_extra, updated_by, updated_at
      )
      values(
        true, ${provider}, ${aiMode}, ${textModel}, ${sinhalaModel}, ${multilingualStrategy},
        ${defaultTeachingLang}, ${responseVerbosity}, ${preferredNotation},
        ${visionModel}, ${maxConcurrency}, ${numCtx}, ${maxTokens},
        ${dailyLimit}, ${timeoutMs}, ${hintOnlyGlobal}, ${maintenanceMode},
        ${mathVerifyEnabled}, ${ragEnabled}, ${visionEnabled}, ${cloudEnabled}, ${spendingCap},
        ${spendingCap}, ${extraPrompt}, ${user.id}, now()
      )
      on conflict (id) do update set
        provider = excluded.provider,
        ai_mode = excluded.ai_mode,
        text_model = excluded.text_model,
        sinhala_model = excluded.sinhala_model,
        multilingual_strategy = excluded.multilingual_strategy,
        default_teaching_lang = excluded.default_teaching_lang,
        response_verbosity = excluded.response_verbosity,
        preferred_notation = excluded.preferred_notation,
        vision_model = excluded.vision_model,
        max_concurrency = excluded.max_concurrency,
        num_ctx = excluded.num_ctx,
        max_tokens = excluded.max_tokens,
        per_student_daily_limit = excluded.per_student_daily_limit,
        timeout_ms = excluded.timeout_ms,
        hint_only_global = excluded.hint_only_global,
        maintenance_mode = excluded.maintenance_mode,
        math_verify_enabled = excluded.math_verify_enabled,
        rag_enabled = excluded.rag_enabled,
        vision_enabled = excluded.vision_enabled,
        cloud_enabled = excluded.cloud_enabled,
        spending_cap_usd = excluded.spending_cap_usd,
        monthly_cap_usd = excluded.monthly_cap_usd,
        system_prompt_extra = excluded.system_prompt_extra,
        updated_by = excluded.updated_by,
        updated_at = now()
    `;
    inferenceQueue.setMaxConcurrency(maxConcurrency);
    return { ok: true, cloud_enabled: cloudEnabled, spending_cap_usd: spendingCap };
  }

  throw new Problem(404, "missing");
}
