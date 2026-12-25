import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import haptics from '../../utils/haptics';

export function BrandLogo({ compact = false, dark = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <span
        aria-hidden="true"
        className={`w-9 h-9 rounded-[var(--shape-sm)] flex items-center justify-center font-display font-bold text-sm tracking-tight ${
          dark
            ? 'bg-[var(--ref-primary-80)] text-[var(--ref-primary-20)]'
            : 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
        }`}
      >
        AR
      </span>
      {!compact && (
        <span
          className={`font-display text-[1.125rem] font-semibold tracking-tight leading-none ${
            dark ? 'text-[var(--text-on-dark)]' : 'text-[var(--text-primary)]'
          }`}
        >
          AI Recruitment
        </span>
      )}
    </div>
  );
}

export function ScoreRing({
  score = 0,
  size = 120,
  strokeWidth = 9,
  subtitle = '/100',
  color = 'var(--color-primary)',
}) {
  const num = Math.max(0, Math.min(100, Number(score) || 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (num / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Skor ${num} dari 100`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--md-surface-container-highest)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className="font-display tabular-nums font-semibold text-[var(--text-primary)] leading-none"
          style={{ fontSize: size <= 64 ? '0.95rem' : '1.5rem' }}
        >
          {num}
        </span>
        {subtitle && (
          <span className="text-[11px] font-medium text-[var(--text-muted)] mt-1">{subtitle}</span>
        )}
      </div>
    </div>
  );
}

export function StatusBadge({ status }) {
  const { user } = useApp();
  const isCompany = user?.role === 'company';
  const s = String(status || '').toLowerCase();
  let cls = 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--card-border)]';
  let label = status || 'Menunggu';

  if (['active', 'aktif', 'completed', 'selesai', 'accepted', 'scheduled'].includes(s)) {
    cls = 'bg-[var(--color-success-soft)] text-[#15803d] dark:text-[#86efac] border border-[var(--color-accent-border)]';
    if (s === 'active') label = 'Aktif';
    if (s === 'completed') label = 'Selesai';
    if (s === 'accepted') label = 'Diterima';
    if (s === 'scheduled') label = 'Terjadwal';
  } else if (['shortlisted'].includes(s)) {
    cls = 'bg-[var(--color-primary-soft)] text-[var(--md-on-primary-container)] border border-[var(--color-primary-border)]';
    label = 'Seleksi Lanjutan';
  } else if (['in_progress', 'interview pending', 'interview completed', 'cv screening', 'hr review', 'applied', 'rescheduled'].includes(s)) {
    cls = 'bg-[var(--color-warning-soft)] text-[var(--md-warning)] border border-[var(--color-warning-border)]';
    if (s === 'in_progress') label = 'Berlangsung';
    if (s === 'applied') label = isCompany ? 'Belum Ditinjau' : 'Lamaran Terkirim';
    if (s === 'cv screening' || s === 'interview pending' || s === 'interview completed' || s === 'hr review') {
      label = isCompany ? 'Belum Ditinjau' : 'Sedang Ditinjau';
    }
    if (s === 'rescheduled') label = 'Dijadwal Ulang';
  } else if (['inactive', 'nonaktif', 'rejected', 'archived', 'abandoned', 'cancelled'].includes(s)) {
    cls = 'bg-[var(--color-danger-soft)] text-[var(--md-on-error-container)] border border-[var(--color-danger-border)]';
    if (s === 'inactive') label = 'Nonaktif';
    if (s === 'rejected') label = 'Ditolak';
    if (s === 'abandoned' || s === 'cancelled') label = 'Dibatalkan';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${cls}`}>
      {label}
    </span>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="font-display text-[clamp(1.625rem,2.6vw,2.25rem)] font-semibold text-[var(--text-primary)] leading-tight m-0">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm sm:text-[0.9375rem] text-[var(--text-secondary)] mt-2 m-0 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0 flex flex-wrap items-center gap-2.5">{action}</div>}
    </div>
  );
}

export function Modal({ open, title, onClose, children, maxWidth = 'max-w-2xl' }) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Depend only on `open` so parent re-renders while typing never steal input focus.
  useEffect(() => {
    if (!open) return undefined;
    haptics.tap();
    const previous = document.activeElement;
    requestAnimationFrame(() => {
      if (panelRef.current && !panelRef.current.contains(document.activeElement)) {
        panelRef.current.focus();
      }
    });
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [open]);

  if (!open) return null;

  const handleClose = () => {
    haptics.tap();
    onCloseRef.current?.();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[var(--bg-backdrop)] sm:p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`sheet-surface w-full ${maxWidth} bg-[var(--md-surface-container-high)] rounded-t-[var(--shape-xxl)] sm:rounded-[var(--shape-xxl)] p-5 sm:p-6 max-h-[92dvh] overflow-y-auto shadow-[var(--card-shadow-elevated)] focus-visible:outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 mb-5">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--text-primary)] m-0">{title}</h2>
          <button type="button" onClick={handleClose} className="icon-btn -mr-2" aria-label="Tutup jendela">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
