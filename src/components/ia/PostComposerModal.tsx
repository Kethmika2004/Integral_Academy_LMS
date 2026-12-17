// Compact Post Composer Modal — Integral Academy Sprint 01
// Supports text posts, maths questions, worked solutions, articles, photos/diagrams,
// short videos (with poster), interactive polls, live KaTeX preview, Sinhala/English,
// account-scoped draft recovery, authorized audience selection, and idempotent client_request_id.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BarChart3,
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  Plus,
  Sigma,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import { call } from "@/lib/client";
import { RichTex } from "./Tex";
import { useWords } from "./Forms";

async function readFileAsBase64(file: File | null, maxBytes: number, errCode: string) {
  if (!file || file.size === 0) return null;
  if (file.size > maxBytes) throw new Error(errCode);
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error(errCode));
    reader.readAsDataURL(file);
  });
  return { base64, mime: file.type, size: file.size, name: file.name };
}

function makeClientRequestId() {
  return `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export type ComposerInitialKind = "question" | "solution" | "article" | "image" | "video" | "poll" | "tip";

export function PostComposerModal({
  open,
  initialKind,
  viewerId,
  eligibleBatches,
  onClose,
  onPublished,
}: {
  open: boolean;
  initialKind: ComposerInitialKind;
  viewerId: string;
  eligibleBatches: { id: number; title: string }[];
  onClose: () => void;
  onPublished: (postId: number) => void;
}) {
  const w = useWords();
  const draftKey = `ia-composer-draft-${viewerId || "anon"}`;

  const [kind, setKind] = useState<ComposerInitialKind>(initialKind);
  const [audience, setAudience] = useState<"academy" | "batch">("academy");
  const [selectedBatch, setSelectedBatch] = useState("");
  const [subjectCategory, setSubjectCategory] = useState("pure_maths");
  const [topic, setTopic] = useState("");
  const [language, setLanguage] = useState<"both" | "si" | "en">("both");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState("");
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [videoDurationSec, setVideoDurationSec] = useState("45");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draftRestored, setDraftRestored] = useState(false);
  const clientRequestIdRef = useRef<string>(makeClientRequestId());
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setKind(initialKind);
  }, [initialKind, open]);

  // Restore saved draft when modal opens
  useEffect(() => {
    if (!open) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.title || parsed.body) {
          setTitle(parsed.title || "");
          setBody(parsed.body || "");
          setTopic(parsed.topic || "");
          if (parsed.subjectCategory) setSubjectCategory(parsed.subjectCategory);
          if (Array.isArray(parsed.pollOptions) && parsed.pollOptions.length >= 2) {
            setPollOptions(parsed.pollOptions);
          }
          setDraftRestored(true);
        }
      }
    } catch {
      // ignore corrupted draft
    }
    const t = window.setTimeout(() => titleInputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open, draftKey]);

  // Auto-save draft while typing
  useEffect(() => {
    if (!open) return;
    try {
      if (title.trim() || body.trim()) {
        localStorage.setItem(
          draftKey,
          JSON.stringify({ title, body, topic, subjectCategory, pollOptions }),
        );
      }
    } catch {
      // ignore quota errors
    }
  }, [open, draftKey, title, body, topic, subjectCategory, pollOptions]);

  // Keyboard Escape handler & scroll lock
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, busy, onClose]);

  useEffect(() => {
    if (!mediaFile) {
      setMediaPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(mediaFile);
    setMediaPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [mediaFile]);

  if (!open || typeof document === "undefined") return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");

    if (!title.trim()) {
      setError(w("Please enter a concise headline.", "කෙටි ශීර්ෂයක් ඇතුළත් කරන්න."));
      return;
    }
    if (!body.trim()) {
      setError(w("Please enter your post content.", "අන්තර්ගතය ඇතුළත් කරන්න."));
      return;
    }
    if (audience === "batch" && !selectedBatch) {
      setError(w("Choose an eligible batch.", "සුදුසු කණ්ඩායමක් තෝරන්න."));
      return;
    }
    const cleanPoll = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (kind === "poll" && cleanPoll.length < 2) {
      setError(w("Add at least two poll options.", "ඡන්ද විමසීම සඳහා අවම වශයෙන් විකල්ප 2ක් එක් කරන්න."));
      return;
    }

    setBusy(true);
    try {
      const encodedMedia =
        kind === "video"
          ? await readFileAsBase64(mediaFile, 6 * 1024 * 1024, "Video must be 6 MB or smaller.")
          : await readFileAsBase64(mediaFile, 2 * 1024 * 1024, "Image must be 2 MB or smaller.");
      const encodedPoster =
        kind === "video"
          ? await readFileAsBase64(posterFile, 2 * 1024 * 1024, "Poster image must be 2 MB or smaller.")
          : null;

      if (kind === "video" && !encodedMedia) {
        throw new Error(w("Please choose an MP4 or WebM short video.", "MP4 හෝ WebM කෙටි වීඩියෝවක් තෝරන්න."));
      }

      const contentFormat =
        kind === "poll"
          ? "poll"
          : kind === "question"
            ? "can_you_solve"
            : kind === "video"
              ? "short_video"
              : kind === "tip"
                ? "exam_technique"
                : "discussion";

      const res = await call<{ ok: boolean; id: number }>("post-create", {
        kind,
        content_format: contentFormat,
        subject_category: subjectCategory,
        audience,
        paper_batch: audience === "batch" ? Number(selectedBatch) : null,
        topic: topic.trim(),
        language,
        title: title.trim(),
        body: body.trim(),
        poll_options: kind === "poll" ? cleanPoll : undefined,
        media: encodedMedia?.base64 || "",
        media_mime: encodedMedia?.mime || "",
        video_duration_sec: kind === "video" ? Number(videoDurationSec || 30) : null,
        poster: encodedPoster?.base64 || "",
        poster_mime: encodedPoster?.mime || "",
        client_request_id: clientRequestIdRef.current,
      });

      // Reset form, clear draft, rotate idempotency key for next post
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
      clientRequestIdRef.current = makeClientRequestId();
      setTitle("");
      setBody("");
      setTopic("");
      setPollOptions(["", ""]);
      setMediaFile(null);
      setPosterFile(null);
      setShowPreview(false);
      setDraftRestored(false);
      onPublished(res.id);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : w("Could not publish post. Please try again.", "සටහන පළ කළ නොහැකි විය."),
      );
    } finally {
      setBusy(false);
    }
  }

  const kindTabs: { id: ComposerInitialKind; label: string; icon: typeof Sigma }[] = [
    { id: "question", label: w("Maths Question", "ගණිත ගැටලුව"), icon: Sigma },
    { id: "solution", label: w("Worked Solution", "විසඳුම"), icon: FileText },
    { id: "image", label: w("Photo / Diagram", "ඡායාරූපය"), icon: ImageIcon },
    { id: "video", label: w("Short Video", "කෙටි වීඩියෝ"), icon: Video },
    { id: "poll", label: w("Poll", "ඡන්ද විමසීම"), icon: BarChart3 },
    { id: "article", label: w("Article / Note", "ලිපිය"), icon: FileText },
  ];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={w("Create a post", "නව සටහනක් පළ කරන්න")}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div>
            <h2 className="!m-0 text-base font-bold text-foreground">
              {w("Create Post", "නව සටහනක්")}
            </h2>
            {draftRestored && (
              <p className="!m-0 text-[11px] font-medium text-primary">
                {w("Draft restored automatically", "කෙටුම්පත ස්වයංක්‍රීයව ප්‍රතිසාධනය කළා")}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label={w("Close composer", "වසන්න")}
            className="grid size-9 place-items-center rounded-full border border-border text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Post type pills */}
          <div className="flex flex-wrap gap-1.5">
            {kindTabs.map((t) => {
              const Icon = t.icon;
              const active = kind === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setKind(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-secondary/40 text-muted-foreground hover:border-primary/50 hover:text-foreground"
                  }`}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Audience & Category Row */}
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="!m-0 text-xs font-semibold text-muted-foreground">
              <span className="mb-1 flex items-center gap-1">
                {audience === "batch" ? <Lock className="size-3 text-warm" /> : <Users className="size-3 text-primary" />}
                {w("Audience", "ප්‍රේක්ෂකය")}
              </span>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as "academy" | "batch")}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground"
              >
                <option value="academy">{w("Academy members", "ඇකඩමි සිසුන්")}</option>
                {eligibleBatches.length > 0 && (
                  <option value="batch">{w("Specific batch only", "තෝරාගත් කණ්ඩායමට")}</option>
                )}
              </select>
            </label>

            {audience === "batch" ? (
              <label className="!m-0 text-xs font-semibold text-muted-foreground">
                <span className="mb-1 block">{w("Batch", "කණ්ඩායම")}</span>
                <select
                  required
                  value={selectedBatch}
                  onChange={(e) => setSelectedBatch(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground"
                >
                  <option value="" disabled>
                    {w("Choose batch…", "තෝරන්න…")}
                  </option>
                  {eligibleBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="!m-0 text-xs font-semibold text-muted-foreground">
                <span className="mb-1 block">{w("Subject area", "විෂය ක්ෂේත්‍රය")}</span>
                <select
                  value={subjectCategory}
                  onChange={(e) => setSubjectCategory(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground"
                >
                  <option value="pure_maths">{w("Pure Mathematics", "ශුද්ධ ගණිතය")}</option>
                  <option value="applied_maths">{w("Applied Mathematics", "ව්‍යවහාරික ගණිතය")}</option>
                  <option value="physics">{w("Physics", "භෞතික විද්‍යාව")}</option>
                  <option value="chemistry">{w("Chemistry", "රසායන විද්‍යාව")}</option>
                  <option value="science_engineering">{w("Science & Engineering", "විද්‍යාව සහ ඉංජිනේරු")}</option>
                  <option value="financial_maths">{w("Financial Mathematics", "මූල්‍ය ගණිතය")}</option>
                  <option value="study_careers">{w("Study Techniques", "අධ්‍යයන ක්‍රම")}</option>
                </select>
              </label>
            )}

            <label className="!m-0 text-xs font-semibold text-muted-foreground">
              <span className="mb-1 block">{w("Language", "භාෂාව")}</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as "both" | "si" | "en")}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground"
              >
                <option value="both">{w("Sinhala & English", "සිංහල සහ ඉංග්‍රීසි")}</option>
                <option value="si">සිංහල</option>
                <option value="en">English</option>
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <input
                ref={titleInputRef}
                type="text"
                required
                maxLength={180}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={w("Concise headline or question title…", "කෙටි ශීර්ෂය හෝ ගැටලුවේ මාතෘකාව…")}
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm font-semibold text-foreground placeholder:font-normal placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <input
              type="text"
              maxLength={80}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={w("Topic (e.g. Integration)", "මාතෘකාව (උදා: අනුකලනය)")}
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>

          {/* Content textarea + LaTeX toolbar */}
          <div className="space-y-2">
            <textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={w(
                "Explain your question, steps, or discovery… Use $x^2$ or $$\\int_0^1 x^2\\,dx$$ for mathematics.",
                "ඔබගේ ගැටලුව, පියවර හෝ අදහස ලියන්න… සමීකරණ සඳහා $...$ හෝ $$...$$ භාවිතා කරන්න.",
              )}
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {([
                  ["∫", "$\\int_a^b f(x)\\,dx$"],
                  ["frac", "$\\frac{a}{b}$"],
                  ["∑", "$\\sum_{r=1}^{n}$"],
                  ["√", "$\\sqrt{x}$"],
                  ["θ", "$\\theta$"],
                ] as const).map(([lbl, snippet]) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setBody((prev) => (prev ? `${prev} ${snippet}` : snippet))}
                    className="rounded-lg border border-border bg-secondary/40 px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground transition hover:border-primary hover:text-primary"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                <Eye className="size-3.5" />
                {showPreview ? w("Hide preview", "පෙරදසුන සඟවන්න") : w("Math preview", "සමීකරණ පෙරදසුන")}
              </button>
            </div>
            {showPreview && (body.trim() || title.trim()) && (
              <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 text-sm leading-relaxed text-foreground">
                {title.trim() && (
                  <div className="mb-1 font-bold">
                    <RichTex text={title} />
                  </div>
                )}
                <div className="whitespace-pre-wrap">
                  <RichTex text={body} />
                </div>
              </div>
            )}
          </div>

          {/* Interactive Poll Options */}
          {kind === "poll" && (
            <div className="space-y-2 rounded-2xl border border-border bg-secondary/25 p-3.5">
              <p className="!m-0 text-xs font-bold text-foreground">
                {w("Poll options (2 to 6)", "ඡන්ද විකල්ප (2 සිට 6 දක්වා)")}
              </p>
              {pollOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={120}
                    value={opt}
                    onChange={(e) => {
                      const next = [...pollOptions];
                      next[idx] = e.target.value;
                      setPollOptions(next);
                    }}
                    placeholder={w(`Option ${idx + 1}`, `විකල්පය ${idx + 1}`)}
                    className="flex-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs text-foreground"
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                      className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {pollOptions.length < 6 && (
                <button
                  type="button"
                  onClick={() => setPollOptions((prev) => [...prev, ""])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <Plus className="size-3.5" />
                  {w("Add option", "විකල්පයක් එක් කරන්න")}
                </button>
              )}
            </div>
          )}

          {/* Media / Diagram / Video Upload */}
          {kind === "video" ? (
            <div className="grid gap-3 rounded-2xl border border-border bg-secondary/25 p-3.5 sm:grid-cols-2">
              <label className="!m-0 text-xs font-semibold text-foreground">
                <span className="mb-1 block">
                  {w("Short video (MP4/WebM, max 6 MB)", "කෙටි වීඩියෝව (MP4/WebM)")}
                </span>
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                  className="w-full text-xs"
                />
              </label>
              <label className="!m-0 text-xs font-semibold text-foreground">
                <span className="mb-1 block">{w("Duration (seconds, max 120)", "කාලය (තත්පර)")}</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={videoDurationSec}
                  onChange={(e) => setVideoDurationSec(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs"
                />
              </label>
              <label className="!m-0 text-xs font-semibold text-foreground sm:col-span-2">
                <span className="mb-1 block">{w("Video poster frame (optional PNG/JPG)", "වීඩියෝ කවර රූපය (විකල්ප)")}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setPosterFile(e.target.files?.[0] || null)}
                  className="w-full text-xs"
                />
              </label>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-secondary/20 p-3">
              <label className="!m-0 flex cursor-pointer items-center justify-between gap-3 text-xs font-semibold text-muted-foreground">
                <span className="inline-flex items-center gap-2 text-foreground">
                  <ImageIcon className="size-4 text-primary" />
                  {mediaFile
                    ? mediaFile.name
                    : w("Attach a diagram or photo (optional, PNG/JPG up to 2 MB)", "රූප සටහනක් හෝ ඡායාරූපයක් අමුණන්න (විකල්ප)")}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                />
                {mediaFile && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setMediaFile(null);
                    }}
                    className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] text-destructive"
                  >
                    {w("Remove", "ඉවත්")}
                  </button>
                )}
              </label>
              {mediaPreviewUrl && mediaFile?.type.startsWith("image/") && (
                <img
                  src={mediaPreviewUrl}
                  alt="Preview"
                  className="mt-2.5 max-h-48 w-full rounded-xl border border-border object-contain bg-background/50"
                />
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
              {error}
            </p>
          )}

          {/* Footer actions */}
          <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
            <span className="text-[11px] text-muted-foreground">
              {audience === "batch"
                ? w("Visible only to your selected batch", "තෝරාගත් කණ්ඩායමට පමණක් පෙනේ")
                : w("Visible to verified Integral Academy members", "තහවුරු කළ ඇකඩමි සිසුන්ට පමණක් පෙනේ")}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="rounded-full border border-border bg-secondary/50 px-4 py-2 text-xs font-bold text-foreground transition hover:bg-secondary disabled:opacity-50"
              >
                {w("Cancel", "අවලංගු")}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm transition hover:brightness-110 disabled:opacity-50"
              >
                {busy ? w("Publishing…", "පළ කරමින්…") : w("Publish Post", "පළ කරන්න")}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
