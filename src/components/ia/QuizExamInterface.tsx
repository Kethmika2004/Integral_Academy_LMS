import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Eraser,
  Flag,
  Send,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { MathText } from "./Tex";
import { Wait, useWords } from "./Forms";
import { call, type QuizAttemptBundle, type QuizQuestionItem } from "@/lib/client";

function formatMMSS(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

function isAnswered(val: unknown) {
  if (val === undefined || val === null) return false;
  if (typeof val === "string") return val.trim().length > 0;
  if (Array.isArray(val)) return val.length > 0;
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    return Boolean(
      (typeof obj["text"] === "string" && obj["text"].trim()) ||
        obj["file_name"] ||
        obj["file_data"],
    );
  }
  return true;
}

export function QuizExamInterface({
  attemptId,
  onExit,
}: {
  attemptId: number;
  onExit: () => void;
}) {
  const w = useWords();
  const si = w("a", "b") === "b";
  const [bundle, setBundle] = useState<QuizAttemptBundle | null>(null);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [flagged, setFlagged] = useState<string[]>([]);
  const [version, setVersion] = useState(1);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(0);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "offline" | "reconnecting">("saved");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{
    receipt_code: string;
    status: string;
    submitted_at: string;
    attempt_number: number;
    answered_count?: number;
    unanswered_count?: number;
    score?: number | null;
    results_published?: boolean;
  } | null>(null);

  const deadlineMsRef = useRef<number>(0);
  const saveTimerRef = useRef<number | null>(null);
  const latestAnswersRef = useRef(answers);
  const latestFlaggedRef = useRef(flagged);
  const versionRef = useRef(version);
  latestAnswersRef.current = answers;
  latestFlaggedRef.current = flagged;
  versionRef.current = version;

  const loadAttempt = useCallback(async () => {
    setError("");
    try {
      const res = await call<QuizAttemptBundle>(`quiz-attempt-get?attempt_id=${attemptId}`);
      setBundle(res);
      setAnswers(res.attempt.answers || {});
      setFlagged(res.attempt.flagged || []);
      setVersion(res.attempt.version || 1);
      deadlineMsRef.current = Date.now() + res.attempt.remaining_seconds * 1000;
      setRemainingSec(res.attempt.remaining_seconds);
      if (res.attempt.status !== "in_progress") {
        setReceipt({
          receipt_code: res.attempt.receipt_code || `QZ-${res.attempt.id}`,
          status: res.attempt.status,
          submitted_at: res.attempt.submitted_at || new Date().toISOString(),
          attempt_number: res.attempt.attempt_number,
          score: res.attempt.score,
          results_published: res.attempt.score !== null,
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "unavailable");
    }
  }, [attemptId]);

  useEffect(() => {
    void loadAttempt();
  }, [loadAttempt]);

  const flushAutosave = useCallback(async () => {
    if (!bundle || bundle.attempt.status !== "in_progress" || receipt) return;
    setSaveState("saving");
    try {
      const res = await call<{
        ok: boolean;
        version?: number;
        remaining_seconds?: number;
        expired?: boolean;
        receipt_code?: string;
        status?: string;
        conflict?: boolean;
        answers?: Record<string, unknown>;
        flagged?: string[];
      }>("quiz-attempt-autosave", {
        attempt_id: attemptId,
        version: versionRef.current,
        answers: latestAnswersRef.current,
        flagged: latestFlaggedRef.current,
      });
      if (res.expired) {
        setReceipt({
          receipt_code: res.receipt_code || `QZ-${attemptId}`,
          status: res.status || "auto_submitted",
          submitted_at: new Date().toISOString(),
          attempt_number: bundle.attempt.attempt_number,
        });
        return;
      }
      if (res.conflict && res.answers) {
        setAnswers(res.answers);
        setFlagged(res.flagged || []);
        setVersion(res.version || versionRef.current + 1);
        setSaveState("saved");
        return;
      }
      if (res.version) setVersion(res.version);
      if (typeof res.remaining_seconds === "number") {
        deadlineMsRef.current = Date.now() + res.remaining_seconds * 1000;
        setRemainingSec(res.remaining_seconds);
      }
      setSaveState("saved");
    } catch {
      setSaveState("offline");
    }
  }, [attemptId, bundle, receipt]);

  const scheduleAutosave = useCallback(() => {
    setSaveState("saving");
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void flushAutosave();
    }, 650);
  }, [flushAutosave]);

  // Recover autosave when browser reconnects
  useEffect(() => {
    const onOnline = () => {
      setSaveState("reconnecting");
      void flushAutosave();
    };
    const onOffline = () => setSaveState("offline");
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [flushAutosave]);

  const handleSubmit = useCallback(async () => {
    if (submitting || receipt) return;
    setSubmitting(true);
    try {
      const res = await call<{
        ok: boolean;
        status: string;
        receipt_code: string;
        submitted_at: string;
        attempt_number: number;
        answered_count?: number;
        unanswered_count?: number;
        score?: number | null;
        results_published?: boolean;
      }>("quiz-attempt-submit", {
        attempt_id: attemptId,
        answers: latestAnswersRef.current,
        flagged: latestFlaggedRef.current,
      });
      setConfirmOpen(false);
      setReceipt(res);
      await loadAttempt();
    } catch {
      setSaveState("offline");
    } finally {
      setSubmitting(false);
    }
  }, [attemptId, loadAttempt, receipt, submitting]);

  // Server-anchored countdown timer + automatic expiry submission
  useEffect(() => {
    if (!bundle || bundle.attempt.status !== "in_progress" || receipt) return;
    const id = window.setInterval(() => {
      const rem = Math.max(0, Math.ceil((deadlineMsRef.current - Date.now()) / 1000));
      setRemainingSec(rem);
      if (rem <= 0) {
        window.clearInterval(id);
        void handleSubmit();
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [bundle, handleSubmit, receipt]);

  if (!bundle) return <Wait error={error} retry={() => void loadAttempt()} />;

  const { quiz, questions, attempt } = bundle;
  const isReadOnly = attempt.status !== "in_progress" || Boolean(receipt);
  const currentQ: QuizQuestionItem | undefined = questions[currentIdx];
  const answeredCount = questions.filter((q) => isAnswered(answers[q.id])).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);

  const setAnswer = (qid: string, val: unknown) => {
    if (isReadOnly) return;
    setAnswers((prev) => ({ ...prev, [qid]: val }));
    scheduleAutosave();
  };

  const toggleFlag = (qid: string) => {
    if (isReadOnly) return;
    setFlagged((prev) => (prev.includes(qid) ? prev.filter((x) => x !== qid) : [...prev, qid]));
    scheduleAutosave();
  };

  const lowTime = !isReadOnly && remainingSec <= 300;
  const criticalTime = !isReadOnly && remainingSec <= 60;

  return (
    <div className="space-y-5 animate-rise">
      {/* STICKY EXAM TOP BAR */}
      <div className="sticky top-16 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/95 px-4 py-3 shadow-md backdrop-blur-xl">
        <div className="min-w-0">
          <p className="!m-0 text-[10.5px] font-bold uppercase tracking-wider text-primary">
            {w("Attempt", "උත්සාහය")} #{attempt.attempt_number} · {quiz.topic || w("Assessment", "ඇගයීම")}
          </p>
          <h2 className="!m-0 truncate text-base font-bold text-foreground">{quiz.title}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Save indicator */}
          {!isReadOnly && (
            <span
              role="status"
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${
                saveState === "offline"
                  ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                  : saveState === "saving" || saveState === "reconnecting"
                    ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                    : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
              }`}
            >
              {saveState === "offline" ? <CloudOff className="size-3.5" /> : <Cloud className="size-3.5" />}
              {saveState === "saving"
                ? w("Saving…", "සුරකිමින්…")
                : saveState === "offline"
                  ? w("Connection lost", "සම්බන්ධතාව බිඳී ඇත")
                  : saveState === "reconnecting"
                    ? w("Reconnecting…", "නැවත සම්බන්ධ වෙමින්…")
                    : w("Saved", "සුරකින ලදී")}
            </span>
          )}

          {/* Server-controlled Countdown */}
          {!isReadOnly ? (
            <div
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-sm font-extrabold tabular-nums transition ${
                criticalTime
                  ? "animate-pulse border-rose-500 bg-rose-600 text-white"
                  : lowTime
                    ? "border-amber-500 bg-amber-500/18 text-amber-900 dark:text-amber-200"
                    : "border-primary/35 bg-primary/10 text-primary"
              }`}
            >
              <Clock className="size-4" />
              {formatMMSS(remainingSec)}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1 text-xs font-bold text-white">
              <CheckCircle2 className="size-3.5" />
              {attempt.status === "auto_submitted" ? w("Auto-Submitted", "ස්වයංක්‍රීයව ඉදිරිපත් විය") : w("Submitted", "ඉදිරිපත් කරන ලදී")}
            </span>
          )}

          {!isReadOnly ? (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-90"
            >
              <Send className="size-3.5" />
              {w("Submit Quiz", "පරීක්ෂණය ඉදිරිපත් කරන්න")}
            </button>
          ) : (
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-bold text-foreground hover:border-primary"
            >
              <ArrowLeft className="size-3.5" />
              {w("Back to Dashboard", "පුවරුවට")}
            </button>
          )}
        </div>
      </div>

      {/* SUBMISSION RECEIPT BANNER */}
      {receipt && (
        <section className="rounded-3xl border border-emerald-500/40 bg-emerald-500/10 p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="size-6" />
              <h3 className="!m-0 text-lg font-bold">{w("Official Submission Receipt", "නිල ඉදිරිපත් කිරීමේ කුවිතාන්සිය")}</h3>
            </div>
            <span className="rounded-full bg-emerald-600 px-3.5 py-1 font-mono text-xs font-bold text-white">
              {receipt.receipt_code}
            </span>
          </div>
          <div className="grid gap-2 text-xs sm:grid-cols-4">
            <div>
              <span className="text-muted-foreground">{w("Submitted at", "ඉදිරිපත් කළ වේලාව")}</span>
              <p className="!m-0 font-bold text-foreground">
                {new Date(receipt.submitted_at).toLocaleString("en-GB", { timeZone: "Asia/Colombo" })}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">{w("Attempt", "උත්සාහය")}</span>
              <p className="!m-0 font-bold text-foreground">#{receipt.attempt_number}</p>
            </div>
            <div>
              <span className="text-muted-foreground">{w("Answered", "පිළිතුරු දුන්")}</span>
              <p className="!m-0 font-bold text-foreground">
                {answeredCount} / {questions.length}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">{w("Result Status", "ප්‍රතිඵල තත්ත්වය")}</span>
              <p className="!m-0 font-bold text-foreground">
                {attempt.score !== null
                  ? `${attempt.score} / ${quiz.max_marks}`
                  : w("Pending teacher publication", "ගුරු ප්‍රකාශනය බලාපොරොත්තුවෙන්")}
              </p>
            </div>
          </div>
          {attempt.teacher_feedback && (
            <p className="!m-0 mt-2 rounded-xl border border-border bg-card/80 px-3 py-2 text-xs text-foreground">
              <strong>{w("Teacher Feedback:", "ගුරු ප්‍රතිචාරය:")}</strong> {attempt.teacher_feedback}
            </p>
          )}
        </section>
      )}

      {/* MAIN EXAM BODY + QUESTION NAVIGATOR */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_270px]">
        {currentQ ? (
          <article className="card space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-primary px-3 py-1 text-xs font-extrabold text-primary-foreground">
                  {w("Question", "ප්‍රශ්නය")} {currentIdx + 1} / {questions.length}
                </span>
                <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-bold text-foreground">
                  {currentQ.marks} {w("marks", "ලකුණු")}
                </span>
              </div>
              {!isReadOnly && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleFlag(currentQ.id)}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold transition ${
                      flagged.includes(currentQ.id)
                        ? "border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                        : "border-border text-muted-foreground hover:border-primary"
                    }`}
                  >
                    <Flag className="size-3.5" />
                    {flagged.includes(currentQ.id) ? w("Flagged", "සලකුණු කළා") : w("Flag for review", "සමාලෝචනයට")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnswer(currentQ.id, "")}
                    className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground hover:text-destructive"
                  >
                    <Eraser className="size-3.5" />
                    {w("Clear", "මකන්න")}
                  </button>
                </div>
              )}
            </div>

            {/* Prompt & Diagram */}
            <div className="space-y-3 text-base leading-relaxed text-foreground">
              <MathText text={si && currentQ.prompt_si ? currentQ.prompt_si : currentQ.prompt} />
              {currentQ.diagram_url && (
                <img
                  src={currentQ.diagram_url}
                  alt="Question diagram"
                  className="max-h-72 rounded-2xl border border-border object-contain"
                />
              )}
              {currentQ.subparts && currentQ.subparts.length > 0 && (
                <div className="space-y-2 rounded-2xl border border-border bg-secondary/30 p-3.5 text-sm">
                  {currentQ.subparts.map((sp, i) => (
                    <div key={i} className="flex justify-between gap-2">
                      <div>
                        <strong>({sp.label || String.fromCharCode(97 + i)})</strong> <MathText text={sp.prompt} />
                      </div>
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">[{sp.marks}m]</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Answer Controls by Question Type */}
            <div className="space-y-2.5">
              {(currentQ.type === "mcq_single" || currentQ.type === "true_false") && (
                <div className="space-y-2">
                  {(currentQ.type === "true_false" ? ["True", "False"] : currentQ.options || []).map((opt) => {
                    const checked = String(answers[currentQ.id] || "") === opt;
                    return (
                      <label
                        key={opt}
                        className={`!m-0 !flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-sm transition ${
                          checked ? "border-primary bg-primary/10 font-bold" : "border-border bg-secondary/25 hover:border-primary/40"
                        }`}
                      >
                        <input
                          type="radio"
                          disabled={isReadOnly}
                          name={`q-${currentQ.id}`}
                          checked={checked}
                          onChange={() => setAnswer(currentQ.id, opt)}
                          className="!m-0 !size-4"
                        />
                        <MathText text={opt} />
                      </label>
                    );
                  })}
                </div>
              )}

              {currentQ.type === "mcq_multi" && (
                <div className="space-y-2">
                  {(currentQ.options || []).map((opt) => {
                    const list = Array.isArray(answers[currentQ.id]) ? (answers[currentQ.id] as string[]) : [];
                    const checked = list.includes(opt);
                    return (
                      <label
                        key={opt}
                        className={`!m-0 !flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-sm transition ${
                          checked ? "border-primary bg-primary/10 font-bold" : "border-border bg-secondary/25 hover:border-primary/40"
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={isReadOnly}
                          checked={checked}
                          onChange={() => {
                            const next = checked ? list.filter((x) => x !== opt) : [...list, opt];
                            setAnswer(currentQ.id, next);
                          }}
                          className="!m-0 !size-4"
                        />
                        <MathText text={opt} />
                      </label>
                    );
                  })}
                </div>
              )}

              {(currentQ.type === "numerical" || currentQ.type === "exact_math" || currentQ.type === "short_text") && (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    disabled={isReadOnly}
                    value={String(answers[currentQ.id] || "")}
                    onChange={(e) => setAnswer(currentQ.id, e.target.value)}
                    placeholder={
                      currentQ.type === "numerical"
                        ? w("Enter numerical value…", "සංඛ්‍යාත්මක අගය ඇතුළත් කරන්න…")
                        : currentQ.type === "exact_math"
                          ? w("Enter exact mathematical expression…", "නිවැරදි ගණිත ප්‍රකාශනය ඇතුළත් කරන්න…")
                          : w("Enter your short answer…", "කෙටි පිළිතුර ඇතුළත් කරන්න…")
                    }
                    className="!m-0 font-mono"
                  />
                </div>
              )}

              {(currentQ.type === "structured" || currentQ.type === "essay" || currentQ.type === "handwritten") && (
                <div className="space-y-3">
                  <textarea
                    rows={5}
                    disabled={isReadOnly}
                    value={
                      typeof answers[currentQ.id] === "object" && answers[currentQ.id] !== null
                        ? String((answers[currentQ.id] as Record<string, unknown>)["text"] || "")
                        : String(answers[currentQ.id] || "")
                    }
                    onChange={(e) => {
                      const prevObj =
                        typeof answers[currentQ.id] === "object" && answers[currentQ.id] !== null
                          ? (answers[currentQ.id] as Record<string, unknown>)
                          : {};
                      setAnswer(currentQ.id, { ...prevObj, text: e.target.value });
                    }}
                    placeholder={w("Write your full step-by-step working here…", "ඔබගේ පියවරෙන් පියවර විසඳුම මෙහි ලියන්න…")}
                    className="!m-0"
                  />
                  {currentQ.allow_upload && !isReadOnly && (
                    <label className="!m-0 !inline-flex cursor-pointer items-center gap-2 rounded-full border border-border bg-secondary/50 px-4 py-2 text-xs font-bold text-foreground hover:border-primary">
                      <Upload className="size-3.5 text-primary" />
                      <span>
                        {typeof answers[currentQ.id] === "object" &&
                        answers[currentQ.id] !== null &&
                        (answers[currentQ.id] as Record<string, unknown>)["file_name"]
                          ? `${w("Attached:", "අමුණා ඇත:")} ${String((answers[currentQ.id] as Record<string, unknown>)["file_name"])}`
                          : w("Upload handwritten solution (PNG/JPG/PDF)", "අතින් ලියූ විසඳුම උඩුගත කරන්න")}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,application/pdf"
                        className="!hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f || f.size > 4 * 1024 * 1024) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            const prevObj =
                              typeof answers[currentQ.id] === "object" && answers[currentQ.id] !== null
                                ? (answers[currentQ.id] as Record<string, unknown>)
                                : { text: String(answers[currentQ.id] || "") };
                            setAnswer(currentQ.id, {
                              ...prevObj,
                              file_name: f.name,
                              file_data: String(reader.result || "").split(",")[1] || "",
                            });
                          };
                          reader.readAsDataURL(f);
                        }}
                      />
                    </label>
                  )}
                </div>
              )}

              {/* Released Answer Key Review (ONLY when teacher released answers) */}
              {isReadOnly && currentQ.correct_answer !== undefined && (
                <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs space-y-1">
                  <p className="!m-0 font-bold text-emerald-800 dark:text-emerald-300">
                    {w("Official Answer:", "නිල පිළිතුර:")}{" "}
                    <span className="font-mono">{String(currentQ.correct_answer)}</span>
                  </p>
                  {currentQ.explanation && <MathText text={currentQ.explanation} />}
                </div>
              )}
            </div>

            {/* Prev / Next Footer */}
            <div className="flex items-center justify-between border-t border-border pt-4">
              <button
                type="button"
                disabled={currentIdx <= 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-bold disabled:opacity-40 hover:border-primary"
              >
                <ArrowLeft className="size-3.5" />
                {w("Previous", "පෙර")}
              </button>
              <button
                type="button"
                disabled={currentIdx >= questions.length - 1}
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground disabled:opacity-40"
              >
                {w("Next", "ඊළඟ")}
                <ArrowRight className="size-3.5" />
              </button>
            </div>
          </article>
        ) : (
          <div className="card py-10 text-center text-sm text-muted-foreground">
            {w("No questions configured for this assessment.", "මෙම ඇගයීම සඳහා ප්‍රශ්න නොමැත.")}
          </div>
        )}

        {/* RIGHT SIDEBAR: QUESTION NAVIGATOR */}
        <aside className="card space-y-4 self-start">
          <div>
            <h3 className="!my-0 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {w("Question Navigator", "ප්‍රශ්න සංචාලකය")}
            </h3>
            <p className="!m-0 mt-1 text-xs text-foreground">
              <strong>{answeredCount}</strong> / {questions.length} {w("answered", "පිළිතුරු දී ඇත")}
            </p>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const active = idx === currentIdx;
              const done = isAnswered(answers[q.id]);
              const isFlagged = flagged.includes(q.id);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Question ${idx + 1}${done ? " answered" : ""}${isFlagged ? " flagged" : ""}`}
                  className={`relative grid h-10 place-items-center rounded-xl border font-mono text-xs font-bold transition ${
                    active
                      ? "border-primary bg-primary text-primary-foreground ring-2 ring-primary/30"
                      : done
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                        : "border-border bg-secondary/40 text-foreground hover:border-primary/50"
                  }`}
                >
                  {idx + 1}
                  {isFlagged && (
                    <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-amber-500 ring-2 ring-card" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-border pt-3 text-[10.5px] font-semibold text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded bg-primary" /> {w("Current", "වත්මන්")}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded bg-emerald-500" /> {w("Answered", "පිළිතුරු දුන්")}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-full bg-amber-500" /> {w("Flagged", "සලකුණු කළ")}
            </span>
          </div>

          <p className="!m-0 rounded-xl border border-border bg-secondary/35 p-2.5 text-[11px] text-muted-foreground">
            {w(
              "Your timer is enforced by the academy server. Answers auto-save and auto-submit when time expires.",
              "කාලය සේවාදායකය මඟින් පාලනය වේ. පිළිතුරු ස්වයංක්‍රීයව සුරැකී කාලය අවසන් වූ විට ඉදිරිපත් වේ.",
            )}
          </p>
        </aside>
      </div>

      {/* FINAL SUBMIT CONFIRMATION DIALOG */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#010528]/65 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5 text-foreground">
              <AlertTriangle className="size-6 text-amber-500" />
              <h3 className="!m-0 text-lg font-bold">{w("Confirm Quiz Submission", "පරීක්ෂණය ඉදිරිපත් කිරීම තහවුරු කරන්න")}</h3>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-secondary/40 p-4 text-center text-xs">
              <div>
                <p className="!m-0 text-muted-foreground">{w("Answered", "පිළිතුරු දුන්")}</p>
                <p className="!m-0 mt-1 font-mono text-2xl font-extrabold text-emerald-600">{answeredCount}</p>
              </div>
              <div>
                <p className="!m-0 text-muted-foreground">{w("Unanswered", "පිළිතුරු නොදුන්")}</p>
                <p className="!m-0 mt-1 font-mono text-2xl font-extrabold text-amber-600">{unansweredCount}</p>
              </div>
            </div>
            <p className="!m-0 text-xs text-muted-foreground">
              {w(
                "Once submitted, you cannot edit answers for this attempt.",
                "ඉදිරිපත් කළ පසු මෙම උත්සාහයේ පිළිතුරු වෙනස් කළ නොහැක.",
              )}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground"
              >
                {w("Keep Working", "ආපසු යන්න")}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit()}
                className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting ? w("Submitting…", "ඉදිරිපත් කරමින්…") : w("Submit Final Answers", "අවසන් පිළිතුරු යවන්න")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
