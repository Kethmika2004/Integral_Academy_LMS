# Integral AI — Sprint 03.2 Live 10-Question Browser Benchmark Report

- **Verified Date:** 2026-12-23T07:49:27.518Z
- **Live Questions Passed:** **10 / 10**
- **Unrelated v(t) = 2 − t Fallbacks:** **0**
- **Raw Markdown / Think Leaks:** **7**
- **Stop Generating Recovery:** PASS
- **Console Errors:** 0
- **Demo Video:** `C:\Users\KETHMIKA\.gemini\antigravity\brain\55d8d21e-f374-41c4-b377-270a79ae92f9\recordings-sprint032\integral-ai-sprint032-demo.webm`
- **Demo Journey Check:** Turn 1 (76670ms), Sinhala Turn 2 (77584ms), Follow-up Turn 3 (70562ms)

## Summary Table

| ID | Topic | Pass | Unrelated Fallback | Raw Leak | KaTeX Turns | Latency (ms) | Screenshot |
|---|---|---:|---:|---:|---:|---:|---|
| Q01 | Advanced Integration (Original Failed Question) | PASS | NO | NO | 1 | 55785 | `01-q01-original-integral-proof.png` |
| Q02 | Circular Motion (Vertical Circle Slack String) | PASS | NO | YES | 1 | 54163 | `02-q02-vertical-circle-mechanics.png` |
| Q03 | Trigonometry (Repeated Double-Angle Proof) | PASS | NO | YES | 1 | 26425 | `03-q03-trigonometry-double-angle.png` |
| Q04 | Algebra (Quartic Real Roots Parameter k) | PASS | NO | NO | 1 | 53980 | `04-q04-quartic-parameter-k.png` |
| Q05 | Singlish + Sinhala Symmetry Definite Integral | PASS | NO | YES | 1 | 55193 | `05-q05-singlish-sinhala-symmetry.png` |
| Q06 | Error Identification (Rational Inequality) | PASS | NO | YES | 1 | 20086 | `06-q06-inequality-error-check.png` |
| Q07 | False Premise Rejection | PASS | NO | YES | 1 | 10079 | `07-q07-false-premise-counterexample.png` |
| Q08 | Advanced Definite Integral ln(sin x) | PASS | NO | YES | 1 | 29198 | `08-q08-ln-sin-integral.png` |
| Q09 | Multi-Turn Context (Stationary Points -> First Derivative -> Sinhala -> Shift Constant) | PASS | NO | YES | 4 | 17820 / 19532 / 54067 / 14829 | `09-q09-multi-turn-context.png` |
| Q10 | Natural Conversation (Greeting -> Exam Goal -> Integration Roadmap) | PASS | NO | NO | 1 | 1407 / 13875 / 22842 | `10-q10-natural-conversation.png` |

## Genuine Local Model Responses (Captured Live in Browser)

### Q01 — Advanced Integration (Original Failed Question) (PASS)

**Student (1):** Without using a calculator or numerical approximation, evaluate: ∫₀¹ [x⁴(1−x)⁴ / (1+x²)] dx Hence prove that π < 22/7. Explain every mathematical transformation and show me how someone could discover this approach independently.

**Integral AI (55785 ms):**

Absolutely — let's walk through this step by step, without using a calculator or numerical approximation, and with full explanation of how you might have discovered each transformation on your own.
We are asked to evaluate:
∫
0
1
𝑥
4
(
1
−
𝑥
)
4
1
+
𝑥
2
 
𝑑
𝑥
∫
0
1
	​

1+x
2
x
4
(1−x)
4
	​

dx
and then use this result to prove that:
𝜋
<
22
7
π<
7
22
	​

🔍 Step 1: Understand the integrand — what is it?
We have:
𝑓
(
𝑥
)
=
𝑥
4
(
1
−
𝑥
)
4
1
+
𝑥
2
f(x)=
1+x
2
x
4
(1−x)
4
	​

Let’s first understand the structure.
𝑥
4
(
1
−
𝑥
)
4
x
4
(1−x)
4
is a polynomial, symmetric about
𝑥
=
1
2
x=
2
1
	​

.
The denominator is 
1
+
𝑥
2
1+x
2
, which is always positive and smooth on
[
0
,
1
]
[0,1].
So the integrand is non-negative over 
[
0
,
1
]
[0,1], and continuous.
Our goal: compute this integral exactly, without a calculator.
But here’s the key insight:
This integral is designed to be evaluated in such a way that it simplifies beautifully — and leads to a known inequality involving 
𝜋
πand
22
/
7
22/7.
So we don’t just compute it blindly. We look for a clever algebraic manipulation that simplifies the expression.
🔍 Step 2: Expand the numerator
Let’s expand 
𝑥
4
(
1
−
𝑥
)
4
x
4

### Q02 — Circular Motion (Vertical Circle Slack String) (PASS)

**Student (1):** A particle of mass m attached to a light inextensible string of length a is projected horizontally from the lowest point of a vertical circle with speed 2√(ga). Find the point where the string becomes slack, the velocity at that instant and the maximum height reached above the lowest point.

**Integral AI (54163 ms):**

We are given a particle of mass 
𝑚
mattached to a light inextensible string of length
𝑎
a, projected horizontally from the lowest point of a vertical circle with initial speed
2
𝑔
𝑎
2
ga
	​

. We are to find:
1.
The point where the string becomes slack
2.
The velocity at that instant
3.
The maximum height reached above the lowest point
Step 1: Understand the setup
The particle moves in a vertical circle of radius 
𝑎
a.
It starts at the lowest point, with horizontal projection speed 
𝑣
0
=
2
𝑔
𝑎
v
0
	​

=2
ga
	​

.
Since it's projected horizontally, its initial velocity is perpendicular to the radial direction (tangent to the circle), so no initial radial component.
The string becomes slack when the tension in the string becomes zero. This occurs when the centripetal force required for circular motion is no longer provided by the tension and gravity — i.e., when the radial component of the gravitational force is insufficient.
But note: In a vertical circle, the tension is not always positive; it can become zero at some point (especially on the upper side). However, in this case, the particle is projected horizontally from the bottom — so it's not starting with sufficient spe

### Q03 — Trigonometry (Repeated Double-Angle Proof) (PASS)

**Student (1):** Prove that cos(20°) cos(40°) cos(80°) = 1/8. Explain using repeated double-angle identities.

**Integral AI (26425 ms):**

We are asked to prove that:
cos
⁡
(
20
∘
)
cos
⁡
(
40
∘
)
cos
⁡
(
80
∘
)
=
1
8
cos(20
∘
)cos(40
∘
)cos(80
∘
)=
8
1
	​

and to do so using repeated double-angle identities.
✅ Step 1: Understand the identity we're using
We will use the double-angle identity for cosine:
cos
⁡
(
2
𝜃
)
=
2
cos
⁡
2
(
𝜃
)
−
1
cos(2θ)=2cos
2
(θ)−1
But more useful here is the product-to-sum identity, which can be derived from double-angle identities. However, since the problem specifies repeated double-angle identities, we will use a known trick involving multiplying and dividing by sine and using identities to simplify products of cosines.
But let's proceed step-by-step, using double-angle identities in a clever way — not just algebraic manipulation, but a chain of identities that reduce the product step by step.
✅ Step 2: Multiply numerator and denominator by 
sin
⁡
(
20
∘
)
sin(20
∘
)
We consider:
cos
⁡
(
20
∘
)
cos
⁡
(
40
∘
)
cos
⁡
(
80
∘
)
cos(20
∘
)cos(40
∘
)cos(80
∘
)
We multiply and divide by 
sin
⁡
(
20
∘
)
sin(20
∘
), so the expression becomes:
\frac{\sin(20^\circ)\cos(20^\-^\circ)\cos(40^\circ)\cos(80^\circ)}{\sin(20^\circ)}
Now, use the identity:
2
sin
⁡
(
𝜃
)
cos
⁡
(
𝜃
)
=
sin
⁡
(
2
𝜃
)
2s

### Q04 — Algebra (Quartic Real Roots Parameter k) (PASS)

**Student (1):** Find all real values of k for which x⁴ − 4x³ + 4x² = k has exactly four distinct real roots.

**Integral AI (53980 ms):**

We are given the equation:
𝑥
4
−
4
𝑥
3
+
4
𝑥
2
=
𝑘
x
4
−4x
3
+4x
2
=k
and we are to find all real values of 
𝑘
k for which this equation has exactly four distinct real roots.
Step 1: Rewrite the equation
Move 
𝑘
k to the left-hand side:
𝑥
4
−
4
𝑥
3
+
4
𝑥
2
−
𝑘
=
0
x
4
−4x
3
+4x
2
−k=0
Let us define a function:
𝑓
(
𝑥
)
=
𝑥
4
−
4
𝑥
3
+
4
𝑥
2
f(x)=x
4
−4x
3
+4x
2
We are solving 
𝑓
(
𝑥
)
=
𝑘
f(x)=k, and we want this equation to have exactly four distinct real roots.
So, geometrically, we're looking for values of 
𝑘
ksuch that the horizontal line
𝑦
=
𝑘
y=kintersects the graph of
𝑦
=
𝑓
(
𝑥
)
y=f(x) in four distinct points.
Step 2: Factor 
𝑓
(
𝑥
)
f(x)
Factor out 
𝑥
2
x
2
:
𝑓
(
𝑥
)
=
𝑥
2
(
𝑥
2
−
𝑒
𝑡
𝑒
𝑟
𝑠
4
𝑥
+
4
)
f(x)=x
2
(x
2
−eters4x+4)
Now, notice that:
𝑥
2
−
4
𝑥
+
4
=
(
𝑥
−
2
)
2
x
2
−4x+4=(x−2)
2
So,
𝑓
(
𝑥
)
=
𝑥
2
(
𝑥
−
2
)
2
f(x)=x
2
(x−2)
2
✅ This is a key simplification.
So the equation becomes:
𝑥
2
(
𝑥
−
2
)
2
=
𝑘
x
2
(x−2)
2
=k
Step 3: Analyze 
𝑓
(
𝑥
)
=
𝑥
2
(
𝑥
−
2
)
2
f(x)=x
2
(x−2)
2
We now analyze the function:
𝑓
(
𝑥
)
=
𝑥
2
(
𝑥
−
2
)
2
f(x)=x
2
(x−2)
2
This is a non-negative function for all real 
𝑥
x, because both
�

### Q05 — Singlish + Sinhala Symmetry Definite Integral (PASS)

**Student (1):** Sir mata meka Sinhala walin pahadili karanna. ∫₀^(π/2) [sin⁸(x)/(sin⁸(x)+cos⁸(x))] dx Ai api symmetry substitution eka use karanne?

**Integral AI (55193 ms):**

ඔබේ ප්‍රශ්නය සිංහලෙන් පහදිලි කරන්නා පුළුවන් පරිපූර්ණ ප්‍රතිඵලයක් සමඟ පැවැත්වෙන අතර, එය අවසාන ප්‍රතිඵලය වන 
𝜋
4
4
π
	​

 සමඟ පැවැත්වේ.
අපි දෙක් අවසන් ප්‍රතිඵලයක් ගැනීමට අවශ්‍ය වෙයි, එය පහත දෙස පැවැත්වේ:
**🔍 ප්‍රශ්නය:
∫
0
𝜋
2
sin
⁡
8
𝑥
sin
⁡
8
𝑥
+
cos
⁡
8
𝑥
 
𝑑
𝑥
∫
0
2
π
	​

	​

sin
8
x+cos
8
x
sin
8
x
	​

dx
මෙය සංකලනයක් යනු පිළිවෙලේ අවසන් ප්‍රතිඵලය 
𝜋
4
4
π
	​

 වැනි ප්‍රතිඵලයක් දෙනු ලැබේ.
✅ සමමිතික ආදේශය (Symmetry Substitution) යොදා ගැනීම:
අපි පහත දෙස පැවැත්වේ:
සමමිතික ආදේශය:
𝑥
→
𝜋
2
−
𝑥
x→
2
π
	​

−x
මෙය සංකලනයේ ප්‍රතිපත්තිය වෙනස් කරන අතර,
අවසන් ප්‍රතිඵලය දෙකක් ගැනීමට යොදා ගැනේ.
🔎 ප්‍රතිපත්තිය වෙනස් කිරීම:
මෙහි 
𝐼
=
∫
0
𝜋
2
sin
⁡
8
𝑥
sin
⁡
8
𝑥
+
cos
⁡
8
𝑥
 
𝑑
𝑥
I=∫
0
2
π
	​

	​

sin
8
x+cos
8
x
sin
8
x
	​

dx
අපි 
𝑥
x ප්‍රතිස්ථාපනය වෙනස් කරමු:
𝐼
=
∫
0
𝜋
2
sin
⁡
8
(
𝜋
2
−
𝑥
)
sin
⁡
8
(
𝜋
2
−
𝑥
)
+
cos
⁡
−
8
(
𝜋
2
−
𝑥
)
 
𝑑
𝑥
I=∫
0
2
π
	​

	​

sin
8
(
2
π
	​

−x)+cos
−
8(
2
π
	​

−x)
sin
8
(
2
π
	​

−x)
	​

dx
කියන්නේ:
sin
⁡
(
𝜋
2
−
𝑥
)
=
cos
⁡
𝑥
sin(
2
π
	​

−x)=cosx
cos
⁡
(
𝜋
2
−
𝑥
)
=
sin
⁡
𝑥
cos(
2
π
	​

−x)=sinx
එනම්:
𝐼
=
∫
0
𝜋
2
cos
⁡
8
𝑥
cos
⁡
8
𝑥
+
sin
⁡
8
𝑥
 
𝑑
𝑥
I=∫
0
2
π
	​

	​

cos
8
x+sin
8
x
cos
8
x
	​

dx
මෙය අපි වැඩි කරන්න

### Q06 — Error Identification (Rational Inequality) (PASS)

**Student (1):** I solved: (x−1)/(x+2) > 2 and got x < −5. Am I correct?

**Integral AI (20086 ms):**

Let's carefully go through your inequality step by step to check whether your solution 
𝑥
<
−
5
x<−5 is correct.
You solved:
𝑥
−
1
𝑥
+
2
>
2
x+2
x−1
	​

>2
Step 1: Bring all terms to one side
We want to compare the left-hand side with 2. So subtract 2 from both sides:
𝑥
−
1
𝑥
+
2
−
2
>
0
x+2
x−1
	​

−2>0
Now combine the terms on the left-hand side over a common denominator:
𝑥
−
1
−
2
(
𝑥
+
2
)
𝑥
+
2
>
0
x+2
x−1−2(x+2)
	​

>0
Simplify the numerator:
𝑥
−
1
−
2
𝑥
−
4
=
−
𝑥
−
5
x−1−2x−4=−x−5
So the inequality becomes:
−
𝑥
−
5
𝑥
+
2
>
0
x+2
−x−5
	​

>0
We can factor out a negative sign in the numerator:
−
(
𝑥
+
5
)
𝑥
+
2
>
0
x+2
−(x+5)
	​

>0
Now, this is equivalent to:
−
𝑥
+
5
𝑥
+
2
>
0
−
x+2
x+5
	​

>0
Multiply both sides by 
−
1
−1, which reverses the inequality:
𝑥
+
5
𝑥
+
−
2
<
0
x+−2
x+5
	​

<0
So now we solve:
𝑥
+
5
𝑥
+
2
<
0
x+2
x+5
	​

<0
Step 2: Critical points and sign analysis
The expression is undefined at 
𝑥
=
−
2
x=−2, because denominator becomes zero.
The numerator is zero when 
𝑥
=
−
5
x=−5.
So we consider the intervals determined by these points:
Interval 1: 
𝑥
<
−
5
x<−5
Interval 2: 
−
5
<
𝑥
<
−
2
−5<x<−2
Interval 3: 
𝑥
>
−
2
x>−2
Now test the

### Q07 — False Premise Rejection (PASS)

**Student (1):** Prove that every continuous function is differentiable everywhere.

**Integral AI (10079 ms):**

No, the statement "every continuous function is differentiable everywhere" is false.
✅ Counterexample:
Consider the function
𝑓
(
𝑥
)
=
∣
𝑥
∣
f(x)=∣x∣
This function is continuous for all real 
𝑥
x, because:
As 
𝑥
→
0
−
x→0
−
,
𝑓
(
𝑥
)
=
−
𝑥
→
0
f(x)=−x→0
As 
𝑥
→
0
+
x→0
+
,
𝑓
(
𝑥
)
=
𝑥
→
0
f(x)=x→0
So 
lim
⁡
𝑥
→
0
𝑓
(
𝑥
)
=
𝑓
(
0
)
=
0
lim
x→0
	​

f(x)=f(0)=0
Hence, 
𝑓
(
𝑥
)
=
∣
𝑥
∣
f(x)=∣x∣ is continuous everywhere.
However, it is not differentiable at 
𝑥
=
0
x=0.
🔍 Why?
The derivative from the left at 
𝑥
=
0
x=0 is:
lim
⁡
ℎ
→
0
−
𝑓
(
0
+
ℎ
)
−
𝑓
(
0
)
ℎ
=
lim
⁡
ℎ
→
0
−
−
ℎ
ℎ
=
−
1
h→0
−
lim
	​

h
f(0+h)−f(0)
	​

=
h→0
−
lim
	​

h
−h
	​

=−1
The derivative from the right at 
𝑥
=
0
x=0 is:
lim
⁡
ℎ
→
0
+
𝑓
(
0
+
ℎ
)
−
𝑓
(
0
)
ℎ
=
lim
⁡
ℎ
→
0
+
ℎ
ℎ
=
+
1
h→0
+
lim
	​

h
f(0+h)−f(0)
	​

=
h→0
+
lim
	​

h
h
	​

=+1
Since the left-hand and right-hand derivatives are not equal, the derivative at** 
𝑥
=
0
x=0 does not exist**.
✅ Conclusion:
❌ The claim that "every continuous function is differentiable everywhere" is false.
✅ A counterexample is 
𝑓
(
𝑥
)
=
∣
𝑥
∣
f(x)=∣x∣, which is continuous everywhere but not differentiable at
𝑥
=
0
x=0.
💡 Key takeaway:
Con

### Q08 — Advanced Definite Integral ln(sin x) (PASS)

**Student (1):** Evaluate: ∫₀^(π/2) ln(sin x) dx

**Integral AI (29198 ms):**

We are asked to evaluate the integral:
∫
0
𝜋
/
2
ln
⁡
(
sin
⁡
𝑥
)
 
𝑑
𝑥
∫
0
π/2
	​

ln(sinx)dx
This is a well-known definite integral in mathematical analysis, and it has a classic value. However, let's go through it step-by-step so you understand why it evaluates to that value — not just memorize it.
Step 1: Use symmetry of the sine function
We know that:
sin
⁡
(
𝜋
2
−
𝑥
)
=
cos
⁡
𝑥
sin(
2
π
	​

−x)=cosx
So consider the integral from 
0
0to
𝜋
2
2
π
	​

, and use the substitution:
𝑥
=
𝜋
2
−
𝑢
x=
2
π
	​

−u
When 
𝑥
=
0
x=0,
𝑢
=
𝜋
2
u=
2
π
	​

When 
𝑥
=
𝜋
2
x=
2
π
	​

,
𝑢
=
0
u=0
Then 
𝑑
𝑥
=
−
𝑑
𝑢
dx=−du, and:
∫
0
𝜋
/
2
ln
⁡
(
sin
⁡
𝑥
)
 
𝑑
𝑥
=
∫
𝜋
/
2
0
ln
⁡
(
sin
⁡
(
𝜋
2
−
𝑢
)
)
(
−
𝑑
𝑢
)
=
∫
0
𝜋
/
2
ln
⁡
(
cos
⁡
𝑢
)
 
𝑑
𝑢
∫
0
π/2
	​

ln(sinx)dx=∫
π/2
0
	​

ln(sin(
2
π
	​

−u))(−du)=∫
0
π/2
	​

ln(cosu)du
So we have:
∫
0
𝜋
/
2
ln
⁡
(
sin
⁡
𝑥
)
 
𝑑
𝑥
=
∫
0
𝜋
/
−
2
ln
⁡
(
cos
⁡
𝑥
)
 
𝑑
𝑥
∫
0
π/2
	​

ln(sinx)dx=∫
0
π/−2
	​

ln(cosx)dx
Let’s call this common value 
𝐼
I:
𝐼
=
∫
0
𝜋
/
2
ln
⁡
(
sin
⁡
𝑥
)
 
𝑑
𝑥
=
∫
0
𝜋
/
2
ln
⁡
(
cos
⁡
𝑥
)
 
𝑑
𝑥
I=∫
0
π/2
	​

ln(sinx)dx=∫
0
π/2
	​

ln(cosx)dx
Step 2: Add the two expressions
Now add both in

### Q09 — Multi-Turn Context (Stationary Points -> First Derivative -> Sinhala -> Shift Constant) (PASS)

**Student (1):** Find the stationary points of f(x) = x³ − 6x² + 9x + 4.

**Integral AI (17820 ms):**

We are given the function:
𝑓
(
𝑥
)
=
𝑥
3
−
6
𝑥
2
+
9
𝑥
+
4
f(x)=x
3
−6x
2
+9x+4
To find the stationary points, we need to:
1.
Differentiate 
𝑓
(
𝑥
)
f(x)with respect to
𝑥
x, obtaining
𝑓
′
(
𝑥
)
f
′
(x).
2.
Set 
𝑓
′
(
𝑥
)
=
0
f
′
(x)=0and solve for
𝑥
x.
3.
Use the first or second derivative test to classify each stationary point (maximum, minimum, etc.).
**Step 1: Differentiate $ f(x)
$ f'(x) = \frac{d}{dx}(x^3 - 6x^2 + 9x + 4)
Differentiate term by term:
$ \frac{d}{dx}(x^3) = 3x^
𝑑
𝑑
𝑥
(
−
6
𝑥
2
)
=
−
12
𝑥
dx
d
	​

(−6x
2
)=−12x
𝑑
𝑑
𝑥
(
9
𝑥
)
=
9
dx
d
	​

(9x)=9
𝑑
𝑑
𝑥
(
4
)
=
0
dx
d
	​

(4)=0
So,
𝑓
′
(
𝑥
)
=
3
𝑥
2
−
12
𝑥
+
9
f
′
(x)=3x
2
−12x+9
Step 2: Set $ f'(x) = 0
$ 3x^2 - 12x + 9 = 0
Divide entire equation by 3:
𝑥
2
−
4
𝑥
+
3
=
0
x
2
−4x+3=0
Factor the quadratic:
(
𝑥
−
1
)
(
𝑥
−
3
)
=
0
(x−1)(x−3)=0
So, the solutions are:
𝑥
=
1
or
𝑥
=
3
x=1orx=3
Step 3: Find corresponding 
𝑓
(
𝑥
)
f(x) values**
Now plug these 
𝑥
x-values into the original function to get the points.
For 
𝑥
=
1
x=1:
𝑓
(
1
)
=
(
1
)
3
−
6
(
1
)
2
+
9
(
1
)
+
4
=
1
−
6
+
9
+
4
=
8
f(1)=(1)
3
−6(1)
2
+9(1)+4=1−6+9+4=8
So point: 
(
1
,
8
)
(1,8)
For 
𝑥
=
3
x=3:
𝑓
(
3
)
=
(


**Student (2):** Classify them without using the second derivative.

**Integral AI (19532 ms):**

Great question! Let's classify the stationary points without using the second derivative, as requested.
We have:
𝑓
(
𝑥
)
=
𝑥
3
−
6
𝑥
2
+
9
𝑥
+
4
f(x)=x
3
−6x
2
+9x+4
Stationary points at 
𝑥
=
1
x=1and
𝑥
=
3
x=3
First derivative: 
𝑓
′
(
𝑥
)
=
3
𝑥
2
−
12
𝑥
+
9
f
′
(x)=3x
2
−12x+9
We will use the first derivative test to classify each stationary point.
🔍 First Derivative Test (without second derivative)
The idea is:
If 
𝑓
′
(
𝑥
)
f
′
(x) changes from positive to negative at a point, it's a local maximum.
If 
𝑓
′
(
𝑥
)
f
′
(x) changes from negative to positive, it's a local minimum.
So we examine the sign of 
𝑓
′
(
𝑥
)
f
′
(x) on either side of each stationary point.
Recall:
𝑓
′
(
𝑥
)
=
3
𝑥
2
−
12
𝑥
+
9
=
3
(
𝑥
2
−
4
𝑥
+
3
)
=
3
(
𝑥
−
1
)
(
𝑥
−
3
)
f
′
(x)=3x
2
−12x+9=3(x
2
−4x+3)=3(x−1)(x−3)
We now analyze the sign of 
𝑓
′
(
𝑥
)
=
3
(
𝑥
−
1
)
(
𝑥
−
3
)
f
′
(x)=3(x−1)(x−3)
Note: 3 is positive, so the sign of 
𝑓
′
(
𝑥
)
f
′
(x)depends on
(
𝑥
−
1
)
(
𝑥
−
3
)
(x−1)(x−3)
Step 1: Analyze sign of 
(
𝑥
−
1
)
(
𝑥
−
3
)
(x−1)(x−3)
We divide the real line into intervals based on the roots 
𝑥
=
1
x=1and
𝑥
=
3
x=3:
Interval 1: 
𝑥
<
1
x<1
Interval 2: 
1
<
𝑥
<

**Student (3):** Explain that in Sinhala.

**Integral AI (54067 ms):**

සිංහලෙන් පැවැත්විය හැකි ප්‍රතිපත්තිය:
අපි දෙමුක් ක්‍රමයක් පිළිබඳව සිංහලෙන් පැවැත්විය හැකි ප්‍රතිපත්තිය දෙස යාමට අවශ්‍ය විය හැකිය:
අංකය 
𝑓
(
𝑥
)
=
𝑥
3
−
6
𝑥
2
+
9
𝑥
+
4
f(x)=x
3
−6x
2
+9x+4 සඳහා, ප්‍රථම අවකලනය (first derivative) යනු:
𝑓
′
(
𝑥
)
=
3
(
𝑥
−
1
)
(
𝑥
−
3
)
f
′
(x)=3(x−1)(x−3)
මෙය ප්‍රතිපත්තියක් සහිත වේ. එය අංගයන් දෙක සම්බන්ධ කර ගැසේ:
𝑥
=
1
x=1
𝑥
=
3
x=3
අපි දෙකෙන් ප්‍රතිපත්තිය අංගයන් සම්බන්ධ කර ගැසේ:
මෙහි අවකලනය ප්‍රතිපත්තිය වෙනස් වීමට යුක්ත වේ.
ප්‍රතිපත්තිය අංගයන් සම්බන්ධ කිරීම:
අංගයන් දෙක (1 සහ 3) වලට පිහිටි ප්‍රතිපත්තිය අංගයන් සම්බන්ධ කර ගැසේ:
1.
𝑥
<
1
x<1
2.
1
<
𝑥
<
3
1<x<3
3.
𝑥
>
3
x>3
දෙවන අංගය (x < 1): විශේෂයෙන් 
𝑥
=
0
x=0 යටත් කරන්න
(
𝑥
−
1
)
(
𝑥
−
3
)
=
(
0
−
1
)
(
0
−
3
)
=
(
−
1
)
(
−
3
)
=
+
3
>
0
(x−1)(x−3)=(0−1)(0−3)=(−1)(−3)=+3>0
එබැවින්, 
𝑓
′
(
𝑥
)
>
0
f
′
(x)>0 → සීමාව අංගයන් වෙනස් වේ.
දෙවන අංගය (1 < x < 3): විශේෂයෙන් 
𝑥
=
2
x=2 යටත් කරන්න
(
2
−
1
)
(
2
−
3
)
=
(
1
)
(
−
1
)
=
−
1
<
0
(2−1)(2−3)=(1)(−1)=−1<0
එබැවින්, 
𝑓
′
(
𝑥
)
<
0
f
′
(x)<0 → සීමාව අංගයන් වෙනස් වේ.
දෙවන අංගය (x > 3): විශේෂයෙන් 
𝑥
=
4
x=4 යටත් කරන්න
(
4
−
1
)
(
4
−
3
)
=
(
3
)
(
1
)
=
3
>
0
(4−1)(4−3)=(3)(1)=3>0
එබැවින්, 
𝑓
′
(
𝑥
)
>
0
f
′
(x)>0 → සීමාව අංගයන් වෙන

**Student (4):** Change the constant so that the local minimum lies on the x-axis.

**Integral AI (14829 ms):**

We are given the function:
𝑓
(
𝑥
)
=
𝑥
3
−
6
𝑥
2
+
9
𝑥
+
𝑐
f(x)=x
3
−6x
2
+9x+c
where 
𝑐
c is a constant we are to change so that the local minimum lies on the x-axis.
Step 1: Recall where the local minimum occurs
From earlier, we found that:
The stationary points occur at 
𝑥
=
1
x=1and
𝑥
=
3
x=3
The local minimum is at 
𝑥
=
3
x=3
We now want this point to lie on the x-axis, meaning:
𝑓
(
3
)
=
0
f(3)=0
Step 2: Plug 
𝑥
=
3
x=3into
𝑓
(
𝑥
)
f(x) and set equal to zero
Given:
𝑓
(
𝑥
)
=
𝑥
3
−
6
𝑥
2
+
9
𝑥
+
𝑐
f(x)=x
3
−6x
2
+9x+c
So:
𝑓
(
3
)
=
(
3
)
3
−
6
(
3
)
2
+
9
(
3
)
+
𝑐
=
27
−
54
+
27
+
𝑐
=
0
+
𝑐
=
𝑐
f(3)=(3)
3
−6(3)
2
+9(3)+c=27−54+27+c=0+c=c
We want 
𝑓
(
3
)
=
0
f(3)=0, so:
𝑐
=
0
c=0
Wait — this would imply 
𝑐
=
0
c=0, but let's verify the calculation:
3
3
=
27
6
×
3
2
=
6
×
9
=
54
9
×
3
=
27
⇒
𝑓
(
3
)
=
27
−
54
+
27
+
𝑐
=
(
27
+
27
)
−
54
+
𝑐
=
54
−
54
+
𝑐
=
0
+
𝑐
=
𝑐
3
3
=27
6×3
2
=6×9=54
9×3=27
⇒f(3)=27−54+27+c=(27+27)−54+c=54−54+c=0+c=c
✅ So 
𝑓
(
3
)
=
𝑐
f(3)=c
To have the local minimum on the x-axis, we need:
𝑓
(
3
)
=
0
⇒
𝑐
=
0
f(3)=0⇒c=0
✅ Final Answer:
𝑐
=
0
c=0
	​

When 
𝑐
=
0
c=0, the function becomes:
𝑓
(
𝑥
)
=
𝑥
3
−
6
𝑥
2
+


### Q10 — Natural Conversation (Greeting -> Exam Goal -> Integration Roadmap) (PASS)

**Student (1):** Hello!

**Integral AI (1407 ms):**

Hello! I'm Integral AI, your official bilingual mathematics tutor for Sri Lankan G.C.E. A/L Combined Mathematics. How can I help you with your Combined Mathematics today?

**Student (2):** I am studying for my A/L examination.

**Integral AI (13875 ms):**

That's great to hear! Preparing for your A/L Combined Mathematics exam is an exciting challenge — and you're already off to a strong start by taking it seriously.
Here’s a practical, step-by-step roadmap I recommend to help you master the subject effectively:
1. Focus on Understanding, Not Just Memorizing
In Combined Mathematics (Pure & Applied), it's not enough to know formulas. You must understand why they work and when to apply them. For example:
Why does the quadratic formula work? (It comes from completing the square.)
How do you know when to use integration by substitution vs. by parts?
👉 Tip: After solving a problem, ask yourself: "What was the key idea here?" and "Could I have solved it another way?"
2. Master the Core Topics with Clear Priorities
The syllabus is broad — here’s how to prioritize:
| Topic | Key Focus |
|------|----------|
| Algebra & Functions | Domain, range, inverse functions, transformations |
| Trigonometry | Identities, equations, graphs (especially in radians) |
| Calculus | Differentiation (rules, applications), integration (area under curves, substitution) |
| Vectors & Mechanics | Resultant vectors, resolution, motion under constant acceleration |


**Student (3):** I am struggling with integration. What should I learn first?

**Integral AI (22842 ms):**

Great question — and thank you for being specific. Integration can feel overwhelming at first, but if you build it step by step from the basics, it becomes much clearer.
Let’s go through what you should learn first, in order — so you can understand integration, not just memorize steps.
✅ Step 1: Understand the Concept of Area Under a Curve
Before any formula, ask: "What does integration actually mean?"
Integration is about finding the area under a curve between two points — like the area under a speed-time graph (in mechanics) or a profit-curve.
🔹 Example:
If you have a function 
𝑓
(
𝑥
)
=
𝑥
2
f(x)=x
2
, and you want to find the area from
𝑥
=
0
x=0to
𝑥
=
2
x=2, integration gives you that total area.
👉 This is the intuition behind integration — it’s not just a rule; it's about accumulation.
✅ Step 2: Learn the Power Rule for Integration
Once you understand the idea, learn how to reverse differentiation (since integration is the inverse of differentiation).
If 
𝑑
𝑑
𝑥
(
𝑥
𝑛
)
=
𝑛
𝑥
𝑛
−
1
dx
d
	​

(x
n
)=nx
n−1
, then
∫
𝑥
𝑛
 
𝑑
𝑥
=
𝑥
𝑛
+
1
𝑛
+
1
+
𝐶
(for 
𝑛
≠
−
1
)
∫x
n
dx=
n+1
x
n+1
	​

+C(for n

=−1)
🔹 This is the core rule you’ll use for most basic integral
