import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "si";
export const reservedLocales = ["ta"] as const;
export type Theme = "dark" | "light";
export type ThemeMode = "light" | "dark" | "system";
export type Density = "comfortable" | "compact";

const dict = {
  home: ["Home", "මුල් පිටුව"],
  myClasses: ["My Classes", "මගේ පන්ති"],
  enrollments: ["Enrollments", "ලියාපදිංචි"],
  papers: ["Papers", "ප්‍රශ්න පත්‍ර"],
  messages: ["Messages", "පණිවිඩ"],
  notifications: ["Notifications", "දැනුම්දීම්"],
  settings: ["Settings", "සැකසුම්"],
  profile: ["Profile", "පැතිකඩ"],
  admin: ["Admin", "පරිපාලක"],
  tagline: ["Learn Maths with Passion", "ආශාවෙන් ගණිතය ඉගෙන ගනිමු"],
  heroTitle: ["Build an intuition for Combined Maths.", "සංයුක්ත ගණිතය · කටපාඩම් නොව, හැඟීමෙන්."],
  heroSub: [
    "A/L Combined Mathematics with one tutor, one method and a classroom that refuses to be boring.",
    "එක් ගුරුවරයෙක්, එක් ක්‍රමයක් · උසස් පෙළ සංයුක්ත ගණිතය අලුත් විදියට.",
  ],
  login: ["Log in", "පිවිසෙන්න"],
  joinGroup: ["Join WhatsApp group", "WhatsApp සමූහයට එක්වන්න"],
  channel: ["Follow channel", "නාලිකාව අනුගමනය කරන්න"],
  upcoming: ["Upcoming classes", "ඉදිරි පන්ති"],
  potd: ["Question of the Day", "අද දවසේ ගැටලුව"],
  faq: ["Questions, answered", "නිතර අසන ප්‍රශ්න"],
  contact: ["Contact", "සම්බන්ධ වන්න"],
  results: ["Results that speak", "කතා කරන ප්‍රතිඵල"],
  testimonials: ["From the students", "සිසුන්ගේ අදහස්"],
  studentId: ["Student ID", "ශිෂ්‍ය අංකය"],
  password: ["Password", "මුරපදය"],
  signIn: ["Sign in", "පිවිසෙන්න"],
  top3: ["Top 3 this term", "මෙම වාරයේ ඉහළම 3"],
  askAI: ["Ask Integral AI", "AI ගුරුවරයාගෙන් අසන්න"],
  search: ["Search posts, papers, topics…", "සොයන්න…"],
  enrollNow: ["Enroll", "ලියාපදිංචි වන්න"],
} as const;
export type DictKey = keyof typeof dict;

type ServerAppearance = {
  theme_mode?: ThemeMode;
  language?: Lang;
  reduce_motion?: boolean;
  data_saver?: boolean;
  density?: Density;
};

type Prefs = {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: Theme;
  themeMode: ThemeMode;
  setThemeMode: (m: ThemeMode) => void;
  toggleTheme: () => void;
  reduceMotion: boolean;
  setReduceMotion: (v: boolean) => void;
  dataSaver: boolean;
  setDataSaver: (v: boolean) => void;
  density: Density;
  setDensity: (d: Density) => void;
  applyServerSettings: (s: ServerAppearance) => void;
  t: (k: DictKey) => string;
};
const Ctx = createContext<Prefs | null>(null);

function resolveTheme(mode: ThemeMode): Theme {
  if (mode === "light" || mode === "dark") return mode;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

function writePrefCookie(name: string, value: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
}

export function PrefsProvider({
  children,
  initialLang = "en",
  initialTheme = "light",
}: {
  children: ReactNode;
  initialLang?: Lang;
  initialTheme?: Theme;
}) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [themeMode, setThemeModeState] = useState<ThemeMode>(initialTheme);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [reduceMotion, setReduceMotionState] = useState(false);
  const [dataSaver, setDataSaverState] = useState(false);
  const [density, setDensityState] = useState<Density>("comfortable");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const l = localStorage.getItem("ia-lang");
    const thMode = localStorage.getItem("ia-theme-mode");
    const th = localStorage.getItem("ia-theme");
    const rm = localStorage.getItem("ia-reduce-motion");
    const ds = localStorage.getItem("ia-data-saver");
    const dn = localStorage.getItem("ia-density");
    if (l === "en" || l === "si") {
      setLangState(l);
      writePrefCookie("ia_lang", l);
    } else {
      writePrefCookie("ia_lang", initialLang);
    }
    if (thMode === "light" || thMode === "dark" || thMode === "system") {
      const resolved = resolveTheme(thMode);
      setThemeModeState(thMode);
      setTheme(resolved);
      writePrefCookie("ia_theme", resolved);
    } else if (th === "dark" || th === "light") {
      setThemeModeState(th);
      setTheme(th);
      writePrefCookie("ia_theme", th);
    } else {
      writePrefCookie("ia_theme", initialTheme);
    }
    if (rm === "1") setReduceMotionState(true);
    if (ds === "1") setDataSaverState(true);
    if (dn === "compact" || dn === "comfortable") setDensityState(dn);
    setLoaded(true);
  }, [initialLang, initialTheme]);

  useEffect(() => {
    if (!loaded) return;
    const resolved = resolveTheme(themeMode);
    setTheme(resolved);
    document.documentElement.classList.toggle("dark", resolved === "dark");
    if (themeMode !== "system" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => {
      const next: Theme = e.matches ? "dark" : "light";
      setTheme(next);
      document.documentElement.classList.toggle("dark", next === "dark");
    };
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [themeMode, loaded]);

  useEffect(() => {
    if (!loaded) return;
    document.documentElement.lang = lang;
  }, [lang, loaded]);

  useEffect(() => {
    if (!loaded) return;
    document.documentElement.dataset["reduceMotion"] = reduceMotion ? "true" : "false";
    document.documentElement.dataset["dataSaver"] = dataSaver ? "true" : "false";
    document.documentElement.dataset["density"] = density;
  }, [reduceMotion, dataSaver, density, loaded]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem("ia-lang", l);
    writePrefCookie("ia_lang", l);
  }, []);

  const setThemeMode = useCallback((m: ThemeMode) => {
    setThemeModeState(m);
    const resolved = resolveTheme(m);
    setTheme(resolved);
    localStorage.setItem("ia-theme-mode", m);
    localStorage.setItem("ia-theme", resolved);
    writePrefCookie("ia_theme", resolved);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeModeState((prev) => {
      const currentResolved = resolveTheme(prev);
      const next: ThemeMode = currentResolved === "dark" ? "light" : "dark";
      setTheme(next);
      localStorage.setItem("ia-theme-mode", next);
      localStorage.setItem("ia-theme", next);
      writePrefCookie("ia_theme", next);
      return next;
    });
  }, []);

  const setReduceMotion = useCallback((v: boolean) => {
    setReduceMotionState(v);
    localStorage.setItem("ia-reduce-motion", v ? "1" : "0");
  }, []);

  const setDataSaver = useCallback((v: boolean) => {
    setDataSaverState(v);
    localStorage.setItem("ia-data-saver", v ? "1" : "0");
  }, []);

  const setDensity = useCallback((d: Density) => {
    setDensityState(d);
    localStorage.setItem("ia-density", d);
  }, []);

  const applyServerSettings = useCallback(
    (s: ServerAppearance) => {
      if (s.language === "en" || s.language === "si") setLang(s.language);
      if (s.theme_mode === "light" || s.theme_mode === "dark" || s.theme_mode === "system") {
        setThemeMode(s.theme_mode);
      }
      if (typeof s.reduce_motion === "boolean") setReduceMotion(s.reduce_motion);
      if (typeof s.data_saver === "boolean") setDataSaver(s.data_saver);
      if (s.density === "comfortable" || s.density === "compact") setDensity(s.density);
    },
    [setLang, setThemeMode, setReduceMotion, setDataSaver, setDensity],
  );

  const t = useCallback((k: DictKey) => dict[k][lang === "en" ? 0 : 1], [lang]);
  return (
    <Ctx.Provider
      value={{
        lang,
        setLang,
        theme,
        themeMode,
        setThemeMode,
        toggleTheme,
        reduceMotion,
        setReduceMotion,
        dataSaver,
        setDataSaver,
        density,
        setDensity,
        applyServerSettings,
        t,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function usePrefs() {
  const c = useContext(Ctx);
  if (!c) throw new Error("usePrefs outside provider");
  return c;
}
