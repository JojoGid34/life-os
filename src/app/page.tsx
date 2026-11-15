'use client';

import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { RefreshCw, Plus, Calendar as CalendarIcon } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import CalendarView from '@/components/CalendarView'; // Import komponen kalender

const CATEGORIES = ['TESTS', 'ASSIGNMENTS', 'CLUBS & ACTS', 'TO & COMPS', 'TRAININGS'];

export default function Home() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [newTask, setNewTask] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');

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

    // Gabungkan tanggal dan waktu
    let start_time = null;
    if (date) {
      const dateTimeStr = time ? `${date}T${time}:00` : `${date}T00:00:00`;
      start_time = new Date(dateTimeStr).toISOString();
    }

    const newItem = {
      id: uuidv4(),
      title: newTask,
      type: date ? 'event' : 'task',
      category: category,
      status: 'Not Started',
      priority: 'Medium',
      start_time: start_time,
      end_time: null,
      is_all_day: !time,
      metadata: {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sync_status: 'pending' as const,
    };

    await db.items.add(newItem);
    setNewTask(''); 
    setDate('');
    setTime('');
    syncFromCloud();
  };

  return (
    <main className="min-h-screen bg-gray-950 text-gray-100 p-4 md:p-8 font-sans">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <header className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent flex items-center gap-2">
              <CalendarIcon className="w-8 h-8 text-blue-400" />
              Life OS
            </h1>
          </div>
          <button 
            onClick={handleSync} 
            disabled={isSyncing}
            className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 px-4 py-2 rounded-lg transition-all text-sm disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Syncing...' : 'Sync Data'}
          </button>
        </header>

        {/* Layout Split: Kalender (Kiri) & Form (Kanan) */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          
          {/* Kolom Kiri: Kalender Visual */}
          <div className="lg:col-span-3 order-2 lg:order-1">
            <CalendarView />
          </div>

          {/* Kolom Kanan: Form & Recent Tasks */}
          <div className="lg:col-span-1 order-1 lg:order-2 space-y-6">
            
            {/* Form Quick Add */}
            <div className="bg-gray-900 border border-gray-800 p-5 rounded-2xl shadow-xl">
              <h2 className="text-lg font-semibold mb-4 text-white">Tambah Jadwal</h2>
              <form onSubmit={handleAddTask} className="flex flex-col gap-3">
                <input 
                  type="text" 
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  placeholder="Judul tugas/ujian..."
                  className="bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                />
                
                <select 
                  value={category} 
                  onChange={(e) => setCategory(e.target.value)}
                  className="bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>

                <div className="flex gap-2">
                  <input 
                    type="date" 
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="flex-1 bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                  <input 
                    type="time" 
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-28 bg-gray-950 border border-gray-800 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <button type="submit" className="mt-2 bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded-lg font-semibold flex items-center justify-center gap-2 text-sm transition-all">
                  <Plus className="w-4 h-4" /> Simpan
                </button>
              </form>
            </div>

            {/* List Tugas Terdekat */}
            <div className="bg-gray-900 border border-gray-800 p-5 rounded-2xl shadow-xl max-h-[400px] overflow-y-auto custom-scrollbar">
              <h2 className="text-lg font-semibold mb-4 text-white">Tugas Terbaru</h2>
              <div className="space-y-3">
                {items.slice(0, 5).map((item) => (
                  <div key={item.id} className="p-3 bg-gray-950 rounded-lg border border-gray-800/50">
                    <h3 className="text-sm font-medium text-gray-200 truncate">{item.title}</h3>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[10px] bg-gray-800 text-gray-400 px-2 py-0.5 rounded">{item.category}</span>
                      {item.start_time && (
                        <span className="text-[10px] text-blue-400">
                          {new Date(item.start_time).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      </div>
    </main>
  );
}