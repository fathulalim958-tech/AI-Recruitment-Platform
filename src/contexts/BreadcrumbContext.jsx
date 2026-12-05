import React, { createContext, useContext, useEffect, useState } from 'react';

const BreadcrumbContext = createContext(null);

export function BreadcrumbProvider({ children }) {
  const [detailTitle, setDetailTitle] = useState('');
  return (
    <BreadcrumbContext.Provider value={{ detailTitle, setDetailTitle }}>
      {children}
    </BreadcrumbContext.Provider>
  );
}

export function useBreadcrumbTitle(title) {
  const ctx = useContext(BreadcrumbContext);
  const setDetailTitle = ctx?.setDetailTitle;

  useEffect(() => {
    if (!setDetailTitle) return undefined;
    setDetailTitle(title || '');
    return () => setDetailTitle('');
  }, [title, setDetailTitle]);
}

export function useCurrentBreadcrumbTitle() {
  const ctx = useContext(BreadcrumbContext);
  return ctx?.detailTitle || '';
}
