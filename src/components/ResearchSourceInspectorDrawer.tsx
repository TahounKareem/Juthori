import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Link2,
  Loader2,
  RefreshCw,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { CorroboratingAlphaEvidence } from '../types/juthori';
import {
  MasterSourceLinkRecord,
  ResolvePdfResponse,
  buildDeepPageUrl,
  extractNumericPage,
  extractNumericVolume,
  parseAndNormalizeSourceCitation,
  resolveSourceDocumentUrl,
  resolveSourcePdfFromServer,
  saveMasterSourceLink,
} from '../services/masterSourceLinksService';

interface ResearchSourceInspectorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  source: CorroboratingAlphaEvidence | null;
  sourceIndex: number;
  ticketContext: {
    ticketId: string;
    familyName: string;
    branchName?: string;
    motherTribe?: string;
    locationLabel?: string;
    clientName?: string;
    userId?: string;
  };
  sourceLinksMap: Record<string, MasterSourceLinkRecord>;
  onSourceLinkSaved: (record: MasterSourceLinkRecord) => void;
  isManager: boolean;
  activeStaffName: string;
  isPrimarySource: boolean;
  onApproveAsPrimary: () => void;
  onQuoteToKashafi: (payload: {
    source: CorroboratingAlphaEvidence;
    excerptText: string;
  }) => Promise<void>;
  isSendingToKashafi?: boolean;
  readOnlyPreviewMode?: boolean;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildHighlightTokens(ctx: {
  familyName: string;
  branchName?: string;
  motherTribe?: string;
  locationLabel?: string;
}): string[] {
  const rawList = [
    ctx.familyName,
    ctx.branchName,
    ctx.motherTribe,
    ...(ctx.locationLabel || '').split(/[—–\-،,/|]/),
  ];
  const tokens = new Set<string>();
  for (const item of rawList) {
    const clean = (item || '').trim();
    if (clean.length >= 2) {
      tokens.add(clean);
      const stripped = clean
        .replace(/^(آل|ال|بني|بنو|عائلة|قبيلة)\s+/u, '')
        .trim();
      if (stripped.length >= 3) {
        tokens.add(stripped);
      }
    }
  }
  return Array.from(tokens).sort((a, b) => b.length - a.length);
}

function renderHighlightedArabicText(
  text: string,
  tokens: string[]
): React.ReactNode {
  if (!text) return null;
  if (tokens.length === 0) return text;

  const pattern = tokens.map(escapeRegex).join('|');
  if (!pattern) return text;

  try {
    const regex = new RegExp(`(${pattern})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, idx) => {
      const isMatch = tokens.some(
        (t) => part.trim().toLowerCase() === t.trim().toLowerCase()
      );
      if (isMatch) {
        return (
          <mark
            key={idx}
            className="bg-[#D97757]/20 text-[#1F1F1C] border-b-2 border-[#D97757] px-1 rounded-xs font-extrabold"
          >
            {part}
          </mark>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  } catch {
    return text;
  }
}

export const ResearchSourceInspectorDrawer: React.FC<
  ResearchSourceInspectorDrawerProps
> = ({
  isOpen,
  onClose,
  source,
  sourceIndex,
  ticketContext,
  sourceLinksMap,
  onSourceLinkSaved,
  isManager,
  activeStaffName,
  isPrimarySource,
  onApproveAsPrimary,
  onQuoteToKashafi,
  isSendingToKashafi = false,
  readOnlyPreviewMode = false,
}) => {
  // Live Backend S3 PDF Resolution State
  const [isResolvingPdf, setIsResolvingPdf] = useState(false);
  const [serverPdf, setServerPdf] = useState<ResolvePdfResponse | null>(null);
  const [activeVolume, setActiveVolume] = useState<number | string | null>(null);
  const [activePage, setActivePage] = useState<number | null>(null);
  const [pageJumpInput, setPageJumpInput] = useState<string>('');
  const [iframeReloadSeq, setIframeReloadSeq] = useState<number>(0);

  // Manual Firestore Fallback Linker State (rare <6% case when has_pdf is false)
  const [showS3LinkerForm, setShowS3LinkerForm] = useState(false);
  const [s3UrlInput, setS3UrlInput] = useState('');
  const [s3TargetVolume, setS3TargetVolume] = useState<string>('');
  const [s3NotesInput, setS3NotesInput] = useState('');
  const [isSavingLink, setIsSavingLink] = useState(false);
  const [linkFeedback, setLinkFeedback] = useState<string | null>(null);

  const fallbackResolvedDoc = useMemo(() => {
    if (!source) {
      return {
        baseUrl: null,
        deepPageUrl: null,
        pageNumber: null,
        volumeNumber: null,
        matchedVolumeKey: null,
        matchedFromCatalog: false,
        parsedCitation: parseAndNormalizeSourceCitation(null),
      };
    }
    return resolveSourceDocumentUrl(source, sourceLinksMap);
  }, [source, sourceLinksMap]);

  const parsedCitation = fallbackResolvedDoc.parsedCitation;

  const fetchLivePdf = useCallback(
    async (
      targetSource: CorroboratingAlphaEvidence,
      overrideVolume?: number | string | null,
      overridePage?: number | null,
      signal?: AbortSignal
    ) => {
      const parsed = parseAndNormalizeSourceCitation(targetSource);
      const reqVolume =
        overrideVolume !== undefined
          ? overrideVolume
          : parsed.volumeNumber ?? parsed.volume;
      const reqPage =
        overridePage !== undefined ? overridePage : parsed.pageNumber;

      setIsResolvingPdf(true);
      try {
        const res = await resolveSourcePdfFromServer(
          {
            book_title: parsed.cleanBookTitle || targetSource.source_book,
            resource_id: targetSource.resource_id ?? undefined,
            volume: reqVolume ?? undefined,
            page: reqPage ?? undefined,
            project_title: targetSource.project_title ?? undefined,
          },
          signal
        );
        if (signal?.aborted) return;
        setServerPdf(res);
        const resolvedVol =
          res.matched_file_volume ?? res.volume ?? reqVolume ?? null;
        const resolvedPg = extractNumericPage(res.page) ?? reqPage ?? null;
        setActiveVolume(resolvedVol);
        setActivePage(resolvedPg);
        setPageJumpInput(resolvedPg ? String(resolvedPg) : '');
        setIframeReloadSeq((s) => s + 1);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setServerPdf({
          found: false,
          has_pdf: false,
          available_volumes: [],
          error: 'تعذر الاتصال بخادم الأرشيف الرقمي حالياً.',
        });
      } finally {
        if (!signal?.aborted) {
          setIsResolvingPdf(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!isOpen || !source) return;
    const controller = new AbortController();

    const parsed = parseAndNormalizeSourceCitation(source);
    setServerPdf(null);
    setActiveVolume(parsed.volumeNumber ?? parsed.volume ?? null);
    setActivePage(parsed.pageNumber ?? null);
    setPageJumpInput(parsed.pageNumber ? String(parsed.pageNumber) : '');
    setLinkFeedback(null);
    setShowS3LinkerForm(false);
    setS3UrlInput(fallbackResolvedDoc.baseUrl || '');
    setS3TargetVolume(
      parsed.volumeNumber ? String(parsed.volumeNumber) : ''
    );
    setS3NotesInput(fallbackResolvedDoc.matchedLinkRecord?.notes || '');

    void fetchLivePdf(source, undefined, undefined, controller.signal);

    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isOpen,
    source?.alpha_id,
    source?.source_book,
    source?.volume,
    source?.page,
    source?.resource_id,
    source?.project_title,
  ]);

  const highlightTokens = useMemo(
    () => buildHighlightTokens(ticketContext),
    [
      ticketContext.familyName,
      ticketContext.branchName,
      ticketContext.motherTribe,
      ticketContext.locationLabel,
    ]
  );

  if (!isOpen || !source) return null;

  const displayBookTitle =
    serverPdf?.clean_book_title || parsedCitation.cleanBookTitle;
  const displayVolume =
    activeVolume !== null && activeVolume !== ''
      ? String(activeVolume)
      : parsedCitation.volume;
  const displayPageNumber = activePage ?? parsedCitation.pageNumber;
  const displayPageLabel = displayPageNumber
    ? `ص ${displayPageNumber}`
    : parsedCitation.page
    ? `ص ${parsedCitation.page}`
    : '';

  // Compute active inline & download URLs (Live S3 Presigned URL takes priority over Firestore fallback)
  const hasServerLivePdf = Boolean(
    serverPdf?.has_pdf && (serverPdf.inline_url || serverPdf.inline_base_url)
  );
  const activeBaseInlineUrl = hasServerLivePdf
    ? serverPdf!.inline_base_url ||
      (serverPdf!.inline_url ? serverPdf!.inline_url.split('#')[0] : null)
    : fallbackResolvedDoc.baseUrl;

  const activeInlineUrl = activeBaseInlineUrl
    ? buildDeepPageUrl(activeBaseInlineUrl, displayPageNumber)
    : null;

  const activeDownloadUrl = hasServerLivePdf
    ? serverPdf!.download_url || activeBaseInlineUrl
    : fallbackResolvedDoc.baseUrl;

  const assembledExtractText = [
    source.raw_text?.trim(),
    source.record_name ? `المدخل المرجعي: ${source.record_name}` : '',
    source.lineage_ancestors
      ? `سلسلة الأجداد الواردة في المصدر: ${source.lineage_ancestors}`
      : '',
    source.child_branches ? `الفروع والأبناء: ${source.child_branches}` : '',
    source.locations ? `المواطن والمواضع: ${source.locations}` : '',
    source.notables ? `أبرز الأعلام والذكر التاريخي: ${source.notables}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const handleJumpToPage = (e: React.FormEvent) => {
    e.preventDefault();
    const targetPg = extractNumericPage(pageJumpInput);
    if (!targetPg) return;
    setActivePage(targetPg);
    setIframeReloadSeq((s) => s + 1);
  };

  const handleSwitchVolume = (targetVol: number | string) => {
    if (!source) return;
    const cleanVol = extractNumericVolume(targetVol) ?? targetVol;
    setActiveVolume(cleanVol);
    void fetchLivePdf(source, cleanVol, displayPageNumber ?? 1);
  };

  const handleSaveBookS3Link = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkFeedback(null);
    setIsSavingLink(true);
    try {
      const res = await saveMasterSourceLink({
        bookTitle: displayBookTitle,
        s3Url: s3UrlInput,
        volumeNumber: s3TargetVolume.trim() || null,
        notes: s3NotesInput,
        updatedByName: activeStaffName || 'مدير البحوث',
      });
      if (!res.ok || !res.record) {
        setLinkFeedback(res.errorAr || 'تعذر حفظ رابط المصدر.');
      } else {
        onSourceLinkSaved(res.record);
        setShowS3LinkerForm(false);
        setIframeReloadSeq((s) => s + 1);
        setLinkFeedback(
          s3TargetVolume.trim()
            ? `تم حفظ رابط الجزء (${s3TargetVolume.trim()}) كبديل احتياطي لكتاب «${displayBookTitle}» بنجاح.`
            : `تم حفظ الرابط الاحتياطي لكتاب «${displayBookTitle}» بنجاح.`
        );
      }
    } finally {
      setIsSavingLink(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex justify-end bg-[#1F1F1C]/30 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        data-testid="research-source-inspector-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl h-full bg-[#FAF7F2] border-r border-[#D8C7B2] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Drawer Header */}
        <header className="px-5 py-4 bg-[#F5F1E8] border-b border-[#D8C7B2] flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] text-[11px] font-bold">
                <BookOpen className="w-3.5 h-3.5" />
                <span>قارئ المصادر المدمج · المصدر رقم {sourceIndex + 1}</span>
              </span>
              {isResolvingPdf ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF7F2] border border-[#D97757]/40 text-[#D97757] text-[11px] font-bold">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>جارٍ استدعاء النسخة الأصلية...</span>
                </span>
              ) : hasServerLivePdf ? (
                <span className="px-2 py-0.5 rounded-md bg-[#EDF5F0] border border-[#2E5239]/30 text-[#2E5239] text-[11px] font-bold">
                  أرشيف Amazon S3 الحي متاح ✓
                </span>
              ) : activeInlineUrl ? (
                <span className="px-2 py-0.5 rounded-md bg-[#EDF5F0] border border-[#2E5239]/30 text-[#2E5239] text-[11px] font-bold">
                  PDF / رابط بديل متاح ✓
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]/75 text-[11px] font-bold">
                  نص مفهرس
                </span>
              )}
              {(displayVolume || displayPageLabel) && (
                <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] border border-[#D97757]/40 text-[#D97757] font-mono text-[11px] font-bold">
                  {[displayVolume ? `ج ${displayVolume}` : '', displayPageLabel]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
            </div>
            <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C] leading-snug">
              {displayBookTitle}
            </h3>
            {serverPdf?.author && (
              <div className="inline-flex items-center gap-1.5 text-xs text-[#1F1F1C]/75">
                <User className="w-3.5 h-3.5 text-[#D97757]" />
                <span>المؤلف: {serverPdf.author}</span>
                {serverPdf.resource_id && (
                  <span className="text-[11px] font-mono text-[#1F1F1C]/55">
                    · #{serverPdf.resource_id}
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق قارئ المصدر"
            className="p-2 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* SECTION (A): Instant Highlighted Extract */}
          <section className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C7B2] pb-2.5">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#D97757]" />
                <h4 className="text-sm font-extrabold font-display text-[#1F1F1C]">
                  أ. المقتطف المرجعي المظلّل تلقائياً
                </h4>
              </div>
              <span className="text-[11px] text-[#1F1F1C]/70">
                تظليل تلقائي لاسم العائلة والفخذ والقبيلة والموطن
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E8DED2] p-2.5">
                <span className="text-[11px] text-[#1F1F1C]/65 block">
                  المدخل / الترجمة
                </span>
                <span className="font-bold text-[#1F1F1C]">
                  {renderHighlightedArabicText(
                    source.record_name ||
                      ticketContext.familyName ||
                      displayBookTitle,
                    highlightTokens
                  )}
                </span>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E8DED2] p-2.5">
                <span className="text-[11px] text-[#1F1F1C]/65 block">
                  الجزء والصفحة
                </span>
                <span className="font-bold text-[#D97757]">
                  {[
                    displayVolume ? `الجزء ${displayVolume}` : '',
                    displayPageLabel || 'غير محددة',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E8DED2] p-2.5">
                <span className="text-[11px] text-[#1F1F1C]/65 block">
                  النطاق الجغرافي في النص
                </span>
                <span className="font-bold text-[#1F1F1C]">
                  {renderHighlightedArabicText(
                    source.locations || 'غير محدد في المقتطف',
                    highlightTokens
                  )}
                </span>
              </div>
            </div>

            {assembledExtractText && (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 text-sm leading-relaxed text-[#1F1F1C] whitespace-pre-wrap">
                {renderHighlightedArabicText(
                  assembledExtractText,
                  highlightTokens
                )}
              </div>
            )}
          </section>

          {/* SECTION (B): LIVE S3 INLINE PDF READER */}
          <section className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C7B2] pb-2.5">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#D97757]" />
                <h4 className="text-sm font-extrabold font-display text-[#1F1F1C]">
                  ب. عارض المخطوطة والكتاب الأصلي الحي (Amazon S3 Inline Reader)
                </h4>
              </div>

              {!isResolvingPdf && (
                <button
                  type="button"
                  onClick={() =>
                    void fetchLivePdf(source, activeVolume, displayPageNumber)
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[11px] font-bold text-[#1F1F1C] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3 h-3 text-[#D97757]" />
                  <span>تحديث رابط الأرشيف</span>
                </button>
              )}
            </div>

            {/* 1. Live Loading State */}
            {isResolvingPdf ? (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-8 flex flex-col items-center justify-center gap-3 text-center">
                <div className="w-11 h-11 rounded-full bg-[#F5F1E8] border border-[#D97757]/50 flex items-center justify-center">
                  <Loader2 className="w-5 h-5 text-[#D97757] animate-spin" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-extrabold font-display text-[#1F1F1C]">
                    {displayPageNumber
                      ? `جاري استدعاء المخطوطة الأصلية من خادم الأرشيف عند ص ${displayPageNumber}...`
                      : 'جاري استدعاء المخطوطة الأصلية من خادم الأرشيف...'}
                  </p>
                  <p className="text-xs text-[#1F1F1C]/65">
                    «{displayBookTitle}»
                    {displayVolume ? ` · الجزء ${displayVolume}` : ''}
                  </p>
                </div>
              </div>
            ) : activeInlineUrl ? (
              <div className="space-y-3">
                {/* 2. Researcher Control Toolbar above Viewer */}
                <div className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-3 space-y-3">
                  {/* Top Row: File metadata + Fullscreen & Download CTAs */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-extrabold text-[#1F1F1C] break-all">
                          {serverPdf?.matched_file_name || displayBookTitle}
                        </span>
                        {serverPdf?.total_pages && (
                          <span className="px-2 py-0.5 rounded-md bg-[#E8DED2] text-[#1F1F1C] text-[11px] font-bold">
                            {serverPdf.total_pages} صفحة
                          </span>
                        )}
                      </div>
                      {serverPdf?.author && (
                        <div className="text-[11px] text-[#1F1F1C]/70">
                          المؤلف: {serverPdf.author}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={activeInlineUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>
                          ↗ فتح الكتاب بحجم الشاشة الكاملة
                          {displayPageNumber ? ` (ص ${displayPageNumber})` : ''}
                        </span>
                      </a>
                      {activeDownloadUrl && (
                        <a
                          href={activeDownloadUrl}
                          download
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5 text-[#D97757]" />
                          <span>⬇ تنزيل المجلد (PDF)</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Second Row: Quick Volume Switcher + Instant Page Jumper */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-[#E8DED2]">
                    {/* Volume Switcher */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1F1F1C]/70">
                        <Layers className="w-3.5 h-3.5 text-[#D97757]" />
                        <span>الأجزاء:</span>
                      </span>
                      {serverPdf && serverPdf.available_volumes.length > 0 ? (
                        serverPdf.available_volumes.map((volItem) => {
                          const isSelected =
                            String(volItem.volume) === String(displayVolume);
                          return (
                            <button
                              key={String(volItem.volume)}
                              type="button"
                              onClick={() => handleSwitchVolume(volItem.volume)}
                              title={
                                volItem.fileName
                                  ? `${volItem.fileName}${
                                      volItem.totalPages
                                        ? ` (${volItem.totalPages} صفحة)`
                                        : ''
                                    }`
                                  : `فتح الجزء ${volItem.volume}`
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer border transition-colors ${
                                isSelected
                                  ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757]'
                                  : 'bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#1F1F1C] border-[#D8C7B2]'
                              }`}
                            >
                              {volItem.label}
                            </button>
                          );
                        })
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-[11px] font-bold text-[#1F1F1C]/75">
                          {displayVolume ? `الجزء ${displayVolume}` : 'مجلد واحد'}
                        </span>
                      )}
                    </div>

                    {/* Instant Page Jumper */}
                    <form
                      onSubmit={handleJumpToPage}
                      className="flex items-center gap-1.5"
                    >
                      <label
                        htmlFor="pdf-page-jump-input"
                        className="text-[11px] font-bold text-[#1F1F1C]/75 whitespace-nowrap"
                      >
                        الانتقال لصفحة:
                      </label>
                      <input
                        id="pdf-page-jump-input"
                        type="number"
                        min={1}
                        max={serverPdf?.total_pages || 99999}
                        value={pageJumpInput}
                        onChange={(e) => setPageJumpInput(e.target.value)}
                        placeholder={displayPageNumber ? String(displayPageNumber) : '1'}
                        className="w-20 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] px-2.5 py-1 text-xs font-mono font-bold text-center text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-lg bg-[#E8DED2] hover:bg-[#D97757] text-[#1F1F1C] hover:text-[#F5F1E8] border border-[#D8C7B2] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>انتقال</span>
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                    </form>
                  </div>
                </div>

                {/* 3. Live Embedded Inline PDF Viewer (620px) */}
                <iframe
                  key={`${activeInlineUrl}::${iframeReloadSeq}`}
                  src={activeInlineUrl}
                  title={`عارض ${displayBookTitle}`}
                  className="w-full h-[620px] rounded-xl border border-[#D8C7B2] bg-[#FAF7F2]"
                />
              </div>
            ) : (
              /* 4. Rare Fallback (<6% when has_pdf: false on server and no Firestore fallback link) */
              <div className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 space-y-3">
                <div className="text-xs text-[#1F1F1C]/80 leading-relaxed">
                  لم يُعثر على نسخة PDF مرفوعة حالياً على خادم الأرشيف لكتاب{' '}
                  <strong className="text-[#1F1F1C]">«{displayBookTitle}»</strong>
                  {displayVolume ? ` (الجزء ${displayVolume})` : ''}.
                  يمكنك الاعتماد على المقتطف النصي المفهرس أعلاه
                  {isManager
                    ? '، أو إضافة رابط بديل احتياطي للكتاب في فهرس المصادر (Firestore) ليظهر تلقائياً للباحثين.'
                    : '.'}
                </div>

                {isManager && !showS3LinkerForm && (
                  <button
                    type="button"
                    onClick={() => setShowS3LinkerForm(true)}
                    className="px-3.5 py-2 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/70 border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Link2 className="w-3.5 h-3.5 text-[#D97757]" />
                    <span>+ إضافة رابط بديل احتياطي في فهرس المصادر</span>
                  </button>
                )}
              </div>
            )}

            {/* Manual Firestore Fallback Linker Form (Managers) */}
            {isManager && showS3LinkerForm && (
              <form
                onSubmit={handleSaveBookS3Link}
                className="rounded-xl bg-[#FAF7F2] border border-[#D97757]/50 p-3.5 space-y-3"
              >
                <div className="text-xs font-extrabold text-[#1F1F1C]">
                  إضافة رابط بديل احتياطي لكتاب — «{displayBookTitle}»
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <input
                      type="url"
                      required
                      dir="ltr"
                      value={s3UrlInput}
                      onChange={(e) => setS3UrlInput(e.target.value)}
                      placeholder="https://bucket-name.s3.amazonaws.com/books/book.pdf"
                      className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      value={s3TargetVolume}
                      onChange={(e) => setS3TargetVolume(e.target.value)}
                      placeholder={
                        displayVolume
                          ? `الجزء (مثلاً ${displayVolume} أو فارغ للكتاب كامل)`
                          : 'رقم الجزء (اختياري)'
                      }
                      className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={s3NotesInput}
                  onChange={(e) => setS3NotesInput(e.target.value)}
                  placeholder="ملاحظة الطبعة أو المجلد (اختياري)"
                  className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowS3LinkerForm(false)}
                    className="px-3 py-1.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingLink}
                    className="px-4 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isSavingLink && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>حفظ الرابط الاحتياطي</span>
                  </button>
                </div>
              </form>
            )}

            {linkFeedback && (
              <div className="rounded-xl bg-[#EDF5F0] border border-[#2E5239]/30 px-3 py-2 text-xs font-bold text-[#2E5239]">
                {linkFeedback}
              </div>
            )}
          </section>
        </div>

        {/* Sticky Bottom Drawer Actions */}
        {!readOnlyPreviewMode && (
          <footer className="px-5 py-3.5 bg-[#F5F1E8] border-t border-[#D8C7B2] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onApproveAsPrimary}
              className="px-4 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isPrimarySource
                  ? '✓ معتمد كدليل رئيسي لهذه التذكرة'
                  : '✓ اعتماد المصدر كدليل رئيسي'}
              </span>
            </button>

            <button
              type="button"
              disabled={isSendingToKashafi}
              onClick={() =>
                onQuoteToKashafi({
                  source,
                  excerptText: assembledExtractText,
                })
              }
              className="px-4 py-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D97757] text-[#D97757] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              {isSendingToKashafi ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>✦ اقتباس وإرسال إلى كشّافي العميل</span>
            </button>
          </footer>
        )}
      </aside>
    </div>
  );
};
