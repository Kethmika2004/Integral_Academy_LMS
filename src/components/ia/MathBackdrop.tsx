const floaters = [
  { s: "∫", c: "left-[6%] top-[18%] text-7xl text-primary/40", d: "0s" },
  { s: "∑", c: "right-[8%] top-[12%] text-6xl text-warm/40", d: "1.5s" },
  { s: "π", c: "left-[42%] top-[8%] text-5xl text-electric/40", d: "3s" },
  { s: "∂", c: "right-[30%] bottom-[14%] text-6xl text-primary/30", d: "2s" },
  { s: "√", c: "left-[14%] bottom-[10%] text-6xl text-electric/30", d: "4s" },
  { s: "∞", c: "right-[4%] bottom-[34%] text-5xl text-warm/30", d: "0.8s" },
];

const SINE_WAVE_PATH =
  "M 0 60 C 50 24, 100 24, 150 60 S 250 96, 300 60 S 400 24, 450 60 S 550 96, 600 60 S 700 24, 750 60 S 850 96, 900 60 S 1000 24, 1050 60 S 1150 96, 1200 60";

const COSINE_WAVE_PATH =
  "M 0 60 C 50 92, 100 92, 150 60 S 250 28, 300 60 S 400 92, 450 60 S 550 28, 600 60 S 700 92, 750 60 S 850 28, 900 60 S 1000 92, 1050 60 S 1150 28, 1200 60";

export function MathBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute -left-32 top-10 size-96 rounded-full bg-primary/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 size-96 rounded-full bg-warm/20 blur-3xl" />
      {/* Subtle living sine & cosine horizon waves */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 h-28 opacity-45 [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)]">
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
