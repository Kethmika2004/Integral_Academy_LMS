export type Lang = "en" | "si";

export function makeWords(lang: Lang) {
  return (en: string, si: string) => (lang === "si" ? si : en);
}

const ERRORS: Record<string, [string, string]> = {
  invalid: ["Check the details and try again.", "විස්තර පරීක්ෂා කර නැවත උත්සාහ කරන්න."],
  credentials: [
    "Check your account ID and password. Verify your email before logging in.",
    "ගිණුම් අංකය සහ මුරපදය පරීක්ෂා කරන්න.",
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
