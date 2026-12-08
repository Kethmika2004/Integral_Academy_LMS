import React, { useState } from "react";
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
}) {
  const w = makeWords(lang);
  const [accountId, setAccountId] = useState("");
  const [password, setPassword] = useState("");
  const [mfaPendingToken, setMfaPendingToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [serverDraft, setServerDraft] = useState(apiUrl);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin() {
    setError("");
    if (!isPrivateDevUrl(serverDraft)) {
      setError(
        w(
          "Use a private local network address (127.0.0.1, 10.0.2.2, or your Wi-Fi 192.168.x.x).",
          "දේශීය Wi-Fi හෝ localhost ලිපිනයක් පමණක් භාවිත කරන්න.",
        ),
      );
      return;
    }
    onChangeApiUrl(serverDraft);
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
          <Text style={[styles.heading, { color: palette.text }]}>
            {mfaPendingToken
              ? w("Verify your identity", "ඔබේ අනන්‍යතාව තහවුරු කරන්න")
              : w("Log in", "පිවිසෙන්න")}
          </Text>
          <Text style={[styles.sub, { color: palette.muted }]}>
            {mfaPendingToken
              ? w(
                  "Enter the 6 digit code from your authenticator app.",
                  "ඔබේ Authenticator යෙදුමේ ඉලක්කම් 6 කේතය ඇතුළත් කරන්න.",
                )
              : w(
                  "Use your Integral Academy student or staff ID. Sessions are stored in device secure storage.",
                  "ඔබේ Integral Academy සිසු හෝ කාර්ය මණ්ඩල අංකය භාවිත කරන්න.",
                )}
          </Text>

          {!mfaPendingToken ? (
            <>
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
            </>
          ) : (
            <>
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
          )}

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
    marginTop: 18,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: "800",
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
