import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import haptics from '../../utils/haptics';

export default function ThemeToggle({ variant = 'icon', className = '' }) {
  const { resolvedTheme, toggleTheme } = useApp();
  const isDark = resolvedTheme === 'dark';
  const label = isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap';

  const handleClick = () => {
    haptics.tap();
    toggleTheme();
  };

  if (variant === 'row') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={label}
        aria-pressed={isDark}
        className={`w-full min-h-[48px] flex items-center gap-3 px-4 rounded-full text-sm font-medium bg-transparent border-0 text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)] text-left transition-colors ${className}`}
      >
        {isDark ? <Sun size={20} className="shrink-0" aria-hidden="true" /> : <Moon size={20} className="shrink-0" aria-hidden="true" />}
        <span>{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={`icon-btn ${className}`}
    >
      {isDark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
    </button>
  );
}
