"use client";

import React, { useMemo, useState } from "react";
import { formatMc } from "@/lib/format";
import type { NativeCallout } from "@/lib/types";

interface Props {
  ticker: string;
  currentMc: number;
  requiredMultiple: number;
  callouts: NativeCallout[];
  onSimulatePump?: (multiplier: number) => void;
}

interface ChartPoint {
  idx: number;
  mc: number;
  label: string;
}

export function CoinChart({
  ticker,
  currentMc,
  requiredMultiple,
  callouts,
  onSimulatePump,
}: Props) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Build deterministic, realistic trench chart curve ending at currentMc
  const points = useMemo<ChartPoint[]>(() => {
    const seed = ticker
      .split("")
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const count = 48;
    const minEntry = callouts.reduce(
      (min, c) => Math.min(min, c.entryMc),
      Math.max(6000, currentMc * 0.12)
    );
    const startMc = Math.max(5500, Math.min(minEntry * 0.75, currentMc * 0.2));

    const arr: ChartPoint[] = [];
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      // Smooth exponential trench run + subtle realistic pullbacks
      const base = startMc * Math.pow(currentMc / startMc, Math.pow(t, 0.85));
      const wave1 = Math.sin(i * 0.45 + seed) * 0.11;
      const wave2 = Math.cos(i * 1.1 + seed * 0.5) * 0.05;
      const mc =
        i === count - 1
          ? currentMc
          : Math.max(4500, Math.round(base * (1 + (wave1 + wave2) * (1 - t * 0.4))));
      const minsAgo = (count - 1 - i) * 5;
      arr.push({
        idx: i,
        mc,
        label: minsAgo === 0 ? "NOW" : `-${minsAgo}m`,
      });
    }
    return arr;
  }, [ticker, currentMc, callouts]);

  const width = 920;
  const height = 270;
  const padL = 14;
  const padR = 72;
  const padT = 22;
  const padB = 26;

  const maxMc = Math.max(
    ...points.map((p) => p.mc),
    ...callouts.map((c) => c.entryMc * requiredMultiple * 0.55)
  ) * 1.08;
  const minMc = Math.min(...points.map((p) => p.mc)) * 0.88;
  const range = Math.max(1, maxMc - minMc);

  const xOf = (i: number) =>
    padL + (i / (points.length - 1)) * (width - padL - padR);
  const yOf = (mc: number) =>
    padT + (1 - (mc - minMc) / range) * (height - padT - padB);

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xOf(i).toFixed(1)} ${yOf(p.mc).toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L ${xOf(points.length - 1).toFixed(1)} ${(
    height - padB
  ).toFixed(1)} L ${xOf(0).toFixed(1)} ${(height - padB).toFixed(1)} Z`;

  // Map each callout to the closest point index on the curve for plotted entry pins
  const plottedCallouts = useMemo(() => {
    return callouts.slice(0, 5).map((c) => {
      let bestIdx = 4;
      let bestDiff = Infinity;
      for (let i = 2; i < points.length - 4; i++) {
        const diff = Math.abs(points[i].mc - c.entryMc);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      }
      return { callout: c, idx: bestIdx };
    });
  }, [callouts, points]);

  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => minMc + range * r);
  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1];

  return (
    <div className="border border-white/[0.11] bg-[#07080a]">
      {/* Chart Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.11] px-5 py-3">
        <div className="flex items-center gap-4 font-mono text-xs">
          <span className="font-semibold tracking-[0.1em] text-white uppercase">
            ${ticker} / USD · LIVE 5M TWAP CHART
          </span>
          <span className="text-[#14f195] font-bold">
            {formatMc(activePoint.mc)}
          </span>
          <span className="text-[10px] text-[#525b66]">{activePoint.label}</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden font-mono text-[10px] text-[#8a949e] sm:inline">
            DEMO CONTROLS:
          </span>
          {onSimulatePump && (
            <>
              <button
                type="button"
                onClick={() => onSimulatePump(1.35)}
                className="border border-[#14f195]/40 bg-[#14f195]/10 px-2.5 py-1 font-mono text-[10px] font-bold text-[#14f195] transition hover:bg-[#14f195]/20"
              >
                +35% CANDLE
              </button>
              <button
                type="button"
                onClick={() => onSimulatePump(2.0)}
                className="border border-white/[0.18] bg-black px-2.5 py-1 font-mono text-[10px] font-bold text-white transition hover:border-[#14f195] hover:text-[#14f195]"
              >
                2X SEND
              </button>
            </>
          )}
        </div>
      </div>

      {/* Interactive SVG Chart */}
      <div className="relative w-full overflow-x-auto bg-black px-2 py-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[260px] w-full min-w-[640px]"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="calloutAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14f195" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#14f195" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal 1px Architectural Gridlines */}
          {gridTicks.map((val, idx) => {
            const y = yOf(val);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                />
                <text
                  x={width - padR + 8}
                  y={y + 3}
                  fill="#525b66"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {formatMc(val)}
                </text>
              </g>
            );
          })}

          {/* Area + Sharp Price Line */}
          <path d={areaPath} fill="url(#calloutAreaGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="#14f195"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Plotted Native Pump.fun Caller Entry Markers */}
          {plottedCallouts.map(({ callout, idx }) => {
            const cx = xOf(idx);
            const cy = yOf(points[idx].mc);
            const isDisq = callout.status === "DISQUALIFIED";
            const color = isDisq ? "#f87171" : "#14f195";
            return (
              <g key={callout.id}>
                <line
                  x1={cx}
                  y1={cy}
                  x2={cx}
                  y2={height - padB}
                  stroke={color}
                  strokeOpacity="0.35"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r="4.5"
                  fill="#000000"
                  stroke={color}
                  strokeWidth="2"
                />
                <rect
                  x={cx - 46}
                  y={Math.max(4, cy - 26)}
                  width="92"
                  height="17"
                  fill="#07080a"
                  stroke={color}
                  strokeWidth="0.8"
                  rx="1"
                />
                <text
                  x={cx}
                  y={Math.max(15, cy - 15)}
                  textAnchor="middle"
                  fill={color}
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {callout.callerHandle.slice(0, 11)}
                </text>
              </g>
            );
          })}

          {/* Hover Crosshair Columns */}
          {points.map((p, i) => {
            const colW = (width - padL - padR) / points.length;
            const x = xOf(i);
            return (
              <rect
                key={i}
                x={x - colW / 2}
                y={padT}
                width={colW}
                height={height - padT - padB}
                fill="transparent"
                onMouseEnter={() => setHoveredIdx(i)}
              />
            );
          })}

          {hoveredIdx !== null && (
            <g>
              <line
                x1={xOf(hoveredIdx)}
                y1={padT}
                x2={xOf(hoveredIdx)}
                y2={height - padB}
                stroke="rgba(255,255,255,0.25)"
                strokeWidth="1"
              />
              <circle
                cx={xOf(hoveredIdx)}
                cy={yOf(points[hoveredIdx].mc)}
                r="4"
                fill="#ffffff"
              />
            </g>
          )}
        </svg>
      </div>

      {/* Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-5 py-2.5 font-mono text-[10px] text-[#8a949e]">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-[#14f195]" />
            VERIFIED CALLER ENTRY
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-red-400" />
            FORFEITED (DUMPED &lt;15M)
          </span>
        </div>
        <span>ACTIVE TIER: {requiredMultiple}X MINIMUM</span>
      </div>
    </div>
  );
}
