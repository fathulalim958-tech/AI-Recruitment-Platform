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
    doc.text('DEVINTERVIEW AI — LAPORAN HASIL WAWANCARA', 15, 18);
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

  // DETAIL VIEW
  if (selectedDetailId) {
    if (loadingDetail) {
      return <div className="enterprise-card p-8 text-sm text-slate-500">Memuat detail evaluasi...</div>;
    }
    if (!detail) {
      return (
        <div className="enterprise-card p-8 space-y-3">
          <p className="text-sm">Data wawancara tidak ditemukan.</p>
          <button type="button" onClick={() => onSelectDetail(null)} className="btn-secondary">Kembali</button>
        </div>
      );
    }

    const { interview, assessment, questionsAndAnswers } = detail;

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => onSelectDetail(null)}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-[#2563eb] bg-transparent border-0 cursor-pointer"
          >
            <ArrowLeft size={16} />
            <span>Kembali ke Riwayat Wawancara</span>
          </button>
          {assessment && (
            <button type="button" onClick={exportPdf} className="btn-primary text-xs">
              <Download size={15} />
              <span>Download PDF</span>
            </button>
          )}
        </div>

        <div className="enterprise-card p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 flex flex-col items-center p-4 rounded-2xl bg-emerald-50/50 border border-emerald-100">
            <ScoreRing score={assessment?.overall_score || 0} size={126} strokeWidth={10} subtitle="/100" />
            <div className="mt-2 text-xs font-bold text-emerald-700">{assessment?.verdict || 'Selesai'}</div>
          </div>

          <div className="md:col-span-8 space-y-3">
            <div className="text-xs font-bold text-[#2563eb] uppercase">{interview.company_name}</div>
            <h1 className="text-2xl font-extrabold m-0">{interview.target_position}</h1>
            <p className="text-xs text-slate-600 leading-relaxed m-0">
              {assessment?.overall_summary || 'Sesi wawancara telah tercatat.'}
            </p>
            {assessment && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 text-center">
                {[
                  ['Teknis', assessment.technical_score],
                  ['Konsep', assessment.conceptual_score],
                  ['Relevansi', assessment.relevance_score],
                  ['Problem Solving', assessment.problem_solving_score],
                  ['Komunikasi', assessment.communication_score],
                ].map(([lbl, val]) => (
                  <div key={lbl} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                    <div className="text-base font-extrabold text-[#0f172a]">{val}</div>
                    <div className="text-[10px] text-slate-500 font-semibold">{lbl}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {assessment && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="enterprise-card p-5 space-y-2">
              <div className="text-xs font-bold text-emerald-600 flex items-center gap-1.5">
                <CheckCircle2 size={15} />
                <span>Kekuatan Utama</span>
              </div>
              <ul className="pl-4 m-0 space-y-1.5 text-xs text-slate-600">
                {(assessment.strengths || []).map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>

            <div className="enterprise-card p-5 space-y-2">
              <div className="text-xs font-bold text-amber-600 flex items-center gap-1.5">
                <AlertCircle size={15} />
                <span>Area Peningkatan</span>
              </div>
              <ul className="pl-4 m-0 space-y-1.5 text-xs text-slate-600">
                {(assessment.improvement_areas || []).map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>

            <div className="enterprise-card p-5 space-y-2">
              <div className="text-xs font-bold text-[#2563eb] flex items-center gap-1.5">
                <BookOpen size={15} />
                <span>Rekomendasi Belajar</span>
              </div>
              <ul className="pl-4 m-0 space-y-1.5 text-xs text-slate-600">
                {(assessment.recommendations || []).map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          </div>
        )}

        <div className="enterprise-card p-6 space-y-4">
          <h2 className="text-base font-bold m-0">Transkrip Pertanyaan &amp; Evaluasi per Jawaban</h2>
          <div className="space-y-3">
            {questionsAndAnswers.map((qa) => (
              <div key={qa.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#2563eb]">
                    Pertanyaan {qa.turn_number} • {qa.stage} ({qa.difficulty})
                  </span>
                  {qa.answer_quality && (
                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold">
                      Kualitas: {qa.answer_quality}
                    </span>
                  )}
                </div>
                <div className="font-semibold text-[#0f172a]">{qa.question_text}</div>
                <div className="text-slate-600">
                  <strong>Jawaban Kandidat:</strong> {qa.answer_text || '[Belum dijawab / Dilewati]'}
                </div>
                {qa.answer_summary && (
                  <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200/70">
                    <strong>Evaluasi AI:</strong> {qa.answer_summary} (Teknis: {qa.technical_accuracy}, Problem Solving: {qa.problem_solving}, Komunikasi: {qa.communication})
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // LIST VIEW (Matching Screen 5)
  return (
    <div className="space-y-6">
      <PageHeader
        title="Riwayat Wawancara"
        subtitle="Lihat semua riwayat wawancara Anda di sini."
      />

      {!loading && items.length === 0 ? (
        <EmptyState
          title="Belum Ada Riwayat Wawancara"
          description="Mulai sesi wawancara AI pertama Anda untuk melihat skor dan evaluasi lengkap di halaman ini."
          actionLabel="Mulai Wawancara AI"
          onAction={onStartInterview}
        />
      ) : (
        <div className="enterprise-card p-6 space-y-5">
          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              className="input-field"
              value={companyFilter}
              onChange={(e) => {
                setCompanyFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Perusahaan</option>
              {companyOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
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

            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                className="input-field pl-9"
                placeholder="Cari riwayat..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                  <th className="py-3 pr-4">Tanggal</th>
                  <th className="py-3 px-3">Perusahaan</th>
                  <th className="py-3 px-3">Posisi</th>
                  <th className="py-3 px-3">Durasi</th>
                  <th className="py-3 px-3">Skor</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4 text-xs text-slate-600">
                      {new Date(row.started_at).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3.5 px-3 font-medium text-slate-800">{row.company_name}</td>
                    <td className="py-3.5 px-3 font-semibold text-[#0f172a]">{row.target_position}</td>
                    <td className="py-3.5 px-3 text-xs text-slate-500">
                      {Math.max(1, Math.round((row.duration_seconds || 60) / 60))} mnt
                    </td>
                    <td className="py-3.5 px-3 font-bold text-[#0f172a]">{row.overall_score}/100</td>
                    <td className="py-3.5 px-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectDetail(row.id)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#2563eb] hover:underline bg-transparent border-0 cursor-pointer"
                      >
                        <span>Lihat</span>
                        <ArrowRight size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-end gap-1.5 pt-2">
              {Array.from({ length: totalPages }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPage(idx + 1)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold border cursor-pointer ${
                    page === idx + 1
                      ? 'bg-[#2563eb] text-white border-[#2563eb]'
                      : 'bg-white text-slate-600 border-slate-200'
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
