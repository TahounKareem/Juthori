import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileText,
  Globe,
  ImagePlus,
  Layers,
  Link2,
  Loader2,
  MapPin,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CentralLibraryActorRole,
  CentralLibraryFileItem,
  CentralLibraryLookups,
  CentralLibraryResourceItem,
  LinkedAdamSegmentRef,
  LookupTagOption,
  RelatedResourceRef,
  buildCentralLibraryCoverImageUrl,
  deleteCentralLibraryPdfVolume,
  fetchCentralLibraryList,
  fetchCentralLibraryLookups,
  finalizeCentralLibraryPdfUpload,
  presignCentralLibraryPdfUpload,
  saveCentralLibraryResource,
  searchAdamTreeSegmentsForLibrary,
  uploadAndFinalizeResourceCover,
  uploadPdfDirectlyToS3,
} from '../services/centralLibraryService';

export type ResourceModalTabKey =
  | 'identity'
  | 'edition'
  | 'compass_coding'
  | 'review_rights'
  | 'pdf_volumes';

interface HeritageBookCoverFrameProps {
  resourceId: string;
  title: string;
  author?: string | null;
  hasCustomCover: boolean;
  hasAnyCover: boolean;
  cacheBuster?: number | string;
  previewObjectUrl?: string | null;
  canUploadCover?: boolean;
  isUploadingCover?: boolean;
  onSelectCoverFile?: (file: File) => void;
  size?: 'card' | 'modal';
}

export const HeritageBookCoverFrame: React.FC<HeritageBookCoverFrameProps> = ({
  resourceId,
  title,
  author,
  hasCustomCover,
  hasAnyCover,
  cacheBuster,
  previewObjectUrl,
  canUploadCover = false,
  isUploadingCover = false,
  onSelectCoverFile,
  size = 'card',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const coverUrl = useMemo(() => {
    if (previewObjectUrl) return previewObjectUrl;
    // Only fetch remote cover image when an official custom cover exists — prevents slow PDF renders & distortion
    if (!resourceId || !hasCustomCover) return null;
    return buildCentralLibraryCoverImageUrl(resourceId, cacheBuster);
  }, [previewObjectUrl, resourceId, hasCustomCover, cacheBuster]);

  useEffect(() => {
    setImgFailed(false);
  }, [coverUrl]);

  const showImage = Boolean(coverUrl && !imgFailed);
  const sizeClass =
    size === 'modal'
      ? 'w-[126px] sm:w-[140px] aspect-[3/4]'
      : 'w-[88px] sm:w-[104px] aspect-[3/4]';

  return (
    <div className={`relative shrink-0 ${sizeClass} group`}>
      <div className="w-full h-full rounded-xl overflow-hidden border border-[#C8A66B]/75 bg-[#FAF5E8] shadow-[0_3px_12px_rgba(31,31,28,0.08)] relative flex flex-col justify-between">
        {/* Spine subtle crease */}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-2 bg-gradient-to-l from-[#1F1F1C]/10 to-transparent z-10" />

        {showImage ? (
          <img
            src={coverUrl!}
            alt={`غلاف ${title}`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain p-1 block"
          />
        ) : (
          /* Luxury Heritage Archival Fallback Cover (Zero Network Latency) */
          <div className="w-full h-full p-2.5 flex flex-col justify-between text-center relative bg-gradient-to-b from-[#FAF5E8] via-[#F2E9D8] to-[#E8DAC2]">
            <div className="pointer-events-none absolute inset-1.5 rounded-lg border border-[#B4843F]/45" />
            <div className="pt-1 flex items-center justify-center text-[#9A6B2F]">
              <BookOpen className="w-4 h-4 opacity-80" />
            </div>
            <div className="px-1 space-y-1">
              <div className="text-[10.5px] sm:text-[11px] font-display font-extrabold text-[#1F1F1C] leading-snug line-clamp-4">
                {title}
              </div>
              {author && (
                <div className="text-[9px] text-[#1F1F1C]/65 line-clamp-2">
                  {author}
                </div>
              )}
            </div>
            <div className="pb-1 text-[8.5px] font-display font-bold text-[#9A6B2F]/85 tracking-wide">
              خزانة جذوري
            </div>
          </div>
        )}

        {/* Quiet Official Cover Label */}
        {showImage && (
          <div className="pointer-events-none absolute top-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded-md bg-[#FAF7F2]/92 border border-[#D8C7B2] text-[9px] font-display font-extrabold text-[#1F1F1C] shadow-2xs">
            غلاف رسمي
          </div>
        )}

        {/* Loading Overlay while uploading cover */}
        {isUploadingCover && (
          <div className="absolute inset-0 z-20 bg-[#FAF7F2]/85 flex flex-col items-center justify-center gap-1 text-[#9A6B2F]">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-[10px] font-bold">جارٍ الرفع...</span>
          </div>
        )}

        {/* Hover / Tap Action to Upload Better Cover */}
        {canUploadCover && onSelectCoverFile && !isUploadingCover && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onSelectCoverFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                inputRef.current?.click();
              }}
              className="absolute inset-x-1 bottom-1.5 z-20 py-1.5 px-1.5 rounded-lg bg-[#FAF7F2]/95 hover:bg-[#9A6B2F] text-[#1F1F1C] hover:text-[#FAF7F2] border border-[#9A6B2F]/60 text-[9.5px] font-display font-extrabold inline-flex items-center justify-center gap-1 shadow-sm opacity-95 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-all cursor-pointer whitespace-nowrap"
              title="رفع أو تحسين صورة الغلاف الرسمي في S3 وآدم برايم"
            >
              <ImagePlus className="w-3 h-3 shrink-0" />
              <span>{hasCustomCover ? 'تحسين الغلاف' : 'رفع الغلاف'}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};

interface QueuedPdfUploadItem {
  localId: string;
  file: File;
  volume: number;
  description: string;
  status: 'pending' | 'presigning' | 'uploading' | 'finalizing' | 'done' | 'error';
  progressPercent: number;
  uploadedBytes: number;
  totalBytes: number;
  calculatedPages?: number;
  errorMessage?: string;
}

interface FullResourceFormState {
  resource_id: string;
  title: string;

  // Tab 1
  type: string;
  subtype: string;
  book_category: string;
  book_subcategory: string;
  possession_format: string[];
  language: string;
  author: string;
  editor_verifier: string;
  translators: string;
  transcribers: string;
  tree_quality: string;
  description: string;
  golden_notes: string;
  other_identifications: string;

  // Tab 2
  edition: string;
  edition_number: string;
  edition_date: string;
  publishers: string;
  place_of_publication: string;
  pub_year: string;
  distributors: string;
  number_of_volumes_meta: string;
  number_of_pages_meta: string;
  isbn: string;
  national_isbn: string;
  possible_locations: string;
  notes: string;

  // Tab 3
  country: string;
  country_ids: string[];
  arc_level_1_id: string;
  arc_level_2_id: string;
  segmentary_B0: string;
  segmentary_MF: string;
  segmentary_MM: string;
  linked_adam_segments: LinkedAdamSegmentRef[];
  tags: string[];

  // Tab 4
  review_status: string;
  reviewers: string;
  copyrights_required: '' | 'true' | 'false';
  copyrights: '' | 'true' | 'false';
  copyright_details: string;
  external_url: string;
  related_resources: RelatedResourceRef[];
}

function buildInitialForm(
  item?: CentralLibraryResourceItem | null
): FullResourceFormState {
  if (!item) {
    return {
      resource_id: '',
      title: '',
      type: 'BOOK',
      subtype: '',
      book_category: '',
      book_subcategory: '',
      possession_format: [],
      language: 'العربية',
      author: '',
      editor_verifier: '',
      translators: '',
      transcribers: '',
      tree_quality: '',
      description: '',
      golden_notes: '',
      other_identifications: '',
      edition: '',
      edition_number: '',
      edition_date: '',
      publishers: '',
      place_of_publication: '',
      pub_year: '',
      distributors: '',
      number_of_volumes_meta: '',
      number_of_pages_meta: '',
      isbn: '',
      national_isbn: '',
      possible_locations: '',
      notes: '',
      country: '',
      country_ids: [],
      arc_level_1_id: '',
      arc_level_2_id: '',
      segmentary_B0: '',
      segmentary_MF: '',
      segmentary_MM: '',
      linked_adam_segments: [],
      tags: [],
      review_status: '',
      reviewers: '',
      copyrights_required: '',
      copyrights: '',
      copyright_details: '',
      external_url: '',
      related_resources: [],
    };
  }

  const boolToSelect = (val?: boolean | string | null): '' | 'true' | 'false' => {
    if (val === true || val === 'true') return 'true';
    if (val === false || val === 'false') return 'false';
    return '';
  };

  return {
    resource_id: item.resource_id || '',
    title: item.title || '',
    type: item.type || 'BOOK',
    subtype: item.subtype || '',
    book_category: item.book_category || '',
    book_subcategory: item.book_subcategory || '',
    possession_format: item.possession_format || [],
    language: item.language || 'العربية',
    author: item.author || '',
    editor_verifier: item.editor_verifier || '',
    translators: item.translators || '',
    transcribers: item.transcribers || '',
    tree_quality: item.tree_quality || '',
    description: item.description || '',
    golden_notes: item.golden_notes || '',
    other_identifications: item.other_identifications || '',
    edition: item.edition || '',
    edition_number: item.edition_number ? String(item.edition_number) : '',
    edition_date: item.edition_date || '',
    publishers: item.publishers || '',
    place_of_publication: item.place_of_publication || '',
    pub_year: item.pub_year ? String(item.pub_year) : '',
    distributors: item.distributors || '',
    number_of_volumes_meta: item.number_of_volumes_meta
      ? String(item.number_of_volumes_meta)
      : '',
    number_of_pages_meta: item.number_of_pages_meta
      ? String(item.number_of_pages_meta)
      : '',
    isbn: item.isbn || '',
    national_isbn: item.national_isbn || '',
    possible_locations: item.possible_locations || '',
    notes: item.notes || '',
    country: item.country || '',
    country_ids: item.country_ids || [],
    arc_level_1_id:
      item.arc_level_1_id !== undefined && item.arc_level_1_id !== null
        ? String(item.arc_level_1_id)
        : '',
    arc_level_2_id:
      item.arc_level_2_id !== undefined && item.arc_level_2_id !== null
        ? String(item.arc_level_2_id)
        : '',
    segmentary_B0: item.segmentary_B0 || '',
    segmentary_MF: item.segmentary_MF || '',
    segmentary_MM: item.segmentary_MM || '',
    linked_adam_segments: item.linked_adam_segments || [],
    tags: item.tags || [],
    review_status: item.review_status || '',
    reviewers: item.reviewers || '',
    copyrights_required: boolToSelect(item.copyrights_required),
    copyrights: boolToSelect(item.copyrights),
    copyright_details: item.copyright_details || '',
    external_url: item.external_url || '',
    related_resources:
      item.related_resources_resolved.length > 0
        ? item.related_resources_resolved
        : (item.related_resource_ids || []).map((rid) => ({
            resource_id: rid,
            title: `#${rid.slice(0, 8)}`,
          })),
  };
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function inferVolumeFromFilename(filename: string, fallbackVol: number): number {
  const m =
    filename.match(/(?:ج|مجلد|جزء|vol(?:ume)?|v|part|pt|j)[\s._-]*(\d{1,3})/i) ||
    filename.match(/[_-\s](\d{1,3})\.pdf$/i);
  if (m && m[1]) {
    const parsed = parseInt(m[1], 10);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 500) return parsed;
  }
  return fallbackVol;
}

const SOURCE_TYPES = [
  { value: 'BOOK', label: 'كتاب مرجعي (BOOK)' },
  { value: 'MANUSCRIPT', label: 'مخطوطة (MANUSCRIPT)' },
  { value: 'DOCUMENT', label: 'وثيقة (DOCUMENT)' },
  { value: 'TREE', label: 'مشجرة نسبية (TREE)' },
  { value: 'EPIGRAPHY', label: 'نقش أثري (EPIGRAPHY)' },
  { value: 'PERIODICAL', label: 'دورية / مجلة (PERIODICAL)' },
  { value: 'THESIS', label: 'رسالة علمية (THESIS)' },
  { value: 'ARCHIVE', label: 'أرشيف / سجل (ARCHIVE)' },
];

export interface CentralLibraryResourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  actorRole: CentralLibraryActorRole;
  lookups: CentralLibraryLookups;
  editingItem: CentralLibraryResourceItem | null;
  initialTab?: ResourceModalTabKey;
  coverCacheBuster?: number;
  onSaved: (message: string, resourceId?: string) => void;
  onCoverUpdated: (resourceId: string) => void;
}

export const CentralLibraryResourceModal: React.FC<
  CentralLibraryResourceModalProps
> = ({
  isOpen,
  onClose,
  actorRole,
  lookups,
  editingItem,
  initialTab = 'identity',
  coverCacheBuster,
  onSaved,
  onCoverUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<ResourceModalTabKey>(initialTab);
  const [form, setForm] = useState<FullResourceFormState>(() =>
    buildInitialForm(editingItem)
  );
  const [existingFiles, setExistingFiles] = useState<CentralLibraryFileItem[]>(
    editingItem?.files || []
  );

  // Save & error state
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Cover upload state
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null);
  const [pendingCoverPreviewUrl, setPendingCoverPreviewUrl] = useState<
    string | null
  >(null);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [localHasCustomCover, setLocalHasCustomCover] = useState(
    Boolean(editingItem?.has_custom_cover)
  );
  const [localHasAnyCover, setLocalHasAnyCover] = useState(
    Boolean(editingItem?.has_any_cover)
  );
  const [localCoverTick, setLocalCoverTick] = useState<number>(
    coverCacheBuster || Date.now()
  );

  // Tab 3: Country picker, Adam segments live search & Tags autocomplete
  const [countrySearch, setCountrySearch] = useState('');
  const [adamSearchQuery, setAdamSearchQuery] = useState('');
  const [adamSearchResults, setAdamSearchResults] = useState<
    LinkedAdamSegmentRef[]
  >([]);
  const [isSearchingAdam, setIsSearchingAdam] = useState(false);

  const [tagInput, setTagInput] = useState('');
  const [tagSuggestions, setTagSuggestions] = useState<LookupTagOption[]>(
    lookups.tags.slice(0, 14)
  );
  const [isLoadingTags, setIsLoadingTags] = useState(false);

  // Tab 4: Related resources live search
  const [relatedSearchQuery, setRelatedSearchQuery] = useState('');
  const [relatedSearchResults, setRelatedSearchResults] = useState<
    CentralLibraryResourceItem[]
  >([]);
  const [isSearchingRelated, setIsSearchingRelated] = useState(false);

  // Tab 5: Multi-volume PDF S3 upload queue & volume deletion
  const [uploadQueue, setUploadQueue] = useState<QueuedPdfUploadItem[]>([]);
  const [isUploadingBatch, setIsUploadingBatch] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [confirmDeleteDigId, setConfirmDeleteDigId] = useState<string | null>(
    null
  );
  const [deletingDigId, setDeletingDigId] = useState<string | null>(null);
  const pdfFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setForm(buildInitialForm(editingItem));
    setExistingFiles(editingItem?.files || []);
    setErrorMsg(null);
    setSuccessMsg(null);
    setPendingCoverFile(null);
    if (pendingCoverPreviewUrl) {
      URL.revokeObjectURL(pendingCoverPreviewUrl);
      setPendingCoverPreviewUrl(null);
    }
    setLocalHasCustomCover(Boolean(editingItem?.has_custom_cover));
    setLocalHasAnyCover(Boolean(editingItem?.has_any_cover));
    setLocalCoverTick(coverCacheBuster || Date.now());
    setUploadQueue([]);
    setAdamSearchQuery('');
    setAdamSearchResults([]);
    setRelatedSearchQuery('');
    setRelatedSearchResults([]);
    setTagInput('');
    setTagSuggestions(lookups.tags.slice(0, 16));
  }, [isOpen, editingItem, initialTab]);

  useEffect(() => {
    return () => {
      if (pendingCoverPreviewUrl) {
        URL.revokeObjectURL(pendingCoverPreviewUrl);
      }
    };
  }, [pendingCoverPreviewUrl]);

  // Debounced Adam Tree segments search
  useEffect(() => {
    const q = adamSearchQuery.trim();
    if (q.length < 2) {
      setAdamSearchResults([]);
      setIsSearchingAdam(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearchingAdam(true);
      const res = await searchAdamTreeSegmentsForLibrary(q, controller.signal);
      if (!controller.signal.aborted) {
        setAdamSearchResults(res);
        setIsSearchingAdam(false);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [adamSearchQuery]);

  // Debounced Tag autocomplete from lookups?tag_q=...
  useEffect(() => {
    const q = tagInput.trim();
    if (!q) {
      setTagSuggestions(lookups.tags.slice(0, 16));
      setIsLoadingTags(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsLoadingTags(true);
      const res = await fetchCentralLibraryLookups(q, controller.signal);
      if (!controller.signal.aborted) {
        setTagSuggestions(res.tags.slice(0, 16));
        setIsLoadingTags(false);
      }
    }, 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [tagInput, lookups.tags]);

  // Debounced Related Resources search
  useEffect(() => {
    const q = relatedSearchQuery.trim();
    if (q.length < 2) {
      setRelatedSearchResults([]);
      setIsSearchingRelated(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearchingRelated(true);
      const res = await fetchCentralLibraryList(
        { q, page: 1, page_size: 10 },
        controller.signal
      );
      if (!controller.signal.aborted) {
        setRelatedSearchResults(
          res.ok
            ? res.items.filter((i) => i.resource_id !== form.resource_id)
            : []
        );
        setIsSearchingRelated(false);
      }
    }, 320);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [relatedSearchQuery, form.resource_id]);

  // Cascading Level-2 Geo Arcs filtered by Level-1 selection
  const filteredGeoLevel2 = useMemo(() => {
    if (!form.arc_level_1_id) return lookups.geo_arcs_level_2;
    const matched = lookups.geo_arcs_level_2.filter(
      (g) => String(g.parent_id || '') === String(form.arc_level_1_id)
    );
    return matched.length > 0 ? matched : lookups.geo_arcs_level_2;
  }, [lookups.geo_arcs_level_2, form.arc_level_1_id]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return lookups.countries.slice(0, 30);
    return lookups.countries
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 30);
  }, [lookups.countries, countrySearch]);

  if (!isOpen) return null;

  const updateField = <K extends keyof FullResourceFormState>(
    key: K,
    val: FullResourceFormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const togglePossessionFormat = (fmt: string) => {
    setForm((prev) => {
      const exists = prev.possession_format.includes(fmt);
      return {
        ...prev,
        possession_format: exists
          ? prev.possession_format.filter((f) => f !== fmt)
          : [...prev.possession_format, fmt],
      };
    });
  };

  const toggleCountryId = (countryId: string, countryName: string) => {
    setForm((prev) => {
      const exists = prev.country_ids.includes(countryId);
      const nextIds = exists
        ? prev.country_ids.filter((id) => id !== countryId)
        : [...prev.country_ids, countryId];
      return {
        ...prev,
        country_ids: nextIds,
        country: prev.country || (!exists ? countryName : prev.country),
      };
    });
  };

  const addAdamSegment = (seg: LinkedAdamSegmentRef) => {
    setForm((prev) => {
      if (prev.linked_adam_segments.some((s) => s.node_id === seg.node_id)) {
        return prev;
      }
      return {
        ...prev,
        linked_adam_segments: [...prev.linked_adam_segments, seg],
      };
    });
  };

  const removeAdamSegment = (nodeId: number) => {
    setForm((prev) => ({
      ...prev,
      linked_adam_segments: prev.linked_adam_segments.filter(
        (s) => s.node_id !== nodeId
      ),
    }));
  };

  const addTag = (rawTag: string) => {
    const clean = rawTag.trim();
    if (!clean) return;
    setForm((prev) => {
      if (prev.tags.includes(clean)) return prev;
      return { ...prev, tags: [...prev.tags, clean] };
    });
    setTagInput('');
  };

  const removeTag = (tag: string) => {
    setForm((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tag),
    }));
  };

  const addRelatedResource = (item: CentralLibraryResourceItem) => {
    setForm((prev) => {
      if (
        prev.related_resources.some((r) => r.resource_id === item.resource_id)
      ) {
        return prev;
      }
      return {
        ...prev,
        related_resources: [
          ...prev.related_resources,
          {
            resource_id: item.resource_id,
            title: item.title,
            short_id: item.short_id,
          },
        ],
      };
    });
  };

  const removeRelatedResource = (rid: string) => {
    setForm((prev) => ({
      ...prev,
      related_resources: prev.related_resources.filter(
        (r) => r.resource_id !== rid
      ),
    }));
  };

  const handleCoverFilePicked = async (file: File) => {
    setErrorMsg(null);
    // If resource already exists on server, upload immediately!
    if (form.resource_id.trim()) {
      setIsUploadingCover(true);
      const res = await uploadAndFinalizeResourceCover({
        actorRole,
        resourceId: form.resource_id.trim(),
        file,
      });
      setIsUploadingCover(false);
      if (!res.ok) {
        setErrorMsg(res.error || 'تعذر رفع صورة الغلاف.');
        return;
      }
      setLocalHasCustomCover(true);
      setLocalHasAnyCover(true);
      setLocalCoverTick(Date.now());
      setSuccessMsg('✓ تم تحديث صورة الغلاف بنجاح في S3 وآدم برايم.');
      onCoverUpdated(form.resource_id.trim());
    } else {
      // Stage for new resource until saved
      if (pendingCoverPreviewUrl) URL.revokeObjectURL(pendingCoverPreviewUrl);
      setPendingCoverFile(file);
      setPendingCoverPreviewUrl(URL.createObjectURL(file));
    }
  };

  const persistResourceMetadata = async (): Promise<string | null> => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!form.title.trim()) {
      setErrorMsg('يرجى إدخال عنوان المصدر المرجعي أولاً (في تبويب الهوية والتأليف).');
      setActiveTab('identity');
      return null;
    }

    setIsSaving(true);
    const parseTriBool = (v: '' | 'true' | 'false'): boolean | null =>
      v === 'true' ? true : v === 'false' ? false : null;

    const res = await saveCentralLibraryResource({
      actor_role: actorRole,
      resource_id: form.resource_id.trim() || undefined,
      title: form.title,
      type: form.type,
      subtype: form.subtype,
      book_category: form.book_category,
      book_subcategory: form.book_subcategory,
      possession_format: form.possession_format,
      language: form.language,
      author: form.author,
      editor_verifier: form.editor_verifier,
      translators: form.translators,
      transcribers: form.transcribers,
      tree_quality: form.tree_quality,
      description: form.description,
      golden_notes: form.golden_notes,
      other_identifications: form.other_identifications,
      edition: form.edition,
      edition_number: form.edition_number,
      edition_date: form.edition_date,
      publishers: form.publishers,
      place_of_publication: form.place_of_publication,
      pub_year: form.pub_year,
      distributors: form.distributors,
      number_of_volumes_meta: form.number_of_volumes_meta,
      number_of_pages_meta: form.number_of_pages_meta,
      isbn: form.isbn,
      national_isbn: form.national_isbn,
      possible_locations: form.possible_locations,
      notes: form.notes,
      country: form.country,
      country_ids: form.country_ids,
      arc_level_1_id: form.arc_level_1_id || null,
      arc_level_2_id: form.arc_level_2_id || null,
      segmentary_B0: form.segmentary_B0,
      segmentary_MF: form.segmentary_MF,
      segmentary_MM: form.segmentary_MM,
      segment_node_ids: form.linked_adam_segments.map((s) => s.node_id),
      tags: form.tags,
      review_status: form.review_status,
      reviewers: form.reviewers,
      copyrights_required: parseTriBool(form.copyrights_required),
      copyrights: parseTriBool(form.copyrights),
      copyright_details: form.copyright_details,
      external_url: form.external_url,
      related_resource_ids: form.related_resources.map((r) => r.resource_id),
    });

    if (!res.ok || !res.resource_id) {
      setIsSaving(false);
      setErrorMsg(res.error || 'تعذر حفظ بيانات المصدر في آدم برايم.');
      return null;
    }

    const savedId = res.resource_id;
    setForm((prev) => ({ ...prev, resource_id: savedId }));

    // Upload staged cover image if user selected one during creation
    if (pendingCoverFile) {
      setIsUploadingCover(true);
      const coverRes = await uploadAndFinalizeResourceCover({
        actorRole,
        resourceId: savedId,
        file: pendingCoverFile,
      });
      setIsUploadingCover(false);
      if (coverRes.ok) {
        setPendingCoverFile(null);
        setLocalHasCustomCover(true);
        setLocalHasAnyCover(true);
        setLocalCoverTick(Date.now());
        onCoverUpdated(savedId);
      }
    }

    setIsSaving(false);
    const msg =
      res.message ||
      '✓ تم حفظ كافة بيانات المصدر وترميمه ثنائياً في آدم برايم وجذوري.';
    setSuccessMsg(msg);
    onSaved(msg, savedId);
    return savedId;
  };

  // Tab 5 PDF Queue Helpers
  const appendPdfFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter(
      (f) =>
        f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (incoming.length === 0) {
      setErrorMsg('يرجى اختيار ملفات بصيغة PDF فقط.');
      return;
    }
    setErrorMsg(null);
    const existingMax = Math.max(
      0,
      ...existingFiles.map((f) => Number(f.volume) || 0),
      ...uploadQueue.map((q) => q.volume)
    );
    const nextItems: QueuedPdfUploadItem[] = incoming.map((file, idx) => ({
      localId: `${Date.now()}_${idx}_${file.name}`,
      file,
      volume: inferVolumeFromFilename(file.name, existingMax + idx + 1),
      description: '',
      status: 'pending',
      progressPercent: 0,
      uploadedBytes: 0,
      totalBytes: file.size,
    }));
    setUploadQueue((prev) => [...prev, ...nextItems]);
  };

  const handleStartBatchPdfUpload = async () => {
    if (isUploadingBatch) return;
    let targetResourceId = form.resource_id.trim();
    if (!targetResourceId) {
      const createdId = await persistResourceMetadata();
      if (!createdId) return;
      targetResourceId = createdId;
    }

    const pendingItems = uploadQueue.filter(
      (q) => q.status === 'pending' || q.status === 'error'
    );
    if (pendingItems.length === 0) return;

    setIsUploadingBatch(true);
    let successCount = 0;

    for (const qItem of pendingItems) {
      setUploadQueue((prev) =>
        prev.map((row) =>
          row.localId === qItem.localId
            ? {
                ...row,
                status: 'presigning',
                progressPercent: 2,
                errorMessage: undefined,
              }
            : row
        )
      );

      const presign = await presignCentralLibraryPdfUpload({
        actor_role: actorRole,
        resource_id: targetResourceId,
        filename: qItem.file.name,
        volume: qItem.volume,
      });

      if (!presign.ok || !presign.upload_url || !presign.s3_key) {
        setUploadQueue((prev) =>
          prev.map((row) =>
            row.localId === qItem.localId
              ? {
                  ...row,
                  status: 'error',
                  errorMessage: presign.error || 'تعذر تجهيز رابط الرفع.',
                }
              : row
          )
        );
        continue;
      }

      setUploadQueue((prev) =>
        prev.map((row) =>
          row.localId === qItem.localId ? { ...row, status: 'uploading' } : row
        )
      );

      const putRes = await uploadPdfDirectlyToS3(
        presign.upload_url,
        qItem.file,
        ({ percent, loaded, total }) => {
          setUploadQueue((prev) =>
            prev.map((row) =>
              row.localId === qItem.localId
                ? {
                    ...row,
                    progressPercent: percent,
                    uploadedBytes: loaded,
                    totalBytes: total,
                  }
                : row
            )
          );
        }
      );

      if (!putRes.ok) {
        setUploadQueue((prev) =>
          prev.map((row) =>
            row.localId === qItem.localId
              ? {
                  ...row,
                  status: 'error',
                  errorMessage: putRes.error || 'فشل الرفع المباشر إلى S3.',
                }
              : row
          )
        );
        continue;
      }

      setUploadQueue((prev) =>
        prev.map((row) =>
          row.localId === qItem.localId
            ? { ...row, status: 'finalizing', progressPercent: 100 }
            : row
        )
      );

      const finalize = await finalizeCentralLibraryPdfUpload({
        actor_role: actorRole,
        resource_id: targetResourceId,
        s3_key: presign.s3_key,
        filename: qItem.file.name,
        volume: presign.volume || qItem.volume,
        description: qItem.description.trim() || undefined,
      });

      if (!finalize.ok) {
        setUploadQueue((prev) =>
          prev.map((row) =>
            row.localId === qItem.localId
              ? {
                  ...row,
                  status: 'error',
                  errorMessage: finalize.error || 'فشل تسجيل الملف في آدم برايم.',
                }
              : row
          )
        );
        continue;
      }

      successCount += 1;
      setUploadQueue((prev) =>
        prev.map((row) =>
          row.localId === qItem.localId
            ? {
                ...row,
                status: 'done',
                progressPercent: 100,
                calculatedPages: finalize.total_pages || finalize.pages,
              }
            : row
        )
      );
      setExistingFiles((prev) => [
        ...prev,
        {
          dig_id: finalize.dig_id,
          volume: finalize.volume || qItem.volume,
          name: qItem.file.name,
          pages: finalize.total_pages || finalize.pages || null,
          total_pages: finalize.total_pages || finalize.pages || null,
        },
      ]);
      setLocalHasAnyCover(true);
    }

    setIsUploadingBatch(false);
    if (successCount > 0) {
      const msg = `✓ تم رفع وتسجيل ${successCount} مجلد PDF في Amazon S3 وآدم برايم بنجاح.`;
      setSuccessMsg(msg);
      onSaved(msg, targetResourceId);
    }
  };

  const handleConfirmDeleteVolume = async (fileItem: CentralLibraryFileItem) => {
    const digId = fileItem.dig_id;
    if (digId === null || digId === undefined || !form.resource_id.trim()) {
      return;
    }
    const digKey = String(digId);
    setDeletingDigId(digKey);
    setErrorMsg(null);
    const res = await deleteCentralLibraryPdfVolume({
      actor_role: actorRole,
      resource_id: form.resource_id.trim(),
      dig_id: digId,
      delete_from_s3: false,
    });
    setDeletingDigId(null);
    setConfirmDeleteDigId(null);

    if (!res.ok) {
      setErrorMsg(res.error || 'تعذر حذف مجلد الـ PDF من القاعدة.');
      return;
    }

    setExistingFiles((prev) =>
      prev.filter((row) => String(row.dig_id ?? '') !== digKey)
    );
    const msg =
      res.message || '✓ تم حذف مجلد الـ PDF الخاطئ وتحديث قائمة المجلدات فوراً.';
    setSuccessMsg(msg);
    onSaved(msg, form.resource_id.trim());
  };

  const TABS: Array<{
    key: ResourceModalTabKey;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      key: 'identity',
      label: '1. الهوية والتأليف والغلاف',
      icon: <BookOpen className="w-3.5 h-3.5" />,
    },
    {
      key: 'edition',
      label: '2. الطبعة والنشر والحيازة',
      icon: <Layers className="w-3.5 h-3.5" />,
    },
    {
      key: 'compass_coding',
      label: '3. 🧭 الترميز البحثي والبوصلة',
      icon: <Compass className="w-3.5 h-3.5" />,
      badge:
        form.tags.length +
        form.linked_adam_segments.length +
        form.country_ids.length,
    },
    {
      key: 'review_rights',
      label: '4. المراجعة والحقوق والروابط',
      icon: <ShieldCheck className="w-3.5 h-3.5" />,
      badge: form.related_resources.length,
    },
    {
      key: 'pdf_volumes',
      label: '5. مجلدات الـ PDF على S3',
      icon: <Upload className="w-3.5 h-3.5" />,
      badge: existingFiles.length + uploadQueue.length,
    },
  ];

  const inputClass =
    'w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F] transition-colors';
  const labelClass = 'block text-[11.5px] font-display font-bold text-[#1F1F1C]/80 mb-1';

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-[#1F1F1C]/50 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      onClick={() => {
        if (!isSaving && !isUploadingBatch && !isUploadingCover) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="نافذة إضافة وتعديل المصدر الشاملة"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[93dvh] rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] shadow-2xl flex flex-col overflow-hidden my-auto"
      >
        {/* Modal Header */}
        <header className="px-5 sm:px-6 py-4 bg-[#F5F1E8] border-b border-[#D8C7B2] flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-0.5 min-w-0">
            <h2 className="text-base sm:text-lg font-display font-extrabold text-[#1F1F1C]">
              {form.resource_id
                ? `تعديل بطاقة المصدر الشاملة — ${form.title || 'مصدر مرجعي'}`
                : 'إضافة مصدر مرجعي جديد إلى آدم برايم وجذوري'}
            </h2>
            <p className="text-[11.5px] text-[#1F1F1C]/65">
              نموذج ثنائي الاتجاه يغطي 100% من جداول آدم برايم (الهوية، الطبعة،
              الترميز الجغرافي والقبلي للبوصلة، الحقوق، والرفع المباشر إلى S3).
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving || isUploadingBatch || isUploadingCover}
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="w-9 h-9 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] flex items-center justify-center text-[#1F1F1C] cursor-pointer disabled:opacity-45 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* 5-Tab Bar */}
        <nav
          aria-label="أقسام بطاقة المصدر"
          className="px-4 sm:px-6 py-2.5 bg-[#F5F1E8]/70 border-b border-[#D8C7B2] flex items-center gap-1.5 overflow-x-auto shrink-0"
        >
          {TABS.map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#D97757] text-[#FAF7F2] shadow-2xs'
                    : 'bg-[#FAF7F2] hover:bg-[#E8DED2] text-[#1F1F1C]/80 border border-[#D8C7B2]/80'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
                {typeof t.badge === 'number' && t.badge > 0 && (
                  <span
                    className={`font-mono tabular-nums text-[10.5px] font-extrabold ${
                      active ? 'text-[#FAF7F2]' : 'text-[#9A6B2F]'
                    }`}
                  >
                    ({t.badge})
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Scrollable Tab Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {errorMsg && (
            <div className="rounded-xl bg-[#FDF1EE] border border-[#D97757]/50 px-4 py-2.5 text-xs font-bold text-[#A84327] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl bg-[#EDF5F0] border border-[#2E5239]/35 px-4 py-2.5 text-xs font-bold text-[#2E5239] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* =================================================================
              TAB 1: الهوية والتأليف والغلاف
          ================================================================== */}
          {activeTab === 'identity' && (
            <div className="space-y-5">
              {/* Top Split: Cover Preview + Core Identity */}
              <div className="flex flex-col sm:flex-row items-start gap-5 rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4">
                <div className="flex flex-col items-center gap-2 shrink-0">
                  <HeritageBookCoverFrame
                    resourceId={form.resource_id}
                    title={form.title || 'عنوان المصدر الجديد'}
                    author={form.author}
                    hasCustomCover={localHasCustomCover}
                    hasAnyCover={localHasAnyCover}
                    cacheBuster={localCoverTick}
                    previewObjectUrl={pendingCoverPreviewUrl}
                    canUploadCover={true}
                    isUploadingCover={isUploadingCover}
                    onSelectCoverFile={handleCoverFilePicked}
                    size="modal"
                  />
                  <span className="text-[10.5px] text-[#1F1F1C]/60 text-center max-w-[140px]">
                    {form.resource_id
                      ? 'يُرفع الغلاف فوراً إلى S3 وآدم برايم'
                      : 'سيُرفع الغلاف المختار تلقائياً عند الحفظ'}
                  </span>
                </div>

                <div className="flex-1 w-full space-y-3">
                  <div>
                    <label htmlFor="res-title" className={labelClass}>
                      عنوان المصدر المرجعي *
                    </label>
                    <input
                      id="res-title"
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) => updateField('title', e.target.value)}
                      placeholder="مثال: جمهرة أنساب العرب"
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="res-type" className={labelClass}>
                        نوع المصدر
                      </label>
                      <select
                        id="res-type"
                        value={form.type}
                        onChange={(e) => updateField('type', e.target.value)}
                        className={inputClass}
                      >
                        {SOURCE_TYPES.map((st) => (
                          <option key={st.value} value={st.value}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="res-subtype" className={labelClass}>
                        النوع الفرعي (Subtype)
                      </label>
                      <input
                        id="res-subtype"
                        type="text"
                        list="central-lib-subtypes"
                        value={form.subtype}
                        onChange={(e) => updateField('subtype', e.target.value)}
                        placeholder="مثال: معجم، تاريخ، أنساب..."
                        className={inputClass}
                      />
                      <datalist id="central-lib-subtypes">
                        {lookups.subtypes.map((s) => (
                          <option key={s} value={s} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label htmlFor="res-lang" className={labelClass}>
                        اللغة
                      </label>
                      <input
                        id="res-lang"
                        type="text"
                        value={form.language}
                        onChange={(e) => updateField('language', e.target.value)}
                        placeholder="العربية"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="res-cat" className={labelClass}>
                        التصنيف الرئيسي
                      </label>
                      <input
                        id="res-cat"
                        type="text"
                        list="central-lib-categories"
                        value={form.book_category}
                        onChange={(e) =>
                          updateField('book_category', e.target.value)
                        }
                        placeholder="مثال: أنساب وقبائل / تاريخ وتراجم"
                        className={inputClass}
                      />
                      <datalist id="central-lib-categories">
                        {lookups.categories.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label htmlFor="res-subcat" className={labelClass}>
                        التصنيف الفرعي
                      </label>
                      <input
                        id="res-subcat"
                        type="text"
                        value={form.book_subcategory}
                        onChange={(e) =>
                          updateField('book_subcategory', e.target.value)
                        }
                        placeholder="مثال: أنساب الجزيرة العربية"
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Possession Format Multi-Toggle */}
              <div className="space-y-2">
                <span className={labelClass}>شكل الحيازة (Possession Format)</span>
                <div className="flex flex-wrap items-center gap-2">
                  {Array.from(
                    new Set([
                      ...lookups.possession_formats,
                      ...form.possession_format,
                    ])
                  ).map((fmt) => {
                    const active = form.possession_format.includes(fmt);
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => togglePossessionFormat(fmt)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#9A6B2F] text-[#FAF7F2] border-[#9A6B2F]'
                            : 'bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#1F1F1C] border-[#D8C7B2]'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {fmt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Authorship, Verification, Translation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="res-author" className={labelClass}>
                    المؤلف
                  </label>
                  <input
                    id="res-author"
                    type="text"
                    value={form.author}
                    onChange={(e) => updateField('author', e.target.value)}
                    placeholder="ابن حزم الأندلسي"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="res-verifier" className={labelClass}>
                    المحقق / المراجع العلمي
                  </label>
                  <input
                    id="res-verifier"
                    type="text"
                    value={form.editor_verifier}
                    onChange={(e) =>
                      updateField('editor_verifier', e.target.value)
                    }
                    placeholder="عبد السلام هارون"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="res-translators" className={labelClass}>
                    المترجمون
                  </label>
                  <input
                    id="res-translators"
                    type="text"
                    value={form.translators}
                    onChange={(e) => updateField('translators', e.target.value)}
                    placeholder="إن كان مترجماً..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="res-transcribers" className={labelClass}>
                    الناسخون / جودة المشجرة
                  </label>
                  <input
                    id="res-transcribers"
                    type="text"
                    value={form.transcribers}
                    onChange={(e) => updateField('transcribers', e.target.value)}
                    placeholder="اسم الناسخ (للمخطوطات)"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Description & Golden Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="res-desc" className={labelClass}>
                    الوصف العام للمصدر
                  </label>
                  <textarea
                    id="res-desc"
                    rows={3}
                    value={form.description}
                    onChange={(e) => updateField('description', e.target.value)}
                    placeholder="نبذة وصفية عن محتوى الكتاب وقيمته في علم الأنساب..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="res-golden" className={labelClass}>
                    البطاقة الذهبية (Golden Notes)
                  </label>
                  <textarea
                    id="res-golden"
                    rows={3}
                    value={form.golden_notes}
                    onChange={(e) => updateField('golden_notes', e.target.value)}
                    placeholder="تنبيهات نقدية ومنهجية عالية الأهمية للباحثين..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="res-other-id" className={labelClass}>
                    تعريفات أو أسماء أخرى للكتاب
                  </label>
                  <input
                    id="res-other-id"
                    type="text"
                    value={form.other_identifications}
                    onChange={(e) =>
                      updateField('other_identifications', e.target.value)
                    }
                    placeholder="الأسماء المرادفة أو المختصرة في فهارس التراث"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="res-tree-qual" className={labelClass}>
                    تقييم جودة المشجرة / المخطوط (إن وجد)
                  </label>
                  <input
                    id="res-tree-qual"
                    type="text"
                    value={form.tree_quality}
                    onChange={(e) => updateField('tree_quality', e.target.value)}
                    placeholder="مثال: عالية الدقة / أصل نادر"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 2: الطبعة والنشر والحيازة
          ================================================================== */}
          {activeTab === 'edition' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="res-edition" className={labelClass}>
                    الطبعة (Edition)
                  </label>
                  <input
                    id="res-edition"
                    type="text"
                    value={form.edition}
                    onChange={(e) => updateField('edition', e.target.value)}
                    placeholder="مثال: الطبعة الخامسة المنقحة"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="res-edition-num" className={labelClass}>
                    رقم الطبعة
                  </label>
                  <input
                    id="res-edition-num"
                    type="text"
                    value={form.edition_number}
                    onChange={(e) =>
                      updateField('edition_number', e.target.value)
                    }
                    placeholder="مثال: 5"
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="res-edition-date" className={labelClass}>
                    تاريخ الطبعة
                  </label>
                  <input
                    id="res-edition-date"
                    type="text"
                    value={form.edition_date}
                    onChange={(e) => updateField('edition_date', e.target.value)}
                    placeholder="مثال: 1425هـ / 2004م"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="res-publishers" className={labelClass}>
                    دار النشر
                  </label>
                  <input
                    id="res-publishers"
                    type="text"
                    value={form.publishers}
                    onChange={(e) => updateField('publishers', e.target.value)}
                    placeholder="دار المعارف / دار الكتب العلمية"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="res-place" className={labelClass}>
                    مكان النشر
                  </label>
                  <input
                    id="res-place"
                    type="text"
                    value={form.place_of_publication}
                    onChange={(e) =>
                      updateField('place_of_publication', e.target.value)
                    }
                    placeholder="الرياض / القاهرة / بيروت"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="res-pub-year" className={labelClass}>
                    سنة النشر
                  </label>
                  <input
                    id="res-pub-year"
                    type="text"
                    value={form.pub_year}
                    onChange={(e) => updateField('pub_year', e.target.value)}
                    placeholder="1982"
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="res-distributors" className={labelClass}>
                    الموزع
                  </label>
                  <input
                    id="res-distributors"
                    type="text"
                    value={form.distributors}
                    onChange={(e) => updateField('distributors', e.target.value)}
                    placeholder="اسم الموزع (إن وجد)"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="res-vols-meta" className={labelClass}>
                    عدد الأجزاء (المسجل)
                  </label>
                  <input
                    id="res-vols-meta"
                    type="text"
                    value={form.number_of_volumes_meta}
                    onChange={(e) =>
                      updateField('number_of_volumes_meta', e.target.value)
                    }
                    placeholder="مثال: 4"
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="res-pages-meta" className={labelClass}>
                    عدد الصفحات (المسجل)
                  </label>
                  <input
                    id="res-pages-meta"
                    type="text"
                    value={form.number_of_pages_meta}
                    onChange={(e) =>
                      updateField('number_of_pages_meta', e.target.value)
                    }
                    placeholder="مثال: 650"
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="res-isbn" className={labelClass}>
                    الرقم العالمي (ISBN)
                  </label>
                  <input
                    id="res-isbn"
                    type="text"
                    dir="ltr"
                    value={form.isbn}
                    onChange={(e) => updateField('isbn', e.target.value)}
                    placeholder="978-..."
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="res-nat-isbn" className={labelClass}>
                    الرقم الوطني (National ISBN)
                  </label>
                  <input
                    id="res-nat-isbn"
                    type="text"
                    dir="ltr"
                    value={form.national_isbn}
                    onChange={(e) =>
                      updateField('national_isbn', e.target.value)
                    }
                    placeholder="رقم الإيداع الوطني"
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="res-possible-loc" className={labelClass}>
                    مواضع توافر النسخة الورقية / المكتبات
                  </label>
                  <input
                    id="res-possible-loc"
                    type="text"
                    value={form.possible_locations}
                    onChange={(e) =>
                      updateField('possible_locations', e.target.value)
                    }
                    placeholder="مكتبة الملك فهد الوطنية..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="res-notes" className={labelClass}>
                  الملاحظات العامة والأرشيفية
                </label>
                <textarea
                  id="res-notes"
                  rows={3}
                  value={form.notes}
                  onChange={(e) => updateField('notes', e.target.value)}
                  placeholder="أي ملاحظات حول الفهرسة أو النسخة أو نواقص التصوير..."
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 3: 🧭 الترميز البحثي ومحفزات البوصلة
          ================================================================== */}
          {activeTab === 'compass_coding' && (
            <div className="space-y-5">
              {/* 3.1 Geographic Scope (geo_arcs + countries) */}
              <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-display font-extrabold text-[#1F1F1C]">
                  <MapPin className="w-4 h-4 text-[#9A6B2F]" />
                  <span>النطاق الجغرافي (Arc Group + الدول)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="res-arc-1" className={labelClass}>
                      النطاق الجغرافي — المستوى 1
                    </label>
                    <select
                      id="res-arc-1"
                      value={form.arc_level_1_id}
                      onChange={(e) => {
                        updateField('arc_level_1_id', e.target.value);
                        updateField('arc_level_2_id', '');
                      }}
                      className={inputClass}
                    >
                      <option value="">— اختر النطاق الرئيسي —</option>
                      {lookups.geo_arcs_level_1.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="res-arc-2" className={labelClass}>
                      النطاق الجغرافي — المستوى 2
                    </label>
                    <select
                      id="res-arc-2"
                      value={form.arc_level_2_id}
                      onChange={(e) =>
                        updateField('arc_level_2_id', e.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">— اختر النطاق الفرعي —</option>
                      {filteredGeoLevel2.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.full_path || g.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="res-country-txt" className={labelClass}>
                      الدولة / الإقليم (نصي)
                    </label>
                    <input
                      id="res-country-txt"
                      type="text"
                      value={form.country}
                      onChange={(e) => updateField('country', e.target.value)}
                      placeholder="المملكة العربية السعودية / اليمن / مصر..."
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Multi-select Countries from Adam Prime lookup */}
                {lookups.countries.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11.5px] font-display font-bold text-[#1F1F1C]/80 inline-flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5 text-[#9A6B2F]" />
                        <span>الدول المرتبطة في قاعدة آدم برايم</span>
                      </span>
                      <input
                        type="text"
                        value={countrySearch}
                        onChange={(e) => setCountrySearch(e.target.value)}
                        placeholder="تصفية قائمة الدول..."
                        className="w-44 rounded-lg bg-[#FDFBF7] border border-[#D8C7B2] px-2.5 py-1 text-[11px] text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl bg-[#FDFBF7] border border-[#D8C7B2]/80">
                      {filteredCountries.map((c) => {
                        const selected = form.country_ids.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => toggleCountryId(c.id, c.name)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                              selected
                                ? 'bg-[#2E5239] text-[#FAF7F2] border-[#2E5239]'
                                : 'bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#1F1F1C] border-[#D8C7B2]'
                            }`}
                          >
                            {selected ? '✓ ' : '+ '}
                            {c.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 3.2 Tribal & Family Coding (Segmentary + Live Adam Tree Search) */}
              <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-display font-extrabold text-[#1F1F1C]">
                    🧬 الترميز النسبي (القبائل والعائلات وربط عقد شجرة آدم)
                  </span>
                  <span className="text-[11px] text-[#9A6B2F] font-bold tabular-nums">
                    {form.linked_adam_segments.length} عقدة مرتبطة
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="res-seg-b0" className={labelClass}>
                      ترميز B0 (القبيلة/الجذر الأساسي)
                    </label>
                    <input
                      id="res-seg-b0"
                      type="text"
                      value={form.segmentary_B0}
                      onChange={(e) =>
                        updateField('segmentary_B0', e.target.value)
                      }
                      placeholder="مثال: قريش / تميم / قحطان"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="res-seg-mf" className={labelClass}>
                      ترميز MF (الفروع الرئيسية)
                    </label>
                    <input
                      id="res-seg-mf"
                      type="text"
                      value={form.segmentary_MF}
                      onChange={(e) =>
                        updateField('segmentary_MF', e.target.value)
                      }
                      placeholder="فروع وعشائر..."
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="res-seg-mm" className={labelClass}>
                      ترميز MM (الأسر والبطون)
                    </label>
                    <input
                      id="res-seg-mm"
                      type="text"
                      value={form.segmentary_MM}
                      onChange={(e) =>
                        updateField('segmentary_MM', e.target.value)
                      }
                      placeholder="أسر وبيوتات..."
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Live Adam Tree Segment Picker */}
                <div className="space-y-2 pt-1">
                  <label htmlFor="adam-seg-search" className={labelClass}>
                    ربط مباشر بعقد «شجرة آدم» (segment_node_ids) لتغذية بوصلة الترشيح
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#1F1F1C]/45 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="adam-seg-search"
                      type="text"
                      value={adamSearchQuery}
                      onChange={(e) => setAdamSearchQuery(e.target.value)}
                      placeholder="ابحث باسم قبيلة أو أسرة في شجرة آدم لإضافتها..."
                      className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] pr-9 pl-9 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                    />
                    {isSearchingAdam && (
                      <Loader2 className="w-3.5 h-3.5 text-[#9A6B2F] animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
                    )}
                  </div>

                  {adamSearchResults.length > 0 && (
                    <div className="max-h-40 overflow-y-auto divide-y divide-[#D8C7B2]/60 rounded-xl border border-[#D8C7B2] bg-[#FDFBF7]">
                      {adamSearchResults.map((node) => {
                        const already = form.linked_adam_segments.some(
                          (s) => s.node_id === node.node_id
                        );
                        return (
                          <button
                            key={node.node_id}
                            type="button"
                            disabled={already}
                            onClick={() => addAdamSegment(node)}
                            className="w-full px-3 py-2 text-right hover:bg-[#FAF5E8] disabled:opacity-50 flex items-center justify-between gap-2 text-xs cursor-pointer"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-[#1F1F1C]">
                                {node.name}
                              </span>
                              {node.parent_name && (
                                <span className="text-[11px] text-[#1F1F1C]/60 mr-2">
                                  ({node.parent_name})
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-bold text-[#9A6B2F] shrink-0">
                              {already ? 'مرتبطة ✓' : '+ ربط'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {form.linked_adam_segments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {form.linked_adam_segments.map((seg) => (
                        <span
                          key={seg.node_id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF5E8] border border-[#C8A66B] text-xs font-bold text-[#1F1F1C]"
                        >
                          <span>{seg.name}</span>
                          <span className="text-[10px] font-mono text-[#9A6B2F]">
                            #{seg.node_id}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeAdamSegment(seg.node_id)}
                            aria-label={`إزالة ${seg.name}`}
                            className="text-[#1F1F1C]/45 hover:text-[#A84327] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 3.3 Interactive Tags Editor with Live Autocomplete */}
              <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-display font-extrabold text-[#1F1F1C] inline-flex items-center gap-1.5">
                    <Tag className="w-4 h-4 text-[#D97757]" />
                    <span>الوسوم البحثية (Tags)</span>
                  </span>
                  <span className="text-[11px] text-[#1F1F1C]/60 tabular-nums">
                    {form.tags.length} وسم
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addTag(tagInput);
                        }
                      }}
                      placeholder="اكتب وسماً للبحث في اقتراحات آدم برايم أو اضغط Enter لإضافته..."
                      className={inputClass}
                    />
                    {isLoadingTags && (
                      <Loader2 className="w-3.5 h-3.5 text-[#9A6B2F] animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => addTag(tagInput)}
                    className="px-3.5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] text-xs font-display font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة وسم</span>
                  </button>
                </div>

                {/* Selected Tags */}
                {form.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {form.tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FDFBF7] border border-[#D97757]/60 text-xs font-bold text-[#1F1F1C]"
                      >
                        <span>#{t}</span>
                        <button
                          type="button"
                          onClick={() => removeTag(t)}
                          aria-label={`حذف وسم ${t}`}
                          className="text-[#1F1F1C]/45 hover:text-[#A84327] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Autocomplete Suggestions from Lookups */}
                {tagSuggestions.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] text-[#1F1F1C]/60 block">
                      اقتراحات سريعة من وسوم آدم برايم:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {tagSuggestions
                        .filter((sug) => !form.tags.includes(sug.name))
                        .slice(0, 14)
                        .map((sug) => (
                          <button
                            key={sug.name}
                            type="button"
                            onClick={() => addTag(sug.name)}
                            className="px-2.5 py-1 rounded-lg bg-[#FDFBF7] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[11px] font-bold text-[#1F1F1C]/80 cursor-pointer transition-colors"
                          >
                            + {sug.name}
                            {sug.count ? ` (${sug.count})` : ''}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 4: المراجعة والحقوق والروابط
          ================================================================== */}
          {activeTab === 'review_rights' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="res-review-status" className={labelClass}>
                    حالة مراجعة المصدر
                  </label>
                  <select
                    id="res-review-status"
                    value={form.review_status}
                    onChange={(e) =>
                      updateField('review_status', e.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="">— غير محددة —</option>
                    {Array.from(
                      new Set([
                        ...lookups.review_statuses,
                        ...(form.review_status ? [form.review_status] : []),
                      ])
                    ).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="res-reviewers" className={labelClass}>
                    أسماء المراجعين
                  </label>
                  <input
                    id="res-reviewers"
                    type="text"
                    value={form.reviewers}
                    onChange={(e) => updateField('reviewers', e.target.value)}
                    placeholder="أسماء المراجعين العلميين..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="res-cr-req" className={labelClass}>
                    هل حقوق التأليف والنشر مطلوبة؟
                  </label>
                  <select
                    id="res-cr-req"
                    value={form.copyrights_required}
                    onChange={(e) =>
                      updateField(
                        'copyrights_required',
                        e.target.value as '' | 'true' | 'false'
                      )
                    }
                    className={inputClass}
                  >
                    <option value="">غير محدد</option>
                    <option value="true">نعم — مطلوبة</option>
                    <option value="false">لا — ملكية عامة / غير مطلوبة</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="res-cr-owned" className={labelClass}>
                    هل لدينا حقوق طبع ونشر / ترخيص؟
                  </label>
                  <select
                    id="res-cr-owned"
                    value={form.copyrights}
                    onChange={(e) =>
                      updateField(
                        'copyrights',
                        e.target.value as '' | 'true' | 'false'
                      )
                    }
                    className={inputClass}
                  >
                    <option value="">غير محدد</option>
                    <option value="true">نعم — مرخّص للمركز</option>
                    <option value="false">لا</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="res-cr-details" className={labelClass}>
                  تفاصيل حقوق التأليف والنشر
                </label>
                <textarea
                  id="res-cr-details"
                  rows={2}
                  value={form.copyright_details}
                  onChange={(e) =>
                    updateField('copyright_details', e.target.value)
                  }
                  placeholder="تفاصيل جهة الإصدار أو الإذن الخطي أو شروط الاستخدام..."
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="res-ext-url" className={labelClass}>
                  عنوان URL الخارجي (المرجع الإلكتروني)
                </label>
                <div className="relative">
                  <ExternalLink className="w-3.5 h-3.5 text-[#1F1F1C]/45 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="res-ext-url"
                    type="url"
                    dir="ltr"
                    value={form.external_url}
                    onChange={(e) => updateField('external_url', e.target.value)}
                    placeholder="https://..."
                    className={`${inputClass} pl-9`}
                  />
                </div>
              </div>

              {/* Related Resources Picker */}
              <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-display font-extrabold text-[#1F1F1C] inline-flex items-center gap-1.5">
                    <Link2 className="w-4 h-4 text-[#9A6B2F]" />
                    <span>المصادر ذات الصلة (related_resource_ids)</span>
                  </span>
                  <span className="text-[11px] text-[#1F1F1C]/60 tabular-nums">
                    {form.related_resources.length} مصدر مرتبط
                  </span>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#1F1F1C]/45 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={relatedSearchQuery}
                    onChange={(e) => setRelatedSearchQuery(e.target.value)}
                    placeholder="ابحث في المكتبة المركزية لربط شروح أو مختصرات أو طبعات ذات صلة..."
                    className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] pr-9 pl-9 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                  />
                  {isSearchingRelated && (
                    <Loader2 className="w-3.5 h-3.5 text-[#9A6B2F] animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
                  )}
                </div>

                {relatedSearchResults.length > 0 && (
                  <div className="max-h-40 overflow-y-auto divide-y divide-[#D8C7B2]/60 rounded-xl border border-[#D8C7B2] bg-[#FDFBF7]">
                    {relatedSearchResults.map((cand) => {
                      const already = form.related_resources.some(
                        (r) => r.resource_id === cand.resource_id
                      );
                      return (
                        <button
                          key={cand.resource_id}
                          type="button"
                          disabled={already}
                          onClick={() => addRelatedResource(cand)}
                          className="w-full px-3 py-2 text-right hover:bg-[#FAF5E8] disabled:opacity-50 flex items-center justify-between gap-2 text-xs cursor-pointer"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-bold text-[#1F1F1C]">
                              {cand.title}
                            </span>
                            {cand.author && (
                              <span className="text-[11px] text-[#1F1F1C]/60 mr-2">
                                — {cand.author}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-bold text-[#9A6B2F] shrink-0">
                            {already ? 'مرتبط ✓' : '+ ربط'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {form.related_resources.length > 0 && (
                  <div className="divide-y divide-[#D8C7B2]/60 rounded-xl border border-[#D8C7B2] bg-[#FDFBF7]">
                    {form.related_resources.map((rel) => (
                      <div
                        key={rel.resource_id}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-bold text-[#1F1F1C] truncate">
                          {rel.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeRelatedResource(rel.resource_id)}
                          className="text-[11px] font-bold text-[#A84327] hover:underline cursor-pointer shrink-0"
                        >
                          فك الربط
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 5: مجلدات الـ PDF على Amazon S3
          ================================================================== */}
          {activeTab === 'pdf_volumes' && (
            <div className="space-y-4">
              {/* Existing Digitized Volumes */}
              {existingFiles.length > 0 && (
                <div className="space-y-2">
                  <span className={labelClass}>
                    المجلدات المرقمنة المسجلة حالياً ({existingFiles.length})
                  </span>
                  <div className="divide-y divide-[#D8C7B2]/60 rounded-xl border border-[#D8C7B2] bg-[#F5F1E8]">
                    {existingFiles.map((f, idx) => {
                      const hasDigId =
                        f.dig_id !== null && f.dig_id !== undefined;
                      const digKey = hasDigId ? String(f.dig_id) : '';
                      const isConfirming =
                        hasDigId && confirmDeleteDigId === digKey;
                      const isDeleting = hasDigId && deletingDigId === digKey;

                      return (
                        <div
                          key={`${f.dig_id || idx}`}
                          className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <FileText className="w-4 h-4 text-[#2E5239] shrink-0" />
                            <span className="font-display font-extrabold text-[#D97757] tabular-nums shrink-0">
                              {f.label || `المجلد ${f.volume || idx + 1}`}
                            </span>
                            <span className="font-mono text-[11px] text-[#1F1F1C]/80 truncate">
                              {f.name || f.filename || 'PDF'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            {(f.total_pages || f.pages) && (
                              <span className="font-mono tabular-nums text-[11px] font-bold text-[#2E5239]">
                                {Number(f.total_pages || f.pages).toLocaleString(
                                  'en-US'
                                )}{' '}
                                صفحة
                              </span>
                            )}

                            {hasDigId && form.resource_id && (
                              isConfirming ? (
                                <div className="inline-flex items-center gap-1.5 bg-[#FDF1EE] border border-[#D97757] rounded-lg px-2 py-1">
                                  <span className="text-[10.5px] font-bold text-[#A84327] whitespace-nowrap">
                                    تأكيد الحذف؟
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() =>
                                      void handleConfirmDeleteVolume(f)
                                    }
                                    className="px-2 py-0.5 rounded bg-[#A84327] hover:bg-[#8E351D] text-[#FAF7F2] text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                  >
                                    {isDeleting && (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    )}
                                    <span>نعم، احذف</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setConfirmDeleteDigId(null)}
                                    className="px-1.5 py-0.5 rounded bg-[#FAF7F2] border border-[#D8C7B2] text-[10.5px] font-bold text-[#1F1F1C] cursor-pointer whitespace-nowrap"
                                  >
                                    إلغاء
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={Boolean(deletingDigId)}
                                  onClick={() => setConfirmDeleteDigId(digKey)}
                                  className="px-2.5 py-1 rounded-lg bg-[#FDF1EE] hover:bg-[#F7E3DA] border border-[#D97757]/50 text-[#A84327] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-45 whitespace-nowrap"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>حذف المجلد</span>
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Direct S3 Drag-and-Drop Multi-Volume Uploader */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFiles(true);
                }}
                onDragLeave={() => setIsDraggingFiles(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFiles(false);
                  if (e.dataTransfer.files?.length) {
                    appendPdfFiles(e.dataTransfer.files);
                  }
                }}
                onClick={() => pdfFileInputRef.current?.click()}
                className={`rounded-2xl border-2 border-dashed p-7 text-center cursor-pointer transition-colors ${
                  isDraggingFiles
                    ? 'border-[#D97757] bg-[#FAF3EC]'
                    : 'border-[#D8C7B2] bg-[#F5F1E8]/70 hover:border-[#9A6B2F]'
                }`}
              >
                <input
                  ref={pdfFileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      appendPdfFiles(e.target.files);
                    }
                    e.target.value = '';
                  }}
                />
                <Upload className="w-7 h-7 text-[#D97757] mx-auto mb-2" />
                <p className="text-xs sm:text-sm font-display font-extrabold text-[#1F1F1C]">
                  اسحب ملفات PDF هنا أو اضغط لاختيار مجلد واحد أو عدة مجلدات
                </p>
                <p className="text-[11.5px] text-[#1F1F1C]/60 mt-1">
                  رفع مباشر إلى Amazon S3 بشريط تقدم حي وحساب آلي لعدد الصفحات وتسجيل فوري في آدم برايم
                </p>
              </div>

              {/* Upload Queue with Live Progress Bars */}
              {uploadQueue.length > 0 && (
                <div className="space-y-2.5">
                  {uploadQueue.map((q) => (
                    <div
                      key={q.localId}
                      className="rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-[#1F1F1C] truncate">
                            {q.file.name}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[#1F1F1C]/60">
                            {formatBytes(q.uploadedBytes)} /{' '}
                            {formatBytes(q.totalBytes)}
                            {q.calculatedPages
                              ? ` · ${q.calculatedPages} صفحة`
                              : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <label className="text-[11px] font-bold text-[#1F1F1C]/70">
                            المجلد:
                          </label>
                          <input
                            type="number"
                            min={1}
                            disabled={q.status !== 'pending' && q.status !== 'error'}
                            value={q.volume}
                            onChange={(e) => {
                              const v = Math.max(
                                1,
                                parseInt(e.target.value || '1', 10)
                              );
                              setUploadQueue((prev) =>
                                prev.map((r) =>
                                  r.localId === q.localId
                                    ? { ...r, volume: v }
                                    : r
                                )
                              );
                            }}
                            className="w-16 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] px-2 py-1 text-xs font-mono text-center font-bold"
                          />
                          {(q.status === 'pending' || q.status === 'error') && (
                            <button
                              type="button"
                              onClick={() =>
                                setUploadQueue((prev) =>
                                  prev.filter((r) => r.localId !== q.localId)
                                )
                              }
                              aria-label="إزالة الملف"
                              className="p-1 text-[#1F1F1C]/50 hover:text-[#A84327] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1">
                        <div className="w-full h-2 rounded-full bg-[#E8DED2] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-200 ${
                              q.status === 'error'
                                ? 'bg-[#A84327]'
                                : q.status === 'done'
                                ? 'bg-[#2E5239]'
                                : 'bg-[#D97757]'
                            }`}
                            style={{ width: `${q.progressPercent}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span
                            className={
                              q.status === 'error'
                                ? 'text-[#A84327]'
                                : q.status === 'done'
                                ? 'text-[#2E5239]'
                                : 'text-[#9A6B2F]'
                            }
                          >
                            {q.status === 'pending' && 'جاهز للرفع المباشر'}
                            {q.status === 'presigning' &&
                              'جارٍ تجهيز رابط Amazon S3...'}
                            {q.status === 'uploading' &&
                              `جارٍ الرفع المباشر (${q.progressPercent}%)...`}
                            {q.status === 'finalizing' &&
                              'جارٍ حساب الصفحات والتسجيل في آدم برايم...'}
                            {q.status === 'done' &&
                              `✓ اكتمل التسجيل${
                                q.calculatedPages
                                  ? ` (${q.calculatedPages} صفحة)`
                                  : ''
                              }`}
                            {q.status === 'error' &&
                              (q.errorMessage || 'فشل الرفع')}
                          </span>
                          <span className="font-mono tabular-nums text-[#1F1F1C]/70">
                            {q.progressPercent}%
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={
                        isUploadingBatch ||
                        !uploadQueue.some(
                          (q) => q.status === 'pending' || q.status === 'error'
                        )
                      }
                      onClick={() => void handleStartBatchPdfUpload()}
                      className="px-5 py-2.5 rounded-xl bg-[#2E5239] hover:bg-[#23412C] disabled:opacity-50 text-[#FAF7F2] text-xs font-display font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      {isUploadingBatch ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>
                        {isUploadingBatch
                          ? 'جارٍ رفع المجلدات إلى Amazon S3...'
                          : 'بدء الرفع المباشر إلى Amazon S3'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Modal Footer */}
        <footer className="px-5 sm:px-6 py-3.5 bg-[#F5F1E8] border-t border-[#D8C7B2] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={isSaving || isUploadingBatch || isUploadingCover}
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-display font-bold text-[#1F1F1C] cursor-pointer disabled:opacity-45"
          >
            إغلاق
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab !== 'pdf_volumes' && (
              <button
                type="button"
                disabled={isSaving || isUploadingBatch}
                onClick={async () => {
                  const id = await persistResourceMetadata();
                  if (id) setActiveTab('pdf_volumes');
                }}
                className="px-4 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#9A6B2F]/60 text-xs font-display font-bold text-[#9A6B2F] cursor-pointer disabled:opacity-50"
              >
                حفظ والانتقال لرفع الـ PDF
              </button>
            )}

            <button
              type="button"
              disabled={isSaving || isUploadingBatch || isUploadingCover}
              onClick={() => void persistResourceMetadata()}
              className="px-5 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] disabled:opacity-55 text-[#FAF7F2] text-xs font-display font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>
                {isSaving
                  ? 'جارٍ الحفظ الثنائي في آدم برايم...'
                  : 'حفظ كافة بيانات المصدر في آدم برايم وجذوري'}
              </span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
