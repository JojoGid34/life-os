'use client';

import { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Plus } from 'lucide-react';
import AddEventModal from '@/components/AddEventModal';
import AppLayout from '@/components/layout/AppLayout';

const COLUMNS = [
  { id: 'Not Started', title: 'Not Started', color: 'bg-blue-500' },
  { id: 'In Progress', title: 'In Progress', color: 'bg-amber-500' },
  { id: 'Done', title: 'Done', color: 'bg-emerald-500' },
];

export default function KanbanPage() {
  const [mounted, setMounted] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const items = useLiveQuery(() => db.items.filter(i => i.type === 'task' || !i.start_time).toArray()) || [];

  useEffect(() => { setMounted(true); syncFromCloud(); }, []);

  const onDragEnd = async (result: DropResult) => {
    if (!result.destination || result.destination.droppableId === result.source.droppableId) return;
    await db.items.update(result.draggableId, { status: result.destination.droppableId, updated_at: new Date().toISOString(), sync_status: 'pending' });
    syncFromCloud();
  };

  if (!mounted) return null;

  return (
    <AppLayout>
      <header className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Kanban Board</h1>
          <p className="text-sm text-zinc-400">Drag & drop untuk mengubah status.</p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2 rounded-xl flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(59,130,246,0.3)]"><Plus className="w-4 h-4" /> Add Task</button>
      </header>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-6 h-full items-start overflow-x-auto pb-10 custom-scrollbar">
          {COLUMNS.map((col) => {
            const columnTasks = items.filter((i) => {
              const s = i.status?.toLowerCase() || '';
              if (col.id === 'Not Started') return !s.includes('progress') && !s.includes('done') && !s.includes('selesai');
              if (col.id === 'In Progress') return s.includes('progress');
              if (col.id === 'Done') return s.includes('done') || s.includes('selesai');
              return false;
            });

            return (
              <div key={col.id} className="w-80 shrink-0 flex flex-col bg-[#121215] border border-[#27272A] rounded-2xl max-h-[calc(100vh-160px)] shadow-lg">
                <div className="p-4 border-b border-[#27272A] flex items-center justify-between">
                  <div className="flex items-center gap-2"><div className={`w-2 h-2 rounded-full ${col.color}`}></div><h2 className="text-sm font-semibold text-white">{col.title}</h2><span className="text-xs text-zinc-400 bg-[#18181C] border border-[#27272A] px-2 py-0.5 rounded-md font-mono">{columnTasks.length}</span></div>
                </div>
                <Droppable droppableId={col.id}>
                  {(provided, snapshot) => (
                    <div ref={provided.innerRef} {...provided.droppableProps} className={`flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar transition-colors ${snapshot.isDraggingOver ? 'bg-[#18181C]/50' : ''}`}>
                      {columnTasks.map((task, index) => (
                        <Draggable key={task.id} draggableId={task.id} index={index}>
                          {(provided, snapshot) => (
                            <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps} className={`bg-[#18181C] border rounded-xl p-3.5 cursor-grab active:cursor-grabbing transition-all ${snapshot.isDragging ? 'border-blue-500 shadow-2xl scale-[1.02]' : 'border-[#27272A] hover:border-zinc-600'}`}>
                              <h3 className="text-sm font-semibold text-zinc-200 mb-3 line-clamp-2">{task.title || 'Untitled'}</h3>
                              <span className="text-[10px] text-zinc-400 bg-[#121215] border border-[#27272A] px-2 py-1 rounded-md">{task.category || 'GENERAL'}</span>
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
      <AddEventModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </AppLayout>
  );
}