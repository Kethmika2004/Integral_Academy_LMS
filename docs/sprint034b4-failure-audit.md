# Integral Academy — Sprint 03.4B.4 Critical Failure Forensic Audit & Verification Report

**Date:** 2026-12-25 (`Asia/Colombo`)  
**Workspace:** `C:\Users\KETHMIKA\Projects\Integral_Academy_LMS`  
**Paid AI Expenditure Cap:** `$0.00` (Verified `$0.00` spent; all paid cloud providers hard-disabled)

---

## 1. Exact Forensic Root Cause (From PostgreSQL & Server Evidence)

When the user manually submitted the Sinhala differentiation question through the browser after Sprint 03.4B.3, PostgreSQL recorded thread **`#170`** (`tutor_turn` IDs `#549–#554`, `ai_request_log` IDs `#196–#198`):

| Turn ID | Role | Provider | Model | Latency | Status | `done_reason` |
|---|---|---|---|---|---|---|
| `#549` | `student` | `unavailable` | — | `0 ms` | `complete` | — |
| `#550` | `tutor` | `unavailable` | `none` | `217,897 ms` | `failed` | `NMT_ERROR` |
| `#551` | `student` | `unavailable` | — | `0 ms` | `complete` | — |
| `#552` | `tutor` | `unavailable` | `none` | `1,094,735 ms` (~18.2 min) | `failed` | `NMT_ERROR` |
| `#553` | `student` | `unavailable` | — | `0 ms` | `complete` | — |
| `#554` | `tutor` | `unavailable` | `none` | `226,267 ms` | `failed` | `NMT_ERROR` |

### Root Cause 1 — Why the Request Failed (`NMT_ERROR`)
1. `tutor_config` was properly persisted as `provider_mode = 'auto_free_hybrid'` (`preferred_sinhala_provider = 'groq_free'`).
2. However, the browser session was signed in as **`IA000015` (`role = 'student'`)**, which did not have external consent enabled and is protected by Groq's 18+ Terms of Service (`allowUnder18 = false`). Therefore `selectZeroCostRoute` routed the request to **`ollama_local`** (NOT Groq Free).
3. Stage 1 (**`qwen3:4b-instruct-2507-q4_K_M`** on RTX 4050 GPU) **succeeded** (`output_tokens = 733`, `ttft_ms = 11,846 ms`).
4. Stage 2 (**`MADLAD-400-3B-MT INT8`** on CPU via `scripts/translate-worker.py`) ran `beam_size: 2` on ~25 lines, exceeding its `120,000 ms` timeout and returning `"Local Sinhala NMT timeout"`.
5. `server/tutor-ai.mjs` threw `NMT_ERROR`, **discarding the completed English explanation** and returning the generic Sinhala failure message (`"Integral AI හට දැනට මෙම පිළිතුර සම්පූර්ණ කළ නොහැකි විය. කරුණාකර නැවත උත්සාහ කරන්න."`).
6. Worse, `server/ai-translate-bridge.mjs` did **not kill the timed-out Python worker** on timeout. The single-threaded CPU worker remained wedged behind the abandoned batch, causing the user's retry (`turn #552`) to queue and hang for **`1,094,735 ms` (~18.2 minutes)** before failing again with `NMT_ERROR`.

### Root Cause 2 — Why the Same Question Appeared Twice (3× in Thread `#170`)
- Clicking **Retry** in `src/components/ia/IntegralAiWorkspace.tsx` called `sendPrompt(retryPrompt)` without a retry-reuse flag, unconditionally appending a second optimistic student bubble in React and inserting a duplicate `'student'` row in `tutor_turn` (`#549`, `#551`, `#553`).
- Additionally, `sendPrompt` had no synchronous `useRef` submit mutex or rapid-resubmit debounce against accidental double-clicks / Enter+submit races.

### Root Cause 3 — Why No Provider Diagnostic Indicator Appeared
- `IA000015` has `role = 'student'`, so admin-only diagnostics were intentionally hidden (`diagnostics: null`) for student accounts.
- Furthermore, failed turns for admins previously lacked structured failure fields (`request_id`, `selected_provider`, `http_status`, `error_category`, `fallback_attempted`, `fallback_result`, `quota_status`, `suggested_recovery_action`), and `tutor_turn.diagnostics_json` was double-encoded as a JSON string inside JSONB, causing diagnostics to vanish on browser refresh.

### Additional Real-World Bug Caught During Live E2E Testing
- `checkFreeProviderQuota` in `server/ai-quota.mjs` applied `student_free_daily_limit` (`20`) to `owner`/`admin` accounts too, blocking eligible owner testing with `student_daily_limit_reached` even when Groq Free still had `98/100` requests remaining. Fixed so `student_free_daily_limit` applies only to students while owners/admins remain bounded by the provider's global daily safety cap (`85/100`).

---

## 2. Implemented Fixes

1. **Worker Timeout Recovery & Fast GPU Sinhala Fallback (`server/ai-translate-bridge.mjs`, `server/tutor-ai.mjs`):**
   - Kill & reset wedged `translate-worker.py` immediately on timeout (`25s` timeout, `beam_size: 1`).
   - Never throw `NMT_ERROR` and discard a completed Stage 1 explanation: automatically fall back to equation-protected local GPU `gemma3:4b`, and if that fails too, preserve the explanation via `buildHonestMultilingualFallback`.
   - Route pure conceptual Sinhala prompts on local offline mode directly to dedicated GPU `gemma3:4b` (avoiding CPU MADLAD pre-translation + VRAM model swapping), and cap Stage 1 local draft length (`768` tokens) for two-stage math translations.
   - Preserve partial streamed output cleanly on `STREAM_INTERRUPTED` (>40 chars) without mixing incompatible fallback answers.
2. **Owner Quota & Admin Reload Diagnostics (`server/ai-quota.mjs`, `server/ai-router.mjs`, `server/tutor.mjs`, `server/tutor-ai.mjs`, `src/lib/client.ts`):**
   - Exempt `owner`/`admin`/`staff` from `student_free_daily_limit` (while enforcing the global free daily cap `85/100` and `$0.00` paid cap).
   - Persist `diagnostics_json` via `tx.json(...)` and safely hydrate both JSONB object and legacy JSON-string rows in `server/tutor.mjs` so diagnostics survive hard browser reloads for admins while staying strictly `null` for students.
   - Populate full secret-free failure & success diagnostics (`request_id`, `selected_provider`, `actual_provider`, `actual_model_id`, `route_reason`, `http_status`, `error_category`, `elapsed`, `ttft_ms`, `fallback_attempted`, `fallback_result`, `quota_status`, `suggested_recovery_action`).
3. **Zero Duplicate Messages & Improved Retry UX (`src/components/ia/IntegralAiWorkspace.tsx`, `server/tutor-ai.mjs`):**
   - Synchronous `sendingRef` mutex + `1500ms` identical-prompt debounce blocks rapid double-clicks / Enter+submit races.
   - Retry & Regenerate pass `retry_reuse_student_turn: true` + `replace_turn_id`, reusing the existing student turn and replacing the obsolete tutor turn in-place in both React and PostgreSQL.
   - Authentic streaming stages (`Understanding your question`, `Checking the mathematics`, `Preparing the explanation`, `Switching to local AI`).

---

## 3. Verification Matrix (Tests A–M)

All browser tests were executed in real headless Chrome via `scripts/verify-sprint034b4-e2e.mjs` against `http://127.0.0.1:4173/`. Simulated failure scenarios (`H`, `I`) are explicitly labeled `[SIMULATED]`.

| Test | Scenario | Type | Result | Evidence |
|---|---|---|---|---|
| **A (Owner)** | Exact user Sinhala differentiation prompt (both paragraphs verbatim) | Live Browser (Groq Free) | **PASS** | `turn #567`, `GPT-OSS 120B · Groq Free · 17.2s`, `ttft: 1952 ms`, `324.3 tok/s`, `1` student / `1` tutor turn, `direct_native` |
| **A-Local / L** | Exact user Sinhala prompt on synthetic under-18 student (`IA-MINOR-EVAL`) | Live Browser (Local Ollama) | **PASS** | `turn #584`, `ollama-local` (`gemma3:4b`), `status: complete`, `0` error banners, `0` admin pills visible to student, Groq count unchanged (`age_restricted_18plus`) |
| **B** | Simple English derivative (`f(x) = x^3 + 2x`) | Live Browser (Groq Free) | **PASS** | `GPT-OSS 120B · Groq Free · 1.5s` (`1460 ms`) |
| **C** | Singlish mechanics (bus braking & Newton's 1st law) | Live Browser (Groq Free) | **PASS** | `GPT-OSS 120B · Groq Free · 5.8s` (`5772 ms`) |
| **D** | Advanced integration (`∫₀¹ x e^x dx`) | Live Browser (Groq Free) | **PASS** | `GPT-OSS 120B · Groq Free · 17.9s` (`17938 ms`) |
| **E & F** | Multi-turn cubic stationary points + interactive graph (`f(x)=x^3-3x^2-9x+5`) | Live Browser (Groq Free) | **PASS** | Turn 1 (`14.6s`) & Turn 2 (`17.1s`) in thread `#180`; accurate cubic SVG with Max `(-1, 10)`, Inflection `(1, -6)`, Min `(3, -22)`, 3 roots |
| **G** | Retry / Regenerate on existing thread (`#181`) | Live Browser (Groq Free) | **PASS** | Replaced turn `#579` → `#580`; DB has **`1` student turn, `1` tutor turn** (0 duplicates) |
| **H** | `[SIMULATED]` Groq HTTP 429 (`Retry-After: 20s`) + backoff → local Ollama | Automated Vitest | **PASS** | `src/test/sprint034b4-failure-recovery.test.ts` (`RATE_LIMITED_429`, `routeReason` contains `rate_limit_backoff`, target `ollama_local`) |
| **I** | `[SIMULATED]` Internet disconnection (`ENOTFOUND`) + secret redaction | Automated Vitest | **PASS** | Bounded retry (`2` calls), `NETWORK_ERROR`, zero API key leakage |
| **J** | Full server stop + restart without `AI_PROVIDER_MODE` env var | Live Server + Browser | **PASS** | Persisted `auto_free_hybrid` (`Source: database`), Groq `28/85`, Spend `$0.00` |
| **K** | Rapid triple-click submission on Send button | Live Browser (Groq Free) | **PASS** | Network `POST /api/tutor-stream` count = **`1`**, DB = **`1` student / `1` tutor** |
| **M** | Hard browser refresh (`page.reload()`) | Live Browser (Groq Free) | **PASS** | Thread history & admin diagnostic pill survive reload (`1` pill before → `1` pill after) |

---

## 4. Remaining Honest Limitations

1. **Occasional CJK token slip in `openai/gpt-oss-120b` Sinhala prose:** In Turn `#567`'s verbatim Sinhala response, the model wrote `浓度` (2 Chinese characters for "concentration") inside the sugar-solution example. A future post-filter or prompt refinement can catch and replace stray CJK characters on Groq Free responses too.
2. **Local 4B offline Sinhala quality vs. Groq 120B:** Under-18/offline student accounts (`ollama-local`) no longer hang or fail with `NMT_ERROR`, and cleanly stay local with zero external transmission. However, local 4B models (`gemma3:4b`) still occasionally trigger the strict Sinhala language quality guard on long conceptual prompts, showing the honest bilingual fallback notice (and when direct-mode `gemma3:4b` is used without a Stage 1 English draft, no English body is appended underneath).
3. **Groq Free TPM budget (`8,000 TPM`):** Back-to-back long derivations within a few seconds can approach Groq's per-minute token ceiling; when HTTP 429 occurs, Integral AI automatically backs off respecting `Retry-After` and falls back to local Ollama.
