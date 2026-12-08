"use client";
import { useState } from "react";
import katex from "katex";
import { Lightbulb, ArrowRight } from "lucide-react";
import { isFirstReturn } from "@academy/core/math";
import { useAcademy } from "../../components/shell";
import { Graph } from "../../components/graph";
const formula = katex.renderToString("v(t)=2-t, \\quad 0\\le t\\le4", {
  output: "htmlAndMathml",
});
export default function Student() {
  const { t } = useAcademy(),
    [positive, setPositive] = useState(false),
    [negative, setNegative] = useState(false),
    [answer, setAnswer] = useState(""),
    [result, setResult] = useState<"right" | "wrong" | null>(null);
  return (
    <div className="wrap workspace">
      <div className="eyebrow">
        <i />
        {t("sample")}
      </div>
      <h1>{t("feed")}</h1>
      <div className="workspaceGrid">
        <article className="card challenge">
          <div className="eyebrow">{t("mechanics")}</div>
          <h2>{t("problem")}</h2>
          <div
            className="equation"
            dangerouslySetInnerHTML={{ __html: formula }}
          />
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
                <input
                  type="checkbox"
                  checked={value}
                  onChange={(e) => set(e.target.checked)}
                />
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
              setResult(isFirstReturn(Number(answer)) ? "right" : "wrong");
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
          <div role="status">
            {result && <p className="notice">{t(result)}</p>}
          </div>
        </article>
        <aside className="card note">
          <Lightbulb />
          <h3>{t("note")}</h3>
          <p>{t("noteText")}</p>
        </aside>
      </div>
    </div>
  );
}
