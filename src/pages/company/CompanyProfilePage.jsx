import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader } from '../../components/common/UIPrimitives';
import CustomSelect from '../../components/common/CustomSelect';
import haptics from '../../utils/haptics';

const PROFILE_STATUS_OPTIONS = [
  { value: 'active', label: 'Aktif (Tampil di Daftar Lowongan)' },
  { value: 'inactive', label: 'Nonaktif' },
];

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
    haptics.confirm();
    try {
      setSaving(true);
      await api.updateCompanyProfile(form);
      await refreshMe();
      addToast('Profil perusahaan berhasil disimpan.', 'success');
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
        subtitle="Informasi ini ditampilkan kepada pencari kerja saat meninjau lowongan perusahaan Anda."
      />

      <form onSubmit={handleSubmit} className="surface-card p-5 sm:p-7 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="comp-name" className="field-label">
              Nama Perusahaan
            </label>
            <input
              id="comp-name"
              className="input-field"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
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
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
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
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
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
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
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
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              placeholder="https://perusahaan.co.id"
            />
          </div>
          <CustomSelect
            id="comp-status"
            label="Status Profil Perusahaan"
            value={form.profileStatus}
            onChange={(val) => setForm({ ...form, profileStatus: val })}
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
              onChange={(e) => setForm({ ...form, address: e.target.value })}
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
              onChange={(e) => setForm({ ...form, description: e.target.value })}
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
              onChange={(e) => setForm({ ...form, vision: e.target.value })}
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
              onChange={(e) => setForm({ ...form, mission: e.target.value })}
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" className="btn-primary w-full sm:w-auto" disabled={saving}>
            <Save size={17} aria-hidden="true" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Profil Perusahaan'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
