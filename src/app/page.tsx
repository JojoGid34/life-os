'use client';

import { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { Search, Plus, Check, Clock, Calendar as CalendarIcon, MoreHorizontal, Command, LayoutDashboard, KanbanSquare, FileText, Calendar as CalendarNav, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import Sidebar from '@/components/layout/Sidebar';
import AddEventModal from '@/components/AddEventModal';

const categories = ['All', 'Tests', 'Assignments', 'Clubs', 'Comps', 'Trainings'];

const getCategoryColor = (cat: string) => {
  switch (cat) {
    case 'TESTS': return 'bg-rose-500';
    case 'ASSIGNMENTS': return 'bg-amber-500';
    case 'COMPS': return 'bg-emerald-500';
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
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const [mounted, setMounted] = useState(false);
  const [currentDate, setCurrentDate] = useState<Date | null>(null);
  
  const items = useLiveQuery(() => db.items.toArray()) || [];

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

  // 🛠️ PERBAIKAN 1: Ambil 4 event terdekat (validasi tanggal)

  const events = useMemo(() => {
    if (!currentDate) return []; // Jangan hitung apa-apa saat di server
    
    const now = new Date(currentDate);
    now.setHours(0, 0, 0, 0); // Set ke jam 00:00 hari ini

    return items
      .filter(i => {
        if (!i.start_time || isNaN(new Date(i.start_time).getTime())) return false;
        
        // Cek apakah tanggal event >= hari ini
        const eventDate = new Date(i.start_time);
        const isUpcoming = eventDate >= now;
        
        // Cek apakah statusnya belum selesai
        const s = i.status?.toLowerCase() || '';
        const isNotDone = !s.includes('done') && !s.includes('selesai') && !s.includes('cancel');
        
        return isUpcoming && isNotDone;
      })
      .sort((a, b) => new Date(a.start_time!).getTime() - new Date(b.start_time!).getTime())
      .slice(0, 4);
  }, [items, currentDate]);
    
  // 🛠️ PERBAIKAN 2: Ambil task yang belum selesai, buang yang kosong, urutkan dari yang terbaru
  const tasks = items
    .filter(i => (!i.start_time || i.type === 'task') && !getStatusStyle(i.status).includes('emerald')) 
    .filter(i => i.title && i.title.trim() !== '') // Buang judul kosong
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
    .slice(0, 5);

  return (
    <>
      {/* ==================== DESKTOP DASHBOARD VIEW ===================== */}
      {/* 🛠️ PERBAIKAN 3: Bungkus pakai Sidebar */}
      <div className="hidden lg:flex h-screen overflow-hidden bg-[#0B0D12]">
        <Sidebar />
        
        <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
          <div className="max-w-[1400px] mx-auto">
            
            <header className="flex items-center justify-between gap-4 mb-12">
              <div className="flex items-center gap-8">
                <div className="flex items-center gap-1 bg-[#12151E] border border-[#222634] p-1 rounded-xl">
                  {categories.map((cat) => (
                    <button key={cat} onClick={() => setActiveCategory(cat)} className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${activeCategory === cat ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' : 'text-gray-400 hover:text-gray-200'}`}>{cat}</button>
                  ))}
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
                <h1 className="text-4xl font-bold text-white mb-2 tracking-tight">A little structure. A lot of possibility.</h1>
                <p className="text-gray-400 text-sm flex items-center gap-2">
                  Your week, in focus. Let's make room for what matters.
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

          </div>
        </div>
      </div>

      {/* ===================== MOBILE DASHBOARD VIEW ===================== */}
      <div className="lg:hidden min-h-screen bg-[#0B0D12] pb-24">
        <header className="sticky top-0 z-40 bg-[#0B0D12]/90 backdrop-blur-md px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-600 flex items-center justify-center"><span className="text-white font-bold text-lg">o</span></div>
            <span className="text-xl font-bold tracking-tight text-white">orbit</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#12151E] border border-[#222634] flex items-center justify-center"><Search className="w-4 h-4 text-gray-400" /></div>
            <div className={`w-2.5 h-2.5 rounded-full ${isSyncing ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'} shadow-[0_0_8px_rgba(16,185,129,0.6)]`}></div>
          </div>
        </header>

        <div className="px-5 space-y-6 mt-4">
          <div className="bg-[#12151E] border border-[#222634] rounded-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-white">Today</h2>
              <button className="bg-[#181C26] border border-[#262B3A] px-3 py-1 rounded-md text-[10px] text-gray-300 font-mono">Today</button>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-[#222634]">
              <div className="w-1.5 h-1.5 rounded-full bg-purple-500"></div>
              <p className="text-xs text-gray-400">{events.length} events today. You've got this.</p>
            </div>
          </div>

          <div className="bg-[#12151E] border border-[#222634] rounded-2xl p-4">
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-sm font-semibold text-white">Upcoming Schedule</h2>
            </div>
            <div className="space-y-3">
              {events.map((ev) => {
                const d = new Date(ev.start_time!);
                return (
                  <div key={ev.id} className="bg-[#181C26] border border-[#262B3A] rounded-xl p-3 flex items-center gap-3">
                    <div className="flex flex-col items-center justify-center w-10 h-10 bg-[#12151E] rounded-lg border border-[#222634] shrink-0">
                      <span className="text-sm font-bold text-white font-mono leading-none">{d.getDate()}</span>
                      <span className="text-[9px] text-gray-500 font-bold mt-0.5">{d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-xs font-semibold text-white truncate">{ev.title || 'Untitled'}</h3>
                      <div className="flex items-center gap-1.5 mt-1 text-[10px] text-gray-400 font-mono">
                        <Clock className="w-3 h-3" /> {d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}
                      </div>
                    </div>
                    <div className={`px-2 py-1 rounded-md text-[10px] font-medium ${getStatusStyle(ev.status)}`}>{ev.status || 'Upcoming'}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <button onClick={() => setIsModalOpen(true)} className="fixed bottom-20 right-5 w-14 h-14 bg-purple-500 rounded-full flex items-center justify-center text-white shadow-[0_4px_20px_rgba(168,85,247,0.5)] z-40 active:scale-95 transition-transform"><Plus className="w-6 h-6" /></button>
      </div>

      <AddEventModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

      {/* BOTTOM NAV */}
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