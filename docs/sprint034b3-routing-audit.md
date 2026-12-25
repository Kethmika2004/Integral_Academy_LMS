# Sprint 03.4B.3 — Provider Routing Root Cause Audit & Persistent Free Hybrid Verification

**Generated:** 2026-12-25T08:00:25.333Z  
**Monetary Expenditure:** `$0.00` (strict `$0.00` paid cap active; Paid Cloud AI permanently disabled; deployment disabled)

## 1. Forensic Root Cause Analysis (Verified from PostgreSQL Telemetry)

1. **Automated Test Overwrote Persistent `tutor_config` Back to `local_only`:**
   - During Sprint 03.4B.2 verification (`07:16:43 UTC`), `src/test/sprint034b1-zero-cost-providers.test.ts` ran against the shared local `integral` PostgreSQL database as `IA-PROV-OWNER` (account #90) and explicitly reset `tutor_config.provider_mode = 'local_only'`, `preferred_sinhala_provider = 'auto'`, `preferred_english_provider = 'ollama_local'`.
   - Because `selectZeroCostRoute()` prioritizes database `tutor_config.provider_mode` over `process.env.AI_PROVIDER_MODE`, every normal browser session afterward ran in `local_only_mode`.
2. **Student Account Eligibility & Compounding Local Fallback on Turn #544 (`07:33:47 UTC`):**
   - Telemetry on `tutor_turn #544` / `ai_provider_event #48` proved the manual differentiation question ran under `IA000015` (`role: 'student'`) with `route_reason: 'local_only_mode'`, executing on `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` (`171,812 ms`), which generated the literal MADLAD translation artifacts (`"ඔබ එය කැඳවා ලෙස"`, etc.).
   - Even with `auto_free_hybrid` active, student accounts without verified 18+ eligibility remain intentionally blocked from GroqCloud Free (`allowUnder18: false`, per Groq's 18+ Services Agreement).
3. **Groq Never Ran Through MADLAD Output Translation — But Pre-Inference MADLAD Input Translation Was Eliminated:**
   - Confirmed Groq direct responses never passed through MADLAD output NMT, and updated `server/tutor-ai.mjs` to also skip pre-inference Sinhala→English MADLAD input translation when Groq native Sinhala is selected (`translation_pipeline: 'direct_native'`).

## 2. Before vs. After Configuration

| Setting | Before Sprint 03.4B.3 (Clobbered by Test) | After Sprint 03.4B.3 (Persistent in PostgreSQL) |
| :--- | :--- | :--- |
| `tutor_config.provider_mode` | `local_only` (reset by `IA-PROV-OWNER` test) | `auto_free_hybrid` (`config_source: database`, survives restart & Vitest) |
| `preferred_sinhala_provider` | `auto` | `groq_free` (`openai/gpt-oss-120b`) |
| `preferred_english_provider` | `ollama_local` | `groq_free` (`openai/gpt-oss-120b`) |
| Paid Cloud AI (`cloud_enabled`) | `false` (`$0.00` cap) | `false` (explicitly separated from Free External AI; `$0.00` cap) |
| Free External AI (`free_external_enabled`) | `false` | `true` (eligible verified 18+ adults & owners only; minors strictly local) |
| Request-Level Model Telemetry | Hidden | Persisted in `tutor_turn.diagnostics_json` (v28); expandable pill for admins only |

## 3. Live Browser Verification Telemetry (Normal Chrome UI, Zero Override Flags)

- **Admin Test Connection:** `Live Connection Check Result ($0.00) GroqCloud Free: Reachable (984 ms · 11 active models · openai/gpt-oss-120b) Ollama Local: Online (4 models) SymPy Engine: Ready (v1.14.0)`
- **Phase A (Pre-Restart, Exact Differentiation Prompt):** `GPT-OSS 120B · Groq Free · 3.9s` · TTFT `536 ms` · Total `3934 ms` · Tokens `874/1433` · Translation Pipeline `undefined` · Groq Reqs `16 -> 17` · Copy length `2643` chars · Console errors `0`
- **Phase B (Post Full Server Restart, No Env Override, Unseen Sinhala Prompt):** Persisted mode `auto_free_hybrid` (`database`) · `GPT-OSS 120B · Groq Free · 3.3s` · TTFT `1033 ms` · Total `3254 ms` · Translation Pipeline `undefined` · Groq Reqs `17 -> 18` · Remaining Quota `76/100 req, 5718/8000 TPM`
- **Synthetic Under-18 Minor Block Verification:** External Groq blocked (`age_restricted_18plus`), routed to `ollama_local`, Groq counter unchanged (`true`), admin diagnostics hidden from student (`true`).

## 4. Full Verbatim Sinhala Responses (For Personal Review)

### Phase A — Exact Differentiation Prompt (via Normal Browser UI, `openai/gpt-oss-120b`)

```markdown
ආයුබෝවන්! අවකලනය (Derivative) ගැන හිතන්න, අපි දවසේ “වෙනස් වෙලා යන” දෙයක් ගන්න.  
උදාහරණයක් ලෙස **කාර් එකේ වේගය** ගැන බලමු.  

---

### 1. “දුර‑වෙලාව” සම්බන්ධතාවය  
කාර් එකක් $s(t)$ කියන ශ්‍රිතය (function) මගින් **විස්ථාපනය** (displacement) $s$ (km) එක **කාලය** $t$ (hour) එකට සම්බන්ධ කරයි.  
උදාහරණයක්: $s(t)=60t$ කියලා ගතහොත්, කාර් එක එක් පැයකට 60 km යන බවයි.

### 2. “ඉක්මණින් වෙනස් වීම” කුමක්ද?  
අපි “කාර් එක එක තත්පරයක (කෝණික) වේගය” දැනගන්න කැමතිනම්, **දුර** එකේ **වෙනස් වීමේ අනුපාතය** කාලයට සම්බන්ධව බලන්න ඕන.  
ඒකයි **අවකලනය** කියන්නේ.


$$
\text{වේගය } v(t)=\frac{ds}{dt}=s'(t)
$$


මෙහි $ds$ කියන්නේ “දුරේ සුළු වෙනස” (infinitesimal change) සහ $dt$ කියන්නේ “කාලයේ සුළු වෙනස”. ඒ දෙකේ අනුපාතය ගත්තාම, “එක තත්පරයකදී දුර කොච්චර වෙනවා?” කියලා අපිට ලැබෙයි.

### 3. සරල උදාහරණ – රේඛීය ගමන  
$s(t)=60t$ නම්  


$$
v(t)=\frac{d}{dt}(60t)=60
$$


ඒ කියන්නේ **කාර් එකේ වේගය සෑම මොහොතකම 60 km/h**. මෙහි අවකලනය “60” කියන ස්ථිර අගයක්, ඒක “කාලය වෙනස් වුවත් වෙනස් නොවන” වේගයක්.

### 4. තරංගාත්මක (non‑linear) ගමන  
දැන් $s(t)=t^{2}$ (km) කියලා ගමු.  

$$
v(t)=\frac{d}{dt}(t^{2})=2t
$$


මෙහි $v(t)$ තත්පර $t$ එකට අනුව වෙනස් වේ.  
- $t=1$ හෝරාවේ වේගය $v=2$ km/h  
- $t=3$ හෝරාවේ වේගය $v=6$ km/h  

ඒ කියන්නේ **කාර් එක වේගය වැඩෙමින් යනවා**. මෙහි අවකලනය අපට “කාලය එකකින් වැඩි වුනොත්, දුර කොච්චර වැඩි වෙයි” කියලා කියන “ස්ථානික අනුපාතය” දෙයි.

### 5. අවකලනයේ මූලික අදහස  
- **ආකාරය**: $y=f(x)$ කියන ශ්‍රිතයක් තියෙනවා.  
- **අවකලනය** $f'(x)$ කියන්නේ “$x$ එකේ සුළු වෙනසකට $y$ එක කොච්චර වෙනස් වෙයි” කියන අනුපාතය.  
- **ග්‍රැෆ්** එකේ, $f'(x)$ කියන්නේ **ස්පර්ශකය (tangent)ගේ අනුක්‍රමණය (gradient)**. ඒක “ග්‍රැෆ් එකේ ඒ බින්දුවේ කෝණය” කියලා හිතන්න.

### 6. දෛනික ජීවිතේ තවත් උදාහරණ  
| උදාහරණ | ශ්‍රිතය $y=f(x)$ | අවකලනය $f'(x)$ | අදහස |
|---|---|---|---|
| බෝතලයක් පිරවීම | පිරිවිතරය $V(t)=k t$ | $V'(t)=k$ | එක් තත්පරයක පිරවීමේ ප්‍රමාණය |
| උෂ්ණත්වය වෙනස් වීම | $T(t)=20+5\sin t$ | $T'(t)=5\cos t$ | ඒ මොහොතේ උෂ්ණත්වයේ “වෙනස් වේගය” |
| ග්‍රන්ථයක් කියවීම | $p(t)=30t-0.5t^{2}$ (පිටු) | $p'(t)=30-t$ | තවත් එක් මිනිත්තුවක කියවන පිටු ගණන |

---

#### සාරාංශය  
**අවකලනය** කියන්නේ *“කොහේදෝ* (point) *කාලය/අක්ෂය* එකේ “සුළු” වෙනසකට *ආකාරය* (function) කොච්චර “සුළු” වෙනසක් දෙනවා* කියන අනුපාතය.  
එය **වේගය**, **ස්පර්ශක අනුක්‍රමණය**, **වෙනස් වීමේ වේගය** වගේ දේවල් ගණනය කරගන්න අත්‍යවශ්‍ය මෙවලමක්.  

ඉදිරියේදී, අවකලනය ගණනය කරන විදිහ (power rule, product rule, chain rule) ඉගෙන ගන්න, ඒත් මුලින්ම “වෙනස් වීමේ අනුපාතය” කියන අදහස තේරුම් ගතම වැදගත්. ඒක තේරුම් ගත්තාම, ගණිතයත්, භෞතික විද්‍යාවත්, දෛනික ජීවිතේ ගැලපෙන ගැටලුත් ලේසි වෙයි.

ඔයාට තවත් උදාහරණ හෝ පියවර‑පියවර ගණනයක් අවශ්‍ය නම්, කවදාවත් අහන්න. අපි “හිතලා බලමු” කියලා එකට කරමු!
```

### Phase B — Unseen Integration Prompt After Complete Server Restart (`openai/gpt-oss-120b`)

```markdown
අවකලනය (derivative) කියන්නේ **කාලයක් හෝ ස්ථානයක් අනුව** කුමක්දෝ එකේ “වෙනස් වේගය” (rate of change) ගණනය කරන ක්‍රියාවයි.  
උදාහරණයක් ගතහොත්, රථයක් $\,v(t)\,$ ප්‍රවේගයෙන් (velocity) ගමන් කරනවා කියලා හිතමු.  $\,v(t)\,$ අවකලනය කරලා ලැබෙන්නේ **ප්‍රවේගය කාලය අනුව කොපමණ වේගයෙන් වෙනස් වෙන්නේ** කියන අගය, ඒ කියන්නේ ත්වරණය $a(t)=\dfrac{dv}{dt}$.

---

### අනුකලනය (integration) = අවකලනයේ ප්‍රතිවිරුද්ධ ක්‍රියාව

අපි ත්වරණය $a(t)$ දැනගෙන, රථය කුමන වේගයෙන් ගමන් කරලා තියෙනද කියලා හොයාගන්න ඕනේ නම්, $a(t)$‑ව **අවකලනය** (integrate) කරලා $v(t)$ ලබා ගත යුතුයි.  
එහෙමම, රථයේ වේගය $v(t)$ දැනගෙන, එක කාල පරාසයක රථය **කොපමණ දුර** ගමන් කරලා තියෙනද කියලා හොයාගන්න නම්, $v(t)$‑ව **අවකලනය** (integrate) කරලා $s(t)$ (displacement) ලැබේ.

ඒ නිසා, **අවකලනය** එක “කොපමණ වෙනස් වෙලා තියෙනවා” කියන “වෙනස්වීමේ අනුපාතය” දෙනවා; **අනුකලනය** එක “එම අනුපාතය එකතු කරලා මුල් ප්‍රමාණය (function) ගන්නා” ක්‍රියාව. ඒක “ප්‍රතිවිරුද්ධ” කියලා කියන්නේ, එකක් කරලා ලැබෙන ප්‍රතිඵලය, තවත් එකෙන් (අනුකලනයෙන්) ආපසු මුල් ප්‍රමාණයට (function) පත් කරගන්න පුළුවන් කියලා.

---

## සරල ජීවිත උදාහරණ – ජල බෝතලයක් පිරවීම

1. **අවකලනය**  
   ඔබට බෝතලයක් පිරවීමට **පිරිසිදු ජලය බිඳින්නේ කුමන වේගයෙන්** (flow rate) කියලා මිනිත්තුකට $r(t)$ ලීටර්/මිනිට් ලෙස මැනලා තියෙනවා.  
   මේ $r(t)$‑ව අවකලනය (differentiate) කරලා ලැබෙන්නේ **ජලය බිඳින්නේ කාලය අනුව කුමන අනුපාතයෙන් වැඩි/අඩු වෙන්නේ** කියන ත්වරණය $dr/dt$.

2. **අනුකලනය**  
   දැන්, ඔබට $r(t)$ (flow rate) දැනගෙන, **කාලය $[0,T]$ තුළ බෝතලයට එකතුවූ ජල ප්‍රමාණය** (volume) ගණනය කරගන්න ඕනේ.  
   ඒ සඳහා $r(t)$‑ව **අනුකලනය** (integrate) කරලා  

   $$
   V(T)=\int_{0}^{T} r(t)\,dt
   $$

   කියන සූත්‍රය භාවිතා කරනවා. මෙහි $V(T)$ කියන්නේ “කාලය $T$ දක්වා එකතු වූ ජල ප්‍රමාණය” (ලීටර්).  

   මෙහෙම කරලා, **flow rate** (අවකලනයේ ප්‍රතිඵල) එකතු කරලා (අනුකලනය) මුල් ප්‍රමාණය (ජල ප්‍රමාණය) ගන්නා නිසා, අනුකලනය අවකලනයේ ප්‍රතිවිරුද්ධ ක්‍රියාව කියලා කියනවා.

---

### සාරාංශය

- **අවකලනය** = “කොපමණ වේගයෙන් වෙනස් වෙයි” (rate of change).  
- **අනුකලනය** = “එම වේගය එකතු කරලා මුල් ප්‍රමාණය ගන්නා” (accumulation).  
- එකක් (අවකලනය) කරලා ලැබෙන අගය, තවත් එක (අනුකලනය) කරලා මුල් ශ්‍රිතයට (function) ආපසු යන්න පුළුවන් → ඒකයි “ප්‍රතිවිරුද්ධ” කියන්නේ.

ඉතින්, ජල බෝතලය පිරවීමේ උදාහරණය වගේ, **අවකලනය** අපට “ජලය කුමන වේගයෙන් බිඳෙයි” කියලා කියනවා, **අනුකලනය** අපට “එම වේගය එකතු කරලා කාලය තුළ කොපමණ ජලයක් එකතු වුණා” කියලා කියනවා. මේ දෙක එකිනෙකට ප්‍රතිවිරුද්ධ ක්‍රියාවන් බව තේරුම් ගත හැකිය.
```
