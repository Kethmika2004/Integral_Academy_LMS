import type { Lang } from "./i18n";

export function extractYouTubeId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  let videoId = "";
  if (host === "youtu.be") {
    videoId = url.pathname.split("/").filter(Boolean)[0] || "";
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const cleanPath = url.pathname.replace(/\/+$/, "");
    if (cleanPath === "/watch") {
      videoId = url.searchParams.get("v") || "";
    } else {
      const parts = cleanPath.split("/").filter(Boolean);
      if (["embed", "live", "shorts", "v"].includes(parts[0] || "")) {
        videoId = parts[1] || "";
      }
    }
  }
  return /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : null;
}

export function youtubeErrorText(code: number, lang: Lang): string {
  if (code === 101 || code === 150) {
    return lang === "si"
      ? `මෙම පටිගත කිරීම YouTube හි embed කිරීම අක්‍රිය කර ඇති නිසා පාඩම තුළ වාදනය කළ නොහැක (Error ${code}). කරුණාකර ගුරුවරයාට දන්වන්න.`
      : `This recording cannot be played inside the lesson because YouTube embedding is disabled on this video (Error ${code}). Please inform your teacher.`;
  }
  return lang === "si"
    ? `මෙම YouTube පටිගත කිරීම දැනට ලබාගත නොහැක (Error ${code}). කරුණාකර ගුරුවරයා අමතන්න.`
    : `This recording is currently unavailable on YouTube (Error ${code}). It may be private, removed, or restricted. Please contact your teacher.`;
}
