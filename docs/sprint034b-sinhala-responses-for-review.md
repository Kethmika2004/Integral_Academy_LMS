# Sprint 03.4B — Actual Generated Sinhala & Singlish Responses for Human Review (Tests 01–12)

Generated: 2026-12-25T04:07:23.317Z
Preview Server: http://127.0.0.1:4173
Local Models: Math Reasoning = `qwen3:4b-instruct-2507-q4_K_M` (GPU Ollama, Apache 2.0) | Sinhala NMT = `madlad400-3b-mt-ct2-int8` (CPU CTranslate2 INT8, Apache 2.0) | Singlish = `gemma3:4b` (GPU Ollama, Gemma Terms) — $0.00 local

## Measured Live Run Telemetry

- **Acceptance Tests Executed:** 12 tests (14 total conversational turns)
- **Automated Structural/Script Quality Gate:** 14/14 turns passed (checks CJK/unrelated script absence, valid Sinhala Unicode, repetition absence, known bad terminology absence, and numeric/equation preservation — does **NOT** replace human native-Sinhala review!)
- **Unexpected CJK/Chinese Characters:** 0
- **Average End-to-End Turn Latency:** 29588 ms
- **Peak Measured GPU VRAM:** 4448 MiB / 6141 MiB (RTX 4050)
- **System RAM Observed:** 13931 MB / 16011 MB
- **Mobile 390px Horizontal Overflow:** NO (0 px overflow)
- **Browser Console Page Errors:** 0

---

## TEST 01

### Turn 1
**Student Prompt:**
```text
Sir mata velocity time graph ekaka area eka negative wenne ai kiyala therum karala denna.
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Response Language:** `si` | **Verification:** `explanation_only` | **Diagram:** `velocity-time` | **Latency:** 55218 ms (TTFT 5862 ms, 45.68 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 1113 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

වැරදි. "පරිමාව-කාලය සටහන යටතේ වර්ගඵලය ඍණ" යන ඉල්ලීම සෑම විටම සත්‍ය නොවේ - එය ප්රවේගයේ ලකුණ හා චලනයේ දිශාව මත රඳා පවතී.

භෞතික විද්යාව, ප්රවේගය-කාලය සටහන යටතේ වර්ගඵලය ස්ථාන මාරු නියෝජනය, වේගය නොවේ. ප්රවේගය ධන නම්, කාලය අක්ෂය ඉහළ වර්ගඵලය ධන වේ; ප්රවේගය ඍණ නම්, කාලය අක්ෂය යටතේ වර්ගඵලය ඍණ වේ. ඒ නිසා:

- ධනාත්මක වර්ගඵලය → ධනාත්මක දිශාවෙහි විස්ථාපනය
- සෘණ වර්ගඵලය → සෘණ දිශාවෙහි විස්ථාපනය

එබැවින්, ප්රදේශය ඍණ විය හැක, නමුත් ප්රවේගය අවකාශයේ කොටසක් මත ඍණ වන විට පමණක්.

උදාහරණයක් ලෙස:
$ v(t) = 2 - t $ නම්, එවිට $ t > 2 $, $ v < 0 $. $ t = 2 $ සිට $ t = 4 $ දක්වා වර්ගඵලය කාලය අක්ෂයට පහළින් පිහිටා ඇති අතර මුළු විස්ථාපනයට ඍණ අගයක් දායක වේ.

✅ එබැවින්, ඔව් - ප්රවේගය-කාල සටහන යටතේ වර්ගඵලය * * ඍණ විය හැක, ප්රවේගය එම කාල පරිච්ඡේදය තුළ ඍණ බවට පත් වන තෙක්.

🛑 නමුත් එය සෑම විටම සෘණ නොවේ; එය එක් එක් කොටස තුළ ප්රවේගය ධන හෝ සෘණ වේ ද යන්න මත රඳා පවතී.

📌 නිගමනය:
වස්තුව පසුපසට ගමන් කරන්නේ නම් (ප්‍රවේගය ඍණ) ප්‍රවේග-කාල සටහන යටතේ ඇති වර්ගඵලය ඍණ විය හැක. මෙයින් අදහස් වන්නේ "වර්ගඵලය" වලංගු නොවන බව නොවේ - එයින් අදහස් වන්නේ විස්ථාපනය අඩු හෝ ආපසු හැරී ඇති බවයි.

👉 ඒ නිසා ඔබේ ප්රකාශය “ප්රවේගය-කාලය ග්රැෆ් යටතේ වර්ගඵලය ඍණ වේ” ප්රවාහය අවකාශය කොටසක් ඍණ වන විට පමණක් සත්‍ය වේ. එය සාමාන්යයෙන් සත්‍ය නොවේ.

✅ නිවැරදි අර්ථ දැක්වීම:
ධන හෝ ඍණ සංඛ්‍යාවකින් යුත් සංඛ්‍යාවකට ධන හෝ ඍණ සංඛ්‍යාවකින් යුත් සංඛ්‍යාවකට ඍණ හෝ ධන සංඛ්‍යාවකින් යුත් සංඛ්‍යාවකට සමාන විය හැක.

පහත අන්තර් ක්රියාකාරී රූප සටහන පෙන්වයි $ v(t) = 2 - t $, පැහැදිලිව ලකුණු කාලය අක්ෂය ඉහළ හා පහළ ප්රදේශ සමග.

$$
\text{Area} = \int_{t_1}^{t_2} v(t)\,dt
$$

$ v(t) < 0 $ විට, මෙම අංග සම්පූර්ණ ඍණ අගයක් ලබා දෙයි - එබැවින්, ඍණ වර්ගඵලය පසුපසට යෝජනාව අනුරූප වේ.

---

## TEST 02

### Turn 1
**Student Prompt:**
```text
Velocity eka zero unama acceleration ekath zero wenawada?
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Response Language:** `si` | **Verification:** `explanation_only` | **Diagram:** `none` | **Latency:** 16316 ms (TTFT 345 ms, 53.69 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 489 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

එනම්, ඝනත්වය ශුන්‍ය නම්, ඝනත්වයේ ප්‍රවේගය ශුන්‍ය වේ.

උදාහරණයක් ලෙස: සිරස්ව ඉහළට විසි කරන ලද බෝලයක් එහි ක්ෂණික ප්‍රවේගය ශුන්‍ය වන විට එහි ඉහළම ස්ථානයට ළඟා වේ. කෙසේ වෙතත්, ගුරුත්වාකර්ෂණය තවමත් එය මත පහළට ක්රියා කරයි, එබැවින් එහි ත්වරණය $ a = -g \neq 0 $ පවතී.

එබැවින්, ප්රවේගය ශුන්‍ය වන විට පවා, ත්වරණය තවමත් ශුන්‍ය නොවන විය හැක. ප්රවේගය සහ ත්වරණය ස්වාධීන ප්රමාණ වේ.

මෙම වැරදි වැටහීම ඇති වන්නේ බොහෝ සිසුන් වස්තුවක් තත්පරයකට චලනය වීම නතර වුවහොත්, කිසිදු බලයක් හෝ වෙනසක් එය මත ක්‍රියා නොකරන බව අනුමාන කරන නිසාය - නමුත් මෙය භෞතික විද්‍යාවේ බොරුවකි. ත්වරණය රඳා පවතින්නේ ප්‍රවේගයේ වෙනස්වීමේ අනුපාතය මත පමණි, ප්‍රවේගය මොහොතක ශුන්‍යද යන්න මත නොවේ.

---

## TEST 03

### Turn 1
**Student Prompt:**
```text
Avakalanaya kiyala kiyanne mokakda?
Formula nathuwa pahadili karanna.
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Response Language:** `si` | **Verification:** `explanation_only` | **Diagram:** `none` | **Latency:** 35898 ms (TTFT 426 ms, 53.34 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 874 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

අවකලනය (differentiation) වෙනත් දෙයක් වෙනස් වන ලෙස දෙයක් වෙනස් වන ආකාරය සොයා අදහස් - වේගය කාලය ගත වන විට වෙනස් වන ආකාරය වගේ, හෝ ඔබ මාර්ගය දිගේ ගමන් කරන ලෙස උස වෙනස් වන ආකාරය.

මේ විදිහට හිතන්න: ඔබ කන්දක් මත පාපැදියක් පදවන බව සිතන්න. ඔබ ඉදිරියට යන ලෙස, බිම ඉහළින් ඔබේ උස වෙනස් කරමින් පවතී. එක් එක් ස්ථානයක, ඔබට ඇසිය හැක: "මගේ උස දැන් ඉහළ යනු කොපමණ වේගයෙන් ද?" වෙනස් වීමේ ඒ කුඩා මොහොත-ක-මොහොත අනුපාතය හරියටම අවකලනය (differentiation) ඔබට දෙන දේ.

එය කිසිදු සූත්රය භාවිතා කරන්නේ නැහැ - වෙනුවට, එය අවබෝධ කර ගැනීම ගැන * දේවල් වෙනස් * සැබෑ ජීවිතයේ. උදාහරණයක් ලෙස:

- ඔබ තොප්පියකින් ජලය සමග බාල්දියක් පිරවීම කරන්නේ නම්, කාලයත් සමඟ ජල ප්රමාණය වැඩි වේ. අවකලනය (differentiation) ඔබ කොපමණ ඉක්මනින් මට්ටම ඕනෑම තත්පරයක් දී ඉහළ යන බලන්න උදව්.
- මෝටර් රථය ගමනේ දී, කාලය ගමන් දුර වර්ධනය නම්, අවකලනය (differentiation) ඔබට ඒ නිශ්චිත ක්ෂණික වේගය පවසයි - මිනිත්තු හෝ පැය හුදෙක් සාමාන්ය වේගය නොවේ.

ඒ නිසා කවුරුන් හෝ “කියලා කියහන් මොක්කද?” (අවකලනය (differentiation) යනු කුමක්ද?) යැයි කිවහොත්, ඔවුන් ඇත්ත වශයෙන්ම අසන්නේ: “චලනය හෝ හැඩයේ වෙනස්වීම තේරුම් ගන්නේ කෙසේද?” පිළිතුර නම්: මේ මොහොතේ සිදුවන දේ දෙස බැලීමෙනි – එක් වරක් එක් කුඩා මොහොතක් – සහ යම් දෙයක් කෙතරම් වේගයෙන් වෙනස් වනවාදැයි බැලීමෙනි.

කිසිදු සූත්ර * දැනෙනවා * මෙම අදහස අවශ්ය වේ. හුදෙක් සැබෑ ජීවිතයේ ව්යාපාරය නිරීක්ෂණය සහ ඇසීමට: "එය වෙනස් වේ ද? කොපමණ ඉක්මනින්?" ඒ අවකලනය (differentiation) - සරල, පැහැදිලි, හා දෛනික අත්දැකීම් මුල් බැස.

---

## TEST 04

### Turn 1
**Student Prompt:**
```text
ඇයි අපි අනිශ්චිත අනුකලනයකදී C එකතු කරන්නේ?
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Response Language:** `si` | **Verification:** `partial` | **Diagram:** `none` | **Latency:** 30348 ms (TTFT 5617 ms, 39.31 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 480 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

නිශ්චිත ව්‍යුත්පන්නය (derivative) ශුන්‍ය වන නිසා අපි $C$ අතිවිශාල අනුකලනය (integration) දී එකතු.

$F(x)$ $f(x)$ ප්‍රතිව්‍යුත්පන්නය (antiderivative) නම්, පසුව අර්ථ දැක්වීම අනුව:

$$
\frac{d}{dx} F(x) = f(x)
$$
  
නමුත් $F(x) + C$ ද මෙම කොන්දේසිය සපුරාලයි නම් - $\frac{d}{dx}(F(x) + C) = \frac{d}{dx} F(x) + \frac{d}{dx} C = f(x) + 0 = f(x)$ සිට - පසුව ප්‍රතිව්‍යුත්පන්නය (antiderivative) එකතු ඕනෑම නිශ්චිත එහි ව්‍යුත්පන්නය (derivative) වෙනස් නොවේ.

ඒ අනුව, එම ව්‍යුත්පන්නය (derivative) ඇති බව අසීමිතව බොහෝ කාර්යයන් ඇත. උදාහරණයක් ලෙස:
- $x^2$, $x^2 + 5$, සහ $x^2 - 100$ සියලු ව්‍යුත්පන්නය (derivative) සමාන $2x$ ඇත.

ඒ නිසා අපි $\int f(x)\,dx = F(x) + C$ ලියන විට, $C$ හැකි විසඳුම් මෙම පවුලේ නියෝජනය කරයි. එය නොමැතිව, අපි පමණක් වලංගු පිළිතුරු අසීමිත කට්ටලයක් එක් සාමාජිකයෙකු විස්තර කරනු ඇත.

සාරාංශයේ දී: $C$ කාගේ ව්‍යුත්පන්නය (derivative) $f(x)$ වේ ක්රියාව කොටසක් විය හැකි බව සියලු හැකි නියත සඳහා ගිණුම් - එබැවින්, එය අස්ථිර අනුකලනය (integration) අත්යවශ්ය වේ.

---

## TEST 05

### Turn 1
**Student Prompt:**
```text
Mata integration by parts formula eka mulinma hadena widiya kiyala denna.
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Response Language:** `si` | **Verification:** `explanation_only` | **Diagram:** `none` | **Latency:** 18531 ms (TTFT 417 ms, 40.05 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 335 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

මෙම කොටස් අනුකලනය (integration by parts) සූත්රය වේ:

$$
\int u \, dv = uv - \int v \, du
$$

මෙම සූත්රය අවකලනය (differentiation) නිෂ්පාදන නීතිය සිට පැමිණේ. ඔබ කාර්යයන් දෙකක් නිෂ්පාදනයක් බව කාර්යයක් තිබේ නම්, කියන්න $ f(x) = u(x)v(x) $, පසුව වෙනස් ලබා දෙයි:

$$
f'(x) = u'v + uv'
$$

මෙම සමීකරණය හා අනුකලනය කිරීම දෙපාර්ශ්වයම කොටස් අනුකලනය (integration by parts) සූත්රය හේතු නැවත සැකසීම.

එය භාවිතා කිරීමට:
- $ u $ සහ $ dv $ $ du $ සහ $ v $ ගණනය කිරීමට පහසු බව තෝරන්න.
- එවිට අයදුම්:
  
$$ \int u \, dv = uv - \int v \, du $$

උදාහරණයක් ලෙස, ඔබ ඒකාබද්ධ $ \int x e^x \, dx $ නම්, $ u = x $ ඉඩ, ඒ නිසා $ du = dx $; $ dv = e^x dx $ ඉඩ, ඒ නිසා $ v = e^x $. එවිට:

$$
\int x e^x \, dx = x e^x - \int e^x \, dx = x e^x - e^x + C
$$

සෑම විටම $ u $ සහ $ dv $ අංග සම්පූර්ණ සරල කිරීම සඳහා තෝරා ගැනීම සහතික කරන්න.

---

## TEST 06

### Turn 1
**Student Prompt:**
```text
ඒකාකාර වෘත්ත චලිතයේදී වේගයේ විශාලත්වය නියතව තිබියදීත් ත්වරණයක් ඇති වන්නේ ඇයි?
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Response Language:** `si` | **Verification:** `explanation_only` | **Diagram:** `none` | **Latency:** 32570 ms (TTFT 279 ms, 39.82 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 633 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

ප්‍රවේගය දෛශික රාශියක් (vector) වන නිසා ප්රවේගය (ප්රවේගයේ පරිමාණය) නිශ්චිතව පවතී වුවද ඒකාකාර චක්‍රීය චලනයක දී ත්වරණය සිදුවේ - එය පරිමාණය සහ දිශාව දෙකම ඇත.

වස්තුවක් වෘත්තාකාරව ගමන් කරන විට, එහි චලනයේ දිශාව දිගින් දිගටම වෙනස් වේ. පවා වේගය වෙනස් නොමැති නම්, දිශාව මෙම වෙනස් වීම ප් රවේගය වෙනස් වීමක් ඇති බවයි. ත්වරණය ප් රවේගය වෙනස් වීමේ අනුපාතය ලෙස අර්ථ දක්වා ඇති බැවින්, ප් රවේගය ඕනෑම වෙනස් වීමක් - ප්රමාණය හෝ දිශාව හෝ - ත්වරණය ප්රතිඵල.

උදාහරණයක් ලෙස:
ඉඩ $ \vec{v} = v\,\hat{\theta} $ කෝණය දී ප්රවේගය විය $ \theta $. ලෙස $ \theta $ වැඩි, $ \hat{\theta} $ භ්රමණය, ඒ නිසා $ \vec{v} $ දිශාව වෙනස් වේ. මෙම ව්‍යුත්පන්නය (derivative) $ \frac{d\vec{v}}{dt} $ (ත්වරණය) වෘත්තාකාර මධ්යස්ථානය දෙසට ඉඟි ඇති අතර විශාලත්වය $ a = \frac{v^2}{r} $, $ r $ අරය වන තැන.

එබැවින්, ස්ථිර වේගයකින් පවා, දිශාව වෙනස් වීම නිසා කේන්ද්‍රාභිසාරී ත්වරණය (centripetal acceleration) පවතී - වේගය වෙනස් වන නිසා නොව, චලනය වක්‍ර වන නිසාය.

යම් වස්තුවක් එකම චක්‍රීය චලනයක යෙදෙන විට එහි වේගය වෙනස් වන අතර එමගින් එහි දිශාව වෙනස් වේ.

---

## TEST 07

### Turn 1
**Student Prompt:**
```text
Find the stationary points of:
f(x) = x³ - 3x² - 9x + 5
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M` | **Response Language:** `en` | **Verification:** `partial` | **Diagram:** `none` | **Latency:** 37335 ms (TTFT 402 ms, 38.1 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 0 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

We are given:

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

Solutions:  
$ x = -1 $, $ x = 3 $

---

### Step 2: Find corresponding y-values  

- At $ x = -1 $:  
  $$
  f(-1) = (-1)^3 - 3(-1)^2 - 9(-1) + 5 = -1 - 3 + 9 + 5 = 10
  $$  
  Point: $ (-1,\ 10) $

- At $ x = 3 $:  
  $$
  f(3) = 27 - 27 - 27 + 5 = -22
  $$  
  Point: $ (3,\ -22) $

---

### Step 3: Second derivative test  

$$
f''(x) = 6x - 6
$$

- At $ x = -1 $:  
  $$
  f''(-1) = 6(-1) - 6 = -6 - 6 = -12 < 0 \quad \text{→ local maximum}
  $$

- At $ x = 3 $:  
  $$
  f''(3) = 6(3) - 6 = 18 - 6 = 12 > 0 \quad \text{→ local minimum}
  $$

---

### Final Answer:

The stationary points are:

- $ (-1,\ 10) $ — local maximum  
- $ (3,\ -22) $ — local minimum  

All values computed using verified arithmetic.

---

### Turn 2
**Student Prompt:**
```text
Dan meka mata Sinhala walin ketiyen kiyanna.
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Response Language:** `si` | **Verification:** `verified` | **Diagram:** `none` | **Latency:** 7998 ms (TTFT 666 ms, 38.02 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 156 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

මෙම ස්ථාවර ලක්ෂ්‍ය (stationary points) (stationary points) $ f(x) = x^3 - 3x^2 - 9x + 5 $ වේ:

- $ (-1, 10) $ — ස්ථානීය උපරිමය (local maximum)
- $ (3, -22) $ — ස්ථානීය අවමය (local minimum)

මෙම ශුන්ය කිරීමට පළමු ව්‍යුත්පන්නය (derivative) සකස් කිරීමෙන් සහ දෙවන ව්‍යුත්පන්නය (derivative) පරීක්ෂණය භාවිතා සොයාගෙන ඇත. සියලු ගණනය කිරීම් නිවැරදි හා තහවුරු කර ඇත.

---

## TEST 08

### Turn 1
**Student Prompt:**
```text
Mata me integration eka solve karala denna.
∫₀¹ 2x/(1+x²) dx
Ai substitution use karanne kiyala pahadili karanna.
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Response Language:** `si` | **Verification:** `verified` | **Diagram:** `none` | **Latency:** 32073 ms (TTFT 438 ms, 39.67 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 429 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

ඇගයීම සඳහා අංග සම්පූර්ණ වේ:

$$
\int_0^1 \frac{2x}{1+x^2} \, dx
$$

මේවා ප්‍රතිස්ථාපනය කිරීමෙන් මෙම ගැටලුව විසඳා ගත හැකිය.

---

### පියවර 1: ඉඩ $ u = 1 + x^2 $

එහෙනම්,

$$
\frac{du}{dx} = 2x \quad \Rightarrow \quad du = 2x \, dx
$$

සංඛ්යාව $ 2x \, dx $ හරියටම $ du $ සමග ගැලපෙන බව සලකන්න.

---

### පියවර 2: කොන්දේසි අනුව අංග සම්පූර්ණ නැවත ලියන්න $ u $

මුල් පිටපත:

$$
\int_0^1 \frac{2x}{1+x^2} \, dx
$$

ප්‍රතිස්ථාපනය:
- $ \frac{2x}{1+x^2} \, dx = \frac{1}{1+x^2} \cdot 2x \, dx = \frac{1}{u} \, du $

දැන් සීමා වෙනස් කරන්න:

$ x = 0 $, $ u = 1 + (0)^2 = 1 $ විට

$ x = 1 $, $ u = 1 + (1)^2 = 2 $ විට

ඒ නිසා ඒකාබද්ධ බවට පත් වේ:

$$
\int_{u=1}^{u=2} \frac{1}{u} \, du
$$

---

### පියවර 3: ඒකාබද්ධ

$$
\int_1^2 \frac{1}{u} \, du = \left[ \ln|u| \right]_1^2 = \ln(2) - \ln(1)
$$

$ \ln(1) = 0 $ සිට, අපි ලබා:

$$
\ln(2)
$$

---

✅ අවසාන පිළිතුර:

$$
\boxed{\ln(2)}
$$

මේවායේ අගයන් නියත අගයන් වේ.
අවශ්ය කිසිදු ආසන්න - එය පිරිසිදු කිරීමට ඇගයීම් $ \ln(2) $.

සටහන: ශ් රී ලංකා G.C.E. A/L සංයුක්ත ගණිතයෙහි, ලඝුගණක $ \ln $ (ස්වභාවික ලඝුගණකය) ලෙසින් ලියනු ලබන අතර, මෙම ප්රතිඵලය ප් රතිස්ථාපනය භාවිතා කරමින් එවැනි සංයුක්ත සඳහා සම්මත වේ.

---

## TEST 09

### Turn 1
**Student Prompt:**
```text
මම හිතන්නේ දුර සහ විස්ථාපනය කියන්නේ එකම රාශියක්. මම හරිද?
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Response Language:** `si` | **Verification:** `partial` | **Diagram:** `none` | **Latency:** 27536 ms (TTFT 634 ms, 39.5 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 519 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

හරියටම හරි නෑ.

දුර සහ විස්ථාපනය එකම ප්රමාණය නොවේ. දුර අදිශ රාශියක් (scalar), වස්තුව විසින් ගමන් මුළු මාර්ගය දිග නියෝජනය කරන අතර, එය සෑම විටම ඍණ නොවේ (i.e., ≥0). විස්ථාපනය, අනෙක් අතට, අවසන් ස්ථානයට ආරම්භක ස්ථානයේ සිට ස්ථානයේ කෙටිම නායකත්වය වෙනස් නියෝජනය කරන දෛශික රාශියක් (vector) වේ - එය ධන, ඍණ, හෝ දිශාව මත රඳා ශුන්‍ය විය හැක.

උදාහරණයක් ලෙස, වස්තුව මීටර5ක් නැගෙනහිර සහ ඉන්පසු මීටර3ක් බටහිර වෙත ගමන් කරන්නේ නම්, ගමන් කළ දුර $5 + 3 = 8$ මීටර වන නමුත් විස්ථාපනය $2$ මීටර පමණක් නැගෙනහිර වේ (එය ආරම්භයේ සිට මීටර2ක් නැගෙනහිර දෙසට අවසන් වන බැවින්).

ඒ අනුව, දෙකම ව්යාපාරය සම්බන්ධ වන අතර, දුර මුළු මාර්ගය පියවර, හා විස්ථාපනය පියවර ස්ථානයේ ශුද්ධ වෙනස්. ඔවුන් භෞතික විද්යාව හා ගණිතය මූලික වශයෙන් වෙනස් සංකල්ප වේ.

---

## TEST 10

### Turn 1
**Student Prompt:**
```text
Sir sin²x + cos²x = 1 wenne kohomada? Mata unit circle ekakin pennanna.
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Response Language:** `si` | **Verification:** `verified` | **Diagram:** `unit_circle_diagram` | **Latency:** 30295 ms (TTFT 541 ms, 39.4 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 715 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

$\sin^2 x + \cos^2 x = 1$ එය මෙම ඒකක වෘත්තය (unit circle) ජ්‍යාමිතිය උපුටා මූලික ත්රිකෝණමිතික අනන්යතාවයක් නිසා සැබෑ ය.

සලකා බලන්න ඒකක වෘත්තය (unit circle) - විෂ්කම්භය සමග වෘත්තයක් 1, ඛණ්ඩාංක යානයේ ආරම්භය මධ්යගත. ඉඩ $x$ ධන තිරස් අක්ෂය (ධන x-අක්ෂය) සිට රේඩියන් මිනුම් කෝණය විය හැක, ඔරලෝසු කණුවට විරුද්ධ දිශාවට ගමන්.

මෙම වෘත්තය මත, එහි පරිමාණය මත ඕනෑම ලකුණක් ලෙස ලියා ගත හැක $(\cos x, \sin x)$, සිට:

- කෝණයට අසල පැත්තේ $x$ දිග ඇත $\cos x$
- ප්රතිවිරුද්ධ පැත්ත දිග ඇත $\sin x$

මෙම ඒකක වෘත්තය (unit circle) විෂ්කම්භය 1 වන නිසා, Pythagorean ප්රමේයය විසින් වෘත්තය තුළ පිහිටා ඇති දකුණු ත්රිකෝණ අයදුම්:

$$
(\text{adjacent})^2 + (\text{opposite})^2 = (\text{hypotenuse})^2
$$

අගයන් ප්‍රතිස්ථාපනය කිරීම:

$$
(\cos x)^2 + (\sin x)^2 = (1)^2
$$

ඒ නිසා,

$$
\sin^2 x + \cos^2 x = 1
$$

මෙම අනන්‍යතාවය සියලුම සැබෑ සංඛ්‍යා $x$ සඳහා පවතී, මට්ටම් හෝ රේඩියන හෝ - නමුත් ගණනය හා A / L ගණිතය, අපි රේඩියන භාවිතා.

පහත දැක්වෙන අන්තර් ක්රියාකාරී රූප සටහන පැහැදිලිව පෙන්වයි: ලකුණක් $(\cos x, \sin x)$ මත ඒකක වෘත්තය (unit circle) වන අරය 1. ආරම්භයේ සිට තිරස් දුර $\cos x$ වේ, සිරස් $\sin x$ වේ, සහ ඔවුන්ගේ වර්ග හරියටම 1 එකතු.

✅ මෙය හුදෙක් වීජ ගණිතමය නීතියක් නොවේ - එය යුක්ලීඩියානු ජ්‍යාමිතිය සිට සෘජුවම පැමිණේ.

එබැවින්, $\sin^2 x + \cos^2 x = 1$ නිසා ඒකක වෘත්තය (unit circle) මත සෑම ලකුණක්ම hypotenuse සමග Pythagorean ප්රමේයය සපුරාලයි 1.

---

## TEST 11

### Turn 1
**Student Prompt:**
```text
Particle ekak vertical circle ekaka yaddi top point eke tension eka zero wenna puluwanda?
Explain the assumptions and relevant equation in natural Sinhala.
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8` | **Response Language:** `si` | **Verification:** `explanation_only` | **Diagram:** `none` | **Latency:** 53784 ms (TTFT 547 ms, 39.28 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 1177 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

වැරදි.

"සිරස් වෘත්තය (vertical circle) හි ඉහළම ස්ථානයේ තෙරපුම ශුන්‍ය වේ" යන තර්කය සාමාන්යයෙන් සත්‍ය නොවේ - එය රඳා පවතින්නේ අංශුවකට ඕනෑම චලනයක් නොව, චක්‍රීය චලනයක් පවත්වා ගැනීමට ප්‍රමාණවත් වේගයක් ඇතිද යන්න මතය.

නිවැරදි ප්‍රකාශයක් සඳහා නිවැරදි සමීකරණ හා උපකල්පනයන්ගෙන් යුත් භෞතික තර්කනය ඇතුළත් විය යුතුය.

---

ප්රධාන උපකල්පනය:
1. රේඛාව හෝ රාක්ක * ආලෝකය * සහ * විහිදෙන *.
2. වායුගෝලීය ප්‍රතිරෝධයක් හෝ ඝර්ෂණයක් නැත.
3. ගුරුත්වාකර්ෂණ ත්වරණය $ g $ ස්ථිර වේ (දළ වශයෙන් 9.8 m/s²).
4. සිරස් වෘත්තය (vertical circle) හි ඉහළම ස්ථානයේ දී, තෙරපුම $ T $ පහළට (මධ්‍යය දෙසට) ක්රියා කරන අතර, ගුරුත්වාකර්ෂණය ද පහළට ඇද ගනී.
5. අංශුවක් සිරස් වෘත්තය (vertical circle) තුළ ගමන් කිරීම සඳහා, එයට ඉහළින් ප්‍රමාණවත් වේගයක් තිබිය යුතුය, එවිට කේන්ද්‍රාපසාරී බලය තෙරපුම සහ බර සංයෝජනය මගින් සපයනු ලැබේ.

අදාළ සමීකරණය (මෝෂන් රේඩියල් සමීකරණය):
මෙම ඉහළම ස්ථානයේ දී සිරස් වෘත්තය (vertical circle):

$$
T + mg = \frac{mv^2}{r}
$$
  
මෙහි:
- $ T $ = ශබ්දකෝෂයේ තදබදය (නිව්ටෝන)
- $ m $ = අංශු ස්කන්ධය (kg)
- $ g $ = ගුරුත්වාකර්ෂණය නිසා ත්වරණය (9.8 m/s²)
- $ v $ = ඉහළ අංශු වේගය (m / s)
- $ r $ = වෘත්තාකාර මාර්ගයේ අරය (මීටර්)

මෙම සමීකරණය දෙකම $ v $ සහ $ T $ එවැනි නොවන තාප ශුන්‍ය නොවන බව පෙන්වයි:

$$
T = \frac{mv^2}{r} - mg
$$

සඳහා $ T = 0 $, අපි අවශ්ය:

$$
\frac{mv^2}{r} - mg = 0 \quad \Rightarrow \quad \frac{v^2}{r} = g \quad \Rightarrow \quad v = \sqrt{gr}
$$

එබැවින් ඉහළම ස්ථානයේ වේගය හරියටම $ \sqrt{gr} $ වන විට පමණක් තදබදය ශුන්‍ය වේ.

මෙම අංශු වේගයෙන් චලනය නම්, පසුව $ T < 0 $ - වන භෞතිකව කළ නොහැකි (කෙටි තල්ලු කළ නොහැකි). ඒ නිසා එවැනි අවස්ථාවලදී, යෝජනාව චක්‍රීය නොවේ.

නිගමනය:
ටෙන්ෂන් සෑම විටම ශුන්ය සිරස් වෘත්තය (vertical circle) ඉහළ නොවේ. එය ශුන්ය වන්නේ ඉහළ දී වේගය සමාන නම් පමණක් $ \sqrt{gr} $. වේගය අඩු නම්, අංශු වෘත්තය පිටතට වැටෙනු ඇත.

ඒ අනුව:
❌ ප්රකාශය "තාපය ඉහළ ශුන්‍ය වේ" වේගය සමාන විය යුතු බව සඳහන් නොකර බොරු $ \sqrt{gr} $.
✅ ශුන්‍ය ආතතිය සඳහා නිවැරදි තත්ත්වය: $ v = \sqrt{gr} $

---

මෙම ප්රතිඵලය ශක්තිය සංරක්ෂණය හා නිව්ටන්ගේ දෙවන නියමය - දෙකම සංයුක්ත ගණිතමය ගැටළු චක්‍රීය චලනය සම්බන්ධ අත්‍යවශ්‍ය වේ.

---

## TEST 12

### Turn 1
**Student Prompt:**
```text
Explain why the derivative of a constant is zero.
```

- **Model Used:** `qwen3:4b-instruct-2507-q4_K_M` | **Response Language:** `en` | **Verification:** `explanation_only` | **Diagram:** `none` | **Latency:** 19196 ms (TTFT 343 ms, 39.75 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 0 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

The derivative of a constant is zero because the derivative measures the rate at which a function changes with respect to its input.

Let $ f(x) = c $, where $ c $ is a constant (like 5, or -3, or π).

This means that no matter what value of $ x $ we choose, the output of the function is always $ c $. There is **no change** in the output as $ x $ increases or decreases.

For example:
- If $ f(x) = 7 $, then when $ x = 1 $, $ f(1) = 7 $; when $ x = 2 $, $ f(2) = 7 $; when $ x = 100 $, $ f(100) = 7 $.
- The graph of this function is a horizontal line — it never rises or falls.

The slope (or gradient) of a horizontal line is zero. And since the derivative is defined as the limit of the average rate of change between two points:

$$
f'(x) = \lim_{h \to 0} \frac{f(x+h) - f(x)}{h}
$$

Substitute $ f(x) = c $:
$$
= \lim_{h \to 0} \frac{c - c}{h} = \lim_{h \to 0} \frac{0}{h} = \lim_{h \to 0} 0 = 0
$$

Thus, the derivative of any constant function is **zero**.

✅ This holds for all constants — positive, negative, or zero.  
❌ It does *not* mean that a function with no change in output over input has no value — it only means its rate of change (slope) is zero.

So:  
**The derivative of a constant is zero because there is no change in the function's value as the input changes.**This result follows directly from the definition of the derivative and the properties of constants.  

We have shown via substitution into the limit definition that:

$$
f'(x) = \lim_{h \to 0} \frac{f(x+h) - f(x)}{h} = \lim_{h \to 0} \frac{c - c}{h} = \lim_{h \to 0} 0 = 0
$$

Since $ c $ is constant, $ f(x+h) = c $ and $ f(x) = c $ for all $ h $. The numerator becomes zero regardless of $ h $, so the difference quotient is identically zero for all nonzero $ h $.  

Thus, as $ h \to 0 $, the expression remains exactly zero. This means the derivative exists and equals zero at every point in the domain.

**Conclusion:**  
The derivative of a constant function is zero because the function does not change with respect to its input — there is no variation in output over any interval, hence the rate of change (slope) is zero.  

This result is fundamental: it applies universally to constants in real-valued functions, whether positive, negative, or zero. It reflects that a constant has no instantaneous or average rate of change.

---

### Turn 2
**Student Prompt:**
```text
Meka Singlish walin explain karanna.
```

- **Model Used:** `gemma3:4b` | **Response Language:** `singlish` | **Verification:** `explanation_only` | **Diagram:** `none` | **Latency:** 17134 ms (TTFT 5659 ms, 40.31 t/s)
- **Automated Script/Structure Check:** PASS · Sinhala chars: 0 · CJK chars: 0

**Actual Model-Generated Response (Verbatim UTF-8):**

Hari! Api meka saralawa balamu. Constant ekaka value eka x wenas unath wenas wenne na. E nisa rate of change eka 0 wenawa, e kiyanne derivative eka $\frac{d}{dx}(c) = 0$.

Basically, imagine you got a number, right? Like, five, or minus two, or even pi itself.  That number is the constant – it’s always the same, never changing.

Now, when we talk about “derivative,” it's like asking how fast something changes *right now*, at one specific point. If our function is just that constant number, $f(x) = c$, then no matter what value of ‘x’ you give me - one, ten, hundred - the answer will *always* be 'c'. So there’s no change happening!

Think of it like this: if you draw a straight line on your graph, and that line is perfectly flat (horizontal), it means nothing is changing. The slope of that line is zero.  The derivative is exactly the same thing – it measures how much the function is changing. Since it's not changing at all with 'x', the derivative has to be zero.

Let’s look at the math part a bit more closely. We use this formula: $\frac{d}{dx}(c) = 0$. This says “the derivative of ‘c’ with respect to ‘x’ is zero.” It’s just saying that no matter what ‘x’ is, the derivative will always be zero because 'c' itself doesn't change!

It's like if you got a box and inside there's only one apple.  The number of apples (one) never changes, right? So, the rate of change – how many apples are added or taken away - is always zero.

So, remember, constant means it stays the same. And when something stays the same, its rate of change is zero. Got it?  Any questions?

---
