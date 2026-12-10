export const NEUTRAL_LOCKSCREEN_TITLE: string;
export function neutralLockscreenBody(pinned?: boolean): string;
export function buildNoticeTargetLink(groupId: number, messageId: number): string;
export function maskEndpoint(endpoint: string): string;

export interface PushJobRecord {
  id: number;
  group_id: number;
  message_id: number;
  platform: "web" | "android" | "ios";
  endpoint: string;
  neutral_title: string;
  neutral_body: string;
  target_link: string;
  p256dh?: string;
  auth?: string;
}

export interface PushAdapter {
  name?: string;
  send(
    job: PushJobRecord,
  ): Promise<{
    status: "accepted" | "ok" | "retry" | "expired" | "failed";
    provider?: string;
    ticketId?: string;
    error?: string;
  }>;
  fetchReceipts?: (
    ticketIds: string[],
  ) => Promise<Record<string, { status: "ok" | "expired" | "retry" | "failed"; error?: string }>>;
}

export function enqueueBatchNoticeDeliveries(
  sql: unknown,
  opts: {
    groupId: number;
    messageId: number;
    pinned: boolean;
    notificationsByRecipient: Map<string, number | null>;
  },
): Promise<{ enqueued: number; skippedDuplicates: number }>;

export function createLocalSimulatedPushAdapter(deliveredSink?: unknown[]): PushAdapter;

export function processPushDeliveryQueue(
  sql: unknown,
  opts?: {
    adapter?: PushAdapter;
    limit?: number;
    ignoreBackoff?: boolean;
    retryBaseMs?: number;
  },
): Promise<{
  processed: number;
  accepted: number;
  delivered: number;
  retried: number;
  failed: number;
  expired: number;
  cancelled: number;
}>;

export function pollExpoPushReceipts(
  sql: unknown,
  opts?: {
    adapter?: PushAdapter;
    limit?: number;
  },
): Promise<{
  checked: number;
  receipt_ok: number;
  expired: number;
  failed: number;
  pending: number;
}>;

export function markPushJobObserved(
  sql: unknown,
  opts: {
    accountId: unknown;
    messageId?: number | null;
    jobId?: number | null;
  },
): Promise<{ observed: number }>;

export function cleanupPushForLogout(
  sql: unknown,
  opts: {
    accountId: unknown;
    sessionHash?: string;
    deviceId?: string;
    endpoint?: string;
  },
): Promise<{ deactivated: number }>;

export function startPushDeliveryWorker(sql: unknown, opts?: { intervalMs?: number }): boolean;
export function stopPushDeliveryWorker(): void;
export function triggerPushDeliverySoon(sql: unknown): void;
