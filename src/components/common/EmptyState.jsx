import React from 'react';

export default function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="surface-card p-8 sm:p-10 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)]"
          aria-hidden="true"
        >
          <Icon size={22} />
        </div>
      )}
      <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] mb-1.5 m-0">
        {title}
      </h3>
      <p className="text-sm max-w-md mb-5 m-0 text-[var(--text-secondary)] leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button type="button" className="btn-primary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
