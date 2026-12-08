import { useState } from "react";
import { BookOpen, PlayCircle, ReceiptText } from "lucide-react";
import { DemoLayout } from "./DemoLayout";
import { useData, useWords, Submit, Field, Wait, statusName } from "./Forms";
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
    [opened, setOpened] = useState<LessonDetail | null>(null);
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
                <span>{l.month_name}</span>
                {l.has_video && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
                    <PlayCircle className="size-3.5" />
                    {w("YouTube recording", "YouTube පටිගත කිරීම")}
                  </span>
                )}
              </p>
              <Submit
                label={l.title}
                run={async () => {
                  setOpened(null);
                  setOpened(await call<LessonDetail>("lesson?id=" + l.id));
                }}
              />
            </div>
          ))}
          {opened && (
            <article className="notice animate-rise space-y-4">
              <h3>{opened.title}</h3>
              {opened.video_id && (
                <div className="aspect-video w-full overflow-hidden rounded-2xl border border-border bg-background shadow-glow">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${opened.video_id}?rel=0&modestbranding=1`}
                    title={opened.title}
                    className="size-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              )}
              <p className="whitespace-pre-wrap">{opened.body}</p>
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
