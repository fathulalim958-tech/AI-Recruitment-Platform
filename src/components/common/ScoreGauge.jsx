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
          Kategori Skor Wawancara AI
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

const RING_SIZES = {
  sm: { box: 112, stroke: 10, number: 'text-2xl' },
  md: { box: 136, stroke: 12, number: 'text-3xl' },
  lg: { box: 164, stroke: 13, number: 'text-4xl' },
};

export default function ScoreGauge({
  score = 0,
  size = 'md',
  label,
  caption,
  className = '',
}) {
  const target = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const [shown, setShown] = useState(0);
  const preset = RING_SIZES[size] || RING_SIZES.md;
  const band = getScoreBand(target);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(target));
    return () => cancelAnimationFrame(frame);
  }, [target]);

  const radius = (preset.box - preset.stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (shown / 100) * circumference;

  const ringColor =
    target <= 0
      ? 'var(--text-muted)'
      : target >= 85
        ? '#16a34a'
        : target >= 70
          ? '#2563eb'
          : target >= 50
            ? '#d97706'
            : '#dc2626';

  const titleText = caption || label || 'Skor';

  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 text-center ${className}`}
      role="group"
      aria-label={`${titleText}: ${target} dari 100 (${band.label})`}
    >
      <div className="text-xs font-semibold text-[var(--text-muted)]">{titleText}</div>
      <div className="relative shrink-0" style={{ width: preset.box, height: preset.box }}>
        <svg
          width={preset.box}
          height={preset.box}
          viewBox={`0 0 ${preset.box} ${preset.box}`}
          className="-rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={preset.box / 2}
            cy={preset.box / 2}
            r={radius}
            fill="none"
            stroke="var(--md-surface-container-highest)"
            strokeWidth={preset.stroke}
          />
          <circle
            cx={preset.box / 2}
            cy={preset.box / 2}
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth={preset.stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span
            className={`font-display font-bold tabular-nums leading-none text-[var(--text-primary)] ${preset.number}`}
          >
            {target}
          </span>
          <span className="text-[11px] font-medium text-[var(--text-muted)] mt-1">
            dari 100
          </span>
        </div>
      </div>
    </div>
  );
}
