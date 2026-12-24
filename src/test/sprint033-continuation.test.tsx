// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  RichTex,
  extractResponseLatex,
  formatResponsePlainText,
  splitIncompleteTrailingMath,
} from "../components/ia/Tex";

const ORIGINAL_FETCH = globalThis.fetch;

function makeNdjsonResponse(chunks: Record<string, unknown>[]) {
  const payload = chunks.map((c) => JSON.stringify(c)).join("\n") + "\n";
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(payload));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "content-type": "application/x-ndjson" },
  });
}

afterEach(() => {
  globalThis.fetch = ORIGINAL_FETCH;
  vi.restoreAllMocks();
});

describe("Sprint 03.3 — Continuation, Context Retention, Honest Verification & Clean Copy", () => {
  it("1. Allocates adaptive output budgets by task complexity without blindly maxing simple chat", async () => {
    // @ts-expect-error plain ESM server module
    const comp = await import("../../server/ai-completion.mjs");

    const greet = comp.computeAdaptiveBudget({
      prompt: "Hi",
      intent: "greeting",
      teachingMode: "explain_simply",
      configuredMaxTokens: 4096,
    });
    expect(greet.tier).toBe("simple_conversation");
    expect(greet.numPredict).toBeGreaterThanOrEqual(256);
    expect(greet.numPredict).toBeLessThanOrEqual(512);

    const concept = comp.computeAdaptiveBudget({
      prompt: "What is integration by parts?",
      intent: "conceptual",
      teachingMode: "explain_simply",
      configuredMaxTokens: 4096,
    });
    expect(concept.tier).toBe("short_explanation");
    expect(concept.numPredict).toBeGreaterThanOrEqual(768);
    expect(concept.numPredict).toBeLessThanOrEqual(1536);

    const standard = comp.computeAdaptiveBudget({
      prompt: "Differentiate x^3 + sin(2x).",
      intent: "math_problem",
      teachingMode: "step_by_step",
      configuredMaxTokens: 4096,
    });
    expect(standard.tier).toBe("standard_worked");
    expect(standard.numPredict).toBeGreaterThanOrEqual(1536);
    expect(standard.numPredict).toBeLessThanOrEqual(3072);

    const advanced = comp.computeAdaptiveBudget({
      prompt:
        "Without using a calculator or numerical approximation, evaluate ∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx. Hence prove that π < 22/7. Explain every mathematical transformation and show me how someone could discover this approach independently.",
      intent: "math_problem",
      teachingMode: "step_by_step",
      configuredMaxTokens: 4096,
    });
    expect(advanced.tier).toBe("advanced_derivation");
    expect(advanced.numPredict).toBeGreaterThanOrEqual(3072);
    expect(advanced.numPredict).toBeLessThanOrEqual(4096);

    const override = comp.computeAdaptiveBudget({
      prompt: "Test small budget",
      overrideMaxTokens: 420,
      overrideContinuationTokens: 1600,
    });
    expect(override.numPredict).toBe(420);
    expect(override.continuationPredict).toBe(1600);
  });

  it("2. Detects English, Sinhala, and Singlish continuation prompts without false positives", async () => {
    // @ts-expect-error plain ESM server module
    const comp = await import("../../server/ai-completion.mjs");

    const positives = [
      "continue",
      "Continue.",
      "go on",
      "finish it",
      "next step",
      "carry on",
      "finish the derivation",
      "ඉතුරු ටික කියන්න",
      "දිගටම පැහැදිලි කරන්න",
      "ithuru tika kiyanna",
      "ithin eeta passe?",
      "digatama kiyanna",
    ];
    for (const p of positives) {
      expect(comp.detectManualContinuationIntent(p), `Expected true for "${p}"`).toBe(true);
    }

    const negatives = [
      "Evaluate ∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx",
      "Prove that every continuous function is differentiable everywhere.",
      "Explain integration by parts clearly.",
    ];
    for (const n of negatives) {
      expect(comp.detectManualContinuationIntent(n), `Expected false for "${n}"`).toBe(false);
    }
  });

  it("3. Accurately detects incomplete responses (done_reason=length, truncated \\frac, missing conclusion) and respects Stop cancellation", async () => {
    // @ts-expect-error plain ESM server module
    const comp = await import("../../server/ai-completion.mjs");

    // Case A: Exact user-reported truncation mid-fraction
    const midFrac = comp.analyzeResponseCompleteness({
      text: "Step 3: Integrate term by term.\n$-4 \\int_0^1 x^5 dx = -4 \\cdot \\frac{1}{6} = -\\frac",
      doneReason: "length",
      evalCount: 2560,
      numPredict: 2560,
      prompt: "Evaluate ∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx. Hence prove that π < 22/7.",
    });
    expect(midFrac.complete).toBe(false);
    expect(midFrac.needsContinuation).toBe(true);
    expect(midFrac.reasons).toContain("output_budget_exhausted");
    expect(midFrac.reasons).toContain("unclosed_inline_math");
    expect(midFrac.reasons).toContain("incomplete_latex_command");

    // Case B: User pressed Stop -> NEVER auto-continues
    const cancelled = comp.analyzeResponseCompleteness({
      text: "Step 1: Expand...",
      doneReason: "cancelled",
      userCancelled: true,
    });
    expect(cancelled.complete).toBe(false);
    expect(cancelled.needsContinuation).toBe(false);
    expect(cancelled.reasons).toContain("user_cancelled");

    // Case C: Short complete greeting is NOT flagged incomplete
    const shortOk = comp.analyzeResponseCompleteness({
      text: "Hello! How can I help you with Combined Mathematics today?",
      doneReason: "stop",
      evalCount: 16,
      numPredict: 384,
      prompt: "Hi",
      intent: "greeting",
    });
    expect(shortOk.complete).toBe(true);
    expect(shortOk.needsContinuation).toBe(false);
  });

  it("4. Seamlessly joins truncated LaTeX fractions, trims boundary overlap, and catches repetitive continuation loops", async () => {
    // @ts-expect-error plain ESM server module
    const comp = await import("../../server/ai-completion.mjs");

    const prevTrunc = "Term 2:\n$-4 \\int_0^1 x^5 \\, dx = -4 \\cdot \\frac{1}{6} = -\\frac";
    const contMidFrac = "{2}{3}$.\n\nSumming all terms gives $I = \\frac{22}{7} - \\pi$.";
    const mergedMid = comp.mergeContinuationSegment(prevTrunc, contMidFrac);
    expect(mergedMid).toContain("-\\frac{2}{3}$");
    expect(mergedMid).not.toContain("-\\frac {2}{3}");

    const prevOverlap = "Step 2: Divide by 1 + x^2.\nWe obtain x^6 - 4x^5 + 5x^4 - 4x^2 + 4 - 4/(1 + x^2).";
    const contOverlap = "We obtain x^6 - 4x^5 + 5x^4 - 4x^2 + 4 - 4/(1 + x^2).\n\nStep 3: Integrate from 0 to 1.";
    const mergedOverlap = comp.mergeContinuationSegment(prevOverlap, contOverlap);
    expect(mergedOverlap.match(/We obtain x\^6/g)?.length).toBe(1);
    expect(mergedOverlap).toContain("Step 3: Integrate from 0 to 1.");

    // Anti-repetition guard detects restarted derivations
    const longPrev =
      "Step 1: Expand the numerator using binomial coefficients. We find x^4(1-x)^4 = x^4(1 - 4x + 6x^2 - 4x^3 + x^4) = x^8 - 4x^7 + 6x^6 - 4x^5 + x^4.\nStep 2: Perform polynomial long division by x^2 + 1 to obtain quotient x^6 - 4x^5 + 5x^4 - 4x^2 + 4 and remainder -4.";
    const repeatedSeg =
      "Step 1: Expand the numerator using binomial coefficients. We find x^4(1-x)^4 = x^4(1 - 4x + 6x^2 - 4x^3 + x^4) = x^8 - 4x^7 + 6x^6 - 4x^5 + x^4.";
    expect(comp.detectRepetitiveContinuation(longPrev, repeatedSeg)).toBe(true);
    expect(
      comp.detectRepetitiveContinuation(
        longPrev,
        "Step 3: Integrating term by term from 0 to 1 gives 1/7 - 4/6 + 5/5 - 4/3 + 4 - pi = 22/7 - pi.",
      ),
    ).toBe(false);
  });

  it("5. Separates Response Status from Honest Verification Status (never shows Verified on incomplete/cancelled turns)", async () => {
    // @ts-expect-error plain ESM server module
    const comp = await import("../../server/ai-completion.mjs");

    const symPyOk = {
      ok: true,
      verification_status: "verified",
      result_str: "22/7 - pi",
      result_latex: "\\frac{22}{7} - \\pi",
    };

    const interrupted = comp.resolveHonestVerification({
      responseStatus: "interrupted",
      verifiedMath: symPyOk,
      finalContent: "Step 1: Expand numerator... $-\\frac",
    });
    expect(interrupted.verification_status).toBe("unverified");

    const cancelled = comp.resolveHonestVerification({
      responseStatus: "cancelled",
      verifiedMath: symPyOk,
      finalContent: "Step 1: Expand numerator...",
    });
    expect(cancelled.verification_status).toBe("unverified");

    const completeMatched = comp.resolveHonestVerification({
      responseStatus: "complete",
      verifiedMath: symPyOk,
      finalContent: "Therefore $I = \\frac{22}{7} - \\pi > 0$, proving $\\pi < \\frac{22}{7}$.",
    });
    expect(completeMatched.verification_status).toBe("verified");
    expect(completeMatched.verification_label_en).toBe("Final answer verified");

    const completePartial = comp.resolveHonestVerification({
      responseStatus: "complete",
      verifiedMath: symPyOk,
      finalContent: "We can explore the general shape of rational integrands over [0, 1].",
    });
    expect(completePartial.verification_status).toBe("partial");
    expect(completePartial.verification_label_en).toBe("Selected calculations verified");
  });

  it("6. Prevents KaTeX copy duplication, formats Plain/LaTeX copies cleanly, and safely buffers incomplete trailing math", () => {
    // CSS guard: .katex-mathml must have user-select: none so browser Ctrl+C never duplicates equations
    const css = readFileSync(path.resolve(process.cwd(), "src/styles.css"), "utf8");
    expect(css).toMatch(/\.katex\s+\.katex-mathml[\s\S]*?user-select:\s*none/);

    // Incomplete math streaming safety: never fabricates closing symbols
    const split = splitIncompleteTrailingMath("Step 3: $-4 \\int_0^1 x^5 dx = -\\frac");
    expect(split.stable).toBe("Step 3: ");
    expect(split.trailingIncomplete).toBe("$-4 \\int_0^1 x^5 dx = -\\frac");

    const { container } = render(<RichTex text={"Value: $I = 2$ and next $-4 \\int_0^1 x^5 dx = -\\frac"} streaming />);
    expect(container.querySelectorAll(".katex").length).toBeGreaterThanOrEqual(1);
    expect(container.textContent || "").toContain("-\\frac");
    expect(container.innerHTML).not.toContain("katex-error");

    // Plain text & LaTeX copy modes have ZERO duplicated equations
    const sample =
      "**Step 1:** Evaluate $$I = \\int_0^1 \\frac{x^4(1-x)^4}{1+x^2}\\,dx = \\frac{22}{7} - \\pi$$\nSince $I > 0$, we conclude $\\pi < \\frac{22}{7}$.";
    const plain = formatResponsePlainText(sample);
    expect(plain).not.toContain("$$");
    expect(plain).not.toContain("\\frac");
    expect(plain).toContain("(22)/(7)");
    expect(plain).toContain("π");
    expect((plain.match(/22/g) || []).length).toBe(2); // once in I = 22/7 - π, once in π < 22/7 — zero duplication!

    const latex = extractResponseLatex(sample);
    expect(latex).toContain("\\frac{22}{7} - \\pi");
    expect(latex).toContain("\\pi < \\frac{22}{7}");
    expect((latex.match(/\\frac\{22\}\{7\}/g) || []).length).toBe(2);
  });

  it("7. Runs bounded automatic continuation, repetition stop guard, Stop cancellation & full-context manual continue end-to-end against mocked Ollama", async () => {
    // @ts-expect-error plain ESM server module
    const { executeIntegralAiTurn } = await import("../../server/tutor-ai.mjs");

    // Lightweight in-memory SQL tagged-template mock for tutor-ai persistence
    const savedTurns: Record<string, unknown>[] = [];
    let nextTurnId = 100;
    const mockSql = Object.assign(
      async (strings: TemplateStringsArray, ...values: unknown[]) => {
        const q = strings.join("?").replace(/\s+/g, " ").toLowerCase();
        if (q.includes("from tutor_config")) {
          return [
            {
              provider: "ollama",
              ai_mode: "local",
              text_model: "qwen3:4b-instruct-2507-q4_K_M",
              num_ctx: 8192,
              max_tokens: 4096,
              timeout_ms: 180000,
              per_student_daily_limit: 50,
              math_verify_enabled: true,
              rag_enabled: false,
              maintenance_mode: false,
            },
          ];
        }
        if (q.includes("from tutor_usage")) return [{ n: 0 }];
        if (q.includes("from tutor_thread where id")) {
          return [{ id: 1, student: "stu-1", title: "Integral proof" }];
        }
        if (q.includes("insert into tutor_thread")) return [{ id: 1 }];
        if (q.includes("client_request_id =")) return [];
        if (q.includes("from tutor_turn where thread_id")) {
          const ordered = q.includes("order by id desc") ? [...savedTurns].reverse() : [...savedTurns];
          return ordered.map((t) => ({
            role: t["role"],
            content: t["content"],
            response_status: t["response_status"],
            incomplete_reasons_json: t["incomplete_reasons_json"] || "[]",
          }));
        }
        if (q.includes("from tutor_student_memory")) return [];
        if (q.includes("from tutor_glossary")) return [];
        if (q.includes("insert into tutor_turn")) {
          const id = ++nextTurnId;
          const isStudent = q.includes("'student'");
          savedTurns.push({
            id,
            role: isStudent ? "student" : "tutor",
            content: isStudent ? values[4] : values[4],
            response_status: isStudent ? "complete" : values[16] || "complete",
            incomplete_reasons_json: isStudent ? "[]" : values[21] || "[]",
          });
          return [{ id, created: new Date().toISOString() }];
        }
        return [];
      },
      {
        begin: async (fn: (tx: unknown) => Promise<unknown>) => fn(mockSql),
      },
    );

    const user = { id: "stu-1", name: "Kethmika", role: "student" };

    // 7A. Small budget triggers 1 automatic continuation segment and merges cleanly into 1 complete message
    let ollamaCallCount = 0;
    const capturedBodies: Record<string, unknown>[] = [];
    globalThis.fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/api/chat")) {
        ollamaCallCount++;
        if (init?.body) capturedBodies.push(JSON.parse(String(init.body)));
        if (ollamaCallCount === 1) {
          return makeNdjsonResponse([
            {
              model: "qwen3:4b-instruct-2507-q4_K_M",
              message: {
                role: "assistant",
                content:
                  "**Step 1: Expand and divide**\n$x^4(1-x)^4 = x^8 - 4x^7 + 6x^6 - 4x^5 + x^4$.\nDividing by $1+x^2$ gives $x^6 - 4x^5 + 5x^4 - 4x^2 + 4 - \\frac{4}{1+x^2}$.\n**Step 2: Integrate**\n$-4 \\int_0^1 x^5\\,dx = -\\frac",
              },
              done: false,
            },
            {
              model: "qwen3:4b-instruct-2507-q4_K_M",
              message: { role: "assistant", content: "" },
              done: true,
              done_reason: "length",
              prompt_eval_count: 140,
              eval_count: 120,
              total_duration: 1_200_000_000,
              load_duration: 50_000_000,
            },
          ]);
        }
        return makeNdjsonResponse([
          {
            model: "qwen3:4b-instruct-2507-q4_K_M",
            message: {
              role: "assistant",
              content:
                "{2}{3}$.\nSumming all terms: $I = \\frac{1}{7} - \\frac{2}{3} + 1 - \\frac{4}{3} + 4 - \\pi = \\frac{22}{7} - \\pi$.\n\n**Proof that $\\pi < \\frac{22}{7}$:**\nOn $(0,1)$, $x^4(1-x)^4 > 0$ and $1+x^2 > 0$, so $I > 0$, hence $\\frac{22}{7} - \\pi > 0 \\implies \\pi < \\frac{22}{7}$.\n\n**How to discover this independently:**\nLook for a strictly positive polynomial on $(0,1)$ divisible by $x(1-x)$ whose division by $1+x^2$ leaves a constant remainder producing $\\arctan(1) = \\pi/4$.",
            },
            done: false,
          },
          {
            model: "qwen3:4b-instruct-2507-q4_K_M",
            message: { role: "assistant", content: "" },
            done: true,
            done_reason: "stop",
            prompt_eval_count: 260,
            eval_count: 135,
            total_duration: 1_100_000_000,
            load_duration: 10_000_000,
          },
        ]);
      }
      if (String(url).includes("/api/tags") || String(url).includes("/api/ps")) {
        return new Response(
          JSON.stringify({
            models: [{ name: "qwen3:4b-instruct-2507-q4_K_M", size: 2600000000, size_vram: 2600000000 }],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ models: [] }), { status: 200 });
    }) as typeof fetch;

    const stages: string[] = [];
    const resA = await executeIntegralAiTurn({
      sql: mockSql,
      user,
      body: {
        prompt:
          "Without using a calculator or numerical approximation, evaluate ∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx. Hence prove that π < 22/7. Show how someone could discover this independently.",
        teaching_mode: "step_by_step",
        language: "en",
        max_tokens_override: 120,
        continuation_tokens_override: 300,
      },
      onEvent: (evt: string, data: Record<string, unknown>) => {
        if (evt === "stage") stages.push(String(data["stage"]));
      },
    });

    expect(ollamaCallCount).toBe(2);
    expect(stages).toContain("continuing");
    expect(resA.turn.response_status).toBe("complete");
    expect(resA.turn.continuation_segments).toBe(1);
    expect(resA.turn.done_reason).toBe("stop");
    expect(resA.turn.content).toContain("-\\frac{2}{3}");
    expect(resA.turn.content).toContain("\\frac{22}{7} - \\pi");
    expect(resA.turn.content).toContain("\\pi < \\frac{22}{7}");
    expect(resA.turn.verification_status).toBe("verified");
    expect(["Final answer verified", "Calculations verified"]).toContain(resA.turn.verification?.label_en);
    // Ensure Step 1 was NOT repeated
    expect((resA.turn.content.match(/Step 1: Expand and divide/g) || []).length).toBe(1);

    // 7B. Full-context manual continuation in Sinhala preserves long prior working (> 2,500 chars)
    const longMarker = "EXACT_TAIL_EQUATION_AT_CHAR_2600: -4/6 = -2/3";
    const longIncompleteTurn =
      "Step 1: Detailed polynomial derivation. " + "x^4(1-x)^4 expanded carefully. ".repeat(80) + "\n" + longMarker;
    expect(longIncompleteTurn.length).toBeGreaterThan(2400);
    savedTurns.push({
      id: 900,
      role: "tutor",
      content: longIncompleteTurn,
      response_status: "interrupted",
      incomplete_reasons_json: JSON.stringify(["output_budget_exhausted"]),
    });

    let manualPromptSent = "";
    globalThis.fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).includes("/api/chat")) {
        const parsed = JSON.parse(String(init?.body || "{}"));
        manualPromptSent = parsed.messages?.map((m: { content: string }) => m.content).join("\n") || "";
        return makeNdjsonResponse([
          {
            model: "qwen3:4b-instruct-2507-q4_K_M",
            message: { role: "assistant", content: "Continuing from $-2/3$: total $I = \\frac{22}{7} - \\pi > 0$." },
            done: false,
          },
          {
            model: "qwen3:4b-instruct-2507-q4_K_M",
            message: { role: "assistant", content: "" },
            done: true,
            done_reason: "stop",
            prompt_eval_count: 500,
            eval_count: 40,
            total_duration: 600_000_000,
            load_duration: 5_000_000,
          },
        ]);
      }
      if (String(url).includes("/api/tags") || String(url).includes("/api/ps")) {
        return new Response(
          JSON.stringify({
            models: [{ name: "qwen3:4b-instruct-2507-q4_K_M", size: 2600000000, size_vram: 2600000000 }],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ models: [] }), { status: 200 });
    }) as typeof fetch;

    const resManual = await executeIntegralAiTurn({
      sql: mockSql,
      user,
      body: {
        thread_id: 1,
        prompt: "ඉතුරු ටික කියන්න",
        teaching_mode: "step_by_step",
        language: "auto",
      },
    });
    expect(manualPromptSent).toContain(longMarker);
    expect(resManual.turn.content).toContain("\\frac{22}{7} - \\pi");
    expect(resManual.turn.response_status).toBe("complete");

    // 7C. Intentional Stop cancellation MUST NOT trigger auto-continuation
    const abortCtrl = new AbortController();
    let cancelCalls = 0;
    globalThis.fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).includes("/api/chat")) {
        cancelCalls++;
        const stream = new ReadableStream({
          start(controller) {
            const enc = new TextEncoder();
            controller.enqueue(
              enc.encode(
                JSON.stringify({
                  model: "qwen3:4b-instruct-2507-q4_K_M",
                  message: { role: "assistant", content: "Step 1: Beginning the polynomial expansion..." },
                  done: false,
                }) + "\n",
              ),
            );
            setTimeout(() => abortCtrl.abort(), 15);
            init?.signal?.addEventListener("abort", () => {
              controller.error(Object.assign(new Error("Aborted"), { name: "AbortError" }));
            });
          },
        });
        return new Response(stream, { status: 200 });
      }
      if (String(url).includes("/api/tags") || String(url).includes("/api/ps")) {
        return new Response(
          JSON.stringify({
            models: [{ name: "qwen3:4b-instruct-2507-q4_K_M", size: 2600000000, size_vram: 2600000000 }],
          }),
          { status: 200 },
        );
      }
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    const resCancel = await executeIntegralAiTurn({
      sql: mockSql,
      user,
      body: {
        prompt: "Evaluate ∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx.",
        teaching_mode: "step_by_step",
        language: "en",
      },
      signal: abortCtrl.signal,
    });
    expect(cancelCalls).toBe(1); // ZERO continuation calls after Stop!
    expect(resCancel.turn.response_status).toBe("cancelled");
    expect(resCancel.turn.verification_status).not.toBe("verified");
    expect(resCancel.turn.content).toContain("Step 1: Beginning");

    // 7D. Repetitive continuation loop terminates safely and marks response as interrupted (never verified!)
    let repCalls = 0;
    const repeatedText =
      "Step 1: Expand the numerator carefully. We obtain x^4(1-x)^4 = x^8 - 4x^7 + 6x^6 - 4x^5 + x^4. Dividing by 1+x^2 gives quotient x^6 - 4x^5 + 5x^4 - 4x^2 + 4 and remainder -4. Next we compute $-4 \\int_0^1 x^5 dx = -\\frac";
    globalThis.fetch = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("/api/tags") || u.includes("/api/ps")) {
        return new Response(
          JSON.stringify({ models: [{ name: "qwen3:4b-instruct-2507-q4_K_M", size: 2600000000 }] }),
          { status: 200 },
        );
      }
      if (u.includes("/api/chat")) {
        repCalls++;
        return makeNdjsonResponse([
          {
            model: "qwen3:4b-instruct-2507-q4_K_M",
            message: { role: "assistant", content: repeatedText },
            done: false,
          },
          {
            model: "qwen3:4b-instruct-2507-q4_K_M",
            message: { role: "assistant", content: "" },
            done: true,
            done_reason: "length",
            prompt_eval_count: 150,
            eval_count: 120,
            total_duration: 700_000_000,
            load_duration: 5_000_000,
          },
        ]);
      }
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    const resRep = await executeIntegralAiTurn({
      sql: mockSql,
      user,
      body: {
        prompt: "Evaluate ∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx. Hence prove that π < 22/7.",
        teaching_mode: "step_by_step",
        language: "en",
        max_tokens_override: 120,
        max_continuations: 3,
      },
    });
    expect(repCalls).toBe(2); // Stops immediately after detecting repetition on continuation #1
    expect(resRep.turn.response_status).toBe("interrupted");
    expect(resRep.turn.verification_status).not.toBe("verified");
  }, 60000);
});
