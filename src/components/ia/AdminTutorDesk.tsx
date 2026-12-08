import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import {
  call,
  type AdminTutorData,
  type AdminTutorSource,
  type Month,
} from "@/lib/client";
import { Field, Submit, Wait, useData, useWords } from "./Forms";
import { RichTex } from "./Tex";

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

function SourceRow({
  src,
  onDone,
}: {
  src: AdminTutorSource;
  onDone: (msg: string) => void;
}) {
  const w = useWords();
  const [correcting, setCorrecting] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [editContent, setEditContent] = useState(src.content);

  return (
    <div className="rounded-2xl border border-border bg-secondary/35 p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="text-sm text-foreground">{src.title}</strong>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="rounded-full border border-border px-2 py-0.5 font-semibold">
            {src.status}
          </span>
          <span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary">
            {src.subject_area} · {src.topic}
          </span>
          <span className="rounded-full border border-border px-2 py-0.5">
            {src.synthetic_example
              ? w("Synthetic example", "ආදර්ශන සටහන")
              : w("Approved material", "අනුමත සටහන")}
          </span>
          {src.ocr_uncertain && (
            <span className="rounded-full bg-warm/20 px-2 py-0.5 font-semibold text-warm">
              {w("OCR review needed", "OCR පරීක්ෂාව අවශ්‍යයි")}
            </span>
          )}
          {src.is_marking_scheme && (
            <span className="rounded-full bg-warm/15 px-2 py-0.5 font-semibold text-warm">
              {w("Marking scheme", "ලකුණු දීමේ පටිපාටිය")}
            </span>
          )}
        </div>
      </div>

      <small className="block text-muted-foreground">
        {w("Scope", "ප්‍රවේශය")}: {src.access_scope}
        {src.batch_title ? ` (${src.batch_title})` : ""}
        {src.month_name ? ` (${src.month_name})` : ""} · {src.syllabus_version} · {src.language}
        {src.page_or_section ? ` · ${src.page_or_section}` : ""} ·{" "}
        {w("Release", "නිකුත් වීම")}: {formatColombo(src.release_at)}
      </small>

      {src.ocr_notes && (
        <p className="text-xs text-warm">
          {w("OCR note", "OCR සටහන")}: {src.ocr_notes}
        </p>
      )}

      <div className="rounded-xl border border-border bg-background/70 p-2.5 text-xs whitespace-pre-wrap">
        <RichTex text={src.content} />
      </div>

      <div className="flex flex-wrap gap-2">
        {src.ocr_uncertain && (
          <button
            type="button"
            className="secondaryButton text-xs"
            onClick={async () => {
              await call("tutor-source-action", {
                id: src.id,
                op: "approve_ocr",
                note: "OCR equations verified by teacher",
              });
              onDone(w("OCR equations approved.", "OCR සමීකරණ අනුමත කළා."));
            }}
          >
            <CheckCircle2 className="size-3.5 text-success" />
            {w("Approve OCR", "OCR අනුමත කරන්න")}
          </button>
        )}

        {src.status !== "published" && (
          <button
            type="button"
            className="secondaryButton text-xs"
            onClick={async () => {
              await call("tutor-source-action", { id: src.id, op: "publish", note: "Published" });
              onDone(w("Tutor source published.", "ගුරු මූලාශ්‍රය ප්‍රකාශයට පත් කළා."));
            }}
          >
            <ShieldCheck className="size-3.5 text-primary" />
            {w("Publish source", "මූලාශ්‍රය ප්‍රකාශ කරන්න")}
          </button>
        )}

        <button
          type="button"
          className="secondaryButton text-xs"
          onClick={() => {
            setCorrecting((v) => !v);
            setWithdrawing(false);
          }}
        >
          {w("Correct", "නිවැරදි කරන්න")}
        </button>

        {src.status !== "withdrawn" && (
          <button
            type="button"
            className="secondaryButton text-xs"
            onClick={() => {
              setWithdrawing((v) => !v);
              setCorrecting(false);
            }}
          >
            {w("Withdraw", "ඉවත් කරන්න")}
          </button>
        )}
      </div>

      {correcting && (
        <Submit
          label={w("Save correction", "නිවැරදි කිරීම සුරකින්න")}
          run={async (d) => {
            await call("tutor-source-action", {
              id: src.id,
              op: "correct",
              content: editContent,
              note: String(d.get("note") || ""),
            });
            setCorrecting(false);
            onDone(w("Tutor source corrected.", "මූලාශ්‍රය නිවැරදි කළා."));
          }}
        >
          <label>
            {w("Corrected equations and notes", "නිවැරදි කළ සමීකරණ සහ සටහන්")}
            <textarea
              rows={3}
              required
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
            />
          </label>
          <Field
            name="note"
            label={w("Correction reason", "නිවැරදි කිරීමේ හේතුව")}
            placeholder={w("Fixed sign or domain bound", "ලකුණ හෝ වසම නිවැරදි කළා")}
          />
        </Submit>
      )}

      {withdrawing && (
        <Submit
          label={w("Confirm withdrawal", "ඉවත් කිරීම තහවුරු කරන්න")}
          run={async (d) => {
            await call("tutor-source-action", {
              id: src.id,
              op: "withdraw",
              note: String(d.get("note") || ""),
            });
            setWithdrawing(false);
            onDone(w("Tutor source withdrawn.", "මූලාශ්‍රය ඉවත් කළා."));
          }}
        >
          <Field
            name="note"
            label={w("Withdrawal reason", "ඉවත් කිරීමේ හේතුව")}
            placeholder={w("Superseded by updated revision sheet", "නව සටහනක් එක් කළා")}
          />
        </Submit>
      )}
    </div>
  );
}

export function AdminTutorDesk({
  months,
  papers,
}: {
  months: Month[];
  papers: { id: number; title: string; batch_title: string }[];
}) {
  const w = useWords();
  const { data, error, refresh } = useData<AdminTutorData>("admin-tutor-data");
  const [notice, setNotice] = useState("");
  const [scope, setScope] = useState<"public" | "academy" | "course_month" | "paper_batch">("academy");
  const [draftContent, setDraftContent] = useState("");
  const [batchHintState, setBatchHintState] = useState<Record<number, boolean>>({});

  if (!data) {
    return (
      <section className="card mt-6">
        <Wait error={error} retry={refresh} />
      </section>
    );
  }

  function batchHintVal(batchId: number, serverVal: boolean) {
    return batchHintState[batchId] !== undefined ? batchHintState[batchId] : serverVal;
  }

  return (
    <section
      aria-label={w("Phase 5 bilingual maths tutor desk", "ගණිත ගුරුවරයා පාලන අංශය")}
      className="mt-8 space-y-6 animate-rise"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow">{w("Phase 5 desk", "සංයුක්ත ගණිත ගුරුවරයා")}</p>
          <h2>
            {w(
              "Maths tutor sources, assessment hint only mode and error reports",
              "ගණිත ගුරු මූලාශ්‍ර, ඇගයීම් ඉඟි මාදිලිය සහ දෝෂ වාර්තා",
            )}
          </h2>
        </div>
        {notice && (
          <p role="status" className="notice !mt-0 text-sm">
            {notice}
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Provider, Assessment Hint-Only & Spending Controls */}
        <div className="card space-y-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="text-primary" />
            <h3 className="!my-0">
              {w("Tutor controls, hint only mode and spending cap", "ගුරු පාලන, ඉඟි මාදිලිය සහ වියදම් සීමාව")}
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-secondary/35 p-3 text-xs">
            <div>
              <p className="text-muted-foreground">{w("This month requests", "මෙම මාසයේ ඉල්ලීම්")}</p>
              <strong className="text-base text-foreground">{data.usage.total_requests}</strong>
            </div>
            <div>
              <p className="text-muted-foreground">{w("Estimated month spend", "මාසික ඇස්තමේන්තු වියදම")}</p>
              <strong className="text-base text-foreground">
                ${data.usage.month_spend_usd.toFixed(4)} / ${data.config.monthly_cap_usd.toFixed(2)}
              </strong>
            </div>
          </div>

          <Submit
            label={w("Save tutor controls", "ගුරු පාලන සුරකින්න")}
            run={async (d) => {
              const batchPayload: Record<number, boolean> = {};
              for (const b of data.paperBatches) {
                batchPayload[b.id] = batchHintVal(b.id, b.tutor_hint_only);
              }
              await call("tutor-config-save", {
                provider: String(d.get("provider") || "local-demo"),
                hint_only_global: d.get("hint_only_global") === "on",
                monthly_cap_usd: Number(d.get("monthly_cap_usd") || 0),
                per_student_daily_limit: Number(d.get("per_student_daily_limit") || 30),
                timeout_ms: Number(d.get("timeout_ms") || 15000),
                batch_hint_only: batchPayload,
              });
              setNotice(w("Tutor settings saved.", "ගුරු සැකසුම් සුරැකුවා."));
              refresh();
            }}
          >
            <label>
              {w("Model provider (API keys stay server side only)", "ආකෘති සේවාව (API යතුරු සේවාදායකයේ පමණයි)")}
              <select
                name="provider"
                aria-label={w("Tutor model provider", "ගුරු ආකෘති සේවාව")}
                defaultValue={data.config.provider}
              >
                <option value="local-demo">
                  {w("Local deterministic demo ($0.00)", "දේශීය ආදර්ශන මාදිලිය ($0.00)")}
                </option>
                <option value="anthropic">Claude API (Anthropic · requires server key & cap &gt; $0)</option>
                <option value="openai">OpenAI API (requires server key & cap &gt; $0)</option>
              </select>
            </label>

            <label className="flex flex-row items-center gap-2 font-semibold text-foreground">
              <input
                type="checkbox"
                name="hint_only_global"
                defaultChecked={data.config.hint_only_global}
              />
              {w(
                "Global hint only assessment mode (withhold final answers for all students)",
                "සමස්ත ඉඟි පමණක් ඇගයීම් මාදිලිය (සියලු සිසුන්ට අවසාන පිළිතුරු සඟවන්න)",
              )}
            </label>

            {data.paperBatches.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-border bg-secondary/25 p-3">
                <p className="text-xs font-semibold text-foreground">
                  {w("Per batch hint only assessment toggles", "කණ්ඩායම් අනුව ඉඟි පමණක් මාදිලිය")}
                </p>
                {data.paperBatches.map((b) => (
                  <label key={b.id} className="flex flex-row items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={batchHintVal(b.id, b.tutor_hint_only)}
                      onChange={(e) =>
                        setBatchHintState((prev) => ({ ...prev, [b.id]: e.target.checked }))
                      }
                    />
                    {b.title}
                  </label>
                ))}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <Field
                name="monthly_cap_usd"
                type="number"
                step="0.01"
                min={0}
                max={10000}
                defaultValue={String(data.config.monthly_cap_usd)}
                label={w("Monthly cap (USD)", "මාසික සීමාව (USD)")}
              />
              <Field
                name="per_student_daily_limit"
                type="number"
                min={1}
                max={500}
                defaultValue={String(data.config.per_student_daily_limit)}
                label={w("Student daily limit", "සිසු දෛනික සීමාව")}
              />
              <Field
                name="timeout_ms"
                type="number"
                min={1000}
                max={60000}
                defaultValue={String(data.config.timeout_ms)}
                label={w("Timeout (ms)", "කාල සීමාව (ms)")}
              />
            </div>
          </Submit>
        </div>

        {/* 2. Add Approved / Synthetic Tutor Source */}
        <div className="card space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="text-primary" />
            <h3 className="!my-0">
              {w("Add tutor teaching source", "ගුරු ඉගෙනුම් මූලාශ්‍රයක් එක් කරන්න")}
            </h3>
          </div>

          <Submit
            label={w("Save tutor source", "මූලාශ්‍රය සුරකින්න")}
            run={async (d) => {
              await call("tutor-source-save", {
                title: String(d.get("title") || ""),
                subject_area: String(d.get("subject_area") || "applied"),
                topic: String(d.get("topic") || ""),
                syllabus_version: String(d.get("syllabus_version") || "A/L 2026"),
                language: String(d.get("language") || "both"),
                page_or_section: String(d.get("page_or_section") || ""),
                access_scope: scope,
                course_month: scope === "course_month" ? Number(d.get("course_month")) : null,
                paper_batch: scope === "paper_batch" ? Number(d.get("paper_batch")) : null,
                paper_id: d.get("paper_id") ? Number(d.get("paper_id")) : null,
                is_marking_scheme: d.get("is_marking_scheme") === "on",
                release_at: String(d.get("release_at") || ""),
                synthetic_example: d.get("synthetic_example") === "on",
                ocr_uncertain: d.get("ocr_uncertain") === "on",
                ocr_notes: String(d.get("ocr_notes") || ""),
                content: draftContent,
                publish: d.get("publish") === "on",
              });
              setDraftContent("");
              setNotice(w("Tutor source saved.", "ගුරු මූලාශ්‍රය සුරැකුවා."));
              refresh();
            }}
          >
            <Field
              name="title"
              label={w("Source title", "මූලාශ්‍ර මාතෘකාව")}
              placeholder={w(
                "Velocity time signed area notes (Synthetic)",
                "ප්‍රවේග කාල සලකුණු වර්ගඵල සටහන්",
              )}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                {w("Subject area", "විෂය ක්ෂේත්‍රය")}
                <select
                  name="subject_area"
                  aria-label={w("Tutor source subject area", "මූලාශ්‍ර විෂය ක්ෂේත්‍රය")}
                  defaultValue="applied"
                >
                  <option value="pure">{w("Pure Mathematics", "ශුද්ධ ගණිතය")}</option>
                  <option value="applied">{w("Applied Mathematics", "ව්‍යවහාරික ගණිතය")}</option>
                </select>
              </label>
              <Field
                name="topic"
                label={w("Topic", "මාතෘකාව")}
                placeholder={w("Kinematics · Velocity graphs", "චාලක විද්‍යාව")}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field
                name="syllabus_version"
                defaultValue="A/L 2026"
                label={w("Syllabus version", "විෂය නිර්දේශය")}
              />
              <label>
                {w("Language", "භාෂාව")}
                <select
                  name="language"
                  aria-label={w("Tutor source language", "මූලාශ්‍ර භාෂාව")}
                  defaultValue="both"
                >
                  <option value="both">{w("Sinhala + English", "සිංහල + ඉංග්‍රීසි")}</option>
                  <option value="si">සිංහල</option>
                  <option value="en">English</option>
                </select>
              </label>
              <Field
                name="page_or_section"
                required={false}
                placeholder="Sec 2.1 · p. 14"
                label={w("Page or section", "පිටුව හෝ කොටස")}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                {w("Access scope", "ප්‍රවේශ සීමාව")}
                <select
                  name="access_scope"
                  aria-label={w("Tutor source access scope", "මූලාශ්‍ර ප්‍රවේශ සීමාව")}
                  value={scope}
                  onChange={(e) =>
                    setScope(e.target.value as "public" | "academy" | "course_month" | "paper_batch")
                  }
                >
                  <option value="academy">{w("Academy members", "ඇකඩමි සිසුන්")}</option>
                  <option value="public">{w("Public", "පොදු")}</option>
                  <option value="course_month">{w("Course month only", "පාඨමාලා මාසයට පමණයි")}</option>
                  <option value="paper_batch">{w("Paper batch only", "ප්‍රශ්න පත්‍ර කණ්ඩායමට පමණයි")}</option>
                </select>
              </label>

              <Field
                name="release_at"
                type="datetime-local"
                defaultValue={defaultColomboInput()}
                label={w("Release time (Asia/Colombo)", "නිකුත් වීමේ වේලාව (ශ්‍රී ලංකා)")}
              />
            </div>

            {scope === "course_month" && (
              <label>
                {w("Course month", "පාඨමාලා මාසය")}
                <select
                  name="course_month"
                  aria-label={w("Tutor source course month", "මූලාශ්‍ර පාඨමාලා මාසය")}
                  required
                >
                  {months.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.batch_name} · {m.course_name} · {m.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {scope === "paper_batch" && (
              <label>
                {w("Paper batch", "ප්‍රශ්න පත්‍ර කණ්ඩායම")}
                <select
                  name="paper_batch"
                  aria-label={w("Tutor source paper batch", "මූලාශ්‍ර ප්‍රශ්න පත්‍ර කණ්ඩායම")}
                  required
                >
                  {data.paperBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {papers.length > 0 && (
              <label>
                {w("Optional linked paper (enforces paper/scheme release time)", "විකල්ප සම්බන්ධිත ප්‍රශ්න පත්‍රය")}
                <select
                  name="paper_id"
                  aria-label={w("Tutor source linked paper", "මූලාශ්‍ර සම්බන්ධිත පත්‍රය")}
                  defaultValue=""
                >
                  <option value="">{w("None", "කිසිවක් නැත")}</option>
                  {papers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.batch_title} · {p.title}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label>
              {w("Approved content (preserve LaTeX equations with $...$)", "අනුමත අන්තර්ගතය ($...$ සමීකරණ සමඟ)")}
              <textarea
                rows={3}
                required
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                placeholder="Displacement is signed area $s = \\int v\\,dt$, while total distance is $\\int |v|\\,dt$."
              />
            </label>

            {draftContent.includes("$") && (
              <div className="rounded-xl border border-border bg-secondary/35 p-2 text-xs">
                <RichTex text={draftContent} />
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-2 text-xs">
              <label className="flex flex-row items-center gap-2">
                <input type="checkbox" name="synthetic_example" defaultChecked />
                {w("Synthetic example (uncheck for approved syllabus material)", "ආදර්ශන සටහන")}
              </label>
              <label className="flex flex-row items-center gap-2">
                <input type="checkbox" name="is_marking_scheme" />
                {w("Marking scheme (blocked while embargoed)", "ලකුණු දීමේ පටිපාටිය")}
              </label>
              <label className="flex flex-row items-center gap-2">
                <input type="checkbox" name="ocr_uncertain" />
                {w("Flag uncertain OCR for review before publish", "OCR අවිනිශ්චිත ලෙස සලකුණු කරන්න")}
              </label>
              <label className="flex flex-row items-center gap-2">
                <input type="checkbox" name="publish" defaultChecked />
                {w("Publish immediately (when OCR is verified)", "වහාම ප්‍රකාශයට පත් කරන්න")}
              </label>
            </div>

            <Field
              name="ocr_notes"
              required={false}
              label={w("OCR review note (optional)", "OCR සටහන (විකල්ප)")}
              placeholder={w("Check minus sign in line 2", "2 වන පේළියේ ඍණ ලකුණ පරීක්ෂා කරන්න")}
            />
          </Submit>
        </div>
      </div>

      {/* 3. Tutor Source Library & History */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="text-primary" />
          <h3 className="!my-0">
            {w("Tutor source library", "ගුරු මූලාශ්‍ර පුස්තකාලය")} ({data.sources.length})
          </h3>
        </div>

        {!data.sources.length && (
          <p className="text-sm text-muted-foreground">
            {w("No tutor sources added yet.", "තවම ගුරු මූලාශ්‍ර එක් කර නැත.")}
          </p>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          {data.sources.map((src) => (
            <SourceRow
              key={src.id}
              src={src}
              onDone={(msg) => {
                setNotice(msg);
                refresh();
              }}
            />
          ))}
        </div>

        {data.sourceHistory.length > 0 && (
          <details>
            <summary className="text-xs font-semibold">
              {w("Source review history", "මූලාශ්‍ර සමාලෝචන ඉතිහාසය")} ({data.sourceHistory.length})
            </summary>
            <div className="mt-2 space-y-1.5">
              {data.sourceHistory.slice(0, 15).map((h) => (
                <div key={h.id} className="rounded-xl border border-border bg-secondary/25 px-3 py-2 text-xs">
                  <strong>#{h.source_id}</strong> · {h.action} · {h.actor_login} · {formatColombo(h.created)}
                  {h.note ? ` · ${h.note}` : ""}
                </div>
              ))}
            </div>
          </details>
        )}
      </div>

      {/* 4. Mathematical Error Reports */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="text-warm" />
          <h3 className="!my-0">
            {w("Reported mathematical errors", "වාර්තා කළ ගණිත දෝෂ")} ({data.errorReports.length})
          </h3>
        </div>

        {!data.errorReports.length && (
          <p className="text-sm text-muted-foreground">
            {w("No mathematical errors reported.", "තවම ගණිත දෝෂ වාර්තා කර නැත.")}
          </p>
        )}

        <div className="space-y-3">
          {data.errorReports.map((r) => (
            <div key={r.id} className="rounded-2xl border border-border bg-secondary/35 p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-sm text-foreground">
                  {r.student_name} ({r.student_login})
                </strong>
                <span className="rounded-full border border-border px-2.5 py-0.5 font-semibold">
                  {r.status}
                </span>
              </div>
              <p className="font-semibold text-warm">
                {w("Student report", "සිසු වාර්තාව")}: {r.reason}
              </p>
              <p>
                <strong>{w("Prompt", "ප්‍රශ්නය")}:</strong> {r.student_prompt}
              </p>
              <div className="rounded-xl border border-border bg-background/70 p-2.5 whitespace-pre-wrap">
                <strong>{w("Tutor response", "ගුරු පිළිතුර")}:</strong>
                <div className="mt-1">
                  <RichTex text={r.tutor_response} />
                </div>
              </div>
              {r.verification_snapshot && (
                <details>
                  <summary>{w("Verification snapshot", "ගණනය තහවුරු කිරීමේ දත්ත")}</summary>
                  <pre className="mt-1 overflow-x-auto rounded-lg bg-background p-2 text-[11px]">
                    {r.verification_snapshot}
                  </pre>
                </details>
              )}
              {r.status === "open" ? (
                <Submit
                  label={w("Save error review", "සමාලෝචනය සුරකින්න")}
                  run={async (d) => {
                    await call("tutor-error-review", {
                      id: r.id,
                      status: String(d.get("status") || "reviewed"),
                      resolution_note: String(d.get("resolution_note") || ""),
                    });
                    setNotice(w("Error report updated.", "දෝෂ වාර්තාව යාවත්කාලීන කළා."));
                    refresh();
                  }}
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label>
                      {w("Decision", "තීරණය")}
                      <select
                        name="status"
                        aria-label={w("Error report decision", "දෝෂ වාර්තා තීරණය")}
                        defaultValue="reviewed"
                      >
                        <option value="reviewed">{w("Reviewed", "සමාලෝචනය කළා")}</option>
                        <option value="corrected">{w("Corrected", "නිවැරදි කළා")}</option>
                        <option value="dismissed">{w("Dismissed", "ඉවත දැමුවා")}</option>
                      </select>
                    </label>
                    <Field
                      name="resolution_note"
                      label={w("Teacher note", "ගුරු සටහන")}
                      placeholder={w("Verified sign convention and updated notes", "සටහන යාවත්කාලීන කළා")}
                    />
                  </div>
                </Submit>
              ) : (
                <p className="text-muted-foreground">
                  {w("Reviewed by", "සමාලෝචනය කළේ")}: {r.reviewer_login} · {r.resolution_note}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
