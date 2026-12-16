'use client';

import Sidebar from './Sidebar';
import Link from 'next/link';
import { LayoutDashboard, Calendar as CalendarNav, KanbanSquare, FileText } from 'lucide-react';
import { usePathname } from 'next/navigation';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const navItems = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Calendar', href: '/calendar', icon: CalendarNav },
    { name: 'Board', href: '/board', icon: KanbanSquare },
    { name: 'Notes', href: '/notes', icon: FileText },
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-transparent">
      {/* Sidebar Desktop */}
      <div className="hidden lg:block shrink-0">
        <Sidebar />
      </div>
      
      {/* Konten Utama */}
      <main className="flex-1 overflow-y-auto custom-scrollbar relative z-10 pb-20 lg:pb-0">
        <div className="max-w-[2200px] mx-auto p-4 md:p-8">
          {children}
        </div>
      </main>

      {/* Bottom Nav (Mobile Only) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-[#09090B]/90 backdrop-blur-md border-t border-[#27272A] z-50 pb-safe">
        <div className="flex justify-around items-center h-16">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link key={item.name} href={item.href} className={`relative flex w-full flex-col items-center gap-1 ${isActive ? 'text-[#A855F7]' : 'text-zinc-400 hover:text-zinc-200'}`}>
                {isActive && <div className="absolute top-0 h-1 w-8 rounded-b-full bg-[#A855F7]"></div>}
                <item.icon className="w-5 h-5" />
                <span className="text-[10px] font-medium">{item.name}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}