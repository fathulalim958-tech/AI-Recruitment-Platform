import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';
import EmptyState from '../../components/common/EmptyState';

export default function CompanyInterviewsPage({ onOpenApplicant }) {
  const { addToast } = useApp();
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listCompanyApplicants()
      .then((rows) => setApplicants(rows.filter((r) => r.interview_id)))
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hasil Wawancara AI"
        subtitle="Tinjau hasil evaluasi kompetensi dan transkrip lengkap wawancara AI para kandidat."
      />

      {!loading && applicants.length === 0 ? (
        <EmptyState
          title="Belum Ada Wawancara Selesai"
          description="Kandidat yang telah mengikuti wawancara AI pada lowongan Anda akan muncul di daftar ini."
        />
      ) : (
        <div className="enterprise-card p-6 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                <th className="py-3 pr-4">Kandidat</th>
                <th className="py-3 px-3">Posisi Lowongan</th>
                <th className="py-3 px-3">Durasi</th>
                <th className="py-3 px-3">Skor Wawancara</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applicants.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 pr-4">
                    <div className="font-bold text-[#0f172a]">{row.candidate_name}</div>
                    <div className="text-xs text-slate-500">{row.candidate_email}</div>
                  </td>
                  <td className="py-3.5 px-3 font-medium">{row.job_title}</td>
                  <td className="py-3.5 px-3 text-xs text-slate-500">
                    {Math.max(1, Math.round((row.duration_seconds || 60) / 60))} mnt
                  </td>
                  <td className="py-3.5 px-3 font-extrabold text-[#2563eb]">
                    {row.interview_score != null ? `${row.interview_score}/100` : '-'}
                  </td>
                  <td className="py-3.5 px-3">
                    <StatusBadge status={row.interview_status} />
                  </td>
                  <td className="py-3.5 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenApplicant(row.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#2563eb] bg-transparent border-0 cursor-pointer"
                    >
                      <span>Buka Transkrip &amp; Skor</span>
                      <ArrowRight size={13} />
                    </button>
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
