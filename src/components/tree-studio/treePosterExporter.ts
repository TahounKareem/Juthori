import { jsPDF } from 'jspdf';
import type {
  StudioPaperOrientation,
  StudioPaperSizeId,
  StudioTilingGrid,
} from '../../services/treeStudioService';

export interface PaperSizeSpec {
  id: StudioPaperSizeId;
  labelAr: string;
  shortLabel: string;
  widthMm: number;
  heightMm: number;
  bestForAr: string;
}

export const PAPER_SIZE_SPECS: PaperSizeSpec[] = [
  {
    id: 'A4',
    labelAr: 'A4 — مكتبي / منزلي',
    shortLabel: 'A4',
    widthMm: 210,
    heightMm: 297,
    bestForAr: 'للملفات المنزلية أو التجميع متعدد الأوراق',
  },
  {
    id: 'A3',
    labelAr: 'A3 — لوحة مكتب فاخرة',
    shortLabel: 'A3',
    widthMm: 297,
    heightMm: 420,
    bestForAr: 'للعائلات حتى 45 فرداً بوضوح ممتاز',
  },
  {
    id: 'A2',
    labelAr: 'A2 — برواز مجلس متوسط',
    shortLabel: 'A2',
    widthMm: 420,
    heightMm: 594,
    bestForAr: 'للعائلات من 40 إلى 110 فرداً',
  },
  {
    id: 'A1',
    labelAr: 'A1 — لوحة ديوانية كبرى',
    shortLabel: 'A1',
    widthMm: 594,
    heightMm: 841,
    bestForAr: 'للفروع والقبائل من 100 إلى 300 فرد',
  },
  {
    id: 'A0',
    labelAr: 'A0 — جدارية مطبعية ملكية',
    shortLabel: 'A0',
    widthMm: 841,
    heightMm: 1189,
    bestForAr: 'للقبائل والعشائر الكبرى (300 – 1000+ فرد)',
  },
  {
    id: 'scroll',
    labelAr: 'طومار / جدارية حرة',
    shortLabel: 'طومار',
    widthMm: 600,
    heightMm: 1400,
    bestForAr: 'مثالي للطومار العثماني والشجرات الطولية',
  },
];

export function parseTilingGrid(grid: StudioTilingGrid): {
  cols: number;
  rows: number;
  totalSheets: number;
} {
  const [cRaw, rRaw] = grid.split('x');
  const cols = Math.max(1, Number(cRaw) || 1);
  const rows = Math.max(1, Number(rRaw) || 1);
  return { cols, rows, totalSheets: cols * rows };
}

export function getOrientedPageDimensionsMm(
  paperSize: StudioPaperSizeId,
  orientation: StudioPaperOrientation
): { widthMm: number; heightMm: number } {
  const spec =
    PAPER_SIZE_SPECS.find((s) => s.id === paperSize) || PAPER_SIZE_SPECS[2];
  if (orientation === 'landscape') {
    return {
      widthMm: Math.max(spec.widthMm, spec.heightMm),
      heightMm: Math.min(spec.widthMm, spec.heightMm),
    };
  }
  return {
    widthMm: Math.min(spec.widthMm, spec.heightMm),
    heightMm: Math.max(spec.widthMm, spec.heightMm),
  };
}

export interface ClarityAdvisorRecommendation {
  recommendedPaper: StudioPaperSizeId;
  recommendedGrid: StudioTilingGrid;
  clarityGrade: 'excellent' | 'good' | 'tight';
  clarityLabelAr: string;
  estimatedNameHeightMm: number;
  effectiveTotalWidthMm: number;
  effectiveTotalHeightMm: number;
  adviceAr: string;
}

/**
 * Smart Clarity & Multi-Sheet Tiling Advisor:
 * Calculates physical printed typography size for the user's real tree node count and current paper/grid selection.
 */
export function recommendPosterSheetConfig(params: {
  nodesCount: number;
  paperSize: StudioPaperSizeId;
  orientation: StudioPaperOrientation;
  tilingGrid: StudioTilingGrid;
}): ClarityAdvisorRecommendation {
  const { nodesCount, paperSize, orientation, tilingGrid } = params;
  const page = getOrientedPageDimensionsMm(paperSize, orientation);
  const { cols, rows } = parseTilingGrid(tilingGrid);

  const overlapMm = cols > 1 || rows > 1 ? 12 : 0;
  const effectiveTotalWidthMm = Math.round(
    page.widthMm * cols - overlapMm * (cols - 1)
  );
  const effectiveTotalHeightMm = Math.round(
    page.heightMm * rows - overlapMm * (rows - 1)
  );

  // Recommend paper size based on real node count
  let recommendedPaper: StudioPaperSizeId = 'A3';
  let recommendedGrid: StudioTilingGrid = '1x1';
  if (nodesCount <= 22) {
    recommendedPaper = 'A3';
    recommendedGrid = '1x1';
  } else if (nodesCount <= 65) {
    recommendedPaper = 'A2';
    recommendedGrid = paperSize === 'A4' ? '2x2' : '1x1';
  } else if (nodesCount <= 180) {
    recommendedPaper = 'A1';
    recommendedGrid =
      paperSize === 'A4' ? '3x3' : paperSize === 'A3' ? '2x2' : '1x1';
  } else {
    recommendedPaper = 'A0';
    recommendedGrid =
      paperSize === 'A4'
        ? '4x4'
        : paperSize === 'A3'
          ? '3x3'
          : paperSize === 'A2'
            ? '2x2'
            : '1x1';
  }

  // Approximate printed height of individual leaf names in millimeters
  const densityDivisor = Math.max(5.5, Math.sqrt(Math.max(8, nodesCount)) * 1.48);
  const estimatedNameHeightMm = Number(
    Math.max(1.2, Math.min(9.5, (effectiveTotalWidthMm / 120) / (densityDivisor / 6.2))).toFixed(1)
  );

  let clarityGrade: 'excellent' | 'good' | 'tight' = 'excellent';
  let clarityLabelAr = 'وضوح متحفي ممتاز بالعين المجردة';
  let adviceAr = `مساحة الطباعة الفعلية (${effectiveTotalWidthMm} × ${effectiveTotalHeightMm} مم) تمنح أسماء ${nodesCount} فرداً وضوحاً فائقاً للعرض الجداري.`;

  if (estimatedNameHeightMm < 2.1) {
    clarityGrade = 'tight';
    clarityLabelAr = 'الخط دقيق — يُنصح بتكبير المقاس أو التقسيم';
    adviceAr = `تضم شجرتك ${nodesCount} فرداً، ولضمان قراءة مريحة لكل اسم يُنصح بمقاس ${recommendedPaper} (ورقة واحدة) أو تفعيل التقسيم متعدد الأوراق (${recommendedGrid}) عند الطباعة على ${paperSize}.`;
  } else if (estimatedNameHeightMm < 3.1) {
    clarityGrade = 'good';
    clarityLabelAr = 'وضوح جيد للقراءة القريبة';
    adviceAr = `الأسماء مقروءة بوضوح (${estimatedNameHeightMm} مم تقريباً). للحصول على حضور ديواني أوسع لـ ${nodesCount} فرداً، جرّب مقاس ${recommendedPaper} أو التقسيم ${recommendedGrid}.`;
  }

  return {
    recommendedPaper,
    recommendedGrid,
    clarityGrade,
    clarityLabelAr,
    estimatedNameHeightMm,
    effectiveTotalWidthMm,
    effectiveTotalHeightMm,
    adviceAr,
  };
}

function getCleanSerializedSvg(svgEl: SVGSVGElement): {
  svgMarkup: string;
  viewBoxWidth: number;
  viewBoxHeight: number;
} {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;

  // Strip preview-only overlays (e.g. tiling guide grid shown inside studio viewport)
  const previewOverlays = clone.querySelectorAll('[data-preview-overlay="true"]');
  previewOverlays.forEach((node) => node.remove());

  const vb = svgEl.viewBox?.baseVal;
  const viewBoxWidth =
    vb && vb.width > 0 ? vb.width : Number(svgEl.getAttribute('width')) || 1800;
  const viewBoxHeight =
    vb && vb.height > 0 ? vb.height : Number(svgEl.getAttribute('height')) || 2545;

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  clone.setAttribute('viewBox', `0 0 ${viewBoxWidth} ${viewBoxHeight}`);
  clone.setAttribute('width', String(viewBoxWidth));
  clone.setAttribute('height', String(viewBoxHeight));

  const serializer = new XMLSerializer();
  const raw = serializer.serializeToString(clone);
  const svgMarkup = raw.startsWith('<?xml')
    ? raw
    : `<?xml version="1.0" encoding="UTF-8"?>\n${raw}`;

  return { svgMarkup, viewBoxWidth, viewBoxHeight };
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function renderSvgToHighResCanvas(
  svgEl: SVGSVGElement,
  targetMaxLongEdgePx = 4200
): Promise<{
  canvas: HTMLCanvasElement;
  viewBoxWidth: number;
  viewBoxHeight: number;
}> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly
    }
  }

  const { svgMarkup, viewBoxWidth, viewBoxHeight } = getCleanSerializedSvg(svgEl);
  const aspect = viewBoxWidth / Math.max(1, viewBoxHeight);

  // Clamp canvas pixel dimensions safely below browser max canvas memory limits while keeping 300 DPI crispness
  const safeMaxEdge = Math.min(4800, Math.max(2200, targetMaxLongEdgePx));
  let canvasW: number;
  let canvasH: number;
  if (aspect >= 1) {
    canvasW = safeMaxEdge;
    canvasH = Math.round(safeMaxEdge / aspect);
  } else {
    canvasH = safeMaxEdge;
    canvasW = Math.round(safeMaxEdge * aspect);
  }

  const svgBlob = new Blob([svgMarkup], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error('تعذر تحويل لوحة المشجرة إلى صورة عالية الدقة.'));
      image.src = blobUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر تهيئة محرك الرسم (Canvas 2D).');
    }
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvasW, canvasH);

    return { canvas, viewBoxWidth, viewBoxHeight };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

/**
 * 1. Infinite Vector SVG Export for Professional Print Houses
 */
export function exportPosterAsVectorSvg(
  svgEl: SVGSVGElement,
  filenameBase: string
): void {
  const { svgMarkup } = getCleanSerializedSvg(svgEl);
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, `${filenameBase}.svg`);
}

/**
 * 2. Ultra-HD 300 DPI PNG Export
 */
export async function exportPosterAsUltraHdPng(
  svgEl: SVGSVGElement,
  filenameBase: string,
  targetLongEdgePx = 4400
): Promise<void> {
  const { canvas } = await renderSvgToHighResCanvas(svgEl, targetLongEdgePx);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('تعذر توليد ملف الصورة PNG.'));
      },
      'image/png',
      1.0
    );
  });
  triggerBlobDownload(blob, `${filenameBase}.png`);
}

function drawCropMarksMm(
  pdf: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  markLen = 5
): void {
  pdf.setDrawColor(95, 75, 50);
  pdf.setLineWidth(0.25);
  const gap = 1.5;

  // Top-left
  pdf.line(x - gap - markLen, y, x - gap, y);
  pdf.line(x, y - gap - markLen, x, y - gap);
  // Top-right
  pdf.line(x + w + gap, y, x + w + gap + markLen, y);
  pdf.line(x + w, y - gap - markLen, x + w, y - gap);
  // Bottom-left
  pdf.line(x - gap - markLen, y + h, x - gap, y + h);
  pdf.line(x, y + h + gap, x, y + h + gap + markLen);
  // Bottom-right
  pdf.line(x + w + gap, y + h, x + w + gap + markLen, y + h);
  pdf.line(x + w, y + h + gap, x + w, y + h + gap + markLen);
}

/**
 * 3. Millimeter-Accurate Print PDF Export (Single Sheet A4..A0 OR Multi-Sheet Tiled Poster)
 * Multi-sheet PDF starts with an Assembly Guide Map followed by individual tiles with 12mm glue overlap & crop marks.
 */
export async function exportPosterAsPrintPdf(
  svgEl: SVGSVGElement,
  filenameBase: string,
  options: {
    paperSize: StudioPaperSizeId;
    orientation: StudioPaperOrientation;
    tilingGrid: StudioTilingGrid;
    documentCode: string;
    editionLabel: string;
  }
): Promise<{ pagesCount: number }> {
  const { paperSize, orientation, tilingGrid, documentCode } = options;
  const page = getOrientedPageDimensionsMm(paperSize, orientation);
  const { cols, rows, totalSheets } = parseTilingGrid(tilingGrid);

  // High-res master raster canvas (extra dense when tiling across multiple sheets)
  const masterLongEdge = totalSheets > 1 ? 4600 : 4000;
  const { canvas } = await renderSvgToHighResCanvas(svgEl, masterLongEdge);

  const pdf = new jsPDF({
    orientation: page.widthMm >= page.heightMm ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [page.widthMm, page.heightMm],
    compress: true,
  });

  if (totalSheets === 1) {
    const bleedMargin = Math.max(6, Math.min(12, page.widthMm * 0.02));
    const availW = page.widthMm - bleedMargin * 2;
    const availH = page.heightMm - bleedMargin * 2;
    const imgRatio = canvas.width / Math.max(1, canvas.height);

    let drawW = availW;
    let drawH = drawW / imgRatio;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * imgRatio;
    }
    const drawX = (page.widthMm - drawW) / 2;
    const drawY = (page.heightMm - drawH) / 2;

    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.96);
    pdf.addImage(jpegDataUrl, 'JPEG', drawX, drawY, drawW, drawH, undefined, 'FAST');
    drawCropMarksMm(pdf, drawX, drawY, drawW, drawH, 4.5);

    pdf.save(`${filenameBase}.pdf`);
    return { pagesCount: 1 };
  }

  // MULTI-SHEET TILED POSTER MODE:
  // Page 1 — Assembly Guide Map
  const guideMargin = 14;
  pdf.setFillColor(250, 247, 242);
  pdf.rect(0, 0, page.widthMm, page.heightMm, 'F');
  pdf.setDrawColor(154, 107, 47);
  pdf.setLineWidth(0.7);
  pdf.rect(8, 8, page.widthMm - 16, page.heightMm - 16);

  pdf.setTextColor(31, 31, 28);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.text(
    `JUTHORI POSTER ASSEMBLY GUIDE (${cols} x ${rows} = ${totalSheets} SHEETS)`,
    page.widthMm / 2,
    20,
    { align: 'center' }
  );
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.text(
    `Sheet Size: ${paperSize.toUpperCase()} (${page.widthMm}x${page.heightMm}mm)  |  Glue Overlap: 12mm  |  Doc: ${documentCode}`,
    page.widthMm / 2,
    27,
    { align: 'center' }
  );

  // Fit preview thumbnail centered on Page 1 with overlaid tile labels (A1, A2, B1...)
  const previewMaxW = page.widthMm - guideMargin * 2 - 10;
  const previewMaxH = page.heightMm - 58;
  const imgRatio = canvas.width / Math.max(1, canvas.height);
  let prevW = previewMaxW;
  let prevH = prevW / imgRatio;
  if (prevH > previewMaxH) {
    prevH = previewMaxH;
    prevW = prevH * imgRatio;
  }
  const prevX = (page.widthMm - prevW) / 2;
  const prevY = 34 + (previewMaxH - prevH) / 2;

  const previewDataUrl = canvas.toDataURL('image/jpeg', 0.88);
  pdf.addImage(previewDataUrl, 'JPEG', prevX, prevY, prevW, prevH, undefined, 'FAST');

  // Overlay dashed tile grid + labels on Assembly Guide Map
  const rowLetters = 'ABCDEFGHIJ';
  const cellW = prevW / cols;
  const cellH = prevH / rows;
  pdf.setDrawColor(217, 119, 87);
  pdf.setLineWidth(0.5);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = prevX + c * cellW;
      const cy = prevY + r * cellH;
      pdf.rect(cx, cy, cellW, cellH);
      const label = `${rowLetters[r] || r + 1}${c + 1}`;
      pdf.setFillColor(250, 247, 242);
      pdf.roundedRect(cx + cellW / 2 - 7, cy + cellH / 2 - 4.5, 14, 9, 1.5, 1.5, 'FD');
      pdf.setTextColor(180, 72, 42);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.text(label, cx + cellW / 2, cy + cellH / 2 + 1.5, { align: 'center' });
    }
  }

  pdf.setTextColor(75, 65, 52);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.text(
    'Cut along outer corner crop marks. Align and glue internal 12mm overlap strips matching sheet labels A1..',
    page.widthMm / 2,
    page.heightMm - 12,
    { align: 'center' }
  );

  // Pages 2..N — Individual High-Res Tiles with 12mm Glue Overlap + Crop Marks
  const OVERLAP_MM = 12;
  const outerMarginMm = 10;
  const printableW = page.widthMm - outerMarginMm * 2;
  const printableH = page.heightMm - outerMarginMm * 2;

  const totalMosaicW = printableW * cols - OVERLAP_MM * (cols - 1);
  const totalMosaicH = printableH * rows - OVERLAP_MM * (rows - 1);

  // Fit the poster proportionally inside the total mosaic area
  let mosaicPosterW = totalMosaicW;
  let mosaicPosterH = mosaicPosterW / imgRatio;
  if (mosaicPosterH > totalMosaicH) {
    mosaicPosterH = totalMosaicH;
    mosaicPosterW = mosaicPosterH * imgRatio;
  }
  const mosaicOffsetX = (totalMosaicW - mosaicPosterW) / 2;
  const mosaicOffsetY = (totalMosaicH - mosaicPosterH) / 2;
  const pxPerMmX = canvas.width / mosaicPosterW;
  const pxPerMmY = canvas.height / mosaicPosterH;

  const tileCanvas = document.createElement('canvas');
  const tileCtx = tileCanvas.getContext('2d');
  if (!tileCtx) {
    throw new Error('تعذر إنشاء لوحة تقطيع الصفحات.');
  }

  const tilePxW = Math.min(2600, Math.round(printableW * 9.5));
  const tilePxH = Math.min(3400, Math.round(printableH * 9.5));
  tileCanvas.width = tilePxW;
  tileCanvas.height = tilePxH;

  const stepX = printableW - OVERLAP_MM;
  const stepY = printableH - OVERLAP_MM;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      pdf.addPage([page.widthMm, page.heightMm], page.widthMm >= page.heightMm ? 'landscape' : 'portrait');
      const tileLabel = `${rowLetters[r] || r + 1}${c + 1}`;

      // Clear tile canvas to archival paper white
      tileCtx.fillStyle = '#FAF7F2';
      tileCtx.fillRect(0, 0, tilePxW, tilePxH);

      // Compute mosaic-mm window for this tile
      const winX0 = c * stepX;
      const winY0 = r * stepY;
      const winX1 = winX0 + printableW;
      const winY1 = winY0 + printableH;

      // Intersect with poster bounds inside mosaic
      const interX0 = Math.max(winX0, mosaicOffsetX);
      const interY0 = Math.max(winY0, mosaicOffsetY);
      const interX1 = Math.min(winX1, mosaicOffsetX + mosaicPosterW);
      const interY1 = Math.min(winY1, mosaicOffsetY + mosaicPosterH);

      if (interX1 > interX0 && interY1 > interY0) {
        const srcX = (interX0 - mosaicOffsetX) * pxPerMmX;
        const srcY = (interY0 - mosaicOffsetY) * pxPerMmY;
        const srcW = (interX1 - interX0) * pxPerMmX;
        const srcH = (interY1 - interY0) * pxPerMmY;

        const dstX = ((interX0 - winX0) / printableW) * tilePxW;
        const dstY = ((interY0 - winY0) / printableH) * tilePxH;
        const dstW = ((interX1 - interX0) / printableW) * tilePxW;
        const dstH = ((interY1 - interY0) / printableH) * tilePxH;

        tileCtx.imageSmoothingEnabled = true;
        tileCtx.imageSmoothingQuality = 'high';
        tileCtx.drawImage(canvas, srcX, srcY, srcW, srcH, dstX, dstY, dstW, dstH);
      }

      const tileUrl = tileCanvas.toDataURL('image/jpeg', 0.95);
      pdf.addImage(
        tileUrl,
        'JPEG',
        outerMarginMm,
        outerMarginMm,
        printableW,
        printableH,
        undefined,
        'FAST'
      );

      // Draw precision corner crop marks
      drawCropMarksMm(pdf, outerMarginMm, outerMarginMm, printableW, printableH, 5);

      // Draw dashed 12mm glue-overlap alignment guide on internal edges
      pdf.setDrawColor(195, 110, 80);
      pdf.setLineWidth(0.2);
      if (c > 0) {
        pdf.line(
          outerMarginMm + OVERLAP_MM,
          outerMarginMm,
          outerMarginMm + OVERLAP_MM,
          outerMarginMm + printableH
        );
      }
      if (r > 0) {
        pdf.line(
          outerMarginMm,
          outerMarginMm + OVERLAP_MM,
          outerMarginMm + printableW,
          outerMarginMm + OVERLAP_MM
        );
      }

      // Tile footer caption in safe outer trim margin
      pdf.setTextColor(95, 78, 56);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.text(
        `Tile ${tileLabel} (Row ${r + 1}/${rows}, Col ${c + 1}/${cols})  |  12mm Glue Overlap  |  ${documentCode}`,
        page.widthMm / 2,
        page.heightMm - 3.8,
        { align: 'center' }
      );
    }
  }

  pdf.save(`${filenameBase}_${cols}x${rows}.pdf`);
  return { pagesCount: 1 + totalSheets };
}
