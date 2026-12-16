'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Field, type Item } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { supabase } from '@/lib/supabase';
import {
  CheckCircle2, Loader2, Plus, ArrowUpDown, Filter, Trash2,
  Settings2, CheckSquare, Square, ExternalLink
} from 'lucide-react';
import { useState, useEffect, useMemo, useRef } from 'react';
import AddFieldModal from './AddFieldModal';
import PopoverSelect from './PopoverSelect';
import ExpandableTextCell from './ExpandableTextCell';
import {
  evaluateFormula, inferFieldMeta, getPillClass, toDateInputValue, formatMetadataValue
} from '@/lib/field-utils';
import { v4 as uuidv4 } from 'uuid';

const SYSTEM_KEYS = ['url', 'id', 'created', 'edited', 'gcal', 'notion'];
const isSystemKey = (k: string) => SYSTEM_KEYS.some((s) => k.toLowerCase().includes(s));

const DEFAULT_STATUSES = [
  'Not Started', 'In Progress', 'Done', 'Cancelled',
  'STUDIED ✓', 'NOT STUDIED', 'DONE'
];

export default function CategoryTableView({ category }: { category: string }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isFieldModalOpen, setIsFieldModalOpen] = useState(false);
  const [editingField, setEditingField] = useState<Field | null>(null);

  const [filterStatus, setFilterStatus] = useState('all');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({
    key: 'default',
    direction: 'desc',
  });

  const migratingRef = useRef(false);

  const items = useLiveQuery(
    () => db.items.filter((i) => i.category?.toUpperCase() === category.toUpperCase()).toArray()
  );

  const fields = useLiveQuery(
    () => db.fields.filter((f) => f.categoryName === category).toArray()
  );

  // Auto-migrate & smart upgrade field types
  useEffect(() => {
    if (!items || !fields || migratingRef.current) return;
    if (items.length === 0 && fields.length === 0) return;

    const run = async () => {
      migratingRef.current = true;
      try {
        const existingByName = new Map<string, Field>();
        fields.forEach((f) => existingByName.set(f.name, f));

        const metadataKeys = new Set<string>();
        items.forEach((item) => {
          Object.keys(item.metadata || {}).forEach((k) => {
            if (!isSystemKey(k)) metadataKeys.add(k);
          });
        });

        const updates: Field[] = [];

        for (const key of Array.from(metadataKeys)) {
          const values = items.map((i) => i.metadata?.[key]).filter((v) => v !== undefined);
          const existing = existingByName.get(key);
          const inferred = inferFieldMeta(key, values);

          if (!existing) {
            updates.push({
              id: uuidv4(),
              categoryName: category,
              name: key,
              type: (inferred.type as Field['type']) || 'text',
              options: inferred.options || [],
              formulaType: inferred.formulaType,
              created_at: new Date().toISOString(),
            });
          } else if (existing.type === 'text' && inferred.type && inferred.type !== 'text') {
            updates.push({
              ...existing,
              type: inferred.type as Field['type'],
              options: inferred.options?.length ? inferred.options : existing.options,
              formulaType: inferred.formulaType ?? existing.formulaType,
            });
          } else if (
            existing.type === 'select' ||
            existing.type === 'multi_select' ||
            existing.type === 'status'
          ) {
            const merged = Array.from(new Set([...(existing.options || []), ...(inferred.options || [])]));
            if (merged.length !== (existing.options || []).length) {
              updates.push({ ...existing, options: merged });
            }
          }
        }

        if (updates.length > 0) {
          await db.fields.bulkPut(updates);
        }
      } finally {
        migratingRef.current = false;
      }
    };

    run();
  }, [items, fields, category]);

  useEffect(() => {
    if (items !== undefined && fields !== undefined) setIsLoading(false);
  }, [items, fields]);

  // Pisahkan field tampil vs config status
  const visibleFields = useMemo(
    () => (fields || []).filter((f) => f.name !== '__status_options'),
    [fields]
  );

  const statusConfigField = useMemo(
    () => (fields || []).find((f) => f.name === '__status_options'),
    [fields]
  );

  const statusOptions = useMemo(() => {
    const fromItems = (items || []).map((i) => i.status).filter(Boolean);
    const stored = statusConfigField?.options || [];
    return Array.from(new Set([...DEFAULT_STATUSES, ...fromItems, ...stored]));
  }, [items, statusConfigField]);

  const handleSaveStatusOptions = async (newOptions: string[]) => {
    if (statusConfigField) {
      await db.fields.update(statusConfigField.id, { options: newOptions });
    } else {
      await db.fields.add({
        id: uuidv4(),
        categoryName: category,
        name: '__status_options',
        type: 'status',
        options: newOptions,
        created_at: new Date().toISOString(),
      });
    }
  };

  const handleCreateStatusOption = async (opt: string) => {
    const next = Array.from(new Set([...statusOptions, opt]));
    await handleSaveStatusOptions(next);
  };

  const handleCreateFieldOption = async (field: Field, opt: string) => {
    const next = Array.from(new Set([...(field.options || []), opt]));
    await db.fields.update(field.id, { options: next });
  };

  const handleEditTitle = async (id: string, newTitle: string) => {
    await db.items.update(id, {
      title: newTitle,
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncFromCloud();
  };

  const handleEditMetadata = async (id: string, fieldName: string, value: any) => {
    const item = (items || []).find((i) => i.id === id);
    if (!item) return;
    const newMetadata = { ...(item.metadata || {}), [fieldName]: value };
    await db.items.update(id, {
      metadata: newMetadata,
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncFromCloud();
  };

  const handleEditStatus = async (id: string, status: string) => {
    await db.items.update(id, {
      status,
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncFromCloud();
  };

  const handleEditStartTime = async (id: string, dateVal: string) => {
    const item = (items || []).find((i) => i.id === id);
    if (!item) return;
    let iso: string | null = null;
    if (dateVal) {
      const [y, m, d] = dateVal.split('-').map(Number);
      const old = item.start_time ? new Date(item.start_time) : null;
      const nd = old && !isNaN(old.getTime())
        ? new Date(y, m - 1, d, old.getHours(), old.getMinutes(), old.getSeconds())
        : new Date(y, m - 1, d, 0, 0, 0);
      iso = nd.toISOString();
    }
    await db.items.update(id, {
      start_time: iso,
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    });
    syncFromCloud();
  };

  const handleDeleteRow = async (id: string) => {
    if (!confirm('Yakin mau hapus baris ini secara permanen?')) return;
    try {
      const item = (items || []).find((i) => i.id === id);
      if (item?.gcal_event_id) {
        await fetch('/api/sync/delete-event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventId: item.gcal_event_id,
            calendarId: item.gcal_calendar_id,
          }),
        });
      }
      await supabase.from('items').delete().eq('id', id);
      await db.items.delete(id);
      syncFromCloud();
    } catch (err) {
      console.error('Gagal hapus:', err);
      alert('Gagal menghapus data.');
    }
  };

  const handleAddRow = async () => {
    const newItem: Item = {
      id: uuidv4(),
      title: 'New Row',
      type: 'task',
      category: category.toUpperCase(),
      status: 'Not Started',
      priority: 'Medium',
      is_all_day: false,
      metadata: {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending',
    };
    await db.items.add(newItem);
    syncFromCloud();
  };

  const processedItems = useMemo(() => {
    if (!items) return [];
    let result = [...items];

    if (filterStatus !== 'all') {
      result = result.filter(
        (i) => (i.status || '').toLowerCase() === filterStatus.toLowerCase()
      );
    }

    if (sortConfig.key !== 'default') {
      const getSortVal = (item: Item): string | number => {
        if (sortConfig.key === 'title') return (item.title || '').toLowerCase();
        if (sortConfig.key === 'date') {
          return item.start_time ? new Date(item.start_time).getTime() : 0;
        }
        if (sortConfig.key === 'status') return (item.status || '').toLowerCase();
        if (sortConfig.key.startsWith('field:')) {
          const fieldName = sortConfig.key.slice(6);
          const field = visibleFields.find((f) => f.name === fieldName);
          if (!field) return '';
          if (field.type === 'formula') {
            const r = evaluateFormula(field, item);
            const num = parseFloat(r.display);
            return isNaN(num) ? r.display : num;
          }
          const raw = item.metadata?.[fieldName];
          if (typeof raw === 'number') return raw;
          if (Array.isArray(raw)) return raw.join(', ').toLowerCase();
          return String(raw ?? '').toLowerCase();
        }
        return '';
      };

      result.sort((a, b) => {
        const va = getSortVal(a);
        const vb = getSortVal(b);
        if (va === vb) return 0;
        if (va === null || va === undefined) return 1;
        if (vb === null || vb === undefined) return -1;
        if (va < vb) return sortConfig.direction === 'asc' ? -1 : 1;
        if (va > vb) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    } else {
      result.sort(
        (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      );
    }

    return result;
  }, [items, filterStatus, sortConfig, visibleFields]);

  if (isLoading || !items || !fields) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
        <Loader2 className="w-8 h-8 animate-spin mb-4 text-blue-500" />
        <p>Memuat tabel {category}...</p>
      </div>
    );
  }

  return (
    <>
      <div className="w-full bg-[#121215] border border-[#27272A] rounded-2xl overflow-hidden flex flex-col h-[calc(100vh-200px)] shadow-lg">
        {/* TOOLBAR */}
        <div className="p-3 border-b border-[#27272A] bg-[#121215] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-zinc-500" />
              <PopoverSelect
                compact
                value={filterStatus}
                options={['all', ...statusOptions]}
                labels={{ all: 'Semua Status' }}
                onChange={(v) => setFilterStatus(String(v))}
              />
            </div>

            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-3.5 h-3.5 text-zinc-500" />
              <PopoverSelect
                compact
                value={sortConfig.key}
                options={[
                  'default',
                  'title',
                  'date',
                  'status',
                  ...visibleFields.map((f) => `field:${f.name}`),
                ]}
                labels={{
                  default: 'Urutkan: Default',
                  title: 'Nama',
                  date: 'Tanggal',
                  status: 'Status',
                  ...Object.fromEntries(visibleFields.map((f) => [`field:${f.name}`, f.name])),
                }}
                onChange={(v) => setSortConfig({ ...sortConfig, key: String(v) })}
              />
            </div>

            {sortConfig.key !== 'default' && (
              <button
                onClick={() =>
                  setSortConfig({
                    ...sortConfig,
                    direction: sortConfig.direction === 'asc' ? 'desc' : 'asc',
                  })
                }
                className="flex items-center gap-1 bg-[#18181C] border border-[#27272A] rounded-lg px-3 py-1.5 text-xs text-zinc-300 hover:text-white transition-colors"
              >
                {sortConfig.direction === 'asc' ? 'A-Z / 1-9' : 'Z-A / 9-1'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-zinc-500 font-mono">
              {processedItems.length} baris
            </span>
            <button
              onClick={handleAddRow}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> New Row
            </button>
          </div>
        </div>

        {/* TABLE */}
        <div className="overflow-auto custom-scrollbar flex-1">
          <table className="w-full text-left border-collapse min-w-max">
            <thead className="sticky top-0 bg-[#18181C] z-10 border-b border-[#27272A]">
              <tr>
                <th className="px-3 py-2.5 w-10" />
                <th className="px-3 py-2.5 text-[10px] font-bold text-zinc-400 font-mono min-w-[220px]">
                  Name
                </th>
                <th className="px-3 py-2.5 text-[10px] font-bold text-zinc-400 font-mono">
                  Status
                </th>
                <th className="px-3 py-2.5 text-[10px] font-bold text-zinc-400 font-mono">
                  Date
                </th>

                {visibleFields.map((f) => (
                  <th
                    key={f.id}
                    className="px-3 py-2.5 text-[10px] font-bold text-zinc-400 font-mono whitespace-nowrap"
                  >
                    <button
                      onClick={() => {
                        setEditingField(f);
                        setIsFieldModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                      title="Klik untuk edit tipe/opsi kolom"
                    >
                      {f.name}
                      {f.type === 'formula' && (
                        <span className="text-[9px] text-blue-400 font-normal">ƒ</span>
                      )}
                      <Settings2 className="w-2.5 h-2.5 opacity-40 hover:opacity-100" />
                    </button>
                  </th>
                ))}

                <th className="px-3 py-2.5">
                  <button
                    onClick={() => {
                      setEditingField(null);
                      setIsFieldModalOpen(true);
                    }}
                    className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-[#222634] transition-colors"
                    title="Tambah Kolom"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#27272A]/60">
              {processedItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={5 + visibleFields.length}
                    className="text-center py-12 text-zinc-500 text-sm"
                  >
                    Tidak ada data yang cocok. Klik &quot;New Row&quot; untuk menambah.
                  </td>
                </tr>
              ) : (
                processedItems.map((item) => {
                  const isDone =
                    item.status?.toLowerCase().includes('done') ||
                    item.status?.toLowerCase().includes('selesai');

                  return (
                    <tr key={item.id} className="hover:bg-[#18181C]/60 transition-colors group">
                      {/* Checkbox utama */}
                      <td className="px-3 py-2.5">
                        <button
                          onClick={() => handleEditStatus(item.id, isDone ? 'Not Started' : 'Done')}
                          className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                            isDone
                              ? 'bg-blue-500 border-blue-500'
                              : 'border-[#3A4150] hover:border-blue-400'
                          }`}
                        >
                          {isDone && <CheckCircle2 className="w-3 h-3 text-white" />}
                        </button>
                      </td>

                      {/* Name */}
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          defaultValue={item.title || ''}
                          onBlur={(e) => {
                            if (e.target.value !== (item.title || '')) {
                              handleEditTitle(item.id, e.target.value);
                            }
                          }}
                          className="bg-transparent text-sm text-zinc-100 font-medium focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 w-full min-w-[180px]"
                          placeholder="Untitled"
                        />
                      </td>

                      {/* Status custom */}
                      <td className="px-3 py-2">
                        <PopoverSelect
                          statusMode
                          value={item.status || 'Not Started'}
                          options={statusOptions}
                          onChange={(v) => handleEditStatus(item.id, String(v))}
                          onCreateOption={handleCreateStatusOption}
                        />
                      </td>

                      {/* Date */}
                      <td className="px-3 py-2.5">
                        <input
                          type="date"
                          value={toDateInputValue(item.start_time)}
                          onChange={(e) => handleEditStartTime(item.id, e.target.value)}
                          className="bg-transparent text-[11px] text-zinc-300 font-mono focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 [color-scheme:dark]"
                        />
                      </td>

                      {/* Dynamic fields */}
                      {visibleFields.map((f) => {
                        const rawVal = item.metadata?.[f.name];

                        if (f.type === 'long_text') {
                          return (
                            <td key={f.id} className="px-3 py-2.5 max-w-[260px]">
                              <ExpandableTextCell
                                value={rawVal ? String(rawVal) : ''}
                                onSave={(val) => handleEditMetadata(item.id, f.name, val)}
                              />
                            </td>
                          );
                        }

                        if (f.type === 'select') {
                          return (
                            <td key={f.id} className="px-2 py-2">
                              <PopoverSelect
                                value={rawVal ? String(rawVal) : ''}
                                options={f.options || []}
                                onChange={(v) => handleEditMetadata(item.id, f.name, v || null)}
                                onCreateOption={(opt) => handleCreateFieldOption(f, opt)}
                              />
                            </td>
                          );
                        }

                        if (f.type === 'multi_select') {
                          const arr = Array.isArray(rawVal)
                            ? rawVal
                            : rawVal
                            ? String(rawVal).split(',').map((s) => s.trim()).filter(Boolean)
                            : [];
                          return (
                            <td key={f.id} className="px-2 py-2">
                              <PopoverSelect
                                multi
                                value={arr}
                                options={f.options || []}
                                onChange={(v) => handleEditMetadata(item.id, f.name, v)}
                                onCreateOption={(opt) => handleCreateFieldOption(f, opt)}
                              />
                            </td>
                          );
                        }

                        if (f.type === 'status') {
                          return (
                            <td key={f.id} className="px-2 py-2">
                              <PopoverSelect
                                statusMode
                                value={rawVal ? String(rawVal) : ''}
                                options={f.options || []}
                                onChange={(v) => handleEditMetadata(item.id, f.name, v || null)}
                                onCreateOption={(opt) => handleCreateFieldOption(f, opt)}
                              />
                            </td>
                          );
                        }

                        if (f.type === 'checkbox') {
                          const checked = Boolean(rawVal);
                          return (
                            <td key={f.id} className="px-3 py-2.5">
                              <button
                                onClick={() => handleEditMetadata(item.id, f.name, !checked)}
                                className="text-zinc-400 hover:text-white"
                              >
                                {checked ? (
                                  <CheckSquare className="w-4 h-4 text-blue-400" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                            </td>
                          );
                        }

                        if (f.type === 'formula') {
                          const res = evaluateFormula(f, item);
                          const toneClass =
                            res.tone === 'good'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : res.tone === 'warn'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                              : res.tone === 'danger'
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                              : 'bg-zinc-800 text-zinc-300 border-zinc-700';
                          return (
                            <td key={f.id} className="px-3 py-2.5">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border ${toneClass}`}
                                title={
                                  f.formulaType === 'custom'
                                    ? f.formulaExpression
                                    : `Formula: ${f.formulaType || 'auto'}`
                                }
                              >
                                {res.display}
                              </span>
                            </td>
                          );
                        }

                        if (f.type === 'date') {
                          return (
                            <td key={f.id} className="px-3 py-2.5">
                              <input
                                type="date"
                                value={toDateInputValue(rawVal ? String(rawVal) : '')}
                                onChange={(e) =>
                                  handleEditMetadata(
                                    item.id,
                                    f.name,
                                    e.target.value ? new Date(`${e.target.value}T00:00:00`).toISOString() : null
                                  )
                                }
                                className="bg-transparent text-[11px] text-zinc-300 font-mono focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 [color-scheme:dark]"
                              />
                            </td>
                          );
                        }

                        if (f.type === 'url') {
                          const urlStr = rawVal ? String(rawVal) : '';
                          return (
                            <td key={f.id} className="px-3 py-2.5">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="url"
                                  defaultValue={urlStr}
                                  onBlur={(e) => handleEditMetadata(item.id, f.name, e.target.value)}
                                  className="bg-transparent text-xs text-blue-300 focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 min-w-[120px]"
                                  placeholder="-"
                                />
                                {urlStr && (
                                  <a
                                    href={urlStr}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-zinc-500 hover:text-blue-400"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            </td>
                          );
                        }

                        if (f.type === 'number') {
                          return (
                            <td key={f.id} className="px-3 py-2.5">
                              <input
                                type="number"
                                defaultValue={rawVal !== null && rawVal !== undefined ? String(rawVal) : ''}
                                onBlur={(e) =>
                                  handleEditMetadata(
                                    item.id,
                                    f.name,
                                    e.target.value === '' ? null : Number(e.target.value)
                                  )
                                }
                                className="bg-transparent text-xs text-zinc-200 font-mono focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 w-20"
                                placeholder="-"
                              />
                            </td>
                          );
                        }

                        // text / email / phone fallback
                        return (
                          <td key={f.id} className="px-3 py-2.5">
                            <input
                              type={f.type === 'email' ? 'email' : f.type === 'phone' ? 'tel' : 'text'}
                              defaultValue={rawVal !== null && rawVal !== undefined ? String(rawVal) : ''}
                              onBlur={(e) => handleEditMetadata(item.id, f.name, e.target.value)}
                              className="bg-transparent text-xs text-zinc-300 focus:outline-none focus:bg-[#121215] focus:border-b focus:border-blue-500 w-full min-w-[100px]"
                              placeholder="-"
                            />
                          </td>
                        );
                      })}

                      {/* Delete */}
                      <td className="px-3 py-2.5">
                        <button
                          onClick={() => handleDeleteRow(item.id)}
                          className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-rose-500 transition-all p-1"
                          title="Hapus Baris"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AddFieldModal
        isOpen={isFieldModalOpen}
        onClose={() => {
          setIsFieldModalOpen(false);
          setEditingField(null);
        }}
        categoryName={category}
        fieldToEdit={editingField}
      />
    </>
  );
}