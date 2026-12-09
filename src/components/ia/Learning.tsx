import { useState } from "react";
import { ArrowLeft, BookOpen, PlayCircle, ReceiptText } from "lucide-react";
import { DemoLayout } from "./DemoLayout";
import { useData, useWords, Submit, Field, Wait, statusName } from "./Forms";
import { YouTubeLessonPlayer } from "./YouTubeLessonPlayer";
import { call, type LessonDetail, type StudentData } from "@/lib/client";
async function encoded(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size > 2000000 || file.size === 0) throw Error("image");
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]!);
    reader.onerror = () => reject(Error("image"));
    reader.readAsDataURL(file);
  });
}
export function Learning({ classes = false }: { classes?: boolean }) {
  const w = useWords(),
    { data, error, refresh } = useData<StudentData>("student-data"),
    [opened, setOpened] = useState<LessonDetail | null>(null),
    [playerOpen, setPlayerOpen] = useState(false);
  return (
    <DemoLayout area="student">
      <div className="eyebrow">{w("Student workspace", "ශිෂ්‍ය අවකාශය")}</div>
      <h1>{classes ? w("My classes", "මගේ පන්ති") : w("Enrollments", "ලියාපදිංචි")}</h1>
      {!data ? (
        <Wait error={error} retry={refresh} />
      ) : classes ? (
        <section className="card animate-rise">
          <BookOpen className="text-primary" />
          <h2>{w("Available lessons", "ලබාගත හැකි පාඩම්")}</h2>
          {!data.lessons.length && (
            <p>
              {w(
                "Approved lessons appear during the purchased access period.",
                "අනුමත පාඩම් ප්‍රවේශ කාලය තුළ මෙහි දිස් වේ.",
              )}
            </p>
          )}
          {data.lessons.map((l) => (
            <div key={l.id} className="mb-4 border-b border-border pb-4 last:border-b-0">
              <p className="flex flex-wrap items-center gap-2">
                <strong className="text-foreground">{l.title}</strong>
                <span className="text-sm text-muted-foreground">· {l.month_name}</span>
                {l.has_video && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
                    <PlayCircle className="size-3.5" />
                    {w("YouTube recording", "YouTube පටිගත කිරීම")}
                  </span>
                )}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Submit
                  label={
                    l.has_video
                      ? w("Watch recording", "පටිගත කිරීම නරඹන්න")
                      : w("Open lesson", "පාඩම විවෘත කරන්න")
                  }
                  run={async () => {
                    setOpened(null);
                    const detail = await call<LessonDetail>("lesson?id=" + l.id);
                    setOpened(detail);
                    setPlayerOpen(Boolean(detail.video_id));
                  }}
                />
              </div>
            </div>
          ))}
          {opened && (
            <article className="notice animate-rise space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  {opened.month_name && <p className="eyebrow">{opened.month_name}</p>}
                  <h3>{opened.title}</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {opened.video_id && (
                    <button
                      type="button"
                      className="btn ghost !px-3 !py-1.5 !text-xs"
                      onClick={() => setPlayerOpen((v) => !v)}
                    >
                      <PlayCircle className="inline size-3.5" />{" "}
                      {playerOpen
                        ? w("Hide recording", "වාදකය සඟවන්න")
                        : w("Watch recording", "පටිගත කිරීම නරඹන්න")}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn ghost !px-3 !py-1.5 !text-xs"
                    onClick={() => {
                      setPlayerOpen(false);
                      setOpened(null);
                    }}
                  >
                    <ArrowLeft className="inline size-3.5" />{" "}
                    {w("Back to lessons", "පාඩම් ලැයිස්තුවට")}
                  </button>
                </div>
              </div>
              {opened.video_id && playerOpen && (
                <YouTubeLessonPlayer
                  videoId={opened.video_id}
                  title={opened.title}
                  role="student"
                  onClose={() => setPlayerOpen(false)}
                />
              )}
              {opened.video_url && !opened.video_id && (
                <p role="alert" className="notice text-sm text-destructive">
                  {w(
                    "This lesson recording link is unavailable. Please contact your teacher.",
                    "මෙම පාඩම් පටිගත කිරීමේ සබැඳිය ලබාගත නොහැක. කරුණාකර ගුරුවරයා අමතන්න.",
                  )}
                </p>
              )}
              <div className="rounded-xl border border-border bg-background/60 p-4">
                <p className="eyebrow mb-2">{w("Lesson notes", "පාඩම් සටහන්")}</p>
                <p className="whitespace-pre-wrap">{opened.body}</p>
              </div>
            </article>
          )}
        </section>
      ) : (
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {!data.catalog.length && (
            <p>{w("No months have been published yet.", "තවම මාස ප්‍රකාශයට පත් කර නැත.")}</p>
          )}
          {data.catalog.map((m) => {
            const req = data.requests.find((r) => r.month === m.id);
            return (
              <article className="card" key={m.id}>
                <ReceiptText className="text-warm" />
                <p className="eyebrow">
                  {m.batch_name} · {m.course_name}
                </p>
                <h2>{m.name}</h2>
                <p>
                  {m.starts.slice(0, 10)} → {m.ends.slice(0, 10)}
                </p>
                <h3>LKR {req?.amount ?? m.price}</h3>
                <p>{req?.instructions ?? m.instructions}</p>
                {req && (
                  <div className="notice" role="status">
                    <strong>{statusName(req.status, w)}</strong>
                    {req.note && <p>{req.note}</p>}
                    {req.reviewed && (
                      <small>
                        {w("Reviewed", "සමාලෝචනය කළේ")}:{" "}
                        {new Date(req.reviewed).toLocaleString("en-GB", {
                          timeZone: "Asia/Colombo",
                        })}
                      </small>
                    )}
                    <a
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-sm font-semibold text-primary underline"
                      href={"/api/slip/" + req.id}
                    >
                      {w("View submitted slip", "ඉදිරිපත් කළ රිසිට්පත බලන්න")}
                    </a>
                  </div>
                )}
                {(!req || req.status === "requested") && (
                  <Submit
                    label={
                      req
                        ? w("Replace slip", "රිසිට්පත වෙනස් කරන්න")
                        : w("Submit enrollment", "ලියාපදිංචිය ඉදිරිපත් කරන්න")
                    }
                    run={async (d) => {
                      await call(req ? "replace" : "enroll", {
                        month: m.id,
                        id: req?.id,
                        image: await encoded(d.get("file")),
                      });
                      refresh();
                    }}
                  >
                    <Field
                      name="file"
                      type="file"
                      accept="image/png"
                      label={w(
                        "Private bank slip (PNG, up to 2 MB)",
                        "පෞද්ගලික බැංකු රිසිට්පත (PNG, උපරිම 2 MB)",
                      )}
                    />
                  </Submit>
                )}
              </article>
            );
          })}
        </div>
      )}
    </DemoLayout>
  );
}
