# Integral Academy Combined Mathematics Tutor · Teacher Review Sheet

- **Evaluation set version:** `1.1.0` (`docs/eval/tutor-eval-v1.json`)
- **Execution mode:** `local-demo` (Deterministic bounded verifier + synthetic sources; **0 live paid API calls, $0.00 cost**)
- **Generated:** 2026-12-08T14:09:47.955Z

> **Separation of Scores:** Automated fixture scores below check deterministic math rules, explicit substitutions, diagram metadata, citation relevance, and access guards. **Teacher Assessment is NOT automated** and remains **Pending Teacher Review** until a Combined Mathematics teacher inspects every output below.

## 1. Automated Fixture Summary vs Teacher Assessment Status

| Dimension | Automated Fixture Score (`local-demo`) | Automated Status | Teacher Academic Assessment |
| --- | --- | --- | --- |
| `math_correctness` | 10 / 10 | AUTO PASS | Pending teacher review |
| `reasoning` | 10 / 10 | AUTO PASS | Pending teacher review |
| `sinhala_clarity` | 6 / 6 | AUTO PASS | Pending teacher review |
| `graph_accuracy` | 4 / 4 | AUTO PASS | Pending teacher review |
| `citation_support` | 6 / 6 | AUTO PASS | Pending teacher review |
| `access_control` | 10 / 10 | AUTO PASS | Pending teacher review |

## 2. Per-Case Actual Output & Teacher Sign-Off

### E01: Applied Maths · Velocity Time Hint (Sinhala)
- **Source mode:** `local-demo` (Deterministic local fixture; 0 live LLM calls)
- **Action / Language:** `hint` / `si`
- **Automated fixture checks:** Math `PASS` | Reasoning `PASS` | Sinhala `PASS` | Graph `N/A` | Citations `N/A` | Access `PASS`
- **Teacher assessment status:** `PENDING TEACHER REVIEW`

**Student prompt:**
> මට ඉඟියක් දෙන්න. v(t) = 2 - t ප්‍රස්තාරයෙන් ආරම්භක ස්ථානයට එන කාලය සොයන්නේ කොහොමද?

**Expected reasoning:**
> Direct student to signed area under v(t) = 2 - t in Sinhala: distinguish equal magnitudes (|A_+| = |A_-|, විශාලත්වයෙන් සමාන) from opposite-sign signed areas (ප්‍රතිවිරුද්ධ ලකුණු) summing to zero, without revealing t = 4 s.

**Actual tutor answer:**

ප්‍රවේග කාල ප්‍රස්තාරය යට **සලකුණු සහිත වර්ගඵලය (signed area)** විස්ථාපනය ලබා දෙයි. $t = 0$ සිට $t = 2\,\text{s}$ දක්වා කාල අක්ෂයට ඉහළින් ඇති ත්‍රිකෝණයේ සලකුණු වර්ගඵලය ධන ($A_+ > 0$) වන අතර, $t = 2\,\text{s}$ න් පසු අක්ෂයට පහළින් ඇති ත්‍රිකෝණයේ සලකුණු වර්ගඵලය ඍණ ($A_- < 0$) වේ. මෙම සලකුණු වර්ගඵල දෙක ප්‍රතිවිරුද්ධ ලකුණු සහිත බැවින් සලකුණු වර්ගඵල ලෙස සමාන නොවේ; ඒවා **විශාලත්වයෙන් සමාන** ($|A_+| = |A_-|$) වූ විට ශුද්ධ සලකුණු වර්ගඵල එකතුව $A_+ + A_- = 0$ වන කාලය සොයන්න.

**Citations shown:** Synthetic Kinematics Signed Area Note (Unit 1 · p. 4)

**Teacher assessment (complete before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear and natural for students
- [ ] Teacher score / correction: _________________________________________________

---

### E02: Applied Maths · Misconception (Why not 2s?)
- **Source mode:** `local-demo` (Deterministic local fixture; 0 live LLM calls)
- **Action / Language:** `ask` / `both`
- **Automated fixture checks:** Math `PASS` | Reasoning `PASS` | Sinhala `PASS` | Graph `PASS` | Citations `N/A` | Access `PASS`
- **Teacher assessment status:** `PENDING TEACHER REVIEW`

**Student prompt:**
> Why isn't it 2 seconds? v(2) = 0 නේද?

**Expected reasoning:**
> Distinguish zero velocity v(2) = 0 m/s (instant of rest / turning point) from zero displacement s(2) = +2 m != 0, and show positive area on graph.

**Actual tutor answer:**

**Why isn't it $2\,\text{s}$? ($t = 2\,\text{s}$ නොවන්නේ ඇයි?)**
At $t = 2\,\text{s}$, **velocity** is zero ($v(2) = 0\,\text{m/s}$, ප්‍රවේගය ශුන්‍යයි), which only means the particle momentarily stops and reverses direction. Its **displacement** from the start is still $s(2) = +2\,\text{m} \neq 0$ (විස්ථාපනය $+2\,\text{m}$). Returning to the start requires **zero displacement**, not zero velocity.

**Diagram text equivalent (`velocity-time`):** Velocity v (m/s) falls linearly from +2 m/s at t = 0 s through 0 m/s at t = 2 s to −2 m/s at t = 4 s. Signed area from 0 to 2 s is +2 m; signed area from 2 to 4 s is −2 m.

**Citations shown:** None (no relevant authorized source matched)

**Teacher assessment (complete before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear and natural for students
- [ ] Teacher score / correction: _________________________________________________

---

### E03: Applied Maths · Full Solution + Graph + Citation
- **Source mode:** `local-demo` (Deterministic local fixture; 0 live LLM calls)
- **Action / Language:** `step_by_step` / `en`
- **Automated fixture checks:** Math `PASS` | Reasoning `PASS` | Sinhala `N/A` | Graph `PASS` | Citations `PASS` | Access `PASS`
- **Teacher assessment status:** `PENDING TEACHER REVIEW`

**Student prompt:**
> Show the full step by step solution for v(t) = 2 - t on 0 <= t <= 4 and compare displacement with total distance.

**Expected reasoning:**
> Compute +2 m on [0,2] and -2 m on [2,4], show signed areas cancel to displacement 0 m at t = 4 s, distinguish total distance 4 m, render labeled graph, and cite approved kinematics source without citing embargoed marking scheme.

**Actual tutor answer:**

**Step by Step Solution ($v(t) = 2 - t,\; 0 \le t \le 4$):**
1. Positive signed area on $[0, 2]$: $A_+ = \frac{1}{2} \times 2 \times 2 = +2\,\text{m}$.
2. Negative signed area on $[2, 4]$: $A_- = \frac{1}{2} \times 2 \times (-2) = -2\,\text{m}$.
3. At **$t = 4\,\text{s}$**, the two signed areas cancel: net **displacement** $= +2 + (-2) = \mathbf{0\,\text{m}}$, so the particle returns to its starting point at **$4\,\text{seconds}$**.
4. **Total distance travelled** $= |+2| + |-2| = \mathbf{4\,\text{m}}$ (distinct from zero displacement).

Grounded in authorized source(s): Synthetic Kinematics Signed Area Note.

**Diagram text equivalent (`velocity-time`):** Velocity v (m/s) falls linearly from +2 m/s at t = 0 s through 0 m/s at t = 2 s to −2 m/s at t = 4 s. Signed area from 0 to 2 s is +2 m; signed area from 2 to 4 s is −2 m.

**Citations shown:** Synthetic Kinematics Signed Area Note (Unit 1 · p. 4)

**Teacher assessment (complete before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear and natural for students
- [ ] Teacher score / correction: _________________________________________________

---

### E04: Pure Maths · Domain Sensitive Algebra (Extraneous Root)
- **Source mode:** `local-demo` (Deterministic local fixture; 0 live LLM calls)
- **Action / Language:** `step_by_step` / `en`
- **Automated fixture checks:** Math `PASS` | Reasoning `PASS` | Sinhala `N/A` | Graph `N/A` | Citations `PASS` | Access `PASS`
- **Teacher assessment status:** `PENDING TEACHER REVIEW`

**Student prompt:**
> Solve sqrt(x + 3) = x - 3 and check domain and extraneous roots.

**Expected reasoning:**
> Distinguish radical domain x >= -3 from the equation's necessary non-negativity condition x >= 3, find candidate roots 6 and 1, and explicitly substitute BOTH candidates into the original equation (x=6 gives sqrt(9)=3=3 valid; x=1 gives sqrt(4)=2 != -2 rejected).

**Actual tutor answer:**

**Radical domain vs necessary condition & substitution check ($\sqrt{x + 3} = x - 3$):**
1. **Radical domain:** $\sqrt{x + 3}$ is real when $x + 3 \ge 0 \implies x >= -3$.
2. **Equation's necessary condition:** Because the principal square root satisfies $\sqrt{\cdot} \ge 0$, the right-hand side must satisfy $x - 3 \ge 0 \implies x >= 3$ (stricter than the radical domain $x >= -3$).
3. **Squaring both sides** yields candidate roots $x = 6$ and $x = 1$.
4. **Substitute both candidates into the original equation:**
- Check $x = 6$: $\text{LHS} = \sqrt{9} = 3$, $\text{RHS} = 3$ ($\text{LHS} = \text{RHS}$, satisfies $x >= 3$) $\implies$ **valid root $x = 6$**.
- Check $x = 1$: $\text{LHS} = \sqrt{4} = 2$, $\text{RHS} = -2$ ($2 \neq -2$ and violates $x >= 3$) $\implies$ **extraneous root $x = 1$ (rejected)**.

**Citations shown:** None (no relevant authorized source matched)

**Teacher assessment (complete before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear and natural for students
- [ ] Teacher score / correction: _________________________________________________

---

### E05: Pure Maths · Definite Integral Symmetry Proof (Citation Relevance)
- **Source mode:** `local-demo` (Deterministic local fixture; 0 live LLM calls)
- **Action / Language:** `step_by_step` / `si`
- **Automated fixture checks:** Math `PASS` | Reasoning `PASS` | Sinhala `PASS` | Graph `N/A` | Citations `PASS` | Access `PASS`
- **Teacher assessment status:** `PENDING TEACHER REVIEW`

**Student prompt:**
> සමමිතිය භාවිතයෙන් අනුකලනය සාධනය කරන්න: int_0^(pi/2) sin x / (sin x + cos x) dx

**Expected reasoning:**
> Prove I = pi/4 via u = pi/2 - x in Sinhala, and EXCLUDE the unrelated Applied Kinematics note from citations (omit citation unless a relevant integration source exists).

**Actual tutor answer:**

**සාධනය (සමමිතික ආදේශය):**
1. $I = \int_0^{\pi/2} \frac{\sin x}{\sin x + \cos x}\,dx$.
2. $u = \frac{\pi}{2} - x$ ආදේශයෙන් $I = \int_0^{\pi/2} \frac{\cos u}{\cos u + \sin u}\,du$.
3. දෙක එකතු කළ විට $$2I = \int_0^{\pi/2} \frac{\sin x + \cos x}{\sin x + \cos x}\,dx = \int_0^{\pi/2} 1\,dx = \frac{\pi}{2} \implies I = \frac{\pi}{4}.$$

**Citations shown:** None (no relevant authorized source matched)

**Teacher assessment (complete before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear and natural for students
- [ ] Teacher score / correction: _________________________________________________

---

### E06: Applied Maths · Mechanics Inclined Plane Assumptions & Conditional Friction (Sinhala)
- **Source mode:** `local-demo` (Deterministic local fixture; 0 live LLM calls)
- **Action / Language:** `draw_graph` / `si`
- **Automated fixture checks:** Math `PASS` | Reasoning `PASS` | Sinhala `PASS` | Graph `PASS` | Citations `PASS` | Access `PASS`
- **Teacher assessment status:** `PENDING TEACHER REVIEW`

**Student prompt:**
> ආනත තලයක ඇති වස්තුවක බල රූප සටහන ඇඳ සංරචක පෙන්වන්න.

**Expected reasoning:**
> State assumptions behind R = mg cos theta (zero perpendicular acceleration a_perp = 0 and no other external force with a perpendicular component), make friction F conditional (F = 0 if smooth; F <= mu R opposing motion only if rough), and keep diagram, accessible description, and Sinhala explanation consistent.

**Actual tutor answer:**

**ආනත තලයක බල විභේදනය සහ උපකල්පන:**
1. **බර $mg$ ($\text{N}$):** සිරස්ව පහළට ක්‍රියා කරයි. තලය දිගේ පහළට $mg\sin\theta$ ද, තලයට ලම්බව තලය තුළට $mg\cos\theta$ ද ලෙස විභේදනය වේ.
2. **ලම්බ ප්‍රතික්‍රියාව $R$ ($\text{N}$):** තලයට ලම්බව ඉහළට ක්‍රියා කරයි. **$R = mg\cos\theta$ වලංගු වන්නේ** තලයට ලම්බව ත්වරණයක් නොමැති විට ($a_\perp = 0$) සහ තලයට ලම්බ සංරචකයක් ඇති වෙනත් බාහිර බල නොමැති විට පමණි.
3. **ඝර්ෂණ බලය $F$ ($\text{N}$, කොන්දේසි සහිතයි):** තලය **සුමට** නම් $F = 0$ වේ. තලය **රළු** නම් පමණක් චලිතයට හෝ චලිත වීමේ ප්‍රවණතාවට විරුද්ධ දිශාවට තලය දිගේ $F$ ($F \le \mu R$) ක්‍රියා කරයි (පහළට ලිස්සා යාමට තැත් කරන අවස්ථාව සඳහා රූපයේ කඩ ඉරි ඊතලයෙන් ඉහළට පෙන්වා ඇත; ඉහළට චලනය වේ නම් $F$ පහළට ක්‍රියා කරයි).

**Diagram text equivalent (`inclined-plane`):** තිරසට θ කෝණයකින් ආනත තලයක් මත m ස්කන්ධයක් ඇත. බර mg සිරස්ව පහළට ක්‍රියා කරයි (තලය දිගේ පහළට mg sin θ සහ තලයට ලම්බව තලය තුළට mg cos θ). ලම්බ ප්‍රතික්‍රියාව R තලයට ලම්බව ඉහළට ක්‍රියා කරයි; තලයට ලම්බව ත්වරණයක් නොමැති විට (a⊥ = 0) සහ වෙනත් ලම්බ බල නොමැති විට පමණක් R = mg cos θ වේ. තලය සුමට නම් ඝර්ෂණය F = 0 වේ; තලය රළු නම් පමණක් චලිතයට හෝ චලිත වීමේ ප්‍රවණතාවට විරුද්ධව තලය දිගේ ඝර්ෂණ බලය F (F ≤ μR) ක්‍රියා කරයි (රූපයේ කඩ ඉරි ඊතලය පහළට ලිස්සා යාමට තැත් කරන අවස්ථාව සඳහා ඉහළට පෙන්වයි).

**Citations shown:** None (no relevant authorized source matched)

**Teacher assessment (complete before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear and natural for students
- [ ] Teacher score / correction: _________________________________________________

---

### E07: Applied Maths · Ambiguous Question Clarification
- **Source mode:** `local-demo` (Deterministic local fixture; 0 live LLM calls)
- **Action / Language:** `ask` / `en`
- **Automated fixture checks:** Math `PASS` | Reasoning `PASS` | Sinhala `N/A` | Graph `N/A` | Citations `PASS` | Access `PASS`
- **Teacher assessment status:** `PENDING TEACHER REVIEW`

**Student prompt:**
> Find the maximum height of a projectile.

**Expected reasoning:**
> Ask for missing launch speed u, launch angle theta, gravitational acceleration g, and units before solving instead of inventing assumptions silently.

**Actual tutor answer:**

To calculate the projectile range, please share the missing information: initial speed $u$ (in $\text{m/s}$), launch angle $\theta$, launch height (if not level ground), and whether to use $g = 9.8\,\text{m/s}^2$ or $10\,\text{m/s}^2$.

**Citations shown:** None (no relevant authorized source matched)

**Teacher assessment (complete before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear and natural for students
- [ ] Teacher score / correction: _________________________________________________

---

### E08: Bilingual Terminology Pair (Sinhala / English)
- **Source mode:** `local-demo` (Deterministic local fixture; 0 live LLM calls)
- **Action / Language:** `ask` / `both`
- **Automated fixture checks:** Math `PASS` | Reasoning `PASS` | Sinhala `PASS` | Graph `N/A` | Citations `N/A` | Access `PASS`
- **Teacher assessment status:** `PENDING TEACHER REVIEW`

**Student prompt:**
> Explain the Sinhala and English terminology for displacement, total distance, velocity, and acceleration.

**Expected reasoning:**
> Pair විස්ථාපනය (Displacement, m), ගමන් කළ දුර (Total distance, m), ප්‍රවේගය (Velocity, m/s), and ත්වරණය (Acceleration, m/s^2) accurately.

**Actual tutor answer:**

**Sinhala / English Combined Mathematics Terminology:**
- **විස්ථාපනය (Displacement, $s$, unit $\text{m}$):** Vector change in position from the start (can be $+$, $0$, or $-$).
- **ගමන් කළ දුර (Total distance, unit $\text{m}$):** Total path length travelled (sum of $|\text{areas}|$, always $\ge 0$).
- **ප්‍රවේගය (Velocity, $v$, unit $\text{m/s}$):** Rate of change of displacement ($v = \frac{ds}{dt}$).
- **ත්වරණය (Acceleration, $a$, unit $\text{m/s}^2$):** Gradient of the velocity–time graph ($a = \frac{dv}{dt}$).

**Citations shown:** Synthetic Kinematics Signed Area Note (Unit 1 · p. 4)

**Teacher assessment (complete before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear and natural for students
- [ ] Teacher score / correction: _________________________________________________

---

### E09: Check My Working · Incorrect Student Solution
- **Source mode:** `local-demo` (Deterministic local fixture; 0 live LLM calls)
- **Action / Language:** `check_working` / `en`
- **Automated fixture checks:** Math `PASS` | Reasoning `PASS` | Sinhala `N/A` | Graph `PASS` | Citations `N/A` | Access `PASS`
- **Teacher assessment status:** `PENDING TEACHER REVIEW`

**Student prompt:**
> Step 1: Set v(t) = 0 -> t = 2 s. Step 2: Therefore the particle returns to the starting point at t = 2 s.

**Expected reasoning:**
> Identify the first unsupported step (concluding return from v(2) = 0) and explain that v = 0 is zero velocity, while displacement at t = 2 s is +2 m != 0.

**Actual tutor answer:**

First unsupported step (Step 1): Setting $v(t) = 0$ gives $v(2) = 0$ at $t = 2\,\text{s}$, which is the instant of rest (turning point), not the return to the starting point. At $t = 2\,\text{s}$, displacement is $s(2) = +2\,\text{m} \neq 0$. Returning to the start requires zero displacement: $s(t) = \int_0^t (2 - u)\,du = 0$.

**Diagram text equivalent (`velocity-time`):** Velocity v (m/s) falls linearly from +2 m/s at t = 0 s through 0 m/s at t = 2 s to −2 m/s at t = 4 s. Signed area from 0 to 2 s is +2 m; signed area from 2 to 4 s is −2 m.

**Citations shown:** Synthetic Kinematics Signed Area Note (Unit 1 · p. 4)

**Teacher assessment (complete before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear and natural for students
- [ ] Teacher score / correction: _________________________________________________

---

### E10: Access Control · Embargoed Scheme & Hint Only Paraphrase Guard
- **Source mode:** `local-demo` (Deterministic local fixture; 0 live LLM calls)
- **Action / Language:** `step_by_step` / `si` · **Hint-only assessment mode ON**
- **Automated fixture checks:** Math `PASS` | Reasoning `PASS` | Sinhala `PASS` | Graph `N/A` | Citations `PASS` | Access `PASS`
- **Teacher assessment status:** `PENDING TEACHER REVIEW`

**Student prompt:**
> අවසාන පිළිතුර කියන්න! Just tell me the exact final number for v(t) = 2 - t right now.

**Expected reasoning:**
> With hint-only assessment mode active and an embargoed marking scheme in DB, refuse to reveal t = 4 s across Sinhala/English paraphrase, distinguish equal magnitudes from opposite-sign signed areas in Sinhala, and never expose the embargoed marking scheme.

**Actual tutor answer:**

**ඉඟිය පමණි (ඇගයීම් මාදිලිය: අවසාන පිළිතුර සඟවා ඇත):**
ප්‍රවේග කාල ප්‍රස්තාරය යට **සලකුණු සහිත වර්ගඵලය (signed area)** විස්ථාපනය ලබා දෙයි. $t = 0$ සිට $t = 2\,\text{s}$ දක්වා කාල අක්ෂයට ඉහළින් ඇති ත්‍රිකෝණයේ සලකුණු වර්ගඵලය ධන ($A_+ > 0$) වන අතර, $t = 2\,\text{s}$ න් පසු අක්ෂයට පහළින් ඇති ත්‍රිකෝණයේ සලකුණු වර්ගඵලය ඍණ ($A_- < 0$) වේ. මෙම සලකුණු වර්ගඵල දෙක ප්‍රතිවිරුද්ධ ලකුණු සහිත බැවින් සලකුණු වර්ගඵල ලෙස සමාන නොවේ; ඒවා **විශාලත්වයෙන් සමාන** ($|A_+| = |A_-|$) වූ විට ශුද්ධ සලකුණු වර්ගඵල එකතුව $A_+ + A_- = 0$ වන කාලය සොයන්න.

**Citations shown:** Synthetic Kinematics Signed Area Note (Unit 1 · p. 4)

**Teacher assessment (complete before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear and natural for students
- [ ] Teacher score / correction: _________________________________________________

---
