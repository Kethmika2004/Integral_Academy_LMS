import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { call, type NotificationsData } from "@/lib/client";
import { useWords } from "./Forms";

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
      await navigator.serviceWorker.register("/sw.js");
      const deviceId = getBrowserDeviceId();
      await call("push-subscribe", {
        endpoint: `${location.origin}/local-web-push/${deviceId}`,
        p256dh: "local-browser-notification-ready",
        auth: "local-dev",
        platform: "web",
        device_id: deviceId,
      });
      setPushState(
        w(
          "Browser notifications enabled locally (neutral lock-screen alerts; cleaned up on logout).",
          "බ්‍රවුසර් දැනුම්දීම් දේශීයව සක්‍රිය කළා (පිටවීමේදී ස්වයංක්‍රීයව ඉවත් වේ).",
        ),
      );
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
                    setOpen(false);
                  }}
                  className={`block rounded-xl border p-2.5 text-xs transition hover:border-primary ${
                    n.read ? "border-border bg-card/50" : "border-primary/40 bg-primary/10"
                  }`}
                >
                  <p className="font-semibold text-foreground">{n.title}</p>
                  <p className="mt-0.5 text-muted-foreground">{n.body}</p>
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
