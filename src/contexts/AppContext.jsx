import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getAuthToken, setAuthToken } from '../services/api/client';

const AppContext = createContext(null);
const THEME_STORAGE_KEY = 'ai-recruitment-theme';

function getStoredTheme() {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    if (value === 'light' || value === 'dark' || value === 'system') return value;
  } catch {
    // Fallback when storage is unavailable
  }
  return 'system';
}

function getSystemPrefersDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function AppProvider({ children }) {
  const [theme, setThemeState] = useState(getStoredTheme);
  const [systemPrefersDark, setSystemPrefersDark] = useState(getSystemPrefersDark);
  const [user, setUser] = useState(null);
  const [candidateProfile, setCandidateProfile] = useState(null);
  const [companyProfile, setCompanyProfile] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [health, setHealth] = useState({ status: 'loading', aiConfigured: false });
  const [toasts, setToasts] = useState([]);

  const resolvedTheme = theme === 'system' ? (systemPrefersDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event) => setSystemPrefersDark(event.matches);
    if (media.addEventListener) {
      media.addEventListener('change', handleChange);
      return () => media.removeEventListener('change', handleChange);
    }
    media.addListener(handleChange);
    return () => media.removeListener(handleChange);
  }, []);

  const setTheme = useCallback((nextTheme) => {
    const valid = nextTheme === 'light' || nextTheme === 'dark' || nextTheme === 'system' ? nextTheme : 'system';
    setThemeState(valid);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, valid);
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshMe = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setCandidateProfile(null);
      setCompanyProfile(null);
      setAuthLoading(false);
      return null;
    }
    try {
      const data = await api.getMe();
      setUser(data.user);
      setCandidateProfile(data.candidateProfile || null);
      setCompanyProfile(data.companyProfile || null);
      setNotifications(data.notifications || []);
      return data;
    } catch {
      setAuthToken('');
      setUser(null);
      setCandidateProfile(null);
      setCompanyProfile(null);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setHealth({ status: 'offline', aiConfigured: false }));
    refreshMe();
  }, [refreshMe]);

  const login = useCallback(async (credentials) => {
    const data = await api.login(credentials);
    setAuthToken(data.token);
    setUser(data.user);
    setCandidateProfile(data.candidateProfile || null);
    setCompanyProfile(data.companyProfile || null);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await api.register(payload);
    setAuthToken(data.token);
    setUser(data.user);
    setCandidateProfile(data.candidateProfile || null);
    setCompanyProfile(data.companyProfile || null);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // ignore network error on logout
    }
    setAuthToken('');
    setUser(null);
    setCandidateProfile(null);
    setCompanyProfile(null);
    setNotifications([]);
  }, []);

  const markNotificationsRead = useCallback(async () => {
    await api.markNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }, []);

  return (
    <AppContext.Provider
      value={{
        theme,
        resolvedTheme,
        setTheme,
        toggleTheme,
        user,
        candidateProfile,
        setCandidateProfile,
        companyProfile,
        setCompanyProfile,
        notifications,
        markNotificationsRead,
        authLoading,
        health,
        login,
        register,
        logout,
        refreshMe,
        toasts,
        addToast,
        removeToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
