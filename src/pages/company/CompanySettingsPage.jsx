import React, { useEffect, useState } from 'react';
import { Save, Lock } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader } from '../../components/common/UIPrimitives';
import CustomSelect from '../../components/common/CustomSelect';
import haptics from '../../utils/haptics';

const LANGUAGE_OPTIONS = [
  { value: 'id', label: 'Bahasa Indonesia' },
  { value: 'en', label: 'Bahasa Inggris' },
];

export default function CompanySettingsPage() {
  const { addToast } = useApp();
  const [settings, setSettings] = useState({
    defaultInterviewLanguage: 'id',
    maxQuestions: 7,
    emailNotifications: true,
    retentionDays: 365,
    rubricWeights: {
      technical_accuracy: 30,
      conceptual_understanding: 25,
      answer_relevance: 20,
      problem_solving: 15,
      communication: 10,
    },
  });
  const [saving, setSaving] = useState(false);

  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    api.getCompanySettings().then((s) => {
      if (!s) return;
      setSettings({
        defaultInterviewLanguage: s.default_interview_language || 'id',
        maxQuestions: s.max_questions || 7,
        emailNotifications: Boolean(s.email_notifications),
        retentionDays: s.retention_days || 365,
        rubricWeights: s.rubric_weights || settings.rubricWeights,
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    haptics.confirm();
    const w = settings.rubricWeights;
    const sum =
      Number(w.technical_accuracy) +
      Number(w.conceptual_understanding) +
      Number(w.answer_relevance) +
      Number(w.problem_solving) +
      Number(w.communication);
    if (sum !== 100) {
      addToast(`Total bobot rubrik harus tepat 100% (saat ini ${sum}%).`, 'error');
      return;
    }
    try {
      setSaving(true);
      await api.updateCompanySettings(settings);
      addToast('Pengaturan wawancara dan rubrik berhasil disimpan.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    haptics.confirm();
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

  const totalWeight =
    Number(settings.rubricWeights.technical_accuracy) +
    Number(settings.rubricWeights.conceptual_understanding) +
    Number(settings.rubricWeights.answer_relevance) +
    Number(settings.rubricWeights.problem_solving) +
    Number(settings.rubricWeights.communication);

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Pengaturan Perusahaan"
        subtitle="Atur bahasa wawancara bawaan, bobot rubrik evaluasi, retensi data pelamar, dan keamanan akun."
      />

      <form onSubmit={handleSaveSettings} className="surface-card p-5 sm:p-7 space-y-5">
        <h2 className="font-display text-lg sm:text-xl font-semibold m-0">
          Konfigurasi Wawancara &amp; Rubrik Penilaian
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <CustomSelect
            id="set-lang"
            label="Bahasa Wawancara Default"
            value={settings.defaultInterviewLanguage}
            onChange={(val) => setSettings({ ...settings, defaultInterviewLanguage: val })}
            options={LANGUAGE_OPTIONS}
          />
          <div>
            <label htmlFor="set-maxq" className="field-label">
              Jumlah Pertanyaan
            </label>
            <input
              id="set-maxq"
              type="number"
              min={4}
              max={12}
              className="input-field font-mono-num"
              value={settings.maxQuestions}
              onChange={(e) => setSettings({ ...settings, maxQuestions: Number(e.target.value) })}
            />
          </div>
          <div>
            <label htmlFor="set-retention" className="field-label">
              Retensi Data (Hari)
            </label>
            <input
              id="set-retention"
              type="number"
              min={30}
              max={1825}
              className="input-field font-mono-num"
              value={settings.retentionDays}
              onChange={(e) => setSettings({ ...settings, retentionDays: Number(e.target.value) })}
            />
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              Bobot Rubrik Penilaian (Total harus 100%)
            </span>
            <span
              className={`font-mono-num text-xs font-semibold px-3 py-1 rounded-full ${
                totalWeight === 100
                  ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                  : 'bg-[var(--md-error-container)] text-[var(--md-on-error-container)]'
              }`}
            >
              Total: {totalWeight}%
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              ['technical_accuracy', 'Teknis (%)'],
              ['conceptual_understanding', 'Konsep (%)'],
              ['answer_relevance', 'Relevansi (%)'],
              ['problem_solving', 'Problem Solving (%)'],
              ['communication', 'Komunikasi (%)'],
            ].map(([key, lbl]) => (
              <div key={key}>
                <label htmlFor={`weight-${key}`} className="field-label text-xs">
                  {lbl}
                </label>
                <input
                  id={`weight-${key}`}
                  type="number"
                  min={0}
                  max={100}
                  className="input-field font-mono-num"
                  value={settings.rubricWeights[key]}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      rubricWeights: {
                        ...settings.rubricWeights,
                        [key]: Number(e.target.value),
                      },
                    })
                  }
                />
              </div>
            ))}
          </div>
        </div>

        <label className="flex items-start gap-3 p-4 rounded-2xl bg-[var(--md-surface-container)] text-sm text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={settings.emailNotifications}
            onChange={(e) => {
              haptics.tap();
              setSettings({ ...settings, emailNotifications: e.target.checked });
            }}
            className="mt-0.5 w-4 h-4 shrink-0"
          />
          <span>Aktifkan notifikasi otomatis saat pelamar menyelesaikan sesi wawancara</span>
        </label>

        <div className="flex justify-end pt-2">
          <button type="submit" className="btn-primary w-full sm:w-auto" disabled={saving}>
            <Save size={17} aria-hidden="true" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        </div>
      </form>

      <form onSubmit={handleChangePassword} className="surface-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <span
            className="w-9 h-9 rounded-xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <Lock size={17} />
          </span>
          <h2 className="font-display text-lg sm:text-xl font-semibold m-0">Ubah Kata Sandi Akun Perusahaan</h2>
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
              onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })}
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
              onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })}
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
              value={pwd.confirmPassword}
              onChange={(e) => setPwd({ ...pwd, confirmPassword: e.target.value })}
              minLength={8}
              required
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn-tonal w-full sm:w-auto" disabled={savingPwd}>
            {savingPwd ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
          </button>
        </div>
      </form>
    </div>
  );
}
