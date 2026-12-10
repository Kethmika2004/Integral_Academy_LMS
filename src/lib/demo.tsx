import { call } from "./client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { defaults, translate, type Key } from "./demo-content";
import { usePrefs } from "./prefs";

type Brand = typeof defaults;
type Academy = {
  brand: Brand;
  saveBrand: (brand: Brand) => Promise<void>;
  refreshBrand: () => Promise<void>;
};
const Demo = createContext<Academy | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) {
  const [brand, setBrand] = useState(defaults);
  async function refreshBrand() {
    try {
      setBrand(await call<Brand>("brand"));
    } catch {
      // Keep current brand fallback
    }
  }
  useEffect(() => {
    void refreshBrand();
  }, []);
  async function saveBrand(value: Brand) {
    await call("brand-save", value);
    setBrand(value);
  }
  return <Demo.Provider value={{ brand, saveBrand, refreshBrand }}>{children}</Demo.Provider>;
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
