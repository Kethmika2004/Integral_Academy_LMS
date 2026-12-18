import { useId, useMemo, useState } from "react";
import { Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import type { InteractivePlotSlider } from "@/lib/client";
import { usePrefs } from "@/lib/prefs";

type InteractivePlotSpec = {
  kind: "interactive_plot";
  preset:
    | "quadratic_tangent"
    | "integral_power"
    | "integral_arctan"
    | "projectile"
    | "trig_wave"
    | "complex_plane";
  title_en: string;
  title_si: string;
  xLabel: string;
  yLabel: string;
  domain: [number, number];
  range: [number, number];
  shade?: { from: number; to: number };
  sliders: InteractivePlotSlider[];
  hint_only?: boolean;
};

export function InteractiveMathGraph({ spec }: { spec: InteractivePlotSpec }) {
  const { lang } = usePrefs();
  const uid = useId().replace(/:/g, "");
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [params, setParams] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const s of spec.sliders || []) init[s.id] = s.value;
    return init;
  });

  const reset = () => {
    setZoom(1);
    const init: Record<string, number> = {};
    for (const s of spec.sliders || []) init[s.id] = s.value;
    setParams(init);
  };

  const W = 460;
  const H = 280;
  const PAD = 38;

  const [xMinBase, xMaxBase] = spec.domain;
  const [yMinBase, yMaxBase] = spec.range;
  const xMid = (xMinBase + xMaxBase) / 2;
  const yMid = (yMinBase + yMaxBase) / 2;
  const xMin = xMid + (xMinBase - xMid) / zoom;
  const xMax = xMid + (xMaxBase - xMid) / zoom;
  const yMin = yMid + (yMinBase - yMid) / zoom;
  const yMax = yMid + (yMaxBase - yMid) / zoom;

  const toX = (x: number) => PAD + ((x - xMin) / (xMax - xMin)) * (W - PAD * 2);
  const toY = (y: number) => H - PAD - ((y - yMin) / (yMax - yMin)) * (H - PAD * 2);

  const computed = useMemo(() => {
    const samples = 140;
    const pts: { x: number; y: number }[] = [];
    const p = (k: string, def: number) => params[k] ?? def;
    const fn = (x: number): number => {
      if (spec.preset === "quadratic_tangent") {
        const a = p("a", 1);
        const b = p("b", -2);
        const c = p("c", -3);
        return a * x * x + b * x + c;
      }
      if (spec.preset === "integral_power") {
        const a = p("a", 1);
        return a * x * x;
      }
      if (spec.preset === "integral_arctan") {
        return Math.atan(x) / Math.pow(1 + x, 2);
      }
      if (spec.preset === "projectile") {
        const u = p("u", 20);
        const deg = p("deg", 45);
        const rad = (deg * Math.PI) / 180;
        const g = 9.8;
        const cos = Math.cos(rad);
        return x * Math.tan(rad) - (g * x * x) / (2 * u * u * cos * cos);
      }
      if (spec.preset === "trig_wave") {
        const A = p("A", 1);
        const B = p("B", 1);
        return A * Math.sin(B * x);
      }
      return 0;
    };

    if (spec.preset !== "complex_plane") {
      for (let i = 0; i <= samples; i++) {
        const x = xMin + (i / samples) * (xMax - xMin);
        const y = fn(x);
        if (Number.isFinite(y) && (spec.preset !== "projectile" || y >= -0.5)) {
          pts.push({ x, y });
        }
      }
    }

    const curvePath =
      pts.length > 1
        ? pts
            .map((pt, i) => `${i === 0 ? "M" : "L"}${toX(pt.x).toFixed(1)} ${toY(pt.y).toFixed(1)}`)
            .join(" ")
        : "";

    let shadePath = "";
    let infoLine = "";
    let tangentPath = "";
    let keyPoints: { x: number; y: number; label: string; color: string }[] = [];

    if (spec.preset === "quadratic_tangent") {
      const a = p("a", 1);
      const b = p("b", -2);
      const c = p("c", -3);
      const x0 = p("x0", 1);
      const y0 = fn(x0);
      const slope = 2 * a * x0 + b;
      const tx1 = x0 - 2.2;
      const tx2 = x0 + 2.2;
      tangentPath = `M${toX(tx1).toFixed(1)} ${toY(y0 + slope * (tx1 - x0)).toFixed(1)} L${toX(tx2).toFixed(1)} ${toY(y0 + slope * (tx2 - x0)).toFixed(1)}`;
      keyPoints.push({ x: x0, y: y0, label: `P(${x0}, ${y0.toFixed(1)})`, color: "#f59e0b" });
      if (Math.abs(a) > 0.05) {
        const vx = -b / (2 * a);
        const vy = fn(vx);
        keyPoints.push({ x: vx, y: vy, label: `V(${vx.toFixed(1)}, ${vy.toFixed(1)})`, color: "#10b981" });
        const disc = b * b - 4 * a * c;
        if (disc >= 0) {
          const r1 = (-b - Math.sqrt(disc)) / (2 * a);
          const r2 = (-b + Math.sqrt(disc)) / (2 * a);
          keyPoints.push({ x: r1, y: 0, label: `r₁=${r1.toFixed(1)}`, color: "#0284c7" });
          if (Math.abs(r2 - r1) > 0.05) {
            keyPoints.push({ x: r2, y: 0, label: `r₂=${r2.toFixed(1)}`, color: "#0284c7" });
          }
        }
      }
      infoLine = `y = ${a}x² ${b >= 0 ? "+" : "−"} ${Math.abs(b)}x ${c >= 0 ? "+" : "−"} ${Math.abs(c)}  ·  dy/dx at x₀=${x0}: ${slope.toFixed(2)}`;
    } else if (spec.preset === "integral_power" || spec.preset === "integral_arctan") {
      const from = spec.shade?.from ?? 0;
      const to = p("b", spec.shade?.to ?? 1);
      const shadePts: { x: number; y: number }[] = [];
      let area = 0;
      const steps = 60;
      const dx = (to - from) / steps;
      for (let i = 0; i <= steps; i++) {
        const x = from + i * dx;
        const y = fn(x);
        shadePts.push({ x, y });
        if (i > 0) area += ((fn(x - dx) + y) / 2) * dx;
      }
      if (shadePts.length > 1) {
        shadePath =
          `M${toX(from).toFixed(1)} ${toY(0).toFixed(1)} ` +
          shadePts.map((pt) => `L${toX(pt.x).toFixed(1)} ${toY(pt.y).toFixed(1)}`).join(" ") +
          ` L${toX(to).toFixed(1)} ${toY(0).toFixed(1)} Z`;
      }
      infoLine = spec.hint_only
        ? `Shaded region on [${from}, ${to.toFixed(2)}] (value hidden in hint-only mode)`
        : `Shaded area on [${from}, ${to.toFixed(2)}] ≈ ${area.toFixed(4)}`;
    } else if (spec.preset === "projectile") {
      const u = p("u", 20);
      const deg = p("deg", 45);
      const rad = (deg * Math.PI) / 180;
      const g = 9.8;
      const range = (u * u * Math.sin(2 * rad)) / g;
      const hMax = (u * u * Math.pow(Math.sin(rad), 2)) / (2 * g);
      keyPoints = [
        { x: range / 2, y: hMax, label: `H=${hMax.toFixed(1)}m`, color: "#f59e0b" },
        { x: range, y: 0, label: `R=${range.toFixed(1)}m`, color: "#10b981" },
      ];
      infoLine = `u = ${u} m/s, θ = ${deg}°  ·  Max height = ${hMax.toFixed(2)} m  ·  Range = ${range.toFixed(2)} m`;
    } else if (spec.preset === "trig_wave") {
      const A = p("A", 1);
      const B = p("B", 1);
      infoLine = `y = ${A} sin(${B}x)  ·  Amplitude = ${A}  ·  Period = ${(2 / B).toFixed(2)}π`;
    } else if (spec.preset === "complex_plane") {
      const a = p("a", 3);
      const b = p("b", 2);
      const mod = Math.hypot(a, b);
      const argDeg = (Math.atan2(b, a) * 180) / Math.PI;
      keyPoints = [{ x: a, y: b, label: `z = ${a} ${b >= 0 ? "+" : "−"} ${Math.abs(b)}i`, color: "#f59e0b" }];
      infoLine = `|z| = ${mod.toFixed(3)}  ·  arg(z) = ${argDeg.toFixed(1)}° (${(Math.atan2(b, a)).toFixed(2)} rad)`;
    }

    return { curvePath, shadePath, tangentPath, keyPoints, infoLine };
  }, [spec, params, xMin, xMax, yMin, yMax]);

  const xAxisY = Math.min(H - PAD, Math.max(PAD, toY(0)));
  const yAxisX = Math.min(W - PAD, Math.max(PAD, toX(0)));

  const graphBody = (
    <figure className="my-3 rounded-2xl border border-border/80 bg-card/95 p-3 shadow-sm">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-xs font-semibold text-foreground">
          {lang === "si" ? spec.title_si : spec.title_en}
        </figcaption>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
            className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={reset}
            className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground"
            aria-label="Reset graph"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground"
            aria-label={expanded ? "Minimize graph" : "Expand graph"}
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full rounded-xl border border-border/60 bg-background/70"
        role="img"
        aria-label={lang === "si" ? spec.title_si : spec.title_en}
      >
        <defs>
          <pattern id={`igrid-${uid}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 H 0 V 24" fill="none" stroke="currentColor" opacity="0.09" />
          </pattern>
          <clipPath id={`iclip-${uid}`}>
            <rect x={PAD} y={PAD} width={W - PAD * 2} height={H - PAD * 2} />
          </clipPath>
        </defs>

        <rect width={W} height={H} fill={`url(#igrid-${uid})`} />

        {/* Coordinate axes */}
        <g stroke="currentColor" opacity="0.55" strokeWidth="1.2">
          <line x1={PAD} y1={xAxisY} x2={W - PAD} y2={xAxisY} />
          <line x1={yAxisX} y1={PAD} x2={yAxisX} y2={H - PAD} />
        </g>

        <g clipPath={`url(#iclip-${uid})`}>
          {computed.shadePath && (
            <path d={computed.shadePath} fill="var(--primary)" opacity="0.28" />
          )}
          {computed.curvePath && (
            <path d={computed.curvePath} fill="none" stroke="var(--primary)" strokeWidth="2.8" />
          )}
          {computed.tangentPath && (
            <path
              d={computed.tangentPath}
              fill="none"
              stroke="var(--warm)"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
          )}
          {spec.preset === "complex_plane" && (
            <g>
              <line
                x1={toX(0)}
                y1={toY(0)}
                x2={toX(params["a"] ?? 3)}
                y2={toY(params["b"] ?? 2)}
                stroke="var(--primary)"
                strokeWidth="3"
              />
              <line
                x1={toX(params["a"] ?? 3)}
                y1={toY(0)}
                x2={toX(params["a"] ?? 3)}
                y2={toY(params["b"] ?? 2)}
                stroke="currentColor"
                strokeDasharray="4 3"
                opacity="0.45"
              />
            </g>
          )}
          {computed.keyPoints.map((kp, i) => (
            <g key={i}>
              <circle cx={toX(kp.x)} cy={toY(kp.y)} r="5" fill={kp.color} stroke="var(--background)" strokeWidth="1.5" />
              <text
                x={Math.min(W - PAD - 70, Math.max(PAD + 4, toX(kp.x) + 7))}
                y={Math.max(PAD + 14, toY(kp.y) - 7)}
                fill="currentColor"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="600"
              >
                {kp.label}
              </text>
            </g>
          ))}
        </g>

        {/* Axis labels */}
        <g fill="currentColor" fontSize="11" fontFamily="monospace" opacity="0.8">
          <text x={W - PAD - 28} y={xAxisY - 6}>{spec.xLabel}</text>
          <text x={yAxisX + 6} y={PAD + 12}>{spec.yLabel}</text>
          <text x={PAD} y={H - 12}>{xMin.toFixed(1)}</text>
          <text x={W - PAD - 24} y={H - 12}>{xMax.toFixed(1)}</text>
        </g>
      </svg>

      {computed.infoLine && (
        <p className="mt-2 rounded-lg bg-muted/60 px-2.5 py-1.5 font-mono text-[11px] text-foreground">
          {computed.infoLine}
        </p>
      )}

      {spec.sliders && spec.sliders.length > 0 && (
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {spec.sliders.map((s) => (
            <label key={s.id} className="flex flex-col gap-0.5 text-[11px] text-muted-foreground">
              <span className="flex items-center justify-between font-medium text-foreground">
                <span>{s.label}</span>
                <span className="font-mono text-primary">{params[s.id] ?? s.value}</span>
              </span>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={params[s.id] ?? s.value}
                onChange={(e) => setParams((prev) => ({ ...prev, [s.id]: Number(e.target.value) }))}
                className="h-1.5 w-full cursor-pointer accent-primary"
              />
            </label>
          ))}
        </div>
      )}
    </figure>
  );

  if (expanded) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
        <div className="w-full max-w-3xl">{graphBody}</div>
      </div>
    );
  }
  return graphBody;
}
