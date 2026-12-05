import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  FileSearch,
  Video,
  History,
  BarChart3,
  BookOpen,
  User,
  Building2,
  Briefcase,
  Users,
  FileCheck2,
  ClipboardCheck,
  GitCompare,
  FileSpreadsheet,
  Settings,
  LogOut,
  Bell,
  Menu,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { BrandLogo } from '../components/common/UIPrimitives';
import ThemeToggle from '../components/common/ThemeToggle';

const USER_NAV_GROUPS = [
  {
    group: 'Utama',
    items: [
      { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
      { id: 'cv-analyzer', label: 'Analisis CV', icon: FileSearch },
      { id: 'interview', label: 'Wawancara', icon: Video },
    ],
  },
  {
    group: 'Evaluasi & Progres',
    items: [
      { id: 'history', label: 'Riwayat Wawancara', icon: History },
      { id: 'analytics', label: 'Analisis Performa', icon: BarChart3 },
      { id: 'learning', label: 'Panduan Belajar', icon: BookOpen },
    ],
  },
  {
    group: 'Akun',
    items: [{ id: 'profile', label: 'Profil Kandidat', icon: User }],
  },
];

const COMPANY_NAV_GROUPS = [
  {
    group: 'Ringkasan',
    items: [
      { id: 'company-dashboard', label: 'Dashboard HR', icon: LayoutDashboard },
      { id: 'company-jobs', label: 'Lowongan Kerja', icon: Briefcase },
    ],
  },
  {
    group: 'Evaluasi Kandidat',
    items: [
      { id: 'company-applicants', label: 'Daftar Pelamar', icon: Users },
      { id: 'company-cv-screening', label: 'Seleksi CV', icon: FileCheck2 },
      { id: 'company-interviews', label: 'Hasil Wawancara', icon: ClipboardCheck },
      { id: 'company-comparison', label: 'Perbandingan Kandidat', icon: GitCompare },
      { id: 'company-reports', label: 'Laporan Rekrutmen', icon: FileSpreadsheet },
    ],
  },
  {
    group: 'Organisasi',
    items: [
      { id: 'company-profile', label: 'Profil Perusahaan', icon: Building2 },
      { id: 'company-settings', label: 'Pengaturan', icon: Settings },
    ],
  },
];

export default function AppLayout({ activeRoute, onNavigate, children }) {
  const { user, candidateProfile, companyProfile, notifications, markNotificationsRead, logout } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const isCompany = user?.role === 'company';
  const navGroups = isCompany ? COMPANY_NAV_GROUPS : USER_NAV_GROUPS;
  const flatItems = navGroups.flatMap((g) => g.items);

  const displayName = isCompany
    ? companyProfile?.company_name || user?.email
    : candidateProfile?.full_name || user?.email;
  const roleLabel = isCompany ? 'Akun Perusahaan' : 'Pencari Kerja';
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!mobileOpen && !notifOpen) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, notifOpen]);

  const handleSelect = (id) => {
    onNavigate(id);
    setMobileOpen(false);
    setNotifOpen(false);
  };

  const activeLabel = flatItems.find((n) => n.id === activeRoute)?.label || 'AI Recruitment';

  return (
    <div className="min-h-screen flex bg-[var(--bg-page)] text-[var(--text-primary)]">
      <a href="#main-content" className="skip-link">
        Langsung ke konten utama
      </a>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[var(--bg-backdrop)] lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Navigasi utama"
        className={`fixed lg:sticky top-0 left-0 z-50 h-dvh w-68 shrink-0 flex flex-col bg-[var(--bg-rail)] text-[var(--text-on-dark)] dark:border-r dark:border-[var(--border-subtle)] transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <BrandLogo dark />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden w-11 h-11 -mr-2 rounded-lg bg-transparent border-0 text-[var(--text-on-dark-muted)] hover:bg-[var(--bg-rail-hover)] hover:text-white inline-flex items-center justify-center"
            aria-label="Tutup menu navigasi"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navGroups.map((section) => (
            <div key={section.group}>
              <div className="px-3 mb-1.5 text-[11px] font-semibold tracking-wide text-[var(--text-on-dark-muted)]/75">
                {section.group}
              </div>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeRoute === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`relative w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm border-0 transition-colors text-left ${
                        active
                          ? 'bg-[var(--bg-rail-active)] text-white font-semibold'
                          : 'bg-transparent text-[var(--text-on-dark-muted)] font-normal hover:bg-[var(--bg-rail-hover)] hover:text-white'
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-[var(--primitive-pine-200)]"
                        />
                      )}
                      <Icon size={17} className="shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10 shrink-0 space-y-1">
          <ThemeToggle variant="rail" />
          <button
            type="button"
            onClick={logout}
            className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium bg-transparent border-0 text-[var(--text-on-dark-muted)] hover:bg-[var(--color-danger)]/20 hover:text-[var(--text-on-dark)] text-left transition-colors"
          >
            <LogOut size={17} aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-expanded={mobileOpen}
              aria-label="Buka menu navigasi"
              className="lg:hidden inline-flex items-center gap-2 min-h-[44px] px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm font-medium hover:bg-[var(--bg-subtle)]"
            >
              <Menu size={18} aria-hidden="true" />
              <span>Menu</span>
            </button>
            <span className="text-sm font-semibold text-[var(--text-secondary)] truncate">
              {activeLabel}
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 relative shrink-0">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => {
                setNotifOpen((o) => !o);
                if (unreadCount > 0) markNotificationsRead();
              }}
              aria-expanded={notifOpen}
              aria-label={unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : 'Notifikasi'}
              className="relative w-11 h-11 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center transition-colors"
            >
              <Bell size={18} aria-hidden="true" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[var(--color-accent)]"
                />
              )}
            </button>

            {notifOpen && (
              <div
                className="absolute right-0 top-13 w-[min(20rem,calc(100vw-2rem))] surface-floating p-4 z-50"
                role="region"
                aria-label="Daftar notifikasi"
              >
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[var(--border-subtle)]">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Notifikasi
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-transparent border-0 p-1"
                  >
                    Tutup
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)] m-0 py-3">
                    Belum ada notifikasi baru saat ini.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {notifications.map((n) => (
                      <div key={n.id} className="p-2.5 rounded-lg bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs">
                        <div className="font-semibold text-[var(--text-primary)]">{n.title}</div>
                        <div className="text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                          {n.message}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => handleSelect(isCompany ? 'company-profile' : 'profile')}
              className="flex items-center gap-2.5 min-h-[44px] bg-transparent border border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] text-left px-2 py-1 rounded-lg transition-colors"
              aria-label={`Buka profil ${displayName || 'pengguna'}`}
            >
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-lg bg-[var(--bg-rail)] text-white flex items-center justify-center font-semibold text-xs shrink-0"
              >
                {(displayName || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <div className="text-sm font-semibold text-[var(--text-primary)] leading-tight max-w-36 truncate">
                  {displayName}
                </div>
                <div className="text-xs text-[var(--text-muted)]">{roleLabel}</div>
              </div>
            </button>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
