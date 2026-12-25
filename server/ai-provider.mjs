// Hardware-aware Local AI Provider & Bounded Inference Queue for Integral AI
// Strictly enforces $0.00 default spending cap (AI_MODE=local, AI_CLOUD_ENABLED=false).
// Communicates ONLY with loopback Ollama (127.0.0.1:11434) — never exposed publicly.
// Sprint 03.2: Stage-aware timeouts (connect / model-init / first-token / stream-inactivity / total),
// separate hidden thinking-token handling, model warm-up, single pre-token retry, and real stage telemetry.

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
  const textModel = (process.env.AI_TEXT_MODEL || "qwen3:4b-instruct-2507-q4_K_M").trim();
  const sinhalaModel = (process.env.AI_SINHALA_MODEL || "gemma3:4b").trim();
  const visionModel = (process.env.AI_VISION_MODEL || "gemma3:4b").trim();
  const maxConcurrency = Math.min(4, Math.max(1, Number(process.env.AI_MAX_CONCURRENCY || 1) || 1));
  const numCtx = Math.min(16384, Math.max(2048, Number(process.env.AI_NUM_CTX || 8192) || 8192));
  const keepAlive = (process.env.OLLAMA_KEEP_ALIVE || "10m").trim();

  // Configurable, measured stage timeouts (ms)
  const connectTimeoutMs = Math.max(3000, Number(process.env.AI_CONNECT_TIMEOUT_MS || 10000) || 10000);
  const modelInitTimeoutMs = Math.max(15000, Number(process.env.AI_MODEL_INIT_TIMEOUT_MS || 120000) || 120000);
  const firstTokenTimeoutMs = Math.max(15000, Number(process.env.AI_FIRST_TOKEN_TIMEOUT_MS || 120000) || 120000);
  const streamInactivityTimeoutMs = Math.max(15000, Number(process.env.AI_STREAM_INACTIVITY_TIMEOUT_MS || 60000) || 60000);
  const totalTimeoutMs = Math.max(60000, Number(process.env.AI_TOTAL_TIMEOUT_MS || 300000) || 300000);

  return {
    aiMode,
    aiProvider,
    cloudEnabled,
    spendingCapUsd,
    textModel,
    sinhalaModel,
    visionModel,
    maxConcurrency,
    numCtx,
    keepAlive,
    ollamaHost: OLLAMA_HOST,
    timeouts: {
      connectTimeoutMs,
      modelInitTimeoutMs,
      firstTokenTimeoutMs,
      streamInactivityTimeoutMs,
      totalTimeoutMs,
    },
  };
}

// Strip hidden model chain-of-thought (<think>...</think>) so raw reasoning traces are never exposed to students
export function stripThinkBlocks(text) {
  if (!text) return "";
  let out = String(text);
  out = out.replace(/<think>[\s\S]*?<\/think>/gi, "");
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
            pending = pending.replace(/^\s+/, "");
          } else {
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
    this.warmingModels = new Set();
    this.stats = {
      completed: 0,
      failed: 0,
      cancelled: 0,
      timeouts: 0,
      retries: 0,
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
          } else if (String(err?.code || "").includes("TIMEOUT")) {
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

export async function checkOllamaHealth(timeoutMs = 3500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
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
        context_length: Number(m.context_length || 0),
        expires_at: m.expires_at || "",
      })),
    };
  } catch (err) {
    return { reachable: false, host: OLLAMA_HOST, models: [], running: [], error: err?.message || "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}

// Resolve the best installed Ollama text model matching the requested model (prefers exact match, then largest qwen3)
export async function resolveInstalledOllamaModel(preferredModel) {
  const health = await checkOllamaHealth(3500);
  if (!health.reachable) {
    return { reachable: false, model: preferredModel, loaded: false, health };
  }
  const installed = health.models.map((m) => m.name);
  const runningNames = new Set(health.running.map((m) => m.name));
  if (installed.includes(preferredModel)) {
    return { reachable: true, model: preferredModel, loaded: runningNames.has(preferredModel), health };
  }
  // Check tag-insensitive match (prefer non-thinking instruct variants for responsive bilingual chat)
  const prefPrefix = preferredModel.split(":")[0];
  const sameFamily = health.models
    .filter((m) => m.name.startsWith(`${prefPrefix}:`))
    .sort((a, b) => {
      const aInst = /instruct/i.test(a.name) ? 1 : 0;
      const bInst = /instruct/i.test(b.name) ? 1 : 0;
      if (aInst !== bInst) return bInst - aInst;
      return (b.size_bytes || 0) - (a.size_bytes || 0);
    });
  if (sameFamily.length > 0) {
    const picked = sameFamily[0].name;
    return { reachable: true, model: picked, loaded: runningNames.has(picked), health };
  }
  // Fallback to largest installed non-embedding text model if preferred isn't pulled yet
  const textCandidates = health.models
    .filter((m) => !/embed/i.test(m.name))
    .sort((a, b) => (b.size_bytes || 0) - (a.size_bytes || 0));
  if (textCandidates.length > 0) {
    const picked = textCandidates[0].name;
    return { reachable: true, model: picked, loaded: runningNames.has(picked), health };
  }
  return { reachable: true, model: null, loaded: false, health };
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

// Non-blocking warm-up helper: loads the preferred model into GPU VRAM so the first student question is instant
export async function warmUpOllamaModel(modelName, { numCtx = 8192, keepAlive = "10m" } = {}) {
  if (!modelName || inferenceQueue.warmingModels.has(modelName) || inferenceQueue.active > 0) {
    return { ok: false, skipped: true };
  }
  const resolved = await resolveInstalledOllamaModel(modelName);
  if (!resolved.reachable || !resolved.model) return { ok: false, reason: "unreachable_or_missing" };
  if (resolved.loaded) {
    inferenceQueue.activeModel = resolved.model;
    return { ok: true, alreadyLoaded: true, model: resolved.model };
  }

  inferenceQueue.warmingModels.add(resolved.model);
  const t0 = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const res = await fetch(`${OLLAMA_HOST}/api/generate`, {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: resolved.model,
        prompt: "",
        keep_alive: keepAlive,
        stream: false,
        options: { num_ctx: numCtx },
      }),
    });
    if (res.ok) {
      inferenceQueue.activeModel = resolved.model;
      return { ok: true, model: resolved.model, loadMs: Date.now() - t0 };
    }
    return { ok: false, status: res.status };
  } catch (err) {
    return { ok: false, error: err?.message || "warmup_failed" };
  } finally {
    clearTimeout(timer);
    inferenceQueue.warmingModels.delete(resolved.model);
  }
}

async function runSingleOllamaAttempt({
  model,
  messages,
  images,
  numCtx,
  maxTokens,
  temperature,
  keepAlive,
  think,
  timeouts,
  isModelLoaded,
  queueCtrl,
  externalSignal,
  onToken,
  onStage,
}) {
  const combinedCtrl = new AbortController();
  let abortReason = "";
  const abortWith = (reason) => {
    if (!combinedCtrl.signal.aborted) {
      abortReason = reason;
      combinedCtrl.abort(reason);
    }
  };

  const onQueueAbort = () => abortWith("cancelled");
  const onExtAbort = () => abortWith("cancelled");
  queueCtrl.signal.addEventListener("abort", onQueueAbort, { once: true });
  if (externalSignal) {
    if (externalSignal.aborted) abortWith("cancelled");
    else externalSignal.addEventListener("abort", onExtAbort, { once: true });
  }

  // Stage-aware timers:
  // 1. Total generation cap (default 300s)
  // 2. Connection / response-headers cap (default 10s when warm, modelInitTimeoutMs when cold because Ollama loads before flushing headers on some versions)
  // 3. First-token cap (default 120s — covers cold model load + prompt eval + optional initial thinking)
  // 4. Stream inactivity cap (default 60s — reset on EVERY incoming chunk, including thinking or content!)
  const totalTimer = setTimeout(() => abortWith("total_timeout"), timeouts.totalTimeoutMs);
  const headerLimit = isModelLoaded ? Math.max(timeouts.connectTimeoutMs, 20000) : timeouts.modelInitTimeoutMs;
  let connectTimer = setTimeout(() => abortWith("connect_timeout"), headerLimit);
  let firstTokenTimer = null;
  let inactivityTimer = null;

  const resetInactivity = () => {
    if (inactivityTimer) clearTimeout(inactivityTimer);
    inactivityTimer = setTimeout(() => abortWith("stream_inactivity_timeout"), timeouts.streamInactivityTimeoutMs);
  };

  const startedInfer = Date.now();
  let ttftMs = 0;
  let firstChunkMs = 0;
  let outputTokens = 0;
  let inputTokens = 0;
  let evalDurationNs = 0;
  let loadDurationMs = 0;
  let promptEvalDurationMs = 0;
  let totalDurationMs = 0;
  let doneFlag = false;
  let doneReason = "";
  let thinkingChars = 0;
  let emittedVisibleChars = 0;
  let announcedGenerating = false;
  let filter = null;

  try {
    if (onStage) {
      onStage(isModelLoaded ? "connecting" : "preparing_model");
    }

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
      ...(think !== null && think !== undefined ? { think } : {}),
      keep_alive: keepAlive,
      options: {
        num_ctx: numCtx,
        num_predict: maxTokens,
        temperature,
        top_p: 0.9,
        repeat_penalty: 1.12,
        repeat_last_n: 128,
      },
    };

    const res = await fetch(`${OLLAMA_HOST}/api/chat`, {
      method: "POST",
      signal: combinedCtrl.signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

    clearTimeout(connectTimer);
    connectTimer = null;

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      if (/out of memory|cuda|vram/i.test(errText)) {
        await unloadOllamaModel(model);
        throw Object.assign(new Error("GPU memory limit reached"), { code: "OOM", detail: errText.slice(0, 200) });
      }
      throw Object.assign(new Error(`Ollama HTTP ${res.status}: ${errText.slice(0, 160)}`), {
        code: "OLLAMA_HTTP",
        retryable: res.status >= 500,
      });
    }

    inferenceQueue.activeModel = model;

    // Now start first-token timer and stream inactivity timer
    firstTokenTimer = setTimeout(() => abortWith("first_token_timeout"), timeouts.firstTokenTimeoutMs);
    resetInactivity();

    let visibleTailBuf = "";
    let repetitionTriggered = false;
    let cleanPrefixBeforeLoop = "";

    function detectTrailingRepetitionLoop(str) {
      if (str.length < 180) return null;
      const tail = str.slice(-420);
      // Detect any 16..90 char phrase repeated 4+ times consecutively at the tail (catches Sinhala & English token loops)
      const m = tail.match(/(.{16,90}?)\1{3,}/s);
      if (!m) return null;
      const idxInTail = tail.indexOf(m[0]);
      const cutPos = str.length - tail.length + idxInTail;
      return str.slice(0, cutPos).trimEnd();
    }

    filter = createThinkStreamFilter((visibleChunk) => {
      if (repetitionTriggered) return;
      if (!ttftMs) ttftMs = Date.now() - startedInfer;
      if (!announcedGenerating) {
        announcedGenerating = true;
        if (onStage) onStage("generating");
      }
      emittedVisibleChars += visibleChunk.length;
      visibleTailBuf += visibleChunk;
      if (visibleTailBuf.length > 600) {
        visibleTailBuf = visibleTailBuf.slice(-500);
      }
      if (emittedVisibleChars >= 220 && emittedVisibleChars % 40 < visibleChunk.length) {
        const cleanCut = detectTrailingRepetitionLoop(filter ? filter.getText() : visibleTailBuf);
        if (cleanCut !== null) {
          repetitionTriggered = true;
          cleanPrefixBeforeLoop = cleanCut;
          doneReason = "repetition_guard";
          combinedCtrl.abort();
          return;
        }
      }
      if (onToken) onToken(visibleChunk);
    });

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done || repetitionTriggered) break;
        resetInactivity();

        buf += decoder.decode(value, { stream: true });
        let nl;
        while ((nl = buf.indexOf("\n")) !== -1) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          try {
            const parsed = JSON.parse(line);
            if (parsed?.error) {
              throw Object.assign(new Error(String(parsed.error)), { code: "OLLAMA_STREAM_ERROR" });
            }
            // Track hidden thinking tokens separately (never emit to students!)
            const thinkDelta = parsed?.message?.thinking || "";
            if (thinkDelta) {
              if (!firstChunkMs) {
                firstChunkMs = Date.now() - startedInfer;
                if (firstTokenTimer) {
                  clearTimeout(firstTokenTimer);
                  firstTokenTimer = null;
                }
                if (onStage) onStage("reasoning");
              }
              thinkingChars += thinkDelta.length;
            }
            const delta = parsed?.message?.content || "";
            if (delta) {
              if (!firstChunkMs) {
                firstChunkMs = Date.now() - startedInfer;
                if (firstTokenTimer) {
                  clearTimeout(firstTokenTimer);
                  firstTokenTimer = null;
                }
              }
              filter.push(delta);
              if (repetitionTriggered) break;
            }
            if (parsed.done) {
              doneFlag = true;
              doneReason = String(parsed.done_reason || "stop");
              outputTokens = Number(parsed.eval_count || 0);
              inputTokens = Number(parsed.prompt_eval_count || 0);
              evalDurationNs = Number(parsed.eval_duration || 0);
              loadDurationMs = Math.round(Number(parsed.load_duration || 0) / 1e6);
              promptEvalDurationMs = Math.round(Number(parsed.prompt_eval_duration || 0) / 1e6);
              totalDurationMs = Math.round(Number(parsed.total_duration || 0) / 1e6);
            }
          } catch (parseErr) {
            if (parseErr?.code === "OLLAMA_STREAM_ERROR") throw parseErr;
            // ignore partial JSON chunk
          }
        }
        if (repetitionTriggered) break;
      }
    } catch (readErr) {
      if (!repetitionTriggered) throw readErr;
    }

    const finalText = repetitionTriggered
      ? stripThinkBlocks(cleanPrefixBeforeLoop || filter.getText())
      : stripThinkBlocks(filter.flush());
    const totalMs = Date.now() - startedInfer;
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
      done: doneFlag,
      doneReason: doneReason || (outputTokens >= maxTokens ? "length" : "stop"),
      inputTokens,
      outputTokens,
      numCtx,
      numPredict: maxTokens,
      thinkingChars,
      loadDurationMs,
      promptEvalDurationMs,
      totalDurationMs: totalDurationMs || totalMs,
      ttftMs: ttftMs || firstChunkMs || totalMs,
      latencyMs: totalMs,
      tokensPerSec: tokPerSec,
      costUsd: 0,
      emittedVisibleChars,
    };
  } catch (err) {
    const partialSnapshot = filter ? stripThinkBlocks(filter.getText()) : "";
    if (abortReason === "cancelled" || err?.code === "CANCELLED") {
      throw Object.assign(new Error("Generation stopped"), { code: "CANCELLED", emittedVisibleChars, partialText: partialSnapshot });
    }
    if (abortReason === "connect_timeout") {
      throw Object.assign(new Error("Local AI connection timed out while initializing"), {
        code: "CONNECT_TIMEOUT",
        retryable: emittedVisibleChars === 0,
        emittedVisibleChars,
        partialText: partialSnapshot,
      });
    }
    if (abortReason === "first_token_timeout") {
      throw Object.assign(new Error("Local AI model took too long to produce the first token"), {
        code: "FIRST_TOKEN_TIMEOUT",
        retryable: emittedVisibleChars === 0,
        emittedVisibleChars,
        partialText: partialSnapshot,
      });
    }
    if (abortReason === "stream_inactivity_timeout") {
      throw Object.assign(new Error("Local AI stream paused unexpectedly"), {
        code: "STREAM_INACTIVITY_TIMEOUT",
        retryable: emittedVisibleChars === 0,
        emittedVisibleChars,
        partialText: partialSnapshot,
      });
    }
    if (abortReason === "total_timeout") {
      throw Object.assign(new Error("Local AI exceeded maximum generation time"), {
        code: "TOTAL_TIMEOUT",
        retryable: false,
        emittedVisibleChars,
        partialText: partialSnapshot,
      });
    }
    if (err?.code) {
      throw Object.assign(err, { emittedVisibleChars, partialText: partialSnapshot });
    }
    throw Object.assign(new Error(err?.message || "Local AI service unreachable"), {
      code: "OLLAMA_UNREACHABLE",
      retryable: emittedVisibleChars === 0,
      emittedVisibleChars,
      partialText: partialSnapshot,
    });
  } finally {
    if (connectTimer) clearTimeout(connectTimer);
    if (firstTokenTimer) clearTimeout(firstTokenTimer);
    if (inactivityTimer) clearTimeout(inactivityTimer);
    clearTimeout(totalTimer);
    queueCtrl.signal.removeEventListener("abort", onQueueAbort);
    if (externalSignal) externalSignal.removeEventListener("abort", onExtAbort);
  }
}

export async function generateWithOllama({
  requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  model,
  messages,
  images,
  numCtx = 8192,
  maxTokens = 4096,
  temperature = 0.25,
  timeoutMs = null,
  keepAlive = null,
  onToken = null,
  onStage = null,
  externalSignal = null,
  think = "auto",
  maxRetries = 1,
}) {
  const env = getAiEnvConfig();
  const effectiveKeepAlive = keepAlive || env.keepAlive;
  const timeouts = {
    connectTimeoutMs: env.timeouts.connectTimeoutMs,
    modelInitTimeoutMs: env.timeouts.modelInitTimeoutMs,
    firstTokenTimeoutMs: env.timeouts.firstTokenTimeoutMs,
    streamInactivityTimeoutMs: env.timeouts.streamInactivityTimeoutMs,
    totalTimeoutMs: timeoutMs ? Math.max(60000, Number(timeoutMs)) : env.timeouts.totalTimeoutMs,
  };

  const startedQueue = Date.now();

  return inferenceQueue.enqueue(requestId, async (queueCtrl) => {
    // Resolve installed model & live VRAM state before running
    const resolved = await resolveInstalledOllamaModel(model);
    if (!resolved.reachable) {
      throw Object.assign(new Error("Local Ollama service is not reachable at 127.0.0.1:11434"), {
        code: "OLLAMA_UNREACHABLE",
      });
    }
    if (!resolved.model) {
      throw Object.assign(new Error("No local Ollama language model is installed yet."), {
        code: "MODEL_NOT_INSTALLED",
      });
    }

    const activeTargetModel = resolved.model;
    const isModelLoaded = resolved.loaded;
    // qwen3:4b (non-instruct tag) uses Thinking-2507 weights whose template requires think:true to avoid leaking raw monologue.
    // Dedicated -instruct tags (qwen3:4b-instruct-2507-q4_K_M) and non-Qwen models (gemma3:4b, translategemma:4b) should NOT send think:false/true.
    const isGemmaOrNonThinking = /^gemma|^translategemma|^llama|^mistral|^aya/i.test(activeTargetModel);
    const isThinkingOnlyQwen = !isGemmaOrNonThinking && (/^qwen3:4b$/i.test(activeTargetModel) || /thinking/i.test(activeTargetModel));
    const effectiveThink =
      think === "auto"
        ? isGemmaOrNonThinking
          ? undefined
          : isThinkingOnlyQwen
            ? true
            : /instruct/i.test(activeTargetModel)
              ? undefined
              : false
        : isGemmaOrNonThinking
          ? undefined
          : think;
    const effectiveMaxTokens = isThinkingOnlyQwen ? Math.max(maxTokens, 3600) : maxTokens;

    // Sequential VRAM protection: if switching models (e.g. text <-> vision), unload previous first!
    if (inferenceQueue.activeModel && inferenceQueue.activeModel !== activeTargetModel) {
      if (onStage) onStage("preparing_model");
      await unloadOllamaModel(inferenceQueue.activeModel);
    }

    let attempt = 0;
    let lastErr = null;
    while (attempt <= maxRetries) {
      try {
        const res = await runSingleOllamaAttempt({
          model: activeTargetModel,
          messages,
          images,
          numCtx,
          maxTokens: effectiveMaxTokens,
          temperature,
          keepAlive: effectiveKeepAlive,
          think: effectiveThink,
          timeouts,
          isModelLoaded: attempt === 0 ? isModelLoaded : false,
          queueCtrl,
          externalSignal,
          onToken,
          onStage,
        });
        return {
          ...res,
          queueWaitMs: Math.max(0, Date.now() - startedQueue - res.latencyMs),
          retries: attempt,
        };
      } catch (err) {
        lastErr = err;
        // Never retry cancellations, OOMs, or failures after visible tokens already streamed
        if (
          err?.code === "CANCELLED" ||
          err?.code === "OOM" ||
          !err?.retryable ||
          (err?.emittedVisibleChars || 0) > 0 ||
          attempt >= maxRetries
        ) {
          throw err;
        }
        attempt++;
        inferenceQueue.stats.retries++;
        await new Promise((r) => setTimeout(r, 800));
      }
    }
    throw lastErr;
  });
}

// Resolve whether local Ollama should be used (respects VITEST isolation + strict $0.00 cap)
export function resolveActiveProvider(dbConfig) {
  const env = getAiEnvConfig();
  // Keep automated Vitest tests deterministic when provider is explicitly local-demo
  if (
    process.env.VITEST &&
    (!dbConfig?.provider || dbConfig.provider === "local-demo" || env.aiProvider === "local-demo") &&
    env.aiProvider !== "ollama"
  ) {
    return { mode: "local-demo", provider: "local-demo", model: env.textModel, visionModel: env.visionModel, costCapUsd: 0 };
  }

  const configuredProvider = dbConfig?.provider || (env.aiProvider || "ollama");
  const cloudAllowed =
    env.cloudEnabled &&
    Boolean(dbConfig?.cloud_enabled) &&
    Number(dbConfig?.spending_cap_usd ?? dbConfig?.monthly_cap_usd ?? 0) > 0 &&
    env.spendingCapUsd > 0;

  if (["openai", "anthropic", "gemini"].includes(configuredProvider) && !cloudAllowed) {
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
    sinhalaModel: dbConfig?.sinhala_model || env.sinhalaModel,
    multilingualStrategy: dbConfig?.multilingual_strategy || "auto_best",
    visionModel: dbConfig?.vision_model || env.visionModel,
    costCapUsd: cloudAllowed ? Math.min(env.spendingCapUsd, Number(dbConfig?.spending_cap_usd || 0)) : 0,
  };
}

// Resolve whether a dedicated Sinhala-capable local model (e.g. gemma3:4b) is installed in Ollama
export async function resolveSinhalaCapableModel(preferredSinhalaModel, fallbackTextModel) {
  const health = await checkOllamaHealth(3000);
  if (!health.reachable) return { model: fallbackTextModel, isDedicatedSinhala: false, reachable: false };
  const installed = health.models.map((m) => m.name);
  if (preferredSinhalaModel && installed.includes(preferredSinhalaModel)) {
    return { model: preferredSinhalaModel, isDedicatedSinhala: true, reachable: true };
  }
  const gemmaCandidate = health.models.find((m) => /^gemma3:4b/i.test(m.name) || /^gemma3:/i.test(m.name) || /^gemma2:/i.test(m.name));
  if (gemmaCandidate) {
    return { model: gemmaCandidate.name, isDedicatedSinhala: true, reachable: true };
  }
  return { model: fallbackTextModel, isDedicatedSinhala: false, reachable: true };
}
