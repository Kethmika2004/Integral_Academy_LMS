import { useState, useEffect } from "react";
import { Fingerprint, ArrowLeft } from "lucide-react";
import { DemoLayout } from "./DemoLayout";
import { Field, Submit, useWords } from "./Forms";
import { call } from "@/lib/client";
export type Mode = "login" | "signup" | "verify" | "recover" | "reset" | "mfa";
const titles: Record<Mode, [string, string]> = {
  login: ["Log in", "පිවිසෙන්න"],
  signup: ["Create account", "ගිණුමක් සාදන්න"],
  verify: ["Verify email", "ඊමේල් තහවුරු කරන්න"],
  recover: ["Account recovery", "ගිණුම ප්‍රතිසාධනය"],
  reset: ["Reset password", "මුරපදය වෙනස් කරන්න"],
  mfa: ["Verify your identity", "ඔබගේ අනන්‍යතාව තහවුරු කරන්න"],
};
export function AccountScreen({ mode }: { mode: Mode }) {
  const w = useWords();
  const [message, setMessage] = useState(""),
    [token, setToken] = useState(() =>
      typeof window === "undefined" ? "" : window.location.hash.slice(1),
    );
  useEffect(() => {
    const update = () => {
      setToken(window.location.hash.slice(1));
      setMessage("");
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const [recovery, setRecovery] = useState("forgot-password");
  const hasToken = mode === "verify" && !!token;
  const missingResetToken = mode === "reset" && !token;
  const needsEmail = mode === "signup" || mode === "recover" || (mode === "verify" && !token);
  const password =
    mode === "login" || mode === "signup" || (mode === "reset" && !!token) || hasToken;
  const title = w(...titles[mode]);
  const sent = w(
    "If the address is eligible, instructions have been sent. Check your email inbox (or the local test inbox in local mode).",
    "ලිපිනය සුදුසු නම් උපදෙස් යවා ඇත. ඔබේ ඊමේල් පෙට්ටිය (හෝ දේශීය පරීක්ෂණ තැපැල් පෙට්ටිය) පරීක්ෂා කරන්න.",
  );
  return (
    <DemoLayout>
      <section className="card animate-rise mx-auto max-w-md shadow-glow">
        <Fingerprint className="mb-5 size-9 text-primary" />
        <p className="eyebrow">{w("Academy account", "ඇකඩමි ගිණුම")}</p>
        <h1>{title}</h1>
        {mode === "login" && (
          <p>
            {w(
              "Students use their academy issued student ID.",
              "සිසුන් ඇකඩමියෙන් ලැබුණු ශිෂ්‍ය අංකය භාවිත කරන්න.",
            )}
          </p>
        )}
        {mode === "verify" && (
          <p>
            {hasToken
              ? w(
                  "Confirm your signup password to receive your student ID.",
                  "ශිෂ්‍ය අංකය ලබාගැනීමට ලියාපදිංචි මුරපදය තහවුරු කරන්න.",
                )
              : w(
                  "Enter your signup email to receive a fresh verification link.",
                  "නව තහවුරු කිරීමේ සබැඳියක් සඳහා ඔබගේ ඊමේල් ලිපිනය ඇතුළත් කරන්න.",
                )}
          </p>
        )}
        {mode === "mfa" && (
          <p>
            {w(
              "Enter the current code from your authenticator app.",
              "ඔබේ සත්‍යාපන යෙදුමේ වත්මන් කේතය ඇතුළත් කරන්න.",
            )}
          </p>
        )}
        {missingResetToken && (
          <p role="alert" className="notice">
            {w(
              "Open the reset link from your local test inbox, or request a new one from Account recovery.",
              "ඔබගේ දේශීය පරීක්ෂණ තැපැල් පෙට්ටියේ ඇති සබැඳිය විවෘත කරන්න, හෝ ගිණුම ප්‍රතිසාධනයෙන් නව සබැඳියක් ඉල්ලන්න.",
            )}
          </p>
        )}
        {(!message || mode === "recover") && !missingResetToken && (
          <Submit
            label={
              mode === "verify" && !token
                ? w("Resend verification link", "සබැඳිය නැවත එවන්න")
                : title
            }
            run={async (d) => {
              const action =
                mode === "recover" ? recovery : mode === "verify" && !token ? "resend" : mode;
              const res = await call<{ next?: string; login?: string }>(action, {
                ...Object.fromEntries(d),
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
                    location.assign(rawNext);
                    return;
                  }
                }
                location.assign(res.next);
                return;
              }
              if (mode === "verify" && token)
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
              else if (mode === "reset")
                setMessage(
                  w(
                    "Password updated. You can now log in on the web or inside the mobile app.",
                    "මුරපදය වෙනස් කළා. දැන් වෙබ් අඩවියෙන් හෝ ජංගම යෙදුමෙන් පිවිසෙන්න.",
                  ),
                );
              else setMessage(sent);
            }}
          >
            {mode === "signup" && (
              <Field
                label={w("Display name", "පෙන්වන නම")}
                name="name"
                maxLength={160}
                autoComplete="name"
              />
            )}
            {mode === "login" && (
              <Field
                label={w("Account ID", "ගිණුම් අංකය")}
                name="login"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            )}
            {needsEmail && (
              <Field
                label={w("Email", "ඊමේල් ලිපිනය")}
                type="email"
                inputMode="email"
                name="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            )}
            {password && (
              <Field
                label={mode === "reset" ? w("New password", "නව මුරපදය") : w("Password", "මුරපදය")}
                type="password"
                name="password"
                minLength={mode === "login" ? 1 : 12}
                maxLength={128}
                autoComplete={
                  mode === "signup" || mode === "reset" ? "new-password" : "current-password"
                }
              />
            )}
            {(mode === "signup" || mode === "reset") && (
              <small>{w("Use at least 12 characters.", "අවම වශයෙන් අක්ෂර 12 ක් යොදන්න.")}</small>
            )}
            {mode === "recover" && (
              <label>
                {w("I need to", "මට අවශ්‍ය වන්නේ")}
                <select value={recovery} onChange={(e) => setRecovery(e.target.value)}>
                  <option value="forgot-password">
                    {w("Reset my password", "මුරපදය වෙනස් කිරීම")}
                  </option>
                  <option value="forgot-id">
                    {w("Find my account ID", "ගිණුම් අංකය සොයා ගැනීම")}
                  </option>
                </select>
              </label>
            )}
            {mode === "mfa" && (
              <Field
                label={w("Authenticator code", "සත්‍යාපන කේතය")}
                name="code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
              />
            )}
          </Submit>
        )}
        {message && (
          <p role="status" className="notice">
            {message}
          </p>
        )}
        <nav className="mt-6 flex flex-wrap gap-x-4 gap-y-3 border-t border-border pt-4 text-sm font-semibold text-primary">
          {mode === "login" ? (
            <>
              <a href="/signup">{w(...titles.signup)}</a>
              <a href="/recover">{w("Forgot password?", "මුරපදය අමතකද?")}</a>
            </>
          ) : (
            <a href="/login">
              <ArrowLeft className="inline size-4" /> {w(...titles.login)}
            </a>
          )}
          {["signup", "login", "verify"].includes(mode) && (
            <a href="/verify">{w("Resume verification", "තහවුරු කිරීම නැවත අරඹන්න")}</a>
          )}
        </nav>
      </section>
    </DemoLayout>
  );
}
