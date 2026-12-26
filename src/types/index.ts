export type ToolCategoryId =
  | 'all'
  | 'convert-to-pdf'
  | 'convert-from-pdf'
  | 'organize'
  | 'edit'
  | 'security'
  | 'optimize';

export type RoutePath =
  | '/'
  | '/tools'
  | '/editor'
  | '/about'
  | '/contact'
  | '/faq'
  | '/login'
  | '/register'
  | '/dashboard'
  | '/profile'
  | '/admin'
  | `/tools/${string}`;

export interface PdfToolDef {
  id: string;
  slug: string;
  name: string;
  shortDesc: string;
  description: string;
  category: Exclude<ToolCategoryId, 'all'>;
  categoryLabel: string;
  iconName: string;
  accept: string;
  acceptLabel: string;
  multiple: boolean;
  isPopular?: boolean;
  isProDefault?: boolean;
  outputLabel: string;
  processingMode: 'client' | 'editor';
  accent: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: 'user' | 'admin';
  planId: 'free' | 'pro' | 'business';
  favoriteTools: string[];
  conversionsToday: number;
  lastConversionDate: string;
  totalConversions: number;
  totalBytesProcessed: number;
  isBlocked: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface HistoryRecord {
  id: string;
  userId: string;
  toolId: string;
  toolName: string;
  fileName: string;
  outputFileName: string;
  originalSize: number;
  outputSize: number;
  pageCount: number;
  status: 'completed' | 'failed';
  createdAt: Date | null;
}

export interface ToolConfig {
  toolId: string;
  enabled: boolean;
  isProOnly: boolean;
  category: string;
  updatedAt: Date | null;
}

export interface PricingPlan {
  planId: 'free' | 'pro' | 'business';
  name: string;
  tagline: string;
  monthlyPrice: number;
  currency: string;
  maxFileSizeMb: number;
  dailyLimit: number;
  features: string[];
  isActive: boolean;
  updatedAt: Date | null;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  type: 'info' | 'warning' | 'success';
  active: boolean;
  createdBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ContactMessage {
  id: string;
  userId: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt: Date | null;
}

export interface SiteSettings {
  siteName: string;
  supportEmail: string;
  maintenanceMode: boolean;
  allowGuestProcessing: boolean;
  defaultMaxFileSizeMb: number;
  footerNote: string;
  updatedAt: Date | null;
}

export interface AuditLog {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: Date | null;
}

export interface ToolResult {
  blob: Blob;
  fileName: string;
  pageCount: number;
  note?: string;
  extractedText?: string;
  metadata?: {
    title?: string;
    author?: string;
    subject?: string;
    keywords?: string;
    creator?: string;
    producer?: string;
  };
  previewUrls?: string[];
}
