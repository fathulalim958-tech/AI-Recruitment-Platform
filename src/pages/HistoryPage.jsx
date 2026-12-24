import React, { useEffect, useState, useMemo } from 'react';
import {
  Search,
  ArrowRight,
  ArrowLeft,
  Download,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Trash2,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { useBreadcrumbTitle } from '../contexts/BreadcrumbContext';
import { PageHeader, StatusBadge } from '../components/common/UIPrimitives';
import CustomSelect from '../components/common/CustomSelect';
import ScoreGauge from '../components/common/ScoreGauge';
import EmptyState from '../components/common/EmptyState';
import SkeletonCard from '../components/common/SkeletonCard';
import ConfirmDialog from '../components/common/ConfirmDialog';
import haptics from '../utils/haptics';

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua Status' },
  { value: 'completed', label: 'Selesai' },
  { value: 'in_progress', label: 'Berlangsung' },
];

export default function HistoryPage({ selectedDetailId = null, onSelectDetail }) {
  const { addToast } = useApp();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [companyFilter, setCompanyFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  useBreadcrumbTitle(
    selectedDetailId && detail?.interview?.target_position
      ? detail.interview.target_position
      : ''
  );

  useEffect(() => {
    api
      .getInterviewHistory()
      .then(setItems)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  useEffect(() => {
    if (!selectedDetailId) {
      setDetail(null);
      return;
    }
    setLoadingDetail(true);
    api
      .getInterviewDetail(selectedDetailId)
      .then(setDetail)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoadingDetail(false));
  }, [selectedDetailId, addToast]);

  const companyFilterOptions = useMemo(() => {
    const names = [...new Set(items.map((i) => i.company_name).filter(Boolean))];
    return [
      { value: 'ALL', label: 'Semua Perusahaan' },
      ...names.map((c) => ({ value: c, label: c })),
    ];
  }, [items]);

  const handleDelete = async () => {
    if (!deleteId) return;
    const targetId = deleteId;
    setDeleteId(null);
    try {
      await api.deleteInterview(targetId);
      setItems((prev) => prev.filter((item) => item.id !== targetId));
      if (selectedDetailId === targetId) {
        onSelectDetail(null);
        setDetail(null);
      }
      addToast('Sesi wawancara berhasil dihapus.', 'success');
    } catch (err) {
      addToast(err.message || 'Gagal menghapus sesi wawancara.', 'error');
    }
  };

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (companyFilter !== 'ALL' && item.company_name !== companyFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (
        search &&
        !`${item.target_position} ${item.company_name}`.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [items, companyFilter, statusFilter, search]);

  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const exportPdf = () => {
    if (!detail?.interview || !detail?.assessment) return;
    haptics.confirm();
    const { interview, assessment, questionsAndAnswers } = detail;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('AI RECRUITMENT - LAPORAN HASIL WAWANCARA', 15, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(
      `Kandidat: ${interview.candidate_name} | Perusahaan: ${interview.company_name} | Posisi: ${interview.target_position}`,
      15,
      26
    );
    doc.text(`Skor Akhir: ${assessment.overall_score}/100 (${assessment.verdict})`, 15, 32);

    const sumLines = doc.splitTextToSize(assessment.overall_summary || '', 180);
    doc.text(sumLines, 15, 40);

    let y = 44 + sumLines.length * 4.5;
    for (const qa of questionsAndAnswers) {
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('helvetica', 'bold');
      const qL = doc.splitTextToSize(`P${qa.turn_number}: ${qa.question_text}`, 180);
      doc.text(qL, 15, y);
      y += qL.length * 4.2;
      doc.setFont('helvetica', 'normal');
      const aL = doc.splitTextToSize(`Jawaban: ${qa.answer_text || '[Dilewati]'}`, 178);
      doc.text(aL, 17, y);
      y += aL.length * 4.2 + 3;
    }

    doc.save(`Hasil-Wawancara-${interview.target_position.replace(/\s+/g, '-')}.pdf`);
  };

  if (selectedDetailId) {
    if (loadingDetail) {
      return <SkeletonCard lines={6} />;
    }
    if (!detail) {
      return (
        <div className="surface-card p-6 sm:p-8 space-y-4">
          <p className="text-sm text-[var(--text-secondary)] m-0">
            Data wawancara yang diminta tidak ditemukan.
          </p>
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onSelectDetail(null);
            }}
            className="btn-tonal"
          >
            Kembali ke Riwayat
          </button>
        </div>
      );
    }

    const { interview, assessment, questionsAndAnswers } = detail;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onSelectDetail(null);
            }}
            className="btn-ghost px-3 text-sm"
          >
            <ArrowLeft size={17} aria-hidden="true" />
            <span>Kembali ke Riwayat</span>
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {assessment && (
              <button type="button" onClick={exportPdf} className="btn-primary text-xs">
                <Download size={15} aria-hidden="true" />
                <span>Unduh Laporan PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                haptics.warning();
                setDeleteId(interview.id);
              }}
              className="btn-secondary text-xs text-[var(--md-error)] border-[var(--md-error)]/40 px-3.5"
              aria-label="Hapus sesi wawancara ini"
            >
              <Trash2 size={15} aria-hidden="true" />
              <span>Hapus Sesi</span>
            </button>
          </div>
        </div>

        <section className="surface-card p-5 sm:p-7 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5 lg:col-span-4 flex flex-col items-center justify-center p-5 rounded-3xl bg-[var(--md-surface-container)]">
              <ScoreGauge
                score={assessment?.overall_score || 0}
                size="md"
                label={assessment?.verdict || undefined}
                caption="Skor akhir"
                showDescription
              />
            </div>

            <div className="md:col-span-7 lg:col-span-8 space-y-3">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]">
                {interview.company_name}
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold m-0">
                {interview.target_position}
              </h1>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed m-0">
                {assessment?.overall_summary || 'Sesi wawancara telah tersimpan.'}
              </p>
              {assessment && (() => {
                const w = interview.job_rubric_weights || {};
                const im = assessment.integrity_metrics || {};
                const scoreCards = [
                  ['Teknis', assessment.technical_score, w.technical_accuracy],
                  ['Konsep', assessment.conceptual_score, w.conceptual_understanding],
                  ['Relevansi', assessment.relevance_score, w.answer_relevance],
                  ['Problem Solving', assessment.problem_solving_score, w.problem_solving],
                  ['Komunikasi', assessment.communication_score, w.communication],
                  ['Integritas', assessment.integrity_score ?? 100, w.integrity],
                ];
                return (
                  <div className="space-y-2.5 pt-2">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
                      {scoreCards.map(([lbl, val, weight]) => (
                        <div
                          key={lbl}
                          className="p-3 rounded-2xl bg-[var(--md-surface-container)]"
                        >
                          <div className="font-display tabular-nums text-xl font-semibold text-[var(--text-primary)]">
                            {val}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] font-medium mt-0.5">
                            {lbl}
                            {weight !== undefined && Number(weight) > 0 ? ` (${weight}%)` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="p-3 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--text-primary)]">Deteksi Wajah &amp; Fokus:</span>
                      <span>Wajah Hilang: <strong className="text-[var(--text-primary)]">{im.noFaceCount || 0}x</strong></span>
                      <span>Kurang Fokus: <strong className="text-[var(--text-primary)]">{im.lookAwayCount || 0}x</strong></span>
                      <span>Multi-Wajah: <strong className="text-[var(--text-primary)]">{im.multiFaceCount || 0}x</strong></span>
                      <span>Pindah Tab: <strong className="text-[var(--text-primary)]">{im.tabSwitchCount || 0}x</strong></span>
                      <span>Suara Latar: <strong className="text-[var(--text-primary)]">{im.noiseSpikeCount || 0}x</strong></span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </section>

        {assessment && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <section className="surface-card p-5 sm:p-6 space-y-2.5">
              <div className="text-xs font-semibold text-[var(--md-primary)] flex items-center gap-1.5">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>Kelebihan</span>
              </div>
              <ul className="list-disc pl-5 m-0 space-y-1.5 text-sm text-[var(--text-secondary)]">
                {(assessment.strengths || []).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </section>

            <section className="surface-card p-5 sm:p-6 space-y-2.5">
              <div className="text-xs font-semibold text-[var(--md-warning)] flex items-center gap-1.5">
                <AlertCircle size={16} aria-hidden="true" />
                <span>Kekurangan</span>
              </div>
              <ul className="list-disc pl-5 m-0 space-y-1.5 text-sm text-[var(--text-secondary)]">
                {(assessment.improvement_areas || []).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </section>

            <section className="surface-card p-5 sm:p-6 space-y-2.5">
              <div className="text-xs font-semibold text-[var(--md-tertiary)] flex items-center gap-1.5">
                <BookOpen size={16} aria-hidden="true" />
                <span>Rekomendasi Belajar</span>
              </div>
              <ul className="list-disc pl-5 m-0 space-y-1.5 text-sm text-[var(--text-secondary)]">
                {(assessment.recommendations || []).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </section>
          </div>
        )}

        <section className="surface-card p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg sm:text-xl font-semibold m-0">
            Transkrip Pertanyaan &amp; Evaluasi per Jawaban
          </h2>
          <div className="space-y-3">
            {questionsAndAnswers.map((qa) => (
              <article
                key={qa.id}
                className="p-4 sm:p-5 rounded-2xl bg-[var(--md-surface-container)] space-y-2 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--md-primary)]">
                    Pertanyaan {qa.turn_number} / {qa.stage} ({qa.difficulty})
                  </span>
                  {qa.answer_quality && (
                    <span className="px-3 py-1 rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] font-semibold">
                      Kualitas: {qa.answer_quality}
                    </span>
                  )}
                </div>
                <div className="font-semibold text-[var(--text-primary)]">{qa.question_text}</div>
                <div className="text-[var(--text-secondary)] leading-relaxed">
                  <strong className="text-[var(--text-primary)]">Jawaban:</strong>{' '}
                  {qa.answer_text || '[Belum dijawab / Dilewati]'}
                </div>
                {qa.answer_summary && (
                  <div className="text-xs text-[var(--text-secondary)] pt-2.5 border-t border-[var(--card-border)]">
                    <strong className="text-[var(--text-primary)]">Catatan Evaluasi:</strong>{' '}
                    {qa.answer_summary}{' '}
                    <span className="font-mono-num">
                      (Teknis: {qa.technical_accuracy}, Problem Solving: {qa.problem_solving},
                      Komunikasi: {qa.communication})
                    </span>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
        <ConfirmDialog
          open={Boolean(deleteId)}
          title="Hapus sesi wawancara?"
          description="Riwayat sesi wawancara beserta transkrip dan hasil evaluasinya akan dihapus permanen."
          confirmLabel="Hapus Sesi"
          onConfirm={handleDelete}
          onCancel={() => setDeleteId(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Riwayat Wawancara"
        subtitle="Telusuri kembali hasil evaluasi, skor kompetensi, dan transkrip dari setiap sesi yang pernah Anda ikuti."
      />

      {loading ? (
        <SkeletonCard lines={6} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum ada riwayat wawancara"
          description="Selesaikan sesi wawancara pertama Anda agar skor dan transkrip evaluasi tercatat di halaman ini."
        />
      ) : (
        <div className="surface-card p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <CustomSelect
              id="history-company"
              ariaLabel="Filter perusahaan"
              value={companyFilter}
              onChange={(val) => {
                setCompanyFilter(val);
                setPage(1);
              }}
              options={companyFilterOptions}
            />

            <CustomSelect
              id="history-status"
              ariaLabel="Filter status wawancara"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              options={STATUS_FILTER_OPTIONS}
            />

            <div className="relative">
              <label htmlFor="history-search" className="sr-only">
                Cari posisi atau perusahaan
              </label>
              <Search
                size={17}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                id="history-search"
                type="search"
                className="input-field input-field-with-icon pl-11"
                placeholder="Cari posisi atau perusahaan..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          {paginated.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-8 text-center m-0">
              Tidak ada sesi wawancara yang cocok dengan filter saat ini.
            </p>
          ) : (
            <>
              <div className="space-y-3 md:hidden">
                {paginated.map((row) => (
                  <article
                    key={row.id}
                    className="p-4 rounded-2xl bg-[var(--md-surface-container)] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {row.target_position}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] truncate">
                          {row.company_name}
                        </div>
                      </div>
                      <StatusBadge status={row.status} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>
                        {new Date(row.started_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}{' '}
                        / {Math.max(1, Math.round((row.duration_seconds || 60) / 60))} mnt
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                        {row.overall_score}/100
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          haptics.tap();
                          onSelectDetail(row.id);
                        }}
                        className="btn-tonal flex-1 text-xs"
                      >
                        <span>Lihat Evaluasi</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          haptics.warning();
                          setDeleteId(row.id);
                        }}
                        className="min-h-[40px] px-3 rounded-full border border-[var(--md-error)]/40 text-[var(--md-error)] hover:bg-[var(--md-error-container)] inline-flex items-center justify-center cursor-pointer bg-transparent"
                        aria-label={`Hapus sesi ${row.target_position}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--card-border)] text-xs font-semibold text-[var(--text-muted)]">
                      <th className="py-3 pr-4">Tanggal</th>
                      <th className="py-3 px-3">Perusahaan</th>
                      <th className="py-3 px-3">Posisi</th>
                      <th className="py-3 px-3">Durasi</th>
                      <th className="py-3 px-3">Skor</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 pl-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--card-border)]">
                    {paginated.map((row) => (
                      <tr key={row.id} className="hover:bg-[var(--state-hover)] transition-colors">
                        <td className="py-3.5 pr-4 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                          {new Date(row.started_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3.5 px-3 font-medium text-[var(--text-primary)]">
                          {row.company_name}
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-[var(--text-primary)]">
                          {row.target_position}
                        </td>
                        <td className="py-3.5 px-3 font-mono-num text-xs text-[var(--text-secondary)]">
                          {Math.max(1, Math.round((row.duration_seconds || 60) / 60))} mnt
                        </td>
                        <td className="py-3.5 px-3 font-mono-num font-semibold text-[var(--text-primary)]">
                          {row.overall_score}/100
                        </td>
                        <td className="py-3.5 px-3">
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="py-3.5 pl-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                haptics.tap();
                                onSelectDetail(row.id);
                              }}
                              className="btn-ghost text-xs px-3"
                            >
                              <span>Lihat</span>
                              <ArrowRight size={14} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                haptics.warning();
                                setDeleteId(row.id);
                              }}
                              className="min-h-[36px] w-[36px] rounded-full border border-[var(--md-error)]/40 text-[var(--md-error)] hover:bg-[var(--md-error-container)] inline-flex items-center justify-center cursor-pointer bg-transparent"
                              aria-label={`Hapus sesi ${row.target_position}`}
                              title="Hapus sesi"
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 pt-2">
              {Array.from({ length: totalPages }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setPage(idx + 1);
                  }}
                  aria-current={page === idx + 1 ? 'page' : undefined}
                  className={`min-w-[44px] min-h-[44px] rounded-full font-mono-num text-xs font-semibold border-0 transition-colors ${
                    page === idx + 1
                      ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                      : 'bg-[var(--md-surface-container)] text-[var(--text-primary)] hover:bg-[var(--md-surface-container-high)]'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Hapus sesi wawancara?"
        description="Riwayat sesi wawancara beserta transkrip dan hasil evaluasinya akan dihapus permanen."
        confirmLabel="Hapus Sesi"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
