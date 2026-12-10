import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, CheckCircle2, Lightbulb, Sparkles } from "lucide-react";
import { SectionTitle } from "@/components/ia/bits";
import { useRevealOnce } from "@/components/ia/HomepageMathAtmosphere";
import { RichTex } from "@/components/ia/Tex";
import type { DailyQuestionScheduleItem } from "@/lib/client";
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

function formatColomboDateLabel(dateStr: string | undefined, lang: "en" | "si") {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
  const parts = dateStr.split("-").map(Number);
  const y = parts[0] ?? 2026;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  if (lang === "si") {
    const monthName = SI_MONTHS[m - 1] ?? String(m);
    return `${y} ${monthName} ${d}`;
  }
  const dt = new Date(Date.UTC(y, m - 1, d, 6, 0, 0));
  try {
    return new Intl.DateTimeFormat("en-LK", {
      timeZone: "Asia/Colombo",
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(dt);
  } catch {
    return dateStr;
  }
}

export function QuestionOfTheDaySection({
  question,
  dateStr,
}: {
  question: DailyQuestionScheduleItem | null;
  dateStr?: string | undefined;
}) {
  const { lang } = usePrefs();
  const sectionRef = useRef<HTMLElement | null>(null);
  const { armed, visible } = useRevealOnce(sectionRef);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  const dateLabel = formatColomboDateLabel(question?.date || dateStr, lang);
  const title = question
    ? lang === "si"
      ? question.title_si || question.title_en
      : question.title_en || question.title_si
    : "";
  const body = question
    ? lang === "si"
      ? question.question_si || question.question_en
      : question.question_en || question.question_si
    : "";
  const hint = question
    ? lang === "si"
      ? question.hint_si || question.hint_en
      : question.hint_en || question.hint_si
    : "";
  const solution =
    question && question.solution_released
      ? lang === "si"
        ? question.solution_si || question.solution_en
        : question.solution_en || question.solution_si
      : "";

  return (
    <section
      id="question-of-the-day"
      ref={sectionRef}
      className="relative mx-auto max-w-4xl scroll-mt-24 px-4 py-14 sm:px-6 lg:py-16"
    >
      <div
        className={`transition-[opacity,transform] duration-500 ease-out ${
          armed && !visible ? "translate-y-4 opacity-0" : "translate-y-0 opacity-100"
        }`}
      >
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <SectionTitle
            eyebrow={lang === "en" ? "Daily Practice" : "දෛනික අභ්‍යාසය"}
            title={lang === "en" ? "Question of the Day" : "අද දවසේ ගැටලුව"}
            className="mb-0"
          />
          {dateLabel && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/85 px-3.5 py-1 text-xs font-medium text-muted-foreground">
              <CalendarDays className="size-3.5 text-[#9A4B06] dark:text-[#F5A623]" aria-hidden="true" />
              <span>{dateLabel}</span>
            </span>
          )}
        </div>

        {question && body ? (
          <article className="glass relative overflow-hidden rounded-3xl p-6 shadow-sm sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full bg-warm/15 blur-2xl"
            />
            <div className="relative z-10">
              <div className="flex flex-wrap items-center gap-2">
                {question.topic && (
                  <span className="rounded-full bg-[#F5A623]/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#9A4B06] dark:text-[#F5A623]">
                    {question.topic}
                  </span>
                )}
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                  {lang === "en" ? "Public Question" : "පොදු ගැටලුව"}
                </span>
              </div>

              {title && (
                <h3
                  className={
                    lang === "en"
                      ? "mt-4 font-display text-xl font-semibold text-foreground sm:text-2xl"
                      : "mt-4 font-sans text-xl font-bold leading-[1.5] text-foreground sm:text-2xl"
                  }
                >
                  {title}
                </h3>
              )}

              <div
                className={
                  lang === "en"
                    ? "mt-4 whitespace-pre-wrap text-base leading-[1.75] text-foreground/92 sm:text-lg"
                    : "mt-4 whitespace-pre-wrap text-base leading-[1.9] text-foreground/92 sm:text-lg"
                }
              >
                <RichTex text={body} />
              </div>

              {showHint && hint && (
                <div className="mt-5 rounded-2xl border border-border/80 bg-secondary/75 p-4 text-sm leading-relaxed">
                  <div className="flex items-start gap-2">
                    <Lightbulb className="mt-0.5 size-4 shrink-0 text-[#B45309] dark:text-[#F5A623]" aria-hidden="true" />
                    <div className="min-w-0 flex-1 whitespace-pre-wrap">
                      <RichTex text={hint} />
                    </div>
                  </div>
                </div>
              )}

              {showSolution && solution && (
                <div className="mt-4 rounded-2xl border border-success/40 bg-success/10 p-4 text-sm leading-relaxed sm:text-base">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                    <div className="min-w-0 flex-1 whitespace-pre-wrap">
                      <RichTex text={solution} />
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                {hint && (
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/80 px-4 py-2 text-sm font-medium text-foreground transition hover:border-warm"
                  >
                    <Lightbulb className="size-4 text-[#B45309] dark:text-[#F5A623]" aria-hidden="true" />
                    {showHint
                      ? lang === "en"
                        ? "Hide hint"
                        : "ඉඟිය සඟවන්න"
                      : lang === "en"
                        ? "Show hint"
                        : "ඉඟිය බලන්න"}
                  </button>
                )}

                {solution && (
                  <button
                    type="button"
                    onClick={() => setShowSolution((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A623] px-4 py-2 text-sm font-semibold text-[#010528] transition hover:bg-[#fbbf24]"
                  >
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    {showSolution
                      ? lang === "en"
                        ? "Hide solution"
                        : "විසඳුම සඟවන්න"
                      : lang === "en"
                        ? "Reveal solution"
                        : "විසඳුම බලන්න"}
                  </button>
                )}

                {question.post_id && (
                  <Link
                    to="/p/$postId"
                    params={{ postId: String(question.post_id) }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-semibold text-primary transition hover:border-primary"
                  >
                    {lang === "en" ? "Open full question" : "සම්පූර්ණ ගැටලුව බලන්න"}
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>

              <p className="mt-5 border-t border-border/60 pt-4 text-xs text-muted-foreground">
                {lang === "en"
                  ? "Student replies and academy discussions stay private inside the verified portal."
                  : "සිසුන්ගේ පිළිතුරු සහ ඇකඩමි සාකච්ඡා තහවුරු කළ ශිෂ්‍ය පද්ධතිය තුළ පෞද්ගලිකව පවතී."}
              </p>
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
                <p
                  className={
                    lang === "en"
                      ? "text-base font-medium text-foreground"
                      : "text-base font-semibold leading-[1.7] text-foreground"
                  }
                >
                  {lang === "en"
                    ? "No public Question of the Day is scheduled for today."
                    : "අද දිනය සඳහා පොදු ගැටලුවක් තවම පළ කර නොමැත."}
                </p>
                <p
                  className={
                    lang === "en"
                      ? "text-sm text-muted-foreground"
                      : "text-sm leading-[1.8] text-muted-foreground"
                  }
                >
                  {lang === "en"
                    ? "Check back after the next Sri Lanka date update, or log in for weekly academy challenges and discussions."
                    : "ඊළඟ දෛනික යාවත්කාලීන කිරීමෙන් පසු නැවත පරීක්ෂා කරන්න, නැතහොත් සතියේ අභියෝග සඳහා පද්ධතියට පිවිසෙන්න."}
                </p>
              </div>
              <Link
                to="/login"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-background/85 px-5 py-2.5 text-sm font-semibold text-foreground transition hover:border-primary"
              >
                {lang === "en" ? "Log in for challenges" : "අභියෝග සඳහා පිවිසෙන්න"}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
