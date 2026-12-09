export type ThemeMode = "dark" | "light";

export type Palette = {
  mode: ThemeMode;
  bg: string;
  bgSoft: string;
  card: string;
  border: string;
  text: string;
  muted: string;
  primary: string;
  primaryText: string;
  warm: string;
  success: string;
  danger: string;
  pillBg: string;
  inputBg: string;
};

export const DARK: Palette = {
  mode: "dark",
  bg: "#091224",
  bgSoft: "#0F1C36",
  card: "#111F3D",
  border: "#23365D",
  text: "#EAF2FF",
  muted: "#9FB2CE",
  primary: "#00D4FF",
  primaryText: "#06101F",
  warm: "#F59E0B",
  success: "#10B981",
  danger: "#FB7185",
  pillBg: "#17294F",
  inputBg: "#0B162D",
};

export const LIGHT: Palette = {
  mode: "light",
  bg: "#F3F7FD",
  bgSoft: "#E8F0FA",
  card: "#FFFFFF",
  border: "#CBD8EB",
  text: "#0F172A",
  muted: "#475569",
  primary: "#0284C7",
  primaryText: "#FFFFFF",
  warm: "#D97706",
  success: "#059669",
  danger: "#E11D48",
  pillBg: "#E2ECF8",
  inputBg: "#F8FAFC",
};

export function getPalette(mode: ThemeMode): Palette {
  return mode === "dark" ? DARK : LIGHT;
}
