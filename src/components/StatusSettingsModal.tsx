'use client';

import { useEffect, useState } from 'react';
import { X, Plus, Trash2, Save } from 'lucide-react';
import { STATUS_DEFAULT_COLORS } from '@/lib/field-utils';

export default function StatusSettingsModal({
  isOpen, onClose, options, colorMap, onSave,
}: {
  isOpen: boolean;
  onClose: () => void;
  options: string[];
  colorMap: Record<string, string>;
  onSave: (options: string[], colors: Record<string, string>) => Promise<void> | void;
}) {
  const [labels, setLabels] = useState<string[]>([]);
  const [colors, setColors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLabels([...options]);
      const cm: Record<string, string> = {};
      options.forEach((o) => { cm[o] = colorMap[o] || STATUS_DEFAULT_COLORS[o] || '#3B82F6'; });
      setColors(cm);
    }
  }, [isOpen, options, colorMap]);

  if (!isOpen) return null;

  const renameLabel = (idx: number, newLabel: string) => {
    setLabels((arr) => arr.map((l, i) => (i === idx ? newLabel : l)));
  };

  const addLabel = () => setLabels((arr) => [...arr, `New ${arr.length + 1}`]);

  const removeLabel = (idx: number) => {
    const old = labels[idx];
    setLabels((arr) => arr.filter((_, i) => i !== idx));
    setColors((c) => { const n = { ...c }; delete n[old]; return n; });
  };

  const setColor = (label: string, color: string) => {
    setColors((c) => ({ ...c, [label]: color }));
  };

  const handleSave = async () => {
    setSaving(true);
    const unique: string[] = [];
    for (const l of labels) {
      const t = l.trim();
      if (t && !unique.includes(t)) unique.push(t);
    }
    const cm: Record<string, string> = {};
    unique.forEach((u) => { cm[u] = colors[u] || STATUS_DEFAULT_COLORS[u] || '#3B82F6'; });
    await onSave(unique, cm);
    setSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className="bg-[#121215] border border-[#27272A] rounded-2xl w-full max-w-md p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Atur Label Status</h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>

        <div className="space-y-2 max-h-[360px] overflow-y-auto custom-scrollbar pr-1">
          {labels.map((label, idx) => (
            <div key={idx} className="flex items-center gap-2 bg-[#18181C] border border-[#27272A] rounded-xl p-2">
              <input
                type="color"
                value={colors[label] || '#3B82F6'}
                onChange={(e) => setColor(label, e.target.value)}
                className="w-8 h-8 rounded-md bg-transparent border border-[#27272A] cursor-pointer"
              />
              <input
                value={label}
                onChange={(e) => renameLabel(idx, e.target.value)}
                className="flex-1 bg-transparent text-sm text-zinc-100 focus:outline-none"
              />
              <button onClick={() => removeLabel(idx)} className="text-zinc-500 hover:text-rose-500 p-1">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            onClick={addLabel}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-dashed border-[#3A4150] text-zinc-400 hover:text-white text-xs"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah label
          </button>
        </div>

        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs text-zinc-400 hover:bg-[#18181C]">Batal</button>
          <button
            onClick={handleSave} disabled={saving}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  );
}