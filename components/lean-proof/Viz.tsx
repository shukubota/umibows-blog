"use client";

import { useId, useState, type PointerEvent, type ReactNode } from "react";
import type { VizKind } from "@/lib/lean-proof/types";
import { Rich } from "./Rich";

const BLUE = "#338ced";
const ORANGE = "#e76624";
const AQUA = "#00a888";
const GRID = "#383838";
const INK = "#efefef";
const MUTED = "#9c9c9c";

const fmt = (v: number, digits = 4) => (Math.abs(v) < 1e-12 ? 0 : v).toFixed(digits);

function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display: string;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-3 text-sm">
      <label htmlFor={id} className="shrink-0 text-gray-300">
        {props.label}
      </label>
      <input
        id={id}
        type="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 0.01}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="h-6 min-w-0 flex-1 accent-sky-400"
      />
      <output htmlFor={id} className="w-20 text-right font-mono text-gray-200">
        {props.display}
      </output>
    </div>
  );
}

interface Row {
  color: string;
  label: string;
  value: string;
  dim?: boolean;
}

function Values({ rows }: { rows: Row[] }) {
  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className={r.dim ? "opacity-40" : ""}>
            <th scope="row" className="py-0.5 text-left font-normal text-gray-300">
              <span
                aria-hidden
                className="mr-2 inline-block h-2.5 w-2.5 rounded-sm"
                style={{ background: r.color }}
              />
              <Rich text={r.label} />
            </th>
            <td className="py-0.5 text-right font-mono text-gray-100">{r.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Caption({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-5 text-gray-400">{children}</p>;
}

/** SVG の viewBox 座標でのポインタ位置 */
function svgPoint(e: PointerEvent<SVGSVGElement>): { x: number; y: number } {
  const matrix = e.currentTarget.getScreenCTM();
  if (!matrix) return { x: 0, y: 0 };
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
  return { x: p.x, y: p.y };
}

function LogicViz({ cursor }: { cursor: number }) {
  const slot = (name: string, filled: boolean, color: string) => (
    <div
      className="flex h-16 w-16 items-center justify-center rounded-lg border-2 font-mono text-xl transition-colors"
      style={{
        borderColor: filled ? color : GRID,
        borderStyle: filled ? "solid" : "dashed",
        background: filled ? color : "transparent",
        color: filled ? "#fff" : MUTED,
      }}
    >
      {name}
    </div>
  );
  return (
    <div className="flex flex-wrap items-center justify-center gap-5 py-6">
      <div className="space-y-2 text-center">
        <div className="flex gap-1">
          {slot("p", true, BLUE)}
          {slot("q", true, ORANGE)}
        </div>
        <Caption>手持ち：h</Caption>
      </div>
      <span aria-hidden className="text-2xl text-gray-500">
        →
      </span>
      <div className="space-y-2 text-center">
        <div className={cursor >= 1 ? "flex gap-4" : "flex gap-1"}>
          {slot("q", cursor >= 2, ORANGE)}
          {slot("p", cursor >= 3, BLUE)}
        </div>
        <Caption>ゴール</Caption>
      </div>
    </div>
  );
}

function CircleViz({ cursor }: { cursor: number }) {
  const [x, setX] = useState(0.9);
  const R = 100;
  const c = Math.cos(x);
  const s = Math.sin(x);
  const px = c * R;
  const py = -s * R;
  const cs = Math.abs(c) * R;
  const ss = Math.abs(s) * R;
  const drag = (e: PointerEvent<SVGSVGElement>) => {
    if (e.type === "pointermove" && e.buttons === 0) return;
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    const p = svgPoint(e);
    setX(Math.atan2(-p.y, p.x));
  };
  const mirror = cursor === 1 || cursor === 2;
  return (
    <div className="space-y-3">
      <svg
        viewBox="-160 -145 320 290"
        className="mx-auto w-full max-w-xs cursor-grab touch-none select-none active:cursor-grabbing"
        role="img"
        aria-label={`単位円。x = ${fmt(x, 2)} のとき cos² は ${fmt(c * c)}、sin² は ${fmt(s * s)}、和は 1`}
        onPointerDown={drag}
        onPointerMove={drag}
      >
        <line x1={-155} x2={155} y1={0} y2={0} stroke={GRID} />
        <line y1={-140} y2={140} x1={0} x2={0} stroke={GRID} />
        <rect
          x={Math.min(0, px)}
          y={s >= 0 ? 0 : -cs}
          width={cs}
          height={cs}
          fill={BLUE}
          fillOpacity={0.45}
        />
        <rect
          x={c >= 0 ? px : px - ss}
          y={Math.min(0, py)}
          width={ss}
          height={ss}
          fill={ORANGE}
          fillOpacity={0.45}
        />
        <circle r={R} fill="none" stroke={MUTED} strokeWidth={1.5} />
        {mirror && (
          <g>
            <line x2={px} y2={-py} stroke={INK} strokeWidth={1.5} strokeDasharray="4 4" />
            <circle cx={px} cy={-py} r={5} fill="#191919" stroke={INK} strokeWidth={2} />
            <text
              x={px + (c >= 0 ? 10 : -10)}
              y={-py + 4}
              fill={INK}
              fontSize={13}
              textAnchor={c >= 0 ? "start" : "end"}
            >
              −x
            </text>
          </g>
        )}
        <line x2={px} stroke={BLUE} strokeWidth={3} />
        <line x1={px} x2={px} y2={py} stroke={ORANGE} strokeWidth={3} />
        <line x2={px} y2={py} stroke={INK} strokeWidth={2} />
        <circle cx={px} cy={py} r={8} fill={INK} stroke="#191919" strokeWidth={2} />
        <text
          x={px + (c >= 0 ? 12 : -12)}
          y={py - 8}
          fill={INK}
          fontSize={13}
          textAnchor={c >= 0 ? "start" : "end"}
        >
          x
        </text>
      </svg>
      <div className="flex h-5 gap-0.5" aria-hidden>
        <div className="rounded-l" style={{ width: `${c * c * 100}%`, background: BLUE }} />
        <div className="rounded-r" style={{ width: `${s * s * 100}%`, background: ORANGE }} />
      </div>
      <Slider label="角度 x" value={x} min={-3.14} max={3.14} display={fmt(x, 2)} onChange={setX} />
      <Values
        rows={[
          { color: BLUE, label: "$\\cos^2 x$（青い正方形）", value: fmt(c * c) },
          { color: ORANGE, label: "$\\sin^2 x$（橙の正方形）", value: fmt(s * s) },
          { color: MUTED, label: "合計", value: fmt(c * c + s * s) },
        ]}
      />
      <Caption>
        {mirror ? (
          <Rich text="点線は $-x$ の点。横の位置 $\cos$ は同じで、縦の位置 $\sin$ は符号だけが逆です。" />
        ) : (
          <Rich text="点をドラッグしてください。正方形の大きさは変わっても、帯の長さ（合計）は変わりません。" />
        )}
      </Caption>
    </div>
  );
}

function SectorViz({ lower }: { lower: boolean }) {
  const [x, setX] = useState(0.75);
  const R = 200;
  const px = R * Math.cos(x);
  const py = -R * Math.sin(x);
  const ty = -R * Math.tan(x);
  return (
    <div className="space-y-3">
      <svg
        viewBox="-12 -262 250 276"
        className="mx-auto w-full max-w-xs"
        role="img"
        aria-label={`面積の比較。内側の三角形 ${fmt(Math.sin(x) / 2)}、扇形 ${fmt(x / 2)}、外側の三角形 ${fmt(Math.tan(x) / 2)}`}
      >
        <polygon
          points={`0,0 ${R},0 ${R},${ty}`}
          fill={AQUA}
          fillOpacity={lower ? 0.45 : 0.08}
          stroke={AQUA}
          strokeOpacity={lower ? 1 : 0.3}
          strokeWidth={2}
        />
        <path
          d={`M0,0 L${R},0 A${R},${R} 0 0 0 ${px},${py} Z`}
          fill={ORANGE}
          fillOpacity={0.6}
          stroke={ORANGE}
          strokeWidth={2}
        />
        <polygon
          points={`0,0 ${R},0 ${px},${py}`}
          fill={BLUE}
          fillOpacity={lower ? 0.08 : 0.8}
          stroke={BLUE}
          strokeOpacity={lower ? 0.3 : 1}
          strokeWidth={2}
        />
        <text x={34} y={-9} fill={INK} fontSize={14}>
          x
        </text>
        <text x={R / 2} y={12} fill={MUTED} fontSize={12} textAnchor="middle">
          1
        </text>
      </svg>
      <Slider label="角度 x" value={x} min={0.05} max={0.9} display={fmt(x, 2)} onChange={setX} />
      <Values
        rows={[
          {
            color: BLUE,
            label: "内側の三角形 $\\tfrac12\\sin x$",
            value: fmt(Math.sin(x) / 2),
            dim: lower,
          },
          { color: ORANGE, label: "扇形 $\\tfrac12 x$", value: fmt(x / 2) },
          {
            color: AQUA,
            label: "外側の三角形 $\\tfrac12\\tan x$",
            value: fmt(Math.tan(x) / 2),
            dim: !lower,
          },
        ]}
      />
      <Caption>半径 1 の扇形です。角度を小さくすると、3つの面積の差が消えていきます。</Caption>
    </div>
  );
}

interface Curve {
  color: string;
  label: string;
  f: (x: number) => number;
}

const sinc = (x: number) => (x === 0 ? 1 : Math.sin(x) / x);
const SQUEEZE: Curve[] = [
  { color: AQUA, label: "上の壁 $1$", f: () => 1 },
  { color: BLUE, label: "$\\sin x / x$", f: sinc },
  { color: ORANGE, label: "下の壁 $\\cos x$", f: Math.cos },
];
const NOT_ZERO: Curve[] = [
  { color: BLUE, label: "$\\sin x / x$", f: sinc },
  { color: ORANGE, label: "分子だけ $\\sin x$", f: Math.sin },
];

function GraphViz({ zero, rightOnly }: { zero: boolean; rightOnly: boolean }) {
  const maxWidth = zero ? 8 : 1.5;
  // 0（全体）〜1（最大ズーム）。幅は等比で縮める
  const [zoom, setZoom] = useState(0);
  const [ratio, setRatio] = useState(0.6);
  const half = maxWidth * Math.pow(0.05 / maxWidth, zoom);
  const x = ratio * half;
  const W = 340;
  const H = 230;
  const depth = 1 - Math.cos(half);
  const [lo, hi] = zero ? [-1.15, 1.25] : [1 - depth * 1.1, 1 + depth * 0.25];
  const sx = (v: number) => ((v + half) / (2 * half)) * W;
  const sy = (v: number) => ((hi - v) / (hi - lo)) * H;
  const curves = zero ? NOT_ZERO : SQUEEZE;
  const path = (f: Curve["f"]) =>
    Array.from({ length: 161 }, (_, i) => {
      const v = -half + (2 * half * i) / 160;
      return `${i ? "L" : "M"}${sx(v).toFixed(2)},${sy(f(v)).toFixed(2)}`;
    }).join("");
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = (svgPoint(e).x / W) * 2 - 1;
    const clamped = Math.max(rightOnly ? 0.005 : -1, Math.min(1, r));
    setRatio(Math.abs(clamped) < 0.005 ? 0.005 : clamped);
  };
  return (
    <div className="space-y-3">
      <svg
        viewBox={`-6 -6 ${W + 12} ${H + 24}`}
        className="w-full touch-pan-y select-none"
        role="img"
        aria-label={`x = ${fmt(x)} のとき sin x / x = ${fmt(sinc(x), 6)}`}
        onPointerDown={move}
        onPointerMove={move}
      >
        <rect width={W} height={H} fill="transparent" />
        {rightOnly && <rect width={W / 2} height={H} fill="#000" fillOpacity={0.45} />}
        <line x1={W / 2} x2={W / 2} y2={H} stroke={GRID} />
        {zero && <line x2={W} y1={sy(0)} y2={sy(0)} stroke={GRID} />}
        {curves.map((c) => (
          <path key={c.label} d={path(c.f)} fill="none" stroke={c.color} strokeWidth={2} />
        ))}
        <line x1={sx(x)} x2={sx(x)} y2={H} stroke={MUTED} strokeDasharray="3 3" />
        {curves.map((c) => (
          <circle
            key={c.label}
            cx={sx(x)}
            cy={sy(c.f(x))}
            r={4.5}
            fill={c.color}
            stroke="#191919"
            strokeWidth={2}
          />
        ))}
        <circle cx={W / 2} cy={sy(1)} r={4.5} fill="#191919" stroke={BLUE} strokeWidth={2} />
        {[-half, 0, half].map((v, i) => (
          <text
            key={i}
            x={sx(v)}
            y={H + 14}
            fill={MUTED}
            fontSize={11}
            textAnchor={(["start", "middle", "end"] as const)[i]}
          >
            {i === 1 ? "0" : fmt(v, 2)}
          </text>
        ))}
      </svg>
      <Slider
        label="0 に寄る"
        value={zoom}
        min={0}
        max={1}
        display={`±${fmt(half, 2)}`}
        onChange={setZoom}
      />
      <Slider
        label="x"
        value={ratio}
        min={rightOnly ? 0.005 : -1}
        max={1}
        step={0.005}
        display={fmt(x)}
        onChange={(v) => setRatio(v === 0 ? 0.005 : v)}
      />
      <Values
        rows={curves.map((c) => ({ color: c.color, label: c.label, value: fmt(c.f(x), 6) }))}
      />
      <Caption>
        {zero ? (
          <Rich text="$\sin x$ は $0$ に向かいますが、分母の $x$ も同じ速さで $0$ に向かうので、比は $1$ に近づきます。" />
        ) : (
          <Rich text="白抜きの点は、$x = 0$ で $\sin x / x$ が定義されないことを表します（極限は $x = 0$ での値を使いません）。" />
        )}
      </Caption>
    </div>
  );
}

export function Viz({ kind, levelId, cursor }: { kind: VizKind; levelId: string; cursor: number }) {
  switch (kind) {
    case "logic":
      return <LogicViz cursor={cursor} />;
    case "circle":
      return <CircleViz cursor={cursor} />;
    case "sector":
      return <SectorViz lower={levelId === "cos-lt-sin-div"} />;
    case "graph":
      return <GraphViz key={levelId} zero={false} rightOnly={levelId === "sinc-right"} />;
    case "graph-zero":
      return <GraphViz key={levelId} zero rightOnly={false} />;
  }
}
