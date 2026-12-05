import React, { useEffect, useMemo, useState } from 'react';
import { Info, ArrowRight } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';
import CustomSelect from '../../components/common/CustomSelect';
import ScoreGauge from '../../components/common/ScoreGauge';
import EmptyState from '../../components/common/EmptyState';
import SkeletonCard from '../../components/common/SkeletonCard';
import haptics from '../../utils/haptics';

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

  const jobOptions = useMemo(
    () => [
      { value: '', label: 'Semua Lowongan' },
      ...jobs.map((j) => ({ value: String(j.id), label: j.title })),
    ],
    [jobs]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perbandingan Kandidat"
        subtitle="Bandingkan skor kecocokan CV dan kompetensi wawancara pelamar pada posisi yang sama."
        action={
          jobs.length > 0 && (
            <div className="w-full sm:w-64">
              <CustomSelect
                id="compare-job-filter"
                ariaLabel="Pilih lowongan untuk dibandingkan"
                value={selectedJobId}
                onChange={(val) => setSelectedJobId(String(val))}
                options={jobOptions}
              />
            </div>
          )
        }
      />

      <div className="p-4 rounded-2xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] text-xs flex items-start gap-2.5 leading-relaxed">
        <Info size={17} className="shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Tabel dan instrumen perbandingan ini menyajikan skor bukti kompetensi untuk membantu pertimbangan tim HR. Keputusan akhir rekrutmen sepenuhnya berada di tangan perusahaan.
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
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {candidates.map((c) => (
              <article
                key={c.application_id}
                className="surface-card p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-display font-semibold text-base text-[var(--text-primary)] truncate">
                      {c.candidate_name}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      {c.job_title}
                    </div>
                  </div>
                  <StatusBadge status={c.application_status} />
                </div>

                <div className="flex justify-center py-1 rounded-2xl bg-[var(--md-surface-container)]">
                  <ScoreGauge score={c.overall_score || 0} size="sm" caption="Skor total" />
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2.5 rounded-2xl bg-[var(--md-surface-container)]">
                    <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {c.cv_match_score}%
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">CV Match</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-[var(--md-surface-container)]">
                    <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {c.technical_score}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Teknis</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-[var(--md-surface-container)]">
                    <div className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {c.problem_solving_score}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Solusi</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    onOpenApplicant(c.application_id);
                  }}
                  className="btn-tonal w-full text-xs"
                >
                  <span>Buka Detail Kandidat</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>

          <section className="hidden lg:block surface-card p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold mb-4 m-0">Tabel Rincian Kompetensi</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--card-border)] font-semibold text-[var(--text-muted)]">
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
                <tbody className="divide-y divide-[var(--card-border)]">
                  {candidates.map((c) => (
                    <tr key={c.application_id} className="hover:bg-[var(--state-hover)] transition-colors">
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
                      <td className="py-3.5 px-2 font-mono-num font-semibold text-[var(--md-primary)] text-sm">
                        {c.overall_score}/100
                      </td>
                      <td className="py-3.5 px-2">
                        <StatusBadge status={c.application_status} />
                      </td>
                      <td className="py-3.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            haptics.tap();
                            onOpenApplicant(c.application_id);
                          }}
                          className="btn-ghost text-xs px-3"
                        >
                          <span>Detail</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
