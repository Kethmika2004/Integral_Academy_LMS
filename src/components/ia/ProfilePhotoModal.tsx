import { useRef, useState } from "react";
import { Camera, Move, RotateCcw, Trash2, Upload, X, ZoomIn } from "lucide-react";
import { useWords } from "./Forms";
import { call } from "@/lib/client";

export function ProfilePhotoModal({
  open,
  kind,
  hasExisting,
  currentSrc,
  initialPosition,
  onClose,
  onSaved,
}: {
  open: boolean;
  kind: "avatar" | "cover";
  hasExisting: boolean;
  currentSrc: string;
  initialPosition: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const w = useWords();
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [posX, setPosX] = useState(() => Number(initialPosition.split(/\s+/)[0]?.replace("%", "")) || 50);
  const [posY, setPosY] = useState(() => Number(initialPosition.split(/\s+/)[1]?.replace("%", "")) || 50);
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const isAvatar = kind === "avatar";
  const activePreview = previewUrl || (hasExisting ? currentSrc : "");

  const onFilePicked = (file: File | undefined) => {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setError(w("Choose a PNG or JPEG photograph.", "PNG හෝ JPEG ඡායාරූපයක් තෝරන්න."));
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError(w("Image must be under 6 MB.", "ඡායාරූපය MB 6 ට අඩු විය යුතුය."));
      return;
    }
    setError("");
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setPosX(50);
    setPosY(50);
    setZoom(1);
  };

  // Crop & optimize uploaded image via offscreen canvas so proportions & size stay crisp (<2 MB)
  async function renderOptimizedBase64(file: File): Promise<{ image: string; mime: string }> {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image"));
      el.src = URL.createObjectURL(file);
    });
    const outW = isAvatar ? 512 : 1280;
    const outH = isAvatar ? 512 : 460;
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("image");

    const coverScale = Math.max(outW / img.width, outH / img.height) * zoom;
    const drawW = img.width * coverScale;
    const drawH = img.height * coverScale;
    const dx = -((drawW - outW) * (posX / 100));
    const dy = -((drawH - outH) * (posY / 100));
    ctx.fillStyle = "#010528";
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, dx, dy, drawW, drawH);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
    return { image: dataUrl.split(",")[1] || "", mime: "image/jpeg" };
  }

  const handleSave = async () => {
    setBusy(true);
    setError("");
    try {
      const positionStr = `${Math.round(posX)}% ${Math.round(posY)}%`;
      if (selectedFile) {
        const optimized = await renderOptimizedBase64(selectedFile);
        await call("profile-image-upload", { kind, ...optimized });
        await call("settings-account-save", isAvatar ? { avatar_position: "50% 50%" } : { cover_position: "50% 50%" });
      } else if (hasExisting) {
        await call(
          "settings-account-save",
          isAvatar ? { avatar_position: positionStr } : { cover_position: positionStr },
        );
      }
      onSaved();
      onClose();
    } catch {
      setError(w("Could not save image. Use PNG or JPEG under 2 MB.", "ඡායාරූපය සුරැකිය නොහැකි විය."));
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    setError("");
    try {
      await call("profile-image-remove", { kind });
      setPreviewUrl("");
      setSelectedFile(null);
      onSaved();
      onClose();
    } catch {
      setError(w("Could not remove photograph.", "ඡායාරූපය ඉවත් කළ නොහැකි විය."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAvatar ? w("Edit profile picture", "පැතිකඩ ඡායාරූපය සංස්කරණය") : w("Edit cover photograph", "කවර ඡායාරූපය සංස්කරණය")}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#010528]/60 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-cal-enter w-full max-w-lg space-y-4 rounded-3xl border border-border bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="!my-0 text-lg font-bold text-foreground">
            {isAvatar
              ? w("Edit Profile Picture", "පැතිකඩ ඡායාරූපය සංස්කරණය")
              : w("Edit Cover Photograph", "කවර ඡායාරූපය සංස්කරණය")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={w("Close", "වසන්න")}
            className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Live Crop & Position Preview */}
        <div className="flex justify-center">
          <div
            className={`relative overflow-hidden border-2 border-border bg-secondary/50 ${
              isAvatar ? "size-44 rounded-full shadow-lg" : "h-40 w-full rounded-2xl"
            }`}
          >
            {activePreview ? (
              <img
                src={activePreview}
                alt={w("Preview", "පෙරදසුන")}
                style={{
                  objectPosition: `${posX}% ${posY}%`,
                  transform: `scale(${zoom})`,
                }}
                className="size-full object-cover transition-transform duration-150"
              />
            ) : (
              <div className="bg-grid flex size-full items-center justify-center text-xs text-muted-foreground">
                {w("Default Integral Academy cover", "පෙරනිමි කවරය")}
              </div>
            )}
          </div>
        </div>

        {/* Upload / Camera Actions */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={(e) => onFilePicked(e.target.files?.[0])}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/jpeg,image/png"
            capture={isAvatar ? "user" : "environment"}
            className="hidden"
            onChange={(e) => onFilePicked(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-xs font-bold text-primary hover:bg-primary/18"
          >
            <Upload className="size-3.5" />
            {w("Upload photo", "ඡායාරූපය උඩුගත කරන්න")}
          </button>
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-4 py-2 text-xs font-bold text-foreground hover:border-primary"
          >
            <Camera className="size-3.5" />
            {w("Take photo", "ඡායාරූපයක් ගන්න")}
          </button>
        </div>

        {/* Crop Zoom & Reposition Sliders */}
        {activePreview && (
          <div className="space-y-2.5 rounded-2xl border border-border/70 bg-secondary/30 p-3.5 text-xs">
            <label className="!m-0 flex items-center gap-3">
              <span className="flex w-24 items-center gap-1 font-semibold text-muted-foreground">
                <Move className="size-3.5" /> {w("Horizontal", "තිරස්")}
              </span>
              <input type="range" min={0} max={100} value={posX} onChange={(e) => setPosX(Number(e.target.value))} className="!m-0 !p-0 flex-1" />
            </label>
            <label className="!m-0 flex items-center gap-3">
              <span className="flex w-24 items-center gap-1 font-semibold text-muted-foreground">
                <Move className="size-3.5" /> {w("Vertical", "සිරස්")}
              </span>
              <input type="range" min={0} max={100} value={posY} onChange={(e) => setPosY(Number(e.target.value))} className="!m-0 !p-0 flex-1" />
            </label>
            {selectedFile && (
              <label className="!m-0 flex items-center gap-3">
                <span className="flex w-24 items-center gap-1 font-semibold text-muted-foreground">
                  <ZoomIn className="size-3.5" /> {w("Zoom / Crop", "විශාලනය")}
                </span>
                <input
                  type="range"
                  min={1}
                  max={2.4}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="!m-0 !p-0 flex-1"
                />
              </label>
            )}
          </div>
        )}

        {error && <p role="alert" className="!m-0 text-xs font-semibold text-destructive">{error}</p>}

        {/* Footer Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          {hasExisting ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRemove()}
              className="inline-flex items-center gap-1.5 rounded-full border border-destructive/40 px-3.5 py-2 text-xs font-bold text-destructive hover:bg-destructive/10"
            >
              {isAvatar ? <Trash2 className="size-3.5" /> : <RotateCcw className="size-3.5" />}
              {isAvatar ? w("Remove photo", "ඡායාරූපය ඉවත් කරන්න") : w("Restore default", "පෙරනිමියට")}
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-border px-4 py-2 text-xs font-semibold text-foreground"
            >
              {w("Cancel", "අවලංගු කරන්න")}
            </button>
            <button
              type="button"
              disabled={busy || (!selectedFile && !hasExisting)}
              onClick={() => void handleSave()}
              className="btn !min-h-[38px] !py-1.5 text-xs"
            >
              {busy ? w("Saving…", "සුරකිමින්…") : w("Save photo", "සුරකින්න")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
