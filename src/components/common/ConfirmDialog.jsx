import React, { useEffect, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import haptics from '../../utils/haptics';

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  variant = 'danger',
  onConfirm,
  onCancel,
}) {
  const onCancelRef = useRef(onCancel);

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    if (!open) return undefined;
    if (variant === 'danger') haptics.warning();
    else haptics.tap();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onCancelRef.current?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, variant]);

  if (!open) return null;

  const handleConfirm = () => {
    haptics.confirm();
    onConfirm();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[var(--bg-backdrop)] sm:p-4"
      onClick={onCancel}
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="sheet-surface w-full sm:max-w-md bg-[var(--md-surface-container-high)] rounded-t-[var(--shape-xxl)] sm:rounded-[var(--shape-xxl)] p-6 shadow-[var(--card-shadow-elevated)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
                variant === 'danger'
                  ? 'bg-[var(--md-error-container)] text-[var(--md-on-error-container)]'
                  : 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
              }`}
              aria-hidden="true"
            >
              <AlertTriangle size={20} />
            </div>
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)] m-0">{title}</h2>
          </div>
          <button type="button" onClick={onCancel} className="icon-btn -mt-1 -mr-2" aria-label="Tutup dialog">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-[var(--text-secondary)] mb-6 m-0">{description}</p>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
          <button type="button" className="btn-ghost" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={variant === 'danger' ? 'btn-danger' : 'btn-primary'}
            onClick={handleConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
