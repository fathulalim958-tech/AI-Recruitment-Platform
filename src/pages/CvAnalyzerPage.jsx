import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Download,
  FileSearch,
  Trash2,
  Loader2,
  FileText,
  AlignLeft,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api, getAuthToken } from '../services/api/client';
import { JOB_POSITION_GROUPS } from '../constants/positions';
import { useApp } from '../contexts/AppContext';
import { useBreadcrumbTitle } from '../contexts/BreadcrumbContext';
import { PageHeader } from '../components/common/UIPrimitives';
import CustomSelect from '../components/common/CustomSelect';
import ScoreGauge from '../components/common/ScoreGauge';
import CvCompetencyRadarCard from '../components/cv/CvCompetencyRadarCard';
import ConfirmDialog from '../components/common/ConfirmDialog';
import PdfCanvasViewer from '../components/common/PdfCanvasViewer';
import haptics from '../utils/haptics';

export default function CvAnalyzerPage() {
  const { addToast } = useApp();
  const [analyses, setAnalyses] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [targetPosition, setTargetPosition] = useState('Frontend Developer');
  const [processing, setProcessing] = useState(false);

  const [current, setCurrent] = useState(null);
  const [previewMode, setPreviewMode] = useState('pdf');
  const [cvPdfBytes, setCvPdfBytes] = useState(null);
  const [cvPdfUrl, setCvPdfUrl] = useState(null);
  const [cvPdfLoading, setCvPdfLoading] = useState(false);
  const [cvPdfFailed, setCvPdfFailed] = useState(false);
  const [deleteDocId, setDeleteDocId] = useState(null);
  const [deleteAnalysisId, setDeleteAnalysisId] = useState(null);

  const handleCvPdfError = useCallback(() => {
    setCvPdfFailed(true);
  }, []);

  useEffect(() => {
    const docId = current?.document_id;
    if (!docId) {
      setCvPdfBytes(null);
      setCvPdfLoading(false);
      setCvPdfFailed(false);
      setCvPdfUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return undefined;
    }

    let cancelled = false;
    let objectUrl = null;
    const token = getAuthToken();

    setCvPdfLoading(true);
    setCvPdfFailed(false);
    setCvPdfBytes(null);

    fetch(`/api/cv/document/${docId}/file`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) return null;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('pdf')) return null;
        return res.arrayBuffer();
      })
      .then((buf) => {
        if (cancelled) return;
        if (!buf) {
          setCvPdfLoading(false);
          return;
        }
        const bytes = new Uint8Array(buf);
        const blob = new Blob([bytes], { type: 'application/pdf' });
        objectUrl = URL.createObjectURL(blob);
        setCvPdfUrl(objectUrl);
        setCvPdfBytes(bytes);
        setCvPdfLoading(false);
      })
      .catch(() => {
        if (!cancelled) setCvPdfLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [current?.document_id]);

  useBreadcrumbTitle(current?.target_position ? `Hasil: ${current.target_position}` : '');

  const positionOptions = useMemo(
    () =>
      JOB_POSITION_GROUPS.flatMap((group) =>
        group.positions.map((pos) => ({
          value: pos,
          label: `${pos} (${group.label})`,
        }))
      ),
    []
  );

  const loadHistory = async () => {
    try {
      const list = await api.listCvAnalyses();
      setAnalyses(list);
      if (list.length > 0 && !current) {
        setCurrent(list[0]);
      }
    } catch {
      // Initial empty history is expected for new users.
    }
  };

  useEffect(() => {
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const validateAndPickFile = (file) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
      addToast('Format file harus PDF atau DOCX.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      addToast('Ukuran file maksimal 5 MB.', 'error');
      return;
    }
    haptics.tap();
    setSelectedFile(file);
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      addToast('Pilih file CV terlebih dahulu sebelum memulai analisis.', 'info');
      return;
    }
    haptics.confirm();
    try {
      setProcessing(true);
      setUploadProgress(35);
      const up = await api.uploadCv(selectedFile);
      setUploadProgress(70);

      const res = await api.analyzeCv({
        documentId: up.document.id,
        targetPosition,
      });
      setUploadProgress(100);
      const enriched = {
        ...res.analysis,
        document_id: res.analysis?.document_id ?? up.document.id,
        file_name: res.fileName,
      };
      setCurrent(enriched);
      setPreviewMode('pdf');
      setSelectedFile(null);
      await loadHistory();
      addToast('Analisis CV selesai.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setProcessing(false);
      setTimeout(() => setUploadProgress(0), 800);
    }
  };

  const handleDownloadCvReport = () => {
    if (!current) return;
    haptics.confirm();
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('AI RECRUITMENT - LAPORAN ANALISIS CV', 15, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(`Target Posisi: ${current.target_position} | Skor Kecocokan: ${current.match_score}/100`, 15, 26);

    const summaryLines = doc.splitTextToSize(`Ringkasan Evaluasi: ${current.ai_explanation || '-'}`, 180);
    doc.text(summaryLines, 15, 35);

    let y = 38 + summaryLines.length * 4.5;
    doc.setFont('helvetica', 'bold');
    doc.text('Kekuatan Utama:', 15, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    for (const s of current.strengths || []) {
      const l = doc.splitTextToSize(`- ${s}`, 178);
      doc.text(l, 17, y);
      y += l.length * 4.5;
    }

    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.text('Rekomendasi Perbaikan CV:', 15, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    for (const r of current.recommendations || []) {
      const l = doc.splitTextToSize(`- ${r}`, 178);
      doc.text(l, 17, y);
      y += l.length * 4.5;
    }

    doc.save(`Analisis-CV-${current.target_position.replace(/\s+/g, '-')}.pdf`);
  };

  const handleDeleteDoc = async () => {
    if (!deleteDocId) return;
    try {
      await api.deleteCvDocument(deleteDocId);
      const deletedCurrent = current?.document_id === deleteDocId;
      setDeleteDocId(null);
      const list = await api.listCvAnalyses();
      setAnalyses(list);
      if (deletedCurrent) setCurrent(list[0] || null);
      addToast('Dokumen CV telah dihapus.', 'info');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDeleteAnalysis = async () => {
    if (!deleteAnalysisId) return;
    try {
      await api.deleteCvAnalysis(deleteAnalysisId);
      const deletedCurrent = current?.id === deleteAnalysisId;
      const list = await api.listCvAnalyses();
      setAnalyses(list);
      if (deletedCurrent) setCurrent(list[0] || null);
      setDeleteAnalysisId(null);
      addToast('Riwayat analisis CV telah dihapus.', 'info');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const skillsInfo = current?.skills_analysis || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analisis CV"
        subtitle="Unggah CV format PDF atau DOCX untuk mengevaluasi kecocokan terhadap posisi target."
      />

      <form onSubmit={handleAnalyze} className="surface-card p-5 sm:p-7 space-y-5">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            validateAndPickFile(e.dataTransfer.files?.[0]);
          }}
          className={`rounded-3xl border-2 border-dashed p-6 sm:p-10 text-center transition-colors ${
            dragActive
              ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/40'
              : 'border-[var(--md-outline)] bg-[var(--md-surface-container)]'
          }`}
        >
          <div
            className="w-14 h-14 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center mx-auto mb-3"
            aria-hidden="true"
          >
            <UploadCloud size={26} />
          </div>
          <div className="text-base font-semibold text-[var(--text-primary)] break-all">
            {selectedFile ? selectedFile.name : 'Tarik file CV ke area ini'}
          </div>
          <label
            htmlFor="cv-file-input"
            className="inline-flex items-center justify-center min-h-[44px] px-4 mt-1 rounded-full text-sm font-semibold text-[var(--md-primary)] hover:bg-[var(--state-hover)]"
          >
            atau pilih file dari perangkat
            <input
              id="cv-file-input"
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => validateAndPickFile(e.target.files?.[0])}
              className="sr-only"
            />
          </label>
          <div className="text-xs text-[var(--text-muted)]">Format didukung: PDF atau DOCX, maksimal 5 MB.</div>

          {uploadProgress > 0 && (
            <div className="max-w-xs mx-auto mt-4">
              <div className="h-2 rounded-full bg-[var(--md-surface-container-highest)] overflow-hidden">
                <div
                  className="h-full bg-[var(--md-primary)] transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <div className="font-mono-num text-xs text-[var(--md-primary)] font-semibold mt-1.5">
                Memproses dokumen ({uploadProgress}%)...
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex-1 max-w-md">
            <CustomSelect
              id="cv-target-position"
              label="Target Posisi untuk Pencocokan"
              value={targetPosition}
              onChange={setTargetPosition}
              options={positionOptions}
            />
          </div>

          <button
            type="submit"
            className="btn-primary w-full sm:w-auto"
            disabled={processing || !selectedFile}
          >
            {processing ? (
              <Loader2 size={17} className="animate-spin" aria-hidden="true" />
            ) : (
              <FileSearch size={17} aria-hidden="true" />
            )}
            <span>{processing ? 'Menganalisis CV...' : 'Mulai Analisis CV'}</span>
          </button>
        </div>
      </form>

      {current && (
        <div className="space-y-6">
          <section className="surface-card p-5 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--card-border)] pb-4">
              <div className="min-w-0">
                <h2 className="font-display text-xl font-semibold m-0">Hasil Analisis CV</h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1 m-0">
                  {current.file_name || 'Dokumen CV'} / Target posisi:{' '}
                  <strong className="text-[var(--text-primary)]">{current.target_position}</strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={handleDownloadCvReport} className="btn-primary text-xs">
                  <Download size={15} aria-hidden="true" />
                  <span>Unduh Laporan PDF</span>
                </button>
                {current.document_id && (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setDeleteDocId(current.document_id);
                    }}
                    className="btn-secondary text-xs text-[var(--md-error)] border-[var(--md-error)]/40 px-4"
                    aria-label="Hapus dokumen CV ini"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    <span className="sm:hidden">Hapus</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-5 lg:col-span-4 flex flex-col items-center justify-center p-5 rounded-3xl bg-[var(--md-surface-container)]">
                <ScoreGauge score={current.match_score} size="md" caption="Kecocokan CV" />
              </div>

              <div className="md:col-span-7 lg:col-span-8 space-y-3">
                <h3 className="text-sm font-semibold m-0 text-[var(--text-primary)]">
                  Ringkasan Evaluasi
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed m-0">
                  {current.ai_explanation}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {(current.strengths || []).slice(0, 4).map((st, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 text-xs text-[var(--md-on-primary-container)] bg-[var(--md-primary-container)] p-3.5 rounded-2xl"
                    >
                      <CheckCircle2
                        size={16}
                        className="shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{st}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <CvCompetencyRadarCard cv={current} showHeaderButton={false} />

          <section className="surface-card p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-xs font-semibold text-[var(--md-tertiary)]">
                  Evaluasi &amp; Saran Perbaikan
                </div>
                <h3 className="font-display text-lg font-semibold m-0">
                  Kesesuaian Kualifikasi
                </h3>
              </div>

              <div className="space-y-3 text-sm text-[var(--text-secondary)] bg-[var(--md-surface-container)] p-4 sm:p-5 rounded-2xl leading-relaxed">
                <div>
                  <strong className="text-[var(--text-primary)]">1. Keahlian:</strong>{' '}
                  {skillsInfo.skillsMatchExplanation || '-'}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">2. Pengalaman:</strong>{' '}
                  {skillsInfo.experienceMatchExplanation || '-'}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">3. Pendidikan:</strong>{' '}
                  {skillsInfo.educationMatchExplanation || '-'}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[var(--md-warning)] mb-2.5 flex items-center gap-1.5">
                  <AlertCircle size={15} aria-hidden="true" />
                  <span>Informasi atau Kualifikasi yang Belum Tercantum</span>
                </div>
                <ul className="list-disc pl-5 m-0 space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {(current.missing_qualifications || []).length > 0 ? (
                    current.missing_qualifications.map((m, i) => <li key={i}>{m}</li>)
                  ) : (
                    <li>Seluruh informasi inti telah tercantum dengan jelas.</li>
                  )}
                </ul>
              </div>

              <div>
                <div className="text-xs font-semibold text-[var(--md-primary)] mb-2.5">
                  Langkah Perbaikan CV
                </div>
                <ol className="list-decimal pl-5 m-0 space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {(current.recommendations || []).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ol>
              </div>
          </section>
        </div>
      )}

      {analyses.length > 0 && (
        <section className="surface-card p-5 space-y-3">
          <h2 className="text-sm font-semibold m-0">Riwayat Analisis CV Sebelumnya</h2>
          <div className="flex flex-wrap gap-2">
            {analyses.map((item) => (
              <div
                key={item.id}
                className={`inline-flex items-center rounded-full border ${
                  current?.id === item.id
                    ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]'
                    : 'border-[var(--md-outline)] bg-[var(--md-surface)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setCurrent(item);
                  }}
                  aria-pressed={current?.id === item.id}
                  className="px-4 py-2 text-xs font-semibold text-[var(--text-primary)]"
                >
                  {item.file_name || 'CV'} / {item.target_position} ({item.match_score}%)
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteAnalysisId(item.id)}
                  className="p-2 mr-1 rounded-full text-[var(--md-error)] hover:bg-[var(--md-error-container)]"
                  aria-label={`Hapus riwayat ${item.file_name || 'CV'} untuk ${item.target_position}`}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {current && (() => {
        const f = current.extracted_facts || {};
        const expList = Array.isArray(f.experience) ? f.experience.filter(Boolean) : [];
        const eduList = Array.isArray(f.education) ? f.education.filter(Boolean) : [];
        const projList = Array.isArray(f.projects) ? f.projects.filter(Boolean) : [];
        const certList = Array.isArray(f.certifications) ? f.certifications.filter(Boolean) : [];
        const techList = Array.isArray(f.technicalSkills) ? f.technicalSkills.filter(Boolean) : [];
        const softList = Array.isArray(f.softSkills) ? f.softSkills.filter(Boolean) : [];
        const langList = Array.isArray(f.languages) ? f.languages.filter(Boolean) : [];
        const hasStructured =
          Boolean(f.name || f.summary) ||
          expList.length > 0 ||
          eduList.length > 0 ||
          techList.length > 0 ||
          projList.length > 0;
        const sizeKb = current.file_size ? `${Math.max(1, Math.round(current.file_size / 1024))} KB` : null;
        const fileExt = (current.file_type || current.file_name?.split('.').pop() || 'PDF').toUpperCase();
        const hasPdfBinary = Boolean(cvPdfBytes && !cvPdfFailed);
        const activePreview =
          previewMode === 'pdf'
            ? hasPdfBinary
              ? 'pdf'
              : current.previewText
                ? 'raw'
                : 'formatted'
            : previewMode === 'formatted' && hasStructured
              ? 'formatted'
              : 'raw';

        return (
          <section className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--card-border)] pb-3.5">
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className="w-10 h-10 rounded-xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <FileText size={18} />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-semibold text-[var(--text-primary)] m-0">
                      Pratinjau CV yang Dipilih
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--md-surface-container-highest)] text-[var(--text-secondary)]">
                      {fileExt}{sizeKb ? ` · ${sizeKb}` : ''}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 m-0 truncate">
                    {current.file_name || 'Dokumen CV'} · Target posisi: {current.target_position}
                  </p>
                </div>
              </div>

              {(hasPdfBinary || (hasStructured && current.previewText)) && (
                <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[var(--md-surface-container)] border border-[var(--card-border)] shrink-0">
                  {hasPdfBinary && (
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        setPreviewMode('pdf');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        activePreview === 'pdf'
                          ? 'bg-[var(--card-bg)] text-[var(--md-primary)] shadow-sm'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <FileText size={13} aria-hidden="true" />
                      <span>PDF Asli</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setPreviewMode('raw');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      activePreview === 'raw'
                        ? 'bg-[var(--card-bg)] text-[var(--md-primary)] shadow-sm'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <AlignLeft size={13} aria-hidden="true" />
                    <span>Teks Asli CV</span>
                  </button>
                  {hasStructured && (
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        setPreviewMode('formatted');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        activePreview === 'formatted'
                          ? 'bg-[var(--card-bg)] text-[var(--md-primary)] shadow-sm'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <FileText size={13} aria-hidden="true" />
                      <span>Ringkasan Ekstraksi</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {cvPdfLoading && previewMode === 'pdf' ? (
              <div className="bg-[var(--md-surface-container)] rounded-2xl border border-[var(--card-border)] p-10 text-center text-xs text-[var(--text-secondary)]">
                Memuat tampilan PDF asli...
              </div>
            ) : activePreview === 'pdf' ? (
              <div className="space-y-3">
                <div className="p-3 sm:p-6 rounded-2xl bg-slate-200/70 dark:bg-slate-900/70 border border-[var(--card-border)] max-h-[620px] overflow-y-auto">
                  <PdfCanvasViewer data={cvPdfBytes} onError={handleCvPdfError} />
                </div>
                {cvPdfUrl && (
                  <div className="flex justify-end">
                    <a
                      href={cvPdfUrl}
                      download={current.file_name || 'CV.pdf'}
                      className="btn-tonal text-xs no-underline"
                    >
                      <Download size={14} aria-hidden="true" />
                      <span>Unduh PDF Asli</span>
                    </a>
                  </div>
                )}
              </div>
            ) : activePreview === 'raw' ? (
              <div className="bg-white text-slate-900 rounded-2xl border border-[var(--card-border)] shadow-sm p-6 sm:p-8 max-h-[560px] overflow-y-auto">
                {current.previewText ? (
                  <pre className="m-0 whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-slate-800">
                    {current.previewText}
                  </pre>
                ) : (
                  <p className="text-xs text-slate-500 m-0">
                    Isi teks pratinjau untuk dokumen CV ini tidak tersedia.
                  </p>
                )}
              </div>
            ) : (
              <div className="bg-white text-slate-900 rounded-2xl border border-[var(--card-border)] shadow-sm p-6 sm:p-8 max-h-[560px] overflow-y-auto">
                <div className="max-w-3xl mx-auto space-y-4 text-xs leading-relaxed break-words">
                  {/* Header */}
                  <div className="text-center pb-2 space-y-0.5">
                    <h3 className="text-lg font-bold uppercase tracking-wide text-slate-900 m-0">
                      {f.name || current.file_name || 'DOKUMEN CV'}
                    </h3>
                    {f.headline && (
                      <div className="text-xs font-semibold text-slate-700">
                        {f.headline}
                      </div>
                    )}
                    {(f.address || f.phone || f.email) && (
                      <div className="text-[11px] text-slate-600">
                        {[
                          f.address,
                          f.phone ? `Phone: ${f.phone}` : '',
                          f.email ? `Email: ${f.email}` : '',
                        ]
                          .filter(Boolean)
                          .join('  |  ')}
                      </div>
                    )}
                    {(f.linkedinUrl || f.githubUrl || f.portfolioUrl) && (
                      <div className="text-[11px] text-slate-600">
                        {[f.linkedinUrl, f.githubUrl, f.portfolioUrl].filter(Boolean).join('  |  ')}
                      </div>
                    )}
                  </div>

                  {/* Summary */}
                  {f.summary && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-900 pb-0.5">
                        Summary
                      </div>
                      <p className="text-slate-800 m-0 whitespace-pre-line">{f.summary}</p>
                    </div>
                  )}

                  {/* Experience */}
                  {expList.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-900 pb-0.5">
                        Experience
                      </div>
                      <ul className="pl-5 m-0 space-y-1 list-disc text-slate-800">
                        {expList.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Education */}
                  {eduList.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-900 pb-0.5">
                        Education
                      </div>
                      <ul className="pl-5 m-0 space-y-1 list-disc text-slate-800">
                        {eduList.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Projects & Certifications */}
                  {(projList.length > 0 || certList.length > 0) && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-900 pb-0.5">
                        Projects &amp; Certifications
                      </div>
                      <ul className="pl-5 m-0 space-y-1 list-disc text-slate-800">
                        {[...projList, ...certList].map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Skills & Languages */}
                  {(techList.length > 0 || softList.length > 0 || langList.length > 0) && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-900 pb-0.5">
                        Skills &amp; Languages
                      </div>
                      {techList.length > 0 && (
                        <p className="text-slate-800 m-0">
                          <strong className="text-slate-900">Technical Skills: </strong>
                          {techList.join(', ')}
                        </p>
                      )}
                      {softList.length > 0 && (
                        <p className="text-slate-800 m-0">
                          <strong className="text-slate-900">Soft Skills: </strong>
                          {softList.join(', ')}
                        </p>
                      )}
                      {langList.length > 0 && (
                        <p className="text-slate-800 m-0">
                          <strong className="text-slate-900">Languages: </strong>
                          {langList.join(', ')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        );
      })()}

      <ConfirmDialog
        open={Boolean(deleteDocId)}
        title="Hapus dokumen CV?"
        description="Dokumen CV beserta hasil analisis terkait akan dihapus permanen dari akun Anda."
        confirmLabel="Hapus Dokumen"
        onConfirm={handleDeleteDoc}
        onCancel={() => setDeleteDocId(null)}
      />
      <ConfirmDialog
        open={Boolean(deleteAnalysisId)}
        title="Hapus riwayat analisis CV?"
        description="Hasil analisis ini akan dihapus permanen dari riwayat Anda. Dokumen CV tetap tersimpan."
        confirmLabel="Hapus Riwayat"
        onConfirm={handleDeleteAnalysis}
        onCancel={() => setDeleteAnalysisId(null)}
      />
    </div>
  );
}
