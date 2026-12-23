// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RichTex, normalizeMathMarkdown } from "../components/ia/Tex";

describe("Sprint 03.2 — Integral AI Formatting, Fallback Guard, SymPy Unicode & Bilingual Intent", () => {
  it("1. Renders KaTeX fractions cleanly, normalizes \\(...\\) and \\[...\\], strips broken ** around math, and preserves minus signs", () => {
    const sample = [
      "### **Step 1: Evaluate the area**",
      "At **$t = 4\\,\\text{s}$**, the area is $A = \\frac{1}{2} \\times 2 \\times 2 = 2$.",
      "Also \\(\\frac{22}{7} - \\pi > 0\\) and \\[\\int_0^1 \\frac{x^4(1-x)^4}{1+x^2}\\,dx = \\frac{22}{7} - \\pi\\]",
      "Spaced inline math: $ \\theta $, $ -4 $, and $ v \\cos\\theta $.",
      "---",
      "Final interval: `(-5 < x < -2)` and `\\frac{1}{8}`.",
    ].join("\n");

    const normalized = normalizeMathMarkdown(sample);
    expect(normalized).not.toContain("**$");
    expect(normalized).not.toContain("$**");
    expect(normalized).not.toContain("\\(");
    expect(normalized).not.toContain("\\[");
    expect(normalized).not.toMatch(/^---$/m);

    const { container } = render(<RichTex text={sample} />);
    const html = container.innerHTML;
    // KaTeX rendered fraction bar must exist
    expect(html).toContain("katex");
    expect(html).toContain("frac-line");
    // No raw markdown artifacts leaking into visible text
    const visibleText = container.textContent || "";
    expect(visibleText).not.toContain("**");
    expect(visibleText).not.toContain("###");
    expect(visibleText).not.toContain("`");
    expect(visibleText).not.toContain("\\(");
    expect(visibleText).not.toContain("\\[");
    expect(visibleText).not.toContain("$ ");
    expect(container.querySelectorAll(".katex").length).toBeGreaterThanOrEqual(7);
    // Minus sign preserved
    expect(visibleText).toContain("-5");
  });

  it("2. Never substitutes unrelated v(t) = 2 - t demo response for arbitrary questions", async () => {
    // @ts-expect-error plain ESM server module
    const tutorMod = await import("../../server/tutor.mjs");
    const reply = tutorMod.buildDeterministicTutorReply({
      action: "step_by_step",
      prompt: "Evaluate ∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx and prove π < 22/7",
      language: "en",
      contextKey: "integral-ai",
      postContext: null,
      hintOnly: false,
      citations: [],
    });
    expect(reply.content).not.toMatch(/v\(t\)\s*=\s*2/i);
    expect(reply.content).not.toMatch(/Total distance travelled/i);
    expect(reply.content).toContain("Integral AI couldn't complete this response right now");
    expect(reply.diagram).toBeNull();
  });

  it("3. SymPy parses Unicode definite integrals, King's symmetry theorem, inequalities, trig products & stationary points", async () => {
    // @ts-expect-error plain ESM server module
    const mathMod = await import("../../server/ai-math-bridge.mjs");

    const q1 = await mathMod.computeVerifiedMath(
      "Without using a calculator or numerical approximation, evaluate:\n∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx\nHence prove that π < 22/7.",
    );
    expect(q1.ok).toBe(true);
    expect(q1.verification_status).toBe("verified");
    expect(String(q1.result_str)).toBe("22/7 - pi");

    const q3 = await mathMod.computeVerifiedMath("Prove that cos(20°) cos(40°) cos(80°) = 1/8");
    expect(q3.ok).toBe(true);
    expect(String(q3.result_str)).toBe("1/8");

    const q5 = await mathMod.computeVerifiedMath(
      "Sir mata meka Sinhala walin pahadili karanna. ∫₀^(π/2) [sin⁸(x)/(sin⁸(x)+cos⁸(x))] dx",
    );
    expect(q5.ok).toBe(true);
    expect(q5.verification_status).toBe("verified");
    expect(String(q5.result_str)).toBe("pi/4");

    const q6 = await mathMod.computeVerifiedMath("I solved (x−1)/(x+2) > 2 and got x < −5. Am I correct?");
    expect(q6.ok).toBe(true);
    expect(String(q6.result_str)).toContain("-5 < x");
    expect(String(q6.result_str)).toContain("x < -2");

    const q9 = await mathMod.computeVerifiedMath("Find the stationary points of f(x) = x³ − 6x² + 9x + 4.");
    expect(q9.ok).toBe(true);
    expect(String(q9.result_str)).toContain("(1, 8)");
    expect(String(q9.result_str)).toContain("(3, 4)");

    // Simple greeting & false premise must NOT trigger bogus computations
    expect(mathMod.extractMathTask("Hi")).toBeNull();
    expect(mathMod.extractMathTask("Hello!")).toBeNull();
    const q7 = await mathMod.computeVerifiedMath("Prove that every continuous function is differentiable everywhere.");
    expect(q7.ok).toBe(false);
  }, 30000);

  it("4. Correctly classifies conversational intents and all 8 real Sri Lankan Singlish & Sinhala student prompts", async () => {
    // @ts-expect-error plain ESM server module
    const langMod = await import("../../server/ai-language.mjs");

    expect(langMod.detectConversationIntent("Hi")).toBe("greeting");
    expect(langMod.detectConversationIntent("What is your name?")).toBe("greeting");
    expect(langMod.detectConversationIntent("I am struggling with integration. What should I learn first?")).toBe("study_guidance");
    expect(langMod.detectConversationIntent("Prove that every continuous function is differentiable everywhere.")).toBe("false_premise");
    expect(langMod.detectConversationIntent("I solved (x-1)/(x+2) > 2 and got x < -5. Am I correct?")).toBe("error_check");
    expect(langMod.detectConversationIntent("Explain that in Sinhala.")).toBe("followup");

    expect(langMod.detectPromptLanguage("Sir mata integration by parts therennne na.", "auto").detected).toBe("singlish");
    expect(langMod.detectPromptLanguage("Me prashneta substitution ekak da danna one?", "auto").detected).toBe("singlish");
    expect(langMod.detectPromptLanguage("Derivative eka kohomada hadenne?", "auto").detected).toBe("singlish");
    expect(langMod.detectPromptLanguage("Me answer eka waradida?", "auto").detected).toBe("singlish");
    expect(langMod.detectPromptLanguage("මේ ගැටලුව මුල සිට පැහැදිලි කරන්න.", "auto").responseLang).toBe("si");
    expect(langMod.detectPromptLanguage("අවකලනය සහ අනුකලනය අතර සම්බන්ධය කුමක්ද?", "auto").responseLang).toBe("si");
    expect(langMod.detectPromptLanguage("Explain Newton's second law in Sinhala.", "auto").responseLang).toBe("si");
    expect(langMod.detectPromptLanguage("Dan meka wena kramayakin karanna.", "auto").detected).toBe("singlish");
  });
});
