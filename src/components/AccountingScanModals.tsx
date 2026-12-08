import React, { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Camera,
  Check,
  Copy,
  FileText,
  Loader2,
  Palette,
  Plus,
  QrCode,
  RefreshCw,
  RotateCw,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ACCOUNTING_DOC_ROLE_OPTIONS,
  AccountingDocRole,
  MobileScanReceivedFile,
  createMobileScanSession,
  pollMobileScanSessionStatus,
} from '../services/accountingService';
import {
  EnhancedScanResult,
  ScanEnhanceMode,
  enhanceCapturedDocumentImage,
} from '../utils/documentScanEnhancer';

function formatBytesReadable(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ============================================================================
// 1. CLIENT-SIDE DOCUMENT SCAN ENHANCER MODAL (MOBILE / TABLET / CAMERA)
// ============================================================================

export interface DocumentScanEnhancerModalProps {
  sourceFile: File | Blob | null;
  sourceFilename?: string;
  initialDocRole: AccountingDocRole;
  allowAutoRoleOption?: boolean;
  allowCaptureAnother?: boolean;
  showAutoParseToggle?: boolean;
  capturedCountSoFar?: number;
  onCancel: () => void;
  onConfirmScan: (
    result: EnhancedScanResult,
    docRole: AccountingDocRole,
    options: { runSmartParse?: boolean }
  ) => void;
  onConfirmAndCaptureAnother?: (
    result: EnhancedScanResult,
    docRole: AccountingDocRole
  ) => void;
}

export const DocumentScanEnhancerModal: React.FC<
  DocumentScanEnhancerModalProps
> = ({
  sourceFile,
  sourceFilename,
  initialDocRole,
  allowAutoRoleOption = true,
  allowCaptureAnother = false,
  showAutoParseToggle = false,
  capturedCountSoFar = 0,
  onCancel,
  onConfirmScan,
  onConfirmAndCaptureAnother,
}) => {
  const [mode, setMode] = useState<ScanEnhanceMode>('balanced');
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [docRole, setDocRole] = useState<AccountingDocRole>(initialDocRole);
  const [autoRunParse, setAutoRunParse] = useState<boolean>(true);
  const [enhanced, setEnhanced] = useState<EnhancedScanResult | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(true);
  const [processError, setProcessError] = useState<string | null>(null);

  useEffect(() => {
    setDocRole(initialDocRole);
  }, [initialDocRole]);

  useEffect(() => {
    setMode('balanced');
    setRotationDeg(0);
    setProcessError(null);
  }, [sourceFile]);

  useEffect(() => {
    if (!sourceFile) return;
    let cancelled = false;
    setIsProcessing(true);
    setProcessError(null);

    const filenameBase =
      sourceFilename ||
      (sourceFile instanceof File ? sourceFile.name : `camera_scan_${Date.now()}.jpg`);

    void enhanceCapturedDocumentImage(sourceFile, {
      mode,
      rotationDeg,
      maxDimension: 1850,
      jpegQuality: 0.88,
      filenameBase,
    })
      .then((res) => {
        if (cancelled) return;
        setEnhanced(res);
        setIsProcessing(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setProcessError(
          err instanceof Error
            ? err.message
            : 'تعذر معالجة الصورة الملتقطة. يرجى المحاولة مجدداً.'
        );
        setIsProcessing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sourceFile, sourceFilename, mode, rotationDeg]);

  if (!sourceFile) return null;

  const roleChoices = allowAutoRoleOption
    ? ACCOUNTING_DOC_ROLE_OPTIONS
    : ACCOUNTING_DOC_ROLE_OPTIONS.filter((o) => o.value !== 'AUTO');

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="document-scan-enhancer-modal"
      onClick={onCancel}
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#1F1F1C]/70 backdrop-blur-[2px] p-0 sm:p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl max-h-[94dvh] bg-[#FAF7F2] rounded-t-3xl sm:rounded-2xl border border-[#D8C7B2] shadow-2xl flex flex-col overflow-hidden text-right"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#FFFFFF] border-b border-[#D8C7B2] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#335C67]/12 border border-[#335C67]/25 text-[#335C67] flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold font-display text-[#1F1F1C] truncate">
                معاينة وتحسين المستند الممسوح
              </h3>
              <p className="text-[11px] text-[#1F1F1C]/60 truncate">
                {enhanced ? (
                  <span className="font-mono tabular-nums">
                    {enhanced.width}×{enhanced.height}px ·{' '}
                    {formatBytesReadable(enhanced.size)} · JPEG جاهز للـ OCR
                  </span>
                ) : (
                  'جاري تصفية الخلفية وضبط التباين للرفع السريع...'
                )}
                {capturedCountSoFar > 0
                  ? ` · في القائمة (${capturedCountSoFar})`
                  : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق معاينة المسح"
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl hover:bg-[#EFE7DA] text-[#1F1F1C]/70 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Enhanced Preview Canvas Area */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5">
          <div className="relative rounded-xl border border-[#D8C7B2] bg-[#1F1F1C]/90 overflow-hidden flex items-center justify-center min-h-[250px] max-h-[46dvh]">
            {enhanced ? (
              <img
                src={enhanced.dataUrl}
                alt="معاينة المستند الممسوح"
                className={`max-w-full max-h-[45dvh] object-contain transition-opacity duration-150 ${
                  isProcessing ? 'opacity-50' : 'opacity-100'
                }`}
              />
            ) : (
              <div className="py-16 flex flex-col items-center gap-2 text-[#FAF7F2]/80 text-xs font-bold">
                <Loader2 className="w-6 h-6 animate-spin text-[#D97757]" />
                <span>جاري معالجة وتحسين وضوح الورقة...</span>
              </div>
            )}

            {isProcessing && enhanced && (
              <div className="absolute inset-0 bg-[#1F1F1C]/30 flex items-center justify-center">
                <div className="px-3 py-1.5 rounded-xl bg-[#1F1F1C]/85 text-[#FAF7F2] text-xs font-bold inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري تحديث المعالجة...</span>
                </div>
              </div>
            )}
          </div>

          {processError && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#FDF2EE] border border-[#D97757]/40 text-xs font-bold text-[#8A2C12]">
              <AlertTriangle className="w-4 h-4 text-[#D97757] shrink-0" />
              <span>{processError}</span>
            </div>
          )}

          {/* Shadow-Safe Quick Touch Enhancement Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              data-testid="scan-mode-balanced-btn"
              onClick={() => setMode('balanced')}
              title="تحسين متوازن يحافظ على وضوح النصوص والألوان في مناطق الظل"
              className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-[11px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                mode === 'balanced'
                  ? 'bg-[#335C67] text-[#FAF7F2] border-[#335C67] shadow-xs'
                  : 'bg-[#FFFFFF] text-[#1F1F1C] border-[#D8C7B2] hover:bg-[#EFE7DA]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>✨ واضحة متوازنة</span>
            </button>

            <button
              type="button"
              data-testid="scan-mode-original-btn"
              onClick={() => setMode('original')}
              title="الصورة الأصلية بدون أي فلتر"
              className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-[11px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                mode === 'original'
                  ? 'bg-[#D97757] text-[#FAF7F2] border-[#D97757] shadow-xs'
                  : 'bg-[#FFFFFF] text-[#1F1F1C] border-[#D8C7B2] hover:bg-[#EFE7DA]'
              }`}
            >
              <Palette className="w-3.5 h-3.5 shrink-0" />
              <span>🎨 الصورة الأصلية</span>
            </button>

            <button
              type="button"
              data-testid="scan-mode-document-btn"
              onClick={() => setMode('document')}
              title="تباين أبيض وأسود للفواتير ذات الإضاءة الجيدة"
              className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-[11px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                mode === 'document'
                  ? 'bg-[#1F1F1C] text-[#FAF7F2] border-[#1F1F1C] shadow-xs'
                  : 'bg-[#FFFFFF] text-[#1F1F1C] border-[#D8C7B2] hover:bg-[#EFE7DA]'
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>📄 أبيض وأسود</span>
            </button>

            <button
              type="button"
              data-testid="scan-rotate-90-btn"
              onClick={() => setRotationDeg((prev) => (prev + 90) % 360)}
              className="min-h-[44px] px-2.5 py-2 rounded-xl border border-[#D8C7B2] bg-[#FFFFFF] hover:bg-[#EFE7DA] text-[#1F1F1C] text-[11px] font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <RotateCw className="w-3.5 h-3.5 text-[#335C67] shrink-0" />
              <span>🔄 تدوير 90°</span>
            </button>
          </div>

          {/* Document Role Selector + Optional Auto-Parse Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center pt-0.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-[#1F1F1C]/75">
                تصنيف المستند الممسوح
              </label>
              <select
                value={docRole}
                onChange={(e) =>
                  setDocRole(e.target.value as AccountingDocRole)
                }
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] focus:border-[#335C67] focus:outline-none text-xs font-bold text-[#1F1F1C]"
              >
                {roleChoices.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.icon} {opt.labelAr}
                  </option>
                ))}
              </select>
            </div>

            {showAutoParseToggle && (
              <label className="min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] cursor-pointer select-none sm:mt-5">
                <input
                  type="checkbox"
                  checked={autoRunParse}
                  onChange={(e) => setAutoRunParse(e.target.checked)}
                  className="w-4 h-4 accent-[#335C67] rounded shrink-0 cursor-pointer"
                />
                <span className="inline-flex items-center gap-1 leading-tight">
                  <Sparkles className="w-3.5 h-3.5 text-[#335C67] shrink-0" />
                  <span>تشغيل الاستخراج الذكي فوراً</span>
                </span>
              </label>
            )}
          </div>
        </div>

        {/* Touch-Friendly Footer Actions */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#FFFFFF] border-t border-[#D8C7B2] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 shrink-0">
          {allowCaptureAnother && onConfirmAndCaptureAnother ? (
            <button
              type="button"
              data-testid="scan-capture-another-btn"
              disabled={!enhanced || isProcessing}
              onClick={() => {
                if (enhanced) onConfirmAndCaptureAnother(enhanced, docRole);
              }}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#EFE7DA] hover:bg-[#E4D8C5] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold cursor-pointer transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              <Plus className="w-4 h-4 text-[#D97757] shrink-0" />
              <span>+ تصوير صفحة / إيصال آخر</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#EFE7DA] hover:bg-[#E4D8C5] text-[#1F1F1C] text-xs font-bold cursor-pointer transition whitespace-nowrap"
            >
              إلغاء
            </button>
          )}

          <button
            type="button"
            data-testid="scan-confirm-btn"
            disabled={!enhanced || isProcessing}
            onClick={() => {
              if (enhanced) {
                onConfirmScan(enhanced, docRole, {
                  runSmartParse: showAutoParseToggle ? autoRunParse : false,
                });
              }
            }}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2D6A4F] hover:bg-[#23543E] text-white text-xs font-extrabold cursor-pointer transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50 flex-1 sm:flex-initial"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>✓ اعتماد المستند الممسوح</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. DESKTOP INSTANT MOBILE QR SCAN MODAL (+ OPTIONAL WEBCAM FALLBACK)
// ============================================================================

export interface MobileQrScanModalProps {
  isOpen: boolean;
  purpose: 'intake' | 'quick_settle' | 'complementary';
  entryId?: string;
  defaultDocRole: AccountingDocRole;
  actorName?: string;
  actorEmail?: string;
  onClose: () => void;
  onFilesReceived: (files: MobileScanReceivedFile[]) => void;
  onLocalWebcamCaptured?: (blob: Blob, filename: string) => void;
  onSelectLocalFile?: () => void;
}

export const MobileQrScanModal: React.FC<MobileQrScanModalProps> = ({
  isOpen,
  purpose,
  entryId,
  defaultDocRole,
  actorName,
  actorEmail,
  onClose,
  onFilesReceived,
  onLocalWebcamCaptured,
  onSelectLocalFile,
}) => {
  const [token, setToken] = useState<string | null>(null);
  const [captureUrl, setCaptureUrl] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [sessionState, setSessionState] = useState<
    'loading' | 'waiting' | 'received' | 'expired' | 'error'
  >('loading');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  // Optional direct browser webcam (`getUserMedia`) capture mode
  const [isWebcamMode, setIsWebcamMode] = useState<boolean>(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [isWebcamReady, setIsWebcamReady] = useState<boolean>(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handledCompletionRef = useRef<boolean>(false);

  const stopWebcamStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsWebcamReady(false);
  }, []);

  const initSession = useCallback(async () => {
    handledCompletionRef.current = false;
    setIsCreating(true);
    setSessionState('loading');
    setErrorMsg(null);
    setToken(null);
    setCaptureUrl('');
    setQrDataUrl('');

    const res = await createMobileScanSession({
      purpose,
      entry_id: entryId,
      default_doc_role: defaultDocRole,
      actor_name: actorName,
      actor_email: actorEmail,
    });

    setIsCreating(false);

    if (!res.ok || !res.token || !res.capture_url) {
      setSessionState('error');
      setErrorMsg(
        res.error || 'تعذر إنشاء جلسة مسح QR مع الخادم. يرجى المحاولة مرة أخرى.'
      );
      return;
    }

    setToken(res.token);
    setCaptureUrl(res.capture_url);
    setSessionState('waiting');

    try {
      const qrImg = await QRCode.toDataURL(res.capture_url, {
        width: 260,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#1F1F1C',
          light: '#FFFFFF',
        },
      });
      setQrDataUrl(qrImg);
    } catch {
      setQrDataUrl('');
    }
  }, [purpose, entryId, defaultDocRole, actorName, actorEmail]);

  // Create session whenever modal opens
  useEffect(() => {
    if (!isOpen) {
      stopWebcamStream();
      setIsWebcamMode(false);
      setWebcamError(null);
      return;
    }
    void initSession();
  }, [isOpen, initSession, stopWebcamStream]);

  // Poll session status every 2 seconds while waiting
  useEffect(() => {
    if (!isOpen || !token || sessionState !== 'waiting' || isWebcamMode) {
      return;
    }

    let cancelled = false;
    let inFlight = false;

    const tick = async () => {
      if (cancelled || inFlight || handledCompletionRef.current) return;
      inFlight = true;
      const statusRes = await pollMobileScanSessionStatus(
        token,
        defaultDocRole
      );
      inFlight = false;

      if (cancelled || handledCompletionRef.current) return;

      if (statusRes.status === 'completed' && statusRes.files.length > 0) {
        handledCompletionRef.current = true;
        setSessionState('received');
        onFilesReceived(statusRes.files);
        return;
      }

      if (statusRes.status === 'expired') {
        setSessionState('expired');
        setErrorMsg(
          statusRes.error ||
            'انتهت صلاحية الجلسة المؤقتة. اضغط لتوليد رمز QR جديد.'
        );
      }
    };

    const intervalId = window.setInterval(() => {
      void tick();
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [
    isOpen,
    token,
    sessionState,
    isWebcamMode,
    defaultDocRole,
    onFilesReceived,
  ]);

  // Start/stop browser webcam if user opts for direct device camera
  useEffect(() => {
    if (!isOpen || !isWebcamMode) {
      stopWebcamStream();
      return;
    }

    let cancelled = false;
    setWebcamError(null);
    setIsWebcamReady(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      setWebcamError('المتصفح الحالي لا يدعم الوصول المباشر للكاميرا.');
      return;
    }

    void navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().then(() => {
            if (!cancelled) setIsWebcamReady(true);
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWebcamError(
            'تعذر تشغيل كاميرا الجهاز. تأكد من السماح بصلاحية الكاميرا في المتصفح أو استخدم رمز QR بالموبايل.'
          );
        }
      });

    return () => {
      cancelled = true;
      stopWebcamStream();
    };
  }, [isOpen, isWebcamMode, stopWebcamStream]);

  const handleCaptureWebcamFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stopWebcamStream();
        setIsWebcamMode(false);
        onClose();
        onLocalWebcamCaptured?.(blob, `camera_scan_${Date.now()}.jpg`);
      },
      'image/jpeg',
      0.92
    );
  };

  const handleCopyCaptureUrl = async () => {
    if (!captureUrl) return;
    try {
      await navigator.clipboard.writeText(captureUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  if (!isOpen) return null;

  const purposeTitle =
    purpose === 'quick_settle'
      ? 'مسح إيصال السداد بكاميرا الموبايل (QR)'
      : purpose === 'complementary'
      ? 'مسح مستند مكمّل بكاميرا الموبايل (QR)'
      : 'مسح فاتورة أو إيصال بكاميرا الموبايل (QR)';

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="mobile-qr-scan-modal"
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1F1F1C]/65 backdrop-blur-[2px] p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#FAF7F2] rounded-2xl border border-[#D8C7B2] shadow-2xl overflow-hidden text-right my-auto"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#FFFFFF] border-b border-[#D8C7B2] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#335C67]/12 border border-[#335C67]/25 text-[#335C67] flex items-center justify-center shrink-0">
              {isWebcamMode ? (
                <Camera className="w-4 h-4" />
              ) : (
                <QrCode className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold font-display text-[#1F1F1C] truncate">
                {isWebcamMode ? 'التقاط مباشر بكاميرا الجهاز' : purposeTitle}
              </h3>
              <p className="text-[11px] text-[#1F1F1C]/60 truncate">
                {isWebcamMode
                  ? 'ضع الفاتورة داخل الإطار واضغط التقاط للانتقال لمحسن السكان'
                  : 'التقط الصورة بهاتفك لتظهر تلقائياً هنا وتُقرأ بالـ OCR فوراً'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg hover:bg-[#EFE7DA] text-[#1F1F1C]/70 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {!isWebcamMode ? (
            <>
              {/* QR Frame */}
              <div className="bg-[#FFFFFF] rounded-2xl border border-[#D8C7B2] p-5 flex flex-col items-center justify-center gap-3 text-center">
                {isCreating || sessionState === 'loading' ? (
                  <div className="w-56 h-56 flex flex-col items-center justify-center gap-2.5 text-xs font-bold text-[#1F1F1C]/70">
                    <Loader2 className="w-7 h-7 animate-spin text-[#335C67]" />
                    <span>جاري تجهيز رابط ورمز QR آمن...</span>
                  </div>
                ) : sessionState === 'error' || sessionState === 'expired' ? (
                  <div className="w-full py-6 space-y-3">
                    <AlertTriangle className="w-8 h-8 text-[#D97757] mx-auto" />
                    <p className="text-xs font-bold text-[#8A2C12] leading-relaxed">
                      {errorMsg || 'تعذر الاتصال بجلسة المسح.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void initSession()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#335C67] hover:bg-[#274851] text-white text-xs font-extrabold cursor-pointer transition"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>توليد رمز QR جديد</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="p-2.5 rounded-2xl bg-white border-2 border-[#335C67]/20 shadow-xs">
                      {qrDataUrl ? (
                        <img
                          src={qrDataUrl}
                          alt="رمز QR للمسح بكاميرا الموبايل"
                          className="w-56 h-56 block rounded-lg"
                        />
                      ) : (
                        <div className="w-56 h-56 flex items-center justify-center text-xs text-[#1F1F1C]/60">
                          استخدم الرابط الاحتياطي أدناه
                        </div>
                      )}
                    </div>

                    <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#2D6A4F]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>بانتظار التقاط المستند وإرساله من هاتفك...</span>
                    </div>

                    <ol className="text-[11px] text-[#1F1F1C]/70 space-y-1 text-right w-full bg-[#FAF7F2] rounded-xl border border-[#EFE7DA] px-3.5 py-2.5 leading-relaxed">
                      <li>1. افتح كاميرا جوالك ووجّهها نحو الرمز أعلاه.</li>
                      <li>
                        2. التقط صورة الفاتورة أو الإيصال واضغط <strong>إرسال</strong>.
                      </li>
                      <li>
                        3. ستستلم هذه الشاشة الملف تلقائياً وتبدأ الاستخراج الذكي فوراً.
                      </li>
                    </ol>
                  </>
                )}
              </div>

              {/* Backup Copyable Link */}
              {captureUrl && sessionState === 'waiting' && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-[#1F1F1C]/70">
                    رابط التصوير المباشر (احتياطي):
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      dir="ltr"
                      value={captureUrl}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] text-[11px] font-mono text-[#1F1F1C]/80 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyCaptureUrl()}
                      className="min-h-[38px] inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#EFE7DA] hover:bg-[#E4D8C5] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] cursor-pointer transition whitespace-nowrap shrink-0"
                    >
                      {copiedUrl ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#2D6A4F]" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ الرابط</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Footer: Quiet Local Camera / Image Fallback + Close */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D8C7B2]">
                {onLocalWebcamCaptured || onSelectLocalFile ? (
                  <div className="flex flex-wrap items-center gap-3">
                    {onLocalWebcamCaptured && (
                      <button
                        type="button"
                        onClick={() => setIsWebcamMode(true)}
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#335C67] hover:underline cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>أو رفع/التقاط صورة من كاميرا هذا الجهاز</span>
                      </button>
                    )}
                    {onSelectLocalFile && !onLocalWebcamCaptured && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectLocalFile();
                        }}
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#335C67] hover:underline cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>أو رفع/التقاط صورة من كاميرا هذا الجهاز</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-[#EFE7DA] hover:bg-[#E3D7C5] text-xs font-bold text-[#1F1F1C] cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </>
          ) : (
            /* Direct Browser Webcam Viewfinder (`getUserMedia`) */
            <div className="space-y-3">
              <div className="relative rounded-xl overflow-hidden bg-[#1F1F1C] border border-[#D8C7B2] aspect-[4/3] flex items-center justify-center">
                {webcamError ? (
                  <div className="p-5 text-center space-y-3 text-[#FAF7F2]">
                    <AlertTriangle className="w-7 h-7 text-[#D97757] mx-auto" />
                    <p className="text-xs leading-relaxed">{webcamError}</p>
                    {onSelectLocalFile && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectLocalFile();
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE7DA] text-[#1F1F1C] text-xs font-extrabold cursor-pointer transition"
                      >
                        <span>اختيار صورة من هذا الجهاز</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    {!isWebcamReady && (
                      <div className="absolute inset-0 flex items-center justify-center bg-[#1F1F1C]/60 text-white text-xs font-bold gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>جاري تشغيل الكاميرا...</span>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsWebcamMode(false)}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EFE7DA] hover:bg-[#E3D7C5] text-xs font-bold text-[#1F1F1C] cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5 text-[#335C67]" />
                  <span>العودة لرمز QR</span>
                </button>

                <button
                  type="button"
                  disabled={!isWebcamReady || Boolean(webcamError)}
                  onClick={handleCaptureWebcamFrame}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#2D6A4F] hover:bg-[#23543E] text-white text-xs font-extrabold cursor-pointer transition disabled:opacity-50"
                >
                  <Camera className="w-4 h-4" />
                  <span>التقاط الصورة الآن</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
