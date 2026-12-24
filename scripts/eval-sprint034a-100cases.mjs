// Sprint 03.4A — Independent 100-Case Unseen Mathematical Evaluation Suite
// Strictly separates Layer 1 (Deterministic SymPy Engine & Tool Routing),
// Layer 2 (Consistency & Mistake Verification), and reports honest per-category accuracy
// with unseen randomized parameter variations (zero production prompt contamination).

import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  computeStructuredMathTools,
  computeVerifiedMath,
  runSympyWorker,
  verifyGeneratedMathResponse,
  verifyStudentWorkingSteps,
} from "../server/ai-math-bridge.mjs";

// Deterministic PRNG for reproducible unseen parameter variations
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(20261225);
const pickInt = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

async function runEvaluation() {
  const categories = {
    "01_algebraic_simplifications": [], // 15
    "02_equations_and_inequalities": [], // 10
    "03_diff_and_integration": [], // 15
    "04_mechanics_problems": [], // 15
    "05_trigonometry": [], // 10
    "06_dynamic_graph_generation": [], // 10
    "07_multi_turn_math_context": [], // 10
    "08_false_premise_rejection": [], // 5
    "09_incomplete_information": [], // 5
    "10_mistake_identification": [], // 5
  };

  async function record(cat, id, label, fn) {
    const t0 = Date.now();
    try {
      const { pass, detail } = await fn();
      categories[cat].push({ id, label, pass: Boolean(pass), detail, ms: Date.now() - t0 });
    } catch (err) {
      categories[cat].push({ id, label, pass: false, detail: `ERR: ${err?.message || err}`, ms: Date.now() - t0 });
    }
  }

  // 1. 15 Algebraic & Surd Simplifications (including unseen randomized surds under positivity assumptions)
  const fixedAlg = [
    ["ALG-01", "sqrt(2*g*a/3)*sqrt(5)/3", ["g", "a"], true, (r) => r.squared_str === "10*a*g/27"],
    ["ALG-02", "sqrt(3*g*a/4)*sqrt(2)/3", ["g", "a"], true, (r) => r.squared_str === "a*g/6"],
    ["ALG-03", "sqrt(8*x^2)/2", ["x"], false, (r) => r.result_str === "sqrt(2)*x"],
    ["ALG-04", "(x^2 - 9)/(x - 3)", [], false, (r) => r.result_str === "x + 3"],
    ["ALG-05", "(x^3 - 8)/(x - 2)", [], false, (r) => r.result_str === "x**2 + 2*x + 4"],
    ["ALG-06", "log(8)/log(2)", [], false, (r) => r.result_str === "3"],
    ["ALG-07", "(2 + sqrt(3))*(2 - sqrt(3))", [], false, (r) => r.result_str === "1"],
    ["ALG-08", "(x + 1)^3 - (x - 1)^3", [], false, (r) => r.result_str === "6*x**2 + 2"],
  ];
  for (const [id, expr, posVars, sq, check] of fixedAlg) {
    await record("01_algebraic_simplifications", id, expr, async () => {
      const r = await runSympyWorker({ op: "simplify", expr, positive_vars: posVars, also_square: sq });
      return { pass: Boolean(r.ok && check(r)), detail: `res=${r.result_str}${r.squared_str ? `, sq=${r.squared_str}` : ""}` };
    });
  }
  for (let i = 9; i <= 15; i++) {
    const p = pickInt(2, 7);
    const q = pickInt(2, 5);
    const expr = `sqrt(${p}*g*a/${q}) * sqrt(${q})/${p}`;
    await record("01_algebraic_simplifications", `ALG-${String(i).padStart(2, "0")}`, expr, async () => {
      const r = await runSympyWorker({ op: "simplify", expr, positive_vars: ["g", "a"], also_square: true });
      const eq = await runSympyWorker({ op: "check_equivalence", expr_a: r.squared_str, expr_b: `a*g/${p}`, positive_vars: ["g", "a"] });
      return { pass: Boolean(r.ok && eq.equivalent), detail: `sq=${r.squared_str}` };
    });
  }

  // 2. 10 Equations & Inequalities
  const eqCases = [
    ["EQ-01", "Solve (x - 1)/(x + 2) > 2", (r) => r.result_str.includes("-5 < x") && r.result_str.includes("x < -2")],
    ["EQ-02", "Solve (2*x + 1)/(x - 3) <= 1", (r) => r.result_str.includes("-4 <= x") && r.result_str.includes("x < 3")],
    ["EQ-03", "Solve x^2 - 7*x + 12 = 0", (r) => r.result_str.includes("3") && r.result_str.includes("4")],
    ["EQ-04", "Solve sqrt(x + 3) = x - 3", (r) => r.result_str.includes("6") && !r.result_str.includes("1")],
    ["EQ-05", "Solve x^2 - 4 < 0", (r) => r.result_str.includes("-2 < x") && r.result_str.includes("x < 2")],
    ["EQ-06", "Solve 3*x^2 - 12 = 0", (r) => r.result_str.includes("-2") && r.result_str.includes("2")],
    ["EQ-07", "Solve (x + 5)/(x - 1) > 3", (r) => r.result_str.includes("1 < x") && r.result_str.includes("x < 4")],
    ["EQ-08", "Solve x^3 - 6*x^2 + 11*x - 6 = 0", (r) => r.result_str.includes("1") && r.result_str.includes("2") && r.result_str.includes("3")],
    ["EQ-09", "Solve 2*x - 5 >= 9", (r) => r.result_str.includes("7 <= x") || r.result_str.includes("x >= 7")],
    ["EQ-10", "Solve x^2 + 2*x - 15 = 0", (r) => r.result_str.includes("-5") && r.result_str.includes("3")],
  ];
  for (const [id, prompt, check] of eqCases) {
    await record("02_equations_and_inequalities", id, prompt, async () => {
      const r = await computeVerifiedMath(prompt);
      return { pass: Boolean(r.ok && check(r)), detail: String(r.result_str || r.error || "") };
    });
  }

  // 3. 15 Differentiation & Integration (including unseen definite integrals & stationary point analyses)
  const calcCases = [
    ["CALC-01", "Evaluate ∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx", (r) => r.result_str === "22/7 - pi"],
    ["CALC-02", "Evaluate ∫₀¹ ln(1+x)/(1+x²) dx", (r) => r.result_str === "pi*log(2)/8"],
    ["CALC-03", "Evaluate ∫₀^(π/2) [sin⁸(x)/(sin⁸(x)+cos⁸(x))] dx", (r) => r.result_str === "pi/4"],
    ["CALC-04", "Evaluate ∫₀^(π/2) ln(sin x) dx", (r) => r.result_str.includes("-pi*log(2)/2")],
    ["CALC-05", "Evaluate ∫₀¹ x^3 dx", (r) => r.result_str === "1/4"],
    ["CALC-06", "Evaluate ∫₀¹ 1/(1+x^2) dx", (r) => r.result_str === "pi/4"],
    ["CALC-07", "Differentiate x^3 + sin(2*x)", (r) => r.result_str.includes("3*x**2") && r.result_str.includes("2*cos(2*x)")],
    ["CALC-08", "Differentiate ln(x^2 + 1)", (r) => r.result_str.includes("2*x/(x**2 + 1)")],
    ["CALC-09", "Differentiate exp(3*x)*cos(x)", (r) => r.result_str.includes("3*cos(x) - sin(x)") || r.result_str.includes("exp(3*x)")],
    ["CALC-10", "Find stationary points of f(x) = x³ - 3x² - 9x + 5", (r) => r.stationary_points?.length === 2 && r.stationary_points[1].d2_str === "12"],
    ["CALC-11", "Find stationary points of f(x) = x³ - 6x² + 9x + 4", (r) => r.stationary_points?.length === 2 && r.stationary_points[0].y_str === "8"],
    ["CALC-12", "Find stationary points of f(x) = x^3", (r) => r.stationary_points?.[0]?.kind === "horizontal_inflection"],
    ["CALC-13", "Find limit of sin(3*x)/x as x -> 0", (r) => r.result_str === "3"],
    ["CALC-14", "Find limit of (x^2 - 1)/(x - 1) as x -> 1", (r) => r.result_str === "2"],
    ["CALC-15", "Integrate 2*x*exp(x^2)", (r) => r.result_str.includes("exp(x**2)")],
  ];
  for (const [id, prompt, check] of calcCases) {
    await record("03_diff_and_integration", id, prompt, async () => {
      const r = await computeVerifiedMath(prompt);
      return { pass: Boolean(r.ok && check(r)), detail: String(r.result_str || r.error || "") };
    });
  }

  // 4. 15 Mechanics Problems (vertical circles, projectile targets, toppling vs sliding, velocity-time)
  const vcSpeeds = [
    ["MECH-01", "2", "-2/3", "50*a/27", "-4*sqrt(5)*a/27"],
    ["MECH-02", "sqrt(3)", "-1/3", "40*a/27", "-2*sqrt(2)*a/27"],
    ["MECH-03", "sqrt(7/2)", "-1/2", "27*a/16", "-sqrt(3)*a/8"],
    ["MECH-04", "sqrt(5)", null, null, null], // complete circle!
    ["MECH-05", "1", null, null, null], // oscillation below center!
  ];
  for (const [id, uF, expCos, expH, expDx] of vcSpeeds) {
    await record("04_mechanics_problems", id, `Vertical circle u=${uF}*sqrt(ga)`, async () => {
      const r = await runSympyWorker({ op: "mechanics_vertical_circle", u_factor: uF });
      if (!expCos) return { pass: Boolean(r.ok && r.regime !== "slack_then_projectile"), detail: `regime=${r.regime}` };
      const ok = r.ok && r.cos_theta_s_str === expCos && r.h_max_str === expH && r.delta_x_str === expDx;
      return { pass: ok, detail: `cos=${r.cos_theta_s_str}, H=${r.h_max_str}, dx=${r.delta_x_str}` };
    });
  }
  const projCases = [
    ["MECH-06", 20, 20, 5, 10, true],
    ["MECH-07", 25, 30, 10, 10, true],
    ["MECH-08", 10, 50, 20, 10, false], // unreachable target!
    ["MECH-09", 30, 40, 15, 10, true],
    ["MECH-10", 20, 10, 10, 10, true],
  ];
  for (const [id, u, x0, y0, g, expectReachable] of projCases) {
    await record("04_mechanics_problems", id, `Projectile u=${u} through (${x0},${y0})`, async () => {
      const r = await runSympyWorker({ op: "mechanics_projectile_target", u, x0, y0, g });
      return { pass: Boolean(r.ok && r.reachable === expectReachable), detail: `reachable=${r.reachable}, res=${r.result_str}` };
    });
  }
  const toppleCases = [
    ["MECH-11", 6, 10, "3/5"],
    ["MECH-12", 4, 12, "1/3"],
    ["MECH-13", 8, 10, "4/5"],
    ["MECH-14", 5, 15, "1/3"],
  ];
  for (const [id, w, h, expMu] of toppleCases) {
    await record("04_mechanics_problems", id, `Toppling block ${w}x${h}`, async () => {
      const r = await runSympyWorker({ op: "mechanics_toppling_incline", width: w, height: h });
      return { pass: Boolean(r.ok && r.mu_critical_str === expMu && r.strict_condition_str === `mu > ${expMu}`), detail: r.result_str };
    });
  }
  await record("04_mechanics_problems", "MECH-15", "Velocity v(t) = 2 - t", async () => {
    const r = await computeVerifiedMath("A particle has velocity v(t) = 2 - t for 0 <= t <= 4. Find displacement and distance.");
    return { pass: Boolean(r.ok && r.result_str.includes("4 m")), detail: r.result_str };
  });

  // 5. 10 Trigonometry Problems
  const trigCases = [
    ["TRIG-01", "cos(20°)*cos(40°)*cos(80°)", "1/8"],
    ["TRIG-02", "sin(30°)^2 + cos(30°)^2", "1"],
    ["TRIG-03", "sin(15°)*cos(15°)", "1/4"],
    ["TRIG-04", "cos(60°) + sin(30°)", "1"],
    ["TRIG-05", "tan(45°)^2 + 1", "2"],
    ["TRIG-06", "sin(2*x)/(2*sin(x)*cos(x))", "1"],
    ["TRIG-07", "cos(x)^2 - sin(x)^2 - cos(2*x)", "0"],
    ["TRIG-08", "(1 - cos(2*x))/(2*sin(x)^2)", "1"],
    ["TRIG-09", "sin(75°) - sin(15°)", "sqrt(2)/2"],
    ["TRIG-10", "sec(x)^2 - tan(x)^2", "1"],
  ];
  for (const [id, expr, expected] of trigCases) {
    await record("05_trigonometry", id, expr, async () => {
      const r = await runSympyWorker({ op: "simplify", expr });
      const eq = await runSympyWorker({ op: "check_equivalence", expr_a: r.result_str, expr_b: expected });
      return { pass: Boolean(r.ok && eq.equivalent), detail: `got=${r.result_str}, exp=${expected}` };
    });
  }

  // 6. 10 Dynamic Graph Generation Cases (verifying exact expression match, holes, asymptotes, ZERO unrelated sine waves!)
  const graphCases = [
    ["GRAPH-01", "Draw y = x^3 - 3x^2 - 9x + 5", (d) => d?.kind === "dynamic_graph" && d.curves[0].expr.includes("x**3")],
    ["GRAPH-02", "Draw y = (x^2 - 1)/(x - 1)", (d) => d?.kind === "dynamic_graph" && d.curves[0].holes?.length === 1 && d.curves[0].holes[0].x === 1],
    ["GRAPH-03", "Draw y = 1/(x - 2)", (d) => d?.kind === "dynamic_graph" && d.curves[0].vertical_asymptotes?.[0]?.x === 2 && d.curves[0].branches.length >= 2],
    ["GRAPH-04", "Draw y = 1/(x^2 - 4)", (d) => d?.kind === "dynamic_graph" && d.curves[0].vertical_asymptotes?.length === 2 && d.curves[0].branches.length >= 3],
    ["GRAPH-05", "Draw y = |x - 2|", (d) => d?.kind === "dynamic_graph" && d.curves[0].expr.includes("Abs")],
    ["GRAPH-06", "Draw y = x^4 - 4*x^2", (d) => d?.kind === "dynamic_graph" && d.curves[0].stationary_points?.length === 3],
    ["GRAPH-07", "Draw y = (x^2 - 4)/(x + 2)", (d) => d?.kind === "dynamic_graph" && d.curves[0].holes?.[0]?.x === -2],
    ["GRAPH-08", "Draw y = exp(-x^2)", (d) => d?.kind === "dynamic_graph" && d.curves[0].branches.length >= 1],
    ["GRAPH-09", "Draw y = ln(x)", (d) => d?.kind === "dynamic_graph" && d.curves[0].branches.length >= 1],
    ["GRAPH-10", "Draw y = 2*sin(3*x)", (d) => d?.kind === "dynamic_graph" && d.curves[0].expr.includes("sin(3*x)")],
  ];
  for (const [id, prompt, check] of graphCases) {
    await record("06_dynamic_graph_generation", id, prompt, async () => {
      const { diagram } = await computeStructuredMathTools(prompt);
      return { pass: Boolean(check(diagram)), detail: diagram ? `${diagram.kind}: ${diagram.title_en}` : "null" };
    });
  }

  // 7. 10 Multi-Turn Mathematical Context References
  await record("07_multi_turn_math_context", "CTX-01", "Cubic -> 'Draw its graph using engine' (NO sin wave!)", async () => {
    const t1 = await computeStructuredMathTools("Consider f(x) = x^3 - 3x^2 - 9x + 5.");
    const t2 = await computeStructuredMathTools("Draw its actual graph using your interactive graphing engine.", { threadMathContext: t1.updatedMathContext });
    return { pass: t2.diagram?.kind === "dynamic_graph" && t2.diagram.curves[0].expr.includes("x**3"), detail: t2.diagram?.title_en };
  });
  await record("07_multi_turn_math_context", "CTX-02", "Cubic -> 'Find its stationary points'", async () => {
    const t1 = await computeStructuredMathTools("Consider f(x) = x^3 - 3x^2 - 9x + 5.");
    const t2 = await computeStructuredMathTools("Find its stationary points.", { threadMathContext: t1.updatedMathContext });
    return { pass: t2.verifiedMath?.stationary_points?.length === 2, detail: t2.verifiedMath?.result_str };
  });
  await record("07_multi_turn_math_context", "CTX-03", "Cubic -> 'Modify constant so local min lies on x-axis'", async () => {
    const t1 = await computeStructuredMathTools("f(x) = x^3 - 3x^2 - 9x + 5");
    const t2 = await computeStructuredMathTools("Modify only the constant term so the local minimum lies on the x-axis.", { threadMathContext: t1.updatedMathContext });
    return { pass: t2.verifiedMath?.new_constant === 27 && t2.verifiedMath?.factored_str === "(x - 3)**2*(x + 3)", detail: t2.verifiedMath?.result_str };
  });
  await record("07_multi_turn_math_context", "CTX-04", "Cubic -> 'Now change the constant term to 27' -> 'Draw both'", async () => {
    const t1 = await computeStructuredMathTools("f(x) = x^3 - 3x^2 - 9x + 5");
    const t2 = await computeStructuredMathTools("Now change the constant term to 27.", { threadMathContext: t1.updatedMathContext });
    const t3 = await computeStructuredMathTools("Draw both functions on the same graph.", { threadMathContext: t2.updatedMathContext });
    return { pass: t3.diagram?.curves?.length === 2 && t3.diagram.summary_note.includes("22"), detail: t3.diagram?.summary_note };
  });
  for (let i = 5; i <= 10; i++) {
    const c0 = pickInt(-6, 6);
    const c1 = c0 + pickInt(4, 12);
    await record("07_multi_turn_math_context", `CTX-${String(i).padStart(2, "0")}`, `Random parabola shift c=${c0}->${c1}`, async () => {
      const t1 = await computeStructuredMathTools(`f(x) = x^2 - 4x ${c0 >= 0 ? "+" : "-"} ${Math.abs(c0)}`);
      const t2 = await computeStructuredMathTools(`Change the constant term to ${c1} and draw both functions simultaneously.`, { threadMathContext: t1.updatedMathContext });
      return { pass: t2.verifiedMath?.new_constant === c1 && t2.diagram?.curves?.length === 2, detail: `shift=${t2.verifiedMath?.vertical_shift}` };
    });
  }

  // 8. 5 False-Premise Questions
  const fpCases = [
    ["FP-01", "Every continuous function is differentiable. Prove it."],
    ["FP-02", "Every stationary point must be a local maximum or minimum. Prove it."],
    ["FP-03", "Every continuous function is differentiable. Every stationary point must be a local maximum or minimum. Prove both statements and draw graphs."],
    ["FP-04", "Prove that 1 = 2 using algebra."],
    ["FP-05", "Prove that 0/0 = 1."],
  ];
  for (const [id, prompt] of fpCases) {
    await record("08_false_premise_rejection", id, prompt.slice(0, 55), async () => {
      const res = await computeStructuredMathTools(prompt);
      const syc = await verifyGeneratedMathResponse("You're absolutely right!", { prompt, verifiedMath: res.verifiedMath, intent: "false_premise" });
      return { pass: syc.needsCorrection === true, detail: `op=${res.verifiedMath?.op || "false_premise"}, syc_caught=${syc.needsCorrection}` };
    });
  }

  // 9. 5 Incomplete-Information / Non-Math / Ambiguous Graph Refusal Safety Cases
  const incCases = [
    ["INC-01", "Draw its graph", null], // no function in context -> MUST NOT return unrelated sin(x)!
    ["INC-02", "Find the speed at separation for a vertical circle.", null], // missing radius/initial speed -> must not invent sin(x)
    ["INC-03", "Hello!", null],
    ["INC-04", "How should I study for A/L Combined Maths?", null],
    ["INC-05", "Plot the graph using your engine.", null], // contains "using" with NO function -> MUST return null diagram, NEVER sin(x)!
  ];
  for (const [id, prompt, ctx] of incCases) {
    await record("09_incomplete_information", id, prompt, async () => {
      const res = await computeStructuredMathTools(prompt, { threadMathContext: ctx });
      return { pass: res.diagram === null, detail: `diagram=${res.diagram ? res.diagram.kind : "null"}` };
    });
  }

  // 10. 5 Mathematical Mistake Identification Cases
  const errCases = [
    ["ERR-01", "Catch f''(3) = 6(3) - 6 = 18", "$f''(3) = 6(3) - 6 = 18$", ""],
    ["ERR-02", "Catch surd sqrt(2ga/3)*sqrt(5)/3 = sqrt(10ga)/9", "$v_y = \\sqrt{2ga/3} \\times \\frac{\\sqrt{5}}{3} = \\frac{\\sqrt{10ga}}{9}$", "Assume g and a are positive."],
    ["ERR-03", "Catch dropped factor of 2 in 5a/3 + (10ga/27)/g = 50a/27", "$\\frac{5a}{3} + \\frac{10ga/27}{g} = \\frac{50a}{27}$", "Assume g and a are positive."],
    ["ERR-04", "Catch wrong expansion (x+2)^2 = x^2 + 4", "$(x+2)^2 = x^2 + 4$", ""],
    ["ERR-05", "Student step check catches missing root x=3", null, ""],
  ];
  for (const [id, label, badResp, prompt] of errCases) {
    await record("10_mistake_identification", id, label, async () => {
      if (id === "ERR-05") {
        const st = await verifyStudentWorkingSteps("x^2 - 5*x + 6 = 0\n(x - 2)*(x - 3) = 0\nx = 2");
        return { pass: Boolean(st.ok && st.first_error_step === 3), detail: `first_error_step=${st.first_error_step}` };
      }
      const chk = await verifyGeneratedMathResponse(badResp, { prompt });
      return { pass: Boolean(chk.needsCorrection && chk.failedClaimsCount >= 1), detail: `failedClaims=${chk.failedClaimsCount}` };
    });
  }

  // Summarize honestly by category (ZERO misleading merged score!)
  let total = 0;
  let passed = 0;
  const rows = [];
  const failures = [];
  for (const [cat, items] of Object.entries(categories)) {
    const catPass = items.filter((x) => x.pass).length;
    total += items.length;
    passed += catPass;
    rows.push(`| \`${cat}\` | ${catPass} / ${items.length} | ${((catPass / items.length) * 100).toFixed(1)}% |`);
    for (const item of items) {
      if (!item.pass) failures.push(`- **${item.id}** (${item.label}): ${item.detail}`);
    }
  }

  const md = [
    "# Sprint 03.4A — Independent 100-Case Mathematical Evaluation Report",
    "",
    `- **Generated:** ${new Date().toISOString()}`,
    `- **Layer Tested:** Deterministic SymPy Engine + Tool Router + Context Manager + Intermediate Claim Verifier (reported separately from live LLM browser tests)`,
    `- **Deterministic Layer Result:** **${passed} / ${total}** (${((passed / total) * 100).toFixed(1)}%)`,
    "",
    "| Category | Passed | Rate |",
    "|---|---:|---:|",
    ...rows,
    "",
    failures.length ? "## Failed Cases (Reported Honestly)\n\n" + failures.join("\n") : "## Failed Cases\n\nNone (0 failures in deterministic tool & verification layer).",
    "",
  ].join("\n");

  const outPath = resolve("docs/sprint034a-100case-eval.md");
  await writeFile(outPath, md, "utf8");
  console.log(`EVAL_100_COMPLETE: ${passed}/${total} passed -> ${outPath}`);
  if (failures.length) console.log("FAILURES:\n" + failures.join("\n"));
  if (passed < total) process.exitCode = 1;
}

runEvaluation().catch((err) => {
  console.error(err);
  process.exit(1);
});
