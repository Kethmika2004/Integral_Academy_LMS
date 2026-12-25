import React, { useState } from "react";
import { Modal, Pressable, SafeAreaView, StyleSheet, Text, View } from "react-native";
import Svg, { Line, Path, Circle, Polygon, Rect, Text as SvgText, G } from "react-native-svg";
import type { Palette } from "../theme";
import type { ProfileMark, ProfileTopicAccuracy, TutorDiagramData } from "../types";

export function VelocitySvg({
  palette,
  highlight = "both",
  xLabel = "Time t (s)",
  yLabel = "Velocity v (m/s)",
}: {
  palette: Palette;
  highlight?: "positive" | "negative" | "both" | "none";
  xLabel?: string;
  yLabel?: string;
}) {
  const showPos = highlight === "positive" || highlight === "both";
  const showNeg = highlight === "negative" || highlight === "both";
  const x = (t: number) => 64 + t * 68;
  const y = (v: number) => 126 - v * 42;

  return (
    <Svg viewBox="0 0 380 245" width="100%" height={205}>
      <Rect width="380" height="245" rx="12" fill={palette.bgSoft} />
      {showPos && (
        <Path d={`M${x(0)} ${y(2)} V${y(0)} H${x(2)} Z`} fill={palette.primary} opacity={0.28} />
      )}
      {showNeg && (
        <Path d={`M${x(2)} ${y(0)} H${x(4)} V${y(-2)} Z`} fill={palette.warm} opacity={0.32} />
      )}
      {/* Axes */}
      <Line x1={38} y1={y(0)} x2={358} y2={y(0)} stroke={palette.muted} strokeWidth={1.5} />
      <Line x1={x(0)} y1={226} x2={x(0)} y2={22} stroke={palette.muted} strokeWidth={1.5} />
      {/* Velocity line v(t) = 2 - t */}
      <Line
        x1={x(0)}
        y1={y(2)}
        x2={x(4)}
        y2={y(-2)}
        stroke={palette.primary}
        strokeWidth={3.2}
      />
      {[
        [0, 2],
        [2, 0],
        [4, -2],
      ].map(([t, v]) => (
        <Circle
          key={t}
          cx={x(t)}
          cy={y(v)}
          r={5}
          fill={t === 4 && showNeg ? palette.warm : palette.primary}
          stroke={palette.text}
          strokeWidth={1}
        />
      ))}
      <SvgText x={42} y={y(2) + 4} fill={palette.text} fontSize={12}>
        2
      </SvgText>
      <SvgText x={36} y={y(-2) + 4} fill={palette.text} fontSize={12}>
        −2
      </SvgText>
      <SvgText x={50} y={y(0) + 15} fill={palette.text} fontSize={12}>
        0
      </SvgText>
      <SvgText x={x(2) - 4} y={y(0) + 16} fill={palette.text} fontSize={12}>
        2
      </SvgText>
      <SvgText x={x(4) - 4} y={y(0) - 8} fill={palette.text} fontSize={12}>
        4
      </SvgText>
      <SvgText x={72} y={24} fill={palette.text} fontSize={12} fontWeight="bold">
        {yLabel}
      </SvgText>
      <SvgText x={304} y={y(0) - 22} fill={palette.text} fontSize={11.5} fontWeight="bold">
        {xLabel}
      </SvgText>
      {showPos && (
        <SvgText x={84} y={108} fill={palette.text} fontSize={13} fontWeight="bold">
          +2 m
        </SvgText>
      )}
      {showNeg && (
        <SvgText x={262} y={170} fill={palette.text} fontSize={13} fontWeight="bold">
          −2 m
        </SvgText>
      )}
    </Svg>
  );
}

export function TutorDiagramView({
  diagram,
  palette,
}: {
  diagram: TutorDiagramData;
  palette: Palette;
}) {
  const [enlarged, setEnlarged] = useState(false);

  if (diagram.kind === "dynamic_graph") {
    const W = 360;
    const H = 225;
    const PAD = 30;
    const [xMin, xMax] = diagram.domain;
    const [yMin, yMax] = diagram.range;
    const toX = (x: number) => PAD + ((x - xMin) / Math.max(1e-6, xMax - xMin)) * (W - PAD * 2);
    const toY = (y: number) => H - PAD - ((y - yMin) / Math.max(1e-6, yMax - yMin)) * (H - PAD * 2);
    const xAxisY = Math.min(H - PAD, Math.max(PAD, toY(0)));
    const yAxisX = Math.min(W - PAD, Math.max(PAD, toX(0)));

    const renderSvg = (heightPx: number) => (
      <Svg viewBox={`0 0 ${W} ${H}`} width="100%" height={heightPx}>
        <Rect width={W} height={H} rx="12" fill={palette.bgSoft} />
        <Line x1={PAD} y1={xAxisY} x2={W - PAD} y2={xAxisY} stroke={palette.muted} strokeWidth={1.3} />
        <Line x1={yAxisX} y1={PAD} x2={yAxisX} y2={H - PAD} stroke={palette.muted} strokeWidth={1.3} />
        {diagram.curves.map((c) => (
          <G key={c.id}>
            {(c.vertical_asymptotes || []).map((va, idx) => (
              <Line
                key={`va-${idx}`}
                x1={toX(va.x)}
                y1={PAD}
                x2={toX(va.x)}
                y2={H - PAD}
                stroke="#ef4444"
                strokeWidth={1.5}
                strokeDasharray="5,4"
              />
            ))}
            {(c.branches || []).map((br, bi) => {
              if (!br || br.length < 2) return null;
              const d = br
                .map((pt, pi) => `${pi === 0 ? "M" : "L"}${toX(pt[0]).toFixed(1)} ${toY(pt[1]).toFixed(1)}`)
                .join(" ");
              return <Path key={`b-${bi}`} d={d} fill="none" stroke={c.color} strokeWidth={2.5} />;
            })}
            {(c.holes || []).map((h, hi) => (
              <Circle key={`h-${hi}`} cx={toX(h.x)} cy={toY(h.y)} r={5} fill={palette.bgSoft} stroke={c.color} strokeWidth={2.2} />
            ))}
            {(c.markers || []).slice(0, 6).map((mk, mi) => (
              <Circle key={`m-${mi}`} cx={toX(mk.x)} cy={toY(mk.y)} r={4} fill={c.color} stroke={palette.bg} strokeWidth={1.2} />
            ))}
          </G>
        ))}
        {(diagram.extra_markers || []).map((mk, ei) => (
          <Circle key={`em-${ei}`} cx={toX(mk.x)} cy={toY(mk.y)} r={5} fill="#ef4444" stroke={palette.bg} strokeWidth={1.5} />
        ))}
      </Svg>
    );

    return (
      <View style={[styles.box, { borderColor: palette.border, backgroundColor: palette.bg }]}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={[styles.title, { color: palette.text, flex: 1 }]}>{diagram.title_en}</Text>
          <Pressable onPress={() => setEnlarged(true)} style={{ paddingHorizontal: 8, paddingVertical: 3 }}>
            <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>Enlarge ⤢</Text>
          </Pressable>
        </View>
        {renderSvg(205)}
        {diagram.summary_note ? <Text style={[styles.caption, { color: palette.muted }]}>{diagram.summary_note}</Text> : null}
        <Modal visible={enlarged} animationType="fade" onRequestClose={() => setEnlarged(false)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: palette.bg, padding: 16, justifyContent: "center" }}>
            <Text style={[styles.title, { color: palette.text, marginBottom: 10 }]}>{diagram.title_en}</Text>
            {renderSvg(320)}
            <Pressable
              onPress={() => setEnlarged(false)}
              style={{ marginTop: 16, alignSelf: "center", backgroundColor: palette.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 }}
            >
              <Text style={{ color: "#fff", fontWeight: "700" }}>Close</Text>
            </Pressable>
          </SafeAreaView>
        </Modal>
      </View>
    );
  }

  if (diagram.kind === "vertical_circle_diagram") {
    const cx = 180;
    const cy = 135;
    const R = 72;
    const toX = (nx: number) => cx + nx * R;
    const toY = (ny: number) => cy - ny * R;
    const qx = toX(diagram.q_norm[0]);
    const qy = toY(diagram.q_norm[1]);
    const hx = toX(diagram.h_norm[0]);
    const hy = toY(diagram.h_norm[1]);
    const projD = (diagram.projectile_points || [])
      .map((pt, i) => `${i === 0 ? "M" : "L"}${toX(pt[0]).toFixed(1)} ${toY(pt[1]).toFixed(1)}`)
      .join(" ");

    const renderVc = (heightPx: number) => (
      <Svg viewBox="0 0 360 245" width="100%" height={heightPx}>
        <Rect width={360} height={245} rx="12" fill={palette.bgSoft} />
        <Circle cx={cx} cy={cy} r={R} fill="none" stroke={palette.muted} strokeWidth={1.5} strokeDasharray="4,4" />
        <Line x1={cx} y1={cy} x2={qx} y2={qy} stroke={palette.primary} strokeWidth={1.8} />
        {projD ? <Path d={projD} fill="none" stroke={palette.warm} strokeWidth={2.4} strokeDasharray="5,3" /> : null}
        <Circle cx={cx} cy={cy} r={3.5} fill={palette.text} />
        <Circle cx={toX(0)} cy={toY(-1)} r={4} fill={palette.primary} />
        <Circle cx={qx} cy={qy} r={5} fill={palette.warm} />
        <Circle cx={hx} cy={hy} r={5} fill="#10b981" />
        <SvgText x={qx + 7} y={qy + 4} fill={palette.warm} fontSize={11} fontWeight="bold">Q</SvgText>
        <SvgText x={hx - 10} y={hy - 8} fill="#10b981" fontSize={11} fontWeight="bold">H</SvgText>
      </Svg>
    );

    return (
      <View style={[styles.box, { borderColor: palette.border, backgroundColor: palette.bg }]}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={[styles.title, { color: palette.text, flex: 1 }]}>{diagram.title_en}</Text>
          <Pressable onPress={() => setEnlarged(true)} style={{ paddingHorizontal: 8, paddingVertical: 3 }}>
            <Text style={{ color: palette.primary, fontSize: 11, fontWeight: "700" }}>Enlarge ⤢</Text>
          </Pressable>
        </View>
        {renderVc(205)}
        <Text style={[styles.caption, { color: palette.muted }]}>
          {diagram.cos_theta_label} · {diagram.h_max_label} · {diagram.delta_x_label}
        </Text>
        <Modal visible={enlarged} animationType="fade" onRequestClose={() => setEnlarged(false)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: palette.bg, padding: 16, justifyContent: "center" }}>
            <Text style={[styles.title, { color: palette.text, marginBottom: 10 }]}>{diagram.title_en}</Text>
            {renderVc(310)}
            <Pressable
              onPress={() => setEnlarged(false)}
              style={{ marginTop: 16, alignSelf: "center", backgroundColor: palette.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 }}
            >
              <Text style={{ color: "#fff", fontWeight: "700" }}>Close</Text>
            </Pressable>
          </SafeAreaView>
        </Modal>
      </View>
    );
  }

  if (diagram.kind === "unit_circle_diagram") {
    const cx = 180;
    const cy = 128;
    const R = 80;
    const rad = ((diagram.angle_deg || 38) * Math.PI) / 180;
    const px = cx + Math.cos(rad) * R;
    const py = cy - Math.sin(rad) * R;
    return (
      <View style={[styles.box, { borderColor: palette.border, backgroundColor: palette.bg }]}>
        <Text style={[styles.title, { color: palette.text }]}>{diagram.title_en}</Text>
        <Svg viewBox="0 0 360 256" width="100%" height={210}>
          <Rect width={360} height={256} rx="12" fill={palette.bgSoft} />
          <Line x1={40} y1={cy} x2={320} y2={cy} stroke={palette.muted} strokeWidth={1.3} />
          <Line x1={cx} y1={22} x2={cx} y2={234} stroke={palette.muted} strokeWidth={1.3} />
          <Circle cx={cx} cy={cy} r={R} fill="none" stroke={palette.primary} strokeWidth={2.2} />
          <Polygon points={`${cx},${cy} ${px.toFixed(1)},${cy} ${px.toFixed(1)},${py.toFixed(1)}`} fill={palette.primary} opacity={0.16} />
          <Line x1={cx} y1={cy} x2={px} y2={cy} stroke={palette.primary} strokeWidth={2.6} />
          <Line x1={px} y1={cy} x2={px} y2={py} stroke={palette.warm} strokeWidth={2.6} />
          <Line x1={cx} y1={cy} x2={px} y2={py} stroke="#10b981" strokeWidth={2.6} />
          <Circle cx={px} cy={py} r={5} fill={palette.warm} />
          <SvgText x={px + 6} y={py - 6} fill={palette.text} fontSize={11} fontWeight="bold">P(cos x, sin x)</SvgText>
          <SvgText x={(cx + px) / 2 - 10} y={cy + 14} fill={palette.primary} fontSize={11} fontWeight="bold">cos x</SvgText>
          <SvgText x={px + 6} y={(cy + py) / 2 + 4} fill={palette.warm} fontSize={11} fontWeight="bold">sin x</SvgText>
          <SvgText x={(cx + px) / 2 - 14} y={(cy + py) / 2 - 6} fill="#10b981" fontSize={11} fontWeight="bold">r = 1</SvgText>
        </Svg>
        <Text style={[styles.caption, { color: palette.muted }]}>sin²x + cos²x = 1 · {diagram.textEquivalent}</Text>
      </View>
    );
  }

  if (diagram.kind === "velocity-time") {
    return (
      <View style={[styles.box, { borderColor: palette.border, backgroundColor: palette.bg }]}>
        <Text style={[styles.title, { color: palette.text }]}>{diagram.title}</Text>
        <VelocitySvg
          palette={palette}
          highlight={diagram.highlight}
          xLabel={diagram.xLabel}
          yLabel={diagram.yLabel}
        />
        <Text style={[styles.caption, { color: palette.muted }]}>{diagram.textEquivalent}</Text>
      </View>
    );
  }

  if (diagram.kind === "interactive_plot") {
    return (
      <View style={[styles.box, { borderColor: palette.border, backgroundColor: palette.bg }]}>
        <Text style={[styles.title, { color: palette.text }]}>{diagram.title_en}</Text>
        <Text style={[styles.caption, { color: palette.muted }]}>
          Axes: {diagram.xLabel} ∈ [{diagram.domain[0]}, {diagram.domain[1]}], {diagram.yLabel} ∈ [{diagram.range[0]}, {diagram.range[1]}]
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.box, { borderColor: palette.border, backgroundColor: palette.bg }]}>
      <Text style={[styles.title, { color: palette.text }]}>{diagram.title}</Text>
      <Svg viewBox="0 0 380 220" width="100%" height={190}>
        <Rect width="380" height="220" rx="12" fill={palette.bgSoft} />
        <Line x1={32} y1={188} x2={350} y2={188} stroke={palette.muted} strokeWidth={2} />
        <Line x1={52} y1={188} x2={316} y2={58} stroke={palette.primary} strokeWidth={3} />
        <SvgText x={106} y={180} fill={palette.warm} fontSize={14} fontWeight="bold">
          {diagram.angleLabel}
        </SvgText>
        <G transform="translate(184, 123) rotate(-26.57)">
          <Rect
            x={-24}
            y={-30}
            width={48}
            height={30}
            rx={4}
            fill={palette.primary}
            fillOpacity={0.22}
            stroke={palette.primary}
            strokeWidth={2}
          />
          <SvgText x={-6} y={-11} fill={palette.text} fontSize={13} fontWeight="bold">
            m
          </SvgText>
          <Line x1={0} y1={-30} x2={0} y2={-82} stroke={palette.primary} strokeWidth={2.5} />
          <SvgText x={8} y={-68} fill={palette.primary} fontSize={12} fontWeight="bold">
            R (N)
          </SvgText>
          <Line
            x1={24}
            y1={-15}
            x2={78}
            y2={-15}
            stroke={palette.warm}
            strokeWidth={2.5}
            strokeDasharray="5,3"
          />
          <SvgText x={32} y={-24} fill={palette.warm} fontSize={11} fontWeight="bold">
            F (rough only)
          </SvgText>
        </G>
        <Line x1={178} y1={110} x2={178} y2={182} stroke={palette.text} strokeWidth={2.5} />
        <SvgText x={186} y={176} fill={palette.text} fontSize={12} fontWeight="bold">
          mg (N)
        </SvgText>
      </Svg>
      {diagram.assumptions ? (
        <Text style={[styles.caption, { color: palette.text, fontWeight: "600" }]}>
          {diagram.assumptions}
        </Text>
      ) : null}
      <Text style={[styles.caption, { color: palette.muted }]}>{diagram.textEquivalent}</Text>
    </View>
  );
}

export function MarksTrendChart({ marks, palette }: { marks: ProfileMark[]; palette: Palette }) {
  const scored = marks.filter((m) => m.status === "scored" && m.percentage !== null);
  if (!scored.length) return null;
  const width = 340;
  const height = 160;
  const padX = 36;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const xAt = (i: number) =>
    scored.length === 1 ? padX + plotW / 2 : padX + (i / (scored.length - 1)) * plotW;
  const yAt = (pct: number) => padY + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;

  const linePath = scored
    .map((m, i) => `${i === 0 ? "M" : "L"} ${xAt(i)} ${yAt(Number(m.percentage || 0))}`)
    .join(" ");

  return (
    <Svg viewBox={`0 0 ${width} ${height}`} width="100%" height={155}>
      <Rect width={width} height={height} rx={12} fill={palette.bgSoft} />
      {[0, 50, 100].map((v) => (
        <G key={v}>
          <Line
            x1={padX}
            y1={yAt(v)}
            x2={width - padX}
            y2={yAt(v)}
            stroke={palette.border}
            strokeWidth={1}
          />
          <SvgText x={6} y={yAt(v) + 4} fill={palette.muted} fontSize={10}>
            {v}%
          </SvgText>
        </G>
      ))}
      <Path d={linePath} stroke={palette.primary} strokeWidth={2.5} fill="none" />
      {scored.map((m, i) => (
        <G key={m.id}>
          <Circle cx={xAt(i)} cy={yAt(Number(m.percentage || 0))} r={4.5} fill={palette.primary} />
          {m.batch_avg_pct !== null && (
            <Circle cx={xAt(i)} cy={yAt(m.batch_avg_pct)} r={3.5} fill={palette.warm} />
          )}
        </G>
      ))}
    </Svg>
  );
}

export function TopicRadarSvg({
  topics,
  palette,
}: {
  topics: ProfileTopicAccuracy[];
  palette: Palette;
}) {
  const items = topics.slice(0, 6);
  if (items.length < 3) return null;

  const width = 320;
  const height = 250;
  const cx = 160;
  const cy = 126;
  const radius = 80;
  const rings = [25, 50, 75, 100];

  const pt = (index: number, pct: number) => {
    const angle = -Math.PI / 2 + (index / items.length) * Math.PI * 2;
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const dataPts = items
    .map((t, i) => {
      const p = pt(i, t.avg_pct);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <Svg viewBox={`0 0 ${width} ${height}`} width="100%" height={225}>
      <Rect width={width} height={height} rx={12} fill={palette.bgSoft} />
      {rings.map((ring) => (
        <Polygon
          key={ring}
          points={items
            .map((_, i) => {
              const p = pt(i, ring);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(" ")}
          fill="none"
          stroke={palette.border}
          strokeWidth={1}
          strokeDasharray={ring === 100 ? undefined : "3,3"}
        />
      ))}
      {items.map((t, i) => {
        const edge = pt(i, 100);
        const label = pt(i, 124);
        const anchor =
          Math.abs(label.x - cx) < 12 ? "middle" : label.x > cx ? "start" : "end";
        return (
          <G key={t.topic}>
            <Line x1={cx} y1={cy} x2={edge.x} y2={edge.y} stroke={palette.border} strokeWidth={1} />
            <SvgText
              x={label.x}
              y={label.y + 4}
              textAnchor={anchor}
              fill={palette.text}
              fontSize={10.5}
              fontWeight="bold"
            >
              {t.topic}
            </SvgText>
          </G>
        );
      })}
      <Polygon
        points={dataPts}
        fill={palette.primary}
        fillOpacity={0.24}
        stroke={palette.primary}
        strokeWidth={2.4}
      />
      {items.map((t, i) => {
        const p = pt(i, t.avg_pct);
        return <Circle key={`dot-${t.topic}`} cx={p.x} cy={p.y} r={4} fill={palette.primary} />;
      })}
    </Svg>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 10,
    marginTop: 10,
    gap: 6,
  },
  title: {
    fontSize: 12,
    fontWeight: "700",
  },
  caption: {
    fontSize: 11,
    lineHeight: 16,
  },
});
