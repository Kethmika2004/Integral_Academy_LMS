import type { ProfileMark } from "@/lib/client";
import { useWords } from "./Forms";

export function MarksTrendChart({ marks }: { marks: ProfileMark[] }) {
  const w = useWords();
  const scored = marks.filter((m) => m.status === "scored" && m.percentage !== null);

  if (scored.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {w(
          "Your scored paper trend will appear here after your first graded paper.",
          "පළමු ලකුණු කළ ප්‍රශ්න පත්‍රයෙන් පසු ඔබේ ප්‍රගති ප්‍රස්තාරය මෙහි දිස්වේ.",
        )}
      </p>
    );
  }

  const width = 560;
  const height = 220;
  const padL = 42;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const xAt = (i: number) =>
    scored.length === 1 ? padL + innerW / 2 : padL + (i / (scored.length - 1)) * innerW;
  const yAt = (pct: number) => padT + innerH - (Math.max(0, Math.min(100, pct)) / 100) * innerH;

  const studentPts = scored.map((m, i) => `${xAt(i)},${yAt(m.percentage!)}`).join(" ");
  const avgPoints = scored
    .map((m, i) => (m.batch_avg_pct !== null ? { x: xAt(i), y: yAt(m.batch_avg_pct), val: m.batch_avg_pct } : null))
    .filter((p): p is { x: number; y: number; val: number } => p !== null);

  const hasHiddenCohort = scored.some((m) => !m.cohort_eligible);
  const minCohort = scored[0]?.cohort_min ?? 5;

  return (
    <div className="space-y-3">
      <div className="chart">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={w("Marks trend chart", "ලකුණු ප්‍රගති ප්‍රස්තාරය")}
          className="h-auto w-full"
        >
          {[0, 25, 50, 75, 100].map((tick) => (
            <g key={tick}>
              <line
                x1={padL}
                y1={yAt(tick)}
                x2={width - padR}
                y2={yAt(tick)}
                stroke="var(--border)"
                strokeDasharray={tick === 0 ? undefined : "4 4"}
              />
              <text
                x={padL - 8}
                y={yAt(tick) + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--muted-foreground)"
              >
                {tick}%
              </text>
            </g>
          ))}

          {avgPoints.length > 1 && (
            <polyline
              points={avgPoints.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none"
              stroke="var(--warm)"
              strokeWidth="2.5"
              strokeDasharray="6 4"
            />
          )}
          {avgPoints.map((p, i) => (
            <circle key={`avg-${i}`} cx={p.x} cy={p.y} r="4.5" fill="var(--warm)" />
          ))}

          {scored.length > 1 && (
            <polyline
              points={studentPts}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="3"
            />
          )}
          {scored.map((m, i) => (
            <g key={m.id}>
              <circle cx={xAt(i)} cy={yAt(m.percentage!)} r="5" fill="var(--primary)" />
              <text
                x={xAt(i)}
                y={yAt(m.percentage!) - 10}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="var(--foreground)"
              >
                {m.percentage}%
              </text>
              <text
                x={xAt(i)}
                y={height - 10}
                textAnchor="middle"
                fontSize="10"
                fill="var(--muted-foreground)"
              >
                P{i + 1}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full bg-primary" />
          {w("Your score (%)", "ඔබේ ලකුණු (%)")}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full bg-warm" />
          {w("Anonymized batch average (%)", "කණ්ඩායම් සාමාන්‍යය (%)")}
        </span>
      </div>
      {hasHiddenCohort && (
        <small>
          {w(
            `Batch average is shown only when at least ${minCohort} students have scored marks on a paper.`,
            `ප්‍රශ්න පත්‍රයක අවම වශයෙන් සිසුන් ${minCohort} දෙනෙකු ලකුණු ලැබූ විට පමණක් කණ්ඩායම් සාමාන්‍යය පෙන්වයි.`,
          )}
        </small>
      )}
    </div>
  );
}
