'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Palette, User, Link as LinkIcon, RefreshCw, DownloadCloud, CheckCircle2,
  Wifi, WifiOff, LogOut
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { syncFromCloud } from '@/lib/sync';

type AccentPreset = 'blue' | 'purple' | 'emerald';

const PRESETS: { id: AccentPreset; name: string; gradient: string }[] = [
  { id: 'blue', name: 'Electric Blue', gradient: 'linear-gradient(to top right, #2563eb, #22d3ee)' },
  { id: 'purple', name: 'Neon Purple', gradient: 'linear-gradient(to top right, #9333ea, #f472b6)' },
  { id: 'emerald', name: 'Emerald', gradient: 'linear-gradient(to top right, #059669, #2dd4bf)' },
];

function hexToRgb(hex: string) {
  const m = hex.replace('#', '').match(/^([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!m) return null;
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
}

function adjustHex(hex: string, delta: number) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  return (
    '#' +
    [rgb.r, rgb.g, rgb.b]
      .map((v) => clamp(v + delta).toString(16).padStart(2, '0'))
      .join('')
  );
}

function applyAccent(value: string) {
  const root = document.documentElement;
  if (value === 'blue' || value === 'purple' || value === 'emerald') {
    root.setAttribute('data-accent', value);
    root.style.removeProperty('--accent-600');
    root.style.removeProperty('--accent-500');
    root.style.removeProperty('--accent-400');
    root.style.removeProperty('--accent-cyan');
    localStorage.setItem('orbit-accent', value);
    localStorage.removeItem('orbit-accent-custom');
  } else if (/^#[0-9a-fA-F]{6}$/.test(value)) {
    root.setAttribute('data-accent', 'custom');
    root.style.setProperty('--accent-600', adjustHex(value, -20));
    root.style.setProperty('--accent-500', value);
    root.style.setProperty('--accent-400', adjustHex(value, 40));
    root.style.setProperty('--accent-cyan', adjustHex(value, 80));
    localStorage.setItem('orbit-accent', 'custom');
    localStorage.setItem('orbit-accent-custom', value);
  }
}

export default function SettingsPage() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [connected, setConnected] = useState<boolean | null>(null);
  const [connectionSource, setConnectionSource] = useState<string>('');
  const [activePreset, setActivePreset] = useState<string>('blue');
  const [customColor, setCustomColor] = useState<string>('#3b82f6');
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const checkStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', { cache: 'no-store' });
      const data = await res.json();
      setConnected(!!data.connected);
      setConnectionSource(data.source || '');
    } catch {
      setConnected(false);
    }
  }, []);

  useEffect(() => {
    const preset = localStorage.getItem('orbit-accent') || 'blue';
    setActivePreset(preset);
    if (preset === 'custom') {
      const custom = localStorage.getItem('orbit-accent-custom');
      if (custom) setCustomColor(custom);
    }
    checkStatus();
  }, [checkStatus]);

  const handleConnect = () => {
    window.location.href = '/api/auth/google';
  };

  const handleDisconnect = async () => {
    if (!confirm('Putuskan koneksi Google Calendar? Kamu perlu login lagi nanti.')) return;
    setIsDisconnecting(true);
    try {
      await fetch('/api/auth/status', { method: 'DELETE' });
      await checkStatus();
    } catch {}
    setIsDisconnecting(false);
  };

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
    } catch {
      setSyncMsg('Terjadi kesalahan jaringan.');
    }
    setIsSyncing(false);
  };

  const handlePreset = (preset: AccentPreset) => {
    applyAccent(preset);
    setActivePreset(preset);
  };

  const handleCustomColor = (hex: string) => {
    setCustomColor(hex);
    applyAccent(hex);
    setActivePreset('custom');
  };

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto">
        <header className="mb-10">
          <h1 className="text-3xl font-bold text-white mb-2 tracking-tight">Theme Settings</h1>
          <p className="text-zinc-400">Sesuaikan tampilan, profil, dan integrasi aplikasimu.</p>
        </header>

        <div className="space-y-6">
          {/* APPEARANCE */}
          <section className="bg-[#121215] border border-[#27272A] rounded-2xl p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-6 border-b border-[#27272A] pb-4">
              <Palette className="w-5 h-5 text-blue-400" />
              <h2 className="text-lg font-bold text-white">Appearance</h2>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Tema Warna</label>
                <div className="flex gap-3">
                  <button className="w-10 h-10 rounded-full bg-[#09090B] border-2 border-blue-500 ring-2 ring-blue-500/20" title="Dark Mode (Default)"></button>
                  <button className="w-10 h-10 rounded-full bg-white border-2 border-transparent opacity-50 cursor-not-allowed" title="Light Mode (Coming Soon)"></button>
                </div>
                <p className="text-xs text-zinc-500 mt-2">Saat ini hanya mendukung Dark Mode.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-3">Warna Aksen (Preset)</label>
                <div className="flex gap-3 flex-wrap">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => handlePreset(p.id)}
                      className={`relative w-12 h-12 rounded-xl border-2 transition-transform hover:scale-110 ${
                        activePreset === p.id ? 'border-white ring-2 ring-white/30' : 'border-zinc-700'
                      }`}
                      style={{ background: p.gradient }}
                      title={p.name}
                    />
                  ))}
                </div>
                <p className="text-xs text-zinc-500 mt-2">
                  Warna aktif: <span className="font-mono">{activePreset === 'custom' ? customColor : activePreset}</span>
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Custom Color</label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={customColor}
                    onChange={(e) => handleCustomColor(e.target.value)}
                    className="w-14 h-12 rounded-xl border border-[#27272A] cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={customColor}
                    onChange={(e) => {
                      const v = e.target.value;
                      setCustomColor(v);
                      if (/^#[0-9a-fA-F]{6}$/.test(v)) handleCustomColor(v);
                    }}
                    className="flex-1 bg-[#18181C] border border-[#27272A] rounded-xl px-4 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-blue-500"
                    placeholder="#3b82f6"
                  />
                  {activePreset === 'custom' && (
                    <span className="text-[10px] font-mono px-2 py-1 bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded">
                      Aktif
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 mt-2">
                  Warna aksen + glow background akan mengikuti warna custom ini.
                </p>
              </div>
            </div>
          </section>

          {/* WORKSPACE */}
          <section className="bg-[#121215] border border-[#27272A] rounded-2xl p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-6 border-b border-[#27272A] pb-4">
              <User className="w-5 h-5 text-blue-400" />
              <h2 className="text-lg font-bold text-white">Workspace</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Nama Workspace</label>
                <input
                  type="text"
                  defaultValue="Personal Workspace"
                  className="w-full bg-[#18181C] border border-[#27272A] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                />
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

          {/* INTEGRATIONS */}
          <section className="bg-[#121215] border border-[#27272A] rounded-2xl p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-6 border-b border-[#27272A] pb-4">
              <LinkIcon className="w-5 h-5 text-blue-400" />
              <h2 className="text-lg font-bold text-white">Integrations</h2>
            </div>

            <div className="p-4 border border-[#27272A] rounded-xl bg-[#18181C]">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1 flex-wrap">
                    <h3 className="text-sm font-bold text-white">Google Calendar</h3>

                    {connected === null && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-400 border border-zinc-700">
                        Mengecek...
                      </span>
                    )}
                    {connected === true && (
                      <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        <Wifi className="w-3 h-3" /> Connected
                      </span>
                    )}
                    {connected === false && (
                      <span className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30">
                        <WifiOff className="w-3 h-3" /> Not Connected
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-zinc-400">
                    {connected
                      ? 'Sinkronisasi jadwal dan tugas secara dua arah. Token tersimpan aman.'
                      : 'Hubungkan akun Google kamu untuk mulai sinkronisasi jadwal.'}
                  </p>

                  {connected && connectionSource && (
                    <p className="text-[10px] font-mono text-zinc-500 mt-1">
                      Sumber kredensial:{' '}
                      {connectionSource === 'cookie' ? 'Browser ini' : 'Cloud (Supabase)'}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {!connected ? (
                    <button
                      onClick={handleConnect}
                      className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                    >
                      <RefreshCw className="w-4 h-4" /> Hubungkan
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={handleSyncGcal}
                        disabled={isSyncing}
                        className="flex items-center gap-2 bg-[#121215] border border-[#27272A] hover:bg-[#27272A] text-zinc-200 px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                      >
                        <DownloadCloud className="w-4 h-4" />
                        {isSyncing ? 'Menarik...' : 'Tarik Data'}
                      </button>
                      <button
                        onClick={handleDisconnect}
                        disabled={isDisconnecting}
                        className="flex items-center gap-2 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 text-rose-400 px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                      >
                        <LogOut className="w-4 h-4" />
                        {isDisconnecting ? 'Memutus...' : 'Putuskan'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {syncMsg && (
                <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg text-sm text-blue-400 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> {syncMsg}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}