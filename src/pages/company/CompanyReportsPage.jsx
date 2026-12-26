import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Search,
  Users,
  CheckCircle2,
  ChevronRight,
  X,
  ArrowRight,
  GitCompareArrows,
  Briefcase,
  Loader2,
  BarChart3,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { PageHeader } from '../../components/common/UIPrimitives';
import SkeletonCard from '../../components/common/SkeletonCard';
import EmptyState from '../../components/common/EmptyState';
import haptics from '../../utils/haptics';

const REVIEW_STATUS_OPTIONS = [
  { value: 'HR Review', label: 'Belum Ditinjau' },
  { value: 'Accepted', label: 'Lolos' },
  { value: 'Shortlisted', label: 'Dipertimbangkan' },
  { value: 'Rejected', label: 'Ditolak' },
];

function mapToReviewSelectValue(status) {
  if (status === 'Accepted') return 'Accepted';
  if (status === 'Shortlisted') return 'Shortlisted';
  if (status === 'Rejected') return 'Rejected';
  return 'HR Review';
}

function getScoreTone(score, hasScore = true) {
  if (!hasScore) {
    return {
      stroke: '#94a3b8',
      text: 'text-[var(--text-muted)]',
      badge: 'bg-slate-500/10 text-[var(--text-muted)] border-slate-500/20',
      bar: 'bg-slate-400',
    };
  }
  if (score >= 75) {
    return {
      stroke: '#16a34a',
      text: 'text-emerald-600 dark:text-emerald-400',
      badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      bar: 'bg-emerald-500',
    };
  }
  if (score >= 50) {
    return {
      stroke: '#d97706',
      text: 'text-amber-600 dark:text-amber-400',
      badge: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30',
      bar: 'bg-amber-500',
    };
  }
  return {
    stroke: '#dc2626',
    text: 'text-rose-600 dark:text-rose-400',
    badge: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30',
    bar: 'bg-rose-500',
  };
}

function TotalApplicantsBarChart({ rows = [], onSelectJob }) {
  if (!rows.length) return null;
  const maxApplicants = Math.max(1, ...rows.map((r) => r.total_applicants));

  return (
    <section className="rounded-2xl bg-[var(--card-bg)] border border-slate-200/80 dark:border-[var(--card-border)] p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <BarChart3 size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-base sm:text-lg font-semibold text-[var(--text-primary)] m-0">
              Total Pelamar per Lowongan
            </h2>
            <p className="text-xs text-[var(--text-muted)] m-0 mt-0.5">
              Perbandingan jumlah pelamar masuk pada setiap lowongan yang ditampilkan.
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-surface-container)] border border-[var(--card-border)] text-[var(--text-secondary)] tabular-nums">
          {rows.reduce((sum, r) => sum + r.total_applicants, 0)} total pelamar
        </span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="min-w-[360px] flex items-end justify-around gap-4 sm:gap-6 h-52 pt-6 px-3 border-b border-[var(--card-border)]">
          {rows.map((row) => {
            const pct = row.total_applicants > 0 ? Math.max(10, Math.round((row.total_applicants / maxApplicants) * 100)) : 0;
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => onSelectJob?.(row.id)}
                title={`${row.title}: ${row.total_applicants} pelamar`}
                className="flex-1 min-w-[68px] max-w-[120px] h-full flex flex-col items-center justify-end gap-1.5 bg-transparent border-0 p-0 cursor-pointer group"
              >
                <span className="text-xs font-bold tabular-nums text-[var(--text-primary)]">
                  {row.total_applicants}
                </span>
                <div className="w-full max-w-[54px] flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-xl transition-all duration-300 ${
                      row.total_applicants > 0
                        ? 'bg-blue-600 group-hover:bg-blue-500'
                        : 'bg-slate-200 dark:bg-slate-800 h-1.5'
                    }`}
                    style={row.total_applicants > 0 ? { height: `${pct}%` } : undefined}
                  />
                </div>
              </button>
            );
          })}
        </div>
        <div className="min-w-[360px] flex items-start justify-around gap-4 sm:gap-6 pt-2.5 px-3">
          {rows.map((row) => (
            <div
              key={`lbl-${row.id}`}
              className="flex-1 min-w-[68px] max-w-[120px] text-center"
            >
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate" title={row.title}>
                {row.title}
              </div>
              {row.department && (
                <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                  {row.department}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function formatInterviewStatus(status) {
  if (status === 'completed') {
    return {
      label: 'Selesai',
      className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    };
  }
  if (status === 'in_progress') {
    return {
      label: 'Berlangsung',
      className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
    };
  }
  return {
    label: 'Belum Mulai',
    className: 'bg-slate-500/10 text-[var(--text-secondary)] border-[var(--card-border)]',
  };
}

export default function CompanyReportsPage({ onOpenApplicant, onNavigate }) {
  const { companyProfile, addToast } = useApp();
  const [jobs, setJobs] = useState([]);
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Table search state
  const [searchQuery, setSearchQuery] = useState('');

  // Slide-over drawer state
  const [activeJobId, setActiveJobId] = useState(null);
  const [updatingAppId, setUpdatingAppId] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [jobList, appList] = await Promise.all([
        api.listCompanyJobs(),
        api.listCompanyApplicants(),
      ]);
      setJobs(Array.isArray(jobList) ? jobList : []);
      setApplicants(Array.isArray(appList) ? appList : []);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memuat data laporan rekrutmen.');
      addToast(err.message || 'Gagal memuat data laporan rekrutmen.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close drawer on Escape key
  useEffect(() => {
    if (!activeJobId) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActiveJobId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeJobId]);

  // Aggregate metrics per job
  const jobRows = useMemo(() => {
    const byJobMap = new Map();
    for (const app of applicants) {
      const key = Number(app.job_id);
      if (!byJobMap.has(key)) byJobMap.set(key, []);
      byJobMap.get(key).push(app);
    }

    const mapped = jobs.map((job) => {
      const list = byJobMap.get(Number(job.id)) || [];
      const totalApplicants = list.length;
      const completedApps = list.filter((a) => a.interview_status === 'completed');
      const completedCount = completedApps.length;
      const scoredApps = completedApps.filter(
        (a) => a.interview_score !== null && a.interview_score !== undefined
      );
      const hasScore = scoredApps.length > 0;
      const avgInterviewScore = hasScore
        ? Math.round(
            scoredApps.reduce((sum, a) => sum + Number(a.interview_score || 0), 0) /
              scoredApps.length
          )
        : 0;
      const completionRate =
        totalApplicants > 0 ? Math.round((completedCount / totalApplicants) * 100) : 0;

      return {
        id: job.id,
        title: job.title,
        department: job.department || '',
        status: job.status,
        total_applicants: totalApplicants,
        completed_interviews: completedCount,
        avg_interview_score: avgInterviewScore,
        has_score: hasScore,
        completion_rate: completionRate,
        applicants: list,
      };
    });

    const q = searchQuery.trim().toLowerCase();
    const searched = q
      ? mapped.filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            r.department.toLowerCase().includes(q)
        )
      : mapped;

    return [...searched].sort((a, b) => {
      if (b.total_applicants !== a.total_applicants) {
        return b.total_applicants - a.total_applicants;
      }
      return b.avg_interview_score - a.avg_interview_score;
    });
  }, [jobs, applicants, searchQuery]);

  // 4 KPI Summary Metrics (from filtered jobRows so numbers always stay consistent)
  const kpi = useMemo(() => {
    const visibleApplicants = jobRows.flatMap((r) => r.applicants);
    const totalApplications = visibleApplicants.length;
    const completedList = visibleApplicants.filter((a) => a.interview_status === 'completed');
    const completedInterviews = completedList.length;
    const scoredList = completedList.filter(
      (a) => a.interview_score !== null && a.interview_score !== undefined
    );
    const hasScore = scoredList.length > 0;
    const averageScore = hasScore
      ? Math.round(
          scoredList.reduce((sum, a) => sum + Number(a.interview_score || 0), 0) /
            scoredList.length
        )
      : 0;
    const completionRate =
      totalApplications > 0 ? Math.round((completedInterviews / totalApplications) * 100) : 0;
    const activeJobsCount = jobRows.filter((r) => r.status === 'active').length;

    return {
      totalApplications,
      completedInterviews,
      averageScore,
      hasScore,
      completionRate,
      activeJobsCount,
    };
  }, [jobRows]);

  const activeJobRow = useMemo(
    () => jobRows.find((r) => Number(r.id) === Number(activeJobId)) || null,
    [jobRows, activeJobId]
  );

  const handleUpdateCandidateStatus = async (app, newStatus) => {
    if (!app || app.status === newStatus) return;
    setUpdatingAppId(app.id);
    try {
      await api.reviewCompanyApplicant(app.id, { status: newStatus });
      setApplicants((prev) =>
        prev.map((item) => (item.id === app.id ? { ...item, status: newStatus } : item))
      );
      const label =
        REVIEW_STATUS_OPTIONS.find((opt) => opt.value === newStatus)?.label || newStatus;
      addToast(`Status ${app.candidate_name} diperbarui menjadi "${label}".`, 'success');
    } catch (err) {
      addToast(err.message || 'Gagal memperbarui status kandidat.', 'error');
    } finally {
      setUpdatingAppId(null);
    }
  };

  const handleExportPdf = () => {
    haptics.confirm();
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageWidth = 210;
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;
    const companyName = companyProfile?.company_name || 'PT Teknologi Nusantara';

    // Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(15, 23, 42);
    doc.text('LAPORAN REKRUTMEN', margin, 18);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(companyName, margin, 24);
    doc.text(`Dicetak pada: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, margin, 29);

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.4);
    doc.line(margin, 33, pageWidth - margin, 33);

    // 2 KPI Boxes (sesuai tampilan halaman terbaru)
    const boxY = 38;
    const gap = 6;
    const boxW = (contentWidth - gap) / 2;
    const kpiBoxes = [
      {
        label: 'Total Lamaran Masuk',
        value: String(kpi.totalApplications),
        sub: `${kpi.activeJobsCount} lowongan aktif ditampilkan`,
      },
      {
        label: 'Wawancara Selesai',
        value: String(kpi.completedInterviews),
        sub: `${kpi.completedInterviews} dari ${kpi.totalApplications} pelamar`,
      },
    ];

    kpiBoxes.forEach((b, idx) => {
      const bx = margin + idx * (boxW + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(bx, boxY, boxW, 22, 2.5, 2.5, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(b.label, bx + 4, boxY + 6.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text(b.value, bx + 4, boxY + 13.8);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(b.sub, bx + 4, boxY + 18.8);
    });

    // Vector Bar Chart: Total Pelamar per Lowongan
    let y = 69;
    if (jobRows.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text('Total Pelamar per Lowongan', margin, y);
      y += 4;

      const chartBoxH = 44;
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(margin, y, contentWidth, chartBoxH, 2.5, 2.5, 'FD');

      const chartRows = jobRows.slice(0, 8);
      const maxApp = Math.max(1, ...chartRows.map((r) => r.total_applicants));
      const innerPadX = 8;
      const chartInnerW = contentWidth - innerPadX * 2;
      const slotW = chartInnerW / chartRows.length;
      const barW = Math.min(18, slotW * 0.55);
      const baseLineY = y + 32;
      const maxBarH = 22;

      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.line(margin + innerPadX, baseLineY, margin + contentWidth - innerPadX, baseLineY);

      chartRows.forEach((row, idx) => {
        const centerX = margin + innerPadX + slotW * idx + slotW / 2;
        const barH = row.total_applicants > 0 ? Math.max(3, (row.total_applicants / maxApp) * maxBarH) : 1;
        if (row.total_applicants > 0) {
          doc.setFillColor(37, 99, 235);
        } else {
          doc.setFillColor(226, 232, 240);
        }
        doc.roundedRect(centerX - barW / 2, baseLineY - barH, barW, barH, 1, 1, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(String(row.total_applicants), centerX, baseLineY - barH - 1.8, { align: 'center' });

        const shortTitle = row.title.length > 16 ? `${row.title.slice(0, 15)}…` : row.title;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.8);
        doc.setTextColor(71, 85, 105);
        doc.text(shortTitle, centerX, baseLineY + 4.5, { align: 'center' });

        if (row.department) {
          const shortDept = row.department.length > 16 ? `${row.department.slice(0, 15)}…` : row.department;
          doc.setFontSize(6);
          doc.setTextColor(148, 163, 184);
          doc.text(shortDept, centerX, baseLineY + 8, { align: 'center' });
        }
      });

      y += chartBoxH + 10;
    }

    // Table Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Rekapitulasi Lamaran per Lowongan', margin, y);
    y += 5;

    const colX = {
      title: margin + 2,
      status: margin + 80,
      applicants: margin + 104,
      interviews: margin + 128,
      score: margin + 158,
    };

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 8, 'F');
    doc.setFontSize(8.2);
    doc.setTextColor(51, 65, 85);
    doc.text('Lowongan', colX.title, y + 5.3);
    doc.text('Status', colX.status, y + 5.3);
    doc.text('Pelamar', colX.applicants, y + 5.3);
    doc.text('Wawancara', colX.interviews, y + 5.3);
    doc.text('Skor AI', colX.score, y + 5.3);
    y += 12;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    for (const row of jobRows) {
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
      const titleLines = doc.splitTextToSize(
        row.department ? `${row.title} (${row.department})` : row.title,
        74
      );
      doc.setTextColor(15, 23, 42);
      doc.text(titleLines, colX.title, y);
      doc.text(row.status === 'active' ? 'Aktif' : 'Ditutup', colX.status, y);
      doc.text(String(row.total_applicants), colX.applicants + 3, y);
      doc.text(`${row.completed_interviews} (${row.completion_rate}%)`, colX.interviews, y);
      doc.text(row.has_score ? `${row.avg_interview_score}/100` : '-', colX.score, y);

      const rowH = Math.max(titleLines.length * 4.2, 6);
      y += rowH;
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, y - 1.5, pageWidth - margin, y - 1.5);
      y += 2;
    }

    // Footnote
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Catatan: Skor Wawancara AI terpisah dari Skor ATS CV dan hanya berfungsi sebagai alat bantu keputusan HRD.',
      margin,
      Math.min(286, y + 8)
    );

    doc.save('Laporan-Rekrutmen.pdf');
    addToast('Laporan PDF berhasil diunduh.', 'success');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Laporan Rekrutmen"
          subtitle="Rekapitulasi jumlah pelamar, tingkat penyelesaian wawancara, dan rata-rata skor per lowongan."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </div>
        <SkeletonCard lines={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Header & Action Bar */}
      <PageHeader
        title="Laporan Rekrutmen"
        subtitle="Rekapitulasi jumlah pelamar, tingkat penyelesaian wawancara, dan rata-rata skor per lowongan."
        action={
          <button type="button" onClick={handleExportPdf} className="btn-primary text-xs px-4">
            <Download size={15} aria-hidden="true" />
            <span>Ekspor PDF</span>
          </button>
        }
      />

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] text-sm"
        >
          {errorMsg}
        </div>
      )}

      {/* 2. 2 Kartu KPI Utama */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* KPI 1: Total Lamaran Masuk */}
        <div className="rounded-2xl bg-[var(--card-bg)] border border-slate-200/80 dark:border-[var(--card-border)] p-5 flex flex-col justify-between gap-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Total Lamaran Masuk
            </span>
            <span className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Users size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="space-y-0.5">
            <div className="font-display text-3xl font-bold tabular-nums text-[var(--text-primary)] leading-none">
              {kpi.totalApplications}
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {kpi.activeJobsCount} lowongan aktif ditampilkan
            </div>
          </div>
        </div>

        {/* KPI 2: Wawancara Selesai */}
        <div className="rounded-2xl bg-[var(--card-bg)] border border-slate-200/80 dark:border-[var(--card-border)] p-5 flex flex-col justify-between gap-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Wawancara Selesai
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 size={16} aria-hidden="true" />
            </span>
          </div>
          <div className="space-y-0.5">
            <div className="font-display text-3xl font-bold tabular-nums text-[var(--text-primary)] leading-none">
              {kpi.completedInterviews}
            </div>
            <div className="text-xs text-[var(--text-muted)] tabular-nums">
              {kpi.completedInterviews} dari {kpi.totalApplications} pelamar
            </div>
          </div>
        </div>
      </div>

      {/* Bar Chart: Total Pelamar per Lowongan */}
      {jobRows.length > 0 && (
        <TotalApplicantsBarChart
          rows={jobRows}
          onSelectJob={(jobId) => {
            haptics.tap();
            setActiveJobId(jobId);
          }}
        />
      )}

      {/* 3. Tabel Utama: Lamaran per Lowongan (Full-Width & Interaktif) */}
      <section className="rounded-2xl bg-[var(--card-bg)] border border-slate-200/80 dark:border-[var(--card-border)] shadow-sm overflow-hidden">
        {/* Toolbar Tabel */}
        <div className="p-5 border-b border-[var(--card-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-semibold text-[var(--text-primary)] m-0">
              Lamaran per Lowongan
            </h2>
            <p className="text-xs text-[var(--text-muted)] m-0 mt-0.5">
              Klik baris atau tombol <strong>Detail</strong> untuk meninjau daftar kandidat pada lowongan tersebut.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              className="input-field pl-9 py-2 text-xs min-h-[38px]"
              placeholder="Cari lowongan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Cari nama lowongan"
            />
          </div>
        </div>

        {/* Table Body */}
        {jobRows.length === 0 ? (
          <div className="p-10">
            <EmptyState
              title="Tidak ada data lowongan ditemukan"
              description="Ubah filter periode, status lowongan, atau kata kunci pencarian untuk menampilkan data."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-900/50 border-b border-[var(--card-border)] text-xs font-semibold text-[var(--text-muted)]">
                  <th className="py-3.5 pl-5 pr-3">Lowongan</th>
                  <th className="py-3.5 px-3 text-center">Status</th>
                  <th className="py-3.5 px-3 text-center">Pelamar</th>
                  <th className="py-3.5 px-3">Wawancara</th>
                  <th className="py-3.5 px-3 text-center">Rata-rata Skor AI</th>
                  <th className="py-3.5 pl-3 pr-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--card-border)]">
                {jobRows.map((row) => {
                  const tone = getScoreTone(row.avg_interview_score, row.has_score);
                  const isActive = row.status === 'active';
                  return (
                    <tr
                      key={row.id}
                      onClick={() => {
                        haptics.tap();
                        setActiveJobId(row.id);
                      }}
                      className="hover:bg-[var(--state-hover)] transition-colors cursor-pointer group"
                    >
                      <td className="py-4 pl-5 pr-3">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <span className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                            <Briefcase size={16} aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--text-primary)] truncate">
                              {row.title}
                            </div>
                            {row.department && (
                              <div className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                                {row.department}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${
                            isActive
                              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                              : 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-500/25'
                          }`}
                        >
                          {isActive ? 'Aktif' : 'Ditutup'}
                        </span>
                      </td>

                      <td className="py-4 px-3 text-center tabular-nums font-bold text-[var(--text-primary)]">
                        {row.total_applicants}
                      </td>

                      <td className="py-4 px-3 min-w-[160px]">
                        <div className="flex items-center justify-between gap-2 text-xs mb-1.5 tabular-nums">
                          <span className="font-semibold text-[var(--text-primary)]">
                            {row.completed_interviews}/{row.total_applicants} selesai
                          </span>
                          <span className="text-[var(--text-muted)]">{row.completion_rate}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-600 transition-all duration-300"
                            style={{ width: `${row.completion_rate}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-4 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center justify-center min-w-[74px] px-2.5 py-1 rounded-full text-xs font-bold tabular-nums border ${tone.badge}`}
                        >
                          {row.has_score ? `${row.avg_interview_score}/100` : '-'}
                        </span>
                      </td>

                      <td className="py-4 pl-3 pr-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            haptics.tap();
                            setActiveJobId(row.id);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 transition-colors cursor-pointer"
                        >
                          <span>Detail</span>
                          <ChevronRight size={14} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 4. Slide-Over Detail Drawer */}
      {activeJobRow && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail kandidat untuk lowongan ${activeJobRow.title}`}
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px] transition-opacity"
            onClick={() => setActiveJobId(null)}
          />

          {/* Drawer Panel */}
          <div className="relative z-10 w-full max-w-xl bg-[var(--card-bg)] border-l border-[var(--card-border)] shadow-2xl flex flex-col h-full">
            {/* Drawer Header */}
            <div className="p-5 border-b border-[var(--card-border)] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] m-0 truncate">
                    {activeJobRow.title}
                  </h2>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      activeJobRow.status === 'active'
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                        : 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-500/25'
                    }`}
                  >
                    {activeJobRow.status === 'active' ? 'Aktif' : 'Ditutup'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)] m-0 mt-1 tabular-nums">
                  {activeJobRow.department ? `${activeJobRow.department} · ` : ''}
                  {activeJobRow.total_applicants} pelamar · {activeJobRow.completed_interviews} wawancara selesai
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveJobId(null)}
                className="icon-btn shrink-0"
                aria-label="Tutup panel detail"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick Action Bar */}
            <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-900/40 border-b border-[var(--card-border)] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-[var(--text-muted)]">
                Skor ATS CV dan Wawancara AI ditampilkan terpisah.
              </span>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setActiveJobId(null);
                    onNavigate('company-comparison');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline bg-transparent border-0 cursor-pointer p-0"
                >
                  <GitCompareArrows size={14} aria-hidden="true" />
                  <span>Perbandingan Kandidat</span>
                </button>
              )}
            </div>

            {/* Candidate List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {activeJobRow.applicants.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-[var(--md-surface-container)] border border-dashed border-[var(--card-border)]">
                  <p className="text-sm text-[var(--text-secondary)] m-0">
                    Belum ada kandidat yang melamar pada lowongan ini untuk periode yang dipilih.
                  </p>
                </div>
              ) : (
                activeJobRow.applicants.map((app) => {
                  const hasCvScore =
                    app.cv_match_score !== null && app.cv_match_score !== undefined;
                  const hasIntScore =
                    app.interview_status === 'completed' &&
                    app.interview_score !== null &&
                    app.interview_score !== undefined;
                  const intBadge = formatInterviewStatus(app.interview_status);
                  const cvTone = getScoreTone(Number(app.cv_match_score || 0), hasCvScore);
                  const intTone = getScoreTone(Number(app.interview_score || 0), hasIntScore);
                  const isUpdating = updatingAppId === app.id;

                  return (
                    <article
                      key={app.id}
                      className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0 truncate">
                            {app.candidate_name}
                          </h3>
                          <p className="text-xs text-[var(--text-muted)] m-0 mt-0.5 truncate">
                            {app.candidate_email}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${intBadge.className}`}
                        >
                          {intBadge.label}
                        </span>
                      </div>

                      {/* Separate CV & Interview AI Scores */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="p-2.5 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            Skor ATS CV
                          </span>
                          <span className={`text-xs font-bold tabular-nums ${cvTone.text}`}>
                            {hasCvScore ? `${app.cv_match_score}/100` : '-'}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            Wawancara AI
                          </span>
                          <span className={`text-xs font-bold tabular-nums ${intTone.text}`}>
                            {hasIntScore ? `${app.interview_score}/100` : '-'}
                          </span>
                        </div>
                      </div>

                      {/* Status Dropdown & Detail Link */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={`drawer-status-${app.id}`}
                            className="text-[11px] font-medium text-[var(--text-muted)]"
                          >
                            Review:
                          </label>
                          <div className="relative flex items-center">
                            <select
                              id={`drawer-status-${app.id}`}
                              disabled={isUpdating}
                              value={mapToReviewSelectValue(app.status)}
                              onChange={(e) => handleUpdateCandidateStatus(app, e.target.value)}
                              className="h-8 pl-2.5 pr-7 rounded-lg text-xs font-semibold bg-[var(--card-bg)] text-[var(--text-primary)] border border-[var(--card-border)] focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer disabled:opacity-60"
                            >
                              {REVIEW_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            {isUpdating && (
                              <Loader2
                                size={13}
                                className="animate-spin text-blue-600 ml-1.5 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        </div>

                        {onOpenApplicant && (
                          <button
                            type="button"
                            onClick={() => {
                              haptics.tap();
                              setActiveJobId(null);
                              onOpenApplicant(app.id);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline bg-transparent border-0 cursor-pointer p-0"
                          >
                            <span>Lihat Laporan</span>
                            <ArrowRight size={13} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
