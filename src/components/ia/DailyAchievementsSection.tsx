import { useEffect, useState } from "react";
import { Award, Download, Flame, Printer, Sparkles, TrendingUp, Trophy, X } from "lucide-react";
import { call, type DailyAchievementItem, type DailyStudentAnalyticsData } from "@/lib/client";
import { usePrefs } from "@/lib/prefs";

const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const MONTHS_SI = [
  "ජනවාරි", "පෙබරවාරි", "මාර්තු", "අප්‍රේල්", "මැයි", "ජූනි",
  "ජූලි", "අගෝස්තු", "සැප්තැම්බර්", "ඔක්තෝබර්", "නොවැම්බර්", "දෙසැම්බර්",
] as const;

/**
 * 16 Original Integral Academy Custom SVG Badge Emblems.
 */
function AchievementBadgeSvg({ icon, unlocked }: { icon: string; unlocked: boolean }) {
  const palette: Record<string, { bg: string; ring: string; accent: string }> = {
    tick_spark: { bg: "#059669", ring: "#34D399", accent: "#ECFDF5" },
    flame_bronze: { bg: "#B45309", ring: "#F59E0B", accent: "#FEF3C7" },
    flame_silver: { bg: "#0284C7", ring: "#38BDF8", accent: "#E0F2FE" },
    flame_gold: { bg: "#D97706", ring: "#FBBF24", accent: "#FFFBEB" },
    flame_diamond: { bg: "#1D4ED8", ring: "#60A5FA", accent: "#EFF6FF" },
    calendar_star: { bg: "#0369A1", ring: "#38BDF8", accent: "#F0F9FF" },
    crown_emerald: { bg: "#047857", ring: "#34D399", accent: "#D1FAE5" },
    trophy_gold: { bg: "#B45309", ring: "#FBBF24", accent: "#FEF3C7" },
    crown_gold: { bg: "#92400E", ring: "#F59E0B", accent: "#FFFBEB" },
    integral_blue: { bg: "#1E40AF", ring: "#60A5FA", accent: "#DBEAFE" },
    vector_amber: { bg: "#C2410C", ring: "#FB923C", accent: "#FFEDD5" },
    sigma_indigo: { bg: "#4338CA", ring: "#818CF8", accent: "#E0E7FF" },
    pulley_teal: { bg: "#0F766E", ring: "#2DD4BF", accent: "#CCFBF1" },
    shield_pure: { bg: "#0F172A", ring: "#38BDF8", accent: "#F8FAFC" },
    medal_platinum: { bg: "#334155", ring: "#CBD5E1", accent: "#F8FAFC" },
    laurel_gold: { bg: "#78350F", ring: "#FBBF24", accent: "#FEF3C7" },
  };
  const defaultPal = { bg: "#1E40AF", ring: "#60A5FA", accent: "#DBEAFE" };
  const p = unlocked
    ? palette[icon] ?? defaultPal
    : { bg: "#64748B", ring: "#94A3B8", accent: "#E2E8F0" };

  return (
    <svg viewBox="0 0 64 64" className={`size-12 shrink-0 ${unlocked ? "" : "opacity-45 grayscale"}`} aria-hidden="true">
      <polygon
        points="32,4 56,18 56,46 32,60 8,46 8,18"
        fill={p.bg}
        stroke={p.ring}
        strokeWidth="3"
      />
      <polygon
        points="32,10 50,21 50,43 32,54 14,43 14,21"
        fill="none"
        stroke={p.accent}
        strokeOpacity="0.35"
        strokeWidth="1.2"
      />
      {icon === "tick_spark" && (
        <path d="M21 33 L29 41 L44 24" fill="none" stroke={p.accent} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {icon.startsWith("flame") && (
        <path d="M32 16 C39 24 43 30 41 38 C39 44 35 47 32 47 C26 47 22 42 23 35 C24 30 28 28 28 23 C30 25 32 21 32 16 Z" fill={p.accent} />
      )}
      {icon === "calendar_star" && (
        <path d="M32 18 L35.5 27.5 L45.5 28 L37.5 34 L40.5 44 L32 38 L23.5 44 L26.5 34 L18.5 28 L28.5 27.5 Z" fill={p.accent} />
      )}
      {(icon.startsWith("crown") || icon === "trophy_gold" || icon === "laurel_gold") && (
        <path d="M18 40 L21 24 L29 31 L32 20 L35 31 L43 24 L46 40 Z M19 43 H45" fill={p.accent} stroke={p.accent} strokeWidth="1.5" strokeLinejoin="round" />
      )}
      {icon === "integral_blue" && (
        <text x="32" y="43" textAnchor="middle" fontSize="30" fontFamily="Georgia, serif" fontWeight="700" fill={p.accent}>
          ∫
        </text>
      )}
      {icon === "vector_amber" && (
        <path d="M20 42 L42 22 M42 22 L31 22 M42 22 L42 33" fill="none" stroke={p.accent} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {icon === "sigma_indigo" && (
        <text x="32" y="42" textAnchor="middle" fontSize="28" fontFamily="Georgia, serif" fontWeight="700" fill={p.accent}>
          Σ
        </text>
      )}
      {icon === "pulley_teal" && (
        <>
          <circle cx="32" cy="28" r="9" fill="none" stroke={p.accent} strokeWidth="3" />
          <line x1="23" y1="28" x2="23" y2="46" stroke={p.accent} strokeWidth="2.8" />
          <line x1="41" y1="28" x2="41" y2="42" stroke={p.accent} strokeWidth="2.8" />
        </>
      )}
      {icon === "shield_pure" && (
        <path d="M32 16 L45 22 V33 C45 41 39 46 32 49 C25 46 19 41 19 33 V22 Z" fill="none" stroke={p.accent} strokeWidth="3.2" />
      )}
      {icon === "medal_platinum" && (
        <text x="32" y="40" textAnchor="middle" fontSize="20" fontWeight="800" fill={p.accent}>
          50
        </text>
      )}
    </svg>
  );
}

function buildCertificateSvgMarkup({
  studentName,
  monthLabel,
  qualifyingCount,
  code,
}: {
  studentName: string;
  monthLabel: string;
  qualifyingCount: number;
  code: string;
}) {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 660" width="960" height="660">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F0F9FF"/>
      <stop offset="50%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#FEFCE8"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#B45309"/>
      <stop offset="50%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
  </defs>
  <rect width="960" height="660" fill="url(#bg)"/>
  <rect x="24" y="24" width="912" height="612" rx="18" fill="none" stroke="#0B1F44" stroke-width="5"/>
  <rect x="38" y="38" width="884" height="584" rx="12" fill="none" stroke="url(#gold)" stroke-width="2.5"/>
  <text x="480" y="102" text-anchor="middle" font-family="Georgia, serif" font-size="22" font-weight="700" fill="#0B1F44" letter-spacing="4">INTEGRAL ACADEMY · SRI LANKA</text>
  <text x="480" y="132" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="600" fill="#0284C7" letter-spacing="3">G.C.E. ADVANCED LEVEL COMBINED MATHEMATICS</text>
  <line x1="250" y1="156" x2="710" y2="156" stroke="url(#gold)" stroke-width="2"/>
  <text x="480" y="210" text-anchor="middle" font-family="Georgia, serif" font-size="36" font-weight="700" fill="#B45309">BEST PROBLEM SOLVER</text>
  <text x="480" y="246" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="700" fill="#0B1F44" letter-spacing="2">${esc(monthLabel.toUpperCase())}</text>
  <text x="480" y="294" text-anchor="middle" font-family="sans-serif" font-size="15" fill="#475569">THIS CERTIFICATE OF MATHEMATICAL EXCELLENCE IS PROUDLY PRESENTED TO</text>
  <text x="480" y="362" text-anchor="middle" font-family="Georgia, serif" font-size="44" font-weight="700" fill="#0B1F44">${esc(studentName)}</text>
  <line x1="220" y1="382" x2="740" y2="382" stroke="#0284C7" stroke-width="1.5" stroke-opacity="0.45"/>
  <text x="480" y="424" text-anchor="middle" font-family="sans-serif" font-size="17" fill="#1E293B">For achieving the highest count of ${qualifyingCount} qualifying first-attempt daily challenge solves</text>
  <text x="480" y="450" text-anchor="middle" font-family="sans-serif" font-size="15" fill="#475569">during ${esc(monthLabel)} in the Integral Academy Autonomous Daily Challenge.</text>
  <text x="240" y="544" text-anchor="middle" font-family="Georgia, serif" font-size="20" font-weight="700" fill="#0B1F44">Yasandu Kethmika</text>
  <line x1="120" y1="556" x2="360" y2="556" stroke="#0B1F44" stroke-width="1.2"/>
  <text x="240" y="576" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#475569">Founder &amp; Lecturer · B.Sc (Hons) Eng (UG), UoM</text>
  <text x="720" y="544" text-anchor="middle" font-family="monospace" font-size="16" font-weight="700" fill="#0284C7">${esc(code)}</text>
  <line x1="600" y1="556" x2="840" y2="556" stroke="#0B1F44" stroke-width="1.2"/>
  <text x="720" y="576" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#475569">Official Verification Code · Learn Maths with Passion</text>
</svg>`;
}

export function DailyAchievementsSection({
  mode,
  studentName = "Integral Academy Student",
}: {
  mode: "achievements" | "analytics";
  studentName?: string;
}) {
  const { lang } = usePrefs();
  const [data, setData] = useState<DailyStudentAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoveredDay, setHoveredDay] = useState<{ date: string; status: string; chapter: string } | null>(null);
  const [certPreview, setCertPreview] = useState<{
    monthLabel: string;
    qualifyingCount: number;
    code: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    call<DailyStudentAnalyticsData>("daily-analytics")
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function downloadCertificateSvg(cert: { monthLabel: string; qualifyingCount: number; code: string }) {
    const svg = buildCertificateSvgMarkup({
      studentName,
      monthLabel: cert.monthLabel,
      qualifyingCount: cert.qualifyingCount,
      code: cert.code,
    });
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Integral-Academy-${cert.code}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="card text-sm text-muted-foreground">
        {lang === "si" ? "දෛනික අභියෝග දත්ත පූරණය වෙමින්…" : "Loading daily challenge analytics…"}
      </div>
    );
  }

  if (!data) return null;

  if (mode === "achievements") {
    const unlockedCount = data.achievements.filter((a) => a.unlocked).length;
    return (
      <div className="space-y-6">
        {/* Monthly Championship Certificates */}
        {data.certificates.length > 0 && (
          <section className="card space-y-4 border-amber-400/50 bg-gradient-to-br from-amber-50/70 via-card to-sky-50/50 dark:from-[#1A1508]/60 dark:via-card dark:to-[#0A1930]/60">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Trophy className="size-5 text-amber-600 dark:text-amber-400" />
                <h2 className="!my-0 text-lg font-bold">
                  {lang === "si"
                    ? "මාසයේ දක්ෂතම ගැටලු විසඳන්නා — සහතිකපත්"
                    : "Best Problem Solver of the Month — Certificates"}
                </h2>
              </div>
              <span className="rounded-full bg-amber-500/20 px-3 py-0.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                {data.certificates.length}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {data.certificates.map((c) => {
                const mLabel =
                  lang === "si"
                    ? `${c.year} ${MONTHS_SI[c.month - 1] ?? c.month}`
                    : `${MONTHS_EN[c.month - 1] ?? c.month} ${c.year}`;
                return (
                  <div
                    key={c.certificate_code}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/45 bg-card/95 p-4 shadow-sm"
                  >
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        {mLabel}
                      </p>
                      <p className="mt-1 text-base font-bold text-foreground">
                        {lang === "si"
                          ? `${mLabel} මාසයේ දක්ෂතම ගැටලු විසඳන්නා`
                          : `Best Problem Solver — ${mLabel}`}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {lang === "si"
                          ? `පළමු උත්සාහයේ කොළ සලකුණු ${c.qualifying_count} ක්`
                          : `${c.qualifying_count} qualifying first-attempt green ticks`}
                      </p>
                      <p className="mt-1.5 font-mono text-[11px] font-semibold text-primary">
                        {lang === "si" ? "සත්‍යාපන කේතය: " : "Verification Code: "}
                        {c.certificate_code}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCertPreview({
                            monthLabel: `${MONTHS_EN[c.month - 1] ?? c.month} ${c.year}`,
                            qualifyingCount: c.qualifying_count,
                            code: c.certificate_code,
                          })
                        }
                        className="secondaryButton !py-1.5 text-xs"
                      >
                        <Award className="size-3.5" />
                        <span>{lang === "si" ? "සහතිකය බලන්න" : "View Certificate"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadCertificateSvg({
                            monthLabel: `${MONTHS_EN[c.month - 1] ?? c.month} ${c.year}`,
                            qualifyingCount: c.qualifying_count,
                            code: c.certificate_code,
                          })
                        }
                        className="btn !mt-0 !min-h-[34px] !px-3 !py-1 text-xs"
                      >
                        <Download className="size-3.5" />
                        <span>{lang === "si" ? "බාගන්න" : "Download SVG"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 16 Original SVG Achievement Badges */}
        <section className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="!my-0 text-lg font-bold">
                {lang === "si"
                  ? "දෛනික ගණිත ජයග්‍රහණ ලාංඡන (16)"
                  : "Daily Challenge Achievement Badges (16)"}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {lang === "si"
                  ? `${unlockedCount} / ${data.achievements.length} විවෘත කර ඇත`
                  : `${unlockedCount} of ${data.achievements.length} badges unlocked`}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-emerald-800 dark:text-emerald-200">
                <Flame className="size-3.5" />
                {data.overview.current_first_attempt_streak}d {lang === "si" ? "රැල්ල" : "streak"}
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.achievements.map((badge: DailyAchievementItem) => (
              <div
                key={badge.code}
                className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 transition ${
                  badge.unlocked
                    ? "border-primary/35 bg-gradient-to-br from-sky-50/70 to-card shadow-xs dark:from-[#0C2142]/60 dark:to-card"
                    : "border-border/80 bg-secondary/25"
                }`}
              >
                <div className="flex items-start gap-3">
                  <AchievementBadgeSvg icon={badge.icon} unlocked={badge.unlocked} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-snug text-foreground">
                      {lang === "si" ? badge.title_si : badge.title_en}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      {lang === "si" ? badge.desc_si : badge.desc_en}
                    </p>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-semibold">
                    <span className={badge.unlocked ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}>
                      {badge.unlocked
                        ? lang === "si" ? "විවෘතයි ✓" : "Unlocked ✓"
                        : `${badge.progress} / ${badge.target}`}
                    </span>
                    <span className="text-muted-foreground">{badge.pct}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={`h-full rounded-full transition-all ${badge.unlocked ? "bg-emerald-500" : "bg-primary"}`}
                      style={{ width: `${badge.pct}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Certificate Lightbox Modal */}
        {certPreview && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Integral Academy Certificate"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
            onClick={() => setCertPreview(null)}
          >
            <div
              className="w-full max-w-3xl space-y-4 rounded-3xl border border-border bg-card p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground">
                  {lang === "si" ? "නිල ජයග්‍රහණ සහතිකපත" : "Official Achievement Certificate"}
                </h3>
                <button
                  type="button"
                  onClick={() => setCertPreview(null)}
                  className="grid size-8 place-items-center rounded-full border border-border text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div
                className="overflow-hidden rounded-2xl border border-amber-400/50 bg-white shadow-inner"
                dangerouslySetInnerHTML={{
                  __html: buildCertificateSvgMarkup({
                    studentName,
                    monthLabel: certPreview.monthLabel,
                    qualifyingCount: certPreview.qualifyingCount,
                    code: certPreview.code,
                  }),
                }}
              />
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => window.print()} className="secondaryButton text-xs">
                  <Printer className="size-3.5" />
                  <span>{lang === "si" ? "මුද්‍රණය කරන්න" : "Print"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadCertificateSvg(certPreview)}
                  className="btn !mt-0 text-xs"
                >
                  <Download className="size-3.5" />
                  <span>{lang === "si" ? "සහතිකය බාගන්න" : "Download SVG"}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ANALYTICS MODE: 365-Day Contribution Heatmap + Performance Charts + Recommendations
  const purePct =
    data.subject_breakdown.pure.attempted > 0
      ? Math.round((data.subject_breakdown.pure.first_correct / data.subject_breakdown.pure.attempted) * 100)
      : 0;
  const appliedPct =
    data.subject_breakdown.applied.attempted > 0
      ? Math.round((data.subject_breakdown.applied.first_correct / data.subject_breakdown.applied.attempted) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: lang === "si" ? "පළමු උත්සාහ කොළ සලකුණු" : "1st-Attempt Green Ticks",
            val: String(data.overview.total_ticks),
          },
          {
            label: lang === "si" ? "පළමු උත්සාහ නිරවද්‍යතාව" : "1st-Attempt Accuracy",
            val: `${data.overview.first_attempt_accuracy_pct}%`,
          },
          {
            label: lang === "si" ? "දැනට අඛණ්ඩ රැල්ල" : "Active 1st-Try Streak",
            val: `${data.overview.current_first_attempt_streak}d`,
          },
          {
            label: lang === "si" ? "මුළු විසඳුම් (පුහුණු සමඟ)" : "Total Challenges Solved",
            val: String(data.overview.total_solved),
          },
        ].map((kpi) => (
          <div key={kpi.label} className="card !p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{kpi.label}</p>
            <p className="mt-1 text-2xl font-extrabold text-primary">{kpi.val}</p>
          </div>
        ))}
      </section>

      {/* Annual 365-Day Mathematical Activity Heatmap */}
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="!my-0 text-lg font-bold">
              {lang === "si"
                ? "වාර්ෂික ගණිත අභියෝග ක්‍රියාකාරකම් සිතියම (දින 365)"
                : "Annual Mathematical Activity Heatmap (365 Days)"}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {hoveredDay
                ? `${hoveredDay.date}${hoveredDay.chapter ? ` · ${hoveredDay.chapter}` : ""} · ${hoveredDay.status.replace(/_/g, " ")}`
                : lang === "si"
                  ? "විස්තර බැලීමට ඕනෑම දිනයක් මතට යන්න"
                  : "Hover or focus any day square to inspect your activity"}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <span>{lang === "si" ? "අඩු" : "Less"}</span>
            <span className="size-3 rounded-xs bg-secondary border border-border/60" />
            <span className="size-3 rounded-xs bg-amber-400/50" />
            <span className="size-3 rounded-xs bg-sky-500/65" />
            <span className="size-3 rounded-xs bg-emerald-500" />
            <span className="size-3 rounded-xs bg-amber-500 ring-1 ring-amber-300" />
            <span>{lang === "si" ? "අග්‍ර" : "Supreme"}</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="grid grid-flow-col grid-rows-7 gap-1 min-w-[660px]">
            {data.heatmap.map((cell) => {
              const bg =
                cell.level === 4
                  ? "bg-amber-500 ring-1 ring-amber-300"
                  : cell.level === 3
                    ? "bg-emerald-500"
                    : cell.level === 2
                      ? "bg-sky-500/75"
                      : cell.level === 1
                        ? "bg-amber-400/55"
                        : "bg-secondary/70 border border-border/40";
              return (
                <button
                  key={cell.date}
                  type="button"
                  onMouseEnter={() => setHoveredDay(cell)}
                  onFocus={() => setHoveredDay(cell)}
                  aria-label={`${cell.date}: ${cell.status}`}
                  className={`size-3 rounded-[3px] transition-transform hover:scale-125 ${bg}`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* Pure vs Applied Breakdown + Chapter Strengths & Recommendations */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card space-y-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="size-4 text-primary" />
            <h3 className="!my-0 text-base font-bold">
              {lang === "si" ? "ශුද්ධ සහ ව්‍යවහාරික ගණිත කාර්යසාධනය" : "Pure vs Applied Performance"}
            </h3>
          </div>
          <div className="space-y-3 text-xs">
            {[
              {
                name: lang === "si" ? "ශුද්ධ ගණිතය (Pure Maths)" : "Pure Mathematics",
                stat: data.subject_breakdown.pure,
                pct: purePct,
                bar: "bg-primary",
              },
              {
                name: lang === "si" ? "ව්‍යවහාරික ගණිතය (Applied Maths)" : "Applied Mathematics",
                stat: data.subject_breakdown.applied,
                pct: appliedPct,
                bar: "bg-amber-500",
              },
            ].map((row) => (
              <div key={row.name} className="space-y-1">
                <div className="flex justify-between font-semibold">
                  <span>{row.name}</span>
                  <span>
                    {row.stat.first_correct}/{row.stat.attempted} ({row.pct}%)
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-secondary">
                  <div className={`h-full rounded-full ${row.bar}`} style={{ width: `${row.pct}%` }} />
                </div>
              </div>
            ))}
          </div>

          {data.strongest_chapters.length > 0 && (
            <div className="space-y-1.5 border-t border-border/70 pt-3">
              <p className="text-xs font-bold text-foreground">
                {lang === "si" ? "ශක්තිමත්ම පරිච්ඡේද" : "Strongest Chapters"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {data.strongest_chapters.map((c) => (
                  <span
                    key={c.chapter}
                    className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200"
                  >
                    {c.chapter} · {c.accuracy_pct}%
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="card space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-amber-600 dark:text-amber-400" />
            <h3 className="!my-0 text-base font-bold">
              {lang === "si" ? "පුද්ගලික අධ්‍යයන නිර්දේශ" : "Personalized Study Recommendations"}
            </h3>
          </div>
          <div className="space-y-2.5">
            {data.recommendations.map((rec, i) => (
              <div key={i} className="rounded-xl border border-border/70 bg-secondary/35 p-3 text-xs">
                <p className="font-bold text-foreground">{lang === "si" ? rec.title_si : rec.title_en}</p>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  {lang === "si" ? rec.body_si : rec.body_en}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
