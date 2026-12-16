'use client';

import { useEffect, useState } from 'react';
import { X, Plus, Save } from 'lucide-react';
import { db, type Field } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

type FieldType = Field['type'];

const TYPE_OPTIONS: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'long_text', label: 'Long Text / Notes' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Select' },
  { value: 'multi_select', label: 'Multi-select' },
  { value: 'status', label: 'Status' },
  { value: 'date', label: 'Date' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'url', label: 'URL' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'formula', label: 'Formula' },
];

export default function AddFieldModal({
  isOpen,
  onClose,
  categoryName,
  fieldToEdit,
}: {
  isOpen: boolean;
  onClose: () => void;
  categoryName: string;
  fieldToEdit?: Field | null;
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState<FieldType>('text');
  const [optionsInput, setOptionsInput] = useState('');
  const [formulaType, setFormulaType] = useState<'days_left' | 'grade' | 'custom'>('days_left');
  const [formulaExpression, setFormulaExpression] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (fieldToEdit) {
      setName(fieldToEdit.name === '__status_options' ? 'Status' : fieldToEdit.name);
      setType(fieldToEdit.type);
      setOptionsInput((fieldToEdit.options || []).join(', '));
      setFormulaType(fieldToEdit.formulaType || 'days_left');
      setFormulaExpression(fieldToEdit.formulaExpression || '');
    } else {
      setName('');
      setType('text');
      setOptionsInput('');
      setFormulaType('days_left');
      setFormulaExpression('');
    }
  }, [isOpen, fieldToEdit]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const parsedOptions = ['select', 'multi_select', 'status'].includes(type)
      ? optionsInput.split(',').map((s) => s.trim()).filter(Boolean)
      : [];

    if (fieldToEdit) {
      await db.fields.update(fieldToEdit.id, {
        name: fieldToEdit.name === '__status_options' ? '__status_options' : name.trim(),
        type,
        options: parsedOptions,
        formulaType: type === 'formula' ? formulaType : undefined,
        formulaExpression: type === 'formula' && formulaType === 'custom' ? formulaExpression : undefined,
      });
    } else {
      await db.fields.add({
        id: uuidv4(),
        categoryName,
        name: name.trim(),
        type,
        options: parsedOptions,
        formulaType: type === 'formula' ? formulaType : undefined,
        formulaExpression: type === 'formula' && formulaType === 'custom' ? formulaExpression : undefined,
        created_at: new Date().toISOString(),
      });
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className="bg-[#121215] border border-[#27272A] rounded-2xl w-full max-w-md p-6 shadow-2xl max-h-[90vh] overflow-y-auto custom-scrollbar">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-white">
            {fieldToEdit ? 'Edit Kolom' : 'Tambah Kolom Baru'}
          </h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-500 mb-1.5 font-mono">NAMA KOLOM</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={fieldToEdit?.name === '__status_options'}
              placeholder="Misal: Priority Level"
              className="w-full bg-[#18181C] border border-[#27272A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 disabled:opacity-60"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-500 mb-1.5 font-mono">TIPE DATA</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as FieldType)}
              className="w-full bg-[#18181C] border border-[#27272A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
            >
              {TYPE_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          {['select', 'multi_select', 'status'].includes(type) && (
            <div>
              <label className="block text-xs font-bold text-zinc-500 mb-1.5 font-mono">
                PILIHAN (PISAHKAN DENGAN KOMA)
              </label>
              <input
                type="text"
                value={optionsInput}
                onChange={(e) => setOptionsInput(e.target.value)}
                placeholder="High, Mid, Low"
                className="w-full bg-[#18181C] border border-[#27272A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          )}

          {type === 'formula' && (
            <>
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1.5 font-mono">JENIS FORMULA</label>
                <select
                  value={formulaType}
                  onChange={(e) => setFormulaType(e.target.value as any)}
                  className="w-full bg-[#18181C] border border-[#27272A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="days_left">Days Left (dari Date)</option>
                  <option value="grade">Grade (dari Score/Nilai)</option>
                  <option value="custom">Custom Expression</option>
                </select>
              </div>

              {formulaType === 'custom' && (
                <div>
                  <label className="block text-xs font-bold text-zinc-500 mb-1.5 font-mono">
                    EXPRESSION (pakai nama field dalam kurung kurawal)
                  </label>
                  <input
                    type="text"
                    value={formulaExpression}
                    onChange={(e) => setFormulaExpression(e.target.value)}
                    placeholder="contoh: {Score} * 0.5 + 10"
                    className="w-full bg-[#18181C] border border-[#27272A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
                  />
                  <p className="text-[10px] text-zinc-500 mt-1">
                    Mendukung `daysLeft({`Date`})`, `grade({`Score`})`, dan operasi + - * /.
                  </p>
                </div>
              )}
            </>
          )}

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2.5 rounded-xl flex items-center justify-center gap-2 transition-colors"
          >
            {fieldToEdit ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {fieldToEdit ? 'Simpan Perubahan' : 'Simpan Kolom'}
          </button>
        </form>
      </div>
    </div>
  );
}