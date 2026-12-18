import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { IntegralAiWorkspace } from "./IntegralAiWorkspace";
import { useWords } from "./Forms";

export type TutorOpenPayload = {
  contextKey: string;
  postId?: number | null;
  dailyQuestionId?: number | null;
  title: string;
  initialPrompt?: string;
};

const OPEN_EVENT = "ia:open-tutor";

export function openTutorProblem(payload: TutorOpenPayload) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<TutorOpenPayload>(OPEN_EVENT, { detail: payload }));
}

export function MathsTutor() {
  const w = useWords();
  const [open, setOpen] = useState(false);
  const [payload, setPayload] = useState<TutorOpenPayload>({
    contextKey: "integral-ai",
    postId: null,
    dailyQuestionId: null,
    title: "",
    initialPrompt: "",
  });

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<TutorOpenPayload>).detail;
      if (!detail) return;
      setPayload(detail);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, handler);
    return () => window.removeEventListener(OPEN_EVENT, handler);
  }, []);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-sky-600 via-blue-700 to-indigo-900 px-4 py-2.5 text-sm font-bold text-white shadow-xl ring-2 ring-white/25 transition hover:-translate-y-0.5 hover:shadow-2xl focus:outline-none focus:ring-4 focus:ring-sky-400/50"
        aria-label={w("Open Integral AI", "Integral AI විවෘත කරන්න")}
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 font-serif text-xs font-bold text-amber-300">
          ∫A
        </span>
        <span>Integral AI</span>
        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <IntegralAiWorkspace
        compact
        initialContextKey={payload.contextKey}
        initialPostId={payload.postId ?? null}
        initialDailyQuestionId={payload.dailyQuestionId ?? null}
        initialTitle={payload.title}
        initialPrompt={payload.initialPrompt || ""}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
