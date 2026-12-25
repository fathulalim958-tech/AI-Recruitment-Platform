import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Download,
  UserCheck,
  Sparkles,
  FileText,
  Save,
  Loader2,
  Mail,
  Phone,
  MapPin,
  Globe,
  Link2,
  Code2,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { PageHeader } from '../components/common/UIPrimitives';
import haptics from '../utils/haptics';

const EMPTY_EXP = () => ({ id: `${Date.now()}_${Math.random()}`, role: '', company: '', period: '', description: '' });
const EMPTY_EDU = () => ({ id: `${Date.now()}_${Math.random()}`, school: '', degree: '', period: '', note: '' });
const EMPTY_PROJ = () => ({ id: `${Date.now()}_${Math.random()}`, name: '', subtitle: '', description: '' });

function buildCvPdf(cv, template) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const isModern = template === 'modern';
  const accent = isModern ? [26, 86, 219] : [17, 24, 39];

  const ensureSpace = (needed = 14) => {
    if (y + needed > pageHeight - 16) {
      doc.addPage();
      y = margin;
    }
  };

  if (isModern) {
    doc.setFillColor(accent[0], accent[1], accent[2]);
    doc.rect(0, 0, pageWidth, 4, 'F');
    y = 17;
  }

  // Name & Headline
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(17, 24, 39);
  doc.text(cv.fullName || 'Nama Lengkap', margin, y);
  y += 6.5;

  if (cv.headline) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(accent[0], accent[1], accent[2]);
    doc.text(cv.headline, margin, y);
    y += 5.5;
  }

  // Contact line
  const contacts = [cv.email, cv.phone, cv.address].filter(Boolean).join('  |  ');
  const links = [cv.linkedinUrl, cv.githubUrl, cv.portfolioUrl].filter(Boolean).join('  |  ');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 99);
  if (contacts) {
    const cLines = doc.splitTextToSize(contacts, contentWidth);
    doc.text(cLines, margin, y);
    y += cLines.length * 4;
  }
  if (links) {
    const lLines = doc.splitTextToSize(links, contentWidth);
    doc.text(lLines, margin, y);
    y += lLines.length * 4;
  }

  y += 2;
  doc.setDrawColor(accent[0], accent[1], accent[2]);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  const addSectionTitle = (title) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(accent[0], accent[1], accent[2]);
    doc.text(title.toUpperCase(), margin, y);
    y += 2;
    doc.setDrawColor(215, 223, 236);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  };

  // Summary
  if (cv.summary.trim()) {
    addSectionTitle('Ringkasan Profesional');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(31, 41, 55);
    const lines = doc.splitTextToSize(cv.summary.trim(), contentWidth);
    ensureSpace(lines.length * 4.5 + 3);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 4;
  }

  // Experience
  const validExp = cv.experiences.filter((e) => e.role.trim() || e.company.trim());
  if (validExp.length > 0) {
    addSectionTitle('Pengalaman Kerja');
    for (const exp of validExp) {
      ensureSpace(18);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(17, 24, 39);
      const header = [exp.role, exp.company].filter(Boolean).join(' — ');
      doc.text(header, margin, y);
      if (exp.period) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text(exp.period, pageWidth - margin, y, { align: 'right' });
      }
      y += 4.8;

      if (exp.description.trim()) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(55, 65, 81);
        const bullets = exp.description
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        for (const b of bullets) {
          const lineText = b.startsWith('-') || b.startsWith('•') ? b : `• ${b}`;
          const wrapped = doc.splitTextToSize(lineText, contentWidth - 2);
          ensureSpace(wrapped.length * 4.2 + 2);
          doc.text(wrapped, margin + 2, y);
          y += wrapped.length * 4.2 + 1;
        }
      }
      y += 3;
    }
  }

  // Education
  const validEdu = cv.educations.filter((e) => e.school.trim() || e.degree.trim());
  if (validEdu.length > 0) {
    addSectionTitle('Pendidikan');
    for (const edu of validEdu) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(17, 24, 39);
      doc.text(edu.school || '-', margin, y);
      if (edu.period) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text(edu.period, pageWidth - margin, y, { align: 'right' });
      }
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(55, 65, 81);
      const sub = [edu.degree, edu.note].filter(Boolean).join(' · ');
      if (sub) {
        const wrapped = doc.splitTextToSize(sub, contentWidth);
        doc.text(wrapped, margin, y);
        y += wrapped.length * 4.2;
      }
      y += 2.5;
    }
  }

  // Projects & Certifications
  const validProj = cv.projects.filter((p) => p.name.trim());
  if (validProj.length > 0) {
    addSectionTitle('Proyek & Sertifikasi');
    for (const p of validProj) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(17, 24, 39);
      doc.text([p.name, p.subtitle].filter(Boolean).join(' — '), margin, y);
      y += 4.5;
      if (p.description.trim()) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(55, 65, 81);
        const wrapped = doc.splitTextToSize(p.description.trim(), contentWidth);
        ensureSpace(wrapped.length * 4.2 + 2);
        doc.text(wrapped, margin, y);
        y += wrapped.length * 4.2 + 2.5;
      }
    }
  }

  // Skills & Languages
  const techList = cv.technicalSkills.split(',').map((s) => s.trim()).filter(Boolean);
  const softList = cv.softSkills.split(',').map((s) => s.trim()).filter(Boolean);
  const langList = cv.languages.split(',').map((s) => s.trim()).filter(Boolean);
  if (techList.length || softList.length || langList.length) {
    addSectionTitle('Keahlian & Bahasa');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(31, 41, 55);
    if (techList.length) {
      const l = doc.splitTextToSize(`Keahlian Teknis: ${techList.join(', ')}`, contentWidth);
      ensureSpace(l.length * 4.2 + 2);
      doc.text(l, margin, y);
      y += l.length * 4.2 + 1.5;
    }
    if (softList.length) {
      const l = doc.splitTextToSize(`Soft Skills: ${softList.join(', ')}`, contentWidth);
      ensureSpace(l.length * 4.2 + 2);
      doc.text(l, margin, y);
      y += l.length * 4.2 + 1.5;
    }
    if (langList.length) {
      const l = doc.splitTextToSize(`Bahasa: ${langList.join(', ')}`, contentWidth);
      ensureSpace(l.length * 4.2 + 2);
      doc.text(l, margin, y);
      y += l.length * 4.2 + 1.5;
    }
  }

  return doc;
}

export default function CvBuilderPage({ onNavigate }) {
  const { candidateProfile, addToast, refreshMe } = useApp();
  const [template, setTemplate] = useState('modern');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingToAnalyzer, setUploadingToAnalyzer] = useState(false);

  const [cv, setCv] = useState({
    fullName: candidateProfile?.full_name || '',
    headline: candidateProfile?.target_position || '',
    email: candidateProfile?.email || '',
    phone: candidateProfile?.phone || '',
    address: candidateProfile?.address || '',
    linkedinUrl: candidateProfile?.linkedin_url || '',
    githubUrl: candidateProfile?.github_url || '',
    portfolioUrl: candidateProfile?.portfolio_url || '',
    summary: '',
    technicalSkills: candidateProfile?.skills || '',
    softSkills: 'Komunikasi, Pemecahan Masalah, Kolaborasi Tim',
    languages: 'Bahasa Indonesia (Aktif), Bahasa Inggris (Menengah)',
    experiences: [EMPTY_EXP()],
    educations: [EMPTY_EDU()],
    projects: [EMPTY_PROJ()],
  });

  const fillFromProfile = async (silent = false) => {
    try {
      const data = await api.getCandidateProfile();
      const p = data?.profile;
      if (!p) return;

      const parsedExp = p.work_experience
        ? p.work_experience
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line, i) => ({
              id: `exp_${i}_${Date.now()}`,
              role: line,
              company: '',
              period: '',
              description: '',
            }))
        : [EMPTY_EXP()];

      const parsedEdu = p.education
        ? p.education
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line, i) => ({
              id: `edu_${i}_${Date.now()}`,
              school: line,
              degree: '',
              period: '',
              note: '',
            }))
        : [EMPTY_EDU()];

      const parsedCerts = p.certifications
        ? p.certifications
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line, i) => ({
              id: `proj_${i}_${Date.now()}`,
              name: line,
              subtitle: 'Sertifikasi',
              description: '',
            }))
        : [EMPTY_PROJ()];

      setCv((prev) => ({
        ...prev,
        fullName: p.full_name || prev.fullName,
        headline: p.target_position || prev.headline,
        email: p.email || prev.email,
        phone: p.phone || prev.phone,
        address: p.address || prev.address,
        linkedinUrl: p.linkedin_url || prev.linkedinUrl,
        githubUrl: p.github_url || prev.githubUrl,
        portfolioUrl: p.portfolio_url || prev.portfolioUrl,
        technicalSkills: p.skills || prev.technicalSkills,
        experiences: parsedExp.length > 0 ? parsedExp : [EMPTY_EXP()],
        educations: parsedEdu.length > 0 ? parsedEdu : [EMPTY_EDU()],
        projects: parsedCerts.length > 0 ? parsedCerts : [EMPTY_PROJ()],
      }));

      if (!silent) addToast('Data CV berhasil diisi dari profil Anda.', 'success');
    } catch {
      if (!silent) addToast('Gagal memuat data profil.', 'error');
    }
  };

  useEffect(() => {
    fillFromProfile(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateListItem = (listKey, id, field, value) => {
    setCv((prev) => ({
      ...prev,
      [listKey]: prev[listKey].map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    }));
  };

  const addListItem = (listKey, factory) => {
    haptics.tap();
    setCv((prev) => ({ ...prev, [listKey]: [...prev[listKey], factory()] }));
  };

  const removeListItem = (listKey, id) => {
    haptics.tap();
    setCv((prev) => {
      const next = prev[listKey].filter((item) => item.id !== id);
      return { ...prev, [listKey]: next.length > 0 ? next : [listKey === 'experiences' ? EMPTY_EXP() : listKey === 'educations' ? EMPTY_EDU() : EMPTY_PROJ()] };
    });
  };

  const handleDownloadPdf = () => {
    if (!cv.fullName.trim()) {
      addToast('Isi nama lengkap terlebih dahulu sebelum mengunduh CV.', 'info');
      return;
    }
    haptics.confirm();
    const doc = buildCvPdf(cv, template);
    const safeName = cv.fullName.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    doc.save(`CV-${safeName}.pdf`);
    addToast('File CV PDF berhasil diunduh.', 'success');
  };

  const handleSyncToProfile = async () => {
    if (!cv.fullName.trim()) {
      addToast('Nama lengkap wajib diisi.', 'error');
      return;
    }
    haptics.confirm();
    try {
      setSavingProfile(true);
      const expText = cv.experiences
        .filter((e) => e.role.trim() || e.company.trim())
        .map((e) => [e.role, e.company, e.period].filter(Boolean).join(' - '))
        .join('\n');
      const eduText = cv.educations
        .filter((e) => e.school.trim() || e.degree.trim())
        .map((e) => [e.school, e.degree, e.period].filter(Boolean).join(' - '))
        .join('\n');
      const certText = cv.projects
        .filter((p) => p.name.trim())
        .map((p) => [p.name, p.subtitle].filter(Boolean).join(' - '))
        .join('\n');

      await api.updateCandidateProfile({
        fullName: cv.fullName.trim(),
        phone: cv.phone.trim(),
        address: cv.address.trim(),
        education: eduText,
        skills: cv.technicalSkills.trim(),
        workExperience: expText,
        certifications: certText,
        portfolioUrl: cv.portfolioUrl.trim(),
        linkedinUrl: cv.linkedinUrl.trim(),
        githubUrl: cv.githubUrl.trim(),
        targetPosition: cv.headline.trim(),
      });
      await refreshMe();
      addToast('Data CV berhasil disinkronkan ke Profil Kandidat.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveAndAnalyze = async () => {
    if (!cv.fullName.trim()) {
      addToast('Isi nama lengkap terlebih dahulu.', 'info');
      return;
    }
    haptics.confirm();
    try {
      setUploadingToAnalyzer(true);
      const doc = buildCvPdf(cv, template);
      const pdfBlob = doc.output('blob');
      const safeName = cv.fullName.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
      const file = new File([pdfBlob], `CV-${safeName}.pdf`, { type: 'application/pdf' });
      const uploaded = await api.uploadCv(file);
      await api.analyzeCv({
        documentId: uploaded.document.id,
        targetPosition: cv.headline.trim() || 'Profesional Umum',
      });
      addToast('CV PDF berhasil dibuat & dianalisis oleh AI!', 'success');
      if (onNavigate) onNavigate('cv-analyzer');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setUploadingToAnalyzer(false);
    }
  };

  const techChips = cv.technicalSkills.split(',').map((s) => s.trim()).filter(Boolean);
  const softChips = cv.softSkills.split(',').map((s) => s.trim()).filter(Boolean);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Buat CV"
        subtitle="Susun CV profesional ramah ATS secara instan, pratinjau langsung, lalu unduh sebagai PDF atau analisis dengan AI."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => fillFromProfile(false)} className="btn-tonal text-xs">
              <UserCheck size={15} aria-hidden="true" />
              <span>Isi dari Profil</span>
            </button>
            <button
              type="button"
              onClick={handleSyncToProfile}
              disabled={savingProfile}
              className="btn-secondary text-xs"
            >
              {savingProfile ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} aria-hidden="true" />}
              <span>Simpan ke Profil</span>
            </button>
            <button type="button" onClick={handleDownloadPdf} className="btn-primary text-xs">
              <Download size={15} aria-hidden="true" />
              <span>Unduh PDF</span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Form Editor */}
        <div className="xl:col-span-7 space-y-5">
          {/* Template Switcher */}
          <div className="surface-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">Gaya Template CV</div>
              <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                Kedua template menghasilkan PDF teks murni yang mudah dibaca sistem ATS.
              </p>
            </div>
            <div className="inline-flex gap-1.5 p-1 rounded-full bg-[var(--md-surface-container)] border border-[var(--card-border)] shrink-0">
              {[
                { id: 'modern', label: 'Modern Biru' },
                { id: 'classic', label: 'ATS Klasik' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setTemplate(t.id);
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold border-0 cursor-pointer transition-colors ${
                    template === t.id
                      ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                      : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* 1. Informasi Pribadi */}
          <div className="surface-card p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-semibold m-0 pb-3 border-b border-[var(--card-border)]">
              1. Informasi Pribadi &amp; Kontak
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cv-fullname" className="field-label">Nama Lengkap *</label>
                <input
                  id="cv-fullname"
                  className="input-field"
                  value={cv.fullName}
                  onChange={(e) => setCv((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="Contoh: Andi Pratama"
                />
              </div>
              <div>
                <label htmlFor="cv-headline" className="field-label">Target Posisi / Headline</label>
                <input
                  id="cv-headline"
                  className="input-field"
                  value={cv.headline}
                  onChange={(e) => setCv((p) => ({ ...p, headline: e.target.value }))}
                  placeholder="Contoh: Frontend Developer"
                />
              </div>
              <div>
                <label htmlFor="cv-email" className="field-label">Email</label>
                <input
                  id="cv-email"
                  type="email"
                  className="input-field"
                  value={cv.email}
                  onChange={(e) => setCv((p) => ({ ...p, email: e.target.value }))}
                  placeholder="nama@email.com"
                />
              </div>
              <div>
                <label htmlFor="cv-phone" className="field-label">Nomor Telepon</label>
                <input
                  id="cv-phone"
                  className="input-field"
                  value={cv.phone}
                  onChange={(e) => setCv((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="0812-xxxx-xxxx"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="cv-address" className="field-label">Domisili / Kota</label>
                <input
                  id="cv-address"
                  className="input-field"
                  value={cv.address}
                  onChange={(e) => setCv((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Jakarta Selatan, Indonesia"
                />
              </div>
              <div>
                <label htmlFor="cv-linkedin" className="field-label">LinkedIn</label>
                <input
                  id="cv-linkedin"
                  className="input-field"
                  value={cv.linkedinUrl}
                  onChange={(e) => setCv((p) => ({ ...p, linkedinUrl: e.target.value }))}
                  placeholder="linkedin.com/in/username"
                />
              </div>
              <div>
                <label htmlFor="cv-github" className="field-label">GitHub / Portofolio</label>
                <input
                  id="cv-github"
                  className="input-field"
                  value={cv.githubUrl}
                  onChange={(e) => setCv((p) => ({ ...p, githubUrl: e.target.value }))}
                  placeholder="github.com/username"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cv-summary" className="field-label">Ringkasan Profesional</label>
              <textarea
                id="cv-summary"
                rows={3}
                className="input-field"
                value={cv.summary}
                onChange={(e) => setCv((p) => ({ ...p, summary: e.target.value }))}
                placeholder="Ceritakan secara singkat latar belakang, keahlian utama, dan kontribusi yang Anda tawarkan..."
              />
            </div>
          </div>

          {/* 2. Pengalaman Kerja */}
          <div className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--card-border)]">
              <h2 className="font-display text-base font-semibold m-0">2. Pengalaman Kerja</h2>
              <button
                type="button"
                onClick={() => addListItem('experiences', EMPTY_EXP)}
                className="btn-tonal text-xs px-3 min-h-[34px]"
              >
                <Plus size={14} aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>

            <div className="space-y-4">
              {cv.experiences.map((exp, idx) => (
                <div key={exp.id} className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-muted)]">Pengalaman #{idx + 1}</span>
                    {cv.experiences.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeListItem('experiences', exp.id)}
                        className="icon-btn text-[var(--md-error)] w-8 h-8"
                        aria-label="Hapus pengalaman"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      className="input-field"
                      placeholder="Jabatan / Posisi"
                      value={exp.role}
                      onChange={(e) => updateListItem('experiences', exp.id, 'role', e.target.value)}
                    />
                    <input
                      className="input-field"
                      placeholder="Nama Perusahaan"
                      value={exp.company}
                      onChange={(e) => updateListItem('experiences', exp.id, 'company', e.target.value)}
                    />
                    <input
                      className="input-field"
                      placeholder="Periode (2023 - Sekarang)"
                      value={exp.period}
                      onChange={(e) => updateListItem('experiences', exp.id, 'period', e.target.value)}
                    />
                  </div>
                  <textarea
                    rows={3}
                    className="input-field"
                    placeholder="Tulis pencapaian atau tanggung jawab (1 baris per poin)..."
                    value={exp.description}
                    onChange={(e) => updateListItem('experiences', exp.id, 'description', e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 3. Pendidikan */}
          <div className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--card-border)]">
              <h2 className="font-display text-base font-semibold m-0">3. Pendidikan</h2>
              <button
                type="button"
                onClick={() => addListItem('educations', EMPTY_EDU)}
                className="btn-tonal text-xs px-3 min-h-[34px]"
              >
                <Plus size={14} aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>

            <div className="space-y-3">
              {cv.educations.map((edu, idx) => (
                <div key={edu.id} className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-muted)]">Pendidikan #{idx + 1}</span>
                    {cv.educations.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeListItem('educations', edu.id)}
                        className="icon-btn text-[var(--md-error)] w-8 h-8"
                        aria-label="Hapus pendidikan"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      className="input-field"
                      placeholder="Nama Universitas / Sekolah"
                      value={edu.school}
                      onChange={(e) => updateListItem('educations', edu.id, 'school', e.target.value)}
                    />
                    <input
                      className="input-field"
                      placeholder="Gelar & Jurusan (misal: S1 Teknik Informatika)"
                      value={edu.degree}
                      onChange={(e) => updateListItem('educations', edu.id, 'degree', e.target.value)}
                    />
                    <input
                      className="input-field"
                      placeholder="Tahun (2020 - 2024)"
                      value={edu.period}
                      onChange={(e) => updateListItem('educations', edu.id, 'period', e.target.value)}
                    />
                    <input
                      className="input-field"
                      placeholder="IPK / Prestasi (Opsional)"
                      value={edu.note}
                      onChange={(e) => updateListItem('educations', edu.id, 'note', e.target.value)}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Proyek & Sertifikasi */}
          <div className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--card-border)]">
              <h2 className="font-display text-base font-semibold m-0">4. Proyek &amp; Sertifikasi</h2>
              <button
                type="button"
                onClick={() => addListItem('projects', EMPTY_PROJ)}
                className="btn-tonal text-xs px-3 min-h-[34px]"
              >
                <Plus size={14} aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>

            <div className="space-y-3">
              {cv.projects.map((proj, idx) => (
                <div key={proj.id} className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-muted)]">Item #{idx + 1}</span>
                    {cv.projects.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeListItem('projects', proj.id)}
                        className="icon-btn text-[var(--md-error)] w-8 h-8"
                        aria-label="Hapus item"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      className="input-field"
                      placeholder="Nama Proyek / Sertifikasi"
                      value={proj.name}
                      onChange={(e) => updateListItem('projects', proj.id, 'name', e.target.value)}
                    />
                    <input
                      className="input-field"
                      placeholder="Peran / Penerbit / Tahun"
                      value={proj.subtitle}
                      onChange={(e) => updateListItem('projects', proj.id, 'subtitle', e.target.value)}
                    />
                  </div>
                  <textarea
                    rows={2}
                    className="input-field"
                    placeholder="Deskripsi singkat hasil atau teknologi yang digunakan..."
                    value={proj.description}
                    onChange={(e) => updateListItem('projects', proj.id, 'description', e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 5. Keahlian & Bahasa */}
          <div className="surface-card p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-semibold m-0 pb-3 border-b border-[var(--card-border)]">
              5. Keahlian &amp; Bahasa
            </h2>
            <div className="space-y-3">
              <div>
                <label htmlFor="cv-tech" className="field-label">Keahlian Teknis (pisahkan dengan koma)</label>
                <input
                  id="cv-tech"
                  className="input-field"
                  value={cv.technicalSkills}
                  onChange={(e) => setCv((p) => ({ ...p, technicalSkills: e.target.value }))}
                  placeholder="React, TypeScript, Node.js, PostgreSQL, Tailwind CSS"
                />
              </div>
              <div>
                <label htmlFor="cv-soft" className="field-label">Soft Skills (pisahkan dengan koma)</label>
                <input
                  id="cv-soft"
                  className="input-field"
                  value={cv.softSkills}
                  onChange={(e) => setCv((p) => ({ ...p, softSkills: e.target.value }))}
                  placeholder="Komunikasi, Kepemimpinan, Manajemen Waktu"
                />
              </div>
              <div>
                <label htmlFor="cv-lang" className="field-label">Bahasa (pisahkan dengan koma)</label>
                <input
                  id="cv-lang"
                  className="input-field"
                  value={cv.languages}
                  onChange={(e) => setCv((p) => ({ ...p, languages: e.target.value }))}
                  placeholder="Bahasa Indonesia (Aktif), Bahasa Inggris (Profesional)"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Sticky Live A4 CV Preview */}
        <div className="xl:col-span-5 xl:sticky xl:top-20 space-y-4">
          {(() => {
            const techCount = String(cv.technicalSkills || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean).length;
            const hasExpOrProj =
              cv.experiences.some((e) => e.role.trim() && e.description.trim()) ||
              cv.projects.some((p) => p.name.trim() && p.description.trim());
            const combinedDesc = [
              ...cv.experiences.map((e) => e.description || ''),
              ...cv.projects.map((p) => p.description || ''),
            ].join(' ');
            const hasMetrics = /\d/.test(combinedDesc);
            const hasEducation = cv.educations.some((e) => e.school.trim() && e.degree.trim());

            const atsChecks = [
              {
                label: 'Nama, email & HP lengkap',
                ok: Boolean(cv.fullName.trim() && cv.email.trim() && cv.phone.trim()),
              },
              {
                label: 'Ringkasan profesional (≥ 40 karakter)',
                ok: String(cv.summary || '').trim().length >= 40,
              },
              {
                label: `Minimal 5 skill teknis (${techCount}/5)`,
                ok: techCount >= 5,
              },
              {
                label: 'Pengalaman atau proyek terisi',
                ok: hasExpOrProj,
              },
              {
                label: 'Mencantumkan angka / metrik dampak',
                ok: hasMetrics,
              },
              {
                label: 'Riwayat pendidikan lengkap',
                ok: hasEducation,
              },
            ];
            const passedCount = atsChecks.filter((c) => c.ok).length;
            const atsScore = Math.round((passedCount / atsChecks.length) * 100);

            return (
              <div className="surface-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      Checklist Kesiapan ATS
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {passedCount}/{atsChecks.length} kriteria terpenuhi
                    </div>
                  </div>
                  <div className="font-mono-num text-sm font-bold text-[var(--md-primary)]">
                    {atsScore}%
                  </div>
                </div>
                <div className="h-2 rounded-full bg-[var(--md-surface-container-highest)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--md-primary)] transition-all duration-300"
                    style={{ width: `${atsScore}%` }}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {atsChecks.map((item) => (
                    <div
                      key={item.label}
                      className={`flex items-center gap-1.5 text-[11px] ${
                        item.ok
                          ? 'text-[var(--text-primary)] font-medium'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {item.ok ? (
                        <CheckCircle2 size={13} className="text-emerald-500 shrink-0" aria-hidden="true" />
                      ) : (
                        <Circle size={13} className="opacity-50 shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <FileText size={16} className="text-[var(--md-primary)]" />
              <span>Pratinjau CV Langsung (A4)</span>
            </div>
            <button
              type="button"
              onClick={handleSaveAndAnalyze}
              disabled={uploadingToAnalyzer}
              className="btn-tonal text-xs px-3.5 min-h-[36px]"
            >
              {uploadingToAnalyzer ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              <span>{uploadingToAnalyzer ? 'Memproses...' : 'Simpan & Analisis AI'}</span>
            </button>
          </div>

          {/* Crisp White A4 Paper Sheet */}
          <div className="bg-white text-slate-900 rounded-2xl border border-[var(--card-border)] shadow-[var(--card-shadow-elevated)] overflow-hidden">
            {template === 'modern' && <div className="h-2 w-full bg-[#1a56db]" />}
            <div className="p-6 sm:p-7 space-y-5 text-xs leading-relaxed">
              {/* Header */}
              <div className={`pb-4 border-b-2 ${template === 'modern' ? 'border-[#1a56db]' : 'border-slate-800'}`}>
                <h3 className="text-xl font-bold text-slate-900 m-0">
                  {cv.fullName || 'Nama Lengkap Anda'}
                </h3>
                {cv.headline && (
                  <div className={`text-sm font-semibold mt-0.5 ${template === 'modern' ? 'text-[#1a56db]' : 'text-slate-700'}`}>
                    {cv.headline}
                  </div>
                )}
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 mt-2.5">
                  {cv.email && (
                    <span className="inline-flex items-center gap-1"><Mail size={11} />{cv.email}</span>
                  )}
                  {cv.phone && (
                    <span className="inline-flex items-center gap-1"><Phone size={11} />{cv.phone}</span>
                  )}
                  {cv.address && (
                    <span className="inline-flex items-center gap-1"><MapPin size={11} />{cv.address}</span>
                  )}
                  {cv.linkedinUrl && (
                    <span className="inline-flex items-center gap-1"><Link2 size={11} />{cv.linkedinUrl}</span>
                  )}
                  {cv.githubUrl && (
                    <span className="inline-flex items-center gap-1"><Code2 size={11} />{cv.githubUrl}</span>
                  )}
                  {cv.portfolioUrl && (
                    <span className="inline-flex items-center gap-1"><Globe size={11} />{cv.portfolioUrl}</span>
                  )}
                </div>
              </div>

              {/* Summary */}
              {cv.summary.trim() && (
                <div className="space-y-1">
                  <div className={`text-[11px] font-bold uppercase tracking-wider ${template === 'modern' ? 'text-[#1a56db]' : 'text-slate-900'}`}>
                    Ringkasan Profesional
                  </div>
                  <p className="text-slate-700 m-0 whitespace-pre-line">{cv.summary}</p>
                </div>
              )}

              {/* Experience */}
              {cv.experiences.some((e) => e.role.trim() || e.company.trim()) && (
                <div className="space-y-2.5">
                  <div className={`text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 pb-1 ${template === 'modern' ? 'text-[#1a56db]' : 'text-slate-900'}`}>
                    Pengalaman Kerja
                  </div>
                  {cv.experiences
                    .filter((e) => e.role.trim() || e.company.trim())
                    .map((exp) => (
                      <div key={exp.id} className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="font-bold text-slate-900">
                            {[exp.role, exp.company].filter(Boolean).join(' — ')}
                          </div>
                          {exp.period && <span className="text-[10px] text-slate-500 shrink-0">{exp.period}</span>}
                        </div>
                        {exp.description.trim() && (
                          <ul className="pl-4 m-0 space-y-0.5 text-slate-700">
                            {exp.description
                              .split('\n')
                              .map((l) => l.trim())
                              .filter(Boolean)
                              .map((line, i) => (
                                <li key={i}>{line.replace(/^[-•]\s*/, '')}</li>
                              ))}
                          </ul>
                        )}
                      </div>
                    ))}
                </div>
              )}

              {/* Education */}
              {cv.educations.some((e) => e.school.trim() || e.degree.trim()) && (
                <div className="space-y-2">
                  <div className={`text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 pb-1 ${template === 'modern' ? 'text-[#1a56db]' : 'text-slate-900'}`}>
                    Pendidikan
                  </div>
                  {cv.educations
                    .filter((e) => e.school.trim() || e.degree.trim())
                    .map((edu) => (
                      <div key={edu.id}>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-bold text-slate-900">{edu.school}</span>
                          {edu.period && <span className="text-[10px] text-slate-500">{edu.period}</span>}
                        </div>
                        <div className="text-slate-600">{[edu.degree, edu.note].filter(Boolean).join(' · ')}</div>
                      </div>
                    ))}
                </div>
              )}

              {/* Projects */}
              {cv.projects.some((p) => p.name.trim()) && (
                <div className="space-y-2">
                  <div className={`text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 pb-1 ${template === 'modern' ? 'text-[#1a56db]' : 'text-slate-900'}`}>
                    Proyek &amp; Sertifikasi
                  </div>
                  {cv.projects
                    .filter((p) => p.name.trim())
                    .map((proj) => (
                      <div key={proj.id}>
                        <div className="font-bold text-slate-900">
                          {[proj.name, proj.subtitle].filter(Boolean).join(' — ')}
                        </div>
                        {proj.description && <p className="text-slate-600 m-0 mt-0.5">{proj.description}</p>}
                      </div>
                    ))}
                </div>
              )}

              {/* Skills & Languages */}
              {(techChips.length > 0 || softChips.length > 0 || cv.languages.trim()) && (
                <div className="space-y-1.5">
                  <div className={`text-[11px] font-bold uppercase tracking-wider border-b border-slate-200 pb-1 ${template === 'modern' ? 'text-[#1a56db]' : 'text-slate-900'}`}>
                    Keahlian &amp; Bahasa
                  </div>
                  {techChips.length > 0 && (
                    <div>
                      <span className="font-semibold text-slate-800">Teknis: </span>
                      <span className="text-slate-700">{techChips.join(', ')}</span>
                    </div>
                  )}
                  {softChips.length > 0 && (
                    <div>
                      <span className="font-semibold text-slate-800">Soft Skills: </span>
                      <span className="text-slate-700">{softChips.join(', ')}</span>
                    </div>
                  )}
                  {cv.languages.trim() && (
                    <div>
                      <span className="font-semibold text-slate-800">Bahasa: </span>
                      <span className="text-slate-700">{cv.languages}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
