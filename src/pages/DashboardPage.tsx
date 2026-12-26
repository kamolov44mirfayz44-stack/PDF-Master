import React, { useEffect, useState } from 'react';
import {
  User,
  History,
  Star,
  Settings,
  Trash2,
  LogOut,
  Save,
  Loader2,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  fetchUserHistory,
  deleteHistoryRecord,
  updateOwnProfile,
} from '../lib/firestoreService.ts';
import type { HistoryRecord } from '../types/index.ts';
import { PDF_TOOLS, formatBytes } from '../data/tools.ts';
import { ToolCard } from '../components/ToolCard.tsx';

export const DashboardPage: React.FC<{ initialTab?: 'overview' | 'profile' }> = ({
  initialTab = 'overview',
}) => {
  const {
    authReady,
    firebaseUser,
    profile,
    isAdmin,
    plans,
    navigate,
    signOut,
    refreshProfile,
    showToast,
    theme,
    toggleTheme,
  } = useApp();

  const [tab, setTab] = useState<'overview' | 'history' | 'favorites' | 'profile'>(
    initialTab === 'profile' ? 'profile' : 'overview',
  );
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTab(initialTab === 'profile' ? 'profile' : 'overview');
  }, [initialTab]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setPhotoURL(profile.photoURL);
    }
  }, [profile]);

  useEffect(() => {
    if (!firebaseUser) return;
    setLoadingHistory(true);
    fetchUserHistory(firebaseUser.uid, 50)
      .then(setHistory)
      .catch(() => undefined)
      .finally(() => setLoadingHistory(false));
  }, [firebaseUser]);

  if (!authReady) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-violet-600" />
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Foydalanuvchi kabineti
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Tarix, sevimli vositalar va profil sozlamalarini ko‘rish uchun tizimga kiring.
        </p>
        <button
          onClick={() => navigate('/login')}
          className="rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-5 py-2.5 text-sm font-semibold"
        >
          Tizimga kirish
        </button>
      </div>
    );
  }

  const currentPlan = plans.find((p) => p.planId === profile.planId) ?? plans[0];
  const usagePct = Math.min(
    100,
    Math.round((profile.conversionsToday / Math.max(1, currentPlan.dailyLimit)) * 100),
  );
  const favoriteToolDefs = PDF_TOOLS.filter((t) => profile.favoriteTools.includes(t.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOwnProfile(profile.uid, displayName, photoURL);
      await refreshProfile();
      showToast('Profil ma’lumotlari saqlandi.', 'success');
    } catch {
      showToast('Saqlashda xatolik yuz berdi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      await deleteHistoryRecord(id);
      setHistory((prev) => prev.filter((r) => r.id !== id));
      showToast('Yozuv o‘chirildi.', 'success');
    } catch {
      showToast('O‘chirib bo‘lmadi.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-4">
          {profile.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-2xl object-cover border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600 text-white font-display text-xl font-bold">
              {profile.displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
              {profile.displayName}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {profile.email} · {currentPlan.name} tarifi
              {isAdmin ? ' · Administrator' : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 text-xs font-semibold"
            >
              <ShieldCheck className="h-4 w-4" />
              Admin panel
            </button>
          )}
          <button
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-rose-300 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" />
            Chiqish
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 dark:bg-slate-900/80 p-1 mb-8 w-fit max-w-full">
        {[
          { id: 'overview' as const, label: 'Umumiy', icon: User },
          { id: 'history' as const, label: 'Ishlar tarixi', icon: History },
          { id: 'favorites' as const, label: 'Sevimlilar', icon: Star },
          { id: 'profile' as const, label: 'Sozlamalar', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-white dark:bg-[#1A162E] text-violet-700 dark:text-violet-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Bugungi amallar</p>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {profile.conversionsToday} / {currentPlan.dailyLimit}
              </p>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-violet-600"
                  style={{ width: `${usagePct}%` }}
                />
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Jami amallar</p>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {profile.totalConversions}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Qayta ishlangan hajm</p>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {formatBytes(profile.totalBytesProcessed)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Sevimli vositalar</p>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {profile.favoriteTools.length}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              So‘nggi bajarilgan ishlar
            </h2>
            <button
              onClick={() => setTab('history')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:underline"
            >
              Barchasi
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {history.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-10 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                Hali birorta PDF amali bajarilmagan.
              </p>
              <button
                onClick={() => navigate('/tools')}
                className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white"
              >
                Birinchi faylni qayta ishlash
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122]">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Vosita</th>
                    <th className="px-5 py-3 font-semibold">Fayl</th>
                    <th className="px-5 py-3 font-semibold text-right">Hajm</th>
                    <th className="px-5 py-3 font-semibold text-right">Sahifa</th>
                    <th className="px-5 py-3 font-semibold text-right">Sana</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {history.slice(0, 6).map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {row.toolName}
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-400 max-w-[240px] truncate">
                        {row.outputFileName}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatBytes(row.outputSize)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                        {row.pageCount}
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-slate-500 whitespace-nowrap">
                        {row.createdAt ? row.createdAt.toLocaleDateString('uz-UZ') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* History Tab */}
      {tab === 'history' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] overflow-hidden">
          {loadingHistory ? (
            <div className="p-12 flex justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
            </div>
          ) : history.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Tarix bo‘sh.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Vosita</th>
                    <th className="px-5 py-3 font-semibold">Asl fayl</th>
                    <th className="px-5 py-3 font-semibold">Tayyor fayl</th>
                    <th className="px-5 py-3 font-semibold text-right">Asl → Tayyor</th>
                    <th className="px-5 py-3 font-semibold text-right">Sana</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {history.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {row.toolName}
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-400 max-w-[180px] truncate">
                        {row.fileName}
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-400 max-w-[180px] truncate">
                        {row.outputFileName}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-xs whitespace-nowrap text-slate-600 dark:text-slate-400">
                        {formatBytes(row.originalSize)} → {formatBytes(row.outputSize)}
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-slate-500 whitespace-nowrap">
                        {row.createdAt ? row.createdAt.toLocaleString('uz-UZ') : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => void handleDeleteHistory(row.id)}
                          className="rounded p-1.5 text-slate-400 hover:text-rose-600"
                          title="O‘chirish"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Favorites Tab */}
      {tab === 'favorites' && (
        <div>
          {favoriteToolDefs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-12 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Hali sevimli vositalar qo‘shilmagan. Vosita kartasidagi yulduzcha tugmasini bosing.
              </p>
              <button
                onClick={() => navigate('/tools')}
                className="rounded-xl bg-violet-600 px-5 py-2 text-sm font-semibold text-white"
              >
                Vositalarni ko‘rish
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {favoriteToolDefs.map((t) => (
                <ToolCard key={t.id} tool={t} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Profile Settings Tab */}
      {tab === 'profile' && (
        <div className="max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-6 space-y-6">
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Ko‘rinadigan ism
              </span>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Avatar URL (ixtiyoriy)
              </span>
              <input
                type="url"
                value={photoURL}
                onChange={(e) => setPhotoURL(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-5 py-2.5 text-sm font-semibold"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Saqlash
            </button>
          </form>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-5 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Mavzu ko‘rinishi
              </p>
              <p className="text-xs text-slate-500">
                Hozirgi rejim: {theme === 'dark' ? 'Qorong‘i (Dark)' : 'Yorug‘ (Light)'}
              </p>
            </div>
            <button
              onClick={toggleTheme}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
            >
              Almashtirish
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
