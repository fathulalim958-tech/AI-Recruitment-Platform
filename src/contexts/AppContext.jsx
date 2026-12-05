import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getAuthToken, setAuthToken } from '../services/api/client';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [candidateProfile, setCandidateProfile] = useState(null);
  const [companyProfile, setCompanyProfile] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [health, setHealth] = useState({ status: 'loading', aiConfigured: false });
  const [toasts, setToasts] = useState([]);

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
