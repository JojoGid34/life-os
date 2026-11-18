'use client';
import AddEventModal from '@/components/AddEventModal';

import { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { ChevronLeft, ChevronRight, Plus, Clock, MapPin, Edit3, X, CheckCircle2, Calendar as CalendarNav, LayoutDashboard, KanbanSquare, FileText } from 'lucide-react';
import Link from 'next/link';
import Sidebar from '@/components/layout/Sidebar';

const getBlockStyle = (cat: string) => {
  switch (cat) {
    case 'TESTS': return 'bg-rose-950/40 border-rose-500/40 text-rose-100 z-10';
    case 'ASSIGNMENTS': return 'bg-amber-950/40 border-amber-500/40 text-amber-100 z-10';
    case 'COMPS': return 'bg-emerald-950/40 border-emerald-500/40 text-emerald-100 z-10';
    case 'TRAININGS': return 'bg-blue-950/40 border-blue-500/40 text-blue-100 z-10';
    case 'CLUBS & ACTS': return 'bg-purple-950/40 border-purple-500/40 text-purple-100 z-10';
    default: return 'bg-gray-800 border-gray-600 text-gray-200 z-10';
  }
};

const GRID_START_HOUR = 7; 
const PIXELS_PER_HOUR = 80; 

const calculateTop = (dateStr: string) => {
  const d = new Date(dateStr);
  const hours = d.getHours() + (d.getMinutes() / 60);
  return (hours - GRID_START_HOUR) * PIXELS_PER_HOUR;
};

const calculateHeight = (startStr: string, endStr?: string | null) => {
  if (!endStr) return PIXELS_PER_HOUR; 
  const start = new Date(startStr).getTime();
  const end = new Date(endStr).getTime();
  const diffHours = (end - start) / (1000 * 60 * 60);
  return Math.max(diffHours * PIXELS_PER_HOUR, 30); 
};

export default function CalendarPage() {
  const [view, setView] = useState('Weekly View');
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);

  // State untuk menampung tanggal (mencegah error Hydration Next.js)
  const [currentDate, setCurrentDate] = useState<Date | null>(null);
  const [monday, setMonday] = useState<Date | null>(null);
  const [weekDays, setWeekDays] = useState<Date[]>([]);

  const items = useLiveQuery(() => db.items.toArray()) || [];
  
  useEffect(() => {
    syncFromCloud();

    // Hitung tanggal minggu ini SETELAH komponen dimuat di browser
    const today = new Date();
    setCurrentDate(today);
    
    const currentDayOfWeek = today.getDay();
    const distanceToMonday = currentDayOfWeek === 0 ? -6 : 1 - currentDayOfWeek;
    const mon = new Date(today);
    mon.setDate(today.getDate() + distanceToMonday);
    mon.setHours(0, 0, 0, 0);
    setMonday(mon);

    const days = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(mon);
      d.setDate(mon.getDate() + i);
      return d;
    });
    setWeekDays(days);
  }, []);

  // Filter ketat! Hanya ambil event yang jatuh di minggu ini
  const eventsThisWeek = items.filter(item => {
    if (!item.start_time || weekDays.length === 0) return false;
    const d = new Date(item.start_time);
    return weekDays.some(wd => 
      wd.getDate() === d.getDate() && 
      wd.getMonth() === d.getMonth() && 
      wd.getFullYear() === d.getFullYear()
    );
  });

  const openEventDetail = (event: any) => {
    setSelectedEvent(event);
    setIsBottomSheetOpen(true);
  };

  // Jangan render kalender sebelum data tanggal siap
  if (!currentDate || !monday || weekDays.length === 0) {
    return <div className="h-screen bg-[#0B0D12] flex items-center justify-center text-gray-500 font-mono text-sm">Memuat kalender...</div>;
  }

  return (
    <>
      {/* ==================== DESKTOP CALENDAR VIEW ====================== */}
      <div className="hidden lg:flex h-screen overflow-hidden bg-[#0B0D12]">
        <Sidebar />
        <div className="flex-1 flex overflow-hidden">
          {/* Inspector Panel (Kiri) */}
          <div className="w-[280px] border-r border-[#222634] flex flex-col bg-[#12151E] shrink-0 overflow-y-auto custom-scrollbar hidden xl:flex">
            <div className="p-5 border-b border-[#222634]">
              <h2 className="text-sm font-semibold text-gray-300 mb-4">Your calendar</h2>
              <div className="bg-[#181C26] border border-[#262B3A] rounded-xl p-4">
                <p className="text-[10px] font-bold text-gray-500 tracking-wider font-mono mb-1">TODAY</p>
                <div className="flex items-baseline gap-2 mb-2">
                  <span className="text-3xl font-bold text-white">{currentDate.getDate()}</span>
                  <span className="text-sm text-gray-400 font-medium">{currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
                </div>
                <p className="text-xs text-gray-500">{eventsThisWeek.length} events this week</p>
              </div>
            </div>
            <div className="p-5 flex-1">
              <h3 className="text-sm font-semibold text-white mb-4">Event List</h3>
              <div className="space-y-3">
                {eventsThisWeek.slice(0, 10).map(ev => (
                  <div key={ev.id} onClick={() => openEventDetail(ev)} className="p-3 bg-[#181C26] border border-[#262B3A] rounded-lg cursor-pointer hover:border-gray-500 transition-colors">
                    <h4 className="text-sm font-bold text-white truncate">{ev.title}</h4>
                    <p className="text-xs text-gray-500 font-mono mt-1">
                      {new Date(ev.start_time!).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} • {new Date(ev.start_time!).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'})}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Main Grid (Kanan) */}
          <div className="flex-1 flex flex-col bg-[#0B0D12] min-w-0">
            <div className="h-20 border-b border-[#222634] flex items-center justify-between px-6 shrink-0">
              <div className="flex items-center gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    {monday.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} - {weekDays[6].toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
                  </h2>
                  <p className="text-xs text-gray-500 font-mono mt-0.5">{currentDate.getFullYear()} / WEEK {Math.ceil((monday.getDate() + 6) / 7)}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <button onClick={() => setIsModalOpen(true)} className="bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium px-4 py-2 rounded-xl flex items-center gap-2 transition-colors cursor-pointer"><Plus className="w-4 h-4" /> Add Event</button>
              </div>
            </div>

            <div className="flex-1 overflow-auto relative custom-scrollbar">
              <div className="min-w-[800px] h-[1300px] flex flex-col relative">
                
                {/* Header Hari (Dinamis) */}
                <div className="flex border-b border-[#222634] sticky top-0 bg-[#0B0D12] z-20">
                  <div className="w-16 shrink-0 border-r border-[#222634] bg-[#12151E]/50"></div>
                  {weekDays.map((day, i) => (
                    <div key={i} className="flex-1 text-center py-3 border-r border-[#222634]">
                      <p className="text-[10px] text-gray-500 font-mono mb-1">{day.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()}</p>
                      <div className="flex justify-center">
                        <span className={`w-7 h-7 flex items-center justify-center rounded-full text-sm font-bold ${day.toDateString() === currentDate.toDateString() ? 'bg-purple-500 text-white shadow-[0_0_10px_rgba(168,85,247,0.4)]' : 'text-gray-200'}`}>
                          {day.getDate()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-1 relative">
                  {/* Kolom Jam */}
                  <div className="w-16 shrink-0 border-r border-[#222634] bg-[#0B0D12] flex flex-col pt-4 z-10">
                    {Array.from({ length: 15 }).map((_, i) => { 
                      const hour = i + GRID_START_HOUR; 
                      const ampm = hour >= 12 ? 'PM' : 'AM'; 
                      const displayHour = hour > 12 ? hour - 12 : hour; 
                      return (
                        <div key={i} className="h-[80px] relative">
                          <span className="absolute -top-2 right-2 text-[10px] text-gray-500 font-mono">{displayHour.toString().padStart(2, '0')}:00 {ampm}</span>
                        </div>
                      ); 
                    })}
                  </div>
                  
                  {/* Area Event */}
                  <div className="flex-1 relative flex">
                    <div className="absolute inset-0 flex flex-col pt-4">
                      {Array.from({ length: 15 }).map((_, i) => (<div key={i} className="h-[80px] border-b border-[#222634]/50 w-full"></div>))}
                    </div>
                    
                    {weekDays.map((day, colIndex) => {
                      // Filter event khusus untuk kolom hari ini
                      const eventsForDay = eventsThisWeek.filter(e => new Date(e.start_time!).toDateString() === day.toDateString());

                      return (
                        <div key={colIndex} className="flex-1 border-r border-[#222634]/50 relative">
                          {eventsForDay.map((event, index) => {
                            const top = calculateTop(event.start_time!);
                            const height = calculateHeight(event.start_time!, event.end_time);
                            if (top < 0 || top > 15 * 80) return null;

                            // Logika jika event bertabrakan (overlap)
                            const eventsAtSameTime = eventsForDay.filter(e => calculateTop(e.start_time!) === top);
                            const overlapCount = eventsAtSameTime.length;
                            const overlapIndex = eventsAtSameTime.findIndex(e => e.id === event.id);
                            
                            const widthPercent = 100 / overlapCount;
                            const leftPercent = overlapIndex * widthPercent;

                            return (
                              <div 
                                key={event.id} 
                                onClick={() => openEventDetail(event)}
                                className={`absolute rounded-lg border p-1.5 cursor-pointer hover:z-30 hover:scale-[1.02] overflow-hidden transition-transform ${getBlockStyle(event.category)}`} 
                                style={{ 
                                  top: `${top}px`, 
                                  height: `${height}px`,
                                  left: `calc(${leftPercent}% + 2px)`,
                                  width: `calc(${widthPercent}% - 4px)`
                                }}
                              >
                                <h4 className="text-[11px] font-bold leading-tight truncate">{event.title}</h4>
                                <p className="text-[9px] opacity-80 font-mono mt-0.5 truncate">
                                  {new Date(event.start_time!).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'})}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ===================== MOBILE CALENDAR VIEW ====================== */}
      <div className="lg:hidden min-h-screen bg-[#0B0D12] pb-24">
        <header className="sticky top-0 z-40 bg-[#0B0D12]/90 backdrop-blur-md px-5 py-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-300 tracking-wide font-mono">
              <span className="text-white">orbit</span> / CALENDAR
            </div>
          </div>
          <div className="flex items-end justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-white mb-1">This Week</h1>
              <p className="text-xs text-gray-400">{eventsThisWeek.length} events planned</p>
            </div>
          </div>
        </header>

        {/* Timeline Area (Mobile) */}
        <div className="relative mt-4 px-2">
          <div className="border-t border-[#222634]">
            {Array.from({ length: 15 }).map((_, i) => {
              const hour = i + 7; 
              const ampm = hour >= 12 ? 'PM' : 'AM';
              const displayHour = hour > 12 ? hour - 12 : hour;
              
              // Ambil event yang ada di jam ini (di minggu ini)
              const eventsInThisHour = eventsThisWeek.filter(e => new Date(e.start_time!).getHours() === hour);

              return (
                <div key={i} className="flex border-b border-[#222634]/50 min-h-[70px]">
                  <div className="w-14 shrink-0 text-right pr-3 pt-2">
                    <span className="text-[10px] text-gray-500 font-mono">{displayHour.toString().padStart(2, '0')}:00 {ampm}</span>
                  </div>
                  <div className="flex-1 relative py-1 space-y-1">
                    {eventsInThisHour.map(ev => (
                      <div key={ev.id} onClick={() => openEventDetail(ev)} className={`rounded-lg border p-2.5 cursor-pointer ${getBlockStyle(ev.category)}`}>
                        <div className="flex justify-between items-start">
                          <h4 className="text-xs font-bold">{ev.title}</h4>
                          <span className="text-[9px] opacity-70 font-mono">
                            {new Date(ev.start_time!).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit', hour12: false})}
                          </span>
                        </div>
                        <p className="text-[9px] opacity-60 font-bold mt-1">
                          {new Date(ev.start_time!).toLocaleDateString('en-US', {weekday:'short'})} • {ev.category}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ================= BOTTOM SHEET DRAWER ================= */}
      <div className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] transition-opacity ${isBottomSheetOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsBottomSheetOpen(false)}></div>
      
      <div className={`fixed lg:top-1/2 lg:left-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2 lg:w-[500px] lg:rounded-2xl bottom-0 left-0 right-0 z-[70] bg-[#161A24] border border-[#2A3042] rounded-t-2xl p-5 pb-8 transition-transform duration-300 transform ${isBottomSheetOpen ? 'translate-y-0 lg:scale-100' : 'translate-y-full lg:scale-95 lg:opacity-0'}`}>
        <div className="w-10 h-1 bg-gray-600 rounded-full mx-auto mb-4 lg:hidden"></div>
        
        {selectedEvent && (
          <>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[10px] font-bold text-gray-400 tracking-wider font-mono">EVENT DETAILS</h2>
              <button onClick={() => setIsBottomSheetOpen(false)} className="w-6 h-6 rounded-full bg-[#12151E] flex items-center justify-center text-gray-400 hover:text-white"><X className="w-3 h-3" /></button>
            </div>
            
            <h3 className="text-xl font-bold text-white mb-2">{selectedEvent.title}</h3>
            
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-xs text-gray-300 font-mono">
                <Clock className="w-3.5 h-3.5 text-gray-500" /> 
                {new Date(selectedEvent.start_time).toLocaleDateString('en-US', {weekday: 'short', month: 'short', day: 'numeric'})} • {new Date(selectedEvent.start_time).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'})}
              </div>
              <div className={`px-2 py-1 rounded-md text-[10px] font-bold ${getBlockStyle(selectedEvent.category)}`}>{selectedEvent.category}</div>
            </div>

            {selectedEvent.metadata?.Notes && (
              <div className="mb-4">
                <div className="flex justify-between items-center mb-1.5">
                  <p className="text-[10px] font-bold text-gray-500 font-mono">NOTES</p>
                </div>
                <div className="bg-[#12151E] border border-[#222634] p-3 rounded-lg text-xs text-gray-300 whitespace-pre-wrap">
                  {selectedEvent.metadata.Notes}
                </div>
              </div>
            )}

            {selectedEvent.metadata?.Location && (
              <div className="flex items-center gap-2 text-xs text-gray-400 mb-6">
                <MapPin className="w-4 h-4 text-gray-500" /> {selectedEvent.metadata.Location}
              </div>
            )}
          </>
        )}
      </div>

      {/* BOTTOM NAV */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-[#0E1118]/95 backdrop-blur border-t border-[#222634] pb-safe z-50">
        <div className="flex justify-around items-center h-16">
          <Link href="/" className="flex flex-col items-center gap-1 w-full text-gray-500 hover:text-gray-300 transition-colors">
            <LayoutDashboard className="w-5 h-5" /><span className="text-[10px] font-medium">Dashboard</span>
          </Link>
          <Link href="/calendar" className="flex flex-col items-center gap-1 w-full relative">
            <div className="absolute top-0 w-8 h-1 bg-purple-500 rounded-b-full"></div>
            <CalendarNav className="w-5 h-5 text-purple-400" />
            <span className="text-[10px] text-purple-400 font-medium">Calendar</span>
          </Link>
          <Link href="/board" className="flex flex-col items-center gap-1 w-full text-gray-500 hover:text-gray-300 transition-colors">
            <KanbanSquare className="w-5 h-5" /><span className="text-[10px] font-medium">Board</span>
          </Link>
          <Link href="/notes" className="flex flex-col items-center gap-1 w-full text-gray-500 hover:text-gray-300 transition-colors">
            <FileText className="w-5 h-5" /><span className="text-[10px] font-medium">Notes</span>
          </Link>
        </div>
      </div>

      <AddEventModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </>
  );
}