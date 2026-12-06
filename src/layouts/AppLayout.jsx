import React, { useEffect, useRef, useState } from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'framer-motion';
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
  LogOut,
  ChevronLeft,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useCurrentBreadcrumbTitle } from '../contexts/BreadcrumbContext';
import { BrandLogo } from '../components/common/UIPrimitives';
import Breadcrumb from '../components/common/Breadcrumb';
import ThemeToggle from '../components/common/ThemeToggle';
import haptics from '../utils/haptics';

const RAIL_STORAGE_KEY = 'ai-recruitment-rail';

const USER_NAV_GROUPS = [
  {
    group: 'Utama',
    items: [
      { id: 'dashboard', label: 'Ringkasan', shortLabel: 'Dashboard', icon: LayoutDashboard },
      { id: 'cv-analyzer', label: 'Analisis CV', shortLabel: 'Analisis CV', icon: FileSearch },
      { id: 'interview', label: 'Wawancara', shortLabel: 'Wawancara', icon: Video },
    ],
  },
  {
    group: 'Evaluasi & Progres',
    items: [
      { id: 'history', label: 'Riwayat Wawancara', shortLabel: 'Riwayat', icon: History },
      { id: 'analytics', label: 'Analisis Performa', shortLabel: 'Analitik', icon: BarChart3 },
      { id: 'learning', label: 'Panduan Belajar', shortLabel: 'Belajar', icon: BookOpen },
    ],
  },
  {
    group: 'Akun',
    items: [{ id: 'profile', label: 'Profil & Pengaturan', shortLabel: 'Profil', icon: User }],
  },
];

const COMPANY_NAV_GROUPS = [
  {
    group: 'Ringkasan',
    items: [
      { id: 'company-dashboard', label: 'Dashboard HR', shortLabel: 'Dashboard', icon: LayoutDashboard },
      { id: 'company-jobs', label: 'Lowongan Kerja', shortLabel: 'Lowongan', icon: Briefcase },
    ],
  },
  {
    group: 'Evaluasi Kandidat',
    items: [
      { id: 'company-applicants', label: 'Daftar Pelamar', shortLabel: 'Pelamar', icon: Users },
      { id: 'company-cv-screening', label: 'Seleksi CV', shortLabel: 'Seleksi CV', icon: FileCheck2 },
      { id: 'company-interviews', label: 'Hasil Wawancara', shortLabel: 'Wawancara', icon: ClipboardCheck },
      { id: 'company-comparison', label: 'Perbandingan Kandidat', shortLabel: 'Bandingkan', icon: GitCompare },
      { id: 'company-reports', label: 'Laporan Rekrutmen', shortLabel: 'Laporan', icon: FileSpreadsheet },
    ],
  },
  {
    group: 'Organisasi',
    items: [
      { id: 'company-profile', label: 'Profil & Pengaturan', shortLabel: 'Profil', icon: Building2 },
    ],
  },
];

const USER_PRIMARY_MOBILE_IDS = ['dashboard', 'cv-analyzer', 'interview', 'history'];
const COMPANY_PRIMARY_MOBILE_IDS = ['company-dashboard', 'company-jobs', 'company-applicants', 'company-reports'];

function getInitialRailCollapsed() {
  try {
    return localStorage.getItem(RAIL_STORAGE_KEY) === 'collapsed';
  } catch {
    return false;
  }
}

export default function AppLayout({ activeRoute, onNavigate, subBreadcrumb = null, children }) {
  const { user, candidateProfile, companyProfile, logout } = useApp();
  const dynamicDetailTitle = useCurrentBreadcrumbTitle();
  const shouldReduceMotion = useReducedMotion();
  const [railCollapsed, setRailCollapsed] = useState(getInitialRailCollapsed);
  const [railTip, setRailTip] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const moreTriggerRef = useRef(null);

  const isCompany = user?.role === 'company';
  const navGroups = isCompany ? COMPANY_NAV_GROUPS : USER_NAV_GROUPS;
  const flatItems = navGroups.flatMap((g) => g.items);
  const primaryMobileIds = isCompany ? COMPANY_PRIMARY_MOBILE_IDS : USER_PRIMARY_MOBILE_IDS;
  const primaryMobileItems = primaryMobileIds
    .map((id) => flatItems.find((item) => item.id === id))
    .filter(Boolean);
  const isSecondaryRouteActive = !primaryMobileIds.includes(activeRoute);

  const displayName = isCompany
    ? companyProfile?.company_name || user?.email
    : candidateProfile?.full_name || user?.email;
  const roleLabel = isCompany ? 'Portal Perusahaan' : 'Pencari Kerja';

  const toggleRail = () => {
    haptics.tap();
    setRailTip(null);
    setRailCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(RAIL_STORAGE_KEY, next ? 'collapsed' : 'expanded');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const closeMobileSheet = (restoreFocus = false) => {
    setMobileOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => moreTriggerRef.current?.focus());
    }
  };

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeMobileSheet(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleSelect = (id) => {
    haptics.tap();
    setRailTip(null);
    onNavigate(id);
    setMobileOpen(false);
  };

  const showRailTip = (event, label) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setRailTip({
      label,
      top: rect.top + rect.height / 2,
      left: Math.round(rect.right + 10),
    });
  };

  const hideRailTip = () => setRailTip(null);

  const handleLogout = () => {
    haptics.confirm();
    logout();
  };

  const activeSection = navGroups.find((g) => g.items.some((i) => i.id === activeRoute));
  const activeItem = flatItems.find((n) => n.id === activeRoute);
  const activeLabel = activeItem?.label || 'AI Recruitment';

  const dashboardRouteId = isCompany ? 'company-dashboard' : 'dashboard';
  const isDashboardRoot = activeRoute === dashboardRouteId;
  const resolvedDetailLabel = dynamicDetailTitle || subBreadcrumb?.fallbackLabel || '';
  const hasDetailSegment = Boolean(resolvedDetailLabel);

  const breadcrumbItems = [
    {
      id: 'portal-root',
      label: isCompany ? 'Portal Perusahaan' : 'Portal Kandidat',
      onClick: isDashboardRoot && !hasDetailSegment ? undefined : () => handleSelect(dashboardRouteId),
    },
  ];

  if (!isDashboardRoot && activeSection?.group) {
    breadcrumbItems.push({
      id: `group-${activeSection.group}`,
      label: activeSection.group,
    });
  }

  breadcrumbItems.push({
    id: `route-${activeRoute}`,
    label: activeLabel,
    onClick: hasDetailSegment && subBreadcrumb?.onBackToParent ? subBreadcrumb.onBackToParent : undefined,
  });

  if (hasDetailSegment) {
    breadcrumbItems.push({
      id: 'route-detail',
      label: resolvedDetailLabel,
    });
  }

  const renderRailIcons = () => (
    <>
      <nav
        aria-label="Navigasi ikon utama"
        onScroll={hideRailTip}
        className="flex-1 w-full overflow-y-auto overflow-x-hidden py-3 px-2 space-y-1.5"
      >
        {flatItems.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              onPointerEnter={(e) => showRailTip(e, item.label)}
              onPointerLeave={hideRailTip}
              onFocus={(e) => showRailTip(e, item.label)}
              onBlur={hideRailTip}
              aria-current={active ? 'page' : undefined}
              aria-label={item.label}
              className="w-full min-h-[48px] py-1 flex flex-col items-center justify-center gap-1 rounded-2xl bg-transparent border-0 text-[var(--nav-label)] hover:text-[var(--text-primary)]"
            >
              <span
                className={`w-14 h-8 rounded-full flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-[var(--nav-indicator)] text-[var(--nav-on-indicator)]'
                    : 'hover:bg-[var(--state-hover)]'
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
              </span>
              <span
                className={`text-[11px] leading-tight max-w-[64px] truncate ${
                  active ? 'font-semibold text-[var(--text-primary)]' : 'font-medium text-[var(--nav-label)]'
                }`}
              >
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="p-2 border-t border-[var(--card-border)] flex flex-col items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleLogout}
          onPointerEnter={(e) => showRailTip(e, 'Keluar')}
          onPointerLeave={hideRailTip}
          onFocus={(e) => showRailTip(e, 'Keluar')}
          onBlur={hideRailTip}
          aria-label="Keluar dari akun"
          className="icon-btn text-[var(--text-secondary)] hover:text-[var(--md-error)]"
        >
          <LogOut size={19} aria-hidden="true" />
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex bg-[var(--bg-page)] text-[var(--text-primary)]">
      <a href="#main-content" className="skip-link">
        Langsung ke konten utama
      </a>

      {/* Tablet permanent icon rail (600px - 1023px) */}
      <aside
        aria-label="Bilah navigasi tablet"
        className="hidden min-[600px]:flex lg:hidden sticky top-0 left-0 z-40 h-dvh w-20 shrink-0 overflow-x-hidden flex-col bg-[var(--nav-bg)] border-r border-[var(--card-border)]"
      >
        <div className="h-16 flex items-center justify-center border-b border-[var(--card-border)] shrink-0">
          <BrandLogo compact />
        </div>
        {renderRailIcons()}
      </aside>

      {/* Desktop collapsible sidebar / icon rail (>= 1024px) */}
      <aside
        aria-label="Navigasi utama"
        className={`hidden lg:flex sticky top-0 left-0 z-40 h-dvh shrink-0 flex-col bg-[var(--nav-bg)] border-r border-[var(--card-border)] transition-[width] duration-200 ease-[var(--ease-emphasized)] ${
          railCollapsed ? 'w-20' : 'w-[272px]'
        }`}
      >
        <div className="h-full w-full flex flex-col overflow-x-hidden">
          {railCollapsed ? (
            <>
              <div className="h-16 px-2 flex items-center justify-center border-b border-[var(--card-border)] shrink-0">
                <BrandLogo compact />
              </div>
              {renderRailIcons()}
            </>
          ) : (
            <>
              <div className="h-16 px-5 flex items-center border-b border-[var(--card-border)] shrink-0">
                <BrandLogo />
              </div>

              <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
                {navGroups.map((section) => (
                  <div key={section.group}>
                    <div className="px-4 mb-1.5 text-xs font-semibold text-[var(--text-muted)]">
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
                            className={`w-full min-h-[48px] flex items-center gap-3.5 px-4 py-2.5 rounded-full text-sm border-0 transition-colors text-left ${
                              active
                                ? 'bg-[var(--nav-indicator)] text-[var(--nav-on-indicator)] font-semibold'
                                : 'bg-transparent text-[var(--nav-label)] font-medium hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <Icon size={20} strokeWidth={active ? 2.3 : 1.9} className="shrink-0" aria-hidden="true" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>

              <div className="p-3 border-t border-[var(--card-border)] shrink-0">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-full text-sm font-medium bg-transparent border-0 text-[var(--text-secondary)] hover:bg-[var(--md-error-container)] hover:text-[var(--md-on-error-container)] text-left transition-colors"
                >
                  <LogOut size={20} className="shrink-0" aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={toggleRail}
          onPointerEnter={(e) =>
            showRailTip(e, railCollapsed ? 'Perluas sidebar navigasi' : 'Lipat sidebar navigasi')
          }
          onPointerLeave={hideRailTip}
          onFocus={(e) =>
            showRailTip(e, railCollapsed ? 'Perluas sidebar navigasi' : 'Lipat sidebar navigasi')
          }
          onBlur={hideRailTip}
          aria-expanded={!railCollapsed}
          aria-label={railCollapsed ? 'Perluas sidebar navigasi' : 'Lipat sidebar navigasi'}
          className="absolute -right-3.5 top-1/2 -translate-y-1/2 z-50 w-7 h-11 rounded-full bg-[var(--md-surface-container-high)] hover:bg-[var(--md-primary-container)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-primary-container)] border border-[var(--md-outline-variant)] shadow-[var(--card-shadow-elevated)] inline-flex items-center justify-center transition-colors after:content-[''] after:absolute after:-inset-x-2 after:inset-y-0"
        >
          <ChevronLeft
            size={16}
            strokeWidth={2.4}
            aria-hidden="true"
            className={`transition-transform duration-200 ease-[var(--ease-emphasized)] ${
              railCollapsed ? 'rotate-180' : 'rotate-0'
            }`}
          />
        </button>
      </aside>

      {railTip && (
        <div
          role="tooltip"
          className="rail-tooltip-floating hidden min-[600px]:block"
          style={{ top: `${railTip.top}px`, left: `${railTip.left}px` }}
        >
          {railTip.label}
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full overflow-x-clip">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 bg-[var(--bg-page)]/92 backdrop-blur-md border-b border-[var(--card-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="min-[600px]:hidden shrink-0">
              <BrandLogo compact />
            </div>
            <span className="font-display text-base sm:text-lg font-semibold text-[var(--text-primary)] truncate">
              {activeLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />

            <button
              type="button"
              onClick={() => handleSelect(isCompany ? 'company-profile' : 'profile')}
              className="flex items-center gap-2.5 min-h-[44px] pl-1.5 pr-3.5 py-1 rounded-full bg-[var(--md-surface-container)] hover:bg-[var(--md-surface-container-high)] border border-[var(--card-border)] text-left transition-colors"
              aria-label={`Buka profil dan pengaturan ${displayName || 'pengguna'}`}
            >
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center font-display font-bold text-xs shrink-0"
              >
                {(displayName || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <div className="text-xs font-semibold text-[var(--text-primary)] leading-tight max-w-40 truncate">
                  {displayName}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] leading-tight">{roleLabel}</div>
              </div>
            </button>
          </div>
        </header>

        {!isCompany && (
          <div className="max-w-[1440px] w-full mx-auto min-w-0 overflow-x-clip px-4 sm:px-6 lg:px-8 pt-3.5">
            <Breadcrumb items={breadcrumbItems} />
          </div>
        )}

        <main
          id="main-content"
          className={`flex-1 min-w-0 max-w-[1440px] w-full mx-auto overflow-x-clip px-4 sm:px-6 lg:px-8 pb-bottom-nav ${
            isCompany ? 'pt-6' : 'pt-3'
          }`}
        >
          {children}
          <div aria-hidden="true" className="min-[600px]:hidden h-4 shrink-0" />
        </main>
      </div>

      {/* Mobile bottom navigation bar (< 600px) with floating active orb */}
      <nav
        aria-label="Navigasi bawah seluler"
        className="min-[600px]:hidden fixed bottom-0 inset-x-0 z-40 overflow-visible bg-[var(--md-surface-container)] border-t border-[var(--card-border)] px-1.5 pt-1.5 pb-[calc(8px+env(safe-area-inset-bottom,0px))]"
      >
        <LayoutGroup id="mobile-bottom-nav">
        <div className="grid grid-cols-5 items-end gap-0.5">
          {primaryMobileItems.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id && !mobileOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={active ? 'page' : undefined}
                className="relative min-h-[58px] pt-1.5 pb-1 flex flex-col items-center justify-end gap-1 bg-transparent border-0 rounded-xl overflow-visible"
              >
                <span className="relative w-12 h-8 flex items-center justify-center overflow-visible">
                  {active && (
                    <motion.span
                      layoutId="mobile-bottom-active-orb"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 440, damping: 32, mass: 0.75 }
                      }
                      aria-hidden="true"
                      className="absolute left-0 -top-5 w-12 h-12 rounded-full bg-[var(--md-primary)] ring-4 ring-[var(--md-surface-container)] shadow-[var(--card-shadow-elevated)]"
                    />
                  )}
                  <span
                    className={`relative z-10 flex items-center justify-center transition-transform duration-200 ease-[var(--ease-emphasized)] ${
                      active
                        ? '-translate-y-3 text-[var(--md-on-primary)]'
                        : 'translate-y-0 text-[var(--nav-label)]'
                    }`}
                  >
                    <Icon size={20} strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
                  </span>
                </span>
                <span
                  className={`text-[11px] leading-tight max-w-full px-1 truncate transition-colors ${
                    active ? 'font-semibold text-[var(--md-primary)]' : 'font-medium text-[var(--nav-label)]'
                  }`}
                >
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          {(() => {
            const moreActive = mobileOpen || isSecondaryRouteActive;
            return (
              <button
                ref={moreTriggerRef}
                type="button"
                onClick={() => {
                  haptics.tap();
                  setMobileOpen((prev) => !prev);
                }}
                aria-expanded={mobileOpen}
                aria-controls="mobile-more-drawer"
                className="relative min-h-[58px] pt-1.5 pb-1 flex flex-col items-center justify-end gap-1 bg-transparent border-0 rounded-xl overflow-visible"
              >
                <span className="relative w-12 h-8 flex items-center justify-center overflow-visible">
                  {moreActive && (
                    <motion.span
                      layoutId="mobile-bottom-active-orb"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 440, damping: 32, mass: 0.75 }
                      }
                      aria-hidden="true"
                      className="absolute left-0 -top-5 w-12 h-12 rounded-full bg-[var(--md-primary)] ring-4 ring-[var(--md-surface-container)] shadow-[var(--card-shadow-elevated)]"
                    />
                  )}
                  <span
                    className={`relative z-10 flex items-center justify-center transition-transform duration-200 ease-[var(--ease-emphasized)] ${
                      moreActive
                        ? '-translate-y-3 text-[var(--md-on-primary)]'
                        : 'translate-y-0 text-[var(--nav-label)]'
                    }`}
                  >
                    <MoreHorizontal size={20} strokeWidth={moreActive ? 2.3 : 1.9} aria-hidden="true" />
                  </span>
                </span>
                <span
                  className={`text-[11px] leading-tight transition-colors ${
                    moreActive
                      ? 'font-semibold text-[var(--md-primary)]'
                      : 'font-medium text-[var(--nav-label)]'
                  }`}
                >
                  Lainnya
                </span>
              </button>
            );
          })()}
        </div>
        </LayoutGroup>
      </nav>

      {/* Mobile modal sheet drawer ("Lainnya") */}
      {mobileOpen && (
        <div
          className="min-[600px]:hidden fixed inset-0 z-50 flex items-end bg-[var(--bg-backdrop)]"
          onClick={() => closeMobileSheet(true)}
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi lengkap"
          id="mobile-more-drawer"
        >
          <div
            className="sheet-surface w-full max-h-[85dvh] overflow-y-auto rounded-t-[var(--shape-xxl)] bg-[var(--md-surface-container-high)] p-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-[var(--card-shadow-elevated)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[var(--md-outline-variant)] mx-auto mb-4" aria-hidden="true" />
            <div className="flex items-center justify-between mb-4">
              <BrandLogo />
              <button
                type="button"
                onClick={() => closeMobileSheet(true)}
                className="icon-btn -mr-2"
                aria-label="Tutup menu lainnya"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4">
              {navGroups.map((section) => (
                <div key={section.group}>
                  <div className="px-3 mb-1 text-xs font-semibold text-[var(--text-muted)]">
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
                          className={`w-full min-h-[48px] flex items-center gap-3.5 px-4 py-2.5 rounded-full text-sm border-0 text-left transition-colors ${
                            active
                              ? 'bg-[var(--nav-indicator)] text-[var(--nav-on-indicator)] font-semibold'
                              : 'bg-transparent text-[var(--text-primary)] font-medium hover:bg-[var(--state-hover)]'
                          }`}
                        >
                          <Icon size={20} strokeWidth={active ? 2.3 : 1.9} className="shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-[var(--card-border)]">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-full text-sm font-medium bg-transparent border-0 text-[var(--md-error)] hover:bg-[var(--md-error-container)] hover:text-[var(--md-on-error-container)] text-left transition-colors"
              >
                <LogOut size={20} className="shrink-0" aria-hidden="true" />
                <span>Keluar dari Akun</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
