import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { LangSwitch, ThemeToggle } from "./bits";
import { MathBackdrop } from "./MathBackdrop";
import { useWords } from "./Forms";

const LOGIN_BACKDROP_SRC = "/images/login-backdrop.jpg";

// Signature Integral Reveal path sweeping from the sky-blue midground right to the glass card rim
const INTEGRAL_REVEAL_PATH =
  "M 390 610 C 485 595, 535 450, 620 340 S 775 182, 915 182 L 1305 182";

export function AuthShell({
  children,
  shakeKey = 0,
}: {
  children: ReactNode;
  shakeKey?: number;
}) {
  const w = useWords();
  const [ready, setReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; gx: number; gy: number; active: boolean }>({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 20,
    active: false,
  });

  useEffect(() => {
    setReady(true);
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const handleCardPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (reducedMotion || isTyping || e.pointerType !== "mouse") return;
    if (typeof window !== "undefined" && window.innerWidth < 1024) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width; // 0..1
    const ny = (e.clientY - rect.top) / rect.height; // 0..1
    const ry = (nx - 0.5) * 3.8; // subtle ±1.9deg
    const rx = (0.5 - ny) * 3.2; // subtle ±1.6deg
    setTilt({ rx, ry, gx: nx * 100, gy: ny * 100, active: true });
  };

  const resetTilt = () => {
    setTilt((prev) => (prev.active ? { rx: 0, ry: 0, gx: 50, gy: 20, active: false } : prev));
  };

  const cardTransformStyle: CSSProperties =
    !reducedMotion && !isTyping && tilt.active
      ? {
          transform: `perspective(1100px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
          transition: "transform 160ms ease-out",
        }
      : {
          transform: "perspective(1100px) rotateX(0deg) rotateY(0deg)",
          transition: "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
        };

  return (
    <div
      inert={!ready}
      className="relative isolate min-h-[100dvh] w-full overflow-x-clip bg-[#CFE8FA] text-foreground dark:bg-[#020826]"
    >
      {/* DESKTOP FULL-VIEWPORT PHOTOGRAPHIC BACKDROP — sharp, naturally lit Yasandu on left */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden lg:block"
      >
        <img
          src={LOGIN_BACKDROP_SRC}
          alt=""
          className="animate-auth-photo size-full object-cover object-[20%_18%] select-none"
        />
        {/* Light mode: keep Yasandu crisp & unblurred; whisper-soft sky-blue glaze only on right edge */}
        <div
          className="absolute inset-0 dark:hidden"
          style={{
            background:
              "linear-gradient(95deg, rgba(207,232,250,0) 0%, rgba(207,232,250,0) 44%, rgba(201,230,252,0.22) 66%, rgba(190,224,250,0.38) 100%)",
          }}
        />
        {/* Dark mode: deep navy atmosphere preserving Yasandu's natural color & visibility on the left */}
        <div
          className="absolute inset-0 hidden dark:block"
          style={{
            background:
              "linear-gradient(100deg, rgba(2,8,34,0.24) 0%, rgba(3,10,44,0.44) 40%, rgba(2,8,38,0.80) 68%, rgba(1,5,28,0.92) 100%)",
          }}
        />
      </div>

      {/* MATHEMATICAL BACKDROP — graph grid, waves, symbols, sine+tangent+integral diagram, KaTeX equations */}
      <div className="pointer-events-none fixed inset-0 z-[1]">
        <MathBackdrop variant="auth" />
      </div>

      {/* SIGNATURE ENTRANCE ANIMATION — THE INTEGRAL REVEAL (desktop) */}
      {!reducedMotion && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none fixed inset-0 z-[2] hidden size-full lg:block"
        >
          <defs>
            <linearGradient id="integralRevealGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0077FF" stopOpacity="0.2" />
              <stop offset="48%" stopColor="#0077FF" stopOpacity="0.82" />
              <stop offset="82%" stopColor="#F5A623" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.65" />
            </linearGradient>
            <filter id="amberPointGlow" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path
            d={INTEGRAL_REVEAL_PATH}
            fill="none"
            stroke="url(#integralRevealGrad)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="1600"
            className="animate-auth-curve"
          />
          {/* Small glowing amber point travelling along the curve to the glass card */}
          <circle r="5.2" fill="#F5A623" filter="url(#amberPointGlow)">
            <animateMotion
              dur="1.15s"
              begin="0.12s"
              fill="freeze"
              calcMode="spline"
              keySplines="0.22 1 0.36 1"
              keyTimes="0;1"
              path={INTEGRAL_REVEAL_PATH}
            />
            <animate
              attributeName="opacity"
              values="0;1;1;0"
              keyTimes="0;0.12;0.82;1"
              dur="1.35s"
              begin="0.12s"
              fill="freeze"
            />
          </circle>
        </svg>
      )}

      {/* TOP FLOATING UTILITY HEADER — Home link + Language & Theme switches */}
      <header className="relative z-30 flex items-center justify-between bg-[#CFE8FA]/90 px-4 py-3 backdrop-blur-md sm:px-6 lg:fixed lg:inset-x-0 lg:top-0 lg:bg-transparent lg:px-8 lg:py-5 lg:backdrop-blur-none dark:bg-[#020826]/90 lg:dark:bg-transparent">
        <Link
          to="/"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/70 bg-white/65 px-3.5 py-1.5 text-xs font-semibold text-[#010528] shadow-sm backdrop-blur-xl transition hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm dark:border-[#7DD3FC]/20 dark:bg-[#050C38]/70 dark:text-[#FAF6EE] dark:hover:bg-[#0A1554]/85"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>{w("Home", "මුල් පිටුව")}</span>
        </Link>

        <div className="flex items-center gap-2 rounded-full border border-white/65 bg-white/55 p-1 shadow-sm backdrop-blur-xl dark:border-[#7DD3FC]/20 dark:bg-[#050C38]/65">
          <LangSwitch />
          <ThemeToggle />
        </div>
      </header>

      {/* DEDICATED MOBILE & TABLET UPPER PHOTOGRAPH HEADER — full face & headroom visible below header */}
      <div className="relative z-10 h-[230px] w-full overflow-hidden sm:h-[290px] md:h-[330px] lg:hidden">
        <img
          src={LOGIN_BACKDROP_SRC}
          alt=""
          className="animate-auth-photo size-full object-cover object-[18%_12%] select-none"
        />
        {/* Smooth bottom blend into the sky-blue / midnight-navy mathematical background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 dark:hidden"
          style={{
            background:
              "linear-gradient(180deg, rgba(207,232,250,0.08) 0%, rgba(207,232,250,0) 18%, rgba(207,232,250,0) 68%, rgba(207,232,250,0.86) 90%, #CFE8FA 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden dark:block"
          style={{
            background:
              "linear-gradient(180deg, rgba(2,8,38,0.22) 0%, rgba(2,8,38,0.06) 20%, rgba(2,8,38,0.16) 66%, rgba(2,8,38,0.88) 90%, #020826 100%)",
          }}
        />
      </div>

      {/* MAIN AUTHENTICATION STAGE — Right-aligned on desktop, gracefully overlapping on mobile */}
      <main className="relative z-20 mx-auto -mt-9 flex w-full max-w-[1440px] flex-col items-center justify-center px-3.5 pb-[max(2.25rem,env(safe-area-inset-bottom))] sm:-mt-12 sm:px-6 lg:mt-0 lg:min-h-[100dvh] lg:flex-row lg:items-center lg:justify-end lg:px-12 lg:py-20 xl:px-20">
        <div
          key={shakeKey}
          className={`w-full max-w-[454px] ${shakeKey > 0 ? "animate-auth-shake" : ""}`}
        >
          <div className="animate-auth-card">
            <section
              ref={cardRef}
              onPointerMove={handleCardPointerMove}
              onPointerLeave={resetTilt}
              onFocusCapture={(e) => {
                const tag = e.target.tagName;
                if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
                  setIsTyping(true);
                  resetTilt();
                }
              }}
              onBlurCapture={() => setIsTyping(false)}
              style={cardTransformStyle}
              className="relative overflow-hidden rounded-[28px] border border-white/75 bg-[linear-gradient(155deg,rgba(255,255,255,0.78)_0%,rgba(235,247,255,0.68)_52%,rgba(218,239,255,0.62)_100%)] p-6 shadow-[0_24px_64px_-16px_rgba(0,95,210,0.22),0_10px_28px_-10px_rgba(1,5,40,0.10),inset_0_1px_1px_rgba(255,255,255,0.92),inset_0_-1px_1px_rgba(147,197,253,0.3)] backdrop-blur-[24px] backdrop-saturate-[1.55] sm:p-8 dark:border-[#7DD3FC]/22 dark:bg-[linear-gradient(155deg,rgba(9,19,64,0.76)_0%,rgba(5,12,48,0.70)_55%,rgba(3,9,38,0.80)_100%)] dark:shadow-[0_28px_72px_-16px_rgba(0,0,0,0.68),0_0_44px_-14px_rgba(56,189,248,0.24),inset_0_1px_1px_rgba(186,230,253,0.22)]"
            >
              {/* Delicate top glass reflection rim */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/95 to-transparent dark:via-[#BAE6FD]/45"
              />

              {/* Subtle desktop cursor glass sheen (disabled while typing or under reduced motion) */}
              {!reducedMotion && !isTyping && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                  style={{
                    opacity: tilt.active ? 1 : 0,
                    background: `radial-gradient(360px circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.32), transparent 60%)`,
                  }}
                />
              )}

              {/* Signature Integral Reveal border trace */}
              {!reducedMotion && (
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 size-full"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="cardTraceGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#0077FF" />
                      <stop offset="48%" stopColor="#F5A623" />
                      <stop offset="100%" stopColor="#38BDF8" />
                    </linearGradient>
                  </defs>
                  <rect
                    x="1"
                    y="1"
                    width="calc(100% - 2px)"
                    height="calc(100% - 2px)"
                    rx="27"
                    ry="27"
                    fill="none"
                    stroke="url(#cardTraceGrad)"
                    strokeWidth="2"
                    strokeDasharray="1800"
                    className="animate-auth-border"
                  />
                </svg>
              )}

              <div className="relative z-10">{children}</div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
