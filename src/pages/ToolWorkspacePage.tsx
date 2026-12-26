import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  UploadCloud,
  File as FileIcon,
  X,
  ArrowUp,
  ArrowDown,
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Copy,
  Star,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { getToolBySlug, formatBytes } from '../data/tools.ts';
import type { ToolResult } from '../types/index.ts';
import { useApp } from '../context/AppContext.tsx';
import { ToolIcon } from '../components/ToolIcon.tsx';
import { SignaturePad } from '../components/SignaturePad.tsx';
import { recordHistoryEntry } from '../lib/firestoreService.ts';
import {
  PAGE_SIZES,
  imagesToPdf,
  wordToPdf,
  excelToPdf,
  pptToPdf,
  pdfToWord,
  pdfToImages,
  mergePdfs,
  splitPdf,
  compressPdf,
  rotatePdf,
  rebuildPdfWithPageOrder,
  addTextToPdf,
  addImageOrSignatureToPdf,
  protectPdf,
  unlockPdf,
  readPdfMetadata,
  updatePdfMetadata,
  extractTextFromPdf,
  runOcr,
  addPageNumbers,
  addWatermark,
  resizePdf,
  preparePrintReadyPdf,
  renderPdfThumbnails,
  triggerDownload,
} from '../lib/pdfEngine.ts';

export const ToolWorkspacePage: React.FC<{ slug: string }> = ({ slug }) => {
  const {
    navigate,
    pendingFile,
    setPendingFile,
    profile,
    firebaseUser,
    toggleFavorite,
    toolConfigs,
    plans,
    settings,
    refreshProfile,
    showToast,
  } = useApp();

  const tool = getToolBySlug(slug);
  const cfg = tool ? toolConfigs[tool.id] : undefined;
  const isDisabled = cfg ? !cfg.enabled : false;

  const currentPlan =
    plans.find((p) => p.planId === (profile?.planId ?? 'free')) ?? plans[0];
  const maxMb = firebaseUser
    ? currentPlan?.maxFileSizeMb ?? settings.defaultMaxFileSizeMb
    : settings.defaultMaxFileSizeMb;

  const [files, setFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [deletedPages, setDeletedPages] = useState<number[]>([]);
  const [thumbLoading, setThumbLoading] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ToolResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Per-tool settings state
  const [pageSize, setPageSize] = useState('A4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [margin, setMargin] = useState(24);
  const [imgScale, setImgScale] = useState(2.0);
  const [imgQuality, setImgQuality] = useState(0.9);
  const [splitMode, setSplitMode] = useState<'range' | 'each' | 'chunk'>('range');
  const [splitRange, setSplitRange] = useState('1-2');
  const [chunkSize, setChunkSize] = useState(2);
  const [compressLevel, setCompressLevel] = useState<'low' | 'medium' | 'high'>('medium');
  const [rotateAngle, setRotateAngle] = useState(90);
  const [targetPages, setTargetPages] = useState('');
  const [overlayText, setOverlayText] = useState('PDF MASTER bilan tayyorlandi');
  const [fontSize, setFontSize] = useState(24);
  const [color, setColor] = useState('#5B21B6');
  const [xPercent, setXPercent] = useState(12);
  const [yPercent, setYPercent] = useState(18);
  const [widthPercent, setWidthPercent] = useState(28);
  const [opacity, setOpacity] = useState(0.95);
  const [overlayImgUrl, setOverlayImgUrl] = useState<string | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(true);
  const [meta, setMeta] = useState({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: 'PDF MASTER',
    producer: 'PDF MASTER',
  });
  const [ocrLang, setOcrLang] = useState<'uzb' | 'eng' | 'rus'>('uzb');
  const [numPos, setNumPos] = useState<
    'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left'
  >('bottom-center');
  const [numFormat, setNumFormat] = useState<'number' | 'of' | 'uz'>('of');
  const [numStart, setNumStart] = useState(1);
  const [wmText, setWmText] = useState('MAXFIY');
  const [wmAngle, setWmAngle] = useState(35);
  const [wmOpacity, setWmOpacity] = useState(0.22);
  const [wmTiled, setWmTiled] = useState(false);
  const [cropMarks, setCropMarks] = useState(true);
  const [grayscale, setGrayscale] = useState(false);
  const [marginMm, setMarginMm] = useState(10);

  // Pick up smart file routed from homepage
  useEffect(() => {
    if (pendingFile && tool) {
      handleAddFiles([pendingFile]);
      setPendingFile(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    // Load metadata / thumbnails when single PDF added for visual tools
    const f = files[0];
    if (!f || !tool) return;
    const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) return;

    if (tool.id === 'metadata-pdf') {
      readPdfMetadata(f)
        .then((m) =>
          setMeta({
            title: m.title,
            author: m.author,
            subject: m.subject,
            keywords: m.keywords,
            creator: m.creator || 'PDF MASTER',
            producer: m.producer || 'PDF MASTER',
          }),
        )
        .catch(() => setError('Metadata o‘qishda xatolik (fayl parollangan bo‘lishi mumkin).'));
    }

    if (['reorder-pdf', 'delete-pdf-pages', 'split-pdf', 'rotate-pdf'].includes(tool.id)) {
      setThumbLoading(true);
      renderPdfThumbnails(f, 180)
        .then((urls) => {
          setThumbnails(urls);
          setPageOrder(urls.map((_, i) => i));
          setDeletedPages([]);
        })
        .catch(() => {
          setThumbnails([]);
        })
        .finally(() => setThumbLoading(false));
    }
  }, [files, tool]);

  if (!tool) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-2">
          Vosita topilmadi
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Bu sahifa mavjud emas yoki ko‘chirilgan.
        </p>
        <button
          onClick={() => navigate('/tools')}
          className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Barcha vositalarga qaytish
        </button>
      </div>
    );
  }

  const isFav = profile?.favoriteTools.includes(tool.id) ?? false;

  const validateAndAccept = (incoming: File[]): File[] => {
    const valid: File[] = [];
    const maxBytes = maxMb * 1024 * 1024;
    for (const f of incoming) {
      if (f.size === 0) {
        setError(`"${f.name}" bo‘sh fayl.`);
        continue;
      }
      if (f.size > maxBytes) {
        setError(
          `"${f.name}" hajmi (${formatBytes(f.size)}) tarif limitingizdan (${maxMb} MB) katta.`,
        );
        continue;
      }
      valid.push(f);
    }
    return valid;
  };

  const handleAddFiles = (incoming: File[]) => {
    setError(null);
    setResult(null);
    const valid = validateAndAccept(incoming);
    if (valid.length === 0) return;
    if (tool.multiple) {
      setFiles((prev) => [...prev, ...valid]);
    } else {
      setFiles([valid[0]]);
    }
  };

  const moveFile = (idx: number, dir: -1 | 1) => {
    setFiles((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const movePageOrder = (idx: number, dir: -1 | 1) => {
    setPageOrder((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const toggleDeletePage = (pageIdxZero: number) => {
    setDeletedPages((prev) =>
      prev.includes(pageIdxZero)
        ? prev.filter((p) => p !== pageIdxZero)
        : [...prev, pageIdxZero],
    );
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setProcessing(false);
    setStage('Bekor qilindi');
  };

  const handleRun = async () => {
    if (isDisabled) return;
    if (!settings.allowGuestProcessing && !firebaseUser) {
      setError('Amalni bajarish uchun tizimga kiring.');
      return;
    }
    if (profile?.isBlocked) {
      setError('Hisobingiz vaqtincha bloklangan. Admin bilan bog‘laning.');
      return;
    }
    if (firebaseUser && profile && profile.conversionsToday >= currentPlan.dailyLimit) {
      setError(
        `Kunlik limit (${currentPlan.dailyLimit} ta amal) tugadi. Pro tarifiga o‘ting yoki ertaga urining.`,
      );
      return;
    }
    if (files.length === 0) {
      setError('Avval kamida bitta fayl yuklang.');
      return;
    }

    setError(null);
    setResult(null);
    setProcessing(true);
    setProgress(5);
    setStage('Boshlanmoqda...');
    const controller = new AbortController();
    abortRef.current = controller;

    const onProg = (p: number, s: string) => {
      setProgress(p);
      setStage(s);
    };

    try {
      let res: ToolResult;
      switch (tool.id) {
        case 'img-to-pdf':
          res = await imagesToPdf(files, { pageSize, orientation, margin }, onProg, controller.signal);
          break;
        case 'word-to-pdf':
          res = await wordToPdf(files[0], onProg, controller.signal);
          break;
        case 'excel-to-pdf':
          res = await excelToPdf(files[0], { orientation }, onProg, controller.signal);
          break;
        case 'ppt-to-pdf':
          res = await pptToPdf(files[0], onProg, controller.signal);
          break;
        case 'pdf-to-word':
          res = await pdfToWord(files[0], onProg, controller.signal);
          break;
        case 'pdf-to-jpg':
          res = await pdfToImages(files[0], 'jpeg', { scale: imgScale, quality: imgQuality }, onProg, controller.signal);
          break;
        case 'pdf-to-png':
          res = await pdfToImages(files[0], 'png', { scale: imgScale, quality: 1 }, onProg, controller.signal);
          break;
        case 'merge-pdf':
          res = await mergePdfs(files, onProg, controller.signal);
          break;
        case 'split-pdf':
          res = await splitPdf(files[0], { mode: splitMode, range: splitRange, chunkSize }, onProg, controller.signal);
          break;
        case 'compress-pdf':
          res = await compressPdf(files[0], compressLevel, onProg, controller.signal);
          break;
        case 'rotate-pdf':
          res = await rotatePdf(files[0], { angle: rotateAngle, pageRange: targetPages }, onProg);
          break;
        case 'reorder-pdf':
          res = await rebuildPdfWithPageOrder(files[0], pageOrder, 'tartiblangan', onProg);
          break;
        case 'delete-pdf-pages': {
          const kept = pageOrder.filter((p) => !deletedPages.includes(p));
          res = await rebuildPdfWithPageOrder(files[0], kept, 'tozalangan', onProg);
          break;
        }
        case 'add-text-pdf':
          res = await addTextToPdf(
            files[0],
            { text: overlayText, xPercent, yPercent, fontSize, color, pageRange: targetPages },
            onProg,
          );
          break;
        case 'add-image-pdf':
          if (!overlayImgUrl) throw new Error('Qo‘shiladigan rasmni yuklang.');
          res = await addImageOrSignatureToPdf(
            files[0],
            overlayImgUrl,
            { xPercent, yPercent, widthPercent, opacity, pageRange: targetPages, suffix: 'rasmli' },
            onProg,
          );
          break;
        case 'sign-pdf':
          if (!signatureUrl) throw new Error('Avval imzo chizing, yozing yoki yuklang.');
          res = await addImageOrSignatureToPdf(
            files[0],
            signatureUrl,
            { xPercent, yPercent, widthPercent, opacity, pageRange: targetPages || '1', suffix: 'imzolangan' },
            onProg,
          );
          break;
        case 'protect-pdf':
          res = await protectPdf(
            files[0],
            { userPassword: password, ownerPassword, allowPrint, allowCopy },
            onProg,
          );
          break;
        case 'unlock-pdf':
          res = await unlockPdf(files[0], password, onProg, controller.signal);
          break;
        case 'metadata-pdf':
          res = await updatePdfMetadata(files[0], meta, onProg);
          break;
        case 'extract-text-pdf':
          res = await extractTextFromPdf(files[0], onProg, controller.signal);
          break;
        case 'ocr-pdf':
          res = await runOcr(files[0], ocrLang, onProg, controller.signal);
          break;
        case 'page-numbers-pdf':
          res = await addPageNumbers(
            files[0],
            { position: numPos, format: numFormat, startFrom: numStart, fontSize, color },
            onProg,
          );
          break;
        case 'watermark-pdf':
          res = await addWatermark(
            files[0],
            { text: wmText, fontSize, color, opacity: wmOpacity, angle: wmAngle, tiled: wmTiled },
            onProg,
          );
          break;
        case 'resize-pdf':
          res = await resizePdf(files[0], { targetSize: pageSize, orientation, margin }, onProg);
          break;
        case 'print-ready-pdf':
          res = await preparePrintReadyPdf(
            files[0],
            { targetSize: pageSize, cropMarks, grayscale, marginMm },
            onProg,
            controller.signal,
          );
          break;
        default:
          throw new Error('Bu vosita hali ulanmagan.');
      }

      setResult(res);
      showToast('Fayl muvaffaqiyatli tayyorlandi!', 'success');

      if (firebaseUser) {
        const origTotal = files.reduce((s, f) => s + f.size, 0);
        await recordHistoryEntry({
          toolId: tool.id,
          toolName: tool.name,
          fileName: files.length > 1 ? `${files[0].name} (+${files.length - 1})` : files[0].name,
          outputFileName: res.fileName,
          originalSize: origTotal,
          outputSize: res.blob.size,
          pageCount: res.pageCount,
          status: 'completed',
        }).catch(() => undefined);
        void refreshProfile();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Qayta ishlashda xatolik yuz berdi.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setProcessing(false);
    }
  };

  const resetAll = () => {
    setFiles([]);
    setThumbnails([]);
    setPageOrder([]);
    setDeletedPages([]);
    setResult(null);
    setError(null);
    setProgress(0);
    setStage('');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 animate-fade-in">
      {/* Header breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <button
          onClick={() => navigate('/tools')}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-violet-600 dark:hover:text-violet-400 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Barcha vositalar
        </button>

        <button
          onClick={() => void toggleFavorite(tool.id)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131122] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-amber-400 transition-colors"
        >
          <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
          {isFav ? 'Sevimlilarda' : 'Sevimlilarga qo‘shish'}
        </button>
      </div>

      {/* Tool Title */}
      <div className="flex items-start gap-4 mb-8">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-lg shadow-violet-600/20">
          <ToolIcon name={tool.iconName} className="h-7 w-7" />
        </div>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {tool.name}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            {tool.description}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Formatlar: {tool.acceptLabel} · Maksimal hajm: {maxMb} MB · Natija: {tool.outputLabel}
          </p>
        </div>
      </div>

      {isDisabled && (
        <div className="mb-6 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-900 dark:text-amber-200">
          Bu vosita administrator tomonidan vaqtincha o‘chirilgan.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Dropzone & Preview */}
        <div className="lg:col-span-7 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const list = Array.from(e.dataTransfer.files || []);
              if (list.length) handleAddFiles(list);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className={`rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-all ${
              dragActive
                ? 'border-violet-600 bg-violet-50/80 dark:bg-violet-950/40'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131122] hover:border-violet-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={tool.accept}
              multiple={tool.multiple}
              className="hidden"
              onChange={(e) => {
                const list = Array.from(e.target.files || []);
                if (list.length) handleAddFiles(list);
                e.target.value = '';
              }}
            />
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400">
              <UploadCloud className="h-6 w-6" />
            </div>
            <p className="font-display text-base font-bold text-slate-900 dark:text-white">
              {tool.multiple ? 'Fayllarni shu yerga tashlang' : 'Faylni shu yerga tashlang'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              yoki qurilmadan tanlang ({tool.acceptLabel})
            </p>
          </div>

          {/* Selected files list */}
          {files.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Tanlangan fayllar ({files.length})
                </h2>
                <button
                  onClick={resetAll}
                  className="text-xs font-medium text-slate-500 hover:text-rose-600 transition-colors"
                >
                  Hammasini tozalash
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {files.map((f, idx) => (
                  <div key={`${f.name}-${idx}`} className="flex items-center gap-3 py-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400">
                      <FileIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {f.name}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatBytes(f.size)}
                      </p>
                    </div>
                    {tool.multiple && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveFile(idx, -1)}
                          disabled={idx === 0}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                          title="Yuqoriga"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveFile(idx, 1)}
                          disabled={idx === files.length - 1}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                          title="Pastga"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      title="Olib tashlash"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Visual Page Thumbnail Grid for reorder/delete/split/rotate */}
          {(thumbLoading || thumbnails.length > 0) && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Sahifalar ko‘rinishi ({thumbnails.length})
                </h2>
                {tool.id === 'delete-pdf-pages' && deletedPages.length > 0 && (
                  <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    O‘chiriladi: {deletedPages.length} ta
                  </span>
                )}
              </div>
              {thumbLoading ? (
                <div className="flex items-center justify-center py-8 gap-2 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-violet-600" />
                  Sahifalar chizilmoqda...
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {pageOrder.map((origIdx, displayIdx) => {
                    const isDeleted = deletedPages.includes(origIdx);
                    return (
                      <div
                        key={origIdx}
                        onClick={() => {
                          if (tool.id === 'delete-pdf-pages') toggleDeletePage(origIdx);
                        }}
                        className={`rounded-xl border p-2 transition-all ${
                          tool.id === 'delete-pdf-pages' ? 'cursor-pointer' : ''
                        } ${
                          isDeleted
                            ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30 opacity-60'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50'
                        }`}
                      >
                        <img
                          src={thumbnails[origIdx]}
                          alt={`Sahifa ${origIdx + 1}`}
                          className="w-full aspect-[3/4] object-contain bg-white rounded-lg"
                        />
                        <div className="mt-2 flex items-center justify-between text-xs">
                          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {origIdx + 1}
                          </span>
                          {tool.id === 'reorder-pdf' && (
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  movePageOrder(displayIdx, -1);
                                }}
                                disabled={displayIdx === 0}
                                className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  movePageOrder(displayIdx, 1);
                                }}
                                disabled={displayIdx === pageOrder.length - 1}
                                className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                          {tool.id === 'delete-pdf-pages' && (
                            <Trash2
                              className={`h-3.5 w-3.5 ${
                                isDeleted ? 'text-rose-600' : 'text-slate-400'
                              }`}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Error banner */}
          {error && (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-800 dark:text-rose-200">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-rose-600" />
              <p>{error}</p>
            </div>
          )}

          {/* Progress indicator */}
          {processing && (
            <div className="rounded-2xl border border-violet-200 dark:border-violet-800 bg-white dark:bg-[#131122] p-5 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-900 dark:text-white flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-violet-600" />
                  {stage}
                </span>
                <span className="font-mono tabular-nums font-semibold text-violet-700 dark:text-violet-300">
                  {progress}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-600 to-purple-500 transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <button
                type="button"
                onClick={handleCancel}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Bekor qilish
              </button>
            </div>
          )}

          {/* Ready result download panel */}
          {result && (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Tayyor! Fayl yuklab olishga shay
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 break-all">
                    {result.fileName} · {formatBytes(result.blob.size)} · {result.pageCount} sahifa
                  </p>
                  {result.note && (
                    <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 mt-1.5">
                      {result.note}
                    </p>
                  )}
                </div>
              </div>

              {result.previewUrls && result.previewUrls.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {result.previewUrls.map((u, idx) => (
                    <img
                      key={idx}
                      src={u}
                      alt={`Natija ${idx + 1}`}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white aspect-[3/4] object-contain"
                    />
                  ))}
                </div>
              )}

              {result.extractedText && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Ajratib olingan matn
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(result.extractedText || '');
                        showToast('Matn nusxalandi!', 'success');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 dark:text-violet-400 hover:underline"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Nusxalash
                    </button>
                  </div>
                  <textarea
                    readOnly
                    value={result.extractedText}
                    rows={8}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131122] p-3 text-xs font-mono text-slate-800 dark:text-slate-200"
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => triggerDownload(result.blob, result.fileName)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 text-sm font-semibold transition-colors"
                >
                  <Download className="h-4 w-4" />
                  Yuklab olish
                </button>
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131122] px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  <RotateCcw className="h-4 w-4" />
                  Yangi fayl
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Settings Inspector */}
        <aside className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131122] p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
            Sozlamalar
          </h2>

          {/* Dynamic controls per tool */}
          {(tool.id === 'img-to-pdf' || tool.id === 'resize-pdf') && (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Sahifa o‘lchami
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  {tool.id === 'img-to-pdf' && <option value="Fit">Rasm o‘lchamiga mos</option>}
                  {Object.entries(PAGE_SIZES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Yo‘nalish
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'portrait' as const, label: 'Tik (Kitob)' },
                    { id: 'landscape' as const, label: 'Yotiq (Albom)' },
                  ].map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setOrientation(o.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                        orientation === o.id
                          ? 'border-violet-600 bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Hoshiya: {margin} pt
                </span>
                <input
                  type="range"
                  min={0}
                  max={72}
                  value={margin}
                  onChange={(e) => setMargin(Number(e.target.value))}
                  className="w-full accent-violet-600"
                />
              </label>
            </div>
          )}

          {tool.id === 'excel-to-pdf' && (
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Sahifa yo‘nalishi
              </span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'landscape' as const, label: 'Yotiq (Tavsiya)' },
                  { id: 'portrait' as const, label: 'Tik' },
                ].map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setOrientation(o.id)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      orientation === o.id
                        ? 'border-violet-600 bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </label>
          )}

          {(tool.id === 'pdf-to-jpg' || tool.id === 'pdf-to-png') && (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Ruxsat (Masshtab): {imgScale}x
                </span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.5}
                  value={imgScale}
                  onChange={(e) => setImgScale(Number(e.target.value))}
                  className="w-full accent-violet-600"
                />
              </label>
              {tool.id === 'pdf-to-jpg' && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    JPG sifati: {Math.round(imgQuality * 100)}%
                  </span>
                  <input
                    type="range"
                    min={0.4}
                    max={1}
                    step={0.05}
                    value={imgQuality}
                    onChange={(e) => setImgQuality(Number(e.target.value))}
                    className="w-full accent-violet-600"
                  />
                </label>
              )}
            </div>
          )}

          {tool.id === 'split-pdf' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'range' as const, label: 'Oraliq' },
                  { id: 'each' as const, label: 'Har bir' },
                  { id: 'chunk' as const, label: 'N tadan' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSplitMode(m.id)}
                    className={`rounded-xl border px-2 py-2 text-xs font-semibold ${
                      splitMode === m.id
                        ? 'border-violet-600 bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {splitMode === 'range' && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Sahifalar (masalan: 1-3, 5)
                  </span>
                  <input
                    type="text"
                    value={splitRange}
                    onChange={(e) => setSplitRange(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono"
                  />
                </label>
              )}
              {splitMode === 'chunk' && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Har bir fayldagi sahifalar soni
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={chunkSize}
                    onChange={(e) => setChunkSize(Math.max(1, Number(e.target.value)))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                  />
                </label>
              )}
            </div>
          )}

          {tool.id === 'compress-pdf' && (
            <div className="space-y-2.5">
              {[
                { id: 'low' as const, title: 'Yengil siqish', desc: 'Yuqori aniqlik saqlanadi' },
                { id: 'medium' as const, title: 'O‘rtacha siqish', desc: 'Eng yaxshi sifat va hajm balansi' },
                { id: 'high' as const, title: 'Kuchli siqish', desc: 'Minimal fayl hajmi' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCompressLevel(opt.id)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    compressLevel === opt.id
                      ? 'border-violet-600 bg-violet-50/70 dark:bg-violet-950/40'
                      : 'border-slate-200 dark:border-slate-700 hover:border-violet-300'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{opt.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{opt.desc}</p>
                </button>
              ))}
            </div>
          )}

          {tool.id === 'rotate-pdf' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {[90, 180, 270].map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setRotateAngle(a)}
                    className={`rounded-xl border py-2.5 text-sm font-semibold tabular-nums ${
                      rotateAngle === a
                        ? 'border-violet-600 bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {a}°
                  </button>
                ))}
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Sahifalar (bo‘sh = barchasi)
                </span>
                <input
                  type="text"
                  value={targetPages}
                  onChange={(e) => setTargetPages(e.target.value)}
                  placeholder="Masalan: 1, 3-5"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono"
                />
              </label>
            </div>
          )}

          {tool.id === 'add-text-pdf' && (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Matn</span>
                <textarea
                  rows={3}
                  value={overlayText}
                  onChange={(e) => setOverlayText(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Shrift: {fontSize}px</span>
                  <input
                    type="range"
                    min={10}
                    max={72}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="w-full accent-violet-600"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Rang</span>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">X joylashuv: {xPercent}%</span>
                  <input type="range" min={2} max={85} value={xPercent} onChange={(e) => setXPercent(Number(e.target.value))} className="w-full accent-violet-600" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Y joylashuv: {yPercent}%</span>
                  <input type="range" min={2} max={90} value={yPercent} onChange={(e) => setYPercent(Number(e.target.value))} className="w-full accent-violet-600" />
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Sahifalar (bo‘sh = barchasi)
                </span>
                <input
                  type="text"
                  value={targetPages}
                  onChange={(e) => setTargetPages(e.target.value)}
                  placeholder="Masalan: 1"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono"
                />
              </label>
            </div>
          )}

          {tool.id === 'add-image-pdf' && (
            <div className="space-y-4">
              <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 cursor-pointer hover:border-violet-400">
                <UploadCloud className="h-5 w-5 text-violet-600" />
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Qo‘shiladigan rasm yoki muhrni tanlang (PNG/JPG)
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const imgFile = e.target.files?.[0];
                    if (!imgFile) return;
                    const reader = new FileReader();
                    reader.onload = () => setOverlayImgUrl(String(reader.result));
                    reader.readAsDataURL(imgFile);
                  }}
                />
                {overlayImgUrl && (
                  <img src={overlayImgUrl} alt="Qo‘shiladigan rasm" className="max-h-20 object-contain rounded" />
                )}
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Kenglik: {widthPercent}%</span>
                  <input type="range" min={8} max={80} value={widthPercent} onChange={(e) => setWidthPercent(Number(e.target.value))} className="w-full accent-violet-600" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Shaffoflik: {Math.round(opacity * 100)}%</span>
                  <input type="range" min={0.1} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full accent-violet-600" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">X: {xPercent}%</span>
                  <input type="range" min={2} max={85} value={xPercent} onChange={(e) => setXPercent(Number(e.target.value))} className="w-full accent-violet-600" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Y: {yPercent}%</span>
                  <input type="range" min={2} max={85} value={yPercent} onChange={(e) => setYPercent(Number(e.target.value))} className="w-full accent-violet-600" />
                </label>
              </div>
              <input
                type="text"
                value={targetPages}
                onChange={(e) => setTargetPages(e.target.value)}
                placeholder="Sahifalar (bo‘sh = barchasi)"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono"
              />
            </div>
          )}

          {tool.id === 'sign-pdf' && (
            <div className="space-y-4">
              <SignaturePad value={signatureUrl} onChange={setSignatureUrl} />
              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">O‘lcham: {widthPercent}%</span>
                  <input type="range" min={10} max={60} value={widthPercent} onChange={(e) => setWidthPercent(Number(e.target.value))} className="w-full accent-violet-600" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Sahifa</span>
                  <input
                    type="text"
                    value={targetPages}
                    onChange={(e) => setTargetPages(e.target.value)}
                    placeholder="1"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-mono"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">X: {xPercent}%</span>
                  <input type="range" min={2} max={80} value={xPercent} onChange={(e) => setXPercent(Number(e.target.value))} className="w-full accent-violet-600" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Y: {yPercent}%</span>
                  <input type="range" min={2} max={90} value={yPercent} onChange={(e) => setYPercent(Number(e.target.value))} className="w-full accent-violet-600" />
                </label>
              </div>
            </div>
          )}

          {tool.id === 'protect-pdf' && (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Ochish paroli (majburiy)
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Kuchli parol kiriting"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Ega paroli (ixtiyoriy)
                </span>
                <input
                  type="password"
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  placeholder="Cheklovlarni o‘zgartirish paroli"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={allowPrint} onChange={(e) => setAllowPrint(e.target.checked)} className="accent-violet-600" />
                Chop etishga ruxsat berish
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={allowCopy} onChange={(e) => setAllowCopy(e.target.checked)} className="accent-violet-600" />
                Matn nusxalashga ruxsat berish
              </label>
            </div>
          )}

          {tool.id === 'unlock-pdf' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Faqat sizga ruxsat etilgan fayllar uchun. Amaldagi parolni kiritib parolsiz nusxa yarating.
              </p>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Amaldagi parol
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="PDF paroli"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
            </div>
          )}

          {tool.id === 'metadata-pdf' && (
            <div className="space-y-3">
              {[
                { key: 'title' as const, label: 'Sarlavha' },
                { key: 'author' as const, label: 'Muallif' },
                { key: 'subject' as const, label: 'Mavzu' },
                { key: 'keywords' as const, label: 'Kalit so‘zlar (vergul bilan)' },
                { key: 'creator' as const, label: 'Yaratuvchi dastur' },
              ].map((field) => (
                <label key={field.key} className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {field.label}
                  </span>
                  <input
                    type="text"
                    value={meta[field.key]}
                    onChange={(e) => setMeta({ ...meta, [field.key]: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                  />
                </label>
              ))}
            </div>
          )}

          {tool.id === 'ocr-pdf' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Tesseract OCR birinchi marta til paketini yuklab oladi. Natija matn sifatida ko‘rsatiladi va .TXT ko‘rinishida yuklanadi.
              </p>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Hujjat tili
                </span>
                <select
                  value={ocrLang}
                  onChange={(e) => setOcrLang(e.target.value as 'uzb' | 'eng' | 'rus')}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  <option value="uzb">O‘zbek (Lotin)</option>
                  <option value="eng">Ingliz tili (Lotin)</option>
                  <option value="rus">Rus tili (Kirill)</option>
                </select>
              </label>
            </div>
          )}

          {tool.id === 'page-numbers-pdf' && (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Joylashuv
                </span>
                <select
                  value={numPos}
                  onChange={(e) => setNumPos(e.target.value as typeof numPos)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  <option value="bottom-center">Pastki o‘rta</option>
                  <option value="bottom-right">Pastki o‘ng</option>
                  <option value="bottom-left">Pastki chap</option>
                  <option value="top-center">Yuqori o‘rta</option>
                  <option value="top-right">Yuqori o‘ng</option>
                  <option value="top-left">Yuqori chap</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Format</span>
                <select
                  value={numFormat}
                  onChange={(e) => setNumFormat(e.target.value as typeof numFormat)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  <option value="of">1 / 10</option>
                  <option value="number">1, 2, 3</option>
                  <option value="uz">Sahifa 1</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Boshlash</span>
                  <input
                    type="number"
                    min={1}
                    value={numStart}
                    onChange={(e) => setNumStart(Math.max(1, Number(e.target.value)))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Rang</span>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}

          {tool.id === 'watermark-pdf' && (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Watermark matni
                </span>
                <input
                  type="text"
                  value={wmText}
                  onChange={(e) => setWmText(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Hajm: {fontSize}px</span>
                  <input type="range" min={14} max={90} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-full accent-violet-600" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Shaffoflik: {Math.round(wmOpacity * 100)}%</span>
                  <input type="range" min={0.05} max={0.9} step={0.05} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} className="w-full accent-violet-600" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Burchak: {wmAngle}°</span>
                  <input type="range" min={-60} max={60} value={wmAngle} onChange={(e) => setWmAngle(Number(e.target.value))} className="w-full accent-violet-600" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-500">Rang</span>
                  <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 cursor-pointer" />
                </label>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={wmTiled} onChange={(e) => setWmTiled(e.target.checked)} className="accent-violet-600" />
                Butun sahifa bo‘ylab takrorlash
              </label>
            </div>
          )}

          {tool.id === 'print-ready-pdf' && (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Bosma formati
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  <option value="A4">A4 (210 × 297 mm)</option>
                  <option value="A3">A3 (297 × 420 mm)</option>
                  <option value="Letter">Letter</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Chetki maydon: {marginMm} mm
                </span>
                <input type="range" min={0} max={25} value={marginMm} onChange={(e) => setMarginMm(Number(e.target.value))} className="w-full accent-violet-600" />
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={cropMarks} onChange={(e) => setCropMarks(e.target.checked)} className="accent-violet-600" />
                Kesish (trim) belgilarini qo‘shish
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input type="checkbox" checked={grayscale} onChange={(e) => setGrayscale(e.target.checked)} className="accent-violet-600" />
                Oq-qora (Grayscale) rejim
              </label>
            </div>
          )}

          {['word-to-pdf', 'ppt-to-pdf', 'pdf-to-word', 'merge-pdf', 'reorder-pdf', 'delete-pdf-pages', 'extract-text-pdf'].includes(tool.id) && (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {tool.id === 'merge-pdf'
                ? 'Chap tomondagi yuqoriga/pastga tugmalari bilan PDF fayllar tartibini o‘zgartiring va birlashtirish tugmasini bosing.'
                : tool.id === 'reorder-pdf'
                  ? 'Sahifa kartalaridagi o‘qlar yordamida kerakli ketma-ketlikni belgilang.'
                  : tool.id === 'delete-pdf-pages'
                    ? 'O‘chirmoqchi bo‘lgan sahifalaringizga bosing, so‘ng pastdagi tugma bilan tozalangan PDF oling.'
                    : 'Barcha jarayon brauzeringizda avtomatik va xavfsiz bajariladi.'}
            </p>
          )}

          <button
            type="button"
            onClick={() => void handleRun()}
            disabled={processing || files.length === 0 || isDisabled}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white px-5 py-3 text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Ishlanmoqda...
              </>
            ) : (
              'Boshlash va tayyorlash'
            )}
          </button>

          {!firebaseUser && (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
              Tarixni saqlash va yuqori limitlar uchun{' '}
              <button
                onClick={() => navigate('/login')}
                className="font-semibold text-violet-600 dark:text-violet-400 hover:underline"
              >
                tizimga kiring
              </button>
              .
            </p>
          )}
        </aside>
      </div>
    </div>
  );
};
