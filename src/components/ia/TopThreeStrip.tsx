import { Trophy, Sparkles } from "lucide-react";
import { Avatar } from "./bits";
import { useData, useWords } from "./Forms";
import type { LeaderboardData } from "@/lib/client";

const rankHue = [60, 220, 30];

export function TopThreeStrip() {
  const w = useWords();
  const { data } = useData<LeaderboardData>("leaderboard");

  if (!data || data.boards.length === 0) return null;

  return (
    <section
      aria-label={w("Top 3 strip", "ඉහළම 3 ලැයිස්තුව")}
      className="card animate-rise mb-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow flex items-center gap-1.5">
            <Trophy className="size-3.5" />
            {w("Top 3 this window", "මෙම වාරයේ ඉහළම 3")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {w(
              "Opted in batch members ranked on comparable published papers in the same window. Ties share a rank.",
              "එකම කණ්ඩායමේ සහ කාල සීමාවේ ප්‍රකාශිත ප්‍රශ්න පත්‍ර මත කැමැත්තෙන් එක්වූ සිසුන්ගේ ශ්‍රේණිගත කිරීම. සමාන ලකුණු වලට එකම ස්ථානය හිමිවේ.",
            )}
          </p>
        </div>
        <a href="/profile" className="text-xs font-semibold text-primary underline">
          {data.opt_in
            ? w("Manage leaderboard alias", "ශ්‍රේණිගත නම සකසන්න")
            : w("Opt in from Profile", "පැතිකඩෙන් එක්වන්න")}
        </a>
      </div>

      <div className="space-y-4">
        {data.boards.map((board) => (
          <div key={board.batch_id} className="rounded-2xl border border-border bg-secondary/40 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <strong className="text-sm text-foreground">
                {board.batch_title} · {board.active_window}
              </strong>
              <span>
                {w("Minimum papers", "අවම ප්‍රශ්න පත්‍ර")}: {board.min_papers} ·{" "}
                {w("Published in window", "නිකුත් කළ පත්‍ර")}: {board.comparable_paper_count}
              </span>
            </div>

            {board.entries.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {w(
                  "No opted in students have reached the minimum paper count in this window yet.",
                  "මෙම කාල සීමාවේ අවම ප්‍රශ්න පත්‍ර ගණන සම්පූර්ණ කළ සිසුන් තවම නැත.",
                )}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                {board.entries.map((entry, idx) => (
                  <div
                    key={`${board.batch_id}-${entry.rank}-${entry.label}-${idx}`}
                    className={`flex items-center gap-3 rounded-2xl border p-3 ${
                      entry.is_me
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card/70"
                    }`}
                  >
                    <Avatar
                      name={entry.label}
                      hue={rankHue[(entry.rank - 1) % rankHue.length] ?? 220}
                      size="md"
                      {...(entry.rank === 1 ? { ring: "ring-2 ring-warm" } : {})}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-foreground">
                        <span className="rounded-full bg-warm/20 px-2 py-0.5 text-xs font-bold text-warm">
                          #{entry.rank}
                        </span>
                        <span className="truncate">{entry.label}</span>
                        {entry.is_me && <Sparkles className="size-3.5 shrink-0 text-primary" />}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        <strong className="text-foreground">{entry.avg_pct.toFixed(1)}%</strong> ·{" "}
                        {entry.papers_counted}{" "}
                        {entry.papers_counted === 1
                          ? w("paper", "පත්‍රය")
                          : w("papers", "පත්‍ර")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
