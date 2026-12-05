import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, PlayCircle } from 'lucide-react';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { PageHeader } from '../components/common/UIPrimitives';
import EmptyState from '../components/common/EmptyState';
import SkeletonCard from '../components/common/SkeletonCard';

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
      addToast('Progres belajar berhasil diperbarui.', 'success');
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
        subtitle="Topik pendalaman dan soal latihan yang disusun berdasarkan hasil evaluasi wawancara Anda."
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      ) : materials.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Belum ada materi belajar tersusun"
          description="Selesaikan satu sesi wawancara agar sistem dapat menyiapkan topik belajar dan soal latihan sesuai kompetensi yang perlu diperkuat."
          actionLabel="Mulai Wawancara"
          onAction={onStartInterview}
        />
      ) : (
        <>
          <div className="surface-card p-5 sm:p-6 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-[var(--text-primary)]">
                Progres penyelesaian materi
              </span>
              <span className="font-mono-num text-xs font-semibold text-[var(--color-primary)]">
                {completedCount} dari {materials.length} selesai ({pct}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
              <div
                className="h-full bg-[var(--color-primary)] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {materials.map((mat) => (
              <article
                key={mat.id}
                className="surface-card p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)] text-xs font-medium">
                      {mat.competency_tag} / {mat.timeframe}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border ${
                        mat.priority === 'HIGH'
                          ? 'bg-[var(--color-danger-soft)] text-[var(--color-danger)] border-[var(--primitive-crimson-200)]'
                          : 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--primitive-amber-200)]'
                      }`}
                    >
                      Prioritas {mat.priority}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-[var(--text-primary)] m-0">
                    {mat.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed m-0">
                    {mat.explanation}
                  </p>

                  <div className="p-3.5 rounded-lg bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs">
                    <div className="font-semibold text-[var(--text-primary)] mb-1">
                      Latihan mandiri
                    </div>
                    <div className="text-[var(--text-secondary)] leading-relaxed">
                      {mat.practice_question}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                    {mat.progress_status === 'completed' ? (
                      <>
                        <CheckCircle2 size={15} className="text-[var(--color-primary)]" aria-hidden="true" />
                        <span className="text-[var(--color-primary)]">Selesai dipelajari</span>
                      </>
                    ) : mat.progress_status === 'in_progress' ? (
                      <>
                        <PlayCircle size={15} className="text-[var(--color-warning)]" aria-hidden="true" />
                        <span className="text-[var(--color-warning)]">Sedang dipelajari</span>
                      </>
                    ) : (
                      <>
                        <Clock size={15} aria-hidden="true" />
                        <span>Belum dimulai</span>
                      </>
                    )}
                  </span>

                  <label className="sr-only" htmlFor={`progress-${mat.id}`}>
                    Ubah status belajar untuk {mat.title}
                  </label>
                  <select
                    id={`progress-${mat.id}`}
                    className="input-field sm:w-auto text-xs py-2"
                    value={mat.progress_status}
                    onChange={(e) => handleStatusChange(mat.id, e.target.value)}
                  >
                    <option value="not_started">Belum dimulai</option>
                    <option value="in_progress">Sedang dipelajari</option>
                    <option value="completed">Tandai selesai</option>
                  </select>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
