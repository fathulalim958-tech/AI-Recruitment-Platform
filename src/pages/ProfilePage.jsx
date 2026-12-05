import React, { useEffect, useState } from 'react';
import { Save, Lock, FileText, Trash2 } from 'lucide-react';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { PageHeader } from '../components/common/UIPrimitives';

export default function ProfilePage() {
  const { addToast, refreshMe } = useApp();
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
    api.getCandidateProfile().then((data) => {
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
    });
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.updateCandidateProfile(form);
      await refreshMe();
      addToast('Profil kandidat berhasil diperbarui.', 'success');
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
      addToast('Password berhasil diperbarui.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleDeleteCv = async (docId) => {
    try {
      await api.deleteCvDocument(docId);
      load();
      addToast('Dokumen CV dihapus.', 'info');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Profil Kandidat"
        subtitle="Kelola informasi biodata, keahlian, tautan portofolio, dokumen CV, dan keamanan akun."
      />

      <form onSubmit={handleSaveProfile} className="enterprise-card p-6 sm:p-8 space-y-5">
        <h2 className="text-base font-bold m-0">Informasi Biodata &amp; Karier</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="font-semibold block mb-1.5">Nama Lengkap *</label>
            <input
              className="input-field"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="font-semibold block mb-1.5">Email Akun</label>
            <input className="input-field bg-slate-50" value={form.email} disabled />
          </div>
          <div>
            <label className="font-semibold block mb-1.5">Nomor Telepon</label>
            <input
              className="input-field"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <label className="font-semibold block mb-1.5">Target Posisi Karier</label>
            <input
              className="input-field"
              value={form.targetPosition}
              onChange={(e) => setForm({ ...form, targetPosition: e.target.value })}
              placeholder="Contoh: Frontend Developer"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1.5">Alamat Domisili</label>
            <input
              className="input-field"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1.5">Pendidikan</label>
            <textarea
              rows={2}
              className="input-field"
              value={form.education}
              onChange={(e) => setForm({ ...form, education: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1.5">Keahlian (Skills)</label>
            <input
              className="input-field"
              value={form.skills}
              onChange={(e) => setForm({ ...form, skills: e.target.value })}
              placeholder="React, Node.js, PostgreSQL, Komunikasi..."
            />
          </div>
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1.5">Pengalaman Kerja</label>
            <textarea
              rows={3}
              className="input-field"
              value={form.workExperience}
              onChange={(e) => setForm({ ...form, workExperience: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1.5">Sertifikasi</label>
            <input
              className="input-field"
              value={form.certifications}
              onChange={(e) => setForm({ ...form, certifications: e.target.value })}
            />
          </div>
          <div>
            <label className="font-semibold block mb-1.5">URL Portofolio</label>
            <input
              className="input-field"
              value={form.portfolioUrl}
              onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })}
              placeholder="https://..."
            />
          </div>
          <div>
            <label className="font-semibold block mb-1.5">URL LinkedIn</label>
            <input
              className="input-field"
              value={form.linkedinUrl}
              onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
              placeholder="https://linkedin.com/in/..."
            />
          </div>
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1.5">URL GitHub</label>
            <input
              className="input-field"
              value={form.githubUrl}
              onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
              placeholder="https://github.com/..."
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="btn-primary" disabled={saving}>
            <Save size={16} />
            <span>{saving ? 'Menyimpan...' : 'Simpan Profil'}</span>
          </button>
        </div>
      </form>

      {/* Uploaded CV Documents */}
      <div className="enterprise-card p-6 space-y-3">
        <h2 className="text-base font-bold m-0">Dokumen CV Tersimpan</h2>
        {documents.length === 0 ? (
          <p className="text-xs text-slate-500 m-0">Belum ada dokumen CV yang diunggah.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {documents.map((d) => (
              <div key={d.id} className="py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <FileText size={15} className="text-[#2563eb]" />
                  <span className="font-semibold">{d.file_name}</span>
                  <span className="text-slate-400">({Math.round(d.file_size / 1024)} KB)</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCv(d.id)}
                  className="text-rose-600 bg-transparent border-0 cursor-pointer p-1"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Password Management */}
      <form onSubmit={handleChangePassword} className="enterprise-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Lock size={16} className="text-[#2563eb]" />
          <h2 className="text-base font-bold m-0">Ubah Password</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="font-semibold block mb-1">Password Saat Ini</label>
            <input
              type="password"
              className="input-field"
              value={pwd.currentPassword}
              onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="font-semibold block mb-1">Password Baru</label>
            <input
              type="password"
              className="input-field"
              value={pwd.newPassword}
              onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })}
              minLength={8}
              required
            />
          </div>
          <div>
            <label className="font-semibold block mb-1">Konfirmasi Password Baru</label>
            <input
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
          <button type="submit" className="btn-secondary" disabled={savingPwd}>
            {savingPwd ? 'Memperbarui...' : 'Perbarui Password'}
          </button>
        </div>
      </form>
    </div>
  );
}
