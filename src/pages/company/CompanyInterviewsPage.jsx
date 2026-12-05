import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';
import EmptyState from '../../components/common/EmptyState';
import SkeletonCard from '../../components/common/SkeletonCard';
import haptics from '../../utils/haptics';

export default function CompanyInterviewsPage({ onOpenApplicant }) {
  const { addToast } = useApp();
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listCompanyApplicants()
      .then((rows) => setApplicants(rows.filter((r) => r.interview_id)))
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hasil Wawancara Kandidat"
        subtitle="Tinjau skor evaluasi kompetensi dan transkrip lengkap wawancara para pelamar."
      />

      {loading ? (
        <SkeletonCard lines={5} />
      ) : applicants.length === 0 ? (
        <EmptyState
          title="Belum ada wawancara selesai"
          description="Kandidat yang telah menyelesaikan sesi wawancara pada lowongan perusahaan Anda akan tampil di daftar ini."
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
      )}
    </div>
  );
}
