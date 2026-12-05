import React, { useEffect, useRef } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import haptics from '../../utils/haptics';

export default function ToastContainer() {
  const { toasts, removeToast } = useApp();
  const seenRef = useRef(new Set());

  useEffect(() => {
    toasts.forEach((toast) => {
      if (seenRef.current.has(toast.id)) return;
      seenRef.current.add(toast.id);
      if (toast.type === 'success') haptics.success();
      else if (toast.type === 'error') haptics.warning();
    });
  }, [toasts]);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed left-4 right-4 sm:left-auto sm:right-6 bottom-[calc(6.5rem+env(safe-area-inset-bottom,0px))] min-[600px]:bottom-6 z-[80] flex flex-col gap-2.5 sm:w-full sm:max-w-sm"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon = toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertCircle : Info;
        const iconTone =
          toast.type === 'success'
            ? 'text-[var(--md-inverse-primary)]'
            : toast.type === 'error'
              ? 'text-[var(--md-inverse-error)]'
              : 'text-[var(--md-inverse-on-surface)]';

        return (
          <div
            key={toast.id}
            className="sheet-surface flex items-start gap-3 py-3 pl-4 pr-2 rounded-[var(--shape-md)] bg-[var(--md-inverse-surface)] text-[var(--md-inverse-on-surface)] shadow-[var(--card-shadow-elevated)]"
            role="status"
          >
            <Icon size={20} className={`shrink-0 mt-0.5 ${iconTone}`} aria-hidden="true" />
            <p className="text-sm flex-1 m-0 leading-snug py-0.5">{toast.message}</p>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="w-11 h-11 -my-2 rounded-full bg-transparent border-0 text-[var(--md-inverse-on-surface)] hover:bg-[color-mix(in_srgb,var(--md-inverse-on-surface)_12%,transparent)] inline-flex items-center justify-center shrink-0"
              aria-label="Tutup notifikasi"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
