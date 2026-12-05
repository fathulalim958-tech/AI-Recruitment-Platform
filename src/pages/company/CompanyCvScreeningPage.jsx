import React, { useEffect, useState } from 'react';
import { Info, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, ScoreRing } from '../../components/common/UIPrimitives';
import EmptyState from '../../components/common/EmptyState';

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
        title="AI CV Screening"
        subtitle="Evaluasi kecocokan keahlian, pengalaman, dan pendidikan pelamar terhadap kualifikasi spesifik lowongan."
      />

      <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex items-start gap-2.5 text-xs text-slate-700">
        <Info size={16} className="text-[#2563eb] shrink-0 mt-0.5" />
        <span>
          <strong>Catatan Pendukung Keputusan:</strong> Hasil AI CV Screening ini disajikan sebagai bahan pertimbangan objektif berbasis bukti pada dokumen CV, bukan keputusan penerimaan otomatis.
        </span>
      </div>

      {!loading && items.length === 0 ? (
        <EmptyState
          title="Belum Ada Data CV Screening"
          description="Hasil analisis CV pelamar pada lowongan perusahaan Anda akan otomatis tampil di sini."
        />
      ) : (
        <div className="space-y-4">
          {items.map((row) => {
            const sk = row.skills_analysis || {};
            return (
              <div key={row.application_id} className="enterprise-card p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-3 flex flex-col items-center text-center border-b lg:border-b-0 lg:border-r border-slate-100 pb-4 lg:pb-0 lg:pr-4">
                  <ScoreRing score={row.match_score || 0} size={96} strokeWidth={8} subtitle="Kecocokan" />
                  <div className="font-extrabold text-sm mt-2">{row.candidate_name}</div>
                  <div className="text-xs text-[#2563eb] font-semibold">{row.job_title}</div>
                </div>

                <div className="lg:col-span-9 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">Penjelasan AI &amp; Bukti dari CV</span>
                    <button
                      type="button"
                      onClick={() => onOpenApplicant(row.application_id)}
                      className="inline-flex items-center gap-1 font-bold text-[#2563eb] bg-transparent border-0 cursor-pointer"
                    >
                      <span>Buka Profil Pelamar</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>

                  <p className="text-slate-600 m-0 leading-relaxed">
                    {row.ai_explanation || 'Pelamar menggunakan biodata manual tanpa melampirkan analisis CV.'}
                  </p>

                  {row.analysis_id && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="p-2.5 rounded-lg bg-slate-50">
                          <strong>Keahlian:</strong> {sk.skillsMatchExplanation || '-'}
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50">
                          <strong>Pengalaman:</strong> {sk.experienceMatchExplanation || '-'}
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50">
                          <strong>Pendidikan:</strong> {sk.educationMatchExplanation || '-'}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <div className="font-bold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 size={13} />
                            <span>Kekuatan Teridentifikasi</span>
                          </div>
                          <ul className="pl-4 m-0 text-slate-600 space-y-0.5">
                            {(row.strengths || []).slice(0, 3).map((s, i) => <li key={i}>{s}</li>)}
                          </ul>
                        </div>
                        <div className="space-y-1">
                          <div className="font-bold text-amber-700 flex items-center gap-1">
                            <AlertCircle size={13} />
                            <span>Kualifikasi Belum Terpenuhi</span>
                          </div>
                          <ul className="pl-4 m-0 text-slate-600 space-y-0.5">
                            {(row.missing_qualifications || []).slice(0, 3).map((m, i) => <li key={i}>{m}</li>)}
                          </ul>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
