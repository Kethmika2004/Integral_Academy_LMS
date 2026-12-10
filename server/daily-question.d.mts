export function setDailyClockForTest(fnOrDate: (() => Date) | Date | string | number | null): void;
export function colomboDateString(now?: Date | string | number): string;
export function colomboMonthKey(now?: Date | string | number): string;

export function ensureShowcaseDailyQuestionFixture(
  sql: unknown,
  targetDateStr?: string,
): Promise<{ seeded: boolean; id: number | null; scheduled_date: string }>;

export function getPublicDailyQuestion(
  sql: unknown,
  opts?: { user?: { id: unknown; role: string } | null; now?: Date | string | number },
): Promise<{ today_colombo: string; question: unknown; viewer_role: string | null }>;

export function finalizeClosedMonths(
  sql: unknown,
  opts?: { now?: Date | string | number; targetMonthKey?: string | null },
): Promise<
  {
    month_key: string;
    already_finalized: boolean;
    winning_count: number;
    winner_count: number;
  }[]
>;

export function getStudentMonthlyBadges(
  sql: unknown,
  studentId: unknown,
  opts?: { now?: Date | string | number },
): Promise<
  {
    id: string;
    month_key: string;
    year: number;
    month: number;
    qualifying_count: number;
    title_en: string;
    title_si: string;
    awarded_at: string;
  }[]
>;

export function getDailyCalendar(
  sql: unknown,
  opts: { user: { id: unknown; role: string }; month?: string; selectedDate?: string; now?: Date | string | number },
): Promise<unknown>;

export function submitDailyAttempt(
  sql: unknown,
  opts: { user: { id: unknown; role: string }; body: Record<string, unknown>; now?: Date | string | number },
): Promise<{ status: number; body: Record<string, unknown> }>;

export function dailyQuestionAdminAction(
  sql: unknown,
  action: string,
  b: Record<string, unknown>,
  user: { id: unknown; role: string },
  opts?: { now?: Date | string | number },
): Promise<unknown>;
