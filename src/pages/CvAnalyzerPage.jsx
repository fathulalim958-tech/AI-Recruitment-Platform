import React, { useState, useEffect, useMemo } from 'react';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Download,
  FileSearch,
  Trash2,
  Loader2,
  Edit3,
  Save,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from '../services/api/client';
import { JOB_POSITION_GROUPS } from '../constants/positions';
import { useApp } from '../contexts/AppContext';
import { useBreadcrumbTitle } from '../contexts/BreadcrumbContext';
import { PageHeader } from '../components/common/UIPrimitives';
import CustomSelect from '../components/common/CustomSelect';
import ScoreGauge from '../components/common/ScoreGauge';
import ConfirmDialog from '../components/common/ConfirmDialog';
import haptics from '../utils/haptics';

export default function CvAnalyzerPage() {
  const { addToast, refreshMe } = useApp();
  const [analyses, setAnalyses] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [targetPosition, setTargetPosition] = useState('Frontend Developer');
  const [processing, setProcessing] = useState(false);

  const [current, setCurrent] = useState(null);
  const [previewText, setPreviewText] = useState('');
  const [editingFacts, setEditingFacts] = useState(false);
  const [factsDraft, setFactsDraft] = useState(null);
  const [deleteDocId, setDeleteDocId] = useState(null);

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
        setPreviewText(list[0].previewText || '');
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
      setPreviewText(up.previewText || '');

      const res = await api.analyzeCv({
        documentId: up.document.id,
        targetPosition,
      });
      setUploadProgress(100);
      const enriched = { ...res.analysis, file_name: res.fileName, previewText: up.previewText };
      setCurrent(enriched);
      setFactsDraft(enriched.extracted_facts);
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

  const handleSaveFacts = async () => {
    if (!current || !factsDraft) return;
    haptics.confirm();
    try {
      const updated = await api.confirmCvFacts(current.id, factsDraft, true);
      setCurrent((prev) => ({ ...prev, extracted_facts: updated.extracted_facts }));
      setEditingFacts(false);
      await refreshMe();
      addToast('Data CV berhasil dikonfirmasi dan disinkronkan ke profil Anda.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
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
      if (current?.document_id === deleteDocId) setCurrent(null);
      setDeleteDocId(null);
      await loadHistory();
      addToast('Dokumen CV telah dihapus.', 'info');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const facts = current?.extracted_facts || {};
  const skillsInfo = current?.skills_analysis || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analisis CV"
        subtitle="Unggah CV format PDF atau DOCX untuk mengekstrak fakta pengalaman dan mengukur kecocokan terhadap posisi target."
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="surface-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[var(--md-primary)]">
                    Fakta Eksplisit dari CV
                  </div>
                  <h3 className="font-display text-lg font-semibold m-0">
                    Informasi Kandidat Terekstrak
                  </h3>
                </div>
                {editingFacts ? (
                  <button type="button" onClick={handleSaveFacts} className="btn-primary text-xs">
                    <Save size={14} aria-hidden="true" />
                    <span>Simpan &amp; Sinkronkan</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setFactsDraft(facts);
                      setEditingFacts(true);
                    }}
                    className="btn-tonal text-xs"
                  >
                    <Edit3 size={14} aria-hidden="true" />
                    <span>Koreksi Data</span>
                  </button>
                )}
              </div>

              {editingFacts && factsDraft ? (
                <div className="space-y-3.5">
                  <div>
                    <label htmlFor="fact-name" className="field-label">
                      Nama Lengkap
                    </label>
                    <input
                      id="fact-name"
                      className="input-field"
                      value={factsDraft.name || ''}
                      onChange={(e) => setFactsDraft({ ...factsDraft, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="fact-skills" className="field-label">
                      Keahlian Teknis (pisahkan dengan koma)
                    </label>
                    <input
                      id="fact-skills"
                      className="input-field"
                      value={(factsDraft.technicalSkills || []).join(', ')}
                      onChange={(e) =>
                        setFactsDraft({
                          ...factsDraft,
                          technicalSkills: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label htmlFor="fact-summary" className="field-label">
                      Ringkasan Karier
                    </label>
                    <textarea
                      id="fact-summary"
                      rows={3}
                      className="input-field"
                      value={factsDraft.summary || ''}
                      onChange={(e) => setFactsDraft({ ...factsDraft, summary: e.target.value })}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-sm text-[var(--text-secondary)]">
                  <div>
                    <strong className="text-[var(--text-primary)]">Nama / Kontak:</strong>{' '}
                    {facts.name || '-'} {facts.email ? `(${facts.email})` : ''}{' '}
                    {facts.phone ? `/ ${facts.phone}` : ''}
                  </div>
                  <div>
                    <strong className="text-[var(--text-primary)]">Ringkasan:</strong>{' '}
                    {facts.summary || '-'}
                  </div>
                  <div>
                    <strong className="text-[var(--text-primary)]">Pendidikan:</strong>{' '}
                    {(facts.education || []).join(' | ') || 'Belum tertulis'}
                  </div>
                  <div>
                    <strong className="text-[var(--text-primary)]">Pengalaman:</strong>{' '}
                    {(facts.experience || []).join(' / ') || 'Belum tertulis'}
                  </div>
                  <div>
                    <strong className="text-[var(--text-primary)] block mb-1.5">
                      Keahlian Teknis:
                    </strong>
                    <div className="flex flex-wrap gap-1.5">
                      {(facts.technicalSkills || []).length > 0 ? (
                        facts.technicalSkills.map((sk, i) => (
                          <span
                            key={i}
                            className="px-3 py-1 rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] text-xs font-medium"
                          >
                            {sk}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">Belum terdeteksi</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <strong className="text-[var(--text-primary)]">Proyek &amp; Sertifikasi:</strong>{' '}
                    {[...(facts.projects || []), ...(facts.certifications || [])].join(' / ') ||
                      'Belum tertulis'}
                  </div>
                  <div>
                    <strong className="text-[var(--text-primary)]">Bahasa:</strong>{' '}
                    {(facts.languages || []).join(', ') || '-'}
                  </div>
                </div>
              )}

              {(previewText || current.previewText) && (
                <details className="pt-3 border-t border-[var(--card-border)] text-xs">
                  <summary className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5 py-2">
                    <FileText size={15} aria-hidden="true" />
                    <span>Lihat pratinjau teks CV asli</span>
                  </summary>
                  <pre className="mt-2 p-4 rounded-2xl bg-[var(--md-surface-container)] text-xs text-[var(--text-secondary)] whitespace-pre-wrap max-h-44 overflow-y-auto font-mono-num">
                    {previewText || current.previewText}
                  </pre>
                </details>
              )}
            </section>

            <section className="surface-card p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-xs font-semibold text-[var(--md-tertiary)]">
                  Evaluasi &amp; Saran Perbaikan
                </div>
                <h3 className="font-display text-lg font-semibold m-0">
                  Kesesuaian Kualifikasi
                </h3>
              </div>

              <div className="space-y-2.5 text-sm text-[var(--text-secondary)] bg-[var(--md-surface-container)] p-4 rounded-2xl">
                <div>
                  <strong className="text-[var(--text-primary)]">Keahlian:</strong>{' '}
                  {skillsInfo.skillsMatchExplanation || '-'}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">Pengalaman:</strong>{' '}
                  {skillsInfo.experienceMatchExplanation || '-'}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">Pendidikan:</strong>{' '}
                  {skillsInfo.educationMatchExplanation || '-'}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[var(--md-warning)] mb-2 flex items-center gap-1.5">
                  <AlertCircle size={15} aria-hidden="true" />
                  <span>Informasi atau Kualifikasi yang Belum Tercantum</span>
                </div>
                <ul className="pl-5 m-0 space-y-1.5 text-sm text-[var(--text-secondary)]">
                  {(current.missing_qualifications || []).length > 0 ? (
                    current.missing_qualifications.map((m, i) => <li key={i}>{m}</li>)
                  ) : (
                    <li>Seluruh informasi inti telah tercantum dengan jelas.</li>
                  )}
                </ul>
              </div>

              <div>
                <div className="text-xs font-semibold text-[var(--md-primary)] mb-2">
                  Langkah Perbaikan CV
                </div>
                <ul className="pl-5 m-0 space-y-1.5 text-sm text-[var(--text-secondary)]">
                  {(current.recommendations || []).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        </div>
      )}

      {analyses.length > 1 && (
        <section className="surface-card p-5 space-y-3">
          <h2 className="text-sm font-semibold m-0">Riwayat Analisis CV Sebelumnya</h2>
          <div className="flex flex-wrap gap-2">
            {analyses.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  haptics.tap();
                  setCurrent(item);
                  setPreviewText(item.previewText || '');
                  setEditingFacts(false);
                }}
                aria-pressed={current?.id === item.id}
                className="chip"
              >
                {item.file_name || 'CV'} / {item.target_position} ({item.match_score}%)
              </button>
            ))}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deleteDocId)}
        title="Hapus dokumen CV?"
        description="Dokumen CV beserta hasil analisis terkait akan dihapus permanen dari akun Anda."
        confirmLabel="Hapus Dokumen"
        onConfirm={handleDeleteDoc}
        onCancel={() => setDeleteDocId(null)}
      />
    </div>
  );
}
