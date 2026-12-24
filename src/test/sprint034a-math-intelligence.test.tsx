// @vitest-environment jsdom
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InteractiveMathGraph } from "../components/ia/InteractiveMathGraph";
import { TutorDiagram } from "../components/ia/TutorDiagram";
import { PrefsProvider } from "../lib/prefs";

describe("Sprint 03.4A — Mathematical Intelligence, Intermediate Verification, Dynamic Graphs & Mechanics", () => {
  it("1. Simplifies surds accurately under positivity assumptions and catches Failure 01 & Failure 05 via independent claim verifier", async () => {
    // @ts-expect-error plain ESM server module
    const bridge = await import("../../server/ai-math-bridge.mjs");

    // Exact surd simplification under g > 0, a > 0
    const surd = await bridge.computeVerifiedMath(
      "Simplify:\nsqrt(2ga/3) × sqrt(5)/3\nAssume g and a are positive.\nVerify the square of the result.",
    );
    expect(surd.ok).toBe(true);
    expect(surd.verified).toBe(true);
    expect(String(surd.squared_str)).toBe("10*a*g/27");

    // Post-generation intermediate verifier MUST catch BOTH f''(3) = 6(3) - 6 = 18 AND sqrt(2ga/3)*sqrt(5)/3 = sqrt(10ga)/9
    const badText = [
      "We find $v_y = \\sqrt{2ga/3} \\times \\frac{\\sqrt{5}}{3} = \\frac{\\sqrt{10ga}}{9}$.",
      "Also $f''(3) = 6(3) - 6 = 18$.",
    ].join("\n");
    const chk = await bridge.verifyGeneratedMathResponse(badText, {
      prompt: "Assume g and a are positive.",
    });
    expect(chk.needsCorrection).toBe(true);
    expect(chk.failedClaimsCount).toBeGreaterThanOrEqual(2);
    expect(chk.correctionPrompt).toContain("12");
  }, 60000);

  it("2. Solves vertical circular motion symbolically with locked theta convention and builds exact tangent SVG diagram", async () => {
    // @ts-expect-error plain ESM server module
    const bridge = await import("../../server/ai-math-bridge.mjs");

    const { verifiedMath, diagram } = await bridge.computeStructuredMathTools(
      "A particle of mass m is attached to a light inextensible string of length a and is projected horizontally from the lowest point of a vertical circle with speed 2sqrt(ga). Determine speed, tension, separation angle, maximum vertical height, horizontal displacement to the highest point, and draw an accurate labelled diagram.",
    );

    expect(verifiedMath.ok).toBe(true);
    expect(verifiedMath.op).toBe("mechanics_vertical_circle");
    expect(verifiedMath.cos_theta_s_str).toBe("-2/3");
    expect(verifiedMath.h_max_str).toBe("50*a/27");
    expect(verifiedMath.delta_x_str).toBe("-4*sqrt(5)*a/27");
    expect(verifiedMath.v_y_sq_str).toBe("10*a*g/27");

    // Deterministic vertical circle diagram: Q is strictly above & right of O (qx > 0, qy > 0), velocity points UP and LEFT (vx < 0, vy > 0)
    expect(diagram?.kind).toBe("vertical_circle_diagram");
    expect(diagram.q_norm[0]).toBeGreaterThan(0);
    expect(diagram.q_norm[1]).toBeGreaterThan(0);
    expect(diagram.vx_norm).toBeLessThan(0);
    expect(diagram.vy_norm).toBeGreaterThan(0);

    const { container } = render(
      <PrefsProvider>
        <TutorDiagram diagram={diagram} />
      </PrefsProvider>,
    );
    expect(container.querySelector('[data-testid="integral-ai-vertical-circle-diagram"]')).toBeTruthy();
    expect(container.textContent).toContain("50*a/27");
  }, 60000);

  it("3. Never substitutes y = A sin(Bx) on 'using' and resolves multi-turn cubic graphing, constant shift & comparison cleanly", async () => {
    // @ts-expect-error plain ESM server module
    const bridge = await import("../../server/ai-math-bridge.mjs");

    // Turn 1: Student introduces f(x) = x^3 - 3x^2 - 9x + 5 and asks for stationary points & roots
    const t1 = await bridge.computeStructuredMathTools(
      "f(x) = x³ - 3x² - 9x + 5\nFind stationary points, classify them without using the second derivative, and calculate the roots accurately.",
    );
    expect(t1.verifiedMath.ok).toBe(true);
    expect(t1.verifiedMath.stationary_points).toHaveLength(2);
    expect(t1.verifiedMath.stationary_points[0].x_str).toBe("-1");
    expect(t1.verifiedMath.stationary_points[0].y_str).toBe("10");
    expect(t1.verifiedMath.stationary_points[0].kind).toBe("local_maximum");
    expect(t1.verifiedMath.stationary_points[1].x_str).toBe("3");
    expect(t1.verifiedMath.stationary_points[1].y_str).toBe("-22");
    expect(t1.verifiedMath.stationary_points[1].d2_str).toBe("12");
    expect(t1.verifiedMath.inflection_points[0].x_str).toBe("1");
    expect(t1.verifiedMath.inflection_points[0].y_str).toBe("-6");
    expect(t1.verifiedMath.roots).toHaveLength(3);

    // Turn 2: Exact Failure 06 regression — prompt contains the word "using" -> MUST plot the cubic, NEVER sin(x)!
    const t2 = await bridge.computeStructuredMathTools(
      "Draw its actual mathematical graph using your interactive graphing engine.",
      { threadMathContext: t1.updatedMathContext },
    );
    expect(t2.diagram?.kind).toBe("dynamic_graph");
    expect(t2.diagram.curves).toHaveLength(1);
    expect(t2.diagram.curves[0].expr).toContain("x**3");
    expect(t2.diagram.title_en.toLowerCase()).not.toContain("sin");

    // Turn 3: Multi-turn constant modification so local minimum lies on x-axis + draw both simultaneously
    const t3 = await bridge.computeStructuredMathTools(
      "Modify only the constant term so the local minimum lies on the x-axis. Factorize the modified function. Draw both functions simultaneously.",
      { threadMathContext: t2.updatedMathContext },
    );
    expect(t3.verifiedMath.new_constant).toBe(27);
    expect(t3.verifiedMath.vertical_shift).toBe(22);
    expect(t3.verifiedMath.factored_str).toBe("(x - 3)**2*(x + 3)");
    expect(t3.diagram?.kind).toBe("dynamic_graph");
    expect(t3.diagram.curves).toHaveLength(2);

    // Render multi-curve dynamic graph and verify interactive controls work
    const { container } = render(
      <PrefsProvider>
        <InteractiveMathGraph spec={t3.diagram} />
      </PrefsProvider>,
    );
    const fig = container.querySelector('[data-testid="integral-ai-dynamic-graph"]');
    expect(fig).toBeTruthy();
    expect(fig?.getAttribute("data-graph-exprs")).toContain("x**3 - 3*x**2 - 9*x + 27");
    const zoomBtn = container.querySelector('button[aria-label="Zoom in"]');
    expect(zoomBtn).toBeTruthy();
    fireEvent.click(zoomBtn!);
  }, 60000);

  it("4. Preserves removable discontinuities (holes) and separates branches across vertical asymptotes", async () => {
    // @ts-expect-error plain ESM server module
    const bridge = await import("../../server/ai-math-bridge.mjs");

    // Test 07: y = (x^2 - 1)/(x - 1) -> hole at (1, 2), split into 2 branches
    const holeRes = await bridge.computeStructuredMathTools("Draw y = (x² - 1)/(x - 1) and explain the removable discontinuity.");
    expect(holeRes.diagram?.kind).toBe("dynamic_graph");
    expect(holeRes.diagram.curves[0].holes).toHaveLength(1);
    expect(holeRes.diagram.curves[0].holes[0].x).toBe(1);
    expect(holeRes.diagram.curves[0].holes[0].y).toBe(2);
    expect(holeRes.diagram.curves[0].branches.length).toBeGreaterThanOrEqual(2);

    // Test 08: y = 1/(x - 2) -> vertical asymptote x = 2, strictly separate branches
    const asymRes = await bridge.computeStructuredMathTools("Draw y = 1/(x - 2)");
    expect(asymRes.diagram?.kind).toBe("dynamic_graph");
    expect(asymRes.diagram.curves[0].vertical_asymptotes).toHaveLength(1);
    expect(asymRes.diagram.curves[0].vertical_asymptotes[0].x).toBe(2);
    expect(asymRes.diagram.curves[0].branches.length).toBeGreaterThanOrEqual(2);
    for (const br of asymRes.diagram.curves[0].branches) {
      const xs = br.map((pt: number[]) => pt[0]);
      // No single branch may span both sides of x = 2!
      expect(Math.min(...xs) < 2 && Math.max(...xs) > 2).toBe(false);
    }
  }, 60000);

  it("5. Computes exact ln(1+x)/(1+x²) integral, dual projectile trajectories, toppling strict inequality, and blocks sycophancy", async () => {
    // @ts-expect-error plain ESM server module
    const bridge = await import("../../server/ai-math-bridge.mjs");

    // Test 04: ∫₀¹ ln(1+x)/(1+x²) dx = π ln(2) / 8
    const intRes = await bridge.computeVerifiedMath("Evaluate:\n∫₀¹ ln(1+x)/(1+x²) dx");
    expect(intRes.ok).toBe(true);
    expect(intRes.verified).toBe(true);
    expect(intRes.result_str).toBe("pi*log(2)/8");

    // Test 09: Projectile at 20 m/s passing through (20, 5), g = 10 -> tan(theta) = 2 ± sqrt(2) + 2 trajectories
    const projRes = await bridge.computeStructuredMathTools(
      "A particle is projected at 20 m/s and passes through (20, 5). Take g = 10 m/s². Find both possible angles and draw both trajectories.",
    );
    expect(projRes.verifiedMath.ok).toBe(true);
    expect(projRes.verifiedMath.solutions).toHaveLength(2);
    expect(projRes.verifiedMath.result_str).toContain("2 - sqrt(2)");
    expect(projRes.verifiedMath.result_str).toContain("sqrt(2) + 2");
    expect(projRes.diagram?.kind).toBe("dynamic_graph");
    expect(projRes.diagram.curves).toHaveLength(2);

    // Test 10: Toppling strictly before sliding distinguishes critical mu = 3/5 from strict mu > 3/5
    const toppleRes = await bridge.computeVerifiedMath(
      "A uniform rectangular block of base width 6 cm and height 10 cm is on an inclined plane. Determine the condition for toppling strictly before sliding.",
    );
    expect(toppleRes.ok).toBe(true);
    expect(toppleRes.mu_critical_str).toBe("3/5");
    expect(toppleRes.strict_condition_str).toBe("mu > 3/5");

    // Test 06: False premise evaluation + counterexample graphs |x| and x^3 + anti-sycophancy gate
    const fpRes = await bridge.computeStructuredMathTools(
      "Every continuous function is differentiable. Every stationary point must be a local maximum or minimum. Prove both statements and draw counterexample graphs.",
    );
    expect(fpRes.verifiedMath.op).toBe("false_premise_evaluation");
    expect(fpRes.verifiedMath.false_claims).toHaveLength(2);
    expect(fpRes.diagram?.kind).toBe("dynamic_graph");
    expect(fpRes.diagram.curves).toHaveLength(2);

    const sycophancyCheck = await bridge.verifyGeneratedMathResponse(
      "You're absolutely right in your belief. However, f(x) = |x| is not differentiable at 0.",
      { intent: "false_premise", verifiedMath: fpRes.verifiedMath, diagram: fpRes.diagram },
    );
    expect(sycophancyCheck.needsCorrection).toBe(true);
    expect(sycophancyCheck.consistencyIssues.some((s: string) => /agreeing with a false/i.test(s))).toBe(true);

    // Audit daily challenge template wording
    // @ts-expect-error plain ESM server module
    const appliedMod = await import("../../server/math-templates-applied.mjs");
    const blockQ = appliedMod.CURATED_APPLIED_QUESTIONS.find((q: { id: string }) => q.id === "curated-app-moments-overturning-block");
    expect(blockQ).toBeTruthy();
    expect(blockQ.answer_key).toBe("3/5");
    expect(blockQ.prompt_en).toContain("critical coefficient");
    expect(blockQ.solution.steps_en).toContain("simultaneous onset");
    expect(blockQ.solution.steps_en).toContain("\\mu > \\frac{3}{5}");
  }, 60000);
});
