'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, Item } from '@/lib/db';
import { Search, X, Calendar, CheckSquare, FileText, Tag } from 'lucide-react';

export default function SearchPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [detail, setDetail] = useState<Item | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useLiveQuery(() => db.items.filter((i) => !i.deleted_at).toArray()) || [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const inField = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if (!inField && e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault(); setOpen(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault(); setOpen(true);
      }
      if (e.key === 'Escape') { setOpen(false); setDetail(null); }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('orbit:open-search', onOpen as any);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('orbit:open-search', onOpen as any); };
  }, []);

  useEffect(() => {
    if (open) { setTimeout(() => inputRef.current?.focus(), 50); }
    setQuery(''); setActiveIdx(0); setDetail(null);
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 20);
    const tokens = q.split(/\s+/).filter(Boolean);
    const scored = items.map((item) => {
      const hay = [item.title || '', item.category || '', item.status || '', JSON.stringify(item.metadata || {})].join(' ').toLowerCase();
      if (!tokens.every((t) => hay.includes(t))) return null;
      let score = 0;
      if ((item.title || '').toLowerCase().includes(q)) score += 100;
      if ((item.title || '').toLowerCase().startsWith(q)) score += 50;
      score += tokens.length * 10;
      return { item, score };
    }).filter(Boolean) as { item: Item; score: number }[];
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 40).map((s) => s.item);
  }, [items, query]);

  useEffect(() => { setActiveIdx(0); }, [query]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx((i) => Math.min(i + 1, results.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx((i) => Math.max(i - 1, 0)); }
    if (e.key === 'Enter') { e.preventDefault(); const it = results[activeIdx]; if (it) setDetail(it); }
  };

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[9000] bg-black/60 backdrop-blur-sm flex items-start justify-center pt-20 px-4" onClick={() => setOpen(false)}>
      <div className="w-full max-w-2xl bg-[#121215] border border-[#27272A] rounded-2xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-4 py-3 border-b border-[#27272A]">
          <Search className="w-4 h-4 text-zinc-500" />
          <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown}
            placeholder="Cari apa saja — judul, kategori, status, catatan..."
            className="flex-1 bg-transparent text-sm text-zinc-100 focus:outline-none placeholder-zinc-500" />
          <kbd className="text-[10px] font-mono text-zinc-500 bg-[#18181C] border border-[#27272A] px-1.5 py-0.5 rounded">Esc</kbd>
        </div>

        {detail ? (
          <div className="p-5">
            <div className="flex items-start justify-between mb-3">
              <h3 className="text-lg font-bold text-white">{detail.title}</h3>
              <button onClick={() => setDetail(null)} className="text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex flex-wrap gap-2 mb-3">
              <span className="text-[10px] font-mono px-2 py-0.5 bg-blue-500/15 text-blue-300 border border-blue-500/30 rounded-md">{detail.category || 'GENERAL'}</span>
              <span className="text-[10px] font-mono px-2 py-0.5 bg-zinc-800 text-zinc-300 border border-zinc-700 rounded-md">{detail.status || 'Not Started'}</span>
              {detail.start_time && <span className="text-[10px] font-mono px-2 py-0.5 bg-zinc-800 text-zinc-300 border border-zinc-700 rounded-md">{new Date(detail.start_time).toLocaleString('en-US')}</span>}
            </div>
            {detail.metadata && Object.keys(detail.metadata).length > 0 && (
              <div className="space-y-1 text-xs">
                {Object.entries(detail.metadata).map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <span className="text-zinc-500 font-mono min-w-[100px]">{k}:</span>
                    <span className="text-zinc-300 break-words">{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="max-h-[420px] overflow-y-auto custom-scrollbar">
            {results.length === 0 ? (
              <p className="text-sm text-zinc-500 text-center py-10">Tidak ada hasil untuk &quot;{query}&quot;.</p>
            ) : results.map((item, idx) => (
              <button key={item.id} onClick={() => setDetail(item)} onMouseEnter={() => setActiveIdx(idx)}
                className={`w-full text-left px-4 py-2.5 flex items-center gap-3 border-b border-[#1e1e22] transition-colors ${idx === activeIdx ? 'bg-[#1a1a1f]' : ''}`}>
                {item.type === 'note' ? <FileText className="w-4 h-4 text-zinc-500 shrink-0" />
                  : item.type === 'task' ? <CheckSquare className="w-4 h-4 text-amber-400 shrink-0" />
                  : <Calendar className="w-4 h-4 text-blue-400 shrink-0" />}
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-zinc-100 truncate">{item.title || 'Untitled'}</div>
                  <div className="text-[10px] text-zinc-500 font-mono truncate">
                    {item.category} · {item.status || 'Not Started'}{item.start_time ? ` · ${new Date(item.start_time).toLocaleDateString('en-US')}` : ''}
                  </div>
                </div>
                <Tag className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}