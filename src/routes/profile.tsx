import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Award, Compass, Image as ImageIcon, Sparkles, TrendingUp } from "lucide-react";
import { protect } from "@/lib/access";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { Avatar } from "@/components/ia/bits";
import { Field, Submit, Wait, statusName, useData, useWords } from "@/components/ia/Forms";
import { MarksTrendChart } from "@/components/ia/MarksTrendChart";
import { ProfileMilestones } from "@/components/ia/ProfileMilestones";
import { TopicRadarChart } from "@/components/ia/TopicRadarChart";
import { call, type ProfileData } from "@/lib/client";

export const Route = createFileRoute("/profile")({
  beforeLoad: protect("student"),
  component: ProfilePage,
});

async function encodeImage(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size === 0 || file.size > 2000000) throw Error("image");
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(Error("image"));
    reader.readAsDataURL(file);
  });
  return { image: base64, mime: file.type };
}

function ProfilePage() {
  const w = useWords();
  const { data, error, refresh } = useData<ProfileData>("profile-data");
  const [imgVersion, setImgVersion] = useState(1);
  const [savedMsg, setSavedMsg] = useState("");

  return (
    <DemoLayout area="student">
      <div className="eyebrow">{w("Student profile and marks", "ශිෂ්‍ය පැතිකඩ සහ ලකුණු")}</div>
      <h1>{w("Profile", "පැතිකඩ")}</h1>

      {!data ? (
        <Wait error={error} retry={refresh} />
      ) : (
        <div className="mt-5 space-y-6 animate-rise">
          <section className="card overflow-hidden !p-0">
            <div className="relative h-40 w-full overflow-hidden bg-brand md:h-52">
              {data.profile.has_cover ? (
                <img
                  src={`/api/profile-image/cover?v=${imgVersion}`}
                  alt={w("Profile cover", "පැතිකඩ කවරය")}
                  className="size-full object-cover"
                />
              ) : (
                <div className="bg-grid size-full opacity-50" />
              )}
            </div>
            <div className="flex flex-wrap items-end gap-4 p-6">
              <div className="-mt-16 rounded-full border-4 border-card bg-card shadow-glow">
                {data.profile.has_avatar ? (
                  <img
                    src={`/api/profile-image/avatar?v=${imgVersion}`}
                    alt={data.profile.name}
                    className="size-24 rounded-full object-cover"
                  />
                ) : (
                  <Avatar name={data.profile.name} size="xl" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="!my-0">{data.profile.name}</h2>
                <p className="font-mono text-sm">{data.profile.login}</p>
              </div>
            </div>
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <section className="card space-y-4">
              <ImageIcon className="text-primary" />
              <h2>{w("Profile images", "පැතිකඩ ඡායාරූප")}</h2>
              <Submit
                label={w("Upload profile picture", "පැතිකඩ ඡායාරූපය උඩුගත කරන්න")}
                run={async (d) => {
                  const payload = await encodeImage(d.get("avatar"));
                  await call("profile-image-upload", { kind: "avatar", ...payload });
                  setImgVersion((n) => n + 1);
                  setSavedMsg(w("Profile picture updated.", "පැතිකඩ ඡායාරූපය යාවත්කාලීන කළා."));
                  refresh();
                }}
              >
                <Field
                  name="avatar"
                  type="file"
                  accept="image/png,image/jpeg"
                  label={w("Profile picture (PNG or JPEG, up to 2 MB)", "පැතිකඩ ඡායාරූපය (PNG හෝ JPEG)")}
                />
              </Submit>

              <Submit
                label={w("Upload cover image", "කවර ඡායාරූපය උඩුගත කරන්න")}
                run={async (d) => {
                  const payload = await encodeImage(d.get("cover"));
                  await call("profile-image-upload", { kind: "cover", ...payload });
                  setImgVersion((n) => n + 1);
                  setSavedMsg(w("Cover image updated.", "කවර ඡායාරූපය යාවත්කාලීන කළා."));
                  refresh();
                }}
              >
                <Field
                  name="cover"
                  type="file"
                  accept="image/png,image/jpeg"
                  label={w("Cover image (PNG or JPEG, up to 2 MB)", "කවර ඡායාරූපය (PNG හෝ JPEG)")}
                />
              </Submit>
              {savedMsg && (
                <p role="status" className="notice">
                  {savedMsg}
                </p>
              )}
            </section>

            <section className="card space-y-4">
              <Award className="text-warm" />
              <h2>{w("Top 3 strip preferences", "ඉහළම 3 ලැයිස්තු සැකසුම්")}</h2>
              <p className="text-sm">
                {w(
                  "Appearance on the Student Home Top 3 strip is strictly opt in. You may set an alias so your full name is not shown.",
                  "ශිෂ්‍ය මුල් පිටුවේ ඉහළම 3 ලැයිස්තුවට එක්වීම ඔබේ කැමැත්ත මත සිදුවේ. අවශ්‍ය නම් අන්වර්ථ නමක් යෙදිය හැක.",
                )}
              </p>
              <Submit
                label={w("Save leaderboard settings", "සැකසුම් සුරකින්න")}
                run={async (d) => {
                  await call("profile-save", {
                    leaderboard_opt_in: d.get("leaderboard_opt_in") === "on",
                    leaderboard_alias: String(d.get("leaderboard_alias") || ""),
                  });
                  setSavedMsg(
                    w("Leaderboard preferences saved.", "ලැයිස්තු සැකසුම් සුරකින ලදී."),
                  );
                  refresh();
                }}
              >
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    name="leaderboard_opt_in"
                    defaultChecked={data.profile.leaderboard_opt_in}
                  />
                  <span>
                    {w("Opt in to appear on the Top 3 strip", "ඉහළම 3 ලැයිස්තුවේ පෙනී සිටීමට කැමතියි")}
                  </span>
                </label>
                <Field
                  name="leaderboard_alias"
                  required={false}
                  maxLength={40}
                  defaultValue={data.profile.leaderboard_alias}
                  placeholder={w("Optional display alias", "විකල්ප අන්වර්ථ නම")}
                  label={w("Leaderboard alias (optional)", "අන්වර්ථ නම (විකල්ප)")}
                />
              </Submit>
            </section>
          </div>

          <section className="card space-y-4">
            <TrendingUp className="text-primary" />
            <h2>{w("Marks trend vs batch average", "ලකුණු ප්‍රගතිය සහ කණ්ඩායම් සාමාන්‍යය")}</h2>
            <MarksTrendChart marks={data.marks} />
          </section>

          <section className="card space-y-4">
            <Compass className="text-primary" />
            <h2>{w("Topic accuracy breakdown", "මාතෘකා අනුව නිරවද්‍යතාව")}</h2>
            <TopicRadarChart
              topics={data.topic_accuracy || []}
              ready={Boolean(data.topic_radar_ready)}
            />
          </section>

          <section className="card space-y-4">
            <Sparkles className="text-warm" />
            <h2>{w("Earned milestones & badges", "සන්ධිස්ථාන සහ පදක්කම්")}</h2>
            <ProfileMilestones milestones={data.milestones || []} />
          </section>

          <section className="card space-y-4">
            <h2>{w("My paper history", "මගේ ප්‍රශ්න පත්‍ර ඉතිහාසය")}</h2>
            {!data.marks.length ? (
              <p>
                {w(
                  "No paper marks have been recorded for your account yet.",
                  "ඔබේ ගිණුම සඳහා තවම ප්‍රශ්න පත්‍ර ලකුණු සටහන් කර නැත.",
                )}
              </p>
            ) : (
              <div className="space-y-3">
                {data.marks.map((m) => (
                  <article
                    key={m.id}
                    className="rounded-2xl border border-border bg-secondary/40 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="eyebrow">
                          {m.batch_title} · {m.assessment_window}
                          {m.topic ? ` · ${m.topic}` : ""}
                        </p>
                        <h3 className="!my-1">{m.paper_title}</h3>
                      </div>
                      <div className="text-right">
                        {m.status === "scored" && m.score !== null ? (
                          <strong className="text-lg text-primary">
                            {m.score} / {m.max_marks} ({m.percentage}%)
                          </strong>
                        ) : (
                          <strong className="rounded-full border border-border px-3 py-1 text-sm">
                            {statusName(m.status, w)}
                          </strong>
                        )}
                      </div>
                    </div>
                    <p className="mt-2 text-sm">
                      {m.cohort_eligible && m.batch_avg_pct !== null
                        ? `${w("Anonymized batch average", "කණ්ඩායම් සාමාන්‍යය")}: ${m.batch_avg_pct}%`
                        : w(
                            `Batch average hidden until at least ${m.cohort_min} students are scored.`,
                            `අවම සිසුන් ${m.cohort_min} දෙනෙකු ලකුණු ලැබූ පසු කණ්ඩායම් සාමාන්‍යය පෙන්වයි.`,
                          )}
                    </p>
                    {m.topic_marks && m.topic_marks.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.topic_marks.map((tm) => (
                          <span
                            key={tm.topic}
                            className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-medium"
                          >
                            {tm.topic}: {tm.earned}/{tm.available}
                          </span>
                        ))}
                      </div>
                    )}
                    {m.note && <small>{m.note}</small>}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </DemoLayout>
  );
}
