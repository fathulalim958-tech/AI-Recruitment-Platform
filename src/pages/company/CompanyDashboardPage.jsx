import React, { useEffect, useState } from 'react';
import { ArrowRight, Plus, Users, Briefcase, ClipboardCheck, Award } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';
import SkeletonCard from '../../components/common/SkeletonCard';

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
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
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
    'bg-[var(--bg-rail)] text-[var(--text-on-dark)] border border-[var(--border-subtle)]',
    'bg-[var(--color-primary)] text-[var(--text-on-primary)]',
    'bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)]',
    'bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)]',
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard HR"
        subtitle="Pantau pergerakan pelamar, lowongan aktif, dan hasil evaluasi wawancara perusahaan Anda."
        action={
          <button type="button" onClick={() => onNavigate('company-jobs')} className="btn-primary">
            <Plus size={16} aria-hidden="true" />
            <span>Buat Lowongan</span>
          </button>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          { label: 'Total Pelamar', val: s.total_applications || 0, icon: Users },
          { label: 'Lowongan Aktif', val: s.active_vacancies || 0, icon: Briefcase },
          { label: 'Menunggu Seleksi', val: s.waiting_screening || 0, icon: Users },
          { label: 'Wawancara Selesai', val: s.completed_interviews || 0, icon: ClipboardCheck },
          { label: 'Menunggu Review HR', val: s.awaiting_hr_review || 0, icon: ClipboardCheck },
          { label: 'Rata-rata Skor', val: `${s.avg_score || 0}/100`, icon: Award },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="surface-card p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
                  {kpi.val}
                </span>
                <Icon size={17} className="text-[var(--color-primary)] shrink-0" aria-hidden="true" />
              </div>
              <div className="text-xs font-medium text-[var(--text-muted)]">{kpi.label}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 surface-card p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold m-0">Tahapan Seleksi Kandidat</h2>
          <div className="space-y-3 pt-1">
            {funnel.map((step, idx) => {
              const widths = ['100%', '86%', '72%', '58%'];
              return (
                <div key={step.stage} className="flex justify-center">
                  <div
                    style={{ width: widths[idx] || '58%' }}
                    className={`py-3 px-4 rounded-lg font-semibold text-xs flex items-center justify-between gap-2 ${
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
            <h2 className="font-display text-lg font-semibold m-0">Pelamar Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigate('company-applicants')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline bg-transparent border-0 min-h-[44px] px-1"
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
            <div className="divide-y divide-[var(--border-subtle)]">
              {data.recentApplicants.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => onOpenApplicant(app.id)}
                  className="w-full text-left py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 bg-transparent border-0 hover:bg-[var(--bg-page)] rounded-lg px-2 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      aria-hidden="true"
                      className="w-9 h-9 rounded-lg bg-[var(--bg-rail)] text-white font-semibold text-xs flex items-center justify-center shrink-0"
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
            <h2 className="font-display text-lg font-semibold m-0">Lowongan Aktif</h2>
            <button
              type="button"
              onClick={() => onNavigate('company-jobs')}
              className="text-xs font-semibold text-[var(--color-primary)] hover:underline bg-transparent border-0 min-h-[44px] px-1"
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
                  className="p-3.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                      {j.title}
                    </div>
                    <div className="text-[var(--text-muted)] mt-0.5">
                      {j.department} / {j.location}
                    </div>
                  </div>
                  <span className="font-mono-num font-semibold text-[var(--color-primary)] shrink-0">
                    {j.applicant_count} pelamar
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="surface-card p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold m-0">Wawancara Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigate('company-interviews')}
              className="text-xs font-semibold text-[var(--color-primary)] hover:underline bg-transparent border-0 min-h-[44px] px-1"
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
                  className="p-3.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                      {intItem.candidate_name}
                    </div>
                    <div className="text-[var(--text-muted)] mt-0.5 truncate">
                      {intItem.target_position}
                    </div>
                  </div>
                  <span className="font-mono-num px-2.5 py-1 rounded-md bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)] font-semibold shrink-0">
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
