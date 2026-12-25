import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import haptics from '../../utils/haptics';

export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => {
        haptics.tap();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
      aria-label="Kembali ke atas"
      title="Kembali ke atas"
      className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 w-11 h-11 rounded-full inline-flex items-center justify-center bg-[var(--md-primary)] text-[var(--md-on-primary)] shadow-lg hover:opacity-90 active:scale-95 transition-all border-0 cursor-pointer"
    >
      <ArrowUp size={18} aria-hidden="true" />
    </button>
  );
}
