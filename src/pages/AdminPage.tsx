import React, { useEffect, useState, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  LayoutDashboard,
  Users,
  Wrench,
  History,
  Megaphone,
  CreditCard,
  Mail,
  Settings,
  ScrollText,
  ShieldAlert,
  Loader2,
  Plus,
  Trash2,
  Save,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { PDF_TOOLS, formatBytes } from '../data/tools.ts';
import type {
  UserProfile,
  HistoryRecord,
  Announcement,
  ContactMessage,
  AuditLog,
  PricingPlan,
  SiteSettings,
} from '../types/index.ts';
import {
  adminFetchAllUsers,
  adminUpdateUser,
  adminFetchAllHistory,
  adminSaveToolConfig,
  adminSavePlan,
  adminFetchAnnouncements,
  adminCreateAnnouncement,
  adminUpdateAnnouncement,
  adminDeleteAnnouncement,
  adminFetchContacts,
  adminUpdateContactStatus,
  adminDeleteContact,
  adminSaveSettings,
  adminFetchAuditLogs,
} from '../lib/firestoreService.ts';

type AdminTab =
  | 'overview'
  | 'users'
  | 'tools'
  | 'history'
  | 'announcements'
  | 'plans'
  | 'contacts'
  | 'settings'
  | 'audit';

export const AdminPage: React.FC = () => {
  const {
    authReady,
    firebaseUser,
    isAdmin,
    navigate,
    toolConfigs,
    plans,
    settings,
    refreshConfigs,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [contacts, setContacts] = useState<ContactMessage[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [userSearch, setUserSearch] = useState('');
  const [newAnn, setNewAnn] = useState({
    title: '',
    body: '',
    type: 'info' as 'info' | 'warning' | 'success',
    active: true,
  });
  const [editPlans, setEditPlans] = useState<PricingPlan[]>(plans);
  const [editSettings, setEditSettings] = useState<Omit<SiteSettings, 'updatedAt'>>({
    siteName: settings.siteName,
    supportEmail: settings.supportEmail,
    maintenanceMode: settings.maintenanceMode,
    allowGuestProcessing: settings.allowGuestProcessing,
    defaultMaxFileSizeMb: settings.defaultMaxFileSizeMb,
    footerNote: settings.footerNote,
  });

  useEffect(() => {
    setEditPlans(plans);
  }, [plans]);

  useEffect(() => {
    setEditSettings({
      siteName: settings.siteName,
      supportEmail: settings.supportEmail,
      maintenanceMode: settings.maintenanceMode,
      allowGuestProcessing: settings.allowGuestProcessing,
      defaultMaxFileSizeMb: settings.defaultMaxFileSizeMb,
      footerNote: settings.footerNote,
    });
  }, [settings]);

  const loadAllAdminData = async () => {
    setLoading(true);
    try {
      const [u, h, a, c, l] = await Promise.all([
        adminFetchAllUsers(),
        adminFetchAllHistory(),
        adminFetchAnnouncements(),
        adminFetchContacts(),
        adminFetchAuditLogs(),
      ]);
      setUsers(u);
      setHistory(h);
      setAnnouncements(a);
      setContacts(c);
      setAuditLogs(l);
    } catch (err) {
      console.error(err);
      showToast('Admin ma’lumotlarini yuklashda xatolik.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAllAdminData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, isAdmin]);

  const chartData = useMemo(() => {
    const counts: Record<string, number> = {};
    history.forEach((h) => {
      counts[h.toolName] = (counts[h.toolName] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, count]) => ({ name: name.slice(0, 14), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7);
  }, [history]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  if (!authReady) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-violet-600" />
      </div>
    );
  }

  if (!firebaseUser || !isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Kirish taqiqlangan
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Admin paneliga (/admin) faqat tasdiqlangan administrator hisobiga kirish ruxsat etilgan.
        </p>
        <button
          onClick={() => navigate('/')}
          className="rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-5 py-2.5 text-sm font-semibold"
        >
          Bosh sahifaga qaytish
        </button>
      </div>
    );
  }

  const totalBytes = history.reduce((sum, h) => sum + h.originalSize, 0);

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Umumiy ko‘rinish', icon: LayoutDashboard },
    { id: 'users', label: 'Foydalanuvchilar', icon: Users },
    { id: 'tools', label: 'Vositalar', icon: Wrench },
    { id: 'history', label: 'Konvertatsiyalar', icon: History },
    { id: 'announcements', label: 'E’lonlar', icon: Megaphone },
    { id: 'plans', label: 'Tariflar', icon: CreditCard },
    { id: 'contacts', label: 'Murojaatlar', icon: Mail },
    { id: 'settings', label: 'Sayt sozlamalari', icon: Settings },
    { id: 'audit', label: 'Audit loglari', icon: ScrollText },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Admin boshqaruv paneli
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {firebaseUser.email} · To‘liq CRUD boshqaruvi
          </p>
        </div>
        <button
          onClick={() => void loadAllAdminData()}
          className="self-start rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131122] px-4 py-2 text-xs font-semibold"
        >
          Yangilash
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-2 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap text-left transition-colors ${
                  tab === item.id
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </aside>

        {/* Main Panel */}
        <section className="lg:col-span-9 min-w-0">
          {loading && (
            <div className="mb-4 flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-600" />
              Ma’lumotlar yangilanmoqda...
            </div>
          )}

          {/* Overview */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Foydalanuvchilar', val: users.length },
                  { label: 'Konvertatsiyalar', val: history.length },
                  { label: 'Murojaatlar', val: contacts.filter((c) => c.status === 'new').length },
                  { label: 'Hajm', val: formatBytes(totalBytes) },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-5"
                  >
                    <p className="text-xs text-slate-500">{k.label}</p>
                    <p className="mt-2 font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                      {k.val}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-6">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
                  Eng ko‘p ishlatilgan vositalar
                </h2>
                {chartData.length === 0 ? (
                  <p className="text-sm text-slate-500 py-8 text-center">
                    Hali konvertatsiya statistikasi yo‘q.
                  </p>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Users CRUD */}
          {tab === 'users' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] overflow-hidden">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800">
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Ism yoki email bo‘yicha qidirish..."
                  className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Foydalanuvchi</th>
                      <th className="px-4 py-3 font-semibold">Tarif</th>
                      <th className="px-4 py-3 font-semibold">Rol</th>
                      <th className="px-4 py-3 font-semibold text-right">Amallar</th>
                      <th className="px-4 py-3 font-semibold text-right">Holat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredUsers.map((u) => (
                      <tr key={u.uid}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900 dark:text-white">{u.displayName}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={u.planId}
                            onChange={async (e) => {
                              const next = e.target.value as 'free' | 'pro' | 'business';
                              await adminUpdateUser(u.uid, { planId: next }, u.email);
                              setUsers((prev) => prev.map((x) => (x.uid === u.uid ? { ...x, planId: next } : x)));
                              showToast('Tarif yangilandi.', 'success');
                            }}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                          >
                            <option value="free">Bepul</option>
                            <option value="pro">Pro</option>
                            <option value="business">Business</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            onChange={async (e) => {
                              const next = e.target.value as 'user' | 'admin';
                              await adminUpdateUser(u.uid, { role: next }, u.email);
                              setUsers((prev) => prev.map((x) => (x.uid === u.uid ? { ...x, role: next } : x)));
                              showToast('Rol yangilandi.', 'success');
                            }}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                          >
                            <option value="user">User</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                          {u.totalConversions}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={async () => {
                              const next = !u.isBlocked;
                              await adminUpdateUser(u.uid, { isBlocked: next }, u.email);
                              setUsers((prev) => prev.map((x) => (x.uid === u.uid ? { ...x, isBlocked: next } : x)));
                              showToast(next ? 'Foydalanuvchi bloklandi.' : 'Blokdan chiqarildi.', 'info');
                            }}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              u.isBlocked
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            }`}
                          >
                            {u.isBlocked ? 'Bloklangan' : 'Faol'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tools Toggle CRUD */}
          {tab === 'tools' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Vosita</th>
                      <th className="px-4 py-3 font-semibold">Kategoriya</th>
                      <th className="px-4 py-3 font-semibold text-center">Faol</th>
                      <th className="px-4 py-3 font-semibold text-center">Pro rejimi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {PDF_TOOLS.map((t) => {
                      const cfg = toolConfigs[t.id];
                      const enabled = cfg ? cfg.enabled : true;
                      const isPro = cfg ? cfg.isProOnly : Boolean(t.isProDefault);
                      return (
                        <tr key={t.id}>
                          <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{t.name}</td>
                          <td className="px-4 py-3 text-xs text-slate-500">{t.categoryLabel}</td>
                          <td className="px-4 py-3 text-center">
                            <input
                              type="checkbox"
                              checked={enabled}
                              onChange={async (e) => {
                                await adminSaveToolConfig(t.id, e.target.checked, isPro, t.categoryLabel);
                                await refreshConfigs();
                                showToast(`${t.name} yangilandi.`, 'success');
                              }}
                              className="h-4 w-4 accent-violet-600 cursor-pointer"
                            />
                          </td>
                          <td className="px-4 py-3 text-center">
                            <input
                              type="checkbox"
                              checked={isPro}
                              onChange={async (e) => {
                                await adminSaveToolConfig(t.id, enabled, e.target.checked, t.categoryLabel);
                                await refreshConfigs();
                                showToast(`${t.name} Pro holati yangilandi.`, 'success');
                              }}
                              className="h-4 w-4 accent-violet-600 cursor-pointer"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Global History */}
          {tab === 'history' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Vosita</th>
                    <th className="px-4 py-3 font-semibold">Fayl</th>
                    <th className="px-4 py-3 font-semibold text-right">Hajm</th>
                    <th className="px-4 py-3 font-semibold text-right">Sana</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{h.toolName}</td>
                      <td className="px-4 py-3 text-xs text-slate-500 max-w-[240px] truncate">{h.outputFileName}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{formatBytes(h.outputSize)}</td>
                      <td className="px-4 py-3 text-right text-xs text-slate-500 whitespace-nowrap">
                        {h.createdAt ? h.createdAt.toLocaleString('uz-UZ') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Announcements CRUD */}
          {tab === 'announcements' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await adminCreateAnnouncement(newAnn);
                  setNewAnn({ title: '', body: '', type: 'info', active: true });
                  await loadAllAdminData();
                  await refreshConfigs();
                  showToast('E’lon yaratildi.', 'success');
                }}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-5 space-y-3"
              >
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Yangi e’lon qo‘shish
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    required
                    value={newAnn.title}
                    onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })}
                    placeholder="Sarlavha"
                    className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                  />
                  <select
                    value={newAnn.type}
                    onChange={(e) => setNewAnn({ ...newAnn, type: e.target.value as 'info' | 'warning' | 'success' })}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                  >
                    <option value="info">Ma’lumot</option>
                    <option value="success">Yangilik</option>
                    <option value="warning">Ogohlantirish</option>
                  </select>
                </div>
                <textarea
                  required
                  rows={2}
                  value={newAnn.body}
                  onChange={(e) => setNewAnn({ ...newAnn, body: e.target.value })}
                  placeholder="E’lon matni..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 text-white px-4 py-2 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  E’lon yaratish
                </button>
              </form>

              <div className="space-y-3">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-5 flex items-start justify-between gap-4"
                  >
                    <div>
                      <p className="font-semibold text-sm text-slate-900 dark:text-white">
                        {a.title}
                        <span className="ml-2 text-xs font-normal text-slate-500">
                          · {a.active ? 'Faol' : 'Yashirilgan'}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{a.body}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={async () => {
                          await adminUpdateAnnouncement(a.id, {
                            title: a.title,
                            body: a.body,
                            type: a.type,
                            active: !a.active,
                          });
                          await loadAllAdminData();
                          await refreshConfigs();
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold"
                      >
                        {a.active ? 'Yashirish' : 'Yoqish'}
                      </button>
                      <button
                        onClick={async () => {
                          await adminDeleteAnnouncement(a.id);
                          await loadAllAdminData();
                          await refreshConfigs();
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Plans CRUD */}
          {tab === 'plans' && (
            <div className="space-y-4">
              {editPlans.map((p, idx) => (
                <div
                  key={p.planId}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {p.name} ({p.planId})
                    </h3>
                    <button
                      onClick={async () => {
                        await adminSavePlan(p);
                        await refreshConfigs();
                        showToast(`${p.name} tarifi saqlandi.`, 'success');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 text-white px-3.5 py-1.5 text-xs font-semibold"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Saqlash
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block text-xs">
                      <span className="text-slate-500">Oylik narx ({p.currency})</span>
                      <input
                        type="number"
                        value={p.monthlyPrice}
                        onChange={(e) => {
                          const next = [...editPlans];
                          next[idx] = { ...p, monthlyPrice: Number(e.target.value) };
                          setEditPlans(next);
                        }}
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="text-slate-500">Kunlik limit</span>
                      <input
                        type="number"
                        value={p.dailyLimit}
                        onChange={(e) => {
                          const next = [...editPlans];
                          next[idx] = { ...p, dailyLimit: Number(e.target.value) };
                          setEditPlans(next);
                        }}
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="text-slate-500">Maksimal fayl (MB)</span>
                      <input
                        type="number"
                        value={p.maxFileSizeMb}
                        onChange={(e) => {
                          const next = [...editPlans];
                          next[idx] = { ...p, maxFileSizeMb: Number(e.target.value) };
                          setEditPlans(next);
                        }}
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Contacts */}
          {tab === 'contacts' && (
            <div className="space-y-3">
              {contacts.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-10 text-center text-sm text-slate-500">
                  Yangi murojaatlar yo‘q.
                </div>
              ) : (
                contacts.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-5 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-slate-900 dark:text-white">{c.subject}</p>
                        <p className="text-xs text-slate-500">
                          {c.name} · {c.email}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={c.status}
                          onChange={async (e) => {
                            const status = e.target.value as 'new' | 'reviewed' | 'resolved';
                            await adminUpdateContactStatus(c.id, status);
                            setContacts((prev) => prev.map((x) => (x.id === c.id ? { ...x, status } : x)));
                            showToast('Holat yangilandi.', 'success');
                          }}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                        >
                          <option value="new">Yangi</option>
                          <option value="reviewed">Ko‘rib chiqilmoqda</option>
                          <option value="resolved">Yakunlandi</option>
                        </select>
                        <button
                          onClick={async () => {
                            await adminDeleteContact(c.id);
                            setContacts((prev) => prev.filter((x) => x.id !== c.id));
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{c.message}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Settings */}
          {tab === 'settings' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await adminSaveSettings(editSettings);
                await refreshConfigs();
                showToast('Sayt sozlamalari saqlandi.', 'success');
              }}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-6 space-y-4 max-w-2xl"
            >
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Sayt nomi</span>
                <input
                  type="text"
                  value={editSettings.siteName}
                  onChange={(e) => setEditSettings({ ...editSettings, siteName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Qo‘llab-quvvatlash email</span>
                <input
                  type="email"
                  value={editSettings.supportEmail}
                  onChange={(e) => setEditSettings({ ...editSettings, supportEmail: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Mehmonlar uchun maks. hajm (MB)</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={editSettings.defaultMaxFileSizeMb}
                  onChange={(e) =>
                    setEditSettings({ ...editSettings, defaultMaxFileSizeMb: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Pastki qism yozuvi</span>
                <input
                  type="text"
                  value={editSettings.footerNote}
                  onChange={(e) => setEditSettings({ ...editSettings, footerNote: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={editSettings.allowGuestProcessing}
                    onChange={(e) =>
                      setEditSettings({ ...editSettings, allowGuestProcessing: e.target.checked })
                    }
                    className="accent-violet-600"
                  />
                  Ro‘yxatdan o‘tmasdan vositalardan foydalanishga ruxsat
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={editSettings.maintenanceMode}
                    onChange={(e) =>
                      setEditSettings({ ...editSettings, maintenanceMode: e.target.checked })
                    }
                    className="accent-violet-600"
                  />
                  Texnik xizmat rejimi
                </label>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-5 py-2.5 text-sm font-semibold"
              >
                <Save className="h-4 w-4" />
                Sozlamalarni saqlash
              </button>
            </form>
          )}

          {/* Audit Logs */}
          {tab === 'audit' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Amal</th>
                    <th className="px-4 py-3 font-semibold">Admin</th>
                    <th className="px-4 py-3 font-semibold">Tafsilot</th>
                    <th className="px-4 py-3 font-semibold text-right">Vaqt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {auditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {l.action}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{l.adminEmail}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 max-w-xs truncate">
                        {l.details}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-500 whitespace-nowrap">
                        {l.createdAt ? l.createdAt.toLocaleString('uz-UZ') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
