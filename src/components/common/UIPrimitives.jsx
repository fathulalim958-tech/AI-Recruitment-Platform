import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export function BrandLogo({ dark = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <span
        aria-hidden="true"
        className={`w-8 h-8 rounded-lg flex items-center justify-center font-display font-bold text-sm tracking-tight border ${
          dark
            ? 'bg-[var(--color-primary)] text-[var(--text-on-primary)] border-white/15'
            : 'bg-[var(--bg-rail)] text-[var(--text-on-dark)] border-[var(--border-subtle)]'
        }`}
      >
        AR
      </span>
      <span
        className={`font-display text-[1.125rem] font-semibold tracking-tight leading-none ${
          dark ? 'text-white' : 'text-[var(--text-primary)]'
        }`}
      >
        AI Recruitment
      </span>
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
          stroke="var(--border-subtle)"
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
          className="font-mono-num font-semibold text-[var(--text-primary)] leading-none"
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
  const s = String(status || '').toLowerCase();
  let cls = 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)]';
  let label = status || 'Menunggu';

  if (['active', 'aktif', 'completed', 'selesai', 'accepted', 'shortlisted', 'interview completed'].includes(s)) {
    cls = 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)]';
    if (s === 'active') label = 'Aktif';
    if (s === 'completed') label = 'Selesai';
    if (s === 'accepted') label = 'Diterima';
    if (s === 'shortlisted') label = 'Shortlist';
    if (s === 'interview completed') label = 'Wawancara Selesai';
  } else if (['in_progress', 'interview pending', 'cv screening', 'hr review', 'applied'].includes(s)) {
    cls = 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border border-[var(--color-warning-border)]';
    if (s === 'in_progress') label = 'Berlangsung';
    if (s === 'applied') label = 'Melamar';
    if (s === 'cv screening') label = 'Seleksi CV';
    if (s === 'interview pending') label = 'Menunggu Wawancara';
    if (s === 'hr review') label = 'Tinjauan HR';
  } else if (['inactive', 'nonaktif', 'rejected', 'archived', 'abandoned'].includes(s)) {
    cls = 'bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-danger-border)]';
    if (s === 'inactive') label = 'Nonaktif';
    if (s === 'rejected') label = 'Ditolak';
    if (s === 'abandoned') label = 'Dibatalkan';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold whitespace-nowrap ${cls}`}>
      {label}
    </span>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 mb-6 border-b border-[var(--border-subtle)]">
      <div className="min-w-0">
        <h1 className="font-display text-[clamp(1.5rem,2.4vw,2rem)] font-semibold text-[var(--text-primary)] leading-tight m-0">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-[var(--text-secondary)] mt-1.5 m-0 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0 flex flex-wrap items-center gap-2.5">{action}</div>}
    </div>
  );
}

export function Modal({ open, title, onClose, children, maxWidth = 'max-w-2xl' }) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-backdrop)] p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`surface-floating w-full ${maxWidth} p-5 sm:p-6 max-h-[90dvh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-[var(--border-subtle)]">
          <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] m-0">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 -mr-2 rounded-lg bg-transparent border-0 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] inline-flex items-center justify-center"
            aria-label="Tutup jendela"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
