import React, { useMemo, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { makeWords, type Lang } from "../i18n";
import type { Palette } from "../theme";
import { youtubeErrorText } from "../youtube";

export function YouTubeLessonPlayer(props: {
  videoId: string;
  title: string;
  lang: Lang;
  palette: Palette;
  onClose?: () => void;
}) {
  return <YouTubeLessonPlayerInner key={props.videoId} {...props} />;
}

function YouTubeLessonPlayerInner({
  videoId,
  title,
  lang,
  palette,
  onClose,
}: {
  videoId: string;
  title: string;
  lang: Lang;
  palette: Palette;
  onClose?: () => void;
}) {
  const w = makeWords(lang);
  const webViewRef = useRef<WebView | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "playing" | "paused" | "ended" | "error">("loading");
  const [errorCode, setErrorCode] = useState<number | null>(null);

  const playerHtml = useMemo(() => {
    const safeId = JSON.stringify(videoId);
    const safeTitle = JSON.stringify(title);
    return `<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
  <style>
    html,body{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden;}
    #player{position:absolute;inset:0;width:100%;height:100%;}
  </style>
</head>
<body>
  <div id="player" aria-label=${safeTitle}></div>
  <script>
    var player = null;
    function post(msg){
      try { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(msg)); } catch(e){}
    }
    function onYouTubeIframeAPIReady(){
      player = new YT.Player('player', {
        width: '100%',
        height: '100%',
        videoId: ${safeId},
        playerVars: {
          rel: 0,
          playsinline: 1,
          fs: 1,
          controls: 1,
          enablejsapi: 1,
          origin: 'https://www.youtube.com'
        },
        events: {
          onReady: function(){ post({ type: 'ready' }); },
          onStateChange: function(ev){
            var t = 0;
            try { t = player.getCurrentTime ? player.getCurrentTime() : 0; } catch(e){}
            post({ type: 'state', data: ev.data, currentTime: t });
          },
          onError: function(ev){ post({ type: 'error', code: ev.data }); }
        }
      });
    }
    window.__iaTogglePlay = function(){
      if (!player || !player.getPlayerState) return;
      if (player.getPlayerState() === 1) player.pauseVideo();
      else player.playVideo();
    };
    var tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.onerror = function(){ post({ type: 'error', code: 2 }); };
    document.head.appendChild(tag);
  </script>
</body>
</html>`;
  }, [videoId, title]);

  const statusText =
    state === "playing"
      ? w("Playing", "වාදනය වෙමින්")
      : state === "paused"
        ? w("Paused", "නවතා ඇත")
        : state === "ended"
          ? w("Finished", "අවසන්")
          : state === "error"
            ? w("Unavailable", "ලබාගත නොහැක")
            : state === "ready"
              ? w("Ready", "සූදානම්")
              : w("Loading…", "පූරණය වෙමින්…");

  return (
    <View style={[styles.wrap, { backgroundColor: palette.card, borderColor: palette.border }]}>
      <View style={styles.topRow}>
        <View style={[styles.pill, { backgroundColor: palette.pillBg }]}>
          <Text style={{ color: palette.primary, fontSize: 11.5, fontWeight: "700" }}>
            {w("In-lesson recording", "පාඩම තුළ පටිගත කිරීම")} · {statusText}
          </Text>
        </View>
        <View style={styles.actions}>
          {Platform.OS !== "web" && state !== "error" && (
            <Pressable
              onPress={() => webViewRef.current?.injectJavaScript("window.__iaTogglePlay && window.__iaTogglePlay(); true;")}
              style={[styles.ctrlBtn, { borderColor: palette.border, backgroundColor: palette.bgSoft }]}
            >
              <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: "700" }}>
                {state === "playing" ? w("Pause", "නවතන්න") : w("Play", "වාදනය")}
              </Text>
            </Pressable>
          )}
          {onClose && (
            <Pressable
              onPress={onClose}
              style={[styles.ctrlBtn, { borderColor: palette.border, backgroundColor: palette.bgSoft }]}
            >
              <Text style={{ color: palette.text, fontSize: 11.5, fontWeight: "700" }}>
                {w("Hide player", "සඟවන්න")}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {errorCode !== null ? (
        <View style={[styles.errBox, { borderColor: palette.danger, backgroundColor: palette.bgSoft }]}>
          <Text style={{ color: palette.danger, fontSize: 13, lineHeight: 19, fontWeight: "600" }}>
            {youtubeErrorText(errorCode, lang)}
          </Text>
        </View>
      ) : Platform.OS === "web" ? (
        <View style={styles.playerBox}>
          {/* Web preview fallback iframe */}
          <Text style={{ color: "#EAF2FF", padding: 14, fontSize: 12 }}>
            YouTube Embed Player ({videoId})
          </Text>
        </View>
      ) : (
        <View style={styles.playerBox}>
          <WebView
            ref={webViewRef}
            source={{ html: playerHtml, baseUrl: "https://www.youtube.com" }}
            originWhitelist={["*"]}
            javaScriptEnabled
            domStorageEnabled
            allowsFullscreenVideo
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            setSupportMultipleWindows={false}
            style={{ flex: 1, backgroundColor: "#000" }}
            onMessage={(ev) => {
              try {
                const msg = JSON.parse(ev.nativeEvent.data) as {
                  type?: string;
                  data?: number;
                  code?: number;
                };
                if (msg.type === "ready") {
                  setState("ready");
                } else if (msg.type === "state") {
                  if (msg.data === 1) setState("playing");
                  else if (msg.data === 2) setState("paused");
                  else if (msg.data === 0) setState("ended");
                  else if (msg.data === 3) setState("loading");
                } else if (msg.type === "error") {
                  setErrorCode(typeof msg.code === "number" ? msg.code : 2);
                  setState("error");
                }
              } catch {
                // Ignore non-JSON messages
              }
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 10,
    gap: 10,
    marginBottom: 14,
  },
  topRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  actions: {
    flexDirection: "row",
    gap: 6,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  ctrlBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  playerBox: {
    width: "100%",
    aspectRatio: 16 / 9,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#000",
  },
  errBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
});
