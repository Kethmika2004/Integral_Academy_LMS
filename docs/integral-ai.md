# Integral AI — Bilingual Sri Lankan A/L Combined Mathematics Tutor

**Official Product Name:** Integral AI  
**Tagline (EN):** *Understand the mathematics behind every answer.*  
**Tagline (SI):** *සෑම පිළිතුරක් පිටුපසම ඇති ගණිතය තේරුම් ගන්න.*

---

## 1. Architecture & Hardware-Aware Local Execution

Integral AI operates **100% locally with a strict `$0.00` paid API spending cap** by default (`AI_MODE=local`, `AI_PROVIDER=ollama`, `AI_CLOUD_ENABLED=false`, `AI_SPENDING_CAP_USD=0`).

### Verified Development Hardware
- **CPU:** Intel Core i7-13620H (10 cores / 16 logical processors)
- **GPU:** NVIDIA GeForce RTX 4050 Laptop GPU (`6141 MiB` dedicated VRAM, CUDA 13.0)
- **System RAM:** 16 GB
- **Storage:** NVMe SSD

### Core Components
1. **Local LLM & Vision Provider (`server/ai-provider.mjs`)**
   - Connects strictly to loopback Ollama (`http://127.0.0.1:11434`) — Ollama is never exposed publicly.
   - Bounded FIFO inference queue (`max_concurrency = 1` default on 6 GB VRAM) with `AbortController` request cancellation (`POST /api/tutor-cancel`), timeouts, and live `nvidia-smi` GPU VRAM monitoring.
   - **Sequential VRAM Protection:** Automatically unloads the active model (`keep_alive: 0`) before switching between text reasoning (`qwen3:4b`) and vision OCR (`gemma3:4b`) so 6 GB VRAM never OOMs.
   - Real-time `<think>...</think>` reasoning trace stripper ensures private model scratchpads are never displayed to students.
   - Modular future cloud provider adapters (`openai`, `anthropic`, `gemini`) remain **disabled by default** and hard-gated behind BOTH `AI_CLOUD_ENABLED=true` AND an explicit positive spending cap.

2. **Bilingual English / Sinhala / Singlish & 10-Mode Pedagogy (`server/ai-language.mjs`)**
   - Detects English, Sinhala Unicode (`\u0D80-\u0DFF`), Sri Lankan Singlish (e.g., *"Sir mata me integration eka karaganna ba"*), and mixed input.
   - Normalizes Singlish math phrasing for SymPy and RAG retrieval while preserving exact LaTeX notation and variable names.
   - Pre-seeded editable **40-term Sri Lankan A/L Combined Mathematics Bilingual Glossary** (`ai_glossary` table) covering Calculus, Algebra, Trigonometry, Coordinate Geometry, Vectors, Mechanics, and Statistics.
   - Supports **10 teaching modes**: `explain_simply`, `guide_me`, `step_by_step`, `check_answer`, `check_working`, `another_method`, `exam_mode`, `practice_mode`, `revision_mode`, and `visual_mode`.

3. **Deterministic Mathematical Verification (`services/math-engine/math_service.py` + `server/ai-math-bridge.mjs`)**
   - Bounded Python SymPy (`1.14.0`) + `pypdf` (`7.4.1`) subprocess worker using safe `parse_expr` (no `eval()`/`exec()`).
   - Cross-checks derivatives (symbolic + central finite difference), definite integrals (symbolic + numerical quadrature), indefinite integrals (differentiate-back), equation solutions (residual substitution), limits, and multi-step student working (`check_steps` → green valid, amber clarify, red first error, slate unverified).
   - Every response displays an honest badge: **Verified Math**, **Partially Verified**, **Explanation**, or **Unverified**.

4. **Strict Access-Controlled Local RAG (`server/ai-rag.mjs`)**
   - Ingests teacher PDFs (`pypdf` page extraction) and text/LaTeX notes into `ai_document_chunk` with page/chapter/section metadata, math notation tokens, and hybrid term-frequency + math-token retrieval.
   - **Pre-Retrieval & Pre-Citation LMS Authorization:** Every chunk is filtered through `isSourceAllowedForStudent` BEFORE entering the LLM prompt AND re-checked when reading saved threads. Revoked enrollments, unapproved paper batches, and unreleased/embargoed marking schemes are never leaked.
   - Strips embedded prompt-injection directives inside untrusted documents.

5. **Handwritten Question Photo & PDF Recognition (`POST /api/tutor-attachment-upload`)**
   - Validates magic bytes (PNG, JPEG, WebP, PDF; max 8 MB), stores privately in `ai_attachment` (owner/admin access only, deletable by student).
   - Uses local vision model (`gemma3:4b`) for images and `pypdf` for PDFs.
   - Enforces a mandatory **"I understood your question as:"** confirmation/edit UI before solving, with rotate & high-contrast controls.

6. **Academic Integrity Guards (`server/tutor-ai.mjs`)**
   - Active **Question of the Day** (`solution_released = false`) and active **in-progress timed quizzes** automatically trigger backend-enforced Hint-Only mode plus an output answer-key redaction guard.

7. **Interactive Mathematical Plotter (`src/components/ia/InteractiveMathGraph.tsx`)**
   - Declarative JSON-only interactive SVG coordinate plotter (never executes LLM-generated code) with zoom, reset, full-screen expand, live parameter sliders, tangent lines, shaded definite integrals, quadratic roots/vertex, projectile trajectories, trigonometric waves, and Argand complex planes.

---

## 2. Windows Setup & Running Locally

### Prerequisites
- Python 3.10+ with `sympy` and `pypdf`:
  ```powershell
  python -m pip install --user -r services/math-engine/requirements.txt
  ```
- Official Ollama for Windows installed at `%LOCALAPPDATA%\Programs\Ollama\ollama.exe` (verified v0.40.23).

### One-Command Local AI Startup
```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-local-ai.ps1
```

### Recommended Models for RTX 4050 (6 GB VRAM)
| Role | Model | Approx. Size | Notes |
|---|---|---:|---|
| Primary Text & Math Reasoning | `qwen3:4b` | ~2.5 GB | Fits in 6 GB VRAM with `num_ctx=4096` |
| Vision & Handwriting OCR | `gemma3:4b` | ~3.3 GB | Loaded sequentially (unloads text model first) |
| Lightweight Low-Bandwidth Fallback | `qwen3:0.6b` | ~522 MB | Fast local testing on slow downloads |

Pull models locally:
```powershell
$env:OLLAMA_HOST='127.0.0.1:11434'
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" pull qwen3:4b
& "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe" pull gemma3:4b
```

---

## 3. Evaluation, Benchmarks & Testing

- **Automated Security & Functional Test Suite:**
  ```powershell
  npx vitest run src/test/tutor.test.ts src/test/sprint03-integral-ai.test.ts
  ```
- **100-Case Quality Evaluation:**
  ```powershell
  node scripts/eval-integral-ai.mjs
  ```
  Outputs `docs/ai-evaluation-dataset.json` and `docs/integral-ai-evaluation-report.md`.
- **Hardware & Concurrency Benchmark:**
  ```powershell
  node scripts/benchmark-integral-ai.mjs
  ```
  Outputs `docs/integral-ai-benchmarks.md`.

---

## 4. Future Production Scaling

- **Single Tuition Class (20–50 students):** Self-host Ollama/vLLM on a dedicated 16–24 GB VRAM GPU server (`RTX 4060 Ti 16 GB` / `RTX 4090`) and set `AI_MAX_CONCURRENCY=2` to `4`.
- **Academy Scale (500+ students):** Keep the exact same `server/ai-provider.mjs` interface and explicitly enable an optional cloud provider only after owner sign-off (`AI_CLOUD_ENABLED=true`, `AI_SPENDING_CAP_USD=<budget>`, and server-side API key).
