import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiCall } from "../api";
import { MarksTrendChart } from "../components/MathSvg";
import { explainError, makeWords, type Lang } from "../i18n";
import type { Palette, ThemeMode } from "../theme";
import type { Account, ProfileData } from "../types";

export function ProfileScreen({
  apiUrl,
  token,
  account,
  lang,
  onToggleLang,
  themeMode,
  onToggleTheme,
  palette,
  onLogout,
}: {
  apiUrl: string;
  token: string;
  account: Account;
  lang: Lang;
  onToggleLang: () => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  palette: Palette;
  onLogout: () => Promise<void>;
}) {
  const w = makeWords(lang);
  const [data, setData] = useState<ProfileData | null>(null);
  const [optIn, setOptIn] = useState(false);
  const [alias, setAlias] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const res = await apiCall<ProfileData>(apiUrl, "profile-data", token);
      setData(res);
      setOptIn(res.profile.leaderboard_opt_in);
      setAlias(res.profile.leaderboard_alias || "");
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token, lang]);

  useEffect(() => {
    void load();
  }, [load]);

  async function savePrefs() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiCall(apiUrl, "profile-save", token, {
        leaderboard_opt_in: optIn,
        leaderboard_alias: alias.trim(),
      });
      setNotice(w("Profile preferences saved.", "පැතිකඩ සැකසුම් සුරැකුවා."));
      await load();
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={palette.primary} />}
    >
      <Text style={[styles.eyebrow, { color: palette.primary }]}>{w("PROFILE & MARKS", "පැතිකඩ සහ ලකුණු")}</Text>

      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.heading, { color: palette.text }]}>{account.name}</Text>
        <Text style={{ color: palette.muted, fontSize: 13, marginTop: 2 }}>
          {account.login} · {account.role}
        </Text>
        <View style={styles.toggleRow}>
          <Pressable
            onPress={onToggleLang}
            style={[styles.pill, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
          >
            <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>
              {lang === "en" ? "Switch to සිංහල" : "Switch to English"}
            </Text>
          </Pressable>
          <Pressable
            onPress={onToggleTheme}
            style={[styles.pill, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
          >
            <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>
              {themeMode === "dark" ? w("Light theme", "ආලෝක තේමාව") : w("Dark theme", "අඳුරු තේමාව")}
            </Text>
          </Pressable>
        </View>
      </View>

      {error ? <Text style={{ color: palette.danger, fontSize: 13 }}>{error}</Text> : null}
      {notice ? <Text style={{ color: palette.success, fontSize: 13, fontWeight: "700" }}>{notice}</Text> : null}
      {loading && !data ? <ActivityIndicator color={palette.primary} style={{ marginTop: 16 }} /> : null}

      {data && (
        <>
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {w("Marks trend vs batch average", "ලකුණු ප්‍රගතිය")}
            </Text>
            {data.marks.some((m) => m.status === "scored") ? (
              <View style={{ marginTop: 10 }}>
                <MarksTrendChart marks={data.marks} palette={palette} />
              </View>
            ) : (
              <Text style={{ color: palette.muted, fontSize: 13, marginTop: 6 }}>
                {w("No graded papers recorded yet.", "තවම ලකුණු ඇතුළත් කර නැත.")}
              </Text>
            )}

            <View style={{ gap: 8, marginTop: 12 }}>
              {data.marks.map((m) => (
                <View
                  key={m.id}
                  style={[styles.markRow, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: palette.text, fontWeight: "700", fontSize: 13.5 }}>{m.paper_title}</Text>
                    <Text style={{ color: palette.muted, fontSize: 11.5 }}>{m.batch_title}</Text>
                  </View>
                  <Text style={{ color: palette.primary, fontWeight: "800", fontSize: 14 }}>
                    {m.status === "scored" ? `${m.score}/${m.max_marks}` : m.status}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {w("Top 3 leaderboard privacy", "ඉහළම 3 පෞද්ගලිකත්වය")}
            </Text>
            <View style={[styles.rowBetween, { marginTop: 10 }]}>
              <Text style={{ color: palette.text, fontSize: 13, flex: 1 }}>
                {w("Opt in to eligible Top 3 display", "ඉහළම 3 පෙන්වීමට එකඟ වන්න")}
              </Text>
              <Switch value={optIn} onValueChange={setOptIn} trackColor={{ true: palette.primary }} />
            </View>
            <TextInput
              value={alias}
              onChangeText={setAlias}
              placeholder={w("Optional display alias", "විකල්ප නම")}
              placeholderTextColor={palette.muted}
              style={[
                styles.input,
                { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
              ]}
            />
            <Pressable
              disabled={saving}
              onPress={savePrefs}
              style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
            >
              <Text style={{ color: palette.primaryText, fontWeight: "800", fontSize: 13.5 }}>
                {saving ? w("Saving…", "සුරැකෙමින්…") : w("Save privacy settings", "සැකසුම් සුරකින්න")}
              </Text>
            </Pressable>
          </View>
        </>
      )}

      <Pressable
        onPress={onLogout}
        style={[styles.logoutBtn, { borderColor: palette.danger, backgroundColor: palette.card }]}
      >
        <Text style={{ color: palette.danger, fontWeight: "800", fontSize: 14 }}>
          {w("Log out & clear secure session", "පිටවී සැසිය මකන්න")}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 100, gap: 12 },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  heading: { fontSize: 21, fontWeight: "800" },
  sectionTitle: { fontSize: 15, fontWeight: "800" },
  card: { borderWidth: 1, borderRadius: 18, padding: 15 },
  toggleRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  markRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, marginTop: 10 },
  primaryBtn: { marginTop: 12, borderRadius: 999, paddingVertical: 12, alignItems: "center" },
  logoutBtn: { borderWidth: 1, borderRadius: 999, paddingVertical: 14, alignItems: "center", marginTop: 4 },
});
