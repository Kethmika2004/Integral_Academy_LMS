import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  FileUp,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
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
                Cloud AI: {dash.config.cloud_enabled ? "Enabled" : "Disabled ($0.00 local)"}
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
