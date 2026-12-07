import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Building2,
  MapPin,
  Clock,
  Search,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  XCircle,
  CircleDot,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { PageHeader, StatusBadge } from '../components/common/UIPrimitives';
import CustomSelect from '../components/common/CustomSelect';
import EmptyState from '../components/common/EmptyState';
import SkeletonCard from '../components/common/SkeletonCard';
import ConfirmDialog from '../components/common/ConfirmDialog';
import haptics from '../utils/haptics';

const STATUS_LABEL_MAP = {
  Applied: 'Lamaran Terkirim',
  'CV Screening': 'Sedang Ditinjau',
  'Interview Pending': 'Sedang Ditinjau',
  'Interview Completed': 'Sedang Ditinjau',
  'HR Review': 'Sedang Ditinjau',
  Shortlisted: 'Seleksi Lanjutan',
  Accepted: 'Diterima',
  Rejected: 'Ditolak',
};

const normalizeStatusGroup = (rawStatus) => {
  return STATUS_LABEL_MAP[rawStatus] || rawStatus || 'Lamaran Terkirim';
};

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua Status' },
  { value: 'Lamaran Terkirim', label: 'Lamaran Terkirim' },
  { value: 'Sedang Ditinjau', label: 'Sedang Ditinjau' },
  { value: 'Seleksi Lanjutan', label: 'Seleksi Lanjutan' },
  { value: 'Diterima', label: 'Diterima' },
  { value: 'Ditolak', label: 'Ditolak' },
];

const PIPELINE_STEPS = ['Lamaran Terkirim', 'Sedang Ditinjau', 'Seleksi Lanjutan', 'Diterima'];

function getStepIndex(label) {
  if (label === 'Lamaran Terkirim') return 0;
  if (label === 'Sedang Ditinjau') return 1;
  if (label === 'Seleksi Lanjutan') return 2;
  if (label === 'Diterima') return 3;
  return -1;
}

export default function ApplicationsPage({ onBrowseJobs }) {
  const { addToast } = useApp();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedIds, setExpandedIds] = useState({});
  const [deleteId, setDeleteId] = useState(null);

  const handleDelete = async () => {
    if (!deleteId) return;
    const targetId = deleteId;
    setDeleteId(null);
    try {
      await api.deleteCandidateApplication(targetId);
      setApplications((prev) => prev.filter((item) => item.id !== targetId));
      addToast('Lamaran berhasil dihapus.', 'success');
    } catch (err) {
      addToast(err.message || 'Gagal menghapus lamaran.', 'error');
    }
  };

  const loadApplications = useCallback(
    async (isManual = false) => {
      try {
        if (isManual) setRefreshing(true);
        else setLoading(true);
        const list = await api.getCandidateApplications();
        setApplications(list || []);
      } catch (err) {
        addToast(err.message || 'Gagal memuat daftar lamaran Anda.', 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [addToast]
  );

  useEffect(() => {
    loadApplications(false);
  }, [loadApplications]);

  const stats = useMemo(() => {
    const counts = {
      total: applications.length,
      reviewing: 0,
      shortlisted: 0,
      accepted: 0,
    };
    for (const app of applications) {
      const label = normalizeStatusGroup(app.status);
      if (label === 'Sedang Ditinjau') counts.reviewing += 1;
      if (label === 'Seleksi Lanjutan') counts.shortlisted += 1;
      if (label === 'Diterima') counts.accepted += 1;
    }
    return counts;
  }, [applications]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      const group = normalizeStatusGroup(app.status);
      if (statusFilter !== 'ALL' && group !== statusFilter) return false;
      if (!q) return true;
      return `${app.company_name} ${app.job_title} ${app.job_location || ''} ${group}`
        .toLowerCase()
        .includes(q);
    });
  }, [applications, searchQuery, statusFilter]);

  const toggleExpand = (id) => {
    haptics.tap();
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeader
          title="Lamaran Saya"
          subtitle="Pantau status terbaru dan riwayat perubahan setiap lamaran pekerjaan yang Anda kirimkan."
        />
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            loadApplications(true);
          }}
          disabled={refreshing || loading}
          className="btn-tonal text-xs px-4"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{refreshing ? 'Memperbarui...' : 'Perbarui Status'}</span>
        </button>
      </div>

      {/* Ringkasan Stat Lamaran */}
      {!loading && applications.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            ['Total Lamaran', stats.total, 'text-[var(--text-primary)]'],
            ['Sedang Ditinjau', stats.reviewing, 'text-[var(--md-warning)]'],
            ['Seleksi Lanjutan', stats.shortlisted, 'text-[var(--md-primary)]'],
            ['Diterima', stats.accepted, 'text-emerald-600 dark:text-emerald-400'],
          ].map(([label, val, colorCls]) => (
            <div key={label} className="surface-card p-4 sm:p-5">
              <div className="text-xs font-medium text-[var(--text-secondary)]">{label}</div>
              <div className={`font-display tabular-nums text-2xl sm:text-3xl font-semibold mt-1 ${colorCls}`}>
                {val}
              </div>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      ) : applications.length === 0 ? (
        <EmptyState
          title="Belum ada lamaran pekerjaan"
          description="Anda belum melamar ke lowongan mana pun. Jelajahi lowongan yang tersedia dan unggah CV Anda untuk mulai melamar."
          actionLabel="Jelajahi Lowongan Pekerjaan"
          onAction={onBrowseJobs}
        />
      ) : (
        <div className="space-y-4">
          {/* Filter & Pencarian */}
          <div className="surface-card p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8 relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari perusahaan atau posisi pekerjaan..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
            <div className="sm:col-span-4">
              <CustomSelect
                id="applications-status-filter"
                ariaLabel="Filter status lamaran"
                value={statusFilter}
                onChange={setStatusFilter}
                options={STATUS_FILTER_OPTIONS}
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="surface-card p-8 text-center text-sm text-[var(--text-secondary)]">
              Tidak ada lamaran yang cocok dengan pencarian atau filter status Anda.
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map((app) => {
                const statusLabel = normalizeStatusGroup(app.status);
                const isRejected = statusLabel === 'Ditolak';
                const isFinal = statusLabel === 'Diterima' || statusLabel === 'Ditolak';
                const currentStep = getStepIndex(statusLabel);
                const isExpanded = Boolean(expandedIds[app.id]);
                const history = app.statusHistory || [];

                return (
                  <article key={app.id} className="surface-card p-5 sm:p-6 space-y-4">
                    {/* Header Kartu Lamaran */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center font-display font-bold text-base shrink-0">
                          {(app.company_name || 'P').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] m-0">
                            {app.job_title}
                          </h2>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)] mt-1">
                            <span className="inline-flex items-center gap-1 font-medium text-[var(--md-primary)]">
                              <Building2 size={13} aria-hidden="true" />
                              {app.company_name}
                            </span>
                            {app.job_location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin size={13} aria-hidden="true" />
                                {app.job_location}
                                {app.employment_type ? ` · ${app.employment_type}` : ''}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Clock size={13} aria-hidden="true" />
                              Dilamar{' '}
                              {new Date(app.created_at).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {app.interview_score !== null && app.interview_score !== undefined && (
                          <span className="font-mono-num px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-surface-container)] text-[var(--text-primary)]">
                            Skor AI: {app.interview_score}/100
                          </span>
                        )}
                        <StatusBadge status={app.status} />
                        {isFinal && (
                          <button
                            type="button"
                            onClick={() => {
                              haptics.warning();
                              setDeleteId(app.id);
                            }}
                            className="min-h-[34px] px-3 rounded-full border border-[var(--md-error)]/40 text-[var(--md-error)] hover:bg-[var(--md-error-container)] inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer bg-transparent"
                            aria-label={`Hapus lamaran ${app.job_title}`}
                            title="Hapus lamaran"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Progress Stepper Status */}
                    <div className="p-3.5 rounded-2xl bg-[var(--md-surface-container)]">
                      {isRejected ? (
                        <div className="flex items-center gap-2 text-xs font-medium text-[var(--md-error)]">
                          <XCircle size={16} aria-hidden="true" />
                          <span>Lamaran ini tidak dilanjutkan ke tahap berikutnya (Ditolak).</span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {PIPELINE_STEPS.map((step, idx) => {
                            const done = idx <= currentStep;
                            const isActive = idx === currentStep;
                            return (
                              <div
                                key={step}
                                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium ${
                                  isActive
                                    ? 'bg-[var(--md-primary)] text-white'
                                    : done
                                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                                      : 'bg-[var(--card-bg)] text-[var(--text-muted)]'
                                }`}
                              >
                                {done ? (
                                  <CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />
                                ) : (
                                  <CircleDot size={14} className="shrink-0 opacity-50" aria-hidden="true" />
                                )}
                                <span className="truncate">{step}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Toggle Riwayat Perubahan Status */}
                    <div className="pt-1 border-t border-[var(--card-border)] flex items-center justify-between gap-2">
                      <span className="text-xs text-[var(--text-muted)]">
                        Pembaruan terakhir:{' '}
                        {new Date(app.updated_at || app.created_at).toLocaleString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleExpand(app.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-primary)] hover:underline bg-transparent border-0 cursor-pointer p-1"
                      >
                        <span>
                          {isExpanded
                            ? 'Sembunyikan Riwayat Status'
                            : `Lihat Riwayat Perubahan Status (${history.length})`}
                        </span>
                        {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                    </div>

                    {/* Timeline Riwayat Perubahan Status */}
                    {isExpanded && (
                      <div className="pl-3 border-l-2 border-[var(--md-primary-container)] space-y-3 pt-1">
                        {history.map((log) => {
                          const fromLbl = log.from_status ? normalizeStatusGroup(log.from_status) : null;
                          const toLbl = normalizeStatusGroup(log.to_status);
                          return (
                            <div
                              key={log.id}
                              className="p-3 rounded-xl bg-[var(--md-surface-container)] text-xs space-y-1"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                                  {fromLbl ? (
                                    <>
                                      <span className="text-[var(--text-secondary)]">{fromLbl}</span>
                                      <ArrowRight size={12} className="text-[var(--md-primary)]" />
                                      <span className="text-[var(--md-primary)]">{toLbl}</span>
                                    </>
                                  ) : (
                                    <span className="text-[var(--md-primary)]">{toLbl}</span>
                                  )}
                                </div>
                                <span className="text-[11px] text-[var(--text-muted)]">
                                  {new Date(log.created_at).toLocaleString('id-ID', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <div className="text-[11px] text-[var(--text-secondary)]">
                                Oleh: <strong className="text-[var(--text-primary)]">{log.actor_name || 'Sistem'}</strong>
                              </div>
                              {log.reason_note && (
                                <p className="text-xs text-[var(--text-secondary)] m-0 pt-0.5 leading-relaxed">
                                  {log.reason_note}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Hapus lamaran ini?"
        description="Data lamaran beserta riwayat perubahan statusnya akan dihapus permanen dari daftar Lamaran Saya."
        confirmLabel="Hapus Lamaran"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
