import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  KeyRound,
  Lock,
  Play,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { protect } from "@/lib/access";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { Wait, useData, useWords } from "@/components/ia/Forms";
import { QuizExamInterface } from "@/components/ia/QuizExamInterface";
import {
  call,
  type AssessmentsDashboardData,
  type AssignmentDashboardItem,
  type QuizDashboardItem,
} from "@/lib/client";

export const Route = createFileRoute("/assessments")({
  beforeLoad: protect("student"),
  component: AssessmentsPage,
});

function formatColombo(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function statusPill(status: string, w: (e: string, s: string) => string) {
  switch (status) {
    case "available":
      return { label: w("Available", "විවෘතයි"), cls: "bg-primary/15 text-primary border-primary/35" };
    case "in_progress":
      return { label: w("In Progress", "ක්‍රියාත්මකයි"), cls: "bg-amber-500/18 text-amber-800 dark:text-amber-300 border-amber-500/40" };
    case "submitted":
      return { label: w("Submitted", "ඉදිරිපත් කළා"), cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35" };
    case "graded":
      return { label: w("Graded", "ලකුණු දී ඇත"), cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40" };
    case "waiting_teacher":
      return { label: w("Waiting for teacher to start", "ගුරුවරයා ආරම්භ කරන තෙක් රැඳී සිටින්න"), cls: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35" };
    case "upcoming":
      return { label: w("Upcoming", "ඉදිරියට"), cls: "bg-secondary text-foreground border-border" };
    default:
      return { label: w("Overdue / Closed", "කාලය අවසන්"), cls: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35" };
  }
}

function AssessmentsPage() {
  const w = useWords();
  const { data, error, refresh } = useData<AssessmentsDashboardData>("assessments-dashboard");
  const [sectionTab, setSectionTab] = useState<"quizzes" | "assignments">(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "assignments") {
      return "assignments";
    }
    return "quizzes";
  });
  const [selectedGroup, setSelectedGroup] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Active exam attempt view
  const [activeAttemptId, setActiveAttemptId] = useState<number | null>(null);

  // Password + Instructions start modal
  const [startQuiz, setStartQuiz] = useState<QuizDashboardItem | null>(null);
  const [pwInput, setPwInput] = useState("");
  const [pwVerified, setPwVerified] = useState<{
    duration_minutes: number;
    question_count: number;
    max_marks: number;
    pass_marks: number;
    instructions: string;
    attempt_number: number;
  } | null>(null);
  const [pwError, setPwError] = useState("");
  const [pwBusy, setPwBusy] = useState(false);

  // Assignment submit modal
  const [openAsg, setOpenAsg] = useState<AssignmentDashboardItem | null>(null);
  const [asgNote, setAsgNote] = useState("");
  const [asgFile, setAsgFile] = useState<{ name: string; dataUrl: string; size: number } | null>(null);
  const [asgBusy, setAsgBusy] = useState(false);
  const [asgMsg, setAsgMsg] = useState("");
  const [asgErr, setAsgErr] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setStartQuiz(null);
        setOpenAsg(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filteredQuizzes = useMemo(() => {
    if (!data) return [];
    return data.quizzes.filter((q) => {
      if (selectedGroup !== "all" && q.group_label !== selectedGroup) return false;
      if (statusFilter !== "all" && q.status !== statusFilter) return false;
      return true;
    });
  }, [data, selectedGroup, statusFilter]);

  const filteredAssignments = useMemo(() => {
    if (!data) return [];
    return data.assignments.filter((a) => {
      if (selectedGroup !== "all" && a.group_label !== selectedGroup) return false;
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      return true;
    });
  }, [data, selectedGroup, statusFilter]);

  const beginStartFlow = async (q: QuizDashboardItem) => {
    if (q.active_attempt_id) {
      setActiveAttemptId(q.active_attempt_id);
      return;
    }
    setStartQuiz(q);
    setPwInput("");
    setPwError("");
    setPwVerified(null);
    if (!q.password_required) {
      setPwBusy(true);
      try {
        const res = await call<{
          ok: boolean;
          quiz: {
            duration_minutes: number;
            question_count: number;
            max_marks: number;
            pass_marks: number;
            instructions: string;
            attempt_number: number;
          };
        }>("quiz-verify-password", { quiz_id: q.id });
        setPwVerified(res.quiz);
      } catch (e) {
        setPwError(e instanceof Error ? e.message : "denied");
      } finally {
        setPwBusy(false);
      }
    }
  };

  const verifyQuizPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startQuiz || pwBusy) return;
    setPwBusy(true);
    setPwError("");
    try {
      const res = await call<{
        ok: boolean;
        quiz: {
          duration_minutes: number;
          question_count: number;
          max_marks: number;
          pass_marks: number;
          instructions: string;
          attempt_number: number;
        };
      }>("quiz-verify-password", { quiz_id: startQuiz.id, password: pwInput.trim() });
      setPwVerified(res.quiz);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setPwError(
        msg === "wrong_password"
          ? w("Incorrect quiz password. Please check with your teacher.", "වැරදි මුරපදයකි. කරුණාකර ගුරුවරයාගෙන් තහවුරු කරගන්න.")
          : msg === "rate_limit"
            ? w("Too many password attempts. Please wait a few minutes.", "වැරදි උත්සාහයන් වැඩිය. මිනිත්තු කිහිපයක් රැඳී සිටින්න.")
            : w("Unable to verify quiz access right now.", "පරීක්ෂණ ප්‍රවේශය තහවුරු කිරීමට නොහැක."),
      );
    } finally {
      setPwBusy(false);
    }
  };

  const confirmAndLaunchAttempt = async () => {
    if (!startQuiz || pwBusy) return;
    setPwBusy(true);
    setPwError("");
    try {
      const res = await call<{ ok: boolean; attempt_id: number }>("quiz-attempt-start", {
        quiz_id: startQuiz.id,
        password: pwInput.trim(),
      });
      setStartQuiz(null);
      setActiveAttemptId(res.attempt_id);
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "failed");
    } finally {
      setPwBusy(false);
    }
  };

  const submitAssignment = async (mode: "draft" | "submitted") => {
    if (!openAsg || asgBusy) return;
    setAsgBusy(true);
    setAsgErr("");
    setAsgMsg("");
    try {
      const res = await call<{ ok: boolean; submission: { receipt_code: string } }>("assignment-submit", {
        assignment_id: openAsg.id,
        mode,
        note: asgNote.trim(),
        file_data: asgFile ? asgFile.dataUrl.split(",")[1] : undefined,
        file_filename: asgFile?.name,
      });
      setAsgMsg(
        mode === "draft"
          ? w("Draft saved.", "කෙටුම්පත සුරකින ලදී.")
          : `${w("Assignment submitted! Receipt:", "පැවරුම ඉදිරිපත් කරන ලදී! කුවිතාන්සිය:")} ${res.submission.receipt_code}`,
      );
      refresh();
    } catch (err) {
      setAsgErr(err instanceof Error ? err.message : w("Upload failed.", "උඩුගත කිරීම අසාර්ථක විය."));
    } finally {
      setAsgBusy(false);
    }
  };

  return (
    <DemoLayout area="student">
      {activeAttemptId ? (
        <QuizExamInterface
          attemptId={activeAttemptId}
          onExit={() => {
            setActiveAttemptId(null);
            refresh();
          }}
        />
      ) : (
        <div className="space-y-6 animate-rise">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">{w("Timed Assessments & Coursework", "කාල සීමිත පරීක්ෂණ සහ පැවරුම්")}</p>
              <h1 className="!my-0 !text-[clamp(1.75rem,3vw,2.45rem)] tracking-tight">
                {w("Quizzes & Assignments", "කෙටි පරීක්ෂණ සහ පැවරුම්")}
              </h1>
              <p className="!mt-1 max-w-2xl text-sm text-muted-foreground">
                {w(
                  "Complete password-protected timed quizzes, submit handwritten assignments, and track your published assessment grades.",
                  "මුරපද ආරක්ෂිත කාල සීමිත පරීක්ෂණ සම්පූර්ණ කරන්න, අතින් ලියූ පැවරුම් ඉදිරිපත් කරන්න, සහ ප්‍රතිඵල බලන්න.",
                )}
              </p>
            </div>

            <div className="inline-flex rounded-full border border-border bg-card p-1 text-xs font-bold shadow-xs">
              <button
                type="button"
                onClick={() => setSectionTab("quizzes")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 transition ${
                  sectionTab === "quizzes" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <ClipboardCheck className="size-3.5" />
                {w("Quizzes", "කෙටි පරීක්ෂණ")} ({data?.quizzes.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setSectionTab("assignments")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 transition ${
                  sectionTab === "assignments" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <FileText className="size-3.5" />
                {w("Assignments", "පැවරුම්")} ({data?.assignments.length || 0})
              </button>
            </div>
          </div>

          {!data ? (
            <Wait error={error} retry={refresh} />
          ) : (
            <div className="space-y-5">
              {/* Group + Status Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedGroup("all")}
                    className={`rounded-full border px-3.5 py-1 text-xs font-bold ${
                      selectedGroup === "all"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:border-primary"
                    }`}
                  >
                    {w("All Eligible Batches", "සියලු කණ්ඩායම්")}
                  </button>
                  {data.groups.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setSelectedGroup(g)}
                      className={`rounded-full border px-3.5 py-1 text-xs font-bold ${
                        selectedGroup === g
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-foreground hover:border-primary"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label={w("Filter by status", "තත්ත්වය අනුව පෙරන්න")}
                  className="!m-0 !w-auto !rounded-full !px-3.5 !py-1.5 !text-xs font-semibold"
                >
                  <option value="all">{w("All Statuses", "සියලු තත්ත්ව")}</option>
                  <option value="available">{w("Available", "විවෘත")}</option>
                  <option value="upcoming">{w("Upcoming", "ඉදිරියට")}</option>
                  <option value="in_progress">{w("In Progress", "ක්‍රියාත්මක")}</option>
                  <option value="submitted">{w("Submitted", "ඉදිරිපත් කළ")}</option>
                  <option value="graded">{w("Graded", "ලකුණු දුන්")}</option>
                  <option value="overdue">{w("Overdue", "කාලය ඉකුත්")}</option>
                </select>
              </div>

              {/* QUIZZES LIST */}
              {sectionTab === "quizzes" && (
                !filteredQuizzes.length ? (
                  <div className="card py-12 text-center space-y-2">
                    <ClipboardCheck className="mx-auto size-9 text-primary/70" />
                    <h3 className="!m-0 text-lg font-bold">{w("No quizzes available in this view", "මෙම කොටසේ කෙටි පරීක්ෂණ නොමැත")}</h3>
                    <p className="text-sm text-muted-foreground">
                      {w("Authorized quizzes for your enrolled classes and paper batches appear here.", "ඔබ ලියාපදිංචි පන්ති සඳහා අනුමත කෙටි පරීක්ෂණ මෙහි දිස්වේ.")}
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-5 md:grid-cols-2">
                    {filteredQuizzes.map((q) => {
                      const pill = statusPill(q.status, w);
                      return (
                        <article key={q.id} className="card flex flex-col justify-between gap-4 transition hover:border-primary/45 hover:shadow-lg">
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-full bg-primary/12 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-primary">
                                {q.group_label}
                              </span>
                              <span className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${pill.cls}`}>
                                {pill.label}
                              </span>
                            </div>
                            <div>
                              <h3 className="!my-0 text-lg font-bold text-foreground">{q.title}</h3>
                              {q.description && <p className="!m-0 mt-1 text-xs text-muted-foreground">{q.description}</p>}
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                              {q.topic && <span className="font-semibold text-foreground">{q.topic}</span>}
                              <span>{q.question_count} {w("questions", "ප්‍රශ්න")}</span>
                              <span>{q.max_marks} {w("marks", "ලකුණු")}</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                                <Clock className="size-3.5 text-primary" /> {q.duration_minutes} min
                              </span>
                              <span>{w("Attempts:", "උත්සාහයන්:")} {q.attempts_used}/{q.max_attempts}</span>
                            </div>
                            <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                              {q.password_required && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 font-semibold text-amber-800 dark:text-amber-300">
                                  <KeyRound className="size-3" /> {w("Password Protected", "මුරපද ආරක්ෂිතයි")}
                                </span>
                              )}
                              {q.opens_at && <span>{w("Opens:", "විවෘත:")} {formatColombo(q.opens_at)}</span>}
                              {q.closes_at && <span>{w("Closes:", "අවසන්:")} {formatColombo(q.closes_at)}</span>}
                            </div>

                            {q.latest_attempt && (
                              <div className="rounded-xl border border-border bg-secondary/40 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono font-bold text-foreground">
                                  {q.latest_attempt.receipt_code || `#${q.latest_attempt.attempt_number}`}
                                </span>
                                {q.latest_attempt.score !== null ? (
                                  <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                                    {q.latest_attempt.score} / {q.max_marks}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">{w("Awaiting grade release", "ලකුණු නිකුත් වීමට නියමිතයි")}</span>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2 pt-1">
                            {q.status === "in_progress" && q.active_attempt_id ? (
                              <button
                                type="button"
                                onClick={() => setActiveAttemptId(q.active_attempt_id)}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-warm px-4 py-2.5 text-xs font-bold text-warm-foreground"
                              >
                                <Play className="size-3.5" />
                                {w("Resume Attempt", "උත්සාහය දිගටම කරන්න")}
                              </button>
                            ) : q.status === "available" ? (
                              <button
                                type="button"
                                onClick={() => void beginStartFlow(q)}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-90"
                              >
                                {q.password_required ? <KeyRound className="size-3.5" /> : <Play className="size-3.5" />}
                                {w("Start Quiz", "පරීක්ෂණය අරඹන්න")}
                              </button>
                            ) : q.status === "waiting_teacher" ? (
                              <div className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                                <Clock className="size-3.5" />
                                {w("Waiting for teacher to start the quiz", "ගුරුවරයා පරීක්ෂණය ආරම්භ කරන තෙක් රැඳී සිටින්න")}
                              </div>
                            ) : q.latest_attempt && q.allow_review ? (
                              <button
                                type="button"
                                onClick={() => setActiveAttemptId(q.latest_attempt!.id)}
                                className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border bg-secondary px-4 py-2.5 text-xs font-bold text-foreground hover:border-primary"
                              >
                                <ShieldCheck className="size-3.5 text-primary" />
                                {w("View Receipt & Review", "කුවිතාන්සිය සහ සමාලෝචනය")}
                              </button>
                            ) : (
                              <div className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border bg-secondary/50 px-4 py-2.5 text-xs font-bold text-muted-foreground">
                                <Lock className="size-3.5" />
                                {pill.label}
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )
              )}

              {/* ASSIGNMENTS LIST */}
              {sectionTab === "assignments" && (
                !filteredAssignments.length ? (
                  <div className="card py-12 text-center space-y-2">
                    <FileText className="mx-auto size-9 text-primary/70" />
                    <h3 className="!m-0 text-lg font-bold">{w("No assignments in this view", "මෙම කොටසේ පැවරුම් නොමැත")}</h3>
                    <p className="text-sm text-muted-foreground">
                      {w("Assignments for your enrolled classes and paper batches appear here.", "ඔබ ලියාපදිංචි පන්තිවල පැවරුම් මෙහි දිස්වේ.")}
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-5 md:grid-cols-2">
                    {filteredAssignments.map((a) => {
                      const pill = statusPill(a.status, w);
                      return (
                        <article key={a.id} className="card flex flex-col justify-between gap-4">
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-full bg-primary/12 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-primary">
                                {a.group_label}
                              </span>
                              <span className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${pill.cls}`}>
                                {pill.label}
                              </span>
                            </div>
                            <h3 className="!my-0 text-lg font-bold text-foreground">{a.title}</h3>
                            {a.description && <p className="!m-0 text-xs text-muted-foreground">{a.description}</p>}
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                              <span>{a.max_marks} {w("marks", "ලකුණු")}</span>
                              <span>{w("Deadline:", "අවසන් දිනය:")} {formatColombo(a.deadline_at)}</span>
                              <span>{w("Types:", "ගොනු:")} {a.allowed_types.toUpperCase()} (≤{a.max_file_mb} MB)</span>
                            </div>

                            {a.has_attachment && (
                              <a
                                href={`/api/assignment-file/brief/${a.id}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                              >
                                <Download className="size-3.5" />
                                {a.attachment_filename || w("Download Assignment Brief", "පැවරුම් විස්තරය බාගන්න")}
                              </a>
                            )}

                            {a.submission && (
                              <div className="rounded-xl border border-border bg-secondary/40 p-3 text-xs space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono font-bold text-foreground">
                                    {a.submission.receipt_code || w("Draft saved", "කෙටුම්පත")}
                                  </span>
                                  {a.submission.score !== null ? (
                                    <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                                      {a.submission.score} / {a.max_marks}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">{a.submission.status}</span>
                                  )}
                                </div>
                                {a.submission.feedback && (
                                  <p className="!m-0 text-foreground">
                                    <strong>{w("Feedback:", "ප්‍රතිචාරය:")}</strong> {a.submission.feedback}
                                  </p>
                                )}
                                {a.submission.has_corrected_file && (
                                  <a
                                    href={`/api/assignment-file/corrected/${a.submission.id}?download=1`}
                                    className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline dark:text-emerald-300"
                                  >
                                    <Download className="size-3.5" />
                                    {w("Download Corrected Script", "නිවැරදි කළ පිටපත බාගන්න")}
                                  </a>
                                )}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setOpenAsg(a);
                              setAsgNote(a.submission?.note || "");
                              setAsgFile(null);
                              setAsgMsg("");
                              setAsgErr("");
                            }}
                            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:opacity-90"
                          >
                            <Upload className="size-3.5" />
                            {a.submission?.status === "submitted"
                              ? w("View / Update Submission", "ඉදිරිපත් කිරීම බලන්න / යාවත්කාලීන කරන්න")
                              : w("Open & Submit Assignment", "පැවරුම විවෘත කර ඉදිරිපත් කරන්න")}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          )}
        </div>
      )}

      {/* PASSWORD + INSTRUCTIONS CONFIRMATION MODAL */}
      {startQuiz && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#010528]/65 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="!m-0 text-[11px] font-bold uppercase tracking-wider text-primary">
                  {startQuiz.group_label}
                </p>
                <h3 className="!m-0 text-xl font-bold text-foreground">{startQuiz.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setStartQuiz(null)}
                aria-label={w("Close", "වසන්න")}
                className="grid size-8 place-items-center rounded-full border border-border text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            {pwError && (
              <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs font-semibold text-destructive">
                {pwError}
              </div>
            )}

            {!pwVerified ? (
              <form onSubmit={(e) => void verifyQuizPassword(e)} className="space-y-4">
                <p className="!m-0 text-sm text-muted-foreground">
                  {w(
                    "Enter the assessment password provided by your teacher to view the instructions and begin.",
                    "උපදෙස් බැලීමට සහ ආරම්භ කිරීමට ගුරුවරයා ලබා දුන් මුරපදය ඇතුළත් කරන්න.",
                  )}
                </p>
                <label className="!m-0 space-y-1.5 text-xs font-bold">
                  <span>{w("Quiz Password", "පරීක්ෂණ මුරපදය")}</span>
                  <input
                    type="password"
                    required
                    autoFocus
                    value={pwInput}
                    onChange={(e) => setPwInput(e.target.value)}
                    placeholder={w("Enter teacher password…", "මුරපදය ඇතුළත් කරන්න…")}
                    className="!m-0"
                  />
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setStartQuiz(null)}
                    className="rounded-full border border-border px-4 py-2 text-xs font-bold"
                  >
                    {w("Cancel", "අවලංගු කරන්න")}
                  </button>
                  <button
                    type="submit"
                    disabled={pwBusy}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground"
                  >
                    <KeyRound className="size-3.5" />
                    {pwBusy ? w("Verifying…", "තහවුරු කරමින්…") : w("Verify Password", "මුරපදය තහවුරු කරන්න")}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2 rounded-2xl border border-border bg-secondary/40 p-3 text-center text-xs">
                  <div>
                    <span className="text-muted-foreground">{w("Duration", "කාලය")}</span>
                    <p className="!m-0 font-mono text-base font-extrabold text-primary">{pwVerified.duration_minutes}m</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">{w("Questions", "ප්‍රශ්න")}</span>
                    <p className="!m-0 font-mono text-base font-extrabold text-foreground">{pwVerified.question_count}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">{w("Total Marks", "මුළු ලකුණු")}</span>
                    <p className="!m-0 font-mono text-base font-extrabold text-foreground">{pwVerified.max_marks}</p>
                  </div>
                </div>
                {pwVerified.instructions && (
                  <div className="rounded-2xl border border-border bg-secondary/25 p-3.5 text-xs whitespace-pre-wrap text-foreground">
                    {pwVerified.instructions}
                  </div>
                )}
                <p className="!m-0 text-xs text-muted-foreground">
                  {w(
                    "Your official server-controlled timer starts only when you click Start Attempt below.",
                    "පහත 'උත්සාහය අරඹන්න' ක්ලික් කළ පසු පමණක් නිල කාල ගණනය ආරම්භ වේ.",
                  )}
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setStartQuiz(null)}
                    className="rounded-full border border-border px-4 py-2 text-xs font-bold"
                  >
                    {w("Cancel", "අවලංගු කරන්න")}
                  </button>
                  <button
                    type="button"
                    disabled={pwBusy}
                    onClick={() => void confirmAndLaunchAttempt()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="size-3.5" />
                    {pwBusy ? w("Starting…", "අරඹමින්…") : w("Confirm & Start Attempt", "තහවුරු කර අරඹන්න")}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ASSIGNMENT SUBMISSION MODAL */}
      {openAsg && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#010528]/65 p-4 backdrop-blur-sm"
        >
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl">
            <div className="flex items-start justify-between border-b border-border bg-secondary/40 px-5 py-4">
              <div>
                <p className="!m-0 text-[11px] font-bold uppercase tracking-wider text-primary">{openAsg.group_label}</p>
                <h3 className="!m-0 text-lg font-bold text-foreground">{openAsg.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setOpenAsg(null)}
                aria-label={w("Close", "වසන්න")}
                className="grid size-8 place-items-center rounded-full border border-border bg-card"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {asgErr && (
                <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2 font-semibold text-destructive">
                  {asgErr}
                </div>
              )}
              {asgMsg && (
                <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-3.5 py-2 font-semibold text-emerald-800 dark:text-emerald-200">
                  {asgMsg}
                </div>
              )}

              {openAsg.instructions && (
                <div className="rounded-2xl border border-border bg-secondary/35 p-3.5 space-y-1">
                  <p className="!m-0 font-bold uppercase tracking-wider text-muted-foreground">{w("Instructions", "උපදෙස්")}</p>
                  <p className="!m-0 whitespace-pre-wrap text-foreground">{openAsg.instructions}</p>
                </div>
              )}
              {openAsg.marking_criteria && (
                <div className="rounded-2xl border border-border bg-secondary/25 p-3.5 space-y-1">
                  <p className="!m-0 font-bold uppercase tracking-wider text-muted-foreground">{w("Marking Criteria", "ලකුණු දීමේ නිර්ණායක")}</p>
                  <p className="!m-0 whitespace-pre-wrap text-foreground">{openAsg.marking_criteria}</p>
                </div>
              )}

              <label className="!m-0 space-y-1.5 font-bold">
                <span>{w("Submission Notes / Comments", "සටහන් / අදහස්")}</span>
                <textarea
                  rows={3}
                  value={asgNote}
                  onChange={(e) => setAsgNote(e.target.value)}
                  placeholder={w("Add any notes about your handwritten solution…", "ඔබගේ විසඳුම පිළිබඳ සටහනක් එක් කරන්න…")}
                  className="!m-0"
                />
              </label>

              <div className="space-y-2">
                <span className="font-bold text-foreground">
                  {w("Attach Handwritten PDF or Photo", "අතින් ලියූ PDF හෝ ඡායාරූපය අමුණන්න")} (≤ {openAsg.max_file_mb} MB)
                </span>
                <label className="!m-0 !flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-secondary/30 p-5 text-center hover:border-primary">
                  <Upload className="size-6 text-primary" />
                  <span className="font-semibold text-foreground">
                    {asgFile
                      ? `${asgFile.name} (${(asgFile.size / 1024).toFixed(1)} KB)`
                      : openAsg.submission?.file_filename
                        ? `${w("Current file:", "වත්මන් ගොනුව:")} ${openAsg.submission.file_filename} — ${w("Click to replace", "වෙනස් කිරීමට ක්ලික් කරන්න")}`
                        : w("Click to select PDF, PNG, or JPEG", "PDF, PNG හෝ JPEG ගොනුවක් තෝරන්න")}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    className="!hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => setAsgFile({ name: f.name, dataUrl: String(reader.result || ""), size: f.size });
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-secondary/30 px-5 py-3.5">
              <button
                type="button"
                disabled={asgBusy}
                onClick={() => void submitAssignment("draft")}
                className="rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground hover:border-primary"
              >
                {w("Save Draft", "කෙටුම්පත සුරකින්න")}
              </button>
              <button
                type="button"
                disabled={asgBusy}
                onClick={() => void submitAssignment("submitted")}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="size-3.5" />
                {asgBusy ? w("Uploading…", "උඩුගත කරමින්…") : w("Submit Assignment", "පැවරුම ඉදිරිපත් කරන්න")}
              </button>
            </div>
          </div>
        </div>
      )}
    </DemoLayout>
  );
}
