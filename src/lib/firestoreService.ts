import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
  increment,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  db,
  auth,
  ADMIN_EMAIL,
  OperationType,
  handleFirestoreError,
} from './firebase.ts';
import type {
  UserProfile,
  HistoryRecord,
  ToolConfig,
  PricingPlan,
  Announcement,
  ContactMessage,
  SiteSettings,
  AuditLog,
} from '../types/index.ts';
import { DEFAULT_PLANS, DEFAULT_SITE_SETTINGS } from '../data/defaultPlans.ts';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function clamp(str: string, max: number): string {
  return str.trim().slice(0, max);
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export function isVerifiedAdminEmail(email?: string | null, emailVerified?: boolean): boolean {
  return Boolean(emailVerified && email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase());
}

export async function checkIsAdminUser(user: FirebaseUser | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (isVerifiedAdminEmail(user.email, user.emailVerified)) return true;
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function ensureUserProfile(fbUser: FirebaseUser): Promise<UserProfile> {
  const userRef = doc(db, 'users', fbUser.uid);
  const path = `users/${fbUser.uid}`;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid ?? fbUser.uid),
        displayName: String(data.displayName ?? fbUser.displayName ?? 'Foydalanuvchi'),
        email: String(data.email ?? fbUser.email ?? ''),
        photoURL: String(data.photoURL ?? fbUser.photoURL ?? ''),
        role: data.role === 'admin' ? 'admin' : 'user',
        planId: data.planId === 'pro' || data.planId === 'business' ? data.planId : 'free',
        favoriteTools: Array.isArray(data.favoriteTools) ? data.favoriteTools.slice(0, 30) : [],
        conversionsToday:
          data.lastConversionDate === todayKey() ? Number(data.conversionsToday ?? 0) : 0,
        lastConversionDate: String(data.lastConversionDate ?? todayKey()),
        totalConversions: Number(data.totalConversions ?? 0),
        totalBytesProcessed: Number(data.totalBytesProcessed ?? 0),
        isBlocked: Boolean(data.isBlocked),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    }

    const role: 'user' | 'admin' = isVerifiedAdminEmail(fbUser.email, fbUser.emailVerified)
      ? 'admin'
      : 'user';

    const payload = {
      uid: fbUser.uid,
      displayName: clamp(fbUser.displayName || fbUser.email?.split('@')[0] || 'Foydalanuvchi', 120),
      email: clamp(fbUser.email || '', 180),
      photoURL: clamp(fbUser.photoURL || '', 500),
      role,
      planId: 'free' as const,
      favoriteTools: [] as string[],
      conversionsToday: 0,
      lastConversionDate: todayKey(),
      totalConversions: 0,
      totalBytesProcessed: 0,
      isBlocked: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, payload);

    return {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  displayName: string,
  photoURL: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clamp(displayName || 'Foydalanuvchi', 120),
      photoURL: clamp(photoURL || '', 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleFavoriteTool(
  uid: string,
  currentFavorites: string[],
  toolId: string,
): Promise<string[]> {
  const next = currentFavorites.includes(toolId)
    ? currentFavorites.filter((id) => id !== toolId)
    : [...currentFavorites, toolId].slice(0, 30);

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      favoriteTools: next,
      updatedAt: serverTimestamp(),
    });
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordHistoryEntry(params: {
  toolId: string;
  toolName: string;
  fileName: string;
  outputFileName: string;
  originalSize: number;
  outputSize: number;
  pageCount: number;
  status: 'completed' | 'failed';
  currentDateKey?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const historyPath = 'history';
  try {
    await addDoc(collection(db, historyPath), {
      userId: user.uid,
      toolId: sanitizeId(params.toolId),
      toolName: clamp(params.toolName, 120),
      fileName: clamp(params.fileName || 'hujjat.pdf', 220),
      outputFileName: clamp(params.outputFileName || 'natija.pdf', 220),
      originalSize: Math.max(0, Math.round(params.originalSize)),
      outputSize: Math.max(0, Math.round(params.outputSize)),
      pageCount: Math.max(0, Math.min(50000, Math.round(params.pageCount))),
      status: params.status,
      createdAt: serverTimestamp(),
    });

    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      const today = todayKey();
      const isSameDay = data.lastConversionDate === today;
      await updateDoc(userRef, {
        conversionsToday: isSameDay ? Number(data.conversionsToday ?? 0) + 1 : 1,
        lastConversionDate: today,
        totalConversions: increment(1),
        totalBytesProcessed: increment(Math.max(0, Math.round(params.originalSize))),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, historyPath);
  }
}

export async function fetchUserHistory(uid: string, maxRows = 50): Promise<HistoryRecord[]> {
  const path = 'history';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(maxRows),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapHistoryDoc(d.id, d.data()));
  } catch (error) {
    // Fallback without orderBy if composite index isn't ready yet
    try {
      const fallbackQ = query(
        collection(db, path),
        where('userId', '==', uid),
        limit(maxRows),
      );
      const snap = await getDocs(fallbackQ);
      return snap.docs
        .map((d) => mapHistoryDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
  }
}

export async function deleteHistoryRecord(recordId: string): Promise<void> {
  const path = `history/${recordId}`;
  try {
    await deleteDoc(doc(db, 'history', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapHistoryDoc(id: string, data: Record<string, unknown>): HistoryRecord {
  return {
    id,
    userId: String(data.userId ?? ''),
    toolId: String(data.toolId ?? ''),
    toolName: String(data.toolName ?? ''),
    fileName: String(data.fileName ?? ''),
    outputFileName: String(data.outputFileName ?? ''),
    originalSize: Number(data.originalSize ?? 0),
    outputSize: Number(data.outputSize ?? 0),
    pageCount: Number(data.pageCount ?? 0),
    status: data.status === 'failed' ? 'failed' : 'completed',
    createdAt: toDate(data.createdAt),
  };
}

// Public config loaders (gracefully fall back to defaults if empty)
export async function fetchToolConfigs(): Promise<Record<string, ToolConfig>> {
  const path = 'tools';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    const map: Record<string, ToolConfig> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      map[d.id] = {
        toolId: String(data.toolId ?? d.id),
        enabled: data.enabled !== false,
        isProOnly: Boolean(data.isProOnly),
        category: String(data.category ?? ''),
        updatedAt: toDate(data.updatedAt),
      };
    });
    return map;
  } catch {
    return {};
  }
}

export async function fetchPlans(): Promise<PricingPlan[]> {
  const path = 'plans';
  try {
    const snap = await getDocs(query(collection(db, path), limit(10)));
    if (snap.empty) return DEFAULT_PLANS;
    const order = { free: 0, pro: 1, business: 2 };
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          planId: (data.planId === 'pro' || data.planId === 'business'
            ? data.planId
            : 'free') as PricingPlan['planId'],
          name: String(data.name ?? ''),
          tagline: String(data.tagline ?? ''),
          monthlyPrice: Number(data.monthlyPrice ?? 0),
          currency: String(data.currency ?? 'so‘m'),
          maxFileSizeMb: Number(data.maxFileSizeMb ?? 20),
          dailyLimit: Number(data.dailyLimit ?? 10),
          features: Array.isArray(data.features) ? data.features.map(String).slice(0, 12) : [],
          isActive: data.isActive !== false,
          updatedAt: toDate(data.updatedAt),
        };
      })
      .sort((a, b) => order[a.planId] - order[b.planId]);
  } catch {
    return DEFAULT_PLANS;
  }
}

export async function fetchActiveAnnouncements(): Promise<Announcement[]> {
  const path = 'announcements';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(5));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapAnnouncementDoc(d.id, d.data()));
  } catch {
    return [];
  }
}

function mapAnnouncementDoc(id: string, data: Record<string, unknown>): Announcement {
  return {
    id,
    title: String(data.title ?? ''),
    body: String(data.body ?? ''),
    type:
      data.type === 'warning' || data.type === 'success' ? data.type : 'info',
    active: Boolean(data.active),
    createdBy: String(data.createdBy ?? ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  const path = 'settings/global';
  try {
    const snap = await getDoc(doc(db, 'settings', 'global'));
    if (!snap.exists()) return DEFAULT_SITE_SETTINGS;
    const data = snap.data();
    return {
      siteName: String(data.siteName ?? DEFAULT_SITE_SETTINGS.siteName),
      supportEmail: String(data.supportEmail ?? DEFAULT_SITE_SETTINGS.supportEmail),
      maintenanceMode: Boolean(data.maintenanceMode),
      allowGuestProcessing: data.allowGuestProcessing !== false,
      defaultMaxFileSizeMb: Number(
        data.defaultMaxFileSizeMb ?? DEFAULT_SITE_SETTINGS.defaultMaxFileSizeMb,
      ),
      footerNote: String(data.footerNote ?? DEFAULT_SITE_SETTINGS.footerNote),
      updatedAt: toDate(data.updatedAt),
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function submitContactMessage(params: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Murojaat yuborish uchun avval Google hisobingiz bilan kiring.');
  }
  const path = 'contacts';
  try {
    await addDoc(collection(db, path), {
      userId: user.uid,
      name: clamp(params.name, 120),
      email: clamp(params.email, 180),
      subject: clamp(params.subject, 160),
      message: clamp(params.message, 2000),
      status: 'new',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------------- ADMIN FUNCTIONS ----------------

export async function writeAuditLog(
  action: string,
  targetType: string,
  targetId: string,
  details: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = 'auditLogs';
  try {
    await addDoc(collection(db, path), {
      adminUid: user.uid,
      adminEmail: clamp(user.email || ADMIN_EMAIL, 180),
      action: clamp(action, 120),
      targetType: clamp(targetType, 60),
      targetId: sanitizeId(targetId),
      details: clamp(details, 400),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Audit log yozishda xato:', error);
  }
}

export async function adminFetchAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? d.id),
        displayName: String(data.displayName ?? ''),
        email: String(data.email ?? ''),
        photoURL: String(data.photoURL ?? ''),
        role: data.role === 'admin' ? 'admin' : 'user',
        planId:
          data.planId === 'pro' || data.planId === 'business' ? data.planId : 'free',
        favoriteTools: Array.isArray(data.favoriteTools) ? data.favoriteTools.slice(0, 30) : [],
        conversionsToday: Number(data.conversionsToday ?? 0),
        lastConversionDate: String(data.lastConversionDate ?? ''),
        totalConversions: Number(data.totalConversions ?? 0),
        totalBytesProcessed: Number(data.totalBytesProcessed ?? 0),
        isBlocked: Boolean(data.isBlocked),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateUser(
  uid: string,
  updates: Partial<Pick<UserProfile, 'role' | 'planId' | 'isBlocked'>>,
  email: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });

    if (updates.role === 'admin') {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email: clamp(email, 180),
        grantedAt: serverTimestamp(),
      });
    } else if (updates.role === 'user' && email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      await deleteDoc(doc(db, 'admins', uid)).catch(() => undefined);
    }

    await writeAuditLog(
      'Foydalanuvchi yangilandi',
      'user',
      uid,
      `O‘zgartirish: ${JSON.stringify(updates)}`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminFetchAllHistory(): Promise<HistoryRecord[]> {
  const path = 'history';
  try {
    const snap = await getDocs(query(collection(db, path), limit(250)));
    return snap.docs
      .map((d) => mapHistoryDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminSaveToolConfig(
  toolId: string,
  enabled: boolean,
  isProOnly: boolean,
  category: string,
): Promise<void> {
  const path = `tools/${toolId}`;
  try {
    await setDoc(doc(db, 'tools', toolId), {
      toolId: sanitizeId(toolId),
      enabled,
      isProOnly,
      category: clamp(category, 60),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      enabled ? 'Vosita yoqildi' : 'Vosita o‘chirildi',
      'tool',
      toolId,
      `Pro rejimi: ${isProOnly ? 'Ha' : 'Yo‘q'}`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminSavePlan(plan: Omit<PricingPlan, 'updatedAt'>): Promise<void> {
  const path = `plans/${plan.planId}`;
  try {
    await setDoc(doc(db, 'plans', plan.planId), {
      planId: plan.planId,
      name: clamp(plan.name, 60),
      tagline: clamp(plan.tagline, 160),
      monthlyPrice: Math.max(0, Math.round(plan.monthlyPrice)),
      currency: clamp(plan.currency || 'so‘m', 12),
      maxFileSizeMb: Math.max(1, Math.min(2000, Math.round(plan.maxFileSizeMb))),
      dailyLimit: Math.max(1, Math.min(100000, Math.round(plan.dailyLimit))),
      features: plan.features.map((f) => clamp(f, 120)).filter(Boolean).slice(0, 12),
      isActive: Boolean(plan.isActive),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      'Tarif yangilandi',
      'plan',
      plan.planId,
      `${plan.name} — ${plan.monthlyPrice} ${plan.currency}, ${plan.maxFileSizeMb} MB, kuniga ${plan.dailyLimit}`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminFetchAnnouncements(): Promise<Announcement[]> {
  const path = 'announcements';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs
      .map((d) => mapAnnouncementDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminCreateAnnouncement(params: {
  title: string;
  body: string;
  type: 'info' | 'warning' | 'success';
  active: boolean;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Ruxsat berilmadi.');
  const path = 'announcements';
  try {
    const ref = await addDoc(collection(db, path), {
      title: clamp(params.title, 140),
      body: clamp(params.body, 500),
      type: params.type,
      active: params.active,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('E’lon yaratildi', 'announcement', ref.id, params.title);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminUpdateAnnouncement(
  id: string,
  params: { title: string; body: string; type: 'info' | 'warning' | 'success'; active: boolean },
): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await updateDoc(doc(db, 'announcements', id), {
      title: clamp(params.title, 140),
      body: clamp(params.body, 500),
      type: params.type,
      active: params.active,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('E’lon yangilandi', 'announcement', id, params.title);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteAnnouncement(id: string): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
    await writeAuditLog('E’lon o‘chirildi', 'announcement', id, 'O‘chirib tashlandi');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminFetchContacts(): Promise<ContactMessage[]> {
  const path = 'contacts';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId ?? ''),
          name: String(data.name ?? ''),
          email: String(data.email ?? ''),
          subject: String(data.subject ?? ''),
          message: String(data.message ?? ''),
          status:
            data.status === 'reviewed' || data.status === 'resolved'
              ? data.status
              : 'new',
          createdAt: toDate(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateContactStatus(
  id: string,
  status: 'new' | 'reviewed' | 'resolved',
): Promise<void> {
  const path = `contacts/${id}`;
  try {
    await updateDoc(doc(db, 'contacts', id), { status });
    await writeAuditLog('Murojaat holati o‘zgardi', 'contact', id, `Yangi holat: ${status}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteContact(id: string): Promise<void> {
  const path = `contacts/${id}`;
  try {
    await deleteDoc(doc(db, 'contacts', id));
    await writeAuditLog('Murojaat o‘chirildi', 'contact', id, 'O‘chirib tashlandi');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminSaveSettings(
  settings: Omit<SiteSettings, 'updatedAt'>,
): Promise<void> {
  const path = 'settings/global';
  try {
    await setDoc(doc(db, 'settings', 'global'), {
      siteName: clamp(settings.siteName, 80),
      supportEmail: clamp(settings.supportEmail, 180),
      maintenanceMode: Boolean(settings.maintenanceMode),
      allowGuestProcessing: Boolean(settings.allowGuestProcessing),
      defaultMaxFileSizeMb: Math.max(1, Math.min(500, Math.round(settings.defaultMaxFileSizeMb))),
      footerNote: clamp(settings.footerNote, 240),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      'Sayt sozlamalari yangilandi',
      'settings',
      'global',
      `Texnik xizmat: ${settings.maintenanceMode ? 'Ha' : 'Yo‘q'}`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminFetchAuditLogs(): Promise<AuditLog[]> {
  const path = 'auditLogs';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          adminUid: String(data.adminUid ?? ''),
          adminEmail: String(data.adminEmail ?? ''),
          action: String(data.action ?? ''),
          targetType: String(data.targetType ?? ''),
          targetId: String(data.targetId ?? ''),
          details: String(data.details ?? ''),
          createdAt: toDate(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
