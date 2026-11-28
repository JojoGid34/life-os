'use client';

import { useState, useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { syncFromCloud } from '@/lib/sync';
import { Plus, FileText, Trash2, LayoutDashboard, Calendar as CalendarNav, KanbanSquare } from 'lucide-react';
import Link from 'next/link';
import Sidebar from '@/components/layout/Sidebar';
import RichTextEditor from '@/components/RichTextEditor';
import { v4 as uuidv4 } from 'uuid';

export default function NotesPage() {
  const [mounted, setMounted] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  
  // State untuk form
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  
  // Timer untuk auto-save
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Ambil data notes dari Dexie
  const notes = useLiveQuery(() => db.items.filter(i => i.type === 'note').toArray()) || [];

  useEffect(() => {
    setMounted(true);
    syncFromCloud();
  }, []);

  // Set form saat note dipilih
  useEffect(() => {
    if (selectedId) {
      const note = notes.find(n => n.id === selectedId);
      if (note) {
        setTitle(note.title || '');
        setContent(note.content || '');
      }
    } else {
      setTitle('');
      setContent('');
    }
  }, [selectedId, notes]);

  // Fungsi Auto-Save (Debounce)
  const triggerAutoSave = (newTitle: string, newContent: string) => {
    if (!selectedId) return;

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

    saveTimeoutRef.current = setTimeout(async () => {
      await db.items.update(selectedId, {
        title: newTitle,
        content: newContent,
        updated_at: new Date().toISOString(),
        sync_status: 'pending'
      });
      syncFromCloud(); // Sync ke Supabase di background
    }, 1000); // Tunggu 1 detik setelah berhenti ngetik
  };

  const handleCreateNote = async () => {
    const newNote = {
      id: uuidv4(),
      title: 'Catatan Baru',
      content: '',
      type: 'note' as const,
      category: 'GENERAL',
      status: 'Not Started',
      priority: 'Medium',
      is_all_day: false,
      metadata: {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null,
      sync_status: 'pending' as const,
    };
    await db.items.add(newNote);
    setSelectedId(newNote.id);
    syncFromCloud();
  };

  const handleDeleteNote = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Hapus catatan ini?')) {
      await db.items.delete(id);
      if (selectedId === id) setSelectedId(null);
      syncFromCloud();
    }
  };

  if (!mounted) return null;

  return (
    <>
      <div className="hidden lg:flex h-screen overflow-hidden bg-[#0B0D12]">
        <Sidebar />
        
        <div className="flex-1 flex overflow-hidden">
          {/* Panel Kiri: List Notes */}
          <div className="w-[300px] border-r border-[#222634] flex flex-col bg-[#12151E] shrink-0">
            <div className="p-5 border-b border-[#222634] flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Notes</h2>
              <button onClick={handleCreateNote} className="bg-purple-600 hover:bg-purple-500 p-2 rounded-lg text-white transition-colors">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-3 space-y-1 custom-scrollbar">
              {notes.length === 0 ? (
                <p className="text-gray-500 text-sm text-center mt-10">Belum ada catatan.</p>
              ) : (
                notes.map(note => (
                  <div 
                    key={note.id} 
                    onClick={() => setSelectedId(note.id)}
                    className={`p-3 rounded-xl cursor-pointer flex items-start gap-3 group transition-colors ${selectedId === note.id ? 'bg-[#181C26] border border-[#2A3042]' : 'hover:bg-[#181C26] border border-transparent'}`}
                  >
                    <FileText className={`w-4 h-4 mt-1 shrink-0 ${selectedId === note.id ? 'text-purple-400' : 'text-gray-500'}`} />
                    <div className="flex-1 min-w-0">
                      <h3 className={`text-sm font-semibold truncate ${selectedId === note.id ? 'text-white' : 'text-gray-300'}`}>{note.title || 'Tanpa Judul'}</h3>
                      <p className="text-[10px] text-gray-500 font-mono mt-1">
                        {new Date(note.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </p>
                    </div>
                    <button onClick={(e) => handleDeleteNote(note.id, e)} className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-rose-500 transition-all">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Panel Kanan: Editor */}
          <div className="flex-1 flex flex-col bg-[#0B0D12] min-w-0">
            {selectedId ? (
              <>
                <header className="h-16 border-b border-[#222634] flex items-center justify-between px-6 shrink-0 bg-[#0B0D12]">
                  <input 
                    type="text" 
                    value={title}
                    onChange={(e) => { setTitle(e.target.value); triggerAutoSave(e.target.value, content); }}
                    placeholder="Judul catatan..."
                    className="bg-transparent text-xl font-bold text-white focus:outline-none w-full max-w-lg placeholder-gray-600"
                  />
                </header>

                <div className="flex-1 overflow-y-auto px-8 py-4 custom-scrollbar">
                  {/* 👇 EDITOR BARU KITA 👇 */}
                  <RichTextEditor 
                    content={content} 
                    onChange={(newContent) => {
                      setContent(newContent);
                      triggerAutoSave(title, newContent);
                    }} 
                  />
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
                <FileText className="w-16 h-16 mb-4 opacity-20" />
                <p>Pilih catatan di kiri atau buat catatan baru.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MOBILE BOTTOM NAV */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-[#0E1118]/95 backdrop-blur border-t border-[#222634] pb-safe z-50">
        <div className="flex justify-around items-center h-16">
          <Link href="/" className="flex flex-col items-center gap-1 w-full text-gray-500 hover:text-gray-300 transition-colors">
            <LayoutDashboard className="w-5 h-5" /><span className="text-[10px] font-medium">Dashboard</span>
          </Link>
          <Link href="/calendar" className="flex flex-col items-center gap-1 w-full text-gray-500 hover:text-gray-300 transition-colors">
            <CalendarNav className="w-5 h-5" /><span className="text-[10px] font-medium">Calendar</span>
          </Link>
          <Link href="/board" className="flex flex-col items-center gap-1 w-full text-gray-500 hover:text-gray-300 transition-colors">
            <KanbanSquare className="w-5 h-5" /><span className="text-[10px] font-medium">Board</span>
          </Link>
          <Link href="/notes" className="flex flex-col items-center gap-1 w-full relative">
            <div className="absolute top-0 w-8 h-1 bg-purple-500 rounded-b-full"></div>
            <FileText className="w-5 h-5 text-purple-400" />
            <span className="text-[10px] text-purple-400 font-medium">Notes</span>
          </Link>
        </div>
      </div>
    </>
  );
}