import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  BookOpen,
  Bookmark,
  Calculator,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Keyboard,
  Lightbulb,
  LineChart,
  Lock,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  PanelLeft,
  PanelLeftClose,
  Pencil,
  Pin,
  Play,
  Plus,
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
import { consumeAiHandoff, loadAiDraft, saveAiDraft, saveAiHandoff } from "@/lib/aiHandoff";
import { usePrefs } from "@/lib/prefs";
import { useError, useWords } from "./Forms";
import { extractResponseLatex, formatResponsePlainText, RichTex } from "./Tex";
import { TutorDiagram } from "./TutorDiagram";

const TEACHING_MODE_LIST = [
  { id: "explain_simply", en: "Explain Simply", si: "සරලව පැහැදිලි කරන්න" },
  { id: "guide_me", en: "Guide Me", si: "ඉඟි ලබා දෙන්න" },
  { id: "step_by_step", en: "Step by Step", si: "පියවරෙන් පියවර" },
  { id: "check_answer", en: "Check Answer", si: "පිළිතුර පරීක්ෂා" },
  { id: "check_working", en: "Check Working", si: "විසඳුම පරීක්ෂා" },
  { id: "another_method", en: "Another Method", si: "වෙනත් ක්‍රමයක්" },
  { id: "exam_mode", en: "Exam Mode", si: "විභාග ක්‍රමය" },
  { id: "practice_mode", en: "Practice", si: "පුහුණු ගැටලු" },
  { id: "revision_mode", en: "Revision", si: "පුනරීක්ෂණ සටහන" },
  { id: "visual_mode", en: "Draw Graph", si: "ප්‍රස්තාරය" },
] as const;

const LANGUAGE_OPTIONS = [
  { id: "auto", en: "Auto detect", si: "ස්වයංක්‍රීය" },
  { id: "en", en: "English", si: "English" },
  { id: "si", en: "සිංහල", si: "සිංහල" },
  { id: "singlish", en: "Singlish", si: "Singlish" },
  { id: "both", en: "Bilingual", si: "දෙබසින්" },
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

const SUGGESTION_CARDS = [
  {
    id: "concept",
    icon: Lightbulb,
    titleEn: "Explain a concept",
    titleSi: "සංකල්පයක් පැහැදිලි කරන්න",
    subEn: "Integration by parts with LIATE",
    subSi: "කොටස් අනුකලනය සරලව",
    promptEn: "Explain integration by parts clearly and show why we choose u using LIATE.",
    promptSi: "කොටස් අනුකලනය පියවරෙන් පියවර සරලව පැහැදිලි කරන්න.",
    mode: "explain_simply",
  },
  {
    id: "solve",
    icon: Calculator,
    titleEn: "Solve a problem",
    titleSi: "ගැටලුවක් විසඳන්න",
    subEn: "Differentiate x³ + sin(2x)",
    subSi: "x³ + sin(2x) අවකලනය කරන්න",
    promptEn: "Differentiate x^3 + sin(2*x) step by step.",
    promptSi: "y = x^3 + sin(2*x) අවකලනය පියවරෙන් පියවර පෙන්වන්න.",
    mode: "step_by_step",
  },
  {
    id: "working",
    icon: CheckCircle2,
    titleEn: "Check my working",
    titleSi: "මගේ විසඳුම පරීක්ෂා කරන්න",
    subEn: "Find the first slip in your steps",
    subSi: "ඔබේ පියවරවල දෝෂ හඳුනාගන්න",
    promptEn: "x^2 - 5*x + 6 = 0\n(x - 2)*(x - 3) = 0\nx = 2",
    promptSi: "x^2 - 5*x + 6 = 0\n(x - 2)*(x - 3) = 0\nx = 2",
    mode: "check_working",
  },
  {
    id: "graph",
    icon: LineChart,
    titleEn: "Draw a graph",
    titleSi: "ප්‍රස්තාරයක් අඳින්න",
    subEn: "Interactive quadratic and tangent",
    subSi: "වක්‍රය සහ ස්පර්ශකය පෙන්වන්න",
    promptEn: "Draw the interactive graph of y = x^2 - 2x - 3 with its vertex and tangent line.",
    promptSi: "y = x^2 - 2x - 3 ප්‍රස්තාරය සහ ස්පර්ශකය පෙන්වන්න.",
    mode: "visual_mode",
  },
];

// Clean student-facing prose presentation without touching math minus signs, equations, or valid hyphens
function cleanStudentResponseText(raw: string): string {
  if (!raw) return "";
  return raw
    // Remove fabricated external Markdown image placeholders (real interactive graphs render natively below)
    .replace(/!\[[^\]]*\]\(https?:\/\/[^)]+\)/gi, "")
    // Remove decorative markdown horizontal rules standing alone on a line
    .replace(/^\s*(?:---+|___+|\*\*\*+)\s*$/gm, "")
    // Convert raw Markdown headings (### Heading) into clean bold section headings
    .replace(/^\s*#{1,4}\s+(.+?)\s*$/gm, "\n**$1**\n")
    // Convert inline '### Heading' glued mid-line into clean paragraph bold headings
    .replace(/\s+#{2,4}\s+([^\n:]{2,60}:?)/g, "\n\n**$1**\n")
    // Remove empty bullet lines
    .replace(/^\s*[-*•]\s*$/gm, "")
    // Collapse 3+ blank lines to at most 2
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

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

function VerificationBadge({
  status,
  responseStatus,
  labelEn,
  labelSi,
  details,
  lang,
}: {
  status?: string | undefined;
  responseStatus?: string | undefined;
  labelEn?: string | undefined;
  labelSi?: string | undefined;
  details?: {
    checked_operations?: string[];
    assumptions?: string[];
    roots_checked?: boolean;
    graph_matched?: boolean;
    verified_claims_count?: number;
    failed_claims_count?: number;
    unverified_note_en?: string;
    unverified_note_si?: string;
  } | null | undefined;
  lang: "en" | "si";
}) {
  const [open, setOpen] = useState(false);
  // Never display a verified badge on incomplete, interrupted, cancelled, or failed responses
  if (responseStatus && responseStatus !== "complete") return null;
  if (status !== "verified" && status !== "partial") return null;

  const isFull = status === "verified";
  const hasDetails = Boolean(
    details &&
      ((details.checked_operations && details.checked_operations.length > 0) ||
        (details.assumptions && details.assumptions.length > 0) ||
        details.roots_checked ||
        details.graph_matched ||
        Number(details.verified_claims_count || 0) > 0),
  );

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        data-testid="integral-ai-verification-badge"
        onClick={() => hasDetails && setOpen((o) => !o)}
        aria-expanded={hasDetails ? open : undefined}
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
          isFull
            ? "bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
            : "bg-amber-500/12 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
        } ${hasDetails ? "cursor-pointer" : "cursor-default"}`}
      >
        {isFull ? <ShieldCheck className="h-3 w-3 shrink-0" /> : <AlertTriangle className="h-3 w-3 shrink-0" />}
        <span>
          {isFull
            ? lang === "si"
              ? labelSi || "ගණනය කිරීම් තහවුරු විය"
              : labelEn || "Calculations verified"
            : lang === "si"
              ? labelSi || "සමහර පියවර තහවුරු විය"
              : labelEn || "Some steps verified"}
        </span>
        {hasDetails && <ChevronDown className={`h-2.5 w-2.5 transition ${open ? "rotate-180" : ""}`} />}
      </button>
      {open && hasDetails && details && (
        <div
          data-testid="integral-ai-verification-panel"
          className="absolute left-0 top-full z-30 mt-1.5 w-72 rounded-xl border border-border bg-card p-2.5 text-[11px] text-foreground shadow-lg"
        >
          <div className="font-semibold text-foreground">
            {lang === "si" ? "ගණිතමය තහවුරු කිරීමේ විස්තර" : "Verification details"}
          </div>
          {details.checked_operations && details.checked_operations.length > 0 && (
            <div className="mt-1 text-muted-foreground">
              <span className="font-semibold text-foreground">{lang === "si" ? "පරීක්ෂා කළ ක්‍රියා:" : "Checked:"}</span>{" "}
              {details.checked_operations.join(", ")}
            </div>
          )}
          {details.assumptions && details.assumptions.length > 0 && (
            <div className="mt-1 text-muted-foreground">
              <span className="font-semibold text-foreground">{lang === "si" ? "උපකල්පන:" : "Assumptions:"}</span>{" "}
              {details.assumptions.join("; ")}
            </div>
          )}
          <div className="mt-1 flex flex-wrap gap-1.5">
            {details.roots_checked && (
              <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                {lang === "si" ? "✓ මූල ආදේශනයෙන් පරීක්ෂා විය" : "✓ Roots verified by substitution"}
              </span>
            )}
            {details.graph_matched && (
              <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 dark:text-sky-300">
                {lang === "si" ? "✓ ප්‍රස්තාරය සමීකරණයට ගැළපේ" : "✓ Graph matches expression"}
              </span>
            )}
          </div>
          <p className="mt-1.5 border-t border-border/70 pt-1.5 text-[10px] leading-snug text-muted-foreground">
            {lang === "si"
              ? details.unverified_note_si || "ස්වභාවික භාෂා පැහැදිලි කිරීම් ස්වයංක්‍රීයව සාධනය නොවේ."
              : details.unverified_note_en || "Explanatory prose is not formally proof-checked."}
          </p>
        </div>
      )}
    </span>
  );
}

function ResponseStatusBadge({
  responseStatus,
  continuationSegments,
  lang,
}: {
  responseStatus?: string | undefined;
  continuationSegments?: number | undefined;
  lang: "en" | "si";
}) {
  if (responseStatus === "interrupted") {
    return (
      <span
        data-testid="integral-ai-status-badge"
        className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300"
      >
        <AlertTriangle className="h-3 w-3 shrink-0" />
        {lang === "si" ? "අසම්පූර්ණයි — බාධා විය" : "Incomplete — interrupted"}
      </span>
    );
  }
  if (responseStatus === "cancelled") {
    return (
      <span
        data-testid="integral-ai-status-badge"
        className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
      >
        <Square className="h-2.5 w-2.5 shrink-0 fill-current" />
        {lang === "si" ? "නවත්වන ලදී" : "Stopped"}
      </span>
    );
  }
  if (responseStatus === "complete" && Number(continuationSegments || 0) > 0) {
    return (
      <span
        data-testid="integral-ai-continued-badge"
        className="inline-flex items-center gap-1 rounded-full bg-sky-500/12 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300"
        title={
          lang === "si"
            ? `ස්වයංක්‍රීය කොටස් ${continuationSegments} කින් සම්පූර්ණ කරන ලදී`
            : `Completed smoothly across ${Number(continuationSegments) + 1} segments`
        }
      >
        <CheckCircle2 className="h-3 w-3 shrink-0" />
        {lang === "si" ? "සම්පූර්ණයි" : "Complete"}
      </span>
    );
  }
  return null;
}

function WorkingStepsCard({ steps, lang }: { steps: WorkingStepVerdict[]; lang: "en" | "si" }) {
  if (!steps || !steps.length) return null;
  const styles: Record<string, string> = {
    correct: "border-emerald-500/35 bg-emerald-500/8 text-emerald-950 dark:text-emerald-200",
    clarify: "border-amber-500/35 bg-amber-500/8 text-amber-950 dark:text-amber-200",
    error: "border-rose-500/40 bg-rose-500/10 text-rose-950 dark:text-rose-200",
    unverified: "border-border bg-muted/40 text-muted-foreground",
  };
  const labels: Record<string, { en: string; si: string }> = {
    correct: { en: "Valid step", si: "නිවැරදි පියවර" },
    clarify: { en: "Starting step", si: "ආරම්භක පියවර" },
    error: { en: "Needs correction", si: "නිවැරදි කළ යුතුයි" },
    unverified: { en: "Review step", si: "පරීක්ෂා කරන්න" },
  };
  return (
    <div className="my-2.5 space-y-1.5 rounded-xl border border-border/80 bg-background/80 p-2.5">
      <div className="text-[11px] font-semibold text-muted-foreground">
        {lang === "si" ? "පියවර පරීක්ෂාව" : "Step check"}
      </div>
      {steps.map((s) => (
        <div key={s.index} className={`rounded-lg border px-2.5 py-1.5 text-xs ${styles[s.status] ?? styles["unverified"]}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono font-semibold">
              Step {s.index}: {s.raw}
            </span>
            <span className="shrink-0 rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-semibold">
              {lang === "si" ? labels[s.status]?.si : labels[s.status]?.en}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] opacity-90">{lang === "si" ? s.note_si : s.note_en}</p>
        </div>
      ))}
    </div>
  );
}

function ThinkingIndicator({ lang, stageLabel }: { lang: "en" | "si"; stageLabel?: string }) {
  return (
    <div
      className="inline-flex items-center gap-2.5 text-xs font-medium text-muted-foreground"
      role="status"
      aria-live="polite"
      data-testid="integral-ai-stage"
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/12 font-serif text-sm font-bold text-primary">
        ∫
      </span>
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <span className="ia-dot-1 h-1.5 w-1.5 rounded-full bg-primary" />
        <span className="ia-dot-2 h-1.5 w-1.5 rounded-full bg-sky-500" />
        <span className="ia-dot-3 h-1.5 w-1.5 rounded-full bg-amber-500" />
      </span>
      <span>{stageLabel || (lang === "si" ? "පිළිතුර සකසමින්..." : "Connecting to Integral AI...")}</span>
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
  const explainRef = useRef(explain);
  explainRef.current = explain;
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

  const [input, setInput] = useState(() => initialPrompt || loadAiDraft());
  const [busy, setBusy] = useState(false);
  const [stageLabel, setStageLabel] = useState("");
  const [streamingText, setStreamingText] = useState("");
  const [streamingDiagram, setStreamingDiagram] = useState<TutorDiagramData | null>(null);
  const [streamingCitations, setStreamingCitations] = useState<TutorCitation[]>([]);
  const [streamingSteps, setStreamingSteps] = useState<WorkingStepVerdict[]>([]);
  const [streamingVerification, setStreamingVerification] = useState<string>("explanation_only");
  const [integrityBanner, setIntegrityBanner] = useState<string>("");
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Navigation & popover state
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(!compact);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<"chats" | "saved" | "memory">("chats");
  const [sidebarSearch, setSidebarSearch] = useState("");
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameText, setRenameText] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [showScrollDown, setShowScrollDown] = useState(false);

  const [savedItems, setSavedItems] = useState<
    { id: number; thread_id: number; thread_title: string; teaching_mode: string; content: string; verification_status: string; created: string }[]
  >([]);
  const [memoryBundle, setMemoryBundle] = useState<TutorMemoryBundle | null>(null);
  const [externalConsent, setExternalConsent] = useState<{
    consented: boolean;
    provider_mode: string;
    emergency_external_disabled: boolean;
  } | null>(null);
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
  const [copiedMode, setCopiedMode] = useState<"formatted" | "plain" | "latex" | null>(null);
  const [copyMenuTurnId, setCopyMenuTurnId] = useState<number | null>(null);
  const [expandedDiagTurnId, setExpandedDiagTurnId] = useState<number | null>(null);
  const sendingRef = useRef(false);
  const lastSubmitRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const [reportTurnId, setReportTurnId] = useState<number | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportNotice, setReportNotice] = useState("");

  // Viewport height awareness for compact welcome cards
  const [shortViewport, setShortViewport] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const streamingTextRef = useRef<string>("");
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const userScrolledUpRef = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const pendingScrollTopRef = useRef<number | null>(null);
  const handoffAppliedRef = useRef(false);

  // Detect short viewports (e.g., 1280x720, 150%/200% zoom, mobile landscape)
  useEffect(() => {
    const check = () => {
      const h = window.visualViewport?.height ?? window.innerHeight;
      setShortViewport(h < 680);
    };
    check();
    window.addEventListener("resize", check);
    window.visualViewport?.addEventListener("resize", check);
    return () => {
      window.removeEventListener("resize", check);
      window.visualViewport?.removeEventListener("resize", check);
    };
  }, []);

  // Persist unsent draft cleanly across temporary interruptions
  useEffect(() => {
    saveAiDraft(input);
  }, [input]);

  // Auto-grow multiline textarea smoothly up to ~5-6 lines (132px), then internal scroll
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(132, Math.max(38, el.scrollHeight));
    el.style.height = `${next}px`;
  }, [input]);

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
      const [m, c] = await Promise.all([
        call<TutorMemoryBundle>("tutor-memory"),
        call<{ consented: boolean; provider_mode: string; emergency_external_disabled: boolean }>("tutor-external-consent").catch(() => null),
      ]);
      setMemoryBundle(m);
      if (c) setExternalConsent(c);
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
    async (id: number, restoreScrollTop?: number | null) => {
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
        if (typeof restoreScrollTop === "number" && restoreScrollTop > 0) {
          pendingScrollTopRef.current = restoreScrollTop;
        }
      } catch (e) {
        setError(explainRef.current(e));
      }
    },
    [],
  );

  // Restore seamless handoff state and load initial workspace data ONCE on mount (never loop on re-renders)
  useEffect(() => {
    if (!handoffAppliedRef.current) {
      handoffAppliedRef.current = true;
      const handoff = consumeAiHandoff(false);
      if (handoff) {
        if (handoff.draft) setInput(handoff.draft);
        if (handoff.teachingMode) setTeachingMode(handoff.teachingMode);
        if (handoff.responseLang) setResponseLang(handoff.responseLang);
        setIsTemporary(Boolean(handoff.isTemporary));
        if (handoff.contextKey) setContextKey(handoff.contextKey);
        setPostId(handoff.postId ?? null);
        setDailyQuestionId(handoff.dailyQuestionId ?? null);
        if (handoff.contextTitle) setContextTitle(handoff.contextTitle);
        if (handoff.pendingAttachment) {
          setPendingAttachment(handoff.pendingAttachment);
          setOcrDraft(handoff.ocrDraft || "");
          setOcrConfirmed(Boolean(handoff.ocrConfirmed));
        }
        if (handoff.threadId) {
          void openThread(handoff.threadId, handoff.scrollTop);
        } else if (Array.isArray(handoff.turns) && handoff.turns.length > 0) {
          setTurns(handoff.turns);
          pendingScrollTopRef.current = handoff.scrollTop;
        }
      } else if (initialThreadId) {
        void openThread(initialThreadId);
      }
      void loadThreads();
      void loadMemory();
      // Non-blocking warm-up so local Ollama model is loaded in VRAM before the first question is sent
      void call("tutor-warmup", {}).catch(() => {});
    }
  }, [initialThreadId, loadThreads, loadMemory, openThread]);

  useEffect(() => {
    if (initialPrompt) setInput(initialPrompt);
    if (initialContextKey && initialContextKey !== "integral-ai") setContextKey(initialContextKey);
    if (initialPostId) setPostId(initialPostId);
    if (initialDailyQuestionId) setDailyQuestionId(initialDailyQuestionId);
    if (initialTitle) setContextTitle(initialTitle);
  }, [initialPrompt, initialContextKey, initialPostId, initialDailyQuestionId, initialTitle]);

  // Respect manual scroll — only auto-scroll when student is near the bottom
  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const scrolledUp = distanceFromBottom > 88;
    userScrolledUpRef.current = scrolledUp;
    setShowScrollDown(scrolledUp);
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (pendingScrollTopRef.current !== null) {
      el.scrollTop = pendingScrollTopRef.current;
      pendingScrollTopRef.current = null;
      return;
    }
    if (userScrolledUpRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [turns, streamingText]);

  const scrollToLatest = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    userScrolledUpRef.current = false;
    setShowScrollDown(false);
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };

  const handleExpandOrMinimize = (target: "expand" | "minimize") => {
    saveAiHandoff({
      threadId,
      turns: isTemporary ? turns : undefined,
      draft: input,
      teachingMode,
      responseLang,
      isTemporary,
      contextKey,
      postId,
      dailyQuestionId,
      contextTitle,
      pendingAttachment,
      ocrDraft,
      ocrConfirmed,
      scrollTop: scrollContainerRef.current?.scrollTop || 0,
      autoOpenFloating: target === "minimize",
    });
    if (target === "expand") {
      const qs = threadId ? `?thread=${threadId}` : "";
      window.location.assign(`/integral-ai${qs}`);
    } else {
      window.location.assign("/student?openAi=1");
    }
  };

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
    setSettingsOpen(false);
    setPlusMenuOpen(false);
    inputRef.current?.focus({ preventScroll: true });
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

  const sendPrompt = async (
    customPrompt?: string,
    customMode?: string,
    isContinueTurn = false,
    retryOptions?: { reuseStudentTurn?: boolean; replaceTurnId?: number | null },
  ) => {
    const textToSend = (customPrompt ?? input).trim();
    if (!textToSend || busy || sendingRef.current) return;

    // Prevent accidental rapid double-click / Enter+submit duplicate requests within 1.5s
    const nowTs = Date.now();
    if (
      !retryOptions?.reuseStudentTurn &&
      !isContinueTurn &&
      lastSubmitRef.current.text === textToSend &&
      nowTs - lastSubmitRef.current.at < 1500
    ) {
      return;
    }

    if (pendingAttachment && !ocrConfirmed) {
      setError(
        w(
          "Please confirm or edit the recognized equation before sending.",
          "යැවීමට පෙර හඳුනාගත් සමීකරණය තහවුරු කරන්න හෝ සංස්කරණය කරන්න.",
        ),
      );
      return;
    }

    sendingRef.current = true;
    lastSubmitRef.current = { text: textToSend, at: nowTs };

    const modeToUse = customMode || teachingMode;
    setError("");
    setReportNotice("");
    setIntegrityBanner("");
    setPlusMenuOpen(false);
    setSettingsOpen(false);
    setCopyMenuTurnId(null);
    setBusy(true);
    setStageLabel(
      isContinueTurn
        ? w("Continuing the derivation...", "ඉතිරි පියවර සම්පූර්ණ කරමින්...")
        : w("Understanding your question...", "ඔබගේ ගැටලුව හඳුනා ගනිමින්..."),
    );
    streamingTextRef.current = "";
    setStreamingText("");
    setStreamingDiagram(null);
    setStreamingCitations([]);
    setStreamingSteps([]);
    setStreamingVerification("explanation_only");
    userScrolledUpRef.current = false;
    setShowScrollDown(false);

    const reqId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setActiveRequestId(reqId);

    const isRetryReuse = Boolean(retryOptions?.reuseStudentTurn);
    const replaceId = retryOptions?.replaceTurnId ?? null;

    if (isRetryReuse) {
      // Reuse the existing user question bubble without creating a duplicate message!
      if (replaceId) {
        setTurns((prev) => prev.filter((t) => t.id !== replaceId));
      }
    } else {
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
    }
    if (customPrompt === undefined) {
      setInput("");
      saveAiDraft("");
    }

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
          continue_turn: isContinueTurn,
          retry_reuse_student_turn: isRetryReuse,
          replace_turn_id: replaceId,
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
          onStage: (st) => {
            setStageLabel(lang === "si" ? st.label_si || st.label_en : st.label_en);
          },
          onCitations: (c) => setStreamingCitations(c),
          onDiagram: (d) => setStreamingDiagram(d),
          onVerification: (v) => {
            if (v["verification_status"]) setStreamingVerification(String(v["verification_status"]));
            if (Array.isArray(v["working_steps"])) setStreamingSteps(v["working_steps"] as WorkingStepVerdict[]);
          },
          onToken: (tok) => {
            streamingTextRef.current += tok;
            setStreamingText((prev) => prev + tok);
          },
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
        streamingTextRef.current = "";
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
      if ((e as Error)?.name === "AbortError") {
        // Preserve already-streamed partial answer locally when user clicks Stop
        const partial = streamingTextRef.current.trim();
        if (partial) {
          setTurns((prev) => [
            ...prev,
            {
              id: Date.now() + 1,
              role: "tutor",
              action: modeToUse,
              teaching_mode: modeToUse,
              language: responseLang,
              content: partial,
              diagram: null,
              verification: { status: "unverified", response_status: "cancelled" },
              verification_status: "unverified",
              response_status: "cancelled",
              done_reason: "cancelled",
              citations: [],
              provider_mode: "ollama-local",
              hint_only_applied: false,
              created: new Date().toISOString(),
            },
          ]);
        }
        streamingTextRef.current = "";
        setStreamingText("");
      } else {
        setError(explain(e));
      }
    } finally {
      sendingRef.current = false;
      abortRef.current = null;
      setActiveRequestId(null);
      setStageLabel("");
      setBusy(false);
    }
  };

  const regenerateLast = () => {
    const lastStudent = [...turns].reverse().find((t) => t.role === "student");
    const lastTutor = [...turns].reverse().find((t) => t.role === "tutor");
    if (lastStudent) {
      void sendPrompt(lastStudent.content, lastStudent.teaching_mode || teachingMode, false, {
        reuseStudentTurn: true,
        replaceTurnId: lastTutor?.id ?? null,
      });
    }
  };

  const processAndUploadFile = async (file: File) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError(w("File must be under 8 MB.", "ගොනුව 8 MB ට අඩු විය යුතුය."));
      return;
    }
    setUploading(true);
    setPlusMenuOpen(false);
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
      if (!input.trim()) setInput(confirmedText);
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
    const current = turns.find((t) => t.id === turnId);
    const nextFb = current?.feedback === fb ? "" : fb;
    setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, feedback: nextFb } : t)));
    await call("tutor-turn-feedback", { turn_id: turnId, feedback: nextFb }).catch(() => {});
  };

  const handleSaveTurn = async (turnId: number) => {
    const current = turns.find((t) => t.id === turnId);
    const nextSaved = !current?.saved;
    setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, saved: nextSaved } : t)));
    await call("tutor-turn-feedback", { turn_id: turnId, saved: nextSaved }).catch(() => {});
    if (sidebarTab === "saved") void loadSaved();
  };

  const handleCopy = async (
    turnId: number,
    content: string,
    mode: "formatted" | "plain" | "latex" = "formatted",
  ) => {
    const payload =
      mode === "plain"
        ? formatResponsePlainText(content)
        : mode === "latex"
          ? extractResponseLatex(content)
          : cleanStudentResponseText(content);
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedId(turnId);
      setCopiedMode(mode);
      setCopyMenuTurnId(null);
      setTimeout(() => {
        setCopiedId(null);
        setCopiedMode(null);
      }, 1800);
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
          "Thank you. Reported to your teacher for review.",
          "ස්තුතියි. ගුරුවරයාගේ සමාලෝචනය සඳහා වාර්තා කරන ලදී.",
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
      el.focus({ preventScroll: true });
      el.setSelectionRange(start + tok.length, start + tok.length);
    }, 10);
  };

  const grouped = useMemo(() => groupThreadsByDate(threadsData?.threads || []), [threadsData]);
  const activeModeObj = TEACHING_MODE_LIST.find((m) => m.id === teachingMode) || TEACHING_MODE_LIST[0];
  const activeLangObj = LANGUAGE_OPTIONS.find((l) => l.id === responseLang) || LANGUAGE_OPTIONS[0];

  const sidebarContent = (
    <div className="grid h-full min-h-0 grid-rows-[auto_auto_minmax(0,1fr)] bg-card text-card-foreground">
      <div className="flex h-14 items-center justify-between gap-2 border-b border-border/70 px-3">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-blue-900 font-serif text-sm font-bold text-white shadow-xs">
            ∫A
          </div>
          <span className="truncate text-sm font-bold tracking-tight text-foreground">Integral AI</span>
        </div>
        <button
          type="button"
          onClick={() => startNewChat(false)}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs hover:opacity-90"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" />
          <span>{w("New chat", "නව සංවාදය")}</span>
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1 border-b border-border/70 p-2 text-[11px]">
        <button
          type="button"
          onClick={() => setSidebarTab("chats")}
          className={`rounded-lg py-1.5 font-semibold whitespace-nowrap ${
            sidebarTab === "chats" ? "bg-primary/14 text-primary" : "text-muted-foreground hover:bg-muted/60"
          }`}
        >
          {w("Chats", "සංවාද")}
        </button>
        <button
          type="button"
          onClick={() => {
            setSidebarTab("saved");
            void loadSaved();
          }}
          className={`rounded-lg py-1.5 font-semibold whitespace-nowrap ${
            sidebarTab === "saved" ? "bg-primary/14 text-primary" : "text-muted-foreground hover:bg-muted/60"
          }`}
        >
          {w("Saved", "සුරැකි")}
        </button>
        <button
          type="button"
          onClick={() => {
            setSidebarTab("memory");
            void loadMemory();
          }}
          className={`rounded-lg py-1.5 font-semibold whitespace-nowrap ${
            sidebarTab === "memory" ? "bg-primary/14 text-primary" : "text-muted-foreground hover:bg-muted/60"
          }`}
        >
          {w("Settings", "සැකසුම්")}
        </button>
      </div>

      {sidebarTab === "chats" && (
        <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)]">
          <div className="space-y-2 p-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="search"
                value={sidebarSearch}
                onChange={(e) => {
                  setSidebarSearch(e.target.value);
                  void loadThreads(e.target.value);
                }}
                placeholder={w("Search conversations...", "සංවාද සොයන්න...")}
                className="w-full rounded-xl border border-border bg-background py-1.5 pl-8 pr-2.5 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
            <button
              type="button"
              onClick={() => startNewChat(true)}
              className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                isTemporary
                  ? "border-amber-500/60 bg-amber-500/12 text-amber-800 dark:text-amber-300"
                  : "border-border/80 bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span>{w("Temporary chat", "තාවකාලික සංවාදය")}</span>
            </button>
          </div>

          <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-2 pb-3">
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
                              ? "bg-primary/14 font-semibold text-primary"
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
                              <button type="submit" className="text-emerald-600" aria-label="Save name">
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void openThread(t.id)}
                              className="min-w-0 flex-1 truncate text-left"
                              title={t.title}
                            >
                              {t.title}
                            </button>
                          )}
                          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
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
                {w("Start your first conversation below.", "පහතින් ඔබේ පළමු සංවාදය ආරම්භ කරන්න.")}
              </p>
            )}
          </div>
        </div>
      )}

      {sidebarTab === "saved" && (
        <div className="min-h-0 space-y-2 overflow-y-auto overscroll-contain p-2.5">
          {savedItems.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              {w("Save helpful explanations to review before exams.", "විභාගයට පෙර බැලීමට ප්‍රයෝජනවත් පැහැදිලි කිරීම් සුරකින්න.")}
            </p>
          ) : (
            savedItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void openThread(item.thread_id)}
                className="w-full rounded-xl border border-border/80 bg-background p-2.5 text-left hover:border-primary/60"
              >
                <div className="truncate text-xs font-semibold text-foreground">{item.thread_title}</div>
                <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{item.content}</p>
              </button>
            ))
          )}
        </div>
      )}

      {sidebarTab === "memory" && (
        <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain p-3 text-xs">
          <div className="space-y-2 rounded-xl border border-border/80 bg-background p-2.5">
            <div className="font-semibold text-foreground">{w("Response language", "පිළිතුරු භාෂාව")}</div>
            <div className="flex flex-wrap gap-1">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setResponseLang(opt.id)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-medium ${
                    responseLang === opt.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/50"
                  }`}
                >
                  {lang === "si" ? opt.si : opt.en}
                </button>
              ))}
            </div>
          </div>

          {memoryBundle && (
            <>
              <div className="rounded-xl border border-border/80 bg-background p-2.5">
                <label className="flex cursor-pointer items-center justify-between gap-2 font-semibold text-foreground">
                  <span>{w("Personalized study help", "පුද්ගලීකරණය කළ උදව්")}</span>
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
                    "Tailors hints based on your practice topics. You can turn this off anytime.",
                    "ඔබේ පුහුණු මාතෘකා අනුව ඉඟි සකසයි. ඕනෑම විටක අක්‍රිය කළ හැක.",
                  )}
                </p>
              </div>

              {memoryBundle.memory.weak_topics.length > 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5">
                  <div className="font-semibold text-amber-800 dark:text-amber-300">
                    {w("Recommended review topics", "පුනරීක්ෂණ මාතෘකා")}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {memoryBundle.memory.weak_topics.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => void sendPrompt(`Give me a concise revision summary and one practice question on ${t}`, "revision_mode")}
                        className="rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-medium text-foreground hover:bg-primary hover:text-primary-foreground"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="font-semibold text-foreground">{w("Study preferences", "අධ්‍යයන සටහන්")}</div>
                <div className="flex gap-1">
                  <input
                    value={newMemoryNote}
                    onChange={(e) => setNewMemoryNote(e.target.value)}
                    placeholder={w("e.g. Prefer Sinhala for mechanics", "උදා: යාන්ත්‍ර විද්‍යාව සිංහලෙන්")}
                    className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2 py-1 text-[11px]"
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
                    className="shrink-0 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground"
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
                      aria-label="Remove preference"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              {externalConsent && (
                <div className="space-y-1.5 rounded-xl border border-sky-500/30 bg-sky-500/5 p-2.5">
                  <div className="text-[11px] font-bold text-foreground">
                    {w("Privacy & Zero-Cost External AI", "රහස්‍යතාව සහ නොමිලේ AI සැකසුම")}
                  </div>
                  <p className="text-[10px] leading-relaxed text-muted-foreground">
                    {w(
                      "Private class notes, handwriting images, active exams, and your personal details (ID, name, phone, marks) ALWAYS stay on the local server. If under 18, please review with a parent/guardian before allowing anonymized general math questions to use free multilingual cloud models when enabled.",
                      "පුද්ගලික පාඩම් සටහන්, අත්අකුරු පින්තූර, සක්‍රීය විභාග සහ ඔබේ පෞද්ගලික තොරතුරු සැමවිටම දේශීයව පමණක් තබා ගැනේ. වයස අවුරුදු 18 ට අඩු නම් දෙමාපිය අනුමැතිය ඇතිව නිර්නාමික ගණිත ගැටලු සඳහා මෙය සක්‍රීය කරන්න.",
                    )}
                  </p>
                  <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium">
                    <input
                      type="checkbox"
                      data-testid="student-external-ai-consent"
                      checked={externalConsent.consented}
                      onChange={async (e) => {
                        const next = e.target.checked;
                        setExternalConsent((prev) => (prev ? { ...prev, consented: next } : prev));
                        await call("tutor-external-consent-save", { consented: next }).catch(() => {});
                      }}
                    />
                    <span>
                      {w(
                        `Allow anonymized general math Q&A via free hybrid AI (Mode: ${externalConsent.provider_mode})`,
                        `නිර්නාමික සාමාන්‍ය ගණිත ගැටලු සඳහා නොමිලේ AI සක්‍රීය කරන්න`,
                      )}
                    </span>
                  </label>
                </div>
              )}

              <div className="flex flex-col gap-1.5 border-t border-border/70 pt-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    await call("tutor-memory-save", { op: "clear_memory" });
                    void loadMemory();
                  }}
                  className="rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-medium hover:bg-muted"
                >
                  {w("Reset preferences", "සටහන් මකන්න")}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm(w("Delete all saved Integral AI conversations?", "සියලු Integral AI සංවාද මකන්නද?"))) return;
                    await call("tutor-memory-save", { op: "clear_history" });
                    startNewChat(false);
                    void loadThreads();
                  }}
                  className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400"
                >
                  {w("Clear conversation history", "සංවාද ඉතිහාසය මකන්න")}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div
      data-testid={compact ? "integral-ai-floating" : "integral-ai-expanded"}
      className={`ia-ai-root relative flex h-full w-full min-h-0 overflow-hidden bg-card/98 text-foreground backdrop-blur-xl ${
        compact
          ? "ia-panel-enter rounded-none border-0 shadow-2xl sm:rounded-3xl sm:border sm:border-border/90"
          : "rounded-none md:border-t md:border-border/70"
      }`}
    >
      {/* Desktop Collapsible Left Sidebar (Expanded Workspace) */}
      {!compact && desktopSidebarOpen && (
        <aside className="hidden h-full min-h-0 w-[272px] shrink-0 border-r border-border/80 lg:block">
          {sidebarContent}
        </aside>
      )}

      {/* Slide-over History / Settings Drawer (Compact or Mobile) */}
      {mobileSidebarOpen && (
        <div className="absolute inset-0 z-40 flex bg-slate-950/50 backdrop-blur-[2px]">
          <div className="relative h-full min-h-0 w-[min(280px,84%)] border-r border-border shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="absolute right-2.5 top-3 z-10 grid h-8 w-8 place-items-center rounded-lg bg-background/90 text-muted-foreground hover:text-foreground"
              aria-label={w("Close sidebar", "පැති තීරුව වසන්න")}
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
          <div className="flex-1" onClick={() => setMobileSidebarOpen(false)} />
        </div>
      )}

      {/* THREE-REGION CSS GRID CHAT SHELL: HEADER (auto) | CONVERSATION (minmax(0,1fr)) | COMPOSER (auto) */}
      <div className="grid min-h-0 min-w-0 flex-1 grid-rows-[auto_minmax(0,1fr)_auto]">
        {/* REGION 1: COMPACT SINGLE-ROW HEADER (56px) */}
        <header
          data-testid="integral-ai-header"
          className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border/80 bg-card/95 px-3 sm:px-4"
        >
          <div className="flex min-w-0 items-center gap-2">
            {compact ? (
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-border/80 bg-background text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
                aria-label={w("Conversations", "සංවාද")}
                title={w("Conversations", "සංවාද")}
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setDesktopSidebarOpen((o) => !o)}
                  className="hidden h-8 w-8 shrink-0 place-items-center rounded-xl border border-border/80 bg-background text-muted-foreground transition hover:border-primary/60 hover:text-foreground lg:grid"
                  aria-label={desktopSidebarOpen ? w("Collapse sidebar", "පැති තීරුව සඟවන්න") : w("Open sidebar", "පැති තීරුව පෙන්වන්න")}
                  title={desktopSidebarOpen ? w("Collapse sidebar", "පැති තීරුව සඟවන්න") : w("Open sidebar", "පැති තීරුව පෙන්වන්න")}
                >
                  {desktopSidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeft className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-border/80 bg-background text-muted-foreground transition hover:border-primary/60 hover:text-foreground lg:hidden"
                  aria-label={w("Conversations", "සංවාද")}
                  title={w("Conversations", "සංවාද")}
                >
                  <PanelLeft className="h-4 w-4" />
                </button>
              </>
            )}

            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-blue-900 font-serif text-xs font-bold text-white shadow-xs">
              ∫A
            </div>

            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="truncate whitespace-nowrap text-sm font-bold text-foreground">Integral AI</span>
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    memoryBundle?.local_ai_online !== false ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                  title={memoryBundle?.local_ai_online !== false ? w("Ready", "සූදානම්") : w("Limited mode", "සීමිත මාදිලිය")}
                />
                {isTemporary && (
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    {w("Temp", "තාවකාලික")}
                  </span>
                )}
                {threadsData?.hint_only_active && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    <Lock className="h-2.5 w-2.5" />
                    {w("Hints", "ඉඟි")}
                  </span>
                )}
              </div>
              {contextTitle && !compact && (
                <div className="truncate text-[11px] text-muted-foreground">{contextTitle}</div>
              )}
            </div>
          </div>

          {/* RIGHT HEADER CONTROLS: Clean Icon-Only Buttons with Tooltips (Never Wrap!) */}
          <div className="flex shrink-0 items-center gap-1">
            {turns.length > 0 && !compact && (
              <button
                type="button"
                onClick={() => window.print()}
                className="hidden h-8 w-8 shrink-0 place-items-center rounded-xl border border-border/80 bg-background text-muted-foreground transition hover:border-primary/60 hover:text-foreground sm:grid"
                aria-label={w("Print study sheet", "මුද්‍රණය කරන්න")}
                title={w("Print study sheet", "මුද්‍රණය කරන්න")}
              >
                <Printer className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSettingsOpen((s) => !s);
                setPlusMenuOpen(false);
              }}
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border transition ${
                settingsOpen
                  ? "border-primary bg-primary/12 text-primary"
                  : "border-border/80 bg-background text-muted-foreground hover:border-primary/60 hover:text-foreground"
              }`}
              aria-label={w("Settings", "සැකසුම්")}
              title={w("Settings", "සැකසුම්")}
              aria-expanded={settingsOpen}
            >
              <Settings2 className="h-4 w-4" />
            </button>

            {compact ? (
              <button
                type="button"
                data-testid="integral-ai-expand-btn"
                onClick={() => handleExpandOrMinimize("expand")}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-border/80 bg-background text-muted-foreground transition hover:border-primary/60 hover:text-primary"
                aria-label={w("Expand", "විශාල කරන්න")}
                title={w("Expand", "විශාල කරන්න")}
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                data-testid="integral-ai-minimize-btn"
                onClick={() => handleExpandOrMinimize("minimize")}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-border/80 bg-background text-muted-foreground transition hover:border-primary/60 hover:text-primary"
                aria-label={w("Minimize", "කුඩා කරන්න")}
                title={w("Minimize", "කුඩා කරන්න")}
              >
                <Minimize2 className="h-4 w-4" />
              </button>
            )}

            {onClose && (
              <button
                type="button"
                data-testid="integral-ai-close-btn"
                onClick={onClose}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-border/80 bg-background text-muted-foreground transition hover:border-rose-500/60 hover:text-rose-600"
                aria-label={w("Close", "වසන්න")}
                title={w("Close", "වසන්න")}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Compact Header Settings Popover (Language + Teaching Mode + Temp Chat) */}
          {settingsOpen && (
            <div className="absolute right-3 top-14 z-30 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-popover p-3.5 text-xs text-popover-foreground shadow-xl">
              <div className="flex items-center justify-between pb-2">
                <span className="font-bold text-foreground">{w("Chat settings", "සංවාද සැකසුම්")}</span>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
                  aria-label="Close settings"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-2.5 border-t border-border/70 pt-2.5">
                <div>
                  <div className="mb-1.5 text-[11px] font-semibold text-muted-foreground">
                    {w("Response language", "පිළිතුරු භාෂාව")}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setResponseLang(opt.id)}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                          responseLang === opt.id
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:border-primary/50"
                        }`}
                      >
                        {lang === "si" ? opt.si : opt.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[11px] font-semibold text-muted-foreground">
                    {w("Teaching style", "ඉගැන්වීමේ ක්‍රමය")}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {TEACHING_MODE_LIST.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setTeachingMode(m.id)}
                        className={`truncate rounded-lg border px-2 py-1 text-left text-[11px] font-medium ${
                          teachingMode === m.id
                            ? "border-primary bg-primary/14 text-primary"
                            : "border-border bg-background text-foreground hover:border-primary/50"
                        }`}
                      >
                        {lang === "si" ? m.si : m.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border/70 pt-2">
                  <button
                    type="button"
                    onClick={() => startNewChat(false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold hover:bg-muted"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    {w("New chat", "නව සංවාදය")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsTemporary((t) => !t);
                      setSettingsOpen(false);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                      isTemporary ? "border-amber-500 bg-amber-500/12 text-amber-700 dark:text-amber-300" : "border-border hover:bg-muted"
                    }`}
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    {w("Temporary", "තාවකාලික")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </header>

        {/* REGION 2: INDEPENDENTLY SCROLLABLE CONVERSATION AREA (minmax(0, 1fr)) */}
        <div className="relative min-h-0 overflow-hidden bg-background/60">
          {integrityBanner && (
            <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>{integrityBanner}</span>
            </div>
          )}

          <div
            ref={scrollContainerRef}
            data-testid="integral-ai-messages"
            onScroll={handleScroll}
            className="h-full min-h-0 overflow-y-auto overscroll-contain px-3.5 py-4 pb-6 sm:px-5"
          >
            <div className={`mx-auto w-full ${compact ? "max-w-full" : "max-w-[820px]"} space-y-4`}>
              {/* CLEAN, PROPERLY SCALED WELCOME SCREEN */}
              {turns.length === 0 && !busy && (
                <div
                  className={`flex flex-col items-center justify-center text-center ${
                    compact || shortViewport ? "py-3 sm:py-5" : "py-8 sm:py-12"
                  }`}
                >
                  <div
                    className={`flex items-center justify-center rounded-2xl bg-gradient-to-br from-sky-600 to-blue-900 font-serif font-bold text-white shadow-md ${
                      compact || shortViewport ? "h-10 w-10 text-base" : "h-12 w-12 text-lg"
                    }`}
                  >
                    ∫A
                  </div>

                  <h2
                    data-testid="integral-ai-welcome-heading"
                    className={`mt-3 font-display font-semibold tracking-tight text-foreground ${
                      compact
                        ? "text-[22px] leading-snug"
                        : shortViewport
                          ? "text-[24px] leading-snug sm:text-[28px]"
                          : "text-[24px] leading-snug sm:text-[34px]"
                    }`}
                  >
                    {w("How can I help you today?", "අද ඔබට උදව් වෙන්නෙ කොහොමද?")}
                  </h2>

                  <p className="mt-1.5 text-[13px] text-muted-foreground sm:text-[14px]">
                    {w("Ask in English, සිංහල or Singlish.", "ඉංග්‍රීසි, සිංහල හෝ Singlish වලින් අසන්න.")}
                  </p>

                  {/* Compact 2-Column Suggestion Cards (gracefully reduces on very short screens) */}
                  <div
                    className={`mt-5 grid w-full gap-2 ${
                      compact ? "grid-cols-2" : "max-w-xl grid-cols-1 sm:grid-cols-2"
                    }`}
                  >
                    {(shortViewport && compact ? SUGGESTION_CARDS.slice(0, 2) : SUGGESTION_CARDS).map((card) => {
                      const Icon = card.icon;
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => {
                            setTeachingMode(card.mode);
                            void sendPrompt(lang === "si" ? card.promptSi : card.promptEn, card.mode);
                          }}
                          className="group flex items-start gap-2.5 rounded-2xl border border-border/80 bg-card p-3 text-left transition hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-sm"
                        >
                          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold leading-snug text-foreground">
                              {lang === "si" ? card.titleSi : card.titleEn}
                            </div>
                            {!compact && (
                              <div className="mt-0.5 truncate text-[12px] text-muted-foreground">
                                {lang === "si" ? card.subSi : card.subEn}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* CONVERSATION MESSAGES */}
              {turns.map((turn, idx) => (
                <div
                  key={`${turn.id}-${idx}`}
                  className={`ia-msg-enter flex ${turn.role === "student" ? "justify-end" : "justify-start"}`}
                >
                  {turn.role === "student" ? (
                    <div className="max-w-[85%] rounded-2xl rounded-br-md bg-sky-600/14 px-3.5 py-2.5 text-[14px] leading-relaxed text-foreground ring-1 ring-sky-500/25 dark:bg-sky-400/16 dark:ring-sky-400/30">
                      {turn.attachment_id && (
                        <div className="mb-2 overflow-hidden rounded-xl border border-border/60 bg-background/80">
                          <img
                            src={`/api/tutor-attachment/${turn.attachment_id}`}
                            alt="Uploaded question"
                            className="max-h-36 w-auto object-contain"
                          />
                        </div>
                      )}
                      <div className="ia-ai-msg-body whitespace-pre-wrap">
                        <RichTex text={turn.content} />
                      </div>
                    </div>
                  ) : (
                    <article className="group flex w-full min-w-0 items-start gap-2.5">
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-blue-900 font-serif text-[11px] font-bold text-white shadow-xs">
                        ∫A
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-foreground">Integral AI</span>
                          <ResponseStatusBadge
                            responseStatus={turn.response_status || turn.verification?.response_status}
                            continuationSegments={turn.continuation_segments ?? turn.verification?.continuation_segments}
                            lang={lang}
                          />
                          <VerificationBadge
                            status={turn.verification_status || turn.verification?.status}
                            responseStatus={turn.response_status || turn.verification?.response_status}
                            labelEn={turn.verification?.label_en}
                            labelSi={turn.verification?.label_si}
                            details={turn.verification?.details}
                            lang={lang}
                          />
                          {turn.hint_only_applied && (
                            <span className="rounded-full bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                              {w("Hint mode", "ඉඟි මාදිලිය")}
                            </span>
                          )}
                        </div>

                        {turn.working_steps && turn.working_steps.length > 0 && (
                          <WorkingStepsCard steps={turn.working_steps} lang={lang} />
                        )}

                        <div className="ia-ai-msg-body prose prose-sm max-w-none text-[14px] leading-relaxed text-foreground dark:prose-invert">
                          <RichTex
                            text={cleanStudentResponseText(turn.content)}
                            streaming={
                              (turn.response_status || turn.verification?.response_status) === "interrupted" ||
                              (turn.response_status || turn.verification?.response_status) === "cancelled"
                            }
                          />
                        </div>

                        {((turn.response_status || turn.verification?.response_status) === "interrupted" ||
                          (turn.response_status || turn.verification?.response_status) === "cancelled") &&
                          !turn.unavailable && (
                            <div
                              data-testid="integral-ai-continue-bar"
                              className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/8 px-3 py-2 text-xs"
                            >
                              <span className="text-amber-900 dark:text-amber-200">
                                {(turn.response_status || turn.verification?.response_status) === "cancelled"
                                  ? w(
                                      "Generation stopped. You can continue from this exact step.",
                                      "පිළිතුර නවත්වන ලදී. ඔබට මෙතැනින් ඉතුරු ටික දිගටම ලබාගත හැක.",
                                    )
                                  : w(
                                      "This derivation paused before finishing. Continue from this exact step.",
                                      "මෙම පැහැදිලි කිරීම සම්පූර්ණ වීමට පෙර නතර විය. මෙතැනින් ඉතුරු ටික සම්පූර්ණ කරන්න.",
                                    )}
                              </span>
                              <button
                                type="button"
                                data-testid="integral-ai-continue-btn"
                                disabled={busy}
                                onClick={() =>
                                  void sendPrompt(
                                    w("Continue from where you stopped.", "නතර කළ තැනින් ඉතුරු ටික සම්පූර්ණ කරන්න."),
                                    turn.teaching_mode || teachingMode,
                                    true,
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90 disabled:opacity-50"
                              >
                                <Play className="h-3 w-3 fill-current" />
                                {w("Continue response", "පිළිතුර දිගටම ලබාගන්න")}
                              </button>
                            </div>
                          )}

                        {(turn.unavailable || turn.provider_mode === "unavailable") && (
                          <div
                            data-testid="integral-ai-recovery-actions"
                            className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/8 px-3 py-2 text-xs"
                          >
                            <button
                              type="button"
                              data-testid="integral-ai-retry-btn"
                              disabled={busy}
                              onClick={() => {
                                const prevStudent = turns
                                  .slice(0, idx)
                                  .reverse()
                                  .find((t) => t.role === "student");
                                const retryPrompt = turn.original_prompt || prevStudent?.content || "";
                                if (retryPrompt) {
                                  void sendPrompt(retryPrompt, turn.teaching_mode || teachingMode, false, {
                                    reuseStudentTurn: true,
                                    replaceTurnId: turn.id,
                                  });
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              {w("Retry", "නැවත උත්සාහ කරන්න")}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const prevStudent = turns
                                  .slice(0, idx)
                                  .reverse()
                                  .find((t) => t.role === "student");
                                const q = turn.original_prompt || prevStudent?.content || "";
                                if (q) void handleCopy(turn.id, q);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 font-medium text-foreground hover:bg-muted"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              {w("Copy question", "ගැටලුව පිටපත්")}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const prevStudent = turns
                                  .slice(0, idx)
                                  .reverse()
                                  .find((t) => t.role === "student");
                                const q = turn.original_prompt || prevStudent?.content || "";
                                if (q) {
                                  setInput(q);
                                  saveAiDraft(q);
                                  inputRef.current?.focus({ preventScroll: true });
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 font-medium text-foreground hover:bg-muted"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              {w("Edit question", "ගැටලුව සංස්කරණය")}
                            </button>
                          </div>
                        )}

                        {turn.diagram && <TutorDiagram diagram={turn.diagram} />}

                        {turn.citations && turn.citations.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                              <BookOpen className="h-3 w-3" />
                              {w("Sources", "මූලාශ්‍ර")}
                            </span>
                            {turn.citations.map((c, ci) => (
                              <button
                                key={`${c.source_id}-${ci}`}
                                type="button"
                                onClick={() => void openCitation(c.source_id)}
                                className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/8 px-2.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary hover:text-primary-foreground"
                              >
                                <FileText className="h-3 w-3" />
                                <span className="max-w-[200px] truncate">{c.title}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {turn.diagnostics && (() => {
                          const d = turn.diagnostics;
                          const isFailed = turn.response_status === "failed" || turn.provider_mode === "unavailable" || d.actual_provider === "unavailable";
                          const shortModel = d.actual_model_id.includes("gpt-oss-120b")
                            ? "GPT-OSS 120B"
                            : d.actual_model_id.includes("gpt-oss-20b")
                              ? "GPT-OSS 20B"
                              : d.actual_model_id.includes("qwen3.8-27b")
                                ? "Qwen 3.8 27B"
                                : d.actual_model_id.includes("qwen3:4b")
                                  ? "Qwen3 4B"
                                  : d.actual_model_id.includes("gemma3")
                                    ? "Gemma 3 4B"
                                    : d.actual_model_id;
                          const shortProvider = isFailed
                            ? `Failed (${d.error_category || d.done_reason || "unavailable"})`
                            : d.actual_provider === "groq_free"
                              ? "Groq Free"
                              : d.actual_provider === "ollama_local"
                                ? "Local"
                                : d.actual_provider === "openrouter_free"
                                  ? "OpenRouter Free"
                                  : d.actual_provider_label;
                          const secs = d.latency_ms > 0 ? `${(d.latency_ms / 1000).toFixed(1)}s` : "";
                          const isOpen = expandedDiagTurnId === turn.id;
                          const pipelineLabel =
                            d.translation_pipeline === "direct_native"
                              ? "Direct Native Sinhala (No NMT)"
                              : d.translation_pipeline === "two_stage_gemma_fallback"
                                ? "Local GPU Gemma3 Fallback (NMT timeout recovery)"
                                : d.translation_pipeline === "two_stage_madlad_nmt"
                                  ? "Two-Stage Local MADLAD-400 NMT"
                                  : d.translation_pipeline === "two_stage_gemma"
                                    ? "Two-Stage Local Gemma3"
                                    : d.translation_pipeline === "direct_local_multilingual"
                                      ? "Direct Local Multilingual"
                                      : "None (Direct English)";
                          return (
                            <div className="mt-2">
                              <button
                                type="button"
                                data-testid="integral-ai-diagnostic-pill"
                                onClick={() => setExpandedDiagTurnId((cur) => (cur === turn.id ? null : turn.id))}
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                                  isFailed
                                    ? "border-rose-500/40 bg-rose-500/10 text-rose-700 hover:bg-rose-500/15 dark:text-rose-300"
                                    : d.actual_provider === "groq_free"
                                      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
                                      : "border-border bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    isFailed ? "bg-rose-500" : d.actual_provider === "groq_free" ? "bg-emerald-500" : "bg-amber-500"
                                  }`}
                                />
                                <span>
                                  {isFailed ? shortProvider : `${shortModel} · ${shortProvider}`}
                                  {secs ? ` · ${secs}` : ""}
                                </span>
                                {!isFailed && d.fallback_attempted && (
                                  <span className="text-[10px] text-amber-700 dark:text-amber-300">
                                    (fallback)
                                  </span>
                                )}
                                <ChevronDown className={`h-3 w-3 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                              </button>
                              {isOpen && (
                                <div
                                  data-testid="integral-ai-diagnostic-details"
                                  className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl border border-border/80 bg-secondary/40 px-3 py-2 text-[11px] text-muted-foreground sm:grid-cols-3"
                                >
                                  {d.request_id && (
                                    <div>
                                      <span className="block text-[10px]">Request ID</span>
                                      <strong className="break-all font-mono text-[10px] text-foreground">{d.request_id}</strong>
                                    </div>
                                  )}
                                  <div>
                                    <span className="block text-[10px]">Selected → Actual Provider</span>
                                    <strong className="text-foreground">
                                      {d.selected_provider || d.selected_route_target} → {d.actual_provider}
                                    </strong>
                                  </div>
                                  <div>
                                    <span className="block text-[10px]">Actual Model ID</span>
                                    <strong className="break-all font-mono text-[10.5px] text-foreground">{d.actual_model_id}</strong>
                                  </div>
                                  <div>
                                    <span className="block text-[10px]">Elapsed / TTFT</span>
                                    <strong className="text-foreground">{(d.latency_ms / 1000).toFixed(2)}s / {d.ttft_ms} ms</strong>
                                  </div>
                                  <div>
                                    <span className="block text-[10px]">Tokens (In / Out)</span>
                                    <strong className="text-foreground">{d.input_tokens} / {d.output_tokens}</strong>
                                  </div>
                                  <div>
                                    <span className="block text-[10px]">Translation Pipeline</span>
                                    <strong className="text-foreground">{pipelineLabel}</strong>
                                  </div>
                                  <div>
                                    <span className="block text-[10px]">Routing Reason</span>
                                    <strong className="break-all text-foreground">{d.route_reason || "direct"}</strong>
                                  </div>
                                  <div>
                                    <span className="block text-[10px]">HTTP Status / Error</span>
                                    <strong className="text-foreground">
                                      {d.http_status ? `HTTP ${d.http_status}` : "N/A"}
                                      {d.error_category ? ` · ${d.error_category}` : " · none"}
                                    </strong>
                                  </div>
                                  <div>
                                    <span className="block text-[10px]">Fallback Status</span>
                                    <strong className="text-foreground">
                                      {d.fallback_attempted ? `Attempted (${d.fallback_result || "done"})` : "Not needed"}
                                      {d.fallback_reason ? ` — ${d.fallback_reason}` : ""}
                                    </strong>
                                  </div>
                                  <div>
                                    <span className="block text-[10px]">SymPy / Continuations</span>
                                    <strong className="text-foreground">
                                      {d.verification_status} · {d.continuation_segments} cont.
                                    </strong>
                                  </div>
                                  <div>
                                    <span className="block text-[10px]">Quota Status</span>
                                    <strong className="text-foreground">
                                      {d.quota_status || "ok"}
                                      {d.free_quota_remaining
                                        ? ` (${d.free_quota_remaining.remaining_requests ?? "?"}/${d.free_quota_remaining.limit_requests ?? "?"} req)`
                                        : ""}
                                    </strong>
                                  </div>
                                  {d.suggested_recovery_action && (
                                    <div className="col-span-2 sm:col-span-3">
                                      <span className="block text-[10px]">Suggested Recovery Action</span>
                                      <strong className="text-amber-700 dark:text-amber-300">{d.suggested_recovery_action}</strong>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Subtle Response Action Bar (visible on hover/focus and accessible on touch) */}
                        <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground opacity-90 transition sm:opacity-60 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                          <div className="relative inline-flex items-center">
                            <button
                              type="button"
                              data-testid="integral-ai-copy-btn"
                              onClick={() => void handleCopy(turn.id, turn.content, "formatted")}
                              className="inline-flex items-center gap-1 rounded-l-lg px-1.5 py-1 hover:bg-muted hover:text-foreground"
                              title={w("Copy formatted answer", "සැකසූ පිළිතුර පිටපත් කරන්න")}
                            >
                              {copiedId === turn.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                              <span className="hidden sm:inline">
                                {copiedId === turn.id
                                  ? copiedMode === "plain"
                                    ? w("Copied text", "පෙළ පිටපත් විය")
                                    : copiedMode === "latex"
                                      ? w("Copied LaTeX", "LaTeX පිටපත් විය")
                                      : w("Copied", "පිටපත් විය")
                                  : w("Copy", "පිටපත්")}
                              </span>
                            </button>
                            <button
                              type="button"
                              data-testid="integral-ai-copy-menu-toggle"
                              onClick={() => setCopyMenuTurnId((cur) => (cur === turn.id ? null : turn.id))}
                              className="inline-flex items-center rounded-r-lg px-1 py-1 hover:bg-muted hover:text-foreground"
                              aria-label={w("More copy formats", "තවත් පිටපත් ආකෘති")}
                              aria-expanded={copyMenuTurnId === turn.id}
                              title={w("Copy formats (Formatted / Plain / LaTeX)", "පිටපත් ආකෘති")}
                            >
                              <ChevronDown className="h-3 w-3" />
                            </button>
                            {copyMenuTurnId === turn.id && (
                              <div
                                data-testid="integral-ai-copy-menu"
                                role="menu"
                                className="absolute bottom-full left-0 z-30 mb-1.5 w-48 rounded-xl border border-border bg-card p-1 text-xs shadow-lg"
                              >
                                <button
                                  type="button"
                                  role="menuitem"
                                  data-testid="copy-mode-formatted"
                                  onClick={() => void handleCopy(turn.id, turn.content, "formatted")}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-foreground hover:bg-muted"
                                >
                                  <Copy className="h-3.5 w-3.5 text-primary" />
                                  {w("Copy formatted answer", "සැකසූ පිළිතුර පිටපත්")}
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  data-testid="copy-mode-plain"
                                  onClick={() => void handleCopy(turn.id, turn.content, "plain")}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-foreground hover:bg-muted"
                                >
                                  <FileText className="h-3.5 w-3.5 text-sky-600" />
                                  {w("Copy plain text", "සාමාන්‍ය පෙළ පිටපත්")}
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  data-testid="copy-mode-latex"
                                  onClick={() => void handleCopy(turn.id, turn.content, "latex")}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-foreground hover:bg-muted"
                                >
                                  <Calculator className="h-3.5 w-3.5 text-amber-600" />
                                  {w("Copy LaTeX", "LaTeX පිටපත්")}
                                </button>
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleSaveTurn(turn.id)}
                            className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-muted ${
                              turn.saved ? "font-semibold text-amber-600 dark:text-amber-400" : "hover:text-foreground"
                            }`}
                            title={w("Save", "සුරකින්න")}
                          >
                            <Bookmark className={`h-3.5 w-3.5 ${turn.saved ? "fill-current" : ""}`} />
                            <span className="hidden sm:inline">{turn.saved ? w("Saved", "සුරැකි") : w("Save", "සුරකින්න")}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleFeedback(turn.id, "up")}
                            className={`rounded-lg p-1 hover:bg-muted ${turn.feedback === "up" ? "text-emerald-600" : ""}`}
                            aria-label={w("Helpful", "ප්‍රයෝජනවත්")}
                            title={w("Helpful", "ප්‍රයෝජනවත්")}
                          >
                            <ThumbsUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleFeedback(turn.id, "down")}
                            className={`rounded-lg p-1 hover:bg-muted ${turn.feedback === "down" ? "text-rose-600" : ""}`}
                            aria-label={w("Not helpful", "ප්‍රයෝජනවත් නැත")}
                            title={w("Not helpful", "ප්‍රයෝජනවත් නැත")}
                          >
                            <ThumbsDown className="h-3.5 w-3.5" />
                          </button>
                          {idx === turns.length - 1 && (
                            <button
                              type="button"
                              onClick={regenerateLast}
                              disabled={busy}
                              className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-muted hover:text-foreground"
                              title={w("Regenerate", "නැවත සකසන්න")}
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">{w("Regenerate", "නැවත")}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setReportTurnId(turn.id);
                              setReportReason("");
                            }}
                            className="ml-auto inline-flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-rose-500/10 hover:text-rose-600"
                            title={w("Report incorrect answer", "දෝෂයක් වාර්තා කරන්න")}
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">{w("Report", "වාර්තා")}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  )}
                </div>
              ))}

              {/* LIVE STREAMING RESPONSE WITH ORIGINAL MATHEMATICAL THINKING INDICATOR */}
              {busy && (
                <article className="ia-msg-enter flex w-full min-w-0 items-start gap-2.5">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-blue-900 font-serif text-[11px] font-bold text-white shadow-xs">
                    ∫A
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <ThinkingIndicator lang={lang} stageLabel={stageLabel} />
                    </div>
                    {streamingSteps.length > 0 && <WorkingStepsCard steps={streamingSteps} lang={lang} />}
                    {streamingText && (
                      <div className="ia-ai-msg-body prose prose-sm max-w-none text-[14px] leading-relaxed text-foreground dark:prose-invert">
                        <RichTex text={cleanStudentResponseText(streamingText)} streaming />
                      </div>
                    )}
                    {streamingDiagram && <TutorDiagram diagram={streamingDiagram} />}
                    {streamingCitations.length > 0 && (
                      <div className="flex flex-wrap gap-1 text-[11px] text-primary">
                        {streamingCitations.map((c, i) => (
                          <span key={i} className="rounded-full bg-primary/10 px-2 py-0.5">
                            {c.title}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              )}
            </div>
          </div>

          {/* Floating Scroll-to-Bottom Button when user reads earlier messages */}
          {showScrollDown && (
            <button
              type="button"
              onClick={scrollToLatest}
              aria-label={w("Scroll to latest message", "නවතම පණිවිඩයට යන්න")}
              className="absolute bottom-3 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-card/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow-lg backdrop-blur-md transition hover:border-primary hover:text-primary"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              <span>{w("Latest", "නවතම")}</span>
            </button>
          )}
        </div>

        {/* REGION 3: ALWAYS-VISIBLE ROUNDED MESSAGE COMPOSER (Dedicated bottom grid row) */}
        <div
          data-testid="integral-ai-composer-region"
          className="relative z-20 shrink-0 border-t border-border/80 bg-card/95 px-3 py-2.5 sm:px-4"
          style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}
        >
          <div className={`mx-auto w-full ${compact ? "max-w-full" : "max-w-[820px]"} space-y-2`}>
            {/* Inline Error or Report Notice */}
            {error && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-700 dark:text-rose-300">
                <span className="min-w-0 flex-1">{error}</span>
                <button type="button" onClick={() => setError("")} aria-label="Dismiss error">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {reportNotice && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-700 dark:text-emerald-300">
                <span>{reportNotice}</span>
                <button type="button" onClick={() => setReportNotice("")} aria-label="Dismiss notice">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Compact Constrained OCR Attachment Confirmation Panel (never pushes composer off-screen) */}
            {pendingAttachment && (
              <div className="max-h-44 overflow-y-auto rounded-2xl border border-primary/35 bg-background p-2.5 text-xs shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-foreground">
                    <ImageIcon className="h-3.5 w-3.5 text-primary" />
                    {w("I understood your question as:", "හඳුනාගත් ගැටලුව:")}
                    {ocrConfirmed && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        {w("Confirmed", "තහවුරුයි")}
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-1">
                    {pendingAttachment.mime.startsWith("image/") && (
                      <>
                        <button
                          type="button"
                          onClick={() => setImgRotateDeg((d) => (d + 90) % 360)}
                          className="rounded-lg border border-border p-1 hover:bg-muted"
                          title={w("Rotate", "කරකවන්න")}
                        >
                          <RotateCw className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setImgHighContrast((c) => !c)}
                          className={`rounded-lg border p-1 ${imgHighContrast ? "border-primary text-primary" : "border-border"}`}
                          title={w("Contrast", "පැහැදිලිකම")}
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => void deletePendingAttachment()}
                      className="rounded-lg border border-rose-500/30 p-1 text-rose-500 hover:bg-rose-500/10"
                      aria-label="Delete uploaded photo"
                      title={w("Remove attachment", "ඉවත් කරන්න")}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex items-start gap-2">
                  {pendingAttachment.mime.startsWith("image/") && (
                    <img
                      src={pendingAttachment.preview_url}
                      alt={pendingAttachment.filename}
                      style={{
                        transform: `rotate(${imgRotateDeg}deg)`,
                        filter: imgHighContrast ? "contrast(1.45) grayscale(1)" : undefined,
                      }}
                      className="h-14 w-14 shrink-0 rounded-lg border border-border object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <textarea
                      rows={2}
                      value={ocrDraft}
                      onChange={(e) => {
                        setOcrDraft(e.target.value);
                        setOcrConfirmed(false);
                      }}
                      placeholder={w("Verify or edit the expression...", "සමීකරණය පරීක්ෂා කර සංස්කරණය කරන්න...")}
                      className="w-full rounded-xl border border-border bg-card px-2 py-1 font-mono text-xs outline-none focus:border-primary"
                    />
                    {!ocrConfirmed && (
                      <button
                        type="button"
                        onClick={() => void confirmOcr()}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {w("Confirm expression", "තහවුරු කරන්න")}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Compact Math Symbol Keyboard (stays compact so input + send stay visible) */}
            {showKeyboard && (
              <div
                data-testid="integral-ai-math-keyboard"
                className="flex flex-wrap gap-1 rounded-xl border border-border/80 bg-background p-1.5"
              >
                {MATH_KEYS.map((k) => (
                  <button
                    key={k.label}
                    type="button"
                    onClick={() => insertMathToken(k.insert)}
                    className="rounded-lg border border-border bg-card px-2 py-1 font-mono text-[11px] font-semibold text-foreground hover:border-primary hover:text-primary"
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            )}

            {/* Active Mode / Language Compact Chips (shown only when customized) */}
            {(teachingMode !== "explain_simply" || responseLang !== "auto") && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {teachingMode !== "explain_simply" && (
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full bg-primary/12 px-2.5 py-0.5 font-semibold text-primary"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{lang === "si" ? activeModeObj.si : activeModeObj.en}</span>
                  </button>
                )}
                {responseLang !== "auto" && (
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-0.5 font-medium text-muted-foreground hover:text-foreground"
                  >
                    <span>{lang === "si" ? activeLangObj.si : activeLangObj.en}</span>
                  </button>
                )}
              </div>
            )}

            {/* Rounded Premium Conversational Input Container */}
            <div
              className="relative flex items-end gap-1.5 rounded-2xl border border-border bg-background px-2 py-1.5 shadow-xs transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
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
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void processAndUploadFile(f);
                  e.target.value = "";
                }}
              />

              {/* Compact Plus (+) Tools Popover */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setPlusMenuOpen((o) => !o);
                    setSettingsOpen(false);
                  }}
                  aria-label={w("Attachments and tools", "ඇමුණුම් සහ මෙවලම්")}
                  title={w("Attachments and tools", "ඇමුණුම් සහ මෙවලම්")}
                  aria-expanded={plusMenuOpen}
                  className={`grid h-9 w-9 place-items-center rounded-xl transition ${
                    plusMenuOpen
                      ? "bg-primary/14 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Plus className={`h-4 w-4 transition-transform ${plusMenuOpen ? "rotate-45" : ""}`} />
                </button>

                {plusMenuOpen && (
                  <div className="absolute bottom-11 left-0 z-30 w-56 rounded-2xl border border-border bg-popover p-1.5 text-xs text-popover-foreground shadow-xl">
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium hover:bg-muted"
                    >
                      <ImageIcon className="h-4 w-4 text-primary" />
                      <span>{w("Upload image or PDF", "ඡායාරූපය හෝ PDF")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium hover:bg-muted"
                    >
                      <Camera className="h-4 w-4 text-primary" />
                      <span>{w("Take photo", "ඡායාරූපයක් ගන්න")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowKeyboard((s) => !s);
                        setPlusMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium hover:bg-muted"
                    >
                      <Keyboard className="h-4 w-4 text-primary" />
                      <span>{showKeyboard ? w("Hide math keyboard", "ගණිත යතුරුපුවරුව සඟවන්න") : w("Math keyboard", "ගණිත යතුරුපුවරුව")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlusMenuOpen(false);
                        setSettingsOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium hover:bg-muted"
                    >
                      <SlidersHorizontal className="h-4 w-4 text-primary" />
                      <span>{w("Teaching mode & language", "ක්‍රමය සහ භාෂාව")}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Quick Math Keyboard Toggle (Desktop convenience) */}
              <button
                type="button"
                onClick={() => setShowKeyboard((s) => !s)}
                aria-label={w("Math keyboard", "ගණිත යතුරුපුවරුව")}
                title={w("Math keyboard", "ගණිත යතුරුපුවරුව")}
                className={`hidden h-9 w-9 shrink-0 place-items-center rounded-xl transition sm:grid ${
                  showKeyboard ? "bg-primary/14 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Keyboard className="h-4 w-4" />
              </button>

              {/* Auto-Growing Multiline Composer Input */}
              <textarea
                ref={inputRef}
                data-testid="integral-ai-input"
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onPaste={handlePaste}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendPrompt();
                  }
                }}
                placeholder={w("Ask Integral AI anything...", "Integral AI වෙතින් ඕනෑම දෙයක් අසන්න...")}
                className="min-h-[38px] max-h-[132px] min-w-0 flex-1 resize-none overflow-y-auto bg-transparent py-2 text-[14px] leading-snug text-foreground placeholder:text-muted-foreground outline-none"
              />

              {/* Send or Stop Generating Button */}
              {busy ? (
                <button
                  type="button"
                  data-testid="integral-ai-stop-btn"
                  onClick={() => void stopGenerating()}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-rose-600 text-white shadow-xs transition hover:bg-rose-700"
                  aria-label={w("Stop generating", "නවතන්න")}
                  title={w("Stop generating", "නවතන්න")}
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="integral-ai-send-btn"
                  onClick={() => void sendPrompt()}
                  disabled={!input.trim()}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-600 to-blue-800 text-white shadow-xs transition hover:opacity-95 disabled:opacity-40"
                  aria-label={w("Send message", "පණිවිඩය යවන්න")}
                  title={w("Send message", "පණිවිඩය යවන්න")}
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
          <div className="max-h-[80dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-2xl">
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
                aria-label="Close source preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="ia-ai-msg-body mt-3 rounded-xl border border-border/70 bg-background p-3 text-sm leading-relaxed">
              <RichTex text={citationPreview.content} />
            </div>
          </div>
        </div>
      )}

      {/* Report Incorrect Answer Modal */}
      {reportTurnId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-foreground">
              {w("Report incorrect answer", "වැරදි පිළිතුරක් වාර්තා කරන්න")}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {w(
                "Describe the wrong step or detail so your teacher can review it.",
                "වැරදි පියවර හෝ විස්තරය සඳහන් කරන්න. ගුරුවරයා එය සමාලෝචනය කරනු ඇත.",
              )}
            </p>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="mt-3 w-full rounded-xl border border-border bg-background p-2.5 text-xs outline-none focus:border-primary"
              placeholder={w("e.g. Missed the negative root in step 2", "උදා: 2 වන පියවරේ ඍණ මූලය මඟ හැරී ඇත")}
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
                {w("Submit report", "වාර්තා කරන්න")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
