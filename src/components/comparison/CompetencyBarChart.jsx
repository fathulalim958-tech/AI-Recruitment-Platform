import React, { useState } from 'react';

/**
 * Pure React SVG Grouped Bar Chart comparing scores side-by-side per competency aspect.
 */
export default function CompetencyBarChart({ dimensions = [], candidates = [] }) {
  const [hoveredKey, setHoveredKey] = useState(null);

  if (dimensions.length === 0 || candidates.length === 0) return null;

  const width = 620;
  const height = 280;
  const pad = { top: 22, right: 16, bottom: 52, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const groupW = plotW / dimensions.length;
  const innerGroupPad = Math.max(10, groupW * 0.16);
  const usableGroupW = groupW - innerGroupPad * 2;
  const barGap = candidates.length > 3 ? 3 : 5;
  const barW = Math.max(
    10,
    Math.min(28, (usableGroupW - barGap * (candidates.length - 1)) / candidates.length)
  );
  const actualBarsW = barW * candidates.length + barGap * (candidates.length - 1);

  const yTicks = [0, 25, 50, 75, 100];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-center gap-3">
        {candidates.map((c) => (
          <div
            key={c.id}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]"
          >
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ backgroundColor: c.color }}
            />
            <span className="max-w-[140px] truncate">{c.name}</span>
          </div>
        ))}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[440px] h-auto"
          role="img"
          aria-label="Grouped Bar Chart perbandingan skor per aspek wawancara"
        >
          {/* Horizontal grid lines */}
          {yTicks.map((tick) => {
            const y = pad.top + plotH - (tick / 100) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke="var(--card-border)"
                  strokeWidth={tick === 0 ? 1.2 : 0.8}
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                />
                <text
                  x={pad.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--text-muted)"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Grouped bars */}
          {dimensions.map((dim, gIdx) => {
            const groupStartX = pad.left + gIdx * groupW;
            const barsStartX = groupStartX + (groupW - actualBarsW) / 2;

            return (
              <g key={dim.key}>
                {candidates.map((c, cIdx) => {
                  const val = Math.max(0, Math.min(100, Number(c.scores[dim.key] ?? 0)));
                  const barH = (val / 100) * plotH;
                  const bx = barsStartX + cIdx * (barW + barGap);
                  const by = pad.top + plotH - barH;
                  const cellKey = `${dim.key}-${c.id}`;
                  const isHovered = hoveredKey === cellKey;

                  return (
                    <g
                      key={cellKey}
                      onMouseEnter={() => setHoveredKey(cellKey)}
                      onMouseLeave={() => setHoveredKey(null)}
                    >
                      <rect
                        x={bx}
                        y={by}
                        width={barW}
                        height={Math.max(2, barH)}
                        rx={4}
                        fill={c.color}
                        fillOpacity={isHovered ? 1 : 0.88}
                      >
                        <title>{`${c.name} — ${dim.label}: ${val}/100`}</title>
                      </rect>
                      <text
                        x={bx + barW / 2}
                        y={Math.max(pad.top - 4, by - 5)}
                        textAnchor="middle"
                        fontSize={candidates.length >= 4 ? '8.5' : '9.5'}
                        fontWeight="600"
                        fill="var(--text-primary)"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Dimension X label */}
                <text
                  x={groupStartX + groupW / 2}
                  y={pad.top + plotH + 20}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill="var(--text-secondary)"
                >
                  {dim.shortLabel || dim.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
