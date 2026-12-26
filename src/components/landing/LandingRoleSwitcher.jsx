import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, UserCheck, Building2, ArrowRight } from 'lucide-react';
import haptics from '../../utils/haptics';

const ROLES = {
  user: {
    id: 'user',
    tabLabel: 'Pengalaman Kandidat',
    icon: UserCheck,
    eyebrow: 'Portal Kandidat',
    title: 'Lamar posisi terbuka dengan persiapan CV dan wawancara AI yang nyaman.',
    desc: 'Dari pembuatan CV berformat ATS hingga sesi wawancara suara interaktif, seluruh progres lamaran dapat dipantau transparan dari satu akun.',
    points: [
      'Buat CV format ATS klasik siap ekspor ke PDF langsung dari browser.',
      'Analisis kecocokan CV (PDF/DOCX) dengan skor konsisten dan saran perbaikan.',
      'Wawancara AI 3D full-screen berbasis suara dengan pilihan Bahasa ID / EN.',
      'Pantau status lamaran secara real-time beserta riwayat dan laporan evaluasi PDF.',
    ],
    ctaLabel: 'Daftar sebagai Kandidat',
    ctaMode: 'register',
    ctaRole: 'user',
    previewTitle: 'Ringkasan Progres Kandidat',
    stats: [
      { label: 'Lamaran Aktif', value: '2' },
      { label: 'Skor CV Tertinggi', value: '82%' },
      { label: 'Status Terbaru', value: 'Lanjutan' },
    ],
  },
  company: {
    id: 'company',
    tabLabel: 'Ruang Kerja Tim HR',
    icon: Building2,
    eyebrow: 'Portal Perusahaan',
    title: 'Kelola seluruh pipeline rekrutmen berbasis bukti wawancara dalam satu layar.',
    desc: 'Percepat penyaringan pelamar tanpa mengorbankan objektivitas. Semua skor rubrik, transkrip Q&A, hasil deteksi wajah, dan jadwal wawancara tersusun rapi.',
    points: [
      'Kelola lowongan kerja lengkap dengan bobot rubrik penilaian kustom per posisi.',
      'Filter & tinjau seluruh pelamar terintegrasi dengan pratinjau dokumen CV.',
      'Bandingkan 2–5 kandidat dengan Radar Chart, Grouped Bar Chart & AI Insights.',
      'Perbarui status lamaran & kirim jadwal wawancara lanjutan otomatis via email.',
    ],
    ctaLabel: 'Masuk Portal HR',
    ctaMode: 'login',
    ctaRole: 'company',
    previewTitle: 'Ringkasan Pipeline Rekrutmen',
    stats: [
      { label: 'Lowongan Aktif', value: '4' },
      { label: 'Sesi Selesai', value: '18' },
      { label: 'Siap Ditinjau', value: '7' },
    ],
  },
};

export default function LandingRoleSwitcher({ onOpenAuth }) {
  const [activeRole, setActiveRole] = useState('user');
  const current = ROLES[activeRole];

  return (
    <section id="peran" className="py-16 sm:py-24 bg-[var(--md-surface-container)]/50 border-t border-[var(--card-border)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-xl space-y-3.5">
            <div className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
              Untuk Kandidat &amp; Tim HR
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-bold leading-[1.16] tracking-[-0.02em] text-[var(--text-primary)] m-0">
              Dua ruang kerja terpisah, satu proses yang sinkron.
            </h2>
          </div>

          {/* Role Switcher Tabs with Framer Motion layoutId */}
          <div
            role="tablist"
            aria-label="Pilih sudut pandang pengguna"
            className="inline-flex p-1 rounded-full bg-[var(--card-bg)] border border-[var(--card-border)] shadow-sm self-start md:self-auto"
          >
            {Object.values(ROLES).map((role) => {
              const Icon = role.icon;
              const isActive = activeRole === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    haptics.tap();
                    setActiveRole(role.id);
                  }}
                  className={`relative px-4 sm:px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border-0 bg-transparent cursor-pointer transition-colors ${
                    isActive ? 'text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="landing-role-indicator"
                      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                      className="absolute inset-0 rounded-full bg-blue-600"
                    />
                  )}
                  <Icon size={15} className="relative z-10" aria-hidden="true" />
                  <span className="relative z-10">{role.tabLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeRole}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="surface-card p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-[var(--card-shadow-elevated)]"
          >
            <div className="lg:col-span-7 space-y-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                {current.eyebrow}
              </div>
              <h3 className="font-display text-xl sm:text-[26px] font-bold tracking-[-0.015em] text-[var(--text-primary)] m-0 leading-[1.25]">
                {current.title}
              </h3>
              <p className="text-[15px] text-[var(--text-secondary)] leading-[1.7] max-w-[58ch] m-0">
                {current.desc}
              </p>

              <ul className="space-y-3 m-0 p-0 list-none pt-1">
                {current.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-3 text-sm text-[var(--text-primary)]">
                    <span className="w-5 h-5 rounded-full bg-blue-600/12 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Check size={12} strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span className="leading-[1.65]">{pt}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    haptics.confirm();
                    onOpenAuth(current.ctaMode, current.ctaRole);
                  }}
                  className="btn-primary px-6 py-3 text-sm"
                >
                  <span>{current.ctaLabel}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="p-5 sm:p-6 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-4">
                <div className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wide">
                  {current.previewTitle}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {current.stats.map((st) => (
                    <div
                      key={st.label}
                      className="p-3 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] text-center"
                    >
                      <div className="tabular-nums text-lg font-bold text-blue-600 dark:text-blue-400">
                        {st.value}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-tight">
                        {st.label}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  {[86, 72, 92].map((w, i) => (
                    <div key={i} className="space-y-1">
                      <div className="h-2 rounded-full bg-[var(--md-surface-container-highest)] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${w}%` }}
                          transition={{ duration: 0.55, delay: i * 0.08 }}
                          className="h-full rounded-full bg-blue-600"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
