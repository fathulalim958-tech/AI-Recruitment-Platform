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

const WORKFLOW_STEPS = [
  {
    code: '01',
    title: 'Pilih lowongan aktif',
    desc: 'Telusuri posisi yang dibuka perusahaan terdaftar lengkap dengan kualifikasi dan bahasa wawancara.',
  },
  {
    code: '02',
    title: 'Lengkapi profil atau unggah CV',
    desc: 'Unggah dokumen PDF atau DOCX untuk ekstraksi fakta otomatis, lalu verifikasi data sebelum dikirim.',
  },
  {
    code: '03',
    title: 'Ikuti wawancara adaptif',
    desc: 'Jawab pertanyaan berbasis kompetensi melalui suara atau teks yang menyesuaikan jawaban Anda.',
  },
  {
    code: '04',
    title: 'Tinjau evaluasi dan rencana belajar',
    desc: 'Kandidat menerima rincian skor dan materi latihan; tim HR meninjau transkrip dan membandingkan pelamar.',
  },
];

const CAPABILITIES = [
  {
    title: 'Pemisahan fakta CV dan saran perbaikan',
    desc: 'Hasil ekstraksi PDF dan DOCX memisahkan informasi yang tertulis di dokumen dari rekomendasi penguatan profil.',
  },
  {
    title: 'Wawancara suara dan teks dengan pewawancara 3D',
    desc: 'Mendukung transkripsi suara langsung serta mode ketik alternatif dalam Bahasa Indonesia maupun Bahasa Inggris.',
  },
  {
    title: 'Rubrik kompetensi terukur per jawaban',
    desc: 'Setiap jawaban dinilai pada aspek teknis, pemecahan masalah, pemahaman konsep, dan relevansi terhadap posisi.',
  },
  {
    title: 'Ruang kerja rekrutmen untuk tim HR',
    desc: 'Kelola lowongan, seleksi CV, catatan peninjauan HR, perbandingan antar pelamar, hingga ekspor laporan PDF.',
  },
];

export default function LandingPage({ onOpenAuth }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <a href="#konten-utama" className="skip-link">
        Langsung ke konten utama
      </a>

      <header className="sticky top-0 z-40 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#beranda" className="no-underline" aria-label="Beranda AI Recruitment">
            <BrandLogo />
          </a>

          <nav aria-label="Navigasi halaman" className="hidden md:flex items-center gap-7 text-sm font-medium">
            <a
              href="#alur"
              className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] no-underline py-2"
            >
              Alur Kerja
            </a>
            <a
              href="#kemampuan"
              className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] no-underline py-2"
            >
              Kemampuan
            </a>
            <a
              href="#peran"
              className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] no-underline py-2"
            >
              Untuk Kandidat &amp; HR
            </a>
          </nav>

          <div className="hidden sm:flex items-center gap-2.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => onOpenAuth('login', 'user')}
              className="btn-secondary"
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register', 'user')}
              className="btn-primary"
            >
              Buat Akun
            </button>
          </div>

          <div className="flex md:hidden items-center gap-2">
            <ThemeToggle className="sm:hidden" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm font-medium"
            >
              {mobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
              <span>Menu</span>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 space-y-3">
            <nav aria-label="Navigasi seluler" className="flex flex-col space-y-1">
              <a
                href="#alur"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] flex items-center px-3 rounded-lg text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] no-underline"
              >
                Alur Kerja
              </a>
              <a
                href="#kemampuan"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] flex items-center px-3 rounded-lg text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] no-underline"
              >
                Kemampuan
              </a>
              <a
                href="#peran"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] flex items-center px-3 rounded-lg text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] no-underline"
              >
                Untuk Kandidat &amp; HR
              </a>
            </nav>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('login', 'user');
                }}
                className="btn-secondary w-full"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('register', 'user');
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
        <section id="beranda" className="py-12 sm:py-16 lg:py-24 border-b border-[var(--border-subtle)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-7 space-y-6">
              <h1 className="font-display text-[clamp(2.1rem,4.5vw,3.5rem)] font-semibold leading-[1.1] tracking-tight text-[var(--text-primary)] m-0">
                Seleksi CV dan wawancara kerja yang terukur untuk kandidat dan tim HR.
              </h1>

              <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl m-0">
                Satu ruang kerja untuk memverifikasi kesesuaian CV dengan syarat lowongan, menjalankan sesi wawancara adaptif berbasis suara atau teks, serta menyusun catatan evaluasi kompetensi yang bisa ditinjau bersama.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register', 'user')}
                  className="btn-primary px-6 py-3 text-sm sm:text-base"
                >
                  <span>Buat Akun Pencari Kerja</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register', 'company')}
                  className="btn-secondary px-6 py-3 text-sm sm:text-base"
                >
                  <Building2 size={17} aria-hidden="true" />
                  <span>Daftar sebagai Perusahaan</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="surface-card p-5 sm:p-6 space-y-5">
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                  <div>
                    <div className="text-xs font-semibold text-[var(--color-primary)]">
                      Lembar Evaluasi Terstruktur
                    </div>
                    <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] mt-0.5 m-0">
                      Ringkasan Modul Aktif
                    </h2>
                  </div>
                  <span className="font-mono-num text-xs font-medium px-2.5 py-1 rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                    ID / EN
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-3.5 rounded-lg bg-[var(--bg-page)] border border-[var(--border-subtle)] flex items-start gap-3">
                    <div
                      className="w-9 h-9 rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <FileText size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)]">
                        Ekstraksi CV PDF &amp; DOCX
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5 m-0 leading-relaxed">
                        Memetakan pengalaman, keahlian, dan kesenjangan kualifikasi langsung dari isi dokumen.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg bg-[var(--bg-page)] border border-[var(--border-subtle)] flex items-start gap-3">
                    <div
                      className="w-9 h-9 rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)] flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <Mic size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-primary)]">
                        Wawancara Adaptif 3D &amp; Suara
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5 m-0 leading-relaxed">
                        Pertanyaan lanjutan mengikuti isi jawaban kandidat, lengkap dengan transkrip tersimpan.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-[var(--bg-rail)] text-white space-y-1.5">
                  <div className="text-xs font-medium text-[var(--text-on-dark-muted)]">
                    Contoh pertanyaan lanjutan
                  </div>
                  <p className="text-sm leading-relaxed m-0 text-white">
                    &ldquo;Pada proyek yang tercantum di CV Anda, langkah konkret apa yang Anda ambil saat waktu muat halaman mulai melambat di bawah beban trafik tinggi?&rdquo;
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="alur" className="py-12 sm:py-16 lg:py-20 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <h2 className="font-display text-[clamp(1.6rem,3vw,2.25rem)] font-semibold m-0">
                Empat tahap dari lowongan hingga keputusan evaluasi
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] mt-2.5 m-0 leading-relaxed">
                Seluruh berkas lamaran, hasil seleksi CV, dan transkrip wawancara saling terhubung dalam satu alur kerja.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-[var(--border-subtle)]">
              {WORKFLOW_STEPS.map((step) => (
                <div
                  key={step.code}
                  className="py-6 md:px-5 first:md:pl-0 last:md:pr-0 border-b lg:border-b-0 lg:border-r last:border-r-0 border-[var(--border-subtle)] space-y-2.5"
                >
                  <div className="font-mono-num text-xs font-semibold text-[var(--color-accent)]">
                    {step.code}
                  </div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)] m-0">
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

        <section id="kemampuan" className="py-12 sm:py-16 lg:py-20 border-b border-[var(--border-subtle)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="font-display text-[clamp(1.6rem,3vw,2.25rem)] font-semibold leading-tight m-0">
                Dirancang agar keputusan rekrutmen bertumpu pada bukti jawaban.
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed m-0">
                Sistem membantu menyaring dokumen dan mencatat rubrik kompetensi secara konsisten, sementara keputusan akhir rekrutmen tetap berada sepenuhnya di tangan tim HR perusahaan.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-xl px-5 sm:px-6">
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

        <section id="peran" className="py-12 sm:py-16 lg:py-20 bg-[var(--bg-surface)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
            <div className="p-6 sm:p-8 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="text-xs font-semibold text-[var(--color-primary)]">
                  Untuk Pencari Kerja
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold m-0">
                  Ukur kesiapan sebelum melamar ke posisi target.
                </h2>
                <ul className="space-y-3 p-0 m-0 list-none text-sm text-[var(--text-secondary)]">
                  {[
                    'Periksa tingkat kecocokan CV terhadap persyaratan lowongan secara rinci.',
                    'Lamar langsung ke lowongan aktif dari perusahaan terdaftar.',
                    'Latih jawaban wawancara dalam Bahasa Indonesia maupun Bahasa Inggris.',
                    'Ikuti panduan belajar yang disusun dari area kompetensi yang masih lemah.',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        size={17}
                        className="text-[var(--color-primary)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register', 'user')}
                  className="btn-primary w-full sm:w-auto"
                >
                  Daftar sebagai Pencari Kerja
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8 rounded-2xl bg-[var(--bg-rail)] text-white flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="text-xs font-semibold text-[var(--primitive-pine-200)]">
                  Untuk Tim HR &amp; Perusahaan
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white m-0">
                  Evaluasi pelamar lebih konsisten dari satu dashboard.
                </h2>
                <ul className="space-y-3 p-0 m-0 list-none text-sm text-[var(--text-on-dark-muted)]">
                  {[
                    'Publikasikan lowongan lengkap dengan bobot kompetensi wawancara.',
                    'Tinjau kecocokan CV pelamar berdasarkan fakta dokumen, bukan tebakan.',
                    'Baca transkrip wawancara, skor per pertanyaan, dan tambahkan catatan HR.',
                    'Bandingkan kandidat pada posisi yang sama lalu unduh laporan rekrutmen.',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        size={17}
                        className="text-[var(--primitive-pine-200)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register', 'company')}
                  className="btn-accent w-full sm:w-auto"
                >
                  Buat Akun Perusahaan
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[var(--bg-rail)] text-[var(--text-on-dark-muted)] py-8 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
          <BrandLogo dark />
          <div className="flex flex-wrap items-center gap-5">
            <a href="#alur" className="text-[var(--text-on-dark-muted)] hover:text-white no-underline">
              Alur Kerja
            </a>
            <a href="#kemampuan" className="text-[var(--text-on-dark-muted)] hover:text-white no-underline">
              Kemampuan
            </a>
            <a href="#peran" className="text-[var(--text-on-dark-muted)] hover:text-white no-underline">
              Untuk Kandidat &amp; HR
            </a>
            <span>&copy; {new Date().getFullYear()} AI Recruitment</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
