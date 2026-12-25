# Sprint 03.4B.1 — Zero-Cost Free AI Providers Research & Compliance Audit

**Verification Date:** 2026-12-25  
**Target Platform:** Integral Academy LMS (Sri Lankan G.C.E. A/L Combined Mathematics — students typically aged 16–19, Sinhala / Singlish / English)  
**Hard Financial Constraint:** **\$0.00 maximum paid AI expenditure** — no payment methods, no billing accounts, no auto-upgrading trials, no paid fallback endpoints.

---

## 1. Official Provider Comparison Table (Verified 2026-12-25)

| Provider | Exact Verified Free Models | Streaming / Context / Multimodal | Verified Free Limits (RPM / TPM / RPD / TPD) | Payment Method / Auto-Charge Risk | Sinhala, Singlish & Math Capability | Sri Lanka Availability | Age & Educational Restrictions | Data Retention & Model Training Policy | Verdict for Integral Academy |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **GroqCloud** ([Limits](https://console.groq.com/docs/rate-limits), [Privacy/Data Controls](https://console.groq.com/docs/your-data)) | `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-20b` (verify live via `GET /openai/v1/models`) | Streaming: Yes · Context: 128K · Multimodal: Yes (`qwen/qwen3.8-27b`) | **10 RPM / 100 RPD / 8K TPM / 200K TPD** per org (standing free plan; check `Settings > Limits`) | **No credit card required.** Standing free tier; never auto-converts to paid. | Strong multilingual & mathematical reasoning (`120B` / `27B` open weights on LPU; fast TTFT) | Available in Sri Lanka | Standard 13+ (parental/guardian permission under 18); permissible for anonymized educational Q&A with consent | **Zero data retention by default** — does **not** train on API inputs/outputs (max 30-day abuse/error logs; configurable in Data Controls) | **RECOMMENDED PRIMARY FREE CLOUD PROVIDER** (for consented, non-private general math questions) |
| **OpenRouter (`:free` strict)** ([Free Models](https://openrouter.ai/docs/guides/routing/routers/free-models-router), [Privacy](https://openrouter.ai/docs/guides/privacy/logging)) | Only strict `:free`-suffixed IDs (e.g. `openrouter/free`, `google/gemma-3-27b-it:free`, `qwen/qwen3-next-80b-a3b-instruct:free`, `deepseek/deepseek-r1-0528:free` — verify live via `/api/v1/models`) | Streaming: Yes · Context: 32K–128K · Multimodal: Model-dependent | **20 RPM / 50 RPD** at \$0 lifetime credits (UTC midnight reset; 1,000 RPD only if \$10+ lifetime credits exist — kept at 50 RPD under \$0 cap) | **No credit card required** when strictly restricted to `:free` slugs (adapter hard-blocks non-`:free` IDs). | Very strong when routing to 27B–80B multilingual `:free` models | Available in Sri Lanka | 13+ / guardian consent under 18; **must enable strict zero-training filter** in OpenRouter Privacy Settings | OpenRouter itself does not train, **but third-party free hosts may log/train** unless strict ZDR/no-training privacy toggle is enabled | **RECOMMENDED SECONDARY FREE CLOUD FALLBACK** (strict `:free` guard + non-private anonymized prompts + owner opt-in) |
| **Google Gemini Developer API / Google AI Studio** ([Rate Limits](https://ai.google.dev/gemini-api/docs/rate-limits), [Terms](https://ai.google.dev/gemini-api/terms)) | Active Flash / Lite / Gemma-3-27B endpoints shown in [AI Studio Rate Limit Dashboard](https://aistudio.google.com/rate-limit) (Note: `gemini-2.5-*` deprecated/migrating to current Flash/3.x IDs) | Streaming: Yes · Context: 1M+ · Multimodal: Native image/PDF | Dynamic project limits (typically **5–15 RPM**, **25–500 RPD**, **250K TPM** depending on model; check live dashboard) | **No credit card required** for Free Tier; never charges without linking a Google Cloud Billing account. | **Highest native Sinhala, Singlish & Combined Maths quality** | Eligible in Sri Lanka | **STRICT 18+ RESTRICTION:** Gemini API Additional Terms prohibit use by developers under 18 **and prohibit apps directed to or likely accessed by users under 18**. | **Free Tier content may be reviewed and used by Google to improve products & models.** (Paid tier opts out, but Paid tier is forbidden under \$0 cap.) | **RESTRICTED TO OWNER / VERIFIED 18+ ADULT EVALUATION ONLY** — blocked for general under-18 student routing in code! |
| **Cloudflare Workers AI** ([Pricing & Limits](https://developers.cloudflare.com/workers-ai/platform/pricing/)) | `@cf/google/gemma-3-12b-it`, `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | Streaming: Yes · Context: 8K–128K · Multimodal: Limited | **10,000 Neurons/day** free (resets 00:00 UTC) | **No credit card required** for Free Workers plan; requests fail closed at 10,000 neurons/day unless upgraded. | Good multilingual 12B–70B open-weight models | Global edge (Colombo PoP) | Standard 13+ / commercial & educational apps allowed on free tier | Does not train on Workers AI customer prompts by default | **VIABLE OPTIONAL FREE FALLBACK** (adapter supported via `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`) |
| **Cerebras Inference** ([Rate Limits](https://inference-docs.cerebras.ai/support/rate-limits), [Pricing](https://inference-docs.cerebras.ai/)) | `gpt-oss-120b`, `qwen-3.8-27b` | Streaming: Yes · Context: 64K–131K | **Free Trial only:** \$5 credit expiring in 30 days (~5 RPM, 30K–60K uncached TPM) | **REQUIRES VERIFIED PAYMENT METHOD** for the 30-day promotional trial (not a permanent card-free tier). | Strong 27B–120B speed & reasoning | Available | Shared inference terms | Standard cloud shared inference policy | **EXCLUDED** (requires payment method & expires in 30 days; violates no-payment-method zero-cost rule) |
| **Mistral La Plateforme (Free Experiment)** ([Limits](https://docs.mistral.ai/deployment/laplateforme/tier/)) | `mistral-small-latest`, `open-mistral-nemo` | Streaming: Yes · Context: 128K | **1 RPS / 30 RPM** (monthly token cap; 429 on breach) | No credit card required, but **Experiment tier is for prototyping/testing only** and opts into training data usage. | Moderate Sinhala (stronger European languages) | Available | Prototyping/non-production experiment tier; data used for model improvement | Free Experiment tier permits Mistral to train on inputs/outputs | **EXCLUDED FROM STUDENT PRODUCTION** (data training + weaker Sinhala vs Groq/Gemma) |
| **Local Offline Stack (Ollama + SymPy + MADLAD-400 INT8)** | `qwen3:4b-instruct-2507-q4_K_M` (Apache 2.0), `gemma3:4b` (Gemma Terms), `madlad400-3b-mt-ct2-int8` (Apache 2.0), SymPy 1.14 | Streaming: Yes · Context: 8192 · Local GPU/CPU | **Unlimited local requests** (bounded by RTX 4050 6 GB VRAM & 16 GB RAM) | **\$0.00 forever** — zero external network calls, zero payment methods. | Excellent English math & symbolic accuracy; Sinhala NMT improved with glossary locks but still less fluent than 27B–120B native LLMs | 100% local (Sri Lanka offline-ready) | **Fully compliant for all ages (including under 18)** | **100% private on-device — zero external transmission** | **MANDATORY LOCAL BASELINE, PRIVATE-DOC ENGINE & OFFLINE FALLBACK** |

---

## 2. Student Privacy & Under-18 Compliance Architecture

Sri Lankan G.C.E. A/L students are commonly **16 to 19 years old** (many are under 18). Based on the verified terms above:

1. **Google Gemini Developer API Free Tier** is **hard-restricted to `verified_adult_eval` (owner/staff 18+ benchmarking only)** inside `server/ai-router.mjs` because Google's Gemini API Additional Terms forbid apps directed toward or likely accessed by users under 18, and Free Tier prompts may be used for Google product improvement.
2. **GroqCloud Free Tier** is the **recommended primary student-eligible free cloud provider** (when enabled by the academy owner and consented by the student/guardian) because it requires no payment method, never auto-charges, and enforces **zero inference data retention / no model training by default**.
3. **OpenRouter (`:free`)** is the **recommended secondary free cloud fallback** strictly limited to `:free`-suffixed models, with owner documentation advising enabling OpenRouter's **Zero Data Retention / No Training** privacy toggle.
4. **Hard Local-Only Data Boundaries (Enforced in Code):**
   - Private teaching documents, restricted batch PDFs/notes, uploaded student handwriting/images, active examination / live Question of the Day items, and any request without external-processing permission **ALWAYS route strictly to the local offline stack** — even if the local model fails or times out.
   - Before any permitted external call, `sanitizeExternalPrompt()` strips student IDs, full names, emails, phone numbers, schools, marks, enrollment details, and payment references, sending only the minimum anonymized mathematical question context.

---

## 3. Exact Configuration Instructions (Zero-Cost Setup)

To activate Free Hybrid routing on the server (never in browser or mobile code), add one or more free-tier API keys to your host environment (never commit `.env` to Git):

1. **GroqCloud (Recommended Primary — No Card, Zero Training):**
   - Console: https://console.groq.com/keys
   - Env var: `GROQ_API_KEY` (optional model override: `GROQ_FREE_MODEL=openai/gpt-oss-120b`, fallback `qwen/qwen3.8-27b`)
   - Recommended setting in Groq Console: verify `Data Controls` has logging/training disabled.
2. **OpenRouter Free Models (Recommended Secondary — No Card):**
   - Console: https://openrouter.ai/keys
   - Env var: `OPENROUTER_API_KEY` (strict `:free` model override: `OPENROUTER_FREE_MODEL=google/gemma-3-27b-it:free` or `openrouter/free`)
   - Recommended setting in OpenRouter Privacy Settings: enable **Exclude providers that train on prompts**.
3. **Cloudflare Workers AI (Optional Secondary — 10,000 Free Neurons/day):**
   - Console: https://dash.cloudflare.com/profile/api-tokens (Workers AI Read/Run scope)
   - Env vars: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_FREE_MODEL=@cf/google/gemma-3-12b-it`
4. **Google Gemini AI Studio (Owner / Verified 18+ Evaluation ONLY — Blocked for Under-18 Students):**
   - Console: https://aistudio.google.com/apikey
   - Env vars: `GEMINI_API_KEY`, `GEMINI_FREE_MODEL=gemini-2.5-flash` (verify active ID in https://aistudio.google.com/rate-limit)
   - Note: Only active when `AI_GEMINI_EVAL_ONLY_18PLUS=true` and requester is an authorized staff/owner account (never under-18 student traffic).
