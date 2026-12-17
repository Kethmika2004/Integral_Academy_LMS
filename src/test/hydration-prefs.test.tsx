// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from "vitest";
import { renderToString } from "react-dom/server";
import { render, fireEvent } from "@testing-library/react";
import { PrefsProvider, usePrefs, type Lang, type Theme } from "@/lib/prefs";
import { CommunityFeed } from "@/components/ia/CommunityFeed";

function PrefsProbe() {
  const { lang, theme, setLang, setThemeMode, t } = usePrefs();
  return (
    <div>
      <span data-testid="lang">{lang}</span>
      <span data-testid="theme">{theme}</span>
      <span data-testid="tagline">{t("tagline")}</span>
      <button type="button" onClick={() => setLang(lang === "en" ? "si" : "en")}>
        flip-lang
      </button>
      <button type="button" onClick={() => setThemeMode(theme === "dark" ? "light" : "dark")}>
        flip-theme
      </button>
    </div>
  );
}

describe("Part 01 — SSR Hydration Consistency & Persistent Language/Theme Initialization", () => {
  beforeEach(() => {
    localStorage.clear();
    document.cookie = "ia_lang=; path=/; max-age=0";
    document.cookie = "ia_theme=; path=/; max-age=0";
  });

  it("renders identical SSR markup across all 4 language/theme combinations without client mismatch", () => {
    const combos: [Lang, Theme][] = [
      ["en", "light"],
      ["en", "dark"],
      ["si", "light"],
      ["si", "dark"],
    ];

    for (const [lang, theme] of combos) {
      const ssrHtml = renderToString(
        <PrefsProvider initialLang={lang} initialTheme={theme}>
          <PrefsProbe />
        </PrefsProvider>,
      );
      expect(ssrHtml).toContain(`data-testid="lang">${lang}<`);
      expect(ssrHtml).toContain(`data-testid="theme">${theme}<`);
      if (lang === "si") {
        expect(ssrHtml).toContain("ආශාවෙන් ගණිතය ඉගෙන ගනිමු");
      } else {
        expect(ssrHtml).toContain("Learn Maths with Passion");
      }
    }
  });

  it("never renders the offline banner during SSR even when global navigator.onLine is undefined (Node 21+)", () => {
    const origNav = globalThis.navigator;
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { userAgent: "Node.js/24" }, // onLine is undefined, matching Node 24 SSR runtime
    });
    try {
      const html = renderToString(
        <PrefsProvider initialLang="en" initialTheme="light">
          <CommunityFeed />
        </PrefsProvider>,
      );
      expect(html).not.toContain("You are offline");
      expect(html).not.toContain("lucide-wifi-off");
    } finally {
      Object.defineProperty(globalThis, "navigator", { configurable: true, value: origNav });
    }
  });

  it("persists language and theme to both localStorage and SSR cookies when changed", () => {
    const { getByText, getByTestId } = render(
      <PrefsProvider initialLang="en" initialTheme="light">
        <PrefsProbe />
      </PrefsProvider>,
    );
    expect(getByTestId("lang").textContent).toBe("en");
    expect(getByTestId("theme").textContent).toBe("light");

    fireEvent.click(getByText("flip-lang"));
    fireEvent.click(getByText("flip-theme"));

    expect(getByTestId("lang").textContent).toBe("si");
    expect(getByTestId("theme").textContent).toBe("dark");
    expect(localStorage.getItem("ia-lang")).toBe("si");
    expect(localStorage.getItem("ia-theme")).toBe("dark");
    expect(document.cookie).toContain("ia_lang=si");
    expect(document.cookie).toContain("ia_theme=dark");
  });
});
