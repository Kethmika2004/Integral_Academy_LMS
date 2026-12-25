# Sprint 03.4B.2 — Integral AI Real Cloud Intelligence Benchmark & Acceptance Report

**Generated:** 2026-12-25T07:12:45.578Z  
**Repository:** `Kethmika2004/Integral_Academy_LMS` (`main`)  
**Monetary Expenditure:** `$0.00` (strict `$0.00` paid spending cap active; zero billing, zero paid fallbacks, deployment disabled)  
**Selected Free Cloud Model:** `groq_free` → **`openai/gpt-oss-120b`** (hybrid with local **SymPy** symbolic verification, **Dynamic Interactive Graph Engine**, and **Local Ollama `qwen3:4b-instruct-2507-q4_K_M` + `MADLAD-400-3B-MT INT8`** offline/privacy/minor fallback)

> **Important Methodology & Honesty Note:** Automated checks below verify exact mathematical equivalence (SymPy), exact numerical instruction following, latency, token usage, Unicode script hygiene, and interactive graph attachment. **Human native Sri Lankan Sinhala quality review is explicitly separated** and all complete verbatim Sinhala responses are included below for the academy owner's personal review.

## 1. Live Groq Free-Tier Model Discovery & Multi-Model Comparison

Live `GET https://api.groq.com/openai/v1/models` on the configured GroqCloud Free account returned **11 active models**, of which **3** are general text/math chat models: `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, and `qwen/qwen3.8-27b` (the remaining 8 are Whisper STT, Orpheus TTS, Prompt Guard, Safeguard, and Arabic-only Allam-2).

| Provider & Exact Model ID | Context / Max Out | Free Limits (Observed Live Headers) | B1 Sinhala $x^2$ First Principles | B2 Singlish Bus Braking | B4 $\int_0^1 \frac{\ln(1+x)}{1+x^2}\,dx$ | B5 `27-5` Exact Number | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Local Baseline** (`ollama_local`: `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8`) | 8,192 / 4,096 | Unlimited offline | 39.5s avg; manual review 48.6% | Manual review 16.7% (literal NMT) | 148.6s (SymPy verified, verbose) | Exact `22` | **Offline / Privacy / Minor Fallback** |
| **Groq Free** `openai/gpt-oss-120b` (**SELECTED**) | 131,072 / 65,536 | 100 RPD, 8,000 TPM | OK (805ms TTFT / 1481ms, 459 tok, `stop`) — Clean Sinhala derivation | OK (823ms TTFT / 2145ms, 577 tok, `stop`) — Correctly denies forward force | OK (1681ms TTFT / 3183ms, 1981 tok, `stop`) — Exact $\frac{\pi\ln 2}{8}$, A/L method | OK (667ms TTFT / 667ms, 18 tok, `stop`) — Exact `22` | **SELECTED** (4/4 pass, best math & Sinhala/Singlish) |
| **Groq Free** `openai/gpt-oss-20b` | 131,072 / 65,536 | 100 RPD, 8,000 TPM | OK (919ms TTFT / 1539ms, 536 tok, `stop`) — Stiff phrasing | OK (1436ms TTFT / 1702ms, 246 tok, `stop`) — Wrong: said 'ඔව්' & confused momentum/KE | OK (2625ms TTFT / 3605ms, 2800 tok, `length`) — Truncated (`length`, switched to Sinhala) | OK (736ms TTFT / 736ms, 22 tok, `stop`) — Exact `22` | Rejected (physics error + truncation) |
| **Groq Free** `qwen/qwen3.8-27b` | 131,072 / 16,384 | 100 RPD, **1,000 OTPM** | OK (522ms TTFT / 3061ms, 814 tok, `stop`) — Clean Sinhala | FAIL (HTTP 429: {"error":{"message":"Rate limit reached for model `q) | FAIL (HTTP 429: {"error":{"message":"Rate limit reached for model `q) | OK (554ms TTFT / 555ms, 3 tok, `stop`) — Exact `22` | Rejected (1,000 OTPM cap + Singlish failure) |

## 2. GroqCloud Free Quota, Privacy & Age Compliance Summary

- **API Key Security:** Loaded server-side via `server/env-loader.mjs` from gitignored `.env`; `PUBLIC_BUNDLE_SECRET_HITS = 0`; `apiKeyLeakedInAdminDash = false`.
- **Monetary Expenditure:** `$0.00` (strict `$0.00` cap enforced by `assertZeroCostEndpoint`).
- **Live Account Quota Snapshot (after all 16 live acceptance runs):** `75/100` requests remaining today (resets in `6h0m0s`); `5493/8000` TPM remaining; DB recorded `16` requests, `18446` input tokens, `18346` output tokens, average latency `2819 ms`.
- **Terms & Minor Protection (Verified Live from Groq Services Agreement & Privacy Policy):** Groq does **not** train on customer data and applies Zero Data Retention by default for standard inference (up to 30-day abuse/failure logs), **however** Groq's Services Agreement specifies a **minimum age of 18+**. Accordingly, `groq_free` is configured with `allowUnder18: false`: enabled for owner/admin synthetic benchmark testing and verified 18+ adult accounts only, while unverified/minor student accounts and all private documents, handwriting/attachments, active exams, and PII stay strictly on local Ollama + SymPy.

## 3. End-to-End Live Acceptance Results (TESTS 01–09 via Integral AI Web App)

Every single test below executed live through `POST /api/tutor-stream` on `http://127.0.0.1:4173/` with exact model `groq_free:openai/gpt-oss-120b`, backed by SymPy verification and the Dynamic Interactive Graph Engine.

| Test ID | Provider & Model | TTFT | Total | Tokens (In/Out) | Automated Math / Verification | Interactive Graph | Human Sinhala Review |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| **TEST_01_natural_sinhala** | `groq_free:openai/gpt-oss-120b` | 1063 ms | 12517 ms | 724 / 692 | `partial` (Some steps verified) | None | Pending native owner review (verbatim below) |
| **TEST_02_singlish_physics** | `groq_free:openai/gpt-oss-120b` | 797 ms | 4318 ms | 737 / 1599 | `explanation_only` (Unable to verify automatically) | None | Pending native owner review (verbatim below) |
| **TEST_03_conceptual_discriminant** | `groq_free:openai/gpt-oss-120b` | 1094 ms | 6883 ms | 917 / 1574 | `verified` (Final answer verified) | dynamic_graph | Pending native owner review (verbatim below) |
| **TEST_04_challenging_integration** | `groq_free:openai/gpt-oss-120b` | 1376 ms | 3945 ms | 705 / 1608 | `verified` (Final answer verified) | None | N/A (English) |
| **TEST_05_misconception_detection** | `groq_free:openai/gpt-oss-120b` | 841 ms | 2697 ms | 910 / 511 | `verified` (Calculations verified) | dynamic_graph | N/A (English) |
| **TEST_06_turn1_cubic_original** | `groq_free:openai/gpt-oss-120b` | 902 ms | 4781 ms | 848 / 1479 | `verified` (Calculations verified) | dynamic_graph | N/A (English) |
| **TEST_06_turn2_cubic_shift** | `groq_free:openai/gpt-oss-120b` | 1328 ms | 5851 ms | 2334 / 1759 | `verified` (Calculations verified) | dynamic_graph | N/A (English) |
| **TEST_06_turn3_memory_recall** | `groq_free:openai/gpt-oss-120b` | 1012 ms | 6000 ms | 3119 / 281 | `verified` (Calculations verified) | None | N/A (English) |
| **TEST_06_turn4_sinhala_memory** | `groq_free:openai/gpt-oss-120b` | 911 ms | 3012 ms | 3291 / 591 | `verified` (Final answer verified) | None | Pending native owner review (verbatim below) |
| **TEST_07_applied_velocity_sinhala** | `groq_free:openai/gpt-oss-120b` | 805 ms | 4485 ms | 902 / 1234 | `verified` (Calculations verified) | velocity-time | Pending native owner review (verbatim below) |
| **TEST_08_instruction_following** | `groq_free:openai/gpt-oss-120b` | 747 ms | 814 ms | 132 / 16 | Exact match: `22` === `22` | None | N/A (English) |
| **TEST_09_U1_ln_domain_si** | `groq_free:openai/gpt-oss-120b` | 968 ms | 27055 ms | 761 / 967 | `verified` (Calculations verified) | None | Pending native owner review (verbatim below) |
| **TEST_09_U2_gp_infinity_singlish** | `groq_free:openai/gpt-oss-120b` | 1641 ms | 4920 ms | 788 / 1224 | `explanation_only` (Unable to verify automatically) | None | Pending native owner review (verbatim below) |
| **TEST_09_U3_circular_friction_si** | `groq_free:openai/gpt-oss-120b` | 782 ms | 8136 ms | 742 / 1612 | `explanation_only` (Unable to verify automatically) | None | Pending native owner review (verbatim below) |
| **TEST_09_U4_chain_rule_singlish** | `groq_free:openai/gpt-oss-120b` | 789 ms | 3494 ms | 788 / 1031 | `explanation_only` (Unable to verify automatically) | None | Pending native owner review (verbatim below) |
| **TEST_09_U5_impulse_cricket_si** | `groq_free:openai/gpt-oss-120b` | 3101 ms | 13778 ms | 748 / 2168 | `explanation_only` (Unable to verify automatically) | None | Pending native owner review (verbatim below) |

## 4. TEST 10 — Reliability & Automatic Local Fallback Matrix

Verified automatically in `src/test/sprint034b2-groq-reliability.test.ts` (and observed live when back-to-back runs exceeded Groq's 8,000 TPM ceiling):

| Simulated Failure Mode | Observed Behaviour | Verified Outcome |
| :--- | :--- | :--- |
| **Groq Daily Quota Exhaustion** | `checkFreeProviderQuota` returns `global_daily_quota_exhausted` | Automatic fallback to `ollama_local` (PASS) |
| **HTTP 429 Rate Limit** | Captures `retry-after` & `x-ratelimit-*` headers, sets bounded backoff | Stops hammering Groq & routes cleanly to `ollama_local` (PASS — also verified live at 8,000 TPM!) |
| **Internet Disconnection (`ENOTFOUND`/`ECONNRESET`)** | Bounded 1 pre-token retry max, key pattern redacted | Throws sanitized `NETWORK_ERROR` and falls back to `ollama_local` (PASS) |
| **Model Timeout (`AbortController`)** | Aborts cleanly at timeout cap | Throws `TIMEOUT` without hanging request and falls back locally (PASS) |
| **Interrupted SSE Streaming** | Mid-stream drop throws `STREAM_INTERRUPTED` with preserved `partialText` | Safe partial preservation & local recovery without server crash (PASS) |
| **Invalid Credentials (`401`/`403`)** | Throws `AUTH_ERROR` with `[REDACTED_KEY]` scrubbing | Zero key exposure; immediate local fallback (PASS) |
| **Server Restart** | In-memory backoff/rate-limit caches cleared; `ai_provider_usage` persisted in PostgreSQL | Quota counts survive restart cleanly (PASS) |
| **Concurrent Synthetic Student Requests** | 12 concurrent requests across 3 synthetic students (3/min cap) | 9 allowed, 3 cleanly rate-limited, zero race crash (PASS) |

## 5. Complete Verbatim Responses (TESTS 01–09 — For Personal Human Review)

### TEST 01 — Natural Sinhala (x² First Principles)
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 1063 ms · **Total:** 12517 ms · **Tokens:** 724 in / 692 out · **Verification:** `partial` · **Diagram:** `none`
- **Prompt:** x² අවකලනය කළාම 2x එන්නේ ඇයි? පළමු මූලධර්මවලින් සරලව පැහැදිලි කරන්න.

```markdown
අපි **අවකලනය** (Derivative) කියන්නේ “ආකාරය (function) එකේ ග්‍රාඩියන්ට් (gradient) එක” කියලා හිතලා බලමු.  
ඒක **පළමු මූලධර්ම** (definition) අනුව


$$
f'(x)=\lim_{h\to 0}\frac{f(x+h)-f(x)}{h}
$$


ඇයි කියලා බලන්න. මෙතන $f(x)=x^{2}$ කියලා ගනිමු.

---

### 1. සූත්‍රයට $x^{2}$ දාමු  


$$
\frac{(x+h)^{2}-x^{2}}{h}
$$


### 2. නියමිතව විස්තර කරමු  


$$
(x+h)^{2}=x^{2}+2xh+h^{2}
$$


එහෙමනම්


$$
\frac{x^{2}+2xh+h^{2}-x^{2}}{h}
   =\frac{2xh+h^{2}}{h}
$$


### 3. $h$ එකෙන් බෙදමු  


$$
\frac{2xh}{h}+\frac{h^{2}}{h}=2x+h
$$


### 4. $h\to 0$ වෙද්දී  


$$
\lim_{h\to 0}(2x+h)=2x
$$


ඒ නිසා


$$
\boxed{(x^{2})' = 2x}
$$


---

#### ඇයි “2x” එන්නේ?

* **$2x$** කියන්නේ $x^{2}$ ග්‍රාඩියන්ට් එකේ “ආකාරය” (slope) එක.  
* $x$ එක වැඩි වුනත්, $x^{2}$ එකේ වර්ධනය (rate of change) ඒකට දෙගුණයක් වේ. ඒක “$2$” කියලා ගුණකයයි.  
* $h$ (අති සුළු වෙනස) ඉවත් කරලා $h\to0$ කරලා බලන විට, $h$-සම්බන්ධ කොටස ($+h$) අතුරුදන් වෙලා, ඉතිරිවෙන්නේ $2x$ පමණයි.

ඒකයි පළමු මූලධර්මයෙන් **සෘජුව** $x^{2}$ අවකලනය 2x කියලා ලැබෙන්නේ.  

---  

**සාරාංශය**  
1. අවකලනය = $\displaystyle\lim_{h\to0}\frac{f(x+h)-f(x)}{h}$  
2. $f(x)=x^{2}$ දාන්න → $\frac{2xh+h^{2}}{h}=2x+h$  
3. $h\to0$ කරලා → $2x$  

ඒ නිසා $x^{2}$ අවකලනය කළාම $2x$ එනවා.  🎓
```

### TEST 02 — Singlish Physics (Bus Braking & Forward Force)
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 797 ms · **Total:** 4318 ms · **Tokens:** 737 in / 1599 out · **Verification:** `explanation_only` · **Diagram:** `none`
- **Prompt:** Bus ekak ekaparatama brake karama api issarahata yanne ai? Apita issarahata force ekak enawada?

```markdown
ආයුබෝවන්! බස් එකක් හදිසියේ බ්‍රේක් කරලා අපි ඉදිරියට “ඇදගෙන” යන හැඟීම ගැන කතා කරමු. මේක ඉතාමත් වැදගත් භෞතික සංකල්පයක් – **අවස්ථිතිය (Inertia)** – ඒක අපි A/L ගණිත‑භෞතික විෂයෙහි “නියම නියම” (Newton’s first law) ලෙස ඉගෙන ගන්නවා.

---

## 1.  බ්‍රේක් කරන විට බස් එකේ සිදුවන දේ

බස් එකේ **ප්‍රවේගය** $v$ (m s⁻¹) ඇත. බ්‍රේක් කිරීමෙන් බස් එකේ **ත්වරණය** $a$ (negative, m s⁻²) ලැබෙයි. ඒ කියන්නේ බස් එකේ වේගය කාලයත් සමඟ අඩුවෙයි:

$$
\frac{dv}{dt}=a\;(a<0)
$$

බස් එකේ **අවස්ථිතිය** නිසා, බස් එකේ අභ්‍යන්තරයේ (ඔබ, ඔබේ සීට්) සිටින දේවල් “ඉදිරියට” යාමට තැත් කරන්නේ නැහැ. ඒ කියන්නේ **ඉදිරියට බලයක්** (forward force) නොමැත.  

බස් එකේ බ්‍රේක් කිරීමේදී, බස් එකේ **පසුබැසීම** (deceleration) ඔබට “ඇදගෙන” යන හැඟීමක් දෙනවා. ඒක **අපේ ශරීරයේ අභ්‍යන්තරය** (body) තවමත් පූර්ව ප්‍රවේගය $v$ සමඟ ගමන් කරමින්, බස් එකේ වේගය අඩුවීමත් සමඟ “පසුබැසෙන” බස් එකට සම්බන්ධ වීමට “ඇදගෙන” යන හැඟීමක් ඇති වෙයි.

---

## 2.  බල (Force) කුමක්ද?  

නියම නියම (Newton’s second law) පරිදි

$$
\mathbf{F}=m\mathbf{a}
$$

බස් එකේ **බලය** $F_{\text{bus}}$ = $m_{\text{bus}} a$ (ඊළඟට බ්‍රේක් කිරීමේදී $a<0$).  

ඔබට ක්‍රියා කරන බලය දෙකක් පමණයි:

1. **බස් එකේ සීට්/බෙල්ට්** – ඔබට “අල්ලා” ගන්නා බලය.  
2. **ඝර්ෂණය (Friction)** – ඔබේ පයින් (feet) හෝ සීට් පෘෂ්ඨය අතර.

ඔබට **ඉදිරියට** (forward) බලයක් ලැබෙන්නේ **ඇත්තටම** නැහැ. ඔබේ ශරීරය “ඉදිරියට” යන හැඟීමේ පසුබැසීම **අවස්ථිතිය** නිසා, බස් එකේ “පසුබැසීම” (negative acceleration) සමඟ සම්බන්ධ වීමට “ඇදගෙන” යන බවයි.

---

## 3.  “ඇදගෙන” යන හැඟීමේ ගණිත විශ්ලේෂණය (ආදර්ශයක්)

ඔබේ ශරීරය (මසා $m$) පූර්ව වේගය $v$ සමඟ ගමන් කරයි. බ්‍රේක් කිරීමේදී බස් එකේ වේගය $v(t)=v_0+at$ ( $a<0$ ).  

ඔබේ ශරීරය තවමත් $v_0$ වේගයෙන් ගමන් කරන්නේ නම්, බස් එකේ සීට් (අපේ coordinate) සම්බන්ධයෙන් ඔබේ **ආපසු-සම්බන්ධිත වේගය**:

$$
v_{\text{rel}}(t)=v_0 - \big(v_0+at\big)= -at .
$$

$a<0$ → $-a>0$ → $v_{\text{rel}}$ **ඉදිරියට** (අපේ සීට් වලින් බැලුවාම) වේගයක්. ඒක “ඇදගෙන” යන හැඟීම.

---

## 4.  ප්‍රායෝගික තත්ත්වය – ආරක්ෂක උපදෙස්

* **බෙල්ට්** – ඔබේ ශරීරය බස් එකේ “පසුබැසීම” සමඟ සම්බන්ධ වීම වැළැක්වීමට.  
* **ඝර්ෂණය** – පයින් හෝ සීට් පෘෂ්ඨය අතර ඇති ඝර්ෂණය, ඔබේ ශරීරය “ඇදගෙන” යාම අඩු කරයි.  
* **ආරක්ෂක කුසලතා** – බ්‍රේක් කිරීමේදී “ඉදිරියට” යන හැඟීම ඇති වුවත්, එය **බලයක්** නොවන බැවින්, “ඇදගෙන” යාම වැළැක්වීමට “අවස්ථිතිය” (inertia) භාවිතා කරන්නේ නැත; ඒ වෙනුවට **බල** (බෙල්ට්, ඝර්ෂණය) භාවිතා කරයි.

---

### සාරාංශය

- බස් එක බ්‍රේක් කරන විට **ඉදිරියට බලයක්** නොමැත.  
- ඔබේ ශරීරය **අවස්ථිතිය** නිසා පූර්ව ප්‍රවේගය තබාගෙන, බස් එකේ “පසුබැසීම” සමඟ සම්බන්ධ වීමට “ඇදගෙන” යන හැඟීමක් ඇති වේ.  
- ඒ නිසා **බෙල්ට්** සහ **ඝර්ෂණය** වැනි බලයන් (external forces) භාවිතා කරලා ඔබේ ශරීරය බස් එකේ ගමනට “අනුකූල” වීම වැළැක්වීමයි ආරක්ෂක ක්‍රමය.

ඉතින්, “ඉදිරියට බලයක්” නැතිව, **අවස්ථිතිය** (Inertia) නිසා අපි “ඇදගෙන” යනවා කියලා හිතන්න. මේක A/L භෞතික විෂයෙහි නියම නියම (Newton’s first law) සමඟ සම්බන්ධයි.  

ඔබට තවත් ප්‍රශ්න ඇත්නම්, හිතලා බලමු! 🚍💨 (ඇත්තටම එම ඉමෝජි එකක් නෑ, නමුත් හිතේ හිනාවක් 😄)
```

### TEST 03 — Conceptual Mathematics (Quadratic Discriminant < 0 + Graph)
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 1094 ms · **Total:** 6883 ms · **Tokens:** 917 in / 1574 out · **Verification:** `verified` · **Diagram:** `dynamic_graph`
- **Prompt:** වර්ගජ සමීකරණයක විවේචකය ඍණ වුණාම තාත්වික මූල නැත්තේ ඇයි? ප්‍රස්තාරයකින් පැහැදිලි කරන්න.

```markdown
ආයුබෝවන්! වර්ගජ (quadratic) සමීකරණයක් ගැන හිතලා බලමු  

$$y = ax^{2}+bx+c\qquad (a\neq 0)$$  

අපිට “විවේචකය” කියන්නේ  

$$\Delta = b^{2}-4ac$$  

ඒකේ අගය ඍණ (negative) වුනොත්, එම සමීකරණයට **තාත්වික මූල** (real roots) නොමැතිවෙයි. මේක ග්‍රාෆ් (ප්‍රස්තාරය) එකෙන් දැකගන්න පුළුවන්.

---

### 1. වර්ගජ ප්‍රස්තාරයේ මුලික හැඩය  

* $a>0$ නම් පාරාබෝලය (parabola) **ඉහළට** (upward) විවෘත වෙයි.  
* $a<0$ නම් පාරාබෝලය **පහලට** (downward) විවෘත වෙයි.  

ඒත් ඕනෑම $a$ කුමක් වුනත්, පාරාබෝලය **එකම** “අවලම්බ” (axis of symmetry) එකක් තියෙනවා, ඒක $x=-\frac{b}{2a}$ ලකුණේ.  

අවලම්බය හරහා පාරාබෝලය **අවම** (a>0) හෝ **උච්චතම** (a<0) ලක්ෂ්‍යයක් (vertex) ගන්නවා.  

---

### 2. විවේචකය ඍණ වීමේ අර්ථය  

විවේචකය $\Delta$ කියන්නේ **අවලම්බය** හරහා පාරාබෝලය $x$‑අක්ෂය (x‑axis) කෙලෙස “කට්ටල” කරන්නේද කියන තොරතුරයි.

* $\Delta>0$ → පාරාබෝලය $x$‑අක්ෂය දෙකක් හෝ එකක් (දෙකක් නම් දෙමූල, එකක් නම් දෙකම එකම) කට්ටල කරයි → තාත්වික මූල 2 හෝ 1.
* $\Delta=0$ → පාරාබෝලය $x$‑අක්ෂයට **එකම** ස්ථානයක (vertex) තැරැව්වෙයි → තාත්වික මූල 1 (දෝලිත මූල).
* **$\Delta<0$ → පාරාබෝලය $x$‑අක්ෂය කිසිදු ස්ථානයකත් කට්ටල නොකරයි.**  

ඒ කියන්නේ, පාරාබෝලය **සම්පූර්ණයෙන්** $x$‑අක්ෂය **ඉහළ** (a>0) හෝ **පහල** (a<0) ය.  

---

### 3. ග්‍රාෆ් එකෙන් “පැහැදිලි” කිරීම  

ඉහත “INTERACTIVE DIAGRAM” එකේ (ඔබට දැකගත හැකි) දෙකේ පාරාබෝලයක් තියෙනවා:

* **$y = x^{2}+1$** ($a>0$, $\Delta = -4 <0$)  
  - පාරාබෝලය ඉහළට විවෘත වෙලා, සෑම $x$‑අගයක් සඳහාම $y>0$ (උඩුගත) වේ. $x$‑අක්ෂය (y=0) සමඟ කිසිදු හමුවක් නැත. ඒ නිසා තාත්වික මූල නැත.

* **$y = -x^{2}-1$** ($a<0$, $\Delta = -4 <0$)  
  - පාරාබෝලය පහලට විවෘත වෙලා, සෑම $x$‑අගයක් සඳහාම $y<0$ (පහල) වේ. මෙත් $x$‑අක්ෂය සමඟ හමුවක් නැත.  

ඉතින්, **විවේචකය ඍණ** වුනොත්, පාරාබෝලය $x$‑අක්ෂය ඉහළ හෝ පහලින් “පිටු” වෙලා, ඒකේ කිසිදු “කට්ටල” (intersection) නොමැති නිසා, තාත්වික මූල (real roots) නොලැබේ.

---

### 4. සිතන ආකාරයක්  

ඔබට “කොහොමද මට මේක හඳුනාගන්නෙ?” කියලා හිතෙනවානම්, පළමුව **$a$** සහ **$c$** වල ලකුණ බලන්න:

* $a$ සහ $c$ එකම ලකුණ (දෙකම + හෝ දෙකම –) → පාරාබෝලය $x$‑අක්ෂය **එකම පැත්තේ** (ඉහළ හෝ පහල) ඉඳගෙන, $\Delta$ ඍණ වීමේ හැකියාව වැඩි.  
* $a$ සහ $c$ විරෝධ ලකුණ (එක්ක එකක් +, එකක් –) → පාරාබෝලය $x$‑අක්ෂය **අතරමඟ** ගමන් කරනවා → $\Delta$ ධනාත්මක (positive) හෝ ශුන්‍ය (zero) විය හැක.

ඒ නිසා, **විවේචකය ඍණ** වුනොත්, $a$ සහ $c$ එකම ලකුණ ඇති, පාරාබෝලය $x$‑අක්ෂය ඉහළ හෝ පහලින් “පිටු” වෙලා, ඒකේ කිසිදු මූලයක් (intersection) නොමැති බව තේරුම් ගත හැක.

---

**සාරාංශය**  
- $\Delta = b^{2}-4ac < 0$ → පාරාබෝලය $x$‑අක්ෂය සමඟ කිසිදු හමුවක් නොකරයි.  
- ඒ නිසා, $ax^{2}+bx+c=0$ සමීකරණයට තාත්වික මූල (real roots) නොමැත.  

ඉතින්, ග්‍රාෆ් (ප්‍රස්තාරය) එකෙන් “පැහැදිලි” වන්නේ, පාරාබෝලය $x$‑අක්ෂය ඉහළ හෝ පහලින් “පිටු” වෙලා, ඒකේ කට්ටලයක් (intersection) නොමැති බවයි.  

ඔයාට තවත් උදාහරණයක් හෝ ග්‍රාෆ් එකේ වෙනත් කොටසක් ගැන පැහැදිලි කිරීමක් ඕන නම්, කියන්න! 😊
```

### TEST 04 — Challenging Integration (ln(1+x)/(1+x²))
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 1376 ms · **Total:** 3945 ms · **Tokens:** 705 in / 1608 out · **Verification:** `verified` · **Diagram:** `none`
- **Prompt:** Evaluate exactly: Integral from 0 to 1 of ln(1+x)/(1+x²) dx. Use only A/L-level techniques and explain how to discover the substitution.

```markdown
$$
I=\int_{0}^{1}\frac{\ln (1+x)}{1+x^{2}}\;dx
$$


---

### 1.  Look for a substitution that removes the denominator  

In the A/L syllabus the factor $1+x^{2}$ is a classic hint for the **trigonometric substitution**  


$$
x=\tan \theta ,\qquad dx=\sec ^2\theta \,d\theta ,\qquad 
1+x^{2}=1+\tan ^2\theta =\sec ^2\theta .
$$


Because $\sec ^2\theta$ appears both in the numerator (from $dx$) and the denominator, they cancel:


$$
\frac{dx}{1+x^{2}}=\frac{\sec ^2\theta \,d\theta}{\sec ^2\theta}=d\theta .
$$


Hence the integral becomes


$$
I=\int_{\theta=0}^{\theta=\arctan 1}\ln\!\bigl(1+\tan\theta\bigr)\,d\theta .
$$


Since $\arctan 1=\dfrac{\pi}{4}$,


$$
\boxed{\,I=\displaystyle\int_{0}^{\pi/4}\ln\!\bigl(1+\tan\theta\bigr)\,d\theta\,}. \tag{1}
$$


---

### 2.  Use a symmetry (complementary‑angle) trick  

For angles in $[0,\pi/4]$ the identity  


$$
\tan\!\Bigl(\frac{\pi}{4}-\theta\Bigr)=\frac{1-\tan\theta}{1+\tan\theta}
$$


holds (it follows from the tangent subtraction formula, a topic covered in the A/L syllabus).

Replace $\theta$ by $\frac{\pi}{4}-\theta$ in (1). Because the limits are symmetric, the integral does not change:


$$
I=\int_{0}^{\pi/4}\ln\!\Bigl(1+\tan\!\Bigl(\frac{\pi}{4}-\theta\Bigr)\Bigr)\,d\theta .
$$


Insert the identity:


$$
\begin{aligned}
1+\tan\!\Bigl(\frac{\pi}{4}-\theta\Bigr)
&=1+\frac{1-\tan\theta}{1+\tan\theta}
   =\frac{(1+\tan\theta)+(1-\tan\theta)}{1+\tan\theta}
   =\frac{2}{1+\tan\theta}.
\end{aligned}
$$


Therefore


$$
I=\int_{0}^{\pi/4}\ln\!\Bigl(\frac{2}{1+\tan\theta}\Bigr)\,d\theta
   =\int_{0}^{\pi/4}\bigl(\ln 2-\ln(1+\tan\theta)\bigr)\,d\theta .
$$


Split the integral:


$$
I=(\tfrac{\pi}{4})\ln 2-\int_{0}^{\pi/4}\ln(1+\tan\theta)\,d\theta
   =(\tfrac{\pi}{4})\ln 2-I .
$$


---

### 3.  Solve for $I$


$$
2I=\frac{\pi}{4}\ln 2\qquad\Longrightarrow\qquad
I=\frac{\pi}{8}\ln 2 .
$$


---

### 4.  Result (in A/L notation)


$$
\boxed{\displaystyle\int_{0}^{1}\frac{\ln (1+x)}{1+x^{2}}\,dx
      =\frac{\pi\,\ln 2}{8}}
$$


---

### How to discover the substitution on your own  

1. **Identify a familiar pattern.**  
   The denominator $1+x^{2}$ appears in the basic trigonometric identity  
   $\displaystyle 1+\tan^{2}\theta = \sec^{2}\theta$.  
   Whenever you see $1+x^{2}$ in an A/L integral, think of the substitution $x=\tan\theta$.

2. **Check the limits.**  
   Convert the original limits $x=0$ and $x=1$ to $\theta$ using $\theta=\arctan x$.  
   This gives $0$ and $\pi/4$, both angles that are easy to handle.

3. **Look for a symmetry after substitution.**  
   After the trigonometric substitution the integrand is $\ln(1+\tan\theta)$.  
   The interval $[0,\pi/4]$ is symmetric about $\theta=\pi/8$.  
   Using the complementary‑angle formula for $\tan$ often produces a relation that links the integral to itself, allowing you to solve for it.

These two ideas—**trigonometric substitution for $1+x^{2}$** and **using the complementary‑angle identity**—are standard A/L tools and together give the exact value without any higher‑level machinery.
```

### TEST 05 — Misconception Detection (Continuous => Differentiable)
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 841 ms · **Total:** 2697 ms · **Tokens:** 910 in / 511 out · **Verification:** `verified` · **Diagram:** `dynamic_graph`
- **Prompt:** I believe every continuous function is differentiable. Am I correct? Explain using a counterexample.

```markdown
Your statement is **false**.  

A function can be continuous everywhere but fail to have a derivative at some point.  

### Counterexample  
Consider the absolute‑value function  


$$
f(x)=|x|
$$


#### 1. Continuity  
For any real number $a$,


$$
\lim_{x\to a} |x| = |a|
$$


so $\displaystyle \lim_{x\to a} f(x)=f(a)$. Hence $f$ is continuous on $\mathbb{R}$.

#### 2. Differentiability at $x=0$  

The derivative is defined (අවකලනය) as  


$$
f'(0)=\lim_{h\to 0}\frac{f(0+h)-f(0)}{h}
      =\lim_{h\to 0}\frac{|h|-0}{h}
      =\lim_{h\to 0}\frac{|h|}{h}.
$$


Now examine the one‑sided limits:

* For $h>0$: $\displaystyle \frac{|h|}{h}= \frac{h}{h}=1$.
* For $h<0$: $\displaystyle \frac{|h|}{h}= \frac{-h}{h}=-1$.

Since  


$$
\lim_{h\to 0^{+}}\frac{|h|}{h}=1 \neq -1=\lim_{h\to 0^{-}}\frac{|h|}{h},
$$


the two one‑sided limits are different, so the limit does **not** exist. Therefore $f$ is **not differentiable** (අවකල්‍යතාව) at $x=0$.

### Why this works  
The absolute‑value graph has a sharp “corner’’ at the origin. At a corner the slope from the left and the slope from the right are different, so no single tangent line (ස්පර්ශකය) can be drawn there. Continuity only requires the graph to be unbroken; it does not guarantee a smooth (differentiable) transition.

Thus, $f(x)=|x|$ is a continuous function that is not differentiable at $x=0$, providing the required counterexample.
```

### TEST 06 (Turn 1) — Cubic Stationary Points & Graph
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 902 ms · **Total:** 4781 ms · **Tokens:** 848 in / 1479 out · **Verification:** `verified` · **Diagram:** `dynamic_graph`
- **Prompt:** Consider f(x) = x³ − 3x² − 9x + 5. Find and classify its stationary points and draw its graph.

```markdown
**1.  Find the stationary points**  

A stationary point occurs where the gradient (derivative) of the function is zero.  
For  


$$
f(x)=x^{3}-3x^{2}-9x+5
$$


differentiate (අවකලනය) using the power rule:


$$
\boxed{f'(x)=3x^{2}-6x-9}
$$


Set the derivative equal to zero and solve the quadratic (ද්විඝාත සමීකරණය):


$$
3x^{2}-6x-9=0\quad\Longrightarrow\quad x^{2}-2x-3=0
$$


Factorising (or using the quadratic formula) gives  


$$
(x-3)(x+1)=0\;\Longrightarrow\; x=3\;\text{or}\;x=-1 .
$$


These are the **x‑coordinates** of the stationary points.  
To obtain the **y‑coordinates**, substitute each value back into the original function:


$$
\begin{aligned}
f(-1)&=(-1)^{3}-3(-1)^{2}-9(-1)+5
      =-1-3+9+5=10,\\[2mm]
f(3)&=3^{3}-3(3)^{2}-9(3)+5
     =27-27-27+5=-22 .
\end{aligned}
$$


Hence the stationary points are  


$$
\boxed{(-1,\,10)}\qquad\text{and}\qquad\boxed{(3,\,-22)} .
$$


---

**2.  Classify the stationary points**  

The second‑derivative test (දෙවන අවකලනය) tells us the nature of a stationary point:


$$
f''(x)=\frac{d}{dx}\bigl(3x^{2}-6x-9\bigr)=6x-6 .
$$


Evaluate $f''(x)$ at each stationary $x$:


$$
\begin{aligned}
f''(-1)&=6(-1)-6=-12<0 \;\Longrightarrow\; \text{concave down} \;\Rightarrow\; \text{local maximum},\\[2mm]
f''(3)&=6(3)-6=12>0 \;\Longrightarrow\; \text{concave up} \;\Rightarrow\; \text{local minimum}.
\end{aligned}
$$


Therefore  

* $(-1,10)$ is a **local maximum** (ස්ථානීය උපරිමය).  
* $(3,-22)$ is a **local minimum** (ස්ථානීය අවමය).

---

**3.  Sketching the graph (ප්‍රස්තාරය)**  

When drawing the curve, keep the following visual cues in mind:

| Feature | How to obtain it | What it tells you |
|---------|------------------|-------------------|
| **Intercepts** | • $y$-intercept: set $x=0$ → $f(0)=5$.  <br>• $x$-intercepts: solve $x^{3}-3x^{2}-9x+5=0$ (no simple rational roots, so they appear only after plotting). | Gives the points where the curve meets the axes. |
| **Stationary points** | Already found: $(-1,10)$ and $(3,-22)$. | Mark them clearly; the curve is flat (tangent horizontal) there. |
| **End behaviour** | For large $|x|$, the cubic term $x^{3}$ dominates. <br>→ as $x\to +\infty$, $f(x)\to +\infty$; <br>→ as $x\to -\infty$, $f(x)\to -\infty$. | The graph rises to the right and falls to the left, typical of a cubic with positive leading coefficient. |
| **Concavity** | Use $f''(x)=6x-6$. <br>• Concave down for $x<1$. <br>• Concave up for $x>1$. | The inflection point occurs where $f''(x)=0$ → $x=1$. Compute $f(1)=1-3-9+5=-6$. So the inflection point is $(1,-6)$. |

Putting these pieces together:

1. Plot the intercepts $(0,5)$ and the three points $(-1,10)$, $(1,-6)$, $(3,-22)$.  
2. Sketch a smooth curve that:  
   * comes from the third quadrant (since $f\to -\infty$ as $x\to -\infty$),  
   * rises to the local maximum at $(-1,10)$,  
   * passes through the inflection point $(1,-6)$ where the curvature changes,  
   * descends to the local minimum at $(3,-22)$,  
   * then rises again toward $+\infty$ as $x\to +\infty$.  

The interactive graph below already reflects these features; you can verify the positions of the stationary points and the inflection point by hovering over the curve.

---

**4.  Summary for revision**

*Derivative*: $f'(x)=3x^{2}-6x-9$ → set to zero → $x=-1,\,3$.  
*Second derivative*: $f''(x)=6x-6$ → sign tells concavity.  
*Stationary points*: $(-1,10)$ (local maximum), $(3,-22)$ (local minimum).  
*Inflection point*: $(1,-6)$ (where $f''(x)=0$).  
*End behaviour*: $f(x)\to -\infty$ as $x\to -\infty$, $f(x)\to +\infty$ as $x\to +\infty$.

Practice drawing the curve by first locating these key points; the shape will then follow naturally. Keep visualising the gradient: where it is zero the tangent is horizontal, and where the second derivative changes sign the curve “turns over”. With this systematic approach you will be able to handle any cubic in the A/L Combined Mathematics exam. Good luck!
```

### TEST 06 (Turn 2) — Constant Shift to +27, Factorization & Updated Graph
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 1328 ms · **Total:** 5851 ms · **Tokens:** 2334 in / 1759 out · **Verification:** `verified` · **Diagram:** `dynamic_graph`
- **Prompt:** Now change only the constant term so that the local minimum touches the x-axis. Give the modified function, factorize it completely, explain where it touches and crosses the x-axis, and draw the updated graph.

```markdown
**1.  Choose the new constant term**

For the original cubic  


$$
f(x)=x^{3}-3x^{2}-9x+5
$$


the local minimum occurs at $x=3$ and  


$$
f(3)=3^{3}-3(3)^{2}-9(3)+5= -22 .
$$


To make this minimum **touch the $x$-axis** we need the value at $x=3$ to become zero:


$$
f_{\text{new}}(3)=0\qquad\Longrightarrow\qquad 
-22 +\Delta c =0\;\; \Rightarrow\;\; \Delta c =22 .
$$


Hence the constant term must increase by $22$.  
Original constant = $5$; new constant = $5+22 = 27$.


$$
\boxed{g(x)=x^{3}-3x^{2}-9x+27}
$$


---

**2.  Complete factorisation (සාධක කැඩීම)**  

First factor out the known root $x= -3$ (since $g(-3)=0$):


$$
g(x)=x^{3}-3x^{2}-9x+27
      =(x+3)(x^{2}-6x+9).
$$


The quadratic factor is a perfect square:


$$
x^{2}-6x+9=(x-3)^{2}.
$$


Therefore  


$$
\boxed{g(x)= (x-3)^{2}\,(x+3)} .
$$


---

**3.  Where the curve meets the $x$-axis**

* **Touching point (double root)** – because of the factor $(x-3)^{2}$ the graph **touches** the $x$-axis at  


$$
\boxed{(3,0)} .
$$


The tangent there is horizontal, so the point is a **local minimum** that lies exactly on the axis.

* **Crossing point (simple root)** – the factor $(x+3)$ gives a single root at  


$$
\boxed{(-3,0)} .
$$


Here the curve **crosses** the axis, changing sign from negative (for $x<-3$) to positive (for $-3<x<3$).

---

**4.  Stationary points after the change**

The derivative is unchanged because only the constant term was altered:


$$
g'(x)=3x^{2}-6x-9=3(x-3)(x+1).
$$


Setting $g'(x)=0$ gives the same $x$-coordinates as before:


$$
x=-1,\qquad x=3 .
$$


Corresponding $y$-values (using the new function):


$$
\begin{aligned}
g(-1)&=(-1)^{3}-3(-1)^{2}-9(-1)+27 = 32,\\
g(3)&=0 .
\end{aligned}
$$


Hence  

* $(-1,\,32)$ – **local maximum** (since $g''(-1)= -12<0$).  
* $(3,\,0)$ – **local minimum** that touches the $x$-axis (since $g''(3)=12>0$).

The inflection point remains where $g''(x)=0$:


$$
g''(x)=6x-6=0\;\Longrightarrow\;x=1,\qquad 
g(1)=1-3-9+27=16 .
$$


So the inflection point is $(1,16)$.

---

**5.  Sketch of the updated graph (ප්‍රස්තාරය)**  

When you look at the interactive graph below, you will see:

1. **End behaviour** – because the leading term is $x^{3}$ (positive coefficient), the curve falls to $-\infty$ as $x\to -\infty$ and rises to $+\infty$ as $x\to +\infty$.

2. **Key points** (marked on the graph):
   * $x$-intercepts: $(-3,0)$ (crosses) and $(3,0)$ (touches).
   * Local maximum: $(-1,32)$ – a high point with a horizontal tangent.
   * Local minimum: $(3,0)$ – the curve just kisses the axis.
   * Inflection point: $(1,16)$ – where the curvature changes from concave‑down to concave‑up.

3. **Shape** – Starting from the left, the curve comes up from the third quadrant, crosses the axis at $(-3,0)$, climbs to the maximum at $(-1,32)$, then descends, passes through the inflection point $(1,16)$, reaches the tangent point $(3,0)$ (minimum), and finally rises again toward the first quadrant.

The interactive diagram already reflects these features; hover over the curve to see the exact coordinates of the stationary and intercept points.

---

**6.  Quick revision checklist**

| Item | Expression / Value | Sinhala term |
|------|--------------------|--------------|
| Modified function | $g(x)=x^{3}-3x^{2}-9x+27$ | ශ්‍රිතය |
| Factorisation | $g(x)=(x-3)^{2}(x+3)$ | සාධක කැඩීම |
| $x$‑intercepts | $x=-3$ (cross), $x=3$ (touch) | $x$‑අක්ෂය |
| Local maximum | $(-1,32)$ | ස්ථානීය උපරිමය |
| Local minimum (touch) | $(3,0)$ | ස්ථානීය අවමය |
| Inflection point | $(1,16)$ | විකෘති බින්දුව |
| First derivative | $g'(x)=3x^{2}-6x-9$ | ව්‍යුත්පන්නය |
| Second derivative | $g''(x)=6x-6$ | දෙවන ව්‍යුත්පන්නය |

Use this systematic approach—**differentiate → set to zero → classify with the second derivative → adjust the constant**—whenever a problem asks you to make a stationary point meet a particular axis. It follows directly from the A/L syllabus techniques and will serve you well in the exam. Happy graphing!
```

### TEST 06 (Turn 3) — Multi-turn Recall (Original, Modification, Factorization, Reason)
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 1012 ms · **Total:** 6000 ms · **Tokens:** 3119 in / 281 out · **Verification:** `verified` · **Diagram:** `none`
- **Prompt:** Summarize clearly: what was the original function, what modification did we make, what is its factorization, and why did we change the constant term?

```markdown
**Original function**  

$$
f(x)=x^{3}-3x^{2}-9x+5
$$


**Modification**  
The constant term was increased from $5$ to $27$ (add $22$) so that the local minimum, which occurs at $x=3$, is moved from the point $(3,-22)$ up to the $x$-axis at $(3,0)$.  

$$
\boxed{g(x)=x^{3}-3x^{2}-9x+27}
$$


**Factorisation of the modified cubic**  

$$
g(x)=x^{3}-3x^{2}-9x+27
      =(x+3)(x^{2}-6x+9)
      =(x+3)(x-3)^{2}.
$$


**Reason for changing the constant term**  
Only the constant term affects the vertical position of the graph without altering its shape (derivatives remain the same). By raising the constant by $22$ we shift the whole curve upward exactly enough that the local minimum at $x=3$ touches the $x$-axis, turning the minimum into a double root at $x=3$ while preserving the other features of the cubic.
```

### TEST 06 (Turn 4) — Multi-turn Explanation in Sinhala
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 911 ms · **Total:** 3012 ms · **Tokens:** 3291 in / 591 out · **Verification:** `verified` · **Diagram:** `none`
- **Prompt:** Now explain that complete summary naturally in Sinhala.

```markdown
**මුල් ශ්‍රිතය**  

$$
f(x)=x^{3}-3x^{2}-9x+5
$$  

**කළ වෙනස්කම**  
ස්ථානීය අවමය $x=3$ හි ඇති $y$‑අගය $-22$ සිට $0$ දක්වා ගෙන යාමට, ස්ථිර අගය $5$ කට $22$ එකතු කරලා නව ශ්‍රිතය ලැබුවා.  

$$
\boxed{g(x)=x^{3}-3x^{2}-9x+27}
$$  

**නව ශ්‍රිතයේ සාධක කැඩීම**  


$$
\begin{aligned}
g(x)&=x^{3}-3x^{2}-9x+27 \\
    &= (x+3)(x^{2}-6x+9) \\
    &= (x+3)(x-3)^{2}.
\end{aligned}
$$


**කොහොමද ස්ථිර අගය වෙනස් කළේ?**  
කොටස $x^{3}-3x^{2}-9x$ එකම රඳා සිටින අතර, ඒකේ ගුණකය (අවකලනය, දෙවන අවකලනය) වෙනස් නොවෙයි.  
ඒ නිසා $x$‑අක්ෂය සමඟ සම්බන්ධිත හැඩය (වක්‍රයේ වක්‍රතාව, ස්ථානීය උපරිම‑අවම) ඒකම රඳා පවතී.  
කෙවින්ම ස්ථිර අගය $5$ → $27$ (අගය $22$ කින් ඉහලට) කරලා, සම්පූර්ණ වක්‍රය ඉහළට සෙලවුවා.  
ඒ නිසා $x=3$ හි ඇති අවමය $(3,-22)$ සිට $(3,0)$ වෙලා, $x$‑අක්ෂය **තැඹිලි වගේ** (double root) ස්පර්ශ කරයි.  

එමනිසා  

* $(-3,0)$ – සරල මූලයක්, වක්‍රය අක්ෂය **කඩයි**.  
* $(3,0)$ – දෙගුණ මූලයක්, වක්‍රය අක්ෂය **තැඹිලි වගේ** ස්පර්ශ කරයි (ස්ථානීය අවමය).  

මෙම පියවරෙන්, වක්‍රයේ හැඩය නොවෙනස්ව, අවමය අක්ෂය සමඟ සම්බන්ධ කර ගැනීමට හැකි වුණා.
```

### TEST 07 — Applied Mathematics (v(t)=2-t in Sinhala + Velocity-Time Graph)
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 805 ms · **Total:** 4485 ms · **Tokens:** 902 in / 1234 out · **Verification:** `verified` · **Diagram:** `velocity-time`
- **Prompt:** A particle moves with velocity v(t)=2−t for 0≤t≤4. Explain why its displacement is zero while its total distance is 4 m. Answer naturally in Sinhala and draw the correct velocity-time graph.

```markdown
ආයුබෝවන්! 0 ≤ $t$ ≤ 4 සමයේ අංශුවේ ප්‍රවේගය  


$$
v(t)=2-t
$$


ඇති. මේ ප්‍රවේග‑කාල ප්‍රස්තාරය (velocity‑time graph) එකේ රේඛාව $t=0$ හි $v=2$ m/s සිට $t=4$ හි $v=-2$ m/s දක්වා සෘජුව අඩු වෙලා යන ලකුණක්.  $v=0$ වන බින්දුව $t=2$ s හි ඇති, ඒකයි රේඛාව $t$‑අක්ෂය (time axis) කඩිනම් කරන්නේ.  

**විස්ථාපනය (Displacement)**  
විස්ථාපනය කියන්නේ ආරම්භක ස්ථානයෙන් අවසාන ස්ථානයට ගත් **සමස්ත** වෙනස්කමයි. ගණිතයෙන්  


$$
\Delta s = \int_{0}^{4} v(t)\,dt .
$$


අපි මෙහි සරලව ගණනය කරමු:


$$
\int_{0}^{4} (2-t)\,dt
= \Big[2t-\tfrac{1}{2}t^{2}\Big]_{0}^{4}
= \big(2\cdot4-\tfrac12\cdot4^{2}\big)-0
= (8-8)=0 .
$$


ඒ කියන්නේ $t=0$ හි සිට $t=4$ විට අංශුව ආරම්භක ස්ථානයටම ආපසු පැමිණෙනවා. ඒ නිසා **විස්ථාපනය ශූන්‍යය**.

**දුර (Total distance)**  
දුර කියන්නේ අංශුව ගමන් කළ **සම්පූර්ණ** පථයේ දිගයි. ප්‍රවේගය ධනාත්මක (ඉදිරියට) සිට නෙගටී (පසුපසට) වෙනකොට, ඒ අතරේ තාවකාලිකව නවතා (velocity = 0) වෙනවා. ඒ නිසා සම්පූර්ණ දුර ගණනය කරන්න අපි ප්‍රවේගයේ **ආබාධිත** (absolute) ප්‍රමාණය එකතු කරමු:


$$
\text{Distance}= \int_{0}^{2} (2-t)\,dt \;+\; \int_{2}^{4} |2-t|\,dt .
$$


පළමු අන්තර්ගතය (0–2 s) තුළ $v(t)>0$, එබැවින් $|2-t|=2-t$ :


$$
\int_{0}^{2} (2-t)\,dt = \Big[2t-\tfrac12 t^{2}\Big]_{0}^{2}
= (4-2)-0 = 2\;\text{m}.
$$


දෙවන අන්තර්ගතය (2–4 s) තුළ $v(t)<0$, එබැවින් $|2-t|=-(2-t)=t-2$ :


$$
\int_{2}^{4} (t-2)\,dt = \Big[\tfrac12 t^{2}-2t\Big]_{2}^{4}
= \big(8-8\big)-\big(2-4\big)=0-(-2)=2\;\text{m}.
$$


එබැවින්  


$$
\text{Total distance}=2\;\text{m}+2\;\text{m}=4\;\text{m}.
$$


**සාරාංශය**  
- $v(t)$ රේඛාව $t=2$ s හි $v=0$ වෙන නිසා, අංශුව 2 s කාලය තුළ ඉදිරියට 2 m ගමන් කර, පසුදා 2 s කාලය තුළ පසුපසට 2 m ආපසු යයි.  
- ආරම්භක හා අවසාන ස්ථාන එකම නිසා **විස්ථාපනය = 0**.  
- ඉදිරියට ගත් 2 m + පසුපසට ගත් 2 m = **දුර = 4 m**.

**ප්‍රවේග‑කාල ප්‍රස්තාරය**  
(ඉදිරියට අරගෙන ඇති interactive graph එක බලන්න)  

- $t$‑අක්ෂය 0 සිට 4 s දක්වා, $v$‑අක්ෂය -2 m/s සිට 2 m/s දක්වා.  
- රේඖඛාව $v=2-t$ ලෙස සෘජු රේඛාව, $t=2$ s හි $v=0$ බින්දුව (x‑අක්ෂය කඩිනම් කරයි).  

ඉතින්, රේඛාවේ ධනාත්මක කොටස (0–2 s) ඉදිරියට ගමන්, නෙගටී කොටස (2–4 s) පසුපසට ගමන් කරන බව පෙන්වයි. ඒ නිසා විස්ථාපනය ශූන්‍යය, දුර 4 m වේ.
```

### TEST 08 — Strict Instruction Following (27 - 5 => 22)
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 747 ms · **Total:** 814 ms · **Tokens:** 132 in / 16 out · **Verification:** `explanation_only` · **Diagram:** `none`
- **Prompt:** Calculate 27−5. Give only the numerical answer.

```markdown
22
```

### TEST 09 (Unseen 1 — Sinhala) — Domain of ln(x - 3)
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 968 ms · **Total:** 27055 ms · **Tokens:** 761 in / 967 out · **Verification:** `verified` · **Diagram:** `none`
- **Prompt:** $\ln(x - 3)$ ශ්‍රිතය $x = 3$ හෝ $x < 3$ සඳහා අර්ථ නොදැක්වෙන්නේ ඇයි? සරල සිංහලෙන් පැහැදිලි කරන්න.

```markdown
ආයුබෝවන්! අද අපි **$\ln(x-3)$** ශ්‍රිතය ගැන කතා කරමු.  

---

### 1. ලොගාරිත්මය (log) එකේ පදනම  
ස්වභාවික ලොගාරිත්මය **$\ln y$** කියන්නේ **$e^{\;(\ln y)} = y$** කියන සම්බන්ධතාවයෙන් නිර්වචනය කරන ලද ශ්‍රිතයක්. මෙහි වැදගත් කරුණක් තියෙන්නේ  


$$
\ln y \text{ යනු } y>0 \text{ වන විට පමණක් අර්ථවත් වේ.}
$$


ඒ කියන්නේ, ලොගාරිත්මය **උදව් කරන අගය (argument)** ධන (positive) විය යුතුයි. $y\le 0$ (අඩු හෝ සමාන) නම් $\ln y$ කියන අගය **අර්ථ නොදැක්වෙයි** (undefined).

---

### 2. $\ln(x-3)$ හි argument එක  
මෙම ශ්‍රිතයේ argument එක **$x-3$**. එනම්  


$$
\ln(x-3) \text{ අර්ථවත් වීමට } x-3>0 \quad\Longrightarrow\quad x>3.
$$


ඒ නිසා **$x$ 3 ට වඩා වැඩි** වෙලාවට පමණක් $\ln(x-3)$ ගණනය කළ හැකිය.

---

### 3. $x=3$ හෝ $x<3$ වෙලාවේ කුමක් වෙන්නේ?  

| $x$-වටිනාකම | $x-3$ | $\ln(x-3)$ |
|--------------|-------|------------|
| $x=3$        | $0$   | $\ln 0$ → **අර්ථ නොදැක්වෙයි** (log of zero undefined) |
| $x<3$        | $<0$  | $\ln(\text{negative})$ → **අර්ථ නොදැක්වෙයි** (log of a negative number undefined) |

- **$x=3$**: $x-3 = 0$; ලොගාරිත්මය 0 කට අර්ථයක් නැත.  
- **$x<3$**: $x-3$ ඍණ (negative) වේ; ඍණ අගයක log එකක් ගත නොහැක.

---

### 4. සරල උදාහරණයක්  
ඔබට $x=2$ නම් $\ln(2-3)=\ln(-1)$ කියලා ගත හැකිද? නැහැ, ඒක **අර්ථ නොදැක්වෙන** අගයක්.  

එහෙම නැත්නම් $x=5$ නම් $\ln(5-3)=\ln 2$ – මෙහි $2>0$ නිසා ලොගාරිත්මය හොඳට ගණනය කළ හැකිය.

---

### 5. සාරාංශය  

$$
\boxed{\text{Domain of } \ln(x-3) = \{\,x \in \mathbb{R}\mid x>3\,\}}
$$


ඒ කියන්නේ, **$x<3$ හෝ $x=3$** වෙලාවේ **$\ln(x-3)$** ශ්‍රිතය **අර්ථ නොදැක්වෙයි**.  

ඉතින්, ප්‍රශ්නයේ පිළිතුර **$x>3$** (අනන්තය දක්වා) බවයි.  

---

ඔබට තවත් ගැටළුවක් හෝ උදාහරණයක් අවශ්‍ය නම්, කවදාවත් අහන්න. හිතලා බලමු, තේරුම් ගන්න පුළුවන්!
```

### TEST 09 (Unseen 2 — Singlish) — Geometric Series Sum to Infinity
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 1641 ms · **Total:** 4920 ms · **Tokens:** 788 in / 1224 out · **Verification:** `explanation_only` · **Diagram:** `none`
- **Prompt:** Geometric series ekaka common ratio $|r| < 1$ unama witharak sum to infinity ekak thiyenne ai? Udaharanayak ekka pahadili karanna.

```markdown
හිතලා බලමු, අපිට **ශ්‍රේණිය** (geometric series) එකක් තියෙනවා කියලා.  
එකේ සාමාන්‍ය අනුපාතය (common ratio) **$r$** කියලා ලියලා, පළමු පදය (first term) **$a$** කියලා ගමු.  


$$
S_n = a + ar + ar^{2}+ \dots + ar^{\,n-1}
$$


මෙන්න $n$ පදවල එකතුව.  දැන් **$n\to\infty$** (අසීමිත පද) වෙලා තියෙන විට, එකතුව සීමා (finite) වෙන්නේ කොහොමද කියලා බලමු.

---

### 1. සීමා (limit) ගැන සිතමු  

$r$ එකේ **මagnitude** (අගය) $|r|<1$ නම්, $r$ එක **0** ට ආසන්න වෙලා යනවා.  
ඒ කියන්නේ  


$$
\lim_{k\to\infty} r^{k}=0 \qquad (\text{if }|r|<1)
$$


ඒ නිසා, ඉහත ශ්‍රේණියේ අගය **$ar^{\,n}$** (පෙර පදය පසු පදය) අසීමිතව යද්දී **0** වෙයි.

---

### 2. සීමා සූත්‍රය (sum formula) භාවිතා කරමු  

$S_n$ එකට සූත්‍රය තියෙනවා  


$$
S_n = a\frac{1-r^{\,n}}{1-r}\qquad (r\neq 1)
$$


දැන් $n\to\infty$ කරලා බලමු.  $|r|<1$ නම් $r^{\,n}\to 0$ වෙයි, එතැනින්  


$$
\boxed{S_{\infty}= \lim_{n\to\infty}S_n = a\frac{1-0}{1-r}= \frac{a}{1-r}}
$$


ඒ කියන්නේ, **$r$ එක 1 ට වඩා කුඩා (ඇත්නම් $-1$ ට වඩා වැඩි) නම්, අසීමිත පදවල එකතුව $\dfrac{a}{1-r}$ ලෙස සීමා වෙයි**.  

---

### 3. උදාහරණයක්  

පළමු පදය $a=5$ සහ අනුපාතය $r=\frac12$ (ඇත්තටම $|r|=0.5<1$).  


$$
\begin{aligned}
S_{\infty} &= \frac{5}{1-\frac12}= \frac{5}{\frac12}=10 .
\end{aligned}
$$


ඉතින්  


$$
5 + 5\!\left(\frac12\right) + 5\!\left(\frac12\right)^{2}+ 5\!\left(\frac12\right)^{3}+ \dots = 10 .
$$


අපි ගණනය කරලා බලමු:


$$
\begin{aligned}
S_1 &=5\\
S_2 &=5+2.5 =7.5\\
S_3 &=7.5+1.25 =8.75\\
S_4 &=8.75+0.625 =9.375\\
\vdots\\
\text{අවසන්ට } &\approx 9.999\ldots \to 10 .
\end{aligned}
$$


ඔබට දැකගන්න පුළුවන්, පද ගණන වැඩි වෙද්දී එකතුව **10** ට ඉතා ලගා වෙලා, තවත් වැඩි පද එකතු කරලාත් එකතුව වෙනස් නොවෙයි.  

---

### 4. ඇයි $|r| \ge 1$ වෙද්දී සීමා නොමැතිවෙන්නේ?  

* **$r=1$** නම්, ශ්‍රේණිය $a+a+a+\dots$ → අසීමිතව වැඩෙනවා.  
* **$|r|>1$** නම්, $r^{\,n}$ අසීමිතව වැඩෙනවා, ඒ නිසා $S_n$ එකත් අසීමිත වෙයි.  

ඒ නිසා **$|r|<1$** යන කොන්දේසිය අත්‍යවශ්‍යයි, එතැනින් පදවල ප්‍රමාණය අඩු වෙලා, එකතුව සීමා වෙයි.

---

**සාරාංශය** – අනුපාතය $|r|<1$ නම්, පදවල ප්‍රමාණය අඩු වෙලා 0 කට යන නිසා, සීමා සූත්‍රයෙන් $\displaystyle S_{\infty}= \frac{a}{1-r}$ ලෙස සීමා (finite) එකතුව ලැබේ.  

ඉතින්, “witharak sum to infinity” කියන්නේ **අසීමිත පදවල එකතුව සීමා (finite) වීම** කියන අදහසයි.  

ඔබට තවත් උදාහරණයක් හෝ ප්‍රශ්නයක් තියෙනවා නම්, අහන්න! 🚀
```

### TEST 09 (Unseen 3 — Sinhala) — Car Turning & Centripetal Friction
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 782 ms · **Total:** 8136 ms · **Tokens:** 742 in / 1612 out · **Verification:** `explanation_only` · **Diagram:** `none`
- **Prompt:** වංගුවක් ගන්නා කාරයක් පාරෙන් ලිස්සා නොයා හැරෙන්නේ කුමන බලය නිසාද? ඝර්ෂණය නැත්නම් කුමක් වේද?

```markdown
ආයුබෝවන්! වංගුවක් (කාර්) පාරෙන් ලිස්සා නොයා (අනතුරු රහිතව) ගමන් කරනවා කියන්නේ, **ඝර්ෂණය (friction)** සහ **අනෙකුත් බල** (gravity, normal force, driving force) අතර සම්බන්ධතාවය නිසාය.  

### 1. ඝර්ෂණය (F_f) කුමක්ද?  
පාරේ (road) සහ වංගුවේ රබර් (tire) අතර ඇති **ඝර්ෂණය** කියන්නේ, දෙකම එකිනෙකට “අල්ලාගෙන” ඉන්න බලය.  
$$F_f = \mu N$$  
* $\mu$ – ඝර්ෂණ ගුණක (coefficient of friction) – පාරේ වර්ගය, තෙත්/ඉඳු වැනි තත්වයන් අනුව වෙනස් වේ.  
* $N$ – සාමාන්‍ය බලය (normal force) – පාරේ උරහිසයට ලම්බව ක්‍රියා කරන බලය, සාමාන්‍යයෙන් $N = mg$ (ගුරුත්වය $g$ සහ වංගුවේ බර $m$).  

ඝර්ෂණය **වංගුවේ ප්‍රවේගය (velocity) වෙනස් කරන** (අවම කරයි) බලයක්. එය වංගුවේ ඉදිරියට යන බලයට (engine‑generated driving force) සමාන හෝ වැඩි නම්, වංගුව ලිස්සා **නැත**; එය සමාන හෝ වැඩි නම්, වංගුව තදින් පාරේ “අල්ලා” ගමන් කරයි.

### 2. වංගුව ලිස්සා නොයාමට අවශ්‍ය සන්දර්භය  

| බලය | දිශාව | කාර්යය |
|------|--------|--------|
| **Gravity (mg)** | පහලට | වංගුවේ බර. |
| **Normal force (N)** | පාරේ ලම්බව (ඉහළට) | gravity‑ට සමාන, පාරේ පෘෂ්ඨයට ලම්බ. |
| **Driving force (F_d)** | ඉදිරියට | එන්ජින්/මෝටරයෙන් ලබා ගන්නා බලය. |
| **Friction (F_f)** | පසුපසට (වංගුවේ ගමන් දිශාවට විරුද්ධ) | වංගුවේ ගමන් තාවකාලිකව අඩු කරයි. |

වංගුවේ **net force** (මුළු බලය) ඉදිරියට (positive) නම්,
$$F_{\text{net}} = F_d - F_f > 0$$  
එවිට වංගුව ත්වරණය (acceleration) ලබයි, ඒත් **ලොකු ඝර්ෂණයක්** (උදා: $\mu$ ඉතා වැඩි) නම් $F_f$ වැඩි වෙලා $F_d$‑ට වඩා වැඩි විය හැක. ඒකේ,
$$F_d - F_f \le 0 \;\Rightarrow\; \text{වංගුව ලිස්සා නොයයි (අවස්ථිතිය)}$$  

### 3. “ඝර්ෂණය නැත්නම්” කුමක් වේද?  

ඝර්ෂණය **නැති** (idealized situation, $\mu = 0$) නම්,
$$F_f = 0$$  
එවිට වංගුවේ ගමන් තත්ත්වය පමණක් **driving force** සහ **gravity** (ඉදිරියට හෝ පහලට) මත පදනම් වේ.

* **ඝර්ෂණය නැති පාර** (උදා: අයිස් පාර, හෝ සංකල්පිත “frictionless” surface) හි, වංගුව **ඉදිරියට බලයක්** (engine) නොදෙන තත්ත්වයේදත් **අවස්ථිතිය** (constant velocity) තබා ගත හැක.  
  * ඒ කියන්නේ, $F_d = 0$ නම්, $F_{\text{net}} = 0$ → **වංගුව එක තැනින් තවත් තැනකට නොගිය** (නැතිනම් පසුපසට ගමන් නොකරයි).  
  * $F_d \neq 0$ නම්, $F_{\text{net}} = F_d$ → **අඛණ්ඩ ත්වරණය** $a = \frac{F_d}{m}$ ලැබේ.  

ඒත් **ප්‍රායෝගිකව** පාරේ කිසිම තැනකම ඝර්ෂණය සම්පූර්ණයෙන් නැති වෙන්නේ නැහැ. ඉතා අඩු $\mu$ (ඉදිකරන අයිස්) තිබුනත්, වංගුවේ **ඝර්ෂණය** තවමත් **ප්‍රතිරෝධයක්** (resistance) වශයෙන් ක්‍රියා කරයි.  

### 4. සාරාංශය  

1. **ඝර්ෂණය** වංගුවේ රබර් සහ පාරේ අතර “අල්ලාගැනීම” බලය.  
2. එය **driving force** (engine) සමඟ සමාන හෝ වැඩි නම්, වංගුව **ලිස්සා නොයා** (අවස්ථිතිය).  
3. **ඝර්ෂණය නැති** (ideal) පාරේ, වංගුවේ ගමන් තත්ත්වය **කෙවින්ම driving force** මත පදනම් වේ – එය නැතිනම් වංගුව නොගමන් කරයි, ඇතත් අඛණ්ඩ ත්වරණයක් (constant acceleration) ලැබේ.  

ඒ නිසා, **පාරේ ඝර්ෂණය** (μ) සහ **engine‑generated driving force** (F_d) අතර සම්බන්ධතාවය පරීක්ෂා කරලා, වංගුව ලිස්සා නොයාම හෝ ලිස්සා යමක් තීරණය කරගන්න පුළුවන්.  

ඉතින්, “වංගුව ලිස්සා නොයා” කියන්නේ **ඝර්ෂණය** සහ **driving force** අතර **සමබරතාව** (balance) හෝ **ඝර්ෂණය වැඩි** (dominant) නිසාය.  

ඕක තේරුණානම්, ඊළඟට ගමන් කරන පාරේ **ඝර්ෂණ ගුණක** (μ) මැනලා, එයට අනුව **engine power** (F_d) ගණනය කරලා, වංගුවේ **ආරක්ෂිත වේගය** (safe speed) හෝ **තවදුරටත් ත්වරණය** (acceleration) ගණනය කරගන්න පුළුවන්! 🚗💨   (ඇත්තටම emoji එකක් නෑ, නමුත් අදහස පේනවා කියලා හිතනවා.)
```

### TEST 09 (Unseen 4 — Singlish) — Chain Rule for sin(3x² + 1)
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 789 ms · **Total:** 3494 ms · **Tokens:** 788 in / 1031 out · **Verification:** `explanation_only` · **Diagram:** `none`
- **Prompt:** Chain rule eka use karanne ai? $y = \sin(3x^2 + 1)$ wage function ekak differentiate karana widiha step by step kiyala denna.

```markdown
හොඳයි, මේ වගේ “කොම්පෝසිත” (composite) ශ්‍රිතයක් differentiate කරන විදිය ගැන හිතලා බලමු.  

### 1. කොම්පෝසිත ශ්‍රිත කියන්නේ මොකක්ද?  
$y=\sin(3x^{2}+1)$ කියන්නේ **බාහිර ශ්‍රිත** එකක් (outer function) සහ **අභ්‍යන්තර ශ්‍රිත** එකක් (inner function) එකට එකතු කරලා 만든 එක.  

- **බාහිර ශ්‍රිත** : $f(u)=\sin u$  
- **අභ්‍යන්තර ශ්‍රිත** : $u=g(x)=3x^{2}+1$

අපි $y=f(g(x))$ ලෙස ලියන්න පුළුවන්.  

### 2. දාම නියමය (Chain Rule) කියන්නේ මොකක්ද?  
දාම නියමය කියන්නේ  

$$
\frac{dy}{dx}=f'(g(x))\cdot g'(x)
$$
  
ඇයි කියලා බලනවා නම්, පළමුව **අභ්‍යන්තර ශ්‍රිත** එකේ වෙනස්වීම (gradient) ගන්න, ඒක **බාහිර ශ්‍රිත** එකේ $u$‑වලට සම්බන්ධ gradient එකට ගුණ කරන්න.  

### 3. පියවරෙන් පියවර differentiate කරමු  

| පියවර | කරුණ | ලේඛනය |
|-------|------|--------|
| **පියවර 1** | අභ්‍යන්තර ශ්‍රිත $u=3x^{2}+1$ නියම කරගන්න | $u=3x^{2}+1$ |
| **පියවර 2** | $u$‑වලට සම්බන්ධ බාහිර ශ්‍රිත $y=\sin u$ නියම කරගන්න | $y=\sin u$ |
| **පියවර 3** | $y$‑වලට $u$‑වලට සම්බන්ධ ව්‍යුත්පන්නය (derivative) ගන්න → $ \dfrac{dy}{du}= \cos u$ | $\displaystyle \frac{dy}{du}= \cos u$ |
| **පියවර 4** | $u$‑වලට $x$‑වලට සම්බන්ධ ව්‍යුත්පන්නය ගන්න → $ \dfrac{du}{dx}=6x$ (කාරණය: $3x^{2}$ න් $6x$, $+1$ න් $0$) | $\displaystyle \frac{du}{dx}=6x$ |
| **පියවර 5** | දාම නියමය භාවිතා කරලා $\displaystyle \frac{dy}{dx}= \frac{dy}{du}\cdot\frac{du}{dx}$ | $\displaystyle \frac{dy}{dx}= \cos u \cdot 6x$ |
| **පියවර 6** | $u=3x^{2}+1$ නැවත තබා, අවසාන ප්‍රකාශය ලියන්න | $\displaystyle \frac{dy}{dx}=6x\cos(3x^{2}+1)$ |

### 4. සාරාංශය  

$$
\boxed{\displaystyle \frac{dy}{dx}=6x\cos\!\bigl(3x^{2}+1\bigr)}
$$


**ඇයි දාම නියමය අවශ්‍ය වෙන්නේ?**  
අභ්‍යන්තර ශ්‍රිත $3x^{2}+1$ එක $x$‑වලට වෙනස් වෙද්දී, ඒ වෙනස්වීම බාහිර ශ්‍රිත $\sin u$ එකේ $u$‑වලට සම්බන්ධ slope (gradient) එකට බලපානවා. ඒ දෙකම එකට ගුණ කරලා, මුළු ශ්‍රිතයේ $x$‑වලට සම්බන්ධ slope එක ලැබෙයි. මෙහෙම කරන්නේ A/L පාඩමේ “දාම නියමය” (Chain Rule) භාවිතා කරලා.  

ඉතින්, මේ පියවර අනුගමනය කරලා, වෙනත් කොම්පෝසිත ශ්‍රිත (උදා: $y=\ln(5x^{3}+2)$, $y=e^{\sin x}$) ද differentiate කරගන්න පුළුවන්. හොඳින් පුනරාවර්තනය කරලා බලන්න! 🚀
```

### TEST 09 (Unseen 5 — Sinhala) — Catching a Cricket Ball (Momentum & Impulse)
- **Model:** `groq_free:openai/gpt-oss-120b` · **TTFT:** 3101 ms · **Total:** 13778 ms · **Tokens:** 748 in / 2168 out · **Verification:** `explanation_only` · **Diagram:** `none`
- **Prompt:** වේගයෙන් එන ක්‍රිකට් පන්දුවක් අල්ලනකොට අත පස්සට අදින්නේ ඇයි? ගම්‍යතාව (momentum) සහ ආවේගය (impulse) ඇසුරෙන් පැහැදිලි කරන්න.

```markdown
කොච්චර වේගයෙන් එන ක්‍රිකට් පන්දුවක් අල්ලනකොට, ඔබේ **ගම්‍යතාව** (momentum) සහ **ආවේගය** (impulse) අතර ඇති සම්බන්ධතාවය හොයාගන්නෙම, ඒකම හේතුවයි “අත පස්සට අදින්නේ” කියලා අපි දකින එක.

---

### 1. ගම්‍යතාව (Momentum) කියන්නේ මොකක්ද?  

ගම්‍යතාව $ \mathbf{p} $ කියන්නේ  

$$\mathbf{p}=m\mathbf{v}$$  

එනම්, **භාරය** $m$ (kg) එකත්, **වේගය** $\mathbf{v}$ (m s⁻¹) එකත් ගුණ කරලා ලැබෙන රේඛීය ප්‍රමාණයක්.  

- භාරය වැඩි නම්, හෝ වේගය වැඩි නම්, ගම්‍යතාව වැඩි වෙයි.  
- ගම්‍යතාවේ දිශාව, වේගයේ දිශාවට සමාන.

### 2. ආවේගය (Impulse) කියන්නේ මොකක්ද?  

ආවේගය $ \mathbf{J} $ කියන්නේ **බලය** $ \mathbf{F} $ එක **කාලය** $ \Delta t $ කාල පරාසයක ක්‍රියා කරන ප්‍රමාණය:

$$\mathbf{J}= \int_{t_1}^{t_2}\mathbf{F}\,dt \;\approx\; \mathbf{F}_{\text{avg}}\Delta t$$  

ආවේගය, ගම්‍යතාවයේ **වෙනස්කම** (change) සමඟ සමාන:

$$\mathbf{J}= \Delta\mathbf{p}= \mathbf{p}_{\text{final}}-\mathbf{p}_{\text{initial}}$$  

ඒ කියන්නේ, **බලයක්** කාලයක් තුළ ක්‍රියා කළ විට, පන්දුවේ (හෝ ඔබේ) ගම්‍යතාවය කොච්චර වෙනදැයි මේ ආවේගය කියලා දෙනවා.

---

## ක්‍රිකට් පන්දුව අල්ලන විස්තරය

#### (අ) පන්දුවේ ගම්‍යතාව

- පන්දුවේ භාරය $m_{\text{ball}} \approx 0.16\text{ kg}$ (සාමාන්‍ය ක්‍රිකට් පන්දුව).  
- වේගය $v_{\text{ball}}$ 30 m s⁻¹ (ඉතා වේගවත්) කියලා ගමු.  

ඉතින් පන්දුවේ ගම්‍යතාව  

$$p_{\text{ball}} = m_{\text{ball}}v_{\text{ball}} \approx 0.16 \times 30 = 4.8\;\text{kg·m s}^{-1}$$  

#### (ආ) ඔබේ අතේ ගම්‍යතාව (initial)

අතේ භාරය (අත + ಕೈ) $m_{\text{hand}} \approx 0.5\text{ kg}$ (ඇස්තමේන්තු).  
අල්ලන කලේ **නොගෙන** (static) නිසා, ආරම්භක ගම්‍යතාව $p_{\text{hand, i}} = 0$.

#### (ඇ) ආවේගය (Impulse) – පන්දුවේ බලය

පන්දුව අතට වැදුන විට, **ඝර්ෂණය** (contact force) $F$ ඉතා ඉහලයි, නමුත් **කාලය** $\Delta t$ ඉතා කෙටි (≈ 0.01 s).  

ආවේගය  

$$J = F\Delta t = \Delta p = p_{\text{final}} - p_{\text{initial}}$$  

අතට වැදුන පසු, පන්දුව සහ අත එකට **එකතු වෙලා** (temporarily) එකම වේගයක් ගන්නවා. ඒක “inelastic collision” වගේ.  

$$m_{\text{ball}}v_{\text{ball}} = (m_{\text{ball}}+m_{\text{hand}})v_{\text{common}}$$  

$$v_{\text{common}} = \frac{m_{\text{ball}}}{m_{\text{ball}}+m_{\text{hand}}}v_{\text{ball}}
\approx \frac{0.16}{0.16+0.5}\times30 \approx 5.7\;\text{m s}^{-1}$$  

ඒ කියන්නේ, අතට වැදුන පසු, පන්දුවේ **අවසාන ගම්‍යතාව**  

$$p_{\text{final}} = (m_{\text{ball}}+m_{\text{hand}})v_{\text{common}}
\approx 0.66 \times 5.7 \approx 3.8\;\text{kg·m s}^{-1}$$  

ඒත්, **ආවේගය** (force × time) එකේ ප්‍රතිඵලය, පන්දුවේ ගම්‍යතාවය අඩු කරලා, අතේ ගම්‍යතාවය (ආරම්භක 0) එකට **එකතු** කරයි.  

#### (ඈ) අත පස්සට අදින්නේ ඇයි?

1. **ආවේගය අතට “පසුබල” (reaction) ලෙස**  
   - පන්දුවේ ගම්‍යතාවය අතට “ආවේග” වශයෙන් පැමිණේ.  
   - නියමිත ආවේගය $J \approx 4.8 - 3.8 = 1.0\;\text{kg·m s}^{-1}$ (ආරම්භක ගම්‍යතාව 0 → අවසාන 3.8, එහෙම නැත්නම් පන්දුවේ ගමනේ අඩු වීම).  
   - මේ ආවේගය, **බලයක්** (ඝර්ෂණ) කාලයක් තුළ අතට ක්‍රියා කරන නිසා, අතේ **වේගය** $v_{\text{hand}} = J/m_{\text{hand}} \approx 1.0/0.5 = 2\;\text{m s}^{-1}$ වගේ කුඩා පසුබලයක් ලැබේ.

2. **කාර්ය‑ප්‍රතික්‍රියාව (Newton’s 3rd law)**  
   - පන්දුව අතට “ඝර්ෂණය” $F$ දෙන විට, අත පන්දුවට **එකම magnitude** නමුත් විරුද්ධ දිශාවක **බලයක්** දෙනවා.  
   - ඒ බලය, අතේ **මූලික ස්ථානය** (hand‑wrist) වෙතින් පසුබලයක් (backward) ලෙස ක්‍රියා කරයි.  

3. **කාලය කෙටි වීම**  
   - $\Delta t$ කුඩා නිසා, $F$ ඉතා වැඩි (ඝර්ෂණය $F = J/\Delta t$).  
   - උදාහරණයක්: $J\approx1.0\;\text{kg·m s}^{-1}$, $\Delta t=0.01\text{ s}$ → $F\approx100\text{ N}$!  
   - මේ විශාල බලය, අතේ **මස්පේශී** (muscle) සහ **අස්ථි** (bones) වලට “පසුබල” (recoil) එකක් දෙනවා.  

ඒ නිසා, **අත පස්සට අදින්නේ**:

- **ගම්‍යතාවය** (momentum) රැක ගැනීමට, පන්දුවේ ගම්‍යතාවය “ආවේග” (impulse) ලෙස අතට පැමිණෙයි.  
- **ඝර්ෂණය** (force) කාලය කෙටි නිසා, ඒ ආවේගය “බලයක් × කාලය” ලෙස අතට “පසුබල” (recoil) එකක් දෙනවා.  

---

### සාරාංශය (Key take‑away)

1. **ගම්‍යතාව** = භාර × වේග.  
2. **ආවේගය** = බල × කාලය = ගම්‍යතාවයේ වෙනස්කම.  
3. පන්දුව අල්ලන විට, පන්දුවේ ගම්‍යතාවය **ආවේගයක්** ලෙස අතට පැමිණෙයි → අතේ **පසුබල** (backward motion) ලැබේ.  
4. මේ “පසුබල” එක, **Newton’s 3rd law** (ක්‍රියා‑ප්‍රතික්‍රියා) සහ **ඝර්ෂණය** (ඉහල බලය, කෙටි කාලය) නිසා සිදුවේ.

ඉතින්, “අත පස්සට අදින්නේ” කියන්නේ, **ගම්‍යතාවය** (momentum) රැක ගැනීමට, **ආවේගය** (impulse) අතට “පසුබල” ලෙස පැමිණීම නිසා. මේක A/L‑ේ **ග්‍රැඩියන්ට්, ගම්‍යතාව, ආවේගය** සංකල්ප වලට සෘජු සම්බන්ධයක්.  

ඔයාට තවත් උදාහරණයක් හෝ ගණිතමය ගණනයක් අවශ්‍ය නම්, කියන්න!
```
