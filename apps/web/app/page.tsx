"use client";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Compass,
  Layers3,
} from "lucide-react";
import { defaults } from "@academy/core/content";
import { useAcademy } from "../components/shell";
import { Graph } from "../components/graph";
export default function Landing() {
  const { t, brand } = useAcademy();
  const tagline =
    brand.tagline === defaults.tagline ? t("tagSi") : brand.tagline;
  const words = tagline.split(" ");
  const last = words.pop();
  return (
    <>
      <section className="hero">
        <div className="wrap heroGrid">
          <div className="heroCopy">
            <div className="eyebrow">
              <i />
              {t("eyebrow")}
            </div>
            <h1>
              {words.join(" ")} <em>{last}</em>
            </h1>
            <p className="intro">{t("intro")}</p>
            <div className="actions">
              <a className="btn" href="#classes">
                {t("explore")} <ArrowDown size={17} />
              </a>
              <Link className="textBtn" href="/student">
                {t("try")} <ArrowUpRight size={17} />
              </Link>
            </div>
          </div>
          <figure className="plate">
            <div className="plateBar">
              <span>
                {t("figure")} <b>/</b> {t("mechanics")}
              </span>
              <span className="formula">v(t) = 2 − t</span>
            </div>
            <Graph hero />
            <figcaption>
              <div>
                <span className="captionMark">∫</span>
                <strong>{t("motion")}</strong>
              </div>
              <p>{t("figureText")}</p>
            </figcaption>
          </figure>
        </div>
        <div className="wrap subjects">
          {(
            [
              [BookOpen, "pure", "pureDesc"],
              [Compass, "applied", "appliedDesc"],
              [Layers3, "practice", "practiceDesc"],
            ] as const
          ).map(([Icon, key, desc]) => (
            <div key={key}>
              <Icon />
              <span>
                <strong>{t(key)}</strong>
                <small>{t(desc)}</small>
              </span>
            </div>
          ))}
        </div>
      </section>
      <div className="wrap below">
        <section id="classes">
          <div className="eyebrow">{t("catalog")}</div>
          <h2>{t("classes")}</h2>
          <p>{t("offers")}</p>
          <div className="classGrid">
            {(["theory", "revision", "paper"] as const).map((key, i) => (
              <article key={key}>
                <span className="mathIcon">{["ƒ", "Σ", "π"][i]}</span>
                <small>{t("sample")} · A/L 2027</small>
                <h3>{t(key)}</h3>
                <a href="#contact">
                  {t("enrol")} <ArrowUpRight size={16} />
                </a>
              </article>
            ))}
          </div>
        </section>
        <section id="weekly" className="banner">
          <div>
            <div className="eyebrow">{t("mechanics")}</div>
            <h2>{t("problem")}</h2>
            <p>{t("question")}</p>
          </div>
          <Link className="btn" href="/student">
            {t("try")} <ArrowRight size={17} />
          </Link>
        </section>
        <div className="columns">
          <section id="faq">
            <h2>{t("faq")}</h2>
            {(["q1", "q2"] as const).map((q, i) => (
              <details key={q}>
                <summary>{t(q)}</summary>
                <p>{t(i ? "a2" : "a1")}</p>
              </details>
            ))}
          </section>
          <section id="contact">
            <h2>{t("contact")}</h2>
            <div className="card">
              <p>{t("details")}</p>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
