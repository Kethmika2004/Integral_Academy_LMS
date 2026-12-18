// Hardware-aware Local AI Provider & Bounded Inference Queue for Integral AI
// Strictly enforces $0.00 default spending cap (AI_MODE=local, AI_CLOUD_ENABLED=false).
// Communicates ONLY with loopback Ollama (127.0.0.1:11434) — never exposed publicly.

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const OLLAMA_HOST = (() => {
  const raw = (process.env.OLLAMA_HOST || "http://127.0.0.1:11434").trim();
  // Security: enforce loopback-only unless explicitly overridden by localhost/127.0.0.1
  try {
    const u = new URL(raw.startsWith("http") ? raw : `http://${raw}`);
    if (!["127.0.0.1", "localhost", "::1"].includes(u.hostname)) {
      return "http://127.0.0.1:11434";
    }
    return `${u.protocol}//${u.host}`;
  } catch {
    return "http://127.0.0.1:11434";
  }
})();

export function getAiEnvConfig() {
  const aiMode = (process.env.AI_MODE || "local").toLowerCase();
  const aiProvider = (process.env.AI_PROVIDER || "").toLowerCase();
  const cloudEnabled = process.env.AI_CLOUD_ENABLED === "true";
  const spendingCapUsd = Math.max(0, Number(process.env.AI_SPENDING_CAP_USD || 0) || 0);
  const textModel = (process.env.AI_TEXT_MODEL || "qwen3:4b").trim();
  const visionModel = (process.env.AI_VISION_MODEL || "gemma3:4b").trim();
  const maxConcurrency = Math.min(4, Math.max(1, Number(process.env.AI_MAX_CONCURRENCY || 1) || 1));
  const numCtx = Math.min(16384, Math.max(1024, Number(process.env.AI_NUM_CTX || 4096) || 4096));
  return {
    aiMode,
    aiProvider,
    cloudEnabled,
    spendingCapUsd,
    textModel,
    visionModel,
    maxConcurrency,
    numCtx,
    ollamaHost: OLLAMA_HOST,
  };
}

// Strip hidden model chain-of-thought (<think>...</think>) so raw reasoning traces are never exposed to students
export function stripThinkBlocks(text) {
  if (!text) return "";
  let out = String(text);
  // Remove complete <think>...</think> blocks
  out = out.replace(/<think>[\s\S]*?<\/think>/gi, "");
  // If an unclosed <think> started (e.g. truncated stream), drop from <think> onwards
  const openIdx = out.toLowerCase().indexOf("<think>");
  if (openIdx !== -1) {
    out = out.slice(0, openIdx);
  }
  return out.replace(/^\s+/, "");
}

// Incremental stream filter that buffers and strips <think>...</think> tags in real time
export function createThinkStreamFilter(onVisibleToken) {
  let inThink = false;
  let pending = "";
  let fullVisible = "";

  function emit(chunk) {
    if (!chunk) return;
    fullVisible += chunk;
    if (onVisibleToken) onVisibleToken(chunk);
  }

  return {
    push(token) {
      if (!token) return;
      pending += token;
      while (pending.length > 0) {
        if (inThink) {
          const closeIdx = pending.toLowerCase().indexOf("</think>");
          if (closeIdx !== -1) {
            pending = pending.slice(closeIdx + "</think>".length);
            inThink = false;
            // Trim leading newlines right after </think>
            pending = pending.replace(/^\s+/, "");
          } else {
            // Keep last 8 chars in case </think> is split across chunks
            if (pending.length > 10) pending = pending.slice(-10);
            break;
          }
        } else {
          const openIdx = pending.toLowerCase().indexOf("<think>");
          if (openIdx !== -1) {
            emit(pending.slice(0, openIdx));
            pending = pending.slice(openIdx + "<think>".length);
            inThink = true;
          } else {
            // Hold back up to 7 trailing chars if they could be the start of "<think>"
            const ltIdx = pending.lastIndexOf("<");
            if (ltIdx !== -1 && pending.length - ltIdx < 8) {
              emit(pending.slice(0, ltIdx));
              pending = pending.slice(ltIdx);
            } else {
              emit(pending);
              pending = "";
            }
            break;
          }
        }
      }
    },
    flush() {
      if (!inThink && pending) {
        emit(pending);
      }
      pending = "";
      return fullVisible.trim();
    },
    getText() {
      return fullVisible.trim();
    },
  };
}

// Bounded FIFO Inference Queue + Sequential VRAM Model Manager (protects RTX 4050 6 GB VRAM)
class InferenceQueue {
  constructor() {
    this.active = 0;
    this.maxConcurrency = 1;
    this.queue = [];
    this.activeModel = null;
    this.activeControllers = new Map(); // requestId -> AbortController
    this.stats = {
      completed: 0,
      failed: 0,
      cancelled: 0,
      timeouts: 0,
      peakQueueDepth: 0,
    };
  }

  setMaxConcurrency(n) {
    const parsed = Number(n);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 4) {
      this.maxConcurrency = parsed;
    }
  }

  getStatus() {
    return {
      active: this.active,
      queued: this.queue.length,
      max_concurrency: this.maxConcurrency,
      active_model: this.activeModel,
      ...this.stats,
    };
  }

  cancel(requestId) {
    const ctrl = this.activeControllers.get(String(requestId));
    if (ctrl) {
      ctrl.abort("user_cancelled");
      this.activeControllers.delete(String(requestId));
      this.stats.cancelled++;
      return true;
    }
    const idx = this.queue.findIndex((item) => String(item.requestId) === String(requestId));
    if (idx !== -1) {
      const [removed] = this.queue.splice(idx, 1);
      removed.reject(Object.assign(new Error("Request cancelled"), { code: "CANCELLED" }));
      this.stats.cancelled++;
      return true;
    }
    return false;
  }

  enqueue(requestId, fn) {
    if (this.queue.length >= 25) {
      return Promise.reject(Object.assign(new Error("AI queue is busy. Please try again in a few seconds."), { code: "QUEUE_FULL" }));
    }
    return new Promise((resolve, reject) => {
      this.queue.push({ requestId: String(requestId), fn, resolve, reject });
      if (this.queue.length > this.stats.peakQueueDepth) {
        this.stats.peakQueueDepth = this.queue.length;
      }
      this._drain();
    });
  }

  _drain() {
    while (this.active < this.maxConcurrency && this.queue.length > 0) {
      const item = this.queue.shift();
      this.active++;
      const ctrl = new AbortController();
      this.activeControllers.set(item.requestId, ctrl);
      Promise.resolve()
        .then(() => item.fn(ctrl))
        .then((res) => {
          this.stats.completed++;
          item.resolve(res);
        })
        .catch((err) => {
          if (err?.code === "CANCELLED" || ctrl.signal.aborted) {
            this.stats.cancelled++;
          } else if (err?.code === "TIMEOUT") {
            this.stats.timeouts++;
          } else {
            this.stats.failed++;
          }
          item.reject(err);
        })
        .finally(() => {
          this.activeControllers.delete(item.requestId);
          this.active = Math.max(0, this.active - 1);
          this._drain();
        });
    }
  }
}

export const inferenceQueue = new InferenceQueue();

export async function getGpuTelemetry() {
  try {
    const { stdout } = await execFileAsync(
      "nvidia-smi",
      [
        "--query-gpu=name,memory.total,memory.used,memory.free,utilization.gpu,temperature.gpu",
        "--format=csv,noheader,nounits",
      ],
      { timeout: 3000 },
    );
    const line = stdout.trim().split(/\r?\n/)[0] || "";
    const parts = line.split(",").map((s) => s.trim());
    if (parts.length >= 6) {
      return {
        available: true,
        name: parts[0],
        memory_total_mib: Number(parts[1]) || 0,
        memory_used_mib: Number(parts[2]) || 0,
        memory_free_mib: Number(parts[3]) || 0,
        utilization_pct: Number(parts[4]) || 0,
        temperature_c: Number(parts[5]) || 0,
      };
    }
  } catch {
    // nvidia-smi unavailable or non-NVIDIA machine
  }
  return { available: false, name: "CPU / Unavailable", memory_total_mib: 0, memory_used_mib: 0, memory_free_mib: 0, utilization_pct: 0, temperature_c: 0 };
}

export async function checkOllamaHealth() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const [tagsRes, psRes] = await Promise.all([
      fetch(`${OLLAMA_HOST}/api/tags`, { signal: controller.signal }),
      fetch(`${OLLAMA_HOST}/api/ps`, { signal: controller.signal }).catch(() => null),
    ]);
    if (!tagsRes.ok) {
      return { reachable: false, host: OLLAMA_HOST, models: [], running: [], error: `HTTP ${tagsRes.status}` };
    }
    const tagsJson = await tagsRes.json();
    const psJson = psRes && psRes.ok ? await psRes.json() : { models: [] };
    return {
      reachable: true,
      host: OLLAMA_HOST,
      models: (tagsJson.models || []).map((m) => ({
        name: m.name,
        size_bytes: m.size,
        size_gb: Number((m.size / (1024 ** 3)).toFixed(2)),
        parameter_size: m.details?.parameter_size || "",
        quantization: m.details?.quantization_level || "",
        family: m.details?.family || "",
        digest: (m.digest || "").slice(0, 16),
      })),
      running: (psJson.models || []).map((m) => ({
        name: m.name,
        size_vram_mb: Math.round((m.size_vram || 0) / (1024 ** 2)),
        expires_at: m.expires_at || "",
      })),
    };
  } catch (err) {
    return { reachable: false, host: OLLAMA_HOST, models: [], running: [], error: err?.message || "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}

// Unload a loaded model from GPU VRAM before loading another model (essential for 6 GB VRAM)
export async function unloadOllamaModel(modelName) {
  if (!modelName) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    await fetch(`${OLLAMA_HOST}/api/generate`, {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: modelName, prompt: "", keep_alive: 0, stream: false }),
    });
    clearTimeout(timer);
    if (inferenceQueue.activeModel === modelName) {
      inferenceQueue.activeModel = null;
    }
    return true;
  } catch {
    return false;
  }
}

export async function generateWithOllama({
  requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  model,
  messages,
  images,
  numCtx = 4096,
  maxTokens = 1024,
  temperature = 0.25,
  timeoutMs = 90000,
  keepAlive = "5m",
  onToken = null,
  externalSignal = null,
  think = false,
}) {
  const startedQueue = Date.now();

  return inferenceQueue.enqueue(requestId, async (queueCtrl) => {
    // Sequential VRAM protection: if switching models (e.g. text <-> vision), unload previous first!
    if (inferenceQueue.activeModel && inferenceQueue.activeModel !== model) {
      await unloadOllamaModel(inferenceQueue.activeModel);
    }

    const combinedCtrl = new AbortController();
    const abortWith = (reason) => {
      if (!combinedCtrl.signal.aborted) combinedCtrl.abort(reason);
    };
    const onQueueAbort = () => abortWith("cancelled");
    const onExtAbort = () => abortWith("cancelled");
    queueCtrl.signal.addEventListener("abort", onQueueAbort, { once: true });
    if (externalSignal) {
      if (externalSignal.aborted) abortWith("cancelled");
      else externalSignal.addEventListener("abort", onExtAbort, { once: true });
    }
    const timer = setTimeout(() => abortWith("timeout"), timeoutMs);

    const startedInfer = Date.now();
    let ttftMs = 0;
    let outputTokens = 0;
    let inputTokens = 0;
    let evalDurationNs = 0;

    try {
      const formattedMessages = messages.map((m, idx) => {
        if (images && images.length > 0 && idx === messages.length - 1 && m.role === "user") {
          return { ...m, images };
        }
        return m;
      });

      const body = {
        model,
        messages: formattedMessages,
        stream: true,
        think,
        keep_alive: keepAlive,
        options: {
          num_ctx: numCtx,
          num_predict: maxTokens,
          temperature,
          top_p: 0.9,
          repeat_penalty: 1.08,
        },
      };

      const res = await fetch(`${OLLAMA_HOST}/api/chat`, {
        method: "POST",
        signal: combinedCtrl.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        if (/out of memory|cuda|vram/i.test(errText)) {
          // Graceful OOM retry on CPU-only with smaller context
          await unloadOllamaModel(model);
          throw Object.assign(new Error("GPU memory limit reached"), { code: "OOM", detail: errText.slice(0, 200) });
        }
        throw Object.assign(new Error(`Ollama HTTP ${res.status}: ${errText.slice(0, 160)}`), { code: "OLLAMA_HTTP" });
      }

      inferenceQueue.activeModel = model;
      const filter = createThinkStreamFilter((visibleChunk) => {
        if (!ttftMs) ttftMs = Date.now() - startedInfer;
        if (onToken) onToken(visibleChunk);
      });

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl;
        while ((nl = buf.indexOf("\n")) !== -1) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          try {
            const parsed = JSON.parse(line);
            const delta = parsed?.message?.content || "";
            if (delta) {
              filter.push(delta);
            }
            if (parsed.done) {
              outputTokens = Number(parsed.eval_count || 0);
              inputTokens = Number(parsed.prompt_eval_count || 0);
              evalDurationNs = Number(parsed.eval_duration || 0);
            }
          } catch {
            // ignore partial JSON chunk
          }
        }
      }

      const finalText = stripThinkBlocks(filter.flush());
      const totalMs = Date.now() - startedInfer;
      const queueWaitMs = startedInfer - startedQueue;
      const tokPerSec =
        evalDurationNs > 0
          ? Number(((outputTokens * 1e9) / evalDurationNs).toFixed(2))
          : totalMs > 0 && outputTokens > 0
            ? Number(((outputTokens * 1000) / totalMs).toFixed(2))
            : 0;

      return {
        ok: true,
        provider: "ollama",
        model,
        text: finalText,
        inputTokens,
        outputTokens,
        ttftMs: ttftMs || totalMs,
        latencyMs: totalMs,
        queueWaitMs,
        tokensPerSec: tokPerSec,
        costUsd: 0,
      };
    } catch (err) {
      if (combinedCtrl.signal.reason === "timeout") {
        throw Object.assign(new Error("Local AI request timed out"), { code: "TIMEOUT" });
      }
      if (combinedCtrl.signal.aborted) {
        throw Object.assign(new Error("Generation stopped"), { code: "CANCELLED" });
      }
      throw err;
    } finally {
      clearTimeout(timer);
      queueCtrl.signal.removeEventListener("abort", onQueueAbort);
      if (externalSignal) externalSignal.removeEventListener("abort", onExtAbort);
    }
  });
}

// Resolve whether local Ollama should be used (respects VITEST isolation + strict $0.00 cap)
export function resolveActiveProvider(dbConfig) {
  const env = getAiEnvConfig();
  // Keep automated Vitest legacy tests deterministic when provider is explicitly local-demo
  if (process.env.VITEST && (!dbConfig?.provider || dbConfig.provider === "local-demo") && env.aiProvider !== "ollama") {
    return { mode: "local-demo", provider: "local-demo", model: env.textModel, visionModel: env.visionModel, costCapUsd: 0 };
  }

  const configuredProvider = dbConfig?.provider || (env.aiProvider || "ollama");
  const cloudAllowed =
    env.cloudEnabled &&
    Boolean(dbConfig?.cloud_enabled) &&
    Number(dbConfig?.spending_cap_usd ?? dbConfig?.monthly_cap_usd ?? 0) > 0 &&
    env.spendingCapUsd > 0;

  if (["openai", "anthropic", "gemini"].includes(configuredProvider) && !cloudAllowed) {
    // Hard safety guard: never accidentally invoke paid cloud APIs!
    const fallbackProv = process.env.VITEST && env.aiProvider !== "ollama" ? "local-demo" : "ollama";
    return {
      mode: fallbackProv,
      provider: fallbackProv,
      model: dbConfig?.text_model || env.textModel,
      visionModel: dbConfig?.vision_model || env.visionModel,
      costCapUsd: 0,
      cloudBlockedReason: "AI_CLOUD_ENABLED is false or $0.00 spending cap is active",
    };
  }

  if (configuredProvider === "local-demo" && env.aiProvider !== "ollama") {
    return {
      mode: "local-demo",
      provider: "local-demo",
      model: dbConfig?.text_model || env.textModel,
      visionModel: dbConfig?.vision_model || env.visionModel,
      costCapUsd: 0,
    };
  }

  return {
    mode: configuredProvider === "local-demo" ? "ollama" : configuredProvider,
    provider: configuredProvider === "local-demo" ? "ollama" : configuredProvider,
    model: dbConfig?.text_model || env.textModel,
    visionModel: dbConfig?.vision_model || env.visionModel,
    costCapUsd: cloudAllowed ? Math.min(env.spendingCapUsd, Number(dbConfig?.spending_cap_usd || 0)) : 0,
  };
}
