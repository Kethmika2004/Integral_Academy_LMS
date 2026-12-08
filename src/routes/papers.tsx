import { createFileRoute } from "@tanstack/react-router";
import { Clock, Download, FileText, Lock, ShieldCheck } from "lucide-react";
import { protect } from "@/lib/access";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { Submit, Wait, statusName, useData, useWords } from "@/components/ia/Forms";
import { call, type PapersData } from "@/lib/client";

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

function PapersPage() {
  const w = useWords();
  const { data, error, refresh } = useData<PapersData>("papers-data");

  return (
    <DemoLayout area="student">
      <div className="eyebrow">{w("Paper batches and PDFs", "ප්‍රශ්න පත්‍ර කණ්ඩායම් සහ PDF")}</div>
      <h1>{w("Papers", "ප්‍රශ්න පත්‍ර")}</h1>
      <p className="max-w-2xl">
        {w(
          "Paper batch access is approved separately from monthly course enrollments unless explicitly bundled. Release dates and times follow Asia/Colombo time.",
          "පාඨමාලා මාසික ලියාපදිංචියෙන් වෙනම ප්‍රශ්න පත්‍ර කණ්ඩායම් අනුමැතිය ලබාගත යුතුය. නිකුත් කිරීමේ වේලාවන් ශ්‍රී ලංකා වේලාවෙන් (Asia/Colombo) ක්‍රියාත්මක වේ.",
        )}
      </p>

      {!data ? (
        <Wait error={error} retry={refresh} />
      ) : (
        <div className="mt-6 space-y-8 animate-rise">
          <section className="space-y-4">
            <h2>{w("Paper batches", "ප්‍රශ්න පත්‍ර කණ්ඩායම්")}</h2>
            {!data.batches.length && (
              <p className="card">
                {w("No paper batches have been published yet.", "තවම ප්‍රශ්න පත්‍ර කණ්ඩායම් නොමැත.")}
              </p>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              {data.batches.map((b) => (
                <article key={b.id} className="card space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="eyebrow">
                        {b.exam_year} · {b.class_name}
                      </p>
                      <h3>{b.title}</h3>
                    </div>
                    <ShieldCheck className="size-5 shrink-0 text-primary" />
                  </div>
                  <p className="text-sm">
                    {w("Assessment window", "ඇගයීම් කාලය")}: {b.active_window}
                  </p>
                  {b.bundled_month_name ? (
                    <small>
                      {w("Bundled with course month", "පාඨමාලා මාසය සමඟ බැඳී ඇත")}:{" "}
                      {b.bundled_month_name}
                    </small>
                  ) : (
                    <small>
                      {w(
                        "Separate paper batch grant required.",
                        "වෙනම ප්‍රශ්න පත්‍ර කණ්ඩායම් අනුමැතිය අවශ්‍යයි.",
                      )}
                    </small>
                  )}
                  <div className="notice" role="status">
                    <strong>{statusName(b.status, w)}</strong>
                    {b.note && <p>{b.note}</p>}
                  </div>
                  {(b.status === "none" || b.status === "rejected") && (
                    <Submit
                      label={
                        b.status === "rejected"
                          ? w("Request access again", "නැවත ප්‍රවේශය ඉල්ලන්න")
                          : w("Request batch access", "කණ්ඩායම් ප්‍රවේශය ඉල්ලන්න")
                      }
                      run={async () => {
                        await call("paper-access-request", { paper_batch: b.id });
                        refresh();
                      }}
                    />
                  )}
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2>{w("Papers and marking schemes", "ප්‍රශ්න පත්‍ර සහ ලකුණු දීමේ පටිපාටි")}</h2>
            {!data.papers.length && (
              <p className="card">
                {w("No papers have been uploaded yet.", "තවම ප්‍රශ්න පත්‍ර උඩුගත කර නැත.")}
              </p>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              {data.papers.map((p) => (
                <article key={p.id} className="card space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="eyebrow">
                        {p.batch_title} · {p.assessment_window}
                      </p>
                      <h3>{p.title}</h3>
                    </div>
                    <FileText className="size-5 shrink-0 text-warm" />
                  </div>
                  <p className="text-sm">
                    {w("Maximum marks", "උපරිම ලකුණු")}: {p.max_marks}
                  </p>

                  <div className="notice space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{w("Question paper", "ප්‍රශ්න පත්‍රය")}</strong>
                      <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold">
                        {statusName(p.paper_status, w)}
                      </span>
                    </div>
                    <small className="flex items-center gap-1.5">
                      <Clock className="size-3.5" />
                      {w("Colombo release", "නිකුත් කිරීම (Colombo)")}:{" "}
                      {formatColombo(p.paper_release_at)}
                    </small>
                    {p.paper_status === "available" ? (
                      <div className="flex flex-wrap gap-3 pt-1 text-sm font-semibold">
                        <a
                          href={`/api/paper-file/${p.id}/paper`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary underline"
                        >
                          {w("Open paper PDF", "ප්‍රශ්න පත්‍රය විවෘත කරන්න")}
                        </a>
                        <a
                          href={`/api/paper-file/${p.id}/paper?download=1`}
                          className="inline-flex items-center gap-1 text-primary underline"
                        >
                          <Download className="size-3.5" />
                          {w("Download", "බාගන්න")}
                        </a>
                      </div>
                    ) : (
                      <small className="flex items-center gap-1.5">
                        <Lock className="size-3.5" />
                        {p.paper_status === "awaiting_approval"
                          ? w(
                              "Request and wait for batch approval to unlock.",
                              "විවෘත කිරීමට කණ්ඩායම් අනුමැතිය අවශ්‍යයි.",
                            )
                          : w(
                              "Locked until the scheduled release time.",
                              "නියමිත වේලාව දක්වා අගුළු දමා ඇත.",
                            )}
                      </small>
                    )}
                  </div>

                  <div className="notice space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{w("Marking scheme", "ලකුණු දීමේ පටිපාටිය")}</strong>
                      <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold">
                        {p.scheme_status === "none"
                          ? w("Not uploaded yet", "තවම උඩුගත කර නැත")
                          : statusName(p.scheme_status, w)}
                      </span>
                    </div>
                    {p.scheme_release_at && (
                      <small className="flex items-center gap-1.5">
                        <Clock className="size-3.5" />
                        {w("Scheme release", "පටිපාටිය නිකුත් කිරීම")}:{" "}
                        {formatColombo(p.scheme_release_at)}
                      </small>
                    )}
                    {p.scheme_status === "available" ? (
                      <div className="flex flex-wrap gap-3 pt-1 text-sm font-semibold">
                        <a
                          href={`/api/paper-file/${p.id}/scheme`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary underline"
                        >
                          {w("Open marking scheme PDF", "ලකුණු පටිපාටිය විවෘත කරන්න")}
                        </a>
                        <a
                          href={`/api/paper-file/${p.id}/scheme?download=1`}
                          className="inline-flex items-center gap-1 text-primary underline"
                        >
                          <Download className="size-3.5" />
                          {w("Download", "බාගන්න")}
                        </a>
                      </div>
                    ) : (
                      <small className="flex items-center gap-1.5">
                        <Lock className="size-3.5" />
                        {p.scheme_status === "upcoming"
                          ? w(
                              "Marking scheme stays locked until its own release time.",
                              "ලකුණු දීමේ පටිපාටිය එහි නියමිත වේලාව දක්වා අගුළු දමා ඇත.",
                            )
                          : p.scheme_status === "awaiting_approval"
                            ? w("Batch approval required.", "කණ්ඩායම් අනුමැතිය අවශ්‍යයි.")
                            : w(
                                "Your tutor has not uploaded a marking scheme yet.",
                                "ගුරුවරයා තවම ලකුණු පටිපාටිය උඩුගත කර නැත.",
                              )}
                      </small>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </DemoLayout>
  );
}
