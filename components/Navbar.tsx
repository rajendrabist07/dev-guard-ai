'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Menu,
  LogIn,
  LogOut,
  User,
  Sun,
  Moon,
  BookOpen,
  LayoutDashboard,
  Activity,
} from 'lucide-react';
import { HeaderLockup } from '@/components/brand/BrandLockup';
import { DiffHunkIcon } from '@/components/icons/SecurityIcons';
import GithubIcon from '@/components/icons/GithubIcon';
import { Sheet } from '@/components/ui/Sheet';
import { Popover } from '@/components/ui/Popover';
import { useTheme } from '@/components/ThemeProvider';

interface AuthUser {
  id: string;
  email?: string;
  user_metadata?: {
    avatar_url?: string;
    user_name?: string;
    full_name?: string;
  };
}

export default function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function checkAuth() {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          if (isMounted && data.isAuthenticated && data.user) {
            setUser(data.user);
            setIsAdmin(Boolean(data.isAdmin));
          }
        }
      } catch {
        // Unauthenticated fallback
      } finally {
        if (isMounted) setLoadingAuth(false);
      }
    }
    checkAuth();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/signout', { method: 'POST' });
    } catch {
      // Ignore network errors on signout
    } finally {
      window.location.href = '/login';
    }
  };

  const navLinks: Array<{
    href: string;
    label: string;
    icon: React.ReactNode;
    external?: boolean;
  }> = [
    ...(user
      ? [{ href: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" strokeWidth={1.5} /> }]
      : []),
    ...(isAdmin
      ? [{ href: '/observability', label: 'Telemetry', icon: <Activity className="w-4 h-4" strokeWidth={1.5} /> }]
      : []),
    { href: '/try', label: 'Playground', icon: <DiffHunkIcon size={16} /> },
    { href: '/api/docs', label: 'Docs', icon: <BookOpen className="w-4 h-4" strokeWidth={1.5} />, external: true },
    {
      href: 'https://github.com/rajendrabist07/dev-guard-ai',
      label: 'GitHub',
      icon: <GithubIcon className="w-4 h-4" />,
      external: true,
    },
  ];

  const username =
    user?.user_metadata?.user_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Account';
  const avatarUrl = user?.user_metadata?.avatar_url;

  return (
    <header className="sticky top-0 z-40 h-12 border-b border-[var(--border)] bg-[var(--bg)]">
      <div className="max-w-[1600px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-[4px] text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-2)]"
          >
            <Menu className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
          </button>

          <Link
            href="/"
            className="inline-flex items-center min-h-[44px] rounded-[4px]"
            aria-label="DevGuard home"
          >
            <HeaderLockup />
          </Link>
        </div>

        {/* Desktop Nav (>= 1024px) */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
          {navLinks.map((item) => {
            const isActive = !item.external && (pathname === item.href || pathname.startsWith(`${item.href}/`));
            if (item.external) {
              return (
                <a
                  key={item.href}
                  href={item.href}
                  target={item.href.startsWith('http') ? '_blank' : undefined}
                  rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-[4px] text-[13px] font-medium text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-2)] transition-[background-color,color] duration-[120ms] ease-out"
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
                className={`min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-[4px] text-[13px] font-medium transition-[background-color,color] duration-[120ms] ease-out ${
                  isActive
                    ? 'bg-[var(--surface-2)] text-[var(--text-1)]'
                    : 'text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-2)]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[4px] text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-2)] transition-[background-color,color] duration-[120ms] ease-out"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>

          {!loadingAuth && !user && (
            <Link
              href="/login"
              className="min-h-[44px] px-3.5 inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--text-1)] text-[var(--text-inverse)] text-[13px] font-medium hover:opacity-90 transition-opacity duration-[120ms]"
            >
              <LogIn className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Sign in</span>
            </Link>
          )}

          {!loadingAuth && user && (
            <Popover
              align="right"
              trigger={({ open, toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  aria-expanded={open}
                  aria-label="Account menu"
                  className="min-h-[44px] px-2.5 inline-flex items-center gap-2 rounded-[4px] border border-[var(--border)] bg-[var(--surface-1)] hover:bg-[var(--surface-2)] text-[13px] font-medium text-[var(--text-1)]"
                >
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatarUrl} alt={username ? `${username} avatar` : 'User avatar'} className="w-5 h-5 rounded-[2px]" />
                  ) : (
                    <User className="w-4 h-4 text-[var(--text-2)]" strokeWidth={1.5} aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline truncate max-w-[120px]">{username}</span>
                </button>
              )}
            >
              <div className="px-2.5 py-2 border-b border-[var(--border)]">
                <p className="text-[12px] font-mono text-[var(--text-2)] truncate">{username}</p>
              </div>
              <Link
                href="/dashboard"
                className="min-h-[44px] px-2.5 flex items-center gap-2 rounded-[4px] text-[13px] text-[var(--text-1)] hover:bg-[var(--surface-2)]"
              >
                <LayoutDashboard className="w-4 h-4 text-[var(--text-2)]" strokeWidth={1.5} />
                <span>Dashboard</span>
              </Link>
              {isAdmin && (
                <Link
                  href="/observability"
                  className="min-h-[44px] px-2.5 flex items-center gap-2 rounded-[4px] text-[13px] text-[var(--text-1)] hover:bg-[var(--surface-2)]"
                >
                  <Activity className="w-4 h-4 text-[var(--text-2)]" strokeWidth={1.5} />
                  <span>Telemetry</span>
                </Link>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full min-h-[44px] px-2.5 flex items-center gap-2 rounded-[4px] text-[13px] text-[var(--critical-text)] hover:bg-[var(--critical-bg)] text-left"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.5} />
                <span>Sign out</span>
              </button>
            </Popover>
          )}
        </div>
      </div>

      {/* Mobile Full-Height Navigation Sheet (< 1024px) */}
      <Sheet open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} title="Navigation" side="left">
        <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
          {navLinks.map((item) => {
            const isActive = !item.external && (pathname === item.href || pathname.startsWith(`${item.href}/`));
            if (item.external) {
              return (
                <a
                  key={item.href}
                  href={item.href}
                  target={item.href.startsWith('http') ? '_blank' : undefined}
                  rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] px-3 flex items-center gap-2.5 rounded-[4px] text-[14px] font-medium text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-2)]"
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
                onClick={() => setMobileMenuOpen(false)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] px-3 flex items-center gap-2.5 rounded-[4px] text-[14px] font-medium ${
                  isActive
                    ? 'bg-[var(--surface-2)] text-[var(--text-1)] border border-[var(--border)]'
                    : 'text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-2)]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}

          {!loadingAuth && !user && (
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-3 min-h-[44px] px-3 flex items-center justify-center gap-2 rounded-[4px] bg-[var(--text-1)] text-[var(--text-inverse)] text-[14px] font-medium"
            >
              <LogIn className="w-4 h-4" strokeWidth={1.5} />
              <span>Sign in</span>
            </Link>
          )}

          {!loadingAuth && user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-3 min-h-[44px] px-3 flex items-center gap-2.5 rounded-[4px] text-[14px] font-medium text-[var(--critical-text)] hover:bg-[var(--critical-bg)] text-left"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.5} />
              <span>Sign out</span>
            </button>
          )}
        </nav>
      </Sheet>
    </header>
  );
}
