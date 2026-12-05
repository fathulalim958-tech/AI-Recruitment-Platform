import React from 'react';
import {
  ArrowRight,
  FileSearch,
  Video,
  Sparkles,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  Users,
  Briefcase,
  UploadCloud,
} from 'lucide-react';
import { BrandLogo } from '../components/common/UIPrimitives';

export default function LandingPage({ onOpenAuth }) {
  return (
    <div className="min-h-screen bg-white text-[#0f172a]">
      {/* A. Public Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          <BrandLogo />

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#beranda" className="hover:text-[#2563eb] no-underline text-slate-700">Beranda</a>
            <a href="#tentang" className="hover:text-[#2563eb] no-underline text-slate-700">Tentang Kami</a>
            <a href="#cara-kerja" className="hover:text-[#2563eb] no-underline text-slate-700">Cara Kerja</a>
            <a href="#fitur" className="hover:text-[#2563eb] no-underline text-slate-700">Fitur</a>
            <a href="#untuk-perusahaan" className="hover:text-[#2563eb] no-underline text-slate-700">Untuk Perusahaan</a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('login', 'user')}
              className="btn-secondary px-4 py-2 text-sm"
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register', 'user')}
              className="btn-primary px-4 py-2 text-sm"
            >
              Mulai Sekarang
            </button>
          </div>
        </div>
      </header>

      {/* B. Hero Section */}
      <section id="beranda" className="relative overflow-hidden bg-gradient-to-b from-white via-[#f4f8ff] to-white py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-[#2563eb] text-xs font-bold">
              <Sparkles size={14} />
              <span>Prepare Smarter. Interview Better. Hire with Confidence.</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.15] text-[#0f172a] m-0">
              Persiapkan Wawancara Kerja &amp; Rekrutmen dengan <span className="text-[#2563eb]">AI</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed m-0">
              Platform AI untuk membantu pencari kerja mempersiapkan wawancara dan membantu perusahaan mengevaluasi kandidat melalui analisis CV serta wawancara berbasis AI.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => onOpenAuth('register', 'user')}
                className="btn-primary px-6 py-3 text-base shadow-sm"
              >
                <span>Mulai Sekarang</span>
                <ArrowRight size={18} />
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register', 'company')}
                className="btn-secondary px-6 py-3 text-base"
              >
                <Building2 size={18} className="text-[#2563eb]" />
                <span>Untuk Perusahaan</span>
              </button>
            </div>
          </div>

          {/* Right Product Preview Card */}
          <div className="lg:col-span-6">
            <div className="relative rounded-3xl bg-gradient-to-br from-[#e8f1ff] to-[#dbeafe] p-6 sm:p-8 border border-blue-200/70 shadow-lg">
              <div className="enterprise-card p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#0f2143] text-white flex items-center justify-center font-bold">
                      AI
                    </div>
                    <div>
                      <div className="text-sm font-bold">Sesi Wawancara AI Adaptif</div>
                      <div className="text-xs text-slate-500">Analisis CV + Evaluasi Kompetensi Terstruktur</div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Live AI
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-center">
                    <div className="text-xl font-extrabold text-[#2563eb]">PDF/DOCX</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">AI CV Analyzer</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-center">
                    <div className="text-xl font-extrabold text-emerald-600">3D + Voice</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Adaptive Interview</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-center">
                    <div className="text-xl font-extrabold text-[#0f2143]">SQL Data</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">HR Screening</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#0f2143] text-white text-xs leading-relaxed">
                  <div className="font-semibold text-blue-300 mb-1">Pertanyaan Adaptif Real-Time:</div>
                  “Berdasarkan pengalaman proyek pada CV Anda, bagaimana pendekatan Anda dalam mengoptimalkan performa sistem saat beban trafik meningkat?”
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="tentang" className="py-14 bg-white border-t border-slate-100">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-3">
          <h2 className="text-2xl sm:text-3xl font-extrabold m-0">Apa itu AI Recruitment?</h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed m-0">
            AI Recruitment menghubungkan pencari kerja dan perusahaan dalam satu alur rekrutmen cerdas: mulai dari publikasi lowongan kerja resmi, pencocokan CV berbasis bukti nyata, wawancara AI adaptif interaktif dengan pewawancara virtual 3D, hingga laporan evaluasi kompetensi dan panduan belajar personal.
          </p>
        </div>
      </section>

      {/* C. How It Works (Matching Screen 1 Horizontal 3-Step Cards) */}
      <section id="cara-kerja" className="py-16 bg-[#f4f7fb]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold m-0">Bagaimana Cara Kerjanya?</h2>
            <p className="text-sm text-slate-500 mt-2 m-0">
              Tiga langkah terintegrasi dari pemilihan lowongan hingga analisis performa wawancara.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {[
              {
                num: '1',
                icon: Briefcase,
                title: 'Pilih Perusahaan & Posisi',
                desc: 'Pilih perusahaan terdaftar beserta lowongan kerja aktif yang sesuai dengan keahlian dan minat karier Anda.',
              },
              {
                num: '2',
                icon: UploadCloud,
                title: 'Lengkapi Profil atau Upload CV',
                desc: 'Isi biodata manual atau unggah CV (PDF/DOCX) untuk diekstrak otomatis dan dicocokkan dengan kualifikasi lowongan.',
              },
              {
                num: '3',
                icon: Video,
                title: 'Wawancara AI & Analisis Performa',
                desc: 'Ikuti wawancara adaptif menggunakan suara atau teks dan terima skor kompetensi beserta panduan peningkatan.',
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.num} className="enterprise-card p-6 text-center relative flex flex-col items-center">
                  <div className="w-9 h-9 rounded-full bg-[#2563eb] text-white font-extrabold text-sm flex items-center justify-center mb-4 shadow-xs">
                    {step.num}
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#2563eb] flex items-center justify-center mb-3">
                    <Icon size={22} />
                  </div>
                  <h3 className="text-base font-bold m-0 mb-2">{step.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed m-0">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* D. Features Grid */}
      <section id="fitur" className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold m-0">Fitur Unggulan Platform</h2>
            <p className="text-sm text-slate-500 mt-2 m-0">
              Dirancang dengan standar enterprise untuk kandidat maupun tim rekrutmen perusahaan.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: FileSearch,
                title: 'AI CV Analyzer',
                desc: 'Ekstraksi informasi CV secara akurat (PDF & DOCX) dengan pemisahan tegas antara fakta dokumen dan rekomendasi AI.',
              },
              {
                icon: Video,
                title: 'AI Interview 3D & Suara',
                desc: 'Simulasi wawancara imersif dengan pewawancara virtual 3D, transkripsi suara Whisper, dan input teks alternatif.',
              },
              {
                icon: Sparkles,
                title: 'Pertanyaan Wawancara Adaptif',
                desc: 'Pertanyaan berikutnya menyesuaikan kualitas jawaban sebelumnya, persyaratan lowongan, dan latar belakang CV.',
              },
              {
                icon: BarChart3,
                title: 'Analisis Performa Wawancara',
                desc: 'Visualisasi skor teknis, pemecahan masalah, pemahaman konsep, relevansi, serta tren perkembangan antar sesi.',
              },
              {
                icon: BookOpen,
                title: 'Panduan Belajar Personal',
                desc: 'Materi belajar, latihan soal, dan pelacakan progres berdasarkan area kompetensi yang masih perlu ditingkatkan.',
              },
              {
                icon: Users,
                title: 'Dashboard Rekrutmen Perusahaan',
                desc: 'Kelola lowongan, screening CV otomatis, hasil wawancara kandidat, perbandingan pelamar, dan laporan rekrutmen.',
              },
            ].map((f, idx) => {
              const Icon = f.icon;
              return (
                <div key={idx} className="enterprise-card p-6 space-y-3 hover:border-blue-300 transition-colors">
                  <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#2563eb] flex items-center justify-center">
                    <Icon size={21} />
                  </div>
                  <h3 className="text-base font-bold m-0">{f.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed m-0">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* E. Separate User & Company Benefits */}
      <section id="untuk-perusahaan" className="py-16 bg-[#f4f7fb]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="enterprise-card p-8 space-y-4">
            <span className="px-3 py-1 rounded-full bg-blue-50 text-[#2563eb] text-xs font-bold">
              Untuk Pencari Kerja (User)
            </span>
            <h3 className="text-2xl font-extrabold m-0">Tingkatkan Kesiapan &amp; Peluang Karier Anda</h3>
            <ul className="space-y-2.5 p-0 m-0 list-none text-sm text-slate-600">
              {[
                'Ketahui tingkat kecocokan CV Anda dengan posisi target sebelum melamar.',
                'Lamar langsung ke lowongan aktif dari perusahaan terdaftar.',
                'Berlatih wawancara adaptif dalam Bahasa Indonesia maupun Bahasa Inggris.',
                'Dapatkan peta belajar terarah berdasarkan kelemahan jawaban Anda.',
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <CheckCircle2 size={18} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2">
              <button type="button" onClick={() => onOpenAuth('register', 'user')} className="btn-primary">
                Daftar Sebagai Pencari Kerja
              </button>
            </div>
          </div>

          <div className="enterprise-card p-8 space-y-4 border-t-4 border-t-[#0f2143]">
            <span className="px-3 py-1 rounded-full bg-slate-100 text-[#0f2143] text-xs font-bold">
              Untuk Perusahaan
            </span>
            <h3 className="text-2xl font-extrabold m-0">Saring &amp; Evaluasi Kandidat Lebih Objektif</h3>
            <ul className="space-y-2.5 p-0 m-0 list-none text-sm text-slate-600">
              {[
                'Publikasikan lowongan kerja lengkap dengan bobot kompetensi wawancara AI.',
                'Screening CV otomatis berbasis bukti nyata terhadap kualifikasi lowongan.',
                'Tinjau transkrip wawancara lengkap, skor per jawaban, dan catatan HR.',
                'Bandingkan kandidat pada posisi yang sama dan ekspor laporan rekrutmen.',
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <CheckCircle2 size={18} className="text-[#2563eb] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2">
              <button type="button" onClick={() => onOpenAuth('register', 'company')} className="btn-secondary">
                Daftar Akun Perusahaan
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* F. Final CTA & Footer */}
      <section className="py-16 bg-[#0f2143] text-white">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white m-0">
            Siap Memulai Pengalaman Wawancara &amp; Rekrutmen Berbasis AI?
          </h2>
          <p className="text-sm sm:text-base text-slate-300 m-0">
            Buat akun gratis sekarang sebagai Pencari Kerja atau Perusahaan.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenAuth('register', 'user')}
              className="btn-primary px-6 py-3"
            >
              Daftar Sekarang
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login', 'user')}
              className="px-6 py-3 rounded-xl font-semibold text-sm bg-white/10 hover:bg-white/20 text-white border border-white/20 cursor-pointer"
            >
              Masuk ke Akun
            </button>
          </div>
        </div>
      </section>

      <footer className="bg-[#09152b] text-slate-400 py-8 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <BrandLogo dark />
          <div>© {new Date().getFullYear()} AI Recruitment — AI-Powered Recruitment &amp; Interview Platform.</div>
        </div>
      </footer>
    </div>
  );
}
