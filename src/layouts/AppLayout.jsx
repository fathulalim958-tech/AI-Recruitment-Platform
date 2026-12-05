import React, { useState } from 'react';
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

const USER_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'cv-analyzer', label: 'AI CV Analyzer', icon: FileSearch },
  { id: 'interview', label: 'AI Interview', icon: Video },
  { id: 'history', label: 'Riwayat Wawancara', icon: History },
  { id: 'analytics', label: 'Analisis Performa', icon: BarChart3 },
  { id: 'learning', label: 'Panduan Belajar', icon: BookOpen },
  { id: 'profile', label: 'Profile', icon: User },
];

const COMPANY_NAV = [
  { id: 'company-dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'company-profile', label: 'Profil Perusahaan', icon: Building2 },
  { id: 'company-jobs', label: 'Manajemen Lowongan', icon: Briefcase },
  { id: 'company-applicants', label: 'Manajemen Pelamar', icon: Users },
  { id: 'company-cv-screening', label: 'AI CV Screening', icon: FileCheck2 },
  { id: 'company-interviews', label: 'Hasil Wawancara AI', icon: ClipboardCheck },
  { id: 'company-comparison', label: 'Analisis Kandidat', icon: GitCompare },
  { id: 'company-reports', label: 'Laporan Rekrutmen', icon: FileSpreadsheet },
  { id: 'company-settings', label: 'Pengaturan', icon: Settings },
];

export default function AppLayout({ activeRoute, onNavigate, children }) {
  const { user, candidateProfile, companyProfile, notifications, markNotificationsRead, logout } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const isCompany = user?.role === 'company';
  const navItems = isCompany ? COMPANY_NAV : USER_NAV;

  const displayName = isCompany
    ? companyProfile?.company_name || user?.email
    : candidateProfile?.full_name || user?.email;
  const roleLabel = isCompany ? 'Perusahaan' : 'Pencari Kerja';
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleSelect = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#f4f7fb] text-[#0f172a]">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Deep Navy Enterprise Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 flex flex-col bg-[#0f2143] text-white transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <BrandLogo dark />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden bg-transparent border-0 text-slate-300 p-1 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium border-0 cursor-pointer transition-colors text-left ${
                  active
                    ? 'bg-[#2563eb] text-white shadow-sm'
                    : 'bg-transparent text-slate-300 hover:bg-[#172e59] hover:text-white'
                }`}
              >
                <Icon size={18} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium bg-transparent border-0 text-slate-300 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer text-left"
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean White Enterprise Topbar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 bg-white border-b border-[#e5eaf2] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 bg-white text-slate-700 cursor-pointer"
            >
              <Menu size={18} />
            </button>
            <span className="text-sm font-semibold text-slate-500 hidden sm:inline">
              {navItems.find((n) => n.id === activeRoute)?.label || 'AI Recruitment'}
            </span>
          </div>

          <div className="flex items-center gap-4 relative">
            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => {
                setNotifOpen((o) => !o);
                if (unreadCount > 0) markNotificationsRead();
              }}
              className="relative p-2 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 cursor-pointer"
              aria-label="Notifikasi"
            >
              <Bell size={17} />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 enterprise-card p-4 shadow-xl z-50">
                <div className="text-xs font-bold uppercase text-slate-400 mb-2">Notifikasi</div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500 m-0 py-3">Belum ada notifikasi baru.</p>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto">
                    {notifications.map((n) => (
                      <div key={n.id} className="p-2.5 rounded-lg bg-slate-50 text-xs">
                        <div className="font-bold text-slate-800">{n.title}</div>
                        <div className="text-slate-600 mt-0.5">{n.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Profile Chip */}
            <button
              type="button"
              onClick={() => handleSelect(isCompany ? 'company-profile' : 'profile')}
              className="flex items-center gap-2.5 bg-transparent border-0 cursor-pointer text-left p-1 rounded-xl hover:bg-slate-50"
            >
              <div className="w-9 h-9 rounded-full bg-[#0f2143] text-white flex items-center justify-center font-bold text-sm shrink-0">
                {(displayName || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:block">
                <div className="text-sm font-bold text-[#0f172a] leading-tight max-w-36 truncate">
                  {displayName}
                </div>
                <div className="text-[11px] text-slate-500">{roleLabel}</div>
              </div>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
