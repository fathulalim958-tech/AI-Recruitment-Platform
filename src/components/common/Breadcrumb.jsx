import React from 'react';
import { ChevronRight, Home } from 'lucide-react';
import haptics from '../../utils/haptics';

export default function Breadcrumb({ items = [] }) {
  if (!items.length) return null;

  const lastIndex = items.length - 1;
  const collapseMiddleOnMobile = items.length > 2;

  // On <600px, when >2 segments exist, keep root (index 0), optional clickable parent of leaf, and current leaf.
  const clickableParentIndex =
    items.length > 3 && typeof items[lastIndex - 1]?.onClick === 'function' ? lastIndex - 1 : -1;

  const handleItemClick = (onClick) => {
    if (!onClick) return;
    haptics.tap();
    onClick();
  };

  return (
    <nav
      aria-label="Breadcrumb"
      className="w-full min-w-0 max-w-full overflow-x-clip"
    >
      <ol className="m-0 p-0 list-none flex items-center gap-1 min-w-0 max-w-full text-xs sm:text-[0.8125rem]">
        {items.map((item, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === lastIndex;
          const isClickable = !isLast && typeof item.onClick === 'function';

          const hideOnMobile =
            collapseMiddleOnMobile && !isFirst && !isLast && idx !== clickableParentIndex;
          const showEllipsisBefore =
            collapseMiddleOnMobile &&
            ((clickableParentIndex !== -1 && idx === clickableParentIndex) ||
              (clickableParentIndex === -1 && isLast));

          return (
            <React.Fragment key={item.id || `${item.label}-${idx}`}>
              {showEllipsisBefore && (
                <li
                  aria-hidden="true"
                  className="min-[600px]:hidden inline-flex items-center gap-1 text-[var(--md-on-surface-muted)] shrink-0 select-none"
                >
                  <ChevronRight size={14} className="text-[var(--md-outline)] shrink-0" />
                  <span className="px-1.5 py-0.5 rounded-full bg-[var(--md-surface-container)] font-semibold">
                    ...
                  </span>
                </li>
              )}

              <li
                className={`${
                  hideOnMobile ? 'hidden min-[600px]:inline-flex' : 'inline-flex'
                } items-center gap-1 ${
                  isLast ? 'min-w-0 flex-initial' : 'shrink-0 max-w-[11rem] sm:max-w-[15rem]'
                }`}
              >
                {!isFirst && (
                  <ChevronRight
                    size={14}
                    aria-hidden="true"
                    className="text-[var(--md-outline)] shrink-0"
                  />
                )}

                {isLast ? (
                  <span
                    aria-current="page"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--md-secondary-container)]/65 text-[var(--md-on-surface)] font-semibold truncate max-w-full"
                    title={item.label}
                  >
                    {isFirst && (
                      <Home
                        size={14}
                        className="shrink-0 text-[var(--md-primary)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate">{item.label}</span>
                  </span>
                ) : isClickable ? (
                  <button
                    type="button"
                    onClick={() => handleItemClick(item.onClick)}
                    aria-label={isFirst ? `Kembali ke ${item.label}` : item.label}
                    title={item.label}
                    className={`relative inline-flex items-center gap-1.5 min-h-[36px] rounded-full border-0 bg-transparent text-[var(--md-on-surface-variant)] hover:bg-[var(--state-hover)] hover:text-[var(--md-on-surface)] active:bg-[var(--state-pressed)] font-medium transition-colors max-w-full after:content-[''] after:absolute after:-inset-y-1 after:inset-x-0 ${
                      isFirst && collapseMiddleOnMobile && clickableParentIndex !== -1
                        ? 'px-2 min-w-[36px] justify-center min-[600px]:px-2.5'
                        : 'px-2.5'
                    }`}
                  >
                    {isFirst && (
                      <Home
                        size={14}
                        className="shrink-0 text-[var(--md-primary)]"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`truncate ${
                        isFirst && collapseMiddleOnMobile && clickableParentIndex !== -1
                          ? 'hidden min-[600px]:inline'
                          : ''
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                ) : (
                  <span
                    className="inline-flex items-center px-2 py-1 text-[var(--md-on-surface-muted)] font-medium truncate max-w-full"
                    title={item.label}
                  >
                    {item.label}
                  </span>
                )}
              </li>
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
