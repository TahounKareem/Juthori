import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Database,
  FileText,
  GitBranch,
  Loader2,
  Lock,
  MapPin,
  PenLine,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AdamTreeSearchCandidate,
  Lake3FindingType,
  extractPageFreeFromServer,
  saveLake3FindingToServer,
  searchAdamTreeCandidateNodes,
} from '../services/researchCompassService';

export interface Lake3ResearchNoteCardProps {
  ticketId: string;
  familyName: string;
  defaultProjectName?: string;
  researcherName: string;
  resourceId: string | number | null;
  digId: string | number | null;
  bookTitle: string;
  editionLabel?: string;
  volumeLabel?: string | number | null;
  activePdfPage: number;
  defaultPrintedPage?: number | null;
  defaultTargetAdamNodeId?: string | null;
  defaultTargetAdamNodeName?: string | null;
  defaultExpanded?: boolean;
  onFindingSaved?: (info: {
    submittedToSovereign: boolean;
    findingId?: string;
    proposalId?: string | null;
  }) => void;
}

const FINDING_TYPE_OPTIONS: Array<{
  value: Lake3FindingType;
  label: string;
  desc: string;
}> = [
  {
    value: 'READY_FOR_ENRICHMENT',
    label: 'مكتمل وجاهز لطلب إثراء شجرة آدم',
    desc: 'سلسلة نسب موثقة بوضوح مع اقتباس صريح',
  },
  {
    value: 'VERIFIED_PARTIAL',
    label: 'تقييد جزئي موثق ببحيرة المشاريع',
    desc: 'معلومة مفيدة للاستكمال لاحقاً في بحيرة المشاريع',
  },
  {
    value: 'DISPUTED_OPINIONS',
    label: 'رصد تعدد/تعارض روايات',
    desc: 'اختلاف بين النسابين يتطلب ترجيحاً إضافياً',
  },
];

export const Lake3ResearchNoteCard: React.FC<Lake3ResearchNoteCardProps> = ({
  ticketId,
  familyName,
  defaultProjectName = '',
  researcherName,
  resourceId,
  digId,
  bookTitle,
  editionLabel = '',
  volumeLabel = null,
  activePdfPage,
  defaultPrintedPage = null,
  defaultTargetAdamNodeId = null,
  defaultTargetAdamNodeName = null,
  defaultExpanded = false,
  onFindingSaved,
}) => {
  const [isOpen, setIsOpen] = useState(defaultExpanded);

  // Free OCR / Text Extraction State
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractEngineUsed, setExtractEngineUsed] = useState<string>('');
  const [fullExtractedText, setFullExtractedText] = useState<string>('');
  const [showFullPageText, setShowFullPageText] = useState(false);
  const [extractCitationStamp, setExtractCitationStamp] = useState<string>('');
  const [extractError, setExtractError] = useState<string | null>(null);

  // Structured Research Finding Fields
  const [findingType, setFindingType] = useState<Lake3FindingType>(
    'READY_FOR_ENRICHMENT'
  );
  const [verbatimQuote, setVerbatimQuote] = useState('');
  const [lineageChain, setLineageChain] = useState<string[]>(() =>
    familyName.trim() ? [familyName.trim()] : []
  );
  const [newAncestorInput, setNewAncestorInput] = useState('');
  const [locations, setLocations] = useState('');
  const [researcherNotes, setResearcherNotes] = useState('');
  const [projectName, setProjectName] = useState(
    defaultProjectName || 'مرصد بحوث جذوري'
  );
  const [printedPageInput, setPrintedPageInput] = useState<string>(
    defaultPrintedPage ? String(defaultPrintedPage) : String(activePdfPage)
  );

  // Target Adam Node Quick Picker
  const [targetAdamNodeId, setTargetAdamNodeId] = useState<string>(
    defaultTargetAdamNodeId || ''
  );
  const [targetAdamNodeName, setTargetAdamNodeName] = useState<string>(
    defaultTargetAdamNodeName || ''
  );
  const [adamSearchQuery, setAdamSearchQuery] = useState('');
  const [adamSearchResults, setAdamSearchResults] = useState<
    AdamTreeSearchCandidate[]
  >([]);
  const [isSearchingAdam, setIsSearchingAdam] = useState(false);
  const [showAdamPicker, setShowAdamPicker] = useState(false);
  const adamAbortRef = useRef<AbortController | null>(null);

  // Save State
  const [savingMode, setSavingMode] = useState<'lake3' | 'sovereign' | null>(
    null
  );
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (defaultExpanded) {
      setIsOpen(true);
    }
  }, [defaultExpanded]);

  // Keep printed page default synced when page changes if user hasn't typed a custom override
  useEffect(() => {
    setPrintedPageInput(
      defaultPrintedPage ? String(defaultPrintedPage) : String(activePdfPage)
    );
  }, [activePdfPage, defaultPrintedPage]);

  useEffect(() => {
    if (defaultTargetAdamNodeId) setTargetAdamNodeId(defaultTargetAdamNodeId);
    if (defaultTargetAdamNodeName)
      setTargetAdamNodeName(defaultTargetAdamNodeName);
  }, [defaultTargetAdamNodeId, defaultTargetAdamNodeName]);

  // Debounced Adam Tree node search
  useEffect(() => {
    const q = adamSearchQuery.trim();
    if (q.length < 2) {
      setAdamSearchResults([]);
      setIsSearchingAdam(false);
      return;
    }
    const timer = setTimeout(() => {
      if (adamAbortRef.current) adamAbortRef.current.abort();
      const controller = new AbortController();
      adamAbortRef.current = controller;
      setIsSearchingAdam(true);
      searchAdamTreeCandidateNodes(q, controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) {
            setAdamSearchResults(res);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsSearchingAdam(false);
          }
        });
    }, 320);
    return () => clearTimeout(timer);
  }, [adamSearchQuery]);

  useEffect(() => {
    return () => {
      if (adamAbortRef.current) adamAbortRef.current.abort();
    };
  }, []);

  const handleExtractPageFree = async () => {
    if (resourceId === null || resourceId === undefined) {
      setExtractError('لا يوجد معرّف مصدر مرقمن (resource_id) لهذه الصفحة حالياً.');
      return;
    }
    setIsExtracting(true);
    setExtractError(null);
    setSaveFeedback(null);

    try {
      const res = await extractPageFreeFromServer({
        resource_id: resourceId,
        volume: volumeLabel ?? undefined,
        dig_id: digId ?? undefined,
        page: activePdfPage,
        target_family: familyName,
      });

      if (!res.ok) {
        setExtractError(
          res.error || 'لم يتمكن المحرك المحلي من استخراج نص واضح من هذه الصفحة.'
        );
        return;
      }

      setExtractEngineUsed(res.engine_used);
      setFullExtractedText(res.full_page_text);
      setExtractCitationStamp(res.citation_stamp);

      if (res.suggested_verbatim_quote) {
        setVerbatimQuote(res.suggested_verbatim_quote);
      } else if (res.full_page_text) {
        setVerbatimQuote(res.full_page_text.slice(0, 600));
      }

      if (res.suggested_lineage_chain.length > 0) {
        setLineageChain(res.suggested_lineage_chain);
      }

      if (res.suggested_locations) {
        setLocations(res.suggested_locations);
      }
    } finally {
      setIsExtracting(false);
    }
  };

  const handleAddLineageToken = () => {
    const clean = newAncestorInput.trim();
    if (!clean) return;
    // Allow pasting multiple ancestors separated by ← or ، or /
    const parts = clean
      .split(/[←<>،,/|]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      setLineageChain((prev) => [...prev, ...parts]);
      setNewAncestorInput('');
    }
  };

  const handleRemoveLineageToken = (idx: number) => {
    setLineageChain((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveFinding = async (submitForSovereign: boolean) => {
    setSaveFeedback(null);
    if (!verbatimQuote.trim() && lineageChain.length === 0) {
      setSaveFeedback({
        type: 'err',
        text: 'يرجى استخراج أو إدخال الاقتباس المرجعي أو سلسلة النسب قبل الحفظ.',
      });
      return;
    }

    if (
      submitForSovereign &&
      !targetAdamNodeName.trim() &&
      !targetAdamNodeId.trim()
    ) {
      setShowAdamPicker(true);
      setSaveFeedback({
        type: 'err',
        text: 'يرجى تحديد عقدة شجرة آدم المستهدفة قبل رفع المقترح إلى التصديق السيادي.',
      });
      return;
    }

    setSavingMode(submitForSovereign ? 'sovereign' : 'lake3');
    try {
      const res = await saveLake3FindingToServer({
        ticket_id: ticketId || `manual_${Date.now()}`,
        family_name: familyName || bookTitle,
        project_name: projectName.trim() || 'مرصد بحوث جذوري',
        finding_type: findingType,
        lineage_chain: lineageChain,
        verbatim_quote: verbatimQuote.trim(),
        locations: locations.trim(),
        researcher_notes: researcherNotes.trim(),
        researcher_name: researcherName || 'باحث مرصد جذوري',
        resource_id: resourceId,
        dig_id: digId,
        book_title: bookTitle,
        edition: editionLabel,
        volume: volumeLabel,
        printed_page: printedPageInput.trim() || activePdfPage,
        pdf_page: activePdfPage,
        submit_for_sovereign_enrichment: submitForSovereign,
        target_adam_node_id: targetAdamNodeId.trim() || null,
        target_adam_node_name: targetAdamNodeName.trim() || null,
      });

      if (!res.ok) {
        setSaveFeedback({
          type: 'err',
          text: res.error || 'تعذر حفظ التقييد في بحيرة المشاريع.',
        });
        return;
      }

      setSaveFeedback({
        type: 'ok',
        text: submitForSovereign
          ? '✓ تم الحفظ في بحيرة المشاريع (Lake 3) ورفع المقترح إلى طابور «👑 التصديق السيادي» دون المساس بشجرة آدم الأم.'
          : '✓ تم حفظ التقييد البحثي في بحيرة المشاريع (Lake 3) بنجاح (شجرة آدم معزولة ومحمية 100%).',
      });

      onFindingSaved?.({
        submittedToSovereign: submitForSovereign,
        findingId: res.finding_id,
        proposalId: res.proposal_id,
      });
    } finally {
      setSavingMode(null);
    }
  };

  return (
    <section
      data-testid="lake3-research-note-card"
      dir="rtl"
      className="rounded-2xl bg-[#FAF7F2] border border-[#C8A66B]/75 overflow-hidden"
    >
      {/* Calm Toggle Header */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full px-4 py-3 bg-gradient-to-l from-[#FAF5E8] via-[#FAF7F2] to-[#F5F1E8] hover:from-[#F6EEDC] flex flex-wrap items-center justify-between gap-2.5 text-right cursor-pointer transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#F5EFE2] border border-[#C8A66B]/60 text-[#9A6B2F] flex items-center justify-center shrink-0">
            <PenLine className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-display font-extrabold text-[#1F1F1C]">
              🖋️ بطاقة التقييد البحثي إلى بحيرة المشاريع (Lake 3)
            </h4>
            <p className="text-[11px] text-[#1F1F1C]/65">
              استخراج مجاني للنص والنسب من الصفحة الحالية وحفظه معزولاً في بحيرة المشاريع أو رفعه للتصديق السيادي
            </p>
          </div>
        </div>

        <span className="text-xs font-display font-bold text-[#9A6B2F] inline-flex items-center gap-1 shrink-0">
          <span>{isOpen ? 'إخفاء بطاقة التقييد' : 'فتح بطاقة التقييد'}</span>
          {isOpen ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </span>
      </button>

      {isOpen && (
        <div className="p-4 sm:p-5 border-t border-[#D8C7B2] space-y-4 bg-[#FAF7F2]">
          {/* 1. Zero-Cost Local OCR / Text Extraction Action Bar */}
          <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                data-testid="extract-page-free-btn"
                disabled={isExtracting || resourceId === null}
                onClick={() => void handleExtractPageFree()}
                className="px-4 py-2 rounded-xl bg-[#9A6B2F] hover:bg-[#825824] disabled:opacity-55 text-[#FAF7F2] text-xs font-display font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-2xs"
              >
                {isExtracting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>
                  {isExtracting
                    ? `جارٍ قراءة ص ${activePdfPage} بالمحرك المحلي...`
                    : '✨ استخراج النص والنسب من هذه الصفحة آلياً (محرك محلي مجاني)'}
                </span>
              </button>

              {extractEngineUsed && (
                <div className="text-[11px] font-bold text-[#2E5239] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>المحرك المستخدم: {extractEngineUsed}</span>
                  {fullExtractedText && (
                    <>
                      <span aria-hidden="true" className="text-[#D8C7B2]">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowFullPageText((p) => !p)}
                        className="text-[#9A6B2F] hover:underline cursor-pointer"
                      >
                        {showFullPageText
                          ? 'إخفاء النص الكامل'
                          : 'عرض النص الكامل للصفحة'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {extractError && (
              <div className="text-xs font-bold text-[#A84327] flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{extractError}</span>
              </div>
            )}

            {showFullPageText && fullExtractedText && (
              <div className="rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] p-3 text-xs leading-relaxed text-[#1F1F1C]/85 max-h-44 overflow-y-auto whitespace-pre-wrap">
                {fullExtractedText}
              </div>
            )}
          </div>

          {/* 2. Locked Auto-Citation Stamp + Editable Printed Page */}
          <div className="rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1F1F1C]/60">
                <Lock className="w-3 h-3 text-[#9A6B2F]" />
                <span>الختم التوثيقي التلقائي المقفل للمصدر</span>
              </div>
              <div className="text-xs font-display font-bold text-[#1F1F1C] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>{bookTitle}</span>
                {editionLabel && (
                  <>
                    <span aria-hidden="true" className="text-[#D8C7B2]">
                      ·
                    </span>
                    <span className="text-[#1F1F1C]/75 font-normal">
                      {editionLabel}
                    </span>
                  </>
                )}
                {volumeLabel && (
                  <>
                    <span aria-hidden="true" className="text-[#D8C7B2]">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-[#9A6B2F]">
                      ج {volumeLabel}
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-[#D8C7B2]">
                  ·
                </span>
                <span className="font-mono tabular-nums text-[#D97757]">
                  PDF ص {activePdfPage}
                </span>
              </div>
              {extractCitationStamp && (
                <p className="text-[11px] text-[#1F1F1C]/55">
                  {extractCitationStamp}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="lake3-printed-page"
                className="text-[11px] font-bold text-[#1F1F1C]/75 whitespace-nowrap"
              >
                الصفحة المطبوعة:
              </label>
              <input
                id="lake3-printed-page"
                type="text"
                value={printedPageInput}
                onChange={(e) => setPrintedPageInput(e.target.value)}
                className="w-20 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] px-2.5 py-1.5 text-xs font-mono tabular-nums font-bold text-center text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
              />
            </div>
          </div>

          {/* 3. Editable Lineage Chain Tokens */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-display font-bold text-[#1F1F1C] flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-[#D97757]" />
                <span>سلسلة النسب المستخرجة (من الفرع إلى الجد الأعلى)</span>
              </label>
              <span className="text-[11px] text-[#1F1F1C]/55 tabular-nums">
                {lineageChain.length} حلقة
              </span>
            </div>

            <div className="rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] p-3 space-y-2.5">
              {lineageChain.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {lineageChain.map((token, idx) => (
                    <React.Fragment key={`${token}-${idx}`}>
                      {idx > 0 && (
                        <span className="text-[#D97757] text-xs font-bold">
                          ←
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C]">
                        <span>{token}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveLineageToken(idx)}
                          aria-label={`حذف ${token}`}
                          className="text-[#1F1F1C]/45 hover:text-[#A84327] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              ) : (
                <p className="text-[11.5px] text-[#1F1F1C]/55">
                  اضغط «استخراج آلي» أو أضف أسماء الأجداد أدناه لبناء السلسلة.
                </p>
              )}

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newAncestorInput}
                  onChange={(e) => setNewAncestorInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddLineageToken();
                    }
                  }}
                  placeholder="أضف جداً أو سلسلة مفصولة بـ ← ثم اضغط Enter..."
                  className="flex-1 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-1.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                />
                <button
                  type="button"
                  onClick={handleAddLineageToken}
                  className="px-3 py-1.5 rounded-lg bg-[#E8DED2] hover:bg-[#D8C7B2] text-xs font-bold text-[#1F1F1C] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة</span>
                </button>
              </div>
            </div>
          </div>

          {/* 4. Verbatim Quote + Locations & Notes */}
          <div className="space-y-3">
            <div className="space-y-1">
              <label
                htmlFor="lake3-verbatim-quote"
                className="text-xs font-display font-bold text-[#1F1F1C] flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5 text-[#9A6B2F]" />
                <span>الاقتباس المرجعي الموثق من النص</span>
              </label>
              <textarea
                id="lake3-verbatim-quote"
                rows={3}
                value={verbatimQuote}
                onChange={(e) => setVerbatimQuote(e.target.value)}
                placeholder="النص الحرفي كما ورد في صفحة المخطوطة أو المطبوع..."
                className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] p-3 text-xs leading-relaxed text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="lake3-locations"
                  className="text-[11.5px] font-bold text-[#1F1F1C]/80 flex items-center gap-1"
                >
                  <MapPin className="w-3 h-3 text-[#9A6B2F]" />
                  <span>المواطن الجغرافية المذكورة</span>
                </label>
                <input
                  id="lake3-locations"
                  type="text"
                  value={locations}
                  onChange={(e) => setLocations(e.target.value)}
                  placeholder="مثال: القصيم، الأحساء، حلب..."
                  className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="lake3-project-name"
                  className="text-[11.5px] font-bold text-[#1F1F1C]/80 block"
                >
                  اسم المشروع البحثي (Lake 3)
                </label>
                <input
                  id="lake3-project-name"
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="مرصد بحوث جذوري"
                  className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="lake3-notes"
                className="text-[11.5px] font-bold text-[#1F1F1C]/80 block"
              >
                ملاحظات الباحث (اختياري)
              </label>
              <input
                id="lake3-notes"
                type="text"
                value={researcherNotes}
                onChange={(e) => setResearcherNotes(e.target.value)}
                placeholder="ملاحظة منهجية حول التحقيق أو مقارنة الروايات..."
                className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
              />
            </div>
          </div>

          {/* 5. Finding Type Classification */}
          <div className="space-y-1.5">
            <span className="text-xs font-display font-bold text-[#1F1F1C] block">
              تصنيف المخرج البحثي
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {FINDING_TYPE_OPTIONS.map((opt) => {
                const active = findingType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFindingType(opt.value)}
                    className={`p-2.5 rounded-xl border text-right cursor-pointer transition-all ${
                      active
                        ? 'bg-[#FAF5E8] border-[#9A6B2F] ring-1 ring-[#9A6B2F]/35'
                        : 'bg-[#FDFBF7] border-[#D8C7B2] hover:bg-[#F5F1E8]'
                    }`}
                  >
                    <div className="text-xs font-display font-extrabold text-[#1F1F1C]">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-[#1F1F1C]/60 mt-0.5 leading-snug">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6. Target Adam Tree Node Selector (For Sovereign Enrichment Proposal) */}
          <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <span className="text-xs font-display font-bold text-[#1F1F1C] inline-flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-[#9A6B2F]" />
                  <span>العقدة المستهدفة في شجرة آدم (عند الرفع للتصديق السيادي)</span>
                </span>
                {targetAdamNodeName ? (
                  <div className="text-xs font-bold text-[#2E5239]">
                    العقدة المحددة: {targetAdamNodeName}
                    {targetAdamNodeId ? (
                      <span className="font-mono text-[11px] text-[#1F1F1C]/55 mr-1.5">
                        (#{targetAdamNodeId})
                      </span>
                    ) : null}
                  </div>
                ) : (
                  <div className="text-[11px] text-[#1F1F1C]/60">
                    غير محددة بعد — ابحث واختر العقدة الأم المستهدفة في شجرة آدم
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowAdamPicker((p) => !p)}
                className="text-xs font-display font-bold text-[#9A6B2F] hover:underline cursor-pointer"
              >
                {showAdamPicker ? 'إغلاق البحث' : 'تغيير / بحث في شجرة آدم'}
              </button>
            </div>

            {showAdamPicker && (
              <div className="space-y-2 pt-1">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#1F1F1C]/45 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={adamSearchQuery}
                    onChange={(e) => setAdamSearchQuery(e.target.value)}
                    placeholder="ابحث باسم الجد أو القبيلة في شجرة آدم..."
                    className="w-full rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] pr-9 pl-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                  />
                  {isSearchingAdam && (
                    <Loader2 className="w-3.5 h-3.5 text-[#9A6B2F] animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
                  )}
                </div>

                {adamSearchResults.length > 0 && (
                  <div className="max-h-44 overflow-y-auto divide-y divide-[#D8C7B2]/60 rounded-lg border border-[#D8C7B2] bg-[#FAF7F2]">
                    {adamSearchResults.map((cand) => (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => {
                          setTargetAdamNodeId(cand.id);
                          setTargetAdamNodeName(cand.name);
                          setShowAdamPicker(false);
                          setAdamSearchQuery('');
                        }}
                        className="w-full px-3 py-2 text-right hover:bg-[#F5EFE2] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#1F1F1C]">
                            {cand.name}
                          </div>
                          {cand.chainPreview && (
                            <div className="text-[11px] text-[#1F1F1C]/60 truncate">
                              {cand.chainPreview}
                            </div>
                          )}
                        </div>
                        <span className="text-[10.5px] font-mono text-[#9A6B2F] shrink-0">
                          #{cand.id}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 7. Two Clear Isolation-Respecting Save Actions */}
          <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              data-testid="save-lake3-only-btn"
              disabled={savingMode !== null}
              onClick={() => void handleSaveFinding(false)}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] disabled:opacity-55 text-[#1F1F1C] text-xs font-display font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              {savingMode === 'lake3' ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#9A6B2F]" />
              ) : (
                <Database className="w-4 h-4 text-[#9A6B2F]" />
              )}
              <span>💾 حفظ في بحيرة المشاريع فقط (Lake 3)</span>
            </button>

            <button
              type="button"
              data-testid="save-lake3-and-sovereign-btn"
              disabled={savingMode !== null}
              onClick={() => void handleSaveFinding(true)}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#2E5239] hover:bg-[#23402C] disabled:opacity-55 text-[#FAF7F2] text-xs font-display font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
            >
              {savingMode === 'sovereign' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Crown className="w-4 h-4" />
              )}
              <span>
                👑 حفظ في بحيرة المشاريع ورفع مقترح للتصديق السيادي لإثراء شجرة آدم
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-[#1F1F1C]/60">
            <ShieldCheck className="w-3.5 h-3.5 text-[#2E5239] shrink-0" />
            <span>
              كافة التقييدات تُحفظ حصرياً في عقدة بحيرة المشاريع (:Lake3) ولا تمس شجرة آدم الرسمية حتى تصديق المايسترو.
            </span>
          </div>

          {saveFeedback && (
            <div
              data-testid="lake3-save-feedback"
              className={`rounded-xl px-3.5 py-2.5 text-xs font-bold border ${
                saveFeedback.type === 'ok'
                  ? 'bg-[#EDF5F0] border-[#2E5239]/35 text-[#2E5239]'
                  : 'bg-[#FDF1EE] border-[#D97757]/45 text-[#A84327]'
              }`}
            >
              {saveFeedback.text}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
