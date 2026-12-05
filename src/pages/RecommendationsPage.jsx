import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, PlayCircle } from 'lucide-react';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { PageHeader } from '../components/common/UIPrimitives';
import CustomSelect from '../components/common/CustomSelect';
import EmptyState from '../components/common/EmptyState';
import SkeletonCard from '../components/common/SkeletonCard';

const PROGRESS_OPTIONS = [
  { value: 'not_started', label: 'Belum dimulai' },
  { value: 'in_progress', label: 'Sedang dipelajari' },
  { value: 'completed', label: 'Tandai selesai' },
];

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
          <div className="surface-card p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-[var(--text-primary)]">
                Progres penyelesaian materi
              </span>
              <span className="font-mono-num text-xs font-semibold px-3 py-1 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]">
                {completedCount} dari {materials.length} selesai ({pct}%)
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[var(--md-surface-container-highest)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--md-primary)] transition-all"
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
                    <span className="px-3 py-1 rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] text-xs font-semibold">
                      {mat.competency_tag} / {mat.timeframe}
                    </span>
                    <span
                      className={`text-xs font-semibold px-3 py-1 rounded-full ${
                        mat.priority === 'HIGH'
                          ? 'bg-[var(--md-error-container)] text-[var(--md-on-error-container)]'
                          : 'bg-[var(--md-warning-container)] text-[var(--md-warning)]'
                      }`}
                    >
                      Prioritas {mat.priority}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] m-0">
                    {mat.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed m-0">
                    {mat.explanation}
                  </p>

                  <div className="p-4 rounded-2xl bg-[var(--md-surface-container)] text-xs">
                    <div className="font-semibold text-[var(--text-primary)] mb-1">
                      Latihan mandiri
                    </div>
                    <div className="text-[var(--text-secondary)] leading-relaxed">
                      {mat.practice_question}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[var(--card-border)]">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                    {mat.progress_status === 'completed' ? (
                      <>
                        <CheckCircle2 size={16} className="text-[var(--md-primary)]" aria-hidden="true" />
                        <span className="text-[var(--md-primary)]">Selesai dipelajari</span>
                      </>
                    ) : mat.progress_status === 'in_progress' ? (
                      <>
                        <PlayCircle size={16} className="text-[var(--md-warning)]" aria-hidden="true" />
                        <span className="text-[var(--md-warning)]">Sedang dipelajari</span>
                      </>
                    ) : (
                      <>
                        <Clock size={16} aria-hidden="true" />
                        <span>Belum dimulai</span>
                      </>
                    )}
                  </span>

                  <CustomSelect
                    id={`progress-${mat.id}`}
                    size="sm"
                    ariaLabel={`Ubah status belajar untuk ${mat.title}`}
                    value={mat.progress_status}
                    onChange={(val) => handleStatusChange(mat.id, val)}
                    options={PROGRESS_OPTIONS}
                    className="sm:w-48"
                  />
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
