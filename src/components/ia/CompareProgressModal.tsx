import { useEffect, useState } from "react";
import { BarChart3, Lock, X } from "lucide-react";
import { Avatar } from "./bits";
import { useWords } from "./Forms";
import { call, type StudentCompareBundle } from "@/lib/client";

function MetricBar({
  label,
  meVal,
  peerVal,
  suffix = "",
  max = 100,
}: {
  label: string;
  meVal: number | null;
  peerVal: number | null;
  suffix?: string;
  max?: number;
}) {
  const mePct = meVal !== null ? Math.min(100, Math.max(0, (meVal / max) * 100)) : 0;
  const peerPct = peerVal !== null ? Math.min(100, Math.max(0, (peerVal / max) * 100)) : 0;
  return (
    <div className="space-y-1.5 rounded-2xl border border-border/75 bg-secondary/25 p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono font-bold text-primary">
          {meVal !== null ? `${meVal}${suffix}` : "—"}
        </span>
        <span className="font-semibold text-foreground">{label}</span>
        <span className="font-mono font-bold text-[#B45309] dark:text-[#F5A623]">
          {peerVal !== null ? `${peerVal}${suffix}` : "—"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="h-2 overflow-hidden rounded-full bg-secondary">
          <div className="ml-auto h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${mePct}%` }} />
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-warm transition-all duration-500" style={{ width: `${peerPct}%` }} />
        </div>
      </div>
    </div>
  );
}

export function CompareProgressModal({
  open,
  targetId,
  onClose,
}: {
  open: boolean;
  targetId: string;
  onClose: () => void;
}) {
  const w = useWords();
  const [data, setData] = useState<StudentCompareBundle | null>(null);
  const [errorCode, setErrorCode] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !targetId) return;
    setLoading(true);
    setErrorCode("");
    setData(null);
    call<StudentCompareBundle>(`student-compare?target_id=${encodeURIComponent(targetId)}`)
      .then((res) => setData(res))
      .catch((e) => setErrorCode(e instanceof Error ? e.message : "denied"))
      .finally(() => setLoading(false));
  }, [open, targetId]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={w("Compare Academic Progress", "අධ්‍යයන ප්‍රගතිය සංසන්දනය")}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#010528]/60 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-cal-enter max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="size-5 text-primary" />
            <h3 className="!my-0 text-lg font-bold text-foreground">
              {w("Compare Academic Progress", "අධ්‍යයන ප්‍රගතිය සංසන්දනය")}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={w("Close", "වසන්න")}
            className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
          >
            <X className="size-4" />
          </button>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {w("Loading comparison…", "සංසන්දනය පූරණය වෙමින්…")}
          </p>
        ) : errorCode ? (
          <div className="rounded-2xl border border-border bg-secondary/40 p-6 text-center">
            <Lock className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-2 text-sm font-semibold text-foreground">
              {errorCode === "comparison_disabled_self"
                ? w(
                    "Enable Academic Comparison in your Settings → Privacy to compare progress with friends.",
                    "මිතුරන් සමඟ සංසන්දනය කිරීමට ඔබේ සැකසුම් → පෞද්ගලිකත්වය තුළ අධ්‍යයන සංසන්දනය සක්‍රිය කරන්න.",
                  )
                : w(
                    "This student has not enabled academic comparison or restricted access.",
                    "මෙම සිසුවා අධ්‍යයන සංසන්දනය සඳහා අවසර දී නොමැත.",
                  )}
            </p>
            {errorCode === "comparison_disabled_self" && (
              <a href="/settings?section=privacy" className="btn mt-4 inline-flex text-xs">
                {w("Open Privacy Settings", "පෞද්ගලිකත්ව සැකසුම්")}
              </a>
            )}
          </div>
        ) : data ? (
          <div className="space-y-4">
            {/* Side-by-side header */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-secondary/35 p-4">
              <div className="flex items-center gap-2.5">
                {data.me.has_avatar ? (
                  <img src="/api/profile-image/avatar" alt={data.me.name} className="size-11 rounded-full object-cover ring-2 ring-primary" />
                ) : (
                  <Avatar name={data.me.name} size="md" ring="ring-2 ring-primary" />
                )}
                <div className="min-w-0">
                  <p className="!m-0 truncate text-sm font-bold text-foreground">{data.me.name}</p>
                  <p className="!m-0 text-xs text-primary">{w("You", "ඔබ")} · {data.me.batch_label}</p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2.5 text-right">
                <div className="min-w-0">
                  <p className="!m-0 truncate text-sm font-bold text-foreground">{data.peer.name}</p>
                  <p className="!m-0 text-xs text-[#9A4B06] dark:text-[#F5A623]">{data.peer.batch_label || w("Student", "ශිෂ්‍යයා")}</p>
                </div>
                {data.peer.has_avatar ? (
                  <img src={`/api/profile-image/${data.peer.id}/avatar`} alt={data.peer.name} className="size-11 rounded-full object-cover ring-2 ring-warm" />
                ) : (
                  <Avatar name={data.peer.name} hue={45} size="md" ring="ring-2 ring-warm" />
                )}
              </div>
            </div>

            <p className="rounded-xl border border-border/70 bg-secondary/25 px-3.5 py-2 text-xs text-muted-foreground">
              {w(data.note_en, data.note_si)}
            </p>

            {/* Core aggregate comparisons */}
            <div className="space-y-2.5">
              <MetricBar label={w("Average Paper Performance", "ප්‍රශ්න පත්‍ර සාමාන්‍යය")} meVal={data.me.paper_avg} peerVal={data.peer.paper_avg} suffix="%" />
              <MetricBar label={w("Average Quiz Performance", "කෙටි පරීක්ෂණ සාමාන්‍යය")} meVal={data.me.quiz_avg} peerVal={data.peer.quiz_avg} suffix="%" />
              <MetricBar label={w("First-Attempt Accuracy", "පළමු උත්සාහ නිරවද්‍යතාව")} meVal={data.me.first_attempt_accuracy_pct} peerVal={data.peer.first_attempt_accuracy_pct} suffix="%" />
              <MetricBar
                label={w("Challenge Streak (days)", "අඛණ්ඩ දෛනික අභියෝග")}
                meVal={data.me.streak}
                peerVal={data.peer.streak}
                max={Math.max(7, data.me.streak, data.peer.streak)}
              />
              <MetricBar
                label={w("Papers Completed", "සම්පූර්ණ කළ පත්‍ර")}
                meVal={data.me.completed_papers}
                peerVal={data.peer.completed_papers}
                max={Math.max(5, data.me.completed_papers, data.peer.completed_papers)}
              />
              <MetricBar
                label={w("Earned Badges", "දිනාගත් පදක්කම්")}
                meVal={data.me.earned_badges_count}
                peerVal={data.peer.earned_badges_count}
                max={Math.max(5, data.me.earned_badges_count, data.peer.earned_badges_count)}
              />
            </div>

            {/* Topic strengths comparison */}
            {data.topics.length > 0 && (
              <div className="space-y-2 border-t border-border pt-3">
                <h4 className="!my-0 text-sm font-bold text-foreground">
                  {w("Topic Strengths", "මාතෘකා දක්ෂතා")}
                </h4>
                {data.topics.map((t) => (
                  <MetricBar key={t.topic} label={t.topic} meVal={t.me_pct} peerVal={t.peer_pct} suffix="%" />
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
