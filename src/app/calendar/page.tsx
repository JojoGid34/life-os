'use client';

import { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { ChevronLeft, ChevronRight, Plus, Clock, X } from 'lucide-react';
import AddEventModal from '@/components/AddEventModal';
import AppLayout from '@/components/layout/AppLayout';

const getBlockStyle = (cat: string) => {
  switch (cat) {
    case 'TESTS': return 'bg-rose-950/40 border-rose-500/40 text-rose-100 z-10';
    case 'ASSIGNMENTS': return 'bg-amber-950/40 border-amber-500/40 text-amber-100 z-10';
    case 'TO & COMPS': return 'bg-emerald-950/40 border-emerald-500/40 text-emerald-100 z-10';
    case 'TRAININGS': return 'bg-blue-950/40 border-blue-500/40 text-blue-100 z-10';
    case 'CLUBS & ACTS': return 'bg-cyan-950/40 border-cyan-500/40 text-cyan-100 z-10';
    default: return 'bg-zinc-800 border-zinc-600 text-zinc-200 z-10';
  }
};

const GRID_START_HOUR = 7; const PIXELS_PER_HOUR = 80; 

const calculateTop = (dateStr: string) => { 
  const d = new Date(dateStr); 
  return (d.getHours() + (d.getMinutes()/60) - GRID_START_HOUR) * PIXELS_PER_HOUR; 
};

const calculateHeight = (startStr: string, endStr?: string | null) => { 
  if(!endStr) return PIXELS_PER_HOUR; 
  const diff = (new Date(endStr).getTime() - new Date(startStr).getTime())/(1000*60*60); 
  return Math.max(diff * PIXELS_PER_HOUR, 30); 
};

export default function CalendarPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [mounted, setMounted] = useState(false);
  const [baseDate, setBaseDate] = useState<Date | null>(null);
  const [monday, setMonday] = useState<Date | null>(null);
  const [weekDays, setWeekDays] = useState<Date[]>([]);

  const items = useLiveQuery(() => db.items.toArray()) || [];
  
  useEffect(() => { setMounted(true); setBaseDate(new Date()); syncFromCloud(); }, []);

  useEffect(() => {
    if (!baseDate) return;
    const mon = new Date(baseDate); const dist = mon.getDay() === 0 ? -6 : 1 - mon.getDay();
    mon.setDate(baseDate.getDate() + dist); mon.setHours(0,0,0,0); setMonday(mon);
    setWeekDays(Array.from({ length: 7 }).map((_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return d; }));
  }, [baseDate]);

  const eventsThisWeek = items.filter(item => {
    if (!item.start_time || weekDays.length === 0) return false;
    const d = new Date(item.start_time);
    return weekDays.some(wd => wd.toDateString() === d.toDateString());
  });

  const allDayEvents = eventsThisWeek.filter(e => e.is_all_day || (e.start_time?.includes('T00:00') && !e.end_time));
  const timedEvents = eventsThisWeek.filter(e => !e.is_all_day && !(e.start_time?.includes('T00:00') && !e.end_time));

  if (!mounted || !baseDate || !monday || weekDays.length === 0) return null;

  return (
    <AppLayout>
      <div className="flex flex-col h-full">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-6 gap-4 shrink-0">
          <div className="flex items-center gap-6">
            <div>
              <h2 className="text-2xl font-bold text-white">{monday.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} - {weekDays[6].toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</h2>
              <p className="text-xs text-zinc-500 font-mono mt-1">WEEKLY VIEW</p>
            </div>
            <div className="flex items-center bg-[#121215] border border-[#27272A] rounded-lg overflow-hidden shadow-sm">
              <button onClick={() => { const d = new Date(baseDate); d.setDate(d.getDate() - 7); setBaseDate(d); }} className="px-3 py-2 hover:bg-[#18181C] text-zinc-400 border-r border-[#27272A] transition-colors"><ChevronLeft className="w-4 h-4" /></button>
              <button onClick={() => setBaseDate(new Date())} className="px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-[#18181C] transition-colors">Today</button>
              <button onClick={() => { const d = new Date(baseDate); d.setDate(d.getDate() + 7); setBaseDate(d); }} className="px-3 py-2 hover:bg-[#18181C] text-zinc-400 border-l border-[#27272A] transition-colors"><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
          <button onClick={() => setIsModalOpen(true)} className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2 rounded-xl flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(59,130,246,0.3)]"><Plus className="w-4 h-4" /> Add Event</button>
        </div>

        <div className="flex-1 overflow-auto custom-scrollbar bg-[#121215] border border-[#27272A] rounded-2xl relative shadow-lg">
          <div className="min-w-[800px] flex flex-col relative">
            
            {/* 1. HEADER TANGGAL */}
            <div className="flex border-b border-[#27272A] sticky top-0 bg-[#121215] z-30">
              <div className="w-16 shrink-0 border-r border-[#27272A]"></div>
              {weekDays.map((day, i) => (
                <div key={i} className="flex-1 text-center py-3 border-r border-[#27272A]">
                  <p className="text-[10px] text-zinc-500 font-mono mb-1">{day.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()}</p>
                  <div className="flex justify-center"><span className={`w-7 h-7 flex items-center justify-center rounded-full text-sm font-bold transition-colors ${day.toDateString() === new Date().toDateString() ? 'bg-blue-500 text-white shadow-[0_0_10px_rgba(59,130,246,0.5)]' : 'text-zinc-200'}`}>{day.getDate()}</span></div>
                </div>
              ))}
            </div>

            {/* 2. BARIS ALL-DAY EVENT (Khusus Event Tanpa Jam) */}
            <div className="flex border-b border-[#27272A] sticky top-[57px] bg-[#121215] z-20 min-h-[40px]">
              <div className="w-16 shrink-0 border-r border-[#27272A] flex items-center justify-end pr-2">
                <span className="text-[9px] font-bold text-zinc-500 font-mono">ALL-DAY</span>
              </div>
              {weekDays.map((day, colIndex) => {
                const dayAllDayEvents = allDayEvents.filter(e => new Date(e.start_time!).toDateString() === day.toDateString());
                return (
                  <div key={colIndex} className="flex-1 border-r border-[#27272A] p-1 space-y-1">
                    {dayAllDayEvents.map(event => (
                      <div key={event.id} className="text-[10px] bg-blue-600/20 border border-blue-500/30 text-blue-300 px-2 py-0.5 rounded truncate cursor-pointer hover:bg-blue-600/30 transition-colors" title={event.title}>
                        {event.title}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>

            {/* 3. GRID JAM-JAMAN */}
            <div className="flex flex-1 relative">
              <div className="w-16 shrink-0 border-r border-[#27272A] flex flex-col pt-4 z-10 bg-[#121215]">
                {Array.from({ length: 15 }).map((_, i) => { const hour = i + GRID_START_HOUR; return (<div key={i} className="h-[80px] relative"><span className="absolute -top-2 right-2 text-[10px] text-zinc-500 font-mono">{hour > 12 ? hour - 12 : hour}:00 {hour >= 12 ? 'PM' : 'AM'}</span></div>); })}
              </div>
              
              <div className="flex-1 relative flex">
                <div className="absolute inset-0 flex flex-col pt-4">{Array.from({ length: 15 }).map((_, i) => (<div key={i} className="h-[80px] border-b border-[#27272A]/50 w-full"></div>))}</div>
                {weekDays.map((day, colIndex) => {
                  // Gunakan `timedEvents` (bukan eventsThisWeek) agar event All-Day tidak masuk sini
                  const eventsForDay = timedEvents.filter(e => new Date(e.start_time!).toDateString() === day.toDateString());
                  return (
                    <div key={colIndex} className="flex-1 border-r border-[#27272A]/50 relative">
                      {eventsForDay.map((event) => {
                        const top = calculateTop(event.start_time!); const height = calculateHeight(event.start_time!, event.end_time);
                        if (top < 0 || top > 15 * 80) return null;
                        return (
                          <div key={event.id} onClick={() => { setSelectedEvent(event); setIsBottomSheetOpen(true); }} className={`absolute left-1 right-1 rounded-lg border p-1.5 cursor-pointer hover:z-30 hover:scale-[1.02] overflow-hidden transition-transform ${getBlockStyle(event.category)}`} style={{ top: `${top}px`, height: `${height}px` }}>
                            <h4 className="text-[11px] font-bold leading-tight truncate">{event.title || 'Untitled'}</h4>
                            <p className="text-[9px] opacity-80 font-mono mt-0.5 truncate">{new Date(event.start_time!).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'})}</p>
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

      <AddEventModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

      {/* Bottom Sheet Drawer */}
      <div className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] transition-opacity ${isBottomSheetOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsBottomSheetOpen(false)}></div>
      <div className={`fixed lg:top-1/2 lg:left-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2 lg:w-[500px] lg:rounded-2xl bottom-0 left-0 right-0 z-[70] bg-[#121215] border border-[#27272A] rounded-t-2xl p-6 pb-8 transition-transform duration-300 transform ${isBottomSheetOpen ? 'translate-y-0 lg:scale-100' : 'translate-y-full lg:scale-95 lg:opacity-0'}`}>
        {selectedEvent && (
          <>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[10px] font-bold text-zinc-500 tracking-wider font-mono">EVENT DETAILS</h2>
              <button onClick={() => setIsBottomSheetOpen(false)} className="w-6 h-6 rounded-full bg-[#18181C] flex items-center justify-center text-zinc-400 hover:text-white transition-colors"><X className="w-3 h-3" /></button>
            </div>
            <h3 className="text-xl font-bold text-white mb-2">{selectedEvent.title}</h3>
            <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono mb-4 bg-[#18181C] p-2 rounded-lg w-max border border-[#27272A]"><Clock className="w-3.5 h-3.5 text-blue-400" /> {new Date(selectedEvent.start_time).toLocaleString()}</div>
            {selectedEvent.metadata?.Notes && <div className="bg-[#18181C] border border-[#27272A] p-3 rounded-lg text-xs text-zinc-300">{selectedEvent.metadata.Notes}</div>}
          </>
        )}
      </div>
    </AppLayout>
  );
}