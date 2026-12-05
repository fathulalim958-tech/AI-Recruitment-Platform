import React from 'react';

export default function SkeletonCard({ lines = 3 }) {
  return (
    <div className="surface-card p-5 animate-pulse" aria-busy="true" aria-label="Memuat data">
      <div className="h-4 w-1/3 rounded bg-[var(--bg-subtle)] mb-4" />
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="h-3 rounded bg-[var(--bg-subtle)] mb-2.5 last:mb-0"
          style={{ width: idx === lines - 1 ? '65%' : '100%' }}
        />
      ))}
    </div>
  );
}
