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

function buildCvPdf(cv) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 20;

  const ensureSpace = (needed = 14) => {
    if (y + needed > pageHeight - 16) {
      doc.addPage();
      y = margin;
    }
  };

  // Classic ATS Header (centered)
  const centerX = pageWidth / 2;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(0, 0, 0);
  doc.text((cv.fullName || 'Nama Lengkap').toUpperCase(), centerX, y, { align: 'center' });
  y += 6;

  if (cv.headline) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(0, 0, 0);
    doc.text(cv.headline, centerX, y, { align: 'center' });
    y += 5;
  }

  const classicContacts = [
    cv.address,
    cv.phone ? `Phone: ${cv.phone}` : '',
    cv.email ? `Email: ${cv.email}` : '',
  ]
    .filter(Boolean)
    .join(' | ');
  const links = [cv.linkedinUrl, cv.githubUrl, cv.portfolioUrl].filter(Boolean).join(' | ');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(0, 0, 0);
  if (classicContacts) {
    const cLines = doc.splitTextToSize(classicContacts, contentWidth);
    doc.text(cLines, centerX, y, { align: 'center' });
    y += cLines.length * 4.2;
  }
  if (links) {
    const lLines = doc.splitTextToSize(links, contentWidth);
    doc.text(lLines, centerX, y, { align: 'center' });
    y += lLines.length * 4.2;
  }
  y += 4;

  const addSectionTitle = (title) => {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(0, 0, 0);
    doc.text(title.toUpperCase(), margin, y);
    y += 1.8;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.45);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5.2;
  };

  // Summary
  if (cv.summary.trim()) {
    addSectionTitle('Summary');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(0, 0, 0);
    const lines = doc.splitTextToSize(cv.summary.trim(), contentWidth);
    ensureSpace(lines.length * 4.5 + 3);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 4.5;
  }

  // Experience
  const validExp = cv.experiences.filter((e) => e.role.trim() || e.company.trim());
  if (validExp.length > 0) {
    addSectionTitle('Experience');
    for (const exp of validExp) {
      ensureSpace(18);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.text((exp.company || exp.role || '-').toUpperCase(), margin, y);
      y += 4.4;
      const roleLine = exp.role
        ? `${exp.role}${exp.period ? ` (${exp.period})` : ''}`
        : exp.period || '';
      if (roleLine) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(0, 0, 0);
        doc.text(roleLine, margin, y);
        y += 5;
      }

      if (exp.description.trim()) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.2);
        doc.setTextColor(0, 0, 0);
        const bullets = exp.description
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        for (const b of bullets) {
          const clean = b.replace(/^[-•]\s*/, '');
          const wrapped = doc.splitTextToSize(clean, contentWidth - 6);
          ensureSpace(wrapped.length * 4.3 + 2);
          doc.text('•', margin + 2, y);
          doc.text(wrapped, margin + 6, y);
          y += wrapped.length * 4.3 + 0.8;
        }
      }
      y += 3.5;
    }
  }

  // Education
  const validEdu = cv.educations.filter((e) => e.school.trim() || e.degree.trim());
  if (validEdu.length > 0) {
    addSectionTitle('Education');
    for (const edu of validEdu) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      const eduTitle = `${(edu.school || '-').toUpperCase()}${edu.period ? ` (${edu.period})` : ''}`;
      doc.text(eduTitle, margin, y);
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      doc.setTextColor(0, 0, 0);
      const sub = [edu.degree, edu.note].filter(Boolean).join(' - ');
      if (sub) {
        const wrapped = doc.splitTextToSize(sub, contentWidth);
        doc.text(wrapped, margin, y);
        y += wrapped.length * 4.2;
      }
      y += 3;
    }
  }

  // Projects & Certifications
  const validProj = cv.projects.filter((p) => p.name.trim());
  if (validProj.length > 0) {
    addSectionTitle('Projects & Certifications');
    for (const p of validProj) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(0, 0, 0);
      doc.text([p.name, p.subtitle].filter(Boolean).join(' — '), margin, y);
      y += 4.5;
      if (p.description.trim()) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(0, 0, 0);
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
    addSectionTitle('Skills');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(0, 0, 0);
    const combinedSkills = [...techList, ...softList, ...langList];
    for (const skill of combinedSkills) {
      ensureSpace(5);
      doc.text('•', margin + 6, y);
      doc.text(skill, margin + 10, y);
      y += 4.3;
    }
  }

  return doc;
}

export default function CvBuilderPage({ onNavigate }) {
  const { candidateProfile, addToast, refreshMe } = useApp();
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
    const doc = buildCvPdf(cv);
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
      const doc = buildCvPdf(cv);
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
            <div className="p-6 sm:p-7 space-y-5 text-xs leading-relaxed">
              {/* Header */}
              <div className="text-center pt-1 pb-2 space-y-0.5">
                <h3 className="text-lg font-bold uppercase tracking-wide text-black m-0">
                  {cv.fullName || 'NAMA LENGKAP ANDA'}
                </h3>
                {cv.headline && (
                  <div className="text-xs font-bold text-black">
                    {cv.headline}
                  </div>
                )}
                <div className="text-[11px] text-black pt-0.5">
                  {[
                    cv.address,
                    cv.phone ? `Phone: ${cv.phone}` : '',
                    cv.email ? `Email: ${cv.email}` : '',
                  ]
                    .filter(Boolean)
                    .join(' | ')}
                </div>
                {(cv.linkedinUrl || cv.githubUrl || cv.portfolioUrl) && (
                  <div className="text-[10.5px] text-black">
                    {[cv.linkedinUrl, cv.githubUrl, cv.portfolioUrl].filter(Boolean).join(' | ')}
                  </div>
                )}
              </div>

              {/* Summary */}
              {cv.summary.trim() && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-black border-b border-black pb-0.5">
                    Summary
                  </div>
                  <p className="text-black m-0 whitespace-pre-line">
                    {cv.summary}
                  </p>
                </div>
              )}

              {/* Experience */}
              {cv.experiences.some((e) => e.role.trim() || e.company.trim()) && (
                <div className="space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wide border-b border-black pb-0.5 text-black">
                    Experience
                  </div>
                  {cv.experiences
                    .filter((e) => e.role.trim() || e.company.trim())
                    .map((exp) => (
                      <div key={exp.id} className="space-y-1">
                        <div>
                          <div className="font-bold uppercase text-black">
                            {exp.company || exp.role}
                          </div>
                          <div className="text-black">
                            {exp.role ? `${exp.role}${exp.period ? ` (${exp.period})` : ''}` : exp.period}
                          </div>
                        </div>
                        {exp.description.trim() && (
                          <ul className="pl-5 m-0 space-y-0.5 list-disc text-black">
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
                  <div className="text-[11px] font-bold uppercase tracking-wide border-b border-black pb-0.5 text-black">
                    Education
                  </div>
                  {cv.educations
                    .filter((e) => e.school.trim() || e.degree.trim())
                    .map((edu) => (
                      <div key={edu.id}>
                        <div className="font-bold uppercase text-black">
                          {edu.school}{edu.period ? ` (${edu.period})` : ''}
                        </div>
                        <div className="text-black">{[edu.degree, edu.note].filter(Boolean).join(' - ')}</div>
                      </div>
                    ))}
                </div>
              )}

              {/* Projects */}
              {cv.projects.some((p) => p.name.trim()) && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wide border-b border-black pb-0.5 text-black">
                    Projects &amp; Certifications
                  </div>
                  {cv.projects
                    .filter((p) => p.name.trim())
                    .map((proj) => (
                      <div key={proj.id}>
                        <div className="font-bold text-black">
                          {[proj.name, proj.subtitle].filter(Boolean).join(' — ')}
                        </div>
                        {proj.description && (
                          <p className="text-black m-0 mt-0.5">
                            {proj.description}
                          </p>
                        )}
                      </div>
                    ))}
                </div>
              )}

              {/* Skills & Languages */}
              {(techChips.length > 0 || softChips.length > 0 || cv.languages.trim()) && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wide border-b border-black pb-0.5 text-black">
                    Skills
                  </div>
                  <ul className="pl-7 m-0 space-y-0.5 list-disc text-black">
                    {[
                      ...techChips,
                      ...softChips,
                      ...cv.languages.split(',').map((s) => s.trim()).filter(Boolean),
                    ].map((skill, idx) => (
                      <li key={`${skill}-${idx}`}>{skill}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
