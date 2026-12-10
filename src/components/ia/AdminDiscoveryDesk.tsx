import { useEffect, useState } from "react";
import { Check, ExternalLink, RefreshCw, Rss, Undo2, X } from "lucide-react";
import { call } from "@/lib/client";
import { Field, Submit, useWords } from "./Forms";

type DiscoverySource = {
  id: number;
  name: string;
  kind: "rss" | "atom" | "json_api";
  feed_url: string;
  allowed_host: string;
  attribution: string;
  default_topic: string;
  default_language: "en" | "si" | "both";
  active: boolean;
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
  published_post_id: number | null;
};

export function AdminDiscoveryDesk({
  paperBatches,
  onChanged,
}: {
  paperBatches: { id: number; title: string }[];
  onChanged?: () => void;
}) {
  const w = useWords();
  const [sources, setSources] = useState<DiscoverySource[]>([]);
  const [items, setItems] = useState<DiscoveryItem[]>([]);
  const [filter, setFilter] = useState<"pending" | "approved" | "dismissed" | "withdrawn" | "all">("pending");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [topics, setTopics] = useState<Record<number, string>>({});
  const [audiences, setAudiences] = useState<Record<number, "academy" | "batch" | "public">>({});
  const [batches, setBatches] = useState<Record<number, number>>({});

  async function load() {
    try {
      const res = await call<{ sources: DiscoverySource[]; items: DiscoveryItem[] }>(
        "admin-discovery-data",
      );
      setSources(res.sources);
      setItems(res.items);
    } catch {
      // Handled silently if unavailable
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
          removed: number;
          error: string;
        }[];
      }>("discovery-import", sourceId ? { source_id: sourceId } : {});
      const summary = res.results
        .map((r) =>
          r.status === "ok"
            ? `${r.name}: +${r.imported} new (${r.duplicates} dup)`
            : `${r.name}: error (${r.error})`,
        )
        .join(" · ");
      setNotice(summary || w("No active discovery sources configured.", "සක්‍රිය මූලාශ්‍ර නොමැත."));
      await load();
    } catch {
      setNotice(w("Import could not complete.", "ආනයනය අසාර්ථක විය."));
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
        teaching_note: notes[item.id] ?? item.teaching_note ?? "",
        topic: topics[item.id] ?? item.selected_topic ?? "",
        language: item.selected_language || "both",
        audience,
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

  const visibleItems =
    filter === "all" ? items : items.filter((i) => i.status === filter);

  return (
    <div className="card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow">{w("External mathematics discovery", "බාහිර ගණිත අන්තර්ගත සොයාගැනීම")}</p>
          <h3 className="!my-0 flex items-center gap-2">
            <Rss className="size-5 text-primary" />
            {w("Approved sources & private teacher review queue", "අනුමත මූලාශ්‍ර සහ ගුරු සමාලෝචන පෝලිම")}
          </h3>
        </div>
        <button
          type="button"
          disabled={busy || sources.length === 0}
          onClick={() => runImport()}
          className="secondaryButton text-xs"
        >
          <RefreshCw className="size-3.5" />
          {w("Import all active sources", "සියලු මූලාශ්‍ර ආනයනය කරන්න")}
        </button>
      </div>

      {notice && (
        <p role="status" className="notice text-xs">
          {notice}
        </p>
      )}

      {/* 1. Configure Approved External Sources */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-secondary/25 p-4 space-y-3">
          <strong className="text-sm">
            {w("Add approved math source (RSS / Atom / Official API)", "අනුමත ගණිත මූලාශ්‍රයක් එක් කරන්න")}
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
              });
              setNotice(w("Approved mathematics source saved.", "අනුමත ගණිත මූලාශ්‍රය සුරැකුවා."));
              await load();
            }}
          >
            <Field name="name" label={w("Source name", "මූලාශ්‍රයේ නම")} placeholder="e.g. Quanta Mathematics" />
            <label>
              {w("Feed type", "ආකෘතිය")}
              <select name="kind" defaultValue="rss">
                <option value="rss">RSS 2.0</option>
                <option value="atom">Atom 1.0</option>
                <option value="json_api">{w("Official JSON API", "නිල JSON API")}</option>
              </select>
            </label>
            <Field
              name="feed_url"
              type="url"
              placeholder="https://example.org/math/feed.xml"
              label={w("Approved HTTPS feed or API URL", "අවසර ලත් HTTPS සබැඳිය")}
            />
            <Field
              name="attribution"
              placeholder="e.g. Quanta Magazine (CC / Link Credit)"
              label={w("Source attribution credit", "මූලාශ්‍ර අයිතිය / ගෞරවය")}
            />
            <Field
              name="default_topic"
              required={false}
              placeholder="e.g. Calculus, Mechanics"
              label={w("Default topic (optional)", "පෙරනිමි මාතෘකාව")}
            />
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

        <div className="rounded-2xl border border-border bg-secondary/25 p-4 space-y-2.5">
          <strong className="text-sm">
            {w("Configured sources", "සැකසූ මූලාශ්‍ර")} ({sources.length})
          </strong>
          {!sources.length && (
            <p className="text-xs text-muted-foreground">
              {w("No external discovery sources added yet.", "තවම බාහිර මූලාශ්‍ර එක් කර නැත.")}
            </p>
          )}
          {sources.map((s) => (
            <div key={s.id} className="rounded-xl border border-border bg-card p-3 text-xs space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-foreground">
                  {s.name} ({s.kind.toUpperCase()})
                </strong>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runImport(s.id)}
                  className="text-primary font-semibold underline"
                >
                  {w("Import now", "දැන් ආනයනය")}
                </button>
              </div>
              <p className="text-muted-foreground">
                {s.attribution} · host: <span className="font-mono">{s.allowed_host}</span>
              </p>
              {s.last_status && (
                <p className={s.last_status === "error" ? "font-semibold text-destructive" : "text-muted-foreground"}>
                  {w("Last refresh", "අවසන් යාවත්කාලීන කිරීම")}: {s.last_status}
                  {s.last_error ? ` (${s.last_error})` : ""}
                </p>
              )}
              {s.last_successful_fetch_at && (
                <p className="text-muted-foreground">
                  {w("Last successful snapshot", "අවසන් සාර්ථක ආනයනය")}:{" "}
                  {new Date(s.last_successful_fetch_at).toLocaleString()} ({s.last_successful_count}{" "}
                  {w("items", "අයිතම")})
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 2. Private Teacher Review Queue */}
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
                    <div>
                      <p className="eyebrow">
                        {item.source_name} · {item.status}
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
                        className="inline-flex items-center gap-1 text-primary underline"
                      >
                        <ExternalLink className="size-3" />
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
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => reviewItem(item, "approve")}
                          className="primaryButton text-xs"
                        >
                          <Check className="size-3.5" />
                          {w("Approve & publish", "අනුමත කර පළ කරන්න")}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => reviewItem(item, "dismiss")}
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
                        onClick={() => reviewItem(item, "withdraw")}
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
    </div>
  );
}
