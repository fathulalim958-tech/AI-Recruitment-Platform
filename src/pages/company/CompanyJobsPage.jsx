import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Search, Power } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { useBreadcrumbTitle } from '../../contexts/BreadcrumbContext';
import { PageHeader, StatusBadge, Modal } from '../../components/common/UIPrimitives';
import CustomSelect from '../../components/common/CustomSelect';
import EmptyState from '../../components/common/EmptyState';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import SkeletonCard from '../../components/common/SkeletonCard';
import haptics from '../../utils/haptics';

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

const FILTER_STATUS_OPTIONS = [
  { value: 'ALL', label: 'Semua Status' },
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Nonaktif' },
  { value: 'archived', label: 'Diarsipkan' },
];

const EMPLOYMENT_TYPE_OPTIONS = [
  { value: 'Full-time', label: 'Full-time' },
  { value: 'Part-time', label: 'Part-time' },
  { value: 'Contract', label: 'Contract' },
  { value: 'Internship', label: 'Internship' },
  { value: 'Remote', label: 'Remote' },
];

const LANGUAGE_OPTIONS = [
  { value: 'id', label: 'Bahasa Indonesia' },
  { value: 'en', label: 'Bahasa Inggris' },
];

const PUBLISH_STATUS_OPTIONS = [
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Nonaktif' },
  { value: 'archived', label: 'Diarsipkan' },
];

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

  useBreadcrumbTitle(
    modalOpen ? (editingJobId && form.title ? `Edit: ${form.title}` : 'Lowongan Baru') : ''
  );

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
    haptics.confirm();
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
        addToast('Lowongan kerja baru berhasil dipublikasikan.', 'success');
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
    haptics.confirm();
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
      addToast('Lowongan telah dihapus.', 'info');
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
        title="Lowongan Kerja"
        subtitle="Publikasikan posisi baru, atur kompetensi wawancara, dan pantau jumlah pelamar per lowongan."
        action={
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus size={17} aria-hidden="true" />
            <span>Buat Lowongan</span>
          </button>
        }
      />

      {loading ? (
        <SkeletonCard lines={5} />
      ) : jobs.length === 0 ? (
        <EmptyState
          title="Belum ada lowongan kerja"
          description="Publikasikan lowongan pertama perusahaan Anda agar pencari kerja dapat melamar dan mengikuti sesi wawancara."
          actionLabel="Buat Lowongan Pertama"
          onAction={openCreate}
        />
      ) : (
        <div className="surface-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-md">
              <label htmlFor="jobs-search" className="sr-only">
                Cari posisi atau departemen
              </label>
              <Search
                size={17}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                id="jobs-search"
                className="input-field pl-11"
                placeholder="Cari posisi, departemen, atau lokasi..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="sm:w-52">
              <CustomSelect
                id="jobs-status"
                ariaLabel="Filter status lowongan"
                value={statusFilter}
                onChange={setStatusFilter}
                options={FILTER_STATUS_OPTIONS}
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-6 text-center m-0">
              Tidak ada lowongan yang sesuai dengan pencarian saat ini.
            </p>
          ) : (
            <>
              <div className="space-y-3 md:hidden">
                {filtered.map((job) => (
                  <article
                    key={job.id}
                    className="p-4 rounded-2xl bg-[var(--md-surface-container)] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                          {job.title}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                          {job.department} / {job.location} ({job.employment_type})
                        </div>
                      </div>
                      <StatusBadge status={job.status} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                        {job.applicant_count || 0} pelamar
                      </span>
                      <span>
                        {new Date(job.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pt-2.5 border-t border-[var(--card-border)]">
                      <button
                        type="button"
                        onClick={() => openEdit(job)}
                        className="btn-tonal flex-1 text-xs"
                      >
                        <Edit3 size={14} aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(job)}
                        className="icon-btn bg-[var(--md-surface-container-highest)]"
                        aria-label={job.status === 'active' ? `Nonaktifkan ${job.title}` : `Aktifkan ${job.title}`}
                      >
                        <Power size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(job.id)}
                        className="icon-btn bg-[var(--md-error-container)] text-[var(--md-on-error-container)]"
                        aria-label={`Hapus ${job.title}`}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--card-border)] text-xs font-semibold text-[var(--text-muted)]">
                      <th className="py-3 pr-4">Posisi</th>
                      <th className="py-3 px-3">Departemen</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Pelamar</th>
                      <th className="py-3 px-3">Tanggal Dibuat</th>
                      <th className="py-3 pl-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--card-border)]">
                    {filtered.map((job) => (
                      <tr key={job.id} className="hover:bg-[var(--state-hover)] transition-colors">
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-[var(--text-primary)]">{job.title}</div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {job.location} / {job.employment_type}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-[var(--text-secondary)]">{job.department}</td>
                        <td className="py-3.5 px-3">
                          <StatusBadge status={job.status} />
                        </td>
                        <td className="py-3.5 px-3 font-mono-num font-semibold text-[var(--text-primary)]">
                          {job.applicant_count || 0}
                        </td>
                        <td className="py-3.5 px-3 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                          {new Date(job.created_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3.5 pl-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(job)}
                              className="icon-btn text-[var(--md-primary)]"
                              aria-label={`Edit lowongan ${job.title}`}
                              title="Edit lowongan"
                            >
                              <Edit3 size={17} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(job)}
                              className="icon-btn"
                              aria-label={job.status === 'active' ? `Nonaktifkan ${job.title}` : `Aktifkan ${job.title}`}
                              title={job.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                            >
                              <Power size={17} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteId(job.id)}
                              className="icon-btn text-[var(--md-error)] hover:bg-[var(--md-error-container)] hover:text-[var(--md-on-error-container)]"
                              aria-label={`Hapus lowongan ${job.title}`}
                              title="Hapus lowongan"
                            >
                              <Trash2 size={17} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingJobId ? 'Edit Lowongan Kerja' : 'Buat Lowongan Kerja Baru'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="job-title" className="field-label">
                Judul Posisi
              </label>
              <input
                id="job-title"
                className="input-field"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Misalnya: Frontend Developer"
                required
              />
            </div>
            <div>
              <label htmlFor="job-dept" className="field-label">
                Departemen
              </label>
              <input
                id="job-dept"
                className="input-field"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="IT / Data / Design / HR"
                required
              />
            </div>
            <CustomSelect
              id="job-type"
              label="Tipe Pekerjaan"
              value={form.employmentType}
              onChange={(val) => setForm({ ...form, employmentType: val })}
              options={EMPLOYMENT_TYPE_OPTIONS}
            />
            <div>
              <label htmlFor="job-location" className="field-label">
                Lokasi
              </label>
              <input
                id="job-location"
                className="input-field"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="job-edu" className="field-label">
                Pendidikan Minimum
              </label>
              <input
                id="job-edu"
                className="input-field"
                value={form.minEducation}
                onChange={(e) => setForm({ ...form, minEducation: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="job-exp" className="field-label">
                Pengalaman Minimum
              </label>
              <input
                id="job-exp"
                className="input-field"
                value={form.minExperience}
                onChange={(e) => setForm({ ...form, minExperience: e.target.value })}
              />
            </div>
            <CustomSelect
              id="job-lang"
              label="Bahasa Wawancara"
              value={form.interviewLanguage}
              onChange={(val) => setForm({ ...form, interviewLanguage: val })}
              options={LANGUAGE_OPTIONS}
            />
            <CustomSelect
              id="job-status"
              label="Status Publikasi"
              value={form.status}
              onChange={(val) => setForm({ ...form, status: val })}
              options={PUBLISH_STATUS_OPTIONS}
            />
          </div>

          <div>
            <label htmlFor="job-desc" className="field-label">
              Deskripsi Pekerjaan
            </label>
            <textarea
              id="job-desc"
              rows={3}
              className="input-field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="job-tech" className="field-label">
                Keahlian Teknis Wajib (pisahkan koma)
              </label>
              <input
                id="job-tech"
                className="input-field"
                value={form.technicalSkillsText}
                onChange={(e) => setForm({ ...form, technicalSkillsText: e.target.value })}
                placeholder="React, TypeScript, REST API"
              />
            </div>
            <div>
              <label htmlFor="job-soft" className="field-label">
                Soft Skills (pisahkan koma)
              </label>
              <input
                id="job-soft"
                className="input-field"
                value={form.softSkillsText}
                onChange={(e) => setForm({ ...form, softSkillsText: e.target.value })}
                placeholder="Komunikasi, Kolaborasi Tim"
              />
            </div>
          </div>

          <div>
            <label htmlFor="job-comp" className="field-label">
              Kompetensi Wawancara (pisahkan koma)
            </label>
            <input
              id="job-comp"
              className="input-field"
              value={form.competenciesText}
              onChange={(e) => setForm({ ...form, competenciesText: e.target.value })}
            />
          </div>

          <div>
            <label htmlFor="job-req" className="field-label">
              Kualifikasi Tambahan (1 baris per poin)
            </label>
            <textarea
              id="job-req"
              rows={2}
              className="input-field"
              value={form.requirementsText}
              onChange={(e) => setForm({ ...form, requirementsText: e.target.value })}
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-ghost">
              Batal
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : editingJobId ? 'Simpan Perubahan' : 'Publikasikan Lowongan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Hapus lowongan kerja?"
        description="Seluruh data lowongan ini akan dihapus dari daftar perusahaan Anda."
        confirmLabel="Hapus Lowongan"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
