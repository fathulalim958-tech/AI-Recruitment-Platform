import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Download,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Video,
  MapPin,
} from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';
import EmptyState from '../../components/common/EmptyState';
import SkeletonCard from '../../components/common/SkeletonCard';
import haptics from '../../utils/haptics';

export default function CompanyInterviewsPage({ onOpenApplicant }) {
  const { addToast } = useApp();
  const [tab, setTab] = useState('ai');
  const [applicants, setApplicants] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(() => {
    setLoading(true);
    Promise.all([api.listCompanyApplicants(), api.listCompanySchedules()])
      .then(([appRows, schedRows]) => {
        setApplicants(appRows.filter((r) => r.interview_id));
        setSchedules(schedRows || []);
      })
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleScheduleStatus = async (scheduleId, nextStatus) => {
    haptics.confirm();
    try {
      await api.updateCompanySchedule(scheduleId, {
        status: nextStatus,
        sendEmail: nextStatus === 'cancelled',
      });
      addToast(
        nextStatus === 'completed'
          ? 'Jadwal ditandai selesai.'
          : 'Jadwal wawancara telah dibatalkan.',
        'info'
      );
      loadAll();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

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
        title="Wawancara & Penjadwalan"
        subtitle="Tinjau hasil evaluasi wawancara AI sekaligus pantau seluruh agenda wawancara lanjutan bersama tim HR."
      />

      <div
        role="tablist"
        aria-label="Pilih jenis sesi wawancara"
        className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-full bg-[var(--md-surface-container)] border border-[var(--card-border)]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'ai'}
          onClick={() => {
            haptics.tap();
            setTab('ai');
          }}
          className={`min-h-[44px] px-5 py-2 rounded-full border-0 text-sm font-semibold transition-colors ${
            tab === 'ai'
              ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
              : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
          }`}
        >
          Wawancara AI ({applicants.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'followup'}
          onClick={() => {
            haptics.tap();
            setTab('followup');
          }}
          className={`min-h-[44px] px-5 py-2 rounded-full border-0 text-sm font-semibold transition-colors ${
            tab === 'followup'
              ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
              : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
          }`}
        >
          Jadwal Lanjutan HR ({schedules.length})
        </button>
      </div>

      {loading ? (
        <SkeletonCard lines={5} />
      ) : tab === 'ai' ? (
        applicants.length === 0 ? (
          <EmptyState
            title="Belum ada wawancara AI selesai"
            description="Kandidat yang telah mengikuti sesi wawancara adaptif pada lowongan perusahaan Anda akan tampil di daftar ini."
          />
        ) : (
          <div className="surface-card p-5 sm:p-6">
            <div className="space-y-3 md:hidden">
              {applicants.map((row) => (
                <article
                  key={row.id}
                  className="p-4 rounded-2xl bg-[var(--md-surface-container)] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                        {row.candidate_name}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] truncate">
                        {row.job_title}
                      </div>
                    </div>
                    <StatusBadge status={row.interview_status} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span className="font-mono-num">
                      {Math.max(1, Math.round((row.duration_seconds || 60) / 60))} mnt
                    </span>
                    <span className="font-mono-num font-semibold text-[var(--md-primary)]">
                      Skor: {row.interview_score != null ? `${row.interview_score}/100` : '-'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      onOpenApplicant(row.id);
                    }}
                    className="btn-tonal w-full text-xs"
                  >
                    <span>Buka Transkrip &amp; Skor</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--card-border)] text-xs font-semibold text-[var(--text-muted)]">
                    <th className="py-3 pr-4">Kandidat</th>
                    <th className="py-3 px-3">Posisi Lowongan</th>
                    <th className="py-3 px-3">Durasi</th>
                    <th className="py-3 px-3">Skor Wawancara</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--card-border)]">
                  {applicants.map((row) => (
                    <tr key={row.id} className="hover:bg-[var(--state-hover)] transition-colors">
                      <td className="py-3.5 pr-4">
                        <div className="font-semibold text-[var(--text-primary)]">
                          {row.candidate_name}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)]">
                          {row.candidate_email}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-medium text-[var(--text-primary)]">
                        {row.job_title}
                      </td>
                      <td className="py-3.5 px-3 font-mono-num text-xs text-[var(--text-secondary)]">
                        {Math.max(1, Math.round((row.duration_seconds || 60) / 60))} mnt
                      </td>
                      <td className="py-3.5 px-3 font-mono-num font-semibold text-[var(--md-primary)]">
                        {row.interview_score != null ? `${row.interview_score}/100` : '-'}
                      </td>
                      <td className="py-3.5 px-3">
                        <StatusBadge status={row.interview_status} />
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            haptics.tap();
                            onOpenApplicant(row.id);
                          }}
                          className="btn-ghost text-xs px-3"
                        >
                          <span>Buka Transkrip &amp; Skor</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : schedules.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="Belum ada jadwal wawancara lanjutan"
          description="Buka detail salah satu pelamar di menu Daftar Pelamar lalu pilih tab Jadwal Lanjutan untuk mengirim undangan wawancara video atau tatap muka."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {schedules.map((sc) => {
            const isActive = sc.status === 'scheduled' || sc.status === 'rescheduled';
            return (
              <article
                key={sc.id}
                className="surface-card p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--md-primary)]">
                        {sc.stage_title}
                      </div>
                      <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] m-0 truncate">
                        {sc.candidate_name}
                      </h2>
                      <div className="text-xs text-[var(--text-secondary)] truncate">
                        {sc.job_title} ({sc.department})
                      </div>
                    </div>
                    <StatusBadge status={sc.status} />
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[var(--md-surface-container)] space-y-1.5 text-xs text-[var(--text-secondary)]">
                    <div className="font-semibold text-[var(--text-primary)]">
                      {new Date(sc.scheduled_start).toLocaleString('id-ID', {
                        weekday: 'short',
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
                    <div className="flex items-center gap-1.5">
                      {sc.interview_mode === 'onsite' ? (
                        <MapPin size={14} className="shrink-0 text-[var(--md-primary)]" aria-hidden="true" />
                      ) : (
                        <Video size={14} className="shrink-0 text-[var(--md-primary)]" aria-hidden="true" />
                      )}
                      <span className="truncate">{sc.location_or_url}</span>
                    </div>
                    {sc.interviewer_name && (
                      <div>
                        <strong className="text-[var(--text-primary)]">Pewawancara:</strong>{' '}
                        {sc.interviewer_name}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--card-border)]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {sc.google_calendar_url && isActive && (
                      <a
                        href={sc.google_calendar_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-tonal text-xs px-3.5 min-h-[40px]"
                      >
                        <ExternalLink size={13} aria-hidden="true" />
                        <span>Google Calendar</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDownloadIcs(sc.id)}
                      className="btn-secondary text-xs px-3.5 min-h-[40px]"
                    >
                      <Download size={13} aria-hidden="true" />
                      <span>.ics</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {isActive && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleScheduleStatus(sc.id, 'completed')}
                          className="icon-btn text-[var(--md-primary)]"
                          title="Tandai selesai"
                          aria-label={`Tandai wawancara ${sc.candidate_name} selesai`}
                        >
                          <CheckCircle2 size={18} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleScheduleStatus(sc.id, 'cancelled')}
                          className="icon-btn text-[var(--md-error)]"
                          title="Batalkan jadwal"
                          aria-label={`Batalkan jadwal wawancara ${sc.candidate_name}`}
                        >
                          <XCircle size={18} aria-hidden="true" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        onOpenApplicant(sc.application_id);
                      }}
                      className="btn-ghost text-xs px-3"
                    >
                      <span>Pelamar</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
