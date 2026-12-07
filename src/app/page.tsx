'use client';

import { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { Search, Plus, Check, Clock, Calendar as CalendarIcon, MoreHorizontal, Command, LayoutDashboard, KanbanSquare, FileText, Calendar as CalendarNav, RefreshCw } from 'lucide-react';
import { X } from 'lucide-react';
import Link from 'next/link';
import Sidebar from '@/components/layout/Sidebar';
import AddEventModal from '@/components/AddEventModal';
import AddCategoryModal from '@/components/AddCategoryModal'; // <-- Modal Kategori Baru
import CategoryTableView from '@/components/CategoryTableView';

const getCategoryColor = (cat: string) => {
  switch (cat) {
    case 'TESTS': return 'bg-rose-500';
    case 'ASSIGNMENTS': return 'bg-amber-500';
    case 'TO & COMPS': return 'bg-emerald-500';
    case 'TRAININGS': return 'bg-blue-500';
    case 'CLUBS & ACTS': return 'bg-purple-500';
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
  
  // State untuk Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  
  const [mounted, setMounted] = useState(false);
  const [currentDate, setCurrentDate] = useState<Date | null>(null);
  
  // Ambil data Items dan Categories dari Dexie
  const items = useLiveQuery(() => db.items.toArray()) || [];
  const dbCategories = useLiveQuery(() => db.categories.toArray()) || [];

  // Buat array categories dinamis (All + dari Database)
  const categories = [
    { label: 'All', value: 'All' },
    ...dbCategories.map(c => ({ label: c.name, value: c.name }))
  ];

  useEffect(() => {
    setMounted(true);
    setCurrentDate(new Date());

    const initSync = async () => {
      setIsSyncing(true);
      await syncFromCloud();
      setIsSyncing(false);
    };
    initSync();
  }, []);

  const handleDeleteCategory = async (categoryName: string) => {
    if (confirm(`Yakin mau hapus tabel "${categoryName}" beserta semua datanya? (Kalender di Google juga akan terhapus)`)) {
      try {
        // 1. Cari data kategori untuk mendapatkan gcalId
        const cat = await db.categories.where('name').equals(categoryName).first();

        // 2. Kalau punya gcalId, hapus di Google Calendar terlebih dahulu
        if (cat?.gcalId) {
          const res = await fetch('/api/sync/delete-calendar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ calendarId: cat.gcalId })
          });
          
          const data = await res.json();
          if (!data.success) {
            // Kalau gagal hapus di GCal (misal token expired), kita kasih tahu
            const confirmForce = confirm(`Gagal menghapus Google Calendar (${data.error}). Tetap hapus dari Orbit?`);
            if (!confirmForce) return; // Batalkan kalau user nggak mau
          }
        }

        // 3. Hapus data lokal di Dexie
        await db.categories.where('name').equals(categoryName).delete();
        await db.items.where('category').equals(categoryName).delete();
        await db.fields.where('categoryName').equals(categoryName).delete();
        
        // 4. Balikin tampilan ke 'All' dan Sync
        if (activeCategory === categoryName) setActiveCategory('All');
        syncFromCloud();
        
      } catch (error) {
        console.error("Gagal menghapus kategori:", error);
        alert("Gagal menghapus kategori.");
      }
    }
  };

  // Logika Filter Event
  const events = useMemo(() => {
    if (!currentDate) return [];
    const now = new Date(currentDate);
    now.setHours(0, 0, 0, 0);

    return items
      .filter(i => {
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
    
  // Logika Filter Task
  const tasks = items
    .filter(i => (!i.start_time || i.type === 'task') && !getStatusStyle(i.status).includes('emerald')) 
    .filter(i => i.title && i.title.trim() !== '')
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
    .slice(0, 5);

  return (
    <>
      {/* ==================== DESKTOP DASHBOARD VIEW ===================== */}
      <div className="hidden lg:flex h-screen overflow-hidden bg-[#0B0D12]">
        <Sidebar />
        
        <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
          <div className="max-w-[1400px] mx-auto">
            
            <header className="flex items-center justify-between gap-4 mb-12">
              <div className="flex items-center gap-8">
                <div className="flex items-center gap-1 bg-[#12151E] border border-[#222634] p-1 rounded-xl">
                  {/* Render Tombol Filter Dinamis */}
                  {categories.map((cat, index) => {
                    // Tombol 'All' nggak bisa dihapus
                    if (cat.value === 'All') {
                      return (
                        <button 
                          key="all"
                          onClick={() => setActiveCategory('All')} 
                          className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                            activeCategory === 'All' 
                              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' 
                              : 'text-gray-400 hover:text-gray-200'
                          }`}
                        >
                          All
                        </button>
                      );
                    }

                    return (
                      <div key={cat.value} className="relative group flex items-center">
                        <button 
                          onClick={() => setActiveCategory(cat.value)} 
                          className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                            activeCategory === cat.value 
                              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' 
                              : 'text-gray-400 hover:text-gray-200'
                          }`}
                        >
                          {cat.label}
                        </button>
                        
                        {/* Tombol Hapus (Muncul saat di-hover) */}
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCategory(cat.value);
                          }}
                          className="absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 bg-rose-500 hover:bg-rose-600 rounded-full p-0.5 text-white transition-all z-10"
                          title="Hapus Kategori"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                  
                  {/* Tombol Tambah Kategori Baru */}
                  <button onClick={() => setIsCategoryModalOpen(true)} className="p-1.5 ml-1 rounded-lg text-gray-400 hover:text-white hover:bg-[#181C26] transition-colors" title="Tambah Tabel Baru">
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="relative w-72">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input type="text" placeholder="Search anything..." className="w-full bg-[#12151E] border border-[#222634] rounded-xl pl-9 pr-12 py-2 text-sm text-gray-200 focus:outline-none focus:border-purple-500/50" />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 bg-[#181C26] border border-[#262B3A] px-1.5 py-0.5 rounded text-[10px] text-gray-400 font-mono"><Command className="w-3 h-3" /> K</div>
              </div>
            </header>

            <div className="flex items-end justify-between mb-8">
              <div>
                <h1 className="text-4xl font-bold text-white mb-2 tracking-tight">
                  {activeCategory === 'All' ? 'A little structure. A lot of possibility.' : `${activeCategory} Database`}
                </h1>
                <p className="text-gray-400 text-sm flex items-center gap-2">
                  {activeCategory === 'All' ? "Your week, in focus. Let's make room for what matters." : "Kelola semua datamu persis seperti di Notion."}
                  {isSyncing && <RefreshCw className="w-3 h-3 animate-spin text-purple-400" />}
                </p>
              </div>
              <div className="flex items-center gap-2 text-gray-400 font-mono text-sm bg-[#12151E] border border-[#222634] px-3 py-1.5 rounded-lg">
                <CalendarIcon className="w-4 h-4" />
                <span suppressHydrationWarning>
                  {mounted && currentDate ? currentDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase() : 'LOADING...'}
                </span>
              </div>
            </div>

            {/* 👇 KONDISI: 'All' = Dashboard, Selain itu = Tabel Notion 👇 */}
            {activeCategory === 'All' ? (
              <>
                <div className="grid grid-cols-12 gap-6 mb-6">
                  <div className="col-span-4 bg-[#12151E] border border-[#222634] rounded-2xl p-6">
                    <div className="h-full flex flex-col items-center justify-center text-gray-500 min-h-[300px]">
                      <CalendarIcon className="w-12 h-12 mb-2 opacity-20" />
                      <p>Kalender Mini</p>
                    </div>
                  </div>
                  
                  <div className="col-span-8 bg-[#12151E] border border-[#222634] rounded-2xl p-6 flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-3">
                        <h2 className="text-lg font-semibold text-white">Upcoming Schedule</h2>
                        <span className="bg-[#181C26] border border-[#262B3A] text-gray-400 text-xs px-2 py-1 rounded-md font-mono">{events.length} events</span>
                      </div>
                      <button onClick={() => setIsModalOpen(true)} className="bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium px-4 py-2 rounded-xl flex items-center gap-2 transition-colors"><Plus className="w-4 h-4" /> Add new</button>
                    </div>
                    <div className="space-y-3 flex-1 overflow-y-auto pr-2 custom-scrollbar">
                      {events.length === 0 ? (
                        <p className="text-gray-500 text-sm text-center mt-10">Belum ada jadwal.</p>
                      ) : (
                        events.map((ev) => {
                          const d = new Date(ev.start_time!);
                          const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
                          return (
                            <div key={ev.id} className="bg-[#181C26] border border-[#262B3A] rounded-xl p-3 flex items-center gap-4 hover:border-gray-600 transition-colors cursor-pointer">
                              <div className="flex flex-col items-center justify-center w-12 h-12 bg-[#12151E] rounded-lg border border-[#222634]">
                                <span className="text-sm font-bold text-white font-mono leading-none">{d.getDate()}</span>
                                <span className="text-[10px] text-gray-500 font-bold">{d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()}</span>
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="text-sm font-semibold text-white truncate">{ev.title || 'Untitled Event'}</h3>
                                <div className="flex items-center gap-2 mt-1 text-xs text-gray-400 font-mono">
                                  <Clock className="w-3 h-3" /> {timeStr} <span className="text-gray-600">•</span> <span className="truncate">{ev.category || 'GENERAL'}</span>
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

                <div className="bg-[#12151E] border border-[#222634] rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <h2 className="text-lg font-semibold text-white">Task & Todo List</h2>
                      <div className="flex items-center gap-2 text-xs text-gray-400 font-mono">
                        <span>{tasks.length} tasks pending</span>
                      </div>
                    </div>
                    <button onClick={() => setIsModalOpen(true)} className="bg-transparent border border-[#262B3A] hover:bg-[#181C26] text-gray-300 text-sm font-medium px-4 py-2 rounded-xl flex items-center gap-2 transition-colors"><Plus className="w-4 h-4" /> Add task</button>
                  </div>
                  <div className="w-full">
                    <div className="grid grid-cols-12 gap-4 px-3 py-2 text-[10px] font-bold text-gray-500 tracking-wider font-mono border-b border-[#222634] mb-2">
                      <div className="col-span-7">TASK</div><div className="col-span-3">CATEGORY</div><div className="col-span-2 text-right">DUE DATE</div>
                    </div>
                    {tasks.length === 0 ? (
                      <p className="text-gray-500 text-sm text-center py-4">Belum ada task.</p>
                    ) : (
                      tasks.map((task) => (
                        <div key={task.id} className="group">
                          <div className="grid grid-cols-12 gap-4 px-3 py-3 items-center hover:bg-[#181C26] rounded-xl transition-colors">
                            <div className="col-span-7 flex items-center gap-3">
                              <button className="w-5 h-5 rounded-md border border-[#3A4150] hover:border-gray-400 shrink-0"></button>
                              <span className="text-sm font-medium text-gray-200">{task.title}</span>
                            </div>
                            <div className="col-span-3 flex items-center">
                              <span className="flex items-center gap-1.5 text-xs text-gray-400 bg-[#181C26] border border-[#262B3A] px-2 py-1 rounded-md">
                                <span className={`w-1.5 h-1.5 rounded-full ${getCategoryColor(task.category)}`}></span>{task.category || 'GENERAL'}
                              </span>
                            </div>
                            <div className="col-span-2 flex items-center justify-end gap-2">
                              <span className="text-xs text-gray-400 font-mono bg-[#181C26] border border-[#262B3A] px-2 py-1 rounded-md">
                                {task.start_time ? new Date(task.start_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase() : 'NO DATE'}
                              </span>
                              <button className="text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity"><MoreHorizontal className="w-4 h-4" /></button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            ) : (
              // TAMPILAN TABEL NOTION
              <CategoryTableView key={activeCategory} category={activeCategory} />
            )}

          </div>
        </div>
      </div>

      {/* MODALS */}
      <AddEventModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
      <AddCategoryModal isOpen={isCategoryModalOpen} onClose={() => setIsCategoryModalOpen(false)} />

      {/* BOTTOM NAV (Mobile) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-[#0E1118]/95 backdrop-blur border-t border-[#222634] pb-safe z-50">
        <div className="flex justify-around items-center h-16">
          <Link href="/" className="flex flex-col items-center gap-1 w-full relative">
            <div className="absolute top-0 w-8 h-1 bg-purple-500 rounded-b-full"></div>
            <LayoutDashboard className="w-5 h-5 text-purple-400" />
            <span className="text-[10px] text-purple-400 font-medium">Dashboard</span>
          </Link>
          <Link href="/calendar" className="flex flex-col items-center gap-1 w-full text-gray-500 hover:text-gray-300 transition-colors">
            <CalendarNav className="w-5 h-5" /><span className="text-[10px] font-medium">Calendar</span>
          </Link>
          <Link href="/board" className="flex flex-col items-center gap-1 w-full text-gray-500 hover:text-gray-300 transition-colors">
            <KanbanSquare className="w-5 h-5" /><span className="text-[10px] font-medium">Board</span>
          </Link>
          <Link href="/notes" className="flex flex-col items-center gap-1 w-full text-gray-500 hover:text-gray-300 transition-colors">
            <FileText className="w-5 h-5" /><span className="text-[10px] font-medium">Notes</span>
          </Link>
        </div>
      </div>
    </>
  );
}