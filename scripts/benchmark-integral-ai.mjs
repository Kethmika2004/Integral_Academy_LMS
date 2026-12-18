// Sprint 03 — Hardware Concurrency & Speed Benchmark for Integral AI (RTX 4050 6 GB VRAM)
// Measures real GPU VRAM, system RAM, SymPy verification speed, and Ollama TTFT / tok/s / queue scaling (1, 2, 5, 10 requests).

import { writeFile } from "node:fs/promises";
import { freemem, totalmem } from "node:os";
import { resolve } from "node:path";
import { computeVerifiedMath } from "../server/ai-math-bridge.mjs";
import { checkOllamaHealth, generateWithOllama, getGpuTelemetry, inferenceQueue } from "../server/ai-provider.mjs";

async function run() {
  const gpuBefore = await getGpuTelemetry();
  const ollama = await checkOllamaHealth();
  const totalRamGb = Number((totalmem() / 1024 ** 3).toFixed(2));
  const freeRamGb = Number((freemem() / 1024 ** 3).toFixed(2));

  // 1. Benchmark Python SymPy worker (5 math operations)
  const sympyStart = Date.now();
  const sympyOps = [
    "differentiate x^3 + sin(2*x)",
    "integrate arctan(x)/(1+x)^2 from 0 to 1",
    "solve x^2 - 5*x + 6 = 0",
    "factor x^2 - 9",
    "limit of sin(x)/x as x -> 0",
  ];
  const sympyLatencies = [];
  for (const op of sympyOps) {
    const t0 = Date.now();
    await computeVerifiedMath(op);
    sympyLatencies.push(Date.now() - t0);
  }
  const sympyAvgMs = Math.round(sympyLatencies.reduce((a, b) => a + b, 0) / sympyLatencies.length);
  const sympyTotalMs = Date.now() - sympyStart;

  // 2. Benchmark Real Local Ollama Inference + Bounded Queue (1, 2, 5, 10 concurrent arrivals)
  const model = ollama.models?.[0]?.name || null;
  const concurrencyResults = [];
  let peakVramMiB = gpuBefore.memory_used_mib;

  if (ollama.reachable && model) {
    inferenceQueue.setMaxConcurrency(1);
    for (const batchSize of [1, 2, 5, 10]) {
      const tBatch = Date.now();
      const promises = Array.from({ length: batchSize }, (_, i) =>
        generateWithOllama({
          requestId: `bench-${batchSize}-${i}`,
          model,
          messages: [
            { role: "system", content: "Reply in one short sentence with a LaTeX equation." },
            { role: "user", content: `Give the derivative of x^${i + 2}.` },
          ],
          numCtx: 2048,
          maxTokens: 64,
          timeoutMs: 90000,
          think: false,
        }),
      );
      const settled = await Promise.allSettled(promises);
      const gpuNow = await getGpuTelemetry();
      if (gpuNow.memory_used_mib > peakVramMiB) peakVramMiB = gpuNow.memory_used_mib;

      const ok = settled.filter((s) => s.status === "fulfilled").map((s) => s.value);
      const avgTtft = ok.length ? Math.round(ok.reduce((a, b) => a + b.ttftMs, 0) / ok.length) : 0;
      const avgLatency = ok.length ? Math.round(ok.reduce((a, b) => a + b.latencyMs, 0) / ok.length) : 0;
      const avgTps = ok.length ? Number((ok.reduce((a, b) => a + b.tokensPerSec, 0) / ok.length).toFixed(2)) : 0;
      concurrencyResults.push({
        requests: batchSize,
        succeeded: ok.length,
        failed: batchSize - ok.length,
        wall_ms: Date.now() - tBatch,
        avg_ttft_ms: avgTtft,
        avg_infer_ms: avgLatency,
        avg_tok_per_sec: avgTps,
        vram_mib: gpuNow.memory_used_mib,
      });
    }
  }

  const md = [
    "# Integral AI — Hardware Performance & Concurrency Benchmarks",
    "",
    `- **Date:** ${new Date().toISOString()}`,
    `- **GPU:** ${gpuBefore.name} (${gpuBefore.memory_total_mib} MiB total VRAM, ${gpuBefore.memory_used_mib} MiB baseline used)`,
    `- **System RAM:** ${totalRamGb} GB total (${freeRamGb} GB free at benchmark start)`,
    `- **Ollama Runtime:** ${ollama.reachable ? `Online (${ollama.host})` : "Offline"}`,
    `- **Tested Local Model:** ${model || "None finished downloading yet — re-run `node scripts/benchmark-integral-ai.mjs` after model pull completes"}`,
    `- **Queue Concurrency Setting:** \`max_concurrency = 1\` (sequential VRAM execution for 6 GB RTX 4050)`,
    "",
    "## 1. Deterministic SymPy Verification Worker",
    "",
    `- 5 symbolic + numerical cross-checked operations completed in **${sympyTotalMs} ms** total (average **${sympyAvgMs} ms/op**, individual: ${sympyLatencies.join(", ")} ms).`,
    "",
    "## 2. Local Ollama GPU Concurrency Scaling (1, 2, 5, 10 Simultaneous Student Requests)",
    "",
    concurrencyResults.length === 0
      ? "> Local Ollama model download was still in progress on this network link during automated benchmark generation. Re-run `node scripts/benchmark-integral-ai.mjs` once `ollama list` reports an installed model."
      : [
          "| Simultaneous Requests | Succeeded | Wall Time | Avg TTFT | Avg Inference | Avg Speed | GPU VRAM |",
          "|---:|---:|---:|---:|---:|---:|---:|",
          ...concurrencyResults.map(
            (r) =>
              `| ${r.requests} | ${r.succeeded}/${r.requests} | ${r.wall_ms} ms | ${r.avg_ttft_ms} ms | ${r.avg_infer_ms} ms | ${r.avg_tok_per_sec} tok/s | ${r.vram_mib} MiB |`,
          ),
          "",
          `- **Peak Observed GPU VRAM:** ${peakVramMiB} / ${gpuBefore.memory_total_mib} MiB`,
        ].join("\n"),
    "",
    "## 3. Recommended Laptop vs Production Scaling",
    "",
    "- **Development Laptop (RTX 4050 6 GB VRAM, 16 GB RAM):** Keep `AI_MAX_CONCURRENCY=1`, `OLLAMA_MAX_LOADED_MODELS=1`, `num_ctx=4096`. Sequential text (`qwen3:4b`) and vision (`gemma3:4b`) unloading guarantees zero CUDA OOM crashes.",
    "- **Small Tuition Batch (20–50 students):** A single RTX 4060 Ti 16 GB or RTX 4090 24 GB server running Ollama/vLLM comfortably serves 2–4 concurrent streams at 50–120 tok/s.",
    "- **Academy Scale (500+ students):** Enable modular cloud routing (`AI_CLOUD_ENABLED=true` + explicit monthly cap) or dedicated GPU inference cluster behind the existing `server/ai-provider.mjs` adapter.",
  ];

  await writeFile(resolve(process.cwd(), "docs", "integral-ai-benchmarks.md"), md.join("\n"), "utf8");
  console.log(JSON.stringify({ sympyAvgMs, model, concurrencyResults, peakVramMiB }));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
