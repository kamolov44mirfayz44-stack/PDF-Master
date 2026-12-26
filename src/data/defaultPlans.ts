import type { PricingPlan, SiteSettings } from '../types/index.ts';

export const DEFAULT_PLANS: PricingPlan[] = [
  {
    planId: 'free',
    name: 'Bepul',
    tagline: 'Kundalik shaxsiy hujjatlar va tezkor konvertatsiya uchun',
    monthlyPrice: 0,
    currency: 'so‘m',
    maxFileSizeMb: 20,
    dailyLimit: 10,
    features: [
      'Kuniga 10 tagacha amal',
      'Maksimal fayl hajmi: 20 MB',
      'Asosiy PDF birlashtirish va ajratish',
      'Rasm, Word, Excel → PDF konvertatsiya',
      'PDF → JPG/PNG/Word eksport',
      'Brauzer ichida mahalliy qayta ishlash',
    ],
    isActive: true,
    updatedAt: null,
  },
  {
    planId: 'pro',
    name: 'Pro',
    tagline: 'Faol mutaxassislar, talabalar va frilanserlar uchun',
    monthlyPrice: 49000,
    currency: 'so‘m',
    maxFileSizeMb: 100,
    dailyLimit: 150,
    features: [
      'Kuniga 150 tagacha amal',
      'Maksimal fayl hajmi: 100 MB',
      'OCR (skanerlangan hujjatlarni tanish)',
      'To‘liq vizual PDF Editor va imzo',
      'PDF himoyalash va metadata tahrirlash',
      'To‘liq bajarilgan ishlar tarixi',
    ],
    isActive: true,
    updatedAt: null,
  },
  {
    planId: 'business',
    name: 'Business',
    tagline: 'Jamoalar, ofislar va yuqori hajmli hujjat aylanishi uchun',
    monthlyPrice: 149000,
    currency: 'so‘m',
    maxFileSizeMb: 250,
    dailyLimit: 1000,
    features: [
      'Kuniga 1000 tagacha amal',
      'Maksimal fayl hajmi: 250 MB',
      'Barcha 26 ta vosita cheklovsiz',
      'Tipografiya uchun chop etish rejimi',
      'Ustuvor texnik qo‘llab-quvvatlash',
      'Jamoaviy admin nazorati',
    ],
    isActive: true,
    updatedAt: null,
  },
];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'PDF MASTER',
  supportEmail: 'kamolov44mirfayz44@gmail.com',
  maintenanceMode: false,
  allowGuestProcessing: true,
  defaultMaxFileSizeMb: 25,
  footerNote: '© 2026 PDF MASTER. Barcha hujjatlar brauzeringizda xavfsiz qayta ishlanadi.',
  updatedAt: null,
};

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'Umumiy',
    question: 'Yuklagan PDF fayllarim xavfsizmi?',
    answer: 'Ha. PDF MASTER asosiy konvertatsiya, birlashtirish, siqish, imzolash va tahrirlash amallarini bevosita sizning brauzeringizda bajaradi. Fayllaringiz begona serverlarga yuborilmaydi va ma’lumotlar bazasiga faqat hisobingizdagi ish tarixi metama’lumotlari (fayl nomi va hajmi) saqlanadi.',
  },
  {
    id: 'faq-2',
    category: 'Vositalar',
    question: 'Word, Excel va PowerPoint fayllar qanday PDFga aylanadi?',
    answer: 'DOCX, XLSX/CSV va PPTX fayllar maxsus o‘qish kutubxonalari yordamida matn, jadval va slaydlar sifatida ajratilib, Unicode qo‘llab-quvvatlovchi chiroyli PDF sahifalariga aylantiriladi. Murakkab korporativ makros yoki maxsus shriftli Office hujjatlarini 100% piksel aniqligida saqlash uchun serverda LibreOffice integratsiyasini ulash tavsiya etiladi.',
  },
  {
    id: 'faq-3',
    category: 'OCR',
    question: 'OCR qaysi tillarni qo‘llab-quvvatlaydi?',
    answer: 'OCR vositasi Tesseract mexanizmi yordamida Ingliz/Lotin, Rus (kirill) va O‘zbek (lotin) tillarida skanerlangan PDF sahifalari yoki rasmlardan matnni ajratib oladi. Birinchi ishga tushirishda til modeli yuklab olinishi sababli bir necha soniya kutilishi mumkin.',
  },
  {
    id: 'faq-4',
    category: 'Himoya',
    question: 'Parol bilan himoyalangan PDFni ochish qonuniymi?',
    answer: 'Parolni olib tashlash vositasi faqat amaldagi parolni biladigan va hujjatga qonuniy huquqi bo‘lgan foydalanuvchilar uchun ishlaydi. U parolni buzmaydi — siz kiritgan to‘g‘ri parol bilan hujjatni ochib, parolsiz nusxa yaratadi.',
  },
  {
    id: 'faq-6',
    category: 'Hisob',
    question: 'Admin panelga kim kira oladi?',
    answer: 'Admin panel (/admin) faqat ma’lumotlar bazasi xavfsizlik qoidalarida tasdiqlangan administrator hisobiga ochiladi. Oddiy foydalanuvchilar admin sahifasi va ma’lumotlariga kira olmaydi.',
  },
];
