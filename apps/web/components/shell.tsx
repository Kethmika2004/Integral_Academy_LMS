"use client";
import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, Moon, Sun, Monitor } from "lucide-react";
import {
  defaults,
  translate,
  type Key,
  type Locale,
} from "@academy/core/content";

type Theme = "system" | "light" | "dark";
type Brand = typeof defaults;
type Context = {
  t: (key: Key) => string;
  locale: Locale;
  brand: Brand;
  saveBrand: (b: Brand) => void;
  persist: (key: string, value: unknown) => void;
};
const Academy = createContext<Context | null>(null);
export function useAcademy() {
  return useContext(Academy)!;
}
export function readDemo(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem("integral." + key) ?? "null");
  } catch {
    return null;
  }
}
export function Shell({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>("en");
  const [theme, setTheme] = useState<Theme>("system");
  const [brand, setBrand] = useState(defaults);
  const [menu, setMenu] = useState(false);
  const [memory, setMemory] = useState(false);
  const path = usePathname();
  const t = (key: Key) => translate(locale, key);
  useEffect(() => {
    const lang = readDemo("locale"),
      mode = readDemo("theme"),
      identity = readDemo("brand") as Partial<Brand> | null;
    if (lang === "si") setLocale(lang);
    if (mode === "light" || mode === "dark") setTheme(mode);
    if (
      typeof identity?.name === "string" &&
      typeof identity.tagline === "string"
    )
      setBrand({ name: identity.name, tagline: identity.tagline });
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dataset.theme = theme;
    document.title = brand.name;
  }, [locale, theme, brand]);
  useEffect(() => {
    setMenu(false);
  }, [path]);
  function persist(key: string, value: unknown) {
    try {
      localStorage.setItem("integral." + key, JSON.stringify(value));
    } catch {
      setMemory(true);
    }
  }
  const links =
    path === "/"
      ? [
          ["/#classes", "classes"],
          ["/#weekly", "problem"],
          ["/#faq", "faq"],
          ["/#contact", "contact"],
        ]
      : [
          ["/", "home"],
          ["/student", "feed"],
          ["/admin", "review"],
        ];
  const nav = links.map(([url, key]) => (
    <Link key={url} href={url} onClick={() => setMenu(false)}>
      {t(key as Key)}
    </Link>
  ));
  const modes: Theme[] = ["system", "light", "dark"];
  const Mode = theme === "system" ? Monitor : theme === "light" ? Sun : Moon;
  return (
    <Academy.Provider
      value={{
        locale,
        t,
        brand,
        persist,
        saveBrand: (b) => {
          setBrand(b);
          persist("brand", b);
        },
      }}
    >
      <a className="skip" href="#main">
        {t("skip")}
      </a>
      <header>
        <div className="wrap headerInner">
          <Link className="brand" href="/">
            <span className="seal">∫</span>
            <span>
              {brand.name}
              <small>{t("subject")}</small>
            </span>
          </Link>
          <nav className="desktopNav">{nav}</nav>
          <div className="tools">
            <button
              className="language"
              onClick={() => {
                const lang = locale === "en" ? "si" : "en";
                setLocale(lang);
                persist("locale", lang);
              }}
              aria-label={locale === "en" ? "සිංහල" : "English"}
            >
              <span className={locale === "en" ? "selected" : ""}>EN</span>
              <span className={locale === "si" ? "selected" : ""}>සිං</span>
            </button>
            <button
              className="icon"
              aria-label={t("theme") + " · " + t(theme)}
              title={t("theme") + " · " + t(theme)}
              onClick={() => {
                const mode = modes[(modes.indexOf(theme) + 1) % 3];
                setTheme(mode);
                persist("theme", mode);
              }}
            >
              <Mode size={17} />
            </button>
            <Link className="btn small login" href="/student">
              {t("student")} <ArrowUpRight size={15} />
            </Link>
            <button
              className="icon mobileMenu"
              aria-label={t("menu")}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Menu size={18} />
            </button>
          </div>
        </div>
        {menu && (
          <nav className="mobileNav">
            {nav}
            <Link href="/student">{t("student")}</Link>
            <Link href="/admin">{t("admin")}</Link>
          </nav>
        )}
      </header>
      {memory && <p role="status">{t("memory")}</p>}
      <main id="main">{children}</main>
      <footer>
        <div className="wrap">
          <span>© {brand.name}</span>
          <span>
            {t("sample")} · <Link href="/admin">{t("admin")} ↗</Link>
          </span>
        </div>
      </footer>
    </Academy.Provider>
  );
}
