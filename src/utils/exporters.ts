import html2pdf from 'html2pdf.js';
import * as XLSX from 'xlsx';
import { AttendanceRecord, LhkpEntry, User } from '../types';
import {
  calculateWorkMinutes,
  escapeHtml,
  formatAngkaIndonesia,
  formatHariIndonesia,
  formatPeriodeBulan,
  formatTanggalIndonesia,
  formatTimeDot,
  summarizeMonthlyAttendance,
} from './format';

/**
 * Renders an HTML string into a PDF file using html2pdf.js.
 * Uses an onclone hook to strip Tailwind v4 oklch/oklab rules in the cloned document
 * so html2canvas renders pure HEX/RGB styles cleanly without color parser errors.
 */
export async function exportHtmlToPdf(
  bodyHtml: string,
  filename: string,
  orientation: 'portrait' | 'landscape' = 'portrait'
): Promise<void> {
  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-10000px';
  wrapper.style.top = '0';
  wrapper.style.width = orientation === 'landscape' ? '1060px' : '760px';
  wrapper.style.backgroundColor = '#ffffff';
  wrapper.style.color = '#111827';
  wrapper.style.fontFamily = 'Arial, Helvetica, sans-serif';
  wrapper.innerHTML = bodyHtml;
  document.body.appendChild(wrapper);

  try {
    await html2pdf(wrapper, {
      margin: [12, 12, 12, 12],
      filename,
      image: { type: 'jpeg', quality: 0.96 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc: Document) => {
          const styles = clonedDoc.querySelectorAll('style, link[rel="stylesheet"]');
          styles.forEach((el) => {
            if (!el.hasAttribute('data-pdf-safe')) {
              el.remove();
            }
          });
        },
      },
      jsPDF: {
        unit: 'mm',
        format: 'a4',
        orientation,
      },
    });
  } finally {
    document.body.removeChild(wrapper);
  }
}

export function downloadHtmlFile(fullHtml: string, filename: string): void {
  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface LhkpDocumentInput {
  user: User;
  monthStr: string;
  attendanceRecords: AttendanceRecord[];
  entries: LhkpEntry[];
  signDateStr: string;
  kepalaDesaName?: string;
}

export function buildLhkpInnerHtml(input: LhkpDocumentInput): string {
  const { user, monthStr, attendanceRecords, entries, signDateStr, kepalaDesaName } = input;
  const periodeLabel = formatPeriodeBulan(monthStr);
  const summary = summarizeMonthlyAttendance(attendanceRecords, monthStr);
  const monthEntries = entries
    .filter((e) => e.date.startsWith(monthStr))
    .sort((a, b) => a.date.localeCompare(b.date));

  const rowsHtml =
    monthEntries.length === 0
      ? `<tr><td colspan="6" style="padding:14px;text-align:center;color:#64748b;border:1px solid #1f2937;">Belum ada uraian kegiatan pada periode ${escapeHtml(periodeLabel)}.</td></tr>`
      : monthEntries
          .map((item, idx) => {
            const buktiCell = item.buktiFoto
              ? `<img src="${item.buktiFoto}" alt="Bukti ${idx + 1}" style="width:92px;height:68px;object-fit:cover;display:block;margin:0 auto;border:1px solid #cbd5e1;" />`
              : `<span style="color:#64748b;">-</span>`;
            return `
              <tr style="page-break-inside:avoid;">
                <td style="border:1px solid #1f2937;padding:7px 8px;text-align:center;vertical-align:top;">${idx + 1}</td>
                <td style="border:1px solid #1f2937;padding:7px 8px;vertical-align:top;width:135px;">${escapeHtml(formatTanggalIndonesia(item.date, true))}</td>
                <td style="border:1px solid #1f2937;padding:7px 8px;vertical-align:top;">${escapeHtml(item.uraian)}</td>
                <td style="border:1px solid #1f2937;padding:7px 8px;vertical-align:top;">${escapeHtml(item.output)}</td>
                <td style="border:1px solid #1f2937;padding:7px 8px;text-align:center;vertical-align:top;width:85px;">${escapeHtml(item.volume || '-')}</td>
                <td style="border:1px solid #1f2937;padding:6px;text-align:center;vertical-align:middle;width:108px;">${buktiCell}</td>
              </tr>
            `;
          })
          .join('');

  const kadesLabel = kepalaDesaName && kepalaDesaName.trim() ? escapeHtml(kepalaDesaName.trim()) : '(..............................)';

  return `
    <style data-pdf-safe="true">
      .lhkp-doc { font-family: Arial, Helvetica, sans-serif; color: #111827; background: #ffffff; font-size: 12px; line-height: 1.45; }
      .lhkp-doc table { border-collapse: collapse; width: 100%; }
    </style>
    <div class="lhkp-doc" style="background:#ffffff;color:#111827;padding:8px 4px;">
      <div style="text-align:center;margin-bottom:18px;">
        <div style="font-size:15px;font-weight:700;letter-spacing:0.3px;text-transform:uppercase;color:#111827;">
          LAPORAN HASIL KINERJA STAFF DESA (LHKP)
        </div>
        <div style="font-size:12.5px;color:#1f2937;margin-top:3px;">
          Periode ${escapeHtml(periodeLabel)}
        </div>
      </div>

      <table style="width:100%;margin-bottom:16px;font-size:12px;">
        <tr>
          <td style="width:140px;padding:2px 0;">Nama</td>
          <td style="width:14px;padding:2px 0;">:</td>
          <td style="padding:2px 0;font-weight:600;">${escapeHtml(user.nama)}</td>
        </tr>
        ${
          user.nipd && user.nipd !== '-'
            ? `<tr>
                <td style="padding:2px 0;">NIPD</td>
                <td style="padding:2px 0;">:</td>
                <td style="padding:2px 0;">${escapeHtml(user.nipd)}</td>
              </tr>`
            : ''
        }
        <tr>
          <td style="padding:2px 0;">Jabatan</td>
          <td style="padding:2px 0;">:</td>
          <td style="padding:2px 0;">${escapeHtml(user.jabatan)}</td>
        </tr>
        <tr>
          <td style="padding:2px 0;">Desa</td>
          <td style="padding:2px 0;">:</td>
          <td style="padding:2px 0;">${escapeHtml(user.desa)}</td>
        </tr>
        <tr>
          <td style="padding:2px 0;">Kecamatan</td>
          <td style="padding:2px 0;">:</td>
          <td style="padding:2px 0;">${escapeHtml(user.kecamatan)}</td>
        </tr>
      </table>

      <div style="font-weight:700;font-size:12px;margin-bottom:6px;">A. Rekap Presensi (hari)</div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:11.5px;">
        <tr>
          <td style="border:1px solid #1f2937;padding:7px 4px;text-align:center;width:16.66%;">
            <div style="font-weight:700;font-size:13px;">${summary.hadir}</div>
            <div>Hadir</div>
          </td>
          <td style="border:1px solid #1f2937;padding:7px 4px;text-align:center;width:16.66%;">
            <div style="font-weight:700;font-size:13px;">${summary.dinasLuar}</div>
            <div>Dinas Luar</div>
          </td>
          <td style="border:1px solid #1f2937;padding:7px 4px;text-align:center;width:16.66%;">
            <div style="font-weight:700;font-size:13px;">${summary.izin}</div>
            <div>Izin</div>
          </td>
          <td style="border:1px solid #1f2937;padding:7px 4px;text-align:center;width:16.66%;">
            <div style="font-weight:700;font-size:13px;">${summary.sakit}</div>
            <div>Sakit</div>
          </td>
          <td style="border:1px solid #1f2937;padding:7px 4px;text-align:center;width:16.66%;">
            <div style="font-weight:700;font-size:13px;">${summary.cuti}</div>
            <div>Cuti</div>
          </td>
          <td style="border:1px solid #1f2937;padding:7px 4px;text-align:center;width:16.66%;">
            <div style="font-weight:700;font-size:13px;">${summary.alfa}</div>
            <div>Alfa</div>
          </td>
        </tr>
      </table>

      <div style="font-weight:700;font-size:12px;margin-bottom:6px;">B. Uraian Kegiatan</div>
      <table style="width:100%;border-collapse:collapse;margin-bottom:26px;font-size:11.5px;">
        <thead>
          <tr style="background-color:#f3f4f6;">
            <th style="border:1px solid #1f2937;padding:7px 6px;text-align:center;width:36px;">No</th>
            <th style="border:1px solid #1f2937;padding:7px 8px;text-align:left;width:135px;">Tanggal</th>
            <th style="border:1px solid #1f2937;padding:7px 8px;text-align:left;">Uraian Kegiatan</th>
            <th style="border:1px solid #1f2937;padding:7px 8px;text-align:left;">Hasil / Output</th>
            <th style="border:1px solid #1f2937;padding:7px 8px;text-align:center;width:85px;">Volume</th>
            <th style="border:1px solid #1f2937;padding:7px 8px;text-align:center;width:108px;">Bukti</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      <table style="width:100%;margin-top:20px;font-size:12px;page-break-inside:avoid;">
        <tr>
          <td style="width:50%;text-align:center;vertical-align:top;">
            <div>Mengetahui,</div>
            <div>Kepala Desa ${escapeHtml(user.desa)}</div>
            <div style="height:64px;"></div>
            <div style="font-weight:${kepalaDesaName ? '700' : '400'};">${kadesLabel}</div>
          </td>
          <td style="width:50%;text-align:center;vertical-align:top;">
            <div>${escapeHtml(user.desa)}, ${escapeHtml(formatTanggalIndonesia(signDateStr, false))}</div>
            <div>Yang membuat laporan</div>
            <div style="height:64px;"></div>
            <div style="font-weight:700;">${escapeHtml(user.nama)}</div>
            ${
              user.nipd && user.nipd !== '-'
                ? `<div style="font-size:11.5px;">NIPD ${escapeHtml(user.nipd)}</div>`
                : ''
            }
          </td>
        </tr>
      </table>
    </div>
  `;
}

export function buildStandaloneLhkpHtmlFile(input: LhkpDocumentInput): string {
  const periodeLabel = formatPeriodeBulan(input.monthStr);
  const inner = buildLhkpInnerHtml(input);
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LHKP ${escapeHtml(input.user.nama)} - ${escapeHtml(periodeLabel)}</title>
  <style>
    @page { size: A4 portrait; margin: 16mm; }
    body { margin: 0; padding: 28px; background: #f3f4f6; font-family: Arial, Helvetica, sans-serif; }
    .page-sheet { max-width: 794px; margin: 0 auto; background: #ffffff; padding: 36px 40px; box-shadow: 0 2px 10px rgba(0,0,0,0.08); }
    @media print {
      body { background: #ffffff; padding: 0; }
      .page-sheet { box-shadow: none; padding: 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="page-sheet">
    ${inner}
  </div>
</body>
</html>`;
}

export function buildMonthlyAttendancePdfHtml(
  user: User,
  monthStr: string,
  records: AttendanceRecord[]
): string {
  const periodeLabel = formatPeriodeBulan(monthStr);
  const summary = summarizeMonthlyAttendance(records, monthStr);
  const monthRecords = records
    .filter((r) => r.date.startsWith(monthStr))
    .sort((a, b) => a.date.localeCompare(b.date));

  const rowsHtml =
    monthRecords.length === 0
      ? `<tr><td colspan="8" style="padding:14px;text-align:center;color:#64748b;border:1px solid #cbd5e1;">Belum ada data presensi pada periode ${escapeHtml(periodeLabel)}.</td></tr>`
      : monthRecords
          .map((r, i) => {
            const mins = calculateWorkMinutes(r);
            const lateStyle = r.isLate ? 'color:#dc2626;font-weight:700;' : 'color:#111827;';
            const statusText = r.isLate ? `${r.status} (Telat ${r.lateMinutes} mnt)` : r.status;
            return `
              <tr style="background:${i % 2 === 1 ? '#f8fafc' : '#ffffff'};page-break-inside:avoid;">
                <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${i + 1}</td>
                <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(formatTanggalIndonesia(r.date, false))}</td>
                <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(formatHariIndonesia(r.date))}</td>
                <td style="border:1px solid #cbd5e1;padding:6px 8px;${lateStyle}">${escapeHtml(statusText)}</td>
                <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;${lateStyle}">${escapeHtml(formatTimeDot(r.checkIn))}</td>
                <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;">${escapeHtml(formatTimeDot(r.checkOut))}</td>
                <td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:right;">${formatAngkaIndonesia(mins)} menit</td>
                <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(r.keterangan || '-')}</td>
              </tr>
            `;
          })
          .join('');

  return `
    <style data-pdf-safe="true">
      .att-doc { font-family: Arial, Helvetica, sans-serif; color: #111827; background: #ffffff; font-size: 11.5px; }
      .att-doc table { border-collapse: collapse; width: 100%; }
    </style>
    <div class="att-doc">
      <div style="text-align:center;margin-bottom:14px;">
        <div style="font-size:15px;font-weight:700;letter-spacing:0.4px;text-transform:uppercase;color:#111827;">
          REKAP PRESENSI STAFF DESA
        </div>
        <div style="font-size:12.5px;font-weight:600;color:#1f2937;margin-top:2px;">
          Desa ${escapeHtml(user.desa)} — Periode ${escapeHtml(periodeLabel)}
        </div>
      </div>

      <table style="width:100%;margin-bottom:12px;font-size:11.5px;">
        <tr>
          <td style="width:110px;padding:2px 0;">Nama</td>
          <td style="width:12px;">:</td>
          <td style="font-weight:700;">${escapeHtml(user.nama)}</td>
          <td style="width:110px;">Desa</td>
          <td style="width:12px;">:</td>
          <td>${escapeHtml(user.desa)}</td>
        </tr>
        <tr>
          <td style="padding:2px 0;">NIPD</td>
          <td>:</td>
          <td>${escapeHtml(user.nipd || '-')}</td>
          <td>Kecamatan</td>
          <td>:</td>
          <td>${escapeHtml(user.kecamatan)}</td>
        </tr>
        <tr>
          <td style="padding:2px 0;">Jabatan</td>
          <td>:</td>
          <td colspan="4">${escapeHtml(user.jabatan)}</td>
        </tr>
      </table>

      <table style="width:100%;margin-bottom:14px;border-collapse:collapse;font-size:11.5px;">
        <thead>
          <tr style="background:#14532d;color:#ffffff;">
            <th style="border:1px solid #14532d;padding:7px;text-align:center;">Masuk</th>
            <th style="border:1px solid #14532d;padding:7px;text-align:center;">Tidak Masuk</th>
            <th style="border:1px solid #14532d;padding:7px;text-align:center;">Telat</th>
            <th style="border:1px solid #14532d;padding:7px;text-align:center;">Total</th>
            <th style="border:1px solid #14532d;padding:7px;text-align:center;">Menit Kerja</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;font-weight:700;">${summary.masuk} hari</td>
            <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;font-weight:700;">${summary.tidakMasuk} hari</td>
            <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;font-weight:700;color:${summary.telat > 0 ? '#dc2626' : '#111827'};">${summary.telat} kali</td>
            <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;font-weight:700;">${summary.total} hari</td>
            <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;font-weight:700;">${formatAngkaIndonesia(summary.menitKerja)} menit</td>
          </tr>
        </tbody>
      </table>

      <table style="width:100%;border-collapse:collapse;font-size:11px;">
        <thead>
          <tr style="background:#14532d;color:#ffffff;">
            <th style="border:1px solid #14532d;padding:7px 6px;text-align:center;width:32px;">No</th>
            <th style="border:1px solid #14532d;padding:7px 8px;text-align:left;">Tanggal</th>
            <th style="border:1px solid #14532d;padding:7px 8px;text-align:left;">Hari</th>
            <th style="border:1px solid #14532d;padding:7px 8px;text-align:left;">Status</th>
            <th style="border:1px solid #14532d;padding:7px 8px;text-align:center;">Masuk</th>
            <th style="border:1px solid #14532d;padding:7px 8px;text-align:center;">Pulang</th>
            <th style="border:1px solid #14532d;padding:7px 8px;text-align:right;">Menit Kerja</th>
            <th style="border:1px solid #14532d;padding:7px 8px;text-align:left;">Keterangan</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  `;
}

export function exportMonthlyAttendanceExcel(
  user: User,
  monthStr: string,
  records: AttendanceRecord[]
): void {
  const periodeLabel = formatPeriodeBulan(monthStr);
  const summary = summarizeMonthlyAttendance(records, monthStr);
  const monthRecords = records
    .filter((r) => r.date.startsWith(monthStr))
    .sort((a, b) => a.date.localeCompare(b.date));

  const sheetData: (string | number)[][] = [
    ['REKAP PRESENSI STAFF DESA'],
    [`Desa ${user.desa} — Periode ${periodeLabel}`],
    [],
    ['Nama', user.nama, 'NIPD', user.nipd || '-'],
    ['Jabatan', user.jabatan, 'Kecamatan', user.kecamatan],
    [],
    ['RINGKASAN BULANAN'],
    ['Masuk', 'Tidak Masuk', 'Telat', 'Total', 'Menit Kerja'],
    [summary.masuk, summary.tidakMasuk, summary.telat, summary.total, summary.menitKerja],
    [],
    ['DETAIL PRESENSI HARIAN'],
    ['No', 'Tanggal', 'Hari', 'Status', 'Jam Masuk', 'Jam Pulang', 'Terlambat', 'Menit Kerja', 'Keterangan'],
  ];

  monthRecords.forEach((r, idx) => {
    sheetData.push([
      idx + 1,
      formatTanggalIndonesia(r.date, false),
      formatHariIndonesia(r.date),
      r.status,
      formatTimeDot(r.checkIn),
      formatTimeDot(r.checkOut),
      r.isLate ? `Terlambat (${r.lateMinutes} menit)` : 'Tepat Waktu',
      calculateWorkMinutes(r),
      r.keterangan || '-',
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 20 },
    { wch: 12 },
    { wch: 14 },
    { wch: 12 },
    { wch: 12 },
    { wch: 22 },
    { wch: 14 },
    { wch: 30 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Presensi');
  const safeName = user.nama.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `Rekap_Absensi_${safeName}_${monthStr}.xlsx`);
}

export interface AdminStaffAttendanceRow {
  user: User;
  records: AttendanceRecord[];
  todayRecord?: AttendanceRecord;
  summary: ReturnType<typeof summarizeMonthlyAttendance>;
}

export function buildAdminAttendancePdfHtml(
  rows: AdminStaffAttendanceRow[],
  monthStr: string,
  referenceDateStr: string
): string {
  const periodeLabel = formatPeriodeBulan(monthStr);
  const desaLabel = rows[0]?.user.desa || 'Pemerintah Desa';
  const kecamatanLabel = rows[0]?.user.kecamatan ? `Kecamatan ${rows[0].user.kecamatan}` : 'Pemerintahan Desa';

  const bodyRows =
    rows.length === 0
      ? `<tr><td colspan="10" style="padding:14px;text-align:center;color:#64748b;border:1px solid #cbd5e1;">Belum ada data staff desa.</td></tr>`
      : rows
          .map((item, idx) => {
            const { user, summary, todayRecord } = item;
            const todayStatus = todayRecord ? todayRecord.status : 'BELUM PRESENSI';
            const todayIn = todayRecord ? formatTimeDot(todayRecord.checkIn) : '-';
            const todayOut = todayRecord ? formatTimeDot(todayRecord.checkOut) : '-';
            const isLateToday = todayRecord?.isLate;
            return `
              <tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};page-break-inside:avoid;">
                <td style="border:1px solid #e2e8f0;padding:7px 6px;text-align:center;">${idx + 1}</td>
                <td style="border:1px solid #e2e8f0;padding:7px 8px;font-weight:700;">${escapeHtml(user.nama)}</td>
                <td style="border:1px solid #e2e8f0;padding:7px 8px;font-family:monospace;">${escapeHtml(user.nipd || '-')}</td>
                <td style="border:1px solid #e2e8f0;padding:7px 8px;">${escapeHtml(user.jabatan)}</td>
                <td style="border:1px solid #e2e8f0;padding:7px 8px;${isLateToday ? 'color:#dc2626;font-weight:700;' : ''}">${escapeHtml(todayStatus)}</td>
                <td style="border:1px solid #e2e8f0;padding:7px 8px;text-align:center;${isLateToday ? 'color:#dc2626;font-weight:700;' : ''}">${escapeHtml(todayIn)}</td>
                <td style="border:1px solid #e2e8f0;padding:7px 8px;text-align:center;">${escapeHtml(todayOut)}</td>
                <td style="border:1px solid #e2e8f0;padding:7px 8px;text-align:center;">${summary.masuk} / ${summary.tidakMasuk} / ${summary.telat}</td>
                <td style="border:1px solid #e2e8f0;padding:7px 8px;text-align:right;font-weight:600;">${formatAngkaIndonesia(summary.menitKerja)} menit</td>
                <td style="border:1px solid #e2e8f0;padding:7px 8px;">${escapeHtml(todayRecord?.keterangan || '-')}</td>
              </tr>
            `;
          })
          .join('');

  return `
    <style data-pdf-safe="true">
      .adm-pres { font-family: Arial, Helvetica, sans-serif; color: #0f172a; background: #ffffff; font-size: 11px; }
      .adm-pres table { border-collapse: collapse; width: 100%; }
    </style>
    <div class="adm-pres">
      <div style="text-align:center;margin-bottom:10px;">
        <div style="font-size:16px;font-weight:700;letter-spacing:0.5px;text-transform:uppercase;">
          PRESENSI STAFF DESA
        </div>
        <div style="font-size:12.5px;font-weight:700;margin-top:2px;">
          ${escapeHtml(desaLabel)} — ${escapeHtml(formatTanggalIndonesia(referenceDateStr, true))} (Periode ${escapeHtml(periodeLabel)})
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#475569;margin-bottom:8px;">
        <span>${escapeHtml(kecamatanLabel)}</span>
        <span>Jumlah: ${rows.length} staff</span>
      </div>
      <table>
        <thead>
          <tr style="background:#14532d;color:#ffffff;">
            <th style="padding:8px 6px;text-align:center;">No</th>
            <th style="padding:8px;text-align:left;">Nama</th>
            <th style="padding:8px;text-align:left;">NIPD</th>
            <th style="padding:8px;text-align:left;">Jabatan</th>
            <th style="padding:8px;text-align:left;">Status Hari Ini</th>
            <th style="padding:8px;text-align:center;">Masuk</th>
            <th style="padding:8px;text-align:center;">Pulang</th>
            <th style="padding:8px;text-align:center;">Masuk / Tdk / Telat</th>
            <th style="padding:8px;text-align:right;">Menit Bulan Ini</th>
            <th style="padding:8px;text-align:left;">Keterangan</th>
          </tr>
        </thead>
        <tbody>
          ${bodyRows}
        </tbody>
      </table>
    </div>
  `;
}

export function exportAdminAttendanceExcel(
  rows: AdminStaffAttendanceRow[],
  monthStr: string
): void {
  const periodeLabel = formatPeriodeBulan(monthStr);
  const summarySheet: (string | number)[][] = [
    ['REKAP PRESENSI GABUNGAN STAFF DESA'],
    [`Periode: ${periodeLabel}`],
    [],
    [
      'No',
      'Nama',
      'NIPD',
      'Jabatan',
      'Desa',
      'Kecamatan',
      'Masuk',
      'Tidak Masuk',
      'Telat',
      'Total Hari',
      'Menit Kerja',
    ],
  ];

  rows.forEach((item, idx) => {
    summarySheet.push([
      idx + 1,
      item.user.nama,
      item.user.nipd || '-',
      item.user.jabatan,
      item.user.desa,
      item.user.kecamatan,
      item.summary.masuk,
      item.summary.tidakMasuk,
      item.summary.telat,
      item.summary.total,
      item.summary.menitKerja,
    ]);
  });

  const detailSheet: (string | number)[][] = [
    ['DETAIL PRESENSI HARIAN SELURUH STAFF'],
    [`Periode: ${periodeLabel}`],
    [],
    ['Nama', 'NIPD', 'Jabatan', 'Tanggal', 'Status', 'Jam Masuk', 'Jam Pulang', 'Telat (Menit)', 'Menit Kerja', 'Keterangan'],
  ];

  rows.forEach((item) => {
    const monthRecs = item.records
      .filter((r) => r.date.startsWith(monthStr))
      .sort((a, b) => a.date.localeCompare(b.date));
    monthRecs.forEach((r) => {
      detailSheet.push([
        item.user.nama,
        item.user.nipd || '-',
        item.user.jabatan,
        r.date,
        r.status,
        formatTimeDot(r.checkIn),
        formatTimeDot(r.checkOut),
        r.isLate ? r.lateMinutes : 0,
        calculateWorkMinutes(r),
        r.keterangan || '-',
      ]);
    });
  });

  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.aoa_to_sheet(summarySheet);
  ws1['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 22 },
    { wch: 26 },
    { wch: 16 },
    { wch: 16 },
    { wch: 10 },
    { wch: 12 },
    { wch: 10 },
    { wch: 12 },
    { wch: 14 },
  ];
  const ws2 = XLSX.utils.aoa_to_sheet(detailSheet);
  ws2['!cols'] = [
    { wch: 24 },
    { wch: 22 },
    { wch: 26 },
    { wch: 14 },
    { wch: 14 },
    { wch: 12 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 28 },
  ];

  XLSX.utils.book_append_sheet(wb, ws1, 'Rekap Gabungan');
  XLSX.utils.book_append_sheet(wb, ws2, 'Detail Harian');
  XLSX.writeFile(wb, `Rekap_Presensi_Gabungan_${monthStr}.xlsx`);
}

export interface AdminLhkpStaffBlock {
  user: User;
  entries: LhkpEntry[];
  attendance: AttendanceRecord[];
}

export function buildAdminLhkpPdfHtml(
  blocks: AdminLhkpStaffBlock[],
  monthStr: string
): string {
  const periodeLabel = formatPeriodeBulan(monthStr);
  const rowsHtml = blocks
    .flatMap((block) =>
      block.entries
        .filter((e) => e.date.startsWith(monthStr))
        .map((entry) => ({ user: block.user, entry }))
    )
    .sort((a, b) => a.entry.date.localeCompare(b.entry.date))
    .map((item, idx) => {
      const bukti = item.entry.buktiFoto
        ? `<img src="${item.entry.buktiFoto}" alt="Bukti" style="width:76px;height:56px;object-fit:cover;display:block;margin:0 auto;border:1px solid #cbd5e1;" />`
        : '-';
      return `
        <tr style="page-break-inside:avoid;">
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${idx + 1}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;">
            <div style="font-weight:700;">${escapeHtml(item.user.nama)}</div>
            <div style="font-size:10px;color:#475569;">${escapeHtml(item.user.jabatan)}</div>
          </td>
          <td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(formatTanggalIndonesia(item.entry.date, true))}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(item.entry.uraian)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(item.entry.output)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${escapeHtml(item.entry.volume || '-')}</td>
          <td style="border:1px solid #cbd5e1;padding:5px;text-align:center;">${bukti}</td>
        </tr>
      `;
    })
    .join('');

  return `
    <style data-pdf-safe="true">
      .adm-lhkp { font-family: Arial, Helvetica, sans-serif; color: #111827; background: #ffffff; font-size: 11px; }
      .adm-lhkp table { border-collapse: collapse; width: 100%; }
    </style>
    <div class="adm-lhkp">
      <div style="text-align:center;margin-bottom:14px;">
        <div style="font-size:15px;font-weight:700;text-transform:uppercase;">
          REKAPITULASI LHKP STAFF DESA
        </div>
        <div style="font-size:12px;color:#334155;margin-top:2px;">
          Periode ${escapeHtml(periodeLabel)}
        </div>
      </div>
      <table>
        <thead>
          <tr style="background:#14532d;color:#ffffff;">
            <th style="border:1px solid #14532d;padding:7px;width:32px;text-align:center;">No</th>
            <th style="border:1px solid #14532d;padding:7px;text-align:left;width:140px;">Staff Desa</th>
            <th style="border:1px solid #14532d;padding:7px;text-align:left;width:120px;">Tanggal</th>
            <th style="border:1px solid #14532d;padding:7px;text-align:left;">Uraian Kegiatan</th>
            <th style="border:1px solid #14532d;padding:7px;text-align:left;">Hasil / Output</th>
            <th style="border:1px solid #14532d;padding:7px;text-align:center;width:70px;">Volume</th>
            <th style="border:1px solid #14532d;padding:7px;text-align:center;width:90px;">Bukti</th>
          </tr>
        </thead>
        <tbody>
          ${
            rowsHtml ||
            `<tr><td colspan="7" style="padding:14px;text-align:center;color:#64748b;border:1px solid #cbd5e1;">Belum ada kegiatan LHKP pada periode ${escapeHtml(periodeLabel)}.</td></tr>`
          }
        </tbody>
      </table>
    </div>
  `;
}

export function exportAdminLhkpExcel(
  blocks: AdminLhkpStaffBlock[],
  monthStr: string
): void {
  const periodeLabel = formatPeriodeBulan(monthStr);
  const rows: (string | number)[][] = [
    ['REKAPITULASI LHKP STAFF DESA'],
    [`Periode: ${periodeLabel}`],
    [],
    ['No', 'Nama', 'NIPD', 'Jabatan', 'Desa', 'Tanggal', 'Uraian Kegiatan', 'Hasil / Output', 'Volume', 'Ada Foto Bukti'],
  ];

  let idx = 1;
  blocks.forEach((b) => {
    b.entries
      .filter((e) => e.date.startsWith(monthStr))
      .sort((a, c) => a.date.localeCompare(c.date))
      .forEach((entry) => {
        rows.push([
          idx++,
          b.user.nama,
          b.user.nipd || '-',
          b.user.jabatan,
          b.user.desa,
          formatTanggalIndonesia(entry.date, true),
          entry.uraian,
          entry.output,
          entry.volume || '-',
          entry.buktiFoto ? 'Ya' : 'Tidak',
        ]);
      });
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 22 },
    { wch: 22 },
    { wch: 24 },
    { wch: 16 },
    { wch: 24 },
    { wch: 36 },
    { wch: 30 },
    { wch: 14 },
    { wch: 14 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap LHKP');
  XLSX.writeFile(wb, `Rekap_LHKP_Gabungan_${monthStr}.xlsx`);
}
