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

export function buildYouTubeEmbedUrl(videoId: string, origin?: string): string {
  const params = new URLSearchParams({
    rel: "0",
    playsinline: "1",
    enablejsapi: "1",
    fs: "1",
  });
  if (origin && /^https?:\/\//i.test(origin)) {
    params.set("origin", origin);
  }
  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

export function youtubeErrorMessage(
  code: number,
  role: "student" | "admin",
): [string, string] {
  if (code === 101 || code === 150) {
    return role === "admin"
      ? [
          "YouTube embedding is disabled for this video (Error " +
            code +
            "). Open YouTube Studio → Video details → Show more → Allow embedding, and verify visibility is Unlisted or Public.",
          "මෙම වීඩියෝව සඳහා YouTube embed කිරීම අක්‍රිය කර ඇත (Error " +
            code +
            "). YouTube Studio හි Allow embedding සක්‍රිය කර Unlisted හෝ Public බව තහවුරු කරන්න.",
        ]
      : [
          "This recording cannot be played inside the lesson because embedding is disabled on YouTube. Please inform your teacher.",
          "මෙම පටිගත කිරීම YouTube හි embed කිරීම අක්‍රිය කර ඇති නිසා පාඩම තුළ වාදනය කළ නොහැක. කරුණාකර ගුරුවරයාට දන්වන්න.",
        ];
  }
  return role === "admin"
    ? [
        "This YouTube recording is currently unavailable (Error " +
          code +
          "). Check in YouTube Studio that the video exists, is set to Unlisted or Public (not Private), and has no playback restriction.",
        "මෙම YouTube පටිගත කිරීම දැනට ලබාගත නොහැක (Error " +
          code +
          "). YouTube Studio හි වීඩියෝව Unlisted හෝ Public බව සහ සීමා නොමැති බව පරීක්ෂා කරන්න.",
      ]
    : [
        "This recording is currently unavailable on YouTube (it may be private, removed, or restricted). Please contact your teacher.",
        "මෙම පටිගත කිරීම දැනට YouTube හි ලබාගත නොහැක (පෞද්ගලික හෝ ඉවත් කර ඇති විය හැක). කරුණාකර ගුරුවරයා අමතන්න.",
      ];
}
