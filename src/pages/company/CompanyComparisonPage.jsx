import React, { useEffect, useMemo, useState } from 'react';
import {
  Info,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Award,
  AlertTriangle,
  Download,
  Sparkles,
  RefreshCw,
  Loader2,
  Eye,
  Lock,
  Trophy,
  BarChart3,
  Radar,
} from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge, Modal } from '../../components/common/UIPrimitives';
import CustomSelect from '../../components/common/CustomSelect';
import EmptyState from '../../components/common/EmptyState';
import SkeletonCard from '../../components/common/SkeletonCard';
import CompetencyRadarChart from '../../components/comparison/CompetencyRadarChart';
import CompetencyBarChart from '../../components/comparison/CompetencyBarChart';
import { generateComparisonReportPdf } from '../../utils/comparisonReportPdf';
import haptics from '../../utils/haptics';

const CANDIDATE_PALETTE = [
  { hex: '#2563EB', label: 'Kandidat A' },
  { hex: '#16A34A', label: 'Kandidat B' },
  { hex: '#D97706', label: 'Kandidat C' },
  { hex: '#9333EA', label: 'Kandidat D' },
  { hex: '#E11D48', label: 'Kandidat E' },
];

const BASE_DIMENSIONS = [
  {
    key: 'technical_score',
    answerKey: 'technical_accuracy',
    weightKey: 'technical_accuracy',
    label: 'Keahlian Teknis',
    shortLabel: 'Teknis',
  },
  {
    key: 'conceptual_score',
    answerKey: 'conceptual_understanding',
    weightKey: 'conceptual_understanding',
    label: 'Pemahaman Konsep',
    shortLabel: 'Konsep',
  },
  {
    key: 'relevance_score',
    answerKey: 'answer_relevance',
    weightKey: 'answer_relevance',
    label: 'Relevansi Jawaban',
    shortLabel: 'Relevansi',
  },
  {
    key: 'problem_solving_score',
    answerKey: 'problem_solving',
    weightKey: 'problem_solving',
    label: 'Pemecahan Masalah',
    shortLabel: 'Solusi',
  },
  {
    key: 'communication_score',
    answerKey: 'communication',
    weightKey: 'communication',
    label: 'Komunikasi',
    shortLabel: 'Komunikasi',
  },
];

export default function CompanyComparisonPage({ onOpenApplicant }) {
  const { addToast, companyProfile } = useApp();
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Evidence Q&A map: { [applicationId]: { interview_id, questions_and_answers } }
  const [evidenceMap, setEvidenceMap] = useState({});
  const [loadingEvidence, setLoadingEvidence] = useState(false);

  // Modal state when HR clicks a matrix score cell or AI evidence link
  const [evidenceModal, setEvidenceModal] = useState(null);

  // AI Comparative Insights state
  const [insights, setInsights] = useState(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [insightsError, setInsightsError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .listCompanyJobs()
      .then((list) => {
        if (!active) return;
        setJobs(list);
        if (list[0]?.id) {
          setSelectedJobId(String(list[0].id));
        } else {
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err.message);
          setLoading(false);
        }
        addToast(err.message, 'error');
      });
    return () => {
      active = false;
    };
  }, [addToast]);

  useEffect(() => {
    if (!selectedJobId) return;
    let active = true;
    setLoading(true);
    setErrorMsg('');
    setInsights(null);
    setInsightsError('');
    setEvidenceMap({});

    api
      .getCompanyComparison(selectedJobId)
      .then((rows) => {
        if (!active) return;
        setCandidates(rows);
        const eligible = rows.filter((r) => Boolean(r.is_interview_complete));
        setSelectedIds(eligible.slice(0, Math.min(5, eligible.length)).map((r) => r.application_id));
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

  const selectedIdsKey = selectedIds.join(',');

  // Load Q&A evidence whenever selected 2-5 candidates change
  useEffect(() => {
    if (selectedIds.length < 2) {
      setEvidenceMap({});
      return;
    }
    let active = true;
    setLoadingEvidence(true);
    setInsights(null);
    setInsightsError('');

    api
      .getCompanyComparisonEvidence(selectedIds)
      .then((map) => {
        if (active) setEvidenceMap(map || {});
      })
      .catch(() => {
        if (active) setEvidenceMap({});
      })
      .finally(() => {
        if (active) setLoadingEvidence(false);
      });

    return () => {
      active = false;
    };
  }, [selectedIdsKey]);

  const selectedJob = useMemo(
    () => jobs.find((j) => String(j.id) === String(selectedJobId)) || null,
    [jobs, selectedJobId]
  );

  const jobOptions = useMemo(
    () => jobs.map((j) => ({ value: String(j.id), label: `${j.title}${j.department ? ` — ${j.department}` : ''}` })),
    [jobs]
  );

  const eligibleCandidates = useMemo(
    () => candidates.filter((c) => Boolean(c.is_interview_complete)),
    [candidates]
  );

  const toggleCandidateSelection = (cand) => {
    if (!cand.is_interview_complete) return;
    haptics.tap();
    setSelectedIds((prev) => {
      if (prev.includes(cand.application_id)) {
        if (prev.length <= 2) {
          addToast('Minimal 2 kandidat harus dipilih untuk perbandingan.', 'info');
          return prev;
        }
        return prev.filter((id) => id !== cand.application_id);
      }
      if (prev.length >= 5) {
        addToast('Maksimal 5 kandidat dapat dibandingkan sekaligus.', 'info');
        return prev;
      }
      return [...prev, cand.application_id];
    });
  };

  // Active dimensions based on job rubric weights (5 core dimensions + Integrity if weighted > 0)
  const dimensions = useMemo(() => {
    const weights =
      selectedJob?.rubric_weights ||
      eligibleCandidates[0]?.job_rubric_weights ||
      {};
    const list = BASE_DIMENSIONS.map((d) => ({
      ...d,
      weight: weights[d.weightKey] !== undefined ? Number(weights[d.weightKey]) : undefined,
    }));
    if (Number(weights.integrity) > 0) {
      list.push({
        key: 'integrity_score',
        answerKey: null,
        weightKey: 'integrity',
        label: 'Integritas',
        shortLabel: 'Integritas',
        weight: Number(weights.integrity),
      });
    }
    return list;
  }, [selectedJob, eligibleCandidates]);

  // Normalized selected candidates with consistent unique colors & strongest aspect
  const comparedCandidates = useMemo(() => {
    const picked = eligibleCandidates.filter((c) => selectedIds.includes(c.application_id));
    return picked.map((c, idx) => {
      const palette = CANDIDATE_PALETTE[idx % CANDIDATE_PALETTE.length];
      const scores = {
        technical_score: Number(c.technical_score || 0),
        conceptual_score: Number(c.conceptual_score || 0),
        relevance_score: Number(c.relevance_score || 0),
        problem_solving_score: Number(c.problem_solving_score || 0),
        communication_score: Number(c.communication_score || 0),
        integrity_score: Number(c.integrity_score ?? 100),
      };

      // Strongest aspect from the 5 interview competency dimensions
      let strongest = BASE_DIMENSIONS[0];
      let bestVal = -1;
      for (const dim of BASE_DIMENSIONS) {
        const val = scores[dim.key] ?? 0;
        if (val > bestVal) {
          bestVal = val;
          strongest = dim;
        }
      }

      return {
        id: c.application_id,
        applicationId: c.application_id,
        name: c.candidate_name,
        email: c.candidate_email,
        status: c.application_status,
        verdict: c.verdict || '',
        overallScore: Number(c.overall_score || 0),
        overallSummary: c.overall_summary || '',
        answeredCount: Number(c.answered_count || 0),
        totalQuestions: Number(c.total_questions || 0),
        completedAt: c.interview_completed_at,
        color: palette.hex,
        colorLabel: palette.label,
        scores,
        strongestLabel: strongest.label,
        strongestScore: bestVal,
        integrityMetrics: c.integrity_metrics || {},
      };
    });
  }, [eligibleCandidates, selectedIds]);

  const handleGenerateInsights = async () => {
    if (comparedCandidates.length < 2 || !selectedJobId) return;
    haptics.confirm();
    setLoadingInsights(true);
    setInsightsError('');
    try {
      const data = await api.generateCompanyComparisonInsights({
        jobId: Number(selectedJobId),
        applicationIds: comparedCandidates.map((c) => c.applicationId),
      });
      setInsights(data);
    } catch (err) {
      setInsightsError(
        err.message || 'Gagal memuat analisis AI. Angka dan grafik tetap dapat digunakan.'
      );
    } finally {
      setLoadingInsights(false);
    }
  };

  const handleExportPdf = () => {
    if (comparedCandidates.length < 2) return;
    haptics.confirm();
    generateComparisonReportPdf({
      jobTitle: selectedJob?.title || candidates[0]?.job_title || 'Posisi',
      department: selectedJob?.department || '',
      companyName: companyProfile?.company_name || 'Perusahaan',
      dimensions,
      candidates: comparedCandidates,
      insights,
    });
    addToast('Laporan perbandingan kandidat (PDF) berhasil diunduh.', 'success');
  };

  const openEvidenceForCell = (candidate, dimension, highlightTurn = null) => {
    haptics.tap();
    const qaList = evidenceMap[candidate.applicationId]?.questions_and_answers || [];
    setEvidenceModal({
      candidate,
      dimension,
      highlightTurn,
      qaList,
    });
  };

  const canCompare = comparedCandidates.length >= 2;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perbandingan Kandidat"
        subtitle="Bandingkan 2 hingga 5 kandidat secara head-to-head pada posisi yang sama murni berdasarkan hasil wawancara AI."
        action={
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            {jobs.length > 0 && (
              <div className="w-full sm:w-64">
                <CustomSelect
                  id="compare-job-filter"
                  ariaLabel="Pilih posisi pekerjaan untuk dibandingkan"
                  value={selectedJobId}
                  onChange={(val) => setSelectedJobId(String(val))}
                  options={jobOptions}
                />
              </div>
            )}
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={!canCompare}
              className="btn-primary text-xs px-4 min-h-[42px] shrink-0"
            >
              <Download size={15} aria-hidden="true" />
              <span>Export PDF</span>
            </button>
          </div>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          <SkeletonCard lines={5} />
          <SkeletonCard lines={5} />
          <SkeletonCard lines={5} />
        </div>
      ) : errorMsg ? (
        <div
          role="alert"
          className="p-5 rounded-2xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] flex items-start gap-3 text-sm"
        >
          <AlertTriangle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      ) : jobs.length === 0 ? (
        <EmptyState
          title="Belum ada lowongan pekerjaan"
          description="Buat lowongan terlebih dahulu agar pelamar dapat mengikuti wawancara dan dibandingkan di sini."
        />
      ) : candidates.length === 0 ? (
        <EmptyState
          title="Belum ada pelamar pada posisi ini"
          description="Pilih posisi pekerjaan lain yang sudah memiliki pelamar dengan sesi wawancara selesai."
        />
      ) : (
        <div className="space-y-6">
          {/* 1. Candidate Selection */}
          <section className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                  1. Pilih Kandidat untuk Dibandingkan
                </h2>
                <p className="text-xs text-[var(--text-secondary)] m-0 mt-1">
                  Pilih <strong>minimal 2</strong> dan <strong>maksimal 5</strong> kandidat dengan sesi wawancara lengkap pada posisi{' '}
                  <strong className="text-[var(--text-primary)]">{selectedJob?.title}</strong>.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-surface-container)] text-[var(--text-primary)] border border-[var(--card-border)] tabular-nums">
                {selectedIds.length} / 5 dipilih ({eligibleCandidates.length} memenuhi syarat)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {candidates.map((c) => {
                const isEligible = Boolean(c.is_interview_complete);
                const selectedIdx = selectedIds.indexOf(c.application_id);
                const isSelected = selectedIdx !== -1;
                const colorHex = isSelected
                  ? CANDIDATE_PALETTE[selectedIdx % CANDIDATE_PALETTE.length].hex
                  : null;
                const statusNote = !isEligible
                  ? c.interview_status === 'completed'
                    ? 'Sesi belum lengkap (tidak ada jawaban)'
                    : c.interview_status === 'in_progress'
                      ? 'Wawancara sedang berlangsung'
                      : 'Belum menyelesaikan wawancara'
                  : `${c.answered_count} pertanyaan terjawab · Skor ${c.overall_score}/100`;

                return (
                  <button
                    key={c.application_id}
                    type="button"
                    disabled={!isEligible}
                    onClick={() => toggleCandidateSelection(c)}
                    aria-pressed={isSelected}
                    className={`text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
                      !isEligible
                        ? 'opacity-55 cursor-not-allowed bg-[var(--md-surface-container)] border-[var(--card-border)]'
                        : isSelected
                          ? 'cursor-pointer bg-[var(--bg-card)] shadow-sm'
                          : 'cursor-pointer bg-[var(--bg-card)] border-[var(--card-border)] hover:border-[var(--md-primary)]/50'
                    }`}
                    style={
                      isSelected && colorHex
                        ? { borderColor: colorHex, boxShadow: `0 0 0 1px ${colorHex}` }
                        : undefined
                    }
                  >
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 border text-[11px] font-bold"
                      style={
                        isSelected && colorHex
                          ? { backgroundColor: colorHex, borderColor: colorHex, color: '#fff' }
                          : { borderColor: 'var(--card-border)', color: 'var(--text-muted)' }
                      }
                    >
                      {!isEligible ? (
                        <Lock size={11} aria-hidden="true" />
                      ) : isSelected ? (
                        String.fromCharCode(65 + selectedIdx)
                      ) : (
                        ''
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {c.candidate_name}
                        </span>
                        {!isEligible && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                            Tidak Tersedia
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] mt-0.5 leading-snug">
                        {statusNote}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {!canCompare ? (
            <div className="surface-card p-8 text-center space-y-2">
              <AlertCircle
                size={28}
                className="mx-auto text-[var(--md-warning)]"
                aria-hidden="true"
              />
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                Minimal 2 Kandidat dengan Wawancara Lengkap Diperlukan
              </h3>
              <p className="text-sm text-[var(--text-secondary)] m-0 max-w-lg mx-auto leading-relaxed">
                Saat ini hanya terdapat <strong>{eligibleCandidates.length}</strong> kandidat pada posisi{' '}
                <strong>{selectedJob?.title}</strong> yang telah menyelesaikan sesi wawancara AI secara lengkap.
                Kandidat yang belum menyelesaikan wawancara tidak dapat diikutsertakan dalam perbandingan.
              </p>
            </div>
          ) : (
            <>
              {/* 2. Score Comparison (Score Cards — pure interview scores, NO CV ATS) */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                    2. Ringkasan Skor Wawancara Kandidat
                  </h2>
                  <span className="text-xs text-[var(--text-muted)]">
                    Murni berdasarkan skor evaluasi wawancara AI (tanpa skor CV ATS)
                  </span>
                </div>

                <div
                  className={`grid grid-cols-1 gap-4 ${
                    comparedCandidates.length === 2
                      ? 'md:grid-cols-2'
                      : comparedCandidates.length === 3
                        ? 'md:grid-cols-3'
                        : 'md:grid-cols-2 xl:grid-cols-5'
                  }`}
                >
                  {comparedCandidates.map((c) => (
                    <article
                      key={c.id}
                      className="surface-card p-5 flex flex-col gap-4 relative overflow-hidden"
                    >
                      <div
                        className="absolute top-0 left-0 right-0 h-1.5"
                        style={{ backgroundColor: c.color }}
                      />

                      <div className="flex items-start justify-between gap-2 pt-1">
                        <div className="min-w-0">
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: c.color }}
                            />
                            <span>{c.colorLabel}</span>
                          </div>
                          <h3 className="font-display text-base font-semibold text-[var(--text-primary)] truncate m-0 mt-0.5">
                            {c.name}
                          </h3>
                        </div>
                        <StatusBadge status={c.status} />
                      </div>

                      <div className="p-3.5 rounded-2xl bg-[var(--md-surface-container)] flex items-baseline justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--text-muted)]">
                          Skor Akhir
                        </span>
                        <div className="tabular-nums">
                          <span
                            className="text-2xl font-bold"
                            style={{ color: c.color }}
                          >
                            {c.overallScore}
                          </span>
                          <span className="text-xs font-medium text-[var(--text-muted)]">/100</span>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs">
                        <div className="flex items-center gap-1.5 text-[var(--text-muted)] font-medium">
                          <Award size={14} style={{ color: c.color }} aria-hidden="true" />
                          <span>Kompetensi Terkuat</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--md-surface-container)]">
                          <span className="font-semibold text-[var(--text-primary)] truncate">
                            {c.strongestLabel}
                          </span>
                          <span className="tabular-nums font-bold text-[var(--text-primary)] shrink-0">
                            {c.strongestScore}/100
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          haptics.tap();
                          onOpenApplicant(c.applicationId);
                        }}
                        className="btn-ghost w-full text-xs mt-auto border border-[var(--card-border)]"
                      >
                        <span>Detail Pelamar</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    </article>
                  ))}
                </div>
              </section>

              {/* 3. Data Visualization (Radar Chart + Grouped Bar Chart) */}
              <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="surface-card p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <Radar size={18} className="text-[var(--md-primary)]" aria-hidden="true" />
                    <div>
                      <h2 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                        Profil Kompetensi (Radar Chart)
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                        Bandingkan pola kekuatan dan keseimbangan kompetensi antar kandidat.
                      </p>
                    </div>
                  </div>
                  <CompetencyRadarChart dimensions={dimensions} candidates={comparedCandidates} />
                </div>

                <div className="surface-card p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <BarChart3 size={18} className="text-[var(--md-primary)]" aria-hidden="true" />
                    <div>
                      <h2 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                        Perbandingan Per Aspek (Grouped Bar Chart)
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                        Sandingkan nilai setiap aspek wawancara secara berdampingan (skala 0–100).
                      </p>
                    </div>
                  </div>
                  <CompetencyBarChart dimensions={dimensions} candidates={comparedCandidates} />
                </div>
              </section>

              {/* 4. Matriks Perbandingan Skor */}
              <section className="surface-card p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                      4. Matriks Perbandingan Skor
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                      Nilai tertinggi di tiap baris disorot hijau. <strong>Klik pada sel skor</strong> untuk melihat bukti jawaban wawancara (Q&amp;A) yang mendasari nilai tersebut.
                    </p>
                  </div>
                  {loadingEvidence && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                      <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                      <span>Memuat bukti Q&amp;A...</span>
                    </span>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[var(--card-border)] text-xs font-semibold text-[var(--text-muted)]">
                        <th className="py-3 pr-4 text-left">Aspek Penilaian</th>
                        {comparedCandidates.map((c) => (
                          <th key={c.id} className="py-3 px-3 text-center">
                            <div className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: c.color }}
                              />
                              <span className="max-w-[130px] truncate">{c.name}</span>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--card-border)]">
                      {dimensions.map((dim) => {
                        const rowScores = comparedCandidates.map((c) => Number(c.scores[dim.key] ?? 0));
                        const maxScore = Math.max(...rowScores);
                        return (
                          <tr key={dim.key} className="hover:bg-[var(--state-hover)] transition-colors">
                            <td className="py-3 pr-4">
                              <div className="font-medium text-[var(--text-primary)]">{dim.label}</div>
                              {dim.weight !== undefined && dim.weight > 0 && (
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  Bobot {dim.weight}%
                                </div>
                              )}
                            </td>
                            {comparedCandidates.map((c) => {
                              const val = Number(c.scores[dim.key] ?? 0);
                              const isTop = val === maxScore && val > 0;
                              return (
                                <td key={`${dim.key}-${c.id}`} className="py-2.5 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => openEvidenceForCell(c, dim)}
                                    title={`Lihat bukti jawaban ${c.name} untuk aspek ${dim.label}`}
                                    className={`inline-flex items-center justify-center gap-1.5 min-w-[78px] px-3 py-1.5 rounded-xl text-sm tabular-nums transition-all cursor-pointer border ${
                                      isTop
                                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold hover:bg-emerald-500/25'
                                        : 'bg-transparent border-transparent text-[var(--text-primary)] font-medium hover:bg-[var(--md-surface-container)] hover:border-[var(--card-border)]'
                                    }`}
                                  >
                                    {isTop && <Trophy size={13} aria-hidden="true" />}
                                    <span>{val}</span>
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}

                      {/* Weighted Final Score Row */}
                      {(() => {
                        const finals = comparedCandidates.map((c) => c.overallScore);
                        const maxFinal = Math.max(...finals);
                        return (
                          <tr className="bg-[var(--md-surface-container)]/70">
                            <td className="py-3.5 pr-4 font-semibold text-[var(--text-primary)]">
                              Skor Akhir Berbobot
                            </td>
                            {comparedCandidates.map((c) => {
                              const isTop = c.overallScore === maxFinal && c.overallScore > 0;
                              return (
                                <td key={`final-${c.id}`} className="py-3 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openEvidenceForCell(c, {
                                        key: 'overall_score',
                                        answerKey: null,
                                        label: 'Keseluruhan Wawancara',
                                      })
                                    }
                                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-sm tabular-nums font-bold cursor-pointer border transition-all ${
                                      isTop
                                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-[var(--bg-card)] border-[var(--card-border)] text-[var(--text-primary)]'
                                    }`}
                                  >
                                    {isTop && <Trophy size={13} aria-hidden="true" />}
                                    <span>{c.overallScore}/100</span>
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })()}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* 5. AI Comparative Insights */}
              <section className="surface-card p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Sparkles size={18} className="text-[var(--md-primary)]" aria-hidden="true" />
                    <div>
                      <h2 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                        5. AI Comparative Insights
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                        Ringkasan komparatif berbasis bukti jawaban wawancara aktual antar kandidat terpilih.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateInsights}
                    disabled={loadingInsights}
                    className="btn-primary text-xs px-4 min-h-[38px]"
                  >
                    {loadingInsights ? (
                      <>
                        <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                        <span>Menganalisis...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw size={14} aria-hidden="true" />
                        <span>{insights ? 'Generate Ulang' : 'Generate AI Insights'}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Decision Support Disclaimer */}
                <div className="p-3.5 rounded-xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] text-xs flex items-start gap-2.5 leading-relaxed">
                  <Info size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong>Alat Bantu Keputusan HRD:</strong> Analisis AI ini disusun dari data wawancara aktual dan hanya berfungsi sebagai bahan pertimbangan, bukan pengambil keputusan penerimaan otomatis.
                  </span>
                </div>

                {insightsError ? (
                  <div className="p-4 rounded-2xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle size={17} className="shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{insightsError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleGenerateInsights}
                      className="btn-secondary text-xs px-3.5"
                    >
                      Coba Lagi
                    </button>
                  </div>
                ) : !insights ? (
                  <div className="p-6 rounded-2xl bg-[var(--md-surface-container)] border border-dashed border-[var(--card-border)] text-center space-y-2">
                    <p className="text-sm text-[var(--text-secondary)] m-0">
                      Klik tombol <strong>Generate AI Insights</strong> untuk menyusun analisis komparatif kelebihan, perbedaan kompetensi utama, dan referensi bukti Q&amp;A dari {comparedCandidates.length} kandidat terpilih.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Executive Summary */}
                    <div className="p-4 rounded-2xl bg-[var(--md-primary-container)]/40 border border-[var(--md-primary)]/20">
                      <div className="text-xs font-semibold uppercase tracking-wide text-[var(--md-primary)] mb-1">
                        Ringkasan Komparatif
                      </div>
                      <p className="text-sm text-[var(--text-primary)] leading-relaxed m-0">
                        {insights.executive_summary}
                      </p>
                    </div>

                    {/* Key Differences */}
                    {Array.isArray(insights.key_differences) && insights.key_differences.length > 0 && (
                      <div className="space-y-2.5">
                        <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
                          Perbedaan Kompetensi Utama
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {insights.key_differences.map((diff, idx) => (
                            <div
                              key={idx}
                              className="p-3.5 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-1"
                            >
                              <div className="text-xs font-semibold text-[var(--md-primary)]">
                                {diff.aspect}
                              </div>
                              <p className="text-sm text-[var(--text-secondary)] leading-relaxed m-0">
                                {diff.summary}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Per-Candidate Strengths & Improvements */}
                    {Array.isArray(insights.candidate_highlights) &&
                      insights.candidate_highlights.length > 0 && (
                        <div className="space-y-2.5">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
                            Kelebihan &amp; Area Peningkatan Tiap Kandidat
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {insights.candidate_highlights.map((hl) => {
                              const matchedCand = comparedCandidates.find(
                                (c) => c.applicationId === Number(hl.application_id)
                              );
                              const color = matchedCand?.color || '#2563EB';
                              return (
                                <div
                                  key={hl.application_id}
                                  className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--card-border)] space-y-3"
                                >
                                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--card-border)]">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: color }}
                                      />
                                      <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                                        {hl.candidate_name}
                                      </span>
                                    </div>
                                    <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--md-surface-container)] text-[var(--text-secondary)] shrink-0">
                                      Unggul: {hl.standout_aspect}
                                    </span>
                                  </div>

                                  <div className="space-y-1">
                                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                                      <CheckCircle2 size={13} aria-hidden="true" />
                                      <span>Kelebihan</span>
                                    </div>
                                    <ul className="list-disc pl-5 m-0 space-y-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                                      {(hl.strengths || []).map((s, i) => (
                                        <li key={i}>{s}</li>
                                      ))}
                                    </ul>
                                  </div>

                                  <div className="space-y-1">
                                    <div className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                                      <AlertCircle size={13} aria-hidden="true" />
                                      <span>Area Peningkatan</span>
                                    </div>
                                    <ul className="list-disc pl-5 m-0 space-y-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                                      {(hl.improvements || []).map((imp, i) => (
                                        <li key={i}>{imp}</li>
                                      ))}
                                    </ul>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                    {/* Verifiable Evidence References */}
                    {Array.isArray(insights.evidence_references) &&
                      insights.evidence_references.length > 0 && (
                        <div className="space-y-2.5">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
                            Referensi Bukti Jawaban Wawancara (Dapat Diverifikasi)
                          </h3>
                          <div className="space-y-2.5">
                            {insights.evidence_references.map((ev, idx) => {
                              const matchedCand = comparedCandidates.find(
                                (c) => c.applicationId === Number(ev.application_id)
                              );
                              return (
                                <div
                                  key={idx}
                                  className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-2"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-xs">
                                      <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: matchedCand?.color || '#2563EB' }}
                                      />
                                      <span className="font-semibold text-[var(--text-primary)]">
                                        {ev.candidate_name}
                                      </span>
                                      <span className="px-2 py-0.5 rounded-full bg-[var(--bg-card)] border border-[var(--card-border)] text-[var(--text-secondary)]">
                                        {ev.aspect} · P{ev.turn_number}
                                      </span>
                                    </div>
                                    {matchedCand && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openEvidenceForCell(
                                            matchedCand,
                                            { key: 'overall_score', answerKey: null, label: ev.aspect },
                                            Number(ev.turn_number)
                                          )
                                        }
                                        className="btn-ghost text-xs px-2.5 py-1"
                                      >
                                        <Eye size={13} aria-hidden="true" />
                                        <span>Verifikasi Transkrip</span>
                                      </button>
                                    )}
                                  </div>
                                  <blockquote className="m-0 pl-3 border-l-2 border-[var(--md-primary)] text-xs sm:text-sm italic text-[var(--text-primary)] leading-relaxed">
                                    &ldquo;{ev.quote}&rdquo;
                                  </blockquote>
                                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] m-0 leading-relaxed">
                                    {ev.analysis}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* Evidence Q&A Modal (opened when clicking any Matrix cell or AI evidence link) */}
      <Modal
        open={Boolean(evidenceModal)}
        onClose={() => setEvidenceModal(null)}
        title={
          evidenceModal
            ? `Bukti Jawaban — ${evidenceModal.candidate.name} (${evidenceModal.dimension.label})`
            : 'Bukti Jawaban Wawancara'
        }
        maxWidth="max-w-3xl"
      >
        {evidenceModal && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-[var(--md-surface-container)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: evidenceModal.candidate.color }}
                />
                <span className="font-semibold text-[var(--text-primary)]">
                  {evidenceModal.candidate.name}
                </span>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="text-[var(--text-secondary)]">
                  Aspek: <strong>{evidenceModal.dimension.label}</strong>
                </span>
              </div>
              <span className="tabular-nums font-bold text-sm text-[var(--md-primary)]">
                Skor:{' '}
                {evidenceModal.dimension.key === 'overall_score'
                  ? `${evidenceModal.candidate.overallScore}/100`
                  : `${evidenceModal.candidate.scores[evidenceModal.dimension.key] ?? 0}/100`}
              </span>
            </div>

            {evidenceModal.dimension.key === 'integrity_score' && (
              <div className="p-3.5 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] text-xs text-[var(--text-secondary)] flex flex-wrap gap-x-4 gap-y-1.5">
                <span className="font-semibold text-[var(--text-primary)]">Metrik Integritas:</span>
                <span>Wajah Hilang: <strong>{evidenceModal.candidate.integrityMetrics?.noFaceCount || 0}x</strong></span>
                <span>Kurang Fokus: <strong>{evidenceModal.candidate.integrityMetrics?.lookAwayCount || 0}x</strong></span>
                <span>Multi-Wajah: <strong>{evidenceModal.candidate.integrityMetrics?.multiFaceCount || 0}x</strong></span>
                <span>Pindah Tab: <strong>{evidenceModal.candidate.integrityMetrics?.tabSwitchCount || 0}x</strong></span>
                <span>Suara Latar: <strong>{evidenceModal.candidate.integrityMetrics?.noiseSpikeCount || 0}x</strong></span>
              </div>
            )}

            <div className="max-h-[55vh] overflow-y-auto space-y-3 pr-1">
              {evidenceModal.qaList.length === 0 ? (
                <div className="p-5 rounded-2xl bg-[var(--md-surface-container)] text-center text-sm text-[var(--text-secondary)]">
                  Transkrip Q&amp;A tidak tersedia untuk kandidat ini.
                </div>
              ) : (
                evidenceModal.qaList.map((qa) => {
                  const isHighlighted =
                    evidenceModal.highlightTurn && Number(qa.turn_number) === evidenceModal.highlightTurn;
                  const aspectTurnScore = evidenceModal.dimension.answerKey
                    ? qa[evidenceModal.dimension.answerKey]
                    : null;
                  const rawAns = (qa.answer_text || '').trim();
                  const isSkipped = !rawAns || rawAns.toLowerCase() === '[dilewati]';

                  return (
                    <div
                      key={qa.id || qa.turn_number}
                      className={`p-4 rounded-2xl border space-y-2 ${
                        isHighlighted
                          ? 'bg-[var(--md-primary-container)]/35 border-[var(--md-primary)]'
                          : 'bg-[var(--bg-card)] border-[var(--card-border)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="px-2.5 py-0.5 rounded-full font-semibold bg-[var(--md-surface-container)] text-[var(--text-secondary)]">
                          PERTANYAAN {qa.turn_number} (P{qa.turn_number})
                        </span>
                        {aspectTurnScore !== null && aspectTurnScore !== undefined && (
                          <span className="tabular-nums px-2.5 py-0.5 rounded-full font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]">
                            {evidenceModal.dimension.label}: {aspectTurnScore}/100
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-[var(--text-primary)] leading-relaxed">
                        {qa.question_text}
                      </div>
                      <div className="p-3 rounded-xl bg-[var(--md-surface-container)] border-l-4 border-[var(--md-primary)] text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                        {isSkipped ? 'Jawaban: [Dilewati]' : rawAns}
                      </div>
                      {qa.answer_summary && (
                        <div className="text-xs text-[var(--text-muted)] leading-relaxed">
                          <strong className="text-[var(--text-primary)]">Catatan Evaluasi AI:</strong>{' '}
                          {qa.answer_summary}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setEvidenceModal(null)}
                className="btn-secondary text-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
