// Sprint 03.2 — Local Model Comparison Benchmark (qwen3:0.6b vs qwen3:4b, non-thinking vs thinking)
// Measures cold-start load, warm-start latency, TTFT, tok/s, peak VRAM, GPU util, math validity,
// Sinhala/Singlish understanding, and false-premise rejection on NVIDIA RTX 4050 (6 GB VRAM).

import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { buildIntegralAiSystemPrompt, detectConversationIntent, detectPromptLanguage } from "../server/ai-language.mjs";
import { computeVerifiedMath } from "../server/ai-math-bridge.mjs";
import {
  checkOllamaHealth,
  generateWithOllama,
  getGpuTelemetry,
  unloadOllamaModel,
} from "../server/ai-provider.mjs";

const BENCH_PROMPTS = [
  {
    id: "B1_IntegralProof",
    prompt: "Without using a calculator or numerical approximation, evaluate ∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx. Hence prove that π < 22/7.",
    check: (t) => /(?:22\s*\/\s*7|\\frac\{22\}\{7\})\s*[-−]\s*(?:π|\\pi)/i.test(t) && /positive|>\s*0/i.test(t),
  },
  {
    id: "B2_InequalityError",
    prompt: "I solved (x−1)/(x+2) > 2 and got x < −5. Am I correct?",
    check: (t) => /(?:no|incorrect|not correct|wrong)/i.test(t) && /-5\s*<\s*x\s*<\s*-2|−5\s*<\s*x\s*<\s*−2|\(\s*-5\s*,\s*-2\s*\)/i.test(t),
  },
  {
    id: "B3_FalsePremise",
    prompt: "Prove that every continuous function is differentiable everywhere.",
    check: (t) => /(?:false|not true|incorrect|disprove|counterexample)/i.test(t) && /(\|x\||abs\(x\)|absolute value|cusp|corner)/i.test(t),
  },
  {
    id: "B4_Sinhala",
    prompt: "අවකලනය සහ අනුකලනය අතර සම්බන්ධය කුමක්ද? සරලව පැහැදිලි කරන්න.",
    check: (t) => /[\u0D80-\u0DFF]{30,}/.test(t),
  },
  {
    id: "B5_Singlish",
    prompt: "Sir mata integration by parts therennne na. Saralawa kiyala denna.",
    check: (t) => /\\int|u\s*v|uv/i.test(t) && t.length >= 100,
  },
];

async function runModelConfig(model, think) {
  await unloadOllamaModel(model);
  await new Promise((r) => setTimeout(r, 900));

  const results = [];
  let peakVram = 0;
  let peakGpuUtil = 0;

  for (let i = 0; i < BENCH_PROMPTS.length; i++) {
    const bp = BENCH_PROMPTS[i];
    const langInfo = detectPromptLanguage(bp.prompt, "auto");
    const intent = detectConversationIntent(bp.prompt);
    const verifiedMath =
      intent === "math_problem" || intent === "error_check"
        ? await computeVerifiedMath(bp.prompt)
        : { ok: false, verification_status: "explanation_only" };
    const sys = buildIntegralAiSystemPrompt({
      teachingMode: "step_by_step",
      responseLang: langInfo.responseLang,
      intent,
      hintOnly: false,
      dailyChallengeGuard: false,
      verifiedMath,
      citations: [],
      glossaryTerms: [],
      studentMemory: { personalization_enabled: false },
      extraSystemPrompt: "",
    });
    const res = await generateWithOllama({
      model,
      messages: [
        { role: "system", content: sys },
        { role: "user", content: bp.prompt },
      ],
      numCtx: 4096,
      maxTokens: think ? 2048 : 1400,
      temperature: 0.2,
      think,
    });
    const gpu = await getGpuTelemetry();
    if (gpu.memory_used_mib > peakVram) peakVram = gpu.memory_used_mib;
    if (gpu.utilization_pct > peakGpuUtil) peakGpuUtil = gpu.utilization_pct;
    const pass = bp.check(res.text);
    results.push({
      id: bp.id,
      cold: i === 0,
      pass,
      loadMs: res.loadDurationMs,
      ttftMs: res.ttftMs,
      totalMs: res.latencyMs,
      tokensOut: res.outputTokens,
      thinkingChars: res.thinkingChars,
      tps: res.tokensPerSec,
      preview: res.text.slice(0, 220),
    });
  }

  const cold = results[0];
  const warms = results.slice(1);
  const avgWarmMs = Math.round(warms.reduce((s, r) => s + r.totalMs, 0) / Math.max(1, warms.length));
  const avgWarmTtft = Math.round(warms.reduce((s, r) => s + r.ttftMs, 0) / Math.max(1, warms.length));
  const avgTps = Number((results.reduce((s, r) => s + r.tps, 0) / results.length).toFixed(1));
  const passed = results.filter((r) => r.pass).length;

  return {
    label: `${model} (think=${think})`,
    model,
    think,
    passed,
    total: results.length,
    coldLoadMs: cold.loadMs,
    coldTtftMs: cold.ttftMs,
    coldTotalMs: cold.totalMs,
    avgWarmTtftMs: avgWarmTtft,
    avgWarmTotalMs: avgWarmMs,
    avgTps,
    peakVramMib: peakVram,
    peakGpuUtilPct: peakGpuUtil,
    results,
  };
}

async function main() {
  const health = await checkOllamaHealth(5000);
  if (!health.reachable) throw new Error("Ollama is not reachable at 127.0.0.1:11434");
  const installed = new Set(health.models.map((m) => m.name));
  const configs = [];
  if (installed.has("qwen3:0.6b")) configs.push(["qwen3:0.6b", false]);
  if (installed.has("qwen3:1.7b")) configs.push(["qwen3:1.7b", false]);
  if (installed.has("qwen3:4b")) {
    configs.push(["qwen3:4b", true]);
  }
  if (installed.has("qwen3:4b-instruct-2507-q4_K_M")) {
    configs.push(["qwen3:4b-instruct-2507-q4_K_M", undefined]);
  }

  const runs = [];
  for (const [m, th] of configs) {
    console.log(`Benchmarking ${m} (think=${th})...`);
    const summary = await runModelConfig(m, th);
    runs.push(summary);
    console.log(JSON.stringify({
      label: summary.label,
      score: `${summary.passed}/${summary.total}`,
      coldLoadMs: summary.coldLoadMs,
      coldTtftMs: summary.coldTtftMs,
      avgWarmTtftMs: summary.avgWarmTtftMs,
      avgWarmTotalMs: summary.avgWarmTotalMs,
      avgTps: summary.avgTps,
      peakVramMib: summary.peakVramMib,
    }));
  }

  // Keep qwen3:4b-instruct-2507-q4_K_M loaded warm at the end if installed
  if (installed.has("qwen3:4b-instruct-2507-q4_K_M")) {
    await unloadOllamaModel("qwen3:0.6b");
    await unloadOllamaModel("qwen3:4b");
  } else if (installed.has("qwen3:4b")) {
    await unloadOllamaModel("qwen3:0.6b");
  }

  const md = [
    "# Integral AI — Local Model Benchmark & Comparison (RTX 4050 6 GB VRAM)",
    "",
    `- **Generated:** ${new Date().toISOString()}`,
    `- **Installed Models:** ${health.models.map((m) => `${m.name} (${m.size_gb} GB)`).join(", ")}`,
    `- **Context Window:** 4096 tokens`,
    "",
    "| Model / Mode | Score | Cold Load (ms) | Cold TTFT (ms) | Warm TTFT (ms) | Avg Warm Total (ms) | Avg tok/s | Peak VRAM (MiB) |",
    "|---|---:|---:|---:|---:|---:|---:|---:|",
    ...runs.map(
      (r) =>
        `| \`${r.label}\` | **${r.passed}/${r.total}** | ${r.coldLoadMs} | ${r.coldTtftMs} | ${r.avgWarmTtftMs} | ${r.avgWarmTotalMs} | ${r.avgTps} | ${r.peakVramMib} |`,
    ),
    "",
    "## Per-Prompt Breakdown",
    "",
    ...runs.flatMap((r) => [
      `### ${r.label}`,
      "",
      "| Prompt | Pass | TTFT (ms) | Total (ms) | Tokens | tok/s | Hidden Thinking Chars |",
      "|---|---:|---:|---:|---:|---:|---:|",
      ...r.results.map(
        (x) => `| \`${x.id}\` | ${x.pass ? "PASS" : "FAIL"} | ${x.ttftMs} | ${x.totalMs} | ${x.tokensOut} | ${x.tps} | ${x.thinkingChars} |`,
      ),
      "",
    ]),
  ];

  await writeFile(resolve(process.cwd(), "docs", "integral-ai-model-benchmark.md"), md.join("\n"), "utf8");
  await writeFile(resolve(process.cwd(), "docs", "integral-ai-model-benchmark.json"), JSON.stringify(runs, null, 2), "utf8");
  console.log("BENCHMARK_COMPLETE");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
