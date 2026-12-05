import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';

export default function CompanyReportsPage() {
  const { companyProfile, addToast } = useApp();
  const [report, setReport] = useState(null);

  useEffect(() => {
    api
      .getCompanyRecruitmentReports()
      .then(setReport)
      .catch((err) => addToast(err.message, 'error'));
  }, [addToast]);

  const handleExportPdf = () => {
    if (!report) return;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(`LAPORAN REKRUTMEN — ${companyProfile?.company_name || 'PERUSAHAAN'}`, 15, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(
      `Total Lamaran: ${report.summary.total_applications} | Wawancara Selesai: ${report.summary.completed_interviews} (${report.summary.completionRate}%) | Rata-rata Skor: ${report.summary.average_score}/100`,
      15,
      27
    );

    let y = 38;
    doc.setFont('helvetica', 'bold');
    doc.text('Rekapitulasi per Lowongan:', 15, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    for (const row of report.applicationsByJob) {
      doc.text(
        `• ${row.title} (${row.department}): ${row.total_applicants} pelamar, ${row.completed_interviews} selesai wawancara, Rata-rata skor ${row.avg_interview_score}/100`,
        17,
        y
      );
      y += 6;
    }

    doc.save('Laporan-Rekrutmen-AI-Recruitment.pdf');
  };

  const handleExportExcelCsv = () => {
    if (!report) return;
    const header = 'Posisi,Departemen,Status,Total Pelamar,Wawancara Selesai,Rata-rata Skor\n';
    const rows = report.applicationsByJob
      .map(
        (r) =>
          `"${r.title}","${r.department}","${r.status}",${r.total_applicants},${r.completed_interviews},${r.avg_interview_score}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Laporan-Rekrutmen-AI-Recruitment.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!report) {
    return <div className="enterprise-card p-8 text-sm text-slate-500">Memuat laporan rekrutmen...</div>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan Rekrutmen"
        subtitle="Ringkasan performa rekrutmen dari basis data SQL perusahaan Anda."
        action={
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleExportExcelCsv} className="btn-secondary text-xs">
              <FileSpreadsheet size={15} className="text-emerald-600" />
              <span>Export Excel (CSV)</span>
            </button>
            <button type="button" onClick={handleExportPdf} className="btn-primary text-xs">
              <Download size={15} />
              <span>Export PDF</span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="enterprise-card p-5">
          <div className="text-2xl font-extrabold">{report.summary.total_applications}</div>
          <div className="text-xs text-slate-500 mt-1">Total Lamaran Masuk</div>
        </div>
        <div className="enterprise-card p-5">
          <div className="text-2xl font-extrabold text-[#2563eb]">{report.summary.completed_interviews}</div>
          <div className="text-xs text-slate-500 mt-1">Wawancara AI Selesai</div>
        </div>
        <div className="enterprise-card p-5">
          <div className="text-2xl font-extrabold text-emerald-600">{report.summary.completionRate}%</div>
          <div className="text-xs text-slate-500 mt-1">Tingkat Penyelesaian Wawancara</div>
        </div>
        <div className="enterprise-card p-5">
          <div className="text-2xl font-extrabold">{report.summary.average_score}/100</div>
          <div className="text-xs text-slate-500 mt-1">Rata-rata Skor Wawancara</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 enterprise-card p-6 space-y-4 overflow-x-auto">
          <h2 className="text-base font-bold m-0">Lamaran Berdasarkan Lowongan</h2>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 font-bold text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Lowongan</th>
                <th className="py-2.5 px-2">Status</th>
                <th className="py-2.5 px-2">Pelamar</th>
                <th className="py-2.5 px-2">Wawancara</th>
                <th className="py-2.5 pl-2">Rata-rata Skor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.applicationsByJob.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-3 font-bold text-slate-800">{r.title}</td>
                  <td className="py-3 px-2"><StatusBadge status={r.status} /></td>
                  <td className="py-3 px-2 font-semibold">{r.total_applicants}</td>
                  <td className="py-3 px-2">{r.completed_interviews}</td>
                  <td className="py-3 pl-2 font-bold text-[#2563eb]">{r.avg_interview_score}/100</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-4 enterprise-card p-6 space-y-3">
          <h2 className="text-base font-bold m-0">Distribusi Status Kandidat</h2>
          {report.statusDistribution.length === 0 ? (
            <p className="text-xs text-slate-500 m-0">Belum ada distribusi status pelamar.</p>
          ) : (
            <div className="space-y-2">
              {report.statusDistribution.map((st) => (
                <div key={st.status} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 text-xs">
                  <StatusBadge status={st.status} />
                  <span className="font-extrabold">{st.count} Kandidat</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
