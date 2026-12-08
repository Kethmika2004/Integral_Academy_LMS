import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiCall } from "../api";
import { explainError, makeWords, type Lang } from "../i18n";
import type { Palette } from "../theme";
import type { GroupItem, GroupMessagesData, NotificationItem, NotificationsData } from "../types";

export function MessagesScreen({
  apiUrl,
  token,
  lang,
  palette,
  initialGroupId,
  onClearInitialGroup,
  onUnreadChange,
}: {
  apiUrl: string;
  token: string;
  lang: Lang;
  palette: Palette;
  initialGroupId: number | null;
  onClearInitialGroup: () => void;
  onUnreadChange: (count: number) => void;
}) {
  const w = makeWords(lang);
  const [tab, setTab] = useState<"groups" | "notifications">("groups");
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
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
    async (groupId: number) => {
      setError("");
      setActiveGroup(null);
      try {
        const res = await apiCall<GroupMessagesData>(apiUrl, `group-messages?group_id=${groupId}`, token);
        setActiveGroup(res);
        setTab("groups");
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
      onClearInitialGroup();
      void openGroupVerified(gid);
    }
  }, [initialGroupId, onClearInitialGroup, openGroupVerified]);

  async function openNotification(n: NotificationItem) {
    try {
      await apiCall(apiUrl, "notifications-read", token, { id: n.id });
    } catch {
      // Non-fatal
    }
    if (n.group_id) {
      await openGroupVerified(n.group_id);
    }
    await loadAll();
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
              <Text style={{ color: palette.text, fontWeight: "700", fontSize: 14 }}>{n.title}</Text>
              <Text style={{ color: palette.muted, fontSize: 13, marginTop: 4 }}>{n.body}</Text>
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

          {activeGroup.pinned.map((p) => (
            <View key={`pin-${p.id}`} style={[styles.card, { backgroundColor: palette.bgSoft, borderColor: palette.warm }]}>
              <Text style={{ color: palette.warm, fontSize: 11, fontWeight: "800" }}>
                {w("PINNED NOTICE", "විශේෂ නිවේදනය")} · {p.author_name}
              </Text>
              <Text style={{ color: palette.text, fontSize: 14, marginTop: 4 }}>{p.body}</Text>
            </View>
          ))}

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
                <Text style={{ color: palette.text, fontWeight: "800", fontSize: 15, flex: 1 }}>{g.name}</Text>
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
