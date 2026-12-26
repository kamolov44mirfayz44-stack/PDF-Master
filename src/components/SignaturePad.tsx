import React, { useRef, useState, useEffect } from 'react';
import { Trash2, Upload, PenTool, Type } from 'lucide-react';

interface SignaturePadProps {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({ value, onChange }) => {
  const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const [typedText, setTypedText] = useState('');
  const [color, setColor] = useState('#1E1B4B');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
  }, [color, tab]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const p = getPos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current || !canvasRef.current) return;
    drawingRef.current = false;
    onChange(canvasRef.current.toDataURL('image/png'));
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    onChange(null);
  };

  const renderTypedSignature = (text: string, strokeColor: string) => {
    setTypedText(text);
    if (!text.trim()) {
      onChange(null);
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 180;
    const ctx = canvas.getContext('2d')!;
    ctx.font = 'italic 600 72px Georgia, "Times New Roman", serif';
    ctx.fillStyle = strokeColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 300, 95);
    onChange(canvas.toDataURL('image/png'));
  };

  const handleUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
        {[
          { id: 'draw' as const, label: 'Chizish', icon: PenTool },
          { id: 'type' as const, label: 'Matn', icon: Type },
          { id: 'upload' as const, label: 'Rasm', icon: Upload },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-white dark:bg-[#131122] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
        <span>Rang:</span>
        {['#1E1B4B', '#6D28D9', '#0F172A', '#1D4ED8'].map((hex) => (
          <button
            key={hex}
            type="button"
            onClick={() => {
              setColor(hex);
              if (tab === 'type' && typedText) renderTypedSignature(typedText, hex);
            }}
            aria-label={`Rang ${hex}`}
            className={`h-6 w-6 rounded-full border-2 transition-transform ${
              color === hex ? 'border-violet-600 scale-110' : 'border-transparent'
            }`}
            style={{ backgroundColor: hex }}
          />
        ))}
      </div>

      {tab === 'draw' && (
        <div className="relative rounded-xl border border-slate-200 dark:border-slate-700 bg-white overflow-hidden">
          <canvas
            ref={canvasRef}
            width={600}
            height={180}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="h-36 w-full touch-none cursor-crosshair"
          />
          <button
            type="button"
            onClick={clearCanvas}
            className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700"
          >
            <Trash2 className="h-3 w-3" />
            Tozalash
          </button>
          {!value && (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400">
              Imzongizni shu yerga chizing
            </span>
          )}
        </div>
      )}

      {tab === 'type' && (
        <div className="space-y-2">
          <input
            type="text"
            value={typedText}
            onChange={(e) => renderTypedSignature(e.target.value, color)}
            placeholder="Ismingizni yozing..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
          />
          {value && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-3 flex justify-center">
              <img src={value} alt="Yozilgan imzo" className="max-h-20 object-contain" />
            </div>
          )}
        </div>
      )}

      {tab === 'upload' && (
        <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-5 cursor-pointer hover:border-violet-400 transition-colors">
          <Upload className="h-5 w-5 text-violet-600" />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Imzo rasmini yuklang (PNG/JPG)
          </span>
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => handleUpload(e.target.files?.[0])}
            className="hidden"
          />
          {value && (
            <img src={value} alt="Yuklangan imzo" className="mt-2 max-h-16 object-contain bg-white rounded p-1" />
          )}
        </label>
      )}
    </div>
  );
};
