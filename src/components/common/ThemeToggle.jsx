import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export default function ThemeToggle({ variant = 'surface', showLabel = false, className = '' }) {
  const { resolvedTheme, toggleTheme } = useApp();
  const isDark = resolvedTheme === 'dark';
  const label = isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap';

  if (variant === 'rail') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={label}
        aria-pressed={isDark}
        title={label}
        className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium bg-transparent border-0 text-[var(--text-on-dark-muted)] hover:bg-[var(--bg-rail-hover)] hover:text-[var(--text-on-dark)] active:bg-[var(--bg-rail-active)] text-left transition-colors ${className}`}
      >
        {isDark ? <Sun size={17} className="shrink-0" aria-hidden="true" /> : <Moon size={17} className="shrink-0" aria-hidden="true" />}
        <span>{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={`inline-flex items-center justify-center gap-2 min-w-[44px] min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] active:translate-y-px transition-colors ${
        showLabel ? 'px-3 text-sm font-medium' : 'w-11 h-11 p-0'
      } ${className}`}
    >
      {isDark ? <Sun size={18} className="shrink-0" aria-hidden="true" /> : <Moon size={18} className="shrink-0" aria-hidden="true" />}
      {showLabel && <span>{isDark ? 'Terang' : 'Gelap'}</span>}
    </button>
  );
}
