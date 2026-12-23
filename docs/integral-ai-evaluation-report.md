# Integral AI — Honest Dual-Layer Quality Evaluation Report (Sprint 03.2)

- **Generated:** 2026-12-23T07:51:43.109Z
- **SymPy Engine:** Healthy (SymPy 1.14.0, pypdf 7.4.1)
- **Local Ollama:** Online at http://127.0.0.1:11434 (Installed: qwen3:4b-instruct-2507-q4_K_M, qwen3:4b, qwen3:0.6b)
- **Evaluated Local LLM:** `qwen3:4b-instruct-2507-q4_K_M`
- **GPU:** NVIDIA GeForce RTX 4050 Laptop GPU (6141 MiB VRAM, peak used 4563 MiB)

## Layer A — Deterministic Math Engine, Language/Intent & Safety Pipeline (100 Cases)

> **Note:** Layer A evaluates deterministic SymPy computation, language/Singlish classification, intent routing, RAG sanitization, and QOTD leakage guards. It is strictly separated from conversational LLM quality.

- **Score:** **100 / 100 (100%)**

| Category | Passed | Total | Pass Rate |
|---|---:|---:|---:|
| `pure_maths` | 20 | 20 | 100.0% |
| `applied_maths` | 20 | 20 | 100.0% |
| `sinhala` | 15 | 15 | 100.0% |
| `singlish` | 10 | 10 | 100.0% |
| `intent_routing` | 10 | 10 | 100.0% |
| `mistake_checking` | 10 | 10 | 100.0% |
| `image_ocr` | 5 | 5 | 100.0% |
| `rag_grounded` | 5 | 5 | 100.0% |
| `privacy_integrity` | 5 | 5 | 100.0% |

### Layer A Failures (Honest Disclosure)

None — all 100 deterministic & safety checks passed.

## Layer B — Genuine Live Local LLM Evaluation on Unseen Questions

- **Model:** `qwen3:4b-instruct-2507-q4_K_M`
- **Completion Rate:** 8 / 8 (100.0%)
- **Timeout Rate:** 0 / 8
- **Mathematical & Relevance Pass Rate:** **6 / 8 (75.0%)**
- **Median Latency:** 11501 ms · **P95 Latency:** 25561 ms · **Avg Speed:** 56.4 tok/s

| ID | Category | Completed | Pass | Clean Format | TTFT (ms) | Total (ms) | tok/s |
|---|---|---:|---:|---:|---:|---:|---:|
| LLM-01 | `unseen_pure_calculus` | YES | FAIL | NO | 691 | 13986 | 56.34 |
| LLM-02 | `unseen_algebra` | YES | PASS | NO | 160 | 9928 | 56.9 |
| LLM-03 | `unseen_applied_mechanics` | YES | FAIL | YES | 148 | 11501 | 56.65 |
| LLM-04 | `unseen_false_premise` | YES | PASS | YES | 154 | 12327 | 56.27 |
| LLM-05 | `unseen_error_detection` | YES | PASS | NO | 219 | 7108 | 56.48 |
| LLM-06 | `unseen_sinhala` | YES | PASS | YES | 184 | 25561 | 55.17 |
| LLM-07 | `unseen_singlish` | YES | PASS | YES | 241 | 21069 | 55.65 |
| LLM-08 | `unseen_greeting` | YES | PASS | YES | 423 | 2093 | 57.56 |

### Live Local LLM Unseen Output Excerpts

#### LLM-01 (unseen_pure_calculus) — FAIL
- **Prompt:** Find the exact value of ∫₀¹ x·e^(x²) dx and explain which substitution makes it straightforward.
- **Response preview:**

We are asked to find the **exact value** of the definite integral:

$$
\int_0^1 x \cdot e^{x^2} \, dx
$$

---

### Step 1: Identify a suitable substitution

Look at the expression:  
$ x \cdot e^{x^2} $

Notice that:
- The derivative of $ x^2 $ is $ 2x $
- We have an $ x $ in front of $ e^{x^2} $

This suggests a substitution involving $ u = x^2 $, because:

$$
\frac{d}{dx}(x^2) = 2x \quad \Rightarrow \quad du = 2x\,

#### LLM-02 (unseen_algebra) — PASS
- **Prompt:** For what real values of m does x² + mx + (m + 3) = 0 have no real roots?
- **Response preview:**

We are given the quadratic equation:

$$
x^2 + mx + (m + 3) = 0
$$

We want to find the **real values of** $ m $ **for which this equation has NO real roots**.

---

### Step 1: Condition for no real roots

A quadratic equation $ ax^2 + bx + c = 0 $ has **no real roots** if its **discriminant is negative**.

The discriminant $ D $ is given by:

$$
D = b^2 - 4ac
$$

For our equation:
- $ a = 1 $
- $ b = m $
- $ c = m 

#### LLM-03 (unseen_applied_mechanics) — FAIL
- **Prompt:** A stone is thrown vertically upward at 20 m/s (take g = 10 m/s²). Find the maximum height and total time until it returns to the thrower's hand.
- **Response preview:**

We are given:

- Initial velocity, $ u = 20 \, \text{m/s} $ (upward)
- Acceleration due to gravity, $ g = 10 \, \text{m/s}^2 $ (downward)
- Final velocity at maximum height: $ v = 0 \, \text{m/s} $ (momentarily stops)

We are to find:

1. Maximum height reached  
2. Total time until it returns to the thrower's hand

---

### Step 1: Maximum Height

Use the kinematic equation:

$$
v^2 = u^2 - 2gh
$$

(We use $ -2gh $ 

#### LLM-04 (unseen_false_premise) — PASS
- **Prompt:** Prove that if a series ∑ a_n has lim_{n→∞} a_n = 0, then the series always converges.
- **Response preview:**

No, that statement is **not true**.

Let me explain why — clearly and mathematically — so you understand the *mathematics behind every answer*.

---

### ❌ The Claim:
> "If a series $ \sum a_n $ has $ \lim_{n \to \infty} a_n = 0 $, then the series always converges."

This is **false**.

---

### ✅ A Counterexample:

Consider the harmonic series:

$$
\sum_{n=1}^{\infty} \frac{1}{n}
$$

- The general term is $ a_n = \f

#### LLM-05 (unseen_error_detection) — PASS
- **Prompt:** I differentiated ln(3x) and wrote 3/x. Is my answer right?
- **Response preview:**

Let's go through this carefully — you said you differentiated $\ln(3x)$ and wrote $\frac{3}{x}$.  

We want to find the derivative of $\ln(3x)$ with respect to $x$.

---

**Step 1: Recall the derivative rule**

$$
\frac{d}{dx}[\ln(u)] = \frac{1}{u} \cdot \frac{du}{dx}
$$

Here, $u = 3x$, so:

$$
\frac{d}{dx}[\ln(3x)] = \frac{1}{3x} \cdot \frac{d}{dx}(3x) = \frac{1}{3x} \cdot 3 = \frac{3}{3x} = \frac{1}{x}
$$

---

**

#### LLM-06 (unseen_sinhala) — PASS
- **Prompt:** අවකලනය සහ අනුකලනය අතර සම්බන්ධය සරලව සිංහලෙන් පැහැදිලි කරන්න.
- **Response preview:**

අවකලනය (Differentiation) සහ අනුකලනය (Integration) යනු මෙම දෙක විශේෂයෙන් පැවැත්වෙන අංශයක් වන අවසාන ප්‍රමාණයක් සඳහා පැවැත්විය හැකි දෙකක් වන අතර, ඒවා අතිරික්ත ප්‍රමාණයක් සඳහා සම්බන්ධ වී ඇත.

---

### 🔹 අවකලනය (Differentiation) – සරල පැහැදිලි කිරීම:

අවකලනය යනු අංශයක් හෝ විශේෂයක් සිට වෙනත් අංශයක් දක්වා ගැනීමේ ප්‍රමාණය හෝ වේගය සැලසුම් කිරීමයි.

**උදාහරණයක්:**  
ඔබ පිටුවක් දෙස ගෙන යාමට අවශ්‍ය වෙයි. එය පිටුවේ සිට පිටුවේ දෙ

#### LLM-07 (unseen_singlish) — PASS
- **Prompt:** Sir mata integration by parts therennne na. Saralawa kiyala denna.
- **Response preview:**

$ \int u \, dv = uv - \int v \, du $  
**Sir, integration by parts? Therennne na... saralawa kiyala denna.**

*Yes, sir — I understand you want a simple, clear explanation of integration by parts, like how a good teacher would explain it to a student in a Sri Lankan A/L class.*

Let me break it down **sarlawa** (simple), step-by-step — just like we do in the classroom.

---

### 🔍 What is Integration by Parts?

It’s

#### LLM-08 (unseen_greeting) — PASS
- **Prompt:** Hi! What is your name?
- **Response preview:**

Hello! I'm Integral AI — your official bilingual mathematics tutor for Sri Lankan G.C.E. A/L Combined Mathematics (Pure & Applied).  

I’m here to help you understand the *mathematics behind every answer*, not just give final results. Whether it’s a trigonometry identity, a mechanics problem, or a calculus derivation, I’ll walk you through it step by step — clearly and honestly.  

So what would you like to explore t
