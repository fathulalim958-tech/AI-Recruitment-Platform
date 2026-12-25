import React, { useState } from 'react';

/**
 * Pure React SVG Radar Chart for 2-5 candidates with interactive legend toggling.
 */
export default function CompetencyRadarChart({ dimensions = [], candidates = [] }) {
  const [hiddenIds, setHiddenIds] = useState([]);
  const [hoveredId, setHoveredId] = useState(null);

  if (dimensions.length < 3 || candidates.length === 0) return null;

  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 112;
  const levels = [25, 50, 75, 100];
  const count = dimensions.length;

  const toggleCandidate = (id) => {
    setHiddenIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (candidates.length - prev.length <= 1) return prev; // Keep at least 1 visible
      return [...prev, id];
    });
  };

  const getPoint = (index, value) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, Number(value) || 0)) / 100) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const getLabelPoint = (index) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = maxR + 28;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const visibleCandidates = candidates.filter((c) => !hiddenIds.includes(c.id));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {candidates.map((c) => {
          const isHidden = hiddenIds.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => toggleCandidate(c.id)}
              onMouseEnter={() => setHoveredId(c.id)}
              onMouseLeave={() => setHoveredId(null)}
              aria-pressed={!isHidden}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                isHidden
                  ? 'opacity-45 bg-transparent border-[var(--card-border)] text-[var(--text-muted)] line-through'
                  : 'bg-[var(--md-surface-container)] border-[var(--card-border)] text-[var(--text-primary)]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: c.color }}
              />
              <span className="max-w-[140px] truncate">{c.name}</span>
            </button>
          );
        })}
      </div>

      <div className="w-full max-w-[380px] mx-auto">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Radar Chart perbandingan kompetensi wawancara kandidat"
        >
          {/* Concentric polygon grid */}
          {levels.map((lv) => {
            const pts = dimensions
              .map((_, i) => {
                const p = getPoint(i, lv);
                return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
              })
              .join(' ');
            return (
              <polygon
                key={lv}
                points={pts}
                fill="none"
                stroke="var(--card-border)"
                strokeWidth={lv === 100 ? 1.2 : 0.8}
                strokeDasharray={lv === 100 ? undefined : '3 3'}
              />
            );
          })}

          {/* Axis spokes */}
          {dimensions.map((d, i) => {
            const end = getPoint(i, 100);
            return (
              <line
                key={d.key}
                x1={cx}
                y1={cy}
                x2={end.x}
                y2={end.y}
                stroke="var(--card-border)"
                strokeWidth="0.9"
              />
            );
          })}

          {/* Scale labels */}
          {levels.map((lv) => (
            <text
              key={`lbl-${lv}`}
              x={cx + 4}
              y={cy - (lv / 100) * maxR + 3}
              fontSize="9"
              fill="var(--text-muted)"
            >
              {lv}
            </text>
          ))}

          {/* Candidate polygons */}
          {visibleCandidates.map((c) => {
            const pts = dimensions
              .map((d, i) => {
                const p = getPoint(i, c.scores[d.key] ?? 0);
                return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
              })
              .join(' ');
            const isDimmed = hoveredId && hoveredId !== c.id;
            const isHighlighted = hoveredId === c.id;

            return (
              <g
                key={c.id}
                onMouseEnter={() => setHoveredId(c.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={{ transition: 'opacity 180ms ease' }}
                opacity={isDimmed ? 0.18 : 1}
              >
                <polygon
                  points={pts}
                  fill={c.color}
                  fillOpacity={isHighlighted ? 0.28 : 0.14}
                  stroke={c.color}
                  strokeWidth={isHighlighted ? 2.6 : 2}
                  strokeLinejoin="round"
                />
                {dimensions.map((d, i) => {
                  const val = Number(c.scores[d.key] ?? 0);
                  const p = getPoint(i, val);
                  return (
                    <circle
                      key={`${c.id}-${d.key}`}
                      cx={p.x}
                      cy={p.y}
                      r={isHighlighted ? 4.2 : 3.2}
                      fill={c.color}
                      stroke="var(--card-bg)"
                      strokeWidth="1.4"
                    >
                      <title>{`${c.name} — ${d.label}: ${val}/100`}</title>
                    </circle>
                  );
                })}
              </g>
            );
          })}

          {/* Axis labels */}
          {dimensions.map((d, i) => {
            const lp = getLabelPoint(i);
            const anchor =
              Math.abs(lp.x - cx) < 10 ? 'middle' : lp.x > cx ? 'start' : 'end';
            return (
              <text
                key={`axis-${d.key}`}
                x={lp.x}
                y={lp.y + 3}
                textAnchor={anchor}
                fontSize="10.5"
                fontWeight="600"
                fill="var(--text-primary)"
              >
                {d.shortLabel || d.label}
              </text>
            );
          })}
        </svg>
      </div>

      <p className="text-[11px] text-center text-[var(--text-muted)] m-0">
        Klik nama kandidat di atas untuk menyembunyikan atau menampilkan garis pada Radar Chart.
      </p>
    </div>
  );
}
