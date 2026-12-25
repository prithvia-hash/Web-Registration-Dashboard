import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

export interface PdfSectionCapture {
  title: string;
  subtitle?: string;
  element: HTMLElement;
}

export interface ExportPdfOptions {
  fileName: string;
  theme: 'light' | 'dark';
  pixelRatio?: number;
  selectedFY?: string;
  onProgress?: (current: number, total: number, label: string) => void;
}


function getThemeColors(theme: 'light' | 'dark') {
  if (theme === 'dark') {
    return {
      bg: '#080D17',
      bgRgb: [8, 13, 23] as [number, number, number],
      headerText: [241, 245, 249] as [number, number, number],
      mutedText: [148, 163, 184] as [number, number, number],
      divider: [30, 43, 66] as [number, number, number],
    };
  }
  return {
    bg: '#F3F6FA',
    bgRgb: [243, 246, 250] as [number, number, number],
    headerText: [15, 23, 42] as [number, number, number],
    mutedText: [71, 85, 105] as [number, number, number],
    divider: [203, 213, 225] as [number, number, number],
  };
}

/**
 * Collect candidate Y-coordinates (in CSS px relative to `root`) where a page
 * break can happen cleanly without cutting through a chart, card, or table row.
 */
function collectSafeBreakPoints(root: HTMLElement): number[] {
  const rootRect = root.getBoundingClientRect();
  const candidates = new Set<number>([0, Math.ceil(root.scrollHeight)]);

  // Walk direct structural blocks (rows, sections, cards, table rows).
  const nodes = root.querySelectorAll('section, [data-pdf-block], tr, .grid');
  nodes.forEach((node) => {
    const el = node as HTMLElement;
    if (el.dataset.pdfHide === 'true') return;
    const rect = el.getBoundingClientRect();
    if (rect.height < 18) return;
    const top = Math.round(rect.top - rootRect.top);
    const bottom = Math.round(rect.bottom - rootRect.top);
    if (top > 0 && top < root.scrollHeight) candidates.add(top);
    if (bottom > 0 && bottom < root.scrollHeight) candidates.add(bottom);
  });

  // Also include direct children of top-level flex/space-y wrappers.
  const firstInner = root.firstElementChild as HTMLElement | null;
  if (firstInner) {
    Array.from(firstInner.children).forEach((child) => {
      const rect = child.getBoundingClientRect();
      const bottom = Math.round(rect.bottom - rootRect.top);
      if (bottom > 0 && bottom < root.scrollHeight) candidates.add(bottom);
    });
  }

  return Array.from(candidates).sort((a, b) => a - b);
}

/**
 * Compute clean slice intervals `[startY, endY]` in CSS px so each slice fits
 * inside `maxSliceCssHeight` while snapping to section/row boundaries when possible.
 */
function computeSlices(totalHeight: number, maxSliceCssHeight: number, breakPoints: number[]): [number, number][] {
  if (totalHeight <= maxSliceCssHeight) {
    return [[0, totalHeight]];
  }
  const slices: [number, number][] = [];
  let start = 0;

  while (start < totalHeight - 2) {
    const targetEnd = start + maxSliceCssHeight;
    if (targetEnd >= totalHeight) {
      slices.push([start, totalHeight]);
      break;
    }

    // Prefer the largest safe break point within [start + 55% of page, targetEnd].
    const minAcceptable = start + maxSliceCssHeight * 0.55;
    let chosenEnd = -1;
    for (let i = breakPoints.length - 1; i >= 0; i--) {
      const bp = breakPoints[i];
      if (bp <= targetEnd && bp >= minAcceptable) {
        chosenEnd = bp;
        break;
      }
    }

    // Fallback to a hard split if a single block is taller than 45% of a page.
    if (chosenEnd === -1) {
      chosenEnd = targetEnd;
    }

    slices.push([start, chosenEnd]);
    start = chosenEnd;
  }

  return slices;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function captureElementToPng(
  element: HTMLElement,
  backgroundColor: string,
  pixelRatio: number
): Promise<string> {
  const filter = (node: HTMLElement) => {
    if (node instanceof HTMLElement && node.dataset.pdfHide === 'true') {
      return false;
    }
    return true;
  };

  const width = Math.max(element.scrollWidth, element.offsetWidth, 1);
  const height = Math.max(element.scrollHeight, element.offsetHeight, 1);

  try {
    return await toPng(element, {
      backgroundColor,
      pixelRatio,
      width,
      height,
      cacheBust: true,
      filter,
      style: {
        overflow: 'visible',
      },
    });
  } catch {
    // Fallback for cross-origin stylesheet font embedding errors in sandboxed iframes.
    return await toPng(element, {
      backgroundColor,
      pixelRatio,
      width,
      height,
      skipFonts: true,
      filter,
      style: {
        overflow: 'visible',
      },
    });
  }
}

export async function waitForLayoutSettled(ms = 220): Promise<void> {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.setTimeout(resolve, ms);
      });
    });
  });
}

export interface PageSlice {
  sectionTitle: string;
  sectionSubtitle?: string;
  dataUrl: string;
  sliceWidthPx: number;
  sliceHeightPx: number;
}

const PDF_PAGE_W = 297;
const PDF_PAGE_H = 210;
const PDF_MARGIN_X = 8;
const PDF_HEADER_H = 12;
const PDF_FOOTER_H = 8.5;
const PDF_CONTENT_W = PDF_PAGE_W - PDF_MARGIN_X * 2;
const PDF_CONTENT_H = PDF_PAGE_H - PDF_HEADER_H - PDF_FOOTER_H;
const PDF_ASPECT_RATIO = PDF_CONTENT_H / PDF_CONTENT_W;

export async function captureElementSlices(
  section: PdfSectionCapture,
  theme: 'light' | 'dark',
  pixelRatio = 1.5
): Promise<PageSlice[]> {
  const colors = getThemeColors(theme);
  const cssW = Math.max(section.element.scrollWidth, section.element.offsetWidth, 1);
  const cssH = Math.max(section.element.scrollHeight, section.element.offsetHeight, 1);
  const maxSliceCssH = cssW * PDF_ASPECT_RATIO;

  const breakPoints = collectSafeBreakPoints(section.element);
  const sliceRanges = computeSlices(cssH, maxSliceCssH, breakPoints);

  const pngUrl = await captureElementToPng(section.element, colors.bg, pixelRatio);
  const img = await loadImage(pngUrl);
  const scaleY = img.naturalHeight / cssH;

  const slices: PageSlice[] = [];
  for (const [y0, y1] of sliceRanges) {
    const srcY = Math.max(0, Math.floor(y0 * scaleY));
    const srcH = Math.max(1, Math.min(img.naturalHeight - srcY, Math.ceil((y1 - y0) * scaleY)));

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = srcH;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, srcY, img.naturalWidth, srcH, 0, 0, img.naturalWidth, srcH);

    slices.push({
      sectionTitle: section.title,
      sectionSubtitle: section.subtitle,
      dataUrl: canvas.toDataURL('image/jpeg', 0.92),
      sliceWidthPx: img.naturalWidth,
      sliceHeightPx: srcH,
    });
  }
  return slices;
}

export function saveSlicesToPdf(slices: PageSlice[], options: ExportPdfOptions): void {
  if (slices.length === 0) return;

  const colors = getThemeColors(options.theme);
  const timestamp = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const rightMeta = [
    options.selectedFY && options.selectedFY !== 'ALL'
      ? options.selectedFY
      : 'All Financial Years',
    timestamp,
  ].join('  ·  ');

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const totalPages = slices.length;

  slices.forEach((slice, idx) => {
    if (idx > 0) pdf.addPage('a4', 'landscape');

    // Fill full page with matching theme background so dark/light themes stay seamless.
    pdf.setFillColor(...colors.bgRgb);
    pdf.rect(0, 0, PDF_PAGE_W, PDF_PAGE_H, 'F');

    // Header bar
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(...colors.headerText);
    pdf.text(slice.sectionTitle, PDF_MARGIN_X, 7.5);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...colors.mutedText);
    pdf.text(rightMeta, PDF_PAGE_W - PDF_MARGIN_X, 7.5, { align: 'right' });

    pdf.setDrawColor(...colors.divider);
    pdf.setLineWidth(0.25);
    pdf.line(PDF_MARGIN_X, 9.5, PDF_PAGE_W - PDF_MARGIN_X, 9.5);

    // Draw dashboard slice scaled cleanly to fit content box without distortion
    const naturalRatio = slice.sliceHeightPx / Math.max(1, slice.sliceWidthPx);
    let drawW = PDF_CONTENT_W;
    let drawH = drawW * naturalRatio;
    if (drawH > PDF_CONTENT_H) {
      drawH = PDF_CONTENT_H;
      drawW = drawH / naturalRatio;
    }
    const drawX = PDF_MARGIN_X + (PDF_CONTENT_W - drawW) / 2;
    pdf.addImage(slice.dataUrl, 'JPEG', drawX, PDF_HEADER_H, drawW, drawH, undefined, 'FAST');

    // Footer bar
    pdf.setDrawColor(...colors.divider);
    pdf.setLineWidth(0.2);
    pdf.line(PDF_MARGIN_X, PDF_PAGE_H - PDF_FOOTER_H + 1.5, PDF_PAGE_W - PDF_MARGIN_X, PDF_PAGE_H - PDF_FOOTER_H + 1.5);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(...colors.mutedText);
    if (slice.sectionSubtitle) {
      pdf.text(slice.sectionSubtitle, PDF_MARGIN_X, PDF_PAGE_H - 3.2);
    }
    pdf.text(`Page ${idx + 1} of ${totalPages}`, PDF_PAGE_W - PDF_MARGIN_X, PDF_PAGE_H - 3.2, {
      align: 'right',
    });
  });

  pdf.save(options.fileName);
}

export async function exportSectionsToPdf(
  sections: PdfSectionCapture[],
  options: ExportPdfOptions
): Promise<void> {
  if (sections.length === 0) return;
  const pixelRatio = options.pixelRatio ?? 1.5;
  const allSlices: PageSlice[] = [];

  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    options.onProgress?.(i + 1, sections.length, sec.title);
    const slices = await captureElementSlices(sec, options.theme, pixelRatio);
    allSlices.push(...slices);
  }

  saveSlicesToPdf(allSlices, options);
}

/**
 * Helper to create a clean off-screen desktop-width stage for capturing
 * inactive dashboard tabs without disturbing what the user is currently viewing.
 */
export function buildPdfFileName(prefix: string): string {
  const date = new Date();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${prefix}-${y}-${m}-${d}.pdf`;
}
