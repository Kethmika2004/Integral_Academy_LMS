export const MAX_SHORT_VIDEO_BYTES = 6 * 1024 * 1024;
export const MIN_SHORT_VIDEO_SEC = 1;
export const MAX_SHORT_VIDEO_SEC = 120;

export type AllowedVideoMime = "video/mp4" | "video/webm";

export function inferVideoMime(
  mimeRaw?: string | null,
  fileName?: string | null,
): AllowedVideoMime | null {
  const m = String(mimeRaw || "").trim().toLowerCase();
  if (m === "video/mp4") return "video/mp4";
  if (m === "video/webm") return "video/webm";
  const name = String(fileName || "").trim().toLowerCase();
  if (name.endsWith(".mp4")) return "video/mp4";
  if (name.endsWith(".webm")) return "video/webm";
  return null;
}

export type VideoValidationResult =
  | { ok: true; mime: AllowedVideoMime; bytes: number; durationSec: number }
  | { ok: false; code: "videoFile" | "videoDuration" };

export function validateShortVideoSelection(input: {
  mimeRaw?: string | null;
  fileName?: string | null;
  bytes: number;
  durationSec: number;
}): VideoValidationResult {
  const mime = inferVideoMime(input.mimeRaw, input.fileName);
  if (!mime) return { ok: false, code: "videoFile" };
  if (!Number.isFinite(input.bytes) || input.bytes < 16 || input.bytes > MAX_SHORT_VIDEO_BYTES) {
    return { ok: false, code: "videoFile" };
  }
  const durationSec = Math.round(Number(input.durationSec));
  if (
    !Number.isFinite(durationSec) ||
    durationSec < MIN_SHORT_VIDEO_SEC ||
    durationSec > MAX_SHORT_VIDEO_SEC
  ) {
    return { ok: false, code: "videoDuration" };
  }
  return { ok: true, mime, bytes: input.bytes, durationSec };
}
