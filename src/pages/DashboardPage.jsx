import React, { useEffect, useState } from 'react';
import {
  Video,
  Briefcase,
  ArrowRight,
  MapPin,
  FileSearch,
  BookOpen,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { PageHeader, ScoreRing, StatusBadge } from '../components/common/UIPrimitives';
import SkeletonCard from '../components/common/SkeletonCard';

export default function DashboardPage({ onNavigate, onApplyJob, onOpenInterviewDetail }) {
  const { candidateProfile, addToast } = useApp();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getCandidateDashboard()
      .then((res) => {
        if (active) {
          setData(res);
          setErrorMsg('');
        }
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message);
        addToast(err.message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [addToast]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <SkeletonCard lines={5} />
          </div>
          <div className="lg:col-span-5">
            <SkeletonCard lines={4} />
          </div>
        </div>
      </div>
    );
  }

  if (errorMsg && !data) {
    return (
      <div className="surface-card p-6 border-[var(--primitive-crimson-200)] flex items-start gap-3">
        <AlertCircle size={19} className="text-[var(--color-danger)] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <h2 className="text-base font-semibold m-0">Gagal memuat ringkasan dashboard</h2>
          <p className="text-sm text-[var(--text-secondary)] m-0">{errorMsg}</p>
        </div>
      </div>
    );
  }

  const firstName = (candidateProfile?.full_name || data?.profile?.full_name || 'Kandidat').split(' ')[0];
  const latest = data?.latestInterview;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Halo, ${firstName}`}
        subtitle="Pantau progres lamaran, kecocokan CV, dan hasil evaluasi wawancara Anda."
        action={
          <>
            <button type="button" onClick={() => onNavigate('cv-analyzer')} className="btn-secondary">
              <FileSearch size={16} aria-hidden="true" />
              <span>Analisis CV</span>
            </button>
            <button type="button" onClick={() => onNavigate('interview')} className="btn-primary">
              <Video size={16} aria-hidden="true" />
              <span>Mulai Wawancara</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)]">Wawancara selesai</div>
            <div className="font-mono-num text-2xl font-semibold text-[var(--text-primary)] mt-1">
              {data?.totalInterviews || 0}
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-1">
              {data?.activeVacanciesCount || 0} lowongan aktif tersedia
            </div>
          </div>
          <div
            className="w-11 h-11 rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <Video size={20} />
          </div>
        </div>

        <div className="surface-card p-5 flex items-center gap-4">
          <ScoreRing
            score={data?.averageScore || 0}
            size={60}
            strokeWidth={6}
            subtitle=""
            color="var(--color-primary)"
          />
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)]">Rata-rata skor</div>
            <div className="font-mono-num text-2xl font-semibold text-[var(--text-primary)] mt-0.5">
              {data?.averageScore || 0}
              <span className="text-sm font-normal text-[var(--text-muted)]">/100</span>
            </div>
          </div>
        </div>

        <div className="surface-card p-5 flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-[var(--text-muted)]">Kelengkapan profil</div>
            <div className="font-mono-num text-2xl font-semibold text-[var(--text-primary)] mt-1">
              {data?.profileCompletion || 0}%
            </div>
            <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] mt-2 overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--color-primary)]"
                style={{ width: `${Math.min(100, data?.profileCompletion || 0)}%` }}
              />
            </div>
          </div>
          <div
            className="w-11 h-11 rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)] flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <UserCheck size={20} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <section className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold m-0">Lowongan Perusahaan Aktif</h2>
              <button
                type="button"
                onClick={() => onNavigate('interview')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline bg-transparent border-0 min-h-[44px] px-1"
              >
                <span>Lihat semua</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>

            {!data?.recommendedJobs || data.recommendedJobs.length === 0 ? (
              <div className="p-6 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-center space-y-2">
                <Briefcase size={22} className="mx-auto text-[var(--text-muted)]" aria-hidden="true" />
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  Belum ada lowongan yang dibuka
                </div>
                <p className="text-xs text-[var(--text-secondary)] m-0 max-w-md mx-auto leading-relaxed">
                  Saat perusahaan mempublikasikan lowongan baru, daftar posisi akan tampil di sini. Sementara itu, Anda tetap bisa memulai simulasi wawancara mandiri.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {data.recommendedJobs.map((job) => (
                  <div
                    key={job.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        aria-hidden="true"
                        className="w-10 h-10 rounded-lg bg-[var(--bg-rail)] text-white font-semibold text-sm flex items-center justify-center shrink-0"
                      >
                        {job.company_name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {job.title}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] truncate">
                          {job.company_name}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] mt-1">
                          <MapPin size={12} aria-hidden="true" />
                          <span>
                            {job.location} / {job.employment_type}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onApplyJob(job)}
                      className="btn-primary text-xs shrink-0 w-full sm:w-auto"
                    >
                      {job.appliedApplication ? 'Lanjutkan Lamaran' : 'Lamar Posisi'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold m-0">Aktivitas Wawancara Terbaru</h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-semibold text-[var(--color-primary)] hover:underline bg-transparent border-0 min-h-[44px] px-1"
              >
                Riwayat lengkap
              </button>
            </div>
            {!data?.recentInterviews || data.recentInterviews.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] m-0 py-2">
                Belum ada riwayat sesi wawancara. Mulai sesi pertama untuk melihat hasil evaluasi Anda.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.recentInterviews.slice(0, 3).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenInterviewDetail(item.id)}
                    className="w-full text-left p-3.5 rounded-xl bg-[var(--bg-page)] hover:bg-[var(--bg-subtle)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {item.target_position}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] mt-0.5">
                        {item.company_name || 'Simulasi Mandiri'} /{' '}
                        {new Date(item.started_at).toLocaleDateString('id-ID')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono-num text-xs font-semibold text-[var(--color-primary)]">
                        {item.overall_score}/100
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <section className="surface-card p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold m-0">Wawancara Terakhir</h2>
            {!latest ? (
              <div className="p-5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-center space-y-3">
                <p className="text-sm text-[var(--text-secondary)] m-0">
                  Anda belum menyelesaikan sesi wawancara. Mulai wawancara sekarang untuk mendapatkan evaluasi kompetensi.
                </p>
                <button type="button" onClick={() => onNavigate('interview')} className="btn-primary text-xs">
                  Mulai Wawancara
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <StatusBadge status={latest.status} />
                <div>
                  <div className="font-display text-xl font-semibold text-[var(--text-primary)]">
                    {latest.target_position}
                  </div>
                  <div className="text-sm text-[var(--text-secondary)] mt-0.5">
                    {latest.company_name || 'Simulasi Mandiri'}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-2 flex items-center gap-2">
                    <span>
                      {new Date(latest.started_at).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    <span aria-hidden="true">/</span>
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      Skor {latest.overall_score}/100
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenInterviewDetail(latest.id)}
                  className="btn-secondary w-full"
                >
                  Lihat Evaluasi Lengkap
                </button>
              </div>
            )}
          </section>

          <section className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold m-0">Materi Belajar Prioritas</h2>
              <button
                type="button"
                onClick={() => onNavigate('learning')}
                className="text-xs font-semibold text-[var(--color-primary)] hover:underline bg-transparent border-0 min-h-[44px] px-1"
              >
                Buka panduan
              </button>
            </div>
            {!data?.learningMaterials || data.learningMaterials.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] m-0 leading-relaxed">
                Materi belajar akan disusun otomatis setelah Anda menyelesaikan minimal satu sesi wawancara.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.learningMaterials.map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] flex items-start gap-2.5"
                  >
                    <BookOpen
                      size={16}
                      className="text-[var(--color-primary)] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {m.title}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] mt-0.5">
                        {m.competency_tag} / {m.timeframe}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
