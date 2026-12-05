import React, { useEffect, useState } from 'react';

const START = 150;
const SWEEP = 240;
const CX = 100;
const CY = 96;
const R = 78;
const GAP = 2.2;

const BANDS = [
  { from: 0, to: 50, color: 'var(--gauge-low)', label: 'Perlu Latihan' },
  { from: 50, to: 70, color: 'var(--gauge-mid)', label: 'Cukup' },
  { from: 70, to: 85, color: 'var(--gauge-good)', label: 'Baik' },
  { from: 85, to: 100, color: 'var(--gauge-top)', label: 'Sangat Baik' },
];

const SIZES = {
  sm: { width: 132, number: 'text-2xl', caption: 'text-[11px]' },
  md: { width: 196, number: 'text-4xl', caption: 'text-xs' },
  lg: { width: 248, number: 'text-5xl', caption: 'text-sm' },
};

function angleFor(value) {
  return START + (SWEEP * value) / 100;
}

function point(angleDeg, radius) {
  const rad = (angleDeg * Math.PI) / 180;
  return [CX + radius * Math.cos(rad), CY + radius * Math.sin(rad)];
}

function arcPath(fromValue, toValue, radius = R) {
  const a0 = angleFor(fromValue);
  const a1 = angleFor(toValue);
  const [x0, y0] = point(a0, radius);
  const [x1, y1] = point(a1, radius);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

function scoreCategory(score) {
  const n = Math.max(0, Math.min(100, Number(score) || 0));
  return BANDS.find((b) => n < b.to) || BANDS[BANDS.length - 1];
}

export default function ScoreGauge({ score = 0, size = 'md', label, caption, className = '' }) {
  const target = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const [shown, setShown] = useState(0);
  const preset = SIZES[size] || SIZES.md;
  const band = scoreCategory(target);
  const categoryLabel = label || band.label;

  // Defer to the next frame so the CSS transition runs from zero on mount.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(target));
    return () => cancelAnimationFrame(frame);
  }, [target]);

  const needleAngle = angleFor(shown);
  const gapUnits = (GAP / SWEEP) * 100;

  return (
    <div
      className={`relative inline-flex flex-col items-center shrink-0 ${className}`}
      style={{ width: preset.width }}
      role="img"
      aria-label={`Skor ${target} dari 100, kategori ${categoryLabel}`}
    >
      <svg viewBox="0 0 200 160" width="100%" aria-hidden="true" className="overflow-visible">
        {BANDS.map((b, i) => {
          const from = b.from + (i === 0 ? 0 : gapUnits / 2);
          const to = b.to - (i === BANDS.length - 1 ? 0 : gapUnits / 2);
          const span = to - from;
          const filled = Math.max(0, Math.min(span, shown - from));
          return (
            <g key={b.label}>
              <path d={arcPath(from, to)} fill="none" stroke="var(--gauge-track)" strokeWidth="12" strokeLinecap="round" />
              <path
                d={arcPath(from, to)}
                fill="none"
                stroke={b.color}
                strokeWidth="12"
                strokeLinecap="round"
                pathLength="100"
                strokeDasharray="100 100"
                strokeDashoffset={span > 0 ? 100 - (filled / span) * 100 : 100}
                opacity={filled > 0 ? 1 : 0}
                style={{ transition: 'stroke-dashoffset 700ms cubic-bezier(0.2, 0, 0, 1), opacity 120ms linear' }}
              />
            </g>
          );
        })}

        {[0, 25, 50, 75, 100].map((t) => {
          const [x0, y0] = point(angleFor(t), R - 14);
          const [x1, y1] = point(angleFor(t), R - 19);
          return (
            <line
              key={t}
              x1={x0}
              y1={y0}
              x2={x1}
              y2={y1}
              stroke="var(--md-outline)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          );
        })}

        <g
          style={{
            transform: `rotate(${needleAngle}deg)`,
            transformOrigin: `${CX}px ${CY}px`,
            transition: 'transform 700ms cubic-bezier(0.2, 0, 0, 1)',
          }}
        >
          <line
            x1={CX + R - 24}
            y1={CY}
            x2={CX + R + 9}
            y2={CY}
            stroke="var(--gauge-needle)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle cx={CX + R} cy={CY} r="4.5" fill="var(--card-bg)" stroke="var(--gauge-needle)" strokeWidth="2.5" />
        </g>
      </svg>

      <div className="absolute inset-x-0 top-[34%] flex flex-col items-center text-center pointer-events-none">
        <span className={`font-display font-semibold tabular-nums leading-none text-[var(--text-primary)] ${preset.number}`}>
          {target}
        </span>
        <span className={`mt-1 font-medium text-[var(--text-muted)] ${preset.caption}`}>{caption || 'dari 100'}</span>
      </div>
      <span
        className={`-mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--md-surface-container-high)] font-semibold text-[var(--text-primary)] ${preset.caption}`}
      >
        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: band.color }} aria-hidden="true" />
        {categoryLabel}
      </span>
    </div>
  );
}
