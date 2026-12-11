import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Award,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  Flame,
  Lightbulb,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { RichTex, Tex } from "@/components/ia/Tex";
import {
  call,
  callRaw,
  type DailyCalendarData,
  type DailyCalendarDay,
  type DailySubmitResult,
} from "@/lib/client";
import { usePrefs } from "@/lib/prefs";

const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const MONTHS_SI = [
  "ජනවාරි",
  "පෙබරවාරි",
  "මාර්තු",
  "අප්‍රේල්",
  "මැයි",
  "ජූනි",
  "ජූලි",
  "අගෝස්තු",
  "සැප්තැම්බර්",
  "ඔක්තෝබර්",
  "නොවැම්බර්",
  "දෙසැම්බර්",
] as const;

const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const WEEKDAYS_SI = ["ඉරි", "සඳු", "අඟ", "බදා", "බ්‍රහ", "සිකු", "සෙන"] as const;

function shiftMonth(monthKey: string, delta: number) {
  const y = Number(monthKey.slice(0, 4));
  const m = Number(monthKey.slice(5, 7));
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

function firstWeekdayOfMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

function formatDateLabel(dateStr: string, lang: "en" | "si") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const y = Number(dateStr.slice(0, 4));
  const m = Number(dateStr.slice(5, 7));
  const d = Number(dateStr.slice(8, 10));
  if (lang === "si") return `${y} ${MONTHS_SI[m - 1] ?? m} ${d}`;
  return `${MONTHS_EN[m - 1] ?? m} ${d}, ${y}`;
}

function difficultyLabel(diff: string, lang: "en" | "si") {
  if (diff === "foundation") return lang === "si" ? "මූලික" : "Foundation";
  if (diff === "standard") return lang === "si" ? "සාමාන්‍ය" : "Standard";
  return lang === "si" ? "අභියෝගාත්මක" : "Challenge";
}

function newIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `dq-${crypto.randomUUID()}`;
  }
  return `dq-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function dayAriaLabel(day: DailyCalendarDay, lang: "en" | "si") {
  const dateLabel = formatDateLabel(day.date, lang);
  const statusMap: Record<DailyCalendarDay["state"], [string, string]> = {
    first_attempt_correct: ["First-attempt correct, green tick earned", "පළමු උත්සාහයෙන්ම නිවැරදියි, කොළ සලකුණ ලැබී ඇත"],
    practice_solved: ["Solved in practice, no green tick", "පුහුණුවීමේදී විසඳන ලදී, කොළ සලකුණ නොමැත"],
    attempted: ["Attempted, not yet solved", "උත්සාහ කර ඇත, තවම විසඳා නැත"],
    unattempted: ["Scheduled challenge available", "පළ කළ ගැටලුව විවෘත කළ හැක"],
    unscheduled: ["No challenge scheduled", "ගැටලුවක් සැලසුම් කර නැත"],
    future: ["Future date, locked", "ඉදිරි දිනය, අගුළු දමා ඇත"],
  };
  const todayPart = day.is_today ? (lang === "si" ? " · අද" : " · Today") : "";
  const statusText = statusMap[day.state][lang === "si" ? 1 : 0];
  return `${dateLabel}${todayPart} — ${statusText}`;
}

export function DailyChallengeWorkspace({
  rightColumnFooter,
}: {
  rightColumnFooter?: ReactNode;
} = {}) {
  const { lang } = usePrefs();
  const [calendarCollapsedMobile, setCalendarCollapsedMobile] = useState(false);
  const [monthKey, setMonthKey] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const qotd = new URLSearchParams(window.location.search).get("qotd") || "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(qotd)) return qotd.slice(0, 7);
    }
    return "";
  });
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const qotd = new URLSearchParams(window.location.search).get("qotd") || "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(qotd)) return qotd;
    }
    return "";
  });

  const [data, setData] = useState<DailyCalendarData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [justTickedDate, setJustTickedDate] = useState<string | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "tick" | "practice" | "wrong" | "format";
    text: string;
  } | null>(null);
  const idemKeyRef = useRef<string>(newIdempotencyKey());
  const inputRef = useRef<HTMLInputElement | null>(null);

  const loadCalendar = useCallback(async (targetMonth: string, targetDate: string) => {
    setLoading(true);
    setLoadError("");
    try {
      const qs = new URLSearchParams();
      if (targetMonth) qs.set("month", targetMonth);
      if (targetDate) qs.set("date", targetDate);
      const query = qs.toString() ? `daily-calendar?${qs.toString()}` : "daily-calendar";
      const res = await call<DailyCalendarData>(query);
      setData(res);
      setMonthKey(res.month_key);
      setSelectedDate(res.selected_date);
    } catch {
      setLoadError(
        lang === "si"
          ? "දෛනික ගැටලු දින දර්ශනය පූරණය කළ නොහැකි විය."
          : "Could not load the daily challenge calendar.",
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void loadCalendar(monthKey, selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    idemKeyRef.current = newIdempotencyKey();
  }, [data?.selected_question?.id, answer]);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.location.hash === "#daily-challenge" &&
      data?.selected_question &&
      inputRef.current
    ) {
      inputRef.current.focus({ preventScroll: true });
    }
  }, [data?.selected_question?.id]);

  function handleSelectDay(day: DailyCalendarDay) {
    if (!day.selectable || day.is_future) return;
    setAnswer("");
    setFeedback(null);
    setShowSolution(false);
    void loadCalendar(monthKey, day.date);
  }

  function handleSwitchMonth(delta: number) {
    if (!data) return;
    const nextMonth = shiftMonth(data.month_key, delta);
    const currentColomboMonth = data.today_colombo.slice(0, 7);
    if (nextMonth > currentColomboMonth) return;
    setAnswer("");
    setFeedback(null);
    setShowSolution(false);
    void loadCalendar(nextMonth, "");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = data?.selected_question;
    if (!q || submitting) return;

    const trimmed = answer.trim();
    if (!trimmed) {
      setFeedback({
        kind: "format",
        text:
          lang === "si"
            ? "නිවැරදි ගණිත ප්‍රකාශනයක් ඇතුළත් කරන්න. උත්සාහය ගණන් ගෙන නැත."
            : "Enter an exact mathematical expression. No attempt was consumed.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await callRaw<DailySubmitResult>("daily-submit", {
        question_id: q.id,
        answer: trimmed,
        idempotency_key: idemKeyRef.current,
      });

      if (!res.ok && res.data?.error === "format") {
        setFeedback({
          kind: "format",
          text:
            lang === "si"
              ? res.data.message_si || "වලංගු නොවන ආකෘතියකි. උත්සාහය ගණන් ගෙන නැත."
              : res.data.message_en || "Unsupported answer syntax. No attempt was consumed.",
        });
        return;
      }

      if (!res.ok) {
        setFeedback({
          kind: "format",
          text:
            lang === "si"
              ? "පිළිතුර යොමු කළ නොහැකි විය. උත්සාහය ගණන් ගෙන නැත."
              : "Submission could not reach the server. No attempt was consumed.",
        });
        return;
      }

      const d = res.data;
      idemKeyRef.current = newIdempotencyKey();

      if (d.earned_tick) {
        setJustTickedDate(q.scheduled_date);
        setFeedback({
          kind: "tick",
          text: lang === "si" ? d.feedback_si || "" : d.feedback_en || "",
        });
      } else if (d.is_correct) {
        setFeedback({
          kind: "practice",
          text: lang === "si" ? d.feedback_si || "" : d.feedback_en || "",
        });
      } else {
        setFeedback({
          kind: "wrong",
          text: lang === "si" ? d.feedback_si || "" : d.feedback_en || "",
        });
      }

      // Immediately refresh calendar & question progress from server to guarantee exact persistence
      await loadCalendar(data.month_key, q.scheduled_date);
    } catch {
      setFeedback({
        kind: "format",
        text:
          lang === "si"
            ? "සම්බන්ධතා දෝෂයකි. උත්සාහය ගණන් ගෙන නැත."
            : "Connection error. Your attempt was not consumed.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const question = data?.selected_question ?? null;
  const progress = question?.my_progress ?? null;
  const currentColomboMonth = data?.today_colombo.slice(0, 7) || "";
  const canGoNextMonth = Boolean(data && data.month_key < currentColomboMonth);
  const leadingBlanks = data ? firstWeekdayOfMonth(data.year, data.month) : 0;
  const monthHeading = data
    ? lang === "si"
      ? `${data.year} ${MONTHS_SI[data.month - 1] ?? data.month}`
      : `${MONTHS_EN[data.month - 1] ?? data.month} ${data.year}`
    : "";

  const firstAttemptCount = data?.summary.first_attempt_solves ?? 0;

  return (
    <section
      id="daily-challenge"
      aria-label={lang === "si" ? "අද දවසේ ගැටලුව සහ දින දර්ශනය" : "Question of the Day and Calendar"}
      className="mt-5 scroll-mt-24 grid items-start gap-6 lg:grid-cols-[minmax(0,1.22fr)_minmax(310px,0.88fr)] animate-rise"
    >
      {/* LEFT: Selected Date Daily Question & Grader */}
      <article className="card relative flex flex-col justify-between overflow-hidden">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-[#B45309] dark:text-[#F5A623]" aria-hidden="true" />
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#9A4B06] dark:text-[#F5A623]">
                {lang === "si" ? "අද දවසේ ගැටලුව" : "Question of the Day"}
              </span>
            </div>
            {data?.selected_date && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-3 py-0.5 text-xs font-medium text-foreground">
                <CalendarDays className="size-3.5 text-primary" aria-hidden="true" />
                <span>{formatDateLabel(data.selected_date, lang)}</span>
                {data.selected_date === data.today_colombo && (
                  <span className="rounded-full bg-[#F5A623]/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#9A4B06] dark:text-[#F5A623]">
                    {lang === "si" ? "අද" : "Today"}
                  </span>
                )}
              </span>
            )}
          </div>

          {loadError ? (
            <p role="alert" className="mt-4 text-sm text-destructive">
              {loadError}
            </p>
          ) : loading && !data ? (
            <p role="status" className="mt-4 text-sm text-muted-foreground">
              {lang === "si" ? "පූරණය වෙමින්…" : "Loading daily challenge…"}
            </p>
          ) : question ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-primary/14 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {question.topic}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-warm/15 px-2.5 py-0.5 text-xs font-semibold text-[#9A4B06] dark:text-[#F5A623]">
                  <Flame className="size-3.5" aria-hidden="true" />
                  {difficultyLabel(question.difficulty, lang)}
                </span>
                {!question.is_live_day && (
                  <span className="rounded-full border border-border bg-secondary/70 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                    {question.is_archived
                      ? lang === "si"
                        ? "සංරක්ෂිත ගැටලුව"
                        : "Archived · History preserved"
                      : lang === "si"
                        ? "පුහුණු මාදිලිය (පෙර දිනයක්)"
                        : "Practice mode (earlier date)"}
                  </span>
                )}
                {progress?.earned_tick && (
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    <Check className="size-3.5" aria-hidden="true" />
                    {lang === "si" ? "පළමු උත්සාහයෙන් නිවැරදියි ✓" : "First-attempt solve ✓"}
                  </span>
                )}
                {!progress?.earned_tick && progress?.solved_in_practice && (
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-3 py-0.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                    <CircleCheck className="size-3.5" aria-hidden="true" />
                    {lang === "si" ? "පුහුණුවීමේදී විසඳන ලදී" : "Solved in practice"}
                  </span>
                )}
              </div>

              <p
                className={
                  lang === "si"
                    ? "text-base font-medium leading-[1.8] text-foreground"
                    : "text-base font-medium leading-relaxed text-foreground"
                }
              >
                {lang === "si" ? question.prompt_si || question.prompt_en : question.prompt_en}
              </p>

              {question.equation_latex && (
                <div className="overflow-x-auto rounded-2xl border border-border bg-secondary/50 px-4 py-5 text-center shadow-inner dark:border-[#FAF6EE]/12 dark:bg-[#010528]/80">
                  <div className="text-xl sm:text-2xl">
                    <Tex block>{question.equation_latex}</Tex>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {lang === "si" ? "රේඩියන භාවිත කරන්න." : "Use radians."}
                  </p>
                </div>
              )}

              {(question.hint_en || question.hint_si) && (
                <details className="rounded-xl border border-border/80 bg-secondary/35 px-3.5 py-2.5 text-sm">
                  <summary className="flex cursor-pointer items-center gap-2 font-semibold text-foreground">
                    <Lightbulb className="size-4 text-[#B45309] dark:text-[#F5A623]" aria-hidden="true" />
                    <span>{lang === "si" ? "ඉඟිය බලන්න" : "Show hint"}</span>
                  </summary>
                  <div className="mt-2.5 whitespace-pre-wrap leading-relaxed text-muted-foreground">
                    <RichTex
                      text={
                        lang === "si" ? question.hint_si || question.hint_en : question.hint_en || question.hint_si
                      }
                    />
                  </div>
                </details>
              )}

              {!question.is_archived && (
                <form onSubmit={handleSubmit} className="space-y-2.5 pt-1">
                  <label className="block text-sm font-semibold text-foreground">
                    {lang === "si" ? "ඔබේ නිවැරදි පිළිතුර" : "Your exact answer"}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <input
                        ref={inputRef}
                        type="text"
                        value={answer}
                        onChange={(e) => {
                          setAnswer(e.target.value);
                          setFeedback(null);
                        }}
                        placeholder={
                          lang === "si"
                            ? "ඔබගේ නිවැරදි පිළිතුර ඇතුළත් කරන්න"
                            : "Enter your exact answer"
                        }
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        className="min-w-0 flex-1 rounded-xl border border-input bg-background px-3.5 py-2.5 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="btn shrink-0 !mt-0"
                      >
                        <span>
                          {submitting
                            ? lang === "si"
                              ? "පරීක්ෂා වෙමින්…"
                              : "Checking…"
                            : lang === "si"
                              ? "පිළිතුර යොමු කරන්න"
                              : "Submit answer"}
                        </span>
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </label>
                  <p className="text-xs text-muted-foreground">
                    {lang === "si"
                      ? question.notation_hint_si ||
                        "නිවැරදි ගණිත ප්‍රකාශනයක් ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී."
                      : question.notation_hint_en ||
                        "Enter an exact mathematical expression. Formatting errors will not consume an attempt."}
                  </p>
                </form>
              )}

              {feedback && (
                <div
                  role="status"
                  className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm leading-relaxed ${
                    feedback.kind === "tick"
                      ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200"
                      : feedback.kind === "practice"
                        ? "border-sky-500/40 bg-sky-500/12 text-sky-800 dark:text-sky-200"
                        : feedback.kind === "wrong"
                          ? "border-amber-500/40 bg-amber-500/12 text-amber-900 dark:text-amber-200"
                          : "border-border bg-secondary/60 text-foreground"
                  }`}
                >
                  {feedback.kind === "tick" && (
                    <svg
                      viewBox="0 0 24 24"
                      className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    >
                      <path
                        d="M5 13l4 4L19 7"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="animate-tick-draw"
                      />
                    </svg>
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              {progress && progress.attempt_count > 0 && (
                <div className="rounded-xl border border-border/70 bg-secondary/30 px-3.5 py-2.5 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {lang === "si"
                      ? `ඔබේ උත්සාහයන්: ${progress.attempt_count}`
                      : `Your attempts on this date: ${progress.attempt_count}`}
                  </span>
                  {progress.earned_tick
                    ? lang === "si"
                      ? " · පළමු උත්සාහයෙන් කොළ සලකුණ සුරකින ලදී."
                      : " · Qualifying first-attempt green tick recorded."
                    : progress.solved_in_practice
                      ? lang === "si"
                        ? " · පුහුණුවීමේදී විසඳන ලදී (කොළ සලකුණ නොලැබේ)."
                        : " · Solved in practice (no green tick)."
                      : lang === "si"
                        ? " · පළමු උත්සාහය සටහන් වී ඇත; තවදුරටත් පුහුණු වන්න."
                        : " · First attempt recorded; keep practicing."}
                </div>
              )}

              {question.solution_released && (question.solution_en || question.solution_si) && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowSolution((v) => !v)}
                    className="secondaryButton text-xs"
                  >
                    {showSolution
                      ? lang === "si"
                        ? "විසඳුම සඟවන්න"
                        : "Hide worked solution"
                      : lang === "si"
                        ? "නිල විසඳුම බලන්න"
                        : "View worked solution"}
                  </button>
                  {showSolution && (
                    <div className="mt-2.5 rounded-xl border border-success/40 bg-success/10 p-3.5 text-sm leading-relaxed">
                      <RichTex
                        text={
                          lang === "si"
                            ? question.solution_si || question.solution_en
                            : question.solution_en || question.solution_si
                        }
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-border/80 bg-secondary/35 p-5">
              <p className="font-semibold text-foreground">
                {lang === "si"
                  ? "මෙම දිනය සඳහා දෛනික ගැටලුවක් සැලසුම් කර නොමැත."
                  : "No daily question is scheduled for this date."}
              </p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {lang === "si"
                  ? "පෙර දිනවල පළ කළ ගැටලු පුහුණු වීමට දින දර්ශනයෙන් දිනයක් තෝරන්න."
                  : "Select any marked earlier date on the calendar to open it for practice."}
              </p>
            </div>
          )}
        </div>
      </article>

      {/* RIGHT: Compact LeetCode-Style Monthly Challenge Calendar + Study Tools immediately beneath */}
      <div className="space-y-5">
      <aside className="card flex flex-col justify-between">
        <div>
          {/* Month Header + Prev/Next Controls + Mobile Collapse Toggle */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                {lang === "si" ? "දෛනික අභියෝග දින දර්ශනය" : "Daily Challenge Calendar"}
              </p>
              <h3 className="!my-0.5 text-lg font-bold text-foreground">{monthHeading}</h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={lang === "si" ? "පෙර මාසය" : "Previous month"}
                onClick={() => handleSwitchMonth(-1)}
                disabled={!data || loading}
                className="grid size-9 place-items-center rounded-xl border border-border bg-secondary/50 text-foreground transition hover:border-primary disabled:opacity-45"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={lang === "si" ? "ඊළඟ මාසය" : "Next month"}
                onClick={() => handleSwitchMonth(1)}
                disabled={!canGoNextMonth || loading}
                className="grid size-9 place-items-center rounded-xl border border-border bg-secondary/50 text-foreground transition hover:border-primary disabled:opacity-45"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-expanded={!calendarCollapsedMobile}
                aria-label={lang === "si" ? "දින දර්ශනය සඟවන්න/පෙන්වන්න" : "Toggle calendar"}
                onClick={() => setCalendarCollapsedMobile((v) => !v)}
                className="grid size-9 place-items-center rounded-xl border border-border bg-secondary/50 text-foreground transition hover:border-primary lg:hidden"
              >
                {calendarCollapsedMobile ? (
                  <ChevronDown className="size-4" aria-hidden="true" />
                ) : (
                  <ChevronUp className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className={calendarCollapsedMobile ? "hidden lg:block" : "block"}>

          {/* Weekday Headings */}
          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            {(lang === "si" ? WEEKDAYS_SI : WEEKDAYS_EN).map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          {/* 7-Column Date Grid with subtle month-switch transition */}
          <div
            key={data?.month_key || "loading"}
            className="animate-cal-enter mt-1 grid grid-cols-7 gap-1.5"
            role="grid"
            aria-label={monthHeading}
          >
            {Array.from({ length: leadingBlanks }).map((_, i) => (
              <div key={`blank-${i}`} aria-hidden="true" className="min-h-[42px]" />
            ))}

            {(data?.days || []).map((day) => {
              const isSelected = data?.selected_date === day.date;
              const isJustTicked = justTickedDate === day.date && day.state === "first_attempt_correct";

              let stateClasses =
                "border-transparent bg-transparent text-muted-foreground/65 cursor-default";
              if (day.state === "first_attempt_correct") {
                stateClasses =
                  "border-emerald-500/45 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 hover:border-emerald-500";
              } else if (day.state === "practice_solved") {
                stateClasses =
                  "border-sky-500/45 bg-sky-500/12 text-sky-800 dark:text-sky-200 hover:border-sky-400";
              } else if (day.state === "attempted") {
                stateClasses =
                  "border-amber-500/45 bg-amber-500/12 text-amber-800 dark:text-amber-200 hover:border-amber-400";
              } else if (day.state === "unattempted") {
                stateClasses =
                  "border-border bg-secondary/55 text-foreground hover:border-primary";
              } else if (day.state === "future") {
                stateClasses =
                  "border-transparent bg-transparent text-muted-foreground/35 cursor-not-allowed";
              }

              const ringClasses = isSelected
                ? "ring-2 ring-primary ring-offset-1 ring-offset-card"
                : day.is_today
                  ? "ring-2 ring-[#F5A623]/80 ring-offset-1 ring-offset-card"
                  : "";

              return (
                <button
                  key={day.date}
                  type="button"
                  disabled={!day.selectable || day.is_future}
                  onClick={() => handleSelectDay(day)}
                  aria-label={dayAriaLabel(day, lang)}
                  aria-pressed={isSelected}
                  aria-current={day.is_today ? "date" : undefined}
                  className={`relative flex min-h-[42px] flex-col items-center justify-center rounded-xl border text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-primary ${stateClasses} ${ringClasses}`}
                >
                  <span className="leading-none">{day.day}</span>
                  <span className="mt-1 flex h-3.5 items-center justify-center" aria-hidden="true">
                    {day.state === "first_attempt_correct" && (
                      <svg viewBox="0 0 24 24" className="size-3.5 text-emerald-600 dark:text-emerald-400">
                        <path
                          d="M5 13l4 4L19 7"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className={isJustTicked ? "animate-tick-draw" : ""}
                        />
                      </svg>
                    )}
                    {day.state === "practice_solved" && (
                      <CircleCheck className="size-3 text-sky-600 dark:text-sky-400" />
                    )}
                    {day.state === "attempted" && (
                      <X className="size-3 text-amber-600 dark:text-amber-400" />
                    )}
                    {day.state === "unattempted" && (
                      <span className="size-1.5 rounded-full bg-primary/70" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Non-color-only symbol legend */}
          <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Check className="size-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              {lang === "si" ? "පළමු උත්සාහය" : "1st-attempt"}
            </span>
            <span className="inline-flex items-center gap-1">
              <CircleCheck className="size-3 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              {lang === "si" ? "පුහුණු විසඳුම" : "Practice"}
            </span>
            <span className="inline-flex items-center gap-1">
              <X className="size-3 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              {lang === "si" ? "උත්සාහ කළ" : "Attempted"}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-2 rounded-full ring-2 ring-[#F5A623]" aria-hidden="true" />
              {lang === "si" ? "අද" : "Today"}
            </span>
          </div>
          </div>
        </div>

        {/* Month Summary & Monthly Badge */}
        <div className="mt-4 space-y-2.5 border-t border-border/70 pt-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground">
              {lang === "si"
                ? `පළමු උත්සාහයෙන් විසඳීම් ${firstAttemptCount}`
                : `${firstAttemptCount} first-attempt ${firstAttemptCount === 1 ? "solve" : "solves"}`}
            </span>
            <span className="text-muted-foreground">
              {data?.month_status === "closed"
                ? lang === "si"
                  ? "මාසය අවසන්"
                  : "Month finalized"
                : lang === "si"
                  ? "මේ මාසය"
                  : "In progress"}
            </span>
          </div>

          {data?.my_badge && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#F5A623]/45 bg-[#F5A623]/12 p-3">
              <Trophy className="mt-0.5 size-4 shrink-0 text-[#B45309] dark:text-[#F5A623]" aria-hidden="true" />
              <div className="min-w-0 text-xs">
                <p className="font-bold text-[#9A4B06] dark:text-[#F5A623]">
                  {lang === "si" ? data.my_badge.title_si : data.my_badge.title_en}
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  {lang === "si"
                    ? `කොළ සලකුණු ${data.my_badge.qualifying_count}ක් සමඟ දිනාගත් පදක්කම`
                    : `Awarded with ${data.my_badge.qualifying_count} qualifying green ${data.my_badge.qualifying_count === 1 ? "tick" : "ticks"}`}
                </p>
              </div>
            </div>
          )}

          {data?.month_status === "closed" &&
            !data.my_badge &&
            data.month_winners.length > 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-border bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                <Award className="mt-0.5 size-3.5 shrink-0 text-[#B45309] dark:text-[#F5A623]" aria-hidden="true" />
                <span>
                  {lang === "si" ? "මාසයේ ජයග්‍රාහකයා: " : "Month winner: "}
                  <strong className="text-foreground">
                    {data.month_winners
                      .map((w) =>
                        w.is_private
                          ? lang === "si"
                            ? "පෞද්ගලික සිසුවෙක්"
                            : "Private Student"
                          : w.label,
                      )
                      .join(", ")}
                  </strong>{" "}
                  ({data.month_winners[0]?.qualifying_count})
                </span>
              </div>
            )}
        </div>
      </aside>
      {rightColumnFooter}
      </div>
    </section>
  );
}
