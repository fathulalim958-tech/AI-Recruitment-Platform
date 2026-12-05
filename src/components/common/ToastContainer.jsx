import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export default function ToastContainer() {
  const { toasts, removeToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] sm:w-full"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : Info;
        const tone =
          toast.type === 'success'
            ? 'border-[var(--color-primary-border)] text-[var(--color-primary)]'
            : toast.type === 'error'
              ? 'border-[var(--primitive-crimson-200)] text-[var(--color-danger)]'
              : 'border-[var(--border-subtle)] text-[var(--text-secondary)]';

        return (
          <div
            key={toast.id}
            className={`surface-floating flex items-start gap-3 p-3.5 border ${tone}`}
            role="status"
          >
            <Icon size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm flex-1 m-0 text-[var(--text-primary)] leading-snug">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="w-8 h-8 -my-1.5 -mr-1.5 rounded-md bg-transparent border-0 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] inline-flex items-center justify-center shrink-0"
              aria-label="Tutup notifikasi"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
