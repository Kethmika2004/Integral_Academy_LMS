import { Award, CheckCircle2, Lock, Trophy } from "lucide-react";
import type { ProfileMilestone } from "@/lib/client";
import { useWords } from "./Forms";

export function ProfileMilestones({ milestones }: { milestones: ProfileMilestone[] }) {
  const w = useWords();
  const earnedCount = milestones.filter((m) => m.earned).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {w(
            "Milestones are calculated strictly from your released, graded papers, teacher-endorsed replies, and closed-month Question of the Day awards.",
            "සන්ධිස්ථාන සහ පදක්කම් නිකුත් කළ ලකුණු කළ ප්‍රශ්න පත්‍ර, ගුරු අනුමත විසඳුම් සහ අවසන් වූ මාසික අද දවසේ ගැටලු ජයග්‍රහණ මත පමණක් ගණනය කෙරේ.",
          )}
        </p>
        <span className="pill">
          <Award className="mr-1.5 inline size-3.5 text-warm" />
          {earnedCount} / {milestones.length} {w("earned", "උපයා ඇත")}
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {milestones.map((m) => {
          const isMonthlySolver = m.code.startsWith("monthly_solver_");
          const pct = m.target > 0 ? Math.min(100, Math.round((m.progress / m.target) * 100)) : 0;
          return (
            <article
              key={m.id}
              className={`rounded-2xl border p-4 transition ${
                isMonthlySolver
                  ? "border-[#F5A623]/55 bg-[#F5A623]/10"
                  : m.earned
                    ? "border-primary/40 bg-primary/5"
                    : "border-border bg-secondary/35 opacity-85"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="!my-0 flex items-center gap-1.5 text-base">
                    {isMonthlySolver && (
                      <Trophy className="size-4 shrink-0 text-[#B45309] dark:text-[#F5A623]" aria-hidden="true" />
                    )}
                    <span>{w(m.title_en, m.title_si)}</span>
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {w(m.description_en, m.description_si)}
                  </p>
                </div>
                {m.earned ? (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      isMonthlySolver
                        ? "bg-[#F5A623]/20 text-[#9A4B06] dark:text-[#F5A623]"
                        : "bg-primary/15 text-primary"
                    }`}
                  >
                    <CheckCircle2 className="size-3.5" />
                    {w("Earned", "ලබාගත්තා")}
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground">
                    <Lock className="size-3" />
                    {m.progress}/{m.target}
                  </span>
                )}
              </div>
              {!m.earned && (
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-border/60">
                  <div
                    className="h-full rounded-full bg-warm transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
