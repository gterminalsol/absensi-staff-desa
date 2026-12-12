import React, { useMemo, useState } from 'react';
import {
  Download,
  FileCode2,
  FileText,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AttendanceRecord, LhkpEntry, User } from '../types';
import {
  buildLhkpInnerHtml,
  buildStandaloneLhkpHtmlFile,
  downloadHtmlFile,
  exportHtmlToPdf,
} from '../utils/exporters';
import {
  compressImageFile,
  formatPeriodeBulan,
  formatTanggalIndonesia,
  getCurrentMonthString,
  getTodayDateString,
} from '../utils/format';
import { generateId } from '../utils/storage';

interface StaffLhkpPanelProps {
  user: User;
  attendanceRecords: AttendanceRecord[];
  lhkpEntries: LhkpEntry[];
  onSaveLhkp: (nextEntries: LhkpEntry[]) => void;
}

interface DraftRow {
  tempId: string;
  date: string;
  uraian: string;
  output: string;
  volume: string;
  buktiFoto: string | null;
}

function createEmptyDraft(defaultDate: string): DraftRow {
  return {
    tempId: generateId('draft'),
    date: defaultDate,
    uraian: '',
    output: '',
    volume: '',
    buktiFoto: null,
  };
}

export const StaffLhkpPanel: React.FC<StaffLhkpPanelProps> = ({
  user,
  attendanceRecords,
  lhkpEntries,
  onSaveLhkp,
}) => {
  const todayStr = getTodayDateString();
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthString());
  const [drafts, setDrafts] = useState<DraftRow[]>([createEmptyDraft(todayStr)]);
  const [signDateStr, setSignDateStr] = useState<string>(todayStr);
  const [kepalaDesaName, setKepalaDesaName] = useState<string>('');
  const [showGenerated, setShowGenerated] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  const monthEntries = useMemo(
    () =>
      lhkpEntries
        .filter((e) => e.date.startsWith(selectedMonth))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [lhkpEntries, selectedMonth]
  );

  const updateDraft = (tempId: string, patch: Partial<DraftRow>) => {
    setDrafts((prev) => prev.map((d) => (d.tempId === tempId ? { ...d, ...patch } : d)));
  };

  const handleDraftPhoto = async (tempId: string, file?: File) => {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      updateDraft(tempId, { buktiFoto: compressed });
    } catch {
      setFeedback({ type: 'error', text: 'Gagal memproses file foto bukti.' });
    }
  };

  const addDraftRow = () => {
    const defaultDate = selectedMonth === getCurrentMonthString() ? todayStr : `${selectedMonth}-01`;
    setDrafts((prev) => [...prev, createEmptyDraft(defaultDate)]);
  };

  const removeDraftRow = (tempId: string) => {
    setDrafts((prev) => (prev.length > 1 ? prev.filter((d) => d.tempId !== tempId) : prev));
  };

  const handleSaveAllDrafts = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const validDrafts = drafts.filter((d) => d.uraian.trim() || d.output.trim());
    if (validDrafts.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Isi minimal satu baris kegiatan (Tanggal, Uraian Kegiatan, dan Hasil/Output).',
      });
      return;
    }

    for (const d of validDrafts) {
      if (!d.date || !d.uraian.trim() || !d.output.trim()) {
        setFeedback({
          type: 'error',
          text: 'Setiap baris kegiatan wajib mengisi Tanggal, Uraian Kegiatan, dan Hasil / Output.',
        });
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const newEntries: LhkpEntry[] = validDrafts.map((d) => ({
      id: generateId('lhkp'),
      userId: user.id,
      date: d.date,
      uraian: d.uraian.trim(),
      output: d.output.trim(),
      volume: d.volume.trim() || '-',
      buktiFoto: d.buktiFoto,
      createdAt: nowIso,
    }));

    onSaveLhkp([...lhkpEntries, ...newEntries]);
    const firstDateMonth = validDrafts[0].date.slice(0, 7);
    if (firstDateMonth) setSelectedMonth(firstDateMonth);

    setDrafts([createEmptyDraft(todayStr)]);
    setFeedback({
      type: 'success',
      text: `${newEntries.length} baris kegiatan LHKP berhasil disimpan.`,
    });
  };

  const handleDeleteSavedEntry = (entryId: string) => {
    const next = lhkpEntries.filter((e) => e.id !== entryId);
    onSaveLhkp(next);
    setFeedback({ type: 'success', text: 'Baris kegiatan LHKP dihapus.' });
  };

  const lhkpDocHtml = useMemo(
    () =>
      buildLhkpInnerHtml({
        user,
        monthStr: selectedMonth,
        attendanceRecords,
        entries: lhkpEntries,
        signDateStr,
        kepalaDesaName,
      }),
    [user, selectedMonth, attendanceRecords, lhkpEntries, signDateStr, kepalaDesaName]
  );

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      const safeName = user.nama.replace(/[^a-zA-Z0-9_-]/g, '_');
      const periodeFile = formatPeriodeBulan(selectedMonth).replace(/\s+/g, '_');
      await exportHtmlToPdf(lhkpDocHtml, `LHKP_${safeName}_-_${periodeFile}.pdf`, 'portrait');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadHtml = () => {
    const fullHtml = buildStandaloneLhkpHtmlFile({
      user,
      monthStr: selectedMonth,
      attendanceRecords,
      entries: lhkpEntries,
      signDateStr,
      kepalaDesaName,
    });
    const safeName = user.nama.replace(/[^a-zA-Z0-9_-]/g, '_');
    const periodeFile = formatPeriodeBulan(selectedMonth).replace(/\s+/g, '_');
    downloadHtmlFile(fullHtml, `LHKP_${safeName}_-_${periodeFile}.html`);
  };

  return (
    <div className="space-y-6">
      {/* Multi-row Activity Input Form */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Input Kegiatan Harian (LHKP)
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Tambahkan satu atau beberapa baris kegiatan beserta hasil output dan foto bukti.
            </p>
          </div>
          <button
            type="button"
            onClick={addDraftRow}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-[#14532D] border border-emerald-200 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Baris Kegiatan</span>
          </button>
        </div>

        {feedback && (
          <div
            role="alert"
            className={`mt-4 p-3.5 rounded-lg border text-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleSaveAllDrafts} className="mt-5 space-y-4">
          {drafts.map((row, index) => (
            <div
              key={row.tempId}
              className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Baris Kegiatan #{index + 1}
                </span>
                {drafts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeDraftRow(row.tempId)}
                    className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700 font-medium cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Baris</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={row.date}
                    onChange={(e) => updateDraft(row.tempId, { date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D]"
                  />
                </div>
                <div className="md:col-span-6">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Uraian Kegiatan
                  </label>
                  <input
                    type="text"
                    value={row.uraian}
                    onChange={(e) => updateDraft(row.tempId, { uraian: e.target.value })}
                    placeholder="Contoh: Desk Banprov THP 2 di DPMD"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D]"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Volume
                  </label>
                  <input
                    type="text"
                    value={row.volume}
                    onChange={(e) => updateDraft(row.tempId, { volume: e.target.value })}
                    placeholder="Contoh: 1 Dokumen atau -"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-7">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Hasil / Output
                  </label>
                  <input
                    type="text"
                    value={row.output}
                    onChange={(e) => updateDraft(row.tempId, { output: e.target.value })}
                    placeholder="Contoh: Pengajuan Banprov THP 2 selesai"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#14532D]/20 focus:border-[#14532D]"
                  />
                </div>
                <div className="md:col-span-5 flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5 text-[#14532D]" />
                    <span>{row.buktiFoto ? 'Ganti Foto Bukti' : 'Upload Bukti (Foto)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleDraftPhoto(row.tempId, e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                  {row.buktiFoto && (
                    <div className="relative inline-block">
                      <img
                        src={row.buktiFoto}
                        alt="Preview bukti kegiatan"
                        className="w-16 h-11 object-cover rounded border border-slate-300"
                      />
                      <button
                        type="button"
                        onClick={() => updateDraft(row.tempId, { buktiFoto: null })}
                        aria-label="Hapus foto"
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-600 text-white rounded-full flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Kegiatan LHKP ({drafts.length} Baris)</span>
            </button>
          </div>
        </form>
      </div>

      {/* Saved Entries + Generator Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Daftar Kegiatan Tersimpan &amp; Generate LHKP
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Pilih periode bulan untuk melihat data kegiatan dan menghasilkan dokumen LHKP resmi.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Periode Bulan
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
              onClick={() => setShowGenerated(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>Generate LHKP</span>
            </button>
          </div>
        </div>

        {/* Saved rows table */}
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-slate-700 text-xs">
                <th className="py-2.5 px-3 text-center w-12">No</th>
                <th className="py-2.5 px-3 text-left w-44">Tanggal</th>
                <th className="py-2.5 px-3 text-left">Uraian Kegiatan</th>
                <th className="py-2.5 px-3 text-left">Hasil / Output</th>
                <th className="py-2.5 px-3 text-center w-28">Volume</th>
                <th className="py-2.5 px-3 text-center w-28">Bukti</th>
                <th className="py-2.5 px-3 text-center w-20">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {monthEntries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Belum ada kegiatan LHKP tersimpan pada periode{' '}
                    <span className="font-medium text-slate-700">
                      {formatPeriodeBulan(selectedMonth)}
                    </span>
                    .
                  </td>
                </tr>
              ) : (
                monthEntries.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-3 text-center tabular-nums text-slate-600">{idx + 1}</td>
                    <td className="py-3 px-3 text-slate-800 whitespace-nowrap">
                      {formatTanggalIndonesia(item.date, true)}
                    </td>
                    <td className="py-3 px-3 text-slate-900 font-medium">{item.uraian}</td>
                    <td className="py-3 px-3 text-slate-700">{item.output}</td>
                    <td className="py-3 px-3 text-center text-slate-700">{item.volume || '-'}</td>
                    <td className="py-3 px-3 text-center">
                      {item.buktiFoto ? (
                        <img
                          src={item.buktiFoto}
                          alt="Bukti kegiatan"
                          className="w-16 h-12 object-cover rounded border border-slate-200 mx-auto"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteSavedEntry(item.id)}
                        title="Hapus kegiatan"
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Official LHKP Preview & Export */}
      {showGenerated && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Pratinjau Dokumen Resmi LHKP — {formatPeriodeBulan(selectedMonth)}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Rekap presensi (Bagian A) diambil otomatis dari data absensi bulan yang dipilih.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isExportingPdf}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                <span>{isExportingPdf ? 'Membuat PDF...' : 'Download PDF'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadHtml}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileCode2 className="w-4 h-4 text-[#14532D]" />
                <span>Download HTML</span>
              </button>
            </div>
          </div>

          {/* Signature Customization */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Tanda Tangan Laporan
              </label>
              <input
                type="date"
                value={signDateStr}
                onChange={(e) => setSignDateStr(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Kepala Desa (Opsional — kosongkan untuk titik-titik)
              </label>
              <input
                type="text"
                value={kepalaDesaName}
                onChange={(e) => setKepalaDesaName(e.target.value)}
                placeholder="(..............................)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
              />
            </div>
          </div>

          {/* Paper sheet preview */}
          <div className="border border-slate-300 rounded-lg p-6 sm:p-10 bg-white overflow-x-auto">
            <div
              className="min-w-[660px]"
              dangerouslySetInnerHTML={{ __html: lhkpDocHtml }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
