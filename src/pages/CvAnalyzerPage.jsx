import React, { useState, useEffect } from 'react';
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
import { PageHeader, ScoreRing } from '../components/common/UIPrimitives';
import ConfirmDialog from '../components/common/ConfirmDialog';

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
    setSelectedFile(file);
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      addToast('Pilih file CV terlebih dahulu sebelum memulai analisis.', 'info');
      return;
    }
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
          className={`rounded-xl border-2 border-dashed p-6 sm:p-10 text-center transition-colors ${
            dragActive
              ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-page)]'
          }`}
        >
          <div
            className="w-12 h-12 rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)] flex items-center justify-center mx-auto mb-3"
            aria-hidden="true"
          >
            <UploadCloud size={24} />
          </div>
          <div className="text-base font-semibold text-[var(--text-primary)] break-all">
            {selectedFile ? selectedFile.name : 'Tarik file CV ke area ini'}
          </div>
          <label
            htmlFor="cv-file-input"
            className="inline-flex items-center justify-center min-h-[44px] px-3 mt-1 text-sm font-semibold text-[var(--color-primary)] hover:underline"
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
              <div className="h-2 rounded-full bg-[var(--border-subtle)] overflow-hidden">
                <div
                  className="h-full bg-[var(--color-primary)] transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <div className="font-mono-num text-xs text-[var(--color-primary)] font-medium mt-1.5">
                Memproses dokumen ({uploadProgress}%)...
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex-1 max-w-md">
            <label
              htmlFor="cv-target-position"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Target Posisi untuk Pencocokan
            </label>
            <select
              id="cv-target-position"
              className="input-field"
              value={targetPosition}
              onChange={(e) => setTargetPosition(e.target.value)}
            >
              {JOB_POSITION_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.positions.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="btn-primary w-full sm:w-auto"
            disabled={processing || !selectedFile}
          >
            {processing ? (
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <FileSearch size={16} aria-hidden="true" />
            )}
            <span>{processing ? 'Menganalisis CV...' : 'Mulai Analisis CV'}</span>
          </button>
        </div>
      </form>

      {current && (
        <div className="space-y-6">
          <section className="surface-card p-5 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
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
                    onClick={() => setDeleteDocId(current.document_id)}
                    className="btn-secondary text-xs text-[var(--color-danger)] px-3"
                    aria-label="Hapus dokumen CV ini"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    <span className="sm:hidden">Hapus</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-4 flex flex-col items-center justify-center p-5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)]">
                <ScoreRing
                  score={current.match_score}
                  size={132}
                  strokeWidth={10}
                  subtitle="Kecocokan"
                  color="var(--color-primary)"
                />
              </div>

              <div className="md:col-span-8 space-y-3">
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
                      className="flex items-start gap-2 text-xs text-[var(--text-primary)] bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)] p-3 rounded-lg"
                    >
                      <CheckCircle2
                        size={15}
                        className="text-[var(--color-primary)] shrink-0 mt-0.5"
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
                  <div className="text-xs font-semibold text-[var(--color-primary)]">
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
                      setFactsDraft(facts);
                      setEditingFacts(true);
                    }}
                    className="btn-secondary text-xs"
                  >
                    <Edit3 size={14} aria-hidden="true" />
                    <span>Koreksi Data</span>
                  </button>
                )}
              </div>

              {editingFacts && factsDraft ? (
                <div className="space-y-3.5">
                  <div>
                    <label htmlFor="fact-name" className="text-xs font-semibold block mb-1">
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
                    <label htmlFor="fact-skills" className="text-xs font-semibold block mb-1">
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
                    <label htmlFor="fact-summary" className="text-xs font-semibold block mb-1">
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
                            className="px-2.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-medium"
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
                <details className="pt-3 border-t border-[var(--border-subtle)] text-xs">
                  <summary className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5 py-1">
                    <FileText size={14} aria-hidden="true" />
                    <span>Lihat pratinjau teks CV asli</span>
                  </summary>
                  <pre className="mt-2 p-3.5 rounded-lg bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] whitespace-pre-wrap max-h-44 overflow-y-auto font-mono-num">
                    {previewText || current.previewText}
                  </pre>
                </details>
              )}
            </section>

            <section className="surface-card p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-xs font-semibold text-[var(--color-accent)]">
                  Evaluasi &amp; Saran Perbaikan
                </div>
                <h3 className="font-display text-lg font-semibold m-0">
                  Kesesuaian Kualifikasi
                </h3>
              </div>

              <div className="space-y-2.5 text-sm text-[var(--text-secondary)] bg-[var(--bg-page)] border border-[var(--border-subtle)] p-4 rounded-xl">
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
                <div className="text-xs font-semibold text-[var(--color-warning)] mb-2 flex items-center gap-1.5">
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
                <div className="text-xs font-semibold text-[var(--color-primary)] mb-2">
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
                  setCurrent(item);
                  setPreviewText(item.previewText || '');
                  setEditingFacts(false);
                }}
                aria-pressed={current?.id === item.id}
                className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  current?.id === item.id
                    ? 'bg-[var(--color-primary)] text-[var(--text-on-primary)] border-[var(--color-primary)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]'
                }`}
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
