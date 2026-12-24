import { useId, useMemo, useRef, useState } from "react";
import { Eye, EyeOff, Grid, Maximize2, Minimize2, RotateCcw, Tag, ZoomIn, ZoomOut } from "lucide-react";
import type { TutorDiagramData } from "@/lib/client";
import { usePrefs } from "@/lib/prefs";

type LegacyPlotSpec = Extract<TutorDiagramData, { kind: "interactive_plot" }>;
type DynamicGraphSpec = Extract<TutorDiagramData, { kind: "dynamic_graph" }>;

const MARKER_COLORS: Record<string, string> = {
  local_maximum: "#10b981",
  local_minimum: "#f59e0b",
  inflection: "#8b5cf6",
  horizontal_inflection: "#8b5cf6",
  root: "#0284c7",
  target: "#ef4444",
  intercept: "#64748b",
};

function DynamicFunctionGraph({ spec }: { spec: DynamicGraphSpec }) {
  const { lang } = usePrefs();
  const uid = useId().replace(/:/g, "");
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ dx: 0, dy: 0 });
  const [showGrid, setShowGrid] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [hiddenCurves, setHiddenCurves] = useState<Record<string, boolean>>({});
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<{ x: number; y: number; label: string; kind: string } | null>(null);

  const draggingRef = useRef<{ active: boolean; startX: number; startY: number; origDx: number; origDy: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origDx: 0,
    origDy: 0,
  });

  const W = 520;
  const H = 320;
  const PAD = 42;

  const [xMinBase, xMaxBase] = spec.domain;
  const [yMinBase, yMaxBase] = spec.range;
  const xMid = (xMinBase + xMaxBase) / 2 + pan.dx;
  const yMid = (yMinBase + yMaxBase) / 2 + pan.dy;
  const xHalf = Math.max(0.5, (xMaxBase - xMinBase) / (2 * zoom));
  const yHalf = Math.max(0.5, (yMaxBase - yMinBase) / (2 * zoom));
  const xMin = xMid - xHalf;
  const xMax = xMid + xHalf;
  const yMin = yMid - yHalf;
  const yMax = yMid + yHalf;

  const toX = (x: number) => PAD + ((x - xMin) / (xMax - xMin)) * (W - PAD * 2);
  const toY = (y: number) => H - PAD - ((y - yMin) / (yMax - yMin)) * (H - PAD * 2);
  const fromSvgX = (sx: number) => xMin + ((sx - PAD) / (W - PAD * 2)) * (xMax - xMin);
  const fromSvgY = (sy: number) => yMin + ((H - PAD - sy) / (H - PAD * 2)) * (yMax - yMin);

  const reset = () => {
    setZoom(1);
    setPan({ dx: 0, dy: 0 });
    setSelectedPoint(null);
    setHiddenCurves({});
  };

  const toggleCurve = (id: string) => {
    setHiddenCurves((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const xAxisY = toY(0);
  const yAxisX = toX(0);
  const clampedXAxisY = Math.min(H - PAD, Math.max(PAD, xAxisY));
  const clampedYAxisX = Math.min(W - PAD, Math.max(PAD, yAxisX));

  // Generate clean numeric tick marks
  const xTicks = useMemo(() => {
    const span = xMax - xMin;
    const rawStep = span / 6;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep || 1)));
    const norm = rawStep / mag;
    const step = (norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10) * mag;
    const start = Math.ceil(xMin / step) * step;
    const out: number[] = [];
    for (let v = start; v <= xMax + 1e-6; v += step) {
      if (out.length > 14) break;
      out.push(Number(v.toFixed(4)));
    }
    return out;
  }, [xMin, xMax]);

  const yTicks = useMemo(() => {
    const span = yMax - yMin;
    const rawStep = span / 5;
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep || 1)));
    const norm = rawStep / mag;
    const step = (norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10) * mag;
    const start = Math.ceil(yMin / step) * step;
    const out: number[] = [];
    for (let v = start; v <= yMax + 1e-6; v += step) {
      if (out.length > 12) break;
      out.push(Number(v.toFixed(4)));
    }
    return out;
  }, [yMin, yMax]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origDx: pan.dx,
      origDy: pan.dy,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const sx = ((e.clientX - rect.left) / rect.width) * W;
    const sy = ((e.clientY - rect.top) / rect.height) * H;
    if (sx >= PAD && sx <= W - PAD && sy >= PAD && sy <= H - PAD) {
      setHoverCoord({ x: fromSvgX(sx), y: fromSvgY(sy) });
    } else {
      setHoverCoord(null);
    }

    if (draggingRef.current.active) {
      const pxDx = e.clientX - draggingRef.current.startX;
      const pxDy = e.clientY - draggingRef.current.startY;
      const worldDx = -(pxDx / rect.width) * (xMax - xMin);
      const worldDy = (pxDy / rect.height) * (yMax - yMin);
      setPan({ dx: draggingRef.current.origDx + worldDx, dy: draggingRef.current.origDy + worldDy });
    }
  };

  const handlePointerUp = () => {
    draggingRef.current.active = false;
  };

  const visibleCurves = spec.curves.filter((c) => !hiddenCurves[c.id]);

  const graphBody = (
    <figure
      data-testid="integral-ai-dynamic-graph"
      data-graph-kind="dynamic_graph"
      data-graph-exprs={spec.curves.map((c) => c.expr).join(" | ")}
      className="my-3 rounded-2xl border border-border/80 bg-card/95 p-3 shadow-sm"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-xs font-semibold text-foreground">
          {lang === "si" ? spec.title_si : spec.title_en}
        </figcaption>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className={`rounded-lg border px-1.5 py-1 text-[11px] ${showGrid ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-background/80 text-muted-foreground"}`}
            aria-label="Toggle grid"
            title="Toggle grid"
          >
            <Grid className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowLabels((l) => !l)}
            className={`rounded-lg border px-1.5 py-1 text-[11px] ${showLabels ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-background/80 text-muted-foreground"}`}
            aria-label="Toggle labels"
            title="Toggle labels"
          >
            <Tag className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.35).toFixed(2))))}
            className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground"
            aria-label="Zoom in"
            title="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.35).toFixed(2))))}
            className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground"
            aria-label="Zoom out"
            title="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={reset}
            className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground"
            aria-label="Reset graph"
            title="Reset view"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground"
            aria-label={expanded ? "Minimize graph" : "Expand graph"}
            title={expanded ? "Minimize" : "Full screen"}
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Curve Legend & Individual Curve Toggles */}
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        {spec.curves.map((c) => {
          const isHidden = Boolean(hiddenCurves[c.id]);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => toggleCurve(c.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium transition ${
                isHidden
                  ? "border-border/60 bg-muted/40 text-muted-foreground line-through opacity-60"
                  : "border-border bg-background/90 text-foreground"
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
              <span>{c.label}</span>
              {isHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3 opacity-60" />}
            </button>
          );
        })}
        {hoverCoord && (
          <span className="ml-auto rounded-md bg-muted/80 px-2 py-0.5 font-mono text-[10px] text-foreground">
            ({hoverCoord.x.toFixed(2)}, {hoverCoord.y.toFixed(2)})
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full cursor-grab select-none rounded-xl border border-border/60 bg-background/80 active:cursor-grabbing"
        role="img"
        aria-label={lang === "si" ? spec.title_si : spec.title_en}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          draggingRef.current.active = false;
          setHoverCoord(null);
        }}
      >
        <defs>
          <clipPath id={`dclip-${uid}`}>
            <rect x={PAD} y={PAD} width={W - PAD * 2} height={H - PAD * 2} />
          </clipPath>
        </defs>

        {/* Grid Lines */}
        {showGrid && (
          <g stroke="currentColor" opacity="0.1" strokeWidth="1">
            {xTicks.map((tv) => (
              <line key={`gx-${tv}`} x1={toX(tv)} y1={PAD} x2={toX(tv)} y2={H - PAD} />
            ))}
            {yTicks.map((tv) => (
              <line key={`gy-${tv}`} x1={PAD} y1={toY(tv)} x2={W - PAD} y2={toY(tv)} />
            ))}
          </g>
        )}

        {/* Coordinate Axes */}
        <g stroke="currentColor" opacity="0.55" strokeWidth="1.3">
          <line x1={PAD} y1={clampedXAxisY} x2={W - PAD} y2={clampedXAxisY} />
          <line x1={clampedYAxisX} y1={PAD} x2={clampedYAxisX} y2={H - PAD} />
        </g>

        {/* Tick labels */}
        <g fill="currentColor" fontSize="9.5" fontFamily="monospace" opacity="0.72">
          {xTicks.map((tv) => {
            if (Math.abs(tv) < 1e-6) return null;
            const sx = toX(tv);
            return (
              <text key={`tx-${tv}`} x={sx} y={H - PAD + 14} textAnchor="middle">
                {tv}
              </text>
            );
          })}
          {yTicks.map((tv) => {
            if (Math.abs(tv) < 1e-6) return null;
            const sy = toY(tv);
            return (
              <text key={`ty-${tv}`} x={PAD - 6} y={sy + 3} textAnchor="end">
                {tv}
              </text>
            );
          })}
          <text x={W - PAD - 4} y={clampedXAxisY - 6} textAnchor="end" fontWeight="700">
            {spec.xLabel}
          </text>
          <text x={clampedYAxisX + 6} y={PAD + 11} fontWeight="700">
            {spec.yLabel}
          </text>
        </g>

        <g clipPath={`url(#dclip-${uid})`}>
          {/* Vertical & Horizontal Asymptotes */}
          {visibleCurves.map((c) => (
            <g key={`asym-${c.id}`}>
              {(c.vertical_asymptotes || []).map((va, idx) => {
                const ax = toX(va.x);
                return (
                  <g key={`va-${idx}`}>
                    <line
                      x1={ax}
                      y1={PAD}
                      x2={ax}
                      y2={H - PAD}
                      stroke="#ef4444"
                      strokeWidth="1.6"
                      strokeDasharray="6 4"
                      opacity="0.85"
                    />
                    {showLabels && (
                      <text
                        x={Math.min(W - PAD - 42, ax + 5)}
                        y={PAD + 16}
                        fill="#ef4444"
                        fontSize="10.5"
                        fontFamily="monospace"
                        fontWeight="700"
                      >
                        {va.label}
                      </text>
                    )}
                  </g>
                );
              })}
              {(c.horizontal_asymptotes || []).map((ha, idx) => {
                const ay = toY(ha.y);
                return (
                  <line
                    key={`ha-${idx}`}
                    x1={PAD}
                    y1={ay}
                    x2={W - PAD}
                    y2={ay}
                    stroke="#64748b"
                    strokeWidth="1.2"
                    strokeDasharray="5 4"
                    opacity="0.65"
                  />
                );
              })}
            </g>
          ))}

          {/* Discontinuity-Safe Curve Branches (NEVER connected across asymptotes or holes!) */}
          {visibleCurves.map((c) => (
            <g key={`branches-${c.id}`}>
              {(c.branches || []).map((branch, bi) => {
                if (!branch || branch.length < 2) return null;
                const d = branch
                  .map((pt, pi) => `${pi === 0 ? "M" : "L"}${toX(pt[0]).toFixed(1)} ${toY(pt[1]).toFixed(1)}`)
                  .join(" ");
                return (
                  <path
                    key={`b-${bi}`}
                    d={d}
                    fill="none"
                    stroke={c.color}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              })}
            </g>
          ))}

          {/* Removable Discontinuities (Crisp Hollow Open Circles!) */}
          {visibleCurves.map((c) =>
            (c.holes || []).map((hole, hi) => {
              const hx = toX(hole.x);
              const hy = toY(hole.y);
              return (
                <g
                  key={`hole-${c.id}-${hi}`}
                  className="cursor-pointer"
                  onClick={() => setSelectedPoint({ x: hole.x, y: hole.y, label: hole.label, kind: "removable_discontinuity" })}
                >
                  <circle
                    cx={hx}
                    cy={hy}
                    r="5.5"
                    fill="var(--background)"
                    stroke={c.color}
                    strokeWidth="2.5"
                  />
                  {showLabels && (
                    <text
                      x={Math.min(W - PAD - 78, hx + 8)}
                      y={Math.max(PAD + 14, hy - 8)}
                      fill="currentColor"
                      fontSize="10.5"
                      fontFamily="monospace"
                      fontWeight="700"
                    >
                      {hole.label}
                    </text>
                  )}
                </g>
              );
            }),
          )}

          {/* SymPy-Computed Stationary, Inflection, Root & Target Markers */}
          {visibleCurves.map((c) =>
            (c.markers || []).map((mk, mi) => {
              const mx = toX(mk.x);
              const my = toY(mk.y);
              const col = MARKER_COLORS[mk.kind] || c.color;
              // Keep multi-curve charts super legible: always label turning/inflection/target points; stagger root labels on single-curve charts and let users click/hover roots on multi-curve charts
              const showMarkerLabel =
                showLabels &&
                mk.kind !== "intercept" &&
                (mk.kind !== "root" || visibleCurves.length === 1);
              const yOffset =
                mk.kind === "local_minimum"
                  ? 16
                  : mk.kind === "root" && mi % 2 === 1
                    ? 15
                    : -8;
              return (
                <g
                  key={`mk-${c.id}-${mi}`}
                  className="cursor-pointer"
                  onClick={() => setSelectedPoint(mk)}
                >
                  <circle cx={mx} cy={my} r="4.8" fill={col} stroke="var(--background)" strokeWidth="1.5" />
                  {showMarkerLabel && (
                    <text
                      x={Math.min(W - PAD - 85, Math.max(PAD + 4, mx + 7))}
                      y={Math.max(PAD + 14, Math.min(H - PAD - 6, my + yOffset))}
                      fill="currentColor"
                      fontSize="10"
                      fontFamily="monospace"
                      fontWeight="600"
                    >
                      {mk.label}
                    </text>
                  )}
                </g>
              );
            }),
          )}

          {/* Extra Target / Comparison Markers */}
          {(spec.extra_markers || []).map((mk, ei) => {
            const mx = toX(mk.x);
            const my = toY(mk.y);
            const col = MARKER_COLORS[mk.kind] || "#ef4444";
            return (
              <g key={`extra-${ei}`} className="cursor-pointer" onClick={() => setSelectedPoint(mk)}>
                <circle cx={mx} cy={my} r="5.5" fill={col} stroke="var(--background)" strokeWidth="1.8" />
                {showLabels && (
                  <text
                    x={Math.min(W - PAD - 95, Math.max(PAD + 4, mx + 8))}
                    y={Math.max(PAD + 14, my - 8)}
                    fill={col}
                    fontSize="10.5"
                    fontFamily="monospace"
                    fontWeight="700"
                  >
                    {mk.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Subtle Hover Crosshair */}
          {hoverCoord && (
            <g stroke="currentColor" opacity="0.22" strokeWidth="1" strokeDasharray="3 3" pointerEvents="none">
              <line x1={toX(hoverCoord.x)} y1={PAD} x2={toX(hoverCoord.x)} y2={H - PAD} />
              <line x1={PAD} y1={toY(hoverCoord.y)} x2={W - PAD} y2={toY(hoverCoord.y)} />
            </g>
          )}
        </g>
      </svg>

      {/* Selected Point Inspector or Summary Note */}
      {(selectedPoint || spec.summary_note) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/60 px-2.5 py-1.5 font-mono text-[11px] text-foreground">
          <span>
            {selectedPoint
              ? `${selectedPoint.label} · (${selectedPoint.x.toFixed(3)}, ${selectedPoint.y.toFixed(3)})`
              : spec.summary_note}
          </span>
          {selectedPoint && (
            <button
              type="button"
              onClick={() => setSelectedPoint(null)}
              className="text-[10px] font-semibold text-primary hover:underline"
            >
              Clear
            </button>
          )}
        </div>
      )}
    </figure>
  );

  if (expanded) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        onClick={() => setExpanded(false)}
      >
        <div className="w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
          {graphBody}
        </div>
      </div>
    );
  }
  return graphBody;
}

export function InteractiveMathGraph({ spec }: { spec: LegacyPlotSpec | DynamicGraphSpec }) {
  if (spec.kind === "dynamic_graph") {
    return <DynamicFunctionGraph spec={spec} />;
  }
  return <LegacyInteractivePlot spec={spec} />;
}

function LegacyInteractivePlot({ spec }: { spec: LegacyPlotSpec }) {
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
      if (spec.preset === "quadratic_tangent") return p("a", 1) * x * x + p("b", -2) * x + p("c", -3);
      if (spec.preset === "integral_power") return p("a", 1) * x * x;
      if (spec.preset === "integral_arctan") return Math.atan(x) / Math.pow(1 + x, 2);
      if (spec.preset === "projectile") {
        const u = p("u", 20);
        const rad = (p("deg", 45) * Math.PI) / 180;
        const cos = Math.cos(rad);
        return x * Math.tan(rad) - (9.8 * x * x) / (2 * u * u * cos * cos);
      }
      if (spec.preset === "trig_wave") return p("A", 1) * Math.sin(p("B", 1) * x);
      return 0;
    };
    if (spec.preset !== "complex_plane") {
      for (let i = 0; i <= samples; i++) {
        const x = xMin + (i / samples) * (xMax - xMin);
        const y = fn(x);
        if (Number.isFinite(y) && (spec.preset !== "projectile" || y >= -0.5)) pts.push({ x, y });
      }
    }
    const curvePath =
      pts.length > 1
        ? pts.map((pt, i) => `${i === 0 ? "M" : "L"}${toX(pt.x).toFixed(1)} ${toY(pt.y).toFixed(1)}`).join(" ")
        : "";
    return { curvePath };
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
          <button type="button" onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))} className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground" aria-label="Zoom in"><ZoomIn className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground" aria-label="Zoom out"><ZoomOut className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={reset} className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground" aria-label="Reset graph"><RotateCcw className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => setExpanded((e) => !e)} className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground" aria-label="Expand graph">{expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}</button>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full rounded-xl border border-border/60 bg-background/70" role="img" aria-label={lang === "si" ? spec.title_si : spec.title_en}>
        <defs>
          <clipPath id={`iclip-${uid}`}>
            <rect x={PAD} y={PAD} width={W - PAD * 2} height={H - PAD * 2} />
          </clipPath>
        </defs>
        <g stroke="currentColor" opacity="0.55" strokeWidth="1.2">
          <line x1={PAD} y1={xAxisY} x2={W - PAD} y2={xAxisY} />
          <line x1={yAxisX} y1={PAD} x2={yAxisX} y2={H - PAD} />
        </g>
        <g clipPath={`url(#iclip-${uid})`}>
          {computed.curvePath && <path d={computed.curvePath} fill="none" stroke="var(--primary)" strokeWidth="2.8" />}
        </g>
      </svg>
    </figure>
  );

  if (expanded) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setExpanded(false)}>
        <div className="w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>{graphBody}</div>
      </div>
    );
  }
  return graphBody;
}
