import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import haptics from '../../utils/haptics';

const SEARCH_THRESHOLD = 8;

/*
  Select-only combobox (WAI-ARIA APG pattern). Drop-in for <select>:
  value / onChange(value) / options [{ value, label, disabled? }].
*/
export default function CustomSelect({
  value,
  onChange,
  options = [],
  label,
  ariaLabel,
  placeholder = 'Pilih opsi',
  id,
  name,
  disabled = false,
  required = false,
  searchable,
  size = 'md',
  className = '',
}) {
  const autoId = useId();
  const baseId = id || `select-${autoId.replace(/:/g, '')}`;
  const listId = `${baseId}-listbox`;
  const labelId = `${baseId}-label`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);
  const typeaheadRef = useRef({ text: '', timer: null });

  const normalized = useMemo(
    () => options.map((opt) => (typeof opt === 'object' ? opt : { value: opt, label: String(opt) })),
    [options]
  );
  const showSearch = searchable ?? normalized.length > SEARCH_THRESHOLD;
  const filtered = useMemo(() => {
    if (!showSearch || !query.trim()) return normalized;
    const q = query.trim().toLowerCase();
    return normalized.filter((opt) => String(opt.label).toLowerCase().includes(q));
  }, [normalized, query, showSearch]);

  const selected = normalized.find((opt) => String(opt.value) === String(value ?? ''));

  const openMenu = () => {
    if (disabled) return;
    const idx = filtered.findIndex((opt) => String(opt.value) === String(value ?? ''));
    setActiveIndex(idx >= 0 ? idx : 0);
    setOpen(true);
    haptics.tap();
  };

  const closeMenu = (focusButton = true) => {
    setOpen(false);
    setQuery('');
    if (focusButton) buttonRef.current?.focus();
  };

  const commit = (opt) => {
    if (!opt || opt.disabled) return;
    if (String(opt.value) !== String(value ?? '')) onChange?.(opt.value);
    haptics.tap();
    closeMenu();
  };

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) closeMenu(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    if (showSearch) requestAnimationFrame(() => searchRef.current?.focus());
    return () => document.removeEventListener('pointerdown', onPointerDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const node = listRef.current?.querySelector(`[data-index="${activeIndex}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  const moveActive = (delta) => {
    if (filtered.length === 0) return;
    setActiveIndex((prev) => {
      let next = prev;
      for (let i = 0; i < filtered.length; i += 1) {
        next = (next + delta + filtered.length) % filtered.length;
        if (!filtered[next].disabled) return next;
      }
      return prev;
    });
  };

  const commitSilently = (opt) => {
    if (opt && !opt.disabled && String(opt.value) !== String(value ?? '')) onChange?.(opt.value);
  };

  const typeahead = (char) => {
    const state = typeaheadRef.current;
    clearTimeout(state.timer);
    state.text += char.toLowerCase();
    state.timer = setTimeout(() => {
      state.text = '';
    }, 500);
    const idx = filtered.findIndex((opt) => String(opt.label).toLowerCase().startsWith(state.text));
    if (idx >= 0) {
      if (open) setActiveIndex(idx);
      else commitSilently(filtered[idx]);
    }
  };

  const onKeyDown = (event) => {
    if (disabled) return;
    const { key } = event;

    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        event.preventDefault();
        openMenu();
      } else if (key.length === 1 && /\S/.test(key)) {
        typeahead(key);
      }
      return;
    }

    if (key === 'ArrowDown') {
      event.preventDefault();
      moveActive(1);
    } else if (key === 'ArrowUp') {
      event.preventDefault();
      moveActive(-1);
    } else if (key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
    } else if (key === 'End') {
      event.preventDefault();
      setActiveIndex(filtered.length - 1);
    } else if (key === 'Enter' || (key === ' ' && event.target === buttonRef.current)) {
      event.preventDefault();
      commit(filtered[activeIndex]);
    } else if (key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
    } else if (key === 'Tab') {
      closeMenu(false);
    } else if (!showSearch && key.length === 1 && /\S/.test(key)) {
      typeahead(key);
    }
  };

  const heightClass = size === 'sm' ? 'min-h-[44px] py-2 text-sm' : 'min-h-[48px] py-3 text-[0.9375rem]';
  const activeId = open && activeIndex >= 0 && filtered[activeIndex] ? `${baseId}-opt-${activeIndex}` : undefined;

  return (
    <div ref={rootRef} className={`relative ${className}`} onKeyDown={onKeyDown}>
      {label && (
        <span id={labelId} className="field-label">
          {label}
          {required && <span className="text-[var(--md-error)]"> *</span>}
        </span>
      )}
      <button
        ref={buttonRef}
        type="button"
        id={baseId}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={showSearch ? undefined : activeId}
        aria-labelledby={label ? `${labelId} ${baseId}` : undefined}
        aria-label={!label ? ariaLabel || placeholder : undefined}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={() => (open ? closeMenu() : openMenu())}
        className={`w-full flex items-center justify-between gap-3 px-4 rounded-[var(--shape-sm)] border bg-[var(--bg-input)] text-left transition-colors ${heightClass} ${
          open
            ? 'border-[var(--md-primary)] shadow-[inset_0_0_0_1px_var(--md-primary)]'
            : 'border-[var(--md-outline)] hover:border-[var(--md-on-surface)]'
        } disabled:opacity-60`}
      >
        <span className={`truncate ${selected ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className={`shrink-0 text-[var(--text-secondary)] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {name && <input type="hidden" name={name} value={value ?? ''} />}

      {open && (
        <div className="menu-surface absolute left-0 right-0 z-50 mt-1.5 p-1.5 min-w-[12rem]">
          {showSearch && (
            <div className="relative mb-1.5">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                ref={searchRef}
                type="text"
                role="searchbox"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                aria-label="Cari opsi"
                aria-controls={listId}
                aria-activedescendant={activeId}
                placeholder="Cari..."
                className="w-full min-h-[44px] pl-10 pr-3 rounded-[var(--shape-sm)] bg-[var(--md-surface-container-highest)] border border-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
              />
            </div>
          )}
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-labelledby={label ? labelId : undefined}
            aria-label={!label ? ariaLabel || placeholder : undefined}
            className="max-h-64 overflow-y-auto m-0 p-0 list-none"
          >
            {filtered.length === 0 && (
              <li className="px-3 py-3 text-sm text-[var(--text-muted)]" role="presentation">
                Tidak ada opsi yang cocok dengan pencarian.
              </li>
            )}
            {filtered.map((opt, idx) => {
              const isSelected = String(opt.value) === String(value ?? '');
              const isActive = idx === activeIndex;
              return (
                <li
                  key={`${opt.value}-${idx}`}
                  id={`${baseId}-opt-${idx}`}
                  data-index={idx}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled || undefined}
                  onPointerEnter={() => setActiveIndex(idx)}
                  onClick={() => commit(opt)}
                  className={`flex items-center gap-3 min-h-[44px] px-3 rounded-[var(--shape-sm)] text-sm ${
                    isSelected
                      ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] font-semibold'
                      : 'text-[var(--text-primary)]'
                  } ${isActive && !isSelected ? 'bg-[var(--state-hover)]' : ''} ${
                    isActive ? 'outline-2 outline-offset-[-2px] outline-[var(--md-primary)]/60' : ''
                  } ${opt.disabled ? 'opacity-50' : ''}`}
                >
                  <span className="w-[18px] shrink-0" aria-hidden="true">
                    {isSelected && <Check size={18} />}
                  </span>
                  <span className="truncate">{opt.label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
