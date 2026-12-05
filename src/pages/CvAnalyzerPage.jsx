import React, { useState, useEffect } from 'react';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Download,
  Sparkles,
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
      // ignore initial empty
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
      addToast('Pilih file CV terlebih dahulu.', 'info');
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
      addToast('Analisis CV selesai!', 'success');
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
      addToast('Informasi CV berhasil dikonfirmasi dan disinkronkan ke profil Anda.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDownloadCvReport = () => {
    if (!current) return;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('DEVINTERVIEW AI — LAPORAN ANALISIS CV', 15, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(`Target Posisi: ${current.target_position} | Skor Kecocokan: ${current.match_score}/100`, 15, 26);

    const summaryLines = doc.splitTextToSize(`Ringkasan AI: ${current.ai_explanation || '-'}`, 180);
    doc.text(summaryLines, 15, 35);

    let y = 38 + summaryLines.length * 4.5;
    doc.setFont('helvetica', 'bold');
    doc.text('Kekuatan Utama:', 15, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    for (const s of current.strengths || []) {
      const l = doc.splitTextToSize(`• ${s}`, 178);
      doc.text(l, 17, y);
      y += l.length * 4.5;
    }

    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.text('Rekomendasi Perbaikan CV:', 15, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    for (const r of current.recommendations || []) {
      const l = doc.splitTextToSize(`• ${r}`, 178);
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
      addToast('Dokumen CV berhasil dihapus.', 'info');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const facts = current?.extracted_facts || {};
  const skillsInfo = current?.skills_analysis || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI CV Analyzer"
        subtitle="Dapatkan analisis mendalam pada CV Anda dengan kecerdasan buatan."
      />

      {/* Drag & Drop Card (Matching Screen 3) */}
      <form onSubmit={handleAnalyze} className="enterprise-card p-6 sm:p-8 space-y-5">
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
          className={`rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors ${
            dragActive ? 'border-[#2563eb] bg-blue-50/70' : 'border-blue-200 bg-[#f8fbff]'
          }`}
        >
          <div className="w-14 h-14 rounded-2xl bg-blue-100 text-[#2563eb] flex items-center justify-center mx-auto mb-3">
            <UploadCloud size={28} />
          </div>
          <div className="text-base font-bold text-[#0f172a]">
            {selectedFile ? selectedFile.name : 'Drag & drop file CV di sini'}
          </div>
          <label className="inline-block mt-1 text-sm font-semibold text-[#2563eb] hover:underline cursor-pointer">
            atau klik untuk memilih file
            <input
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => validateAndPickFile(e.target.files?.[0])}
              className="hidden"
            />
          </label>
          <div className="text-xs text-slate-400 mt-1.5">Format: PDF, DOCX (Max 5MB)</div>

          {uploadProgress > 0 && (
            <div className="max-w-xs mx-auto mt-4">
              <div className="h-2 rounded-full bg-blue-100 overflow-hidden">
                <div
                  className="h-full bg-[#2563eb] transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <div className="text-[11px] text-[#2563eb] font-semibold mt-1">
                Memproses dokumen ({uploadProgress}%)...
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex-1 max-w-md">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Target Posisi untuk Pencocokan CV
            </label>
            <select
              className="input-field"
              value={targetPosition}
              onChange={(e) => setTargetPosition(e.target.value)}
            >
              {JOB_POSITION_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.positions.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <button type="submit" className="btn-primary px-6 py-2.5" disabled={processing || !selectedFile}>
            {processing ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            <span>{processing ? 'Menganalisis CV...' : 'Analisis CV Sekarang'}</span>
          </button>
        </div>
      </form>

      {/* Hasil Analisis CV (Matching Screen 3) */}
      {current && (
        <div className="space-y-6">
          <div className="enterprise-card p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-extrabold m-0">Hasil Analisis CV</h2>
                <p className="text-xs text-slate-500 mt-0.5 m-0">
                  {current.file_name || 'Dokumen CV'} • Target Posisi: <strong>{current.target_position}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={handleDownloadCvReport} className="btn-primary text-xs">
                  <Download size={15} />
                  <span>Download Laporan</span>
                </button>
                {current.document_id && (
                  <button
                    type="button"
                    onClick={() => setDeleteDocId(current.document_id)}
                    className="btn-secondary text-xs text-rose-600"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-4 flex flex-col items-center justify-center p-4 rounded-2xl bg-emerald-50/50 border border-emerald-100">
                <ScoreRing score={current.match_score} size={132} strokeWidth={11} subtitle="Kecocokan" color="#10b981" />
              </div>

              <div className="md:col-span-8 space-y-3">
                <h3 className="text-sm font-bold m-0">Ringkasan Analisis AI</h3>
                <p className="text-xs text-slate-600 leading-relaxed m-0">{current.ai_explanation}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {(current.strengths || []).slice(0, 4).map((st, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 p-2.5 rounded-xl">
                      <CheckCircle2 size={15} className="text-emerald-500 shrink-0 mt-0.5" />
                      <span>{st}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Explicit Separation: Fakta Terekstrak dari CV vs Interpretasi AI */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="enterprise-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase text-emerald-600">Fakta Eksplisit dari CV</span>
                  <h3 className="text-base font-bold m-0">Informasi Kandidat Terekstrak</h3>
                </div>
                {editingFacts ? (
                  <button type="button" onClick={handleSaveFacts} className="btn-primary text-xs px-3 py-1.5">
                    <Save size={14} />
                    <span>Simpan &amp; Sinkronkan</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setFactsDraft(facts);
                      setEditingFacts(true);
                    }}
                    className="btn-secondary text-xs px-3 py-1.5"
                  >
                    <Edit3 size={14} />
                    <span>Koreksi Data</span>
                  </button>
                )}
              </div>

              {editingFacts && factsDraft ? (
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="font-semibold block mb-1">Nama Lengkap</label>
                    <input
                      className="input-field"
                      value={factsDraft.name || ''}
                      onChange={(e) => setFactsDraft({ ...factsDraft, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Keahlian Teknis (koma)</label>
                    <input
                      className="input-field"
                      value={(factsDraft.technicalSkills || []).join(', ')}
                      onChange={(e) =>
                        setFactsDraft({
                          ...factsDraft,
                          technicalSkills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Ringkasan Karier</label>
                    <textarea
                      rows={3}
                      className="input-field"
                      value={factsDraft.summary || ''}
                      onChange={(e) => setFactsDraft({ ...factsDraft, summary: e.target.value })}
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs text-slate-600">
                  <div><strong>Nama / Kontak:</strong> {facts.name || '-'} {facts.email ? `(${facts.email})` : ''} {facts.phone ? `• ${facts.phone}` : ''}</div>
                  <div><strong>Ringkasan:</strong> {facts.summary || '-'}</div>
                  <div><strong>Pendidikan:</strong> {(facts.education || []).join(' | ') || 'Belum tertulis'}</div>
                  <div><strong>Pengalaman:</strong> {(facts.experience || []).join(' • ') || 'Belum tertulis'}</div>
                  <div>
                    <strong>Technical Skills:</strong>{' '}
                    <span className="inline-flex flex-wrap gap-1 mt-1">
                      {(facts.technicalSkills || []).map((sk, i) => (
                        <span key={i} className="px-2 py-0.5 rounded-md bg-blue-50 text-[#2563eb] font-semibold">{sk}</span>
                      ))}
                    </span>
                  </div>
                  <div><strong>Proyek &amp; Sertifikasi:</strong> {[...(facts.projects || []), ...(facts.certifications || [])].join(' • ') || 'Belum tertulis'}</div>
                  <div><strong>Bahasa:</strong> {(facts.languages || []).join(', ') || '-'}</div>
                </div>
              )}

              {(previewText || current.previewText) && (
                <details className="pt-2 border-t border-slate-100 text-xs">
                  <summary className="font-semibold text-slate-700 cursor-pointer flex items-center gap-1.5">
                    <FileText size={14} />
                    <span>Pratinjau Teks CV Asli</span>
                  </summary>
                  <pre className="mt-2 p-3 rounded-xl bg-slate-50 text-[11px] text-slate-600 whitespace-pre-wrap max-h-40 overflow-y-auto">
                    {previewText || current.previewText}
                  </pre>
                </details>
              )}
            </div>

            <div className="enterprise-card p-6 space-y-4">
              <div>
                <span className="text-[11px] font-bold uppercase text-[#2563eb]">Evaluasi &amp; Rekomendasi AI</span>
                <h3 className="text-base font-bold m-0">Analisis Kualifikasi &amp; Saran Perbaikan</h3>
              </div>

              <div className="space-y-2 text-xs text-slate-600 bg-slate-50 p-3.5 rounded-xl">
                <div><strong>Analisis Keahlian:</strong> {skillsInfo.skillsMatchExplanation || '-'}</div>
                <div><strong>Analisis Pengalaman:</strong> {skillsInfo.experienceMatchExplanation || '-'}</div>
                <div><strong>Analisis Pendidikan:</strong> {skillsInfo.educationMatchExplanation || '-'}</div>
              </div>

              <div>
                <div className="text-xs font-bold text-amber-600 mb-1.5 flex items-center gap-1.5">
                  <AlertCircle size={14} />
                  <span>Informasi / Kualifikasi yang Belum Tersedia</span>
                </div>
                <ul className="pl-5 m-0 space-y-1 text-xs text-slate-600">
                  {(current.missing_qualifications || []).length > 0
                    ? current.missing_qualifications.map((m, i) => <li key={i}>{m}</li>)
                    : <li>Seluruh informasi inti telah tercantum dengan baik.</li>}
                </ul>
              </div>

              <div>
                <div className="text-xs font-bold text-[#2563eb] mb-1.5">Rekomendasi Peningkatan CV</div>
                <ul className="pl-5 m-0 space-y-1 text-xs text-slate-600">
                  {(current.recommendations || []).map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {analyses.length > 1 && (
        <div className="enterprise-card p-5 space-y-3">
          <div className="text-sm font-bold">Riwayat Analisis CV Sebelumnya</div>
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
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  current?.id === item.id
                    ? 'bg-[#2563eb] text-white border-[#2563eb]'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {item.file_name || 'CV'} — {item.target_position} ({item.match_score}%)
              </button>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteDocId)}
        title="Hapus Dokumen CV?"
        description="Dokumen CV dan hasil analisis terkait akan dihapus permanen."
        confirmLabel="Hapus"
        onConfirm={handleDeleteDoc}
        onCancel={() => setDeleteDocId(null)}
      />
    </div>
  );
}
