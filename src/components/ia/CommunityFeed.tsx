import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUp,
  Award,
  BarChart3,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  CornerDownRight,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Flame,
  Hash,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  Languages,
  Lightbulb,
  Maximize2,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Pin,
  Play,
  RefreshCw,
  Send,
  Share2,
  Sigma,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Video,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { AcademyAvatar, Avatar } from "./bits";
import { RichTex } from "./Tex";
import { useWords } from "./Forms";
import { openTutorProblem } from "./MathsTutor";
import { EducationalVisualCard } from "./EducationalVisualCard";
import { PostComposerModal, type ComposerInitialKind } from "./PostComposerModal";
import {
  call,
  type CommunityPoll,
  type CommunityPost,
  type CommunityReply,
  type FeedData,
  type PublicPostResponse,
  type Viewer,
} from "@/lib/client";
import { usePrefs } from "@/lib/prefs";

type FeedTab = "for_you" | "following" | "latest" | "problems" | "saved";

function relativeTime(iso: string, w: ReturnType<typeof useWords>) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return w("Just now", "දැන්");
  const min = Math.floor(diffSec / 60);
  if (min < 60) return w(`${min}m`, `මිනි ${min}`);
  const hr = Math.floor(min / 60);
  if (hr < 24) return w(`${hr}h`, `පැය ${hr}`);
  const days = Math.floor(hr / 24);
  if (days < 7) return w(`${days}d`, `දින ${days}`);
  return new Date(iso).toLocaleDateString("en-GB", {
    timeZone: "Asia/Colombo",
    day: "numeric",
    month: "short",
  });
}

function safeTruncateTex(raw: string, maxLen: number) {
  if (raw.length <= maxLen) return raw;
  let cut = raw.slice(0, maxLen);

  // Never cut inside an open $$...$$, $...$, \[...\], or \(...\) math span
  const withoutDouble = cut.replace(/\$\$[\s\S]*?\$\$/g, "");
  if ((withoutDouble.match(/\$\$/g) || []).length % 2 === 1) {
    const openBlockIdx = cut.lastIndexOf("$$");
    if (openBlockIdx > 0) cut = cut.slice(0, openBlockIdx);
  }
  const singleCount = (cut.replace(/\$\$/g, "").match(/\$/g) || []).length;
  if (singleCount % 2 === 1) {
    const lastDollar = cut.lastIndexOf("$");
    if (lastDollar > 0) cut = cut.slice(0, lastDollar);
  }
  const openBracket = cut.lastIndexOf("\\[");
  const closeBracket = cut.lastIndexOf("\\]");
  if (openBracket > closeBracket && openBracket > 0) {
    cut = cut.slice(0, openBracket);
  }
  const openParen = cut.lastIndexOf("\\(");
  const closeParen = cut.lastIndexOf("\\)");
  if (openParen > closeParen && openParen > 0) {
    cut = cut.slice(0, openParen);
  }

  // Snap cleanly to the nearest word boundary so words aren't chopped in half
  const trimmed = cut.trimEnd();
  if (raw.length > trimmed.length && /\S/.test(raw[trimmed.length] || "")) {
    const lastSpace = trimmed.lastIndexOf(" ");
    if (lastSpace > maxLen * 0.55) {
      cut = trimmed.slice(0, lastSpace);
    }
  }
  return `${cut.trimEnd()}…`;
}

async function readImageBase64(file: File | null) {
  if (!file) return null;
  if (file.size > 2 * 1024 * 1024) throw new Error("Image must be 2 MB or smaller.");
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(file);
  });
  return { base64, mime: file.type };
}

function ImageLightbox({
  src,
  alt,
  credit,
  onClose,
}: {
  src: string;
  alt: string;
  credit?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close image"
        className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
      >
        <X className="size-5" />
      </button>
      <img
        src={src}
        alt={alt}
        className="max-h-[84vh] max-w-[94vw] rounded-2xl object-contain shadow-2xl"
      />
      {credit && (
        <p className="mt-3 max-w-2xl text-center text-xs font-medium text-sky-100/85">{credit}</p>
      )}
    </div>,
    document.body,
  );
}

function CachedPhotoBlock({
  post,
  onOpenLightbox,
}: {
  post: CommunityPost;
  onOpenLightbox: (src: string, alt: string, credit: string) => void;
}) {
  const w = useWords();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!post.cached_media_url || failed) return null;

  const credit = post.media_credit;
  const creditParts = [
    credit?.is_illustrative ? w("Illustrative photo", "නිදර්ශන ඡායාරූපය") : "",
    credit?.photographer || "",
    credit?.publisher || post.external_source_name || "",
    credit?.license || "",
  ].filter(Boolean);
  const creditLine = credit?.attribution_text || creditParts.join(" · ");

  // Reserve exact aspect ratio BEFORE load to eliminate layout shifts and scroll jumps!
  const naturalRatio =
    credit?.width && credit?.height && credit.height > 0 ? credit.width / credit.height : 16 / 10;
  const isPortrait = Boolean(credit?.width && credit?.height && credit.height > credit.width * 1.05);
  const clampedRatio = isPortrait
    ? Math.max(0.75, Math.min(0.95, naturalRatio))
    : Math.max(1.25, Math.min(1.9, naturalRatio));

  return (
    <figure className="!m-0 space-y-1.5">
      <div
        className="group relative overflow-hidden rounded-2xl border border-border/80 bg-secondary/35"
        style={{
          aspectRatio: `${clampedRatio}`,
          maxHeight: isPortrait ? "480px" : "430px",
        }}
      >
        {!loaded && <div className="size-full animate-pulse bg-secondary/70" />}
        <img
          src={post.cached_media_url}
          alt={credit?.alt_text || post.title}
          width={credit?.width || undefined}
          height={credit?.height || undefined}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          onClick={() => onOpenLightbox(post.cached_media_url!, credit?.alt_text || post.title, creditLine)}
          className={`absolute inset-0 size-full cursor-zoom-in transition duration-300 group-hover:scale-[1.01] ${
            loaded ? "opacity-100" : "opacity-0"
          } ${isPortrait ? "object-contain bg-slate-950/90" : "object-cover"}`}
        />
        {loaded && (
          <button
            type="button"
            onClick={() => onOpenLightbox(post.cached_media_url!, credit?.alt_text || post.title, creditLine)}
            aria-label={w("Open full image", "ඡායාරූපය විශාල කරන්න")}
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-slate-950/70 px-2.5 py-1 text-[11px] font-semibold text-white opacity-90 backdrop-blur-sm transition hover:bg-slate-950 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <Maximize2 className="size-3" />
            {w("Open image", "විශාල කරන්න")}
          </button>
        )}
      </div>
      {creditLine && (
        <figcaption className="px-1 text-[11px] text-muted-foreground">
          {credit?.is_illustrative ? (
            <span className="mr-1.5 font-semibold text-foreground/70">
              {w("Illustrative photo", "නිදර්ශන ඡායාරූපය")} ·
            </span>
          ) : null}
          {creditLine}
        </figcaption>
      )}
    </figure>
  );
}

function YouTubeFeedCard({
  post,
  isPlaying,
  dataSaver,
  onPlay,
  onPause,
}: {
  post: CommunityPost;
  isPlaying: boolean;
  dataSaver: boolean;
  onPlay: () => void;
  onPause: () => void;
}) {
  const w = useWords();
  const containerRef = useRef<HTMLDivElement>(null);

  // Automatically pause/unload when scrolled away from viewport!
  useEffect(() => {
    if (!isPlaying || !containerRef.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0] && !entries[0].isIntersecting) {
          onPause();
        }
      },
      { threshold: 0.15 },
    );
    obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, [isPlaying, onPause]);

  const thumbSrc =
    post.cached_media_url || `https://i.ytimg.com/vi/${post.external_youtube_id}/hqdefault.jpg`;

  return (
    <div ref={containerRef} className="overflow-hidden rounded-2xl border border-border bg-slate-950">
      {!isPlaying ? (
        <button
          type="button"
          onClick={onPlay}
          className="group relative block aspect-video w-full overflow-hidden text-left"
          aria-label={w(`Play video: ${post.title}`, `වීඩියෝව නරඹන්න: ${post.title}`)}
        >
          <img
            src={thumbSrc}
            alt={post.title}
            loading="lazy"
            className="size-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="grid size-14 place-items-center rounded-full bg-primary/95 text-white shadow-xl ring-4 ring-white/25 transition group-hover:scale-110">
              <Play className="ml-0.5 size-6 fill-current" />
            </span>
          </div>
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-xs text-white">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/75 px-2.5 py-1 font-semibold backdrop-blur-sm">
              <Video className="size-3.5 text-amber-400" />
              {post.external_source_name || post.external_creator || "YouTube"}
              {post.video_duration_label ? ` · ${post.video_duration_label}` : ""}
            </span>
            <span className="rounded-full bg-slate-950/75 px-2.5 py-1 text-[11px] font-medium text-sky-200 backdrop-blur-sm">
              {dataSaver ? w("Click to load (Data saver)", "වීඩියෝව පූරණය කරන්න") : w("Watch in feed", "මෙහිම නරඹන්න")}
            </span>
          </div>
        </button>
      ) : (
        <div className="space-y-0">
          <div className="aspect-video w-full bg-black">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${post.external_youtube_id}?autoplay=1&rel=0&modestbranding=1`}
              title={post.title}
              className="size-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          <div className="flex items-center justify-between bg-slate-950 px-3 py-1.5 text-[11px] text-sky-200/85">
            <span>{post.external_source_name || post.external_creator}</span>
            <div className="flex items-center gap-3">
              {post.external_url && (
                <a
                  href={post.external_url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-sky-300 hover:underline"
                >
                  {w("Open on YouTube ↗", "YouTube හි විවෘත කරන්න ↗")}
                </a>
              )}
              <button type="button" onClick={onPause} className="font-semibold text-white/80 hover:text-white">
                {w("Close player", "වසන්න")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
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
  const isVertical = post.visual_spec?.aspect === "9:16";

  if (post.media_status === "processing") {
    return (
      <div className="rounded-2xl border border-border bg-secondary/40 px-4 py-3 text-xs font-medium text-muted-foreground">
        {w("Video is processing privately…", "වීඩියෝව සැකසෙමින්…")}
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-border bg-slate-950/90 ${
        isVertical ? "mx-auto max-w-[320px]" : "w-full"
      }`}
    >
      {!armed ? (
        <div
          className={`relative flex flex-col items-center justify-center gap-3 p-4 text-center ${
            isVertical ? "aspect-[9/16]" : "aspect-video"
          }`}
        >
          {post.has_poster && (
            <img
              src={`/api/post-media/${post.id}/poster`}
              alt={post.title}
              loading="lazy"
              className="absolute inset-0 size-full object-cover opacity-55"
            />
          )}
          <div className="relative z-10 space-y-2 rounded-2xl bg-slate-950/80 px-4 py-3 text-white backdrop-blur-md">
            <p className="!m-0 text-xs font-semibold text-sky-100">
              {w("Data saver", "දත්ත ඉතිරිය")} · {mb} MB
              {post.video_duration_sec ? ` · ${post.video_duration_sec}s` : ""}
            </p>
            <button
              type="button"
              className="btn !py-1.5 text-xs"
              onClick={() => setArmed(true)}
            >
              <Play className="size-3.5" />
              {w("Play video", "වීඩියෝව වාදනය කරන්න")}
            </button>
          </div>
        </div>
      ) : (
        <video
          controls
          playsInline
          preload={dataSaver ? "none" : "metadata"}
          poster={post.has_poster ? `/api/post-media/${post.id}/poster` : undefined}
          className={`w-full bg-black ${isVertical ? "aspect-[9/16]" : "aspect-video"}`}
          src={`/api/post-media/${post.id}/media`}
        />
      )}
    </div>
  );
}

function PollWidget({
  postId,
  initialPoll,
}: {
  postId: number;
  initialPoll: CommunityPoll;
}) {
  const w = useWords();
  const [poll, setPoll] = useState(initialPoll);
  const [voting, setVoting] = useState(false);

  useEffect(() => {
    setPoll(initialPoll);
  }, [initialPoll]);

  async function vote(optionIndex: number) {
    if (voting) return;
    setVoting(true);
    try {
      const res = await call<{ ok: boolean; poll: CommunityPoll }>("poll-vote", {
        post: postId,
        option_index: optionIndex,
      });
      if (res.poll) setPoll(res.poll);
    } finally {
      setVoting(false);
    }
  }

  return (
    <div className="space-y-2 rounded-2xl border border-border bg-secondary/25 p-3.5">
      {poll.options.map((opt) => {
        const selected = poll.my_vote === opt.index;
        const showBars = poll.my_vote !== null || poll.total_votes > 0;
        return (
          <button
            key={opt.index}
            type="button"
            disabled={voting}
            onClick={() => void vote(opt.index)}
            className={`relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
              selected
                ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary/30"
                : "border-border bg-card/80 text-foreground hover:border-primary/50"
            }`}
          >
            {showBars && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-500 ${
                  selected ? "bg-primary/20" : "bg-primary/8"
                }`}
                style={{ width: `${opt.pct}%` }}
              />
            )}
            <span className="relative z-10 flex items-center gap-2">
              {selected && <Check className="size-3.5 text-primary" />}
              {opt.label}
            </span>
            {showBars && (
              <span className="relative z-10 shrink-0 font-mono text-[11px] font-bold text-primary">
                {opt.pct}%
              </span>
            )}
          </button>
        );
      })}
      <p className="!m-0 pt-0.5 text-[11px] text-muted-foreground">
        {poll.total_votes} {w(poll.total_votes === 1 ? "vote" : "votes", "ඡන්ද")}
        {poll.my_vote !== null ? ` · ${w("Click another option to change your vote", "වෙනස් කිරීමට වෙනත් විකල්පයක් ඔබන්න")}` : ""}
      </p>
    </div>
  );
}

function CommentItem({
  reply,
  childReplies,
  canAccept,
  isStaff,
  onReplyClick,
  onChanged,
}: {
  reply: CommunityReply;
  childReplies: CommunityReply[];
  canAccept: boolean;
  isStaff: boolean;
  onReplyClick: (reply: CommunityReply) => void;
  onChanged: () => void;
}) {
  const w = useWords();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(reply.body);
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function saveEdit() {
    if (!draft.trim() || busy) return;
    setBusy(true);
    try {
      const res = await call<{ endorsement_cleared?: boolean }>("reply-edit", {
        id: reply.id,
        body: draft.trim(),
      });
      setEditing(false);
      if (res.endorsement_cleared) {
        setNotice(w("Endorsement cleared for teacher re-review.", "නැවත ගුරු පරීක්ෂාවට යොමු කළා."));
      }
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function deleteReply() {
    if (busy) return;
    setBusy(true);
    try {
      await call("reply-delete", { id: reply.id });
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function toggleReplyReact(kind: "like" | "helpful") {
    await call("reply-react", { reply_id: reply.id, kind });
    onChanged();
  }

  async function toggleAccept() {
    await call("reply-accept", { id: reply.id, accept: !reply.accepted_solution });
    onChanged();
  }

  async function toggleEndorse() {
    await call("reply-endorse", { id: reply.id, endorse: !reply.endorsed });
    onChanged();
  }

  const likeCount = reply.reactions?.like?.count || 0;
  const likeMine = Boolean(reply.reactions?.like?.mine);
  const helpfulCount = reply.reactions?.helpful?.count || 0;
  const helpfulMine = Boolean(reply.reactions?.helpful?.mine);

  return (
    <div className="space-y-2">
      <div
        className={`flex gap-2.5 rounded-2xl p-3 transition ${
          reply.accepted_solution || reply.endorsed
            ? "border border-emerald-500/35 bg-emerald-500/5"
            : "bg-secondary/35"
        }`}
      >
        <div className="shrink-0 pt-0.5">
          {reply.author_has_avatar && reply.author_id ? (
            <img
              src={`/api/profile-image/${reply.author_id}/avatar`}
              alt={reply.author_name}
              loading="lazy"
              className="size-7 rounded-full object-cover ring-1 ring-border"
            />
          ) : (
            <Avatar name={reply.author_name} size="sm" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            <strong className="font-bold text-foreground">{reply.author_name}</strong>
            {reply.author_role !== "student" && (
              <CheckCircle2 className="size-3.5 text-primary" aria-label={w("Verified Teacher", "ගුරුවරයා")} />
            )}
            <span className="text-[11px] text-muted-foreground">{relativeTime(reply.created, w)}</span>
            {reply.accepted_solution && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-3" />
                {w("Accepted Solution", "පිළිගත් විසඳුම")}
              </span>
            )}
            {reply.endorsed && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10.5px] font-bold text-primary">
                <Award className="size-3" />
                {w("Teacher Endorsed", "ගුරුවරයා අනුමත කළ")}
              </span>
            )}
            {reply.is_worked_solution && !reply.endorsed && !reply.accepted_solution && (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                {w("Worked solution", "විසඳුම")}
              </span>
            )}
          </div>

          {!editing ? (
            <div className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground">
              <RichTex text={reply.body} />
            </div>
          ) : (
            <div className="space-y-2">
              <textarea
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
              <div className="flex items-center gap-2 text-xs">
                <button type="button" disabled={busy} onClick={() => void saveEdit()} className="btn !px-3 !py-1 text-xs">
                  {w("Save", "සුරකින්න")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setDraft(reply.body);
                  }}
                  className="text-muted-foreground hover:underline"
                >
                  {w("Cancel", "අවලංගු")}
                </button>
              </div>
            </div>
          )}

          {reply.has_media && (
            <img
              src={`/api/reply-media/${reply.id}`}
              alt={w("Comment attachment", "අමුණුම")}
              loading="lazy"
              className="mt-1.5 max-h-56 rounded-xl border border-border object-contain bg-background/60"
            />
          )}

          {notice && <p className="!m-0 text-[11px] font-medium text-primary">{notice}</p>}

          {/* Compact comment action row */}
          <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] font-semibold text-muted-foreground">
            <button
              type="button"
              onClick={() => void toggleReplyReact("like")}
              className={`inline-flex items-center gap-1 transition hover:text-primary ${likeMine ? "text-primary" : ""}`}
            >
              <Heart className={`size-3 ${likeMine ? "fill-current" : ""}`} />
              {likeCount > 0 ? likeCount : w("Like", "කැමතියි")}
            </button>
            <button
              type="button"
              onClick={() => void toggleReplyReact("helpful")}
              className={`inline-flex items-center gap-1 transition hover:text-primary ${helpfulMine ? "text-primary" : ""}`}
            >
              <ThumbsUp className={`size-3 ${helpfulMine ? "fill-current" : ""}`} />
              {helpfulCount > 0 ? helpfulCount : w("Helpful", "උපකාරී")}
            </button>
            <button
              type="button"
              onClick={() => onReplyClick(reply)}
              className="inline-flex items-center gap-1 hover:text-primary"
            >
              <CornerDownRight className="size-3" />
              {w("Reply", "පිළිතුරු")}
            </button>
            {canAccept && (
              <button
                type="button"
                onClick={() => void toggleAccept()}
                className="text-emerald-700 hover:underline dark:text-emerald-300"
              >
                {reply.accepted_solution ? w("Unaccept", "අවලංගු") : w("Accept solution", "විසඳුම පිළිගන්න")}
              </button>
            )}
            {isStaff && (
              <button type="button" onClick={() => void toggleEndorse()} className="text-primary hover:underline">
                {reply.endorsed ? w("Remove endorse", "අනුමැතිය ඉවත්") : w("Endorse", "අනුමත කරන්න")}
              </button>
            )}
            {reply.is_mine && !editing && (
              <>
                <button type="button" onClick={() => setEditing(true)} className="hover:text-foreground">
                  {w("Edit", "සංස්කරණය")}
                </button>
                <button type="button" onClick={() => void deleteReply()} className="hover:text-destructive">
                  {w("Delete", "මකන්න")}
                </button>
              </>
            )}
            {!reply.is_mine && (
              <button type="button" onClick={() => setReporting((v) => !v)} className="hover:text-destructive">
                {w("Report", "වාර්තා")}
              </button>
            )}
          </div>

          {reporting && (
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="text"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder={w("Reason for report…", "වාර්තා කිරීමට හේතුව…")}
                className="flex-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!reportReason.trim()) return;
                  await call("report", {
                    target_type: "reply",
                    target_id: reply.id,
                    reason: reportReason.trim(),
                  });
                  setReporting(false);
                  setReportReason("");
                  setNotice(w("Reported to staff.", "කාර්ය මණ්ඩලයට වාර්තා කළා."));
                }}
                className="btn !px-2.5 !py-1 text-xs"
              >
                {w("Send", "යවන්න")}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Nested child replies */}
      {childReplies.length > 0 && (
        <div className="ml-6 space-y-2 border-l-2 border-border/80 pl-3 sm:ml-9">
          {childReplies.map((child) => (
            <CommentItem
              key={child.id}
              reply={child}
              childReplies={[]}
              canAccept={canAccept}
              isStaff={isStaff}
              onReplyClick={onReplyClick}
              onChanged={onChanged}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SocialPostCard({
  post,
  viewer,
  dataSaver,
  activeVideoPostId,
  onSetActiveVideo,
  onOpenLightbox,
  onTopicClick,
  onViewed,
  onChanged,
  onHidden,
}: {
  post: CommunityPost;
  viewer: Viewer | null;
  dataSaver: boolean;
  activeVideoPostId: number | null;
  onSetActiveVideo: (postId: number | null) => void;
  onOpenLightbox: (src: string, alt: string, credit: string) => void;
  onTopicClick: (topic: string) => void;
  onViewed: (postId: number) => void;
  onChanged: () => void;
  onHidden: (postId: number) => void;
}) {
  const w = useWords();
  const { lang } = usePrefs();
  const [expandedText, setExpandedText] = useState(false);
  const [showAlternateLang, setShowAlternateLang] = useState(false);
  const [guessRevealed, setGuessRevealed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reactionTrayOpen, setReactionTrayOpen] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentSort, setCommentSort] = useState<"top" | "newest">("top");
  const [replyText, setReplyText] = useState("");
  const [replyPreview, setReplyPreview] = useState(false);
  const [replyParent, setReplyParent] = useState<CommunityReply | null>(null);
  const [replyImage, setReplyImage] = useState<File | null>(null);
  const [isWorkedReply, setIsWorkedReply] = useState(post.kind === "challenge" || post.kind === "question");
  const [submittingReply, setSubmittingReply] = useState(false);
  const [editingPost, setEditingPost] = useState(false);
  const [editTitle, setEditTitle] = useState(post.title);
  const [editBody, setEditBody] = useState(post.body);
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [toast, setToast] = useState("");
  const cardRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const longPressRef = useRef<number | null>(null);
  const replyInputRef = useRef<HTMLTextAreaElement>(null);

  // Record lightweight view signal once when post becomes clearly visible
  useEffect(() => {
    if (!cardRef.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onViewed(post.id);
          obs.disconnect();
        }
      },
      { threshold: 0.55 },
    );
    obs.observe(cardRef.current);
    return () => obs.disconnect();
  }, [post.id, onViewed]);

  const isStaff = viewer?.role === "owner" || viewer?.role === "admin";
  const shareUrl =
    typeof window !== "undefined" ? `${window.location.origin}/p/${post.id}` : `/p/${post.id}`;

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [menuOpen]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3200);
  };

  const totalReactions =
    post.reactions.like.count + post.reactions.helpful.count + post.reactions.insightful.count;
  const myReactionKind = post.reactions.like.mine
    ? "like"
    : post.reactions.helpful.mine
      ? "helpful"
      : post.reactions.insightful.mine
        ? "insightful"
        : null;

  // Bilingual summary preference (preserve full scientific mini-article in English; toggle EN <-> SI cleanly)
  const fullEnglishBody =
    post.body && post.body.length >= (post.summary_en || "").length ? post.body : post.summary_en || post.body;
  const hasBilingualSummaries = Boolean(post.summary_si && fullEnglishBody);
  const preferredBody = hasBilingualSummaries
    ? lang === "si"
      ? showAlternateLang
        ? fullEnglishBody
        : post.summary_si!
      : showAlternateLang
        ? post.summary_si!
        : fullEnglishBody
    : fullEnglishBody;

  const isLongBody = preferredBody.length > 340 || preferredBody.split(/\n{2,}/).length > 2;
  const displayedBody = isLongBody && !expandedText ? safeTruncateTex(preferredBody, 330) : preferredBody;
  const bodyParagraphs = useMemo(
    () =>
      displayedBody
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean),
    [displayedBody],
  );
  const isPreprint = Boolean(post.metadata?.["is_preprint"]);
  const officialStatusBadge =
    typeof post.metadata?.["official_status"] === "string"
      ? (post.metadata["official_status"] as string)
      : "";

  // Organize comments into top-level + nested children
  const { topReplies, childMap } = useMemo(() => {
    const tops: CommunityReply[] = [];
    const children = new Map<number, CommunityReply[]>();
    for (const r of post.replies) {
      if (r.parent_reply_id) {
        const list = children.get(r.parent_reply_id) || [];
        list.push(r);
        children.set(r.parent_reply_id, list);
      } else {
        tops.push(r);
      }
    }
    if (commentSort === "newest") {
      tops.sort((a, b) => new Date(b.created).getTime() - new Date(a.created).getTime());
    } else {
      tops.sort((a, b) => {
        const scoreA = (a.accepted_solution ? 100 : 0) + (a.endorsed ? 50 : 0) + (a.reactions?.helpful?.count || 0);
        const scoreB = (b.accepted_solution ? 100 : 0) + (b.endorsed ? 50 : 0) + (b.reactions?.helpful?.count || 0);
        return scoreB - scoreA;
      });
    }
    return { topReplies: tops, childMap: children };
  }, [post.replies, commentSort]);

  const previewReplies = commentsOpen ? topReplies : topReplies.slice(0, 2);

  async function handleReact(kind: "like" | "helpful" | "insightful") {
    setReactionTrayOpen(false);
    await call("react", { post: post.id, kind });
    onChanged();
  }

  async function handleShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: post.title, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(w("Share link copied to clipboard", "සබැඳිය පිටපත් කළා"));
    } catch {
      showToast(shareUrl);
    }
  }

  async function sendSignal(signal: "interested" | "not_interested" | "fewer_like_this" | "hide") {
    setMenuOpen(false);
    await call("feed-signal", { post_id: post.id, signal });
    if (signal === "hide") {
      onHidden(post.id);
      return;
    }
    showToast(
      signal === "interested"
        ? w("We'll show more posts like this.", "මෙවැනි සටහන් තවත් පෙන්වන්නම්.")
        : w("Feed preference saved. We'll tune your feed.", "ඔබගේ මනාපය සුරැකුවා."),
    );
    if (signal === "not_interested" || signal === "fewer_like_this") onChanged();
  }

  async function submitReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyText.trim() || submittingReply) return;
    setSubmittingReply(true);
    try {
      const encoded = await readImageBase64(replyImage);
      await call("reply-create", {
        post: post.id,
        parent_reply_id: replyParent?.id || null,
        body: replyText.trim(),
        language: "both",
        is_worked_solution: isWorkedReply,
        media: encoded?.base64 || "",
        media_mime: encoded?.mime || "",
      });
      setReplyText("");
      setReplyParent(null);
      setReplyImage(null);
      setReplyPreview(false);
      onChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : w("Could not post comment.", "අදහස පළ කළ නොහැකි විය."));
    } finally {
      setSubmittingReply(false);
    }
  }

  return (
    <article
      ref={cardRef}
      className="rounded-3xl border border-border/80 bg-card/95 p-4 shadow-[0_2px_18px_-8px_rgba(3,16,54,0.12)] transition hover:border-primary/25 sm:p-5"
    >
      {/* Subtle top context indicator (only when pinned or trending) */}
      {(post.pinned || post.trending_in_batch) && (
        <div className="mb-2.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          {post.pinned && (
            <span className="inline-flex items-center gap-1 text-primary">
              <Pin className="size-3" />
              {w("Pinned", "ඇමිණූ සටහන")}
            </span>
          )}
          {post.trending_in_batch && (
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
              <Flame className="size-3" />
              {w("Trending in your batch", "ඔබේ කණ්ඩායමේ ජනප්‍රියයි")}
            </span>
          )}
        </div>
      )}

      {/* HEADER */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {post.kind === "curated" || post.is_evergreen || post.author_role !== "student" ? (
            <AcademyAvatar size="sm" alt="Integral Academy" />
          ) : (
            <a
              href={post.is_mine ? "/profile" : `/u/${encodeURIComponent(post.author_username || post.author_id)}`}
              className="shrink-0 rounded-full transition hover:scale-105"
            >
              {post.author_has_avatar ? (
                <img
                  src={`/api/profile-image/${post.author_id}/avatar`}
                  alt={post.author_name}
                  loading="lazy"
                  className="size-10 rounded-full object-cover ring-2 ring-primary/15"
                />
              ) : (
                <Avatar name={post.author_name} size="sm" />
              )}
            </a>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[13px] leading-tight">
              {post.author_role === "student" && post.kind !== "curated" && !post.is_evergreen ? (
                <a
                  href={post.is_mine ? "/profile" : `/u/${encodeURIComponent(post.author_username || post.author_id)}`}
                  className="truncate font-bold text-foreground hover:text-primary"
                >
                  {post.author_name}
                </a>
              ) : (
                <strong className="truncate font-bold text-foreground">
                  {post.external_source_name && !post.external_source_name.startsWith("Integral Academy")
                    ? `Integral Academy · ${post.external_source_name}`
                    : "Integral Academy"}
                </strong>
              )}
              {(post.author_role !== "student" || post.source_verified) && (
                <CheckCircle2
                  className="size-3.5 shrink-0 text-primary"
                  aria-label={w("Verified Teacher / Academy", "තහවුරු කළ ගුරු/ඇකඩමි")}
                />
              )}
              {post.author_batch_label && post.author_role === "student" && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10.5px] font-semibold text-primary">
                  {post.author_batch_label}
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted-foreground">
              {post.author_username && post.author_role === "student" && (
                <span>@{post.author_username}</span>
              )}
              {post.topic && (
                <>
                  {post.author_username && post.author_role === "student" && <span>·</span>}
                  <span className="font-medium text-foreground/75">{post.topic}</span>
                </>
              )}
              <span>·</span>
              <time dateTime={post.created}>{relativeTime(post.created, w)}</time>
              {post.audience === "batch" && post.batch_title && (
                <>
                  <span>·</span>
                  <span className="font-semibold text-primary">{post.batch_title}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Header Controls: Follow + Three-Dot Menu */}
        <div className="flex shrink-0 items-center gap-1.5">
          {post.author_role === "student" && !post.is_mine && post.kind !== "curated" && !post.is_evergreen && (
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
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                post.author_follow_status === "following"
                  ? "border border-border bg-secondary/60 text-foreground hover:text-destructive"
                  : post.author_follow_status === "requested"
                    ? "border border-amber-400/50 bg-amber-400/10 text-amber-700 dark:text-amber-300"
                    : "bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground"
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

          {/* Three-dot options menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              aria-label={w("Post options", "සටහන් විකල්ප")}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
              className="grid size-8 place-items-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >
              <MoreHorizontal className="size-4" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-9 z-30 w-56 rounded-2xl border border-border bg-card p-1.5 text-xs shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setWhyOpen((v) => !v);
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-foreground hover:bg-secondary"
                >
                  <HelpCircle className="size-3.5 text-primary" />
                  {w("Why am I seeing this?", "මෙය මට පෙනෙන්නේ ඇයි?")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    openTutorProblem({
                      contextKey: `post-${post.id}`,
                      postId: post.id,
                      title: post.title,
                    });
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-primary hover:bg-primary/10"
                >
                  <Sparkles className="size-3.5" />
                  {w("Ask Integral AI", "ගණිත ගුරුවරයාගෙන් අසන්න")}
                </button>
                {post.external_url && post.source_available && (
                  <a
                    href={post.external_url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-foreground hover:bg-secondary"
                  >
                    <ExternalLink className="size-3.5 text-primary" />
                    {post.external_youtube_id ? w("Watch on YouTube", "YouTube හි නරඹන්න") : w("View original article", "මුල් ලිපිය බලන්න")}
                  </a>
                )}
                {post.topic && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onTopicClick(post.topic);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-foreground hover:bg-secondary"
                  >
                    <Hash className="size-3.5 text-amber-500" />
                    {w("Explore related topic", "මෙම මාතෘකාව ගවේෂණය")}
                  </button>
                )}
                <div className="my-1 border-t border-border" />
                <button
                  type="button"
                  onClick={() => void sendSignal("interested")}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-foreground hover:bg-secondary"
                >
                  <ThumbsUp className="size-3.5 text-emerald-600" />
                  {w("Interested", "කැමැත්තක් ඇත")}
                </button>
                <button
                  type="button"
                  onClick={() => void sendSignal("not_interested")}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-foreground hover:bg-secondary"
                >
                  <ThumbsDown className="size-3.5 text-muted-foreground" />
                  {w("Not interested", "කැමැත්තක් නැත")}
                </button>
                <button
                  type="button"
                  onClick={() => void sendSignal("fewer_like_this")}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-foreground hover:bg-secondary"
                >
                  <TrendingUp className="size-3.5 rotate-180 text-muted-foreground" />
                  {w("Show fewer like this", "මෙවැනි සටහන් අඩු කරන්න")}
                </button>
                <button
                  type="button"
                  onClick={() => void sendSignal("hide")}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-foreground hover:bg-secondary"
                >
                  <EyeOff className="size-3.5 text-muted-foreground" />
                  {w("Hide post", "සටහන සඟවන්න")}
                </button>
                <div className="my-1 border-t border-border" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void handleShare();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-foreground hover:bg-secondary"
                >
                  <Copy className="size-3.5" />
                  {w("Copy link", "සබැඳිය පිටපත් කරන්න")}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${post.title} ${shareUrl}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-emerald-700 hover:bg-secondary dark:text-emerald-300"
                >
                  <Share2 className="size-3.5" />
                  {w("Share on WhatsApp", "WhatsApp වෙත බෙදාගන්න")}
                </a>
                {isStaff && (
                  <button
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false);
                      await call("post-pin", { id: post.id, pinned: !post.pinned });
                      onChanged();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-foreground hover:bg-secondary"
                  >
                    <Pin className="size-3.5 text-primary" />
                    {post.pinned ? w("Unpin post", "ඇමිණුම ඉවත් කරන්න") : w("Pin to top", "ඉහළට අමුණන්න")}
                  </button>
                )}
                {(post.is_mine || isStaff) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setEditingPost(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-foreground hover:bg-secondary"
                    >
                      <Pencil className="size-3.5" />
                      {w("Edit post", "සංස්කරණය කරන්න")}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setMenuOpen(false);
                        await call("post-delete", { id: post.id });
                        onHidden(post.id);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="size-3.5" />
                      {w("Delete post", "සටහන මකන්න")}
                    </button>
                  </>
                )}
                {!post.is_mine && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setReporting(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-destructive hover:bg-destructive/10"
                  >
                    <Flag className="size-3.5" />
                    {w("Report post", "සටහන වාර්තා කරන්න")}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Transparent "Why am I seeing this?" popover */}
      {whyOpen && (
        <div className="mt-3 rounded-2xl border border-primary/25 bg-primary/5 p-3 text-xs">
          <div className="mb-1 flex items-center justify-between font-bold text-primary">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="size-3.5" />
              {w("Why am I seeing this?", "මෙය මට පෙනෙන්නේ ඇයි?")}
            </span>
            <button type="button" onClick={() => setWhyOpen(false)} aria-label="Close">
              <X className="size-3.5" />
            </button>
          </div>
          <ul className="!m-0 list-disc space-y-0.5 pl-4 text-muted-foreground">
            {(post.why_factors && post.why_factors.length > 0
              ? post.why_factors
              : [post.why_recommended || w("Fresh verified activity from Integral Academy", "ඇකඩමියේ නවතම ක්‍රියාකාරකම")]
            ).map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      )}

      {/* INLINE EDIT MODE (for own post) */}
      {editingPost ? (
        <div className="mt-3 space-y-2.5 rounded-2xl border border-border bg-secondary/25 p-3.5">
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold"
          />
          <textarea
            rows={4}
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await call("post-edit", { id: post.id, title: editTitle, body: editBody });
                setEditingPost(false);
                onChanged();
              }}
              className="btn !px-3.5 !py-1.5 text-xs"
            >
              {w("Save changes", "සුරකින්න")}
            </button>
            <button
              type="button"
              onClick={() => setEditingPost(false)}
              className="secondaryButton !px-3 !py-1.5 text-xs"
            >
              {w("Cancel", "අවලංගු")}
            </button>
          </div>
        </div>
      ) : (
        /* MEDIA-FIRST CONTENT */
        <div className="mt-3 space-y-3">
          <h3 className="!m-0 text-[16px] font-bold leading-snug tracking-tight text-foreground sm:text-[17.5px]">
            <RichTex text={post.title} />
          </h3>

          {(isPreprint || officialStatusBadge) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {isPreprint && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/12 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800 dark:text-amber-300">
                  {w("Preprint · Not yet peer-reviewed", "පූර්ව-මුද්‍රණ පත්‍රිකාව · සමාලෝචනයට පෙර")}
                </span>
              )}
              {officialStatusBadge && (
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[10.5px] font-bold text-primary">
                  {officialStatusBadge}
                </span>
              )}
            </div>
          )}

          <div className="space-y-2.5 text-[14.5px] leading-[1.68] text-foreground/92">
            {bodyParagraphs.map((para, idx) => (
              <p key={idx} className="!m-0 whitespace-pre-wrap break-words">
                <RichTex text={para} />
                {isLongBody && idx === bodyParagraphs.length - 1 && (
                  <button
                    type="button"
                    aria-expanded={expandedText}
                    onClick={() => setExpandedText((v) => !v)}
                    className="ml-1.5 inline font-semibold text-primary hover:underline"
                  >
                    {expandedText ? w("Show less", "අඩුවෙන් පෙන්වන්න") : w("Read more", "තවත් කියවන්න")}
                  </button>
                )}
              </p>
            ))}
          </div>

          {hasBilingualSummaries && (
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setShowAlternateLang((v) => !v)}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                <Languages className="size-3.5" />
                {lang === "si"
                  ? showAlternateLang
                    ? "සිංහල සාරාංශය පෙන්වන්න"
                    : "Read in English"
                  : showAlternateLang
                    ? "Show English summary"
                    : "සිංහල සාරාංශය කියවන්න"}
              </button>
              {post.translation_source === "auto" && (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                  {w("Auto-translated", "ස්වයංක්‍රීය පරිවර්තනය")}
                </span>
              )}
            </div>
          )}

          {/* 1. Embedded Educational YouTube Video (Click-to-load, pause on scroll away, single-active) */}
          {post.external_youtube_id && post.source_available && (
            <YouTubeFeedCard
              post={post}
              isPlaying={activeVideoPostId === post.id}
              dataSaver={dataSaver}
              onPlay={() => onSetActiveVideo(post.id)}
              onPause={() => onSetActiveVideo(null)}
            />
          )}

          {/* 2. Cached Real-World Photograph (NASA / Wikimedia / Science News — Full-bleed + Lightbox) */}
          {!post.external_youtube_id && post.cached_media_url && (
            <CachedPhotoBlock post={post} onOpenLightbox={onOpenLightbox} />
          )}

          {/* 3. Uploaded Student Photo / Diagram */}
          {!post.cached_media_url && post.has_media && post.media_mime.startsWith("image/") && (
            <div className="overflow-hidden rounded-2xl border border-border bg-secondary/20">
              <img
                src={`/api/post-media/${post.id}/media`}
                alt={post.title}
                loading="lazy"
                onClick={() => onOpenLightbox(`/api/post-media/${post.id}/media`, post.title, post.author_name)}
                className="max-h-[460px] w-full cursor-zoom-in object-contain"
              />
            </div>
          )}

          {/* 4. Uploaded Short Video */}
          {post.has_media && post.media_mime.startsWith("video/") && (
            <VideoBlock post={post} dataSaver={dataSaver} />
          )}

          {/* 5. Local Programmatic Visual Card ONLY when there is NO real photo and NO video */}
          {!post.cached_media_url && !post.has_media && !post.external_youtube_id && post.visual_spec?.template && (
            <EducationalVisualCard
              spec={post.visual_spec}
              topic={post.topic}
              expiresAt={post.expires_at}
              metadata={post.metadata}
            />
          )}

          {/* 6. Interactive Poll */}
          {post.poll && <PollWidget postId={post.id} initialPoll={post.poll} />}

          {/* 7. Interactive "Guess Before You Read" Prediction Reveal */}
          {post.guess_prompt && post.guess_reveal && (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-400/10 p-3.5 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="!m-0 font-bold text-amber-900 dark:text-amber-200">
                  <RichTex text={post.guess_prompt} />
                </p>
                <button
                  type="button"
                  onClick={() => setGuessRevealed((v) => !v)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500 px-3 py-1 text-[11px] font-bold text-slate-950 transition hover:brightness-105"
                >
                  <Eye className="size-3" />
                  {guessRevealed ? w("Hide answer", "සඟවන්න") : w("Reveal explanation", "පැහැදිලි කිරීම බලන්න")}
                </button>
              </div>
              {guessRevealed && (
                <div className="rounded-xl border border-amber-400/30 bg-card/85 p-2.5 text-[13px] leading-relaxed text-foreground">
                  <RichTex text={post.guess_reveal} />
                </div>
              )}
            </div>
          )}

          {/* 8. Optional Discussion Question Prompt */}
          {post.discussion_prompt && (
            <div className="flex items-start justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-3.5 py-2.5 text-xs">
              <div className="min-w-0 leading-relaxed text-foreground">
                <span className="mr-1.5 font-bold text-primary">{w("Think & Discuss:", "සිතා සාකච්ඡා කරන්න:")}</span>
                <RichTex text={post.discussion_prompt} />
              </div>
              <button
                type="button"
                onClick={() => {
                  setCommentsOpen(true);
                  window.setTimeout(() => replyInputRef.current?.focus(), 80);
                }}
                className="shrink-0 rounded-full bg-primary/15 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary hover:text-primary-foreground"
              >
                {w("Reply", "පිළිතුරු")}
              </button>
            </div>
          )}

          {/* 9. Compact One-Line Source Attribution (replaces bulky boxes!) */}
          {(post.external_url || post.is_evergreen) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11.5px] text-muted-foreground">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`size-1.5 rounded-full ${
                    post.is_evergreen ? "bg-primary" : "bg-emerald-500"
                  }`}
                  aria-hidden="true"
                />
                <span className="font-semibold text-foreground/80">
                  {post.external_source_name || post.external_creator || "Integral Academy"}
                </span>
                {post.source_published_at && (
                  <span>
                    ·{" "}
                    {new Date(post.source_published_at).toLocaleDateString("en-GB", {
                      dateStyle: "medium",
                    })}
                  </span>
                )}
                {post.is_evergreen && (
                  <span className="text-[10.5px] text-muted-foreground">
                    · {w("Evergreen study note", "අධ්‍යයන සටහන")}
                  </span>
                )}
              </div>
              {post.external_url && post.source_available && (
                <a
                  href={post.external_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  {post.external_youtube_id ? w("Source video", "වීඩියෝ මූලාශ්‍රය") : w("Original source", "මුල් ලිපිය")}
                  <ExternalLink className="size-3" />
                </a>
              )}
            </div>
          )}

          {/* Challenge Hint / Solution Reveal */}
          {post.kind === "challenge" && (post.hint || post.solution) && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {post.hint && (
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 px-3 py-1 text-xs font-semibold text-foreground hover:border-amber-400"
                  >
                    <Lightbulb className="size-3.5 text-amber-500" />
                    {showHint ? w("Hide hint", "ඉඟිය සඟවන්න") : w("Show hint", "ඉඟිය")}
                  </button>
                )}
                {post.solution && (
                  <button
                    type="button"
                    onClick={() => setShowSolution((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 px-3 py-1 text-xs font-semibold text-foreground hover:border-emerald-500"
                  >
                    <CheckCircle2 className="size-3.5 text-emerald-600" />
                    {showSolution ? w("Hide solution", "විසඳුම සඟවන්න") : w("Reveal solution", "විසඳුම")}
                  </button>
                )}
              </div>
              {showHint && post.hint && (
                <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs leading-relaxed">
                  <RichTex text={post.hint} />
                </div>
              )}
              {showSolution && post.solution && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs leading-relaxed">
                  <RichTex text={post.solution} />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Inline Report Box (only when triggered from three-dot menu) */}
      {reporting && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 p-2.5">
          <input
            type="text"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder={w("Tell staff why this post is inappropriate…", "වාර්තා කිරීමට හේතුව ලියන්න…")}
            className="flex-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={async () => {
              if (!reportReason.trim()) return;
              await call("report", {
                target_type: "post",
                target_id: post.id,
                reason: reportReason.trim(),
              });
              setReporting(false);
              setReportReason("");
              showToast(w("Report submitted to academy staff.", "වාර්තාව කාර්ය මණ්ඩලයට යැවුවා."));
            }}
            className="btn !px-3 !py-1.5 text-xs"
          >
            {w("Submit", "යවන්න")}
          </button>
          <button type="button" onClick={() => setReporting(false)} className="p-1 text-muted-foreground">
            <X className="size-4" />
          </button>
        </div>
      )}

      {toast && (
        <p role="status" className="mt-2.5 rounded-xl bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
          {toast}
        </p>
      )}

      {/* CLEAN SINGLE INTERACTION FOOTER BAR (Like · Comment · Share · Bookmark) */}
      <div className="mt-3.5 flex items-center justify-between border-t border-border/80 pt-2.5">
        <div className="flex items-center gap-1 sm:gap-2">
          {/* Like + Hover/Long-press Reaction Tray (Like / Helpful / Insightful) */}
          <div
            className="relative"
            onMouseEnter={() => setReactionTrayOpen(true)}
            onMouseLeave={() => setReactionTrayOpen(false)}
          >
            {reactionTrayOpen && (
              <div
                role="menu"
                className="absolute bottom-10 left-0 z-20 flex items-center gap-1 rounded-full border border-border bg-card px-2 py-1.5 shadow-lg"
              >
                {(
                  [
                    ["like", Heart, w("Like", "කැමතියි"), "text-rose-500"],
                    ["helpful", ThumbsUp, w("Helpful", "උපකාරී"), "text-primary"],
                    ["insightful", Lightbulb, w("Insightful", "අර්ථවත්"), "text-amber-500"],
                  ] as const
                ).map(([kind, Icon, label, color]) => (
                  <button
                    key={kind}
                    type="button"
                    title={label}
                    onClick={() => void handleReact(kind)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition hover:scale-105 hover:bg-secondary ${
                      post.reactions[kind].mine ? `bg-secondary ${color}` : "text-muted-foreground"
                    }`}
                  >
                    <Icon className={`size-3.5 ${color}`} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleReact(myReactionKind || "like")}
              onTouchStart={() => {
                longPressRef.current = window.setTimeout(() => setReactionTrayOpen(true), 450);
              }}
              onTouchEnd={() => {
                if (longPressRef.current) window.clearTimeout(longPressRef.current);
              }}
              aria-label={w("Like post", "කැමැත්ත පළ කරන්න")}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                myReactionKind
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
              }`}
            >
              {myReactionKind === "insightful" ? (
                <Lightbulb className="size-[17px] fill-current text-amber-500" />
              ) : myReactionKind === "helpful" ? (
                <ThumbsUp className="size-[17px] fill-current text-primary" />
              ) : (
                <Heart className={`size-[17px] ${post.reactions.like.mine ? "fill-rose-500 text-rose-500" : ""}`} />
              )}
              <span>{totalReactions > 0 ? totalReactions : w("Like", "කැමතියි")}</span>
            </button>
          </div>

          {/* Comment */}
          <button
            type="button"
            onClick={() => {
              setCommentsOpen((v) => !v);
              if (!commentsOpen) {
                window.setTimeout(() => replyInputRef.current?.focus(), 80);
              }
            }}
            aria-expanded={commentsOpen}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              commentsOpen
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
            }`}
          >
            <MessageCircle className="size-[17px]" />
            <span>{post.replies.length > 0 ? post.replies.length : w("Comment", "අදහස්")}</span>
          </button>

          {/* Share */}
          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary/70 hover:text-foreground"
          >
            <Share2 className="size-[17px]" />
            <span className="hidden sm:inline">{w("Share", "බෙදාගන්න")}</span>
          </button>
        </div>

        {/* Bookmark */}
        <button
          type="button"
          aria-label={post.bookmarked ? w("Remove bookmark", "සුරැකුම ඉවත් කරන්න") : w("Save post", "සටහන සුරකින්න")}
          onClick={async () => {
            await call("bookmark", { post: post.id });
            onChanged();
          }}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            post.bookmarked
              ? "bg-amber-500/12 text-amber-600 dark:text-amber-400"
              : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
          }`}
        >
          <Bookmark className={`size-[17px] ${post.bookmarked ? "fill-current" : ""}`} />
          <span className="hidden sm:inline">{post.bookmarked ? w("Saved", "සුරැකුවා") : w("Save", "සුරකින්න")}</span>
        </button>
      </div>

      {/* COMPACT COMMENT PREVIEW (max 2 relevant comments initially) OR EXPANDED DISCUSSION */}
      {(previewReplies.length > 0 || commentsOpen) && (
        <div className="mt-3 space-y-2.5 border-t border-border/60 pt-3">
          {commentsOpen && topReplies.length > 1 && (
            <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
              <span>
                {post.replies.length} {w(post.replies.length === 1 ? "comment" : "comments", "අදහස්")}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCommentSort("top")}
                  className={`rounded-full px-2 py-0.5 ${commentSort === "top" ? "bg-primary/12 text-primary" : ""}`}
                >
                  {w("Top / Endorsed", "ප්‍රමුඛ")}
                </button>
                <button
                  type="button"
                  onClick={() => setCommentSort("newest")}
                  className={`rounded-full px-2 py-0.5 ${commentSort === "newest" ? "bg-primary/12 text-primary" : ""}`}
                >
                  {w("Newest", "නවතම")}
                </button>
              </div>
            </div>
          )}

          {previewReplies.map((r) => (
            <CommentItem
              key={r.id}
              reply={r}
              childReplies={childMap.get(r.id) || []}
              canAccept={Boolean(post.is_mine || isStaff)}
              isStaff={Boolean(isStaff)}
              onReplyClick={(target) => {
                setCommentsOpen(true);
                setReplyParent(target);
                window.setTimeout(() => replyInputRef.current?.focus(), 60);
              }}
              onChanged={onChanged}
            />
          ))}

          {!commentsOpen && topReplies.length > 2 && (
            <button
              type="button"
              onClick={() => setCommentsOpen(true)}
              className="text-xs font-semibold text-primary hover:underline"
            >
              {w(`View all ${post.replies.length} comments`, `සියලුම අදහස් ${post.replies.length} බලන්න`)}
            </button>
          )}

          {/* Compact Reply Input (ONLY shown when user clicked Comment or Reply!) */}
          {commentsOpen && (
            <form onSubmit={submitReply} className="space-y-2 pt-1">
              {replyParent && (
                <div className="flex items-center justify-between rounded-xl bg-primary/8 px-3 py-1 text-[11px] font-semibold text-primary">
                  <span>
                    {w("Replying to", "පිළිතුරු ලියන්නේ")}: {replyParent.author_name}
                  </span>
                  <button type="button" onClick={() => setReplyParent(null)}>
                    <X className="size-3.5" />
                  </button>
                </div>
              )}

              <div className="flex items-end gap-2">
                <textarea
                  ref={replyInputRef}
                  rows={2}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={w(
                    "Write a comment or worked solution ($...$ for math)…",
                    "අදහසක් හෝ විසඳුමක් ලියන්න ($...$ සමීකරණ සඳහා)…",
                  )}
                  className="flex-1 resize-none rounded-2xl border border-border bg-background px-3.5 py-2 text-xs leading-relaxed text-foreground focus:border-primary focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submittingReply || !replyText.trim()}
                  aria-label={w("Send comment", "අදහස යවන්න")}
                  className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground transition hover:brightness-110 disabled:opacity-45"
                >
                  <Send className="size-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-muted-foreground">
                <label className="!m-0 inline-flex cursor-pointer items-center gap-1 hover:text-primary">
                  <ImageIcon className="size-3.5" />
                  <span>{replyImage ? replyImage.name : w("Attach photo", "රූපයක්")}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => setReplyImage(e.target.files?.[0] || null)}
                  />
                </label>
                <label className="!m-0 inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={isWorkedReply}
                    onChange={(e) => setIsWorkedReply(e.target.checked)}
                    className="!m-0 !size-3.5"
                  />
                  <span>{w("Worked solution", "විසඳුම් පිළිතුරක්")}</span>
                </label>
                <button
                  type="button"
                  onClick={() => setReplyPreview((v) => !v)}
                  className="text-primary hover:underline"
                >
                  {replyPreview ? w("Hide preview", "පෙරදසුන සඟවන්න") : w("Preview math", "සමීකරණ පෙරදසුන")}
                </button>
              </div>

              {replyPreview && replyText.trim() && (
                <div className="rounded-xl border border-primary/25 bg-primary/5 p-2.5 text-xs">
                  <RichTex text={replyText} />
                </div>
              )}
            </form>
          )}
        </div>
      )}
    </article>
  );
}

export function CommunityFeed() {
  const w = useWords();
  const { lang } = usePrefs();
  const langRef = useRef(lang);
  langRef.current = lang;

  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [tab, setTab] = useState<FeedTab>("for_you");
  const [topicFilter, setTopicFilter] = useState("");
  const [dataSaver, setDataSaver] = useState(true);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [eligibleBatches, setEligibleBatches] = useState<{ id: number; title: string }[]>([]);
  const [sidebar, setSidebar] = useState<FeedData["sidebar"]>(undefined);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [loadMoreError, setLoadMoreError] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerKind, setComposerKind] = useState<ComposerInitialKind>("question");
  const [pendingNewCount, setPendingNewCount] = useState(0);
  // Always start online=true during SSR & initial hydration (Node 21+ defines global `navigator` with `onLine === undefined`!)
  const [online, setOnline] = useState(true);
  const [lastServerTime, setLastServerTime] = useState<string>("");
  const [activeVideoPostId, setActiveVideoPostId] = useState<number | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string; credit: string } | null>(null);

  // Bulletproof pagination & concurrency state machine (prevents loops, races, & scroll jumps)
  const refreshNonceRef = useRef(0);
  const viewedSentRef = useRef<Set<number>>(new Set());
  const sentinelRef = useRef<HTMLDivElement>(null);
  const inFlightRef = useRef(false);
  const requestSeqRef = useRef(0);
  const abortCtrlRef = useRef<AbortController | null>(null);
  const sessionIdRef = useRef("");
  const snapshotAtRef = useRef("");
  const requestedCursorsRef = useRef<Set<string>>(new Set());
  const lastServerTimeRef = useRef<string>(lastServerTime);
  lastServerTimeRef.current = lastServerTime;

  const handleMarkViewed = useCallback((postId: number) => {
    if (viewedSentRef.current.has(postId)) return;
    viewedSentRef.current.add(postId);
    void call("feed-signal", { post_id: postId, signal: "viewed" }).catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    call<Viewer>("me")
      .then((v) => {
        if (alive) setViewer(v);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Refresh just a single post in-place (likes, bookmarks, comments, edits) WITHOUT resetting pagination or scroll!
  const refreshSinglePost = useCallback(async (postId: number) => {
    try {
      const res = await call<PublicPostResponse>(`public-post?id=${postId}`);
      if (res?.post) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                  ...res.post,
                  ...(p.trending_in_batch !== undefined ? { trending_in_batch: p.trending_in_batch } : {}),
                  ...(p.why_recommended !== undefined ? { why_recommended: p.why_recommended } : {}),
                  ...(p.why_factors !== undefined ? { why_factors: p.why_factors } : {}),
                }
              : p,
          ),
        );
      }
    } catch {
      // Non-fatal: keep existing post state if single-item refresh fails
    }
  }, []);

  const fetchPage = useCallback(
    async ({
      cursor = "0",
      append = false,
      manualRefresh = false,
      retry = false,
    }: {
      cursor?: string;
      append?: boolean;
      manualRefresh?: boolean;
      retry?: boolean;
    } = {}) => {
      if (append) {
        // Strictly one active pagination request per feed context + never re-request an already fetched cursor!
        if (inFlightRef.current) return;
        if (!retry && requestedCursorsRef.current.has(cursor)) return;
        requestedCursorsRef.current.add(cursor);
        inFlightRef.current = true;
        setLoadingMore(true);
        setLoadMoreError("");
      } else {
        // Fresh feed context or manual refresh: abort any in-flight request cleanly and reset session guards
        abortCtrlRef.current?.abort();
        inFlightRef.current = true;
        requestedCursorsRef.current.clear();
        sessionIdRef.current = "";
        snapshotAtRef.current = "";
        if (manualRefresh) refreshNonceRef.current += 1;
        setLoading(true);
        setLoadingMore(false);
        setError("");
        setLoadMoreError("");
      }

      const seq = ++requestSeqRef.current;
      const ctrl = new AbortController();
      abortCtrlRef.current = ctrl;

      try {
        const params = new URLSearchParams({
          tab,
          sort: tab === "for_you" ? "recommended" : "latest",
          limit: "15",
          cursor,
        });
        if (refreshNonceRef.current > 0) params.set("refresh_nonce", String(refreshNonceRef.current));
        if (topicFilter) params.set("topic", topicFilter);
        if (append && sessionIdRef.current) params.set("session_id", sessionIdRef.current);
        if (append && snapshotAtRef.current) params.set("snapshot_at", snapshotAtRef.current);

        const res = await call<FeedData>(`feed?${params.toString()}`, undefined, { signal: ctrl.signal });

        // Ignore stale responses if the user switched tabs or refreshed mid-flight
        if (seq !== requestSeqRef.current) return;

        setEligibleBatches(res.eligible_batches || []);
        if (res.sidebar) setSidebar(res.sidebar);
        if (res.session_id) sessionIdRef.current = res.session_id;
        if (res.snapshot_at) snapshotAtRef.current = res.snapshot_at;
        if (res.server_time) setLastServerTime(res.server_time);

        const incoming = res.posts || [];
        const nextCur = res.next_cursor || null;
        // Stop automatically if backend reports exhausted OR returned zero new items on a non-zero cursor
        const canContinue = Boolean(res.has_more && nextCur && nextCur !== cursor && (!append || incoming.length > 0));
        setHasMore(canContinue);
        setNextCursor(canContinue ? nextCur : null);

        if (append) {
          setPosts((prev) => {
            const seen = new Set(prev.map((p) => p.id));
            const added = incoming.filter((p) => !seen.has(p.id));
            return added.length > 0 ? [...prev, ...added] : prev;
          });
        } else {
          // Deduplicate even page 0 defensively by persistent post ID
          const seen = new Set<number>();
          const unique = incoming.filter((p) => {
            if (seen.has(p.id)) return false;
            seen.add(p.id);
            return true;
          });
          setPosts(unique);
          setPendingNewCount(0);
        }
      } catch (e) {
        if (seq !== requestSeqRef.current) return;
        if (e instanceof Error && e.name === "AbortError") return;
        const fallbackMsg =
          langRef.current === "si"
            ? "පුවරුව පූරණය කළ නොහැකි විය. නැවත උත්සාහ කරන්න."
            : "Could not load posts. Please try again.";
        const msg = e instanceof Error && e.message && e.message !== "unavailable" ? e.message : fallbackMsg;
        if (append) {
          // Release cursor so manual Retry can re-try, while loadMoreError stops IntersectionObserver auto-looping!
          requestedCursorsRef.current.delete(cursor);
          setLoadMoreError(msg);
        } else {
          setError(msg);
        }
      } finally {
        if (seq === requestSeqRef.current) {
          inFlightRef.current = false;
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [tab, topicFilter],
  );

  // Trigger initial load ONLY when feed context (tab / topicFilter) changes, and abort cleanly on unmount
  useEffect(() => {
    void fetchPage({ cursor: "0", append: false });
    return () => {
      abortCtrlRef.current?.abort();
    };
  }, [fetchPage]);

  // Real-time Server-Sent Events (SSE) subscription for new posts (NEVER resets pagination!)
  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") return;
    let es: EventSource | null = null;
    try {
      es = new EventSource("/api/feed-stream");
      es.addEventListener("new_post", (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          if (viewer?.id && String(data.author_id) === String(viewer.id)) return;
          setPendingNewCount((c) => c + 1);
        } catch {
          setPendingNewCount((c) => c + 1);
        }
      });
      es.addEventListener("post_removed", (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          if (data.post_id) {
            setPosts((prev) => prev.filter((p) => p.id !== Number(data.post_id)));
          }
        } catch {
          // ignore
        }
      });
    } catch {
      // Fallback handled by visibilitychange check below
    }
    return () => {
      es?.close();
    };
  }, [viewer?.id]);

  // Sync URL ?tab=... and initial navigator.onLine cleanly post-hydration (zero SSR mismatch!)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("tab");
      if (q === "saved" || q === "following" || q === "problems" || q === "latest") {
        setTab(q);
      }
    }
    if (typeof navigator !== "undefined" && typeof navigator.onLine === "boolean") {
      setOnline(navigator.onLine);
    }
  }, []);

  // Online / Offline & tab-return freshness check (registered once; reads latest lastServerTimeRef!)
  useEffect(() => {
    const checkFresh = () => {
      void call<{ new_count: number }>(`feed-check?since=${encodeURIComponent(lastServerTimeRef.current)}`)
        .then((r) => {
          if (r.new_count > 0) setPendingNewCount((c) => Math.max(c, r.new_count));
        })
        .catch(() => {});
    };
    const onOnline = () => {
      setOnline(true);
      checkFresh();
    };
    const onOffline = () => setOnline(false);
    const onVisibility = () => {
      if (document.visibilityState === "visible") checkFresh();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Stable Infinite Scroll Sentinel (stops cleanly when exhausted, offline, or after a pagination error!)
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || loading || !hasMore || loadingMore || !nextCursor || !online || Boolean(loadMoreError)) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !inFlightRef.current) {
          void fetchPage({ cursor: nextCursor, append: true });
        }
      },
      { rootMargin: "220px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [loading, hasMore, loadingMore, nextCursor, online, loadMoreError, fetchPage]);

  // Restore scroll position on return
  useEffect(() => {
    const key = "ia-feed-scroll-y";
    const onSave = () => {
      try {
        sessionStorage.setItem(key, String(window.scrollY));
      } catch {
        // ignore
      }
    };
    window.addEventListener("pagehide", onSave);
    return () => window.removeEventListener("pagehide", onSave);
  }, []);

  const openComposer = (initial: ComposerInitialKind) => {
    setComposerKind(initial);
    setComposerOpen(true);
  };

  const tabs: { id: FeedTab; label: string }[] = [
    { id: "for_you", label: w("For You", "ඔබ සඳහා") },
    { id: "following", label: w("Following", "අනුගමනය") },
    { id: "latest", label: w("Latest", "නවතම") },
    { id: "problems", label: w("Problems", "ගැටලු") },
    { id: "saved", label: w("Saved", "සුරැකි") },
  ];

  return (
    <section
      aria-label={w("Academy community feed", "ඇකඩමි ප්‍රජා පුවරුව")}
      className="mt-8 animate-rise"
    >
      {/* Centered 720px Social Feed + Optional Compact Right Sidebar on Desktop */}
      <div className="mx-auto flex max-w-[1060px] flex-col gap-6 xl:flex-row xl:items-start xl:justify-center">
        {/* MAIN SOCIAL COLUMN (~720px) */}
        <div className="mx-auto w-full max-w-[720px] space-y-4 xl:mx-0">
          {/* Offline Banner */}
          {!online && (
            <div className="flex items-center gap-2 rounded-2xl border border-amber-400/50 bg-amber-400/15 px-4 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
              <WifiOff className="size-4 shrink-0" />
              {w("You are offline. Reconnecting automatically when internet returns.", "ඔබ නොබැඳිව සිටී. සම්බන්ධතාවය ලැබුණු විට යාවත්කාලීන වේ.")}
            </div>
          )}

          {/* COMPACT POST COMPOSER TRIGGER BAR */}
          <div className="rounded-3xl border border-border/80 bg-card/95 p-3.5 shadow-sm sm:p-4">
            <div className="flex items-center gap-3">
              {viewer?.has_avatar ? (
                <img
                  src="/api/profile-image/avatar"
                  alt={viewer.name}
                  className="size-10 shrink-0 rounded-full object-cover ring-2 ring-primary/20"
                />
              ) : (
                <Avatar name={viewer?.name || "IA"} size="sm" />
              )}
              <button
                type="button"
                onClick={() => openComposer("question")}
                className="flex-1 rounded-full border border-border bg-secondary/45 px-4 py-2.5 text-left text-xs font-medium text-muted-foreground transition hover:border-primary/40 hover:bg-secondary/75 sm:text-sm"
              >
                {w("Share something with your classmates…", "ඔබේ පන්ති සගයන් සමඟ යමක් බෙදාගන්න…")}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-border/60 pt-2.5">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => openComposer("image")}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary hover:text-emerald-600"
                >
                  <ImageIcon className="size-4 text-emerald-600" />
                  {w("Photo", "ඡායාරූපය")}
                </button>
                <button
                  type="button"
                  onClick={() => openComposer("video")}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary hover:text-rose-500"
                >
                  <Video className="size-4 text-rose-500" />
                  {w("Video", "වීඩියෝ")}
                </button>
                <button
                  type="button"
                  onClick={() => openComposer("question")}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary hover:text-primary"
                >
                  <Sigma className="size-4 text-primary" />
                  {w("Maths Question", "ගණිත ගැටලුව")}
                </button>
                <button
                  type="button"
                  onClick={() => openComposer("poll")}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary hover:text-amber-600"
                >
                  <BarChart3 className="size-4 text-amber-500" />
                  {w("Poll", "ඡන්දය")}
                </button>
              </div>
            </div>
          </div>

          {/* FEED TABS BAR (For You · Following · Latest · Problems · Saved) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-border/80 bg-card/85 p-1 shadow-xs"
            >
              {tabs.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setTab(t.id)}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      active
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDataSaver((v) => !v)}
                title={w("Toggle data saver for videos", "දත්ත ඉතිරි කිරීම")}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                  dataSaver
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground"
                }`}
              >
                <Wifi className="size-3.5" />
                {w("Data saver", "දත්ත ඉතිරිය")}
              </button>
              <button
                type="button"
                onClick={() => void fetchPage({ cursor: "0", append: false, manualRefresh: true })}
                aria-label={w("Refresh feed", "යාවත්කාලීන කරන්න")}
                className="grid size-8 place-items-center rounded-full border border-border bg-card text-muted-foreground transition hover:border-primary hover:text-primary"
              >
                <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {/* Active Topic Filter Pill */}
          {topicFilter && (
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/12 px-3 py-1 font-bold text-primary">
                <Hash className="size-3.5" />
                {topicFilter}
                <button type="button" onClick={() => setTopicFilter("")} aria-label="Clear topic filter">
                  <X className="size-3.5" />
                </button>
              </span>
            </div>
          )}

          {/* REAL-TIME NEW POSTS PILL ("N new posts") */}
          {pendingNewCount > 0 && (
            <div className="sticky top-20 z-20 flex justify-center">
              <button
                type="button"
                onClick={() => void fetchPage({ cursor: "0", append: false })}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-lg transition hover:scale-105"
              >
                <ArrowUp className="size-3.5" />
                {pendingNewCount === 1
                  ? w("1 new post", "නව සටහනක් 1")
                  : w(`${pendingNewCount} new posts`, `නව සටහන් ${pendingNewCount}`)}
              </button>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-xs font-semibold text-destructive">
              {error}
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && posts.length === 0 ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="animate-pulse rounded-3xl border border-border bg-card/80 p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-full bg-secondary" />
                    <div className="space-y-1.5 flex-1">
                      <div className="h-3.5 w-36 rounded bg-secondary" />
                      <div className="h-2.5 w-24 rounded bg-secondary" />
                    </div>
                  </div>
                  <div className="h-4 w-3/4 rounded bg-secondary" />
                  <div className="h-28 w-full rounded-2xl bg-secondary/70" />
                </div>
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-3xl border border-border bg-card/90 p-8 text-center space-y-2">
              <p className="!m-0 text-sm font-bold text-foreground">
                {tab === "following"
                  ? w("No posts from followed classmates yet.", "ඔබ අනුගමනය කරන සිසුන්ගේ සටහන් තවම නැත.")
                  : tab === "saved"
                    ? w("No saved posts yet. Bookmark useful solutions to build your revision list.", "සුරැකි සටහන් තවම නැත.")
                    : w("No posts match this view yet.", "මෙම පෙරහනට ගැළපෙන සටහන් තවම නැත.")}
              </p>
              <button
                type="button"
                onClick={() => openComposer("question")}
                className="btn !mt-2 text-xs"
              >
                {w("Start a discussion", "සාකච්ඡාවක් අරඹන්න")}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => (
                <SocialPostCard
                  key={post.id}
                  post={post}
                  viewer={viewer}
                  dataSaver={dataSaver}
                  activeVideoPostId={activeVideoPostId}
                  onSetActiveVideo={setActiveVideoPostId}
                  onOpenLightbox={(src, alt, credit) => setLightbox({ src, alt, credit })}
                  onTopicClick={(t) => setTopicFilter(t)}
                  onViewed={handleMarkViewed}
                  onChanged={() => void refreshSinglePost(post.id)}
                  onHidden={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
                />
              ))}

              {/* Infinite scroll sentinel, manual Load More, Error Retry, & Clean End-of-Feed State */}
              <div ref={sentinelRef} className="py-3 text-center">
                {loadingMore && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/85 px-4 py-2 text-xs font-semibold text-muted-foreground"
                  >
                    <RefreshCw className="size-3.5 animate-spin text-primary" />
                    <span>{w("Loading more posts…", "තවත් සටහන් පූරණය වෙමින්…")}</span>
                  </div>
                )}

                {!loadingMore && loadMoreError && nextCursor && (
                  <div
                    role="alert"
                    className="mx-auto flex max-w-md flex-col items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs"
                  >
                    <p className="!m-0 font-semibold text-destructive">{loadMoreError}</p>
                    <button
                      type="button"
                      onClick={() => void fetchPage({ cursor: nextCursor, append: true, retry: true })}
                      className="secondaryButton !px-3.5 !py-1.5 text-xs"
                    >
                      {w("Retry loading", "නැවත උත්සාහ කරන්න")}
                    </button>
                  </div>
                )}

                {!loadingMore && !loadMoreError && hasMore && nextCursor && (
                  <button
                    type="button"
                    onClick={() => void fetchPage({ cursor: nextCursor, append: true })}
                    className="secondaryButton text-xs"
                  >
                    {w("Load more posts", "තවත් සටහන් බලන්න")}
                  </button>
                )}

                {!loading && !loadingMore && !loadMoreError && !hasMore && posts.length > 0 && (
                  <div
                    data-testid="feed-caught-up"
                    className="mx-auto max-w-md rounded-3xl border border-border/80 bg-card/85 px-6 py-5 text-center shadow-xs"
                  >
                    <p className="!m-0 flex items-center justify-center gap-1.5 text-sm font-bold text-foreground">
                      <CheckCircle2 className="size-4 text-emerald-500" />
                      <span>{w("You're all caught up!", "ඔබ සියල්ල කියවා අවසන්!")}</span>
                    </p>
                    <p className="!m-0 mt-1 text-xs leading-relaxed text-muted-foreground">
                      {w(
                        "You've explored everything available for now. Check back soon for more discoveries.",
                        "දැනට ඇති සියලුම සටහන් ඔබ නරඹා ඇත. තවත් නව සොයාගැනීම් සඳහා ළඟදීම නැවත පිවිසෙන්න.",
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof window !== "undefined") {
                          window.scrollTo({ top: 0, behavior: "auto" });
                        }
                        void fetchPage({ cursor: "0", append: false, manualRefresh: true });
                      }}
                      className="secondaryButton !mt-3 inline-flex items-center gap-1.5 !px-4 !py-1.5 text-xs font-semibold"
                    >
                      <RefreshCw className="size-3.5" />
                      {w("Refresh Feed", "පුවරුව යාවත්කාලීන කරන්න")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* OPTIONAL COMPACT RIGHT SIDEBAR (Desktop xl+) */}
        <aside className="hidden w-[300px] shrink-0 space-y-4 xl:sticky xl:top-24 xl:block">
          {/* Upcoming Assessments */}
          <div className="rounded-3xl border border-border/80 bg-card/90 p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="!m-0 flex items-center gap-1.5 !font-sans !text-[11.5px] !font-extrabold uppercase !tracking-wider text-foreground">
                <ClipboardCheck className="size-3.5 shrink-0 text-primary" />
                {w("Upcoming Assessments", "ඉදිරි පරීක්ෂණ")}
              </h3>
              <a href="/assessments" className="shrink-0 text-[11px] font-bold text-primary hover:underline">
                {w("View all", "සියල්ල")}
              </a>
            </div>
            {sidebar?.upcoming_assessments && sidebar.upcoming_assessments.length > 0 ? (
              <div className="space-y-2">
                {sidebar.upcoming_assessments.map((a) => (
                  <a
                    key={`${a.type}-${a.id}`}
                    href="/assessments"
                    className="block rounded-2xl border border-border/70 bg-secondary/30 p-2.5 transition hover:border-primary/40"
                  >
                    <p className="!m-0 truncate text-xs font-bold text-foreground">{a.title}</p>
                    <p className="!m-0 mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Calendar className="size-3 text-amber-500" />
                      {a.due_at
                        ? new Date(a.due_at).toLocaleDateString("en-GB", { dateStyle: "medium" })
                        : w("Open now", "දැන් විවෘතයි")}
                      {a.duration_minutes ? ` · ${a.duration_minutes}m` : ""}
                    </p>
                  </a>
                ))}
              </div>
            ) : (
              <p className="!m-0 text-xs text-muted-foreground">
                {w("No urgent deadlines right now. Practice past papers or daily challenges!", "දැනට හදිසි පරීක්ෂණ නොමැත.")}
              </p>
            )}
          </div>

          {/* Trending Topics */}
          {sidebar?.trending_topics && sidebar.trending_topics.length > 0 && (
            <div className="rounded-3xl border border-border/80 bg-card/90 p-4 shadow-xs space-y-3">
              <h3 className="!m-0 flex items-center gap-1.5 !font-sans !text-[11.5px] !font-extrabold uppercase !tracking-wider text-foreground">
                <TrendingUp className="size-3.5 shrink-0 text-amber-500" />
                {w("Trending Topics", "ජනප්‍රිය මාතෘකා")}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {sidebar.trending_topics.map((item) => (
                  <button
                    key={item.topic}
                    type="button"
                    onClick={() => setTopicFilter((cur) => (cur === item.topic ? "" : item.topic))}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      topicFilter === item.topic
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-secondary/40 text-foreground hover:border-primary/50"
                    }`}
                  >
                    <span>{item.topic}</span>
                    <span className="opacity-65">({item.count})</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Suggested Discussions */}
          {sidebar?.suggested_discussions && sidebar.suggested_discussions.length > 0 && (
            <div className="rounded-3xl border border-border/80 bg-card/90 p-4 shadow-xs space-y-2.5">
              <h3 className="!m-0 flex items-center gap-1.5 !font-sans !text-[11.5px] !font-extrabold uppercase !tracking-wider text-foreground">
                <Sparkles className="size-3.5 shrink-0 text-primary" />
                {w("Suggested Discussions", "නිර්දේශිත සාකච්ඡා")}
              </h3>
              <div className="space-y-2">
                {sidebar.suggested_discussions.map((d) => (
                  <a
                    key={d.id}
                    href={`/p/${d.id}`}
                    className="block rounded-2xl border border-border/60 bg-secondary/25 p-2.5 transition hover:border-primary/40"
                  >
                    <div className="line-clamp-2 text-xs font-semibold text-foreground">
                      <RichTex text={d.title} />
                    </div>
                    <p className="!m-0 mt-1 text-[10.5px] text-muted-foreground">
                      {d.reply_count} {w("replies", "පිළිතුරු")}
                      {d.has_endorsed ? ` · ✓ ${w("Endorsed", "අනුමත")}` : ""}
                    </p>
                  </a>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* FULLSCREEN IMAGE LIGHTBOX */}
      {lightbox && (
        <ImageLightbox
          src={lightbox.src}
          alt={lightbox.alt}
          credit={lightbox.credit}
          onClose={() => setLightbox(null)}
        />
      )}

      {/* POST COMPOSER MODAL */}
      <PostComposerModal
        open={composerOpen}
        initialKind={composerKind}
        viewerId={viewer?.id || "student"}
        eligibleBatches={eligibleBatches}
        onClose={() => setComposerOpen(false)}
        onPublished={() => {
          setTab("latest");
          void fetchPage({ cursor: "0", append: false });
        }}
      />
    </section>
  );
}
