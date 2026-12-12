import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  ClipboardList,
  Download,
  Edit3,
  FileCode2,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { User } from '../types';
import {
  AdminLhkpStaffBlock,
  AdminStaffAttendanceRow,
  buildAdminAttendancePdfHtml,
  buildAdminLhkpPdfHtml,
  buildLhkpInnerHtml,
  buildStandaloneLhkpHtmlFile,
  downloadHtmlFile,
  exportAdminAttendanceExcel,
  exportAdminLhkpExcel,
  exportHtmlToPdf,
} from '../utils/exporters';
import {
  formatAngkaIndonesia,
  formatPeriodeBulan,
  formatTanggalIndonesia,
  formatTimeDot,
  getCurrentMonthString,
  getTodayDateString,
  summarizeMonthlyAttendance,
} from '../utils/format';
import {
  createStaffUser,
  deleteStaffUser,
  getAttendance,
  getLhkp,
  getStaffUsers,
  updateStaffUser,
} from '../utils/storage';
import { VillageEmblem } from './VillageEmblem';

interface AdminDashboardProps {
  adminUser: User;
  onLogout: () => void;
}

type AdminTab = 'staff' | 'rekap-absensi' | 'rekap-lhkp';

interface StaffFormState {
  nama: string;
  nipd: string;
  jabatan: string;
  desa: string;
  kecamatan: string;
  username: string;
  password: string;
}

const EMPTY_FORM: StaffFormState = {
  nama: '',
  nipd: '',
  jabatan: '',
  desa: '',
  kecamatan: '',
  username: '',
  password: '',
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ adminUser, onLogout }) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('staff');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [staffList, setStaffList] = useState<User[]>(() => getStaffUsers());
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthString());
  const [nameFilter, setNameFilter] = useState<string>('');
  const [selectedStaffIdFilter, setSelectedStaffIdFilter] = useState<string>('all');

  const [form, setForm] = useState<StaffFormState>(EMPTY_FORM);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [formFeedback, setFormFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewLhkpUser, setPreviewLhkpUser] = useState<User | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const todayStr = getTodayDateString();

  const refreshStaff = () => {
    setStaffList(getStaffUsers());
  };

  // Load attendance & LHKP for all staff
  const staffAttendanceRows: AdminStaffAttendanceRow[] = useMemo(() => {
    return staffList.map((u) => {
      const records = getAttendance(u.id);
      const todayRecord = records.find((r) => r.date === todayStr);
      const summary = summarizeMonthlyAttendance(records, selectedMonth);
      return { user: u, records, todayRecord, summary };
    });
  }, [staffList, selectedMonth, todayStr]);

  const staffLhkpBlocks: AdminLhkpStaffBlock[] = useMemo(() => {
    return staffList.map((u) => ({
      user: u,
      entries: getLhkp(u.id),
      attendance: getAttendance(u.id),
    }));
  }, [staffList]);

  // Global monthly statistics
  const stats = useMemo(() => {
    const totalStaff = staffList.length;
    const totalKehadiran = staffAttendanceRows.reduce(
      (acc, r) => acc + r.summary.hadir + r.summary.dinasLuar,
      0
    );
    const totalLhkp = staffLhkpBlocks.reduce(
      (acc, b) => acc + b.entries.filter((e) => e.date.startsWith(selectedMonth)).length,
      0
    );
    return { totalStaff, totalKehadiran, totalLhkp };
  }, [staffList.length, staffAttendanceRows, staffLhkpBlocks, selectedMonth]);

  const filteredAttendanceRows = useMemo(() => {
    const q = nameFilter.trim().toLowerCase();
    return staffAttendanceRows.filter((row) => {
      const matchId = selectedStaffIdFilter === 'all' || row.user.id === selectedStaffIdFilter;
      const matchQuery =
        !q ||
        row.user.nama.toLowerCase().includes(q) ||
        row.user.jabatan.toLowerCase().includes(q) ||
        row.user.nipd.toLowerCase().includes(q);
      return matchId && matchQuery;
    });
  }, [staffAttendanceRows, nameFilter, selectedStaffIdFilter]);

  const filteredLhkpBlocks = useMemo(() => {
    const q = nameFilter.trim().toLowerCase();
    return staffLhkpBlocks.filter((b) => {
      const matchId = selectedStaffIdFilter === 'all' || b.user.id === selectedStaffIdFilter;
      const matchQuery =
        !q ||
        b.user.nama.toLowerCase().includes(q) ||
        b.user.jabatan.toLowerCase().includes(q);
      return matchId && matchQuery;
    });
  }, [staffLhkpBlocks, nameFilter, selectedStaffIdFilter]);

  const flatFilteredLhkpEntries = useMemo(() => {
    return filteredLhkpBlocks
      .flatMap((b) =>
        b.entries
          .filter((e) => e.date.startsWith(selectedMonth))
          .map((entry) => ({ user: b.user, entry }))
      )
      .sort((a, b) => a.entry.date.localeCompare(b.entry.date));
  }, [filteredLhkpBlocks, selectedMonth]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);

    if (
      !form.nama.trim() ||
      !form.jabatan.trim() ||
      !form.desa.trim() ||
      !form.kecamatan.trim() ||
      !form.username.trim() ||
      !form.password
    ) {
      setFormFeedback({
        type: 'error',
        text: 'Harap lengkapi Nama Lengkap, Jabatan, Desa, Kecamatan, Username/ID, dan Password.',
      });
      return;
    }

    const payload = {
      nama: form.nama.trim(),
      nipd: form.nipd.trim() || '-',
      jabatan: form.jabatan.trim(),
      desa: form.desa.trim(),
      kecamatan: form.kecamatan.trim(),
      username: form.username.trim(),
      password: form.password,
    };

    if (editingStaffId) {
      const res = updateStaffUser(editingStaffId, payload);
      if (!res.ok) {
        setFormFeedback({ type: 'error', text: res.error });
        return;
      }
      setFormFeedback({
        type: 'success',
        text: `Data akun staff "${res.user.nama}" berhasil diperbarui.`,
      });
      setEditingStaffId(null);
      setForm(EMPTY_FORM);
      refreshStaff();
    } else {
      const res = createStaffUser(payload);
      if (!res.ok) {
        setFormFeedback({ type: 'error', text: res.error });
        return;
      }
      setFormFeedback({
        type: 'success',
        text: `Staff baru "${res.user.nama}" berhasil didaftarkan (Username: ${res.user.username}).`,
      });
      setForm(EMPTY_FORM);
      refreshStaff();
    }
  };

  const startEditStaff = (u: User) => {
    setEditingStaffId(u.id);
    setForm({
      nama: u.nama,
      nipd: u.nipd === '-' ? '' : u.nipd,
      jabatan: u.jabatan,
      desa: u.desa,
      kecamatan: u.kecamatan,
      username: u.username,
      password: u.password,
    });
    setFormFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingStaffId(null);
    setForm(EMPTY_FORM);
    setFormFeedback(null);
  };

  const handleDeleteStaff = (id: string) => {
    deleteStaffUser(id);
    if (editingStaffId === id) {
      cancelEdit();
    }
    setConfirmDeleteId(null);
    refreshStaff();
    setFormFeedback({ type: 'success', text: 'Akun staff beserta datanya telah dihapus.' });
  };

  const handleDownloadCombinedAttendancePdf = async () => {
    setIsExporting(true);
    try {
      const html = buildAdminAttendancePdfHtml(filteredAttendanceRows, selectedMonth, todayStr);
      await exportHtmlToPdf(html, `Rekap_Presensi_Gabungan_${selectedMonth}.pdf`, 'landscape');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadCombinedAttendanceExcel = () => {
    exportAdminAttendanceExcel(filteredAttendanceRows, selectedMonth);
  };

  const handleDownloadCombinedLhkpPdf = async () => {
    setIsExporting(true);
    try {
      const html = buildAdminLhkpPdfHtml(filteredLhkpBlocks, selectedMonth);
      await exportHtmlToPdf(html, `Rekap_LHKP_Gabungan_${selectedMonth}.pdf`, 'landscape');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadCombinedLhkpExcel = () => {
    exportAdminLhkpExcel(filteredLhkpBlocks, selectedMonth);
  };

  const previewLhkpHtml = useMemo(() => {
    if (!previewLhkpUser) return '';
    const block = staffLhkpBlocks.find((b) => b.user.id === previewLhkpUser.id);
    return buildLhkpInnerHtml({
      user: previewLhkpUser,
      monthStr: selectedMonth,
      attendanceRecords: block?.attendance || [],
      entries: block?.entries || [],
      signDateStr: todayStr,
    });
  }, [previewLhkpUser, staffLhkpBlocks, selectedMonth, todayStr]);

  const handleDownloadIndividualLhkpPdf = async (u: User) => {
    const block = staffLhkpBlocks.find((b) => b.user.id === u.id);
    const html = buildLhkpInnerHtml({
      user: u,
      monthStr: selectedMonth,
      attendanceRecords: block?.attendance || [],
      entries: block?.entries || [],
      signDateStr: todayStr,
    });
    const safeName = u.nama.replace(/[^a-zA-Z0-9_-]/g, '_');
    const periode = formatPeriodeBulan(selectedMonth).replace(/\s+/g, '_');
    await exportHtmlToPdf(html, `LHKP_${safeName}_-_${periode}.pdf`, 'portrait');
  };

  const handleDownloadIndividualLhkpHtml = (u: User) => {
    const block = staffLhkpBlocks.find((b) => b.user.id === u.id);
    const html = buildStandaloneLhkpHtmlFile({
      user: u,
      monthStr: selectedMonth,
      attendanceRecords: block?.attendance || [],
      entries: block?.entries || [],
      signDateStr: todayStr,
    });
    const safeName = u.nama.replace(/[^a-zA-Z0-9_-]/g, '_');
    const periode = formatPeriodeBulan(selectedMonth).replace(/\s+/g, '_');
    downloadHtmlFile(html, `LHKP_${safeName}_-_${periode}.html`);
  };

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'staff', label: 'Kelola Staff Desa', icon: <Users className="w-4 h-4" /> },
    { id: 'rekap-absensi', label: 'Rekap Absensi Staff', icon: <CalendarCheck className="w-4 h-4" /> },
    { id: 'rekap-lhkp', label: 'Rekap LHKP Staff', icon: <ClipboardList className="w-4 h-4" /> },
  ];

  const pageTitle =
    activeTab === 'staff'
      ? 'Manajemen Akun Staff Desa'
      : activeTab === 'rekap-absensi'
      ? 'Rekap Absensi Seluruh Staff'
      : 'Rekap LHKP Seluruh Staff';

  return (
    <div className="min-h-screen bg-[#F6F8F7] flex flex-col lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#14532D] text-white shrink-0">
        <div className="px-6 py-5 border-b border-emerald-800/80 flex items-center gap-3">
          <div className="bg-white/10 p-1.5 rounded-lg">
            <VillageEmblem className="w-7 h-7" />
          </div>
          <span className="font-bold text-base tracking-tight whitespace-nowrap">
            SIPRESA Admin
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
          <div className="text-xs text-emerald-200 mb-1 truncate">{adminUser.nama}</div>
          <div className="text-[11px] font-mono text-emerald-300/80 mb-3">
            ID Admin: {adminUser.username}
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-900/70 hover:bg-emerald-800 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Admin</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden bg-[#14532D] text-white px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2.5">
          <VillageEmblem className="w-7 h-7" />
          <span className="font-bold text-base tracking-tight whitespace-nowrap">
            SIPRESA Admin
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
            <span>Keluar Admin</span>
          </button>
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-6">
          <div className="text-sm text-slate-600 truncate">
            <span className="font-medium text-slate-900">Konsol Admin Desa</span>
            <span className="mx-2 text-slate-400">/</span>
            <span>{pageTitle}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <label className="text-xs text-slate-500 hidden sm:inline">Periode:</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#14532D]"
            />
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

        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Global Admin Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Total Staff Terdaftar</div>
                <div className="text-3xl font-bold text-[#14532D] tabular-nums mt-1">
                  {stats.totalStaff}
                  <span className="text-xs font-normal text-slate-500 ml-1.5">staff</span>
                </div>
              </div>
              <div className="w-11 h-11 rounded-lg bg-emerald-50 flex items-center justify-center text-[#14532D]">
                <Users className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">
                  Total LHKP ({formatPeriodeBulan(selectedMonth)})
                </div>
                <div className="text-3xl font-bold text-slate-900 tabular-nums mt-1">
                  {stats.totalLhkp}
                  <span className="text-xs font-normal text-slate-500 ml-1.5">kegiatan</span>
                </div>
              </div>
              <div className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700">
                <ClipboardList className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">
                  Total Kehadiran ({formatPeriodeBulan(selectedMonth)})
                </div>
                <div className="text-3xl font-bold text-slate-900 tabular-nums mt-1">
                  {stats.totalKehadiran}
                  <span className="text-xs font-normal text-slate-500 ml-1.5">hari hadir</span>
                </div>
              </div>
              <div className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700">
                <LayoutDashboard className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* TAB 1: MANAJEMEN STAFF */}
          {activeTab === 'staff' && (
            <div className="space-y-6">
              {/* Form Tambah / Edit Staff Baru */}
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {editingStaffId ? 'Edit Data Akun Staff' : 'Daftarkan Akun Staff Desa Baru'}
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Lengkapi identitas staff desa beserta Username/ID Login dan Password untuk masuk ke sistem.
                    </p>
                  </div>
                  {editingStaffId && (
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-300 px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>

                {formFeedback && (
                  <div
                    role="alert"
                    className={`mt-4 p-3.5 rounded-lg border text-sm ${
                      formFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {formFeedback.text}
                  </div>
                )}

                <form onSubmit={handleFormSubmit} className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nama Lengkap <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.nama}
                      onChange={(e) => setForm({ ...form, nama: e.target.value })}
                      placeholder="Contoh: ARPAH"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#14532D]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      NIPD (Nomor Induk Staff Desa)
                    </label>
                    <input
                      type="text"
                      value={form.nipd}
                      onChange={(e) => setForm({ ...form, nipd: e.target.value })}
                      placeholder="Contoh: 19840309013120011007"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono focus:outline-none focus:border-[#14532D]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Jabatan <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.jabatan}
                      onChange={(e) => setForm({ ...form, jabatan: e.target.value })}
                      placeholder="Contoh: Kepala Urusan Perencanaan"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#14532D]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Desa <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.desa}
                      onChange={(e) => setForm({ ...form, desa: e.target.value })}
                      placeholder="Contoh: Sukamantri"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#14532D]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Kecamatan <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.kecamatan}
                      onChange={(e) => setForm({ ...form, kecamatan: e.target.value })}
                      placeholder="Contoh: Tamansari"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#14532D]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Username / ID Login <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.username}
                      onChange={(e) => setForm({ ...form, username: e.target.value })}
                      placeholder="Contoh: arpah01"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono focus:outline-none focus:border-[#14532D]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Password <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="Password akun staff"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono focus:outline-none focus:border-[#14532D]"
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{editingStaffId ? 'Simpan Perubahan' : 'Daftarkan Staff'}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Tabel Daftar Staff */}
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      Daftar Akun Staff Terdaftar
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Username/ID dan Password staff ditampilkan agar admin mudah melakukan verifikasi atau membantu staff yang lupa akun.
                    </p>
                  </div>
                  <div className="text-xs text-slate-500 whitespace-nowrap">
                    Total: <strong className="text-slate-900">{staffList.length}</strong> staff
                  </div>
                </div>

                <div className="mt-4 overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-[#14532D] text-white text-xs">
                        <th className="py-3 px-3 text-center w-12">No</th>
                        <th className="py-3 px-3 text-left">Nama</th>
                        <th className="py-3 px-3 text-left">NIPD</th>
                        <th className="py-3 px-3 text-left">Jabatan &amp; Desa</th>
                        <th className="py-3 px-3 text-left">Username</th>
                        <th className="py-3 px-3 text-left">Password</th>
                        <th className="py-3 px-3 text-center w-28">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {staffList.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-500">
                            Belum ada akun staff terdaftar. Gunakan formulir di atas untuk mendaftarkan staff desa pertama.
                          </td>
                        </tr>
                      ) : (
                        staffList.map((u, idx) => (
                          <tr key={u.id} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                            <td className="py-3 px-3 text-center tabular-nums text-slate-600">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-3 font-semibold text-slate-900">{u.nama}</td>
                            <td className="py-3 px-3 font-mono text-xs text-slate-700 tabular-nums">
                              {u.nipd || '-'}
                            </td>
                            <td className="py-3 px-3 text-slate-700">
                              <div>{u.jabatan}</div>
                              <div className="text-xs text-slate-500">
                                Desa {u.desa}, Kec. {u.kecamatan}
                              </div>
                            </td>
                            <td className="py-3 px-3 font-mono font-semibold text-[#14532D]">
                              {u.username}
                            </td>
                            <td className="py-3 px-3 font-mono font-semibold text-slate-900">
                              {u.password}
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => startEditStaff(u)}
                                  title="Edit Staff"
                                  className="p-1.5 text-slate-700 hover:bg-slate-100 rounded-md border border-slate-200 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                {confirmDeleteId === u.id ? (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteStaff(u.id)}
                                    className="px-2 py-1 text-[11px] font-semibold bg-red-600 text-white rounded cursor-pointer"
                                  >
                                    Yakin?
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(u.id)}
                                    title="Hapus Staff"
                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-md border border-red-200 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: REKAP ABSENSI SEMUA STAFF */}
          {activeTab === 'rekap-absensi' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Rekap Absensi Seluruh Staff — {formatPeriodeBulan(selectedMonth)}
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Pantau status presensi harian dan total menit kerja bulanan seluruh staff desa.
                  </p>
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadCombinedAttendanceExcel}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#14532D]" />
                    <span>Download Excel Gabungan</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCombinedAttendancePdf}
                    disabled={isExporting}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isExporting ? 'Membuat PDF...' : 'Download PDF Gabungan'}</span>
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={nameFilter}
                    onChange={(e) => setNameFilter(e.target.value)}
                    placeholder="Cari nama, NIPD, atau jabatan..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#14532D]"
                  />
                </div>
                <div>
                  <select
                    value={selectedStaffIdFilter}
                    onChange={(e) => setSelectedStaffIdFilter(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#14532D]"
                  >
                    <option value="all">Semua Staff Desa</option>
                    {staffList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama} — {s.jabatan}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#14532D]"
                  />
                </div>
              </div>

              {/* Table matching presensi-perangkat PDF style */}
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#14532D] text-white text-xs">
                      <th className="py-3 px-3 text-center w-12">No</th>
                      <th className="py-3 px-3 text-left">Nama</th>
                      <th className="py-3 px-3 text-left">NIPD</th>
                      <th className="py-3 px-3 text-left">Jabatan</th>
                      <th className="py-3 px-3 text-left">Status Hari Ini</th>
                      <th className="py-3 px-3 text-center">Masuk</th>
                      <th className="py-3 px-3 text-center">Pulang</th>
                      <th className="py-3 px-3 text-center">Masuk / Tdk / Telat</th>
                      <th className="py-3 px-3 text-right">Menit Bulan Ini</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredAttendanceRows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-10 text-center text-slate-500">
                          Tidak ada data staff yang sesuai dengan filter.
                        </td>
                      </tr>
                    ) : (
                      filteredAttendanceRows.map((row, idx) => {
                        const { user, todayRecord, summary } = row;
                        const isLateToday = todayRecord?.isLate;
                        return (
                          <tr key={user.id} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                            <td className="py-3 px-3 text-center tabular-nums text-slate-600">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-3 font-semibold text-slate-900">{user.nama}</td>
                            <td className="py-3 px-3 font-mono text-xs text-slate-600 tabular-nums">
                              {user.nipd || '-'}
                            </td>
                            <td className="py-3 px-3 text-slate-700">{user.jabatan}</td>
                            <td className="py-3 px-3">
                              <span
                                className={`text-xs font-semibold ${
                                  isLateToday
                                    ? 'text-red-600'
                                    : todayRecord
                                    ? 'text-[#14532D]'
                                    : 'text-slate-500'
                                }`}
                              >
                                {todayRecord
                                  ? `${todayRecord.status}${
                                      isLateToday ? ` (Telat ${todayRecord.lateMinutes} mnt)` : ''
                                    }`
                                  : 'BELUM PRESENSI'}
                              </span>
                            </td>
                            <td
                              className={`py-3 px-3 text-center font-mono tabular-nums ${
                                isLateToday ? 'text-red-600 font-bold' : 'text-slate-900'
                              }`}
                            >
                              {formatTimeDot(todayRecord?.checkIn ?? null)}
                            </td>
                            <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-900">
                              {formatTimeDot(todayRecord?.checkOut ?? null)}
                            </td>
                            <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-800">
                              <span>{summary.masuk}</span>
                              <span className="text-slate-400 mx-1">/</span>
                              <span>{summary.tidakMasuk}</span>
                              <span className="text-slate-400 mx-1">/</span>
                              <span className={summary.telat > 0 ? 'text-red-600 font-bold' : ''}>
                                {summary.telat}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {formatAngkaIndonesia(summary.menitKerja)} menit
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: REKAP LHKP SEMUA STAFF */}
          {activeTab === 'rekap-lhkp' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Rekap LHKP Seluruh Staff — {formatPeriodeBulan(selectedMonth)}
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Lihat seluruh laporan kegiatan harian staff desa serta unduh laporan per staff atau rekap gabungan.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleDownloadCombinedLhkpExcel}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-[#14532D]" />
                      <span>Download Excel Gabungan</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadCombinedLhkpPdf}
                      disabled={isExporting}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-[#14532D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      <Download className="w-4 h-4" />
                      <span>{isExporting ? 'Membuat PDF...' : 'Download PDF Gabungan'}</span>
                    </button>
                  </div>
                </div>

                {/* Filter Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={nameFilter}
                      onChange={(e) => setNameFilter(e.target.value)}
                      placeholder="Cari nama staff atau jabatan..."
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#14532D]"
                    />
                  </div>
                  <div>
                    <select
                      value={selectedStaffIdFilter}
                      onChange={(e) => setSelectedStaffIdFilter(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#14532D]"
                    >
                      <option value="all">Semua Staff Desa</option>
                      {staffList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nama} — {s.jabatan}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <input
                      type="month"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#14532D]"
                    />
                  </div>
                </div>

                {/* Per-Staff LHKP Summary Cards / Quick Export */}
                {filteredLhkpBlocks.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredLhkpBlocks.map((b) => {
                      const count = b.entries.filter((e) => e.date.startsWith(selectedMonth)).length;
                      return (
                        <div
                          key={b.user.id}
                          className="p-4 rounded-lg border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">{b.user.nama}</div>
                            <div className="text-xs text-slate-500 mt-0.5">{b.user.jabatan}</div>
                            <div className="text-xs text-[#14532D] font-medium mt-2">
                              {count} kegiatan tercatat bulan ini
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewLhkpUser(b.user)}
                              className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-md cursor-pointer"
                            >
                              Pratinjau LHKP
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadIndividualLhkpPdf(b.user)}
                              className="px-2.5 py-1.5 text-xs font-semibold bg-[#14532D] hover:bg-[#166534] text-white rounded-md cursor-pointer"
                            >
                              PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadIndividualLhkpHtml(b.user)}
                              className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-md cursor-pointer"
                            >
                              HTML
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Combined LHKP Entries Table */}
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-[#14532D] text-white text-xs">
                        <th className="py-3 px-3 text-center w-12">No</th>
                        <th className="py-3 px-3 text-left">Staff Desa</th>
                        <th className="py-3 px-3 text-left w-44">Tanggal</th>
                        <th className="py-3 px-3 text-left">Uraian Kegiatan</th>
                        <th className="py-3 px-3 text-left">Hasil / Output</th>
                        <th className="py-3 px-3 text-center w-24">Volume</th>
                        <th className="py-3 px-3 text-center w-28">Bukti</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {flatFilteredLhkpEntries.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-500">
                            Belum ada kegiatan LHKP pada periode{' '}
                            <span className="font-medium text-slate-700">
                              {formatPeriodeBulan(selectedMonth)}
                            </span>
                            .
                          </td>
                        </tr>
                      ) : (
                        flatFilteredLhkpEntries.map(({ user, entry }, idx) => (
                          <tr key={entry.id} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                            <td className="py-3 px-3 text-center tabular-nums text-slate-600">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-semibold text-slate-900">{user.nama}</div>
                              <div className="text-xs text-slate-500">{user.jabatan}</div>
                            </td>
                            <td className="py-3 px-3 text-slate-800 whitespace-nowrap">
                              {formatTanggalIndonesia(entry.date, true)}
                            </td>
                            <td className="py-3 px-3 text-slate-900">{entry.uraian}</td>
                            <td className="py-3 px-3 text-slate-700">{entry.output}</td>
                            <td className="py-3 px-3 text-center text-slate-700">
                              {entry.volume || '-'}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {entry.buktiFoto ? (
                                <img
                                  src={entry.buktiFoto}
                                  alt="Bukti kegiatan"
                                  className="w-16 h-12 object-cover rounded border border-slate-200 mx-auto"
                                />
                              ) : (
                                <span className="text-xs text-slate-400">-</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Modal Pratinjau LHKP Per Staff */}
              {previewLhkpUser && (
                <div
                  className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
                  role="dialog"
                  aria-modal="true"
                >
                  <div className="bg-white rounded-xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                      <div>
                        <h3 className="font-bold text-slate-900">
                          Pratinjau LHKP — {previewLhkpUser.nama}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Periode {formatPeriodeBulan(selectedMonth)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadIndividualLhkpPdf(previewLhkpUser)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#14532D] text-white rounded-lg cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadIndividualLhkpHtml(previewLhkpUser)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-300 text-slate-800 rounded-lg cursor-pointer"
                        >
                          <FileCode2 className="w-3.5 h-3.5" />
                          <span>HTML</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewLhkpUser(null)}
                          aria-label="Tutup pratinjau"
                          className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                    <div className="p-6 overflow-y-auto bg-slate-100">
                      <div className="bg-white p-8 border border-slate-300 rounded shadow-sm overflow-x-auto">
                        <div
                          className="min-w-[640px]"
                          dangerouslySetInnerHTML={{ __html: previewLhkpHtml }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
