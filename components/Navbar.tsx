'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Activity,
  Menu,
  X,
  LogIn,
  LogOut,
  User,
  Terminal,
  BookOpen,
} from 'lucide-react';
import { BrandMark } from '@/components/BrandMark';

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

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
    function handleClickOutside(event: MouseEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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

  const navLinks = [
    ...(user ? [{ href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }] : []),
    ...(isAdmin ? [{ href: '/observability', label: 'Telemetry', icon: Activity }] : []),
    { href: '/try', label: 'Workbench', icon: Terminal },
    { href: '/api/docs', label: 'API Docs', icon: BookOpen, external: true },
  ];

  const username =
    user?.user_metadata?.user_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'User';
  const avatarUrl = user?.user_metadata?.avatar_url;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-[#09090b]/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link
          href="/"
          className="flex items-center space-x-3 shrink-0 min-h-[44px] py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-lg"
        >
          <BrandMark size={34} />
          <div className="flex flex-col">
            <span className="font-bold text-base text-zinc-50 tracking-tight whitespace-nowrap">
              DevGuard <span className="text-indigo-400">AI</span>
            </span>
            <span className="text-xs text-zinc-400 font-mono whitespace-nowrap hidden sm:block">
              PR Security Agent
            </span>
          </div>
        </Link>

        {/* Desktop Navigation Links */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center space-x-1 lg:space-x-2 shrink-0">
          {navLinks.map(({ href, label, icon: Icon, external }) => {
            const isActive = pathname === href;
            const classes = `flex items-center space-x-2 px-3 py-2 min-h-[44px] rounded-lg text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
              isActive
                ? 'text-indigo-300 bg-indigo-500/15'
                : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`;
            if (external) {
              return (
                <a key={href} href={href} className={classes}>
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </a>
              );
            }
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={classes}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Session / Sign In (Desktop) */}
        <div className="hidden md:flex items-center shrink-0 pl-3 border-l border-white/[0.08]">
          {!loadingAuth && (
            <>
              {user ? (
                <div className="relative" ref={profileMenuRef}>
                  <button
                    type="button"
                    onClick={() => setProfileOpen((prev) => !prev)}
                    className="flex items-center space-x-2 p-1.5 rounded-lg hover:bg-white/[0.06] min-h-[44px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                    aria-expanded={profileOpen}
                    aria-haspopup="true"
                    aria-label="User account menu"
                  >
                    {avatarUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={avatarUrl}
                        alt=""
                        className="w-7 h-7 rounded-full border border-white/[0.12] object-cover"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-[#18181c] border border-white/[0.12] flex items-center justify-center text-zinc-300">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                    <span className="text-sm font-medium text-zinc-200 max-w-[120px] truncate whitespace-nowrap">
                      {username}
                    </span>
                  </button>

                  {profileOpen && (
                    <div
                      role="menu"
                      aria-orientation="vertical"
                      className="absolute right-0 mt-2 w-56 rounded-xl bg-[#111114] border border-white/[0.12] shadow-2xl py-1 z-50"
                    >
                      <div className="px-4 py-2 border-b border-white/[0.08]">
                        <p className="text-xs text-zinc-400">Signed in as</p>
                        <p className="text-sm font-semibold text-white truncate">{username}</p>
                      </div>
                      <Link
                        href="/dashboard"
                        role="menuitem"
                        className="flex items-center space-x-2 px-4 py-2.5 text-sm text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors"
                        onClick={() => setProfileOpen(false)}
                      >
                        <LayoutDashboard className="w-4 h-4" />
                        <span>Dashboard</span>
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleSignOut}
                        className="w-full text-left flex items-center space-x-2 px-4 py-2.5 text-sm text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  href="/login"
                  className="flex items-center space-x-1.5 px-4 py-2 min-h-[44px] rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                >
                  <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sign in</span>
                </Link>
              )}
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <div className="flex md:hidden items-center space-x-2 shrink-0">
          {!user && !loadingAuth && (
            <Link
              href="/login"
              className="flex items-center px-3 py-1.5 min-h-[44px] rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs whitespace-nowrap"
            >
              Sign in
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center p-2 min-h-[44px] min-w-[44px] rounded-lg text-zinc-300 hover:text-white hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div id="mobile-menu" className="md:hidden border-t border-white/[0.08] bg-[#09090b] px-4 pt-3 pb-6 space-y-3">
          <nav aria-label="Mobile navigation" className="space-y-1">
            {navLinks.map(({ href, label, icon: Icon, external }) => {
              const isActive = pathname === href;
              const cls = `flex items-center space-x-3 px-3 py-3 min-h-[44px] rounded-lg text-base font-medium transition-colors ${
                isActive
                  ? 'text-indigo-300 bg-indigo-500/15'
                  : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
              }`;
              if (external) {
                return (
                  <a key={href} href={href} className={cls}>
                    <Icon className="w-5 h-5" aria-hidden="true" />
                    <span>{label}</span>
                  </a>
                );
              }
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cls}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          {user && (
            <div className="pt-4 border-t border-white/[0.08] space-y-2">
              <div className="flex items-center space-x-3 px-3 py-2">
                <div className="w-8 h-8 rounded-full bg-[#18181c] border border-white/[0.12] flex items-center justify-center text-zinc-300">
                  <User className="w-4 h-4" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-white">{username}</span>
                  <span className="text-xs text-zinc-400">Signed in</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center space-x-2 px-3 py-3 min-h-[44px] rounded-lg text-sm text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
