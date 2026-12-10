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
  ): Promise<{ status: "ok" | "retry" | "expired" | "failed"; error?: string }>;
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
  delivered: number;
  retried: number;
  failed: number;
  expired: number;
  cancelled: number;
}>;

export function cleanupPushForLogout(
  sql: unknown,
  opts: {
    accountId: unknown;
    sessionHash?: string;
    deviceId?: string;
    endpoint?: string;
  },
): Promise<{ deactivated: number }>;
