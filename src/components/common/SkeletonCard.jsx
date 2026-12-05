import React from 'react';

export default function SkeletonCard({ lines = 3 }) {
  return (
    <div className="surface-card p-5 sm:p-6 animate-pulse" aria-busy="true" aria-label="Memuat data">
      <div className="h-4 w-1/3 rounded-full bg-[var(--md-surface-container-highest)] mb-4" />
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="h-3 rounded-full bg-[var(--md-surface-container-high)] mb-2.5 last:mb-0"
          style={{ width: idx === lines - 1 ? '65%' : '100%' }}
        />
      ))}
    </div>
  );
}
