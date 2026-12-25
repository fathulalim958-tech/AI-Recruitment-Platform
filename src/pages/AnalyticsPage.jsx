import React, { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { PageHeader } from '../components/common/UIPrimitives';
import ScoreGauge, { InterviewScoreGuide } from '../components/common/ScoreGauge';
import EmptyState from '../components/common/EmptyState';
import SkeletonCard from '../components/common/SkeletonCard';
import haptics from '../utils/haptics';

export default function AnalyticsPage({ onStartInterview }) {
  const { addToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedIdx, setSelectedIdx] = useState(null);

  useEffect(() => {
    api
      .getCandidateAnalytics()
      .then(setData)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Analisis Performa"
          subtitle="Memuat grafik tren skor dan rincian kompetensi wawancara Anda..."
        />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <SkeletonCard lines={5} />
          </div>
          <div className="lg:col-span-5">
            <SkeletonCard lines={5} />
          </div>
        </div>
      </div>
    );
  }

  if (!data?.hasData) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Analisis Performa"
          subtitle="Pantau perkembangan skor wawancara AI dan kekuatan kompetensi Anda dari waktu ke waktu."
        />
        <EmptyState
          icon={BarChart3}
          title="Belum ada data performa wawancara"
          description="Selesaikan minimal satu sesi wawancara agar tren skor dan rincian lima aspek kompetensi dapat dihitung."
          actionLabel="Mulai Wawancara"
          onAction={onStartInterview}
        />
      </div>
    );
  }

  const trend = data.trend || [];
  const avgs = data.averages;

  const W = 540;
  const H = 210;
  const padL = 36;
  const padR = 24;
  const padT = 24;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const pts = trend.map((t, idx) => {
    const x = trend.length === 1 ? padL + plotW / 2 : padL + (idx / (trend.length - 1)) * plotW;
    const y = padT + plotH - ((Number(t.score) || 0) / 100) * plotH;
    return { ...t, x, y };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    pts.length > 1
      ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${padT + plotH} L ${pts[0].x.toFixed(1)} ${padT + plotH} Z`
      : '';

  const competencyRows = [
    { label: 'Komunikasi', val: avgs.communication },
    { label: 'Pemecahan Masalah', val: avgs.problemSolving },
    { label: 'Keahlian Teknis', val: avgs.technical },
    { label: 'Pemahaman Konsep', val: avgs.conceptual },
    { label: 'Relevansi Jawaban', val: avgs.relevance },
  ];

  const activePoint = selectedIdx !== null ? pts[selectedIdx] : pts[pts.length - 1];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analisis Performa"
        subtitle={`Rata-rata skor keseluruhan ${avgs.overall}/100 dari ${data.totalCompleted} sesi wawancara selesai.`}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-4 surface-card p-5 sm:p-6 flex flex-col items-center justify-center text-center">
          <div className="text-xs font-semibold text-[var(--text-muted)] mb-1">
            Skor Rata-rata Keseluruhan
          </div>
          <ScoreGauge
            score={avgs.overall || 0}
            size="md"
            caption={`${data.totalCompleted} sesi selesai`}
            showDescription
          />
        </section>

        <section className="lg:col-span-8 surface-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-semibold m-0">
              Perkembangan skor per sesi wawancara
            </h2>
            {activePoint && (
              <span className="font-mono-num px-3 py-1 rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] text-xs font-semibold">
                {activePoint.score}/100 ({activePoint.position})
              </span>
            )}
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-56 block"
            role="img"
            aria-label="Grafik perkembangan skor wawancara AI"
          >
            <defs>
              <linearGradient id="perfArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--md-primary)" stopOpacity="0.24" />
                <stop offset="100%" stopColor="var(--md-primary)" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            {[0, 25, 50, 75, 100].map((lvl) => {
              const y = padT + plotH - (lvl / 100) * plotH;
              return (
                <g key={lvl}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--card-border)" strokeDasharray="3 3" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)">
                    {lvl}
                  </text>
                </g>
              );
            })}
            {areaPath && <path d={areaPath} fill="url(#perfArea)" />}
            {pts.length > 1 && <path d={linePath} fill="none" stroke="var(--md-primary)" strokeWidth="2.5" />}
            {pts.map((p, idx) => (
              <g
                key={p.id}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => {
                  haptics.tap();
                  setSelectedIdx(idx);
                }}
                className="cursor-pointer"
              >
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={activePoint?.id === p.id ? '6.5' : '5'}
                  fill={activePoint?.id === p.id ? 'var(--md-tertiary)' : 'var(--md-primary)'}
                  stroke="var(--card-bg)"
                  strokeWidth="2.5"
                />
                <text x={p.x} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--text-muted)">
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
        </section>
      </div>

      <InterviewScoreGuide score={avgs.overall || 0} />

      <section className="surface-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg sm:text-xl font-semibold m-0">Rata-rata per Kompetensi</h2>
          <span className="text-xs font-semibold text-[var(--text-muted)]">Skala 0 hingga 100</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 pt-1">
          {competencyRows.map((row) => (
            <div key={row.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-primary)]">{row.label}</span>
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">{row.val}</span>
              </div>
              <div className="h-2.5 rounded-full bg-[var(--md-surface-container-highest)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--md-primary)]"
                  style={{ width: `${Math.min(100, row.val)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="surface-card p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-lg font-semibold m-0">Kekuatan Utama</h3>
          <div className="space-y-2.5">
            {(data.strengths || []).map((s, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-sm"
              >
                <CheckCircle2
                  size={17}
                  className="shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{s}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="surface-card p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-lg font-semibold m-0">Area yang Perlu Ditingkatkan</h3>
          <div className="space-y-2.5">
            {(data.weaknesses || []).map((w, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[var(--md-warning-container)] text-[var(--md-warning)] text-sm"
              >
                <AlertCircle
                  size={17}
                  className="shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="text-[var(--text-primary)]">{w}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
