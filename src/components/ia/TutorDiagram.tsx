import { useId, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { velocity } from "@/lib/motion";
import type { TutorDiagramData } from "@/lib/client";
import { usePrefs } from "@/lib/prefs";
import { useWords } from "./Forms";
import { InteractiveMathGraph } from "./InteractiveMathGraph";

function VerticalCircleSvg({ diagram }: { diagram: Extract<TutorDiagramData, { kind: "vertical_circle_diagram" }> }) {
  const { lang } = usePrefs();
  const w = useWords();
  const uid = useId().replace(/:/g, "");
  const [expanded, setExpanded] = useState(false);

  // Coordinate transform: circle centre O at (215, 175), radius R = 95 px (math y-up -> SVG y-down)
  const cx = 215;
  const cy = 175;
  const R = 95;
  const toX = (nx: number) => cx + nx * R;
  const toY = (ny: number) => cy - ny * R;

  const qNorm = Array.isArray(diagram.q_norm) && diagram.q_norm.length >= 2 ? diagram.q_norm : [0.745, 0.667];
  const hNorm = Array.isArray(diagram.h_norm) && diagram.h_norm.length >= 2 ? diagram.h_norm : [0.414, 0.852];
  const vxNorm = Number.isFinite(diagram.vx_norm) ? diagram.vx_norm : -0.667;
  const vyNorm = Number.isFinite(diagram.vy_norm) ? diagram.vy_norm : 0.745;
  const px = toX(0);
  const py = toY(-1);
  const qx = toX(qNorm[0] ?? 0.745);
  const qy = toY(qNorm[1] ?? 0.667);
  const hx = toX(hNorm[0] ?? 0.414);
  const hy = toY(hNorm[1] ?? 0.852);

  // Unit tangent vector at Q pointing upward & left (scaled nicely for arrow display)
  const vMag = Math.hypot(vxNorm, vyNorm) || 1;
  const vScale = 58;
  const vEndX = qx + (vxNorm / vMag) * vScale;
  const vEndY = qy - (vyNorm / vMag) * vScale;

  // Projectile curve path (strictly tangent to circle at Q!)
  const projPath =
    diagram.projectile_points && diagram.projectile_points.length > 1
      ? diagram.projectile_points
          .map((pt, i) => `${i === 0 ? "M" : "L"}${toX(pt[0]).toFixed(1)} ${toY(pt[1]).toFixed(1)}`)
          .join(" ")
      : "";

  // Highlighted circular motion arc from P (0,-1) CCW (rightward -> upward) to Q (q_norm)
  const arcLargeFlag = diagram.theta_deg > 180 ? 1 : 0;
  const circularArcPath = `M ${px} ${py} A ${R} ${R} 0 ${arcLargeFlag} 0 ${qx.toFixed(1)} ${qy.toFixed(1)}`;

  const card = (
    <figure
      data-testid="integral-ai-vertical-circle-diagram"
      className="my-3 rounded-2xl border border-border/80 bg-card/95 p-3 shadow-sm"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <figcaption className="text-xs font-semibold text-foreground">
          {lang === "si" ? diagram.title_si : diagram.title_en}
        </figcaption>
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground"
          aria-label={expanded ? "Minimize diagram" : "Enlarge diagram"}
        >
          {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>
      </div>

      <svg
        viewBox="0 0 460 315"
        className="h-auto w-full rounded-xl border border-border/60 bg-background/80"
        role="img"
        aria-label={diagram.title_en}
      >
        <defs>
          <marker id={`vc-arr-${uid}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284c7" />
          </marker>
          <marker id={`vc-arr-warm-${uid}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
          </marker>
          <marker id={`vc-arr-em-${uid}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
        </defs>

        {/* Ground reference through lowest point P */}
        <line x1="35" y1={py} x2="425" y2={py} stroke="currentColor" opacity="0.28" strokeDasharray="4 4" />
        {/* Vertical axis through centre O */}
        <line x1={cx} y1="32" x2={cx} y2={py + 12} stroke="currentColor" opacity="0.25" strokeDasharray="4 4" />

        {/* Full circle (subtle guide) */}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="currentColor" opacity="0.22" strokeWidth="1.5" strokeDasharray="5 4" />

        {/* Stage 1: Taut string circular path P -> Q */}
        <path d={circularArcPath} fill="none" stroke="#0284c7" strokeWidth="3" />

        {/* Stage 3: Parabolic projectile path Q -> H (strictly tangent to circle at Q) */}
        {projPath && (
          <path d={projPath} fill="none" stroke="#d97706" strokeWidth="2.8" strokeDasharray="6 3" />
        )}

        {/* Radius O -> Q and O -> P */}
        <line x1={cx} y1={cy} x2={px} y2={py} stroke="currentColor" opacity="0.5" strokeWidth="1.5" />
        <line x1={cx} y1={cy} x2={qx} y2={qy} stroke="#0284c7" strokeWidth="1.8" strokeDasharray="4 3" />
        <text x={(cx + qx) / 2 - 12} y={(cy + qy) / 2 + 12} fill="currentColor" fontSize="11.5" fontWeight="700">
          a
        </text>
        <text x={cx + 12} y={cy + 26} fill="currentColor" fontSize="11" fontWeight="600">
          θ ≈ {diagram.theta_deg}°
        </text>

        {/* Initial horizontal velocity arrow u at lowest point P (pointing right) */}
        <line
          x1={px}
          y1={py}
          x2={px + 72}
          y2={py}
          stroke="#0284c7"
          strokeWidth="2.6"
          markerEnd={`url(#vc-arr-${uid})`}
        />
        <text x={px + 78} y={py + 4} fill="#0284c7" fontSize="11.5" fontWeight="700" fontFamily="monospace">
          {diagram.u_label}
        </text>

        {/* Tangent velocity arrow v_Q at separation point Q (pointing UPWARD and LEFT) */}
        <line
          x1={qx}
          y1={qy}
          x2={vEndX}
          y2={vEndY}
          stroke="#d97706"
          strokeWidth="2.5"
          markerEnd={`url(#vc-arr-warm-${uid})`}
        />
        {/* Dashed velocity components v_x (left) and v_y (up) */}
        <line x1={qx} y1={qy} x2={vEndX} y2={qy} stroke="#10b981" strokeWidth="1.6" strokeDasharray="3 3" markerEnd={`url(#vc-arr-em-${uid})`} />
        <line x1={qx} y1={qy} x2={qx} y2={vEndY} stroke="#10b981" strokeWidth="1.6" strokeDasharray="3 3" markerEnd={`url(#vc-arr-em-${uid})`} />
        <text x={vEndX - 18} y={qy + 13} fill="#10b981" fontSize="10.5" fontWeight="700">vₓ</text>
        <text x={qx + 6} y={vEndY + 8} fill="#10b981" fontSize="10.5" fontWeight="700">vᵧ</text>
        <text x={vEndX - 6} y={vEndY - 6} fill="#d97706" fontSize="10.5" fontWeight="700" fontFamily="monospace">
          {diagram.v_q_label}
        </text>

        {/* Highest point H dashed height indicator */}
        <line x1="60" y1={hy} x2={hx} y2={hy} stroke="#10b981" opacity="0.55" strokeDasharray="4 3" />
        <line x1="68" y1={py} x2="68" y2={hy} stroke="#10b981" strokeWidth="1.6" />
        <text x="16" y={(py + hy) / 2} fill="#10b981" fontSize="10.5" fontWeight="700" fontFamily="monospace">
          {diagram.h_max_label}
        </text>

        {/* Key Points: O, P, Q, H */}
        <circle cx={cx} cy={cy} r="4" fill="currentColor" />
        <text x={cx - 16} y={cy + 4} fill="currentColor" fontSize="12" fontWeight="700">O</text>

        <circle cx={px} cy={py} r="4.5" fill="#0284c7" stroke="var(--background)" strokeWidth="1.5" />
        <text x={px - 14} y={py + 16} fill="currentColor" fontSize="12" fontWeight="700">P</text>

        <circle cx={qx} cy={qy} r="5.5" fill="#d97706" stroke="var(--background)" strokeWidth="1.5" />
        <text x={qx + 8} y={qy + 4} fill="#d97706" fontSize="12" fontWeight="700">
          Q (T = 0)
        </text>

        <circle cx={hx} cy={hy} r="5.5" fill="#10b981" stroke="var(--background)" strokeWidth="1.5" />
        <text x={hx - 14} y={hy - 10} fill="#10b981" fontSize="11.5" fontWeight="700">
          H (Highest point)
        </text>
      </svg>

      <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-mono text-muted-foreground">
        <span className="rounded-full border border-border px-2 py-0.5 text-foreground">{diagram.cos_theta_label}</span>
        <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
          {diagram.h_max_label}
        </span>
        <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-amber-800 dark:text-amber-300">
          {diagram.delta_x_label}
        </span>
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        {w(
          "Stage 1 (blue): taut circular motion P → Q. Stage 2 (Q): T = 0 above and right of O. Stage 3 (amber): tangent projectile motion upward and leftward to peak H.",
          "අදියර 1 (නිල්): තද තන්තුව යටතේ P → Q වෘත්ත චලිතය. අදියර 2 (Q): T = 0 ලක්ෂ්‍යය. අදියර 3 (තැඹිලි): ඉහළට සහ වමට ස්පර්ශීය ප්‍රක්ෂිප්ත පථය H දක්වා.",
        )}
      </p>
    </figure>
  );

  if (expanded) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setExpanded(false)}>
        <div className="w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>{card}</div>
      </div>
    );
  }
  return card;
}

function UnitCircleSvg({ diagram }: { diagram: Extract<TutorDiagramData, { kind: "unit_circle_diagram" }> }) {
  const { lang } = usePrefs();
  const w = useWords();
  const [angleDeg, setAngleDeg] = useState<number>(diagram.angle_deg || 38);
  const [expanded, setExpanded] = useState(false);

  const cx = 210;
  const cy = 155;
  const R = 104;
  const rad = (angleDeg * Math.PI) / 180;
  const cosX = Math.cos(rad);
  const sinX = Math.sin(rad);
  const px = cx + cosX * R;
  const py = cy - sinX * R;

  const arcR = 28;
  const arcEndX = cx + Math.cos(rad) * arcR;
  const arcEndY = cy - Math.sin(rad) * arcR;
  const largeArc = angleDeg > 180 ? 1 : 0;
  const angleArcPath = angleDeg > 2 && angleDeg < 358
    ? `M ${cx + arcR} ${cy} A ${arcR} ${arcR} 0 ${largeArc} 0 ${arcEndX.toFixed(1)} ${arcEndY.toFixed(1)}`
    : "";

  const card = (
    <figure
      data-testid="integral-ai-unit-circle-diagram"
      className="my-3 rounded-2xl border border-border/80 bg-card/95 p-3 shadow-sm"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <figcaption className="text-xs font-semibold text-foreground">
          {lang === "si" ? diagram.title_si : diagram.title_en}
        </figcaption>
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="rounded-lg border border-border bg-background/80 p-1 text-muted-foreground hover:text-foreground"
          aria-label={expanded ? "Minimize diagram" : "Enlarge diagram"}
        >
          {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>
      </div>

      <svg
        viewBox="0 0 420 310"
        className="h-auto w-full rounded-xl border border-border/60 bg-background/85"
        role="img"
        aria-label={diagram.textEquivalent}
      >
        {/* Subtle coordinate grid */}
        <line x1="42" y1={cy} x2="378" y2={cy} stroke="currentColor" opacity="0.45" strokeWidth="1.4" />
        <line x1={cx} y1="22" x2={cx} y2="288" stroke="currentColor" opacity="0.45" strokeWidth="1.4" />
        <text x="366" y={cy - 8} fill="currentColor" fontSize="11.5" fontWeight="700">x</text>
        <text x={cx + 8} y="32" fill="currentColor" fontSize="11.5" fontWeight="700">y</text>

        {/* Unit Circle (r = 1) */}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#0284c7" strokeWidth="2.4" />

        {/* Shaded right-angled triangle O -> (cos x, 0) -> P(cos x, sin x) */}
        <polygon
          points={`${cx},${cy} ${px.toFixed(1)},${cy} ${px.toFixed(1)},${py.toFixed(1)}`}
          fill="#0284c7"
          fillOpacity="0.14"
        />

        {/* Horizontal leg: cos x */}
        <line x1={cx} y1={cy} x2={px} y2={cy} stroke="#0284c7" strokeWidth="2.8" />
        {/* Vertical leg: sin x */}
        <line x1={px} y1={cy} x2={px} y2={py} stroke="#d97706" strokeWidth="2.8" />
        {/* Hypotenuse (radius = 1) */}
        <line x1={cx} y1={cy} x2={px} y2={py} stroke="#10b981" strokeWidth="2.8" />

        {/* Right-angle marker at foot (cos x, 0) */}
        {Math.abs(cosX) > 0.15 && Math.abs(sinX) > 0.15 && (
          <path
            d={`M ${(px - Math.sign(cosX) * 9).toFixed(1)} ${cy} L ${(px - Math.sign(cosX) * 9).toFixed(1)} ${(cy - Math.sign(sinX) * 9).toFixed(1)} L ${px.toFixed(1)} ${(cy - Math.sign(sinX) * 9).toFixed(1)}`}
            fill="none"
            stroke="currentColor"
            opacity="0.65"
            strokeWidth="1.3"
          />
        )}

        {/* Angle arc x */}
        {angleArcPath && <path d={angleArcPath} fill="none" stroke="#d97706" strokeWidth="2" />}
        <text x={cx + 32} y={cy - 10} fill="#d97706" fontSize="11.5" fontWeight="700">
          x = {angleDeg}°
        </text>

        {/* Axis tick labels ±1 */}
        <text x={cx + R + 6} y={cy + 14} fill="currentColor" opacity="0.7" fontSize="10.5" fontFamily="monospace">(1, 0)</text>
        <text x={cx - R - 34} y={cy + 14} fill="currentColor" opacity="0.7" fontSize="10.5" fontFamily="monospace">(-1, 0)</text>
        <text x={cx + 6} y={cy - R - 6} fill="currentColor" opacity="0.7" fontSize="10.5" fontFamily="monospace">(0, 1)</text>
        <text x={cx + 6} y={cy + R + 14} fill="currentColor" opacity="0.7" fontSize="10.5" fontFamily="monospace">(0, -1)</text>

        {/* Leg & Radius labels */}
        <text x={(cx + px) / 2 - 14} y={cy + (sinX >= 0 ? 16 : -8)} fill="#0284c7" fontSize="11.5" fontWeight="700">
          cos x
        </text>
        <text x={px + (cosX >= 0 ? 7 : -34)} y={(cy + py) / 2 + 4} fill="#d97706" fontSize="11.5" fontWeight="700">
          sin x
        </text>
        <text x={(cx + px) / 2 - 12} y={(cy + py) / 2 - 8} fill="#10b981" fontSize="11.5" fontWeight="700">
          r = 1
        </text>

        {/* Origin O and Point P(cos x, sin x) */}
        <circle cx={cx} cy={cy} r="3.5" fill="currentColor" />
        <text x={cx - 14} y={cy + 15} fill="currentColor" fontSize="11" fontWeight="700">O</text>
        <circle cx={px} cy={py} r="5.5" fill="#d97706" stroke="var(--background)" strokeWidth="1.6" />
        <text x={px + (cosX >= 0 ? 8 : -78)} y={py + (sinX >= 0 ? -8 : 16)} fill="currentColor" fontSize="11.5" fontWeight="700">
          P(cos x, sin x)
        </text>
      </svg>

      {/* Interactive angle explorer slider */}
      <div className="mt-2.5 flex flex-wrap items-center gap-3 rounded-xl border border-border/70 bg-secondary/25 px-3 py-2 text-[11px]">
        <label className="flex flex-1 items-center gap-2 font-semibold">
          <span>{w("Angle x:", "කෝණය x:")}</span>
          <input
            type="range"
            min={0}
            max={360}
            step={1}
            value={angleDeg}
            onChange={(e) => setAngleDeg(Number(e.target.value))}
            className="flex-1 accent-primary"
            aria-label="Unit circle angle"
          />
          <span className="w-10 text-right font-mono">{angleDeg}°</span>
        </label>
        <div className="flex flex-wrap gap-1.5 font-mono">
          <span className="rounded-full border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-sky-700 dark:text-sky-300">
            cos x = {cosX.toFixed(3)}
          </span>
          <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-amber-800 dark:text-amber-300">
            sin x = {sinX.toFixed(3)}
          </span>
          <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
            sin²x + cos²x = {(sinX * sinX + cosX * cosX).toFixed(3)}
          </span>
        </div>
      </div>
    </figure>
  );

  if (expanded) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setExpanded(false)}>
        <div className="w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>{card}</div>
      </div>
    );
  }
  return card;
}

export function TutorDiagram({ diagram }: { diagram: TutorDiagramData }) {
  const w = useWords();
  const uid = useId().replace(/:/g, "");

  if (diagram.kind === "interactive_plot" || diagram.kind === "dynamic_graph") {
    return <InteractiveMathGraph spec={diagram} />;
  }

  if (diagram.kind === "vertical_circle_diagram") {
    return <VerticalCircleSvg diagram={diagram} />;
  }

  if (diagram.kind === "unit_circle_diagram") {
    return <UnitCircleSvg diagram={diagram} />;
  }

  if (diagram.kind === "velocity-time") {
    const x = (s: number) => 72 + s * 70;
    const y = (v: number) => 139 - v * 46;
    const showPos = diagram.highlight === "positive" || diagram.highlight === "both";
    const showNeg = diagram.highlight === "negative" || diagram.highlight === "both";
    const gridId = `tutorGrid-${uid}`;

    return (
      <figure className="my-3 rounded-2xl border border-border bg-background/85 p-3">
        <figcaption className="mb-2 text-xs font-semibold text-foreground">
          {diagram.title}
        </figcaption>
        <svg
          viewBox="0 0 420 275"
          className="h-auto w-full max-w-full"
          role="img"
          aria-label={diagram.textEquivalent}
        >
          <defs>
            <pattern id={gridId} width="23" height="23" patternUnits="userSpaceOnUse">
              <path d="M 23 0 H 0 V 23" fill="none" stroke="currentColor" opacity=".10" />
            </pattern>
          </defs>
          <rect width="420" height="275" fill={`url(#${gridId})`} />
          {showPos && <path d="M72 47V139H212Z" fill="var(--primary)" opacity=".34" />}
          {showNeg && <path d="M212 139H352V231Z" fill="var(--warm)" opacity=".36" />}
          <g stroke="currentColor" opacity=".65" fill="none">
            <path d="M44 139H385l-6 -4m6 4 -6 4M72 245V25l-4 6m4 -6 4 6" />
          </g>
          <path
            d={`M${x(0)} ${y(velocity(0))} L${x(4)} ${y(velocity(4))}`}
            stroke="var(--primary)"
            strokeWidth="3.5"
            fill="none"
          />
          {[0, 2, 4].map((s) => (
            <circle
              key={s}
              cx={x(s)}
              cy={y(velocity(s))}
              r="5"
              fill={s === 4 && showNeg ? "var(--warm)" : "var(--electric)"}
              stroke="currentColor"
            />
          ))}
          <g fill="currentColor" fontFamily="monospace" fontSize="13">
            <text x="48" y="51">2</text>
            <text x="43" y="235">−2</text>
            <text x="56" y="156">0</text>
            <text x="207" y="160">2</text>
            <text x="348" y="129">4</text>
            <text x="82" y="22">{diagram.yLabel}</text>
            <text x="348" y="114" textAnchor="middle">{diagram.xLabel}</text>
          </g>
          {showPos && (
            <text x="92" y="118" className="areaLabel">
              +2 m
            </text>
          )}
          {showNeg && (
            <text x="278" y="186" className="areaLabel">
              −2 m
            </text>
          )}
        </svg>
        <details className="mt-2 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-semibold text-foreground">
            {w("Text description of diagram", "ප්‍රස්තාරයේ පෙළ විස්තරය")}
          </summary>
          <p className="mt-1 leading-relaxed">{diagram.textEquivalent}</p>
        </details>
      </figure>
    );
  }

  // Inclined plane free-body force diagram
  return (
    <figure className="my-3 rounded-2xl border border-border bg-background/85 p-3">
      <figcaption className="mb-2 text-xs font-semibold text-foreground">
        {diagram.title}
      </figcaption>
      <svg
        viewBox="0 0 420 250"
        className="h-auto w-full max-w-full"
        role="img"
        aria-label={diagram.textEquivalent}
      >
        <defs>
          <marker
            id={`arrow-${uid}`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
          </marker>
        </defs>
        {/* Ground and inclined plane */}
        <line x1="40" y1="210" x2="380" y2="210" stroke="currentColor" strokeWidth="2" opacity=".6" />
        <line x1="60" y1="210" x2="340" y2="70" stroke="var(--primary)" strokeWidth="3" />
        {/* Angle arc */}
        <path d="M 112 210 A 52 52 0 0 0 104 188" fill="none" stroke="var(--warm)" strokeWidth="2" />
        <text x="120" y="201" fill="currentColor" fontSize="14" fontWeight="600">
          {diagram.angleLabel}
        </text>
        {/* Block rotated along plane (-26.57 deg) */}
        <g transform="translate(200,140) rotate(-26.57)">
          <rect
            x="-26"
            y="-34"
            width="52"
            height="34"
            rx="4"
            fill="var(--primary)"
            fillOpacity=".22"
            stroke="var(--primary)"
            strokeWidth="2.5"
          />
          <text x="-7" y="-12" fill="currentColor" fontSize="14" fontWeight="700">
            m
          </text>
          {/* Normal reaction R perpendicular up */}
          <line
            x1="0"
            y1="-34"
            x2="0"
            y2="-92"
            stroke="var(--electric)"
            strokeWidth="2.5"
            markerEnd={`url(#arrow-${uid})`}
          />
          <text x="8" y="-76" fill="var(--electric)" fontSize="13" fontWeight="700">
            R (N)
          </text>
          {/* Conditional friction F up the plane (dashed: rough plane only, opposes downward tendency) */}
          <line
            x1="26"
            y1="-17"
            x2="86"
            y2="-17"
            stroke="var(--warm)"
            strokeWidth="2.5"
            strokeDasharray="5 3"
            markerEnd={`url(#arrow-${uid})`}
          />
          <text x="38" y="-26" fill="var(--warm)" fontSize="11.5" fontWeight="700">
            F (rough only)
          </text>
        </g>
        {/* Weight mg vertically downward from center of mass */}
        <line
          x1="193"
          y1="126"
          x2="193"
          y2="205"
          stroke="currentColor"
          strokeWidth="2.5"
          markerEnd={`url(#arrow-${uid})`}
        />
        <text x="202" y="198" fill="currentColor" fontSize="13" fontWeight="700">
          mg (N)
        </text>
      </svg>
      <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
        {diagram.forces.map((f) => (
          <span key={f.symbol} className="rounded-full border border-border px-2 py-0.5">
            {f.label}
          </span>
        ))}
      </div>
      {diagram.assumptions && (
        <p className="mt-2 text-[11px] text-muted-foreground leading-relaxed">
          {diagram.assumptions}
        </p>
      )}
      <details className="mt-2 text-xs text-muted-foreground">
        <summary className="cursor-pointer font-semibold text-foreground">
          {w("Text description of diagram", "රූප සටහනේ පෙළ විස්තරය")}
        </summary>
        <p className="mt-1 leading-relaxed">{diagram.textEquivalent}</p>
      </details>
    </figure>
  );
}
