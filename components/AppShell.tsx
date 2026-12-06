'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Navbar from '@/components/Navbar';
import { LayoutDashboard, Activity, BookOpen, ShieldCheck } from 'lucide-react';
import { DiffHunkIcon } from '@/components/icons/SecurityIcons';

export function AppShell({
  children,
  maxWidth = '1440',
  showSidebar = true,
}: {
  children: React.ReactNode;
  maxWidth?: '1440' | '1600';
  showSidebar?: boolean;
}) {
  const pathname = usePathname();
  const maxWidthClass = maxWidth === '1600' ? 'max-w-[1600px]' : 'max-w-[1440px]';

  const sidebarItems = [
    { href: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" strokeWidth={1.5} /> },
    { href: '/try', label: 'Playground', icon: <DiffHunkIcon size={16} /> },
    { href: '/observability', label: 'Telemetry', icon: <Activity className="w-4 h-4" strokeWidth={1.5} /> },
    { href: '/security', label: 'Security', icon: <ShieldCheck className="w-4 h-4" strokeWidth={1.5} /> },
    { href: '/api/docs', label: 'API Docs', icon: <BookOpen className="w-4 h-4" strokeWidth={1.5} />, external: true },
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text-1)]">
      <Navbar />

      <div className="flex-1 flex">
        {showSidebar && (
          <aside
            aria-label="Workspace sidebar"
            className="hidden lg:flex lg:flex-col lg:w-56 shrink-0 border-r border-[var(--border)] bg-[var(--surface-1)] p-3 gap-1"
          >
            {sidebarItems.map((item) => {
              const isActive = !item.external && (pathname === item.href || pathname.startsWith(`${item.href}/`));
              if (item.external) {
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    className="min-h-[44px] px-3 flex items-center gap-2.5 rounded-[4px] text-[13px] font-medium text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-2)] transition-[background-color,color] duration-[120ms] ease-out"
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </a>
                );
              }
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[44px] px-3 flex items-center gap-2.5 rounded-[4px] text-[13px] font-medium transition-[background-color,color] duration-[120ms] ease-out ${
                    isActive
                      ? 'bg-[var(--surface-2)] text-[var(--text-1)] border border-[var(--border-strong)]'
                      : 'text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-2)]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </aside>
        )}

        <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 outline-none">
          <div className={`${maxWidthClass} mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8`}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
