import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import haptics from '../../utils/haptics';

export default function ThemeToggle({ className = '' }) {
  const { resolvedTheme, toggleTheme } = useApp();
  const isDark = resolvedTheme === 'dark';
  const label = isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap';

  const handleClick = () => {
    haptics.tap();
    toggleTheme();
  };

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
