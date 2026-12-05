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
      addToast('Status pelamar & tinjauan HR berhasil disimpan.', 'success');
      setReviewModalOpen(false);
      const refreshed = await api.getCompanyApplicantDetail(selectedAppId);
      setDetail(refreshed);
      loadList();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  // =========================================================
  // APPLICANT ASSESSMENT DETAIL VIEW (Matching Screen 9!)
  // =========================================================
  if (selectedAppId && detail) {
    const { application: app, cvAnalysis, interview, assessment, questionsAndAnswers } = detail;
    const effectiveScore = assessment?.hr_override_score ?? assessment?.overall_score ?? 0;

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => onSelectApp(null)}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-[#2563eb] bg-transparent border-0 cursor-pointer"
          >
            <ArrowLeft size={16} />
            <span>Kembali ke Daftar</span>
          </button>

          <button type="button" onClick={() => setReviewModalOpen(true)} className="btn-primary">
            <ClipboardEdit size={16} />
            <span>Tinjau HR</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Candidate Summary Card (Matching Screen 9) */}
          <div className="lg:col-span-4 enterprise-card p-6 text-center space-y-4">
            <div className="w-20 h-20 rounded-full bg-[#0f2143] text-white text-2xl font-extrabold flex items-center justify-center mx-auto">
              {app.full_name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-extrabold m-0">{app.full_name}</h2>
              <div className="text-xs font-semibold text-[#2563eb] mt-0.5">{app.job_title}</div>
              <div className="mt-2">
                <StatusBadge status={app.status} />
              </div>
            </div>

            {cvAnalysis && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                Skor CV: {cvAnalysis.match_score}/100
              </div>
            )}

            <div className="text-left text-xs text-slate-600 space-y-2 pt-3 border-t border-slate-100">
              <div>
                <div className="text-slate-400">Melamar pada</div>
                <div className="font-semibold text-slate-800">
                  {new Date(app.created_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </div>
              </div>
              {interview && (
                <div>
                  <div className="text-slate-400">Wawancara AI</div>
                  <div className="font-semibold text-slate-800">
                    {interview.completed_at
                      ? `${new Date(interview.completed_at).toLocaleDateString('id-ID')} (${Math.max(
                          1,
                          Math.round((interview.duration_seconds || 60) / 60)
                        )} mnt)`
                      : 'Belum Selesai'}
                  </div>
                </div>
              )}
              {app.hr_notes && (
                <div className="p-2.5 rounded-lg bg-slate-50">
                  <div className="font-bold text-slate-700">Catatan HR:</div>
                  <div>{app.hr_notes}</div>
                </div>
              )}
            </div>
          </div>

          {/* Right Tabbed Card: Hasil AI Assessment | Detail Kandidat | Transkrip */}
          <div className="lg:col-span-8 enterprise-card p-6 space-y-5">
            <div className="flex gap-6 border-b border-slate-200 text-sm font-bold">
              {[
                { id: 'assessment', label: 'Hasil AI Assessment' },
                { id: 'candidate', label: 'Detail Kandidat & CV' },
                { id: 'transcript', label: 'Transkrip Wawancara' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`pb-3 border-b-2 bg-transparent border-x-0 border-t-0 cursor-pointer ${
                    activeTab === t.id
                      ? 'border-[#2563eb] text-[#2563eb]'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === 'assessment' && (
              <div className="space-y-6">
                {!assessment ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Kandidat belum menyelesaikan sesi wawancara AI untuk lowongan ini.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                      <div className="md:col-span-4 flex flex-col items-center">
                        <ScoreRing score={effectiveScore} size={126} strokeWidth={10} subtitle="/100" />
                      </div>
                      <div className="md:col-span-8 space-y-2.5">
                        {[
                          ['Komunikasi', assessment.communication_score],
                          ['Problem Solving', assessment.problem_solving_score],
                          ['Technical Skill', assessment.technical_score],
                          ['Pemahaman Konsep', assessment.conceptual_score],
                        ].map(([lbl, sc]) => (
                          <div key={lbl} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50">
                            <span className="flex items-center gap-2 font-semibold text-slate-700">
                              <CheckCircle2 size={15} className="text-emerald-500" />
                              {lbl}
                            </span>
                            <span className="font-extrabold text-[#0f172a]">{sc}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 space-y-2">
                        <div className="text-xs font-bold text-emerald-700">Kelebihan</div>
                        <ul className="pl-4 m-0 space-y-1 text-xs text-slate-700">
                          {(assessment.strengths || []).map((s, i) => <li key={i}>{s}</li>)}
                        </ul>
                      </div>
                      <div className="p-4 rounded-xl bg-rose-50/50 border border-rose-100 space-y-2">
                        <div className="text-xs font-bold text-rose-700">Area Peningkatan</div>
                        <ul className="pl-4 m-0 space-y-1 text-xs text-slate-700">
                          {(assessment.improvement_areas || []).map((w, i) => <li key={i}>{w}</li>)}
                        </ul>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'candidate' && (
              <div className="space-y-4 text-xs text-slate-700">
                <div><strong>Email:</strong> {app.email} | <strong>Telepon:</strong> {app.phone || '-'}</div>
                <div><strong>Pendidikan:</strong> {app.education || '-'}</div>
                <div><strong>Keahlian:</strong> {app.skills || '-'}</div>
                <div><strong>Pengalaman Kerja:</strong> {app.work_experience || '-'}</div>
                {cvAnalysis && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="font-bold text-[#2563eb]">Penjelasan AI CV Screening:</div>
                    <p className="m-0">{cvAnalysis.ai_explanation}</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'transcript' && (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {questionsAndAnswers.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada transkrip wawancara.</p>
                ) : (
                  questionsAndAnswers.map((qa) => (
                    <div key={qa.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs space-y-1.5">
                      <div className="font-bold text-[#2563eb]">P{qa.turn_number} ({qa.stage}): {qa.question_text}</div>
                      <div><strong>Jawaban:</strong> {qa.answer_text || '[Dilewati]'}</div>
                      {qa.answer_summary && (
                        <div className="text-[11px] text-slate-500">Evaluasi AI: {qa.answer_summary}</div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Human HR Review Modal */}
        <Modal
          open={reviewModalOpen}
          title="Tinjauan HR & Pembaruan Status Pelamar"
          onClose={() => setReviewModalOpen(false)}
        >
          <form onSubmit={handleSaveReview} className="space-y-4 text-xs">
            <div>
              <label className="font-semibold block mb-1.5">Status Lamaran</label>
              <select
                className="input-field"
                value={reviewForm.status}
                onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}
              >
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold block mb-1.5">
                Koreksi Skor Manusia / HR Override (Opsional, 0–100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                className="input-field"
                value={reviewForm.hrOverrideScore}
                onChange={(e) => setReviewForm({ ...reviewForm, hrOverrideScore: e.target.value })}
                placeholder="Kosongkan untuk tetap memakai skor AI"
              />
            </div>

            <div>
              <label className="font-semibold block mb-1.5">Catatan Evaluasi HR</label>
              <textarea
                rows={3}
                className="input-field"
                value={reviewForm.hrNotes}
                onChange={(e) => setReviewForm({ ...reviewForm, hrNotes: e.target.value })}
                placeholder="Tambahkan catatan keputusan atau feedback tim rekrutmen..."
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewModalOpen(false)} className="btn-secondary">Batal</button>
              <button type="submit" className="btn-primary">Simpan Keputusan HR</button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // =========================================================
  // APPLICANTS TABLE LIST
  // =========================================================
  const filtered = applicants
    .filter((a) => {
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (
        search &&
        !`${a.candidate_name} ${a.candidate_email} ${a.job_title}`.toLowerCase().includes(search.toLowerCase())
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
        title="Manajemen Pelamar"
        subtitle="Kelola seluruh pelamar yang melamar ke lowongan perusahaan Anda."
      />

      {!loading && applicants.length === 0 ? (
        <EmptyState
          title="Belum Ada Pelamar"
          description="Pelamar yang mengirimkan lamaran ke lowongan perusahaan Anda akan otomatis muncul di halaman ini."
        />
      ) : (
        <div className="enterprise-card p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
              <input
                className="input-field pl-9"
                placeholder="Cari nama, email, posisi..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="input-field"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">Semua Status Lamaran</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              className="input-field"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="newest">Urutkan: Terbaru</option>
              <option value="score">Urutkan: Skor Wawancara Tertinggi</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                  <th className="py-3 pr-4">Kandidat</th>
                  <th className="py-3 px-3">Posisi</th>
                  <th className="py-3 px-3">Skor CV</th>
                  <th className="py-3 px-3">Skor Wawancara</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4">
                      <div className="font-bold text-[#0f172a]">{a.candidate_name}</div>
                      <div className="text-xs text-slate-500">{a.candidate_email}</div>
                    </td>
                    <td className="py-3.5 px-3 font-medium">{a.job_title}</td>
                    <td className="py-3.5 px-3 text-xs font-bold">
                      {a.cv_match_score != null ? `${a.cv_match_score}/100` : '-'}
                    </td>
                    <td className="py-3.5 px-3 text-xs font-bold text-[#2563eb]">
                      {a.interview_score != null ? `${a.interview_score}/100` : 'Belum Selesai'}
                    </td>
                    <td className="py-3.5 px-3">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectApp(a.id)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#2563eb] bg-transparent border-0 cursor-pointer"
                      >
                        <span>Detail</span>
                        <ArrowRight size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
