import React, { useEffect, useState, useMemo } from 'react';
import {
  Search,
  ArrowRight,
  ArrowLeft,
  Download,
  CheckCircle2,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { PageHeader, ScoreRing, StatusBadge } from '../components/common/UIPrimitives';
import EmptyState from '../components/common/EmptyState';
import SkeletonCard from '../components/common/SkeletonCard';

export default function HistoryPage({ selectedDetailId = null, onSelectDetail, onStartInterview }) {
  const { addToast } = useApp();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [companyFilter, setCompanyFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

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

  const companyOptions = useMemo(
    () => [...new Set(items.map((i) => i.company_name).filter(Boolean))],
    [items]
  );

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
          <button type="button" onClick={() => onSelectDetail(null)} className="btn-secondary">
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
            onClick={() => onSelectDetail(null)}
            className="btn-ghost px-2.5 text-sm"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Kembali ke Riwayat</span>
          </button>
          {assessment && (
            <button type="button" onClick={exportPdf} className="btn-primary text-xs">
              <Download size={15} aria-hidden="true" />
              <span>Unduh Laporan PDF</span>
            </button>
          )}
        </div>

        <section className="surface-card p-5 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 flex flex-col items-center p-5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)]">
            <ScoreRing
              score={assessment?.overall_score || 0}
              size={126}
              strokeWidth={10}
              subtitle="/100"
              color="var(--color-primary)"
            />
            <div className="mt-2.5 text-xs font-semibold text-[var(--color-primary)]">
              {assessment?.verdict || 'Selesai'}
            </div>
          </div>

          <div className="md:col-span-8 space-y-3">
            <div className="text-xs font-semibold text-[var(--color-primary)]">
              {interview.company_name}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold m-0">
              {interview.target_position}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed m-0">
              {assessment?.overall_summary || 'Sesi wawancara telah tersimpan.'}
            </p>
            {assessment && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 text-center">
                {[
                  ['Teknis', assessment.technical_score],
                  ['Konsep', assessment.conceptual_score],
                  ['Relevansi', assessment.relevance_score],
                  ['Problem Solving', assessment.problem_solving_score],
                  ['Komunikasi', assessment.communication_score],
                ].map(([lbl, val]) => (
                  <div
                    key={lbl}
                    className="p-2.5 rounded-lg bg-[var(--bg-page)] border border-[var(--border-subtle)]"
                  >
                    <div className="font-mono-num text-base font-semibold text-[var(--text-primary)]">
                      {val}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] font-medium mt-0.5">
                      {lbl}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {assessment && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <section className="surface-card p-5 space-y-2.5">
              <div className="text-xs font-semibold text-[var(--color-primary)] flex items-center gap-1.5">
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>Kekuatan Utama</span>
              </div>
              <ul className="pl-4 m-0 space-y-1.5 text-sm text-[var(--text-secondary)]">
                {(assessment.strengths || []).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </section>

            <section className="surface-card p-5 space-y-2.5">
              <div className="text-xs font-semibold text-[var(--color-warning)] flex items-center gap-1.5">
                <AlertCircle size={15} aria-hidden="true" />
                <span>Area Peningkatan</span>
              </div>
              <ul className="pl-4 m-0 space-y-1.5 text-sm text-[var(--text-secondary)]">
                {(assessment.improvement_areas || []).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </section>

            <section className="surface-card p-5 space-y-2.5">
              <div className="text-xs font-semibold text-[var(--color-accent)] flex items-center gap-1.5">
                <BookOpen size={15} aria-hidden="true" />
                <span>Rekomendasi Belajar</span>
              </div>
              <ul className="pl-4 m-0 space-y-1.5 text-sm text-[var(--text-secondary)]">
                {(assessment.recommendations || []).map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </section>
          </div>
        )}

        <section className="surface-card p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold m-0">
            Transkrip Pertanyaan &amp; Evaluasi per Jawaban
          </h2>
          <div className="space-y-3">
            {questionsAndAnswers.map((qa) => (
              <article
                key={qa.id}
                className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] space-y-2 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--color-primary)]">
                    Pertanyaan {qa.turn_number} / {qa.stage} ({qa.difficulty})
                  </span>
                  {qa.answer_quality && (
                    <span className="px-2.5 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] font-medium">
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
                  <div className="text-xs text-[var(--text-secondary)] pt-2 border-t border-[var(--border-subtle)]">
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
          actionLabel="Mulai Wawancara"
          onAction={onStartInterview}
        />
      ) : (
        <div className="surface-card p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="history-company" className="sr-only">
                Filter perusahaan
              </label>
              <select
                id="history-company"
                className="input-field"
                value={companyFilter}
                onChange={(e) => {
                  setCompanyFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">Semua Perusahaan</option>
                {companyOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="history-status" className="sr-only">
                Filter status wawancara
              </label>
              <select
                id="history-status"
                className="input-field"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">Semua Status</option>
                <option value="completed">Selesai</option>
                <option value="in_progress">Berlangsung</option>
              </select>
            </div>

            <div className="relative">
              <label htmlFor="history-search" className="sr-only">
                Cari posisi atau perusahaan
              </label>
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                id="history-search"
                type="text"
                className="input-field pl-10"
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
            <p className="text-sm text-[var(--text-secondary)] py-6 text-center m-0">
              Tidak ada sesi wawancara yang cocok dengan filter saat ini.
            </p>
          ) : (
            <>
              <div className="space-y-3 md:hidden">
                {paginated.map((row) => (
                  <article
                    key={row.id}
                    className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] space-y-3"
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
                    <button
                      type="button"
                      onClick={() => onSelectDetail(row.id)}
                      className="btn-secondary w-full text-xs"
                    >
                      <span>Lihat Evaluasi</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </article>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                      <th className="py-3 pr-4">Tanggal</th>
                      <th className="py-3 px-3">Perusahaan</th>
                      <th className="py-3 px-3">Posisi</th>
                      <th className="py-3 px-3">Durasi</th>
                      <th className="py-3 px-3">Skor</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 pl-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {paginated.map((row) => (
                      <tr key={row.id} className="hover:bg-[var(--bg-page)] transition-colors">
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
                          <button
                            type="button"
                            onClick={() => onSelectDetail(row.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline bg-transparent border-0 min-h-[44px] px-2"
                          >
                            <span>Lihat</span>
                            <ArrowRight size={13} aria-hidden="true" />
                          </button>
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
                  onClick={() => setPage(idx + 1)}
                  aria-current={page === idx + 1 ? 'page' : undefined}
                  className={`min-w-[44px] min-h-[44px] rounded-lg font-mono-num text-xs font-semibold border transition-colors ${
                    page === idx + 1
                      ? 'bg-[var(--color-primary)] text-[var(--text-on-primary)] border-[var(--color-primary)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
