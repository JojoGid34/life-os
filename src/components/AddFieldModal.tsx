'use client';

import { useState } from 'react';
import { X, Plus } from 'lucide-react';
import { db } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export default function AddFieldModal({ isOpen, onClose, categoryName }: { isOpen: boolean; onClose: () => void; categoryName: string }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<'text' | 'number' | 'select' | 'multi_select' | 'date'>('text');
  const [optionsInput, setOptionsInput] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    // Ubah input teks "Tinggi, Sedang, Rendah" menjadi array ["Tinggi", "Sedang", "Rendah"]
    const parsedOptions = (type === 'select' || type === 'multi_select') 
      ? optionsInput.split(',').map(s => s.trim()).filter(s => s !== '')
      : [];

    await db.fields.add({
      id: uuidv4(),
      categoryName: categoryName,
      name: name,
      type: type,
      options: parsedOptions,
      created_at: new Date().toISOString()
    });

    setName('');
    setType('text');
    setOptionsInput('');
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className="bg-[#12151E] border border-[#222634] rounded-2xl w-full max-w-sm p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-white">Tambah Kolom Baru</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 font-mono">NAMA KOLOM</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Misal: Prioritas"
              className="w-full bg-[#181C26] border border-[#262B3A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5 font-mono">TIPE DATA</label>
            <select 
              value={type}
              onChange={(e) => setType(e.target.value as any)}
              className="w-full bg-[#181C26] border border-[#262B3A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
            >
              <option value="text">Text (Teks Biasa)</option>
              <option value="number">Number (Angka)</option>
              <option value="select">Select (Pilih Satu)</option>
              <option value="multi_select">Multi-Select (Pilih Banyak)</option>
              <option value="date">Date (Tanggal)</option>
            </select>
          </div>

          {/* Input untuk Pilihan (Hanya muncul jika tipe Select/Multi-Select) */}
          {(type === 'select' || type === 'multi_select') && (
            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1.5 font-mono">PILIHAN (PISAHKAN DENGAN KOMA)</label>
              <input 
                type="text" 
                value={optionsInput}
                onChange={(e) => setOptionsInput(e.target.value)}
                placeholder="Tinggi, Sedang, Rendah"
                className="w-full bg-[#181C26] border border-[#262B3A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500"
              />
            </div>
          )}

          <button type="submit" className="w-full bg-purple-600 hover:bg-purple-500 text-white font-semibold py-2.5 rounded-xl flex items-center justify-center gap-2 transition-colors">
            <Plus className="w-4 h-4" /> Simpan Kolom
          </button>
        </form>
      </div>
    </div>
  );
}