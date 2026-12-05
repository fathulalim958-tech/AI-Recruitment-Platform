import React, { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { PageHeader } from '../components/common/UIPrimitives';
import EmptyState from '../components/common/EmptyState';

export default function AnalyticsPage({ onStartInterview }) {
  const { addToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  useEffect(() => {
    api
      .getCandidateAnalytics()
      .then(setData)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  if (loading) {
    return <div className="enterprise-card p-8 text-sm text-slate-500">Memuat analitik performa...</div>;
  }

  if (!data?.hasData) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Analisis Performa"
          subtitle="Pantau perkembangan kemampuan wawancara Anda."
        />
        <EmptyState
          icon={BarChart3}
          title="Belum Ada Data Analisis Performa"
          description="Selesaikan minimal satu wawancara AI agar grafik tren skor dan penilaian kompetensi dapat ditampilkan secara akurat."
          actionLabel="Mulai Wawancara AI"
          onAction={onStartInterview}
        />
      </div>
    );
  }

  const trend = data.trend || [];
  const avgs = data.averages;

  // SVG Area + Line Chart matching Screen 6
  const W = 540;
  const H = 210;
  const padL = 36;
  const padR = 24;
  const padT = 28;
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
    { label: 'Problem Solving', val: avgs.problemSolving },
    { label: 'Technical Skill', val: avgs.technical },
    { label: 'Pemahaman Konsep', val: avgs.conceptual },
    { label: 'Relevansi Jawaban', val: avgs.relevance },
  ];

  const activePoint = hoveredIdx !== null ? pts[hoveredIdx] : pts[pts.length - 1];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analisis Performa"
        subtitle={`Pantau perkembangan kemampuan wawancara Anda (Rata-rata Skor: ${avgs.overall}/100 dari ${data.totalCompleted} sesi).`}
      />

      {/* Top Row: Tren Skor Wawancara & Skor Kompetensi (Matching Screen 6) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 enterprise-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold m-0">Tren Skor Wawancara</h2>
            {activePoint && (
              <span className="px-3 py-1 rounded-lg bg-[#0f2143] text-white text-xs font-bold">
                Skor: {activePoint.score} ({activePoint.position})
              </span>
            )}
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-56 overflow-visible">
            <defs>
              <linearGradient id="perfArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#2563eb" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            {[0, 25, 50, 75, 100].map((lvl) => {
              const y = padT + plotH - (lvl / 100) * plotH;
              return (
                <g key={lvl}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                    {lvl}
                  </text>
                </g>
              );
            })}
            {areaPath && <path d={areaPath} fill="url(#perfArea)" />}
            {pts.length > 1 && <path d={linePath} fill="none" stroke="#2563eb" strokeWidth="2.8" />}
            {pts.map((p, idx) => (
              <g
                key={p.id}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle cx={p.x} cy={p.y} r="5" fill="#2563eb" stroke="#ffffff" strokeWidth="2" />
                <text x={p.x} y={H - 8} textAnchor="middle" fontSize="10" fill="#64748b">
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="lg:col-span-5 enterprise-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold m-0">Skor Kompetensi</h2>
            <span className="text-xs font-semibold text-slate-400">Semua Sesi</span>
          </div>

          <div className="space-y-4 pt-1">
            {competencyRows.map((row) => (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">{row.label}</span>
                  <span className="font-extrabold text-[#0f172a]">{row.val}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2563eb]"
                    style={{ width: `${Math.min(100, row.val)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Kekuatan Anda & Area Peningkatan (Matching Screen 6) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="enterprise-card p-6 space-y-3">
          <h3 className="text-base font-bold m-0">Kekuatan Anda</h3>
          <div className="space-y-2.5">
            {(data.strengths || []).map((s, idx) => (
              <div key={idx} className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/60 text-xs text-slate-700">
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                <span>{s}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="enterprise-card p-6 space-y-3">
          <h3 className="text-base font-bold m-0">Area Peningkatan</h3>
          <div className="space-y-2.5">
            {(data.weaknesses || []).map((w, idx) => (
              <div key={idx} className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/70 text-xs text-slate-700">
                <AlertCircle size={16} className="text-amber-500 shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
