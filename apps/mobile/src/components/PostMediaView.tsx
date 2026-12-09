import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { fetchPostMediaDataUri } from "../api";
import { explainError, makeWords, type Lang } from "../i18n";
import type { Palette } from "../theme";
import type { CommunityPost } from "../types";

export function PostMediaView({
  post,
  apiUrl,
  token,
  lang,
  palette,
  dataSaver = true,
}: {
  post: CommunityPost;
  apiUrl: string;
  token: string;
  lang: Lang;
  palette: Palette;
  dataSaver?: boolean;
}) {
  const w = makeWords(lang);
  const isVideo = Boolean(post.media_mime?.startsWith("video/") || post.kind === "video");
  const [armed, setArmed] = useState(!isVideo || !dataSaver);
  const [reloadTick, setReloadTick] = useState(0);
  const [dataUri, setDataUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setDataUri(null);
    setError("");
    setArmed(!isVideo || !dataSaver);
  }, [post.id, isVideo, dataSaver]);

  useEffect(() => {
    if (!post.has_media || !armed) return;
    let active = true;
    setLoading(true);
    setError("");
    void fetchPostMediaDataUri(apiUrl, post.id, "media", token)
      .then((res) => {
        if (active) setDataUri(res.dataUri);
      })
      .catch((e) => {
        if (active) setError(explainError(e, lang));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiUrl, post.id, post.has_media, token, armed, lang, reloadTick]);

  if (!post.has_media) return null;

  const sizeMb = Math.max(0.01, (post.media_size || 0) / (1024 * 1024)).toFixed(2);

  if (post.media_status === "processing") {
    return (
      <View style={[styles.box, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}>
        <Text style={{ color: palette.muted, fontSize: 12 }}>
          {w("Video is processing privately…", "වීඩියෝව පෞද්ගලිකව සැකසෙමින්…")}
        </Text>
      </View>
    );
  }

  if (isVideo && !armed) {
    return (
      <View style={[styles.box, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}>
        <Text style={{ color: palette.text, fontSize: 12.5, fontWeight: "700" }}>
          {w("Data saver active", "දත්ත ඉතිරි කිරීම සක්‍රියයි")} · {sizeMb} MB
          {post.video_duration_sec ? ` · ${post.video_duration_sec}s` : ""}
        </Text>
        <Pressable
          onPress={() => setArmed(true)}
          style={[styles.loadBtn, { backgroundColor: palette.primary }]}
        >
          <Text style={{ color: palette.primaryText, fontSize: 12, fontWeight: "800" }}>
            ▶ {w("Load & play short video", "කෙටි වීඩියෝව පූරණය කර වාදනය කරන්න")}
          </Text>
        </Pressable>
      </View>
    );
  }

  if (loading && !dataUri) {
    return (
      <View style={[styles.box, { backgroundColor: palette.bgSoft, borderColor: palette.border }]}>
        <ActivityIndicator color={palette.primary} />
        <Text style={{ color: palette.muted, fontSize: 11.5, marginTop: 6 }}>
          {isVideo
            ? w(`Loading private video (${sizeMb} MB)…`, `පෞද්ගලික වීඩියෝව පූරණය වෙමින් (${sizeMb} MB)…`)
            : w("Loading attachment…", "අමුණා ඇති රූපය පූරණය වෙමින්…")}
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.box, { backgroundColor: palette.bgSoft, borderColor: palette.danger }]}>
        <Text style={{ color: palette.danger, fontSize: 12 }}>{error}</Text>
        <Pressable
          onPress={() => setReloadTick((t) => t + 1)}
          style={[styles.loadBtn, { backgroundColor: palette.primary }]}
        >
          <Text style={{ color: palette.primaryText, fontSize: 12, fontWeight: "800" }}>
            ↻ {w("Retry", "නැවත උත්සාහ කරන්න")}
          </Text>
        </Pressable>
      </View>
    );
  }

  if (!dataUri) return null;

  if (isVideo) {
    if (Platform.OS === "web") {
      return (
        <View style={[styles.box, { backgroundColor: "#000", borderColor: palette.border }]}>
          <Text style={{ color: "#EAF2FF", fontSize: 12 }}>
            {w("Short video ready", "කෙටි වීඩියෝව සූදානම්")} ({sizeMb} MB)
          </Text>
        </View>
      );
    }
    const videoHtml = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"/>
      <style>html,body{margin:0;padding:0;width:100%;height:100%;background:#000;display:flex;align-items:center;justify-content:center}
      video{width:100%;height:100%;object-fit:contain;background:#000}</style></head>
      <body><video controls playsinline preload="metadata" src=${JSON.stringify(dataUri)}></video></body></html>`;
    return (
      <View style={[styles.videoWrap, { borderColor: palette.border }]}>
        <WebView
          source={{ html: videoHtml }}
          originWhitelist={["*"]}
          allowsInlineMediaPlayback
          allowsFullscreenVideo
          cacheEnabled={false}
          incognito
          style={{ flex: 1, backgroundColor: "#000" }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.imgWrap, { borderColor: palette.border, backgroundColor: palette.bgSoft }]}>
      <Image source={{ uri: dataUri }} style={styles.img} resizeMode="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    gap: 8,
  },
  loadBtn: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  imgWrap: {
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 14,
    overflow: "hidden",
    height: 220,
  },
  img: {
    width: "100%",
    height: "100%",
  },
  videoWrap: {
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 14,
    overflow: "hidden",
    aspectRatio: 16 / 9,
    backgroundColor: "#000",
  },
});
