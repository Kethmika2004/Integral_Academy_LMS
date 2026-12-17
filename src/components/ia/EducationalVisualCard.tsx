// Local Programmatic Educational Visual Card Renderer
// Produces crisp, theme-aware mathematical graphs, physics/chemistry/engineering SVG diagrams,
// formula cards, puzzle cards, scholarship/ranking cards, and financial math curves locally
// without requiring paid per-post image generation APIs.

import { Award, Calendar, Compass, FlaskConical, GraduationCap, Sparkles, TrendingUp } from "lucide-react";
import { RichTex } from "./Tex";
import type { PostVisualSpec } from "@/lib/client";

function MathCurveSvg({ curve }: { curve?: string | undefined }) {
  // Accurate programmatic SVG plots in a 400x180 mathematical coordinate box
  if (curve === "projectile") {
    // Three parabolic trajectories: 30°, 45° (max range), 60° (same range as 30°)
    return (
      <svg viewBox="0 0 400 170" className="h-36 w-full" aria-hidden="true">
        <defs>
          <pattern id="ia-grid-proj" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="0.8" />
          </pattern>
        </defs>
        <rect width="400" height="170" fill="url(#ia-grid-proj)" />
        <line x1="30" y1="145" x2="375" y2="145" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />
        <line x1="30" y1="15" x2="30" y2="145" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />
        {/* 30 deg & 60 deg matching range at x=300 */}
        <path d="M 30 145 Q 165 65 300 145" fill="none" stroke="#38BDF8" strokeWidth="2" strokeDasharray="5 4" />
        <path d="M 30 145 Q 165 -30 300 145" fill="none" stroke="#60A5FA" strokeWidth="2" strokeDasharray="5 4" />
        {/* 45 deg max range at x=345 */}
        <path d="M 30 145 Q 187.5 15 345 145" fill="none" stroke="#F59E0B" strokeWidth="2.8" />
        <circle cx="345" cy="145" r="4.5" fill="#F59E0B" />
        <circle cx="300" cy="145" r="3.5" fill="#38BDF8" />
        <text x="195" y="68" fill="#F59E0B" fontSize="11" fontWeight="700">45° (Max R)</text>
        <text x="108" y="45" fill="#60A5FA" fontSize="10">60°</text>
        <text x="190" y="114" fill="#38BDF8" fontSize="10">30°</text>
      </svg>
    );
  }

  if (curve === "inclined_plane") {
    return (
      <svg viewBox="0 0 400 170" className="h-36 w-full" aria-hidden="true">
        <line x1="40" y1="145" x2="360" y2="145" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />
        <polygon points="60,145 330,145 330,45" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.8" />
        {/* Block on incline */}
        <g transform="translate(205, 91) rotate(-20.3)">
          <rect x="-24" y="-22" width="48" height="22" rx="3" fill="#0EA5E9" fillOpacity="0.3" stroke="#38BDF8" strokeWidth="2" />
          {/* Normal force R */}
          <line x1="0" y1="-22" x2="0" y2="-62" stroke="#34D399" strokeWidth="2.2" />
          <polygon points="0,-68 -4,-58 4,-58" fill="#34D399" />
          <text x="6" y="-54" fill="#34D399" fontSize="11" fontWeight="700">R</text>
          {/* Friction F up slope */}
          <line x1="24" y1="-11" x2="62" y2="-11" stroke="#F59E0B" strokeWidth="2.2" />
          <polygon points="68,-11 58,-15 58,-7" fill="#F59E0B" />
          <text x="42" y="-18" fill="#F59E0B" fontSize="11" fontWeight="700">F</text>
        </g>
        {/* Weight mg straight down */}
        <line x1="201" y1="82" x2="201" y2="136" stroke="#F87171" strokeWidth="2.2" />
        <polygon points="201,142 197,132 205,132" fill="#F87171" />
        <text x="208" y="132" fill="#F87171" fontSize="11" fontWeight="700">mg</text>
        <path d="M 105 145 A 45 45 0 0 0 102 129" fill="none" stroke="#F59E0B" strokeWidth="1.6" />
        <text x="112" y="139" fill="#F59E0B" fontSize="11" fontWeight="700">θ</text>
      </svg>
    );
  }

  if (curve === "unit_circle") {
    return (
      <svg viewBox="0 0 400 170" className="h-36 w-full" aria-hidden="true">
        <line x1="70" y1="85" x2="330" y2="85" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
        <line x1="200" y1="15" x2="200" y2="155" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
        <circle cx="200" cy="85" r="56" fill="none" stroke="#38BDF8" strokeWidth="2" />
        <path d="M 256 85 A 56 56 0 0 0 144 85" fill="none" stroke="#F59E0B" strokeWidth="2.8" />
        <circle cx="256" cy="85" r="4" fill="#38BDF8" />
        <circle cx="144" cy="85" r="5" fill="#F59E0B" />
        <text x="264" y="80" fill="currentColor" fontSize="11" fontWeight="700">1</text>
        <text x="118" y="80" fill="#F59E0B" fontSize="11" fontWeight="700">-1 = e^(iπ)</text>
        <text x="206" y="25" fill="currentColor" fillOpacity="0.7" fontSize="10">Im(z)</text>
        <text x="310" y="100" fill="currentColor" fillOpacity="0.7" fontSize="10">Re(z)</text>
      </svg>
    );
  }

  if (curve === "shm_wave" || curve === "harmonic_sum") {
    const pts1 = [];
    const pts2 = [];
    for (let x = 25; x <= 375; x += 4) {
      const t = ((x - 25) / 350) * 4 * Math.PI;
      const y1 = 85 - Math.sin(t) * 46;
      const y2 = 85 - Math.cos(t) * 32;
      pts1.push(`${x},${y1.toFixed(1)}`);
      pts2.push(`${x},${y2.toFixed(1)}`);
    }
    return (
      <svg viewBox="0 0 400 170" className="h-36 w-full" aria-hidden="true">
        <line x1="25" y1="85" x2="375" y2="85" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
        <line x1="25" y1="20" x2="25" y2="150" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
        <polyline points={pts2.join(" ")} fill="none" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="1.8" strokeDasharray="4 4" />
        <polyline points={pts1.join(" ")} fill="none" stroke="#F59E0B" strokeWidth="2.6" />
      </svg>
    );
  }

  if (curve === "rc_charge" || curve === "exp_log") {
    const pts = [];
    for (let x = 35; x <= 370; x += 5) {
      const u = (x - 35) / 335;
      const y = 142 - (1 - Math.exp(-4.2 * u)) * 108;
      pts.push(`${x},${y.toFixed(1)}`);
    }
    return (
      <svg viewBox="0 0 400 170" className="h-36 w-full" aria-hidden="true">
        <line x1="35" y1="142" x2="375" y2="142" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.4" />
        <line x1="35" y1="20" x2="35" y2="142" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.4" />
        <line x1="35" y1="34" x2="370" y2="34" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="5 4" />
        <polyline points={pts.join(" ")} fill="none" stroke="#F59E0B" strokeWidth="2.8" />
        <circle cx="115" cy={142 - 0.632 * 108} r="4.5" fill="#34D399" />
        <text x="124" y={146 - 0.632 * 108} fill="#34D399" fontSize="10.5" fontWeight="700">63.2% at t = τ</text>
      </svg>
    );
  }

  // Default: symmetry_integral (shaded area under balanced curve)
  const curvePts = [];
  for (let i = 0; i <= 50; i += 1) {
    const u = i / 50;
    const x = 40 + u * 320;
    const s = Math.sin((u * Math.PI) / 2);
    const c = Math.cos((u * Math.PI) / 2);
    const val = (s * s) / (s * s + c * c);
    const y = 142 - val * 102;
    curvePts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const areaPts = `40,142 ${curvePts.join(" ")} 360,142`;
  return (
    <svg viewBox="0 0 400 170" className="h-36 w-full" aria-hidden="true">
      <defs>
        <linearGradient id="ia-area-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.06" />
        </linearGradient>
      </defs>
      <rect x="40" y="40" width="320" height="102" fill="none" stroke="currentColor" strokeOpacity="0.18" strokeDasharray="4 4" />
      <polygon points={areaPts} fill="url(#ia-area-grad)" />
      <polyline points={curvePts.join(" ")} fill="none" stroke="#38BDF8" strokeWidth="2.8" />
      <line x1="200" y1="40" x2="200" y2="142" stroke="#F59E0B" strokeWidth="1.4" strokeDasharray="4 3" />
      <circle cx="200" cy="91" r="4.5" fill="#F59E0B" />
      <text x="36" y="158" fill="currentColor" fillOpacity="0.7" fontSize="10">0</text>
      <text x="192" y="158" fill="#F59E0B" fontSize="10" fontWeight="700">π/4</text>
      <text x="350" y="158" fill="currentColor" fillOpacity="0.7" fontSize="10">π/2</text>
    </svg>
  );
}

function FinancialGrowthSvg() {
  const simple = [];
  const compound = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = i / 40;
    const x = 35 + t * 330;
    const ySimple = 142 - t * 48;
    const yComp = 142 - ((Math.exp(1.25 * t) - 1) / (Math.exp(1.25) - 1)) * 110;
    simple.push(`${x.toFixed(1)},${ySimple.toFixed(1)}`);
    compound.push(`${x.toFixed(1)},${yComp.toFixed(1)}`);
  }
  return (
    <svg viewBox="0 0 400 165" className="h-32 w-full" aria-hidden="true">
      <line x1="35" y1="142" x2="370" y2="142" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.3" />
      <line x1="35" y1="20" x2="35" y2="142" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.3" />
      <polyline points={simple.join(" ")} fill="none" stroke="#94A3B8" strokeWidth="2" strokeDasharray="5 4" />
      <polyline points={compound.join(" ")} fill="none" stroke="#F59E0B" strokeWidth="2.8" />
      <text x="275" y="108" fill="#94A3B8" fontSize="10">Linear (Simple)</text>
      <text x="255" y="42" fill="#F59E0B" fontSize="10.5" fontWeight="700">Exponential P·e^(rt)</text>
    </svg>
  );
}

export function EducationalVisualCard({
  spec,
  topic,
  expiresAt,
  metadata,
}: {
  spec?: PostVisualSpec | undefined;
  topic?: string | undefined;
  expiresAt?: string | null | undefined;
  metadata?: Record<string, unknown> | undefined;
}) {
  if (!spec || !spec.template || spec.template === "poll_card") return null;

  const template = spec.template;
  const aspectClass =
    spec.aspect === "4:5"
      ? "min-h-[260px]"
      : spec.aspect === "1:1"
        ? "min-h-[205px]"
        : "min-h-[185px]";

  const themeBg =
    template === "chemistry_card"
      ? "from-[#06283D] via-[#0B3B54] to-[#0E4D64] text-white border-cyan-500/25"
      : template === "scholarship_card"
        ? "from-[#0B1F4B] via-[#13326D] to-[#1D4ED8] text-white border-amber-400/35"
        : template === "university_ranking"
          ? "from-[#0A1931] via-[#122B56] to-[#1A3B73] text-white border-sky-400/25"
          : template === "financial_chart"
            ? "from-[#071A2F] via-[#0F2C4C] to-[#143D66] text-white border-amber-400/30"
            : spec.accent === "amber"
              ? "from-[#1A1423] via-[#271C36] to-[#3B2314] text-white border-amber-400/35"
              : "from-[#031036] via-[#072059] to-[#0B347F] text-white border-sky-400/25";

  const Icon =
    template === "chemistry_card"
      ? FlaskConical
      : template === "scholarship_card"
        ? Award
        : template === "university_ranking"
          ? GraduationCap
          : template === "financial_chart"
            ? TrendingUp
            : template === "engineering_card"
              ? Compass
              : Sparkles;

  const deadlineStr =
    expiresAt || (typeof spec.deadline === "string" ? spec.deadline : null);
  const rankingPub =
    spec.ranking_publisher ||
    (typeof metadata?.["ranking_publisher"] === "string" ? String(metadata["ranking_publisher"]) : "");
  const rankingYear =
    spec.ranking_year ||
    (typeof metadata?.["ranking_year"] === "string" ? String(metadata["ranking_year"]) : "");

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br p-5 shadow-sm ${themeBg} ${aspectClass}`}
    >
      {/* Subtle mathematical graph-paper overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.09]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      <div className="relative z-10 flex h-full flex-col justify-between gap-3">
        {/* Top badge row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-amber-300 backdrop-blur-sm">
            <Icon className="size-3.5" aria-hidden="true" />
            {spec.badge || topic || "Integral Academy"}
          </span>
          {deadlineStr && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 ring-1 ring-amber-300/40">
              <Calendar className="size-3" aria-hidden="true" />
              Deadline: {new Date(deadlineStr).toLocaleDateString("en-GB", { dateStyle: "medium" })}
            </span>
          )}
          {rankingPub && rankingYear && (
            <span className="rounded-full bg-sky-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-sky-100 ring-1 ring-sky-300/40">
              {rankingPub} · {rankingYear}
            </span>
          )}
        </div>

        {/* Center visual: programmatic plot, financial chart, or high-impact KaTeX formula */}
        {template === "math_graph" && <MathCurveSvg curve={spec.curve} />}
        {template === "financial_chart" && <FinancialGrowthSvg />}

        {spec.equation && (
          <div className="my-1 overflow-x-auto rounded-xl border border-white/15 bg-black/25 px-4 py-3 text-center text-[15px] text-white shadow-inner backdrop-blur-sm sm:text-base">
            <RichTex text={`$$${spec.equation}$$`} />
          </div>
        )}

        {Array.isArray(spec.highlights) && spec.highlights.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-3">
            {spec.highlights.slice(0, 3).map((item) => (
              <div
                key={item}
                className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white/95 backdrop-blur-sm"
              >
                {item}
              </div>
            ))}
          </div>
        )}

        {spec.subtitle && (
          <p className="!m-0 text-xs font-medium leading-relaxed text-sky-100/95">
            {spec.subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
