import { protect } from "@/lib/access";
import { createFileRoute } from "@tanstack/react-router";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { useState } from "react";
import { Tex } from "@/components/ia/Tex";
import { Lightbulb, ArrowRight, Sparkles } from "lucide-react";
import { isFirstReturn } from "@/lib/motion";
import { useAcademy } from "@/lib/demo";
import { Graph } from "@/components/ia/VelocityGraph";
import { TopThreeStrip } from "@/components/ia/TopThreeStrip";
import { DailyChallengeWorkspace } from "@/components/ia/DailyChallengeWorkspace";
import { CommunityFeed } from "@/components/ia/CommunityFeed";
import { MathsTutor, openTutorProblem } from "@/components/ia/MathsTutor";
import { useWords } from "@/components/ia/Forms";
export const Route = createFileRoute("/student")({ component: Student, beforeLoad: protect("student") });
function Student() {
  const { t } = useAcademy(),
    w = useWords(),
    [positive, setPositive] = useState(false),
    [negative, setNegative] = useState(false),
    [answer, setAnswer] = useState(""),
    [result, setResult] = useState<"right" | "wrong" | "turn" | null>(null);
  return (
    <DemoLayout area="student">
      <div className="eyebrow">
        <i />
        {Route.useRouteContext().account.name}
      </div>
      <h1>{t("feed")}</h1>
      <TopThreeStrip />
      <DailyChallengeWorkspace />
      <div className="workspaceGrid animate-rise mt-6">
        <article className="card challenge">
          <div className="eyebrow">{t("mechanics")}</div>
          <h2>{t("problem")}</h2>
          <div className="equation"><Tex>{"v(t)=2-t, \\quad 0\\le t\\le4"}</Tex></div>
          <p className="prompt">{t("question")}</p>
          <div className="chart">
            <Graph positive={positive} negative={negative} />
          </div>
          <div className="toggles">
            {(
              [
                [positive, setPositive, "pos"],
                [negative, setNegative, "neg"],
              ] as const
            ).map(([value, set, key]) => (
              <label key={key}>
                <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} />
                {t(key)}
              </label>
            ))}
          </div>
          <details>
            <summary>{t("reading")}</summary>
            <p>{t("graph")}</p>
          </details>
          <details>
            <summary>{t("hint")}</summary>
            <p>{t("hintText")}</p>
          </details>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setResult(
                isFirstReturn(Number(answer)) ? "right" : Number(answer) === 2 ? "turn" : "wrong",
              );
            }}
          >
            <label>
              {t("answer")}
              <input
                type="number"
                required
                step="any"
                min="0"
                max="4"
                value={answer}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  setResult(null);
                }}
              />
            </label>
            <button className="btn">
              {t("check")} <ArrowRight size={16} />
            </button>
          </form>
          <div role="status">{result && <p className="notice">{t(result)}</p>}</div>
          <div className="mt-3 border-t border-border pt-3">
            <button
              type="button"
              className="secondaryButton text-sm"
              onClick={() =>
                openTutorProblem({
                  contextKey: "velocity-challenge",
                  title: w("Velocity challenge: v(t) = 2 − t", "ප්‍රවේග අභියෝගය: v(t) = 2 − t"),
                })
              }
            >
              <Sparkles className="size-4 text-primary" />
              {w("Ask about this problem", "මෙම ගැටලුව ගැන අසන්න")}
            </button>
          </div>
        </article>
        <aside className="card note">
          <Lightbulb />
          <h3>{t("note")}</h3>
          <p>{t("noteText")}</p>
        </aside>
      </div>
      <CommunityFeed />
      <MathsTutor />
    </DemoLayout>
  );
}
