import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Sparkles } from "lucide-react";
import { consumeAiHandoff } from "@/lib/aiHandoff";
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
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [vp, setVp] = useState<{ w: number; h: number }>({ w: 1280, h: 800 });
  const savedScrollYRef = useRef<number | null>(null);
  const [payload, setPayload] = useState<TutorOpenPayload>({
    contextKey: "integral-ai",
    postId: null,
    dailyQuestionId: null,
    title: "",
    initialPrompt: "",
  });

  useEffect(() => {
    setMounted(true);
    // Auto-open floating tutor if returning from /integral-ai via Minimize button!
    const params = new URLSearchParams(window.location.search);
    const openFromUrl = params.get("openAi") === "1";
    const pending = consumeAiHandoff(true);
    if (openFromUrl || pending?.autoOpenFloating) {
      setOpen(true);
      if (openFromUrl) {
        params.delete("openAi");
        const cleanQs = params.toString();
        window.history.replaceState({}, "", `${window.location.pathname}${cleanQs ? `?${cleanQs}` : ""}${window.location.hash}`);
      }
    }

    const updateVp = () => {
      const vv = window.visualViewport;
      setVp({
        w: Math.round(vv?.width ?? window.innerWidth),
        h: Math.round(vv?.height ?? window.innerHeight),
      });
    };
    updateVp();
    window.addEventListener("resize", updateVp);
    window.visualViewport?.addEventListener("resize", updateVp);
    return () => {
      window.removeEventListener("resize", updateVp);
      window.visualViewport?.removeEventListener("resize", updateVp);
    };
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<TutorOpenPayload>).detail;
      if (!detail) return;
      savedScrollYRef.current = window.scrollY;
      setPayload(detail);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, handler);
    return () => window.removeEventListener(OPEN_EVENT, handler);
  }, []);

  // Lock background page scroll ONLY on mobile full-screen overlay; keep desktop page untouched
  useEffect(() => {
    if (!open || vp.w >= 640) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open, vp.w]);

  const openPanel = () => {
    savedScrollYRef.current = window.scrollY;
    setOpen(true);
  };

  const closePanel = () => {
    const prevY = savedScrollYRef.current;
    setOpen(false);
    if (typeof prevY === "number") {
      requestAnimationFrame(() => {
        if (Math.abs(window.scrollY - prevY) > 4) {
          window.scrollTo({ top: prevY, behavior: "instant" as ScrollBehavior });
        }
      });
    }
  };

  if (!mounted) return null;

  const isMobile = vp.w < 640;
  // Constrain floating panel strictly inside available visual viewport (works at 1366x768, 1280x720, and 125-200% zoom!)
  const desktopWidth = Math.min(436, Math.max(300, vp.w - 32));
  const desktopHeight = Math.min(660, Math.max(320, vp.h - 32));

  const node = !open ? (
    <button
      type="button"
      data-testid="integral-ai-launcher"
      onClick={openPanel}
      className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-r from-sky-600 via-blue-700 to-indigo-900 px-4 py-2.5 text-sm font-bold text-white shadow-xl ring-2 ring-white/25 transition hover:-translate-y-0.5 hover:shadow-2xl focus:outline-none focus:ring-4 focus:ring-sky-400/50 sm:bottom-5 sm:right-5"
      aria-label={w("Open Integral AI", "Integral AI විවෘත කරන්න")}
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 font-serif text-xs font-bold text-amber-300">
        ∫A
      </span>
      <span>Integral AI</span>
      <Sparkles className="h-3.5 w-3.5 text-amber-300" />
    </button>
  ) : (
    <div
      style={
        isMobile
          ? { position: "fixed", left: 0, top: 0, width: "100vw", height: `${vp.h}px`, zIndex: 60 }
          : {
              position: "fixed",
              right: "16px",
              bottom: "16px",
              width: `${desktopWidth}px`,
              height: `${desktopHeight}px`,
              zIndex: 60,
            }
      }
    >
      <IntegralAiWorkspace
        compact
        initialContextKey={payload.contextKey}
        initialPostId={payload.postId ?? null}
        initialDailyQuestionId={payload.dailyQuestionId ?? null}
        initialTitle={payload.title}
        initialPrompt={payload.initialPrompt || ""}
        onClose={closePanel}
      />
    </div>
  );

  // Portal directly into document.body so global .demo CSS rules & stacking contexts NEVER affect Integral AI!
  return createPortal(node, document.body);
}
