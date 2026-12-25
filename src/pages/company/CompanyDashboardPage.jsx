import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Plus, Users, Briefcase, ClipboardCheck, BarChart3 } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';
import CustomSelect from '../../components/common/CustomSelect';
import SkeletonCard from '../../components/common/SkeletonCard';
import haptics from '../../utils/haptics';

const DAYS_WINDOW = 7;

function formatShortDate(dateObj) {
  return dateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

function toDayKey(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function CompanyDashboardPage({ onNavigate, onOpenApplicant }) {
  const { addToast } = useApp();
  const [data, setData] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [chartPosition, setChartPosition] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [todayMs] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  });

  useEffect(() => {
    Promise.all([api.getCompanyDashboard(), api.listCompanyApplicants()])
      .then(([dash, apps]) => {
        setData(dash);
        setApplicants(apps || []);
      })
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  const positionOptions = useMemo(() => {
    const titles = Array.from(new Set(applicants.map((a) => a.job_title).filter(Boolean)));
    return [
      { value: 'ALL', label: 'Semua Posisi' },
      ...titles.map((t) => ({ value: t, label: t })),
    ];
  }, [applicants]);

  const chartStats = useMemo(() => {
    const scoped =
      chartPosition === 'ALL'
        ? applicants
        : applicants.filter((a) => a.job_title === chartPosition);

    const countsByDay = {};
    for (const app of scoped) {
      const key = toDayKey(app.created_at);
      if (!key) continue;
      countsByDay[key] = (countsByDay[key] || 0) + 1;
    }

    const today = new Date(todayMs);

    const days = [];
    for (let i = DAYS_WINDOW - 1; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = toDayKey(d);
      days.push({
        key,
        label: formatShortDate(d),
        count: countsByDay[key] || 0,
      });
    }

    const maxCount = Math.max(4, ...days.map((r) => r.count));
    const step = Math.max(1, Math.ceil(maxCount / 4));
    const axisMax = step * 4;
    const ticks = [0, step, step * 2, step * 3, axisMax];

    return {
      total: scoped.length,
      days,
      axisMax,
      ticks,
    };
  }, [applicants, chartPosition, todayMs]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      </div>
    );
  }

  const s = data?.stats || {};
  const funnel = data?.funnel || [];

  const funnelStyles = [
    'bg-[var(--md-primary)] text-[var(--md-on-primary)]',
    'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]',
    'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]',
    'bg-[var(--md-surface-container-highest)] text-[var(--text-primary)]',
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard HR"
        subtitle="Pantau pergerakan pelamar, lowongan aktif, dan hasil evaluasi wawancara perusahaan Anda."
        action={
          <button
            type="button"
            onClick={() => {
              haptics.confirm();
              onNavigate('company-jobs');
            }}
            className="btn-primary"
          >
            <Plus size={17} aria-hidden="true" />
            <span>Buat Lowongan</span>
          </button>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {[
          { label: 'Total Pelamar', val: s.total_applications || 0, icon: Users, tone: 'primary' },
          { label: 'Lowongan Aktif', val: s.active_vacancies || 0, icon: Briefcase, tone: 'secondary' },
          { label: 'Menunggu Seleksi', val: s.waiting_screening || 0, icon: Users, tone: 'surface' },
          { label: 'Wawancara Selesai', val: s.completed_interviews || 0, icon: ClipboardCheck, tone: 'primary' },
          { label: 'Menunggu Review HR', val: s.awaiting_hr_review || 0, icon: ClipboardCheck, tone: 'tertiary' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          const badgeCls =
            kpi.tone === 'primary'
              ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
              : kpi.tone === 'secondary'
                ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                : kpi.tone === 'tertiary'
                  ? 'bg-[var(--md-tertiary-container)] text-[var(--md-on-tertiary-container)]'
                  : 'bg-[var(--md-surface-container-high)] text-[var(--text-secondary)]';
          return (
            <div key={kpi.label} className="surface-card p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-muted)]">{kpi.label}</span>
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${badgeCls}`}
                  aria-hidden="true"
                >
                  <Icon size={17} />
                </span>
              </div>
              <div className="font-display tabular-nums text-3xl font-semibold text-[var(--text-primary)] leading-none">
                {kpi.val}
              </div>
            </div>
          );
        })}
      </div>

      {/* Grafik Garis Total Pelamar per Tanggal/Hari */}
      <section className="surface-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--md-primary)]">
              <BarChart3 size={15} aria-hidden="true" />
              <span>Tren Lamaran</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-semibold m-0">
              Grafik Total Pelamar per Hari
            </h2>
            <p className="text-xs text-[var(--text-secondary)] m-0">
              Jumlah pelamar masuk dalam 7 hari terakhir (total terdaftar: {chartStats.total} pelamar).
            </p>
          </div>
          <div className="w-full sm:w-64 shrink-0">
            <CustomSelect
              id="dashboard-chart-position"
              ariaLabel="Filter posisi grafik pelamar"
              value={chartPosition}
              onChange={setChartPosition}
              options={positionOptions}
              searchable={positionOptions.length > 6}
            />
          </div>
        </div>

        {(() => {
          const width = 760;
          const height = 260;
          const padLeft = 56;
          const padRight = 28;
          const padTop = 26;
          const padBottom = 52;
          const plotW = width - padLeft - padRight;
          const plotH = height - padTop - padBottom;
          const countDays = chartStats.days.length;

          const xFor = (idx) =>
            padLeft + (countDays > 1 ? (idx / (countDays - 1)) * plotW : plotW / 2);
          const yFor = (val) =>
            padTop + plotH - (chartStats.axisMax > 0 ? (val / chartStats.axisMax) * plotH : 0);

          const points = chartStats.days.map((d, idx) => ({
            ...d,
            x: xFor(idx),
            y: yFor(d.count),
          }));

          const linePath = points
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(' ');
          const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padBottom).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padBottom).toFixed(1)} Z`;

          return (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="w-full min-w-[460px] h-auto block"
                role="img"
                aria-label="Grafik garis total pelamar per hari"
              >
                {/* Horizontal gridlines & Y axis ticks (Total Pelamar) */}
                {chartStats.ticks.map((tick) => {
                  const gy = yFor(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        y1={gy}
                        x2={width - padRight}
                        y2={gy}
                        stroke="var(--card-border)"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={padLeft - 12}
                        y={gy + 4}
                        textAnchor="end"
                        fill="var(--text-muted)"
                        fontSize="11"
                        fontFamily="var(--font-mono)"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {/* X axis date labels */}
                {points.map((p) => (
                  <g key={p.key}>
                    <line
                      x1={p.x}
                      y1={padTop}
                      x2={p.x}
                      y2={height - padBottom}
                      stroke="var(--card-border)"
                      strokeOpacity="0.4"
                    />
                    <text
                      x={p.x}
                      y={height - padBottom + 20}
                      textAnchor="middle"
                      fill="var(--text-secondary)"
                      fontSize="11"
                      fontWeight="500"
                    >
                      {p.label}
                    </text>
                  </g>
                ))}

                {/* Main axes */}
                <line
                  x1={padLeft}
                  y1={padTop}
                  x2={padLeft}
                  y2={height - padBottom}
                  stroke="var(--md-outline)"
                  strokeWidth="1.2"
                />
                <line
                  x1={padLeft}
                  y1={height - padBottom}
                  x2={width - padRight}
                  y2={height - padBottom}
                  stroke="var(--md-outline)"
                  strokeWidth="1.2"
                />

                {/* Subtle area fill */}
                <path d={areaPath} fill="var(--md-primary)" fillOpacity="0.08" />

                {/* Line connecting daily totals */}
                <path
                  d={linePath}
                  fill="none"
                  stroke="var(--md-primary)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Point markers & exact count labels */}
                {points.map((p) => (
                  <g key={`pt-${p.key}`}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="5"
                      fill="var(--card-bg)"
                      stroke="var(--md-primary)"
                      strokeWidth="2.5"
                    />
                    <text
                      x={p.x}
                      y={p.y - 10}
                      textAnchor="middle"
                      fill="var(--text-primary)"
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="var(--font-mono)"
                    >
                      {p.count}
                    </text>
                  </g>
                ))}

                {/* X Axis Title */}
                <text
                  x={padLeft + plotW / 2}
                  y={height - 10}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontSize="11"
                  fontWeight="600"
                >
                  TANGGAL
                </text>

                {/* Y Axis Title */}
                <text
                  x={15}
                  y={padTop + plotH / 2}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontSize="11"
                  fontWeight="600"
                  transform={`rotate(-90 15 ${padTop + plotH / 2})`}
                >
                  TOTAL PELAMAR
                </text>
              </svg>
            </div>
          );
        })()}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 surface-card p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg sm:text-xl font-semibold m-0">Tahapan Seleksi Kandidat</h2>
          <div className="space-y-3 pt-1">
            {funnel.map((step, idx) => {
              const widths = ['100%', '88%', '76%', '64%'];
              return (
                <div key={step.stage} className="flex justify-center">
                  <div
                    style={{ width: widths[idx] || '64%' }}
                    className={`py-3.5 px-5 rounded-full font-semibold text-xs flex items-center justify-between gap-2 ${
                      funnelStyles[idx] || funnelStyles[3]
                    }`}
                  >
                    <span className="truncate">{step.stage}</span>
                    <span className="font-mono-num">{step.count}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-6 surface-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg sm:text-xl font-semibold m-0">Pelamar Terbaru</h2>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onNavigate('company-applicants');
              }}
              className="btn-ghost text-xs px-3"
            >
              <span>Lihat semua</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          {!data?.recentApplicants || data.recentApplicants.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] m-0 py-4 text-center">
              Belum ada pelamar yang masuk pada lowongan perusahaan Anda.
            </p>
          ) : (
            <div className="space-y-2">
              {data.recentApplicants.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    onOpenApplicant(app.id);
                  }}
                  className="w-full text-left p-3.5 rounded-2xl flex items-center justify-between gap-3 bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-container-high)] border-0 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      aria-hidden="true"
                      className="w-10 h-10 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-display font-bold text-xs flex items-center justify-center shrink-0"
                    >
                      {app.candidate_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {app.candidate_name}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] truncate">
                        {app.job_title}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <StatusBadge status={app.status} />
                    <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-1">
                      {new Date(app.created_at).toLocaleDateString('id-ID')}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="surface-card p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg sm:text-xl font-semibold m-0">Lowongan Aktif</h2>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onNavigate('company-jobs');
              }}
              className="btn-ghost text-xs px-3"
            >
              Kelola lowongan
            </button>
          </div>
          {!data?.activeJobs || data.activeJobs.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] m-0">
              Belum ada lowongan aktif. Publikasikan lowongan pertama untuk mulai menerima pelamar.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.activeJobs.map((j) => (
                <div
                  key={j.id}
                  className="p-4 rounded-2xl bg-[var(--md-surface-container)] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                      {j.title}
                    </div>
                    <div className="text-[var(--text-muted)] mt-0.5">
                      {j.department} / {j.location}
                    </div>
                  </div>
                  <span className="font-mono-num px-3 py-1 rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] font-semibold shrink-0">
                    {j.applicant_count} pelamar
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="surface-card p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg sm:text-xl font-semibold m-0">Wawancara Terbaru</h2>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onNavigate('company-applicants');
              }}
              className="btn-ghost text-xs px-3"
            >
              Lihat hasil
            </button>
          </div>
          {!data?.latestInterviews || data.latestInterviews.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] m-0">
              Belum ada sesi wawancara yang diselesaikan pelamar.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.latestInterviews.map((intItem) => (
                <div
                  key={intItem.id}
                  className="p-4 rounded-2xl bg-[var(--md-surface-container)] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                      {intItem.candidate_name}
                    </div>
                    <div className="text-[var(--text-muted)] mt-0.5 truncate">
                      {intItem.target_position}
                    </div>
                  </div>
                  <span className="font-mono-num px-3 py-1 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-semibold shrink-0">
                    {intItem.overall_score}/100
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
