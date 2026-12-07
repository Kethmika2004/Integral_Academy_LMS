import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { defaults, translate, type Key } from "./demo-content";
import { usePrefs } from "./prefs";

type Brand = typeof defaults;
export function readDemo(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem("ia-demo." + key) ?? "null");
  } catch {
    return null;
  }
}
type Academy = {
  brand: Brand;
  saveBrand: (brand: Brand) => void;
  persist: (key: string, value: unknown) => void;
};
const Demo = createContext<Academy | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) {
  const [brand, setBrand] = useState(defaults);
  const [unavailable, setUnavailable] = useState(false);
  const { lang } = usePrefs();
  useEffect(() => {
    const saved = readDemo("brand") as Partial<Brand> | null;
    if (typeof saved?.name === "string" && typeof saved.tagline === "string")
      setBrand({ name: saved.name, tagline: saved.tagline });
  }, []);
  function persist(key: string, value: unknown) {
    try {
      localStorage.setItem("ia-demo." + key, JSON.stringify(value));
    } catch {
      setUnavailable(true);
    }
  }
  function saveBrand(value: Brand) {
    setBrand(value);
    persist("brand", value);
  }
  return (
    <Demo.Provider value={{ brand, saveBrand, persist }}>
      {unavailable && <p role="status">{translate(lang, "memory")}</p>}
      {children}
    </Demo.Provider>
  );
}
export function useAcademy() {
  const ctx = useContext(Demo);
  const { lang, t } = usePrefs();
  if (!ctx) throw new Error("DemoProvider required");
  return {
    ...ctx,
    locale: lang,
    motto: ctx.brand.tagline === defaults.tagline ? t("tagline") : ctx.brand.tagline,
    t: (key: Key) => translate(lang, key),
  };
}
