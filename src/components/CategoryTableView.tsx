'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Field, type Item } from '@/lib/db';
import { syncFromCloud, softDeleteItem } from '@/lib/sync';
import {
  CheckCircle2, Loader2, Plus, ArrowUpDown, Filter, Trash2,
  Settings2, CheckSquare, Square, ExternalLink, ListChecks, Snowflake,
} from 'lucide-react';
import { useState, useEffect, useMemo, useRef } from 'react';
import AddFieldModal from './AddFieldModal';
import PopoverSelect from './PopoverSelect';
import ExpandableTextCell from './ExpandableTextCell';
import StatusSettingsModal from './StatusSettingsModal';
import {
  evaluateFormula, inferFieldMeta, toDateInputValue, toTimeInputValue,
} from '@/lib/field-utils';
import { v4 as uuidv4 } from 'uuid';
import ColumnCalcMenu from './ColumnCalcMenu';
import { computeCalc, getCalcKind, type CalcFieldKind, type CalcKey } from '@/lib/column-calc';

const SYSTEM_KEYS = ['url', 'id', 'created', 'edited', 'gcal', 'notion'];
const isSystemKey = (k: string) => SYSTEM_KEYS.some((s) => k.toLowerCase().includes(s));

const DEFAULT_STATUSES = ['Not Started', 'In Progress', 'Done', 'Cancelled', 'STUDIED ✓', 'NOT STUDIED'];

export default function CategoryTableView({ category }: { category: string }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isFieldModalOpen, setIsFieldModalOpen] = useState(false);
  const [editingField, setEditingField] = useState<Field | null>(null);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);

  const [filterStatus, setFilterStatus] = useState('all');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'default', direction: 'desc' });
  const [freezeUpTo, setFreezeUpTo] = useState<string>('__name');

  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`orbit-freeze-${category}`);
      setFreezeUpTo(saved || '__name');
    } catch {
      setFreezeUpTo('__name');
    }
  }, [category]);

  const updateFreeze = (value: string) => {
    setFreezeUpTo(value);
    try {
      localStorage.setItem(`orbit-freeze-${category}`, value);
    } catch {}
  };

  const [calcConfig, setCalcConfig] = useState<Record<string, CalcKey>>({});
  const [calcMenu, setCalcMenu] = useState<{ columnKey: string; x: number; y: number; kind: CalcFieldKind } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`orbit-calc-${category}`);
      setCalcConfig(saved ? JSON.parse(saved) : {});
    } catch {
      setCalcConfig({});
    }
    setCalcMenu(null);
  }, [category]);

  const setCalc = (columnKey: string, key: CalcKey) => {
    setCalcConfig((prev) => {
      const next = { ...prev };
      if (key === 'none') delete next[columnKey];
      else next[columnKey] = key;
      try { localStorage.setItem(`orbit-calc-${category}`, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const migratingRef = useRef(false);

  const itemsRaw = useLiveQuery(() => db.items.filter((i) => i.category?.toUpperCase() === category.toUpperCase() && i.type !== 'note').toArray());
  const fields = useLiveQuery(() => db.fields.filter((f) => f.categoryName === category).toArray());

  const items = useMemo(() => (itemsRaw || []).filter((i) => !i.deleted_at), [itemsRaw]);

  // Auto-migrate fields (tetap seperti sebelumnya)
  useEffect(() => {
    if (!itemsRaw || !fields || migratingRef.current) return;
    if (itemsRaw.length === 0 && fields.length === 0) return;

    const run = async () => {
      migratingRef.current = true;
      try {
        const existingByName = new Map<string, Field>();
        fields.forEach((f) => existingByName.set(f.name, f));

        const metadataKeys = new Set<string>();
        itemsRaw.forEach((item) => Object.keys(item.metadata || {}).forEach((k) => { if (!isSystemKey(k)) metadataKeys.add(k); }));

        const updates: Field[] = [];
        for (const key of Array.from(metadataKeys)) {
          const values = itemsRaw.map((i) => i.metadata?.[key]).filter((v) => v !== undefined);
          const existing = existingByName.get(key);
          const inferred = inferFieldMeta(key, values);

          if (!existing) {
            updates.push({
              id: uuidv4(), categoryName: category, name: key,
              type: (inferred.type as Field['type']) || 'text',
              options: inferred.options || [],
              formulaType: inferred.formulaType,
              created_at: new Date().toISOString(),
            });
          } else if (existing.type === 'text' && inferred.type && inferred.type !== 'text') {
            updates.push({ ...existing, type: inferred.type as Field['type'], options: inferred.options?.length ? inferred.options : existing.options, formulaType: inferred.formulaType ?? existing.formulaType });
          } else if (['select', 'multi_select', 'status'].includes(existing.type)) {
            const merged = Array.from(new Set([...(existing.options || []), ...(inferred.options || [])]));
            if (merged.length !== (existing.options || []).length) updates.push({ ...existing, options: merged });
          }
        }
        if (updates.length > 0) await db.fields.bulkPut(updates);
      } finally {
        migratingRef.current = false;
      }
    };
    run();
  }, [itemsRaw, fields, category]);

  useEffect(() => {
    if (itemsRaw !== undefined && fields !== undefined) setIsLoading(false);
  }, [itemsRaw, fields]);

  const visibleFields = useMemo(() => (fields || []).filter((f) => f.name !== '__status_options'), [fields]);

  const COL_WIDTH = { checkbox: 40, name: 220, status: 140, date: 170 };

  const getFieldWidth = (f: Field): number => {
    switch (f.type) {
      case 'long_text': return 240;
      case 'formula': return 140;
      case 'select': return 160;
      case 'multi_select': return 200;
      case 'checkbox': return 60;
      case 'url': return 220;
      case 'date': return 160;
      case 'status': return 140;
      case 'number': return 120;
      default: return 160;
    }
  };

  const allColumns = useMemo(() => {
    return [
      { key: '__checkbox', width: COL_WIDTH.checkbox },
      { key: '__name', width: COL_WIDTH.name },
      { key: '__status', width: COL_WIDTH.status },
      { key: '__date', width: COL_WIDTH.date },
      ...visibleFields.map((f) => ({ key: `field:${f.id}`, width: getFieldWidth(f) })),
    ];
  }, [visibleFields]);

  const freezeIndex = useMemo(() => {
    if (isMobile) return -1;
    if (freezeUpTo === 'none') return -1;
    return allColumns.findIndex((c) => c.key === freezeUpTo);
  }, [isMobile, freezeUpTo, allColumns]);

  const getCellSticky = (colKey: string, isHeader: boolean, isFooter = false) => {
    const idx = allColumns.findIndex((c) => c.key === colKey);
    if (idx < 0) return { style: {} as React.CSSProperties, className: '' };
    const col = allColumns[idx];

    const baseStyle: React.CSSProperties = {
      width: col.width,
      minWidth: col.width,
      maxWidth: col.width,
    };

    const isFrozen = freezeIndex >= 0 && idx <= freezeIndex;
    const isLast = isFrozen && idx === freezeIndex;

    // ===== FOOTER (sticky bottom, juga sticky left jika kolom di-freeze) =====
    if (isFooter) {
      const style: React.CSSProperties = { ...baseStyle, position: 'sticky', bottom: 0 };
      if (isFrozen) {
        const left = allColumns.slice(0, idx).reduce((s, c) => s + c.width, 0);
        style.left = `${left}px`;
      }
      const z = isFrozen ? 'z-40' : 'z-30';
      const borderClass = isLast
        ? 'border-r border-[#27272A] shadow-[2px_0_6px_rgba(0,0,0,0.35)]'
        : '';
      return {
        style,
        className: `${z} bg-[#121215] border-t border-[#27272A] ${borderClass}`,
      };
    }

    // ===== BODY / HEADER non-frozen =====
    if (!isFrozen) {
      return { style: baseStyle, className: '' };
    }

    // ===== HEADER / BODY frozen (sticky left) =====
    const left = allColumns.slice(0, idx).reduce((s, c) => s + c.width, 0);
    const z = isHeader ? 'z-30' : 'z-10';
    const bg = isHeader ? 'bg-[#18181C]' : 'bg-[#121215] group-hover:bg-[#18181C]';

    return {
      style: { ...baseStyle, position: 'sticky' as const, left: `${left}px` },
      className: `${z} ${bg} ${isLast ? 'border-r border-[#27272A] shadow-[2px_0_6px_rgba(0,0,0,0.35)]' : ''}`,
    };
  };

  const renderHeaderCell = (colKey: string, children: React.ReactNode, extraClass = '') => {
    const s = getCellSticky(colKey, true);
    return (
      <th key={colKey} style={s.style} className={`px-2.5 py-1.5 text-[10px] font-bold text-zinc-400 font-mono ${extraClass} ${s.className}`}>
        {children}
      </th>
    );
  };

  const renderBodyCell = (colKey: string, children: React.ReactNode, extraClass = '') => {
    const s = getCellSticky(colKey, false);
    return (
      <td key={colKey} style={s.style} className={`px-2.5 py-1.5 overflow-hidden ${extraClass} ${s.className}`}>
        {children}
      </td>
    );
  };

  const statusConfigField = useMemo(() => (fields || []).find((f) => f.name === '__status_options'), [fields]);

  const statusOptions = useMemo(() => {
    const fromItems = (itemsRaw || []).map((i) => i.status).filter(Boolean);
    const stored = statusConfigField?.options || [];
    return Array.from(new Set([...DEFAULT_STATUSES, ...fromItems, ...stored]));
  }, [itemsRaw, statusConfigField]);

  const statusColors = useMemo(() => statusConfigField?.optionColors || {}, [statusConfigField]);

  const saveStatusConfig = async (options: string[], colors: Record<string, string>) => {
    if (statusConfigField) {
      await db.fields.update(statusConfigField.id, { options, optionColors: colors });
    } else {
      await db.fields.add({
        id: uuidv4(), categoryName: category, name: '__status_options',
        type: 'status', options, optionColors: colors, created_at: new Date().toISOString(),
      });
    }
    syncFromCloud();
  };

  const handleCreateStatusOption = async (opt: string) => {
    const next = Array.from(new Set([...statusOptions, opt]));
    await saveStatusConfig(next, statusColors);
  };

  const handleCreateFieldOption = async (field: Field, opt: string) => {
    const next = Array.from(new Set([...(field.options || []), opt]));
    await db.fields.update(field.id, { options: next });
    syncFromCloud();
  };

  const handleEditTitle = async (id: string, newTitle: string) => {
    await db.items.update(id, { title: newTitle, updated_at: new Date().toISOString(), sync_status: 'pending' });
    syncFromCloud();
  };

  const handleEditMetadata = async (id: string, fieldName: string, value: any) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    await db.items.update(id, { metadata: { ...(item.metadata || {}), [fieldName]: value }, updated_at: new Date().toISOString(), sync_status: 'pending' });
    syncFromCloud();
  };

  const handleEditStatus = async (id: string, status: string) => {
    await db.items.update(id, { status, updated_at: new Date().toISOString(), sync_status: 'pending' });
    syncFromCloud();
  };

  const handleEditDate = async (id: string, dateVal: string) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    let iso: string | null = null;
    if (dateVal) {
      const [y, m, d] = dateVal.split('-').map(Number);
      const old = item.start_time && !item.is_all_day ? new Date(item.start_time) : null;
      const nd = new Date(y, m - 1, d, old ? old.getHours() : 0, old ? old.getMinutes() : 0, 0);
      iso = nd.toISOString();
    }
    await db.items.update(id, { start_time: iso, updated_at: new Date().toISOString(), sync_status: 'pending' });
    syncFromCloud();
  };

  const handleEditTime = async (id: string, timeVal: string) => {
    const item = items.find((i) => i.id === id);
    if (!item || !item.start_time) return;
    const base = new Date(item.start_time);
    if (!timeVal) {
      base.setHours(0, 0, 0, 0);
      await db.items.update(id, { start_time: base.toISOString(), is_all_day: true, updated_at: new Date().toISOString(), sync_status: 'pending' });
    } else {
      const [h, mi] = timeVal.split(':').map(Number);
      base.setHours(h, mi, 0, 0);
      await db.items.update(id, { start_time: base.toISOString(), is_all_day: false, updated_at: new Date().toISOString(), sync_status: 'pending' });
    }
    syncFromCloud();
  };

  const handleDeleteRow = async (id: string) => {
    if (!confirm('Hapus baris ini?')) return;
    const item = items.find((i) => i.id === id);
    if (item?.gcal_event_id) {
      fetch('/api/sync/delete-event', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: item.gcal_event_id, calendarId: item.gcal_calendar_id }),
      }).catch(() => {});
    }
    await softDeleteItem(id);
  };

  const handleAddRow = async () => {
    const newItem: Item = {
      id: uuidv4(), title: 'New Row', type: 'event', category: category.toUpperCase(),
      status: 'Not Started', priority: 'Medium', is_all_day: false, metadata: {},
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      deleted_at: null, sync_status: 'pending',
    };
    await db.items.add(newItem);
    syncFromCloud();
  };

  const processedItems = useMemo(() => {
    let result = [...items];
    if (filterStatus !== 'all') result = result.filter((i) => (i.status || '').toLowerCase() === filterStatus.toLowerCase());

    if (sortConfig.key !== 'default') {
      const getVal = (item: Item): string | number => {
        if (sortConfig.key === 'title') return (item.title || '').toLowerCase();
        if (sortConfig.key === 'date') return item.start_time ? new Date(item.start_time).getTime() : 0;
        if (sortConfig.key === 'status') return (item.status || '').toLowerCase();
        if (sortConfig.key.startsWith('field:')) {
          const name = sortConfig.key.slice(6);
          const field = visibleFields.find((f) => f.name === name);
          if (!field) return '';
          if (field.type === 'formula') {
            const r = evaluateFormula(field, item);
            const n = parseFloat(r.display);
            return isNaN(n) ? r.display : n;
          }
          const raw = item.metadata?.[name];
          if (typeof raw === 'number') return raw;
          if (Array.isArray(raw)) return raw.join(', ').toLowerCase();
          return String(raw ?? '').toLowerCase();
        }
        return '';
      };
      result.sort((a, b) => {
        const va = getVal(a), vb = getVal(b);
        if (va === vb) return 0;
        if (va === null || va === undefined) return 1;
        if (vb === null || vb === undefined) return -1;
        if (va < vb) return sortConfig.direction === 'asc' ? -1 : 1;
        if (va > vb) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    } else {
      result.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
    }
    return result;
  }, [items, filterStatus, sortConfig, visibleFields]);

  if (isLoading || !itemsRaw || !fields) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
        <Loader2 className="w-8 h-8 animate-spin mb-4 text-blue-500" />
        <p>Memuat tabel {category}...</p>
      </div>
    );
  }

  return (
    <>
      <div className="w-full bg-[#121215] border border-[#27272A] rounded-2xl overflow-hidden flex flex-col h-[calc(100vh-128px)] md:h-[calc(100vh-150px)] min-h-[420px] shadow-lg">
        <div className="px-3 py-2 border-b border-[#27272A] bg-[#121215] flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="flex items-center gap-2">
              <Filter className="w-3 h-3 text-zinc-500" />
              <PopoverSelect compact value={filterStatus} options={['all', ...statusOptions]}
                labels={{ all: 'Semua Status' }} colorMap={statusColors} statusMode
                onChange={(v) => setFilterStatus(String(v))} />
            </div>
            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-3 h-3 text-zinc-500" />
              <PopoverSelect compact value={sortConfig.key}
                options={['default', 'title', 'date', 'status', ...visibleFields.map((f) => `field:${f.name}`)]}
                labels={{ default: 'Urutkan: Default', title: 'Nama', date: 'Tanggal', status: 'Status', ...Object.fromEntries(visibleFields.map((f) => [`field:${f.name}`, f.name])) }}
                onChange={(v) => setSortConfig({ ...sortConfig, key: String(v) })} />
            </div>
            {sortConfig.key !== 'default' && (
              <button onClick={() => setSortConfig({ ...sortConfig, direction: sortConfig.direction === 'asc' ? 'desc' : 'asc' })}
                className="flex items-center gap-1 bg-[#18181C] border border-[#27272A] rounded-lg px-2 py-1 text-[11px] text-zinc-300 hover:text-white">
                {sortConfig.direction === 'asc' ? 'A-Z / 1-9' : 'Z-A / 9-1'}
              </button>
            )}
            <div className="hidden md:flex items-center gap-2 bg-[#18181C] border border-[#27272A] rounded-lg px-3 py-1.5 text-xs text-zinc-300">
              <Snowflake className="w-3.5 h-3.5 text-zinc-500" />
              <select
                value={freezeUpTo}
                onChange={(e) => updateFreeze(e.target.value)}
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="none">Freeze: Off</option>
                <option value="__name">Freeze sampai Name</option>
                <option value="__status">Freeze sampai Status</option>
                <option value="__date">Freeze sampai Date</option>
                {visibleFields.map((f) => (
                  <option key={f.id} value={`field:${f.id}`}>Freeze sampai {f.name}</option>
                ))}
              </select>
            </div>
            <button onClick={() => setIsStatusModalOpen(true)}
              className="flex items-center gap-1.5 bg-[#18181C] border border-[#27272A] hover:border-blue-500/40 rounded-lg px-2 py-1 text-[11px] text-zinc-300 hover:text-white transition-colors">
              <ListChecks className="w-3.5 h-3.5" /> Atur Status
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-zinc-500 font-mono">{processedItems.length} baris</span>
            <button onClick={handleAddRow}
              className="flex items-center gap-1 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium px-2.5 py-1 rounded-lg transition-colors">
              <Plus className="w-3 h-3" /> New Row
            </button>
          </div>
        </div>

        <div className="overflow-auto custom-scrollbar flex-1">
          <table className="w-full text-left border-collapse min-w-max">
          <thead className="sticky top-0 bg-[#18181C] z-20 border-b border-[#27272A]">
            <tr>
              {renderHeaderCell('__checkbox', null, 'w-10')}
              {renderHeaderCell('__name', 'Name')}
              {renderHeaderCell('__status', 'Status')}
              {renderHeaderCell('__date', 'Date')}
              {visibleFields.map((f) =>
                renderHeaderCell(
                  `field:${f.id}`,
                  (
                    <button onClick={() => { setEditingField(f); setIsFieldModalOpen(true); }}
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors" title="Edit kolom">
                      {f.name}
                      {f.type === 'formula' && <span className="text-[9px] text-blue-400 font-normal">ƒ</span>}
                      <Settings2 className="w-2.5 h-2.5 opacity-40 hover:opacity-100" />
                    </button>
                  ),
                  'whitespace-nowrap'
                )
              )}
              <th className="px-2 py-1.5">
                <button onClick={() => { setEditingField(null); setIsFieldModalOpen(true); }}
                  className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-[#222634]" title="Tambah Kolom">
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </th>
            </tr>
          </thead>

            <tbody className="divide-y divide-[#27272A]/60">
              {processedItems.length === 0 ? (
                <tr>
                  <td colSpan={5 + visibleFields.length} className="text-center py-8 text-zinc-500 text-xs">
                    Tidak ada data. Klik &quot;New Row&quot; untuk menambah.
                  </td>
                </tr>
              ) : processedItems.map((item) => {
                const isDone = item.status?.toLowerCase().includes('done') || item.status?.toLowerCase().includes('selesai');
                return (
                  <tr key={item.id} className="hover:bg-[#18181C]/60 transition-colors group">
                    {renderBodyCell('__checkbox',
                      <button onClick={() => handleEditStatus(item.id, isDone ? 'Not Started' : 'Done')}
                        className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${isDone ? 'bg-blue-500 border-blue-500' : 'border-[#3A4150] hover:border-blue-400'}`}>
                        {isDone && <CheckCircle2 className="w-3 h-3 text-white" />}
                      </button>
                    )}

                    {renderBodyCell('__name',
                      <input type="text" defaultValue={item.title || ''}
                        onBlur={(e) => { if (e.target.value !== (item.title || '')) handleEditTitle(item.id, e.target.value); }}
                        className="bg-transparent text-xs text-zinc-100 font-medium focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 w-full"
                        placeholder="Untitled" />
                    )}

                    {renderBodyCell('__status',
                      <PopoverSelect statusMode value={item.status || 'Not Started'} options={statusOptions}
                        colorMap={statusColors} onChange={(v) => handleEditStatus(item.id, String(v))}
                        onCreateOption={handleCreateStatusOption} />,
                      'px-3 py-2'
                    )}

                    {renderBodyCell('__date',
                      <div className="flex flex-col gap-0.5 min-w-0 w-full">
                        <input type="date" value={toDateInputValue(item.start_time)}
                          onChange={(e) => handleEditDate(item.id, e.target.value)}
                          className="bg-transparent text-[11px] text-zinc-300 font-mono focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 [color-scheme:dark] w-full min-w-0" />
                        {item.start_time && (
                          <input type="time" value={toTimeInputValue(item.start_time)}
                            onChange={(e) => handleEditTime(item.id, e.target.value)}
                            className="bg-transparent text-[11px] text-zinc-400 font-mono focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 [color-scheme:dark] w-[70px]" />
                        )}
                      </div>
                    )}

                    {visibleFields.map((f) => {
                      const rawVal = item.metadata?.[f.name];

                      if (f.type === 'long_text') {
                        return renderBodyCell(`field:${f.id}`,
                          <ExpandableTextCell value={rawVal ? String(rawVal) : ''} onSave={(v) => handleEditMetadata(item.id, f.name, v)} />,
                          'max-w-[260px]'
                        );
                      }

                      if (f.type === 'select') {
                        return renderBodyCell(`field:${f.id}`,
                          <PopoverSelect value={rawVal ? String(rawVal) : ''} options={f.options || []} colorMap={f.optionColors}
                            onChange={(v) => handleEditMetadata(item.id, f.name, v || null)}
                            onCreateOption={(opt) => handleCreateFieldOption(f, opt)} />,
                          'px-3 py-2'
                        );
                      }

                      if (f.type === 'multi_select') {
                        const arr = Array.isArray(rawVal) ? rawVal : rawVal ? String(rawVal).split(',').map((s) => s.trim()).filter(Boolean) : [];
                        return renderBodyCell(`field:${f.id}`,
                          <PopoverSelect multi value={arr} options={f.options || []} colorMap={f.optionColors}
                            onChange={(v) => handleEditMetadata(item.id, f.name, v)}
                            onCreateOption={(opt) => handleCreateFieldOption(f, opt)} />,
                          'px-3 py-2'
                        );
                      }

                      if (f.type === 'status') {
                        return renderBodyCell(`field:${f.id}`,
                          <PopoverSelect statusMode value={rawVal ? String(rawVal) : ''} options={f.options || []} colorMap={f.optionColors}
                            onChange={(v) => handleEditMetadata(item.id, f.name, v || null)}
                            onCreateOption={(opt) => handleCreateFieldOption(f, opt)} />,
                          'px-3 py-2'
                        );
                      }

                      if (f.type === 'checkbox') {
                        const checked = Boolean(rawVal);
                        return renderBodyCell(`field:${f.id}`,
                          <button onClick={() => handleEditMetadata(item.id, f.name, !checked)} className="text-zinc-400 hover:text-white">
                            {checked ? <CheckSquare className="w-4 h-4 text-blue-400" /> : <Square className="w-4 h-4" />}
                          </button>
                        );
                      }

                      if (f.type === 'formula') {
                        const res = evaluateFormula(f, item);
                        const toneMap: Record<string, string> = {
                          good: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
                          warn: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
                          danger: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
                          info: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
                          neutral: 'bg-zinc-800 text-zinc-300 border-zinc-700',
                        };
                        const cls = toneMap[res.tone] || toneMap.neutral;
                        const inlineStyle = res.customColor ? {
                          backgroundColor: `color-mix(in srgb, ${res.customColor} 15%, transparent)`,
                          borderColor: `color-mix(in srgb, ${res.customColor} 55%, transparent)`,
                          color: res.customColor,
                        } : undefined;
                        return renderBodyCell(`field:${f.id}`,
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border ${res.customColor ? '' : cls}`}
                            style={inlineStyle}
                            title={res.error || f.formulaExpression}
                          >
                            {res.display}
                          </span>
                        );
                      }

                      if (f.type === 'date') {
                        return renderBodyCell(`field:${f.id}`,
                          <input type="date" value={toDateInputValue(rawVal ? String(rawVal) : '')}
                            onChange={(e) => handleEditMetadata(item.id, f.name, e.target.value ? new Date(`${e.target.value}T00:00:00`).toISOString() : null)}
                            className="bg-transparent text-[11px] text-zinc-300 font-mono focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 [color-scheme:dark]" />
                        );
                      }

                      if (f.type === 'url') {
                        const urlStr = rawVal ? String(rawVal) : '';
                        return renderBodyCell(`field:${f.id}`,
                          <div className="flex items-center gap-1.5">
                            <input type="url" defaultValue={urlStr} onBlur={(e) => handleEditMetadata(item.id, f.name, e.target.value)}
                              className="bg-transparent text-xs text-blue-300 focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 min-w-[120px]" placeholder="-" />
                            {urlStr && <a href={urlStr} target="_blank" rel="noreferrer" className="text-zinc-500 hover:text-blue-400"><ExternalLink className="w-3 h-3" /></a>}
                          </div>
                        );
                      }

                      if (f.type === 'number') {
                        return renderBodyCell(`field:${f.id}`,
                          <input type="number" defaultValue={rawVal !== null && rawVal !== undefined ? String(rawVal) : ''}
                            onBlur={(e) => handleEditMetadata(item.id, f.name, e.target.value === '' ? null : Number(e.target.value))}
                            className="bg-transparent text-xs text-zinc-200 font-mono focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 w-20" placeholder="-" />
                        );
                      }

                      // default: text / email / phone
                      return renderBodyCell(`field:${f.id}`,
                        <input type={f.type === 'email' ? 'email' : f.type === 'phone' ? 'tel' : 'text'}
                          defaultValue={rawVal !== null && rawVal !== undefined ? String(rawVal) : ''}
                          onBlur={(e) => handleEditMetadata(item.id, f.name, e.target.value)}
                          className="bg-transparent text-xs text-zinc-300 focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 w-full min-w-[100px]" placeholder="-" />
                      );
                    })}

                    <td className="px-2 py-1.5">
                      <button onClick={() => handleDeleteRow(item.id)}
                        className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-rose-500 transition-all p-1" title="Hapus Baris">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            <tfoot>
              <tr className="bg-[#121215]">
                {allColumns.map((col) => {
                  const colKey = col.key;
                  const field = colKey.startsWith('field:')
                    ? visibleFields.find((f) => `field:${f.id}` === colKey)
                    : undefined;
                  const kind = getCalcKind(colKey, field);
                  const calc = (calcConfig[colKey] || 'none') as CalcKey;
                  const res = computeCalc(processedItems, colKey, field, calc);
                  const s = getCellSticky(colKey, false, true);

                  return (
                    <td key={colKey} style={s.style} className={`px-2 py-1 ${s.className}`}>
                      <button
                        onClick={(e) => {
                          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                          setCalcMenu({ columnKey: colKey, x: rect.left, y: rect.bottom + 6, kind });
                        }}
                        className="group/calc flex items-center gap-1.5 text-[10px] font-mono whitespace-nowrap transition-colors"
                        title={res ? 'Klik untuk ubah kalkulasi' : 'Klik untuk menambah kalkulasi'}
                      >
                        {res ? (
                          <>
                            <span className="uppercase tracking-wider text-zinc-500 group-hover/calc:text-zinc-300">
                              {res.label}
                            </span>
                            <span className="text-zinc-200 font-semibold">{res.value}</span>
                          </>
                        ) : (
                          <span className="text-zinc-600 group-hover/calc:text-zinc-400">Calculate</span>
                        )}
                      </button>
                    </td>
                  );
                })}
                {/* kolom aksi (delete) — sticky bottom juga */}
                <td
                  className="px-2 py-1 z-30 bg-[#121215] border-t border-[#27272A]"
                  style={{ position: 'sticky', bottom: 0, minWidth: 40 }}
                />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <AddFieldModal isOpen={isFieldModalOpen} onClose={() => { setIsFieldModalOpen(false); setEditingField(null); }} categoryName={category} fieldToEdit={editingField} />
      <StatusSettingsModal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        options={statusOptions}
        colorMap={statusColors}
        onSave={saveStatusConfig}
      />

      <ColumnCalcMenu
        anchor={calcMenu ? { x: calcMenu.x, y: calcMenu.y } : null}
        kind={calcMenu?.kind || 'text'}
        current={(calcMenu && calcConfig[calcMenu.columnKey]) || 'none'}
        onSelect={(key) => {
          if (calcMenu) setCalc(calcMenu.columnKey, key);
        }}
        onClose={() => setCalcMenu(null)}
      />
    </>
  );
}