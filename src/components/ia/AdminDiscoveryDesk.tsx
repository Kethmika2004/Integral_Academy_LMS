import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Clock,
  ExternalLink,
  History,
  Link2,
  Pin,
  Play,
  RefreshCw,
  Rss,
  Settings2,
  Sparkles,
  Undo2,
  X,
} from "lucide-react";
import { call } from "@/lib/client";
import { Field, Submit, useWords } from "./Forms";

type DiscoverySource = {
  id: number;
  name: string;
  kind: "rss" | "atom" | "json_api" | "link_curated";
  feed_url: string;
  allowed_host: string;
  attribution: string;
  default_topic: string;
  default_language: "en" | "si" | "both";
  active: boolean;
  policy: "auto_publish" | "teacher_approval" | "disabled";
  source_tier: "news" | "scholarship" | "university_ranking" | "video" | "link_curated";
  subject_category: string;
  refresh_interval_minutes: number;
  terms_note?: string;
  portal_url?: string;
  last_fetched_at: string | null;
  last_successful_fetch_at: string | null;
  last_successful_count: number;
  last_status: string;
  last_error: string;
};

type DiscoveryItem = {
  id: number;
  source_id: number;
  source_name: string;
  source_attribution: string;
  source_item_id: string;
  canonical_url: string;
  title: string;
  summary: string;
  author: string;
  published_at: string | null;
  imported_at: string;
  last_seen_at?: string;
  missing_upstream?: boolean;
  external_rank_label: string;
  external_rank_window: string;
  status: "pending" | "approved" | "dismissed" | "withdrawn" | "removed_upstream";
  teaching_note: string;
  selected_topic: string;
  selected_language: "en" | "si" | "both";
  selected_audience: "public" | "academy" | "batch";
  selected_batch: number | null;
  subject_category?: string;
  content_format?: string;
  scheduled_for?: string | null;
  auto_published?: boolean;
  published_post_id: number | null;
};

type AutomationConfig = {
  automation_enabled: boolean;
  daily_post_target: number;
  news_interval_minutes: number;
  video_interval_minutes?: number;
  scholarship_interval_minutes: number;
  ranking_interval_minutes: number;
  exploration_pct: number;
  category_weights: Record<string, number>;
  media_weights?: Record<string, number>;
  last_scheduler_run_at?: string | null;
};

type DiscoveryDiagnostics = {
  total_imported: number;
  published_articles: number;
  pending_approval: number;
  articles_with_photos: number;
  available_video_embeds: number;
  evergreen_posts: number;
  failed_media_retrievals: number;
  duplicates_skipped: number;
  expired_opportunities: number;
  automation_enabled: boolean;
  working_sources: number;
  failed_sources: number;
};

const MEDIA_WEIGHT_LABELS: { key: string; label: string }[] = [
  { key: "photo_story", label: "Real Photos & Stories" },
  { key: "video", label: "Educational Videos" },
  { key: "science_news", label: "Recent Science News" },
  { key: "problem_poll", label: "Problems & Polls" },
  { key: "math_diagram", label: "Math Diagrams" },
  { key: "university_scholarship", label: "Uni & Scholarships" },
  { key: "financial_math", label: "Financial Maths" },
];

type ImportLogRow = {
  id: number;
  source_name: string;
  trigger_type: string;
  status: string;
  imported_count: number;
  duplicate_count: number;
  auto_published_count: number;
  not_modified: boolean;
  error_message: string;
  duration_ms: number;
  created_at: string;
};

const CATEGORY_LABELS: { key: string; label: string }[] = [
  { key: "pure_maths", label: "Pure Maths" },
  { key: "applied_maths", label: "Applied Maths" },
  { key: "physics", label: "Physics" },
  { key: "chemistry", label: "Chemistry" },
  { key: "ai_cs", label: "AI & CS" },
  { key: "math_research", label: "Math Research & Millennium" },
  { key: "science_engineering", label: "Science, Eng & Nobel" },
  { key: "universities_scholarships", label: "Uni & Scholarships" },
  { key: "financial_maths", label: "Financial Maths" },
  { key: "study_careers", label: "Study & Careers" },
];

export function AdminDiscoveryDesk({
  paperBatches,
  onChanged,
}: {
  paperBatches: { id: number; title: string }[];
  onChanged?: () => void;
}) {
  const w = useWords();
  const [subTab, setSubTab] = useState<"queue" | "sources" | "automation" | "curate" | "logs">("queue");
  const [sources, setSources] = useState<DiscoverySource[]>([]);
  const [items, setItems] = useState<DiscoveryItem[]>([]);
  const [logs, setLogs] = useState<ImportLogRow[]>([]);
  const [evergreenStats, setEvergreenStats] = useState({
    total_library: 106,
    published_unique: 0,
    published_today_colombo: 0,
  });
  const [diagnostics, setDiagnostics] = useState<DiscoveryDiagnostics | null>(null);
  const [config, setConfig] = useState<AutomationConfig>({
    automation_enabled: true,
    daily_post_target: 16,
    news_interval_minutes: 20,
    video_interval_minutes: 45,
    scholarship_interval_minutes: 360,
    ranking_interval_minutes: 1440,
    exploration_pct: 15,
    category_weights: {
      pure_maths: 15,
      applied_maths: 15,
      physics: 15,
      chemistry: 10,
      ai_cs: 15,
      math_research: 10,
      science_engineering: 10,
      universities_scholarships: 5,
      financial_maths: 5,
      study_careers: 0,
    },
    media_weights: {
      photo_story: 30,
      video: 20,
      science_news: 15,
      problem_poll: 15,
      math_diagram: 10,
      university_scholarship: 5,
      financial_math: 5,
    },
  });
  const [filter, setFilter] = useState<"pending" | "approved" | "dismissed" | "withdrawn" | "all">("pending");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [topics, setTopics] = useState<Record<number, string>>({});
  const [titles, setTitles] = useState<Record<number, string>>({});
  const [audiences, setAudiences] = useState<Record<number, "academy" | "batch" | "public">>({});
  const [batches, setBatches] = useState<Record<number, number>>({});
  const [pinOnApprove, setPinOnApprove] = useState<Record<number, boolean>>({});
  const [curateFormat, setCurateFormat] = useState("math_discovery");

  async function load() {
    try {
      const res = await call<{
        sources: DiscoverySource[];
        items: DiscoveryItem[];
        config?: AutomationConfig;
        logs?: ImportLogRow[];
        evergreen_stats?: { total_library: number; published_unique: number; published_today_colombo: number };
        diagnostics?: DiscoveryDiagnostics;
      }>("admin-discovery-data");
      setSources(res.sources || []);
      setItems(res.items || []);
      if (res.config) setConfig((prev) => ({ ...prev, ...res.config }));
      if (res.logs) setLogs(res.logs);
      if (res.evergreen_stats) setEvergreenStats(res.evergreen_stats);
      if (res.diagnostics) setDiagnostics(res.diagnostics);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function runImport(sourceId?: number) {
    setBusy(true);
    setNotice("");
    try {
      const res = await call<{
        results: {
          name: string;
          status: string;
          imported: number;
          duplicates: number;
          auto_published?: number;
          error: string;
        }[];
      }>("discovery-import", sourceId ? { source_id: sourceId } : {});
      const summary = res.results
        .map((r) =>
          r.status === "ok"
            ? `${r.name}: +${r.imported} new (${r.duplicates} dup${r.auto_published ? `, ${r.auto_published} auto` : ""})`
            : r.status === "not_modified"
              ? `${r.name}: 304 unchanged`
              : `${r.name}: error (${r.error})`,
        )
        .join(" · ");
      setNotice(summary || w("No active RSS/Atom discovery sources configured.", "සක්‍රිය මූලාශ්‍ර නොමැත."));
      await load();
      onChanged?.();
    } catch {
      setNotice(w("Import could not complete.", "ආනයනය අසාර්ථක විය."));
    } finally {
      setBusy(false);
    }
  }

  async function seedVerifiedPresets() {
    setBusy(true);
    setNotice("");
    try {
      const res = await call<{ added: number; total_presets: number }>("discovery-seed-presets", {});
      setNotice(
        w(
          `Loaded ${res.added} new verified official sources (${res.total_presets} catalog entries; all default to Teacher Approval).`,
          `තහවුරු කළ නිල මූලාශ්‍ර ${res.added}ක් එක් කළා (සියල්ල ගුරු අනුමැතිය පෙරනිමි ලෙස).`,
        ),
      );
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function runSchedulerNow(fallbackCount = 3) {
    setBusy(true);
    setNotice("");
    try {
      const res = await call<{
        scheduled_published: number;
        evergreen_published: { code: string; title: string }[];
        published_today: number;
        daily_target: number;
      }>("discovery-scheduler-run", { fallback_count: fallbackCount });
      setNotice(
        w(
          `Scheduler cycle complete: ${res.scheduled_published} scheduled, ${res.evergreen_published.length} evergreen published (${res.published_today}/${res.daily_target} Colombo daily target).`,
          `කාලසටහන් චක්‍රය සම්පූර්ණයි: සටහන් ${res.evergreen_published.length + res.scheduled_published}ක් පළ කළා (${res.published_today}/${res.daily_target}).`,
        ),
      );
      await load();
      onChanged?.();
    } finally {
      setBusy(false);
    }
  }

  async function updateSourcePolicy(src: DiscoverySource, nextPolicy: DiscoverySource["policy"]) {
    setBusy(true);
    try {
      await call("discovery-source-save", {
        id: src.id,
        name: src.name,
        kind: src.kind,
        feed_url: src.feed_url,
        attribution: src.attribution,
        default_topic: src.default_topic,
        default_language: src.default_language,
        policy: nextPolicy,
        source_tier: src.source_tier,
        subject_category: src.subject_category,
        refresh_interval_minutes: src.refresh_interval_minutes,
        terms_note: src.terms_note || "",
        portal_url: src.portal_url || "",
        active: nextPolicy !== "disabled",
      });
      setNotice(`${src.name} policy updated to ${nextPolicy.replace("_", " ")}.`);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function saveAutomationConfig(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      await call("discovery-config-save", config);
      setNotice(w("Automation schedule and category distribution saved.", "ස්වයංක්‍රීය සැකසුම් සුරැකුවා."));
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function reviewItem(item: DiscoveryItem, decision: "approve" | "dismiss" | "withdraw") {
    setBusy(true);
    setNotice("");
    try {
      const audience = audiences[item.id] ?? item.selected_audience ?? "academy";
      const paperBatch = batches[item.id] ?? item.selected_batch ?? paperBatches[0]?.id;
      await call("discovery-review", {
        id: item.id,
        decision,
        title: titles[item.id] ?? item.title,
        teaching_note: notes[item.id] ?? item.teaching_note ?? "",
        topic: topics[item.id] ?? item.selected_topic ?? "",
        language: item.selected_language || "both",
        audience,
        pinned: Boolean(pinOnApprove[item.id]),
        ...(audience === "batch" && paperBatch ? { paper_batch: paperBatch } : {}),
      });
      setNotice(
        decision === "approve"
          ? w("Approved and published to student feed with source credit.", "අනුමත කර ශිෂ්‍ය පුවරුවේ පළ කළා.")
          : decision === "withdraw"
            ? w("Withdrawn from student feed.", "ශිෂ්‍ය පුවරුවෙන් ඉවත් කළා.")
            : w("Dismissed from review queue.", "සමාලෝචන පෝලිමෙන් ඉවත් කළා."),
      );
      await load();
      onChanged?.();
    } catch {
      setNotice(w("Review action failed. Check batch selection if targeting a batch.", "ක්‍රියාව අසාර්ථක විය."));
    } finally {
      setBusy(false);
    }
  }

  const visibleItems = filter === "all" ? items : items.filter((i) => i.status === filter);
  const weightSum = Object.values(config.category_weights || {}).reduce((a, b) => a + Number(b || 0), 0);

  return (
    <div className="card space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">{w("Autonomous Educational Discovery", "ස්වයංක්‍රීය අධ්‍යාපනික අන්තර්ගත")}</p>
          <h3 className="!my-0 flex items-center gap-2">
            <Rss className="size-5 text-primary" />
            {w("Sources, Automation Scheduler & Teacher Review Queue", "මූලාශ්‍ර, කාලසටහන සහ ගුරු සමාලෝචන පෝලිම")}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void seedVerifiedPresets()}
            className="secondaryButton text-xs"
          >
            <Sparkles className="size-3.5 text-primary" />
            {w("Load Verified Sources", "නිල මූලාශ්‍ර එක් කරන්න")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runSchedulerNow(3)}
            className="secondaryButton text-xs"
          >
            <Play className="size-3.5 text-emerald-600" />
            {w("Publish Balanced Batch", "සමබර සටහන් පළ කරන්න")}
          </button>
          <button
            type="button"
            disabled={busy || sources.length === 0}
            onClick={() => void runImport()}
            className="primaryButton text-xs"
          >
            <RefreshCw className={`size-3.5 ${busy ? "animate-spin" : ""}`} />
            {w("Refresh All Feeds", "සියලු මූලාශ්‍ර යාවත්කාලීන")}
          </button>
        </div>
      </div>

      {/* Live Diagnostics Strip */}
      <div className="grid gap-2.5 sm:grid-cols-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-border bg-secondary/25 px-3.5 py-2.5 text-xs">
          <span className="text-muted-foreground">{w("Published / Photos", "පළ කළ / ඡායාරූප")}</span>
          <p className="!m-0 mt-0.5 text-base font-bold text-foreground">
            {diagnostics?.published_articles ?? evergreenStats.published_today_colombo} ·{" "}
            <span className="text-primary">{diagnostics?.articles_with_photos ?? 0} img</span>
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-secondary/25 px-3.5 py-2.5 text-xs">
          <span className="text-muted-foreground">{w("Video Embeds", "වීඩියෝ")}</span>
          <p className="!m-0 mt-0.5 text-base font-bold text-emerald-600">
            {diagnostics?.available_video_embeds ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-secondary/25 px-3.5 py-2.5 text-xs">
          <span className="text-muted-foreground">{w("Sources (OK / Err)", "මූලාශ්‍ර")}</span>
          <p className="!m-0 mt-0.5 text-base font-bold text-foreground">
            {sources.length}{" "}
            <span className="text-xs font-semibold text-emerald-600">({diagnostics?.working_sources ?? 0} ok</span>
            {diagnostics && diagnostics.failed_sources > 0 ? (
              <span className="text-xs font-semibold text-destructive"> / {diagnostics.failed_sources} err)</span>
            ) : (
              <span className="text-xs font-semibold text-emerald-600">)</span>
            )}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-secondary/25 px-3.5 py-2.5 text-xs">
          <span className="text-muted-foreground">{w("Pending / Dups", "සමාලෝචන / අනුපිටපත්")}</span>
          <p className="!m-0 mt-0.5 text-base font-bold text-amber-600">
            {diagnostics?.pending_approval ?? items.filter((i) => i.status === "pending").length} ·{" "}
            <span className="text-xs text-muted-foreground">{diagnostics?.duplicates_skipped ?? 0} dup</span>
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-secondary/25 px-3.5 py-2.5 text-xs">
          <span className="text-muted-foreground">{w("Media Fail / Expired", "දෝෂ / කල් ඉකුත්")}</span>
          <p className="!m-0 mt-0.5 text-base font-bold text-foreground">
            {diagnostics?.failed_media_retrievals ?? 0} ·{" "}
            <span className="text-xs text-muted-foreground">{diagnostics?.expired_opportunities ?? 0} exp</span>
          </p>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-3 text-xs">
        {(
          [
            ["queue", w("Review Queue", "සමාලෝචන පෝලිම"), Check],
            ["sources", w("Sources & Policies", "මූලාශ්‍ර සහ ප්‍රතිපත්ති"), Rss],
            ["automation", w("Scheduler & Weights", "කාලසටහන සහ අනුපාත"), Settings2],
            ["curate", w("Link Curation", "සබැඳි සංස්කරණය"), Link2],
            ["logs", w("Import History & Errors", "ආනයන ඉතිහාසය"), History],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold transition ${
              subTab === id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="size-3.5" />
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <p role="status" className="notice text-xs">
          {notice}
        </p>
      )}

      {/* TAB 1: PRIVATE TEACHER REVIEW QUEUE */}
      {subTab === "queue" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-sm">
              {w("Private teacher review queue (invisible to students until approved)", "පෞද්ගලික ගුරු සමාලෝචන පෝලිම")}
            </strong>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {(
                [
                  ["pending", w("Pending", "සමාලෝචනයට")],
                  ["approved", w("Approved", "අනුමත")],
                  ["withdrawn", w("Withdrawn", "ඉවත් කළ")],
                  ["dismissed", w("Dismissed", "ප්‍රතික්ෂේප")],
                  ["all", w("All", "සියල්ල")],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`rounded-full border px-2.5 py-1 font-semibold ${
                    filter === k
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {!visibleItems.length ? (
            <p className="text-xs text-muted-foreground">
              {w("No discovery items in this view.", "මෙම ලැයිස්තුවේ අයිතම නොමැත.")}
            </p>
          ) : (
            <div className="space-y-3">
              {visibleItems.map((item) => {
                const chosenAudience = audiences[item.id] ?? item.selected_audience ?? "academy";
                return (
                  <article key={item.id} className="rounded-2xl border border-border bg-card p-4 text-xs space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="eyebrow">
                          {item.source_name} · {item.status}
                          {item.auto_published ? " · Auto-published" : ""}
                          {item.author ? ` · ${item.author}` : ""}
                        </p>
                        {item.status === "pending" && item.missing_upstream && (
                          <p className="mt-0.5 inline-flex rounded-full border border-warm/40 bg-warm/10 px-2 py-0.5 text-[11px] font-semibold text-warm">
                            {w("Rolled off feed · still available for review", "පෝෂණයෙන් ඉවත් වුවත් සමාලෝචනය කළ හැක")}
                          </p>
                        )}
                        <h4 className="!my-0.5 text-sm font-bold text-foreground">{item.title}</h4>
                        <a
                          href={item.canonical_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 break-all text-primary underline"
                        >
                          <ExternalLink className="size-3 shrink-0" />
                          {item.canonical_url}
                        </a>
                      </div>
                      <div className="text-right text-muted-foreground">
                        <p>
                          {w("Published", "පළ කළේ")}:{" "}
                          {item.published_at ? new Date(item.published_at).toLocaleDateString() : w("Not supplied", "සඳහන් නැත")}
                        </p>
                        <p>
                          {w("Imported", "ආනයනය")}: {new Date(item.imported_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    {item.summary && <p className="text-muted-foreground">{item.summary}</p>}
                    {item.external_rank_label && item.external_rank_window && (
                      <p className="font-semibold text-warm">
                        {item.external_rank_label} ({item.external_rank_window})
                      </p>
                    )}

                    {item.status !== "approved" ? (
                      <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3">
                        <input
                          value={titles[item.id] ?? item.title}
                          onChange={(e) => setTitles((t) => ({ ...t, [item.id]: e.target.value }))}
                          placeholder={w("Editable headline", "සංස්කරණය කළ හැකි ශීර්ෂය")}
                          className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold"
                        />
                        <textarea
                          rows={2}
                          placeholder={w(
                            "Short Sinhala or English teaching note (shown to students above the link)…",
                            "සිංහල හෝ ඉංග්‍රීසි කෙටි ගුරු සටහනක් එක් කරන්න…",
                          )}
                          value={notes[item.id] ?? item.teaching_note ?? ""}
                          onChange={(e) => setNotes((n) => ({ ...n, [item.id]: e.target.value }))}
                        />
                        <div className="grid gap-2 sm:grid-cols-3">
                          <input
                            placeholder={w("Topic (e.g. Calculus)", "මාතෘකාව")}
                            value={topics[item.id] ?? item.selected_topic ?? ""}
                            onChange={(e) => setTopics((t) => ({ ...t, [item.id]: e.target.value }))}
                          />
                          <select
                            value={chosenAudience}
                            onChange={(e) =>
                              setAudiences((a) => ({
                                ...a,
                                [item.id]: e.target.value as "academy" | "batch" | "public",
                              }))
                            }
                          >
                            <option value="academy">{w("All academy members", "සියලුම සිසුන්")}</option>
                            <option value="batch">{w("Specific batch", "නිශ්චිත කණ්ඩායම")}</option>
                            <option value="public">{w("Public shareable", "ප්‍රසිද්ධ")}</option>
                          </select>
                          {chosenAudience === "batch" && (
                            <select
                              value={batches[item.id] ?? item.selected_batch ?? paperBatches[0]?.id ?? ""}
                              onChange={(e) =>
                                setBatches((b) => ({ ...b, [item.id]: Number(e.target.value) }))
                              }
                            >
                              {paperBatches.map((pb) => (
                                <option key={pb.id} value={pb.id}>
                                  {pb.title}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void reviewItem(item, "approve")}
                            className="primaryButton text-xs"
                          >
                            <Check className="size-3.5" />
                            {w("Approve & publish", "අනුමත කර පළ කරන්න")}
                          </button>
                          <label className="!m-0 inline-flex items-center gap-1.5 text-xs font-semibold">
                            <input
                              type="checkbox"
                              checked={Boolean(pinOnApprove[item.id])}
                              onChange={(e) =>
                                setPinOnApprove((p) => ({ ...p, [item.id]: e.target.checked }))
                              }
                            />
                            <Pin className="size-3 text-primary" />
                            {w("Pin", "අමුණන්න")}
                          </label>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void reviewItem(item, "dismiss")}
                            className="secondaryButton text-xs"
                          >
                            <X className="size-3.5" />
                            {w("Dismiss", "ප්‍රතික්ෂේප")}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-success/30 bg-success/10 p-2.5">
                        <span className="font-semibold text-success">
                          {w("Live in student feed", "ශිෂ්‍ය පුවරුවේ පළ කර ඇත")} (Post #{item.published_post_id})
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void reviewItem(item, "withdraw")}
                          className="secondaryButton text-xs text-destructive"
                        >
                          <Undo2 className="size-3.5" />
                          {w("Withdraw from feed", "පුවරුවෙන් ඉවත් කරන්න")}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SOURCES & POLICIES */}
      {subTab === "sources" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-secondary/25 p-4 space-y-3">
            <strong className="text-sm">
              {w("Add approved source (defaults to Teacher Approval)", "අනුමත මූලාශ්‍රයක් එක් කරන්න")}
            </strong>
            <Submit
              label={w("Save approved source", "මූලාශ්‍රය සුරකින්න")}
              run={async (d) => {
                await call("discovery-source-save", {
                  name: String(d.get("name") || ""),
                  kind: String(d.get("kind") || "rss"),
                  feed_url: String(d.get("feed_url") || ""),
                  attribution: String(d.get("attribution") || ""),
                  default_topic: String(d.get("default_topic") || ""),
                  default_language: String(d.get("default_language") || "en"),
                  subject_category: String(d.get("subject_category") || "pure_maths"),
                  source_tier: String(d.get("source_tier") || "news"),
                  refresh_interval_minutes: Number(d.get("refresh_interval_minutes") || 30),
                });
                setNotice(w("Approved source saved with Teacher Approval policy.", "මූලාශ්‍රය සුරැකුවා."));
                await load();
              }}
            >
              <Field name="name" label={w("Source name", "මූලාශ්‍රයේ නම")} placeholder="e.g. Quanta Magazine" />
              <div className="grid gap-2 sm:grid-cols-2">
                <label>
                  {w("Feed type", "ආකෘතිය")}
                  <select name="kind" defaultValue="rss">
                    <option value="rss">RSS 2.0</option>
                    <option value="atom">Atom 1.0</option>
                    <option value="json_api">{w("Official JSON API", "නිල JSON API")}</option>
                    <option value="link_curated">{w("Link Curation Portal", "සබැඳි සංස්කරණ පිටුව")}</option>
                  </select>
                </label>
                <label>
                  {w("Subject category", "විෂය ක්ෂේත්‍රය")}
                  <select name="subject_category" defaultValue="pure_maths">
                    {CATEGORY_LABELS.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <Field
                name="feed_url"
                type="url"
                placeholder="https://api.quantamagazine.org/feed/"
                label={w("Approved HTTPS feed or portal URL", "අවසර ලත් HTTPS සබැඳිය")}
              />
              <Field
                name="attribution"
                placeholder="e.g. Quanta Magazine (Simons Foundation)"
                label={w("Source attribution credit", "මූලාශ්‍ර අයිතිය / ගෞරවය")}
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <Field name="default_topic" required={false} placeholder="e.g. Calculus" label={w("Default topic", "මාතෘකාව")} />
                <label>
                  {w("Refresh tier", "යාවත්කාලීන වේගය")}
                  <select name="source_tier" defaultValue="news">
                    <option value="news">News (15–30 min)</option>
                    <option value="video">Educational Video (60 min)</option>
                    <option value="scholarship">Scholarships (6 hours)</option>
                    <option value="university_ranking">University Rankings (Daily)</option>
                    <option value="link_curated">Teacher Link Curation</option>
                  </select>
                </label>
              </div>
              <label>
                {w("Default language", "පෙරනිමි භාෂාව")}
                <select name="default_language" defaultValue="en">
                  <option value="en">English</option>
                  <option value="si">සිංහල</option>
                  <option value="both">{w("Mixed", "මිශ්‍ර")}</option>
                </select>
              </label>
            </Submit>
          </div>

          <div className="rounded-2xl border border-border bg-secondary/25 p-4 space-y-2.5 max-h-[620px] overflow-y-auto">
            <strong className="text-sm">
              {w("Configured sources", "සැකසූ මූලාශ්‍ර")} ({sources.length})
            </strong>
            {!sources.length && (
              <p className="text-xs text-muted-foreground">
                {w("Click 'Load Verified Sources' above to add verified official feeds.", "ඉහත 'නිල මූලාශ්‍ර එක් කරන්න' ඔබන්න.")}
              </p>
            )}
            {sources.map((s) => (
              <div key={s.id} className="rounded-xl border border-border bg-card p-3 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-foreground">
                    {s.name} <span className="font-mono text-[10.5px] uppercase text-primary">({s.kind})</span>
                  </strong>
                  {s.kind !== "link_curated" && s.policy !== "disabled" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runImport(s.id)}
                      className="font-semibold text-primary underline"
                    >
                      {w("Refresh now", "යාවත්කාලීන")}
                    </button>
                  )}
                </div>
                <p className="!m-0 text-muted-foreground">
                  {s.attribution} · <span className="font-mono">{s.allowed_host}</span>
                </p>
                {s.terms_note && <p className="!m-0 text-[11px] text-muted-foreground/85">{s.terms_note}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <select
                    aria-label={`Policy for ${s.name}`}
                    value={s.policy || "teacher_approval"}
                    disabled={busy}
                    onChange={(e) => void updateSourcePolicy(s, e.target.value as DiscoverySource["policy"])}
                    className="!w-auto !py-1 text-[11px] font-semibold"
                  >
                    <option value="teacher_approval">Teacher Approval Required</option>
                    <option value="auto_publish">Trusted Auto-Publish</option>
                    <option value="disabled">Disabled</option>
                  </select>
                  {s.last_status && (
                    <span
                      className={
                        s.last_status === "error"
                          ? "font-semibold text-destructive"
                          : "text-muted-foreground"
                      }
                    >
                      {s.last_status}
                      {s.last_error ? ` (${s.last_error})` : ""}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: AUTOMATION & CATEGORY WEIGHTS */}
      {subTab === "automation" && (
        <form onSubmit={saveAutomationConfig} className="space-y-4 rounded-2xl border border-border bg-secondary/20 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="!m-0 inline-flex items-center gap-2 text-sm font-bold text-foreground">
              <input
                type="checkbox"
                checked={config.automation_enabled}
                onChange={(e) => setConfig((c) => ({ ...c, automation_enabled: e.target.checked }))}
              />
              {w("Enable Autonomous Educational Publishing (Asia/Colombo)", "ස්වයංක්‍රීය අධ්‍යාපනික පළ කිරීම සක්‍රිය කරන්න")}
            </label>
            {config.last_scheduler_run_at && (
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <Clock className="size-3.5" />
                {w("Last run", "අවසන් ක්‍රියාත්මක වීම")}: {new Date(config.last_scheduler_run_at).toLocaleString()}
              </span>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <label className="!m-0">
              <span className="font-semibold">{w("Daily curated target (8–15)", "දෛනික ඉලක්කය")}</span>
              <input
                type="number"
                min={1}
                max={30}
                value={config.daily_post_target}
                onChange={(e) => setConfig((c) => ({ ...c, daily_post_target: Number(e.target.value) }))}
              />
            </label>
            <label className="!m-0">
              <span className="font-semibold">{w("News check (min)", "පුවත් පරීක්ෂාව (මිනි)")}</span>
              <input
                type="number"
                min={5}
                max={1440}
                value={config.news_interval_minutes}
                onChange={(e) => setConfig((c) => ({ ...c, news_interval_minutes: Number(e.target.value) }))}
              />
            </label>
            <label className="!m-0">
              <span className="font-semibold">{w("Scholarship check (min)", "ශිෂ්‍යත්ව (මිනි)")}</span>
              <input
                type="number"
                min={30}
                max={10080}
                value={config.scholarship_interval_minutes}
                onChange={(e) => setConfig((c) => ({ ...c, scholarship_interval_minutes: Number(e.target.value) }))}
              />
            </label>
            <label className="!m-0">
              <span className="font-semibold">{w("Exploration % (For You)", "ගවේෂණ ප්‍රතිශතය %")}</span>
              <input
                type="number"
                min={0}
                max={40}
                value={config.exploration_pct}
                onChange={(e) => setConfig((c) => ({ ...c, exploration_pct: Number(e.target.value) }))}
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <strong className="text-foreground">
                {w("Target Subject Distribution (%)", "විෂය ව්‍යාප්ති අනුපාත (%)")}
              </strong>
              <span className={weightSum === 100 ? "font-bold text-emerald-600" : "font-bold text-amber-600"}>
                Total: {weightSum}%
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              {CATEGORY_LABELS.map((cat) => (
                <label key={cat.key} className="!m-0 rounded-xl border border-border bg-card p-2.5">
                  <span className="block font-semibold text-foreground">{cat.label}</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={config.category_weights?.[cat.key] ?? 0}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        category_weights: { ...c.category_weights, [cat.key]: Number(e.target.value) },
                      }))
                    }
                    className="mt-1"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <strong className="text-foreground">
                {w("Target Media-Format Distribution (%)", "මාධ්‍ය ආකෘති ව්‍යාප්තිය (%)")}
              </strong>
              <span className="font-bold text-primary">
                Total:{" "}
                {Object.values(config.media_weights || {}).reduce((a, b) => a + Number(b || 0), 0)}%
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              {MEDIA_WEIGHT_LABELS.map((mf) => (
                <label key={mf.key} className="!m-0 rounded-xl border border-border bg-card p-2.5">
                  <span className="block font-semibold text-foreground">{mf.label}</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={config.media_weights?.[mf.key] ?? 0}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        media_weights: { ...(c.media_weights || {}), [mf.key]: Number(e.target.value) },
                      }))
                    }
                    className="mt-1"
                  />
                </label>
              ))}
            </div>
          </div>

          <button type="submit" disabled={busy} className="primaryButton text-xs">
            {w("Save automation settings", "සැකසුම් සුරකින්න")}
          </button>
        </form>
      )}

      {/* TAB 4: TEACHER LINK-BASED CURATION */}
      {subTab === "curate" && (
        <div className="rounded-2xl border border-border bg-secondary/20 p-4 space-y-3">
          <p className="!m-0 text-xs text-muted-foreground">
            {w(
              "Curate verified links from portals without RSS feeds (Cambridge NRICH, CERN, CBSL, UGC Sri Lanka, Official Scholarships, QS/THE University Rankings).",
              "RSS නොමැති නිල වෙබ් අඩවි වලින් සත්‍යාපිත සබැඳි ගුරු සටහනක් සමඟ පළ කරන්න.",
            )}
          </p>
          <Submit
            label={w("Publish Curated Educational Post", "අධ්‍යාපනික සටහන පළ කරන්න")}
            run={async (d) => {
              await call("discovery-curate-link", {
                url: String(d.get("url") || ""),
                title: String(d.get("title") || ""),
                body: String(d.get("body") || ""),
                publisher: String(d.get("publisher") || ""),
                author: String(d.get("author") || ""),
                topic: String(d.get("topic") || ""),
                subject_category: String(d.get("subject_category") || "pure_maths"),
                content_format: curateFormat,
                expires_at: String(d.get("expires_at") || "") || null,
                eligibility: String(d.get("eligibility") || ""),
                ranking_publisher: String(d.get("ranking_publisher") || ""),
                ranking_year: String(d.get("ranking_year") || ""),
                audience: "academy",
              });
              setNotice(w("Curated link published with attribution.", "සබැඳිය පළ කළා."));
              await load();
              onChanged?.();
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                {w("Content format", "අන්තර්ගත ආකෘතිය")}
                <select value={curateFormat} onChange={(e) => setCurateFormat(e.target.value)}>
                  <option value="math_discovery">Mathematical Discovery / NRICH</option>
                  <option value="scholarship">Scholarship Opportunity (requires deadline)</option>
                  <option value="university_spotlight">University Ranking / Spotlight</option>
                  <option value="financial_math">Financial Math / CBSL Data</option>
                  <option value="physics_demo">Physics / CERN Discovery</option>
                  <option value="chemistry_discovery">Chemistry / RSC Discovery</option>
                </select>
              </label>
              <label>
                {w("Subject category", "විෂය ක්ෂේත්‍රය")}
                <select name="subject_category" defaultValue="pure_maths">
                  {CATEGORY_LABELS.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Field name="url" type="url" label={w("Official source URL", "නිල වෙබ් සබැඳිය")} placeholder="https://nrich.maths.org/..." />
            <Field name="title" label={w("Post headline", "ශීර්ෂය")} />
            <div className="grid gap-3 sm:grid-cols-3">
              <Field name="publisher" label={w("Publisher", "ප්‍රකාශකයා")} placeholder="e.g. Cambridge NRICH" />
              <Field name="author" required={false} label={w("Author (optional)", "කර්තෘ")} />
              <Field name="topic" required={false} label={w("Topic", "මාතෘකාව")} />
            </div>
            {curateFormat === "scholarship" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field name="expires_at" type="datetime-local" label={w("Verified closing deadline (auto-expires)", "අවසන් දිනය")} />
                <Field name="eligibility" label={w("Eligibility summary", "සුදුසුකම්")} placeholder="e.g. Sri Lankan A/L Physical Science" />
              </div>
            )}
            {curateFormat === "university_spotlight" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field name="ranking_publisher" required={false} label={w("Ranking publisher (if ranking)", "ශ්‍රේණිගත ප්‍රකාශකයා")} placeholder="e.g. QS World University Rankings" />
                <Field name="ranking_year" required={false} label={w("Edition year", "වර්ෂය")} placeholder="2026" />
              </div>
            )}
            <label>
              {w("Original educational commentary / permitted excerpt", "අධ්‍යාපනික විවරණය")}
              <textarea name="body" required rows={3} />
            </label>
          </Submit>
        </div>
      )}

      {/* TAB 5: IMPORT HISTORY & FAILURE DIAGNOSTICS */}
      {subTab === "logs" && (
        <div className="space-y-2 text-xs">
          {!logs.length ? (
            <p className="text-muted-foreground">{w("No import logs recorded yet.", "ආනයන ඉතිහාසයක් නොමැත.")}</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border">
              <table className="w-full text-left">
                <thead className="bg-secondary/40 text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Source</th>
                    <th className="px-3 py-2">Trigger</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Imported / Dup / Auto</th>
                    <th className="px-3 py-2">Duration</th>
                    <th className="px-3 py-2">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-3 py-2 font-semibold">{l.source_name}</td>
                      <td className="px-3 py-2">{l.trigger_type}</td>
                      <td className="px-3 py-2">
                        {l.status === "error" ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-destructive">
                            <AlertCircle className="size-3.5" />
                            {l.error_message || "error"}
                          </span>
                        ) : (
                          <span className="font-semibold text-emerald-600">{l.status}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono">
                        +{l.imported_count} / {l.duplicate_count} / {l.auto_published_count}
                      </td>
                      <td className="px-3 py-2 font-mono">{l.duration_ms}ms</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {new Date(l.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
