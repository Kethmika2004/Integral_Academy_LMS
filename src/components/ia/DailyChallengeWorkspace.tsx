import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  Archive,
  ArrowRight,
  Award,
  Bookmark,
  BookmarkCheck,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  Clock,
  Crown,
  Flag,
  Flame,
  Lightbulb,
  MessageSquare,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { RichTex, Tex } from "@/components/ia/Tex";
import { MathDiagramSvg } from "@/components/ia/MathDiagramSvg";
import { MathKeyboard } from "@/components/ia/MathKeyboard";
import {
  call,
  callRaw,
  type DailyAchievementItem,
  type DailyCalendarData,
  type DailyCalendarDay,
  type DailyHintItem,
  type DailySubmitResult,
} from "@/lib/client";
import { usePrefs } from "@/lib/prefs";

const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const MONTHS_SI = [
  "ජනවාරි", "පෙබරවාරි", "මාර්තු", "අප්‍රේල්", "මැයි", "ජූනි",
  "ජූලි", "අගෝස්තු", "සැප්තැම්බර්", "ඔක්තෝබර්", "නොවැම්බර්", "දෙසැම්බර්",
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

function formatHms(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hh = String(Math.floor(s / 3600)).padStart(2, "0");
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export function difficultyBadgeInfo(diff: string, lang: "en" | "si") {
  switch (diff) {
    case "foundation":
      return {
        label: lang === "si" ? "මූලික" : "Foundation",
        cls: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30",
      };
    case "medium":
    case "standard":
      return {
        label: lang === "si" ? "මධ්‍යම" : "Medium",
        cls: "bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-500/30",
      };
    case "hard":
    case "challenge":
      return {
        label: lang === "si" ? "දුෂ්කර" : "Hard",
        cls: "bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-500/30",
      };
    case "very_hard":
      return {
        label: lang === "si" ? "ඉතා දුෂ්කර" : "Very Hard",
        cls: "bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/30",
      };
    case "supreme":
      return {
        label: lang === "si" ? "ඉරිදා අග්‍ර අභියෝගය" : "Sunday Supreme",
        cls: "bg-gradient-to-r from-amber-500/25 via-yellow-400/25 to-amber-500/25 text-amber-950 dark:text-amber-200 border-amber-500/50",
      };
    default:
      return {
        label: lang === "si" ? "අභියෝගාත්මක" : "Challenge",
        cls: "bg-warm/15 text-[#9A4B06] dark:text-[#F5A623] border-warm/30",
      };
  }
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
  const supPart = day.is_sunday_supreme ? (lang === "si" ? " · ඉරිදා අග්‍ර" : " · Sunday Supreme") : "";
  const statusText = statusMap[day.state][lang === "si" ? 1 : 0];
  return `${dateLabel}${todayPart}${supPart} — ${statusText}`;
}

export function DailyChallengeWorkspace({
  rightColumnFooter,
}: {
  rightColumnFooter?: ReactNode;
} = {}) {
  const { lang } = usePrefs();
  const [calendarCollapsedMobile, setCalendarCollapsedMobile] = useState(false);
  const [monthKey, setMonthKey] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");

  const [data, setData] = useState<DailyCalendarData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [justTickedDate, setJustTickedDate] = useState<string | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [midnightReadyBanner, setMidnightReadyBanner] = useState(false);
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [unlockedHints, setUnlockedHints] = useState<DailyHintItem[]>([]);
  const [unlockingHint, setUnlockingHint] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [discussBusy, setDiscussBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportKind, setReportKind] = useState("math_error");
  const [reportDetails, setReportDetails] = useState("");
  const [reportStatus, setReportStatus] = useState("");
  const [newlyUnlockedBadges, setNewlyUnlockedBadges] = useState<DailyAchievementItem[]>([]);
  const [feedback, setFeedback] = useState<{
    kind: "tick" | "practice" | "wrong" | "format";
    text: string;
  } | null>(null);

  const idemKeyRef = useRef<string>(newIdempotencyKey());
  const inputRef = useRef<HTMLInputElement | null>(null);
  const openedAtRef = useRef<number>(Date.now());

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
      setUnlockedHints(res.selected_question?.unlocked_hints || []);
      setBookmarked(Boolean(res.selected_question?.bookmarked));
      openedAtRef.current = Date.now();
      if (res.countdown?.server_now) {
        const srvMs = Date.parse(res.countdown.server_now);
        if (Number.isFinite(srvMs)) setClockOffsetMs(srvMs - Date.now());
        setCountdownSeconds(res.countdown.seconds_until_next_challenge);
      }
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
    const qotd = new URLSearchParams(window.location.search).get("qotd") || "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(qotd)) {
      void loadCalendar(qotd.slice(0, 7), qotd);
    } else {
      void loadCalendar("", "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Server-synced live countdown to next 12:00 AM Asia/Colombo (resilient to browser tab sleep!)
  useEffect(() => {
    const nextIso = data?.countdown?.next_midnight_iso;
    if (!nextIso) return;
    const targetMs = Date.parse(nextIso);
    if (!Number.isFinite(targetMs)) return;

    const tick = () => {
      const approxServerNow = Date.now() + clockOffsetMs;
      const rem = Math.max(0, Math.ceil((targetMs - approxServerNow) / 1000));
      setCountdownSeconds(rem);
      if (rem === 0) {
        setMidnightReadyBanner(true);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [data?.countdown?.next_midnight_iso, clockOffsetMs]);

  // Listen for real-time SSE midnight rollover event without interrupting student's active work
  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") return;
    let es: EventSource | null = null;
    try {
      es = new EventSource("/api/feed-stream");
      const onReady = () => setMidnightReadyBanner(true);
      es.addEventListener("daily_challenge_ready", onReady);
      return () => {
        es?.removeEventListener("daily_challenge_ready", onReady);
        es?.close();
      };
    } catch {
      return undefined;
    }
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

  function handleExploreNewChallenge() {
    setMidnightReadyBanner(false);
    setAnswer("");
    setFeedback(null);
    setShowSolution(false);
    void loadCalendar("", "");
  }

  function handleKeyboardInsert(snippet: string) {
    const el = inputRef.current;
    if (!el) {
      setAnswer((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart ?? answer.length;
    const end = el.selectionEnd ?? answer.length;
    const next = answer.slice(0, start) + snippet + answer.slice(end);
    setAnswer(next);
    setFeedback(null);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = snippet === "()" ? start + 1 : start + snippet.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  }

  async function handleUnlockNextHint() {
    const q = data?.selected_question;
    if (!q || unlockingHint) return;
    const nextLevel = unlockedHints.length + 1;
    if (nextLevel > (q.hints_count || 3)) return;
    setUnlockingHint(true);
    try {
      const res = await call<{ unlocked_hints: DailyHintItem[] }>("daily-hint-unlock", {
        question_id: q.id,
        hint_level: nextLevel,
      });
      setUnlockedHints(res.unlocked_hints || []);
    } catch {
      // ignore transient error
    } finally {
      setUnlockingHint(false);
    }
  }

  async function handleToggleBookmark() {
    const q = data?.selected_question;
    if (!q || bookmarkBusy) return;
    setBookmarkBusy(true);
    try {
      const res = await call<{ bookmarked: boolean }>("daily-bookmark", { question_id: q.id });
      setBookmarked(Boolean(res.bookmarked));
    } finally {
      setBookmarkBusy(false);
    }
  }

  async function handleOpenDiscussion() {
    const q = data?.selected_question;
    if (!q || discussBusy) return;
    setDiscussBusy(true);
    try {
      const res = await call<{ post_id: number }>("daily-discuss", { question_id: q.id });
      if (res.post_id) {
        const feedEl = document.getElementById("community-feed");
        if (feedEl) {
          feedEl.scrollIntoView({ behavior: "smooth" });
        } else {
          window.location.href = `/student#post-${res.post_id}`;
        }
      }
    } finally {
      setDiscussBusy(false);
    }
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    const q = data?.selected_question;
    if (!q || !reportDetails.trim()) return;
    setReportStatus("saving");
    try {
      await call("daily-report", {
        question_id: q.id,
        kind: reportKind,
        details: reportDetails.trim(),
      });
      setReportStatus("sent");
      setReportDetails("");
    } catch {
      setReportStatus("error");
    }
  }

  function handleAskTutorConcept(mode: "concept" | "question") {
    const q = data?.selected_question;
    if (!q) return;
    // Strictly pass ONLY public prompt & chapter — NEVER answer key or unreleased solution!
    const text =
      mode === "concept"
        ? `Explain the A/L Combined Mathematics concepts behind "${q.chapter || q.topic}" without solving today's challenge directly.`
        : `Guide me conceptually on how to approach this ${q.chapter || q.topic} problem (give hints only, do not give the final answer): ${q.prompt_en}`;
    window.dispatchEvent(new CustomEvent("ia:tutor-prompt", { detail: { prompt: text } }));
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
    const solveSec = Math.max(1, Math.round((Date.now() - openedAtRef.current) / 1000));
    try {
      const res = await callRaw<DailySubmitResult>("daily-submit", {
        question_id: q.id,
        answer: trimmed,
        idempotency_key: idemKeyRef.current,
        solve_seconds: solveSec,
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
              ? res.data?.message_si || "පිළිතුර යොමු කළ නොහැකි විය. උත්සාහය ගණන් ගෙන නැත."
              : res.data?.message_en || "Submission could not reach the server. No attempt was consumed.",
        });
        return;
      }

      const d = res.data;
      idemKeyRef.current = newIdempotencyKey();

      if (d.newly_unlocked_achievements && d.newly_unlocked_achievements.length > 0) {
        setNewlyUnlockedBadges(d.newly_unlocked_achievements);
      }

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
  const isSupreme = Boolean(question?.is_sunday_supreme || question?.difficulty === "supreme");
  const diffMeta = useMemo(
    () => difficultyBadgeInfo(question?.difficulty || "medium", lang),
    [question?.difficulty, lang],
  );
  const challengeTag = question?.challenge_number
    ? `#${String(question.challenge_number).padStart(3, "0")}`
    : question
      ? `#${question.id}`
      : "";

  const totalHints = question?.hints_count ?? (question?.hint_en ? 1 : 0);
  const solSteps = question?.solution_steps ?? null;

  return (
    <section
      id="daily-challenge"
      aria-label={lang === "si" ? "අද දවසේ ගැටලුව සහ දින දර්ශනය" : "Question of the Day and Calendar"}
      className="mt-5 scroll-mt-24 space-y-4 animate-rise"
    >
      {/* Non-disruptive Midnight Rollover Banner */}
      {midnightReadyBanner && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-50 via-sky-50 to-amber-50 px-4 py-3 shadow-sm dark:border-amber-400/40 dark:from-[#1B170A] dark:via-[#0B1F3A] dark:to-[#1B170A]"
        >
          <div className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
            <Sparkles className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              {lang === "si"
                ? "නව දෛනික ගණිත අභියෝගයක් සූදානම්! (ඔබේ පෙර වැඩ සුරකිනු ලැබේ)"
                : "A new mathematics challenge is ready!"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExploreNewChallenge}
              className="btn !mt-0 !px-3.5 !py-1.5 text-xs"
            >
              {lang === "si" ? "අද ගැටලුව බලන්න" : "Explore Today's Challenge"}
            </button>
            <button
              type="button"
              onClick={() => setMidnightReadyBanner(false)}
              className="grid size-7 place-items-center rounded-full border border-border text-muted-foreground hover:text-foreground"
              aria-label="Dismiss"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Newly Unlocked Achievement Celebration Banner */}
      {newlyUnlockedBadges.length > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-3 text-sm"
        >
          <div className="flex items-center gap-2.5">
            <Trophy className="size-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-bold text-emerald-900 dark:text-emerald-200">
                {lang === "si" ? "නව ජයග්‍රහණ ලාංඡනයක් විවෘත විය!" : "New Achievement Unlocked!"}
              </p>
              <p className="text-xs text-emerald-800/90 dark:text-emerald-300/90">
                {newlyUnlockedBadges.map((b) => (lang === "si" ? b.title_si : b.title_en)).join(" · ")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/profile" className="secondaryButton !py-1 text-xs">
              {lang === "si" ? "ලාංඡන බලන්න" : "View Badges"}
            </Link>
            <button
              type="button"
              onClick={() => setNewlyUnlockedBadges([])}
              className="grid size-7 place-items-center rounded-full text-muted-foreground hover:text-foreground"
              aria-label="Close"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(310px,0.85fr)]">
        {/* LEFT: Selected Date Daily Question & Grader */}
        <article
          className={`card relative flex flex-col justify-between overflow-hidden ${
            isSupreme
              ? "border-amber-400/70 ring-1 ring-amber-400/35 dark:border-amber-400/50"
              : ""
          }`}
        >
          {isSupreme && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500"
            />
          )}

          <div>
            {/* Header Strip: Title + Challenge Number + Countdown */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                {isSupreme ? (
                  <Crown className="size-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                ) : (
                  <Sparkles className="size-4 text-[#B45309] dark:text-[#F5A623]" aria-hidden="true" />
                )}
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#9A4B06] dark:text-[#F5A623]">
                  {isSupreme
                    ? lang === "si"
                      ? "ඉරිදා අග්‍ර ගණිත අභියෝගය"
                      : "Sunday Supreme Challenge"
                    : lang === "si"
                      ? "අද දවසේ ගැටලුව"
                      : "Question of the Day"}
                </span>
                {challengeTag && (
                  <span className="rounded-md bg-primary/12 px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                    {challengeTag}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {countdownSeconds !== null && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-sky-50/80 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-primary dark:border-sky-400/25 dark:bg-[#0D2140]"
                    title={lang === "si" ? "මීළඟ ගැටලුව ශ්‍රී ලංකා මධ්‍යම රාත්‍රී 12:00 ට" : "Resets daily at 12:00 AM Asia/Colombo"}
                  >
                    <Clock className="size-3" aria-hidden="true" />
                    <span>
                      {lang === "si" ? "ඊළඟ ගැටලුව" : "Next in"} {formatHms(countdownSeconds)}
                    </span>
                  </span>
                )}
                {data?.selected_date && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-2.5 py-0.5 text-xs font-medium text-foreground">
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
                {/* Subject • Chapter + Difficulty + Time + Status Badges */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-primary/14 px-2.5 py-0.5 text-xs font-bold text-primary">
                    {question.subject === "applied"
                      ? lang === "si"
                        ? "ව්‍යවහාරික ගණිතය"
                        : "Applied Maths"
                      : lang === "si"
                        ? "ශුද්ධ ගණිතය"
                        : "Pure Maths"}
                    {" • "}
                    {question.chapter || question.topic}
                  </span>
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${diffMeta.cls}`}>
                    <Flame className="size-3.5" aria-hidden="true" />
                    {diffMeta.label}
                  </span>
                  {question.estimated_minutes ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/60 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                      <Clock className="size-3" aria-hidden="true" />
                      ~{question.estimated_minutes} {lang === "si" ? "මිනි." : "min"}
                    </span>
                  ) : null}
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

                {/* Title & Bilingual Prompt */}
                {(question.title_en || question.title_si) && (
                  <h2 className="!my-0 text-lg font-bold tracking-tight text-foreground sm:text-xl">
                    {lang === "si" ? question.title_si || question.title_en : question.title_en}
                  </h2>
                )}

                <div
                  className={
                    lang === "si"
                      ? "text-base font-medium leading-[1.85] text-foreground"
                      : "text-[15px] font-medium leading-relaxed text-foreground"
                  }
                >
                  <RichTex text={lang === "si" ? question.prompt_si || question.prompt_en : question.prompt_en} />
                </div>

                {/* Main Equation Showcase Box */}
                {question.equation_latex && (
                  <div className="overflow-x-auto rounded-2xl border border-border bg-secondary/50 px-4 py-5 text-center shadow-inner dark:border-[#FAF6EE]/12 dark:bg-[#010528]/80">
                    <div className="text-xl sm:text-2xl">
                      <Tex block>{question.equation_latex}</Tex>
                    </div>
                    {(question.assumptions_en || question.assumptions_si) && (
                      <p className="mt-2.5 text-xs text-muted-foreground">
                        <RichTex
                          text={
                            lang === "si"
                              ? question.assumptions_si || question.assumptions_en || ""
                              : question.assumptions_en || ""
                          }
                        />
                      </p>
                    )}
                  </div>
                )}

                {/* Deterministic SVG Mathematical Diagram Engine */}
                <MathDiagramSvg spec={question.diagram_spec} lang={lang} />

                {/* 3-Stage Progressive Hints Panel */}
                {totalHints > 0 && (
                  <div className="rounded-2xl border border-border/80 bg-secondary/30 p-3.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-semibold text-foreground">
                        <Lightbulb className="size-4 text-[#B45309] dark:text-[#F5A623]" aria-hidden="true" />
                        <span>
                          {lang === "si"
                            ? `ක්‍රමික ඉඟි (${unlockedHints.length}/${totalHints})`
                            : `Progressive Hints (${unlockedHints.length}/${totalHints})`}
                        </span>
                      </div>
                      {unlockedHints.length < totalHints && (
                        <button
                          type="button"
                          onClick={handleUnlockNextHint}
                          disabled={unlockingHint}
                          className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-50/90 px-3 py-1 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200"
                        >
                          <Lightbulb className="size-3.5" aria-hidden="true" />
                          <span>
                            {unlockingHint
                              ? lang === "si"
                                ? "විවෘත වෙමින්…"
                                : "Unlocking…"
                              : unlockedHints.length === 0
                                ? lang === "si"
                                  ? "ඉඟිය 1 (සංකල්පය) බලන්න"
                                  : "Unlock Hint 1 (Concept)"
                                : unlockedHints.length === 1
                                  ? lang === "si"
                                    ? "ඉඟිය 2 (ප්‍රවේශය) බලන්න"
                                    : "Unlock Hint 2 (Approach)"
                                  : lang === "si"
                                    ? "ඉඟිය 3 (පළමු පියවර) බලන්න"
                                    : "Unlock Hint 3 (First Step)"}
                          </span>
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {question.hints_qualify_for_award !== false
                        ? lang === "si"
                          ? "ඉඟි භාවිතය උත්සාහයක් ලෙස ගණන් නොගැනෙන අතර පළමු උත්සාහයේ කොළ සලකුණට බලපාන්නේ නැත."
                          : "Hints never consume an attempt and still qualify for today's green tick (No-Hint badge requires 0 hints)."
                        : lang === "si"
                          ? "සැලකිය යුතුයි: අද නීති අනුව ඉඟි භාවිත කළ විසඳුම් පුහුණු විසඳුම් ලෙස සටහන් වේ."
                          : "Note: Under today's frozen competition rules, unlocking a hint counts your solve as assisted practice rather than an unassisted green tick."}
                    </p>

                    {unlockedHints.length > 0 && (
                      <ol className="mt-3 space-y-2">
                        {unlockedHints.map((h) => (
                          <li
                            key={h.level}
                            className="rounded-xl border border-amber-300/40 bg-card/90 px-3 py-2 text-xs leading-relaxed dark:border-amber-500/25"
                          >
                            <p className="font-bold text-amber-800 dark:text-amber-300">
                              {lang === "si" ? h.label_si || h.label_en : h.label_en}
                            </p>
                            <div className="mt-1 text-foreground">
                              <RichTex text={lang === "si" ? h.text_si || h.text_en : h.text_en} />
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}

                {/* Answer Submission Form (with MCQ support or Math Keyboard + Live Preview) */}
                {!question.is_archived && !question.is_paused && (
                  <form onSubmit={handleSubmit} className="space-y-2.5 pt-1">
                    {question.answer_type === "mcq" && question.mcq_options && question.mcq_options.length > 0 ? (
                      <fieldset className="space-y-2">
                        <legend className="text-sm font-semibold text-foreground">
                          {lang === "si" ? "නිවැරදි පිළිතුර තෝරන්න" : "Choose the correct option"}
                        </legend>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {question.mcq_options.map((opt) => (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => {
                                setAnswer(opt.key);
                                setFeedback(null);
                              }}
                              className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                                answer === opt.key
                                  ? "border-primary bg-primary/10 font-semibold text-primary"
                                  : "border-border bg-background hover:border-primary/40"
                              }`}
                            >
                              <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-secondary font-mono text-xs font-bold">
                                {opt.key}
                              </span>
                              <span>
                                <RichTex text={lang === "si" ? opt.label_si || opt.label_en : opt.label_en} />
                              </span>
                            </button>
                          ))}
                        </div>
                        <button type="submit" disabled={submitting} className="btn">
                          <span>{submitting ? (lang === "si" ? "පරීක්ෂා වෙමින්…" : "Checking…") : (lang === "si" ? "පිළිතුර යොමු කරන්න" : "Submit answer")}</span>
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </button>
                      </fieldset>
                    ) : (
                      <>
                        <label className="block text-sm font-semibold text-foreground">
                          <span className="flex items-center justify-between gap-2">
                            <span>
                              {question.required_unit
                                ? lang === "si"
                                  ? `ඔබේ පිළිතුර (ඒකකය: ${question.required_unit})`
                                  : `Your answer (unit: ${question.required_unit})`
                                : lang === "si"
                                  ? "ඔබේ නිවැරදි පිළිතුර"
                                  : "Your exact answer"}
                            </span>
                            {question.required_unit && (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800 dark:text-amber-300">
                                {question.required_unit}
                              </span>
                            )}
                          </span>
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
                                question.required_unit
                                  ? lang === "si"
                                    ? `උදා: අගය ${question.required_unit}`
                                    : `Enter value with ${question.required_unit}`
                                  : lang === "si"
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

                        {/* Math Keyboard + Live Expression Preview */}
                        <MathKeyboard
                          value={answer}
                          requiredUnit={question.required_unit}
                          lang={lang}
                          onInsert={handleKeyboardInsert}
                        />

                        <p className="text-xs text-muted-foreground">
                          {lang === "si"
                            ? question.notation_hint_si ||
                              "නිවැරදි ගණිත ප්‍රකාශනයක් ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී."
                            : question.notation_hint_en ||
                              "Enter an exact mathematical expression. Formatting errors will not consume an attempt."}
                        </p>
                      </>
                    )}
                  </form>
                )}

                {question.is_paused && (
                  <div className="rounded-xl border border-amber-400/50 bg-amber-500/12 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
                    {lang === "si"
                      ? "ගුරුවරයා විසින් සමාලෝචනය කරන බැවින් මෙම ගැටලුව තාවකාලිකව නවතා ඇත."
                      : "This challenge is temporarily paused while the teacher verifies a correction."}
                  </div>
                )}

                {/* Submission Feedback */}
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

                {/* Attempt Summary */}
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

                {/* Secondary Action Row: Save / Discuss / Report / AI Concept Hook */}
                <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                  <button
                    type="button"
                    onClick={handleToggleBookmark}
                    disabled={bookmarkBusy}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      bookmarked
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-border bg-secondary/40 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    }`}
                  >
                    {bookmarked ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" />}
                    <span>
                      {bookmarked
                        ? lang === "si" ? "සුරකින ලදී" : "Saved"
                        : lang === "si" ? "සුරකින්න" : "Save"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenDiscussion}
                    disabled={discussBusy}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
                  >
                    <MessageSquare className="size-3.5" />
                    <span>{lang === "si" ? "සාකච්ඡාව" : "Discuss"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAskTutorConcept("concept")}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/40 hover:text-primary"
                  >
                    <Sparkles className="size-3.5 text-primary" />
                    <span>{lang === "si" ? "සංකල්පය විමසන්න" : "Explain concept"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setReportOpen((v) => !v);
                      setReportStatus("");
                    }}
                    className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-destructive"
                  >
                    <Flag className="size-3.5" />
                    <span>{lang === "si" ? "දෝෂයක් වාර්තා කරන්න" : "Report issue"}</span>
                  </button>
                </div>

                {/* Inline Error Report Form */}
                {reportOpen && (
                  <form
                    onSubmit={handleSubmitReport}
                    className="space-y-2.5 rounded-2xl border border-border bg-secondary/35 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-foreground">
                        {lang === "si" ? "ගැටලු දෝෂයක් වාර්තා කරන්න" : "Report a mathematical or translation issue"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReportOpen(false)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                    <select
                      value={reportKind}
                      onChange={(e) => setReportKind(e.target.value)}
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground"
                    >
                      <option value="math_error">{lang === "si" ? "ගණිතමය දෝෂයක්" : "Mathematical error"}</option>
                      <option value="answer_grading">{lang === "si" ? "පිළිතුරු පරීක්ෂා දෝෂයක්" : "Equivalent answer not accepted"}</option>
                      <option value="translation">{lang === "si" ? "සිංහල පරිවර්තන දෝෂයක්" : "Sinhala / English wording issue"}</option>
                      <option value="diagram">{lang === "si" ? "රූප සටහනේ ගැටලුවක්" : "Diagram issue"}</option>
                      <option value="other">{lang === "si" ? "වෙනත්" : "Other"}</option>
                    </select>
                    <textarea
                      rows={2}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder={
                        lang === "si"
                          ? "දෝෂය කෙටියෙන් විස්තර කරන්න..."
                          : "Describe the issue clearly for Yasandu sir..."
                      }
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground"
                    />
                    <div className="flex items-center justify-between gap-2">
                      {reportStatus === "sent" ? (
                        <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                          {lang === "si" ? "වාර්තාව යවන ලදී. ස්තුතියි!" : "Report submitted for teacher review. Thank you!"}
                        </span>
                      ) : reportStatus === "error" ? (
                        <span className="text-destructive">
                          {lang === "si" ? "වාර්තාව යැවිය නොහැකි විය." : "Could not submit report."}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          {lang === "si" ? "ගුරුවරයාගේ සමාලෝචන පුවරුවට යැවේ." : "Sent directly to the admin correction queue."}
                        </span>
                      )}
                      <button type="submit" disabled={reportStatus === "saving"} className="secondaryButton !py-1 text-xs">
                        {lang === "si" ? "යවන්න" : "Send report"}
                      </button>
                    </div>
                  </form>
                )}

                {/* Structured 9-Section Worked Solution (Strictly visible only when released & attempted) */}
                {question.solution_released && (question.solution_en || question.solution_si || solSteps) && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowSolution((v) => !v)}
                      className="secondaryButton text-xs"
                    >
                      {showSolution
                        ? lang === "si"
                          ? "සම්පූර්ණ විසඳුම සඟවන්න"
                          : "Hide worked solution"
                        : lang === "si"
                          ? "සම්පූර්ණ නිල විසඳුම බලන්න"
                          : "View structured worked solution"}
                    </button>
                    {showSolution && (
                      <div className="mt-3 space-y-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/8 p-4 text-sm leading-relaxed">
                        {solSteps && (solSteps.steps_en || solSteps.steps_si) ? (
                          <>
                            {(solSteps.understanding_en || solSteps.understanding_si) && (
                              <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                                  {lang === "si" ? "1. ගැටලුව අවබෝධ කර ගැනීම" : "1. Problem Understanding"}
                                </p>
                                <RichTex text={lang === "si" ? solSteps.understanding_si || solSteps.understanding_en || "" : solSteps.understanding_en || ""} />
                              </div>
                            )}
                            {(solSteps.concept_en || solSteps.concept_si) && (
                              <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                                  {lang === "si" ? "2. ප්‍රධාන සංකල්පය" : "2. Key Concept"}
                                </p>
                                <RichTex text={lang === "si" ? solSteps.concept_si || solSteps.concept_en || "" : solSteps.concept_en || ""} />
                              </div>
                            )}
                            {(solSteps.method_en || solSteps.method_si) && (
                              <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                                  {lang === "si" ? "3. විසඳුම් ක්‍රමය" : "3. Strategy"}
                                </p>
                                <RichTex text={lang === "si" ? solSteps.method_si || solSteps.method_en || "" : solSteps.method_en || ""} />
                              </div>
                            )}
                            <div>
                              <p className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                                {lang === "si" ? "4. පියවරෙන් පියවර විසඳුම" : "4. Step-by-Step Solution"}
                              </p>
                              <div className="mt-1 whitespace-pre-wrap">
                                <RichTex text={lang === "si" ? solSteps.steps_si || solSteps.steps_en || "" : solSteps.steps_en || ""} />
                              </div>
                            </div>
                            {(solSteps.final_answer_en || solSteps.final_answer_si) && (
                              <div className="rounded-xl border border-emerald-500/40 bg-card/80 px-3 py-2">
                                <p className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                                  {lang === "si" ? "5. අවසාන පිළිතුර" : "5. Final Answer"}
                                </p>
                                <div className="mt-0.5 text-base font-bold text-foreground">
                                  <RichTex text={lang === "si" ? solSteps.final_answer_si || solSteps.final_answer_en || "" : solSteps.final_answer_en || ""} />
                                </div>
                              </div>
                            )}
                            {(solSteps.verification_en || solSteps.verification_si) && (
                              <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                                  {lang === "si" ? "6. සත්‍යාපනය" : "6. Independent Verification"}
                                </p>
                                <RichTex text={lang === "si" ? solSteps.verification_si || solSteps.verification_en || "" : solSteps.verification_en || ""} />
                              </div>
                            )}
                            {(solSteps.common_mistakes_en || solSteps.common_mistakes_si) && (
                              <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                                  {lang === "si" ? "7. සුලභ වැරදි" : "7. Common Exam Pitfalls"}
                                </p>
                                <RichTex text={lang === "si" ? solSteps.common_mistakes_si || solSteps.common_mistakes_en || "" : solSteps.common_mistakes_en || ""} />
                              </div>
                            )}
                            {(solSteps.takeaway_en || solSteps.takeaway_si) && (
                              <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-primary">
                                  {lang === "si" ? "8. විභාග සාරාංශය" : "8. Exam Takeaway"}
                                </p>
                                <RichTex text={lang === "si" ? solSteps.takeaway_si || solSteps.takeaway_en || "" : solSteps.takeaway_en || ""} />
                              </div>
                            )}
                          </>
                        ) : (
                          <RichTex
                            text={
                              lang === "si"
                                ? question.solution_si || question.solution_en
                                : question.solution_en || question.solution_si
                            }
                          />
                        )}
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

        {/* RIGHT: Compact LeetCode-Style Monthly Challenge Calendar + Streaks + Archive Link */}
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

              {/* Streak Strip */}
              {data?.streaks && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2">
                    <Flame className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div className="min-w-0 leading-tight">
                      <p className="text-xs font-extrabold text-foreground">
                        {data.streaks.first_attempt.current} {lang === "si" ? "දින" : "day"}
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {lang === "si" ? "පළමු උත්සාහ රැල්ල" : "1st-Attempt Streak"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-primary/25 bg-primary/8 px-3 py-2">
                    <Trophy className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="min-w-0 leading-tight">
                      <p className="text-xs font-extrabold text-foreground">
                        {data.streaks.first_attempt.longest} {lang === "si" ? "දින" : "day"}
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {lang === "si" ? "හොඳම රැල්ල" : "Best Streak"}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className={calendarCollapsedMobile ? "hidden lg:block" : "block"}>
                {/* Weekday Headings */}
                <div className="mt-3.5 grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  {(lang === "si" ? WEEKDAYS_SI : WEEKDAYS_EN).map((wd) => (
                    <div key={wd} className="py-1">
                      {wd}
                    </div>
                  ))}
                </div>

                {/* 7-Column Date Grid */}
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
                      stateClasses = day.is_sunday_supreme
                        ? "border-amber-400/60 bg-amber-500/10 text-foreground hover:border-amber-500"
                        : "border-border bg-secondary/55 text-foreground hover:border-primary";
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
                          {day.state === "unattempted" &&
                            (day.is_sunday_supreme ? (
                              <Crown className="size-3 text-amber-600 dark:text-amber-400" />
                            ) : (
                              <span className="size-1.5 rounded-full bg-primary/70" />
                            ))}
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
                    <Crown className="size-3 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    {lang === "si" ? "ඉරිදා අග්‍ර" : "Supreme"}
                  </span>
                </div>
              </div>
            </div>

            {/* Month Summary, Archive Link & Monthly Badge */}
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

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Link
                  to="/archive"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/50 px-3 py-2 text-xs font-semibold text-foreground transition hover:border-primary hover:text-primary"
                >
                  <Archive className="size-3.5 text-primary" />
                  <span>{lang === "si" ? "ගැටලු ලේඛනාගාරය" : "Question Archive"}</span>
                </Link>
                <Link
                  to="/profile"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/50 px-3 py-2 text-xs font-semibold text-foreground transition hover:border-primary hover:text-primary"
                >
                  <Trophy className="size-3.5 text-amber-600 dark:text-amber-400" />
                  <span>{lang === "si" ? "ලාංඡන හා විශ්ලේෂණ" : "Badges & Stats"}</span>
                </Link>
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
                    {data.my_badge.certificate_code && (
                      <p className="mt-1 font-mono text-[10px] font-semibold text-foreground">
                        Cert: {data.my_badge.certificate_code}
                      </p>
                    )}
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
      </div>
    </section>
  );
}
