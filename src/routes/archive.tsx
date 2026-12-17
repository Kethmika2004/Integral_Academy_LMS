import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Archive,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  CircleCheck,
  Clock,
  Crown,
  Filter,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { protect } from "@/lib/access";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { difficultyBadgeInfo } from "@/components/ia/DailyChallengeWorkspace";
import { Tex } from "@/components/ia/Tex";
import { call, type DailyArchiveData, type DailyArchiveItem } from "@/lib/client";
import { usePrefs } from "@/lib/prefs";

export const Route = createFileRoute("/archive")({
  beforeLoad: protect("student"),
  component: QuestionArchivePage,
});

function QuestionArchivePage() {
  const { lang } = usePrefs();
  const [data, setData] = useState<DailyArchiveData | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [status, setStatus] = useState("");
  const [year, setYear] = useState("");
  const [supremeOnly, setSupremeOnly] = useState(false);

  const loadArchive = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set("q", q.trim());
      if (subject) qs.set("subject", subject);
      if (chapter) qs.set("chapter", chapter);
      if (difficulty) qs.set("difficulty", difficulty);
      if (status) qs.set("status", status);
      if (year) qs.set("year", year);
      if (supremeOnly) qs.set("supreme", "1");
      const res = await call<DailyArchiveData>(
        qs.toString() ? `daily-archive?${qs.toString()}` : "daily-archive",
      );
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [q, subject, chapter, difficulty, status, year, supremeOnly]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadArchive();
    }, 150);
    return () => window.clearTimeout(id);
  }, [loadArchive]);

  async function toggleBookmark(item: DailyArchiveItem) {
    try {
      const res = await call<{ bookmarked: boolean }>("daily-bookmark", { question_id: item.id });
      setData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((it) =>
                it.id === item.id ? { ...it, bookmarked: Boolean(res.bookmarked) } : it,
              ),
            }
          : prev,
      );
    } catch {
      // ignore
    }
  }

  function clearFilters() {
    setQ("");
    setSubject("");
    setChapter("");
    setDifficulty("");
    setStatus("");
    setYear("");
    setSupremeOnly(false);
  }

  const hasActiveFilters = Boolean(q || subject || chapter || difficulty || status || year || supremeOnly);

  return (
    <DemoLayout area="student">
      <div className="space-y-5">
        <header className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9A4B06] dark:text-[#F5A623]">
            {lang === "si" ? "පුහුණු සංරක්ෂණාගාරය · සංයුක්ත ගණිතය" : "Practice Library · Combined Mathematics"}
          </p>
          <h1 className="!my-0 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {lang === "si" ? "දෛනික ගැටලු ලේඛනාගාරය" : "Daily Challenge Archive"}
          </h1>
        </header>
        {/* Filter Bar */}
        <section className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Filter className="size-4 text-primary" />
              <h2 className="!my-0 text-sm font-bold text-foreground">
                {lang === "si" ? "ගැටලු පෙරහන් කරන්න" : "Filter Past & Today's Challenges"}
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>
                {data
                  ? lang === "si"
                    ? `ගැටලු ${data.total} ක් හමුවිය`
                    : `${data.total} challenge${data.total === 1 ? "" : "s"} found`
                  : ""}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold text-foreground hover:border-primary"
                >
                  <X className="size-3" />
                  <span>{lang === "si" ? "පැහැදිලි කරන්න" : "Reset"}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={lang === "si" ? "ගැටලු අංකය, පරිච්ඡේදය හෝ වචනය..." : "Search title, chapter, or #number..."}
                className="w-full rounded-xl border border-input bg-background py-2 !pl-10 pr-3 text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              aria-label="Subject"
              className="rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground"
            >
              <option value="">{lang === "si" ? "සියලු විෂයන් (Pure + Applied)" : "All Subjects (Pure + Applied)"}</option>
              <option value="pure">{lang === "si" ? "ශුද්ධ ගණිතය (Pure)" : "Pure Mathematics"}</option>
              <option value="applied">{lang === "si" ? "ව්‍යවහාරික ගණිතය (Applied)" : "Applied Mathematics"}</option>
            </select>

            <select
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              aria-label="Chapter"
              className="rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground"
            >
              <option value="">{lang === "si" ? "සියලු පරිච්ඡේද" : "All Chapters"}</option>
              {(data?.filters.chapters || []).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              aria-label="Difficulty"
              className="rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground"
            >
              <option value="">{lang === "si" ? "සියලු දුෂ්කරතා" : "All Difficulties"}</option>
              <option value="foundation">{lang === "si" ? "මූලික" : "Foundation"}</option>
              <option value="medium">{lang === "si" ? "මධ්‍යම" : "Medium"}</option>
              <option value="hard">{lang === "si" ? "දුෂ්කර" : "Hard"}</option>
              <option value="very_hard">{lang === "si" ? "ඉතා දුෂ්කර" : "Very Hard"}</option>
              <option value="supreme">{lang === "si" ? "ඉරිදා අග්‍ර" : "Sunday Supreme"}</option>
            </select>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Status"
              className="rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground"
            >
              <option value="">{lang === "si" ? "සියලු තත්ත්වයන්" : "All Statuses"}</option>
              <option value="first_attempt_correct">{lang === "si" ? "පළමු උත්සාහ කොළ සලකුණ ✓" : "1st-Attempt Green Tick ✓"}</option>
              <option value="practice_solved">{lang === "si" ? "පුහුණුවේදී විසඳූ" : "Solved in Practice"}</option>
              <option value="attempted">{lang === "si" ? "උත්සාහ කළ" : "Attempted"}</option>
              <option value="unattempted">{lang === "si" ? "තවම උත්සාහ නොකළ" : "Unattempted"}</option>
              <option value="saved">{lang === "si" ? "සුරැකි ගැටලු" : "Saved / Bookmarked"}</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSupremeOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                supremeOnly
                  ? "border-amber-500 bg-amber-500/20 text-amber-950 dark:text-amber-200"
                  : "border-border bg-secondary/40 text-muted-foreground hover:border-amber-400"
              }`}
            >
              <Crown className="size-3.5 text-amber-600 dark:text-amber-400" />
              <span>{lang === "si" ? "ඉරිදා අග්‍ර අභියෝග පමණක්" : "Sunday Supreme Only"}</span>
            </button>

            {(data?.filters.years || []).map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setYear((prev) => (prev === yr ? "" : yr))}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  year === yr
                    ? "border-primary bg-primary/12 text-primary"
                    : "border-border bg-secondary/40 text-muted-foreground hover:border-primary/40"
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </section>

        {/* Results Grid */}
        {loading ? (
          <div className="card text-sm text-muted-foreground">
            {lang === "si" ? "ලේඛනාගාරය පූරණය වෙමින්…" : "Loading archive challenges…"}
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="card flex flex-col items-center justify-center py-12 text-center">
            <Archive className="size-10 text-muted-foreground/50" />
            <p className="mt-3 text-sm font-semibold text-foreground">
              {lang === "si" ? "ගැලපෙන ගැටලු කිසිවක් හමු නොවීය." : "No challenges match your selected filters."}
            </p>
            <button type="button" onClick={clearFilters} className="secondaryButton mt-3 text-xs">
              {lang === "si" ? "සියලු පෙරහන් ඉවත් කරන්න" : "Clear all filters"}
            </button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data.items.map((item) => {
              const dm = difficultyBadgeInfo(item.difficulty, lang);
              return (
                <article
                  key={item.id}
                  className={`card flex flex-col justify-between gap-3 transition hover:border-primary/40 ${
                    item.is_sunday_supreme ? "border-amber-400/55" : ""
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-primary/12 px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                          #{String(item.challenge_number).padStart(3, "0")}
                        </span>
                        <span className="text-xs font-medium text-muted-foreground">
                          {item.scheduled_date}
                          {item.is_today ? (lang === "si" ? " · අද" : " · Today") : ""}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {item.state === "first_attempt_correct" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                            <Check className="size-3" />
                            {lang === "si" ? "1st ✓" : "1st ✓"}
                          </span>
                        )}
                        {item.state === "practice_solved" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                            <CircleCheck className="size-3" />
                            {lang === "si" ? "පුහුණු ✓" : "Practice ✓"}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleBookmark(item)}
                          aria-label={item.bookmarked ? "Remove bookmark" : "Bookmark challenge"}
                          className={`grid size-8 place-items-center rounded-full border transition ${
                            item.bookmarked
                              ? "border-primary/40 bg-primary/10 text-primary"
                              : "border-border bg-secondary/40 text-muted-foreground hover:text-primary"
                          }`}
                        >
                          {item.bookmarked ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                        {item.subject === "applied" ? (lang === "si" ? "ව්‍යවහාරික" : "Applied") : (lang === "si" ? "ශුද්ධ" : "Pure")}
                        {" • "}
                        {item.chapter}
                      </span>
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${dm.cls}`}>
                        {item.is_sunday_supreme ? <Crown className="size-3" /> : <Sparkles className="size-3" />}
                        {dm.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock className="size-3" />~{item.estimated_minutes}m
                      </span>
                    </div>

                    <h3 className="!my-0 text-sm font-bold text-foreground">
                      {lang === "si" ? item.title_si || item.title_en : item.title_en}
                    </h3>

                    {item.equation_latex && (
                      <div className="overflow-x-auto rounded-xl border border-border/70 bg-secondary/45 px-3 py-2.5 text-center text-sm">
                        <Tex>{item.equation_latex}</Tex>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                    <span className="text-[11px] text-muted-foreground">
                      {item.is_today
                        ? lang === "si" ? "සජීවී තරඟය" : "Live competition day"
                        : lang === "si" ? "පුහුණු මාදිලිය (කොළ සලකුණ නොලැබේ)" : "Archive practice mode"}
                    </span>
                    <a
                      href={`/student?qotd=${item.scheduled_date}#daily-challenge`}
                      className="inline-flex items-center gap-1 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90"
                    >
                      <span>{item.is_today ? (lang === "si" ? "අද විසඳන්න" : "Solve Today") : (lang === "si" ? "පුහුණු වන්න" : "Open & Practice")}</span>
                      <ArrowRight className="size-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </DemoLayout>
  );
}
