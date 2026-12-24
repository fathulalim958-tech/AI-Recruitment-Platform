import React, { useEffect, useState } from 'react';
import { ArrowLeft, User, Building2, Loader2, Eye, EyeOff, AlertCircle, Check, Zap } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api/client';
import { BrandLogo } from '../components/common/UIPrimitives';
import ThemeToggle from '../components/common/ThemeToggle';
import haptics from '../utils/haptics';

export default function AuthPage({
  initialMode = 'login',
  initialRole = 'user',
  onBackToLanding,
  onSuccess,
}) {
  const { login, quickLogin, register, addToast } = useApp();
  const urlResetToken =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('resetToken') || ''
      : '';
  const [mode, setMode] = useState(urlResetToken ? 'reset' : initialMode);
  const [resetToken, setResetToken] = useState(urlResetToken);
  const [role, setRole] = useState(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [quickLoadingRole, setQuickLoadingRole] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [authMeta, setAuthMeta] = useState({ hasCompany: false, companyName: null });

  useEffect(() => {
    let active = true;
    api
      .getAuthMeta()
      .then((meta) => {
        if (!active || !meta) return;
        setAuthMeta(meta);
        if (meta.hasCompany && role === 'company' && mode === 'register') {
          setRole('user');
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mode, role]);

  const handleQuickLogin = async (targetRole) => {
    haptics.confirm();
    setErrorMsg('');
    try {
      setQuickLoadingRole(targetRole);
      const loggedUser = await quickLogin(targetRole);
      addToast(
        targetRole === 'company'
          ? 'Berhasil masuk cepat ke Portal Perusahaan / HR.'
          : 'Berhasil masuk cepat sebagai Kandidat.',
        'success'
      );
      onSuccess(loggedUser);
    } catch (err) {
      haptics.warning();
      setErrorMsg(err.message || 'Gagal melakukan login cepat.');
    } finally {
      setQuickLoadingRole(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    haptics.confirm();
    setErrorMsg('');

    if ((mode === 'register' || mode === 'reset') && password !== passwordConfirmation) {
      haptics.warning();
      setErrorMsg('Konfirmasi kata sandi tidak cocok. Periksa kembali isian Anda.');
      return;
    }

    try {
      setSubmitting(true);
      if (mode === 'forgot') {
        const res = await api.forgotPassword({ email });
        addToast(
          res?.message || 'Jika email terdaftar, tautan reset kata sandi telah dikirim.',
          'success'
        );
        setMode('login');
      } else if (mode === 'reset') {
        const res = await api.resetPassword({
          token: resetToken,
          newPassword: password,
          confirmPassword: passwordConfirmation,
        });
        addToast(
          res?.message || 'Kata sandi berhasil diatur ulang. Silakan masuk.',
          'success'
        );
        if (typeof window !== 'undefined' && window.history?.replaceState) {
          const url = new URL(window.location.href);
          url.searchParams.delete('resetToken');
          window.history.replaceState({}, '', url.pathname + url.search);
        }
        setResetToken('');
        setPassword('');
        setPasswordConfirmation('');
        setMode('login');
      } else if (mode === 'login') {
        const loggedUser = await login({ email, password });
        addToast('Anda berhasil masuk ke akun.', 'success');
        onSuccess(loggedUser);
      } else {
        const createdUser = await register({
          role,
          name,
          email,
          password,
          passwordConfirmation,
        });
        addToast('Akun berhasil dibuat. Selamat datang di AI Recruitment.', 'success');
        onSuccess(createdUser);
      }
    } catch (err) {
      haptics.warning();
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] flex flex-col justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full mx-auto space-y-5">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onBackToLanding();
            }}
            className="btn-ghost px-3 text-sm"
          >
            <ArrowLeft size={18} aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </button>
          <div className="flex items-center gap-2">
            <BrandLogo />
            <ThemeToggle />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 surface-card overflow-hidden">
          <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between p-8 bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]">
            <div className="space-y-4">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[var(--md-surface-container-lowest)] text-[var(--text-primary)]">
                {mode === 'login' ? 'Akses Ruang Kerja' : 'Pendaftaran Akun'}
              </span>
              <h2 className="font-display text-3xl font-semibold text-[var(--md-on-secondary-container)] leading-tight m-0">
                {mode === 'login'
                  ? `Portal Rekrutmen ${authMeta.companyName || 'Perusahaan'}`
                  : role === 'company'
                    ? 'Inisialisasi portal HR perusahaan.'
                    : `Mulai melamar di ${authMeta.companyName || 'perusahaan kami'}.`}
              </h2>
              <p className="text-sm opacity-90 leading-relaxed m-0">
                {role === 'company'
                  ? 'Kelola seluruh lowongan internal, seleksi CV pelamar berbasis fakta, dan tinjau hasil wawancara AI dalam satu dashboard HR.'
                  : 'Unggah CV Anda, pilih posisi yang sedang dibuka perusahaan ini, lalu ikuti wawancara AI 3D berbasis suara secara langsung.'}
              </p>
            </div>

            <div className="pt-6 border-t border-[var(--md-on-secondary-container)]/15 text-xs opacity-85">
              Data profil dan riwayat wawancara Anda tersimpan aman pada akun masing-masing.
            </div>
          </aside>

          <main className="lg:col-span-7 p-6 sm:p-8 space-y-5">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] m-0">
                {mode === 'login' ? 'Masuk ke Akun' : 'Daftar sebagai Kandidat'}
              </h1>
              <p className="text-sm text-[var(--text-secondary)] m-0">
                {mode === 'login'
                  ? 'Gunakan login cepat di bawah atau masukkan email dan kata sandi Anda.'
                  : authMeta.hasCompany
                    ? `Platform ini dikelola oleh ${authMeta.companyName}. Silakan buat akun kandidat untuk melamar posisi terbuka.`
                    : 'Pilih peran akun Anda terlebih dahulu sebelum mengisi formulir.'}
              </p>
            </div>

            {mode === 'login' && (
              <div className="p-4 rounded-2xl bg-[var(--md-surface-container)] border border-[var(--card-border)] space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--md-primary)]">
                  <Zap size={14} aria-hidden="true" />
                  <span>Login Cepat (1 Klik)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={Boolean(quickLoadingRole) || submitting}
                    onClick={() => handleQuickLogin('user')}
                    className="btn-tonal w-full text-xs sm:text-sm min-h-[44px]"
                  >
                    {quickLoadingRole === 'user' ? (
                      <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <User size={16} aria-hidden="true" />
                    )}
                    <span>Masuk Cepat Kandidat</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(quickLoadingRole) || submitting}
                    onClick={() => handleQuickLogin('company')}
                    className="btn-secondary w-full text-xs sm:text-sm min-h-[44px]"
                  >
                    {quickLoadingRole === 'company' ? (
                      <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Building2 size={16} aria-hidden="true" />
                    )}
                    <span>Masuk Cepat Perusahaan</span>
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && !authMeta.hasCompany && (
              <div
                className="grid grid-cols-2 p-1 rounded-full border border-[var(--md-outline)] bg-[var(--md-surface-container)]"
                role="group"
                aria-label="Pilih peran akun"
              >
                <button
                  type="button"
                  aria-pressed={role === 'user'}
                  onClick={() => {
                    haptics.tap();
                    setRole('user');
                  }}
                  className={`min-h-[44px] flex items-center justify-center gap-2 py-2 px-3 rounded-full text-sm font-semibold border-0 transition-colors ${
                    role === 'user'
                      ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                      : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {role === 'user' ? <Check size={16} aria-hidden="true" /> : <User size={16} aria-hidden="true" />}
                  <span>Pencari Kerja</span>
                </button>
                <button
                  type="button"
                  aria-pressed={role === 'company'}
                  onClick={() => {
                    haptics.tap();
                    setRole('company');
                  }}
                  className={`min-h-[44px] flex items-center justify-center gap-2 py-2 px-3 rounded-full text-sm font-semibold border-0 transition-colors ${
                    role === 'company'
                      ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                      : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {role === 'company' ? <Check size={16} aria-hidden="true" /> : <Building2 size={16} aria-hidden="true" />}
                  <span>Perusahaan</span>
                </button>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-4 rounded-2xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] text-sm flex items-start gap-2.5"
              >
                <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="field-label">
                    {role === 'company' ? 'Nama Perusahaan' : 'Nama Lengkap'}
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    className="input-field"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      role === 'company' ? 'Nama resmi perusahaan' : 'Nama lengkap sesuai CV'
                    }
                    autoComplete={role === 'company' ? 'organization' : 'name'}
                    required
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="field-label">
                  {mode === 'register' && role === 'company' ? 'Email Perusahaan' : 'Alamat Email'}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  className="input-field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@domain.com"
                  autoComplete="email"
                  required
                />
              </div>

              {mode !== 'forgot' && (
                <div>
                  <label htmlFor="auth-password" className="field-label">
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      className="input-field pr-12"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'register' || mode === 'reset' ? 'Minimal 8 karakter' : 'Masukkan kata sandi'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      minLength={mode === 'register' || mode === 'reset' ? 8 : 1}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => {
                        haptics.tap();
                        setShowPassword((prev) => !prev);
                      }}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="icon-btn absolute right-1 top-1/2 -translate-y-1/2"
                    >
                      {showPassword ? (
                        <EyeOff size={18} aria-hidden="true" />
                      ) : (
                        <Eye size={18} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'login' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      setMode('forgot');
                      setErrorMsg('');
                    }}
                    className="text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
              )}

              {(mode === 'register' || mode === 'reset') && (
                <div>
                  <label htmlFor="auth-password-confirm" className="field-label">
                    Konfirmasi Kata Sandi
                  </label>
                  <input
                    id="auth-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    className="input-field"
                    value={passwordConfirmation}
                    onChange={(e) => setPasswordConfirmation(e.target.value)}
                    placeholder="Ketik ulang kata sandi"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
              )}

              <button type="submit" className="btn-primary w-full" disabled={submitting}>
                {submitting && <Loader2 size={17} className="animate-spin" aria-hidden="true" />}
                <span>
                  {submitting
                    ? 'Memproses...'
                    : mode === 'forgot'
                      ? 'Kirim Tautan Reset'
                      : mode === 'reset'
                        ? 'Simpan Kata Sandi Baru'
                        : mode === 'login'
                          ? 'Masuk ke Dashboard'
                          : role === 'company'
                            ? 'Daftarkan Perusahaan'
                            : 'Buat Akun Pencari Kerja'}
                </span>
              </button>
            </form>

            <div className="text-sm text-[var(--text-secondary)] pt-4 border-t border-[var(--card-border)] flex flex-wrap items-center justify-between gap-2">
              <span>{mode === 'login' ? 'Belum punya akun?' : 'Sudah memiliki akun?'}</span>
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setMode(mode === 'login' ? 'register' : 'login');
                  setErrorMsg('');
                }}
                className="btn-ghost px-3 text-sm"
              >
                {mode === 'login' ? 'Daftar akun baru' : 'Masuk ke akun yang ada'}
              </button>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
