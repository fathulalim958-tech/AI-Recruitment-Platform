import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, ArrowRight, User, X } from 'lucide-react';
import { api } from '../../services/api/client';
import haptics from '../../utils/haptics';

export default function CommandPalette({
  open,
  onClose,
  navItems = [],
  isCompany = false,
  onNavigate,
  onOpenApplicant,
}) {
  const [query, setQuery] = useState('');
  const [applicants, setApplicants] = useState([]);
  const [loadedApplicants, setLoadedApplicants] = useState(false);
  const [loadingApplicants, setLoadingApplicants] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = requestAnimationFrame(() => inputRef.current?.focus());

    if (isCompany && !loadedApplicants && !loadingApplicants) {
      setLoadingApplicants(true);
      api
        .listCompanyApplicants()
        .then((res) => {
          setApplicants(Array.isArray(res) ? res : []);
          setLoadedApplicants(true);
        })
        .catch(() => {})
        .finally(() => setLoadingApplicants(false));
    }

    return () => cancelAnimationFrame(id);
  }, [open, isCompany, loadedApplicants, loadingApplicants]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedNav = navItems
      .filter((item) => !q || item.label.toLowerCase().includes(q))
      .map((item) => ({
        key: `nav-${item.id}`,
        kind: 'nav',
        label: item.label,
        subtitle: 'Menu',
        icon: item.icon,
        action: () => onNavigate(item.id),
      }));

    const matchedApps = isCompany
      ? applicants
          .filter(
            (a) =>
              !q ||
              String(a.candidate_name || '').toLowerCase().includes(q) ||
              String(a.candidate_email || '').toLowerCase().includes(q) ||
              String(a.job_title || '').toLowerCase().includes(q)
          )
          .slice(0, 6)
          .map((a) => ({
            key: `app-${a.id}`,
            kind: 'applicant',
            label: a.candidate_name,
            subtitle: `${a.job_title || 'Pelamar'} • ${a.status}`,
            icon: User,
            action: () => {
              if (onOpenApplicant) {
                onOpenApplicant(a.id);
              } else {
                onNavigate('company-applicants');
              }
            },
          }))
      : [];

    return [...matchedNav, ...matchedApps];
  }, [query, navItems, isCompany, applicants, onNavigate, onOpenApplicant]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleSelect = (item) => {
    haptics.tap();
    onClose();
    item.action();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4 bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian cepat"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] shadow-2xl overflow-hidden"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--card-border)]">
          <Search size={18} className="text-[var(--text-muted)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isCompany
                ? 'Cari menu atau nama pelamar...'
                : 'Cari menu...'
            }
            className="flex-1 bg-transparent border-0 outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian cepat"
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] bg-transparent border-0 cursor-pointer"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {loadingApplicants && isCompany && (
            <div className="px-3 py-2 text-xs text-[var(--text-muted)]">
              Memuat daftar pelamar...
            </div>
          )}

          {results.length === 0 ? (
            <div className="px-3 py-8 text-center text-sm text-[var(--text-muted)]">
              Tidak ditemukan hasil untuk &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((item, idx) => {
              const Icon = item.icon;
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item.key}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(item)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left border-0 cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                      : 'bg-transparent text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                  }`}
                >
                  <Icon size={16} className="shrink-0 opacity-80" aria-hidden="true" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{item.label}</div>
                    <div className="text-[11px] opacity-75 truncate">{item.subtitle}</div>
                  </div>
                  <ArrowRight size={14} className="shrink-0 opacity-60" aria-hidden="true" />
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 border-t border-[var(--card-border)] bg-[var(--md-surface-container)] text-[11px] text-[var(--text-muted)]">
          <span>↑↓ pilih • Enter buka • Esc tutup</span>
          <span className="font-mono-num">Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
