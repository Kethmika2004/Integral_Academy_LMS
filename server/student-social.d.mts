export function ensureStudentSettings(sql: unknown, accountId: string | number): Promise<unknown>;
export function isBlockedBetween(
  sql: unknown,
  aId: string | number,
  bId: string | number,
): Promise<boolean>;
export function syncStudentBadges(
  sql: unknown,
  studentId: string | number,
  metrics: unknown,
): Promise<unknown[]>;
export function studentSocialAction(
  sql: unknown,
  action: string,
  body: Record<string, unknown>,
  user: Record<string, unknown>,
  req?: Request,
): Promise<unknown>;
