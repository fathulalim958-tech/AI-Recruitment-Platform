import React, { useEffect, useState } from 'react';
import { motion, useScroll, useSpring, AnimatePresence } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from '../common/UIPrimitives';
import ThemeToggle from '../common/ThemeToggle';
import haptics from '../../utils/haptics';

const NAV_LINKS = [
  { href: '#alur', label: 'Alur Kerja' },
  { href: '#kemampuan', label: 'Kemampuan' },
  { href: '#peran', label: 'Untuk Kandidat & HR' },
  { href: '#panduan', label: 'Panduan' },
];

export default function LandingNavbar({ onOpenAuth }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleAuth = (mode, role) => {
    haptics.confirm();
    setMobileMenuOpen(false);
    onOpenAuth(mode, role);
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-300 ${
        scrolled
          ? 'bg-[var(--bg-page)]/82 backdrop-blur-md border-b border-[var(--card-border)] shadow-sm'
          : 'bg-[var(--bg-page)]/60 backdrop-blur-sm border-b border-transparent'
      }`}
    >
      {/* Top Scroll Progress Bar */}
      <motion.div
        style={{ scaleX }}
        aria-hidden="true"
        className="h-[2.5px] w-full origin-left bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-600"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <a href="#beranda" className="no-underline shrink-0" aria-label="Beranda AI Recruitment">
          <BrandLogo />
        </a>

        <nav aria-label="Navigasi halaman" className="hidden md:flex items-center gap-1 text-sm font-medium">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => haptics.tap()}
              className="min-h-[40px] inline-flex items-center px-4 rounded-full text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)] no-underline transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden sm:flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => handleAuth('login', 'user')}
            className="btn-tonal text-sm px-4 min-h-[40px]"
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => handleAuth('register', 'user')}
            className="btn-primary text-sm px-5 min-h-[40px]"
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
            className="btn-tonal px-3.5 min-h-[40px]"
          >
            {mobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            <span>Menu</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="md:hidden border-t border-[var(--card-border)] bg-[var(--card-bg)] px-4 py-4 space-y-3 shadow-lg"
          >
            <nav aria-label="Navigasi seluler" className="flex flex-col space-y-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => {
                    haptics.tap();
                    setMobileMenuOpen(false);
                  }}
                  className="min-h-[44px] flex items-center px-4 rounded-xl text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--state-hover)] no-underline"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[var(--card-border)]">
              <button
                type="button"
                onClick={() => handleAuth('login', 'user')}
                className="btn-secondary w-full text-sm"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => handleAuth('register', 'user')}
                className="btn-primary w-full text-sm"
              >
                Buat Akun
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
