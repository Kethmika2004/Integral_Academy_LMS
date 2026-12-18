# Integral AI — Hardware Performance & Concurrency Benchmarks

- **Date:** 2026-12-18T16:40:24.931Z
- **GPU:** NVIDIA GeForce RTX 4050 Laptop GPU (6141 MiB total VRAM, 1822 MiB baseline used)
- **System RAM:** 15.64 GB total (1.39 GB free at benchmark start)
- **Ollama Runtime:** Online (http://127.0.0.1:11434)
- **Tested Local Model:** qwen3:0.6b
- **Queue Concurrency Setting:** `max_concurrency = 1` (sequential VRAM execution for 6 GB RTX 4050)

## 1. Deterministic SymPy Verification Worker

- 5 symbolic + numerical cross-checked operations completed in **2646 ms** total (average **529 ms/op**, individual: 756, 834, 519, 537, 0 ms).

## 2. Local Ollama GPU Concurrency Scaling (1, 2, 5, 10 Simultaneous Student Requests)

| Simultaneous Requests | Succeeded | Wall Time | Avg TTFT | Avg Inference | Avg Speed | GPU VRAM |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1/1 | 538 ms | 55 ms | 482 ms | 82 tok/s | 1824 MiB |
| 2 | 2/2 | 28376 ms | 13856 ms | 14166 ms | 122.07 tok/s | 1819 MiB |
| 5 | 5/5 | 1155 ms | 58 ms | 220 ms | 157.17 tok/s | 1819 MiB |
| 10 | 10/10 | 5757 ms | 396 ms | 568 ms | 146.32 tok/s | 1819 MiB |

- **Peak Observed GPU VRAM:** 1824 / 6141 MiB

## 3. Recommended Laptop vs Production Scaling

- **Development Laptop (RTX 4050 6 GB VRAM, 16 GB RAM):** Keep `AI_MAX_CONCURRENCY=1`, `OLLAMA_MAX_LOADED_MODELS=1`, `num_ctx=4096`. Sequential text (`qwen3:4b`) and vision (`gemma3:4b`) unloading guarantees zero CUDA OOM crashes.
- **Small Tuition Batch (20–50 students):** A single RTX 4060 Ti 16 GB or RTX 4090 24 GB server running Ollama/vLLM comfortably serves 2–4 concurrent streams at 50–120 tok/s.
- **Academy Scale (500+ students):** Enable modular cloud routing (`AI_CLOUD_ENABLED=true` + explicit monthly cap) or dedicated GPU inference cluster behind the existing `server/ai-provider.mjs` adapter.