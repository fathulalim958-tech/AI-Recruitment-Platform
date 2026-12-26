import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  AlertCircle,
  Award,
  AlertTriangle,
  Download,
  Loader2,
  Lock,
  Trophy,
  BarChart3,
  Radar,
  FileText,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, Modal } from '../../components/common/UIPrimitives';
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

const CV_DIMENSIONS = [
  { key: 'cv_skills', label: 'Keahlian (Skills)', shortLabel: 'Keahlian', weight: 50 },
  { key: 'cv_experience', label: 'Pengalaman Kerja', shortLabel: 'Pengalaman', weight: 30 },
  { key: 'cv_education', label: 'Pendidikan & Sertifikasi', shortLabel: 'Pendidikan', weight: 20 },
];

function computeCvScoresForCandidate(c) {
  const targetMatch = Math.max(0, Math.min(100, Math.round(Number(c.cv_match_score || 0))));
  const storedList = c.cv_skills_analysis?.cvCompetencyAnalysis?.competencies;

  const getStored = (name) => {
    if (!Array.isArray(storedList)) return null;
    const found = storedList.find(
      (item) => String(item?.name || '').trim().toLowerCase() === name.toLowerCase()
    );
    if (!found || found.evidenceStatus === 'insufficient' || found.score == null) return null;
    return Math.max(0, Math.min(100, Math.round(Number(found.score))));
  };

  let skills = getStored('Technical Skills');
  let experience = getStored('Work Experience');
  let education = getStored('Education');

  if (skills == null) skills = targetMatch;
  if (experience == null) experience = targetMatch;
  if (education == null) education = targetMatch;

  // Keep the 3 job-match parameters strictly proportional so 50% + 30% + 20% = cv_match_score
  const rawWeighted = skills * 0.5 + experience * 0.3 + education * 0.2;
  if (targetMatch > 0 && rawWeighted > 0) {
    const ratio = targetMatch / rawWeighted;
    skills = Math.max(0, Math.min(100, Math.round(skills * ratio)));
    experience = Math.max(0, Math.min(100, Math.round(experience * ratio)));
    education = Math.max(0, Math.min(100, Math.round((targetMatch - skills * 0.5 - experience * 0.3) / 0.2)));
  }

  return {
    cv_skills: skills,
    cv_experience: experience,
    cv_education: education,
  };
}

function computeConsistentInterviewScore(c, weights = {}) {
  const im = c.integrity_metrics || c.integrityMetrics || {};
  const noFace = Number(im.noFaceCount || 0);
  const multiFace = Number(im.multiFaceCount || 0);
  const tabSwitch = Number(im.tabSwitchCount || 0);
  const penalty =
    im.totalPenalty != null
      ? Number(im.totalPenalty)
      : noFace * 4 + multiFace * 10 + tabSwitch * 8;

  // If the backend already applied the direct penalty deduction, use stored overall_score
  if (im.totalPenalty != null) {
    return {
      score: Math.max(0, Math.min(100, Math.round(Number(c.overall_score || 0)))),
      baseScore: im.rawInterviewScore != null ? Number(im.rawInterviewScore) : Math.round(Number(c.overall_score || 0) + penalty),
      penalty,
    };
  }

  // Otherwise recalculate legacy rows using the same 5-dimension base - direct penalty formula
  const wTech = Number(weights.technical_accuracy ?? 30);
  const wConcept = Number(weights.conceptual_understanding ?? 20);
  const wRel = Number(weights.answer_relevance ?? 15);
  const wProb = Number(weights.problem_solving ?? 15);
  const wComm = Number(weights.communication ?? 10);
  const totalW = wTech + wConcept + wRel + wProb + wComm;

  const rawSum =
    Number(c.technical_score || 0) * wTech +
    Number(c.conceptual_score || 0) * wConcept +
    Number(c.relevance_score || 0) * wRel +
    Number(c.problem_solving_score || 0) * wProb +
    Number(c.communication_score || 0) * wComm;

  const baseScore = totalW > 0 ? Math.round(rawSum / totalW) : Math.round(Number(c.overall_score || 0));
  const finalScore = baseScore > 0 ? Math.max(0, Math.min(100, baseScore - penalty)) : 0;

  return { score: finalScore, baseScore, penalty };
}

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

  // Modal state when HR clicks a matrix score cell
  const [evidenceModal, setEvidenceModal] = useState(null);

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
    setEvidenceMap({});

    api
      .getCompanyComparison(selectedJobId)
      .then((rows) => {
        if (!active) return;
        const getCombined = (r) => {
          const intRes = computeConsistentInterviewScore(r, r.job_rubric_weights || {});
          return Math.round(Number(r.cv_match_score || 0) * 0.4 + intRes.score * 0.6);
        };
        const sortedRows = [...rows].sort((a, b) => {
          const aEl = a.is_interview_complete ? 1 : 0;
          const bEl = b.is_interview_complete ? 1 : 0;
          if (aEl !== bEl) return bEl - aEl;
          return getCombined(b) - getCombined(a);
        });
        setCandidates(sortedRows);
        const eligible = sortedRows.filter((r) => Boolean(r.is_interview_complete));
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

  // Normalized selected candidates sorted by combined score descending
  const comparedCandidates = useMemo(() => {
    const activeWeights =
      selectedJob?.rubric_weights || eligibleCandidates[0]?.job_rubric_weights || {};
    const picked = eligibleCandidates
      .filter((c) => selectedIds.includes(c.application_id))
      .sort((a, b) => {
        const intA = computeConsistentInterviewScore(a, a.job_rubric_weights || activeWeights).score;
        const intB = computeConsistentInterviewScore(b, b.job_rubric_weights || activeWeights).score;
        const combA = Math.round(Number(a.cv_match_score || 0) * 0.4 + intA * 0.6);
        const combB = Math.round(Number(b.cv_match_score || 0) * 0.4 + intB * 0.6);
        if (combB !== combA) return combB - combA;
        return intB - intA;
      });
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

      const cvMatchScore = Number(c.cv_match_score || 0);
      const { score: overallInterview, baseScore, penalty } = computeConsistentInterviewScore(
        c,
        c.job_rubric_weights || activeWeights
      );
      const combinedScore = Math.round(cvMatchScore * 0.4 + overallInterview * 0.6);
      const cvScores = computeCvScoresForCandidate(c);

      return {
        id: c.application_id,
        applicationId: c.application_id,
        name: c.candidate_name,
        email: c.candidate_email,
        status: c.application_status,
        verdict: c.verdict || '',
        overallScore: overallInterview,
        baseInterviewScore: baseScore,
        interviewPenalty: penalty,
        cvMatchScore,
        combinedScore,
        cvStrengths: Array.isArray(c.cv_strengths) ? c.cv_strengths : [],
        cvGaps: Array.isArray(c.cv_gaps) ? c.cv_gaps : [],
        cvScores,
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

  const handleExportPdf = () => {
    if (comparedCandidates.length < 2) return;
    haptics.confirm();
    generateComparisonReportPdf({
      jobTitle: selectedJob?.title || candidates[0]?.job_title || 'Posisi',
      department: selectedJob?.department || '',
      companyName: companyProfile?.company_name || 'Perusahaan',
      dimensions,
      candidates: comparedCandidates,
      insights: null,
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
        subtitle="Bandingkan 2 hingga 5 kandidat secara head-to-head berdasarkan hasil analisis CV dan evaluasi wawancara AI."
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
                const { score: consistentInt } = computeConsistentInterviewScore(
                  c,
                  c.job_rubric_weights || selectedJob?.rubric_weights || {}
                );
                const combinedScore = Math.round(
                  Number(c.cv_match_score || 0) * 0.4 + consistentInt * 0.6
                );

                return (
                  <button
                    key={c.application_id}
                    type="button"
                    disabled={!isEligible}
                    onClick={() => toggleCandidateSelection(c)}
                    aria-pressed={isSelected}
                    className={`text-left px-4 py-3.5 rounded-2xl border transition-all flex items-center gap-3 ${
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
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 border text-[11px] font-bold"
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

                    <span className="text-sm font-semibold text-[var(--text-primary)] truncate flex-1 min-w-0">
                      {c.candidate_name}
                    </span>

                    {isEligible ? (
                      <span
                        className="tabular-nums text-sm font-bold shrink-0"
                        style={isSelected && colorHex ? { color: colorHex } : undefined}
                      >
                        {combinedScore}/100
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                        Tidak Tersedia
                      </span>
                    )}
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
              {/* Data Visualization — Radar Kanan-Kiri & Bar Kanan-Kiri */}
              {(() => {
                const cvCandidates = comparedCandidates.map((c) => ({
                  ...c,
                  scores: c.cvScores,
                }));
                return (
                  <section className="space-y-6">
                    {/* Row 1: Radar Charts Side-by-Side (Interview | CV) */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="surface-card p-5 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2">
                          <Radar size={18} className="text-[var(--md-primary)]" aria-hidden="true" />
                          <div>
                            <h2 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                              Radar Chart — Wawancara AI
                            </h2>
                            <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                              Pola kekuatan dan keseimbangan kompetensi hasil wawancara.
                            </p>
                          </div>
                        </div>
                        <CompetencyRadarChart dimensions={dimensions} candidates={comparedCandidates} />
                      </div>

                      <div className="surface-card p-5 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2">
                          <FileText size={18} className="text-[var(--md-primary)]" aria-hidden="true" />
                          <div>
                            <h2 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                              Radar Chart — Analisis CV
                            </h2>
                            <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                              Bandingkan 3 parameter kecocokan CV terhadap lowongan (Keahlian, Pengalaman, Pendidikan).
                            </p>
                          </div>
                        </div>
                        <CompetencyRadarChart dimensions={CV_DIMENSIONS} candidates={cvCandidates} />
                      </div>
                    </div>

                    {/* Row 2: Grouped Bar Charts Side-by-Side (Interview | CV) */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="surface-card p-5 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2">
                          <BarChart3 size={18} className="text-[var(--md-primary)]" aria-hidden="true" />
                          <div>
                            <h2 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                              Bar Chart — Wawancara AI
                            </h2>
                            <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                              Perbandingan nilai tiap aspek wawancara (skala 0–100).
                            </p>
                          </div>
                        </div>
                        <CompetencyBarChart dimensions={dimensions} candidates={comparedCandidates} />
                      </div>

                      <div className="surface-card p-5 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2">
                          <BarChart3 size={18} className="text-[var(--md-primary)]" aria-hidden="true" />
                          <div>
                            <h2 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                              Bar Chart — Analisis CV
                            </h2>
                            <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                              Perbandingan skor 3 parameter kecocokan CV terhadap lowongan (skala 0–100).
                            </p>
                          </div>
                        </div>
                        <CompetencyBarChart dimensions={CV_DIMENSIONS} candidates={cvCandidates} />
                      </div>
                    </div>
                  </section>
                );
              })()}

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

                      {/* Pengurangan Pelanggaran Row */}
                      <tr className="hover:bg-[var(--state-hover)] transition-colors">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-[var(--text-primary)]">
                            Pengurangan Pelanggaran
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            Wajah hilang -4 · Multi-wajah -10 · Pindah tab -8
                          </div>
                        </td>
                        {comparedCandidates.map((c) => {
                          const im = c.integrityMetrics || {};
                          const noFace = Number(im.noFaceCount || 0);
                          const multiFace = Number(im.multiFaceCount || 0);
                          const tabSwitch = Number(im.tabSwitchCount || 0);
                          const penalty =
                            im.totalPenalty != null
                              ? Number(im.totalPenalty)
                              : noFace * 4 + multiFace * 10 + tabSwitch * 8;
                          return (
                            <td key={`penalty-${c.id}`} className="py-2.5 px-2 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  openEvidenceForCell(c, {
                                    key: 'integrity_score',
                                    answerKey: null,
                                    label: 'Integritas & Pelanggaran',
                                  })
                                }
                                title={
                                  penalty > 0
                                    ? `Wajah hilang ${noFace}×, Multi-wajah ${multiFace}×, Pindah tab ${tabSwitch}×`
                                    : 'Tidak ada pelanggaran terdeteksi'
                                }
                                className={`inline-flex items-center justify-center min-w-[78px] px-3 py-1.5 rounded-xl text-sm tabular-nums font-semibold border cursor-pointer transition-all ${
                                  penalty > 0
                                    ? 'bg-rose-500/12 border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20'
                                    : 'bg-transparent border-transparent text-[var(--text-muted)] hover:bg-[var(--md-surface-container)]'
                                }`}
                              >
                                {penalty > 0 ? `-${penalty}` : '0'}
                              </button>
                            </td>
                          );
                        })}
                      </tr>

                      {/* Weighted Final Interview Score Row */}
                      {(() => {
                        const finals = comparedCandidates.map((c) => c.overallScore);
                        const maxFinal = Math.max(...finals);
                        return (
                          <tr className="bg-[var(--md-surface-container)]/50">
                            <td className="py-3 pr-4 font-semibold text-[var(--text-primary)]">
                              Skor Wawancara AI
                            </td>
                            {comparedCandidates.map((c) => {
                              const isTop = c.overallScore === maxFinal && c.overallScore > 0;
                              return (
                                <td key={`final-${c.id}`} className="py-2.5 px-2 text-center">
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
                                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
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

                      {/* CV Competency Section Header */}
                      <tr className="bg-[var(--md-surface-container)]">
                        <td
                          colSpan={comparedCandidates.length + 1}
                          className="py-2.5 px-2"
                        >
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-primary)]">
                            Analisis CV &amp; Kecocokan Lowongan
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] font-normal mt-0.5">
                            Skor Kesesuaian CV diambil langsung dari kecocokan CV terhadap lowongan target (50% Keahlian, 30% Pengalaman, 20% Pendidikan).
                          </div>
                        </td>
                      </tr>

                      {CV_DIMENSIONS.map((dim) => {
                        const rowScores = comparedCandidates.map((c) => Number(c.cvScores[dim.key] ?? 0));
                        const maxScore = Math.max(...rowScores);
                        return (
                          <tr key={dim.key} className="hover:bg-[var(--state-hover)] transition-colors">
                            <td className="py-3 pr-4">
                              <div className="font-medium text-[var(--text-primary)]">{dim.label}</div>
                              <div className="text-[11px] text-[var(--text-muted)]">Bobot {dim.weight}%</div>
                            </td>
                            {comparedCandidates.map((c) => {
                              const val = Number(c.cvScores[dim.key] ?? 0);
                              const isTop = val === maxScore && val > 0;
                              return (
                                <td key={`${dim.key}-${c.id}`} className="py-2.5 px-2 text-center">
                                  <span
                                    className={`inline-flex items-center justify-center gap-1.5 min-w-[78px] px-3 py-1.5 rounded-xl text-sm tabular-nums border ${
                                      isTop
                                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold'
                                        : 'bg-transparent border-transparent text-[var(--text-primary)] font-medium'
                                    }`}
                                  >
                                    {isTop && <Trophy size={13} aria-hidden="true" />}
                                    <span>{val > 0 ? val : '-'}</span>
                                  </span>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}

                      {/* CV Match Score Row */}
                      {(() => {
                        const cvScoresList = comparedCandidates.map((c) => c.cvMatchScore);
                        const maxCv = Math.max(...cvScoresList);
                        return (
                          <tr className="bg-[var(--md-surface-container)]/50">
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-[var(--text-primary)]">
                                Skor Kesesuaian CV
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]">
                                Kecocokan langsung terhadap lowongan target
                              </div>
                            </td>
                            {comparedCandidates.map((c) => {
                              const isTop = c.cvMatchScore === maxCv && c.cvMatchScore > 0;
                              return (
                                <td key={`cv-match-${c.id}`} className="py-2.5 px-2 text-center">
                                  <span
                                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-sm tabular-nums font-bold border ${
                                      isTop
                                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-[var(--bg-card)] border-[var(--card-border)] text-[var(--text-primary)]'
                                    }`}
                                  >
                                    {isTop && <Trophy size={13} aria-hidden="true" />}
                                    <span>{c.cvMatchScore}/100</span>
                                  </span>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })()}

                      {/* Combined Total Score Row (40% CV + 60% Interview AI) */}
                      {(() => {
                        const combinedList = comparedCandidates.map((c) => c.combinedScore);
                        const maxCombined = Math.max(...combinedList);
                        return (
                          <tr className="bg-[var(--md-primary-container)]/40">
                            <td className="py-3.5 pr-4">
                              <div className="font-bold text-[var(--text-primary)]">
                                Skor Gabungan Total
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]">
                                40% CV + 60% Wawancara AI
                              </div>
                            </td>
                            {comparedCandidates.map((c) => {
                              const isTop = c.combinedScore === maxCombined && c.combinedScore > 0;
                              return (
                                <td key={`combined-${c.id}`} className="py-3 px-2 text-center">
                                  <span
                                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-sm tabular-nums font-bold border ${
                                      isTop
                                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-[var(--bg-card)] border-[var(--card-border)] text-[var(--text-primary)]'
                                    }`}
                                  >
                                    {isTop && <Trophy size={13} aria-hidden="true" />}
                                    <span>{c.combinedScore}/100</span>
                                  </span>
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

              {/* Rekomendasi AI — Kandidat Terbaik untuk Direkrut */}
              {(() => {
                const top = comparedCandidates[0];
                const runnerUp = comparedCandidates[1];
                if (!top || !runnerUp) return null;

                const gap = top.combinedScore - runnerUp.combinedScore;
                const bestInterviewCand = [...comparedCandidates].sort(
                  (a, b) => b.overallScore - a.overallScore
                )[0];
                const bestCvCand = [...comparedCandidates].sort(
                  (a, b) => b.cvMatchScore - a.cvMatchScore
                )[0];

                // Find top CV indicator for recommended candidate
                let topCvDim = CV_DIMENSIONS[0];
                let topCvVal = -1;
                for (const d of CV_DIMENSIONS) {
                  const v = Number(top.cvScores[d.key] ?? 0);
                  if (v > topCvVal) {
                    topCvVal = v;
                    topCvDim = d;
                  }
                }

                const reasons = [
                  `Meraih Skor Gabungan tertinggi (${top.combinedScore}/100)${gap > 0 ? `, unggul ${gap} poin dari ${runnerUp.name} (${runnerUp.combinedScore}/100)` : ` (seri dengan ${runnerUp.name}, unggul pada evaluasi wawancara)`}.`,
                  `Kompetensi wawancara paling menonjol: ${top.strongestLabel} (${top.strongestScore}/100) dengan skor wawancara AI ${top.overallScore}/100.`,
                  `Kesesuaian CV tercatat ${top.cvMatchScore}/100${topCvVal > 0 ? ` dengan kekuatan utama pada ${topCvDim.label} (${topCvVal}/100)` : ''}.`,
                ];

                if (bestInterviewCand.id !== top.id) {
                  reasons.push(
                    `Catatan pertimbangan: ${bestInterviewCand.name} memiliki skor wawancara AI lebih tinggi (${bestInterviewCand.overallScore}/100 dibanding ${top.overallScore}/100), namun tertinggal di kesesuaian CV.`
                  );
                } else if (bestCvCand.id !== top.id) {
                  reasons.push(
                    `Catatan pertimbangan: ${bestCvCand.name} unggul pada skor kesesuaian CV (${bestCvCand.cvMatchScore}/100), sedangkan ${top.name} tampil lebih kuat saat wawancara.`
                  );
                }

                return (
                  <section className="surface-card p-5 sm:p-6 space-y-5 border border-[var(--md-primary)]/30">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className="w-11 h-11 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0"
                          aria-hidden="true"
                        >
                          <Sparkles size={20} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--md-primary)]">
                            Rekomendasi AI Rekrutmen
                          </div>
                          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] m-0 mt-0.5">
                            Kandidat Paling Direkomendasikan: {top.name}
                          </h2>
                          <p className="text-xs text-[var(--text-secondary)] m-0 mt-1">
                            Berdasarkan perhitungan gabungan hasil wawancara AI (60%) dan kesesuaian CV (40%) dari {comparedCandidates.length} kandidat yang dibandingkan.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div className="text-[11px] font-medium text-[var(--text-muted)]">
                            Skor Gabungan
                          </div>
                          <div className="font-mono-num text-2xl font-bold text-[var(--md-primary)]">
                            {top.combinedScore}/100
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            haptics.tap();
                            onOpenApplicant(top.applicationId);
                          }}
                          className="btn-primary text-xs px-4"
                        >
                          <span>Detail Pelamar</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      {/* Reasons */}
                      <div className="lg:col-span-7 p-4 rounded-2xl bg-[var(--md-surface-container)] space-y-2.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                          <Award size={14} className="text-[var(--md-primary)]" aria-hidden="true" />
                          <span>Alasan Rekomendasi</span>
                        </div>
                        <ul className="m-0 p-0 list-none space-y-2">
                          {reasons.map((reason, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed"
                            >
                              <CheckCircle2
                                size={15}
                                className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Ranking */}
                      <div className="lg:col-span-5 p-4 rounded-2xl bg-[var(--md-surface-container)] space-y-2.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                          <Trophy size={14} className="text-amber-500" aria-hidden="true" />
                          <span>Peringkat Kandidat</span>
                        </div>
                        <div className="space-y-2">
                          {comparedCandidates.map((c, idx) => (
                            <div
                              key={c.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--card-border)] text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                                  style={{ backgroundColor: c.color }}
                                >
                                  {idx + 1}
                                </span>
                                <span className="font-semibold text-[var(--text-primary)] truncate">
                                  {c.name}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                                <span className="text-[11px] text-[var(--text-muted)]">
                                  CV {c.cvMatchScore} · W {c.overallScore}
                                </span>
                                <span className="font-bold text-[var(--text-primary)]">
                                  {c.combinedScore}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-[var(--text-muted)] m-0">
                      * Rekomendasi ini dihasilkan secara otomatis sebagai alat bantu keputusan HRD, bukan keputusan rekrutmen final.
                    </p>
                  </section>
                );
              })()}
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
                <span>Multi-Wajah: <strong>{evidenceModal.candidate.integrityMetrics?.multiFaceCount || 0}x</strong></span>
                <span>Pindah Tab: <strong>{evidenceModal.candidate.integrityMetrics?.tabSwitchCount || 0}x</strong></span>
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
