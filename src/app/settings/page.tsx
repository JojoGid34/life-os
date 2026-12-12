'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Palette, User, Link as LinkIcon, RefreshCw, DownloadCloud, CheckCircle2 } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { syncFromCloud } from '@/lib/sync';

export default function SettingsPage() {
  const router = useRouter();
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');

  const handleSyncGcal = async () => {
    setIsSyncing(true);
    setSyncMsg('Menarik data dari Google Calendar...');
    
    try {
      const res = await fetch('/api/sync/gcal');
      const data = await res.json();
      
      if (data.success) {
        setSyncMsg(data.message);
        await syncFromCloud(); 
      } else {
        setSyncMsg(`Gagal: ${data.error}`);
      }
    } catch (err) {
      setSyncMsg('Terjadi kesalahan jaringan.');
    }
    setIsSyncing(false);
  };

  // Baca tema saat ini saat halaman dibuka
  useEffect(() => {
    const savedAccent = localStorage.getItem('orbit-accent') || 'blue';
    document.documentElement.setAttribute('data-accent', savedAccent);
  }, []);

  // Fungsi untuk ganti tema
  const changeAccent = (color: string) => {
    localStorage.setItem('orbit-accent', color);
    document.documentElement.setAttribute('data-accent', color);
  };

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto">
        <header className="mb-10">
          <h1 className="text-3xl font-bold text-white mb-2 tracking-tight">Theme Settings</h1>
          <p className="text-zinc-400">Sesuaikan tampilan, profil, dan integrasi aplikasimu.</p>
        </header>

        <div className="space-y-6">
          {/* Section 1: Appearance */}
          <section className="bg-[#121215] border border-[#27272A] rounded-2xl p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-6 border-b border-[#27272A] pb-4">
              <Palette className="w-5 h-5 text-blue-400" />
              <h2 className="text-lg font-bold text-white">Appearance</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Tema Warna</label>
                <div className="flex gap-3">
                  <button className="w-10 h-10 rounded-full bg-[#09090B] border-2 border-blue-500 ring-2 ring-blue-500/20" title="Dark Mode (Default)"></button>
                  <button className="w-10 h-10 rounded-full bg-white border-2 border-transparent opacity-50 cursor-not-allowed" title="Light Mode (Coming Soon)"></button>
                </div>
                <p className="text-xs text-zinc-500 mt-2">Saat ini hanya mendukung Dark Mode.</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Warna Aksen</label>
                <div className="flex gap-3">
                  {/* Tombol Biru */}
                  <button 
                    onClick={() => changeAccent('blue')}
                    className="w-8 h-8 rounded-lg border border-zinc-600 hover:scale-110 transition-transform" 
                    style={{ background: 'linear-gradient(to top right, #2563eb, #22d3ee)' }}
                    title="Electric Blue"
                  ></button>
                  
                  {/* Tombol Ungu */}
                  <button 
                    onClick={() => changeAccent('purple')}
                    className="w-8 h-8 rounded-lg border border-zinc-600 hover:scale-110 transition-transform" 
                    style={{ background: 'linear-gradient(to top right, #9333ea, #f472b6)' }}
                    title="Neon Purple"
                  ></button>
                  
                  {/* Tombol Hijau */}
                  <button 
                    onClick={() => changeAccent('emerald')}
                    className="w-8 h-8 rounded-lg border border-zinc-600 hover:scale-110 transition-transform" 
                    style={{ background: 'linear-gradient(to top right, #059669, #2dd4bf)' }}
                    title="Emerald Green"
                  ></button>
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Workspace & Profile */}
          <section className="bg-[#121215] border border-[#27272A] rounded-2xl p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-6 border-b border-[#27272A] pb-4">
              <User className="w-5 h-5 text-blue-400" />
              <h2 className="text-lg font-bold text-white">Workspace</h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Nama Workspace</label>
                <input type="text" defaultValue="Personal Workspace" className="w-full bg-[#18181C] border border-[#27272A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Zona Waktu</label>
                <select className="w-full bg-[#18181C] border border-[#27272A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500">
                  <option value="Asia/Jakarta">WIB (UTC+7)</option>
                  <option value="Asia/Makassar">WITA (UTC+8)</option>
                  <option value="Asia/Jayapura">WIT (UTC+9)</option>
                </select>
              </div>
            </div>
          </section>

          {/* Section 3: Integrations */}
          <section className="bg-[#121215] border border-[#27272A] rounded-2xl p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-6 border-b border-[#27272A] pb-4">
              <LinkIcon className="w-5 h-5 text-blue-400" />
              <h2 className="text-lg font-bold text-white">Integrations</h2>
            </div>
            
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-4 border border-[#27272A] rounded-xl bg-[#18181C]">
              <div>
                <h3 className="text-sm font-bold text-white mb-1">Google Calendar</h3>
                <p className="text-xs text-zinc-400">Sinkronisasi jadwal dan tugas secara dua arah.</p>
              </div>
              <div className="flex items-center gap-3 w-full md:w-auto">
                <button 
                  onClick={() => window.location.href = '/api/auth/google'}
                  className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                >
                  <RefreshCw className="w-4 h-4" /> Hubungkan
                </button>
                <button 
                  onClick={handleSyncGcal}
                  disabled={isSyncing}
                  className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-[#121215] border border-[#27272A] hover:bg-[#27272A] text-zinc-200 px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                >
                  <DownloadCloud className="w-4 h-4" /> {isSyncing ? 'Menarik...' : 'Tarik Data'}
                </button>
              </div>
            </div>
            {syncMsg && (
              <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg text-sm text-blue-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> {syncMsg}
              </div>
            )}
          </section>
        </div>
      </div>
    </AppLayout>
  );
}