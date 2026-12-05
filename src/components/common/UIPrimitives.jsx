import React from 'react';
import { Bot, X } from 'lucide-react';

export function BrandLogo({ dark = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-xs ${
          dark ? 'bg-white text-[#0f2143]' : 'bg-[#2563eb] text-white'
        }`}
      >
        <Bot size={20} />
      </div>
      <span className={`text-lg font-extrabold tracking-tight ${dark ? 'text-white' : 'text-[#0f172a]'}`}>
        AI <span className={dark ? 'text-blue-400' : 'text-[#2563eb]'}>Recruitment</span>
      </span>
    </div>
  );
}

export function ScoreRing({ score = 0, size = 120, strokeWidth = 10, subtitle = '/100', color = '#10b981' }) {
  const num = Math.max(0, Math.min(100, Number(score) || 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (num / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-extrabold text-[#0f172a] leading-none">{num}</span>
        {subtitle && <span className="text-[11px] font-semibold text-slate-500 mt-1">{subtitle}</span>}
      </div>
    </div>
  );
}

export function StatusBadge({ status }) {
  const s = String(status || '').toLowerCase();
  let cls = 'bg-slate-100 text-slate-700';
  let label = status;

  if (['active', 'aktif', 'completed', 'selesai', 'accepted', 'shortlisted', 'interview completed'].includes(s)) {
    cls = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    if (s === 'active') label = 'Aktif';
    if (s === 'completed') label = 'Selesai';
  } else if (['in_progress', 'interview pending', 'cv screening', 'hr review', 'applied'].includes(s)) {
    cls = 'bg-blue-50 text-blue-700 border border-blue-200';
    if (s === 'in_progress') label = 'Berlangsung';
  } else if (['inactive', 'nonaktif', 'rejected', 'archived', 'abandoned'].includes(s)) {
    cls = 'bg-rose-50 text-rose-700 border border-rose-200';
    if (s === 'inactive') label = 'Nonaktif';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cls}`}>
      {label}
    </span>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0f172a] m-0">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 mt-1 m-0">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Modal({ open, title, onClose, children, maxWidth = 'max-w-2xl' }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className={`enterprise-card w-full ${maxWidth} p-6 max-h-[90vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200">
          <h3 className="text-lg font-bold m-0">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg bg-transparent border-0 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
