import { Moon, Sun, Sigma } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { usePrefs } from "@/lib/prefs";
import { useAcademy } from "@/lib/demo";
import { cn } from "@/lib/utils";

export function Logo({ compact = false }: { compact?: boolean }) {
  const { brand } = useAcademy();
  return (
    <Link to="/" className="flex min-w-0 items-center gap-2.5">
      <span className="size-9 shrink-0 overflow-hidden rounded-xl bg-[#010528] shadow-sm ring-1 ring-border/70 dark:ring-white/15">
        <img
          src="/icons/logo-128.png"
          alt={brand.name}
          width={36}
          height={36}
          className="size-full object-cover"
        />
      </span>
      {!compact && (
        <span className="min-w-0 leading-tight">
          <span className="block truncate font-display text-lg font-semibold tracking-tight">{brand.name}</span>
          <span className="block text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Combined Maths</span>
        </span>
      )}
    </Link>
  );
}

export function AcademyAvatar({
  size = "sm",
  alt = "Integral Academy",
  className,
}: {
  size?: "xs" | "sm" | "md" | "lg";
  alt?: string;
  className?: string;
}) {
  const sz = { xs: "size-6", sm: "size-8", md: "size-10", lg: "size-14" }[size];
  return (
    <span
      className={cn(
        "inline-block shrink-0 overflow-hidden rounded-full bg-[#010528] ring-1 ring-border/70 dark:ring-white/15",
        sz,
        className,
      )}
    >
      <img src="/icons/logo-128.png" alt={alt} className="size-full object-cover" />
    </span>
  );
}

export function ThemeToggle() {
  const { theme, toggleTheme } = usePrefs();
  return (
    <button
      onClick={toggleTheme}
      aria-label="Toggle theme"
      className="grid size-9 place-items-center rounded-full border border-border bg-card/60 transition hover:scale-105 hover:border-primary"
    >
      {theme === "dark" ? <Sun className="size-4 text-warm" /> : <Moon className="size-4 text-primary" />}
    </button>
  );
}

export function LangSwitch() {
  const { lang, setLang } = usePrefs();
  return (
    <div className="flex rounded-full border border-border bg-card/60 p-0.5 text-xs font-semibold">
      {(["en", "si"] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          className={cn("rounded-full px-2.5 py-1 transition", lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
        >
          {l === "en" ? "EN" : "සිං"}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, hue = 250, size = "md", ring }: { name: string; hue?: number; size?: "sm" | "md" | "lg" | "xl"; ring?: string }) {
  const initials = name.split(" ").map((p) => p[0] ?? "").join("").slice(0, 2);
  const sz = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-base", xl: "size-28 text-3xl" }[size];
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-full font-bold text-primary-foreground", sz, ring)}
      style={{ backgroundImage: `linear-gradient(135deg, oklch(0.62 0.18 ${hue}), oklch(0.5 0.2 ${hue + 50}))` }}
    >
      {initials}
    </span>
  );
}

export function SectionTitle({ eyebrow, title, className }: { eyebrow: string; title: string; className?: string }) {
  return (
    <div className={cn("mb-8", className)}>
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-warm">
        <Sigma className="size-3.5" /> {eyebrow}
      </p>
      <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">{title}</h2>
    </div>
  );
}

export function Graph({ className }: { className?: string }) {
  // y = sin(x) and its derivative, drawn as a mini plot
  const pts = (f: (x: number) => number) =>
    Array.from({ length: 61 }, (_, i) => {
      const x = (i / 60) * Math.PI * 2;
      return `${(i / 60) * 280 + 10},${70 - f(x) * 45}`;
    }).join(" ");
  return (
    <svg viewBox="0 0 300 140" className={cn("w-full rounded-xl bg-background/60", className)}>
      <line x1="10" y1="70" x2="290" y2="70" stroke="var(--border)" />
      <line x1="10" y1="10" x2="10" y2="130" stroke="var(--border)" />
      <polyline points={pts(Math.sin)} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeDasharray="1200" className="animate-draw" />
      <polyline points={pts(Math.cos)} fill="none" stroke="var(--warm)" strokeWidth="2" strokeDasharray="1200" className="animate-draw" />
      <text x="230" y="22" fontSize="11" fill="var(--primary)">y = sin x</text>
      <text x="230" y="38" fontSize="11" fill="var(--warm)">y′ = cos x</text>
    </svg>
  );
}
