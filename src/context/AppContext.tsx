import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, signInWithGoogle, signOutUser } from '../lib/firebase.ts';
import {
  ensureUserProfile,
  checkIsAdminUser,
  fetchToolConfigs,
  fetchPlans,
  fetchActiveAnnouncements,
  fetchSiteSettings,
  toggleFavoriteTool,
} from '../lib/firestoreService.ts';
import { DEFAULT_PLANS, DEFAULT_SITE_SETTINGS } from '../data/defaultPlans.ts';
import type {
  UserProfile,
  ToolConfig,
  PricingPlan,
  Announcement,
  SiteSettings,
} from '../types/index.ts';

interface AppContextValue {
  route: string;
  navigate: (path: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  lang: 'uz-lat' | 'uz-cyr';
  setLang: (lang: 'uz-lat' | 'uz-cyr') => void;
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  toggleFavorite: (toolId: string) => Promise<void>;
  toolConfigs: Record<string, ToolConfig>;
  refreshConfigs: () => Promise<void>;
  plans: PricingPlan[];
  announcements: Announcement[];
  settings: SiteSettings;
  pendingFile: File | null;
  setPendingFile: (f: File | null) => void;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readPath(): string {
  const path = window.location.pathname || '/';
  return path === '/' ? '/' : path.replace(/\/+$/, '');
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<string>(readPath);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('pdf-master-theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [lang, setLang] = useState<'uz-lat' | 'uz-cyr'>('uz-lat');

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [toolConfigs, setToolConfigs] = useState<Record<string, ToolConfig>>({});
  const [plans, setPlans] = useState<PricingPlan[]>(DEFAULT_PLANS);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'info') => {
      setToast({ message, type });
    },
    [],
  );

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('pdf-master-theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // SPA navigation
  const navigate = useCallback((path: string) => {
    const target = path.startsWith('/') ? path : `/${path}`;
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(readPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Load public configs once
  const refreshConfigs = useCallback(async () => {
    const [tc, pl, ann, st] = await Promise.all([
      fetchToolConfigs(),
      fetchPlans(),
      fetchActiveAnnouncements(),
      fetchSiteSettings(),
    ]);
    setToolConfigs(tc);
    setPlans(pl);
    setAnnouncements(ann);
    setSettings(st);
  }, []);

  useEffect(() => {
    void refreshConfigs();
  }, [refreshConfigs]);

  const loadProfileForUser = useCallback(async (user: FirebaseUser | null) => {
    if (!user) {
      setProfile(null);
      setIsAdmin(false);
      return;
    }
    try {
      const [p, adminFlag] = await Promise.all([
        ensureUserProfile(user),
        checkIsAdminUser(user),
      ]);
      setProfile(p);
      setIsAdmin(adminFlag);
    } catch (error) {
      console.error('Profilni yuklashda xato:', error);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await loadProfileForUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, [loadProfileForUser]);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await loadProfileForUser(auth.currentUser);
    }
  }, [loadProfileForUser]);

  const signIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      showToast('Hisobingizga muvaffaqiyatli kirdingiz.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Kirish bekor qilindi yoki xatolik yuz berdi.', 'error');
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    await signOutUser();
    setProfile(null);
    setIsAdmin(false);
    showToast('Hisobdan chiqdingiz.', 'info');
    if (route === '/admin' || route === '/dashboard' || route === '/profile') {
      navigate('/');
    }
  }, [navigate, route, showToast]);

  const toggleFavorite = useCallback(
    async (toolId: string) => {
      if (!profile || !firebaseUser) {
        showToast('Sevimlilarga qo‘shish uchun avval tizimga kiring.', 'info');
        return;
      }
      const next = await toggleFavoriteTool(profile.uid, profile.favoriteTools, toolId);
      setProfile({ ...profile, favoriteTools: next });
      showToast(
        next.includes(toolId) ? 'Sevimlilarga qo‘shildi.' : 'Sevimlilardan olib tashlandi.',
        'success',
      );
    },
    [firebaseUser, profile, showToast],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      route,
      navigate,
      theme,
      toggleTheme,
      lang,
      setLang,
      authReady,
      firebaseUser,
      profile,
      isAdmin,
      signIn,
      signOut,
      refreshProfile,
      toggleFavorite,
      toolConfigs,
      refreshConfigs,
      plans,
      announcements,
      settings,
      pendingFile,
      setPendingFile,
      toast,
      showToast,
      dismissToast,
    }),
    [
      route,
      navigate,
      theme,
      toggleTheme,
      lang,
      authReady,
      firebaseUser,
      profile,
      isAdmin,
      signIn,
      signOut,
      refreshProfile,
      toggleFavorite,
      toolConfigs,
      refreshConfigs,
      plans,
      announcements,
      settings,
      pendingFile,
      toast,
      showToast,
      dismissToast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
