'use client';

import { useState } from 'react';
import { X, Calendar as CalendarIcon, Clock, Plus } from 'lucide-react';
import { db } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { v4 as uuidv4 } from 'uuid';

const CATEGORIES = ['TESTS', 'ASSIGNMENTS', 'CLUBS & ACTS', 'TO & COMPS', 'TRAININGS', 'GENERAL'];

export default function AddEventModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    let start_time = null;
    let end_time = null;

    if (date) {
      const dateTimeStr = time ? `${date}T${time}:00` : `${date}T00:00:00`;
      const startDate = new Date(dateTimeStr);
      start_time = startDate.toISOString();
      
      // Default durasi 1 jam untuk GCal
      const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
      end_time = endDate.toISOString();
    }

    // 1. Simpan ke Dexie (Lokal) dulu
    const newItem = {
      id: uuidv4(),
      title: title,
      type: (time ? 'event' : 'task') as 'event' | 'task',
      category: category,
      status: 'Not Started',
      priority: 'Medium',
      start_time: start_time,
      end_time: end_time,
      is_all_day: !time,
      metadata: { Notes: notes },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending' as const,
    };

    await db.items.add(newItem);
    
    // 2. Cari ID Google Calendar dari kategori ini
    const cat = await db.categories.where('name').equals(category).first();
    const gcalId = cat?.gcalId || 'primary';

    // 3. Kirim ke Google Calendar di background (Jika ada jam/tanggal)
    if (start_time) {
      try {
        const res = await fetch('/api/sync/push-event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title,
            start_time: start_time,
            end_time: end_time,
            description: notes,
            calendarId: gcalId
          })
        });
        
        const data = await res.json();
        if (data.success && data.gcalEventId) {
          // Update Dexie dengan ID dari GCal agar sinkronisasi masa depan tidak dobel
          await db.items.update(newItem.id, { 
            gcal_event_id: data.gcalEventId,
            gcal_calendar_id: gcalId
          });
        }
      } catch (err) {
        console.error("Gagal push ke GCal:", err);
      }
    }
    
    // Reset Form & Tutup Modal
    setTitle(''); setDate(''); setTime(''); setNotes('');
    onClose();

    // 4. Sinkronisasi ke Supabase
    syncFromCloud();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className="bg-[#12151E] border border-[#222634] rounded-2xl w-full max-w-md p-6 shadow-2xl">
        
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-white">Tambah Jadwal Baru</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-[#181C26] flex items-center justify-center text-gray-400 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 font-mono">JUDUL</label>
            <input 
              type="text" 
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Misal: Ujian Fisika"
              className="w-full bg-[#181C26] border border-[#262B3A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500 transition-colors"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 font-mono">KATEGORI</label>
            <select 
              value={category} 
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-[#181C26] border border-[#262B3A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
            >
              {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1.5 font-mono">TANGGAL</label>
              <input 
                type="date" 
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#181C26] border border-[#262B3A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500 [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1.5 font-mono">JAM (OPSIONAL)</label>
              <input 
                type="time" 
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full bg-[#181C26] border border-[#262B3A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500 [color-scheme:dark]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 font-mono">CATATAN (OPSIONAL)</label>
            <textarea 
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Materi yang diujikan, lokasi, dll..."
              className="w-full bg-[#181C26] border border-[#262B3A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500 resize-none h-20"
            />
          </div>

          <button type="submit" className="w-full mt-2 bg-purple-600 hover:bg-purple-500 text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors">
            <Plus className="w-5 h-5" /> Simpan Jadwal
          </button>
        </form>

      </div>
    </div>
  );
}