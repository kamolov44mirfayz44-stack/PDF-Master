import React, { useState } from 'react';
import { Mail, Send, CheckCircle2, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { submitContactMessage } from '../lib/firestoreService.ts';

export const ContactPage: React.FC = () => {
  const { firebaseUser, profile, settings, signIn, showToast } = useApp();
  const [name, setName] = useState(profile?.displayName || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      showToast('Murojaat yuborish uchun avval Google bilan kiring.', 'info');
      return;
    }
    if (message.trim().length < 5) {
      showToast('Xabar kamida 5 ta belgidan iborat bo‘lsin.', 'error');
      return;
    }
    setSending(true);
    try {
      await submitContactMessage({
        name: name || profile?.displayName || 'Foydalanuvchi',
        email: email || firebaseUser.email || '',
        subject,
        message,
      });
      setSent(true);
      setSubject('');
      setMessage('');
      showToast('Murojaatingiz muvaffaqiyatli yuborildi!', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Xabar yuborishda xatolik.',
        'error',
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20 animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-5">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Biz bilan aloqa
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            Savol, taklif yoki texnik muammo bormi? Murojaatingiz to‘g‘ridan-to‘g‘ri administrator paneliga yetib boradi.
          </p>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Mail className="h-4 w-4 text-violet-600" />
              Elektron pochta
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 break-all">
              {settings.supportEmail}
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          {sent ? (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-8 text-center space-y-3">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Rahmat! Xabaringiz qabul qilindi
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Tez orada siz ko‘rsatgan elektron pochta orqali javob beramiz.
              </p>
              <button
                onClick={() => setSent(false)}
                className="rounded-xl bg-violet-600 px-5 py-2 text-sm font-semibold text-white"
              >
                Yana xabar yozish
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-6 sm:p-8 space-y-4"
            >
              {!firebaseUser && (
                <div className="rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/70 dark:bg-violet-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-violet-900 dark:text-violet-200">
                    Spamdan himoyalanish uchun xabar yuborishdan oldin tizimga kiring.
                  </p>
                  <button
                    type="button"
                    onClick={() => void signIn()}
                    className="rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white shrink-0"
                  >
                    Google bilan kirish
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Ismingiz
                  </span>
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Masalan: Sardor"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Email
                  </span>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="siz@example.com"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Mavzu
                </span>
                <input
                  required
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Murojaat mavzusi"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Xabar matni
                </span>
                <textarea
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Savolingiz yoki taklifingizni batafsil yozing..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm"
                />
              </label>

              <button
                type="submit"
                disabled={sending || !firebaseUser}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white px-6 py-2.5 text-sm font-semibold transition-colors"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Yuborish
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
