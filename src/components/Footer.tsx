import React from 'react';
import { useApp } from '../context/AppContext.tsx';
import { BrandMark } from './BrandMark.tsx';

export const Footer: React.FC = () => {
  const { navigate, settings } = useApp();

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E0C19]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-2.5 text-left"
            >
              <BrandMark className="h-8 w-8" />
              <span className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                {settings.siteName}
              </span>
            </button>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Barcha PDF hujjatlaringizni tez, qulay va xavfsiz qayta ishlash uchun yaratilgan professional o‘zbek platformasi.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
              Ommabop vositalar
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button onClick={() => navigate('/tools/merge-pdf')} className="hover:text-violet-600 dark:hover:text-violet-400 transition-colors">
                  PDF birlashtirish
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/tools/split-pdf')} className="hover:text-violet-600 dark:hover:text-violet-400 transition-colors">
                  PDF ajratish
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/tools/compress-pdf')} className="hover:text-violet-600 dark:hover:text-violet-400 transition-colors">
                  PDF siqish
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/tools/pdf-to-word')} className="hover:text-violet-600 dark:hover:text-violet-400 transition-colors">
                  PDF → Word
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/tools/ocr-pdf')} className="hover:text-violet-600 dark:hover:text-violet-400 transition-colors">
                  OCR (Matnni tanish)
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
              Platforma
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button onClick={() => navigate('/tools')} className="hover:text-violet-600 dark:hover:text-violet-400 transition-colors">
                  Barcha vositalar
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/editor')} className="hover:text-violet-600 dark:hover:text-violet-400 transition-colors">
                  PDF Editor
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/about')} className="hover:text-violet-600 dark:hover:text-violet-400 transition-colors">
                  Biz haqimizda
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/faq')} className="hover:text-violet-600 dark:hover:text-violet-400 transition-colors">
                  Ko‘p beriladigan savollar
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-4">
              Aloqa va hisob
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li>
                <button onClick={() => navigate('/contact')} className="hover:text-violet-600 dark:hover:text-violet-400 transition-colors">
                  Biz bilan bog‘lanish
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/dashboard')} className="hover:text-violet-600 dark:hover:text-violet-400 transition-colors">
                  Foydalanuvchi kabineti
                </button>
              </li>
              <li>
                <button onClick={() => navigate('/login')} className="hover:text-violet-600 dark:hover:text-violet-400 transition-colors">
                  Kirish
                </button>
              </li>
              <li className="pt-1 text-xs text-slate-500 dark:text-slate-500 break-all">
                {settings.supportEmail}
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-6 text-xs text-slate-500 dark:text-slate-400">
          <p>{settings.footerNote}</p>
          <p>O‘zbek tili (Lotin)</p>
        </div>
      </div>
    </footer>
  );
};
