import React, { useEffect, useState } from 'react';
import { ArrowRight, Plus, Users, Briefcase, ClipboardCheck, Award } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';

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
    return <div className="enterprise-card p-8 text-sm text-slate-500">Memuat dashboard rekrutmen...</div>;
  }

  const s = data?.stats || {};
  const funnel = data?.funnel || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Perusahaan"
        subtitle="Selamat datang di dashboard rekrutmen Anda!"
        action={
          <button type="button" onClick={() => onNavigate('company-jobs')} className="btn-primary">
            <Plus size={16} />
            <span>Buat Lowongan</span>
          </button>
        }
      />

      {/* Top 6 Recruitment KPIs from SQL (Matching Screen 7) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          { label: 'Total Pelamar', val: s.total_applications || 0, icon: Users, color: 'text-[#2563eb]' },
          { label: 'Lowongan Aktif', val: s.active_vacancies || 0, icon: Briefcase, color: 'text-emerald-600' },
          { label: 'Menunggu Screening', val: s.waiting_screening || 0, icon: Users, color: 'text-amber-600' },
          { label: 'Wawancara Selesai', val: s.completed_interviews || 0, icon: ClipboardCheck, color: 'text-[#2563eb]' },
          { label: 'Menunggu Review HR', val: s.awaiting_hr_review || 0, icon: ClipboardCheck, color: 'text-violet-600' },
          { label: 'Rata-rata Skor AI', val: `${s.avg_score || 0}/100`, icon: Award, color: 'text-emerald-600' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="enterprise-card p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-2xl font-extrabold text-[#0f172a]">{kpi.val}</span>
                <Icon size={18} className={kpi.color} />
              </div>
              <div className="text-xs font-semibold text-slate-500 mt-2">{kpi.label}</div>
            </div>
          );
        })}
      </div>

      {/* Funnel Rekrutmen & Kandidat Terbaru (Matching Screen 7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 enterprise-card p-6 space-y-4">
          <h2 className="text-base font-bold m-0">Funnel Rekrutmen</h2>
          <div className="space-y-3 pt-2">
            {funnel.map((step, idx) => {
              const widths = ['100%', '84%', '68%', '52%'];
              const colors = [
                'bg-[#3b82f6] text-white',
                'bg-[#60a5fa] text-white',
                'bg-[#93c5fd] text-[#0f2143]',
                'bg-[#dbeafe] text-[#0f2143]',
              ];
              return (
                <div key={step.stage} className="flex justify-center">
                  <div
                    style={{ width: widths[idx] || '50%' }}
                    className={`py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-between shadow-2xs ${colors[idx]}`}
                  >
                    <span>{step.stage}</span>
                    <span>{step.count}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 enterprise-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold m-0">Kandidat Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigate('company-applicants')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#2563eb] bg-transparent border-0 cursor-pointer"
            >
              <span>Lihat Semua</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {!data?.recentApplicants || data.recentApplicants.length === 0 ? (
            <p className="text-xs text-slate-500 m-0 py-4 text-center">
              Belum ada pelamar yang masuk pada lowongan perusahaan Anda.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentApplicants.map((app) => (
                <div
                  key={app.id}
                  onClick={() => onOpenApplicant(app.id)}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 rounded-lg px-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#0f2143] text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {app.candidate_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#0f172a] truncate">{app.candidate_name}</div>
                      <div className="text-xs text-slate-500 truncate">{app.job_title}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <StatusBadge status={app.status} />
                    <div className="text-[11px] text-slate-400 mt-1">
                      {new Date(app.created_at).toLocaleDateString('id-ID')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Active Jobs & Latest Interview Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="enterprise-card p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold m-0">Lowongan Aktif</h2>
            <button
              type="button"
              onClick={() => onNavigate('company-jobs')}
              className="text-xs font-bold text-[#2563eb] bg-transparent border-0 cursor-pointer"
            >
              Kelola Lowongan
            </button>
          </div>
          {!data?.activeJobs || data.activeJobs.length === 0 ? (
            <p className="text-xs text-slate-500 m-0">Belum ada lowongan aktif. Buat lowongan pertama Anda!</p>
          ) : (
            <div className="space-y-2">
              {data.activeJobs.map((j) => (
                <div key={j.id} className="p-3 rounded-xl bg-slate-50 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-slate-800">{j.title}</div>
                    <div className="text-slate-500">{j.department} • {j.location}</div>
                  </div>
                  <span className="font-bold text-[#2563eb]">{j.applicant_count} Pelamar</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="enterprise-card p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold m-0">Wawancara AI Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigate('company-interviews')}
              className="text-xs font-bold text-[#2563eb] bg-transparent border-0 cursor-pointer"
            >
              Lihat Hasil
            </button>
          </div>
          {!data?.latestInterviews || data.latestInterviews.length === 0 ? (
            <p className="text-xs text-slate-500 m-0">Belum ada wawancara AI yang diselesaikan pelamar.</p>
          ) : (
            <div className="space-y-2">
              {data.latestInterviews.map((intItem) => (
                <div key={intItem.id} className="p-3 rounded-xl bg-slate-50 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-slate-800">{intItem.candidate_name}</div>
                    <div className="text-slate-500">{intItem.target_position}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                    Skor: {intItem.overall_score}/100
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
