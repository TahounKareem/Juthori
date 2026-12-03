import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Layers,
  Link2,
  Loader2,
  Pencil,
  Pin,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  Sparkles,
  User,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { CorroboratingAlphaEvidence } from '../types/juthori';
import {
  AppliedCitationOverride,
  InBookSearchHit,
  MasterSourceLinkRecord,
  NormalizedAvailableEdition,
  NormalizedAvailableVolume,
  PageHighlightBox,
  ResolvePdfResponse,
  SearchInBookResponse,
  buildSourceCitationRecordKey,
  buildSourcePageImageUrl,
  extractNumericPage,
  extractNumericVolume,
  fetchSourcePageImageWithHighlights,
  parseAndNormalizeSourceCitation,
  rebindSourceCitationOnServer,
  resolveSourceDocumentUrl,
  resolveSourcePdfFromServer,
  saveMasterSourceLink,
  saveSourcePageOffset,
  searchEditionCandidatesFromServer,
  searchInBookFromServer,
} from '../services/masterSourceLinksService';
import { Lake3ResearchNoteCard } from './Lake3ResearchNoteCard';

export interface CitationRebindAppliedEvent {
  scope: 'single_citation' | 'book_default';
  target_resource_id: string | number;
  target_book_title: string;
  target_dig_id?: string | number | null;
  target_volume?: string | number | null;
  target_page?: number | null;
  note?: string | null;
}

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
    adamNodeId?: string;
    suggestedAdamTargetName?: string;
    projectName?: string;
  };
  sourceLinksMap: Record<string, MasterSourceLinkRecord>;
  onSourceLinkSaved: (record: MasterSourceLinkRecord) => void;
  onCitationRebound?: (event: CitationRebindAppliedEvent) => void;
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
  openLake3NoteCardInitially?: boolean;
  onLake3FindingSaved?: (info: {
    submittedToSovereign: boolean;
    findingId?: string;
    proposalId?: string | null;
  }) => void;
}

type ZoomLevel = 100 | 135 | 175;
type StudioPanelMode = 'closed' | 'editions' | 'rebind';

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function clampPage(page: number, totalPages?: number | null): number {
  const safeMin = Math.max(1, Math.round(page));
  if (totalPages && totalPages > 0) {
    return Math.min(totalPages, safeMin);
  }
  return safeMin;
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

interface FilmstripThumbCardProps {
  pageNum: number;
  thumbUrl: string;
  isActive: boolean;
  isPrintedAnchor: boolean;
  onSelect: (page: number) => void;
}

const FilmstripThumbCard: React.FC<FilmstripThumbCardProps> = ({
  pageNum,
  thumbUrl,
  isActive,
  isPrintedAnchor,
  onSelect,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [thumbUrl]);

  return (
    <button
      type="button"
      onClick={() => onSelect(pageNum)}
      data-testid={`filmstrip-page-${pageNum}`}
      aria-label={`الانتقال إلى صفحة ${pageNum}`}
      aria-current={isActive ? 'page' : undefined}
      className={`group relative shrink-0 w-[86px] rounded-xl p-1.5 transition-all duration-150 cursor-pointer text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B4843F] ${
        isActive
          ? 'bg-[#FAF5E8] border-2 border-[#B4843F] ring-2 ring-[#D4AF37]/30 shadow-md -translate-y-0.5'
          : 'bg-[#FAF7F2] border border-[#D8C7B2] hover:border-[#B4843F]/75 hover:bg-[#F5EFE2]'
      }`}
    >
      {isPrintedAnchor && (
        <span
          title={`صفحة التوثيق الخام (ص ${pageNum})`}
          className="absolute -top-2 right-1.5 z-10 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#D97757] text-[#FAF7F2] text-[9px] font-extrabold shadow-xs whitespace-nowrap"
        >
          <Bookmark className="w-2.5 h-2.5 fill-current" />
          <span>التوثيق</span>
        </span>
      )}

      <div className="w-full h-[106px] rounded-lg overflow-hidden bg-[#F1EAE0] border border-[#E5DAC9] flex items-center justify-center relative">
        {!failed ? (
          <img
            src={thumbUrl}
            alt={`معاينة مصغرة لصفحة ${pageNum}`}
            loading="lazy"
            draggable={false}
            referrerPolicy="no-referrer"
            onContextMenu={(e) => e.preventDefault()}
            onError={() => setFailed(true)}
            className="w-full h-full object-cover object-top select-none transition-transform duration-150 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1 text-[#1F1F1C]/45 px-1">
            <BookOpen className="w-4 h-4" />
            <span className="text-[10px] font-mono tabular-nums">
              {pageNum}
            </span>
          </div>
        )}
      </div>

      <div
        className={`mt-1.5 text-[11px] font-mono tabular-nums font-extrabold leading-none ${
          isActive ? 'text-[#8C5E1A]' : 'text-[#1F1F1C]/75'
        }`}
      >
        ص {pageNum}
      </div>
    </button>
  );
};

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
  onCitationRebound,
  isManager,
  activeStaffName,
  isPrimarySource,
  onApproveAsPrimary,
  onQuoteToKashafi,
  isSendingToKashafi = false,
  readOnlyPreviewMode = false,
  openLake3NoteCardInitially = false,
  onLake3FindingSaved,
}) => {
  // Edition-Aware Manuscript Lens Metadata State
  const [isResolvingPdf, setIsResolvingPdf] = useState(false);
  const [serverPdf, setServerPdf] = useState<ResolvePdfResponse | null>(null);
  const [activeResourceId, setActiveResourceId] = useState<
    string | number | null
  >(null);
  const [origResolvedResourceId, setOrigResolvedResourceId] = useState<
    string | number | null
  >(null);
  const [activeVolume, setActiveVolume] = useState<number | string | null>(null);
  const [activeDigId, setActiveDigId] = useState<string | number | null>(null);

  // Progressive Edition Switcher & Live Citation Rebind State
  const [studioMode, setStudioMode] = useState<StudioPanelMode>('closed');
  const [isPreviewingAlternativeEdition, setIsPreviewingAlternativeEdition] =
    useState(false);
  const [baseAvailableEditions, setBaseAvailableEditions] = useState<
    NormalizedAvailableEdition[]
  >([]);
  const [appliedOverride, setAppliedOverride] =
    useState<AppliedCitationOverride | null>(null);
  const [liveCitationOverride, setLiveCitationOverride] = useState<{
    bookTitle?: string;
    volume?: string;
    page?: number;
    resource_id?: string | number;
  } | null>(null);

  // Catalog Candidate Search State (`editions-and-candidates`)
  const [editionSearchQuery, setEditionSearchQuery] = useState('');
  const [editionSearchResults, setEditionSearchResults] = useState<
    NormalizedAvailableEdition[] | null
  >(null);
  const [isSearchingEditions, setIsSearchingEditions] = useState(false);
  const [editionSearchError, setEditionSearchError] = useState<string | null>(
    null
  );

  // Citation Rebind Form State
  const [rebindVolumeInput, setRebindVolumeInput] = useState('');
  const [rebindPageInput, setRebindPageInput] = useState('');
  const [rebindNoteInput, setRebindNoteInput] = useState('');
  const [isRebindingCitation, setIsRebindingCitation] = useState(false);
  const [rebindFeedback, setRebindFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const lastReboundKeyRef = useRef<string | null>(null);

  // Page & Offset Calibration State
  const [printedPage, setPrintedPage] = useState<number | null>(null);
  const [savedOffset, setSavedOffset] = useState<number>(0);
  const [activePdfPage, setActivePdfPage] = useState<number>(1);
  const [pageJumpInput, setPageJumpInput] = useState<string>('1');
  const [isSavingOffset, setIsSavingOffset] = useState(false);
  const [offsetFeedback, setOffsetFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // High-Res Manuscript Stage Image & Highlight Boxes State
  const [isLoadingPageImage, setIsLoadingPageImage] = useState(false);
  const [pageImageUrl, setPageImageUrl] = useState<string | null>(null);
  const [pageImageError, setPageImageError] = useState<string | null>(null);
  const [highlightBoxes, setHighlightBoxes] = useState<PageHighlightBox[]>([]);
  const [pageReloadTick, setPageReloadTick] = useState(0);
  const objectUrlRef = useRef<string | null>(null);

  // Zoom & Interactive Reading Focus Ruler State
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>(100);
  const [isRulerEnabled, setIsRulerEnabled] = useState(false);
  const [rulerPosY, setRulerPosY] = useState<number | null>(null);
  const manuscriptStageRef = useRef<HTMLDivElement | null>(null);

  // Free Instant In-Book Search & Index Jump State
  const [inBookQuery, setInBookQuery] = useState('');
  const [isSearchingInBook, setIsSearchingInBook] = useState(false);
  const [inBookSearchResult, setInBookSearchResult] =
    useState<SearchInBookResponse | null>(null);
  const [inBookSearchLastQuery, setInBookSearchLastQuery] = useState('');
  const [inBookSearchError, setInBookSearchError] = useState<string | null>(
    null
  );
  const [activeInBookHighlightTerm, setActiveInBookHighlightTerm] = useState<
    string | null
  >(null);
  const inBookAbortRef = useRef<AbortController | null>(null);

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

  // Deterministic unique record_key for this citation (`${nodeId || entryName}::${origBookTitle}::${origVol}::${origPage}`)
  const citationRecordKey = useMemo(() => {
    if (!source) return '';
    return buildSourceCitationRecordKey({
      nodeId: source.alpha_id,
      entryName: source.record_name || ticketContext.familyName,
      bookTitle: parsedCitation.cleanBookTitle || source.source_book,
      volume: parsedCitation.volumeNumber ?? parsedCitation.volume,
      page: parsedCitation.pageNumber ?? parsedCitation.page,
    });
  }, [
    source,
    ticketContext.familyName,
    parsedCitation.cleanBookTitle,
    parsedCitation.volumeNumber,
    parsedCitation.volume,
    parsedCitation.pageNumber,
    parsedCitation.page,
  ]);

  // Target entry/family name passed to server `highlight` parameter for OCR auto-highlight
  const highlightEntryName = useMemo(() => {
    const recName = (source?.record_name || '').trim();
    const famName = (ticketContext.familyName || '').trim();
    if (recName && recName.length >= 2 && recName.length <= 48) {
      return recName;
    }
    if (famName && famName.length >= 2) {
      return famName;
    }
    return '';
  }, [source?.record_name, ticketContext.familyName]);

  // Revoke any active ObjectURL cleanly when unmounting
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const fetchEditionMetadata = useCallback(
    async (
      targetSource: CorroboratingAlphaEvidence,
      opts?: {
        overrideResourceId?: string | number | null;
        overrideBookTitle?: string | null;
        overrideVolume?: string | number | null;
        overrideDigId?: string | number | null;
        overridePage?: number | null;
        preservePrintedPage?: number | null;
        recordKey?: string | null;
        explicitPreview?: boolean;
        isInitialResolve?: boolean;
        signal?: AbortSignal;
      }
    ) => {
      const parsed = parseAndNormalizeSourceCitation(targetSource);
      const reqResourceId =
        opts?.overrideResourceId !== undefined
          ? opts.overrideResourceId
          : targetSource.resource_id ?? undefined;
      const reqBookTitle =
        opts?.overrideBookTitle !== undefined && opts.overrideBookTitle
          ? opts.overrideBookTitle
          : parsed.cleanBookTitle || targetSource.source_book;
      const reqVolume =
        opts?.overrideVolume !== undefined
          ? opts.overrideVolume
          : parsed.volumeNumber ?? parsed.volume;
      const reqDigId =
        opts?.overrideDigId !== undefined
          ? opts.overrideDigId
          : targetSource.dig_id ?? undefined;
      const citationPrinted =
        opts?.preservePrintedPage !== undefined
          ? opts.preservePrintedPage
          : parsed.pageNumber;
      const reqPage =
        opts?.overridePage !== undefined ? opts.overridePage : citationPrinted;

      setIsResolvingPdf(true);
      setOffsetFeedback(null);
      setPageImageError(null);
      try {
        const res = await resolveSourcePdfFromServer(
          {
            book_title: reqBookTitle,
            resource_id: reqResourceId ?? undefined,
            volume: reqVolume ?? undefined,
            dig_id: reqDigId ?? undefined,
            page: reqPage ?? undefined,
            project_title: targetSource.project_title ?? undefined,
            record_key: opts?.recordKey ?? undefined,
            explicit_preview: Boolean(opts?.explicitPreview),
          },
          opts?.signal
        );
        if (opts?.signal?.aborted) return;

        setServerPdf(res);
        const resolvedResId = res.resource_id ?? reqResourceId ?? null;
        const resolvedVol =
          res.matched_file_volume ?? res.volume ?? reqVolume ?? null;
        const resolvedDig = res.dig_id ?? reqDigId ?? null;
        const resolvedOffset =
          typeof res.saved_offset === 'number' && Number.isFinite(res.saved_offset)
            ? Math.trunc(res.saved_offset)
            : 0;

        // If backend applied a saved citation override on initial load, reflect its corrected page/title
        const overridePage =
          opts?.isInitialResolve && res.applied_override?.target_page
            ? extractNumericPage(res.applied_override.target_page)
            : null;
        const effectivePrinted =
          overridePage ?? citationPrinted ?? extractNumericPage(res.page) ?? null;

        if (opts?.isInitialResolve) {
          setOrigResolvedResourceId(resolvedResId);
          setAppliedOverride(res.applied_override ?? null);
          if (res.available_editions.length > 0) {
            setBaseAvailableEditions(res.available_editions);
          }
          if (overridePage !== null) {
            setPrintedPage(overridePage);
          }
        } else if (!opts?.explicitPreview && res.applied_override) {
          setAppliedOverride(res.applied_override);
        }

        const rawBasePrinted = effectivePrinted ?? 1;
        const calibratedPdfPage = clampPage(
          rawBasePrinted + resolvedOffset,
          res.total_pages
        );

        setActiveResourceId(resolvedResId);
        setActiveVolume(resolvedVol);
        setActiveDigId(resolvedDig);
        setSavedOffset(resolvedOffset);
        setActivePdfPage(calibratedPdfPage);
        setPageJumpInput(String(calibratedPdfPage));
        setRebindVolumeInput(
          resolvedVol !== null && resolvedVol !== '' ? String(resolvedVol) : ''
        );
        setRebindPageInput(
          effectivePrinted ? String(effectivePrinted) : String(calibratedPdfPage)
        );
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setServerPdf({
          found: false,
          has_pdf: false,
          saved_offset: 0,
          available_volumes: [],
          available_editions: [],
          applied_override: null,
          error: 'تعذر الاتصال بخادم الأرشيف الرقمي حالياً.',
        });
      } finally {
        if (!opts?.signal?.aborted) {
          setIsResolvingPdf(false);
        }
      }
    },
    []
  );

  // Resolve metadata when drawer opens or source changes
  useEffect(() => {
    if (!isOpen || !source) return;

    const currentSourceSig = `${String(source.resource_id ?? '')}::${String(
      source.source_book ?? ''
    )}::${String(source.volume ?? '')}::${String(source.page ?? '')}`;
    if (
      lastReboundKeyRef.current &&
      lastReboundKeyRef.current === currentSourceSig
    ) {
      lastReboundKeyRef.current = null;
      return;
    }

    const controller = new AbortController();

    const parsed = parseAndNormalizeSourceCitation(source);
    const initialPrinted = parsed.pageNumber ?? null;

    setServerPdf(null);
    setActiveResourceId(source.resource_id ?? null);
    setOrigResolvedResourceId(source.resource_id ?? null);
    setActiveVolume(parsed.volumeNumber ?? parsed.volume ?? null);
    setActiveDigId(source.dig_id ?? null);
    setPrintedPage(initialPrinted);
    setSavedOffset(0);
    setActivePdfPage(initialPrinted ?? 1);
    setPageJumpInput(String(initialPrinted ?? 1));
    setOffsetFeedback(null);
    setStudioMode('closed');
    setIsPreviewingAlternativeEdition(false);
    setBaseAvailableEditions([]);
    setAppliedOverride(null);
    setLiveCitationOverride(null);
    setEditionSearchQuery('');
    setEditionSearchResults(null);
    setEditionSearchError(null);
    setInBookQuery('');
    setInBookSearchResult(null);
    setInBookSearchLastQuery('');
    setInBookSearchError(null);
    setActiveInBookHighlightTerm(null);
    setRebindVolumeInput(
      parsed.volumeNumber
        ? String(parsed.volumeNumber)
        : parsed.volume
        ? String(parsed.volume)
        : ''
    );
    setRebindPageInput(initialPrinted ? String(initialPrinted) : '');
    setRebindNoteInput('');
    setRebindFeedback(null);
    setZoomLevel(100);
    setIsRulerEnabled(false);
    setRulerPosY(null);
    setHighlightBoxes([]);
    setPageImageError(null);
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setPageImageUrl(null);
    setLinkFeedback(null);
    setShowS3LinkerForm(false);
    setS3UrlInput(fallbackResolvedDoc.baseUrl || '');
    setS3TargetVolume(
      parsed.volumeNumber ? String(parsed.volumeNumber) : ''
    );
    setS3NotesInput(fallbackResolvedDoc.matchedLinkRecord?.notes || '');

    void fetchEditionMetadata(source, {
      overrideDigId: source.dig_id ?? undefined,
      preservePrintedPage: initialPrinted,
      recordKey: citationRecordKey,
      isInitialResolve: true,
      signal: controller.signal,
    });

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
    source?.dig_id,
    source?.project_title,
  ]);

  // Debounced live catalog search (`GET /api/v1/juthori/sources-registry/editions-and-candidates`)
  useEffect(() => {
    if (!isOpen || studioMode === 'closed') return;
    const trimmed = editionSearchQuery.trim();
    if (!trimmed) {
      setEditionSearchResults(null);
      setEditionSearchError(null);
      setIsSearchingEditions(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingEditions(true);
    setEditionSearchError(null);

    const timer = setTimeout(() => {
      void searchEditionCandidatesFromServer(
        {
          q: trimmed,
          current_resource_id: activeResourceId,
          limit: 20,
        },
        controller.signal
      )
        .then((res) => {
          if (controller.signal.aborted) return;
          if (res.ok) {
            setEditionSearchResults(res.editions);
            setEditionSearchError(null);
          } else {
            setEditionSearchResults([]);
            setEditionSearchError(res.error || 'تعذر البحث في الكتالوج.');
          }
        })
        .catch((err) => {
          if ((err as Error)?.name === 'AbortError') return;
          setEditionSearchError('تعذر الاتصال بخادم البحث.');
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsSearchingEditions(false);
          }
        });
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, studioMode, editionSearchQuery, activeResourceId]);

  const hasDigitizedLens = Boolean(
    serverPdf?.has_pdf &&
      (activeResourceId !== null || activeDigId !== null)
  );

  const effectiveHighlightTerm = useMemo(() => {
    if (activeInBookHighlightTerm && activeInBookHighlightTerm.trim().length >= 2) {
      return activeInBookHighlightTerm.trim();
    }
    return highlightEntryName;
  }, [activeInBookHighlightTerm, highlightEntryName]);

  // Fetch High-Res Page Image (`thumb=0`) + `X-Highlight-Boxes` whenever page / edition / volume / search highlight changes
  useEffect(() => {
    if (!isOpen || !hasDigitizedLens || isResolvingPdf) return;
    const controller = new AbortController();
    setIsLoadingPageImage(true);
    setPageImageError(null);

    void fetchSourcePageImageWithHighlights(
      {
        resource_id: activeResourceId,
        volume: activeVolume,
        dig_id: activeDigId,
        page: activePdfPage,
        highlight: effectiveHighlightTerm || undefined,
      },
      controller.signal
    )
      .then((res) => {
        if (controller.signal.aborted) {
          if (res.objectUrl) URL.revokeObjectURL(res.objectUrl);
          return;
        }
        if (res.ok && res.objectUrl) {
          if (objectUrlRef.current) {
            URL.revokeObjectURL(objectUrlRef.current);
          }
          objectUrlRef.current = res.objectUrl;
          setPageImageUrl(res.objectUrl);
          setHighlightBoxes(res.highlightBoxes);
          setPageImageError(null);
        } else {
          setHighlightBoxes([]);
          setPageImageError(
            res.error || `تعذر تحميل صورة الصفحة ${activePdfPage}.`
          );
        }
      })
      .catch((err) => {
        if ((err as Error)?.name === 'AbortError') return;
        setHighlightBoxes([]);
        setPageImageError(`تعذر تحميل صورة الصفحة ${activePdfPage}.`);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingPageImage(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [
    isOpen,
    hasDigitizedLens,
    isResolvingPdf,
    activeResourceId,
    activeVolume,
    activeDigId,
    activePdfPage,
    effectiveHighlightTerm,
    pageReloadTick,
  ]);

  const totalPages = serverPdf?.total_pages ?? null;

  const navigateToPdfPage = useCallback(
    (targetPage: number) => {
      const clamped = clampPage(targetPage, totalPages);
      setActivePdfPage(clamped);
      setPageJumpInput(String(clamped));
      setOffsetFeedback(null);
    },
    [totalPages]
  );

  // RTL Keyboard Arrow Support (ArrowLeft = Next Page, ArrowRight = Previous Page)
  useEffect(() => {
    if (!isOpen || !hasDigitizedLens) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateToPdfPage(activePdfPage + 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateToPdfPage(activePdfPage - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, hasDigitizedLens, activePdfPage, navigateToPdfPage]);

  // Compute ±4 Visual Filmstrip Carousel window (9 consecutive pages centered around activePdfPage)
  const filmstripPages = useMemo(() => {
    if (!hasDigitizedLens) return [];
    const maxP = totalPages && totalPages > 0 ? totalPages : activePdfPage + 4;
    let start = Math.max(1, activePdfPage - 4);
    let end = Math.min(maxP, start + 8);
    if (end - start < 8) {
      start = Math.max(1, end - 8);
    }
    const pages: number[] = [];
    for (let p = start; p <= end; p += 1) {
      pages.push(p);
    }
    return pages;
  }, [hasDigitizedLens, activePdfPage, totalPages]);

  const highlightTokens = useMemo(
    () => buildHighlightTokens(ticketContext),
    [
      ticketContext.familyName,
      ticketContext.branchName,
      ticketContext.motherTribe,
      ticketContext.locationLabel,
    ]
  );

  // Merge available editions (preserve original candidate list while previewing another book)
  const mergedAvailableEditions = useMemo<NormalizedAvailableEdition[]>(() => {
    const serverList = serverPdf?.available_editions || [];
    const combined =
      isPreviewingAlternativeEdition && baseAvailableEditions.length > 0
        ? [...baseAvailableEditions, ...serverList]
        : serverList.length > 0
        ? serverList
        : baseAvailableEditions;
    const seen = new Set<string>();
    const deduped: NormalizedAvailableEdition[] = [];
    for (const ed of combined) {
      const k = String(ed.resource_id);
      if (!seen.has(k)) {
        seen.add(k);
        deduped.push(ed);
      }
    }
    return deduped;
  }, [
    serverPdf?.available_editions,
    baseAvailableEditions,
    isPreviewingAlternativeEdition,
  ]);

  if (!isOpen || !source) return null;

  const displayBookTitle =
    liveCitationOverride?.bookTitle ||
    serverPdf?.clean_book_title ||
    parsedCitation.cleanBookTitle;
  const displayVolumeLabel =
    serverPdf?.matched_file_label ||
    (liveCitationOverride?.volume
      ? `المجلد ${liveCitationOverride.volume}`
      : activeVolume !== null && activeVolume !== ''
      ? `المجلد ${String(activeVolume)}`
      : parsedCitation.volume
      ? `المجلد ${parsedCitation.volume}`
      : null);

  const citedPrintedPage =
    liveCitationOverride?.page ?? printedPage ?? parsedCitation.pageNumber;
  const currentOffsetDelta =
    citedPrintedPage !== null ? activePdfPage - citedPrintedPage : 0;
  const hasUnsavedOffsetCalibration = Boolean(
    hasDigitizedLens &&
      !isPreviewingAlternativeEdition &&
      activeResourceId !== null &&
      citedPrintedPage !== null &&
      currentOffsetDelta !== savedOffset
  );
  const isAlreadyCalibratedAtCurrent = Boolean(
    hasDigitizedLens &&
      !isPreviewingAlternativeEdition &&
      savedOffset !== 0 &&
      (citedPrintedPage === null || currentOffsetDelta === savedOffset)
  );

  const availableVolumes: NormalizedAvailableVolume[] =
    serverPdf?.available_volumes || [];

  const hasMultipleMatchingEditions = mergedAvailableEditions.length > 1;

  const hasSwitchedEdition = Boolean(
    activeResourceId !== null &&
      (isPreviewingAlternativeEdition ||
        (origResolvedResourceId !== null &&
          String(activeResourceId) !== String(origResolvedResourceId)))
  );

  const displayedEditionCards =
    editionSearchQuery.trim() && editionSearchResults !== null
      ? editionSearchResults
      : hasMultipleMatchingEditions
      ? mergedAvailableEditions
      : [];

  const showRebindFormSection =
    studioMode === 'rebind' ||
    (studioMode === 'editions' && isPreviewingAlternativeEdition);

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

  const handleJumpToPageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTarget = extractNumericPage(pageJumpInput);
    if (!parsedTarget) return;
    navigateToPdfPage(parsedTarget);
  };

  const handleReturnToCitationPage = () => {
    if (!citedPrintedPage) return;
    const calibratedTarget = clampPage(
      citedPrintedPage + savedOffset,
      totalPages
    );
    if (activePdfPage === calibratedTarget && savedOffset !== 0) {
      navigateToPdfPage(clampPage(citedPrintedPage, totalPages));
    } else {
      navigateToPdfPage(calibratedTarget);
    }
  };

  const handlePreviewEdition = (ed: NormalizedAvailableEdition) => {
    const isDifferentFromOriginal =
      origResolvedResourceId === null ||
      String(ed.resource_id) !== String(origResolvedResourceId);
    setIsPreviewingAlternativeEdition(isDifferentFromOriginal);
    setRebindFeedback(null);
    void fetchEditionMetadata(source, {
      overrideResourceId: ed.resource_id,
      overrideBookTitle: ed.title,
      overrideVolume: activeVolume ?? undefined,
      overrideDigId: undefined,
      overridePage: citedPrintedPage ?? 1,
      preservePrintedPage: citedPrintedPage,
      recordKey: citationRecordKey,
      explicitPreview: true,
    });
  };

  const handleRevertFromPreview = () => {
    setIsPreviewingAlternativeEdition(false);
    setRebindFeedback(null);
    void fetchEditionMetadata(source, {
      overrideResourceId: origResolvedResourceId ?? source.resource_id ?? undefined,
      overrideBookTitle: parsedCitation.cleanBookTitle || source.source_book,
      overrideVolume: parsedCitation.volumeNumber ?? parsedCitation.volume,
      overrideDigId: undefined,
      overridePage: parsedCitation.pageNumber ?? 1,
      preservePrintedPage: parsedCitation.pageNumber ?? null,
      recordKey: citationRecordKey,
      explicitPreview: false,
      isInitialResolve: true,
    });
  };

  const handleSwitchVolume = (volItem: NormalizedAvailableVolume) => {
    const cleanVol = extractNumericVolume(volItem.volume) ?? volItem.volume;
    setRebindFeedback(null);
    setInBookSearchResult(null);
    setInBookSearchError(null);
    setActiveInBookHighlightTerm(null);
    void fetchEditionMetadata(source, {
      overrideResourceId: activeResourceId ?? undefined,
      overrideBookTitle: displayBookTitle,
      overrideVolume: cleanVol,
      overrideDigId: volItem.dig_id ?? undefined,
      overridePage: citedPrintedPage ?? 1,
      preservePrintedPage: citedPrintedPage,
      recordKey: citationRecordKey,
      explicitPreview: isPreviewingAlternativeEdition,
    });
  };

  const handleInBookSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = inBookQuery.trim();
    if (q.length < 2) {
      setInBookSearchError('يرجى إدخال كلمتين أو حرفين على الأقل للبحث داخل المجلد.');
      return;
    }
    if (inBookAbortRef.current) {
      inBookAbortRef.current.abort();
    }
    const controller = new AbortController();
    inBookAbortRef.current = controller;

    setIsSearchingInBook(true);
    setInBookSearchError(null);
    setInBookSearchLastQuery(q);

    const res = await searchInBookFromServer(
      {
        resource_id: activeResourceId,
        volume: activeVolume,
        dig_id: activeDigId,
        q,
      },
      controller.signal
    );

    if (controller.signal.aborted) return;
    setIsSearchingInBook(false);

    if (!res.ok) {
      setInBookSearchResult(null);
      setInBookSearchError(res.error || 'تعذر تنفيذ البحث داخل هذا المجلد.');
      return;
    }
    setInBookSearchResult(res);
  };

  const handleSelectInBookHit = (hit: InBookSearchHit) => {
    const term = inBookSearchLastQuery.trim() || inBookQuery.trim();
    if (term) {
      setActiveInBookHighlightTerm(term);
    }
    navigateToPdfPage(hit.page);
  };

  const handleToggleStudio = (target: 'editions' | 'rebind') => {
    setRebindFeedback(null);
    setStudioMode((prev) => {
      if (prev === target) return 'closed';
      if (target === 'rebind') {
        setRebindVolumeInput(
          activeVolume !== null && activeVolume !== ''
            ? String(activeVolume)
            : parsedCitation.volume || ''
        );
        setRebindPageInput(
          String(activePdfPage || citedPrintedPage || 1)
        );
      }
      return target;
    });
  };

  const handleRebindCitation = async (
    scope: 'single_citation' | 'book_default'
  ) => {
    if (activeResourceId === null) {
      setRebindFeedback({
        type: 'err',
        text: 'يرجى اختيار طبعة مرقمنة أولاً قبل حفظ التصحيح.',
      });
      return;
    }

    const parsedTargetVol = rebindVolumeInput.trim() || activeVolume || undefined;
    const parsedTargetPage =
      extractNumericPage(rebindPageInput) ?? activePdfPage ?? citedPrintedPage;
    const targetBookTitle =
      serverPdf?.clean_book_title || displayBookTitle;

    setIsRebindingCitation(true);
    setRebindFeedback(null);
    try {
      const res = await rebindSourceCitationOnServer({
        scope,
        target_resource_id: activeResourceId,
        target_book_title: targetBookTitle,
        target_dig_id: activeDigId,
        target_volume: parsedTargetVol ?? null,
        target_page: parsedTargetPage ?? null,
        record_key: citationRecordKey,
        node_id: source.alpha_id ?? null,
        orig_resource_id: origResolvedResourceId ?? source.resource_id ?? null,
        orig_book_title: parsedCitation.cleanBookTitle || source.source_book,
        note: rebindNoteInput.trim() || null,
      });

      if (!res.ok) {
        setRebindFeedback({
          type: 'err',
          text: res.error || 'تعذر حفظ تصحيح التوثيق على السيرفر.',
        });
        return;
      }

      setAppliedOverride(res.applied_override ?? null);
      setIsPreviewingAlternativeEdition(false);
      setOrigResolvedResourceId(activeResourceId);

      const newVolStr =
        parsedTargetVol !== undefined && parsedTargetVol !== null
          ? String(parsedTargetVol)
          : undefined;
      if (parsedTargetPage) {
        setPrintedPage(parsedTargetPage);
      }
      setLiveCitationOverride({
        bookTitle: targetBookTitle,
        volume: newVolStr,
        page: parsedTargetPage ?? undefined,
        resource_id: activeResourceId,
      });

      const nextSig = `${String(activeResourceId)}::${targetBookTitle}::${String(
        newVolStr ?? source.volume ?? ''
      )}::${String(parsedTargetPage ?? source.page ?? '')}`;
      lastReboundKeyRef.current = nextSig;

      onCitationRebound?.({
        scope,
        target_resource_id: activeResourceId,
        target_book_title: targetBookTitle,
        target_dig_id: activeDigId,
        target_volume: parsedTargetVol ?? null,
        target_page: parsedTargetPage ?? null,
        note: rebindNoteInput.trim() || null,
      });

      setRebindFeedback({
        type: 'ok',
        text:
          scope === 'book_default'
            ? `تم اعتماد «${targetBookTitle}» كطبعة افتراضية لجميع سجلات هذا الكتاب في قاعدة البيانات ✓`
            : `تم حفظ التصحيح لهذه الإحالة فقط (${targetBookTitle}${
                newVolStr ? ` · ج ${newVolStr}` : ''
              }${parsedTargetPage ? ` · ص ${parsedTargetPage}` : ''}) ✓`,
      });
    } finally {
      setIsRebindingCitation(false);
    }
  };

  const handleSaveOffsetCalibration = async () => {
    if (activeResourceId === null || citedPrintedPage === null) return;
    setIsSavingOffset(true);
    setOffsetFeedback(null);
    try {
      const res = await saveSourcePageOffset({
        resource_id: activeResourceId,
        volume: activeVolume,
        dig_id: activeDigId,
        offset: currentOffsetDelta,
      });
      if (res.ok) {
        const persisted = res.saved_offset ?? currentOffsetDelta;
        setSavedOffset(persisted);
        setOffsetFeedback({
          type: 'ok',
          text: `تم تثبيت معايرة هذه الطبعة/المجلد بنجاح (${
            persisted > 0 ? `+${persisted}` : String(persisted)
          } ص).`,
        });
      } else {
        setOffsetFeedback({
          type: 'err',
          text: res.error || 'تعذر حفظ معايرة الترقيم حالياً.',
        });
      }
    } finally {
      setIsSavingOffset(false);
    }
  };

  const handleManuscriptMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isRulerEnabled || !manuscriptStageRef.current) return;
    const rect = manuscriptStageRef.current.getBoundingClientRect();
    const y = e.clientY - rect.top;
    if (y >= 0 && y <= rect.height) {
      setRulerPosY(y);
    }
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

  // Collapsible Edition & Citation Studio Panel (Strict Progressive Disclosure — Zero Clutter)
  const renderCollapsibleStudio = () => {
    if (studioMode === 'closed') return null;
    if (studioMode === 'editions' && !hasMultipleMatchingEditions) return null;

    const showCatalogManualSearchResults =
      Boolean(editionSearchQuery.trim()) && editionSearchResults !== null;

    return (
      <div
        data-testid="collapsible-edition-citation-studio"
        className="rounded-xl bg-[#FCF9F2] border border-[#C9B38C] p-4 space-y-4 shadow-xs"
      >
        {/* Studio Sub-Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DAC6] pb-2.5">
          {hasMultipleMatchingEditions ? (
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#EFE7D8] border border-[#D8C7B2]">
              <button
                type="button"
                onClick={() => setStudioMode('editions')}
                className={`px-3 py-1 rounded-md text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                  studioMode === 'editions'
                    ? 'bg-[#FAF7F2] text-[#1F1F1C] shadow-xs'
                    : 'text-[#1F1F1C]/65 hover:text-[#1F1F1C]'
                }`}
              >
                طبعات/نسخ متطابقة ({mergedAvailableEditions.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setRebindVolumeInput(
                    activeVolume !== null && activeVolume !== ''
                      ? String(activeVolume)
                      : parsedCitation.volume || ''
                  );
                  setRebindPageInput(
                    String(activePdfPage || citedPrintedPage || 1)
                  );
                  setStudioMode('rebind');
                }}
                className={`px-3 py-1 rounded-md text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                  studioMode === 'rebind'
                    ? 'bg-[#FAF7F2] text-[#1F1F1C] shadow-xs'
                    : 'text-[#1F1F1C]/65 hover:text-[#1F1F1C]'
                }`}
              >
                تصحيح التوثيق
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1F1F1C]">
              <Pencil className="w-3.5 h-3.5 text-[#9A6B2F]" />
              <span>تصحيح التوثيق المباشر</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setStudioMode('closed')}
            aria-label="إغلاق لوحة التصحيح"
            className="p-1.5 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C]/75 cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* PART 1: Matching Editions Switcher (Rendered ONLY when available_editions.length > 1 and user explicitly clicked it) */}
        {studioMode === 'editions' && hasMultipleMatchingEditions && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2 max-h-[260px] overflow-y-auto pl-0.5">
              {mergedAvailableEditions.map((ed) => {
                const isCurrentInLens =
                  activeResourceId !== null &&
                  String(ed.resource_id) === String(activeResourceId);

                return (
                  <div
                    key={String(ed.resource_id)}
                    data-testid={`edition-candidate-${String(ed.resource_id)}`}
                    className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 transition-colors ${
                      isCurrentInLens
                        ? 'bg-[#FAF5E8] border-[#B4843F] ring-1 ring-[#D4AF37]/25'
                        : 'bg-[#FAF7F2] border-[#E2D6C3] hover:border-[#B4843F]/65'
                    }`}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-[#1F1F1C] leading-snug">
                          {ed.title}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold whitespace-nowrap ${
                            ed.is_exact_same_title
                              ? 'bg-[#EDF5F0] text-[#2E5239] border border-[#2E5239]/25'
                              : 'bg-[#EFE8DB] text-[#7A6238] border border-[#D8C7B2]'
                          }`}
                        >
                          {ed.is_exact_same_title ? 'نفس العنوان' : 'نسخة متطابقة'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#1F1F1C]/65">
                        {ed.author && (
                          <>
                            <span className="truncate max-w-[180px]">
                              {ed.author}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className="font-mono tabular-nums font-bold text-[#1F1F1C]/80">
                          {ed.volumes_count} مجلد
                        </span>
                        {ed.total_pages_first_vol && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {ed.total_pages_first_vol} ص (م1)
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#9A6B2F]">
                          #{ed.short_id}
                        </span>
                        {ed.sample_file_name && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className="font-mono text-[10px] truncate max-w-[180px]"
                              title={ed.sample_file_name}
                            >
                              {ed.sample_file_name}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isCurrentInLens ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EDF5F0] border border-[#2E5239]/30 text-[#2E5239] text-[11px] font-extrabold whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {isPreviewingAlternativeEdition
                              ? 'قيد المعاينة'
                              : 'قيد العرض'}
                          </span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePreviewEdition(ed)}
                          className="px-3 py-1.5 rounded-lg bg-[#FAF5E8] hover:bg-[#9A6B2F] text-[#8C5E1A] hover:text-[#FAF7F2] border border-[#B4843F]/60 text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>معاينة بالعدسة</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PART 2: Direct Citation Rebind & Correction Form (Zero unsolicited candidate lists!) */}
        {showRebindFormSection && (
          <div
            data-testid="live-citation-rebind-section"
            className={`space-y-3 ${
              studioMode === 'editions'
                ? 'pt-3 border-t border-[#E5DAC6]'
                : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h5 className="text-xs font-extrabold text-[#1F1F1C]">
                  تعديل بيانات التوثيق لهذه الإحالة
                </h5>
                <p className="text-[11px] text-[#1F1F1C]/65">
                  المصدر المحدد حالياً:{' '}
                  <strong className="text-[#1F1F1C]">{displayBookTitle}</strong>
                  {activeResourceId !== null && (
                    <span className="font-mono tabular-nums text-[#9A6B2F] mr-1">
                      (#{String(activeResourceId)})
                    </span>
                  )}
                </p>
              </div>

              {isPreviewingAlternativeEdition && (
                <button
                  type="button"
                  onClick={handleRevertFromPreview}
                  className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[11px] font-bold text-[#1F1F1C] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3 text-[#9A6B2F]" />
                  <span>إلغاء المعاينة والعودة للأصل</span>
                </button>
              )}
            </div>

            {/* Optional manual replacement search — ONLY renders results when researcher actively types */}
            {studioMode === 'rebind' && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#1F1F1C]/45 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    data-testid="edition-candidates-search-input"
                    value={editionSearchQuery}
                    onChange={(e) => setEditionSearchQuery(e.target.value)}
                    placeholder="استبدال المصدر بكتاب آخر من الكتالوج (اختياري — اكتب اسم الكتاب للبحث)..."
                    className="w-full rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] pr-9 pl-8 py-1.5 text-xs text-[#1F1F1C] placeholder:text-[#1F1F1C]/45 focus:outline-none focus:border-[#9A6B2F]"
                  />
                  {isSearchingEditions ? (
                    <Loader2 className="w-3.5 h-3.5 text-[#9A6B2F] animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
                  ) : (
                    editionSearchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditionSearchQuery('');
                          setEditionSearchResults(null);
                        }}
                        aria-label="مسح البحث"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#1F1F1C]/50 hover:text-[#1F1F1C] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )
                  )}
                </div>

                {editionSearchError && (
                  <div className="text-xs text-[#A84327] bg-[#FDF1EE] border border-[#D97757]/35 rounded-lg px-3 py-1.5">
                    {editionSearchError}
                  </div>
                )}

                {showCatalogManualSearchResults && (
                  displayedEditionCards.length > 0 ? (
                    <div className="grid grid-cols-1 gap-1.5 max-h-[200px] overflow-y-auto pl-0.5">
                      {displayedEditionCards.map((ed) => {
                        const isCurrentInLens =
                          activeResourceId !== null &&
                          String(ed.resource_id) === String(activeResourceId);
                        return (
                          <div
                            key={String(ed.resource_id)}
                            data-testid={`edition-candidate-${String(ed.resource_id)}`}
                            className={`rounded-lg border px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${
                              isCurrentInLens
                                ? 'bg-[#FAF5E8] border-[#B4843F]'
                                : 'bg-[#FAF7F2] border-[#E2D6C3]'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-extrabold text-[#1F1F1C] truncate">
                                {ed.title}
                              </div>
                              <div className="text-[11px] text-[#1F1F1C]/60 flex flex-wrap items-center gap-1.5">
                                {ed.author && <span>{ed.author}</span>}
                                {ed.author && <span aria-hidden="true">·</span>}
                                <span className="font-mono tabular-nums">
                                  {ed.volumes_count} مجلد
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums text-[#9A6B2F]">
                                  #{ed.short_id}
                                </span>
                              </div>
                            </div>
                            {isCurrentInLens ? (
                              <span className="text-[11px] font-extrabold text-[#2E5239]">
                                قيد العرض ✓
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handlePreviewEdition(ed)}
                                className="px-2.5 py-1 rounded-lg bg-[#FAF5E8] hover:bg-[#9A6B2F] text-[#8C5E1A] hover:text-[#FAF7F2] border border-[#B4843F]/55 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                              >
                                <Eye className="w-3 h-3" />
                                <span>معاينة بالعدسة</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#1F1F1C]/60 bg-[#FAF7F2] border border-[#E5DAC6] rounded-lg px-3 py-2 text-center">
                      لم تُعثر على نتائج مطابقة لـ «{editionSearchQuery.trim()}».
                    </div>
                  )
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-3 space-y-1">
                <label
                  htmlFor="rebind-volume-input"
                  className="text-[11px] font-bold text-[#1F1F1C]/75 block"
                >
                  الجزء الموثق
                </label>
                <input
                  id="rebind-volume-input"
                  type="text"
                  value={rebindVolumeInput}
                  onChange={(e) => setRebindVolumeInput(e.target.value)}
                  placeholder="مثال: 2"
                  className="w-full rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] px-2.5 py-1.5 text-xs font-mono tabular-nums font-bold text-center text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                />
              </div>

              <div className="sm:col-span-4 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <label
                    htmlFor="rebind-page-input"
                    className="text-[11px] font-bold text-[#1F1F1C]/75"
                  >
                    الصفحة الموثقة
                  </label>
                  {hasDigitizedLens && (
                    <button
                      type="button"
                      onClick={() => setRebindPageInput(String(activePdfPage))}
                      className="text-[10px] font-extrabold text-[#9A6B2F] hover:underline cursor-pointer"
                    >
                      استخدام ص {activePdfPage}
                    </button>
                  )}
                </div>
                <input
                  id="rebind-page-input"
                  type="number"
                  min={1}
                  value={rebindPageInput}
                  onChange={(e) => setRebindPageInput(e.target.value)}
                  placeholder="مثال: 463"
                  className="w-full rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] px-2.5 py-1.5 text-xs font-mono tabular-nums font-bold text-center text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                />
              </div>

              <div className="sm:col-span-5 space-y-1">
                <label
                  htmlFor="rebind-note-input"
                  className="text-[11px] font-bold text-[#1F1F1C]/75 block"
                >
                  ملاحظة قصيرة (اختياري)
                </label>
                <input
                  id="rebind-note-input"
                  type="text"
                  value={rebindNoteInput}
                  onChange={(e) => setRebindNoteInput(e.target.value)}
                  placeholder="مثال: خطأ مطبعي بالترقيم القديم"
                  className="w-full rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] px-2.5 py-1.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                data-testid="rebind-single-citation-btn"
                disabled={isRebindingCitation || activeResourceId === null}
                onClick={() => void handleRebindCitation('single_citation')}
                className="px-3.5 py-2 rounded-xl bg-[#2E5239] hover:bg-[#23402C] text-[#FAF7F2] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55 whitespace-nowrap shadow-xs"
              >
                {isRebindingCitation ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>حفظ التصحيح لهذه الإحالة فقط</span>
              </button>

              {hasSwitchedEdition && (
                <button
                  type="button"
                  data-testid="rebind-book-default-btn"
                  disabled={isRebindingCitation || activeResourceId === null}
                  onClick={() => void handleRebindCitation('book_default')}
                  className="px-3.5 py-2 rounded-xl bg-[#9A6B2F] hover:bg-[#825824] text-[#FAF7F2] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55 whitespace-nowrap shadow-xs"
                >
                  {isRebindingCitation ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Zap className="w-3.5 h-3.5" />
                  )}
                  <span>اعتماد هذه الطبعة كافتراضي لكل سجلات هذا الكتاب</span>
                </button>
              )}
            </div>

            {rebindFeedback && (
              <div
                data-testid="rebind-feedback-banner"
                className={`rounded-xl px-3.5 py-2 text-xs font-bold border ${
                  rebindFeedback.type === 'ok'
                    ? 'bg-[#EDF5F0] border-[#2E5239]/30 text-[#2E5239]'
                    : 'bg-[#FDF1EE] border-[#D97757]/40 text-[#A84327]'
                }`}
              >
                {rebindFeedback.text}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex justify-end bg-[#1F1F1C]/35 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        data-testid="research-source-inspector-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl h-full bg-[#FAF7F2] border-r border-[#D8C7B2] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Drawer Header — Archival Curatorial Style */}
        <header className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#F5F1E8] border-b border-[#D8C7B2] flex items-start justify-between gap-3 sm:gap-4 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#1F1F1C]/70">
              <span className="font-bold text-[#9A6B2F]">
                عدسة جذوري لتحقيق المصادر · المصدر {sourceIndex + 1}
              </span>
              <span aria-hidden="true">·</span>
              {isResolvingPdf ? (
                <span className="inline-flex items-center gap-1 text-[#D97757] font-bold">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>جارٍ مطابقة الطبعة والمجلد...</span>
                </span>
              ) : hasDigitizedLens ? (
                <span className="font-bold text-[#2E5239]">
                  نسخة مصوّرة موثّقة متاحة ✓
                </span>
              ) : (
                <span>نص مفهرس</span>
              )}
              {(displayVolumeLabel || citedPrintedPage) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-bold text-[#D97757]">
                    {[
                      displayVolumeLabel,
                      citedPrintedPage ? `ص التوثيق ${citedPrintedPage}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </>
              )}
            </div>

            <h3 className="text-lg font-extrabold font-display text-[#1F1F1C] leading-snug">
              {displayBookTitle}
            </h3>

            {(serverPdf?.author || activeResourceId !== null) && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#1F1F1C]/70">
                {serverPdf?.author && (
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-[#9A6B2F]" />
                    <span>المؤلف: {serverPdf.author}</span>
                  </span>
                )}
                {activeResourceId !== null && (
                  <>
                    {serverPdf?.author && <span aria-hidden="true">·</span>}
                    <span className="font-mono tabular-nums text-[11px] text-[#1F1F1C]/55">
                      رقم الطبعة #{String(activeResourceId)}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق عدسة تحقيق المصدر"
            className="p-2 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-5 sm:space-y-6">
          {/* SECTION (A): Instant Highlighted Extract */}
          <section className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C7B2] pb-2.5">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#D97757]" />
                <h4 className="text-sm font-extrabold font-display text-[#1F1F1C]">
                  أ. المقتطف المرجعي المظلّل تلقائياً
                </h4>
              </div>
              <span className="text-[11px] text-[#1F1F1C]/65">
                تظليل تلقائي لاسم العائلة والفخذ والقبيلة والموطن
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E8DED2] p-2.5">
                <span className="text-[11px] text-[#1F1F1C]/60 block">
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
                <span className="text-[11px] text-[#1F1F1C]/60 block">
                  المجلد وصفحة التوثيق
                </span>
                <span className="font-bold text-[#D97757] font-mono tabular-nums">
                  {[
                    displayVolumeLabel || '',
                    citedPrintedPage ? `ص ${citedPrintedPage}` : 'غير محددة',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E8DED2] p-2.5">
                <span className="text-[11px] text-[#1F1F1C]/60 block">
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

          {/* SECTION (B): EDITION-AWARE MANUSCRIPT LENS */}
          <section
            data-testid="juthori-manuscript-lens"
            className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-5 space-y-4"
          >
            {/* Section Title Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8C7B2] pb-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#FAF5E8] border border-[#B4843F]/45 flex items-center justify-center text-[#9A6B2F] shrink-0">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="text-base font-extrabold font-display text-[#1F1F1C]">
                    ب. عدسة تحقيق المصدر الأصلي
                  </h4>
                  <p className="text-[11px] text-[#1F1F1C]/65">
                    عرض مباشر عالي النقاء لصفحات الطبعة المعتمدة مع معايرة الترقيم والتحديد البصري
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isAlreadyCalibratedAtCurrent && (
                  <span
                    data-testid="edition-calibrated-badge"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EDF5F0] border border-[#2E5239]/30 text-[#2E5239] text-[11px] font-extrabold whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      مُعاير لهذه الطبعة ({savedOffset > 0 ? '+' : ''}
                      {savedOffset} ص)
                    </span>
                  </span>
                )}
                {!isResolvingPdf && (
                  <button
                    type="button"
                    onClick={() =>
                      void fetchEditionMetadata(source, {
                        overrideResourceId: activeResourceId ?? undefined,
                        overrideVolume: activeVolume ?? undefined,
                        overrideDigId: activeDigId ?? undefined,
                        overridePage: citedPrintedPage ?? activePdfPage,
                        preservePrintedPage: citedPrintedPage,
                        recordKey: citationRecordKey,
                        explicitPreview: isPreviewingAlternativeEdition,
                      })
                    }
                    className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#9A6B2F]" />
                    <span>تحديث العدسة</span>
                  </button>
                )}
              </div>
            </div>

            {/* 1. Resolving Edition Metadata Loading State */}
            {isResolvingPdf ? (
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] py-12 px-6 flex flex-col items-center justify-center gap-3 text-center">
                <div className="w-12 h-12 rounded-full bg-[#FAF5E8] border border-[#B4843F]/50 flex items-center justify-center">
                  <Loader2 className="w-5 h-5 text-[#9A6B2F] animate-spin" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-extrabold font-display text-[#1F1F1C]">
                    جارٍ استدعاء الطبعة المعتمدة ومجلدات المصدر...
                  </p>
                  <p className="text-xs text-[#1F1F1C]/65">
                    «{displayBookTitle}»
                    {citedPrintedPage ? ` · ص ${citedPrintedPage}` : ''}
                  </p>
                </div>
              </div>
            ) : hasDigitizedLens ? (
              <div className="space-y-4">
                {/* 2. DEDICATED EDITION & VOLUMES STRIP (Zero Clutter + Quiet Progressive Disclosure Triggers) */}
                <div
                  data-testid="lens-edition-volume-bar"
                  className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-3"
                >
                  {/* Quiet Edition Info Row + 2 Refined Progressive Disclosure Triggers */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-[11px] font-extrabold text-[#9A6B2F] whitespace-nowrap">
                        الطبعة المعتمدة:
                      </span>
                      <span className="text-xs font-extrabold text-[#1F1F1C] truncate max-w-[260px] sm:max-w-xs">
                        {serverPdf?.matched_file_label ||
                          serverPdf?.clean_book_title ||
                          displayBookTitle}
                      </span>

                      {appliedOverride && !isPreviewingAlternativeEdition && (
                        <span
                          data-testid="citation-corrected-badge"
                          title={
                            appliedOverride.note ||
                            'تم تصحيح وتثبيت توثيق هذه الإحالة'
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EDF5F0] border border-[#2E5239]/30 text-[#2E5239] text-[10px] font-extrabold whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>توثيق مُصحّح</span>
                        </span>
                      )}

                      {isPreviewingAlternativeEdition && (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-400/70 text-amber-900 text-[10px] font-extrabold whitespace-nowrap">
                          <Eye className="w-3 h-3" />
                          <span>معاينة مؤقتة</span>
                        </span>
                      )}

                      {/* Trigger A: Shown ONLY when available_editions.length > 1 (true duplicate editions >=88%) */}
                      {hasMultipleMatchingEditions && (
                        <button
                          type="button"
                          data-testid="toggle-editions-studio-btn"
                          aria-expanded={studioMode === 'editions'}
                          onClick={() => handleToggleStudio('editions')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 border cursor-pointer transition-colors whitespace-nowrap ${
                            studioMode === 'editions'
                              ? 'bg-[#9A6B2F] text-[#FAF7F2] border-[#9A6B2F]'
                              : 'bg-amber-50 hover:bg-amber-100/80 border-amber-400/70 text-amber-900'
                          }`}
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>
                            طبعات/نسخ متطابقة ({mergedAvailableEditions.length})
                          </span>
                          <ChevronDown
                            className={`w-3 h-3 transition-transform duration-150 ${
                              studioMode === 'editions' ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      )}

                      {/* Trigger B: Subtle, low-key secondary citation correction link */}
                      <button
                        type="button"
                        data-testid="toggle-rebind-studio-btn"
                        aria-expanded={studioMode === 'rebind'}
                        onClick={() => handleToggleStudio('rebind')}
                        className={`px-1.5 py-0.5 rounded text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                          studioMode === 'rebind'
                            ? 'font-bold text-[#2E5239] bg-[#EDF5F0]'
                            : 'font-medium text-[#1F1F1C]/45 hover:text-[#8C5E1A] hover:underline'
                        }`}
                      >
                        <Pencil className="w-3 h-3" />
                        <span>تصحيح التوثيق</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#1F1F1C]/65 font-mono tabular-nums">
                      {serverPdf?.matched_file_name && (
                        <span
                          className="truncate max-w-[180px]"
                          title={serverPdf.matched_file_name}
                        >
                          {serverPdf.matched_file_name}
                        </span>
                      )}
                      {totalPages && (
                        <>
                          {serverPdf?.matched_file_name && (
                            <span aria-hidden="true">·</span>
                          )}
                          <span className="font-bold text-[#1F1F1C]">
                            {totalPages.toLocaleString('en-US')} صفحة
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Collapsible Edition & Citation Studio (Progressive Disclosure) */}
                  {renderCollapsibleStudio()}

                  {/* Volumes / Copies Switcher (Keyed strictly by unique dig_id) */}
                  <div className="pt-2.5 border-t border-[#E8DED2] flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#1F1F1C]/75 whitespace-nowrap">
                      <Layers className="w-3.5 h-3.5 text-[#9A6B2F]" />
                      <span>مجلدات هذه الطبعة:</span>
                    </span>

                    {availableVolumes.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {availableVolumes.map((volItem, idx) => {
                          const isSelected =
                            activeDigId !== null &&
                            volItem.dig_id !== null &&
                            volItem.dig_id !== undefined
                              ? String(volItem.dig_id) === String(activeDigId)
                              : String(volItem.volume) === String(activeVolume);

                          const labelAlreadyHasPages =
                            volItem.label.includes('ص') ||
                            volItem.label.includes('صفحة');

                          return (
                            <button
                              key={String(
                                volItem.dig_id ?? `${volItem.volume}-${idx}`
                              )}
                              type="button"
                              onClick={() => handleSwitchVolume(volItem)}
                              title={
                                volItem.fileName
                                  ? `${volItem.fileName}${
                                      volItem.totalPages
                                        ? ` (${volItem.totalPages} صفحة)`
                                        : ''
                                    }`
                                  : volItem.label
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer border transition-colors whitespace-nowrap ${
                                isSelected
                                  ? 'bg-[#9A6B2F] text-[#FAF7F2] border-[#9A6B2F] shadow-xs'
                                  : 'bg-[#F5F1E8] hover:bg-[#EDE4D3] text-[#1F1F1C] border-[#D8C7B2]'
                              }`}
                            >
                              <span>{volItem.label}</span>
                              {volItem.totalPages && !labelAlreadyHasPages && (
                                <span
                                  className={`mr-1.5 font-mono tabular-nums text-[10px] ${
                                    isSelected
                                      ? 'text-[#FAF7F2]/85'
                                      : 'text-[#1F1F1C]/60'
                                  }`}
                                >
                                  ({volItem.totalPages} ص)
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-[#1F1F1C]/75">
                        {displayVolumeLabel || 'مجلد واحد'}
                      </span>
                    )}
                  </div>
                </div>

                {/* 2.5 FREE INSTANT IN-BOOK SEARCH & INDEX JUMP BAR */}
                <div
                  data-testid="lens-in-book-search-bar"
                  className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2.5"
                >
                  <form
                    onSubmit={(e) => void handleInBookSearchSubmit(e)}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2"
                  >
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-[#9A6B2F] absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={inBookQuery}
                        onChange={(e) => {
                          setInBookQuery(e.target.value);
                          if (inBookSearchError) setInBookSearchError(null);
                        }}
                        placeholder="🔎 ابحث عن اسم عائلة أو فخذ أو بلدة داخل صفحات هذا المجلد..."
                        className="w-full min-h-[38px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] pr-9 pl-8 py-1.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                      />
                      {(inBookQuery || inBookSearchResult) && (
                        <button
                          type="button"
                          aria-label="مسح البحث داخل الكتاب"
                          onClick={() => {
                            setInBookQuery('');
                            setInBookSearchResult(null);
                            setInBookSearchError(null);
                            setInBookSearchLastQuery('');
                            setActiveInBookHighlightTerm(null);
                          }}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#1F1F1C]/45 hover:text-[#A84327] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isSearchingInBook || inBookQuery.trim().length < 2}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#9A6B2F] hover:bg-[#825824] disabled:opacity-50 text-[#FAF7F2] text-xs font-display font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    >
                      {isSearchingInBook ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Search className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isSearchingInBook
                          ? 'جارٍ البحث...'
                          : 'بحث فوري بالمجلد'}
                      </span>
                    </button>
                  </form>

                  {inBookSearchError && (
                    <div className="text-[11.5px] font-bold text-[#A84327]">
                      {inBookSearchError}
                    </div>
                  )}

                  {/* Instant Hits Strip */}
                  {inBookSearchResult && inBookSearchResult.has_text_layer && (
                    <div className="space-y-2 pt-1 border-t border-[#E8DED2]">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-display font-extrabold text-[#1F1F1C] tabular-nums">
                          {inBookSearchResult.hits_count > 0
                            ? `تم العثور على ${inBookSearchResult.hits_count} موضع لـ «${inBookSearchLastQuery}» — انقر للقفز الفوري مع التظليل الذهبي:`
                            : `لم يُعثر على تطابق حرفي لـ «${inBookSearchLastQuery}» في الطبقة النصية لهذا المجلد.`}
                        </span>
                        {activeInBookHighlightTerm && (
                          <button
                            type="button"
                            onClick={() => setActiveInBookHighlightTerm(null)}
                            className="text-[11px] font-bold text-[#9A6B2F] hover:underline cursor-pointer"
                          >
                            إلغاء التظليل الذهبي ({activeInBookHighlightTerm})
                          </button>
                        )}
                      </div>

                      {inBookSearchResult.hits.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 max-h-[140px] overflow-y-auto py-0.5">
                          {inBookSearchResult.hits.map((hit, hIdx) => {
                            const isCurrentHitPage = hit.page === activePdfPage;
                            return (
                              <button
                                key={`${hit.page}_${hIdx}`}
                                type="button"
                                onClick={() => handleSelectInBookHit(hit)}
                                className={`text-right px-2.5 py-1.5 rounded-lg border text-[11px] leading-snug cursor-pointer transition-colors max-w-full ${
                                  isCurrentHitPage
                                    ? 'bg-[#FAF5E8] border-[#B4843F] text-[#1F1F1C] shadow-2xs'
                                    : 'bg-[#F5F1E8] hover:bg-[#EFE4CC] border-[#D8C7B2] text-[#1F1F1C]/85'
                                }`}
                              >
                                <span className="font-mono tabular-nums font-extrabold text-[#9A6B2F] ml-1.5">
                                  ص {hit.page}:
                                </span>
                                <span className="line-clamp-1 inline">
                                  {renderHighlightedArabicText(hit.snippet, [
                                    inBookSearchLastQuery,
                                  ])}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {inBookSearchResult.hits.length === 0 &&
                        inBookSearchResult.suggested_index_pages.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="font-bold text-[#1F1F1C]/70">
                              صفحات الفهرس المقترحة:
                            </span>
                            {inBookSearchResult.suggested_index_pages.map(
                              (idxPage) => (
                                <button
                                  key={idxPage}
                                  type="button"
                                  onClick={() => navigateToPdfPage(idxPage)}
                                  className="px-2.5 py-1 rounded-lg bg-[#FAF5E8] hover:bg-[#EFE4CC] border border-[#B4843F]/60 text-[#8C5E1A] font-mono tabular-nums font-extrabold cursor-pointer"
                                >
                                  ص {idxPage}
                                </button>
                              )
                            )}
                          </div>
                        )}
                    </div>
                  )}

                  {/* Gentle Guidance when Book is Scanned Images without Text Layer (`has_text_layer: false`) */}
                  {inBookSearchResult && !inBookSearchResult.has_text_layer && (
                    <div className="rounded-xl bg-[#FAF5E8] border border-[#C8A66B]/65 p-3 space-y-2 text-xs">
                      <p className="text-[#8C5E1A] font-bold leading-relaxed">
                        هذا المجلد مصوّر كنسخة ورقية قديمة (صور بدون طبقة نصية
                        مدمجة للبحث الآلي) — اختصاراً لوقتك يمكنك القفز مباشرةً
                        إلى صفحات المقدمة أو فهرس الأعلام المقترحة:
                      </p>
                      {inBookSearchResult.suggested_index_pages.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {inBookSearchResult.suggested_index_pages.map(
                            (idxPage) => {
                              const totalP =
                                inBookSearchResult.total_pages ||
                                totalPages ||
                                0;
                              const isIntro = idxPage <= 15;
                              const isBackIndex =
                                totalP > 30 && idxPage >= totalP - 35;
                              const label = isIntro
                                ? `مقدمة/بداية (ص ${idxPage})`
                                : isBackIndex
                                ? `فهرس الأعلام (ص ${idxPage})`
                                : `فهرس مقترح (ص ${idxPage})`;
                              return (
                                <button
                                  key={idxPage}
                                  type="button"
                                  onClick={() => navigateToPdfPage(idxPage)}
                                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#9A6B2F] text-[#8C5E1A] hover:text-[#FAF7F2] border border-[#B4843F]/65 text-[11px] font-display font-extrabold cursor-pointer transition-colors whitespace-nowrap tabular-nums"
                                >
                                  {label}
                                </button>
                              );
                            }
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 3. ±4 PAGES VISUAL FILMSTRIP CAROUSEL */}
                {filmstripPages.length > 0 && (
                  <div
                    data-testid="lens-filmstrip-carousel"
                    className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#1F1F1C]/70">
                      <span className="font-extrabold text-[#1F1F1C]">
                        شريط التصفح البصري السريع (±4 صفحات متجاورة)
                      </span>
                      <span className="font-mono tabular-nums">
                        نطاق العرض: ص {filmstripPages[0]} — ص{' '}
                        {filmstripPages[filmstripPages.length - 1]}
                      </span>
                    </div>

                    <div className="flex items-stretch gap-2.5 overflow-x-auto pt-2.5 pb-1.5 px-0.5">
                      {filmstripPages.map((pNum) => {
                        const thumbUrl = buildSourcePageImageUrl({
                          resource_id: activeResourceId,
                          volume: activeVolume,
                          dig_id: activeDigId,
                          page: pNum,
                          thumb: 1,
                        });
                        return (
                          <FilmstripThumbCard
                            key={`${String(activeResourceId)}-${String(
                              activeDigId ?? activeVolume
                            )}-${pNum}`}
                            pageNum={pNum}
                            thumbUrl={thumbUrl}
                            isActive={pNum === activePdfPage}
                            isPrintedAnchor={
                              citedPrintedPage !== null &&
                              pNum === citedPrintedPage
                            }
                            onSelect={navigateToPdfPage}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 4. SMART OFFSET CALIBRATION STRIP */}
                {hasUnsavedOffsetCalibration && (
                  <div
                    data-testid="lens-offset-calibration-bar"
                    className="rounded-xl bg-[#FAF5E8] border border-[#B4843F]/55 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="text-xs text-[#1F1F1C] leading-relaxed">
                      <span className="font-extrabold text-[#8C5E1A]">
                        معايرة فارق الترقيم لهذه الطبعة:
                      </span>{' '}
                      صفحة التوثيق المطبوعة{' '}
                      <span className="font-mono tabular-nums font-extrabold">
                        (ص {citedPrintedPage})
                      </span>{' '}
                      تقابل حالياً صفحة الـ PDF رقم{' '}
                      <span className="font-mono tabular-nums font-extrabold text-[#D97757]">
                        ({activePdfPage})
                      </span>
                      .
                    </div>

                    <button
                      type="button"
                      disabled={isSavingOffset}
                      onClick={() => void handleSaveOffsetCalibration()}
                      className="px-3.5 py-2 rounded-xl bg-[#9A6B2F] hover:bg-[#825824] text-[#FAF7F2] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap shadow-xs"
                    >
                      {isSavingOffset ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Pin className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {currentOffsetDelta === 0
                          ? 'تثبيت معايرة هذه الطبعة/المجلد (بدون فارق · 0 ص)'
                          : `تثبيت معايرة هذه الطبعة/المجلد (فارق ${
                              currentOffsetDelta > 0
                                ? `+${currentOffsetDelta}`
                                : String(currentOffsetDelta)
                            } صفحات غلاف/مقدمة)`}
                      </span>
                    </button>
                  </div>
                )}

                {offsetFeedback && (
                  <div
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold border ${
                      offsetFeedback.type === 'ok'
                        ? 'bg-[#EDF5F0] border-[#2E5239]/30 text-[#2E5239]'
                        : 'bg-[#FDF1EE] border-[#D97757]/40 text-[#A84327]'
                    }`}
                  >
                    {offsetFeedback.text}
                  </div>
                )}

                {/* 5. ROYAL MANUSCRIPT STAGE & PAGE NAVIGATION BAR */}
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] overflow-hidden shadow-xs">
                  {/* Top Page Navigation, Zoom & Reading Focus Ruler Controls */}
                  <div
                    data-testid="lens-page-controls-bar"
                    className="px-3 sm:px-4 py-2.5 sm:py-3 bg-[#F5F1E8] border-b border-[#D8C7B2] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        disabled={activePdfPage <= 1}
                        onClick={() => navigateToPdfPage(activePdfPage - 1)}
                        className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-extrabold text-[#1F1F1C] inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                      >
                        <ChevronRight className="w-4 h-4 text-[#9A6B2F]" />
                        <span>الصفحة السابقة</span>
                      </button>

                      <form
                        onSubmit={handleJumpToPageSubmit}
                        className="inline-flex items-center gap-1.5 bg-[#FAF7F2] border border-[#D8C7B2] rounded-lg px-2 py-1"
                      >
                        <label
                          htmlFor="manuscript-page-input"
                          className="text-[11px] font-bold text-[#1F1F1C]/65 whitespace-nowrap"
                        >
                          ص
                        </label>
                        <input
                          id="manuscript-page-input"
                          type="number"
                          min={1}
                          max={totalPages || 99999}
                          value={pageJumpInput}
                          onChange={(e) => setPageJumpInput(e.target.value)}
                          className="w-16 bg-[#F5F1E8] border border-[#D8C7B2] rounded-md px-1.5 py-0.5 text-xs font-mono tabular-nums font-extrabold text-center text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                        />
                        {totalPages && (
                          <span className="text-[11px] font-mono tabular-nums text-[#1F1F1C]/65 whitespace-nowrap">
                            / {totalPages}
                          </span>
                        )}
                        <button
                          type="submit"
                          className="px-2 py-0.5 rounded-md bg-[#E8DED2] hover:bg-[#9A6B2F] text-[#1F1F1C] hover:text-[#FAF7F2] text-[11px] font-extrabold cursor-pointer transition-colors whitespace-nowrap"
                        >
                          انتقال
                        </button>
                      </form>

                      <button
                        type="button"
                        disabled={
                          totalPages !== null && activePdfPage >= totalPages
                        }
                        onClick={() => navigateToPdfPage(activePdfPage + 1)}
                        className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-extrabold text-[#1F1F1C] inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                      >
                        <span>الصفحة التالية</span>
                        <ChevronLeft className="w-4 h-4 text-[#9A6B2F]" />
                      </button>

                      {citedPrintedPage !== null && (
                        <button
                          type="button"
                          onClick={handleReturnToCitationPage}
                          title="العودة السريعة إلى صفحة التوثيق المرجعية"
                          className="px-2.5 py-1.5 rounded-lg bg-[#FAF5E8] hover:bg-[#EFE4CC] border border-[#B4843F]/45 text-[11px] font-extrabold text-[#8C5E1A] inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>ص التوثيق ({citedPrintedPage})</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div
                        className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[#EAE2D4] border border-[#D8C7B2]"
                        role="group"
                        aria-label="مستوى تكبير المخطوطة"
                      >
                        <span className="px-1.5 text-[#1F1F1C]/60">
                          <ZoomIn className="w-3.5 h-3.5" />
                        </span>
                        {([100, 135, 175] as ZoomLevel[]).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setZoomLevel(lvl)}
                            className={`px-2 py-1 rounded-md text-[11px] font-mono tabular-nums font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                              zoomLevel === lvl
                                ? 'bg-[#FAF7F2] text-[#1F1F1C] shadow-xs'
                                : 'text-[#1F1F1C]/65 hover:text-[#1F1F1C]'
                            }`}
                          >
                            {lvl}%
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        data-testid="toggle-reading-ruler-btn"
                        aria-pressed={isRulerEnabled}
                        onClick={() => {
                          setIsRulerEnabled((prev) => {
                            if (prev) setRulerPosY(null);
                            return !prev;
                          });
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 border cursor-pointer transition-colors whitespace-nowrap ${
                          isRulerEnabled
                            ? 'bg-[#B4843F] text-[#FAF7F2] border-[#9A6B2F] shadow-xs'
                            : 'bg-[#FAF7F2] hover:bg-[#E8DED2] text-[#1F1F1C] border-[#D8C7B2]'
                        }`}
                      >
                        <ScanLine className="w-3.5 h-3.5" />
                        <span>مسطرة القراءة والتركيز</span>
                      </button>
                    </div>
                  </div>

                  {/* Highlight Match Banner & Ruler Cue */}
                  {(highlightBoxes.length > 0 || isRulerEnabled) && (
                    <div className="px-4 py-2 bg-[#FAF5E8] border-b border-[#E5D7BF] flex flex-wrap items-center justify-between gap-2 text-xs">
                      {highlightBoxes.length > 0 && effectiveHighlightTerm ? (
                        <span
                          data-testid="auto-highlight-detected-badge"
                          className="inline-flex items-center gap-1.5 font-extrabold text-[#8C5E1A]"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#B4843F]" />
                          <span>
                            تم تحديد موضع «{effectiveHighlightTerm}» تلقائياً
                            {highlightBoxes.length > 1
                              ? ` (${highlightBoxes.length} مواضع)`
                              : ''}
                          </span>
                        </span>
                      ) : (
                        <span className="text-[#1F1F1C]/65">
                          مرّر المؤشر فوق صفحة المخطوطة لتتبع سطر النسب بدقة ومقارنته بالمقتطف العلوي.
                        </span>
                      )}

                      {isRulerEnabled && highlightBoxes.length > 0 && (
                        <span className="text-[11px] font-bold text-[#8C5E1A]">
                          مسطرة القراءة نشطة — مرّر المؤشر على السطر
                        </span>
                      )}
                    </div>
                  )}

                  {/* Archival Manuscript Canvas */}
                  <div className="bg-[#EFE9DC] p-2.5 sm:p-6 overflow-auto max-h-[75dvh] sm:max-h-[760px] flex justify-center items-start relative">
                    {pageImageError && !pageImageUrl ? (
                      <div className="w-full max-w-lg my-10 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-6 text-center space-y-3">
                        <AlertCircle className="w-7 h-7 text-[#D97757] mx-auto" />
                        <p className="text-sm font-extrabold text-[#1F1F1C]">
                          {pageImageError}
                        </p>
                        <button
                          type="button"
                          onClick={() => setPageReloadTick((t) => t + 1)}
                          className="px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#FAF7F2] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>إعادة تحميل الصفحة</span>
                        </button>
                      </div>
                    ) : (
                      <div
                        ref={manuscriptStageRef}
                        onMouseMove={handleManuscriptMouseMove}
                        onMouseLeave={() => setRulerPosY(null)}
                        onContextMenu={(e) => e.preventDefault()}
                        style={{ width: `${zoomLevel}%` }}
                        className={`relative mx-auto transition-[width] duration-200 max-w-none select-none ${
                          zoomLevel === 100 ? 'max-w-[780px]' : ''
                        } ${isRulerEnabled ? 'cursor-crosshair' : ''}`}
                      >
                        <div className="relative rounded-xl overflow-hidden bg-[#FCFBF7] border border-[#D8C7B2] shadow-[0_14px_38px_rgba(31,31,28,0.12)] ring-1 ring-[#B4843F]/20 min-h-[480px] flex items-center justify-center">
                          {pageImageUrl ? (
                            <img
                              src={pageImageUrl}
                              alt={`صفحة ${activePdfPage} من ${displayBookTitle}`}
                              draggable={false}
                              referrerPolicy="no-referrer"
                              className={`w-full h-auto block transition-opacity duration-200 ${
                                isLoadingPageImage ? 'opacity-45' : 'opacity-100'
                              }`}
                            />
                          ) : (
                            <div className="py-24 flex flex-col items-center justify-center gap-3 text-[#1F1F1C]/65">
                              <Loader2 className="w-6 h-6 text-[#9A6B2F] animate-spin" />
                              <span className="text-xs font-bold">
                                جارٍ تصيير صفحة المخطوطة {activePdfPage} بدقة عالية...
                              </span>
                            </div>
                          )}

                          {/* Precision OCR / Text-Layer Auto Highlight Boxes Overlay */}
                          {pageImageUrl &&
                            !isLoadingPageImage &&
                            highlightBoxes.length > 0 && (
                              <div
                                data-testid="manuscript-highlight-layer"
                                className="absolute inset-0 pointer-events-none"
                              >
                                {highlightBoxes.map((box, idx) => (
                                  <div
                                    key={`${box.x}-${box.y}-${idx}`}
                                    style={{
                                      left: `${box.x * 100}%`,
                                      top: `${box.y * 100}%`,
                                      width: `${box.w * 100}%`,
                                      height: `${box.h * 100}%`,
                                    }}
                                    className="absolute bg-amber-300/35 border-b-2 border-amber-600 shadow-sm rounded-sm"
                                  />
                                ))}
                              </div>
                            )}

                          {/* Interactive Golden Reading Focus Ruler */}
                          {isRulerEnabled &&
                            rulerPosY !== null &&
                            pageImageUrl && (
                              <div
                                data-testid="manuscript-reading-ruler"
                                style={{
                                  transform: `translateY(${Math.max(
                                    0,
                                    rulerPosY - 18
                                  )}px)`,
                                }}
                                className="absolute left-0 right-0 top-0 h-9 bg-amber-300/20 border-y border-amber-600/55 shadow-xs pointer-events-none will-change-transform"
                              />
                            )}

                          {/* Subtle Loading Overlay when flipping between pages */}
                          {isLoadingPageImage && pageImageUrl && (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <div className="px-4 py-2 rounded-xl bg-[#FAF7F2]/95 border border-[#D8C7B2] shadow-md inline-flex items-center gap-2 text-xs font-extrabold text-[#1F1F1C]">
                                <Loader2 className="w-4 h-4 text-[#9A6B2F] animate-spin" />
                                <span>جارٍ تحميل ص {activePdfPage}...</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Quiet Archival Caption Bar */}
                  <div className="px-4 py-2.5 bg-[#F5F1E8] border-t border-[#D8C7B2] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#1F1F1C]/65">
                    <span>
                      استخدم أسهم لوحة المفاتيح للتنقل السريع بين الصفحات (← الصفحة التالية · → الصفحة السابقة)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#1F1F1C]/80">
                      صفحة الـ PDF {activePdfPage}
                      {totalPages ? ` من ${totalPages}` : ''}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* 6. Rare Fallback (<6% when has_pdf: false on server — still allows searching 22,960 editions to rebind!) */
              <div className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-5 space-y-3.5">
                <div className="text-xs text-[#1F1F1C]/80 leading-relaxed">
                  لم يُعثر على نسخة مصوّرة مربوطة حالياً لكتاب{' '}
                  <strong className="text-[#1F1F1C]">«{displayBookTitle}»</strong>
                  {displayVolumeLabel ? ` (${displayVolumeLabel})` : ''}.
                  يمكنك البحث في كتالوج الطبعات للعثور على نسخة بديلة وربطها مباشرةً، أو الاعتماد على المقتطف النصي المفهرس أعلاه.
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {hasMultipleMatchingEditions && (
                    <button
                      type="button"
                      data-testid="fallback-open-editions-btn"
                      onClick={() => handleToggleStudio('editions')}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100/80 border border-amber-400/70 text-amber-900 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>
                        طبعات/نسخ متطابقة ({mergedAvailableEditions.length})
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="fallback-open-rebind-btn"
                    onClick={() => handleToggleStudio('rebind')}
                    className="px-2 py-1 rounded text-xs font-medium text-[#1F1F1C]/55 hover:text-[#8C5E1A] hover:underline inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>تصحيح التوثيق</span>
                  </button>

                  {isManager && !showS3LinkerForm && (
                    <button
                      type="button"
                      onClick={() => setShowS3LinkerForm(true)}
                      className="px-3.5 py-2 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/70 border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Link2 className="w-3.5 h-3.5 text-[#D97757]" />
                      <span>+ تسجيل مرجع بديل في فهرس المصادر</span>
                    </button>
                  )}
                </div>

                {renderCollapsibleStudio()}
              </div>
            )}

            {/* Manual Firestore Fallback Linker Form (Managers) */}
            {isManager && showS3LinkerForm && (
              <form
                onSubmit={handleSaveBookS3Link}
                className="rounded-xl bg-[#FAF7F2] border border-[#D97757]/50 p-3.5 space-y-3"
              >
                <div className="text-xs font-extrabold text-[#1F1F1C]">
                  تسجيل مرجع بديل لكتاب — «{displayBookTitle}»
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
                        activeVolume
                          ? `الجزء (مثلاً ${String(activeVolume)} أو فارغ للكتاب كامل)`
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
                    <span>حفظ المرجع</span>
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

          {/* SECTION (C): Lake 3 Research Note Card (Zero-Cost Local OCR + Isolated Lake 3 Recording) */}
          {!readOnlyPreviewMode && (
            <Lake3ResearchNoteCard
              key={`${source.alpha_id || source.source_book}-${String(activeResourceId ?? 'none')}-${String(activeDigId ?? 'none')}`}
              ticketId={ticketContext.ticketId}
              familyName={ticketContext.familyName || source.record_name || displayBookTitle}
              defaultProjectName={
                ticketContext.projectName || source.source_lake || 'مرصد بحوث جذوري'
              }
              researcherName={activeStaffName}
              resourceId={activeResourceId ?? source.resource_id ?? null}
              digId={activeDigId ?? null}
              bookTitle={displayBookTitle}
              editionLabel={
                serverPdf?.author ? `المؤلف: ${serverPdf.author}` : ''
              }
              volumeLabel={activeVolume ?? parsedCitation.volume ?? null}
              activePdfPage={activePdfPage}
              defaultPrintedPage={
                citedPrintedPage ??
                (savedOffset !== 0
                  ? Math.max(1, activePdfPage - savedOffset)
                  : activePdfPage)
              }
              defaultTargetAdamNodeId={ticketContext.adamNodeId || null}
              defaultTargetAdamNodeName={
                ticketContext.suggestedAdamTargetName ||
                ticketContext.motherTribe ||
                null
              }
              defaultExpanded={openLake3NoteCardInitially}
              onFindingSaved={onLake3FindingSaved}
            />
          )}
        </div>

        {/* Sticky Bottom Drawer Actions */}
        {!readOnlyPreviewMode && (
          <footer className="px-6 py-3.5 bg-[#F5F1E8] border-t border-[#D8C7B2] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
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
