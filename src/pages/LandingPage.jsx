import React, { useEffect, useState } from 'react';
import {
  FileText,
  Mic,
  Check,
  Building2,
  Menu,
  X,
  ArrowRight,
} from 'lucide-react';
import { BrandLogo } from '../components/common/UIPrimitives';
import ThemeToggle from '../components/common/ThemeToggle';
import { api } from '../services/api/client';
import haptics from '../utils/haptics';

const CURRENT_YEAR = new Date().getFullYear();

const WORKFLOW_STEPS = [
  {
    code: '01',
    title: 'Pilih posisi terbuka',
    desc: 'Telusuri posisi yang sedang dibuka perusahaan lengkap dengan kualifikasi dan bahasa wawancara.',
  },
  {
    code: '02',
    title: 'Unggah CV & konfirmasi',
    desc: 'Unggah dokumen PDF atau DOCX untuk ekstraksi fakta otomatis sebagai bahan pembahasan wawancara.',
  },
  {
    code: '03',
    title: 'Ikuti wawancara AI 3D',
    desc: 'Jawab pertanyaan adaptif secara langsung menggunakan suara dengan dukungan kamera live.',
  },
  {
    code: '04',
    title: 'Pantau status & evaluasi HR',
    desc: 'Kandidat memantau status lamaran real-time; tim HR meninjau transkrip, skor, dan menentukan hasil seleksi.',
  },
];

const CAPABILITIES = [
  {
    title: 'Pemisahan fakta CV dan saran perbaikan',
    desc: 'Hasil ekstraksi PDF dan DOCX memisahkan informasi yang tertulis di dokumen dari rekomendasi penguatan profil.',
  },
  {
    title: 'Wawancara suara dengan pewawancara 3D',
    desc: 'Mendukung transkripsi suara langsung otomatis terkirim serta kamera live dalam Bahasa Indonesia maupun Bahasa Inggris.',
  },
  {
    title: 'Rubrik kompetensi terukur per jawaban',
    desc: 'Setiap jawaban dinilai pada aspek teknis, pemecahan masalah, pemahaman konsep, dan relevansi terhadap posisi.',
  },
  {
    title: 'Dashboard rekrutmen terpusat tim HR',
    desc: 'Kelola lowongan perusahaan, seleksi CV, respon hasil wawancara, ubah status lamaran, hingga ekspor laporan PDF.',
  },
];

export default function LandingPage({ onOpenAuth }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [companyMeta, setCompanyMeta] = useState({ hasCompany: false, companyName: null });

  useEffect(() => {
    let active = true;
    api
      .getAuthMeta()
      .then((meta) => {
        if (active && meta) setCompanyMeta(meta);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const openAuthWithHaptic = (mode, role) => {
    haptics.confirm();
    onOpenAuth(mode, role);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <a href="#konten-utama" className="skip-link">
        Langsung ke konten utama
      </a>

      <header className="sticky top-0 z-40 bg-[var(--bg-page)]/92 backdrop-blur-md border-b border-[var(--card-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#beranda" className="no-underline" aria-label="Beranda AI Recruitment">
            <BrandLogo />
          </a>

          <nav aria-label="Navigasi halaman" className="hidden md:flex items-center gap-2 text-sm font-medium">
            <a
              href="#alur"
              onClick={() => haptics.tap()}
              className="min-h-[44px] inline-flex items-center px-4 rounded-full text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)] no-underline transition-colors"
            >
              Alur Kerja
            </a>
            <a
              href="#kemampuan"
              onClick={() => haptics.tap()}
              className="min-h-[44px] inline-flex items-center px-4 rounded-full text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)] no-underline transition-colors"
            >
              Kemampuan
            </a>
            <a
              href="#peran"
              onClick={() => haptics.tap()}
              className="min-h-[44px] inline-flex items-center px-4 rounded-full text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)] no-underline transition-colors"
            >
              Untuk Kandidat &amp; HR
            </a>
          </nav>

          <div className="hidden sm:flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => openAuthWithHaptic('login', 'user')}
              className="btn-tonal"
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => openAuthWithHaptic('register', 'user')}
              className="btn-primary"
            >
              Buat Akun
            </button>
          </div>

          <div className="flex md:hidden items-center gap-1.5">
            <ThemeToggle className="sm:hidden" />
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setMobileMenuOpen((prev) => !prev);
              }}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              className="btn-tonal px-4"
            >
              {mobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
              <span>Menu</span>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[var(--card-border)] bg-[var(--md-surface-container)] px-4 py-4 space-y-3 sheet-surface">
            <nav aria-label="Navigasi seluler" className="flex flex-col space-y-1">
              <a
                href="#alur"
                onClick={() => {
                  haptics.tap();
                  setMobileMenuOpen(false);
                }}
                className="min-h-[48px] flex items-center px-4 rounded-full text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--state-hover)] no-underline"
              >
                Alur Kerja
              </a>
              <a
                href="#kemampuan"
                onClick={() => {
                  haptics.tap();
                  setMobileMenuOpen(false);
                }}
                className="min-h-[48px] flex items-center px-4 rounded-full text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--state-hover)] no-underline"
              >
                Kemampuan
              </a>
              <a
                href="#peran"
                onClick={() => {
                  haptics.tap();
                  setMobileMenuOpen(false);
                }}
                className="min-h-[48px] flex items-center px-4 rounded-full text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--state-hover)] no-underline"
              >
                Untuk Kandidat &amp; HR
              </a>
            </nav>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-[var(--card-border)]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthWithHaptic('login', 'user');
                }}
                className="btn-secondary w-full"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthWithHaptic('register', 'user');
                }}
                className="btn-primary w-full"
              >
                Buat Akun
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="konten-utama">
        <section id="beranda" className="py-12 sm:py-16 lg:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <h1 className="font-display text-[clamp(2.2rem,4.6vw,3.75rem)] font-semibold leading-[1.08] tracking-tight text-[var(--text-primary)] m-0">
                Portal Rekrutmen &amp; Wawancara AI {companyMeta.companyName ? companyMeta.companyName : 'Perusahaan'}.
              </h1>

              <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl m-0">
                Platform rekrutmen resmi satu perusahaan untuk mengelola lowongan terbuka, seleksi CV otomatis, wawancara AI 3D berbasis suara, serta pemantauan status lamaran secara langsung antara kandidat dan tim HR.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => openAuthWithHaptic('register', 'user')}
                  className="btn-primary px-7 py-3.5 text-sm sm:text-base"
                >
                  <span>Daftar sebagai Kandidat</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => openAuthWithHaptic('login', 'company')}
                  className="btn-tonal px-7 py-3.5 text-sm sm:text-base"
                >
                  <Building2 size={18} aria-hidden="true" />
                  <span>Masuk Portal HR</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="surface-card p-6 sm:p-7 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[var(--md-primary)]">
                      Lembar Evaluasi Terstruktur
                    </div>
                    <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] mt-0.5 m-0">
                      Ringkasan Modul Aktif
                    </h2>
                  </div>
                  <span className="font-mono-num text-xs font-semibold px-3 py-1 rounded-full bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]">
                    ID / EN
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-[var(--md-surface-container)] flex items-start gap-3.5">
                    <div
                      className="w-11 h-11 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <FileText size={20} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)]">
                        Ekstraksi CV PDF &amp; DOCX
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1 m-0 leading-relaxed">
                        Memetakan pengalaman, keahlian, dan kesenjangan kualifikasi langsung dari isi dokumen.
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[var(--md-surface-container)] flex items-start gap-3.5">
                    <div
                      className="w-11 h-11 rounded-2xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <Mic size={20} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)]">
                        Wawancara Adaptif 3D &amp; Suara
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-1 m-0 leading-relaxed">
                        Pertanyaan lanjutan mengikuti isi jawaban kandidat, lengkap dengan transkrip tersimpan.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] space-y-1.5">
                  <div className="text-xs font-semibold opacity-80">
                    Contoh pertanyaan lanjutan
                  </div>
                  <p className="text-sm leading-relaxed m-0">
                    &ldquo;Pada proyek yang tercantum di CV Anda, langkah konkret apa yang Anda ambil saat waktu muat halaman mulai melambat di bawah beban trafik tinggi?&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="alur" className="py-12 sm:py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-8 sm:mb-10">
              <h2 className="font-display text-[clamp(1.65rem,3vw,2.35rem)] font-semibold m-0">
                Empat tahap dari lowongan hingga keputusan evaluasi
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] mt-2.5 m-0 leading-relaxed">
                Seluruh berkas lamaran, hasil seleksi CV, dan transkrip wawancara saling terhubung dalam satu alur kerja.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {WORKFLOW_STEPS.map((step) => (
                <div
                  key={step.code}
                  className="surface-card p-6 space-y-3"
                >
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-mono-num text-xs font-semibold">
                    {step.code}
                  </span>
                  <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] m-0">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed m-0">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="kemampuan" className="py-12 sm:py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="font-display text-[clamp(1.65rem,3vw,2.35rem)] font-semibold leading-tight m-0">
                Dirancang agar keputusan rekrutmen bertumpu pada bukti jawaban.
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed m-0">
                Sistem membantu menyaring dokumen dan mencatat rubrik kompetensi secara konsisten, sementara keputusan akhir rekrutmen tetap berada sepenuhnya di tangan tim HR perusahaan.
              </p>
            </div>

            <div className="lg:col-span-7 surface-card divide-y divide-[var(--card-border)] px-6">
              {CAPABILITIES.map((item) => (
                <div key={item.title} className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4">
                  <h3 className="sm:col-span-5 text-sm sm:text-base font-semibold text-[var(--text-primary)] m-0">
                    {item.title}
                  </h3>
                  <p className="sm:col-span-7 text-sm text-[var(--text-secondary)] leading-relaxed m-0">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="peran" className="py-12 sm:py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="surface-card p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]">
                  Untuk Pencari Kerja
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold m-0">
                  Lamar posisi terbuka dan ikuti seleksi secara transparan.
                </h2>
                <ul className="space-y-3 p-0 m-0 list-none text-sm text-[var(--text-secondary)]">
                  {[
                    'Buat CV ATS-friendly dan periksa kecocokannya dengan posisi yang dibuka.',
                    'Lamar langsung ke lowongan resmi yang tersedia di perusahaan.',
                    'Ikuti wawancara AI 3D berbasis suara dengan kamera live secara praktis.',
                    'Pantau status lamaran dari Lamaran Terkirim hingga Diterima / Ditolak.',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <span className="w-5 h-5 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0 mt-0.5" aria-hidden="true">
                        <Check size={13} strokeWidth={2.5} />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => openAuthWithHaptic('register', 'user')}
                  className="btn-primary w-full sm:w-auto"
                >
                  Daftar sebagai Pencari Kerja
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8 rounded-[var(--shape-xl)] bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-surface-container-lowest)] text-[var(--text-primary)]">
                  Untuk Tim HR &amp; Perusahaan
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--md-on-secondary-container)] m-0">
                  Evaluasi pelamar lebih konsisten dari satu dashboard.
                </h2>
                <ul className="space-y-3 p-0 m-0 list-none text-sm opacity-90">
                  {[
                    'Publikasikan lowongan lengkap dengan bobot kompetensi wawancara.',
                    'Tinjau kecocokan CV pelamar berdasarkan fakta dokumen, bukan tebakan.',
                    'Baca transkrip wawancara, skor per pertanyaan, dan tambahkan catatan HR.',
                    'Bandingkan kandidat pada posisi yang sama lalu unduh laporan rekrutmen.',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <span className="w-5 h-5 rounded-full bg-[var(--md-surface-container-lowest)] text-[var(--md-primary)] flex items-center justify-center shrink-0 mt-0.5" aria-hidden="true">
                        <Check size={13} strokeWidth={2.5} />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => openAuthWithHaptic('login', 'company')}
                  className="btn-primary w-full sm:w-auto"
                >
                  Masuk Portal HR Perusahaan
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[var(--md-surface-container)] text-[var(--text-secondary)] py-8 border-t border-[var(--card-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
          <BrandLogo />
          <div className="flex flex-wrap items-center gap-5">
            <a href="#alur" className="min-h-[44px] inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] no-underline">
              Alur Kerja
            </a>
            <a href="#kemampuan" className="min-h-[44px] inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] no-underline">
              Kemampuan
            </a>
            <a href="#peran" className="min-h-[44px] inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] no-underline">
              Untuk Kandidat &amp; HR
            </a>
            <span>&copy; {CURRENT_YEAR} AI Recruitment</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
