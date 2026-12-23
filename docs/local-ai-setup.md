# Integral AI — Local Model Setup, Benchmarks & Troubleshooting Guide

This guide documents the **100% local, zero-cloud-spend (`$0.00` cap)** Integral AI architecture tuned for an **NVIDIA GeForce RTX 4050 Laptop GPU (6 GB dedicated VRAM)**, **Intel Core i7-13620H**, and **16 GB RAM** on Windows.

---

## 1. Architecture Overview

1. **Loopback-Only Local Ollama (`127.0.0.1:11434`):** Never exposed publicly. Accessed exclusively through the authenticated LMS backend with a bounded FIFO queue (`AI_MAX_CONCURRENCY=1`) and sequential VRAM model unloading.
2. **Primary Language Model (`qwen3:4b-instruct-2507-q4_K_M`, 2.5 GB, `num_ctx: 8192`, adaptive `num_predict` up to `4096`):** Dedicated non-thinking Qwen3-4B-Instruct release in `Q4_K_M` quantization. Fits **100% on the RTX 4050 6 GB GPU** even at `num_ctx: 8192` (`3,608 MB` model footprint, ~`5,173 MiB` peak total system VRAM, `749 MiB` headroom), streams at ~39–56 tok/s with ~250 ms warm time-to-first-token, and avoids the multi-thousand-token thinking loops observed on Ollama's default thinking-tuned `qwen3:4b` tag on Sinhala Unicode prompts.
3. **Optional Vision OCR Model (`gemma3:4b`):** Loaded sequentially after unloading the text model to keep peak VRAM safely under 6 GB.
4. **Hybrid Symbolic Mathematics Worker (`services/math-engine/math_service.py`):** Bounded, allowlisted Python SymPy worker supporting Unicode integrals (`∫₀¹ ... dx`), LaTeX, inequalities, stationary points, King's symmetry theorem, differentiation, equations, limits, and step-by-step student working checks without ever executing model-generated code.
5. **Strict 4-Level Recovery Hierarchy:**
   - **Level 1:** Genuine local Ollama streamed inference.
   - **Level 2:** Verified SymPy computation of the student's **actual submitted expression** (never an unrelated demo).
   - **Level 3:** Directly relevant authorized Academy course notes (strict relevance threshold).
   - **Level 4:** Honest temporary unavailability (`"Integral AI couldn't complete this response right now. Please try again."`) with **Retry**, **Copy question**, and **Edit question** controls.

---

## 1.1 Measured RTX 4050 (6 GB VRAM) Local Model Comparison

| Model / Mode | Cold Load | Warm TTFT | Avg Warm Speed | Peak VRAM | Notes |
|---|---:|---:|---:|---:|---|
| `qwen3:0.6b` (`think=false`) | 6.0 s | 112 ms | 183.9 tok/s | 2,840 MiB | Fast baseline, weak on advanced proofs and Sinhala |
| `qwen3:4b` (`think=true`) | 4.9 s | 14,311 ms | 39.3 tok/s | 5,305 MiB | Thinking-only weights; long thinking loops on Sinhala Unicode |
| **`qwen3:4b-instruct-2507-q4_K_M`** *(Selected Default, `num_ctx: 8192`)* | **5.6–11.1 s** | **250 ms** | **39.4–56.4 tok/s** | **5,173 MiB (100% GPU)** | **Completes full multi-part proofs cleanly (`done_reason: "stop"`); 0 timeouts; bounded auto-continuation ready** |

## 1.2 Sprint 03.3 Adaptive Output Token Budgets & Bounded Continuation

Integral AI dynamically allocates output budgets according to task complexity instead of blindly maxing tokens on greetings or starving long proofs:

| Task Tier | `num_predict` | Continuation Budget | Examples |
|---|---:|---:|---|
| Simple conversation | `384` | `384` | Greetings, brief check-ins |
| Short explanation | `1,280` | `1,024` | Concept summaries, study guidance |
| Standard worked solution | `2,560` | `1,536` | Single-part differentiation/integration/mechanics |
| Advanced multi-part derivation | `4,096` | `2,048` | Multi-step proofs (`∫₀¹ x⁴(1−x)⁴/(1+x²) dx`, hence prove `π < 22/7` + discovery) |
| Manual continuation | `2,560` | `2,048` | `"continue"`, `"ඉතුරු ටික කියන්න"`, `"ithuru tika kiyanna"`, or **Continue response** button |

- **Bounded Automatic Continuation:** Detects incomplete output using both Ollama `done_reason === "length"` / `eval_count >= num_predict - 4` AND mathematical structure (unclosed `$$`/`$`, incomplete `\frac` commands, missing requested conclusions). Automatically continues up to **3 segments** with boundary-overlap deduplication, mid-LaTeX seamless joining, and anti-repetition loop guards.
- **Full-Context Thread History:** Preserves up to `8,500` characters of the latest assistant turn within a `14,000`-character history window so manual `"continue"` picks up at the exact stopping equation without restarting earlier steps.
- **Honest Status & Verification Badges:** Separates **Response Status** (`complete`, `interrupted`, `cancelled`, `failed`) from **Verification Status** (`Final answer verified`, `Selected calculations verified`, `Partially verified`, `Explanation only`). Incomplete or stopped answers never display a `"Verified"` badge and expose an accessible **Continue response** button.
- **Zero-Duplication Copy Modes:** Uses `.katex .katex-mathml { user-select: none; }` plus dedicated **Copy formatted answer**, **Copy plain text**, and **Copy LaTeX** actions sourcing original stored Markdown/LaTeX.

---

## 2. One-Command Setup & Restart (Windows PowerShell)

```powershell
# 1. Start/verify loopback Ollama and Python SymPy worker
.\scripts\start-local-ai.ps1

# 2. Pull the recommended primary model (2.5 GB, one-time download)
ollama pull qwen3:4b-instruct-2507-q4_K_M

# 3. Optional: pull local vision OCR model
ollama pull gemma3:4b

# 4. Start local PostgreSQL
node scripts/local.mjs db

# 5. Start the Integral Academy LMS server with $0.00 cloud AI cap
$env:HOST="127.0.0.1"
$env:PORT="4173"
$env:AI_MODE="local"
$env:AI_PROVIDER="ollama"
$env:AI_TEXT_MODEL="qwen3:4b-instruct-2507-q4_K_M"
$env:AI_NUM_CTX="8192"
$env:AI_CLOUD_ENABLED="false"
$env:AI_SPENDING_CAP_USD="0"
node .output/server/index.mjs
```

---

## 3. Configurable Stage Timeouts

| Environment Variable | Default | Purpose |
|---|---:|---|
| `AI_CONNECT_TIMEOUT_MS` | `10000` (10 s) | Initial warm HTTP connection to Ollama |
| `AI_MODEL_INIT_TIMEOUT_MS` | `120000` (120 s) | Cold GPU model initialization from disk into VRAM |
| `AI_FIRST_TOKEN_TIMEOUT_MS` | `120000` (120 s) | Waiting for first model chunk (thinking or visible token) |
| `AI_STREAM_INACTIVITY_TIMEOUT_MS` | `60000` (60 s) | Maximum pause between consecutive streamed tokens |
| `AI_TOTAL_TIMEOUT_MS` | `300000` (300 s) | Overall maximum generation ceiling |
| `OLLAMA_KEEP_ALIVE` | `10m` | Keeps model warm in VRAM across follow-up turns |

---

## 4. Reproducible Evaluation & Regression Commands

```powershell
# Compare installed local models (cold/warm latency, TTFT, tok/s, VRAM, math validity)
node scripts/benchmark-sprint032-models.mjs

# Dual-layer evaluation (100 deterministic/safety cases + unseen live LLM evaluation)
node scripts/eval-integral-ai.mjs

# Live 10-question real browser E2E verification + demonstration video
node scripts/verify-sprint032-live-ai.mjs

# Sprint 03.3 live long-form proof, automatic continuation, interrupted recovery & copy verification
node scripts/verify-sprint033-continuation.mjs

# 13-viewport + 4-zoom layout regression suite
node scripts/verify-integral-ai-viewports.mjs

# Full unit & integration test suite
npx vitest run --maxWorkers=3
```

---

## 5. Troubleshooting

- **Ollama not responding on `127.0.0.1:11434`:** Run `ollama serve` or `.\scripts\start-local-ai.ps1`, then check `ollama ps` and `ollama list`.
- **Slow first question after reboot:** The first request loads weights from NVMe into RTX 4050 VRAM (`preparing_model` stage). Opening Integral AI automatically triggers a background `/api/tutor-warmup` call so the model is ready before you press Send.
- **GPU out-of-memory (VRAM contention):** Close heavy GPU apps, keep `OLLAMA_MAX_LOADED_MODELS=1`, `AI_NUM_CTX=4096`, or use the Admin AI Control Centre **Unload Model** button.
- **Unrelated fallback answer?** Permanently removed in Sprint 03.2 — Integral AI will never substitute legacy demonstration problems for unrelated student questions.
