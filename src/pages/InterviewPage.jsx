import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  PhoneOff,
  SkipForward,
  CheckCircle2,
  ArrowRight,
  UploadCloud,
  Loader2,
  ShieldCheck,
  Clock,
  Video,
} from 'lucide-react';
import { api } from '../services/api/client';
import { speakText, stopSpeaking } from '../services/speech/tts';
import { STAGE_LABELS } from '../constants/positions';
import { useApp } from '../contexts/AppContext';
import { PageHeader } from '../components/common/UIPrimitives';
import CustomSelect from '../components/common/CustomSelect';
import ScoreGauge, { InterviewScoreGuide } from '../components/common/ScoreGauge';
import InterviewerAvatar3D from '../components/avatar/InterviewerAvatar3D';
import ConfirmDialog from '../components/common/ConfirmDialog';
import haptics from '../utils/haptics';

const INTERVIEW_LANG_OPTIONS = [
  { value: 'id', label: 'Bahasa Indonesia' },
  { value: 'en', label: 'Bahasa Inggris (English Mode)' },
];

export default function InterviewPage({ preselectedJob = null, onInterviewFinished }) {
  const { candidateProfile, addToast, refreshMe } = useApp();

  const [step, setStep] = useState(1);
  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(true);
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [selectedJobId, setSelectedJobId] = useState('');
  const [practiceRole, setPracticeRole] = useState('Frontend Developer');

  const [bioMethod, setBioMethod] = useState('manual');
  const [uploadingCv, setUploadingCv] = useState(false);
  const [uploadedDocId, setUploadedDocId] = useState(null);
  const [uploadedAnalysisId, setUploadedAnalysisId] = useState(null);
  const [biodata, setBiodata] = useState({
    fullName: candidateProfile?.full_name || '',
    email: candidateProfile?.email || '',
    phone: candidateProfile?.phone || '',
    address: candidateProfile?.address || '',
    education: candidateProfile?.education || '',
    skills: candidateProfile?.skills || '',
    workExperience: candidateProfile?.work_experience || '',
    portfolioUrl: candidateProfile?.portfolio_url || '',
    linkedinUrl: candidateProfile?.linkedin_url || '',
    githubUrl: candidateProfile?.github_url || '',
  });

  const [applicationId, setApplicationId] = useState(null);
  const [interviewLang, setInterviewLang] = useState('id');
  const [consentGiven, setConsentGiven] = useState(true);
  const [submittingStep, setSubmittingStep] = useState(false);

  const [session, setSession] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [answerInput, setAnswerInput] = useState('');
  const [transcript, setTranscript] = useState([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [completedSummary, setCompletedSummary] = useState(null);

  const mediaRecorderRef = useRef(null);
  const micStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const chatEndRef = useRef(null);

  useEffect(() => {
    let active = true;
    api
      .getEligibleCompanies()
      .then((list) => {
        if (!active) return;
        setCompanies(list);
        if (preselectedJob) {
          setSelectedCompanyId(String(preselectedJob.company_id));
          setSelectedJobId(String(preselectedJob.id));
          if (preselectedJob.appliedApplication) {
            setApplicationId(preselectedJob.appliedApplication.application_id);
            setStep(4);
          }
        } else if (list.length > 0) {
          setSelectedCompanyId(String(list[0].id));
          if (list[0].jobs?.[0]) {
            setSelectedJobId(String(list[0].jobs[0].id));
            setInterviewLang(list[0].jobs[0].interview_language || 'id');
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingCompanies(false);
      });
    return () => {
      active = false;
    };
  }, [preselectedJob]);

  useEffect(() => {
    if (!session) return;
    const id = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [session]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (micStreamRef.current) micStreamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const selectedCompany = companies.find((c) => String(c.id) === String(selectedCompanyId)) || null;
  const selectedJob = selectedCompany?.jobs?.find((j) => String(j.id) === String(selectedJobId)) || null;

  const speakCurrent = useCallback((text, lang) => {
    speakText({
      text,
      language: lang,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  }, []);

  const handleCvAutoPopulate = async (file) => {
    if (!file) return;
    try {
      setUploadingCv(true);
      const up = await api.uploadCv(file);
      const an = await api.analyzeCv({
        documentId: up.document.id,
        jobId: selectedJob ? selectedJob.id : null,
        targetPosition: selectedJob ? selectedJob.title : practiceRole,
      });
      const f = an.analysis.extracted_facts || {};
      setUploadedDocId(up.document.id);
      setUploadedAnalysisId(an.analysis.id);
      setBiodata((prev) => ({
        ...prev,
        fullName: f.name || prev.fullName,
        email: f.email || prev.email,
        phone: f.phone || prev.phone,
        address: f.address || prev.address,
        education: Array.isArray(f.education) && f.education.length ? f.education.join('; ') : prev.education,
        skills: Array.isArray(f.technicalSkills) && f.technicalSkills.length ? f.technicalSkills.join(', ') : prev.skills,
        workExperience: Array.isArray(f.experience) && f.experience.length ? f.experience.join('; ') : prev.workExperience,
        portfolioUrl: f.portfolioUrl || prev.portfolioUrl,
        linkedinUrl: f.linkedinUrl || prev.linkedinUrl,
        githubUrl: f.githubUrl || prev.githubUrl,
      }));
      addToast('Informasi CV berhasil diekstrak. Periksa kembali data di bawah sebelum lanjut.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setUploadingCv(false);
    }
  };

  const handleSubmitApplicationStep = async (e) => {
    e.preventDefault();
    if (!selectedJob) {
      setStep(4);
      return;
    }

    if (selectedJob.existingApplication) {
      setApplicationId(selectedJob.existingApplication.id);
      setStep(4);
      return;
    }

    try {
      setSubmittingStep(true);
      const res = await api.submitApplication({
        jobId: selectedJob.id,
        submissionMethod: bioMethod,
        documentId: uploadedDocId,
        cvAnalysisId: uploadedAnalysisId,
        biodata,
      });
      setApplicationId(res.application.id);
      await refreshMe();
      addToast('Lamaran terkirim. Anda siap memulai sesi wawancara.', 'success');
      setStep(4);
    } catch (err) {
      if (err.code === 'DUPLICATE_APPLICATION' && err.applicationId) {
        setApplicationId(err.applicationId);
        addToast('Lamaran sudah tercatat sebelumnya. Melanjutkan ke persiapan wawancara.', 'info');
        setStep(4);
      } else {
        addToast(err.message, 'error');
      }
    } finally {
      setSubmittingStep(false);
    }
  };

  const handleLaunchInterview = async () => {
    if (!consentGiven) {
      addToast('Setujui informasi privasi pemrosesan terlebih dahulu sebelum memulai.', 'info');
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
    }
    try {
      setSubmittingStep(true);
      const data = await api.startInterview({
        applicationId: applicationId || null,
        jobId: selectedJob ? selectedJob.id : null,
        targetPosition: selectedJob ? selectedJob.title : practiceRole,
        language: interviewLang,
        maxQuestions: 7,
        consentGiven: true,
      });
      setSession({
        ...data,
        companyName: selectedCompany?.company_name || 'Simulasi Mandiri',
      });
      setElapsedSeconds(0);
      setTranscript([{ sender: 'ai', text: data.question, stage: data.stage }]);
      speakCurrent(data.question, data.language);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmittingStep(false);
    }
  };

  const startRecording = async () => {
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

        try {
          setIsTranscribing(true);
          const res = await api.transcribeAudio(blob, session.language);
          if (res.text) {
            setAnswerInput((prev) => (prev ? `${prev} ${res.text}` : res.text));
          } else {
            addToast('Suara tidak terdengar jelas. Coba rekam ulang atau ketik jawaban.', 'info');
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
      addToast('Akses mikrofon tidak diizinkan. Gunakan kolom teks di bawah.', 'error');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleSendAnswer = async (action = 'answer', mode = 'text') => {
    if (!session || isSubmitting) return;
    if (action === 'answer' && !answerInput.trim()) {
      addToast('Rekam suara atau ketik jawaban Anda terlebih dahulu.', 'info');
      return;
    }

    stopSpeaking();
    const text = action === 'skip' ? '[Dilewati]' : answerInput.trim();
    setTranscript((prev) => [...prev, { sender: 'user', text }]);
    setAnswerInput('');

    try {
      setIsSubmitting(true);
      const res = await api.submitAnswer({
        interviewId: session.interviewId,
        answer: action === 'skip' ? '' : text,
        action,
        inputMode: mode,
        elapsedSeconds,
      });

      if (res.completed) {
        const closing = res.closingMessage || 'Terima kasih, sesi wawancara telah selesai.';
        setTranscript((prev) => [...prev, { sender: 'ai', text: closing, stage: 'CLOSING' }]);
        speakCurrent(closing, session.language);
        if (res.report) {
          setCompletedSummary({
            interviewId: session.interviewId,
            report: res.report,
            targetPosition: session.targetPosition,
          });
          addToast('Wawancara selesai. Ringkasan skor Anda siap ditinjau.', 'success');
        } else {
          addToast('Wawancara selesai. Membuka laporan penilaian Anda.', 'success');
          setTimeout(() => {
            stopSpeaking();
            onInterviewFinished(session.interviewId);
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
      speakCurrent(spoken, session.language);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEndEarly = async () => {
    setConfirmEndOpen(false);
    stopSpeaking();
    try {
      setIsSubmitting(true);
      await api.finishInterview({
        interviewId: session.interviewId,
        elapsedSeconds,
        earlyTermination: true,
      });
      onInterviewFinished(session.interviewId);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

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
                caption="Skor wawancara"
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
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 text-center">
                {[
                  ['Teknis', dims.technical_accuracy ?? 0],
                  ['Konsep', dims.conceptual_understanding ?? 0],
                  ['Relevansi', dims.answer_relevance ?? 0],
                  ['Solusi', dims.problem_solving ?? 0],
                  ['Komunikasi', dims.communication ?? 0],
                ].map(([lbl, val]) => (
                  <div key={lbl} className="p-3 rounded-2xl bg-[var(--md-surface-container)]">
                    <div className="font-display tabular-nums text-xl font-semibold text-[var(--text-primary)]">
                      {val}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] font-medium mt-0.5">
                      {lbl}
                    </div>
                  </div>
                ))}
              </div>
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
      <div className="rounded-[var(--shape-xl)] bg-[var(--bg-rail)] text-[var(--text-on-dark)] p-4 sm:p-6 space-y-5 border border-[var(--card-border)]">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--primitive-sapphire-200)]">
              {session.companyName} / {STAGE_LABELS[session.stage]?.en || stageName}
            </div>
            <h1 className="font-display text-xl font-semibold text-[var(--text-on-dark)] m-0 truncate">
              {session.targetPosition}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono-num px-3.5 py-1.5 rounded-full bg-white/10 text-xs font-medium text-[var(--text-on-dark)]">
              Pertanyaan {session.questionNumber}/{session.maxQuestions}
            </span>
            <span className="font-mono-num inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 text-xs text-[var(--primitive-sapphire-200)]">
              <Clock size={13} aria-hidden="true" />
              <span>
                {mins}:{secs}
              </span>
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <div className="relative h-[320px] sm:h-[370px] rounded-2xl overflow-hidden border border-white/10">
              <InterviewerAvatar3D status={avatarStatus} />
              <div className="absolute bottom-3 right-3 left-3 sm:left-auto sm:max-w-md bg-[var(--md-surface-container-high)] text-[var(--text-primary)] p-4 rounded-2xl border border-[var(--card-border)] shadow-[var(--card-shadow-elevated)]">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-semibold text-[var(--md-primary)]">
                    {stageName}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      speakCurrent(session.question, session.language);
                    }}
                    className="text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--state-hover)] rounded-full bg-transparent border-0 inline-flex items-center gap-1 min-h-[36px] px-2.5"
                  >
                    <Volume2 size={14} aria-hidden="true" />
                    <span>Putar ulang</span>
                  </button>
                </div>
                <p className="text-sm font-medium leading-relaxed m-0">
                  {isSubmitting
                    ? 'Memproses jawaban Anda dan menyiapkan pertanyaan berikutnya...'
                    : session.question}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--bg-rail-hover)] border border-white/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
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
                        ? 'Mentranskripsi suara...'
                        : isRecording
                          ? 'Hentikan Rekaman'
                          : 'Jawab dengan Mikrofon'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      handleSendAnswer('skip', 'text');
                    }}
                    disabled={isSubmitting || isRecording}
                    className="min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 text-[var(--text-on-dark)] border border-white/15 inline-flex items-center gap-1.5"
                  >
                    <SkipForward size={14} aria-hidden="true" />
                    <span>Lewati</span>
                  </button>
                </div>

                <span className="text-xs text-[var(--text-on-dark-muted)]">
                  {isRecording
                    ? 'Mikrofon aktif, silakan berbicara'
                    : 'Rekam suara atau ketik jawaban di bawah'}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <label htmlFor="interview-answer" className="sr-only">
                  Jawaban wawancara Anda
                </label>
                <textarea
                  id="interview-answer"
                  rows={2}
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value)}
                  placeholder="Hasil transkripsi suara akan tampil di sini, atau ketik jawaban Anda..."
                  className="flex-1 rounded-2xl bg-[var(--bg-rail)] border border-white/25 text-[var(--text-on-dark)] placeholder:text-[var(--text-on-dark-muted)]/70 text-sm p-3.5 focus-visible:outline-2 focus-visible:outline-[var(--primitive-sapphire-200)]"
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  onClick={() => {
                    haptics.confirm();
                    handleSendAnswer('answer', audioChunksRef.current.length ? 'voice' : 'text');
                  }}
                  disabled={isSubmitting || isRecording || !answerInput.trim()}
                  className="btn-accent sm:self-end"
                >
                  {isSubmitting ? (
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Send size={16} aria-hidden="true" />
                  )}
                  <span>Kirim Jawaban</span>
                </button>
              </div>
            </div>
          </div>

          <section
            aria-label="Transkrip percakapan langsung"
            className="lg:col-span-5 rounded-2xl bg-[var(--bg-rail-hover)] border border-white/10 p-4 flex flex-col max-h-[520px]"
          >
            <div className="text-xs font-semibold text-[var(--text-on-dark-muted)] pb-3 mb-3 border-b border-white/10">
              Transkrip Percakapan ({transcript.length})
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {transcript.map((t, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-2xl text-xs leading-relaxed ${
                    t.sender === 'ai'
                      ? 'bg-[var(--bg-rail)] text-[var(--text-on-dark)] border border-white/10 mr-4'
                      : 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] ml-4'
                  }`}
                >
                  <div className="font-semibold text-[11px] opacity-80 mb-1">
                    {t.sender === 'ai' ? 'Pewawancara' : biodata.fullName || 'Anda'}
                    {t.decision ? ` / ${t.decision}` : ''}
                  </div>
                  <div>{t.text}</div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
          </section>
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wawancara Kerja"
        subtitle="Pilih lowongan perusahaan aktif atau mode simulasi mandiri, lengkapi data kandidat, lalu mulai sesi wawancara adaptif."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5" role="list" aria-label="Tahapan pendaftaran wawancara">
        {[
          { n: 1, label: '1. Pilih Lowongan' },
          { n: 2, label: '2. Data Kandidat' },
          { n: 3, label: '3. Konfirmasi Lamaran' },
          { n: 4, label: '4. Mulai Wawancara' },
        ].map((s) => (
          <button
            key={s.n}
            type="button"
            disabled={s.n > step}
            onClick={() => {
              if (s.n < step) {
                haptics.tap();
                setStep(s.n);
              }
            }}
            aria-current={step === s.n ? 'step' : undefined}
            className={`min-h-[44px] px-4 py-2.5 rounded-full text-xs font-semibold border-0 text-left transition-colors ${
              step === s.n
                ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                : step > s.n
                  ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                  : 'bg-[var(--md-surface-container)] text-[var(--text-muted)]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-5">
          {step === 1 && (
            <div className="surface-card p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold m-0">
                Langkah 1: Pilih Perusahaan &amp; Lowongan
              </h2>

              {loadingCompanies ? (
                <p className="text-sm text-[var(--text-secondary)] m-0">
                  Memuat daftar perusahaan dan lowongan aktif...
                </p>
              ) : companies.length === 0 ? (
                <div className="p-4 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] space-y-3">
                  <div className="text-sm font-semibold text-[var(--color-warning)]">
                    Belum ada lowongan aktif dari perusahaan terdaftar.
                  </div>
                  <p className="text-xs text-[var(--text-primary)] m-0 leading-relaxed">
                    Anda tetap dapat mengikuti <strong>Mode Simulasi Mandiri</strong> dengan menentukan posisi target di bawah ini:
                  </p>
                  <div>
                    <label htmlFor="practice-role" className="text-xs font-semibold block mb-1">
                      Target Posisi Simulasi
                    </label>
                    <input
                      id="practice-role"
                      type="text"
                      className="input-field"
                      value={practiceRole}
                      onChange={(e) => setPracticeRole(e.target.value)}
                      placeholder="Misalnya: Frontend Developer"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <CustomSelect
                    id="select-company"
                    label="Pilih Perusahaan"
                    value={selectedCompanyId}
                    onChange={(cid) => {
                      const strCid = String(cid);
                      setSelectedCompanyId(strCid);
                      const comp = companies.find((c) => String(c.id) === strCid);
                      setSelectedJobId(comp?.jobs?.[0] ? String(comp.jobs[0].id) : '');
                    }}
                    options={companies.map((c) => ({
                      value: String(c.id),
                      label: `${c.company_name}${c.industry ? ` (${c.industry})` : ''}`,
                    }))}
                  />

                  <CustomSelect
                    id="select-job"
                    label="Pilih Posisi Lowongan"
                    value={selectedJobId}
                    onChange={(jid) => {
                      const strJid = String(jid);
                      setSelectedJobId(strJid);
                      const jb = selectedCompany?.jobs?.find((j) => String(j.id) === strJid);
                      if (jb?.interview_language) setInterviewLang(jb.interview_language);
                    }}
                    options={(selectedCompany?.jobs || []).map((j) => ({
                      value: String(j.id),
                      label: `${j.title} (${j.location}, ${j.employment_type})`,
                    }))}
                  />

                  {selectedJob && (
                    <div className="p-4 rounded-2xl bg-[var(--md-surface-container)] space-y-2 text-xs text-[var(--text-secondary)]">
                      <div className="text-sm font-semibold text-[var(--text-primary)]">
                        {selectedJob.title} / {selectedCompany.company_name}
                      </div>
                      {selectedCompany.description && <p className="m-0">{selectedCompany.description}</p>}
                      <div>
                        <strong className="text-[var(--text-primary)]">Deskripsi:</strong>{' '}
                        {selectedJob.description}
                      </div>
                      {selectedJob.min_education && (
                        <div>
                          <strong className="text-[var(--text-primary)]">Pendidikan minimal:</strong>{' '}
                          {selectedJob.min_education}
                        </div>
                      )}
                      {selectedJob.technicalSkills?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {selectedJob.technicalSkills.map((sk, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-1 rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] font-medium"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  haptics.confirm();
                  setStep(2);
                }}
                className="btn-primary w-full"
              >
                <span>Lanjut ke Data Kandidat</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}

          {step === 2 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setStep(3);
              }}
              className="surface-card p-5 sm:p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-semibold m-0">
                Langkah 2: Lengkapi Informasi Kandidat
              </h2>

              <div
                className="grid grid-cols-2 p-1 rounded-full border border-[var(--md-outline)] bg-[var(--md-surface-container)]"
                role="group"
                aria-label="Metode pengisian biodata"
              >
                <button
                  type="button"
                  aria-pressed={bioMethod === 'manual'}
                  onClick={() => {
                    haptics.tap();
                    setBioMethod('manual');
                  }}
                  className={`min-h-[44px] py-2 px-3 rounded-full text-xs font-semibold border-0 transition-colors ${
                    bioMethod === 'manual'
                      ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                      : 'bg-transparent text-[var(--text-secondary)]'
                  }`}
                >
                  Isi Manual
                </button>
                <button
                  type="button"
                  aria-pressed={bioMethod === 'cv'}
                  onClick={() => {
                    haptics.tap();
                    setBioMethod('cv');
                  }}
                  className={`min-h-[44px] py-2 px-3 rounded-full text-xs font-semibold border-0 transition-colors ${
                    bioMethod === 'cv'
                      ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                      : 'bg-transparent text-[var(--text-secondary)]'
                  }`}
                >
                  Unggah CV Otomatis
                </button>
              </div>

              {bioMethod === 'cv' && (
                <label
                  htmlFor="interview-cv-upload"
                  className="block p-5 rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] text-center"
                >
                  <UploadCloud
                    size={22}
                    className="mx-auto text-[var(--color-primary)] mb-1.5"
                    aria-hidden="true"
                  />
                  <div className="text-sm font-semibold text-[var(--color-primary)]">
                    {uploadingCv ? 'Mengekstrak data CV...' : 'Pilih file CV (PDF atau DOCX)'}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">
                    Hasil ekstraksi akan mengisi formulir di bawah untuk Anda tinjau.
                  </div>
                  <input
                    id="interview-cv-upload"
                    type="file"
                    accept=".pdf,.docx"
                    onChange={(e) => handleCvAutoPopulate(e.target.files?.[0])}
                    className="sr-only"
                  />
                </label>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="bio-name" className="text-xs font-semibold block mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    id="bio-name"
                    className="input-field"
                    value={biodata.fullName}
                    onChange={(e) => setBiodata({ ...biodata, fullName: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="bio-email" className="text-xs font-semibold block mb-1">
                    Email
                  </label>
                  <input
                    id="bio-email"
                    type="email"
                    className="input-field"
                    value={biodata.email}
                    onChange={(e) => setBiodata({ ...biodata, email: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="bio-phone" className="text-xs font-semibold block mb-1">
                    Nomor Telepon
                  </label>
                  <input
                    id="bio-phone"
                    className="input-field"
                    value={biodata.phone}
                    onChange={(e) => setBiodata({ ...biodata, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="bio-edu" className="text-xs font-semibold block mb-1">
                    Pendidikan Terakhir
                  </label>
                  <input
                    id="bio-edu"
                    className="input-field"
                    value={biodata.education}
                    onChange={(e) => setBiodata({ ...biodata, education: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="bio-skills" className="text-xs font-semibold block mb-1">
                    Keahlian Utama
                  </label>
                  <input
                    id="bio-skills"
                    className="input-field"
                    value={biodata.skills}
                    onChange={(e) => setBiodata({ ...biodata, skills: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="bio-exp" className="text-xs font-semibold block mb-1">
                    Ringkasan Pengalaman Kerja / Proyek
                  </label>
                  <textarea
                    id="bio-exp"
                    rows={2}
                    className="input-field"
                    value={biodata.workExperience}
                    onChange={(e) => setBiodata({ ...biodata, workExperience: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap justify-between gap-3 pt-1">
                <button type="button" onClick={() => setStep(1)} className="btn-secondary">
                  Kembali
                </button>
                <button type="submit" className="btn-primary">
                  <span>Tinjau Lamaran</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleSubmitApplicationStep} className="surface-card p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold m-0">
                Langkah 3: Konfirmasi &amp; Kirim Lamaran
              </h2>
              <div className="p-4 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm text-[var(--text-secondary)] space-y-1.5">
                <div>
                  <strong className="text-[var(--text-primary)]">Perusahaan:</strong>{' '}
                  {selectedCompany?.company_name || 'Simulasi Mandiri'}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">Posisi:</strong>{' '}
                  {selectedJob?.title || practiceRole}
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">Kandidat:</strong>{' '}
                  {biodata.fullName} ({biodata.email})
                </div>
                <div>
                  <strong className="text-[var(--text-primary)]">Sumber Data:</strong>{' '}
                  {bioMethod === 'cv' ? 'Ekstraksi CV terkonfirmasi' : 'Biodata manual'}
                </div>
              </div>
              <div className="flex flex-wrap justify-between gap-3">
                <button type="button" onClick={() => setStep(2)} className="btn-secondary">
                  Ubah Data
                </button>
                <button type="submit" className="btn-primary" disabled={submittingStep}>
                  {submittingStep && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                  <span>Kirim &amp; Lanjut ke Persiapan</span>
                </button>
              </div>
            </form>
          )}

          {step === 4 && (
            <div className="surface-card p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold m-0">
                Langkah 4: Persiapan Wawancara
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)]">Format &amp; Durasi</div>
                  <div className="font-semibold text-[var(--text-primary)] mt-1">
                    7 pertanyaan adaptif (sekitar 10 hingga 15 menit)
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)]">Metode Jawaban</div>
                  <div className="font-semibold text-[var(--text-primary)] mt-1">
                    Suara (mikrofon) atau teks
                  </div>
                </div>
              </div>

              <CustomSelect
                id="interview-lang"
                label="Bahasa Wawancara"
                value={interviewLang}
                onChange={setInterviewLang}
                options={INTERVIEW_LANG_OPTIONS}
              />

              <label className="flex items-start gap-3 text-xs text-[var(--md-on-primary-container)] p-4 rounded-2xl bg-[var(--md-primary-container)] leading-relaxed">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => {
                    haptics.tap();
                    setConsentGiven(e.target.checked);
                  }}
                  className="mt-0.5 w-4 h-4 shrink-0"
                />
                <span>
                  Saya memahami bahwa jawaban wawancara diproses untuk mengevaluasi kompetensi posisi yang dilamar, dan rekaman audio mentah tidak disimpan permanen secara default.
                </span>
              </label>

              <button
                type="button"
                onClick={() => {
                  haptics.confirm();
                  handleLaunchInterview();
                }}
                disabled={submittingStep}
                className="btn-accent w-full"
              >
                {submittingStep ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Video size={16} aria-hidden="true" />
                )}
                <span>Mulai Sesi Wawancara</span>
              </button>
            </div>
          )}

          <div className="surface-card p-5 space-y-2.5">
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Catatan Sebelum Memulai
            </div>
            <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
              <CheckCircle2
                size={15}
                className="text-[var(--color-primary)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>Baca kembali deskripsi pekerjaan dan kompetensi utama posisi yang dilamar.</span>
            </div>
            <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
              <CheckCircle2
                size={15}
                className="text-[var(--color-primary)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>Gunakan struktur STAR (Situasi, Tugas, Tindakan, Hasil) agar jawaban terarah.</span>
            </div>
            <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
              <ShieldCheck
                size={15}
                className="text-[var(--color-primary)] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>Pastikan izin mikrofon aktif atau siapkan keyboard untuk menjawab via teks.</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-[var(--shape-xl)] bg-[var(--bg-rail)] p-4 border border-[var(--card-border)]">
            <div className="h-[360px] sm:h-[400px] relative rounded-2xl overflow-hidden">
              <InterviewerAvatar3D status="idle" />
              <div className="absolute bottom-4 right-4 left-4 sm:left-auto sm:max-w-xs bg-[var(--md-surface-container-high)] text-[var(--text-primary)] px-4 py-3.5 rounded-2xl border border-[var(--card-border)] shadow-[var(--card-shadow-elevated)] text-xs font-medium leading-relaxed">
                Halo {biodata.fullName?.split(' ')[0] || 'Kandidat'}, siap memulai wawancara untuk posisi{' '}
                <span className="font-semibold text-[var(--md-primary)]">
                  {selectedJob?.title || practiceRole}
                </span>
                ?
              </div>
            </div>
          </div>

          <InterviewScoreGuide />
        </div>
      </div>
    </div>
  );
}
