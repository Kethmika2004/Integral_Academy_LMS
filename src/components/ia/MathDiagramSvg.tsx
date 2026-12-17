import { useState } from "react";
import { Maximize2, X } from "lucide-react";

type DiagramSpec = {
  kind?: string;
  title_en?: string;
  title_si?: string;
  alt_en?: string;
  alt_si?: string;
  points?: [number, number][];
  xLabel?: string;
  yLabel?: string;
  a?: number;
  b?: number;
  c?: number;
  tMax?: number;
  tPeak?: number;
  t1?: number;
  a1?: number;
  t2?: number;
  a2?: number;
  u?: number;
  angleDeg?: number;
  cliffHeight?: number;
  hasPulley?: boolean;
  rough?: boolean;
  projectileUp?: boolean;
  muLabel?: string;
  m1Label?: string;
  m2Label?: string;
  mTableLabel?: string;
  mHangLabel?: string;
  hLabel?: string;
  accelDir?: string;
  upLabel?: string;
  downLabel?: string;
  accelLabel?: string;
  labelA?: string;
  labelB?: string;
  labelR?: string;
  pA?: string;
  pB?: string;
  pRA?: string;
  pBA?: string;
  pRB?: string;
  pBB?: string;
  aLabel?: string;
  bLabel?: string;
  [key: string]: unknown;
};

function num(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function str(val: unknown, fallback = ""): string {
  return typeof val === "string" && val.trim() ? val.trim() : fallback;
}

function DiagramGraphic({ spec, lang }: { spec: DiagramSpec; lang: "en" | "si" }) {
  const kind = str(spec.kind);
  const title = lang === "si" ? str(spec.title_si, str(spec.title_en)) : str(spec.title_en);
  const alt = lang === "si" ? str(spec.alt_si, str(spec.alt_en, title)) : str(spec.alt_en, title);

  const svgProps = {
    viewBox: "0 0 420 230",
    className: "w-full h-auto max-h-[240px] select-none",
    role: "img" as const,
    "aria-label": alt || "Mathematical diagram",
  };

  if (kind === "vt_graph") {
    const pts = Array.isArray(spec.points)
      ? (spec.points as [number, number][])
      : [
          [0, 0],
          [4, 15],
          [12, 15],
          [18, 0],
        ];
    const maxT = Math.max(...pts.map((p) => num(p[0], 1)), 1);
    const maxV = Math.max(...pts.map((p) => num(p[1], 1)), 1);
    const sx = (t: number) => 56 + (t / maxT) * 320;
    const sy = (v: number) => 185 - (v / maxV) * 135;
    const polyPts = pts.map(([t, v]) => `${sx(num(t, 0)).toFixed(1)},${sy(num(v, 0)).toFixed(1)}`).join(" ");
    const areaPts = `${sx(0).toFixed(1)},${sy(0).toFixed(1)} ${polyPts} ${sx(num(pts[pts.length - 1]?.[0], maxT)).toFixed(1)},${sy(0).toFixed(1)}`;
    return (
      <svg {...svgProps}>
        <title>{title || "Velocity-Time Graph"}</title>
        <desc>{alt}</desc>
        <defs>
          <linearGradient id="iaVtFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0284C7" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#0284C7" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        <line x1="56" y1="185" x2="395" y2="185" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.8" />
        <line x1="56" y1="185" x2="56" y2="28" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.8" />
        <polygon points={areaPts} fill="url(#iaVtFill)" />
        <polyline points={polyPts} fill="none" stroke="#0284C7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {pts.map(([t, v], idx) => {
          const tn = num(t, 0);
          const vn = num(v, 0);
          return (
          <g key={idx}>
            {vn > 0 && (
              <line
                x1={sx(tn)}
                y1={sy(vn)}
                x2={sx(tn)}
                y2={185}
                stroke="currentColor"
                strokeOpacity="0.24"
                strokeDasharray="4 4"
              />
            )}
            <circle cx={sx(tn)} cy={sy(vn)} r="4" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.5" />
            <text x={sx(tn)} y={203} textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.8">
              {tn}
            </text>
          </g>
          );
        })}
        <text x="48" y={sy(maxV) + 4} textAnchor="end" fontSize="11" fontWeight="600" fill="currentColor">
          {maxV}
        </text>
        <text x="396" y="180" textAnchor="end" fontSize="11" fontWeight="600" fill="currentColor">
          {str(spec.xLabel, "t (s)")}
        </text>
        <text x="64" y="34" fontSize="11" fontWeight="600" fill="currentColor">
          {str(spec.yLabel, "v (m/s)")}
        </text>
      </svg>
    );
  }

  if (kind === "st_graph") {
    const a = num(spec.a, -1);
    const b = num(spec.b, 6);
    const c = num(spec.c, 0);
    const tMax = Math.max(1, num(spec.tMax, 5));
    const tPeak = num(spec.tPeak, -b / (2 * a));
    const samples: [number, number][] = [];
    let yMin = 0;
    let yMax = 1;
    for (let i = 0; i <= 40; i++) {
      const t = (i / 40) * tMax;
      const s = a * t * t + b * t + c;
      samples.push([t, s]);
      yMin = Math.min(yMin, s);
      yMax = Math.max(yMax, s);
    }
    const span = Math.max(1, yMax - yMin);
    const sx = (t: number) => 56 + (t / tMax) * 320;
    const sy = (s: number) => 185 - ((s - yMin) / span) * 135;
    const d = samples.map(([t, s], idx) => `${idx === 0 ? "M" : "L"}${sx(t).toFixed(1)},${sy(s).toFixed(1)}`).join(" ");
    const sPeak = a * tPeak * tPeak + b * tPeak + c;
    return (
      <svg {...svgProps}>
        <title>{title || "Displacement-Time Graph"}</title>
        <desc>{alt}</desc>
        <line x1="56" y1={sy(0)} x2="395" y2={sy(0)} stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.8" />
        <line x1="56" y1="195" x2="56" y2="28" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.8" />
        <path d={d} fill="none" stroke="#0284C7" strokeWidth="3" strokeLinecap="round" />
        <line x1={sx(tPeak)} y1={sy(sPeak)} x2={sx(tPeak)} y2={sy(0)} stroke="#F59E0B" strokeDasharray="4 4" strokeWidth="1.6" />
        <circle cx={sx(tPeak)} cy={sy(sPeak)} r="4.5" fill="#F59E0B" stroke="#fff" strokeWidth="1.5" />
        <text x={sx(tPeak)} y={sy(sPeak) - 10} textAnchor="middle" fontSize="11" fontWeight="600" fill="#D97706">
          v = 0 (t = {tPeak}s)
        </text>
        <text x={sx(tMax)} y={sy(0) + 16} textAnchor="middle" fontSize="11" fill="currentColor">
          t = {tMax}s
        </text>
        <text x="64" y="34" fontSize="11" fontWeight="600" fill="currentColor">s (m)</text>
      </svg>
    );
  }

  if (kind === "at_graph") {
    const t1 = num(spec.t1, 4);
    const a1 = num(spec.a1, 6);
    const t2 = num(spec.t2, 8);
    const a2 = num(spec.a2, -2);
    const maxA = Math.max(Math.abs(a1), Math.abs(a2), 1);
    const sx = (t: number) => 56 + (t / t2) * 320;
    const zeroY = 128;
    const sy = (aVal: number) => zeroY - (aVal / maxA) * 80;
    return (
      <svg {...svgProps}>
        <title>{title || "Acceleration-Time Graph"}</title>
        <desc>{alt}</desc>
        <line x1="56" y1={zeroY} x2="395" y2={zeroY} stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.8" />
        <line x1="56" y1="205" x2="56" y2="28" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.8" />
        <polygon points={`${sx(0)},${zeroY} ${sx(t1)},${sy(a1)} ${sx(t1)},${zeroY}`} fill="#0284C7" fillOpacity="0.22" />
        <rect
          x={sx(t1)}
          y={a2 >= 0 ? sy(a2) : zeroY}
          width={sx(t2) - sx(t1)}
          height={Math.abs(sy(a2) - zeroY)}
          fill="#F59E0B"
          fillOpacity="0.22"
        />
        <polyline
          points={`${sx(0)},${zeroY} ${sx(t1)},${sy(a1)} ${sx(t1)},${sy(a2)} ${sx(t2)},${sy(a2)}`}
          fill="none"
          stroke="#0284C7"
          strokeWidth="2.8"
        />
        <text x={sx(t1)} y={zeroY + 15} textAnchor="middle" fontSize="11" fill="currentColor">t₁={t1}</text>
        <text x={sx(t2)} y={zeroY + 15} textAnchor="middle" fontSize="11" fill="currentColor">t₂={t2}</text>
        <text x="48" y={sy(a1) + 4} textAnchor="end" fontSize="11" fontWeight="600" fill="currentColor">{a1}</text>
        <text x="48" y={sy(a2) + 4} textAnchor="end" fontSize="11" fontWeight="600" fill="currentColor">{a2}</text>
        <text x="64" y="34" fontSize="11" fontWeight="600" fill="currentColor">a (m/s²)</text>
      </svg>
    );
  }

  if (kind === "projectile") {
    const u = num(spec.u, 25);
    const angleDeg = num(spec.angleDeg, 37);
    const cliffH = num(spec.cliffHeight, 0);
    return (
      <svg {...svgProps}>
        <title>{title || "Projectile Trajectory"}</title>
        <desc>{alt}</desc>
        {/* Ground */}
        <line x1="36" y1="190" x2="395" y2="190" stroke="currentColor" strokeOpacity="0.6" strokeWidth="2" />
        {cliffH > 0 ? (
          <>
            <rect x="36" y="70" width="70" height="120" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeOpacity="0.35" />
            <path d="M 106 70 Q 250 70 330 190" fill="none" stroke="#0284C7" strokeWidth="3" strokeDasharray="6 4" />
            <line x1="106" y1="70" x2="178" y2="70" stroke="#F59E0B" strokeWidth="2.8" markerEnd="url(#arrowAmber)" />
            <circle cx="106" cy="70" r="5" fill="#0284C7" />
            <text x="148" y="60" fontSize="12" fontWeight="700" fill="#D97706">u = {u} m/s</text>
            <text x="62" y="135" fontSize="12" fontWeight="600" fill="currentColor">h = {cliffH} m</text>
            <text x="218" y="208" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">Horizontal distance x = ?</text>
          </>
        ) : (
          <>
            <path d="M 65 190 Q 220 20 370 190" fill="none" stroke="#0284C7" strokeWidth="3" strokeDasharray="6 4" />
            <line x1="65" y1="190" x2="132" y2="130" stroke="#F59E0B" strokeWidth="2.8" />
            <path d="M 102 190 A 38 38 0 0 0 92 165" fill="none" stroke="#F59E0B" strokeWidth="1.8" />
            <circle cx="65" cy="190" r="5" fill="#0284C7" />
            <text x="115" y="124" fontSize="12" fontWeight="700" fill="#D97706">u = {u} m/s</text>
            <text x="110" y="182" fontSize="11" fontWeight="600" fill="#D97706">α ({angleDeg}°)</text>
            <text x="220" y="210" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">Range R = ?</text>
          </>
        )}
      </svg>
    );
  }

  if (kind === "inclined_plane") {
    const angleDeg = num(spec.angleDeg, 30);
    const hasPulley = Boolean(spec.hasPulley);
    const rough = Boolean(spec.rough);
    const projectileUp = Boolean(spec.projectileUp);
    return (
      <svg {...svgProps}>
        <title>{title || "Inclined Plane"}</title>
        <desc>{alt}</desc>
        {/* Ground & Triangle */}
        <line x1="40" y1="192" x2="385" y2="192" stroke="currentColor" strokeOpacity="0.6" strokeWidth="2" />
        <polygon points="65,192 315,192 315,72" fill="#0284C7" fillOpacity="0.09" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" />
        <path d="M 115 192 A 50 50 0 0 0 110 170" fill="none" stroke="#F59E0B" strokeWidth="1.8" />
        <text x="126" y="184" fontSize="12" fontWeight="700" fill="#D97706">
          {angleDeg}°
        </text>
        {projectileUp ? (
          <>
            <path d="M 65 192 Q 160 55 270 94" fill="none" stroke="#0284C7" strokeWidth="2.8" strokeDasharray="5 4" />
            <line x1="65" y1="192" x2="112" y2="120" stroke="#F59E0B" strokeWidth="2.6" />
            <text x="118" y="122" fontSize="11" fontWeight="700" fill="#D97706">u (optimal α)</text>
          </>
        ) : (
          <>
            {/* Block on slope */}
            <g transform="translate(195,129) rotate(-25.6)">
              <rect x="-24" y="-22" width="48" height="22" rx="4" fill="#0284C7" fillOpacity="0.22" stroke="#0284C7" strokeWidth="2.2" />
              {/* Normal reaction */}
              <line x1="0" y1="-22" x2="0" y2="-62" stroke="#10B981" strokeWidth="2.2" />
              <text x="7" y="-50" fontSize="11" fontWeight="700" fill="#059669">R</text>
              {rough && (
                <>
                  <line x1="24" y1="-11" x2="66" y2="-11" stroke="#F59E0B" strokeWidth="2.2" />
                  <text x="48" y="-17" fontSize="11" fontWeight="700" fill="#D97706">F = μR</text>
                </>
              )}
            </g>
            {/* Weight vertically down */}
            <line x1="195" y1="129" x2="195" y2="180" stroke="#EF4444" strokeWidth="2.2" />
            <text x="202" y="176" fontSize="11" fontWeight="700" fill="#DC2626">mg</text>
            {hasPulley && (
              <>
                <circle cx="322" cy="66" r="11" fill="none" stroke="currentColor" strokeWidth="2.2" />
                <line x1="212" y1="108" x2="317" y2="57" stroke="#F59E0B" strokeWidth="2" />
                <line x1="333" y1="66" x2="333" y2="134" stroke="#F59E0B" strokeWidth="2" />
                <rect x="319" y="134" width="28" height="24" rx="4" fill="#F59E0B" fillOpacity="0.25" stroke="#D97706" strokeWidth="2" />
                <text x="354" y="150" fontSize="11" fontWeight="700" fill="currentColor">{str(spec.m2Label, "m₂")}</text>
              </>
            )}
          </>
        )}
        {str(spec.muLabel) && (
          <text x="245" y="182" fontSize="11" fontWeight="600" fill="currentColor">{str(spec.muLabel)}</text>
        )}
      </svg>
    );
  }

  if (kind === "pulley") {
    return (
      <svg {...svgProps}>
        <title>{title || "Atwood Pulley"}</title>
        <desc>{alt}</desc>
        <line x1="150" y1="22" x2="270" y2="22" stroke="currentColor" strokeWidth="3" />
        <line x1="210" y1="22" x2="210" y2="56" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="210" cy="68" r="22" fill="#0284C7" fillOpacity="0.12" stroke="#0284C7" strokeWidth="2.6" />
        <circle cx="210" cy="68" r="4" fill="#0284C7" />
        <line x1="188" y1="68" x2="188" y2="152" stroke="#F59E0B" strokeWidth="2.2" />
        <line x1="232" y1="68" x2="232" y2="124" stroke="#F59E0B" strokeWidth="2.2" />
        <rect x="166" y="152" width="44" height="36" rx="6" fill="#0284C7" fillOpacity="0.22" stroke="#0284C7" strokeWidth="2.2" />
        <text x="188" y="174" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">{str(spec.m1Label, "m₁")}</text>
        <rect x="212" y="124" width="40" height="32" rx="6" fill="#F59E0B" fillOpacity="0.22" stroke="#D97706" strokeWidth="2.2" />
        <text x="232" y="144" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">{str(spec.m2Label, "m₂")}</text>
        <text x="174" y="114" textAnchor="end" fontSize="11" fontWeight="700" fill="#D97706">T ↑</text>
        <text x="246" y="102" fontSize="11" fontWeight="700" fill="#D97706">↑ T</text>
      </svg>
    );
  }

  if (kind === "connected_particles") {
    return (
      <svg {...svgProps}>
        <title>{title || "Connected Particles on Rough Table"}</title>
        <desc>{alt}</desc>
        <rect x="40" y="100" width="240" height="14" rx="2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeOpacity="0.45" />
        <line x1="65" y1="114" x2="65" y2="205" stroke="currentColor" strokeOpacity="0.35" strokeWidth="4" />
        <line x1="260" y1="114" x2="260" y2="205" stroke="currentColor" strokeOpacity="0.35" strokeWidth="4" />
        <rect x="105" y="64" width="60" height="36" rx="5" fill="#0284C7" fillOpacity="0.22" stroke="#0284C7" strokeWidth="2.2" />
        <text x="135" y="86" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">{str(spec.mTableLabel, "m₁")}</text>
        <circle cx="286" cy="96" r="12" fill="#0284C7" fillOpacity="0.12" stroke="#0284C7" strokeWidth="2.2" />
        <line x1="165" y1="84" x2="286" y2="84" stroke="#F59E0B" strokeWidth="2.2" />
        <line x1="298" y1="96" x2="298" y2="156" stroke="#F59E0B" strokeWidth="2.2" />
        <rect x="278" y="156" width="40" height="34" rx="5" fill="#F59E0B" fillOpacity="0.22" stroke="#D97706" strokeWidth="2.2" />
        <text x="298" y="177" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">{str(spec.mHangLabel, "m₂")}</text>
        <text x="135" y="132" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">{str(spec.muLabel, "Rough")}</text>
        <text x="225" y="76" textAnchor="middle" fontSize="11" fontWeight="700" fill="#D97706">T →</text>
      </svg>
    );
  }

  if (kind === "circular_motion") {
    return (
      <svg {...svgProps}>
        <title>{title || "Conical Pendulum"}</title>
        <desc>{alt}</desc>
        <line x1="150" y1="24" x2="270" y2="24" stroke="currentColor" strokeWidth="2.8" />
        <line x1="210" y1="24" x2="210" y2="165" stroke="currentColor" strokeOpacity="0.45" strokeDasharray="5 4" strokeWidth="1.6" />
        <ellipse cx="210" cy="165" rx="95" ry="26" fill="#0284C7" fillOpacity="0.1" stroke="#0284C7" strokeWidth="2.2" strokeDasharray="5 4" />
        <line x1="210" y1="24" x2="302" y2="165" stroke="#F59E0B" strokeWidth="2.6" />
        <line x1="210" y1="165" x2="302" y2="165" stroke="#10B981" strokeWidth="1.8" />
        <circle cx="302" cy="165" r="8" fill="#0284C7" stroke="#fff" strokeWidth="2" />
        <text x="198" y="102" textAnchor="end" fontSize="12" fontWeight="700" fill="currentColor">{str(spec.hLabel, "h")}</text>
        <text x="256" y="158" textAnchor="middle" fontSize="11" fontWeight="600" fill="#059669">r</text>
        <text x="224" y="64" fontSize="11" fontWeight="700" fill="#D97706">θ</text>
      </svg>
    );
  }

  if (kind === "free_body") {
    const accelUp = str(spec.accelDir, "up") === "up";
    return (
      <svg {...svgProps}>
        <title>{title || "Free-Body Diagram"}</title>
        <desc>{alt}</desc>
        <rect x="170" y="92" width="80" height="46" rx="8" fill="#0284C7" fillOpacity="0.18" stroke="#0284C7" strokeWidth="2.4" />
        <text x="210" y="119" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor">Body</text>
        <line x1="210" y1="92" x2="210" y2="34" stroke="#10B981" strokeWidth="2.8" />
        <polygon points="210,26 204,38 216,38" fill="#10B981" />
        <text x="222" y="54" fontSize="12" fontWeight="700" fill="#059669">{str(spec.upLabel, "R")}</text>
        <line x1="210" y1="138" x2="210" y2="196" stroke="#EF4444" strokeWidth="2.8" />
        <polygon points="210,204 204,192 216,192" fill="#EF4444" />
        <text x="222" y="186" fontSize="12" fontWeight="700" fill="#DC2626">{str(spec.downLabel, "mg")}</text>
        <line x1="308" y1={accelUp ? 148 : 78} x2="308" y2={accelUp ? 78 : 148} stroke="#F59E0B" strokeWidth="2.6" />
        <polygon
          points={accelUp ? "308,70 302,82 314,82" : "308,156 302,144 314,144"}
          fill="#F59E0B"
        />
        <text x="320" y="118" fontSize="11" fontWeight="700" fill="#D97706">{str(spec.accelLabel, "a")}</text>
      </svg>
    );
  }

  if (kind === "vector_addition") {
    return (
      <svg {...svgProps}>
        <title>{title || "Velocity Triangle"}</title>
        <desc>{alt}</desc>
        {/* Banks */}
        <line x1="40" y1="45" x2="380" y2="45" stroke="#0284C7" strokeOpacity="0.45" strokeWidth="2" />
        <line x1="40" y1="190" x2="380" y2="190" stroke="#0284C7" strokeOpacity="0.45" strokeWidth="2" />
        <line x1="220" y1="190" x2="220" y2="52" stroke="#10B981" strokeWidth="2.8" strokeDasharray="5 4" />
        <line x1="220" y1="190" x2="128" y2="52" stroke="#0284C7" strokeWidth="2.8" />
        <line x1="128" y1="52" x2="220" y2="52" stroke="#F59E0B" strokeWidth="2.8" />
        <text x="152" y="128" textAnchor="end" fontSize="12" fontWeight="700" fill="#0284C7">{str(spec.labelA, "v_b")}</text>
        <text x="174" y="38" textAnchor="middle" fontSize="12" fontWeight="700" fill="#D97706">{str(spec.labelB, "v_w")}</text>
        <text x="232" y="126" fontSize="12" fontWeight="700" fill="#059669">{str(spec.labelR, "v_net")}</text>
      </svg>
    );
  }

  if (kind === "probability_tree") {
    return (
      <svg {...svgProps}>
        <title>{title || "Probability Tree"}</title>
        <desc>{alt}</desc>
        <circle cx="52" cy="115" r="5" fill="#0284C7" />
        <line x1="52" y1="115" x2="178" y2="62" stroke="#0284C7" strokeWidth="2.2" />
        <line x1="52" y1="115" x2="178" y2="168" stroke="#0284C7" strokeWidth="2.2" />
        <text x="110" y="78" fontSize="11" fontWeight="700" fill="#0284C7">{str(spec.pA, "1/2")}</text>
        <text x="110" y="160" fontSize="11" fontWeight="700" fill="#0284C7">{str(spec.pB, "1/2")}</text>
        <text x="184" y="56" fontSize="12" fontWeight="700" fill="currentColor">Box A</text>
        <text x="184" y="180" fontSize="12" fontWeight="700" fill="currentColor">Box B</text>
        <line x1="215" y1="62" x2="335" y2="34" stroke="#EF4444" strokeWidth="2" />
        <line x1="215" y1="62" x2="335" y2="90" stroke="#3B82F6" strokeWidth="2" />
        <line x1="215" y1="168" x2="335" y2="140" stroke="#EF4444" strokeWidth="2" />
        <line x1="215" y1="168" x2="335" y2="196" stroke="#3B82F6" strokeWidth="2" />
        <text x="275" y="42" fontSize="11" fill="#DC2626">{str(spec.pRA)}</text>
        <text x="275" y="88" fontSize="11" fill="#2563EB">{str(spec.pBA)}</text>
        <text x="275" y="148" fontSize="11" fill="#DC2626">{str(spec.pRB)}</text>
        <text x="275" y="194" fontSize="11" fill="#2563EB">{str(spec.pBB)}</text>
        <text x="342" y="38" fontSize="11" fontWeight="700" fill="#DC2626">Red</text>
        <text x="342" y="94" fontSize="11" fontWeight="700" fill="#2563EB">Blue</text>
        <text x="342" y="144" fontSize="11" fontWeight="700" fill="#DC2626">Red</text>
        <text x="342" y="200" fontSize="11" fontWeight="700" fill="#2563EB">Blue</text>
      </svg>
    );
  }

  if (kind === "shaded_integral" || kind === "parabola_opt") {
    return (
      <svg {...svgProps}>
        <title>{title || "Coordinate Curve"}</title>
        <desc>{alt}</desc>
        <line x1="48" y1="186" x2="390" y2="186" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.8" />
        <line x1="76" y1="205" x2="76" y2="28" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.8" />
        <path d="M 110 186 L 110 148 Q 210 38 320 132 L 320 186 Z" fill="#0284C7" fillOpacity="0.2" />
        <path d="M 76 168 Q 210 22 365 156" fill="none" stroke="#0284C7" strokeWidth="3" />
        <line x1="110" y1="148" x2="110" y2="186" stroke="#F59E0B" strokeDasharray="4 4" strokeWidth="1.8" />
        <line x1="320" y1="132" x2="320" y2="186" stroke="#F59E0B" strokeDasharray="4 4" strokeWidth="1.8" />
        <text x="110" y="204" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">{str(spec.aLabel, "a")}</text>
        <text x="320" y="204" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">{str(spec.bLabel, "b")}</text>
        <text x="388" y="180" textAnchor="end" fontSize="11" fontWeight="600" fill="currentColor">x</text>
        <text x="84" y="36" fontSize="11" fontWeight="600" fill="currentColor">y</text>
      </svg>
    );
  }

  if (kind === "circle_tangent" || kind === "complex_plane") {
    return (
      <svg {...svgProps}>
        <title>{title || "Circle & Coordinate Geometry"}</title>
        <desc>{alt}</desc>
        <line x1="40" y1="120" x2="385" y2="120" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
        <line x1="210" y1="20" x2="210" y2="215" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
        <circle cx="185" cy="120" r="64" fill="#0284C7" fillOpacity="0.1" stroke="#0284C7" strokeWidth="2.5" />
        <circle cx="185" cy="120" r="3.5" fill="#0284C7" />
        <line x1="185" y1="120" x2="235" y2="80" stroke="#10B981" strokeWidth="2" />
        <line x1="235" y1="80" x2="335" y2="120" stroke="#F59E0B" strokeWidth="2.5" />
        <circle cx="335" cy="120" r="4.5" fill="#F59E0B" />
        <text x="176" y="138" textAnchor="end" fontSize="11" fontWeight="700" fill="currentColor">C</text>
        <text x="342" y="114" fontSize="11" fontWeight="700" fill="#D97706">P</text>
        <text x="206" y="96" fontSize="11" fontWeight="600" fill="#059669">r</text>
      </svg>
    );
  }

  return null;
}

export function MathDiagramSvg({
  spec,
  lang,
}: {
  spec?: Record<string, unknown> | null | undefined;
  lang: "en" | "si";
}) {
  const [zoomed, setZoomed] = useState(false);

  const typed = spec as DiagramSpec | null | undefined;
  if (!typed || typeof typed !== "object" || !typed.kind) return null;
  const title = lang === "si" ? str(typed.title_si, str(typed.title_en)) : str(typed.title_en);

  return (
    <>
      <figure className="mt-4 overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-sky-50/80 via-white to-blue-50/60 p-3 dark:border-sky-400/20 dark:from-[#0C1D36]/80 dark:via-[#09162A] dark:to-[#0F2442]/80">
        <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
          <figcaption className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
            {title || (lang === "si" ? "ගණිතමය රූප සටහන" : "Mathematical Diagram")}
          </figcaption>
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-card/80 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground transition hover:border-primary/40 hover:text-primary"
            aria-label={lang === "si" ? "රූප සටහන විශාල කරන්න" : "Zoom diagram"}
          >
            <Maximize2 className="size-3" />
            <span>{lang === "si" ? "විශාල කරන්න" : "Zoom"}</span>
          </button>
        </div>
        <DiagramGraphic spec={typed} lang={lang} />
      </figure>

      {zoomed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title || "Mathematical Diagram"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onClick={() => setZoomed(false)}
        >
          <div
            className="relative w-full max-w-2xl rounded-3xl border border-border bg-card p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-foreground">
                {title || (lang === "si" ? "ගණිතමය රූප සටහන" : "Mathematical Diagram")}
              </h3>
              <button
                type="button"
                onClick={() => setZoomed(false)}
                className="inline-flex size-8 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground"
                aria-label={lang === "si" ? "වසන්න" : "Close"}
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="rounded-2xl border border-border/70 bg-secondary/30 p-4">
              <DiagramGraphic spec={typed} lang={lang} />
            </div>
            {(str(typed.alt_en) || str(typed.alt_si)) && (
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                {lang === "si" ? str(typed.alt_si, str(typed.alt_en)) : str(typed.alt_en)}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
