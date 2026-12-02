import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { CorroboratingAlphaEvidence } from '../types/juthori';
import {
  MasterSourceLinkRecord,
  resolveSourceDocumentUrl,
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
      const stripped = clean.replace(/^(آل|ال|بني|بنو|عائلة|قبيلة)\s+/u, '').trim();
      if (stripped.length >= 3) {
        tokens.add(stripped);
      }
    }
  }
  return Array.from(tokens).sort((a, b) => b.length - a.length);
}

function renderHighlightedArabicText(text: string, tokens: string[]): React.ReactNode {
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
}) => {
  const [showS3LinkerForm, setShowS3LinkerForm] = useState(false);
  const [s3UrlInput, setS3UrlInput] = useState('');
  const [s3NotesInput, setS3NotesInput] = useState('');
  const [isSavingLink, setIsSavingLink] = useState(false);
  const [linkFeedback, setLinkFeedback] = useState<string | null>(null);
  const [embedBlockedFallback, setEmbedBlockedFallback] = useState(false);

  const resolvedDoc = useMemo(() => {
    if (!source) {
      return {
        baseUrl: null,
        deepPageUrl: null,
        pageNumber: null,
        matchedFromCatalog: false,
      };
    }
    return resolveSourceDocumentUrl(source, sourceLinksMap);
  }, [source, sourceLinksMap]);

  useEffect(() => {
    setEmbedBlockedFallback(false);
    setLinkFeedback(null);
    setShowS3LinkerForm(false);
    setS3UrlInput(resolvedDoc.baseUrl || '');
    setS3NotesInput(resolvedDoc.matchedLinkRecord?.notes || '');
  }, [source?.alpha_id, source?.source_book, resolvedDoc.baseUrl]);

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

  const pageLabel = resolvedDoc.pageNumber
    ? `ص ${resolvedDoc.pageNumber}`
    : source.page
    ? `ص ${source.page}`
    : '';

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

  const handleSaveBookS3Link = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkFeedback(null);
    setIsSavingLink(true);
    try {
      const res = await saveMasterSourceLink({
        bookTitle: source.source_book || 'مرجع تاريخي',
        s3Url: s3UrlInput,
        notes: s3NotesInput,
        updatedByName: activeStaffName || 'مدير البحوث',
      });
      if (!res.ok || !res.record) {
        setLinkFeedback(res.errorAr || 'تعذر حفظ رابط المصدر.');
      } else {
        onSourceLinkSaved(res.record);
        setShowS3LinkerForm(false);
        setEmbedBlockedFallback(false);
        setLinkFeedback(
          'تم حفظ رابط الكتاب على AWS S3 بنجاح، وسيتعرف عليه النظام تلقائياً في كافة التذاكر المستقبلية.'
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
        className="w-full max-w-3xl h-full bg-[#FAF7F2] border-r border-[#D8C7B2] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Drawer Header */}
        <header className="px-5 py-4 bg-[#F5F1E8] border-b border-[#D8C7B2] flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] text-[11px] font-bold">
                <BookOpen className="w-3.5 h-3.5" />
                <span>قارئ المصادر المدمج · المصدر رقم {sourceIndex + 1}</span>
              </span>
              {resolvedDoc.baseUrl ? (
                <span className="px-2 py-0.5 rounded-md bg-[#EDF5F0] border border-[#2E5239]/30 text-[#2E5239] text-[11px] font-bold">
                  PDF / AWS S3 متاح
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]/75 text-[11px] font-bold">
                  نص مفهرس
                </span>
              )}
              {(source.volume || pageLabel) && (
                <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] border border-[#D97757]/40 text-[#D97757] font-mono text-[11px] font-bold">
                  {[source.volume ? `ج ${source.volume}` : '', pageLabel]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
            </div>
            <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C] leading-snug">
              {source.source_book || 'مرجع تاريخي مفهرس'}
            </h3>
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
                    source.record_name || ticketContext.familyName,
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
                    source.volume ? `الجزء ${source.volume}` : '',
                    pageLabel || 'غير محددة',
                  ]
                    .filter(Boolean)
                    .join(' — ')}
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

            <div className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 text-sm leading-relaxed text-[#1F1F1C] whitespace-pre-wrap">
              {renderHighlightedArabicText(assembledExtractText, highlightTokens)}
            </div>
          </section>

          {/* SECTION (B): AWS S3 Document Viewer & Deep-Page Link */}
          <section className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C7B2] pb-2.5">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#D97757]" />
                <h4 className="text-sm font-extrabold font-display text-[#1F1F1C]">
                  ب. عارض ملف الكتاب الأصلي والربط المباشر بالصفحة (AWS S3)
                </h4>
              </div>

              {resolvedDoc.baseUrl && resolvedDoc.deepPageUrl && (
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={resolvedDoc.deepPageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>
                      ↗ فتح المصدر الأصلي {pageLabel ? `(${pageLabel})` : ''} في تبويب محاذٍ
                    </span>
                  </a>
                  <a
                    href={resolvedDoc.baseUrl}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-[#D97757]" />
                    <span>⬇ تحميل نسخة المصدر (AWS)</span>
                  </a>
                </div>
              )}
            </div>

            {resolvedDoc.baseUrl && resolvedDoc.deepPageUrl ? (
              <div className="space-y-2.5">
                {resolvedDoc.matchedFromCatalog && (
                  <div className="text-[11px] text-[#2E5239] bg-[#EDF5F0] border border-[#2E5239]/25 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      ✓ تم التعرف تلقائياً على رابط الكتاب من فهرس مكتبة جذوري (AWS S3)
                      {resolvedDoc.pageNumber
                        ? ` مع القفز المباشر إلى الصفحة ${resolvedDoc.pageNumber}`
                        : ''}
                    </span>
                    {isManager && (
                      <button
                        type="button"
                        onClick={() => setShowS3LinkerForm((prev) => !prev)}
                        className="underline font-bold text-[#1F1F1C] cursor-pointer"
                      >
                        تحديث الرابط
                      </button>
                    )}
                  </div>
                )}

                {!embedBlockedFallback ? (
                  <div className="rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] overflow-hidden">
                    <div className="px-3 py-2 bg-[#E8DED2]/60 border-b border-[#D8C7B2] flex items-center justify-between gap-2 text-[11px] text-[#1F1F1C]/75">
                      <span className="truncate font-mono" dir="ltr">
                        {resolvedDoc.deepPageUrl}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEmbedBlockedFallback(true)}
                        className="shrink-0 text-[#D97757] font-bold hover:underline cursor-pointer"
                      >
                        إخفاء المعاينة المضمنة
                      </button>
                    </div>
                    <iframe
                      src={resolvedDoc.deepPageUrl}
                      title={`معاينة ${source.source_book}`}
                      className="w-full h-[380px] bg-[#FAF7F2]"
                      onError={() => setEmbedBlockedFallback(true)}
                    />
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 text-xs text-[#1F1F1C]/80 space-y-2">
                    <p className="font-bold text-[#1F1F1C]">
                      الملف محفوظ على AWS S3 وجاهز للفتح الفوري على الصفحة المطلوبة:
                    </p>
                    <p>
                      بعض ملفات PDF على S3 تُرسل بوضع التحميل المباشر أو تمنع التضمين داخل الإطارات؛ استخدم زر «فتح المصدر الأصلي في تبويب محاذٍ» أو «تحميل نسخة المصدر (AWS)» أعلاه للاستعراض السريع بجانب التذكرة.
                    </p>
                    <button
                      type="button"
                      onClick={() => setEmbedBlockedFallback(false)}
                      className="text-[#D97757] font-bold hover:underline cursor-pointer"
                    >
                      إعادة محاولة المعاينة المضمنة
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 space-y-3">
                <div className="text-xs text-[#1F1F1C]/80 leading-relaxed">
                  لم يُربط بعد ملف PDF على AWS S3 لكتاب{' '}
                  <strong className="text-[#1F1F1C]">«{source.source_book}»</strong>.
                  يمكنك الاعتماد على المقتطف النصي المفهرس أعلاه، أو ربط رابط الكتاب على AWS S3 لمرة واحدة ليظهر تلقائياً في كافة التذاكر المستقبلية.
                </div>

                {isManager && !showS3LinkerForm && (
                  <button
                    type="button"
                    onClick={() => setShowS3LinkerForm(true)}
                    className="px-3.5 py-2 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/70 border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Link2 className="w-3.5 h-3.5 text-[#D97757]" />
                    <span>+ ربط رابط ملف الكتاب على AWS S3 لمرة واحدة</span>
                  </button>
                )}
              </div>
            )}

            {/* SECTION (C): One-Time AWS S3 Book Linker Form (Managers) */}
            {isManager && showS3LinkerForm && (
              <form
                onSubmit={handleSaveBookS3Link}
                className="rounded-xl bg-[#FAF7F2] border border-[#D97757]/50 p-3.5 space-y-3"
              >
                <div className="text-xs font-extrabold text-[#1F1F1C]">
                  ربط رابط ملف الكتاب على AWS S3 لمرة واحدة — «{source.source_book}»
                </div>
                <div className="space-y-2">
                  <input
                    type="url"
                    required
                    dir="ltr"
                    value={s3UrlInput}
                    onChange={(e) => setS3UrlInput(e.target.value)}
                    placeholder="https://bucket-name.s3.amazonaws.com/books/book.pdf"
                    className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                  />
                  <input
                    type="text"
                    value={s3NotesInput}
                    onChange={(e) => setS3NotesInput(e.target.value)}
                    placeholder="ملاحظة الطبعة أو المجلد (اختياري)"
                    className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                  />
                </div>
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
                    <span>حفظ الرابط في فهرس المصادر</span>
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
      </aside>
    </div>
  );
};
