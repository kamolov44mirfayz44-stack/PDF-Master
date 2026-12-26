import React, { useEffect, useState } from 'react';
import { BrandMark } from './BrandMark.tsx';

export const LoadingSplash: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [closing, setClosing] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 2450;
    const raf = { id: 0 };

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // Smooth exponential Lusion counter curve
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      setProgress(Math.min(100, Math.round(eased * 100)));
      if (t < 1) {
        raf.id = requestAnimationFrame(tick);
      }
    };
    raf.id = requestAnimationFrame(tick);

    const closeTimer = setTimeout(() => setClosing(true), 2450);
    const doneTimer = setTimeout(() => onDone(), 3000);

    return () => {
      cancelAnimationFrame(raf.id);
      clearTimeout(closeTimer);
      clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col justify-between bg-[#07060D] text-white p-6 sm:p-10 lg:p-14 transition-transform duration-550 ease-[cubic-bezier(0.76,0,0.24,1)] ${
        closing ? '-translate-y-full pointer-events-none' : 'translate-y-0'
      }`}
      role="status"
      aria-live="polite"
      aria-label="PDF MASTER yuklanmoqda"
    >
      {/* Top row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandMark className="h-9 w-9" />
          <span className="font-display text-lg font-extrabold tracking-tight">
            PDF MASTER
          </span>
        </div>
        <button
          onClick={() => {
            setClosing(true);
            setTimeout(onDone, 320);
          }}
          className="text-xs font-medium text-slate-400 hover:text-white transition-colors"
        >
          O‘tkazib yuborish
        </button>
      </div>

      {/* Center subtle editorial line */}
      <div className="my-auto max-w-2xl">
        <p className="text-xs font-mono uppercase tracking-[0.22em] text-violet-400 mb-3">
          Interaktiv hujjat ustaxonasi
        </p>
        <h2 className="font-display text-3xl sm:text-5xl font-extrabold leading-[1.06] tracking-tight text-white">
          PDF bilan ishlash endi juda oson.
        </h2>
      </div>

      {/* Bottom oversized Lusion progress counter */}
      <div className="space-y-4">
        <div className="flex items-end justify-between">
          <span className="text-xs text-slate-400">
            Resurslar tayyorlanmoqda
          </span>
          <span className="font-display text-6xl sm:text-8xl font-extrabold tabular-nums leading-none tracking-tighter text-white">
            {String(progress).padStart(2, '0')}
            <span className="text-violet-500 text-3xl sm:text-5xl align-top ml-1">%</span>
          </span>
        </div>
        <div className="h-[2px] w-full bg-white/15 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-violet-500 via-indigo-400 to-sky-400 transition-transform duration-100 ease-out origin-left"
            style={{ transform: `scaleX(${progress / 100})` }}
          />
        </div>
      </div>
    </div>
  );
};
