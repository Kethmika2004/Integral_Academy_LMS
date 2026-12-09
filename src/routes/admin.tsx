import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ClipboardList, PlayCircle } from "lucide-react";
import { protect } from "@/lib/access";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { AdminPapersDesk } from "@/components/ia/AdminPapersDesk";
import { useData, useWords, Field, Submit, Wait, statusName } from "@/components/ia/Forms";
import { YouTubeLessonPlayer } from "@/components/ia/YouTubeLessonPlayer";
import { call, type AdminData } from "@/lib/client";
import { useAcademy } from "@/lib/demo";
import { extractYouTubeId } from "@/lib/youtube";
export const Route = createFileRoute("/admin")({ beforeLoad: protect("admin"), component: Admin });
function Admin() {
  const w = useWords(),
    { account } = Route.useRouteContext(),
    { brand, saveBrand } = useAcademy();
  const { data, error, refresh } = useData<AdminData>("admin-data"),
    [message, setMessage] = useState(""),
    [staff, setStaff] = useState<{ login: string; password: string; secret: string }>(),
    [newVideoUrl, setNewVideoUrl] = useState(""),
    [showNewPreview, setShowNewPreview] = useState(false),
    [editLessonId, setEditLessonId] = useState(""),
    [editTitle, setEditTitle] = useState(""),
    [editBody, setEditBody] = useState(""),
    [editVideoUrl, setEditVideoUrl] = useState(""),
    [showEditPreview, setShowEditPreview] = useState(false);
  const newVideoId = extractYouTubeId(newVideoUrl);
  const editVideoId = extractYouTubeId(editVideoUrl);
  const saved = w("Saved", "සුරකින ලදී");
  async function send(action: string, d: FormData) {
    await call(action, Object.fromEntries(d));
    setMessage(saved);
    refresh();
  }
  function options(key: string, label: string, items: { id: number; name: string }[]) {
    return (
      <label>
        {label}
        <select aria-label={label} name={key} required defaultValue="">
          <option value="" disabled>
            {w("Choose", "තෝරන්න")}
          </option>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const bn = w("Batch", "කණ්ඩායම"),
    cn = w("Course", "පාඨමාලාව"),
    mn = w("Priced month", "ගාස්තු සහිත මාසය"),
    ln = w("Lesson", "පාඩම");
  return (
    <DemoLayout area="admin">
      <div className="eyebrow">{account.name}</div>
      <h1>{w("Admin dashboard", "පරිපාලන පුවරුව")}</h1>
      {!data ? (
        <Wait error={error} retry={refresh} />
      ) : (
      <>
        <div className="reviewGrid animate-rise">
          <aside className="card">
            <ClipboardList className="text-primary" />
            <h2>{w("Academy desk", "ඇකඩමි අංශය")}</h2>
            <p>
              {w("Pending reviews", "පොරොත්තු ඉල්ලීම්")} ·{" "}
              {data.requests.filter((r) => r.status === "pending").length}
            </p>
            <details open={(data.emailJobs?.filter((j) => j.status === "failed").length || 0) > 0}>
              <summary>
                {w("Email delivery", "ඊමේල් බෙදාහැරීම")} ·{" "}
                {data.mailMode === "smtp" ? "SMTP" : w("Local inbox", "දේශීය තැපැල් පෙට්ටිය")}
                {(data.emailJobs?.filter((j) => j.status === "failed").length || 0) > 0
                  ? ` · ${data.emailJobs?.filter((j) => j.status === "failed").length} ${w("failed", "අසාර්ථකයි")}`
                  : ""}
              </summary>
              <div className="mt-2 space-y-2 text-xs">
                {!data.emailJobs?.length ? (
                  <p className="text-muted-foreground">
                    {w("No email delivery jobs recorded yet.", "තවම ඊමේල් වාර්තා නැත.")}
                  </p>
                ) : (
                  data.emailJobs.slice(0, 12).map((j) => (
                    <div
                      key={j.id}
                      className="rounded-xl border border-border bg-background/60 p-2.5 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <strong>
                          #{j.id} · {j.kind}
                        </strong>
                        <span
                          className={
                            j.status === "failed"
                              ? "font-semibold text-destructive"
                              : j.status === "sent"
                                ? "font-semibold text-success"
                                : "font-semibold text-warm"
                          }
                        >
                          {j.status} ({j.attempts}/{j.max_attempts} · {j.transport})
                        </span>
                      </div>
                      <p className="truncate text-muted-foreground">{j.recipient}</p>
                      {j.last_error && (
                        <p role="alert" className="text-destructive">
                          {j.last_error}
                        </p>
                      )}
                      {j.status === "failed" && (
                        <Submit
                          label={w("Retry delivery", "නැවත උත්සාහ කරන්න")}
                          run={async () => {
                            await call("email-retry", { id: j.id });
                            setMessage(saved);
                            refresh();
                          }}
                        />
                      )}
                    </div>
                  ))
                )}
              </div>
            </details>
            <details>
              <summary>{w("Course catalog", "පාඨමාලා නාමාවලිය")}</summary>
              <Submit label={w("Create batch", "කණ්ඩායම සාදන්න")} run={(d) => send("batch", d)}>
                <Field name="name" label={bn} />
              </Submit>
              <Submit label={w("Create course", "පාඨමාලාව සාදන්න")} run={(d) => send("course", d)}>
                {options("batch", bn, data.batches)}
                <Field name="name" label={cn} />
              </Submit>
              <Submit label={w("Create month", "මාසය සාදන්න")} run={(d) => send("month", d)}>
                {options("course", cn, data.courses)}
                <Field label={mn} name="name" />
                <Field
                  label={w("Price in LKR", "ගාස්තුව රුපියල්")}
                  name="price"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={10000000}
                />
                <Field name="starts" type="date" label={w("Access starts", "ප්‍රවේශය ඇරඹේ")} />
                <Field name="ends" type="date" label={w("Access ends", "ප්‍රවේශය අවසන්")} />
                <Field name="instructions" label={w("Payment instructions", "ගෙවීම් උපදෙස්")} />
              </Submit>
              <Submit
                label={w("Create lesson", "පාඩම සාදන්න")}
                run={async (d) => {
                  await send("new-lesson", d);
                  setNewVideoUrl("");
                  setShowNewPreview(false);
                }}
              >
                {options("month", mn, data.months)}
                <Field name="title" label={ln} />
                <Field
                  name="video_url"
                  type="url"
                  required={false}
                  value={newVideoUrl}
                  onChange={(e) => {
                    setNewVideoUrl(e.target.value);
                    if (!extractYouTubeId(e.target.value)) setShowNewPreview(false);
                  }}
                  placeholder="https://youtu.be/... or https://www.youtube.com/live/..."
                  label={w(
                    "YouTube recording link (watch, youtu.be, or live)",
                    "YouTube පටිගත කිරීමේ සබැඳිය (watch, youtu.be, හෝ live)",
                  )}
                />
                {newVideoUrl.trim() && (
                  <div className="my-2 space-y-2 text-xs">
                    {newVideoId ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-primary/15 px-2.5 py-1 font-semibold text-primary">
                          {w("Valid YouTube ID", "වලංගු YouTube අංකය")}: {newVideoId}
                        </span>
                        <button
                          type="button"
                          className="btn ghost !px-3 !py-1 !text-xs"
                          onClick={() => setShowNewPreview((v) => !v)}
                        >
                          <PlayCircle className="inline size-3.5" />{" "}
                          {showNewPreview
                            ? w("Hide preview", "පෙරදසුන සඟවන්න")
                            : w("Preview recording", "පටිගත කිරීම පෙරදසුන් කරන්න")}
                        </button>
                      </div>
                    ) : (
                      <p role="alert" className="text-destructive">
                        {w(
                          "Enter a valid YouTube watch, youtu.be, embed, or live recording URL.",
                          "වලංගු YouTube watch, youtu.be, embed, හෝ live සබැඳියක් ඇතුළත් කරන්න.",
                        )}
                      </p>
                    )}
                    {showNewPreview && newVideoId && (
                      <YouTubeLessonPlayer
                        videoId={newVideoId}
                        title={w("Lesson recording preview", "පාඩම් පටිගත කිරීමේ පෙරදසුන")}
                        role="admin"
                        onClose={() => setShowNewPreview(false)}
                      />
                    )}
                  </div>
                )}
                <label>
                  {w("Lesson content", "පාඩම් අන්තර්ගතය")}
                  <textarea name="body" required maxLength={8000} />
                </label>
              </Submit>
              {data.lessons?.length > 0 && (
                <div className="mt-4 border-t border-border pt-4">
                  <label>
                    {w("Edit existing lesson & recording", "පවතින පාඩම සහ පටිගත කිරීම සංස්කරණය")}
                    <select
                      aria-label={w("Select existing lesson", "පවතින පාඩම තෝරන්න")}
                      value={editLessonId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setEditLessonId(nextId);
                        setShowEditPreview(false);
                        const found = data.lessons.find((l) => String(l.id) === nextId);
                        if (found) {
                          setEditTitle(found.title);
                          setEditBody(found.body);
                          setEditVideoUrl(found.video_url || "");
                        }
                      }}
                    >
                      <option value="">{w("Choose lesson to edit", "සංස්කරණයට පාඩම තෝරන්න")}</option>
                      {data.lessons.map((l) => (
                        <option key={l.id} value={l.id}>
                          #{l.id} · {l.month_name} — {l.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  {editLessonId && (
                    <Submit
                      label={w("Save lesson changes", "පාඩම් වෙනස්කම් සුරකින්න")}
                      run={async () => {
                        await call("lesson-save", {
                          id: Number(editLessonId),
                          title: editTitle,
                          body: editBody,
                          video_url: editVideoUrl,
                        });
                        setMessage(saved);
                        refresh();
                      }}
                    >
                      <Field
                        name="edit_title"
                        label={ln}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                      />
                      <Field
                        name="edit_video_url"
                        type="url"
                        required={false}
                        value={editVideoUrl}
                        onChange={(e) => {
                          setEditVideoUrl(e.target.value);
                          if (!extractYouTubeId(e.target.value)) setShowEditPreview(false);
                        }}
                        placeholder="https://www.youtube.com/watch?v=..."
                        label={w("YouTube recording link", "YouTube පටිගත කිරීමේ සබැඳිය")}
                      />
                      {editVideoUrl.trim() && (
                        <div className="my-2 space-y-2 text-xs">
                          {editVideoId ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-primary/15 px-2.5 py-1 font-semibold text-primary">
                                {w("Valid YouTube ID", "වලංගු YouTube අංකය")}: {editVideoId}
                              </span>
                              <button
                                type="button"
                                className="btn ghost !px-3 !py-1 !text-xs"
                                onClick={() => setShowEditPreview((v) => !v)}
                              >
                                <PlayCircle className="inline size-3.5" />{" "}
                                {showEditPreview
                                  ? w("Hide preview", "පෙරදසුන සඟවන්න")
                                  : w("Preview recording", "පටිගත කිරීම පෙරදසුන් කරන්න")}
                              </button>
                            </div>
                          ) : (
                            <p role="alert" className="text-destructive">
                              {w(
                                "Enter a valid YouTube watch, youtu.be, embed, or live recording URL.",
                                "වලංගු YouTube watch, youtu.be, embed, හෝ live සබැඳියක් ඇතුළත් කරන්න.",
                              )}
                            </p>
                          )}
                          {showEditPreview && editVideoId && (
                            <YouTubeLessonPlayer
                              videoId={editVideoId}
                              title={editTitle || w("Lesson recording preview", "පාඩම් පෙරදසුන")}
                              role="admin"
                              onClose={() => setShowEditPreview(false)}
                            />
                          )}
                        </div>
                      )}
                      <label>
                        {w("Lesson content", "පාඩම් අන්තර්ගතය")}
                        <textarea
                          name="edit_body"
                          required
                          maxLength={8000}
                          value={editBody}
                          onChange={(e) => setEditBody(e.target.value)}
                        />
                      </label>
                    </Submit>
                  )}
                </div>
              )}
            </details>
            <details>
              <summary>{w("Academy settings", "ඇකඩමි සැකසුම්")}</summary>
              <Submit
                label={w("Save brand", "වෙනස්කම් සුරකින්න")}
                run={async (d) => {
                  await saveBrand({
                    name: String(d.get("name")),
                    tagline: String(d.get("tagline")),
                  });
                  setMessage(saved);
                }}
              >
                <Field
                  label={w("Academy name", "ඇකඩමියේ නම")}
                  name="name"
                  defaultValue={brand.name}
                />
                <Field
                  label={w("Motto", "ආදර්ශ පාඨය")}
                  name="tagline"
                  defaultValue={brand.tagline}
                />
              </Submit>
            </details>
            {account.role === "owner" && (
              <details>
                <summary>{w("Staff provisioning", "කාර්ය මණ්ඩල ගිණුම්")}</summary>
                <Submit
                  label={w("Issue staff credentials", "කාර්ය මණ්ඩල ගිණුම සාදන්න")}
                  run={async (d) => setStaff(await call("staff", Object.fromEntries(d)))}
                >
                  <Field label={w("Staff name", "නම")} name="name" />
                  <Field label={w("Staff email", "ඊමේල්")} type="email" name="email" />
                </Submit>
                {staff && (
                  <p className="notice">
                    {w(
                      "Private handover: ID, temporary password and authenticator key",
                      "පෞද්ගලික භාරදීම: අංකය, මුරපදය හා යෙදුම් යතුර",
                    )}
                    <br />
                    {staff.login}
                    <br />
                    {staff.password}
                    <br />
                    {staff.secret}
                  </p>
                )}
              </details>
            )}
            <p role="status">{message}</p>
          </aside>
          <section className="card">
            <h2>{w("Enrollment review", "ලියාපදිංචි සමාලෝචනය")}</h2>
            {!data.requests.length && (
              <p>
                {w(
                  "New bank slips will appear here for review.",
                  "නව බැංකු රිසිට්පත් මෙහි දිස් වේ.",
                )}
              </p>
            )}
            {data.requests.map((r) => (
              <article key={r.id} className="mb-5 border-b border-border pb-5">
                <h3>
                  {r.name} · {r.login}
                </h3>
                <p>
                  {r.month_name} · LKR {r.amount}
                </p>
                <p>{r.instructions}</p>
                <strong>{statusName(r.status, w)}</strong>
                {r.reviewed && (
                  <small>
                    {w("Reviewed by", "සමාලෝචනය කළේ")} {r.reviewer_name} ·{" "}
                    {new Date(r.reviewed).toLocaleString("en-GB", { timeZone: "Asia/Colombo" })}
                  </small>
                )}
                {r.note && <p>{r.note}</p>}
                <a
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline"
                  href={"/api/slip/" + r.id}
                >
                  {w("Open private slip", "පෞද්ගලික රිසිට්පත බලන්න")}
                </a>
                {["pending", "approved"].includes(r.status) && (
                  <Submit
                    label={w("Record decision", "තීරණය සුරකින්න")}
                    run={async (d) => {
                      await call("review", { ...Object.fromEntries(d), id: r.id });
                      refresh();
                    }}
                  >
                    <label>
                      {w("Decision", "තීරණය")}
                      <select name="status">
                        {(r.status === "approved"
                          ? ["revoked"]
                          : ["approved", "requested", "rejected"]
                        ).map((s) => (
                          <option key={s} value={s}>
                            {statusName(s, w)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Field
                      label={w(
                        "Reason (required except for approval)",
                        "හේතුව (අනුමත කිරීමට හැර අවශ්‍යයි)",
                      )}
                      name="note"
                      required={false}
                      maxLength={500}
                    />
                  </Submit>
                )}
                <details>
                  <summary>{w("Review history", "සමාලෝචන ඉතිහාසය")}</summary>
                  {data.history
                    .filter((h) => h.enrollment === r.id)
                    .map((h, i) => (
                      <p key={i}>
                        {statusName(h.action, w)} · {h.actor} ·{" "}
                        {new Date(h.created).toLocaleString("en-GB", { timeZone: "Asia/Colombo" })}{" "}
                        {h.note}
                      </p>
                    ))}
                </details>
              </article>
            ))}
          </section>
        </div>
        <AdminPapersDesk months={data.months} />
      </>
      )}
    </DemoLayout>
  );
}
