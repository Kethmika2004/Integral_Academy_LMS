// Sprint 03.4B.2 — Live Multi-Model Free GroqCloud Benchmark (Strictly $0.00 Free Tier)
// Compares all 3 active general chat/math models on GroqCloud Free:
//   1. openai/gpt-oss-120b
//   2. openai/gpt-oss-20b
//   3. qwen/qwen3.8-27b
// Saves incrementally after every call and handles transient network resets cleanly.
// Never prints or logs GROQ_API_KEY. Never substitutes local responses.

import "../server/env-loader.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const API_KEY = String(process.env.GROQ_API_KEY || "").trim();
if (!API_KEY) {
  console.error("GROQ_API_KEY is not configured in server environment.");
  process.exit(1);
}

const TEACHER_SYSTEM = [
  "You are Integral AI, an experienced, patient, encouraging Sri Lankan G.C.E. A/L Combined Mathematics teacher.",
  "Reply in the language matching the student: natural classroom Sri Lankan Sinhala Unicode (සිංහල) for Sinhala or Singlish questions, and clear English for English questions.",
  "Use warm, natural spoken-classroom Sinhala (e.g. 'හිතලා බලමු', 'ගමන් කරනවා', 'අඩු වෙනවා') — NEVER stiff literal translation, NEVER unnecessary emojis, NEVER decorative horizontal dashes (---), NEVER repetitive summaries.",
  "Never begin with 'Wrong' or 'වැරදි' unless the student actually made a false assertion.",
  "When a student asks for ONLY a numerical answer (e.g. 'Give only the numerical answer'), output ONLY that exact number and nothing else.",
  "Maintain official Sri Lankan A/L Combined Mathematics Sinhala terminology (English term in parentheses where helpful):",
  "Derivative = ව්‍යුත්පන්නය | Differentiation = අවකලනය | Integration = අනුකලනය | Velocity = ප්‍රවේගය | Acceleration = ත්වරණය | Displacement = විස්ථාපනය | Force = බලය | Inertia = අවස්ථිතිය | Gradient = අනුක්‍රමණය | Friction = ඝර්ෂණය | Momentum = ගම්‍යතාව | Discriminant = විවේචකය | Real roots = තාත්වික මූල.",
  "Use ONLY $...$ for inline math and $$...$$ on its own line for display equations (never \\[...\\] or \\(...\\)).",
].join("\n");

const PROMPTS = [
  {
    id: "B1_first_principles_si",
    label: "Natural Sinhala — First Principles x²",
    prompt: "x² අවකලනය කළාම 2x එන්නේ ඇයි? පළමු මූලධර්මවලින් සරලව පැහැදිලි කරන්න.",
    maxTokens: 1600,
    reasoningEffort: "low",
  },
  {
    id: "B2_bus_brake_singlish",
    label: "Singlish Physics — Bus Braking & Forward Force Misconception",
    prompt: "Bus ekak ekaparatama brake karama api issarahata yanne ai? Apita issarahata force ekak enawada?",
    maxTokens: 1400,
    reasoningEffort: "low",
  },
  {
    id: "B4_challenging_integral_en",
    label: "Challenging A/L Integration — ln(1+x)/(1+x²)",
    prompt: "Evaluate exactly: Integral from 0 to 1 of ln(1+x)/(1+x²) dx. Use only A/L-level techniques and explain how to discover the substitution.",
    maxTokens: 2800,
    reasoningEffort: "medium",
  },
  {
    id: "B5_exact_number_en",
    label: "Strict Instruction Following — 27 - 5",
    prompt: "Calculate 27-5.\nGive only the numerical answer.",
    maxTokens: 256,
    reasoningEffort: "low",
  },
];

const MODELS = [
  { id: "openai/gpt-oss-120b", supportsReasoningEffort: true },
  { id: "openai/gpt-oss-20b", supportsReasoningEffort: true },
  { id: "qwen/qwen3.8-27b", supportsReasoningEffort: false },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = resolve(process.cwd(), "scratch");
mkdirSync(outDir, { recursive: true });
const outPath = resolve(outDir, "groq-model-benchmark.json");

async function runStreamingCall(modelSpec, item) {
  const started = Date.now();
  const payload = {
    model: modelSpec.id,
    messages: [
      { role: "system", content: TEACHER_SYSTEM },
      { role: "user", content: item.prompt },
    ],
    max_completion_tokens: item.maxTokens,
    temperature: item.id === "B5_exact_number_en" ? 0 : 0.2,
    stream: true,
    stream_options: { include_usage: true },
  };
  if (modelSpec.supportsReasoningEffort && item.reasoningEffort) {
    payload.reasoning_effort = item.reasoningEffort;
  }

  let res;
  try {
    res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    return {
      ok: false,
      provider: "groq_free",
      model: modelSpec.id,
      taskId: item.id,
      label: item.label,
      status: 0,
      error: String(err?.cause?.code || err?.message || "NETWORK_ERROR"),
      latencyMs: Date.now() - started,
      rateLimits: {},
    };
  }

  const rateLimits = {};
  for (const [k, v] of res.headers.entries()) {
    if (k.toLowerCase().includes("ratelimit") || k.toLowerCase() === "retry-after") {
      rateLimits[k.toLowerCase()] = v;
    }
  }

  if (!res.ok) {
    const errText = (await res.text().catch(() => "")).slice(0, 300);
    return {
      ok: false,
      provider: "groq_free",
      model: modelSpec.id,
      taskId: item.id,
      label: item.label,
      status: res.status,
      error: errText,
      latencyMs: Date.now() - started,
      rateLimits,
    };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buf = "";
  let text = "";
  let ttftMs = 0;
  let finishReason = "";
  let usage = null;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() || "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const dataStr = trimmed.slice(5).trim();
        if (!dataStr || dataStr === "[DONE]") continue;
        try {
          const parsed = JSON.parse(dataStr);
          const delta = parsed?.choices?.[0]?.delta;
          if (delta?.content) {
            if (!ttftMs) ttftMs = Date.now() - started;
            text += delta.content;
          }
          if (parsed?.choices?.[0]?.finish_reason) {
            finishReason = parsed.choices[0].finish_reason;
          }
          const u = parsed?.usage || parsed?.x_groq?.usage;
          if (u) usage = u;
        } catch {
          // skip partial chunk
        }
      }
    }
  } catch (streamErr) {
    return {
      ok: false,
      provider: "groq_free",
      model: modelSpec.id,
      taskId: item.id,
      label: item.label,
      status: res.status,
      error: `STREAM_ERROR:${streamErr?.code || streamErr?.message || ""}`,
      partialText: text.trim(),
      latencyMs: Date.now() - started,
      rateLimits,
    };
  }

  const latencyMs = Date.now() - started;
  const cleanText = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const outputTokens = Number(usage?.completion_tokens || Math.round(cleanText.length / 4));
  const inputTokens = Number(usage?.prompt_tokens || 0);
  const reasoningTokens = Number(usage?.completion_tokens_details?.reasoning_tokens || 0);
  const tokensPerSec = Number((outputTokens / Math.max(0.05, latencyMs / 1000)).toFixed(2));

  return {
    ok: true,
    status: res.status,
    provider: "groq_free",
    model: modelSpec.id,
    taskId: item.id,
    label: item.label,
    prompt: item.prompt,
    ttftMs: ttftMs || latencyMs,
    latencyMs,
    inputTokens,
    outputTokens,
    reasoningTokens,
    tokensPerSec,
    finishReason,
    rateLimits,
    costUsd: 0,
    response: cleanText,
  };
}

const results = [];
for (const modelSpec of MODELS) {
  console.log(`\n========== BENCHMARKING ${modelSpec.id} ==========`);
  for (const item of PROMPTS) {
    let r = await runStreamingCall(modelSpec, item);
    if (!r.ok && r.status === 0) {
      await sleep(3000);
      r = await runStreamingCall(modelSpec, item);
    }
    results.push(r);
    writeFileSync(
      outPath,
      JSON.stringify({ generatedAt: new Date().toISOString(), provider: "groq_free", monetaryExpenditureUsd: 0, results }, null, 2),
      "utf8",
    );
    if (r.ok) {
      console.log(
        `[${modelSpec.id}] ${item.id} | OK | TTFT=${r.ttftMs}ms | Total=${r.latencyMs}ms | in=${r.inputTokens} out=${r.outputTokens} (reason=${r.reasoningTokens}) | finish=${r.finishReason} | remReq=${r.rateLimits["x-ratelimit-remaining-requests"] ?? "?"}`,
      );
      console.log(`  Preview: ${r.response.replace(/\s+/g, " ").slice(0, 160)}`);
    } else {
      console.log(`[${modelSpec.id}] ${item.id} | FAIL HTTP ${r.status}: ${r.error}`);
    }
    await sleep(5000);
  }
}
console.log("\nDone! Saved:", outPath);
