import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  ArrowRight,
  ArrowDown,
  ShieldCheck,
  Zap,
  Layers,
  Lock,
  Info,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { PDF_TOOLS } from '../data/tools.ts';
import { ToolCard } from '../components/ToolCard.tsx';
import { LusionHeroCanvas } from '../components/LusionHeroCanvas.tsx';
import { KineticReveal } from '../components/KineticReveal.tsx';

const MARQUEE_ITEMS = [
  'PDF BIRLASHTIRISH',
  '128-BIT SHIFRLASH',
  'OCR MATN TANISH',
  'WORD · EXCEL · PPT',
  'VIZUAL PDF EDITOR',
  'SIQISH VA OPTIMALLASH',
  'ELEKTRON IMZO',
  'WATERMARK VA RAQAMLASH',
];

export const HomePage: React.FC = () => {
  const { navigate, setPendingFile, announcements, showToast, theme } = useApp();
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const popularTools = PDF_TOOLS.filter((t) => t.isPopular).slice(0, 8);

  const handleSmartFile = (file: File) => {
    const ext = file.name.toLowerCase().split('.').pop() || '';
    setPendingFile(file);
    if (ext === 'pdf') {
      showToast(`"${file.name}" tayyor — vositani tanlang.`, 'success');
      navigate('/tools/compress-pdf');
    } else if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
      navigate('/tools/img-to-pdf');
    } else if (ext === 'docx') {
      navigate('/tools/word-to-pdf');
    } else if (['xlsx', 'xls', 'csv'].includes(ext)) {
      navigate('/tools/excel-to-pdf');
    } else if (ext === 'pptx') {
      navigate('/tools/ppt-to-pdf');
    } else {
      setPendingFile(null);
      showToast(
        'Qo‘llab-quvvatlanmaydigan format. PDF, JPG, PNG, DOCX, XLSX yoki PPTX yuklang.',
        'error',
      );
    }
  };

  return (
    <div className="bg-[#F4F3FB] dark:bg-[#07060D]">
      {/* Live announcements managed from Admin Panel */}
      {announcements.length > 0 && (
        <div className="relative z-20 border-b border-violet-200/70 dark:border-violet-900/50 bg-violet-50 dark:bg-[#120F24]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2.5 flex items-center gap-3 text-sm text-violet-900 dark:text-violet-200">
            {announcements[0].type === 'warning' ? (
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            ) : announcements[0].type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <Info className="h-4 w-4 text-violet-600 shrink-0" />
            )}
            <p className="truncate">
              <strong className="font-semibold">{announcements[0].title}:</strong>{' '}
              {announcements[0].body}
            </p>
          </div>
        </div>
      )}

      {/* Lusion-inspired Full-Bleed Interactive 3D Hero Stage */}
      <section className="relative min-h-[86vh] lg:min-h-[90vh] flex flex-col justify-between overflow-hidden border-b border-slate-200/70 dark:border-slate-800/70">
        {/* Real-time interactive Three.js 3D sculpture */}
        <LusionHeroCanvas theme={theme} />

        {/* Subtle legibility gradient on left side only (no backdrop-filter over WebGL) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#F4F3FB]/90 via-[#F4F3FB]/50 to-transparent dark:from-[#07060D]/88 dark:via-[#07060D]/42 dark:to-transparent lg:w-[66%]"
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-14 pb-10 lg:pt-20 lg:pb-12 flex-1 flex flex-col justify-center">
          <div className="max-w-2xl space-y-6">
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-violet-700 dark:text-violet-400">
              01 / 26 professional PDF vosita
            </p>

            {/* Oversized kinetic display headline with masked line reveal */}
            <h1 className="font-display text-[2.6rem] sm:text-6xl lg:text-[4.5rem] font-extrabold text-slate-900 dark:text-white leading-[0.98]">
              <span className="block overflow-hidden pb-1">
                <span className="reveal-line" style={{ animationDelay: '0.08s' }}>
                  PDF bilan
                </span>
              </span>
              <span className="block overflow-hidden pb-1">
                <span className="reveal-line" style={{ animationDelay: '0.18s' }}>
                  ishlash endi
                </span>
              </span>
              <span className="block overflow-hidden pb-1">
                <span
                  className="reveal-line bg-gradient-to-r from-violet-600 via-indigo-500 to-sky-500 bg-clip-text text-transparent"
                  style={{ animationDelay: '0.28s' }}
                >
                  juda oson!
                </span>
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-700 dark:text-slate-300 max-w-xl leading-relaxed">
              Hujjatlarni birlashtiring, siqing, Word/Excel/Rasm formatlariga aylantiring, OCR bilan matn taning, imzo qo‘ying va parol bilan himoyalang — navbatsiz va brauzer ichida.
            </p>

            {/* Interactive Drag & Drop Dock (solid translucent rgba — no backdrop-blur over WebGL) */}
            <div
              data-cursor="Yuklash"
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleSmartFile(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
              className={`group rounded-2xl border-2 border-dashed p-5 sm:p-6 cursor-pointer transition-all duration-300 shadow-2xl shadow-violet-950/10 ${
                dragActive
                  ? 'border-violet-500 bg-violet-50/95 dark:bg-[#191335]/95 scale-[1.015]'
                  : 'border-violet-400/70 dark:border-violet-700/80 bg-white/95 dark:bg-[#100D1F]/95 hover:border-violet-500'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,.xls,.csv,.pptx"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleSmartFile(file);
                }}
              />
              <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white shadow-lg shadow-violet-600/25 group-hover:scale-105 group-hover:-rotate-3 transition-transform duration-300">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Faylni shu yerga tashlang yoki tanlang
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    PDF · JPG · PNG · DOCX · XLSX · PPTX avtomatik aniqlanadi
                  </p>
                </div>
                <span className="btn-magnetic inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white shrink-0">
                  Yuklash
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                data-cursor="Ko‘rish"
                onClick={() => navigate('/tools')}
                className="btn-magnetic inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 px-6 py-3 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-100"
              >
                Barcha vositalar
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                data-cursor="Editor"
                onClick={() => navigate('/editor')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/95 dark:bg-[#100D1F]/95 px-6 py-3 text-sm font-semibold text-slate-900 dark:text-white hover:border-violet-500 transition-colors"
              >
                PDF Editorni ochish
              </button>
            </div>
          </div>
        </div>

        {/* Bottom hero editorial rail */}
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pb-6 flex items-center justify-between text-xs font-mono uppercase tracking-widest text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-6">
            <span>26 Vosita</span>
            <span className="hidden sm:inline">100% O‘zbek tili</span>
            <span className="hidden md:inline">Mahalliy qayta ishlash</span>
          </div>
          <a
            href="#popular-tools"
            className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-violet-600 dark:hover:text-violet-400 transition-colors"
          >
            Pastga
            <ArrowDown className="h-3.5 w-3.5" />
          </a>
        </div>
      </section>

      {/* Infinite Horizontal Marquee Ticker */}
      <div className="marquee-wrapper overflow-hidden border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-950 dark:bg-[#0D0A1B] text-white py-4 select-none">
        <div className="animate-marquee flex items-center">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((label, idx) => (
            <span
              key={`${label}-${idx}`}
              className="mx-8 font-display text-sm sm:text-base font-bold tracking-[0.14em] text-slate-200 whitespace-nowrap flex items-center gap-8"
            >
              <span>{label}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-violet-500" aria-hidden="true" />
            </span>
          ))}
        </div>
      </div>

      {/* Quiet Editorial Metrics Band */}
      <section className="border-b border-slate-200/70 dark:border-slate-800/70 bg-white dark:bg-[#0B0915]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <KineticReveal>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
              <div>
                <p className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  26
                </p>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2">
                  Haqiqiy ishlaydigan PDF vosita
                </p>
              </div>
              <div>
                <p className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  100%
                </p>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2">
                  O‘zbek interfeysi (Lotin yozuvi)
                </p>
              </div>
              <div>
                <p className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  128-bit
                </p>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2">
                  RC4 PDF parol shifrlash
                </p>
              </div>
              <div>
                <p className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  0s
                </p>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2">
                  Mahalliy navbatsiz ishlash
                </p>
              </div>
            </div>
          </KineticReveal>
        </div>
      </section>

      {/* Popular Tools Grid */}
      <section
        id="popular-tools"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-24"
      >
        <KineticReveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-violet-600 dark:text-violet-400 mb-2">
                02 / Ommabop vositalar
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 dark:text-white leading-tight">
                Eng ko‘p ishlatiladigan amallar
              </h2>
            </div>
            <button
              data-cursor="Barchasi"
              onClick={() => navigate('/tools')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 dark:text-violet-400 hover:underline self-start sm:self-auto"
            >
              Barcha 26 ta vosita
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </KineticReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {popularTools.map((tool, idx) => (
            <KineticReveal key={tool.id} delay={idx * 45}>
              <ToolCard tool={tool} index={idx} />
            </KineticReveal>
          ))}
        </div>
      </section>

      {/* Interactive Editor Feature Split */}
      <section className="border-y border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B0915]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <KineticReveal className="lg:col-span-5">
              <div className="group overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 aspect-square bg-slate-100 dark:bg-slate-900 shadow-2xl shadow-violet-950/10">
                <img
                  src="/src/assets/images/editor_feature_visual_1798274062561.jpg"
                  alt="PDF Editor vizual tahrirlash stoli"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                />
              </div>
            </KineticReveal>
            <KineticReveal delay={120} className="lg:col-span-7 space-y-6">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-violet-600 dark:text-violet-400">
                03 / Vizual PDF Editor
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 dark:text-white leading-[1.06]">
                Sahifalarni ko‘rib, tartiblab va imzo qo‘yib tahrirlang
              </h2>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                Barcha sahifalar yon panelda ko‘rinadi: tartibni almashtiring, keraksiz sahifani o‘chiring, 90° ga buring, Unicode matn, rasm va elektron imzoni bevosita sahifaning kerakli joyiga qo‘ying.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                <div className="flex items-start gap-3">
                  <Layers className="h-5 w-5 text-violet-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm text-slate-900 dark:text-white">
                      Sahifalar boshqaruvi
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Surish, aylantirish, o‘chirish va bo‘sh sahifa qo‘shish
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Zap className="h-5 w-5 text-violet-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-sm text-slate-900 dark:text-white">
                      Zoom va aniq joylashtirish
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      50% dan 200% gacha masshtab va tezkor eksport
                    </p>
                  </div>
                </div>
              </div>
              <button
                data-cursor="Boshlash"
                onClick={() => navigate('/editor')}
                className="btn-magnetic inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-7 py-3.5 text-sm font-semibold"
              >
                PDF Editorni ishga tushirish
                <ArrowRight className="h-4 w-4" />
              </button>
            </KineticReveal>
          </div>
        </div>
      </section>

      {/* Security Showcase */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <KineticReveal className="lg:col-span-6 space-y-6 order-2 lg:order-1">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-violet-600 dark:text-violet-400">
              04 / Maxfiylik va xavfsizlik
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 dark:text-white leading-[1.06]">
              Hujjatlaringiz sizning nazoratingizda qoladi
            </h2>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
              Barcha asosiy PDF amallari bevosita brauzer xotirasida bajariladi. Fayl turi va hajmi avtomatik tekshiriladi, shaxsiy hisob ma’lumotlari esa qat’iy xavfsizlik qoidalari bilan ajratiladi.
            </p>
            <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-violet-600 shrink-0" />
                Har bir foydalanuvchining tarixi va profili qat’iy himoyalangan
              </li>
              <li className="flex items-center gap-2.5">
                <Lock className="h-4 w-4 text-violet-600 shrink-0" />
                Parol bilan himoyalash va faqat ruxsatli fayllarni ochish
              </li>
            </ul>
            <button
              data-cursor="Vositalar"
              onClick={() => navigate('/tools')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-6 py-3 text-sm font-semibold text-slate-900 dark:text-white hover:border-violet-500 transition-colors"
            >
              Barcha vositalarni ko‘rish
              <ArrowRight className="h-4 w-4" />
            </button>
          </KineticReveal>

          <KineticReveal delay={120} className="lg:col-span-6 order-1 lg:order-2">
            <div className="group overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 aspect-[4/3] bg-slate-100 dark:bg-slate-900 shadow-2xl shadow-violet-950/10">
              <img
                src="/src/assets/images/security_glass_vault_1798274061947.jpg"
                alt="PDF MASTER xavfsizlik tizimi"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
              />
            </div>
          </KineticReveal>
        </div>
      </section>
    </div>
  );
};
