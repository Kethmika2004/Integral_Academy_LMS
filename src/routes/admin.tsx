import { createFileRoute } from "@tanstack/react-router";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { useEffect, useState } from "react";
import { FileText, Inbox } from "lucide-react";
import { useAcademy, readDemo } from "@/lib/demo";

const samples = [
  { id: "A01", offering: "theory", due: 2500 },
  { id: "A02", offering: "revision", due: 2000 },
  { id: "A03", offering: "paper", due: 1500 },
] as const;
type Decision = "approved" | "rejected" | "requested";
type Entry = { status: Decision; reason: string; date: string };
type Reviews = Record<string, Entry>;
function BrandEditor() {
  const { brand, t, saveBrand } = useAcademy(),
    [saved, setSaved] = useState(false);
  return (
    <form
      key={brand.name + brand.tagline}
      className="card settings"
      onChange={() => setSaved(false)}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const name = String(data.get("name")).trim(),
          tagline = String(data.get("tag")).trim();
        if (name && tagline) {
          saveBrand({ name, tagline });
          setSaved(true);
        }
      }}
    >
      <h2>{t("brand")}</h2>
      <label>
        {t("name")}
        <input name="name" defaultValue={brand.name} required pattern=".*\S.*" maxLength={64} />
      </label>
      <label>
        {t("tag")}
        <input name="tag" defaultValue={brand.tagline} required pattern=".*\S.*" maxLength={100} />
      </label>
      <button className="btn">{t("save")}</button>
      <span role="status">{saved && t("saved")}</span>
    </form>
  );
}
export const Route = createFileRoute("/admin")({ component: Admin });
function Admin() {
  const { t, persist, locale } = useAcademy(),
    [selected, select] = useState(0),
    [reviews, setReviews] = useState<Reviews>({}),
    [ready, setReady] = useState(false),
    [reason, setReason] = useState(""),
    [error, setError] = useState(false);
  useEffect(() => {
    const stored = readDemo("reviews") as Reviews | null;
    const valid: Reviews = {};
    for (const { id } of samples) {
      const item = stored?.[id];
      if (
        item &&
        ["approved", "rejected", "requested"].includes(item.status) &&
        typeof item.reason === "string" &&
        Number.isFinite(Date.parse(item.date))
      )
        valid[id] = item;
    }
    setReviews(valid);
    setReady(true);
  }, []);
  const current = samples[selected] ?? samples[0],
    entry = reviews[current.id],
    next = samples.findIndex((s) => !reviews[s.id]);
  function open(i: number) {
    select(i);
    setReason("");
    setError(false);
  }
  function decide(status: Decision) {
    if (entry) return;
    if (status !== "approved" && !reason.trim()) {
      setError(true);
      return;
    }
    const updated = {
      ...reviews,
      [current.id]: {
        status,
        reason: reason.trim(),
        date: new Date().toISOString(),
      },
    };
    persist("reviews", updated);
    setReviews(updated);
    setError(false);
  }
  return (
    <DemoLayout>
      <div className="eyebrow">
        <i />
        {t("sample")}
      </div>
      <h1>{t("review")}</h1>
      <p>{t("local")}</p>
      {!ready ? (
        <p role="status">{t("loading")}</p>
      ) : (
        <div className="reviewGrid">
          <aside className="card">
            <Inbox />
            <h3>{t("queue")}</h3>
            {samples.map((s, i) => (
              <button
                key={s.id}
                className={"queue " + (i === selected ? "active" : "")}
                aria-pressed={i === selected}
                onClick={() => open(i)}
              >
                <strong>
                  {t("learner")} {s.id}
                </strong>
                <small>{t(reviews[s.id]?.status ?? "pending")}</small>
              </button>
            ))}
          </aside>
          <article className="card">
            <div className="eyebrow">{t(entry?.status ?? "pending")}</div>
            <h2>
              {t("learner")} {current.id}
            </h2>
            <p>{t(current.offering)} · 2027 / 01</p>
            <dl>
              <dt>{t("due")}</dt>
              <dd>LKR {current.due.toLocaleString("en-US")}</dd>
              <dt>{t("ref")}</dt>
              <dd>DEMO/{current.id}</dd>
            </dl>
            <div className="slip">
              <FileText />
              <strong>{t("slip")}</strong>
              <small>{t("placeholder")}</small>
            </div>
            <h3>{t("history")}</h3>
            <p>{t("submitted")}</p>
            {entry ? (
              <div role="status">
                <strong>{t(entry.status)}</strong> ·{" "}
                {new Intl.DateTimeFormat(locale, {
                  timeZone: "Asia/Colombo",
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(entry.date))}
                <p>{entry.reason}</p>
                {next >= 0 ? (
                  <button className="btn" onClick={() => open(next)}>
                    {t("next")}
                  </button>
                ) : (
                  <p>{t("done")}</p>
                )}
              </div>
            ) : (
              <>
                <label>
                  {t("reason")}
                  <textarea
                    value={reason}
                    maxLength={500}
                    onChange={(e) => {
                      setReason(e.target.value);
                      setError(false);
                    }}
                  />
                </label>
                {error && <p role="alert">{t("need")}</p>}
                <div className="actions">
                  {(
                    [
                      ["approve", "approved"],
                      ["request", "requested"],
                      ["reject", "rejected"],
                    ] as const
                  ).map(([key, status], i) => (
                    <button
                      key={key}
                      className={i ? "secondaryButton" : "btn"}
                      onClick={() => decide(status)}
                    >
                      {t(key)}
                    </button>
                  ))}
                </div>
              </>
            )}
          </article>
        </div>
      )}
      <BrandEditor />
    </DemoLayout>
  );
}
