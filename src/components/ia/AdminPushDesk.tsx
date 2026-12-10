import { useEffect, useState } from "react";
import { BellRing, RefreshCw, ShieldAlert } from "lucide-react";
import { call } from "@/lib/client";
import { useWords } from "./Forms";

type PushJobView = {
  id: number;
  group_id: number;
  group_name: string;
  message_id: number;
  recipient_login: string;
  platform: "web" | "android" | "ios";
  provider: string;
  endpoint_masked: string;
  status:
    | "queued"
    | "retry"
    | "provider_accepted"
    | "receipt_ok"
    | "observed"
    | "expired"
    | "failed"
    | "cancelled";
  receipt_status: string;
  attempts: number;
  max_attempts: number;
  last_error: string;
  accepted_at: string | null;
  observed_at: string | null;
  created: string;
};

type PushDeliveryStatusData = {
  mode: "local" | "live";
  web_push_ready: boolean;
  mobile_push_ready: boolean;
  mobile_provider: string;
  counts: Record<string, number>;
  jobs: PushJobView[];
};

const STATE_LABELS: [string, string, string][] = [
  ["queued", "Queued", "පෝලිමේ"],
  ["retry", "Retrying", "නැවත උත්සාහ"],
  ["provider_accepted", "Provider accepted", "සපයන්නා පිළිගත්තා"],
  ["receipt_ok", "Receipt OK", "ලැබීම් තහවුරු"],
  ["observed", "Observed on device", "උපාංගයේ දුටුවා"],
  ["expired", "Expired", "කල් ඉකුත්"],
  ["failed", "Failed", "අසාර්ථකයි"],
  ["cancelled", "Cancelled", "අවලංගුයි"],
];

export function AdminPushDesk() {
  const w = useWords();
  const [data, setData] = useState<PushDeliveryStatusData | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [filterFailed, setFilterFailed] = useState(false);

  async function load() {
    try {
      setData(await call<PushDeliveryStatusData>("push-delivery-status"));
    } catch {
      // Handled gracefully
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function runWorker(forceRetry = false) {
    setBusy(true);
    setNotice("");
    try {
      const res = await call<{
        processed: number;
        accepted: number;
        retried: number;
        failed: number;
        expired: number;
        cancelled: number;
      }>("push-delivery-run", { force_retry: forceRetry });
      setNotice(
        w(
          `Processed ${res.processed}: ${res.accepted} accepted, ${res.retried} retrying, ${res.expired} expired, ${res.failed} failed, ${res.cancelled} cancelled.`,
          `සැකසූ ගණන ${res.processed}: ${res.accepted} පිළිගත්තා, ${res.retried} නැවත උත්සාහ, ${res.failed} අසාර්ථකයි.`,
        ),
      );
      await load();
    } catch {
      setNotice(w("Could not run push worker.", "Push සේවාව ධාවනය කළ නොහැකි විය."));
    } finally {
      setBusy(false);
    }
  }

  async function pollReceipts() {
    setBusy(true);
    setNotice("");
    try {
      const res = await call<{
        checked: number;
        receipt_ok: number;
        expired: number;
        failed: number;
      }>("push-receipts-poll", {});
      setNotice(
        w(
          `Checked ${res.checked} receipts: ${res.receipt_ok} OK, ${res.expired} expired, ${res.failed} failed.`,
          `ලැබීම් ${res.checked} පරීක්ෂා කළා: ${res.receipt_ok} සාර්ථකයි, ${res.expired} කල් ඉකුත්.`,
        ),
      );
      await load();
    } catch {
      setNotice(w("Could not check provider receipts.", "ලැබීම් පරීක්ෂා කළ නොහැකි විය."));
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return (
      <p className="text-xs text-muted-foreground">
        {w("Loading push delivery diagnostics…", "දැනුම්දීම් බෙදාහැරීම් තත්ත්වය පූරණය වෙමින්…")}
      </p>
    );
  }

  const jobs = filterFailed
    ? data.jobs.filter((j) => ["failed", "expired", "retry"].includes(j.status))
    : data.jobs;

  return (
    <div className="space-y-3 pt-2 text-xs">
      <div className="rounded-xl border border-border bg-secondary/35 p-3 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="flex items-center gap-1.5 text-foreground">
            <BellRing className="size-3.5 text-primary" />
            {w("Transport mode", "ප්‍රවාහන මාදිලිය")}:{" "}
            <span className="font-mono uppercase text-primary">{data.mode}</span>
          </strong>
          <span className="text-muted-foreground">
            Web VAPID: {data.web_push_ready ? "ready" : "local/off"} · Mobile ({data.mobile_provider}):{" "}
            {data.mobile_push_ready ? "ready" : "local/off"}
          </span>
        </div>
        <p className="text-muted-foreground">
          {w(
            "Queued = waiting in outbox · Provider accepted = accepted by Web Push/Expo (not yet seen on device) · Receipt OK = Expo confirmed FCM/APNs handoff · Observed = student opened notice.",
            "පෝලිමේ = යැවීමට නියමිතයි · සපයන්නා පිළිගත්තා = Push සේවාවට භාර දුන්නා · උපාංගයේ දුටුවා = ශිෂ්‍යයා නිවේදනය විවෘත කළා.",
          )}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STATE_LABELS.map(([key, en, si]) => (
          <div key={key} className="rounded-xl border border-border bg-card px-2.5 py-2">
            <p className="text-[11px] text-muted-foreground">{w(en, si)}</p>
            <p className="font-mono text-base font-bold text-foreground">{data.counts[key] || 0}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => runWorker(false)} className="secondaryButton text-xs">
          <RefreshCw className="size-3.5" />
          {w("Run worker", "බෙදාහැරීම අරඹන්න")}
        </button>
        <button type="button" disabled={busy} onClick={() => runWorker(true)} className="secondaryButton text-xs">
          {w("Retry due/failed queue", "නැවත උත්සාහ කරන්න")}
        </button>
        <button type="button" disabled={busy} onClick={pollReceipts} className="secondaryButton text-xs">
          {w("Check receipts", "ලැබීම් පරීක්ෂා")}
        </button>
        <button
          type="button"
          onClick={() => setFilterFailed((v) => !v)}
          className="btn-ghost text-xs"
        >
          <ShieldAlert className="mr-1 inline size-3.5 text-warm" />
          {filterFailed ? w("Show all jobs", "සියල්ල පෙන්වන්න") : w("Failed / retrying only", "දෝෂ පමණක්")}
        </button>
      </div>

      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}

      {!jobs.length ? (
        <p className="text-muted-foreground">
          {w("No matching push delivery jobs yet.", "ගැළපෙන push බෙදාහැරීම් නොමැත.")}
        </p>
      ) : (
        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          {jobs.slice(0, 25).map((j) => (
            <div key={j.id} className="rounded-xl border border-border bg-card p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-foreground">
                  #{j.id} · {j.recipient_login} · {j.group_name}
                </strong>
                <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[10.5px]">
                  {j.status} ({j.attempts}/{j.max_attempts})
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                {j.platform}/{j.provider} · {j.endpoint_masked}
                {j.receipt_status ? ` · receipt:${j.receipt_status}` : ""}
              </p>
              {j.last_error && (
                <p className="mt-0.5 font-semibold text-destructive">{j.last_error}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
