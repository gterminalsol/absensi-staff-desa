import { AttendanceRecord, MonthlyAttendanceSummary } from '../types';

export const BULAN_INDONESIA = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const HARI_INDONESIA = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export function getTodayDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getCurrentTimeHHMM(now: Date = new Date()): string {
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function formatTimeDot(hhmm: string | null): string {
  if (!hhmm) return '-';
  return hhmm.replace(':', '.');
}

export function parseDateLocal(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function formatTanggalIndonesia(dateStr: string, withDay = true): string {
  if (!dateStr) return '-';
  const d = parseDateLocal(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  const dayName = HARI_INDONESIA[d.getDay()];
  const day = d.getDate();
  const month = BULAN_INDONESIA[d.getMonth()];
  const year = d.getFullYear();
  return withDay ? `${dayName}, ${day} ${month} ${year}` : `${day} ${month} ${year}`;
}

export function formatHariIndonesia(dateStr: string): string {
  if (!dateStr) return '-';
  const d = parseDateLocal(dateStr);
  if (Number.isNaN(d.getTime())) return '-';
  return HARI_INDONESIA[d.getDay()];
}

export function formatPeriodeBulan(monthStr: string): string {
  if (!monthStr || !monthStr.includes('-')) return monthStr;
  const [year, month] = monthStr.split('-').map(Number);
  const monthName = BULAN_INDONESIA[(month || 1) - 1] || '';
  return `${monthName} ${year}`;
}

export function formatAngkaIndonesia(num: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.round(num));
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function isCheckInAvailable(now: Date = new Date()): boolean {
  const mins = now.getHours() * 60 + now.getMinutes();
  return mins >= 7 * 60 + 30; // >= 07:30
}

export function isCheckOutAvailable(now: Date = new Date()): boolean {
  const mins = now.getHours() * 60 + now.getMinutes();
  return mins >= 16 * 60; // >= 16:00
}

export function isLateTime(hhmm: string): boolean {
  return timeToMinutes(hhmm) > 7 * 60 + 30; // after 07:30
}

export function calculateLateMinutes(hhmm: string): number {
  const diff = timeToMinutes(hhmm) - (7 * 60 + 30);
  return diff > 0 ? diff : 0;
}

export function calculateWorkMinutes(
  record: AttendanceRecord,
  now: Date = new Date()
): number {
  if (record.status !== 'Hadir' || !record.checkIn) return 0;
  if (record.checkOut) {
    const diff = timeToMinutes(record.checkOut) - timeToMinutes(record.checkIn);
    return diff > 0 ? diff : 0;
  }
  const todayStr = getTodayDateString(now);
  if (record.date === todayStr) {
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const diff = nowMins - timeToMinutes(record.checkIn);
    return diff > 0 ? diff : 0;
  }
  return record.workMinutes || 0;
}

export function summarizeMonthlyAttendance(
  records: AttendanceRecord[],
  monthStr: string,
  now: Date = new Date()
): MonthlyAttendanceSummary {
  const filtered = records.filter((r) => r.date.startsWith(monthStr));
  let hadir = 0;
  let dinasLuar = 0;
  let izin = 0;
  let sakit = 0;
  let cuti = 0;
  let alfa = 0;
  let telat = 0;
  let menitKerja = 0;

  for (const r of filtered) {
    if (r.status === 'Hadir') {
      hadir++;
      if (r.isLate) telat++;
      menitKerja += calculateWorkMinutes(r, now);
    } else if (r.status === 'Dinas Luar') {
      dinasLuar++;
    } else if (r.status === 'Izin') {
      izin++;
    } else if (r.status === 'Sakit') {
      sakit++;
    } else if (r.status === 'Cuti') {
      cuti++;
    } else if (r.status === 'Alfa') {
      alfa++;
    }
  }

  const masuk = hadir + dinasLuar;
  const tidakMasuk = izin + sakit + cuti + alfa;
  const total = masuk + tidakMasuk;

  return {
    hadir,
    dinasLuar,
    izin,
    sakit,
    cuti,
    alfa,
    masuk,
    tidakMasuk,
    telat,
    total,
    menitKerja,
  };
}

export function compressImageFile(file: File, maxWidth = 640, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Gagal memproses gambar.'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
