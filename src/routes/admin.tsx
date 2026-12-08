import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ClipboardList } from "lucide-react";
import { protect } from "@/lib/access";
import { DemoLayout } from "@/components/ia/DemoLayout";
import { AdminPapersDesk } from "@/components/ia/AdminPapersDesk";
import { useData, useWords, Field, Submit, Wait, statusName } from "@/components/ia/Forms";
import { call, type AdminData } from "@/lib/client";
import { useAcademy } from "@/lib/demo";
export const Route = createFileRoute("/admin")({ beforeLoad: protect("admin"), component: Admin });
function Admin() {
  const w = useWords(),
    { account } = Route.useRouteContext(),
    { brand, saveBrand } = useAcademy();
  const { data, error, refresh } = useData<AdminData>("admin-data"),
    [message, setMessage] = useState(""),
    [staff, setStaff] = useState<{ login: string; password: string; secret: string }>();
  const saved = w("Saved", "සුරකින ලදී");
  async function send(action: string, d: FormData) {
    await call(action, Object.fromEntries(d));
    setMessage(saved);
    refresh();
  }
  function options(key: string, label: string, items: { id: number; name: string }[]) {
    return (
      <label>
        {label}
        <select aria-label={label} name={key} required defaultValue="">
          <option value="" disabled>
            {w("Choose", "තෝරන්න")}
          </option>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const bn = w("Batch", "කණ්ඩායම"),
    cn = w("Course", "පාඨමාලාව"),
    mn = w("Priced month", "ගාස්තු සහිත මාසය"),
    ln = w("Lesson", "පාඩම");
  return (
    <DemoLayout area="admin">
      <div className="eyebrow">{account.name}</div>
      <h1>{w("Admin dashboard", "පරිපාලන පුවරුව")}</h1>
      {!data ? (
        <Wait error={error} retry={refresh} />
      ) : (
      <>
        <div className="reviewGrid animate-rise">
          <aside className="card">
            <ClipboardList className="text-primary" />
            <h2>{w("Academy desk", "ඇකඩමි අංශය")}</h2>
            <p>
              {w("Pending reviews", "පොරොත්තු ඉල්ලීම්")} ·{" "}
              {data.requests.filter((r) => r.status === "pending").length}
            </p>
            <details>
              <summary>{w("Course catalog", "පාඨමාලා නාමාවලිය")}</summary>
              <Submit label={w("Create batch", "කණ්ඩායම සාදන්න")} run={(d) => send("batch", d)}>
                <Field name="name" label={bn} />
              </Submit>
              <Submit label={w("Create course", "පාඨමාලාව සාදන්න")} run={(d) => send("course", d)}>
                {options("batch", bn, data.batches)}
                <Field name="name" label={cn} />
              </Submit>
              <Submit label={w("Create month", "මාසය සාදන්න")} run={(d) => send("month", d)}>
                {options("course", cn, data.courses)}
                <Field label={mn} name="name" />
                <Field
                  label={w("Price in LKR", "ගාස්තුව රුපියල්")}
                  name="price"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={10000000}
                />
                <Field name="starts" type="date" label={w("Access starts", "ප්‍රවේශය ඇරඹේ")} />
                <Field name="ends" type="date" label={w("Access ends", "ප්‍රවේශය අවසන්")} />
                <Field name="instructions" label={w("Payment instructions", "ගෙවීම් උපදෙස්")} />
              </Submit>
              <Submit label={w("Create lesson", "පාඩම සාදන්න")} run={(d) => send("new-lesson", d)}>
                {options("month", mn, data.months)}
                <Field name="title" label={ln} />
                <Field
                  name="video_url"
                  type="url"
                  required={false}
                  placeholder="https://youtu.be/..."
                  label={w("YouTube recording link (optional)", "YouTube පටිගත කිරීමේ සබැඳිය (විකල්ප)")}
                />
                <label>
                  {w("Lesson content", "පාඩම් අන්තර්ගතය")}
                  <textarea name="body" required maxLength={8000} />
                </label>
              </Submit>
            </details>
            <details>
              <summary>{w("Academy settings", "ඇකඩමි සැකසුම්")}</summary>
              <Submit
                label={w("Save brand", "වෙනස්කම් සුරකින්න")}
                run={async (d) => {
                  await saveBrand({
                    name: String(d.get("name")),
                    tagline: String(d.get("tagline")),
                  });
                  setMessage(saved);
                }}
              >
                <Field
                  label={w("Academy name", "ඇකඩමියේ නම")}
                  name="name"
                  defaultValue={brand.name}
                />
                <Field
                  label={w("Motto", "ආදර්ශ පාඨය")}
                  name="tagline"
                  defaultValue={brand.tagline}
                />
              </Submit>
            </details>
            {account.role === "owner" && (
              <details>
                <summary>{w("Staff provisioning", "කාර්ය මණ්ඩල ගිණුම්")}</summary>
                <Submit
                  label={w("Issue staff credentials", "කාර්ය මණ්ඩල ගිණුම සාදන්න")}
                  run={async (d) => setStaff(await call("staff", Object.fromEntries(d)))}
                >
                  <Field label={w("Staff name", "නම")} name="name" />
                  <Field label={w("Staff email", "ඊමේල්")} type="email" name="email" />
                </Submit>
                {staff && (
                  <p className="notice">
                    {w(
                      "Private handover: ID, temporary password and authenticator key",
                      "පෞද්ගලික භාරදීම: අංකය, මුරපදය හා යෙදුම් යතුර",
                    )}
                    <br />
                    {staff.login}
                    <br />
                    {staff.password}
                    <br />
                    {staff.secret}
                  </p>
                )}
              </details>
            )}
            <p role="status">{message}</p>
          </aside>
          <section className="card">
            <h2>{w("Enrollment review", "ලියාපදිංචි සමාලෝචනය")}</h2>
            {!data.requests.length && (
              <p>
                {w(
                  "New bank slips will appear here for review.",
                  "නව බැංකු රිසිට්පත් මෙහි දිස් වේ.",
                )}
              </p>
            )}
            {data.requests.map((r) => (
              <article key={r.id} className="mb-5 border-b border-border pb-5">
                <h3>
                  {r.name} · {r.login}
                </h3>
                <p>
                  {r.month_name} · LKR {r.amount}
                </p>
                <p>{r.instructions}</p>
                <strong>{statusName(r.status, w)}</strong>
                {r.reviewed && (
                  <small>
                    {w("Reviewed by", "සමාලෝචනය කළේ")} {r.reviewer_name} ·{" "}
                    {new Date(r.reviewed).toLocaleString("en-GB", { timeZone: "Asia/Colombo" })}
                  </small>
                )}
                {r.note && <p>{r.note}</p>}
                <a
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline"
                  href={"/api/slip/" + r.id}
                >
                  {w("Open private slip", "පෞද්ගලික රිසිට්පත බලන්න")}
                </a>
                {["pending", "approved"].includes(r.status) && (
                  <Submit
                    label={w("Record decision", "තීරණය සුරකින්න")}
                    run={async (d) => {
                      await call("review", { ...Object.fromEntries(d), id: r.id });
                      refresh();
                    }}
                  >
                    <label>
                      {w("Decision", "තීරණය")}
                      <select name="status">
                        {(r.status === "approved"
                          ? ["revoked"]
                          : ["approved", "requested", "rejected"]
                        ).map((s) => (
                          <option key={s} value={s}>
                            {statusName(s, w)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Field
                      label={w(
                        "Reason (required except for approval)",
                        "හේතුව (අනුමත කිරීමට හැර අවශ්‍යයි)",
                      )}
                      name="note"
                      required={false}
                      maxLength={500}
                    />
                  </Submit>
                )}
                <details>
                  <summary>{w("Review history", "සමාලෝචන ඉතිහාසය")}</summary>
                  {data.history
                    .filter((h) => h.enrollment === r.id)
                    .map((h, i) => (
                      <p key={i}>
                        {statusName(h.action, w)} · {h.actor} ·{" "}
                        {new Date(h.created).toLocaleString("en-GB", { timeZone: "Asia/Colombo" })}{" "}
                        {h.note}
                      </p>
                    ))}
                </details>
              </article>
            ))}
          </section>
        </div>
        <AdminPapersDesk months={data.months} />
      </>
      )}
    </DemoLayout>
  );
}
