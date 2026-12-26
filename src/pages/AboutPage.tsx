import React from 'react';
import { ShieldCheck, Zap, Globe, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export const AboutPage: React.FC = () => {
  const { navigate } = useApp();

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20 animate-fade-in space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-sm font-semibold text-violet-600 dark:text-violet-400">
            PDF MASTER haqida
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
            Hujjatlar bilan ishlashni soddalashtirish uchun yaratilgan platforma
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            PDF MASTER talabalar, tadbirkorlar, buxgalterlar va ofis xodimlari uchun barcha zarur PDF vositalarini bitta tezkor, xavfsiz va to‘liq o‘zbek tilidagi makonga jamlaydi.
          </p>
          <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            Bizning asosiy tamoyilimiz — soddalik va shaffoflik. Soxta tugmalar va keraksiz reklamalarsiz, faqat real ishlaydigan vositalar.
          </p>
          <button
            onClick={() => navigate('/tools')}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-5 py-2.5 text-sm font-semibold"
          >
            Vositalarni sinab ko‘ring
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 aspect-[4/3] bg-slate-100 dark:bg-slate-900">
            <img
              src="/src/assets/images/about_studio_team_1798274059870.jpg"
              alt="PDF MASTER jamoasi"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-slate-200 dark:border-slate-800 pt-12">
        <div className="space-y-2.5">
          <ShieldCheck className="h-6 w-6 text-violet-600" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Maxfiylik ustuvor
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            PDF konvertatsiya, birlashtirish, siqish, imzolash va parollash amallari bevosita qurilmangizda bajariladi.
          </p>
        </div>
        <div className="space-y-2.5">
          <Zap className="h-6 w-6 text-violet-600" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Tezkor va qulay
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Hech qanday dastur o‘rnatmasdan, telefon, planshet va kompyuterda darhol ishlaydi.
          </p>
        </div>
        <div className="space-y-2.5">
          <Globe className="h-6 w-6 text-violet-600" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            O‘zbek tiliga mos
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Har bir bo‘lim, xatolik xabari va hujjat vositasi lotin yozuvida tushunarli qilib yaratilgan.
          </p>
        </div>
      </div>
    </div>
  );
};
