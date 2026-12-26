import React, { useRef, useState } from 'react';
import { motion, AnimatePresence, useScroll, useTransform, useMotionValueEvent } from 'framer-motion';
import {
  Briefcase,
  FileSearch,
  Mic,
  ClipboardCheck,
  CheckCircle2,
  MapPin,
  Clock,
  FileDown,
  ShieldCheck,
} from 'lucide-react';

const STAGES = [
  {
    code: '01',
    title: 'Publikasi Lowongan & Lamaran',
    desc: 'Tim HR mempublikasikan posisi terbuka lengkap dengan kualifikasi & bobot rubrik. Kandidat melamar dan mengunggah CV (PDF/DOCX).',
    icon: Briefcase,
    badge: 'Portal Lowongan',
  },
  {
    code: '02',
    title: 'Ekstraksi & Seleksi CV Otomatis',
    desc: 'AI memetakan pengalaman kerja, keahlian teknis, dan kesenjangan kualifikasi langsung dari isi dokumen sebagai acuan wawancara.',
    icon: FileSearch,
    badge: 'ATS Screening',
  },
  {
    code: '03',
    title: 'Wawancara Adaptif 3D & Suara',
    desc: 'Pewawancara AI 3D mengajukan pertanyaan lanjutan sesuai jawaban kandidat secara real-time lengkap dengan transkrip suara dan deteksi wajah.',
    icon: Mic,
    badge: 'Live AI Interview',
  },
  {
    code: '04',
    title: 'Evaluasi Terstruktur & Pemantauan Status',
    desc: 'Tim HR meninjau lembar evaluasi, membandingkan kandidat, dan mengunduh laporan PDF, sementara kandidat memantau status lamaran secara langsung.',
    icon: ClipboardCheck,
    badge: 'HR Decision & Status',
  },
];

function StageMockup({ code }) {
  if (code === '01') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Lowongan Aktif · PT Teknologi Nusantara
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            Dibuka
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-2.5">
          <div className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Backend Developer
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1">
              <MapPin size={13} aria-hidden="true" /> Bandung / Remote
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock size={13} aria-hidden="true" /> Full-time
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {['Node.js', 'Express', 'PostgreSQL', 'REST API'].map((s) => (
              <span
                key={s}
                className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-primary)]"
              >
                {s}
              </span>
            ))}
          </div>
        </div>
        <div className="p-3.5 rounded-xl border-2 border-dashed border-blue-500/40 bg-blue-50/60 dark:bg-blue-500/10 flex items-center justify-between text-xs">
          <span className="font-semibold text-blue-700 dark:text-blue-300">
            CV-Kandidat.pdf · Siap Diunggah
          </span>
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        </div>
      </div>
    );
  }

  if (code === '02') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Hasil Analisis CV Otomatis
          </span>
          <span className="tabular-nums text-sm font-bold text-[var(--text-primary)]">
            82<span className="text-xs font-normal text-[var(--text-muted)]">/100</span>
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-[var(--md-surface-container-highest)] overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: '82%' }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className="h-full rounded-full bg-blue-600"
          />
        </div>
        <div className="space-y-2.5">
          <div className="p-3.5 rounded-xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
              Keahlian Cocok
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['Node.js', 'PostgreSQL', 'REST API', 'Git'].map((s) => (
                <span
                  key={s}
                  className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
              Perlu Dikonfirmasi di Wawancara
            </div>
            <p className="text-xs text-[var(--text-secondary)] m-0">
              Pengalaman optimasi caching &amp; penanganan beban trafik tinggi belum tercantum rinci.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (code === '03') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Sesi Wawancara Berlangsung
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-700 dark:text-blue-300">
            <ShieldCheck size={12} aria-hidden="true" /> Fokus 96%
          </span>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
          <div className="flex items-center justify-between text-[11px] text-blue-300 font-semibold">
            <span>PEWAWANCARA AI 3D · PERTANYAAN 3/7</span>
            <span>04:12</span>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed text-white/90 m-0">
            “Bagaimana cara Anda menangani query PostgreSQL yang lambat saat tabel transaksi sudah mencapai jutaan baris?”
          </p>
          <div className="flex items-center gap-1 h-5 pt-1">
            {[0.4, 0.85, 0.6, 1, 0.5, 0.9, 0.7, 0.4, 0.75].map((h, i) => (
              <motion.span
                key={i}
                animate={{ scaleY: [0.25, h, 0.3] }}
                transition={{ duration: 0.75 + (i % 3) * 0.2, repeat: Infinity, delay: i * 0.05 }}
                className="w-1 h-full rounded-full bg-blue-400 origin-center"
              />
            ))}
            <span className="text-[11px] text-white/60 ml-2">Merekam suara kandidat...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
          Lembar Evaluasi &amp; Status Lamaran
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)]">
          <FileDown size={13} aria-hidden="true" /> PDF Siap
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2.5 text-center">
        {[
          { lbl: 'Teknis', val: 86 },
          { lbl: 'Solusi', val: 82 },
          { lbl: 'Integritas', val: 96 },
        ].map((item) => (
          <div
            key={item.lbl}
            className="p-3 rounded-xl bg-[var(--md-surface-container)] border border-[var(--card-border)]"
          >
            <div className="tabular-nums text-lg font-bold text-[var(--text-primary)]">{item.val}</div>
            <div className="text-[11px] text-[var(--text-muted)]">{item.lbl}</div>
          </div>
        ))}
      </div>
      <div className="p-3.5 rounded-xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--text-primary)]">Status Terkini Kandidat</span>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-600/15 text-blue-700 dark:text-blue-300">
            Seleksi Lanjutan
          </span>
        </div>
        <p className="text-[11px] text-[var(--text-secondary)] m-0">
          Undangan wawancara HR &amp; User telah terkirim otomatis ke email kandidat.
        </p>
      </div>
    </div>
  );
}

export default function LandingScrollyWorkflow() {
  const containerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 55%', 'end 55%'],
  });

  const lineScaleY = useTransform(scrollYProgress, [0, 1], [0, 1]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const idx = Math.min(STAGES.length - 1, Math.max(0, Math.floor(latest * STAGES.length)));
    setActiveIndex(idx);
  });

  return (
    <section id="alur" className="py-16 sm:py-24 bg-[var(--md-surface-container)]/50 border-y border-[var(--card-border)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="max-w-2xl space-y-3.5">
          <div className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
            Alur Kerja Terpadu
          </div>
          <h2 className="font-display text-2xl sm:text-4xl font-bold leading-[1.16] tracking-[-0.02em] text-[var(--text-primary)] m-0">
            Dari publikasi lowongan hingga keputusan HR dalam 4 tahap terukur.
          </h2>
          <p className="text-[15px] sm:text-base text-[var(--text-secondary)] leading-[1.7] max-w-[60ch] m-0">
            Gulir ke bawah untuk melihat bagaimana setiap tahap seleksi terhubung otomatis antara kandidat dan tim HR.
          </p>
        </div>

        {/* Desktop Sticky Split-Screen */}
        <div ref={containerRef} className="hidden lg:grid lg:grid-cols-12 gap-12 items-start">
          {/* Left Scrollable Timeline */}
          <div className="lg:col-span-6 relative pl-10 space-y-16 py-4">
            {/* Background track line */}
            <div
              aria-hidden="true"
              className="absolute left-3.5 top-3 bottom-3 w-[2px] bg-[var(--card-border)]"
            />
            {/* Dynamic scroll-filled progress line */}
            <motion.div
              aria-hidden="true"
              style={{ scaleY: lineScaleY }}
              className="absolute left-3.5 top-3 bottom-3 w-[2px] origin-top bg-blue-600"
            />

            {STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isActive = activeIndex === idx;
              return (
                <div
                  key={stage.code}
                  onClick={() => setActiveIndex(idx)}
                  className={`relative p-6 rounded-2xl border transition-all duration-300 cursor-pointer ${
                    isActive
                      ? 'bg-[var(--card-bg)] border-blue-500/50 shadow-[var(--card-shadow-elevated)]'
                      : 'bg-[var(--card-bg)]/50 border-[var(--card-border)] opacity-70 hover:opacity-100'
                  }`}
                >
                  {/* Timeline node dot */}
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[34px] top-7 w-4 h-4 rounded-full border-2 transition-colors ${
                      isActive
                        ? 'bg-blue-600 border-blue-200 dark:border-blue-900 scale-110'
                        : 'bg-[var(--card-bg)] border-[var(--card-border)]'
                    }`}
                  />

                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400">
                      <span>TAHAP {stage.code}</span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="font-medium text-[var(--text-secondary)]">{stage.badge}</span>
                    </span>
                    <Icon
                      size={18}
                      className={isActive ? 'text-blue-600 dark:text-blue-400' : 'text-[var(--text-muted)]'}
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="font-display text-[17px] sm:text-lg font-semibold leading-snug text-[var(--text-primary)] m-0">
                    {stage.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-[1.7] mt-2 mb-0">
                    {stage.desc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Right Sticky Dynamic Preview Panel */}
          <div className="lg:col-span-6 sticky top-24">
            <div className="surface-card p-6 sm:p-8 shadow-[var(--card-shadow-elevated)] border border-[var(--card-border)] space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--card-border)]">
                <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">
                  Pratinjau Interaktif · Tahap {STAGES[activeIndex].code}
                </span>
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {STAGES.map((st, i) => (
                    <span
                      key={st.code}
                      className={`h-1.5 rounded-full transition-all ${
                        i === activeIndex ? 'w-6 bg-blue-600' : 'w-1.5 bg-[var(--card-border)]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={STAGES[activeIndex].code}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                >
                  <StageMockup code={STAGES[activeIndex].code} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Mobile / Tablet Stacked Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:hidden">
          {STAGES.map((stage) => {
            const Icon = stage.icon;
            return (
              <motion.article
                key={stage.code}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.45 }}
                className="surface-card p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                    TAHAP {stage.code} · {stage.badge}
                  </span>
                  <Icon size={18} className="text-blue-600 dark:text-blue-400" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] m-0">
                    {stage.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed mt-1.5 mb-0">
                    {stage.desc}
                  </p>
                </div>
                <div className="pt-2 border-t border-[var(--card-border)]">
                  <StageMockup code={stage.code} />
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
