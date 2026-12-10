import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "si";
export const reservedLocales = ["ta"] as const;
type Theme = "dark" | "light";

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

type Prefs = { lang: Lang; setLang: (l: Lang) => void; theme: Theme; toggleTheme: () => void; t: (k: DictKey) => string };
const Ctx = createContext<Prefs | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  const [theme, setTheme] = useState<Theme>("dark");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const l = localStorage.getItem("ia-lang");
    const th = localStorage.getItem("ia-theme");
    if (l === "en" || l === "si") setLangState(l);
    if (th === "dark" || th === "light") setTheme(th);
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme, loaded]);
  useEffect(() => {
    if (!loaded) return;
    document.documentElement.lang = lang;
  }, [lang, loaded]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem("ia-lang", l);
  }, []);
  const toggleTheme = useCallback(() => {
    setTheme((p) => {
      const n = p === "dark" ? "light" : "dark";
      localStorage.setItem("ia-theme", n);
      return n;
    });
  }, []);
  const t = useCallback((k: DictKey) => dict[k][lang === "en" ? 0 : 1], [lang]);
  return <Ctx.Provider value={{ lang, setLang, theme, toggleTheme, t }}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const c = useContext(Ctx);
  if (!c) throw new Error("usePrefs outside provider");
  return c;
}
