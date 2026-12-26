import React, { useState } from 'react';
import {
  Menu,
  X,
  Sun,
  Moon,
  Search,
  User,
  LogOut,
  LayoutDashboard,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { BrandMark } from './BrandMark.tsx';

export const Header: React.FC = () => {
  const {
    route,
    navigate,
    theme,
    toggleTheme,
    firebaseUser,
    profile,
    isAdmin,
    signOut,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Vositalar', path: '/tools' },
    { label: 'Editor', path: '/editor' },
    { label: 'Biz haqimizda', path: '/about' },
    { label: 'Aloqa', path: '/contact' },
  ];

  const handleNav = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 glass-surface">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand mark */}
        <button
          onClick={() => handleNav('/')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left"
        >
          <BrandMark className="h-8 w-8 shrink-0" />
          <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            PDF MASTER
          </span>
        </button>

        {/* Zone 2: Clean single-line nav links */}
        <nav
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          aria-label="Asosiy menyu"
        >
          {navItems.map((item) => {
            const active =
              route === item.path ||
              (item.path === '/tools' && route.startsWith('/tools/'));
            return (
              <button
                key={item.path}
                onClick={() => handleNav(item.path)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-violet-700 dark:text-violet-400 font-semibold'
                    : 'hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-violet-600 dark:bg-violet-400 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => handleNav('/tools')}
            aria-label="Vositalarni qidirish"
            className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
            title="Qidiruv"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Yorug‘ rejim' : 'Qorong‘i rejim'}
            title={theme === 'dark' ? 'Yorug‘ rejim' : 'Qorong‘i rejim'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {firebaseUser ? (
            <div className="hidden sm:flex items-center gap-2">
              <button
                onClick={() => handleNav('/dashboard')}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span className="max-w-[110px] truncate">
                  {profile?.displayName || 'Kabinet'}
                </span>
              </button>
              {isAdmin && (
                <button
                  onClick={() => handleNav('/admin')}
                  title="Admin panel"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-violet-200 dark:border-violet-800/70 text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/50 transition-colors"
                >
                  <ShieldCheck className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <button
              onClick={() => handleNav('/login')}
              className="hidden sm:inline-flex items-center rounded-lg bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Kirish
            </button>
          )}

          <button
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Menyu"
            className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] px-4 py-4 space-y-1 shadow-lg">
          {navItems.map((item) => (
            <button
              key={item.path}
              onClick={() => handleNav(item.path)}
              className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                route === item.path
                  ? 'bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            onClick={() => handleNav('/faq')}
            className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            FAQ
          </button>

          <div className="my-2 border-t border-slate-200 dark:border-slate-800" />

          {firebaseUser ? (
            <div className="space-y-1">
              <button
                onClick={() => handleNav('/dashboard')}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <LayoutDashboard className="h-4 w-4 text-violet-600" />
                Mening kabinetim
              </button>
              <button
                onClick={() => handleNav('/profile')}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <User className="h-4 w-4 text-violet-600" />
                Profil
              </button>
              {isAdmin && (
                <button
                  onClick={() => handleNav('/admin')}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/40"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Admin panel
                </button>
              )}
              <button
                onClick={() => {
                  setMobileOpen(false);
                  void signOut();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <LogOut className="h-4 w-4" />
                Chiqish
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => handleNav('/login')}
                className="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white"
              >
                Kirish
              </button>
              <button
                onClick={() => handleNav('/register')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                Ro‘yxatdan o‘tish
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
