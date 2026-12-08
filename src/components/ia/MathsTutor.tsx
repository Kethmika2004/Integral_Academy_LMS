import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileText,
  History,
  Lightbulb,
  LineChart,
  Lock,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  call,
  type TutorAskResponse,
  type TutorSourceDetail,
  type TutorThreadDetail,
  type TutorThreadsData,
  type TutorTurn,
} from "@/lib/client";
import { usePrefs } from "@/lib/prefs";
import { RichTex } from "./Tex";
import { TutorDiagram } from "./TutorDiagram";
import { useError, useWords } from "./Forms";

export type TutorOpenPayload = {
  contextKey: string;
  postId?: number | null;
  title: string;
  initialPrompt?: string;
};

const OPEN_EVENT = "ia:open-tutor";

export function openTutorProblem(payload: TutorOpenPayload) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<TutorOpenPayload>(OPEN_EVENT, { detail: payload }));
}

type ActionId =
  | "hint"
  | "step_by_step"
  | "shortest_method"
  | "draw_graph"
  | "short_note"
  | "practice"
  | "check_working";

const ACTION_PROMPTS: Record<ActionId, { en: string; si: string; labelEn: string; labelSi: string }> = {
  hint: {
    en: "Give me a hint.",
    si: "මට ඉඟියක් දෙන්න.",
    labelEn: "Hint",
    labelSi: "ඉඟිය",
  },
  step_by_step: {
    en: "Show me the step by step solution.",
    si: "පියවරෙන් පියවර විසඳුම පෙන්වන්න.",
    labelEn: "Step by step",
    labelSi: "පියවරෙන් පියවර",
  },
  shortest_method: {
    en: "Show the shortest valid exam method.",
    si: "කෙටිම විභාග ක්‍රමය පෙන්වන්න.",
    labelEn: "Shortest exam method",
    labelSi: "කෙටිම විභාග ක්‍රමය",
  },
  draw_graph: {
    en: "Show me on the graph.",
    si: "ප්‍රස්තාරයේ පෙන්වන්න.",
    labelEn: "Draw a graph",
    labelSi: "ප්‍රස්තාරය",
  },
  short_note: {
    en: "Make a short note for revision.",
    si: "කෙටි සටහනක් සාදන්න.",
    labelEn: "Short note",
    labelSi: "කෙටි සටහන",
  },
  practice: {
    en: "Generate practice questions.",
    si: "පුහුණු ගැටලු ලබා දෙන්න.",
    labelEn: "Practice questions",
    labelSi: "පුහුණු ගැටලු",
  },
  check_working: {
    en: "",
    si: "",
    labelEn: "Check my working",
    labelSi: "විසඳුම පරීක්ෂා කරන්න",
  },
};

export function MathsTutor() {
  const w = useWords();
  const explain = useError();
  const { lang } = usePrefs();

  const [open, setOpen] = useState(false);
  const [tutorLang, setTutorLang] = useState<"en" | "si" | "both">(lang === "si" ? "si" : "en");
  const [contextKey, setContextKey] = useState("velocity-challenge");
  const [postId, setPostId] = useState<number | null>(null);
  const [problemTitle, setProblemTitle] = useState("v(t) = 2 − t, 0 ≤ t ≤ 4");
  const [threadId, setThreadId] = useState<number | null>(null);
  const [turns, setTurns] = useState<TutorTurn[]>([]);
  const [meta, setMeta] = useState<TutorThreadsData | null>(null);
  const [showThreads, setShowThreads] = useState(false);
  const [input, setInput] = useState("");
  const [pendingAction, setPendingAction] = useState<"ask" | ActionId>("ask");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [citationPreview, setCitationPreview] = useState<TutorSourceDetail | null>(null);
  const [citationError, setCitationError] = useState("");
  const [reportTurnId, setReportTurnId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportNotice, setReportNotice] = useState("");
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setTutorLang(lang === "si" ? "si" : "en");
  }, [lang]);

  const loadThreads = useCallback(async () => {
    try {
      const res = await call<TutorThreadsData>("tutor-threads");
      setMeta(res);
    } catch {
      // Non-fatal until opened
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadThreads();
    }
  }, [open, loadThreads]);

  // Mobile keyboard safety: track visualViewport height so input and send stay visible above virtual keyboard
  useEffect(() => {
    if (!open || typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const update = () => {
      if (window.innerWidth < 640) {
        setViewportHeight(Math.round(vv.height));
      } else {
        setViewportHeight(null);
      }
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [open]);

  // Listen for "Ask about this problem" triggers from /student or CommunityFeed
  useEffect(() => {
    function handleOpen(ev: Event) {
      const detail = (ev as CustomEvent<TutorOpenPayload>).detail;
      if (!detail) return;
      setContextKey(detail.contextKey);
      setPostId(detail.postId ?? null);
      setProblemTitle(detail.title);
      setThreadId(null);
      setTurns([]);
      setShowThreads(false);
      setError("");
      setPendingAction("ask");
      if (detail.initialPrompt) setInput(detail.initialPrompt);
      setOpen(true);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
    window.addEventListener(OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_EVENT, handleOpen);
  }, []);

  // Scroll latest turn into view
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [turns, busy]);

  async function openExistingThread(id: number) {
    setError("");
    try {
      const res = await call<TutorThreadDetail>(`tutor-thread?id=${id}`);
      setThreadId(res.thread.id);
      setContextKey(res.thread.context_key);
      setPostId(res.thread.post_id);
      setProblemTitle(res.thread.title);
      setTutorLang(res.thread.language);
      setTurns(res.turns);
      setShowThreads(false);
    } catch (e) {
      setError(explain(e));
    }
  }

  async function sendPrompt(promptText: string, action: "ask" | ActionId = pendingAction) {
    const trimmed = promptText.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError("");
    const optimisticStudent: TutorTurn = {
      id: Date.now(),
      role: "student",
      action,
      language: tutorLang,
      content: trimmed,
      diagram: null,
      verification: null,
      citations: [],
      provider_mode: meta?.provider || "local-demo",
      hint_only_applied: false,
      created: new Date().toISOString(),
    };
    setTurns((prev) => [...prev, optimisticStudent]);
    setInput("");
    setPendingAction("ask");

    try {
      const res = await call<TutorAskResponse>("tutor-ask", {
        thread_id: threadId,
        post_id: postId,
        context_key: contextKey,
        action,
        language: tutorLang,
        prompt: trimmed,
      });
      setThreadId(res.thread_id);
      setTurns((prev) => [
        ...prev.slice(0, -1),
        { ...optimisticStudent, id: res.student_turn_id },
        res.turn,
      ]);
      loadThreads();
    } catch (e) {
      setTurns((prev) => prev.slice(0, -1));
      setInput(trimmed);
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  }

  async function openCitation(sourceId: number) {
    setCitationError("");
    setCitationPreview(null);
    try {
      const src = await call<TutorSourceDetail>(`tutor-source-open?id=${sourceId}`);
      setCitationPreview(src);
    } catch (e) {
      setCitationError(explain(e));
    }
  }

  async function submitErrorReport(turnId: number) {
    if (!reportReason.trim()) return;
    try {
      await call("tutor-report-error", { turn_id: turnId, reason: reportReason.trim() });
      setReportNotice(
        w(
          "Mathematical error report sent to teachers with full context.",
          "ගණිත දෝෂ වාර්තාව සම්පූර්ණ විස්තර සමඟ ගුරුවරුන්ට යැව්වා.",
        ),
      );
      setReportTurnId(null);
      setReportReason("");
    } catch (e) {
      setError(explain(e));
    }
  }

  function handleQuickAction(act: ActionId) {
    if (act === "check_working") {
      setPendingAction("check_working");
      if (!input.trim()) {
        setInput(
          tutorLang === "si"
            ? "පියවර 1: v(2) = 0 නිසා පිළිතුර t = 2 s වේ."
            : "Step 1: v(2) = 0 so the particle returns at t = 2 s.",
        );
      }
      inputRef.current?.focus();
      return;
    }
    const preset = ACTION_PROMPTS[act];
    const promptText = tutorLang === "si" ? preset.si : preset.en;
    void sendPrompt(promptText, act);
  }

  return (
    <>
      {/* Compact fixed launcher at the bottom of /student */}
      {!open && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 pb-[env(safe-area-inset-bottom)]">
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setTimeout(() => inputRef.current?.focus(), 60);
            }}
            aria-label={w("Open Combined Maths Tutor", "සංයුක්ත ගණිත ගුරුවරයා විවෘත කරන්න")}
            className="btn shadow-xl ring-2 ring-primary/30"
          >
            <Sparkles className="size-4" />
            <span>{w("Maths Tutor", "ගණිත ගුරුවරයා")}</span>
          </button>
        </div>
      )}

      {/* Mobile-keyboard-safe sheet / desktop drawer */}
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label={w("Combined Mathematics Tutor", "සංයුක්ත ගණිත ගුරුවරයා")}
          style={viewportHeight ? { height: `${viewportHeight}px` } : undefined}
          className="fixed inset-x-0 top-0 z-50 flex h-[100dvh] flex-col bg-background text-foreground sm:inset-auto sm:bottom-4 sm:right-4 sm:h-[min(86vh,760px)] sm:w-[min(94vw,30rem)] sm:overflow-hidden sm:rounded-3xl sm:border sm:border-border sm:shadow-2xl"
        >
          {/* Sticky Header */}
          <div className="shrink-0 border-b border-border bg-card/95 px-4 py-3 backdrop-blur">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Sparkles className="size-4 shrink-0 text-primary" />
                  <h2 className="!my-0 !text-lg !leading-tight font-bold">
                    {w("Combined Maths Tutor", "සංයුක්ත ගණිත ගුරුවරයා")}
                  </h2>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5">
                    <Lock className="size-3" />
                    {w("Private to you", "පෞද්ගලික සංවාදය")}
                  </span>
                  <span className="rounded-full border border-border px-2 py-0.5">
                    {meta?.provider === "anthropic"
                      ? "Claude API"
                      : meta?.provider === "openai"
                        ? "OpenAI API"
                        : w("Local demo · $0", "දේශීය ආදර්ශන · $0")}
                  </span>
                  {meta?.hint_only_active && (
                    <span className="rounded-full bg-warm/20 px-2 py-0.5 font-semibold text-warm">
                      {w("Hint only mode", "ඉඟි පමණක් මාදිලිය")}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowThreads((v) => !v)}
                  title={w("Past chats", "පෙර සංවාද")}
                  aria-label={w("Past chats", "පෙර සංවාද")}
                  className="inline-flex size-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:border-primary hover:text-primary"
                >
                  <History className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setThreadId(null);
                    setTurns([]);
                    setShowThreads(false);
                    setError("");
                  }}
                  title={w("New chat", "නව සංවාදය")}
                  aria-label={w("New chat", "නව සංවාදය")}
                  className="inline-flex size-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:border-primary hover:text-primary"
                >
                  <MessageSquarePlus className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={w("Close tutor", "ගුරුවරයා වසන්න")}
                  className="inline-flex size-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:border-primary hover:text-primary"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Active problem + Language toggle */}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-semibold text-primary" title={problemTitle}>
                {w("Problem", "ගැටලුව")}: {problemTitle}
              </span>
              <div
                role="group"
                aria-label={w("Tutor language", "ගුරුවරයාගේ භාෂාව")}
                className="inline-flex rounded-full border border-border bg-secondary/40 p-0.5"
              >
                {(
                  [
                    ["en", "EN"],
                    ["si", "සිංහල"],
                    ["both", w("Mixed", "මිශ්‍ර")],
                  ] as const
                ).map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setTutorLang(code)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      tutorLang === code
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Scrollable body (Past threads OR Conversation) */}
          <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {showThreads ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground">
                  {w("Your private tutor history", "ඔබේ පෞද්ගලික ඉගෙනුම් ඉතිහාසය")}
                </p>
                {!meta?.threads.length && (
                  <p className="text-sm text-muted-foreground">
                    {w("No saved conversations yet.", "තවම සුරැකි සංවාද නැත.")}
                  </p>
                )}
                {meta?.threads.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => openExistingThread(th.id)}
                    className="block w-full rounded-2xl border border-border bg-card p-3 text-left text-sm hover:border-primary"
                  >
                    <p className="font-semibold text-foreground">{th.title}</p>
                    <small className="text-muted-foreground">
                      {th.language.toUpperCase()} ·{" "}
                      {new Date(th.updated).toLocaleString("en-GB", {
                        timeZone: "Asia/Colombo",
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </small>
                  </button>
                ))}
              </div>
            ) : (
              <>
                {!turns.length && (
                  <div className="rounded-2xl border border-border bg-secondary/35 p-3.5 text-sm space-y-2">
                    <p className="font-semibold text-foreground">
                      {w(
                        "Ask in Sinhala, English, or mixed language.",
                        "සිංහල, ඉංග්‍රීසි හෝ මිශ්‍ර භාෂාවෙන් අසන්න.",
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {w(
                        "Start with the velocity time challenge or pick any learning action below. Your chat stays private and separate from the shared feed.",
                        "ප්‍රවේග කාල අභියෝගයෙන් ආරම්භ කරන්න හෝ පහත ක්‍රියාවක් තෝරන්න. මෙම සංවාදය ඔබට පමණක් පෞද්ගලිකයි.",
                      )}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {[
                        tutorLang === "si" ? "මට ඉඟියක් දෙන්න." : "Give me a hint.",
                        tutorLang === "si" ? "ඇයි තත්පර 2 නොවන්නේ?" : "Why isn't it 2 seconds?",
                        tutorLang === "si" ? "ප්‍රස්තාරයේ පෙන්වන්න." : "Show me on the graph.",
                      ].map((sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => sendPrompt(sample, "ask")}
                          className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/20"
                        >
                          {sample}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {turns.map((turn) => (
                  <div
                    key={turn.id}
                    className={`rounded-2xl p-3.5 text-sm leading-relaxed ${
                      turn.role === "student"
                        ? "ml-6 bg-primary text-primary-foreground"
                        : "mr-2 border border-border bg-card text-foreground"
                    }`}
                  >
                    <div className="whitespace-pre-wrap break-words">
                      <RichTex text={turn.content} />
                    </div>

                    {turn.diagram && <TutorDiagram diagram={turn.diagram} />}

                    {/* Verification vs Teacher Judgment distinction */}
                    {turn.role === "tutor" && turn.verification && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                        {turn.verification.auto_verified && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 font-semibold text-success">
                            <ShieldCheck className="size-3" />
                            {w("Calculation auto verified", "ගණනය ස්වයංක්‍රීයව තහවුරු කළා")}
                          </span>
                        )}
                        {turn.hint_only_applied && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-warm/15 px-2 py-0.5 font-semibold text-warm">
                            <Lightbulb className="size-3" />
                            {w("Hint only guard active", "ඉඟි පමණක් ආරක්ෂාව")}
                          </span>
                        )}
                        {turn.verification.teacher_judgment_note && (
                          <span className="text-muted-foreground">
                            {w(
                              "Explanation open to teacher review",
                              "පැහැදිලි කිරීම ගුරු සමාලෝචනයට විවෘතයි",
                            )}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Citations */}
                    {turn.role === "tutor" && turn.citations.length > 0 && (
                      <div className="mt-2.5 space-y-1 border-t border-border/70 pt-2">
                        <p className="text-[11px] font-semibold text-muted-foreground">
                          {w("Approved sources", "අනුමත ඉගෙනුම් මූලාශ්‍ර")}:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {turn.citations.map((c) => (
                            <button
                              key={c.source_id}
                              type="button"
                              onClick={() => openCitation(c.source_id)}
                              className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/20"
                            >
                              <BookOpen className="size-3" />
                              {c.title}
                              {c.page_or_section ? ` (${c.page_or_section})` : ""}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Report a mathematical error */}
                    {turn.role === "tutor" && (
                      <div className="mt-2 border-t border-border/60 pt-2">
                        {reportTurnId === turn.id ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={reportReason}
                              onChange={(e) => setReportReason(e.target.value)}
                              placeholder={w(
                                "Describe the mathematical or Sinhala error",
                                "ගණිත හෝ සිංහල දෝෂය විස්තර කරන්න",
                              )}
                              aria-label={w("Mathematical error reason", "ගණිත දෝෂ හේතුව")}
                              className="w-full rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => submitErrorReport(turn.id)}
                                className="rounded-full bg-warm px-3 py-1 text-xs font-semibold text-background"
                              >
                                {w("Send error report", "දෝෂ වාර්තාව යවන්න")}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReportTurnId(null);
                                  setReportReason("");
                                }}
                                className="rounded-full border border-border px-3 py-1 text-xs"
                              >
                                {w("Cancel", "අවලංගු කරන්න")}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setReportTurnId(turn.id);
                              setReportNotice("");
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-warm"
                          >
                            <AlertTriangle className="size-3" />
                            {w("Report a mathematical error", "ගණිත දෝෂයක් වාර්තා කරන්න")}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {busy && (
                  <p className="text-xs text-muted-foreground">
                    {w("Checking calculations…", "ගණනය පරීක්ෂා කරමින්…")}
                  </p>
                )}

                {citationPreview && (
                  <div className="rounded-2xl border border-primary/50 bg-secondary/40 p-3.5 text-xs space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-foreground">{citationPreview.title}</p>
                        <p className="text-muted-foreground">
                          {citationPreview.subject_area.toUpperCase()} · {citationPreview.topic} ·{" "}
                          {citationPreview.syllabus_version}
                          {citationPreview.page_or_section ? ` · ${citationPreview.page_or_section}` : ""}
                          {citationPreview.synthetic_example
                            ? ` · ${w("Synthetic example", "ආදර්ශන සටහන")}`
                            : ` · ${w("Approved material", "අනුමත සටහන")}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCitationPreview(null)}
                        aria-label={w("Close source preview", "මූලාශ්‍රය වසන්න")}
                        className="rounded-full border border-border p-1"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                    <div className="whitespace-pre-wrap text-foreground leading-relaxed">
                      <RichTex text={citationPreview.content} />
                    </div>
                  </div>
                )}

                {citationError && (
                  <p role="alert" className="notice text-xs">
                    {citationError}
                  </p>
                )}
                {reportNotice && (
                  <p role="status" className="notice text-xs">
                    {reportNotice}
                  </p>
                )}
                {error && (
                  <p role="alert" className="notice text-xs">
                    {error}
                  </p>
                )}
              </>
            )}
          </div>

          {/* Sticky Bottom Composer (always above mobile keyboard) */}
          <div className="shrink-0 border-t border-border bg-card/95 px-3 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur">
            {/* 7 Core Learning Actions */}
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  ["hint", Lightbulb],
                  ["step_by_step", CheckCircle2],
                  ["shortest_method", Sparkles],
                  ["draw_graph", LineChart],
                  ["short_note", FileText],
                  ["practice", BookOpen],
                  ["check_working", ShieldCheck],
                ] as const
              ).map(([id, Icon]) => {
                const cfg = ACTION_PROMPTS[id];
                const active = pendingAction === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleQuickAction(id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:border-primary"
                    }`}
                  >
                    <Icon className="size-3.5" />
                    {tutorLang === "si" ? cfg.labelSi : cfg.labelEn}
                  </button>
                );
              })}
            </div>

            {pendingAction === "check_working" && (
              <p className="mb-1.5 text-[11px] font-semibold text-primary">
                {w(
                  "Paste or type your steps below to find the first unsupported step.",
                  "පළමු දෝෂ සහිත පියවර හඳුනා ගැනීමට ඔබේ විසඳුම පහතින් ඇතුළත් කරන්න.",
                )}
              </p>
            )}

            {input.includes("$") && (
              <div className="mb-1.5 max-h-16 overflow-y-auto rounded-xl border border-border bg-secondary/35 px-2.5 py-1 text-xs">
                <RichTex text={input} />
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendPrompt(input, pendingAction);
              }}
              className="flex items-end gap-2"
            >
              <textarea
                ref={inputRef}
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendPrompt(input, pendingAction);
                  }
                }}
                placeholder={w(
                  "Ask a maths question or paste your working…",
                  "ගණිත ප්‍රශ්නයක් අසන්න හෝ ඔබේ පියවර ලියන්න…",
                )}
                aria-label={w("Message to maths tutor", "ගණිත ගුරුවරයාට පණිවිඩය")}
                className="min-h-11 max-h-28 flex-1 resize-none rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label={w("Send to tutor", "යවන්න")}
                className="btn min-h-11 shrink-0 !px-3.5"
              >
                <Send className="size-4" />
                <span className="hidden sm:inline">{w("Send", "යවන්න")}</span>
              </button>
            </form>
          </div>
        </section>
      )}
    </>
  );
}
