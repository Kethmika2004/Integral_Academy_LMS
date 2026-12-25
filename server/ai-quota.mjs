// Sprint 03.4B.1 — Persistent Zero-Cost Provider Quota Manager & Rate-Limit Backoff Controller
// Tracks daily requests, input/output tokens, HTTP 429 cooldowns, per-student daily/minute caps,
// conservative global free caps, and student external-processing consent (strictly $0.00 expenditure).

import { FREE_PROVIDER_CATALOG, getConfiguredFreeProvidersStatus, getLastProviderRateLimits } from "./ai-free-providers.mjs";

// In-memory rate-limit backoff & short-window per-student minute limiter (complemented by PostgreSQL daily persistence)
const providerBackoffUntil = new Map(); // providerId -> epochMs
const studentMinuteBuckets = new Map(); // accountId -> number[] (timestamps in last 60s)

export function utcDayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function clearQuotaBackoffCache() {
  providerBackoffUntil.clear();
  studentMinuteBuckets.clear();
}

export function setProviderBackoff(providerId, retryAfterMs = 60000) {
  const clamped = Math.min(300000, Math.max(5000, Number(retryAfterMs) || 60000));
  providerBackoffUntil.set(providerId, Date.now() + clamped);
}

export function getProviderBackoffRemainingMs(providerId) {
  const until = providerBackoffUntil.get(providerId) || 0;
  return Math.max(0, until - Date.now());
}

export function checkStudentMinuteLimit(accountId, maxPerMinute = 6) {
  const limit = Math.max(1, Math.min(30, Number(maxPerMinute) || 6));
  const now = Date.now();
  const prev = (studentMinuteBuckets.get(accountId) || []).filter((ts) => now - ts < 60000);
  if (prev.length >= limit) {
    return { allowed: false, usedInMinute: prev.length, limit, retryAfterMs: Math.max(1000, 60000 - (now - prev[0])) };
  }
  prev.push(now);
  studentMinuteBuckets.set(accountId, prev);
  return { allowed: true, usedInMinute: prev.length, limit, retryAfterMs: 0 };
}

export async function getProviderDailyUsage(sql, providerId, day = utcDayKey()) {
  if (!sql) return { requests: 0, input_tokens: 0, output_tokens: 0, rate_limit_hits: 0, errors: 0, avg_latency_ms: 0 };
  try {
    const [row] = await sql`
      select requests, input_tokens, output_tokens, rate_limit_hits, errors, total_latency_ms, last_success_at, last_error_at, last_error_code
      from ai_provider_usage
      where day = ${day}::date and provider_id = ${providerId}
    `;
    if (!row) return { requests: 0, input_tokens: 0, output_tokens: 0, rate_limit_hits: 0, errors: 0, avg_latency_ms: 0 };
    return {
      requests: Number(row.requests || 0),
      input_tokens: Number(row.input_tokens || 0),
      output_tokens: Number(row.output_tokens || 0),
      rate_limit_hits: Number(row.rate_limit_hits || 0),
      errors: Number(row.errors || 0),
      avg_latency_ms: row.requests > 0 ? Math.round(Number(row.total_latency_ms || 0) / Number(row.requests)) : 0,
      last_success_at: row.last_success_at || null,
      last_error_at: row.last_error_at || null,
      last_error_code: row.last_error_code || "",
    };
  } catch {
    return { requests: 0, input_tokens: 0, output_tokens: 0, rate_limit_hits: 0, errors: 0, avg_latency_ms: 0 };
  }
}

export async function getStudentDailyExternalCount(sql, accountId, day = utcDayKey()) {
  if (!sql || !accountId) return 0;
  try {
    const [row] = await sql`
      select count(*)::int as cnt
      from ai_provider_event
      where account = ${accountId}
        and provider_id <> 'ollama_local'
        and status = 'ok'
        and created_at >= ${day + "T00:00:00Z"}::timestamptz
    `;
    return Number(row?.cnt || 0);
  } catch {
    return 0;
  }
}

export async function checkFreeProviderQuota(sql, { providerId, accountId, cfg = {}, userRole = "student" }) {
  const spec = FREE_PROVIDER_CATALOG[providerId];
  if (!spec) return { allowed: false, reason: "unknown_provider", remainingRequests: 0 };

  if (providerId !== "ollama_local" && cfg?.emergency_external_disabled === true) {
    return { allowed: false, reason: "emergency_disabled", remainingRequests: 0 };
  }

  const backoffMs = getProviderBackoffRemainingMs(providerId);
  if (backoffMs > 0) {
    return { allowed: false, reason: "rate_limit_backoff", retryAfterMs: backoffMs, remainingRequests: 0 };
  }

  const usage = await getProviderDailyUsage(sql, providerId);
  const globalCap = Math.min(
    spec.conservativeLimits.rpd,
    Number(cfg?.global_free_daily_cap || spec.conservativeLimits.rpd),
  );
  const remainingGlobal = Math.max(0, globalCap - usage.requests);
  if (providerId !== "ollama_local" && remainingGlobal <= 0) {
    return { allowed: false, reason: "global_daily_quota_exhausted", remainingRequests: 0, usage };
  }

  if (providerId !== "ollama_local" && usage.input_tokens + usage.output_tokens >= spec.conservativeLimits.tpd) {
    return { allowed: false, reason: "daily_token_quota_exhausted", remainingRequests: 0, usage };
  }

  const isStaff = ["owner", "admin", "staff"].includes(String(userRole || "").toLowerCase());
  if (providerId !== "ollama_local" && accountId && !isStaff) {
    const studentDailyCap = Math.max(1, Number(cfg?.student_free_daily_limit || 20));
    const studentUsed = await getStudentDailyExternalCount(sql, accountId);
    if (studentUsed >= studentDailyCap) {
      return {
        allowed: false,
        reason: "student_daily_limit_reached",
        remainingRequests: 0,
        studentUsed,
        studentDailyCap,
      };
    }
  }

  return {
    allowed: true,
    reason: "ok",
    remainingRequests: remainingGlobal,
    usage,
  };
}

export async function recordProviderExecution(
  sql,
  {
    providerId,
    model = "",
    accountId = null,
    status = "ok",
    latencyMs = 0,
    inputTokens = 0,
    outputTokens = 0,
    errorCode = "",
    errorMessage = "",
    routeReason = "",
  },
) {
  if (status === "rate_limited") {
    setProviderBackoff(providerId, 60000);
  }
  if (!sql) return;
  const day = utcDayKey();
  const isOk = status === "ok";
  const isRl = status === "rate_limited";
  const isErr = !isOk && !isRl;
  try {
    await sql`
      insert into ai_provider_usage(
        day, provider_id, requests, input_tokens, output_tokens,
        rate_limit_hits, errors, total_latency_ms,
        last_success_at, last_error_at, last_error_code, updated_at
      )
      values(
        ${day}::date, ${providerId}, ${isOk ? 1 : 0}, ${Math.max(0, Number(inputTokens) || 0)}, ${Math.max(0, Number(outputTokens) || 0)},
        ${isRl ? 1 : 0}, ${isErr ? 1 : 0}, ${isOk ? Math.max(0, Math.round(latencyMs)) : 0},
        ${isOk ? sql`now()` : null}, ${!isOk ? sql`now()` : null}, ${!isOk ? String(errorCode || status).slice(0, 80) : ""}, now()
      )
      on conflict (day, provider_id) do update set
        requests = ai_provider_usage.requests + excluded.requests,
        input_tokens = ai_provider_usage.input_tokens + excluded.input_tokens,
        output_tokens = ai_provider_usage.output_tokens + excluded.output_tokens,
        rate_limit_hits = ai_provider_usage.rate_limit_hits + excluded.rate_limit_hits,
        errors = ai_provider_usage.errors + excluded.errors,
        total_latency_ms = ai_provider_usage.total_latency_ms + excluded.total_latency_ms,
        last_success_at = coalesce(excluded.last_success_at, ai_provider_usage.last_success_at),
        last_error_at = coalesce(excluded.last_error_at, ai_provider_usage.last_error_at),
        last_error_code = case when excluded.last_error_code <> '' then excluded.last_error_code else ai_provider_usage.last_error_code end,
        updated_at = now()
    `;
    await sql`
      insert into ai_provider_event(
        account, provider_id, model, status, latency_ms, input_tokens, output_tokens, error_code, error_message, route_reason, monetary_cost_usd
      )
      values(
        ${accountId}, ${providerId}, ${String(model || "").slice(0, 140)}, ${status},
        ${Math.max(0, Math.round(latencyMs))}, ${Math.max(0, Number(inputTokens) || 0)}, ${Math.max(0, Number(outputTokens) || 0)},
        ${String(errorCode || "").slice(0, 80)}, ${String(errorMessage || "").slice(0, 320)}, ${String(routeReason || "").slice(0, 140)}, 0
      )
    `;
  } catch {
    // Non-blocking metrics recording
  }
}

export async function getStudentExternalConsent(sql, accountId) {
  if (!sql || !accountId) return { consented: false, updated_at: null, disclosure_version: "2026-12-25" };
  try {
    const [row] = await sql`
      select consented, disclosure_version, updated_at
      from ai_external_consent
      where account = ${accountId}
    `;
    return row
      ? { consented: Boolean(row.consented), disclosure_version: row.disclosure_version, updated_at: row.updated_at }
      : { consented: false, disclosure_version: "2026-12-25", updated_at: null };
  } catch {
    return { consented: false, disclosure_version: "2026-12-25", updated_at: null };
  }
}

export async function saveStudentExternalConsent(sql, accountId, consented) {
  if (!sql || !accountId) return { consented: false };
  await sql`
    insert into ai_external_consent(account, consented, disclosure_version, updated_at)
    values(${accountId}, ${Boolean(consented)}, '2026-12-25', now())
    on conflict (account) do update set
      consented = excluded.consented,
      disclosure_version = excluded.disclosure_version,
      updated_at = now()
  `;
  return { consented: Boolean(consented), disclosure_version: "2026-12-25" };
}

// Build complete Admin "AI Providers & Usage" dashboard payload (zero raw API keys!)
export async function getProviderUsageDashboard(sql, cfg = {}) {
  const day = utcDayKey();
  const catalog = getConfiguredFreeProvidersStatus();
  const providers = [];
  let totalDailyRequests = 0;
  let totalExternalDailyRequests = 0;

  const dbMode = typeof cfg?.provider_mode === "string" && cfg.provider_mode.trim() ? cfg.provider_mode.trim() : "";
  const envMode = String(process.env.AI_PROVIDER_MODE || "").trim();
  const effectiveMode = dbMode || envMode || "local_only";
  const configSource = dbMode ? "database" : envMode ? "environment" : "default";
  const emergencyDisabled = Boolean(cfg?.emergency_external_disabled);
  const freeExternalEnabled = effectiveMode !== "local_only" && !emergencyDisabled;
  const prefSi = cfg?.preferred_sinhala_provider || "auto";
  const prefEn = cfg?.preferred_english_provider || "ollama_local";

  for (const p of catalog) {
    const usage = await getProviderDailyUsage(sql, p.id, day);
    const backoffMs = getProviderBackoffRemainingMs(p.id);
    const cap = p.id === "ollama_local"
      ? p.conservative_limits.rpd
      : Math.min(p.conservative_limits.rpd, Number(cfg?.global_free_daily_cap || p.conservative_limits.rpd));
    const remaining = Math.max(0, cap - usage.requests);
    totalDailyRequests += usage.requests;
    if (p.id !== "ollama_local") totalExternalDailyRequests += usage.requests;

    let connectionStatus = "not_configured";
    if (p.id === "ollama_local") {
      connectionStatus = "local_ready";
    } else if (emergencyDisabled) {
      connectionStatus = "disabled_by_owner";
    } else if (p.configured) {
      connectionStatus = backoffMs > 0 ? "rate_limited_backoff" : remaining <= 0 ? "daily_quota_exhausted" : "ready";
    }

    const isSelected =
      p.id === "ollama_local"
        ? effectiveMode === "local_only" || prefSi === "ollama_local" || prefEn === "ollama_local" || emergencyDisabled
        : freeExternalEnabled && (prefSi === p.id || prefEn === p.id || (prefSi === "auto" && p.id === "groq_free"));

    const providerEnabled = p.id === "ollama_local" ? true : freeExternalEnabled && p.configured;
    const quotaStatus =
      p.id === "ollama_local"
        ? "unlimited_local"
        : backoffMs > 0
          ? "rate_limited_backoff"
          : remaining <= 0
            ? "daily_quota_exhausted"
            : "ok";
    const privacyPolicyStatus =
      p.id === "ollama_local"
        ? "Always permitted (100% local on-device — minors, PII, private docs & exams)"
        : p.allow_under_18
          ? "Consented non-private Q&A only (PII, private docs, handwriting & active exams blocked)"
          : "Eligible 18+ adults & owners only (minors, unverified students, PII, docs & exams blocked)";

    const liveRateLimits = getLastProviderRateLimits(p.id);
    providers.push({
      ...p,
      connection_status: connectionStatus,
      provider_available: p.id === "ollama_local" ? true : Boolean(p.configured),
      provider_enabled: providerEnabled,
      provider_selected: isSelected,
      provider_actually_used_today: usage.requests > 0,
      quota_status: quotaStatus,
      privacy_policy_status: privacyPolicyStatus,
      backoff_remaining_ms: backoffMs,
      daily_requests: usage.requests,
      daily_cap_conservative: cap,
      remaining_daily_quota: remaining,
      live_rate_limits: liveRateLimits,
      daily_input_tokens: usage.input_tokens,
      daily_output_tokens: usage.output_tokens,
      daily_rate_limit_hits: usage.rate_limit_hits,
      daily_errors: usage.errors,
      avg_latency_ms: usage.avg_latency_ms,
      last_success_at: usage.last_success_at,
      last_error_at: usage.last_error_at,
      last_error_code: usage.last_error_code,
    });
  }

  let recentFailures = [];
  if (sql) {
    try {
      recentFailures = await sql`
        select id, provider_id, model, status, error_code, error_message, route_reason, created_at
        from ai_provider_event
        where status <> 'ok'
        order by id desc
        limit 15
      `;
    } catch {
      recentFailures = [];
    }
  }

  return {
    day,
    monetary_expenditure_usd: 0,
    spending_cap_usd: 0,
    paid_fallback_enabled: false,
    paid_cloud_enabled: false,
    free_external_enabled: freeExternalEnabled,
    provider_mode: effectiveMode,
    effective_config: {
      provider_mode: effectiveMode,
      config_source: configSource,
      db_provider_mode: dbMode || null,
      env_provider_mode: envMode || null,
      preferred_sinhala_provider: prefSi,
      preferred_english_provider: prefEn,
      emergency_external_disabled: emergencyDisabled,
      paid_cloud_enabled: false,
      free_external_enabled: freeExternalEnabled,
      updated_at: cfg?.updated_at || null,
    },
    emergency_external_disabled: emergencyDisabled,
    preferred_sinhala_provider: prefSi,
    preferred_english_provider: prefEn,
    student_free_daily_limit: Number(cfg?.student_free_daily_limit || 20),
    student_free_minute_limit: Number(cfg?.student_free_minute_limit || 6),
    global_free_daily_cap: Number(cfg?.global_free_daily_cap || 85),
    max_prompt_chars: Number(cfg?.max_prompt_chars || 2400),
    max_response_tokens: Number(cfg?.max_tokens || 3200),
    allowed_external_categories: cfg?.allowed_external_categories || ["general_math", "sinhala_explanation", "singlish_explanation"],
    total_daily_requests: totalDailyRequests,
    total_external_daily_requests: totalExternalDailyRequests,
    providers,
    recent_failures: recentFailures,
  };
}
