import type { ProfileTopicAccuracy } from "@/lib/client";
import { useWords } from "./Forms";

export function TopicRadarChart({
  topics,
  ready,
}: {
  topics: ProfileTopicAccuracy[];
  ready: boolean;
}) {
  const w = useWords();

  if (!ready || topics.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {w(
          "Your topic accuracy radar unlocks once you have at least 2 released, graded papers. Unpublished future papers are never included.",
          "අවම වශයෙන් නිකුත් කළ ලකුණු කළ ප්‍රශ්න පත්‍ර 2ක් සම්පූර්ණ කළ පසු ඔබේ මාතෘකා නිරවද්‍යතා රේඩාර් ප්‍රස්තාරය දිස්වේ.",
        )}
      </p>
    );
  }

  // Render polygonal radar chart when >= 3 distinct topics are available
  const radarItems = topics.slice(0, 6);
  const showPolygon = radarItems.length >= 3;
  const cx = 160;
  const cy = 140;
  const radius = 92;
  const rings = [25, 50, 75, 100];

  const pointAt = (index: number, count: number, pct: number) => {
    const angle = -Math.PI / 2 + (index / count) * Math.PI * 2;
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const dataPolygon = showPolygon
    ? radarItems
        .map((t, i) => {
          const p = pointAt(i, radarItems.length, t.avg_pct);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        })
        .join(" ")
    : "";

  return (
    <div className="grid gap-6 md:grid-cols-2 md:items-center">
      {showPolygon && (
        <div className="chart flex items-center justify-center">
          <svg
            viewBox="0 0 320 280"
            role="img"
            aria-label={w("Topic accuracy radar chart", "මාතෘකා නිරවද්‍යතා රේඩාර් ප්‍රස්තාරය")}
            className="h-auto w-full max-w-[320px]"
          >
            {rings.map((ring) => {
              const pts = radarItems
                .map((_, i) => {
                  const p = pointAt(i, radarItems.length, ring);
                  return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                })
                .join(" ");
              return (
                <polygon
                  key={ring}
                  points={pts}
                  fill="none"
                  stroke="var(--border)"
                  strokeDasharray={ring === 100 ? undefined : "3 3"}
                />
              );
            })}

            {radarItems.map((t, i) => {
              const edge = pointAt(i, radarItems.length, 100);
              const labelPos = pointAt(i, radarItems.length, 122);
              const anchor =
                Math.abs(labelPos.x - cx) < 12
                  ? "middle"
                  : labelPos.x > cx
                    ? "start"
                    : "end";
              return (
                <g key={t.topic}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={edge.x}
                    y2={edge.y}
                    stroke="var(--border)"
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y + 4}
                    textAnchor={anchor}
                    fontSize="11"
                    fontWeight="600"
                    fill="var(--foreground)"
                  >
                    {t.topic}
                  </text>
                </g>
              );
            })}

            <polygon
              points={dataPolygon}
              fill="var(--primary)"
              fillOpacity="0.22"
              stroke="var(--primary)"
              strokeWidth="2.5"
            />
            {radarItems.map((t, i) => {
              const pt = pointAt(i, radarItems.length, t.avg_pct);
              return (
                <circle
                  key={`pt-${t.topic}`}
                  cx={pt.x}
                  cy={pt.y}
                  r="4.5"
                  fill="var(--primary)"
                />
              );
            })}
          </svg>
        </div>
      )}

      <div className={showPolygon ? "space-y-3" : "space-y-3 md:col-span-2"}>
        {topics.map((t) => (
          <div
            key={t.topic}
            className="rounded-2xl border border-border bg-secondary/40 p-3.5"
          >
            <div className="flex items-center justify-between gap-2 text-sm">
              <strong className="text-foreground">{t.topic}</strong>
              <span className="font-mono font-semibold text-primary">
                {t.earned_total}/{t.available_total} ({t.avg_pct}%)
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border/60">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${Math.max(4, Math.min(100, t.avg_pct))}%` }}
              />
            </div>
            <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {t.papers_counted}{" "}
                {t.papers_counted === 1
                  ? w("graded paper", "ප්‍රශ්න පත්‍රය")
                  : w("graded papers", "ප්‍රශ්න පත්‍ර")}
              </span>
              <span>
                {w("Best", "හොඳම")}: {t.best_pct}% · {w("Latest", "නවතම")}: {t.latest_pct}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
