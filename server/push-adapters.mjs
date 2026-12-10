// Production push transport adapters for Integral Academy:
// 1. Web Push (RFC 8291 aes128gcm encryption + RFC 8292 VAPID JWT via `web-push`).
// 2. Mobile Push (Expo Push Service v2 — compatible with Expo SDK 52 Android FCM v1 & iOS APNs,
//    supporting both send tickets and getReceipts).
// 3. Local Simulated Adapter (default when IA_PUSH_MODE=local; makes zero external requests).
//
// Security: NEVER log or echo VAPID private keys, Expo access tokens, full endpoints, p256dh, or auth secrets.

import { generateRequestDetails, generateVAPIDKeys } from "web-push";

export function generateVapidKeys() {
  return generateVAPIDKeys();
}

const EXPO_TOKEN_RE = /^(ExponentPushToken|ExpoPushToken)\[[^\s\]]+\]$/;

function sanitizeErr(raw, fallback) {
  const s = String(raw || fallback || "delivery_error")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/ExponentPushToken\[[^\]]+\]/gi, "ExponentPushToken[redacted]")
    .replace(/https?:\/\/\S+/gi, "[endpoint]")
    .trim();
  return s.slice(0, 160) || fallback;
}

export function getPushTransportConfig(env = process.env) {
  const mode = String(env.IA_PUSH_MODE || "local").trim().toLowerCase() === "live" ? "live" : "local";
  const vapidPublicKey = String(env.IA_VAPID_PUBLIC_KEY || "").trim();
  const vapidPrivateKey = String(env.IA_VAPID_PRIVATE_KEY || "").trim();
  const vapidSubject = String(env.IA_VAPID_SUBJECT || "").trim();
  const expoPushUrl = String(env.IA_EXPO_PUSH_URL || "https://exp.host").trim().replace(/\/+$/, "");
  const expoAccessToken = String(env.IA_EXPO_ACCESS_TOKEN || "").trim();

  const webPushReady = Boolean(vapidPublicKey && vapidPrivateKey && vapidSubject);
  const mobilePushReady = mode === "live" && Boolean(expoPushUrl);

  return {
    mode,
    web_push_ready: mode === "live" && webPushReady,
    vapid_public_key: webPushReady ? vapidPublicKey : "",
    mobile_push_ready: mobilePushReady,
    mobile_provider: "expo",
    expo_configured_with_token: Boolean(expoAccessToken),
  };
}

/**
 * Production Web Push adapter using `web-push` with server-side VAPID keys.
 */
export function createWebPushAdapter({
  vapidPublicKey,
  vapidPrivateKey,
  vapidSubject,
  timeoutMs = 8000,
  fetchImpl = globalThis.fetch,
} = {}) {
  const configured = Boolean(vapidPublicKey && vapidPrivateKey && vapidSubject);
  return {
    name: "webpush",
    async send(job) {
      if (!configured) {
        return { status: "failed", provider: "webpush", error: "vapid_not_configured" };
      }
      if (!job.endpoint || !job.p256dh || !job.auth) {
        return { status: "failed", provider: "webpush", error: "invalid_web_subscription" };
      }

      const payload = JSON.stringify({
        title: job.neutral_title,
        body: job.neutral_body,
        link: job.target_link,
        groupId: Number(job.group_id),
        messageId: Number(job.message_id),
        jobId: Number(job.id),
      });

      let reqDetails;
      try {
        reqDetails = generateRequestDetails(
          {
            endpoint: job.endpoint,
            keys: {
              p256dh: job.p256dh,
              auth: job.auth,
            },
          },
          payload,
          {
            TTL: 3600,
            vapidDetails: {
              subject: vapidSubject,
              publicKey: vapidPublicKey,
              privateKey: vapidPrivateKey,
            },
          },
        );
      } catch (err) {
        return {
          status: "failed",
          provider: "webpush",
          error: sanitizeErr(err?.message, "invalid_web_subscription"),
        };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetchImpl(reqDetails.endpoint, {
          method: reqDetails.method || "POST",
          headers: reqDetails.headers,
          body: reqDetails.body,
          signal: controller.signal,
        });
        const code = Number(res.status || 0);
        if (code >= 200 && code < 300) {
          return { status: "accepted", provider: "webpush" };
        }
        if (code === 404 || code === 410) {
          return { status: "expired", provider: "webpush", error: `webpush_${code}_gone` };
        }
        if (code === 429 || (code >= 500 && code < 600)) {
          return { status: "retry", provider: "webpush", error: `webpush_http_${code}` };
        }
        return { status: "failed", provider: "webpush", error: `webpush_http_${code}` };
      } catch (err) {
        const msg =
          err?.name === "AbortError"
            ? "webpush_timeout"
            : sanitizeErr(err?.code || err?.message, "webpush_network_error");
        return { status: "retry", provider: "webpush", error: msg };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/**
 * Production Mobile Push adapter for Expo Push Service v2 (Android FCM v1 + iOS APNs).
 * Supports configurable `apiBaseUrl` so local HTTP fixtures can verify real request/response parsing.
 */
export function createExpoPushAdapter({
  apiBaseUrl = "https://exp.host",
  accessToken = "",
  timeoutMs = 8000,
  fetchImpl = globalThis.fetch,
} = {}) {
  const base = String(apiBaseUrl || "https://exp.host").replace(/\/+$/, "");

  function headers() {
    const h = {
      accept: "application/json",
      "content-type": "application/json",
    };
    if (accessToken) h.authorization = `Bearer ${accessToken}`;
    return h;
  }

  return {
    name: "expo",
    async send(job) {
      if (!EXPO_TOKEN_RE.test(String(job.endpoint || ""))) {
        return { status: "failed", provider: "expo", error: "invalid_expo_push_token" };
      }

      const body = {
        to: job.endpoint,
        title: job.neutral_title,
        body: job.neutral_body,
        channelId: "batch-notices",
        sound: "default",
        priority: "high",
        data: {
          groupId: Number(job.group_id),
          messageId: Number(job.message_id),
          url: job.target_link,
          jobId: Number(job.id),
        },
      };

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetchImpl(`${base}/--/api/v2/push/send`, {
          method: "POST",
          headers: headers(),
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        const json = await res.json().catch(() => ({}));
        if (res.status === 429 || res.status >= 500) {
          return { status: "retry", provider: "expo", error: `expo_http_${res.status}` };
        }
        if (!res.ok) {
          return { status: "failed", provider: "expo", error: `expo_http_${res.status}` };
        }

        const ticket = Array.isArray(json?.data) ? json.data[0] : json?.data;
        if (ticket?.status === "ok" && typeof ticket.id === "string" && ticket.id) {
          return { status: "accepted", provider: "expo", ticketId: ticket.id };
        }

        const detailErr = String(ticket?.details?.error || ticket?.message || "expo_ticket_error");
        if (detailErr === "DeviceNotRegistered") {
          return { status: "expired", provider: "expo", error: "DeviceNotRegistered" };
        }
        if (["MessageRateExceeded", "ExpoError"].includes(detailErr)) {
          return { status: "retry", provider: "expo", error: detailErr };
        }
        return { status: "failed", provider: "expo", error: sanitizeErr(detailErr, "expo_ticket_error") };
      } catch (err) {
        const msg = err?.name === "AbortError" ? "expo_timeout" : sanitizeErr(err?.message, "expo_network_error");
        return { status: "retry", provider: "expo", error: msg };
      } finally {
        clearTimeout(timer);
      }
    },

    async fetchReceipts(ticketIds) {
      if (!Array.isArray(ticketIds) || ticketIds.length === 0) return {};
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetchImpl(`${base}/--/api/v2/push/getReceipts`, {
          method: "POST",
          headers: headers(),
          body: JSON.stringify({ ids: ticketIds }),
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`expo_receipts_http_${res.status}`);
        }
        const json = await res.json().catch(() => ({}));
        const receipts = json?.data && typeof json.data === "object" ? json.data : {};
        const mapped = {};
        for (const id of ticketIds) {
          const rec = receipts[id];
          if (!rec) continue;
          if (rec.status === "ok") {
            mapped[id] = { status: "ok" };
          } else {
            const detailErr = String(rec?.details?.error || rec?.message || "expo_receipt_error");
            if (detailErr === "DeviceNotRegistered") {
              mapped[id] = { status: "expired", error: "DeviceNotRegistered" };
            } else if (detailErr === "MessageRateExceeded") {
              mapped[id] = { status: "retry", error: detailErr };
            } else {
              mapped[id] = { status: "failed", error: sanitizeErr(detailErr, "expo_receipt_error") };
            }
          }
        }
        return mapped;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/**
 * Selects local simulation (default) or live Web Push VAPID + Expo Push router based on env.
 */
export function createConfiguredPushAdapter(env = process.env, { localSink = [] } = {}) {
  const cfg = getPushTransportConfig(env);
  if (cfg.mode !== "live") {
    return {
      name: "local-simulated",
      async send(job) {
        localSink.push({
          jobId: Number(job.id),
          platform: job.platform,
          endpoint: job.endpoint,
          title: job.neutral_title,
          body: job.neutral_body,
          data: {
            groupId: Number(job.group_id),
            messageId: Number(job.message_id),
            url: job.target_link,
          },
        });
        return { status: "accepted", provider: "local" };
      },
      async fetchReceipts() {
        return {};
      },
    };
  }

  const webAdapter = createWebPushAdapter({
    vapidPublicKey: String(env.IA_VAPID_PUBLIC_KEY || "").trim(),
    vapidPrivateKey: String(env.IA_VAPID_PRIVATE_KEY || "").trim(),
    vapidSubject: String(env.IA_VAPID_SUBJECT || "").trim(),
  });
  const expoAdapter = createExpoPushAdapter({
    apiBaseUrl: String(env.IA_EXPO_PUSH_URL || "https://exp.host").trim(),
    accessToken: String(env.IA_EXPO_ACCESS_TOKEN || "").trim(),
  });

  return {
    name: "live-router",
    async send(job) {
      if (job.platform === "web") return webAdapter.send(job);
      if (job.platform === "android" || job.platform === "ios") return expoAdapter.send(job);
      return { status: "failed", provider: "unknown", error: "unsupported_platform" };
    },
    async fetchReceipts(ticketIds) {
      return expoAdapter.fetchReceipts(ticketIds);
    },
  };
}
