import { useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { useWords } from "./Forms";
import type { HeatmapDay } from "@/lib/client";

const LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-secondary/70 border-border/50",
  1: "bg-emerald-500/25 border-emerald-500/35",
  2: "bg-emerald-500/50 border-emerald-500/55",
  3: "bg-emerald-500/75 border-emerald-500/80",
  4: "bg-emerald-600 border-emerald-500 dark:bg-emerald-400",
};

export function ActivityHeatmap({ days }: { days: HeatmapDay[] }) {
  const w = useWords();
  const [selected, setSelected] = useState<HeatmapDay | null>(null);

  const { gridWeeks, totalActiveDays } = useMemo(() => {
    const byDate = new Map(days.map((d) => [d.date, d]));
    const today = new Date();
    // Build trailing 52 weeks (364 days) ending today
    const allCells: HeatmapDay[] = [];
    for (let offset = 363; offset >= 0; offset--) {
      const dt = new Date(today.getTime() - offset * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      allCells.push(
        byDate.get(iso) || {
          date: iso,
          study_minutes: 0,
          daily_attempts: 0,
          earned_tick: false,
          papers: 0,
          posts: 0,
          score: 0,
          level: 0,
        },
      );
    }
    const weeks: HeatmapDay[][] = [];
    for (let i = 0; i < allCells.length; i += 7) {
      weeks.push(allCells.slice(i, i + 7));
    }
    return {
      gridWeeks: weeks,
      totalActiveDays: allCells.filter((c) => c.level > 0).length,
    };
  }, [days]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-foreground">
          <CalendarDays className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          {w(
            `${totalActiveDays} active learning days in the past 12 months`,
            `පසුගිය මාස 12 තුළ ක්‍රියාකාරී ඉගෙනුම් දින ${totalActiveDays}`,
          )}
        </span>
        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <span>{w("Less", "අඩු")}</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              aria-hidden="true"
              className={`size-3 rounded-[3px] border ${LEVEL_CLASSES[lvl]}`}
            />
          ))}
          <span>{w("More", "වැඩි")}</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="inline-flex gap-1" role="grid" aria-label={w("12-month learning activity heatmap", "මාස 12 ඉගෙනුම් ක්‍රියාකාරකම් සිතියම")}>
          {gridWeeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1" role="row">
              {week.map((cell) => {
                const isSelected = selected?.date === cell.date;
                const label = `${cell.date}: ${cell.study_minutes}m study, ${cell.daily_attempts} daily attempts${cell.earned_tick ? " (1st-attempt tick)" : ""}, ${cell.papers} papers, ${cell.posts} posts`;
                return (
                  <button
                    key={cell.date}
                    type="button"
                    role="gridcell"
                    title={label}
                    aria-label={label}
                    onClick={() => setSelected(cell)}
                    className={`size-3 rounded-[3px] border transition hover:scale-125 focus-visible:outline-2 focus-visible:outline-primary ${LEVEL_CLASSES[cell.level]} ${
                      isSelected ? "ring-2 ring-primary ring-offset-1 ring-offset-card" : ""
                    }`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {selected && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-secondary/40 px-3.5 py-2.5 text-xs"
        >
          <strong className="font-mono text-foreground">{selected.date}</strong>
          <div className="flex flex-wrap gap-3 text-muted-foreground">
            <span>{w("Study", "අධ්‍යයනය")}: <strong className="text-foreground">{selected.study_minutes}m</strong></span>
            <span>{w("Daily Q", "දෛනික ගැටලු")}: <strong className="text-foreground">{selected.daily_attempts}{selected.earned_tick ? " ✓" : ""}</strong></span>
            <span>{w("Papers", "පත්‍ර")}: <strong className="text-foreground">{selected.papers}</strong></span>
            <span>{w("Posts", "සටහන්")}: <strong className="text-foreground">{selected.posts}</strong></span>
          </div>
        </div>
      )}
    </div>
  );
}
