import { ParsedUnitRow } from '../../types/overview';

export function hasValue(val: string | undefined | null): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (/^(0|na|n\/a|nil|-|--|blank|\(blank\)|none)$/i.test(trimmed)) return false;
  return true;
}

export function isPositiveMark(val: string | undefined | null): boolean {
  if (!hasValue(val)) return false;
  const lower = val!.trim().toLowerCase();
  if (/^(no|pending|not\s*done|not\s*ready|rejected|hold|on\s*hold|cancel)/i.test(lower)) {
    return false;
  }
  return true;
}

export function formatShortDate(raw: string | undefined | null, fallbackDate?: Date | null): string {
  if (raw && raw.trim()) {
    const t = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
    if (!/^\[object/i.test(t) && t !== '0') return t;
  }
  if (fallbackDate instanceof Date && !Number.isNaN(fallbackDate.getTime())) {
    return fallbackDate.toISOString().slice(0, 10);
  }
  return '—';
}

export function parseAnyDate(raw: string | undefined | null, fallbackDate?: Date | null): Date | null {
  if (fallbackDate instanceof Date && !Number.isNaN(fallbackDate.getTime())) {
    return fallbackDate;
  }
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned || /^(na|n\/a|nil|-|tbd|pending|no|yes|done|0)$/i.test(cleaned)) {
    return null;
  }
  const isoMatch = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    if (!Number.isNaN(d.getTime()) && d.getFullYear() >= 2015 && d.getFullYear() <= 2035) {
      return d;
    }
  }
  const dmyMatch = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (dmyMatch) {
    const a = Number(dmyMatch[1]);
    const b = Number(dmyMatch[2]);
    let y = Number(dmyMatch[3]);
    if (y < 100) y += 2000;
    const day = a > 12 ? a : b > 12 ? b : a;
    const month = a > 12 ? b - 1 : b > 12 ? a - 1 : b - 1;
    const d = new Date(y, month, day);
    if (!Number.isNaN(d.getTime()) && d.getFullYear() >= 2015 && d.getFullYear() <= 2035) {
      return d;
    }
  }
  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 2015 && parsed.getFullYear() <= 2035) {
    return parsed;
  }
  return null;
}

export function daysBetween(start: Date, end: Date): number {
  const s = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
  const e = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
  return Math.round((e - s) / 86_400_000);
}

export function unitDedupeKey(row: ParsedUnitRow): string {
  const blockCode = (row.details?.unitCode || row.block || '').trim().toUpperCase();
  const unit = (row.unit || '').trim().toUpperCase();
  if (blockCode) return `${row.project.toUpperCase()}::${blockCode}`;
  return `${row.project.toUpperCase()}::${unit}::${row.customerName.trim().toUpperCase()}`;
}

export function parseRupeeString(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.toLowerCase().replace(/[,₹\s]/g, '');
  if (!cleaned || /^(na|n\/a|nil|-|none|blank|\(blank\))$/.test(cleaned)) return 0;
  const match = cleaned.match(/-?\d+(\.\d+)?/);
  if (!match) return 0;
  const num = Number(match[0]);
  if (!Number.isFinite(num) || num < 0) return 0;
  if (cleaned.includes('cr')) return num * 10_000_000;
  if (cleaned.includes('lac') || cleaned.includes('lakh') || /l$/.test(cleaned)) {
    return num * 100_000;
  }
  return num;
}

export function formatRupeesCompact(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '₹0';
  if (Math.abs(value) >= 10_000_000) return `₹${(value / 10_000_000).toFixed(2)} Cr`;
  if (Math.abs(value) >= 100_000) return `₹${(value / 100_000).toFixed(2)} L`;
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const escapeCell = (v: string | number) => {
    const str = String(v ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(',')]
    .concat(rows.map((r) => r.map(escapeCell).join(',')))
    .join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function monthKeyFromDate(d: Date): { key: string; label: string } {
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const y = d.getFullYear();
  const m = d.getMonth();
  return {
    key: `${y}-${String(m + 1).padStart(2, '0')}`,
    label: `${names[m]} '${String(y).slice(-2)}`,
  };
}
