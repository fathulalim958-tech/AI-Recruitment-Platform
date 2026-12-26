import React from 'react';
import { motion } from 'framer-motion';
import {
  FileText,
  Mic,
  BarChart3,
  ShieldCheck,
  Users,
  FileDown,
} from 'lucide-react';

const BENTO_ITEMS = [
  {
    title: 'Ekstraksi & Analisis CV Cerdas (PDF/DOCX)',
    desc: 'Memisahkan fakta dokumen dari interpretasi AI secara konsisten menggunakan rubrik bobot tetap sehingga hasil skor dapat diandalkan.',
    icon: FileText,
    span: 'md:col-span-2',
    accent: 'text-blue-600 dark:text-blue-400 bg-blue-500/12',
  },
  {
    title: 'Pewawancara AI 3D & Suara Alami',
    desc: 'Mendukung suara neural Bahasa Indonesia & Inggris, transkripsi real-time, serta pertanyaan adaptif berbasis jawaban.',
    icon: Mic,
    span: 'md:col-span-1',
    accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12',
  },
  {
    title: 'Deteksi Wajah & Integritas',
    desc: 'Memantau kehadiran wajah dengan MediaPipe AI, multi-wajah, dan perpindahan tab untuk menjaga objektivitas sesi.',
    icon: ShieldCheck,
    span: 'md:col-span-1',
    accent: 'text-amber-600 dark:text-amber-400 bg-amber-500/12',
  },
  {
    title: 'Perbandingan Kandidat Head-to-Head',
    desc: 'Bandingkan 2–5 kandidat pada posisi yang sama lewat Radar Chart, Grouped Bar Chart, matriks skor berbobot, dan AI Comparative Insights.',
    icon: Users,
    span: 'md:col-span-2',
    accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/12',
  },
  {
    title: 'Rubrik Kompetensi Terukur Per Posisi',
    desc: 'Tim HR bebas mengatur bobot penilaian teknis, konsep, relevansi, pemecahan masalah, komunikasi, dan integritas.',
    icon: BarChart3,
    span: 'md:col-span-2',
    accent: 'text-sky-600 dark:text-sky-400 bg-sky-500/12',
  },
  {
    title: 'Ekspor Laporan PDF & Buat CV ATS',
    desc: 'Unduh laporan hasil wawancara maupun perbandingan kandidat dalam format PDF rapi, serta fitur Buat CV ATS untuk kandidat.',
    icon: FileDown,
    span: 'md:col-span-1',
    accent: 'text-rose-600 dark:text-rose-400 bg-rose-500/12',
  },
];

function SpotlightCard({ item, index }) {
  const Icon = item.icon;

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.45, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={handleMouseMove}
      className={`group relative overflow-hidden rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] p-6 transition-colors hover:border-blue-500/40 ${item.span}`}
    >
      {/* Spotlight hover effect */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{
          background:
            'radial-gradient(360px circle at var(--mx, 50%) var(--my, 50%), rgba(37, 99, 235, 0.12), transparent 65%)',
        }}
      />

      <div className="relative space-y-4">
        <div
          className={`w-11 h-11 rounded-xl flex items-center justify-center ${item.accent}`}
          aria-hidden="true"
        >
          <Icon size={21} />
        </div>
        <div className="space-y-2">
          <h3 className="font-display text-[17px] sm:text-lg font-semibold leading-snug text-[var(--text-primary)] m-0">
            {item.title}
          </h3>
          <p className="text-sm text-[var(--text-secondary)] leading-[1.7] m-0">
            {item.desc}
          </p>
        </div>
      </div>
    </motion.article>
  );
}

export default function LandingCapabilitiesBento() {
  return (
    <section id="kemampuan" className="py-16 sm:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="max-w-2xl space-y-3.5">
          <div className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
            Kemampuan Utama
          </div>
          <h2 className="font-display text-2xl sm:text-4xl font-bold leading-[1.16] tracking-[-0.02em] text-[var(--text-primary)] m-0">
            Dirancang untuk seleksi yang objektif, cepat, dan transparan.
          </h2>
          <p className="text-[15px] sm:text-base text-[var(--text-secondary)] leading-[1.7] max-w-[60ch] m-0">
            Seluruh komponen bekerja saling terintegrasi untuk membantu kandidat mempersiapkan diri dan memudahkan tim HR mengambil keputusan berbasis bukti.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {BENTO_ITEMS.map((item, idx) => (
            <SpotlightCard key={item.title} item={item} index={idx} />
          ))}
        </div>
      </div>
    </section>
  );
}
