import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader, StatusBadge } from '../../components/common/UIPrimitives';
import SkeletonCard from '../../components/common/SkeletonCard';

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
    doc.text(`LAPORAN REKRUTMEN - ${companyProfile?.company_name || 'PERUSAHAAN'}`, 15, 18);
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
        `- ${row.title} (${row.department}): ${row.total_applicants} pelamar, ${row.completed_interviews} selesai wawancara, Rata-rata skor ${row.avg_interview_score}/100`,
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
    return (
      <div className="space-y-6">
        <PageHeader
          title="Laporan Rekrutmen"
          subtitle="Memuat rekapitulasi performa lowongan dan distribusi kandidat..."
        />
        <SkeletonCard lines={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan Rekrutmen"
        subtitle="Rekapitulasi jumlah pelamar, tingkat penyelesaian wawancara, dan rata-rata skor per lowongan."
        action={
          <>
            <button type="button" onClick={handleExportExcelCsv} className="btn-secondary text-xs">
              <FileSpreadsheet size={15} className="text-[var(--color-primary)]" aria-hidden="true" />
              <span>Ekspor CSV</span>
            </button>
            <button type="button" onClick={handleExportPdf} className="btn-primary text-xs">
              <Download size={15} aria-hidden="true" />
              <span>Ekspor PDF</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-5">
          <div className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
            {report.summary.total_applications}
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-1">Total lamaran masuk</div>
        </div>
        <div className="surface-card p-5">
          <div className="font-mono-num text-2xl font-semibold text-[var(--color-primary)]">
            {report.summary.completed_interviews}
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-1">Wawancara selesai</div>
        </div>
        <div className="surface-card p-5">
          <div className="font-mono-num text-2xl font-semibold text-[var(--color-primary)]">
            {report.summary.completionRate}%
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-1">Tingkat penyelesaian</div>
        </div>
        <div className="surface-card p-5">
          <div className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
            {report.summary.average_score}/100
          </div>
          <div className="text-xs text-[var(--text-muted)] mt-1">Rata-rata skor wawancara</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 surface-card p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold m-0">Lamaran per Lowongan</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] font-semibold text-[var(--text-muted)]">
                  <th className="py-2.5 pr-3">Lowongan</th>
                  <th className="py-2.5 px-2">Status</th>
                  <th className="py-2.5 px-2">Pelamar</th>
                  <th className="py-2.5 px-2">Wawancara</th>
                  <th className="py-2.5 pl-2">Rata-rata Skor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {report.applicationsByJob.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-3 font-semibold text-[var(--text-primary)]">{r.title}</td>
                    <td className="py-3 px-2">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-3 px-2 font-mono-num font-semibold text-[var(--text-primary)]">
                      {r.total_applicants}
                    </td>
                    <td className="py-3 px-2 font-mono-num text-[var(--text-secondary)]">
                      {r.completed_interviews}
                    </td>
                    <td className="py-3 pl-2 font-mono-num font-semibold text-[var(--color-primary)]">
                      {r.avg_interview_score}/100
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-4 surface-card p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-lg font-semibold m-0">Distribusi Status Kandidat</h2>
          {report.statusDistribution.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] m-0">
              Belum ada distribusi status pelamar.
            </p>
          ) : (
            <div className="space-y-2.5">
              {report.statusDistribution.map((st) => (
                <div
                  key={st.status}
                  className="flex items-center justify-between p-3 rounded-lg bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs"
                >
                  <StatusBadge status={st.status} />
                  <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                    {st.count} kandidat
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
