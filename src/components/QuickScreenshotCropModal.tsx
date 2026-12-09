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

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const baseImgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const rotatedBlobUrlRef = useRef<string | null>(null);

  // Load base image URL whenever modal opens with a new source
  useEffect(() => {
    if (!isOpen) {
      setRotation(0);
      setCropRect(FULL_RECT);
      setNaturalSize({ w: 0, h: 0 });
      setIsExporting(false);
      setExportActionType(null);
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

  // Keyboard shortcuts: Enter -> Crop & Attach, Escape -> Cancel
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
          void exportCroppedFile(false, false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isExporting, onCancel, exportCroppedFile]);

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
                اسحب بالماوس لتحديد الفاتورة بدقة، ثم اضغط{' '}
                <span className="font-mono font-bold text-[#3E2B1C]">
                  Enter
                </span>{' '}
                للإرفاق الفوري
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              disabled={isExporting}
              className="h-9 px-3 rounded-xl bg-white hover:bg-[#F3ECE1] border border-[#E2D5C3] hover:border-[#C26D4A] text-xs font-semibold text-[#3E2B1C] inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
            >
              <RotateCw className="w-3.5 h-3.5 text-[#C26D4A]" />
              <span>تدوير 90° ↻</span>
            </button>

            <button
              type="button"
              onClick={() => setCropRect(FULL_RECT)}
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
            className={`relative inline-block max-w-full touch-none select-none ${
              fullSelected ? 'cursor-crosshair' : 'cursor-crosshair'
            }`}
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

        {/* Footer Action Bar */}
        <div className="px-5 py-4 bg-[#FAF6EE] border-t border-[#E5D9C8] flex flex-wrap items-center justify-between gap-3">
          {/* Primary Confirm Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="crop-confirm-attach-btn"
              disabled={isExporting}
              onClick={() => void exportCroppedFile(false, false)}
              className="h-10 px-4 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3C] active:scale-[0.99] text-[#FAF6EE] text-xs sm:text-[13px] font-bold inline-flex items-center gap-2 shadow-sm transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {isExporting && exportActionType === 'crop' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Scissors className="w-4 h-4" />
              )}
              <span>قص وإرفاق الفاتورة (Enter)</span>
            </button>

            {showInstantParseAction && (
              <button
                type="button"
                data-testid="crop-confirm-instant-parse-btn"
                disabled={isExporting}
                onClick={() => void exportCroppedFile(false, true)}
                className="h-10 px-4 rounded-xl bg-[#2D6A4F] hover:bg-[#23533D] active:scale-[0.99] text-[#FAF6EE] border border-[#23533D]/20 text-xs sm:text-[13px] font-bold inline-flex items-center gap-2 shadow-sm transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {isExporting && exportActionType === 'instant' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#E6F2EC]" />
                )}
                <span>قص وتحويل فوري لقيد محاسبي</span>
              </button>
            )}
          </div>

          {/* Secondary Quiet Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="crop-attach-full-btn"
              disabled={isExporting}
              onClick={() => void exportCroppedFile(true, false)}
              className="h-10 px-3.5 rounded-xl bg-white hover:bg-[#F3ECE1] border border-[#E2D5C3] hover:border-[#C26D4A] text-xs font-semibold text-[#5C4736] hover:text-[#3E2B1C] inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {isExporting && exportActionType === 'full' && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              <span>إرفاق كامل الصورة بدون قص</span>
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={onCancel}
              className="h-10 px-3.5 rounded-xl text-xs font-semibold text-[#7A634A] hover:text-[#3E2B1C] hover:bg-[#F3ECE1] transition cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              إلغاء (Esc)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
