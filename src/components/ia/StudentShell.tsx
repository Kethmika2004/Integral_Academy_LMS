import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  Archive,
  Award,
  Bookmark,
  BookOpen,
  ClipboardCheck,
  FileText,
  GraduationCap,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  User,
  X,
} from "lucide-react";
import { Avatar } from "./bits";
import { MathBackdrop } from "./MathBackdrop";
import { NotificationBell } from "./NotificationBell";
import { StudentSearchModal } from "./StudentSearchModal";
import { useWords } from "./Forms";
import { call, type SettingsBundle, type Viewer } from "@/lib/client";
import { usePrefs } from "@/lib/prefs";

export function StudentShell({
  children,
  fullViewport = false,
}: {
  children: ReactNode;
  fullViewport?: boolean;
}) {
  const w = useWords();
  const { lang, setLang, theme, toggleTheme, applyServerSettings } = usePrefs();
  const [ready, setReady] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [me, setMe] = useState<Viewer | null>(null);
  const [pathname, setPathname] = useState("/student");
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const lastActivityRef = useRef<number>(0);

  useEffect(() => {
    lastActivityRef.current = Date.now();
    setReady(true);
    setPathname(window.location.pathname + window.location.search);
  }, []);

  // Load viewer identity + sync saved server appearance preferences
  useEffect(() => {
    let alive = true;
    call<Viewer>("me")
      .then((viewer) => {
        if (!alive) return;
        setMe(viewer);
      })
      .catch(() => {});

    call<SettingsBundle>("settings-get")
      .then((bundle) => {
        if (!alive || !bundle?.settings) return;
        applyServerSettings(bundle.settings);
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, [applyServerSettings]);

  // Background active-study heartbeat (anti-double-count 1-min server slots, visibility & interaction aware)
  useEffect(() => {
    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener("pointerdown", bump, { passive: true });
    window.addEventListener("keydown", bump, { passive: true });
    window.addEventListener("scroll", bump, { passive: true });

    const beat = () => {
      if (document.visibilityState !== "visible") return;
      const idleMs = Date.now() - lastActivityRef.current;
      const hasActiveTimer = localStorage.getItem("ia-timer-running") === "1";
      if (idleMs > 180_000 && !hasActiveTimer) return;
      void call("study-heartbeat", { active: true, source: "web" }).catch(() => {});
    };
    beat();
    const interval = window.setInterval(beat, 60_000);
    return () => {
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
      window.removeEventListener("scroll", bump);
      window.clearInterval(interval);
    };
  }, []);

  // Lock body scroll & manage Escape + focus when drawer opens/closes
  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => drawerCloseRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setDrawerOpen(false);
        hamburgerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  // Global Cmd/Ctrl+K shortcut for student search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const closeDrawer = () => {
    setDrawerOpen(false);
    window.setTimeout(() => hamburgerRef.current?.focus(), 20);
  };

  const handleLogout = async () => {
    try {
      localStorage.removeItem("ia-timer-running");
      if (me?.id) {
        localStorage.removeItem(`ia-recent-search-${me.id}`);
        localStorage.removeItem(`ia-study-timer-${me.id}`);
      }
    } catch {
      // ignore
    }
    await call("logout", {}).catch(() => {});
    location.assign("/login");
  };

  const batchDisplay =
    me?.batch_label || (me?.exam_year ? `${me.exam_year} A/L` : w("A/L Combined Maths", "උ/පෙළ සංයුක්ත ගණිතය"));

  const mainNav = [
    { href: "/student", label: w("Home", "මුල් පිටුව"), icon: Home, match: (p: string) => p === "/student" },
    { href: "/integral-ai", label: w("Integral AI", "Integral AI ගුරුවරයා"), icon: Sparkles, match: (p: string) => p.startsWith("/integral-ai") },
    { href: "/classes", label: w("My Classes", "මගේ පන්ති"), icon: BookOpen, match: (p: string) => p.startsWith("/classes") },
    { href: "/enrollments", label: w("Enrollments", "ලියාපදිංචි"), icon: GraduationCap, match: (p: string) => p.startsWith("/enrollments") },
    { href: "/papers", label: w("Papers", "ප්‍රශ්න පත්‍ර"), icon: FileText, match: (p: string) => p.startsWith("/papers") },
    { href: "/archive", label: w("Question Archive", "ගැටලු ලේඛනාගාරය"), icon: Archive, match: (p: string) => p.startsWith("/archive") },
    {
      href: "/assessments",
      label: w("Quizzes & Assignments", "කෙටි පරීක්ෂණ සහ පැවරුම්"),
      icon: ClipboardCheck,
      match: (p: string) => p.startsWith("/assessments"),
    },
    { href: "/messages", label: w("Messages", "පණිවිඩ"), icon: MessageSquare, match: (p: string) => p.startsWith("/messages") },
    {
      href: "/student?tab=saved#community-feed",
      label: w("Saved Posts", "සුරැකි සටහන්"),
      icon: Bookmark,
      match: (p: string) => p.includes("tab=saved"),
    },
    {
      href: "/profile?tab=achievements",
      label: w("My Achievements", "මගේ ජයග්‍රහණ"),
      icon: Award,
      match: (p: string) => p.startsWith("/profile") && p.includes("tab=achievements"),
    },
    {
      href: "/profile?tab=analytics",
      label: w("Study Activity", "අධ්‍යයන ක්‍රියාකාරකම්"),
      icon: Activity,
      match: (p: string) => p.startsWith("/profile") && p.includes("tab=analytics"),
    },
    {
      href: "/profile",
      label: w("Profile", "පැතිකඩ"),
      icon: User,
      match: (p: string) => p === "/profile",
    },
  ];

  const bottomNav = [
    {
      href: "/settings",
      label: w("Settings", "සැකසුම්"),
      icon: Settings,
      match: (p: string) => p.startsWith("/settings") && !p.includes("section=support"),
    },
    {
      href: "/settings?section=support",
      label: w("Help & Support", "උදව් සහ සහාය"),
      icon: HelpCircle,
      match: (p: string) => p.includes("section=support"),
    },
  ];

  return (
    <div
      inert={!ready}
      className={
        fullViewport
          ? "relative isolate grid h-[100vh] h-[100dvh] grid-rows-[auto_minmax(0,1fr)] overflow-hidden"
          : "relative isolate min-h-screen overflow-x-clip"
      }
    >
      <div className="fixed inset-0 -z-10 opacity-70">
        <MathBackdrop />
      </div>

      {/* CLEAN STICKY SINGLE-ROW STUDENT HEADER */}
      <header className="glass sticky top-0 z-40 border-x-0 border-t-0">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-2.5 sm:px-5">
          {/* LEFT: Hamburger + Logo + Wordmark */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              ref={hamburgerRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={w("Open navigation menu", "මෙනුව විවෘත කරන්න")}
              aria-expanded={drawerOpen}
              aria-controls="ia-student-drawer"
              className="grid size-10 shrink-0 place-items-center rounded-xl border border-border/80 bg-card/70 text-foreground transition hover:border-primary hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>

            <a
              href="/student"
              className="flex min-w-0 items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="size-9 shrink-0 overflow-hidden rounded-xl bg-[#010528] shadow-sm ring-1 ring-border/70 dark:ring-white/15">
                <img
                  src="/icons/logo-128.png"
                  alt="Integral Academy"
                  width={36}
                  height={36}
                  className="size-full object-cover"
                />
              </span>
              <span className="hidden min-w-0 leading-tight sm:block">
                <span className="block truncate font-display text-[17px] font-semibold tracking-tight text-foreground">
                  Integral Academy
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Combined Maths
                </span>
              </span>
            </a>
          </div>

          {/* RIGHT: Search Icon + Notification Bell + Profile Identity Area */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={w("Search students", "සිසුන් සොයන්න")}
              title={w("Search students (Ctrl+K)", "සිසුන් සොයන්න (Ctrl+K)")}
              className="grid size-10 place-items-center rounded-full border border-border bg-card/70 text-foreground transition hover:scale-105 hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Search className="size-[18px]" aria-hidden="true" />
            </button>

            <NotificationBell />

            {/* Profile Identity Area — Circular Photo + Display Name & Batch neatly beneath */}
            <a
              href="/profile"
              aria-label={
                me
                  ? `${me.name} · ${batchDisplay} — ${w("Open profile", "පැතිකඩ විවෘත කරන්න")}`
                  : w("Open profile", "පැතිකඩ විවෘත කරන්න")
              }
              className="group flex items-center gap-2 rounded-2xl border border-transparent px-1.5 py-1 transition hover:border-primary/25 hover:bg-primary/6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex-col sm:gap-0.5 sm:px-2.5 sm:py-1"
            >
              <div className="relative shrink-0">
                {me?.has_avatar ? (
                  <img
                    src="/api/profile-image/avatar"
                    alt={me.name}
                    className="size-8 rounded-full object-cover ring-2 ring-primary/30 transition group-hover:scale-105 group-hover:ring-primary sm:size-9"
                  />
                ) : (
                  <Avatar
                    name={me?.name || "IA"}
                    size="sm"
                    ring="ring-2 ring-primary/25 transition group-hover:scale-105 group-hover:ring-primary"
                  />
                )}
              </div>
              <div className="hidden min-w-0 max-w-[116px] text-left leading-tight sm:block sm:text-center">
                <span className="block truncate text-[12px] font-bold text-foreground group-hover:text-primary">
                  {me?.name || w("Student", "ශිෂ්‍යයා")}
                </span>
                <span className="block truncate text-[10px] font-semibold text-muted-foreground">
                  {batchDisplay}
                </span>
              </div>
            </a>
          </div>
        </div>
      </header>

      {/* COLLAPSIBLE LEFT NAVIGATION DRAWER */}
      <div
        aria-hidden={!drawerOpen}
        className={`fixed inset-0 z-50 transition-opacity duration-300 ${
          drawerOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        {/* Translucent overlay */}
        <div
          className="absolute inset-0 bg-[#010528]/45 backdrop-blur-[3px]"
          onClick={closeDrawer}
        />

        {/* Sliding Drawer Panel */}
        <aside
          id="ia-student-drawer"
          role={drawerOpen ? "dialog" : undefined}
          aria-modal={drawerOpen ? true : undefined}
          aria-label={w("Student navigation", "ශිෂ්‍ය මෙනුව")}
          className={`relative flex h-full w-[min(308px,86vw)] flex-col border-r border-border bg-card/96 shadow-2xl backdrop-blur-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-[#050C38]/96 ${
            drawerOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {/* Drawer Top: Branding + Close + Student Identity */}
          <div className="border-b border-border/80 px-4 pb-4 pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="size-8 overflow-hidden rounded-xl bg-[#010528] ring-1 ring-border/70">
                  <img src="/icons/logo-128.png" alt="Integral Academy" className="size-full object-cover" />
                </span>
                <span className="font-display text-base font-semibold text-foreground">
                  Integral Academy
                </span>
              </div>
              <button
                ref={drawerCloseRef}
                type="button"
                onClick={closeDrawer}
                aria-label={w("Close navigation menu", "මෙනුව වසන්න")}
                className="grid size-9 place-items-center rounded-xl border border-border/80 text-muted-foreground transition hover:border-primary hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <a
              href="/profile"
              onClick={() => setDrawerOpen(false)}
              className="mt-4 flex items-center gap-3 rounded-2xl border border-border/80 bg-secondary/45 p-3 transition hover:border-primary/50 hover:bg-primary/8"
            >
              {me?.has_avatar ? (
                <img
                  src="/api/profile-image/avatar"
                  alt={me.name}
                  className="size-12 shrink-0 rounded-full object-cover ring-2 ring-primary/25"
                />
              ) : (
                <Avatar name={me?.name || "IA"} size="md" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-foreground">
                  {me?.name || w("Student", "ශිෂ්‍යයා")}
                </p>
                <p className="truncate text-xs text-muted-foreground">{batchDisplay}</p>
                <span className="mt-0.5 inline-block text-[11px] font-semibold text-primary">
                  {w("View Profile →", "පැතිකඩ බලන්න →")}
                </span>
              </div>
            </a>
          </div>

          {/* Drawer Main Navigation */}
          <nav
            aria-label={w("Primary navigation", "ප්‍රධාන මෙනුව")}
            className="flex-1 space-y-1 overflow-y-auto px-3 py-3"
          >
            {mainNav.map(({ href, label, icon: Icon, match }) => {
              const active = match(pathname);
              return (
                <a
                  key={href}
                  href={href}
                  onClick={() => setDrawerOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    active
                      ? "bg-primary/14 text-primary shadow-xs ring-1 ring-primary/25"
                      : "text-foreground/85 hover:bg-secondary/70 hover:text-foreground"
                  }`}
                >
                  <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </a>
              );
            })}
          </nav>

          {/* Drawer Bottom: Quick Theme/Language + Settings + Help + Red Log Out */}
          <div className="space-y-1 border-t border-border/80 px-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-3">
            {/* Compact quick preferences row inside drawer */}
            <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/40 px-2.5 py-1.5">
              <div className="flex rounded-full border border-border bg-card p-0.5 text-[11px] font-bold">
                {(["en", "si"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => {
                      setLang(l);
                      void call("settings-appearance-save", { language: l }).catch(() => {});
                    }}
                    className={`rounded-full px-2.5 py-0.5 transition ${
                      lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {l === "en" ? "EN" : "සිං"}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = theme === "dark" ? "light" : "dark";
                  toggleTheme();
                  void call("settings-appearance-save", { theme_mode: next }).catch(() => {});
                }}
                aria-label={w("Toggle theme", "තේමාව මාරු කරන්න")}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground hover:border-primary"
              >
                {theme === "dark" ? (
                  <>
                    <Sun className="size-3.5 text-warm" aria-hidden="true" />
                    {w("Light", "ආලෝක")}
                  </>
                ) : (
                  <>
                    <Moon className="size-3.5 text-primary" aria-hidden="true" />
                    {w("Dark", "අඳුරු")}
                  </>
                )}
              </button>
            </div>

            {bottomNav.map(({ href, label, icon: Icon, match }) => {
              const active = match(pathname);
              return (
                <a
                  key={href}
                  href={href}
                  onClick={() => setDrawerOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    active
                      ? "bg-primary/14 text-primary ring-1 ring-primary/25"
                      : "text-foreground/85 hover:bg-secondary/70 hover:text-foreground"
                  }`}
                >
                  <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </a>
              );
            })}

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left text-sm font-semibold text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
            >
              <LogOut className="size-[18px] shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
              <span>{w("Log out", "ඉවත් වන්න")}</span>
            </button>
          </div>
        </aside>
      </div>

      {/* STUDENT SEARCH MODAL */}
      <StudentSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        viewerId={me?.id}
      />

      {fullViewport ? (
        <main className="relative min-h-0 overflow-hidden">{children}</main>
      ) : (
        <main className="demo relative mx-auto max-w-6xl px-4 py-6 md:py-10">{children}</main>
      )}
    </div>
  );
}
