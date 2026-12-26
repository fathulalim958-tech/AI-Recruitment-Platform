import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  PhoneOff,
  SkipForward,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  UploadCloud,
  Loader2,
  ShieldCheck,
  Clock,
  Briefcase,
  MapPin,
  Search,
  FileText,
  Globe,
  Building2,
  GraduationCap,
  Video,
  VideoOff,
  Subtitles,
  MessageSquareText,
  Sun,
  Moon,
} from 'lucide-react';
import { api } from '../services/api/client';
import { speakText, stopSpeaking, unlockAudio } from '../services/speech/tts';
import { createIntegrityMonitor } from '../services/proctoring/faceMonitor';
import { STAGE_LABELS } from '../constants/positions';
import { useApp } from '../contexts/AppContext';
import { PageHeader, Modal } from '../components/common/UIPrimitives';
import ScoreGauge, { InterviewScoreGuide } from '../components/common/ScoreGauge';
import InterviewerAvatar3D from '../components/avatar/InterviewerAvatar3D';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EmptyState from '../components/common/EmptyState';
import SkeletonCard from '../components/common/SkeletonCard';
import haptics from '../utils/haptics';

export default function InterviewPage({ preselectedJob = null, onInterviewFinished }) {
  const { candidateProfile, user, addToast, refreshMe, resolvedTheme, toggleTheme } = useApp();

  // Job board state
  const [companies, setCompanies] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedJob, setSelectedJob] = useState(null);
  const [detailJob, setDetailJob] = useState(null);

  // Upload CV & Confirmation state
  const [dragActive, setDragActive] = useState(false);
  const [uploadingCv, setUploadingCv] = useState(false);
  const [uploadedCv, setUploadedCv] = useState(null); // { documentId, analysisId, fileName, fileSize, matchScore, extractedFacts }
  const [consentGiven, setConsentGiven] = useState(true);
  const [startingInterview, setStartingInterview] = useState(false);

  // Active Interview session state
  const [session, setSession] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcript, setTranscript] = useState([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [completedSummary, setCompletedSummary] = useState(null);

  // Camera, Subtitle & Transcript toggles
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [showSubtitle, setShowSubtitle] = useState(true);
  const [showTranscript, setShowTranscript] = useState(false);
  const [prepCountdown, setPrepCountdown] = useState(null);
  const [integrityScore, setIntegrityScore] = useState(100);
  const [integrityAlert, setIntegrityAlert] = useState('');
  const [faceStatus, setFaceStatus] = useState('initializing');
  const [detectedFaces, setDetectedFaces] = useState([]);

  const mediaRecorderRef = useRef(null);
  const micStreamRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const videoRef = useRef(null);
  const audioChunksRef = useRef([]);
  const chatEndRef = useRef(null);
  const monitorRef = useRef(null);
  const isRecordingRef = useRef(false);
  const alertTimerRef = useRef(null);

  // Refs for latest state inside MediaRecorder callbacks
  const sessionRef = useRef(session);
  const elapsedSecondsRef = useRef(elapsedSeconds);
  const isSubmittingRef = useRef(isSubmitting);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    elapsedSecondsRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  useEffect(() => {
    isSubmittingRef.current = isSubmitting;
  }, [isSubmitting]);

  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  const stopMonitor = useCallback(() => {
    if (alertTimerRef.current) {
      clearTimeout(alertTimerRef.current);
      alertTimerRef.current = null;
    }
    if (monitorRef.current) {
      const snap = monitorRef.current.stop();
      monitorRef.current = null;
      return snap;
    }
    return null;
  }, []);

  const startMonitor = useCallback(() => {
    stopMonitor();
    setIntegrityScore(100);
    setIntegrityAlert('');
    setFaceStatus('initializing');
    setDetectedFaces([]);
    const monitor = createIntegrityMonitor({
      getVideoEl: () => videoRef.current,
      isRecordingFn: () => isRecordingRef.current,
      onUpdate: (snap) => {
        setIntegrityScore(snap.score);
        if (snap.faceStatus) setFaceStatus(snap.faceStatus);
        if (Array.isArray(snap.faces)) setDetectedFaces(snap.faces);
      },
      onViolation: (_type, message, snap) => {
        setIntegrityScore(snap.score);
        if (snap.faceStatus) setFaceStatus(snap.faceStatus);
        if (Array.isArray(snap.faces)) setDetectedFaces(snap.faces);
        setIntegrityAlert(message);
        if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
        alertTimerRef.current = setTimeout(() => setIntegrityAlert(''), 4500);
      },
    });
    monitorRef.current = monitor;
    monitor.start();
  }, [stopMonitor]);

  useEffect(() => {
    let active = true;
    api
      .getEligibleCompanies()
      .then((list) => {
        if (!active) return;
        setCompanies(list);

        if (preselectedJob) {
          for (const comp of list) {
            const found = (comp.jobs || []).find((j) => Number(j.id) === Number(preselectedJob.id));
            if (found) {
              setSelectedJob({
                ...found,
                company_name: comp.company_name,
                company_industry: comp.industry,
                company_description: comp.description,
              });
              break;
            }
          }
        }
      })
      .catch((err) => {
        if (active) addToast(err.message || 'Gagal memuat daftar lowongan pekerjaan.', 'error');
      })
      .finally(() => {
        if (active) setLoadingJobs(false);
      });

    return () => {
      active = false;
    };
  }, [preselectedJob, addToast]);

  useEffect(() => {
    if (!session || prepCountdown !== null) return;
    const id = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [session, prepCountdown]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  const stopCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
  }, []);

  const startCamera = useCallback(
    async (silent = false) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        const msg = 'Browser tidak mendukung akses kamera.';
        setCameraError(msg);
        if (!silent) addToast(msg, 'error');
        return;
      }
      try {
        setCameraError('');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 360 },
          },
          audio: false,
        });
        if (cameraStreamRef.current) {
          cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        }
        cameraStreamRef.current = stream;
        setIsCameraOn(true);
      } catch {
        const msg = 'Akses kamera tidak diizinkan atau perangkat kamera tidak ditemukan.';
        setCameraError(msg);
        setIsCameraOn(false);
        if (!silent) addToast(msg, 'info');
      }
    },
    [addToast]
  );

  // Camera stays strictly enabled during an active interview session; only stops on finish/exit.

  useEffect(() => {
    if (isCameraOn && videoRef.current && cameraStreamRef.current) {
      videoRef.current.srcObject = cameraStreamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [isCameraOn, session, showTranscript]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopMonitor();
      if (micStreamRef.current) micStreamRef.current.getTracks().forEach((t) => t.stop());
      if (cameraStreamRef.current) cameraStreamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, [stopMonitor]);

  const allJobs = useMemo(() => {
    return companies.flatMap((comp) =>
      (comp.jobs || []).map((job) => ({
        ...job,
        company_name: comp.company_name,
        company_industry: comp.industry,
        company_description: comp.description,
      }))
    );
  }, [companies]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allJobs.filter((job) => {
      if (!q) return true;
      const haystack = [
        job.title,
        job.company_name,
        job.company_industry,
        job.location,
        job.department,
        ...(job.technicalSkills || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allJobs, searchQuery]);

  const speakCurrent = useCallback((text, lang) => {
    speakText({
      text,
      language: lang,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  }, []);

  useEffect(() => {
    if (prepCountdown === null || !session) return;
    if (prepCountdown <= 0) {
      setPrepCountdown(null);
      startMonitor();
      speakCurrent(session.question, session.language);
      return;
    }
    const timer = setTimeout(() => {
      setPrepCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [prepCountdown, session, speakCurrent, startMonitor]);

  const handleSelectJob = (job) => {
    haptics.tap();
    setSelectedJob(job);
    setUploadedCv(null);
    setConsentGiven(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCvUpload = async (file) => {
    if (!file || !selectedJob) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
      addToast('Format file harus PDF atau DOCX.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      addToast('Ukuran file maksimal 5 MB.', 'error');
      return;
    }

    try {
      setUploadingCv(true);
      const up = await api.uploadCv(file);
      const an = await api.analyzeCv({
        documentId: up.document.id,
        jobId: selectedJob.id,
        targetPosition: selectedJob.title,
      });

      setUploadedCv({
        documentId: up.document.id,
        analysisId: an.analysis.id,
        fileName: file.name,
        fileSize: file.size,
        matchScore: an.analysis.match_score,
        extractedFacts: an.analysis.extracted_facts || {},
      });
      addToast('CV berhasil diunggah dan siap digunakan untuk wawancara.', 'success');
    } catch (err) {
      addToast(err.message || 'Gagal mengunggah CV.', 'error');
    } finally {
      setUploadingCv(false);
    }
  };

  const handleConfirmAndStartInterview = async () => {
    if (!selectedJob) return;

    if (!uploadedCv) {
      addToast('Unggah file CV Anda terlebih dahulu untuk melanjutkan ke sesi wawancara.', 'info');
      return;
    }
    if (!consentGiven) {
      addToast('Centang konfirmasi kesiapan & persetujuan terlebih dahulu.', 'info');
      return;
    }

    unlockAudio();

    try {
      setStartingInterview(true);
      haptics.confirm();

      let activeApplicationId = selectedJob.existingApplication?.id || null;

      if (!activeApplicationId) {
        const f = uploadedCv?.extractedFacts || {};
        const biodataPayload = {
          fullName: f.name || candidateProfile?.full_name || user?.email?.split('@')[0] || 'Kandidat',
          email: f.email || candidateProfile?.email || user?.email || '',
          phone: f.phone || candidateProfile?.phone || '',
          address: f.address || candidateProfile?.address || '',
          education:
            Array.isArray(f.education) && f.education.length
              ? f.education.join('; ')
              : candidateProfile?.education || '',
          skills:
            Array.isArray(f.technicalSkills) && f.technicalSkills.length
              ? f.technicalSkills.join(', ')
              : candidateProfile?.skills || '',
          workExperience:
            Array.isArray(f.experience) && f.experience.length
              ? f.experience.join('; ')
              : candidateProfile?.work_experience || '',
          portfolioUrl: f.portfolioUrl || candidateProfile?.portfolio_url || '',
          linkedinUrl: f.linkedinUrl || candidateProfile?.linkedin_url || '',
          githubUrl: f.githubUrl || candidateProfile?.github_url || '',
        };

        try {
          const appRes = await api.submitApplication({
            jobId: selectedJob.id,
            submissionMethod: 'cv',
            documentId: uploadedCv.documentId,
            cvAnalysisId: uploadedCv.analysisId,
            biodata: biodataPayload,
          });
          activeApplicationId = appRes.application.id;
          await refreshMe();
        } catch (err) {
          if (err.code === 'DUPLICATE_APPLICATION' && err.applicationId) {
            activeApplicationId = err.applicationId;
          } else {
            throw err;
          }
        }
      }

      const data = await api.startInterview({
        applicationId: activeApplicationId,
        jobId: selectedJob.id,
        targetPosition: selectedJob.title,
        language: selectedJob.interview_language || 'id',
        maxQuestions: 5,
        consentGiven: true,
      });

      setSession({
        ...data,
        companyName: selectedJob.company_name,
      });
      setElapsedSeconds(0);
      setShowSubtitle(true);
      setShowTranscript(false);
      setTranscript([{ sender: 'ai', text: data.question, stage: data.stage }]);
      setPrepCountdown(10);
      startCamera(true);
    } catch (err) {
      addToast(err.message || 'Gagal memulai sesi wawancara.', 'error');
    } finally {
      setStartingInterview(false);
    }
  };

  const handleSendAnswer = useCallback(
    async (action = 'answer', mode = 'voice', spokenAnswer = '') => {
      const currentSession = sessionRef.current;
      if (!currentSession || isSubmittingRef.current) return;

      if (action === 'answer' && !spokenAnswer.trim()) {
        addToast('Rekam jawaban suara Anda terlebih dahulu.', 'info');
        return;
      }

      stopSpeaking();
      const text = action === 'skip' ? '[Dilewati]' : spokenAnswer.trim();
      setTranscript((prev) => [...prev, { sender: 'user', text }]);

      try {
        setIsSubmitting(true);
        const integritySnapshot = monitorRef.current ? monitorRef.current.getSnapshot() : null;
        const res = await api.submitAnswer({
          interviewId: currentSession.interviewId,
          answer: action === 'skip' ? '' : text,
          action,
          inputMode: mode,
          elapsedSeconds: elapsedSecondsRef.current,
          integrity: integritySnapshot,
        });

        if (res.completed) {
          stopMonitor();
          stopCamera();
          const closing = res.closingMessage || 'Terima kasih, sesi wawancara telah selesai.';
          setTranscript((prev) => [...prev, { sender: 'ai', text: closing, stage: 'CLOSING' }]);
          speakCurrent(closing, currentSession.language);
          if (res.report) {
            setCompletedSummary({
              interviewId: currentSession.interviewId,
              report: res.report,
              targetPosition: currentSession.targetPosition,
            });
            addToast('Wawancara selesai. Ringkasan skor Anda siap ditinjau.', 'success');
          } else {
            addToast('Wawancara selesai. Membuka laporan penilaian Anda.', 'success');
            setTimeout(() => {
              stopSpeaking();
              onInterviewFinished(currentSession.interviewId);
            }, 1800);
          }
          return;
        }

        const spoken = res.interviewerReaction ? `${res.interviewerReaction} ${res.question}` : res.question;
        setSession((prev) => ({
          ...prev,
          question: res.question,
          stage: res.stage,
          difficulty: res.difficulty,
          questionNumber: res.questionNumber,
        }));
        setTranscript((prev) => [
          ...prev,
          { sender: 'ai', text: spoken, stage: res.stage, decision: res.decision?.decision },
        ]);
        speakCurrent(spoken, currentSession.language);
      } catch (err) {
        addToast(err.message, 'error');
      } finally {
        setIsSubmitting(false);
      }
    },
    [addToast, onInterviewFinished, speakCurrent, stopCamera, stopMonitor]
  );

  const startRecording = async () => {
    unlockAudio();
    stopSpeaking();
    setIsSpeaking(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        if (micStreamRef.current) {
          micStreamRef.current.getTracks().forEach((t) => t.stop());
          micStreamRef.current = null;
        }
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        if (blob.size < 400) return;

        const currentSession = sessionRef.current;
        if (!currentSession) return;

        try {
          setIsTranscribing(true);
          const res = await api.transcribeAudio(blob, currentSession.language);
          const spokenText = (res.text || '').trim();
          if (spokenText) {
            setIsTranscribing(false);
            await handleSendAnswer('answer', 'voice', spokenText);
          } else {
            addToast('Suara tidak terdengar jelas. Silakan rekam ulang jawaban Anda.', 'info');
          }
        } catch (err) {
          addToast(err.message, 'error');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      addToast('Akses mikrofon tidak diizinkan. Aktifkan izin mikrofon di browser Anda untuk menjawab.', 'error');
    }
  };

  const stopRecording = () => {
    unlockAudio();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleEndEarly = async () => {
    setConfirmEndOpen(false);
    stopSpeaking();
    const integritySnapshot = stopMonitor();
    stopCamera();
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    try {
      setIsSubmitting(true);
      await api.finishInterview({
        interviewId: session.interviewId,
        elapsedSeconds,
        earlyTermination: true,
        integrity: integritySnapshot,
      });
      onInterviewFinished(session.interviewId);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================================================
  // VIEW 4: RINGKASAN SKOR SELESAI
  // =========================================================
  if (completedSummary) {
    const rep = completedSummary.report;
    const dims = rep.dimensions || {};
    return (
      <div className="space-y-6">
        <section className="surface-card p-5 sm:p-7 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5 lg:col-span-4 flex flex-col items-center justify-center p-5 rounded-3xl bg-[var(--md-surface-container)]">
              <ScoreGauge
                score={rep.score || 0}
                size="md"
                label={rep.verdict || undefined}
                caption="Skor wawancara AI"
                showDescription
              />
            </div>

            <div className="md:col-span-7 lg:col-span-8 space-y-3">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]">
                Sesi Wawancara Selesai
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold m-0">
                {completedSummary.targetPosition}
              </h1>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed m-0">
                {rep.overallSummary}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 text-center">
                {[
                  ['Teknis', dims.technical_accuracy ?? 0, rep.rubric?.technical_accuracy],
                  ['Konsep', dims.conceptual_understanding ?? 0, rep.rubric?.conceptual_understanding],
                  ['Relevansi', dims.answer_relevance ?? 0, rep.rubric?.answer_relevance],
                  ['Problem Solving', dims.problem_solving ?? 0, rep.rubric?.problem_solving],
                  ['Komunikasi', dims.communication ?? 0, rep.rubric?.communication],
                  ['Integritas', rep.integrityScore ?? 100, rep.rubric?.integrity],
                ].map(([lbl, val, w]) => (
                  <div key={lbl} className="p-3 rounded-2xl bg-[var(--md-surface-container)]">
                    <div className="font-display tabular-nums text-xl font-semibold text-[var(--text-primary)]">
                      {val}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] font-medium mt-0.5">
                      {lbl}
                      {w !== undefined && Number(w) > 0 ? ` (${w}%)` : ''}
                    </div>
                  </div>
                ))}
              </div>
              {rep.integrityMetrics && (
                <div className="p-3 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--text-secondary)]">
                  <span className="font-semibold text-[var(--text-primary)]">Deteksi Wajah &amp; Fokus:</span>
                  <span>Wajah Hilang: <strong className="text-[var(--text-primary)]">{rep.integrityMetrics.noFaceCount || 0}x</strong></span>
                  <span>Multi-Wajah: <strong className="text-[var(--text-primary)]">{rep.integrityMetrics.multiFaceCount || 0}x</strong></span>
                  <span>Pindah Tab: <strong className="text-[var(--text-primary)]">{rep.integrityMetrics.tabSwitchCount || 0}x</strong></span>
                </div>
              )}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    haptics.confirm();
                    stopSpeaking();
                    onInterviewFinished(completedSummary.interviewId);
                  }}
                  className="btn-primary"
                >
                  <span>Buka Transkrip &amp; Evaluasi Lengkap</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <InterviewScoreGuide score={rep.score || 0} />
        </section>
      </div>
    );
  }

  // =========================================================
  // VIEW 3: RUANG SESI WAWANCARA AI (DARK IMMERSIVE 3D)
  // =========================================================
  if (session) {
    const avatarStatus =
      isSubmitting || isTranscribing
        ? 'thinking'
        : isSpeaking
          ? 'speaking'
          : isRecording
            ? 'listening'
            : 'idle';
    const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
    const secs = String(elapsedSeconds % 60).padStart(2, '0');
    const stageName = STAGE_LABELS[session.stage]?.id || session.stage;

    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-[var(--card-bg)] text-[var(--text-primary)] p-4 sm:p-5 gap-4 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--card-border)] shrink-0">
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--md-primary)]">
              {session.companyName} / {STAGE_LABELS[session.stage]?.en || stageName}
            </div>
            <h1 className="font-display text-xl font-semibold text-[var(--text-primary)] m-0 truncate">
              {session.targetPosition}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status Kamera Wajib Aktif (tidak bisa dimatikan saat interview) */}
            {isCameraOn ? (
              <span
                title="Kamera wajib selalu aktif selama sesi wawancara berlangsung"
                className="min-h-[38px] px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 bg-[var(--md-primary)] text-white border border-transparent select-none"
              >
                <Video size={14} aria-hidden="true" />
                <span>Kamera Aktif</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  startCamera(false);
                }}
                title="Kamera wajib diaktifkan selama sesi wawancara"
                className="min-h-[38px] px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 cursor-pointer"
              >
                <VideoOff size={14} aria-hidden="true" />
                <span>Aktifkan Kamera</span>
              </button>
            )}

            {/* Tombol On/Off Subtitle */}
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setShowSubtitle((prev) => !prev);
              }}
              title={showSubtitle ? 'Sembunyikan subtitle' : 'Tampilkan subtitle'}
              className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                showSubtitle
                  ? 'bg-[var(--md-primary)] text-white border-transparent'
                  : 'bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-container-highest)] text-[var(--text-primary)] border-[var(--card-border)]'
              }`}
            >
              <Subtitles size={14} aria-hidden="true" />
              <span>Subtitle {showSubtitle ? 'On' : 'Off'}</span>
            </button>

            {/* Tombol On/Off Transkrip */}
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setShowTranscript((prev) => !prev);
              }}
              title={showTranscript ? 'Sembunyikan panel transkrip' : 'Tampilkan panel transkrip'}
              className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                showTranscript
                  ? 'bg-[var(--md-primary)] text-white border-transparent'
                  : 'bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-container-highest)] text-[var(--text-primary)] border-[var(--card-border)]'
              }`}
            >
              <MessageSquareText size={14} aria-hidden="true" />
              <span>Transkrip {showTranscript ? 'On' : 'Off'}</span>
            </button>

            {/* Tombol Ubah Tema Light / Dark */}
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                toggleTheme();
              }}
              title={resolvedTheme === 'dark' ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
              aria-label={resolvedTheme === 'dark' ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
              className="min-h-[38px] w-[38px] rounded-full inline-flex items-center justify-center bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-container-highest)] text-[var(--text-primary)] border border-[var(--card-border)] transition-colors cursor-pointer"
            >
              {resolvedTheme === 'dark' ? (
                <Sun size={15} aria-hidden="true" />
              ) : (
                <Moon size={15} aria-hidden="true" />
              )}
            </button>

            <span
              className={`tabular-nums px-3 py-1.5 rounded-full text-xs font-semibold border ${
                integrityScore >= 85
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : integrityScore >= 65
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                    : 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30'
              }`}
              title="Skor Fokus & Integritas (masuk 15% ke skor akhir)"
            >
              Fokus {integrityScore}%
            </span>
            <span className="tabular-nums px-3 py-1.5 rounded-full bg-[var(--md-surface-container)] border border-[var(--card-border)] text-xs font-medium text-[var(--text-primary)]">
              Pertanyaan {session.questionNumber}/{session.maxQuestions}
            </span>
            <span className="tabular-nums inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--md-surface-container)] border border-[var(--card-border)] text-xs font-medium text-[var(--md-primary)]">
              <Clock size={13} aria-hidden="true" />
              <span>{mins}:{secs}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                haptics.warning();
                setConfirmEndOpen(true);
              }}
              className="btn-danger text-xs px-4"
            >
              <PhoneOff size={14} aria-hidden="true" />
              <span>Akhiri Sesi</span>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className={`${showTranscript ? 'lg:col-span-8' : 'lg:col-span-12'} flex flex-col gap-3 min-h-0`}>
            <div className="relative flex-1 min-h-[260px] rounded-2xl overflow-hidden border border-[var(--card-border)]">
              <InterviewerAvatar3D status={avatarStatus} />

              {/* Peringatan Fokus / Deteksi Wajah */}
              {integrityAlert && prepCountdown === null && (
                <div
                  role="alert"
                  className="absolute top-3 left-3 z-20 max-w-xs sm:max-w-sm px-3.5 py-2 rounded-xl bg-amber-950/90 border border-amber-400/50 text-amber-100 text-xs font-medium shadow-lg backdrop-blur-sm"
                >
                  {integrityAlert}
                </div>
              )}

              {/* Picture-in-Picture Kamera Kandidat + Live Face Detector Overlay */}
              <div className="absolute top-3 right-3 z-20 w-36 sm:w-52 aspect-video rounded-xl overflow-hidden border border-white/25 bg-slate-950/85 shadow-lg backdrop-blur-sm">
                {isCameraOn ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover -scale-x-100"
                    />

                    {/* Overlay Face Bounding Boxes (mirrored to match video) */}
                    <div className="absolute inset-0 pointer-events-none">
                      {detectedFaces.length > 0 ? (
                        detectedFaces.map((f, idx) => {
                          const boxColor =
                            faceStatus === 'multi_face'
                              ? 'border-red-400'
                              : faceStatus === 'look_away'
                                ? 'border-amber-400'
                                : 'border-emerald-400';
                          return (
                            <div
                              key={idx}
                              className={`absolute border-2 rounded-md transition-all duration-150 ${boxColor}`}
                              style={{
                                left: `${Math.max(0, (1 - (f.x + f.w)) * 100)}%`,
                                top: `${Math.max(0, f.y * 100)}%`,
                                width: `${Math.min(100, f.w * 100)}%`,
                                height: `${Math.min(100, f.h * 100)}%`,
                              }}
                            />
                          );
                        })
                      ) : (
                        /* Fallback Face Framing Guide when native FaceDetector is unavailable */
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div
                            className={`w-[42%] h-[68%] rounded-full border-2 border-dashed transition-colors ${
                              faceStatus === 'no_face'
                                ? 'border-red-400/80'
                                : faceStatus === 'look_away'
                                  ? 'border-amber-400/80'
                                  : 'border-emerald-400/70'
                            }`}
                          />
                        </div>
                      )}
                    </div>

                    {/* Status Pill Live Face Detector */}
                    <div className="absolute top-1.5 left-1.5 pointer-events-none">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-semibold backdrop-blur-sm ${
                          faceStatus === 'multi_face' || faceStatus === 'no_face'
                            ? 'bg-red-950/85 text-red-200 border border-red-400/40'
                            : faceStatus === 'look_away'
                              ? 'bg-amber-950/85 text-amber-200 border border-amber-400/40'
                              : 'bg-emerald-950/80 text-emerald-200 border border-emerald-400/40'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            faceStatus === 'multi_face' || faceStatus === 'no_face'
                              ? 'bg-red-400'
                              : faceStatus === 'look_away'
                                ? 'bg-amber-400'
                                : 'bg-emerald-400 animate-pulse'
                          }`}
                        />
                        <span>
                          {faceStatus === 'no_face'
                            ? 'Wajah Hilang'
                            : faceStatus === 'multi_face'
                              ? 'Multi-Wajah'
                              : faceStatus === 'look_away'
                                ? 'Posisi Kurang Tengah'
                                : faceStatus === 'ok'
                                  ? 'Wajah Terdeteksi'
                                  : 'Face Monitor Aktif'}
                        </span>
                      </span>
                    </div>

                    <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1 pointer-events-none">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/65 text-[10px] font-medium text-white truncate max-w-full">
                        <span className="truncate">{candidateProfile?.full_name || 'Anda'}</span>
                      </span>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      startCamera(false);
                    }}
                    className="w-full h-full flex flex-col items-center justify-center gap-1 text-[11px] text-white/75 hover:text-white hover:bg-white/5 transition-colors bg-transparent border-0 cursor-pointer p-2 text-center"
                    title={cameraError || 'Kamera wajib aktif — klik untuk mengaktifkan'}
                  >
                    <VideoOff size={18} className="text-amber-300" aria-hidden="true" />
                    <span className="font-medium leading-tight">Kamera Wajib Aktif</span>
                    <span className="text-[10px] text-[var(--primitive-sapphire-200)]">Klik untuk aktifkan</span>
                  </button>
                )}
              </div>

              {/* Subtitle Overlay (Bisa On/Off) */}
              {showSubtitle && prepCountdown === null && (
                <div className="absolute bottom-3 left-3 right-3 z-20 bg-slate-950/80 backdrop-blur-md text-white px-4 py-3 rounded-2xl border border-white/15 shadow-lg">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--primitive-sapphire-200)]">
                      {stageName}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        unlockAudio();
                        speakCurrent(session.question, session.language);
                      }}
                      className="text-xs font-semibold text-[var(--primitive-sapphire-200)] hover:bg-white/10 rounded-full bg-transparent border-0 inline-flex items-center gap-1 min-h-[28px] px-2.5 cursor-pointer"
                    >
                      <Volume2 size={13} aria-hidden="true" />
                      <span>Putar ulang</span>
                    </button>
                  </div>
                  <p className="text-xs sm:text-sm font-medium leading-relaxed text-white/95 m-0">
                    {isSubmitting
                      ? 'Memproses jawaban Anda dan menyiapkan pertanyaan berikutnya...'
                      : session.question}
                  </p>
                </div>
              )}
              {/* Overlay Hitung Mundur 10 Detik Sebelum Mulai */}
              {prepCountdown !== null && (
                <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/82 backdrop-blur-sm p-6 text-center space-y-4">
                  <div className="text-xs font-semibold uppercase tracking-widest text-[var(--primitive-sapphire-200)]">
                    Persiapan Wawancara
                  </div>
                  <div className="w-20 h-20 rounded-full border-2 border-[var(--primitive-sapphire-200)] bg-white/5 flex items-center justify-center font-mono-num text-4xl font-bold text-white">
                    {prepCountdown}
                  </div>
                  <div className="space-y-1 max-w-md">
                    <h2 className="font-display text-lg sm:text-xl font-semibold text-white m-0">
                      Wawancara dimulai dalam {prepCountdown} detik
                    </h2>
                    <p className="text-xs sm:text-sm text-white/75 m-0">
                      Pastikan mikrofon, speaker, dan posisi kamera Anda sudah siap.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.confirm();
                      unlockAudio();
                      setPrepCountdown(null);
                      startMonitor();
                      speakCurrent(session.question, session.language);
                    }}
                    className="btn-primary text-xs px-5"
                  >
                    <span>Mulai Sekarang</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      haptics.confirm();
                      if (isRecording) stopRecording();
                      else startRecording();
                    }}
                    disabled={isSubmitting || isTranscribing}
                    className={isRecording ? 'btn-danger text-xs' : 'btn-primary text-xs'}
                  >
                    {isTranscribing ? (
                      <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    ) : isRecording ? (
                      <MicOff size={16} aria-hidden="true" />
                    ) : (
                      <Mic size={16} aria-hidden="true" />
                    )}
                    <span>
                      {isTranscribing
                        ? 'Mengubah suara & mengirim...'
                        : isRecording
                          ? 'Selesai Bicara & Kirim'
                          : 'Jawab dengan Mikrofon'}
                    </span>
                  </button>

                  {!showSubtitle && (
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        unlockAudio();
                        speakCurrent(session.question, session.language);
                      }}
                      className="min-h-[44px] px-3.5 py-2 rounded-full text-xs font-semibold bg-[var(--card-bg)] hover:bg-[var(--state-hover)] text-[var(--text-primary)] border border-[var(--card-border)] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 size={14} aria-hidden="true" />
                      <span>Putar Ulang</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      unlockAudio();
                      handleSendAnswer('skip', 'voice');
                    }}
                    disabled={isSubmitting || isRecording || isTranscribing}
                    className="min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold bg-[var(--card-bg)] hover:bg-[var(--state-hover)] text-[var(--text-primary)] border border-[var(--card-border)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <SkipForward size={14} aria-hidden="true" />
                    <span>Lewati</span>
                  </button>
                </div>

                <span className="text-xs text-[var(--text-secondary)]">
                  {isTranscribing
                    ? 'Mengubah suara ke teks dan mengirim jawaban...'
                    : isRecording
                      ? 'Mikrofon aktif — klik Selesai Bicara untuk langsung mengirim'
                      : 'Tekan tombol mikrofon untuk menjawab dengan suara'}
                </span>
              </div>
            </div>
          </div>

          {showTranscript && (
            <section
              aria-label="Transkrip percakapan langsung"
              className="lg:col-span-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] p-4 flex flex-col h-full min-h-0 overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--text-secondary)] pb-3 mb-3 border-b border-[var(--card-border)]">
                <span>Transkrip Percakapan ({transcript.length})</span>
                <button
                  type="button"
                  onClick={() => {
                    haptics.tap();
                    setShowTranscript(false);
                  }}
                  className="text-[11px] text-[var(--md-primary)] hover:underline bg-transparent border-0 cursor-pointer p-0"
                >
                  Sembunyikan
                </button>
              </div>
              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {transcript.map((t, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-2xl text-xs leading-relaxed ${
                      t.sender === 'ai'
                        ? 'bg-[var(--card-bg)] text-[var(--text-primary)] border border-[var(--card-border)] mr-4'
                        : 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] ml-4'
                    }`}
                  >
                    <div className="font-semibold text-[11px] opacity-80 mb-1">
                      {t.sender === 'ai' ? 'Pewawancara' : candidateProfile?.full_name || 'Anda'}
                      {t.decision ? ` / ${t.decision}` : ''}
                    </div>
                    <div>{t.text}</div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
            </section>
          )}
        </div>

        <ConfirmDialog
          open={confirmEndOpen}
          title="Akhiri wawancara sekarang?"
          description="Jawaban yang sudah Anda kirim tetap disimpan dan laporan penilaian akan disusun berdasarkan progres saat ini."
          confirmLabel="Akhiri Wawancara"
          onConfirm={handleEndEarly}
          onCancel={() => setConfirmEndOpen(false)}
        />
      </div>
    );
  }

  // =========================================================
  // VIEW 2: UPLOAD CV & KONFIRMASI LANJUT WAWANCARA
  // =========================================================
  if (selectedJob) {
    const canProceed = Boolean(uploadedCv) && consentGiven && !uploadingCv && !startingInterview;

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            setSelectedJob(null);
            setUploadedCv(null);
          }}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--md-primary)] bg-transparent border-0 cursor-pointer p-0"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Kembali ke Daftar Lowongan</span>
        </button>

        {/* Ringkasan Lowongan Terpilih */}
        <div className="surface-card p-5 sm:p-6 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center font-display font-bold text-lg shrink-0">
                {(selectedJob.company_name || 'P').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl font-semibold m-0 text-[var(--text-primary)]">
                  {selectedJob.title}
                </h1>
                <div className="text-sm font-medium text-[var(--md-primary)] mt-0.5">
                  {selectedJob.company_name}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)] mt-1.5">
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={13} aria-hidden="true" />
                    {selectedJob.location} · {selectedJob.employment_type}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Globe size={13} aria-hidden="true" />
                    Wawancara: {selectedJob.interview_language === 'en' ? 'Bahasa Inggris' : 'Bahasa Indonesia'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {selectedJob.description && (
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed m-0 pt-2 border-t border-[var(--card-border)]">
              {selectedJob.description}
            </p>
          )}
        </div>

        {/* Kartu Fokus: Hanya Upload CV + Konfirmasi */}
        <div className="surface-card p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="font-display text-lg sm:text-xl font-semibold m-0">
              Unggah CV untuk Melanjutkan ke Wawancara
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] m-0">
              Unggah file CV Anda (PDF atau DOCX) terlebih dahulu. CV wajib dilampirkan karena akan digunakan sebagai bahan pembahasan dan pertanyaan selama sesi wawancara AI.
            </p>
          </div>

          {/* Area Upload CV */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleCvUpload(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-2xl border-2 border-dashed p-7 sm:p-9 text-center transition-colors ${
              dragActive
                ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/40'
                : uploadedCv
                  ? 'border-[var(--md-primary)] bg-[var(--md-surface-container)]'
                  : 'border-[var(--md-outline-variant)] bg-[var(--md-surface-container)]'
            }`}
          >
            {uploadingCv ? (
              <div className="flex flex-col items-center gap-3 py-2">
                <Loader2 size={28} className="animate-spin text-[var(--md-primary)]" aria-hidden="true" />
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  Mengunggah &amp; memproses CV Anda...
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Mohon tunggu sebentar sementara sistem mengekstrak informasi CV.
                </div>
              </div>
            ) : uploadedCv ? (
              <div className="flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center">
                  <CheckCircle2 size={24} aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] flex items-center justify-center gap-1.5">
                    <FileText size={15} className="text-[var(--md-primary)]" />
                    <span>{uploadedCv.fileName}</span>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-1">
                    {(uploadedCv.fileSize / 1024).toFixed(0)} KB · Skor Kecocokan Awal:{' '}
                    <strong className="text-[var(--md-primary)]">{uploadedCv.matchScore}%</strong>
                  </div>
                </div>
                <label className="btn-tonal text-xs px-4 min-h-[36px] cursor-pointer mt-1">
                  <span>Ganti File CV</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => handleCvUpload(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2.5">
                <div className="w-13 h-13 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center mb-1">
                  <UploadCloud size={26} aria-hidden="true" />
                </div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  Tarik &amp; lepas file CV Anda di sini
                </div>
                <label className="btn-primary text-xs px-5 min-h-[38px] cursor-pointer">
                  <span>Pilih File CV (PDF / DOCX)</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => handleCvUpload(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
                <div className="text-xs text-[var(--text-muted)]">Format didukung: PDF, DOCX (Maks. 5 MB)</div>
              </div>
            )}
          </div>

          {/* Info Singkat & Konfirmasi Lanjut Wawancara */}
          <div className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <ShieldCheck size={16} className="text-[var(--md-primary)] shrink-0" aria-hidden="true" />
              <span>Konfirmasi Sesi Wawancara AI</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-[var(--text-secondary)]">
              <div>· 7 pertanyaan adaptif</div>
              <div>· Jawaban suara (otomatis ke teks)</div>
              <div>· Bahasa: {selectedJob.interview_language === 'en' ? 'Inggris' : 'Indonesia'}</div>
            </div>
            <label className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer pt-2 border-t border-[var(--card-border)]">
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="mt-0.5 shrink-0"
              />
              <span>
                Saya siap melanjutkan ke sesi wawancara AI dan menyetujui pemrosesan dokumen CV serta jawaban wawancara untuk evaluasi lamaran posisi ini.
              </span>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setSelectedJob(null);
                setUploadedCv(null);
              }}
              className="btn-secondary w-full sm:w-auto"
              disabled={startingInterview}
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleConfirmAndStartInterview}
              disabled={!canProceed}
              className="btn-primary w-full sm:w-auto px-6"
            >
              {startingInterview ? (
                <>
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  <span>Menyiapkan Ruang Wawancara...</span>
                </>
              ) : (
                <>
                  <span>Konfirmasi &amp; Mulai Wawancara</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================
  // VIEW 1 (DEFAULT): DAFTAR LOWONGAN PEKERJAAN
  // =========================================================
  return (
    <div className="space-y-6">
      <PageHeader
        title="Lowongan Pekerjaan"
        subtitle="Pilih posisi pekerjaan aktif yang dibuka perusahaan, unggah CV Anda, lalu ikuti sesi wawancara AI."
      />

      {/* Search Bar */}
      <div className="surface-card p-4 sm:p-5">
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            className="input-field pl-10"
            placeholder="Cari posisi, departemen, lokasi, atau keahlian..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Daftar Kartu Lowongan */}
      {loadingJobs ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      ) : filteredJobs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={allJobs.length === 0 ? 'Belum Ada Lowongan Tersedia' : 'Lowongan Tidak Ditemukan'}
          description={
            allJobs.length === 0
              ? 'Belum ada lowongan aktif yang dibuka saat ini. Silakan periksa kembali nanti.'
              : 'Tidak ada lowongan yang sesuai dengan kata kunci pencarian Anda.'
          }
          actionLabel={searchQuery ? 'Reset Pencarian' : undefined}
          onAction={searchQuery ? () => setSearchQuery('') : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredJobs.map((job) => {
            const hasApplied = Boolean(job.existingApplication);
            return (
              <article
                key={job.id}
                className="surface-card p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-[var(--md-primary)] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center font-display font-bold text-base shrink-0">
                        {(job.company_name || 'P').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-display text-base sm:text-lg font-semibold m-0 text-[var(--text-primary)] truncate">
                          {job.title}
                        </h2>
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--md-primary)] mt-0.5">
                          <Building2 size={13} aria-hidden="true" />
                          <span className="truncate">{job.company_name}</span>
                        </div>
                      </div>
                    </div>

                    <span className="shrink-0 font-mono-num text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--md-surface-container)] text-[var(--text-secondary)]">
                      {job.interview_language === 'en' ? 'EN' : 'ID'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} aria-hidden="true" />
                      {job.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Briefcase size={13} aria-hidden="true" />
                      {job.employment_type}
                    </span>
                    {job.min_education && (
                      <span className="inline-flex items-center gap-1">
                        <GraduationCap size={13} aria-hidden="true" />
                        {job.min_education}
                      </span>
                    )}
                  </div>

                  {job.salary_range && (
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      {job.salary_range}
                    </div>
                  )}

                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed m-0 line-clamp-2">
                    {job.description}
                  </p>

                  {job.technicalSkills?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {job.technicalSkills.slice(0, 5).map((sk) => (
                        <span
                          key={sk}
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-4 border-t border-[var(--card-border)]">
                  <span className="text-xs text-[var(--text-muted)]">{job.department}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        setDetailJob(job);
                      }}
                      className="btn-secondary text-xs px-3.5 min-h-[38px]"
                    >
                      <span>Detail</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectJob(job)}
                      className="btn-primary text-xs px-4 min-h-[38px]"
                    >
                      <span>{hasApplied ? 'Lanjutkan Wawancara' : 'Lamar & Wawancara'}</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Detail Lowongan */}
      <Modal
        open={Boolean(detailJob)}
        onClose={() => setDetailJob(null)}
        title={detailJob?.title || 'Detail Lowongan'}
        maxWidth="max-w-2xl"
      >
        {detailJob && (() => {
          const w = detailJob.rubric_weights || null;
          const rubricItems = w
            ? [
                ['Akurasi Teknis', w.technical_accuracy],
                ['Pemahaman Konsep', w.conceptual_understanding],
                ['Relevansi Jawaban', w.answer_relevance],
                ['Pemecahan Masalah', w.problem_solving],
                ['Komunikasi', w.communication],
                ['Integritas & Fokus', w.integrity],
              ].filter(([, val]) => Number(val) > 0)
            : [];

          return (
            <div className="space-y-5">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center font-display font-bold text-lg shrink-0">
                  {(detailJob.company_name || 'P').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-semibold text-[var(--md-primary)] flex items-center gap-1.5">
                    <Building2 size={14} aria-hidden="true" />
                    <span>{detailJob.company_name}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} aria-hidden="true" />
                      {detailJob.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Briefcase size={13} aria-hidden="true" />
                      {detailJob.employment_type} · {detailJob.department}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Globe size={13} aria-hidden="true" />
                      Wawancara: {detailJob.interview_language === 'en' ? 'Bahasa Inggris' : 'Bahasa Indonesia'}
                    </span>
                  </div>
                  {detailJob.salary_range && (
                    <div className="text-sm font-semibold text-[var(--text-primary)] pt-0.5">
                      {detailJob.salary_range}
                    </div>
                  )}
                </div>
              </div>

              {(detailJob.min_education || detailJob.min_experience) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--md-surface-container)] border border-[var(--card-border)] text-xs">
                  {detailJob.min_education && (
                    <div>
                      <div className="text-[var(--text-muted)] font-medium">Pendidikan Minimum</div>
                      <div className="text-[var(--text-primary)] font-semibold mt-0.5">{detailJob.min_education}</div>
                    </div>
                  )}
                  {detailJob.min_experience && (
                    <div>
                      <div className="text-[var(--text-muted)] font-medium">Pengalaman</div>
                      <div className="text-[var(--text-primary)] font-semibold mt-0.5">{detailJob.min_experience}</div>
                    </div>
                  )}
                </div>
              )}

              {detailJob.description && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] m-0">
                    Deskripsi Pekerjaan
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line m-0">
                    {detailJob.description}
                  </p>
                </div>
              )}

              {detailJob.responsibilities && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] m-0">
                    Tanggung Jawab Utama
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line m-0">
                    {detailJob.responsibilities}
                  </p>
                </div>
              )}

              {detailJob.requirements?.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] m-0">
                    Persyaratan
                  </h3>
                  <ul className="list-disc pl-5 m-0 space-y-1 text-sm text-[var(--text-secondary)]">
                    {detailJob.requirements.map((req, idx) => (
                      <li key={idx}>{req}</li>
                    ))}
                  </ul>
                </div>
              )}

              {detailJob.technicalSkills?.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] m-0">
                    Keahlian Teknis
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {detailJob.technicalSkills.map((sk) => (
                      <span
                        key={sk}
                        className="px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {detailJob.softSkills?.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] m-0">
                    Soft Skills
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {detailJob.softSkills.map((sk) => (
                      <span
                        key={sk}
                        className="px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--md-surface-container)] text-[var(--text-secondary)] border border-[var(--card-border)]"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {rubricItems.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)] m-0">
                    Bobot Penilaian Wawancara AI
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {rubricItems.map(([lbl, val]) => (
                      <div
                        key={lbl}
                        className="px-3 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--card-border)] flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-[var(--text-secondary)] truncate">{lbl}</span>
                        <span className="font-mono-num font-semibold text-[var(--md-primary)] shrink-0">
                          {val}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--card-border)]">
                <button
                  type="button"
                  onClick={() => setDetailJob(null)}
                  className="btn-secondary text-xs"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const chosen = detailJob;
                    setDetailJob(null);
                    handleSelectJob(chosen);
                  }}
                  className="btn-primary text-xs px-5"
                >
                  <span>
                    {detailJob.existingApplication ? 'Lanjutkan Wawancara' : 'Lamar & Wawancara'}
                  </span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
