/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback } from 'react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LoadingSplash } from './components/LoadingSplash.tsx';
import { LusionCursor } from './components/LusionCursor.tsx';
import { Header } from './components/Header.tsx';
import { Footer } from './components/Footer.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { ToolsPage } from './pages/ToolsPage.tsx';
import { ToolWorkspacePage } from './pages/ToolWorkspacePage.tsx';
import { EditorPage } from './pages/EditorPage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { FaqPage } from './pages/FaqPage.tsx';
import { AuthPage } from './pages/AuthPages.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const AppShell: React.FC = () => {
  const { route, settings, isAdmin, toast, dismissToast, navigate } = useApp();
  const [showSplash, setShowSplash] = useState(true);
  const handleSplashDone = useCallback(() => setShowSplash(false), []);

  const renderPage = () => {
    if (settings.maintenanceMode && !isAdmin && route !== '/admin' && route !== '/login') {
      return (
        <div className="mx-auto max-w-lg px-6 py-24 text-center space-y-4">
          <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            Texnik xizmat ko‘rsatilmoqda
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Platforma qisqa muddatga yangilanmoqda. Tez orada qaytamiz.
          </p>
        </div>
      );
    }

    if (route === '/') return <HomePage />;
    if (route === '/tools') return <ToolsPage />;
    if (route === '/editor') return <EditorPage />;
    if (route === '/about') return <AboutPage />;
    if (route === '/contact') return <ContactPage />;
    if (route === '/faq') return <FaqPage />;
    if (route === '/login') return <AuthPage mode="login" />;
    if (route === '/register') return <AuthPage mode="register" />;
    if (route === '/dashboard') return <DashboardPage initialTab="overview" />;
    if (route === '/profile') return <DashboardPage initialTab="profile" />;
    if (route === '/admin') return <AdminPage />;
    if (route.startsWith('/tools/')) {
      const slug = route.replace('/tools/', '').split('/')[0];
      return <ToolWorkspacePage slug={slug} />;
    }

    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
          404 — Sahifa topilmadi
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Siz qidirgan sahifa mavjud emas.
        </p>
        <button
          onClick={() => navigate('/')}
          className="rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-5 py-2.5 text-sm font-semibold"
        >
          Bosh sahifaga qaytish
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7FC] dark:bg-[#0B0A14] text-slate-900 dark:text-slate-100">
      {showSplash && <LoadingSplash onDone={handleSplashDone} />}
      <LusionCursor />
      <Header />
      <main className="flex-1">{renderPage()}</main>
      {route !== '/editor' && <Footer />}

      {/* Toast notification */}
      {toast && (
        <div
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1A162E] px-4 py-3 shadow-xl flex items-center gap-3 animate-fade-in"
          role="alert"
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
          ) : (
            <Info className="h-5 w-5 text-violet-600 shrink-0" />
          )}
          <p className="text-xs font-medium text-slate-800 dark:text-slate-100 flex-1">
            {toast.message}
          </p>
          <button
            onClick={dismissToast}
            aria-label="Yopish"
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
