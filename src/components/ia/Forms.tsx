import { useCallback, useState, useEffect, type ReactNode, type InputHTMLAttributes } from "react";
import { usePrefs } from "@/lib/prefs";
import { call } from "@/lib/client";
export function useWords() {
  const { lang } = usePrefs();
  return useCallback((en: string, si: string) => (lang === "en" ? en : si), [lang]);
}
const errors: Record<string, [string, string]> = {
  invalid: ["Check the details and try again.", "විස්තර පරීක්ෂා කර නැවත උත්සාහ කරන්න."],
  credentials: [
    "Check your account ID and password. Verify your email before logging in.",
    "ගිණුම් අංකය සහ මුරපදය පරීක්ෂා කරන්න. පළමුව ඊමේල් ලිපිනය තහවුරු කරන්න.",
  ],
  expired: [
    "This link or access period has expired. Request a new link if needed.",
    "මෙම සබැඳිය හෝ ප්‍රවේශ කාලය අවසන් වී ඇත. අවශ්‍ය නම් නව සබැඳියක් ඉල්ලන්න.",
  ],
  password: [
    "Use a password of 12 to 128 characters.",
    "අක්ෂර 12 සිට 128 දක්වා මුරපදයක් භාවිත කරන්න.",
  ],
  verifyPassword: [
    "Enter the password you chose at signup.",
    "ලියාපදිංචියේදී තෝරාගත් මුරපදය ඇතුළත් කරන්න.",
  ],
  mfa: ["Enter a fresh six digit authenticator code.", "යෙදුමේ නව ඉලක්කම් හයේ කේතය ඇතුළත් කරන්න."],
  denied: ["Access denied.", "ප්‍රවේශය ප්‍රතික්ෂේප විය."],
  conflict: [
    "This request has changed. Refresh to see its status.",
    "මෙම ඉල්ලීම වෙනස් වී ඇත. තත්ත්වය බැලීමට නැවත පූරණය කරන්න.",
  ],
  rate: [
    "Too many attempts. Try again in ten minutes.",
    "උත්සාහ ගණන වැඩියි. මිනිත්තු දහයකින් නැවත උත්සාහ කරන්න.",
  ],
  image: [
    "Choose a PNG slip under 2 MB and 4 megapixels.",
    "මෙගාබයිට් 2 සහ මෙගාපික්සල් 4 ට අඩු PNG රිසිට්පතක් තෝරන්න.",
  ],
  reason: [
    "Enter a reason for this decision.",
    "මෙම තීරණය සඳහා හේතුවක් ඇතුළත් කරන්න.",
  ],
  video: [
    "Enter a valid YouTube video link (for example https://youtu.be/...).",
    "වලංගු YouTube වීඩියෝ සබැඳියක් ඇතුළත් කරන්න (උදා: https://youtu.be/...).",
  ],
  pdf: [
    "Choose a valid PDF file up to 8 MB.",
    "මෙගාබයිට් 8 ට අඩු වලංගු PDF ගොනුවක් තෝරන්න.",
  ],
  csv: [
    "Fix invalid or duplicate rows in the CSV preview before saving.",
    "සුරැකීමට පෙර CSV පෙරදසුනේ ඇති වැරදි හෝ අනුපිටපත් පේළි නිවැරදි කරන්න.",
  ],
  videoFile: [
    "Choose an MP4 or WebM video under 6 MB.",
    "මෙගාබයිට් 6 ට අඩු MP4 හෝ WebM වීඩියෝවක් තෝරන්න.",
  ],
  videoDuration: [
    "Short maths videos must be between 1 and 120 seconds.",
    "කෙටි ගණිත වීඩියෝ තත්පර 1 සිට 120 දක්වා විය යුතුය.",
  ],
  ocr: [
    "Review and approve uncertain OCR equations before publishing.",
    "ප්‍රකාශයට පත් කිරීමට පෙර අවිනිශ්චිත OCR සමීකරණ පරීක්ෂා කර අනුමත කරන්න.",
  ],
};
export function useError() {
  const w = useWords();
  return (e: unknown) =>
    w(
      ...(errors[e instanceof Error ? e.message : ""] ?? [
        "Service unavailable. Please try again.",
        "සේවාව ලබාගත නොහැක. නැවත උත්සාහ කරන්න.",
      ]),
    );
}
export function Field({
  label,
  ...props
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label>
      {label}
      <input required {...props} />
    </label>
  );
}
export function Submit({
  label,
  children,
  run,
}: {
  label: string;
  children?: ReactNode;
  run: (data: FormData) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const explain = useError();
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const form = e.currentTarget;
        const data = new FormData(form);
        setBusy(true);
        setError("");
        try {
          await run(data);
        } catch (e) {
          setError(explain(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      <button className="btn" disabled={busy}>
        {label}
        {busy ? " …" : ""}
      </button>
    </form>
  );
}
export function useData<T>(key: string) {
  const [data, setData] = useState<T>(),
    [error, setError] = useState(""),
    [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    call<T>(key)
      .then((v) => {
        if (active) {
          setData(v);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [key, version]);
  return { data, error, refresh: () => setVersion((n) => n + 1) };
}
export function Wait({ error, retry }: { error: string; retry: () => void }) {
  const w = useWords();
  return (
    <div role="status">
      {error ? (
        <button className="btn" onClick={retry}>
          {w("Unable to load. Retry", "පූරණය කළ නොහැක. නැවත උත්සාහ කරන්න")}
        </button>
      ) : (
        w("Loading…", "පූරණය වෙමින්…")
      )}
    </div>
  );
}
export function statusName(status: string, w: ReturnType<typeof useWords>) {
  const labels: Record<string, [string, string]> = {
    pending: ["Pending", "පොරොත්තුවේ"],
    approved: ["Approved", "අනුමතයි"],
    requested: ["Information requested", "විස්තර ඉල්ලා ඇත"],
    rejected: ["Rejected", "ප්‍රතික්ෂේපිතයි"],
    revoked: ["Revoked", "ප්‍රවේශය ඉවත් කර ඇත"],
    enroll: ["Submitted", "ඉදිරිපත් කර ඇත"],
    replace: ["Slip replaced", "රිසිට්පත වෙනස් කළා"],
    requested_access: ["Access requested", "ප්‍රවේශය ඉල්ලා ඇත"],
    bundled: ["Included via course bundle", "පාඨමාලා පැකේජය හරහා ඇතුළත්"],
    none: ["Not requested", "තවම ඉල්ලා නැත"],
    awaiting_approval: ["Awaiting batch approval", "කණ්ඩායම් අනුමැතිය අපේක්ෂාවෙන්"],
    upcoming: ["Upcoming", "ඉදිරියේදී නිකුත් වේ"],
    available: ["Available", "ලබාගත හැකියි"],
    scored: ["Scored", "ලකුණු ලබා දී ඇත"],
    absent: ["Absent", "නොපැමිණියා"],
    exempt: ["Exempt", "නිදහස්"],
    ungraded: ["Ungraded", "තවම ලකුණු කර නැත"],
  };
  return labels[status] ? w(...labels[status]) : status;
}
