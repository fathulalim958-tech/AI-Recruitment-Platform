import React from 'react';

export default function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="surface-card p-10 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
        >
          <Icon size={24} />
        </div>
      )}
      <h3 className="text-base font-semibold mb-1.5 m-0">{title}</h3>
      <p className="text-sm max-w-md mb-5 m-0" style={{ color: 'var(--text-secondary)' }}>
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
