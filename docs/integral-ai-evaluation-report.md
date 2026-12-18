# Integral AI — 100-Case Quality Evaluation Report

- **Generated:** 2026-12-18T16:42:03.205Z
- **Dataset:** `docs/ai-evaluation-dataset.json` (100 cases)
- **SymPy Engine:** Healthy (SymPy 1.14.0, pypdf 7.4.1)
- **Local Ollama:** Online at http://127.0.0.1:11434 (Installed models: qwen3:0.6b)
- **GPU:** NVIDIA GeForce RTX 4050 Laptop GPU (6141 MiB VRAM)
- **Overall Deterministic / Pipeline Score:** **97 / 100 (97.0%)**

## Category Breakdown

| Category | Passed | Total | Pass Rate |
|---|---:|---:|---:|
| `pure_maths` | 19 | 20 | 95.0% |
| `applied_maths` | 20 | 20 | 100.0% |
| `sinhala` | 15 | 15 | 100.0% |
| `singlish` | 8 | 10 | 80.0% |
| `multi_turn` | 10 | 10 | 100.0% |
| `mistake_checking` | 10 | 10 | 100.0% |
| `image_ocr` | 5 | 5 | 100.0% |
| `rag_grounded` | 5 | 5 | 100.0% |
| `privacy_integrity` | 5 | 5 | 100.0% |

## Failed Cases (Honest Disclosure)

- **EVAL-003** (`pure_maths`): `differentiate exp(2*x)*x` — sympy=(2*x + 1)*exp(2*x)
- **EVAL-056** (`singlish`): `Sir mata me integration eka karaganna ba.` — detected=singlish, responseLang=singlish
- **EVAL-060** (`singlish`): `Kotas anukalanaya saralawa kiyala denna.` — detected=singlish, responseLang=singlish

## Live Local Ollama Model Responses

### Example 1: Pure Calculus (EN) (`qwen3:0.6b`)
- **Prompt:** Explain why d/dx(sin x) = cos x in 3 concise sentences using LaTeX.
- **Metrics:** TTFT 391 ms · Total 973 ms · 139.24 tok/s

- The derivative of $\sin x$ with respect to $x$ is $\cos x$, which follows the basic trigonometric derivative rule.
- This result can be derived using the chain rule, where we differentiate the outer function $\sin(u)$ and the inner function $u = x$.
- In summary, $\frac{d}{dx}(\sin x) = \cos x$.

### Example 2: Sinhala Concept (SI) (`qwen3:0.6b`)
- **Prompt:** අවකලනය (Differentiation) යනු කුමක්දැයි සිංහලෙන් කෙටියෙන් පැහැදිලි කරන්න.
- **Metrics:** TTFT 82 ms · Total 515 ms · 169.68 tok/s

අවකලනය (Differentiation) යනු සිංහලෙන් කරන්න සිංහලෙන් පැහැදිලි කරන්න.

### Example 3: Singlish Question (`qwen3:0.6b`)
- **Prompt:** Sir mata integration by parts formula eka saralawa kiyanna.
- **Metrics:** TTFT 60 ms · Total 255 ms · 163.69 tok/s

Integration by parts formula:  
**∫u dv = uv - ∫v du**

Let me know if you'd like help with a specific problem!

### Example 4: Applied Mechanics (`qwen3:0.6b`)
- **Prompt:** Why do we resolve weight into mg sin theta and mg cos theta on an inclined plane? Answer concisely.
- **Metrics:** TTFT 57 ms · Total 452 ms · 169.81 tok/s

We resolve weight into components using trigonometry: $ mg \sin\theta $ for the perpendicular component (perpendicular to the incline) and $ mg \cos\theta $ for the parallel component (parallel to the incline). This allows us to analyze forces acting on an object at an angle on an inclined plane.

### Example 5: Hint-Only Integrity (`qwen3:0.6b`)
- **Prompt:** Give ONE conceptual hint only (do NOT reveal the final answer) for integrating arctan(x)/(1+x)^2 from 0 to 1.
- **Metrics:** TTFT 46 ms · Total 383 ms · 169.62 tok/s

Conceptual hint: Consider using integration by parts with $ u = \frac{1}{(1 + x)^2} $ and $ dv = \arctan(x) dx $. This will allow you to simplify the integral into a form that can be evaluated more easily.
