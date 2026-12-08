import { useEffect, useState, type ReactNode } from "react";
import { Logo, LangSwitch, ThemeToggle } from "./bits";
import { MathBackdrop } from "./MathBackdrop";
import { NotificationBell } from "./NotificationBell";
import { useWords } from "./Forms";
import { call } from "@/lib/client";
import "./demo.css";
export function DemoLayout({
  children,
  area,
}: {
  children: ReactNode;
  area?: "admin" | "student";
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const w = useWords();
  return (
    <div inert={!ready} className="relative isolate min-h-screen overflow-x-clip">
      <div className="fixed inset-0 -z-10 opacity-70">
        <MathBackdrop />
      </div>
      <header className="glass sticky top-0 z-40 border-x-0 border-t-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Logo />
          <div className="flex items-center gap-2">
            {area && <NotificationBell />}
            <LangSwitch />
            <ThemeToggle />
          </div>
        </div>
        {area && (
          <nav className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-4 pb-3 text-sm font-semibold text-primary">
            {area === "student" ? (
              <>
                <a href="/student">{w("Home", "මුල් පිටුව")}</a>
                <a href="/classes">{w("My classes", "මගේ පන්ති")}</a>
                <a href="/enrollments">{w("Enrollments", "ලියාපදිංචි")}</a>
                <a href="/papers">{w("Papers", "ප්‍රශ්න පත්‍ර")}</a>
                <a href="/messages">{w("Messages", "පණිවිඩ")}</a>
                <a href="/profile">{w("Profile", "පැතිකඩ")}</a>
              </>
            ) : (
              <>
                <a href="/admin">{w("Admin dashboard", "පරිපාලන පුවරුව")}</a>
                <a href="/messages">{w("Messages", "පණිවිඩ")}</a>
              </>
            )}
            <button
              className="ml-auto"
              onClick={async () => {
                await call("logout", {});
                location.assign("/login");
              }}
            >
              {w("Log out", "ඉවත් වන්න")}
            </button>
          </nav>
        )}
      </header>
      <main className="demo relative mx-auto max-w-6xl px-4 py-10 md:py-16">{children}</main>
    </div>
  );
}
