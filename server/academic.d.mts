export function academicAction(sql: unknown, action: string, b: Record<string, unknown>, user: unknown): Promise<unknown>;
export function serveClassResource(sql: unknown, rawId: string, url: URL, user: unknown, cacheHeaders: Record<string, string>): Promise<Response>;
export function serveClassForumMedia(sql: unknown, rawId: string, user: unknown, cacheHeaders: Record<string, string>): Promise<Response>;
export function hasMonthClassAccess(sql: unknown, userId: number, monthId: number, isAdmin?: boolean): Promise<boolean>;
export function safeUploadFile(base64: unknown, opts?: Record<string, unknown>): { bytes: Buffer; mime: string; filename: string; size: number; sha256: string };
export function notifyAccount(sql: unknown, recipientId: number, title: string, body: string, link?: string, kind?: string): Promise<void>;
export function notifyAdmins(sql: unknown, title: string, body: string, link?: string): Promise<void>;
