import { useState } from "react";
import {
  Award,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Flag,
  Flame,
  Heart,
  Lightbulb,
  MessageSquare,
  Play,
  Share2,
  Sparkles,
  ThumbsUp,
  UserCheck,
  UserPlus,
  Wifi,
} from "lucide-react";
import { AcademyAvatar, Avatar } from "./bits";
import { RichTex } from "./Tex";
import { Field, Submit, Wait, useData, useWords } from "./Forms";
import { openTutorProblem } from "./MathsTutor";
import { call, type CommunityPost, type CommunityReply, type FeedData } from "@/lib/client";

async function fileToBase64(file: FormDataEntryValue | null, maxBytes: number, errCode: string) {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > maxBytes) throw Error(errCode);
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(Error(errCode));
    reader.readAsDataURL(file);
  });
  return { base64, mime: file.type, size: file.size };
}

function audienceLabel(p: CommunityPost, w: ReturnType<typeof useWords>) {
  if (p.audience === "public") return w("Public challenge", "පොදු අභියෝගය");
  if (p.audience === "batch") return p.batch_title || w("Batch only", "කණ්ඩායමට පමණයි");
  return w("Academy members", "ඇකඩමි සිසුන්");
}

function VideoBlock({
  post,
  dataSaver,
}: {
  post: CommunityPost;
  dataSaver: boolean;
}) {
  const w = useWords();
  const [armed, setArmed] = useState(!dataSaver);
  const mb = Math.max(0.01, post.media_size / (1024 * 1024)).toFixed(2);

  if (post.media_status === "processing") {
    return (
      <div className="notice text-xs">
        {w("Video is processing privately…", "වීඩියෝව පෞද්ගලිකව සැකසෙමින්…")}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-background/80">
      {!armed ? (
        <div className="relative flex aspect-video flex-col items-center justify-center gap-3 p-4 text-center">
          {post.has_poster && (
            <img
              src={`/api/post-media/${post.id}/poster`}
              alt={post.title}
              className="absolute inset-0 size-full object-cover opacity-50"
            />
          )}
          <div className="relative z-10 space-y-2 rounded-2xl bg-background/85 px-4 py-3 backdrop-blur">
            <p className="text-xs font-semibold text-foreground">
              {w("Data saver active", "දත්ත ඉතිරි කිරීම සක්‍රියයි")} · {mb} MB
              {post.video_duration_sec ? ` · ${post.video_duration_sec}s` : ""}
            </p>
            <button
              type="button"
              className="btn text-sm"
              onClick={() => setArmed(true)}
            >
              <Play className="size-4" />
              {w("Load and play video", "වීඩියෝව පූරණය කර වාදනය කරන්න")}
            </button>
          </div>
        </div>
      ) : (
        <video
          controls
          playsInline
          preload={dataSaver ? "none" : "metadata"}
          poster={post.has_poster ? `/api/post-media/${post.id}/poster` : undefined}
          className="aspect-video w-full bg-black"
          src={`/api/post-media/${post.id}/media`}
        />
      )}
    </div>
  );
}

function ReplyRow({
  reply,
  onChanged,
}: {
  reply: CommunityReply;
  onChanged: () => void;
}) {
  const w = useWords();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(reply.body);
  const [preview, setPreview] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [notice, setNotice] = useState("");

  return (
    <div className="rounded-2xl border border-border bg-secondary/35 p-3.5 space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <strong className="text-foreground">{reply.author_name}</strong>
        {reply.is_worked_solution && (
          <span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary">
            {w("Worked reply", "විසඳුම් පිළිතුර")}
          </span>
        )}
        {reply.endorsed && (
          <span className="inline-flex items-center gap-1 rounded-full bg-success/20 px-2.5 py-0.5 font-semibold text-success">
            <Award className="size-3.5" />
            {w("Teacher endorsed", "ගුරුවරයා අනුමත කළ විසඳුම")}
          </span>
        )}
        {reply.needs_re_review && (
          <span className="rounded-full bg-warm/20 px-2.5 py-0.5 font-semibold text-warm">
            {w("Edited · awaiting teacher re-review", "සංස්කරණය කළා · නැවත පරීක්ෂාවට")}
          </span>
        )}
        {reply.staff_edited && (
          <span className="rounded-full border border-border px-2 py-0.5 text-muted-foreground">
            {w("Edited by staff", "කාර්ය මණ්ඩලය සංස්කරණය කළා")}
          </span>
        )}
      </div>

      {!editing ? (
        <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
          <RichTex text={reply.body} />
        </div>
      ) : (
        <Submit
          label={w("Save reply edit", "සංස්කරණය සුරකින්න")}
          run={async () => {
            const res = await call<{ endorsement_cleared?: boolean }>("reply-edit", {
              id: reply.id,
              body: draft,
            });
            setEditing(false);
            if (res.endorsement_cleared) {
              setNotice(
                w(
                  "Endorsement cleared because the mathematics changed. Your teacher can review it again.",
                  "ගණිත විසඳුම වෙනස් වූ බැවින් අනුමැතිය ඉවත් කළා. ගුරුවරයාට නැවත පරීක්ෂා කළ හැක.",
                ),
              );
            }
            onChanged();
          }}
        >
          {reply.endorsed && (
            <small>
              {w(
                "Note: editing the mathematics clears the current teacher endorsement for re-review.",
                "සටහන: ගණිත විසඳුම වෙනස් කළහොත් අනුමැතිය නැවත පරීක්ෂාවට යොමු වේ.",
              )}
            </small>
          )}
          <label>
            {w("Edit your worked reply (use $...$ or $$...$$ for equations)", "පිළිතුර සංස්කරණය කරන්න")}
            <textarea
              name="body"
              required
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-3 text-xs">
            <button
              type="button"
              className="font-semibold text-primary underline"
              onClick={() => setPreview((v) => !v)}
            >
              {preview ? w("Hide preview", "පෙරදසුන සඟවන්න") : w("Preview equations", "සමීකරණ පෙරදසුන")}
            </button>
            <button
              type="button"
              className="text-muted-foreground underline"
              onClick={() => {
                setEditing(false);
                setDraft(reply.body);
              }}
            >
              {w("Cancel", "අවලංගු කරන්න")}
            </button>
          </div>
          {preview && (
            <div className="notice whitespace-pre-wrap text-sm">
              <RichTex text={draft} />
            </div>
          )}
        </Submit>
      )}

      {notice && (
        <p role="status" className="notice text-xs">
          {notice}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold text-primary">
        {reply.is_mine && !editing && (
          <button type="button" onClick={() => setEditing(true)} className="underline">
            {w("Edit reply", "සංස්කරණය")}
          </button>
        )}
        <button
          type="button"
          onClick={() => setReporting((v) => !v)}
          className="text-muted-foreground underline"
        >
          {w("Report", "වාර්තා කරන්න")}
        </button>
      </div>

      {reporting && (
        <Submit
          label={w("Submit report", "වාර්තාව යවන්න")}
          run={async (d) => {
            await call("report", {
              target_type: "reply",
              target_id: reply.id,
              reason: String(d.get("reason") || ""),
            });
            setReporting(false);
            setNotice(w("Report sent to staff.", "වාර්තාව කාර්ය මණ්ඩලයට යැවුවා."));
          }}
        >
          <Field name="reason" label={w("Reason for reporting", "වාර්තා කිරීමට හේතුව")} />
        </Submit>
      )}
    </div>
  );
}

function PostCard({
  post,
  dataSaver,
  onChanged,
}: {
  post: CommunityPost;
  dataSaver: boolean;
  onChanged: () => void;
}) {
  const w = useWords();
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [replyPreview, setReplyPreview] = useState(false);
  const [shareMsg, setShareMsg] = useState("");
  const [reporting, setReporting] = useState(false);

  const shareUrl =
    typeof window !== "undefined" ? `${window.location.origin}/p/${post.id}` : `/p/${post.id}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `${post.title} ${shareUrl}`,
  )}`;

  async function handleShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: post.title, url: shareUrl });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareMsg(w("Link copied: ", "සබැඳිය පිටපත් කළා: ") + shareUrl);
    } catch {
      setShareMsg(shareUrl);
    }
  }

  return (
    <article className="card space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-primary/15 px-2.5 py-0.5 font-semibold text-primary">
          {audienceLabel(post, w)}
        </span>
        {post.topic && (
          <span className="rounded-full bg-warm/15 px-2.5 py-0.5 font-semibold text-warm">
            {post.topic}
          </span>
        )}
        {post.source_badge ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 font-semibold text-primary">
            <ExternalLink className="size-3.5" />
            {post.source_badge}
          </span>
        ) : null}
        {post.external_popularity_badge ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-warm/40 bg-warm/10 px-2.5 py-0.5 font-semibold text-warm">
            {post.external_popularity_badge}
          </span>
        ) : null}
        {post.source_verified ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 font-semibold text-success">
            <CheckCircle2 className="size-3.5" />
            {w("Teacher verified", "ගුරුවරයා තහවුරු කළ")}
          </span>
        ) : post.kind === "curated" ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 font-semibold text-muted-foreground">
            <ExternalLink className="size-3.5" />
            {w("External curated", "බාහිර මූලාශ්‍රය")} · {post.external_creator}
          </span>
        ) : null}
        {post.trending_in_batch && (
          <span className="inline-flex items-center gap-1 rounded-full bg-warm/20 px-2.5 py-0.5 font-semibold text-warm">
            <Flame className="size-3.5" />
            {w("Trending in your batch", "ඔබේ කණ්ඩායමේ ජනප්‍රියයි")}
          </span>
        )}
        {post.staff_edited && (
          <span className="rounded-full border border-border px-2 py-0.5 text-muted-foreground">
            {w("Edited by staff", "කාර්ය මණ්ඩලය සංස්කරණය කළා")}
          </span>
        )}
      </div>

      {post.why_recommended && (
        <p className="flex items-center gap-1.5 text-xs text-primary">
          <Sparkles className="size-3.5" />
          {post.why_recommended}
        </p>
      )}

      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-start gap-2.5">
          {post.kind === "curated" ? (
            <AcademyAvatar size="sm" alt="Integral Academy" className="mt-1" />
          ) : post.author_role === "student" ? (
            <a
              href={post.is_mine ? "/profile" : `/u/${encodeURIComponent(post.author_username || post.author_id)}`}
              className="mt-0.5 shrink-0 rounded-full transition hover:scale-105"
            >
              {post.author_has_avatar ? (
                <img
                  src={`/api/profile-image/${post.author_id}/avatar`}
                  alt={post.author_name}
                  className="size-9 rounded-full object-cover ring-2 ring-primary/20"
                />
              ) : (
                <Avatar name={post.author_name} size="sm" />
              )}
            </a>
          ) : (
            <Avatar name={post.author_name} size="sm" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              {post.author_role === "student" && post.kind !== "curated" ? (
                <a
                  href={post.is_mine ? "/profile" : `/u/${encodeURIComponent(post.author_username || post.author_id)}`}
                  className="font-bold text-foreground hover:text-primary"
                >
                  {post.author_name}
                </a>
              ) : (
                <strong className="text-foreground">
                  {post.kind === "curated" ? `Integral Academy · ${post.author_name}` : post.author_name}
                </strong>
              )}
              {post.author_username && (
                <span className="font-mono text-muted-foreground">@{post.author_username}</span>
              )}
              {post.author_batch_label && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10.5px] font-semibold text-primary">
                  {post.author_batch_label}
                </span>
              )}
              <span className="text-muted-foreground">
                ·{" "}
                {new Date(post.created).toLocaleString("en-GB", {
                  timeZone: "Asia/Colombo",
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </span>
            </div>
            <h3 className="!my-1">{post.title}</h3>
          </div>
        </div>

        {post.author_role === "student" && !post.is_mine && post.kind !== "curated" && (
          <button
            type="button"
            onClick={async () => {
              if (post.author_follow_status === "following" || post.author_follow_status === "requested") {
                await call("social-unfollow", { target_id: Number(post.author_id) });
              } else {
                await call("social-follow", { target_id: Number(post.author_id) });
              }
              onChanged();
            }}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
              post.author_follow_status === "following"
                ? "border border-border bg-secondary/50 text-foreground hover:border-destructive/50 hover:text-destructive"
                : post.author_follow_status === "requested"
                  ? "border border-warm/40 bg-warm/15 text-[#9A4B06] dark:text-[#F5A623]"
                  : "border border-primary/40 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground"
            }`}
          >
            {post.author_follow_status === "following" ? (
              <>
                <UserCheck className="size-3" />
                {w("Following", "අනුගමනය")}
              </>
            ) : post.author_follow_status === "requested" ? (
              w("Requested", "ඉල්ලීම්")
            ) : (
              <>
                <UserPlus className="size-3" />
                {w("Follow", "අනුගමනය")}
              </>
            )}
          </button>
        )}
      </div>

      <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
        <RichTex text={post.body} />
      </div>

      {post.has_media && post.media_mime.startsWith("image/") && (
        <div className="overflow-hidden rounded-2xl border border-border bg-secondary/30">
          <img
            src={`/api/post-media/${post.id}/media`}
            alt={post.title}
            className="max-h-96 w-full object-contain"
          />
        </div>
      )}

      {post.has_media && post.media_mime.startsWith("video/") && (
        <VideoBlock post={post} dataSaver={dataSaver} />
      )}

      {post.kind === "curated" && (
        <div className="notice space-y-2">
          {!post.source_available ? (
            <p className="text-sm font-semibold text-foreground">
              {w(
                `Original external source by ${post.external_creator} is currently unavailable. Study summary remains below.`,
                `${post.external_creator} ගේ බාහිර මූලාශ්‍රය දැනට ලබාගත නොහැක. ඉහත සාරාංශය කියවන්න.`,
              )}
            </p>
          ) : post.external_youtube_id ? (
            <div className="aspect-video w-full overflow-hidden rounded-2xl border border-border">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${post.external_youtube_id}?rel=0&modestbranding=1`}
                title={post.title}
                className="size-full border-0"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          ) : (
            <a
              href={post.external_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline"
            >
              <ExternalLink className="size-4" />
              {w("Open curated source", "මූලාශ්‍රය විවෘත කරන්න")} ({post.external_creator})
            </a>
          )}
        </div>
      )}

      {post.kind === "challenge" && (post.hint || post.solution) && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {post.hint && (
              <button
                type="button"
                className="secondaryButton text-sm"
                onClick={() => setShowHint((v) => !v)}
              >
                <Lightbulb className="size-4 text-warm" />
                {showHint ? w("Hide hint", "ඉඟිය සඟවන්න") : w("Show hint", "ඉඟිය පෙන්වන්න")}
              </button>
            )}
            {post.solution && (
              <button
                type="button"
                className="secondaryButton text-sm"
                onClick={() => setShowSolution((v) => !v)}
              >
                <CheckCircle2 className="size-4 text-success" />
                {showSolution
                  ? w("Hide official solution", "නිල විසඳුම සඟවන්න")
                  : w("Reveal solution", "නිල විසඳුම පෙන්වන්න")}
              </button>
            )}
          </div>
          {showHint && post.hint && (
            <div className="notice whitespace-pre-wrap text-sm">
              <strong>{w("Hint", "ඉඟිය")}: </strong>
              <RichTex text={post.hint} />
            </div>
          )}
          {showSolution && post.solution && (
            <div className="notice whitespace-pre-wrap border border-success/40 text-sm">
              <strong>{w("Official solution", "නිල විසඳුම")}:</strong>
              <div className="mt-1">
                <RichTex text={post.solution} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Action bar */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs font-semibold">
        {(
          [
            ["like", Heart, w("Like", "කැමතියි")],
            ["insightful", Lightbulb, w("Insightful", "අර්ථවත්")],
            ["helpful", ThumbsUp, w("Helpful", "උපකාරී")],
          ] as const
        ).map(([kind, Icon, label]) => (
          <button
            key={kind}
            type="button"
            onClick={async () => {
              await call("react", { post: post.id, kind });
              onChanged();
            }}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 transition ${
              post.reactions[kind].mine
                ? "border-primary bg-primary/15 text-primary"
                : "border-border text-muted-foreground hover:border-primary"
            }`}
          >
            <Icon className="size-3.5" />
            {label} ({post.reactions[kind].count})
          </button>
        ))}

        <button
          type="button"
          onClick={async () => {
            await call("bookmark", { post: post.id });
            onChanged();
          }}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 transition ${
            post.bookmarked
              ? "border-warm bg-warm/15 text-warm"
              : "border-border text-muted-foreground hover:border-warm"
          }`}
        >
          <Bookmark className="size-3.5" />
          {post.bookmarked ? w("Saved", "සුරැකුවා") : w("Save", "සුරකින්න")}
        </button>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border px-3 py-1 text-success hover:border-success"
        >
          <Share2 className="size-3.5" />
          WhatsApp
        </a>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border px-3 py-1 text-primary hover:border-primary"
        >
          {w("Copy share link", "සබැඳිය පිටපත් කරන්න")}
        </button>

        {["challenge", "question", "solution", "tip", "article"].includes(post.kind) && (
          <button
            type="button"
            onClick={() =>
              openTutorProblem({
                contextKey: `post-${post.id}`,
                postId: post.id,
                title: post.title,
              })
            }
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-primary/50 bg-primary/10 px-3 py-1 text-primary hover:bg-primary/20"
          >
            <Sparkles className="size-3.5" />
            {w("Ask about this problem", "මෙම ගැටලුව ගැන අසන්න")}
          </button>
        )}

        <button
          type="button"
          onClick={() => setReporting((v) => !v)}
          className="ml-auto inline-flex min-h-9 items-center gap-1 text-muted-foreground underline"
        >
          <Flag className="size-3.5" />
          {w("Report", "වාර්තා")}
        </button>
      </div>

      {shareMsg && (
        <p role="status" className="notice text-xs">
          {shareMsg}
        </p>
      )}

      {reporting && (
        <Submit
          label={w("Submit post report", "වාර්තාව යවන්න")}
          run={async (d) => {
            await call("report", {
              target_type: "post",
              target_id: post.id,
              reason: String(d.get("reason") || ""),
            });
            setReporting(false);
            setShareMsg(w("Report submitted to staff.", "වාර්තාව කාර්ය මණ්ඩලයට යැවුවා."));
          }}
        >
          <Field name="reason" label={w("Reason for reporting post", "වාර්තා කිරීමට හේතුව")} />
        </Submit>
      )}

      {/* Worked replies and comments */}
      <div className="space-y-3 border-t border-border pt-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <MessageSquare className="size-3.5" />
          {w("Worked replies and comments", "විසඳුම් පිළිතුරු සහ අදහස්")} ({post.replies.length})
        </p>

        {post.replies.map((r) => (
          <ReplyRow key={r.id} reply={r} onChanged={onChanged} />
        ))}

        <Submit
          label={w("Post worked reply", "පිළිතුර පළ කරන්න")}
          run={async (d) => {
            await call("reply-create", {
              post: post.id,
              body: replyText,
              language: String(d.get("language") || "both"),
              is_worked_solution: d.get("is_worked_solution") === "on",
            });
            setReplyText("");
            setReplyPreview(false);
            onChanged();
          }}
        >
          <label>
            {w(
              "Write a worked reply or comment (Sinhala, English, or LaTeX $...$ / $$...$$)",
              "විසඳුමක් හෝ අදහසක් ලියන්න (සිංහල, ඉංග්‍රීසි හෝ $...$ සමීකරණ)",
            )}
            <textarea
              name="body"
              required
              rows={2}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={"Let $u = \\sin x$, then $$\\int_0^{\\pi/2} \\sin x\\,dx = 1$$"}
            />
          </label>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="!my-0 flex items-center gap-1.5">
              <input type="checkbox" name="is_worked_solution" defaultChecked={post.kind === "challenge"} />
              <span>{w("Worked mathematics solution", "විසඳුම් පිළිතුරක් ලෙස")}</span>
            </label>
            <label className="!my-0 flex items-center gap-1.5">
              <span>{w("Language", "භාෂාව")}</span>
              <select name="language" defaultValue="both" className="!w-auto !py-1 text-xs">
                <option value="both">{w("Both", "දෙකම")}</option>
                <option value="en">English</option>
                <option value="si">සිංහල</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => setReplyPreview((v) => !v)}
              className="font-semibold text-primary underline"
            >
              {replyPreview ? w("Hide equation preview", "පෙරදසුන සඟවන්න") : w("Preview equations", "සමීකරණ පෙරදසුන")}
            </button>
          </div>
          {replyPreview && replyText.trim() && (
            <div className="notice whitespace-pre-wrap text-sm">
              <RichTex text={replyText} />
            </div>
          )}
        </Submit>
      </div>
    </article>
  );
}

export function CommunityFeed() {
  const w = useWords();
  const [sort, setSort] = useState<"latest" | "recommended">("recommended");
  const [filter, setFilter] = useState<"all" | "following" | "challenges" | "videos" | "bookmarked">(() => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tab === "saved") return "bookmarked";
      if (tab === "following") return "following";
    }
    return "all";
  });
  const [dataSaver, setDataSaver] = useState(true);
  const [composerKind, setComposerKind] = useState<string>("question");
  const [audience, setAudience] = useState<"academy" | "batch">("academy");
  const [selectedBatch, setSelectedBatch] = useState("");
  const [bodyDraft, setBodyDraft] = useState("");
  const [showBodyPreview, setShowBodyPreview] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const { data, error, refresh } = useData<FeedData>(`feed?sort=${sort}&filter=${filter}`);

  const activeBatchTitle =
    data?.eligible_batches.find((b) => String(b.id) === selectedBatch)?.title || "";

  return (
    <section
      aria-label={w("Academy community feed", "ඇකඩමි ප්‍රජා පුවරුව")}
      className="mt-8 space-y-6 animate-rise"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">{w("Mathematics community", "ගණිත ප්‍රජාව")}</p>
          <h2>{w("Discussions, worked solutions and short videos", "සාකච්ඡා, විසඳුම් සහ කෙටි වීඩියෝ")}</h2>
        </div>
        <label className="!my-0 !inline-flex cursor-pointer items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1.5 text-xs font-semibold">
          <Wifi className="size-3.5 shrink-0 text-primary" />
          <input
            type="checkbox"
            checked={dataSaver}
            onChange={(e) => setDataSaver(e.target.checked)}
            className="!m-0 !size-3.5 shrink-0"
          />
          <span>{w("Data saver for videos", "වීඩියෝ දත්ත ඉතිරි කිරීම")}</span>
        </label>
      </div>

      {/* Sort + filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["latest", w("Latest", "නවතම")],
            ["recommended", w("Recommended", "නිර්දේශිත")],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setSort(val)}
            className={sort === val ? "btn text-sm" : "secondaryButton text-sm"}
          >
            {label}
          </button>
        ))}

        <span className="mx-1 text-border">|</span>

        {(
          [
            ["all", w("All posts", "සියල්ල")],
            ["following", w("Following", "අනුගමනය කරන")],
            ["challenges", w("Challenges", "අභියෝග")],
            ["videos", w("Videos and reels", "වීඩියෝ")],
            ["bookmarked", w("Saved", "සුරැකි")],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setFilter(val)}
            className={`min-h-9 rounded-full border px-3 py-1 text-xs font-semibold ${
              filter === val
                ? "border-primary bg-primary/15 text-primary"
                : "border-border text-muted-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Student Post Composer */}
      <details className="card">
        <summary className="text-base">{w("Share a question, worked solution, tip or short video", "ගැටලුවක්, විසඳුමක් හෝ කෙටි වීඩියෝවක් පළ කරන්න")}</summary>
        <Submit
          label={w("Publish post", "පළ කරන්න")}
          run={async (d) => {
            const mediaFile =
              composerKind === "video"
                ? await fileToBase64(d.get("media"), 6 * 1024 * 1024, "videoFile")
                : await fileToBase64(d.get("media"), 2 * 1024 * 1024, "image");
            const posterFile =
              composerKind === "video"
                ? await fileToBase64(d.get("poster"), 2 * 1024 * 1024, "image")
                : null;
            await call("post-create", {
              kind: composerKind,
              audience,
              paper_batch: audience === "batch" ? Number(selectedBatch) : null,
              topic: String(d.get("topic") || ""),
              language: String(d.get("language") || "both"),
              title: String(d.get("title") || ""),
              body: bodyDraft,
              media: mediaFile?.base64 || "",
              media_mime: mediaFile?.mime || "",
              video_duration_sec:
                composerKind === "video" ? Number(d.get("video_duration_sec") || 0) : null,
              poster: posterFile?.base64 || "",
              poster_mime: posterFile?.mime || "",
            });
            setBodyDraft("");
            setShowBodyPreview(false);
            setStatusMsg(w("Post published to selected audience.", "තෝරාගත් පිරිස වෙත පළ කළා."));
            refresh();
          }}
        >
          <div className="notice text-xs">
            <strong>{w("Audience before posting", "පළ කිරීමට පෙර ප්‍රේක්ෂකය")}: </strong>
            {audience === "academy"
              ? w(
                  "Visible only to verified Integral Academy members (never public).",
                  "තහවුරු කළ ඇකඩමි සිසුන්ට පමණක් පෙනේ (පොදු නොවේ).",
                )
              : activeBatchTitle
                ? w(
                    `Restricted to approved members of "${activeBatchTitle}" only.`,
                    `"${activeBatchTitle}" කණ්ඩායමේ අනුමත සිසුන්ට පමණක් සීමා වේ.`,
                  )
                : w("Choose one of your approved paper batches below.", "පහත ඔබේ අනුමත කණ්ඩායමක් තෝරන්න.")}
          </div>

          <label>
            {w("Post type", "වර්ගය")}
            <select
              aria-label={w("Post type", "වර්ගය")}
              name="kind"
              value={composerKind}
              onChange={(e) => setComposerKind(e.target.value)}
            >
              <option value="question">{w("Maths question", "ගණිත ගැටලුව")}</option>
              <option value="solution">{w("Worked solution", "විසඳුම")}</option>
              <option value="tip">{w("Short study tip", "කෙටි උපදෙස")}</option>
              <option value="article">{w("Article", "ලිපිය")}</option>
              <option value="image">{w("Diagram or image note", "රූප සටහන")}</option>
              <option value="video">{w("Short maths video (MP4/WebM, max 6 MB, 120s)", "කෙටි ගණිත වීඩියෝව")}</option>
            </select>
          </label>

          <label>
            {w("Who can see this post?", "මෙය දැකිය හැක්කේ කාටද?")}
            <select
              aria-label={w("Audience", "ප්‍රේක්ෂකය")}
              name="audience"
              value={audience}
              onChange={(e) => setAudience(e.target.value as "academy" | "batch")}
            >
              <option value="academy">{w("Academy members (default)", "ඇකඩමි සිසුන් (පෙරනිමි)")}</option>
              {data && data.eligible_batches.length > 0 && (
                <option value="batch">{w("Selected eligible batch only", "තෝරාගත් කණ්ඩායමට පමණයි")}</option>
              )}
            </select>
          </label>

          {audience === "batch" && data && (
            <label>
              {w("Select batch", "කණ්ඩායම තෝරන්න")}
              <select
                aria-label={w("Select batch", "කණ්ඩායම තෝරන්න")}
                name="paper_batch"
                required
                value={selectedBatch}
                onChange={(e) => setSelectedBatch(e.target.value)}
              >
                <option value="" disabled>
                  {w("Choose batch", "තෝරන්න")}
                </option>
                {data.eligible_batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          <Field name="topic" required={false} placeholder="Calculus, Vectors, Statics" label={w("Topic", "මාතෘකාව")} />
          <label>
            {w("Language", "භාෂාව")}
            <select name="language" defaultValue="both">
              <option value="both">{w("Sinhala and English", "සිංහල සහ ඉංග්‍රීසි")}</option>
              <option value="si">සිංහල</option>
              <option value="en">English</option>
            </select>
          </label>
          <Field name="title" label={w("Title", "මාතෘකාව / ශීර්ෂය")} />
          <label>
            {w("Content (supports $...$ inline and $$...$$ block equations)", "අන්තර්ගතය ($...$ සමීකරණ සහිතව)")}
            <textarea
              name="body"
              required
              rows={4}
              value={bodyDraft}
              onChange={(e) => setBodyDraft(e.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={() => setShowBodyPreview((v) => !v)}
            className="text-xs font-semibold text-primary underline"
          >
            {showBodyPreview ? w("Hide preview", "පෙරදසුන සඟවන්න") : w("Preview equations", "සමීකරණ පෙරදසුන")}
          </button>
          {showBodyPreview && bodyDraft.trim() && (
            <div className="notice whitespace-pre-wrap text-sm">
              <RichTex text={bodyDraft} />
            </div>
          )}

          {composerKind === "video" ? (
            <>
              <Field
                name="media"
                type="file"
                accept="video/mp4,video/webm"
                label={w("Short video file (MP4 or WebM, up to 6 MB)", "කෙටි වීඩියෝ ගොනුව (MP4/WebM)")}
              />
              <Field
                name="video_duration_sec"
                type="number"
                inputMode="numeric"
                min={1}
                max={120}
                defaultValue="45"
                label={w("Duration in seconds (max 120)", "කාලය තත්පර වලින් (උපරිම 120)")}
              />
              <Field
                name="poster"
                type="file"
                required={false}
                accept="image/png,image/jpeg"
                label={w("Poster frame image (optional PNG/JPEG)", "පෙරදසුන් රූපය (විකල්ප)")}
              />
            </>
          ) : (
            <Field
              name="media"
              type="file"
              required={false}
              accept="image/png,image/jpeg"
              label={w("Attach diagram or image (optional PNG/JPEG, up to 2 MB)", "රූපයක් එක් කරන්න (විකල්ප)")}
            />
          )}
        </Submit>
        {statusMsg && (
          <p role="status" className="notice text-xs">
            {statusMsg}
          </p>
        )}
      </details>

      {/* Feed list */}
      {!data ? (
        <Wait error={error} retry={refresh} />
      ) : !data.posts.length ? (
        <p className="card">
          {w(
            "No posts match this view yet. Publish a question or wait for your teacher's Problem of the Week.",
            "මෙම පෙරහනට ගැළපෙන පළකිරීම් තවම නැත.",
          )}
        </p>
      ) : (
        <div className="space-y-5">
          {data.posts.map((p) => (
            <PostCard key={p.id} post={p} dataSaver={dataSaver} onChanged={refresh} />
          ))}
        </div>
      )}
    </section>
  );
}
