import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader } from '../../components/common/UIPrimitives';

export default function CompanyProfilePage() {
  const { addToast, refreshMe } = useApp();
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
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.getCompanyProfile().then((p) => {
      if (!p) return;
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
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.updateCompanyProfile(form);
      await refreshMe();
      addToast('Profil perusahaan berhasil diperbarui.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Profil Perusahaan"
        subtitle="Informasi profil perusahaan ini akan tampil kepada kandidat saat melamar lowongan."
      />

      <form onSubmit={handleSubmit} className="enterprise-card p-6 sm:p-8 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="font-semibold block mb-1.5">Nama Perusahaan *</label>
            <input
              className="input-field"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="font-semibold block mb-1.5">Bidang Industri</label>
            <input
              className="input-field"
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
              placeholder="Contoh: Teknologi Informasi, Finansial, Manufaktur"
            />
          </div>
          <div>
            <label className="font-semibold block mb-1.5">Email Kontak Rekrutmen</label>
            <input
              type="email"
              className="input-field"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            />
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
            <label className="font-semibold block mb-1.5">Website Resmi</label>
            <input
              className="input-field"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              placeholder="https://perusahaan.co.id"
            />
          </div>
          <div>
            <label className="font-semibold block mb-1.5">Status Profil Perusahaan</label>
            <select
              className="input-field"
              value={form.profileStatus}
              onChange={(e) => setForm({ ...form, profileStatus: e.target.value })}
            >
              <option value="active">Aktif (Tampil di Daftar Lowongan)</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1.5">Alamat Kantor</label>
            <input
              className="input-field"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="font-semibold block mb-1.5">Deskripsi Perusahaan</label>
            <textarea
              rows={3}
              className="input-field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Jelaskan profil singkat dan budaya kerja perusahaan..."
            />
          </div>
          <div>
            <label className="font-semibold block mb-1.5">Visi Perusahaan</label>
            <textarea
              rows={2}
              className="input-field"
              value={form.vision}
              onChange={(e) => setForm({ ...form, vision: e.target.value })}
            />
          </div>
          <div>
            <label className="font-semibold block mb-1.5">Misi Perusahaan</label>
            <textarea
              rows={2}
              className="input-field"
              value={form.mission}
              onChange={(e) => setForm({ ...form, mission: e.target.value })}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="btn-primary" disabled={saving}>
            <Save size={16} />
            <span>{saving ? 'Menyimpan...' : 'Simpan Profil Perusahaan'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
