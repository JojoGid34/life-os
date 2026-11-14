'use client';

import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { RefreshCw, CheckCircle2, Circle, Plus } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

// Daftar kategori sesuai database Notion kamu
const CATEGORIES = ['TESTS', 'ASSIGNMENTS', 'CLUBS & ACTS', 'TO & COMPS', 'TRAININGS'];

export default function Home() {
  const [isSyncing, setIsSyncing] = useState(false);
  
  // State untuk Form
  const [newTask, setNewTask] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [date, setDate] = useState('');

  const items = useLiveQuery(() => db.items.toArray()) || [];

  useEffect(() => {
    handleSync();
  }, []);

  const handleSync = async () => {
    setIsSyncing(true);
    await syncFromCloud();
    setIsSyncing(false);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;

    // Simpan ke IndexedDB Lokal secara instan
    const newItem = {
      id: uuidv4(),
      title: newTask,
      type: date ? 'event' : 'task', // Kalau ada tanggal jadi event, kalau nggak jadi task
      category: category,            // <-- Masuk ke tabel yang dipilih
      status: 'Not Started',
      priority: 'Medium',
      start_time: date ? new Date(date).toISOString() : null, // <-- Tanggal dimasukkan
      end_time: null,
      is_all_day: !date,
      metadata: {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sync_status: 'pending' as const,
    };

    await db.items.add(newItem);
    
    // Reset form
    setNewTask(''); 
    setDate('');

    // Coba sync ke cloud di background (kalau lagi online)
    syncFromCloud();
  };

  return (
    <main className="min-h-screen bg-gray-950 text-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        <header className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">
              Life OS Dashboard
            </h1>
            <p className="text-gray-400 mt-1">Total {items.length} tasks & events tersimpan lokal.</p>
          </div>
          <button 
            onClick={handleSync} 
            disabled={isSyncing}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded-lg transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : 'Sync Cloud'}
          </button>
        </header>

        {/* FORM QUICK ADD YANG BARU */}
        <form onSubmit={handleAddTask} className="mb-8 bg-gray-900 p-4 rounded-xl border border-gray-800 flex flex-col md:flex-row gap-3">
          <input 
            type="text" 
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            placeholder="Ketik tugas baru..."
            className="flex-1 bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
          />
          
          <select 
            value={category} 
            onChange={(e) => setCategory(e.target.value)}
            className="bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
          >
            {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
          </select>

          <input 
            type="date" 
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
          />

          <button type="submit" className="bg-emerald-600 hover:bg-emerald-500 px-6 py-2 rounded-lg font-semibold flex items-center justify-center gap-2">
            <Plus className="w-5 h-5" /> Tambah
          </button>
        </form>

        {/* List Data */}
        <div className="grid gap-4">
          {items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map((item) => (
            <div key={item.id} className="bg-gray-900 border border-gray-800 p-4 rounded-xl flex items-start gap-4">
              <div className="mt-1">
                {item.status === 'Done' || item.status === 'Selesai' 
                  ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> 
                  : <Circle className="w-5 h-5 text-gray-500" />
                }
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  {item.title}
                  {item.sync_status === 'pending' && (
                    <span className="text-[10px] bg-yellow-900/50 text-yellow-500 px-2 py-0.5 rounded border border-yellow-700/50">
                      Pending Sync
                    </span>
                  )}
                </h3>
                <div className="flex flex-wrap gap-2 mt-2 text-xs">
                  <span className="bg-gray-800 px-2 py-1 rounded-md text-gray-300">{item.category}</span>
                  <span className="bg-gray-800 px-2 py-1 rounded-md text-gray-300">{item.type}</span>
                  {item.start_time && (
                    <span className="bg-blue-900/50 text-blue-300 px-2 py-1 rounded-md border border-blue-800/50">
                      {new Date(item.start_time).toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}