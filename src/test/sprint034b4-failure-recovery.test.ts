// @vitest-environment node
// Sprint 03.4B.4 — Retry Deduplication, Failure Diagnostics, Simulated 429/Disconnect Fallback & Student Privacy

import { describe, expect, it, afterEach } from "vitest";
import { database } from "../../server/local.mjs";
import { migrate } from "../../server/migrate.mjs";
import { passwordHash } from "../../server/security.mjs";
// @ts-expect-error plain ESM server module
import { executeIntegralAiTurn } from "../../server/tutor-ai.mjs";
// @ts-expect-error plain ESM server module
import { clearProviderRateLimitsCache, generateWithFreeProvider } from "../../server/ai-free-providers.mjs";
// @ts-expect-error plain ESM server module
import { clearQuotaBackoffCache, setProviderBackoff } from "../../server/ai-quota.mjs";
// @ts-expect-error plain ESM server module
import { selectZeroCostRoute } from "../../server/ai-router.mjs";

const savedEnv = { ...process.env };

afterEach(() => {
  process.env = { ...savedEnv };
  clearQuotaBackoffCache();
  clearProviderRateLimitsCache();
});

describe("Sprint 03.4B.4 — Retry Deduplication, Rich Failure Diagnostics & Reliable Fallback", () => {
  it("reuses existing student turn on Retry (zero duplicate user messages) and persists complete secret-free diagnostics for admins while hiding from students", async () => {
    await migrate();
    const sql = database();
    let createdThreadId: number | null = null;
    try {
      const pw = await passwordHash("Sprint034b4#2026");
      const [owner] = await sql`
        insert into account(login, role, name, email, password, verified, secret)
        values('IA-S34B4-OWNER', 'owner', 'S34B4 Owner', 's34b4-owner@integral.local', ${pw}, true, '')
        on conflict (login) do update set role = 'owner'
        returning id, login, role, name
      `;
      const [student] = await sql`
        insert into account(login, role, name, email, password, verified, secret)
        values('IA-S34B4-STU', 'student', 'S34B4 Student', 's34b4-stu@integral.local', ${pw}, true, '')
        on conflict (login) do update set role = 'student'
        returning id, login, role, name
      `;

      // Force deterministic local-demo mode for fast isolated DB transaction test (zero DB config mutation!)
      process.env["AI_PROVIDER"] = "local-demo";
      const prompt = "Hello Integral AI, explain differentiation simply";

      const first = await executeIntegralAiTurn({
        sql,
        user: owner,
        body: { prompt, language: "en", provider_mode_override: "local_only", client_request_id: `s34b4-1-${Date.now()}` },
        deterministicFallbackFn: () => ({ content: "First attempt answer", diagram: null, verification: null }),
      });
      createdThreadId = first.thread_id;
      expect(first.turn.diagnostics).not.toBeNull();
      expect(first.turn.diagnostics?.request_id).toBeTruthy();
      expect(first.turn.diagnostics?.selected_provider).toBeTruthy();
      expect(first.turn.diagnostics?.quota_status).toBeTruthy();
      expect(first.turn.diagnostics?.monetary_cost_usd).toBe(0);

      // Retry on the same thread reusing the existing student turn & replacing the previous tutor turn!
      const retried = await executeIntegralAiTurn({
        sql,
        user: owner,
        body: {
          thread_id: createdThreadId,
          prompt,
          language: "en",
          provider_mode_override: "local_only",
          retry_reuse_student_turn: true,
          replace_turn_id: first.turn.id,
          client_request_id: `s34b4-2-${Date.now()}`,
        },
        deterministicFallbackFn: () => ({ content: "Retried fresh answer", diagram: null, verification: null }),
      });
      expect(retried.turn.content).toContain("Retried fresh answer");

      const threadTurns = await sql`
        select id, role, content from tutor_turn where thread_id = ${createdThreadId} order by id asc
      `;
      const stuTurns = threadTurns.filter((r: Record<string, unknown>) => r["role"] === "student");
      const tutTurns = threadTurns.filter((r: Record<string, unknown>) => r["role"] === "tutor");
      // Exactly ONE student turn (zero duplication!) and ONE replaced tutor turn!
      expect(stuTurns.length).toBe(1);
      expect(tutTurns.length).toBe(1);
      expect(String(tutTurns[0]?.["content"] || "")).toContain("Retried fresh answer");

      // Student account must NEVER receive internal admin diagnostics
      const stuRes = await executeIntegralAiTurn({
        sql,
        user: student,
        body: { prompt: "What is 2 + 2?", language: "en", is_temporary: true },
        deterministicFallbackFn: () => ({ content: "4", diagram: null, verification: null }),
      });
      expect(stuRes.turn.diagnostics).toBeNull();
    } finally {
      if (createdThreadId) {
        await sql`delete from tutor_turn where thread_id = ${createdThreadId}`;
        await sql`delete from tutor_thread where id = ${createdThreadId}`;
      }
      await sql.end();
    }
  });

  it("handles simulated Groq HTTP 429 rate limit and internet disconnection with automatic local fallback", async () => {
    process.env["GROQ_API_KEY"] = "gsk_s34b4_simulated_secret_never_leak";

    // H. Simulated Groq HTTP 429
    const mock429 = async () =>
      new Response("rate limit", { status: 429, headers: { "retry-after": "20" } });
    await expect(
      generateWithFreeProvider({
        providerId: "groq_free",
        messages: [{ role: "user", content: "Test 429" }],
        requesterRole: "owner",
        fetchImpl: mock429,
      }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED_429", status: 429, retryAfterMs: 20000 });

    setProviderBackoff("groq_free", 20000);
    const routeOn429 = await selectZeroCostRoute(null, {
      cfg: { provider_mode: "auto_free_hybrid", preferred_sinhala_provider: "groq_free" },
      responseLang: "si",
      sensitivity: { allowExternal: true, category: "sinhala_explanation", sensitivity: "public_general" },
      userRole: "owner",
    });
    expect(routeOn429.target).toBe("ollama_local");
    expect(routeOn429.routeReason).toContain("rate_limit_backoff");

    // I. Simulated internet disconnection (bounded retry + secret redaction)
    clearQuotaBackoffCache();
    let calls = 0;
    const mockOffline = async () => {
      calls += 1;
      throw new Error("ENOTFOUND api.groq.com Bearer gsk_s34b4_simulated_secret_never_leak");
    };
    try {
      await generateWithFreeProvider({
        providerId: "groq_free",
        messages: [{ role: "user", content: "Offline test" }],
        requesterRole: "owner",
        maxRetries: 1,
        fetchImpl: mockOffline,
      });
      expect.unreachable("Should fail with NETWORK_ERROR");
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string };
      expect(e.code).toBe("NETWORK_ERROR");
      expect(e.message || "").not.toContain("gsk_s34b4_simulated_secret");
      expect(calls).toBe(2);
    }

    // Owner/admin accounts must not be throttled by student_free_daily_limit (still bounded by global daily cap)
    const ownerRoute = await selectZeroCostRoute(null, {
      cfg: { provider_mode: "auto_free_hybrid", preferred_sinhala_provider: "groq_free", student_free_daily_limit: 1 },
      responseLang: "si",
      sensitivity: { allowExternal: true, category: "sinhala_explanation", sensitivity: "public_general" },
      userRole: "owner",
      accountId: 999999,
    });
    expect(ownerRoute.target).toBe("groq_free");
  });
});
