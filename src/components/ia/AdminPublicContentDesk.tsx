import { useEffect, useState } from "react";
import { Eye, ExternalLink, Image as ImageIcon, Monitor, Plus, Smartphone, Trash2, Upload } from "lucide-react";
import {
  call,
  type AdminPublicContentData,
  type PublicAcademyContent,
} from "@/lib/client";
import { useAcademy } from "@/lib/demo";
import { useWords } from "./Forms";

async function fileToBase64(file: File): Promise<{ image: string; mime: string }> {
  if (file.size === 0 || file.size > 2_000_000) throw Error("image");
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(Error("image"));
    reader.readAsDataURL(file);
  });
  return { image: base64, mime: file.type || "image/png" };
}

export function AdminPublicContentDesk() {
  const w = useWords();
  const { refreshBrand } = useAcademy();
  const [meta, setMeta] = useState<AdminPublicContentData | null>(null);
  const [draft, setDraft] = useState<PublicAcademyContent | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [previewMode, setPreviewMode] = useState<"off" | "desktop" | "phone">("off");
  const [previewTick, setPreviewTick] = useState(1);

  async function load() {
    setError("");
    try {
      const res = await call<AdminPublicContentData>("admin-public-content");
      setMeta(res);
      setDraft(res.draft);
    } catch (e) {
      setError(e instanceof Error ? e.message : "unavailable");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function uploadAsset(slot: "portrait" | "class_photo", file: File | null) {
    if (!file || !draft) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const payload = await fileToBase64(file);
      const res = await call<{ id: number; url: string }>("public-content-asset", {
        slot,
        ...payload,
      });
      if (slot === "portrait") {
        setDraft({ ...draft, portrait_asset_id: res.id });
        setStatus(
          w(
            "Portrait uploaded to draft. Click Save draft to persist, then Publish when ready.",
            "ඡායාරූපය කෙටුම්පතට එක් කළා. සුරැකීමට Save draft ක්ලික් කරන්න.",
          ),
        );
      } else {
        setDraft({
          ...draft,
          class_photos: [
            ...draft.class_photos,
            { asset_id: res.id, caption_en: "", caption_si: "" },
          ],
        });
        setStatus(
          w(
            "Class photo added to draft. Add captions, save draft, and preview before publishing.",
            "පන්ති ඡායාරූපය කෙටුම්පතට එක් කළා.",
          ),
        );
      }
    } catch {
      setError(
        w(
          "Please upload a valid PNG or JPEG image up to 2 MB.",
          "2 MB ට අඩු වලංගු PNG හෝ JPEG රූපයක් උඩුගත කරන්න.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft() {
    if (!draft) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const res = await call<{ draft: PublicAcademyContent; has_unpublished_draft: boolean }>(
        "public-content-draft",
        draft,
      );
      setDraft(res.draft);
      setMeta((m) => (m ? { ...m, draft: res.draft, has_unpublished_draft: true } : m));
      setPreviewTick((n) => n + 1);
      setStatus(
        w(
          "Draft saved. Visitors still see the previous published homepage until you publish.",
          "කෙටුම්පත සුරැකුවා. ප්‍රකාශයට පත් කරන තුරු අමුත්තන්ට පෙර පිටුව පමණක් දිස්වේ.",
        ),
      );
    } catch {
      setError(
        w(
          "Could not save draft. Check WhatsApp URLs (https://chat.whatsapp.com, whatsapp.com/channel, or wa.me) and required result fields.",
          "කෙටුම්පත සුරැකීමට නොහැකි විය. WhatsApp සබැඳි සහ ප්‍රතිඵල විස්තර පරීක්ෂා කරන්න.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  async function publishDraft() {
    if (!draft) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      // Save latest form edits to draft first so Publish always publishes what is on screen
      await call("public-content-draft", draft);
      const res = await call<{ published: PublicAcademyContent; published_at: string }>(
        "public-content-publish",
        {},
      );
      setDraft(res.published);
      setMeta((m) =>
        m
          ? {
              ...m,
              published: res.published,
              draft: res.published,
              has_unpublished_draft: false,
              published_at: res.published_at,
            }
          : m,
      );
      setPreviewTick((n) => n + 1);
      await refreshBrand();
      setStatus(
        w(
          "Published! Visitors and students now see the updated homepage and academy motto.",
          "ප්‍රකාශයට පත් කළා! නව මුල් පිටුව දැන් සිසුන්ට සහ අමුත්තන්ට දිස්වේ.",
        ),
      );
    } catch {
      setError(
        w(
          "Publish failed. Check field values and try again.",
          "ප්‍රකාශයට පත් කිරීම අසාර්ථක විය. දත්ත පරීක්ෂා කර නැවත උත්සාහ කරන්න.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  async function discardDraft() {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const res = await call<{ draft: PublicAcademyContent }>("public-content-discard", {});
      setDraft(res.draft);
      setMeta((m) => (m ? { ...m, draft: res.draft, has_unpublished_draft: false } : m));
      setPreviewTick((n) => n + 1);
      setStatus(w("Draft reset to current published homepage.", "කෙටුම්පත පවතින ප්‍රකාශිත පිටුවට පෙරළා ගත්තා."));
    } catch {
      setError(w("Could not discard draft.", "කෙටුම්පත ඉවත් කළ නොහැක."));
    } finally {
      setBusy(false);
    }
  }

  if (!draft) {
    return (
      <p className="text-xs text-muted-foreground">
        {error ? error : w("Loading academy content settings…", "ඇකඩමි අන්තර්ගත සැකසුම් පූරණය වෙමින්…")}
      </p>
    );
  }

  return (
    <div className="space-y-4 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-secondary/40 px-3 py-2 text-xs">
        <span className="font-semibold text-foreground">
          {meta?.has_unpublished_draft
            ? w("Draft has unpublished edits", "ප්‍රකාශයට පත් නොකළ කෙටුම්පත් වෙනස්කම් ඇත")
            : w("Live homepage is up to date", "ප්‍රකාශිත මුල් පිටුව යාවත්කාලීනයි")}
        </span>
        <a
          href="/?preview=1"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-primary underline"
        >
          <ExternalLink className="size-3.5" />
          {w("Open draft preview tab", "පෙරදසුන නව ටැබයකින්")}
        </a>
      </div>

      {/* Core Identity */}
      <div className="space-y-2.5">
        <label>
          {w("Academy / Class name", "ඇකඩමියේ / පන්තියේ නම")}
          <input
            value={draft.class_name}
            maxLength={80}
            onChange={(e) => setDraft({ ...draft, class_name: e.target.value })}
          />
        </label>
        <label>
          {w("Exact English motto", "ඉංග්‍රීසි ආදර්ශ පාඨය")}
          <input
            value={draft.motto_en}
            maxLength={160}
            onChange={(e) => setDraft({ ...draft, motto_en: e.target.value })}
          />
        </label>
        <label>
          {w("Exact Sinhala motto", "සිංහල ආදර්ශ පාඨය")}
          <input
            value={draft.motto_si}
            maxLength={160}
            onChange={(e) => setDraft({ ...draft, motto_si: e.target.value })}
          />
        </label>
        <label>
          {w("Teacher display name (optional)", "ගුරුතුමාගේ නම (විකල්ප)")}
          <input
            value={draft.teacher_name}
            maxLength={100}
            placeholder={w("e.g. Kethmika Wijesinghe", "උදා: කේත්මික විජේසිංහ")}
            onChange={(e) => setDraft({ ...draft, teacher_name: e.target.value })}
          />
        </label>
        <label>
          {w("Teacher subtitle / qualification (optional)", "ගුරු විස්තරය (විකල්ප)")}
          <input
            value={draft.teacher_title}
            maxLength={160}
            placeholder={w("A/L Combined Mathematics Lecturer", "උ/පෙළ සංයුක්ත ගණිත ආචාර්ය")}
            onChange={(e) => setDraft({ ...draft, teacher_title: e.target.value })}
          />
        </label>
      </div>

      {/* Teacher Portrait */}
      <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3">
        <strong className="flex items-center gap-1.5 text-xs">
          <ImageIcon className="size-3.5 text-primary" />
          {w("Teacher portrait (PNG/JPEG, up to 2 MB)", "ගුරු ඡායාරූපය (PNG/JPEG)")}
        </strong>
        {draft.portrait_asset_id ? (
          <div className="flex items-center gap-3">
            <img
              src={`/api/public-asset/${draft.portrait_asset_id}`}
              alt={w("Teacher portrait draft", "ගුරු ඡායාරූපය")}
              className="size-16 rounded-xl border border-border object-cover"
            />
            <button
              type="button"
              disabled={busy}
              className="btn-ghost !px-2.5 !py-1 text-xs text-destructive"
              onClick={() => setDraft({ ...draft, portrait_asset_id: null })}
            >
              <Trash2 className="mr-1 inline size-3" />
              {w("Remove portrait", "ඉවත් කරන්න")}
            </button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {w("No portrait uploaded yet (monogram shown until uploaded).", "තවම ඡායාරූපයක් උඩුගත කර නැත.")}
          </p>
        )}
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-primary underline">
          <Upload className="size-3.5" />
          {w("Upload portrait photo", "ඡායාරූපය උඩුගත කරන්න")}
          <input
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              void uploadAsset("portrait", e.target.files?.[0] || null);
              e.target.value = "";
            }}
          />
        </label>
      </div>

      {/* WhatsApp Links */}
      <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3">
        <strong className="text-xs">
          {w("Official WhatsApp links (leave blank to hide)", "නිල WhatsApp සබැඳි (හිස්ව තැබුවහොත් සැඟවේ)")}
        </strong>
        <label>
          {w("WhatsApp group link", "WhatsApp සමූහ සබැඳිය")}
          <input
            type="url"
            value={draft.whatsapp_group_url}
            placeholder="https://chat.whatsapp.com/..."
            onChange={(e) => setDraft({ ...draft, whatsapp_group_url: e.target.value })}
          />
        </label>
        <label>
          {w("WhatsApp channel link", "WhatsApp නාලිකා සබැඳිය")}
          <input
            type="url"
            value={draft.whatsapp_channel_url}
            placeholder="https://whatsapp.com/channel/..."
            onChange={(e) => setDraft({ ...draft, whatsapp_channel_url: e.target.value })}
          />
        </label>
      </div>

      {/* Class Photos Gallery */}
      <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3">
        <div className="flex items-center justify-between gap-2">
          <strong className="text-xs">
            {w("Class photos (hidden if empty)", "පන්ති ඡායාරූප (හිස් නම් සැඟවේ)")}
          </strong>
          <label className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary underline">
            <Plus className="size-3.5" />
            {w("Add photo", "ඡායාරූපයක්")}
            <input
              type="file"
              accept="image/png,image/jpeg"
              className="hidden"
              disabled={busy}
              onChange={(e) => {
                void uploadAsset("class_photo", e.target.files?.[0] || null);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        {draft.class_photos.map((photo, idx) => (
          <div key={`${photo.asset_id}-${idx}`} className="space-y-1.5 rounded-lg border border-border bg-card p-2">
            <div className="flex items-center justify-between gap-2">
              <img
                src={`/api/public-asset/${photo.asset_id}`}
                alt={photo.caption_en || "Class photo"}
                className="h-14 w-20 rounded-md object-cover"
              />
              <button
                type="button"
                className="text-xs font-semibold text-destructive"
                onClick={() =>
                  setDraft({
                    ...draft,
                    class_photos: draft.class_photos.filter((_, i) => i !== idx),
                  })
                }
              >
                {w("Remove", "ඉවත්")}
              </button>
            </div>
            <input
              placeholder={w("English caption", "ඉංග්‍රීසි සිරස්තලය")}
              value={photo.caption_en}
              maxLength={160}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  class_photos: draft.class_photos.map((p, i) =>
                    i === idx ? { ...p, caption_en: e.target.value } : p,
                  ),
                })
              }
            />
            <input
              placeholder={w("Sinhala caption (optional)", "සිංහල සිරස්තලය (විකල්ප)")}
              value={photo.caption_si}
              maxLength={160}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  class_photos: draft.class_photos.map((p, i) =>
                    i === idx ? { ...p, caption_si: e.target.value } : p,
                  ),
                })
              }
            />
          </div>
        ))}
      </div>

      {/* Verified Results */}
      <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3">
        <div className="flex items-center justify-between gap-2">
          <strong className="text-xs">
            {w("Verified results (hidden if empty)", "සත්‍යාපිත ප්‍රතිඵල (හිස් නම් සැඟවේ)")}
          </strong>
          <button
            type="button"
            className="text-xs font-semibold text-primary underline"
            onClick={() =>
              setDraft({
                ...draft,
                verified_results: [
                  ...draft.verified_results,
                  { student_name: "", result: "A", exam_year: 2025, context: "" },
                ],
              })
            }
          >
            + {w("Add result", "ප්‍රතිඵලයක්")}
          </button>
        </div>
        {draft.verified_results.map((r, idx) => (
          <div key={idx} className="space-y-1.5 rounded-lg border border-border bg-card p-2">
            <div className="grid grid-cols-12 gap-1.5">
              <input
                className="col-span-6"
                placeholder={w("Student name", "ශිෂ්‍යයාගේ නම")}
                value={r.student_name}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    verified_results: draft.verified_results.map((item, i) =>
                      i === idx ? { ...item, student_name: e.target.value } : item,
                    ),
                  })
                }
              />
              <input
                className="col-span-3"
                placeholder={w("Grade", "සාමාර්ථය")}
                value={r.result}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    verified_results: draft.verified_results.map((item, i) =>
                      i === idx ? { ...item, result: e.target.value } : item,
                    ),
                  })
                }
              />
              <input
                className="col-span-3"
                type="number"
                min={2000}
                max={2040}
                placeholder="2025"
                value={r.exam_year}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    verified_results: draft.verified_results.map((item, i) =>
                      i === idx ? { ...item, exam_year: Number(e.target.value) || 2025 } : item,
                    ),
                  })
                }
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                className="flex-1"
                placeholder={w("Context (e.g. District Rank 4 · Colombo · Combined Maths)", "විස්තරය (උදා: දිස්ත්‍රික් 4 · කොළඹ)")}
                value={r.context}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    verified_results: draft.verified_results.map((item, i) =>
                      i === idx ? { ...item, context: e.target.value } : item,
                    ),
                  })
                }
              />
              <button
                type="button"
                className="text-xs font-semibold text-destructive"
                onClick={() =>
                  setDraft({
                    ...draft,
                    verified_results: draft.verified_results.filter((_, i) => i !== idx),
                  })
                }
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Action Buttons: Save Draft, Preview Phone/Desktop, Publish, Discard */}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={saveDraft} className="secondaryButton text-xs">
          {w("Save draft", "කෙටුම්පත සුරකින්න")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setPreviewMode((m) => (m === "phone" ? "off" : "phone"))}
          className="secondaryButton text-xs"
        >
          <Smartphone className="size-3.5" />
          {w("Phone preview", "දුරකථන පෙරදසුන")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setPreviewMode((m) => (m === "desktop" ? "off" : "desktop"))}
          className="secondaryButton text-xs"
        >
          <Monitor className="size-3.5" />
          {w("Desktop preview", "පරිගණක පෙරදසුන")}
        </button>
        <button type="button" disabled={busy} onClick={publishDraft} className="primaryButton text-xs">
          <Eye className="size-3.5" />
          {w("Publish live", "ප්‍රකාශයට පත් කරන්න")}
        </button>
        {meta?.has_unpublished_draft && (
          <button type="button" disabled={busy} onClick={discardDraft} className="btn-ghost text-xs">
            {w("Discard draft", "ඉවත් කරන්න")}
          </button>
        )}
      </div>

      {status && (
        <p role="status" className="notice text-xs">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs font-semibold text-destructive">
          {error}
        </p>
      )}

      {/* Embedded Live Draft Preview (Phone 390px or Desktop) */}
      {previewMode !== "off" && (
        <div className="space-y-2 rounded-2xl border border-primary/40 bg-card p-3">
          <div className="flex items-center justify-between text-xs">
            <strong className="text-primary">
              {previewMode === "phone"
                ? w("Phone preview (390px) — Draft", "දුරකථන පෙරදසුන (390px)")
                : w("Desktop preview — Draft", "පරිගණක පෙරදසුන")}
            </strong>
            <button
              type="button"
              className="text-muted-foreground underline"
              onClick={() => setPreviewMode("off")}
            >
              {w("Close preview", "වසන්න")}
            </button>
          </div>
          <div className="overflow-x-auto">
            <iframe
              key={`${previewMode}-${previewTick}`}
              src={`/?preview=1&t=${previewTick}`}
              title="Academy Homepage Draft Preview"
              className="mx-auto rounded-xl border border-border bg-background"
              style={{
                width: previewMode === "phone" ? 390 : "100%",
                height: 560,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
