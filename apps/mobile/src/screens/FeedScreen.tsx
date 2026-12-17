import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Image,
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

type MobileFeedTab = "for_you" | "following" | "latest" | "problems" | "saved";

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
  const [tab, setTab] = useState<MobileFeedTab>("for_you");
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [eligibleBatches, setEligibleBatches] = useState<{ id: number; title: string }[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [boards, setBoards] = useState<LeaderboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [loadMoreError, setLoadMoreError] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeThreadPostId, setActiveThreadPostId] = useState<number | null>(null);
  const [whyOpenId, setWhyOpenId] = useState<number | null>(null);
  const [revealedGuessIds, setRevealedGuessIds] = useState<Record<number, boolean>>({});
  const [expandedPostIds, setExpandedPostIds] = useState<Record<number, boolean>>({});
  const [dataSaver, setDataSaver] = useState(true);
  const [newPostsCount, setNewPostsCount] = useState(0);
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<MobileStudentSearchItem[]>([]);
  const lastServerTimeRef = useRef<string>(new Date().toISOString());
  const refreshNonceRef = useRef<number>(0);
  const inFlightRef = useRef(false);
  const requestSeqRef = useRef(0);
  const sessionIdRef = useRef("");
  const snapshotAtRef = useRef("");
  const requestedCursorsRef = useRef<Set<string>>(new Set());

  const refreshSinglePost = useCallback(
    async (postId: number) => {
      try {
        const res = await apiCall<{ post: CommunityPost }>(apiUrl, `public-post?id=${postId}`, token);
        if (res?.post) {
          setPosts((prev) =>
            prev.map((p) =>
              p.id === postId
                ? {
                    ...res.post,
                    why_recommended: p.why_recommended,
                    why_factors: p.why_factors,
                  }
                : p,
            ),
          );
        }
      } catch {
        // ignore non-fatal single-post refresh failure
      }
    },
    [apiUrl, token],
  );

  const load = useCallback(
    async (cursor = "0", append = false, manualRefresh = false, retry = false) => {
      if (append) {
        if (inFlightRef.current) return;
        if (!retry && requestedCursorsRef.current.has(cursor)) return;
        requestedCursorsRef.current.add(cursor);
        inFlightRef.current = true;
        setLoadingMore(true);
        setLoadMoreError("");
      } else {
        inFlightRef.current = true;
        requestedCursorsRef.current.clear();
        sessionIdRef.current = "";
        snapshotAtRef.current = "";
        if (manualRefresh) refreshNonceRef.current += 1;
        setError("");
        setLoadMoreError("");
        setLoading(true);
        setLoadingMore(false);
      }
      const seq = ++requestSeqRef.current;
      try {
        const sort = tab === "for_you" ? "recommended" : "latest";
        const nonceParam = refreshNonceRef.current > 0 ? `&refresh_nonce=${refreshNonceRef.current}` : "";
        const sessionParam =
          append && sessionIdRef.current
            ? `&session_id=${encodeURIComponent(sessionIdRef.current)}&snapshot_at=${encodeURIComponent(snapshotAtRef.current)}`
            : "";
        const [f, lb] = await Promise.all([
          apiCall<FeedData>(
            apiUrl,
            `feed?tab=${tab}&sort=${sort}&limit=15&cursor=${cursor}${nonceParam}${sessionParam}`,
            token,
          ),
          append ? Promise.resolve(null) : apiCall<LeaderboardData>(apiUrl, "leaderboard", token),
        ]);
        if (seq !== requestSeqRef.current) return;
        setEligibleBatches(f.eligible_batches || []);
        if (f.session_id) sessionIdRef.current = f.session_id;
        if (f.snapshot_at) snapshotAtRef.current = f.snapshot_at;
        if (f.server_time) lastServerTimeRef.current = f.server_time;
        const incoming = f.posts || [];
        const nextCur = f.next_cursor || null;
        const canContinue = Boolean(f.has_more && nextCur && nextCur !== cursor && (!append || incoming.length > 0));
        setNextCursor(canContinue ? nextCur : null);
        setHasMore(canContinue);
        if (append) {
          setPosts((prev) => {
            const seen = new Set(prev.map((p) => p.id));
            const added = incoming.filter((p) => !seen.has(p.id));
            return added.length > 0 ? [...prev, ...added] : prev;
          });
        } else {
          const seen = new Set<number>();
          const unique = incoming.filter((p) => {
            if (seen.has(p.id)) return false;
            seen.add(p.id);
            return true;
          });
          setPosts(unique);
          setNewPostsCount(0);
        }
        if (lb) setBoards(lb);
      } catch (e) {
        if (seq !== requestSeqRef.current) return;
        const msg = explainError(e, lang);
        if (append) {
          requestedCursorsRef.current.delete(cursor);
          setLoadMoreError(msg);
        } else {
          setError(msg);
        }
      } finally {
        if (seq === requestSeqRef.current) {
          inFlightRef.current = false;
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [apiUrl, token, tab, lang],
  );

  useEffect(() => {
    void load("0", false);
  }, [load]);

  // Check for unseen posts when returning to the mobile app (no wasteful 1s polling!)
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void apiCall<{ new_count: number }>(
          apiUrl,
          `feed-check?since=${encodeURIComponent(lastServerTimeRef.current)}`,
          token,
        )
          .then((res) => {
            if (res.new_count > 0) setNewPostsCount(res.new_count);
          })
          .catch(() => {});
      }
    });
    return () => sub.remove();
  }, [apiUrl, token]);

  // Sync mobile active study heartbeat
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
      await load("0", false);
    } catch {
      // ignore
    }
  }

  async function toggleReaction(post: CommunityPost, kind: "like" | "insightful" | "helpful") {
    try {
      await apiCall(apiUrl, "react", token, { post: post.id, kind });
      await refreshSinglePost(post.id);
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  async function toggleBookmark(post: CommunityPost) {
    try {
      await apiCall(apiUrl, "bookmark", token, { post: post.id });
      await refreshSinglePost(post.id);
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  async function votePoll(postId: number, optionIndex: number) {
    try {
      await apiCall(apiUrl, "poll-vote", token, { post: postId, option_index: optionIndex });
      await refreshSinglePost(postId);
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  async function hidePost(postId: number) {
    try {
      await apiCall(apiUrl, "feed-signal", token, { post_id: postId, signal: "hide" });
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch {
      // ignore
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
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={() => void load("0", false, true)} tintColor={palette.primary} />
      }
    >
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

      {/* Compact Social Post Composer Trigger */}
      <Pressable
        onPress={() => setComposerOpen(true)}
        style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
      >
        <View style={styles.composerRow}>
          <AcademyAvatar size={34} borderColor={palette.border} />
          <View style={[styles.composerPill, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}>
            <Text style={{ color: palette.muted, fontSize: 13 }}>
              {w("Share something with your classmates…", "ඔබේ පන්ති සගයන් සමඟ යමක් බෙදාගන්න…")}
            </Text>
          </View>
        </View>
      </Pressable>

      {/* Student Search */}
      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <TextInput
          value={searchQ}
          onChangeText={(v) => void runStudentSearch(v)}
          placeholder={w("Search classmates by name or @username…", "සිසුන් සොයන්න…")}
          placeholderTextColor={palette.muted}
          style={[styles.input, { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text }]}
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
              <Text style={{ color: st.follow_status === "none" ? palette.primaryText : palette.text, fontWeight: "700", fontSize: 11.5 }}>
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

      {/* 5 Feed Tabs: For You · Following · Latest · Problems · Saved */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
        {(
          [
            ["for_you", w("For You", "ඔබ සඳහා")],
            ["following", w("Following", "අනුගමනය")],
            ["latest", w("Latest", "නවතම")],
            ["problems", w("Problems", "ගැටලු")],
            ["saved", w("Saved", "සුරැකි")],
          ] as const
        ).map(([val, lbl]) => (
          <Pressable
            key={val}
            onPress={() => setTab(val)}
            style={[
              styles.sortPill,
              {
                backgroundColor: tab === val ? palette.primary : palette.card,
                borderColor: tab === val ? palette.primary : palette.border,
              },
            ]}
          >
            <Text style={{ color: tab === val ? palette.primaryText : palette.text, fontWeight: "700", fontSize: 12 }}>
              {lbl}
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
          <Text style={{ color: dataSaver ? palette.primary : palette.muted, fontWeight: "700", fontSize: 11.5 }}>
            {dataSaver ? w("Data saver: ON", "දත්ත: ON") : w("Data saver: OFF", "දත්ත: OFF")}
          </Text>
        </Pressable>
      </ScrollView>

      {/* New posts pill */}
      {newPostsCount > 0 && (
        <Pressable
          onPress={() => void load("0", false)}
          style={[styles.newPostsPill, { backgroundColor: palette.primary }]}
        >
          <Text style={{ color: palette.primaryText, fontWeight: "800", fontSize: 12 }}>
            ↑ {newPostsCount} {w(newPostsCount === 1 ? "new post" : "new posts", "නව සටහන්")}
          </Text>
        </Pressable>
      )}

      {error ? <Text style={{ color: palette.danger, fontSize: 13 }}>{error}</Text> : null}
      {loading && posts.length === 0 ? <ActivityIndicator color={palette.primary} style={{ marginTop: 16 }} /> : null}

      {posts.map((post) => {
        const totalLikes =
          post.reactions.like.count + post.reactions.helpful.count + post.reactions.insightful.count;
        return (
          <View key={post.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            {/* Clean Social Header */}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                {post.kind === "curated" || post.is_evergreen ? (
                  <AcademyAvatar size={28} borderColor={palette.border} />
                ) : null}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontWeight: "800", fontSize: 13 }} numberOfLines={1}>
                    {post.kind === "curated" || post.is_evergreen ? "Integral Academy" : post.author_name}
                    {post.source_verified ? " ✓" : ""}
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 11 }} numberOfLines={1}>
                    {post.topic || (post.batch_title || w("Academy", "ඇකඩමි"))}
                    {post.is_evergreen ? ` · ${w("Evergreen", "සංකල්පය")}` : post.external_source_name ? ` · ${post.external_source_name}` : ""}
                  </Text>
                </View>
              </View>
              <Pressable onPress={() => setWhyOpenId((cur) => (cur === post.id ? null : post.id))}>
                <Text style={{ color: palette.muted, fontSize: 16, fontWeight: "800", paddingHorizontal: 6 }}>⋯</Text>
              </Pressable>
            </View>

            {/* Contextual options drawer */}
            {whyOpenId === post.id && (
              <View style={[styles.whyBox, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}>
                <Text style={{ color: palette.primary, fontWeight: "700", fontSize: 11.5 }}>
                  {w("Why am I seeing this?", "මෙය මට පෙනෙන්නේ ඇයි?")}
                </Text>
                <Text style={{ color: palette.muted, fontSize: 11.5, marginTop: 2 }}>
                  {(post.why_factors && post.why_factors[0]) || post.why_recommended || w("Fresh academy activity", "නවතම සටහන")}
                </Text>
                <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
                  <Pressable
                    onPress={() => {
                      setWhyOpenId(null);
                      onAskTutor({ contextKey: `post-${post.id}`, postId: post.id, title: post.title });
                    }}
                  >
                    <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: "700" }}>
                      ✨ {w("Ask AI Tutor", "AI ගුරුවරයා")}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => void hidePost(post.id)}>
                    <Text style={{ color: palette.danger, fontSize: 11.5, fontWeight: "700" }}>
                      {w("Hide post", "සඟවන්න")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            <Text style={[styles.cardTitle, { color: palette.text, marginTop: 8 }]}>
              {formatMathPreview(post.title)}
            </Text>
            {(() => {
              const rawFull =
                lang === "si" && post.summary_si
                  ? post.summary_si
                  : post.body && post.body.length >= (post.summary_en || "").length
                    ? post.body
                    : post.summary_en || post.body;
              const formatted = formatMathPreview(rawFull);
              const isLong = formatted.length > 280;
              const expanded = Boolean(expandedPostIds[post.id]);
              return (
                <View style={{ marginTop: 6 }}>
                  <Text
                    style={{ color: palette.text, fontSize: 13.5, lineHeight: 21 }}
                    numberOfLines={isLong && !expanded ? 5 : undefined}
                  >
                    {formatted}
                  </Text>
                  {isLong ? (
                    <Pressable
                      onPress={() =>
                        setExpandedPostIds((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                      }
                      style={{ marginTop: 4 }}
                    >
                      <Text style={{ color: palette.primary, fontWeight: "700", fontSize: 12 }}>
                        {expanded ? w("Show less", "අඩුවෙන් පෙන්වන්න") : w("Read more", "තවත් කියවන්න")}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })()}

            {/* Cached Real-World Photograph or YouTube Video Card */}
            {post.external_youtube_id ? (
              <Pressable
                onPress={() => post.external_url && void Linking.openURL(post.external_url)}
                style={[styles.mediaFrame, { borderColor: palette.border, backgroundColor: "#020617" }]}
              >
                <Image
                  source={{
                    uri: post.cached_media_url
                      ? `${apiUrl}${post.cached_media_url}`
                      : `https://i.ytimg.com/vi/${post.external_youtube_id}/hqdefault.jpg`,
                    headers: post.cached_media_url ? { Authorization: `Bearer ${token}` } : undefined,
                  }}
                  style={styles.photoImg}
                  resizeMode="cover"
                />
                <View style={styles.videoBadge}>
                  <Text style={{ color: "#fff", fontWeight: "800", fontSize: 11.5 }}>
                    ▶ {w("Watch Educational Video", "අධ්‍යාපනික වීඩියෝව නරඹන්න")}
                  </Text>
                </View>
              </Pressable>
            ) : post.cached_media_url ? (
              <View style={{ marginTop: 10 }}>
                <View style={[styles.mediaFrame, { borderColor: palette.border, backgroundColor: palette.bgSoft }]}>
                  <Image
                    source={{
                      uri: `${apiUrl}${post.cached_media_url}`,
                      headers: { Authorization: `Bearer ${token}` },
                    }}
                    style={styles.photoImg}
                    resizeMode="cover"
                  />
                </View>
                {post.media_credit?.attribution_text ? (
                  <Text style={{ color: palette.muted, fontSize: 10.5, marginTop: 4 }}>
                    {post.media_credit.is_illustrative ? `${w("Illustrative photo", "නිදර්ශන ඡායාරූපය")} · ` : ""}
                    {post.media_credit.attribution_text}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* Interactive "Guess Before You Read" Reveal */}
            {post.guess_prompt && post.guess_reveal ? (
              <View style={[styles.whyBox, { backgroundColor: palette.bgSoft, borderColor: palette.warm }]}>
                <Text style={{ color: palette.warm, fontWeight: "700", fontSize: 12 }}>
                  {formatMathPreview(post.guess_prompt)}
                </Text>
                <Pressable
                  onPress={() =>
                    setRevealedGuessIds((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                  }
                  style={{ marginTop: 6 }}
                >
                  <Text style={{ color: palette.primary, fontWeight: "800", fontSize: 12 }}>
                    {revealedGuessIds[post.id]
                      ? w("Hide explanation", "සඟවන්න")
                      : w("Reveal explanation →", "පැහැදිලි කිරීම බලන්න →")}
                  </Text>
                </Pressable>
                {revealedGuessIds[post.id] ? (
                  <Text style={{ color: palette.text, fontSize: 12.5, lineHeight: 19, marginTop: 6 }}>
                    {formatMathPreview(post.guess_reveal)}
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* Compact Source Attribution Link */}
            {post.external_url ? (
              <Pressable onPress={() => void Linking.openURL(post.external_url!)} style={{ marginTop: 8 }}>
                <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: "700" }}>
                  ↗ {post.external_source_name || w("Original source", "මුල් ලිපිය")}
                </Text>
              </Pressable>
            ) : null}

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

            {/* Interactive Poll */}
            {post.poll && (
              <View style={{ marginTop: 10, gap: 6 }}>
                {post.poll.options.map((opt) => (
                  <Pressable
                    key={opt.index}
                    onPress={() => void votePoll(post.id, opt.index)}
                    style={[
                      styles.pollOption,
                      {
                        borderColor: post.poll?.my_vote === opt.index ? palette.primary : palette.border,
                        backgroundColor: post.poll?.my_vote === opt.index ? palette.pillBg : palette.bgSoft,
                      },
                    ]}
                  >
                    <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700", flex: 1 }}>{opt.label}</Text>
                    <Text style={{ color: palette.primary, fontSize: 12, fontWeight: "800" }}>{opt.pct}%</Text>
                  </Pressable>
                ))}
              </View>
            )}

            {/* Clean 4-Action Footer Bar: Like · Comment · Share · Bookmark */}
            <View style={[styles.footerBar, { borderTopColor: palette.border }]}>
              <Pressable onPress={() => void toggleReaction(post, "like")} style={styles.footerBtn}>
                <Text style={{ color: post.reactions.like.mine ? palette.primary : palette.muted, fontSize: 12, fontWeight: "700" }}>
                  ♥ {totalLikes > 0 ? totalLikes : w("Like", "කැමතියි")}
                </Text>
              </Pressable>
              <Pressable onPress={() => setActiveThreadPostId(post.id)} style={styles.footerBtn}>
                <Text style={{ color: palette.muted, fontSize: 12, fontWeight: "700" }}>
                  💬 {post.replies?.length || 0}
                </Text>
              </Pressable>
              <Pressable onPress={() => shareWhatsApp(post)} style={styles.footerBtn}>
                <Text style={{ color: palette.muted, fontSize: 12, fontWeight: "700" }}>
                  ↗ {w("Share", "බෙදාගන්න")}
                </Text>
              </Pressable>
              <Pressable onPress={() => void toggleBookmark(post)} style={styles.footerBtn}>
                <Text style={{ color: post.bookmarked ? palette.warm : palette.muted, fontSize: 12, fontWeight: "700" }}>
                  {post.bookmarked ? "★" : "☆"} {w("Save", "සුරකින්න")}
                </Text>
              </Pressable>
            </View>
          </View>
        );
      })}

      {/* Cursor Pagination Load More / Error Retry / Clean End-of-Feed State */}
      {loadMoreError && nextCursor ? (
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.danger, alignItems: "center", gap: 8 }]}>
          <Text style={{ color: palette.danger, fontSize: 12.5, fontWeight: "700", textAlign: "center" }}>
            {loadMoreError}
          </Text>
          <Pressable
            onPress={() => void load(nextCursor, true, false, true)}
            style={[styles.loadMoreBtn, { borderColor: palette.primary, backgroundColor: palette.bgSoft, paddingHorizontal: 18 }]}
          >
            <Text style={{ color: palette.primary, fontWeight: "700", fontSize: 12 }}>
              {w("Retry loading", "නැවත උත්සාහ කරන්න")}
            </Text>
          </Pressable>
        </View>
      ) : hasMore && nextCursor ? (
        <Pressable
          disabled={loadingMore}
          onPress={() => void load(nextCursor, true)}
          style={[styles.loadMoreBtn, { borderColor: palette.border, backgroundColor: palette.card }]}
        >
          <Text style={{ color: palette.primary, fontWeight: "700", fontSize: 12.5 }}>
            {loadingMore ? w("Loading more posts…", "තවත් සටහන් පූරණය වෙමින්…") : w("Load more posts", "තවත් සටහන් බලන්න")}
          </Text>
        </Pressable>
      ) : !loading && posts.length > 0 ? (
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border, alignItems: "center", gap: 6 }]}>
          <Text style={{ color: palette.text, fontWeight: "800", fontSize: 13.5 }}>
            ✓ {w("You're all caught up!", "ඔබ සියල්ල කියවා අවසන්!")}
          </Text>
          <Text style={{ color: palette.muted, fontSize: 12, textAlign: "center", lineHeight: 18 }}>
            {w(
              "You've explored everything available for now. Check back soon for more discoveries.",
              "දැනට ඇති සියලුම සටහන් ඔබ නරඹා ඇත. තවත් නව සොයාගැනීම් සඳහා ළඟදීම නැවත පිවිසෙන්න.",
            )}
          </Text>
          <Pressable
            onPress={() => void load("0", false, true)}
            style={[styles.loadMoreBtn, { borderColor: palette.border, backgroundColor: palette.bgSoft, paddingHorizontal: 18, marginTop: 4 }]}
          >
            <Text style={{ color: palette.primary, fontWeight: "700", fontSize: 12 }}>
              ↻ {w("Refresh Feed", "පුවරුව යාවත්කාලීන කරන්න")}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <CommunityComposerModal
        visible={composerOpen}
        apiUrl={apiUrl}
        token={token}
        accountLogin={accountLogin}
        lang={lang}
        palette={palette}
        eligibleBatches={eligibleBatches}
        onClose={() => setComposerOpen(false)}
        onPublished={() => {
          setTab("latest");
          void load("0", false);
        }}
      />

      <PostThreadModal
        visible={activeThreadPostId !== null}
        post={posts.find((p) => p.id === activeThreadPostId) || null}
        apiUrl={apiUrl}
        token={token}
        lang={lang}
        palette={palette}
        dataSaver={dataSaver}
        onClose={() => setActiveThreadPostId(null)}
        onChanged={async () => {
          if (activeThreadPostId !== null) await refreshSinglePost(activeThreadPostId);
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 12, paddingBottom: 32 },
  card: { borderWidth: 1, borderRadius: 20, padding: 14 },
  sectionLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  top3Row: { flexDirection: "row", gap: 8, marginTop: 8 },
  top3Item: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 9, gap: 2 },
  composerRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  composerPill: { flex: 1, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13 },
  primaryPill: { borderRadius: 999 },
  tabsRow: { flexDirection: "row", gap: 8, paddingVertical: 2 },
  sortPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  newPostsPill: { alignSelf: "center", borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  cardTitle: { fontSize: 16, fontWeight: "800", lineHeight: 22 },
  mediaFrame: { marginTop: 10, borderWidth: 1, borderRadius: 14, overflow: "hidden", position: "relative" },
  photoImg: { width: "100%", height: 210 },
  videoBadge: {
    position: "absolute",
    bottom: 10,
    left: 10,
    backgroundColor: "rgba(2,6,23,0.82)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  whyBox: { borderWidth: 1, borderRadius: 12, padding: 10, marginTop: 8 },
  pollOption: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  footerBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  footerBtn: { paddingVertical: 4, paddingHorizontal: 8 },
  loadMoreBtn: { borderWidth: 1, borderRadius: 999, paddingVertical: 11, alignItems: "center" },
});
