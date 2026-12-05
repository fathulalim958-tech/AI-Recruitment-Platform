import React, { useEffect, useMemo, useState } from 'react';
import {
  Info,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Award,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';
import CustomSelect from '../../components/common/CustomSelect';
import ScoreGauge, { InterviewScoreGuide, getScoreBand } from '../../components/common/ScoreGauge';
import EmptyState from '../../components/common/EmptyState';
import SkeletonCard from '../../components/common/SkeletonCard';
import haptics from '../../utils/haptics';

function MetricBar({ label, value }) {
  const safeVal = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--text-secondary)] font-medium">{label}</span>
        <span className="font-mono-num font-semibold text-[var(--text-primary)]">{safeVal}</span>
      </div>
      <div className="h-1.5 rounded-full bg-[var(--md-surface-container-highest)] overflow-hidden">
        <div
          className="h-full rounded-full bg-[var(--md-primary)] transition-all duration-300"
          style={{ width: `${safeVal}%` }}
        />
      </div>
    </div>
  );
}

export default function CompanyComparisonPage({ onOpenApplicant }) {
  const { addToast } = useApp();
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    api
      .listCompanyJobs()
      .then((list) => {
        if (!active) return;
        setJobs(list);
        const firstId = list[0]?.id ? String(list[0].id) : '';
        setSelectedJobId(firstId);
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message);
        addToast(err.message, 'error');
      });
    return () => {
      active = false;
    };
  }, [addToast]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg('');
    api
      .getCompanyComparison(selectedJobId)
      .then((rows) => {
        if (!active) return;
        setCandidates(rows);
        setSelectedIds(rows.slice(0, 3).map((r) => r.application_id));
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
  }, [selectedJobId, addToast]);

  const jobOptions = useMemo(
    () => [
      { value: '', label: 'Semua Lowongan' },
      ...jobs.map((j) => ({ value: String(j.id), label: j.title })),
    ],
    [jobs]
  );

  const toggleCandidateSelection = (appId) => {
    haptics.tap();
    setSelectedIds((prev) => {
      if (prev.includes(appId)) {
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== appId);
      }
      if (prev.length >= 3) {
        addToast('Maksimal 3 kandidat dipilih sekaligus agar perbandingan berdampingan tetap rapi.', 'info');
        return prev;
      }
      return [...prev, appId];
    });
  };

  const comparedCandidates = useMemo(() => {
    if (candidates.length <= 3) return candidates;
    const picked = candidates.filter((c) => selectedIds.includes(c.application_id));
    return picked.length > 0 ? picked : candidates.slice(0, 3);
  }, [candidates, selectedIds]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perbandingan Kandidat"
        subtitle="Sandingkan skor keseluruhan, kecocokan CV, lima dimensi wawancara, serta kelebihan dan kekurangan pelamar secara sejajar."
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
          Ringkasan perbandingan ini menyusun bukti kompetensi dari dokumen CV dan jawaban wawancara kandidat. Keputusan akhir penerimaan sepenuhnya berada pada pertimbangan tim HR perusahaan.
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          <SkeletonCard lines={6} />
          <SkeletonCard lines={6} />
          <SkeletonCard lines={6} />
        </div>
      ) : errorMsg ? (
        <div
          role="alert"
          className="p-5 rounded-2xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] flex items-start gap-3 text-sm"
        >
          <AlertTriangle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      ) : candidates.length === 0 ? (
        <EmptyState
          title="Belum ada kandidat untuk dibandingkan"
          description="Pilih lowongan yang sudah memiliki pelamar untuk menyandingkan skor CV dan hasil wawancara mereka."
        />
      ) : (
        <div className="space-y-6">
          {candidates.length > 3 && (
            <section className="surface-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Pilih hingga 3 kandidat untuk disandingkan berdampingan ({comparedCandidates.length}/3 dipilih)
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  Seluruh {candidates.length} pelamar tetap tercantum pada tabel ringkasan di bawah
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {candidates.map((c) => {
                  const active = selectedIds.includes(c.application_id);
                  return (
                    <button
                      key={c.application_id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleCandidateSelection(c.application_id)}
                      className="chip"
                    >
                      <span>{c.candidate_name}</span>
                      <span className="font-mono-num opacity-80">({c.overall_score}/100)</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <div
            className={`grid grid-cols-1 gap-5 items-stretch ${
              comparedCandidates.length === 1
                ? 'max-w-xl'
                : comparedCandidates.length === 2
                  ? 'md:grid-cols-2'
                  : 'md:grid-cols-2 xl:grid-cols-3'
            }`}
          >
            {comparedCandidates.map((c, idx) => {
              const hasInterview = c.interview_status === 'completed' || Number(c.overall_score) > 0;
              const band = getScoreBand(c.overall_score || 0);
              const recommendationText = hasInterview
                ? c.verdict || band.label
                : 'Menunggu Sesi Wawancara';
              const strengthsList =
                Array.isArray(c.strengths) && c.strengths.length > 0
                  ? c.strengths.slice(0, 3)
                  : Array.isArray(c.cv_strengths) && c.cv_strengths.length > 0
                    ? c.cv_strengths.slice(0, 2)
                    : [];
              const gapsList =
                Array.isArray(c.improvement_areas) && c.improvement_areas.length > 0
                  ? c.improvement_areas.slice(0, 3)
                  : Array.isArray(c.cv_gaps) && c.cv_gaps.length > 0
                    ? c.cv_gaps.slice(0, 2)
                    : [];

              return (
                <article
                  key={c.application_id}
                  className="surface-card p-5 sm:p-6 flex flex-col gap-5"
                >
                  {/* 1. Header Kandidat & Rekomendasi */}
                  <div className="space-y-3 pb-4 border-b border-[var(--card-border)]">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className="w-10 h-10 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-display font-bold text-sm flex items-center justify-center shrink-0"
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <h2 className="font-display font-semibold text-base sm:text-lg text-[var(--text-primary)] truncate m-0">
                            {c.candidate_name}
                          </h2>
                          <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                            {c.job_title}
                          </div>
                        </div>
                      </div>
                      <StatusBadge status={c.application_status} />
                    </div>

                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--md-surface-container)] text-xs">
                      <span className="text-[var(--text-muted)] font-medium inline-flex items-center gap-1.5">
                        <Award size={14} className="text-[var(--md-primary)]" aria-hidden="true" />
                        <span>Rekomendasi</span>
                      </span>
                      <span className="font-semibold text-[var(--text-primary)] text-right">
                        {recommendationText}
                      </span>
                    </div>
                  </div>

                  {/* 2. Gauge Skor Keseluruhan */}
                  <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-[var(--md-surface-container)] min-h-[196px]">
                    <ScoreGauge
                      score={c.overall_score || 0}
                      size="sm"
                      caption={hasInterview ? 'Skor wawancara' : 'Belum wawancara'}
                      perspective="hr"
                      showDescription
                      emptyText="Pelamar belum menyelesaikan sesi wawancara untuk posisi ini."
                    />
                  </div>

                  {/* 3. Perbandingan Skor CV vs Skor Wawancara */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-2xl bg-[var(--md-surface-container)] space-y-1.5">
                      <div className="text-[11px] font-medium text-[var(--text-muted)]">
                        Kecocokan CV
                      </div>
                      <div className="font-display tabular-nums text-xl font-semibold text-[var(--text-primary)]">
                        {c.cv_match_score || 0}%
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--md-surface-container-highest)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--md-secondary)]"
                          style={{ width: `${Math.min(100, c.cv_match_score || 0)}%` }}
                        />
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-[var(--md-surface-container)] space-y-1.5">
                      <div className="text-[11px] font-medium text-[var(--text-muted)]">
                        Skor Wawancara
                      </div>
                      <div className="font-display tabular-nums text-xl font-semibold text-[var(--md-primary)]">
                        {hasInterview ? `${c.overall_score}/100` : '-'}
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--md-surface-container-highest)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--md-primary)]"
                          style={{ width: `${hasInterview ? Math.min(100, c.overall_score || 0) : 0}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 4. Lima Dimensi Kompetensi Sejajar */}
                  <div className="p-4 rounded-2xl bg-[var(--md-surface-container)] space-y-2.5">
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      Rincian Kompetensi Wawancara
                    </div>
                    <MetricBar label="Akurasi Teknis" value={c.technical_score} />
                    <MetricBar label="Pemahaman Konsep" value={c.conceptual_score} />
                    <MetricBar label="Relevansi Jawaban" value={c.relevance_score} />
                    <MetricBar label="Pemecahan Masalah" value={c.problem_solving_score} />
                    <MetricBar label="Komunikasi" value={c.communication_score} />
                  </div>

                  {/* 5. Kelebihan & Kekurangan Sejajar */}
                  <div className="grid grid-cols-1 gap-3 flex-1">
                    <div className="p-3.5 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] space-y-1.5">
                      <div className="text-xs font-semibold flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />
                        <span>Kelebihan Utama</span>
                      </div>
                      {strengthsList.length > 0 ? (
                        <ul className="pl-4 m-0 space-y-1 text-xs leading-relaxed">
                          {strengthsList.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs opacity-85 m-0 leading-relaxed">
                          Belum ada poin kekuatan terekam karena evaluasi wawancara belum selesai.
                        </p>
                      )}
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] space-y-1.5">
                      <div className="text-xs font-semibold flex items-center gap-1.5">
                        <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
                        <span>Kekurangan &amp; Area Peningkatan</span>
                      </div>
                      {gapsList.length > 0 ? (
                        <ul className="pl-4 m-0 space-y-1 text-xs leading-relaxed">
                          {gapsList.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs opacity-85 m-0 leading-relaxed">
                          Belum ada catatan celah kompetensi yang tercatat pada kandidat ini.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 6. Tombol Aksi */}
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      onOpenApplicant(c.application_id);
                    }}
                    className="btn-primary w-full text-xs mt-auto"
                  >
                    <span>Buka Detail &amp; Tinjau Kandidat</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>

          <InterviewScoreGuide perspective="hr" />

          <section className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold m-0">
                Tabel Matriks Seluruh Kandidat ({candidates.length})
              </h2>
              <span className="text-xs text-[var(--text-muted)]">
                Diurutkan dari skor wawancara dan kecocokan CV tertinggi
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--card-border)] font-semibold text-[var(--text-muted)]">
                    <th className="py-3 pr-4">Kandidat &amp; Posisi</th>
                    <th className="py-3 px-2">Kecocokan CV</th>
                    <th className="py-3 px-2">Teknis</th>
                    <th className="py-3 px-2">Konsep</th>
                    <th className="py-3 px-2">Relevansi</th>
                    <th className="py-3 px-2">Solusi</th>
                    <th className="py-3 px-2">Komunikasi</th>
                    <th className="py-3 px-2">Skor Wawancara</th>
                    <th className="py-3 px-2">Status &amp; Rekomendasi</th>
                    <th className="py-3 pl-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--card-border)]">
                  {candidates.map((c) => (
                    <tr
                      key={c.application_id}
                      className="hover:bg-[var(--state-hover)] transition-colors"
                    >
                      <td className="py-3.5 pr-4">
                        <div className="font-semibold text-sm text-[var(--text-primary)]">
                          {c.candidate_name}
                        </div>
                        <div className="text-[var(--text-secondary)]">{c.job_title}</div>
                      </td>
                      <td className="py-3.5 px-2 font-mono-num font-semibold text-[var(--text-primary)]">
                        {c.cv_match_score || 0}%
                      </td>
                      <td className="py-3.5 px-2 font-mono-num text-[var(--text-secondary)]">
                        {c.technical_score}
                      </td>
                      <td className="py-3.5 px-2 font-mono-num text-[var(--text-secondary)]">
                        {c.conceptual_score}
                      </td>
                      <td className="py-3.5 px-2 font-mono-num text-[var(--text-secondary)]">
                        {c.relevance_score || 0}
                      </td>
                      <td className="py-3.5 px-2 font-mono-num text-[var(--text-secondary)]">
                        {c.problem_solving_score}
                      </td>
                      <td className="py-3.5 px-2 font-mono-num text-[var(--text-secondary)]">
                        {c.communication_score}
                      </td>
                      <td className="py-3.5 px-2 font-mono-num font-semibold text-[var(--md-primary)] text-sm">
                        {c.overall_score}/100
                      </td>
                      <td className="py-3.5 px-2">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={c.application_status} />
                          {c.verdict && (
                            <span className="text-[11px] text-[var(--text-secondary)] font-medium">
                              {c.verdict}
                            </span>
                          )}
                        </div>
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
