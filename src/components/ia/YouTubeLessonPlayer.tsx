import { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Maximize2, Pause, Play, X } from "lucide-react";
import { useWords } from "./Forms";
import { buildYouTubeEmbedUrl, youtubeErrorMessage } from "@/lib/youtube";

type YTPlayerInstance = {
  playVideo?: () => void;
  pauseVideo?: () => void;
  getPlayerState?: () => number;
  getCurrentTime?: () => number;
  getIframe?: () => HTMLIFrameElement;
  destroy?: () => void;
};

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        opts: {
          width?: string;
          height?: string;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (ev: { target: YTPlayerInstance }) => void;
            onStateChange?: (ev: { data: number; target: YTPlayerInstance }) => void;
            onError?: (ev: { data: number }) => void;
          };
        },
      ) => YTPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<boolean> | null = null;

function loadYouTubeIframeApi(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.YT?.Player) return Promise.resolve(true);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(true);
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.async = true;
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    }
  });
  return ytApiPromise;
}

export function YouTubeLessonPlayer(props: {
  videoId: string;
  title: string;
  role?: "student" | "admin";
  onClose?: () => void;
}) {
  return <YouTubeLessonPlayerInner key={props.videoId} {...props} />;
}

function YouTubeLessonPlayerInner({
  videoId,
  title,
  role = "student",
  onClose,
}: {
  videoId: string;
  title: string;
  role?: "student" | "admin";
  onClose?: () => void;
}) {
  const w = useWords();
  const reactId = useId().replace(/:/g, "");
  const hostId = `ia-yt-${reactId}`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "playing" | "paused" | "ended" | "error">("loading");
  const [errorCode, setErrorCode] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [fallbackIframe, setFallbackIframe] = useState(false);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const embedSrc = buildYouTubeEmbedUrl(videoId, origin);

  useEffect(() => {
    let active = true;
    let timeTimer: ReturnType<typeof setInterval> | null = null;
    const container = hostRef.current;

    void loadYouTubeIframeApi().then((loaded) => {
      if (!active || !container) return;
      if (!loaded || !window.YT?.Player) {
        setFallbackIframe(true);
        setStatus("ready");
        return;
      }
      try {
        const mountEl = document.createElement("div");
        mountEl.style.width = "100%";
        mountEl.style.height = "100%";
        container.replaceChildren(mountEl);
        playerRef.current = new window.YT.Player(mountEl, {
          width: "100%",
          height: "100%",
          videoId,
          playerVars: {
            rel: 0,
            playsinline: 1,
            fs: 1,
            controls: 1,
            enablejsapi: 1,
            ...(origin ? { origin } : {}),
          },
          events: {
            onReady: (ev) => {
              if (!active) return;
              const iframe = ev.target.getIframe?.();
              if (iframe) {
                iframe.title = title;
                iframe.className = "size-full border-0";
                iframe.setAttribute("allowFullScreen", "true");
                iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
              }
              setStatus("ready");
            },
            onStateChange: (ev) => {
              if (!active) return;
              if (ev.data === 1) {
                setStatus("playing");
                if (!timeTimer) {
                  timeTimer = setInterval(() => {
                    try {
                      const t = playerRef.current?.getCurrentTime?.();
                      if (typeof t === "number" && Number.isFinite(t)) setCurrentTime(t);
                    } catch {
                      // Ignore polling errors
                    }
                  }, 500);
                }
              } else {
                if (timeTimer) {
                  clearInterval(timeTimer);
                  timeTimer = null;
                }
                try {
                  const t = ev.target.getCurrentTime?.();
                  if (typeof t === "number" && Number.isFinite(t)) setCurrentTime(t);
                } catch {
                  // Ignore
                }
                if (ev.data === 2) setStatus("paused");
                else if (ev.data === 0) setStatus("ended");
                else if (ev.data === 3) setStatus("loading");
              }
            },
            onError: (ev) => {
              if (!active) return;
              setErrorCode(ev.data);
              setStatus("error");
            },
          },
        });
      } catch {
        setFallbackIframe(true);
        setStatus("ready");
      }
    });

    return () => {
      active = false;
      if (timeTimer) clearInterval(timeTimer);
      try {
        playerRef.current?.destroy?.();
      } catch {
        // Ignore cleanup errors
      }
      playerRef.current = null;
      try {
        container?.replaceChildren();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [videoId, title, origin]);

  function togglePlayPause() {
    if (!playerRef.current) return;
    if (status === "playing") {
      playerRef.current.pauseVideo?.();
    } else {
      playerRef.current.playVideo?.();
    }
  }

  function requestFullscreen() {
    const el = playerRef.current?.getIframe?.() || containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void el.requestFullscreen?.();
    }
  }

  const stateLabel =
    status === "playing"
      ? w("Playing", "වාදනය වෙමින්")
      : status === "paused"
        ? w("Paused", "නවතා ඇත")
        : status === "ended"
          ? w("Finished", "අවසන්")
          : status === "error"
            ? w("Playback unavailable", "වාදනය කළ නොහැක")
            : status === "ready"
              ? w("Ready to play", "වාදනයට සූදානම්")
              : w("Loading…", "පූරණය වෙමින්…");

  const errorText = errorCode !== null ? w(...youtubeErrorMessage(errorCode, role)) : "";

  return (
    <div
      ref={containerRef}
      data-testid="ia-youtube-player"
      data-video-id={videoId}
      data-player-state={status}
      data-current-time={currentTime.toFixed(2)}
      className="space-y-3 rounded-2xl border border-border bg-card/80 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-primary/15 px-2.5 py-1 font-semibold text-primary">
            {w("In-lesson recording", "පාඩම තුළ පටිගත කිරීම")} · {stateLabel}
          </span>
          <span className="text-muted-foreground">ID: {videoId}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {status !== "error" && (
            <>
              <button
                type="button"
                className="btn ghost !px-3 !py-1.5 !text-xs"
                onClick={togglePlayPause}
              >
                {status === "playing" ? (
                  <>
                    <Pause className="inline size-3.5" /> {w("Pause", "නවතන්න")}
                  </>
                ) : (
                  <>
                    <Play className="inline size-3.5" /> {w("Play", "වාදනය")}
                  </>
                )}
              </button>
              <button
                type="button"
                className="btn ghost !px-3 !py-1.5 !text-xs"
                onClick={requestFullscreen}
              >
                <Maximize2 className="inline size-3.5" /> {w("Fullscreen", "පූර්ණ තිරය")}
              </button>
            </>
          )}
          {onClose && (
            <button
              type="button"
              className="btn ghost !px-3 !py-1.5 !text-xs"
              onClick={onClose}
            >
              <X className="inline size-3.5" /> {w("Close player", "වාදකය වසන්න")}
            </button>
          )}
        </div>
      </div>

      {errorText ? (
        <div role="alert" className="notice flex items-start gap-2 border-destructive/40 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div>
            <p className="font-semibold text-destructive">{errorText}</p>
          </div>
        </div>
      ) : null}
      <div
        className={
          errorText
            ? "hidden"
            : "aspect-video w-full overflow-hidden rounded-xl border border-border bg-black shadow-glow"
        }
      >
        {fallbackIframe ? (
          <iframe
            src={embedSrc}
            title={title}
            className="size-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <div id={hostId} ref={hostRef} className="size-full" />
        )}
      </div>
    </div>
  );
}
