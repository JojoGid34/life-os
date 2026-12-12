'use client';

import { supabase } from '@/lib/supabase';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { CheckCircle2, Loader2, Plus, ArrowUpDown, Filter, Trash2 } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import AddFieldModal from './AddFieldModal';
import { v4 as uuidv4 } from 'uuid';

export default function CategoryTableView({ category }: { category: string }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isFieldModalOpen, setIsFieldModalOpen] = useState(false);
  
  // State untuk Filter & Sort
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' }>({ key: 'default', direction: 'desc' });

  // Ambil Items dan Fields dari Dexie
  const items = useLiveQuery(
    () => db.items.filter(i => i.category?.toUpperCase() === category.toUpperCase()).toArray()
  );
  
  const fields = useLiveQuery(
    () => db.fields.filter(f => f.categoryName === category).toArray()
  ) || [];

  // 🛠️ AUTO-MIGRATE FIELDS (Biarkan logika ini tetap ada)
  useEffect(() => {
    if (items && items.length > 0 && fields !== undefined) {
      const existingFieldNames = fields.map(f => f.name);
      const missingFields = new Set<string>();
      items.forEach(item => {
        if (item.metadata) {
          Object.keys(item.metadata).forEach(key => {
            if (!existingFieldNames.includes(key) && !key.toLowerCase().includes('url') && !key.toLowerCase().includes('id') && !key.toLowerCase().includes('created') && !key.toLowerCase().includes('edited')) {
              missingFields.add(key);
            }
          });
        }
      });
      if (missingFields.size > 0) {
        const newFields = Array.from(missingFields).map(name => ({
          id: uuidv4(),
          categoryName: category,
          name: name,
          type: 'text' as const,
          created_at: new Date().toISOString()
        }));
        db.fields.bulkAdd(newFields);
      }
    }
  }, [items, fields, category]);

  useEffect(() => {
    if (items !== undefined && fields !== undefined) setIsLoading(false);
  }, [items, fields, category]);

  // 🛠️ LOGIKA FILTER & SORT
  const processedItems = useMemo(() => {
    if (!items) return [];
    let result = [...items];

    // 1. Filter by Status
    if (filterStatus !== 'all') {
      result = result.filter(i => i.status === filterStatus);
    }

    // 2. Sort
    if (sortConfig.key !== 'default') {
      result.sort((a, b) => {
        let valA: any, valB: any;
        
        if (sortConfig.key === 'title') {
          valA = a.title; valB = b.title;
        } else if (sortConfig.key === 'date') {
          valA = a.start_time; valB = b.start_time;
        } else {
          // Sort by Custom Field
          valA = a.metadata?.[sortConfig.key];
          valB = b.metadata?.[sortConfig.key];
        }

        if (valA === valB) return 0;
        if (valA === null || valA === undefined) return 1;
        if (valB === null || valB === undefined) return -1;

        if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
        if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    } else {
      // Default sort (berdasarkan waktu dibuat)
      result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    return result;
  }, [items, filterStatus, sortConfig]);

  if (isLoading || !items) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-500">
        <Loader2 className="w-8 h-8 animate-spin mb-4 text-purple-500" />
        <p>Memuat tabel {category}...</p>
      </div>
    );
  }

  const handleEditTitle = async (id: string, newTitle: string) => {
    await db.items.update(id, { title: newTitle, updated_at: new Date().toISOString(), sync_status: 'pending' });
    syncFromCloud();
  };

  const handleEditMetadata = async (id: string, col: string, value: string) => {
    const item = items.find(i => i.id === id);
    if (!item) return;
    const newMetadata = { ...(item.metadata || {}), [col]: value }; 
    await db.items.update(id, { metadata: newMetadata, updated_at: new Date().toISOString(), sync_status: 'pending' });
    syncFromCloud();
  };

  const handleDeleteRow = async (id: string) => {
    if (confirm('Yakin mau hapus baris ini secara permanen?')) {
      try {
        // 1. Cari data item untuk mendapatkan gcal_event_id
        const item = items.find(i => i.id === id);

        // 2. Kalau punya ID Google Calendar, hapus di GCal dulu
        if (item?.gcal_event_id) {
          await fetch('/api/sync/delete-event', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              eventId: item.gcal_event_id, 
              calendarId: item.gcal_calendar_id 
            })
          });
        }

        // 3. Hapus dari Supabase (Cloud)
        await supabase.from('items').delete().eq('id', id);

        // 4. Hapus dari Dexie (Lokal)
        await db.items.delete(id);
        
        // 5. Sinkronisasi ulang untuk memastikan UI bersih
        syncFromCloud();
        
      } catch (error) {
        console.error("Gagal menghapus:", error);
        alert("Gagal menghapus data.");
      }
    }
  };

  return (
    <>
      <div className="w-full bg-[#12151E] border border-[#222634] rounded-2xl overflow-hidden flex flex-col h-[calc(100vh-200px)]">
        
        {/* TOOLBAR FILTER & SORT */}
        <div className="p-3 border-b border-[#222634] bg-[#12151E] flex items-center justify-between">
          <div className="flex items-center gap-2">
            
            {/* Filter */}
            <div className="flex items-center gap-2 bg-[#181C26] border border-[#262B3A] rounded-lg px-3 py-1.5 text-sm text-gray-300">
              <Filter className="w-3.5 h-3.5 text-gray-500" />
              <select 
                value={filterStatus} 
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="all">Semua Status</option>
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Done">Done</option>
              </select>
            </div>

            {/* Sort */}
            <div className="flex items-center gap-2 bg-[#181C26] border border-[#262B3A] rounded-lg px-3 py-1.5 text-sm text-gray-300">
              <ArrowUpDown className="w-3.5 h-3.5 text-gray-500" />
              <select 
                value={sortConfig.key} 
                onChange={(e) => setSortConfig({ ...sortConfig, key: e.target.value })}
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="default">Urutkan: Default</option>
                <option value="title">Nama</option>
                <option value="date">Tanggal</option>
                {fields.map(f => <option key={f.id} value={f.name}>{f.name}</option>)}
              </select>
            </div>

            {/* Tombol Asc/Desc */}
            {sortConfig.key !== 'default' && (
              <button 
                onClick={() => setSortConfig({ ...sortConfig, direction: sortConfig.direction === 'asc' ? 'desc' : 'asc' })}
                className="flex items-center gap-1 bg-[#181C26] border border-[#262B3A] rounded-lg px-3 py-1.5 text-sm text-gray-300 hover:text-white transition-colors"
              >
                {sortConfig.direction === 'asc' ? 'A-Z / 1-9' : 'Z-A / 9-1'}
              </button>
            )}
          </div>

          <div className="text-xs text-gray-500 font-mono">
            {processedItems.length} baris ditampilkan
          </div>
        </div>

        <div className="overflow-auto custom-scrollbar flex-1">
          <table className="w-full text-left border-collapse min-w-max">
            <thead className="sticky top-0 bg-[#181C26] z-10 border-b border-[#222634]">
              <tr>
                <th className="px-4 py-3 text-xs font-bold text-gray-400 font-mono w-10"></th>
                <th className="px-4 py-3 text-xs font-bold text-gray-400 font-mono min-w-[200px]">Name</th>
                <th className="px-4 py-3 text-xs font-bold text-gray-400 font-mono">Status</th>
                <th className="px-4 py-3 text-xs font-bold text-gray-400 font-mono">Date</th>
                
                {fields.map(f => (
                  <th key={f.id} className="px-4 py-3 text-xs font-bold text-gray-400 font-mono whitespace-nowrap">
                    {f.name}
                  </th>
                ))}
                
                <th className="px-4 py-3">
                  <button onClick={() => setIsFieldModalOpen(true)} className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#222634] transition-colors" title="Tambah Kolom">
                    <Plus className="w-4 h-4" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222634]/50">
              {processedItems.length === 0 ? (
                <tr>
                  <td colSpan={5 + fields.length} className="text-center py-10 text-gray-500">
                    Tidak ada data yang cocok dengan filter ini.
                  </td>
                </tr>
              ) : (
                processedItems.map((item) => {
                  const isDone = item.status?.toLowerCase().includes('done') || item.status?.toLowerCase().includes('selesai');
                  
                  return (
                    <tr key={item.id} className="hover:bg-[#181C26]/50 transition-colors group">
                      <td className="px-4 py-3">
                        <button className={`w-4 h-4 rounded flex items-center justify-center border ${isDone ? 'bg-purple-500 border-purple-500' : 'border-[#3A4150] hover:border-gray-400'}`}>
                          {isDone && <CheckCircle2 className="w-3 h-3 text-white" />}
                        </button>
                      </td>
                      
                      <td className="px-4 py-3">
                        <input 
                          type="text" 
                          defaultValue={item.title || ''}
                          onBlur={(e) => handleEditTitle(item.id, e.target.value)}
                          className="bg-transparent text-sm text-gray-200 font-medium focus:outline-none focus:border-b focus:border-purple-500 w-full"
                          placeholder="Untitled"
                        />
                      </td>
                      
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                          isDone ? 'bg-emerald-500/15 text-emerald-400' : 'bg-blue-500/15 text-blue-400'
                        }`}>
                          {item.status || 'Not Started'}
                        </span>
                      </td>
                      
                      <td className="px-4 py-3 text-xs text-gray-400 font-mono">
                        {item.start_time ? new Date(item.start_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '-'}
                      </td>

                      {fields.map(f => {
                        const val = item.metadata?.[f.name];
                        let displayValue = '';
                        if (Array.isArray(val)) displayValue = val.join(', ');
                        else if (val) displayValue = String(val);

                        if (f.type === 'select') {
                          return (
                            <td key={f.id} className="px-4 py-3">
                              <select
                                value={displayValue}
                                onChange={(e) => handleEditMetadata(item.id, f.name, e.target.value)}
                                className="bg-[#181C26] border border-[#262B3A] rounded-md px-2 py-1 text-sm text-gray-300 focus:outline-none focus:border-purple-500 w-full"
                              >
                                <option value="">-</option>
                                {f.options?.map(opt => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            </td>
                          );
                        }

                        if (f.type === 'multi_select') {
                          return (
                            <td key={f.id} className="px-4 py-3 text-sm text-gray-400">
                              <input 
                                type="text"
                                defaultValue={displayValue}
                                onBlur={(e) => {
                                  const arr = e.target.value.split(',').map(s => s.trim()).filter(s => s !== '');
                                  const newMetadata = { ...(item.metadata || {}), [f.name]: arr };
                                  db.items.update(item.id, { metadata: newMetadata, updated_at: new Date().toISOString(), sync_status: 'pending' });
                                  syncFromCloud();
                                }}
                                className="bg-transparent w-full focus:outline-none focus:border-b focus:border-gray-500"
                                placeholder="Pisahkan dengan koma..."
                              />
                            </td>
                          );
                        }

                        return (
                          <td key={f.id} className="px-4 py-3 text-sm text-gray-400">
                            <input 
                              type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
                              defaultValue={displayValue}
                              onBlur={(e) => handleEditMetadata(item.id, f.name, e.target.value)}
                              className="bg-transparent w-full focus:outline-none focus:border-b focus:border-gray-500"
                              placeholder="-"
                            />
                          </td>
                        );
                      })}
                      <td className="px-4 py-3">
                        <button 
                          onClick={() => handleDeleteRow(item.id)}
                          className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-rose-500 transition-all p-1"
                          title="Hapus Baris"
                        >
                          <Trash2 className="w-4 h-4" />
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

      <AddFieldModal isOpen={isFieldModalOpen} onClose={() => setIsFieldModalOpen(false)} categoryName={category} />
    </>
  );
}