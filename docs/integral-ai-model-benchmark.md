# Integral AI — Local Model Benchmark & Comparison (RTX 4050 6 GB VRAM)

- **Generated:** 2026-12-23T07:12:51.869Z
- **Installed Models:** qwen3:4b-instruct-2507-q4_K_M (2.33 GB), qwen3:4b (2.33 GB), qwen3:0.6b (0.49 GB)
- **Context Window:** 4096 tokens

| Model / Mode | Score | Cold Load (ms) | Cold TTFT (ms) | Warm TTFT (ms) | Avg Warm Total (ms) | Avg tok/s | Peak VRAM (MiB) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `qwen3:0.6b (think=false)` | **4/5** | 5998 | 6353 | 112 | 2464 | 183.9 | 2840 |
| `qwen3:4b (think=true)` | **3/5** | 4910 | 5319 | 14311 | 52656 | 39.3 | 5305 |
| `qwen3:4b-instruct-2507-q4_K_M (think=undefined)` | **3/5** | 5646 | 6049 | 250 | 28746 | 39.4 | 5295 |

## Per-Prompt Breakdown

### qwen3:0.6b (think=false)

| Prompt | Pass | TTFT (ms) | Total (ms) | Tokens | tok/s | Hidden Thinking Chars |
|---|---:|---:|---:|---:|---:|---:|
| `B1_IntegralProof` | PASS | 6353 | 10258 | 698 | 178.76 | 0 |
| `B2_InequalityError` | PASS | 133 | 3490 | 603 | 179.54 | 0 |
| `B3_FalsePremise` | PASS | 94 | 1328 | 223 | 180.85 | 0 |
| `B4_Sinhala` | FAIL | 119 | 2312 | 416 | 188.76 | 0 |
| `B5_Singlish` | PASS | 100 | 2727 | 503 | 191.49 | 0 |

### qwen3:4b (think=true)

| Prompt | Pass | TTFT (ms) | Total (ms) | Tokens | tok/s | Hidden Thinking Chars |
|---|---:|---:|---:|---:|---:|---:|
| `B1_IntegralProof` | FAIL | 5319 | 96383 | 3600 | 39.53 | 7051 |
| `B2_InequalityError` | PASS | 24258 | 48245 | 1886 | 39.55 | 3285 |
| `B3_FalsePremise` | PASS | 13195 | 24413 | 966 | 39.99 | 2265 |
| `B4_Sinhala` | FAIL | 202 | 98673 | 3600 | 36.56 | 5715 |
| `B5_Singlish` | PASS | 19588 | 39293 | 1584 | 40.67 | 3091 |

### qwen3:4b-instruct-2507-q4_K_M (think=undefined)

| Prompt | Pass | TTFT (ms) | Total (ms) | Tokens | tok/s | Hidden Thinking Chars |
|---|---:|---:|---:|---:|---:|---:|
| `B1_IntegralProof` | FAIL | 6049 | 40691 | 1400 | 40.4 | 0 |
| `B2_InequalityError` | PASS | 279 | 38073 | 1400 | 37.04 | 0 |
| `B3_FalsePremise` | PASS | 229 | 14300 | 570 | 40.51 | 0 |
| `B4_Sinhala` | FAIL | 249 | 35909 | 1400 | 39.26 | 0 |
| `B5_Singlish` | PASS | 243 | 26702 | 1049 | 39.65 | 0 |
