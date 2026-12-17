import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Check, CircleCheck, Flame, Lightbulb, Lock, Sparkles } from "lucide-react";
import { SectionTitle } from "@/components/ia/bits";
import { useRevealOnce } from "@/components/ia/HomepageMathAtmosphere";
import { RichTex, Tex } from "@/components/ia/Tex";
import { MathDiagramSvg } from "@/components/ia/MathDiagramSvg";
import {
  callRaw,
  type DailyChallengePublic,
  type DailySubmitResult,
} from "@/lib/client";
import { usePrefs } from "@/lib/prefs";

const SI_MONTHS = [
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

const EN_MONTHS = [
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

function formatColomboDate(dateStr: string | undefined, lang: "en" | "si") {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
  const parts = dateStr.split("-").map(Number);
  const y = parts[0] ?? 2026;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  if (lang === "si") {
    return `${y} ${SI_MONTHS[m - 1] ?? m} ${d}`;
  }
  return `${EN_MONTHS[m - 1] ?? m} ${d}, ${y}`;
}

function difficultyLabel(diff: string, lang: "en" | "si") {
  if (diff === "foundation") return lang === "si" ? "මූලික" : "Foundation";
  if (diff === "medium" || diff === "standard") return lang === "si" ? "මධ්‍යම" : "Medium";
  if (diff === "hard" || diff === "challenge") return lang === "si" ? "දුෂ්කර" : "Hard";
  if (diff === "very_hard") return lang === "si" ? "ඉතා දුෂ්කර" : "Very Hard";
  if (diff === "supreme") return lang === "si" ? "ඉරිදා අග්‍ර අභියෝගය" : "Sunday Supreme";
  return lang === "si" ? "අභියෝගාත්මක" : "Challenge";
}

function newIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `dq-${crypto.randomUUID()}`;
  }
  return `dq-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Full-width editorial Question of the Day section placed directly before the Class Timetable.
 * Uses the exact same published daily_question.id as Student Home & Mobile Companion.
 */
export function HomepageDailyQuestionBand({
  question,
  dateStr,
  viewerRole,
  onProgressUpdated,
}: {
  question: DailyChallengePublic | null;
  dateStr?: string | undefined;
  viewerRole?: string | null | undefined;
  onProgressUpdated?: (q: DailyChallengePublic) => void;
}) {
  const { lang } = usePrefs();
  const sectionRef = useRef<HTMLElement | null>(null);
  const { armed, visible } = useRevealOnce(sectionRef);

  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [justEarnedTick, setJustEarnedTick] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "tick" | "practice" | "wrong" | "format";
    text: string;
  } | null>(null);
  const idemKeyRef = useRef<string>(newIdempotencyKey());

  useEffect(() => {
    idemKeyRef.current = newIdempotencyKey();
  }, [question?.id, answer]);

  const dateLabel = formatColomboDate(question?.scheduled_date || dateStr, lang);
  const isStudent = viewerRole === "student";
  const progress = question?.my_progress ?? null;
  const hasTick = Boolean(progress?.earned_tick);
  const hasPracticeSolve = Boolean(progress?.solved_in_practice);

  const loginHref = question
    ? `/login?next=${encodeURIComponent(`/student?qotd=${question.scheduled_date}#daily-challenge`)}`
    : "/login?next=%2Fstudent%23daily-challenge";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!question || submitting) return;
    const trimmed = answer.trim();
    if (!trimmed) {
      setFeedback({
        kind: "format",
        text:
          lang === "si"
            ? "නිවැරදි ගණිත ප්‍රකාශනයක් ඇතුළත් කරන්න. උත්සාහය ගණන් ගෙන නැත."
            : "Enter an exact mathematical expression. No attempt was used.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await callRaw<DailySubmitResult>("daily-submit", {
        question_id: question.id,
        answer: trimmed,
        idempotency_key: idemKeyRef.current,
      });

      if (!res.ok && res.data?.error === "format") {
        setFeedback({
          kind: "format",
          text:
            lang === "si"
              ? res.data.message_si || "වලංගු නොවන ආකෘතියකි. උත්සාහය ගණන් ගෙන නැත."
              : res.data.message_en || "Unsupported answer syntax. No attempt was used.",
        });
        return;
      }
      if (!res.ok) {
        setFeedback({
          kind: "format",
          text:
            lang === "si"
              ? "පිළිතුර යොමු කළ නොහැකි විය. නැවත උත්සාහ කරන්න."
              : "Could not submit your answer. Please try again.",
        });
        return;
      }

      const d = res.data;
      idemKeyRef.current = newIdempotencyKey();
      if (d.earned_tick) {
        setJustEarnedTick(true);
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

      if (d.my_progress && onProgressUpdated) {
        onProgressUpdated({
          ...question,
          my_progress: d.my_progress,
          solution_en: d.solution_en || question.solution_en,
          solution_si: d.solution_si || question.solution_si,
        });
      }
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

  return (
    <section
      id="question-of-the-day"
      ref={sectionRef}
      aria-label={lang === "en" ? "Question of the Day" : "අද දවසේ ගැටලුව"}
      className="relative mx-auto max-w-7xl scroll-mt-24 px-4 py-14 sm:px-6 lg:py-16"
    >
      <div
        className={`transition-[opacity,transform] duration-500 ease-out ${
          armed && !visible ? "translate-y-4 opacity-0" : "translate-y-0 opacity-100"
        }`}
      >
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <SectionTitle
            eyebrow={lang === "en" ? "Daily Challenge · Asia/Colombo" : "දෛනික අභියෝගය · Asia/Colombo"}
            title={lang === "en" ? "Question of the Day" : "අද දවසේ ගැටලුව"}
            className="mb-0"
          />
          {dateLabel && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-4 py-1.5 text-xs font-semibold text-foreground shadow-sm">
              <CalendarDays className="size-3.5 text-[#B45309] dark:text-[#F5A623]" aria-hidden="true" />
              <span>{dateLabel}</span>
            </span>
          )}
        </div>

        {question ? (
          <article className="group relative overflow-hidden rounded-3xl border border-[#010528]/14 bg-gradient-to-br from-[#020832] via-[#041046] to-[#010528] p-6 text-[#FAF6EE] shadow-[0_20px_54px_-22px_rgba(1,5,40,0.65)] transition-shadow duration-500 hover:shadow-[0_26px_64px_-20px_rgba(1,5,40,0.8)] sm:p-8 lg:p-9 dark:border-[#FAF6EE]/14">
            {/* Subtle math grid + warm accent glow inside the card */}
            <div
              aria-hidden="true"
              className="bg-grid pointer-events-none absolute inset-0 opacity-20"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-[#F5A623]/14 blur-3xl transition-transform duration-700 group-hover:scale-110"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-20 -left-16 size-64 rounded-full bg-[#2563EB]/20 blur-3xl"
            />

            <div className="relative z-10 grid items-center gap-7 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-10">
              {/* Left: Metadata, prompt & focal equation */}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {question.challenge_number ? (
                    <span className="rounded-md bg-[#FAF6EE]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#FAF6EE]">
                      #{String(question.challenge_number).padStart(3, "0")}
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#2563EB]/30 px-3 py-1 text-xs font-semibold text-[#93C5FD]">
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    {question.subject === "applied"
                      ? lang === "si" ? "ව්‍යවහාරික" : "Applied"
                      : lang === "si" ? "ශුද්ධ" : "Pure"}
                    {" • "}
                    {question.chapter || question.topic}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F5A623]/20 px-3 py-1 text-xs font-semibold text-[#F5A623]">
                    <Flame className="size-3.5" aria-hidden="true" />
                    {difficultyLabel(question.difficulty, lang)}
                  </span>
                  {hasTick && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                      <Check className="size-3.5" aria-hidden="true" />
                      {lang === "si" ? "පළමු උත්සාහය ✓" : "1st-try ✓"}
                    </span>
                  )}
                  {!hasTick && hasPracticeSolve && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/20 px-3 py-1 text-xs font-semibold text-sky-200">
                      <CircleCheck className="size-3.5" aria-hidden="true" />
                      {lang === "si" ? "පුහුණු විසඳුම" : "Solved in practice"}
                    </span>
                  )}
                </div>

                <div
                  className={
                    lang === "si"
                      ? "mt-4 text-base font-medium leading-[1.8] text-[#FAF6EE]/94 sm:text-lg"
                      : "mt-4 text-base font-medium leading-relaxed text-[#FAF6EE]/94 sm:text-lg"
                  }
                >
                  <RichTex text={lang === "si" ? question.prompt_si || question.prompt_en : question.prompt_en} />
                </div>

                {question.equation_latex && (
                  <div className="mt-4 overflow-x-auto rounded-2xl border border-[#F5A623]/30 bg-[#010528]/82 px-5 py-5 text-center shadow-inner">
                    <div className="text-xl sm:text-2xl">
                      <Tex block>{question.equation_latex}</Tex>
                    </div>
                    {(question.assumptions_en || question.assumptions_si) && (
                      <p className="mt-2 text-xs text-[#FAF6EE]/70">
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

                {question.diagram_spec && Object.keys(question.diagram_spec).length > 0 && (
                  <div className="mt-3 text-[#FAF6EE]">
                    <MathDiagramSvg spec={question.diagram_spec} lang={lang} />
                  </div>
                )}

                {(question.hint_en || question.hint_si) && (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => setShowHint((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#FAF6EE]/20 bg-[#FAF6EE]/8 px-3.5 py-1.5 text-xs font-semibold text-[#FAF6EE]/90 transition hover:border-[#F5A623]/60 hover:text-[#F5A623]"
                    >
                      <Lightbulb className="size-3.5 text-[#F5A623]" aria-hidden="true" />
                      <span>
                        {showHint
                          ? lang === "si"
                            ? "ඉඟිය සඟවන්න"
                            : "Hide hint"
                          : lang === "si"
                            ? "ඉඟිය බලන්න"
                            : "Show hint"}
                      </span>
                    </button>
                    {showHint && (
                      <div className="mt-2.5 rounded-xl border border-[#FAF6EE]/14 bg-[#010528]/70 px-4 py-3 text-xs leading-relaxed text-[#FAF6EE]/85 sm:text-sm">
                        <RichTex
                          text={
                            lang === "si"
                              ? question.hint_si || question.hint_en
                              : question.hint_en || question.hint_si
                          }
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right: Action & Submission Panel */}
              <div className="rounded-2xl border border-[#FAF6EE]/14 bg-[#010528]/72 p-5 backdrop-blur-md sm:p-6">
                {isStudent ? (
                  <form onSubmit={handleSubmit} className="space-y-3">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#F5A623]">
                      {lang === "si" ? "ඔබේ නිවැරදි පිළිතුර යොමු කරන්න" : "Submit Your Exact Answer"}
                    </p>
                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <input
                        type="text"
                        aria-label={lang === "si" ? "ඔබේ පිළිතුර" : "Your exact answer"}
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
                        className="min-w-0 flex-1 rounded-xl border border-[#FAF6EE]/24 bg-[#020832] px-3.5 py-2.5 font-mono text-sm text-[#FAF6EE] placeholder:text-[#FAF6EE]/45 focus:border-[#F5A623] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#F5A623] px-5 py-2.5 text-sm font-bold text-[#010528] shadow-md transition hover:bg-[#fbbf24] disabled:opacity-60"
                      >
                        <span>
                          {submitting
                            ? lang === "si"
                              ? "පරීක්ෂා..."
                              : "Checking…"
                            : lang === "si"
                              ? "යොමු කරන්න"
                              : "Submit"}
                        </span>
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </button>
                    </div>

                    <p className="text-xs leading-relaxed text-[#FAF6EE]/68">
                      {lang === "si" ? question.notation_hint_si : question.notation_hint_en}
                    </p>

                    {feedback && (
                      <div
                        role="status"
                        className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm ${
                          feedback.kind === "tick"
                            ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-200"
                            : feedback.kind === "practice"
                              ? "border-sky-400/45 bg-sky-500/15 text-sky-200"
                              : feedback.kind === "wrong"
                                ? "border-amber-400/45 bg-amber-500/15 text-amber-200"
                                : "border-[#FAF6EE]/25 bg-[#FAF6EE]/10 text-[#FAF6EE]/90"
                        }`}
                      >
                        {feedback.kind === "tick" && justEarnedTick && (
                          <svg
                            viewBox="0 0 24 24"
                            className="mt-0.5 size-4 shrink-0 text-emerald-400"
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

                    <div className="border-t border-[#FAF6EE]/12 pt-3">
                      <Link
                        to="/student"
                        hash="daily-challenge"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5A623] hover:underline sm:text-sm"
                      >
                        <span>
                          {lang === "si"
                            ? "මාසික අභියෝග දින දර්ශනය විවෘත කරන්න"
                            : "Open monthly challenge calendar"}
                        </span>
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#F5A623]">
                      {lang === "si" ? "පළමු උත්සාහයේ කොළ සලකුණ" : "First-Attempt Green Tick"}
                    </p>
                    <p
                      className={
                        lang === "si"
                          ? "text-sm leading-[1.8] text-[#FAF6EE]/86"
                          : "text-sm leading-relaxed text-[#FAF6EE]/86"
                      }
                    >
                      {lang === "si"
                        ? "ඔබේ ශිෂ්‍ය ගිණුමෙන් පිවිස පළමු වලංගු උත්සාහයෙන්ම නිවැරදි පිළිතුර ලබා දී අද දිනයට කොළ සලකුණ සහ මාසික පදක්කම දිනාගන්න."
                        : "Log in with your student account to submit your exact answer, earn today’s green tick on your calendar, and compete for the monthly Best Problem Solver badge."}
                    </p>
                    <a
                      href={loginHref}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#F5A623] px-5 py-3 text-sm font-bold text-[#010528] shadow-lg transition hover:scale-[1.01] hover:bg-[#fbbf24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAF6EE]"
                    >
                      <Lock className="size-4" aria-hidden="true" />
                      <span>{lang === "si" ? "පිළිතුරු දීමට පිවිසෙන්න" : "Log in to answer"}</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          </article>
        ) : (
          <div className="glass relative overflow-hidden rounded-3xl p-6 sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#9A4B06] dark:text-[#F5A623]">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  {lang === "en" ? "Today’s Schedule" : "අද දවසේ සටහන"}
                </p>
                <p className="text-base font-semibold text-foreground">
                  {lang === "en"
                    ? "No public Question of the Day is scheduled for today."
                    : "අද දිනය සඳහා පොදු ගැටලුවක් තවම පළ කර නොමැත."}
                </p>
                <p className="text-sm text-muted-foreground">
                  {lang === "en"
                    ? "Check back on the next scheduled Sri Lanka date, or log in to practice earlier daily challenges."
                    : "ඊළඟ දෛනික ගැටලුව සඳහා නැවත පරීක්ෂා කරන්න, නැතහොත් පෙර ගැටලු පුහුණු වීමට පිවිසෙන්න."}
                </p>
              </div>
              <a
                href={isStudent ? "/student#daily-challenge" : loginHref}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-background/85 px-5 py-2.5 text-sm font-semibold text-foreground transition hover:border-primary"
              >
                {isStudent
                  ? lang === "si"
                    ? "දින දර්ශනය විවෘත කරන්න"
                    : "Open daily calendar"
                  : lang === "si"
                    ? "පිවිසෙන්න"
                    : "Log in"}
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
