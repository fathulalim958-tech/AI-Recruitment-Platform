import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Search,
  CheckCircle2,
  ArrowRight,
  ClipboardEdit,
} from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, ScoreRing, StatusBadge, Modal } from '../../components/common/UIPrimitives';
import EmptyState from '../../components/common/EmptyState';
import SkeletonCard from '../../components/common/SkeletonCard';

const STATUS_OPTIONS = [
  'Applied',
  'CV Screening',
  'Interview Pending',
  'Interview Completed',
  'HR Review',
  'Shortlisted',
  'Accepted',
  'Rejected',
];

export default function CompanyApplicantsPage({ selectedAppId = null, onSelectApp }) {
  const { addToast } = useApp();
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');

  const [detail, setDetail] = useState(null);
  const [activeTab, setActiveTab] = useState('assessment');
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewForm, setReviewForm] = useState({ status: 'HR Review', hrNotes: '', hrOverrideScore: '' });

  const loadList = () => {
    setLoading(true);
    api
      .listCompanyApplicants()
      .then(setApplicants)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedAppId) {
      setDetail(null);
      return;
    }
    api
      .getCompanyApplicantDetail(selectedAppId)
      .then((res) => {
        setDetail(res);
        setReviewForm({
          status: res.application.status,
          hrNotes: res.application.hr_notes || '',
          hrOverrideScore: res.assessment?.hr_override_score ?? '',
        });
      })
      .catch((err) => addToast(err.message, 'error'));
  }, [selectedAppId, addToast]);

  const handleSaveReview = async (e) => {
    e.preventDefault();
    try {
      await api.reviewCompanyApplicant(selectedAppId, {
        status: reviewForm.status,
        hrNotes: reviewForm.hrNotes,
        hrOverrideScore:
          reviewForm.hrOverrideScore === '' ? null : Number(reviewForm.hrOverrideScore),
      });
      addToast('Status pelamar dan tinjauan HR berhasil disimpan.', 'success');
      setReviewModalOpen(false);
      const refreshed = await api.getCompanyApplicantDetail(selectedAppId);
      setDetail(refreshed);
      loadList();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (selectedAppId && detail) {
    const { application: app, cvAnalysis, interview, assessment, questionsAndAnswers } = detail;
    const effectiveScore = assessment?.hr_override_score ?? assessment?.overall_score ?? 0;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectApp(null)}
            className="btn-ghost px-2.5 text-sm"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Kembali ke Daftar Pelamar</span>
          </button>

          <button type="button" onClick={() => setReviewModalOpen(true)} className="btn-primary">
            <ClipboardEdit size={16} aria-hidden="true" />
            <span>Tinjau &amp; Perbarui Status</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-4 surface-card p-6 text-center space-y-4">
            <div
              aria-hidden="true"
              className="w-16 h-16 rounded-xl bg-[var(--bg-rail)] text-white text-xl font-semibold flex items-center justify-center mx-auto"
            >
              {app.full_name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="font-display text-xl font-semibold m-0">{app.full_name}</h1>
              <div className="text-xs font-semibold text-[var(--color-primary)] mt-1">
                {app.job_title}
              </div>
              <div className="mt-2.5">
                <StatusBadge status={app.status} />
              </div>
            </div>

            {cvAnalysis && (
              <div className="p-3 rounded-lg bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)] text-[var(--color-primary)] font-mono-num text-xs font-semibold">
                Skor Kecocokan CV: {cvAnalysis.match_score}/100
              </div>
            )}

            <div className="text-left text-xs text-[var(--text-secondary)] space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
              <div>
                <div className="text-[var(--text-muted)]">Tanggal melamar</div>
                <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                  {new Date(app.created_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </div>
              </div>
              {interview && (
                <div>
                  <div className="text-[var(--text-muted)]">Sesi wawancara</div>
                  <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                    {interview.completed_at
                      ? `${new Date(interview.completed_at).toLocaleDateString('id-ID')} (${Math.max(
                          1,
                          Math.round((interview.duration_seconds || 60) / 60)
                        )} mnt)`
                      : 'Belum selesai'}
                  </div>
                </div>
              )}
              {app.hr_notes && (
                <div className="p-3 rounded-lg bg-[var(--bg-page)] border border-[var(--border-subtle)]">
                  <div className="font-semibold text-[var(--text-primary)] mb-1">Catatan HR</div>
                  <div className="leading-relaxed">{app.hr_notes}</div>
                </div>
              )}
            </div>
          </aside>

          <section className="lg:col-span-8 surface-card p-5 sm:p-6 space-y-5">
            <div
              role="tablist"
              aria-label="Detail evaluasi pelamar"
              className="flex flex-wrap gap-2 sm:gap-5 border-b border-[var(--border-subtle)]"
            >
              {[
                { id: 'assessment', label: 'Hasil Evaluasi' },
                { id: 'candidate', label: 'Profil & CV' },
                { id: 'transcript', label: 'Transkrip Wawancara' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`min-h-[44px] pb-3 px-2 border-b-2 bg-transparent border-x-0 border-t-0 text-sm font-semibold transition-colors ${
                    activeTab === t.id
                      ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === 'assessment' && (
              <div className="space-y-6">
                {!assessment ? (
                  <p className="text-sm text-[var(--text-secondary)] py-6 text-center m-0">
                    Kandidat belum menyelesaikan sesi wawancara untuk lowongan ini.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                      <div className="md:col-span-4 flex flex-col items-center">
                        <ScoreRing
                          score={effectiveScore}
                          size={126}
                          strokeWidth={10}
                          subtitle="/100"
                          color="var(--color-primary)"
                        />
                      </div>
                      <div className="md:col-span-8 space-y-2.5">
                        {[
                          ['Komunikasi', assessment.communication_score],
                          ['Pemecahan Masalah', assessment.problem_solving_score],
                          ['Keahlian Teknis', assessment.technical_score],
                          ['Pemahaman Konsep', assessment.conceptual_score],
                        ].map(([lbl, sc]) => (
                          <div
                            key={lbl}
                            className="flex items-center justify-between text-xs p-3 rounded-lg bg-[var(--bg-page)] border border-[var(--border-subtle)]"
                          >
                            <span className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                              <CheckCircle2
                                size={15}
                                className="text-[var(--color-primary)]"
                                aria-hidden="true"
                              />
                              {lbl}
                            </span>
                            <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                              {sc}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div className="p-4 rounded-xl bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)] space-y-2">
                        <div className="text-xs font-semibold text-[var(--color-primary)]">
                          Kelebihan
                        </div>
                        <ul className="pl-4 m-0 space-y-1 text-xs text-[var(--text-primary)]">
                          {(assessment.strengths || []).map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-4 rounded-xl bg-[var(--color-danger-soft)] border border-[var(--primitive-crimson-200)] space-y-2">
                        <div className="text-xs font-semibold text-[var(--color-danger)]">
                          Area Peningkatan
                        </div>
                        <ul className="pl-4 m-0 space-y-1 text-xs text-[var(--text-primary)]">
                          {(assessment.improvement_areas || []).map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'candidate' && (
              <div className="space-y-3.5 text-sm text-[var(--text-secondary)]">
                <div>
                  <strong className="text-[var(--text-primary)]">Email:</strong> {app.email} /{' '}
                  <strong className="text-[var(--text-primary)]">Telepon:</strong> {app.phone || '-'}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">Pendidikan:</strong>{' '}
                  {app.education || '-'}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">Keahlian:</strong>{' '}
                  {app.skills || '-'}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">Pengalaman Kerja:</strong>{' '}
                  {app.work_experience || '-'}
                </div>
                {cvAnalysis && (
                  <div className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] space-y-1.5">
                    <div className="text-xs font-semibold text-[var(--color-primary)]">
                      Ringkasan Seleksi CV
                    </div>
                    <p className="m-0 leading-relaxed">{cvAnalysis.ai_explanation}</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'transcript' && (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {questionsAndAnswers.length === 0 ? (
                  <p className="text-sm text-[var(--text-secondary)] m-0">
                    Belum ada transkrip wawancara untuk kandidat ini.
                  </p>
                ) : (
                  questionsAndAnswers.map((qa) => (
                    <article
                      key={qa.id}
                      className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs space-y-1.5"
                    >
                      <div className="font-semibold text-[var(--color-primary)]">
                        P{qa.turn_number} ({qa.stage}): {qa.question_text}
                      </div>
                      <div className="text-[var(--text-primary)] leading-relaxed">
                        <strong>Jawaban:</strong> {qa.answer_text || '[Dilewati]'}
                      </div>
                      {qa.answer_summary && (
                        <div className="text-[var(--text-secondary)] pt-1 border-t border-[var(--border-subtle)]">
                          Catatan evaluasi: {qa.answer_summary}
                        </div>
                      )}
                    </article>
                  ))
                )}
              </div>
            )}
          </section>
        </div>

        <Modal
          open={reviewModalOpen}
          title="Tinjauan HR & Pembaruan Status"
          onClose={() => setReviewModalOpen(false)}
        >
          <form onSubmit={handleSaveReview} className="space-y-4">
            <div>
              <label htmlFor="hr-status" className="text-sm font-medium block mb-1.5">
                Status Lamaran
              </label>
              <select
                id="hr-status"
                className="input-field"
                value={reviewForm.status}
                onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="hr-score" className="text-sm font-medium block mb-1.5">
                Koreksi Skor HR (Opsional, 0 hingga 100)
              </label>
              <input
                id="hr-score"
                type="number"
                min={0}
                max={100}
                className="input-field"
                value={reviewForm.hrOverrideScore}
                onChange={(e) => setReviewForm({ ...reviewForm, hrOverrideScore: e.target.value })}
                placeholder="Kosongkan untuk mempertahankan skor sistem"
              />
            </div>

            <div>
              <label htmlFor="hr-notes" className="text-sm font-medium block mb-1.5">
                Catatan Evaluasi HR
              </label>
              <textarea
                id="hr-notes"
                rows={3}
                className="input-field"
                value={reviewForm.hrNotes}
                onChange={(e) => setReviewForm({ ...reviewForm, hrNotes: e.target.value })}
                placeholder="Tambahkan pertimbangan atau catatan keputusan tim rekrutmen..."
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setReviewModalOpen(false)} className="btn-secondary">
                Batal
              </button>
              <button type="submit" className="btn-primary">
                Simpan Keputusan HR
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  const filtered = applicants
    .filter((a) => {
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (
        search &&
        !`${a.candidate_name} ${a.candidate_email} ${a.job_title}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'score') return (b.interview_score || 0) - (a.interview_score || 0);
      return new Date(b.created_at) - new Date(a.created_at);
    });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daftar Pelamar"
        subtitle="Kelola berkas lamaran, skor seleksi CV, dan hasil wawancara kandidat di perusahaan Anda."
      />

      {loading ? (
        <SkeletonCard lines={6} />
      ) : applicants.length === 0 ? (
        <EmptyState
          title="Belum ada pelamar masuk"
          description="Kandidat yang melamar ke lowongan aktif perusahaan Anda akan tampil otomatis di halaman ini."
        />
      ) : (
        <div className="surface-card p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <label htmlFor="app-search" className="sr-only">
                Cari pelamar
              </label>
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                id="app-search"
                className="input-field pl-10"
                placeholder="Cari nama, email, atau posisi..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="app-status" className="sr-only">
                Filter status lamaran
              </label>
              <select
                id="app-status"
                className="input-field"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">Semua Status Lamaran</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="app-sort" className="sr-only">
                Urutkan pelamar
              </label>
              <select
                id="app-sort"
                className="input-field"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="newest">Urutkan: Terbaru</option>
                <option value="score">Urutkan: Skor Wawancara Tertinggi</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-6 text-center m-0">
              Tidak ada pelamar yang cocok dengan filter saat ini.
            </p>
          ) : (
            <>
              <div className="space-y-3 md:hidden">
                {filtered.map((a) => (
                  <article
                    key={a.id}
                    className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                          {a.candidate_name}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] truncate">
                          {a.job_title}
                        </div>
                      </div>
                      <StatusBadge status={a.status} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span className="font-mono-num">
                        CV: {a.cv_match_score != null ? `${a.cv_match_score}/100` : '-'}
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--color-primary)]">
                        Wawancara: {a.interview_score != null ? `${a.interview_score}/100` : 'Belum'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectApp(a.id)}
                      className="btn-secondary w-full text-xs"
                    >
                      <span>Buka Detail Pelamar</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </article>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                      <th className="py-3 pr-4">Kandidat</th>
                      <th className="py-3 px-3">Posisi</th>
                      <th className="py-3 px-3">Skor CV</th>
                      <th className="py-3 px-3">Skor Wawancara</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 pl-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {filtered.map((a) => (
                      <tr key={a.id} className="hover:bg-[var(--bg-page)] transition-colors">
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-[var(--text-primary)]">
                            {a.candidate_name}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {a.candidate_email}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 font-medium text-[var(--text-primary)]">
                          {a.job_title}
                        </td>
                        <td className="py-3.5 px-3 font-mono-num text-xs font-semibold text-[var(--text-primary)]">
                          {a.cv_match_score != null ? `${a.cv_match_score}/100` : '-'}
                        </td>
                        <td className="py-3.5 px-3 font-mono-num text-xs font-semibold text-[var(--color-primary)]">
                          {a.interview_score != null ? `${a.interview_score}/100` : 'Belum selesai'}
                        </td>
                        <td className="py-3.5 px-3">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="py-3.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => onSelectApp(a.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline bg-transparent border-0 min-h-[44px] px-2"
                          >
                            <span>Detail</span>
                            <ArrowRight size={13} aria-hidden="true" />
                          </button>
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
    </div>
  );
}
