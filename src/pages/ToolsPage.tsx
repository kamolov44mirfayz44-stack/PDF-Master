import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { PDF_TOOLS, TOOL_CATEGORIES } from '../data/tools.ts';
import type { ToolCategoryId } from '../types/index.ts';
import { ToolCard } from '../components/ToolCard.tsx';

export const ToolsPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ToolCategoryId>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PDF_TOOLS.filter((tool) => {
      const catMatch = category === 'all' || tool.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.shortDesc.toLowerCase().includes(q) ||
        tool.categoryLabel.toLowerCase().includes(q) ||
        tool.acceptLabel.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 lg:py-16 animate-fade-in">
      <div className="max-w-2xl mb-10">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-violet-600 dark:text-violet-400 mb-2">
          Katalog / 01–{PDF_TOOLS.length}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Barcha PDF vositalari
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 mt-2">
          Konvertatsiya, sahifalarni boshqarish, tahrirlash, OCR va himoya uchun {PDF_TOOLS.length} ta to‘liq ishlaydigan vosita.
        </p>
      </div>

      {/* Search + Category filter controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Vosita nomini qidiring... (masalan: OCR, imzo)"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131122] pl-10 pr-9 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-violet-500"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Qidiruvni tozalash"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 dark:bg-slate-900/80 p-1 pb-1">
          {TOOL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                category === cat.id
                  ? 'bg-white dark:bg-[#1A162E] text-violet-700 dark:text-violet-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-12 text-center">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-white mb-2">
            Hech narsa topilmadi
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
            Qidiruv so‘zini yoki kategoriyani o‘zgartirib ko‘ring.
          </p>
          <button
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
            className="rounded-xl bg-violet-600 hover:bg-violet-700 text-white px-5 py-2.5 text-sm font-semibold"
          >
            Filtrni tozalash
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((tool, idx) => (
            <ToolCard key={tool.id} tool={tool} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
};
