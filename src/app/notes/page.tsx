'use client';

import { useState, useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { syncFromCloud, softDeleteItem } from '@/lib/sync';
import { Plus, FileText, Trash2, ChevronLeft } from 'lucide-react';
import RichTextEditor from '@/components/RichTextEditor';
import AppLayout from '@/components/layout/AppLayout';
import { v4 as uuidv4 } from 'uuid';

export default function NotesPage() {
  const [mounted, setMounted] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const notes = useLiveQuery(
    () => db.items.filter((i) => i.type === 'note' && !i.deleted_at).toArray()
  ) || [];

  useEffect(() => {
    setMounted(true);
    syncFromCloud();
  }, []);

  useEffect(() => {
    if (selectedId) {
      const note = notes.find((n) => n.id === selectedId);
      if (note) {
        setTitle(note.title || '');
        setContent(note.content || '');
      }
    } else {
      setTitle('');
      setContent('');
    }
  }, [selectedId, notes]);

  const triggerAutoSave = (newTitle: string, newContent: string) => {
    if (!selectedId) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      await db.items.update(selectedId, {
        title: newTitle,
        content: newContent,
        updated_at: new Date().toISOString(),
        sync_status: 'pending',
      });
      syncFromCloud();
    }, 1000);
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
    if (!confirm('Hapus catatan ini?')) return;
    await softDeleteItem(id);
    if (selectedId === id) setSelectedId(null);
  };

  if (!mounted) return null;

  return (
    <AppLayout>
      <div className="flex h-[calc(100vh-120px)] bg-[#121215] border border-[#27272A] rounded-2xl overflow-hidden shadow-lg">
        {/* Sidebar Notes */}
        <div className={`w-full md:w-[300px] border-r border-[#27272A] flex-col bg-[#121215] shrink-0 ${selectedId ? 'hidden md:flex' : 'flex'}`}>
          <div className="p-5 border-b border-[#27272A] flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Notes</h2>
            <button
              onClick={handleCreateNote}
              className="bg-blue-600 hover:bg-blue-500 p-2 rounded-lg text-white transition-colors shadow-[0_0_10px_rgba(59,130,246,0.3)]"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-1 custom-scrollbar">
            {notes.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center mt-6">Belum ada catatan.</p>
            ) : (
              notes.map((note) => (
                <div
                  key={note.id}
                  onClick={() => setSelectedId(note.id)}
                  className={`p-3 rounded-xl cursor-pointer flex items-start gap-3 group transition-colors ${
                    selectedId === note.id
                      ? 'bg-[#18181C] border border-[#27272A]'
                      : 'hover:bg-[#18181C] border border-transparent'
                  }`}
                >
                  <FileText
                    className={`w-4 h-4 mt-1 shrink-0 transition-colors ${
                      selectedId === note.id ? 'text-blue-400' : 'text-zinc-500'
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <h3
                      className={`text-sm font-semibold truncate transition-colors ${
                        selectedId === note.id ? 'text-white' : 'text-zinc-300'
                      }`}
                    >
                      {note.title || 'Tanpa Judul'}
                    </h3>
                    <p className="text-[10px] text-zinc-500 font-mono mt-1">
                      {new Date(note.updated_at).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    onClick={(e) => handleDeleteNote(note.id, e)}
                    className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-rose-500 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Editor Area */}
        <div className={`flex-1 flex-col bg-[#09090B] min-w-0 ${selectedId ? 'flex' : 'hidden md:flex'}`}>
          {selectedId ? (
            <>
              <header className="h-16 border-b border-[#27272A] flex items-center gap-2 px-4 md:px-6 shrink-0 bg-[#09090B]">
                <button onClick={() => setSelectedId(null)} className="md:hidden p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#18181C]">
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    triggerAutoSave(e.target.value, content);
                  }}
                  placeholder="Judul catatan..."
                  className="bg-transparent text-xl font-bold text-white focus:outline-none w-full max-w-lg placeholder-zinc-600"
                />
              </header>
              <div className="flex-1 overflow-y-auto px-8 py-4 custom-scrollbar">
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
            <div className="flex-1 flex flex-col items-center justify-center text-zinc-600">
              <FileText className="w-16 h-16 mb-4 opacity-20" />
              <p>Pilih catatan di kiri atau buat catatan baru.</p>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}