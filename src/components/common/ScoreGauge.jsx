import React, { useEffect, useState } from 'react';

const START = 150;
const SWEEP = 240;
const CX = 100;
const CY = 96;
const R = 78;
const GAP = 2.2;

export const SCORE_BANDS = [
  {
    from: 0,
    to: 50,
    rangeText: '0 - 49',
    color: 'var(--gauge-low)',
    label: 'Perlu Latihan',
    summary: 'Jawaban masih singkat atau belum menjawab inti teknis serta konteks pertanyaan.',
    hrSummary: 'Bukti kompetensi belum memadai pada aspek teknis maupun kejelasan argumen.',
  },
  {
    from: 50,
    to: 70,
    rangeText: '50 - 69',
    color: 'var(--gauge-mid)',
    label: 'Cukup Terarah',
    summary: 'Dasar posisi cukup dipahami, namun kedalaman contoh dan struktur penyampaian belum konsisten.',
    hrSummary: 'Memahami konsep dasar peran, tetapi masih memerlukan pendalaman teknis atau studi kasus.',
  },
  {
    from: 70,
    to: 85,
    rangeText: '70 - 84',
    color: 'var(--gauge-good)',
    label: 'Siap & Kompeten',
    summary: 'Menguasai konsep utama posisi serta mampu menjelaskan solusi secara jelas dan relevan.',
    hrSummary: 'Memenuhi kualifikasi inti posisi dengan komunikasi dan penalaran solusi yang baik.',
  },
  {
    from: 85,
    to: 100,
    rangeText: '85 - 100',
    color: 'var(--gauge-top)',
    label: 'Sangat Siap',
    summary: 'Pemahaman teknis kuat, jawaban relevan dengan posisi, dan alur penyampaian terstruktur.',
    hrSummary: 'Sangat direkomendasikan ditinjau lanjut: jawaban akurat, relevan, dan terstruktur.',
  },
];

const SIZES = {
  sm: { width: 136, maxDescWidth: 'max-w-[13rem]', number: 'text-2xl', caption: 'text-[11px]' },
  md: { width: 196, maxDescWidth: 'max-w-[16rem]', number: 'text-4xl', caption: 'text-xs' },
  lg: { width: 248, maxDescWidth: 'max-w-[19rem]', number: 'text-5xl', caption: 'text-sm' },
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

export function getScoreBand(score) {
  const n = Math.max(0, Math.min(100, Number(score) || 0));
  return SCORE_BANDS.find((b) => n < b.to) || SCORE_BANDS[SCORE_BANDS.length - 1];
}

export function InterviewScoreGuide({ score = null, perspective = 'candidate', className = '' }) {
  const hasScore = score !== null && score !== undefined;
  const activeBand = hasScore ? getScoreBand(score) : null;

  return (
    <div
      className={`p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-3 text-left ${className}`}
    >
      <div className="space-y-1">
        <div className="text-xs font-semibold text-[var(--md-primary)]">
          Cara Membaca Skor Wawancara
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed m-0">
          Skor dihitung pada skala 0 sampai 100 berdasarkan empat pilar utama: <strong>relevansi jawaban</strong> terhadap posisi, <strong>kejelasan komunikasi</strong>, <strong>pemahaman teknis dan konsep</strong>, serta <strong>struktur penyampaian solusi</strong>.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {SCORE_BANDS.map((b) => {
          const isCurrent = activeBand?.label === b.label;
          return (
            <div
              key={b.label}
              className={`p-2.5 rounded-xl border text-xs transition-colors ${
                isCurrent
                  ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] border-[var(--md-primary)]'
                  : 'bg-[var(--card-bg)] text-[var(--text-secondary)] border-[var(--card-border)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: b.color }}
                    aria-hidden="true"
                  />
                  <span className={isCurrent ? 'text-[var(--md-on-primary-container)]' : ''}>
                    {b.label}
                  </span>
                </span>
                <span className="font-mono-num text-[11px] opacity-85">{b.rangeText}</span>
              </div>
              <p
                className={`mt-1 mb-0 text-[11px] leading-relaxed ${
                  isCurrent ? 'opacity-95' : 'text-[var(--text-secondary)]'
                }`}
              >
                {perspective === 'hr' ? b.hrSummary : b.summary}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ScoreGauge({
  score = 0,
  size = 'md',
  label,
  caption,
  showDescription = false,
  perspective = 'candidate',
  emptyText = '',
  className = '',
}) {
  const target = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const [shown, setShown] = useState(0);
  const preset = SIZES[size] || SIZES.md;
  const band = getScoreBand(target);
  const categoryLabel = label || band.label;

  // Defer to the next frame so the CSS transition runs from zero on mount.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(target));
    return () => cancelAnimationFrame(frame);
  }, [target]);

  const needleAngle = angleFor(shown);
  const gapUnits = (GAP / SWEEP) * 100;
  const descriptionText =
    target === 0 && emptyText
      ? emptyText
      : perspective === 'hr'
        ? band.hrSummary
        : band.summary;

  return (
    <div
      className={`inline-flex flex-col items-center shrink-0 ${className}`}
      role="group"
      aria-label={`Skor ${target} dari 100, kategori ${categoryLabel}`}
    >
      <div className="relative" style={{ width: preset.width }}>
        <svg viewBox="0 0 200 160" width="100%" aria-hidden="true" className="block">
          {SCORE_BANDS.map((b, i) => {
            const from = b.from + (i === 0 ? 0 : gapUnits / 2);
            const to = b.to - (i === SCORE_BANDS.length - 1 ? 0 : gapUnits / 2);
            const span = to - from;
            const filled = Math.max(0, Math.min(span, shown - from));
            return (
              <g key={b.label}>
                <path
                  d={arcPath(from, to)}
                  fill="none"
                  stroke="var(--gauge-track)"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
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
                  style={{
                    transition:
                      'stroke-dashoffset 700ms cubic-bezier(0.2, 0, 0, 1), opacity 120ms linear',
                  }}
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
            <circle
              cx={CX + R}
              cy={CY}
              r="4.5"
              fill="var(--card-bg)"
              stroke="var(--gauge-needle)"
              strokeWidth="2.5"
            />
          </g>
        </svg>

        <div className="absolute inset-x-0 top-[34%] flex flex-col items-center text-center pointer-events-none">
          <span
            className={`font-display font-semibold tabular-nums leading-none text-[var(--text-primary)] ${preset.number}`}
          >
            {target}
          </span>
          <span className={`mt-1 font-medium text-[var(--text-muted)] ${preset.caption}`}>
            {caption || 'dari 100'}
          </span>
        </div>
      </div>

      <span
        className={`-mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--md-surface-container-high)] font-semibold text-[var(--text-primary)] ${preset.caption}`}
      >
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: band.color }}
          aria-hidden="true"
        />
        {categoryLabel}
      </span>

      {showDescription && (
        <p
          className={`mt-2.5 mb-0 text-[11px] leading-relaxed text-center text-[var(--text-secondary)] ${preset.maxDescWidth}`}
        >
          {descriptionText}
        </p>
      )}
    </div>
  );
}
