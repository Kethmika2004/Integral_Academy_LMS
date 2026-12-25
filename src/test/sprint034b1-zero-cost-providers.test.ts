// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, afterEach } from "vitest";
import { runBackup } from "../../scripts/backup.mjs";
import { database } from "../../server/local.mjs";
import { migrate } from "../../server/migrate.mjs";
import { passwordHash } from "../../server/security.mjs";
// @ts-expect-error plain ESM server module
import { integralAiAction } from "../../server/tutor-ai.mjs";
// @ts-expect-error plain ESM server module
import { assertZeroCostEndpoint, generateWithFreeProvider, getConfiguredFreeProvidersStatus, isValidFreeOpenRouterModel } from "../../server/ai-free-providers.mjs";
// @ts-expect-error plain ESM server module
import { checkFreeProviderQuota, clearQuotaBackoffCache, getProviderUsageDashboard, recordProviderExecution, setProviderBackoff } from "../../server/ai-quota.mjs";
// @ts-expect-error plain ESM server module
import { classifyRequestSensitivity, sanitizeExternalPrompt, selectZeroCostRoute } from "../../server/ai-router.mjs";
// @ts-expect-error plain ESM server module
import { detectConversationIntent, normalizeSinglishForMath } from "../../server/ai-language.mjs";
// @ts-expect-error plain ESM server module
import { recognizeEducationalIntent } from "../../server/ai-singlish.mjs";
// @ts-expect-error plain ESM server module
import { validateMultilingualResponse } from "../../server/ai-language-quality.mjs";
// @ts-expect-error plain ESM server module
import { applySriLankanMathTerminology } from "../../server/ai-translate-bridge.mjs";
// @ts-expect-error plain ESM server module
import { computeStructuredMathTools } from "../../server/ai-math-bridge.mjs";

const savedEnv = { ...process.env };

afterEach(() => {
  process.env = { ...savedEnv };
  clearQuotaBackoffCache();
});

describe("Sprint 03.4B.1 — Zero-Cost ($0.00) Free Providers, Privacy Router, Quota Manager & Sinhala Repairs", () => {
  it("hard-blocks paid providers, non-:free OpenRouter slugs, Cerebras trials, and under-18 Gemini API calls", () => {
    for (const paid of ["openai", "anthropic", "cerebras", "vertex", "gemini_paid"]) {
      expect(() => assertZeroCostEndpoint({ providerId: paid, requesterRole: "student" })).toThrow(/Zero-cost policy violation/i);
    }

    expect(isValidFreeOpenRouterModel("google/gemma-3-27b-it:free")).toBe(true);
    expect(isValidFreeOpenRouterModel("openrouter/free")).toBe(true);
    expect(isValidFreeOpenRouterModel("openai/gpt-4o")).toBe(false);
    expect(() =>
      assertZeroCostEndpoint({ providerId: "openrouter_free", modelId: "openai/gpt-4o", requesterRole: "student" }),
    ).toThrow(/:free/i);

    // Gemini Free Tier is strictly 18+ owner/staff evaluation ONLY
    expect(() =>
      assertZeroCostEndpoint({ providerId: "gemini_free_eval", requesterRole: "student", verified18Plus: false }),
    ).toThrow(/18\+/i);
    expect(() =>
      assertZeroCostEndpoint({ providerId: "gemini_free_eval", requesterRole: "owner", verified18Plus: true }),
    ).not.toThrow();

    // Status payload never leaks API keys
    process.env["GROQ_API_KEY"] = "gsk_secret_should_never_leak_12345";
    const status = getConfiguredFreeProvidersStatus() as Array<{ id: string; configured: boolean; cost_usd: number; requires_payment_method: boolean }>;
    expect(JSON.stringify(status)).not.toContain("gsk_secret");
    const groq = status.find((p) => p.id === "groq_free");
    expect(groq?.configured).toBe(true);
    expect(groq?.cost_usd).toBe(0);
    expect(groq?.requires_payment_method).toBe(false);
  });

  it("strips student PII and enforces strict local-only routing for private docs, handwriting, active exams, and unconsented students", async () => {
    const cleaned = sanitizeExternalPrompt(
      "Hi I am Kasun Perera (IA-2027-0042) from Royal College, email kasun@school.lk, phone +94 75 200 2072, NIC 200412345678. Explain Newton's first law.",
      { name: "Kasun Perera", school: "Royal College" },
    );
    expect(cleaned).not.toContain("Kasun Perera");
    expect(cleaned).not.toContain("IA-2027-0042");
    expect(cleaned).not.toContain("Royal College");
    expect(cleaned).not.toContain("kasun@school.lk");
    expect(cleaned).not.toContain("200 2072");
    expect(cleaned).not.toContain("200412345678");
    expect(cleaned).toContain("Newton's first law");

    // Sensitivity hard boundaries
    expect(classifyRequestSensitivity({ hasAttachment: true }).allowExternal).toBe(false);
    expect(classifyRequestSensitivity({ integrityGuard: { guarded: true } }).allowExternal).toBe(false);
    expect(classifyRequestSensitivity({ ragChunks: [{ visibility: "course_month" }] }).allowExternal).toBe(false);
    expect(classifyRequestSensitivity({ explicitPrivate: true }).allowExternal).toBe(false);

    // Even when Groq key is set and mode is auto_free_hybrid:
    process.env["GROQ_API_KEY"] = "gsk_test_only";
    const cfg = { provider_mode: "auto_free_hybrid", emergency_external_disabled: false };

    // Unconsented student -> strictly local
    const noConsent = await selectZeroCostRoute(null, {
      cfg,
      responseLang: "si",
      sensitivity: { allowExternal: true, category: "sinhala_explanation", sensitivity: "public_general" },
      userRole: "student",
      studentExternalConsent: false,
    });
    expect(noConsent.target).toBe("ollama_local");
    expect(noConsent.externalPermitted).toBe(false);

    // Private document -> strictly local even WITH student consent
    const privDoc = await selectZeroCostRoute(null, {
      cfg,
      responseLang: "si",
      sensitivity: { allowExternal: false, category: "restricted_classroom", sensitivity: "restricted_classroom" },
      userRole: "student",
      studentExternalConsent: true,
    });
    expect(privDoc.target).toBe("ollama_local");
    expect(privDoc.externalPermitted).toBe(false);

    // Unverified / minor student -> stays strictly local on Groq (Groq Services Agreement requires 18+)
    const minorStudent = await selectZeroCostRoute(null, {
      cfg,
      responseLang: "si",
      sensitivity: { allowExternal: true, category: "sinhala_explanation", sensitivity: "public_general" },
      userRole: "student",
      studentExternalConsent: true,
      verified18Plus: false,
    });
    expect(minorStudent.target).toBe("ollama_local");
    expect(minorStudent.externalPermitted).toBe(false);

    // Owner benchmark OR verified 18+ consented adult general Sinhala question -> routes to Groq Free with local Ollama fallback
    const okHybrid = await selectZeroCostRoute(null, {
      cfg,
      responseLang: "si",
      sensitivity: { allowExternal: true, category: "sinhala_explanation", sensitivity: "public_general" },
      userRole: "owner",
      studentExternalConsent: true,
    });
    expect(okHybrid.target).toBe("groq_free");
    expect(okHybrid.candidates).toEqual(["groq_free", "ollama_local"]);
    expect(okHybrid.externalPermitted).toBe(true);

    // Emergency kill-switch -> immediately forces local_only
    const emergency = await selectZeroCostRoute(null, {
      cfg: { ...cfg, emergency_external_disabled: true },
      responseLang: "si",
      sensitivity: { allowExternal: true, category: "sinhala_explanation", sensitivity: "public_general" },
      userRole: "student",
      studentExternalConsent: true,
    });
    expect(emergency.target).toBe("ollama_local");
    expect(emergency.externalPermitted).toBe(false);
  });

  it("handles HTTP 429 rate-limits, invalid 401 credentials, network failures, and automatic fallback to local offline stack", async () => {
    process.env["GROQ_API_KEY"] = "gsk_bad_or_limited";

    // 1. HTTP 429 rate-limit response
    const mock429 = async () =>
      new Response("rate limited", { status: 429, headers: { "retry-after": "30" } });
    await expect(
      generateWithFreeProvider({
        providerId: "groq_free",
        messages: [{ role: "user", content: "Explain inertia" }],
        requesterRole: "owner",
        fetchImpl: mock429,
      }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED_429", retryAfterMs: 30000 });

    // Backoff immediately prevents hammering the provider and falls back to local!
    setProviderBackoff("groq_free", 30000);
    const quotaDuringBackoff = await checkFreeProviderQuota(null, { providerId: "groq_free" });
    expect(quotaDuringBackoff.allowed).toBe(false);
    expect(quotaDuringBackoff.reason).toBe("rate_limit_backoff");

    const fallbackRoute = await selectZeroCostRoute(null, {
      cfg: { provider_mode: "auto_free_hybrid" },
      responseLang: "si",
      sensitivity: { allowExternal: true, category: "sinhala_explanation", sensitivity: "public_general" },
      userRole: "owner",
      studentExternalConsent: true,
    });
    expect(fallbackRoute.target).toBe("ollama_local");

    // 2. Invalid credentials (401) without leaking API key
    const mock401 = async () => new Response("Unauthorized Bearer gsk_bad_or_limited", { status: 401 });
    await expect(
      generateWithFreeProvider({
        providerId: "groq_free",
        messages: [{ role: "user", content: "Hello" }],
        requesterRole: "owner",
        fetchImpl: mock401,
      }),
    ).rejects.toMatchObject({ code: "AUTH_ERROR" });

    // 3. Network interruption
    const mockNetErr = async () => {
      throw new Error("ECONNRESET with Bearer gsk_bad_or_limited");
    };
    await expect(
      generateWithFreeProvider({
        providerId: "groq_free",
        messages: [{ role: "user", content: "Hello" }],
        requesterRole: "owner",
        maxRetries: 0,
        fetchImpl: mockNetErr,
      }),
    ).rejects.toMatchObject({ code: "NETWORK_ERROR" });
  });

  it("repairs Section 6 Sinhala/Singlish understanding failures and generates accurate graphs for Tests 01, 03, and 08", async () => {
    // Failure 1: "balayak" means force, NEVER dog/cat
    const normBus = normalizeSinglishForMath(
      "Sir api bus ekaka yanakota bus eka ekapara brake gahuwama api issarahata wisi wenawane. Ethakota apiwa issarahata thallu karana balayak thiyenawada?",
    );
    expect(normBus.toLowerCase()).toContain("forward pushing force");
    expect(normBus.toLowerCase()).toContain("thrown forward");
    expect(normBus.toLowerCase()).toContain("brakes suddenly");

    // Quality gate catches බල්ලෙක්/බළලෙක් and කඳු mistranslations
    const badAnimal = validateMultilingualResponse({
      text: "බස් රථය තිරිංග ගහන විට අපිව ඉස්සරහට තල්ලු කරන බල්ලෙක් හෝ බළලෙක් නැත.",
      targetLang: "si",
    });
    expect(badAnimal.ok).toBe(false);
    expect((badAnimal.issues as Array<{ code: string }>).some((i) => i.code === "wrong_term_animal_for_force")).toBe(true);

    const badHill = validateMultilingualResponse({
      text: "වක්‍රයේ ස්පර්ශකයේ කඳු 2x වේ.",
      targetLang: "si",
    });
    expect(badHill.ok).toBe(false);
    expect((badHill.issues as Array<{ code: string }>).some((i) => i.code === "wrong_term_kandu_for_gradient")).toBe(true);

    // Post-alignment fixes generic literalisms cleanly
    const fixed = applySriLankanMathTerminology(
      "මෙහි බල්ලෙක් නැත; ශ්‍රිතයේ කඳු සහ කාර්යයන් බලන්න.",
      "There is no force here; check the gradient of the function.",
    );
    expect(fixed).not.toContain("බල්ලෙක්");
    expect(fixed).not.toContain("කඳු");
    expect(fixed).not.toContain("කාර්යයන්");
    expect(fixed).toContain("අනුක්‍රමණය");

    // Natural conversation (TEST 05) -> study_guidance intent
    expect(
      detectConversationIntent("Sir mata maths epa wela thiyenne. Kochchara practice karath ganan hadaganna ba. Mama mokakda karanna one?"),
    ).toBe("study_guidance");

    // Context follow-up (TEST 06)
    const follow = recognizeEducationalIntent("Dan mulin karapu gana mata Sinhala walin ketiyen pahadili karanna.");
    expect(follow.isLanguageSwitchFollowup).toBe(true);
    expect(follow.styleFlags.concise).toBe(true);

    // Accurate graphs for TEST 01 (y = x² + tangent), TEST 03 (upward & downward Δ < 0 parabolas), and TEST 08 (vertical circle)
    const t1Tools = await computeStructuredMathTools(
      "Api differentiation karaddi x² wala derivative eka 2x kiyala dannawa. First principles walin pahadili karala graph ekakin pennanna.",
      { lang: "si" },
    );
    expect(t1Tools.diagram?.kind).toBe("dynamic_graph");
    expect(t1Tools.diagram?.curves?.length).toBeGreaterThanOrEqual(2);

    const t3Tools = await computeStructuredMathTools(
      "ද්විඝාත සමීකරණයක විවේචකය ඍණ වූ විට තාත්වික මූල නොලැබෙන්නේ ඇයි? ප්‍රස්තාරයක් සහ වර්ග පූර්ණ කිරීමේ ක්‍රමය භාවිත කරමින් පැහැදිලි කරන්න.",
      { lang: "si" },
    );
    expect(t3Tools.diagram?.kind).toBe("dynamic_graph");
    expect(t3Tools.diagram?.curves?.length).toBe(2);

    const t8Tools = await computeStructuredMathTools(
      "Explain in Sinhala why a particle attached to a string can leave its vertical circular path with a diagram.",
      { lang: "si" },
    );
    expect(t8Tools.diagram?.kind).toBe("vertical_circle_diagram");
  });

  it("persists v27 provider usage, student consent, owner zero-cost policy, RBAC, and backup/restore coverage", async () => {
    await migrate();
    const sql = database();
    const [origCfg] = await sql`
      select provider_mode, preferred_sinhala_provider, preferred_english_provider,
             student_free_daily_limit, student_free_minute_limit, global_free_daily_cap,
             max_prompt_chars, max_tokens, emergency_external_disabled, allowed_external_categories,
             updated_by, updated_at
      from tutor_config where id = true
    `;
    try {
      const pw = await passwordHash("ProviderTest#2026");
      const [owner] = await sql`
        insert into account(login, role, name, email, password, verified, secret)
        values('IA-PROV-OWNER', 'owner', 'Provider Owner', 'prov-owner@integral.local', ${pw}, true, '')
        on conflict (login) do update set role = 'owner'
        returning id, login, role, name
      `;
      const [student] = await sql`
        insert into account(login, role, name, email, password, verified, secret)
        values('IA-PROV-STU', 'student', 'Provider Student', 'prov-stu@integral.local', ${pw}, true, '')
        on conflict (login) do update set role = 'student'
        returning id, login, role, name
      `;

      // Student cannot save admin provider config (403)
      await expect(
        integralAiAction(sql, "admin-ai-provider-config-save", { provider_mode: "auto_free_hybrid" }, student, {}),
      ).rejects.toMatchObject({ status: 403 });

      // Owner cannot select paid provider
      await expect(
        integralAiAction(sql, "admin-ai-provider-config-save", { preferred_sinhala_provider: "openai" }, owner, {}),
      ).rejects.toMatchObject({ code: "PAID_PROVIDER_BLOCKED" });

      // Owner saves zero-cost Free Hybrid config & enforces $0.00 cap
      const saved = await integralAiAction(
        sql,
        "admin-ai-provider-config-save",
        {
          provider_mode: "auto_free_hybrid",
          preferred_sinhala_provider: "groq_free",
          preferred_english_provider: "ollama_local",
          student_free_daily_limit: 15,
          student_free_minute_limit: 5,
          global_free_daily_cap: 75,
          emergency_external_disabled: false,
          allowed_external_categories: ["general_math", "sinhala_explanation"],
        },
        owner,
        {},
      );
      expect(saved.ok).toBe(true);
      expect(saved.spending_cap_usd).toBe(0);
      expect(saved.providerDashboard.provider_mode).toBe("auto_free_hybrid");
      expect(saved.providerDashboard.monetary_expenditure_usd).toBe(0);

      // Student saves external consent
      const c1 = await integralAiAction(sql, "tutor-external-consent-save", { consented: true }, student, {});
      expect(c1.consented).toBe(true);
      const c2 = await integralAiAction(sql, "tutor-external-consent", {}, student, {});
      expect(c2.consented).toBe(true);

      // Record provider usage & inspect dashboard
      await recordProviderExecution(sql, {
        providerId: "ollama_local",
        model: "qwen3:4b-instruct-2507-q4_K_M",
        accountId: student?.["id"],
        status: "ok",
        latencyMs: 1200,
        inputTokens: 120,
        outputTokens: 280,
        routeReason: "unit_test",
      });
      const dash = await getProviderUsageDashboard(sql, { provider_mode: "auto_free_hybrid" });
      expect(dash.monetary_expenditure_usd).toBe(0);
      expect(dash.total_daily_requests).toBeGreaterThanOrEqual(1);

      // Verify v27 tables included in backup
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ia-v27-bkp-"));
      try {
        const bkp = await runBackup({ outDir: tmpDir });
        expect(bkp.manifest.row_counts).toHaveProperty("ai_provider_usage");
        expect(bkp.manifest.row_counts).toHaveProperty("ai_provider_event");
        expect(bkp.manifest.row_counts).toHaveProperty("ai_external_consent");
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    } finally {
      // Restore exact pre-test administrator tutor_config so automated tests NEVER clobber live owner settings!
      if (origCfg) {
        await sql`
          update tutor_config set
            provider_mode = ${origCfg["provider_mode"]},
            preferred_sinhala_provider = ${origCfg["preferred_sinhala_provider"]},
            preferred_english_provider = ${origCfg["preferred_english_provider"]},
            student_free_daily_limit = ${origCfg["student_free_daily_limit"]},
            student_free_minute_limit = ${origCfg["student_free_minute_limit"]},
            global_free_daily_cap = ${origCfg["global_free_daily_cap"]},
            max_prompt_chars = ${origCfg["max_prompt_chars"]},
            max_tokens = ${origCfg["max_tokens"]},
            emergency_external_disabled = ${origCfg["emergency_external_disabled"]},
            allowed_external_categories = ${JSON.stringify(origCfg["allowed_external_categories"])}::jsonb,
            updated_by = ${origCfg["updated_by"]},
            updated_at = ${origCfg["updated_at"]}
          where id = true
        `;
      }
      await sql`delete from ai_provider_event where route_reason = 'unit_test'`;
      await sql.end();
    }
  });
});
