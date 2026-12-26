import React from 'react';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { BrandMark } from '../components/BrandMark.tsx';

export const AuthPage: React.FC<{ mode: 'login' | 'register' }> = ({ mode }) => {
  const { signIn, firebaseUser, navigate } = useApp();

  if (firebaseUser) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center space-y-5 animate-fade-in">
        <BrandMark className="mx-auto h-12 w-12" />
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Siz allaqachon tizimga kirgansiz
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {firebaseUser.email}
        </p>
        <button
          onClick={() => navigate('/dashboard')}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-5 py-2.5 text-sm font-semibold"
        >
          Kabinetga o‘tish
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16 lg:py-24 animate-fade-in">
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-8 shadow-sm space-y-6 text-center">
        <BrandMark className="mx-auto h-12 w-12" />
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            {mode === 'login' ? 'PDF MASTERga kirish' : 'Hisob yaratish'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
            {mode === 'login'
              ? 'Ishlar tarixingiz va sevimli vositalaringizni oching.'
              : 'Bir klikda ro‘yxatdan o‘ting va barcha vositalardan foydalaning.'}
          </p>
        </div>

        <button
          onClick={() => void signIn().then(() => navigate('/dashboard'))}
          className="w-full inline-flex items-center justify-center gap-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-5 py-3 text-sm font-semibold transition-colors shadow-md shadow-violet-600/20"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z" />
          </svg>
          Google hisob bilan davom etish
        </button>

        <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3.5 text-left text-xs text-slate-600 dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 text-violet-600 shrink-0 mt-0.5" />
          <span>
            Xavfsiz Google autentifikatsiyasi orqali kiriladi. Parolingiz bizda saqlanmaydi. Email/Parol kirishini yoqish uchun Firebase Console sozlamalaridan faollashtirish mumkin.
          </span>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {mode === 'login' ? (
            <>
              Hisobingiz yo‘qmi?{' '}
              <button
                onClick={() => navigate('/register')}
                className="font-semibold text-violet-600 dark:text-violet-400 hover:underline"
              >
                Ro‘yxatdan o‘tish
              </button>
            </>
          ) : (
            <>
              Allaqachon ro‘yxatdan o‘tganmisiz?{' '}
              <button
                onClick={() => navigate('/login')}
                className="font-semibold text-violet-600 dark:text-violet-400 hover:underline"
              >
                Kirish
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
};
