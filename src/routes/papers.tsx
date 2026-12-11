import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Lock,
  Search,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { protect } from "@/lib/access";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { Wait, useData, useWords } from "@/components/ia/Forms";
import { call, type PapersOverviewData } from "@/lib/client";

export const Route = createFileRoute("/papers")({
  beforeLoad: protect("student"),
  component: PapersPage,
});

function formatColombo(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

function formatCountdown(iso: string | null, nowMs: number) {
  if (!iso) return "";
  const diff = new Date(iso).getTime() - nowMs;
  if (diff <= 0) return "";
  const totalMin = Math.floor(diff / 60000);
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(1, m)}m`;
}

type PaperFilter = "all" | "available" | "upcoming" | "attempted" | "completed" | "bookmarked";

function PapersPage() {
  const w = useWords();
  const { data, error, refresh } = useData<PapersOverviewData>("papers-overview");
  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<PaperFilter>("all");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [startingTimerId, setStartingTimerId] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const selectedBatch = useMemo(() => {
    if (!data || selectedBatchId === null) return null;
    return data.batches.find((b) => b.id === selectedBatchId) || null;
  }, [data, selectedBatchId]);

  const batchPapers = useMemo(() => {
    if (!data || !selectedBatch) return [];
    return data.papers.filter((p) => p.paper_batch === selectedBatch.id);
  }, [data, selectedBatch]);

  const paperTypes = useMemo(() => {
    return Array.from(new Set(batchPapers.map((p) => p.paper_type).filter(Boolean)));
  }, [batchPapers]);

  const filteredPapers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return batchPapers.filter((p) => {
      if (q) {
        const hay = `${p.paper_number_label} ${p.title} ${p.topic} ${p.paper_type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (typeFilter !== "all" && p.paper_type !== typeFilter) return false;
      if (statusFilter === "available" && p.paper_status !== "available") return false;
      if (statusFilter === "upcoming" && p.paper_status !== "upcoming") return false;
      if (statusFilter === "attempted" && !p.mark_status) return false;
      if (statusFilter === "completed" && p.mark_status !== "scored") return false;
      if (statusFilter === "bookmarked" && !p.bookmarked) return false;
      return true;
    });
  }, [batchPapers, searchTerm, typeFilter, statusFilter]);

  const startTimedPractice = async (paperId: number, durationMinutes: number) => {
    setStartingTimerId(paperId);
    try {
      const sec = Math.max(60, durationMinutes * 60);
      await call("study-timer-save", {
        mode: "timer",
        timer_duration_sec: sec,
        timer_remaining_sec: sec,
        timer_running: true,
      });
      location.assign("/student#study-tools");
    } finally {
      setStartingTimerId(null);
    }
  };

  return (
    <DemoLayout area="student">
      <div className="space-y-6 animate-rise">
        {/* Page Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">
              {selectedBatch
                ? `${selectedBatch.exam_year} A/L · ${selectedBatch.active_window}`
                : w("Examination Paper Library", "විභාග ප්‍රශ්න පත්‍ර පුස්තකාලය")}
            </p>
            <h1 className="!my-0 !text-[clamp(1.75rem,3vw,2.45rem)] tracking-tight">
              {selectedBatch ? selectedBatch.title : w("Papers", "ප්‍රශ්න පත්‍ර")}
            </h1>
            <p className="!mt-1 max-w-2xl text-sm text-muted-foreground">
              {selectedBatch
                ? w(
                    "Open question papers, start timed 3h 10m practice sessions, and review released marking schemes.",
                    "ප්‍රශ්න පත්‍ර විවෘත කරන්න, කාල සීමිත පුහුණු වාර අරඹන්න, සහ නිකුත් කළ ලකුණු දීමේ පටිපාටි පරීක්ෂා කරන්න.",
                  )
                : w(
                    "Choose your A/L Paper Batch to access timed examination papers and scheduled marking schemes. Release times follow Asia/Colombo.",
                    "විභාග ප්‍රශ්න පත්‍ර සහ ලකුණු දීමේ පටිපාටි සඳහා ඔබගේ උ/පෙළ ප්‍රශ්න පත්‍ර කණ්ඩායම තෝරන්න.",
                  )}
            </p>
          </div>
          {selectedBatch && (
            <button
              type="button"
              onClick={() => {
                setSelectedBatchId(null);
                setSearchTerm("");
                setTypeFilter("all");
                setStatusFilter("all");
              }}
              className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground shadow-xs hover:border-primary hover:text-primary"
            >
              <ArrowLeft className="size-3.5" />
              {w("All Paper Batches", "සියලු ප්‍රශ්න පත්‍ර කණ්ඩායම්")}
            </button>
          )}
        </div>

        {!data ? (
          <Wait error={error} retry={refresh} />
        ) : !selectedBatch ? (
          /* =============================================================
             VIEW 1: TWO PRIMARY LARGE CLICKABLE PAPER BATCH CARDS
             ============================================================= */
          !data.batches.length ? (
            <div className="card py-12 text-center space-y-2">
              <FileText className="mx-auto size-9 text-primary/70" />
              <h3 className="!m-0 text-lg font-bold">{w("No paper batches published yet", "තවම ප්‍රශ්න පත්‍ර කණ්ඩායම් නොමැත")}</h3>
              <p className="text-sm text-muted-foreground">
                {w("Paper batches will appear here once published by your teacher.", "ගුරුවරයා ප්‍රකාශයට පත් කළ පසු ප්‍රශ්න පත්‍ර කණ්ඩායම් මෙහි දිස්වේ.")}
              </p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {data.batches.map((b, idx) => {
                const unlocked = b.status === "approved" || b.status === "bundled";
                const accentPill =
                  b.exam_year === 2028
                    ? "bg-sky-400 text-[#050C38]"
                    : "bg-[#F5A623] text-[#050C38]";
                return (
                  <article
                    key={b.id}
                    style={{ animationDelay: `${idx * 80}ms` }}
                    className="group relative flex min-h-[272px] flex-col justify-between overflow-hidden rounded-[28px] border border-[#0B1C48]/25 bg-[#050C38] p-7 text-left shadow-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl"
                  >
                    <img
                      src={b.cover_image}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#020822]/96 via-[#050E3A]/82 to-[#050E3A]/30"
                    />

                    {/* Top badges */}
                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                      <span className={`rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] ${accentPill}`}>
                        {b.exam_year} A/L · {b.active_window}
                      </span>
                      {unlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-3 py-1 text-xs font-bold text-emerald-200 ring-1 ring-emerald-400/40 backdrop-blur-md">
                          <ShieldCheck className="size-3.5" />
                          {w("Approved Access", "අනුමත ප්‍රවේශය")}
                        </span>
                      ) : b.status === "pending" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/25 px-3 py-1 text-xs font-bold text-amber-200 ring-1 ring-amber-400/40 backdrop-blur-md">
                          <Clock className="size-3.5" />
                          {w("Pending Approval", "අනුමැතිය බලාපොරොත්තුවෙන්")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-3 py-1 text-xs font-bold text-sky-100 ring-1 ring-white/20 backdrop-blur-md">
                          <Lock className="size-3.5" />
                          {w("Enrollment Required", "ලියාපදිංචිය අවශ්‍යයි")}
                        </span>
                      )}
                    </div>

                    {/* Title & info */}
                    <div className="relative z-10 my-5">
                      <h2 className="!m-0 font-['Barlow_Condensed',var(--font-sans)] text-[clamp(2rem,3.4vw,2.75rem)] font-bold uppercase leading-[1.03] tracking-[0.02em] text-white">
                        {b.title}
                      </h2>
                      <p className="!mt-2 max-w-[85%] text-sm !text-sky-100/90">
                        {b.paper_count} {w("scheduled examination papers with timed practice and official marking schemes.", "විභාග ප්‍රශ්න පත්‍ර, කාල සීමිත පුහුණුව සහ ලකුණු දීමේ පටිපාටි.")}
                      </p>
                    </div>

                    {/* Action Footer */}
                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => setSelectedBatchId(b.id)}
                          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold text-[#050C38] shadow-md transition hover:bg-sky-50"
                        >
                          {w("Open Papers", "ප්‍රශ්න පත්‍ර විවෘත කරන්න")}
                          <ArrowRight className="size-4" />
                        </button>
                      ) : (
                        <a
                          href={`/enrollments?category=${encodeURIComponent(b.category_key)}`}
                          className="inline-flex items-center gap-2 rounded-full bg-[#F5A623] px-5 py-2.5 text-xs font-extrabold text-[#050C38] shadow-md transition hover:opacity-95"
                        >
                          <Lock className="size-3.5" />
                          {w("Enroll in Paper Batch", "ප්‍රශ්න පත්‍ර පන්තියට ලියාපදිංචි වන්න")}
                          <ArrowRight className="size-4" />
                        </a>
                      )}
                      <span className="text-[11px] font-semibold text-sky-200/80">
                        {b.access_mode === "monthly"
                          ? w("Monthly period access", "මාසික ප්‍රවේශය")
                          : w("Full batch access", "සම්පූර්ණ කණ්ඩායම් ප්‍රවේශය")}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : (
          /* =============================================================
             VIEW 2: INDIVIDUAL DYNAMIC PAPER CARDS GRID (ATTACHMENT 5)
             ============================================================= */
          <div className="space-y-5">
            {/* Search & Filters */}
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card/85 p-3.5 shadow-xs md:flex-row md:items-center md:justify-between">
              <div className="relative flex-1 max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={w("Search by paper number or title…", "ප්‍රශ්න පත්‍ර අංකය හෝ නම සොයන්න…")}
                  className="!m-0 !rounded-full !pl-9 !text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {paperTypes.length > 1 && (
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    aria-label={w("Paper type", "වර්ගය")}
                    className="!m-0 !w-auto !rounded-full !px-3 !py-1.5 !text-xs font-semibold"
                  >
                    <option value="all">{w("All Types", "සියලු වර්ග")}</option>
                    {paperTypes.map((pt) => (
                      <option key={pt} value={pt}>{pt}</option>
                    ))}
                  </select>
                )}
                {(
                  [
                    ["all", w("All", "සියල්ල")],
                    ["available", w("Available", "ලබාගත හැකි")],
                    ["upcoming", w("Upcoming", "ඉදිරියට")],
                    ["completed", w("Completed", "සම්පූර්ණ")],
                    ["bookmarked", w("Bookmarked", "සුරැකි")],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setStatusFilter(id)}
                    className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                      statusFilter === id
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-secondary/40 text-foreground hover:border-primary"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {!filteredPapers.length ? (
              <div className="card py-10 text-center text-sm text-muted-foreground">
                {w("No papers match your search filter.", "සෙවුමට ගැලපෙන ප්‍රශ්න පත්‍ර නොමැත.")}
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredPapers.map((p) => {
                  const schemeCountdown =
                    p.scheme_status === "upcoming" ? formatCountdown(p.scheme_release_at, nowMs) : "";
                  return (
                    <article
                      key={p.id}
                      className="group flex flex-col overflow-hidden rounded-[22px] border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
                    >
                      {/* DYNAMIC REUSABLE PAPER THUMBNAIL (ATTACHMENT 5) */}
                      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#061542]">
                        <img
                          src="/images/academic/paper-card-template.jpg"
                          alt=""
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        {/* Left-side navy text overlay region */}
                        <div className="relative z-10 flex h-full w-[56%] flex-col justify-between p-4 text-white">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-md bg-[#F5A623] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#050C38]">
                              {p.exam_year} A/L
                            </span>
                          </div>
                          <div>
                            <span className="block font-['Barlow_Condensed',var(--font-sans)] text-[11px] font-bold uppercase tracking-[0.22em] text-sky-200">
                              PAPER
                            </span>
                            <span className="block font-['Barlow_Condensed',var(--font-sans)] text-[2.85rem] font-extrabold leading-[0.88] tracking-tight text-white drop-shadow">
                              {p.paper_number_label}
                            </span>
                            <span className="mt-1 block truncate text-[10.5px] font-semibold text-sky-100/90">
                              {p.paper_type}
                            </span>
                          </div>
                        </div>

                        {/* Top-right Bookmark & Score badges */}
                        <div className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5">
                          {p.mark_status === "scored" && p.mark_score !== null && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2.5 py-0.5 font-mono text-[11px] font-bold text-white shadow">
                              <CheckCircle2 className="size-3" />
                              {p.mark_score}/{p.max_marks}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await call("paper-bookmark-toggle", { paper: p.id });
                              refresh();
                            }}
                            aria-label={w("Bookmark paper", "ප්‍රශ්න පත්‍රය සුරකින්න")}
                            className={`grid size-8 place-items-center rounded-full backdrop-blur-md transition ${
                              p.bookmarked
                                ? "bg-primary text-white shadow"
                                : "bg-[#050C38]/75 text-white/85 hover:bg-primary"
                            }`}
                          >
                            <Bookmark className="size-3.5" fill={p.bookmarked ? "currentColor" : "none"} />
                          </button>
                        </div>
                      </div>

                      {/* Card Body: Title + Section A (Question Paper) + Section B (Marking Scheme) */}
                      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                        <div>
                          <h3 className="!my-0 line-clamp-2 text-sm font-bold text-foreground">
                            {p.title.toLowerCase().startsWith("paper ")
                              ? p.title
                              : `Paper ${p.paper_number_label} — ${p.title}`}
                          </h3>
                          <p className="!m-0 mt-1 text-[11px] text-muted-foreground">
                            {formatDuration(p.duration_minutes)} · {p.max_marks} {w("marks", "ලකුණු")}
                          </p>
                        </div>

                        {/* SECTION A: QUESTION PAPER */}
                        <div className="rounded-xl border border-primary/25 bg-primary/6 p-3 space-y-2">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-primary">
                              {w("A · Question Paper", "A · ප්‍රශ්න පත්‍රය")}
                            </span>
                            <span className="text-[10px] font-semibold text-muted-foreground">
                              {formatColombo(p.paper_release_at).split(",")[0]}
                            </span>
                          </div>
                          {p.paper_status === "available" ? (
                            <div className="space-y-1.5">
                              <div className="flex gap-1.5">
                                <a
                                  href={`/api/paper-file/${p.id}/paper`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-primary px-2.5 py-1.5 text-[11px] font-bold text-primary-foreground hover:opacity-90"
                                >
                                  <ExternalLink className="size-3" />
                                  {w("View Paper", "බලන්න")}
                                </a>
                                {p.allow_download && (
                                  <a
                                    href={`/api/paper-file/${p.id}/paper?download=1`}
                                    aria-label={w("Download paper", "බාගන්න")}
                                    className="grid size-7 place-items-center rounded-full border border-border bg-card text-foreground hover:border-primary"
                                  >
                                    <Download className="size-3.5" />
                                  </a>
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={startingTimerId === p.id}
                                onClick={() => void startTimedPractice(p.id, p.duration_minutes)}
                                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-warm/50 bg-warm/15 px-2.5 py-1.5 text-[11px] font-bold text-[#9A4B06] transition hover:bg-warm/25 dark:text-[#F5A623]"
                              >
                                <Timer className="size-3.5" />
                                {startingTimerId === p.id
                                  ? w("Starting…", "අරඹමින්…")
                                  : `${w("Start Timed Practice", "කාල සීමිත පුහුණුව")} (${formatDuration(p.duration_minutes)})`}
                              </button>
                            </div>
                          ) : (
                            <p className="!m-0 flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                              <Lock className="size-3.5 shrink-0" />
                              {p.paper_status === "upcoming"
                                ? `${w("Unlocks", "විවෘත වන්නේ")} ${formatColombo(p.paper_release_at)}`
                                : w("Approved batch access required.", "කණ්ඩායම් අනුමැතිය අවශ්‍යයි.")}
                            </p>
                          )}
                        </div>

                        {/* SECTION B: MARKING SCHEME */}
                        <div className="rounded-xl border border-border bg-secondary/45 p-3 space-y-2">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-foreground">
                              {w("B · Marking Scheme", "B · ලකුණු පටිපාටිය")}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                                p.scheme_status === "available"
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : "bg-secondary text-muted-foreground"
                              }`}
                            >
                              {p.scheme_status === "available"
                                ? w("Available", "විවෘතයි")
                                : p.scheme_status === "upcoming"
                                  ? w("Locked", "අගුළු දමා ඇත")
                                  : w("Pending", "තවම නැත")}
                            </span>
                          </div>
                          {p.scheme_status === "available" ? (
                            <div className="flex gap-1.5">
                              <a
                                href={`/api/paper-file/${p.id}/scheme`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                              >
                                <ExternalLink className="size-3" />
                                {w("View Scheme", "පටිපාටිය බලන්න")}
                              </a>
                              {p.allow_download && (
                                <a
                                  href={`/api/paper-file/${p.id}/scheme?download=1`}
                                  aria-label={w("Download scheme", "බාගන්න")}
                                  className="grid size-7 place-items-center rounded-full border border-border bg-card text-foreground hover:border-emerald-600"
                                >
                                  <Download className="size-3.5" />
                                </a>
                              )}
                            </div>
                          ) : p.scheme_status === "upcoming" ? (
                            <p className="!m-0 flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                              <Clock className="size-3.5 shrink-0" />
                              {schemeCountdown
                                ? `${w("Unlocks in", "විවෘත වීමට")} ${schemeCountdown}`
                                : formatColombo(p.scheme_release_at)}
                            </p>
                          ) : (
                            <p className="!m-0 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <Lock className="size-3.5 shrink-0" />
                              {w("Marking scheme not released yet.", "ලකුණු පටිපාටිය තවම නිකුත් කර නැත.")}
                            </p>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </DemoLayout>
  );
}
