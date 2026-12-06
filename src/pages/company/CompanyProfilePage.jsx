import React, { useEffect, useState } from 'react';
import {
  Save,
  Lock,
  Building2,
  SlidersHorizontal,
  Briefcase,
  ArrowRight,
  AlertCircle,
  Mail,
} from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader } from '../../components/common/UIPrimitives';
import CustomSelect from '../../components/common/CustomSelect';
import SkeletonCard from '../../components/common/SkeletonCard';
import haptics from '../../utils/haptics';

const PROFILE_STATUS_OPTIONS = [
  { value: 'active', label: 'Aktif (Tampil di Daftar Lowongan)' },
  { value: 'inactive', label: 'Nonaktif' },
];

const LANGUAGE_OPTIONS = [
  { value: 'id', label: 'Bahasa Indonesia' },
  { value: 'en', label: 'Bahasa Inggris' },
];

const TABS = [
  { id: 'profile', label: 'Identitas Perusahaan', icon: Building2 },
  { id: 'settings', label: 'Pengaturan & Keamanan', icon: SlidersHorizontal },
];

const DEFAULT_RUBRIC = {
  technical_accuracy: 30,
  conceptual_understanding: 25,
  answer_relevance: 20,
  problem_solving: 15,
  communication: 10,
};

export default function CompanyProfilePage({ onNavigate }) {
  const { addToast, refreshMe, health } = useApp();
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [form, setForm] = useState({
    companyName: '',
    logoUrl: '',
    industry: '',
    description: '',
    address: '',
    website: '',
    contactEmail: '',
    phone: '',
    vision: '',
    mission: '',
    profileStatus: 'active',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [settings, setSettings] = useState({
    defaultInterviewLanguage: 'id',
    maxQuestions: 7,
    emailNotifications: true,
    retentionDays: 365,
    rubricWeights: DEFAULT_RUBRIC,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  const loadData = () => {
    setLoading(true);
    setLoadError('');
    Promise.all([api.getCompanyProfile(), api.getCompanySettings()])
      .then(([p, s]) => {
        if (p) {
          setForm({
            companyName: p.company_name || '',
            logoUrl: p.logo_url || '',
            industry: p.industry || '',
            description: p.description || '',
            address: p.address || '',
            website: p.website || '',
            contactEmail: p.contact_email || '',
            phone: p.phone || '',
            vision: p.vision || '',
            mission: p.mission || '',
            profileStatus: p.profile_status || 'active',
          });
        }
        if (s) {
          setSettings({
            defaultInterviewLanguage: s.default_interview_language || 'id',
            maxQuestions: s.max_questions || 7,
            emailNotifications: Boolean(s.email_notifications),
            retentionDays: s.retention_days || 365,
            rubricWeights: s.rubric_weights || DEFAULT_RUBRIC,
          });
        }
      })
      .catch((err) => {
        setLoadError(err.message || 'Gagal memuat profil dan pengaturan perusahaan.');
        addToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    haptics.confirm();
    try {
      setSavingProfile(true);
      await api.updateCompanyProfile(form);
      await refreshMe();
      addToast('Profil perusahaan berhasil disimpan.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    haptics.confirm();
    try {
      setSavingSettings(true);
      await api.updateCompanySettings(settings);
      addToast('Preferensi wawancara perusahaan berhasil disimpan.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingSettings(false);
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
      addToast('Kata sandi akun perusahaan berhasil diperbarui.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <PageHeader
        title="Profil & Pengaturan Perusahaan"
        subtitle="Kelola identitas organisasi, preferensi wawancara umum, dan keamanan akun HR."
      />

      <div
        role="tablist"
        aria-label="Bagian profil dan pengaturan perusahaan"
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
              id={`comp-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`comp-panel-${tab.id}`}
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
          <button type="button" onClick={loadData} className="btn-secondary text-xs shrink-0">
            Muat Ulang
          </button>
        </div>
      ) : activeTab === 'profile' ? (
        <div id="comp-panel-profile" role="tabpanel" aria-labelledby="comp-tab-profile">
          <form onSubmit={handleSaveProfile} className="surface-card p-6 sm:p-8 space-y-6">
            <div className="space-y-1 pb-4 border-b border-[var(--card-border)]">
              <h2 className="font-display text-lg sm:text-xl font-semibold m-0">
                Informasi Publik Perusahaan
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] m-0">
                Informasi ini ditampilkan kepada kandidat saat meninjau lowongan kerja perusahaan Anda.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="comp-name" className="field-label">
                  Nama Perusahaan
                </label>
                <input
                  id="comp-name"
                  className="input-field"
                  value={form.companyName}
                  onChange={(e) => setForm((prev) => ({ ...prev, companyName: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label htmlFor="comp-industry" className="field-label">
                  Bidang Industri
                </label>
                <input
                  id="comp-industry"
                  className="input-field"
                  value={form.industry}
                  onChange={(e) => setForm((prev) => ({ ...prev, industry: e.target.value }))}
                  placeholder="Teknologi, Keuangan, Manufaktur, dll."
                />
              </div>
              <div>
                <label htmlFor="comp-email" className="field-label">
                  Email Kontak Rekrutmen
                </label>
                <input
                  id="comp-email"
                  type="email"
                  className="input-field"
                  value={form.contactEmail}
                  onChange={(e) => setForm((prev) => ({ ...prev, contactEmail: e.target.value }))}
                  placeholder="rekrutmen@perusahaan.co.id"
                />
              </div>
              <div>
                <label htmlFor="comp-phone" className="field-label">
                  Nomor Telepon
                </label>
                <input
                  id="comp-phone"
                  className="input-field"
                  value={form.phone}
                  onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="Nomor telepon kantor"
                />
              </div>
              <div>
                <label htmlFor="comp-website" className="field-label">
                  Website Resmi
                </label>
                <input
                  id="comp-website"
                  className="input-field"
                  value={form.website}
                  onChange={(e) => setForm((prev) => ({ ...prev, website: e.target.value }))}
                  placeholder="https://perusahaan.co.id"
                />
              </div>
              <CustomSelect
                id="comp-status"
                label="Status Profil Perusahaan"
                value={form.profileStatus}
                onChange={(val) => setForm((prev) => ({ ...prev, profileStatus: val }))}
                options={PROFILE_STATUS_OPTIONS}
              />
              <div className="sm:col-span-2">
                <label htmlFor="comp-address" className="field-label">
                  Alamat Kantor
                </label>
                <input
                  id="comp-address"
                  className="input-field"
                  value={form.address}
                  onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                  placeholder="Alamat lengkap kantor pusat atau cabang"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="comp-desc" className="field-label">
                  Deskripsi Perusahaan
                </label>
                <textarea
                  id="comp-desc"
                  rows={3}
                  className="input-field"
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Ringkasan bidang usaha dan cara kerja tim di perusahaan Anda"
                />
              </div>
              <div>
                <label htmlFor="comp-vision" className="field-label">
                  Visi Perusahaan
                </label>
                <textarea
                  id="comp-vision"
                  rows={2}
                  className="input-field"
                  value={form.vision}
                  onChange={(e) => setForm((prev) => ({ ...prev, vision: e.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="comp-mission" className="field-label">
                  Misi Perusahaan
                </label>
                <textarea
                  id="comp-mission"
                  rows={2}
                  className="input-field"
                  value={form.mission}
                  onChange={(e) => setForm((prev) => ({ ...prev, mission: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-[var(--card-border)]">
              <button type="submit" className="btn-primary w-full sm:w-auto" disabled={savingProfile}>
                <Save size={17} aria-hidden="true" />
                <span>{savingProfile ? 'Menyimpan...' : 'Simpan Profil Perusahaan'}</span>
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div
          id="comp-panel-settings"
          role="tabpanel"
          aria-labelledby="comp-tab-settings"
          className="space-y-6"
        >
          <form onSubmit={handleSaveSettings} className="surface-card p-5 sm:p-7 space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-semibold m-0">
                Parameter Umum Wawancara &amp; Retensi Data
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] m-0">
                Pengaturan bahasa bawaan, jumlah pertanyaan per sesi, dan masa simpan berkas pelamar.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <CustomSelect
                id="set-lang"
                label="Bahasa Wawancara Default"
                value={settings.defaultInterviewLanguage}
                onChange={(val) =>
                  setSettings((prev) => ({ ...prev, defaultInterviewLanguage: val }))
                }
                options={LANGUAGE_OPTIONS}
              />
              <div>
                <label htmlFor="set-maxq" className="field-label">
                  Jumlah Pertanyaan Sesi
                </label>
                <input
                  id="set-maxq"
                  type="number"
                  min={4}
                  max={12}
                  className="input-field font-mono-num"
                  value={settings.maxQuestions}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, maxQuestions: Number(e.target.value) }))
                  }
                />
              </div>
              <div>
                <label htmlFor="set-retention" className="field-label">
                  Retensi Data Pelamar (Hari)
                </label>
                <input
                  id="set-retention"
                  type="number"
                  min={30}
                  max={1825}
                  className="input-field font-mono-num"
                  value={settings.retentionDays}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, retentionDays: Number(e.target.value) }))
                  }
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <Mail size={16} className="text-[var(--md-primary)]" aria-hidden="true" />
                  <span>Notifikasi Email Transaksional Kandidat</span>
                </div>
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded-full ${
                    health?.emailConfigured
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                      : 'bg-[var(--md-surface-container-highest)] text-[var(--text-secondary)]'
                  }`}
                >
                  {health?.emailConfigured
                    ? `Provider aktif: ${String(health.emailProvider || '').toUpperCase()}`
                    : 'Mode Log Lokal (belum ada SMTP/API key)'}
                </span>
              </div>
              <label
                htmlFor="comp-email-notif"
                className="flex items-start gap-3 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed"
              >
                <input
                  id="comp-email-notif"
                  type="checkbox"
                  checked={settings.emailNotifications}
                  onChange={(e) => {
                    haptics.tap();
                    setSettings((prev) => ({ ...prev, emailNotifications: e.target.checked }));
                  }}
                  className="mt-0.5 w-4 h-4 shrink-0"
                />
                <span>
                  Kirim email otomatis kepada kandidat saat status lamaran diperbarui atau jadwal wawancara lanjutan dibuat (termasuk lampiran kalender <code>.ics</code>).
                </span>
              </label>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs leading-relaxed">
              <div className="flex items-start gap-2.5">
                <Briefcase size={17} className="shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>Bobot Penilaian Kompetensi</strong> kini diatur langsung pada masing-masing posisi di halaman Lowongan Kerja agar setiap peran dapat memiliki komposisi penilaian yang sesuai.
                </span>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    onNavigate('company-jobs');
                  }}
                  className="btn-primary text-xs shrink-0"
                >
                  <span>Kelola Lowongan</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="btn-primary w-full sm:w-auto"
                disabled={savingSettings}
              >
                <Save size={17} aria-hidden="true" />
                <span>{savingSettings ? 'Menyimpan...' : 'Simpan Parameter Wawancara'}</span>
              </button>
            </div>
          </form>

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
                  Ubah Kata Sandi Akun Perusahaan
                </h2>
                <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                  Perbarui kata sandi akses portal HR perusahaan Anda secara berkala.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="comp-pwd-current" className="field-label">
                  Kata Sandi Saat Ini
                </label>
                <input
                  id="comp-pwd-current"
                  type="password"
                  className="input-field"
                  value={pwd.currentPassword}
                  onChange={(e) => setPwd((prev) => ({ ...prev, currentPassword: e.target.value }))}
                  autoComplete="current-password"
                  required
                />
              </div>
              <div>
                <label htmlFor="comp-pwd-new" className="field-label">
                  Kata Sandi Baru
                </label>
                <input
                  id="comp-pwd-new"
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
                <label htmlFor="comp-pwd-confirm" className="field-label">
                  Konfirmasi Kata Sandi Baru
                </label>
                <input
                  id="comp-pwd-confirm"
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
