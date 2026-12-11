import { Crown, Sparkles, Trophy } from "lucide-react";
import { Avatar } from "./bits";
import { useData, useWords } from "./Forms";
import type { LeaderboardData, LeaderboardEntry } from "@/lib/client";

const rankStyles = {
  1: {
    ring: "ring-[3px] ring-[#F5A623] shadow-[0_0_20px_-4px_rgba(245,166,35,0.55)]",
    badge: "bg-[#F5A623] text-[#010528]",
    hue: 48,
  },
  2: {
    ring: "ring-[3px] ring-slate-300 dark:ring-slate-400 shadow-[0_0_14px_-4px_rgba(148,163,184,0.5)]",
    badge: "bg-slate-200 text-slate-900 dark:bg-slate-400 dark:text-slate-950",
    hue: 215,
  },
  3: {
    ring: "ring-[3px] ring-[#CD7F32] shadow-[0_0_14px_-4px_rgba(205,127,50,0.45)]",
    badge: "bg-[#CD7F32] text-white",
    hue: 28,
  },
} as const;

function PerformerStoryItem({ entry }: { entry: LeaderboardEntry }) {
  const style = rankStyles[(entry.rank as 1 | 2 | 3) in rankStyles ? (entry.rank as 1 | 2 | 3) : 3];
  const profileHref = entry.is_me
    ? "/profile"
    : `/u/${encodeURIComponent(entry.username || entry.student_id || "")}`;

  return (
    <a
      href={profileHref}
      className="group flex w-[92px] shrink-0 flex-col items-center rounded-2xl px-1.5 py-2 text-center transition hover:-translate-y-0.5 hover:bg-primary/6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-[100px]"
    >
      <div className="relative">
        {entry.rank === 1 && (
          <span
            aria-hidden="true"
            className="absolute -top-3.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[#F5A623] p-1 text-[#010528] shadow-sm"
          >
            <Crown className="size-3" />
          </span>
        )}
        <div
          className={`overflow-hidden rounded-full bg-card p-[2px] transition duration-300 group-hover:scale-105 ${style.ring}`}
        >
          {entry.has_avatar && entry.student_id ? (
            <img
              src={`/api/profile-image/${entry.student_id}/avatar`}
              alt={entry.label}
              style={{ objectPosition: entry.avatar_position || "50% 50%" }}
              className="size-14 rounded-full object-cover sm:size-[60px]"
            />
          ) : (
            <Avatar name={entry.label} hue={style.hue} size="lg" />
          )}
        </div>
        <span
          className={`absolute -bottom-1 right-0 grid size-5 place-items-center rounded-full text-[10px] font-extrabold shadow-sm ${style.badge}`}
        >
          {entry.rank}
        </span>
      </div>

      <p className="mt-2 flex max-w-full items-center justify-center gap-0.5 truncate text-xs font-bold text-foreground group-hover:text-primary">
        <span className="truncate">{entry.label}</span>
        {entry.is_me && <Sparkles className="size-3 shrink-0 text-primary" aria-hidden="true" />}
      </p>
      {entry.batch_label && (
        <p className="max-w-full truncate text-[10.5px] font-medium text-muted-foreground">
          {entry.batch_label}
        </p>
      )}
      <p className="mt-0.5 font-mono text-[11px] font-bold text-primary">
        {entry.avg_pct.toFixed(1)}%
      </p>
    </a>
  );
}

export function TopThreeStrip() {
  const w = useWords();
  const { data } = useData<LeaderboardData>("leaderboard");

  const activeBoard =
    data?.boards.find((b) => b.entries.length > 0) || data?.boards[0] || null;

  return (
    <section
      aria-label={w("Top 3 Academic Performers", "ඉහළම 3 අධ්‍යයන දක්ෂතා")}
      className="animate-rise rounded-3xl border border-border/80 bg-card/85 px-4 py-3 shadow-xs backdrop-blur-md"
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Trophy className="size-3.5 text-[#D97706] dark:text-[#F5A623]" aria-hidden="true" />
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
            {w("Top 3 Performers", "ඉහළම 3 දක්ෂයින්")}
          </span>
          {activeBoard && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {activeBoard.ranking_mode === "weighted"
                ? w(
                    `${activeBoard.paper_weight ?? 70}% Papers · ${activeBoard.quiz_weight ?? 30}% Quizzes`,
                    `පත්‍ර ${activeBoard.paper_weight ?? 70}% · කෙටි පරීක්ෂණ ${activeBoard.quiz_weight ?? 30}%`,
                  )
                : w("Paper average", "ප්‍රශ්න පත්‍ර සාමාන්‍යය")}
            </span>
          )}
        </div>
        <a
          href="/settings?section=privacy"
          className="text-[11px] font-semibold text-primary hover:underline"
        >
          {data?.opt_in ? w("Privacy", "පෞද්ගලිකත්වය") : w("Opt in", "එක්වන්න")}
        </a>
      </div>

      {!activeBoard || activeBoard.entries.length === 0 ? (
        <div className="flex items-center justify-between gap-3 py-2 text-xs text-muted-foreground">
          <p>
            {w(
              "Opted-in students with qualifying published assessments in your batch appear here.",
              "ඔබේ කණ්ඩායමේ ප්‍රකාශිත ඇගයීම් සම්පූර්ණ කළ කැමැත්ත පළ කළ සිසුන් මෙහි දැක්වේ.",
            )}
          </p>
        </div>
      ) : (
        <div className="no-scrollbar flex items-start gap-2 overflow-x-auto pb-0.5 pt-2 sm:gap-3">
          {activeBoard.entries.map((entry, idx) => (
            <PerformerStoryItem
              key={`${activeBoard.batch_id}-${entry.rank}-${entry.student_id || idx}`}
              entry={entry}
            />
          ))}
        </div>
      )}
    </section>
  );
}
