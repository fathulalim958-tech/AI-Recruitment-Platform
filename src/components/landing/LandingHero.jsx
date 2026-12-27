import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  FileText,
  Mic,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import haptics from '../../utils/haptics';

const PREVIEW_COPY = {
  id: {
    eyebrow: 'Lembar Evaluasi Terstruktur',
    title: 'Ringkasan Modul Aktif',
    cvTitle: 'Ekstraksi CV PDF & DOCX',
    cvDesc: 'Memetakan pengalaman, keahlian, dan kesenjangan kualifikasi langsung dari isi dokumen.',
    cvTags: ['Pengalaman', 'Keahlian Teknis', 'Gap Kualifikasi'],
    voiceTitle: 'Wawancara Adaptif 3D & Suara',
    voiceDesc: 'Pertanyaan lanjutan mengikuti jawaban kandidat secara real-time lengkap dengan transkrip.',
    voiceBadge: 'Aktif · Siap Merekam',
    qLabel: 'Contoh pertanyaan lanjutan',
    question:
      '“Pada proyek yang tercantum di CV Anda, langkah konkret apa yang Anda ambil saat waktu muat halaman mulai melambat di bawah beban trafik tinggi?”',
  },
  en: {
    eyebrow: 'Structured Evaluation Sheet',
    title: 'Active Module Summary',
    cvTitle: 'PDF & DOCX CV Extraction',
    cvDesc: 'Maps experience, technical skills, and qualification gaps directly from the uploaded resume.',
    cvTags: ['Experience', 'Technical Skills', 'Skill Gaps'],
    voiceTitle: '3D Adaptive Voice Interview',
    voiceDesc: 'Follow-up questions adapt to candidate answers in real time with saved transcripts.',
    voiceBadge: 'Active · Ready to Listen',
    qLabel: 'Sample follow-up question',
    question:
      '“In the project listed on your CV, what concrete steps did you take when page load latency began rising under heavy traffic?”',
  },
};

const WAVE_BARS = [0.4, 0.9, 0.55, 1, 0.7, 0.45, 0.85, 0.6, 0.95, 0.5, 0.75, 0.35];

function TypewriterText({ text }) {
  const [displayed, setDisplayed] = useState('');

  useEffect(() => {
    setDisplayed('');
    let idx = 0;
    const timer = setInterval(() => {
      idx += 2;
      if (idx >= text.length) {
        setDisplayed(text);
        clearInterval(timer);
      } else {
        setDisplayed(text.slice(0, idx));
      }
    }, 24);
    return () => clearInterval(timer);
  }, [text]);

  return (
    <p className="text-[13.5px] leading-[1.7] m-0 min-h-[4.6rem]">
      {displayed}
      <motion.span
        animate={{ opacity: [1, 0, 1] }}
        transition={{ duration: 0.9, repeat: Infinity }}
        className="inline-block w-[2px] h-[1em] bg-current ml-0.5 align-middle"
        aria-hidden="true"
      />
    </p>
  );
}

export default function LandingHero({ companyName, onOpenAuth }) {
  const [lang, setLang] = useState('id');
  const copy = PREVIEW_COPY[lang];

  // Cursor-following ambient glow with zero React re-renders
  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);
  const glowX = useSpring(mouseX, { stiffness: 90, damping: 24 });
  const glowY = useSpring(mouseY, { stiffness: 90, damping: 24 });

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left - 240);
    mouseY.set(e.clientY - rect.top - 240);
  };

  const openAuthWithHaptic = (mode, role) => {
    haptics.confirm();
    onOpenAuth(mode, role);
  };

  return (
    <section
      id="beranda"
      onMouseMove={handleMouseMove}
      className="relative overflow-hidden py-14 sm:py-20 lg:py-24"
    >
      {/* Subtle architectural grid background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.45] dark:opacity-[0.22]"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--card-border) 1px, transparent 1px), linear-gradient(to bottom, var(--card-border) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse 80% 70% at 50% 40%, #000 55%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 40%, #000 55%, transparent 100%)',
        }}
      />

      {/* Cursor-following soft ambient glow */}
      <motion.div
        aria-hidden="true"
        style={{ x: glowX, y: glowY }}
        className="pointer-events-none hidden md:block absolute top-0 left-0 w-[480px] h-[480px] rounded-full bg-blue-500/15 dark:bg-blue-500/20 blur-[90px]"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Column: Value Proposition & CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-7 space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-blue-700 dark:text-blue-300 text-xs font-semibold">
            <Sparkles size={14} aria-hidden="true" />
            <span>Platform Rekrutmen · AI Interview &amp; CV Analysis</span>
          </div>

          <h1 className="font-display text-[clamp(2.1rem,4.3vw,3.5rem)] font-bold leading-[1.12] tracking-[-0.025em] text-[var(--text-primary)] m-0">
            <span className="text-blue-600 dark:text-blue-400">AI Interview</span> &amp;{' '}
            <span className="text-blue-600 dark:text-blue-400">CV Analysis</span> Cerdas untuk Rekrutmen Modern.
          </h1>

          <p className="text-[15.5px] sm:text-[17px] text-[var(--text-secondary)] leading-[1.75] max-w-[58ch] m-0">
            Rasakan pengalaman seleksi generasi baru melalui{' '}
            <strong className="font-semibold text-[var(--text-primary)]">
              Wawancara Interaktif Karakter AI 3D
            </strong>{' '}
            berbasis suara secara real-time yang dipadukan dengan{' '}
            <strong className="font-semibold text-[var(--text-primary)]">
              AI CV Analyzer
            </strong>{' '}
            (PDF/DOCX) untuk mengevaluasi kecocokan kandidat secara objektif, adaptif, dan mendalam.
          </p>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => openAuthWithHaptic('register', 'user')}
              className="btn-primary px-7 py-3.5 text-sm sm:text-base shadow-md shadow-blue-600/20"
            >
              <span>Daftar sebagai Kandidat</span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => openAuthWithHaptic('login', 'company')}
              className="btn-secondary px-7 py-3.5 text-sm sm:text-base"
            >
              <Building2 size={18} aria-hidden="true" />
              <span>Masuk Portal HR</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Ekstraksi CV PDF &amp; DOCX
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Pewawancara AI 3D &amp; Suara
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-blue-600 dark:text-blue-400" aria-hidden="true" />
              Deteksi Wajah &amp; Integritas
            </span>
          </div>
        </motion.div>

        {/* Right Column: Interactive Active Module Preview Card */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-5"
        >
          <div className="surface-card p-6 sm:p-7 space-y-5 shadow-[var(--card-shadow-elevated)] border border-[var(--card-border)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {copy.eyebrow}
                </div>
                <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] mt-0.5 m-0">
                  {copy.title}
                </h2>
              </div>

              {/* Interactive ID / EN Language Switcher */}
              <div
                role="group"
                aria-label="Pilih bahasa pratinjau"
                className="inline-flex items-center p-0.5 rounded-full bg-[var(--md-surface-container)] border border-[var(--card-border)] shrink-0"
              >
                {['id', 'en'].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setLang(code);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase transition-colors border-0 cursor-pointer ${
                      lang === code
                        ? 'bg-blue-600 text-white'
                        : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={lang}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="space-y-3.5"
              >
                {/* Widget 1: CV Extraction with animated scanning bar */}
                <div className="relative overflow-hidden p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-2.5">
                  <motion.div
                    aria-hidden="true"
                    initial={{ x: '-100%' }}
                    animate={{ x: '220%' }}
                    transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut', repeatDelay: 0.8 }}
                    className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-blue-500/15 to-transparent"
                  />
                  <div className="relative flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded-xl bg-blue-600/12 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <FileText size={19} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)]">
                        {copy.cvTitle}
                      </div>
                      <p className="text-[13px] text-[var(--text-secondary)] mt-1 m-0 leading-[1.6]">
                        {copy.cvDesc}
                      </p>
                    </div>
                  </div>
                  <div className="relative flex flex-wrap gap-1.5 pl-[52px]">
                    {copy.cvTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-secondary)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Widget 2: Adaptive 3D Voice Interview with live audio waveform */}
                <div className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-3">
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <Mic size={19} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="text-sm font-semibold text-[var(--text-primary)]">
                          {copy.voiceTitle}
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          {copy.voiceBadge}
                        </span>
                      </div>
                      <p className="text-[13px] text-[var(--text-secondary)] mt-1 m-0 leading-[1.6]">
                        {copy.voiceDesc}
                      </p>
                    </div>
                  </div>

                  {/* Animated Audio Waveform */}
                  <div
                    aria-hidden="true"
                    className="flex items-center gap-1 h-7 pl-[52px]"
                  >
                    {WAVE_BARS.map((peak, idx) => (
                      <motion.span
                        key={idx}
                        animate={{
                          scaleY: [0.3, peak, 0.35],
                        }}
                        transition={{
                          duration: 0.9 + (idx % 4) * 0.18,
                          repeat: Infinity,
                          delay: idx * 0.06,
                          ease: 'easeInOut',
                        }}
                        className="w-1.5 h-full rounded-full bg-blue-600/75 dark:bg-blue-400/80 origin-center"
                      />
                    ))}
                  </div>
                </div>

                {/* Widget 3: Follow-up Question with typewriter effect */}
                <div className="p-4 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] space-y-1.5">
                  <div className="text-xs font-semibold opacity-80">
                    {copy.qLabel}
                  </div>
                  <TypewriterText text={copy.question} />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
