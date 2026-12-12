import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { AttendanceRecord, User } from '../types';
import {
  buildMonthlyAttendancePdfHtml,
  exportHtmlToPdf,
  exportMonthlyAttendanceExcel,
} from '../utils/exporters';
import {
  calculateWorkMinutes,
  formatAngkaIndonesia,
  formatHariIndonesia,
  formatPeriodeBulan,
  formatTanggalIndonesia,
  formatTimeDot,
  getCurrentMonthString,
  summarizeMonthlyAttendance,
} from '../utils/format';

interface StaffMonthlyRecapPanelProps {
  user: User;
  records: AttendanceRecord[];
}

export const StaffMonthlyRecapPanel: React.FC<StaffMonthlyRecapPanelProps> = ({
  user,
  records,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthString());
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const monthRecords = useMemo(
    () =>
      records
        .filter((r) => r.date.startsWith(selectedMonth))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [records, selectedMonth]
  );

  const summary = useMemo(
    () => summarizeMonthlyAttendance(records, selectedMonth),
    [records, selectedMonth]
  );

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      const html = buildMonthlyAttendancePdfHtml(user, selectedMonth, records);
      const safeName = user.nama.replace(/[^a-zA-Z0-9_-]/g, '_');
      await exportHtmlToPdf(html, `Rekap_Absensi_${safeName}_${selectedMonth}.pdf`, 'landscape');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadExcel = () => {
    exportMonthlyAttendanceExcel(user, selectedMonth, records);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Rekap Absensi Bulanan — {formatPeriodeBulan(selectedMonth)}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Kehadiran masuk setelah pukul 07.30 ditandai merah sebagai terlambat.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Filter Bulan
              </label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#14532D]"
              />
            </div>

            <button
              type="button"
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#14532D]" />
              <span>Download Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>{isExportingPdf ? 'Membuat PDF...' : 'Download PDF'}</span>
            </button>
          </div>
        </div>

        {/* Summary 5 Columns: Masuk, Tidak Masuk, Telat, Total, Menit Kerja */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="text-xs text-slate-500">Masuk</div>
            <div className="text-2xl font-bold text-[#14532D] tabular-nums mt-1">
              {summary.masuk}
              <span className="text-xs font-normal text-slate-500 ml-1">hari</span>
            </div>
          </div>
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="text-xs text-slate-500">Tidak Masuk</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {summary.tidakMasuk}
              <span className="text-xs font-normal text-slate-500 ml-1">hari</span>
            </div>
          </div>
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="text-xs text-slate-500">Telat</div>
            <div
              className={`text-2xl font-bold tabular-nums mt-1 ${
                summary.telat > 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {summary.telat}
              <span className="text-xs font-normal text-slate-500 ml-1">kali</span>
            </div>
          </div>
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="text-xs text-slate-500">Total</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {summary.total}
              <span className="text-xs font-normal text-slate-500 ml-1">hari</span>
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1 p-4 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="text-xs text-slate-500">Menit Kerja</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {formatAngkaIndonesia(summary.menitKerja)}
              <span className="text-xs font-normal text-slate-500 ml-1">menit</span>
            </div>
          </div>
        </div>

        {/* Daily Attendance Table */}
        <div className="mt-6 overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[#14532D] text-white text-xs">
                <th className="py-3 px-3 text-center w-12">No</th>
                <th className="py-3 px-3 text-left">Tanggal</th>
                <th className="py-3 px-3 text-left">Hari</th>
                <th className="py-3 px-3 text-left">Status</th>
                <th className="py-3 px-3 text-center">Jam Masuk</th>
                <th className="py-3 px-3 text-center">Jam Pulang</th>
                <th className="py-3 px-3 text-right">Menit Kerja</th>
                <th className="py-3 px-3 text-left">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {monthRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    Belum ada riwayat presensi pada periode{' '}
                    <span className="font-medium text-slate-700">
                      {formatPeriodeBulan(selectedMonth)}
                    </span>
                    .
                  </td>
                </tr>
              ) : (
                monthRecords.map((r, idx) => {
                  const mins = calculateWorkMinutes(r);
                  const isLateRow = r.isLate;
                  return (
                    <tr
                      key={r.id}
                      className={
                        isLateRow
                          ? 'bg-red-50/70 hover:bg-red-50'
                          : idx % 2 === 1
                          ? 'bg-slate-50/60 hover:bg-slate-100/60'
                          : 'bg-white hover:bg-slate-50'
                      }
                    >
                      <td className="py-2.5 px-3 text-center tabular-nums text-slate-600">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-900">
                        {formatTanggalIndonesia(r.date, false)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {formatHariIndonesia(r.date)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`font-semibold ${
                            isLateRow || r.status === 'Alfa'
                              ? 'text-red-600'
                              : r.status === 'Hadir'
                              ? 'text-[#14532D]'
                              : 'text-amber-700'
                          }`}
                        >
                          {r.status}
                          {isLateRow ? ` — Terlambat (${r.lateMinutes} mnt)` : ''}
                        </span>
                      </td>
                      <td
                        className={`py-2.5 px-3 text-center font-mono tabular-nums ${
                          isLateRow ? 'text-red-600 font-bold' : 'text-slate-900'
                        }`}
                      >
                        {formatTimeDot(r.checkIn)}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-900">
                        {formatTimeDot(r.checkOut)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                        {formatAngkaIndonesia(mins)} menit
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {r.keterangan || '-'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
