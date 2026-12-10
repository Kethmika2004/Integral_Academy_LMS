// Signature Hero Mathematical Graph:
// Draws the exact parabola y = x^2 over 0 <= x <= 1 (exact quadratic Bezier M 70 270 Q 170 270 270 70),
// then shades the exact Riemann area between the curve and the horizontal x-axis and reveals ∫₀¹ x² dx = ⅓.
// Axes are properly oriented (+x right, +y up). Immediately shows final state under prefers-reduced-motion.

export function HeroIntegralGraph() {
  return (
    <figure
      aria-label="Graph of y = x squared over 0 to 1 with shaded integral area equal to one third"
      className="pointer-events-none relative mx-auto w-full max-w-[360px] select-none sm:max-w-[400px] lg:ml-auto lg:mr-0 lg:max-w-[430px]"
    >
      <svg
        viewBox="0 0 360 340"
        className="h-auto w-full overflow-visible"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="iaIntegralFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.46" />
            <stop offset="65%" stopColor="#F59E0B" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.04" />
          </linearGradient>
          <linearGradient id="iaCurveStroke" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#FAF6EE" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#F5A623" stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* Delicate unit-square coordinate grid (0 <= x <= 1, 0 <= y <= 1) */}
        <g stroke="#FAF6EE" strokeOpacity="0.08" strokeWidth="1">
          {[120, 170, 220, 270].map((x) => (
            <line key={`gx-${x}`} x1={x} y1={70} x2={x} y2={270} />
          ))}
          {[70, 120, 170, 220].map((y) => (
            <line key={`gy-${y}`} x1={70} y1={y} x2={270} y2={y} />
          ))}
        </g>

        {/* Properly oriented Cartesian axes: +x right, +y up */}
        <g stroke="#FAF6EE" strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round">
          {/* Horizontal x-axis */}
          <line x1="42" y1="270" x2="322" y2="270" />
          <polyline points="315,265 323,270 315,275" fill="none" />
          {/* Vertical y-axis */}
          <line x1="70" y1="296" x2="70" y2="34" />
          <polyline points="65,41 70,33 75,41" fill="none" />
          {/* Unit ticks at x = 1 and y = 1 */}
          <line x1="270" y1="265" x2="270" y2="275" />
          <line x1="65" y1="70" x2="75" y2="70" />
        </g>

        {/* Axis labels */}
        <g fill="#FAF6EE" fillOpacity="0.65" fontSize="13" fontFamily="var(--font-mono)">
          <text x="53" y="287">0</text>
          <text x="266" y="291">1</text>
          <text x="50" y="75">1</text>
          <text x="328" y="274" fontStyle="italic" fontFamily="var(--font-display)">x</text>
          <text x="66" y="24" fontStyle="italic" fontFamily="var(--font-display)">y</text>
        </g>

        {/* Exact shaded area between y = x^2 and the x-axis over 0 <= x <= 1 */}
        <path
          d="M 70 270 Q 170 270 270 70 L 270 270 Z"
          fill="url(#iaIntegralFill)"
          className="animate-integral-area"
        />

        {/* Vertical upper bound x = 1 and horizontal y = 1 reference guides */}
        <g
          stroke="#F5A623"
          strokeOpacity="0.45"
          strokeWidth="1.25"
          strokeDasharray="4 4"
          className="animate-integral-area"
        >
          <line x1="270" y1="70" x2="270" y2="270" />
          <line x1="70" y1="70" x2="270" y2="70" strokeOpacity="0.22" />
        </g>

        {/* Exact parabola y = x^2 over 0 <= x <= 1 (length ~296px, strokeDasharray 320) */}
        <path
          d="M 70 270 Q 170 270 270 70"
          fill="none"
          stroke="url(#iaCurveStroke)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray="320"
          className="animate-integral-curve"
        />

        {/* Endpoint marker at (1, 1) */}
        <circle
          cx="270"
          cy="70"
          r="4.5"
          fill="#F5A623"
          stroke="#010528"
          strokeWidth="2"
          className="animate-integral-label"
        />

        {/* Curve label y = x² positioned cleanly above the curve */}
        <text
          x="166"
          y="134"
          fill="#FAF6EE"
          fontSize="16"
          fontStyle="italic"
          fontFamily="var(--font-display)"
          className="animate-integral-label"
        >
          y = x²
        </text>
      </svg>

      {/* Clean integral evaluation result directly beneath the axes */}
      <figcaption className="animate-integral-label mx-auto mt-1 flex w-fit items-center justify-center gap-2 rounded-full border border-[#FAF6EE]/15 bg-[#050B38]/80 px-5 py-1.5 font-display text-base text-[#FAF6EE] backdrop-blur-md">
        <span className="italic tracking-wide">
          ∫<sub className="text-[11px] not-italic">0</sub>
          <sup className="text-[11px] not-italic">1</sup> x² dx
        </span>
        <span className="text-[#F5A623]">=</span>
        <span className="font-mono text-base font-semibold text-[#F5A623]">⅓</span>
      </figcaption>
    </figure>
  );
}
