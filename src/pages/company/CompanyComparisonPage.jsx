import React, { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';
import EmptyState from '../../components/common/EmptyState';

export default function CompanyComparisonPage({ onOpenApplicant }) {
  const { addToast } = useApp();
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listCompanyJobs()
      .then((list) => {
        setJobs(list);
        const firstId = list[0]?.id ? String(list[0].id) : '';
        setSelectedJobId(firstId);
      })
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  useEffect(() => {
    api
      .getCompanyComparison(selectedJobId)
      .then(setCandidates)
      .catch((err) => addToast(err.message, 'error'));
  }, [selectedJobId, addToast]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analisis & Perbandingan Kandidat"
        subtitle="Bandingkan performa kompetensi pelamar pada lowongan pekerjaan yang sama secara objektif."
        action={
          jobs.length > 0 && (
            <select
              className="input-field min-w-56"
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
            >
              <option value="">Semua Lowongan</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>{j.title}</option>
              ))}
            </select>
          )
        }
      />

      <div className="p-3.5 rounded-xl bg-slate-100 text-xs text-slate-700 flex items-start gap-2">
        <Info size={15} className="text-[#2563eb] shrink-0 mt-0.5" />
        <span>
          Tabel perbandingan ini menyajikan skor bukti kompetensi dan pengalaman relevan untuk membantu evaluasi tim HR—keputusan akhir rekrutmen sepenuhnya berada di tangan perusahaan.
        </span>
      </div>

      {!loading && candidates.length === 0 ? (
        <EmptyState
          title="Belum Ada Kandidat untuk Dibandingkan"
          description="Pilih lowongan yang telah memiliki pelamar untuk membandingkan skor kompetensi mereka."
        />
      ) : (
        <div className="enterprise-card p-6 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 font-bold text-slate-500 uppercase">
                <th className="py-3 pr-4">Kandidat &amp; Posisi</th>
                <th className="py-3 px-2">CV Match</th>
                <th className="py-3 px-2">Teknis</th>
                <th className="py-3 px-2">Problem Solving</th>
                <th className="py-3 px-2">Komunikasi</th>
                <th className="py-3 px-2">Konsep</th>
                <th className="py-3 px-2">Total Skor</th>
                <th className="py-3 pl-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {candidates.map((c) => (
                <tr
                  key={c.application_id}
                  onClick={() => onOpenApplicant(c.application_id)}
                  className="hover:bg-blue-50/40 cursor-pointer"
                >
                  <td className="py-3.5 pr-4">
                    <div className="font-bold text-sm text-[#0f172a]">{c.candidate_name}</div>
                    <div className="text-slate-500">{c.job_title}</div>
                  </td>
                  <td className="py-3.5 px-2 font-semibold">{c.cv_match_score}%</td>
                  <td className="py-3.5 px-2">{c.technical_score}</td>
                  <td className="py-3.5 px-2">{c.problem_solving_score}</td>
                  <td className="py-3.5 px-2">{c.communication_score}</td>
                  <td className="py-3.5 px-2">{c.conceptual_score}</td>
                  <td className="py-3.5 px-2 font-extrabold text-[#2563eb] text-sm">{c.overall_score}/100</td>
                  <td className="py-3.5 pl-2">
                    <StatusBadge status={c.application_status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
