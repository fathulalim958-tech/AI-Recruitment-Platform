import React, { useState } from 'react';
import { ArrowLeft, User, Building2, Loader2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { BrandLogo } from '../components/common/UIPrimitives';

export default function AuthPage({ initialMode = 'login', initialRole = 'user', onBackToLanding, onSuccess }) {
  const { login, register, addToast } = useApp();
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (mode === 'register' && password !== passwordConfirmation) {
      setErrorMsg('Konfirmasi password tidak cocok.');
      return;
    }

    try {
      setSubmitting(true);
      if (mode === 'login') {
        const loggedUser = await login({ email, password });
        addToast('Berhasil masuk!', 'success');
        onSuccess(loggedUser);
      } else {
        const createdUser = await register({
          role,
          name,
          email,
          password,
          passwordConfirmation,
        });
        addToast('Pendaftaran berhasil! Selamat datang di AI Recruitment.', 'success');
        onSuccess(createdUser);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#2563eb] bg-transparent border-0 cursor-pointer"
          >
            <ArrowLeft size={15} />
            <span>Kembali ke Beranda</span>
          </button>
          <BrandLogo />
        </div>

        <div className="enterprise-card p-7 sm:p-8 space-y-5">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-extrabold m-0">
              {mode === 'login' ? 'Masuk ke Akun Anda' : 'Buat Akun Baru'}
            </h1>
            <p className="text-xs text-slate-500 m-0">
              {mode === 'login'
                ? 'Masukkan email dan password terdaftar untuk mengakses dashboard.'
                : 'Pilih peran akun Anda untuk memulai.'}
            </p>
          </div>

          {mode === 'register' && (
            <div className="grid grid-cols-2 gap-2.5 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => setRole('user')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-bold border-0 cursor-pointer transition-all ${
                  role === 'user'
                    ? 'bg-white text-[#2563eb] shadow-xs'
                    : 'bg-transparent text-slate-600'
                }`}
              >
                <User size={15} />
                <span>User (Pencari Kerja)</span>
              </button>
              <button
                type="button"
                onClick={() => setRole('company')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-bold border-0 cursor-pointer transition-all ${
                  role === 'company'
                    ? 'bg-white text-[#0f2143] shadow-xs'
                    : 'bg-transparent text-slate-600'
                }`}
              >
                <Building2 size={15} />
                <span>Perusahaan</span>
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {role === 'company' ? 'Nama Perusahaan *' : 'Nama Lengkap *'}
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={role === 'company' ? 'Contoh: PT Teknologi Maju' : 'Contoh: Andi Pratama'}
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {mode === 'register' && role === 'company' ? 'Email Perusahaan *' : 'Alamat Email *'}
              </label>
              <input
                type="email"
                className="input-field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password *
              </label>
              <input
                type="password"
                className="input-field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                minLength={mode === 'register' ? 8 : 1}
                required
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Konfirmasi Password *
                </label>
                <input
                  type="password"
                  className="input-field"
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  placeholder="Ulangi password Anda"
                  minLength={8}
                  required
                />
              </div>
            )}

            <button type="submit" className="btn-primary w-full py-2.5" disabled={submitting}>
              {submitting && <Loader2 size={16} className="animate-spin" />}
              <span>{mode === 'login' ? 'Masuk' : 'Daftar Sekarang'}</span>
            </button>
          </form>

          <div className="text-center text-xs text-slate-600 pt-2 border-t border-slate-100">
            {mode === 'login' ? (
              <>
                Belum memiliki akun?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg('');
                  }}
                  className="font-bold text-[#2563eb] bg-transparent border-0 cursor-pointer"
                >
                  Daftar di sini
                </button>
              </>
            ) : (
              <>
                Sudah punya akun?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                  }}
                  className="font-bold text-[#2563eb] bg-transparent border-0 cursor-pointer"
                >
                  Masuk di sini
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
