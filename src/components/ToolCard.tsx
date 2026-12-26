import React from 'react';
import { Star, ArrowRight } from 'lucide-react';
import type { PdfToolDef } from '../types/index.ts';
import { ToolIcon } from './ToolIcon.tsx';
import { useApp } from '../context/AppContext.tsx';

interface ToolCardProps {
  tool: PdfToolDef;
  index?: number;
}

export const ToolCard: React.FC<ToolCardProps> = ({ tool, index }) => {
  const { navigate, profile, toggleFavorite, toolConfigs } = useApp();
  const cfg = toolConfigs[tool.id];
  const isDisabled = cfg ? !cfg.enabled : false;
  const isProOnly = cfg ? cfg.isProOnly : Boolean(tool.isProDefault);
  const isFav = profile?.favoriteTools.includes(tool.id) ?? false;
  const [spot, setSpot] = React.useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const handleOpen = () => {
    if (isDisabled) return;
    if (tool.processingMode === 'editor') {
      navigate('/editor');
    } else {
      navigate(`/tools/${tool.slug}`);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setSpot({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
  };

  const displayIndex = typeof index === 'number' ? String(index + 1).padStart(2, '0') : null;

  return (
    <div
      className={`group relative overflow-hidden flex flex-col justify-between rounded-2xl border p-5 transition-all duration-300 ${
        isDisabled
          ? 'border-slate-200/70 dark:border-slate-800/60 bg-slate-50/70 dark:bg-slate-900/40 opacity-60 cursor-not-allowed'
          : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#100E1D] hover:border-violet-400/80 dark:hover:border-violet-600/80 hover:-translate-y-1 hover:shadow-xl hover:shadow-violet-600/10 cursor-pointer'
      }`}
      data-cursor={isDisabled ? undefined : 'Ochish'}
      onClick={handleOpen}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setSpot((prev) => ({ ...prev, active: false }))}
      role="button"
      tabIndex={isDisabled ? -1 : 0}
      onKeyDown={(e) => {
        if (!isDisabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          handleOpen();
        }
      }}
    >
      {/* Pointer-tracking spotlight glow */}
      {!isDisabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: spot.active ? 1 : 0,
            background: `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, rgba(124, 58, 237, 0.14), transparent 70%)`,
          }}
        />
      )}

      <div className="relative z-10">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 group-hover:bg-violet-600 group-hover:text-white group-hover:scale-105 transition-all duration-300">
              <ToolIcon name={tool.iconName} className="h-5 w-5" />
            </div>
            {displayIndex && (
              <span className="font-mono text-[11px] font-medium text-slate-400 dark:text-slate-500 tabular-nums">
                {displayIndex}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void toggleFavorite(tool.id);
            }}
            aria-label={isFav ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo‘shish'}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-amber-500 transition-colors"
          >
            <Star
              className={`h-4 w-4 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`}
            />
          </button>
        </div>

        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mb-1.5 leading-snug group-hover:text-violet-700 dark:group-hover:text-violet-300 transition-colors">
          {tool.name}
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
          {tool.shortDesc}
        </p>
      </div>

      <div className="relative z-10 mt-5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800/70 pt-3.5 text-xs text-slate-500 dark:text-slate-400">
        <span className="truncate">
          {tool.categoryLabel}
          {isProOnly ? ' · Pro' : ''}
          {isDisabled ? ' · O‘chirilgan' : ''}
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-violet-600 dark:text-violet-400 group-hover:translate-x-1 transition-transform shrink-0">
          Ochish
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </div>
  );
};
