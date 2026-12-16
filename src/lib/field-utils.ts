import type { Field, Item } from './db';
import type React from 'react';

const PILL_PALETTE = [
  'bg-amber-900/60 text-amber-200 border-amber-700/50',
  'bg-rose-900/60 text-rose-200 border-rose-700/50',
  'bg-blue-900/60 text-blue-200 border-blue-700/50',
  'bg-yellow-900/60 text-yellow-200 border-yellow-700/50',
  'bg-emerald-900/60 text-emerald-200 border-emerald-700/50',
  'bg-purple-900/60 text-purple-200 border-purple-700/50',
  'bg-pink-900/60 text-pink-200 border-pink-700/50',
  'bg-orange-900/60 text-orange-200 border-orange-700/50',
  'bg-cyan-900/60 text-cyan-200 border-cyan-700/50',
  'bg-zinc-800 text-zinc-300 border-zinc-700',
];

function hashString(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function getPillClass(value: string, isStatus = false): string {
  const v = (value || '').trim().toLowerCase();

  if (isStatus) {
    if (v.includes('done') || v.includes('selesai') || v.includes('complete')) return 'bg-emerald-900/60 text-emerald-200 border-emerald-700/50';
    if (v.includes('studied') && !v.includes('not')) return 'bg-cyan-900/60 text-cyan-200 border-cyan-700/50';
    if (v.includes('not studied') || v.includes('not started') || v.includes('belum')) return 'bg-amber-900/60 text-amber-200 border-amber-700/50';
    if (v.includes('progress') || v.includes('sedang')) return 'bg-yellow-900/60 text-yellow-200 border-yellow-700/50';
    if (v.includes('cancel') || v.includes('batal')) return 'bg-rose-900/60 text-rose-200 border-rose-700/50';
  }

  if (v === 'high' || v === 'tinggi' || v === 'urgent') return 'bg-rose-900/60 text-rose-200 border-rose-700/50';
  if (v === 'mid' || v === 'medium' || v === 'sedang') return 'bg-yellow-900/60 text-yellow-200 border-yellow-700/50';
  if (v === 'low' || v === 'rendah') return 'bg-emerald-900/60 text-emerald-200 border-emerald-700/50';
  if (v.startsWith('pas-')) return 'bg-amber-900/60 text-amber-200 border-amber-700/50';

  return PILL_PALETTE[hashString(v) % PILL_PALETTE.length];
}

export function inferFieldMeta(name: string, values: any[]): Partial<Field> {
  const lower = name.toLowerCase();
  const nonNull = values.filter((v) => v !== null && v !== undefined && v !== '');

  // Formula
  if (/(days?\s*left|sisa\s*hari|countdown|remaining)/i.test(name)) {
    return { type: 'formula', formulaType: 'days_left' };
  }
  if (/(^|\b)grade(\b|$)|predikat|nilai\s*huruf/i.test(lower)) {
    return { type: 'formula', formulaType: 'grade' };
  }

  // Long text
  if (
    /(notes?|catatan|description|deskripsi|keterangan|summary)/i.test(lower) ||
    nonNull.some((v) => typeof v === 'string' && (v.includes('\n') || v.length > 80))
  ) {
    return { type: 'long_text' };
  }

  // Multi-select (array)
  const hasArray = nonNull.some((v) => Array.isArray(v));
  if (hasArray) {
    const flat = nonNull.flatMap((v) => (Array.isArray(v) ? v : [v])).map(String);
    return { type: 'multi_select', options: Array.from(new Set(flat)) };
  }

  // Select / multi-select by known names
  const isSelectName = /(test\s*type|subject|mapel|pelajaran|priority|prioritas|difficulty|kesulitan|level|status|category|kategori|tag|tipe|type)/i.test(name);
  const uniqueStrings = Array.from(
    new Set(
      nonNull
        .filter((v) => typeof v === 'string' || typeof v === 'number')
        .map((v) => String(v).trim())
        .filter(Boolean)
    )
  );

  if (isSelectName || (uniqueStrings.length > 0 && uniqueStrings.length <= 25 && nonNull.every((v) => typeof v === 'string' || typeof v === 'number'))) {
    if (/subject/i.test(name) && nonNull.some((v) => typeof v === 'string' && v.includes(','))) {
      const flat = nonNull.flatMap((v) => String(v).split(',').map((s) => s.trim())).filter(Boolean);
      return { type: 'multi_select', options: Array.from(new Set(flat)) };
    }
    return { type: 'select', options: uniqueStrings };
  }

  if (nonNull.every((v) => typeof v === 'number')) return { type: 'number' };
  if (nonNull.every((v) => typeof v === 'boolean')) return { type: 'checkbox' };
  if (/url|link/i.test(name)) return { type: 'url' };
  if (/email/i.test(name)) return { type: 'email' };
  if (/phone|telp|hp/i.test(name)) return { type: 'phone' };
  if (/^(date|tanggal|deadline)$/i.test(name)) return { type: 'date' };

  return { type: 'text' };
}

function findScore(item: Item): number | null {
  const meta = item.metadata || {};
  const keys = Object.keys(meta);
  const scoreKey = keys.find((k) => /(score|nilai|mark|points)/i.test(k));
  if (scoreKey) {
    const n = parseFloat(String(meta[scoreKey]).replace(',', '.'));
    if (!isNaN(n)) return n;
  }
  return null;
}

function findDate(item: Item): string | null {
  const meta = item.metadata || {};
  if (item.start_time) return item.start_time;
  const keys = Object.keys(meta);
  const dateKey = keys.find((k) => /(date|tanggal|deadline|due)/i.test(k));
  if (dateKey && meta[dateKey]) return String(meta[dateKey]);
  return null;
}

export function evaluateFormula(field: Field, item: Item): { display: string; tone: 'good' | 'warn' | 'danger' | 'neutral' } {
  const type = field.formulaType || (/left|remaining/i.test(field.name) ? 'days_left' : /grade/i.test(field.name) ? 'grade' : 'custom');

  if (type === 'days_left') {
    const dateStr = findDate(item);
    if (!dateStr) return { display: '-', tone: 'neutral' };
    const target = new Date(dateStr);
    if (isNaN(target.getTime())) return { display: '-', tone: 'neutral' };
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targetDay = new Date(target);
    targetDay.setHours(0, 0, 0, 0);
    const diff = Math.round((targetDay.getTime() - today.getTime()) / 86400000);
    if (diff === 0) return { display: 'Today', tone: 'warn' };
    if (diff > 0) return { display: `${diff}d left`, tone: diff <= 3 ? 'warn' : 'good' };
    return { display: `${Math.abs(diff)}d ago`, tone: 'danger' };
  }

  if (type === 'grade') {
    const score = findScore(item);
    if (score === null) return { display: '-', tone: 'neutral' };
    if (score >= 90) return { display: 'A', tone: 'good' };
    if (score >= 80) return { display: 'B', tone: 'good' };
    if (score >= 70) return { display: 'C', tone: 'warn' };
    if (score >= 60) return { display: 'D', tone: 'warn' };
    return { display: 'E', tone: 'danger' };
  }

  // Custom expression
  if (!field.formulaExpression) return { display: '-', tone: 'neutral' };
  try {
    let expr = field.formulaExpression;
    const meta = item.metadata || {};

    // Support daysLeft({Date}) and grade({Score})
    expr = expr.replace(/daysLeft\(\s*\{([^}]+)\}\s*\)/gi, () => {
      const d = evaluateFormula({ ...field, formulaType: 'days_left' }, item).display;
      const m = d.match(/-?\d+/);
      return m ? m[0] : '0';
    });
    expr = expr.replace(/grade\(\s*\{([^}]+)\}\s*\)/gi, () => {
      const score = findScore(item);
      return score !== null ? String(score) : '0';
    });

    expr = expr.replace(/\{([^}]+)\}/g, (_m, key) => {
      const k = String(key).trim();
      const raw = k.toLowerCase() === 'date' ? item.start_time : meta[k] ?? item[k as keyof Item];
      if (typeof raw === 'number') return String(raw);
      const n = parseFloat(String(raw));
      if (!isNaN(n)) return String(n);
      return '0';
    });

    if (!/^[0-9+\-*/().\s]+$/.test(expr)) return { display: '-', tone: 'neutral' };
    const result = Function(`"use strict"; return (${expr});`)();
    if (typeof result !== 'number' || isNaN(result)) return { display: '-', tone: 'neutral' };
    return { display: String(Number(result.toFixed(2))), tone: 'neutral' };
  } catch {
    return { display: '-', tone: 'neutral' };
  }
}

export function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatMetadataValue(val: any): string {
  if (val === null || val === undefined || val === '') return '-';
  if (Array.isArray(val)) return val.join(', ');
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  return String(val);
}

export const STATUS_DEFAULT_COLORS: Record<string, string> = {
  'Not Started': '#F59E0B',
  'In Progress': '#EAB308',
  'Done': '#10B981',
  'Cancelled': '#F43F5E',
  'STUDIED ✓': '#06B6D4',
  'NOT STUDIED': '#F59E0B',
};

export function hexToRgb(hex: string) {
  const m = hex.replace('#', '').match(/^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!m) return null;
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
}

export function resolvePillStyle(
  label: string,
  colorMap?: Record<string, string>,
  statusMode = false
): React.CSSProperties | undefined {
  const color = colorMap?.[label] || (statusMode ? STATUS_DEFAULT_COLORS[label] : undefined);
  if (!color) return undefined;
  const rgb = hexToRgb(color);
  if (!rgb) return undefined;
  return {
    backgroundColor: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.18)`,
    borderColor: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.55)`,
    color,
  };
}

export function toTimeInputValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  if (d.getHours() === 0 && d.getMinutes() === 0) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}