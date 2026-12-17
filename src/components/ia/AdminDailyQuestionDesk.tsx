import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Cpu,
  Crown,
  Download,
  Flag,
  LayoutDashboard,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  Upload,
} from "lucide-react";
import { call } from "@/lib/client";
import { Tex } from "@/components/ia/Tex";
import { useWords } from "./Forms";

type AdminTab =
  | "overview"
  | "today"
  | "schedule"
  | "bank"
  | "generator"
  | "validation"
  | "analytics"
  | "winners"
  | "reports"
  | "settings";

type DashboardData = {
  today_colombo: string;
  countdown: { next_midnight_iso: string; seconds_until_next_challenge: number };
  config: {
    auto_generation_enabled: boolean;
    horizon_days: number;
    replenish_threshold: number;
    pure_target_pct: number;
    applied_target_pct: number;
    weekly_difficulty: Record<string, string>;
    syllabus_version: string;
    hints_qualify_for_award: boolean;
    solution_release_policy: string;
    spoiler_hold_enabled: boolean;
  };
  ai_adapter: { enabled: boolean; spending_cap_usd: number; note: string };
  bank_summary: {
    total: number;
    valid_active: number;
    teacher_approved: number;
    programmatically_validated: number;
    failed_validation: number;
    pure_count: number;
    applied_count: number;
    emergency_count: number;
    unscheduled_ready: number;
  };
  future_scheduled_count: number;
  today_question: any | null;
  upcoming: any[];
  templates: { id: string; subject: string; chapter: string; subtopic: string; difficulties: string[] }[];
  recent_logs: any[];
  reports: any[];
  audit_logs: any[];
  winners: any[];
  chapter_analytics: any[];
  warnings: { severity: string; code: string; message: string }[];
};

const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;

export function AdminDailyQuestionDesk() {
  const w = useWords();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [dash, setDash] = useState<DashboardData | null>(null);
  const [bankItems, setBankItems] = useState<any[]>([]);
  const [bankFilter, setBankFilter] = useState("");
  const [bankSubj, setBankSubj] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Reschedule state
  const [swapFrom, setSwapFrom] = useState("");
  const [swapTo, setSwapTo] = useState("");

  // Template preview state
  const [selectedTpl, setSelectedTpl] = useState("");
  const [tplSeed, setTplSeed] = useState("preview-2026-a1");
  const [tplPreview, setTplPreview] = useState<any | null>(null);

  // Manual composer state
  const [scheduledDate, setScheduledDate] = useState("");
  const [subject, setSubject] = useState<"pure" | "applied">("pure");
  const [topic, setTopic] = useState("Integration");
  const [difficulty, setDifficulty] = useState("hard");
  const [titleEn, setTitleEn] = useState("");
  const [promptEn, setPromptEn] = useState("");
  const [promptSi, setPromptSi] = useState("");
  const [equationLatex, setEquationLatex] = useState("");
  const [answerType, setAnswerType] = useState("exact");
  const [requiredUnit, setRequiredUnit] = useState("");
  const [answerKey, setAnswerKey] = useState("");
  const [hintEn, setHintEn] = useState("");
  const [solutionEn, setSolutionEn] = useState("");
  const [solutionReleased, setSolutionReleased] = useState(false);

  // Import JSON state
  const [importJson, setImportJson] = useState("");

  // Settings form state
  const [cfgForm, setCfgForm] = useState<DashboardData["config"] | null>(null);

  const loadDashboard = useCallback(async () => {
    setError("");
    try {
      const res = await call<DashboardData>("admin-daily-dashboard");
      setDash(res);
      setCfgForm(res.config);
      if (!scheduledDate && res.today_colombo) setScheduledDate(res.today_colombo);
      if (!selectedTpl && res.templates[0]) setSelectedTpl(res.templates[0].id);
    } catch {
      setError(w("Could not load Daily Challenge Manager.", "දෛනික අභියෝග පාලක පුවරුව පූරණය කළ නොහැකි විය."));
    }
  }, [scheduledDate, selectedTpl, w]);

  const loadBank = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (bankSubj) qs.set("subject", bankSubj);
      if (bankFilter.trim()) qs.set("q", bankFilter.trim());
      const res = await call<{ items: any[] }>(
        qs.toString() ? `admin-daily-bank?${qs.toString()}` : "admin-daily-bank",
      );
      setBankItems(res.items || []);
    } catch {
      setBankItems([]);
    }
  }, [bankSubj, bankFilter]);

  useEffect(() => {
    void loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (tab === "bank" || tab === "validation") {
      void loadBank();
    }
  }, [tab, loadBank]);

  async function runReplenishNow() {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const res = await call<{ bank: { total_bank: number }; scheduler: { scheduled_count: number; published_count: number } }>(
        "admin-daily-generate-now",
        { target_count: 430 },
      );
      setNotice(
        `Bank verified (${res.bank.total_bank} questions). Scheduled ${res.scheduler.scheduled_count} upcoming day(s), published ${res.scheduler.published_count}.`,
      );
      await loadDashboard();
      if (tab === "bank" || tab === "validation") await loadBank();
    } catch {
      setError("Failed to replenish question bank or run scheduler.");
    } finally {
      setBusy(false);
    }
  }

  async function previewTemplate() {
    if (!selectedTpl) return;
    setBusy(true);
    setError("");
    try {
      const res = await call<any>("admin-daily-template-preview", {
        template_id: selectedTpl,
        seed: tplSeed,
      });
      setTplPreview(res);
    } catch {
      setError("Could not generate template preview.");
    } finally {
      setBusy(false);
    }
  }

  async function saveManualQuestion(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await call("admin-daily-question-save", {
        scheduled_date: scheduledDate,
        status: "published",
        subject,
        topic,
        chapter: topic,
        difficulty,
        title_en: titleEn || topic,
        title_si: titleEn || topic,
        prompt_en: promptEn,
        prompt_si: promptSi || promptEn,
        equation_latex: equationLatex,
        answer_type: answerType,
        required_unit: requiredUnit,
        answer_key: answerKey,
        hint_en: hintEn,
        solution_en: solutionEn,
        solution_released: solutionReleased,
      });
      setNotice(`Saved Teacher-Approved Question (Priority 1) for ${scheduledDate}.`);
      await loadDashboard();
    } catch {
      setError("Could not save question. Check date format and ensure answer key is valid.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!swapFrom || !swapTo) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await call("admin-daily-schedule-reschedule", { from_date: swapFrom, to_date: swapTo });
      setNotice(`Rescheduled ${swapFrom} ↔ ${swapTo} cleanly.`);
      setSwapFrom("");
      setSwapTo("");
      await loadDashboard();
    } catch {
      setError("Reschedule failed. Both dates must be future Asia/Colombo dates.");
    } finally {
      setBusy(false);
    }
  }

  async function handleValidateBankItem(bankId: number, status: string) {
    setBusy(true);
    try {
      await call("admin-daily-validate-status", { bank_id: bankId, validation_status: status });
      setNotice(`Updated bank item #${bankId} → ${status}.`);
      await loadBank();
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  }

  async function handleCorrectAction(questionId: number, mode: "pause" | "resume" | "invalidate") {
    setBusy(true);
    setError("");
    try {
      await call("admin-daily-correct", {
        question_id: questionId,
        mode,
        reason: `Admin ${mode} from Daily Challenge Manager`,
      });
      setNotice(`Applied "${mode}" to challenge #${questionId} with immutable version snapshot.`);
      await loadDashboard();
    } catch {
      setError(`Action "${mode}" failed.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleResolveReport(reportId: number, status: "resolved" | "dismissed") {
    setBusy(true);
    try {
      await call("admin-daily-report-resolve", {
        report_id: reportId,
        status,
        resolution_note: status === "resolved" ? "Reviewed and resolved by teacher" : "Dismissed after verification",
      });
      setNotice(`Report #${reportId} marked ${status}.`);
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  }

  async function handleExportBank() {
    const res = await call<any>("admin-daily-bank-export");
    const blob = new Blob([JSON.stringify(res, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `integral-academy-question-bank-${dash?.today_colombo || "export"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportBank() {
    setBusy(true);
    setError("");
    try {
      const parsed = JSON.parse(importJson);
      const items = Array.isArray(parsed) ? parsed : parsed.items;
      const res = await call<{ imported: number; rejected: any[] }>("admin-daily-bank-import", { items });
      setNotice(`Imported ${res.imported} teacher-approved question(s). Rejected: ${res.rejected.length}.`);
      setImportJson("");
      await loadBank();
      await loadDashboard();
    } catch {
      setError("Invalid JSON import payload.");
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!cfgForm) return;
    setBusy(true);
    setError("");
    try {
      await call("admin-daily-config-save", cfgForm);
      setNotice("Saved autonomous Daily Challenge settings ($0.00 AI spending cap preserved).");
      await loadDashboard();
    } catch {
      setError("Failed to save settings.");
    } finally {
      setBusy(false);
    }
  }

  async function finalizeClosedMonthsNow() {
    setBusy(true);
    try {
      const res = await call<{ finalized: any[] }>("admin-daily-finalize-month", {});
      setNotice(`Checked & finalized ${res.finalized.length} closed calendar month(s).`);
      await loadDashboard();
    } finally {
      setBusy(false);
    }
  }

  const tabs: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "today", label: "Today's Question", icon: Sparkles },
    { id: "schedule", label: "Upcoming Schedule", icon: CalendarDays },
    { id: "bank", label: "Question Bank", icon: BookOpen },
    { id: "generator", label: "Question Generator", icon: Cpu },
    { id: "validation", label: "Validation Queue", icon: ShieldCheck },
    { id: "analytics", label: "Student Analytics", icon: BarChart3 },
    { id: "winners", label: "Monthly Winners", icon: Trophy },
    { id: "reports", label: "Reports & Corrections", icon: Flag },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <section className="card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9A4B06] dark:text-[#F5A623]">
            {w("Autonomous Daily Challenge Manager · 10-Tab Control Desk", "ස්වයංක්‍රීය දෛනික අභියෝග පාලක පුවරුව")}
          </p>
          <h2 className="!my-1 text-xl font-bold text-foreground">
            {w("Daily Challenge Engine, 64 Templates & 30-Day Schedule", "දෛනික අභියෝග එන්ජිම සහ කාලසටහන")}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dash?.today_colombo && (
            <span className="rounded-full border border-border bg-secondary/60 px-3 py-1 font-mono text-xs font-semibold">
              Asia/Colombo: {dash.today_colombo}
            </span>
          )}
          <button type="button" onClick={runReplenishNow} disabled={busy} className="btn !mt-0 text-xs">
            <RefreshCw className={`size-3.5 ${busy ? "animate-spin" : ""}`} />
            <span>{w("Replenish & Run Scheduler", "කාලසටහන යාවත්කාලීන කරන්න")}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-2.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs font-semibold text-destructive">
          {error}
        </div>
      )}

      {/* 10-Tab Navigation Bar */}
      <nav aria-label="Daily Challenge Manager Tabs" className="flex flex-wrap gap-1.5 border-b border-border/70 pb-3">
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          const badgeCount =
            id === "reports"
              ? (dash?.reports || []).filter((r) => r.status === "open").length
              : id === "validation"
                ? Number(dash?.bank_summary?.programmatically_validated || 0)
                : 0;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border bg-secondary/45 text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              <Icon className="size-3.5" />
              <span>{label}</span>
              {badgeCount > 0 && (
                <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${active ? "bg-white/25 text-white" : "bg-primary/15 text-primary"}`}>
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* TAB 1: OVERVIEW & SYSTEM HEALTH */}
      {tab === "overview" && dash && (
        <div className="space-y-4">
          {/* Real Health Warnings */}
          {dash.warnings.length > 0 ? (
            <div className="space-y-2">
              {dash.warnings.map((warn) => (
                <div
                  key={warn.code}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                    warn.severity === "critical"
                      ? "border-destructive/50 bg-destructive/10 text-destructive"
                      : "border-amber-400/50 bg-amber-500/12 text-amber-900 dark:text-amber-200"
                  }`}
                >
                  <AlertTriangle className="size-4 shrink-0" />
                  <span>{warn.message}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="size-4" />
              <span>All autonomous daily challenge systems healthy. Today is published and {dash.future_scheduled_count} future days are pre-scheduled.</span>
            </div>
          )}

          {/* KPI Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-border bg-secondary/35 p-3.5">
              <p className="text-[11px] font-semibold text-muted-foreground">Verified Bank Pool</p>
              <p className="mt-1 text-2xl font-extrabold text-primary">{dash.bank_summary.valid_active}</p>
              <p className="text-[11px] text-muted-foreground">Pure {dash.bank_summary.pure_count} · Applied {dash.bank_summary.applied_count}</p>
            </div>
            <div className="rounded-2xl border border-border bg-secondary/35 p-3.5">
              <p className="text-[11px] font-semibold text-muted-foreground">Upcoming Horizon</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">{dash.future_scheduled_count}d</p>
              <p className="text-[11px] text-muted-foreground">Target: {dash.config.horizon_days} days ahead</p>
            </div>
            <div className="rounded-2xl border border-border bg-secondary/35 p-3.5">
              <p className="text-[11px] font-semibold text-muted-foreground">Templates Active</p>
              <p className="mt-1 text-2xl font-extrabold text-foreground">{dash.templates.length}</p>
              <p className="text-[11px] text-muted-foreground">Emergency fallback: {dash.bank_summary.emergency_count}</p>
            </div>
            <div className="rounded-2xl border border-border bg-secondary/35 p-3.5">
              <p className="text-[11px] font-semibold text-muted-foreground">Paid AI Spending Cap</p>
              <p className="mt-1 text-2xl font-extrabold text-amber-700 dark:text-amber-300">$0.00</p>
              <p className="text-[11px] text-muted-foreground">100% deterministic local engine</p>
            </div>
          </div>

          {/* Recent Scheduler Run Logs */}
          <div className="space-y-2">
            <h3 className="!my-0 text-sm font-bold">Recent Autonomous Scheduler Runs</h3>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="bg-secondary/50 text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Trigger</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Published</th>
                    <th className="px-3 py-2">Scheduled</th>
                    <th className="px-3 py-2">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {dash.recent_logs.slice(0, 10).map((log) => (
                    <tr key={log.id}>
                      <td className="px-3 py-2 font-mono">{String(log.colombo_date || "").slice(0, 10)}</td>
                      <td className="px-3 py-2">{log.trigger_type}</td>
                      <td className="px-3 py-2 font-bold">{log.status}</td>
                      <td className="px-3 py-2">{log.published_count}</td>
                      <td className="px-3 py-2">{log.scheduled_count}</td>
                      <td className="px-3 py-2 text-muted-foreground">{log.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TODAY'S QUESTION */}
      {tab === "today" && dash && (
        <div className="space-y-4">
          {dash.today_question ? (
            <div className="space-y-3 rounded-2xl border border-primary/30 bg-secondary/25 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-primary/15 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                    #{String(dash.today_question.challenge_number || dash.today_question.id).padStart(3, "0")}
                  </span>
                  <span className="text-sm font-bold">{dash.today_question.title_en}</span>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">
                    {dash.today_question.subject} · {dash.today_question.chapter} · {dash.today_question.difficulty}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCorrectAction(
                        dash.today_question.id,
                        dash.today_question.status === "paused" ? "resume" : "pause",
                      )
                    }
                    disabled={busy}
                    className="secondaryButton !py-1 text-xs"
                  >
                    {dash.today_question.status === "paused" ? <PlayCircle className="size-3.5" /> : <PauseCircle className="size-3.5" />}
                    <span>{dash.today_question.status === "paused" ? "Resume" : "Pause"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCorrectAction(dash.today_question.id, "invalidate")}
                    disabled={busy}
                    className="rounded-full border border-destructive/40 bg-destructive/10 px-3 py-1 text-xs font-semibold text-destructive"
                  >
                    Invalidate Challenge
                  </button>
                </div>
              </div>
              <p className="text-sm text-foreground">{dash.today_question.prompt_en}</p>
              {dash.today_question.equation_latex && (
                <div className="rounded-xl border border-border bg-card p-3 text-center">
                  <Tex block>{dash.today_question.equation_latex}</Tex>
                </div>
              )}
              <div className="grid gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-xl bg-card p-2.5 border border-border">
                  <span className="text-muted-foreground">Server Answer Key:</span>
                  <p className="font-mono font-bold text-emerald-700 dark:text-emerald-300">{dash.today_question.answer_key}</p>
                </div>
                <div className="rounded-xl bg-card p-2.5 border border-border">
                  <span className="text-muted-foreground">Students Attempted:</span>
                  <p className="font-bold">{dash.today_question.student_count}</p>
                </div>
                <div className="rounded-xl bg-card p-2.5 border border-border">
                  <span className="text-muted-foreground">1st-Attempt Ticks:</span>
                  <p className="font-bold text-emerald-700 dark:text-emerald-300">{dash.today_question.tick_count}</p>
                </div>
                <div className="rounded-xl bg-card p-2.5 border border-border">
                  <span className="text-muted-foreground">Validation Status:</span>
                  <p className="font-bold">{dash.today_question.validation_status}</p>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No published challenge for today. Click &ldquo;Replenish &amp; Run Scheduler&rdquo; above.</p>
          )}
        </div>
      )}

      {/* TAB 3: UPCOMING 30-DAY SCHEDULE + RESCHEDULE */}
      {tab === "schedule" && dash && (
        <div className="space-y-4">
          <form onSubmit={handleReschedule} className="flex flex-wrap items-end gap-2 rounded-2xl border border-border bg-secondary/30 p-3 text-xs">
            <label className="space-y-1">
              <span className="block font-semibold">From Future Date</span>
              <input type="date" value={swapFrom} onChange={(e) => setSwapFrom(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5" />
            </label>
            <label className="space-y-1">
              <span className="block font-semibold">Swap / Move To Date</span>
              <input type="date" value={swapTo} onChange={(e) => setSwapTo(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5" />
            </label>
            <button type="submit" disabled={busy || !swapFrom || !swapTo} className="secondaryButton !py-1.5 text-xs">
              <ArrowLeftRight className="size-3.5" />
              <span>Reschedule / Swap</span>
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-secondary/50 text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Subject &amp; Chapter</th>
                  <th className="px-3 py-2">Difficulty</th>
                  <th className="px-3 py-2">Source</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Answer Key</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {dash.upcoming.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.scheduled_date === dash.today_colombo
                        ? "bg-primary/8 font-semibold"
                        : row.is_sunday_supreme
                          ? "bg-amber-500/8"
                          : ""
                    }
                  >
                    <td className="px-3 py-2 font-mono whitespace-nowrap">
                      {row.scheduled_date}
                      {row.scheduled_date === dash.today_colombo ? " ★" : ""}
                    </td>
                    <td className="px-3 py-2 font-mono">#{String(row.challenge_number || row.id).padStart(3, "0")}</td>
                    <td className="px-3 py-2">
                      <span className="font-semibold">{row.chapter}</span>{" "}
                      <span className="text-muted-foreground">({row.subject})</span>
                    </td>
                    <td className="px-3 py-2">
                      {row.is_sunday_supreme ? (
                        <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
                          <Crown className="size-3" /> supreme
                        </span>
                      ) : (
                        row.difficulty
                      )}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{row.generation_source} (T{row.priority_tier})</td>
                    <td className="px-3 py-2">{row.status}</td>
                    <td className="px-3 py-2 font-mono text-emerald-700 dark:text-emerald-300">{row.answer_key}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: QUESTION BANK + MANUAL COMPOSER + JSON IMPORT/EXPORT */}
      {tab === "bank" && (
        <div className="space-y-5">
          {/* Manual Priority-1 Override Composer */}
          <form onSubmit={saveManualQuestion} className="space-y-3 rounded-2xl border border-border bg-secondary/25 p-4 text-xs">
            <h3 className="!my-0 text-sm font-bold">Schedule Teacher-Created Question (Priority 1 — Teacher Approved)</h3>
            <div className="grid gap-2.5 sm:grid-cols-4">
              <label className="space-y-1">
                <span>Asia/Colombo Date</span>
                <input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} required className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5" />
              </label>
              <label className="space-y-1">
                <span>Subject</span>
                <select value={subject} onChange={(e) => setSubject(e.target.value as "pure" | "applied")} className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5">
                  <option value="pure">Pure Maths</option>
                  <option value="applied">Applied Maths</option>
                </select>
              </label>
              <label className="space-y-1">
                <span>Chapter / Topic</span>
                <input value={topic} onChange={(e) => setTopic(e.target.value)} className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5" />
              </label>
              <label className="space-y-1">
                <span>Difficulty</span>
                <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5">
                  <option value="foundation">Foundation</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                  <option value="very_hard">Very Hard</option>
                  <option value="supreme">Sunday Supreme</option>
                </select>
              </label>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input placeholder="Title (EN)" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5" />
              <input placeholder="Equation LaTeX (e.g. \int_0^1 x^2 dx)" value={equationLatex} onChange={(e) => setEquationLatex(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5 font-mono" />
              <textarea rows={2} required placeholder="Prompt (English)" value={promptEn} onChange={(e) => setPromptEn(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5" />
              <textarea rows={2} placeholder="Prompt (Sinhala)" value={promptSi} onChange={(e) => setPromptSi(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5" />
            </div>
            <div className="grid gap-2.5 sm:grid-cols-4">
              <select value={answerType} onChange={(e) => setAnswerType(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5">
                <option value="exact">Exact Expression</option>
                <option value="numeric">Numeric</option>
                <option value="unit_numeric">Numeric + Unit</option>
                <option value="pair">Ordered Pair (a, b)</option>
                <option value="roots">Roots / Set</option>
                <option value="interval">Interval</option>
                <option value="vector">Vector</option>
              </select>
              <input placeholder="Required Unit (e.g. m/s, N)" value={requiredUnit} onChange={(e) => setRequiredUnit(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5" />
              <input required placeholder="Server Answer Key" value={answerKey} onChange={(e) => setAnswerKey(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5 font-mono" />
              <input placeholder="Hint 1 (Concept)" value={hintEn} onChange={(e) => setHintEn(e.target.value)} className="rounded-lg border border-input bg-background px-2.5 py-1.5" />
            </div>
            <textarea rows={2} placeholder="Worked Solution (Server-side until released)" value={solutionEn} onChange={(e) => setSolutionEn(e.target.value)} className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={solutionReleased} onChange={(e) => setSolutionReleased(e.target.checked)} />
                <span>Release solution immediately after student attempts</span>
              </label>
              <button type="submit" disabled={busy} className="btn !mt-0 text-xs">Save Teacher Question</button>
            </div>
          </form>

          {/* Bank Search & JSON Import/Export */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={bankFilter}
                onChange={(e) => setBankFilter(e.target.value)}
                placeholder="Filter bank by title, chapter, template..."
                className="rounded-xl border border-input bg-background px-3 py-1.5 text-xs"
              />
              <select value={bankSubj} onChange={(e) => setBankSubj(e.target.value)} className="rounded-xl border border-input bg-background px-3 py-1.5 text-xs">
                <option value="">All Subjects</option>
                <option value="pure">Pure Maths</option>
                <option value="applied">Applied Maths</option>
              </select>
              <button type="button" onClick={() => void loadBank()} className="secondaryButton !py-1.5 text-xs">Search</button>
            </div>
            <button type="button" onClick={handleExportBank} className="secondaryButton !py-1.5 text-xs">
              <Download className="size-3.5" /> Export Bank JSON
            </button>
          </div>

          <details className="rounded-xl border border-border bg-secondary/25 p-3 text-xs">
            <summary className="cursor-pointer font-semibold flex items-center gap-1.5">
              <Upload className="size-3.5" /> Bulk Import Questions (JSON array)
            </summary>
            <textarea
              rows={3}
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder='[{"subject":"pure","chapter":"Integration","title_en":"...","prompt_en":"...","equation_latex":"...","answer_key":"1/3"}]'
              className="mt-2 w-full rounded-lg border border-input bg-background p-2 font-mono text-[11px]"
            />
            <button type="button" onClick={handleImportBank} disabled={busy || !importJson.trim()} className="btn mt-2 text-xs">
              Validate &amp; Import
            </button>
          </details>

          <p className="text-xs text-muted-foreground">Showing {bankItems.length} bank records.</p>
          <div className="max-h-[420px] overflow-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-secondary text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Subject · Chapter</th>
                  <th className="px-3 py-2">Diff</th>
                  <th className="px-3 py-2">Answer</th>
                  <th className="px-3 py-2">Validation</th>
                  <th className="px-3 py-2">Used</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {bankItems.slice(0, 120).map((it) => (
                  <tr key={it.id}>
                    <td className="px-3 py-2 font-mono text-[11px]">{it.bank_code}</td>
                    <td className="px-3 py-2">{it.subject} · <strong>{it.chapter}</strong></td>
                    <td className="px-3 py-2">{it.difficulty}</td>
                    <td className="px-3 py-2 font-mono text-emerald-700 dark:text-emerald-300">{it.answer_key}</td>
                    <td className="px-3 py-2">{it.validation_status}</td>
                    <td className="px-3 py-2">{it.times_scheduled}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: QUESTION GENERATOR (64 TEMPLATES) */}
      {tab === "generator" && dash && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-border bg-secondary/25 p-4 text-xs">
            <label className="min-w-[260px] flex-1 space-y-1">
              <span className="font-semibold">Mathematical Template ({dash.templates.length} available)</span>
              <select value={selectedTpl} onChange={(e) => setSelectedTpl(e.target.value)} className="w-full rounded-xl border border-input bg-background px-3 py-2">
                {dash.templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    [{t.subject.toUpperCase()}] {t.chapter} — {t.id}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Deterministic Seed</span>
              <input value={tplSeed} onChange={(e) => setTplSeed(e.target.value)} className="rounded-xl border border-input bg-background px-3 py-2 font-mono" />
            </label>
            <button type="button" onClick={previewTemplate} disabled={busy} className="btn !mt-0 text-xs">
              Generate &amp; Independently Validate
            </button>
          </div>

          {tplPreview?.preview && (
            <div className="space-y-3 rounded-2xl border border-primary/30 bg-card p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="!my-0 text-base font-bold">{tplPreview.preview.title_en}</h3>
                <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${tplPreview.validation?.ok ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200" : "bg-destructive/15 text-destructive"}`}>
                  {tplPreview.validation?.validation_status}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{tplPreview.preview.prompt_en}</p>
              <div className="rounded-xl border border-border bg-secondary/40 p-3 text-center">
                <Tex block>{tplPreview.preview.equation_latex}</Tex>
              </div>
              <p className="font-mono text-xs">
                <strong>Verified Answer Key:</strong> {tplPreview.preview.answer_key} ({tplPreview.preview.answer_type})
              </p>
              <p className="text-xs text-muted-foreground">
                <strong>Independent Checks:</strong> {(tplPreview.validation?.report?.checks || []).join(" · ")}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: VALIDATION QUEUE */}
      {tab === "validation" && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Programmatically validated questions pass independent numerical/algebraic verification automatically, and are clearly distinguished from human <strong>teacher_approved</strong> review.
          </p>
          <div className="space-y-2">
            {bankItems.slice(0, 40).map((it) => (
              <div key={it.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary/25 px-3.5 py-2.5 text-xs">
                <div>
                  <p className="font-bold text-foreground">
                    {it.title_en} <span className="font-normal text-muted-foreground">({it.subject} · {it.chapter})</span>
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Status: <strong>{it.validation_status}</strong> · Answer: {it.answer_key} · Method: {it.validation_method}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleValidateBankItem(it.id, "teacher_approved")}
                    disabled={busy || it.validation_status === "teacher_approved"}
                    className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-800 disabled:opacity-45 dark:text-emerald-200"
                  >
                    Teacher Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleValidateBankItem(it.id, "rejected")}
                    disabled={busy || it.validation_status === "rejected"}
                    className="rounded-full border border-destructive/40 bg-destructive/10 px-3 py-1 font-semibold text-destructive disabled:opacity-45"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: STUDENT ANALYTICS */}
      {tab === "analytics" && dash && (
        <div className="space-y-3">
          <h3 className="!my-0 text-sm font-bold">Real Chapter Participation &amp; 1st-Attempt Accuracy</h3>
          {dash.chapter_analytics.length === 0 ? (
            <p className="text-xs text-muted-foreground">No student attempts recorded yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="bg-secondary/50 text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Chapter</th>
                    <th className="px-3 py-2">Subject</th>
                    <th className="px-3 py-2">Attempts</th>
                    <th className="px-3 py-2">1st-Attempt Correct</th>
                    <th className="px-3 py-2">1st-Attempt %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {dash.chapter_analytics.map((c) => {
                    const pct = c.first_total > 0 ? Math.round((c.first_correct / c.first_total) * 100) : 0;
                    return (
                      <tr key={`${c.subject}-${c.chapter}`}>
                        <td className="px-3 py-2 font-semibold">{c.chapter}</td>
                        <td className="px-3 py-2">{c.subject}</td>
                        <td className="px-3 py-2">{c.attempts}</td>
                        <td className="px-3 py-2">{c.first_correct}/{c.first_total}</td>
                        <td className="px-3 py-2 font-bold">{pct}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 8: MONTHLY WINNERS */}
      {tab === "winners" && dash && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="!my-0 text-sm font-bold">Best Problem Solver of the Month — Verified Champions</h3>
            <button type="button" onClick={finalizeClosedMonthsNow} disabled={busy} className="secondaryButton !py-1.5 text-xs">
              Finalize Closed Months
            </button>
          </div>
          {dash.winners.length === 0 ? (
            <p className="text-xs text-muted-foreground">No closed-month champions finalized yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="bg-secondary/50 text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Month</th>
                    <th className="px-3 py-2">Student</th>
                    <th className="px-3 py-2">Qualifying Ticks</th>
                    <th className="px-3 py-2">Certificate Code</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {dash.winners.map((win, idx) => (
                    <tr key={`${win.month_key}-${idx}`}>
                      <td className="px-3 py-2 font-mono">{win.month_key}</td>
                      <td className="px-3 py-2 font-semibold">{win.student_name} ({win.student_login})</td>
                      <td className="px-3 py-2 font-bold text-emerald-700 dark:text-emerald-300">{win.qualifying_count}</td>
                      <td className="px-3 py-2 font-mono text-primary">{win.certificate_code}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 9: REPORTS & CORRECTIONS + AUDIT TRAIL */}
      {tab === "reports" && dash && (
        <div className="space-y-5">
          <div className="space-y-2">
            <h3 className="!my-0 text-sm font-bold">Student Error Reports</h3>
            {dash.reports.length === 0 ? (
              <p className="text-xs text-muted-foreground">No student challenge reports submitted.</p>
            ) : (
              dash.reports.map((rep) => (
                <div key={rep.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-secondary/25 p-3 text-xs">
                  <div>
                    <p className="font-bold">
                      #{rep.challenge_number || rep.question_id} · {rep.title_en} ({rep.scheduled_date})
                    </p>
                    <p className="mt-1 text-foreground">{rep.details}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Reported by {rep.reporter_name} ({rep.reporter_login}) · Kind: {rep.category} · Status: <strong>{rep.status}</strong>
                    </p>
                  </div>
                  {rep.status === "open" && (
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => handleResolveReport(rep.id, "resolved")} disabled={busy} className="secondaryButton !py-1 text-xs">
                        Resolve
                      </button>
                      <button type="button" onClick={() => handleResolveReport(rep.id, "dismissed")} disabled={busy} className="rounded-full border border-border px-2.5 py-1 text-xs">
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="space-y-2">
            <h3 className="!my-0 text-sm font-bold">Administrative Audit Trail</h3>
            <div className="max-h-56 overflow-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="bg-secondary/50 text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Time</th>
                    <th className="px-3 py-2">Actor</th>
                    <th className="px-3 py-2">Action</th>
                    <th className="px-3 py-2">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {dash.audit_logs.map((au) => (
                    <tr key={au.id}>
                      <td className="px-3 py-2 font-mono text-[11px]">{String(au.created_at || "").slice(0, 19).replace("T", " ")}</td>
                      <td className="px-3 py-2">{au.actor_name || "System"}</td>
                      <td className="px-3 py-2 font-semibold">{au.action}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">{JSON.stringify(au.details_json)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 10: SETTINGS */}
      {tab === "settings" && cfgForm && (
        <form onSubmit={saveSettings} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex items-center gap-2 rounded-xl border border-border bg-secondary/30 p-3 font-semibold">
              <input
                type="checkbox"
                checked={cfgForm.auto_generation_enabled}
                onChange={(e) => setCfgForm({ ...cfgForm, auto_generation_enabled: e.target.checked })}
              />
              <span>Autonomous Scheduling Enabled</span>
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-border bg-secondary/30 p-3 font-semibold">
              <input
                type="checkbox"
                checked={cfgForm.hints_qualify_for_award}
                onChange={(e) => setCfgForm({ ...cfgForm, hints_qualify_for_award: e.target.checked })}
              />
              <span>Hint-Assisted 1st Solves Qualify for Tick</span>
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-border bg-secondary/30 p-3 font-semibold">
              <input
                type="checkbox"
                checked={cfgForm.spoiler_hold_enabled}
                onChange={(e) => setCfgForm({ ...cfgForm, spoiler_hold_enabled: e.target.checked })}
              />
              <span>Spoiler-Safe Active Discussion Notice</span>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <label className="space-y-1">
              <span className="font-semibold">Schedule Horizon (days ≥ 30)</span>
              <input
                type="number"
                min={7}
                max={365}
                value={cfgForm.horizon_days}
                onChange={(e) => setCfgForm({ ...cfgForm, horizon_days: Number(e.target.value) })}
                className="w-full rounded-xl border border-input bg-background px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Pure Maths Target %</span>
              <input
                type="number"
                min={10}
                max={90}
                value={cfgForm.pure_target_pct}
                onChange={(e) =>
                  setCfgForm({
                    ...cfgForm,
                    pure_target_pct: Number(e.target.value),
                    applied_target_pct: 100 - Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-input bg-background px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Solution Release Policy</span>
              <select
                value={cfgForm.solution_release_policy}
                onChange={(e) => setCfgForm({ ...cfgForm, solution_release_policy: e.target.value })}
                className="w-full rounded-xl border border-input bg-background px-3 py-2"
              >
                <option value="after_close">Auto-release after midnight close</option>
                <option value="after_attempt">Release immediately after attempt</option>
                <option value="manual">Manual teacher release only</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Syllabus Version</span>
              <input
                value={cfgForm.syllabus_version}
                onChange={(e) => setCfgForm({ ...cfgForm, syllabus_version: e.target.value })}
                className="w-full rounded-xl border border-input bg-background px-3 py-2"
              />
            </label>
          </div>

          <div className="space-y-2 rounded-2xl border border-border bg-secondary/25 p-3.5">
            <p className="font-bold">Weekly Difficulty Schedule (Asia/Colombo)</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-7">
              {WEEKDAYS.map((day) => (
                <label key={day} className="space-y-1">
                  <span className="capitalize font-semibold text-muted-foreground">{day.slice(0, 3)}</span>
                  <select
                    value={cfgForm.weekly_difficulty[day] || "medium"}
                    onChange={(e) =>
                      setCfgForm({
                        ...cfgForm,
                        weekly_difficulty: { ...cfgForm.weekly_difficulty, [day]: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-[11px]"
                  >
                    <option value="foundation">Foundation</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                    <option value="very_hard">Very Hard</option>
                    <option value="supreme">Supreme</option>
                  </select>
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-muted-foreground">AI Adapter: Disabled ($0.00 spending cap enforced server-side).</p>
            <button type="submit" disabled={busy} className="btn !mt-0 text-xs">
              Save Challenge Settings
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
