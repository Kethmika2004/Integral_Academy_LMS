import type { PushAdapter, PushJobRecord } from "./push-worker.mjs";

export interface PushTransportConfig {
  mode: "local" | "live";
  web_push_ready: boolean;
  vapid_public_key: string;
  mobile_push_ready: boolean;
  mobile_provider: "expo";
  expo_configured_with_token: boolean;
}

export function generateVapidKeys(): { publicKey: string; privateKey: string };

export function getPushTransportConfig(env?: Record<string, string | undefined>): PushTransportConfig;

export function createWebPushAdapter(opts?: {
  vapidPublicKey?: string;
  vapidPrivateKey?: string;
  vapidSubject?: string;
  timeoutMs?: number;
}): PushAdapter;

export function createExpoPushAdapter(opts?: {
  apiBaseUrl?: string;
  accessToken?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): PushAdapter & {
  fetchReceipts(
    ticketIds: string[],
  ): Promise<Record<string, { status: "ok" | "expired" | "retry" | "failed"; error?: string }>>;
};

export function createConfiguredPushAdapter(
  env?: Record<string, string | undefined>,
  opts?: { localSink?: unknown[] },
): PushAdapter & {
  fetchReceipts(
    ticketIds: string[],
  ): Promise<Record<string, { status: "ok" | "expired" | "retry" | "failed"; error?: string }>>;
};

export type { PushJobRecord };
