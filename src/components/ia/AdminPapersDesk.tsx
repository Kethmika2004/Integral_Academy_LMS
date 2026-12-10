import { useState } from "react";
import { Award, FileSpreadsheet, FileText, ShieldCheck } from "lucide-react";
import { Field, Submit, Wait, statusName, useData, useWords } from "./Forms";
import { AdminCommunityDesk } from "./AdminCommunityDesk";
import { AdminTutorDesk } from "./AdminTutorDesk";
import { call, type AdminPapersData, type CsvPreview, type Month } from "@/lib/client";

async function encodePdf(file: FormDataEntryValue | null, required = true) {
  if (!(file instanceof File) || file.size === 0) {
    if (!required) return null;
    throw Error("pdf");
  }
  if (file.size > 8 * 1024 * 1024) throw Error("pdf");
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(Error("pdf"));
    reader.readAsDataURL(file);
  });
  return { base64, filename: file.name || "document.pdf" };
}

function formatColombo(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function toColomboInput(iso: string | null) {
  const date = iso ? new Date(iso) : new Date();
  const colombo = new Date(date.getTime() + 330 * 60 * 1000);
  return colombo.toISOString().slice(0, 16);
}

export function AdminPapersDesk({ months }: { months: Month[] }) {
  const w = useWords();
  const { data, error, refresh } = useData<AdminPapersData>("admin-papers-data");
  const [notice, setNotice] = useState("");
  const [markStatus, setMarkStatus] = useState<"scored" | "absent" | "exempt" | "ungraded">("scored");
  const [topicRows, setTopicRows] = useState<{ topic: string; earned: string; available: string }[]>([]);
  const [csvPaper, setCsvPaper] = useState("");
  const [csvText, setCsvText] = useState("");
  const [csvPreview, setCsvPreview] = useState<CsvPreview | null>(null);
  const [csvReason, setCsvReason] = useState("");

  if (!data) {
    return (
      <section className="card mt-6">
        <Wait error={error} retry={refresh} />
      </section>
    );
  }

  return (
    <section
      aria-label={w("Papers, marks and profiles desk", "ප්‍රශ්න පත්‍ර සහ ලකුණු අංශය")}
      className="mt-8 space-y-6 animate-rise"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow">{w("Phase 3 desk", "ප්‍රශ්න පත්‍ර සහ ඇගයීම්")}</p>
          <h2>{w("Paper batches, PDFs, marks and Top 3 rules", "ප්‍රශ්න පත්‍ර කණ්ඩායම්, PDF, ලකුණු සහ ඉහළම 3")}</h2>
        </div>
        {notice && (
          <p role="status" className="notice !mt-0 text-sm">
            {notice}
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Paper batches & Top 3 rules */}
        <div className="card space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="text-primary" />
            <h3 className="!my-0">{w("Paper batches", "ප්‍රශ්න පත්‍ර කණ්ඩායම්")}</h3>
          </div>

          <details open>
            <summary>{w("Create paper batch", "නව ප්‍රශ්න පත්‍ර කණ්ඩායමක් සාදන්න")}</summary>
            <Submit
              label={w("Create paper batch", "ප්‍රශ්න පත්‍ර කණ්ඩායම සාදන්න")}
              run={async (d) => {
                await call("paper-batch", {
                  exam_year: Number(d.get("exam_year")),
                  class_name: String(d.get("class_name") || ""),
                  active_window: String(d.get("active_window") || "Term 1"),
                  min_papers: Number(d.get("min_papers") || 2),
                  cohort_min: Number(d.get("cohort_min") || 5),
                  bundled_month: d.get("bundled_month") ? Number(d.get("bundled_month")) : null,
                });
                setNotice(w("Paper batch created.", "ප්‍රශ්න පත්‍ර කණ්ඩායම සෑදුවා."));
                refresh();
              }}
            >
              <Field
                name="exam_year"
                type="number"
                inputMode="numeric"
                min={2020}
                max={2040}
                defaultValue="2026"
                label={w("Exam year", "විභාග වර්ෂය")}
              />
              <Field
                name="class_name"
                placeholder={w("Combined Maths Paper Class", "සංයුක්ත ගණිතය ප්‍රශ්න පත්‍ර පන්තිය")}
                label={w("Class name", "පන්තියේ නම")}
              />
              <Field
                name="active_window"
                defaultValue="Term 1"
                label={w("Assessment window", "ඇගයීම් කාලය")}
              />
              <Field
                name="min_papers"
                type="number"
                inputMode="numeric"
                min={1}
                max={50}
                defaultValue="2"
                label={w("Minimum papers for Top 3", "ඉහළම 3 සඳහා අවම පත්‍ර ගණන")}
              />
              <Field
                name="cohort_min"
                type="number"
                inputMode="numeric"
                min={2}
                max={200}
                defaultValue="5"
                label={w("Minimum cohort size for batch average", "කණ්ඩායම් සාමාන්‍යය සඳහා අවම සිසුන්")}
              />
              <label>
                {w("Optional course month bundle", "විකල්ප පාඨමාලා මාස සම්බන්ධය")}
                <select name="bundled_month" defaultValue="">
                  <option value="">
                    {w("Separate grant (not bundled)", "වෙනම අනුමැතිය (සම්බන්ධ නොකරන්න)")}
                  </option>
                  {months.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.batch_name} · {m.course_name} · {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </Submit>
          </details>

          {data.batches.map((b) => (
            <div key={b.id} className="rounded-2xl border border-border bg-secondary/35 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>{b.title}</strong>
                <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold">
                  {b.leaderboard_enabled
                    ? w("Top 3 enabled", "ඉහළම 3 සක්‍රියයි")
                    : w("Top 3 paused", "ඉහළම 3 අක්‍රියයි")}
                </span>
              </div>
              <small>
                {b.bundled_month_name
                  ? `${w("Bundled with", "සම්බන්ධ මාසය")}: ${b.bundled_month_name}`
                  : w("Separate paper batch grant", "වෙනම කණ්ඩායම් අනුමැතිය")}
              </small>

              <details>
                <summary className="flex items-center gap-1.5">
                  <Award className="inline size-4 text-warm" />
                  {w("Top 3 ranking rule and batch settings", "ඉහළම 3 ශ්‍රේණිගත නීතිය සහ සැකසුම්")}
                </summary>
                <div className="notice space-y-1 text-xs">
                  <strong>{w("Ranking rule preview", "ශ්‍රේණිගත නීතිය")}</strong>
                  <p>
                    {w(
                      `Compares published papers in "${b.title}" during window "${b.active_window}". Only scored marks count (0 counts as 0%; absent, exempt, and ungraded are excluded). Students must be approved members, opt in on Profile, and have at least ${b.min_papers} comparable scored paper(s). Ties share the same rank using their alias or display name.`,
                      `"${b.title}" කණ්ඩායමේ "${b.active_window}" කාල සීමාවේ නිකුත් කළ පත්‍ර සසඳයි. ලකුණු ලැබූ පත්‍ර පමණක් ගණන් ගනී (0 = 0%; නොපැමිණි/නිදහස්/ලකුණු නොකළ ඉවත් කෙරේ). අවම පත්‍ර ${b.min_papers} ක් ඇති, කැමැත්තෙන් එක්වූ සිසුන් සමාන ලකුණු සමඟ ශ්‍රේණිගත වේ.`,
                    )}
                  </p>
                  <p>
                    {w("Eligible opted in students now", "සුදුසුකම් ලැබූ සිසුන්")}:{" "}
                    <strong>{b.preview.eligible_student_count}</strong> ·{" "}
                    {w("Published papers in window", "නිකුත් කළ පත්‍ර")}:{" "}
                    <strong>{b.preview.comparable_paper_count}</strong>
                  </p>
                  {b.preview.entries.length > 0 && (
                    <p>
                      {w("Current Top 3 preview", "වත්මන් ඉහළම 3 පෙරදසුන")}:{" "}
                      {b.preview.entries
                        .map((e) => `#${e.rank} ${e.label} (${e.avg_pct.toFixed(1)}%)`)
                        .join(" · ")}
                    </p>
                  )}
                </div>
                <Submit
                  label={w("Save batch rules", "කණ්ඩායම් නීති සුරකින්න")}
                  run={async (d) => {
                    await call("paper-batch-settings", {
                      id: b.id,
                      leaderboard_enabled: d.get("leaderboard_enabled") === "on",
                      min_papers: Number(d.get("min_papers")),
                      cohort_min: Number(d.get("cohort_min")),
                      active_window: String(d.get("active_window") || b.active_window),
                      bundled_month: d.get("bundled_month") ? Number(d.get("bundled_month")) : null,
                    });
                    setNotice(w("Batch rules updated.", "කණ්ඩායම් නීති යාවත්කාලීන කළා."));
                    refresh();
                  }}
                >
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name="leaderboard_enabled"
                      defaultChecked={b.leaderboard_enabled}
                    />
                    <span>
                      {w(
                        "Enable Top 3 strip for students after reviewing the rule",
                        "නීතිය පරීක්ෂා කිරීමෙන් පසු සිසුන් සඳහා ඉහළම 3 සක්‍රිය කරන්න",
                      )}
                    </span>
                  </label>
                  <Field
                    name="active_window"
                    defaultValue={b.active_window}
                    label={w("Active assessment window", "ක්‍රියාකාරී ඇගයීම් කාලය")}
                  />
                  <Field
                    name="min_papers"
                    type="number"
                    min={1}
                    max={50}
                    defaultValue={String(b.min_papers)}
                    label={w("Minimum papers", "අවම පත්‍ර ගණන")}
                  />
                  <Field
                    name="cohort_min"
                    type="number"
                    min={2}
                    max={200}
                    defaultValue={String(b.cohort_min)}
                    label={w("Minimum cohort size", "අවම සිසුන් ගණන")}
                  />
                  <label>
                    {w("Course month bundle", "පාඨමාලා මාස සම්බන්ධය")}
                    <select name="bundled_month" defaultValue={b.bundled_month ? String(b.bundled_month) : ""}>
                      <option value="">
                        {w("Separate grant (not bundled)", "වෙනම අනුමැතිය")}
                      </option>
                      {months.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.batch_name} · {m.course_name} · {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </Submit>
              </details>
            </div>
          ))}
        </div>

        {/* 2. Paper batch access approval queue */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="!my-0">{w("Paper batch approvals", "ප්‍රශ්න පත්‍ර කණ්ඩායම් අනුමැති")}</h3>
            <span className="text-sm text-muted-foreground">
              {w("Pending", "පොරොත්තු")} ·{" "}
              {data.accessRequests.filter((r) => r.status === "pending").length}
            </span>
          </div>
          {!data.accessRequests.length && (
            <p>
              {w(
                "Student paper batch access requests will appear here.",
                "සිසුන්ගේ ප්‍රශ්න පත්‍ර කණ්ඩායම් ඉල්ලීම් මෙහි දිස්වේ.",
              )}
            </p>
          )}
          {data.accessRequests.map((r) => (
            <div key={r.id} className="rounded-2xl border border-border bg-secondary/35 p-4 space-y-2">
              <p className="font-semibold text-foreground">
                {r.name} · {r.login}
              </p>
              <p className="text-sm">{r.batch_title}</p>
              <strong>{statusName(r.status, w)}</strong>
              {r.reviewed && (
                <small>
                  {w("Reviewed by", "සමාලෝචනය කළේ")} {r.reviewer_name} · {formatColombo(r.reviewed)}
                </small>
              )}
              {r.note && <p className="text-sm">{r.note}</p>}
              {["pending", "approved"].includes(r.status) && (
                <Submit
                  label={w("Save paper batch decision", "තීරණය සුරකින්න")}
                  run={async (d) => {
                    await call("paper-access-review", {
                      id: r.id,
                      status: String(d.get("status")),
                      note: String(d.get("note") || ""),
                    });
                    setNotice(w("Paper batch access updated.", "කණ්ඩායම් ප්‍රවේශය යාවත්කාලීන කළා."));
                    refresh();
                  }}
                >
                  <label>
                    {w("Action", "ක්‍රියාව")}
                    <select name="status">
                      {(r.status === "approved" ? ["revoked"] : ["approved", "rejected"]).map((s) => (
                        <option key={s} value={s}>
                          {statusName(s, w)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Field
                    name="note"
                    required={false}
                    maxLength={500}
                    label={w("Reason (required for reject or revoke)", "හේතුව (ප්‍රතික්ෂේප හෝ ඉවත් කිරීමට)")}
                  />
                </Submit>
              )}
              <details>
                <summary>{w("Access history", "ප්‍රවේශ ඉතිහාසය")}</summary>
                {data.accessHistory
                  .filter((h) => h.access_id === r.id)
                  .map((h, idx) => (
                    <p key={idx} className="text-xs">
                      {statusName(h.action, w)} · {h.actor} · {formatColombo(h.created)} {h.note}
                    </p>
                  ))}
              </details>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Upload papers and marking schemes */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="text-warm" />
          <h3 className="!my-0">
            {w("Upload papers and marking schemes (Asia/Colombo)", "ප්‍රශ්න පත්‍ර සහ ලකුණු පටිපාටි උඩුගත කිරීම")}
          </h3>
        </div>

        <details open>
          <summary>{w("Publish a new paper PDF", "නව ප්‍රශ්න පත්‍ර PDF එකක් එක් කරන්න")}</summary>
          <Submit
            label={w("Upload paper", "ප්‍රශ්න පත්‍රය උඩුගත කරන්න")}
            run={async (d) => {
              const paperFile = await encodePdf(d.get("paper_file"), true);
              const schemeFile = await encodePdf(d.get("scheme_file"), false);
              await call("paper-create", {
                paper_batch: Number(d.get("paper_batch")),
                title: String(d.get("title") || ""),
                topic: String(d.get("topic") || ""),
                assessment_window: String(d.get("assessment_window") || "Term 1"),
                max_marks: Number(d.get("max_marks") || 100),
                paper_pdf: paperFile!.base64,
                paper_filename: paperFile!.filename,
                paper_release_at: String(d.get("paper_release_at") || ""),
                scheme_pdf: schemeFile?.base64 || "",
                scheme_filename: schemeFile?.filename || "",
                scheme_release_at: schemeFile ? String(d.get("scheme_release_at") || "") : "",
              });
              setNotice(w("Paper uploaded privately.", "ප්‍රශ්න පත්‍රය පෞද්ගලිකව සුරැකුවා."));
              refresh();
            }}
          >
            <label>
              {w("Paper batch", "ප්‍රශ්න පත්‍ර කණ්ඩායම")}
              <select aria-label={w("Paper batch", "ප්‍රශ්න පත්‍ර කණ්ඩායම")} name="paper_batch" required defaultValue="">
                <option value="" disabled>
                  {w("Choose paper batch", "කණ්ඩායම තෝරන්න")}
                </option>
                {data.batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
            </label>
            <Field name="title" label={w("Paper title", "ප්‍රශ්න පත්‍රයේ නම")} />
            <Field
              name="topic"
              required={false}
              maxLength={80}
              placeholder={w("e.g. Integration, Kinematics, Vectors", "උදා: අනුකලනය, චාලකය, දෛශික")}
              label={w("Primary topic (optional — auto-detected from title if blank)", "ප්‍රධාන මාතෘකාව (විකල්ප)")}
            />
            <Field
              name="assessment_window"
              defaultValue="Term 1"
              label={w("Assessment window", "ඇගයීම් කාලය")}
            />
            <Field
              name="max_marks"
              type="number"
              inputMode="numeric"
              min={1}
              max={1000}
              defaultValue="100"
              label={w("Maximum marks", "උපරිම ලකුණු")}
            />
            <Field
              name="paper_file"
              type="file"
              accept="application/pdf"
              label={w("Paper PDF (private, up to 8 MB)", "ප්‍රශ්න පත්‍ර PDF ගොනුව")}
            />
            <Field
              name="paper_release_at"
              type="datetime-local"
              defaultValue={toColomboInput(null)}
              label={w("Paper release date and time (Asia/Colombo)", "පත්‍රය නිකුත් කරන දිනය සහ වේලාව (Colombo)")}
            />
            <Field
              name="scheme_file"
              type="file"
              required={false}
              accept="application/pdf"
              label={w("Marking scheme PDF (optional)", "ලකුණු දීමේ පටිපාටිය PDF (විකල්ප)")}
            />
            <Field
              name="scheme_release_at"
              type="datetime-local"
              required={false}
              label={w("Marking scheme release date and time (Asia/Colombo)", "ලකුණු පටිපාටිය නිකුත් කරන වේලාව (Colombo)")}
            />
          </Submit>
        </details>

        <div className="grid gap-4 md:grid-cols-2">
          {data.papers.map((p) => (
            <div key={p.id} className="rounded-2xl border border-border bg-secondary/35 p-4 space-y-2">
              <p className="eyebrow">
                {p.batch_title} · {p.assessment_window}
              </p>
              <strong className="block text-base">{p.title}</strong>
              <p className="text-xs">
                {w("Paper", "පත්‍රය")}: {p.paper_released ? w("Released", "නිකුත් කළා") : w("Scheduled", "නියමිතයි")} ·{" "}
                {formatColombo(p.paper_release_at)} ·{" "}
                <a
                  href={`/api/paper-file/${p.id}/paper`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline"
                >
                  {w("Preview PDF", "PDF බලන්න")}
                </a>
              </p>
              <p className="text-xs">
                {w("Marking scheme", "ලකුණු පටිපාටිය")}:{" "}
                {!p.scheme_uploaded
                  ? w("Not uploaded", "උඩුගත කර නැත")
                  : `${p.scheme_released ? w("Released", "නිකුත් කළා") : w("Scheduled", "නියමිතයි")} · ${formatColombo(p.scheme_release_at)}`}
                {p.scheme_uploaded && (
                  <>
                    {" · "}
                    <a
                      href={`/api/paper-file/${p.id}/scheme`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline"
                    >
                      {w("Preview scheme", "පටිපාටිය බලන්න")}
                    </a>
                  </>
                )}
              </p>

              <details>
                <summary>{w("Manage marking scheme release", "ලකුණු පටිපාටිය නිකුත් කිරීම")}</summary>
                <Submit
                  label={w("Update marking scheme", "ලකුණු පටිපාටිය යාවත්කාලීන කරන්න")}
                  run={async (d) => {
                    const schemeFile = await encodePdf(d.get("scheme_file"), false);
                    await call("paper-scheme", {
                      id: p.id,
                      scheme_pdf: schemeFile?.base64 || "",
                      scheme_filename: schemeFile?.filename || "",
                      scheme_release_at: String(d.get("scheme_release_at") || ""),
                    });
                    setNotice(w("Marking scheme schedule updated.", "ලකුණු පටිපාටිය යාවත්කාලීන කළා."));
                    refresh();
                  }}
                >
                  <Field
                    name="scheme_file"
                    type="file"
                    required={!p.scheme_uploaded}
                    accept="application/pdf"
                    label={w("Marking scheme PDF", "ලකුණු පටිපාටිය PDF")}
                  />
                  <Field
                    name="scheme_release_at"
                    type="datetime-local"
                    defaultValue={toColomboInput(p.scheme_release_at)}
                    label={w("Scheme release time (Asia/Colombo)", "නිකුත් කරන වේලාව (Colombo)")}
                  />
                </Submit>
                {p.scheme_uploaded && !p.scheme_released && (
                  <Submit
                    label={w("Release marking scheme now", "ලකුණු පටිපාටිය දැන් නිකුත් කරන්න")}
                    run={async () => {
                      await call("paper-scheme", {
                        id: p.id,
                        scheme_release_at: new Date(Date.now() - 60000).toISOString(),
                      });
                      setNotice(w("Marking scheme released.", "ලකුණු පටිපාටිය නිකුත් කළා."));
                      refresh();
                    }}
                  />
                )}
              </details>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Marks manual entry, CSV preview & import, and correction audit */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4">
          <h3 className="!my-0">{w("Manual mark entry and corrections", "ලකුණු ඇතුළත් කිරීම සහ නිවැරදි කිරීම්")}</h3>
          <Submit
            label={w("Save mark", "ලකුණු සුරකින්න")}
            run={async (d) => {
              const cleanedTopics =
                markStatus === "scored"
                  ? topicRows
                      .filter((r) => r.topic.trim() || r.earned.trim() || r.available.trim())
                      .map((r) => ({
                        topic: r.topic.trim(),
                        earned: Number(r.earned),
                        available: Number(r.available),
                      }))
                  : [];
              await call("mark-save", {
                paper: Number(d.get("paper")),
                student_login: String(d.get("student_login") || ""),
                status: String(d.get("status") || "scored"),
                score: d.get("score") === "" ? null : Number(d.get("score")),
                ...(cleanedTopics.length ? { topic_marks: cleanedTopics } : {}),
                note: String(d.get("note") || ""),
                reason: String(d.get("reason") || ""),
              });
              setTopicRows([]);
              setNotice(w("Mark recorded in audit log.", "ලකුණු සටහන් කළා."));
              refresh();
            }}
          >
            <label>
              {w("Paper", "ප්‍රශ්න පත්‍රය")}
              <select aria-label={w("Paper", "ප්‍රශ්න පත්‍රය")} name="paper" required defaultValue="">
                <option value="" disabled>
                  {w("Choose paper", "ප්‍රශ්න පත්‍රය තෝරන්න")}
                </option>
                {data.papers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.batch_title} · {p.title} (/{p.max_marks})
                  </option>
                ))}
              </select>
            </label>
            <label>
              {w("Student", "ශිෂ්‍යයා")}
              <select aria-label={w("Student", "ශිෂ්‍යයා")} name="student_login" required defaultValue="">
                <option value="" disabled>
                  {w("Choose student", "ශිෂ්‍යයා තෝරන්න")}
                </option>
                {data.students.map((s) => (
                  <option key={s.id} value={s.login}>
                    {s.login} · {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {w("Mark status", "ලකුණු තත්ත්වය")}
              <select
                name="status"
                value={markStatus}
                onChange={(e) =>
                  setMarkStatus(e.target.value as "scored" | "absent" | "exempt" | "ungraded")
                }
              >
                <option value="scored">{w("Scored (including 0)", "ලකුණු ලැබූ (0 ඇතුළුව)")}</option>
                <option value="absent">{w("Absent", "නොපැමිණියා")}</option>
                <option value="exempt">{w("Exempt", "නිදහස්")}</option>
                <option value="ungraded">{w("Ungraded", "තවම ලකුණු කර නැත")}</option>
              </select>
            </label>
            {markStatus === "scored" && (
              <>
                <Field
                  name="score"
                  type="number"
                  step="0.5"
                  min={0}
                  max={1000}
                  required={topicRows.length === 0}
                  label={
                    topicRows.length > 0
                      ? w("Total score (optional — auto-summed from topics if blank)", "මුළු ලකුණු (විකල්ප — මාතෘකා එකතුව ස්වයංක්‍රීයව)")
                      : w("Score (0 is valid)", "ලකුණු (0 වලංගුයි)")
                  }
                />
                <div className="space-y-2 rounded-xl border border-border bg-secondary/30 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-xs">
                      {w("Optional per-topic marks (for mixed-topic papers)", "විකල්ප මාතෘකා අනුව ලකුණු (මිශ්‍ර ප්‍රශ්න පත්‍ර සඳහා)")}
                    </strong>
                    <button
                      type="button"
                      className="btn-ghost !px-2.5 !py-1 text-xs"
                      onClick={() =>
                        setTopicRows((rows) => [...rows, { topic: "", earned: "", available: "" }])
                      }
                    >
                      + {w("Add topic", "මාතෘකාවක් එක් කරන්න")}
                    </button>
                  </div>
                  {topicRows.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-12 items-center gap-2">
                      <input
                        className="col-span-5"
                        placeholder={w("Topic (e.g. Mechanics)", "මාතෘකාව")}
                        value={row.topic}
                        onChange={(e) =>
                          setTopicRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, topic: e.target.value } : r)),
                          )
                        }
                      />
                      <input
                        className="col-span-3"
                        type="number"
                        step="0.5"
                        min={0}
                        placeholder={w("Earned", "ලැබූ")}
                        value={row.earned}
                        onChange={(e) =>
                          setTopicRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, earned: e.target.value } : r)),
                          )
                        }
                      />
                      <input
                        className="col-span-3"
                        type="number"
                        step="0.5"
                        min={0.5}
                        placeholder={w("Out of", "උපරිම")}
                        value={row.available}
                        onChange={(e) =>
                          setTopicRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, available: e.target.value } : r)),
                          )
                        }
                      />
                      <button
                        type="button"
                        className="col-span-1 text-xs font-bold text-destructive"
                        aria-label={w("Remove topic row", "මාතෘකා පේළිය ඉවත් කරන්න")}
                        onClick={() => setTopicRows((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
            <Field
              name="note"
              required={false}
              maxLength={300}
              label={w("Student feedback note (optional)", "ශිෂ්‍ය සටහන (විකල්ප)")}
            />
            <Field
              name="reason"
              required={false}
              maxLength={300}
              label={w("Correction reason (required when editing an existing mark)", "නිවැරදි කිරීමේ හේතුව (පවතින ලකුණක් වෙනස් කරන විට)")}
            />
          </Submit>
        </div>

        <div className="card space-y-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="text-primary" />
            <h3 className="!my-0">{w("CSV mark import with preview", "CSV මගින් ලකුණු ඇතුළත් කිරීම")}</h3>
          </div>
          <small>
            {w(
              "Format: student_id,status,score,note (or student_id,mark,note). Statuses: scored, absent, exempt, ungraded.",
              "ආකෘතිය: student_id,status,score,note. තත්ත්ව: scored, absent, exempt, ungraded.",
            )}
          </small>

          <Submit
            label={w("Preview CSV", "CSV පෙරදසුන බලන්න")}
            run={async () => {
              const preview = await call<CsvPreview>("marks-csv-preview", {
                paper: Number(csvPaper),
                csv: csvText,
              });
              setCsvPreview(preview);
            }}
          >
            <label>
              {w("Paper for CSV import", "CSV සඳහා ප්‍රශ්න පත්‍රය")}
              <select
                aria-label={w("Paper for CSV import", "CSV සඳහා ප්‍රශ්න පත්‍රය")}
                name="csv_paper"
                required
                value={csvPaper}
                onChange={(e) => {
                  setCsvPaper(e.target.value);
                  setCsvPreview(null);
                }}
              >
                <option value="" disabled>
                  {w("Choose paper", "ප්‍රශ්න පත්‍රය තෝරන්න")}
                </option>
                {data.papers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.batch_title} · {p.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {w("Upload CSV file (optional)", "CSV ගොනුවක් තෝරන්න (විකල්ප)")}
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setCsvText(await file.text());
                    setCsvPreview(null);
                  }
                }}
              />
            </label>
            <label>
              {w("CSV rows", "CSV පේළි")}
              <textarea
                name="csv"
                required
                rows={5}
                value={csvText}
                onChange={(e) => {
                  setCsvText(e.target.value);
                  setCsvPreview(null);
                }}
                placeholder={"student_id,status,score,note\nIA000001,scored,84,Good work\nIA000002,absent,,Medical"}
              />
            </label>
          </Submit>

          {csvPreview && (
            <div className="notice space-y-3" role="status">
              <p className="text-sm font-semibold text-foreground">
                {w("Preview summary", "පෙරදසුන් සාරාංශය")}: {csvPreview.valid_count}{" "}
                {w("valid", "වලංගු")} · {csvPreview.invalid_count} {w("invalid", "වැරදි")} ·{" "}
                {csvPreview.duplicate_count} {w("duplicates", "අනුපිටපත්")}
              </p>
              <div className="space-y-1.5 text-xs">
                {csvPreview.rows.map((row) => (
                  <div
                    key={`${row.rowNumber}-${row.login}`}
                    className={`rounded-lg border px-2.5 py-1.5 ${
                      row.valid ? "border-border bg-card/70" : "border-destructive bg-destructive/10"
                    }`}
                  >
                    <strong>
                      #{row.rowNumber} {row.login || "?"}
                    </strong>{" "}
                    · {row.status === "scored" ? `${row.score}` : statusName(row.status, w)} ·{" "}
                    {row.change === "correction" ? w("Correction", "නිවැරදි කිරීම") : w("New", "නව")}
                    {!row.valid && (
                      <span className="block font-semibold text-destructive">
                        {row.errors.join(" · ")}
                      </span>
                    )}
                  </div>
                ))}
              </div>
              {csvPreview.invalid_count === 0 && csvPreview.duplicate_count === 0 && (
                <Submit
                  label={w("Confirm and save CSV marks", "CSV ලකුණු තහවුරු කර සුරකින්න")}
                  run={async () => {
                    await call("marks-csv-commit", {
                      paper: csvPreview.paper_id,
                      csv: csvText,
                      reason: csvReason,
                    });
                    setCsvPreview(null);
                    setNotice(w("CSV marks imported.", "CSV ලකුණු සුරැකුවා."));
                    refresh();
                  }}
                >
                  {csvPreview.rows.some((r) => r.change === "correction") && (
                    <Field
                      name="csv_reason"
                      value={csvReason}
                      onChange={(e) => setCsvReason(e.target.value)}
                      label={w("Correction reason for updated rows", "නිවැරදි කළ පේළි සඳහා හේතුව")}
                    />
                  )}
                </Submit>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 5. Marks & correction audit trail */}
      <div className="card space-y-4">
        <h3 className="!my-0">{w("Recorded marks and correction audit", "සටහන් කළ ලකුණු සහ නිවැරදි කිරීමේ ඉතිහාසය")}</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <strong className="text-sm">{w("Latest marks", "නවතම ලකුණු")}</strong>
            {!data.marks.length && <p className="text-sm">{w("No marks recorded yet.", "තවම ලකුණු නැත.")}</p>}
            {data.marks.slice(0, 20).map((m) => (
              <div key={m.id} className="rounded-xl border border-border bg-secondary/35 p-3 text-xs">
                <p className="font-semibold text-foreground">
                  {m.login} · {m.name} · {m.paper_title}
                </p>
                <p>
                  {m.status === "scored" ? `${m.score} / ${m.max_marks}` : statusName(m.status, w)} ·{" "}
                  {w("Updated by", "යාවත්කාලීන කළේ")} {m.updated_by_login} · {formatColombo(m.updated_at)}
                </p>
                {m.topic_marks && m.topic_marks.length > 0 && (
                  <p className="mt-1 text-muted-foreground">
                    {m.topic_marks.map((t) => `${t.topic}: ${t.earned}/${t.available}`).join(" · ")}
                  </p>
                )}
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <strong className="text-sm">{w("Correction history", "නිවැරදි කිරීමේ ඉතිහාසය")}</strong>
            {!data.markHistory.length && (
              <p className="text-sm">{w("No mark changes recorded yet.", "තවම වෙනස්කම් නැත.")}</p>
            )}
            {data.markHistory.slice(0, 20).map((h) => (
              <div key={h.id} className="rounded-xl border border-border bg-secondary/35 p-3 text-xs">
                <p className="font-semibold text-foreground">
                  {h.student_login} · {h.paper_title}
                </p>
                <p>
                  {h.old_status
                    ? `${h.old_status === "scored" ? h.old_score : statusName(h.old_status, w)} → `
                    : ""}
                  {h.new_status === "scored" ? h.new_score : statusName(h.new_status, w)} ·{" "}
                  {h.actor_login} · {formatColombo(h.created)}
                </p>
                {h.new_topics && h.new_topics.length > 0 && (
                  <p className="text-muted-foreground">
                    {h.new_topics.map((t) => `${t.topic}: ${t.earned}/${t.available}`).join(" · ")}
                  </p>
                )}
                {h.reason && <small>{h.reason}</small>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <AdminCommunityDesk paperBatches={data.batches.map((b) => ({ id: b.id, title: b.title }))} />
      <AdminTutorDesk
        months={months}
        papers={data.papers.map((p) => ({
          id: p.id,
          title: p.title,
          batch_title: p.batch_title,
        }))}
      />
    </section>
  );
}
