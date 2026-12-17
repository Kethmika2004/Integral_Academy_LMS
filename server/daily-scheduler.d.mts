export function addDaysISO(dateStr: string, deltaDays: number): string;
export function colomboMidnightCountdown(now?: Date): {
  today_colombo: string;
  next_date_colombo: string;
  server_now: string;
  next_midnight_iso: string;
  seconds_until_next_challenge: number;
};
export function ensureDailyBankPopulated(
  sql: any,
  opts?: { targetCount?: number; baseSeed?: string; forceRefresh?: boolean },
): Promise<{ seeded: number; total_bank: number; skipped: boolean }>;
export function runDailyMidnightScheduler(
  sql: any,
  opts?: { now?: Date; triggerType?: string; finalizeMonthsFn?: any; forceReplenish?: boolean },
): Promise<{
  ok: boolean;
  today_colombo: string;
  published_count: number;
  scheduled_count: number;
  released_solutions_count: number;
  fallback_used: number;
  newly_published_id: number | null;
}>;
