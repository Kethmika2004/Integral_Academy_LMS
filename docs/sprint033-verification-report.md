# Sprint 03.3 — Integral AI Completion, Continuation & Verification Report

- **Date:** 2026-12-23T09:19:48.241Z
- **Model:** `qwen3:4b-instruct-2507-q4_K_M` (local Ollama, `$0.00` cloud spend)
- **Hardware Context:** `num_ctx = 8192`, adaptive `num_predict` up to `4096`, 100% RTX 4050 6 GB GPU
- **Browser Console Errors:** 0

## 1. Live Browser Scenario Matrix

| Scenario | Result | Status | Done Reason | Auto Segments | Tokens Out | Latency |
|---|---|---|---|---:|---:|---:|
| 1. Exact Q01 Proof (8192 ctx / 4096 out) | PASS | complete | stop | 0 | 3124 | 115.3 s |
| 2. Forced Small Budget → Auto-Continuation (650 → +2200) | PASS | complete | stop | 1 | 2553 | 107.5 s |
| 3. Interrupted + Reload Persistence + Manual Continue | PASS | interrupted → complete | length | 0 | 340 + 2363 | 93.7 s |
| 4. Stop Mid-Stream (Zero Auto-Continue, Preserved Partial) | PASS | stopped | cancelled | 0 | — | — |
| 5. Long-Form Sinhala Symmetry Integral | PASS | complete | stop | 0 | 3440 | 123.7 s |

## 2. Copy Modes Verification (Zero KaTeX Duplication)

- **Copy formatted answer:** 7906 chars — No duplicate LaTeX: **true**
- **Copy plain text:** 7021 chars — Clean readable Unicode (no raw `$$`/`\frac`): **true**
- **Copy LaTeX:** 3275 chars — Clean LaTeX expressions: **true**

## 3. Complete Live Generated Solution for Exact User Question (Q01)

We are asked to evaluate the integral:

$$
\int_0^1 \frac{x^4(1-x)^4}{1+x^2} \, dx
$$

and hence **prove** that $\pi < \frac{22}{7}$ — without using a calculator or numerical approximation.

---

### ✅ Step 1: Integrate term by term and evaluate the exact limits

Let us define:
$$
I = \int_0^1 \frac{x^4(1 - x)^4}{1 + x^2} \, dx
$$

Our goal is to simplify this expression algebraically before integrating. The numerator $x^4(1 - x)^4$ is a polynomial of degree 8, and we are dividing it by $1 + x^2$. So let's first expand the numerator:

#### Expand $(1 - x)^4$
$$
(1 - x)^4 = 1 - 4x + 6x^2 - 4x^3 + x^4
$$

Now multiply by $x^4$:
$$
x^4(1 - x)^4 = x^4(1 - 4x + 6x^2 - 4x^3 + x^4) = x^4 - 4x^5 + 6x^6 - 4x^7 + x^8
$$

So the integrand becomes:
$$
\frac{x^4 - 4x^5 + 6x^6 - 4x^7 + x^8}{1 + x^2}
$$

We now perform polynomial division of this degree-8 numerator by $1 + x^2$.

Let’s denote:
$$
P(x) = x^8 - 4x^7 + 6x^6 - 4x^5 + x^4
$$
Divide $P(x)$ by $x^2 + 1$

---

#### Polynomial Division: $\frac{P(x)}{x^2 + 1}$

We divide $x^8 - 4x^7 + 6x^6 - 4x^5 + x^4$ by $x^2 + 1$.

We will perform long division step-by-step, keeping track of the quotient and remainder.

**Step 1:** Divide leading term $x^8 \div x^2 = x^6$

Multiply $x^6(x^2 + 1) = x^8 + x^6$

Subtract:
$$
(x^8 - 4x^7 + 6x^6 - 4x^5 + x^4) - (x^8 + x^6) = -4x^7 + 5x^6 - 4x^5 + x^4
$$

**Step 2:** $-4x^7 \div x^2 = -4x^5$

Multiply: $-4x^5(x^2 + 1) = -4x^7 - 4x^5$

Subtract:
$$
(-4x^7 + 5x^6 - 4x^5 + x^4) - (-4x^7 - 4x^5) = 5x^6 + 0x^5 + x^4 = 5x^6 + x^4
$$

**Step 3:** $5x^6 \div x^2 = 5x^4$

Multiply: $5x^4(x^2 + 1) = 5x^6 + 5x^4$

Subtract:
$$
(5x^6 + x^4) - (5x^6 + 5x^4) = -4x^4
$$

**Step 4:** $-4x^4 \div x^2 = -4x^2$

Multiply: $-4x^2(x^2 + 1) = -4x^4 - 4x^2$

Subtract:
$$
(-4x^4) - (-4x^4 - 4x^2) = 0 + 4x^2 = 4x^2
$$

**Step 5:** $4x^2 \div x^2 = 4$

Multiply: $4(x^2 + 1) = 4x^2 + 4$

Subtract:
$$
(4x^2) - (4x^2 + 4) = -4
$$

So the division yields:

$$
\frac{x^8 - 4x^7 + 6x^6 - 4x^5 + x^4}{x^2 + 1} = x^6 - 4x^5 + 5x^4 - 4x^2 + 4 - \frac{4}{x^2 + 1}
$$

Wait — we have a remainder of $-4$, so actually:

$$
\frac{P(x)}{x^2 + 1} = x^6 - 4x^5 + 5x^4 - 4x^2 + 4 - \frac{4}{x^2 + 1}
$$

✅ This is the exact simplification.

Therefore, our integrand becomes:
$$
\frac{x^4(1-x)^4}{1+x^2} = x^6 - 4x^5 + 5x^4 - 4x^2 + 4 - \frac{4}{x^2 + 1}
$$

Now integrate from $0$ to $1$:

$$
I = \int_0^1 \left(x^6 - 4x^5 + 5x^4 - 4x^2 + 4 - \frac{4}{x^2 + 1}\right) dx
$$

We now compute each term separately.

---

#### Evaluate the definite integral term-by-term

Let’s define:
$$
I = \int_0^1 x^6\,dx - 4\int_0^1 x^5\,dx + 5\int_0^1 x^4\,dx - 4\int_0^1 x^2\,dx + 4\int_0^1 dx - 4\int_0^1 \frac{1}{x^2+1} dx
$$

Compute each:

- $\int_0^1 x^6\,dx = \left[\frac{x^7}{7}\right]_0^1 = \frac{1}{7}$

- $-4\int_0^1 x^5\,dx = -4\left[\frac{x^6}{6}\right]_0^1 = -4 \cdot \frac{1}{6} = -\frac{2}{3}$

- $5\int_0^1 x^4\,dx = 5\left[\frac{x^5}{5}\right]_0^1 = 5 \cdot \frac{1}{5} = 1$

- $-4\int_0^1 x^2\,dx = -4\left[\frac{x^3}{3}\right]_0^1 = -4 \cdot \frac{1}{3} = -\frac{4}{3}$

- $4\int_0^1 dx = 4(1) = 4$

- $-4\int_0^1 \frac{1}{x^2+1} dx = -4 [\tan^{-1}x]_0^1 = -4(\tan^{-1}(1) - \tan^{-1}(0)) = -4\left(\frac{\pi}{4} - 0\right) = -\pi$

Now sum all these:

$$
I = \frac{1}{7} - \frac{2}{3} + 1 - \frac{4}{3} + 4 - \pi
$$

Group constants:
First, combine fractions.

Convert to common denominator (LCM of 7 and 3 is 21):

- $\frac{1}{7} = \frac{3}{21}$

- $-\frac{2}{3} = -\frac{14}{21}$

- $1 = \frac{21}{21}$

- $-\frac{4}{3} = -\frac{28}{21}$

- $4 = \frac{84}{21}$

Now sum:

$$
\frac{3 - 14 + 21 - 28 + 84}{21} = \frac{(3 - 14) = -11; (-11 + 21)=10; (10 - 28)= -18; (-18 + 84)=66}{21}
= \frac{66}{21} = \frac{22}{7}
$$

So:
$$
I = \frac{22}{7} - \pi
$$

✅ **The integral evaluates exactly to** $\boxed{\frac{22}{7} - \pi}$

---

### ✅ Step 2: State the key sign/positivity or identity argument and complete the requested proof explicitly

We have just shown that:

$$
\int_0^1 \frac{x^4(1-x)^4}{1+x^2}\,dx = \frac{22}{7} - \pi
$$

Now consider the integrand:

- $x^4(1 - x)^4$ is always non-negative for $x \in [0,1]$, since both $x^4$ and $(1 - x)^4$ are squares.

- The denominator $1 + x^2 > 0$ for all real $x$

Therefore, the entire integrand $\frac{x^4(1-x)^4}{1+x^2} \geq 0$ on $[0,1]$

And it is **strictly positive** in $(0,1)$ — because at no point does both $x=0$ or $x=1$ make numerator zero *and* the rest vanish simultaneously (only at endpoints).

Thus:
$$
\int_0^1 \frac{x^4(1-x)^4}{1+x^2}\,dx > 0
$$

But we have shown this integral equals $\frac{22}{7} - \pi$

Therefore:
$$
\frac{22}{7} - \pi > 0
\quad \Rightarrow \quad \boxed{\pi < \frac{22}{7}}
$$

✅ This proves that $\pi < \frac{22}{7}$ **without any numerical approximation**.

---

### ✅ Step 3: Brief insight — How could a student discover this approach independently?

Let’s walk through how someone might arrive at this method on their own:

#### 🔍 Discovery Path (for independent learning)

1. **Observe the integrand**:  
   The expression $x^4(1-x)^4$ is symmetric about $x = \frac{1}{2}$. It's a polynomial, and when multiplied by powers of $(1 - x)$, it often appears in inequalities involving $\pi$, especially with rational approximations like $22/7$.

2. **Recognize that $22/7$ is a known approximation for $\pi$**  
   Students may know that $22/7 \approx 3.14286$, while $\pi \approx 3.14159$, so $22/7 > \pi$. But how to prove this *without* decimals?

3. **Idea: Construct an expression where the difference between $22/7$ and $\pi$ equals a positive integral**  
   If we can find a function $f(x) \geq 0$ on $[0,1]$ such that:
   $$
   \int_0^1 f(x)\,dx = \frac{22}{7} - \pi
   $$
   then we have proven $\pi < 22/7$.

4. **Try polynomial division of numerator over $x^2 + 1$**  
   Since $x^2 + 1$ is common in trigonometric integrals (like $\tan^{-1}$), and since the denominator appears in the original expression, it's natural to try dividing a high-degree polynomial by $x^2 + 1$.

5. **Look for symmetry or cancellation patterns**  
   The term $(1-x)^4 x^4$ suggests symmetry — perhaps after expansion, when divided by $x^2+1$, most terms cancel except a remainder involving $\frac{1}{x^2+1}$. This would leave an algebraic expression that simplifies neatly.

6. **Try small cases**:  
   Try expanding $(1 - x)^4 x^4$ manually, then divide by $x^2 + 1$. Even without full division, one might suspect the result is a polynomial minus a constant over $x^2 + 1$.

7. **Integrate term-by-term**  
   Once simplified into polynomials and a $\tan^{-1}$ term, integration becomes straightforward — especially since all powers of $x$ integrate to rational numbers.

8. **Final check: Is the integral positive?**  
   Since every term in the integrand is non-negative (except possibly the denominator), and it's zero only at endpoints, the whole expression must be strictly positive → so $\frac{22}{7} - \pi > 0$

---

### ✅ Final Answer

$$
\int_0^1 \frac{x^4(1-x)^4}{1+x^2}\,dx = \frac{22}{7} - \pi
$$

Since the integrand is non-negative on $[0,1]$ and not identically zero, this integral is **positive**, hence:

$$
\boxed{\pi < \frac{22}{7}}
$$

This proves the inequality using only algebraic manipulation and integration — no calculator or decimal approximation.

✅ Verified by symbolic integration and polynomial division.  
✅ All steps are mathematically rigorous.  
✅ The method is discoverable through symmetry, known approximations, and polynomial structure.

--- 

**Note**: This elegant proof was first discovered in mathematical literature as a classic example of proving $\pi < 22/7$ via an integral with positive integrand. It shows how clever algebra can reveal deep inequalities from simple expressions.
