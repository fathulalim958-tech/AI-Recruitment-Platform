import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Search, Power } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge, Modal } from '../../components/common/UIPrimitives';
import EmptyState from '../../components/common/EmptyState';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const EMPTY_JOB = {
  title: '',
  department: 'IT',
  employmentType: 'Full-time',
  location: 'Jakarta',
  description: '',
  responsibilities: '',
  minEducation: 'S1 / D3',
  minExperience: 'Minimal 1 Tahun / Fresh Graduate',
  interviewLanguage: 'id',
  status: 'active',
  requirementsText: '',
  technicalSkillsText: '',
  softSkillsText: '',
  competenciesText: 'Kompetensi Teknis, Problem Solving, Komunikasi',
};

export default function CompanyJobsPage() {
  const { addToast } = useApp();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingJobId, setEditingJobId] = useState(null);
  const [form, setForm] = useState(EMPTY_JOB);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const loadJobs = () => {
    setLoading(true);
    api
      .listCompanyJobs()
      .then(setJobs)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditingJobId(null);
    setForm(EMPTY_JOB);
    setModalOpen(true);
  };

  const openEdit = (job) => {
    setEditingJobId(job.id);
    setForm({
      title: job.title,
      department: job.department,
      employmentType: job.employment_type,
      location: job.location,
      description: job.description,
      responsibilities: job.responsibilities || '',
      minEducation: job.min_education || '',
      minExperience: job.min_experience || '',
      interviewLanguage: job.interview_language || 'id',
      status: job.status,
      requirementsText: (job.requirements || []).join('\n'),
      technicalSkillsText: (job.technicalSkills || []).join(', '),
      softSkillsText: (job.softSkills || []).join(', '),
      competenciesText: (job.competencies || []).map((c) => c.name).join(', '),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const comps = form.competenciesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      title: form.title,
      department: form.department,
      employmentType: form.employmentType,
      location: form.location,
      description: form.description,
      responsibilities: form.responsibilities,
      minEducation: form.minEducation,
      minExperience: form.minExperience,
      interviewLanguage: form.interviewLanguage,
      status: form.status,
      requirements: form.requirementsText.split('\n').map((s) => s.trim()).filter(Boolean),
      technicalSkills: form.technicalSkillsText.split(',').map((s) => s.trim()).filter(Boolean),
      softSkills: form.softSkillsText.split(',').map((s) => s.trim()).filter(Boolean),
      competencies: comps.map((name) => ({
        name,
        weight: Math.max(10, Math.round(100 / Math.max(1, comps.length))),
      })),
    };

    try {
      setSaving(true);
      if (editingJobId) {
        await api.updateCompanyJob(editingJobId, payload);
        addToast('Lowongan berhasil diperbarui.', 'success');
      } else {
        await api.createCompanyJob(payload);
        addToast('Lowongan kerja baru berhasil dipublikasikan!', 'success');
      }
      setModalOpen(false);
      loadJobs();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (job) => {
    const next = job.status === 'active' ? 'inactive' : 'active';
    try {
      await api.toggleCompanyJobStatus(job.id, next);
      loadJobs();
      addToast(`Status lowongan diubah menjadi ${next === 'active' ? 'Aktif' : 'Nonaktif'}.`, 'info');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.deleteCompanyJob(deleteId);
      setDeleteId(null);
      loadJobs();
      addToast('Lowongan berhasil dihapus.', 'info');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const filtered = jobs.filter((j) => {
    if (statusFilter !== 'ALL' && j.status !== statusFilter) return false;
    if (search && !`${j.title} ${j.department} ${j.location}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen Lowongan"
        subtitle="Kelola lowongan pekerjaan di perusahaan Anda."
        action={
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus size={16} />
            <span>Buat Lowongan</span>
          </button>
        }
      />

      {!loading && jobs.length === 0 ? (
        <EmptyState
          title="Belum Ada Lowongan Kerja"
          description="Publikasikan lowongan pertama perusahaan Anda agar pencari kerja dapat melamar dan mengikuti wawancara AI."
          actionLabel="+ Buat Lowongan Pertama"
          onAction={openCreate}
        />
      ) : (
        <div className="enterprise-card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
              <input
                className="input-field pl-9"
                placeholder="Cari posisi atau departemen..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="input-field sm:w-48"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
              <option value="archived">Diarsipkan</option>
            </select>
          </div>

          {/* Table Matching Screen 8 */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                  <th className="py-3 pr-4">Posisi</th>
                  <th className="py-3 px-3">Departemen</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Pelamar</th>
                  <th className="py-3 px-3">Tanggal Dibuat</th>
                  <th className="py-3 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4">
                      <div className="font-bold text-[#0f172a]">{job.title}</div>
                      <div className="text-xs text-slate-500">{job.location} • {job.employment_type}</div>
                    </td>
                    <td className="py-3.5 px-3 text-slate-700">{job.department}</td>
                    <td className="py-3.5 px-3">
                      <StatusBadge status={job.status} />
                    </td>
                    <td className="py-3.5 px-3 font-bold text-[#0f172a]">{job.applicant_count || 0}</td>
                    <td className="py-3.5 px-3 text-xs text-slate-500">
                      {new Date(job.created_at).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(job)}
                          className="p-1.5 rounded-lg text-[#2563eb] hover:bg-blue-50 bg-transparent border-0 cursor-pointer"
                          title="Edit Lowongan"
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(job)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
                          title={job.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                        >
                          <Power size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteId(job.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 bg-transparent border-0 cursor-pointer"
                          title="Hapus Lowongan"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Vacancy Modal */}
      <Modal
        open={modalOpen}
        title={editingJobId ? 'Edit Lowongan Kerja' : 'Buat Lowongan Kerja Baru'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="font-semibold block mb-1">Judul Posisi *</label>
              <input
                className="input-field"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Contoh: Frontend Developer"
                required
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Departemen *</label>
              <input
                className="input-field"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="IT / Data / Design / HR"
                required
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Tipe Pekerjaan</label>
              <select
                className="input-field"
                value={form.employmentType}
                onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
              >
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
                <option value="Internship">Internship</option>
                <option value="Remote">Remote</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Lokasi</label>
              <input
                className="input-field"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Pendidikan Minimum</label>
              <input
                className="input-field"
                value={form.minEducation}
                onChange={(e) => setForm({ ...form, minEducation: e.target.value })}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Pengalaman Minimum</label>
              <input
                className="input-field"
                value={form.minExperience}
                onChange={(e) => setForm({ ...form, minExperience: e.target.value })}
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Bahasa Wawancara AI</label>
              <select
                className="input-field"
                value={form.interviewLanguage}
                onChange={(e) => setForm({ ...form, interviewLanguage: e.target.value })}
              >
                <option value="id">Bahasa Indonesia</option>
                <option value="en">Bahasa Inggris</option>
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Status Publikasi</label>
              <select
                className="input-field"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
                <option value="archived">Diarsipkan</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-semibold block mb-1">Deskripsi Pekerjaan *</label>
            <textarea
              rows={3}
              className="input-field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="font-semibold block mb-1">Keahlian Teknis Wajib (pisahkan koma)</label>
              <input
                className="input-field"
                value={form.technicalSkillsText}
                onChange={(e) => setForm({ ...form, technicalSkillsText: e.target.value })}
                placeholder="React, TypeScript, REST API"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Soft Skills (pisahkan koma)</label>
              <input
                className="input-field"
                value={form.softSkillsText}
                onChange={(e) => setForm({ ...form, softSkillsText: e.target.value })}
                placeholder="Komunikasi, Kolaborasi Tim"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold block mb-1">Kompetensi yang Dievaluasi Pewawancara AI (pisahkan koma)</label>
            <input
              className="input-field"
              value={form.competenciesText}
              onChange={(e) => setForm({ ...form, competenciesText: e.target.value })}
            />
          </div>

          <div>
            <label className="font-semibold block mb-1">Kualifikasi Tambahan (1 baris per poin)</label>
            <textarea
              rows={2}
              className="input-field"
              value={form.requirementsText}
              onChange={(e) => setForm({ ...form, requirementsText: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Batal</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : editingJobId ? 'Simpan Perubahan' : 'Publikasikan Lowongan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Hapus Lowongan Kerja?"
        description="Seluruh data lowongan ini akan dihapus dari perusahaan Anda."
        confirmLabel="Hapus"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
