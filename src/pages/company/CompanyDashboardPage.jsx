import React, { useEffect, useState } from 'react';
import { ArrowRight, Plus, Users, Briefcase, ClipboardCheck } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';
import ScoreGauge from '../../components/common/ScoreGauge';
import SkeletonCard from '../../components/common/SkeletonCard';
import haptics from '../../utils/haptics';

export default function CompanyDashboardPage({ onNavigate, onOpenApplicant }) {
  const { addToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getCompanyDashboard()
      .then(setData)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-4 surface-card p-5 sm:p-6 flex flex-col items-center justify-center text-center">
          <div className="text-xs font-semibold text-[var(--text-muted)] mb-1">
            Rata-rata Skor Wawancara Pelamar
          </div>
          <ScoreGauge
            score={s.avg_score || 0}
            size="md"
            caption="dari 100"
            perspective="hr"
            showDescription
            emptyText="Skor rata-rata akan dihitung setelah pelamar menyelesaikan sesi wawancara."
          />
        </div>

        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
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
      </div>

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
                onNavigate('company-interviews');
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
