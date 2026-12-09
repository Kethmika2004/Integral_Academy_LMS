export declare function mailConfig(): {
  mode: "local" | "smtp";
  host: string;
  port: number;
  tlsMode: "starttls" | "smtps" | "none";
  user: string;
  pass: string;
  from: string;
  maxRetries: number;
  retryBaseMs: number;
  timeoutMs: number;
};
export declare function resolvePublicBaseUrl(reqUrl: string): string;
export declare function sanitizeDeliveryError(err: unknown): string;
export declare function buildAccountEmail(opts: {
  kind: "verify" | "reset" | "forgot-id" | "student-id" | "staff-verify";
  baseUrl: string;
  token?: string;
  login?: string;
  staffRole?: boolean;
}): { subject: string; body: string; legacyInbox: string };
export declare function queueEmailJob(
  tx: unknown,
  opts: {
    accountId?: string | number | null;
    recipient: string;
    kind: "verify" | "reset" | "forgot-id" | "student-id" | "staff-verify";
    subject: string;
    body: string;
    legacyInbox?: string;
  },
): Promise<{
  id: number;
  recipient: string;
  kind: string;
  subject: string;
  body: string;
  legacyInbox: string;
  transport: string;
  maxAttempts: number;
}>;
export declare function deliverEmailJob(
  sql: unknown,
  job: {
    id: number;
    recipient: string;
    kind: string;
    subject: string;
    body: string;
    legacyInbox: string;
    transport: string;
    maxAttempts: number;
  },
): Promise<{ status: "sent" | "failed"; attempts: number; lastError?: string }>;
export declare function retryFailedEmailJob(
  sql: unknown,
  jobId: number,
): Promise<{ ok: boolean; status?: string; attempts?: number; lastError?: string; reason?: string }>;
