import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  ClipboardList,
  Clock,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { AttendanceRecord, LhkpEntry, User } from '../types';
import {
  calculateLateMinutes,
  calculateWorkMinutes,
  formatAngkaIndonesia,
  formatPeriodeBulan,
  formatTimeDot,
  getCurrentMonthString,
  getCurrentTimeHHMM,
  getTodayDateString,
  isCheckInAvailable,
  isCheckOutAvailable,
  isLateTime,
  summarizeMonthlyAttendance,
} from '../utils/format';
import { generateId, getAttendance, getLhkp, saveAttendance, saveLhkp } from '../utils/storage';
import { StaffAttendancePanel } from './StaffAttendancePanel';
import { StaffLhkpPanel } from './StaffLhkpPanel';
import { StaffMonthlyRecapPanel } from './StaffMonthlyRecapPanel';
import { VillageEmblem } from './VillageEmblem';

interface StaffDashboardProps {
  user: User;
  onLogout: () => void;
}

type StaffTab = 'beranda' | 'lhkp' | 'rekap';

export const StaffDashboard: React.FC<StaffDashboardProps> = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState<StaffTab>('beranda');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [records, setRecords] = useState<AttendanceRecord[]>(() => getAttendance(user.id));
  const [lhkpEntries, setLhkpEntries] = useState<LhkpEntry[]>(() => getLhkp(user.id));
  const [quickFeedback, setQuickFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const currentMonth = getCurrentMonthString(now);
  const todayStr = getTodayDateString(now);
  const todayRecord = records.find((r) => r.date === todayStr);
  const summary = useMemo(
    () => summarizeMonthlyAttendance(records, currentMonth, now),
    [records, currentMonth, now]
  );

  const handleSaveRecords = (next: AttendanceRecord[]) => {
    setRecords(next);
    saveAttendance(user.id, next);
  };

  const handleSaveLhkp = (next: LhkpEntry[]) => {
    setLhkpEntries(next);
    saveLhkp(user.id, next);
  };

  const handleQuickCheckIn = () => {
    setQuickFeedback(null);
    if (todayRecord) {
      setQuickFeedback({
        type: 'error',
        text: 'Anda sudah melakukan presensi hari ini. Tidak bisa absen masuk 2 kali di hari yang sama.',
      });
      return;
    }
    if (!isCheckInAvailable(now)) {
      setQuickFeedback({
        type: 'error',
        text: 'Tombol Absen Masuk aktif mulai pukul 07.30.',
      });
      return;
    }
    const timeHHMM = getCurrentTimeHHMM(now);
    const late = isLateTime(timeHHMM);
    const lateMins = calculateLateMinutes(timeHHMM);
    const newRec: AttendanceRecord = {
      id: generateId('att'),
      userId: user.id,
      date: todayStr,
      status: 'Hadir',
      checkIn: timeHHMM,
      checkOut: null,
      isLate: late,
      lateMinutes: lateMins,
      workMinutes: 0,
      keterangan: '',
      buktiFoto: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    handleSaveRecords([newRec, ...records]);
    setQuickFeedback({
      type: 'success',
      text: late
        ? `Absen Masuk tercatat pukul ${formatTimeDot(timeHHMM)} (Terlambat ${lateMins} menit).`
        : `Absen Masuk berhasil dicatat pukul ${formatTimeDot(timeHHMM)}.`,
    });
  };

  const handleQuickCheckOut = () => {
    setQuickFeedback(null);
    if (!todayRecord || todayRecord.status !== 'Hadir' || !todayRecord.checkIn) {
      setQuickFeedback({
        type: 'error',
        text: 'Anda belum melakukan Absen Masuk hari ini.',
      });
      return;
    }
    if (todayRecord.checkOut) {
      setQuickFeedback({
        type: 'error',
        text: 'Anda sudah melakukan Absen Pulang hari ini.',
      });
      return;
    }
    if (!isCheckOutAvailable(now)) {
      setQuickFeedback({
        type: 'error',
        text: 'Tombol Absen Pulang aktif mulai pukul 16.00.',
      });
      return;
    }
    const timeHHMM = getCurrentTimeHHMM(now);
    const updated: AttendanceRecord = {
      ...todayRecord,
      checkOut: timeHHMM,
      updatedAt: now.toISOString(),
      workMinutes: 0,
    };
    updated.workMinutes = calculateWorkMinutes(updated, now);
    handleSaveRecords(records.map((r) => (r.id === todayRecord.id ? updated : r)));
    setQuickFeedback({
      type: 'success',
      text: `Absen Pulang berhasil dicatat pukul ${formatTimeDot(timeHHMM)}.`,
    });
  };

  const navItems: { id: StaffTab; label: string; icon: React.ReactNode }[] = [
    { id: 'beranda', label: 'Beranda & Absensi', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'lhkp', label: 'Laporan LHKP', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'rekap', label: 'Rekap Bulanan', icon: <FileSpreadsheet className="w-4 h-4" /> },
  ];

  const canQuickIn = !todayRecord && isCheckInAvailable(now);
  const canQuickOut =
    Boolean(todayRecord && todayRecord.status === 'Hadir' && !todayRecord.checkOut) &&
    isCheckOutAvailable(now);

  const pageTitle =
    activeTab === 'beranda'
      ? 'Beranda & Presensi'
      : activeTab === 'lhkp'
      ? 'Laporan Kinerja Harian (LHKP)'
      : 'Rekap Absensi Bulanan';

  return (
    <div className="min-h-screen bg-[#F6F8F7] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#14532D] text-white shrink-0">
        <div className="px-6 py-5 border-b border-emerald-800/80 flex items-center gap-3">
          <div className="bg-white/10 p-1.5 rounded-lg">
            <VillageEmblem className="w-7 h-7" />
          </div>
          <span className="font-bold text-base tracking-tight whitespace-nowrap">
            SIPRESA Desa
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#14532D] font-semibold'
                    : 'text-emerald-100 hover:bg-emerald-800/70'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-emerald-800/80">
          <div className="text-xs text-emerald-200 mb-1 truncate">{user.nama}</div>
          <div className="text-[11px] text-emerald-300/80 mb-3 truncate">{user.jabatan}</div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-900/70 hover:bg-emerald-800 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden bg-[#14532D] text-white px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2.5">
          <VillageEmblem className="w-7 h-7" />
          <span className="font-bold text-base tracking-tight whitespace-nowrap">
            SIPRESA Desa
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Menu navigasi"
          className="p-2 rounded-lg hover:bg-emerald-800 cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#14532D] text-white px-4 pb-4 space-y-1 border-b border-emerald-800">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                activeTab === item.id
                  ? 'bg-white text-[#14532D] font-semibold'
                  : 'text-emerald-100 hover:bg-emerald-800'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-red-200 hover:bg-emerald-800"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Akun</span>
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 3-Zone Top Bar */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-6">
          <div className="text-sm text-slate-600 truncate">
            <span className="font-medium text-slate-900">Portal Staff Desa</span>
            <span className="mx-2 text-slate-400">/</span>
            <span>{pageTitle}</span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">
              Desa {user.desa} · Kec. {user.kecamatan}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {activeTab === 'beranda' && (
            <>
              {/* Identity Card + Quick Info */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Identity Card */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200">
                      <div>
                        <div className="text-xs font-medium text-[#14532D]">
                          Kartu Identitas Staff Desa
                        </div>
                        <h1 className="text-xl font-bold text-slate-900 mt-0.5">{user.nama}</h1>
                      </div>
                      <VillageEmblem className="w-9 h-9 shrink-0" />
                    </div>

                    <dl className="mt-4 space-y-2.5 text-sm">
                      <div className="flex justify-between gap-4">
                        <dt className="text-slate-500">Jabatan</dt>
                        <dd className="font-medium text-slate-900 text-right">{user.jabatan}</dd>
                      </div>
                      {user.nipd && user.nipd !== '-' && (
                        <div className="flex justify-between gap-4">
                          <dt className="text-slate-500">NIPD</dt>
                          <dd className="font-mono text-slate-900 text-right tabular-nums">
                            {user.nipd}
                          </dd>
                        </div>
                      )}
                      <div className="flex justify-between gap-4">
                        <dt className="text-slate-500">Wilayah</dt>
                        <dd className="text-slate-900 text-right">
                          Desa {user.desa}, Kec. {user.kecamatan}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Credentials clearly displayed */}
                  <div className="mt-5 pt-4 border-t border-slate-200">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2.5">
                      <KeyRound className="w-3.5 h-3.5 text-[#14532D]" />
                      <span>Kredensial Akun Login Anda</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                        <div className="text-[11px] text-slate-500">Username / ID</div>
                        <div className="font-mono text-sm font-bold text-slate-900 mt-0.5 break-all">
                          {user.username}
                        </div>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                        <div className="text-[11px] text-slate-500">Password</div>
                        <div className="font-mono text-sm font-bold text-slate-900 mt-0.5 break-all">
                          {user.password}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Monthly Summary + Quick Actions */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200">
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          Ringkasan Kehadiran — {formatPeriodeBulan(currentMonth)}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Rekap otomatis berdasarkan presensi harian Anda bulan ini.
                        </p>
                      </div>
                      <CalendarCheck className="w-5 h-5 text-[#14532D] shrink-0" />
                    </div>

                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-xs text-slate-500">Hadir</div>
                        <div className="text-2xl font-bold text-[#14532D] tabular-nums mt-1">
                          {summary.hadir}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-xs text-slate-500">Dinas / Izin / Cuti</div>
                        <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                          {summary.dinasLuar + summary.izin + summary.sakit + summary.cuti}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-xs text-slate-500">Terlambat</div>
                        <div
                          className={`text-2xl font-bold tabular-nums mt-1 ${
                            summary.telat > 0 ? 'text-red-600' : 'text-slate-900'
                          }`}
                        >
                          {summary.telat}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="text-xs text-slate-500">Menit Kerja</div>
                        <div className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                          {formatAngkaIndonesia(summary.menitKerja)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {quickFeedback && (
                    <div
                      role="alert"
                      className={`mt-4 p-3 rounded-lg border text-xs ${
                        quickFeedback.type === 'success'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-red-50 border-red-200 text-red-800'
                      }`}
                    >
                      {quickFeedback.text}
                    </div>
                  )}

                  {/* Quick Actions */}
                  <div className="mt-5 pt-4 border-t border-slate-200">
                    <div className="text-xs font-semibold text-slate-600 mb-2.5">
                      Tombol Cepat
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <button
                        type="button"
                        onClick={handleQuickCheckIn}
                        disabled={!canQuickIn}
                        className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          canQuickIn
                            ? 'bg-[#14532D] hover:bg-[#166534] text-white cursor-pointer'
                            : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                        }`}
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Absen Masuk</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleQuickCheckOut}
                        disabled={!canQuickOut}
                        className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          canQuickOut
                            ? 'bg-[#14532D] hover:bg-[#166534] text-white cursor-pointer'
                            : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                        }`}
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Absen Pulang</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('lhkp')}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ClipboardList className="w-3.5 h-3.5 text-[#14532D]" />
                        <span>Buat LHKP</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('rekap')}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Clock className="w-3.5 h-3.5 text-[#14532D]" />
                        <span>Lihat Rekap</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Detailed Today Attendance Panel */}
              <StaffAttendancePanel
                user={user}
                records={records}
                onSaveRecords={handleSaveRecords}
              />
            </>
          )}

          {activeTab === 'lhkp' && (
            <StaffLhkpPanel
              user={user}
              attendanceRecords={records}
              lhkpEntries={lhkpEntries}
              onSaveLhkp={handleSaveLhkp}
            />
          )}

          {activeTab === 'rekap' && (
            <StaffMonthlyRecapPanel user={user} records={records} />
          )}
        </main>
      </div>
    </div>
  );
};
