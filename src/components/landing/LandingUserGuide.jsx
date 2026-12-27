import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User,
  Building2,
  UserPlus,
  FileText,
  FileSearch,
  Video,
  ClipboardCheck,
  Briefcase,
  Users,
  GitCompareArrows,
  BarChart3,
  Lightbulb,
  BookOpen,
} from 'lucide-react';
import haptics from '../../utils/haptics';

const GUIDE_TABS = {
  candidate: {
    id: 'candidate',
    label: 'Panduan Kandidat',
    icon: User,
    steps: [
      {
        num: '01',
        title: 'Daftar / Masuk Akun',
        desc: 'Klik Daftar sebagai Kandidat atau Masuk untuk mengakses dashboard pribadi Anda.',
        icon: UserPlus,
      },
      {
        num: '02',
        title: 'Lengkapi Profil & Buat CV',
        desc: 'Isi biodata di Profil & Pengaturan atau susun CV ramah ATS di menu Buat CV lalu unduh PDF.',
        icon: FileText,
      },
      {
        num: '03',
        title: 'Analisis CV dengan AI',
        desc: 'Unggah CV (PDF/DOCX, maks. 5 MB) di menu Analisis CV untuk melihat skor kecocokan dan Radar Chart 6 indikator kompetensi.',
        icon: FileSearch,
      },
      {
        num: '04',
        title: 'Lamar & Wawancara AI 3D',
        desc: 'Pilih lowongan aktif, unggah CV wajib, izinkan kamera (wajib aktif) & mikrofon, lalu jawab 5 pertanyaan adaptif dengan suara.',
        icon: Video,
      },
      {
        num: '05',
        title: 'Pantau Status & Evaluasi',
        desc: 'Cek progres lamaran di Lamaran Saya, baca transkrip & evaluasi lengkap di Riwayat Wawancara, serta detail undangan lanjutan.',
        icon: ClipboardCheck,
      },
    ],
  },
  hr: {
    id: 'hr',
    label: 'Panduan Tim HR',
    icon: Building2,
    steps: [
      {
        num: '01',
        title: 'Masuk Portal HR',
        desc: 'Klik Masuk Portal HR dan lengkapi identitas perusahaan Anda di menu Profil & Pengaturan.',
        icon: Building2,
      },
      {
        num: '02',
        title: 'Buat Lowongan Kerja',
        desc: 'Tambahkan lowongan di menu Lowongan Kerja, atur kualifikasi, bahasa wawancara, dan bobot penilaian.',
        icon: Briefcase,
      },
      {
        num: '03',
        title: 'Tinjau Daftar Pelamar',
        desc: 'Lihat Skor Total, pratinjau CV, hasil deteksi wajah & pengurangan pelanggaran, transkrip, serta perbarui status (satuan/massal).',
        icon: Users,
      },
      {
        num: '04',
        title: 'Bandingkan Kandidat',
        desc: 'Pilih 2–5 kandidat pada posisi sama di Perbandingan Kandidat untuk melihat Radar/Bar Chart, matriks skor, dan Rekomendasi AI.',
        icon: GitCompareArrows,
      },
      {
        num: '05',
        title: 'Cetak Laporan Rekrutmen',
        desc: 'Pantau jumlah pelamar & wawancara selesai per lowongan di Laporan Rekrutmen, buka drawer kandidat, lalu klik Ekspor PDF.',
        icon: BarChart3,
      },
    ],
  },
};

export default function LandingUserGuide() {
  const [activeTab, setActiveTab] = useState('candidate');
  const current = GUIDE_TABS[activeTab];

  return (
    <section
      id="panduan"
      className="py-16 sm:py-24 bg-slate-50/70 dark:bg-slate-900/40 border-y border-[var(--card-border)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Heading */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="text-center max-w-2xl mx-auto space-y-3"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-blue-700 dark:text-blue-300 text-xs font-semibold">
            <BookOpen size={14} aria-hidden="true" />
            <span>Panduan Penggunaan</span>
          </div>
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-[var(--text-primary)] m-0">
            Langkah Mudah Menggunakan AI Recruitment
          </h2>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-[1.7] max-w-[58ch] mx-auto m-0">
            Ikuti panduan ringkas berikut sesuai peran Anda untuk memulai proses analisis CV, wawancara AI 3D, hingga evaluasi pelamar.
          </p>
        </motion.div>

        {/* Tab Switcher with Framer Motion layoutId */}
        <div className="flex justify-center">
          <div
            role="tablist"
            aria-label="Pilih panduan penggunaan"
            className="inline-flex items-center p-1.5 rounded-full bg-[var(--card-bg)] border border-[var(--card-border)] shadow-sm gap-1"
          >
            {Object.values(GUIDE_TABS).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    haptics.tap();
                    setActiveTab(tab.id);
                  }}
                  className={`relative px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border-0 bg-transparent cursor-pointer transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="guide-tab-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-blue-600 shadow-sm"
                    />
                  )}
                  <Icon size={15} className="relative z-10" aria-hidden="true" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Steps Grid */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4"
          >
            {current.steps.map((step) => {
              const StepIcon = step.icon;
              return (
                <article
                  key={step.num}
                  className="rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] p-5 flex flex-col gap-3.5 hover:border-blue-500/40 hover:shadow-md transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <StepIcon size={19} aria-hidden="true" />
                    </span>
                    <span className="font-mono-num text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--md-surface-container)] text-[var(--text-muted)]">
                      {step.num}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-sm sm:text-[15px] font-semibold text-[var(--text-primary)] m-0 leading-snug">
                      {step.title}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] m-0 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </article>
              );
            })}
          </motion.div>
        </AnimatePresence>

        {/* Compact Tips Box */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.4 }}
          className="rounded-2xl bg-blue-50/75 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-500/25 p-5 flex flex-col sm:flex-row items-start gap-4"
        >
          <span className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Lightbulb size={18} aria-hidden="true" />
          </span>
          <div className="space-y-1.5 min-w-0">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] m-0">
              Tips Penting Sebelum Memulai
            </h3>
            <ul className="m-0 pl-4 space-y-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed list-disc">
              <li>
                Gunakan file CV berformat <strong className="text-[var(--text-primary)]">PDF atau DOCX berbasis teks</strong> (maks. 5 MB) agar dapat dibaca dengan akurat oleh AI.
              </li>
              <li>
                Saat sesi wawancara AI, pastikan <strong className="text-[var(--text-primary)]">pencahayaan cukup</strong>, <strong className="text-[var(--text-primary)]">wajah tetap di tengah kamera</strong>, dan <strong className="text-[var(--text-primary)]">hindari berpindah tab</strong> agar terhindar dari pengurangan poin (<span className="font-medium">Wajah hilang -4</span>, <span className="font-medium">Multi-wajah -10</span>, <span className="font-medium">Pindah tab -8</span>).
              </li>
            </ul>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
