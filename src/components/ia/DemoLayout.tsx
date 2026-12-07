import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Logo, LangSwitch, ThemeToggle } from "./bits";
import { useAcademy } from "@/lib/demo";
import "./demo.css";

export function DemoLayout({ children }: { children: ReactNode }) {
  const { t } = useAcademy();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <div inert={!ready} aria-busy={!ready}>
      <header className="glass sticky top-0 z-40 border-x-0 border-t-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Logo />
          <div className="flex items-center gap-2">
            <LangSwitch />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="demo mx-auto max-w-6xl px-4 py-10 md:py-16">
        {children}
        <nav className="mt-10 flex flex-wrap gap-6 border-t border-border pt-5 text-sm font-semibold text-primary">
          <Link to="/">{t("home")}</Link>
          <Link to="/login">{t("entry")}</Link>
        </nav>
      </main>
    </div>
  );
}
