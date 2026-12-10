import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { call, type NotificationsData } from "@/lib/client";
import { AcademyAvatar } from "./bits";
import { useWords } from "./Forms";

type PushConfig = {
  mode: "local" | "live";
  web_push_ready: boolean;
  vapid_public_key: string;
};

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function getBrowserDeviceId(): string {
  if (typeof window === "undefined") return "web-ssr";
  const key = "ia_web_device_id";
  try {
    let existing = window.localStorage.getItem(key);
    if (!existing) {
      existing = `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return `web_${Date.now().toString(36)}`;
  }
}

export function NotificationBell() {
  const w = useWords();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<NotificationsData | null>(null);
  const [pushState, setPushState] = useState<string>("");

  async function load() {
    try {
      setData(await call<NotificationsData>("notifications"));
    } catch {
      // Ignore if session ended
    }
  }

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 12000);
    return () => clearInterval(timer);
  }, []);

  async function enablePush() {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("Notification" in window)) {
      setPushState(
        w(
          "Browser push unavailable here — in-app notices remain active in this bell.",
          "මෙම බ්‍රවුසරයේ push සහාය නොමැත — ඇප් තුළ දැනුම්දීම් මෙහි දිගටම ලැබේ.",
        ),
      );
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState(
          w(
            "Browser push declined — in-app batch notices remain available here in the bell.",
            "බ්‍රවුසර් අවසරය ප්‍රතික්ෂේප විය — කණ්ඩායම් දැනුම්දීම් මෙහි දිගටම ලැබේ.",
          ),
        );
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const deviceId = getBrowserDeviceId();
      const cfg = await call<PushConfig>("push-config").catch(() => ({
        mode: "local" as const,
        web_push_ready: false,
        vapid_public_key: "",
      }));

      if (cfg.web_push_ready && cfg.vapid_public_key && "pushManager" in reg) {
        const existing = await reg.pushManager.getSubscription();
        const sub =
          existing ||
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(cfg.vapid_public_key),
          }));
        const serialized = sub.toJSON();
        await call("push-subscribe", {
          endpoint: serialized.endpoint || sub.endpoint,
          p256dh: serialized.keys?.["p256dh"] || "",
          auth: serialized.keys?.["auth"] || "",
          platform: "web",
          device_id: deviceId,
        });
        setPushState(
          w(
            "Web Push enabled (VAPID encrypted, neutral lock-screen text, auto-cleared on logout).",
            "Web Push සක්‍රිය කළා (පිටවීමේදී ස්වයංක්‍රීයව ඉවත් වේ).",
          ),
        );
      } else {
        await call("push-subscribe", {
          endpoint: `${location.origin}/local-web-push/${deviceId}`,
          p256dh: "local-browser-notification-ready",
          auth: "local-dev",
          platform: "web",
          device_id: deviceId,
        });
        setPushState(
          w(
            "Browser notifications registered in local mode (in-app notices always active).",
            "බ්‍රවුසර් දැනුම්දීම් දේශීය මාදිලියේ ලියාපදිංචි කළා.",
          ),
        );
      }
      void load();
    } catch {
      setPushState(
        w(
          "Could not register browser push — in-app notices remain available here.",
          "Web push ලියාපදිංචි කළ නොහැක — ඇප් තුළ දැනුම්දීම් මෙහි ලැබේ.",
        ),
      );
    }
  }

  async function disablePush() {
    try {
      const deviceId = getBrowserDeviceId();
      if (typeof window !== "undefined" && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = await reg?.pushManager?.getSubscription();
        await sub?.unsubscribe();
      }
      await call("push-unsubscribe", { device_id: deviceId });
      setPushState(
        w(
          "Browser push disabled for this device. In-app notices remain active here.",
          "මෙම උපාංගය සඳහා බ්‍රවුසර් push අක්‍රිය කළා. ඇප් තුළ දැනුම්දීම් දිගටම ලැබේ.",
        ),
      );
      void load();
    } catch {
      setPushState(w("Could not update push setting.", "සැකසුම යාවත්කාලීන කළ නොහැක."));
    }
  }

  const unread = data?.unread ?? 0;

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={w("Notifications", "දැනුම්දීම්")}
        onClick={() => {
          setOpen((v) => !v);
          void load();
        }}
        className="relative grid size-9 place-items-center rounded-full border border-border bg-card/60 transition hover:scale-105 hover:border-primary"
      >
        <Bell className="size-4 text-primary" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-warm px-1 text-[11px] font-bold text-warm-foreground">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={w("Notification list", "දැනුම්දීම් ලැයිස්තුව")}
          className="glass absolute right-0 top-11 z-50 w-80 max-w-[90vw] rounded-2xl p-4 shadow-glow"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <strong className="text-sm">{w("Notifications", "දැනුම්දීම්")}</strong>
            {unread > 0 && (
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline"
                onClick={async () => {
                  await call("notifications-read", {});
                  void load();
                }}
              >
                <CheckCheck className="size-3.5" />
                {w("Mark all read", "සියල්ල කියවූ ලෙස")}
              </button>
            )}
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto">
            {!data || data.items.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {w("No notifications yet.", "තවම දැනුම්දීම් නැත.")}
              </p>
            ) : (
              data.items.map((n) => (
                <a
                  key={n.id}
                  href={n.link}
                  onClick={async () => {
                    if (!n.read) await call("notifications-read", { id: n.id });
                    if (n.message_id) {
                      call("push-ack", { message_id: n.message_id }).catch(() => {});
                    }
                    setOpen(false);
                  }}
                  className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-xs transition hover:border-primary ${
                    n.read ? "border-border bg-card/50" : "border-primary/40 bg-primary/10"
                  }`}
                >
                  <AcademyAvatar size="xs" alt="Integral Academy" className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">{n.title}</p>
                    <p className="mt-0.5 text-muted-foreground">{n.body}</p>
                  </div>
                </a>
              ))
            )}
          </div>

          <div className="mt-3 space-y-1.5 border-t border-border pt-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={enablePush}
                className="font-semibold text-primary underline"
              >
                {data?.push_registered
                  ? w("Refresh browser alerts", "බ්‍රවුසර් දැනුම්දීම් යාවත්කාලීන කරන්න")
                  : w("Enable browser notifications", "බ්‍රවුසර් දැනුම්දීම් සක්‍රිය කරන්න")}
              </button>
              {data?.push_registered && (
                <button
                  type="button"
                  onClick={disablePush}
                  className="text-muted-foreground underline"
                >
                  {w("Turn off", "අක්‍රිය කරන්න")}
                </button>
              )}
            </div>
            {pushState && <p className="text-muted-foreground">{pushState}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
