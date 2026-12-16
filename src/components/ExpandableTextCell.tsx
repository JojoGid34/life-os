'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, X, Save } from 'lucide-react';

export default function ExpandableTextCell({
  value,
  onSave,
  placeholder = '-',
}: {
  value: string;
  onSave: (val: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  const text = value || '';
  const isLong = text.length > 60 || text.includes('\n');

  const openModal = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDraft(value || '');
    setOpen(true);
  };

  return (
    <>
      {text ? (
        <div
          onClick={openModal}
          className="group relative cursor-pointer text-xs text-zinc-300 hover:text-white"
          title="Klik untuk lihat/edit lengkap"
        >
          <div className={isLong ? 'line-clamp-2 whitespace-pre-wrap' : 'whitespace-pre-wrap'}>
            {text}
          </div>
          {isLong && (
            <button
              onClick={openModal}
              className="mt-1 inline-flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300"
            >
              <Maximize2 className="w-2.5 h-2.5" /> Lihat semua
            </button>
          )}
        </div>
      ) : (
        <button onClick={openModal} className="text-xs text-zinc-500 hover:text-zinc-300">
          {placeholder}
        </button>
      )}

      {open && typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4" onClick={() => setOpen(false)}>
            <div
              className="bg-[#121215] border border-[#27272A] rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#27272A]">
                <h3 className="text-sm font-bold text-white">Catatan Lengkap</h3>
                <button onClick={() => setOpen(false)} className="text-zinc-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto custom-scrollbar flex-1">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  className="w-full min-h-[220px] bg-[#18181C] border border-[#27272A] rounded-xl p-4 text-sm text-zinc-200 focus:outline-none focus:border-blue-500 resize-y whitespace-pre-wrap leading-relaxed"
                  placeholder="Tulis catatan..."
                />
              </div>

              <div className="px-5 py-4 border-t border-[#27272A] flex justify-end gap-2">
                <button
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs text-zinc-400 hover:bg-[#18181C]"
                >
                  Batal
                </button>
                <button
                  onClick={() => {
                    onSave(draft);
                    setOpen(false);
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" /> Simpan
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}