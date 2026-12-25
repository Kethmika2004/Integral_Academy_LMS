// @vitest-environment node
// Sprint 03.4B.3 — Persistent Free Hybrid Configuration, Config Source Transparency,
// Admin Diagnostic Controls, Minor Blocking & Translation Safeguard Regression Tests

import { describe, expect, it, afterEach } from "vitest";
import { database } from "../../server/local.mjs";
import { migrate } from "../../server/migrate.mjs";
import { passwordHash } from "../../server/security.mjs";
// @ts-expect-error plain ESM server module
import { integralAiAction } from "../../server/tutor-ai.mjs";
// @ts-expect-error plain ESM server module
import { clearQuotaBackoffCache, getProviderUsageDashboard } from "../../server/ai-quota.mjs";
// @ts-expect-error plain ESM server module
import { selectZeroCostRoute } from "../../server/ai-router.mjs";
// @ts-expect-error plain ESM server module
import { applySriLankanMathTerminology } from "../../server/ai-translate-bridge.mjs";

const savedEnv = { ...process.env };

afterEach(() => {
  process.env = { ...savedEnv };
  clearQuotaBackoffCache();
});

describe("Sprint 03.4B.3 — Persistent Hybrid Routing, Diagnostics & Admin Provider Controls", () => {
  it("persists auto_free_hybrid across migrate(), reports effective_config source & 6 provider states, enforces RBAC, and keeps minors local", async () => {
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
      const pw = await passwordHash("Sprint034b3#2026");
      const [owner] = await sql`
        insert into account(login, role, name, email, password, verified, secret)
        values('IA-S34B3-OWNER', 'owner', 'S34B3 Owner', 's34b3-owner@integral.local', ${pw}, true, '')
        on conflict (login) do update set role = 'owner'
        returning id, login, role, name
      `;
      const [minorStudent] = await sql`
        insert into account(login, role, name, email, password, verified, secret)
        values('IA-S34B3-MINOR', 'student', 'S34B3 Minor Student', 's34b3-minor@integral.local', ${pw}, true, '')
        on conflict (login) do update set role = 'student'
        returning id, login, role, name
      `;

      // 1. Save persistent auto_free_hybrid via admin API
      const saved = await integralAiAction(
        sql,
        "admin-ai-provider-config-save",
        {
          provider_mode: "auto_free_hybrid",
          preferred_sinhala_provider: "groq_free",
          preferred_english_provider: "groq_free",
          student_free_daily_limit: 20,
          student_free_minute_limit: 6,
          global_free_daily_cap: 85,
          max_prompt_chars: 2400,
          max_tokens: 3200,
          emergency_external_disabled: false,
          allowed_external_categories: ["general_math", "sinhala_explanation", "singlish_explanation", "advanced_reasoning"],
        },
        owner,
        {},
      );
      expect(saved.ok).toBe(true);
      expect(saved.spending_cap_usd).toBe(0);
      expect(saved.providerDashboard.provider_mode).toBe("auto_free_hybrid");
      expect(saved.providerDashboard.paid_cloud_enabled).toBe(false);
      expect(saved.providerDashboard.free_external_enabled).toBe(true);
      expect(saved.providerDashboard.effective_config.config_source).toBe("database");

      // 2. Re-run migrate() and confirm administrator tutor_config is NEVER overwritten!
      await migrate();
      const [afterMig] = await sql`select * from tutor_config where id = true`;
      expect(afterMig?.["provider_mode"]).toBe("auto_free_hybrid");
      expect(afterMig?.["preferred_sinhala_provider"]).toBe("groq_free");
      expect(afterMig?.["cloud_enabled"]).toBe(false);

      // 3. Verify 6-state provider lifecycle fields on dashboard
      process.env["GROQ_API_KEY"] = "gsk_synthetic_test_key_never_leaks";
      const dash = await getProviderUsageDashboard(sql, afterMig || {});
      expect(JSON.stringify(dash)).not.toContain("gsk_synthetic_test_key");
      const groq = (dash.providers as Array<Record<string, unknown>>).find((p) => p["id"] === "groq_free");
      expect(groq?.["provider_available"]).toBe(true);
      expect(groq?.["provider_enabled"]).toBe(true);
      expect(groq?.["provider_selected"]).toBe(true);
      expect(String(groq?.["privacy_policy_status"] || "")).toMatch(/18\+|minors/i);

      // 4. Verify eligible owner routes to groq_free, while minor student stays strictly local!
      const ownerRoute = await selectZeroCostRoute(sql, {
        cfg: afterMig || {},
        responseLang: "si",
        detectedInput: "si",
        sensitivity: { allowExternal: true, category: "sinhala_explanation", sensitivity: "public_general" },
        userRole: "owner",
        accountId: owner?.["id"],
      });
      expect(ownerRoute.target).toBe("groq_free");
      expect(ownerRoute.externalPermitted).toBe(true);

      const minorRoute = await selectZeroCostRoute(sql, {
        cfg: afterMig || {},
        responseLang: "si",
        detectedInput: "si",
        sensitivity: { allowExternal: true, category: "sinhala_explanation", sensitivity: "public_general" },
        userRole: "student",
        studentExternalConsent: true,
        verified18Plus: false,
        accountId: minorStudent?.["id"],
      });
      expect(minorRoute.target).toBe("ollama_local");
      expect(minorRoute.externalPermitted).toBe(false);
      expect(minorRoute.routeReason).toContain("age_restricted_18plus");

      // 5. Admin connection test enforces RBAC (student -> 403, owner -> 200 without key leak)
      await expect(
        integralAiAction(sql, "admin-ai-provider-test-connection", {}, minorStudent, {}),
      ).rejects.toMatchObject({ status: 403 });
      const conn = await integralAiAction(sql, "admin-ai-provider-test-connection", {}, owner, {});
      expect(conn.ok).toBe(true);
      expect(conn.spending_cap_usd).toBe(0);
      expect(JSON.stringify(conn)).not.toContain("gsk_synthetic_test_key");

      // 6. Verify tutor_turn.diagnostics_json column exists from Migration v28
      const [colCheck] = await sql`
        select column_name from information_schema.columns
        where table_name = 'tutor_turn' and column_name = 'diagnostics_json'
      `;
      expect(colCheck?.["column_name"]).toBe("diagnostics_json");
    } finally {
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
      await sql.end();
    }
  });

  it("cleans literal NMT artifacts if local fallback translation ever runs", () => {
    const fixed = applySriLankanMathTerminology(
      "අවාකලාන යනු ඔබ එය කැඳවා ලෙස ගෑස් පඩි පෙළ මත පාදය තැබීම වැනිය.",
      "Differentiation is like pressing the gas pedal.",
    );
    expect(fixed).not.toContain("ගෑස් පඩි පෙළ");
    expect(fixed).not.toContain("ඔබ එය කැඳවා ලෙස");
    expect(fixed).not.toContain("අවාකලාන");
    expect(fixed).toContain("අවකලනය");
    expect(fixed).toContain("ත්වරක පැඩලය");
  });
});
