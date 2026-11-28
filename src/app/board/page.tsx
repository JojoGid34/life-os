'use client';

import { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, Item } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Plus, MoreHorizontal, LayoutDashboard, Calendar as CalendarNav, KanbanSquare, FileText } from 'lucide-react';
import Link from 'next/link';
import Sidebar from '@/components/layout/Sidebar';
import AddEventModal from '@/components/AddEventModal';

const COLUMNS = [
  { id: 'Not Started', title: 'Not Started', color: 'bg-blue-500' },
  { id: 'In Progress', title: 'In Progress', color: 'bg-amber-500' },
  { id: 'Done', title: 'Done', color: 'bg-emerald-500' },
];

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

export default function KanbanPage() {
  const [mounted, setMounted] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const items = useLiveQuery(() => db.items.filter(i => i.type === 'task' || !i.start_time).toArray()) || [];

  useEffect(() => {
    setMounted(true);
    syncFromCloud();
  }, []);

  // Fungsi saat kartu di-drop ke kolom lain
  const onDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;

    // Kalau nggak pindah kolom, abaikan
    if (!destination) return;
    if (destination.droppableId === source.droppableId) return;

    // 1. Update status di Dexie (Lokal) secara instan
    await db.items.update(draggableId, { 
      status: destination.droppableId,
      updated_at: new Date().toISOString(),
      sync_status: 'pending'
    });

    // 2. Kirim ke Cloud di background
    syncFromCloud();
  };

  if (!mounted) return null;

  return (
    <>
      <div className="hidden lg:flex h-screen overflow-hidden bg-[#0B0D12]">
        <Sidebar />
        
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-20 border-b border-[#222634] flex items-center justify-between px-8 shrink-0">
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">Kanban Board</h1>
              <p className="text-sm text-gray-500">Drag & drop untuk mengubah status.</p>
            </div>
            <button onClick={() => setIsModalOpen(true)} className="bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium px-4 py-2 rounded-xl flex items-center gap-2 transition-colors">
              <Plus className="w-4 h-4" /> Add Task
            </button>
          </header>

          <div className="flex-1 overflow-x-auto p-8 custom-scrollbar">
            <DragDropContext onDragEnd={onDragEnd}>
              <div className="flex gap-6 h-full items-start">
                {COLUMNS.map((col) => {
                  // Filter task berdasarkan status
                  const columnTasks = items.filter((i) => {
                    const s = i.status?.toLowerCase() || '';
                    if (col.id === 'Not Started') return !s.includes('progress') && !s.includes('done') && !s.includes('selesai');
                    if (col.id === 'In Progress') return s.includes('progress');
                    if (col.id === 'Done') return s.includes('done') || s.includes('selesai');
                    return false;
                  });

                  return (
                    <div key={col.id} className="w-80 shrink-0 flex flex-col bg-[#12151E] border border-[#222634] rounded-2xl max-h-[calc(100vh-160px)]">
                      <div className="p-4 border-b border-[#222634] flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${col.color}`}></div>
                          <h2 className="text-sm font-semibold text-white">{col.title}</h2>
                          <span className="text-xs text-gray-500 font-mono bg-[#181C26] px-2 py-0.5 rounded-md">{columnTasks.length}</span>
                        </div>
                        <MoreHorizontal className="w-4 h-4 text-gray-500" />
                      </div>

                      <Droppable droppableId={col.id}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.droppableProps}
                            className={`flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar transition-colors ${snapshot.isDraggingOver ? 'bg-[#181C26]/50' : ''}`}
                          >
                            {columnTasks.map((task, index) => (
                              <Draggable key={task.id} draggableId={task.id} index={index}>
                                {(provided, snapshot) => (
                                  <div
                                    ref={provided.innerRef}
                                    {...provided.draggableProps}
                                    {...provided.dragHandleProps}
                                    className={`bg-[#181C26] border rounded-xl p-3.5 transition-all ${
                                      snapshot.isDragging ? 'border-purple-500 shadow-2xl scale-[1.02]' : 'border-[#262B3A] hover:border-gray-600'
                                    }`}
                                    style={{ ...provided.draggableProps.style }}
                                  >
                                    <h3 className="text-sm font-semibold text-gray-200 mb-3 line-clamp-2">{task.title || 'Untitled'}</h3>
                                    <div className="flex items-center justify-between">
                                      <span className="flex items-center gap-1.5 text-[10px] text-gray-400 bg-[#12151E] border border-[#222634] px-2 py-1 rounded-md">
                                        <span className={`w-1.5 h-1.5 rounded-full ${getCategoryColor(task.category)}`}></span>
                                        {task.category || 'GENERAL'}
                                      </span>
                                      <span className="text-[10px] text-gray-500 font-mono">
                                        {task.start_time ? new Date(task.start_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'No date'}
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </Draggable>
                            ))}
                            {provided.placeholder}
                          </div>
                        )}
                      </Droppable>
                    </div>
                  );
                })}
              </div>
            </DragDropContext>
          </div>
        </div>
      </div>

      <AddEventModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

      {/* MOBILE BOTTOM NAV */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-[#0E1118]/95 backdrop-blur border-t border-[#222634] pb-safe z-50">
        <div className="flex justify-around items-center h-16">
          <Link href="/" className="flex flex-col items-center gap-1 w-full text-gray-500 hover:text-gray-300 transition-colors">
            <LayoutDashboard className="w-5 h-5" /><span className="text-[10px] font-medium">Dashboard</span>
          </Link>
          <Link href="/calendar" className="flex flex-col items-center gap-1 w-full text-gray-500 hover:text-gray-300 transition-colors">
            <CalendarNav className="w-5 h-5" /><span className="text-[10px] font-medium">Calendar</span>
          </Link>
          <Link href="/board" className="flex flex-col items-center gap-1 w-full relative">
            <div className="absolute top-0 w-8 h-1 bg-purple-500 rounded-b-full"></div>
            <KanbanSquare className="w-5 h-5 text-purple-400" />
            <span className="text-[10px] text-purple-400 font-medium">Board</span>
          </Link>
          <Link href="/notes" className="flex flex-col items-center gap-1 w-full text-gray-500 hover:text-gray-300 transition-colors">
            <FileText className="w-5 h-5" /><span className="text-[10px] font-medium">Notes</span>
          </Link>
        </div>
      </div>
    </>
  );
}