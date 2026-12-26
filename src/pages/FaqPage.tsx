import React, { useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { FAQ_ITEMS } from '../data/defaultPlans.ts';

export const FaqPage: React.FC = () => {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);
  const [query, setQuery] = useState('');

  const filtered = FAQ_ITEMS.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.question.toLowerCase().includes(q) ||
      item.answer.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-14 lg:py-20 animate-fade-in">
      <div className="text-center mb-10">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Ko‘p beriladigan savollar
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 mt-2">
          PDF MASTER vositalari, maxfiylik va OCR haqida javoblar.
        </p>
      </div>

      <div className="relative mb-8">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Savollarni qidiring..."
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131122] pl-10 pr-4 py-3 text-sm"
        />
      </div>

      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122]">
        {filtered.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div key={item.id} className="px-6 py-4">
              <button
                onClick={() => setOpenId(isOpen ? null : item.id)}
                className="flex w-full items-center justify-between gap-4 text-left"
              >
                <div>
                  <span className="text-xs text-violet-600 dark:text-violet-400 font-medium">
                    {item.category}
                  </span>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {item.question}
                  </h2>
                </div>
                <ChevronDown
                  className={`h-5 w-5 text-slate-400 shrink-0 transition-transform ${
                    isOpen ? 'rotate-180 text-violet-600' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.answer}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
