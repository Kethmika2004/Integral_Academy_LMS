import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiCall } from "../api";
import { AcademyAvatar } from "../components/BrandMark";
import { CommunityComposerModal } from "../components/CommunityComposerModal";
import { MobileDailyCalendar } from "../components/MobileDailyCalendar";
import { PostMediaView } from "../components/PostMediaView";
import { PostThreadModal } from "../components/PostThreadModal";
import { explainError, makeWords, type Lang } from "../i18n";
import { formatMathPreview } from "../mathPreview";
import type { Palette } from "../theme";
import type { CommunityPost, FeedData, LeaderboardData, MobileStudentSearchItem } from "../types";

export function FeedScreen({
  apiUrl,
  token,
  accountLogin,
  lang,
  palette,
  onAskTutor,
}: {
  apiUrl: string;
  token: string;
  accountLogin: string;
  lang: Lang;
  palette: Palette;
  onAskTutor: (ctx: { contextKey: string; postId?: number | null; title: string }) => void;
}) {
  const w = makeWords(lang);
  const [sort, setSort] = useState<"latest" | "recommended">("recommended");
  const [filter, setFilter] = useState<"all" | "following" | "bookmarked">("all");
  const [feed, setFeed] = useState<FeedData | null>(null);
  const [boards, setBoards] = useState<LeaderboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeThreadPostId, setActiveThreadPostId] = useState<number | null>(null);
  const [dataSaver, setDataSaver] = useState(true);
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<MobileStudentSearchItem[]>([]);

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const [f, lb] = await Promise.all([
        apiCall<FeedData>(apiUrl, `feed?sort=${sort}&filter=${filter}`, token),
        apiCall<LeaderboardData>(apiUrl, "leaderboard", token),
      ]);
      setFeed(f);
      setBoards(lb);
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token, sort, filter, lang]);

  useEffect(() => {
    void load();
  }, [load]);

  // Sync mobile active study heartbeat (anti-double-count server slots)
  useEffect(() => {
    void apiCall(apiUrl, "study-heartbeat", token, { active: true, source: "mobile" }).catch(() => {});
    const id = setInterval(() => {
      void apiCall(apiUrl, "study-heartbeat", token, { active: true, source: "mobile" }).catch(() => {});
    }, 60_000);
    return () => clearInterval(id);
  }, [apiUrl, token]);

  async function runStudentSearch(q: string) {
    setSearchQ(q);
    if (!q.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      const res = await apiCall<{ results: MobileStudentSearchItem[] }>(
        apiUrl,
        `student-search?q=${encodeURIComponent(q.trim())}&limit=5`,
        token,
      );
      setSearchResults(res.results || []);
    } catch {
      setSearchResults([]);
    }
  }

  async function toggleFollowStudent(item: MobileStudentSearchItem) {
    try {
      if (item.follow_status === "none") {
        await apiCall(apiUrl, "social-follow", token, { target_id: Number(item.id) });
      } else {
        await apiCall(apiUrl, "social-unfollow", token, { target_id: Number(item.id) });
      }
      await runStudentSearch(searchQ);
      await load();
    } catch {
      // ignore
    }
  }

  async function toggleReaction(post: CommunityPost, kind: "like" | "insightful" | "helpful") {
    try {
      await apiCall(apiUrl, "react", token, { post: post.id, kind });
      await load();
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  async function toggleBookmark(post: CommunityPost) {
    try {
      await apiCall(apiUrl, "bookmark", token, { post: post.id });
      await load();
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  function shareWhatsApp(post: CommunityPost) {
    const shareUrl = `${apiUrl}/p/${post.id}`;
    const url = `https://wa.me/?text=${encodeURIComponent(`${post.title} ${shareUrl}`)}`;
    void Linking.openURL(url);
  }

  const activeBoard = boards?.boards.find((b) => b.leaderboard_enabled && b.entries.length > 0);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={palette.primary} />}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.eyebrow, { color: palette.primary }]}>
          {w("STUDENT FEED", "සිසු පුවරු")}
        </Text>
        <Pressable
          onPress={() => setComposerOpen(true)}
          style={[styles.composeBtn, { backgroundColor: palette.primary }]}
        >
          <Text style={{ color: palette.primaryText, fontSize: 12, fontWeight: "800" }}>
            + {w("Ask / Post", "ගැටලුවක් අසන්න")}
          </Text>
        </Pressable>
      </View>

      {/* Compact Top 3 Strip */}
      {activeBoard && (
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Text style={[styles.sectionLabel, { color: palette.warm }]}>
            {w("TOP 3 IN YOUR BATCH", "ඔබේ කණ්ඩායමේ ඉහළම 3")} · {activeBoard.batch_title}
          </Text>
          <View style={styles.top3Row}>
            {activeBoard.entries.slice(0, 3).map((e) => (
              <View
                key={`${e.rank}-${e.label}`}
                style={[styles.top3Item, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}
              >
                <Text style={{ color: palette.warm, fontWeight: "800", fontSize: 12 }}>#{e.rank}</Text>
                <Text style={{ color: palette.text, fontWeight: "700", fontSize: 13 }} numberOfLines={1}>
                  {e.label}
                </Text>
                <Text style={{ color: palette.primary, fontWeight: "700", fontSize: 12 }}>
                  {e.avg_pct.toFixed(1)}%
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Question of the Day & LeetCode-Style Monthly Calendar */}
      <MobileDailyCalendar apiUrl={apiUrl} token={token} lang={lang} palette={palette} />

      {/* Student Search & Social Discovery */}
      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <Text style={[styles.sectionLabel, { color: palette.primary }]}>
          {w("FIND STUDENTS", "සිසුන් සොයන්න")}
        </Text>
        <TextInput
          value={searchQ}
          onChangeText={(v) => void runStudentSearch(v)}
          placeholder={w("Search by name or @username…", "නම හෝ @username අනුව සොයන්න…")}
          placeholderTextColor={palette.muted}
          style={[
            styles.input,
            { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text, marginTop: 8 },
          ]}
        />
        {searchResults.map((st) => (
          <View
            key={st.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 8,
              paddingTop: 8,
              borderTopWidth: 1,
              borderTopColor: palette.border,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: 13 }}>{st.name}</Text>
              <Text style={{ color: palette.muted, fontSize: 11.5 }}>
                {st.username ? `@${st.username}` : st.batch_label}
              </Text>
            </View>
            <Pressable
              onPress={() => void toggleFollowStudent(st)}
              style={[
                styles.primaryPill,
                {
                  backgroundColor: st.follow_status === "none" ? palette.primary : palette.bgSoft,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                },
              ]}
            >
              <Text
                style={{
                  color: st.follow_status === "none" ? palette.primaryText : palette.text,
                  fontWeight: "700",
                  fontSize: 11.5,
                }}
              >
                {st.follow_status === "following"
                  ? w("Following", "අනුගමනය")
                  : st.follow_status === "requested"
                    ? w("Requested", "ඉල්ලීම්")
                    : w("Follow", "අනුගමනය")}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>

      {/* Feed sort, Following filter & Data Saver */}
      <View style={styles.sortRow}>
        {(
          [
            ["all", w("All", "සියල්ල")],
            ["following", w("Following", "අනුගමනය")],
            ["bookmarked", w("Saved", "සුරැකි")],
          ] as const
        ).map(([val, lbl]) => (
          <Pressable
            key={val}
            onPress={() => setFilter(val)}
            style={[
              styles.outlineBtn,
              {
                borderColor: filter === val ? palette.primary : palette.border,
                backgroundColor: filter === val ? palette.pillBg : "transparent",
                paddingHorizontal: 10,
                paddingVertical: 6,
              },
            ]}
          >
            <Text style={{ color: filter === val ? palette.primary : palette.muted, fontSize: 11.5, fontWeight: "700" }}>
              {lbl}
            </Text>
          </Pressable>
        ))}
        {(["latest", "recommended"] as const).map((s) => (
          <Pressable
            key={s}
            onPress={() => setSort(s)}
            style={[
              styles.sortPill,
              {
                backgroundColor: sort === s ? palette.primary : palette.card,
                borderColor: sort === s ? palette.primary : palette.border,
              },
            ]}
          >
            <Text
              style={{
                color: sort === s ? palette.primaryText : palette.text,
                fontWeight: "700",
                fontSize: 12.5,
              }}
            >
              {s === "latest" ? w("Latest", "නවතම") : w("Recommended", "නිර්දේශිත")}
            </Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => setDataSaver((v) => !v)}
          style={[
            styles.sortPill,
            {
              backgroundColor: dataSaver ? palette.pillBg : palette.card,
              borderColor: dataSaver ? palette.primary : palette.border,
            },
          ]}
        >
          <Text
            style={{
              color: dataSaver ? palette.primary : palette.muted,
              fontWeight: "700",
              fontSize: 12,
            }}
          >
            {dataSaver ? w("Data saver: ON", "දත්ත ඉතිරිය: ON") : w("Data saver: OFF", "දත්ත ඉතිරිය: OFF")}
          </Text>
        </Pressable>
      </View>

      {error ? <Text style={{ color: palette.danger, fontSize: 13 }}>{error}</Text> : null}
      {loading && !feed ? <ActivityIndicator color={palette.primary} style={{ marginTop: 16 }} /> : null}

      {feed?.posts.map((post) => (
        <View key={post.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={styles.metaRow}>
            <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>
              {post.audience === "public"
                ? w("Public challenge", "පොදු අභියෝගය")
                : post.batch_title || w("Academy members", "ඇකඩමි සිසුන්")}
            </Text>
            {post.topic ? (
              <Text style={{ color: palette.warm, fontSize: 11, fontWeight: "700" }}>· {post.topic}</Text>
            ) : null}
          </View>
          {post.source_badge ? (
            <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700", marginTop: 4 }}>
              ↗ {post.source_badge}
              {post.external_creator ? ` · ${post.external_creator}` : ""}
            </Text>
          ) : null}
          {post.external_popularity_badge ? (
            <Text style={{ color: palette.warm, fontSize: 11, fontWeight: "700", marginTop: 2 }}>
              ★ {post.external_popularity_badge}
            </Text>
          ) : null}
          {post.trending_in_batch ? (
            <Text style={{ color: palette.warm, fontSize: 11, fontWeight: "700", marginTop: 2 }}>
              🔥 {w("Trending in your batch", "ඔබේ කණ්ඩායමේ ජනප්‍රියයි")}
            </Text>
          ) : null}
          {post.why_recommended ? (
            <Text style={{ color: palette.primary, fontSize: 11, marginTop: 4 }}>{post.why_recommended}</Text>
          ) : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 }}>
            {post.kind === "curated" ? <AcademyAvatar size={26} borderColor={palette.border} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>
                {formatMathPreview(post.title)}
              </Text>
              <Text style={{ color: palette.muted, fontSize: 11.5 }}>
                {post.kind === "curated" ? `Integral Academy · ${post.author_name}` : post.author_name}
              </Text>
            </View>
          </View>
          <Text style={{ color: palette.text, fontSize: 13.5, lineHeight: 20, marginTop: 8 }}>
            {formatMathPreview(post.body)}
          </Text>
          {post.has_media && (
            <PostMediaView
              post={post}
              apiUrl={apiUrl}
              token={token}
              lang={lang}
              palette={palette}
              dataSaver={dataSaver}
            />
          )}
          {(post.replies || []).some((r) => r.endorsed) && (
            <Text style={{ color: palette.success, fontSize: 11.5, fontWeight: "700", marginTop: 6 }}>
              ✓ {w("Has teacher-endorsed worked solution", "ගුරුවරයා අනුමත කළ විසඳුමක් ඇත")}
            </Text>
          )}

          <View style={styles.actionsRow}>
            <Pressable
              onPress={() => setActiveThreadPostId(post.id)}
              style={[styles.chip, { borderColor: palette.primary, backgroundColor: palette.pillBg }]}
            >
              <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: "700" }}>
                💬 {w("Replies", "පිළිතුරු")} ({post.replies?.length || 0})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => toggleReaction(post, "like")}
              style={[styles.chip, { borderColor: post.reactions.like.mine ? palette.primary : palette.border }]}
            >
              <Text style={{ color: palette.text, fontSize: 11.5 }}>
                {w("Like", "කැමතියි")} ({post.reactions.like.count})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => toggleBookmark(post)}
              style={[styles.chip, { borderColor: post.bookmarked ? palette.warm : palette.border }]}
            >
              <Text style={{ color: palette.text, fontSize: 11.5 }}>
                {post.bookmarked ? w("Saved", "සුරැකුවා") : w("Save", "සුරකින්න")}
              </Text>
            </Pressable>
            {post.audience === "public" && (
              <Pressable
                onPress={() => shareWhatsApp(post)}
                style={[styles.chip, { borderColor: palette.success }]}
              >
                <Text style={{ color: palette.success, fontSize: 11.5, fontWeight: "700" }}>WhatsApp</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => onAskTutor({ contextKey: `post-${post.id}`, postId: post.id, title: post.title })}
              style={[styles.chip, { borderColor: palette.primary }]}
            >
              <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: "700" }}>
                ✦ {w("Ask tutor", "ගුරුගෙන් අසන්න")}
              </Text>
            </Pressable>
          </View>
        </View>
      ))}
      <CommunityComposerModal
        visible={composerOpen}
        onClose={() => setComposerOpen(false)}
        onPublished={load}
        apiUrl={apiUrl}
        token={token}
        accountLogin={accountLogin}
        eligibleBatches={feed?.eligible_batches || []}
        lang={lang}
        palette={palette}
      />
      <PostThreadModal
        post={(feed?.posts || []).find((p) => p.id === activeThreadPostId) || null}
        visible={activeThreadPostId !== null}
        onClose={() => setActiveThreadPostId(null)}
        onChanged={load}
        apiUrl={apiUrl}
        token={token}
        lang={lang}
        palette={palette}
        dataSaver={dataSaver}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 100, gap: 12 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  composeBtn: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  heading: { fontSize: 19, fontWeight: "800" },
  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.5, marginBottom: 8 },
  card: { borderWidth: 1, borderRadius: 18, padding: 15 },
  cardTitle: { fontSize: 16, fontWeight: "800" },
  top3Row: { flexDirection: "row", gap: 8 },
  top3Item: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 10, gap: 2 },
  checkRow: { flexDirection: "row", gap: 8, marginTop: 12, alignItems: "center" },
  input: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  primaryPill: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11 },
  outlineBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignSelf: "flex-start",
  },
  sortRow: { flexDirection: "row", gap: 8 },
  sortPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  actionsRow: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 12 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
});
