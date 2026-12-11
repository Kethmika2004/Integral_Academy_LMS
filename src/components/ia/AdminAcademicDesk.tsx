import { useState } from "react";
import {
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Eye,
  FileText,
  Landmark,
  Play,
  Plus,
  Radio,
  Square,
  Trash2,
} from "lucide-react";
import { Wait, useData, useWords } from "./Forms";
import { MathText } from "./Tex";
import { call, type Month, type QuizQuestionItem } from "@/lib/client";

type AdminAssessmentsData = {
  quizzes: {
    id: number;
    paper_batch: number | null;
    month: number | null;
    batch_label: string;
    title: string;
    topic: string;
    difficulty: string;
    max_marks: number;
    duration_minutes: number;
    max_attempts: number;
    password_required: boolean;
    manual_start: boolean;
    teacher_started: boolean;
    closed_manually: boolean;
    archived: boolean;
    published: boolean;
    results_published: boolean;
    attempt_count: number;
    questions: QuizQuestionItem[];
  }[];
  attempts: {
    id: number;
    quiz_id: number;
    student_login: string;
    student_name: string;
    quiz_title: string;
    attempt_number: number;
    status: string;
    auto_score: number | null;
    final_score: number | null;
    max_marks: number;
    needs_manual_grading: boolean;
    receipt_code: string;
    teacher_feedback: string;
  }[];
  assignments: {
    id: number;
    month: number | null;
    paper_batch: number | null;
    batch_label: string;
    title: string;
    topic: string;
    deadline_at: string | null;
    max_marks: number;
    published: boolean;
    results_published: boolean;
    submission_count: number;
  }[];
  submissions: {
    id: number;
    assignment_id: number;
    student_login: string;
    student_name: string;
    assignment_title: string;
    status: string;
    note: string;
    file_filename: string;
    receipt_code: string;
    score: number | null;
    max_marks: number;
    feedback: string;
    results_published: boolean;
  }[];
};

type AdminTab = "quizzes" | "assignments" | "classroom" | "bank";

export function AdminAcademicDesk({ months }: { months: Month[] }) {
  const w = useWords();
  const { data, error, refresh } = useData<AdminAssessmentsData>("admin-assessments-data");
  const [tab, setTab] = useState<AdminTab>("quizzes");
  const [toast, setToast] = useState("");
  const [errMsg, setErrMsg] = useState("");

  // Quiz builder state
  const [qTitle, setQTitle] = useState("");
  const [qMonth, setQMonth] = useState("");
  const [qBatchLabel, setQBatchLabel] = useState("2027 A/L Theory");
  const [qTopic, setQTopic] = useState("Integration");
  const [qDuration, setQDuration] = useState("30");
  const [qMaxMarks, setQMaxMarks] = useState("20");
  const [qPassMarks, setQPassMarks] = useState("10");
  const [qMaxAttempts, setQMaxAttempts] = useState("1");
  const [qPasswordReq, setQPasswordReq] = useState(true);
  const [qPassword, setQPassword] = useState("CALC2027");
  const [qManualStart, setQManualStart] = useState(true);
  const [qRandomize, setQRandomize] = useState(false);
  const [qShowImm, setQShowImm] = useState(false);
  const [qInstructions, setQInstructions] = useState("Show all steps cleanly. No programmable calculators.");
  const [qPreview, setQPreview] = useState(false);
  const [questions, setQuestions] = useState<
    (QuizQuestionItem & { tolerance?: number })[]
  >([
    {
      id: "q1",
      type: "mcq_single",
      prompt: "Evaluate $\\int_0^1 3x^2\\,dx$.",
      marks: 10,
      options: ["1", "2", "3", "1/3"],
      correct_answer: "1",
    },
    {
      id: "q2",
      type: "exact_math",
      prompt: "Find the exact value of $\\int_0^{\\pi/2} \\sin(x)\\,dx$.",
      marks: 10,
      correct_answer: "1",
    },
  ]);

  // Assignment builder state
  const [aTitle, setATitle] = useState("");
  const [aMonth, setAMonth] = useState("");
  const [aBatchLabel, setABatchLabel] = useState("2027 A/L Theory");
  const [aTopic, setATopic] = useState("Mechanics");
  const [aDeadline, setADeadline] = useState("");
  const [aMaxMarks, setAMaxMarks] = useState("50");
  const [aInstructions, setAInstructions] = useState("");
  const [aCriteria, setACriteria] = useState("");
  const [aBriefB64, setABriefB64] = useState("");
  const [aBriefName, setABriefName] = useState("");

  // Classroom material & live class state
  const [cMonth, setCMonth] = useState("");
  const [resKind, setResKind] = useState<"tute" | "note">("tute");
  const [resTitle, setResTitle] = useState("");
  const [resTopic, setResTopic] = useState("");
  const [resFileB64, setResFileB64] = useState("");
  const [resFileName, setResFileName] = useState("");

  const [lcTitle, setLcTitle] = useState("");
  const [lcStarts, setLcStarts] = useState("");
  const [lcPlatform, setLcPlatform] = useState<"youtube" | "zoom" | "meet">("youtube");
  const [lcUrl, setLcUrl] = useState("");
  const [lcNotes, setLcNotes] = useState("");

  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");

  // Bank config state
  const [bankName, setBankName] = useState("Bank of Ceylon (BOC)");
  const [bankHolder, setBankHolder] = useState("Integral Academy — Yasandu Kethmika");
  const [bankAcc, setBankAcc] = useState("0089-4512-7731");
  const [bankBranch, setBankBranch] = useState("Maharagama Branch");
  const [bankInstEn, setBankInstEn] = useState("Include your Permanent Student ID as the transfer remark and upload a clear receipt image or PDF.");
  const [bankInstSi, setBankInstSi] = useState("මුදල් ගෙවීමේ සටහන ලෙස ඔබගේ ස්ථිර ශිෂ්‍ය හැඳුනුම්පත් අංකය සඳහන් කර පැහැදිලි රිසිට්පතක් උඩුගත කරන්න.");

  // Inline grading inputs
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { score: string; feedback: string }>>({});

  const flash = (msg: string) => {
    setErrMsg("");
    setToast(msg);
    window.setTimeout(() => setToast(""), 3500);
  };

  const runAction = async (fn: () => Promise<void>, okMsg: string) => {
    setErrMsg("");
    try {
      await fn();
      flash(okMsg);
      refresh();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Action failed");
    }
  };

  const addQuestion = () => {
    const n = questions.length + 1;
    setQuestions((prev) => [
      ...prev,
      {
        id: `q${n}`,
        type: "mcq_single",
        prompt: "",
        marks: 5,
        options: ["Option A", "Option B", "Option C", "Option D"],
        correct_answer: "Option A",
      },
    ]);
  };

  return (
    <section className="card mt-8 space-y-5 animate-rise">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="eyebrow">{w("Academic & Assessment Controls", "අධ්‍යයන සහ ඇගයීම් පාලනය")}</p>
          <h2 className="!my-0 text-xl">{w("Quizzes, Assignments, Classroom Materials & Bank Settings", "කෙටි පරීක්ෂණ, පැවරුම්, පන්ති සම්පත් සහ බැංකු සැකසුම්")}</h2>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          {(
            [
              ["quizzes", w("Quizzes", "කෙටි පරීක්ෂණ"), ClipboardCheck],
              ["assignments", w("Assignments", "පැවරුම්"), FileText],
              ["classroom", w("Materials & Live", "සම්පත් සහ සජීවී"), BookOpen],
              ["bank", w("Bank Settings", "බැංකු විස්තර"), Landmark],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 transition ${
                tab === id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-secondary/40 text-foreground hover:border-primary"
              }`}
            >
              <Icon className="size-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-200">
          {toast}
        </div>
      )}
      {errMsg && (
        <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2 text-xs font-bold text-destructive">
          {errMsg}
        </div>
      )}

      {!data ? (
        <Wait error={error} retry={refresh} />
      ) : (
        <>
          {/* TAB 1: QUIZZES MANAGER */}
          {tab === "quizzes" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-border bg-secondary/25 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="!my-0 text-base font-bold">{w("Create New Quiz", "නව කෙටි පරීක්ෂණයක් සාදන්න")}</h3>
                  <button
                    type="button"
                    onClick={() => setQPreview((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs font-bold hover:border-primary"
                  >
                    <Eye className="size-3.5" />
                    {qPreview ? w("Back to Editor", "සංස්කාරකයට") : w("Student Preview", "ශිෂ්‍ය පෙරදසුන")}
                  </button>
                </div>

                {qPreview ? (
                  <div className="space-y-3 rounded-2xl border border-primary/30 bg-card p-4">
                    <p className="eyebrow">{qBatchLabel} · {qDuration} min · {qMaxMarks} marks</p>
                    <h4 className="!my-0 text-lg font-bold">{qTitle || "Untitled Quiz"}</h4>
                    <p className="text-xs text-muted-foreground">{qInstructions}</p>
                    {questions.map((q, idx) => (
                      <div key={q.id} className="rounded-xl border border-border bg-secondary/30 p-3 text-sm">
                        <p className="!m-0 font-bold">Q{idx + 1} ({q.marks}m · {q.type})</p>
                        <MathText text={q.prompt || "(No prompt yet)"} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="!m-0 space-y-1 font-bold">
                        <span>{w("Quiz Title", "මාතෘකාව")}</span>
                        <input value={qTitle} onChange={(e) => setQTitle(e.target.value)} placeholder="e.g. Integration Speed Quiz 01" className="!m-0" />
                      </label>
                      <label className="!m-0 space-y-1 font-bold">
                        <span>{w("Classroom Month", "පන්ති මාසය")}</span>
                        <select value={qMonth} onChange={(e) => setQMonth(e.target.value)} className="!m-0">
                          <option value="">{w("Choose month…", "මාසය තෝරන්න…")}</option>
                          {months.map((m) => (
                            <option key={m.id} value={m.id}>{m.batch_name} · {m.name}</option>
                          ))}
                        </select>
                      </label>
                      <label className="!m-0 space-y-1 font-bold">
                        <span>{w("Group Label", "කණ්ඩායම් නම")}</span>
                        <input value={qBatchLabel} onChange={(e) => setQBatchLabel(e.target.value)} className="!m-0" />
                      </label>
                      <label className="!m-0 space-y-1 font-bold">
                        <span>{w("Topic", "විෂය ඒකකය")}</span>
                        <input value={qTopic} onChange={(e) => setQTopic(e.target.value)} className="!m-0" />
                      </label>
                      <label className="!m-0 space-y-1 font-bold">
                        <span>{w("Duration (min)", "කාලය (මිනි.)")}</span>
                        <input type="number" min={1} max={360} value={qDuration} onChange={(e) => setQDuration(e.target.value)} className="!m-0" />
                      </label>
                      <label className="!m-0 space-y-1 font-bold">
                        <span>{w("Total Marks / Pass Marks", "මුළු / සමත් ලකුණු")}</span>
                        <div className="flex gap-2">
                          <input type="number" value={qMaxMarks} onChange={(e) => setQMaxMarks(e.target.value)} className="!m-0" />
                          <input type="number" value={qPassMarks} onChange={(e) => setQPassMarks(e.target.value)} className="!m-0" />
                        </div>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-3">
                      <label className="!m-0 !inline-flex items-center gap-1.5 font-semibold">
                        <input type="checkbox" checked={qPasswordReq} onChange={(e) => setQPasswordReq(e.target.checked)} className="!m-0 !size-4" />
                        <span>{w("Password Protected", "මුරපද ආරක්ෂිත")}</span>
                      </label>
                      {qPasswordReq && (
                        <input value={qPassword} onChange={(e) => setQPassword(e.target.value)} placeholder="Quiz password" className="!m-0 !w-40" />
                      )}
                      <label className="!m-0 !inline-flex items-center gap-1.5 font-semibold">
                        <input type="checkbox" checked={qManualStart} onChange={(e) => setQManualStart(e.target.checked)} className="!m-0 !size-4" />
                        <span>{w("Manual Teacher Start", "ගුරු ආරම්භය අවශ්‍යයි")}</span>
                      </label>
                      <label className="!m-0 !inline-flex items-center gap-1.5 font-semibold">
                        <input type="checkbox" checked={qRandomize} onChange={(e) => setQRandomize(e.target.checked)} className="!m-0 !size-4" />
                        <span>{w("Randomize Order", "අහඹු අනුපිළිවෙල")}</span>
                      </label>
                      <label className="!m-0 !inline-flex items-center gap-1.5 font-semibold">
                        <input type="checkbox" checked={qShowImm} onChange={(e) => setQShowImm(e.target.checked)} className="!m-0 !size-4" />
                        <span>{w("Instant Objective Results", "ක්ෂණික ප්‍රතිඵල")}</span>
                      </label>
                    </div>

                    {/* Question Builder */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <strong className="text-foreground">{w("Questions", "ප්‍රශ්න")} ({questions.length})</strong>
                        <button type="button" onClick={addQuestion} className="inline-flex items-center gap-1 rounded-full bg-primary/12 px-3 py-1 font-bold text-primary">
                          <Plus className="size-3.5" /> {w("Add Question", "ප්‍රශ්නයක් එක් කරන්න")}
                        </button>
                      </div>
                      {questions.map((q, idx) => (
                        <div key={q.id} className="rounded-xl border border-border bg-card p-3 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-primary">Q{idx + 1}</span>
                            <select
                              value={q.type}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, type: e.target.value as QuizQuestionItem["type"] } : item)),
                                )
                              }
                              className="!m-0 !w-auto"
                            >
                              <option value="mcq_single">MCQ (Single)</option>
                              <option value="mcq_multi">MCQ (Multiple)</option>
                              <option value="true_false">True / False</option>
                              <option value="numerical">Numerical</option>
                              <option value="exact_math">Exact Math Expression</option>
                              <option value="short_text">Short Text</option>
                              <option value="structured">Structured</option>
                              <option value="handwritten">Handwritten Upload</option>
                              <option value="essay">Essay / Long Answer</option>
                            </select>
                            <input
                              type="number"
                              value={q.marks}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, marks: Number(e.target.value) || 1 } : item)),
                                )
                              }
                              className="!m-0 !w-20"
                              aria-label="Marks"
                            />
                            <button
                              type="button"
                              onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                              className="ml-auto text-destructive"
                              aria-label="Delete question"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                          <input
                            value={q.prompt}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, prompt: e.target.value } : item)),
                              )
                            }
                            placeholder="Question text (supports $LaTeX$)"
                            className="!m-0"
                          />
                          {(q.type === "mcq_single" || q.type === "mcq_multi") && (
                            <input
                              value={(q.options || []).join(" | ")}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, options: e.target.value.split("|").map((s) => s.trim()) } : item,
                                  ),
                                )
                              }
                              placeholder="Options separated by | (e.g. 1 | 2 | 3 | 4)"
                              className="!m-0"
                            />
                          )}
                          <input
                            value={String(q.correct_answer || "")}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, correct_answer: e.target.value } : item)),
                              )
                            }
                            placeholder="Server-side answer key (never exposed to students)"
                            className="!m-0 font-mono"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(async () => {
                            await call("quiz-save-full", {
                              title: qTitle,
                              month: qMonth ? Number(qMonth) : undefined,
                              batch_label: qBatchLabel,
                              topic: qTopic,
                              duration_minutes: Number(qDuration),
                              max_marks: Number(qMaxMarks),
                              pass_marks: Number(qPassMarks),
                              max_attempts: Number(qMaxAttempts),
                              password_required: qPasswordReq,
                              password: qPassword,
                              manual_start: qManualStart,
                              randomize_questions: qRandomize,
                              show_results_immediately: qShowImm,
                              instructions: qInstructions,
                              published: true,
                              questions,
                            });
                            setQTitle("");
                          }, w("Quiz created and published!", "පරීක්ෂණය සාදා ප්‍රකාශයට පත් කරන ලදී!"))
                        }
                        className="rounded-full bg-primary px-5 py-2 font-bold text-primary-foreground"
                      >
                        {w("Save & Publish Quiz", "සුරැක ප්‍රකාශයට පත් කරන්න")}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Existing Quizzes Control Table */}
              <div className="space-y-2.5">
                <h3 className="!my-0 text-base font-bold">{w("Published & Draft Quizzes", "පවතින කෙටි පරීක්ෂණ")}</h3>
                {data.quizzes.map((q) => (
                  <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/25 p-3.5 text-xs">
                    <div>
                      <p className="!m-0 font-bold text-foreground">{q.title}</p>
                      <p className="!m-0 text-muted-foreground">
                        {q.batch_label || "Quiz"} · {q.duration_minutes}m · {q.attempt_count} {w("attempts", "උත්සාහ")}
                        {q.password_required ? " · 🔒 Password" : ""}
                        {q.manual_start ? (q.teacher_started ? " · ▶ Started" : " · ⏳ Waiting start") : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {!q.teacher_started && (
                        <button
                          type="button"
                          onClick={() => void runAction(() => call("quiz-lifecycle", { quiz_id: q.id, op: "start" }), "Quiz started for students!")}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 font-bold text-white"
                        >
                          <Play className="size-3" /> {w("Start Quiz", "අරඹන්න")}
                        </button>
                      )}
                      {!q.closed_manually && (
                        <button
                          type="button"
                          onClick={() => void runAction(() => call("quiz-lifecycle", { quiz_id: q.id, op: "close" }), "Quiz closed.")}
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 font-bold"
                        >
                          <Square className="size-3" /> {w("Close", "වසන්න")}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void runAction(() => call("quiz-lifecycle", { quiz_id: q.id, op: "duplicate" }), "Quiz duplicated as draft.")}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 font-bold"
                      >
                        <Copy className="size-3" /> {w("Duplicate", "පිටපත්")}
                      </button>
                      {!q.results_published && (
                        <button
                          type="button"
                          onClick={() => void runAction(() => call("quiz-lifecycle", { quiz_id: q.id, op: "publish_results" }), "Results published to students!")}
                          className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 font-bold text-primary-foreground"
                        >
                          <CheckCircle2 className="size-3" /> {w("Publish Results", "ප්‍රතිඵල නිකුත් කරන්න")}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: ASSIGNMENTS MANAGER & GRADING */}
          {tab === "assignments" && (
            <div className="space-y-6 text-xs">
              <div className="rounded-2xl border border-border bg-secondary/25 p-4 space-y-3">
                <h3 className="!my-0 text-base font-bold">{w("Create Assignment", "නව පැවරුමක් සාදන්න")}</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input value={aTitle} onChange={(e) => setATitle(e.target.value)} placeholder="Assignment title" className="!m-0" />
                  <select value={aMonth} onChange={(e) => setAMonth(e.target.value)} className="!m-0">
                    <option value="">{w("Select month…", "මාසය තෝරන්න…")}</option>
                    {months.map((m) => (
                      <option key={m.id} value={m.id}>{m.batch_name} · {m.name}</option>
                    ))}
                  </select>
                  <input value={aBatchLabel} onChange={(e) => setABatchLabel(e.target.value)} placeholder="Group label" className="!m-0" />
                  <input value={aTopic} onChange={(e) => setATopic(e.target.value)} placeholder="Topic" className="!m-0" />
                  <input type="datetime-local" value={aDeadline} onChange={(e) => setADeadline(e.target.value)} className="!m-0" />
                  <input type="number" value={aMaxMarks} onChange={(e) => setAMaxMarks(e.target.value)} placeholder="Max marks" className="!m-0" />
                </div>
                <textarea rows={2} value={aInstructions} onChange={(e) => setAInstructions(e.target.value)} placeholder="Instructions" className="!m-0" />
                <textarea rows={2} value={aCriteria} onChange={(e) => setACriteria(e.target.value)} placeholder="Marking criteria" className="!m-0" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        setABriefB64(String(reader.result || "").split(",")[1] || "");
                        setABriefName(f.name);
                      };
                      reader.readAsDataURL(f);
                    }}
                    className="!m-0 !w-auto"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(async () => {
                        await call("assignment-save", {
                          title: aTitle,
                          month: aMonth ? Number(aMonth) : undefined,
                          batch_label: aBatchLabel,
                          topic: aTopic,
                          deadline_at: aDeadline ? new Date(aDeadline).toISOString() : undefined,
                          max_marks: Number(aMaxMarks),
                          instructions: aInstructions,
                          marking_criteria: aCriteria,
                          attachment_data: aBriefB64 || undefined,
                          attachment_filename: aBriefName || undefined,
                          published: true,
                        });
                        setATitle("");
                        setAInstructions("");
                        setABriefB64("");
                      }, "Assignment published!")
                    }
                    className="rounded-full bg-primary px-5 py-2 font-bold text-primary-foreground"
                  >
                    {w("Publish Assignment", "පැවරුම ප්‍රකාශයට පත් කරන්න")}
                  </button>
                </div>
              </div>

              {/* Submissions Grading Queue */}
              <div className="space-y-2.5">
                <h3 className="!my-0 text-base font-bold">{w("Student Assignment Submissions", "ශිෂ්‍ය පැවරුම් ඉදිරිපත් කිරීම්")}</h3>
                {data.submissions.map((s) => {
                  const key = `asg-${s.id}`;
                  const draft = gradeDrafts[key] || { score: s.score !== null ? String(s.score) : "", feedback: s.feedback || "" };
                  return (
                    <div key={s.id} className="rounded-2xl border border-border bg-secondary/25 p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <strong className="text-foreground">{s.student_name} ({s.student_login})</strong> · {s.assignment_title}
                          <span className="ml-2 font-mono text-primary">{s.receipt_code}</span>
                        </div>
                        {s.file_filename && (
                          <a href={`/api/assignment-file/submission/${s.id}`} target="_blank" rel="noreferrer" className="font-bold text-primary underline">
                            {w("Open Student PDF", "ගොනුව බලන්න")} ({s.file_filename})
                          </a>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="number"
                          placeholder={`Score / ${s.max_marks}`}
                          value={draft.score}
                          onChange={(e) => setGradeDrafts((p) => ({ ...p, [key]: { ...draft, score: e.target.value } }))}
                          className="!m-0 !w-28"
                        />
                        <input
                          type="text"
                          placeholder="Teacher feedback"
                          value={draft.feedback}
                          onChange={(e) => setGradeDrafts((p) => ({ ...p, [key]: { ...draft, feedback: e.target.value } }))}
                          className="!m-0 flex-1 min-w-[180px]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(
                              () =>
                                call("assignment-grade", {
                                  submission_id: s.id,
                                  score: Number(draft.score),
                                  feedback: draft.feedback,
                                  reason: "Teacher grading",
                                  publish_results: true,
                                }),
                              "Grade saved and published!",
                            )
                          }
                          className="rounded-full bg-emerald-600 px-4 py-1.5 font-bold text-white"
                        >
                          {w("Grade & Publish", "ලකුණු දී ප්‍රකාශ කරන්න")}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: CLASSROOM TUTES, NOTES, LIVE CLASSES & ANNOUNCEMENTS */}
          {tab === "classroom" && (
            <div className="grid gap-5 lg:grid-cols-3 text-xs">
              <div className="rounded-2xl border border-border bg-secondary/25 p-4 space-y-2.5">
                <h3 className="!my-0 flex items-center gap-1.5 text-sm font-bold"><BookOpen className="size-4 text-primary" /> {w("Upload Tute / Note PDF", "නිබන්ධනයක් / සටහනක් උඩුගත කරන්න")}</h3>
                <select value={cMonth} onChange={(e) => setCMonth(e.target.value)} className="!m-0">
                  <option value="">{w("Choose classroom month…", "මාසය තෝරන්න…")}</option>
                  {months.map((m) => (
                    <option key={m.id} value={m.id}>{m.batch_name} · {m.name}</option>
                  ))}
                </select>
                <select value={resKind} onChange={(e) => setResKind(e.target.value as "tute" | "note")} className="!m-0">
                  <option value="tute">{w("Tute / Worksheet", "නිබන්ධනය")}</option>
                  <option value="note">{w("Theory Note / Formula Sheet", "සටහන")}</option>
                </select>
                <input value={resTitle} onChange={(e) => setResTitle(e.target.value)} placeholder="Title" className="!m-0" />
                <input value={resTopic} onChange={(e) => setResTopic(e.target.value)} placeholder="Topic" className="!m-0" />
                <input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      setResFileB64(String(reader.result || "").split(",")[1] || "");
                      setResFileName(f.name);
                    };
                    reader.readAsDataURL(f);
                  }}
                  className="!m-0"
                />
                <button
                  type="button"
                  onClick={() =>
                    void runAction(async () => {
                      await call("class-resource-create", {
                        month: Number(cMonth),
                        kind: resKind,
                        title: resTitle,
                        topic: resTopic,
                        file_data: resFileB64,
                        file_filename: resFileName,
                      });
                      setResTitle("");
                      setResFileB64("");
                    }, "Material uploaded to classroom!")
                  }
                  className="w-full rounded-full bg-primary px-4 py-2 font-bold text-primary-foreground"
                >
                  {w("Upload Resource", "උඩුගත කරන්න")}
                </button>
              </div>

              <div className="rounded-2xl border border-border bg-secondary/25 p-4 space-y-2.5">
                <h3 className="!my-0 flex items-center gap-1.5 text-sm font-bold"><Radio className="size-4 text-rose-600" /> {w("Schedule Live Class", "සජීවී පන්තියක් සැලසුම් කරන්න")}</h3>
                <input value={lcTitle} onChange={(e) => setLcTitle(e.target.value)} placeholder="Live class title" className="!m-0" />
                <input type="datetime-local" value={lcStarts} onChange={(e) => setLcStarts(e.target.value)} className="!m-0" />
                <select value={lcPlatform} onChange={(e) => setLcPlatform(e.target.value as "youtube" | "zoom" | "meet")} className="!m-0">
                  <option value="youtube">YouTube Live</option>
                  <option value="zoom">Zoom</option>
                  <option value="meet">Google Meet</option>
                </select>
                <input value={lcUrl} onChange={(e) => setLcUrl(e.target.value)} placeholder="Meeting / YouTube URL" className="!m-0" />
                <input value={lcNotes} onChange={(e) => setLcNotes(e.target.value)} placeholder="Joining instructions" className="!m-0" />
                <button
                  type="button"
                  onClick={() =>
                    void runAction(async () => {
                      await call("live-class-save", {
                        month: Number(cMonth),
                        title: lcTitle,
                        starts_at: new Date(lcStarts).toISOString(),
                        platform: lcPlatform,
                        meeting_url: lcUrl,
                        joining_instructions: lcNotes,
                      });
                      setLcTitle("");
                      setLcUrl("");
                    }, "Live class scheduled!")
                  }
                  className="w-full rounded-full bg-primary px-4 py-2 font-bold text-primary-foreground"
                >
                  {w("Save Live Class", "සජීවී පන්තිය සුරකින්න")}
                </button>
              </div>

              <div className="rounded-2xl border border-border bg-secondary/25 p-4 space-y-2.5">
                <h3 className="!my-0 flex items-center gap-1.5 text-sm font-bold"><Bell className="size-4 text-warm" /> {w("Post Classroom Announcement", "පන්ති නිවේදනයක් පළ කරන්න")}</h3>
                <input value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Announcement title" className="!m-0" />
                <textarea rows={4} value={annBody} onChange={(e) => setAnnBody(e.target.value)} placeholder="Announcement details…" className="!m-0" />
                <button
                  type="button"
                  onClick={() =>
                    void runAction(async () => {
                      await call("class-announcement-create", {
                        month: Number(cMonth),
                        title: annTitle,
                        body: annBody,
                        pinned: true,
                      });
                      setAnnTitle("");
                      setAnnBody("");
                    }, "Classroom announcement posted!")
                  }
                  className="w-full rounded-full bg-primary px-4 py-2 font-bold text-primary-foreground"
                >
                  {w("Publish Announcement", "නිවේදනය පළ කරන්න")}
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: BANK PAYMENT SETTINGS */}
          {tab === "bank" && (
            <div className="max-w-xl space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="!m-0 space-y-1 font-bold">
                  <span>{w("Bank Name", "බැංකුව")}</span>
                  <input value={bankName} onChange={(e) => setBankName(e.target.value)} className="!m-0" />
                </label>
                <label className="!m-0 space-y-1 font-bold">
                  <span>{w("Branch", "ශාඛාව")}</span>
                  <input value={bankBranch} onChange={(e) => setBankBranch(e.target.value)} className="!m-0" />
                </label>
                <label className="!m-0 space-y-1 font-bold">
                  <span>{w("Account Holder", "ගිණුම් හිමියා")}</span>
                  <input value={bankHolder} onChange={(e) => setBankHolder(e.target.value)} className="!m-0" />
                </label>
                <label className="!m-0 space-y-1 font-bold">
                  <span>{w("Account Number", "ගිණුම් අංකය")}</span>
                  <input value={bankAcc} onChange={(e) => setBankAcc(e.target.value)} className="!m-0 font-mono" />
                </label>
              </div>
              <label className="!m-0 space-y-1 font-bold">
                <span>{w("Transfer Instructions (EN)", "උපදෙස් (EN)")}</span>
                <textarea rows={2} value={bankInstEn} onChange={(e) => setBankInstEn(e.target.value)} className="!m-0" />
              </label>
              <label className="!m-0 space-y-1 font-bold">
                <span>{w("Transfer Instructions (SI)", "උපදෙස් (SI)")}</span>
                <textarea rows={2} value={bankInstSi} onChange={(e) => setBankInstSi(e.target.value)} className="!m-0" />
              </label>
              <button
                type="button"
                onClick={() =>
                  void runAction(
                    () =>
                      call("bank-config-save", {
                        bank_name: bankName,
                        account_holder: bankHolder,
                        account_number: bankAcc,
                        branch: bankBranch,
                        instructions_en: bankInstEn,
                        instructions_si: bankInstSi,
                      }),
                    "Bank transfer details updated!",
                  )
                }
                className="rounded-full bg-primary px-5 py-2 font-bold text-primary-foreground"
              >
                {w("Save Bank Details", "බැංකු විස්තර සුරකින්න")}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
