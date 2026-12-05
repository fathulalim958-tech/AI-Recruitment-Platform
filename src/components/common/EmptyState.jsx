import React from 'react';
import haptics from '../../utils/haptics';

export default function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="surface-card p-8 sm:p-12 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div
          className="w-14 h-14 rounded-[var(--shape-lg)] flex items-center justify-center mb-4 bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]"
          aria-hidden="true"
        >
          <Icon size={26} />
        </div>
      )}
      <h3 className="font-display text-xl font-semibold text-[var(--text-primary)] mb-1.5 m-0">{title}</h3>
      <p className="text-sm max-w-md mb-6 m-0 text-[var(--text-secondary)] leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            haptics.confirm();
            onAction();
          }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
