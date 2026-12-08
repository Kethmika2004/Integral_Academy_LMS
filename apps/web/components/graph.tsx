"use client";
import { useAcademy } from "./shell";
import { velocity } from "@academy/core/math";

export function Graph({
  positive = true,
  negative = true,
  hero = false,
}: {
  positive?: boolean;
  negative?: boolean;
  hero?: boolean;
}) {
  const { t } = useAcademy();
  const x = (s: number) => 72 + s * 70,
    y = (v: number) => 139 - v * 46;
  return (
    <svg
      viewBox="0 0 420 275"
      className="graph"
      role="img"
      aria-label={t("graph")}
    >
      <defs>
        <pattern
          id={hero ? "heroGrid" : "studyGrid"}
          width="23"
          height="23"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 23 0 H 0 V 23"
            fill="none"
            stroke="currentColor"
            opacity=".10"
          />
        </pattern>
      </defs>
      <rect
        width="420"
        height="275"
        fill={"url(#" + (hero ? "heroGrid" : "studyGrid") + ")"}
      />
      {positive && <path d="M72 47V139H212Z" fill="#21b8b3" opacity=".32" />}
      {negative && <path d="M212 139H352V231Z" fill="#ffb84b" opacity=".35" />}
      <g stroke="currentColor" opacity=".6" fill="none">
        <path d="M44 139H385l-6 -4m6 4 -6 4M72 245V25l-4 6m4 -6 4 6" />
      </g>
      <path
        className={hero ? "draw" : ""}
        d={`M${x(0)} ${y(velocity(0))} L${x(4)} ${y(velocity(4))}`}
        stroke="#17b8b6"
        strokeWidth="3.5"
        fill="none"
      />
      {[0, 2, 4].map((s) => (
        <circle
          key={s}
          cx={x(s)}
          cy={y(velocity(s))}
          r="5"
          fill={s === 4 ? "#ffb84b" : "#42d0c7"}
          stroke="currentColor"
        />
      ))}
      <g fill="currentColor" fontFamily="monospace" fontSize="13">
        <text x="48" y="51">
          2
        </text>
        <text x="43" y="235">
          −2
        </text>
        <text x="56" y="156">
          0
        </text>
        <text x="207" y="160">
          2
        </text>
        <text x="348" y="129">
          4
        </text>
        <text x="84" y="24">
          v (m/s)
        </text>
        <text x="370" y="167">
          t (s)
        </text>
      </g>
      {positive && (
        <text x="94" y="120" className="areaLabel">
          +2 m
        </text>
      )}
      {negative && (
        <text x="285" y="168" className="areaLabel">
          −2 m
        </text>
      )}
    </svg>
  );
}
