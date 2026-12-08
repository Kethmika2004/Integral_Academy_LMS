const floaters = [
  { s: "∫", c: "left-[6%] top-[18%] text-7xl text-primary/40", d: "0s" },
  { s: "∑", c: "right-[8%] top-[12%] text-6xl text-warm/40", d: "1.5s" },
  { s: "π", c: "left-[42%] top-[8%] text-5xl text-electric/40", d: "3s" },
  { s: "∂", c: "right-[30%] bottom-[14%] text-6xl text-primary/30", d: "2s" },
  { s: "√", c: "left-[14%] bottom-[10%] text-6xl text-electric/30", d: "4s" },
  { s: "∞", c: "right-[4%] bottom-[34%] text-5xl text-warm/30", d: "0.8s" },
];

export function MathBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {" "}
      <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute -left-32 top-10 size-96 rounded-full bg-primary/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 size-96 rounded-full bg-warm/20 blur-3xl" />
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
