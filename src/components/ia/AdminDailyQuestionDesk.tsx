import { useEffect, useState } from "react";
import { CalendarDays, Sparkles } from "lucide-react";
import {
  call,
  type AdminDailyQuestionRow,
  type AdminDailyQuestionsData,
} from "@/lib/client";
import { useWords } from "./Forms";

export function AdminDailyQuestionDesk() {
  const w = useWords();
  const [data, setData] = useState<AdminDailyQuestionsData | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [scheduledDate, setScheduledDate] = useState("");
  const [topic, setTopic] = useState("Integration");
  const [difficulty, setDifficulty] = useState<"foundation" | "standard" | "challenge">("challenge");
  const [promptEn, setPromptEn] = useState("");
  const [promptSi, setPromptSi] = useState("");
  const [equationLatex, setEquationLatex] = useState("");
  const [hintEn, setHintEn] = useState("");
  const [hintSi, setHintSi] = useState("");
  const [answerKey, setAnswerKey] = useState("");
  const [solutionEn, setSolutionEn] = useState("");
  const [solutionSi, setSolutionSi] = useState("");
  const [solutionReleased, setSolutionReleased] = useState(false);

  async function load() {
    setError("");
    try {
      const res = await call<AdminDailyQuestionsData>("admin-daily-questions");
      setData(res);
      if (!scheduledDate && res.today_colombo) setScheduledDate(res.today_colombo);
    } catch {
      setError(w("Could not load daily questions.", "දෛනික ගැටලු පූරණය කළ නොහැකි විය."));
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function loadIntoEditor(q: AdminDailyQuestionRow) {
    setScheduledDate(q.scheduled_date);
    setTopic(q.topic);
    setDifficulty(q.difficulty);
    setPromptEn(q.prompt_en);
    setPromptSi(q.prompt_si);
    setEquationLatex(q.equation_latex);
    setHintEn(q.hint_en);
    setHintSi(q.hint_si);
    setAnswerKey(q.answer_key);
    setSolutionEn(q.solution_en);
    setSolutionSi(q.solution_si);
    setSolutionReleased(q.solution_released);
    setNotice(
      w(
        `Loaded ${q.scheduled_date}. Editing wording preserves all existing student attempts and ticks.`,
        `${q.scheduled_date} පූරණය විය. පෙළ සංස්කරණය කිරීමෙන් සිසුන්ගේ පවතින උත්සාහයන් සහ කොළ සලකුණු මැකී නොයයි.`,
      ),
    );
  }

  async function saveQuestion(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await call("admin-daily-question-save", {
        scheduled_date: scheduledDate,
        status: "published",
        topic,
        difficulty,
        prompt_en: promptEn,
        prompt_si: promptSi,
        equation_latex: equationLatex,
        hint_en: hintEn,
        hint_si: hintSi,
        answer_key: answerKey,
        solution_en: solutionEn,
        solution_si: solutionSi,
        solution_released: solutionReleased,
      });
      setNotice(
        w(
          `Saved Question of the Day for ${scheduledDate}. Answer key stays strictly server-side.`,
          `${scheduledDate} සඳහා අද දවසේ ගැටලුව සුරැකුවා. පිළිතුරු යතුර සේවාදායකයේ පමණක් ආරක්ෂිතව පවතී.`,
        ),
      );
      await load();
    } catch {
      setError(
        w(
          "Could not save. Check the date, English prompt, and that the server-side answer key is a valid exact math expression (e.g. ln(2)/4).",
          "සුරැකීම අසාර්ථක විය. දිනය, ප්‍රශ්නය සහ වලංගු ගණිත පිළිතුරු යතුර (උදා: ln(2)/4) පරීක්ෂා කරන්න.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(id: number, status: "published" | "archived") {
    setBusy(true);
    setError("");
    try {
      await call("admin-daily-question-status", { id, status });
      setNotice(
        status === "archived"
          ? w("Archived question. Already-earned ticks remain preserved.", "ගැටලුව සංරක්ෂණය කළා. දිනාගත් කොළ සලකුණු සුරැකේ.")
          : w("Published question.", "ගැටලුව ප්‍රකාශයට පත් කළා."),
      );
      await load();
    } catch {
      setError(w("Could not update status.", "තත්ත්වය යාවත්කාලීන කළ නොහැකි විය."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded-xl border border-border bg-secondary/25 p-3">
      <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-foreground">
        <Sparkles className="size-3.5 text-warm" aria-hidden="true" />
        <span>
          {w(
            "Question of the Day & Monthly Badge Schedule (Asia/Colombo)",
            "අද දවසේ ගැටලුව සහ මාසික පදක්කම් කාලසටහන (Asia/Colombo)",
          )}
        </span>
      </summary>

      <div className="mt-3 space-y-3">
        <p className="text-xs text-muted-foreground">
          {w(
            "One authoritative Question of the Day powers the public homepage hero, student home calendar, and mobile app. Answer keys and unreleased solutions remain strictly server-side.",
            "මුල් පිටුව, ශිෂ්‍ය දින දර්ශනය සහ ජංගම යෙදුම එකම අද දවසේ ගැටලුව භාවිත කරයි. පිළිතුරු යතුරු සේවාදායකයේ පමණක් ආරක්ෂිතව පවතී.",
          )}
        </p>

        <form onSubmit={saveQuestion} className="space-y-2 rounded-lg border border-border bg-card p-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <label>
              {w("Colombo date", "ශ්‍රී ලංකා දිනය")}
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
              />
            </label>
            <label>
              {w("Topic", "මාතෘකාව")}
              <input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={80} />
            </label>
            <label>
              {w("Difficulty", "අපහසුතාව")}
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as "foundation" | "standard" | "challenge")
                }
              >
                <option value="foundation">{w("Foundation", "මූලික")}</option>
                <option value="standard">{w("Standard", "සාමාන්‍ය")}</option>
                <option value="challenge">{w("Challenge", "අභියෝගාත්මක")}</option>
              </select>
            </label>
          </div>
          <label>
            {w("Instruction (EN)", "උපදෙස (EN)")}
            <input
              required
              value={promptEn}
              onChange={(e) => setPromptEn(e.target.value)}
              placeholder="Without using a calculator, find the exact value of the integral."
            />
          </label>
          <label>
            {w("Instruction (සිං)", "උපදෙස (සිං)")}
            <input
              value={promptSi}
              onChange={(e) => setPromptSi(e.target.value)}
              placeholder="ගණක යන්ත්‍රයක් භාවිත නොකර පහත අනුකලයේ නිවැරදි අගය සොයන්න."
            />
          </label>
          <label>
            {w("LaTeX Equation (focal point)", "LaTeX සමීකරණය")}
            <input
              value={equationLatex}
              onChange={(e) => setEquationLatex(e.target.value)}
              placeholder="I = \int_0^1 \frac{\arctan(x)}{(1 + x)^2}\,dx"
            />
          </label>
          <label>
            {w("Teacher-only Answer Key (exact math expression, e.g. ln(2)/4)", "ගුරු පිළිතුරු යතුර (උදා: ln(2)/4)")}
            <input
              required
              value={answerKey}
              onChange={(e) => setAnswerKey(e.target.value)}
              placeholder="(ln 2)/4"
            />
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              placeholder={w("Hint (EN, optional)", "ඉඟිය (EN)")}
              value={hintEn}
              onChange={(e) => setHintEn(e.target.value)}
            />
            <input
              placeholder={w("Hint (සිං, optional)", "ඉඟිය (සිං)")}
              value={hintSi}
              onChange={(e) => setHintSi(e.target.value)}
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <textarea
              rows={2}
              placeholder={w("Worked solution (EN, server-side until released)", "විසඳුම (EN)")}
              value={solutionEn}
              onChange={(e) => setSolutionEn(e.target.value)}
            />
            <textarea
              rows={2}
              placeholder={w("Worked solution (සිං)", "විසඳුම (සිං)")}
              value={solutionSi}
              onChange={(e) => setSolutionSi(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={solutionReleased}
              onChange={(e) => setSolutionReleased(e.target.checked)}
            />
            <span>
              {w(
                "Release worked solution after student submits",
                "සිසුවා පිළිතුරු යොමු කළ පසු විසඳුම පෙන්වන්න",
              )}
            </span>
          </label>
          <button type="submit" disabled={busy} className="primaryButton text-xs">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {w("Save daily question", "දෛනික ගැටලුව සුරකින්න")}
          </button>
        </form>

        {notice && (
          <p role="status" className="notice text-xs">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs font-semibold text-destructive">
            {error}
          </p>
        )}

        {(data?.questions || []).length > 0 && (
          <div className="space-y-1.5">
            {(data?.questions || []).slice(0, 10).map((q) => (
              <div
                key={q.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <strong className="font-mono">{q.scheduled_date}</strong> · {q.topic} ·{" "}
                  <span className="text-muted-foreground">
                    {q.status} · {q.tick_count} ✓ / {q.attempt_count}{" "}
                    {w("attempts", "උත්සාහ")}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="font-semibold text-primary underline"
                    onClick={() => loadIntoEditor(q)}
                  >
                    {w("Edit", "සංස්කරණය")}
                  </button>
                  {q.status !== "archived" ? (
                    <button
                      type="button"
                      disabled={busy}
                      className="font-semibold text-muted-foreground underline"
                      onClick={() => setStatus(q.id, "archived")}
                    >
                      {w("Archive", "සංරක්ෂණය")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      className="font-semibold text-primary underline"
                      onClick={() => setStatus(q.id, "published")}
                    >
                      {w("Restore", "ප්‍රතිෂ්ඨාපනය")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </details>
  );
}
