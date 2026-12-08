/**
 * Client-Side Document Scan Enhancer (HTML5 Canvas)
 *
 * Transforms smartphone/tablet camera captures into crisp, OCR-ready document scans
 * right inside the browser (<150ms):
 *  - 'document' (Scan Contrast): adaptive local illumination whitening + crisp ink contrast
 *  - 'original' (Color Original): preserves stamps, colors, and signatures as-is
 *  - Rotation in 90° steps + smart resize (max 1850px) + JPEG 0.86 compression for sub-second upload
 */

export type ScanEnhanceMode = 'document' | 'original';

export interface EnhancedScanResult {
  filename: string;
  mime_type: 'image/jpeg';
  base64: string;
  dataUrl: string;
  size: number;
  width: number;
  height: number;
}

export interface EnhanceScanOptions {
  mode: ScanEnhanceMode;
  rotationDeg: number; // 0, 90, 180, 270
  maxDimension?: number; // default 1850
  jpegQuality?: number; // default 0.86
  filenameBase?: string;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر تحميل الصورة الملتقطة للمعالجة'));
    img.src = src;
  });
}

function estimateBase64Bytes(base64: string): number {
  const clean = base64.replace(/\s+/g, '');
  if (!clean) return 0;
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

/**
 * Applies fast adaptive paper-background whitening & ink contrast boost on ImageData.
 * Uses a low-resolution illumination map so uneven room shadows and yellow lighting
 * disappear while preserving smooth antialiasing for maximum OCR accuracy.
 */
function applyDocumentScanContrast(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): void {
  const width = canvas.width;
  const height = canvas.height;
  if (width <= 0 || height <= 0) return;

  // Step 1: Estimate local paper background illumination using a downsampled blur map
  const mapW = Math.max(24, Math.min(96, Math.round(width / 22)));
  const mapH = Math.max(24, Math.min(96, Math.round(height / 22)));

  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = mapW;
  smallCanvas.height = mapH;
  const smallCtx = smallCanvas.getContext('2d');
  if (!smallCtx) return;

  smallCtx.imageSmoothingEnabled = true;
  smallCtx.imageSmoothingQuality = 'medium';
  smallCtx.drawImage(canvas, 0, 0, mapW, mapH);

  // Upscale illumination map back to full resolution smoothly
  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = width;
  bgCanvas.height = height;
  const bgCtx = bgCanvas.getContext('2d');
  if (!bgCtx) return;
  bgCtx.imageSmoothingEnabled = true;
  bgCtx.imageSmoothingQuality = 'high';
  bgCtx.drawImage(smallCanvas, 0, 0, width, height);

  const srcImageData = ctx.getImageData(0, 0, width, height);
  const bgImageData = bgCtx.getImageData(0, 0, width, height);
  const data = srcImageData.data;
  const bgData = bgImageData.data;

  // Step 2: Normalize reflectance against local background + stretch ink/paper contrast
  // Keeping subtle soft edges (no harsh 1-bit jitter) produces optimal OCR precision.
  const blackPoint = 68;
  const whitePoint = 224;
  const range = whitePoint - blackPoint;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const bgLum = Math.max(
      75,
      0.299 * bgData[i] + 0.587 * bgData[i + 1] + 0.114 * bgData[i + 2]
    );

    // Divide out local shadow / warm lighting cast
    const normalized = Math.min(255, (lum / bgLum) * 244);

    // Crisp document contrast curve
    let out: number;
    if (normalized >= whitePoint) {
      out = 255;
    } else if (normalized <= blackPoint) {
      out = Math.max(0, Math.round((normalized / blackPoint) * 24));
    } else {
      const t = (normalized - blackPoint) / range;
      // Gentle S-curve (pushes light paper noise to pure white & deepens ink)
      const shaped = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      out = Math.round(24 + shaped * 231);
    }

    data[i] = out;
    data[i + 1] = out;
    data[i + 2] = out;
    // Keep alpha = 255
    data[i + 3] = 255;
  }

  ctx.putImageData(srcImageData, 0, 0);
}

/**
 * Enhances, rotates, scales (<= 1850px), and JPEG-compresses a captured image
 * from a File, Blob, or data/object URL.
 */
export async function enhanceCapturedDocumentImage(
  source: File | Blob | string,
  options: EnhanceScanOptions
): Promise<EnhancedScanResult> {
  const maxDim = options.maxDimension ?? 1850;
  const quality = options.jpegQuality ?? 0.86;
  const normalizedRot = ((options.rotationDeg % 360) + 360) % 360;

  let objectUrlToRevoke: string | null = null;
  let imgSrc: string;

  if (typeof source === 'string') {
    imgSrc = source;
  } else {
    objectUrlToRevoke = URL.createObjectURL(source);
    imgSrc = objectUrlToRevoke;
  }

  try {
    const img = await loadImageElement(imgSrc);
    const natW = img.naturalWidth || img.width || 1;
    const natH = img.naturalHeight || img.height || 1;

    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const drawW = Math.max(1, Math.round(natW * scale));
    const drawH = Math.max(1, Math.round(natH * scale));

    const isSwapped = normalizedRot === 90 || normalizedRot === 270;
    const outW = isSwapped ? drawH : drawW;
    const outH = isSwapped ? drawW : drawH;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('تعذر تهيئة معالج الصور في المتصفح');
    }

    // Crisp white canvas backdrop (prevents black edges on transparent images)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);

    ctx.save();
    ctx.translate(outW / 2, outH / 2);
    if (normalizedRot !== 0) {
      ctx.rotate((normalizedRot * Math.PI) / 180);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    if (options.mode === 'document') {
      applyDocumentScanContrast(canvas, ctx);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const commaIdx = dataUrl.indexOf(',');
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    const size = estimateBase64Bytes(base64);

    const safeBase = (options.filenameBase || 'scanned-doc')
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);

    const suffix = options.mode === 'document' ? 'scan' : 'photo';
    const stamp = new Date()
      .toISOString()
      .replace(/[-:T]/g, '')
      .slice(0, 14);
    const filename = `${safeBase || 'document'}-${suffix}-${stamp}.jpg`;

    return {
      filename,
      mime_type: 'image/jpeg',
      base64,
      dataUrl,
      size,
      width: outW,
      height: outH,
    };
  } finally {
    if (objectUrlToRevoke) {
      URL.revokeObjectURL(objectUrlToRevoke);
    }
  }
}
