'use client';

import { LayoutDashboard, Calendar, KanbanSquare, FileText, Settings, Rocket } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Sidebar() {
  const pathname = usePathname();

  const navItems = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Calendar', href: '/calendar', icon: Calendar },
    { name: 'Kanban Board', href: '/board', icon: KanbanSquare },
    { name: 'Notes', href: '/notes', icon: FileText },
    { name: 'Theme Settings', href: '/settings', icon: Settings },
  ];

  return (
    <aside className="w-[220px] bg-[#121215] border-r border-[#27272A] flex flex-col h-screen shrink-0">
      {/* Logo dengan Blue-Cyan Gradient */}
      <div className="h-20 flex items-center px-6 gap-3">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-400 flex items-center justify-center shadow-[0_0_15px_rgba(59,130,246,0.4)]">
          <Rocket className="w-5 h-5 text-white" />
        </div>
        <span className="text-xl font-bold tracking-tight text-white">orbit</span>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 px-4 py-4 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-blue-600/20 to-cyan-500/20 border border-blue-500/40 text-blue-300 shadow-[0_0_10px_rgba(59,130,246,0.1)]'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#18181C] border border-transparent'
              }`}
            >
              <item.icon className={`w-4 h-4 ${isActive ? 'text-blue-400' : 'text-zinc-500'}`} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-[#27272A]">
        <div className="px-3 py-4 rounded-xl border border-[#27272A] bg-[#18181C]">
          <p className="text-[10px] font-bold text-zinc-500 tracking-wider mb-2 font-mono">PERSONAL WORKSPACE</p>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-mono bg-[#121215] px-2 py-1 rounded-md border border-[#27272A] text-zinc-300">
              WIB (UTC+7)
            </span>
          </div>
          <p className="text-xs text-zinc-500 italic flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center text-[10px] text-white font-bold not-italic">N</span>
            Less noise. More focus.
          </p>
        </div>
      </div>
    </aside>
  );
}