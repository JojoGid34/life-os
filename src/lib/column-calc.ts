import type { Field, Item } from './db';
import { evaluateFormula } from './field-utils';

export type CalcKey =
  | 'none'
  | 'count_all' | 'count_values' | 'count_unique' | 'count_empty' | 'count_not_empty'
  | 'percent_empty' | 'percent_not_empty'
  | 'sum' | 'average' | 'median' | 'min' | 'max' | 'range'
  | 'date_earliest' | 'date_latest' | 'date_range';

export type CalcFieldKind = 'text' | 'number' | 'date';

export type CalcGroupItem = { key: CalcKey; label: string };
export type CalcGroup = { label: string; items: CalcGroupItem[] };

export function getCalcKind(colKey: string, field?: Field): CalcFieldKind {
  if (colKey === '__date') return 'date';
  if (colKey === '__checkbox') return 'number';
  if (colKey === '__name' || colKey === '__status') return 'text';
  if (field) {
    if (field.type === 'date') return 'date';
    if (field.type === 'number' || field.type === 'checkbox' || field.type === 'formula') return 'number';
  }
  return 'text';
}

export function getCalcGroups(kind: CalcFieldKind): CalcGroup[] {
  const countGroup: CalcGroup = {
    label: 'Count',
    items: [
      { key: 'count_all', label: 'Count all' },
      { key: 'count_values', label: 'Count values' },
      { key: 'count_unique', label: 'Count unique values' },
      { key: 'count_empty', label: 'Count empty' },
      { key: 'count_not_empty', label: 'Count not empty' },
    ],
  };
  const percentGroup: CalcGroup = {
    label: 'Percent',
    items: [
      { key: 'percent_empty', label: 'Percent empty' },
      { key: 'percent_not_empty', label: 'Percent not empty' },
    ],
  };

  if (kind === 'number') {
    return [
      countGroup,
      percentGroup,
      {
        label: 'More options',
        items: [
          { key: 'sum', label: 'Sum' },
          { key: 'average', label: 'Average' },
          { key: 'median', label: 'Median' },
          { key: 'min', label: 'Min' },
          { key: 'max', label: 'Max' },
          { key: 'range', label: 'Range' },
        ],
      },
    ];
  }

  if (kind === 'date') {
    return [
      countGroup,
      percentGroup,
      {
        label: 'Date',
        items: [
          { key: 'date_earliest', label: 'Earliest date' },
          { key: 'date_latest', label: 'Latest date' },
          { key: 'date_range', label: 'Date range' },
        ],
      },
    ];
  }

  return [countGroup, percentGroup];
}

export function getCalcShortLabel(calc: CalcKey): string {
  switch (calc) {
    case 'count_all': return 'COUNT ALL';
    case 'count_values': return 'COUNT';
    case 'count_unique': return 'UNIQUE';
    case 'count_empty': return 'EMPTY';
    case 'count_not_empty': return 'FILLED';
    case 'percent_empty': return '% EMPTY';
    case 'percent_not_empty': return '% FILLED';
    case 'sum': return 'SUM';
    case 'average': return 'AVG';
    case 'median': return 'MEDIAN';
    case 'min': return 'MIN';
    case 'max': return 'MAX';
    case 'range': return 'RANGE';
    case 'date_earliest': return 'EARLIEST';
    case 'date_latest': return 'LATEST';
    case 'date_range': return 'RANGE';
    default: return '';
  }
}

function isEmptyValue(v: any): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

function toNumber(v: any): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number') return isNaN(v) ? null : v;
  const s = String(v).trim();
  if (!s) return null;
  const n = parseFloat(s.replace(',', '.'));
  return isNaN(n) ? null : n;
}

function toDate(v: any): Date | null {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function getRawValues(items: Item[], columnKey: string, field?: Field): any[] {
  return items.map((item) => {
    if (columnKey === '__name') return item.title || '';
    if (columnKey === '__status') return item.status || '';
    if (columnKey === '__date') return item.start_time || null;
    if (columnKey === '__checkbox') {
      const s = (item.status || '').toLowerCase();
      return s.includes('done') || s.includes('selesai');
    }
    if (columnKey.startsWith('field:') && field) {
      const raw = item.metadata?.[field.name];
      if (field.type === 'formula') {
        const res = evaluateFormula(field, item);
        return res.display;
      }
      return raw;
    }
    return undefined;
  });
}

export function computeCalc(
  items: Item[],
  columnKey: string,
  field: Field | undefined,
  calc: CalcKey
): { label: string; value: string } | null {
  if (!calc || calc === 'none') return null;

  const values = getRawValues(items, columnKey, field);
  const total = values.length;
  const label = getCalcShortLabel(calc);

  if (total === 0) return { label, value: '—' };

  const nonEmpty = values.filter((v) => !isEmptyValue(v));

  if (calc === 'count_all') return { label, value: String(total) };
  if (calc === 'count_values') return { label, value: String(nonEmpty.length) };
  if (calc === 'count_empty') return { label, value: String(total - nonEmpty.length) };
  if (calc === 'count_not_empty') return { label, value: String(nonEmpty.length) };
  if (calc === 'count_unique') {
    const set = new Set(
      nonEmpty.map((v) => (Array.isArray(v) ? v.join('|') : String(v).trim().toLowerCase()))
    );
    return { label, value: String(set.size) };
  }
  if (calc === 'percent_empty') {
    const p = ((total - nonEmpty.length) / total) * 100;
    return { label, value: `${p.toFixed(1)}%` };
  }
  if (calc === 'percent_not_empty') {
    const p = (nonEmpty.length / total) * 100;
    return { label, value: `${p.toFixed(1)}%` };
  }

  if (calc === 'sum' || calc === 'average' || calc === 'median' || calc === 'min' || calc === 'max' || calc === 'range') {
    const nums = nonEmpty.map(toNumber).filter((n): n is number => n !== null);
    if (nums.length === 0) return { label, value: '—' };
    const sorted = [...nums].sort((a, b) => a - b);
    const sum = nums.reduce((a, b) => a + b, 0);
    const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, ''));

    if (calc === 'sum') return { label, value: fmt(sum) };
    if (calc === 'average') return { label, value: fmt(sum / nums.length) };
    if (calc === 'median') {
      const mid = Math.floor(sorted.length / 2);
      const m = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
      return { label, value: fmt(m) };
    }
    if (calc === 'min') return { label, value: fmt(sorted[0]) };
    if (calc === 'max') return { label, value: fmt(sorted[sorted.length - 1]) };
    if (calc === 'range') return { label, value: fmt(sorted[sorted.length - 1] - sorted[0]) };
  }

  if (calc === 'date_earliest' || calc === 'date_latest' || calc === 'date_range') {
    const dates = nonEmpty.map(toDate).filter((d): d is Date => d !== null);
    if (dates.length === 0) return { label, value: '—' };
    const times = dates.map((d) => d.getTime());
    const minT = Math.min(...times);
    const maxT = Math.max(...times);
    const fmtDate = (t: number) =>
      new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    if (calc === 'date_earliest') return { label, value: fmtDate(minT) };
    if (calc === 'date_latest') return { label, value: fmtDate(maxT) };
    if (calc === 'date_range') {
      const days = Math.round((maxT - minT) / 86400000);
      return { label, value: `${days}d` };
    }
  }

  return { label, value: '—' };
}