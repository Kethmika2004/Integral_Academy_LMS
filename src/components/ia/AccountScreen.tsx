import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { AuthShell } from "./AuthShell";
import { useError, useWords } from "./Forms";
import { call } from "@/lib/client";
import { usePrefs } from "@/lib/prefs";

export type Mode = "login" | "signup" | "verify" | "recover" | "reset" | "mfa";

const headings: Record<Mode, [string, string]> = {
  login: ["Welcome Back!", "නැවත සාදරයෙන් පිළිගනිමු!"],
  signup: ["Create Account", "ගිණුමක් සාදන්න"],
  verify: ["Verify Email", "ඊමේල් තහවුරු කරන්න"],
  recover: ["Account Recovery", "ගිණුම ප්‍රතිසාධනය"],
  reset: ["Reset Password", "මුරපදය වෙනස් කරන්න"],
  mfa: ["Verify Your Identity", "ඔබගේ අනන්‍යතාව තහවුරු කරන්න"],
};

const subtitles: Record<Mode, [string, string]> = {
  login: ["Continue your mathematics journey.", "ඔබේ ගණිත ගමන ඉදිරියටම ගෙන යන්න."],
  signup: [
    "Begin your A/L Combined Mathematics journey.",
    "ඔබේ උසස් පෙළ සංයුක්ත ගණිත ගමන ආරම්භ කරන්න.",
  ],
  verify: [
    "Activate your Integral Academy student account.",
    "ඔබේ Integral Academy ශිෂ්‍ය ගිණුම සක්‍රිය කරන්න.",
  ],
  recover: [
    "Recover your password or academy account ID.",
    "ඔබගේ මුරපදය හෝ ගිණුම් අංකය නැවත ලබාගන්න.",
  ],
  reset: [
    "Choose a strong new password for your account.",
    "ඔබේ ගිණුම සඳහා ශක්තිමත් නව මුරපදයක් තෝරන්න.",
  ],
  mfa: [
    "Enter the 6-digit code from your authenticator app.",
    "ඔබේ සත්‍යාපන යෙදුමේ ඉලක්කම් 6 කේතය ඇතුළත් කරන්න.",
  ],
};

const submitLabels: Record<Mode, [string, string]> = {
  login: ["Log in", "පිවිසෙන්න"],
  signup: ["Create account", "ගිණුමක් සාදන්න"],
  verify: ["Verify email", "ඊමේල් තහවුරු කරන්න"],
  recover: ["Send instructions", "උපදෙස් යවන්න"],
  reset: ["Reset password", "මුරපදය වෙනස් කරන්න"],
  mfa: ["Verify & continue", "තහවුරු කර පිවිසෙන්න"],
};

function AuthInput({
  label,
  icon,
  isPassword = false,
  hint,
  ...props
}: {
  label: string;
  icon: ReactNode;
  isPassword?: boolean;
  hint?: string | undefined;
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const w = useWords();
  const [revealed, setRevealed] = useState(false);

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-[13px] font-semibold tracking-wide text-[#0B1742] dark:text-[#E2F1FF]"
      >
        {label}
      </label>
      <div className="group relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#0B1742]/45 transition-colors duration-200 group-focus-within:text-[#0077FF] dark:text-[#BAE6FD]/50 dark:group-focus-within:text-[#38BDF8]"
        >
          {icon}
        </span>
        <input
          id={id}
          required
          {...props}
          type={isPassword ? (revealed ? "text" : "password") : props.type}
          className={`min-h-[48px] w-full scroll-mt-6 rounded-2xl border border-[#010528]/12 bg-white/82 py-2.5 pl-10 text-[16px] text-[#010528] shadow-[inset_0_1px_2px_rgba(1,5,40,0.04)] outline-none transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-[#010528]/38 hover:border-[#0077FF]/35 focus:border-[#0077FF] focus:bg-white focus:ring-4 focus:ring-[#0077FF]/18 dark:border-[#7DD3FC]/18 dark:bg-[#030A2E]/78 dark:text-[#FAF6EE] dark:placeholder:text-[#BAE6FD]/35 dark:hover:border-[#38BDF8]/40 dark:focus:border-[#38BDF8] dark:focus:bg-[#050E3D] dark:focus:ring-[#38BDF8]/22 ${
            isPassword ? "pr-12" : "pr-4"
          }`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((prev) => !prev)}
            aria-label={
              revealed
                ? w("Hide password", "මුරපදය සඟවන්න")
                : w("Show password", "මුරපදය පෙන්වන්න")
            }
            aria-pressed={revealed}
            className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-[#0B1742]/55 transition hover:bg-[#0077FF]/10 hover:text-[#0055CC] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0077FF] dark:text-[#BAE6FD]/65 dark:hover:bg-[#38BDF8]/15 dark:hover:text-[#7DD3FC]"
          >
            <span className="relative block size-[18px]">
              <Eye
                aria-hidden="true"
                className={`absolute inset-0 size-[18px] transition-all duration-200 ${
                  revealed ? "scale-75 rotate-12 opacity-0" : "scale-100 rotate-0 opacity-100"
                }`}
              />
              <EyeOff
                aria-hidden="true"
                className={`absolute inset-0 size-[18px] transition-all duration-200 ${
                  revealed ? "scale-100 rotate-0 opacity-100" : "scale-75 -rotate-12 opacity-0"
                }`}
              />
            </span>
          </button>
        )}
      </div>
      {hint && (
        <p className="text-xs leading-relaxed text-[#0B1742]/65 dark:text-[#BAE6FD]/70">{hint}</p>
      )}
    </div>
  );
}

export function AccountScreen({ mode }: { mode: Mode }) {
  const w = useWords();
  const explain = useError();
  const { lang } = usePrefs();

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [succeeded, setSucceeded] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [token, setToken] = useState(() =>
    typeof window === "undefined" ? "" : window.location.hash.slice(1),
  );
  const [recovery, setRecovery] = useState(() => {
    if (typeof window === "undefined") return "forgot-password";
    const typeParam = new URLSearchParams(window.location.search).get("type");
    return typeParam === "forgot-id" ? "forgot-id" : "forgot-password";
  });

  useEffect(() => {
    const update = () => {
      setToken(window.location.hash.slice(1));
      setMessage("");
      setError("");
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  const hasToken = mode === "verify" && !!token;
  const missingResetToken = mode === "reset" && !token;
  const needsEmail = mode === "signup" || mode === "recover" || (mode === "verify" && !token);
  const needsPassword =
    mode === "login" || mode === "signup" || (mode === "reset" && !!token) || hasToken;

  const heading = w(...headings[mode]);
  const subtitle =
    mode === "verify"
      ? hasToken
        ? w(
            "Confirm your signup password to receive your student ID.",
            "ශිෂ්‍ය අංකය ලබාගැනීමට ලියාපදිංචි මුරපදය තහවුරු කරන්න.",
          )
        : w(
            "Enter your signup email to receive a fresh verification link.",
            "නව තහවුරු කිරීමේ සබැඳියක් සඳහා ඔබගේ ඊමේල් ලිපිනය ඇතුළත් කරන්න.",
          )
      : w(...subtitles[mode]);

  const buttonLabel =
    mode === "verify" && !token
      ? w("Resend verification link", "සබැඳිය නැවත එවන්න")
      : w(...submitLabels[mode]);

  const sent = w(
    "If the address is eligible, instructions have been sent. Check your email inbox (or the local test inbox in local mode).",
    "ලිපිනය සුදුසු නම් උපදෙස් යවා ඇත. ඔබේ ඊමේල් පෙට්ටිය (හෝ දේශීය පරීක්ෂණ තැපැල් පෙට්ටිය) පරීක්ෂා කරන්න.",
  );

  const navigateWithConfirmation = (target: string) => {
    setSucceeded(true);
    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      location.assign(target);
      return;
    }
    window.setTimeout(() => {
      location.assign(target);
    }, 420);
  };

  return (
    <AuthShell shakeKey={shakeKey}>
      {/* 1. Centered Integral Academy Horizontal Logo */}
      <div className="auth-stagger-1 flex justify-center">
        <a
          href="/"
          aria-label="Integral Academy"
          className="inline-flex items-center rounded-2xl transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary dark:bg-[#FAF6EE]/95 dark:px-4 dark:py-1.5 dark:shadow-sm"
        >
          <img
            src="/icons/wordmark-horizontal.png"
            alt="Integral Academy"
            width={216}
            height={72}
            className="h-11 w-auto object-contain sm:h-12"
          />
        </a>
      </div>

      {/* 2. Heading & Subtitle */}
      <div className="auth-stagger-2 mt-5 text-center">
        {mode === "mfa" && (
          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#0077FF]/12 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0055CC] dark:bg-[#38BDF8]/16 dark:text-[#7DD3FC]">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            {w("Two-factor security", "ද්වි-සාධක ආරක්ෂාව")}
          </span>
        )}
        <h1
          className={
            lang === "si"
              ? "font-sans text-[24px] font-bold leading-snug text-[#010528] sm:text-[27px] dark:text-[#FAF6EE]"
              : "font-display text-[28px] font-semibold leading-tight tracking-tight text-[#010528] sm:text-[31px] dark:text-[#FAF6EE]"
          }
        >
          {heading}
        </h1>
        <p className="mt-1.5 text-[14px] leading-relaxed text-[#0B1742]/72 sm:text-[15px] dark:text-[#BAE6FD]/80">
          {subtitle}
        </p>
      </div>

      {/* Missing reset token notice */}
      {missingResetToken && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#D97706]/30 bg-[#FEF3C7]/85 px-4 py-3 text-sm text-[#78350F] dark:border-[#F5A623]/30 dark:bg-[#451A03]/55 dark:text-[#FDE68A]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            {w(
              "Open the reset link from your email inbox, or request a new one from Account recovery.",
              "ඔබගේ ඊමේල් පෙට්ටියේ ඇති සබැඳිය විවෘත කරන්න, හෝ ගිණුම ප්‍රතිසාධනයෙන් නව සබැඳියක් ඉල්ලන්න.",
            )}
          </p>
        </div>
      )}

      {/* 3. Main Form */}
      {(!message || mode === "recover") && !missingResetToken && (
        <form
          className="auth-stagger-3 mt-6 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || succeeded) return;
            const formData = new FormData(e.currentTarget);
            setBusy(true);
            setError("");
            try {
              const action =
                mode === "recover" ? recovery : mode === "verify" && !token ? "resend" : mode;
              const res = await call<{ next?: string; login?: string }>(action, {
                ...Object.fromEntries(formData),
                token,
              });
              if (res.next) {
                if (mode === "login" && res.next === "/student" && typeof window !== "undefined") {
                  const rawNext = new URLSearchParams(window.location.search).get("next") || "";
                  // Allow only safe in-app relative paths under /student (never external URLs or protocol-relative paths)
                  if (
                    rawNext.startsWith("/student") &&
                    !rawNext.startsWith("//") &&
                    !/[\r\n\\]/.test(rawNext)
                  ) {
                    navigateWithConfirmation(rawNext);
                    return;
                  }
                }
                navigateWithConfirmation(res.next);
                return;
              }
              if (mode === "verify" && token) {
                setMessage(
                  (res.login?.startsWith("IA")
                    ? w("Your student ID is ", "ඔබේ ශිෂ්‍ය අංකය ")
                    : w("Your account ID is ", "ඔබේ ගිණුම් අංකය ")) +
                    res.login +
                    w(
                      ". Log in on the web or inside the Integral Academy mobile app with this ID and your password.",
                      " වේ. එම අංකය සහ මුරපදය යොදා වෙබ් අඩවියෙන් හෝ ජංගම යෙදුමෙන් පිවිසෙන්න.",
                    ),
                );
              } else if (mode === "reset") {
                setMessage(
                  w(
                    "Password updated. You can now log in on the web or inside the mobile app.",
                    "මුරපදය වෙනස් කළා. දැන් වෙබ් අඩවියෙන් හෝ ජංගම යෙදුමෙන් පිවිසෙන්න.",
                  ),
                );
              } else {
                setMessage(sent);
              }
            } catch (err) {
              setError(explain(err));
              setShakeKey((k) => k + 1);
            } finally {
              setBusy(false);
            }
          }}
        >
          {mode === "signup" && (
            <AuthInput
              label={w("Full name", "සම්පූර්ණ නම")}
              icon={<User className="size-4" />}
              name="name"
              maxLength={160}
              autoComplete="name"
              placeholder={w("e.g. Kasun Perera", "උදා: කසුන් පෙරේරා")}
            />
          )}

          {mode === "login" && (
            <AuthInput
              label={w("Account ID", "ගිණුම් අංකය")}
              icon={<User className="size-4" />}
              name="login"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder={w("e.g. IA20260001", "උදා: IA20260001")}
              hint={w(
                "Students use their academy-issued student ID. Staff & owners sign in here too.",
                "සිසුන් ඇකඩමියෙන් ලැබුණු ශිෂ්‍ය අංකය භාවිත කරන්න.",
              )}
            />
          )}

          {needsEmail && (
            <AuthInput
              label={w("Email address", "ඊමේල් ලිපිනය")}
              icon={<Mail className="size-4" />}
              type="email"
              inputMode="email"
              name="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="name@example.com"
            />
          )}

          {needsPassword && (
            <AuthInput
              label={mode === "reset" ? w("New password", "නව මුරපදය") : w("Password", "මුරපදය")}
              icon={<Lock className="size-4" />}
              isPassword
              name="password"
              minLength={mode === "login" ? 1 : 12}
              maxLength={128}
              autoComplete={
                mode === "signup" || mode === "reset" ? "new-password" : "current-password"
              }
              placeholder={
                mode === "login"
                  ? w("Enter your password", "ඔබේ මුරපදය ඇතුළත් කරන්න")
                  : w("At least 12 characters", "අවම වශයෙන් අක්ෂර 12 ක්")
              }
              hint={
                mode === "signup" || mode === "reset"
                  ? w("Use at least 12 characters.", "අවම වශයෙන් අක්ෂර 12 ක් යොදන්න.")
                  : undefined
              }
            />
          )}

          {mode === "login" && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[13px] font-semibold">
              <a
                href="/recover"
                className="auth-link text-[#0055CC] hover:text-[#003D99] dark:text-[#7DD3FC] dark:hover:text-[#BAE6FD]"
              >
                {w("Forgot password?", "මුරපදය අමතකද?")}
              </a>
              <a
                href="/recover?type=forgot-id"
                className="auth-link text-[#0B1742]/75 hover:text-[#0055CC] dark:text-[#BAE6FD]/78 dark:hover:text-[#F5A623]"
              >
                {w("Forgot account ID?", "ගිණුම් අංකය අමතකද?")}
              </a>
            </div>
          )}

          {mode === "recover" && (
            <div className="space-y-1.5">
              <label
                htmlFor="ia-recovery-mode"
                className="block text-[13px] font-semibold tracking-wide text-[#0B1742] dark:text-[#E2F1FF]"
              >
                {w("I need to", "මට අවශ්‍ය වන්නේ")}
              </label>
              <select
                id="ia-recovery-mode"
                value={recovery}
                onChange={(e) => setRecovery(e.target.value)}
                className="min-h-[48px] w-full rounded-2xl border border-[#010528]/12 bg-white/82 px-3.5 py-2.5 text-[16px] text-[#010528] outline-none transition focus:border-[#0077FF] focus:bg-white focus:ring-4 focus:ring-[#0077FF]/18 dark:border-[#7DD3FC]/18 dark:bg-[#030A2E]/78 dark:text-[#FAF6EE] dark:focus:border-[#38BDF8] dark:focus:ring-[#38BDF8]/22"
              >
                <option value="forgot-password">
                  {w("Reset my password", "මුරපදය වෙනස් කිරීම")}
                </option>
                <option value="forgot-id">
                  {w("Find my account ID", "ගිණුම් අංකය සොයා ගැනීම")}
                </option>
              </select>
            </div>
          )}

          {mode === "mfa" && (
            <AuthInput
              label={w("Authenticator code", "සත්‍යාපන කේතය")}
              icon={<KeyRound className="size-4" />}
              name="code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              autoComplete="one-time-code"
              placeholder="000000"
            />
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-[13.5px] font-medium leading-snug text-[#991B1B] dark:border-destructive/40 dark:bg-destructive/20 dark:text-[#FCA5A5]"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy || succeeded}
            className={`auth-btn-sheen mt-1 inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3 text-[15.5px] font-bold tracking-wide shadow-[0_12px_28px_-10px_rgba(0,95,210,0.52)] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0077FF] active:scale-[0.99] disabled:cursor-not-allowed ${
              succeeded
                ? "bg-[#10B981] text-white shadow-[0_12px_28px_-8px_rgba(16,185,129,0.55)]"
                : "bg-gradient-to-r from-[#010528] via-[#07226B] to-[#0066E6] text-white hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-10px_rgba(0,119,255,0.58)] dark:from-[#0066E6] dark:via-[#0284C7] dark:to-[#0EA5E9] dark:text-[#010528] dark:shadow-[0_14px_34px_-10px_rgba(56,189,248,0.45)]"
            }`}
          >
            {succeeded ? (
              <>
                <svg
                  viewBox="0 0 24 24"
                  className="size-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 13l4 4L19 7" className="animate-tick-draw" />
                </svg>
                <span>{w("Verified", "තහවුරු විය")}</span>
              </>
            ) : busy ? (
              <>
                <span
                  aria-hidden="true"
                  className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                />
                <span>{buttonLabel}</span>
              </>
            ) : (
              buttonLabel
            )}
          </button>
        </form>
      )}

      {/* Status notice (verification / recovery / password reset success) */}
      {message && (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#10B981]/35 bg-[#ECFDF5]/90 px-4 py-3.5 text-sm leading-relaxed text-[#065F46] dark:border-[#10B981]/35 dark:bg-[#064E3B]/45 dark:text-[#A7F3D0]"
        >
          <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{message}</p>
        </div>
      )}

      {/* 4. Footer Navigation Links */}
      <nav className="auth-stagger-4 mt-6 border-t border-[#010528]/10 pt-4 text-center text-[13.5px] dark:border-[#7DD3FC]/14">
        {mode === "login" ? (
          <div className="space-y-2.5">
            <p className="text-[#0B1742]/75 dark:text-[#BAE6FD]/78">
              {w("New to Integral Academy?", "Integral Academy වෙත අලුත්ද?")}{" "}
              <a
                href="/signup"
                className="auth-link font-bold text-[#0055CC] hover:text-[#003D99] dark:text-[#F5A623] dark:hover:text-[#FCD34D]"
              >
                {w("Create account", "ගිණුමක් සාදන්න")}
              </a>
            </p>
            <p>
              <a
                href="/verify"
                className="auth-link text-xs font-medium text-[#0B1742]/60 hover:text-[#0055CC] dark:text-[#BAE6FD]/62 dark:hover:text-[#7DD3FC]"
              >
                {w("Need to resume email verification?", "ඊමේල් තහවුරු කිරීම නැවත අරඹන්නද?")}
              </a>
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-semibold">
            <a
              href="/login"
              className="auth-link text-[#0055CC] hover:text-[#003D99] dark:text-[#7DD3FC] dark:hover:text-[#BAE6FD]"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>{w("Back to Log in", "පිවිසීමට ආපසු යන්න")}</span>
            </a>
            {(mode === "signup" || mode === "verify") && (
              <a
                href="/verify"
                className="auth-link text-[#0B1742]/70 hover:text-[#0055CC] dark:text-[#BAE6FD]/75 dark:hover:text-[#F5A623]"
              >
                {w("Resume verification", "තහවුරු කිරීම නැවත අරඹන්න")}
              </a>
            )}
          </div>
        )}
      </nav>
    </AuthShell>
  );
}
