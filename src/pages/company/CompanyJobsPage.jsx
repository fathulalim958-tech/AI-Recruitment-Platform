import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Search,
  Power,
  RotateCcw,
  Sparkles,
  MoreHorizontal,
  SlidersHorizontal,
  MapPin,
} from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { useBreadcrumbTitle } from '../../contexts/BreadcrumbContext';
import { PageHeader, Modal } from '../../components/common/UIPrimitives';
import CustomSelect from '../../components/common/CustomSelect';
import EmptyState from '../../components/common/EmptyState';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import SkeletonCard from '../../components/common/SkeletonCard';
import haptics from '../../utils/haptics';

const TEST_JOB_PRESETS = [
  {
    title: 'Frontend Developer',
    department: 'Teknologi Informasi',
    employmentType: 'Full-time',
    location: 'Jakarta / Hybrid',
    salaryRange: 'Rp 8.000.000 - Rp 12.000.000',
    description:
      'Mengembangkan antarmuka web modern yang responsif, cepat, dan mudah digunakan bersama tim produk dan backend.',
    technicalSkillsText: 'React, JavaScript, TypeScript, Tailwind CSS, REST API',
    interviewLanguage: 'id',
    status: 'active',
    rubricWeights: {
      technical_accuracy: 25,
      conceptual_understanding: 20,
      answer_relevance: 20,
      problem_solving: 15,
      communication: 10,
      integrity: 10,
    },
  },
  {
    title: 'Backend Developer',
    department: 'Teknologi Informasi',
    employmentType: 'Full-time',
    location: 'Bandung / Remote',
    salaryRange: 'Rp 9.000.000 - Rp 14.000.000',
    description:
      'Merancang dan memelihara API yang aman, skalabel, serta mengelola basis data PostgreSQL untuk mendukung kebutuhan bisnis.',
    technicalSkillsText: 'Node.js, Express, PostgreSQL, REST API, Git',
    interviewLanguage: 'id',
    status: 'active',
    rubricWeights: {
      technical_accuracy: 30,
      conceptual_understanding: 20,
      answer_relevance: 15,
      problem_solving: 15,
      communication: 10,
      integrity: 10,
    },
  },
  {
    title: 'Data Analyst',
    department: 'Data & Analitik',
    employmentType: 'Full-time',
    location: 'Jakarta',
    salaryRange: 'Rp 7.500.000 - Rp 11.000.000',
    description:
      'Mengolah dan menganalisis data perusahaan untuk menghasilkan laporan dan insight yang mendukung pengambilan keputusan strategis.',
    technicalSkillsText: 'SQL, Python, Excel, Power BI, Data Visualization',
    interviewLanguage: 'id',
    status: 'active',
    rubricWeights: {
      technical_accuracy: 20,
      conceptual_understanding: 20,
      answer_relevance: 20,
      problem_solving: 20,
      communication: 10,
      integrity: 10,
    },
  },
];

const DEFAULT_RUBRIC_WEIGHTS = {
  technical_accuracy: 25,
  conceptual_understanding: 20,
  answer_relevance: 20,
  problem_solving: 15,
  communication: 10,
  integrity: 10,
};

const RUBRIC_FIELDS = [
  { key: 'technical_accuracy', label: 'Akurasi Teknis (%)' },
  { key: 'conceptual_understanding', label: 'Pemahaman Konsep (%)' },
  { key: 'answer_relevance', label: 'Relevansi Jawaban (%)' },
  { key: 'problem_solving', label: 'Pemecahan Masalah (%)' },
  { key: 'communication', label: 'Komunikasi (%)' },
  { key: 'integrity', label: 'Integritas (%)' },
];

function createEmptyJob() {
  return {
    title: '',
    department: 'Teknologi Informasi',
    employmentType: 'Full-time',
    location: 'Jakarta',
    salaryRange: '',
    description: '',
    responsibilities: '',
    minEducation: 'S1 / D3',
    minExperience: 'Minimal 1 Tahun / Fresh Graduate',
    interviewLanguage: 'id',
    status: 'active',
    requirementsText: '',
    technicalSkillsText: '',
    softSkillsText: '',
    competenciesText: 'Kompetensi Teknis, Pemecahan Masalah, Komunikasi',
    rubricWeights: { ...DEFAULT_RUBRIC_WEIGHTS },
  };
}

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

function countActiveCriteria(weights) {
  const w = weights || DEFAULT_RUBRIC_WEIGHTS;
  const count = RUBRIC_FIELDS.filter((f) => Number(w[f.key] ?? 0) > 0).length;
  return count > 0 ? count : 5;
}

function formatCriteriaTooltip(weights) {
  const w = weights || DEFAULT_RUBRIC_WEIGHTS;
  return RUBRIC_FIELDS.filter((f) => Number(w[f.key] ?? 0) > 0)
    .map((f) => `${f.label.replace(' (%)', '')}: ${Number(w[f.key])}%`)
    .join(' · ');
}

function JobStatusBadge({ status }) {
  const normalized = String(status || '').toLowerCase();
  let label = 'Draft';
  let cls =
    'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300';
  let dot = 'bg-amber-500';

  if (normalized === 'active') {
    label = 'Aktif';
    cls =
      'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300';
    dot = 'bg-emerald-500';
  } else if (normalized === 'archived' || normalized === 'closed') {
    label = 'Ditutup';
    cls =
      'bg-rose-500/15 text-rose-700 border-rose-500/30 dark:text-rose-300';
    dot = 'bg-rose-500';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${cls}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export default function CompanyJobsPage() {
  const { addToast } = useApp();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [openMenuId, setOpenMenuId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingJobId, setEditingJobId] = useState(null);
  const [editingBreadcrumbLabel, setEditingBreadcrumbLabel] = useState('');
  const [form, setForm] = useState(createEmptyJob);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [presetIndex, setPresetIndex] = useState(0);

  useEffect(() => {
    if (openMenuId === null) return undefined;
    const handleOutside = (e) => {
      if (!e.target.closest('[data-job-action-menu]')) {
        setOpenMenuId(null);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMenuId]);

  const handleAutofillTestJob = () => {
    haptics.tap();
    const preset = TEST_JOB_PRESETS[presetIndex % TEST_JOB_PRESETS.length];
    setPresetIndex((prev) => prev + 1);
    setForm((prev) => ({
      ...prev,
      title: preset.title,
      department: preset.department,
      employmentType: preset.employmentType,
      location: preset.location,
      salaryRange: preset.salaryRange,
      description: preset.description,
      technicalSkillsText: preset.technicalSkillsText,
      interviewLanguage: preset.interviewLanguage,
      status: preset.status,
      rubricWeights: { ...preset.rubricWeights },
    }));
    addToast(`Form diisi otomatis dengan contoh posisi "${preset.title}".`, 'info');
  };

  useBreadcrumbTitle(
    modalOpen ? (editingJobId ? `Edit: ${editingBreadcrumbLabel}` : 'Lowongan Baru') : ''
  );

  const loadJobs = useCallback(() => {
    setLoading(true);
    api
      .listCompanyJobs()
      .then(setJobs)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const closeModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  const openCreate = () => {
    setEditingJobId(null);
    setEditingBreadcrumbLabel('');
    setForm(createEmptyJob());
    setModalOpen(true);
  };

  const openEdit = (job) => {
    const savedWeights = job.rubric_weights || DEFAULT_RUBRIC_WEIGHTS;
    setEditingJobId(job.id);
    setEditingBreadcrumbLabel(job.title || 'Lowongan');
    setForm({
      title: job.title || '',
      department: job.department || '',
      employmentType: job.employment_type || 'Full-time',
      location: job.location || '',
      salaryRange: job.salary_range || '',
      description: job.description || '',
      responsibilities: job.responsibilities || '',
      minEducation: job.min_education || '',
      minExperience: job.min_experience || '',
      interviewLanguage: job.interview_language || 'id',
      status: job.status || 'active',
      requirementsText: (job.requirements || []).join('\n'),
      technicalSkillsText: (job.technicalSkills || []).join(', '),
      softSkillsText: (job.softSkills || []).join(', '),
      competenciesText: (job.competencies || []).map((c) => c.name).join(', '),
      rubricWeights: {
        technical_accuracy: savedWeights.technical_accuracy ?? 25,
        conceptual_understanding: savedWeights.conceptual_understanding ?? 20,
        answer_relevance: savedWeights.answer_relevance ?? 20,
        problem_solving: savedWeights.problem_solving ?? 15,
        communication: savedWeights.communication ?? 10,
        integrity: savedWeights.integrity ?? 0,
      },
    });
    setModalOpen(true);
  };

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const updateWeight = (key, rawValue) => {
    const cleaned = rawValue === '' ? '' : Math.max(0, Math.min(100, Number(rawValue)));
    setForm((prev) => ({
      ...prev,
      rubricWeights: {
        ...prev.rubricWeights,
        [key]: cleaned,
      },
    }));
  };

  const resetWeights = () => {
    haptics.tap();
    setForm((prev) => ({
      ...prev,
      rubricWeights: { ...DEFAULT_RUBRIC_WEIGHTS },
    }));
  };

  const numericWeights = {
    technical_accuracy: Number(form.rubricWeights.technical_accuracy) || 0,
    conceptual_understanding: Number(form.rubricWeights.conceptual_understanding) || 0,
    answer_relevance: Number(form.rubricWeights.answer_relevance) || 0,
    problem_solving: Number(form.rubricWeights.problem_solving) || 0,
    communication: Number(form.rubricWeights.communication) || 0,
    integrity: Number(form.rubricWeights.integrity) || 0,
  };

  const totalWeight =
    numericWeights.technical_accuracy +
    numericWeights.conceptual_understanding +
    numericWeights.answer_relevance +
    numericWeights.problem_solving +
    numericWeights.communication +
    numericWeights.integrity;

  const handleSave = async (e) => {
    e.preventDefault();
    haptics.confirm();

    if (totalWeight !== 100) {
      haptics.warning();
      addToast(`Total bobot penilaian harus tepat 100% (saat ini ${totalWeight}%).`, 'error');
      return;
    }

    const comps = form.competenciesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      title: form.title,
      department: form.department,
      employmentType: form.employmentType,
      location: form.location,
      salaryRange: form.salaryRange,
      description: form.description,
      responsibilities: form.responsibilities,
      minEducation: form.minEducation,
      minExperience: form.minExperience,
      interviewLanguage: form.interviewLanguage,
      status: form.status,
      requirements: form.requirementsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      technicalSkills: form.technicalSkillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      softSkills: form.softSkillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      rubricWeights: numericWeights,
      competencies: comps.map((name) => ({
        name,
        weight: Math.max(10, Math.round(100 / Math.max(1, comps.length))),
      })),
    };

    try {
      setSaving(true);
      if (editingJobId) {
        await api.updateCompanyJob(editingJobId, payload);
        addToast('Lowongan dan bobot penilaian berhasil diperbarui.', 'success');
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
    if (
      search &&
      !`${j.title} ${j.department} ${j.location}`.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lowongan Kerja"
        subtitle="Publikasikan posisi baru, atur kualifikasi serta bobot penilaian wawancara per posisi, dan pantau jumlah pelamar."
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
          description="Publikasikan lowongan pertama perusahaan Anda lengkap dengan bobot penilaiannya agar pencari kerja dapat melamar."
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
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                id="jobs-search"
                type="search"
                className="input-field input-field-with-icon pl-11"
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
                {filtered.map((job) => {
                  const w = job.rubric_weights || DEFAULT_RUBRIC_WEIGHTS;
                  const criteriaCount = countActiveCriteria(w);
                  return (
                    <article
                      key={job.id}
                      className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                            {job.title}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                            {job.department}
                          </div>
                          {job.salary_range && (
                            <div className="text-xs font-medium text-[var(--md-primary)] mt-1">
                              {job.salary_range}
                            </div>
                          )}
                        </div>
                        <JobStatusBadge status={job.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={13} className="text-[var(--text-muted)]" aria-hidden="true" />
                          {job.location} · {job.employment_type}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]"
                          title={formatCriteriaTooltip(w)}
                        >
                          <SlidersHorizontal size={12} className="text-[var(--text-muted)]" aria-hidden="true" />
                          {criteriaCount} Kriteria
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                          {job.applicant_count || 0} Pelamar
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
                          aria-label={
                            job.status === 'active'
                              ? `Nonaktifkan ${job.title}`
                              : `Aktifkan ${job.title}`
                          }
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
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto lg:overflow-visible">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--card-border)] bg-[var(--md-surface-container)]/60 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      <th className="py-3.5 pl-4 pr-4">Posisi</th>
                      <th className="py-3.5 px-3">Departemen</th>
                      <th className="py-3.5 px-3">Lokasi &amp; Tipe Kerja</th>
                      <th className="py-3.5 px-3 text-center">Pelamar</th>
                      <th className="py-3.5 px-3 text-center">Bobot Penilaian</th>
                      <th className="py-3.5 px-3 text-center">Status</th>
                      <th className="py-3.5 pl-3 pr-4 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--card-border)]">
                    {filtered.map((job) => {
                      const w = job.rubric_weights || DEFAULT_RUBRIC_WEIGHTS;
                      const criteriaCount = countActiveCriteria(w);
                      const isMenuOpen = openMenuId === job.id;
                      return (
                        <tr key={job.id} className="hover:bg-[var(--state-hover)] transition-colors">
                          <td className="py-4 pl-4 pr-4">
                            <div className="font-semibold text-[var(--text-primary)] leading-snug">
                              {job.title}
                            </div>
                            {job.salary_range && (
                              <div className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                                {job.salary_range}
                              </div>
                            )}
                          </td>
                          <td className="py-4 px-3 text-sm text-[var(--text-secondary)]">
                            {job.department || '-'}
                          </td>
                          <td className="py-4 px-3">
                            <div className="text-sm font-medium text-[var(--text-primary)]">
                              {job.location || '-'}
                            </div>
                            <div className="text-xs text-[var(--text-muted)] mt-0.5">
                              {job.employment_type || '-'}
                            </div>
                          </td>
                          <td className="py-4 px-3 text-center">
                            <span className="inline-flex items-center justify-center min-w-[2.25rem] px-2.5 py-1 rounded-lg bg-[var(--md-surface-container)] tabular-nums text-sm font-bold text-[var(--text-primary)]">
                              {Number(job.applicant_count || 0)}
                            </span>
                          </td>
                          <td className="py-4 px-3 text-center">
                            <span
                              title={formatCriteriaTooltip(w)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--md-surface-container)] text-[var(--text-secondary)] border border-[var(--card-border)] whitespace-nowrap"
                            >
                              <SlidersHorizontal size={12} className="text-[var(--md-primary)]" aria-hidden="true" />
                              <span>{criteriaCount} Kriteria</span>
                            </span>
                          </td>
                          <td className="py-4 px-3 text-center">
                            <JobStatusBadge status={job.status} />
                          </td>
                          <td className="py-4 pl-3 pr-4 text-center">
                            <div className="relative inline-block" data-job-action-menu>
                              <button
                                type="button"
                                onClick={() => {
                                  haptics.tap();
                                  setOpenMenuId((prev) => (prev === job.id ? null : job.id));
                                }}
                                aria-haspopup="menu"
                                aria-expanded={isMenuOpen}
                                aria-label={`Menu aksi untuk ${job.title}`}
                                className="icon-btn text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              >
                                <MoreHorizontal size={18} aria-hidden="true" />
                              </button>

                              {isMenuOpen && (
                                <div
                                  role="menu"
                                  className="absolute right-0 mt-1.5 w-48 rounded-xl bg-[var(--menu-bg)] border border-[var(--card-border)] shadow-lg py-1.5 z-30 text-left"
                                >
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      openEdit(job);
                                    }}
                                    className="w-full px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--state-hover)] flex items-center gap-2.5 border-0 bg-transparent cursor-pointer"
                                  >
                                    <Edit3 size={14} className="text-[var(--md-primary)]" aria-hidden="true" />
                                    <span>Edit Lowongan</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      handleToggleStatus(job);
                                    }}
                                    className="w-full px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--state-hover)] flex items-center gap-2.5 border-0 bg-transparent cursor-pointer"
                                  >
                                    <Power size={14} className="text-[var(--text-secondary)]" aria-hidden="true" />
                                    <span>
                                      {job.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                                    </span>
                                  </button>
                                  <div className="my-1 border-t border-[var(--card-border)]" />
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setDeleteId(job.id);
                                    }}
                                    className="w-full px-3.5 py-2 text-xs font-medium text-[var(--md-error)] hover:bg-[var(--md-error-container)]/50 flex items-center gap-2.5 border-0 bg-transparent cursor-pointer"
                                  >
                                    <Trash2 size={14} aria-hidden="true" />
                                    <span>Hapus Lowongan</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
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
        onClose={closeModal}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--md-surface-container)] border border-[var(--card-border)]">
            <span className="text-xs text-[var(--text-secondary)]">
              Ingin cepat mencoba? Isi seluruh kolom dengan data contoh.
            </span>
            <button
              type="button"
              onClick={handleAutofillTestJob}
              className="btn-tonal text-xs px-3.5 min-h-[34px]"
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>Isi Otomatis</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="job-title" className="field-label">
                Judul Posisi
              </label>
              <input
                id="job-title"
                type="text"
                className="input-field"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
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
                type="text"
                className="input-field"
                value={form.department}
                onChange={(e) => updateField('department', e.target.value)}
                placeholder="Teknologi Informasi / Data / Produk / HR"
                required
              />
            </div>
            <CustomSelect
              id="job-type"
              label="Tipe Pekerjaan"
              value={form.employmentType}
              onChange={(val) => updateField('employmentType', val)}
              options={EMPLOYMENT_TYPE_OPTIONS}
            />
            <div>
              <label htmlFor="job-location" className="field-label">
                Lokasi Kerja
              </label>
              <input
                id="job-location"
                type="text"
                className="input-field"
                value={form.location}
                onChange={(e) => updateField('location', e.target.value)}
                placeholder="Jakarta / Hybrid / Remote"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="job-salary" className="field-label">
                Rentang Gaji (Opsional)
              </label>
              <input
                id="job-salary"
                type="text"
                className="input-field"
                value={form.salaryRange}
                onChange={(e) => updateField('salaryRange', e.target.value)}
                placeholder="Misalnya: Rp 8.000.000 - Rp 12.000.000 (kosongkan jika dirahasiakan)"
              />
            </div>
            <CustomSelect
              id="job-lang"
              label="Bahasa Wawancara"
              value={form.interviewLanguage}
              onChange={(val) => updateField('interviewLanguage', val)}
              options={LANGUAGE_OPTIONS}
            />
            <CustomSelect
              id="job-status"
              label="Status Publikasi"
              value={form.status}
              onChange={(val) => updateField('status', val)}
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
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Jelaskan lingkup peran dan kualifikasi singkat..."
              required
            />
          </div>

          <div>
            <label htmlFor="job-tech" className="field-label">
              Keahlian Teknis Wajib (pisahkan koma)
            </label>
            <input
              id="job-tech"
              type="text"
              className="input-field"
              value={form.technicalSkillsText}
              onChange={(e) => updateField('technicalSkillsText', e.target.value)}
              placeholder="React, TypeScript, REST API"
            />
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  Bobot Penilaian Wawancara Lowongan Ini
                </div>
                <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                  Atur persentase lima aspek evaluasi kandidat khusus posisi ini. Total seluruh bobot wajib 100%.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={resetWeights}
                  className="btn-ghost text-xs px-3 min-h-[34px]"
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Reset Default</span>
                </button>
                <span
                  className={`font-mono-num text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap ${
                    totalWeight === 100
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                      : 'bg-[var(--md-error-container)] text-[var(--md-on-error-container)]'
                  }`}
                >
                  Total: {totalWeight}%
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {RUBRIC_FIELDS.map(({ key, label }) => (
                <div key={key} className="flex flex-col justify-between gap-1.5">
                  <label
                    htmlFor={`job-weight-${key}`}
                    className="text-xs font-medium text-[var(--text-secondary)] leading-snug m-0"
                  >
                    {label}
                  </label>
                  <input
                    id={`job-weight-${key}`}
                    type="number"
                    min={0}
                    max={100}
                    className="input-field font-mono-num text-center"
                    value={form.rubricWeights[key]}
                    onChange={(e) => updateWeight(key, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <button type="button" onClick={closeModal} className="btn-ghost">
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
