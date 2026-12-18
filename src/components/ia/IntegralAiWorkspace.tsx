import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Bookmark,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Keyboard,
  Lock,
  Maximize2,
  MessageSquarePlus,
  Pencil,
  Pin,
  Printer,
  RefreshCw,
  RotateCw,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import {
  call,
  streamTutor,
  type AiAttachment,
  type TutorCitation,
  type TutorDiagramData,
  type TutorMemoryBundle,
  type TutorSourceDetail,
  type TutorThreadDetail,
  type TutorThreadSummary,
  type TutorThreadsData,
  type TutorTurn,
  type WorkingStepVerdict,
} from "@/lib/client";
import { usePrefs } from "@/lib/prefs";
import { useError, useWords } from "./Forms";
import { RichTex } from "./Tex";
import { TutorDiagram } from "./TutorDiagram";

const TEACHING_MODE_LIST = [
  { id: "explain_simply", en: "Explain Simply", si: "සරලව" },
  { id: "guide_me", en: "Guide Me", si: "ඉඟි දෙන්න" },
  { id: "step_by_step", en: "Step-by-Step", si: "පියවරෙන් පියවර" },
  { id: "check_answer", en: "Check Answer", si: "පිළිතුර බලන්න" },
  { id: "check_working", en: "Check Working", si: "විසඳුම පරීක්ෂා" },
  { id: "another_method", en: "Another Method", si: "වෙනත් ක්‍රමයක්" },
  { id: "exam_mode", en: "Exam Mode", si: "විභාග ක්‍රමය" },
  { id: "practice_mode", en: "Practice", si: "පුහුණු ගැටලු" },
  { id: "revision_mode", en: "Revision", si: "පුනරීක්ෂණ" },
  { id: "visual_mode", en: "Visual / Graph", si: "ප්‍රස්තාර" },
] as const;

const MATH_KEYS = [
  { label: "∫", insert: "\\int " },
  { label: "∫₀¹", insert: "\\int_0^1 " },
  { label: "d/dx", insert: "\\frac{d}{dx}(" },
  { label: "a/b", insert: "\\frac{}{}" },
  { label: "x²", insert: "^2" },
  { label: "√", insert: "\\sqrt{}" },
  { label: "π", insert: "\\pi" },
  { label: "θ", insert: "\\theta" },
  { label: "∞", insert: "\\infty" },
  { label: "±", insert: "\\pm " },
  { label: "≤", insert: "\\le " },
  { label: "≥", insert: "\\ge " },
  { label: "sin", insert: "\\sin(" },
  { label: "cos", insert: "\\cos(" },
  { label: "ln", insert: "\\ln(" },
  { label: "→", insert: "\\to " },
];

const WELCOME_SUGGESTIONS = [
  {
    titleEn: "Integration by parts",
    titleSi: "කොටස් අනුකලනය",
    promptEn: "Explain integration by parts step by step and show why we choose u using LIATE.",
    promptSi: "කොටස් අනුකලනය පියවරෙන් පියවර සරලව පැහැදිලි කරන්න.",
    mode: "explain_simply",
    tag: "Pure Maths",
  },
  {
    titleEn: "Inclined plane forces",
    titleSi: "ආනත තලයක බල",
    promptEn: "Draw and explain the free-body diagram of a block on a rough inclined plane.",
    promptSi: "රළු ආනත තලයක ඇති කුට්ටියක බල රූපය ඇඳ පැහැදිලි කරන්න.",
    mode: "visual_mode",
    tag: "Applied Maths",
  },
  {
    titleEn: "Ask in Singlish",
    titleSi: "Singlish වලින් අසන්න",
    promptEn: "Sir mata differentiate x^3 + sin(2*x) kohomada karanne kiyala saralawa kiyanna.",
    promptSi: "Sir mata differentiate x^3 + sin(2*x) kohomada karanne kiyala saralawa kiyanna.",
    mode: "step_by_step",
    tag: "Singlish",
  },
  {
    titleEn: "Interactive quadratic & tangent",
    titleSi: "ප්‍රස්තාරය සහ ස්පර්ශකය",
    promptEn: "Draw the interactive graph of y = x^2 - 2x - 3 with its vertex, roots, and tangent line.",
    promptSi: "y = x^2 - 2x - 3 ප්‍රස්තාරය සහ ස්පර්ශකය අන්තර්ක්‍රියාකාරීව පෙන්වන්න.",
    mode: "visual_mode",
    tag: "Visual",
  },
  {
    titleEn: "Check my working steps",
    titleSi: "මගේ විසඳුම පරීක්ෂා කරන්න",
    promptEn: "x^2 - 5*x + 6 = 0\n(x - 2)*(x - 3) = 0\nx = 2",
    promptSi: "x^2 - 5*x + 6 = 0\n(x - 2)*(x - 3) = 0\nx = 2",
    mode: "check_working",
    tag: "Step Checker",
  },
  {
    titleEn: "Projectile trajectory",
    titleSi: "ප්‍රක්ෂිප්ත චලිතය",
    promptEn: "Explain projectile motion equations and show an interactive trajectory graph.",
    promptSi: "ප්‍රක්ෂිප්ත චලිත සමීකරණ සහ පථ ප්‍රස්තාරය පැහැදිලි කරන්න.",
    mode: "visual_mode",
    tag: "Mechanics",
  },
];

function groupThreadsByDate(threads: TutorThreadSummary[]) {
  const now = new Date();
  const todayStr = now.toDateString();
  const yesterday = new Date(now.getTime() - 86400000).toDateString();
  const pinned: TutorThreadSummary[] = [];
  const today: TutorThreadSummary[] = [];
  const yest: TutorThreadSummary[] = [];
  const earlier: TutorThreadSummary[] = [];

  for (const t of threads) {
    if (t.pinned) {
      pinned.push(t);
      continue;
    }
    const dStr = new Date(t.updated).toDateString();
    if (dStr === todayStr) today.push(t);
    else if (dStr === yesterday) yest.push(t);
    else earlier.push(t);
  }
  return { pinned, today, yest, earlier };
}

function VerificationBadge({ status, lang }: { status?: string | undefined; lang: "en" | "si" }) {
  if (status === "verified") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="h-3 w-3" />
        {lang === "si" ? "ගණිතමය සත්‍යාපිතයි" : "Verified Math"}
      </span>
    );
  }
  if (status === "partial") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
        <AlertTriangle className="h-3 w-3" />
        {lang === "si" ? "අර්ධ සත්‍යාපිතයි" : "Partially Verified"}
      </span>
    );
  }
  if (status === "unverified") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
        {lang === "si" ? "සත්‍යාපනය නොකළ" : "Unverified"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300">
      <Sparkles className="h-3 w-3" />
      {lang === "si" ? "සංකල්පීය පැහැදිලි කිරීම" : "Explanation"}
    </span>
  );
}

function WorkingStepsCard({ steps, lang }: { steps: WorkingStepVerdict[]; lang: "en" | "si" }) {
  if (!steps || !steps.length) return null;
  const styles: Record<string, string> = {
    correct: "border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200",
    clarify: "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200",
    error: "border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-200",
    unverified: "border-border bg-muted/40 text-muted-foreground",
  };
  const labels: Record<string, { en: string; si: string }> = {
    correct: { en: "Valid step", si: "නිවැරදි පියවර" },
    clarify: { en: "Starting / Clarify", si: "පැහැදිලි කරන්න" },
    error: { en: "First error detected", si: "දෝෂය හඳුනාගත්තා" },
    unverified: { en: "Needs manual review", si: "පරීක්ෂා කළ යුතුයි" },
  };
  return (
    <div className="my-2.5 space-y-1.5 rounded-xl border border-border/80 bg-background/70 p-2.5">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {lang === "si" ? "පියවරෙන් පියවර පරීක්ෂාව" : "Step-by-Step Verification"}
      </div>
      {steps.map((s) => (
        <div key={s.index} className={`rounded-lg border px-2.5 py-1.5 text-xs ${styles[s.status] ?? styles["unverified"]}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono font-semibold">
              #{s.index}: {s.raw}
            </span>
            <span className="shrink-0 rounded-full bg-background/70 px-1.5 py-0.5 text-[10px] font-semibold">
              {lang === "si" ? labels[s.status]?.si : labels[s.status]?.en}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] opacity-90">{lang === "si" ? s.note_si : s.note_en}</p>
        </div>
      ))}
    </div>
  );
}

export type IntegralAiWorkspaceProps = {
  compact?: boolean;
  initialThreadId?: number | null;
  initialContextKey?: string;
  initialPostId?: number | null;
  initialDailyQuestionId?: number | null;
  initialTitle?: string;
  initialPrompt?: string;
  onClose?: () => void;
};

export function IntegralAiWorkspace({
  compact = false,
  initialThreadId = null,
  initialContextKey = "integral-ai",
  initialPostId = null,
  initialDailyQuestionId = null,
  initialTitle = "",
  initialPrompt = "",
  onClose,
}: IntegralAiWorkspaceProps) {
  const w = useWords();
  const explain = useError();
  const { lang } = usePrefs();

  const [threadsData, setThreadsData] = useState<TutorThreadsData | null>(null);
  const [threadId, setThreadId] = useState<number | null>(initialThreadId);
  const [turns, setTurns] = useState<TutorTurn[]>([]);
  const [contextKey, setContextKey] = useState(initialContextKey);
  const [postId, setPostId] = useState<number | null>(initialPostId);
  const [dailyQuestionId, setDailyQuestionId] = useState<number | null>(initialDailyQuestionId);
  const [contextTitle, setContextTitle] = useState(initialTitle);

  const [teachingMode, setTeachingMode] = useState<string>("explain_simply");
  const [responseLang, setResponseLang] = useState<"auto" | "en" | "si" | "singlish" | "both">("auto");
  const [isTemporary, setIsTemporary] = useState(false);

  const [input, setInput] = useState(initialPrompt);
  const [busy, setBusy] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [streamingDiagram, setStreamingDiagram] = useState<TutorDiagramData | null>(null);
  const [streamingCitations, setStreamingCitations] = useState<TutorCitation[]>([]);
  const [streamingSteps, setStreamingSteps] = useState<WorkingStepVerdict[]>([]);
  const [streamingVerification, setStreamingVerification] = useState<string>("explanation_only");
  const [integrityBanner, setIntegrityBanner] = useState<string>("");
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [sidebarTab, setSidebarTab] = useState<"chats" | "saved" | "memory">("chats");
  const [sidebarSearch, setSidebarSearch] = useState("");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameText, setRenameText] = useState("");

  const [savedItems, setSavedItems] = useState<
    { id: number; thread_id: number; thread_title: string; teaching_mode: string; content: string; verification_status: string; created: string }[]
  >([]);
  const [memoryBundle, setMemoryBundle] = useState<TutorMemoryBundle | null>(null);
  const [newMemoryNote, setNewMemoryNote] = useState("");

  // Handwritten OCR attachment flow
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<AiAttachment | null>(null);
  const [ocrDraft, setOcrDraft] = useState("");
  const [ocrConfirmed, setOcrConfirmed] = useState(false);
  const [imgRotateDeg, setImgRotateDeg] = useState(0);
  const [imgHighContrast, setImgHighContrast] = useState(false);

  // Citations, copy, report error
  const [citationPreview, setCitationPreview] = useState<TutorSourceDetail | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [reportTurnId, setReportTurnId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportNotice, setReportNotice] = useState("");

  const abortRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const userScrolledUpRef = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadThreads = useCallback(async (q = "") => {
    try {
      const url = q ? `tutor-threads?q=${encodeURIComponent(q)}` : "tutor-threads";
      const data = await call<TutorThreadsData>(url);
      setThreadsData(data);
    } catch {
      // ignore initial auth race
    }
  }, []);

  const loadMemory = useCallback(async () => {
    try {
      const m = await call<TutorMemoryBundle>("tutor-memory");
      setMemoryBundle(m);
      if (m?.memory?.preferred_language) {
        setResponseLang(m.memory.preferred_language);
      }
      if (m?.memory?.default_mode) {
        setTeachingMode(m.memory.default_mode);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadSaved = useCallback(async () => {
    try {
      const res = await call<{ items: typeof savedItems }>("tutor-saved");
      setSavedItems(res.items || []);
    } catch {
      // ignore
    }
  }, []);

  const openThread = useCallback(
    async (id: number) => {
      setError("");
      setIntegrityBanner("");
      try {
        const detail = await call<TutorThreadDetail>(`tutor-thread?id=${id}`);
        setThreadId(detail.thread.id);
        setTurns(detail.turns);
        setContextKey(detail.thread.context_key || "integral-ai");
        setPostId(detail.thread.post_id);
        setDailyQuestionId(detail.thread.daily_question_id || null);
        setContextTitle(detail.thread.title);
        setIsTemporary(false);
        setMobileSidebarOpen(false);
      } catch (e) {
        setError(explain(e));
      }
    },
    [explain],
  );

  useEffect(() => {
    void loadThreads();
    void loadMemory();
  }, [loadThreads, loadMemory]);

  useEffect(() => {
    if (initialThreadId) {
      void openThread(initialThreadId);
    }
  }, [initialThreadId, openThread]);

  useEffect(() => {
    if (initialPrompt) setInput(initialPrompt);
    if (initialContextKey) setContextKey(initialContextKey);
    if (initialPostId !== undefined) setPostId(initialPostId);
    if (initialDailyQuestionId !== undefined) setDailyQuestionId(initialDailyQuestionId);
    if (initialTitle) setContextTitle(initialTitle);
  }, [initialPrompt, initialContextKey, initialPostId, initialDailyQuestionId, initialTitle]);

  // Respect manual scroll — only auto-scroll when user is already near the bottom!
  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    userScrolledUpRef.current = distanceFromBottom > 80;
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || userScrolledUpRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [turns, streamingText]);

  const startNewChat = (temp = false) => {
    setThreadId(null);
    setTurns([]);
    setStreamingText("");
    setStreamingDiagram(null);
    setStreamingCitations([]);
    setStreamingSteps([]);
    setIntegrityBanner("");
    setPendingAttachment(null);
    setOcrDraft("");
    setOcrConfirmed(false);
    setIsTemporary(temp);
    setPostId(null);
    setDailyQuestionId(null);
    setContextTitle("");
    setContextKey("integral-ai");
    setError("");
    setMobileSidebarOpen(false);
    inputRef.current?.focus();
  };

  const stopGenerating = async () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (activeRequestId) {
      void call("tutor-cancel", { request_id: activeRequestId }).catch(() => {});
    }
    setBusy(false);
  };

  const sendPrompt = async (customPrompt?: string, customMode?: string) => {
    const textToSend = (customPrompt ?? input).trim();
    if (!textToSend || busy) return;

    // Require student confirmation if an unconfirmed OCR image is attached
    if (pendingAttachment && !ocrConfirmed) {
      setError(
        w(
          "Please confirm or edit the recognized equation above before sending.",
          "යැවීමට පෙර ඉහත හඳුනාගත් සමීකරණය තහවුරු කරන්න හෝ සංස්කරණය කරන්න.",
        ),
      );
      return;
    }

    const modeToUse = customMode || teachingMode;
    setError("");
    setReportNotice("");
    setIntegrityBanner("");
    setBusy(true);
    setStreamingText("");
    setStreamingDiagram(null);
    setStreamingCitations([]);
    setStreamingSteps([]);
    setStreamingVerification("explanation_only");
    userScrolledUpRef.current = false;

    const reqId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setActiveRequestId(reqId);

    const optimisticStudentTurn: TutorTurn = {
      id: Date.now(),
      role: "student",
      action: modeToUse,
      teaching_mode: modeToUse,
      language: responseLang,
      content: textToSend,
      diagram: null,
      verification: null,
      citations: [],
      provider_mode: "student",
      hint_only_applied: false,
      attachment_id: pendingAttachment?.id || null,
      created: new Date().toISOString(),
    };
    setTurns((prev) => [...prev, optimisticStudentTurn]);
    if (customPrompt === undefined) setInput("");

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const doneData = await streamTutor(
        {
          thread_id: isTemporary ? null : threadId,
          post_id: postId,
          daily_question_id: dailyQuestionId,
          context_key: contextKey,
          prompt: textToSend,
          teaching_mode: modeToUse,
          action: modeToUse,
          language: responseLang,
          attachment_id: pendingAttachment?.id || null,
          is_temporary: isTemporary,
          client_request_id: reqId,
        },
        {
          onMeta: (m) => {
            if (m["thread_id"] && !isTemporary) setThreadId(Number(m["thread_id"]));
            if (m["request_id"]) setActiveRequestId(String(m["request_id"]));
            const guard = m["integrity_guard"] as { message_en?: string; message_si?: string } | null;
            if (guard) {
              setIntegrityBanner(lang === "si" ? guard.message_si || guard.message_en || "" : guard.message_en || "");
            }
          },
          onCitations: (c) => setStreamingCitations(c),
          onDiagram: (d) => setStreamingDiagram(d),
          onVerification: (v) => {
            if (v["verification_status"]) setStreamingVerification(String(v["verification_status"]));
            if (Array.isArray(v["working_steps"])) setStreamingSteps(v["working_steps"] as WorkingStepVerdict[]);
          },
          onToken: (tok) => setStreamingText((prev) => prev + tok),
          onError: (err) => {
            if (err.code !== "CANCELLED") {
              setError(err.message || explain(err.code));
            }
          },
        },
        ctrl.signal,
      );

      if (doneData?.turn) {
        if (doneData.thread_id && !isTemporary) setThreadId(doneData.thread_id);
        setTurns((prev) => [...prev, doneData.turn]);
        setStreamingText("");
        setStreamingDiagram(null);
        setStreamingCitations([]);
        setStreamingSteps([]);
        setPendingAttachment(null);
        setOcrDraft("");
        setOcrConfirmed(false);
        void loadThreads(sidebarSearch);
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") {
        setError(explain(e));
      }
    } finally {
      abortRef.current = null;
      setActiveRequestId(null);
      setBusy(false);
    }
  };

  const regenerateLast = () => {
    const lastStudent = [...turns].reverse().find((t) => t.role === "student");
    if (lastStudent) {
      void sendPrompt(lastStudent.content, lastStudent.teaching_mode || teachingMode);
    }
  };

  // Client-side optional rotate + high-contrast enhancement before upload
  const processAndUploadFile = async (file: File) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError(w("File must be under 8 MB.", "ගොනුව 8 MB ට අඩු විය යුතුය."));
      return;
    }
    setUploading(true);
    setError("");
    setOcrConfirmed(false);
    setImgRotateDeg(0);
    setImgHighContrast(false);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("read_failed"));
        reader.readAsDataURL(file);
      });
      const res = await call<{ ok: boolean; attachment: AiAttachment }>("tutor-attachment-upload", {
        filename: file.name,
        data_base64: dataUrl,
        thread_id: isTemporary ? null : threadId,
      });
      setPendingAttachment(res.attachment);
      setOcrDraft(res.attachment.ocr_text || res.attachment.ocr_latex || "");
    } catch (e) {
      setError(explain(e));
    } finally {
      setUploading(false);
    }
  };

  const confirmOcr = async () => {
    if (!pendingAttachment) return;
    const confirmedText = ocrDraft.trim();
    if (!confirmedText) {
      setError(w("Enter or edit the recognized question first.", "හඳුනාගත් ගැටලුව ඇතුළත් කර තහවුරු කරන්න."));
      return;
    }
    try {
      await call("tutor-ocr-confirm", { id: pendingAttachment.id, confirmed_text: confirmedText });
      setOcrConfirmed(true);
      if (!input.trim()) {
        setInput(confirmedText);
      }
      setError("");
    } catch (e) {
      setError(explain(e));
    }
  };

  const deletePendingAttachment = async () => {
    if (!pendingAttachment) return;
    try {
      await call("tutor-attachment-delete", { id: pendingAttachment.id });
    } catch {
      // ignore
    }
    setPendingAttachment(null);
    setOcrDraft("");
    setOcrConfirmed(false);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const f = item.getAsFile();
        if (f) {
          e.preventDefault();
          void processAndUploadFile(f);
          return;
        }
      }
    }
  };

  const handleFeedback = async (turnId: number, fb: "up" | "down") => {
    setTurns((prev) =>
      prev.map((t) => (t.id === turnId ? { ...t, feedback: t.feedback === fb ? "" : fb } : t)),
    );
    const current = turns.find((t) => t.id === turnId);
    const nextFb = current?.feedback === fb ? "" : fb;
    await call("tutor-turn-feedback", { turn_id: turnId, feedback: nextFb }).catch(() => {});
  };

  const handleSaveTurn = async (turnId: number) => {
    const current = turns.find((t) => t.id === turnId);
    const nextSaved = !current?.saved;
    setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, saved: nextSaved } : t)));
    await call("tutor-turn-feedback", { turn_id: turnId, saved: nextSaved }).catch(() => {});
    if (sidebarTab === "saved") void loadSaved();
  };

  const handleCopy = async (turnId: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(turnId);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleThreadOp = async (id: number, op: "pin" | "unpin" | "delete" | "rename", title?: string) => {
    try {
      await call("tutor-thread-manage", { id, op, title });
      if (op === "delete" && id === threadId) startNewChat(false);
      setRenamingId(null);
      void loadThreads(sidebarSearch);
    } catch (e) {
      setError(explain(e));
    }
  };

  const openCitation = async (sourceId: number) => {
    try {
      const detail = await call<TutorSourceDetail>(`tutor-source-open?id=${sourceId}`);
      setCitationPreview(detail);
    } catch (e) {
      setError(explain(e));
    }
  };

  const submitErrorReport = async () => {
    if (!reportTurnId || !reportReason.trim()) return;
    try {
      await call("tutor-report-error", { turn_id: reportTurnId, reason: reportReason.trim() });
      setReportTurnId(null);
      setReportReason("");
      setReportNotice(
        w(
          "Thank you! Reported to your Integral Academy teacher for review.",
          "ස්තුතියි! ගුරුවරයාගේ සමාලෝචනය සඳහා වාර්තා කරන ලදී.",
        ),
      );
    } catch (e) {
      setError(explain(e));
    }
  };

  const insertMathToken = (tok: string) => {
    const el = inputRef.current;
    if (!el) {
      setInput((prev) => prev + tok);
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const next = input.slice(0, start) + tok + input.slice(end);
    setInput(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + tok.length, start + tok.length);
    }, 10);
  };

  const grouped = useMemo(() => groupThreadsByDate(threadsData?.threads || []), [threadsData]);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-card/95 text-card-foreground">
      <div className="flex items-center justify-between gap-2 border-b border-border/70 px-3 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-blue-900 font-serif text-sm font-bold text-white shadow-sm">
            ∫A
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-foreground">Integral AI</div>
            <div className="text-[10px] text-muted-foreground">
              {threadsData?.provider === "ollama"
                ? `${threadsData.text_model || "qwen3:4b"} · Local`
                : threadsData?.provider || "Local AI"}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => startNewChat(false)}
          className="inline-flex items-center gap-1 rounded-xl bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-90"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" />
          {w("New", "නව")}
        </button>
      </div>

      {/* Sidebar view tabs */}
      <div className="grid grid-cols-3 gap-1 border-b border-border/70 p-2 text-[11px]">
        <button
          type="button"
          onClick={() => setSidebarTab("chats")}
          className={`rounded-lg py-1.5 font-semibold ${sidebarTab === "chats" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted/60"}`}
        >
          {w("Chats", "සංවාද")}
        </button>
        <button
          type="button"
          onClick={() => {
            setSidebarTab("saved");
            void loadSaved();
          }}
          className={`rounded-lg py-1.5 font-semibold ${sidebarTab === "saved" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted/60"}`}
        >
          {w("Saved", "සුරැකි")}
        </button>
        <button
          type="button"
          onClick={() => {
            setSidebarTab("memory");
            void loadMemory();
          }}
          className={`rounded-lg py-1.5 font-semibold ${sidebarTab === "memory" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted/60"}`}
        >
          {w("Memory", "මතකය")}
        </button>
      </div>

      {sidebarTab === "chats" && (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="search"
                value={sidebarSearch}
                onChange={(e) => {
                  setSidebarSearch(e.target.value);
                  void loadThreads(e.target.value);
                }}
                placeholder={w("Search chats...", "සංවාද සොයන්න...")}
                className="w-full rounded-xl border border-border bg-background/80 py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-primary"
              />
            </div>
            <button
              type="button"
              onClick={() => startNewChat(true)}
              className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium ${
                isTemporary
                  ? "border-amber-500/60 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                  : "border-border/80 bg-background/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              <EyeOff className="h-3.5 w-3.5" />
              {w("Temporary Chat (Not Saved)", "තාවකාලික සංවාදය")}
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-2 pb-3">
            {[
              { label: w("Pinned", "ඇමුණු"), list: grouped.pinned },
              { label: w("Today", "අද"), list: grouped.today },
              { label: w("Yesterday", "ඊයේ"), list: grouped.yest },
              { label: w("Earlier", "පෙර"), list: grouped.earlier },
            ].map(
              (group) =>
                group.list.length > 0 && (
                  <div key={group.label}>
                    <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </div>
                    <div className="space-y-0.5">
                      {group.list.map((t) => (
                        <div
                          key={t.id}
                          className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition ${
                            threadId === t.id
                              ? "bg-primary/15 font-semibold text-primary"
                              : "text-foreground hover:bg-muted/70"
                          }`}
                        >
                          {renamingId === t.id ? (
                            <form
                              className="flex flex-1 items-center gap-1"
                              onSubmit={(e) => {
                                e.preventDefault();
                                void handleThreadOp(t.id, "rename", renameText);
                              }}
                            >
                              <input
                                value={renameText}
                                onChange={(e) => setRenameText(e.target.value)}
                                className="w-full rounded border border-primary bg-background px-1.5 py-0.5 text-xs"
                                autoFocus
                              />
                              <button type="submit" className="text-emerald-600">
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void openThread(t.id)}
                              className="flex-1 truncate text-left"
                              title={t.title}
                            >
                              {t.title}
                            </button>
                          )}
                          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => void handleThreadOp(t.id, t.pinned ? "unpin" : "pin")}
                              className="rounded p-1 hover:bg-background/80"
                              title={t.pinned ? "Unpin" : "Pin"}
                            >
                              <Pin className={`h-3 w-3 ${t.pinned ? "text-amber-500" : ""}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(t.id);
                                setRenameText(t.title);
                              }}
                              className="rounded p-1 hover:bg-background/80"
                              title="Rename"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleThreadOp(t.id, "delete")}
                              className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
                              title="Delete"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ),
            )}
            {(!threadsData?.threads || threadsData.threads.length === 0) && (
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                {w("No conversations yet. Ask your first Combined Maths question!", "තවම සංවාද නොමැත. ඔබේ පළමු සංයුක්ත ගණිත ගැටලුව අසන්න!")}
              </p>
            )}
          </div>
        </div>
      )}

      {sidebarTab === "saved" && (
        <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
          {savedItems.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              {w("Bookmark any helpful explanation to review it here before exams.", "විභාගයට පෙර බැලීමට ප්‍රයෝජනවත් පැහැදිලි කිරීම් සුරකින්න.")}
            </p>
          ) : (
            savedItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void openThread(item.thread_id)}
                className="w-full rounded-xl border border-border/80 bg-background/80 p-2.5 text-left hover:border-primary/60"
              >
                <div className="truncate text-xs font-semibold text-foreground">{item.thread_title}</div>
                <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{item.content}</p>
              </button>
            ))
          )}
        </div>
      )}

      {sidebarTab === "memory" && memoryBundle && (
        <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
          <div className="rounded-xl border border-border/80 bg-background/80 p-2.5">
            <label className="flex cursor-pointer items-center justify-between gap-2 font-semibold">
              <span>{w("Personalized tutoring", "පුද්ගලීකරණය කළ ඉගැන්වීම")}</span>
              <input
                type="checkbox"
                checked={memoryBundle.memory.personalization_enabled}
                onChange={async (e) => {
                  const res = await call<{ ok: boolean; memory: TutorMemoryBundle["memory"] }>("tutor-memory-save", {
                    personalization_enabled: e.target.checked,
                  });
                  setMemoryBundle((prev) => (prev ? { ...prev, memory: res.memory } : prev));
                }}
                className="h-4 w-4 accent-primary"
              />
            </label>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {w(
                "Uses your daily challenge & paper topic analytics privately to tailor hints. Disable anytime.",
                "ඔබේ දෛනික ගැටලු සහ පත්‍ර විශ්ලේෂණ අනුව ඉඟි සකසයි. ඕනෑම විටක අක්‍රිය කළ හැක.",
              )}
            </p>
          </div>

          {memoryBundle.memory.weak_topics.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5">
              <div className="font-semibold text-amber-800 dark:text-amber-300">
                {w("Focus chapters detected", "අවධානය යොමු කළ යුතු පරිච්ඡේද")}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {memoryBundle.memory.weak_topics.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => void sendPrompt(`Give me a quick revision summary and 1 practice problem on ${t}`, "revision_mode")}
                    className="rounded-full bg-background/80 px-2 py-0.5 text-[11px] font-medium text-foreground hover:bg-primary hover:text-primary-foreground"
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="font-semibold">{w("Your study notes for Integral AI", "Integral AI සඳහා ඔබේ සටහන්")}</div>
            <div className="flex gap-1">
              <input
                value={newMemoryNote}
                onChange={(e) => setNewMemoryNote(e.target.value)}
                placeholder={w("e.g. Prefer Sinhala for mechanics", "උදා: යාන්ත්‍ර විද්‍යාව සිංහලෙන්")}
                className="flex-1 rounded-lg border border-border bg-background px-2 py-1 text-[11px]"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newMemoryNote.trim()) return;
                  const nextNotes = [
                    ...memoryBundle.memory.remembered_notes,
                    { id: String(Date.now()), text: newMemoryNote.trim() },
                  ];
                  const res = await call<{ ok: boolean; memory: TutorMemoryBundle["memory"] }>("tutor-memory-save", {
                    remembered_notes: nextNotes,
                  });
                  setMemoryBundle((prev) => (prev ? { ...prev, memory: res.memory } : prev));
                  setNewMemoryNote("");
                }}
                className="rounded-lg bg-primary px-2 py-1 text-[11px] font-semibold text-primary-foreground"
              >
                +
              </button>
            </div>
            {memoryBundle.memory.remembered_notes.map((n) => (
              <div key={n.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 px-2 py-1 text-[11px]">
                <span className="truncate">{n.text}</span>
                <button
                  type="button"
                  onClick={async () => {
                    const nextNotes = memoryBundle.memory.remembered_notes.filter((x) => x.id !== n.id);
                    const res = await call<{ ok: boolean; memory: TutorMemoryBundle["memory"] }>("tutor-memory-save", {
                      remembered_notes: nextNotes,
                    });
                    setMemoryBundle((prev) => (prev ? { ...prev, memory: res.memory } : prev));
                  }}
                  className="text-rose-500"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1.5 border-t border-border/70 pt-2.5">
            <button
              type="button"
              onClick={async () => {
                await call("tutor-memory-save", { op: "clear_memory" });
                void loadMemory();
              }}
              className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-medium hover:bg-muted"
            >
              {w("Reset AI memory notes", "මතක සටහන් මකන්න")}
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!confirm(w("Delete all saved Integral AI chats and uploaded question photos?", "සියලු Integral AI සංවාද සහ ඡායාරූප මකන්නද?"))) return;
                await call("tutor-memory-save", { op: "clear_history" });
                startNewChat(false);
                void loadThreads();
              }}
              className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400"
            >
              {w("Clear all chat history", "සියලු සංවාද ඉතිහාසය මකන්න")}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div
      className={`flex overflow-hidden bg-background/95 text-foreground ${
        compact ? "h-[min(640px,82vh)] w-[min(460px,95vw)] flex-col rounded-3xl border border-border shadow-2xl" : "h-[calc(100vh-4.5rem)] w-full rounded-none md:rounded-3xl md:border md:border-border/80 md:shadow-xl"
      }`}
    >
      {/* Desktop Left Sidebar (Full Workspace) */}
      {!compact && <aside className="hidden w-72 shrink-0 border-r border-border/80 lg:block">{sidebarContent}</aside>}

      {/* Mobile / Compact Slide-over Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex bg-slate-950/60 backdrop-blur-xs lg:hidden">
          <div className="relative h-full w-72 max-w-[85vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="absolute right-2 top-2 z-10 rounded-lg bg-background/80 p-1 text-muted-foreground"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
          <div className="flex-1" onClick={() => setMobileSidebarOpen(false)} />
        </div>
      )}

      {/* Main Conversation Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-card/85 px-3.5 py-2.5 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className={`rounded-xl border border-border bg-background/80 p-1.5 text-muted-foreground hover:text-foreground ${compact ? "" : "lg:hidden"}`}
              aria-label="Open chat history"
            >
              <Settings2 className="h-4 w-4" />
            </button>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-600 to-blue-900 font-serif text-xs font-bold text-white">
              ∫A
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-bold text-foreground">Integral AI</span>
                {isTemporary && (
                  <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    {w("Temp", "තාවකාලික")}
                  </span>
                )}
                {threadsData?.hint_only_active && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    <Lock className="h-2.5 w-2.5" />
                    {w("Hint-only", "ඉඟි පමණි")}
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] text-muted-foreground">
                {contextTitle ||
                  w("Understand the mathematics behind every answer.", "සෑම පිළිතුරක් පිටුපසම ඇති ගණිතය තේරුම් ගන්න.")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Response Language Selector */}
            <select
              aria-label="Response language"
              value={responseLang}
              onChange={(e) => setResponseLang(e.target.value as typeof responseLang)}
              className="rounded-xl border border-border bg-background/90 px-2 py-1 text-[11px] font-semibold text-foreground outline-none focus:border-primary"
            >
              <option value="auto">{w("Auto Lang", "ස්වයංක්‍රීය")}</option>
              <option value="en">English</option>
              <option value="si">සිංහල</option>
              <option value="singlish">Singlish</option>
              <option value="both">{w("Bilingual", "දෙබසින්")}</option>
            </select>

            {turns.length > 0 && !compact && (
              <button
                type="button"
                onClick={() => window.print()}
                className="hidden rounded-xl border border-border bg-background/80 p-1.5 text-muted-foreground hover:text-foreground sm:inline-flex"
                title={w("Export / Print Study Sheet", "පාඩම් සටහන මුද්‍රණය කරන්න")}
              >
                <Printer className="h-3.5 w-3.5" />
              </button>
            )}

            {compact && (
              <a
                href={threadId ? `/integral-ai?thread=${threadId}` : "/integral-ai"}
                className="inline-flex items-center gap-1 rounded-xl border border-primary/40 bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                title={w("Expand to Full Workspace", "පූර්ණ තිරයට විවෘත කරන්න")}
              >
                <Maximize2 className="h-3 w-3" />
                {w("Expand", "විශාල කරන්න")}
              </a>
            )}

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-border bg-background/80 p-1.5 text-muted-foreground hover:text-foreground"
                aria-label="Close Integral AI"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>

        {/* Integrity / Maintenance Banner */}
        {integrityBanner && (
          <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>{integrityBanner}</span>
          </div>
        )}

        {/* Messages Area */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto px-3 py-4 sm:px-6"
        >
          <div className="mx-auto max-w-3xl space-y-4">
            {turns.length === 0 && !busy && (
              <div className="py-4 sm:py-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-600 to-blue-900 font-serif text-xl font-bold text-white shadow-lg">
                  ∫A
                </div>
                <h1 className="mt-4 text-center font-serif text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {w("What would you like to understand today?", "අද ඔබට තේරුම් ගන්න අවශ්‍ය මොනවාද?")}
                </h1>
                <p className="mt-1.5 text-center text-xs text-muted-foreground sm:text-sm">
                  {w(
                    "Ask in English, සිංහල, or Singlish — backed by SymPy math verification & authorized Integral Academy notes.",
                    "ඉංග්‍රීසි, සිංහල හෝ Singlish වලින් අසන්න — SymPy ගණිත සත්‍යාපනය සහ Integral Academy සටහන් සමඟ.",
                  )}
                </p>

                <div className={`mt-6 grid gap-2.5 ${compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"}`}>
                  {WELCOME_SUGGESTIONS.slice(0, compact ? 4 : 6).map((s) => (
                    <button
                      key={s.titleEn}
                      type="button"
                      onClick={() => {
                        setTeachingMode(s.mode);
                        void sendPrompt(lang === "si" ? s.promptSi : s.promptEn, s.mode);
                      }}
                      className="group rounded-2xl border border-border/80 bg-card/80 p-3.5 text-left transition hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-md"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                          {s.tag}
                        </span>
                        <Sparkles className="h-3.5 w-3.5 text-amber-500 opacity-60 group-hover:opacity-100" />
                      </div>
                      <div className="mt-2 text-xs font-bold text-foreground">
                        {lang === "si" ? s.titleSi : s.titleEn}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                        {lang === "si" ? s.promptSi : s.promptEn}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {turns.map((turn, idx) => (
              <div
                key={`${turn.id}-${idx}`}
                className={`flex ${turn.role === "student" ? "justify-end" : "justify-start"}`}
              >
                {turn.role === "student" ? (
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-gradient-to-br from-sky-600 to-blue-800 px-4 py-2.5 text-sm text-white shadow-sm">
                    {turn.attachment_id && (
                      <div className="mb-2 overflow-hidden rounded-xl border border-white/20 bg-white/10">
                        <img
                          src={`/api/tutor-attachment/${turn.attachment_id}`}
                          alt="Uploaded question"
                          className="max-h-40 w-auto object-contain"
                        />
                      </div>
                    )}
                    <div className="whitespace-pre-wrap leading-relaxed">{turn.content}</div>
                  </div>
                ) : (
                  <article className="w-full rounded-2xl border border-border/80 bg-card/90 p-4 shadow-xs">
                    {/* Turn Header */}
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary/15 font-serif text-[11px] font-bold text-primary">
                          ∫
                        </span>
                        <span className="text-xs font-bold text-foreground">Integral AI</span>
                        <VerificationBadge status={turn.verification_status || turn.verification?.status} lang={lang} />
                        {turn.hint_only_applied && (
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            {w("Hint-Only", "ඉඟිය පමණි")}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {turn.model_used || turn.provider_mode}
                        {turn.tokens_per_sec ? ` · ${turn.tokens_per_sec} tok/s` : ""}
                      </span>
                    </div>

                    {/* Check My Working Steps */}
                    {turn.working_steps && turn.working_steps.length > 0 && (
                      <WorkingStepsCard steps={turn.working_steps} lang={lang} />
                    )}

                    {/* Main Mathematical Explanation */}
                    <div className="prose prose-sm max-w-none text-sm leading-relaxed text-foreground dark:prose-invert">
                      <RichTex text={turn.content} />
                    </div>

                    {/* Interactive Mathematical Graph / Diagram */}
                    {turn.diagram && <TutorDiagram diagram={turn.diagram} />}

                    {/* Authorized Clickable Citations */}
                    {turn.citations && turn.citations.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-2.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                          <BookOpen className="h-3 w-3" />
                          {w("Sources:", "මූලාශ්‍ර:")}
                        </span>
                        {turn.citations.map((c, ci) => (
                          <button
                            key={`${c.source_id}-${ci}`}
                            type="button"
                            onClick={() => void openCitation(c.source_id)}
                            className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary hover:text-primary-foreground"
                          >
                            <FileText className="h-3 w-3" />
                            {c.title}
                            {c.page_or_section ? ` (${c.page_or_section})` : ""}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Message Action Bar */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2 text-[11px] text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleCopy(turn.id, turn.content)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-muted hover:text-foreground"
                        >
                          {copiedId === turn.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                          {copiedId === turn.id ? w("Copied", "පිටපත් විය") : w("Copy", "පිටපත්")}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveTurn(turn.id)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-muted ${turn.saved ? "font-semibold text-amber-600 dark:text-amber-400" : "hover:text-foreground"}`}
                        >
                          <Bookmark className={`h-3 w-3 ${turn.saved ? "fill-current" : ""}`} />
                          {turn.saved ? w("Saved", "සුරැකි") : w("Save", "සුරකින්න")}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleFeedback(turn.id, "up")}
                          className={`rounded-lg p-1 hover:bg-muted ${turn.feedback === "up" ? "text-emerald-600" : ""}`}
                          aria-label="Helpful"
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleFeedback(turn.id, "down")}
                          className={`rounded-lg p-1 hover:bg-muted ${turn.feedback === "down" ? "text-rose-600" : ""}`}
                          aria-label="Needs improvement"
                        >
                          <ThumbsDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-1">
                        {idx === turns.length - 1 && (
                          <button
                            type="button"
                            onClick={regenerateLast}
                            disabled={busy}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-muted hover:text-foreground"
                          >
                            <RefreshCw className="h-3 w-3" />
                            {w("Regenerate", "නැවත සකසන්න")}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setReportTurnId(turn.id);
                            setReportReason("");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-rose-500/10 hover:text-rose-600"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          {w("Report error", "දෝෂයක් වාර්තා")}
                        </button>
                      </div>
                    </div>
                  </article>
                )}
              </div>
            ))}

            {/* Live Streaming Bubble */}
            {busy && (
              <article className="w-full rounded-2xl border border-primary/40 bg-card/95 p-4 shadow-sm">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-primary" />
                    <span className="text-xs font-bold text-primary">
                      {w("Integral AI is thinking & verifying...", "Integral AI සිතමින් හා සත්‍යාපනය කරමින්...")}
                    </span>
                    <VerificationBadge status={streamingVerification} lang={lang} />
                  </div>
                  <button
                    type="button"
                    onClick={() => void stopGenerating()}
                    className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-500 hover:text-white"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    {w("Stop", "නවතන්න")}
                  </button>
                </div>
                {streamingSteps.length > 0 && <WorkingStepsCard steps={streamingSteps} lang={lang} />}
                {streamingText ? (
                  <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{streamingText}</div>
                ) : (
                  <div className="space-y-2 py-2">
                    <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
                  </div>
                )}
                {streamingDiagram && <TutorDiagram diagram={streamingDiagram} />}
                {streamingCitations.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1 text-[11px] text-primary">
                    {streamingCitations.map((c, i) => (
                      <span key={i} className="rounded-full bg-primary/10 px-2 py-0.5">
                        {c.title}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            )}
          </div>
        </div>

        {/* Notices / Errors */}
        {(error || reportNotice) && (
          <div className="px-4 pb-1">
            {error && (
              <div className="mx-auto max-w-3xl rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}
            {reportNotice && (
              <div className="mx-auto max-w-3xl rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                {reportNotice}
              </div>
            )}
          </div>
        )}

        {/* Mandatory Handwritten OCR Confirmation Card */}
        {pendingAttachment && (
          <div className="mx-3 mb-2 rounded-2xl border border-primary/40 bg-card p-3 shadow-md sm:mx-6">
            <div className="mx-auto max-w-3xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                  <ImageIcon className="h-4 w-4 text-primary" />
                  {w("I understood your question as:", "ඔබේ ගැටලුව මම හඳුනාගත්තේ මෙලෙසයි:")}
                  {ocrConfirmed && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      {w("Confirmed", "තහවුරු විය")}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {pendingAttachment.mime.startsWith("image/") && (
                    <>
                      <button
                        type="button"
                        onClick={() => setImgRotateDeg((d) => (d + 90) % 360)}
                        className="rounded-lg border border-border px-2 py-1 text-[11px] hover:bg-muted"
                        title="Rotate 90°"
                      >
                        <RotateCw className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setImgHighContrast((c) => !c)}
                        className={`rounded-lg border px-2 py-1 text-[11px] ${imgHighContrast ? "border-primary bg-primary/15 text-primary" : "border-border"}`}
                        title="High contrast"
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-border px-2 py-1 text-[11px] hover:bg-muted"
                  >
                    {w("Upload another", "වෙනත් ඡායාරූපයක්")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deletePendingAttachment()}
                    className="rounded-lg border border-rose-500/30 p-1 text-rose-500 hover:bg-rose-500/10"
                    aria-label="Delete uploaded photo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-[130px_1fr]">
                {pendingAttachment.mime.startsWith("image/") ? (
                  <div className="flex items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/40 p-1">
                    <img
                      src={pendingAttachment.preview_url}
                      alt={pendingAttachment.filename}
                      style={{
                        transform: `rotate(${imgRotateDeg}deg)`,
                        filter: imgHighContrast ? "contrast(1.45) grayscale(1)" : undefined,
                      }}
                      className="max-h-28 w-auto object-contain transition"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-muted/40 p-3 text-center text-xs">
                    <FileText className="h-6 w-6 text-primary" />
                    <span className="mt-1 truncate max-w-full text-[10px]">{pendingAttachment.filename}</span>
                  </div>
                )}
                <div className="space-y-1.5">
                  <textarea
                    value={ocrDraft}
                    onChange={(e) => {
                      setOcrDraft(e.target.value);
                      setOcrConfirmed(false);
                    }}
                    rows={3}
                    placeholder={w("Edit or verify the recognized equation...", "හඳුනාගත් සමීකරණය පරීක්ෂා කර සංස්කරණය කරන්න...")}
                    className="w-full rounded-xl border border-border bg-background px-2.5 py-1.5 font-mono text-xs outline-none focus:border-primary"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-muted-foreground">{pendingAttachment.ocr_notes}</span>
                    {!ocrConfirmed && (
                      <button
                        type="button"
                        onClick={() => void confirmOcr()}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {w("Correct, continue", "නිවැරදියි, ඉදිරියට")}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Composer Footer */}
        <div className="border-t border-border/70 bg-card/90 px-3 py-2.5 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-2">
            {/* 10 Teaching Modes Horizontal Pill Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {TEACHING_MODE_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTeachingMode(m.id)}
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    teachingMode === m.id
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border/80 bg-background/80 text-muted-foreground hover:border-primary/50 hover:text-foreground"
                  }`}
                >
                  {lang === "si" ? m.si : m.en}
                </button>
              ))}
            </div>

            {/* Interactive Math Keyboard */}
            {showKeyboard && (
              <div className="flex flex-wrap gap-1 rounded-xl border border-border/80 bg-background/90 p-2">
                {MATH_KEYS.map((k) => (
                  <button
                    key={k.label}
                    type="button"
                    onClick={() => insertMathToken(k.insert)}
                    className="rounded-lg border border-border bg-card px-2 py-1 font-mono text-xs font-semibold hover:border-primary hover:text-primary"
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            )}

            {/* Input Box */}
            <div
              className="flex items-end gap-2 rounded-2xl border border-border bg-background/95 p-2 shadow-xs focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f) void processAndUploadFile(f);
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void processAndUploadFile(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="rounded-xl p-2 text-muted-foreground hover:bg-muted hover:text-primary"
                title={w("Upload photo or PDF of question", "ගැටලුවේ ඡායාරූපයක් හෝ PDF උඩුගත කරන්න")}
              >
                <Camera className={`h-4 w-4 ${uploading ? "animate-pulse text-primary" : ""}`} />
              </button>
              <button
                type="button"
                onClick={() => setShowKeyboard((s) => !s)}
                className={`rounded-xl p-2 hover:bg-muted ${showKeyboard ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-primary"}`}
                title={w("Math symbol keyboard", "ගණිත සංකේත යතුරුපුවරුව")}
              >
                <Keyboard className="h-4 w-4" />
              </button>
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onPaste={handlePaste}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendPrompt();
                  }
                }}
                placeholder={
                  teachingMode === "check_working"
                    ? w(
                        "Paste your solution steps (one per line) to check...",
                        "පරීක්ෂා කිරීමට ඔබේ විසඳුම් පියවර පේළියෙන් පේළිය ලියන්න...",
                      )
                    : w(
                        "Ask Integral AI in English, සිංහල, or Singlish (paste image or press Enter)...",
                        "English, සිංහල හෝ Singlish වලින් Integral AI ගෙන් අසන්න...",
                      )
                }
                className="max-h-32 min-h-[38px] flex-1 resize-none bg-transparent py-1.5 text-sm outline-none"
              />
              {busy ? (
                <button
                  type="button"
                  onClick={() => void stopGenerating()}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm hover:bg-rose-700"
                  aria-label="Stop generating"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void sendPrompt()}
                  disabled={!input.trim()}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm hover:opacity-90 disabled:opacity-40"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Authorized Citation Preview Modal */}
      {citationPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[80vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-foreground">{citationPreview.title}</h3>
                <p className="text-xs text-muted-foreground">
                  {citationPreview.topic} · {citationPreview.page_or_section || citationPreview.syllabus_version}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCitationPreview(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 rounded-xl border border-border/70 bg-background/80 p-3 text-sm leading-relaxed">
              <RichTex text={citationPreview.content} />
            </div>
          </div>
        </div>
      )}

      {/* Report Mathematical Error Modal */}
      {reportTurnId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-foreground">
              {w("Report Mathematical Error", "ගණිතමය දෝෂයක් වාර්තා කරන්න")}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {w(
                "Describe the wrong step, sign, or syllabus detail so your teacher can review and improve Integral AI.",
                "වැරදි පියවර හෝ සංකේතය සඳහන් කරන්න. ගුරුවරයා එය සමාලෝචනය කරනු ඇත.",
              )}
            </p>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="mt-3 w-full rounded-xl border border-border bg-background p-2.5 text-xs outline-none focus:border-primary"
              placeholder={w("e.g. Missed the negative root in step 2...", "උදා: 2 වන පියවරේ ඍණ මූලය මඟ හැරී ඇත...")}
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTurnId(null)}
                className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold"
              >
                {w("Cancel", "අවලංගු කරන්න")}
              </button>
              <button
                type="button"
                onClick={() => void submitErrorReport()}
                className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                {w("Submit Report", "වාර්තා කරන්න")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
