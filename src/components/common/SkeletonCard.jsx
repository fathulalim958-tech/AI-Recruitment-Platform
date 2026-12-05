import React from 'react';

export default function SkeletonCard({ lines = 3 }) {
  return (
    <div className="surface-card p-5 animate-pulse">
      <div className="h-4 w-1/3 rounded mb-4" style={{ backgroundColor: 'var(--bg-subtle)' }} />
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="h-3 rounded mb-2.5"
          style={{
            width: idx === lines - 1 ? '65%' : '100%',
            backgroundColor: 'var(--bg-subtle)',
          }}
        />
      ))}
    </div>
  );
}
