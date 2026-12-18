import { useId } from "react";
import { velocity } from "@/lib/motion";
import type { TutorDiagramData } from "@/lib/client";
import { useWords } from "./Forms";
import { InteractiveMathGraph } from "./InteractiveMathGraph";

export function TutorDiagram({ diagram }: { diagram: TutorDiagramData }) {
  const w = useWords();
  const uid = useId().replace(/:/g, "");

  if (diagram.kind === "interactive_plot") {
    return <InteractiveMathGraph spec={diagram} />;
  }

  if (diagram.kind === "velocity-time") {
    const x = (s: number) => 72 + s * 70;
    const y = (v: number) => 139 - v * 46;
    const showPos = diagram.highlight === "positive" || diagram.highlight === "both";
    const showNeg = diagram.highlight === "negative" || diagram.highlight === "both";
    const gridId = `tutorGrid-${uid}`;

    return (
      <figure className="my-3 rounded-2xl border border-border bg-background/85 p-3">
        <figcaption className="mb-2 text-xs font-semibold text-foreground">
          {diagram.title}
        </figcaption>
        <svg
          viewBox="0 0 420 275"
          className="h-auto w-full max-w-full"
          role="img"
          aria-label={diagram.textEquivalent}
        >
          <defs>
            <pattern id={gridId} width="23" height="23" patternUnits="userSpaceOnUse">
              <path d="M 23 0 H 0 V 23" fill="none" stroke="currentColor" opacity=".10" />
            </pattern>
          </defs>
          <rect width="420" height="275" fill={`url(#${gridId})`} />
          {showPos && <path d="M72 47V139H212Z" fill="var(--primary)" opacity=".34" />}
          {showNeg && <path d="M212 139H352V231Z" fill="var(--warm)" opacity=".36" />}
          <g stroke="currentColor" opacity=".65" fill="none">
            <path d="M44 139H385l-6 -4m6 4 -6 4M72 245V25l-4 6m4 -6 4 6" />
          </g>
          <path
            d={`M${x(0)} ${y(velocity(0))} L${x(4)} ${y(velocity(4))}`}
            stroke="var(--primary)"
            strokeWidth="3.5"
            fill="none"
          />
          {[0, 2, 4].map((s) => (
            <circle
              key={s}
              cx={x(s)}
              cy={y(velocity(s))}
              r="5"
              fill={s === 4 && showNeg ? "var(--warm)" : "var(--electric)"}
              stroke="currentColor"
            />
          ))}
          <g fill="currentColor" fontFamily="monospace" fontSize="13">
            <text x="48" y="51">2</text>
            <text x="43" y="235">−2</text>
            <text x="56" y="156">0</text>
            <text x="207" y="160">2</text>
            <text x="348" y="129">4</text>
            <text x="82" y="22">{diagram.yLabel}</text>
            <text x="348" y="114" textAnchor="middle">{diagram.xLabel}</text>
          </g>
          {showPos && (
            <text x="92" y="118" className="areaLabel">
              +2 m
            </text>
          )}
          {showNeg && (
            <text x="278" y="186" className="areaLabel">
              −2 m
            </text>
          )}
        </svg>
        <details className="mt-2 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-semibold text-foreground">
            {w("Text description of diagram", "ප්‍රස්තාරයේ පෙළ විස්තරය")}
          </summary>
          <p className="mt-1 leading-relaxed">{diagram.textEquivalent}</p>
        </details>
      </figure>
    );
  }

  // Inclined plane free-body force diagram
  return (
    <figure className="my-3 rounded-2xl border border-border bg-background/85 p-3">
      <figcaption className="mb-2 text-xs font-semibold text-foreground">
        {diagram.title}
      </figcaption>
      <svg
        viewBox="0 0 420 250"
        className="h-auto w-full max-w-full"
        role="img"
        aria-label={diagram.textEquivalent}
      >
        <defs>
          <marker
            id={`arrow-${uid}`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
          </marker>
        </defs>
        {/* Ground and inclined plane */}
        <line x1="40" y1="210" x2="380" y2="210" stroke="currentColor" strokeWidth="2" opacity=".6" />
        <line x1="60" y1="210" x2="340" y2="70" stroke="var(--primary)" strokeWidth="3" />
        {/* Angle arc */}
        <path d="M 112 210 A 52 52 0 0 0 104 188" fill="none" stroke="var(--warm)" strokeWidth="2" />
        <text x="120" y="201" fill="currentColor" fontSize="14" fontWeight="600">
          {diagram.angleLabel}
        </text>
        {/* Block rotated along plane (-26.57 deg) */}
        <g transform="translate(200,140) rotate(-26.57)">
          <rect
            x="-26"
            y="-34"
            width="52"
            height="34"
            rx="4"
            fill="var(--primary)"
            fillOpacity=".22"
            stroke="var(--primary)"
            strokeWidth="2.5"
          />
          <text x="-7" y="-12" fill="currentColor" fontSize="14" fontWeight="700">
            m
          </text>
          {/* Normal reaction R perpendicular up */}
          <line
            x1="0"
            y1="-34"
            x2="0"
            y2="-92"
            stroke="var(--electric)"
            strokeWidth="2.5"
            markerEnd={`url(#arrow-${uid})`}
          />
          <text x="8" y="-76" fill="var(--electric)" fontSize="13" fontWeight="700">
            R (N)
          </text>
          {/* Conditional friction F up the plane (dashed: rough plane only, opposes downward tendency) */}
          <line
            x1="26"
            y1="-17"
            x2="86"
            y2="-17"
            stroke="var(--warm)"
            strokeWidth="2.5"
            strokeDasharray="5 3"
            markerEnd={`url(#arrow-${uid})`}
          />
          <text x="38" y="-26" fill="var(--warm)" fontSize="11.5" fontWeight="700">
            F (rough only)
          </text>
        </g>
        {/* Weight mg vertically downward from center of mass */}
        <line
          x1="193"
          y1="126"
          x2="193"
          y2="205"
          stroke="currentColor"
          strokeWidth="2.5"
          markerEnd={`url(#arrow-${uid})`}
        />
        <text x="202" y="198" fill="currentColor" fontSize="13" fontWeight="700">
          mg (N)
        </text>
      </svg>
      <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
        {diagram.forces.map((f) => (
          <span key={f.symbol} className="rounded-full border border-border px-2 py-0.5">
            {f.label}
          </span>
        ))}
      </div>
      {diagram.assumptions && (
        <p className="mt-2 text-[11px] text-muted-foreground leading-relaxed">
          {diagram.assumptions}
        </p>
      )}
      <details className="mt-2 text-xs text-muted-foreground">
        <summary className="cursor-pointer font-semibold text-foreground">
          {w("Text description of diagram", "රූප සටහනේ පෙළ විස්තරය")}
        </summary>
        <p className="mt-1 leading-relaxed">{diagram.textEquivalent}</p>
      </details>
    </figure>
  );
}
