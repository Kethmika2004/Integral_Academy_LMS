# Sprint 03.4B — Local Multilingual Model & Architecture Benchmark

Generated: 2026-12-24T21:02:51.985Z
Hardware: Intel Core i7-13620H · NVIDIA GeForce RTX 4050 Laptop GPU (6 GB VRAM) · 16 GB RAM
Model Unload Overhead (Qwen3 → Gemma3): **9 ms**

## Licensing & Commercial Compatibility Audit

| Candidate | License | Commercial Use | Sinhala Support | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| `qwen3:4b-instruct-2507-q4_K_M` | Apache 2.0 | Allowed | Weak direct Sinhala (byte-fragmented tokenizer, `ප්‍රතිපත්තිය` hallucinations, U+FFFD) | **SELECTED for Stage-1 English math reasoning & SymPy verification (GPU)** |
| Google `MADLAD-400-3B-MT` (`ct2-int8`, 2.74 GB) | **Apache 2.0** | **Allowed** | **Strong dedicated NMT (`<2si>` / `<2en>`), 0 CJK/Indic/Thai bleed, preserves `[M0]`/`[T0]` LaTeX & glossary locks** | **SELECTED for Stage-2 Sinhala translation (CPU CTranslate2 INT8 — 0 MB GPU VRAM conflict!)** |
| `gemma3:4b` (Gemma 3 4B IT Q4_K_M, 2.5 GB) | Google Gemma Terms of Use | Allowed (commercial apps permitted; Prohibited Use Policy & attribution apply) | Mixed direct Sinhala (occasional Telugu/Korean/Thai/Spanish token bleed on 4B quant); strong Sri Lankan Singlish | **SELECTED for Sri Lankan Singlish & offline fallback when MADLAD-400 is absent** |
| `translategemma:4b` (Google TranslateGemma 4B IT Q4_K_M, 2.31 GB) | Google Gemma Terms of Use | Allowed | Tested locally: leaked Telugu (`స్థిర`)/Tamil (`நேர்`) and triggered repetition loops on multi-paragraph kinematics | **EVALUATED & REMOVED (outperformed by MADLAD-400-3B-MT INT8)** |
| Meta `NLLB-200` | CC-BY-NC 4.0 | **FORBIDDEN** (Non-Commercial) | Yes | **REJECTED for commercial production** |
| AI4Bharat `IndicTrans2` | MIT License | Allowed | **No** (covers India's 22 scheduled languages; Sinhala not in core set) | **NOT APPLICABLE for Sinhala** |

## Final Selected Architecture & Measured Live Performance (12 Acceptance Tests / 14 Turns)

- **Selected Production Pipeline (`auto_best`, $0.00 paid API cost):**
  1. **English Math & Symbolic Reasoning:** `qwen3:4b-instruct-2507-q4_K_M` (Apache 2.0, GPU Ollama) + SymPy deterministic verification + dynamic SVG diagrams (stays hot on RTX 4050 — zero GPU unload/reload swaps during Sinhala turns!).
  2. **Sinhala Input & Equation-Protected Output Translation:** `madlad400-3b-mt-ct2-int8` (Apache 2.0, CPU CTranslate2 INT8 via `server/translate-worker.py` + `server/ai-translate-bridge.mjs`), locking display `$$...$$`, inline `$...$` (`[M0]`), and Sri Lankan A/L Combined Mathematics terminology (`[T0]`).
  3. **Sri Lankan Singlish Output & Fallback:** `gemma3:4b` (Google Gemma Terms, GPU Ollama).
- **Measured Final Live Suite Results (`docs/sprint034b-sinhala-responses-for-review.md`):**
  - **14/14 turns passed** automated script/Unicode/terminology/equation checks (**0 CJK/Telugu/Tamil/Thai/Korean characters across all 14 turns**).
  - **Average latency:** `29,588 ms` (`7,998 ms` on concise cross-language follow-up Test 07 Turn 2; `16,316 ms` on Test 02).
  - **Peak GPU VRAM:** `4,448 MiB / 6,141 MiB` (RTX 4050).
  - **System RAM observed:** `13.9 GB / 16.0 GB` (with Qwen3 on GPU + MADLAD-400 INT8 on CPU + PostgreSQL + Nitro server + Chrome).

## Initial 3-Prompt Pre-MADLAD Ollama Benchmark Summary (Historical Baseline Comparison)

| Strategy | Prompt | TTFT | Total Latency | Speed | Peak VRAM | Quality Gate | CJK Chars | Issues |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- | ---: | :--- |
| Baseline (Qwen3 4B Direct) | B1_section1_failure | 5929 ms | 36927 ms | 49.77 t/s | 4709 MiB | FAIL | 0 | wrong_term_prathipaththiya |
| Baseline (Qwen3 4B Direct) | B2_integration_ln2 | 818 ms | 23766 ms | 51.48 t/s | 4709 MiB | FAIL | 0 | wrong_term_prathipaththiya |
| Baseline (Qwen3 4B Direct) | B3_uniform_circular | 788 ms | 42976 ms | 36.55 t/s | 4710 MiB | FAIL | 0 | invalid_unicode_replacement, wrong_term_prathipaththiya |
| Approach A (Gemma3 4B Direct + SymPy) | B1_section1_failure | 16538 ms | 35771 ms | 39.93 t/s | 3802 MiB | PASS | 0 | none |
| Approach A (Gemma3 4B Direct + SymPy) | B2_integration_ln2 | 824 ms | 9376 ms | 40.13 t/s | 3802 MiB | FAIL | 0 | unrelated_script_devanagari |
| Approach A (Gemma3 4B Direct + SymPy) | B3_uniform_circular | 851 ms | 15135 ms | 40 t/s | 3801 MiB | FAIL | 1 | unrelated_script_chinese_cjk, unrelated_script_japanese_kana |
| Approach B (Qwen3 EN -> Gemma3 Protected SI) | B1_section1_failure | 46683 ms | 70710 ms | 40.45 t/s | 3801 MiB | PASS | 0 | none |
| Approach B (Qwen3 EN -> Gemma3 Protected SI) | B2_integration_ln2 | 22653 ms | 39148 ms | 41.19 t/s | 3802 MiB | FAIL | 0 | unrelated_script_japanese_kana |

## Verbatim Model Outputs for Human Comparison

### Baseline (Qwen3 4B Direct) — Exact Section 1 Student Failure Prompt (Velocity-Time Negative Area + v=0 Acceleration)
- **Model:** `qwen3:4b-instruct-2507-q4_K_M` | **Latency:** 36927 ms (TTFT 5929 ms) | **Quality Gate:** FAIL (wrong_term_prathipaththiya)

හරි! ඔබේ විමසීම සැලකා ගත් පුද්ගලයෙකු වූ අතර එය ප්‍රවේග-කාල ප්‍රස්තාරය (velocity-time graph) හි කාල අක්ෂයට පහළින් ඇති වර්ගඵලය ලබා දීම සම්පූර්ණ ගුරුත්වාකර්ෂණය සම්බන්ධයෙන් තැන් යාමට පෙර ප්‍රතිපත්තිය අවසානයේ ඇති කියා දෙන්නේ නැහැ.

---

### 🔹 1. Velocity-Time Graph හි Area = Displacement?  
**ඔවුන් දෙක සම්බන්ධයෙන් තැන් යාමට පෙර:**

> ✅ **අපි එය ගැලවීමට පෙර ප්‍රතිපත්තිය පෙන්වා දෙමි.**

- Velocity-Time Graph හි, **x-axis** (kala axis) සහ **y-axis** (velocity axis) මගින් ඇති වර්ගඵලය (area),  
  → විස්ථාපනය (**displacement**) ලබා දෙයි.

> 📌 උදාහරණයක්:  
> ඔයා ගමන් කරනවා. පළමු මීටර් 50 ක් නැගෙනහිරට, එහි පසු ආපහු බටහිරට 20 ක් එනවා.  
> → විස්ථාපනය = +30 m (ඇත්තේ ඉන්නේ මුල් ස්ථානයට සාපේක්ෂව නැගෙනහිරට).  
> → දුර (distance) = 50 + 20 = 70 m,  
> → අපි කියන්නේ **විස්ථාපනය** පමණි.

- 🔹 එබැවින්, **area above x-axis** = positive displacement.  
- 🔹 **Area below x-axis** = negative displacement.

---

### 🔹 2. Area Below X-Axis – Negative Displacement?  

✅ **ඔවුන් වෙනුවෙන් දෙන්නේ:**

> 📌 උදාහරණයක් (සිංහල ප්‍රතිපත්තියට):  
> ඔයා කොටි අඩු දිශාවට ගමන් කරනවා. එය මීටර් 10 ක් විසි කරනවා, එය ඉන් පසු පෙර දිශාවට ගමන් කරනවා.

> - පළමු තත්ත්වය: +10 m (ඇත්තේ නැගෙනහිරට)  
> - දෙවන තත්ත්වය: –5 m (අපි විසි කරන දිශාවට ගමන් කරනවා)

> → විස්ථාපනය = 10 + (-5) = **+5 m**  
> → අවසාන ස්ථානය මුල් ස්ථානයට සාපේක්ෂව +5 m පහත්.

> 🔹 එබැවින්, area below x-axis (negative velocity) = negative displacement.  

📌 **ඇත්තේ:**  
- Displacement = විස්ථාපනය (m)  
- Distance = දුර (m) → ශූන්‍ය අවසානයට ගමන් කිරීමේ මුළු ප්‍රමාණය.

> ❌ Negative distance ekak thiyenna bane?  
> → **අවසානයේ: දුර (distance)** සිතියෙන් තැන් යාමට පෙර,  
> ✅ **දුර** ශූන්‍ය

---

### Baseline (Qwen3 4B Direct) — Singlish Calculus Problem with Definite Integral (∫₀¹ 2x/(1+x²) dx = ln 2)
- **Model:** `qwen3:4b-instruct-2507-q4_K_M` | **Latency:** 23766 ms (TTFT 818 ms) | **Quality Gate:** FAIL (wrong_term_prathipaththiya)

ඔබේ කෙලියාව සිංහලෙන් පිළිපදිම් කරන්නේ දී, මට ප්‍රතිපත්තියක් තැබුණු නිසා එය පූර්ණ ප්‍රතිපත්තියක් ලෙස සැලකිය යුතුය.

අවසන් අංගය:  
**$\int_0^1 \frac{2x}{1+x^2} \, dx$**  

මේහි **substitution (අනුකලනය ආදේශය)** භාවිතා කරන්නේ පහත දී දක්වන පරිපථයට:

---

### 🔎 Step 1: Substitution යොදා ගැස්වෙන්න

මෙහි $ u = 1 + x^2 $  
එබැවින්,  
$ \frac{du}{dx} = 2x $ → $ du = 2x\, dx $

අංගය $\frac{2x}{1+x^2}\, dx$ සුලු කළ හැකිය.

---

### 🔍 Step 2: පරිවර්තනය (Substitution) යොදා ගැස්වෙන්න

$$
\int_0^1 \frac{2x}{1+x^2} \, dx = \int_{x=0}^{x=1} \frac{1}{u} \, du
$$

අපි $ x = 0 $ වේලාවට $ u = 1 + 0^2 = 1 $  
$ x = 1 $ වේලාවට $ u = 1 + 1^2 = 2 $

එබැවින්:

$$
= \int_{u=1}^{u=2} \frac{1}{u} \, du
$$

---

### 🔍 Step 3: අනුකලනය (Integration)

$$
\int_1^2 \frac{1}{u}\, du = [\ln|u|]_1^2 = \ln(2) - \ln(1)
$$

$\ln(1) = 0$,  
එබැවින්:

$$
= \ln(2)
$$

---

✅ **අවසන් විඥාව:**  
$$
\boxed{\ln(2)}
$$

---

📌 **පූර්ණ ප්‍රතිපත්තිය (Sri Lankan A/L Combined Mathematics):**  
මෙහි අනුකලනය ආදේශය (substitution method) යොදා, $ u = 1 + x^2 $ ලෙස පරිවර්තනය කර සිටිය. එය ප්‍රතිපත්තිය වැඩි කරන අතර, අවසන් ප්‍රතිපත්තිය $\ln(2)$ වේ.

> ✅ මෙම ප්‍රතිපත්තිය දී පූර්ණ සාධකය ලබා ගැනීමට යුතුය.  
> එහි අංගය ශූන්‍ය නොව, ත්වරණය අසාමාන්‍ය නොව, ප්‍රතිපත්තිය දෙස පිළියෙල් කරනු ලැබේ.

---

👉 **අවසන් ප්‍රතිපත්තිය:**  
$$
\boxed{\ln(2)}
$$

---

### Baseline (Qwen3 4B Direct) — Pure Sinhala Mechanics (Uniform Circular Motion Acceleration)
- **Model:** `qwen3:4b-instruct-2507-q4_K_M` | **Latency:** 42976 ms (TTFT 788 ms) | **Quality Gate:** FAIL (invalid_unicode_replacement, wrong_term_prathipaththiya)

ඔවුන්ට ප්‍රසිද්ධ දෙයක් මෙහි පැවැත්විය යුතුය:  

**ඒකාකාර වෘත්ත චලිතයේදී (Uniform Circular Motion)**, වේගයේ **විශාලත්වය** (speed) නියත විය යුතුය. එය අනුපාතිකව පැවැත්විය හැකිය.

මෙහි ත්වරණය (acceleration) ඇති විය හැකිය – එය **ගුරුත්වාකර්ෂණ ත්වරණය** (centripetal acceleration) ලෙස �ජීය කළ හැකිය.  

### ප්‍රතිපත්තිය:
- වේගයේ විශාලත්වය $|v|$ = නියත (constant)
- වෘත්තයේ දුර $r$ (radius) තුළ ගමන් කරන වස්තුව සෑදීමට යෙදෙන ප්‍රතිපත්තිය මෙහි පැවැත්වේ.

### ත්වරණය:
$$
a_c = \frac{v^2}{r}
$$

මෙහි:  
- $v$ → වේගයේ විශාලත්වය (m/s)  
- $r$ → වෘත්තයේ දුර (m)

එනම්, වේගයේ විශාලත්වය **නියත** වූ අතර, වෘත්තයේ පොදු දුර $r$ තුළ ඇති නම් ත්වරණය ඉහළට යෙදීමට අවශ්‍ය වේ.

### ප්‍රකාශය:
> මෙම ප්‍රතිපත්තියේ, වේගයේ විශාලත්වය නියත විය යුතු අතර, වෘත්තයේ දුර $r$ තුළ ගමන් කරන වස්තුවට ලක් වෙයි. එහි පැවැත්වීම මගින් ත්වරණය ඇති වේ.

### ප්‍රතිපත්තිය පිළිබඳ සූදානම:
- වේගයේ විශාලත්වය නියත විය යුතු අතර,  
- වෘත්තයේ දුර $r$ තුළ ගමන් කරන වස්තුවට ලක් වෙයි.  
- එහි පැවැත්වීම මගින් ත්වරණය ඇති වේ.

එබැවින්,  

✅ **ඔවුන් දෙය නියත විය හැකිය** – වේගයේ විශාලත්වය නියත විය යුතු අතර,  
✅ **ත්වරණය ඇති වේ**, එය ගුරුත්වාකර්ෂණ ත්වරණය (centripetal acceleration) ලෙස සැලකිය හැකිය.

> ප්‍රවේගය ශූන්‍ය වීමට යෙදෙන අවස්ථාව මෙහි නොවේ. එය වේගයේ විශාලත්වය නියත විය යුතු අතර, සැලකිය යුතු ප්‍රතිපත්තිය ත්වරණය ඇති කරන ආකාරයට පමණක් වෙය

---

### Approach A (Gemma3 4B Direct + SymPy) — Exact Section 1 Student Failure Prompt (Velocity-Time Negative Area + v=0 Acceleration)
- **Model:** `gemma3:4b` | **Latency:** 35771 ms (TTFT 16538 ms) | **Quality Gate:** PASS

නැහැ — යම් මොහොතක ප්‍රවේගය ශූන්‍ය වූ පමණින් ත්වරණයත් ශූන්‍ය විය යුතු නැහැ. උදාහරණය: සිරස්ව ඉහළට විසි කළ බෝලය උපරිම උසට ගිය මොහොතේ v = 0 වුවත්, ගුරුත්වාකර්ෂණය නිසා එහි ත්වරණය තවමත් a = -g වේ.

අපි මේ ගැන හොඳට කතා කරමු. ප්‍රවේග-කාල ප්‍රස්තාරයේ (velocity-time graph) කාල අක්ෂයට පහළින් ඇති වර්ගඵලය (area) ඍණ වන්නේ ඇයි කියලා අපි දැන් බලමු.

ප්‍රශ්නයෙන් ඇතුළත් කරුණු අනුව, ප්‍රවේග-කාල ප්‍රස්තාරයේ කාල අක්ෂයට පහළින් ඇති වර්ගඵලය දුරකථනයේ (displacement) අ)^{-}-ය ලෙස සන්නිවේදනය කරයි. මෙය නිවැරදියි.

ඒ කියන්නේ, කාල අක්ෂයට පහළින් ඇති වර්ගඵලය ඍණ නම්, එම විස්ථාපනය (displacement) බටහිර දිශාවේදීම (negative direction) සිද්ධ වී තිබේ. එනම්, වස්තුව එහි ආරම්භිත ස්ථානයෙන් පසුව පැමිණෙන බවට එය සාධකයක් වේ.

 දැන් අපි ටිකක් සංකීර්ණ උදාහරණය බලමු. යම් කారు එක ප්‍රවේගය වැඩි කරමින් ඉදිරියට යන විට, ක්‍රමයෙන් අඩු වෙනවා කියලා සිතුවොත්, ප්‍රවේග-කාල ප්‍රස්තාරයේ කාල අක්ෂයට පහළින් ඇති වර්ගඵලය ඍණ වන අතර, එම විස්ථාපනය බටහිර දිශාවේදීම සිදු වේ.

අවසාන වශයෙන් කිවුවാല്‍, ප්‍රවේගය ශූන්‍ය වන මොහොතේ ත්වරණය (acceleration) සහ ප්‍රවේගය (velocity) එකිනෙකා සමඟ සම්බන්ධ වන්නේ නැහැ. ප්‍රවේගය ශූන්‍ය වුවත්, ත්වරණය තවමත් ක්‍රියාත්මක විය හැකිය. උදාහරණයකට, සිරස්ව ඉහළට විසි කළ බෝලයක් එහි උපරිම උසින් පහත හෙමින් පැමිණෙන විට එහි ප්‍රවේගය ශූන්‍ය වේ, නමුත් ගුරුත්වාකර්ෂණ බලයෙන් එය පහත පෘථිවිය අභ්‍රාපණය වන අතර ත්වරණය තවමත් බටහිර දිශාවේදීම සිදු වේ.

ඔබේ ප්‍රශ්නවලට පිළියම් දීමට මම මෙහෙම කටයුතු කරනවා:
1.  ප්‍රශ්නයෙන් ඇති කරුණු නිවැරදිව වෙන් කරන්න.
2.  ඒ සඳහා අවශ්‍ය සංකල්පයන් (concepts) හා සමීකරණ (equations) භාවිතා කරන්න.
3.  ප්‍රකාශනයේ (expression) නිවැරදිභාවය සහතික කරන්න.

දැන්, ඔබට උදාහරණය පිළිබඳව වැඩිදුර අදහස් තිබේද?

---

### Approach A (Gemma3 4B Direct + SymPy) — Singlish Calculus Problem with Definite Integral (∫₀¹ 2x/(1+x²) dx = ln 2)
- **Model:** `gemma3:4b` | **Latency:** 9376 ms (TTFT 824 ms) | **Quality Gate:** FAIL (unrelated_script_devanagari)

ඔබේ අදාලතාවය හොඳයි! මෙන්න, මෙම සංඛ්‍යಾತंत्रය විසඳා ගැනීමට උපයෝගිතා අනුකලනය භාවිතා කරමු:

$$ \int_0^1 \frac{2x}{1+x^2} \,dx $$

ප්‍රථමයෙන්, අපි u = 1 + x² ලෙස සූත්‍රගත කරන්නෙමු. එවිට du = 2x dx වේ.

අවමීයාණයන් (limits) වෙනස් කිරීමෙන්, අපට ලැබේ:

$$ \int_{1+(0)^2}^{1+(1)^2} \frac{1}{u} \,du = \int_{1}^2 \frac{1}{u} \,du $$

 දැන්, අපි මෙම අනුකලනය විසඳන්නෙමු:

$$ \int_{1}^2 \frac{1}{u} \,du = [\ln|u|]_1^2 $$

අවමීයාණයේ සීමා යටතේ, අපගේ ප්‍රතිඵලය ලබා දෙන්නේ:

$$ \ln|2| - \ln|1| $$

$\ln(1) = 0$ නිසා, අපට ලැබේ:

$$ \ln(2) - 0 = \ln(2) $$

ඒ අනුව, ප්‍රවේගය ශූන්‍ය වන මොහොතේ ත්වරණයත් ශූන්‍ය විය යුතු නැහැ.

ප්‍රතිඵලය වන්නේ $\ln(2)$ වේ.

ඔබගේ විසඳුම් නිවැරදියි!

---

### Approach A (Gemma3 4B Direct + SymPy) — Pure Sinhala Mechanics (Uniform Circular Motion Acceleration)
- **Model:** `gemma3:4b` | **Latency:** 15135 ms (TTFT 851 ms) | **Quality Gate:** FAIL (unrelated_script_chinese_cjk, unrelated_script_japanese_kana)

ඔව්, හොඳම අදහස! ඒකාකාර වෘත්ත චලිතයේදී (uniform circular motion) වේගයේ විශාලත්වය (magnitude) නියතව තිබුණත් ත්වරණය (acceleration) වෙනස් වන බව ඔබට දැනේ. මෙය පැහැදිලි කිරීම සඳහා අපි ටිකක් ගැඹුරින් බලමු.

$$a = \frac{v^2}{r}$$

මෙන්න මේ ආකාරයෙන් ත්වරණය (acceleration) හඳුන්වනවා. මෙහි $v$ යනු වේගය (speed), $r$ යනු වෘත්තාංකය (radius)යි. දැන්, වේගයේ විශාලත්වය නියතව තිබුණත්, වෘත්තාංකයේ (radius) අදහස තිබෙන නිසා ත්වරණය සෑම විටම වෙනස් වෙන්නේ වන්නේ ඒ නිපදුවෙනවා.

අපි මෙය තේරුම් ගැනීමට උදාහරණයකට බලමු. කට්ටෝලය (catapult) යමක් වෘත්තීය චලනයෙන් lanzamiento කරන විට එහි වේගය නියතව පවතී. නමුත් කට්ටෝලය lanzamiento කරමින් සිටින අතරේදීම එහි ත්වරණය වෙනස් වන බව ඔබට දැක්වේවි. එය වෘත්තීය චලනයේ ප්‍රතිඵලයක් ලෙසින් සිදු වේ.

ඒකාකාර වෘත්ත චලිතයේදී, වේගයේ විශාලත්වය නියතව තිබුණත්, එම වස්තුවට ගුරුත්වාකර්ෂණ බලය (gravitational force) ක්‍රියාත්මක වන්නේ නම්, එහි ත්වරණය සෑම විටම දෙසැරියි (centripetal). මෙම ත්වරණය වෘත්තීය චලනය පවත්වා ගැනීමට අවශ්‍ය වන අතර, එය වේගයේ විශාලත්වය මත රඳා පවතී.

ප්‍රවේගය ශූන්‍ය වන විට (when velocity is zero), ත්වරණයත් ශූන්‍ය වේ. නමුත් ප්‍රවේගය ශූන්‍ය වීමෙන් අදහනන්නේ වස්තුව තබයකින් නොසිරීම බව පමණයි. ගුරුත්වාකර්ෂණ බලය ක්‍රියාත්මක වන්නේ නම්, එම වස්තුවට දෙසැරියක ත්වරණය තිබේ.

ඒ නිසා, ප්‍රවේගය ශූන්‍ය වන මොහොතේද ත්වරණය වෙනස් විය හැකි බව ඔබට දැන් පැහැදිලිව පෙනී සිටි ඇතිと思います. ඔබට මේ සම්බන්ධයෙන් යම්වත් ගැටලු නැතිනම් මම ඔබට උදාහරණ සහිතව වැඩිදුරටත් විවරණය කරන්න පුළුවන්.

---

### Approach B (Qwen3 EN -> Gemma3 Protected SI) — Exact Section 1 Student Failure Prompt (Velocity-Time Negative Area + v=0 Acceleration)
- **Model:** `qwen3:4b-instruct-2507-q4_K_M -> gemma3:4b` | **Latency:** 70710 ms (TTFT 46683 ms) | **Quality Gate:** PASS

Here’s a translation of the text into natural Sri Lankan Sinhala Unicode, preserving all placeholders verbatim:

අවලංගී නෙවේ – ක්ෂණික ප්‍රවේගය ශූන්‍ය වන විට, එය අධරතාව ඍණාත්මක බවට පත් නොවන බව පැහැදිලි කරන්න.

**උදාහරණය:**
ඔබ යමක් හ threw කරන විට සිරෝවට උඩින්, එහි චලන කේන්ද්‍රයේදී:
- එහි ප්‍රවේගය නිොවුන් ලෙස වේ (එය තවදුරටත් උඩින් යනවා සඳහා කෙටි කාලයක් ගත කරයි).
- නමුත් බුරුල් බලය පහත දෙස බලන්නේ ඒ මතුවීම නිසා, එහි අධරතාව $ g = 9.8 \, \text{m/s}^2 $ පහතම ආකාරයෙන් පවතී.

ඒ අනුව, ප්‍රවේගය ශූන්‍ය වන විටත් අධරතාව ශූන්‍ය නොවන බවට පත්වේ. මෙය බොහෝ විට වැරදි සංකල්පයක් වන්නේ ය.

---

### 📌 ප්‍රවේග-කාල ප්‍රස්තාරය සහ විස්ථාපනය

ඔබ ප්‍රවේග-කාල ප්‍රස්තාරයේ යට ඇති ප්‍රදේශය ඍණාත්මක වීමට හැකිද කියා ඇසුවේ නම්, එය අධරතාව ඍණාත්මක ද යනුවෙනි – ඒ ආකාරයෙන් ක්‍රියාත්මක වේද?

✅ ඔව් - ප්‍රවේග-කාල ප්‍රස්තාරයේ යට ඇති ප්‍රදේශය, විස්ථාපනයක් ලබා දෙයි, දුරකථන සංඛ්‍යාංකය නොවීය.

🔹 ප්‍රවේගය ගුණාත්මකව තිබේ නම් → වัตය ඉදිරියට චලනය වන අතර → ප්‍රදේශය කාල පෘෂ්ඨයේ ඉහළින් ඇති වන්නේ → අධරතාව ගුණාත්මකව ලැබේ.
🔹 ප්‍රවේගය ගුණාත්මකව අඩු වී නම් → වัตය පසු කරමින් යන අතර → ප්‍රදේශය කාල පෘෂ්ඨයේ පහතින් ඇති වන්නේ → ඍණාත්මක විස්ථාපනය ලැබේ.

📌 එබැවින්:
- ප්‍රදේශය (සමඟ සංකල්ප) = **විස්ථාපනය**
- සමූහ දුරකථන සංඛ්‍යාංකය = ප්‍රදේශයේ සම්භාව්‍ය අගයන්ගේ එකතුව (අගයන්ගේ විශාලත්වය පමණක්).

👉 මෙයින් අදහන්නයේ ප්‍රතිඵලය:
> ප්‍රවේග-කාල ප්‍රස්තාරයේ යට ඇති ඍණාත්මක ප්‍රදේශයක් “ඍණාත්මක දුරකථන සංඛ්‍යාංකය” නොවන බව පැහැදිලි කරන්න.
> එය වัตය ආරම්භ වූ ස්ථානයේ සිට විරුද්ධ දිශාවෙන් චලනය වන බවත්, එහි ප්‍රතිඵලව එහි **සම්මුදිත තැනීමේ වෙනස්වීම** ඍණාත්මක වේවා.

---

### 📚 ජීවිතයෙහිදී සිදුවිය හැකි උදාහරණය (සිංහල භාෂාවෙන්)

ඔබට මෙය පවසන්න:

> “ප්‍රවේගය අඩු වන අවස්ථාවක් තුළ, සාමාන්‍ය පාලනය හෝ ප්‍රතිපාදනය සැලකීමට යෙදිය යුතු ක්‍රමයක් දෙන්න.”

👉 **උදාහරණය:**
ඔබ ජීවිතයේදී පැවිදි සිටිය හැකි අවස්ථාවක්:

**1. සාමාන්‍ය පාලනය (ප්‍රවේගය අඩු වීම)**
- ඔබ මිනිත්තුවකට කෙටි කාලයක දී පහළින් යාමේදී, ඔබට පොඩි පාලනයක් දෙස ගෙන යාමට හැකියාවක් ලැබේවා.
- එය ප්‍රතිපාදනයට ලක් විය හැකි අවස්ථාවක් වන්නේ නම්, ඔබට එම පාලනයක් දෙස ගෙන යාමට හැකියාවක් ලැබේවා.
- එහි ප්‍රවේගය (velocity) අඩු වේ, එය ප්‍රතිපාදනයට ලක් විය හැකි අවස්ථාවක් වන්නේ නම්, ඔබට එම පාලනයක් දෙස ගෙන යාමට හැකියාවක් ලැබේවා.
- එහි ප්‍රවේගය (velocity) අඩු වේ, එය ප්‍රතිපාදනයට ලක් විය හැකි අවස්ථාවක් වන්නේ නම්, ඔබට එම පාලනයක් දෙස ගෙන යාමට හැකියාවක් ලැබේවා.

👉 මෙහි ප්‍රවේගය (velocity) අඩු වන අතර, එය ප්‍රතිපාදනයට ලක් විය හැකි අවස්ථාව ⟦UNIT_1⟧ වේ.

---

### Approach B (Qwen3 EN -> Gemma3 Protected SI) — Singlish Calculus Problem with Definite Integral (∫₀¹ 2x/(1+x²) dx = ln 2)
- **Model:** `qwen3:4b-instruct-2507-q4_K_M -> gemma3:4b` | **Latency:** 39148 ms (TTFT 22653 ms) | **Quality Gate:** FAIL (unrelated_script_japanese_kana)

ප්‍රකාශය වැරදියි: “අනුකලනය විසඳා තිබේ.”
මෙය ගණිතමය ව්‍යකරණය හෝ විමසුමක් නොවේ - එය ගැඹුරු ලෙස නිවැරදිව නැත සහ පැහැදිලිව නැත. පරිශීකයා වෙනස්කම් කිරීමෙන් අනුකලනය භාවිතයෙන් සංඛ්‍යාත්මක ප්‍රශ්නය විසඳීමට ඉල්ලා සිටුවෝいますが, ආරම්භයේ ඇති වදන වලංගති ගණිතමය විමසුමක් නොවන බව පෙනේ.

අද අපි මෙය නිවැරදි කරමින් ක්‍රියාත්මකයින්ට යමු:

---

අනුකලනය විසඳන්න:
$$
\int_0^1 \frac{2x}{1 + x^2} \, dx
$$
මෙයට **විභේදනය** භාවිතා කරමින්.

---

### පළමු පියවර: ධන ලෙස සකසන්න $ u = 1 + x^2 $

එනම්:
- $ \frac{du}{dx} = 2x $
- ඒ අනුව, $ du = 2x \, dx $

අපි දැකිය හැක්කේ $ 2x \, dx $ ප්‍රකාශය නාමයෙහි නිපුණවූවක් බවයි අනුකලනයේ සංග්‍රහණය තුළ තිබෙනවා.

---

### දෙවන පියවර: අනුකලනය ලිපිලි කිරීම

මෙහි මුල් පිටුව:
$$
\int_0^1 \frac{2x}{1 + x^2} \, dx
$$

විභේදනය කිරීමෙන්:
- $ u = 1 + x^2 $
- $ du = 2x \, dx $

එයට $ x = 0 $ වන විට, $ u = 1 + 0^2 = 1 $
එයට $ x = 1 $ වන විට, $ u = 1 + 1^2 = 2 $

ඒ නිසා නව සීමා මාට්ටු $ u = 1 $ සිට $ u = 2 $ දක්වා වේ.

අදිට අනුකලනය $ u $ මත යෙදිය යුතුය:

$$
\int_{u=1}^{2} \frac{1}{u} \, du
$$

---

### තුන්වන පියවර: අනුකලනය කරන්න

$$
\int_1^2 \frac{1}{u} \, du = \left[ \ln|u| \right]_1^2 = \ln(2) - \ln(1) = \ln(2)
$$

(ප්‍රමාණයක් තිබෙන නිසා $ \ln(1) = 0 $)

---

### අවසාන පිළිතුර:
$$
\boxed{\ln(2)}
$$

✅ මෙය නිවැරදි අගයකි.
✅ සංකීර්ණ අනුකලනය (SymPy) මඟිනිසඳා ඇත: 0 සිට 1 දක්වා $ \frac{2x}{1+x^2} $ සඳහා අනුකලනය කිරීමේ ප්‍රතිඵලය $ \ln(2) $ වේ.

විභේදනයේ හෝ සීමා මාට්ටු තුළ කිසිදු අඩුපාඩුවක් නැත.

--- 

**අධ්‍ප්‍රයක්:** "මතා මෙක අනුකලනය විසඳා තිබේ" යන මුල් පදය වලංගති ගණිතමය විමසුමක් නොවීය - එය පරිශීක්‍ෂණයෙන් තීරණය කරගෙන නිවැරදි කරන ලද අතර, සම්පත් අනුව යවමින් සිදුකරන ලදී. ඔබට වෙනත් අදහසක් තිබුණ නම් කරුණාකර පැහැදිලි කරන්න.

---
