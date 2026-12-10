import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Linking from "expo-linking";
import { apiCall, defaultApiBaseUrl } from "./src/api";
import { TutorModal } from "./src/components/TutorModal";
import { makeWords, type Lang } from "./src/i18n";
import { subscribeMobileNotificationTaps, subscribeMobilePushTokenChanges } from "./src/pushClient";
import { ClassesScreen } from "./src/screens/ClassesScreen";
import { FeedScreen } from "./src/screens/FeedScreen";
import { LoginScreen } from "./src/screens/LoginScreen";
import { MessagesScreen } from "./src/screens/MessagesScreen";
import { PapersScreen } from "./src/screens/PapersScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import {
  clearSessionToken,
  loadApiBaseUrl,
  loadOrCreateDeviceId,
  loadSessionToken,
  saveApiBaseUrl,
  saveSessionToken,
} from "./src/storage";
import { getPalette, type ThemeMode } from "./src/theme";
import type { Account, Brand, NotificationsData } from "./src/types";

type TabId = "feed" | "classes" | "papers" | "messages" | "profile";

function parseDeepLink(url: string | null): {
  paperId?: number;
  groupId?: number;
  noticeId?: number;
  authIntent?: { mode: "verify" | "reset"; token: string };
} {
  if (!url) return {};
  const paperMatch = url.match(/papers\/(\d+)/i);
  if (paperMatch) return { paperId: Number(paperMatch[1]) };
  const noticeMatch = url.match(/[?&]notice=(\d+)/i);
  const parsedNotice = noticeMatch ? Number(noticeMatch[1]) : undefined;
  const groupMatch = url.match(/messages\/(\d+)/i) || url.match(/messages\?[^#]*group=(\d+)/i);
  if (groupMatch) {
    return {
      groupId: Number(groupMatch[1]),
      ...(parsedNotice ? { noticeId: parsedNotice } : {}),
    };
  }
  const authMatch = url.match(/\/(verify|reset)(?:[#?].*?(?:token=)?([^&\s]+))?/i);
  if (authMatch) {
    const mode = authMatch[1].toLowerCase() as "verify" | "reset";
    const hashIdx = url.indexOf("#");
    const token =
      hashIdx >= 0 && hashIdx < url.length - 1
        ? url.slice(hashIdx + 1).trim()
        : authMatch[2]
          ? decodeURIComponent(authMatch[2])
          : "";
    return { authIntent: { mode, token } };
  }
  return {};
}

export default function App() {
  const [lang, setLang] = useState<Lang>("en");
  const [themeMode, setThemeMode] = useState<ThemeMode>("dark");
  const [apiUrl, setApiUrl] = useState<string>(defaultApiBaseUrl());
  const [brand, setBrand] = useState<Brand>({
    name: "Integral Academy",
    tagline: "Learn Maths with Passion",
  });
  const [booting, setBooting] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [tab, setTab] = useState<TabId>("feed");
  const [unreadCount, setUnreadCount] = useState(0);
  const [deepLinkPaperId, setDeepLinkPaperId] = useState<number | null>(null);
  const [initialGroupId, setInitialGroupId] = useState<number | null>(null);
  const [initialNoticeId, setInitialNoticeId] = useState<number | null>(null);
  const [deviceId, setDeviceId] = useState<string>("");
  const [authIntent, setAuthIntent] = useState<{ mode: "verify" | "reset"; token: string } | null>(null);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorCtx, setTutorCtx] = useState<{ contextKey: string; postId: number | null; title: string }>({
    contextKey: "velocity-challenge",
    postId: null,
    title: "Velocity challenge: v(t) = 2 − t",
  });

  const palette = getPalette(themeMode);
  const w = makeWords(lang);

  // 1. Restore API URL, Brand, and hardware-backed SecureStore session on launch
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const savedUrl = (await loadApiBaseUrl()) || defaultApiBaseUrl();
        if (active) setApiUrl(savedUrl);
        const devId = await loadOrCreateDeviceId();
        if (active) setDeviceId(devId);

        try {
          const b = await apiCall<Brand>(savedUrl, "brand", null);
          if (active && b?.name) setBrand(b);
        } catch {
          // Offline / default brand fallback
        }

        const savedToken = await loadSessionToken();
        if (savedToken) {
          try {
            const me = await apiCall<Account>(savedUrl, "me", savedToken);
            if (active && me?.login) {
              setToken(savedToken);
              setAccount(me);
            } else {
              await clearSessionToken();
            }
          } catch {
            await clearSessionToken();
          }
        }
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // 2. Listen for copied deep links (e.g. integralacademy://papers/12)
  useEffect(() => {
    function handleUrl(url: string | null) {
      if (!url) return;
      const parsed = parseDeepLink(url);
      if (parsed.paperId) {
        setDeepLinkPaperId(parsed.paperId);
        setTab("papers");
      } else if (parsed.groupId) {
        setInitialGroupId(parsed.groupId);
        setInitialNoticeId(parsed.noticeId ?? null);
        setTab("messages");
      } else if (parsed.authIntent) {
        setAuthIntent(parsed.authIntent);
      } else {
        setDeepLinkPaperId(null);
        setInitialGroupId(null);
        setInitialNoticeId(null);
        setTab("feed");
      }
    }
    void Linking.getInitialURL().then(handleUrl);
    const sub = Linking.addEventListener("url", (ev) => handleUrl(ev.url));
    const unsubTap = subscribeMobileNotificationTaps((target) => {
      setInitialGroupId(target.groupId);
      setInitialNoticeId(target.noticeId ?? null);
      setTab("messages");
      if (token && (target.jobId || target.noticeId)) {
        void apiCall(apiUrl, "push-ack", token, {
          ...(target.jobId ? { job_id: target.jobId } : {}),
          ...(target.noticeId ? { message_id: target.noticeId } : {}),
        }).catch(() => {});
      }
    });
    return () => {
      sub.remove();
      unsubTap();
    };
  }, [apiUrl, token]);

  // 2b. Re-register Expo push token automatically if the OS rotates it while signed in
  useEffect(() => {
    if (!token || !deviceId) return;
    return subscribeMobilePushTokenChanges((freshToken) => {
      if (!freshToken.startsWith("ExponentPushToken[") && !freshToken.startsWith("ExpoPushToken[")) {
        return;
      }
      void apiCall(apiUrl, "push-subscribe", token, {
        endpoint: freshToken,
        platform: Platform.OS === "ios" ? "ios" : "android",
        device_id: deviceId,
      }).catch(() => {});
    });
  }, [apiUrl, token, deviceId]);

  // 3. Poll notification bell count while authenticated
  useEffect(() => {
    if (!token) return;
    let active = true;
    const poll = async () => {
      try {
        const n = await apiCall<NotificationsData>(apiUrl, "notifications", token);
        if (active) setUnreadCount(n.unread);
      } catch {
        // Ignore transient network drops
      }
    };
    void poll();
    const timer = setInterval(poll, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [apiUrl, token]);

  const handleChangeApiUrl = useCallback((next: string) => {
    const clean = next.trim().replace(/\/+$/, "");
    setApiUrl(clean);
    void saveApiBaseUrl(clean);
  }, []);

  const handleAuthenticated = useCallback(async (newToken: string, acc: Account) => {
    await saveSessionToken(newToken);
    setToken(newToken);
    setAccount(acc);
    if (!deepLinkPaperId && !initialGroupId) {
      setTab("feed");
    }
  }, [deepLinkPaperId, initialGroupId]);

  const handleLogout = useCallback(async () => {
    if (token) {
      try {
        await apiCall(apiUrl, "logout", token, { device_id: deviceId });
      } catch {
        // Always wipe local secure storage even if offline
      }
    }
    await clearSessionToken();
    setToken(null);
    setAccount(null);
    setUnreadCount(0);
    setDeepLinkPaperId(null);
    setInitialGroupId(null);
    setInitialNoticeId(null);
    setTab("feed");
    setTutorOpen(false);
  }, [apiUrl, token, deviceId]);

  if (booting) {
    return (
      <SafeAreaProvider>
        <View style={[styles.center, { backgroundColor: palette.bg }]}>
          <StatusBar style={themeMode === "dark" ? "light" : "dark"} />
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      </SafeAreaProvider>
    );
  }

  if (!token || !account) {
    return (
      <SafeAreaProvider>
        <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: palette.bg }}>
          <StatusBar style={themeMode === "dark" ? "light" : "dark"} />
          <LoginScreen
            brand={brand}
            apiUrl={apiUrl}
            onChangeApiUrl={handleChangeApiUrl}
            lang={lang}
            onToggleLang={() => setLang((l) => (l === "en" ? "si" : "en"))}
            themeMode={themeMode}
            onToggleTheme={() => setThemeMode((t) => (t === "dark" ? "light" : "dark"))}
            palette={palette}
            onAuthenticated={handleAuthenticated}
            authIntent={authIntent}
            onClearAuthIntent={() => setAuthIntent(null)}
          />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: palette.bg }}>
        <StatusBar style={themeMode === "dark" ? "light" : "dark"} />

      {/* Top Header with Brand + Notification Bell + Language */}
      <View style={[styles.header, { backgroundColor: palette.card, borderBottomColor: palette.border }]}>
        <View style={styles.brandRow}>
          <View style={[styles.logoBadge, { backgroundColor: palette.primary }]}>
            <Text style={{ color: palette.primaryText, fontWeight: "900", fontSize: 16 }}>∫</Text>
          </View>
          <View>
            <Text style={{ color: palette.text, fontWeight: "800", fontSize: 15 }}>{brand.name}</Text>
            <Text style={{ color: palette.muted, fontSize: 10.5 }}>{account.login}</Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => setTab("messages")}
            style={[styles.pillBtn, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
          >
            <Text style={{ color: palette.text, fontSize: 12, fontWeight: "700" }}>
              🔔 {unreadCount > 0 ? unreadCount : ""}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setLang((l) => (l === "en" ? "si" : "en"))}
            style={[styles.pillBtn, { backgroundColor: palette.pillBg, borderColor: palette.border }]}
          >
            <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: "700" }}>
              {lang === "en" ? "සිං" : "EN"}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Active Screen */}
      <View style={{ flex: 1 }}>
        {tab === "feed" && (
          <FeedScreen
            apiUrl={apiUrl}
            token={token}
            accountLogin={account.login}
            lang={lang}
            palette={palette}
            onAskTutor={(ctx) => {
              setTutorCtx({ contextKey: ctx.contextKey, postId: ctx.postId ?? null, title: ctx.title });
              setTutorOpen(true);
            }}
          />
        )}
        {tab === "classes" && (
          <ClassesScreen apiUrl={apiUrl} token={token} lang={lang} palette={palette} />
        )}
        {tab === "papers" && (
          <PapersScreen
            apiUrl={apiUrl}
            token={token}
            lang={lang}
            palette={palette}
            deepLinkPaperId={deepLinkPaperId}
            onClearDeepLink={() => setDeepLinkPaperId(null)}
            onGoFeed={() => setTab("feed")}
            onGoProfile={() => setTab("profile")}
          />
        )}
        {tab === "messages" && (
          <MessagesScreen
            apiUrl={apiUrl}
            token={token}
            deviceId={deviceId}
            lang={lang}
            palette={palette}
            initialGroupId={initialGroupId}
            initialNoticeId={initialNoticeId}
            onClearInitialGroup={() => {
              setInitialGroupId(null);
              setInitialNoticeId(null);
            }}
            onUnreadChange={setUnreadCount}
          />
        )}
        {tab === "profile" && (
          <ProfileScreen
            apiUrl={apiUrl}
            token={token}
            account={account}
            lang={lang}
            onToggleLang={() => setLang((l) => (l === "en" ? "si" : "en"))}
            themeMode={themeMode}
            onToggleTheme={() => setThemeMode((t) => (t === "dark" ? "light" : "dark"))}
            palette={palette}
            onLogout={handleLogout}
          />
        )}
      </View>

      {/* Floating Compact Local-Demo Tutor Launcher */}
      <Pressable
        onPress={() => setTutorOpen(true)}
        style={[styles.fab, { backgroundColor: palette.primary }]}
      >
        <Text style={{ color: palette.primaryText, fontWeight: "800", fontSize: 12.5 }}>
          ✦ {w("Tutor", "ගුරුවරයා")}
        </Text>
      </Pressable>

      {/* Bottom Tab Bar */}
      <View style={[styles.tabBar, { backgroundColor: palette.card, borderTopColor: palette.border }]}>
        {(
          [
            ["feed", w("Feed", "පුවරු")],
            ["classes", w("Classes", "පන්ති")],
            ["papers", w("Papers", "පත්‍ර")],
            ["messages", w("Notices", "නිවේදන")],
            ["profile", w("Profile", "පැතිකඩ")],
          ] as const
        ).map(([id, label]) => {
          const active = tab === id;
          return (
            <Pressable key={id} onPress={() => setTab(id)} style={styles.tabBtn}>
              <Text
                style={{
                  color: active ? palette.primary : palette.muted,
                  fontWeight: active ? "800" : "600",
                  fontSize: 12,
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <TutorModal
        visible={tutorOpen}
        onClose={() => setTutorOpen(false)}
        apiUrl={apiUrl}
        token={token}
        lang={lang}
        palette={palette}
        contextKey={tutorCtx.contextKey}
        postId={tutorCtx.postId}
        problemTitle={tutorCtx.title}
      />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoBadge: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  headerActions: { flexDirection: "row", gap: 8 },
  pillBtn: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  fab: {
    position: "absolute",
    right: 16,
    bottom: 72,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 11,
    elevation: 6,
  },
  tabBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  tabBtn: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 4 },
});
