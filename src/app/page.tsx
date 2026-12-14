'use client';

import { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, ensureDefaultCategories } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { Search, Plus, Clock, Calendar as CalendarIcon, MoreHorizontal, Command, RefreshCw } from 'lucide-react';
import AddEventModal from '@/components/AddEventModal';
import AddCategoryModal from '@/components/AddCategoryModal';
import CategoryTableView from '@/components/CategoryTableView';
import AppLayout from '@/components/layout/AppLayout';

const getCategoryColor = (cat: string) => {
  switch (cat) {
    case 'TESTS': return 'bg-rose-500';
    case 'ASSIGNMENTS': return 'bg-amber-500';
    case 'TO & COMPS': return 'bg-emerald-500';
    case 'TRAININGS': return 'bg-blue-500';
    case 'CLUBS & ACTS': return 'bg-cyan-500'; // Cyan sebagai ganti ungu
    default: return 'bg-gray-500';
  }
};

const getStatusStyle = (status: string) => {
  const s = status?.toLowerCase() || '';
  if (s.includes('done') || s.includes('selesai')) return 'bg-emerald-500/15 text-emerald-400';
  if (s.includes('progress')) return 'bg-amber-500/15 text-amber-400';
  if (s.includes('cancel')) return 'bg-rose-500/15 text-rose-400';
  return 'bg-blue-500/15 text-blue-400'; 
};

export default function Dashboard() {
  const [activeCategory, setActiveCategory] = useState('All');
  const [isSyncing, setIsSyncing] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  
  const [mounted, setMounted] = useState(false);
  const [currentDate, setCurrentDate] = useState<Date | null>(null);
  
  const items = useLiveQuery(() => db.items.toArray()) || [];
  const dbCategories = useLiveQuery(() => db.categories.toArray()) || [];

  const categories = [
    { label: 'All', value: 'All' },
    ...dbCategories.map(c => ({ label: c.name, value: c.name }))
  ];

  useEffect(() => {
    setMounted(true);
    setCurrentDate(new Date());

    const initSync = async () => {
      // 🔥 Seed kategori default dulu sebelum sync
      await ensureDefaultCategories();

      setIsSyncing(true);
      await syncFromCloud();
      setIsSyncing(false);
    };

    initSync();
  }, []);

  const events = useMemo(() => {
    if (!currentDate) return [];
    const now = new Date(currentDate); now.setHours(0, 0, 0, 0);
    return items.filter(i => {
        if (!i.start_time || isNaN(new Date(i.start_time).getTime())) return false;
        const eventDate = new Date(i.start_time);
        const isUpcoming = eventDate >= now;
        const s = i.status?.toLowerCase() || '';
        const isNotDone = !s.includes('done') && !s.includes('selesai') && !s.includes('cancel');
        return isUpcoming && isNotDone;
      })
      .sort((a, b) => new Date(a.start_time!).getTime() - new Date(b.start_time!).getTime())
      .slice(0, 4);
  }, [items, currentDate]);
    
  const tasks = items
    .filter(i => (!i.start_time || i.type === 'task') && !getStatusStyle(i.status).includes('emerald')) 
    .filter(i => i.title && i.title.trim() !== '')
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
    .slice(0, 5);

  return (
    <AppLayout>
      <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-10">
        <div className="flex items-center gap-2 bg-[#121215] border border-[#27272A] p-1 rounded-xl overflow-x-auto custom-scrollbar w-full md:w-auto">
          {categories.map((cat) => (
            <button key={cat.value} onClick={() => setActiveCategory(cat.value)} className={`whitespace-nowrap px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${activeCategory === cat.value ? 'bg-blue-500/20 text-blue-300 shadow-[0_0_10px_rgba(59,130,246,0.1)] border border-blue-500/30' : 'text-zinc-400 hover:text-zinc-200'}`}>{cat.label}</button>
          ))}
          <button onClick={() => setIsCategoryModalOpen(true)} className="p-1.5 ml-1 rounded-lg text-zinc-400 hover:text-white hover:bg-[#18181C] transition-colors"><Plus className="w-4 h-4" /></button>
        </div>
        
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input type="text" placeholder="Search anything..." className="w-full bg-[#121215] border border-[#27272A] rounded-xl pl-9 pr-12 py-2.5 text-sm text-zinc-200 focus:outline-none focus:border-blue-500/50 transition-colors" />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 bg-[#18181C] border border-[#27272A] px-1.5 py-0.5 rounded text-[10px] text-zinc-400 font-mono"><Command className="w-3 h-3" /> K</div>
        </div>
      </header>

      <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-2 tracking-tight">
            {activeCategory === 'All' ? 'A little structure. A lot of possibility.' : `${activeCategory} Database`}
          </h1>
          <p className="text-zinc-400 text-sm flex items-center gap-2">
            {activeCategory === 'All' ? "Your week, in focus. Let's make room for what matters." : "Kelola semua datamu persis seperti di Notion."}
            {isSyncing && <RefreshCw className="w-3 h-3 animate-spin text-blue-400" />}
          </p>
        </div>
        <div className="flex items-center gap-2 text-zinc-400 font-mono text-sm bg-[#121215] border border-[#27272A] px-3 py-1.5 rounded-lg shadow-sm">
          <CalendarIcon className="w-4 h-4" />
          <span suppressHydrationWarning>{mounted && currentDate ? currentDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase() : 'LOADING...'}</span>
        </div>
      </div>

      {activeCategory === 'All' ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
            <div className="lg:col-span-4 bg-[#121215] border border-[#27272A] rounded-2xl p-6 shadow-lg">
              <div className="h-full flex flex-col items-center justify-center text-zinc-600 min-h-[300px]">
                <CalendarIcon className="w-12 h-12 mb-3 opacity-20" />
                <p className="text-sm font-medium">Kalender Mini</p>
              </div>
            </div>
            
            <div className="lg:col-span-8 bg-[#121215] border border-[#27272A] rounded-2xl p-6 flex flex-col shadow-lg">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-bold text-white">Upcoming Schedule</h2>
                  <span className="bg-[#18181C] border border-[#27272A] text-zinc-400 text-xs px-2 py-1 rounded-md font-mono">{events.length} events</span>
                </div>
                <button onClick={() => setIsModalOpen(true)} className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2 rounded-xl flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(59,130,246,0.3)]"><Plus className="w-4 h-4" /> Add new</button>
              </div>
              <div className="space-y-3 flex-1 overflow-y-auto pr-2 custom-scrollbar">
                {events.length === 0 ? (
                  <p className="text-zinc-500 text-sm text-center mt-10">Belum ada jadwal.</p>
                ) : (
                  events.map((ev) => {
                    const d = new Date(ev.start_time!);
                    const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
                    return (
                      <div key={ev.id} className="bg-[#18181C] border border-[#27272A] rounded-xl p-3 flex items-center gap-4 hover:border-zinc-600 transition-all cursor-pointer group">
                        <div className="flex flex-col items-center justify-center w-12 h-12 bg-[#121215] rounded-lg border border-[#27272A] group-hover:border-blue-500/50 transition-colors">
                          <span className="text-sm font-bold text-white font-mono leading-none">{d.getDate()}</span>
                          <span className="text-[10px] text-zinc-500 font-bold">{d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-semibold text-zinc-200 truncate group-hover:text-white transition-colors">{ev.title || 'Untitled Event'}</h3>
                          <div className="flex items-center gap-2 mt-1 text-xs text-zinc-400 font-mono">
                            <Clock className="w-3 h-3" /> {timeStr} <span className="text-zinc-600">•</span> <span className="truncate">{ev.category || 'GENERAL'}</span>
                          </div>
                        </div>
                        <div className={`px-3 py-1 rounded-full text-[10px] font-medium ${getStatusStyle(ev.status)}`}>{ev.status || 'Upcoming'}</div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="bg-[#121215] border border-[#27272A] rounded-2xl p-6 shadow-lg">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-bold text-white">Task & Todo List</h2>
                <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono"><span>{tasks.length} tasks pending</span></div>
              </div>
              <button onClick={() => setIsModalOpen(true)} className="bg-transparent border border-[#27272A] hover:bg-[#18181C] text-zinc-300 text-sm font-medium px-4 py-2 rounded-xl flex items-center gap-2 transition-all"><Plus className="w-4 h-4" /> Add task</button>
            </div>
            <div className="w-full">
              <div className="grid grid-cols-12 gap-4 px-3 py-2 text-[10px] font-bold text-zinc-500 tracking-wider font-mono border-b border-[#27272A] mb-2">
                <div className="col-span-7">TASK</div><div className="col-span-3">CATEGORY</div><div className="col-span-2 text-right">DUE DATE</div>
              </div>
              {tasks.length === 0 ? (
                <p className="text-zinc-500 text-sm text-center py-4">Belum ada task.</p>
              ) : (
                tasks.map((task) => (
                  <div key={task.id} className="group">
                    <div className="grid grid-cols-12 gap-4 px-3 py-3 items-center hover:bg-[#18181C] rounded-xl transition-colors cursor-pointer">
                      <div className="col-span-7 flex items-center gap-3">
                        <button className="w-5 h-5 rounded-md border border-[#3A4150] group-hover:border-blue-500 transition-colors shrink-0"></button>
                        <span className="text-sm font-medium text-zinc-300 group-hover:text-white transition-colors">{task.title}</span>
                      </div>
                      <div className="col-span-3 flex items-center">
                        <span className="flex items-center gap-1.5 text-xs text-zinc-400 bg-[#18181C] border border-[#27272A] px-2 py-1 rounded-md">
                          <span className={`w-1.5 h-1.5 rounded-full ${getCategoryColor(task.category)}`}></span>{task.category || 'GENERAL'}
                        </span>
                      </div>
                      <div className="col-span-2 flex items-center justify-end gap-2">
                        <span className="text-xs text-zinc-400 font-mono bg-[#18181C] border border-[#27272A] px-2 py-1 rounded-md">
                          {task.start_time ? new Date(task.start_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase() : 'NO DATE'}
                        </span>
                        <button className="text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity"><MoreHorizontal className="w-4 h-4" /></button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      ) : (
        <CategoryTableView key={activeCategory} category={activeCategory} />
      )}

      <AddEventModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
      <AddCategoryModal isOpen={isCategoryModalOpen} onClose={() => setIsCategoryModalOpen(false)} />
    </AppLayout>
  );
}