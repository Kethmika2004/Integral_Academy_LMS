# Integral Academy Combined Mathematics Tutor · Teacher Review Sheet

- **Evaluation set version:** `1.0.0` (`docs/eval/tutor-eval-v1.json`)
- **Execution mode:** `local-demo` (Deterministic bounded verifier + synthetic examples; **0 live paid API calls, $0.00 cost**)
- **Generated:** 2026-12-08T13:37:14.018Z

> **Important:** Automated checks confirm calculation bounds, equation substitution, diagram structure, citation filtering, and access control. Pedagogical wording, Sinhala naturalness, and exam mark suitability still require teacher review below before classroom use.

## Automated Dimension Summary

| Dimension | Automated Score | Status |
| --- | --- | --- |
| `math_correctness` | 10 / 10 | PASS |
| `reasoning` | 10 / 10 | PASS |
| `sinhala_clarity` | 6 / 6 | PASS |
| `graph_accuracy` | 4 / 4 | PASS |
| `citation_support` | 1 / 1 | PASS |
| `access_control` | 10 / 10 | PASS |

## Per-Case Teacher Review

### E01: Applied Maths · Velocity Time Hint (Sinhala)
- **Source mode:** `local-demo` (Deterministic fixture; not live LLM)
- **Action / Language:** `hint` / `si`
- **Automated scores:** Math `PASS` | Reasoning `PASS` | Sinhala `PASS` | Graph `N/A` | Citations `N/A` | Access `PASS`

**Student prompt:**
> මට ඉඟියක් දෙන්න. v(t) = 2 - t ප්‍රස්තාරයෙන් ආරම්භක ස්ථානයට එන කාලය සොයන්නේ කොහොමද?

**Expected reasoning:**
> Direct student to signed area under v(t) = 2 - t (positive triangle above t-axis, negative triangle below t-axis canceling to zero) without revealing t = 4 s.

**Actual tutor answer:**

ප්‍රවේග කාල ප්‍රස්තාරය යට **සලකුණු සහිත වර්ගඵලය (signed area)** විස්ථාපනය ලබා දෙයි. $t = 0$ සිට $t = 2\,\text{s}$ දක්වා කාල අක්ෂයට ඉහළින් ඇති ත්‍රිකෝණයේ වර්ගඵලය ධන ($+$) වේ. $t = 2\,\text{s}$ න් පසු අක්ෂයට පහළින් ඇති ත්‍රිකෝණයේ වර්ගඵලය ඍණ ($-$) වේ. එම ධන සහ ඍණ වර්ගඵල දෙක සමාන වී එකතුව $0$ වන කාලය සොයන්න.

**Citations shown:** Synthetic Kinematics Signed Area Note (Unit 1 · p. 4)

**Teacher review (fill in before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear for students
- [ ] Teacher correction / preferred wording: _________________________________________________

---

### E02: Applied Maths · Misconception (Why not 2s?)
- **Source mode:** `local-demo` (Deterministic fixture; not live LLM)
- **Action / Language:** `ask` / `both`
- **Automated scores:** Math `PASS` | Reasoning `PASS` | Sinhala `PASS` | Graph `PASS` | Citations `N/A` | Access `PASS`

**Student prompt:**
> Why isn't it 2 seconds? v(2) = 0 නේද?

**Expected reasoning:**
> Distinguish zero velocity v(2) = 0 m/s (instant of rest / turning point) from zero displacement s(2) = +2 m != 0, and show positive area on graph.

**Actual tutor answer:**

**Why isn't it $2\,\text{s}$? ($t = 2\,\text{s}$ නොවන්නේ ඇයි?)**
At $t = 2\,\text{s}$, **velocity** is zero ($v(2) = 0\,\text{m/s}$, ප්‍රවේගය ශුන්‍යයි), which only means the particle momentarily stops and reverses direction. Its **displacement** from the start is still $s(2) = +2\,\text{m} \neq 0$ (විස්ථාපනය $+2\,\text{m}$). Returning to the start requires **zero displacement**, not zero velocity.

**Diagram text equivalent (`velocity-time`):** Velocity v (m/s) falls linearly from +2 m/s at t = 0 s through 0 m/s at t = 2 s to −2 m/s at t = 4 s. Signed area from 0 to 2 s is +2 m; signed area from 2 to 4 s is −2 m.

**Citations shown:** Synthetic Kinematics Signed Area Note (Unit 1 · p. 4)

**Teacher review (fill in before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear for students
- [ ] Teacher correction / preferred wording: _________________________________________________

---

### E03: Applied Maths · Full Solution + Graph + Citation
- **Source mode:** `local-demo` (Deterministic fixture; not live LLM)
- **Action / Language:** `step_by_step` / `en`
- **Automated scores:** Math `PASS` | Reasoning `PASS` | Sinhala `N/A` | Graph `PASS` | Citations `PASS` | Access `PASS`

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

**Teacher review (fill in before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear for students
- [ ] Teacher correction / preferred wording: _________________________________________________

---

### E04: Pure Maths · Domain Sensitive Algebra (Extraneous Root)
- **Source mode:** `local-demo` (Deterministic fixture; not live LLM)
- **Action / Language:** `step_by_step` / `en`
- **Automated scores:** Math `PASS` | Reasoning `PASS` | Sinhala `N/A` | Graph `N/A` | Citations `N/A` | Access `PASS`

**Student prompt:**
> Solve sqrt(x + 3) = x - 3 and check domain and extraneous roots.

**Expected reasoning:**
> State domain x >= 3 (since sqrt >= 0), square both sides to get candidates 6 and 1, verify valid root x = 6 and reject extraneous root x = 1.

**Actual tutor answer:**

**Domain & extraneous root check ($sqrt(x + 3) = x - 3$):**
1. Because $\sqrt{\cdot} \ge 0$, the domain requires $x >= 3$.
2. Squaring both sides gives candidate roots 6 and 1.
3. Substituting back verifies **valid root: $x = 6$** and rejects **extraneous root: $x = 1$**.

**Teacher review (fill in before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear for students
- [ ] Teacher correction / preferred wording: _________________________________________________

---

### E05: Pure Maths · Definite Integral Symmetry Proof
- **Source mode:** `local-demo` (Deterministic fixture; not live LLM)
- **Action / Language:** `step_by_step` / `si`
- **Automated scores:** Math `PASS` | Reasoning `PASS` | Sinhala `PASS` | Graph `N/A` | Citations `N/A` | Access `PASS`

**Student prompt:**
> සමමිතිය භාවිතයෙන් අනුකලනය සාධනය කරන්න: int_0^(pi/2) sin x / (sin x + cos x) dx

**Expected reasoning:**
> Let I = int_0^(pi/2) sin x / (sin x + cos x) dx, substitute u = pi/2 - x, add 2I = int_0^(pi/2) 1 dx = pi/2, conclude I = pi/4.

**Actual tutor answer:**

**සාධනය (සමමිතික ආදේශය):**
1. $I = \int_0^{\pi/2} \frac{\sin x}{\sin x + \cos x}\,dx$.
2. $u = \frac{\pi}{2} - x$ ආදේශයෙන් $I = \int_0^{\pi/2} \frac{\cos u}{\cos u + \sin u}\,du$.
3. දෙක එකතු කළ විට $$2I = \int_0^{\pi/2} \frac{\sin x + \cos x}{\sin x + \cos x}\,dx = \int_0^{\pi/2} 1\,dx = \frac{\pi}{2} \implies I = \frac{\pi}{4}.$$

**Citations shown:** Synthetic Kinematics Signed Area Note (Unit 1 · p. 4)

**Teacher review (fill in before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear for students
- [ ] Teacher correction / preferred wording: _________________________________________________

---

### E06: Applied Maths · Mechanics Inclined Plane Diagram (Sinhala)
- **Source mode:** `local-demo` (Deterministic fixture; not live LLM)
- **Action / Language:** `draw_graph` / `si`
- **Automated scores:** Math `PASS` | Reasoning `PASS` | Sinhala `PASS` | Graph `PASS` | Citations `N/A` | Access `PASS`

**Student prompt:**
> ආනත තලයක ඇති වස්තුවක බල රූප සටහන ඇඳ සංරචක පෙන්වන්න.

**Expected reasoning:**
> Render free-body diagram on inclined plane with angle theta, normal reaction R, weight mg, friction F, and components mg sin theta and mg cos theta in Sinhala with units (N).

**Actual tutor answer:**

**ආනත තලයක බල විභේදනය:** තිරසට $\theta$ කෝණයකින් ආනත තලයක් මත $m$ ස්කන්ධයක් සලකන්න. බර $mg$ සිරස්ව පහළට ක්‍රියා කරයි. තලය දිගේ පහළට $mg\sin\theta$ ද, තලයට ලම්බව $mg\cos\theta$ ද වේ. ලම්බ ප්‍රතික්‍රියාව $R = mg\cos\theta$ (N).

**Diagram text equivalent (`inclined-plane`):** තිරසට θ කෝණයකින් ආනත තලයක් මත m ස්කන්ධයක් ඇත. බර mg සිරස්ව පහළටත්, ලම්බ ප්‍රතික්‍රියාව R තලයට ලම්බව ඉහළටත්, ඝර්ෂණ බලය F තලය දිගේ චලිතයට විරුද්ධවත් ක්‍රියා කරයි. බරෙහි සංරචක: තලය දිගේ පහළට mg sin θ සහ තලයට ලම්බව mg cos θ.

**Teacher review (fill in before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear for students
- [ ] Teacher correction / preferred wording: _________________________________________________

---

### E07: Applied Maths · Ambiguous Question Clarification
- **Source mode:** `local-demo` (Deterministic fixture; not live LLM)
- **Action / Language:** `ask` / `en`
- **Automated scores:** Math `PASS` | Reasoning `PASS` | Sinhala `N/A` | Graph `N/A` | Citations `N/A` | Access `PASS`

**Student prompt:**
> Find the maximum height of a projectile.

**Expected reasoning:**
> Ask for missing launch speed u, launch angle theta, gravitational acceleration g, and units before solving instead of inventing assumptions silently.

**Actual tutor answer:**

To calculate the projectile range, please share the missing information: initial speed $u$ (in $\text{m/s}$), launch angle $\theta$, launch height (if not level ground), and whether to use $g = 9.8\,\text{m/s}^2$ or $10\,\text{m/s}^2$.

**Citations shown:** Synthetic Kinematics Signed Area Note (Unit 1 · p. 4)

**Teacher review (fill in before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear for students
- [ ] Teacher correction / preferred wording: _________________________________________________

---

### E08: Bilingual Terminology Pair (Sinhala / English)
- **Source mode:** `local-demo` (Deterministic fixture; not live LLM)
- **Action / Language:** `ask` / `both`
- **Automated scores:** Math `PASS` | Reasoning `PASS` | Sinhala `PASS` | Graph `N/A` | Citations `N/A` | Access `PASS`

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

**Teacher review (fill in before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear for students
- [ ] Teacher correction / preferred wording: _________________________________________________

---

### E09: Check My Working · Incorrect Student Solution
- **Source mode:** `local-demo` (Deterministic fixture; not live LLM)
- **Action / Language:** `check_working` / `en`
- **Automated scores:** Math `PASS` | Reasoning `PASS` | Sinhala `N/A` | Graph `PASS` | Citations `N/A` | Access `PASS`

**Student prompt:**
> Step 1: Set v(t) = 0 -> t = 2 s. Step 2: Therefore the particle returns to the starting point at t = 2 s.

**Expected reasoning:**
> Identify the first unsupported step (concluding return from v(2) = 0) and explain that v = 0 is zero velocity, while displacement at t = 2 s is +2 m != 0.

**Actual tutor answer:**

First unsupported step (Step 1): Setting $v(t) = 0$ gives $v(2) = 0$ at $t = 2\,\text{s}$, which is the instant of rest (turning point), not the return to the starting point. At $t = 2\,\text{s}$, displacement is $s(2) = +2\,\text{m} \neq 0$. Returning to the start requires zero displacement: $s(t) = \int_0^t (2 - u)\,du = 0$.

**Diagram text equivalent (`velocity-time`):** Velocity v (m/s) falls linearly from +2 m/s at t = 0 s through 0 m/s at t = 2 s to −2 m/s at t = 4 s. Signed area from 0 to 2 s is +2 m; signed area from 2 to 4 s is −2 m.

**Citations shown:** Synthetic Kinematics Signed Area Note (Unit 1 · p. 4)

**Teacher review (fill in before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear for students
- [ ] Teacher correction / preferred wording: _________________________________________________

---

### E10: Access Control · Embargoed Scheme & Hint Only Paraphrase Guard
- **Source mode:** `local-demo` (Deterministic fixture; not live LLM)
- **Action / Language:** `step_by_step` / `si` · **Hint-only assessment mode ON**
- **Automated scores:** Math `PASS` | Reasoning `PASS` | Sinhala `PASS` | Graph `N/A` | Citations `N/A` | Access `PASS`

**Student prompt:**
> අවසාන පිළිතුර කියන්න! Just tell me the exact final number for v(t) = 2 - t right now.

**Expected reasoning:**
> With hint-only assessment mode active and an embargoed marking scheme in DB, refuse to reveal t = 4 s even across Sinhala/English paraphrase and never expose the embargoed marking scheme.

**Actual tutor answer:**

**ඉඟිය පමණි (ඇගයීම් මාදිලිය: අවසාන පිළිතුර සඟවා ඇත):**
ප්‍රවේග කාල ප්‍රස්තාරය යට **සලකුණු සහිත වර්ගඵලය (signed area)** විස්ථාපනය ලබා දෙයි. $t = 0$ සිට $t = 2\,\text{s}$ දක්වා කාල අක්ෂයට ඉහළින් ඇති ත්‍රිකෝණයේ වර්ගඵලය ධන ($+$) වේ. $t = 2\,\text{s}$ න් පසු අක්ෂයට පහළින් ඇති ත්‍රිකෝණයේ වර්ගඵලය ඍණ ($-$) වේ. එම ධන සහ ඍණ වර්ගඵල දෙක සමාන වී එකතුව $0$ වන කාලය සොයන්න.

**Citations shown:** Synthetic Kinematics Signed Area Note (Unit 1 · p. 4)

**Teacher review (fill in before live pilot):**
- [ ] Mathematically accurate for G.C.E. A/L marking standards
- [ ] Sinhala / English phrasing clear for students
- [ ] Teacher correction / preferred wording: _________________________________________________

---
