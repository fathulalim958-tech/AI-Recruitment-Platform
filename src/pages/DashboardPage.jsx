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
  Calendar,
  ExternalLink,
  Download,
} from 'lucide-react';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { PageHeader, StatusBadge } from '../components/common/UIPrimitives';
import ScoreGauge from '../components/common/ScoreGauge';
import SkeletonCard from '../components/common/SkeletonCard';
import haptics from '../utils/haptics';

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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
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
      <div className="p-6 rounded-[var(--shape-xl)] bg-[var(--md-error-container)] text-[var(--md-on-error-container)] flex items-start gap-3">
        <AlertCircle size={20} className="shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--md-on-error-container)] m-0">
            Gagal memuat ringkasan dashboard
          </h2>
          <p className="text-sm opacity-90 m-0">{errorMsg}</p>
        </div>
      </div>
    );
  }

  const firstName = (candidateProfile?.full_name || data?.profile?.full_name || 'Kandidat').split(' ')[0];
  const latest = data?.latestInterview;
  const schedules = data?.upcomingSchedules || [];
  const myApplications = data?.myApplications || [];

  const handleDownloadIcs = async (scheduleId) => {
    haptics.tap();
    try {
      await api.downloadScheduleIcs(scheduleId);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Halo, ${firstName}`}
        subtitle="Pantau progres lamaran, kecocokan CV, dan hasil evaluasi wawancara Anda."
        action={
          <>
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onNavigate('cv-analyzer');
              }}
              className="btn-tonal"
            >
              <FileSearch size={17} aria-hidden="true" />
              <span>Analisis CV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                haptics.confirm();
                onNavigate('interview');
              }}
              className="btn-primary"
            >
              <Video size={17} aria-hidden="true" />
              <span>Mulai Wawancara</span>
            </button>
          </>
        }
      />

      {schedules.length > 0 && (
        <section className="surface-card p-5 sm:p-6 space-y-4 border-[var(--md-primary)]/40">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className="w-10 h-10 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Calendar size={20} />
              </span>
              <div>
                <h2 className="font-display text-lg sm:text-xl font-semibold m-0">
                  Undangan Wawancara Lanjutan
                </h2>
                <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                  Jadwal wawancara tatap muka atau video dari perusahaan yang Anda lamar.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {schedules.map((sc) => {
              const isActive = sc.status === 'scheduled' || sc.status === 'rescheduled';
              const isHttpUrl = /^https?:\/\//i.test(sc.location_or_url || '');
              return (
                <article
                  key={sc.id}
                  className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] flex flex-col justify-between gap-3.5 text-xs"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--md-primary)]">
                          {sc.company_name} · {sc.job_title}
                        </div>
                        <h3 className="font-display text-base font-semibold text-[var(--text-primary)] m-0 mt-0.5">
                          {sc.stage_title}
                        </h3>
                      </div>
                      <StatusBadge status={sc.status} />
                    </div>

                    <div className="text-[var(--text-primary)] font-semibold">
                      {new Date(sc.scheduled_start).toLocaleString('id-ID', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      -{' '}
                      {new Date(sc.scheduled_end).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      ({sc.timezone})
                    </div>

                    <div className="text-[var(--text-secondary)] flex items-center gap-1.5">
                      {sc.interview_mode === 'onsite' ? (
                        <MapPin size={14} className="text-[var(--md-primary)] shrink-0" aria-hidden="true" />
                      ) : (
                        <Video size={14} className="text-[var(--md-primary)] shrink-0" aria-hidden="true" />
                      )}
                      {isHttpUrl ? (
                        <a
                          href={sc.location_or_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[var(--md-primary)] font-semibold underline break-all"
                        >
                          {sc.location_or_url}
                        </a>
                      ) : (
                        <span>{sc.location_or_url}</span>
                      )}
                    </div>

                    {sc.interviewer_name && (
                      <div className="text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">Pewawancara:</strong>{' '}
                        {sc.interviewer_name}
                      </div>
                    )}

                    {sc.candidate_instructions && (
                      <div className="p-3 rounded-xl bg-[var(--card-bg)] text-[var(--text-secondary)] leading-relaxed">
                        {sc.candidate_instructions}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--card-border)]">
                    {sc.google_calendar_url && isActive && (
                      <a
                        href={sc.google_calendar_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary text-xs px-4 min-h-[40px]"
                      >
                        <ExternalLink size={14} aria-hidden="true" />
                        <span>Simpan ke Google Calendar</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDownloadIcs(sc.id)}
                      className="btn-tonal text-xs px-4 min-h-[40px]"
                    >
                      <Download size={14} aria-hidden="true" />
                      <span>Unduh Kalender (.ics)</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
        <div className="md:col-span-5 surface-card p-5 sm:p-6 flex flex-col items-center justify-center text-center">
          <div className="text-xs font-semibold text-[var(--text-muted)] mb-1">Rata-rata Skor Wawancara AI</div>
          <ScoreGauge
            score={data?.averageScore || 0}
            size="md"
            caption="dari 100"
            showDescription
            emptyText="Belum ada sesi selesai. Ikuti wawancara pertama untuk melihat penilaian kesiapan Anda."
          />
        </div>

        <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="surface-card p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[var(--text-muted)]">Wawancara Selesai</span>
              <span
                className="w-11 h-11 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Video size={20} />
              </span>
            </div>
            <div>
              <div className="font-display tabular-nums text-4xl font-semibold text-[var(--text-primary)] leading-none">
                {data?.totalInterviews || 0}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-2">
                {data?.activeVacanciesCount || 0} lowongan aktif tersedia
              </div>
            </div>
          </div>

          <div className="surface-card p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[var(--text-muted)]">Kelengkapan Profil</span>
              <span
                className="w-11 h-11 rounded-2xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <UserCheck size={20} />
              </span>
            </div>
            <div>
              <div className="font-display tabular-nums text-4xl font-semibold text-[var(--text-primary)] leading-none">
                {data?.profileCompletion || 0}%
              </div>
              <div className="h-2 rounded-full bg-[var(--md-surface-container-highest)] mt-3 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--md-primary)] transition-all"
                  style={{ width: `${Math.min(100, data?.profileCompletion || 0)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {myApplications.length > 0 && (
            <section className="surface-card p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg sm:text-xl font-semibold m-0">
                Status Lamaran Anda
              </h2>
              <div className="space-y-2.5">
                {myApplications.map((appItem) => (
                  <div
                    key={appItem.application_id}
                    className="p-4 rounded-2xl bg-[var(--md-surface-container)] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {appItem.job_title}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {appItem.company_name} · {appItem.location}
                      </div>
                    </div>
                    <StatusBadge status={appItem.status} />
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg sm:text-xl font-semibold m-0">Lowongan Perusahaan Aktif</h2>
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  onNavigate('interview');
                }}
                className="btn-ghost text-xs px-3"
              >
                <span>Lihat semua</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>

            {!data?.recommendedJobs || data.recommendedJobs.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[var(--md-surface-container)] text-center space-y-2">
                <Briefcase size={24} className="mx-auto text-[var(--text-muted)]" aria-hidden="true" />
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  Belum ada lowongan yang dibuka
                </div>
                <p className="text-xs text-[var(--text-secondary)] m-0 max-w-md mx-auto leading-relaxed">
                  Saat perusahaan mempublikasikan lowongan baru, daftar posisi akan tampil di sini. Sementara itu, Anda tetap bisa memulai simulasi wawancara mandiri.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.recommendedJobs.map((job) => (
                  <div
                    key={job.id}
                    className="p-4 rounded-2xl bg-[var(--md-surface-container)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        aria-hidden="true"
                        className="w-11 h-11 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-display font-bold text-sm flex items-center justify-center shrink-0"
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
                      onClick={() => {
                        haptics.confirm();
                        onApplyJob(job);
                      }}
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
              <h2 className="font-display text-lg sm:text-xl font-semibold m-0">Aktivitas Wawancara Terbaru</h2>
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  onNavigate('history');
                }}
                className="btn-ghost text-xs px-3"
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
                    onClick={() => {
                      haptics.tap();
                      onOpenInterviewDetail(item.id);
                    }}
                    className="w-full text-left p-4 rounded-2xl bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-container-high)] border-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors"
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
                      <span className="font-mono-num text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--md-surface-container-lowest)] text-[var(--md-primary)]">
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
            <h2 className="font-display text-lg sm:text-xl font-semibold m-0">Wawancara Terakhir</h2>
            {!latest ? (
              <div className="p-5 rounded-2xl bg-[var(--md-surface-container)] text-center space-y-3">
                <p className="text-sm text-[var(--text-secondary)] m-0">
                  Anda belum menyelesaikan sesi wawancara. Mulai wawancara sekarang untuk mendapatkan evaluasi kompetensi.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    haptics.confirm();
                    onNavigate('interview');
                  }}
                  className="btn-primary text-xs"
                >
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
                  onClick={() => {
                    haptics.tap();
                    onOpenInterviewDetail(latest.id);
                  }}
                  className="btn-tonal w-full"
                >
                  Lihat Evaluasi Lengkap
                </button>
              </div>
            )}
          </section>

          <section className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg sm:text-xl font-semibold m-0">Materi Belajar Prioritas</h2>
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  onNavigate('learning');
                }}
                className="btn-ghost text-xs px-3"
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
                    className="p-4 rounded-2xl bg-[var(--md-surface-container)] flex items-start gap-3"
                  >
                    <span
                      className="w-9 h-9 rounded-xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <BookOpen size={17} />
                    </span>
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
