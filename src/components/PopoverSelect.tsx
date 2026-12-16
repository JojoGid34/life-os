'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Plus, Search } from 'lucide-react';
import { getPillClass } from '@/lib/field-utils';

type Props = {
  value: string | string[];
  options: string[];
  multi?: boolean;
  statusMode?: boolean;
  placeholder?: string;
  labels?: Record<string, string>;
  compact?: boolean;
  onChange: (val: string | string[]) => void;
  onCreateOption?: (opt: string) => void | Promise<void>;
};

export default function PopoverSelect({
  value,
  options,
  multi = false,
  statusMode = false,
  placeholder = '-',
  labels,
  compact = false,
  onChange,
  onCreateOption,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [coords, setCoords] = useState<{ top: number; left: number; width: number } | null>(null);
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  const selectedArr = Array.isArray(value) ? value : value ? [value] : [];

  const openPopover = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = Math.max(r.width, 240);
    const left = Math.min(r.left, window.innerWidth - width - 8);
    let top = r.bottom + 6;
    if (top + 300 > window.innerHeight) top = Math.max(8, r.top - 306);
    setCoords({ top, left, width });
    setOpen(true);
    setSearch('');
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScroll = () => setOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  const pick = async (opt: string, closeAfter = true) => {
    if (multi) {
      const next = selectedArr.includes(opt)
        ? selectedArr.filter((v) => v !== opt)
        : [...selectedArr, opt];
      onChange(next);
      if (closeAfter) setOpen(false);
    } else {
      onChange(opt);
      setOpen(false);
    }
  };

  const createOption = async () => {
    const trimmed = search.trim();
    if (!trimmed || !onCreateOption) return;
    const exists = options.some((o) => o.toLowerCase() === trimmed.toLowerCase());
    if (!exists) await onCreateOption(trimmed);
    await pick(trimmed);
    setSearch('');
  };

  const filtered = options.filter((o) => o.toLowerCase().includes(search.trim().toLowerCase()));
  const canCreate = search.trim() !== '' && !options.some((o) => o.toLowerCase() === search.trim().toLowerCase());

  return (
    <>
      <div
        ref={triggerRef}
        onClick={openPopover}
        className={`flex items-center gap-1.5 cursor-pointer rounded-md border border-transparent hover:border-[#3A4150] transition-colors ${
          compact ? 'px-2 py-1 bg-[#18181C] border-[#27272A] text-xs min-w-[120px]' : 'px-1.5 py-1 min-h-[30px] w-full'
        }`}
      >
        {selectedArr.length === 0 ? (
          <span className="text-xs text-zinc-500">{placeholder}</span>
        ) : multi ? (
          <div className="flex flex-wrap gap-1">
            {selectedArr.slice(0, 3).map((v) => (
              <span key={v} className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${getPillClass(v, statusMode)}`}>
                {labels?.[v] || v}
              </span>
            ))}
            {selectedArr.length > 3 && (
              <span className="text-[10px] text-zinc-400">+{selectedArr.length - 3}</span>
            )}
          </div>
        ) : (
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border truncate max-w-[180px] ${getPillClass(selectedArr[0], statusMode)}`}>
            {labels?.[selectedArr[0]] || selectedArr[0]}
          </span>
        )}
        <ChevronDown className="w-3 h-3 text-zinc-500 ml-auto shrink-0" />
      </div>

      {open && coords && typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popRef}
            style={{ position: 'fixed', top: coords.top, left: coords.left, width: coords.width, zIndex: 9999 }}
            className="bg-[#18181C] border border-[#2E323F] rounded-xl shadow-2xl overflow-hidden"
          >
            <div className="p-2 border-b border-[#2A2E3A] flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              <input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canCreate) createOption();
                }}
                placeholder="Cari atau buat opsi..."
                className="bg-transparent text-xs text-zinc-200 focus:outline-none w-full placeholder-zinc-500"
              />
            </div>

            <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5 custom-scrollbar">
              {!multi && (
                <button
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded-md text-xs text-zinc-500 hover:bg-[#222633] flex items-center justify-between"
                >
                  <span>-</span>
                  {selectedArr.length === 0 && <Check className="w-3.5 h-3.5 text-blue-400" />}
                </button>
              )}

              {filtered.map((opt) => {
                const selected = selectedArr.includes(opt);
                return (
                  <button
                    key={opt}
                    onClick={() => pick(opt)}
                    className="w-full text-left px-2 py-1.5 rounded-md text-xs hover:bg-[#222633] flex items-center justify-between gap-2"
                  >
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${getPillClass(opt, statusMode)}`}>
                      {labels?.[opt] || opt}
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                  </button>
                );
              })}

              {canCreate && (
                <button
                  onClick={createOption}
                  className="w-full text-left px-2 py-1.5 rounded-md text-xs text-blue-300 hover:bg-blue-500/10 flex items-center gap-2"
                >
                  <Plus className="w-3.5 h-3.5" /> Buat &quot;{search.trim()}&quot;
                </button>
              )}

              {filtered.length === 0 && !canCreate && (
                <p className="text-xs text-zinc-500 px-2 py-2">Tidak ada opsi.</p>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}