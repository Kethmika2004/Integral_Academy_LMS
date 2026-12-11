import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { apiCall, fetchProfileImageDataUri } from "../api";
import { MarksTrendChart, TopicRadarSvg } from "../components/MathSvg";
import { explainError, makeWords, type Lang } from "../i18n";
import type { Palette, ThemeMode } from "../theme";
import type { Account, MobileSettingsBundle, MobileSocialStats, ProfileData } from "../types";

function initialsFor(name: string): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "S";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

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
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [optIn, setOptIn] = useState(false);
  const [alias, setAlias] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [batchLabel, setBatchLabel] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [allowCompare, setAllowCompare] = useState(false);
  const [socialStats, setSocialStats] = useState<MobileSocialStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<"avatar" | "cover" | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const [res, settingsRes, socialRes] = await Promise.all([
        apiCall<ProfileData>(apiUrl, "profile-data", token),
        apiCall<MobileSettingsBundle>(apiUrl, "settings-get", token).catch(() => null),
        apiCall<MobileSocialStats>(apiUrl, "student-profile", token).catch(() => null),
      ]);
      setData(res);
      setOptIn(res.profile.leaderboard_opt_in);
      setAlias(res.profile.leaderboard_alias || "");
      if (settingsRes) {
        setUsername(settingsRes.account.username || "");
        setBio(settingsRes.account.bio || "");
        setBatchLabel(settingsRes.account.batch_label || "");
        setIsPrivate(Boolean(settingsRes.settings.is_private_account));
        setAllowCompare(Boolean(settingsRes.settings.allow_academic_comparison));
      }
      if (socialRes) setSocialStats(socialRes);

      const [av, cv] = await Promise.all([
        res.profile.has_avatar
          ? fetchProfileImageDataUri(apiUrl, "avatar", token).catch(() => null)
          : Promise.resolve(null),
        res.profile.has_cover
          ? fetchProfileImageDataUri(apiUrl, "cover", token).catch(() => null)
          : Promise.resolve(null),
      ]);
      setAvatarUri(av);
      setCoverUri(cv);
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token, lang]);

  useEffect(() => {
    void load();
  }, [load]);

  async function pickAndUploadImage(kind: "avatar" | "cover", source: "camera" | "gallery") {
    setError("");
    setNotice("");
    try {
      const perm =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError(
          source === "camera"
            ? w(
                "Camera permission was denied. Enable Camera access in Settings, or choose a photo from your gallery.",
                "කැමරා අවසරය ප්‍රතික්ෂේප විය. Settings හි අවසර සක්‍රිය කරන්න, නැතහොත් Gallery වෙතින් තෝරන්න.",
              )
            : w(
                "Photo library permission was denied. Enable Photos access in Settings to update your profile image.",
                "ඡායාරූප ප්‍රවේශය ප්‍රතික්ෂේප විය. පැතිකඩ ඡායාරූපය යාවත්කාලීන කිරීමට Settings හි අවසර ලබා දෙන්න.",
              ),
        );
        return;
      }

      const res =
        source === "camera"
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ["images"],
              allowsEditing: true,
              aspect: kind === "avatar" ? [1, 1] : [16, 9],
              quality: 0.85,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ["images"],
              allowsEditing: true,
              aspect: kind === "avatar" ? [1, 1] : [16, 9],
              quality: 0.85,
            });
      if (res.canceled || !res.assets?.length) return;

      setUploading(kind);
      const asset = res.assets[0];
      const maxWidth = kind === "avatar" ? 640 : 1280;
      const actions: ImageManipulator.Action[] = [];
      if (asset.width && asset.width > maxWidth) {
        actions.push({ resize: { width: maxWidth } });
      }
      const png = await ImageManipulator.manipulateAsync(asset.uri, actions, {
        compress: 0.85,
        format: ImageManipulator.SaveFormat.PNG,
        base64: true,
      });
      if (!png.base64) {
        setError(explainError(new Error("image"), lang));
        return;
      }
      const approxBytes = Math.round((png.base64.length * 3) / 4);
      if (approxBytes > 2 * 1024 * 1024) {
        setError(explainError(new Error("image"), lang));
        return;
      }

      await apiCall(apiUrl, "profile-image-upload", token, {
        kind,
        image: png.base64,
        mime: "image/png",
      });

      const localDataUri = `data:image/png;base64,${png.base64}`;
      if (kind === "avatar") {
        setAvatarUri(localDataUri);
        setNotice(w("Profile picture updated across mobile & web.", "පැතිකඩ ඡායාරූපය යාවත්කාලීන කළා."));
      } else {
        setCoverUri(localDataUri);
        setNotice(w("Cover image updated across mobile & web.", "කවර ඡායාරූපය යාවත්කාලීන කළා."));
      }
      await load();
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setUploading(null);
    }
  }

  async function savePrefs() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiCall(apiUrl, "settings-account-save", token, {
        username: username.trim().toLowerCase(),
        bio: bio.trim(),
        batch_label: batchLabel.trim(),
      });
      await apiCall(apiUrl, "settings-privacy-save", token, {
        is_private_account: isPrivate,
        allow_academic_comparison: allowCompare,
        leaderboard_opt_in: optIn,
        leaderboard_alias: alias.trim(),
      });
      setNotice(w("Profile & privacy settings synced across mobile & web.", "පැතිකඩ සහ පෞද්ගලිකත්ව සැකසුම් සුරැකුවා."));
      await load();
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setSaving(false);
    }
  }

  const topics = data?.topic_accuracy ?? [];
  const milestones = data?.milestones ?? [];
  const earnedCount = milestones.filter((m) => m.earned).length;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={palette.primary} />}
    >
      <Text style={[styles.eyebrow, { color: palette.primary }]}>{w("PROFILE & MARKS", "පැතිකඩ සහ ලකුණු")}</Text>

      {/* Profile Header with Private Cover & Avatar */}
      <View style={[styles.heroCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <View style={[styles.coverBox, { backgroundColor: palette.bgSoft }]}>
          {coverUri ? (
            <Image source={{ uri: coverUri }} style={styles.coverImg} resizeMode="cover" />
          ) : (
            <View style={[styles.coverFallback, { backgroundColor: palette.pillBg }]}>
              <Text style={{ color: palette.muted, fontSize: 11, fontWeight: "700" }}>
                INTEGRAL ACADEMY · {account.login}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.heroBody}>
          <View style={styles.avatarRow}>
            <View style={[styles.avatarRing, { borderColor: palette.card, backgroundColor: palette.primary }]}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImg} resizeMode="cover" />
              ) : (
                <Text style={{ color: palette.primaryText, fontSize: 22, fontWeight: "800" }}>
                  {initialsFor(account.name)}
                </Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heading, { color: palette.text }]}>{account.name}</Text>
              <Text style={{ color: palette.muted, fontSize: 12.5, marginTop: 2 }}>
                {username ? `@${username} · ` : ""}{batchLabel || account.login}
              </Text>
              {socialStats && (
                <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: "700", marginTop: 4 }}>
                  {socialStats.stats.posts} {w("Posts", "සටහන්")} · {socialStats.stats.followers}{" "}
                  {w("Followers", "අනුගාමික")} · {socialStats.stats.following} {w("Following", "අනුගමනය")}
                  {socialStats.personal_bests ? ` · ${socialStats.personal_bests.total_study_hours}h` : ""}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.toggleRow}>
            <Pressable
              disabled={uploading !== null}
              onPress={() => pickAndUploadImage("avatar", "gallery")}
              style={[styles.pill, { backgroundColor: palette.pillBg, borderColor: palette.primary }]}
            >
              <Text style={{ color: palette.primary, fontWeight: "700", fontSize: 12 }}>
                {uploading === "avatar"
                  ? w("Uploading…", "උඩුගත වෙමින්…")
                  : `🖼 ${w("Change avatar", "ඡායාරූපය මාරු කරන්න")}`}
              </Text>
            </Pressable>
            <Pressable
              disabled={uploading !== null}
              onPress={() => pickAndUploadImage("avatar", "camera")}
              style={[styles.pill, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
            >
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>
                📷 {w("Take avatar", "ඡායාරූපයක් ගන්න")}
              </Text>
            </Pressable>
            <Pressable
              disabled={uploading !== null}
              onPress={() => pickAndUploadImage("cover", "gallery")}
              style={[styles.pill, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
            >
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>
                {uploading === "cover"
                  ? w("Uploading…", "උඩුගත වෙමින්…")
                  : `🌄 ${w("Change cover", "කවරය මාරු කරන්න")}`}
              </Text>
            </Pressable>
          </View>

          <View style={styles.toggleRow}>
            <Pressable
              onPress={() => {
                onToggleLang();
                void apiCall(apiUrl, "settings-appearance-save", token, {
                  language: lang === "en" ? "si" : "en",
                }).catch(() => {});
              }}
              style={[styles.pill, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
            >
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>
                {lang === "en" ? "Switch to සිංහල" : "Switch to English"}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onToggleTheme();
                void apiCall(apiUrl, "settings-appearance-save", token, {
                  theme_mode: themeMode === "dark" ? "light" : "dark",
                }).catch(() => {});
              }}
              style={[styles.pill, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
            >
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: 12 }}>
                {themeMode === "dark" ? w("Light theme", "ආලෝක තේමාව") : w("Dark theme", "අඳුරු තේමාව")}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {error ? <Text style={{ color: palette.danger, fontSize: 13 }}>{error}</Text> : null}
      {notice ? <Text style={{ color: palette.success, fontSize: 13, fontWeight: "700" }}>{notice}</Text> : null}
      {loading && !data ? <ActivityIndicator color={palette.primary} style={{ marginTop: 16 }} /> : null}

      {data && (
        <>
          {/* Marks Trend vs Batch Average */}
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
                    <Text style={{ color: palette.muted, fontSize: 11.5 }}>
                      {m.batch_title}
                      {m.topic ? ` · ${m.topic}` : ""}
                    </Text>
                    {m.topic_marks && m.topic_marks.length > 0 && (
                      <Text style={{ color: palette.primary, fontSize: 11, marginTop: 2 }}>
                        {m.topic_marks.map((tm) => `${tm.topic} ${tm.earned}/${tm.available}`).join(" · ")}
                      </Text>
                    )}
                  </View>
                  <Text style={{ color: palette.primary, fontWeight: "800", fontSize: 14 }}>
                    {m.status === "scored" ? `${m.score}/${m.max_marks}` : m.status}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Topic Accuracy Radar & Breakdown */}
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {w("Topic accuracy breakdown", "මාතෘකා අනුව නිරවද්‍යතාව")}
            </Text>
            {data.topic_radar_ready && topics.length > 0 ? (
              <View style={{ marginTop: 10, gap: 10 }}>
                <TopicRadarSvg topics={topics} palette={palette} />
                {topics.map((t) => (
                  <View
                    key={t.topic}
                    style={[styles.topicRow, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={{ color: palette.text, fontWeight: "700", fontSize: 13 }}>{t.topic}</Text>
                      <Text style={{ color: palette.primary, fontWeight: "800", fontSize: 13 }}>
                        {t.earned_total}/{t.available_total} · {t.avg_pct}%
                      </Text>
                    </View>
                    <View style={[styles.progressTrack, { backgroundColor: palette.border }]}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            backgroundColor: palette.primary,
                            width: `${Math.max(4, Math.min(100, t.avg_pct))}%`,
                          },
                        ]}
                      />
                    </View>
                    <Text style={{ color: palette.muted, fontSize: 11 }}>
                      {t.papers_counted} {t.papers_counted === 1 ? w("paper", "පත්‍රය") : w("papers", "පත්‍ර")} ·{" "}
                      {w("Best", "හොඳම")}: {t.best_pct}% · {w("Latest", "නවතම")}: {t.latest_pct}%
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={{ color: palette.muted, fontSize: 13, marginTop: 6 }}>
                {w(
                  "Complete at least 2 released, graded papers to unlock your topic accuracy radar. Unpublished papers are never included.",
                  "මාතෘකා නිරවද්‍යතා විශ්ලේෂණය සඳහා අවම වශයෙන් නිකුත් කළ ලකුණු කළ ප්‍රශ්න පත්‍ර 2ක් සම්පූර්ණ කරන්න.",
                )}
              </Text>
            )}
          </View>

          {/* Earned Milestones & Badges */}
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>
                {w("Earned milestones & badges", "සන්ධිස්ථාන සහ පදක්කම්")}
              </Text>
              <Text style={{ color: palette.warm, fontWeight: "800", fontSize: 12 }}>
                {earnedCount}/{milestones.length} {w("earned", "ලබාගත්තා")}
              </Text>
            </View>
            <View style={{ gap: 8, marginTop: 10 }}>
              {milestones.map((m) => {
                const isMonthly = m.code.startsWith("monthly_solver_");
                const pct = m.target > 0 ? Math.min(100, Math.round((m.progress / m.target) * 100)) : 0;
                return (
                  <View
                    key={m.id}
                    style={[
                      styles.topicRow,
                      {
                        backgroundColor: m.earned ? palette.pillBg : palette.bgSoft,
                        borderColor: isMonthly ? palette.warm : m.earned ? palette.primary : palette.border,
                      },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={{ color: palette.text, fontWeight: "700", fontSize: 13, flex: 1 }}>
                        {isMonthly ? "🏆 " : m.earned ? "✓ " : "○ "}
                        {w(m.title_en, m.title_si)}
                      </Text>
                      <Text
                        style={{
                          color: isMonthly ? palette.warm : m.earned ? palette.primary : palette.muted,
                          fontWeight: "800",
                          fontSize: 11.5,
                        }}
                      >
                        {m.earned ? w("Earned", "ලබාගත්තා") : `${m.progress}/${m.target}`}
                      </Text>
                    </View>
                    <Text style={{ color: palette.muted, fontSize: 11.5 }}>
                      {w(m.description_en, m.description_si)}
                    </Text>
                    {!m.earned && (
                      <View style={[styles.progressTrack, { backgroundColor: palette.border }]}>
                        <View style={[styles.progressFill, { backgroundColor: palette.warm, width: `${pct}%` }]} />
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </View>

          {/* Top 3 Leaderboard Privacy */}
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
  heading: { fontSize: 20, fontWeight: "800" },
  sectionTitle: { fontSize: 15, fontWeight: "800" },
  heroCard: { borderWidth: 1, borderRadius: 18, overflow: "hidden" },
  coverBox: { height: 110, width: "100%", overflow: "hidden" },
  coverImg: { width: "100%", height: "100%" },
  coverFallback: { flex: 1, alignItems: "center", justifyContent: "center" },
  heroBody: { padding: 15, paddingTop: 0 },
  avatarRow: { flexDirection: "row", alignItems: "flex-end", gap: 12, marginTop: -28 },
  avatarRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 3,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImg: { width: "100%", height: "100%" },
  card: { borderWidth: 1, borderRadius: 18, padding: 15 },
  toggleRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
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
  topicRow: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  progressTrack: { height: 6, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, marginTop: 10 },
  primaryBtn: { marginTop: 12, borderRadius: 999, paddingVertical: 12, alignItems: "center" },
  logoutBtn: { borderWidth: 1, borderRadius: 999, paddingVertical: 14, alignItems: "center", marginTop: 4 },
});
