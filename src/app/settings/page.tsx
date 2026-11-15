'use client';

import { useState } from 'react';
import { Calendar, RefreshCw, DownloadCloud } from 'lucide-react';
import { syncFromCloud } from '@/lib/sync'; // Import fungsi sync lokal kita

export default function SettingsPage() {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');

  // Fungsi untuk login ke Google (yang tadi sudah berhasil)
  const handleConnect = () => {
    setIsConnecting(true);
    window.location.href = '/api/auth/google';
  };

  // Fungsi BARU: Untuk menarik data dari GCal
  const handleSyncGcal = async () => {
    setIsSyncing(true);
    setSyncMsg('Menarik data dari Google Calendar...');
    
    try {
      // 1. Panggil API backend kita
      const res = await fetch('/api/sync/gcal');
      const data = await res.json();
      
      if (data.success) {
        setSyncMsg(data.message);
        // 2. Kalau sukses di cloud, tarik juga ke database lokal (Dexie)
        await syncFromCloud(); 
      } else {
        setSyncMsg(`Gagal: ${data.error}`);
      }
    } catch (err) {
      setSyncMsg('Terjadi kesalahan jaringan.');
    }
    
    setIsSyncing(false);
  };

  return (
    <main className="min-h-screen bg-gray-950 text-gray-100 p-8 flex items-center justify-center">
      <div className="max-w-md w-full bg-gray-900 border border-gray-800 p-8 rounded-2xl text-center">
        
        <div className="bg-blue-900/30 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
          <Calendar className="w-8 h-8 text-blue-400" />
        </div>
        
        <h1 className="text-2xl font-bold mb-2">Google Calendar Sync</h1>
        <p className="text-gray-400 mb-8 text-sm">
          Hubungkan dan tarik jadwal dari Google Calendar-mu secara otomatis ke Life OS.
        </p>

        {/* TOMBOL 1: Login / Hubungkan */}
        <button
          onClick={handleConnect}
          disabled={isConnecting}
          className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 px-6 py-3 rounded-xl font-semibold transition-all disabled:opacity-50"
        >
          {isConnecting ? <RefreshCw className="w-5 h-5 animate-spin" /> : null}
          {isConnecting ? 'Menghubungkan...' : '1. Hubungkan Google'}
        </button>

        {/* TOMBOL 2: Tarik Data */}
        <button
          onClick={handleSyncGcal}
          disabled={isSyncing}
          className="w-full mt-4 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 px-6 py-3 rounded-xl font-semibold transition-all disabled:opacity-50"
        >
          {isSyncing ? <RefreshCw className="w-5 h-5 animate-spin" /> : <DownloadCloud className="w-5 h-5" />}
          {isSyncing ? 'Menarik Data...' : '2. Tarik Data GCal'}
        </button>

        {/* Pesan Status */}
        {syncMsg && (
          <div className="mt-6 p-3 bg-gray-950 border border-gray-800 rounded-lg text-sm text-blue-300">
            {syncMsg}
          </div>
        )}

      </div>
    </main>
  );
}