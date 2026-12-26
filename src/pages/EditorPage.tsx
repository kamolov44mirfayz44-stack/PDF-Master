import React, { useState, useRef } from 'react';
import { PDFDocument, degrees } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  UploadCloud,
  Type,
  ImagePlus,
  PenTool,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Trash2,
  ArrowUp,
  ArrowDown,
  Download,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  Plus,
} from 'lucide-react';
import { SignaturePad } from '../components/SignaturePad.tsx';
import { triggerDownload } from '../lib/pdfEngine.ts';
import { recordHistoryEntry } from '../lib/firestoreService.ts';
import { useApp } from '../context/AppContext.tsx';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

interface EditorPageMeta {
  id: string;
  sourceIndex: number; // -1 for blank page
  rotation: number;
  previewUrl: string;
  width: number;
  height: number;
}

interface EditorOverlay {
  id: string;
  pageId: string;
  kind: 'text' | 'image' | 'signature';
  xPct: number;
  yPct: number;
  text?: string;
  fontSize?: number;
  color?: string;
  dataUrl?: string;
  widthPct?: number;
}

function renderTextPng(text: string, fontSize: number, color: string) {
  const scale = 3;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  ctx.font = `600 ${fontSize * scale}px "DM Sans", Arial, sans-serif`;
  const lines = text.split('\n');
  const maxW = Math.max(40, ...lines.map((l) => ctx.measureText(l || ' ').width));
  const lh = fontSize * scale * 1.28;
  c.width = Math.ceil(maxW + 16 * scale);
  c.height = Math.ceil(lines.length * lh + 10 * scale);
  ctx.font = `600 ${fontSize * scale}px "DM Sans", Arial, sans-serif`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, 8 * scale, 5 * scale + i * lh));
  const url = c.toDataURL('image/png');
  const bytes = Uint8Array.from(atob(url.split(',')[1]), (ch) => ch.charCodeAt(0));
  return { bytes, width: c.width / scale, height: c.height / scale };
}

export const EditorPage: React.FC = () => {
  const { firebaseUser, showToast, refreshProfile } = useApp();
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceBytes, setSourceBytes] = useState<Uint8Array | null>(null);
  const [pages, setPages] = useState<EditorPageMeta[]>([]);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [overlays, setOverlays] = useState<EditorOverlay[]>([]);
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [signModalOpen, setSignModalOpen] = useState(false);
  const [draftSig, setDraftSig] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const draggingRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const activePage = pages.find((p) => p.id === activePageId) ?? pages[0] ?? null;
  const activeIdx = activePage ? pages.findIndex((p) => p.id === activePage.id) : 0;
  const pageOverlays = activePage
    ? overlays.filter((o) => o.pageId === activePage.id)
    : [];
  const selectedOverlay = overlays.find((o) => o.id === selectedOverlayId) ?? null;

  const loadPdfFile = async (file: File) => {
    setLoading(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
      const built: EditorPageMeta[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const origVp = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        built.push({
          id: `pg_${Date.now()}_${i}`,
          sourceIndex: i - 1,
          rotation: 0,
          previewUrl: canvas.toDataURL('image/jpeg', 0.85),
          width: origVp.width,
          height: origVp.height,
        });
      }
      await doc.cleanup();
      setSourceFile(file);
      setSourceBytes(bytes);
      setPages(built);
      setActivePageId(built[0]?.id ?? null);
      setOverlays([]);
      setSelectedOverlayId(null);
    } catch {
      showToast('PDF faylni ochib bo‘lmadi. Fayl parollangan yoki buzilgan.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const addBlankPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 595;
    canvas.height = 842;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 595, 842);
    const id = `blank_${Date.now()}`;
    const blank: EditorPageMeta = {
      id,
      sourceIndex: -1,
      rotation: 0,
      previewUrl: canvas.toDataURL('image/png'),
      width: 595.28,
      height: 841.89,
    };
    setPages((prev) => [...prev, blank]);
    setActivePageId(id);
  };

  const movePage = (idx: number, dir: -1 | 1) => {
    setPages((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const rotateActivePage = (pageId: string) => {
    setPages((prev) =>
      prev.map((p) => (p.id === pageId ? { ...p, rotation: (p.rotation + 90) % 360 } : p)),
    );
  };

  const deletePage = (pageId: string) => {
    if (pages.length <= 1) {
      showToast('Kamida bitta sahifa qolishi kerak.', 'info');
      return;
    }
    const next = pages.filter((p) => p.id !== pageId);
    setPages(next);
    setOverlays((prev) => prev.filter((o) => o.pageId !== pageId));
    if (activePageId === pageId) setActivePageId(next[0].id);
  };

  const addTextOverlay = () => {
    if (!activePage) return;
    const id = `ov_${Date.now()}`;
    setOverlays((prev) => [
      ...prev,
      {
        id,
        pageId: activePage.id,
        kind: 'text',
        xPct: 20,
        yPct: 20,
        text: 'Yangi matn',
        fontSize: 20,
        color: '#1E1B4B',
      },
    ]);
    setSelectedOverlayId(id);
  };

  const addImageFile = (file: File | undefined) => {
    if (!file || !activePage) return;
    const reader = new FileReader();
    reader.onload = () => {
      const id = `ov_${Date.now()}`;
      setOverlays((prev) => [
        ...prev,
        {
          id,
          pageId: activePage.id,
          kind: 'image',
          xPct: 22,
          yPct: 28,
          dataUrl: String(reader.result),
          widthPct: 26,
        },
      ]);
      setSelectedOverlayId(id);
    };
    reader.readAsDataURL(file);
  };

  const confirmSignature = () => {
    if (!draftSig || !activePage) return;
    const id = `ov_${Date.now()}`;
    setOverlays((prev) => [
      ...prev,
      {
        id,
        pageId: activePage.id,
        kind: 'signature',
        xPct: 55,
        yPct: 72,
        dataUrl: draftSig,
        widthPct: 26,
      },
    ]);
    setSelectedOverlayId(id);
    setSignModalOpen(false);
    setDraftSig(null);
  };

  const onOverlayPointerDown = (e: React.PointerEvent, ov: EditorOverlay) => {
    e.stopPropagation();
    setSelectedOverlayId(ov.id);
    draggingRef.current = {
      id: ov.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: ov.xPct,
      origY: ov.yPct,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onOverlayPointerMove = (e: React.PointerEvent) => {
    const drag = draggingRef.current;
    const stage = stageRef.current;
    if (!drag || !stage) return;
    const rect = stage.getBoundingClientRect();
    const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startY) / rect.height) * 100;
    setOverlays((prev) =>
      prev.map((o) =>
        o.id === drag.id
          ? {
              ...o,
              xPct: Math.max(0, Math.min(92, drag.origX + dxPct)),
              yPct: Math.max(0, Math.min(92, drag.origY + dyPct)),
            }
          : o,
      ),
    );
  };

  const onOverlayPointerUp = () => {
    draggingRef.current = null;
  };

  const exportEditedPdf = async () => {
    if (pages.length === 0) return;
    setExporting(true);
    try {
      const outPdf = await PDFDocument.create();
      const srcDoc = sourceBytes ? await PDFDocument.load(sourceBytes) : null;

      for (const pMeta of pages) {
        let page;
        if (pMeta.sourceIndex >= 0 && srcDoc) {
          const [copied] = await outPdf.copyPages(srcDoc, [pMeta.sourceIndex]);
          const origRot = copied.getRotation().angle;
          copied.setRotation(degrees((origRot + pMeta.rotation) % 360));
          page = outPdf.addPage(copied);
        } else {
          page = outPdf.addPage([pMeta.width, pMeta.height]);
        }

        const { width, height } = page.getSize();
        const items = overlays.filter((o) => o.pageId === pMeta.id);

        for (const ov of items) {
          if (ov.kind === 'text' && ov.text) {
            const imgData = renderTextPng(ov.text, ov.fontSize || 20, ov.color || '#1E1B4B');
            const png = await outPdf.embedPng(imgData.bytes);
            const x = (ov.xPct / 100) * width;
            const y = height - (ov.yPct / 100) * height - imgData.height;
            page.drawImage(png, { x, y, width: imgData.width, height: imgData.height });
          } else if (ov.dataUrl) {
            const isPng = ov.dataUrl.startsWith('data:image/png');
            const raw = Uint8Array.from(atob(ov.dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
            const embedded = isPng ? await outPdf.embedPng(raw) : await outPdf.embedJpg(raw);
            const targetW = ((ov.widthPct || 25) / 100) * width;
            const targetH = targetW * (embedded.height / embedded.width);
            const x = (ov.xPct / 100) * width;
            const y = height - (ov.yPct / 100) * height - targetH;
            page.drawImage(embedded, { x, y, width: targetW, height: targetH });
          }
        }
      }

      const outBytes = await outPdf.save();
      const copy = new Uint8Array(outBytes.byteLength);
      copy.set(outBytes);
      const blob = new Blob([copy], { type: 'application/pdf' });
      const outName = `${(sourceFile?.name || 'hujjat').replace(/\.pdf$/i, '')}_tahrirlangan.pdf`;
      triggerDownload(blob, outName);
      showToast('Tahrirlangan PDF yuklab olindi!', 'success');

      if (firebaseUser) {
        await recordHistoryEntry({
          toolId: 'edit-pdf',
          toolName: 'PDFni tahrirlash',
          fileName: sourceFile?.name || 'yangi_hujjat.pdf',
          outputFileName: outName,
          originalSize: sourceFile?.size || 0,
          outputSize: blob.size,
          pageCount: pages.length,
          status: 'completed',
        }).catch(() => undefined);
        void refreshProfile();
      }
    } catch (err) {
      console.error(err);
      showToast('Eksport qilishda xatolik yuz berdi.', 'error');
    } finally {
      setExporting(false);
    }
  };

  if (pages.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-16 animate-fade-in text-center">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          PDF Editor
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 mt-2 mb-8">
          Hujjatni oching va sahifalarni tartiblang, aylantiring, matn, rasm hamda elektron imzo joylashtiring.
        </p>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) void loadPdfFile(f);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          className="rounded-3xl border-2 border-dashed border-violet-300 dark:border-violet-800 bg-white dark:bg-[#131122] p-12 cursor-pointer hover:border-violet-500 transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void loadPdfFile(f);
            }}
          />
          {loading ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-violet-600" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Sahifalar yuklanmoqda...
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-lg shadow-violet-600/20">
                <UploadCloud className="h-7 w-7" />
              </div>
              <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                PDF faylni tanlang yoki tashlang
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Brauzer ichida tezkor vizual tahrirlash
              </p>
            </div>
          )}
        </div>

        <button
          onClick={addBlankPage}
          className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-violet-600 dark:text-violet-400 hover:underline"
        >
          <Plus className="h-4 w-4" />
          Bo‘sh sahifadan boshlash
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)] bg-slate-100 dark:bg-[#0B0A14]">
      {/* Editor Toolbar */}
      <div className="sticky top-16 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#131122]/95 backdrop-blur px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            onClick={addTextOverlay}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-violet-400 whitespace-nowrap"
          >
            <Type className="h-3.5 w-3.5 text-violet-600" />
            Matn
          </button>
          <button
            onClick={() => imgInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-violet-400 whitespace-nowrap"
          >
            <ImagePlus className="h-3.5 w-3.5 text-violet-600" />
            Rasm
          </button>
          <input
            ref={imgInputRef}
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={(e) => {
              addImageFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            onClick={() => setSignModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-violet-400 whitespace-nowrap"
          >
            <PenTool className="h-3.5 w-3.5 text-violet-600" />
            Imzo
          </button>
          <button
            onClick={addBlankPage}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-violet-400 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-violet-600" />
            Sahifa
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1 py-0.5">
            <button
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-violet-600"
              aria-label="Kichraytirish"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-12 text-center font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-violet-600"
              aria-label="Kattalashtirish"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            onClick={() => void exportEditedPdf()}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            PDF yuklab olish
          </button>
        </div>
      </div>

      {/* 3-pane Studio Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* Left: Thumbnails */}
        <aside className="lg:col-span-2 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#100E1B] p-3 overflow-y-auto max-h-56 lg:max-h-[calc(100vh-8rem)]">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3 px-1">
            Sahifalar ({pages.length})
          </p>
          <div className="flex lg:flex-col gap-3">
            {pages.map((p, idx) => (
              <div
                key={p.id}
                onClick={() => setActivePageId(p.id)}
                className={`shrink-0 w-28 lg:w-full rounded-xl border p-2 cursor-pointer transition-all ${
                  activePage?.id === p.id
                    ? 'border-violet-600 bg-violet-50/70 dark:bg-violet-950/40'
                    : 'border-slate-200 dark:border-slate-800 hover:border-violet-300'
                }`}
              >
                <div className="overflow-hidden rounded bg-white aspect-[3/4] flex items-center justify-center">
                  <img
                    src={p.previewUrl}
                    alt={`Sahifa ${idx + 1}`}
                    className="max-h-full max-w-full object-contain transition-transform"
                    style={{ transform: `rotate(${p.rotation}deg)` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                  <span className="font-mono tabular-nums">{idx + 1}</span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        movePage(idx, -1);
                      }}
                      disabled={idx === 0}
                      className="p-0.5 hover:text-violet-600 disabled:opacity-30"
                      title="Oldinga"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        movePage(idx, 1);
                      }}
                      disabled={idx === pages.length - 1}
                      className="p-0.5 hover:text-violet-600 disabled:opacity-30"
                      title="Keyinga"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        rotateActivePage(p.id);
                      }}
                      className="p-0.5 hover:text-violet-600"
                      title="Aylantirish"
                    >
                      <RotateCw className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deletePage(p.id);
                      }}
                      className="p-0.5 hover:text-rose-600"
                      title="O‘chirish"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Center: Interactive Canvas */}
        <main
          className="lg:col-span-7 overflow-auto p-6 flex flex-col items-center gap-4"
          onClick={() => setSelectedOverlayId(null)}
        >
          {activePage && (
            <>
              <div
                ref={stageRef}
                className="relative bg-white shadow-xl border border-slate-200 dark:border-slate-700 select-none overflow-hidden"
                style={{
                  width: `${Math.round(520 * zoom)}px`,
                  maxWidth: '100%',
                  aspectRatio: `${activePage.width} / ${activePage.height}`,
                }}
              >
                <img
                  src={activePage.previewUrl}
                  alt="Faol sahifa"
                  draggable={false}
                  className="h-full w-full object-contain pointer-events-none transition-transform"
                  style={{ transform: `rotate(${activePage.rotation}deg)` }}
                />

                {pageOverlays.map((ov) => (
                  <div
                    key={ov.id}
                    onPointerDown={(e) => onOverlayPointerDown(e, ov)}
                    onPointerMove={onOverlayPointerMove}
                    onPointerUp={onOverlayPointerUp}
                    onPointerCancel={onOverlayPointerUp}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      left: `${ov.xPct}%`,
                      top: `${ov.yPct}%`,
                      width: ov.kind === 'text' ? 'auto' : `${ov.widthPct || 25}%`,
                      cursor: 'move',
                    }}
                    className={`rounded border-2 px-1 py-0.5 touch-none ${
                      selectedOverlayId === ov.id
                        ? 'border-violet-600 bg-violet-500/5'
                        : 'border-transparent hover:border-violet-400/70'
                    }`}
                  >
                    {ov.kind === 'text' ? (
                      <span
                        className="whitespace-pre font-semibold leading-tight block"
                        style={{
                          fontSize: `${Math.max(10, (ov.fontSize || 20) * zoom * 0.85)}px`,
                          color: ov.color || '#1E1B4B',
                        }}
                      >
                        {ov.text}
                      </span>
                    ) : (
                      <img
                        src={ov.dataUrl}
                        alt="Element"
                        draggable={false}
                        className="w-full h-auto pointer-events-none"
                      />
                    )}
                  </div>
                ))}
              </div>

              {/* Page navigation pill */}
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] px-3 py-1.5 text-xs">
                <button
                  disabled={activeIdx <= 0}
                  onClick={() => setActivePageId(pages[activeIdx - 1].id)}
                  className="p-1 text-slate-600 dark:text-slate-300 disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {activeIdx + 1} / {pages.length}
                </span>
                <button
                  disabled={activeIdx >= pages.length - 1}
                  onClick={() => setActivePageId(pages[activeIdx + 1].id)}
                  className="p-1 text-slate-600 dark:text-slate-300 disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </main>

        {/* Right: Element Inspector */}
        <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#100E1B] p-5 space-y-4">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
            Element sozlamalari
          </h2>

          {!selectedOverlay ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Yuqori paneldan <strong>Matn</strong>, <strong>Rasm</strong> yoki <strong>Imzo</strong> qo‘shing, so‘ng sahifada sudrab kerakli joyga joylashtiring.
            </p>
          ) : (
            <div className="space-y-4">
              {selectedOverlay.kind === 'text' && (
                <>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Matn
                    </span>
                    <textarea
                      rows={3}
                      value={selectedOverlay.text || ''}
                      onChange={(e) =>
                        setOverlays((prev) =>
                          prev.map((o) =>
                            o.id === selectedOverlay.id ? { ...o, text: e.target.value } : o,
                          ),
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-500">
                        Hajm: {selectedOverlay.fontSize || 20}px
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={64}
                        value={selectedOverlay.fontSize || 20}
                        onChange={(e) =>
                          setOverlays((prev) =>
                            prev.map((o) =>
                              o.id === selectedOverlay.id
                                ? { ...o, fontSize: Number(e.target.value) }
                                : o,
                            ),
                          )
                        }
                        className="w-full accent-violet-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-500">Rang</span>
                      <input
                        type="color"
                        value={selectedOverlay.color || '#1E1B4B'}
                        onChange={(e) =>
                          setOverlays((prev) =>
                            prev.map((o) =>
                              o.id === selectedOverlay.id ? { ...o, color: e.target.value } : o,
                            ),
                          )
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 cursor-pointer"
                      />
                    </label>
                  </div>
                </>
              )}

              {(selectedOverlay.kind === 'image' || selectedOverlay.kind === 'signature') && (
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">
                    Kenglik: {selectedOverlay.widthPct || 25}%
                  </span>
                  <input
                    type="range"
                    min={8}
                    max={80}
                    value={selectedOverlay.widthPct || 25}
                    onChange={(e) =>
                      setOverlays((prev) =>
                        prev.map((o) =>
                          o.id === selectedOverlay.id
                            ? { ...o, widthPct: Number(e.target.value) }
                            : o,
                        ),
                      )
                    }
                    className="w-full accent-violet-600"
                  />
                </label>
              )}

              <button
                onClick={() => {
                  setOverlays((prev) => prev.filter((o) => o.id !== selectedOverlay.id));
                  setSelectedOverlayId(null);
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Elementni o‘chirish
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* Signature Modal */}
      {signModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Elektron imzo qo‘yish
              </h3>
              <button
                onClick={() => setSignModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SignaturePad value={draftSig} onChange={setDraftSig} />
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSignModalOpen(false)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                Bekor qilish
              </button>
              <button
                disabled={!draftSig}
                onClick={confirmSignature}
                className="rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white px-5 py-2 text-sm font-semibold"
              >
                Sahifaga qo‘yish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
