import React, { useState } from 'react';
import { Eye, EyeOff, LogIn, ShieldCheck, UserCheck } from 'lucide-react';
import { User } from '../types';
import { authenticateUser } from '../utils/storage';
import { VillageEmblem } from './VillageEmblem';

interface LoginViewProps {
  onLoginSuccess: (user: User) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Masukkan Username / ID Login dan Password terlebih dahulu.');
      return;
    }
    const user = authenticateUser(username, password);
    if (!user) {
      setError('Username / ID Login atau Password tidak sesuai. Silakan periksa kembali.');
      return;
    }
    onLoginSuccess(user);
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] flex flex-col">
      {/* Top institutional bar */}
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <VillageEmblem className="w-8 h-8 shrink-0" />
            <span className="font-bold text-lg tracking-tight text-[#14532D] whitespace-nowrap">
              SIPRESA Desa
            </span>
          </div>
          <span className="text-xs sm:text-sm text-slate-600 whitespace-nowrap">
            Sistem Presensi &amp; LHKP Staff Desa
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          {/* Left Institutional Panel */}
          <div className="lg:col-span-6 bg-[#14532D] text-white p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-8">
                <div className="bg-white/10 p-2.5 rounded-lg">
                  <VillageEmblem className="w-9 h-9" />
                </div>
                <div>
                  <div className="text-xs text-emerald-200 font-medium">
                    Pemerintahan Desa Digital
                  </div>
                  <div className="text-base font-semibold tracking-tight">
                    Administrasi Kepegawaian Desa
                  </div>
                </div>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold leading-snug text-white mb-4">
                Presensi Harian &amp; Laporan Kinerja Staff Desa
              </h1>
              <p className="text-emerald-100/90 text-sm sm:text-base leading-relaxed mb-8">
                Catat kehadiran harian secara tertib, kelola izin atau dinas luar dengan bukti foto, dan susun Laporan Hasil Kinerja Staff Desa (LHKP) sesuai format resmi.
              </p>

              <div className="space-y-4 border-t border-emerald-800 pt-6 text-sm text-emerald-100">
                <div className="flex items-start gap-3">
                  <UserCheck className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">Portal Staff Desa</div>
                    <div className="text-emerald-100/80 text-xs mt-0.5">
                      Masuk dengan Username/ID dan Password yang didaftarkan oleh Admin Desa.
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">Konsol Admin Desa</div>
                    <div className="text-emerald-100/80 text-xs mt-0.5">
                      Kelola akun staff desa, pantau presensi harian, dan unduh rekap gabungan bulanan.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-emerald-800/80 text-xs text-emerald-200/90 flex items-center justify-between gap-4">
              <span>Jam Masuk: 07.30 WIB</span>
              <span aria-hidden="true">·</span>
              <span>Jam Pulang: 16.00 WIB</span>
            </div>
          </div>

          {/* Right Login Form */}
          <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center bg-white">
            <div className="max-w-md w-full mx-auto">
              <h2 className="text-2xl font-bold text-slate-900 mb-1.5">Masuk ke Akun Anda</h2>
              <p className="text-sm text-slate-600 mb-7">
                Gunakan Username / ID Login dan Password yang terdaftar di sistem desa.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Username / ID Login
                  </label>
                  <input
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: 1111 atau username staff"
                    autoComplete="username"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password"
                      autoComplete="current-password"
                      className="w-full px-3.5 py-2.5 pr-11 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800 rounded-md"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Masuk Sistem</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
