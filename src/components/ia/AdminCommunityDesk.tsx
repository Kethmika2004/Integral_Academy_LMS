import { useState } from "react";
import { Award, ExternalLink, Flag, MessageCircle, Sparkles } from "lucide-react";
import { Field, Submit, Wait, useData, useWords } from "./Forms";
import { AdminDiscoveryDesk } from "./AdminDiscoveryDesk";
import { RichTex } from "./Tex";
import { call, type AdminCommunityData, type GroupItem } from "@/lib/client";

async function encodeImageOptional(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > 2000000) throw Error("image");
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(Error("image"));
    reader.readAsDataURL(file);
  });
  return { base64, mime: file.type };
}

export function AdminCommunityDesk({
  paperBatches,
}: {
  paperBatches: { id: number; title: string }[];
}) {
  const w = useWords();
  const { data, error, refresh } = useData<AdminCommunityData>("admin-community-data");
  const { data: groupsData, refresh: refreshGroups } = useData<{ groups: GroupItem[] }>("groups-data");
  const [notice, setNotice] = useState("");
  const [challengeBody, setChallengeBody] = useState("");
  const [challengeAudience, setChallengeAudience] = useState<"academy" | "public" | "batch">("public");
  const [showPreview, setShowPreview] = useState(false);

  if (!data) {
    return (
      <section className="card mt-6">
        <Wait error={error} retry={refresh} />
      </section>
    );
  }

  return (
    <section
      aria-label={w("Community moderation and groups desk", "ප්‍රජා පාලන සහ කණ්ඩායම් අංශය")}
      className="mt-8 space-y-6 animate-rise"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow">{w("Phase 4 desk", "ප්‍රජා පුවරුව සහ පණිවිඩ")}</p>
          <h2>
            {w(
              "Challenges, endorsements, curation, moderation and batch groups",
              "අභියෝග, අනුමැති, බාහිර මූලාශ්‍ර, පාලනය සහ කණ්ඩායම්",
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
        {/* 1. Publish Problem of the Week (explicit Public publication step) */}
        <div className="card space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="text-warm" />
            <h3 className="!my-0">{w("Publish Problem of the Week", "සතියේ ගැටලුව පළ කරන්න")}</h3>
          </div>
          <Submit
            label={w("Publish challenge", "අභියෝගය පළ කරන්න")}
            run={async (d) => {
              const img = await encodeImageOptional(d.get("diagram"));
              await call("post-create", {
                kind: "challenge",
                audience: challengeAudience,
                paper_batch: challengeAudience === "batch" ? Number(d.get("paper_batch")) : null,
                topic: String(d.get("topic") || ""),
                language: String(d.get("language") || "both"),
                title: String(d.get("title") || ""),
                body: challengeBody,
                hint: String(d.get("hint") || ""),
                solution: String(d.get("solution") || ""),
                media: img?.base64 || "",
                media_mime: img?.mime || "",
              });
              setChallengeBody("");
              setNotice(w("Problem of the Week published.", "සතියේ ගැටලුව පළ කළා."));
              refresh();
            }}
          >
            <label>
              {w("Challenge audience", "ප්‍රේක්ෂකය")}
              <select
                aria-label={w("Challenge audience", "ප්‍රේක්ෂකය")}
                name="audience"
                value={challengeAudience}
                onChange={(e) => setChallengeAudience(e.target.value as "academy" | "public" | "batch")}
              >
                <option value="public">
                  {w("Public challenge (shareable link, private replies stay hidden)", "පොදු අභියෝගය (බෙදාගත හැක, පිළිතුරු පෞද්ගලිකයි)")}
                </option>
                <option value="academy">{w("Academy members only", "ඇකඩමි සිසුන්ට පමණයි")}</option>
                {paperBatches.length > 0 && (
                  <option value="batch">{w("Specific paper batch only", "විශේෂිත කණ්ඩායමකට පමණයි")}</option>
                )}
              </select>
            </label>
            {challengeAudience === "batch" && (
              <label>
                {w("Target paper batch", "ඉලක්ක කණ්ඩායම")}
                <select aria-label={w("Target paper batch", "ඉලක්ක කණ්ඩායම")} name="paper_batch" required defaultValue="">
                  <option value="" disabled>
                    {w("Choose batch", "තෝරන්න")}
                  </option>
                  {paperBatches.map((pb) => (
                    <option key={pb.id} value={pb.id}>
                      {pb.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Field name="topic" placeholder="Integration, Kinematics" label={w("Topic", "මාතෘකාව")} />
            <Field name="title" label={w("Challenge title", "අභියෝගයේ ශීර්ෂය")} />
            <label>
              {w("Question (Sinhala, English, or LaTeX $...$ / $$...$$)", "ගැටලුව")}
              <textarea
                name="body"
                required
                rows={3}
                value={challengeBody}
                onChange={(e) => setChallengeBody(e.target.value)}
              />
            </label>
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="text-xs font-semibold text-primary underline"
            >
              {showPreview ? w("Hide preview", "පෙරදසුන සඟවන්න") : w("Preview equations", "සමීකරණ පෙරදසුන")}
            </button>
            {showPreview && challengeBody.trim() && (
              <div className="notice whitespace-pre-wrap text-sm">
                <RichTex text={challengeBody} />
              </div>
            )}
            <Field
              name="diagram"
              type="file"
              required={false}
              accept="image/png,image/jpeg"
              label={w("Optional diagram (PNG or JPEG)", "විකල්ප රූප සටහන")}
            />
            <label>
              {w("Hint (optional)", "ඉඟිය (විකල්ප)")}
              <textarea name="hint" rows={2} />
            </label>
            <label>
              {w("Official solution (revealed separately)", "නිල විසඳුම (වෙනම පෙන්වයි)")}
              <textarea name="solution" rows={3} />
            </label>
          </Submit>
        </div>

        {/* 2. Curate External Articles & Reels + Batch Groups */}
        <div className="space-y-6">
          <div className="card space-y-4">
            <div className="flex items-center gap-2">
              <ExternalLink className="text-primary" />
              <h3 className="!my-0">{w("Curate external article or reel", "බාහිර ලිපියක් හෝ වීඩියෝවක් එක් කරන්න")}</h3>
            </div>
            <Submit
              label={w("Publish curated item", "බාහිර අන්තර්ගතය පළ කරන්න")}
              run={async (d) => {
                await call("post-create", {
                  kind: "curated",
                  audience: "academy",
                  topic: String(d.get("topic") || ""),
                  language: String(d.get("language") || "both"),
                  title: String(d.get("title") || ""),
                  body: String(d.get("body") || ""),
                  external_url: String(d.get("external_url") || ""),
                  external_creator: String(d.get("external_creator") || ""),
                });
                setNotice(w("External curated resource added.", "බාහිර මූලාශ්‍රය එක් කළා."));
                refresh();
              }}
            >
              <Field name="title" label={w("Curated title", "ශීර්ෂය")} />
              <Field name="external_creator" label={w("Creator credit", "නිර්මාපකයාගේ නම")} />
              <Field
                name="external_url"
                type="url"
                placeholder="https://youtu.be/... or https://..."
                label={w("Permitted embed or source URL", "අවසර ලත් සබැඳිය")}
              />
              <Field name="topic" label={w("Curated topic", "මාතෘකාව")} />
              <label>
                {w("Language", "භාෂාව")}
                <select name="language" defaultValue="en">
                  <option value="en">English</option>
                  <option value="si">සිංහල</option>
                  <option value="both">{w("Both", "දෙකම")}</option>
                </select>
              </label>
              <label>
                {w("Study note and fallback summary", "සාරාංශ සටහන")}
                <textarea name="body" required rows={2} />
              </label>
            </Submit>
          </div>

          <div className="card space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="!my-0 flex items-center gap-2">
                <MessageCircle className="size-5 text-primary" />
                {w("Batch message groups", "කණ්ඩායම් පණිවිඩ")}
              </h3>
              <a href="/messages" className="text-xs font-semibold text-primary underline">
                {w("Open Messages", "පණිවිඩ විවෘත කරන්න")}
              </a>
            </div>
            <Submit
              label={w("Create batch group", "කණ්ඩායම සාදන්න")}
              run={async (d) => {
                await call("group-create", {
                  paper_batch: Number(d.get("paper_batch")),
                  name: String(d.get("name") || ""),
                  mode: String(d.get("mode") || "discussion"),
                });
                setNotice(w("Batch group created.", "පණිවිඩ කණ්ඩායම සෑදුවා."));
                refreshGroups();
              }}
            >
              <label>
                {w("Paper batch for group", "ප්‍රශ්න පත්‍ර කණ්ඩායම")}
                <select aria-label={w("Paper batch for group", "ප්‍රශ්න පත්‍ර කණ්ඩායම")} name="paper_batch" required defaultValue="">
                  <option value="" disabled>
                    {w("Choose paper batch", "තෝරන්න")}
                  </option>
                  {paperBatches.map((pb) => (
                    <option key={pb.id} value={pb.id}>
                      {pb.title}
                    </option>
                  ))}
                </select>
              </label>
              <Field name="name" label={w("Group name", "කණ්ඩායමේ නම")} />
              <label>
                {w("Group mode", "මාදිලිය")}
                <select aria-label={w("Group mode", "මාදිලිය")} name="mode" defaultValue="discussion">
                  <option value="discussion">{w("Discussion (batch members can post)", "සාකච්ඡාව")}</option>
                  <option value="announcement">{w("Announcement only (staff only)", "දැනුම්දීම් පමණයි")}</option>
                </select>
              </label>
            </Submit>

            {groupsData && groupsData.groups.length > 0 && (
              <div className="space-y-2">
                {groupsData.groups.map((g) => (
                  <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-secondary/35 p-3 text-xs">
                    <div>
                      <strong>{g.name}</strong> · {g.batch_title}
                      <small>{g.mode === "announcement" ? w("Announcement only", "දැනුම්දීම් පමණයි") : w("Discussion", "සාකච්ඡාව")}</small>
                    </div>
                    <button
                      type="button"
                      className="font-semibold text-primary underline"
                      onClick={async () => {
                        await call("group-mode", {
                          id: g.id,
                          mode: g.mode === "announcement" ? "discussion" : "announcement",
                        });
                        refreshGroups();
                      }}
                    >
                      {g.mode === "announcement"
                        ? w("Switch to discussion", "සාකච්ඡා මාදිලියට")
                        : w("Switch to announcement only", "දැනුම්දීම් පමණක් මාදිලියට")}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Endorse worked replies & re-review queue */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <Award className="text-success" />
          <h3 className="!my-0">
            {w("Worked solution endorsements and re-review queue", "විසඳුම් අනුමැතිය සහ නැවත පරීක්ෂාව")}
          </h3>
        </div>
        {data.reReviewReplies.length > 0 && (
          <div className="rounded-2xl border border-warm/40 bg-warm/10 p-3.5 text-xs">
            <strong className="text-warm">
              {w("Needs re-review after author edit", "සංස්කරණයෙන් පසු නැවත පරීක්ෂා කළ යුතු පිළිතුරු")}:{" "}
              {data.reReviewReplies.length}
            </strong>
          </div>
        )}
        <div className="space-y-3">
          {data.posts.flatMap((p) =>
            p.replies.map((r) => (
              <div key={r.id} className="rounded-2xl border border-border bg-secondary/35 p-3.5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-foreground">
                    {r.author_name} on "{p.title}"
                  </strong>
                  <div className="flex flex-wrap gap-2">
                    {r.endorsed && (
                      <span className="rounded-full bg-success/20 px-2 py-0.5 font-semibold text-success">
                        {w("Endorsed", "අනුමතයි")}
                      </span>
                    )}
                    {r.needs_re_review && (
                      <span className="rounded-full bg-warm/20 px-2 py-0.5 font-semibold text-warm">
                        {w("Needs re-review", "නැවත පරීක්ෂාවට")}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-sm text-foreground">
                  <RichTex text={r.body} />
                </div>
                <button
                  type="button"
                  className="btn text-xs"
                  onClick={async () => {
                    await call("reply-endorse", { id: r.id, endorse: !r.endorsed });
                    setNotice(
                      r.endorsed
                        ? w("Endorsement cleared.", "අනුමැතිය ඉවත් කළා.")
                        : w("Worked solution endorsed.", "විසඳුම අනුමත කළා."),
                    );
                    refresh();
                  }}
                >
                  {r.endorsed
                    ? w("Clear endorsement", "අනුමැතිය ඉවත් කරන්න")
                    : w("Endorse solution", "විසඳුම අනුමත කරන්න")}
                </button>
              </div>
            )),
          )}
        </div>
      </div>

      {/* 4. Report queue, post moderation & audit history */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <Flag className="text-warm" />
          <h3 className="!my-0">{w("Moderation report queue and post controls", "වාර්තා පෝලිම සහ අන්තර්ගත පාලනය")}</h3>
        </div>

        {data.reports.length > 0 && (
          <div className="space-y-2">
            <strong className="text-sm">{w("Reports", "වාර්තා")}</strong>
            {data.reports.map((rep) => (
              <div key={rep.id} className="rounded-2xl border border-border bg-secondary/35 p-3.5 text-xs space-y-2">
                <p className="font-semibold text-foreground">
                  #{rep.id} · {rep.target_type} #{rep.target_id} · {rep.status} · {w("By", "වාර්තා කළේ")} {rep.reporter_login}
                </p>
                <p>{rep.reason}</p>
                {rep.status === "open" && (
                  <Submit
                    label={w("Apply moderation", "පාලන තීරණය සුරකින්න")}
                    run={async (d) => {
                      await call("moderate", {
                        report_id: rep.id,
                        target_type: rep.target_type,
                        target_id: rep.target_id,
                        action: String(d.get("action")),
                        reason: String(d.get("reason")),
                        body: d.get("body") ? String(d.get("body")) : undefined,
                      });
                      setNotice(w("Moderation action recorded.", "පාලන තීරණය සුරැකුවා."));
                      refresh();
                    }}
                  >
                    <label>
                      {w("Moderation action", "ක්‍රියාව")}
                      <select name="action" defaultValue="hide">
                        <option value="hide">{w("Hide", "සඟවන්න")}</option>
                        <option value="restore">{w("Restore", "ප්‍රතිෂ්ඨාපනය")}</option>
                        <option value="remove">{w("Remove", "ඉවත් කරන්න")}</option>
                        <option value="dismiss_report">{w("Dismiss report", "වාර්තාව ප්‍රතික්ෂේප")}</option>
                      </select>
                    </label>
                    <Field name="reason" label={w("Audit reason", "හේතුව")} />
                  </Submit>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2">
          <strong className="text-sm">{w("All community posts (hide, restore, remove, staff edit)", "සියලු ප්‍රජා පළකිරීම්")}</strong>
          {data.posts.slice(0, 20).map((p) => (
            <div key={p.id} className="rounded-2xl border border-border bg-secondary/35 p-3.5 text-xs space-y-2">
              <p className="font-semibold text-foreground">
                #{p.id} · {p.title} ({p.audience} · {p.status})
              </p>
              <details>
                <summary>{w("Moderate or edit post", "පාලනය හෝ සංස්කරණය")}</summary>
                <Submit
                  label={w("Save post moderation", "සුරකින්න")}
                  run={async (d) => {
                    await call("moderate", {
                      target_type: "post",
                      target_id: p.id,
                      action: String(d.get("action")),
                      reason: String(d.get("reason")),
                      title: d.get("title") ? String(d.get("title")) : undefined,
                      body: d.get("body") ? String(d.get("body")) : undefined,
                    });
                    setNotice(w("Post moderation updated.", "පළකිරීම යාවත්කාලීන කළා."));
                    refresh();
                  }}
                >
                  <label>
                    {w("Action", "ක්‍රියාව")}
                    <select name="action" defaultValue={p.status === "published" ? "hide" : "restore"}>
                      <option value="hide">{w("Hide post", "සඟවන්න")}</option>
                      <option value="restore">{w("Restore post", "නැවත පෙන්වන්න")}</option>
                      <option value="remove">{w("Remove post", "ඉවත් කරන්න")}</option>
                      <option value="edit">{w("Staff edit (labeled)", "කාර්ය මණ්ඩල සංස්කරණය")}</option>
                    </select>
                  </label>
                  <Field name="title" required={false} defaultValue={p.title} label={w("Title (for edit)", "ශීර්ෂය")} />
                  <label>
                    {w("Body (for edit)", "අන්තර්ගතය")}
                    <textarea name="body" rows={2} defaultValue={p.body} />
                  </label>
                  <Field name="reason" label={w("Reason (recorded in audit log)", "හේතුව")} />
                </Submit>
              </details>
            </div>
          ))}
        </div>

        <details>
          <summary>{w("Moderation audit history", "පාලන විගණන ඉතිහාසය")} ({data.audit.length})</summary>
          <div className="mt-2 space-y-1.5 text-xs">
            {data.audit.slice(0, 30).map((a) => (
              <p key={a.id}>
                {a.action} · {a.target_type} #{a.target_id} · {a.actor_login} · {a.reason}
              </p>
            ))}
          </div>
        </details>
      </div>

      <AdminDiscoveryDesk paperBatches={paperBatches} onChanged={refresh} />
    </section>
  );
}
