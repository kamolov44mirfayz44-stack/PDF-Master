import React, { useEffect, useRef, useState } from 'react';

/**
 * Lusion-inspired desktop morphing cursor with smooth spring interpolation.
 * Automatically disabled on touch devices / coarse pointers.
 */
export const LusionCursor: React.FC = () => {
  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [label, setLabel] = useState<string>('');
  const [hovering, setHovering] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine) and (min-width: 1024px)');
    const update = () => setEnabled(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let targetX = -100;
    let targetY = -100;
    let curX = -100;
    let curY = -100;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
      }
      const el = (e.target as HTMLElement | null)?.closest('[data-cursor], a, button, [role="button"]') as HTMLElement | null;
      if (el) {
        setHovering(true);
        setLabel(el.getAttribute('data-cursor') || '');
      } else {
        setHovering(false);
        setLabel('');
      }
    };

    const tick = () => {
      curX += (targetX - curX) * 0.16;
      curY += (targetY - curY) * 0.16;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${curX}px, ${curY}px, 0) translate(-50%, -50%)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(rafId);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      <div
        ref={ringRef}
        aria-hidden="true"
        className={`pointer-events-none fixed left-0 top-0 z-[90] flex items-center justify-center rounded-full border transition-[width,height,background-color,border-color] duration-200 ease-out ${
          label
            ? 'h-16 w-16 border-violet-500 bg-violet-600/90 text-white shadow-lg shadow-violet-600/25'
            : hovering
              ? 'h-11 w-11 border-violet-500 bg-violet-500/12'
              : 'h-8 w-8 border-slate-400/70 dark:border-slate-500/70 bg-transparent'
        }`}
      >
        {label && (
          <span className="text-[10px] font-bold tracking-tight whitespace-nowrap">
            {label}
          </span>
        )}
      </div>
      <div
        ref={dotRef}
        aria-hidden="true"
        className={`pointer-events-none fixed left-0 top-0 z-[91] h-1.5 w-1.5 rounded-full bg-violet-600 dark:bg-violet-400 transition-opacity duration-150 ${
          label ? 'opacity-0' : 'opacity-100'
        }`}
      />
    </>
  );
};
