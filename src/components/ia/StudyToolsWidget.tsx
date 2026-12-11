import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  BellOff,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Flag,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useWords } from "./Forms";
import { call, type StudyDashboardData, type StudyLap } from "@/lib/client";

type ToolTab = "timer" | "stopwatch" | "study";

const TIMER_PRESETS: { labelEn: string; labelSi: string; seconds: number; highlight?: boolean }[] = [
  { labelEn: "25m", labelSi: "වි. 25", seconds: 25 * 60 },
  { labelEn: "45m", labelSi: "වි. 45", seconds: 45 * 60 },
  { labelEn: "1h", labelSi: "පැ. 1", seconds: 60 * 60 },
  { labelEn: "2h", labelSi: "පැ. 2", seconds: 120 * 60 },
  { labelEn: "3h", labelSi: "පැ. 3", seconds: 180 * 60 },
  { labelEn: "3h 10m", labelSi: "පැ. 3 වි. 10", seconds: 190 * 60, highlight: true },
];

function formatHMS(totalSec: number) {
  const safe = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatStopwatch(ms: number) {
  const safe = Math.max(0, Math.floor(ms));
  const tenths = Math.floor((safe % 1000) / 100);
  const totalSec = Math.floor(safe / 1000);
  return `${formatHMS(totalSec)}.${tenths}`;
}

function formatDurationHuman(totalSec: number, si: boolean) {
  const safe = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  if (h === 0 && m === 0) return si ? `තත්. ${safe}` : `${safe}s`;
  if (h === 0) return si ? `විනාඩි ${m}` : `${m}m`;
  return si ? `පැය ${h} වි. ${m}` : `${h}h ${m}m`;
}

function playCompletionChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + i * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.16);
      osc.stop(ctx.currentTime + i * 0.16 + 0.48);
    });
  } catch {
    // ignore autoplay restriction
  }
}

export function StudyToolsWidget({ horizontal = false }: { horizontal?: boolean }) {
  const w = useWords();
  const si = w("en", "si") === "si";
  const [tab, setTab] = useState<ToolTab>("timer");
  const [focusMode, setFocusMode] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Countdown timer state (timestamp-based to prevent drift across refresh/tab sleep)
  const [durationSec, setDurationSec] = useState(25 * 60);
  const [remainingSec, setRemainingSec] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerEndsAt, setTimerEndsAt] = useState<number | null>(null);
  const [customH, setCustomH] = useState("0");
  const [customM, setCustomM] = useState("25");
  const [customS, setCustomS] = useState("0");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notifyEnabled, setNotifyEnabled] = useState(true);
  const [timerDoneBanner, setTimerDoneBanner] = useState(false);

  // Stopwatch state
  const [swElapsedMs, setSwElapsedMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [swStartedAt, setSwStartedAt] = useState<number | null>(null);
  const [swBaseMs, setSwBaseMs] = useState(0);
  const [laps, setLaps] = useState<StudyLap[]>([]);
  const [copiedMsg, setCopiedMsg] = useState("");

  // Study time totals from server
  const [sessionStartedAt, setSessionStartedAt] = useState<string>("");
  const [sessionElapsedSec, setSessionElapsedSec] = useState(0);
  const [totals, setTotals] = useState({
    today_seconds: 0,
    week_seconds: 0,
    month_seconds: 0,
    total_seconds: 0,
  });

  const hydratedRef = useRef(false);

  // Load persisted account-scoped timer + totals from server
  const refreshDashboard = useCallback(async () => {
    try {
      const data = await call<StudyDashboardData>("study-dashboard");
      setSessionStartedAt(data.session_started_at);
      setTotals(data.totals);
      if (!hydratedRef.current) {
        hydratedRef.current = true;
        const t = data.timer;
        setDurationSec(t.timer_duration_sec);
        setRemainingSec(t.timer_remaining_sec);
        setTimerRunning(t.timer_running);
        setTimerEndsAt(t.timer_running && t.timer_ends_at ? Date.parse(t.timer_ends_at) : null);
        setCustomH(String(Math.floor(t.timer_duration_sec / 3600)));
        setCustomM(String(Math.floor((t.timer_duration_sec % 3600) / 60)));
        setCustomS(String(t.timer_duration_sec % 60));
        setSoundEnabled(t.sound_enabled);
        setNotifyEnabled(t.notify_enabled);

        setSwBaseMs(t.stopwatch_elapsed_ms);
        setSwElapsedMs(t.stopwatch_elapsed_ms);
        setSwRunning(t.stopwatch_running);
        setSwStartedAt(t.stopwatch_running ? Date.now() : null);
        setLaps(t.stopwatch_laps || []);
      }
    } catch {
      // ignore if offline
    }
  }, []);

  useEffect(() => {
    void refreshDashboard();
    const id = window.setInterval(() => void refreshDashboard(), 60_000);
    return () => window.clearInterval(id);
  }, [refreshDashboard]);

  // Persist helper to server
  const persistState = useCallback(
    (overrides?: {
      mode?: "timer" | "stopwatch";
      durationSec?: number;
      remainingSec?: number;
      timerRunning?: boolean;
      swElapsedMs?: number;
      swRunning?: boolean;
      laps?: StudyLap[];
      soundEnabled?: boolean;
      notifyEnabled?: boolean;
    }) => {
      const nextRunning = overrides?.timerRunning ?? timerRunning;
      const nextSwRunning = overrides?.swRunning ?? swRunning;
      try {
        localStorage.setItem("ia-timer-running", nextRunning || nextSwRunning ? "1" : "0");
      } catch {
        // ignore
      }
      void call("study-timer-save", {
        mode: overrides?.mode ?? (tab === "stopwatch" ? "stopwatch" : "timer"),
        timer_duration_sec: overrides?.durationSec ?? durationSec,
        timer_remaining_sec: overrides?.remainingSec ?? remainingSec,
        timer_running: nextRunning,
        stopwatch_elapsed_ms: overrides?.swElapsedMs ?? swElapsedMs,
        stopwatch_running: nextSwRunning,
        stopwatch_laps: overrides?.laps ?? laps,
        sound_enabled: overrides?.soundEnabled ?? soundEnabled,
        notify_enabled: overrides?.notifyEnabled ?? notifyEnabled,
      }).catch(() => {});
    },
    [durationSec, laps, notifyEnabled, remainingSec, soundEnabled, swElapsedMs, swRunning, tab, timerRunning],
  );

  // Drift-free countdown tick
  useEffect(() => {
    if (!timerRunning || !timerEndsAt) return;
    const tick = () => {
      const rem = Math.ceil((timerEndsAt - Date.now()) / 1000);
      if (rem <= 0) {
        setRemainingSec(0);
        setTimerRunning(false);
        setTimerEndsAt(null);
        setTimerDoneBanner(true);
        if (soundEnabled) playCompletionChime();
        if (notifyEnabled && typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification("Integral Academy Study Timer", {
            body: w("Study session complete! Great work.", "අධ්‍යයන වාරය සම්පූර්ණයි!"),
          });
        }
        persistState({ remainingSec: 0, timerRunning: false });
        void call("study-session-save", {
          kind: "timer",
          label: `Timer (${formatHMS(durationSec)})`,
          duration_sec: durationSec,
        }).catch(() => {});
      } else {
        setRemainingSec(rem);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [durationSec, notifyEnabled, persistState, soundEnabled, timerEndsAt, timerRunning, w]);

  // Drift-free stopwatch tick
  useEffect(() => {
    if (!swRunning || !swStartedAt) return;
    const tick = () => {
      setSwElapsedMs(swBaseMs + (Date.now() - swStartedAt));
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [swBaseMs, swRunning, swStartedAt]);

  // Live current login session duration
  useEffect(() => {
    if (!sessionStartedAt) return;
    const started = Date.parse(sessionStartedAt);
    if (!Number.isFinite(started)) return;
    const update = () => setSessionElapsedSec(Math.max(0, Math.floor((Date.now() - started) / 1000)));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [sessionStartedAt]);

  // Escape exits Focus Mode
  useEffect(() => {
    if (!focusMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFocusMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusMode]);

  const applyPreset = (sec: number) => {
    setDurationSec(sec);
    setRemainingSec(sec);
    setTimerRunning(false);
    setTimerEndsAt(null);
    setTimerDoneBanner(false);
    setCustomH(String(Math.floor(sec / 3600)));
    setCustomM(String(Math.floor((sec % 3600) / 60)));
    setCustomS(String(sec % 60));
    persistState({ mode: "timer", durationSec: sec, remainingSec: sec, timerRunning: false });
  };

  const applyCustomDuration = () => {
    const h = Math.max(0, Math.min(23, Number(customH) || 0));
    const m = Math.max(0, Math.min(59, Number(customM) || 0));
    const s = Math.max(0, Math.min(59, Number(customS) || 0));
    const total = Math.max(10, h * 3600 + m * 60 + s);
    applyPreset(total);
  };

  const startTimer = () => {
    const rem = remainingSec > 0 ? remainingSec : durationSec;
    setRemainingSec(rem);
    setTimerDoneBanner(false);
    const ends = Date.now() + rem * 1000;
    setTimerEndsAt(ends);
    setTimerRunning(true);
    if (notifyEnabled && typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    persistState({ mode: "timer", remainingSec: rem, timerRunning: true });
  };

  const pauseTimer = () => {
    const rem = timerEndsAt ? Math.max(0, Math.ceil((timerEndsAt - Date.now()) / 1000)) : remainingSec;
    setRemainingSec(rem);
    setTimerRunning(false);
    setTimerEndsAt(null);
    persistState({ mode: "timer", remainingSec: rem, timerRunning: false });
  };

  const resetTimer = () => {
    setRemainingSec(durationSec);
    setTimerRunning(false);
    setTimerEndsAt(null);
    setTimerDoneBanner(false);
    persistState({ mode: "timer", remainingSec: durationSec, timerRunning: false });
  };

  const restartTimer = () => {
    const ends = Date.now() + durationSec * 1000;
    setRemainingSec(durationSec);
    setTimerEndsAt(ends);
    setTimerRunning(true);
    setTimerDoneBanner(false);
    persistState({ mode: "timer", remainingSec: durationSec, timerRunning: true });
  };

  const toggleStopwatch = () => {
    if (swRunning) {
      const current = swStartedAt ? swBaseMs + (Date.now() - swStartedAt) : swElapsedMs;
      setSwBaseMs(current);
      setSwElapsedMs(current);
      setSwRunning(false);
      setSwStartedAt(null);
      persistState({ mode: "stopwatch", swElapsedMs: current, swRunning: false });
    } else {
      setSwStartedAt(Date.now());
      setSwRunning(true);
      persistState({ mode: "stopwatch", swElapsedMs: swBaseMs, swRunning: true });
    }
  };

  const resetStopwatch = () => {
    setSwRunning(false);
    setSwStartedAt(null);
    setSwBaseMs(0);
    setSwElapsedMs(0);
    setLaps([]);
    persistState({ mode: "stopwatch", swElapsedMs: 0, swRunning: false, laps: [] });
  };

  const recordLap = () => {
    const current = swRunning && swStartedAt ? swBaseMs + (Date.now() - swStartedAt) : swElapsedMs;
    const prevTotal = laps.length ? laps[0]!.elapsed_ms : 0;
    const nextLap: StudyLap = {
      index: laps.length + 1,
      elapsed_ms: Math.round(current),
      split_ms: Math.max(0, Math.round(current - prevTotal)),
      recorded_at: new Date().toISOString(),
    };
    const nextLaps = [nextLap, ...laps].slice(0, 50);
    setLaps(nextLaps);
    persistState({ mode: "stopwatch", swElapsedMs: current, laps: nextLaps });
  };

  const saveStopwatchSession = async () => {
    const sec = Math.max(1, Math.round(swElapsedMs / 1000));
    await call("study-session-save", {
      kind: "stopwatch",
      label: `Stopwatch (${laps.length} laps)`,
      duration_sec: sec,
      laps,
    });
    setCopiedMsg(w("Session saved!", "වාරය සුරකින ලදී!"));
    window.setTimeout(() => setCopiedMsg(""), 2500);
  };

  const copyStopwatchSummary = async () => {
    const lines = [
      `Integral Academy Stopwatch — Total: ${formatStopwatch(swElapsedMs)}`,
      ...laps.map((l) => `Lap ${l.index}: ${formatStopwatch(l.elapsed_ms)} (+${formatStopwatch(l.split_ms)})`),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(lines);
      setCopiedMsg(w("Copied summary!", "සාරාංශය පිටපත් කළා!"));
      window.setTimeout(() => setCopiedMsg(""), 2500);
    } catch {
      // ignore
    }
  };

  const toggleFullscreenFocus = async () => {
    const next = !focusMode;
    setFocusMode(next);
    if (!next && document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const progress = durationSec > 0 ? Math.max(0, Math.min(1, remainingSec / durationSec)) : 0;
  const ringR = 54;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC * (1 - progress);

  const loginTimeFormatted = sessionStartedAt
    ? new Date(sessionStartedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "—";

  const isWide = horizontal && !focusMode;

  const tabBar = (
    <div
      role="tablist"
      aria-label={w("Study tool tabs", "අධ්‍යයන මෙවලම් ටැබ්")}
      className={
        isWide
          ? "grid grid-cols-3 gap-1 rounded-2xl border border-border bg-secondary/50 p-1 text-xs font-bold lg:flex lg:flex-col"
          : "grid grid-cols-3 rounded-2xl border border-border bg-secondary/50 p-1 text-xs font-bold"
      }
    >
      {(
        [
          ["timer", w("Timer", "ටයිමරය")],
          ["stopwatch", w("Stopwatch", "නැවතුම් ඔරලෝසුව")],
          ["study", w("Study Time", "අධ්‍යයන කාලය")],
        ] as const
      ).map(([id, label]) => (
        <button
          key={id}
          role="tab"
          type="button"
          aria-selected={tab === id}
          onClick={() => setTab(id)}
          className={`rounded-xl px-3 py-2 text-left transition ${
            tab === id
              ? "bg-card text-primary shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          } ${isWide ? "text-center lg:text-left" : "text-center"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  const content = (
    <div className="space-y-4">
      {/* Header + Collapse + Focus Mode Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Timer className="size-4 text-primary" aria-hidden="true" />
          <h3 className="!my-0 text-sm font-bold uppercase tracking-[0.14em] text-foreground">
            {w("Study Tools", "අධ්‍යයන මෙවලම්")}
          </h3>
          {isWide && (
            <span className="hidden rounded-full border border-primary/25 bg-primary/8 px-2.5 py-0.5 font-mono text-[11px] font-bold text-primary sm:inline-flex">
              {w("Today:", "අද:")} {formatDurationHuman(totals.today_seconds, si)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {isWide && (
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-expanded={!collapsed}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-muted-foreground transition hover:border-primary hover:text-foreground"
            >
              {collapsed ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}
              <span>{collapsed ? w("Expand", "විහිදන්න") : w("Minimize", "හකුළන්න")}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void toggleFullscreenFocus()}
            aria-label={focusMode ? w("Exit Focus Mode", "අවධාන මාදිලියෙන් ඉවත් වන්න") : w("Open Focus Mode", "අවධාන මාදිලිය")}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:border-primary hover:text-primary"
          >
            {focusMode ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            <span>{focusMode ? w("Exit Focus", "ඉවත් වන්න") : w("Focus Mode", "අවධාන මාදිලිය")}</span>
          </button>
        </div>
      </div>

      {!(isWide && collapsed) && (
        <div className={isWide ? "grid items-center gap-5 lg:grid-cols-[185px_minmax(0,1fr)]" : "space-y-4"}>
          {/* Left rail tabs on wide layout */}
          {tabBar}

          <div className="min-w-0">
            {/* TAB A: COUNTDOWN TIMER */}
            {tab === "timer" && (
              <div className={isWide ? "grid items-center gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(290px,360px)]" : "space-y-3.5"}>
                <div className={isWide ? "flex flex-col items-center gap-4 sm:flex-row sm:justify-center lg:justify-start" : "space-y-3.5"}>
                  {/* Circular Progress + Digital Display */}
                  <div className="flex flex-col items-center">
                    <div className={`relative grid place-items-center ${focusMode ? "size-56" : isWide ? "size-32" : "size-40"}`}>
                      <svg viewBox="0 0 128 128" className="size-full -rotate-90" aria-hidden="true">
                        <circle cx="64" cy="64" r={ringR} fill="none" stroke="currentColor" strokeWidth="6.5" className="text-secondary" />
                        <circle
                          cx="64"
                          cy="64"
                          r={ringR}
                          fill="none"
                          stroke="var(--primary)"
                          strokeWidth="6.5"
                          strokeLinecap="round"
                          strokeDasharray={ringC}
                          strokeDashoffset={ringOffset}
                          className="transition-[stroke-dashoffset] duration-300"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span
                          className={`font-mono font-bold tracking-tight tabular-nums text-foreground ${
                            focusMode ? "text-4xl" : isWide ? "text-[17px]" : "text-[20px]"
                          }`}
                        >
                          {formatHMS(remainingSec)}
                        </span>
                        <span className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {timerRunning
                            ? w("Running", "ක්‍රියාත්මකයි")
                            : remainingSec === 0
                              ? w("Completed", "අවසන්")
                              : w("Ready", "සූදානම්")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-center sm:text-left">
                    {timerDoneBanner && (
                      <div
                        role="status"
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                      >
                        <Check className="size-4" />
                        {w("Time is up! Great study session.", "කාලය අවසන්! විශිෂ්ට අධ්‍යයන වාරයක්.")}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                      {!timerRunning ? (
                        <button
                          type="button"
                          onClick={startTimer}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-primary px-5 py-1.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:opacity-90"
                        >
                          <Play className="size-3.5" aria-hidden="true" />
                          {remainingSec < durationSec && remainingSec > 0
                            ? w("Resume", "නැවත අරඹන්න")
                            : w("Start", "අරඹන්න")}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={pauseTimer}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-warm px-5 py-1.5 text-xs font-bold text-warm-foreground shadow-sm transition hover:opacity-90"
                        >
                          <Pause className="size-3.5" aria-hidden="true" />
                          {w("Pause", "විරාමය")}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={resetTimer}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground hover:border-primary"
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        {w("Reset", "මුලට")}
                      </button>
                      <button
                        type="button"
                        onClick={restartTimer}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground hover:border-primary"
                      >
                        {w("Restart", "නැවත")}
                      </button>
                    </div>
                    <p className="!m-0 text-[11px] text-muted-foreground">
                      {w("3h 10m preset matches the A/L Combined Mathematics paper.", "පැය 3 වි. 10 — උ/පෙළ සංයුක්ත ගණිත ප්‍රශ්න පත්‍ර කාලය.")}
                    </p>
                  </div>
                </div>

                {/* Right column on wide layout: 6 Presets + Custom H/M/S + Sound/Notify */}
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    {TIMER_PRESETS.map((p) => {
                      const active = durationSec === p.seconds;
                      return (
                        <button
                          key={p.seconds}
                          type="button"
                          onClick={() => applyPreset(p.seconds)}
                          className={`rounded-xl border px-2 py-1.5 text-xs font-bold transition ${
                            active
                              ? "border-primary bg-primary/14 text-primary"
                              : p.highlight
                                ? "border-warm/50 bg-warm/10 text-[#9A4B06] hover:border-warm dark:text-[#F5A623]"
                                : "border-border bg-secondary/40 text-foreground hover:border-primary/50"
                          }`}
                        >
                          {si ? p.labelSi : p.labelEn}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
                    <div className="flex items-center gap-1">
                      {(
                        [
                          [customH, setCustomH, "H"],
                          [customM, setCustomM, "M"],
                          [customS, setCustomS, "S"],
                        ] as const
                      ).map(([val, setter, unit]) => (
                        <label key={unit} className="!m-0 !inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                          <input
                            type="number"
                            min={0}
                            max={unit === "H" ? 23 : 59}
                            value={val}
                            onChange={(e) => setter(e.target.value)}
                            aria-label={unit}
                            className="!m-0 !w-13 !rounded-lg !px-1.5 !py-1 text-center font-mono !text-xs"
                          />
                          <span>{unit}</span>
                        </label>
                      ))}
                      <button
                        type="button"
                        onClick={applyCustomDuration}
                        className="ml-1 rounded-lg border border-border bg-secondary px-2 py-1 text-[11px] font-bold text-foreground hover:border-primary"
                      >
                        {w("Set", "යොදන්න")}
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const next = !soundEnabled;
                          setSoundEnabled(next);
                          persistState({ soundEnabled: next });
                        }}
                        aria-label={w("Toggle completion sound", "ශබ්දය මාරු කරන්න")}
                        className={`grid size-8 place-items-center rounded-lg border ${
                          soundEnabled ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground"
                        }`}
                      >
                        {soundEnabled ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !notifyEnabled;
                          setNotifyEnabled(next);
                          persistState({ notifyEnabled: next });
                        }}
                        aria-label={w("Toggle completion notification", "දැනුම්දීම මාරු කරන්න")}
                        className={`grid size-8 place-items-center rounded-lg border ${
                          notifyEnabled ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground"
                        }`}
                      >
                        {notifyEnabled ? <Bell className="size-3.5" /> : <BellOff className="size-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB B: STOPWATCH */}
            {tab === "stopwatch" && (
              <div className={isWide ? "grid items-center gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(240px,320px)]" : "space-y-3.5"}>
                <div className="space-y-3">
                  <div className="rounded-2xl border border-border bg-secondary/40 py-4 text-center">
                    <span className={`font-mono font-bold tabular-nums text-foreground ${focusMode ? "text-5xl" : "text-3xl"}`}>
                      {formatStopwatch(swElapsedMs)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={toggleStopwatch}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold shadow-sm transition ${
                        swRunning ? "bg-warm text-warm-foreground" : "bg-primary text-primary-foreground"
                      }`}
                    >
                      {swRunning ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                      {swRunning ? w("Pause", "විරාමය") : swElapsedMs > 0 ? w("Resume", "නැවත අරඹන්න") : w("Start", "අරඹන්න")}
                    </button>
                    <button
                      type="button"
                      disabled={swElapsedMs === 0 && !swRunning}
                      onClick={recordLap}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary disabled:opacity-50"
                    >
                      <Flag className="size-3.5" aria-hidden="true" />
                      {w("Lap", "වටය")}
                    </button>
                    <button
                      type="button"
                      onClick={resetStopwatch}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary"
                    >
                      <RotateCcw className="size-3.5" aria-hidden="true" />
                      {w("Reset", "මුලට")}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {laps.length > 0 ? (
                    <div className="max-h-28 space-y-1 overflow-y-auto rounded-2xl border border-border/80 bg-secondary/30 p-2.5 text-xs">
                      {laps.map((lap) => (
                        <div key={lap.index} className="flex items-center justify-between rounded-lg px-2 py-1 font-mono">
                          <span className="font-semibold text-muted-foreground">#{lap.index}</span>
                          <span className="text-primary">+{formatStopwatch(lap.split_ms)}</span>
                          <span className="font-bold text-foreground">{formatStopwatch(lap.elapsed_ms)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-2xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                      {w("Record lap splits while solving multi-part papers.", "ප්‍රශ්න පත්‍ර කොටස් වලට වට සටහන් කරන්න.")}
                    </p>
                  )}
                  {swElapsedMs > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => void copyStopwatchSummary()}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-semibold text-foreground hover:border-primary"
                      >
                        <Copy className="size-3" />
                        {w("Copy summary", "පිටපත් කරන්න")}
                      </button>
                      <button
                        type="button"
                        onClick={() => void saveStopwatchSession()}
                        className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 text-[11px] font-semibold text-primary hover:bg-primary/18"
                      >
                        <Save className="size-3" />
                        {w("Save session", "සුරකින්න")}
                      </button>
                      {copiedMsg && <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">{copiedMsg}</span>}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB C: STUDY TIME */}
            {tab === "study" && (
              <div className="space-y-2.5">
                <div className={isWide ? "grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" : "grid grid-cols-2 gap-2"}>
                  {[
                    { label: w("Login time", "පිවිසි වේලාව"), val: loginTimeFormatted },
                    { label: w("Session", "වත්මන් වාරය"), val: formatHMS(sessionElapsedSec) },
                    { label: w("Today active", "අද ක්‍රියාකාරී"), val: formatDurationHuman(totals.today_seconds, si), accent: true },
                    { label: w("This week", "මෙම සතිය"), val: formatDurationHuman(totals.week_seconds, si) },
                    { label: w("This month", "මෙම මාසය"), val: formatDurationHuman(totals.month_seconds, si) },
                    { label: w("Total", "මුළු කාලය"), val: formatDurationHuman(totals.total_seconds, si) },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className={`rounded-2xl border p-2.5 ${
                        item.accent
                          ? "border-primary/35 bg-primary/10"
                          : "border-border/80 bg-secondary/35"
                      }`}
                    >
                      <p className="!m-0 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {item.label}
                      </p>
                      <p className="!m-0 mt-1 font-mono text-sm font-bold tabular-nums text-foreground">
                        {item.val}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="!m-0 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Clock className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  {w(
                    "Active study time counts visible learning minutes once across all tabs (Asia/Colombo).",
                    "ක්‍රියාකාරී අධ්‍යයන කාලය සියලු ටැබ් අතර ද්විත්ව ගණනයෙන් තොරව ගණනය වේ.",
                  )}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (focusMode && typeof document !== "undefined") {
    return createPortal(
      <div
        role="dialog"
        aria-modal="true"
        aria-label={w("Distraction-free Focus Mode", "අවධාන අධ්‍යයන මාදිලිය")}
        className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-background/97 p-4 backdrop-blur-2xl"
      >
        <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-2xl sm:p-8">
          {content}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs font-semibold">
            <div className="flex gap-3">
              <a href="/papers" className="text-primary hover:underline">
                {w("Open Papers →", "ප්‍රශ්න පත්‍ර →")}
              </a>
              <a href="/classes" className="text-primary hover:underline">
                {w("Open Lessons →", "පාඩම් →")}
              </a>
            </div>
            <button
              type="button"
              onClick={() => void toggleFullscreenFocus()}
              className="rounded-full bg-secondary px-4 py-1.5 text-foreground hover:bg-primary hover:text-primary-foreground"
            >
              {w("Exit Focus Mode", "ඉවත් වන්න")}
            </button>
          </div>
        </div>
      </div>,
      document.body,
    );
  }

  return (
    <section
      aria-label={w("Study Tools", "අධ්‍යයන මෙවලම්")}
      className="card"
    >
      {content}
    </section>
  );
}
