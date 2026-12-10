import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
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
import { explainError, makeWords, type Lang } from "../i18n";
import { registerForMobileBatchPush } from "../pushClient";
import type { Palette } from "../theme";
import type { GroupItem, GroupMessagesData, NotificationItem, NotificationsData } from "../types";

export function MessagesScreen({
  apiUrl,
  token,
  deviceId,
  lang,
  palette,
  initialGroupId,
  initialNoticeId,
  onClearInitialGroup,
  onUnreadChange,
}: {
  apiUrl: string;
  token: string;
  deviceId: string;
  lang: Lang;
  palette: Palette;
  initialGroupId: number | null;
  initialNoticeId: number | null;
  onClearInitialGroup: () => void;
  onUnreadChange: (count: number) => void;
}) {
  const w = makeWords(lang);
  const [tab, setTab] = useState<"groups" | "notifications">("groups");
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [pushRegistered, setPushRegistered] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushNotice, setPushNotice] = useState("");
  const [activeGroup, setActiveGroup] = useState<GroupMessagesData | null>(null);
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const loadAll = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const [g, n] = await Promise.all([
        apiCall<{ groups: GroupItem[] }>(apiUrl, "groups-data", token),
        apiCall<NotificationsData>(apiUrl, "notifications", token),
      ]);
      setGroups(g.groups);
      setNotifications(n.items);
      setPushRegistered(Boolean(n.push_registered));
      onUnreadChange(n.unread);
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, token, lang, onUnreadChange]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Opening any group (including from a notification tap) ALWAYS rechecks server-side group membership!
  const openGroupVerified = useCallback(
    async (groupId: number, noticeId?: number | null) => {
      setError("");
      setActiveGroup(null);
      try {
        const query = noticeId
          ? `group-messages?group_id=${groupId}&notice=${noticeId}`
          : `group-messages?group_id=${groupId}`;
        const res = await apiCall<GroupMessagesData>(apiUrl, query, token);
        setActiveGroup(res);
        setTab("groups");
        if (noticeId) {
          void apiCall(apiUrl, "push-ack", token, { message_id: noticeId }).catch(() => {});
        }
      } catch (e) {
        setError(
          e instanceof Error && e.message === "denied"
            ? w(
                "Access revoked: your membership for this batch group is no longer active.",
                "ප්‍රවේශය ඉවත් කර ඇත: ඔබ මෙම කණ්ඩායමේ සාමාජිකයෙකු නොවේ.",
              )
            : explainError(e, lang),
        );
      }
    },
    [apiUrl, token, lang, w],
  );

  useEffect(() => {
    if (initialGroupId) {
      const gid = initialGroupId;
      const nid = initialNoticeId;
      onClearInitialGroup();
      void openGroupVerified(gid, nid);
    }
  }, [initialGroupId, initialNoticeId, onClearInitialGroup, openGroupVerified]);

  async function openNotification(n: NotificationItem) {
    try {
      await apiCall(apiUrl, "notifications-read", token, { id: n.id });
    } catch {
      // Non-fatal
    }
    if (n.group_id) {
      await openGroupVerified(n.group_id, n.message_id);
    }
    await loadAll();
  }

  async function togglePushOptIn() {
    if (pushBusy) return;
    setPushBusy(true);
    setPushNotice("");
    setError("");
    const platform = Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web";
    const dev = deviceId || `mob_${platform}_local`;
    try {
      if (pushRegistered) {
        await apiCall(apiUrl, "push-unsubscribe", token, { device_id: dev });
        setPushRegistered(false);
        setPushNotice(
          w(
            "Device push alerts turned off. In-app notices remain available here.",
            "මෙම දුරකථනයේ push දැනුම්දීම් අක්‍රිය කළා. ඇප් තුළ දැනුම්දීම් දිගටම ලැබේ.",
          ),
        );
      } else {
        const reg = await registerForMobileBatchPush(dev);
        if (!reg.granted) {
          setPushNotice(
            w(
              "Phone notification permission was declined. You can still read all batch announcements right here in the app.",
              "දුරකථන දැනුම්දීම් අවසරය ප්‍රතික්ෂේප විය. සියලු කණ්ඩායම් නිවේදන ඇප් තුළ මෙහි කියවිය හැක.",
            ),
          );
          return;
        }
        await apiCall(apiUrl, "push-subscribe", token, {
          endpoint: reg.endpoint,
          platform: reg.platform,
          device_id: dev,
        });
        setPushRegistered(true);
        setPushNotice(
          reg.isRealExpoToken
            ? w(
                "Expo push alerts enabled for this phone (neutral lock-screen text; auto-cleared on logout).",
                "මෙම දුරකථනය සඳහා Expo push දැනුම්දීම් සක්‍රිය කළා (පිටවීමේදී ඉවත් වේ).",
              )
            : w(
                "Batch alerts registered in local mode (install an EAS dev build with FCM/APNs for locked-screen background push).",
                "කණ්ඩායම් දැනුම්දීම් දේශීය මාදිලියේ ලියාපදිංචි කළා.",
              ),
        );
      }
      await loadAll();
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setPushBusy(false);
    }
  }

  async function toggleMuteActiveGroup() {
    if (!activeGroup) return;
    setError("");
    try {
      await apiCall(apiUrl, "group-mute", token, {
        group_id: activeGroup.group.id,
        muted: !activeGroup.group.muted,
      });
      await openGroupVerified(activeGroup.group.id, activeGroup.highlighted_notice_id);
      await loadAll();
    } catch (e) {
      setError(explainError(e, lang));
    }
  }

  async function sendGroupMessage() {
    if (!activeGroup || !reply.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      await apiCall(apiUrl, "group-send", token, {
        group_id: activeGroup.group.id,
        body: reply.trim(),
      });
      setReply("");
      await openGroupVerified(activeGroup.group.id);
    } catch (e) {
      setError(explainError(e, lang));
    } finally {
      setSending(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bg }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadAll} tintColor={palette.primary} />}
    >
      <Text style={[styles.eyebrow, { color: palette.primary }]}>
        {w("ANNOUNCEMENTS & NOTIFICATIONS", "නිවේදන සහ දැනුම්දීම්")}
      </Text>

      <View style={styles.tabRow}>
        {(
          [
            ["groups", w("Batch groups", "කණ්ඩායම්")],
            ["notifications", w("Notifications", "දැනුම්දීම්")],
          ] as const
        ).map(([id, label]) => (
          <Pressable
            key={id}
            onPress={() => {
              setTab(id);
              setActiveGroup(null);
            }}
            style={[
              styles.pill,
              {
                backgroundColor: tab === id ? palette.primary : palette.card,
                borderColor: tab === id ? palette.primary : palette.border,
              },
            ]}
          >
            <Text style={{ color: tab === id ? palette.primaryText : palette.text, fontWeight: "700", fontSize: 12.5 }}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {error ? (
        <View style={[styles.alert, { borderColor: palette.danger, backgroundColor: palette.card }]}>
          <Text style={{ color: palette.danger, fontSize: 13, fontWeight: "700" }}>{error}</Text>
        </View>
      ) : null}

      {loading && !groups.length && !notifications.length ? (
        <ActivityIndicator color={palette.primary} style={{ marginTop: 20 }} />
      ) : null}

      {tab === "notifications" ? (
        <View style={{ gap: 10 }}>
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border, gap: 8 }]}>
            <View style={styles.rowBetween}>
              <Text style={{ color: palette.text, fontWeight: "800", fontSize: 13.5, flex: 1 }}>
                {w("Batch push alerts on this phone", "මෙම දුරකථනයේ කණ්ඩායම් දැනුම්දීම්")}
              </Text>
              <Pressable
                disabled={pushBusy}
                onPress={togglePushOptIn}
                style={[
                  styles.pill,
                  {
                    backgroundColor: pushRegistered ? palette.pillBg : palette.primary,
                    borderColor: palette.primary,
                  },
                ]}
              >
                <Text
                  style={{
                    color: pushRegistered ? palette.primary : palette.primaryText,
                    fontWeight: "800",
                    fontSize: 11.5,
                  }}
                >
                  {pushBusy
                    ? w("Saving…", "සුරැකෙමින්…")
                    : pushRegistered
                      ? w("Turn off", "අක්‍රිය කරන්න")
                      : w("Enable alerts", "සක්‍රිය කරන්න")}
                </Text>
              </Pressable>
            </View>
            <Text style={{ color: palette.muted, fontSize: 11.5 }}>
              {w(
                "Lock-screen alerts stay neutral for privacy and clear automatically when you log out. In-app notices remain available below even if push is off.",
                "තිරයේ දිස්වන දැනුම්දීම් පෞද්ගලිකත්වය සඳහා සාමාන්‍ය වචනවලින් පෙන්වයි. Push අක්‍රිය කළත් ඇප් තුළ දැනුම්දීම් මෙහි ලැබේ.",
              )}
            </Text>
            {pushNotice ? (
              <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: "700" }}>{pushNotice}</Text>
            ) : null}
          </View>

          {!notifications.length && (
            <Text style={{ color: palette.muted, fontSize: 13 }}>
              {w("No notifications yet.", "තවම දැනුම්දීම් නැත.")}
            </Text>
          )}
          {notifications.map((n) => (
            <Pressable
              key={n.id}
              onPress={() => openNotification(n)}
              style={[
                styles.card,
                {
                  backgroundColor: palette.card,
                  borderColor: n.read ? palette.border : palette.primary,
                },
              ]}
            >
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                <AcademyAvatar size={28} borderColor={palette.border} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontWeight: "700", fontSize: 14 }}>{n.title}</Text>
                  <Text style={{ color: palette.muted, fontSize: 13, marginTop: 4 }}>{n.body}</Text>
                </View>
              </View>
              {n.group_id ? (
                <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: "700", marginTop: 6 }}>
                  {w("Open batch group (rechecks membership) →", "කණ්ඩායම විවෘත කරන්න →")}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      ) : activeGroup ? (
        <View style={{ gap: 10 }}>
          <Pressable
            onPress={() => setActiveGroup(null)}
            style={[styles.pill, { backgroundColor: palette.card, borderColor: palette.border, alignSelf: "flex-start" }]}
          >
            <Text style={{ color: palette.primary, fontWeight: "700", fontSize: 12 }}>
              ← {w("All groups", "සියලු කණ්ඩායම්")}
            </Text>
          </Pressable>

          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.rowBetween}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                {activeGroup.group.mode === "announcement" ? (
                  <AcademyAvatar size={34} borderColor={palette.border} />
                ) : null}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontWeight: "800", fontSize: 17 }}>
                    {activeGroup.group.name}
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 12, marginTop: 2 }}>
                    {activeGroup.group.batch_title} ·{" "}
                    {activeGroup.group.mode === "announcement"
                      ? w("Announcement only", "නිවේදන පමණයි")
                      : w("Discussion", "සාකච්ඡා")}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={toggleMuteActiveGroup}
                style={[styles.pill, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
              >
                <Text style={{ color: palette.text, fontWeight: "700", fontSize: 11.5 }}>
                  {activeGroup.group.muted ? `🔔 ${w("Unmute", "සක්‍රිය")}` : `🔕 ${w("Mute", "නිහඬ")}`}
                </Text>
              </Pressable>
            </View>
          </View>

          {activeGroup.pinned.map((p) => {
            const focused = activeGroup.highlighted_notice_id === p.id;
            return (
              <View
                key={`pin-${p.id}`}
                style={[
                  styles.card,
                  {
                    backgroundColor: focused ? palette.pillBg : palette.bgSoft,
                    borderColor: focused ? palette.primary : palette.warm,
                    borderWidth: focused ? 2 : 1,
                  },
                ]}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <AcademyAvatar size={22} borderColor={palette.border} />
                  <Text style={{ color: focused ? palette.primary : palette.warm, fontSize: 11, fontWeight: "800", flex: 1 }}>
                    {focused ? w("OPENED PINNED NOTICE", "විවෘත කළ විශේෂ නිවේදනය") : w("PINNED NOTICE", "විශේෂ නිවේදනය")} ·{" "}
                    {p.author_name}
                  </Text>
                </View>
                <Text style={{ color: palette.text, fontSize: 14, marginTop: 4 }}>{p.body}</Text>
              </View>
            );
          })}

          {activeGroup.messages.map((m) => (
            <View key={m.id} style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: "700" }}>{m.author_name}</Text>
              <Text style={{ color: palette.text, fontSize: 14, marginTop: 4 }}>{m.body}</Text>
            </View>
          ))}

          {activeGroup.group.can_post && (
            <View style={styles.composerRow}>
              <TextInput
                value={reply}
                onChangeText={setReply}
                placeholder={w("Write a message…", "පණිවිඩයක් ලියන්න…")}
                placeholderTextColor={palette.muted}
                style={[
                  styles.input,
                  { backgroundColor: palette.inputBg, borderColor: palette.border, color: palette.text },
                ]}
              />
              <Pressable
                disabled={sending || !reply.trim()}
                onPress={sendGroupMessage}
                style={[styles.pill, { backgroundColor: palette.primary, borderColor: palette.primary }]}
              >
                <Text style={{ color: palette.primaryText, fontWeight: "800", fontSize: 13 }}>
                  {w("Send", "යවන්න")}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {!groups.length && (
            <Text style={{ color: palette.muted, fontSize: 13 }}>
              {w("No active batch groups yet.", "තවම සක්‍රිය කණ්ඩායම් නැත.")}
            </Text>
          )}
          {groups.map((g) => (
            <Pressable
              key={g.id}
              onPress={() => openGroupVerified(g.id)}
              style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
            >
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                  {g.mode === "announcement" ? <AcademyAvatar size={26} borderColor={palette.border} /> : null}
                  <Text style={{ color: palette.text, fontWeight: "800", fontSize: 15, flex: 1 }}>{g.name}</Text>
                </View>
                {g.unread_count > 0 && (
                  <View style={[styles.badge, { backgroundColor: palette.primary }]}>
                    <Text style={{ color: palette.primaryText, fontWeight: "800", fontSize: 11 }}>
                      {g.unread_count}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={{ color: palette.muted, fontSize: 12, marginTop: 3 }}>
                {g.batch_title} · {g.mode}
              </Text>
              {g.last_message ? (
                <Text style={{ color: palette.text, fontSize: 13, marginTop: 6 }} numberOfLines={2}>
                  {g.last_message}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 100, gap: 12 },
  eyebrow: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  tabRow: { flexDirection: "row", gap: 8 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  card: { borderWidth: 1, borderRadius: 18, padding: 14 },
  alert: { borderWidth: 1, borderRadius: 14, padding: 12 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  composerRow: { flexDirection: "row", gap: 8, alignItems: "center", marginTop: 6 },
  input: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
});
