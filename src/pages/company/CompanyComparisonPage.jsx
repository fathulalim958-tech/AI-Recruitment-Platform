import React, { useEffect, useState } from 'react';
import { Info, ArrowRight } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';
import EmptyState from '../../components/common/EmptyState';
import SkeletonCard from '../../components/common/SkeletonCard';

export default function CompanyComparisonPage({ onOpenApplicant }) {
  const { addToast } = useApp();
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listCompanyJobs()
      .then((list) => {
        setJobs(list);
        const firstId = list[0]?.id ? String(list[0].id) : '';
        setSelectedJobId(firstId);
      })
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  useEffect(() => {
    api
      .getCompanyComparison(selectedJobId)
      .then(setCandidates)
      .catch((err) => addToast(err.message, 'error'));
  }, [selectedJobId, addToast]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perbandingan Kandidat"
        subtitle="Bandingkan skor kecocokan CV dan kompetensi wawancara pelamar pada posisi yang sama."
        action={
          jobs.length > 0 && (
            <div className="w-full sm:w-auto">
              <label htmlFor="compare-job-filter" className="sr-only">
                Pilih lowongan untuk dibandingkan
              </label>
              <select
                id="compare-job-filter"
                className="input-field min-w-56"
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
              >
                <option value="">Semua Lowongan</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title}
                  </option>
                ))}
              </select>
            </div>
          )
        }
      />

      <div className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] flex items-start gap-2.5 leading-relaxed">
        <Info size={16} className="text-[var(--color-primary)] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Tabel perbandingan ini menyajikan skor bukti kompetensi untuk membantu pertimbangan tim HR. Keputusan akhir rekrutmen sepenuhnya berada di tangan perusahaan.
        </span>
      </div>

      {loading ? (
        <SkeletonCard lines={5} />
      ) : candidates.length === 0 ? (
        <EmptyState
          title="Belum ada kandidat untuk dibandingkan"
          description="Pilih lowongan yang sudah memiliki pelamar untuk melihat perbandingan skor kompetensi mereka."
        />
      ) : (
        <div className="surface-card p-5 sm:p-6">
          <div className="space-y-3 lg:hidden">
            {candidates.map((c) => (
              <article
                key={c.application_id}
                className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                      {c.candidate_name}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      {c.job_title}
                    </div>
                  </div>
                  <StatusBadge status={c.application_status} />
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                    <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {c.cv_match_score}%
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">CV Match</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                    <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {c.technical_score}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Teknis</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)]">
                    <div className="font-mono-num font-semibold text-[var(--color-primary)]">
                      {c.overall_score}/100
                    </div>
                    <div className="text-[11px] text-[var(--color-primary)]">Total</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenApplicant(c.application_id)}
                  className="btn-secondary w-full text-xs"
                >
                  <span>Buka Detail Kandidat</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>

          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] font-semibold text-[var(--text-muted)]">
                  <th className="py-3 pr-4">Kandidat &amp; Posisi</th>
                  <th className="py-3 px-2">CV Match</th>
                  <th className="py-3 px-2">Teknis</th>
                  <th className="py-3 px-2">Problem Solving</th>
                  <th className="py-3 px-2">Komunikasi</th>
                  <th className="py-3 px-2">Konsep</th>
                  <th className="py-3 px-2">Total Skor</th>
                  <th className="py-3 px-2">Status</th>
                  <th className="py-3 pl-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {candidates.map((c) => (
                  <tr key={c.application_id} className="hover:bg-[var(--bg-page)] transition-colors">
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-sm text-[var(--text-primary)]">
                        {c.candidate_name}
                      </div>
                      <div className="text-[var(--text-secondary)]">{c.job_title}</div>
                    </td>
                    <td className="py-3.5 px-2 font-mono-num font-semibold text-[var(--text-primary)]">
                      {c.cv_match_score}%
                    </td>
                    <td className="py-3.5 px-2 font-mono-num text-[var(--text-secondary)]">
                      {c.technical_score}
                    </td>
                    <td className="py-3.5 px-2 font-mono-num text-[var(--text-secondary)]">
                      {c.problem_solving_score}
                    </td>
                    <td className="py-3.5 px-2 font-mono-num text-[var(--text-secondary)]">
                      {c.communication_score}
                    </td>
                    <td className="py-3.5 px-2 font-mono-num text-[var(--text-secondary)]">
                      {c.conceptual_score}
                    </td>
                    <td className="py-3.5 px-2 font-mono-num font-semibold text-[var(--color-primary)] text-sm">
                      {c.overall_score}/100
                    </td>
                    <td className="py-3.5 px-2">
                      <StatusBadge status={c.application_status} />
                    </td>
                    <td className="py-3.5 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenApplicant(c.application_id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline bg-transparent border-0 min-h-[44px] px-2"
                      >
                        <span>Detail</span>
                        <ArrowRight size={13} aria-hidden="true" />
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
