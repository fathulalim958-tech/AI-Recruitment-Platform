import React, { useEffect, useState } from 'react';
import { Info, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, ScoreRing } from '../../components/common/UIPrimitives';
import EmptyState from '../../components/common/EmptyState';
import SkeletonCard from '../../components/common/SkeletonCard';
import haptics from '../../utils/haptics';

export default function CompanyCvScreeningPage({ onOpenApplicant }) {
  const { addToast } = useApp();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getCompanyCvScreening()
      .then(setItems)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Seleksi CV Pelamar"
        subtitle="Tinjau kesesuaian keahlian, pengalaman, dan pendidikan pelamar terhadap kualifikasi lowongan."
      />

      <div className="p-4 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-start gap-2.5 text-xs leading-relaxed">
        <Info size={17} className="shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          <strong>Catatan pendukung keputusan:</strong> Hasil seleksi CV disusun berdasarkan bukti tertulis pada dokumen kandidat dan bukan merupakan keputusan penerimaan otomatis.
        </span>
      </div>

      {loading ? (
        <SkeletonCard lines={5} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum ada data seleksi CV"
          description="Hasil analisis CV pelamar pada lowongan perusahaan Anda akan tampil otomatis di halaman ini."
        />
      ) : (
        <div className="space-y-4">
          {items.map((row) => {
            const sk = row.skills_analysis || {};
            return (
              <article
                key={row.application_id}
                className="surface-card p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
              >
                <div className="lg:col-span-3 flex flex-col items-center text-center p-4 rounded-3xl bg-[var(--md-surface-container)]">
                  <ScoreRing
                    score={row.match_score || 0}
                    size={96}
                    strokeWidth={8}
                    subtitle="Kecocokan"
                    color="var(--md-primary)"
                  />
                  <div className="font-display font-semibold text-sm text-[var(--text-primary)] mt-2.5">
                    {row.candidate_name}
                  </div>
                  <div className="text-xs text-[var(--md-primary)] font-semibold mt-0.5">
                    {row.job_title}
                  </div>
                </div>

                <div className="lg:col-span-9 space-y-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display font-semibold text-base text-[var(--text-primary)]">
                      Ringkasan Bukti dari CV
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        onOpenApplicant(row.application_id);
                      }}
                      className="btn-tonal text-xs px-4"
                    >
                      <span>Buka Profil Pelamar</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>

                  <p className="text-sm text-[var(--text-secondary)] m-0 leading-relaxed">
                    {row.ai_explanation ||
                      'Pelamar mengirimkan biodata manual tanpa melampirkan analisis CV.'}
                  </p>

                  {row.analysis_id && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="p-3.5 rounded-2xl bg-[var(--md-surface-container)] text-[var(--text-secondary)]">
                          <strong className="text-[var(--text-primary)]">Keahlian:</strong>{' '}
                          {sk.skillsMatchExplanation || '-'}
                        </div>
                        <div className="p-3.5 rounded-2xl bg-[var(--md-surface-container)] text-[var(--text-secondary)]">
                          <strong className="text-[var(--text-primary)]">Pengalaman:</strong>{' '}
                          {sk.experienceMatchExplanation || '-'}
                        </div>
                        <div className="p-3.5 rounded-2xl bg-[var(--md-surface-container)] text-[var(--text-secondary)]">
                          <strong className="text-[var(--text-primary)]">Pendidikan:</strong>{' '}
                          {sk.educationMatchExplanation || '-'}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div className="space-y-1.5">
                          <div className="font-semibold text-[var(--md-primary)] flex items-center gap-1.5">
                            <CheckCircle2 size={15} aria-hidden="true" />
                            <span>Kekuatan Teridentifikasi</span>
                          </div>
                          <ul className="pl-4 m-0 text-[var(--text-secondary)] space-y-1">
                            {(row.strengths || []).slice(0, 3).map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="space-y-1.5">
                          <div className="font-semibold text-[var(--md-warning)] flex items-center gap-1.5">
                            <AlertCircle size={15} aria-hidden="true" />
                            <span>Kualifikasi Belum Terpenuhi</span>
                          </div>
                          <ul className="pl-4 m-0 text-[var(--text-secondary)] space-y-1">
                            {(row.missing_qualifications || []).slice(0, 3).map((m, i) => (
                              <li key={i}>{m}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
