import React, { useEffect, useState } from 'react';
import { Camera, CheckCircle2, Clock, LogIn, LogOut, Upload, X } from 'lucide-react';
import { AttendanceRecord, AttendanceStatus, User } from '../types';
import {
  calculateLateMinutes,
  calculateWorkMinutes,
  compressImageFile,
  formatAngkaIndonesia,
  formatTanggalIndonesia,
  formatTimeDot,
  getCurrentTimeHHMM,
  getTodayDateString,
  isCheckInAvailable,
  isCheckOutAvailable,
  isLateTime,
} from '../utils/format';
import { generateId } from '../utils/storage';

interface StaffAttendancePanelProps {
  user: User;
  records: AttendanceRecord[];
  onSaveRecords: (nextRecords: AttendanceRecord[]) => void;
}

const ALL_STATUSES: AttendanceStatus[] = [
  'Hadir',
  'Dinas Luar',
  'Izin',
  'Sakit',
  'Cuti',
  'Alfa',
];

const REQUIRES_EVIDENCE: AttendanceStatus[] = ['Dinas Luar', 'Izin', 'Sakit', 'Cuti'];

export const StaffAttendancePanel: React.FC<StaffAttendancePanelProps> = ({
  user,
  records,
  onSaveRecords,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedStatus, setSelectedStatus] = useState<AttendanceStatus>('Hadir');
  const [keterangan, setKeterangan] = useState('');
  const [buktiFoto, setBuktiFoto] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const todayStr = getTodayDateString(now);
  const todayRecord = records.find((r) => r.date === todayStr);

  const canCheckInTime = isCheckInAvailable(now);
  const canCheckOutTime = isCheckOutAvailable(now);
  const needsEvidence = REQUIRES_EVIDENCE.includes(selectedStatus);

  const liveClock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(
    2,
    '0'
  )}:${String(now.getSeconds()).padStart(2, '0')}`;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setFeedback(null);
    try {
      const compressed = await compressImageFile(file);
      setBuktiFoto(compressed);
    } catch {
      setFeedback({ type: 'error', text: 'Gagal mengunggah foto bukti. Pastikan file berupa gambar.' });
    } finally {
      setIsUploading(false);
    }
  };

  const handleCheckIn = () => {
    setFeedback(null);
    if (todayRecord) {
      setFeedback({
        type: 'error',
        text: 'Anda sudah melakukan pencatatan presensi hari ini. Tidak bisa absen masuk 2 kali di hari yang sama.',
      });
      return;
    }
    if (!canCheckInTime) {
      setFeedback({
        type: 'error',
        text: 'Tombol Absen Masuk baru aktif mulai pukul 07.30.',
      });
      return;
    }

    const timeHHMM = getCurrentTimeHHMM(now);
    const late = isLateTime(timeHHMM);
    const lateMins = calculateLateMinutes(timeHHMM);

    const newRecord: AttendanceRecord = {
      id: generateId('att'),
      userId: user.id,
      date: todayStr,
      status: 'Hadir',
      checkIn: timeHHMM,
      checkOut: null,
      isLate: late,
      lateMinutes: lateMins,
      workMinutes: 0,
      keterangan: keterangan.trim(),
      buktiFoto: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    onSaveRecords([newRecord, ...records]);
    setKeterangan('');
    setFeedback({
      type: 'success',
      text: late
        ? `Absen Masuk tercatat pada pukul ${formatTimeDot(timeHHMM)} (Terlambat ${lateMins} menit).`
        : `Absen Masuk berhasil dicatat pada pukul ${formatTimeDot(timeHHMM)} (Tepat waktu).`,
    });
  };

  const handleCheckOut = () => {
    setFeedback(null);
    if (!todayRecord || todayRecord.status !== 'Hadir' || !todayRecord.checkIn) {
      setFeedback({
        type: 'error',
        text: 'Anda belum melakukan Absen Masuk hari ini.',
      });
      return;
    }
    if (todayRecord.checkOut) {
      setFeedback({
        type: 'error',
        text: 'Anda sudah melakukan Absen Pulang hari ini.',
      });
      return;
    }
    if (!canCheckOutTime) {
      setFeedback({
        type: 'error',
        text: 'Tombol Absen Pulang baru aktif mulai pukul 16.00.',
      });
      return;
    }

    const timeHHMM = getCurrentTimeHHMM(now);
    const updatedRecord: AttendanceRecord = {
      ...todayRecord,
      checkOut: timeHHMM,
      updatedAt: now.toISOString(),
      workMinutes: 0,
    };
    updatedRecord.workMinutes = calculateWorkMinutes(updatedRecord, now);

    const nextRecords = records.map((r) => (r.id === todayRecord.id ? updatedRecord : r));
    onSaveRecords(nextRecords);
    setFeedback({
      type: 'success',
      text: `Absen Pulang berhasil dicatat pada pukul ${formatTimeDot(
        timeHHMM
      )}. Total durasi kerja hari ini: ${formatAngkaIndonesia(updatedRecord.workMinutes)} menit.`,
    });
  };

  const handleSaveNonHadir = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (todayRecord) {
      setFeedback({
        type: 'error',
        text: 'Presensi hari ini sudah tercatat. Tidak dapat mengirim presensi 2 kali di hari yang sama.',
      });
      return;
    }

    if (needsEvidence && !keterangan.trim()) {
      setFeedback({
        type: 'error',
        text: `Harap isi keterangan untuk status ${selectedStatus}.`,
      });
      return;
    }

    if (needsEvidence && !buktiFoto) {
      setFeedback({
        type: 'error',
        text: `Harap unggah foto bukti untuk status ${selectedStatus}.`,
      });
      return;
    }

    const newRecord: AttendanceRecord = {
      id: generateId('att'),
      userId: user.id,
      date: todayStr,
      status: selectedStatus,
      checkIn: null,
      checkOut: null,
      isLate: false,
      lateMinutes: 0,
      workMinutes: 0,
      keterangan: keterangan.trim() || (selectedStatus === 'Alfa' ? 'Tidak hadir tanpa keterangan' : ''),
      buktiFoto: needsEvidence ? buktiFoto : null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    onSaveRecords([newRecord, ...records]);
    setKeterangan('');
    setBuktiFoto(null);
    setFeedback({
      type: 'success',
      text: `Status presensi "${selectedStatus}" untuk hari ini berhasil disimpan.`,
    });
  };

  const todayMinutes = todayRecord ? calculateWorkMinutes(todayRecord, now) : 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Presensi Harian</h2>
          <p className="text-sm text-slate-600 mt-0.5">{formatTanggalIndonesia(todayStr, true)}</p>
        </div>
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5">
          <Clock className="w-4 h-4 text-[#14532D] shrink-0" />
          <div>
            <div className="text-[11px] text-slate-500 leading-none">Waktu Saat Ini</div>
            <div className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5">
              {liveClock}
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`mt-5 p-3.5 rounded-lg border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Status Today Overview */}
      {todayRecord ? (
        <div className="mt-5 p-5 rounded-lg bg-[#F8FAF9] border border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500">Status Presensi Hari Ini</div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span
                  className={`text-lg font-bold ${
                    todayRecord.isLate || todayRecord.status === 'Alfa'
                      ? 'text-red-600'
                      : 'text-[#14532D]'
                  }`}
                >
                  {todayRecord.status}
                  {todayRecord.isLate ? ` (Terlambat ${todayRecord.lateMinutes} menit)` : ''}
                </span>
                <CheckCircle2 className="w-5 h-5 text-[#14532D]" />
              </div>
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>Masuk: <strong className="font-mono tabular-nums">{formatTimeDot(todayRecord.checkIn)}</strong></span>
                <span aria-hidden="true">·</span>
                <span>Pulang: <strong className="font-mono tabular-nums">{formatTimeDot(todayRecord.checkOut)}</strong></span>
                {todayRecord.status === 'Hadir' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Durasi: <strong className="font-mono tabular-nums">{formatAngkaIndonesia(todayMinutes)} menit</strong></span>
                  </>
                )}
              </div>
              {todayRecord.keterangan && (
                <div className="text-xs text-slate-600 pt-1">
                  Keterangan: {todayRecord.keterangan}
                </div>
              )}
            </div>

            {todayRecord.status === 'Hadir' && !todayRecord.checkOut && (
              <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCheckOut}
                  disabled={!canCheckOutTime}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    canCheckOutTime
                      ? 'bg-[#14532D] hover:bg-[#166534] text-white cursor-pointer'
                      : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <LogOut className="w-4 h-4" />
                  <span>Absen Pulang</span>
                </button>
                {!canCheckOutTime && (
                  <span className="text-xs text-slate-500">
                    Absen Pulang dibuka mulai pukul 16.00
                  </span>
                )}
              </div>
            )}
          </div>

          {todayRecord.buktiFoto && (
            <div className="mt-4 pt-4 border-t border-slate-200">
              <div className="text-xs text-slate-500 mb-2">Foto Bukti Terlampir:</div>
              <img
                src={todayRecord.buktiFoto}
                alt="Bukti presensi hari ini"
                className="w-36 h-24 object-cover rounded-lg border border-slate-200"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Status Selector */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Pilih Status Kehadiran Hari Ini
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {ALL_STATUSES.map((st) => {
                const active = selectedStatus === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setSelectedStatus(st);
                      setFeedback(null);
                    }}
                    className={`px-3 py-2.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#14532D] text-white border-[#14532D]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedStatus === 'Hadir' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">Absen Masuk</div>
                  <div className="text-xs text-slate-600 mt-1">
                    Aktif mulai pukul <span className="font-mono font-semibold">07.30</span>. Masuk setelah 07.30 tercatat terlambat.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCheckIn}
                  disabled={!canCheckInTime}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                    canCheckInTime
                      ? 'bg-[#14532D] hover:bg-[#166534] text-white cursor-pointer'
                      : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <LogIn className="w-4 h-4" />
                  <span>{canCheckInTime ? 'Absen Masuk Sekarang' : 'Dibuka Pukul 07.30'}</span>
                </button>
              </div>

              <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">Absen Pulang</div>
                  <div className="text-xs text-slate-600 mt-1">
                    Aktif mulai pukul <span className="font-mono font-semibold">16.00</span> setelah Anda melakukan Absen Masuk.
                  </div>
                </div>
                <button
                  type="button"
                  disabled
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-slate-200 text-slate-500 cursor-not-allowed"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Belum Absen Masuk</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveNonHadir} className="space-y-4 p-5 rounded-lg border border-slate-200 bg-slate-50/60">
              <div className="text-sm font-semibold text-slate-900">
                Form Pengajuan Status: {selectedStatus}
              </div>

              <div>
                <label
                  htmlFor="att-keterangan"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Keterangan {needsEvidence ? '(Wajib)' : '(Opsional)'}
                </label>
                <textarea
                  id="att-keterangan"
                  rows={3}
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder={`Tuliskan keterangan ${selectedStatus.toLowerCase()}...`}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D]"
                />
              </div>

              {needsEvidence && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Upload Foto Bukti (Surat / Dokumentasi)
                  </label>
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg cursor-pointer transition-colors">
                      <Upload className="w-4 h-4 text-[#14532D]" />
                      <span>{isUploading ? 'Memproses...' : 'Pilih Foto Bukti'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                    {buktiFoto && (
                      <div className="relative inline-block">
                        <img
                          src={buktiFoto}
                          alt="Preview bukti"
                          className="w-24 h-16 object-cover rounded-lg border border-slate-300"
                        />
                        <button
                          type="button"
                          onClick={() => setBuktiFoto(null)}
                          aria-label="Hapus foto"
                          className="absolute -top-2 -right-2 w-6 h-6 bg-red-600 text-white rounded-full flex items-center justify-center shadow-sm cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-1">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Simpan Presensi {selectedStatus}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
