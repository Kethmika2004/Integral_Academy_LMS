// Sprint 03.4B.1 — Intelligent Zero-Cost Privacy-Aware AI Request Router & PII Sanitizer
// Enforces hard privacy boundaries:
// - NEVER sends private teaching documents, restricted classroom materials, student handwriting/images,
//   active exams/live Question of the Day, or student PII (ID, name, phone, school, email, marks, slips) externally.
// - NEVER automatically routes private content externally even if a local model fails.
// - NEVER selects paid endpoints or routes under-18 students to Gemini Free Tier (18+ owner/staff eval only).

import { FREE_PROVIDER_CATALOG, isProviderConfigured } from "./ai-free-providers.mjs";
import { checkFreeProviderQuota } from "./ai-quota.mjs";

// Strip student PII before ANY permitted anonymized external free-tier request
export function sanitizeExternalPrompt(text, studentProfile = null) {
  let out = String(text || "");
  // Strip Integral Academy Student/Staff IDs (e.g. IA-2027-0001, IA-ADMIN-...)
  out = out.replace(/\bIA-[A-Z0-9-]{4,20}\b/gi, "[STUDENT_ID]");
  // Strip email addresses
  out = out.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[EMAIL]");
  // Strip Sri Lankan phone numbers (+94 7x / 07x)
  out = out.replace(/(?:\+?94[\s-]?)?0?7\d[\s-]?\d{3}[\s-]?\d{4}\b/g, "[PHONE]");
  // Strip NIC numbers (old 9-digit+V/X or 12-digit)
  out = out.replace(/\b(?:\d{9}[VX]|\d{12})\b/gi, "[ID_NUMBER]");
  // Strip explicit student name / school if provided
  if (studentProfile?.name && String(studentProfile.name).trim().length >= 3) {
    const escaped = String(studentProfile.name).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(escaped, "gi"), "[STUDENT]");
  }
  if (studentProfile?.school && String(studentProfile.school).trim().length >= 4) {
    const escaped = String(studentProfile.school).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(escaped, "gi"), "[SCHOOL]");
  }
  return out.trim();
}

export function sanitizeExternalMessages(messages, studentProfile = null) {
  return (messages || []).map((m) => ({
    role: m.role,
    content: sanitizeExternalPrompt(m.content, studentProfile),
  }));
}

// Classify request sensitivity & category so private/restricted content NEVER leaves the local server
export function classifyRequestSensitivity({
  hasAttachment = false,
  ragChunks = [],
  postContext = null,
  integrityGuard = null,
  responseLang = "en",
  detectedInput = "en",
  intent = "math_problem",
  explicitPrivate = false,
}) {
  if (explicitPrivate) {
    return {
      allowExternal: false,
      sensitivity: "private_document",
      category: "private_document",
      reason: "Marked private — strictly local processing only.",
    };
  }
  if (hasAttachment) {
    return {
      allowExternal: false,
      sensitivity: "student_attachment",
      category: "student_handwriting",
      reason: "Uploaded student images/handwriting stay strictly local.",
    };
  }
  if (integrityGuard?.guarded) {
    return {
      allowExternal: false,
      sensitivity: "active_exam",
      category: "active_exam",
      reason: "Active examination / live Question of the Day stays strictly local.",
    };
  }
  const hasPrivateRag = (ragChunks || []).some(
    (c) => c?.visibility && c.visibility !== "public" && c.visibility !== "approved_public",
  );
  if (hasPrivateRag) {
    return {
      allowExternal: false,
      sensitivity: "restricted_classroom",
      category: "restricted_classroom",
      reason: "Private/batch teaching documents stay strictly local by default.",
    };
  }
  if (postContext && postContext.visibility && postContext.visibility !== "public") {
    return {
      allowExternal: false,
      sensitivity: "restricted_classroom",
      category: "restricted_classroom",
      reason: "Private class forum post stays strictly local.",
    };
  }

  let category = "general_math";
  if (responseLang === "si" || detectedInput === "si") category = "sinhala_explanation";
  else if (responseLang === "singlish" || detectedInput === "singlish") category = "singlish_explanation";
  else if (intent === "study_guidance" || intent === "conceptual") category = "general_math";

  return {
    allowExternal: true,
    sensitivity: "public_general",
    category,
    reason: "Non-private general Combined Mathematics question.",
  };
}

// Select optimal $0.00 provider route honoring privacy, age (18+ Gemini restriction), quota, and fallback rules
export async function selectZeroCostRoute(
  sql,
  {
    cfg = {},
    providerModeOverride = null,
    responseLang = "en",
    detectedInput = "en",
    intent = "math_problem",
    sensitivity = null,
    userRole = "student",
    verified18Plus = false,
    studentExternalConsent = false,
    accountId = null,
    explicitProvider = null,
  },
) {
  const mode = String(providerModeOverride || cfg?.provider_mode || process.env.AI_PROVIDER_MODE || "local_only")
    .trim()
    .toLowerCase();

  // Hard rule 1: Local Only mode or emergency external disable switch
  if (mode === "local_only" || cfg?.emergency_external_disabled === true) {
    return {
      target: "ollama_local",
      candidates: ["ollama_local"],
      externalPermitted: false,
      routeReason: cfg?.emergency_external_disabled ? "emergency_external_disabled" : "local_only_mode",
    };
  }

  // Hard rule 2: Private / restricted / handwriting / active exam content NEVER routes externally
  if (sensitivity && sensitivity.allowExternal === false) {
    return {
      target: "ollama_local",
      candidates: ["ollama_local"],
      externalPermitted: false,
      routeReason: `privacy_local_only:${sensitivity.sensitivity}`,
    };
  }

  // Hard rule 3: Category allowlist configured by owner
  const allowedCategories = Array.isArray(cfg?.allowed_external_categories)
    ? cfg.allowed_external_categories
    : ["general_math", "sinhala_explanation", "singlish_explanation"];
  if (sensitivity?.category && !allowedCategories.includes(sensitivity.category)) {
    return {
      target: "ollama_local",
      candidates: ["ollama_local"],
      externalPermitted: false,
      routeReason: `category_restricted_local:${sensitivity.category}`,
    };
  }

  // Hard rule 4: Student disclosure / consent required before external processing (owner/admin/staff benchmarking exempt)
  const isStaff = ["owner", "admin", "staff"].includes(userRole);
  if (!isStaff && !studentExternalConsent) {
    return {
      target: "ollama_local",
      candidates: ["ollama_local"],
      externalPermitted: false,
      routeReason: "student_external_consent_not_granted",
    };
  }

  // Build ordered free candidate list based on language & owner preferences
  const isSinhalaOrSinglish =
    responseLang === "si" || responseLang === "singlish" || responseLang === "both" || detectedInput === "si" || detectedInput === "singlish";

  // In auto_free_hybrid, simple English greetings stay local to conserve free daily quota!
  if (mode === "auto_free_hybrid" && intent === "greeting" && !isSinhalaOrSinglish) {
    return {
      target: "ollama_local",
      candidates: ["ollama_local"],
      externalPermitted: false,
      routeReason: "conserve_free_quota_for_greeting",
    };
  }

  // In auto_free_hybrid, if owner prefers local for English, route English locally and save free cloud for Sinhala/Singlish!
  const prefEn = cfg?.preferred_english_provider || "ollama_local";
  const prefSi = cfg?.preferred_sinhala_provider || "auto";

  if (mode === "auto_free_hybrid" && !isSinhalaOrSinglish && prefEn === "ollama_local" && !explicitProvider) {
    return {
      target: "ollama_local",
      candidates: ["ollama_local"],
      externalPermitted: false,
      routeReason: "english_local_preferred",
    };
  }

  const rawCandidates = [];
  if (explicitProvider && FREE_PROVIDER_CATALOG[explicitProvider]) {
    rawCandidates.push(explicitProvider);
  }
  if (isSinhalaOrSinglish && prefSi && prefSi !== "auto" && FREE_PROVIDER_CATALOG[prefSi]) {
    rawCandidates.push(prefSi);
  }
  if (!isSinhalaOrSinglish && prefEn && prefEn !== "auto" && FREE_PROVIDER_CATALOG[prefEn]) {
    rawCandidates.push(prefEn);
  }
  // Recommended $0.00 student-safe free cloud order: GroqCloud Free -> OpenRouter :free -> Cloudflare Workers AI Free
  rawCandidates.push("groq_free", "openrouter_free", "cloudflare_free");
  // Gemini Free Tier ONLY eligible for verified 18+ owner/staff evaluation
  if (isStaff && verified18Plus && process.env.AI_GEMINI_EVAL_ONLY_18PLUS !== "false") {
    rawCandidates.push("gemini_free_eval");
  }

  const uniqueCandidates = [...new Set(rawCandidates)].filter((id) => id !== "ollama_local");
  const eligible = [];
  const skipped = [];

  for (const pid of uniqueCandidates) {
    const spec = FREE_PROVIDER_CATALOG[pid];
    if (!spec) continue;
    // Age & Terms check:
    // - gemini_free_eval: strictly 18+ owner/staff evaluation ONLY
    // - groq_free (allowUnder18=false per Groq 18+ Services Agreement): owner/admin/staff benchmark OR verified 18+ consented adult only; minors stay strictly local!
    if (pid === "gemini_free_eval" && !(isStaff && verified18Plus)) {
      skipped.push({ provider: pid, reason: "age_restricted_18plus" });
      continue;
    }
    if (!spec.allowUnder18 && !(isStaff || verified18Plus)) {
      skipped.push({ provider: pid, reason: "age_restricted_18plus" });
      continue;
    }
    if (!isProviderConfigured(pid)) {
      skipped.push({ provider: pid, reason: "not_configured" });
      continue;
    }
    const quota = await checkFreeProviderQuota(sql, { providerId: pid, accountId, cfg, userRole });
    if (!quota.allowed) {
      skipped.push({ provider: pid, reason: quota.reason });
      continue;
    }
    eligible.push(pid);
  }

  if (eligible.length === 0) {
    return {
      target: "ollama_local",
      candidates: ["ollama_local"],
      externalPermitted: false,
      routeReason: skipped.length
        ? `fallback_local_after:${skipped.map((s) => `${s.provider}=${s.reason}`).join(",")}`
        : "no_free_cloud_configured",
      skipped,
    };
  }

  // Always keep ollama_local as the final zero-cost offline fallback
  return {
    target: eligible[0],
    candidates: [...eligible, "ollama_local"],
    externalPermitted: true,
    routeReason: `free_cloud_selected:${eligible[0]}`,
    skipped,
  };
}
