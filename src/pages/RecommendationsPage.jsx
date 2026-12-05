import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, PlayCircle } from 'lucide-react';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { PageHeader } from '../components/common/UIPrimitives';
import EmptyState from '../components/common/EmptyState';

export default function RecommendationsPage({ onStartInterview }) {
  const { addToast } = useApp();
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api
      .getLearningGuide()
      .then(setMaterials)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStatusChange = async (materialId, status) => {
    try {
      await api.updateLearningProgress(materialId, status);
      setMaterials((prev) =>
        prev.map((m) => (m.id === materialId ? { ...m, progress_status: status } : m))
      );
      addToast('Progres belajar diperbarui.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const completedCount = materials.filter((m) => m.progress_status === 'completed').length;
  const pct = materials.length > 0 ? Math.round((completedCount / materials.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Panduan Belajar Personal"
        subtitle="Rekomendasi topik, materi penjelasan, dan latihan soal berdasarkan evaluasi wawancara Anda."
      />

      {!loading && materials.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Belum Ada Materi Belajar Personal"
          description="Ikuti sesi wawancara AI terlebih dahulu agar sistem dapat menyusun kurikulum belajar spesifik sesuai kompetensi yang perlu Anda tingkatkan."
          actionLabel="Mulai Wawancara AI"
          onAction={onStartInterview}
        />
      ) : (
        <>
          {/* Progress Bar Summary */}
          <div className="enterprise-card p-6 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Progres Penyelesaian Materi Belajar</span>
              <span className="text-[#2563eb]">{completedCount} dari {materials.length} selesai ({pct}%)</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {materials.map((mat) => (
              <div key={mat.id} className="enterprise-card p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#2563eb] text-[11px] font-bold">
                      {mat.competency_tag} • {mat.timeframe}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        mat.priority === 'HIGH'
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-amber-50 text-amber-600'
                      }`}
                    >
                      Prioritas {mat.priority}
                    </span>
                  </div>

                  <h3 className="text-base font-bold m-0">{mat.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed m-0">{mat.explanation}</p>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
                    <div className="font-bold text-slate-700 mb-1">Soal Latihan Mandiri:</div>
                    <div className="text-slate-600">{mat.practice_question}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    {mat.progress_status === 'completed' ? (
                      <>
                        <CheckCircle2 size={15} className="text-emerald-500" />
                        <span className="text-emerald-700">Selesai Dipelajari</span>
                      </>
                    ) : mat.progress_status === 'in_progress' ? (
                      <>
                        <PlayCircle size={15} className="text-blue-500" />
                        <span className="text-blue-700">Sedang Dipelajari</span>
                      </>
                    ) : (
                      <>
                        <Clock size={15} />
                        <span>Belum Dimulai</span>
                      </>
                    )}
                  </span>

                  <select
                    className="rounded-lg border border-slate-300 text-xs px-2.5 py-1.5 font-semibold bg-white"
                    value={mat.progress_status}
                    onChange={(e) => handleStatusChange(mat.id, e.target.value)}
                  >
                    <option value="not_started">Belum Dimulai</option>
                    <option value="in_progress">Sedang Dipelajari</option>
                    <option value="completed">Tandai Selesai</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
