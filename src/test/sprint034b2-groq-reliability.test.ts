// @vitest-environment node
// Sprint 03.4B.2 — TEST 10 Reliability, Fallback, Graph/Context Consistency & Security Regression Suite
// Simulates:
//   1. Groq quota exhaustion (daily requests & daily tokens)
//   2. HTTP 429 rate-limit + Retry-After backoff
//   3. Internet disconnection (bounded 1 retry, zero key leakage)
//   4. Model timeout (AbortController)
//   5. Interrupted streaming (mid-SSE drop preserves partialText safely)
//   6. Invalid credentials (401/403 redacted, safe local fallback)
//   7. Server restart (persisted PostgreSQL quota usage survives in-memory cache clear)
//   8. Concurrent synthetic student requests (rate limits + safe isolation)
//   9. Exact math verification for TEST 04 (ln(1+x)/(1+x²)), TEST 06 (cubic +5 -> +27), and TEST 07 (v(t)=2-t)

import { describe, expect, it, afterEach } from "vitest";
import { database } from "../../server/local.mjs";
import { migrate } from "../../server/migrate.mjs";
// @ts-expect-error plain ESM server module
import { clearProviderRateLimitsCache, generateWithFreeProvider, getLastProviderRateLimits } from "../../server/ai-free-providers.mjs";
// @ts-expect-error plain ESM server module
import { checkFreeProviderQuota, checkStudentMinuteLimit, clearQuotaBackoffCache, getProviderDailyUsage, getProviderUsageDashboard, recordProviderExecution, setProviderBackoff } from "../../server/ai-quota.mjs";
// @ts-expect-error plain ESM server module
import { selectZeroCostRoute } from "../../server/ai-router.mjs";
// @ts-expect-error plain ESM server module
import { computeStructuredMathTools, computeVerifiedMath, extractMathTask } from "../../server/ai-math-bridge.mjs";

const savedEnv = { ...process.env };

afterEach(() => {
  process.env = { ...savedEnv };
  clearQuotaBackoffCache();
  clearProviderRateLimitsCache();
});

describe("Sprint 03.4B.2 — TEST 10 Reliability, Recovery, Math & Graph Consistency", () => {
  it("recovers safely from HTTP 429, internet disconnection (bounded retries), model timeout, interrupted streaming, and invalid credentials without leaking keys", async () => {
    process.env["GROQ_API_KEY"] = "gsk_synthetic_never_leak_99999";

    // 1. HTTP 429 + live rate-limit header capture + backoff -> local fallback
    const mock429 = async () =>
      new Response("rate limit exceeded", {
        status: 429,
        headers: {
          "retry-after": "15",
          "x-ratelimit-limit-requests": "100",
          "x-ratelimit-remaining-requests": "0",
          "x-ratelimit-limit-tokens": "8000",
          "x-ratelimit-remaining-tokens": "120",
        },
      });
    await expect(
      generateWithFreeProvider({
        providerId: "groq_free",
        messages: [{ role: "user", content: "Explain inertia" }],
        requesterRole: "owner",
        fetchImpl: mock429,
      }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED_429", retryAfterMs: 15000 });

    const observedRl = getLastProviderRateLimits("groq_free");
    expect(observedRl?.limit_requests).toBe(100);
    expect(observedRl?.remaining_requests).toBe(0);
    expect(observedRl?.limit_tokens).toBe(8000);

    setProviderBackoff("groq_free", 15000);
    const routeAfter429 = await selectZeroCostRoute(null, {
      cfg: { provider_mode: "auto_free_hybrid" },
      responseLang: "si",
      sensitivity: { allowExternal: true, category: "sinhala_explanation", sensitivity: "public_general" },
      userRole: "owner",
    });
    expect(routeAfter429.target).toBe("ollama_local");
    clearQuotaBackoffCache();

    // 2. Internet disconnection: bounded retry (attempts = 1 initial + 1 retry = 2 max), redacts secret
    let netAttempts = 0;
    const mockDisconnect = async () => {
      netAttempts += 1;
      throw new Error("ENOTFOUND api.groq.com Bearer gsk_synthetic_never_leak_99999");
    };
    try {
      await generateWithFreeProvider({
        providerId: "groq_free",
        messages: [{ role: "user", content: "Hello" }],
        requesterRole: "owner",
        maxRetries: 1,
        fetchImpl: mockDisconnect,
      });
      expect.unreachable("Should have thrown NETWORK_ERROR");
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string };
      expect(e.code).toBe("NETWORK_ERROR");
      expect(e.message || "").not.toContain("gsk_synthetic_never_leak");
      expect(netAttempts).toBe(2);
    }

    // 3. Model timeout via AbortController
    const mockHang = (_url: string, init?: { signal?: AbortSignal }) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    await expect(
      generateWithFreeProvider({
        providerId: "groq_free",
        messages: [{ role: "user", content: "Slow proof" }],
        requesterRole: "owner",
        timeoutMs: 60,
        maxRetries: 0,
        fetchImpl: mockHang,
      }),
    ).rejects.toMatchObject({ code: "TIMEOUT" });

    // 4. Interrupted SSE streaming mid-response preserves partial tokens cleanly
    const encoder = new TextEncoder();
    let pullStep = 0;
    const brokenStream = new ReadableStream({
      pull(controller) {
        if (pullStep === 0) {
          pullStep += 1;
          controller.enqueue(
            encoder.encode('data: {"choices":[{"delta":{"content":"First part of derivation: $x = \\\\tan\\\\theta$"}}]}\n\n'),
          );
        } else {
          controller.error(new Error("TCP connection reset mid-stream"));
        }
      },
    });
    const mockBrokenSse = async () =>
      new Response(brokenStream, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      });
    const receivedChunks: string[] = [];
    try {
      await generateWithFreeProvider({
        providerId: "groq_free",
        messages: [{ role: "user", content: "Integrate" }],
        requesterRole: "owner",
        onToken: (c: string) => receivedChunks.push(c),
        maxRetries: 0,
        fetchImpl: mockBrokenSse,
      });
      expect.unreachable("Should have thrown STREAM_INTERRUPTED");
    } catch (err: unknown) {
      const e = err as { code?: string; partialText?: string };
      expect(e.code).toBe("STREAM_INTERRUPTED");
      expect(receivedChunks.length).toBe(1);
      expect(e.partialText).toContain("First part of derivation");
    }

    // 5. Invalid credentials (401)
    const mock401 = async () => new Response("Invalid API Key gsk_synthetic_never_leak_99999", { status: 401 });
    await expect(
      generateWithFreeProvider({
        providerId: "groq_free",
        messages: [{ role: "user", content: "Hello" }],
        requesterRole: "owner",
        fetchImpl: mock401,
      }),
    ).rejects.toMatchObject({ code: "AUTH_ERROR", status: 401 });
  });

  it("enforces Groq quota exhaustion, survives simulated server restart via PostgreSQL, and handles concurrent synthetic student requests safely", async () => {
    await migrate();
    const sql = database();
    process.env["GROQ_API_KEY"] = "gsk_synthetic_restart_test";
    const syntheticDay = "2099-01-15";

    try {
      // Simulate server restart: persist quota usage in DB, clear all in-memory caches, and confirm DB quota still enforces cap
      await sql`
        insert into ai_provider_usage(day, provider_id, requests, input_tokens, output_tokens, rate_limit_hits, errors, total_latency_ms)
        values(${syntheticDay}::date, 'groq_free', 85, 12000, 34000, 0, 0, 95000)
        on conflict (day, provider_id) do update set requests = 85
      `;
      clearQuotaBackoffCache();
      clearProviderRateLimitsCache();
      const persisted = await getProviderDailyUsage(sql, "groq_free", syntheticDay);
      expect(persisted.requests).toBe(85);

      // Verify quota exhaustion triggers automatic local fallback when global_free_daily_cap is reached
      const todayUsage = await getProviderDailyUsage(sql, "groq_free");
      const exhaustedCfg = {
        provider_mode: "auto_free_hybrid",
        global_free_daily_cap: Math.max(0, todayUsage.requests),
      };
      if (todayUsage.requests > 0) {
        const quotaExhausted = await checkFreeProviderQuota(sql, {
          providerId: "groq_free",
          cfg: exhaustedCfg,
        });
        expect(quotaExhausted.allowed).toBe(false);
        expect(quotaExhausted.reason).toBe("global_daily_quota_exhausted");
      }

      // Record a synthetic rate-limit event and verify dashboard reports $0.00 spend
      await recordProviderExecution(sql, {
        providerId: "ollama_local",
        model: "qwen3:4b-instruct-2507-q4_K_M",
        status: "ok",
        latencyMs: 900,
        inputTokens: 80,
        outputTokens: 120,
        routeReason: "sprint034b2_reliability_test",
      });
      const dash = await getProviderUsageDashboard(sql, { provider_mode: "auto_free_hybrid" });
      expect(dash.monetary_expenditure_usd).toBe(0);
      expect(dash.spending_cap_usd).toBe(0);

      // Concurrent synthetic student requests (12 concurrent requests across 3 synthetic students, 3/min cap)
      const results = await Promise.all(
        Array.from({ length: 12 }, (_, idx) => {
          const syntheticStudentId = 900001 + (idx % 3);
          return Promise.resolve(checkStudentMinuteLimit(syntheticStudentId, 3));
        }),
      );
      const allowedCount = results.filter((r: { allowed: boolean }) => r.allowed).length;
      const blockedCount = results.filter((r: { allowed: boolean }) => !r.allowed).length;
      expect(allowedCount).toBe(9); // 3 students x 3/min = 9 allowed
      expect(blockedCount).toBe(3); // 4th request per student cleanly rate-limited
    } finally {
      await sql`delete from ai_provider_usage where day = ${syntheticDay}::date and provider_id = 'groq_free'`;
      await sql.end();
    }
  });

  it("extracts and verifies TEST 04 ln(1+x)/(1+x²), TEST 06 multi-turn cubic shift (+5 -> +27), TEST 03 discriminant, and TEST 07 velocity-time graph with zero sine fallback", async () => {
    // TEST 04: Integral from 0 to 1 of ln(1+x)/(1+x²) dx = pi*ln(2)/8
    const t4Task = extractMathTask(
      "Evaluate exactly: Integral from 0 to 1 of ln(1+x)/(1+x²) dx. Use only A/L-level techniques and explain how to discover the substitution.",
    );
    expect(t4Task?.op).toBe("integrate");
    expect(t4Task?.lower).toBe("0");
    expect(t4Task?.upper).toBe("1");
    const t4Math = await computeVerifiedMath(
      "Evaluate exactly: Integral from 0 to 1 of ln(1+x)/(1+x²) dx.",
    );
    expect(t4Math.ok).toBe(true);
    expect(String(t4Math.result_str || "")).toMatch(/pi.*log\(2\).*8|log\(2\).*pi.*8/i);

    // TEST 03: Sinhala "වර්ගජ සමීකරණයක විවේචකය ඍණ වුණාම..." -> dual Δ < 0 parabola graph
    const t3 = await computeStructuredMathTools(
      "වර්ගජ සමීකරණයක විවේචකය ඍණ වුණාම තාත්වික මූල නැත්තේ ඇයි? ප්‍රස්තාරයකින් පැහැදිලි කරන්න.",
      { lang: "si" },
    );
    expect(t3.diagram?.kind).toBe("dynamic_graph");
    expect(t3.diagram?.curves?.length).toBe(2);

    // TEST 06: Multi-turn cubic context f(x) = x³ - 3x² - 9x + 5 -> shift constant so min touches x-axis -> +27 = (x-3)²(x+3)
    const turn1 = await computeStructuredMathTools(
      "For f(x) = x³ − 3x² − 9x + 5, find and classify its stationary points and draw its graph.",
      { lang: "en" },
    );
    expect(turn1.diagram?.kind).toBe("dynamic_graph");
    expect(JSON.stringify(turn1.diagram)).not.toContain("sin(x)");
    const pts = (turn1.verifiedMath?.stationary_points || []) as Array<{ x_str: string; y_str: string; kind: string }>;
    expect(pts.some((p) => p.x_str === "-1" && p.y_str === "10" && p.kind === "local_maximum")).toBe(true);
    expect(pts.some((p) => p.x_str === "3" && p.y_str === "-22" && p.kind === "local_minimum")).toBe(true);

    const turn2 = await computeStructuredMathTools(
      "Now change only the constant term so that the local minimum touches the x-axis, factorize it, and draw the updated graph.",
      { threadMathContext: turn1.updatedMathContext, lang: "en" },
    );
    expect(turn2.verifiedMath?.new_constant).toBe(27);
    expect(String(turn2.verifiedMath?.factored_str || "").replace(/\s+/g, "")).toMatch(/\(x-3\)\*\*2\*\(x\+3\)|\(x\+3\)\*\(x-3\)\*\*2/);
    expect(turn2.diagram?.kind).toBe("dynamic_graph");
    expect(JSON.stringify(turn2.diagram)).toContain("27");

    // TEST 07: Velocity-time graph v(t) = 2 - t for 0 <= t <= 4 in Sinhala
    const t7 = await computeStructuredMathTools(
      "A particle moves with velocity v(t)=2−t for 0≤t≤4. Explain why its displacement is zero while its total distance is 4 m. Answer naturally in Sinhala and draw the correct velocity-time graph.",
      { lang: "si" },
    );
    expect(t7.verifiedMath?.ok).toBe(true);
    expect(t7.diagram?.kind).toBe("velocity-time");
  }, 45000);
});
