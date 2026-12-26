import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { createWorker } from 'tesseract.js';
import type { ToolResult } from '../types/index.ts';
import { buildDocxFromPages } from './docxBuilder.ts';
import { encryptPdfBytes } from './pdfEncrypt.ts';

// Bundle worker via Vite URL so PDF.js runs offline without CDN issues
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export type ProgressCallback = (percent: number, stage: string) => void;

export const PAGE_SIZES: Record<string, { w: number; h: number; label: string }> = {
  A4: { w: 595.28, h: 841.89, label: 'A4 (210 × 297 mm)' },
  A3: { w: 841.89, h: 1190.55, label: 'A3 (297 × 420 mm)' },
  A5: { w: 419.53, h: 595.28, label: 'A5 (148 × 210 mm)' },
  Letter: { w: 612, h: 792, label: 'Letter (216 × 279 mm)' },
  Legal: { w: 612, h: 1008, label: 'Legal (216 × 356 mm)' },
};

function stripExt(name: string): string {
  return name.replace(/\.[^.]+$/, '') || 'hujjat';
}

function checkAbort(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new Error('Amal foydalanuvchi tomonidan bekor qilindi.');
  }
}

function blobFromBytes(bytes: Uint8Array, type = 'application/pdf'): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type });
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16) || 0;
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

// Render Unicode text (Uzbek Latin/Cyrillic safe!) to a crisp PNG data URL
function renderTextToPng(
  text: string,
  fontSize: number,
  color: string,
  fontFamily = '"DM Sans", Arial, sans-serif',
  bold = false,
): { bytes: Uint8Array; width: number; height: number } {
  const scale = 3;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = `${bold ? '700' : '500'} ${fontSize * scale}px ${fontFamily}`;
  const lines = text.split('\n');
  const maxWidth = Math.max(
    40,
    ...lines.map((line) => ctx.measureText(line || ' ').width),
  );
  const lineHeight = fontSize * scale * 1.3;
  canvas.width = Math.ceil(maxWidth + 24 * scale);
  canvas.height = Math.ceil(lines.length * lineHeight + 16 * scale);

  ctx.font = `${bold ? '700' : '500'} ${fontSize * scale}px ${fontFamily}`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  lines.forEach((line, i) => {
    ctx.fillText(line, 12 * scale, 8 * scale + i * lineHeight);
  });

  const dataUrl = canvas.toDataURL('image/png');
  const bin = atob(dataUrl.split(',')[1]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, width: canvas.width / scale, height: canvas.height / scale };
}

async function disposePdfDoc(doc: pdfjsLib.PDFDocumentProxy): Promise<void> {
  await doc.cleanup();
  const maybeDestroy = (doc as unknown as { destroy?: () => Promise<void> }).destroy;
  if (typeof maybeDestroy === 'function') {
    await maybeDestroy.call(doc);
  }
}

export async function getPdfPageCount(file: File): Promise<number> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
  const count = doc.numPages;
  await disposePdfDoc(doc);
  return count;
}

export async function renderPdfThumbnails(
  file: File | Uint8Array,
  maxWidth = 220,
  password?: string,
  onProgress?: ProgressCallback,
): Promise<string[]> {
  const data = file instanceof Uint8Array ? file.slice() : new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjsLib.getDocument({ data, password }).promise;
  const urls: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const scale = maxWidth / vp.width;
    const scaled = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(scaled.width));
    canvas.height = Math.max(1, Math.round(scaled.height));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: scaled, canvas }).promise;
    urls.push(canvas.toDataURL('image/jpeg', 0.8));
    onProgress?.(Math.round((i / doc.numPages) * 100), `Sahifa ${i}/${doc.numPages} tayyorlanmoqda`);
  }
  await disposePdfDoc(doc);
  return urls;
}

export async function readPdfMetadata(file: File): Promise<{
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  pageCount: number;
}> {
  const bytes = await file.arrayBuffer();
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: false });
  return {
    title: pdf.getTitle() ?? '',
    author: pdf.getAuthor() ?? '',
    subject: pdf.getSubject() ?? '',
    keywords: pdf.getKeywords() ?? '',
    creator: pdf.getCreator() ?? '',
    producer: pdf.getProducer() ?? '',
    pageCount: pdf.getPageCount(),
  };
}

function parsePageRange(input: string, totalPages: number): number[] {
  const cleaned = input.trim();
  if (!cleaned) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const set = new Set<number>();
  const parts = cleaned.split(',');
  for (const part of parts) {
    const p = part.trim();
    if (!p) continue;
    const range = p.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      let a = parseInt(range[1], 10);
      let b = parseInt(range[2], 10);
      if (a > b) [a, b] = [b, a];
      for (let i = Math.max(1, a); i <= Math.min(totalPages, b); i++) set.add(i);
    } else if (/^\d+$/.test(p)) {
      const n = parseInt(p, 10);
      if (n >= 1 && n <= totalPages) set.add(n);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

// ---------- 1. IMAGES -> PDF ----------
export async function imagesToPdf(
  files: File[],
  options: { pageSize: string; orientation: 'portrait' | 'landscape'; margin: number },
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    checkAbort(signal);
    const file = files[i];
    onProgress?.(Math.round(((i + 0.5) / files.length) * 90), `Rasm qayta ishlanmoqda: ${file.name}`);

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error(`Rasm o‘qilmadi: ${file.name}`));
      reader.readAsDataURL(file);
    });

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Rasm formati noto‘g‘ri: ${file.name}`));
      el.src = dataUrl;
    });

    // Convert WebP or any image cleanly via canvas to JPEG/PNG
    const isPng = file.type === 'image/png';
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    if (!isPng) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0);
    const encoded = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.92);
    const bytes = Uint8Array.from(atob(encoded.split(',')[1]), (c) => c.charCodeAt(0));
    const embedded = isPng ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);

    let pw = img.naturalWidth;
    let ph = img.naturalHeight;
    if (options.pageSize !== 'Fit') {
      const base = PAGE_SIZES[options.pageSize] ?? PAGE_SIZES.A4;
      pw = options.orientation === 'landscape' ? base.h : base.w;
      ph = options.orientation === 'landscape' ? base.w : base.h;
    }

    const page = pdf.addPage([pw, ph]);
    const margin = options.pageSize === 'Fit' ? 0 : options.margin;
    const availW = Math.max(10, pw - margin * 2);
    const availH = Math.max(10, ph - margin * 2);
    const scale = Math.min(availW / embedded.width, availH / embedded.height);
    const dw = embedded.width * scale;
    const dh = embedded.height * scale;
    page.drawImage(embedded, {
      x: (pw - dw) / 2,
      y: (ph - dh) / 2,
      width: dw,
      height: dh,
    });
  }
  onProgress?.(95, 'PDF fayl saqlanmoqda...');
  const out = await pdf.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(out),
    fileName: `${stripExt(files[0].name)}_rasmlar.pdf`,
    pageCount: files.length,
  };
}

// ---------- HELPER: WRAP TEXT ON CANVAS PAGES -> PDF ----------
async function renderTextLinesToPdf(
  title: string,
  blocks: { text: string; isHeading?: boolean; isBold?: boolean }[],
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const pw = 1240; // A4 @ 150 DPI approx
  const ph = 1754;
  const padX = 96;
  const padY = 100;
  const maxLineW = pw - padX * 2;

  const pdf = await PDFDocument.create();
  let canvas = document.createElement('canvas');
  canvas.width = pw;
  canvas.height = ph;
  let ctx = canvas.getContext('2d')!;
  const resetPage = () => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pw, ph);
    ctx.fillStyle = '#0F172A';
  };
  resetPage();

  let y = padY;
  let pageCount = 0;

  const flushPage = async () => {
    pageCount++;
    ctx.fillStyle = '#94A3B8';
    ctx.font = '400 20px "DM Sans", Arial, sans-serif';
    ctx.fillText(`PDF MASTER  ·  ${pageCount}`, padX, ph - 50);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const img = await pdf.embedJpg(bytes);
    const p = pdf.addPage([595.28, 841.89]);
    p.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
    canvas = document.createElement('canvas');
    canvas.width = pw;
    canvas.height = ph;
    ctx = canvas.getContext('2d')!;
    resetPage();
    y = padY;
  };

  // Document title header
  ctx.fillStyle = '#5B21B6';
  ctx.font = '700 36px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(title.slice(0, 60), padX, y + 28);
  y += 58;
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(padX, y, maxLineW, 2);
  y += 34;

  for (let b = 0; b < blocks.length; b++) {
    checkAbort(signal);
    const block = blocks[b];
    const fontSize = block.isHeading ? 30 : 24;
    const lineH = block.isHeading ? 42 : 36;
    ctx.font = `${block.isHeading || block.isBold ? '700' : '400'} ${fontSize}px "DM Sans", Arial, sans-serif`;
    ctx.fillStyle = block.isHeading ? '#1E1B4B' : '#1E293B';

    const paragraphs = block.text.split('\n');
    for (const para of paragraphs) {
      if (!para.trim()) {
        y += 18;
        continue;
      }
      const words = para.split(/\s+/);
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxLineW && line) {
          if (y + lineH > ph - 90) await flushPage();
          ctx.fillText(line, padX, y + fontSize);
          y += lineH;
          line = word;
        } else {
          line = test;
        }
      }
      if (line) {
        if (y + lineH > ph - 90) await flushPage();
        ctx.fillText(line, padX, y + fontSize);
        y += lineH;
      }
      y += block.isHeading ? 12 : 8;
    }

    if (b % 15 === 0) {
      onProgress?.(Math.min(90, 15 + Math.round((b / blocks.length) * 75)), 'Sahifalar chizilmoqda...');
    }
  }

  await flushPage();
  const bytes = await pdf.save();
  return { bytes, pageCount };
}

// ---------- 2. WORD (.docx) -> PDF ----------
export async function wordToPdf(
  file: File,
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  onProgress?.(15, 'Word (.docx) fayli o‘qilmoqda...');
  const buf = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer: buf });
  checkAbort(signal);
  const raw = result.value || '';
  const blocks = raw
    .split(/\n{2,}/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((text, idx) => ({
      text,
      isHeading: idx === 0 || (text.length < 70 && !text.endsWith('.')),
    }));

  if (blocks.length === 0) {
    blocks.push({ text: 'Hujjatda o‘qiladigan matn topilmadi.', isHeading: false });
  }

  const { bytes, pageCount } = await renderTextLinesToPdf(
    stripExt(file.name),
    blocks,
    onProgress,
    signal,
  );
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(bytes),
    fileName: `${stripExt(file.name)}.pdf`,
    pageCount,
    note: 'Brauzer ichidagi konvertatsiya matn va tuzilmani Unicode bilan saqlaydi.',
  };
}

// ---------- 3. EXCEL (.xlsx / .xls / .csv) -> PDF ----------
export async function excelToPdf(
  file: File,
  options: { orientation: 'landscape' | 'portrait' },
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  onProgress?.(15, 'Excel jadvali tahlil qilinmoqda...');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const pdf = await PDFDocument.create();
  const isLandscape = options.orientation === 'landscape';
  const cw = isLandscape ? 1654 : 1240;
  const ch = isLandscape ? 1169 : 1754;
  const pw = isLandscape ? 841.89 : 595.28;
  const ph = isLandscape ? 595.28 : 841.89;
  let totalPages = 0;

  for (let s = 0; s < wb.SheetNames.length; s++) {
    checkAbort(signal);
    const sheetName = wb.SheetNames[s];
    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, defval: '' });
    if (rows.length === 0) continue;

    const maxCols = Math.min(12, Math.max(1, ...rows.map((r) => r.length)));
    const padX = 56;
    const padY = 64;
    const tableW = cw - padX * 2;
    const colW = tableW / maxCols;
    const rowH = 38;
    const rowsPerPage = Math.max(5, Math.floor((ch - padY * 2 - 80) / rowH));

    for (let start = 0; start < rows.length; start += rowsPerPage) {
      checkAbort(signal);
      const slice = rows.slice(start, start + rowsPerPage);
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cw, ch);

      ctx.fillStyle = '#5B21B6';
      ctx.font = '700 28px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(`${stripExt(file.name)} — ${sheetName}`, padX, padY + 22);
      ctx.fillStyle = '#64748B';
      ctx.font = '400 18px "DM Sans", Arial, sans-serif';
      ctx.fillText(
        `Qatorlar: ${start + 1}–${Math.min(rows.length, start + rowsPerPage)} / ${rows.length}`,
        padX,
        padY + 50,
      );

      let y = padY + 72;
      slice.forEach((row, rIdx) => {
        const isHeader = start === 0 && rIdx === 0;
        if (isHeader) {
          ctx.fillStyle = '#EDE9FE';
          ctx.fillRect(padX, y, tableW, rowH);
        } else if (rIdx % 2 === 1) {
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(padX, y, tableW, rowH);
        }
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.strokeRect(padX, y, tableW, rowH);

        for (let c = 0; c < maxCols; c++) {
          const val = String(row[c] ?? '');
          const cellX = padX + c * colW;
          ctx.strokeRect(cellX, y, colW, rowH);
          ctx.fillStyle = isHeader ? '#4C1D95' : '#1E293B';
          ctx.font = `${isHeader ? '700' : '400'} 17px "DM Sans", Arial, sans-serif`;
          const maxChars = Math.max(4, Math.floor(colW / 10));
          ctx.fillText(val.slice(0, maxChars), cellX + 8, y + 25);
        }
        y += rowH;
      });

      totalPages++;
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
      const img = await pdf.embedJpg(bytes);
      const page = pdf.addPage([pw, ph]);
      page.drawImage(img, { x: 0, y: 0, width: pw, height: ph });
      onProgress?.(Math.min(92, Math.round(((s + 1) / wb.SheetNames.length) * 90)), `Varaq: ${sheetName}`);
    }
  }

  if (totalPages === 0) {
    throw new Error('Excel faylida bo‘sh bo‘lmagan varaq topilmadi.');
  }

  const out = await pdf.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(out),
    fileName: `${stripExt(file.name)}.pdf`,
    pageCount: totalPages,
  };
}

// ---------- 4. POWERPOINT (.pptx) -> PDF ----------
export async function pptToPdf(
  file: File,
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  onProgress?.(15, 'PowerPoint (.pptx) slaydlari ochilmoqda...');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slidePaths = Object.keys(zip.files)
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)/)?.[1] ?? '0', 10);
      const nb = parseInt(b.match(/slide(\d+)/)?.[1] ?? '0', 10);
      return na - nb;
    });

  if (slidePaths.length === 0) {
    throw new Error('PPTX ichida slaydlar topilmadi. Faqat zamonaviy .pptx faylni yuklang.');
  }

  const pdf = await PDFDocument.create();
  const parser = new DOMParser();

  for (let i = 0; i < slidePaths.length; i++) {
    checkAbort(signal);
    const xmlStr = await zip.files[slidePaths[i]].async('string');
    const doc = parser.parseFromString(xmlStr, 'application/xml');
    const paragraphs = Array.from(doc.getElementsByTagName('a:p'))
      .map((p) =>
        Array.from(p.getElementsByTagName('a:t'))
          .map((t) => t.textContent ?? '')
          .join('')
          .trim(),
      )
      .filter(Boolean);

    const cw = 1600;
    const ch = 900;
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d')!;

    // Crisp violet-white presentation background
    const grad = ctx.createLinearGradient(0, 0, cw, ch);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(1, '#F5F3FF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#6D28D9';
    ctx.fillRect(0, 0, cw, 12);

    ctx.fillStyle = '#7C3AED';
    ctx.font = '600 22px "DM Sans", Arial, sans-serif';
    ctx.fillText(`Slayd ${i + 1} / ${slidePaths.length}`, 90, 74);

    let y = 160;
    paragraphs.forEach((line, idx) => {
      const isTitle = idx === 0;
      ctx.font = `${isTitle ? '700 50px "Plus Jakarta Sans"' : '400 30px "DM Sans"'}, Arial, sans-serif`;
      ctx.fillStyle = isTitle ? '#1E1B4B' : '#334155';
      const maxW = cw - 180;
      const words = line.split(/\s+/);
      let buf = '';
      words.forEach((w) => {
        const test = buf ? `${buf} ${w}` : w;
        if (ctx.measureText(test).width > maxW && buf) {
          if (y < ch - 70) ctx.fillText(isTitle ? buf : `• ${buf}`, 90, y);
          y += isTitle ? 62 : 44;
          buf = w;
        } else {
          buf = test;
        }
      });
      if (buf && y < ch - 70) {
        ctx.fillText(isTitle ? buf : `• ${buf}`, 90, y);
        y += isTitle ? 76 : 52;
      }
    });

    if (paragraphs.length === 0) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 32px "DM Sans", Arial, sans-serif';
      ctx.fillText('(Bu slaydda matn elementi topilmadi)', 90, 260);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const img = await pdf.embedJpg(bytes);
    const page = pdf.addPage([960, 540]);
    page.drawImage(img, { x: 0, y: 0, width: 960, height: 540 });
    onProgress?.(Math.round(((i + 1) / slidePaths.length) * 92), `Slayd ${i + 1}/${slidePaths.length} aylantirilmoqda`);
  }

  const out = await pdf.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(out),
    fileName: `${stripExt(file.name)}.pdf`,
    pageCount: slidePaths.length,
    note: 'Brauzer ichidagi konvertatsiya slayd matn va sarlavhalarini 16:9 PDF formatida saqlaydi.',
  };
}

// ---------- 5. PDF -> WORD (.docx) ----------
export async function pdfToWord(
  file: File,
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  onProgress?.(10, 'PDF matni tahlil qilinmoqda...');
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjsLib.getDocument({ data }).promise;
  const pages: string[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    checkAbort(signal);
    const page = await doc.getPage(i);
    const textContent = await page.getTextContent();
    const items = textContent.items as Array<{ str: string; hasEOL?: boolean }>;
    let pageText = '';
    for (const item of items) {
      pageText += item.str + (item.hasEOL ? '\n' : ' ');
    }
    pages.push(pageText.trim());
    onProgress?.(Math.round((i / doc.numPages) * 85), `Sahifa ${i}/${doc.numPages} o‘qilmoqda`);
  }
  await disposePdfDoc(doc);

  onProgress?.(92, 'DOCX hujjati tuzilmoqda...');
  const blob = await buildDocxFromPages(stripExt(file.name), pages);
  onProgress?.(100, 'Tayyor!');
  return {
    blob,
    fileName: `${stripExt(file.name)}.docx`,
    pageCount: pages.length,
    extractedText: pages.join('\n\n--- Sahifa ---\n\n'),
  };
}

// ---------- 6 & 7. PDF -> JPG / PNG ----------
export async function pdfToImages(
  file: File,
  format: 'jpeg' | 'png',
  options: { scale: number; quality: number },
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjsLib.getDocument({ data }).promise;
  const numPages = doc.numPages;
  const ext = format === 'jpeg' ? 'jpg' : 'png';
  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const previewUrls: string[] = [];
  const blobs: { name: string; blob: Blob }[] = [];

  for (let i = 1; i <= numPages; i++) {
    checkAbort(signal);
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: options.scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Rasm yaratib bo‘lmadi.'))),
        mime,
        options.quality,
      );
    });
    blobs.push({ name: `${stripExt(file.name)}_sahifa_${i}.${ext}`, blob });
    if (previewUrls.length < 4) {
      previewUrls.push(canvas.toDataURL(mime, 0.7));
    }
    onProgress?.(Math.round((i / numPages) * 90), `Sahifa ${i}/${numPages} eksport qilinmoqda`);
  }
  await disposePdfDoc(doc);

  if (blobs.length === 1) {
    onProgress?.(100, 'Tayyor!');
    return {
      blob: blobs[0].blob,
      fileName: blobs[0].name,
      pageCount: 1,
      previewUrls,
    };
  }

  onProgress?.(94, 'ZIP arxiv yig‘ilmoqda...');
  const zip = new JSZip();
  blobs.forEach((item) => zip.file(item.name, item.blob));
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  onProgress?.(100, 'Tayyor!');
  return {
    blob: zipBlob,
    fileName: `${stripExt(file.name)}_${ext}.zip`,
    pageCount: numPages,
    previewUrls,
  };
}

// ---------- 8. MERGE PDF ----------
export async function mergePdfs(
  files: File[],
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  if (files.length < 2) {
    throw new Error('Birlashtirish uchun kamida 2 ta PDF fayl tanlang.');
  }
  const merged = await PDFDocument.create();
  let totalPages = 0;

  for (let i = 0; i < files.length; i++) {
    checkAbort(signal);
    const f = files[i];
    onProgress?.(Math.round((i / files.length) * 90), `Qo‘shilmoqda: ${f.name}`);
    const src = await PDFDocument.load(await f.arrayBuffer());
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
    totalPages += copied.length;
  }

  onProgress?.(95, 'Saqlanmoqda...');
  const out = await merged.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(out),
    fileName: `${stripExt(files[0].name)}_birlashtirilgan.pdf`,
    pageCount: totalPages,
  };
}

// ---------- 9. SPLIT PDF ----------
export async function splitPdf(
  file: File,
  options: { mode: 'range' | 'each' | 'chunk'; range: string; chunkSize: number },
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  const src = await PDFDocument.load(await file.arrayBuffer());
  const total = src.getPageCount();

  if (options.mode === 'range') {
    const indices = parsePageRange(options.range, total);
    if (indices.length === 0) {
      throw new Error(`Sahifa oralig‘i noto‘g‘ri. Jami sahifalar: ${total}.`);
    }
    const outDoc = await PDFDocument.create();
    const pages = await outDoc.copyPages(
      src,
      indices.map((n) => n - 1),
    );
    pages.forEach((p) => outDoc.addPage(p));
    onProgress?.(95, 'Ajratilgan PDF yaratilmoqda...');
    const bytes = await outDoc.save();
    onProgress?.(100, 'Tayyor!');
    return {
      blob: blobFromBytes(bytes),
      fileName: `${stripExt(file.name)}_ajratilgan.pdf`,
      pageCount: pages.length,
    };
  }

  const zip = new JSZip();
  const size = options.mode === 'each' ? 1 : Math.max(1, options.chunkSize);
  let group = 1;
  for (let start = 0; start < total; start += size) {
    checkAbort(signal);
    const idxs: number[] = [];
    for (let j = start; j < Math.min(total, start + size); j++) idxs.push(j);
    const partDoc = await PDFDocument.create();
    const pages = await partDoc.copyPages(src, idxs);
    pages.forEach((p) => partDoc.addPage(p));
    const bytes = await partDoc.save();
    zip.file(
      `${stripExt(file.name)}_qism_${group}_s${start + 1}-${idxs[idxs.length - 1] + 1}.pdf`,
      bytes,
    );
    group++;
    onProgress?.(Math.round((Math.min(total, start + size) / total) * 90), `Qism ${group - 1} tayyorlanmoqda`);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  onProgress?.(100, 'Tayyor!');
  return {
    blob: zipBlob,
    fileName: `${stripExt(file.name)}_ajratilgan.zip`,
    pageCount: total,
  };
}

// ---------- 10. COMPRESS PDF ----------
export async function compressPdf(
  file: File,
  level: 'low' | 'medium' | 'high',
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  const settings = {
    low: { scale: 1.5, quality: 0.78 },
    medium: { scale: 1.15, quality: 0.56 },
    high: { scale: 0.85, quality: 0.36 },
  }[level];

  const data = new Uint8Array(await file.arrayBuffer());
  const srcJs = await pdfjsLib.getDocument({ data }).promise;
  const outPdf = await PDFDocument.create();

  for (let i = 1; i <= srcJs.numPages; i++) {
    checkAbort(signal);
    const page = await srcJs.getPage(i);
    const origVp = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: settings.scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

    const jpgUrl = canvas.toDataURL('image/jpeg', settings.quality);
    const jpgBytes = Uint8Array.from(atob(jpgUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const img = await outPdf.embedJpg(jpgBytes);
    const newPage = outPdf.addPage([origVp.width, origVp.height]);
    newPage.drawImage(img, { x: 0, y: 0, width: origVp.width, height: origVp.height });

    onProgress?.(Math.round((i / srcJs.numPages) * 90), `Sahifa ${i}/${srcJs.numPages} siqilmoqda`);
  }
  const numPages = srcJs.numPages;
  await disposePdfDoc(srcJs);

  const outBytes = await outPdf.save({ useObjectStreams: true });
  onProgress?.(100, 'Tayyor!');

  const savedPct = Math.round(((file.size - outBytes.byteLength) / file.size) * 100);
  const note =
    savedPct > 0
      ? `Fayl hajmi ${savedPct}% ga qisqartirildi.`
      : 'Bu fayl allaqachon optimallashtirilgan edi — kuchliroq siqish rejimini sinab ko‘ring.';

  return {
    blob: blobFromBytes(outBytes),
    fileName: `${stripExt(file.name)}_siqilgan.pdf`,
    pageCount: numPages,
    note,
  };
}

// ---------- 11. ROTATE PDF ----------
export async function rotatePdf(
  file: File,
  options: { angle: number; pageRange: string },
  onProgress?: ProgressCallback,
): Promise<ToolResult> {
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const total = pdf.getPageCount();
  const targets = parsePageRange(options.pageRange, total);
  targets.forEach((n) => {
    const page = pdf.getPage(n - 1);
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + options.angle) % 360));
  });
  onProgress?.(90, 'Saqlanmoqda...');
  const out = await pdf.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(out),
    fileName: `${stripExt(file.name)}_aylantirilgan.pdf`,
    pageCount: total,
  };
}

// ---------- 12 & 13. REORDER / DELETE PAGES ----------
export async function rebuildPdfWithPageOrder(
  file: File,
  pageOrderZeroBased: number[],
  suffix = 'tartiblangan',
  onProgress?: ProgressCallback,
): Promise<ToolResult> {
  if (pageOrderZeroBased.length === 0) {
    throw new Error('Kamida bitta sahifa qolishi shart.');
  }
  const src = await PDFDocument.load(await file.arrayBuffer());
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, pageOrderZeroBased);
  copied.forEach((p) => out.addPage(p));
  onProgress?.(90, 'Yangi PDF yig‘ilmoqda...');
  const bytes = await out.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(bytes),
    fileName: `${stripExt(file.name)}_${suffix}.pdf`,
    pageCount: copied.length,
  };
}

// ---------- 14. ADD TEXT TO PDF (UNICODE SAFE) ----------
export async function addTextToPdf(
  file: File,
  options: {
    text: string;
    xPercent: number;
    yPercent: number;
    fontSize: number;
    color: string;
    pageRange: string;
  },
  onProgress?: ProgressCallback,
): Promise<ToolResult> {
  if (!options.text.trim()) throw new Error('Qo‘shiladigan matnni kiriting.');
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const total = pdf.getPageCount();
  const targets = parsePageRange(options.pageRange, total);

  const rendered = renderTextToPng(options.text, options.fontSize, options.color, '"DM Sans", Arial, sans-serif', true);
  const pngImg = await pdf.embedPng(rendered.bytes);

  targets.forEach((n) => {
    const page = pdf.getPage(n - 1);
    const { width, height } = page.getSize();
    const x = (options.xPercent / 100) * width;
    const y = height - (options.yPercent / 100) * height - rendered.height;
    page.drawImage(pngImg, {
      x: Math.max(0, Math.min(width - 20, x)),
      y: Math.max(0, Math.min(height - 20, y)),
      width: rendered.width,
      height: rendered.height,
    });
  });

  onProgress?.(90, 'Matn joylashtirilmoqda...');
  const bytes = await pdf.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(bytes),
    fileName: `${stripExt(file.name)}_matnli.pdf`,
    pageCount: total,
  };
}

// ---------- 15 & 16. ADD IMAGE / SIGNATURE TO PDF ----------
export async function addImageOrSignatureToPdf(
  file: File,
  imageDataUrl: string,
  options: {
    xPercent: number;
    yPercent: number;
    widthPercent: number;
    opacity: number;
    pageRange: string;
    suffix: string;
  },
  onProgress?: ProgressCallback,
): Promise<ToolResult> {
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const total = pdf.getPageCount();
  const targets = parsePageRange(options.pageRange, total);

  const isPng = imageDataUrl.startsWith('data:image/png');
  const base64 = imageDataUrl.split(',')[1];
  if (!base64) throw new Error('Rasm yoki imzo ma’lumoti topilmadi.');
  const rawBytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const embedded = isPng ? await pdf.embedPng(rawBytes) : await pdf.embedJpg(rawBytes);

  targets.forEach((n) => {
    const page = pdf.getPage(n - 1);
    const { width, height } = page.getSize();
    const targetW = (options.widthPercent / 100) * width;
    const ratio = embedded.height / embedded.width;
    const targetH = targetW * ratio;
    const x = (options.xPercent / 100) * width;
    const y = height - (options.yPercent / 100) * height - targetH;
    page.drawImage(embedded, {
      x: Math.max(0, Math.min(width - targetW, x)),
      y: Math.max(0, Math.min(height - targetH, y)),
      width: targetW,
      height: targetH,
      opacity: Math.max(0.05, Math.min(1, options.opacity)),
    });
  });

  onProgress?.(90, 'Saqlanmoqda...');
  const out = await pdf.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(out),
    fileName: `${stripExt(file.name)}_${options.suffix}.pdf`,
    pageCount: total,
  };
}

// ---------- 17. PROTECT PDF (REAL RC4-128 ENCRYPTION) ----------
export async function protectPdf(
  file: File,
  options: { userPassword: string; ownerPassword: string; allowPrint: boolean; allowCopy: boolean },
  onProgress?: ProgressCallback,
): Promise<ToolResult> {
  if (!options.userPassword.trim()) {
    throw new Error('Ochish parolini kiriting.');
  }
  onProgress?.(30, 'PDF ob’ektlari tayyorlanmoqda...');
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const total = pdf.getPageCount();
  const uncompressed = await pdf.save({ useObjectStreams: false });
  onProgress?.(70, 'RC4-128 bilan shifrlanmoqda...');
  const encrypted = encryptPdfBytes(
    uncompressed,
    options.userPassword,
    options.ownerPassword || options.userPassword,
    options.allowPrint,
    options.allowCopy,
  );
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(encrypted),
    fileName: `${stripExt(file.name)}_himoyalangan.pdf`,
    pageCount: total,
    note: 'PDF RC4-128 standarti bilan parollandi.',
  };
}

// ---------- 18. UNLOCK PDF (AUTHORIZED PASSWORD ONLY) ----------
export async function unlockPdf(
  file: File,
  password: string,
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  if (!password) {
    throw new Error('Amaldagi PDF parolini kiriting.');
  }
  onProgress?.(15, 'Parol tekshirilmoqda...');
  const data = new Uint8Array(await file.arrayBuffer());
  let srcDoc;
  try {
    srcDoc = await pdfjsLib.getDocument({ data, password }).promise;
  } catch {
    throw new Error('Parol noto‘g‘ri yoki fayl buzilgan.');
  }

  const outPdf = await PDFDocument.create();
  for (let i = 1; i <= srcDoc.numPages; i++) {
    checkAbort(signal);
    const page = await srcDoc.getPage(i);
    const origVp = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

    const jpgUrl = canvas.toDataURL('image/jpeg', 0.92);
    const bytes = Uint8Array.from(atob(jpgUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const img = await outPdf.embedJpg(bytes);
    const p = outPdf.addPage([origVp.width, origVp.height]);
    p.drawImage(img, { x: 0, y: 0, width: origVp.width, height: origVp.height });
    onProgress?.(Math.round((i / srcDoc.numPages) * 90), `Sahifa ${i}/${srcDoc.numPages} ochilmoqda`);
  }
  const numPages = srcDoc.numPages;
  await disposePdfDoc(srcDoc);

  const out = await outPdf.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(out),
    fileName: `${stripExt(file.name)}_ochilgan.pdf`,
    pageCount: numPages,
  };
}

// ---------- 19. METADATA EDIT ----------
export async function updatePdfMetadata(
  file: File,
  meta: {
    title: string;
    author: string;
    subject: string;
    keywords: string;
    creator: string;
    producer: string;
  },
  onProgress?: ProgressCallback,
): Promise<ToolResult> {
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  pdf.setTitle(meta.title);
  pdf.setAuthor(meta.author);
  pdf.setSubject(meta.subject);
  pdf.setKeywords(
    meta.keywords
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
  pdf.setCreator(meta.creator || 'PDF MASTER');
  pdf.setProducer(meta.producer || 'PDF MASTER');
  pdf.setModificationDate(new Date());
  onProgress?.(90, 'Metadata saqlanmoqda...');
  const out = await pdf.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(out),
    fileName: `${stripExt(file.name)}_metadata.pdf`,
    pageCount: pdf.getPageCount(),
    metadata: meta,
  };
}

// ---------- 20. EXTRACT TEXT ----------
export async function extractTextFromPdf(
  file: File,
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjsLib.getDocument({ data }).promise;
  const parts: string[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    checkAbort(signal);
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    const items = tc.items as Array<{ str: string; hasEOL?: boolean }>;
    let text = '';
    items.forEach((it) => {
      text += it.str + (it.hasEOL ? '\n' : ' ');
    });
    parts.push(`=== Sahifa ${i} ===\n${text.trim()}`);
    onProgress?.(Math.round((i / doc.numPages) * 95), `Sahifa ${i}/${doc.numPages} o‘qilmoqda`);
  }
  const numPages = doc.numPages;
  await disposePdfDoc(doc);

  const fullText = parts.join('\n\n');
  onProgress?.(100, 'Tayyor!');
  return {
    blob: new Blob([fullText], { type: 'text/plain;charset=utf-8' }),
    fileName: `${stripExt(file.name)}_matn.txt`,
    pageCount: numPages,
    extractedText: fullText,
  };
}

// ---------- 21. OCR (REAL TESSERACT.JS) ----------
export async function runOcr(
  file: File,
  lang: 'eng' | 'rus' | 'uzb',
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  onProgress?.(5, 'OCR mexanizmi ishga tushmoqda...');
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const imagesToScan: string[] = [];

  if (isPdf) {
    const data = new Uint8Array(await file.arrayBuffer());
    const doc = await pdfjsLib.getDocument({ data }).promise;
    const maxPages = Math.min(doc.numPages, 15);
    for (let i = 1; i <= maxPages; i++) {
      checkAbort(signal);
      const page = await doc.getPage(i);
      const vp = page.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      imagesToScan.push(canvas.toDataURL('image/png'));
      onProgress?.(Math.round((i / maxPages) * 20), `Sahifa ${i}/${maxPages} tayyorlanmoqda`);
    }
    await disposePdfDoc(doc);
  } else {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error('Rasm o‘qilmadi.'));
      r.readAsDataURL(file);
    });
    imagesToScan.push(dataUrl);
  }

  const worker = await createWorker(lang, 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(Math.min(95, 25 + Math.round(m.progress * 65)), 'Matn tanilmoqda...');
      }
    },
  });

  const texts: string[] = [];
  try {
    for (let i = 0; i < imagesToScan.length; i++) {
      checkAbort(signal);
      const res = await worker.recognize(imagesToScan[i]);
      texts.push(
        imagesToScan.length > 1
          ? `=== Sahifa ${i + 1} ===\n${res.data.text.trim()}`
          : res.data.text.trim(),
      );
    }
  } finally {
    await worker.terminate();
  }

  const fullText = texts.join('\n\n');
  onProgress?.(100, 'Tayyor!');
  return {
    blob: new Blob([fullText], { type: 'text/plain;charset=utf-8' }),
    fileName: `${stripExt(file.name)}_ocr.txt`,
    pageCount: imagesToScan.length,
    extractedText: fullText || '(Matn aniqlanmadi. Yuqoriroq sifatli skaner bilan qayta urinib ko‘ring.)',
  };
}

// ---------- 22. PAGE NUMBERS ----------
export async function addPageNumbers(
  file: File,
  options: {
    position: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left';
    format: 'number' | 'of' | 'uz';
    startFrom: number;
    fontSize: number;
    color: string;
  },
  onProgress?: ProgressCallback,
): Promise<ToolResult> {
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const [r, g, b] = hexToRgbTuple(options.color);
  const total = pdf.getPageCount();

  for (let i = 0; i < total; i++) {
    const page = pdf.getPage(i);
    const { width, height } = page.getSize();
    const num = options.startFrom + i;
    const label =
      options.format === 'of'
        ? `${num} / ${options.startFrom + total - 1}`
        : options.format === 'uz'
          ? `Sahifa ${num}`
          : `${num}`;
    const textW = font.widthOfTextAtSize(label, options.fontSize);
    const margin = 28;
    const y = options.position.startsWith('top') ? height - margin - options.fontSize : margin;
    const x = options.position.endsWith('left')
      ? margin
      : options.position.endsWith('right')
        ? width - textW - margin
        : (width - textW) / 2;

    page.drawText(label, { x, y, size: options.fontSize, font, color: rgb(r, g, b) });
    onProgress?.(Math.round(((i + 1) / total) * 90), `Raqamlanmoqda: ${i + 1}/${total}`);
  }

  const out = await pdf.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(out),
    fileName: `${stripExt(file.name)}_raqamlangan.pdf`,
    pageCount: total,
  };
}

// ---------- 23. WATERMARK ----------
export async function addWatermark(
  file: File,
  options: {
    text: string;
    fontSize: number;
    color: string;
    opacity: number;
    angle: number;
    tiled: boolean;
  },
  onProgress?: ProgressCallback,
): Promise<ToolResult> {
  if (!options.text.trim()) throw new Error('Watermark matnini kiriting.');
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const total = pdf.getPageCount();
  const wm = renderTextToPng(options.text, options.fontSize, options.color, '"Plus Jakarta Sans", Arial, sans-serif', true);
  const wmImg = await pdf.embedPng(wm.bytes);

  for (let i = 0; i < total; i++) {
    const page = pdf.getPage(i);
    const { width, height } = page.getSize();

    if (options.tiled) {
      const stepX = Math.max(180, wm.width * 1.45);
      const stepY = Math.max(160, wm.height * 2.8);
      for (let x = 20; x < width; x += stepX) {
        for (let y = 20; y < height; y += stepY) {
          page.drawImage(wmImg, {
            x,
            y,
            width: wm.width,
            height: wm.height,
            opacity: options.opacity,
            rotate: degrees(options.angle),
          });
        }
      }
    } else {
      page.drawImage(wmImg, {
        x: (width - wm.width) / 2 + 20,
        y: (height - wm.height) / 2,
        width: wm.width,
        height: wm.height,
        opacity: options.opacity,
        rotate: degrees(options.angle),
      });
    }
    onProgress?.(Math.round(((i + 1) / total) * 90), `Sahifa ${i + 1}/${total}`);
  }

  const out = await pdf.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(out),
    fileName: `${stripExt(file.name)}_watermark.pdf`,
    pageCount: total,
  };
}

// ---------- 24. RESIZE PDF ----------
export async function resizePdf(
  file: File,
  options: { targetSize: string; orientation: 'portrait' | 'landscape'; margin: number },
  onProgress?: ProgressCallback,
): Promise<ToolResult> {
  const src = await PDFDocument.load(await file.arrayBuffer());
  const out = await PDFDocument.create();
  const base = PAGE_SIZES[options.targetSize] ?? PAGE_SIZES.A4;
  const tw = options.orientation === 'landscape' ? base.h : base.w;
  const th = options.orientation === 'landscape' ? base.w : base.h;
  const total = src.getPageCount();

  for (let i = 0; i < total; i++) {
    const [embedded] = await out.embedPages([src.getPage(i)]);
    const page = out.addPage([tw, th]);
    const availW = Math.max(10, tw - options.margin * 2);
    const availH = Math.max(10, th - options.margin * 2);
    const scale = Math.min(availW / embedded.width, availH / embedded.height);
    const dw = embedded.width * scale;
    const dh = embedded.height * scale;
    page.drawPage(embedded, {
      x: (tw - dw) / 2,
      y: (th - dh) / 2,
      width: dw,
      height: dh,
    });
    onProgress?.(Math.round(((i + 1) / total) * 90), `Sahifa ${i + 1}/${total}`);
  }

  const bytes = await out.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(bytes),
    fileName: `${stripExt(file.name)}_${options.targetSize}.pdf`,
    pageCount: total,
  };
}

// ---------- 26. PRINT-READY PDF ----------
export async function preparePrintReadyPdf(
  file: File,
  options: { targetSize: string; cropMarks: boolean; grayscale: boolean; marginMm: number },
  onProgress?: ProgressCallback,
  signal?: AbortSignal,
): Promise<ToolResult> {
  const base = PAGE_SIZES[options.targetSize] ?? PAGE_SIZES.A4;
  const bleedPt = (options.marginMm / 25.4) * 72;
  const data = new Uint8Array(await file.arrayBuffer());
  const srcJs = await pdfjsLib.getDocument({ data }).promise;
  const out = await PDFDocument.create();

  for (let i = 1; i <= srcJs.numPages; i++) {
    checkAbort(signal);
    const page = await srcJs.getPage(i);
    const vp = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

    if (options.grayscale) {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      for (let p = 0; p < d.length; p += 4) {
        const lum = Math.round(0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]);
        d[p] = lum;
        d[p + 1] = lum;
        d[p + 2] = lum;
      }
      ctx.putImageData(imgData, 0, 0);
    }

    const jpgUrl = canvas.toDataURL('image/jpeg', 0.94);
    const jpgBytes = Uint8Array.from(atob(jpgUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const embedded = await out.embedJpg(jpgBytes);

    const newPage = out.addPage([base.w, base.h]);
    const availW = base.w - bleedPt * 2;
    const availH = base.h - bleedPt * 2;
    const scale = Math.min(availW / embedded.width, availH / embedded.height);
    const dw = embedded.width * scale;
    const dh = embedded.height * scale;
    const dx = (base.w - dw) / 2;
    const dy = (base.h - dh) / 2;

    newPage.drawImage(embedded, { x: dx, y: dy, width: dw, height: dh });

    if (options.cropMarks) {
      const mark = 14;
      const gap = 4;
      const col = rgb(0.1, 0.1, 0.1);
      // 4 corners trim marks
      const corners = [
        [dx, dy, -1, -1],
        [dx + dw, dy, 1, -1],
        [dx, dy + dh, -1, 1],
        [dx + dw, dy + dh, 1, 1],
      ];
      corners.forEach(([cx, cy, sx, sy]) => {
        newPage.drawLine({
          start: { x: cx + sx * gap, y: cy },
          end: { x: cx + sx * (gap + mark), y: cy },
          thickness: 0.6,
          color: col,
        });
        newPage.drawLine({
          start: { x: cx, y: cy + sy * gap },
          end: { x: cx, y: cy + sy * (gap + mark) },
          thickness: 0.6,
          color: col,
        });
      });
    }

    onProgress?.(Math.round((i / srcJs.numPages) * 90), `Bosmaga tayyorlanmoqda: ${i}/${srcJs.numPages}`);
  }
  const numPages = srcJs.numPages;
  await disposePdfDoc(srcJs);

  const bytes = await out.save();
  onProgress?.(100, 'Tayyor!');
  return {
    blob: blobFromBytes(bytes),
    fileName: `${stripExt(file.name)}_chop_uchun.pdf`,
    pageCount: numPages,
  };
}

export function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
