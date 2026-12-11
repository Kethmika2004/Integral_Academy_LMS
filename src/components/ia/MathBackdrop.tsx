import { Tex } from "./Tex";

const defaultFloaters = [
  { s: "∫", c: "left-[6%] top-[18%] text-7xl text-primary/40", d: "0s" },
  { s: "∑", c: "right-[8%] top-[12%] text-6xl text-warm/40", d: "1.5s" },
  { s: "π", c: "left-[42%] top-[8%] text-5xl text-electric/40", d: "3s" },
  { s: "∂", c: "right-[30%] bottom-[14%] text-6xl text-primary/30", d: "2s" },
  { s: "√", c: "left-[14%] bottom-[10%] text-6xl text-electric/30", d: "4s" },
  { s: "∞", c: "right-[4%] bottom-[34%] text-5xl text-warm/30", d: "0.8s" },
];

// Positioned in open sky-blue studio margins on desktop so Yasandu's portrait on the left stays clean
const authFloaters = [
  { s: "∫", c: "left-[45%] top-[11%] text-6xl text-[#010528]/[0.16] dark:text-[#7DD3FC]/[0.20]", d: "0s" },
  { s: "∑", c: "right-[4%] top-[10%] text-5xl text-[#B45309]/[0.22] dark:text-[#F5A623]/[0.24]", d: "1.6s" },
  { s: "π", c: "left-[53%] bottom-[22%] text-5xl text-[#0055CC]/[0.18] dark:text-[#38BDF8]/[0.22]", d: "3.1s" },
  { s: "∂", c: "right-[6%] bottom-[16%] text-5xl text-[#010528]/[0.15] dark:text-[#7DD3FC]/[0.18]", d: "2.2s" },
  { s: "√", c: "left-[43%] top-[56%] text-5xl text-[#0077FF]/[0.16] dark:text-[#38BDF8]/[0.20]", d: "4.2s" },
  { s: "∞", c: "right-[42%] top-[7%] text-4xl text-[#B45309]/[0.20] dark:text-[#F5A623]/[0.22]", d: "0.9s" },
];

const authEquations: { tex: string; className: string; delay: string }[] = [
  {
    tex: "\\int_{0}^{1} x^{2}\\,dx = \\frac{1}{3}",
    className: "left-[44%] top-[21%] text-[14px] lg:text-[15px]",
    delay: "0s",
  },
  {
    tex: "e^{i\\pi} + 1 = 0",
    className: "left-[47%] top-[43%] text-[14px] lg:text-[15px]",
    delay: "2.6s",
  },
  {
    tex: "\\sin^{2}\\theta + \\cos^{2}\\theta = 1",
    className: "left-[41%] bottom-[13%] text-[13px] lg:text-[14px]",
    delay: "4.4s",
  },
  {
    tex: "\\frac{d}{dx}(\\sin x) = \\cos x",
    className: "left-[54%] top-[13%] text-[13px] lg:text-[14px]",
    delay: "1.7s",
  },
];

const SINE_WAVE_PATH =
  "M 0 60 C 50 24, 100 24, 150 60 S 250 96, 300 60 S 400 24, 450 60 S 550 96, 600 60 S 700 24, 750 60 S 850 96, 900 60 S 1000 24, 1050 60 S 1150 96, 1200 60";

const COSINE_WAVE_PATH =
  "M 0 60 C 50 92, 100 92, 150 60 S 250 28, 300 60 S 400 92, 450 60 S 550 28, 600 60 S 700 92, 750 60 S 850 28, 900 60 S 1000 92, 1050 60 S 1150 28, 1200 60";

// Sinusoidal curve with shaded area under [0, pi/2] and tangent line for the auth diagram
const AUTH_SINE_CURVE =
  "M 28 110 C 66 42, 104 42, 142 110 S 218 178, 256 110 S 332 42, 370 110";
const AUTH_SHADED_INTEGRAL =
  "M 28 110 C 66 42, 104 42, 142 110 L 142 110 L 28 110 Z";

export function MathBackdrop({ variant = "default" }: { variant?: "default" | "auth" }) {
  const isAuth = variant === "auth";
  const floaters = isAuth ? authFloaters : defaultFloaters;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none overflow-hidden">
      {/* Square graph-paper grid */}
      <div
        className={
          isAuth
            ? "bg-grid absolute inset-0 opacity-75 [mask-image:linear-gradient(105deg,transparent_0%,transparent_28%,rgba(0,0,0,0.45)_46%,black_68%,black_100%)] dark:opacity-65"
            : "bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
        }
      />

      {/* Soft ambient light accents */}
      {!isAuth && (
        <>
          <div className="pointer-events-none absolute -left-32 top-10 size-96 rounded-full bg-primary/25 blur-3xl" />
          <div className="pointer-events-none absolute -right-20 bottom-0 size-96 rounded-full bg-warm/20 blur-3xl" />
        </>
      )}
      {isAuth && (
        <>
          <div className="pointer-events-none absolute right-[12%] top-[8%] size-[26rem] rounded-full bg-[#38BDF8]/18 blur-3xl dark:bg-[#0077FF]/22" />
          <div className="pointer-events-none absolute bottom-[4%] right-[4%] size-[22rem] rounded-full bg-[#F5A623]/14 blur-3xl dark:bg-[#F5A623]/14" />
        </>
      )}

      {/* Subtle coordinate-system markings + living sine curve with tangent, shaded integral area & moving amber point (auth desktop open sky-blue space) */}
      {isAuth && (
        <div className="pointer-events-none absolute left-[41%] top-[56%] hidden w-[360px] opacity-80 xl:block">
          <svg viewBox="0 0 400 200" className="h-auto w-full overflow-visible">
            <defs>
              <linearGradient id="authIntegralFill" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#0077FF" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.03" />
              </linearGradient>
              <linearGradient id="authSineStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0055CC" stopOpacity="0.45" />
                <stop offset="50%" stopColor="#0077FF" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.35" />
              </linearGradient>
            </defs>

            {/* Coordinate axes */}
            <line
              x1="12"
              y1="110"
              x2="386"
              y2="110"
              stroke="currentColor"
              strokeWidth="1"
              className="text-[#010528]/22 dark:text-[#BAE6FD]/25"
            />
            <line
              x1="28"
              y1="26"
              x2="28"
              y2="188"
              stroke="currentColor"
              strokeWidth="1"
              className="text-[#010528]/22 dark:text-[#BAE6FD]/25"
            />
            {/* Axis arrowheads & tick marks */}
            <path
              d="M 382 107 L 388 110 L 382 113 M 25 30 L 28 24 L 31 30"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              className="text-[#010528]/25 dark:text-[#BAE6FD]/30"
            />
            {[85, 142, 199, 256, 313].map((tx) => (
              <line
                key={tx}
                x1={tx}
                y1="106"
                x2={tx}
                y2="114"
                stroke="currentColor"
                strokeWidth="1"
                className="text-[#010528]/20 dark:text-[#BAE6FD]/25"
              />
            ))}
            {[58, 162].map((ty) => (
              <line
                key={ty}
                x1="24"
                y1={ty}
                x2="32"
                y2={ty}
                stroke="currentColor"
                strokeWidth="1"
                className="text-[#010528]/20 dark:text-[#BAE6FD]/25"
              />
            ))}
            <text
              x="16"
              y="124"
              className="fill-[#010528]/35 font-mono text-[9px] dark:fill-[#BAE6FD]/40"
            >
              O
            </text>
            <text
              x="384"
              y="125"
              className="fill-[#010528]/35 font-display text-[10px] italic dark:fill-[#BAE6FD]/40"
            >
              x
            </text>
            <text
              x="15"
              y="32"
              className="fill-[#010528]/35 font-display text-[10px] italic dark:fill-[#BAE6FD]/40"
            >
              y
            </text>

            {/* Small shaded integral area under first positive arch */}
            <path d={AUTH_SHADED_INTEGRAL} fill="url(#authIntegralFill)" />

            {/* Gently appearing tangent line at the inflection/crest */}
            <line
              x1="46"
              y1="59"
              x2="124"
              y2="59"
              stroke="#F5A623"
              strokeWidth="1.35"
              strokeDasharray="4 4"
              className="animate-auth-tangent"
            />
            <circle cx="85" cy="59" r="2.8" fill="#F5A623" className="animate-auth-tangent" />

            {/* Sinusoidal path */}
            <path
              id="auth-sine-motion-path"
              d={AUTH_SINE_CURVE}
              fill="none"
              stroke="url(#authSineStroke)"
              strokeWidth="1.9"
              strokeLinecap="round"
            />

            {/* Moving amber point tracing the sinusoidal curve */}
            <circle r="4.2" fill="#F5A623" opacity="0.92">
              <animateMotion dur="9s" repeatCount="indefinite" path={AUTH_SINE_CURVE} />
            </circle>
            <circle r="8.5" fill="#F5A623" opacity="0.22">
              <animateMotion dur="9s" repeatCount="indefinite" path={AUTH_SINE_CURVE} />
            </circle>
          </svg>
        </div>
      )}

      {/* Slowly drifting mathematically correct equations rendered via KaTeX (Tex) */}
      {isAuth &&
        authEquations.map((eq) => (
          <div
            key={eq.tex}
            className={`animate-auth-drift pointer-events-none absolute hidden font-medium text-[#010528]/[0.26] lg:block dark:text-[#BAE6FD]/[0.26] ${eq.className}`}
            style={{ animationDelay: eq.delay }}
          >
            <Tex decorative>{eq.tex}</Tex>
          </div>
        ))}

      {/* Subtle living sine & cosine horizon waves */}
      <div
        className={
          isAuth
            ? "pointer-events-none absolute inset-x-0 bottom-2 h-24 opacity-40 [mask-image:linear-gradient(to_right,transparent_0%,transparent_30%,black_52%,black_90%,transparent_100%)] dark:opacity-50"
            : "pointer-events-none absolute inset-x-0 bottom-3 h-28 opacity-45 [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)]"
        }
      >
        <svg
          viewBox="0 0 1200 120"
          preserveAspectRatio="none"
          className="animate-wave absolute inset-y-0 left-0 h-full w-[200%]"
        >
          <path
            d={SINE_WAVE_PATH}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
            strokeOpacity="0.5"
          />
        </svg>
        <svg
          viewBox="0 0 1200 120"
          preserveAspectRatio="none"
          className="animate-wave-slow absolute inset-y-0 left-0 h-full w-[200%]"
        >
          <path
            d={COSINE_WAVE_PATH}
            fill="none"
            stroke="var(--warm)"
            strokeWidth="1.6"
            strokeDasharray="6 6"
            strokeOpacity="0.45"
          />
        </svg>
      </div>

      {/* Floating mathematical symbols */}
      {floaters.map((f) => (
        <span
          key={f.s}
          aria-hidden
          className={`animate-float pointer-events-none absolute hidden font-display italic md:block ${f.c}`}
          style={{ animationDelay: f.d }}
        >
          {f.s}
        </span>
      ))}
    </div>
  );
}
