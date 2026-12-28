import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Search,
  CheckCircle2,
  ArrowRight,
  ClipboardEdit,
  Calendar,
  ExternalLink,
  Download,
  Pin,
  Trash2,
  ShieldAlert,
  Video,
  MapPin,
  Mail,
  History,
  XCircle,
  LayoutGrid,
  List,
  Copy,
  MessageCircle,
  Eye,
  EyeOff,
  Sparkles,
} from 'lucide-react';
import { api, getAuthToken } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { useBreadcrumbTitle } from '../../contexts/BreadcrumbContext';
import { PageHeader, StatusBadge, Modal } from '../../components/common/UIPrimitives';
import CustomSelect from '../../components/common/CustomSelect';
import ScoreGauge from '../../components/common/ScoreGauge';
import { generateInterviewReportPdf } from '../../utils/interviewReportPdf';
import EmptyState from '../../components/common/EmptyState';
import SkeletonCard from '../../components/common/SkeletonCard';
import PdfCanvasViewer from '../../components/common/PdfCanvasViewer';
import haptics from '../../utils/haptics';

const STATUS_SELECT_OPTIONS = [
  { value: 'Shortlisted', label: 'Seleksi Lanjutan' },
  { value: 'Accepted', label: 'Diterima' },
  { value: 'Rejected', label: 'Ditolak' },
];
const KANBAN_COLUMNS = [
  { value: 'Applied', label: 'Belum Ditinjau' },
  { value: 'Interview Pending', label: 'Menunggu Wawancara' },
  { value: 'HR Review', label: 'Belum Ditinjau' },
  { value: 'Shortlisted', label: 'Seleksi Lanjutan' },
  { value: 'Accepted', label: 'Diterima' },
  { value: 'Rejected', label: 'Ditolak' },
];
const FILTER_STATUS_OPTIONS = [
  { value: 'ALL', label: 'Semua Status Lamaran' },
  { value: 'HR Review', label: 'Belum Ditinjau' },
  ...STATUS_SELECT_OPTIONS,
];
const SORT_OPTIONS = [
  { value: 'newest', label: 'Terbaru' },
  { value: 'total_desc', label: 'Skor Total Tertinggi' },
  { value: 'total_asc', label: 'Skor Total Terendah' },
  { value: 'name_asc', label: 'Nama (A–Z)' },
];
const MODE_OPTIONS = [
  { value: 'online', label: 'Video Conference Daring (Meet / Zoom / Teams)' },
  { value: 'onsite', label: 'Tatap Muka di Kantor' },
];
const TIMEZONE_OPTIONS = [
  { value: 'Asia/Jakarta', label: 'WIB (Asia/Jakarta)' },
  { value: 'Asia/Makassar', label: 'WITA (Asia/Makassar)' },
  { value: 'Asia/Jayapura', label: 'WIT (Asia/Jayapura)' },
];

function toLocalInputValue(isoOrDate) {
  const d = isoOrDate ? new Date(isoOrDate) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toWhatsAppUrl(phone, candidateName, jobTitle) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  const normalized = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('8')
      ? `62${digits}`
      : digits;
  const text = encodeURIComponent(
    `Halo ${candidateName || ''}, kami dari tim HR ingin menindaklanjuti lamaran Anda untuk posisi ${jobTitle || ''}.`
  );
  return `https://wa.me/${normalized}?text=${text}`;
}

function createDefaultScheduleForm(defaultInterviewer = '') {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 0, 0, 0);
  const end = new Date(tomorrow.getTime() + 60 * 60 * 1000);

  return {
    editingId: null,
    stageTitle: 'Wawancara Lanjutan HR & User',
    interviewMode: 'online',
    scheduledStart: toLocalInputValue(tomorrow),
    scheduledEnd: toLocalInputValue(end),
    timezone: 'Asia/Jakarta',
    locationOrUrl: '',
    interviewerName: defaultInterviewer,
    candidateInstructions: 'Mohon hadir 5 menit sebelum jadwal dimulai dan siapkan portofolio proyek relevan.',
    moveToShortlisted: true,
    sendEmail: true,
  };
}

export default function CompanyApplicantsPage({ selectedAppId = null, onSelectApp }) {
  const { addToast, companyProfile } = useApp();
  const defaultReviewerName = companyProfile?.company_name
    ? `Tim HR ${companyProfile.company_name}`
    : 'Tim HR';

  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('list');
  const [draggedAppId, setDraggedAppId] = useState(null);
  const [dragOverStatus, setDragOverStatus] = useState(null);
  const [movingAppId, setMovingAppId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState('HR Review');
  const [bulkForm, setBulkForm] = useState({
    status: 'Shortlisted',
    actorName: '',
    hrNotes: '',
    publicCandidateMessage: '',
    sendEmail: false,
  });
  const [bulkScheduleForm, setBulkScheduleForm] = useState(() =>
    createDefaultScheduleForm('')
  );
  const [bulkSaving, setBulkSaving] = useState(false);
  const [blindMode, setBlindMode] = useState(false);

  const blindLabelById = React.useMemo(() => {
    const map = {};
    applicants.forEach((item, index) => {
      map[item.id] = `Kandidat #${index + 1}`;
    });
    return map;
  }, [applicants]);

  const maskName = (id, realName) => (blindMode ? blindLabelById[id] || 'Kandidat' : realName);
  const maskEmail = (realEmail) => (blindMode ? 'Identitas disembunyikan' : realEmail);
  const [sortBy, setSortBy] = useState('newest');

  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [activeTab, setActiveTab] = useState('assessment');

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [reviewForm, setReviewForm] = useState({
    status: 'HR Review',
    actorName: defaultReviewerName,
    hrNotes: '',
    publicCandidateMessage: '',
    hrOverrideScore: '',
    sendEmail: true,
  });

  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleForm, setScheduleForm] = useState(() =>
    createDefaultScheduleForm(defaultReviewerName)
  );

  const [noteForm, setNoteForm] = useState({
    authorName: defaultReviewerName,
    body: '',
    isPinned: false,
  });
  const [savingNote, setSavingNote] = useState(false);
  const [cvViewerOpen, setCvViewerOpen] = useState(false);
  const [cvPdfUrl, setCvPdfUrl] = useState(null);
  const [cvPdfBytes, setCvPdfBytes] = useState(null);
  const [cvPdfLoading, setCvPdfLoading] = useState(false);
  const [cvPdfFailed, setCvPdfFailed] = useState(false);

  const handleCvPdfError = useCallback(() => {
    setCvPdfFailed(true);
  }, []);

  useEffect(() => {
    if (!cvViewerOpen || !selectedAppId) {
      setCvPdfBytes(null);
      setCvPdfLoading(false);
      setCvPdfFailed(false);
      setCvPdfUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return undefined;
    }

    let cancelled = false;
    let objectUrl = null;
    const token = getAuthToken();

    setCvPdfLoading(true);
    setCvPdfFailed(false);
    setCvPdfBytes(null);

    fetch(`/api/company/applicants/${selectedAppId}/cv-file`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) return null;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('pdf')) return null;
        return res.arrayBuffer();
      })
      .then((buf) => {
        if (cancelled) return;
        if (!buf) {
          setCvPdfLoading(false);
          return;
        }
        const bytes = new Uint8Array(buf);
        const blob = new Blob([bytes], { type: 'application/pdf' });
        objectUrl = URL.createObjectURL(blob);
        setCvPdfUrl(objectUrl);
        setCvPdfBytes(bytes);
        setCvPdfLoading(false);
      })
      .catch(() => {
        if (!cancelled) setCvPdfLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [cvViewerOpen, selectedAppId]);

  useBreadcrumbTitle(
    selectedAppId && detail?.application?.full_name ? detail.application.full_name : ''
  );

  const closeReviewModal = useCallback(() => setReviewModalOpen(false), []);
  const closeScheduleModal = useCallback(() => setScheduleModalOpen(false), []);

  const loadList = useCallback(() => {
    setLoading(true);
    api
      .listCompanyApplicants()
      .then(setApplicants)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  const reloadDetail = useCallback(
    async (appId) => {
      const res = await api.getCompanyApplicantDetail(appId);
      setDetail(res);
      setReviewForm((prev) => ({
        status: res.application.status,
        actorName: prev.actorName || defaultReviewerName,
        hrNotes: res.application.hr_notes || '',
        publicCandidateMessage: '',
        hrOverrideScore: res.assessment?.hr_override_score ?? '',
        sendEmail: true,
      }));
      return res;
    },
    [defaultReviewerName]
  );

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (!selectedAppId) {
      setDetail(null);
      setLoadingDetail(false);
      return;
    }
    setLoadingDetail(true);
    reloadDetail(selectedAppId)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoadingDetail(false));
  }, [selectedAppId, reloadDetail, addToast]);

  const handleMoveApplicantStatus = async (appId, nextStatus) => {
    const target = applicants.find((item) => item.id === appId);
    if (!target || target.status === nextStatus) return;

    const prevStatus = target.status;
    const label =
      KANBAN_COLUMNS.find((opt) => opt.value === nextStatus)?.label || nextStatus;

    haptics.confirm();
    setMovingAppId(appId);
    setApplicants((prev) =>
      prev.map((item) => (item.id === appId ? { ...item, status: nextStatus } : item))
    );

    try {
      await api.reviewCompanyApplicant(appId, {
        status: nextStatus,
        actorName: defaultReviewerName,
        sendEmail: false,
      });
      addToast(`Status ${target.candidate_name} dipindahkan ke ${label}.`, 'success');
    } catch (err) {
      setApplicants((prev) =>
        prev.map((item) => (item.id === appId ? { ...item, status: prevStatus } : item))
      );
      addToast(err.message, 'error');
    } finally {
      setMovingAppId(null);
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = filtered.map((a) => a.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : visibleIds);
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      addToast('Tidak ada data pelamar untuk diekspor.', 'error');
      return;
    }
    haptics.tap();
    const escapeCell = (val) => {
      const str = String(val ?? '');
      const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const headers = ['Nama', 'Email', 'Posisi', 'Skor CV', 'Skor Wawancara AI', 'Status', 'Tanggal Melamar'];
    const rows = filtered.map((a) => [
      maskName(a.id, a.candidate_name),
      maskEmail(a.candidate_email),
      a.job_title || '',
      a.cv_match_score ?? '',
      a.interview_score ?? '',
      a.status || '',
      a.created_at ? new Date(a.created_at).toLocaleDateString('id-ID') : '',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pelamar-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    addToast(`${filtered.length} pelamar berhasil diekspor ke CSV.`, 'success');
  };

  const openBulkStatusModal = () => {
    haptics.tap();
    const actor = defaultReviewerName || '';
    setBulkForm({
      status: bulkStatus || 'Shortlisted',
      actorName: actor,
      hrNotes: '',
      publicCandidateMessage: '',
      sendEmail: false,
    });
    setBulkScheduleForm(createDefaultScheduleForm(actor));
    setBulkModalOpen(true);
  };

  const handleBulkUpdateStatus = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (selectedIds.length === 0) return;

    const targetStatus = bulkForm.status;
    if (targetStatus === 'Shortlisted') {
      const startDate = new Date(bulkScheduleForm.scheduledStart);
      const endDate = new Date(bulkScheduleForm.scheduledEnd);
      if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
        addToast('Waktu selesai wawancara harus lebih lambat dari waktu mulai.', 'error');
        return;
      }
      if (!bulkScheduleForm.locationOrUrl.trim()) {
        addToast('Alamat kantor atau tautan video conference wajib diisi.', 'error');
        return;
      }
    }

    const label =
      KANBAN_COLUMNS.find((opt) => opt.value === targetStatus)?.label || targetStatus;
    haptics.confirm();
    setBulkSaving(true);
    try {
      const results = await Promise.allSettled(
        selectedIds.map(async (id) => {
          await api.reviewCompanyApplicant(id, {
            status: targetStatus,
            actorName: bulkForm.actorName.trim() || defaultReviewerName,
            hrNotes: bulkForm.hrNotes.trim() || undefined,
            publicCandidateMessage: bulkForm.publicCandidateMessage.trim() || undefined,
            sendEmail: targetStatus === 'Shortlisted' ? false : bulkForm.sendEmail,
          });
          if (targetStatus === 'Shortlisted') {
            await api.createApplicantSchedule(id, {
              stageTitle: bulkScheduleForm.stageTitle.trim(),
              interviewMode: bulkScheduleForm.interviewMode,
              scheduledStart: new Date(bulkScheduleForm.scheduledStart).toISOString(),
              scheduledEnd: new Date(bulkScheduleForm.scheduledEnd).toISOString(),
              timezone: bulkScheduleForm.timezone,
              locationOrUrl: bulkScheduleForm.locationOrUrl.trim(),
              interviewerName:
                bulkScheduleForm.interviewerName.trim() ||
                bulkForm.actorName.trim() ||
                defaultReviewerName,
              candidateInstructions: bulkScheduleForm.candidateInstructions.trim(),
              sendEmail: bulkScheduleForm.sendEmail,
            });
          }
          return id;
        })
      );
      const succeededIds = selectedIds.filter((_, idx) => results[idx].status === 'fulfilled');
      const failedCount = results.length - succeededIds.length;
      if (succeededIds.length > 0) {
        setApplicants((prev) =>
          prev.map((item) =>
            succeededIds.includes(item.id) ? { ...item, status: targetStatus } : item
          )
        );
        addToast(
          `${succeededIds.length} pelamar berhasil diperbarui ke ${label}.`,
          'success'
        );
      }
      if (failedCount > 0) {
        addToast(`${failedCount} pelamar gagal diperbarui.`, 'error');
      }
      setBulkStatus(targetStatus);
      setBulkModalOpen(false);
      setSelectedIds([]);
    } finally {
      setBulkSaving(false);
    }
  };

  const handleSaveReview = async (e) => {
    e.preventDefault();
    haptics.confirm();

    if (reviewForm.status === 'Shortlisted') {
      const startDate = new Date(scheduleForm.scheduledStart);
      const endDate = new Date(scheduleForm.scheduledEnd);
      if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
        addToast('Waktu selesai harus lebih akhir daripada waktu mulai wawancara.', 'error');
        return;
      }

      try {
        setSavingReview(true);
        await api.createApplicantSchedule(selectedAppId, {
          stageTitle: scheduleForm.stageTitle,
          interviewMode: scheduleForm.interviewMode,
          scheduledStart: startDate.toISOString(),
          scheduledEnd: endDate.toISOString(),
          timezone: scheduleForm.timezone,
          locationOrUrl: scheduleForm.locationOrUrl,
          interviewerName: scheduleForm.interviewerName || reviewForm.actorName,
          candidateInstructions: scheduleForm.candidateInstructions,
          moveToShortlisted: true,
          sendEmail: scheduleForm.sendEmail,
        });
        addToast('Status diperbarui ke Seleksi Lanjutan dan jadwal wawancara berhasil dibuat.', 'success');
        setReviewModalOpen(false);
        await reloadDetail(selectedAppId);
        loadList();
      } catch (err) {
        addToast(err.message, 'error');
      } finally {
        setSavingReview(false);
      }
      return;
    }

    try {
      setSavingReview(true);
      await api.reviewCompanyApplicant(selectedAppId, {
        status: reviewForm.status,
        actorName: reviewForm.actorName,
        hrNotes: reviewForm.hrNotes,
        publicCandidateMessage: reviewForm.publicCandidateMessage,
        sendEmail: reviewForm.sendEmail,
        hrOverrideScore:
          reviewForm.hrOverrideScore === '' ? null : Number(reviewForm.hrOverrideScore),
      });
      addToast('Status pelamar dan catatan tinjauan HR berhasil disimpan.', 'success');
      setReviewModalOpen(false);
      await reloadDetail(selectedAppId);
      loadList();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingReview(false);
    }
  };

  const openEditScheduleModal = (sc) => {
    haptics.tap();
    setScheduleForm({
      editingId: sc.id,
      stageTitle: sc.stage_title,
      interviewMode: sc.interview_mode,
      scheduledStart: toLocalInputValue(sc.scheduled_start),
      scheduledEnd: toLocalInputValue(sc.scheduled_end),
      timezone: sc.timezone || 'Asia/Jakarta',
      locationOrUrl: sc.location_or_url || '',
      interviewerName: sc.interviewer_name || defaultReviewerName,
      candidateInstructions: sc.candidate_instructions || '',
      moveToShortlisted: false,
      sendEmail: true,
    });
    setScheduleModalOpen(true);
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    haptics.confirm();
    const startDate = new Date(scheduleForm.scheduledStart);
    const endDate = new Date(scheduleForm.scheduledEnd);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
      addToast('Waktu selesai harus lebih akhir daripada waktu mulai wawancara.', 'error');
      return;
    }

    try {
      setSavingSchedule(true);
      const body = {
        stageTitle: scheduleForm.stageTitle,
        interviewMode: scheduleForm.interviewMode,
        scheduledStart: startDate.toISOString(),
        scheduledEnd: endDate.toISOString(),
        timezone: scheduleForm.timezone,
        locationOrUrl: scheduleForm.locationOrUrl,
        interviewerName: scheduleForm.interviewerName,
        candidateInstructions: scheduleForm.candidateInstructions,
        moveToShortlisted: scheduleForm.moveToShortlisted,
        sendEmail: scheduleForm.sendEmail,
      };

      if (scheduleForm.editingId) {
        await api.updateCompanySchedule(scheduleForm.editingId, body);
        addToast('Jadwal wawancara berhasil diperbarui.', 'success');
      } else {
        await api.createApplicantSchedule(selectedAppId, body);
        addToast('Jadwal wawancara lanjutan berhasil dibuat.', 'success');
      }
      setScheduleModalOpen(false);
      await reloadDetail(selectedAppId);
      loadList();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleQuickScheduleStatus = async (scId, status) => {
    haptics.confirm();
    try {
      await api.updateCompanySchedule(scId, {
        status,
        sendEmail: status === 'cancelled',
      });
      addToast(
        status === 'completed'
          ? 'Sesi wawancara lanjutan ditandai selesai.'
          : 'Jadwal wawancara telah dibatalkan.',
        'info'
      );
      await reloadDetail(selectedAppId);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleAddInternalNote = async (e) => {
    e.preventDefault();
    if (!noteForm.body.trim()) return;
    haptics.confirm();
    try {
      setSavingNote(true);
      await api.addApplicantNote(selectedAppId, noteForm);
      setNoteForm((prev) => ({ ...prev, body: '', isPinned: false }));
      addToast('Catatan internal tim HR ditambahkan.', 'success');
      await reloadDetail(selectedAppId);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleTogglePinNote = async (noteId) => {
    haptics.tap();
    try {
      await api.togglePinApplicantNote(selectedAppId, noteId);
      await reloadDetail(selectedAppId);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDeleteNote = async (noteId) => {
    haptics.confirm();
    try {
      await api.deleteApplicantNote(selectedAppId, noteId);
      addToast('Catatan internal dihapus.', 'info');
      await reloadDetail(selectedAppId);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDownloadIcs = async (scId) => {
    haptics.tap();
    try {
      await api.downloadScheduleIcs(scId);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (selectedAppId && loadingDetail && !detail) {
    return <SkeletonCard lines={6} />;
  }

  if (selectedAppId && detail) {
    const {
      application: app,
      cvAnalysis,
      interview,
      assessment,
      questionsAndAnswers,
      internalNotes = [],
      statusLogs = [],
      schedules = [],
      emailLogs = [],
    } = detail;
    const effectiveScore = assessment?.hr_override_score ?? assessment?.overall_score ?? 0;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onSelectApp(null);
            }}
            className="btn-ghost px-3 text-sm"
          >
            <ArrowLeft size={17} aria-hidden="true" />
            <span>Kembali ke Daftar Pelamar</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                haptics.confirm();
                setReviewModalOpen(true);
              }}
              className="btn-primary"
            >
              <ClipboardEdit size={16} aria-hidden="true" />
              <span>Perbarui Status</span>
            </button>
          </div>
        </div>

        <div className="space-y-6">
          <aside className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 text-center sm:text-left">
                <div
                  aria-hidden="true"
                  className="w-16 h-16 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-display text-2xl font-bold flex items-center justify-center mx-auto sm:mx-0 shrink-0"
                >
                  {blindMode ? '?' : app.full_name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h1 className="font-display text-xl font-semibold m-0">
                    {maskName(app.id, app.full_name)}
                  </h1>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-1">
                    <span className="text-xs font-semibold text-[var(--md-primary)]">
                      {app.job_title}
                    </span>
                    <StatusBadge status={app.status} />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2">
                {!blindMode && app.email && (
                  <button
                    type="button"
                    onClick={async () => {
                      haptics.tap();
                      try {
                        await navigator.clipboard.writeText(app.email);
                        addToast(`Email disalin: ${app.email}`, 'success');
                      } catch {
                        addToast('Gagal menyalin email.', 'error');
                      }
                    }}
                    className="btn-tonal text-xs px-3 py-1.5"
                  >
                    <Copy size={14} aria-hidden="true" />
                    <span>Salin Email</span>
                  </button>
                )}
                {!blindMode && toWhatsAppUrl(app.phone, app.full_name, app.job_title) && (
                  <a
                    href={toWhatsAppUrl(app.phone, app.full_name, app.job_title)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-tonal text-xs px-3 py-1.5 no-underline"
                  >
                    <MessageCircle size={14} aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                )}
                {cvAnalysis && (
                  <div className="px-3.5 py-2 rounded-xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] tabular-nums text-xs font-semibold">
                    Skor Kecocokan CV: {cvAnalysis.match_score}/100
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[var(--text-secondary)] pt-4 border-t border-[var(--card-border)]">
              <div>
                <div className="text-[var(--text-muted)]">Tanggal melamar</div>
                <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                  {new Date(app.created_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </div>
              </div>
              {interview && (
                <div>
                  <div className="text-[var(--text-muted)]">Sesi wawancara AI</div>
                  <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                    {interview.completed_at
                      ? `${new Date(interview.completed_at).toLocaleDateString('id-ID')} (${Math.max(
                          1,
                          Math.round((interview.duration_seconds || 60) / 60)
                        )} mnt)`
                      : 'Belum selesai'}
                  </div>
                </div>
              )}
              <div>
                <div className="text-[var(--text-muted)]">Jadwal lanjutan aktif</div>
                <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                  {schedules.filter((s) => s.status === 'scheduled' || s.status === 'rescheduled').length} sesi terjadwal
                </div>
              </div>
            </div>

            {app.hr_notes && (
              <div className="p-3.5 rounded-2xl bg-[var(--md-surface-container)] text-xs text-[var(--text-secondary)]">
                <div className="font-semibold text-[var(--text-primary)] mb-1">
                  Ringkasan Catatan Keputusan Terakhir
                </div>
                <div className="leading-relaxed">{app.hr_notes}</div>
              </div>
            )}
          </aside>

          <section className="surface-card p-5 sm:p-6 space-y-5">
            {(() => {
              const cvScore = cvAnalysis?.match_score != null ? Number(cvAnalysis.match_score) : null;
              const intScore = assessment ? Number(effectiveScore) : null;
              const combinedScore =
                cvScore != null && intScore != null
                  ? Math.round(cvScore * 0.4 + intScore * 0.6)
                  : intScore != null
                    ? Math.round(intScore)
                    : cvScore != null
                      ? Math.round(cvScore)
                      : null;

              const rec =
                combinedScore == null
                  ? { label: 'Menunggu Evaluasi', cls: 'bg-[var(--md-surface-container-highest)] text-[var(--text-secondary)]' }
                  : combinedScore >= 80
                    ? { label: 'Disarankan Lanjut', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' }
                    : combinedScore >= 60
                      ? { label: 'Pertimbangkan', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' }
                      : { label: 'Belum Sesuai', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' };

              const im = assessment?.integrity_metrics || {};
              const noFace = Number(im.noFaceCount || 0);
              const multiFace = Number(im.multiFaceCount || 0);
              const tabSwitch = Number(im.tabSwitchCount || 0);
              const penaltyParts = [];
              if (noFace > 0) penaltyParts.push(`Wajah Hilang ${noFace}× (-${noFace * 4})`);
              if (multiFace > 0) penaltyParts.push(`Multi-Wajah ${multiFace}× (-${multiFace * 10})`);
              if (tabSwitch > 0) penaltyParts.push(`Pindah Tab ${tabSwitch}× (-${tabSwitch * 8})`);
              const totalPenalty =
                im.totalPenalty != null
                  ? Number(im.totalPenalty)
                  : noFace * 4 + multiFace * 10 + tabSwitch * 8;
              const penaltyNote =
                totalPenalty > 0 && penaltyParts.length > 0
                  ? `Pengurangan pelanggaran wawancara: -${totalPenalty} poin (${penaltyParts.join(', ')})${
                      im.rawInterviewScore != null
                        ? ` · Skor wawancara awal ${im.rawInterviewScore} → ${intScore}/100.`
                        : '.'
                    }`
                  : '';

              const summaryText =
                cvScore != null && intScore != null
                  ? `Skor Gabungan dihitung dari 40% Skor CV (${cvScore}) + 60% Skor Wawancara AI (${intScore}) = ${combinedScore}/100.`
                  : cvScore != null
                    ? `Skor Gabungan dihitung dari 40% Skor CV + 60% Skor Wawancara AI. Saat ini Skor CV tercatat ${cvScore}/100.`
                    : intScore != null
                      ? `Skor Gabungan dihitung dari 40% Skor CV + 60% Skor Wawancara AI. Saat ini Skor Wawancara AI tercatat ${intScore}/100.`
                      : 'Belum ada hasil analisis CV maupun wawancara AI untuk pelamar ini.';

              return (
                <div className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--md-primary)]">
                      <Sparkles size={15} aria-hidden="true" />
                      <span>AI Executive Summary</span>
                    </div>
                    <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${rec.cls}`}>
                      {rec.label}
                    </span>
                  </div>

                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed m-0">
                    {summaryText}
                  </p>
                  {penaltyNote && (
                    <p className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-xl m-0 leading-relaxed">
                      {penaltyNote}
                    </p>
                  )}

                  <div className="grid grid-cols-3 gap-3 pt-1">
                    <div className="p-3 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] text-center">
                      <div className="text-xs font-medium text-[var(--text-muted)]">Skor Gabungan</div>
                      <div className="tabular-nums text-lg font-bold text-[var(--md-primary)] mt-1">
                        {combinedScore != null ? `${combinedScore}/100` : '-'}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] text-center">
                      <div className="text-xs font-medium text-[var(--text-muted)]">Skor CV</div>
                      <div className="tabular-nums text-lg font-bold text-[var(--text-primary)] mt-1">
                        {cvScore != null ? `${cvScore}/100` : '-'}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] text-center">
                      <div className="text-xs font-medium text-[var(--text-muted)]">Wawancara AI</div>
                      <div className="tabular-nums text-lg font-bold text-[var(--text-primary)] mt-1">
                        {intScore != null ? `${intScore}/100` : 'Belum'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div
              role="tablist"
              aria-label="Detail evaluasi dan kolaborasi pelamar"
              className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[var(--md-surface-container)]"
            >
              {[
                { id: 'assessment', label: 'Hasil Evaluasi' },
                { id: 'candidate', label: 'Profil & CV' },
                { id: 'schedules', label: `Jadwal Lanjutan (${schedules.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.id}
                  onClick={() => {
                    haptics.tap();
                    setActiveTab(t.id);
                  }}
                  className={`flex-1 min-w-[7.5rem] min-h-[42px] px-3.5 rounded-full border-0 text-xs font-semibold transition-colors ${
                    activeTab === t.id
                      ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                      : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === 'assessment' && (
              <div className="space-y-6">
                {!assessment ? (
                  <p className="text-sm text-[var(--text-secondary)] py-6 text-center m-0">
                    Kandidat belum menyelesaikan sesi wawancara AI untuk lowongan ini.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                      <div className="text-xs text-[var(--text-secondary)]">
                        Laporan lengkap hasil wawancara AI kandidat termasuk riwayat pertanyaan dan rekomendasi sistem.
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          haptics.confirm();
                          generateInterviewReportPdf({
                            interview: {
                              ...(interview || {}),
                              candidate_name: interview?.candidate_name || app.candidate_name,
                              company_name: interview?.company_name || app.company_name,
                              target_position: interview?.target_position || app.job_title,
                            },
                            assessment,
                            questionsAndAnswers: questionsAndAnswers || [],
                          });
                        }}
                        className="btn-primary text-xs px-4 py-2"
                      >
                        <Download size={14} aria-hidden="true" />
                        <span>Unduh Laporan PDF</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                      <div className="md:col-span-5 flex flex-col items-center justify-center p-4 rounded-3xl bg-[var(--md-surface-container)]">
                        <ScoreGauge
                          score={effectiveScore}
                          size="md"
                          label={assessment.verdict || undefined}
                          caption="Skor wawancara AI"
                          perspective="hr"
                          showDescription
                        />
                      </div>
                      <div className="md:col-span-7 space-y-2.5">
                        {[
                          ['Keahlian Teknis', assessment.technical_score],
                          ['Pemahaman Konsep', assessment.conceptual_score],
                          ['Relevansi Jawaban', assessment.relevance_score ?? 0],
                          ['Pemecahan Masalah', assessment.problem_solving_score],
                          ['Komunikasi', assessment.communication_score],
                          ['Integritas', assessment.integrity_score ?? 100],
                        ].map(([lbl, sc]) => (
                          <div
                            key={lbl}
                            className="flex items-center justify-between text-sm px-4 py-3.5 rounded-2xl bg-[var(--md-surface-container)]"
                          >
                            <span className="flex items-center gap-2.5 font-medium text-[var(--text-primary)]">
                              <CheckCircle2
                                size={16}
                                className="text-[var(--md-primary)] shrink-0"
                                aria-hidden="true"
                              />
                              {lbl}
                            </span>
                            <span className="tabular-nums text-base font-bold text-[var(--text-primary)]">
                              {sc}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Hasil Deteksi Wajah & Pengurangan Poin Integritas */}
                    {(() => {
                      const im = assessment.integrity_metrics || {};
                      const noFaceCount = Number(im.noFaceCount || 0);
                      const multiFaceCount = Number(im.multiFaceCount || 0);
                      const tabSwitchCount = Number(im.tabSwitchCount || 0);

                      const items = [
                        { label: 'Wajah Hilang', count: noFaceCount, perUnit: 4 },
                        { label: 'Multi-Wajah', count: multiFaceCount, perUnit: 10 },
                        { label: 'Pindah Tab', count: tabSwitchCount, perUnit: 8 },
                      ];
                      const totalDeduction = items.reduce(
                        (sum, it) => sum + it.count * it.perUnit,
                        0
                      );
                      const integrityScoreVal = Number(
                        assessment.integrity_score ?? Math.max(0, 100 - totalDeduction)
                      );

                      return (
                        <div className="p-5 sm:p-6 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h4 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                                Hasil Deteksi Wajah &amp; Integritas
                              </h4>
                              <p className="text-xs text-[var(--text-secondary)] m-0 mt-0.5">
                                Rekap pelanggaran kamera/tab selama wawancara beserta rincian pengurangan poin integritas.
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-3 py-1 rounded-full text-xs font-semibold tabular-nums ${
                                  totalDeduction > 0
                                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                Pengurangan: {totalDeduction > 0 ? `-${totalDeduction}` : '0'} poin
                              </span>
                              <span className="px-3 py-1 rounded-full text-xs font-semibold tabular-nums bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-primary)]">
                                Skor Integritas: {integrityScoreVal}/100
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {items.map((it) => {
                              const deduction = it.count * it.perUnit;
                              return (
                                <div
                                  key={it.label}
                                  className="p-4 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] flex flex-col gap-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                                      {it.label}
                                    </span>
                                    <span
                                      className={`text-xs font-semibold tabular-nums ${
                                        deduction > 0
                                          ? 'text-rose-600 dark:text-rose-400'
                                          : 'text-emerald-600 dark:text-emerald-400'
                                      }`}
                                    >
                                      {deduction > 0 ? `-${deduction} poin` : '0 poin'}
                                    </span>
                                  </div>
                                  <div className="tabular-nums text-xl font-bold text-[var(--text-primary)]">
                                    {it.count}x
                                  </div>
                                  <div className="text-[11px] text-[var(--text-muted)]">
                                    Pengurangan -{it.perUnit} poin / kejadian
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div className="p-5 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] space-y-2.5">
                        <div className="text-xs font-semibold uppercase tracking-wide">
                          Kelebihan
                        </div>
                        <ul className="list-disc pl-5 m-0 space-y-1.5 text-sm leading-relaxed">
                          {(assessment.strengths || []).map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="p-5 rounded-2xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] space-y-2.5">
                        <div className="text-xs font-semibold uppercase tracking-wide">
                          Area Peningkatan
                        </div>
                        <ul className="list-disc pl-5 m-0 space-y-1.5 text-sm leading-relaxed">
                          {(assessment.improvement_areas || []).map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Summary Hasil Wawancara */}
                    <div className="p-5 sm:p-6 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-2.5">
                      <h4 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                        Summary Hasil Wawancara
                      </h4>
                      <p className="text-sm text-[var(--text-secondary)] leading-7 m-0">
                        {assessment.overall_summary ||
                          'Wawancara telah diproses oleh sistem AI. Belum ada ringkasan tambahan yang tercatat.'}
                      </p>
                    </div>

                    {/* Transkrip Wawancara */}
                    <div className="space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-display text-base font-semibold text-[var(--text-primary)] m-0">
                          Transkrip Wawancara
                        </h4>
                        <span className="text-xs font-medium text-[var(--text-muted)]">
                          {questionsAndAnswers?.length || 0} pertanyaan
                        </span>
                      </div>
                      {!questionsAndAnswers || questionsAndAnswers.length === 0 ? (
                        <div className="p-5 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] text-sm text-[var(--text-secondary)] text-center">
                          Belum ada transkrip pertanyaan yang tercatat pada sesi wawancara ini.
                        </div>
                      ) : (
                        <div className="space-y-3.5">
                          {questionsAndAnswers.map((qa) => {
                            const rawAns = (qa.answer_text || '').trim();
                            const isSkipped = !rawAns || rawAns.toLowerCase() === '[dilewati]';
                            return (
                              <div
                                key={qa.id || qa.turn_number}
                                className="p-4 sm:p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--card-border)] space-y-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--md-surface-container)] text-[var(--text-secondary)]">
                                    PERTANYAAN {qa.turn_number} (P{qa.turn_number})
                                  </span>
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                      isSkipped
                                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    }`}
                                  >
                                    {isSkipped ? 'Dilewati' : 'Terjawab'}
                                  </span>
                                </div>
                                <div className="text-sm font-semibold text-[var(--text-primary)] leading-relaxed">
                                  {qa.question_text}
                                </div>
                                <div
                                  className={`p-3.5 rounded-xl border-l-4 text-sm leading-relaxed ${
                                    isSkipped
                                      ? 'bg-amber-500/10 border-amber-500 text-[var(--text-secondary)] italic'
                                      : 'bg-[var(--md-surface-container)] border-[var(--md-primary)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  {isSkipped ? 'Jawaban: [Dilewati]' : rawAns}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'candidate' && (() => {
              const cvDoc = detail?.cvDocument || null;
              const matchScore = cvAnalysis ? Number(cvAnalysis.match_score ?? 0) : null;
              const barColor =
                matchScore >= 75
                  ? 'var(--color-success, #16a34a)'
                  : matchScore >= 50
                    ? 'var(--md-primary)'
                    : 'var(--md-warning)';

              return (
                <div className="space-y-5 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {/* Skor Kesesuaian CV dengan Bidang yang Dilamar */}
                  {cvAnalysis && (
                    <div className="p-5 sm:p-6 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-semibold text-[var(--md-primary)] tracking-wide">
                            Skor Kesesuaian CV dengan Posisi
                          </div>
                          <div className="text-base font-semibold text-[var(--text-primary)] mt-1">
                            {app.job_title}{' '}
                            <span className="font-normal text-[var(--text-muted)]">
                              ({app.department})
                            </span>
                          </div>
                        </div>
                        <span className="tabular-nums text-2xl font-bold text-[var(--text-primary)]">
                          {matchScore}
                          <span className="text-sm font-medium text-[var(--text-muted)]">/100</span>
                        </span>
                      </div>

                      <div className="h-2.5 w-full rounded-full bg-[var(--md-surface-container-highest)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(4, Math.min(100, matchScore))}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>

                      <p className="m-0 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {cvAnalysis.ai_explanation}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                        {Array.isArray(cvAnalysis.strengths) && cvAnalysis.strengths.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-primary)]">
                              Kesesuaian / Kelebihan CV
                            </div>
                            <ul className="list-disc pl-5 m-0 space-y-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                              {cvAnalysis.strengths.map((st, idx) => (
                                <li key={idx}>{st}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {Array.isArray(cvAnalysis.missing_qualifications) &&
                          cvAnalysis.missing_qualifications.length > 0 && (
                            <div className="space-y-2">
                              <div className="text-xs font-semibold uppercase tracking-wide text-[var(--md-warning)]">
                                Kualifikasi yang Belum Tercantum
                              </div>
                              <ul className="list-disc pl-5 m-0 space-y-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                                {cvAnalysis.missing_qualifications.map((mq, idx) => (
                                  <li key={idx}>{mq}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                      </div>
                    </div>
                  )}

                  {/* Dokumen CV Kandidat */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[var(--text-muted)]">
                        Dokumen CV yang Dikirim Kandidat
                      </div>
                      {cvDoc ? (
                        <div className="mt-1">
                          <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {cvDoc.file_name}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] mt-0.5">
                            {cvDoc.file_size ? `${Math.max(1, Math.round(cvDoc.file_size / 1024))} KB · ` : ''}
                            Diunggah{' '}
                            {new Date(cvDoc.created_at).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="text-sm text-[var(--text-muted)] mt-1">
                          Kandidat melamar tanpa melampirkan dokumen CV.
                        </div>
                      )}
                    </div>

                    {cvDoc && (
                      <button
                        type="button"
                        onClick={() => {
                          haptics.tap();
                          setCvViewerOpen(true);
                        }}
                        className="btn-primary text-xs px-4 min-h-[40px]"
                      >
                        <span>Lihat CV Kandidat</span>
                      </button>
                    )}
                  </div>

                  {/* Biodata Kandidat */}
                  <div className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--card-border)] grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs font-medium text-[var(--text-muted)]">Email</div>
                      <div className="text-sm font-medium text-[var(--text-primary)] mt-1">
                        {app.email || '-'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-[var(--text-muted)]">Telepon</div>
                      <div className="text-sm font-medium text-[var(--text-primary)] mt-1 tabular-nums">
                        {app.phone || '-'}
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <div className="text-xs font-medium text-[var(--text-muted)]">Pendidikan</div>
                      <div className="text-sm font-medium text-[var(--text-primary)] mt-1 leading-relaxed">
                        {app.education || '-'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-[var(--text-muted)]">Pengalaman Kerja</div>
                      <div className="text-sm font-medium text-[var(--text-primary)] mt-1 leading-relaxed">
                        {app.work_experience || '-'}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-[var(--text-muted)]">Keahlian</div>
                      {app.skills ? (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {String(app.skills)
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                            .map((skill) => (
                              <span
                                key={skill}
                                className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--md-surface-container)] text-[var(--text-primary)] border border-[var(--card-border)]"
                              >
                                {skill}
                              </span>
                            ))}
                        </div>
                      ) : (
                        <div className="text-sm font-medium text-[var(--text-primary)] mt-1">-</div>
                      )}
                    </div>
                  </div>

                  {/* Modal Pratinjau Isi CV Kandidat */}
                  <Modal
                    open={cvViewerOpen}
                    onClose={() => setCvViewerOpen(false)}
                    title={cvDoc ? `Pratinjau CV — ${cvDoc.file_name}` : 'Pratinjau CV Kandidat'}
                    maxWidth="max-w-3xl"
                  >
                    <div className="space-y-4">
                      <div className="p-3 sm:p-6 rounded-2xl bg-slate-200/70 dark:bg-slate-900/70 border border-[var(--card-border)] max-h-[68vh] overflow-y-auto">
                        {cvPdfLoading ? (
                          <div className="py-12 text-center text-xs text-slate-600 dark:text-slate-300">
                            Memuat dokumen CV...
                          </div>
                        ) : cvPdfBytes && !cvPdfFailed ? (
                          <PdfCanvasViewer data={cvPdfBytes} onError={handleCvPdfError} />
                        ) : cvDoc?.extracted_text ? (
                          (() => {
                            const rawText = String(cvDoc.extracted_text);
                            const normalizedText = rawText.includes('\n')
                              ? rawText
                              : rawText
                                  .replace(
                                    /\s+(PROJECTS\s*&\s*CERTIFICATIONS|SKILLS\s*&\s*LANGUAGES|WORK\s+EXPERIENCE|SUMMARY|RINGKASAN|EXPERIENCE|PENGALAMAN|EDUCATION|PENDIDIKAN|PROJECTS|PROYEK|CERTIFICATIONS|SERTIFIKASI|SKILLS|KEAHLIAN|LANGUAGES|BAHASA)\s+/g,
                                    '\n$1\n'
                                  )
                                  .replace(/\s*•\s+/g, '\n• ');
                            const lines = normalizedText
                              .split('\n')
                              .map((l) => l.trim());
                            const SECTION_RE =
                              /^(SUMMARY|RINGKASAN|EXPERIENCE|PENGALAMAN|WORK EXPERIENCE|EDUCATION|PENDIDIKAN|PROJECTS|PROYEK|CERTIFICATIONS|SERTIFIKASI|PROJECTS & CERTIFICATIONS|SKILLS|KEAHLIAN|SKILLS & LANGUAGES|LANGUAGES|BAHASA)$/i;

                            const headerLines = [];
                            const sections = [];
                            let currentSection = null;

                            for (const line of lines) {
                              if (!line) continue;
                              if (SECTION_RE.test(line)) {
                                currentSection = { title: line.toUpperCase(), items: [] };
                                sections.push(currentSection);
                              } else if (currentSection) {
                                currentSection.items.push(line);
                              } else {
                                headerLines.push(line);
                              }
                            }

                            return (
                              <div className="bg-white text-slate-900 rounded-xl shadow-md border border-slate-200 max-w-[680px] mx-auto px-7 sm:px-10 py-8 sm:py-10 space-y-5 text-[12.5px] leading-relaxed break-words">
                                {/* Header */}
                                {headerLines.length > 0 && (
                                  headerLines[0].length > 80 && sections.length === 0 ? (
                                    <div className="text-left text-xs leading-relaxed text-slate-800 whitespace-pre-wrap break-words">
                                      {headerLines.join('\n\n')}
                                    </div>
                                  ) : headerLines[0].length > 55 && headerLines[0].includes('|') ? (
                                    <div className="text-center space-y-1 pb-2 border-b border-slate-200">
                                      <h3 className="text-xl font-bold uppercase tracking-wide text-slate-900 m-0">
                                        {app.full_name || headerLines[0].split('|')[0].trim()}
                                      </h3>
                                      <div className="text-[11px] text-slate-600 leading-relaxed">
                                        {headerLines.join(' ')}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="text-center space-y-1 pb-2 border-b border-slate-200">
                                      <h3 className="text-xl font-bold uppercase tracking-wide text-slate-900 m-0">
                                        {headerLines[0]}
                                      </h3>
                                      {headerLines[1] && (
                                        <div className="text-xs font-semibold text-slate-700">
                                          {headerLines[1]}
                                        </div>
                                      )}
                                      {headerLines.slice(2).map((hl, idx) => (
                                        <div key={idx} className="text-[11px] text-slate-600">
                                          {hl}
                                        </div>
                                      ))}
                                    </div>
                                  )
                                )}

                                {/* Sections */}
                                {sections.length > 0 ? (
                                  sections.map((sec, sIdx) => (
                                    <div key={sIdx} className="space-y-1.5">
                                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-900 border-b border-slate-900 pb-0.5">
                                        {sec.title}
                                      </div>
                                      <div className="space-y-1 text-slate-800">
                                        {sec.items.map((item, iIdx) => {
                                          const isBullet = /^[-•*]\s+/.test(item);
                                          if (isBullet) {
                                            return (
                                              <div key={iIdx} className="flex items-start gap-2 pl-2">
                                                <span className="text-slate-700 select-none">•</span>
                                                <span>{item.replace(/^[-•*]\s+/, '')}</span>
                                              </div>
                                            );
                                          }
                                          const isHeadingLike =
                                            (sec.title.includes('EXPERIENCE') || sec.title.includes('EDUCATION') || sec.title.includes('PROJECT')) &&
                                            (item.includes('—') || /\(\d{4}/.test(item));
                                          return (
                                            <p
                                              key={iIdx}
                                              className={`m-0 ${isHeadingLike ? 'font-semibold text-slate-900 pt-1' : ''}`}
                                            >
                                              {item}
                                            </p>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  ))
                                ) : (
                                  <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-slate-800 m-0">
                                    {cvDoc.extracted_text}
                                  </pre>
                                )}
                              </div>
                            );
                          })()
                        ) : (
                          <div className="bg-white text-slate-500 rounded-xl border border-slate-200 max-w-[680px] mx-auto p-10 text-center text-sm">
                            Teks dokumen CV tidak tersedia.
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {cvPdfUrl && (
                          <a
                            href={cvPdfUrl}
                            download={cvDoc?.file_name || 'CV-Kandidat.pdf'}
                            className="btn-tonal text-xs no-underline"
                          >
                            <Download size={14} aria-hidden="true" />
                            <span>Unduh PDF Asli</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setCvViewerOpen(false)}
                          className="btn-secondary text-xs"
                        >
                          Tutup
                        </button>
                      </div>
                    </div>
                  </Modal>
                </div>
              );
            })()}

            {activeTab === 'transcript' && (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {questionsAndAnswers.length === 0 ? (
                  <p className="text-sm text-[var(--text-secondary)] m-0">
                    Belum ada transkrip wawancara untuk kandidat ini.
                  </p>
                ) : (
                  questionsAndAnswers.map((qa) => (
                    <article
                      key={qa.id}
                      className="p-4 rounded-2xl bg-[var(--md-surface-container)] text-xs space-y-1.5"
                    >
                      <div className="font-semibold text-[var(--md-primary)]">
                        P{qa.turn_number} ({qa.stage}): {qa.question_text}
                      </div>
                      <div className="text-[var(--text-primary)] leading-relaxed">
                        <strong>Jawaban:</strong> {qa.answer_text || '[Dilewati]'}
                      </div>
                      {qa.answer_summary && (
                        <div className="text-[var(--text-secondary)] pt-1.5 border-t border-[var(--card-border)]">
                          Catatan evaluasi: {qa.answer_summary}
                        </div>
                      )}
                    </article>
                  ))
                )}
              </div>
            )}

            {activeTab === 'schedules' && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-semibold m-0">
                    Jadwal Wawancara Lanjutan
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] m-0 mt-1 leading-relaxed">
                    Atur sesi wawancara video atau tatap muka beserta tautan Google Calendar dan undangan .ics.
                  </p>
                </div>

                {schedules.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-[var(--md-surface-container)] text-center space-y-2">
                    <Calendar
                      size={24}
                      className="mx-auto text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      Belum ada jadwal wawancara lanjutan
                    </div>
                    <p className="text-sm text-[var(--text-secondary)] m-0 max-w-md mx-auto leading-relaxed">
                      Buat jadwal wawancara tatap muka atau video conference setelah kandidat lolos seleksi awal.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {schedules.map((sc) => {
                      const isActive = sc.status === 'scheduled' || sc.status === 'rescheduled';
                      return (
                        <article
                          key={sc.id}
                          className="p-5 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-4 text-sm leading-relaxed"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="text-base font-semibold text-[var(--text-primary)]">
                                {sc.stage_title}
                              </div>
                              <div className="text-sm text-[var(--text-secondary)] mt-0.5">
                                {new Date(sc.scheduled_start).toLocaleString('id-ID', {
                                  weekday: 'long',
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}{' '}
                                -{' '}
                                {new Date(sc.scheduled_end).toLocaleTimeString('id-ID', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}{' '}
                                ({sc.timezone})
                              </div>
                            </div>
                            <StatusBadge status={sc.status} />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[var(--text-secondary)]">
                            <div className="sm:col-span-2 flex items-center gap-2">
                              {sc.interview_mode === 'onsite' ? (
                                <MapPin size={15} className="text-[var(--md-primary)] shrink-0" aria-hidden="true" />
                              ) : (
                                <Video size={15} className="text-[var(--md-primary)] shrink-0" aria-hidden="true" />
                              )}
                              <span className="font-medium text-[var(--text-primary)] break-all">
                                {sc.location_or_url}
                              </span>
                            </div>
                            {sc.interviewer_name && (
                              <div>
                                <div className="text-xs font-medium text-[var(--text-muted)]">
                                  Pewawancara
                                </div>
                                <div className="text-sm font-medium text-[var(--text-primary)] mt-0.5">
                                  {sc.interviewer_name}
                                </div>
                              </div>
                            )}
                            {sc.candidate_instructions && (
                              <div>
                                <div className="text-xs font-medium text-[var(--text-muted)]">
                                  Instruksi Kandidat
                                </div>
                                <div className="text-sm text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                                  {sc.candidate_instructions}
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--card-border)]">
                            <div className="flex flex-wrap items-center gap-2">
                              {sc.google_calendar_url && isActive && (
                                <a
                                  href={sc.google_calendar_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn-tonal text-xs px-3.5 min-h-[38px]"
                                >
                                  <ExternalLink size={13} aria-hidden="true" />
                                  <span>Google Calendar</span>
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDownloadIcs(sc.id)}
                                className="btn-secondary text-xs px-3.5 min-h-[38px]"
                              >
                                <Download size={13} aria-hidden="true" />
                                <span>Unduh .ics</span>
                              </button>
                            </div>

                            {isActive && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditScheduleModal(sc)}
                                  className="btn-ghost text-xs px-3 min-h-[38px]"
                                >
                                  Ubah Jadwal
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleQuickScheduleStatus(sc.id, 'completed')}
                                  className="btn-ghost text-xs px-3 min-h-[38px]"
                                >
                                  Tandai Selesai
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleQuickScheduleStatus(sc.id, 'cancelled')}
                                  className="btn-ghost text-xs text-[var(--md-error)] px-3 min-h-[38px]"
                                >
                                  <XCircle size={14} aria-hidden="true" />
                                  <span>Batalkan</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'notes' && (
              <div className="space-y-6">
                <div className="p-3.5 rounded-2xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] flex items-start gap-2.5 text-xs leading-relaxed">
                  <ShieldAlert size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong>Ruang Internal Tim HR:</strong> Seluruh catatan diskusi dan riwayat audit di tab ini bersifat rahasia untuk internal perusahaan dan tidak pernah ditampilkan kepada kandidat.
                  </span>
                </div>

                <form
                  onSubmit={handleAddInternalNote}
                  className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="note-author" className="field-label text-xs">
                        Nama Peninjau / Anggota HR
                      </label>
                      <input
                        id="note-author"
                        type="text"
                        className="input-field"
                        value={noteForm.authorName}
                        onChange={(e) =>
                          setNoteForm((prev) => ({ ...prev, authorName: e.target.value }))
                        }
                        placeholder="Misalnya: Rina (HR Tech Recruiter)"
                        required
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label
                        htmlFor="note-pinned"
                        className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        <input
                          id="note-pinned"
                          type="checkbox"
                          checked={noteForm.isPinned}
                          onChange={(e) =>
                            setNoteForm((prev) => ({ ...prev, isPinned: e.target.checked }))
                          }
                          className="w-4 h-4"
                        />
                        <span>Sematkan catatan penting di urutan teratas</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="note-body" className="field-label text-xs">
                      Catatan Evaluasi Internal
                    </label>
                    <textarea
                      id="note-body"
                      rows={2}
                      className="input-field"
                      value={noteForm.body}
                      onChange={(e) =>
                        setNoteForm((prev) => ({ ...prev, body: e.target.value }))
                      }
                      placeholder="Tulis observasi wawancara, ekspektasi gaji, atau rekomendasi diskusi tim..."
                      required
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="btn-primary text-xs"
                      disabled={savingNote || !noteForm.body.trim()}
                    >
                      {savingNote ? 'Menyimpan...' : 'Tambah Catatan Internal'}
                    </button>
                  </div>
                </form>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-[var(--text-muted)] m-0">
                    Daftar Catatan Tim HR ({internalNotes.length})
                  </h3>
                  {internalNotes.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)] m-0 py-2">
                      Belum ada catatan internal pada pelamar ini.
                    </p>
                  ) : (
                    internalNotes.map((note) => (
                      <article
                        key={note.id}
                        className={`p-4 rounded-2xl border text-xs space-y-2 ${
                          note.is_pinned
                            ? 'bg-[var(--md-primary-container)]/55 border-[var(--md-primary)]'
                            : 'bg-[var(--md-surface-container)] border-[var(--card-border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {note.author_name}
                            </span>
                            {note.is_pinned && (
                              <span className="px-2 py-0.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-[10px] font-semibold">
                                Disematkan
                              </span>
                            )}
                            <span className="text-[var(--text-muted)]">
                              {new Date(note.created_at).toLocaleString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleTogglePinNote(note.id)}
                              className={`icon-btn w-9 h-9 ${
                                note.is_pinned ? 'text-[var(--md-primary)]' : ''
                              }`}
                              title={note.is_pinned ? 'Lepas sematan' : 'Sematkan catatan'}
                              aria-label={note.is_pinned ? 'Lepas sematan catatan' : 'Sematkan catatan'}
                            >
                              <Pin size={15} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteNote(note.id)}
                              className="icon-btn w-9 h-9 text-[var(--md-error)]"
                              title="Hapus catatan"
                              aria-label="Hapus catatan internal"
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        <p className="m-0 text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                          {note.body}
                        </p>
                      </article>
                    ))
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--card-border)]">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <History size={15} className="text-[var(--md-primary)]" aria-hidden="true" />
                      <span>Riwayat Audit Perubahan Status</span>
                    </div>
                    {statusLogs.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)] m-0">
                        Belum ada riwayat perubahan status tercatat.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {statusLogs.map((log) => (
                          <div
                            key={log.id}
                            className="p-3 rounded-xl bg-[var(--md-surface-container)] text-xs space-y-1"
                          >
                            <div className="font-semibold text-[var(--text-primary)]">
                              {log.from_status ? `${log.from_status} -> ${log.to_status}` : log.to_status}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              Oleh {log.actor_name} ·{' '}
                              {new Date(log.created_at).toLocaleString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                            {log.reason_note && (
                              <div className="text-[var(--text-secondary)] leading-relaxed">
                                {log.reason_note}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <Mail size={15} className="text-[var(--md-primary)]" aria-hidden="true" />
                      <span>Log Pengiriman Email Kandidat</span>
                    </div>
                    {emailLogs.length === 0 ? (
                      <p className="text-xs text-[var(--text-secondary)] m-0">
                        Belum ada email transaksional yang dipicu pada lamaran ini.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {emailLogs.map((em) => (
                          <div
                            key={em.id}
                            className="p-3 rounded-xl bg-[var(--md-surface-container)] text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[var(--text-primary)] truncate">
                                {em.event_type}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                                  em.delivery_status === 'sent'
                                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                                    : em.delivery_status === 'failed'
                                      ? 'bg-[var(--md-error-container)] text-[var(--md-on-error-container)]'
                                      : 'bg-[var(--md-surface-container-highest)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {em.delivery_status === 'sent'
                                  ? 'Terkirim'
                                  : em.delivery_status === 'failed'
                                    ? 'Gagal'
                                    : 'Mode Log'}
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] truncate">
                              Ke: {em.recipient_email} ·{' '}
                              {new Date(em.created_at).toLocaleString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        <Modal
          open={reviewModalOpen}
          title="Tinjauan HR & Pembaruan Status"
          onClose={closeReviewModal}
          maxWidth={reviewForm.status === 'Shortlisted' ? 'max-w-2xl' : undefined}
        >
          <form onSubmit={handleSaveReview} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <CustomSelect
                id="hr-status"
                label="Status Lamaran"
                value={reviewForm.status}
                onChange={(val) => {
                  if (val === 'Shortlisted') {
                    setScheduleForm((prev) =>
                      prev.scheduledStart && prev.scheduledEnd
                        ? { ...prev, interviewerName: prev.interviewerName || reviewForm.actorName || defaultReviewerName }
                        : createDefaultScheduleForm(reviewForm.actorName || defaultReviewerName)
                    );
                  }
                  setReviewForm((prev) => ({ ...prev, status: val }));
                }}
                options={STATUS_SELECT_OPTIONS}
              />

              <div>
                <label htmlFor="hr-actor" className="field-label">
                  Nama Peninjau HR
                </label>
                <input
                  id="hr-actor"
                  type="text"
                  className="input-field"
                  value={reviewForm.actorName}
                  onChange={(e) =>
                    setReviewForm((prev) => ({ ...prev, actorName: e.target.value }))
                  }
                  placeholder="Nama perekrut"
                />
              </div>
            </div>

            {reviewForm.status === 'Shortlisted' ? (
              <>
                <div className="border-t border-[var(--border-subtle)] pt-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="review-sched-title" className="field-label">
                        Nama Tahap Wawancara
                      </label>
                      <input
                        id="review-sched-title"
                        type="text"
                        className="input-field"
                        value={scheduleForm.stageTitle}
                        onChange={(e) =>
                          setScheduleForm((prev) => ({ ...prev, stageTitle: e.target.value }))
                        }
                        placeholder="Misalnya: Wawancara User & Tech Lead"
                        required
                      />
                    </div>

                    <CustomSelect
                      id="review-sched-mode"
                      label="Metode Pelaksanaan"
                      value={scheduleForm.interviewMode}
                      onChange={(val) =>
                        setScheduleForm((prev) => ({ ...prev, interviewMode: val }))
                      }
                      options={MODE_OPTIONS}
                    />

                    <div>
                      <label htmlFor="review-sched-start" className="field-label">
                        Waktu Mulai
                      </label>
                      <input
                        id="review-sched-start"
                        type="datetime-local"
                        className="input-field font-mono-num"
                        value={scheduleForm.scheduledStart}
                        onChange={(e) =>
                          setScheduleForm((prev) => ({ ...prev, scheduledStart: e.target.value }))
                        }
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="review-sched-end" className="field-label">
                        Waktu Selesai
                      </label>
                      <input
                        id="review-sched-end"
                        type="datetime-local"
                        className="input-field font-mono-num"
                        value={scheduleForm.scheduledEnd}
                        onChange={(e) =>
                          setScheduleForm((prev) => ({ ...prev, scheduledEnd: e.target.value }))
                        }
                        required
                      />
                    </div>

                    <CustomSelect
                      id="review-sched-tz"
                      label="Zona Waktu"
                      value={scheduleForm.timezone}
                      onChange={(val) =>
                        setScheduleForm((prev) => ({ ...prev, timezone: val }))
                      }
                      options={TIMEZONE_OPTIONS}
                    />

                    <div>
                      <label htmlFor="review-sched-interviewer" className="field-label">
                        Pewawancara (PIC)
                      </label>
                      <input
                        id="review-sched-interviewer"
                        type="text"
                        className="input-field"
                        value={scheduleForm.interviewerName}
                        onChange={(e) =>
                          setScheduleForm((prev) => ({ ...prev, interviewerName: e.target.value }))
                        }
                        placeholder="Nama pewawancara atau panel"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="review-sched-loc" className="field-label">
                      {scheduleForm.interviewMode === 'onsite'
                        ? 'Alamat Lengkap Kantor / Ruang Rapat'
                        : 'Tautan Video Conference (Google Meet / Zoom / Teams)'}
                    </label>
                    <input
                      id="review-sched-loc"
                      type="text"
                      className="input-field"
                      value={scheduleForm.locationOrUrl}
                      onChange={(e) =>
                        setScheduleForm((prev) => ({ ...prev, locationOrUrl: e.target.value }))
                      }
                      placeholder={
                        scheduleForm.interviewMode === 'onsite'
                          ? 'Gedung Menara Utama Lt. 12, Jakarta Selatan'
                          : 'https://meet.google.com/...'
                      }
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="review-sched-inst" className="field-label">
                      Instruksi Persiapan untuk Kandidat (Opsional)
                    </label>
                    <textarea
                      id="review-sched-inst"
                      rows={2}
                      className="input-field"
                      value={scheduleForm.candidateInstructions}
                      onChange={(e) =>
                        setScheduleForm((prev) => ({
                          ...prev,
                          candidateInstructions: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <label
                    htmlFor="review-sched-email"
                    className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-secondary)]"
                  >
                    <input
                      id="review-sched-email"
                      type="checkbox"
                      checked={scheduleForm.sendEmail}
                      onChange={(e) =>
                        setScheduleForm((prev) => ({ ...prev, sendEmail: e.target.checked }))
                      }
                      className="w-4 h-4"
                    />
                    <span>Kirim email undangan beserta lampiran kalender (.ics) kepada kandidat</span>
                  </label>
                </div>

                <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                  <button type="button" onClick={closeReviewModal} className="btn-ghost">
                    Batal
                  </button>
                  <button type="submit" className="btn-primary" disabled={savingReview}>
                    {savingReview ? 'Menyimpan...' : 'Simpan & Undang Kandidat'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label htmlFor="hr-score" className="field-label">
                    Koreksi Skor HR (Opsional, 0 hingga 100)
                  </label>
                  <input
                    id="hr-score"
                    type="number"
                    min={0}
                    max={100}
                    className="input-field font-mono-num"
                    value={reviewForm.hrOverrideScore}
                    onChange={(e) =>
                      setReviewForm((prev) => ({ ...prev, hrOverrideScore: e.target.value }))
                    }
                    placeholder="Kosongkan untuk mempertahankan skor sistem"
                  />
                </div>

                <div>
                  <label htmlFor="hr-notes" className="field-label">
                    Catatan Keputusan Internal HR (Hanya Internal)
                  </label>
                  <textarea
                    id="hr-notes"
                    rows={2}
                    className="input-field"
                    value={reviewForm.hrNotes}
                    onChange={(e) => setReviewForm((prev) => ({ ...prev, hrNotes: e.target.value }))}
                    placeholder="Alasan perubahan status untuk audit internal tim HR..."
                  />
                </div>

                <div>
                  <label htmlFor="hr-public-msg" className="field-label">
                    Pesan Tambahan untuk Kandidat di Email (Opsional)
                  </label>
                  <textarea
                    id="hr-public-msg"
                    rows={2}
                    className="input-field"
                    value={reviewForm.publicCandidateMessage}
                    onChange={(e) =>
                      setReviewForm((prev) => ({ ...prev, publicCandidateMessage: e.target.value }))
                    }
                    placeholder="Pesan sopan yang boleh dibaca kandidat apabila status berubah..."
                  />
                </div>

                <label
                  htmlFor="hr-send-email"
                  className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-secondary)]"
                >
                  <input
                    id="hr-send-email"
                    type="checkbox"
                    checked={reviewForm.sendEmail}
                    onChange={(e) =>
                      setReviewForm((prev) => ({ ...prev, sendEmail: e.target.checked }))
                    }
                    className="w-4 h-4"
                  />
                  <span>Kirim email pemberitahuan otomatis ke kandidat jika status berubah</span>
                </label>

                <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                  <button type="button" onClick={closeReviewModal} className="btn-ghost">
                    Batal
                  </button>
                  <button type="submit" className="btn-primary" disabled={savingReview}>
                    {savingReview ? 'Menyimpan...' : 'Simpan Keputusan HR'}
                  </button>
                </div>
              </>
            )}
          </form>
        </Modal>

        <Modal
          open={scheduleModalOpen}
          title={
            scheduleForm.editingId
              ? 'Ubah Jadwal Wawancara Lanjutan'
              : 'Buat Jadwal Wawancara Lanjutan'
          }
          onClose={closeScheduleModal}
          maxWidth="max-w-2xl"
        >
          <form onSubmit={handleSaveSchedule} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="sched-title" className="field-label">
                  Nama Tahap Wawancara
                </label>
                <input
                  id="sched-title"
                  type="text"
                  className="input-field"
                  value={scheduleForm.stageTitle}
                  onChange={(e) =>
                    setScheduleForm((prev) => ({ ...prev, stageTitle: e.target.value }))
                  }
                  placeholder="Misalnya: Wawancara User & Tech Lead"
                  required
                />
              </div>

              <CustomSelect
                id="sched-mode"
                label="Metode Pelaksanaan"
                value={scheduleForm.interviewMode}
                onChange={(val) =>
                  setScheduleForm((prev) => ({ ...prev, interviewMode: val }))
                }
                options={MODE_OPTIONS}
              />

              <div>
                <label htmlFor="sched-start" className="field-label">
                  Waktu Mulai
                </label>
                <input
                  id="sched-start"
                  type="datetime-local"
                  className="input-field font-mono-num"
                  value={scheduleForm.scheduledStart}
                  onChange={(e) =>
                    setScheduleForm((prev) => ({ ...prev, scheduledStart: e.target.value }))
                  }
                  required
                />
              </div>

              <div>
                <label htmlFor="sched-end" className="field-label">
                  Waktu Selesai
                </label>
                <input
                  id="sched-end"
                  type="datetime-local"
                  className="input-field font-mono-num"
                  value={scheduleForm.scheduledEnd}
                  onChange={(e) =>
                    setScheduleForm((prev) => ({ ...prev, scheduledEnd: e.target.value }))
                  }
                  required
                />
              </div>

              <CustomSelect
                id="sched-tz"
                label="Zona Waktu"
                value={scheduleForm.timezone}
                onChange={(val) => setScheduleForm((prev) => ({ ...prev, timezone: val }))}
                options={TIMEZONE_OPTIONS}
              />

              <div>
                <label htmlFor="sched-interviewer" className="field-label">
                  Pewawancara (PIC)
                </label>
                <input
                  id="sched-interviewer"
                  type="text"
                  className="input-field"
                  value={scheduleForm.interviewerName}
                  onChange={(e) =>
                    setScheduleForm((prev) => ({ ...prev, interviewerName: e.target.value }))
                  }
                  placeholder="Nama pewawancara atau panel"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sched-loc" className="field-label">
                {scheduleForm.interviewMode === 'onsite'
                  ? 'Alamat Lengkap Kantor / Ruang Rapat'
                  : 'Tautan Video Conference (Google Meet / Zoom / Teams)'}
              </label>
              <input
                id="sched-loc"
                type="text"
                className="input-field"
                value={scheduleForm.locationOrUrl}
                onChange={(e) =>
                  setScheduleForm((prev) => ({ ...prev, locationOrUrl: e.target.value }))
                }
                placeholder={
                  scheduleForm.interviewMode === 'onsite'
                    ? 'Gedung Menara Utama Lt. 12, Jakarta Selatan'
                    : 'https://meet.google.com/...'
                }
                required
              />
            </div>

            <div>
              <label htmlFor="sched-inst" className="field-label">
                Instruksi Persiapan untuk Kandidat (Opsional)
              </label>
              <textarea
                id="sched-inst"
                rows={2}
                className="input-field"
                value={scheduleForm.candidateInstructions}
                onChange={(e) =>
                  setScheduleForm((prev) => ({
                    ...prev,
                    candidateInstructions: e.target.value,
                  }))
                }
              />
            </div>

            <div className="space-y-2 pt-1">
              {!scheduleForm.editingId && (
                <label
                  htmlFor="sched-shortlist"
                  className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-secondary)]"
                >
                  <input
                    id="sched-shortlist"
                    type="checkbox"
                    checked={scheduleForm.moveToShortlisted}
                    onChange={(e) =>
                      setScheduleForm((prev) => ({
                        ...prev,
                        moveToShortlisted: e.target.checked,
                      }))
                    }
                    className="w-4 h-4"
                  />
                  <span>Perbarui status lamaran kandidat menjadi Shortlisted secara otomatis</span>
                </label>
              )}

              <label
                htmlFor="sched-email"
                className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-secondary)]"
              >
                <input
                  id="sched-email"
                  type="checkbox"
                  checked={scheduleForm.sendEmail}
                  onChange={(e) =>
                    setScheduleForm((prev) => ({ ...prev, sendEmail: e.target.checked }))
                  }
                  className="w-4 h-4"
                />
                <span>
                  Kirim email undangan beserta lampiran kalender (<code>.ics</code>) kepada kandidat
                </span>
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button type="button" onClick={closeScheduleModal} className="btn-ghost">
                Batal
              </button>
              <button type="submit" className="btn-primary" disabled={savingSchedule}>
                {savingSchedule
                  ? 'Menyimpan...'
                  : scheduleForm.editingId
                    ? 'Simpan Perubahan Jadwal'
                    : 'Simpan & Undang Kandidat'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  const positionFilterOptions = [
    { value: 'ALL', label: 'Semua Posisi' },
    ...Array.from(new Set(applicants.map((a) => a.job_title).filter(Boolean))).map((title) => ({
      value: title,
      label: title,
    })),
  ];

  const filtered = applicants
    .filter((a) => {
      if (positionFilter !== 'ALL' && a.job_title !== positionFilter) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (
        search &&
        !`${a.candidate_name} ${a.candidate_email} ${a.job_title}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const getTotal = (x) => {
        const hasCv = x.cv_match_score != null;
        const hasInt = x.interview_score != null;
        if (hasCv && hasInt) return Math.round(Number(x.cv_match_score) * 0.4 + Number(x.interview_score) * 0.6);
        if (hasInt) return Math.round(Number(x.interview_score));
        if (hasCv) return Math.round(Number(x.cv_match_score));
        return -1;
      };
      if (sortBy === 'total_desc') return getTotal(b) - getTotal(a);
      if (sortBy === 'total_asc') return getTotal(a) - getTotal(b);
      if (sortBy === 'name_asc') return String(a.candidate_name || '').localeCompare(String(b.candidate_name || ''));
      return new Date(b.created_at) - new Date(a.created_at);
    });

  const hasActiveFilters =
    Boolean(search) ||
    positionFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daftar Pelamar"
        subtitle="Kelola seluruh pelamar, seleksi CV, hasil wawancara AI, serta keputusan status dalam satu halaman."
      />

      {loading ? (
        <SkeletonCard lines={6} />
      ) : applicants.length === 0 ? (
        <EmptyState
          title="Belum ada pelamar masuk"
          description="Kandidat yang melamar ke lowongan aktif perusahaan Anda akan tampil otomatis di halaman ini."
        />
      ) : (
        <div className="surface-card p-5 sm:p-6 space-y-4">
          <div className="space-y-3">
            <div className="relative">
              <label htmlFor="app-search" className="sr-only">
                Cari pelamar
              </label>
              <Search
                size={17}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                id="app-search"
                type="search"
                className="input-field input-field-with-icon pl-11"
                placeholder="Cari nama kandidat, email, atau posisi yang dilamar..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <CustomSelect
                id="app-position"
                ariaLabel="Filter posisi"
                value={positionFilter}
                onChange={setPositionFilter}
                options={positionFilterOptions}
                searchable={positionFilterOptions.length > 6}
              />

              <CustomSelect
                id="app-status"
                ariaLabel="Filter status lamaran"
                value={statusFilter}
                onChange={setStatusFilter}
                options={FILTER_STATUS_OPTIONS}
                searchable={false}
              />

              <CustomSelect
                id="app-sort"
                ariaLabel="Urutkan pelamar"
                value={sortBy}
                onChange={setSortBy}
                options={SORT_OPTIONS}
                searchable={false}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span>
                Menampilkan <strong className="text-[var(--text-primary)]">{filtered.length}</strong> dari{' '}
                {applicants.length} pelamar
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors bg-[var(--md-surface-container)] text-[var(--text-secondary)] border-[var(--card-border)] hover:text-[var(--text-primary)]"
                >
                  <Download size={14} aria-hidden="true" />
                  <span>Export CSV</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setBlindMode((prev) => !prev);
                  }}
                  aria-pressed={blindMode}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                    blindMode
                      ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)] border-[var(--md-primary)]'
                      : 'bg-[var(--md-surface-container)] text-[var(--text-secondary)] border-[var(--card-border)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {blindMode ? (
                    <EyeOff size={14} aria-hidden="true" />
                  ) : (
                    <Eye size={14} aria-hidden="true" />
                  )}
                  <span>Blind Mode</span>
                </button>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setSearch('');
                      setPositionFilter('ALL');
                      setStatusFilter('ALL');
                    }}
                    className="text-xs font-semibold text-[var(--md-primary)] hover:underline bg-transparent border-0 cursor-pointer p-0"
                  >
                    Reset Filter
                  </button>
                )}

                <div
                  role="group"
                  aria-label="Mode tampilan daftar pelamar"
                  className="inline-flex items-center p-1 rounded-xl bg-[var(--md-surface-container)] border border-[var(--card-border)]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setViewMode('list');
                    }}
                    aria-pressed={viewMode === 'list'}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border-0 cursor-pointer transition-colors ${
                      viewMode === 'list'
                        ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                        : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <List size={14} aria-hidden="true" />
                    <span>List</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setViewMode('board');
                    }}
                    aria-pressed={viewMode === 'board'}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border-0 cursor-pointer transition-colors ${
                      viewMode === 'board'
                        ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                        : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <LayoutGrid size={14} aria-hidden="true" />
                    <span>Kanban</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-6 text-center m-0">
              Tidak ada pelamar yang cocok dengan filter saat ini.
            </p>
          ) : viewMode === 'board' ? (
            <div className="overflow-x-auto pb-2">
              <div className="grid grid-flow-col auto-cols-[minmax(240px,1fr)] gap-3 min-w-[1100px]">
                {KANBAN_COLUMNS.map((col) => {
                  const colApps = filtered.filter((a) => a.status === col.value);
                  const isDragOver = dragOverStatus === col.value;
                  return (
                    <section
                      key={col.value}
                      aria-label={col.label}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverStatus !== col.value) setDragOverStatus(col.value);
                      }}
                      onDragLeave={() => {
                        if (dragOverStatus === col.value) setDragOverStatus(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const droppedId = draggedAppId || e.dataTransfer.getData('text/plain');
                        setDragOverStatus(null);
                        setDraggedAppId(null);
                        if (droppedId) {
                          handleMoveApplicantStatus(droppedId, col.value);
                        }
                      }}
                      className={`flex flex-col rounded-2xl p-3 bg-[var(--md-surface-container)] border transition-all min-h-[260px] ${
                        isDragOver
                          ? 'border-[var(--md-primary)] ring-2 ring-[var(--md-primary)]/30'
                          : 'border-[var(--card-border)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[var(--card-border)]">
                        <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {col.label}
                        </span>
                        <span className="font-mono-num text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--md-surface-container-highest)] text-[var(--text-secondary)]">
                          {colApps.length}
                        </span>
                      </div>

                      <div className="space-y-2.5 flex-1">
                        {colApps.length === 0 ? (
                          <div className="text-[11px] text-[var(--text-muted)] text-center py-6 border border-dashed border-[var(--card-border)] rounded-xl">
                            Tarik kartu ke sini
                          </div>
                        ) : (
                          colApps.map((a) => (
                            <article
                              key={a.id}
                              draggable={movingAppId !== a.id}
                              onDragStart={(e) => {
                                setDraggedAppId(a.id);
                                e.dataTransfer.setData('text/plain', String(a.id));
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onDragEnd={() => {
                                setDraggedAppId(null);
                                setDragOverStatus(null);
                              }}
                              onClick={() => {
                                haptics.tap();
                                onSelectApp(a.id);
                              }}
                              className={`p-3 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] space-y-2 cursor-grab active:cursor-grabbing hover:border-[var(--md-primary)] transition-colors ${
                                draggedAppId === a.id || movingAppId === a.id ? 'opacity-60' : ''
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-xs text-[var(--text-primary)] truncate">
                                  {maskName(a.id, a.candidate_name)}
                                </div>
                                <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                                  {a.job_title}
                                </div>
                              </div>
                              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[var(--card-border)]">
                                <span className="font-mono-num text-[var(--text-muted)]">
                                  CV: {a.cv_match_score != null ? a.cv_match_score : '-'}
                                </span>
                                <span className="font-mono-num font-semibold text-[var(--md-primary)]">
                                  AI: {a.interview_score != null ? a.interview_score : '-'}
                                </span>
                              </div>
                            </article>
                          ))
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] mb-3">
                  <span className="text-xs font-semibold">
                    {selectedIds.length} pelamar dipilih
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={bulkSaving}
                      onClick={openBulkStatusModal}
                      className="btn-primary text-xs px-4 py-1.5"
                    >
                      Perbarui Status
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="btn-ghost text-xs px-2.5 py-1.5"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}

              {/* Modal Pop-up Perbarui Status Massal (serupa Detail Daftar Pelamar) */}
              <Modal
                open={bulkModalOpen}
                onClose={() => {
                  if (!bulkSaving) setBulkModalOpen(false);
                }}
                title={`Perbarui Status (${selectedIds.length} Pelamar)`}
                maxWidth={bulkForm.status === 'Shortlisted' ? 'max-w-2xl' : undefined}
              >
                <form onSubmit={handleBulkUpdateStatus} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <CustomSelect
                      id="bulk-hr-status"
                      label="Status Lamaran"
                      value={bulkForm.status}
                      onChange={(val) => {
                        if (val === 'Shortlisted') {
                          setBulkScheduleForm((prev) =>
                            prev.scheduledStart && prev.scheduledEnd
                              ? { ...prev, interviewerName: prev.interviewerName || bulkForm.actorName || defaultReviewerName }
                              : createDefaultScheduleForm(bulkForm.actorName || defaultReviewerName)
                          );
                        }
                        setBulkForm((prev) => ({ ...prev, status: val }));
                      }}
                      options={STATUS_SELECT_OPTIONS}
                    />

                    <div>
                      <label htmlFor="bulk-hr-actor" className="field-label">
                        Nama Peninjau HR
                      </label>
                      <input
                        id="bulk-hr-actor"
                        type="text"
                        className="input-field"
                        value={bulkForm.actorName}
                        onChange={(e) =>
                          setBulkForm((prev) => ({ ...prev, actorName: e.target.value }))
                        }
                        placeholder="Nama perekrut"
                      />
                    </div>
                  </div>

                  {bulkForm.status === 'Shortlisted' ? (
                    <>
                      <div className="border-t border-[var(--border-subtle)] pt-4 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          <div>
                            <label htmlFor="bulk-sched-title" className="field-label">
                              Nama Tahap Wawancara
                            </label>
                            <input
                              id="bulk-sched-title"
                              type="text"
                              className="input-field"
                              value={bulkScheduleForm.stageTitle}
                              onChange={(e) =>
                                setBulkScheduleForm((prev) => ({ ...prev, stageTitle: e.target.value }))
                              }
                              placeholder="Misalnya: Wawancara User & Tech Lead"
                              required
                            />
                          </div>

                          <CustomSelect
                            id="bulk-sched-mode"
                            label="Metode Pelaksanaan"
                            value={bulkScheduleForm.interviewMode}
                            onChange={(val) =>
                              setBulkScheduleForm((prev) => ({ ...prev, interviewMode: val }))
                            }
                            options={MODE_OPTIONS}
                          />

                          <div>
                            <label htmlFor="bulk-sched-start" className="field-label">
                              Waktu Mulai
                            </label>
                            <input
                              id="bulk-sched-start"
                              type="datetime-local"
                              className="input-field font-mono-num"
                              value={bulkScheduleForm.scheduledStart}
                              onChange={(e) =>
                                setBulkScheduleForm((prev) => ({ ...prev, scheduledStart: e.target.value }))
                              }
                              required
                            />
                          </div>

                          <div>
                            <label htmlFor="bulk-sched-end" className="field-label">
                              Waktu Selesai
                            </label>
                            <input
                              id="bulk-sched-end"
                              type="datetime-local"
                              className="input-field font-mono-num"
                              value={bulkScheduleForm.scheduledEnd}
                              onChange={(e) =>
                                setBulkScheduleForm((prev) => ({ ...prev, scheduledEnd: e.target.value }))
                              }
                              required
                            />
                          </div>

                          <CustomSelect
                            id="bulk-sched-tz"
                            label="Zona Waktu"
                            value={bulkScheduleForm.timezone}
                            onChange={(val) =>
                              setBulkScheduleForm((prev) => ({ ...prev, timezone: val }))
                            }
                            options={TIMEZONE_OPTIONS}
                          />

                          <div>
                            <label htmlFor="bulk-sched-interviewer" className="field-label">
                              Pewawancara (PIC)
                            </label>
                            <input
                              id="bulk-sched-interviewer"
                              type="text"
                              className="input-field"
                              value={bulkScheduleForm.interviewerName}
                              onChange={(e) =>
                                setBulkScheduleForm((prev) => ({ ...prev, interviewerName: e.target.value }))
                              }
                              placeholder="Nama pewawancara atau panel"
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="bulk-sched-loc" className="field-label">
                            {bulkScheduleForm.interviewMode === 'onsite'
                              ? 'Alamat Lengkap Kantor / Ruang Rapat'
                              : 'Tautan Video Conference (Google Meet / Zoom / Teams)'}
                          </label>
                          <input
                            id="bulk-sched-loc"
                            type="text"
                            className="input-field"
                            value={bulkScheduleForm.locationOrUrl}
                            onChange={(e) =>
                              setBulkScheduleForm((prev) => ({ ...prev, locationOrUrl: e.target.value }))
                            }
                            placeholder={
                              bulkScheduleForm.interviewMode === 'onsite'
                                ? 'Gedung Menara Utama Lt. 12, Jakarta Selatan'
                                : 'https://meet.google.com/...'
                            }
                            required
                          />
                        </div>

                        <div>
                          <label htmlFor="bulk-sched-inst" className="field-label">
                            Instruksi Persiapan untuk Kandidat (Opsional)
                          </label>
                          <textarea
                            id="bulk-sched-inst"
                            rows={2}
                            className="input-field"
                            value={bulkScheduleForm.candidateInstructions}
                            onChange={(e) =>
                              setBulkScheduleForm((prev) => ({
                                ...prev,
                                candidateInstructions: e.target.value,
                              }))
                            }
                          />
                        </div>

                        <label
                          htmlFor="bulk-sched-email"
                          className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-secondary)]"
                        >
                          <input
                            id="bulk-sched-email"
                            type="checkbox"
                            checked={bulkScheduleForm.sendEmail}
                            onChange={(e) =>
                              setBulkScheduleForm((prev) => ({ ...prev, sendEmail: e.target.checked }))
                            }
                            className="w-4 h-4"
                          />
                          <span>Kirim email undangan beserta lampiran kalender (.ics) kepada kandidat</span>
                        </label>
                      </div>

                      <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => setBulkModalOpen(false)}
                          disabled={bulkSaving}
                          className="btn-ghost"
                        >
                          Batal
                        </button>
                        <button type="submit" className="btn-primary" disabled={bulkSaving}>
                          {bulkSaving ? 'Menyimpan...' : `Simpan & Undang (${selectedIds.length})`}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label htmlFor="bulk-hr-notes" className="field-label">
                          Catatan Keputusan Internal HR (Hanya Internal)
                        </label>
                        <textarea
                          id="bulk-hr-notes"
                          rows={2}
                          className="input-field"
                          value={bulkForm.hrNotes}
                          onChange={(e) =>
                            setBulkForm((prev) => ({ ...prev, hrNotes: e.target.value }))
                          }
                          placeholder="Alasan perubahan status untuk audit internal tim HR..."
                        />
                      </div>

                      <div>
                        <label htmlFor="bulk-hr-public-msg" className="field-label">
                          Pesan Tambahan untuk Kandidat di Email (Opsional)
                        </label>
                        <textarea
                          id="bulk-hr-public-msg"
                          rows={2}
                          className="input-field"
                          value={bulkForm.publicCandidateMessage}
                          onChange={(e) =>
                            setBulkForm((prev) => ({ ...prev, publicCandidateMessage: e.target.value }))
                          }
                          placeholder="Pesan sopan yang boleh dibaca kandidat apabila status berubah..."
                        />
                      </div>

                      <label
                        htmlFor="bulk-hr-send-email"
                        className="flex items-center gap-2.5 text-xs font-medium text-[var(--text-secondary)]"
                      >
                        <input
                          id="bulk-hr-send-email"
                          type="checkbox"
                          checked={bulkForm.sendEmail}
                          onChange={(e) =>
                            setBulkForm((prev) => ({ ...prev, sendEmail: e.target.checked }))
                          }
                          className="w-4 h-4"
                        />
                        <span>Kirim email notifikasi perubahan status kepada kandidat</span>
                      </label>

                      <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => setBulkModalOpen(false)}
                          disabled={bulkSaving}
                          className="btn-ghost"
                        >
                          Batal
                        </button>
                        <button type="submit" className="btn-primary" disabled={bulkSaving}>
                          {bulkSaving ? 'Menyimpan...' : `Simpan & Perbarui (${selectedIds.length})`}
                        </button>
                      </div>
                    </>
                  )}
                </form>
              </Modal>

              <div className="space-y-3 md:hidden">
                {filtered.map((a) => (
                  <article
                    key={a.id}
                    className={`p-4 rounded-2xl bg-[var(--md-surface-container)] space-y-3 border ${
                      selectedIds.includes(a.id)
                        ? 'border-[var(--md-primary)]'
                        : 'border-transparent'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${a.candidate_name}`}
                          checked={selectedIds.includes(a.id)}
                          onChange={() => toggleSelectOne(a.id)}
                          className="mt-1 shrink-0 accent-[var(--md-primary)] w-4 h-4 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                            {maskName(a.id, a.candidate_name)}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)] truncate">
                            {a.job_title}
                          </div>
                        </div>
                      </div>
                      <StatusBadge status={a.status} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span className="font-mono-num">
                        CV: {a.cv_match_score != null ? `${a.cv_match_score}/100` : '-'}
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--md-primary)]">
                        Wawancara: {a.interview_score != null ? `${a.interview_score}/100` : 'Belum'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        onSelectApp(a.id);
                      }}
                      className="btn-tonal w-full text-xs"
                    >
                      <span>Buka Detail Pelamar</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </article>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--card-border)] text-xs font-semibold text-[var(--text-muted)]">
                      <th className="py-3 pr-3 w-8">
                        <input
                          type="checkbox"
                          aria-label="Pilih semua pelamar yang tampil"
                          checked={
                            filtered.length > 0 &&
                            filtered.every((a) => selectedIds.includes(a.id))
                          }
                          onChange={toggleSelectAllVisible}
                          className="accent-[var(--md-primary)] w-4 h-4 cursor-pointer"
                        />
                      </th>
                      <th className="py-3 pr-4 text-center">Kandidat</th>
                      <th className="py-3 px-3 text-center">Posisi</th>
                      <th className="py-3 px-3 text-center">Skor Total</th>
                      <th className="py-3 px-3 text-center">Status</th>
                      <th className="py-3 pl-3 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--card-border)]">
                    {filtered.map((a) => {
                      const cvScore = a.cv_match_score != null ? Number(a.cv_match_score) : null;
                      const intScore = a.interview_score != null ? Number(a.interview_score) : null;
                      const totalScore =
                        cvScore != null && intScore != null
                          ? Math.round(cvScore * 0.4 + intScore * 0.6)
                          : intScore != null
                            ? Math.round(intScore)
                            : cvScore != null
                              ? Math.round(cvScore)
                              : null;
                      return (
                      <tr key={a.id} className="hover:bg-[var(--state-hover)] transition-colors">
                        <td className="py-3.5 pr-3 w-8">
                          <input
                            type="checkbox"
                            aria-label={`Pilih ${a.candidate_name}`}
                            checked={selectedIds.includes(a.id)}
                            onChange={() => toggleSelectOne(a.id)}
                            className="accent-[var(--md-primary)] w-4 h-4 cursor-pointer"
                          />
                        </td>
                        <td className="py-3.5 pr-4 text-center">
                          <div className="font-semibold text-[var(--text-primary)]">
                            {maskName(a.id, a.candidate_name)}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {maskEmail(a.candidate_email)}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-center font-medium text-[var(--text-primary)]">
                          {a.job_title}
                        </td>
                        <td className="py-3.5 px-3 text-center tabular-nums text-sm font-bold text-[var(--md-primary)]">
                          {totalScore != null ? `${totalScore}/100` : '-'}
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="py-3.5 pl-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              haptics.tap();
                              onSelectApp(a.id);
                            }}
                            className="btn-ghost text-xs px-3 mx-auto"
                          >
                            <span>Detail</span>
                            <ArrowRight size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
