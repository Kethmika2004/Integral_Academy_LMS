import { useCallback, useEffect, useRef, useState } from "react";
import { Award, CheckCircle2, RotateCcw } from "lucide-react";
import type { Lang } from "@/lib/prefs";

type GaugeTheme = "amber" | "blue";

interface GaugeConfig {
  id: string;
  target: number;
  suffix: string;
  labelEn: string;
  labelSi: string;
  subEn: string;
  subSi: string;
  theme: GaugeTheme;
  delayMs: number;
  durationMs: number;
}

const GAUGES: GaugeConfig[] = [
  {
    id: "a-grades",
    target: 70,
    suffix: "%",
    labelEn: "A Grades",
    labelSi: "A සාමාර්ථ",
    subEn: "Distinction results",
    subSi: "විශිෂ්ට සාමාර්ථ",
    theme: "amber",
    delayMs: 120,
    durationMs: 1450,
  },
  {
    id: "pass-rate",
    target: 100,
    suffix: "%",
    labelEn: "Pass Rate",
    labelSi: "සමත් ප්‍රතිශතය",
    subEn: "A/L Combined Maths",
    subSi: "උ/පෙළ සංයුක්ත ගණිතය",
    theme: "blue",
    delayMs: 280,
    durationMs: 1650,
  },
];

const CX = 90;
const CY = 92;
const RADIUS = 66;
const ARC_LENGTH = Math.PI * RADIUS;
const TICK_PERCENTS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 3.6);
}

function SpeedometerCard({
  config,
  lang,
  active,
}: {
  config: GaugeConfig;
  lang: Lang;
  active: boolean;
}) {
  const [value, setValue] = useState<number>(config.target);
  const [isAnimating, setIsAnimating] = useState(false);
  const [hovered, setHovered] = useState(false);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const wasActiveRef = useRef(false);

  const cancelAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const runSweep = useCallback(
    (delayMs: number) => {
      cancelAnimation();
      if (typeof window === "undefined") {
        setValue(config.target);
        return;
      }
      const prefersReduced =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReduced) {
        setValue(config.target);
        setIsAnimating(false);
        return;
      }

      const startSweep = () => {
        setValue(0);
        setIsAnimating(true);
        const start = performance.now();
        const step = (now: number) => {
          const elapsed = now - start;
          const progress = Math.min(1, elapsed / config.durationMs);
          const eased = easeOutQuart(progress);
          setValue(eased * config.target);
          if (progress < 1) {
            rafRef.current = requestAnimationFrame(step);
          } else {
            setValue(config.target);
            setIsAnimating(false);
            rafRef.current = null;
          }
        };
        rafRef.current = requestAnimationFrame(step);
      };

      if (delayMs > 0) {
        setValue(0);
        setIsAnimating(true);
        timerRef.current = window.setTimeout(startSweep, delayMs);
      } else {
        startSweep();
      }
    },
    [cancelAnimation, config.durationMs, config.target],
  );

  useEffect(() => {
    if (active && !wasActiveRef.current) {
      wasActiveRef.current = true;
      runSweep(config.delayMs);
    }
  }, [active, config.delayMs, runSweep]);

  useEffect(() => cancelAnimation, [cancelAnimation]);

  const clamped = Math.max(0, Math.min(100, value));
  const displayNumber = Math.round(clamped);
  const dashOffset = ARC_LENGTH * (1 - clamped / 100);
  const theta = Math.PI * (1 - clamped / 100);
  const tipX = CX + RADIUS * Math.cos(theta);
  const tipY = CY - RADIUS * Math.sin(theta);
  const needleLen = 47;
  const needleX = CX + needleLen * Math.cos(theta);
  const needleY = CY - needleLen * Math.sin(theta);
  const tailLen = 9;
  const tailX = CX - tailLen * Math.cos(theta);
  const tailY = CY + tailLen * Math.sin(theta);

  const isAmber = config.theme === "amber";
  const gradId = `ia-gauge-grad-${config.id}`;
  const glowId = `ia-gauge-glow-${config.id}`;
  const label = lang === "si" ? config.labelSi : config.labelEn;
  const sub = lang === "si" ? config.subSi : config.subEn;

  return (
    <button
      type="button"
      onClick={() => runSweep(0)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={`${config.target}${config.suffix} ${label} — ${
        lang === "si" ? "නැවත සජීවීකරණය කිරීමට ක්ලික් කරන්න" : "Click to replay gauge"
      }`}
      className={`group relative flex w-full flex-col items-center overflow-hidden rounded-2xl border px-3 pb-3.5 pt-3 text-center transition-all duration-300 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 sm:px-4 sm:pb-4 sm:pt-3.5 ${
        isAmber
          ? "border-[#D97706]/25 bg-gradient-to-b from-[#FFFBF3] via-card to-card shadow-[0_10px_28px_-14px_rgba(180,83,9,0.28)] hover:-translate-y-1 hover:border-[#F5A623]/65 hover:shadow-[0_16px_34px_-12px_rgba(245,166,35,0.38)] focus-visible:outline-[#F5A623] dark:border-[#F5A623]/22 dark:from-[#12163F] dark:via-[#070E3C] dark:to-[#04092E] dark:hover:border-[#F5A623]/55"
          : "border-[#0077FF]/22 bg-gradient-to-b from-[#F3F8FF] via-card to-card shadow-[0_10px_28px_-14px_rgba(0,119,255,0.24)] hover:-translate-y-1 hover:border-[#0077FF]/60 hover:shadow-[0_16px_34px_-12px_rgba(0,119,255,0.34)] focus-visible:outline-[#0077FF] dark:border-[#38BDF8]/22 dark:from-[#0A174A] dark:via-[#060E3B] dark:to-[#04092E] dark:hover:border-[#38BDF8]/55"
      }`}
    >
      {/* Ambient spotlight behind gauge */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -top-10 left-1/2 h-24 w-36 -translate-x-1/2 rounded-full blur-2xl transition-opacity duration-500 ${
          isAmber
            ? "bg-[#F5A623]/22 opacity-65 group-hover:opacity-100 dark:bg-[#F5A623]/20"
            : "bg-[#0077FF]/20 opacity-65 group-hover:opacity-100 dark:bg-[#38BDF8]/20"
        }`}
      />

      {/* Top row: subtle status icon + replay cue on hover */}
      <div className="relative z-10 flex w-full items-center justify-between">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${
            isAmber
              ? "bg-[#F5A623]/15 text-[#9A4B06] dark:bg-[#F5A623]/18 dark:text-[#FCD34D]"
              : "bg-[#0077FF]/12 text-[#0055CC] dark:bg-[#38BDF8]/16 dark:text-[#7DD3FC]"
          }`}
        >
          {isAmber ? (
            <Award className="size-3" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-3" aria-hidden="true" />
          )}
          {isAmber ? (lang === "si" ? "A ශ්‍රේණිය" : "A Grade") : lang === "si" ? "සමත්" : "Verified"}
        </span>
        <span
          aria-hidden="true"
          className={`inline-flex size-5 items-center justify-center rounded-full text-muted-foreground/70 transition-all duration-300 ${
            hovered || isAnimating
              ? "rotate-0 opacity-100"
              : "-rotate-45 opacity-45 group-hover:opacity-100"
          }`}
        >
          <RotateCcw className={`size-3 ${isAnimating ? "animate-spin" : ""}`} />
        </span>
      </div>

      {/* Semicircular Speedometer SVG */}
      <div className="relative z-10 mt-1 w-full max-w-[168px]">
        <svg
          viewBox="0 0 180 106"
          className="h-auto w-full overflow-visible"
          role="img"
          aria-hidden="true"
        >
          <defs>
            {isAmber ? (
              <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#B45309" />
                <stop offset="55%" stopColor="#F5A623" />
                <stop offset="100%" stopColor="#FCD34D" />
              </linearGradient>
            ) : (
              <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0055CC" />
                <stop offset="55%" stopColor="#0EA5E9" />
                <stop offset="100%" stopColor="#10B981" />
              </linearGradient>
            )}
            <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Calibrated protractor / speedometer ticks */}
          {TICK_PERCENTS.map((pct) => {
            const angle = Math.PI * (1 - pct / 100);
            const major = pct === 0 || pct === 50 || pct === 100;
            const rOuter = major ? RADIUS + 12 : RADIUS + 10.5;
            const rInner = major ? RADIUS + 6.5 : RADIUS + 7.5;
            const x1 = CX + rInner * Math.cos(angle);
            const y1 = CY - rInner * Math.sin(angle);
            const x2 = CX + rOuter * Math.cos(angle);
            const y2 = CY - rOuter * Math.sin(angle);
            const lit = clamped + 0.5 >= pct;
            return (
              <line
                key={pct}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={
                  lit
                    ? isAmber
                      ? "#F5A623"
                      : pct >= 80
                        ? "#10B981"
                        : "#0077FF"
                    : "currentColor"
                }
                strokeWidth={major ? 2 : 1.25}
                strokeLinecap="round"
                className={lit ? "opacity-95" : "text-muted-foreground/30"}
              />
            );
          })}

          {/* Track arc */}
          <path
            d={`M ${CX - RADIUS} ${CY} A ${RADIUS} ${RADIUS} 0 0 1 ${CX + RADIUS} ${CY}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            strokeLinecap="round"
            className="text-[#010528]/10 dark:text-[#FAF6EE]/12"
          />

          {/* Progress arc */}
          <path
            d={`M ${CX - RADIUS} ${CY} A ${RADIUS} ${RADIUS} 0 0 1 ${CX + RADIUS} ${CY}`}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={ARC_LENGTH}
            strokeDashoffset={dashOffset}
            filter={`url(#${glowId})`}
          />

          {/* Speedometer needle */}
          <line
            x1={tailX}
            y1={tailY}
            x2={needleX}
            y2={needleY}
            stroke={isAmber ? "#B45309" : "#0077FF"}
            strokeWidth="2.6"
            strokeLinecap="round"
            className={isAmber ? "dark:stroke-[#FCD34D]" : "dark:stroke-[#38BDF8]"}
          />

          {/* Center pivot hub */}
          <circle
            cx={CX}
            cy={CY}
            r="5.5"
            className="fill-[#010528] dark:fill-[#FAF6EE]"
          />
          <circle
            cx={CX}
            cy={CY}
            r="2.4"
            fill={isAmber ? "#F5A623" : "#10B981"}
          />

          {/* Glowing tip indicator on the arc */}
          <circle
            cx={tipX}
            cy={tipY}
            r={hovered ? "5.6" : "4.6"}
            fill={isAmber ? "#F5A623" : "#10B981"}
            filter={`url(#${glowId})`}
          />
          <circle cx={tipX} cy={tipY} r="2" fill="#FFFFFF" />

          {/* 0 & 100 scale labels */}
          <text
            x={CX - RADIUS - 2}
            y={CY + 13}
            textAnchor="middle"
            className="fill-muted-foreground/70 font-mono text-[9px] font-semibold"
          >
            0
          </text>
          <text
            x={CX + RADIUS + 2}
            y={CY + 13}
            textAnchor="middle"
            className="fill-muted-foreground/70 font-mono text-[9px] font-semibold"
          >
            100
          </text>
        </svg>
      </div>

      {/* Animated Counting Readout */}
      <div className="relative z-10 -mt-1 flex items-baseline justify-center gap-0.5">
        <span
          className={`font-display text-[30px] font-bold leading-none tracking-tight tabular-nums sm:text-[34px] ${
            isAmber
              ? "text-[#9A4B06] dark:text-[#F5A623]"
              : "text-[#010528] dark:text-[#FAF6EE]"
          }`}
        >
          {displayNumber}
        </span>
        <span
          className={`font-display text-lg font-bold leading-none sm:text-xl ${
            isAmber
              ? "text-[#D97706] dark:text-[#FCD34D]"
              : "text-[#0077FF] dark:text-[#38BDF8]"
          }`}
        >
          {config.suffix}
        </span>
      </div>

      {/* Metric Title & Subtitle */}
      <p
        className={`relative z-10 mt-1.5 font-bold leading-snug text-foreground ${
          lang === "si" ? "font-sans text-[13.5px] sm:text-sm" : "text-sm sm:text-[15px]"
        }`}
      >
        {label}
      </p>
      <p className="relative z-10 mt-0.5 text-[11px] leading-tight text-muted-foreground">
        {sub}
      </p>
    </button>
  );
}

export function AboutSpeedometerStats({ lang }: { lang: Lang }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === "undefined") return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className="mt-5 grid grid-cols-2 gap-3 sm:gap-3.5"
      aria-label={
        lang === "si"
          ? "ඇකඩමි ප්‍රතිඵල දර්ශක: 70% A සාමාර්ථ සහ 100% සමත් ප්‍රතිශතය"
          : "Academy results gauges: 70% A Grades and 100% Pass Rate"
      }
    >
      {GAUGES.map((gauge) => (
        <SpeedometerCard key={gauge.id} config={gauge} lang={lang} active={inView} />
      ))}
    </div>
  );
}
