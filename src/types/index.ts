export type UserRole = 'admin' | 'staff';

export interface User {
  id: string;
  nama: string;
  nipd: string;
  jabatan: string;
  desa: string;
  kecamatan: string;
  kabupaten?: string;
  username: string;
  password: string;
  role: UserRole;
  createdAt: string;
}

export type AttendanceStatus =
  | 'Hadir'
  | 'Dinas Luar'
  | 'Izin'
  | 'Sakit'
  | 'Cuti'
  | 'Alfa';

export interface AttendanceRecord {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  checkIn: string | null; // HH:mm
  checkOut: string | null; // HH:mm
  isLate: boolean;
  lateMinutes: number;
  workMinutes: number;
  keterangan: string;
  buktiFoto: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LhkpEntry {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  uraian: string;
  output: string;
  volume: string;
  buktiFoto: string | null;
  createdAt: string;
}

export interface MonthlyAttendanceSummary {
  hadir: number;
  dinasLuar: number;
  izin: number;
  sakit: number;
  cuti: number;
  alfa: number;
  masuk: number;
  tidakMasuk: number;
  telat: number;
  total: number;
  menitKerja: number;
}
