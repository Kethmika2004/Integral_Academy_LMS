import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  FileUp,
  Languages,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Upload,
} from "lucide-react";
import {
  call,
  type AdminAiDashboard,
  type AdminTutorData,
  type AdminTutorSource,
  type Month,
} from "@/lib/client";
import { Submit, Wait, useData, useWords } from "./Forms";
import { RichTex } from "./Tex";

type TabId =
  | "overview"
  | "providers"
  | "language_quality"
  | "models"
  | "knowledge"
  | "materials"
  | "verification"
  | "analytics"
  | "feedback"
  | "reports"
  | "safety"
  | "config";

const TABS: { id: TabId; en: string; si: string }[] = [
  { id: "overview", en: "Overview", si: "සාරාංශය" },
  { id: "providers", en: "AI Providers & Usage", si: "AI සැපයුම්කරුවන් සහ භාවිතය" },
  { id: "language_quality", en: "Language & Teaching Quality", si: "භාෂා සහ ඉගැන්වීමේ ගුණාත්මකභාවය" },
  { id: "models", en: "AI Models", si: "AI ආකෘති" },
  { id: "knowledge", en: "Knowledge Base", si: "දැනුම ගබඩාව" },
  { id: "materials", en: "Teaching Materials", si: "පාඩම් මූලාශ්‍ර" },
  { id: "verification", en: "Math Verification", si: "ගණිත සත්‍යාපනය" },
  { id: "analytics", en: "Usage Analytics", si: "භාවිත විශ්ලේෂණ" },
  { id: "feedback", en: "Student Feedback", si: "ශිෂ්‍ය ප්‍රතිචාර" },
  { id: "reports", en: "Error Reports", si: "දෝෂ වාර්තා" },
  { id: "safety", en: "Safety & Permissions", si: "ආරක්ෂාව" },
  { id: "config", en: "Configuration", si: "සැකසුම්" },
];

function formatColombo(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function defaultColomboInput() {
  const colombo = new Date(Date.now() + 330 * 60 * 1000);
  return colombo.toISOString().slice(0, 16);
}

function SourceRow({ src, onDone }: { src: AdminTutorSource; onDone: (msg: string) => void }) {
  const w = useWords();
  const [correcting, setCorrecting] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [editContent, setEditContent] = useState(src.content);

  return (
    <div className="space-y-2.5 rounded-2xl border border-border bg-secondary/35 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="text-sm text-foreground">{src.title}</strong>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-full border border-border px-2 py-0.5 font-semibold">{src.status}</span>
          <span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary">
            {src.subject_area} · {src.topic}
          </span>
          {src.ocr_uncertain && (
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
              {w("OCR review needed", "OCR පරීක්ෂාව අවශ්‍යයි")}
            </span>
          )}
          {src.is_marking_scheme && (
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
              {w("Marking scheme", "ලකුණු දීමේ පටිපාටිය")}
            </span>
          )}
        </div>
      </div>

      <small className="block text-muted-foreground">
        {w("Scope", "ප්‍රවේශය")}: {src.access_scope}
        {src.batch_title ? ` (${src.batch_title})` : ""}
        {src.month_name ? ` (${src.month_name})` : ""} · {src.syllabus_version} · {src.language}
        {src.page_or_section ? ` · ${src.page_or_section}` : ""} · {w("Release", "නිකුත් වීම")}:{" "}
        {formatColombo(src.release_at)}
      </small>

      <div className="rounded-xl border border-border/70 bg-background/70 p-2.5 text-xs">
        <RichTex text={src.content.slice(0, 320)} />
      </div>

      <div className="flex flex-wrap gap-2">
        {src.ocr_uncertain && (
          <Submit
            label={w("Approve OCR equations", "OCR සමීකරණ අනුමත කරන්න")}
            run={async () => {
              await call("tutor-source-action", { id: src.id, op: "approve_ocr", content: editContent });
              onDone(w("OCR equations verified.", "OCR සමීකරණ තහවුරු විය."));
            }}
          />
        )}
        {src.status !== "published" && !src.ocr_uncertain && (
          <Submit
            label={w("Publish & Index", "පළ කර සුචිගත කරන්න")}
            run={async () => {
              await call("tutor-source-action", { id: src.id, op: "publish" });
              onDone(w("Published and indexed into RAG.", "පළ කර RAG සුචිගත කරන ලදී."));
            }}
          />
        )}
        <button
          type="button"
          onClick={() => setCorrecting((c) => !c)}
          className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
        >
          {w("Edit / Correct", "සංස්කරණය")}
        </button>
        {src.status !== "withdrawn" && (
          <button
            type="button"
            onClick={() => setWithdrawing((x) => !x)}
            className="rounded-xl border border-rose-500/40 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-500/10"
          >
            {w("Withdraw", "ඉවත් කරන්න")}
          </button>
        )}
      </div>

      {correcting && (
        <Submit
          label={w("Save Correction & Re-index", "නිවැරදි කිරීම සුරකින්න")}
          run={async (fd) => {
            await call("tutor-source-action", {
              id: src.id,
              op: "correct",
              content: editContent,
              note: String(fd.get("note") || "Teacher correction"),
            });
            setCorrecting(false);
            onDone(w("Source corrected and re-indexed.", "මූලාශ්‍රය නිවැරදි කර නැවත සුචිගත විය."));
          }}
        >
          <textarea
            rows={4}
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            className="w-full rounded-xl border border-border bg-background p-2 text-xs"
          />
          <input
            name="note"
            required
            placeholder={w("Correction reason", "නිවැරදි කිරීමේ හේතුව")}
            className="w-full rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs"
          />
        </Submit>
      )}

      {withdrawing && (
        <Submit
          label={w("Confirm Withdrawal", "ඉවත් කිරීම තහවුරු කරන්න")}
          run={async (fd) => {
            await call("tutor-source-action", {
              id: src.id,
              op: "withdraw",
              note: String(fd.get("note") || "Withdrawn by teacher"),
            });
            setWithdrawing(false);
            onDone(w("Source withdrawn and removed from RAG.", "මූලාශ්‍රය RAG වෙතින් ඉවත් කරන ලදී."));
          }}
        >
          <input
            name="note"
            required
            placeholder={w("Reason for withdrawal", "ඉවත් කිරීමේ හේතුව")}
            className="w-full rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs"
          />
        </Submit>
      )}
    </div>
  );
}

export function AdminTutorDesk({
  months,
  papers: _papers,
}: {
  months: Month[];
  papers?: { id: number; title: string; batch_title: string }[];
}) {
  const w = useWords();
  const [tab, setTab] = useState<TabId>("overview");
  const { data: legacy, error: legacyErr, refresh: refreshLegacy } = useData<AdminTutorData>("admin-tutor-data");
  const { data: dash, error: dashErr, refresh: refreshDash } = useData<AdminAiDashboard>("admin-ai-dashboard");
  const [notice, setNotice] = useState("");
  const [pdfBase64, setPdfBase64] = useState("");
  const [pdfName, setPdfName] = useState("");
  const [lqSubTab, setLqSubTab] = useState<"glossary" | "reviews" | "examples" | "singlish" | "prefs">("glossary");
  const [glossarySearch, setGlossarySearch] = useState("");
  const [glossaryChapter, setGlossaryChapter] = useState("all");
  const [glossaryImportJson, setGlossaryImportJson] = useState("");
  const [reviewDraft, setReviewDraft] = useState<{
    turnId: number | null;
    prompt: string;
    generated: string;
    corrected: string;
    language: string;
  } | null>(null);
  const [connTesting, setConnTesting] = useState(false);
  const [connResult, setConnResult] = useState<{
    groq: { configured: boolean; reachable: boolean; http_status: number; latency_ms: number; active_models: number; selected_model: string; error: string };
    ollama: { reachable: boolean; models_count: number };
    sympy: { ok: boolean; version: string };
  } | null>(null);
  const [sinhalaTesting, setSinhalaTesting] = useState(false);
  const [sinhalaTestResult, setSinhalaTestResult] = useState<{
    provider_mode: string;
    model_used: string;
    latency_ms: number;
    ttft_ms: number;
    content: string;
    diagnostics?: {
      actual_provider?: string;
      actual_model_id?: string;
      translation_pipeline?: string;
      fallback_reason?: string;
      verification_status?: string;
    } | null;
  } | null>(null);

  const refreshAll = (msg?: string) => {
    if (msg) setNotice(msg);
    refreshLegacy();
    refreshDash();
  };

  if (!legacy || !dash) {
    return (
      <section className="card mt-6">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2>{w("Integral AI Control Centre", "Integral AI පාලන මධ්‍යස්ථානය")}</h2>
        </div>
        <Wait error={dashErr || legacyErr} retry={() => refreshAll()} />
      </section>
    );
  }

  return (
    <section id="integral-ai-admin" className="card mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-blue-900 font-serif text-sm font-bold text-white shadow-sm">
            ∫A
          </div>
          <div>
            <h2 className="m-0 text-lg font-bold">{w("Integral AI Control Centre", "Integral AI පාලන මධ්‍යස්ථානය")}</h2>
            <p className="m-0 text-xs text-muted-foreground">
              {w(
                "Local Ollama inference, RTX VRAM monitor, SymPy math verifier, RAG knowledge base, and academic safety controls.",
                "දේශීය Ollama AI, GPU මතක පාලනය, SymPy සත්‍යාපනය, RAG දැනුම ගබඩාව සහ ආරක්ෂක සැකසුම්.",
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => refreshAll(w("Telemetry refreshed.", "දත්ත යාවත්කාලීන විය."))}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {w("Refresh", "යාවත්කාලීන කරන්න")}
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {/* 10-Tab Strip */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              tab === t.id
                ? "bg-primary text-primary-foreground shadow-xs"
                : "border border-border/80 bg-background/80 text-muted-foreground hover:border-primary/50 hover:text-foreground"
            }`}
          >
            {w(t.en, t.si)}
            {t.id === "reports" && legacy.errorReports.filter((r) => r.status === "open").length > 0 && (
              <span className="ml-1.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">
                {legacy.errorReports.filter((r) => r.status === "open").length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-border bg-background/80 p-3.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Ollama Local Runtime</span>
                <Cpu className="h-4 w-4 text-primary" />
              </div>
              <div className="mt-1.5 text-lg font-bold">
                {dash.ollama.reachable ? (
                  <span className="text-emerald-600 dark:text-emerald-400">Online · {dash.ollama.models.length} models</span>
                ) : (
                  <span className="text-amber-600">Offline ({dash.ollama.error || "stopped"})</span>
                )}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">{dash.ollama.host}</div>
            </div>

            <div className="rounded-2xl border border-border bg-background/80 p-3.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>GPU / VRAM</span>
                <Activity className="h-4 w-4 text-amber-500" />
              </div>
              <div className="mt-1.5 text-lg font-bold">
                {dash.gpu.available ? `${dash.gpu.memory_used_mib} / ${dash.gpu.memory_total_mib} MiB` : "CPU Mode"}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {dash.gpu.name} {dash.gpu.available ? `· ${dash.gpu.temperature_c}°C · ${dash.gpu.utilization_pct}%` : ""}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-background/80 p-3.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>SymPy + RAG Index</span>
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-1.5 text-lg font-bold">
                {dash.sympy.ok ? `SymPy ${dash.sympy.sympy_version}` : "Unavailable"}
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                {dash.ragStats.total_chunks} chunks across {dash.ragStats.indexed_sources} sources
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-background/80 p-3.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Spending Cap & Cost</span>
                <BarChart3 className="h-4 w-4 text-sky-500" />
              </div>
              <div className="mt-1.5 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                ${dash.metrics.total_cost_usd.toFixed(2)} / ${dash.config.spending_cap_usd.toFixed(2)}
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                Paid Cloud AI: Disabled ($0.00 Cap) · Free External AI:{" "}
                {dash.providerDashboard?.free_external_enabled
                  ? `Enabled (${dash.providerDashboard.provider_mode})`
                  : "Disabled (local_only)"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Total Requests", val: dash.metrics.total_requests },
              { label: "Last 24h", val: dash.metrics.requests_24h },
              { label: "Avg TTFT", val: `${dash.metrics.avg_ttft_ms} ms` },
              { label: "Avg Speed", val: `${dash.metrics.avg_tok_per_sec} tok/s` },
              { label: "SymPy Verified", val: dash.metrics.verified_count },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-border/70 bg-secondary/30 p-3">
                <div className="text-[11px] text-muted-foreground">{k.label}</div>
                <div className="mt-0.5 text-base font-bold text-foreground">{k.val}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 1A: AI PROVIDERS & ZERO-COST USAGE CONTROL CENTRE (SPRINT 03.4B.1) */}
      {tab === "providers" && dash.providerDashboard && (() => {
        const pd = dash.providerDashboard;
        return (
          <div data-testid="admin-ai-providers-panel" className="space-y-4">
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <strong className="text-sm text-foreground">
                    {w("Zero-Cost ($0.00) Hybrid Provider Control Centre", "ශූන්‍ය වියදම් ($0.00) AI සැපයුම්කරු පාලන මධ්‍යස්ථානය")}
                  </strong>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-300">
                    Monetary Expenditure: ${pd.monetary_expenditure_usd.toFixed(2)} / ${pd.spending_cap_usd.toFixed(2)}
                  </span>
                  <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-primary">
                    Paid Fallback: Hard-Disabled
                  </span>
                  <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-sky-700 dark:text-sky-300">
                    Mode: {pd.provider_mode}
                  </span>
                </div>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {w(
                  "Free-tier provider quotas are tracked separately from monetary expenditure ($0.00). Private teaching documents, restricted batch materials, student handwriting, active exams, and student PII always stay strictly local. API keys are server-side environment variables only and are never displayed here.",
                  "නොමිලේ සැපයුම්කරු සීමාවන් මුදල් වියදමෙන් ($0.00) වෙන්ව නිරීක්ෂණය කෙරේ. පුද්ගලික පාඩම් ලේඛන, අත්අකුරු පින්තූර, සක්‍රීය විභාග සහ ශිෂ්‍ය පෞද්ගලික තොරතුරු සැමවිටම දේශීයව පමණක් සැකසේ.",
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-border bg-background/80 p-3.5" data-testid="admin-effective-config-card">
                <div className="text-[11px] text-muted-foreground">Effective Mode & Source</div>
                <div className="mt-1 text-base font-bold text-foreground">{pd.effective_config?.provider_mode || pd.provider_mode}</div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  Source: <strong className="text-foreground">{pd.effective_config?.config_source || "database"}</strong>
                  {pd.effective_config?.db_provider_mode ? ` (DB: ${pd.effective_config.db_provider_mode})` : ""}
                  {pd.effective_config?.env_provider_mode ? ` · Env: ${pd.effective_config.env_provider_mode}` : ""}
                </div>
                <div className="mt-0.5 text-[10px] text-muted-foreground">
                  Paid Cloud: Disabled ($0.00) · Free External: {pd.free_external_enabled ? "Enabled" : "Disabled"}
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-background/80 p-3.5">
                <div className="text-[11px] text-muted-foreground">Daily Free Quota Usage ({pd.day})</div>
                <div className="mt-1 text-base font-bold text-foreground">
                  {pd.total_daily_requests} total ({pd.total_external_daily_requests} external)
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  Ollama: {dash.ollama.reachable ? `${dash.ollama.models.length} models` : "Offline"} · Student Cap: {pd.student_free_daily_limit}/day
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-background/80 p-3.5">
                <div className="text-[11px] text-muted-foreground">Current Expenditure</div>
                <div className="mt-1 text-base font-bold text-emerald-600 dark:text-emerald-400">
                  ${pd.monetary_expenditure_usd.toFixed(2)}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">Strict $0.00 paid cap active</div>
              </div>
              <div className="rounded-2xl border border-border bg-background/80 p-3.5">
                <div className="text-[11px] text-muted-foreground">Emergency External Switch</div>
                <div className={`mt-1 text-base font-bold ${pd.emergency_external_disabled ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                  {pd.emergency_external_disabled ? "DISABLED (Local Only)" : "Armed / Ready"}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  Global Daily Cap: {pd.global_free_daily_cap} req/day
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-background/80 p-4">
              <h3 className="mb-3 text-sm font-bold">{w("Zero-Cost Providers, Quotas & Privacy Status", "ශූන්‍ය වියදම් සැපයුම්කරුවන්, සීමාවන් සහ රහස්‍යතා තත්ත්වය")}</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {pd.providers.map((p) => (
                  <div key={p.id} className="space-y-1.5 rounded-xl border border-border/80 bg-secondary/30 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <strong className="text-xs text-foreground">{p.label}</strong>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          p.connection_status === "ready" || p.connection_status === "local_ready"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : p.connection_status === "rate_limited_backoff" || p.connection_status === "daily_quota_exhausted"
                              ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {p.connection_status}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-primary">{p.active_model}</div>
                    <div className="flex flex-wrap gap-1 text-[10px]">
                      <span className={`rounded-md border px-1.5 py-0.5 font-medium ${p.provider_available ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "border-border text-muted-foreground"}`}>
                        Available: {p.provider_available ? "Yes" : "No"}
                      </span>
                      <span className={`rounded-md border px-1.5 py-0.5 font-medium ${p.provider_enabled ? "border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300" : "border-border text-muted-foreground"}`}>
                        Enabled: {p.provider_enabled ? "Yes" : "No"}
                      </span>
                      <span className={`rounded-md border px-1.5 py-0.5 font-medium ${p.provider_selected ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}>
                        Selected: {p.provider_selected ? "Yes" : "No"}
                      </span>
                      <span className={`rounded-md border px-1.5 py-0.5 font-medium ${p.provider_actually_used_today ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "border-border text-muted-foreground"}`}>
                        Used Today: {p.provider_actually_used_today ? `${p.daily_requests} req` : "None"}
                      </span>
                      <span className={`rounded-md border px-1.5 py-0.5 font-medium ${p.quota_status === "daily_quota_exhausted" || p.quota_status === "rate_limited_backoff" ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300" : "border-border text-muted-foreground"}`}>
                        Quota: {p.quota_status || "ok"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[10px]">
                      <span className="rounded-md border border-border px-1.5 py-0.5">
                        Key: {p.requires_api_key ? (p.configured ? `${p.env_var} set (hidden)` : `${p.env_var} not set`) : "Not required"}
                      </span>
                      <span className="rounded-md border border-border px-1.5 py-0.5">
                        Under-18: {p.allow_under_18 ? "Allowed (consented)" : "Blocked (18+ / owner only)"}
                      </span>
                      <span className="rounded-md border border-border px-1.5 py-0.5">
                        Card: {p.requires_payment_method ? "Required" : "None"}
                      </span>
                      <span className="rounded-md border border-border px-1.5 py-0.5">
                        Training: {p.trains_on_data ? "May train (free tier)" : "No training"}
                      </span>
                    </div>
                    {p.privacy_policy_status && (
                      <div className="text-[10px] font-medium text-muted-foreground">
                        Privacy policy: {p.privacy_policy_status}
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] text-muted-foreground">
                      <div>
                        <span className="block text-[10px]">Today Used</span>
                        <strong className="text-foreground">{p.daily_requests} / {p.daily_cap_conservative}</strong>
                      </div>
                      <div>
                        <span className="block text-[10px]">Remaining Free</span>
                        <strong className="text-foreground">{p.remaining_daily_quota}</strong>
                      </div>
                      <div>
                        <span className="block text-[10px]">Avg Latency</span>
                        <strong className="text-foreground">{p.avg_latency_ms} ms</strong>
                      </div>
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      Tokens today: {p.daily_input_tokens} in / {p.daily_output_tokens} out · 429s: {p.daily_rate_limit_hits} · Errors: {p.daily_errors}
                    </div>
                    {p.live_rate_limits && (
                      <div className="rounded-lg border border-sky-500/25 bg-sky-500/8 px-2 py-1 text-[10px] text-sky-800 dark:text-sky-200">
                        Live provider headers: {p.live_rate_limits.remaining_requests ?? "?"}/{p.live_rate_limits.limit_requests ?? "?"} req left ·{" "}
                        {p.live_rate_limits.remaining_tokens ?? "?"}/{p.live_rate_limits.limit_tokens ?? "?"} TPM left
                        {p.live_rate_limits.reset_requests ? ` (resets ${p.live_rate_limits.reset_requests})` : ""}
                      </div>
                    )}
                    <div className="text-[10px] text-muted-foreground">{p.data_retention}</div>
                  </div>
                ))}
              </div>
            </div>

            <form
              className="space-y-3 rounded-2xl border border-border bg-background/80 p-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const allowedCats = ["general_math", "sinhala_explanation", "singlish_explanation", "advanced_reasoning"].filter(
                  (c) => fd.get(`cat_${c}`) === "on",
                );
                await call("admin-ai-provider-config-save", {
                  provider_mode: String(fd.get("provider_mode") || "local_only"),
                  preferred_sinhala_provider: String(fd.get("preferred_sinhala_provider") || "auto"),
                  preferred_english_provider: String(fd.get("preferred_english_provider") || "ollama_local"),
                  student_free_daily_limit: Number(fd.get("student_free_daily_limit") || 20),
                  student_free_minute_limit: Number(fd.get("student_free_minute_limit") || 6),
                  global_free_daily_cap: Number(fd.get("global_free_daily_cap") || 85),
                  max_prompt_chars: Number(fd.get("max_prompt_chars") || 2400),
                  max_tokens: Number(fd.get("max_tokens") || 2048),
                  emergency_external_disabled: fd.get("emergency_external_disabled") === "on",
                  allowed_external_categories: allowedCats,
                });
                refreshAll(w("Zero-cost AI provider & routing policy saved ($0.00 cap active).", "ශූන්‍ය වියදම් AI සැපයුම්කරු සැකසුම් සුරකින ලදී."));
              }}
            >
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                {w("Owner Routing, Quota & Privacy Controls ($0.00 Cap)", "හිමිකරු AI යොමුකිරීම්, සීමා සහ රහස්‍යතා පාලනය")}
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="text-xs font-medium">
                  Provider Mode
                  <select
                    key={`pm-${pd.provider_mode}`}
                    name="provider_mode"
                    data-testid="admin-provider-mode-select"
                    defaultValue={pd.provider_mode}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  >
                    <option value="auto_free_hybrid">Automatic Free Hybrid (Recommended for eligible testing)</option>
                    <option value="local_only">Local AI Only</option>
                    <option value="free_cloud">Groq Free Evaluation (Eligible adults only)</option>
                  </select>
                </label>
                <label className="text-xs font-medium">
                  Preferred Sinhala Provider
                  <select key={`ps-${pd.preferred_sinhala_provider}`} name="preferred_sinhala_provider" defaultValue={pd.preferred_sinhala_provider} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs">
                    <option value="auto">Auto (Best Available Free Multilingual)</option>
                    <option value="groq_free">GroqCloud Free (openai/gpt-oss-120b)</option>
                    <option value="openrouter_free">OpenRouter (:free strict)</option>
                    <option value="cloudflare_free">Cloudflare Workers AI Free</option>
                    <option value="ollama_local">Local Ollama + MADLAD-400 INT8</option>
                  </select>
                </label>
                <label className="text-xs font-medium">
                  Preferred English Provider
                  <select key={`pe-${pd.preferred_english_provider}`} name="preferred_english_provider" defaultValue={pd.preferred_english_provider} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs">
                    <option value="groq_free">GroqCloud Free (openai/gpt-oss-120b)</option>
                    <option value="ollama_local">Local Ollama (Qwen3 4B + SymPy)</option>
                    <option value="auto">Auto (Hybrid)</option>
                    <option value="openrouter_free">OpenRouter (:free strict)</option>
                    <option value="cloudflare_free">Cloudflare Workers AI Free</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <label className="text-xs font-medium">
                  Student Daily Limit
                  <input name="student_free_daily_limit" type="number" min={1} max={200} defaultValue={pd.student_free_daily_limit} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs" />
                </label>
                <label className="text-xs font-medium">
                  Student / Minute
                  <input name="student_free_minute_limit" type="number" min={1} max={30} defaultValue={pd.student_free_minute_limit} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs" />
                </label>
                <label className="text-xs font-medium">
                  Global Daily Cap
                  <input name="global_free_daily_cap" type="number" min={1} max={1000} defaultValue={pd.global_free_daily_cap} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs" />
                </label>
                <label className="text-xs font-medium">
                  Max Prompt Chars
                  <input name="max_prompt_chars" type="number" min={200} max={8000} defaultValue={pd.max_prompt_chars} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs" />
                </label>
                <label className="text-xs font-medium">
                  Max Output Tokens
                  <input name="max_tokens" type="number" min={256} max={4096} defaultValue={pd.max_response_tokens} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs" />
                </label>
              </div>

              <div className="space-y-1.5 rounded-xl border border-border/70 bg-secondary/20 p-3">
                <div className="text-xs font-semibold">Permitted External Free-Tier Categories (Private docs, handwriting & active exams are always local-only):</div>
                <div className="flex flex-wrap gap-3 text-xs">
                  {[
                    { id: "general_math", label: "General Math Q&A" },
                    { id: "sinhala_explanation", label: "Sinhala Explanations" },
                    { id: "singlish_explanation", label: "Singlish Understanding" },
                    { id: "advanced_reasoning", label: "Advanced Reasoning" },
                  ].map((c) => (
                    <label key={c.id} className="flex items-center gap-1.5">
                      <input type="checkbox" name={`cat_${c.id}`} defaultChecked={(pd.allowed_external_categories || []).includes(c.id)} />
                      <span>{c.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/5 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <input key={`em-${pd.emergency_external_disabled}`} type="checkbox" name="emergency_external_disabled" defaultChecked={pd.emergency_external_disabled} />
                <span>Emergency External AI Disable (forces 100% Local Only immediately)</span>
              </label>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  data-testid="admin-provider-save-btn"
                  className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:opacity-95"
                >
                  {w("Save Changes", "වෙනස්කම් සුරකින්න")}
                </button>
                <button
                  type="button"
                  data-testid="admin-provider-test-conn-btn"
                  disabled={connTesting}
                  onClick={async () => {
                    setConnTesting(true);
                    try {
                      const res = await call<NonNullable<typeof connResult>>("admin-ai-provider-test-connection", {});
                      setConnResult(res);
                      refreshAll("Live provider connectivity checked ($0.00).");
                    } catch (err) {
                      setNotice(`Connection test failed: ${err instanceof Error ? err.message : "error"}`);
                    } finally {
                      setConnTesting(false);
                    }
                  }}
                  className="rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                >
                  {connTesting ? "Testing..." : w("Test Connection", "සම්බන්ධතාව පරීක්ෂා කරන්න")}
                </button>
                <button
                  type="button"
                  data-testid="admin-provider-test-sinhala-btn"
                  disabled={sinhalaTesting}
                  onClick={async () => {
                    setSinhalaTesting(true);
                    try {
                      const res = await call<{ turn: NonNullable<typeof sinhalaTestResult> }>("admin-ai-provider-test-sinhala", {});
                      setSinhalaTestResult(res.turn);
                      refreshAll(`Sinhala test completed via ${res.turn.model_used} (${res.turn.latency_ms} ms).`);
                    } catch (err) {
                      setNotice(`Sinhala test failed: ${err instanceof Error ? err.message : "error"}`);
                    } finally {
                      setSinhalaTesting(false);
                    }
                  }}
                  className="rounded-xl border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-500/15 disabled:opacity-50 dark:text-sky-200"
                >
                  {sinhalaTesting ? "Generating Sinhala..." : w("Test Sinhala Response", "සිංහල පිළිතුර පරීක්ෂා කරන්න")}
                </button>
                <button
                  type="button"
                  data-testid="admin-provider-restore-btn"
                  onClick={async () => {
                    await call("admin-ai-provider-config-save", {
                      provider_mode: "auto_free_hybrid",
                      preferred_sinhala_provider: "groq_free",
                      preferred_english_provider: "groq_free",
                      student_free_daily_limit: 20,
                      student_free_minute_limit: 6,
                      global_free_daily_cap: 85,
                      max_prompt_chars: 2400,
                      max_tokens: 3200,
                      emergency_external_disabled: false,
                      allowed_external_categories: ["general_math", "sinhala_explanation", "singlish_explanation", "advanced_reasoning"],
                    });
                    refreshAll("Restored recommended Automatic Free Hybrid defaults ($0.00 cap).");
                  }}
                  className="rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {w("Restore Defaults", "පෙරනිමි ප්‍රතිසාධනය")}
                </button>
              </div>

              {connResult && (
                <div data-testid="admin-provider-conn-result" className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
                  <div className="font-bold text-foreground">Live Connection Check Result ($0.00)</div>
                  <div className="mt-1 flex flex-wrap gap-3 text-[11px]">
                    <span>
                      <strong>GroqCloud Free:</strong>{" "}
                      {connResult.groq.reachable
                        ? `Reachable (${connResult.groq.latency_ms} ms · ${connResult.groq.active_models} active models · ${connResult.groq.selected_model})`
                        : `Unavailable (${connResult.groq.error || "not configured"})`}
                    </span>
                    <span>
                      <strong>Ollama Local:</strong> {connResult.ollama.reachable ? `Online (${connResult.ollama.models_count} models)` : "Offline"}
                    </span>
                    <span>
                      <strong>SymPy Engine:</strong> {connResult.sympy.ok ? `Ready (v${connResult.sympy.version})` : "Offline"}
                    </span>
                  </div>
                </div>
              )}

              {sinhalaTestResult && (
                <div data-testid="admin-provider-sinhala-result" className="space-y-1.5 rounded-xl border border-sky-500/30 bg-sky-500/5 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-foreground">Live Sinhala Diagnostic Test Result</strong>
                    <span className="rounded-full bg-primary/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                      {sinhalaTestResult.model_used} · {(sinhalaTestResult.latency_ms / 1000).toFixed(2)}s · pipeline: {sinhalaTestResult.diagnostics?.translation_pipeline || "direct"}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border/70 bg-background/80 p-2.5 text-xs">
                    <RichTex text={sinhalaTestResult.content} />
                  </div>
                </div>
              )}
            </form>

            <div className="rounded-2xl border border-border bg-background/80 p-4">
              <h3 className="mb-2 text-sm font-bold">{w("Recent Provider Failures & Rate Limits", "මෑත සැපයුම්කරු දෝෂ සහ සීමා වාර්තා")}</h3>
              {pd.recent_failures.length === 0 ? (
                <p className="text-xs text-muted-foreground">{w("No provider failures recorded.", "සැපයුම්කරු දෝෂ වාර්තා නොමැත.")}</p>
              ) : (
                <div className="space-y-1.5">
                  {pd.recent_failures.map((f) => (
                    <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 px-3 py-1.5 text-[11px]">
                      <div>
                        <strong className="text-foreground">{f.provider_id}</strong> · <span className="font-mono text-rose-600 dark:text-rose-400">{f.error_code || f.status}</span>
                        {f.error_message ? <span className="ml-2 text-muted-foreground">{f.error_message}</span> : null}
                      </div>
                      <span className="text-muted-foreground">{formatColombo(f.created_at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* TAB 1B: LANGUAGE & TEACHING QUALITY (SPRINT 03.4B) */}
      {tab === "language_quality" && (
        <div data-testid="admin-language-quality-section" className="space-y-4">
          <div className="rounded-2xl border border-sky-500/30 bg-sky-500/8 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <Languages className="h-4 w-4 text-primary" />
                {w("Language & Teaching Quality Control", "භාෂා සහ ඉගැන්වීමේ ගුණාත්මක පාලනය")}
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <span className="rounded-full bg-primary/15 px-2.5 py-0.5 font-semibold text-primary">
                  {dash.glossary.length} Glossary Terms
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                  {(dash.teachingExamples || []).length} Retrieval Examples
                </span>
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-800 dark:text-amber-300">
                  {(dash.singlishPhrases || []).length} Singlish Phrases
                </span>
              </div>
            </div>
            <p className="mt-1.5 text-muted-foreground">
              {w(
                "Teacher-approved bilingual examples improve future Sinhala and Singlish responses strictly via retrieval and few-shot prompting — they do NOT train or modify model weights and Integral AI never trains on private student chats.",
                "ගුරුවරයා අනුමත කළ ද්විභාෂා උදාහරණ අනාගත පිළිතුරු වැඩිදියුණු කිරීමට භාවිත වන්නේ retrieval සහ few-shot prompting මඟින් පමණි (ආකෘති බර පුහුණු නොකරයි; පෞද්ගලික ශිෂ්‍ය සංවාද පුහුණුවට නොගනී).",
              )}
            </p>
          </div>

          {/* Sub-navigation pills */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "glossary", label: `Sinhala Glossary (${dash.glossary.length})` },
                { id: "reviews", label: `Sinhala Review & Corrections (${(dash.languageReviews || []).length})` },
                { id: "examples", label: `Approved Retrieval Examples (${(dash.teachingExamples || []).length})` },
                { id: "singlish", label: `Singlish Phrases (${(dash.singlishPhrases || []).length})` },
                { id: "prefs", label: "Teaching Language & Notation" },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                data-testid={`lq-subtab-${sub.id}`}
                onClick={() => setLqSubTab(sub.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  lqSubTab === sub.id
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "border border-border bg-background/80 text-muted-foreground hover:text-foreground"
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {/* SUB-TAB 1: 340+ SINHALA MATHEMATICAL GLOSSARY */}
          {lqSubTab === "glossary" && (() => {
            const chapters = Array.from(new Set(dash.glossary.map((g) => g.chapter || g.category || "General"))).sort();
            const q = glossarySearch.trim().toLowerCase();
            const filtered = dash.glossary.filter((g) => {
              const chap = g.chapter || g.category || "General";
              if (glossaryChapter !== "all" && chap !== glossaryChapter) return false;
              if (!q) return true;
              return (
                g.term_en.toLowerCase().includes(q) ||
                g.term_si.includes(glossarySearch.trim()) ||
                (g.singlish_aliases || "").toLowerCase().includes(q) ||
                (g.alt_terms || "").toLowerCase().includes(q)
              );
            });
            return (
              <div className="space-y-4">
                <div className="rounded-2xl border border-border bg-background/80 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-bold">
                      <BookOpen className="h-4 w-4 text-primary" />
                      {w("Add / Edit / Approve Terminology Entry", "පාරිභාෂික පද එක් / සංස්කරණය / අනුමත කරන්න")}
                    </h3>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await call<{ count: number; entries: unknown[] }>("admin-ai-glossary-bulk", { op: "export" });
                        const blob = new Blob([JSON.stringify(res.entries, null, 2)], { type: "application/json;charset=utf-8" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = "integral-academy-sinhala-math-glossary.json";
                        a.click();
                        URL.revokeObjectURL(url);
                        setNotice(`Exported ${res.count} glossary entries as JSON.`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export JSON ({dash.glossary.length})
                    </button>
                  </div>

                  <Submit
                    label={w("Save Glossary Term", "පාරිභාෂික පදය සුරකින්න")}
                    run={async (fd) => {
                      await call("admin-ai-glossary-save", Object.fromEntries(fd));
                      refreshAll("Bilingual glossary entry saved.");
                    }}
                  >
                    <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-4">
                      <input name="term_en" required placeholder="English term (e.g. Impulse)" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                      <input name="term_si" required placeholder="Standard Sinhala (e.g. ආවේගය)" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                      <input name="alt_terms" placeholder="Alternative terms (optional)" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                      <input name="singlish_aliases" placeholder="Singlish aliases (awegaya,impulse)" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                      <select name="subject" className="rounded-xl border border-border bg-background px-2.5 py-1.5">
                        <option value="pure">Pure Mathematics</option>
                        <option value="applied">Applied Mathematics</option>
                      </select>
                      <input name="chapter" defaultValue="Mechanics" placeholder="Chapter (e.g. Circular Motion)" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                      <input name="symbol" placeholder="Symbol / Formula (e.g. I = Ft)" className="rounded-xl border border-border bg-background px-2.5 py-1.5 font-mono" />
                      <select name="review_status" className="rounded-xl border border-border bg-background px-2.5 py-1.5">
                        <option value="approved">Approved</option>
                        <option value="pending_review">Pending review</option>
                      </select>
                      <input name="explanation_si" placeholder="Sinhala definition" className="rounded-xl border border-border bg-background px-2.5 py-1.5 sm:col-span-2" />
                      <input name="usage_example_si" placeholder="Contextual Sinhala usage example" className="rounded-xl border border-border bg-background px-2.5 py-1.5 sm:col-span-2" />
                    </div>
                  </Submit>
                </div>

                {/* Search & Filterable Glossary Table */}
                <div className="rounded-2xl border border-border bg-background/80 p-4">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <input
                      value={glossarySearch}
                      onChange={(e) => setGlossarySearch(e.target.value)}
                      placeholder="Search English, සිංහල, or Singlish..."
                      className="min-w-[220px] flex-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs"
                    />
                    <select
                      value={glossaryChapter}
                      onChange={(e) => setGlossaryChapter(e.target.value)}
                      className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs"
                    >
                      <option value="all">All Chapters ({dash.glossary.length})</option>
                      {chapters.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <span className="text-xs text-muted-foreground">Showing {filtered.length} terms</span>
                  </div>

                  <div className="max-h-96 overflow-y-auto rounded-xl border border-border/70">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-muted/90 text-[11px]">
                        <tr>
                          <th className="p-2">Chapter</th>
                          <th className="p-2">English</th>
                          <th className="p-2">සිංහල (Standard)</th>
                          <th className="p-2">Singlish</th>
                          <th className="p-2">Symbol</th>
                          <th className="p-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.slice(0, 120).map((g) => (
                          <tr key={g.id} className="border-t border-border/50">
                            <td className="p-2 text-[11px] text-muted-foreground">{g.chapter || g.category}</td>
                            <td className="p-2 font-semibold">{g.term_en}</td>
                            <td className="ia-sinhala-prose p-2 font-medium text-foreground">{g.term_si}</td>
                            <td className="p-2 font-mono text-[11px] text-muted-foreground">{g.singlish_aliases}</td>
                            <td className="p-2 font-mono text-[11px]">{g.symbol}</td>
                            <td className="p-2">
                              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                {g.review_status || "approved"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Bulk JSON Import */}
                <details className="rounded-2xl border border-border bg-secondary/20 p-3 text-xs">
                  <summary className="flex cursor-pointer items-center gap-1.5 font-semibold">
                    <Upload className="h-3.5 w-3.5 text-primary" />
                    Bulk Import Glossary JSON
                  </summary>
                  <div className="mt-2 space-y-2">
                    <textarea
                      rows={3}
                      value={glossaryImportJson}
                      onChange={(e) => setGlossaryImportJson(e.target.value)}
                      placeholder='[{"term_en":"Jerk","term_si":"ගැස්ම","chapter":"Dynamics","subject":"applied"}]'
                      className="w-full rounded-xl border border-border bg-background p-2 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const parsed = JSON.parse(glossaryImportJson);
                          const res = await call<{ imported: number }>("admin-ai-glossary-bulk", {
                            op: "import",
                            entries: Array.isArray(parsed) ? parsed : [parsed],
                          });
                          setGlossaryImportJson("");
                          refreshAll(`Imported ${res.imported} glossary entries.`);
                        } catch {
                          setNotice("Invalid JSON array for glossary import.");
                        }
                      }}
                      className="rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                    >
                      Import JSON Entries
                    </button>
                  </div>
                </details>
              </div>
            );
          })()}

          {/* SUB-TAB 2: SINHALA RESPONSE REVIEW & TERMINOLOGY CORRECTION QUEUE */}
          {lqSubTab === "reviews" && (
            <div className="space-y-4">
              {reviewDraft && (
                <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4 text-xs">
                  <div className="mb-2 flex items-center justify-between">
                    <strong className="text-sm">Review & Correct Sinhala Explanation</strong>
                    <button type="button" onClick={() => setReviewDraft(null)} className="text-muted-foreground hover:text-foreground">
                      Cancel
                    </button>
                  </div>
                  <p className="mb-2 text-muted-foreground"><strong>Student prompt:</strong> {reviewDraft.prompt}</p>
                  <Submit
                    label="Save Review & Correction"
                    run={async (fd) => {
                      await call("admin-ai-language-review-save", {
                        turn_id: reviewDraft.turnId,
                        student_prompt: reviewDraft.prompt,
                        generated_response: reviewDraft.generated,
                        corrected_response: String(fd.get("corrected_response") || ""),
                        language: reviewDraft.language,
                        issue_type: String(fd.get("issue_type") || "awkward_sinhala"),
                        reported_term: String(fd.get("reported_term") || ""),
                        preferred_term: String(fd.get("preferred_term") || ""),
                        review_note: String(fd.get("review_note") || ""),
                        topic: String(fd.get("topic") || "Combined Mathematics"),
                        save_as_example: fd.get("save_as_example") === "on",
                        status: "reviewed",
                      });
                      setReviewDraft(null);
                      refreshAll("Sinhala language review saved.");
                    }}
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <select name="issue_type" className="rounded-xl border border-border bg-background px-2.5 py-1.5">
                        <option value="awkward_sinhala">Awkward Sinhala phrasing</option>
                        <option value="wrong_terminology">Incorrect math terminology</option>
                        <option value="unrelated_script">Unrelated script / CJK bleed</option>
                        <option value="repetition">Excessive repetition</option>
                        <option value="singlish_misunderstood">Singlish misunderstood</option>
                        <option value="math_mismatch">Math value mismatch</option>
                      </select>
                      <input name="reported_term" placeholder="Wrong term (e.g. ප්‍රතිපත්තිය)" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                      <input name="preferred_term" placeholder="Preferred term (e.g. ධන දිශාව)" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                    </div>
                    <textarea
                      name="corrected_response"
                      rows={4}
                      defaultValue={reviewDraft.corrected}
                      placeholder="Write the corrected, natural Sri Lankan Sinhala explanation..."
                      className="ia-sinhala-prose w-full rounded-xl border border-border bg-background p-2.5 text-xs"
                    />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input name="topic" defaultValue="Combined Mathematics" placeholder="Topic (e.g. Kinematics)" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                      <input name="review_note" placeholder="Teacher review note" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                    </div>
                    <label className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
                      <input type="checkbox" name="save_as_example" defaultChecked />
                      Save corrected response as a teacher-approved retrieval/few-shot example
                    </label>
                  </Submit>
                </div>
              )}

              <div className="rounded-2xl border border-border bg-background/80 p-4">
                <h3 className="mb-2 text-sm font-bold">Recent Generated Sinhala & Singlish Responses</h3>
                {(dash.recentSinhalaTurns || []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">No Sinhala or Singlish turns generated yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {(dash.recentSinhalaTurns || []).slice(0, 12).map((t) => (
                      <div key={t.id} className="rounded-xl border border-border/70 bg-secondary/25 p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-muted-foreground">
                            Turn #{t.id} · {t.language.toUpperCase()} · {t.model_used || "local"} · {t.latency_ms} ms
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setReviewDraft({
                                turnId: t.id,
                                prompt: t.student_prompt || "",
                                generated: t.content_preview,
                                corrected: t.content_preview,
                                language: t.language,
                              })
                            }
                            className="rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/20"
                          >
                            Review / Correct
                          </button>
                        </div>
                        {t.student_prompt && (
                          <div className="mt-1 font-semibold text-foreground">Q: {t.student_prompt}</div>
                        )}
                        <div className="ia-sinhala-prose mt-1 text-muted-foreground">{t.content_preview}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {(dash.languageReviews || []).length > 0 && (
                <div className="rounded-2xl border border-border bg-background/80 p-4">
                  <h3 className="mb-2 text-sm font-bold">Logged Language Quality Reviews & Terminology Reports</h3>
                  <div className="space-y-2">
                    {(dash.languageReviews || []).map((r) => (
                      <div key={r.id} className="rounded-xl border border-border/70 bg-secondary/20 p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong>#{r.id} · {r.issue_type} ({r.language})</strong>
                          <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold">{r.status}</span>
                        </div>
                        {r.reported_term && (
                          <p className="mt-1">Terminology: <span className="line-through text-rose-600">{r.reported_term}</span> → <strong className="text-emerald-600">{r.preferred_term}</strong></p>
                        )}
                        {r.review_note && <p className="mt-1 text-muted-foreground">{r.review_note}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 3: TEACHER-APPROVED RETRIEVAL / FEW-SHOT EXAMPLES */}
          {lqSubTab === "examples" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-background/80 p-4">
                <h3 className="mb-2 text-sm font-bold">Add Teacher-Approved Bilingual Teaching Example (Retrieval / Few-Shot Only)</h3>
                <Submit
                  label="Save Approved Retrieval Example"
                  run={async (fd) => {
                    await call("admin-ai-teaching-example-save", Object.fromEntries(fd));
                    refreshAll("Teacher retrieval example saved.");
                  }}
                >
                  <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                    <input name="topic" required placeholder="Topic (e.g. Circular Motion)" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                    <select name="language" className="rounded-xl border border-border bg-background px-2.5 py-1.5">
                      <option value="si">Sinhala (සිංහල)</option>
                      <option value="singlish">Singlish</option>
                      <option value="both">Bilingual</option>
                      <option value="en">English</option>
                    </select>
                    <input name="style_tag" defaultValue="conceptual_example" placeholder="Style tag" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                  </div>
                  <input name="prompt_sample" required placeholder="Sample student question (Sinhala / Singlish / English)" className="w-full rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs" />
                  <textarea name="approved_response" required rows={4} placeholder="Natural teacher-approved Sinhala explanation..." className="ia-sinhala-prose w-full rounded-xl border border-border bg-background p-2.5 text-xs" />
                  <input name="notes" placeholder="Notes on pedagogical style" className="w-full rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs" />
                </Submit>
              </div>

              <div className="space-y-2.5">
                {(dash.teachingExamples || []).map((ex) => (
                  <div key={ex.id} className="rounded-2xl border border-border bg-background/80 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{ex.topic} · {ex.language.toUpperCase()} ({ex.style_tag})</strong>
                      <button
                        type="button"
                        onClick={async () => {
                          await call("admin-ai-teaching-example-save", { op: "delete", id: ex.id });
                          refreshAll("Teaching example removed.");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2 py-1 text-[11px] text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                    <p className="ia-sinhala-prose mt-1 font-semibold">Q: {ex.prompt_sample}</p>
                    <div className="ia-sinhala-prose mt-1.5 rounded-xl border border-border/60 bg-secondary/20 p-2.5">
                      <RichTex text={ex.approved_response} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SUB-TAB 4: EDITABLE SRI LANKAN SINGLISH PHRASES */}
          {lqSubTab === "singlish" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-background/80 p-4">
                <h3 className="mb-2 text-sm font-bold">Manage Commonly Used Sri Lankan Singlish Phrases</h3>
                <Submit
                  label="Add / Update Singlish Phrase"
                  run={async (fd) => {
                    await call("admin-ai-singlish-save", Object.fromEntries(fd));
                    refreshAll("Singlish phrase saved.");
                  }}
                >
                  <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-4">
                    <input name="phrase" required placeholder="Singlish phrase (e.g. mata poddak kiyanna)" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                    <input name="normalized_en" required placeholder="English meaning" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                    <select name="intent_hint" className="rounded-xl border border-border bg-background px-2.5 py-1.5">
                      <option value="explain_this">explain_this</option>
                      <option value="explain_again">explain_again</option>
                      <option value="explain_simpler">explain_simpler</option>
                      <option value="previous_step">previous_step</option>
                      <option value="explain_concept">explain_concept</option>
                      <option value="another_method">another_method</option>
                      <option value="final_answer_only">final_answer_only</option>
                      <option value="check_working">check_working</option>
                      <option value="give_hint">give_hint</option>
                      <option value="draw_graph">draw_graph</option>
                      <option value="give_example">give_example</option>
                      <option value="explain_why">explain_why</option>
                      <option value="continue">continue</option>
                      <option value="translate_sinhala">translate_sinhala</option>
                    </select>
                    <input name="example_si" placeholder="Sinhala equivalent" className="rounded-xl border border-border bg-background px-2.5 py-1.5" />
                  </div>
                </Submit>
                <div className="mt-3 max-h-72 overflow-y-auto rounded-xl border border-border/70">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/70 text-[11px]">
                      <tr>
                        <th className="p-2">Singlish Phrase</th>
                        <th className="p-2">Meaning</th>
                        <th className="p-2">Intent</th>
                        <th className="p-2">සිංහල</th>
                        <th className="p-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {(dash.singlishPhrases || []).map((sp) => (
                        <tr key={sp.id} className="border-t border-border/50">
                          <td className="p-2 font-mono font-semibold">{sp.phrase}</td>
                          <td className="p-2">{sp.normalized_en}</td>
                          <td className="p-2 font-mono text-[11px] text-primary">{sp.intent_hint}</td>
                          <td className="ia-sinhala-prose p-2">{sp.example_si}</td>
                          <td className="p-2 text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                await call("admin-ai-singlish-save", { op: "delete", id: sp.id });
                                refreshAll("Singlish phrase deleted.");
                              }}
                              className="text-rose-600 hover:underline"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SUB-TAB 5: TEACHING LANGUAGE, VERBOSITY & NOTATION PREFERENCES */}
          {lqSubTab === "prefs" && (
            <div className="rounded-2xl border border-border bg-background/80 p-4">
              <h3 className="mb-3 text-sm font-bold">Multilingual Model, Teaching Language, Verbosity & Notation</h3>
              <Submit
                label="Save Multilingual Preferences"
                run={async (fd) => {
                  await call("admin-ai-config-save", {
                    ...dash.config,
                    sinhala_model: String(fd.get("sinhala_model") || "gemma3:4b"),
                    multilingual_strategy: String(fd.get("multilingual_strategy") || "auto_best"),
                    default_teaching_lang: String(fd.get("default_teaching_lang") || "auto"),
                    response_verbosity: String(fd.get("response_verbosity") || "balanced"),
                    preferred_notation: String(fd.get("preferred_notation") || "sri_lankan_al"),
                  });
                  refreshAll("Multilingual teaching preferences saved.");
                }}
              >
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                  <label className="font-semibold">
                    Sinhala / Multilingual Local Model
                    <input
                      name="sinhala_model"
                      defaultValue={dash.config.sinhala_model || "gemma3:4b"}
                      className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5 font-mono"
                    />
                  </label>
                  <label className="font-semibold">
                    Multilingual Processing Strategy
                    <select
                      name="multilingual_strategy"
                      defaultValue={dash.config.multilingual_strategy || "auto_best"}
                      className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5"
                    >
                      <option value="auto_best">Auto Best (Approach A Direct Multilingual + SymPy Ground Truth)</option>
                      <option value="direct_multilingual">Approach A — Direct Multilingual Model</option>
                      <option value="two_stage_translate">Approach B — Verified English → Equation-Protected Sinhala</option>
                    </select>
                  </label>
                  <label className="font-semibold">
                    Default Teaching Language
                    <select
                      name="default_teaching_lang"
                      defaultValue={dash.config.default_teaching_lang || "auto"}
                      className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5"
                    >
                      <option value="auto">Auto Detect (Singlish → Natural Sinhala)</option>
                      <option value="si">Sinhala (සිංහල)</option>
                      <option value="en">English</option>
                      <option value="singlish">Singlish</option>
                    </select>
                  </label>
                  <label className="font-semibold">
                    Response Verbosity
                    <select
                      name="response_verbosity"
                      defaultValue={dash.config.response_verbosity || "balanced"}
                      className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5"
                    >
                      <option value="concise">Concise (short & direct)</option>
                      <option value="balanced">Balanced (Sri Lankan A/L teacher default)</option>
                      <option value="detailed">Detailed (full intuition & steps)</option>
                    </select>
                  </label>
                  <label className="font-semibold sm:col-span-2">
                    Preferred Mathematical Notation
                    <select
                      name="preferred_notation"
                      defaultValue={dash.config.preferred_notation || "sri_lankan_al"}
                      className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5"
                    >
                      <option value="sri_lankan_al">Sri Lankan G.C.E. A/L Combined Maths (SI units, radians, NIE terminology)</option>
                      <option value="international_si">International SI Standard</option>
                      <option value="mixed_bilingual">Mixed Bilingual (Sinhala + English terms in parentheses)</option>
                    </select>
                  </label>
                </div>
              </Submit>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AI MODELS */}
      {tab === "models" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-secondary/30 p-4">
            <div className="text-xs">
              <div className="font-bold text-foreground">
                Active Queue: {dash.queue.active} running · {dash.queue.queued} queued (max concurrency {dash.queue.max_concurrency})
              </div>
              <div className="text-muted-foreground">
                Loaded in VRAM: {dash.ollama.running.length ? dash.ollama.running.map((r) => `${r.name} (${r.size_vram_mb} MB)`).join(", ") : "None (idle)"}
              </div>
            </div>
            <Submit
              label={w("Unload Active VRAM Model", "VRAM ආකෘතිය නිදහස් කරන්න")}
              run={async () => {
                await call("admin-ai-unload-model", { model: dash.ollama.running[0]?.name || dash.config.text_model });
                refreshAll("VRAM model unloaded.");
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {dash.ollama.models.map((m) => (
              <div key={m.name} className="rounded-2xl border border-border bg-background/80 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <strong className="text-sm">{m.name}</strong>
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 font-mono font-semibold text-primary">
                    {m.size_gb} GB
                  </span>
                </div>
                <div className="mt-1 text-muted-foreground">
                  {m.family} · {m.parameter_size} · {m.quantization} · digest {m.digest}
                </div>
              </div>
            ))}
            {dash.ollama.models.length === 0 && (
              <p className="text-xs text-muted-foreground">
                No local Ollama models detected yet. Run <code>ollama pull qwen3:4b</code> and <code>ollama pull gemma3:4b</code>.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: KNOWLEDGE BASE (RAG PDF & TEXT INGESTION) */}
      {tab === "knowledge" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/30 p-4">
            <div className="flex items-center gap-2 text-xs">
              <Database className="h-4 w-4 text-primary" />
              <span>
                <strong>{dash.ragStats.total_chunks}</strong> indexed chunks from{" "}
                <strong>{dash.ragStats.indexed_sources}</strong> published academy documents.
              </span>
            </div>
            <Submit
              label={w("Re-index All Published Materials", "සියලු මූලාශ්‍ර නැවත සුචිගත කරන්න")}
              run={async () => {
                const res = await call<{ sources_indexed: number; chunks_indexed: number }>("admin-ai-reindex", {});
                refreshAll(`Re-indexed ${res.chunks_indexed} chunks across ${res.sources_indexed} published sources.`);
              }}
            />
          </div>

          <div className="rounded-2xl border border-border bg-background/80 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
              <FileUp className="h-4 w-4 text-primary" />
              {w("Ingest PDF or Text Document into RAG", "RAG වෙත PDF හෝ සටහන් උඩුගත කරන්න")}
            </h3>
            <Submit
              label={w("Ingest & Index Document", "උඩුගත කර සුචිගත කරන්න")}
              run={async (fd) => {
                const res = await call<{ id: number; chunks_indexed: number }>("admin-ai-document-ingest", {
                  title: String(fd.get("title") || ""),
                  subject_area: String(fd.get("subject_area") || "pure"),
                  topic: String(fd.get("topic") || ""),
                  syllabus_version: String(fd.get("syllabus_version") || "2019-lk-al"),
                  language: String(fd.get("language") || "both"),
                  page_or_section: String(fd.get("page_or_section") || ""),
                  access_scope: String(fd.get("access_scope") || "academy"),
                  course_month: fd.get("course_month") ? Number(fd.get("course_month")) : null,
                  paper_batch: fd.get("paper_batch") ? Number(fd.get("paper_batch")) : null,
                  is_marking_scheme: fd.get("is_marking_scheme") === "on",
                  release_at: String(fd.get("release_at") || ""),
                  content: String(fd.get("content") || ""),
                  pdf_base64: pdfBase64 || undefined,
                  publish: fd.get("publish") === "on",
                });
                setPdfBase64("");
                setPdfName("");
                refreshAll(`Document #${res.id} ingested (${res.chunks_indexed} RAG chunks indexed).`);
              }}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold">
                  Title
                  <input name="title" required className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-1.5" placeholder="e.g. Integration by Parts — Class Tute 04" />
                </label>
                <label className="text-xs font-semibold">
                  Topic / Chapter
                  <input name="topic" required className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-1.5" placeholder="e.g. Integration" />
                </label>
                <label className="text-xs font-semibold">
                  Subject
                  <select name="subject_area" className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-1.5">
                    <option value="pure">Pure Mathematics</option>
                    <option value="applied">Applied Mathematics</option>
                  </select>
                </label>
                <label className="text-xs font-semibold">
                  Access Scope (Strict LMS Entitlement)
                  <select name="access_scope" className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-1.5">
                    <option value="academy">All signed-in academy students</option>
                    <option value="public">Public</option>
                    <option value="course_month">Specific enrolled course month</option>
                    <option value="paper_batch">Specific approved paper batch</option>
                  </select>
                </label>
                <label className="text-xs font-semibold">
                  Course Month (if course_month scope)
                  <select name="course_month" defaultValue="" className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-1.5">
                    <option value="">None</option>
                    {months.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold">
                  Paper Batch (if paper_batch scope)
                  <select name="paper_batch" defaultValue="" className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-1.5">
                    <option value="">None</option>
                    {legacy.paperBatches.map((pb) => (
                      <option key={pb.id} value={pb.id}>{pb.title}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold">
                  Release Date/Time (Asia/Colombo)
                  <input type="datetime-local" name="release_at" defaultValue={defaultColomboInput()} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-1.5" />
                </label>
                <label className="text-xs font-semibold">
                  Upload PDF (optional, auto-extracted via pypdf)
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setPdfName(f.name);
                      const reader = new FileReader();
                      reader.onload = () => setPdfBase64(String(reader.result || ""));
                      reader.readAsDataURL(f);
                    }}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-2 py-1 text-xs"
                  />
                  {pdfName && <span className="text-[11px] text-primary">Selected: {pdfName}</span>}
                </label>
              </div>
              <label className="mt-2 block text-xs font-semibold">
                Text / LaTeX Content (or leave brief summary if uploading PDF)
                <textarea name="content" rows={4} className="mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-mono text-xs" placeholder="Paste teacher notes, worked examples, or syllabus formulas..." />
              </label>
              <div className="mt-2 flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" name="publish" defaultChecked /> Publish & index immediately
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" name="is_marking_scheme" /> Embargoed marking scheme (requires released paper)
                </label>
              </div>
            </Submit>
          </div>
        </div>
      )}

      {/* TAB 4: TEACHING MATERIALS */}
      {tab === "materials" && (
        <div className="space-y-3">
          {legacy.sources.length === 0 ? (
            <p className="text-xs text-muted-foreground">No teaching materials uploaded yet.</p>
          ) : (
            legacy.sources.map((src) => <SourceRow key={src.id} src={src} onDone={(msg) => refreshAll(msg)} />)
          )}
        </div>
      )}

      {/* TAB 5: MATHEMATICAL VERIFICATION & BILINGUAL GLOSSARY */}
      {tab === "verification" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-secondary/30 p-4 text-xs">
            <div className="font-bold text-foreground">
              Python SymPy Symbolic Engine: {dash.sympy.ok ? `Healthy (SymPy ${dash.sympy.sympy_version}, pypdf ${dash.sympy.pypdf_version})` : "Check Python environment"}
            </div>
            <p className="mt-1 text-muted-foreground">
              Verified operations: differentiation (symbolic + finite-difference cross-check), integration (definite quadrature + differentiate-back), equation solving (residual substitution), limits, simplification, and step-by-step student working checks.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-background/80 p-4">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-bold">
              <BookOpen className="h-4 w-4 text-primary" />
              {w("Bilingual Combined Maths Glossary (EN / සිංහල / Singlish)", "ද්විභාෂා ගණිත පාරිභාෂික ශබ්දකෝෂය")} ({dash.glossary.length})
            </h3>
            <Submit
              label={w("Add / Update Glossary Term", "පදය එක් / යාවත්කාලීන කරන්න")}
              run={async (fd) => {
                await call("admin-ai-glossary-save", Object.fromEntries(fd));
                refreshAll("Glossary term saved.");
              }}
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input name="term_en" required placeholder="English term (e.g. Impulse)" className="rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs" />
                <input name="term_si" required placeholder="Sinhala term (e.g. ආවේගය)" className="rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs" />
                <input name="singlish_aliases" placeholder="Singlish aliases (awegaya,impulse)" className="rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs" />
              </div>
            </Submit>
            <div className="mt-3 max-h-64 overflow-y-auto rounded-xl border border-border/70">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/60 text-[11px]">
                  <tr>
                    <th className="p-2">Category</th>
                    <th className="p-2">English</th>
                    <th className="p-2">සිංහල</th>
                    <th className="p-2">Singlish</th>
                    <th className="p-2">Symbol</th>
                  </tr>
                </thead>
                <tbody>
                  {dash.glossary.map((g) => (
                    <tr key={g.id} className="border-t border-border/50">
                      <td className="p-2 text-muted-foreground">{g.category}</td>
                      <td className="p-2 font-semibold">{g.term_en}</td>
                      <td className="p-2">{g.term_si}</td>
                      <td className="p-2 font-mono text-[11px] text-muted-foreground">{g.singlish_aliases}</td>
                      <td className="p-2 font-mono text-[11px]">{g.symbol}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: USAGE ANALYTICS */}
      {tab === "analytics" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-background/80 p-4 text-xs">
              <h3 className="mb-2 font-bold">Requests by Teaching Mode</h3>
              {dash.modeBreakdown.length === 0 ? (
                <p className="text-muted-foreground">No requests logged yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {dash.modeBreakdown.map((m) => (
                    <div key={m.teaching_mode} className="flex items-center justify-between rounded-lg bg-muted/50 px-2.5 py-1.5">
                      <span className="font-mono">{m.teaching_mode}</span>
                      <strong>{m.n}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-border bg-background/80 p-4 text-xs">
              <h3 className="mb-2 font-bold">Requests by Language</h3>
              {dash.langBreakdown.length === 0 ? (
                <p className="text-muted-foreground">No requests logged yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {dash.langBreakdown.map((l) => (
                    <div key={l.language} className="flex items-center justify-between rounded-lg bg-muted/50 px-2.5 py-1.5">
                      <span className="font-mono uppercase">{l.language}</span>
                      <strong>{l.n}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="max-h-72 overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/60 text-[11px]">
                <tr>
                  <th className="p-2">Time</th>
                  <th className="p-2">Student</th>
                  <th className="p-2">Model</th>
                  <th className="p-2">Mode / Lang</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">TTFT / Total</th>
                  <th className="p-2">Speed</th>
                  <th className="p-2">Verify</th>
                </tr>
              </thead>
              <tbody>
                {dash.recentLogs.map((l) => (
                  <tr key={l.id} className="border-t border-border/50">
                    <td className="p-2 text-[11px] text-muted-foreground">{formatColombo(l.created_at)}</td>
                    <td className="p-2 font-mono">{l.student_login || "-"}</td>
                    <td className="p-2 font-mono text-[11px]">{l.model || l.provider}</td>
                    <td className="p-2">{l.teaching_mode} · {l.language}</td>
                    <td className="p-2">{l.status}</td>
                    <td className="p-2 font-mono">{l.ttft_ms}ms / {l.latency_ms}ms</td>
                    <td className="p-2 font-mono">{l.tokens_per_sec} t/s</td>
                    <td className="p-2">{l.verification_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: STUDENT FEEDBACK */}
      {tab === "feedback" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
              <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                <ThumbsUp className="h-4 w-4" /> Helpful
              </div>
              <div className="mt-1 text-xl font-bold">{dash.feedbackSummary.thumbs_up}</div>
            </div>
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5">
              <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-300">
                <ThumbsDown className="h-4 w-4" /> Needs Improvement
              </div>
              <div className="mt-1 text-xl font-bold">{dash.feedbackSummary.thumbs_down}</div>
            </div>
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5">
              <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                <CheckCircle2 className="h-4 w-4" /> Saved by Students
              </div>
              <div className="mt-1 text-xl font-bold">{dash.feedbackSummary.saved_total}</div>
            </div>
          </div>

          <div className="space-y-2">
            {dash.recentFeedback.length === 0 ? (
              <p className="text-xs text-muted-foreground">No thumbs-up or thumbs-down feedback submitted yet.</p>
            ) : (
              dash.recentFeedback.map((f) => (
                <div key={f.id} className="rounded-xl border border-border bg-background/80 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <strong>{f.student_name} ({f.student_login})</strong>
                    <span className={f.feedback === "up" ? "font-bold text-emerald-600" : "font-bold text-rose-600"}>
                      {f.feedback === "up" ? "👍 Helpful" : "👎 Needs Improvement"}
                    </span>
                  </div>
                  <p className="mt-1 text-muted-foreground">{f.snippet}...</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 8: INCORRECT ANSWER REPORTS */}
      {tab === "reports" && (
        <div className="space-y-3">
          {legacy.errorReports.length === 0 ? (
            <p className="text-xs text-muted-foreground">No mathematical error reports submitted.</p>
          ) : (
            legacy.errorReports.map((r) => (
              <div key={r.id} className="space-y-2 rounded-2xl border border-border bg-secondary/30 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    Report #{r.id} · {r.student_name} ({r.student_login})
                  </strong>
                  <span className="rounded-full border border-border px-2 py-0.5 font-semibold">{r.status}</span>
                </div>
                <p><strong>Student reason:</strong> {r.reason}</p>
                <p className="text-muted-foreground"><strong>Prompt:</strong> {r.student_prompt}</p>
                <div className="rounded-xl border border-border/70 bg-background/80 p-2">
                  <RichTex text={r.tutor_response.slice(0, 320)} />
                </div>
                {r.status === "open" && (
                  <Submit
                    label={w("Resolve Report", "වාර්තාව විසඳන්න")}
                    run={async (fd) => {
                      await call("tutor-error-review", {
                        id: r.id,
                        status: String(fd.get("status") || "reviewed"),
                        resolution_note: String(fd.get("resolution_note") || ""),
                      });
                      refreshAll(`Report #${r.id} updated.`);
                    }}
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <select name="status" className="rounded-xl border border-border bg-background px-2.5 py-1.5">
                        <option value="corrected">Corrected</option>
                        <option value="reviewed">Reviewed</option>
                        <option value="dismissed">Dismissed</option>
                      </select>
                      <input
                        name="resolution_note"
                        required
                        placeholder="Resolution note"
                        className="rounded-xl border border-border bg-background px-2.5 py-1.5 sm:col-span-2"
                      />
                    </div>
                  </Submit>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 9: SAFETY & PERMISSIONS */}
      {tab === "safety" && (
        <div className="space-y-4 text-xs">
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <div className="font-bold text-emerald-800 dark:text-emerald-300">
              Active Server-Side Academic Integrity Guards (Always Enforced)
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-emerald-900 dark:text-emerald-200">
              <li>Live Question of the Day answer keys and unreleased worked solutions are strictly blocked from student AI prompts, RAG retrieval, and output streams.</li>
              <li>In-progress timed quiz attempts automatically force Hint-Only mode until submission.</li>
              <li>RAG enforces pre-retrieval and pre-citation LMS entitlements (revoked enrollments, unapproved paper batches, and embargoed marking schemes are never indexed or cited to unauthorized students).</li>
              <li>Paid cloud AI providers remain hard-blocked while <code>AI_CLOUD_ENABLED=false</code> and <code>AI_SPENDING_CAP_USD=0</code>.</li>
            </ul>
          </div>

          <Submit
            label={w("Save Batch Hint-Only Policies", "කණ්ඩායම් ඉඟි-පමණි සැකසුම් සුරකින්න")}
            run={async (fd) => {
              const batchHint: Record<number, boolean> = {};
              for (const pb of legacy.paperBatches) {
                batchHint[pb.id] = fd.get(`batch_${pb.id}`) === "on";
              }
              await call("tutor-config-save", {
                provider: dash.config.provider,
                hint_only_global: fd.get("hint_only_global") === "on",
                monthly_cap_usd: dash.config.spending_cap_usd,
                per_student_daily_limit: dash.config.per_student_daily_limit,
                timeout_ms: dash.config.timeout_ms,
                batch_hint_only: batchHint,
              });
              refreshAll("Safety policies saved.");
            }}
          >
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" name="hint_only_global" defaultChecked={dash.config.hint_only_global} />
              Global Hint-Only Mode (withhold final answers for all students across the LMS)
            </label>
            <div className="mt-3 space-y-1.5">
              <div className="font-semibold text-muted-foreground">Per-Paper-Batch Hint-Only Assessment Mode:</div>
              {legacy.paperBatches.map((pb) => (
                <label key={pb.id} className="flex items-center gap-2 rounded-xl border border-border/70 bg-background/80 px-3 py-2">
                  <input type="checkbox" name={`batch_${pb.id}`} defaultChecked={pb.tutor_hint_only} />
                  <span>{pb.title}</span>
                </label>
              ))}
            </div>
          </Submit>
        </div>
      )}

      {/* TAB 10: CONFIGURATION */}
      {tab === "config" && (
        <div className="rounded-2xl border border-border bg-background/80 p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            {w("Integral AI Runtime Configuration", "Integral AI ක්‍රියාකාරී සැකසුම්")}
          </h3>
          <Submit
            label={w("Save AI Configuration", "AI සැකසුම් සුරකින්න")}
            run={async (fd) => {
              await call("admin-ai-config-save", {
                provider: String(fd.get("provider") || "ollama"),
                ai_mode: String(fd.get("ai_mode") || "local"),
                text_model: String(fd.get("text_model") || "qwen3:4b"),
                vision_model: String(fd.get("vision_model") || "gemma3:4b"),
                max_concurrency: Number(fd.get("max_concurrency") || 1),
                num_ctx: Number(fd.get("num_ctx") || 4096),
                max_tokens: Number(fd.get("max_tokens") || 1024),
                per_student_daily_limit: Number(fd.get("per_student_daily_limit") || 60),
                timeout_ms: Number(fd.get("timeout_ms") || 90000),
                hint_only_global: fd.get("hint_only_global") === "on",
                maintenance_mode: fd.get("maintenance_mode") === "on",
                math_verify_enabled: fd.get("math_verify_enabled") === "on",
                rag_enabled: fd.get("rag_enabled") === "on",
                vision_enabled: fd.get("vision_enabled") === "on",
                system_prompt_extra: String(fd.get("system_prompt_extra") || ""),
              });
              refreshAll("Integral AI configuration updated.");
            }}
          >
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <label className="font-semibold">
                Active Provider
                <select name="provider" defaultValue={dash.config.provider} className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5">
                  <option value="ollama">Local Ollama ($0.00)</option>
                  <option value="local-demo">Deterministic Demo Mode</option>
                  <option value="openai" disabled={!dash.env.cloudEnabled}>OpenAI (Disabled by $0 cap)</option>
                  <option value="anthropic" disabled={!dash.env.cloudEnabled}>Anthropic (Disabled by $0 cap)</option>
                  <option value="gemini" disabled={!dash.env.cloudEnabled}>Gemini (Disabled by $0 cap)</option>
                </select>
              </label>
              <label className="font-semibold">
                Text / Math Model
                <input name="text_model" defaultValue={dash.config.text_model} className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5 font-mono" />
              </label>
              <label className="font-semibold">
                Vision / OCR Model
                <input name="vision_model" defaultValue={dash.config.vision_model} className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5 font-mono" />
              </label>
              <label className="font-semibold">
                Max Concurrency (RTX 4050: 1 recommended)
                <input type="number" min={1} max={4} name="max_concurrency" defaultValue={dash.config.max_concurrency} className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5" />
              </label>
              <label className="font-semibold">
                Context Window (num_ctx)
                <input type="number" min={1024} max={16384} step={512} name="num_ctx" defaultValue={dash.config.num_ctx} className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5" />
              </label>
              <label className="font-semibold">
                Max Output Tokens
                <input type="number" min={128} max={4096} step={128} name="max_tokens" defaultValue={dash.config.max_tokens} className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5" />
              </label>
              <label className="font-semibold">
                Daily Requests / Student
                <input type="number" min={5} max={500} name="per_student_daily_limit" defaultValue={dash.config.per_student_daily_limit} className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5" />
              </label>
              <label className="font-semibold">
                Timeout (ms)
                <input type="number" min={5000} max={180000} step={5000} name="timeout_ms" defaultValue={dash.config.timeout_ms} className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5" />
              </label>
              <label className="font-semibold">
                AI Mode
                <select name="ai_mode" defaultValue={dash.config.ai_mode} className="mt-1 w-full rounded-xl border border-border bg-background px-2.5 py-1.5">
                  <option value="local">Local Only ($0.00)</option>
                  <option value="hybrid" disabled={!dash.env.cloudEnabled}>Hybrid (Cloud disabled)</option>
                </select>
              </label>
            </div>

            <div className="mt-3 flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" name="math_verify_enabled" defaultChecked={dash.config.math_verify_enabled} /> SymPy Math Verification
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" name="rag_enabled" defaultChecked={dash.config.rag_enabled} /> RAG Knowledge Grounding
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" name="vision_enabled" defaultChecked={dash.config.vision_enabled} /> Handwritten Photo / PDF OCR
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" name="hint_only_global" defaultChecked={dash.config.hint_only_global} /> Global Hint-Only
              </label>
              <label className="flex items-center gap-1.5 text-rose-600">
                <input type="checkbox" name="maintenance_mode" defaultChecked={dash.config.maintenance_mode} /> Maintenance Mode (pause student AI)
              </label>
            </div>

            <label className="mt-3 block text-xs font-semibold">
              Additional Teacher Guidance (appended to Integral AI system prompt)
              <textarea
                name="system_prompt_extra"
                rows={2}
                defaultValue={dash.config.system_prompt_extra}
                placeholder="e.g. Always remind 2027 A/L students to state domain restrictions before squaring."
                className="mt-1 w-full rounded-xl border border-border bg-background p-2 text-xs"
              />
            </label>
          </Submit>
        </div>
      )}
    </section>
  );
}
