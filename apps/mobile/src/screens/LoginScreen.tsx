import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiCall, isPrivateDevUrl } from "../api";
import { explainError, makeWords, type Lang } from "../i18n";
import type { Palette, ThemeMode } from "../theme";
import type { Account, Brand } from "../types";

export type AuthMode = "login" | "signup" | "verify" | "forgot-id" | "reset";

function extractToken(raw: string): string {
  const t = raw.trim();
  if (!t) return "";
  const hashIdx = t.indexOf("#");
  if (hashIdx >= 0 && hashIdx < t.length - 1) return t.slice(hashIdx + 1).trim();
  const qMatch = t.match(/[?&]token=([^&\s]+)/i);
  if (qMatch) return decodeURIComponent(qMatch[1]);
  return t;
}

export function LoginScreen({
  brand,
  apiUrl,
  onChangeApiUrl,
  lang,
  onToggleLang,
  themeMode,
  onToggleTheme,
  palette,
  onAuthenticated,
  authIntent,
  onClearAuthIntent,
}: {
  brand: Brand;
  apiUrl: string;
  onChangeApiUrl: (url: string) => void;
  lang: Lang;
  onToggleLang: () => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  palette: Palette;
  onAuthenticated: (token: string, account: Account) => Promise<void>;
  authIntent?: { mode: "verify" | "reset"; token: string } | null;
  onClearAuthIntent?: () => void;
}) {
  const w = makeWords(lang);
  const [mode, setMode] = useState<AuthMode>("login");
  const [accountId, setAccountId] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [issuedStudentId, setIssuedStudentId] = useState("");
  const [mfaPendingToken, setMfaPendingToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [serverDraft, setServerDraft] = useState(apiUrl);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setServerDraft(apiUrl);
  }, [apiUrl]);

  useEffect(() => {
    if (authIntent) {
      setMode(authIntent.mode);
      setTokenInput(authIntent.token);
      setError("");
      setNotice("");
      onClearAuthIntent?.();
    }
  }, [authIntent, onClearAuthIntent]);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError("");
    setNotice("");
    setMfaPendingToken(null);
    setMfaCode("");
    setPassword("");
    if (next !== "verify") setIssuedStudentId("");
  }

  function validateServer(): boolean {
    if (!isPrivateDevUrl(serverDraft)) {
      setError(
        w(
          "Use a private local network address (127.0.0.1, 10.0.2.2, or your Wi-Fi 192.168.x.x).",
          "දේශීය Wi-Fi හෝ localhost ලිපිනයක් පමණක් භාවිත කරන්න.",
        ),
      );
      return false;
    }
    onChangeApiUrl(serverDraft);
    return true;
  }

  async function handleLogin() {
    setError("");
    setNotice("");
    if (!validateServer()) return;
    setBusy(true);
    try {
      const res = await apiCall<{ next: string; token?: string; account?: Account }>(
        serverDraft,
        "login",
        null,
        { login: accountId.trim(), password },
      );
      if (res.next === "/mfa" && res.token) {
        setMfaPendingToken(res.token);
        setPassword("");
      } else if (res.token && res.account) {
        setPassword("");
        await onAuthenticated(res.token, res.account);
      } else {
        throw new Error("unavailable");
      }
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
    }
  }

  async function handleMfa() {
    if (!mfaPendingToken) return;
    setError("");
    setBusy(true);
    try {
      const res = await apiCall<{ token?: string; account?: Account }>(
        serverDraft,
        "mfa",
        mfaPendingToken,
        { code: mfaCode.trim() },
      );
      if (res.token && res.account) {
        setMfaCode("");
        setMfaPendingToken(null);
        await onAuthenticated(res.token, res.account);
      } else {
        throw new Error("mfa");
      }
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignup() {
    setError("");
    setNotice("");
    if (!validateServer()) return;
    setBusy(true);
    try {
      await apiCall(serverDraft, "signup", null, {
        name: fullName.trim(),
        email: email.trim(),
        password,
      });
      setPassword("");
      setNotice(
        w(
          "Account created. Check your verification link/token in your inbox, then tap Verify email below to receive your Student ID.",
          "ගිණුම සෑදුවා. ඔබේ තැපැල් පෙට්ටියේ ඇති තහවුරු කිරීමේ සබැඳිය හෝ කේතය යොදා පහතින් ඊමේල් තහවුරු කරන්න.",
        ),
      );
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify() {
    setError("");
    setNotice("");
    if (!validateServer()) return;
    const cleanToken = extractToken(tokenInput);
    if (!cleanToken) {
      setError(
        w(
          "Paste the verification link or token from your inbox.",
          "ඔබේ තැපැල් පෙට්ටියේ ඇති තහවුරු කිරීමේ සබැඳිය හෝ කේතය ඇතුළත් කරන්න.",
        ),
      );
      return;
    }
    setBusy(true);
    try {
      const res = await apiCall<{ login?: string }>(serverDraft, "verify", null, {
        token: cleanToken,
        password,
      });
      if (!res.login) throw new Error("unavailable");
      setIssuedStudentId(res.login);
      setAccountId(res.login);
      setTokenInput("");
      setPassword("");
      setNotice(
        w(
          `Email verified! Your Student ID is ${res.login}. Use this Student ID and your password to log in.`,
          `ඊමේල් තහවුරු විය! ඔබේ ශිෂ්‍ය අංකය ${res.login} වේ. මෙම අංකය සහ මුරපදය යොදා පිවිසෙන්න.`,
        ),
      );
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    setError("");
    setNotice("");
    if (!validateServer()) return;
    setBusy(true);
    try {
      await apiCall(serverDraft, "resend", null, { email: email.trim() });
      setNotice(
        w(
          "If that email is awaiting verification, a fresh verification link was sent to your inbox.",
          "එම ඊමේල් ලිපිනය තහවුරු කිරීමට නියමිත නම් නව සබැඳියක් යවා ඇත.",
        ),
      );
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotId() {
    setError("");
    setNotice("");
    if (!validateServer()) return;
    setBusy(true);
    try {
      await apiCall(serverDraft, "forgot-id", null, { email: email.trim() });
      setNotice(
        w(
          "If that verified account exists, your Account ID has been sent to your inbox.",
          "තහවුරු කළ ගිණුමක් පවතී නම් ඔබේ ගිණුම් අංකය තැපැල් පෙට්ටියට යවා ඇත.",
        ),
      );
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestReset() {
    setError("");
    setNotice("");
    if (!validateServer()) return;
    setBusy(true);
    try {
      await apiCall(serverDraft, "forgot-password", null, { email: email.trim() });
      setNotice(
        w(
          "If that verified account exists, a password reset link was sent to your inbox. Paste it below to set a new password.",
          "තහවුරු කළ ගිණුමක් පවතී නම් මුරපද වෙනස් කිරීමේ සබැඳිය යවා ඇත. එය පහතින් ඇතුළත් කරන්න.",
        ),
      );
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
    }
  }

  async function handleCompleteReset() {
    setError("");
    setNotice("");
    if (!validateServer()) return;
    const cleanToken = extractToken(tokenInput);
    if (!cleanToken) {
      setError(
        w(
          "Paste the reset link or token from your inbox.",
          "තැපැල් පෙට්ටියේ ඇති මුරපද වෙනස් කිරීමේ සබැඳිය හෝ කේතය ඇතුළත් කරන්න.",
        ),
      );
      return;
    }
    setBusy(true);
    try {
      await apiCall(serverDraft, "reset", null, {
        token: cleanToken,
        password,
      });
      setTokenInput("");
      setPassword("");
      setNotice(
        w(
          "Password updated. You can now log in with your Student ID and new password.",
          "මුරපදය යාවත්කාලීන විය. දැන් ඔබේ ශිෂ්‍ය අංකය සහ නව මුරපදය යොදා පිවිසෙන්න.",
        ),
      );
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setBusy(false);
    }
  }

  const heading = mfaPendingToken
    ? w("Verify your identity", "ඔබේ අනන්‍යතාව තහවුරු කරන්න")
    : mode === "signup"
      ? w("Create account", "ගිණුමක් සාදන්න")
      : mode === "verify"
        ? w("Verify email", "ඊමේල් තහවුරු කරන්න")
        : mode === "forgot-id"
          ? w("Forgot account ID", "ගිණුම් අංකය අමතකද?")
          : mode === "reset"
            ? w("Reset password", "මුරපදය වෙනස් කරන්න")
            : w("Log in", "පිවිසෙන්න");

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: palette.bg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={[styles.logoBadge, { backgroundColor: palette.primary }]}>
              <Text style={[styles.logoSymbol, { color: palette.primaryText }]}>∫</Text>
            </View>
            <View>
              <Text style={[styles.brandName, { color: palette.text }]}>{brand.name}</Text>
              <Text style={[styles.brandTag, { color: palette.muted }]}>{brand.tagline}</Text>
            </View>
          </View>
          <View style={styles.toggles}>
            <Pressable
              onPress={onToggleLang}
              style={[styles.pillBtn, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
            >
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>
                {lang === "en" ? "සිංහල" : "EN"}
              </Text>
            </Pressable>
            <Pressable
              onPress={onToggleTheme}
              style={[styles.pillBtn, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
            >
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>
                {themeMode === "dark" ? w("Light", "ආලෝක") : w("Dark", "අඳුරු")}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.eyebrow, { color: palette.primary }]}>
            {w("COMBINED MATHEMATICS COMPANION", "සංයුක්ත ගණිත ජංගම යෙදුම")}
          </Text>
          <Text style={[styles.heading, { color: palette.text }]}>{heading}</Text>

          {mfaPendingToken ? (
            <>
              <Text style={[styles.sub, { color: palette.muted }]}>
                {w(
                  "Enter the 6 digit code from your authenticator app.",
                  "ඔබේ Authenticator යෙදුමේ ඉලක්කම් 6 කේතය ඇතුළත් කරන්න.",
                )}
              </Text>
              <Text style={[styles.label, { color: palette.text }]}>
                {w("Authenticator code", "සත්‍යාපන කේතය")}
              </Text>
              <TextInput
                value={mfaCode}
                onChangeText={setMfaCode}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="123456"
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                ]}
              />
              <Pressable
                disabled={busy || mfaCode.trim().length < 6}
                onPress={handleMfa}
                style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
              >
                {busy ? (
                  <ActivityIndicator color={palette.primaryText} />
                ) : (
                  <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                    {w("Verify your identity", "තහවුරු කරන්න")}
                  </Text>
                )}
              </Pressable>
            </>
          ) : mode === "login" ? (
            <>
              <Text style={[styles.sub, { color: palette.muted }]}>
                {w(
                  "Use your Integral Academy student or staff ID. Sessions are stored in device secure storage.",
                  "ඔබේ Integral Academy සිසු හෝ කාර්ය මණ්ඩල අංකය භාවිත කරන්න.",
                )}
              </Text>
              <Text style={[styles.label, { color: palette.text }]}>
                {w("Account ID", "ගිණුම් අංකය")}
              </Text>
              <TextInput
                value={accountId}
                onChangeText={setAccountId}
                autoCapitalize="characters"
                autoCorrect={false}
                placeholder="IA000001"
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                ]}
              />

              <Text style={[styles.label, { color: palette.text }]}>
                {w("Password", "මුරපදය")}
              </Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCorrect={false}
                placeholder="••••••••••••"
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                ]}
              />

              <Pressable
                disabled={busy || !accountId.trim() || !password}
                onPress={handleLogin}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: palette.primary, opacity: busy || !accountId.trim() || !password ? 0.6 : 1 },
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={palette.primaryText} />
                ) : (
                  <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                    {w("Log in", "පිවිසෙන්න")}
                  </Text>
                )}
              </Pressable>

              {/* Prominent onboarding & recovery actions directly on the common login screen */}
              <View style={[styles.authNav, { borderTopColor: palette.border }]}>
                <Pressable
                  onPress={() => switchMode("signup")}
                  style={[styles.navChip, { backgroundColor: palette.pillBg, borderColor: palette.primary }]}
                >
                  <Text style={{ color: palette.primary, fontSize: 12.5, fontWeight: "800" }}>
                    {w("Create account", "ගිණුමක් සාදන්න")}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => switchMode("verify")}
                  style={[styles.navChip, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}
                >
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
                    {w("Verify email", "ඊමේල් තහවුරු")}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => switchMode("forgot-id")}
                  style={[styles.navChip, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}
                >
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
                    {w("Forgot account ID", "ගිණුම් අංකය අමතකද?")}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => switchMode("reset")}
                  style={[styles.navChip, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}
                >
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
                    {w("Reset password", "මුරපදය වෙනස්")}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : mode === "signup" ? (
            <>
              <Text style={[styles.sub, { color: palette.muted }]}>
                {w(
                  "Create a student account, then verify your email to receive your official Integral Academy Student ID.",
                  "ශිෂ්‍ය ගිණුමක් සාදා, ඔබේ ශිෂ්‍ය අංකය ලබාගැනීමට ඊමේල් තහවුරු කරන්න.",
                )}
              </Text>
              <Text style={[styles.label, { color: palette.text }]}>
                {w("Display name", "පෙන්වන නම")}
              </Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Kavisha Perera"
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                ]}
              />
              <Text style={[styles.label, { color: palette.text }]}>
                {w("Email", "ඊමේල් ලිපිනය")}
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="student@example.test"
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                ]}
              />
              <Text style={[styles.label, { color: palette.text }]}>
                {w("Password (at least 12 characters)", "මුරපදය (අවම අක්ෂර 12)")}
              </Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCorrect={false}
                placeholder="••••••••••••"
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                ]}
              />
              <Pressable
                disabled={busy || !fullName.trim() || !email.trim() || password.length < 12}
                onPress={handleSignup}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: palette.primary,
                    opacity: busy || !fullName.trim() || !email.trim() || password.length < 12 ? 0.6 : 1,
                  },
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={palette.primaryText} />
                ) : (
                  <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                    {w("Create account", "ගිණුම සාදන්න")}
                  </Text>
                )}
              </Pressable>

              <View style={[styles.authNav, { borderTopColor: palette.border }]}>
                <Pressable
                  onPress={() => switchMode("verify")}
                  style={[styles.navChip, { backgroundColor: palette.pillBg, borderColor: palette.primary }]}
                >
                  <Text style={{ color: palette.primary, fontSize: 12.5, fontWeight: "800" }}>
                    {w("Have a verification link? Verify email →", "ඊමේල් තහවුරු කරන්න →")}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => switchMode("login")}
                  style={[styles.navChip, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}
                >
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
                    {w("← Back to Log in", "← පිවිසීමට ආපසු")}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : mode === "verify" ? (
            <>
              <Text style={[styles.sub, { color: palette.muted }]}>
                {w(
                  "Paste your verification link or token and confirm your signup password to receive your Student ID.",
                  "ඔබේ ශිෂ්‍ය අංකය ලබාගැනීමට තහවුරු කිරීමේ සබැඳිය හෝ කේතය සහ මුරපදය ඇතුළත් කරන්න.",
                )}
              </Text>
              <Text style={[styles.label, { color: palette.text }]}>
                {w("Verification link or token", "තහවුරු කිරීමේ සබැඳිය හෝ කේතය")}
              </Text>
              <TextInput
                value={tokenInput}
                onChangeText={setTokenInput}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="http://.../verify#token or paste token"
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                ]}
              />
              <Text style={[styles.label, { color: palette.text }]}>
                {w("Signup password", "ලියාපදිංචි මුරපදය")}
              </Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCorrect={false}
                placeholder="••••••••••••"
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                ]}
              />
              <Pressable
                disabled={busy || !tokenInput.trim() || password.length < 12}
                onPress={handleVerify}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: palette.primary,
                    opacity: busy || !tokenInput.trim() || password.length < 12 ? 0.6 : 1,
                  },
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={palette.primaryText} />
                ) : (
                  <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                    {w("Verify email & get Student ID", "ඊමේල් තහවුරු කර ශිෂ්‍ය අංකය ලබාගන්න")}
                  </Text>
                )}
              </Pressable>

              {issuedStudentId ? (
                <Pressable
                  onPress={() => {
                    setAccountId(issuedStudentId);
                    switchMode("login");
                  }}
                  style={[styles.secondaryBtn, { borderColor: palette.success, backgroundColor: palette.bgSoft }]}
                >
                  <Text style={{ color: palette.success, fontWeight: "800", fontSize: 13.5 }}>
                    {w(`Sign in with ${issuedStudentId} →`, `${issuedStudentId} සමඟ පිවිසෙන්න →`)}
                  </Text>
                </Pressable>
              ) : null}

              <View style={[styles.sectionDivider, { borderTopColor: palette.border }]}>
                <Text style={[styles.label, { color: palette.text, marginTop: 0 }]}>
                  {w("Need a fresh verification link?", "නව තහවුරු කිරීමේ සබැඳියක් අවශ්‍යද?")}
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="student@example.test"
                  placeholderTextColor={palette.muted}
                  style={[
                    styles.input,
                    { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                  ]}
                />
                <Pressable
                  disabled={busy || !email.trim()}
                  onPress={handleResend}
                  style={[
                    styles.secondaryBtn,
                    { borderColor: palette.border, opacity: busy || !email.trim() ? 0.6 : 1 },
                  ]}
                >
                  <Text style={{ color: palette.text, fontWeight: "700", fontSize: 13 }}>
                    {w("Resend verification link", "සබැඳිය නැවත එවන්න")}
                  </Text>
                </Pressable>
              </View>

              <View style={[styles.authNav, { borderTopColor: palette.border }]}>
                <Pressable
                  onPress={() => switchMode("login")}
                  style={[styles.navChip, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}
                >
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
                    {w("← Back to Log in", "← පිවිසීමට ආපසු")}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : mode === "forgot-id" ? (
            <>
              <Text style={[styles.sub, { color: palette.muted }]}>
                {w(
                  "Enter your verified email address to receive your Student or Staff Account ID.",
                  "ඔබේ ගිණුම් අංකය ලබාගැනීමට තහවුරු කළ ඊමේල් ලිපිනය ඇතුළත් කරන්න.",
                )}
              </Text>
              <Text style={[styles.label, { color: palette.text }]}>
                {w("Email", "ඊමේල් ලිපිනය")}
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="student@example.test"
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                ]}
              />
              <Pressable
                disabled={busy || !email.trim()}
                onPress={handleForgotId}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: palette.primary, opacity: busy || !email.trim() ? 0.6 : 1 },
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={palette.primaryText} />
                ) : (
                  <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                    {w("Send my Account ID", "මගේ ගිණුම් අංකය එවන්න")}
                  </Text>
                )}
              </Pressable>
              <View style={[styles.authNav, { borderTopColor: palette.border }]}>
                <Pressable
                  onPress={() => switchMode("login")}
                  style={[styles.navChip, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}
                >
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
                    {w("← Back to Log in", "← පිවිසීමට ආපසු")}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Text style={[styles.sub, { color: palette.muted }]}>
                {w(
                  "Step 1: request a reset link with your verified email. Step 2: paste the link/token and choose a new password (12+ chars).",
                  "පියවර 1: ඊමේල් මගින් සබැඳියක් ඉල්ලන්න. පියවර 2: සබැඳිය/කේතය සහ නව මුරපදය (අක්ෂර 12+) ඇතුළත් කරන්න.",
                )}
              </Text>
              <Text style={[styles.label, { color: palette.text }]}>
                {w("Step 1 · Verified email", "පියවර 1 · තහවුරු කළ ඊමේල්")}
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="student@example.test"
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                ]}
              />
              <Pressable
                disabled={busy || !email.trim()}
                onPress={handleRequestReset}
                style={[
                  styles.secondaryBtn,
                  { borderColor: palette.primary, opacity: busy || !email.trim() ? 0.6 : 1 },
                ]}
              >
                <Text style={{ color: palette.primary, fontWeight: "800", fontSize: 13 }}>
                  {w("Send reset link", "වෙනස් කිරීමේ සබැඳිය එවන්න")}
                </Text>
              </Pressable>

              <View style={[styles.sectionDivider, { borderTopColor: palette.border }]}>
                <Text style={[styles.label, { color: palette.text, marginTop: 0 }]}>
                  {w("Step 2 · Reset link or token", "පියවර 2 · සබැඳිය හෝ කේතය")}
                </Text>
                <TextInput
                  value={tokenInput}
                  onChangeText={setTokenInput}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="http://.../reset#token or paste token"
                  placeholderTextColor={palette.muted}
                  style={[
                    styles.input,
                    { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                  ]}
                />
                <Text style={[styles.label, { color: palette.text }]}>
                  {w("New password (at least 12 characters)", "නව මුරපදය (අවම අක්ෂර 12)")}
                </Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCorrect={false}
                  placeholder="••••••••••••"
                  placeholderTextColor={palette.muted}
                  style={[
                    styles.input,
                    { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                  ]}
                />
                <Pressable
                  disabled={busy || !tokenInput.trim() || password.length < 12}
                  onPress={handleCompleteReset}
                  style={[
                    styles.primaryBtn,
                    {
                      backgroundColor: palette.primary,
                      opacity: busy || !tokenInput.trim() || password.length < 12 ? 0.6 : 1,
                    },
                  ]}
                >
                  {busy ? (
                    <ActivityIndicator color={palette.primaryText} />
                  ) : (
                    <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                      {w("Update password", "මුරපදය යාවත්කාලීන කරන්න")}
                    </Text>
                  )}
                </Pressable>
              </View>

              <View style={[styles.authNav, { borderTopColor: palette.border }]}>
                <Pressable
                  onPress={() => switchMode("login")}
                  style={[styles.navChip, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}
                >
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
                    {w("← Back to Log in", "← පිවිසීමට ආපසු")}
                  </Text>
                </Pressable>
              </View>
            </>
          )}

          {notice ? (
            <View style={[styles.alert, { borderColor: palette.success, backgroundColor: palette.bgSoft }]}>
              <Text style={{ color: palette.success, fontSize: 13, fontWeight: "700" }}>{notice}</Text>
            </View>
          ) : null}

          {error ? (
            <View style={[styles.alert, { borderColor: palette.danger, backgroundColor: palette.bgSoft }]}>
              <Text style={{ color: palette.danger, fontSize: 13 }}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={() => setShowServerConfig((v) => !v)}
            style={{ marginTop: 14, alignSelf: "flex-start" }}
          >
            <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "700" }}>
              {showServerConfig
                ? w("Hide local server settings", "සේවාදායක සැකසුම් සඟවන්න")
                : w("Local development server address", "දේශීය සේවාදායක ලිපිනය")}
              : {serverDraft}
            </Text>
          </Pressable>

          {showServerConfig && (
            <View style={[styles.serverBox, { borderColor: palette.border, backgroundColor: palette.bgSoft }]}>
              <Text style={[styles.label, { color: palette.text, marginTop: 0 }]}>
                {w("Private LAN API URL (phone & PC on same Wi-Fi)", "දේශීය Wi-Fi API ලිපිනය")}
              </Text>
              <TextInput
                value={serverDraft}
                onChangeText={setServerDraft}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="http://192.168.1.42:5180"
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                ]}
              />
              <View style={styles.presetRow}>
                {[
                  ["Android Emu", "http://10.0.2.2:5180"],
                  ["Localhost", "http://127.0.0.1:5180"],
                ].map(([label, preset]) => (
                  <Pressable
                    key={label}
                    onPress={() => {
                      setServerDraft(preset);
                      onChangeApiUrl(preset);
                    }}
                    style={[styles.pillBtn, { backgroundColor: palette.card, borderColor: palette.border }]}
                  >
                    <Text style={{ color: palette.text, fontSize: 11, fontWeight: "600" }}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>

        <Text style={[styles.footerNote, { color: palette.muted }]}>
          {w(
            "Local development build: native in-app purchases and paid AI calls ($0.00 cap) remain disabled pending owner approval.",
            "දේශීය සංස්කරණය: යෙදුම තුළ ගෙවීම් සහ ගෙවන AI සේවා ($0.00 සීමාව) අක්‍රිය කර ඇත.",
          )}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    gap: 18,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  logoSymbol: {
    fontSize: 22,
    fontWeight: "800",
  },
  brandName: {
    fontSize: 17,
    fontWeight: "800",
  },
  brandTag: {
    fontSize: 11,
  },
  toggles: {
    flexDirection: "row",
    gap: 8,
  },
  pillBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  card: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 20,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  heading: {
    fontSize: 24,
    fontWeight: "800",
  },
  sub: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  primaryBtn: {
    marginTop: 16,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: "800",
  },
  secondaryBtn: {
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  authNav: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  navChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  sectionDivider: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  alert: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  serverBox: {
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  presetRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  footerNote: {
    fontSize: 11.5,
    textAlign: "center",
    lineHeight: 17,
  },
});
