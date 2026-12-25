// Sprint 03.4B.1 — Zero-Cost ($0.00) Free-Tier AI Provider Registry & Backend Adapters
// Strictly enforces $0.00 maximum paid AI expenditure:
// - NEVER exposes API keys to client bundles, logs, or API responses.
// - HARD-BLOCKS paid endpoints, non-":free" OpenRouter slugs, Cerebras (card-required trial), OpenAI, and Anthropic.
// - HARD-RESTRICTS Google Gemini Developer API Free Tier to verified 18+ owner/staff evaluation ONLY
//   (per official Gemini API Additional Terms prohibiting apps directed to/likely accessed by under-18 users).

export const PAID_BLOCKED_PROVIDERS = new Set([
  "openai",
  "anthropic",
  "azure",
  "bedrock",
  "vertex",
  "cohere",
  "cerebras",
  "cerebras_trial",
  "gemini_paid",
  "mistral_paid",
]);

export const FREE_PROVIDER_CATALOG = {
  ollama_local: {
    id: "ollama_local",
    label: "Local Ollama (GPU/CPU Offline)",
    tier: "local_zero_cost",
    costUsd: 0,
    requiresApiKey: false,
    requiresPaymentMethod: false,
    autoCharges: false,
    sriLankaAvailable: true,
    allowUnder18: true,
    trainsOnData: false,
    dataRetention: "100% local on-device — zero external transmission",
    docsUrl: "https://ollama.com/",
    consoleUrl: null,
    resetPeriod: "none",
    publishedLimits: { rpm: 999, rpd: 999999, tpm: 999999, tpd: 999999999 },
    conservativeLimits: { rpm: 60, rpd: 100000, tpm: 500000, tpd: 50000000 },
    defaultModels: {
      en: "qwen3:4b-instruct-2507-q4_K_M",
      si: "qwen3:4b-instruct-2507-q4_K_M+madlad400-3b-mt-ct2-int8",
      singlish: "gemma3:4b",
    },
    capabilities: { streaming: true, multimodal: false, sinhalaNative: false, maxCtx: 8192 },
  },
  groq_free: {
    id: "groq_free",
    label: "GroqCloud (Free Tier)",
    tier: "free_cloud",
    costUsd: 0,
    requiresApiKey: true,
    envKey: "GROQ_API_KEY",
    envModel: "GROQ_FREE_MODEL",
    requiresPaymentMethod: false,
    autoCharges: false,
    sriLankaAvailable: true,
    allowUnder18: true, // 13+ with guardian consent & zero-data-retention default
    trainsOnData: false,
    dataRetention: "Zero inference data retention by default (max 30d abuse/error logs)",
    docsUrl: "https://console.groq.com/docs/rate-limits",
    privacyUrl: "https://console.groq.com/docs/your-data",
    consoleUrl: "https://console.groq.com/keys",
    resetPeriod: "daily_utc",
    publishedLimits: { rpm: 10, rpd: 100, tpm: 8000, tpd: 200000 },
    conservativeLimits: { rpm: 8, rpd: 85, tpm: 6500, tpd: 170000 },
    defaultModels: {
      en: "openai/gpt-oss-120b",
      si: "openai/gpt-oss-120b",
      singlish: "openai/gpt-oss-120b",
      alt: "qwen/qwen3.8-27b",
      fast: "openai/gpt-oss-20b",
    },
    capabilities: { streaming: true, multimodal: true, sinhalaNative: true, maxCtx: 131072 },
  },
  openrouter_free: {
    id: "openrouter_free",
    label: "OpenRouter (Strict :free Models Only)",
    tier: "free_cloud",
    costUsd: 0,
    requiresApiKey: true,
    envKey: "OPENROUTER_API_KEY",
    envModel: "OPENROUTER_FREE_MODEL",
    requiresPaymentMethod: false,
    autoCharges: false,
    sriLankaAvailable: true,
    allowUnder18: true, // Allowed ONLY for anonymized non-private Q&A with consent + privacy filter note
    trainsOnData: true, // Third-party free hosts may log/train unless OpenRouter ZDR toggle is enabled
    dataRetention: "OpenRouter does not store prompts, but free upstream hosts may log/train unless ZDR filter is enabled in console",
    docsUrl: "https://openrouter.ai/docs/guides/routing/routers/free-models-router",
    privacyUrl: "https://openrouter.ai/docs/guides/privacy/logging",
    consoleUrl: "https://openrouter.ai/keys",
    resetPeriod: "daily_utc",
    publishedLimits: { rpm: 20, rpd: 50, tpm: 64000, tpd: 500000 },
    conservativeLimits: { rpm: 15, rpd: 42, tpm: 48000, tpd: 400000 },
    defaultModels: {
      en: "google/gemma-3-27b-it:free",
      si: "google/gemma-3-27b-it:free",
      singlish: "google/gemma-3-27b-it:free",
      alt: "openrouter/free",
    },
    capabilities: { streaming: true, multimodal: true, sinhalaNative: true, maxCtx: 65536 },
  },
  cloudflare_free: {
    id: "cloudflare_free",
    label: "Cloudflare Workers AI (Free 10K Neurons/day)",
    tier: "free_cloud",
    costUsd: 0,
    requiresApiKey: true,
    envKey: "CLOUDFLARE_API_TOKEN",
    envAccountKey: "CLOUDFLARE_ACCOUNT_ID",
    envModel: "CLOUDFLARE_FREE_MODEL",
    requiresPaymentMethod: false,
    autoCharges: false,
    sriLankaAvailable: true,
    allowUnder18: true,
    trainsOnData: false,
    dataRetention: "Does not train on Workers AI customer prompts by default; fails closed at 10,000 neurons/day",
    docsUrl: "https://developers.cloudflare.com/workers-ai/platform/pricing/",
    consoleUrl: "https://dash.cloudflare.com/profile/api-tokens",
    resetPeriod: "daily_utc",
    publishedLimits: { rpm: 30, rpd: 120, tpm: 32000, tpd: 120000 },
    conservativeLimits: { rpm: 15, rpd: 80, tpm: 20000, tpd: 80000 },
    defaultModels: {
      en: "@cf/google/gemma-3-12b-it",
      si: "@cf/google/gemma-3-12b-it",
      singlish: "@cf/google/gemma-3-12b-it",
    },
    capabilities: { streaming: false, multimodal: false, sinhalaNative: true, maxCtx: 32768 },
  },
  gemini_free_eval: {
    id: "gemini_free_eval",
    label: "Google Gemini Developer API (Free Tier — 18+ Staff Eval Only)",
    tier: "free_cloud_eval_only",
    costUsd: 0,
    requiresApiKey: true,
    envKey: "GEMINI_API_KEY",
    envModel: "GEMINI_FREE_MODEL",
    requiresPaymentMethod: false,
    autoCharges: false,
    sriLankaAvailable: true,
    allowUnder18: false, // HARD-BLOCKED for students per official Gemini API Additional Terms (18+ only)
    trainsOnData: true, // Free tier content may be reviewed/used by Google to improve products
    dataRetention: "Free tier prompts/completions may be reviewed & used to improve Google products; restricted to 18+ owner/staff evaluation only",
    docsUrl: "https://ai.google.dev/gemini-api/docs/rate-limits",
    termsUrl: "https://ai.google.dev/gemini-api/terms",
    consoleUrl: "https://aistudio.google.com/apikey",
    resetPeriod: "daily_pacific",
    publishedLimits: { rpm: 5, rpd: 50, tpm: 250000, tpd: 1000000 },
    conservativeLimits: { rpm: 4, rpd: 40, tpm: 150000, tpd: 600000 },
    defaultModels: {
      en: "gemini-2.5-flash",
      si: "gemini-2.5-flash",
      singlish: "gemini-2.5-flash",
    },
    capabilities: { streaming: true, multimodal: true, sinhalaNative: true, maxCtx: 1048576 },
  },
};

export function isValidFreeOpenRouterModel(modelId) {
  const m = String(modelId || "").trim();
  return m === "openrouter/free" || /:free$/i.test(m);
}

// Non-negotiable $0.00 safety invariant: blocks any paid provider, non-free OpenRouter slug, or under-18 Gemini call.
export function assertZeroCostEndpoint({ providerId, modelId = "", requesterRole = "student", verified18Plus = false }) {
  const pid = String(providerId || "").trim().toLowerCase();
  if (PAID_BLOCKED_PROVIDERS.has(pid) || !FREE_PROVIDER_CATALOG[pid]) {
    throw Object.assign(
      new Error(`Zero-cost policy violation: provider "${pid || "unknown"}" is paid or not in the approved $0.00 catalog.`),
      { code: "PAID_PROVIDER_BLOCKED", status: 403 },
    );
  }
  const spec = FREE_PROVIDER_CATALOG[pid];
  if (spec.costUsd > 0 || spec.requiresPaymentMethod || spec.autoCharges) {
    throw Object.assign(new Error(`Zero-cost policy violation: provider "${pid}" can incur charges.`), {
      code: "PAID_PROVIDER_BLOCKED",
      status: 403,
    });
  }
  if (pid === "openrouter_free" && modelId && !isValidFreeOpenRouterModel(modelId)) {
    throw Object.assign(
      new Error(`Zero-cost OpenRouter guard: model "${modelId}" does not carry the mandatory ":free" suffix.`),
      { code: "PAID_MODEL_BLOCKED", status: 403 },
    );
  }
  if (pid === "gemini_free_eval") {
    const isAdultStaff = (requesterRole === "owner" || requesterRole === "staff") && verified18Plus === true;
    if (!isAdultStaff) {
      throw Object.assign(
        new Error("Gemini Developer API Free Tier is strictly restricted to verified 18+ owner/staff evaluation per Google AI Studio Terms."),
        { code: "AGE_RESTRICTED_18PLUS", status: 403 },
      );
    }
  }
  return spec;
}

export function isProviderConfigured(providerId) {
  const spec = FREE_PROVIDER_CATALOG[providerId];
  if (!spec) return false;
  if (!spec.requiresApiKey) return true;
  if (providerId === "cloudflare_free") {
    return Boolean(String(process.env.CLOUDFLARE_API_TOKEN || "").trim() && String(process.env.CLOUDFLARE_ACCOUNT_ID || "").trim());
  }
  return Boolean(String(process.env[spec.envKey] || "").trim());
}

export function getProviderModelId(providerId, lang = "si", overrideModel = "") {
  const spec = FREE_PROVIDER_CATALOG[providerId];
  if (!spec) return "";
  const explicit = String(overrideModel || "").trim();
  if (explicit) {
    if (providerId === "openrouter_free" && !isValidFreeOpenRouterModel(explicit)) {
      return spec.defaultModels.si;
    }
    return explicit;
  }
  const envVal = spec.envModel ? String(process.env[spec.envModel] || "").trim() : "";
  if (envVal) {
    if (providerId === "openrouter_free" && !isValidFreeOpenRouterModel(envVal)) {
      return spec.defaultModels.si;
    }
    return envVal;
  }
  return spec.defaultModels[lang] || spec.defaultModels.si || spec.defaultModels.en || "";
}

// Public/admin safe summary — NEVER includes API keys or even key prefixes/suffixes!
export function getConfiguredFreeProvidersStatus() {
  return Object.values(FREE_PROVIDER_CATALOG).map((spec) => ({
    id: spec.id,
    label: spec.label,
    tier: spec.tier,
    cost_usd: 0,
    configured: isProviderConfigured(spec.id),
    requires_api_key: spec.requiresApiKey,
    env_var: spec.envKey || null,
    requires_payment_method: spec.requiresPaymentMethod,
    auto_charges: spec.autoCharges,
    sri_lanka_available: spec.sriLankaAvailable,
    allow_under_18: spec.allowUnder18,
    trains_on_data: spec.trainsOnData,
    data_retention: spec.dataRetention,
    docs_url: spec.docsUrl,
    console_url: spec.consoleUrl,
    reset_period: spec.resetPeriod,
    active_model: getProviderModelId(spec.id, "si"),
    published_limits: spec.publishedLimits,
    conservative_limits: spec.conservativeLimits,
    capabilities: spec.capabilities,
  }));
}

function parseRetryAfterMs(headers) {
  const raw = headers?.get?.("retry-after") || headers?.get?.("x-ratelimit-reset-requests") || "";
  if (!raw) return 60000;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0) return Math.min(300000, Math.max(5000, num * 1000));
  const secMatch = String(raw).match(/(\d+(?:\.\d+)?)s/i);
  if (secMatch) return Math.min(300000, Math.max(5000, Number(secMatch[1]) * 1000));
  return 60000;
}

// Sanitize provider error strings so no Authorization/API-key material can ever appear in logs or UI
function sanitizeErrorText(raw) {
  return String(raw || "")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/key=[A-Za-z0-9._-]+/gi, "key=[REDACTED]")
    .replace(/(gsk_|sk-or-|AIza)[A-Za-z0-9._-]+/g, "[REDACTED_KEY]")
    .slice(0, 320);
}

// Shared OpenAI-compatible SSE & JSON caller used by GroqCloud Free and OpenRouter :free
async function callOpenAiCompatibleFree({
  providerId,
  endpoint,
  apiKey,
  extraHeaders = {},
  model,
  messages,
  maxTokens = 1600,
  temperature = 0.2,
  timeoutMs = 60000,
  onToken = null,
  externalSignal = null,
  fetchImpl = fetch,
}) {
  const started = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort("TIMEOUT"), timeoutMs);
  const onAbort = () => ctrl.abort("CANCELLED");
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      throw Object.assign(new Error("Request cancelled"), { code: "CANCELLED" });
    }
    externalSignal.addEventListener("abort", onAbort, { once: true });
  }

  try {
    const stream = Boolean(onToken);
    const res = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders,
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: Math.min(4096, Math.max(128, Number(maxTokens) || 1600)),
        temperature,
        stream,
      }),
      signal: ctrl.signal,
    });

    if (res.status === 429) {
      const retryAfterMs = parseRetryAfterMs(res.headers);
      throw Object.assign(new Error(`Free-tier rate limit reached for ${providerId}`), {
        code: "RATE_LIMITED_429",
        status: 429,
        retryAfterMs,
        providerId,
      });
    }
    if (res.status === 401 || res.status === 403) {
      throw Object.assign(new Error(`Invalid or unauthorized API credentials for ${providerId}`), {
        code: "AUTH_ERROR",
        status: res.status,
        providerId,
      });
    }
    if (!res.ok) {
      const errBody = sanitizeErrorText(await res.text().catch(() => ""));
      throw Object.assign(new Error(`Free provider ${providerId} returned HTTP ${res.status}: ${errBody}`), {
        code: "PROVIDER_HTTP_ERROR",
        status: res.status,
        providerId,
      });
    }

    let text = "";
    let ttftMs = 0;
    let inputTokens = 0;
    let outputTokens = 0;
    let doneReason = "stop";

    if (stream && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split(/\r?\n/);
        buf = lines.pop() || "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const parsed = JSON.parse(payload);
            const delta = parsed?.choices?.[0]?.delta?.content || "";
            if (delta) {
              if (!ttftMs) ttftMs = Date.now() - started;
              text += delta;
              onToken(delta);
            }
            const finish = parsed?.choices?.[0]?.finish_reason;
            if (finish) doneReason = finish;
            if (parsed?.usage) {
              inputTokens = Number(parsed.usage.prompt_tokens || inputTokens);
              outputTokens = Number(parsed.usage.completion_tokens || outputTokens);
            }
          } catch {
            // Skip partial chunk
          }
        }
      }
    } else {
      const data = await res.json();
      ttftMs = Date.now() - started;
      text = String(data?.choices?.[0]?.message?.content || "").trim();
      doneReason = data?.choices?.[0]?.finish_reason || "stop";
      inputTokens = Number(data?.usage?.prompt_tokens || 0);
      outputTokens = Number(data?.usage?.completion_tokens || 0);
      if (onToken && text) onToken(text);
    }

    const latencyMs = Math.max(1, Date.now() - started);
    if (!outputTokens && text) outputTokens = Math.max(1, Math.round(text.length / 4));
    const tokensPerSec = Number((outputTokens / Math.max(0.05, latencyMs / 1000)).toFixed(2));
    return {
      ok: true,
      providerId,
      model,
      text: text.trim(),
      ttftMs: ttftMs || latencyMs,
      latencyMs,
      inputTokens,
      outputTokens,
      tokensPerSec,
      doneReason,
      costUsd: 0,
    };
  } catch (err) {
    if (err?.code) throw err;
    if (ctrl.signal.aborted) {
      const reason = ctrl.signal.reason === "CANCELLED" ? "CANCELLED" : "TIMEOUT";
      throw Object.assign(new Error(`${providerId} request ${reason.toLowerCase()}`), { code: reason, providerId });
    }
    throw Object.assign(new Error(sanitizeErrorText(err?.message || "Network error")), {
      code: "NETWORK_ERROR",
      providerId,
    });
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener("abort", onAbort);
  }
}

export async function generateWithFreeProvider({
  providerId,
  model = "",
  messages = [],
  maxTokens = 1600,
  temperature = 0.2,
  timeoutMs = 60000,
  onToken = null,
  externalSignal = null,
  requesterRole = "student",
  verified18Plus = false,
  fetchImpl = fetch,
}) {
  const effectiveModel = getProviderModelId(providerId, "si", model);
  assertZeroCostEndpoint({ providerId, modelId: effectiveModel, requesterRole, verified18Plus });

  if (!isProviderConfigured(providerId)) {
    throw Object.assign(new Error(`Free provider "${providerId}" credentials are not configured in server environment.`), {
      code: "NOT_CONFIGURED",
      providerId,
    });
  }

  if (providerId === "groq_free") {
    return callOpenAiCompatibleFree({
      providerId,
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: process.env.GROQ_API_KEY.trim(),
      model: effectiveModel,
      messages,
      maxTokens,
      temperature,
      timeoutMs,
      onToken,
      externalSignal,
      fetchImpl,
    });
  }

  if (providerId === "openrouter_free") {
    if (!isValidFreeOpenRouterModel(effectiveModel)) {
      throw Object.assign(new Error("Blocked non-free OpenRouter model."), { code: "PAID_MODEL_BLOCKED", status: 403 });
    }
    return callOpenAiCompatibleFree({
      providerId,
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      apiKey: process.env.OPENROUTER_API_KEY.trim(),
      extraHeaders: {
        "HTTP-Referer": process.env.IA_PUBLIC_BASE_URL || "https://integral-academy.local",
        "X-Title": "Integral Academy LMS (Zero-Cost Student Tutor)",
      },
      model: effectiveModel,
      messages,
      maxTokens,
      temperature,
      timeoutMs,
      onToken,
      externalSignal,
      fetchImpl,
    });
  }

  if (providerId === "cloudflare_free") {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID.trim();
    const apiToken = process.env.CLOUDFLARE_API_TOKEN.trim();
    const started = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort("TIMEOUT"), timeoutMs);
    try {
      const res = await fetchImpl(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${effectiveModel}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiToken}`,
          },
          body: JSON.stringify({ messages, max_tokens: Math.min(2048, Number(maxTokens) || 1200), temperature }),
          signal: ctrl.signal,
        },
      );
      if (res.status === 429) {
        throw Object.assign(new Error("Cloudflare Workers AI free daily neuron cap reached"), {
          code: "RATE_LIMITED_429",
          status: 429,
          retryAfterMs: parseRetryAfterMs(res.headers),
          providerId,
        });
      }
      if (res.status === 401 || res.status === 403) {
        throw Object.assign(new Error("Invalid Cloudflare Workers AI credentials"), { code: "AUTH_ERROR", status: res.status, providerId });
      }
      if (!res.ok) {
        throw Object.assign(new Error(`Cloudflare Workers AI HTTP ${res.status}`), { code: "PROVIDER_HTTP_ERROR", status: res.status, providerId });
      }
      const data = await res.json();
      const text = String(data?.result?.response || "").trim();
      const latencyMs = Math.max(1, Date.now() - started);
      if (onToken && text) onToken(text);
      const outputTokens = Math.max(1, Math.round(text.length / 4));
      return {
        ok: true,
        providerId,
        model: effectiveModel,
        text,
        ttftMs: latencyMs,
        latencyMs,
        inputTokens: Math.round(JSON.stringify(messages).length / 4),
        outputTokens,
        tokensPerSec: Number((outputTokens / Math.max(0.05, latencyMs / 1000)).toFixed(2)),
        doneReason: "stop",
        costUsd: 0,
      };
    } catch (err) {
      if (err?.code) throw err;
      throw Object.assign(new Error(sanitizeErrorText(err?.message || "Cloudflare network error")), { code: "NETWORK_ERROR", providerId });
    } finally {
      clearTimeout(timer);
    }
  }

  if (providerId === "gemini_free_eval") {
    const apiKey = process.env.GEMINI_API_KEY.trim();
    const started = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort("TIMEOUT"), timeoutMs);
    try {
      const sysParts = messages.filter((m) => m.role === "system").map((m) => ({ text: String(m.content || "") }));
      const contents = messages
        .filter((m) => m.role !== "system")
        .map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: String(m.content || "") }],
        }));
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(effectiveModel)}:generateContent`;
      const res = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          ...(sysParts.length ? { systemInstruction: { parts: sysParts } } : {}),
          contents,
          generationConfig: {
            maxOutputTokens: Math.min(4096, Math.max(256, Number(maxTokens) || 1600)),
            temperature,
          },
        }),
        signal: ctrl.signal,
      });
      if (res.status === 429) {
        throw Object.assign(new Error("Gemini Developer API Free Tier rate limit reached"), {
          code: "RATE_LIMITED_429",
          status: 429,
          retryAfterMs: parseRetryAfterMs(res.headers),
          providerId,
        });
      }
      if (res.status === 401 || res.status === 403) {
        throw Object.assign(new Error("Gemini API key unauthorized or ineligible for Free Tier"), {
          code: "AUTH_ERROR",
          status: res.status,
          providerId,
        });
      }
      if (!res.ok) {
        const errBody = sanitizeErrorText(await res.text().catch(() => ""));
        throw Object.assign(new Error(`Gemini Free API HTTP ${res.status}: ${errBody}`), {
          code: "PROVIDER_HTTP_ERROR",
          status: res.status,
          providerId,
        });
      }
      const data = await res.json();
      const text = (data?.candidates?.[0]?.content?.parts || []).map((p) => p?.text || "").join("").trim();
      const latencyMs = Math.max(1, Date.now() - started);
      if (onToken && text) onToken(text);
      const inputTokens = Number(data?.usageMetadata?.promptTokenCount || 0);
      const outputTokens = Number(data?.usageMetadata?.candidatesTokenCount || Math.max(1, Math.round(text.length / 4)));
      return {
        ok: true,
        providerId,
        model: effectiveModel,
        text,
        ttftMs: latencyMs,
        latencyMs,
        inputTokens,
        outputTokens,
        tokensPerSec: Number((outputTokens / Math.max(0.05, latencyMs / 1000)).toFixed(2)),
        doneReason: data?.candidates?.[0]?.finishReason || "STOP",
        costUsd: 0,
      };
    } catch (err) {
      if (err?.code) throw err;
      throw Object.assign(new Error(sanitizeErrorText(err?.message || "Gemini network error")), { code: "NETWORK_ERROR", providerId });
    } finally {
      clearTimeout(timer);
    }
  }

  throw Object.assign(new Error(`Unsupported free provider adapter: ${providerId}`), { code: "UNSUPPORTED_PROVIDER" });
}
