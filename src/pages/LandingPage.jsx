import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Building2 } from 'lucide-react';
import { BrandLogo } from '../components/common/UIPrimitives';
import LandingNavbar from '../components/landing/LandingNavbar';
import LandingHero from '../components/landing/LandingHero';
import LandingScrollyWorkflow from '../components/landing/LandingScrollyWorkflow';
import LandingCapabilitiesBento from '../components/landing/LandingCapabilitiesBento';
import LandingRoleSwitcher from '../components/landing/LandingRoleSwitcher';
import LandingUserGuide from '../components/landing/LandingUserGuide';
import { api } from '../services/api/client';
import haptics from '../utils/haptics';

const CURRENT_YEAR = new Date().getFullYear();

export default function LandingPage({ onOpenAuth }) {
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

  const displayCompanyName = 'AI Recruitment';

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <a href="#konten-utama" className="skip-link">
        Langsung ke konten utama
      </a>

      <LandingNavbar onOpenAuth={onOpenAuth} />

      <main id="konten-utama">
        <LandingHero companyName={displayCompanyName} onOpenAuth={onOpenAuth} />

        <LandingScrollyWorkflow />

        <LandingCapabilitiesBento />

        <LandingRoleSwitcher onOpenAuth={onOpenAuth} />

        <LandingUserGuide />

        {/* Closing CTA Banner */}
        <section className="py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-700 text-white p-8 sm:p-12 lg:p-14 text-center space-y-6 shadow-xl shadow-blue-900/15"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/10 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-sky-300/15 blur-3xl"
              />

              <div className="relative max-w-2xl mx-auto space-y-3.5">
                <h2 className="font-display text-2xl sm:text-4xl font-bold leading-[1.16] tracking-[-0.02em] m-0 text-white">
                  Siap memulai proses rekrutmen cerdas bersama AI Recruitment?
                </h2>
                <p className="text-[15px] sm:text-base text-blue-100 leading-[1.7] max-w-[56ch] mx-auto m-0">
                  Daftar sebagai kandidat untuk melamar posisi terbuka dengan wawancara karakter AI 3D, atau masuk ke portal HR untuk meninjau hasil evaluasi pelamar.
                </p>
              </div>

              <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    haptics.confirm();
                    onOpenAuth('register', 'user');
                  }}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full text-sm sm:text-base font-semibold bg-white text-blue-700 hover:bg-blue-50 border-0 cursor-pointer transition-colors shadow-md"
                >
                  <span>Daftar sebagai Kandidat</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.confirm();
                    onOpenAuth('login', 'company');
                  }}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full text-sm sm:text-base font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/25 cursor-pointer transition-colors"
                >
                  <Building2 size={18} aria-hidden="true" />
                  <span>Masuk Portal HR</span>
                </button>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--card-border)] bg-[var(--card-bg)] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
          <a href="#beranda" className="no-underline" aria-label="Kembali ke atas">
            <BrandLogo />
          </a>
          <div className="text-center sm:text-right">
            &copy; {CURRENT_YEAR} {displayCompanyName}. Seluruh hak cipta dilindungi.
          </div>
        </div>
      </footer>
    </div>
  );
}
