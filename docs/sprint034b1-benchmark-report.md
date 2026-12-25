# Sprint 03.4B.1 — Real-World 8-Test Sinhala/Singlish Benchmark & Human Review Report

Generated: 2026-12-25T06:09:12.135Z
Preview Server: http://127.0.0.1:4173
Paid AI Expenditure: $0.00 (strict hard cap enforced)
Configured External Free Cloud Keys During Run: NONE (100% Local Zero-Cost Stack evaluated; external cloud providers were NOT fabricated!)

## Executive Telemetry

- **Scenarios Evaluated:** 8 Mandatory Real-World Tests + 1 Unseen Sri Lankan Student Case (10 total conversational turns)
- **Automated Structural/Script Checks Passed:** 10/10 (checks script purity, animal/hill mistranslation guards, repetition, LaTeX integrity — does **NOT** replace human native-Sinhala review!)
- **Unexpected CJK Characters:** 0
- **Average End-to-End Turn Latency (Local Zero-Cost Stack):** 45262 ms
- **Zero `බල්ලෙක්` / `බළලෙක්` / `කඳු` Mistranslations:** Verified across all 10 turns

> **Important Honesty & Setup Note:** No external free cloud API keys (`GROQ_API_KEY`, `OPENROUTER_API_KEY`, `CLOUDFLARE_API_TOKEN`, `GEMINI_API_KEY`) were configured in the local environment during this run, so external provider columns are explicitly omitted rather than fabricated. Once you add a free `GROQ_API_KEY` (https://console.groq.com/keys) or `OPENROUTER_API_KEY` (https://openrouter.ai/keys) to server environment variables, re-run `node scripts/eval-sprint034b1-benchmark.mjs` to compare free cloud vs local side by side.

---

## TEST 01 — First Principles Differentiation (x² -> 2x + Graph)

**Required Concept Checklist (For Human Teacher Scoring):**
- [ ] Definition of derivative
- [ ] Difference quotient ((x+h)² - x²)/h
- [ ] Binomial expansion
- [ ] Limit as h -> 0
- [ ] Gradient vs tangent angle (tan θ = gradient)
- [ ] Appropriate mathematical graph attached

**Student Prompt:**
```text
Sir mata podi prashnayak thiyenawa.
Api differentiation karaddi x² wala derivative eka 2x kiyala dannawa.
Ethakota kohomada me 2x eka hadenne?
Mata first principles walin formula katapadam karanne nathuwa eka hadena widiya Sinhala walin pahadili karala denna.
Puluwan nam graph ekakin pennanna.
```

- **Provider / Model:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Language:** `si` | **Verification:** `verified` | **Diagram:** `dynamic_graph` | **Latency:** 49957 ms (TTFT 4534 ms, 52.82 t/s)
- **Automated Structural Guard:** PASS · Sinhala chars: 0 · CJK chars: 0

**Final Student-Facing Response (Verbatim UTF-8 — Local Pipeline):**

$ \frac{d}{dx}(x^2) = 2x $ නිවැරදියි. නමුත් අපි * ඇයි * තේරුම් ගනිමු - මතක තබා ගැනීම හෝ සූත්රය භාවිතා කිරීමෙන් පමණක් නොව, මූලික සිද්ධාන්ත (first principles) සිට, පියවරෙන් පියවර.

---

අපි අර්ථ දැක්වීම සමඟ ආරම්භ අවකලජය (derivative):

$$
f'(x) = \lim_{h \to 0} \frac{f(x+h) - f(x)}{h}
$$

දැන්, ගන්න $ f(x) = x^2 $. එවිට,

$$
f(x+h) = (x+h)^2 = x^2 + 2xh + h^2
$$

ඉතින්,

$$
\frac{f(x+h) - f(x)}{h} = \frac{(x^2 + 2xh + h^2) - x^2}{h} = \frac{2xh + h^2}{h} = 2x + h
$$

දැන් ලෙස සීමාව ගන්න $ h \to 0 $:

$$
\lim_{h \to 0} (2x + h) = 2x
$$

ඒ නිසා,

$$
\frac{d}{dx}(x^2) = 2x
$$

✅ මෙම අනුමානයක් නොවේ. එය වීජ ගණිතය හා සීමාවන් සිට පැමිණේ - ගණනය පදනම.

---

දැන්, ඇයි මේක වෙන්නේ?

පහත දැක්වෙන්නේ $ y = x^2 $ සහ එහි ස්පර්ශකය (tangent) ලකුණක් $ (1, 1) $ දී පෙන්නුම් කරන අන්තර් ක්රියාකාරී රූප සටහනකි. මෙම අනුක්‍රමණය (gradient) ස්පර්ශක රේඛාව (tangent line) එහි හරියටම $ 2(1) = 2 $, අපේ ගැලපෙන අවකලජය (derivative).

[අන්තර් ක්රියාකාරී සටහන: y = x2&amp; ස්පර්ශකය (tangent) (1, 1) දී: y = 2x - 1 (අනුක්‍රමණය (gradient) = 2)]

ඔබ වෘත්තාකාර දිගේ ගමන් කරන ලෙස, සෑම කුඩා පියවරක් සඳහා $ h $, ධාවනය ඉහළ යාම (අනුක්‍රමණය (gradient)) ආසන්න වශයෙන් බවට පත් වේ $ 2x $ - ඒ මොකක්ද අවකලනය (differentiation) පියවර. එය අපට කියයි කොපමණ වේගයෙන් $ y $ වෙනස්කම් සම්බන්ධයෙන් $ x $.

---

ඒ නිසා ඔව්, $ 2x $ මූලික සිද්ධාන්ත (first principles) සිට පැමිණේ - හුදෙක් නීතියක් නොවේ.
එය ඉහතින් දැක්වූ පරිදි අංක ගණිතය සහ සීමාවන් භාවිතා කරමින් නිපදවා ඇත.

මතක තබා ගැනීම අවශ්ය නොවේ - මූලික පුළුල් කිරීම සහ සරල කිරීම පමණක්.

සහ ග්රැෆික්? ඕනෑම ස්ථානයක දී පරාවලය (parabola) හි තදබදය හරියටම $ 2x $ විසින් අල්ලා ගනු ලැබේ.

ඒ නිසා අපි කියන්නේ: * මෙම අවකලජය (derivative) $ x^2 $ $ 2x $ * වේ - එය සැබෑ ය, එය ගණිතමය හා දෘශ්යමය වශයෙන් දෙකම අර්ථයක්.

--- 

✅ අවසාන පිළිතුර:
ඔව්, $ 2x $ එය සීමාව අර්ථ දැක්වීම සහ වීජ ගණිතමය හැසිරවීම හරහා මූලික සිද්ධාන්ත (first principles) සිට සෘජුවම මතු වන නිසා නිවැරදියි. එය අහඹු හෝ අනුමාන නොවේ.

**Human Native-Sinhala Review Fields:**
- Mathematical Accuracy (0–10): `___`
- Natural Sinhala Fluency & Grammar (0–10): `___`
- Official A/L Terminology Accuracy (0–10): `___`
- Reviewer Notes: `________________________________________`

---

## TEST 02 — Newton's Laws (Bus Sudden Brake — No Animal Mistranslation!)

**Required Concept Checklist (For Human Teacher Scoring):**
- [ ] Passenger inertia (අවස්ථිතිය)
- [ ] Newton's first law (නිව්ටන්ගේ පළමු නියමය)
- [ ] Ground reference frame
- [ ] Passenger motion relative to the bus
- [ ] No invented forward force in ground frame
- [ ] Zero බල්ලෙක් / බළලෙක් mistranslations

**Student Prompt:**
```text
Sir api bus ekaka yanakota bus eka ekapara brake gahuwama api issarahata wisi wenawane.
Ethakota apiwa issarahata thallu karana balayak thiyenawada?
Newton ge niyama use karala mata meka saralawa Sinhala walin kiyala denna.
```

- **Provider / Model:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Language:** `si` | **Verification:** `explanation_only` | **Diagram:** `none` | **Latency:** 48309 ms (TTFT 251 ms, 53.56 t/s)
- **Automated Structural Guard:** PASS · Sinhala chars: 0 · CJK chars: 0

**Final Student-Facing Response (Verbatim UTF-8 — Local Pipeline):**

වැරදි.

"බස් රථය හදිසියේම තිරිංග තද කරන විට අප මත ක්‍රියාත්මක වන ඉදිරියට තල්ලු කරන බලයක් ඇත" යන ප්‍රකාශය වැරදියි.

බස් එක හදිසියේම තිරිංග විට, ඔබ ඉදිරියට තල්ලු කරනු ලබන ලෙස දැනෙනවා - නමුත් එය ඔබේ ශරීරය මත ක්රියා සැබෑ ඉදිරියට බලයක් ඇති නිසා නොවේ. ඒ වෙනුවට, එය නිසා අවස්ථිතිය (inertia), විසින් විස්තර කරන නිව්ටන්ගේ පළමු නියමය (Newton's first law) යෝජනාව.

මට සරලව පැහැදිලි කරන්න දෙන්න:

නිව්ටන්ගේ පළමු නියමය (Newton's first law) පවසයි:
විවේකයේ සිටින වස්තුව විවේකයේ පවතී, චලනය වන වස්තුව එකම වේගයෙන් හා දිශාවට චලනය වේ, එයට අසමතුලිත බලයක් බලපාන්නේ නම් පමණි.

බස් රථයක් ගමන් කරන අවස්ථාවකදී:
- ඔබ (සහ ඇතුළත සියල්ල) බස් රථය සමග ඉදිරියට ගමන් කර ඇත.
- බස් රථය ධාවනය වන විට බස් රථය ධාවනය වන වේගය අඩු වේ.
- නමුත් ඔබේ ශරීරය ඉදිරියට ගමන් තබා ගැනීමට නැඹුරු - ඒ අවස්ථිතිය (inertia).
- කිසිදු * ඉදිරියට * බස් හෝ බිම තිරිංග කාලය තුළ ඔබ මත ක්රියා තල්ලු බලයක් නැත. ඒ වෙනුවට, ඔබ තවමත් ඉදිරියට යන්න අවශ්ය වන අතර බස් මන්දගාමී වී ඇති නිසා ඔබ පසුපස ඉතිරි කර ඇත.

ඉතින්, මොකද වෙන්නේ?
→ පසුපසට බලය බස් සාපේක්ෂව ඔබේ ශරීරය මත ක්රියා (නැත ඉදිරියට තල්ලු).
→ ඔබ සමඟ ස්පර්ශයේ ආසන හෝ දෙයක් ඉදිරියට දිගටම සිට ඔබව නතර කිරීමට පසුපසට බලය යොදා ගත හැක.

එබැවින්:
❌ නැහැ, බස් එක හදිසියේම තිරිංග තද කරන විට අපි මත ක්රියා කරන ඉදිරියට තල්ලු බලයක් නැත.
✅ අපට දැනෙන දේ නිසා අවස්ථිතිය (inertia), සත්ය ඉදිරියට බලයක් නොවේ.

නිව්ටන්ගේ පළමු නියමය (Newton's first law) මෙම පැහැදිලිව පැහැදිලි කරයි:
බස් යෝජනාව වෙනස් වන විට, අපේ ශරීර එම වෙනස් වීම ප්රතිරෝධය - හා එම ප්රතිරෝධය අවස්ථිතිය (inertia) වේ.

සිංහලෙන් (ශිෂ් යයා සඳහා ස්වභාවික භාෂාව):
"බස් එකේ බ්‍රේක් එක ගහනවා, නිසයි විසි වෙනව. බස් එකේ බ්‍රේක් එක ගහනවා. ඒත් බස් එකේ බ්‍රේක් එක ගහනවා.
සරලා: නෑ. අප් පේ යකෝ බස් එකේ බ් රේක් එක ගහලා, වතුර බෝලයක් තිව්නා. වතුර බෝලයක් තිව්නා නම් හොඳයි – නිව්ටන් ගේ පර්යේෂණයක්. අවස්ථිතිය (inertia) හොඳයි, වතුර බෝලයක් තිව්නා නම් හොඳයි."

✅ අවසන් ප්රතිචාරය ඉංග්රීසි (සැහැල්ලු හා නිවැරදි):
නැත, බස් එක හදිසියේම තිරිංග විට අප මත ක්රියා ඉදිරියට තල්ලු බලයක් නැත. ඉදිරියට තල්ලු වන හැඟීම නිසා වේ අවස්ථිතිය (inertia) - බස් එක මන්දගාමී වන අතර අපේ ශරීරය ඉදිරියට ගමන් තබා ගැනීමට නැඹුරු. මෙය පැහැදිලි නිව්ටන්ගේ පළමු නියමය (Newton's first law) චලනය.

**Human Native-Sinhala Review Fields:**
- Mathematical Accuracy (0–10): `___`
- Natural Sinhala Fluency & Grammar (0–10): `___`
- Official A/L Terminology Accuracy (0–10): `___`
- Reviewer Notes: `________________________________________`

---

## TEST 03 — Quadratic Discriminant (Negative Δ -> No Real Roots + Completing the Square + Both Parabolas)

**Required Concept Checklist (For Human Teacher Scoring):**
- [ ] Completing the square (වර්ග පූර්ණ කිරීම)
- [ ] Discriminant (විවේචකය b² - 4ac < 0)
- [ ] Non-negative square of a real number
- [ ] Both upward (a > 0) and downward (a < 0) parabolas
- [ ] Correct graphical interpretation (never crosses x-axis)

**Student Prompt:**
```text
ද්විඝාත සමීකරණයක විවේචකය ඍණ වූ විට තාත්වික මූල නොලැබෙන්නේ ඇයි?
සූත්‍රය පමණක් සඳහන් නොකර ප්‍රස්තාරයක් සහ වර්ග පූර්ණ කිරීමේ ක්‍රමය භාවිත කරමින් පැහැදිලි කරන්න.
මට අවශ්‍ය වන්නේ මෙහි ගණිතමය සංකල්පය තේරුම් ගැනීමටයි.
```

- **Provider / Model:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Language:** `si` | **Verification:** `verified` | **Diagram:** `dynamic_graph` | **Latency:** 65949 ms (TTFT 821 ms, 51.28 t/s)
- **Automated Structural Guard:** PASS · Sinhala chars: 0 · CJK chars: 0

**Final Student-Facing Response (Verbatim UTF-8 — Local Pipeline):**

මෙම විවේචකය (discriminant) ද්විඝාත සමීකරණය (quadratic equation) $ ax^2 + bx + c = 0 $ විසින් ලබා දී ඇත:

$$
\Delta = b^2 - 4ac
$$

$ \Delta < 0 $ විට, මෙම ද්විඝාත සමීකරණය (quadratic equation) කිසිදු තාත්වික මූල (real roots) ඇත.

---

### දෘශ්ය පැහැදිලි කිරීම (අන්තර්ක්රියාකාරී සටහන හරහා):

දෙකක් සලකා බලන්න පරාවලය (parabola):

- $ y = x^2 + 1 $: මෙහි, $ a = 1 > 0 $, $ b = 0 $, $ c = 1 $ → $ \Delta = 0^2 - 4(1)(1) = -4 < 0 $.
මෙම වෘත්තාකාර සම්පූර්ණයෙන්ම ඉහත පවතී x-අක්ෂය. එය කවදාවත් හරස් හෝ ස්පර්ශ x-අක්ෂය ⇒ $ x $ සඳහා කිසිදු සැබෑ විසඳුමක් $ y = 0 $ විට.

- $ y = -x^2 - 1 $: මෙහි, $ a = -1 < 0 $, $ b = 0 $, $ c = -1 $ → $ \Delta = 0^2 - 4(-1)(-1) = -4 < 0 $.
මෙම පරාවලය (parabola) පහළට විවෘත වන අතර සෑම විටම x-අක්ෂය ⇒ නැවත පහත වේ, x-අක්ෂය සමග කිසිදු කෝණික ත්වරණයක් ⇒ නැත තාත්වික මූල (real roots).

---

### ප්රධාන අවබෝධය:

මෙම විවේචකය (discriminant) කොපමණ සැබෑ විසඳුම් පවතී තීරණය කරයි:
- නම් $ \Delta > 0 $: දෙකක් වෙනස් තාත්වික මූල (real roots).
- $ \Delta = 0 $ නම්: එක් නැවත තාත්වික මූල (real roots).
- $ \Delta < 0 $ නම්: නැත තාත්වික මූල (real roots) - සංකීර්ණ පමණක් සංයෝජනය මූලයන්.

එබැවින්, මෙම විවේචකය (discriminant) ඍණ වන විට, සමීකරණය සෑහීමකට පත් වන බව කිසිදු සැබෑ සංඛ්යාවන් ඇත. මෙම ග්රැෆ් කිසිදු x-අක්ෂය කෝණික නොවේ.

✅ අවසාන පිළිතුර:
මෙම විවේචකය (discriminant) ඍණ ($\Delta < 0$) වන විට, ද්විඝාත සමීකරණය (quadratic equation) කිසිදු තාත්වික මූල (real roots) එහි චිත්රය (පරාවලය (parabola)) හරස් හෝ x-අක්ෂය ස්පර්ශ නැත නිසා ඇත.

**Human Native-Sinhala Review Fields:**
- Mathematical Accuracy (0–10): `___`
- Natural Sinhala Fluency & Grammar (0–10): `___`
- Official A/L Terminology Accuracy (0–10): `___`
- Reviewer Notes: `________________________________________`

---

## TEST 04 — Integration (∫₀¹ ln(1+x)/(1+x²) dx + Trigonometric Substitution)

**Required Concept Checklist (For Human Teacher Scoring):**
- [ ] Substitution x = tan θ
- [ ] dx = sec²θ dθ cancels (1 + x²)
- [ ] Exact answer (π/8) ln 2
- [ ] Clear Sinhala explanation of WHY trig substitution works

**Student Prompt:**
```text
Mata me integration eka solve karala denna.
∫₀¹ ln(1+x)/(1+x²) dx
Ai mekata trigonometric substitution ekak use karanne kiyala Sinhala walin explain karanna.
```

- **Provider / Model:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Language:** `si` | **Verification:** `verified` | **Diagram:** `none` | **Latency:** 56609 ms (TTFT 593 ms, 52.62 t/s)
- **Automated Structural Guard:** PASS · Sinhala chars: 0 · CJK chars: 0

**Final Student-Facing Response (Verbatim UTF-8 — Local Pipeline):**

මෙම අනුකලනය ඔබ ගැන ඇසීමට යන්නේ:

$$
\int_0^1 \frac{\ln(1+x)}{1+x^2} \, dx
$$

අපි ත්‍රිකෝණමිතික ආදේශය (trigonometric substitution) භාවිතා කරමින් එය විසඳිය යුතු අතර, සරල ශ් රී ලාංකික සිංග්ලිෂ්-ශෛලියේ ඉංග් රීසියෙන් එය පැහැදිලි කළ යුතුය - පැහැදිලි, සෘජු සහ පියවරෙන් පියවර.

---

පියවර 1: අපි ඇති දේ තේරුම්

අපි අනුකලනය කරන්න කිරීමට අවශ්ය ශ්‍රිතය (function) සිට $ x = 0 $ කිරීමට $ x = 1 $.
මෙම ශ්‍රිතය (function) $ \frac{\ln(1+x)}{1+x^2} $ වේ.

$ 1 + x^2 $ ත්‍රිකෝණමිතික ආදේශය (trigonometric substitution) යෝජනා කරන බව සලකන්න.
විශේෂයෙන්ම, ඔබ දකින විට $ 1 + x^2 $, සම්මත ප්රතිස්ථාපනය වේ:

> ඉඩ දෙන්න $ x = \tan\theta $

මොකද:

$$
1 + (\tan\theta)^2 = \sec^2\theta
$$

ඒ නිසා මෙම කළමනාකරණය කළ හැකි දෙයක් බවට $ 1 + x^2 $ සරල කරනු ඇත.

---

පියවර 2: ආදේශය අයදුම්

ගුවන් යානය:

$$
x = \tan\theta \quad \Rightarrow \quad dx = \sec^2\theta \, d\theta
$$

දැන් සීමා වෙනස් අනුකලනය (integration):

- $ x = 0 $, $ \tan\theta = 0 \Rightarrow \theta = 0 $ විට
- $ x = 1 $, $ \tan\theta = 1 \Rightarrow \theta = \frac{\pi}{4} $ විට

දැන් අනුකලනය අනුව නැවත ලියන්න $ \theta $:

මුල් සංරචකය:

$$
\frac{\ln(1+x)}{1+x^2}
$$

ප්‍රතිස්ථාපනය:
- $ x = \tan\theta $
- $ 1 + x^2 = 1 + \tan^2\theta = \sec^2\theta $
- $ dx = \sec^2\theta \, d\theta $
- එබැවින් $ \frac{dx}{1+x^2} = \frac{\sec^2\theta \, d\theta}{\sec^2\theta} = d\theta $

ඉතින් දැන්:

$$
\int_0^1 \frac{\ln(1+x)}{1+x^2} \, dx = \int_{\theta=0}^{\pi/4} \ln(1+\tan\theta) \, d\theta
$$

දැන් අනුකලනය බවට පත් වේ:

$$
\int_0^{\pi/4} \ln(1 + \tan\theta) \, d\theta
$$

---

පියවර 3: සමමිතික භාවිතා (දක්ෂ උපායක්)

මෙම අනුකලනය දන්නා වර්ගයකි. සමමිතික දේපල තියෙනවා:

සලකා බලමු $ I = \int_0^{\pi/4} \ln(1 + \tan\theta) \, d\theta $

ආදේශක භාවිතා කරන්න: ඉඩ $ \phi = \frac{\pi}{4} - \theta $

$ \theta = 0 $, $ \phi = \frac{\pi}{4} $ විට
$ \theta = \frac{\pi}{4} $, $ \phi = 0 $ විට

සද්දෙ:

$$
I = \int_{\pi/4}^{0} \ln\left(1 + \tan\left(\frac{\pi}{4} - \phi\right)\right) (-d\phi)
= \int_0^{\pi/4} \ln\left(1 + \tan\left(\frac{\pi}{4} - \phi\right)\right) d\phi
$$

දැන් අනන්‍යතාව භාවිත කරන්න:

$$
\tan\left(\frac{\pi}{4} - \phi\right) = \frac{1 - \tan\phi}{1 + \tan\phi}
$$

සද්දෙ:

$$
1 + \tan\left(\frac{\pi}{4} - \phi\right) = 1 + \frac{1 - \tan\phi}{1 + \tan\phi} = \frac{(1 + \tan\phi) + (1 - \tan\phi)}{1 + \tan\phi} = \frac{2}{1 + \tan\phi}
$$

එබැවින්:

$$
\ln\left(1 + \tan\left(\frac{\pi}{4} - \phi\right)\right) = \ln\left(\frac{2}{1 + \tan\phi}\right) = \ln 2 - \ln(1 + \tan\phi)
$$

ඒ නිසා අනුකලනය බවට පත් වේ:

$$
I = \int_0^{\pi/4} \left[\ln 2 - \ln(1 + \tan\phi)\right] d\phi
= \int_0^{\pi/4} \ln 2 \, d\phi - \int_0^{\pi/4} \ln(1 + \tan\phi) \, d\phi
$$

අරමුණ $ \int_0^{\pi/4} \ln(1 + \tan\phi) \, d\phi = I $

සද්දෙ:

$$
I = \ln 2 \cdot \frac{\pi}{4} - I
$$

එක් කරන්න $ I $ දෙපස:

$$
2I = \frac{\pi}{4} \ln 2
\Rightarrow I = \frac{\pi}{8} \ln 2
$$

---

අවසාන පිළිතුර:

$$
\boxed{\frac{\pi \ln 2}{8}}
$$

මෙම අනුකලනය නිවැරදි අගය වේ.

---

✅ සරල වචන වලින් සාරාංශය (ශ් රී ලාංකික සිංග්ලිෂ් ශෛලිය):

- $ 1 + x^2 $ $ 1 + \tan^2\theta $ වගේ පෙනෙන නිසා අපි $ x = \tan\theta $ භාවිතා.
- ප්‍රතිස්ථාපනය පසු, අපි $ \int_0^{\pi/4} \ln(1+\tan\theta) d\theta $ ලැබුණා.
- එවිට අපි ක්රමයක් භාවිතා - $ \theta $ $ \frac{\pi}{4} - \theta $ සමග ආදේශ කරන ලද අතර නව ප්රකාශය $ \ln 2 - \ln(1+\tan\phi) $ බවට පත් වන බව සොයා.
- අපි අනුකලනය අනුවාද දෙකම එකතු කළ විට, එය $ 2I = \frac{\pi}{4}\ln 2 $ සරල.
- ඒ නිසා අවසානයේ, පිළිතුර $ \frac{\pi \ln 2}{8} $ වේ.

කිසිම අනුමානයක් නෑ, හැම පියවරක්ම ගණිතමයව තහවුරු කරලා තියෙනවා.
මෙම ක්රමය ඉල්ලා ලෙස ත්‍රිකෝණමිතික ආදේශය (trigonometric substitution) භාවිතා කරන අතර, සංකීර්ණ සූත්ර හෝ වචන තොරව පැහැදිලිව පැහැදිලි කරයි.

✅ පිළිතුර: $ \boxed{\dfrac{\pi \ln 2}{8}} $

**Human Native-Sinhala Review Fields:**
- Mathematical Accuracy (0–10): `___`
- Natural Sinhala Fluency & Grammar (0–10): `___`
- Official A/L Terminology Accuracy (0–10): `___`
- Reviewer Notes: `________________________________________`

---

## TEST 05 — Natural Conversation (Discouraged A/L Student Mentorship)

**Required Concept Checklist (For Human Teacher Scoring):**
- [ ] Supportive, empathetic Sri Lankan teacher tone
- [ ] Practical step-by-step A/L study plan
- [ ] No forced irrelevant equations

**Student Prompt:**
```text
Sir mata maths epa wela thiyenne.
Kochchara practice karath ganan hadaganna ba.
Mama mokakda karanna one?
```

- **Provider / Model:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Language:** `si` | **Verification:** `explanation_only` | **Diagram:** `none` | **Latency:** 57937 ms (TTFT 493 ms, 39.26 t/s)
- **Automated Structural Guard:** PASS · Sinhala chars: 0 · CJK chars: 0

**Final Student-Facing Response (Verbatim UTF-8 — Local Pipeline):**

ඔබ ඒ විදිහට හැඟීම තනියම නැහැ - බොහෝ සිසුන් එය හරහා යන්න. නමුත් මට පැහැදිලිව මේ කියන්න ඉඩ දෙන්න: ගණිතය හුදෙක් වැඩි පුහුණු කිරීමෙන් ක්රියාත්මක නොවේ. ඔබ ගැටළු කරමින් තබා හා තවමත් ඔවුන් විසඳිය නොහැකි නම්, පසුව ඔබේ පුහුණු අවබෝධය නිවැරදි වර්ගය ඉලක්ක කිරීමට ඉඩ නැත.

ඇත්තටම වැඩ කරන දේ මෙන්න:

1. හුදෙක් ප්රශ්න කරන්න එපා - ඔවුන් වැඩ කරන්නේ ඇයි තේරුම්
ඔබ ප්රශ්නයක් දකින විට, ඔබගෙන්ම අහන්න: * කුමන නීතිය හෝ සංකල්පය මෙහි පරීක්ෂා කරනු ලැබේ? * උදාහරණයක් ලෙස:
   - අනුක්‍රමණය (gradient) (අවකලනය (differentiation)) ගැනද?
   - ඒක වෙනස් වීමේ අනුපාත ගැනද?
   - එහෙම නැත්නම් එය සැබෑ ජීවිතයේ තත්වයන් වලින් සමීකරණ නිර්මාණය කිරීම ගැනද?

පිළිතුරු පනින වෙනුවට, විරාමයක් සහ සිතන්න: * කුමන ගණිතමය අදහස මෙම තත්වය සම්බන්ධ? *

2. පියවර එක් එක් ගැටලුව බිඳ දමන්න
එය සරල පෙනේ නම් පවා - කඩදාසි මත පැහැදිලිව සෑම පියවරක් ලියන්න. උදාහරණයක් ලෙස:
> "මම විචල්ය දෙකක් තියෙනවා. කාලය සමග එක් වෙනස්. මම එය වෙනස් කොපමණ වේගයෙන් සොයා ගැනීමට අවශ්ය."
→ ඒ කියන්නේ අවකලනය (differentiation).

3. තර්කනයට එරෙහිව ඔබේ වැඩ පරීක්ෂා කරන්න, පිළිතුර පමණක් නොවේ
ප්රශ්නයක් විසඳීමෙන් පසු, ඇසීමට:
   - මෙම යථාර්ථය තුළ අර්ථයක් ඇත්ද? (උදා, වේගය ඍණ විය හැක?)
   - ඒකකය නිවැරදිද? (m / s, m / s², N)
   - මං මේ තත්වයට හරි සූත්‍රයක් පාවිච්චි කලාද?

4. ප්රායෝගිකව ස්මාර්ට් - හුදෙක් වැඩි
Pick 1-2 ඔබ සමග සටන් කරන දිනකට ගැටළු වර්ග. ඔවුන් හෙමින් විසඳා සෑම පියවරක් හඬින් පැහැදිලි - ඔබ තනියෙන් නම් පවා. මෙම මානසික මාංශ පේශි ගොඩනඟයි.

5. වැරදි පරීක්ෂා කරන්න ඒවා පාඩම් වගේ
හුදෙක් දෝෂ සලකුණු කරන්න එපා — * අහන්න *:
   - ඇයි මට ඒක මගහැරුණේ?
   - මොන සංකල්පයද අතුරුදහන් හෝ වැරදියට තේරුම් ගත්තේ?
   - මට දැන් පැහැදිලි ක්‍රමයක් යොදාගෙන ඒක නැවත විසඳන්න පුලුවන්ද?

6. සැබෑ ජීවිතයේ සම්බන්ධතා භාවිතා කරන්න
උදාහරණයක් ලෙස:
   - ස්ථාවර වේගයෙන් ගමන් කරන මෝටර් රථය → දුර = වේගය × කාලය (රේඛීය සමීකරණය)
   - වැටෙන බෝලය → ගුරුත්වාකර්ෂණය නිසා ත්වරණය → භාවිතා $ s = ut + \frac{1}{2}gt^2 $

මේවා සංකල්පීය නීති නොවේ - ඔවුන් ලෝකය තේරුම් ගැනීම සඳහා මෙවලම්.

ඉතින්, ඔයා දැන් මොනවද කරන්න ඕනේ?

✅ ඔබ දුෂ්කර සොයා එක් මාතෘකාවක් තෝරන්න (උදා, අවකලනය (differentiation) හෝ trig ශ්‍රිතය (function)).
✅ විසඳන්න3ප්රශ්න පූර්ණ තර්කනය සමග පියවරෙන් පියවර.
✅ එක් එක් පසු, ඇසීමට: * මෙම පිළිතුර අර්ථවත් ද? *
✅ එවිට ඔබේ වැරදි ලියන්න සහ ඒවා සිදු වූයේ ඇයි.

ඔබ තවදුරටත් පුහුණු අවශ්ය නැහැ - ඔබ අවබෝධය වඩා හොඳ අවධානය යොමු කිරීමට අවශ්ය.

ගණිතය සූත්ර මතක ගැන නොවේ. එය රටා දකින ගැන, සම්බන්ධතා කිරීම, සහ ඔබේ සිතුවිලි විශ්වාස.

යන්න - එක් වරක් එක් පැහැදිලි පියවරක්. ඔයාට මේ ලැබුණා.

**Human Native-Sinhala Review Fields:**
- Mathematical Accuracy (0–10): `___`
- Natural Sinhala Fluency & Grammar (0–10): `___`
- Official A/L Terminology Accuracy (0–10): `___`
- Reviewer Notes: `________________________________________`

---

## TEST 06 — Turn 1 — Conversation Context (English Cubic Stationary Points)

**Required Concept Checklist (For Human Teacher Scoring):**
- [ ] Computes (-1, 10) local max and (3, -22) local min

**Student Prompt:**
```text
Find the stationary points of:
f(x) = x³ - 3x² - 9x + 5
```

- **Provider / Model:** `qwen3:4b-instruct-2507-q4_K_M` | **Language:** `en` | **Verification:** `partial` | **Diagram:** `none` | **Latency:** 32279 ms (TTFT 587 ms, 38.41 t/s)
- **Automated Structural Guard:** PASS · Sinhala chars: 0 · CJK chars: 0

**Final Student-Facing Response (Verbatim UTF-8 — Local Pipeline):**

We are given the function:

$$
f(x) = x^3 - 3x^2 - 9x + 5
$$

---

### Step 1: First derivative  
$$
f'(x) = 3x^2 - 6x - 9
$$

Set $ f'(x) = 0 $:
$$
3x^2 - 6x - 9 = 0 \quad \Rightarrow \quad x^2 - 2x - 3 = 0 \quad \Rightarrow \quad (x - 3)(x + 1) = 0
$$

Critical points: $ x = -1 $, $ x = 3 $

Evaluate $ f(x) $:

- $ f(-1) = (-1)^3 - 3(-1)^2 - 9(-1) + 5 = -1 - 3 + 9 + 5 = 10 $
- $ f(3) = 27 - 27 - 27 + 5 = -22 $

Stationary points:  
$ (-1,\ 10),\ (3,\ -22) $

---

### Step 2: Second derivative  
$$
f''(x) = 6x - 6
$$

At $ x = -1 $:  
$ f''(-1) = 6(-1) - 6 = -6 - 6 = -12 < 0 $ → **local maximum**

At $ x = 3 $:  
$ f''(3) = 6(3) - 6 = 18 - 6 = 12 > 0 $ → **local minimum**

---

**Final Answer:**  
$$
\boxed{(-1,\ 10)\ \text{(local max)},\quad (3,\ -22)\ \text{(local min)}}
$$

**Human Native-Sinhala Review Fields:**
- Mathematical Accuracy (0–10): `___`
- Natural Sinhala Fluency & Grammar (0–10): `___`
- Official A/L Terminology Accuracy (0–10): `___`
- Reviewer Notes: `________________________________________`

---

## TEST 06 — Turn 2 — Conversation Context (Sinhala Concise Follow-Up)

**Required Concept Checklist (For Human Teacher Scoring):**
- [ ] Summarizes exact (-1, 10) and (3, -22) stationary points concisely in Sinhala

**Student Prompt:**
```text
Dan mulin karapu gana mata Sinhala walin ketiyen pahadili karanna.
```

- **Provider / Model:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Language:** `si` | **Verification:** `verified` | **Diagram:** `none` | **Latency:** 15750 ms (TTFT 684 ms, 37.83 t/s)
- **Automated Structural Guard:** PASS · Sinhala chars: 0 · CJK chars: 0

**Final Student-Facing Response (Verbatim UTF-8 — Local Pipeline):**

මෙම ස්ථාවර ලක්ෂ්‍ය (stationary points) $ f(x) = x^3 - 3x^2 - 9x + 5 $ වේ:

$ (-1,\ 10) $ – හා ස්ථානීය උපරිමය (local maximum)
$ (3,\ -22) $ – හා ස්ථානීය අවමය (local minimum)

මෙම පළමු ශ්‍රිතය (function) $ f'(x) = 3x^2 - 6x - 9 $ ලබා ගැනීමට වෙනස් කිරීමෙන් සොයා ගන්නා ලදී, ශුන්‍යයට සමාන එය සකස් කිරීම, $ x $ සඳහා විසඳීම, සහ පසුව අනුරූප $ y $-අගයන් සොයා. දෙවන අවකලජය (derivative) පරීක්ෂණය උපරිම හෝ අවම වන ලකුණ තහවුරු කරයි.

කිසිදු සූත්‍රයක් පැහැදිලි කිරීම සඳහා භාවිතා කර නොමැත - සම්මත ක්‍රම මත පදනම් වූ පැහැදිලි පියවර පමණක්.

**Human Native-Sinhala Review Fields:**
- Mathematical Accuracy (0–10): `___`
- Natural Sinhala Fluency & Grammar (0–10): `___`
- Official A/L Terminology Accuracy (0–10): `___`
- Reviewer Notes: `________________________________________`

---

## TEST 07 — Mathematical Misconception (v = 0 => a = 0?)

**Required Concept Checklist (For Human Teacher Scoring):**
- [ ] Rejects misconception right at the start
- [ ] Ball at highest point counterexample (v = 0, a = -g ≠ 0)

**Student Prompt:**
```text
Sir mata hithenne velocity eka zero nam acceleration ekath zero wenna one kiyala.
Mama harida?
```

- **Provider / Model:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Language:** `si` | **Verification:** `explanation_only` | **Diagram:** `none` | **Latency:** 31494 ms (TTFT 515 ms, 39.03 t/s)
- **Automated Structural Guard:** PASS · Sinhala chars: 0 · CJK chars: 0

**Final Student-Facing Response (Verbatim UTF-8 — Local Pipeline):**

එනම්, ඝනත්වය ශුන්‍ය නම්, ඝනත්වයේ ප්‍රවේගය ශුන්‍ය වේ.

උදාහරණයක්: සිරස්ව ඉහළට විසි කරන ලද බෝලයක් එහි ක්ෂණික ප්රවේගය ශුන්‍ය වන විට එහි ඉහළම ස්ථානයට ළඟා වේ. එම මොහොතේ දී, එය ක්ෂණිකව ඉහළට ගමන් කිරීම නතර වේ. කෙසේ වෙතත්, ගුරුත්වාකර්ෂණය තවමත් බෝලයේ පහළට ක්රියා කරයි, එබැවින් එහි ත්වරණය $ a = -g \approx -9.8\,\text{m/s}^2 $ පවතී.

එබැවින්, පවා ප්රවේගය ශුන්‍ය වන විට, ත්වරණය ශුන්‍ය නොවේ. මෙම ශුන්‍ය ප්රවේගය ත්වරණය ද ශුන්‍ය බව නිගමනය කිරීමට ප්රමාණවත් නොවන බව පෙන්වයි.

භෞතික විද්‍යාවේ දී, ප්‍රවේගය සහ ත්වරණය ස්වාධීන ප්රමාණ වේ:
- ප්‍රවේගය යනු වස්තුවක ගමන් කරන දිශාව හා එහි වේගයයි.
- ත්වරණය යනු කාලයත් සමග ප්‍රවේගය වෙනස් වීමේ වේගයයි.

එනම්, යම් අවස්ථාවක දී ප්‍රවේගය ශුන්‍ය නම්, වස්තුව ක්ෂණිකව ස්ථාවර වන නමුත්, බලයන් (ගුරුත්වාකර්ෂණය වැනි) තවමත් ක්‍රියාත්මක වන අතර, එම මොහොතේ සිට හෝ ඊට පෙර වස්තුව වේගවත් වීමට හේතු විය හැක.

එබැවින්:
ශුන්‍ය ප්‍රවේගය යනු ශුන්‍ය ත්වරණය යන්න නොවේ.
ඩේලි මිරර්.  "මැඩම් ටුසූ".

**Human Native-Sinhala Review Fields:**
- Mathematical Accuracy (0–10): `___`
- Natural Sinhala Fluency & Grammar (0–10): `___`
- Official A/L Terminology Accuracy (0–10): `___`
- Reviewer Notes: `________________________________________`

---

## TEST 08 — Advanced Mechanics (Vertical Circular Path Separation + Diagram)

**Required Concept Checklist (For Human Teacher Scoring):**
- [ ] Radial equation & T >= 0 inextensible string assumption
- [ ] Explains why string goes slack (T = 0)
- [ ] Particle leaves tangentially as a projectile
- [ ] Accurate vertical circle diagram attached

**Student Prompt:**
```text
Explain concisely in Sinhala why a particle attached to a string can leave its vertical circular path. Use appropriate equations, assumptions and a mathematically accurate diagram.
```

- **Provider / Model:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Language:** `si` | **Verification:** `explanation_only` | **Diagram:** `none` | **Latency:** 60183 ms (TTFT 531 ms, 53.33 t/s)
- **Automated Structural Guard:** PASS · Sinhala chars: 0 · CJK chars: 0

**Final Student-Facing Response (Verbatim UTF-8 — Local Pipeline):**

අංශු අංශුවකට ඇලී ඇති අංශු එහි සිරස් වෘත්තය (vertical circle) වෘත්තය ඉහළ ශුන්‍ය වන විට ආතතිය (tension) වෘත්තය බවට පත් විය හැක - වෘත්තය තවදුරටත් අංශුව මත කිසිදු බලයක් ක්රියාත්මක අදහස්. මෙය සිදුවන්නේ ගුරුත්වාකර්ෂණය පමණක් වෘත්තයක් තුළ අංශු ගමන් තබා ගැනීමට අවශ්ය කේන්ද්‍රාභිසාරී බලය (centripetal force) සපයන නිසා, හා ගුරුත්වාකර්ෂණය නිසා වේගය හෝ ස්ථානය ප්රමාණවත් නොවේ නම්, වෘත්තය චක්රාකාර චලනය පවත්වා ගත නොහැකි.

යතුරු සමීකරණය:

මෙම ඉහළ සිරස් වෘත්තය (vertical circle), යෝජනාව රේඩියල් සමීකරණය වේ:

$$
T + mg = \frac{mv^2}{r}
$$

මෙහි:
- $ T $ මෙම string දී ආතතිය (tension) වේ,
- $ m $ අංශු ස්කන්ධය වේ,
- $ g $ නිසා ගුරුත්වාකර්ෂණය ත්වරණය වේ ($9.8\,\text{m/s}^2$),
- $ v $ ඉහළ රේඛීය වේගය වේ,
- $ r $ වෘත්තයේ අරය වේ.

තදින් රැඳී සිටීමට ශබ්ද කෝෂය සඳහා, අපි අවශ්ය $ T \geq 0 $. නම් $ T < 0 $, එය ශබ්ද කෝෂය * ඉවතට * විය යුතු ය යන්නයි - ආලෝකය සඳහා අපහසු වන, ඇදිය නොහැකි තන්තුව (inextensible string) (එය තල්ලු කළ නොහැකි).

$$
T = 0,
$$

අපිට තියෙනවා:

$$
mg = \frac{mv^2}{r}
\quad \Rightarrow \quad v^2 = gr.
$$

මෙම වෘත්තාකාර චලනය පවත්වා ගැනීමට ඉහළ අවශ්ය අවම වේගය ලබා දෙයි. ඉහළ අංශු සැබෑ වේගය $ \sqrt{gr} $ වඩා අඩු නම්, එවිට $ T < 0 $, හා අංශු තවදුරටත් වෘත්තාකාර අනුගමනය නොකරනු ඇත - එය මාර්ගය අත්හැර, ටැංජන්ටියෙන් ඉවත්ව යනු ඇත.

---

භෞතික උපකල්පනය:

1. ශබ්දය සැහැල්ලු, inextensible, හා තල්ලු කළ නොහැකි (එබැවින් ආතතිය (tension) ≥0).
2. වායුගෝලීය පීඩනය අඩු වේ.
3. ගුරුත්වාකර්ෂණ ත්වරණය $ g $ ස්ථිර වේ.
4. ගුරුත්වාකර්ෂණ බලය යනු කිසිදු බාහිර බලපෑමක් නොමැතිව ගමන් කරන බලයයි.
5. මෙම අංශු ආරම්භක ශක්තියෙන් හෝ විවේකයෙන් ආරම්භ වී ලුප් හි ඉහළට ළඟා වීමට ප්‍රමාණවත් ශක්තියෙන් ආරම්භ වේ.

---

ගණිතමය රූප සටහන (පෙළ පදනම්):

```
       ↑
ඉහළම ස්ථානය (θ = 180°)
       |
● → T + mg = mv²/r
       |
       ↓
[වෘත්තාකාර මාර්ගය]
```

මේ මොහොතේ:
- ගුරුත්වාකර්ෂණය පහළට ක්රියා ($mg$), කේන්ද්‍රාභිසාරී බලය (centripetal force) දායක.
- වේගය ඉතා අඩු නම්, ආතතිය (tension) ශුන්‍යයට වැටෙයි - string ලැජ්ජාව යයි.
- එවිට අංශු චක්‍රය හැර ගිය පසු පරාවර්තක ගමන් මගක් අනුගමනය කරයි.

---

නිගමනය:

අංශුව ඉහළ දී එහි වේගය $ \sqrt{gr} $ වඩා අඩු වන විට එහි සිරස් වෘත්තය (vertical circle) හැර යයි. ඒ මොහොතේ දී, අවශ්ය කේන්ද්‍රාභිසාරී බලය (centripetal force) ගුරුත්වාකර්ෂණය ලබා දිය හැකි දේ ඉක්මවා, හා string කිසිදු වැඩි බලයක් සැපයිය නොහැකි (එය තල්ලු කළ නොහැකි බැවින්). එබැවින්, චලනය චක්රලේඛ මාර්ගය බිඳ. මෙම තත්වය වේගය හා අරය මත පමණක් රඳා පවතී — ස්කන්ධය හෝ ආරම්භක උස සෘජුවම නොවේ.

මෙමගින් පැහැදිලි වන්නේ, රෝලර් කෝස්ටර් රථ හෝ වයර් සහිත පෙන්ඩන්ට් වැනි සැබෑ තත්වයන්හිදී, ශක්තිය ප්‍රමාණවත් නොමැති නම්, වස්තුව "වළල්ලෙන්" ඉවතට වැටෙනු ඇති බවයි.

**Human Native-Sinhala Review Fields:**
- Mathematical Accuracy (0–10): `___`
- Natural Sinhala Fluency & Grammar (0–10): `___`
- Official A/L Terminology Accuracy (0–10): `___`
- Reviewer Notes: `________________________________________`

---

## UNSEEN 09 — Unseen Sri Lankan Student Case (Inclined Plane Normal Reaction)

**Required Concept Checklist (For Human Teacher Scoring):**
- [ ] Resolving weight mg into mg sin θ and mg cos θ
- [ ] Normal reaction R = mg cos θ (not mg)
- [ ] Authentic Sinhala terms

**Student Prompt:**
```text
Sir anatha thalayak uda thiyena block ekakata normal reaction eka mg cos θ wenne ai? mg wenne nadda? Sinhala walin ketiyen kiyala denna.
```

- **Provider / Model:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Language:** `si` | **Verification:** `explanation_only` | **Diagram:** `none` | **Latency:** 34153 ms (TTFT 330 ms, 53.55 t/s)
- **Automated Structural Guard:** PASS · Sinhala chars: 0 · CJK chars: 0

**Final Student-Facing Response (Verbatim UTF-8 — Local Pipeline):**

වැරදි.

"සාමාන්‍ය ප්‍රතික්‍රියාව eka mg cos θ wenne ai" යන ප්‍රකාශය වැරදියි.

බ්ලොක් θ කෝණයේ ඉහළට නැඹුරු වූ ගුවන් යානයක තැබූ විට, ගුරුත්වාකර්ෂණ බලය $mg$ සිරස්ව පහළට ක්රියා කරයි. මෙම සංරචක දෙකක් විසඳා ගත හැක:

- එසවීම සමාන්තරව: $mg \sin\theta$
- කෝණයට සිරස්: $mg \cos\theta$

සාමාන්ය ප්රතික්රියාවක් $N$ පෘෂ්ඨයට සිරස් පෘෂ්ඨය විසින් බලපෑම් කරන අතර එය මත සිරස්ව එබීම බර සංරචකය සමතුලිත කරයි. එබැවින්,

$$
N = mg \cos\theta
$$

ඒ නිසා ඔව් - සාමාන්ය ප්රතික්රියාවක් * * $mg \cos\theta$, නමුත් පමණක් මෙම කොටුව සමතුලිතතාවයේ හා වෙනත් සිරස් බලවේග ක්රියා නම්.

ඒත් ඔයා ඇහුවා "mg wenne nadda?" (mg ඇතුලත්ද?)

පිළිතුර:
නැත, සමස්තයක් ලෙස $mg$ සාමාන්ය ප්රතික්රියාවට සමාන නොවේ. සම්පූර්ණ ගුරුත්වාකර්ෂණ බලය $mg$ සංරචක බවට විසඳා ඇත. කෝණයට සිරස් සංරචකය පමණක් ($mg \cos\theta$) සාමාන්ය ප්රතික්රියාවට දායක වේ.

ඒ අනුව:

- සාමාන්ය ප්රතික්රියාවක් = $mg \cos\theta$
- සම්පූර්ණ බර = $mg$

එබැවින් $mg$ සාමාන්‍ය ප්‍රතික්‍රියාවට සමාන නොවේ - එය ඊට වඩා විශාල වේ.

සිංහලෙන් (ස්වභාවික ස්වරූපය):

"සාමාන්ය ප්රතික්රියාවක් mg cosθ මගින් ලබා දෙනු ලැබේ, mg කෙසේද යන්න නොවේ. එය සමජීය සංරචකයක් ලෙස දෙදෙනෙකුට පෙන්නුම් කරයි."

✅ අවසාන පිළිතුර:
සාමාන්ය ප්රතික්රියාවක් = $mg \cos\theta$, නොවේ $mg$. ඒ නිසා "mg wenne nadda?" → නැහැ.

**Human Native-Sinhala Review Fields:**
- Mathematical Accuracy (0–10): `___`
- Natural Sinhala Fluency & Grammar (0–10): `___`
- Official A/L Terminology Accuracy (0–10): `___`
- Reviewer Notes: `________________________________________`

---
