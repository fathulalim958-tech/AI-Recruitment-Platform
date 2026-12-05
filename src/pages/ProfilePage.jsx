import React, { useEffect, useState } from 'react';
import { Save, Lock, FileText, Trash2, User, SlidersHorizontal, AlertCircle } from 'lucide-react';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { PageHeader } from '../components/common/UIPrimitives';
import SkeletonCard from '../components/common/SkeletonCard';
import haptics from '../utils/haptics';

const TABS = [
  { id: 'profile', label: 'Biodata & Dokumen CV', icon: User },
  { id: 'settings', label: 'Keamanan Akun', icon: SlidersHorizontal },
];

export default function ProfilePage() {
  const { addToast, refreshMe } = useApp();
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    address: '',
    education: '',
    skills: '',
    workExperience: '',
    certifications: '',
    portfolioUrl: '',
    linkedinUrl: '',
    githubUrl: '',
    photoUrl: '',
    targetPosition: '',
  });
  const [documents, setDocuments] = useState([]);
  const [saving, setSaving] = useState(false);

  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  const load = () => {
    setLoading(true);
    setLoadError('');
    api
      .getCandidateProfile()
      .then((data) => {
        const p = data.profile || {};
        setForm({
          fullName: p.full_name || '',
          email: p.email || '',
          phone: p.phone || '',
          address: p.address || '',
          education: p.education || '',
          skills: p.skills || '',
          workExperience: p.work_experience || '',
          certifications: p.certifications || '',
          portfolioUrl: p.portfolio_url || '',
          linkedinUrl: p.linkedin_url || '',
          githubUrl: p.github_url || '',
          photoUrl: p.photo_url || '',
          targetPosition: p.target_position || '',
        });
        setDocuments(data.documents || []);
      })
      .catch((err) => {
        setLoadError(err.message || 'Gagal memuat profil kandidat.');
        addToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    haptics.confirm();
    try {
      setSaving(true);
      await api.updateCandidateProfile(form);
      await refreshMe();
      addToast('Profil kandidat berhasil disimpan.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    haptics.confirm();
    if (pwd.newPassword !== pwd.confirmPassword) {
      addToast('Konfirmasi kata sandi baru tidak cocok.', 'error');
      return;
    }
    try {
      setSavingPwd(true);
      await api.changePassword(pwd);
      setPwd({ currentPassword: '', newPassword: '', confirmPassword: '' });
      addToast('Kata sandi berhasil diperbarui.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleDeleteCv = async (docId) => {
    haptics.confirm();
    try {
      await api.deleteCvDocument(docId);
      load();
      addToast('Dokumen CV telah dihapus.', 'info');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Profil & Pengaturan"
        subtitle="Kelola biodata karier, dokumen CV tersimpan, serta keamanan kata sandi akun Anda."
      />

      <div
        role="tablist"
        aria-label="Bagian profil dan pengaturan kandidat"
        className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-full bg-[var(--md-surface-container)] border border-[var(--card-border)]"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`cand-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`cand-panel-${tab.id}`}
              onClick={() => {
                haptics.tap();
                setActiveTab(tab.id);
              }}
              className={`min-h-[44px] px-5 py-2 rounded-full border-0 text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
                selected
                  ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                  : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
              }`}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <SkeletonCard lines={6} />
      ) : loadError ? (
        <div
          role="alert"
          className="p-5 rounded-2xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <button type="button" onClick={load} className="btn-secondary text-xs shrink-0">
            Muat Ulang
          </button>
        </div>
      ) : activeTab === 'profile' ? (
        <div
          id="cand-panel-profile"
          role="tabpanel"
          aria-labelledby="cand-tab-profile"
          className="space-y-6"
        >
          <form onSubmit={handleSaveProfile} className="surface-card p-5 sm:p-7 space-y-5">
            <h2 className="font-display text-lg sm:text-xl font-semibold m-0">
              Informasi Biodata &amp; Karier
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-name" className="field-label">
                  Nama Lengkap
                </label>
                <input
                  id="prof-name"
                  className="input-field"
                  value={form.fullName}
                  onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label htmlFor="prof-email" className="field-label">
                  Email Akun
                </label>
                <input id="prof-email" className="input-field" value={form.email} disabled />
              </div>
              <div>
                <label htmlFor="prof-phone" className="field-label">
                  Nomor Telepon
                </label>
                <input
                  id="prof-phone"
                  className="input-field"
                  value={form.phone}
                  onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="Nomor telepon aktif"
                />
              </div>
              <div>
                <label htmlFor="prof-target" className="field-label">
                  Target Posisi Karier
                </label>
                <input
                  id="prof-target"
                  className="input-field"
                  value={form.targetPosition}
                  onChange={(e) => setForm((prev) => ({ ...prev, targetPosition: e.target.value }))}
                  placeholder="Misalnya: Frontend Developer"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="prof-address" className="field-label">
                  Alamat Domisili
                </label>
                <input
                  id="prof-address"
                  className="input-field"
                  value={form.address}
                  onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                  placeholder="Kota atau alamat domisili"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="prof-edu" className="field-label">
                  Pendidikan
                </label>
                <textarea
                  id="prof-edu"
                  rows={2}
                  className="input-field"
                  value={form.education}
                  onChange={(e) => setForm((prev) => ({ ...prev, education: e.target.value }))}
                  placeholder="Gelar, jurusan, dan institusi pendidikan"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="prof-skills" className="field-label">
                  Keahlian (Skills)
                </label>
                <input
                  id="prof-skills"
                  className="input-field"
                  value={form.skills}
                  onChange={(e) => setForm((prev) => ({ ...prev, skills: e.target.value }))}
                  placeholder="Pisahkan dengan koma"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="prof-exp" className="field-label">
                  Pengalaman Kerja
                </label>
                <textarea
                  id="prof-exp"
                  rows={3}
                  className="input-field"
                  value={form.workExperience}
                  onChange={(e) => setForm((prev) => ({ ...prev, workExperience: e.target.value }))}
                  placeholder="Ringkasan pengalaman kerja atau proyek utama"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="prof-cert" className="field-label">
                  Sertifikasi
                </label>
                <input
                  id="prof-cert"
                  className="input-field"
                  value={form.certifications}
                  onChange={(e) => setForm((prev) => ({ ...prev, certifications: e.target.value }))}
                  placeholder="Sertifikasi relevan yang dimiliki"
                />
              </div>
              <div>
                <label htmlFor="prof-portfolio" className="field-label">
                  URL Portofolio
                </label>
                <input
                  id="prof-portfolio"
                  className="input-field"
                  value={form.portfolioUrl}
                  onChange={(e) => setForm((prev) => ({ ...prev, portfolioUrl: e.target.value }))}
                  placeholder="https://..."
                />
              </div>
              <div>
                <label htmlFor="prof-linkedin" className="field-label">
                  URL LinkedIn
                </label>
                <input
                  id="prof-linkedin"
                  className="input-field"
                  value={form.linkedinUrl}
                  onChange={(e) => setForm((prev) => ({ ...prev, linkedinUrl: e.target.value }))}
                  placeholder="https://linkedin.com/in/..."
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="prof-github" className="field-label">
                  URL GitHub
                </label>
                <input
                  id="prof-github"
                  className="input-field"
                  value={form.githubUrl}
                  onChange={(e) => setForm((prev) => ({ ...prev, githubUrl: e.target.value }))}
                  placeholder="https://github.com/..."
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button type="submit" className="btn-primary w-full sm:w-auto" disabled={saving}>
                <Save size={17} aria-hidden="true" />
                <span>{saving ? 'Menyimpan...' : 'Simpan Profil'}</span>
              </button>
            </div>
          </form>

          <section className="surface-card p-5 sm:p-6 space-y-3">
            <h2 className="font-display text-lg sm:text-xl font-semibold m-0">
              Dokumen CV Tersimpan
            </h2>
            {documents.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] m-0">
                Belum ada dokumen CV yang diunggah. Unggah file PDF atau DOCX melalui menu Analisis CV untuk memulai ekstraksi otomatis.
              </p>
            ) : (
              <div className="space-y-2">
                {documents.map((d) => (
                  <div
                    key={d.id}
                    className="p-3.5 pl-4 rounded-2xl bg-[var(--md-surface-container)] flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        <FileText size={17} />
                      </span>
                      <span className="font-medium text-[var(--text-primary)] truncate">
                        {d.file_name}
                      </span>
                      <span className="font-mono-num text-xs text-[var(--text-muted)] shrink-0">
                        ({Math.round(d.file_size / 1024)} KB)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCv(d.id)}
                      className="icon-btn text-[var(--md-error)] hover:bg-[var(--md-error-container)] hover:text-[var(--md-on-error-container)]"
                      aria-label={`Hapus dokumen ${d.file_name}`}
                    >
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div
          id="cand-panel-settings"
          role="tabpanel"
          aria-labelledby="cand-tab-settings"
          className="space-y-6"
        >
          <form onSubmit={handleChangePassword} className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span
                className="w-9 h-9 rounded-xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Lock size={17} />
              </span>
              <div>
                <h2 className="font-display text-lg sm:text-xl font-semibold m-0">
                  Ubah Kata Sandi Akun
                </h2>
                <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                  Gunakan kombinasi minimal 8 karakter untuk menjaga keamanan akun kandidat Anda.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="pwd-current" className="field-label">
                  Kata Sandi Saat Ini
                </label>
                <input
                  id="pwd-current"
                  type="password"
                  className="input-field"
                  value={pwd.currentPassword}
                  onChange={(e) => setPwd((prev) => ({ ...prev, currentPassword: e.target.value }))}
                  autoComplete="current-password"
                  required
                />
              </div>
              <div>
                <label htmlFor="pwd-new" className="field-label">
                  Kata Sandi Baru
                </label>
                <input
                  id="pwd-new"
                  type="password"
                  className="input-field"
                  placeholder="Minimal 8 karakter"
                  value={pwd.newPassword}
                  onChange={(e) => setPwd((prev) => ({ ...prev, newPassword: e.target.value }))}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
              <div>
                <label htmlFor="pwd-confirm" className="field-label">
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  id="pwd-confirm"
                  type="password"
                  className="input-field"
                  placeholder="Ketik ulang kata sandi"
                  value={pwd.confirmPassword}
                  onChange={(e) => setPwd((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="btn-primary w-full sm:w-auto" disabled={savingPwd}>
                {savingPwd ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
