export type Lang = "en" | "si";

export function makeWords(lang: Lang) {
  return (en: string, si: string) => (lang === "si" ? si : en);
}

const ERRORS: Record<string, [string, string]> = {
  invalid: ["Check the details and try again.", "විස්තර පරීක්ෂා කර නැවත උත්සාහ කරන්න."],
  credentials: [
    "Check your account ID and password. Verify your email before logging in.",
    "ගිණුම් අංකය සහ මුරපදය පරීක්ෂා කරන්න. පළමුව ඊමේල් තහවුරු කරන්න.",
  ],
  password: [
    "Use a password of 12 to 128 characters.",
    "අක්ෂර 12 සිට 128 දක්වා මුරපදයක් භාවිත කරන්න.",
  ],
  verifyPassword: [
    "Enter the password you chose when creating your account.",
    "ගිණුම සෑදීමේදී තෝරාගත් මුරපදය ඇතුළත් කරන්න.",
  ],
  expired: [
    "This link or access period has expired. Request a new link if needed.",
    "මෙම සබැඳිය හෝ ප්‍රවේශ කාලය අවසන් වී ඇත. අවශ්‍ය නම් නව සබැඳියක් ඉල්ලන්න.",
  ],
  conflict: [
    "This enrollment request already exists or has changed. Pull to refresh.",
    "මෙම ලියාපදිංචි ඉල්ලීම දැනටමත් පවතී හෝ වෙනස් වී ඇත. නැවත පූරණය කරන්න.",
  ],
  image: [
    "Choose a clear bank slip image under 2 MB.",
    "මෙගාබයිට් 2 ට අඩු පැහැදිලි බැංකු රිසිට්පත් රූපයක් තෝරන්න.",
  ],
  video: [
    "Enter a valid YouTube recording link.",
    "වලංගු YouTube පටිගත කිරීමේ සබැඳියක් ඇතුළත් කරන්න.",
  ],
  videoFile: [
    "Choose an MP4 or WebM video under 6 MB.",
    "මෙගාබයිට් 6 ට අඩු MP4 හෝ WebM වීඩියෝවක් තෝරන්න.",
  ],
  videoDuration: [
    "Short maths videos must be between 1 and 120 seconds.",
    "කෙටි ගණිත වීඩියෝ තත්පර 1 සිට 120 දක්වා විය යුතුය.",
  ],
  reason: [
    "Enter a reason for this decision.",
    "මෙම තීරණය සඳහා හේතුවක් ඇතුළත් කරන්න.",
  ],
  mfa: ["Enter a fresh 6 digit authenticator code.", "නව ඉලක්කම් 6 කේතය ඇතුළත් කරන්න."],
  denied: [
    "Access denied. You do not have permission for this resource.",
    "ප්‍රවේශය ප්‍රතික්ෂේප විය. ඔබට මෙම සම්පතට අවසර නැත.",
  ],
  rate: [
    "Too many attempts. Please wait before trying again.",
    "උත්සාහ ගණන වැඩියි. මඳක් රැඳී නැවත උත්සාහ කරන්න.",
  ],
  missing: ["Requested item could not be found.", "ඉල්ලූ අයිතමය සොයාගත නොහැක."],
  network: [
    "Cannot reach the local server. Check that your phone and PC are on the same Wi-Fi and the server address is correct.",
    "දේශීය සේවාදායකයට සම්බන්ධ විය නොහැක. ඔබේ දුරකථනය සහ පරිගණකය එකම Wi-Fi ජාලයේ ඇත්දැයි පරීක්ෂා කරන්න.",
  ],
};

export function explainError(err: unknown, lang: Lang): string {
  const code = err instanceof Error ? err.message : "";
  const pair = ERRORS[code] ?? [
    "Service unavailable. Check the server connection and try again.",
    "සේවාව ලබාගත නොහැක. සේවාදායක සම්බන්ධතාව පරීක්ෂා කරන්න.",
  ];
  return lang === "si" ? pair[1] : pair[0];
}
