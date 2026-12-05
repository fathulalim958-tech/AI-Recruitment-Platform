import React, { useEffect, useState } from 'react';
import {
  Video,
  Briefcase,
  Trophy,
  ArrowRight,
  MapPin,
  FileSearch,
  BookOpen,
  UserCheck,
} from 'lucide-react';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { ScoreRing, StatusBadge } from '../components/common/UIPrimitives';
import SkeletonCard from '../components/common/SkeletonCard';

export default function DashboardPage({ onNavigate, onApplyJob, onOpenInterviewDetail }) {
  const { candidateProfile, addToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .getCandidateDashboard()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [addToast]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
      </div>
    );
  }

  const firstName = (candidateProfile?.full_name || data?.profile?.full_name || 'Kandidat').split(' ')[0];
  const latest = data?.latestInterview;

  return (
    <div className="space-y-6">
      {/* Header Greeting + Quick Shortcuts */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0f172a] m-0">Dashboard</h1>
          <p className="text-sm font-semibold text-slate-700 mt-1 m-0">
            Selamat datang, {firstName}!
          </p>
          <p className="text-xs text-slate-500 mt-0.5 m-0">
            Terus tingkatkan kemampuan Anda untuk meraih pekerjaan terbaik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => onNavigate('cv-analyzer')} className="btn-secondary">
            <FileSearch size={16} className="text-[#2563eb]" />
            <span>AI CV Analyzer</span>
          </button>
          <button type="button" onClick={() => onNavigate('interview')} className="btn-primary">
            <Video size={16} />
            <span>AI Interview</span>
          </button>
        </div>
      </div>

      {/* Top 4 Summary Cards (Matching Screen 2) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="enterprise-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563eb] flex items-center justify-center">
              <Video size={20} />
            </div>
            <span className="text-2xl font-extrabold text-[#0f172a]">{data?.totalInterviews || 0}</span>
          </div>
          <div className="text-xs font-semibold text-slate-500 mt-3">Total Wawancara Selesai</div>
        </div>

        <div className="enterprise-card p-5 flex items-center gap-4">
          <ScoreRing score={data?.averageScore || 0} size={58} strokeWidth={6} subtitle="" color="#10b981" />
          <div>
            <div className="text-xl font-extrabold text-[#0f172a]">{data?.averageScore || 0}%</div>
            <div className="text-xs font-semibold text-slate-500">Rata-rata Skor</div>
          </div>
        </div>

        <div className="enterprise-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <UserCheck size={20} />
            </div>
            <span className="text-2xl font-extrabold text-[#0f172a]">{data?.profileCompletion || 0}%</span>
          </div>
          <div className="flex items-center justify-between mt-3">
            <span className="text-xs font-semibold text-slate-500">Kelengkapan Profil</span>
            <span className="text-[11px] font-bold text-[#2563eb]">{data?.activeVacanciesCount || 0} Lowongan</span>
          </div>
        </div>

        <div className="enterprise-card p-5 bg-gradient-to-br from-[#eff6ff] to-[#dbeafe] border-blue-200 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-extrabold text-[#1e3a8a]">Tetap semangat!</div>
            <p className="text-xs text-slate-600 mt-1 m-0 leading-snug">
              Anda semakin dekat dengan pekerjaan impian.
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <Trophy size={24} />
          </div>
        </div>
      </div>

      {/* Main Two Columns: Rekomendasi Lowongan & Wawancara Terakhir */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Recommended Job Vacancies + Recent Activity */}
        <div className="lg:col-span-7 space-y-6">
          <div className="enterprise-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold m-0">Lowongan Perusahaan Aktif</h2>
              <button
                type="button"
                onClick={() => onNavigate('interview')}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#2563eb] bg-transparent border-0 cursor-pointer"
              >
                <span>Lihat Semua</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {!data?.recommendedJobs || data.recommendedJobs.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-200/70 text-center space-y-2">
                <Briefcase size={24} className="mx-auto text-slate-400" />
                <div className="text-sm font-bold text-slate-700">Belum Ada Lowongan Dipublikasikan</div>
                <p className="text-xs text-slate-500 m-0">
                  Saat perusahaan mempublikasikan lowongan aktif, daftar posisi akan otomatis tampil di sini. Anda tetap dapat mencoba simulasi wawancara mandiri kapan saja.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recommendedJobs.map((job) => (
                  <div key={job.id} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#0f2143] text-white font-bold text-sm flex items-center justify-center shrink-0">
                        {job.company_name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#0f172a] truncate">{job.title}</div>
                        <div className="text-xs text-slate-600 truncate">{job.company_name}</div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                          <MapPin size={11} />
                          <span>{job.location} • {job.employment_type}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onApplyJob(job)}
                      className="btn-primary px-4 py-2 text-xs shrink-0"
                    >
                      {job.appliedApplication ? 'Lanjutkan' : 'Lamar'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Interview Activity */}
          <div className="enterprise-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold m-0">Aktivitas Wawancara Terbaru</h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-bold text-[#2563eb] bg-transparent border-0 cursor-pointer"
              >
                Riwayat Lengkap
              </button>
            </div>
            {!data?.recentInterviews || data.recentInterviews.length === 0 ? (
              <p className="text-xs text-slate-500 m-0 py-2">
                Belum ada riwayat sesi wawancara yang dilakukan.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.recentInterviews.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => onOpenInterviewDetail(item.id)}
                    className="p-3 rounded-xl bg-slate-50 hover:bg-blue-50/50 border border-slate-200/70 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-800">{item.target_position}</div>
                      <div className="text-[11px] text-slate-500">
                        {item.company_name || 'Latihan Mandiri'} • {new Date(item.started_at).toLocaleDateString('id-ID')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#2563eb]">{item.overall_score}/100</span>
                      <StatusBadge status={item.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Latest Interview Card & Learning Recommendations */}
        <div className="lg:col-span-5 space-y-6">
          <div className="enterprise-card p-6 space-y-4">
            <h2 className="text-base font-bold m-0">Wawancara Terakhir</h2>
            {!latest ? (
              <div className="p-5 rounded-xl bg-slate-50 text-center space-y-3">
                <p className="text-xs text-slate-500 m-0">
                  Anda belum memiliki hasil wawancara. Mulai wawancara pertama Anda sekarang!
                </p>
                <button type="button" onClick={() => onNavigate('interview')} className="btn-primary text-xs">
                  Mulai Wawancara AI
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <StatusBadge status={latest.status} />
                <div>
                  <div className="text-lg font-extrabold text-[#0f172a]">{latest.target_position}</div>
                  <div className="text-xs text-slate-600">{latest.company_name || 'Simulasi Mandiri'}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    {new Date(latest.started_at).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}{' '}
                    • Skor <strong>{latest.overall_score}/100</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenInterviewDetail(latest.id)}
                  className="btn-secondary w-full text-xs"
                >
                  Lihat Evaluasi Lengkap
                </button>
              </div>
            )}
          </div>

          <div className="enterprise-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold m-0">Rekomendasi Materi Belajar</h2>
              <button
                type="button"
                onClick={() => onNavigate('learning')}
                className="text-xs font-bold text-[#2563eb] bg-transparent border-0 cursor-pointer"
              >
                Buka Panduan
              </button>
            </div>
            {!data?.learningMaterials || data.learningMaterials.length === 0 ? (
              <p className="text-xs text-slate-500 m-0">
                Rekomendasi materi belajar personal akan otomatis disusun setelah Anda menyelesaikan wawancara AI.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.learningMaterials.map((m) => (
                  <div key={m.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start gap-2.5">
                    <BookOpen size={15} className="text-[#2563eb] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 truncate">{m.title}</div>
                      <div className="text-[11px] text-slate-500">{m.competency_tag} • {m.timeframe}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
