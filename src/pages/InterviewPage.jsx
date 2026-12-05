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
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api/client';
import { speakText, stopSpeaking } from '../services/speech/tts';
import { STAGE_LABELS } from '../constants/positions';
import { useApp } from '../contexts/AppContext';
import InterviewerAvatar3D from '../components/avatar/InterviewerAvatar3D';
import ConfirmDialog from '../components/common/ConfirmDialog';

export default function InterviewPage({ preselectedJob = null, onInterviewFinished }) {
  const { candidateProfile, addToast, refreshMe } = useApp();

  // Application 4-step state
  const [step, setStep] = useState(1);
  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(true);
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [selectedJobId, setSelectedJobId] = useState('');
  const [practiceRole, setPracticeRole] = useState('Frontend Developer');

  // Step 2: Biodata method ('manual' | 'cv')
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

  // Step 3 & 4: Application & Prep
  const [applicationId, setApplicationId] = useState(null);
  const [interviewLang, setInterviewLang] = useState('id');
  const [consentGiven, setConsentGiven] = useState(true);
  const [submittingStep, setSubmittingStep] = useState(false);

  // Active Dark Immersive Interview Session
  const [session, setSession] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [answerInput, setAnswerInput] = useState('');
  const [transcript, setTranscript] = useState([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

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
      addToast('Informasi CV berhasil diekstrak! Silakan periksa & konfirmasi data di bawah.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setUploadingCv(false);
    }
  };

  const handleSubmitApplicationStep = async (e) => {
    e.preventDefault();
    if (!selectedJob) {
      // Standalone practice mode when no company vacancy is selected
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
      addToast('Lamaran berhasil dikirim! Silakan mulai sesi wawancara AI.', 'success');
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
      addToast('Mohon setujui informasi privasi pemrosesan AI terlebih dahulu.', 'info');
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
            addToast('Suara tidak terdengar jelas. Silakan coba lagi atau ketik jawaban.', 'info');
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
        addToast('Wawancara selesai! Membuka laporan penilaian Anda.', 'success');
        setTimeout(() => {
          stopSpeaking();
          onInterviewFinished(session.interviewId);
        }, 1800);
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

  // =========================================================
  // ACTIVE DARK IMMERSIVE AI INTERVIEW ROOM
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
      <div className="rounded-3xl bg-[#0b1324] text-white p-4 sm:p-6 shadow-2xl space-y-5 border border-slate-800">
        {/* Top Dark Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <div>
            <div className="text-xs font-bold text-blue-400 uppercase tracking-wider">
              {session.companyName} • {STAGE_LABELS[session.stage]?.en || stageName}
            </div>
            <h2 className="text-lg font-extrabold text-white m-0">{session.targetPosition}</h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-full bg-slate-800 text-xs font-semibold text-slate-200">
              Pertanyaan {session.questionNumber} / {session.maxQuestions}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 text-xs font-mono text-blue-300">
              <Clock size={13} />
              {mins}:{secs}
            </span>
            <button
              type="button"
              onClick={() => setConfirmEndOpen(true)}
              className="btn-danger px-3.5 py-1.5 text-xs"
            >
              <PhoneOff size={14} />
              <span>Akhiri Wawancara</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 3D Interviewer Stage + Question Bubble + Voice/Text Dock */}
          <div className="lg:col-span-7 space-y-4">
            <div className="relative h-[340px] sm:h-[380px] rounded-2xl overflow-hidden border border-slate-800">
              <InterviewerAvatar3D status={avatarStatus} />
              {/* Speech Bubble Overlay like Mockup Screen 4 */}
              <div className="absolute bottom-4 right-4 left-4 sm:left-auto sm:max-w-md bg-white text-[#0f172a] p-4 rounded-2xl shadow-xl border border-blue-100">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-[#2563eb] uppercase">{stageName}</span>
                  <button
                    type="button"
                    onClick={() => speakCurrent(session.question, session.language)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-[#2563eb] bg-transparent border-0 cursor-pointer inline-flex items-center gap-1"
                  >
                    <Volume2 size={13} />
                    <span>Ulangi</span>
                  </button>
                </div>
                <p className="text-xs sm:text-sm font-medium leading-relaxed m-0">
                  {isSubmitting ? 'Menganalisis jawaban Anda & menyiapkan pertanyaan adaptif...' : session.question}
                </p>
              </div>
            </div>

            {/* Primary Voice Control + Text Alternative */}
            <div className="rounded-2xl bg-[#111c33] border border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={isSubmitting || isTranscribing}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border-0 cursor-pointer ${
                      isRecording
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'bg-[#2563eb] hover:bg-blue-600 text-white'
                    }`}
                  >
                    {isTranscribing ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : isRecording ? (
                      <MicOff size={16} />
                    ) : (
                      <Mic size={16} />
                    )}
                    <span>
                      {isTranscribing
                        ? 'Mentranskripsi Suara...'
                        : isRecording
                          ? 'Berhenti Merekam'
                          : 'Jawab via Mikrofon'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSendAnswer('skip', 'text')}
                    disabled={isSubmitting || isRecording}
                    className="px-3 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border-0 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <SkipForward size={14} />
                    <span>Lewati</span>
                  </button>
                </div>

                <span className="text-[11px] text-slate-400">
                  {isRecording ? 'Sedang merekam suara Anda...' : 'Rekam suara atau ketik teks di bawah'}
                </span>
              </div>

              <div className="flex gap-2">
                <textarea
                  rows={2}
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value)}
                  placeholder="Hasil transkripsi suara akan muncul di sini, atau ketik jawaban Anda..."
                  className="flex-1 rounded-xl bg-[#0b1324] border border-slate-700 text-white text-xs p-3 outline-none focus:border-blue-500"
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  onClick={() => handleSendAnswer('answer', audioChunksRef.current.length ? 'voice' : 'text')}
                  disabled={isSubmitting || isRecording || !answerInput.trim()}
                  className="btn-primary px-4 self-end h-11"
                >
                  {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                  <span>Kirim</span>
                </button>
              </div>
            </div>
          </div>

          {/* Live Transcript Panel */}
          <div className="lg:col-span-5 rounded-2xl bg-[#111c33] border border-slate-800 p-4 flex flex-col max-h-[530px]">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Transkrip Percakapan Langsung ({transcript.length})
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {transcript.map((t, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl text-xs leading-relaxed ${
                    t.sender === 'ai'
                      ? 'bg-[#1a2947] text-slate-100 mr-4'
                      : 'bg-[#2563eb] text-white ml-4'
                  }`}
                >
                  <div className="font-bold text-[11px] opacity-75 mb-1">
                    {t.sender === 'ai' ? 'AI Interviewer' : biodata.fullName || 'Anda'}
                    {t.decision ? ` • ${t.decision}` : ''}
                  </div>
                  <div>{t.text}</div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
          </div>
        </div>

        <ConfirmDialog
          open={confirmEndOpen}
          title="Akhiri Wawancara Sekarang?"
          description="Jawaban yang sudah Anda kirim tetap disimpan dan sistem akan menyusun laporan penilaian berdasarkan progres saat ini."
          confirmLabel="Ya, Akhiri"
          onConfirm={handleEndEarly}
          onCancel={() => setConfirmEndOpen(false)}
        />
      </div>
    );
  }

  // =========================================================
  // SETUP & 4-STEP APPLICATION FLOW (Matching Screen 4)
  // =========================================================
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0f172a] m-0">AI Interview</h1>
        <p className="text-sm text-slate-500 mt-1 m-0">
          Lamar ke lowongan aktif perusahaan dan ikuti wawancara kerja adaptif berbasis AI.
        </p>
      </div>

      {/* Stepper Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { n: 1, label: '1. Pilih Perusahaan & Posisi' },
          { n: 2, label: '2. Biodata / Upload CV' },
          { n: 3, label: '3. Konfirmasi Lamaran' },
          { n: 4, label: '4. Mulai Wawancara AI' },
        ].map((s) => (
          <button
            key={s.n}
            type="button"
            onClick={() => {
              if (s.n < step) setStep(s.n);
            }}
            className={`p-3 rounded-xl text-xs font-bold border text-left cursor-pointer ${
              step === s.n
                ? 'bg-[#2563eb] text-white border-[#2563eb]'
                : step > s.n
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white text-slate-400 border-slate-200'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Active Step Form */}
        <div className="lg:col-span-6 space-y-4">
          {step === 1 && (
            <div className="enterprise-card p-6 space-y-4">
              <h2 className="text-base font-bold m-0">Langkah 1 — Pilih Perusahaan &amp; Lowongan</h2>

              {loadingCompanies ? (
                <p className="text-xs text-slate-500">Memuat daftar perusahaan terdaftar...</p>
              ) : companies.length === 0 ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                  <div className="text-xs font-bold text-amber-800">
                    Belum ada lowongan aktif yang dipublikasikan oleh akun Perusahaan.
                  </div>
                  <p className="text-xs text-amber-700 m-0">
                    Anda tetap dapat melanjutkan dalam <strong>Mode Latihan Mandiri</strong> dengan mengetik target posisi di bawah:
                  </p>
                  <input
                    type="text"
                    className="input-field"
                    value={practiceRole}
                    onChange={(e) => setPracticeRole(e.target.value)}
                    placeholder="Contoh: Frontend Developer"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Pilih Perusahaan</label>
                    <select
                      className="input-field"
                      value={selectedCompanyId}
                      onChange={(e) => {
                        const cid = e.target.value;
                        setSelectedCompanyId(cid);
                        const comp = companies.find((c) => String(c.id) === cid);
                        setSelectedJobId(comp?.jobs?.[0] ? String(comp.jobs[0].id) : '');
                      }}
                    >
                      {companies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.company_name} {c.industry ? `(${c.industry})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Pilih Posisi Lowongan</label>
                    <select
                      className="input-field"
                      value={selectedJobId}
                      onChange={(e) => {
                        setSelectedJobId(e.target.value);
                        const jb = selectedCompany?.jobs?.find((j) => String(j.id) === e.target.value);
                        if (jb?.interview_language) setInterviewLang(jb.interview_language);
                      }}
                    >
                      {(selectedCompany?.jobs || []).map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.title} — {j.location} ({j.employment_type})
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedJob && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                      <div className="font-bold text-[#0f172a]">{selectedJob.title} • {selectedCompany.company_name}</div>
                      {selectedCompany.description && (
                        <p className="text-slate-500 m-0">{selectedCompany.description}</p>
                      )}
                      <div><strong>Deskripsi Pekerjaan:</strong> {selectedJob.description}</div>
                      {selectedJob.min_education && <div><strong>Pendidikan Min:</strong> {selectedJob.min_education}</div>}
                      {selectedJob.technicalSkills?.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {selectedJob.technicalSkills.map((sk, i) => (
                            <span key={i} className="px-2 py-0.5 rounded bg-blue-50 text-[#2563eb] font-semibold">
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
                onClick={() => setStep(2)}
                className="btn-primary w-full py-2.5"
              >
                <span>Lanjut ke Informasi Kandidat</span>
                <ArrowRight size={16} />
              </button>
            </div>
          )}

          {step === 2 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setStep(3);
              }}
              className="enterprise-card p-6 space-y-4"
            >
              <h2 className="text-base font-bold m-0">Langkah 2 — Lengkapi Informasi Kandidat</h2>

              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => setBioMethod('manual')}
                  className={`py-2 rounded-lg text-xs font-bold border-0 cursor-pointer ${
                    bioMethod === 'manual' ? 'bg-white text-[#2563eb] shadow-xs' : 'bg-transparent text-slate-600'
                  }`}
                >
                  Opsi A: Biodata Manual
                </button>
                <button
                  type="button"
                  onClick={() => setBioMethod('cv')}
                  className={`py-2 rounded-lg text-xs font-bold border-0 cursor-pointer ${
                    bioMethod === 'cv' ? 'bg-white text-[#2563eb] shadow-xs' : 'bg-transparent text-slate-600'
                  }`}
                >
                  Opsi B: Upload CV (Otomatis)
                </button>
              </div>

              {bioMethod === 'cv' && (
                <label className="block p-4 rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/40 text-center cursor-pointer">
                  <UploadCloud size={22} className="mx-auto text-[#2563eb] mb-1" />
                  <div className="text-xs font-bold text-[#2563eb]">
                    {uploadingCv ? 'Mengekstrak data CV dengan AI...' : 'Klik untuk Upload CV (PDF / DOCX)'}
                  </div>
                  <div className="text-[11px] text-slate-500">Data akan otomatis mengisi form di bawah untuk Anda konfirmasi</div>
                  <input
                    type="file"
                    accept=".pdf,.docx"
                    onChange={(e) => handleCvAutoPopulate(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-semibold block mb-1">Nama Lengkap *</label>
                  <input
                    className="input-field"
                    value={biodata.fullName}
                    onChange={(e) => setBiodata({ ...biodata, fullName: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Email *</label>
                  <input
                    type="email"
                    className="input-field"
                    value={biodata.email}
                    onChange={(e) => setBiodata({ ...biodata, email: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">No. Telepon</label>
                  <input
                    className="input-field"
                    value={biodata.phone}
                    onChange={(e) => setBiodata({ ...biodata, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Pendidikan Terakhir</label>
                  <input
                    className="input-field"
                    value={biodata.education}
                    onChange={(e) => setBiodata({ ...biodata, education: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold block mb-1">Keahlian Utama (Skills)</label>
                  <input
                    className="input-field"
                    value={biodata.skills}
                    onChange={(e) => setBiodata({ ...biodata, skills: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold block mb-1">Ringkasan Pengalaman Kerja / Proyek</label>
                  <textarea
                    rows={2}
                    className="input-field"
                    value={biodata.workExperience}
                    onChange={(e) => setBiodata({ ...biodata, workExperience: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-between gap-3">
                <button type="button" onClick={() => setStep(1)} className="btn-secondary">Kembali</button>
                <button type="submit" className="btn-primary">
                  <span>Tinjau &amp; Kirim Lamaran</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleSubmitApplicationStep} className="enterprise-card p-6 space-y-4">
              <h2 className="text-base font-bold m-0">Langkah 3 — Konfirmasi &amp; Kirim Lamaran</h2>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                <div><strong>Perusahaan:</strong> {selectedCompany?.company_name || 'Latihan Mandiri'}</div>
                <div><strong>Posisi:</strong> {selectedJob?.title || practiceRole}</div>
                <div><strong>Kandidat:</strong> {biodata.fullName} ({biodata.email})</div>
                <div><strong>Metode Data:</strong> {bioMethod === 'cv' ? 'Ekstraksi CV Terkonfirmasi' : 'Biodata Manual'}</div>
              </div>
              <div className="flex justify-between gap-3">
                <button type="button" onClick={() => setStep(2)} className="btn-secondary">Ubah Data</button>
                <button type="submit" className="btn-primary" disabled={submittingStep}>
                  {submittingStep && <Loader2 size={15} className="animate-spin" />}
                  <span>Kirim Lamaran &amp; Lanjut Wawancara</span>
                </button>
              </div>
            </form>
          )}

          {step === 4 && (
            <div className="enterprise-card p-6 space-y-4">
              <h2 className="text-base font-bold m-0">Langkah 4 — Persiapan Wawancara AI</h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-slate-500">Format &amp; Durasi</div>
                  <div className="font-bold mt-0.5">7 Pertanyaan Adaptif (~10–15 mnt)</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50">
                  <div className="text-slate-500">Metode Jawaban</div>
                  <div className="font-bold mt-0.5">Suara (Mikrofon) + Teks</div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Bahasa Wawancara</label>
                <select
                  className="input-field"
                  value={interviewLang}
                  onChange={(e) => setInterviewLang(e.target.value)}
                >
                  <option value="id">Bahasa Indonesia</option>
                  <option value="en">Bahasa Inggris (English Mode)</option>
                </select>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer p-3 rounded-xl bg-blue-50/60 border border-blue-100">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Saya memahami bahwa jawaban wawancara diproses secara aman oleh AI untuk evaluasi kompetensi posisi yang dilamar, dan audio mentah tidak disimpan permanen secara default.
                </span>
              </label>

              <button
                type="button"
                onClick={handleLaunchInterview}
                disabled={submittingStep}
                className="btn-primary w-full py-3 text-sm"
              >
                {submittingStep ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                <span>Mulai Wawancara Sekarang →</span>
              </button>
            </div>
          )}

          {/* Tips Card like Screen 4 */}
          <div className="enterprise-card p-5 space-y-2.5 bg-[#f8fbff]">
            <div className="text-xs font-bold text-[#0f172a]">Tips Sebelum Wawancara</div>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
              <span>Pelajari deskripsi pekerjaan dan kompetensi utama posisi.</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
              <span>Gunakan metode STAR (Situation, Task, Action, Result) saat menjawab.</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <ShieldCheck size={15} className="text-[#2563eb] shrink-0" />
              <span>Pastikan mikrofon aktif dan berada di ruangan yang kondusif.</span>
            </div>
          </div>
        </div>

        {/* Right Column: Live Dark Preview Stage like Mockup Screen 4 */}
        <div className="lg:col-span-6">
          <div className="rounded-3xl bg-[#0b1324] p-4 shadow-xl border border-slate-800">
            <div className="h-[390px] relative rounded-2xl overflow-hidden">
              <InterviewerAvatar3D status="idle" />
              <div className="absolute bottom-4 right-4 max-w-xs bg-white text-[#0f172a] px-4 py-3 rounded-2xl shadow-lg text-xs font-semibold">
                Halo {biodata.fullName?.split(' ')[0] || 'Kandidat'}, siap untuk memulai wawancara untuk posisi{' '}
                <span className="text-[#2563eb]">{selectedJob?.title || practiceRole}</span>?
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
