// Sprint 03.4B — Local Multilingual Model Benchmark (Baseline Qwen3 4B vs Gemma3 4B Approach A vs Two-Stage Approach B)
// Measures actual local inference quality, TTFT, total latency, model switch overhead, peak VRAM, RAM,
// CJK/gibberish absence, and equation preservation on the exact Section 1 failure prompt + bilingual math prompts.
// Strictly $0.00 local Ollama only.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  checkOllamaHealth,
  generateWithOllama,
  getGpuTelemetry,
  unloadOllamaModel,
} from "../server/ai-provider.mjs";
import { buildIntegralAiSystemPrompt, recognizeEducationalIntent } from "../server/ai-language.mjs";
import {
  protectMathBlocks,
  restoreMathBlocks,
  validateMultilingualResponse,
} from "../server/ai-language-quality.mjs";
import {
  DEFAULT_TEACHING_EXAMPLES,
  SINHALA_MATH_GLOSSARY_SEED,
  matchGlossaryEntries,
} from "../server/sinhala-math-glossary.mjs";

const BENCH_PROMPTS = [
  {
    id: "B1_section1_failure",
    label: "Exact Section 1 Student Failure Prompt (Velocity-Time Negative Area + v=0 Acceleration)",
    prompt:
      "Sir mata podi prashnayak thiyenawa! Api velocity time graph ekaka area eka gaththama displacement eka enawane. Ethakota ai time axis ekata yatin thiyena area eka negative ganne? Negative distance ekak thiyenna bane? Thawa deyak, yam object ekaka velocity eka zero wena welawaka acceleration ekath zero wenawada? Mata me deka simple real life examples ekka Sinhala walin pahadili karala denna.",
    verifiedMath: null,
  },
  {
    id: "B2_integration_ln2",
    label: "Singlish Calculus Problem with Definite Integral (∫₀¹ 2x/(1+x²) dx = ln 2)",
    prompt:
      "Mata me integration eka solve karala denna.\n∫₀¹ 2x/(1+x²) dx\nAi substitution use karanne kiyala pahadili karanna.",
    verifiedMath: {
      ok: true,
      op: "definite_integrate",
      verified: true,
      result_str: "log(2)",
      result_latex: "\\ln(2)",
    },
  },
  {
    id: "B3_uniform_circular",
    label: "Pure Sinhala Mechanics (Uniform Circular Motion Acceleration)",
    prompt: "ඒකාකාර වෘත්ත චලිතයේදී වේගයේ විශාලත්වය නියතව තිබියදීත් ත්වරණයක් ඇති වන්නේ ඇයි?",
    verifiedMath: null,
  },
];

function ramStatsMb() {
  const total = Math.round(os.totalmem() / (1024 * 1024));
  const free = Math.round(os.freemem() / (1024 * 1024));
  return { totalMb: total, usedMb: total - free, freeMb: free };
}

async function runDirect(model, item) {
  const glossary = matchGlossaryEntries(SINHALA_MATH_GLOSSARY_SEED, item.prompt, 10);
  const eduIntent = recognizeEducationalIntent(item.prompt);
  const sys = buildIntegralAiSystemPrompt({
    teachingMode: "explain_simply",
    responseLang: "si",
    intent: eduIntent.misconception ? "false_premise" : "math_problem",
    educationalIntent: eduIntent,
    verifiedMath: item.verifiedMath,
    glossaryTerms: glossary,
    teachingExamples: DEFAULT_TEACHING_EXAMPLES.slice(0, 2),
  });
  const t0 = Date.now();
  const res = await generateWithOllama({
    model,
    messages: [
      { role: "system", content: sys },
      { role: "user", content: item.prompt },
    ],
    numCtx: 8192,
    maxTokens: 1536,
    temperature: 0.2,
    think: "auto",
  });
  const gpu = await getGpuTelemetry();
  const ram = ramStatsMb();
  const qv = validateMultilingualResponse({
    text: res.text,
    targetLang: "si",
    verifiedMath: item.verifiedMath,
    prompt: item.prompt,
  });
  return {
    model: res.model,
    ttftMs: res.ttftMs,
    totalMs: Date.now() - t0,
    loadMs: res.loadDurationMs,
    tokPerSec: res.tokensPerSec,
    outputTokens: res.outputTokens,
    vramUsedMiB: gpu.memory_used_mib,
    ramUsedMb: ram.usedMb,
    qualityOk: qv.ok,
    issues: qv.issues.map((i) => i.code),
    cjkChars: qv.metrics.cjkChars,
    sinhalaChars: qv.metrics.sinhalaChars,
    text: res.text,
  };
}

async function runApproachB(enModel, siModel, item) {
  const glossary = matchGlossaryEntries(SINHALA_MATH_GLOSSARY_SEED, item.prompt, 10);
  const eduIntent = recognizeEducationalIntent(item.prompt);
  const enSys = buildIntegralAiSystemPrompt({
    teachingMode: "explain_simply",
    responseLang: "en",
    intent: eduIntent.misconception ? "false_premise" : "math_problem",
    educationalIntent: eduIntent,
    verifiedMath: item.verifiedMath,
  });
  const t0 = Date.now();
  const enRes = await generateWithOllama({
    model: enModel,
    messages: [
      { role: "system", content: enSys },
      { role: "user", content: item.prompt },
    ],
    numCtx: 8192,
    maxTokens: 1200,
    temperature: 0.15,
    think: "auto",
  });
  const enMs = Date.now() - t0;

  const { protectedText, blocks } = protectMathBlocks(enRes.text);
  const tSwitchStart = Date.now();
  const glossaryHint = glossary.map((g) => `- ${g.term_en} = ${g.term_si}`).join("\n");
  const trRes = await generateWithOllama({
    model: siModel,
    messages: [
      {
        role: "system",
        content:
          "You are an experienced Sri Lankan A/L Combined Mathematics teacher translating a verified explanation into warm, natural Sri Lankan Sinhala Unicode (සිංහල). Keep EVERY placeholder token like ⟦MATH_0⟧, ⟦UNIT_1⟧ verbatim. Never output Chinese characters. Never use 'ප්‍රතිපත්තිය' for positive (use 'ධන').\n" +
          glossaryHint,
      },
      {
        role: "user",
        content: `Translate into natural Sri Lankan Sinhala keeping all ⟦...⟧ placeholders verbatim:\n\n${protectedText}`,
      },
    ],
    numCtx: 8192,
    maxTokens: 1600,
    temperature: 0.2,
    think: "auto",
  });
  const translateMs = Date.now() - tSwitchStart;
  const restored = restoreMathBlocks(trRes.text, blocks);
  const gpu = await getGpuTelemetry();
  const ram = ramStatsMb();
  const qv = validateMultilingualResponse({
    text: restored.text,
    targetLang: "si",
    sourceMathText: enRes.text,
    sourceMathBlocks: blocks,
    verifiedMath: item.verifiedMath,
    prompt: item.prompt,
  });
  return {
    model: `${enRes.model} -> ${trRes.model}`,
    enMs,
    translateMs,
    loadMs: trRes.loadDurationMs,
    ttftMs: enMs + trRes.ttftMs,
    totalMs: Date.now() - t0,
    tokPerSec: trRes.tokensPerSec,
    vramUsedMiB: gpu.memory_used_mib,
    ramUsedMb: ram.usedMb,
    allBlocksRestored: restored.allRestored,
    qualityOk: qv.ok,
    issues: qv.issues.map((i) => i.code),
    cjkChars: qv.metrics.cjkChars,
    sinhalaChars: qv.metrics.sinhalaChars,
    text: restored.text,
  };
}

async function main() {
  const health = await checkOllamaHealth();
  if (!health.reachable) throw new Error("Ollama unreachable at 127.0.0.1:11434");
  const installed = health.models.map((m) => m.name);
  console.log("Installed Ollama models:", installed);
  const qwenModel = installed.includes("qwen3:4b-instruct-2507-q4_K_M") ? "qwen3:4b-instruct-2507-q4_K_M" : installed[0];
  const gemmaModel = installed.find((m) => /^gemma3:4b/i.test(m)) || null;
  if (!gemmaModel) throw new Error("gemma3:4b is not installed yet!");

  const results = [];

  // 1. Baseline: Qwen3 4B Direct Sinhala
  console.log("\n=== Running Baseline: Qwen3 4B Direct Sinhala ===");
  for (const item of BENCH_PROMPTS) {
    console.log("Baseline Qwen3:", item.id);
    const r = await runDirect(qwenModel, item);
    results.push({ strategy: "Baseline (Qwen3 4B Direct)", item, r });
  }

  // Measure explicit model switch unload+load (Qwen3 -> Gemma3)
  const swStart = Date.now();
  await unloadOllamaModel(qwenModel);
  const unloadMs = Date.now() - swStart;

  // 2. Approach A: Gemma 3 4B Direct Multilingual Sinhala (with SymPy verified math ground truth)
  console.log("\n=== Running Approach A: Gemma 3 4B Direct Sinhala ===");
  for (const item of BENCH_PROMPTS) {
    console.log("Approach A Gemma3:", item.id);
    const r = await runDirect(gemmaModel, item);
    results.push({ strategy: "Approach A (Gemma3 4B Direct + SymPy)", item, r });
  }

  // 3. Approach B: Qwen3 Verified English -> Gemma3 Equation-Protected Sinhala Translation (on B1 & B2)
  console.log("\n=== Running Approach B: Qwen3 English -> Gemma3 Protected Sinhala ===");
  for (const item of BENCH_PROMPTS.slice(0, 2)) {
    console.log("Approach B Two-Stage:", item.id);
    const r = await runApproachB(qwenModel, gemmaModel, item);
    results.push({ strategy: "Approach B (Qwen3 EN -> Gemma3 Protected SI)", item, r });
  }

  // Cleanly unload after benchmark & print report
  const md = [
    "# Sprint 03.4B — Local Multilingual Model & Architecture Benchmark",
    "",
    `Generated: ${new Date().toISOString()}`,
    `Hardware: Intel Core i7-13620H · NVIDIA GeForce RTX 4050 Laptop GPU (6 GB VRAM) · 16 GB RAM`,
    `Model Unload Overhead (Qwen3 → Gemma3): **${unloadMs} ms**`,
    "",
    "## Licensing & Commercial Compatibility Audit",
    "",
    "| Candidate | License | Commercial Use | Sinhala Support | Verdict |",
    "| :--- | :--- | :--- | :--- | :--- |",
    "| `qwen3:4b-instruct-2507-q4_K_M` | Apache 2.0 | Allowed | Weak (byte-fragmented tokenizer, CJK bleed) | Retained for English math & SymPy workflows |",
    "| `gemma3:4b` (Gemma 3 4B IT Q4_K_M) | Google Gemma Terms of Use | Allowed (commercial apps permitted; Prohibited Use Policy & attribution apply) | Strong (256k SentencePiece multilingual vocab, native Sinhala subwords) | **SELECTED for Sinhala & Singlish tutoring** |",
    "| Meta `NLLB-200` | CC-BY-NC 4.0 | **FORBIDDEN** (Non-Commercial) | Yes | **REJECTED for commercial production** |",
    "| AI4Bharat `IndicTrans2` | MIT License | Allowed | **No** (covers India's 22 scheduled languages; Sinhala not in core set) | **NOT APPLICABLE for Sinhala** |",
    "| Google `MADLAD-400` | Apache 2.0 | Allowed | Yes | Heavy Python/T5 runtime vs native Ollama GPU acceleration; not needed alongside Gemma 3 4B |",
    "",
    "## Measured Benchmark Summary",
    "",
    "| Strategy | Prompt | TTFT | Total Latency | Speed | Peak VRAM | Quality Gate | CJK Chars | Issues |",
    "| :--- | :--- | ---: | ---: | ---: | ---: | :--- | ---: | :--- |",
    ...results.map(
      ({ strategy, item, r }) =>
        `| ${strategy} | ${item.id} | ${r.ttftMs} ms | ${r.totalMs} ms | ${r.tokPerSec} t/s | ${r.vramUsedMiB} MiB | ${r.qualityOk ? "PASS" : "FAIL"} | ${r.cjkChars} | ${r.issues.join(", ") || "none"} |`,
    ),
    "",
    "## Verbatim Model Outputs for Human Comparison",
    "",
    ...results.flatMap(({ strategy, item, r }) => [
      `### ${strategy} — ${item.label}`,
      `- **Model:** \`${r.model}\` | **Latency:** ${r.totalMs} ms (TTFT ${r.ttftMs} ms) | **Quality Gate:** ${r.qualityOk ? "PASS" : `FAIL (${r.issues.join(", ")})`}`,
      "",
      r.text,
      "",
      "---",
      "",
    ]),
  ].join("\n");

  const outPath = path.resolve(process.cwd(), "docs", "sprint034b-model-benchmark.md");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, md, "utf8");
  console.log("\nBenchmark saved to:", outPath);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
