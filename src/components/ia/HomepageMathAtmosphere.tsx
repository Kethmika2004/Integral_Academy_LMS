import { useEffect, useState, type RefObject } from "react";

const SINE_WAVE_PATH =
  "M 0 56 C 50 20, 100 20, 150 56 S 250 92, 300 56 S 400 20, 450 56 S 550 92, 600 56 S 700 20, 750 56 S 850 92, 900 56 S 1000 20, 1050 56 S 1150 92, 1200 56";

/**
 * One-shot viewport reveal that works when scrolling down OR back up to a section.
 * - Defaults to visible so SSR, no-JS, reduced-motion, and missing observers stay 100% readable.
 * - Once revealed, stays visible permanently.
 */
export function useRevealOnce(ref: RefObject<HTMLElement | null>) {
  const [armed, setArmed] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (typeof window === "undefined" || !el) return;
    if (typeof window.IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rect = el.getBoundingClientRect();
    const inViewportNow = rect.top < window.innerHeight * 0.92 && rect.bottom > 24;
    if (inViewportNow) return;

    setArmed(true);
    setVisible(false);

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [ref]);

  return { armed, visible };
}

/**
 * Smooth bidirectional scroll reveal for the About showcase:
 * gently reveals the section and portrait whenever the visitor scrolls down OR scrolls back up into it.
 * Defaults to visible under SSR, no-JS, missing IntersectionObserver, or prefers-reduced-motion.
 */
export function useScrollReveal(ref: RefObject<HTMLElement | null>) {
  const [armed, setArmed] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (typeof window === "undefined" || !el) return;
    if (typeof window.IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rect = el.getBoundingClientRect();
    const inViewportNow =
      rect.top < window.innerHeight * 0.72 && rect.bottom > window.innerHeight * 0.15;
    setArmed(true);
    setVisible(inViewportNow);

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setVisible(true);
        } else {
          // Reset cleanly once the section leaves the active viewing zone
          // so scrolling down OR scrolling back up smoothly replays the slow entrance.
          setVisible(false);
        }
      },
      { threshold: 0.05, rootMargin: "-14% 0px -14% 0px" },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [ref]);

  return { armed, visible };
}

/**
 * Subtle mathematical background atmosphere brought from the login backdrop
 * onto the public homepage below the hero. Strictly decorative and non-interactive.
 */
export function HomepageMathAtmosphere() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 select-none overflow-hidden"
    >
      {/* Faint square graph-paper grid */}
      <div className="bg-grid absolute inset-0 opacity-65 [mask-image:linear-gradient(to_bottom,transparent_0%,black_8%,black_90%,transparent_100%)] dark:opacity-55" />

      {/* Soft navy & amber ambient depth */}
      <div className="absolute -left-40 top-24 size-[26rem] rounded-full bg-primary/10 blur-3xl dark:bg-primary/15" />
      <div className="absolute -right-32 top-[42%] size-[24rem] rounded-full bg-warm/10 blur-3xl dark:bg-warm/12" />

      {/* Sparse floating mathematical symbols in open margins */}
      <span
        aria-hidden="true"
        className="animate-float absolute left-[2.5%] top-[7%] hidden font-display text-7xl italic text-primary/[0.11] xl:block dark:text-primary/[0.18]"
        style={{ animationDelay: "0s" }}
      >
        ∫
      </span>
      <span
        aria-hidden="true"
        className="animate-float absolute right-[3%] top-[34%] hidden font-display text-6xl italic text-warm/[0.16] xl:block dark:text-warm/[0.2]"
        style={{ animationDelay: "1.6s" }}
      >
        π
      </span>
      <span
        aria-hidden="true"
        className="animate-float absolute left-[3%] top-[64%] hidden font-display text-6xl italic text-electric/[0.14] xl:block dark:text-electric/[0.18]"
        style={{ animationDelay: "3s" }}
      >
        Σ
      </span>
    </div>
  );
}

/**
 * Single subtle sine-wave horizon divider placed in open breathing room between homepage sections.
 */
export function SubtleSineWaveDivider() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative mx-auto my-2 h-16 max-w-7xl select-none overflow-hidden opacity-45 [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)] dark:opacity-55"
    >
      <svg
        viewBox="0 0 1200 112"
        preserveAspectRatio="none"
        className="animate-wave absolute inset-y-0 left-0 h-full w-[200%]"
      >
        <path
          d={SINE_WAVE_PATH}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="1.75"
          strokeOpacity="0.45"
        />
      </svg>
    </div>
  );
}
