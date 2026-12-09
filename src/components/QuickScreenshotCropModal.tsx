import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crop,
  Loader2,
  Maximize2,
  RotateCw,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';

export interface QuickScreenshotCropModalProps {
  isOpen: boolean;
  sourceFile: File | Blob | null;
  sourceDataUrl?: string | null;
  sourceFilename?: string;
  showInstantParseAction?: boolean;
  onCancel: () => void;
  onConfirmCrop: (croppedFile: File, instantParse: boolean) => void | Promise<void>;
}

interface NormalizedRect {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

type DragMode =
  | 'draw'
  | 'move'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w';

interface DragState {
  mode: DragMode;
  startX: number; // normalized 0..1
  startY: number; // normalized 0..1
  initialRect: NormalizedRect;
}

const FULL_RECT: NormalizedRect = { x: 0, y: 0, w: 1, h: 1 };
const MIN_CROP_FRACTION = 0.03;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function isFullSelection(rect: NormalizedRect): boolean {
  return (
    rect.x <= 0.005 &&
    rect.y <= 0.005 &&
    rect.w >= 0.99 &&
    rect.h >= 0.99
  );
}

async function renderRotatedImageUrl(
  baseImg: HTMLImageElement,
  rotationDeg: number
): Promise<string> {
  const deg = ((rotationDeg % 360) + 360) % 360;
  const srcW = baseImg.naturalWidth || baseImg.width;
  const srcH = baseImg.naturalHeight || baseImg.height;
  const swap = deg === 90 || deg === 270;
  const canvas = document.createElement('canvas');
  canvas.width = swap ? srcH : srcW;
  canvas.height = swap ? srcW : srcH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return baseImg.src;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.drawImage(baseImg, -srcW / 2, -srcH / 2, srcW, srcH);
  ctx.restore();

  return new Promise<string>((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(URL.createObjectURL(blob));
        } else {
          resolve(canvas.toDataURL('image/jpeg', 0.95));
        }
      },
      'image/jpeg',
      0.95
    );
  });
}

/**
 * Zero-dependency Smart Auto-Detect Invoice Bounding Box.
 * Downscales the pasted screenshot onto an in-memory canvas (~360px wide),
 * strips browser chrome (top <=14%) & OS taskbar (bottom <=9%), and finds the
 * tight bounding box of either a bright invoice sheet on a dark/gray backdrop
 * or the ink/text/logo block on a white webpage, adding comfortable 3.5% padding.
 */
function detectInvoiceBoundingBox(
  img: HTMLImageElement
): { rect: NormalizedRect; detected: boolean } {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW < 80 || natH < 80) {
    return { rect: FULL_RECT, detected: false };
  }

  const targetW = Math.min(360, natW);
  const targetH = Math.max(40, Math.round((natH / natW) * targetW));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { rect: FULL_RECT, detected: false };

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(0, 0, targetW, targetH).data;
  } catch {
    return { rect: FULL_RECT, detected: false };
  }

  const totalPx = targetW * targetH;
  const luma = new Uint8Array(totalPx);
  for (let i = 0, p = 0; p < totalPx; i += 4, p += 1) {
    luma[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
  }

  const rowUniformityAndMedian = (y: number) => {
    const rowOff = y * targetW;
    let sum = 0;
    const step = Math.max(1, Math.floor(targetW / 90));
    const samples: number[] = [];
    for (let x = 0; x < targetW; x += step) {
      const lv = luma[rowOff + x];
      samples.push(lv);
      sum += lv;
    }
    samples.sort((a, b) => a - b);
    const median = samples[Math.floor(samples.length / 2)] ?? 255;
    let nearMedian = 0;
    for (let i = 0; i < samples.length; i += 1) {
      if (Math.abs(samples[i] - median) <= 12) nearMedian += 1;
    }
    const uniformRatio = samples.length > 0 ? nearMedian / samples.length : 0;
    const mean = samples.length > 0 ? sum / samples.length : 255;
    return { median, mean, uniformRatio };
  };

  // 1. Exclude browser tabs & address bar in top 14%
  const maxTopScan = Math.floor(targetH * 0.14);
  let topBound = 0;
  let lastChromeDivider = -1;

  for (let y = 0; y < maxTopScan; y += 1) {
    const { median, uniformRatio } = rowUniformityAndMedian(y);
    // Horizontal chrome bar (dark or gray toolbar band)
    const isChromeRow = uniformRatio >= 0.72 && median < 248;
    // Detect horizontal border divider between browser chrome and webpage content
    if (y >= Math.floor(targetH * 0.035) && y + 1 < targetH) {
      const offA = y * targetW;
      const offB = (y + 1) * targetW;
      let edgeHits = 0;
      for (let x = 4; x < targetW - 4; x += 2) {
        if (Math.abs(luma[offA + x] - luma[offB + x]) >= 10) edgeHits += 1;
      }
      const edgeFrac = edgeHits / Math.max(1, (targetW - 8) / 2);
      if (edgeFrac >= 0.62 && uniformRatio >= 0.68) {
        lastChromeDivider = y + 1;
      }
    }
    if (isChromeRow && y === topBound) {
      topBound = y + 1;
    }
  }
  if (lastChromeDivider > topBound && lastChromeDivider <= maxTopScan) {
    topBound = lastChromeDivider;
  }

  // 2. Exclude OS taskbar (e.g., Windows dark/tinted taskbar) in bottom 9%
  const minBottomScan = Math.ceil(targetH * 0.91);
  let bottomBound = targetH - 1;
  for (let y = targetH - 1; y >= minBottomScan; y -= 1) {
    const { median, uniformRatio } = rowUniformityAndMedian(y);
    const isTaskbarRow = uniformRatio >= 0.68 && median < 238;
    if (isTaskbarRow && y === bottomBound) {
      bottomBound = y - 1;
    } else if (bottomBound < targetH - 1) {
      break;
    }
  }

  if (bottomBound - topBound < Math.floor(targetH * 0.25)) {
    topBound = 0;
    bottomBound = targetH - 1;
  }

  // 3. Estimate background color along left & right margins inside content area
  const bgSamplesR: number[] = [];
  const bgSamplesG: number[] = [];
  const bgSamplesB: number[] = [];
  const bgSamplesL: number[] = [];
  const yStep = Math.max(1, Math.floor((bottomBound - topBound) / 40));
  for (let y = topBound + 2; y <= bottomBound - 2; y += yStep) {
    const xs = [2, 4, targetW - 6, targetW - 4];
    for (const x of xs) {
      if (x < 0 || x >= targetW) continue;
      const idx = (y * targetW + x) * 4;
      bgSamplesR.push(data[idx]);
      bgSamplesG.push(data[idx + 1]);
      bgSamplesB.push(data[idx + 2]);
      bgSamplesL.push(luma[y * targetW + x]);
    }
  }
  const pickMedian = (arr: number[], fallback: number) => {
    if (arr.length === 0) return fallback;
    const sorted = [...arr].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  };
  const bgR = pickMedian(bgSamplesR, 255);
  const bgG = pickMedian(bgSamplesG, 255);
  const bgB = pickMedian(bgSamplesB, 255);
  const bgLuma = pickMedian(bgSamplesL, 255);

  // Exclude rightmost ~2% thin browser scrollbar when scanning content
  const contentRightLimit = targetW - Math.max(4, Math.round(targetW * 0.022));
  const mask = new Uint8Array(totalPx);

  if (bgLuma < 224) {
    // Dark or gray backdrop surrounding a bright invoice card/paper
    const brightFloor = Math.max(bgLuma + 22, 205);
    for (let y = topBound; y <= bottomBound; y += 1) {
      const rowOff = y * targetW;
      for (let x = 0; x < contentRightLimit; x += 1) {
        const p = rowOff + x;
        const idx = p * 4;
        const lv = luma[p];
        const colorDiff =
          Math.abs(data[idx] - bgR) +
          Math.abs(data[idx + 1] - bgG) +
          Math.abs(data[idx + 2] - bgB);
        if (lv >= brightFloor || colorDiff >= 48) {
          mask[p] = 1;
        }
      }
    }
  } else {
    // Light/white webpage backdrop: detect ink density & local color/contrast pixels
    for (let y = topBound; y <= bottomBound; y += 1) {
      const rowOff = y * targetW;
      for (let x = 0; x < contentRightLimit; x += 1) {
        const p = rowOff + x;
        const idx = p * 4;
        const lv = luma[p];
        const maxChanDiff = Math.max(
          Math.abs(data[idx] - bgR),
          Math.abs(data[idx + 1] - bgG),
          Math.abs(data[idx + 2] - bgB)
        );
        const rightDiff =
          x + 1 < contentRightLimit ? Math.abs(lv - luma[p + 1]) : 0;
        const downDiff =
          y + 1 <= bottomBound ? Math.abs(lv - luma[p + targetW]) : 0;
        if (lv < 238 || maxChanDiff > 14 || rightDiff + downDiff > 16) {
          mask[p] = 1;
        }
      }
    }
  }

  // 4. Denoise isolated pixels (require >= 2 active neighbors in 3x3 window)
  const cleanMask = new Uint8Array(totalPx);
  const rowCounts = new Int32Array(targetH);
  const colCounts = new Int32Array(targetW);

  for (let y = Math.max(1, topBound); y <= Math.min(targetH - 2, bottomBound); y += 1) {
    const rowOff = y * targetW;
    for (let x = 1; x < contentRightLimit - 1; x += 1) {
      const p = rowOff + x;
      if (!mask[p]) continue;
      const neighbors =
        mask[p - 1] +
        mask[p + 1] +
        mask[p - targetW] +
        mask[p + targetW] +
        mask[p - targetW - 1] +
        mask[p - targetW + 1] +
        mask[p + targetW - 1] +
        mask[p + targetW + 1];
      if (neighbors >= 2) {
        cleanMask[p] = 1;
        rowCounts[y] += 1;
        colCounts[x] += 1;
      }
    }
  }

  // Require a minimal row/col ink threshold to skip tiny stray UI specks
  const minRowPx = bgLuma < 224 ? Math.max(6, Math.floor(targetW * 0.04)) : 2;
  const minColPx = bgLuma < 224 ? Math.max(6, Math.floor(targetH * 0.04)) : 2;

  let minY = -1;
  let maxY = -1;
  for (let y = topBound; y <= bottomBound; y += 1) {
    if (rowCounts[y] >= minRowPx) {
      if (minY === -1) minY = y;
      maxY = y;
    }
  }

  let minX = -1;
  let maxX = -1;
  for (let x = 0; x < contentRightLimit; x += 1) {
    if (colCounts[x] >= minColPx) {
      if (minX === -1) minX = x;
      maxX = x;
    }
  }

  if (minX === -1 || maxX <= minX || minY === -1 || maxY <= minY) {
    return { rect: FULL_RECT, detected: false };
  }

  // 5. Add comfortable 3.5% margin around detected invoice block
  const padX = 0.035;
  const padY = 0.035;
  const nx = clamp(minX / targetW - padX, 0, 1);
  const ny = clamp(minY / targetH - padY, 0, 1);
  const nx2 = clamp((maxX + 1) / targetW + padX, 0, 1);
  const ny2 = clamp((maxY + 1) / targetH + padY, 0, 1);
  const nw = nx2 - nx;
  const nh = ny2 - ny;

  // Validate logical bounds: >15% width & height, and meaningfully cropped (<94%)
  if (nw > 0.15 && nh > 0.15 && (nw < 0.94 || nh < 0.94)) {
    return {
      rect: { x: nx, y: ny, w: nw, h: nh },
      detected: true,
    };
  }

  return { rect: FULL_RECT, detected: false };
}

export const QuickScreenshotCropModal: React.FC<
  QuickScreenshotCropModalProps
> = ({
  isOpen,
  sourceFile,
  sourceDataUrl,
  sourceFilename,
  showInstantParseAction = true,
  onCancel,
  onConfirmCrop,
}) => {
  const [baseObjectUrl, setBaseObjectUrl] = useState<string | null>(null);
  const [displayUrl, setDisplayUrl] = useState<string | null>(null);
  const [rotation, setRotation] = useState<number>(0);
  const [cropRect, setCropRect] = useState<NormalizedRect>(FULL_RECT);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportActionType, setExportActionType] = useState<
    'crop' | 'instant' | 'full' | null
  >(null);
  const [wasAutoDetected, setWasAutoDetected] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const baseImgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const rotatedBlobUrlRef = useRef<string | null>(null);
  const autoDetectedUrlRef = useRef<string | null>(null);

  // Load base image URL whenever modal opens with a new source
  useEffect(() => {
    if (!isOpen) {
      setRotation(0);
      setCropRect(FULL_RECT);
      setNaturalSize({ w: 0, h: 0 });
      setIsExporting(false);
      setExportActionType(null);
      setWasAutoDetected(false);
      autoDetectedUrlRef.current = null;
      return;
    }

    let createdUrl: string | null = null;
    if (sourceFile) {
      createdUrl = URL.createObjectURL(sourceFile);
      setBaseObjectUrl(createdUrl);
      setDisplayUrl(createdUrl);
    } else if (sourceDataUrl) {
      setBaseObjectUrl(sourceDataUrl);
      setDisplayUrl(sourceDataUrl);
    } else {
      setBaseObjectUrl(null);
      setDisplayUrl(null);
    }

    setRotation(0);
    setCropRect(FULL_RECT);
    setWasAutoDetected(false);
    autoDetectedUrlRef.current = null;

    return () => {
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [isOpen, sourceFile, sourceDataUrl]);

  // Keep a decoded HTMLImageElement of the base image for lossless 90-deg rotations
  useEffect(() => {
    if (!baseObjectUrl) {
      baseImgRef.current = null;
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) {
        baseImgRef.current = img;
      }
    };
    img.src = baseObjectUrl;
    return () => {
      cancelled = true;
    };
  }, [baseObjectUrl]);

  // Re-render rotated preview URL whenever rotation changes
  useEffect(() => {
    if (!isOpen || !baseObjectUrl) return;
    let cancelled = false;

    const cleanupPrevRotated = () => {
      if (rotatedBlobUrlRef.current) {
        URL.revokeObjectURL(rotatedBlobUrlRef.current);
        rotatedBlobUrlRef.current = null;
      }
    };

    if (rotation % 360 === 0) {
      cleanupPrevRotated();
      setDisplayUrl(baseObjectUrl);
      setCropRect(FULL_RECT);
      return;
    }

    const runRotate = async () => {
      let baseImg = baseImgRef.current;
      if (!baseImg || !baseImg.complete) {
        baseImg = await new Promise<HTMLImageElement>((resolve, reject) => {
          const temp = new Image();
          temp.onload = () => resolve(temp);
          temp.onerror = reject;
          temp.src = baseObjectUrl;
        });
        baseImgRef.current = baseImg;
      }
      const nextUrl = await renderRotatedImageUrl(baseImg, rotation);
      if (cancelled) {
        if (nextUrl.startsWith('blob:')) URL.revokeObjectURL(nextUrl);
        return;
      }
      cleanupPrevRotated();
      if (nextUrl.startsWith('blob:')) {
        rotatedBlobUrlRef.current = nextUrl;
      }
      setDisplayUrl(nextUrl);
      setCropRect(FULL_RECT);
    };

    void runRotate();

    return () => {
      cancelled = true;
    };
  }, [isOpen, baseObjectUrl, rotation]);

  // Cleanup rotated blob URL on unmount
  useEffect(() => {
    return () => {
      if (rotatedBlobUrlRef.current) {
        URL.revokeObjectURL(rotatedBlobUrlRef.current);
        rotatedBlobUrlRef.current = null;
      }
    };
  }, []);

  // Pointer coordinate converter relative to displayed image bounds
  const getNormalizedPoint = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } => {
      const el = stageRef.current;
      if (!el) return { x: 0, y: 0 };
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
      return {
        x: clamp((clientX - rect.left) / rect.width, 0, 1),
        y: clamp((clientY - rect.top) / rect.height, 0, 1),
      };
    },
    []
  );

  const startDrag = (
    e: React.PointerEvent,
    mode: DragMode
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    dragRef.current = {
      mode,
      startX: pt.x,
      startY: pt.y,
      initialRect: { ...cropRect },
    };
    if (mode === 'draw') {
      setCropRect({ x: pt.x, y: pt.y, w: 0.001, h: 0.001 });
    }
    try {
      stageRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const pt = getNormalizedPoint(e.clientX, e.clientY);

    // Snipping-Tool behavior: if currently full image, or pointer is outside current crop box,
    // immediately draw a fresh crop rectangle under the pointer!
    const insideCrop =
      pt.x >= cropRect.x &&
      pt.x <= cropRect.x + cropRect.w &&
      pt.y >= cropRect.y &&
      pt.y <= cropRect.y + cropRect.h;

    if (!isFullSelection(cropRect) && insideCrop) {
      startDrag(e, 'move');
    } else {
      startDrag(e, 'draw');
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    e.preventDefault();

    const pt = getNormalizedPoint(e.clientX, e.clientY);
    const dx = pt.x - drag.startX;
    const dy = pt.y - drag.startY;
    const init = drag.initialRect;

    if (drag.mode === 'draw') {
      const left = Math.min(drag.startX, pt.x);
      const top = Math.min(drag.startY, pt.y);
      const width = Math.abs(pt.x - drag.startX);
      const height = Math.abs(pt.y - drag.startY);
      setCropRect({
        x: clamp(left, 0, 1),
        y: clamp(top, 0, 1),
        w: clamp(width, 0.001, 1 - left),
        h: clamp(height, 0.001, 1 - top),
      });
      return;
    }

    if (drag.mode === 'move') {
      const nextX = clamp(init.x + dx, 0, 1 - init.w);
      const nextY = clamp(init.y + dy, 0, 1 - init.h);
      setCropRect({ x: nextX, y: nextY, w: init.w, h: init.h });
      return;
    }

    // Resize via any of the 8 handles
    let left = init.x;
    let top = init.y;
    let right = init.x + init.w;
    let bottom = init.y + init.h;

    if (drag.mode.includes('w')) {
      left = clamp(init.x + dx, 0, right - MIN_CROP_FRACTION);
    }
    if (drag.mode.includes('e')) {
      right = clamp(init.x + init.w + dx, left + MIN_CROP_FRACTION, 1);
    }
    if (drag.mode.includes('n')) {
      top = clamp(init.y + dy, 0, bottom - MIN_CROP_FRACTION);
    }
    if (drag.mode.includes('s')) {
      bottom = clamp(init.y + init.h + dy, top + MIN_CROP_FRACTION, 1);
    }

    setCropRect({
      x: left,
      y: top,
      w: Math.max(MIN_CROP_FRACTION, right - left),
      h: Math.max(MIN_CROP_FRACTION, bottom - top),
    });
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    try {
      stageRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    // If user just single-clicked without dragging a meaningful rectangle, revert cleanly to full image
    if (drag.mode === 'draw') {
      setCropRect((curr) =>
        curr.w < MIN_CROP_FRACTION || curr.h < MIN_CROP_FRACTION
          ? FULL_RECT
          : curr
      );
    }
  };

  // Native-Resolution Canvas Export
  const exportCroppedFile = useCallback(
    async (useFullImage: boolean, instantParse: boolean) => {
      if (isExporting) return;
      const img = imgRef.current;
      if (!img || !img.naturalWidth || !img.naturalHeight) return;

      setIsExporting(true);
      setExportActionType(
        useFullImage ? 'full' : instantParse ? 'instant' : 'crop'
      );

      try {
        const targetRect = useFullImage ? FULL_RECT : cropRect;
        const sx = Math.round(targetRect.x * img.naturalWidth);
        const sy = Math.round(targetRect.y * img.naturalHeight);
        const sw = Math.max(1, Math.round(targetRect.w * img.naturalWidth));
        const sh = Math.max(1, Math.round(targetRect.h * img.naturalHeight));

        const canvas = document.createElement('canvas');
        canvas.width = sw;
        canvas.height = sh;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D context unavailable');

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, sw, sh);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
        );
        if (!blob) throw new Error('Failed to encode cropped image');

        const baseName = sourceFilename
          ? sourceFilename.replace(/\.[a-z0-9]{2,5}$/i, '')
          : '';
        const finalFilename =
          baseName && !baseName.toLowerCase().startsWith('screenshot_invoice_')
            ? `${baseName}_cropped.jpg`
            : `screenshot_invoice_${Date.now()}.jpg`;

        const croppedFile = new File([blob], finalFilename, {
          type: 'image/jpeg',
          lastModified: Date.now(),
        });

        await onConfirmCrop(croppedFile, instantParse);
      } finally {
        setIsExporting(false);
        setExportActionType(null);
      }
    },
    [cropRect, isExporting, onConfirmCrop, sourceFilename]
  );

  // Keyboard shortcuts: Enter -> Instant Crop & Parse (primary), Escape -> Cancel
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!isExporting) onCancel();
      } else if (e.key === 'Enter') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON') return; // let focused button execute its own action
        e.preventDefault();
        if (!isExporting) {
          void exportCroppedFile(false, Boolean(showInstantParseAction));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isExporting, onCancel, exportCroppedFile, showInstantParseAction]);

  if (!isOpen || !displayUrl) return null;

  const cropPixelW = Math.round(cropRect.w * naturalSize.w);
  const cropPixelH = Math.round(cropRect.h * naturalSize.h);
  const fullSelected = isFullSelection(cropRect);

  const handles: Array<{
    mode: DragMode;
    posClass: string;
    cursorClass: string;
  }> = [
    {
      mode: 'nw',
      posClass: '-top-2 -left-2',
      cursorClass: 'cursor-nwse-resize',
    },
    {
      mode: 'n',
      posClass: '-top-2 left-1/2 -translate-x-1/2',
      cursorClass: 'cursor-ns-resize',
    },
    {
      mode: 'ne',
      posClass: '-top-2 -right-2',
      cursorClass: 'cursor-nesw-resize',
    },
    {
      mode: 'e',
      posClass: 'top-1/2 -right-2 -translate-y-1/2',
      cursorClass: 'cursor-ew-resize',
    },
    {
      mode: 'se',
      posClass: '-bottom-2 -right-2',
      cursorClass: 'cursor-nwse-resize',
    },
    {
      mode: 's',
      posClass: '-bottom-2 left-1/2 -translate-x-1/2',
      cursorClass: 'cursor-ns-resize',
    },
    {
      mode: 'sw',
      posClass: '-bottom-2 -left-2',
      cursorClass: 'cursor-nesw-resize',
    },
    {
      mode: 'w',
      posClass: 'top-1/2 -left-2 -translate-y-1/2',
      cursorClass: 'cursor-ew-resize',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="قص وتجهيز الفاتورة من الحافظة"
      dir="rtl"
      className="fixed inset-0 z-[70] bg-[#1A120C]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="bg-[#FAF6EE] border border-[#E2D5C3] rounded-3xl shadow-2xl max-w-4xl w-full overflow-hidden my-auto flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#FAF6EE] border-b border-[#E5D9C8] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#F3ECE1] border border-[#E2D5C3] text-[#C26D4A] flex items-center justify-center shrink-0">
              <Crop className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-display font-extrabold text-[#3E2B1C] leading-snug">
                قص وتجهيز الفاتورة من الحافظة
              </h3>
              <p className="text-[11.5px] text-[#7A634A] mt-0.5">
                {wasAutoDetected ? (
                  <>
                    تم تحديد حدود الفاتورة تلقائياً — عدّل الإطار إن رغبت أو اضغط{' '}
                    <span className="font-mono font-bold text-[#3E2B1C]">
                      Enter
                    </span>{' '}
                    {showInstantParseAction ? 'للتحويل الفوري' : 'للإرفاق الفوري'}
                  </>
                ) : (
                  <>
                    اسحب بالماوس لتحديد الفاتورة بدقة، ثم اضغط{' '}
                    <span className="font-mono font-bold text-[#3E2B1C]">
                      Enter
                    </span>{' '}
                    {showInstantParseAction ? 'للتحويل الفوري' : 'للإرفاق الفوري'}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                autoDetectedUrlRef.current = null;
                setRotation((r) => (r + 90) % 360);
              }}
              disabled={isExporting}
              className="h-9 px-3 rounded-xl bg-white hover:bg-[#F3ECE1] border border-[#E2D5C3] hover:border-[#C26D4A] text-xs font-semibold text-[#3E2B1C] inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
            >
              <RotateCw className="w-3.5 h-3.5 text-[#C26D4A]" />
              <span>تدوير 90° ↻</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCropRect(FULL_RECT);
                setWasAutoDetected(false);
              }}
              disabled={isExporting || fullSelected}
              className="h-9 px-3 rounded-xl bg-white hover:bg-[#F3ECE1] border border-[#E2D5C3] hover:border-[#C26D4A] text-xs font-semibold text-[#3E2B1C] inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap disabled:opacity-50"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#7A634A]" />
              <span>تحديد الكل</span>
            </button>

            <button
              type="button"
              onClick={onCancel}
              disabled={isExporting}
              aria-label="إغلاق نافذة القص"
              className="w-9 h-9 rounded-xl bg-white hover:bg-[#FDF2EE] border border-[#E2D5C3] text-[#7A634A] hover:text-[#C26D4A] flex items-center justify-center cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive Crop Workspace (Warm Dark Studio Canvas) */}
        <div className="bg-[#231A13] p-4 sm:p-6 flex items-center justify-center overflow-hidden select-none min-h-[300px]">
          <div
            ref={stageRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            className="relative inline-block max-w-full touch-none select-none cursor-crosshair"
          >
            <img
              ref={imgRef}
              src={displayUrl}
              alt="معاينة لقطة الشاشة للقص"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setNaturalSize({
                  w: el.naturalWidth || 0,
                  h: el.naturalHeight || 0,
                });
                if (autoDetectedUrlRef.current !== displayUrl) {
                  autoDetectedUrlRef.current = displayUrl;
                  const result = detectInvoiceBoundingBox(el);
                  setCropRect(result.rect);
                  setWasAutoDetected(result.detected);
                }
              }}
              className="max-h-[62vh] max-w-full w-auto h-auto object-contain select-none block rounded-sm"
            />

            {/* 4-Region Translucent Dimming Mask Outside Crop Selection */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 top-0"
              style={{
                height: `${cropRect.y * 100}%`,
                backgroundColor: 'rgba(25, 18, 12, 0.58)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 bottom-0"
              style={{
                height: `${Math.max(0, (1 - cropRect.y - cropRect.h) * 100)}%`,
                backgroundColor: 'rgba(25, 18, 12, 0.58)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0"
              style={{
                top: `${cropRect.y * 100}%`,
                height: `${cropRect.h * 100}%`,
                width: `${cropRect.x * 100}%`,
                backgroundColor: 'rgba(25, 18, 12, 0.58)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0"
              style={{
                top: `${cropRect.y * 100}%`,
                height: `${cropRect.h * 100}%`,
                width: `${Math.max(0, (1 - cropRect.x - cropRect.w) * 100)}%`,
                backgroundColor: 'rgba(25, 18, 12, 0.58)',
              }}
            />

            {/* Active Illuminated Crop Frame + 3x3 Rule-of-Thirds Grid + 8 Handles */}
            <div
              className={`absolute border-2 border-[#C26D4A] shadow-[0_0_0_1px_rgba(255,255,255,0.28)] ${
                fullSelected ? 'cursor-crosshair' : 'cursor-move'
              }`}
              style={{
                left: `${cropRect.x * 100}%`,
                top: `${cropRect.y * 100}%`,
                width: `${cropRect.w * 100}%`,
                height: `${cropRect.h * 100}%`,
              }}
            >
              {/* Rule-of-thirds light grid */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
              >
                <div className="absolute top-1/3 inset-x-0 h-px bg-white/30" />
                <div className="absolute top-2/3 inset-x-0 h-px bg-white/30" />
                <div className="absolute left-1/3 inset-y-0 w-px bg-white/30" />
                <div className="absolute left-2/3 inset-y-0 w-px bg-white/30" />
              </div>

              {/* Quiet Native Pixel Dimension Readout */}
              {naturalSize.w > 0 && (
                <div
                  dir="ltr"
                  className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#231A13]/85 text-[#FAF6EE] text-[10.5px] font-mono tabular-nums"
                >
                  {cropPixelW} × {cropPixelH} px
                </div>
              )}

              {/* 8 Interactive Corner & Edge Handles */}
              {handles.map((h) => (
                <div
                  key={h.mode}
                  onPointerDown={(e) => startDrag(e, h.mode)}
                  className={`absolute ${h.posClass} ${h.cursorClass} w-4 h-4 rounded-sm bg-[#FAF6EE] border-2 border-[#C26D4A] shadow-md hover:scale-110 transition-transform z-20`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Footer Action Bar (Pure Juthori Palette: Terracotta + Charcoal + Quiet Sand) */}
        <div className="px-5 py-3.5 bg-[#FAF6EE] border-t border-[#E5D9C8] flex flex-wrap items-center justify-between gap-3">
          {/* Right: Primary Juthori Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            {showInstantParseAction ? (
              <>
                <button
                  type="button"
                  data-testid="crop-confirm-instant-parse-btn"
                  disabled={isExporting}
                  onClick={() => void exportCroppedFile(false, true)}
                  className="bg-[#C26D4A] hover:bg-[#AD5D3D] active:scale-[0.99] text-[#FAF6EE] rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-sm inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {isExporting && exportActionType === 'instant' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4 shrink-0" />
                  )}
                  <span>✨ قص وتحويل فوري لقيد (Enter)</span>
                </button>

                <button
                  type="button"
                  data-testid="crop-confirm-attach-btn"
                  disabled={isExporting}
                  onClick={() => void exportCroppedFile(false, false)}
                  className="bg-[#2C221E] hover:bg-[#1E1613] active:scale-[0.99] text-[#FAF6EE] rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {isExporting && exportActionType === 'crop' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Scissors className="w-4 h-4 shrink-0" />
                  )}
                  <span>قص وإرفاق فقط</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="crop-confirm-attach-btn"
                disabled={isExporting}
                onClick={() => void exportCroppedFile(false, false)}
                className="bg-[#C26D4A] hover:bg-[#AD5D3D] active:scale-[0.99] text-[#FAF6EE] rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-sm inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {isExporting && exportActionType === 'crop' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Scissors className="w-4 h-4 shrink-0" />
                )}
                <span>قص وإرفاق الفاتورة (Enter)</span>
              </button>
            )}
          </div>

          {/* Left: Quiet Secondary Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="crop-attach-full-btn"
              disabled={isExporting}
              onClick={() => void exportCroppedFile(true, false)}
              className="bg-white hover:bg-[#EFE6D8]/60 text-[#5C4736] border border-[#DFD1BE] rounded-xl px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {isExporting && exportActionType === 'full' && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              <span>إرفاق بدون قص</span>
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={onCancel}
              className="text-[#7A6552] hover:text-[#2C221E] px-2.5 py-2 text-xs font-medium transition cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              إلغاء (Esc)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
