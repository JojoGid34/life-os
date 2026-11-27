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
    <aside className="w-[220px] bg-[#12151E] border-r border-[#222634] flex flex-col h-screen shrink-0">
      {/* Logo */}
      <div className="h-20 flex items-center px-6 gap-3">
        <div className="w-8 h-8 rounded-xl bg-purple-600 flex items-center justify-center shadow-[0_0_15px_rgba(168,85,247,0.4)]">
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
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-purple-500/15 border border-purple-500/40 text-purple-300'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-[#181C26] border border-transparent'
              }`}
            >
              <item.icon className={`w-4 h-4 ${isActive ? 'text-purple-400' : 'text-gray-500'}`} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-[#222634]">
        <div className="px-3 py-4 rounded-xl border border-[#262B3A] bg-[#181C26]">
          <p className="text-[10px] font-bold text-gray-500 tracking-wider mb-2">PERSONAL WORKSPACE</p>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-mono bg-[#12151E] px-2 py-1 rounded-md border border-[#222634] text-gray-300">
              WIB (UTC+7)
            </span>
          </div>
          <p className="text-xs text-gray-500 italic">Less noise. More focus.</p>
        </div>
      </div>
    </aside>
  );
}