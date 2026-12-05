import React, { useEffect, useState } from 'react';
import { Save, Lock } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader } from '../../components/common/UIPrimitives';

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
      addToast('Pengaturan wawancara & rubrik perusahaan berhasil disimpan.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      setSavingPwd(true);
      await api.changePassword(pwd);
      setPwd({ currentPassword: '', newPassword: '', confirmPassword: '' });
      addToast('Password akun perusahaan diperbarui.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Pengaturan Perusahaan"
        subtitle="Konfigurasi bahasa wawancara AI, bobot rubrik penilaian, preferensi retensi data, dan keamanan akun."
      />

      <form onSubmit={handleSaveSettings} className="enterprise-card p-6 sm:p-8 space-y-5 text-xs">
        <h2 className="text-base font-bold m-0">Konfigurasi Wawancara AI &amp; Rubrik Penilaian</h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="font-semibold block mb-1.5">Bahasa Wawancara Default</label>
            <select
              className="input-field"
              value={settings.defaultInterviewLanguage}
              onChange={(e) => setSettings({ ...settings, defaultInterviewLanguage: e.target.value })}
            >
              <option value="id">Bahasa Indonesia</option>
              <option value="en">Bahasa Inggris</option>
            </select>
          </div>
          <div>
            <label className="font-semibold block mb-1.5">Jumlah Pertanyaan Wawancara</label>
            <input
              type="number"
              min={4}
              max={12}
              className="input-field"
              value={settings.maxQuestions}
              onChange={(e) => setSettings({ ...settings, maxQuestions: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="font-semibold block mb-1.5">Retensi Data Pelamar (Hari)</label>
            <input
              type="number"
              min={30}
              max={1825}
              className="input-field"
              value={settings.retentionDays}
              onChange={(e) => setSettings({ ...settings, retentionDays: Number(e.target.value) })}
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2">
          <div className="font-bold text-slate-700">Bobot Rubrik Penilaian AI (Total 100%)</div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              ['technical_accuracy', 'Teknis (%)'],
              ['conceptual_understanding', 'Konsep (%)'],
              ['answer_relevance', 'Relevansi (%)'],
              ['problem_solving', 'Problem Solving (%)'],
              ['communication', 'Komunikasi (%)'],
            ].map(([key, lbl]) => (
              <div key={key}>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">{lbl}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  className="input-field"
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

        <label className="flex items-center gap-2 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={settings.emailNotifications}
            onChange={(e) => setSettings({ ...settings, emailNotifications: e.target.checked })}
          />
          <span>Aktifkan notifikasi otomatis saat pelamar menyelesaikan wawancara AI</span>
        </label>

        <div className="flex justify-end">
          <button type="submit" className="btn-primary" disabled={saving}>
            <Save size={15} />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        </div>
      </form>

      <form onSubmit={handleChangePassword} className="enterprise-card p-6 space-y-4 text-xs">
        <div className="flex items-center gap-2">
          <Lock size={16} className="text-[#2563eb]" />
          <h2 className="text-base font-bold m-0">Ubah Password Akun Perusahaan</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="password"
            className="input-field"
            placeholder="Password Saat Ini"
            value={pwd.currentPassword}
            onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })}
            required
          />
          <input
            type="password"
            className="input-field"
            placeholder="Password Baru (min. 8 karakter)"
            value={pwd.newPassword}
            onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })}
            minLength={8}
            required
          />
          <input
            type="password"
            className="input-field"
            placeholder="Konfirmasi Password Baru"
            value={pwd.confirmPassword}
            onChange={(e) => setPwd({ ...pwd, confirmPassword: e.target.value })}
            minLength={8}
            required
          />
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn-secondary" disabled={savingPwd}>
            {savingPwd ? 'Memperbarui...' : 'Perbarui Password'}
          </button>
        </div>
      </form>
    </div>
  );
}
