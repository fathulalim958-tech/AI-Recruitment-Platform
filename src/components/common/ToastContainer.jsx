import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export default function ToastContainer() {
  const { toasts, removeToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : Info;
        const accent =
          toast.type === 'success'
            ? 'text-emerald-500 border-emerald-500/30'
            : toast.type === 'error'
              ? 'text-rose-500 border-rose-500/30'
              : 'text-blue-500 border-blue-500/30';

        return (
          <div
            key={toast.id}
            className={`surface-card flex items-start gap-3 p-3.5 shadow-lg border ${accent}`}
            role="status"
          >
            <Icon size={18} className="shrink-0 mt-0.5" />
            <p className="text-sm flex-1 m-0" style={{ color: 'var(--text-primary)' }}>
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="opacity-60 hover:opacity-100 cursor-pointer bg-transparent border-0 p-0"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Close notification"
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
