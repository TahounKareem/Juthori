import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Database,
  Eye,
  FileText,
  Filter,
  FolderGit2,
  Gem,
  Layers,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CorroboratingAlphaEvidence } from '../types/juthori';
import {
  CentralLibraryActorRole,
  CentralLibraryPdfFilter,
  CentralLibraryResourceItem,
  CentralLibraryStats,
  CentralLibrarySyncMeta,
  CentralLibraryUsageFilter,
  canManageCentralLibrary,
  fetchCentralLibraryList,
  finalizeCentralLibraryPdfUpload,
  presignCentralLibraryPdfUpload,
  relinkDuplicateCentralResource,
  resolveCentralLibraryActorRole,
  saveCentralLibraryResource,
  triggerCentralLibrarySync,
  uploadPdfDirectlyToS3,
} from '../services/centralLibraryService';
import { ResearchSourceInspectorDrawer } from './ResearchSourceInspectorDrawer';
import { MasterSourceLinkRecord } from '../services/masterSourceLinksService';
import { forceScrollToTop } from '../utils/scrollToTop';

interface CentralSourcesLibraryTabProps {
  activeStaffRole: string;
  activeStaffName: string;
  onToast?: (message: string) => void;
  onBackToCommandHub?: () => void;
}

const SOURCE_CATEGORIES: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'جميع الأنواع' },
  { value: 'BOOK', label: 'كتاب مرجعي (BOOK)' },
  { value: 'MANUSCRIPT', label: 'مخطوطة (MANUSCRIPT)' },
  { value: 'DOCUMENT', label: 'وثيقة (DOCUMENT)' },
  { value: 'PERIODICAL', label: 'دورية / مجلة (PERIODICAL)' },
  { value: 'THESIS', label: 'رسالة علمية (THESIS)' },
  { value: 'ARCHIVE', label: 'أرشيف / سجل (ARCHIVE)' },
];

const SOURCE_TYPE_LABELS: Record<string, string> = {
  BOOK: 'كتاب',
  MANUSCRIPT: 'مخطوطة',
  DOCUMENT: 'وثيقة',
  PERIODICAL: 'دورية',
  THESIS: 'رسالة علمية',
  ARCHIVE: 'أرشيف',
};

interface ResourceFormState {
  resource_id: string;
  title: string;
  type: string;
  author: string;
  edition: string;
  edition_number: string;
  publishers: string;
  pub_year: string;
  place_of_publication: string;
  country: string;
  notes: string;
}

const EMPTY_RESOURCE_FORM: ResourceFormState = {
  resource_id: '',
  title: '',
  type: 'BOOK',
  author: '',
  edition: '',
  edition_number: '',
  publishers: '',
  pub_year: '',
  place_of_publication: '',
  country: '',
  notes: '',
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

function formatNumber(n?: number | null): string {
  return Number(n || 0).toLocaleString('en-US');
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatSyncTimestamp(iso?: string | null): string {
  if (!iso) return 'جاهز للمزامنة';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function inferVolumeFromFilename(filename: string, fallbackVol: number): number {
  const m =
    filename.match(/(?:ج|مجلد|جزء|vol(?:ume)?|v|part|pt|j)[\s._-]*(\d{1,3})/i) ||
    filename.match(/[_-\s](\d{1,3})\.pdf$/i);
  if (m && m[1]) {
    const parsed = parseInt(m[1], 10);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 500) {
      return parsed;
    }
  }
  return fallbackVol;
}

function buildPaginationPages(
  current: number,
  total: number
): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const out: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) out.push('ellipsis');
  for (let p = start; p <= end; p += 1) out.push(p);
  if (end < total - 1) out.push('ellipsis');
  out.push(total);
  return out;
}

function toLensEvidence(item: CentralLibraryResourceItem): CorroboratingAlphaEvidence {
  const firstFile = item.files[0];
  const firstVol =
    firstFile?.volume !== undefined && firstFile?.volume !== null
      ? String(firstFile.volume)
      : '1';
  return {
    alpha_id: `central_lib_${item.resource_id}`,
    record_name: item.title,
    source_book: item.title,
    resource_id: item.resource_id,
    volume: firstVol,
    page: '1',
    priority_tier: 'PRIORITY_1_COUNTRY_BOOK',
    source_lake: item.adam_projects[0] || 'مكتبة المصادر المركزية',
    project_title: item.adam_projects[0] || undefined,
    data_lake_badge: item.author ? `المؤلف: ${item.author}` : 'مكتبة جذوري المركزية',
  };
}

export const CentralSourcesLibraryTab: React.FC<CentralSourcesLibraryTabProps> = ({
  activeStaffRole,
  activeStaffName,
  onToast,
}) => {
  const actorRole: CentralLibraryActorRole = useMemo(
    () => resolveCentralLibraryActorRole(activeStaffRole),
    [activeStaffRole]
  );
  const canManage = useMemo(
    () => canManageCentralLibrary(activeStaffRole),
    [activeStaffRole]
  );

  // Query & Filter State
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [pdfFilter, setPdfFilter] = useState<CentralLibraryPdfFilter>('all');
  const [usageFilter, setUsageFilter] = useState<CentralLibraryUsageFilter>('all');
  const [category, setCategory] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  // Catalog Data State
  const [items, setItems] = useState<CentralLibraryResourceItem[]>([]);
  const [totalFiltered, setTotalFiltered] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [stats, setStats] = useState<CentralLibraryStats>({
    total_resources: 0,
    with_pdf: 0,
    without_pdf: 0,
    linked_any: 0,
    linked_alpha: 0,
    linked_adam_projects: 0,
    unindexed_gems: 0,
    duplicate_editions: 0,
    calibrated: 0,
  });
  const [syncMeta, setSyncMeta] = useState<CentralLibrarySyncMeta>({});
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [expandedResourceIds, setExpandedResourceIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [inlineBanner, setInlineBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Lens Inspector State
  const [lensSource, setLensSource] = useState<CorroboratingAlphaEvidence | null>(null);
  const [lensSourceLinksMap, setLensSourceLinksMap] = useState<
    Record<string, MasterSourceLinkRecord>
  >({});

  // Modal 1 & 2: Add / Edit Resource & Direct S3 Multi-Volume Upload Studio
  const [resourceModalOpen, setResourceModalOpen] = useState<boolean>(false);
  const [resourceModalMode, setResourceModalMode] = useState<'create' | 'edit' | 'upload_only'>('create');
  const [resourceModalStep, setResourceModalStep] = useState<1 | 2>(1);
  const [resourceForm, setResourceForm] = useState<ResourceFormState>(EMPTY_RESOURCE_FORM);
  const [activeUploadResource, setActiveUploadResource] = useState<{
    resource_id: string;
    short_id?: string | null;
    title: string;
    existingVolumes: CentralLibraryResourceItem['files'];
  } | null>(null);
  const [isSavingResource, setIsSavingResource] = useState<boolean>(false);
  const [resourceFormError, setResourceFormError] = useState<string | null>(null);
  const [uploadQueue, setUploadQueue] = useState<QueuedPdfUploadItem[]>([]);
  const [isUploadingBatch, setIsUploadingBatch] = useState<boolean>(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Modal 3: Duplicate Relink Modal
  const [relinkSourceItem, setRelinkSourceItem] = useState<CentralLibraryResourceItem | null>(null);
  const [relinkSearchQuery, setRelinkSearchQuery] = useState<string>('');
  const [relinkCandidates, setRelinkCandidates] = useState<CentralLibraryResourceItem[]>([]);
  const [isLoadingRelinkCandidates, setIsLoadingRelinkCandidates] = useState<boolean>(false);
  const [selectedTargetResourceId, setSelectedTargetResourceId] = useState<string>('');
  const [relinkMoveProjects, setRelinkMoveProjects] = useState<boolean>(true);
  const [isSubmittingRelink, setIsSubmittingRelink] = useState<boolean>(false);
  const [relinkError, setRelinkError] = useState<string | null>(null);

  const notify = useCallback(
    (text: string, type: 'success' | 'error' = 'success') => {
      setInlineBanner({ type, text });
      if (type === 'success' && onToast) {
        onToast(text);
      }
      window.setTimeout(() => {
        setInlineBanner((prev) => (prev?.text === text ? null : prev));
      }, 6500);
    },
    [onToast]
  );

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Fetch central library list
  const fetchCounterRef = useRef(0);
  const loadCatalog = useCallback(
    async (opts?: { silent?: boolean }) => {
      const reqId = ++fetchCounterRef.current;
      const controller = new AbortController();
      if (!opts?.silent) {
        setIsLoading(true);
      }
      setErrorMessage(null);

      const res = await fetchCentralLibraryList(
        {
          q: debouncedQuery,
          pdf_filter: pdfFilter,
          usage_filter: usageFilter,
          category,
          page,
          page_size: pageSize,
        },
        controller.signal
      );

      if (reqId !== fetchCounterRef.current) return;

      if (!res.ok) {
        setErrorMessage(res.error || 'تعذر تحميل بيانات مكتبة المصادر المركزية.');
        setIsLoading(false);
        return;
      }

      setItems(res.items);
      setTotalFiltered(res.total_filtered);
      setTotalPages(res.total_pages);
      setStats(res.stats);
      setSyncMeta(res.sync_meta || {});
      setIsLoading(false);
    },
    [debouncedQuery, pdfFilter, usageFilter, category, page, pageSize]
  );

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // Instant differential sync with Adam Prime RDS
  const handleSyncWithAdamPrime = async () => {
    if (!canManage || isSyncing) return;
    setIsSyncing(true);
    setErrorMessage(null);
    const res = await triggerCentralLibrarySync(actorRole, false);
    setIsSyncing(false);
    if (!res.ok) {
      notify(res.error || 'تعذر إتمام المزامنة مع آدم برايم.', 'error');
      return;
    }
    if (res.sync_meta) {
      setSyncMeta(res.sync_meta);
    }
    notify(res.message || 'تمت المزامنة الفورية مع قاعدة بيانات آدم برايم بنجاح ✓');
    await loadCatalog({ silent: true });
  };

  // KPI Card Quick Filters
  const applyKpiFilter = (
    target: 'all' | 'with_pdf' | 'linked_any' | 'unindexed_gems' | 'duplicate_editions'
  ) => {
    setPage(1);
    if (target === 'all') {
      setPdfFilter('all');
      setUsageFilter('all');
      setCategory('ALL');
      setSearchInput('');
      setDebouncedQuery('');
      return;
    }
    if (target === 'with_pdf') {
      setPdfFilter(pdfFilter === 'with_pdf' ? 'all' : 'with_pdf');
      setUsageFilter('all');
      return;
    }
    setPdfFilter('all');
    setUsageFilter(usageFilter === target ? 'all' : target);
  };

  const hasActiveFilters =
    Boolean(debouncedQuery) ||
    pdfFilter !== 'all' ||
    usageFilter !== 'all' ||
    category !== 'ALL';

  const resetAllFilters = () => {
    setSearchInput('');
    setDebouncedQuery('');
    setPdfFilter('all');
    setUsageFilter('all');
    setCategory('ALL');
    setPage(1);
  };

  const handleCopyResourceId = (id: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(id).catch(() => {});
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === id ? null : cur));
    }, 1800);
  };

  // Open Create / Edit / Upload Modals
  const openCreateModal = () => {
    if (!canManage) return;
    setResourceModalMode('create');
    setResourceModalStep(1);
    setResourceForm(EMPTY_RESOURCE_FORM);
    setActiveUploadResource(null);
    setUploadQueue([]);
    setResourceFormError(null);
    setResourceModalOpen(true);
  };

  const openEditModal = (item: CentralLibraryResourceItem) => {
    if (!canManage) return;
    setResourceModalMode('edit');
    setResourceModalStep(1);
    setResourceForm({
      resource_id: item.resource_id,
      title: item.title || '',
      type: item.type || 'BOOK',
      author: item.author || '',
      edition: item.edition || '',
      edition_number: item.edition_number ? String(item.edition_number) : '',
      publishers: item.publishers || '',
      pub_year: item.pub_year ? String(item.pub_year) : '',
      place_of_publication: item.place_of_publication || '',
      country: item.country || '',
      notes: item.notes || '',
    });
    setActiveUploadResource({
      resource_id: item.resource_id,
      short_id: item.short_id,
      title: item.title,
      existingVolumes: item.files || [],
    });
    setUploadQueue([]);
    setResourceFormError(null);
    setResourceModalOpen(true);
  };

  const openQuickUploadModal = (item: CentralLibraryResourceItem) => {
    if (!canManage) return;
    setResourceModalMode('upload_only');
    setResourceModalStep(2);
    setActiveUploadResource({
      resource_id: item.resource_id,
      short_id: item.short_id,
      title: item.title,
      existingVolumes: item.files || [],
    });
    setUploadQueue([]);
    setResourceFormError(null);
    setResourceModalOpen(true);
  };

  const handleSaveResourceStep = async (proceedToUpload: boolean) => {
    if (!canManage) return;
    const cleanTitle = resourceForm.title.trim();
    if (!cleanTitle) {
      setResourceFormError('يرجى إدخال عنوان المصدر المرجعي أولاً.');
      return;
    }

    setIsSavingResource(true);
    setResourceFormError(null);

    const res = await saveCentralLibraryResource({
      actor_role: actorRole,
      resource_id: resourceForm.resource_id || undefined,
      title: cleanTitle,
      type: resourceForm.type || 'BOOK',
      author: resourceForm.author,
      edition: resourceForm.edition,
      edition_number: resourceForm.edition_number,
      publishers: resourceForm.publishers,
      pub_year: resourceForm.pub_year,
      place_of_publication: resourceForm.place_of_publication,
      country: resourceForm.country,
      notes: resourceForm.notes,
    });

    setIsSavingResource(false);

    if (!res.ok || !res.resource_id) {
      setResourceFormError(
        res.error || 'تعذر حفظ المصدر في قاعدة بيانات آدم برايم وجذوري.'
      );
      return;
    }

    const savedId = res.resource_id;
    setResourceForm((prev) => ({ ...prev, resource_id: savedId }));
    setActiveUploadResource((prev) => ({
      resource_id: savedId,
      short_id: res.short_id || prev?.short_id,
      title: cleanTitle,
      existingVolumes: res.item?.files || prev?.existingVolumes || [],
    }));

    notify(
      resourceModalMode === 'edit'
        ? `تم تحديث بيانات المصدر «${cleanTitle}» ثنائياً في آدم برايم وجذوري ✓`
        : `تم تسجيل المصدر «${cleanTitle}» ثنائياً في آدم برايم وجذوري ✓`
    );
    void loadCatalog({ silent: true });

    if (proceedToUpload) {
      setResourceModalStep(2);
    } else {
      setResourceModalOpen(false);
    }
  };

  // Add PDF files to upload queue
  const appendPdfFilesToQueue = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter(
      (f) =>
        f.type === 'application/pdf' ||
        f.name.toLowerCase().endsWith('.pdf')
    );
    if (incoming.length === 0) {
      setResourceFormError('يرجى اختيار ملفات بصيغة PDF فقط.');
      return;
    }
    setResourceFormError(null);

    const existingCount = activeUploadResource?.existingVolumes.length || 0;
    setUploadQueue((prev) => {
      const startVol = existingCount + prev.length + 1;
      const added: QueuedPdfUploadItem[] = incoming.map((file, idx) => ({
        localId: `pdf_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        volume: inferVolumeFromFilename(file.name, startVol + idx),
        description: '',
        status: 'pending',
        progressPercent: 0,
        uploadedBytes: 0,
        totalBytes: file.size,
      }));
      return [...prev, ...added];
    });
  };

  const updateQueuedItem = (
    localId: string,
    patch: Partial<QueuedPdfUploadItem>
  ) => {
    setUploadQueue((prev) =>
      prev.map((q) => (q.localId === localId ? { ...q, ...patch } : q))
    );
  };

  const removeQueuedItem = (localId: string) => {
    setUploadQueue((prev) => prev.filter((q) => q.localId !== localId));
  };

  // Execute 2-Step Direct S3 Upload + Server Finalize for all pending files
  const handleStartBatchUpload = async () => {
    if (!canManage || !activeUploadResource?.resource_id || isUploadingBatch) return;
    const targets = uploadQueue.filter(
      (item) => item.status === 'pending' || item.status === 'error'
    );
    if (targets.length === 0) return;

    setIsUploadingBatch(true);
    setResourceFormError(null);
    let completedCount = 0;

    for (const item of targets) {
      const vol = Math.max(1, Number(item.volume) || 1);
      updateQueuedItem(item.localId, {
        status: 'presigning',
        progressPercent: 0,
        errorMessage: undefined,
      });

      // Step 1: Presign S3 Upload URL
      const presign = await presignCentralLibraryPdfUpload({
        actor_role: actorRole,
        resource_id: activeUploadResource.resource_id,
        filename: item.file.name,
        volume: vol,
      });

      if (!presign.ok || !presign.upload_url || !presign.s3_key) {
        updateQueuedItem(item.localId, {
          status: 'error',
          errorMessage: presign.error || 'فشل تجهيز رابط الرفع إلى S3.',
        });
        continue;
      }

      // Step 2: Direct PUT to Amazon S3 via XMLHttpRequest with live progress
      updateQueuedItem(item.localId, { status: 'uploading', progressPercent: 1 });
      const putRes = await uploadPdfDirectlyToS3(
        presign.upload_url,
        item.file,
        ({ percent, loaded, total }) => {
          updateQueuedItem(item.localId, {
            status: 'uploading',
            progressPercent: percent,
            uploadedBytes: loaded,
            totalBytes: total,
          });
        }
      );

      if (!putRes.ok) {
        updateQueuedItem(item.localId, {
          status: 'error',
          errorMessage: putRes.error || 'فشل رفع الملف إلى Amazon S3.',
        });
        continue;
      }

      // Step 3: Finalize in Adam Prime RDS & Juthori Index (automatic page counting)
      updateQueuedItem(item.localId, {
        status: 'finalizing',
        progressPercent: 100,
      });
      const finRes = await finalizeCentralLibraryPdfUpload({
        actor_role: actorRole,
        resource_id: activeUploadResource.resource_id,
        s3_key: presign.s3_key,
        filename: item.file.name,
        volume: presign.volume || vol,
        description: item.description.trim() || undefined,
      });

      if (!finRes.ok) {
        updateQueuedItem(item.localId, {
          status: 'error',
          errorMessage: finRes.error || 'فشل تسجيل الملف وحساب صفحاته في آدم برايم.',
        });
        continue;
      }

      completedCount += 1;
      const pages = finRes.total_pages || finRes.pages || 0;
      updateQueuedItem(item.localId, {
        status: 'done',
        progressPercent: 100,
        calculatedPages: pages,
      });
      setActiveUploadResource((prev) =>
        prev
          ? {
              ...prev,
              existingVolumes: [
                ...prev.existingVolumes,
                {
                  dig_id: finRes.dig_id ?? null,
                  volume: finRes.volume ?? vol,
                  name: item.file.name,
                  pages,
                },
              ],
            }
          : prev
      );
    }

    setIsUploadingBatch(false);
    if (completedCount > 0) {
      notify(
        `تم رفع وتسجيل ${completedCount} مجلد PDF في Amazon S3 وآدم برايم بنجاح ✓`
      );
      await loadCatalog({ silent: true });
    }
  };

  // Duplicate Relink Modal Logic
  const loadRelinkCandidates = useCallback(
    async (queryText: string, excludeId: string) => {
      setIsLoadingRelinkCandidates(true);
      setRelinkError(null);
      const res = await fetchCentralLibraryList({
        q: queryText,
        pdf_filter: 'with_pdf',
        page: 1,
        page_size: 20,
      });
      setIsLoadingRelinkCandidates(false);
      if (!res.ok) {
        setRelinkError(res.error || 'تعذر البحث عن الطبعات المرقمنة المطابقة.');
        setRelinkCandidates([]);
        return;
      }
      const filtered = res.items.filter(
        (candidate) => candidate.resource_id !== excludeId && candidate.has_pdf
      );
      setRelinkCandidates(filtered);
      if (filtered.length > 0) {
        setSelectedTargetResourceId((prev) =>
          filtered.some((c) => c.resource_id === prev)
            ? prev
            : filtered[0].resource_id
        );
      } else {
        setSelectedTargetResourceId('');
      }
    },
    []
  );

  const openRelinkModal = (item: CentralLibraryResourceItem) => {
    if (!canManage) return;
    setRelinkSourceItem(item);
    setRelinkSearchQuery(item.title);
    setSelectedTargetResourceId('');
    setRelinkMoveProjects(true);
    setRelinkError(null);
    void loadRelinkCandidates(item.title, item.resource_id);
  };

  const handleConfirmRelinkDuplicate = async () => {
    if (!canManage || !relinkSourceItem || !selectedTargetResourceId) return;
    setIsSubmittingRelink(true);
    setRelinkError(null);

    const res = await relinkDuplicateCentralResource({
      actor_role: actorRole,
      empty_resource_id: relinkSourceItem.resource_id,
      target_resource_id: selectedTargetResourceId,
      move_projects: relinkMoveProjects,
    });

    setIsSubmittingRelink(false);

    if (!res.ok) {
      setRelinkError(res.error || 'تعذر تنفيذ معالجة الازدواجية.');
      return;
    }

    notify(
      res.message ||
        `تم تحويل مشاريع وإحالات «${relinkSourceItem.title}» إلى الطبعة المرقمنة بنجاح ✓`
    );
    setRelinkSourceItem(null);
    await loadCatalog({ silent: true });
  };

  const handlePageChange = (nextPage: number) => {
    const safe = Math.max(1, Math.min(totalPages, nextPage));
    if (safe === page) return;
    setPage(safe);
    forceScrollToTop();
  };

  const pendingUploadCount = uploadQueue.filter(
    (u) => u.status === 'pending' || u.status === 'error'
  ).length;

  return (
    <div dir="rtl" className="space-y-6 w-full max-w-full">
      {/* =====================================================================
          1. SOVEREIGN WORKSPACE HEADER & PRIMARY ACTIONS
         ===================================================================== */}
      <section className="rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-[#F5F1E8] border border-[#D97757]/55 flex items-center justify-center text-xl shrink-0">
                🏛️
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-extrabold font-display text-[#1F1F1C] leading-snug text-balance">
                  مكتبة المصادر المركزية
                </h1>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#1F1F1C]/70 mt-0.5">
                  <span>الربط الثنائي المباشر مع قاعدة بيانات آدم برايم وأرشيف Amazon S3</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    آخر مزامنة: {formatSyncTimestamp(syncMeta.last_synced_at)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Admin-Exclusive Primary Actions (maestro / general_manager / librarian) */}
          {canManage ? (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleSyncWithAdamPrime}
                disabled={isSyncing}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs sm:text-sm font-display font-bold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`w-4 h-4 text-[#D97757] ${isSyncing ? 'animate-spin' : ''}`}
                />
                <span>
                  {isSyncing ? 'جاري المزامنة مع آدم برايم...' : '🔄 مزامنة فورية مع آدم برايم'}
                </span>
              </button>

              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] text-xs sm:text-sm font-display font-extrabold inline-flex items-center gap-2 shadow-xs transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>➕ إضافة مصدر جديد ورفع PDF</span>
              </button>
            </div>
          ) : (
            <div className="text-xs font-semibold text-[#1F1F1C]/70 bg-[#F5F1E8] border border-[#D8C7B2] rounded-xl px-3.5 py-2.5">
              وضع الاستعراض والبحث المرجعي — تعديل الكتالوج ورفع الملفات حصري لأمين المكتبة والإدارة العليا
            </div>
          )}
        </div>

        {/* Live Action Feedback Banner */}
        {inlineBanner && (
          <div
            role="status"
            className={`mt-4 px-4 py-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 ${
              inlineBanner.type === 'error'
                ? 'bg-[#FDF3EF] border-[#D97757] text-[#9E3F21]'
                : 'bg-[#F5F1E8] border-[#D97757]/55 text-[#1F1F1C]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {inlineBanner.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-[#D97757] shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#D97757] shrink-0" />
              )}
              <span>{inlineBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setInlineBanner(null)}
              className="p-1 rounded-lg hover:bg-[#E8DED2] text-[#1F1F1C]/70 cursor-pointer shrink-0"
              aria-label="إغلاق التنبيه"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* =====================================================================
          2. SOVEREIGN KPI CARDS (CLICKABLE QUICK FILTERS)
         ===================================================================== */}
      <section
        aria-label="مؤشرات مكتبة المصادر المركزية"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5"
      >
        {/* KPI 1: Total Catalog */}
        <button
          type="button"
          onClick={() => applyKpiFilter('all')}
          className={`text-right rounded-2xl p-4 border transition cursor-pointer flex flex-col justify-between gap-2 ${
            !hasActiveFilters
              ? 'bg-[#FAF7F2] border-[#D97757] ring-1 ring-[#D97757]/25'
              : 'bg-[#FAF7F2] border-[#D8C7B2] hover:border-[#D97757]/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-display font-bold text-[#1F1F1C]/75">
              إجمالي المصادر بالكتالوج
            </span>
            <Database className="w-4 h-4 text-[#D97757] shrink-0" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-[#1F1F1C]">
            {formatNumber(stats.total_resources)}
          </div>
          <div className="text-[11px] text-[#1F1F1C]/65 tabular-nums">
            {stats.total_pdf_files
              ? `${formatNumber(stats.total_pdf_files)} ملف PDF على S3`
              : `بدون ملف PDF: ${formatNumber(stats.without_pdf)}`}
          </div>
        </button>

        {/* KPI 2: Digitized PDF */}
        <button
          type="button"
          onClick={() => applyKpiFilter('with_pdf')}
          className={`text-right rounded-2xl p-4 border transition cursor-pointer flex flex-col justify-between gap-2 ${
            pdfFilter === 'with_pdf' && usageFilter === 'all'
              ? 'bg-[#FAF7F2] border-[#D97757] ring-1 ring-[#D97757]/25'
              : 'bg-[#FAF7F2] border-[#D8C7B2] hover:border-[#D97757]/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-display font-bold text-[#1F1F1C]/75">
              مصادر مرقمنة بملفات PDF
            </span>
            <FileText className="w-4 h-4 text-[#D97757] shrink-0" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-[#D97757]">
            {formatNumber(stats.with_pdf)}
          </div>
          <div className="text-[11px] text-[#1F1F1C]/65 tabular-nums">
            مُعاير الغلاف بالعدسة: {formatNumber(stats.calibrated)}
          </div>
        </button>

        {/* KPI 3: Linked to Alpha & Adam Prime Projects */}
        <button
          type="button"
          onClick={() => applyKpiFilter('linked_any')}
          className={`text-right rounded-2xl p-4 border transition cursor-pointer flex flex-col justify-between gap-2 ${
            usageFilter === 'linked_any'
              ? 'bg-[#FAF7F2] border-[#D97757] ring-1 ring-[#D97757]/25'
              : 'bg-[#FAF7F2] border-[#D8C7B2] hover:border-[#D97757]/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-display font-bold text-[#1F1F1C]/75">
              مرتبطة بألفا ومشاريع آدم
            </span>
            <FolderGit2 className="w-4 h-4 text-[#D97757] shrink-0" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-[#1F1F1C]">
            {formatNumber(stats.linked_any)}
          </div>
          <div className="text-[11px] text-[#1F1F1C]/65 tabular-nums">
            ألفا: {formatNumber(stats.linked_alpha)} · مشاريع آدم: {formatNumber(stats.linked_adam_projects)}
          </div>
        </button>

        {/* KPI 4: Unindexed Digitized Gems */}
        <button
          type="button"
          onClick={() => applyKpiFilter('unindexed_gems')}
          className={`text-right rounded-2xl p-4 border transition cursor-pointer flex flex-col justify-between gap-2 ${
            usageFilter === 'unindexed_gems'
              ? 'bg-[#FAF7F2] border-[#D97757] ring-1 ring-[#D97757]/25'
              : 'bg-[#FAF7F2] border-[#D8C7B2] hover:border-[#D97757]/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-display font-bold text-[#1F1F1C]/75">
              💎 كنوز مرقمنة غير مستثمرة
            </span>
            <Gem className="w-4 h-4 text-[#D97757] shrink-0" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-[#1F1F1C]">
            {formatNumber(stats.unindexed_gems)}
          </div>
          <div className="text-[11px] text-[#1F1F1C]/65">
            كتب لها PDF على S3 ولم تُفرّغ بمشاريع بعد
          </div>
        </button>

        {/* KPI 5: Duplicate Editions Radar */}
        <button
          type="button"
          onClick={() => applyKpiFilter('duplicate_editions')}
          className={`text-right rounded-2xl p-4 border transition cursor-pointer flex flex-col justify-between gap-2 ${
            usageFilter === 'duplicate_editions'
              ? 'bg-[#FAF7F2] border-[#D97757] ring-1 ring-[#D97757]/25'
              : 'bg-[#FAF7F2] border-[#D8C7B2] hover:border-[#D97757]/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-display font-bold text-[#1F1F1C]/75">
              ⚖️ رادار الطبعات والازدواجية
            </span>
            <Scale className="w-4 h-4 text-[#D97757] shrink-0" />
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums text-[#1F1F1C]">
            {formatNumber(stats.duplicate_editions)}
          </div>
          <div className="text-[11px] text-[#1F1F1C]/65">
            عناوين متعددة الطبعات لمراجعتها وربطها بدقة
          </div>
        </button>
      </section>

      {/* =====================================================================
          3. ADVANCED SEARCH & MULTI-FACET FILTER TOOLBAR
         ===================================================================== */}
      <section className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Instant Search Input */}
          <div className="lg:col-span-5 relative">
            <label htmlFor="central-lib-search" className="sr-only">
              بحث في مكتبة المصادر المركزية
            </label>
            <Search className="w-4 h-4 text-[#D97757] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="central-lib-search"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث بالعنوان، المؤلف، دار النشر، الطبعة، اسم المشروع، أو UUID..."
              className="w-full h-11 pr-10 pl-9 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/45 focus:bg-[#FDFBF7] focus:outline-none focus:border-[#D97757] transition"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedQuery('');
                  setPage(1);
                }}
                aria-label="مسح البحث"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg hover:bg-[#E8DED2] text-[#1F1F1C]/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* PDF Status Filter */}
          <div className="lg:col-span-2">
            <label htmlFor="central-lib-pdf-filter" className="sr-only">
              حالة ملفات PDF
            </label>
            <select
              id="central-lib-pdf-filter"
              value={pdfFilter}
              onChange={(e) => {
                setPdfFilter(e.target.value as CentralLibraryPdfFilter);
                setPage(1);
              }}
              className="w-full h-11 px-3 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757] cursor-pointer"
            >
              <option value="all">حالة PDF: الكل</option>
              <option value="with_pdf">بملفات PDF جاهزة</option>
              <option value="without_pdf">بدون ملفات PDF</option>
            </select>
          </div>

          {/* Usage & Linkage Filter */}
          <div className="lg:col-span-3">
            <label htmlFor="central-lib-usage-filter" className="sr-only">
              حالة الارتباط بالبحيرات والمشاريع
            </label>
            <select
              id="central-lib-usage-filter"
              value={usageFilter}
              onChange={(e) => {
                setUsageFilter(e.target.value as CentralLibraryUsageFilter);
                setPage(1);
              }}
              className="w-full h-11 px-3 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757] cursor-pointer"
            >
              <option value="all">الارتباط والاستثمار: الكل</option>
              <option value="linked_any">مرتبط بأي بحيرة أو مشروع</option>
              <option value="alpha">مرتبط ببحيرة ألفا</option>
              <option value="adam_projects">مرتبط بمشاريع آدم برايم</option>
              <option value="unindexed_gems">💎 كنوز مرقمنة غير مستثمرة</option>
              <option value="duplicate_editions">⚖️ رادار الطبعات والازدواجية</option>
              <option value="calibrated">✓ مصادر مُعايرة الغلاف</option>
            </select>
          </div>

          {/* Category Filter */}
          <div className="lg:col-span-2">
            <label htmlFor="central-lib-category-filter" className="sr-only">
              نوع المصدر
            </label>
            <select
              id="central-lib-category-filter"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="w-full h-11 px-3 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757] cursor-pointer"
            >
              {SOURCE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary & Active Filter Reset Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#D8C7B2]/65 text-xs text-[#1F1F1C]/75">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Filter className="w-3.5 h-3.5 text-[#D97757] shrink-0" />
            <span className="font-bold text-[#1F1F1C] tabular-nums">
              {formatNumber(totalFiltered)} مصدر مطابق
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              صفحة {formatNumber(page)} من {formatNumber(totalPages)}
            </span>
            {hasActiveFilters && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 text-[#D97757] hover:underline font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>إعادة ضبط الفلاتر</span>
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="central-lib-pagesize" className="text-[11px] font-semibold">
              عدد النتائج بالصفحة:
            </label>
            <select
              id="central-lib-pagesize"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value) || 25);
                setPage(1);
              }}
              className="h-8 px-2.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-mono font-bold text-[#1F1F1C] cursor-pointer"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. CATALOG LIST (POPULATED / SKELETON LOADING / ERROR / EMPTY)
         ===================================================================== */}
      {errorMessage ? (
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#D97757]/60 p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-[#D97757] mx-auto" />
          <p className="text-sm font-display font-bold text-[#1F1F1C]">
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={() => void loadCatalog()}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] text-xs font-display font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="جاري تحميل المصادر">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-5 space-y-3 animate-pulse"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="h-5 w-2/3 max-w-md rounded-lg bg-[#E8DED2]" />
                  <div className="h-3.5 w-1/2 max-w-xs rounded-lg bg-[#E8DED2]/80" />
                </div>
                <div className="h-9 w-28 rounded-xl bg-[#E8DED2]" />
              </div>
              <div className="h-3.5 w-3/4 rounded-lg bg-[#E8DED2]/60" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-10 text-center space-y-3">
          <BookOpen className="w-9 h-9 text-[#D97757]/75 mx-auto" />
          <h3 className="text-base font-display font-extrabold text-[#1F1F1C]">
            لا توجد مصادر مطابقة لمعايير التصفية الحالية
          </h3>
          <p className="text-xs sm:text-sm text-[#1F1F1C]/65 max-w-md mx-auto">
            جرّب تعديل عبارة البحث أو إعادة ضبط الفلاتر، أو أضف مصدراً جديداً إلى الكتالوج الموحد.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/70 text-[#1F1F1C] text-xs font-display font-bold cursor-pointer"
              >
                عرض جميع المصادر
              </button>
            )}
            {canManage && (
              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] text-xs font-display font-bold cursor-pointer"
              >
                ➕ إضافة مصدر جديد
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isExpanded = Boolean(expandedResourceIds[item.resource_id]);
            const editionMetaParts = [
              item.author ? `المؤلف: ${item.author}` : null,
              item.edition ? `الطبعة: ${item.edition}` : null,
              item.edition_number ? `رقم الطبعة: ${item.edition_number}` : null,
              item.publishers ? `الناشر: ${item.publishers}` : null,
              item.pub_year ? `سنة النشر: ${item.pub_year}` : null,
              item.place_of_publication ? item.place_of_publication : null,
              item.country ? item.country : null,
            ].filter(Boolean) as string[];

            const showRelinkButton =
              canManage && !item.has_pdf && item.siblings_editions_count > 1;

            return (
              <article
                key={item.resource_id}
                className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] hover:border-[#D97757]/65 transition-colors p-4 sm:p-5 space-y-3.5"
              >
                {/* Top Line: Title + Reference ID + Primary Lens Action */}
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3.5">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C] leading-snug">
                        {item.title}
                      </h3>
                      <span className="text-[11px] font-bold text-[#D97757]">
                        {SOURCE_TYPE_LABELS[(item.type || 'BOOK').toUpperCase()] ||
                          item.type ||
                          'كتاب'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyResourceId(item.resource_id)}
                        title={`نسخ المعرّف: ${item.resource_id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-[#1F1F1C]/55 hover:text-[#D97757] transition cursor-pointer"
                        dir="ltr"
                      >
                        <span>#{item.short_id || item.resource_id.slice(0, 8)}</span>
                        {copiedId === item.resource_id ? (
                          <Check className="w-3 h-3 text-[#16A34A]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>

                    {/* Clean Unboxed Bibliographic & Edition Metadata */}
                    {editionMetaParts.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#1F1F1C]/75 leading-relaxed">
                        {editionMetaParts.map((part, pIdx) => (
                          <React.Fragment key={pIdx}>
                            {pIdx > 0 && (
                              <span aria-hidden="true" className="text-[#D8C7B2]">
                                ·
                              </span>
                            )}
                            <span>{part}</span>
                          </React.Fragment>
                        ))}
                      </div>
                    )}

                    {/* Digitization & Live Lake / Project Linkage Line */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-xs">
                      {/* PDF Volumes & Pages Status */}
                      <span
                        className={`inline-flex items-center gap-1 font-bold tabular-nums ${
                          item.has_pdf ? 'text-[#166534]' : 'text-[#9A3412]'
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        {item.has_pdf
                          ? `مرقمن: ${formatNumber(item.volumes_count)} مجلد (${formatNumber(
                              item.total_pages_sum
                            )} صفحة)`
                          : 'غير مرقمن (بدون ملف PDF)'}
                      </span>

                      {item.is_calibrated && (
                        <>
                          <span aria-hidden="true" className="text-[#D8C7B2]">
                            ·
                          </span>
                          <span className="font-bold text-[#166534]">
                            ✓ مُعاير الغلاف
                          </span>
                        </>
                      )}

                      {item.alpha_records_count > 0 && (
                        <>
                          <span aria-hidden="true" className="text-[#D8C7B2]">
                            ·
                          </span>
                          <span className="font-bold text-[#1F1F1C] tabular-nums">
                            بحيرة ألفا: {formatNumber(item.alpha_records_count)} سجل
                          </span>
                        </>
                      )}

                      {item.adam_mentions_count > 0 && (
                        <>
                          <span aria-hidden="true" className="text-[#D8C7B2]">
                            ·
                          </span>
                          <span className="font-bold text-[#1F1F1C] tabular-nums">
                            شجرة آدم: {formatNumber(item.adam_mentions_count)} إحالة
                          </span>
                        </>
                      )}

                      {item.lake3_records_count > 0 && (
                        <>
                          <span aria-hidden="true" className="text-[#D8C7B2]">
                            ·
                          </span>
                          <span className="font-bold text-[#1F1F1C] tabular-nums">
                            البحيرة الثالثة: {formatNumber(item.lake3_records_count)} سجل
                          </span>
                        </>
                      )}

                      {item.siblings_editions_count > 1 && (
                        <>
                          <span aria-hidden="true" className="text-[#D8C7B2]">
                            ·
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchInput(item.title);
                              setDebouncedQuery(item.title);
                              setUsageFilter('duplicate_editions');
                              setPdfFilter('all');
                              setPage(1);
                            }}
                            className="inline-flex items-center gap-1 font-bold text-[#D97757] hover:underline cursor-pointer tabular-nums"
                          >
                            <Layers className="w-3.5 h-3.5" />
                            <span>
                              {formatNumber(item.siblings_editions_count)} طبعات/نسخ بنفس العنوان
                            </span>
                          </button>
                        </>
                      )}
                    </div>

                    {/* Linked Adam Prime Projects */}
                    {item.adam_projects.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#1F1F1C]/80 pt-0.5">
                        <span className="font-display font-bold text-[#D97757]">
                          مشاريع آدم برايم:
                        </span>
                        <span>{item.adam_projects.join(' · ')}</span>
                      </div>
                    )}

                    {item.notes && (
                      <p className="text-xs text-[#1F1F1C]/65 leading-relaxed pt-0.5 line-clamp-2">
                        ملاحظات: {item.notes}
                      </p>
                    )}
                  </div>

                  {/* Row Actions Cluster */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setLensSource(toLensEvidence(item))}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D97757]/55 text-[#D97757] text-xs font-display font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>معاينة بالعدسة</span>
                    </button>

                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-display font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5 text-[#D97757]" />
                          <span>تعديل المصدر والطبعة</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openQuickUploadModal(item)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] text-xs font-display font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {item.has_pdf ? 'رفع مجلد PDF إضافي' : 'رفع ملف PDF'}
                          </span>
                        </button>

                        {showRelinkButton && (
                          <button
                            type="button"
                            onClick={() => openRelinkModal(item)}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FDF3EF] hover:bg-[#F7E3DA] border border-[#D97757] text-[#9E3F21] text-xs font-display font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>معالجة ازدواجية ربط</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Expandable Digitized Volumes List */}
                {item.files.length > 0 && (
                  <div className="pt-2 border-t border-[#D8C7B2]/60">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedResourceIds((prev) => ({
                          ...prev,
                          [item.resource_id]: !prev[item.resource_id],
                        }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F1F1C]/75 hover:text-[#D97757] transition cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                      <span className="tabular-nums">
                        {isExpanded
                          ? 'إخفاء المجلدات المرقمنة'
                          : `عرض المجلدات المرقمنة (${formatNumber(item.files.length)})`}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-2.5 divide-y divide-[#D8C7B2]/55 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2]/80 px-3.5 py-1">
                        {item.files.map((fileItem, fIdx) => (
                          <div
                            key={`${item.resource_id}_file_${fileItem.dig_id || fIdx}`}
                            className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0">
                              <span className="font-display font-extrabold text-[#D97757] tabular-nums">
                                {fileItem.label ||
                                  (fileItem.volume
                                    ? `المجلد ${fileItem.volume}`
                                    : `ملف ${fIdx + 1}`)}
                              </span>
                              <span className="text-[#1F1F1C]/80 font-mono text-[11px] truncate max-w-[240px] sm:max-w-[380px]">
                                {fileItem.name || fileItem.filename || 'PDF'}
                              </span>
                              {(fileItem.total_pages || fileItem.pages) ? (
                                <>
                                  <span aria-hidden="true" className="text-[#D8C7B2]">
                                    ·
                                  </span>
                                  <span className="text-[#1F1F1C]/70 tabular-nums">
                                    {formatNumber(
                                      fileItem.total_pages || fileItem.pages
                                    )}{' '}
                                    صفحة
                                  </span>
                                </>
                              ) : null}
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setLensSource({
                                  ...toLensEvidence(item),
                                  volume:
                                    fileItem.volume !== undefined &&
                                    fileItem.volume !== null
                                      ? String(fileItem.volume)
                                      : '1',
                                })
                              }
                              className="text-[11px] font-bold text-[#D97757] hover:underline cursor-pointer whitespace-nowrap"
                            >
                              فتح هذا المجلد بالعدسة
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* =====================================================================
          5. PAGINATION BAR
         ===================================================================== */}
      {!isLoading && !errorMessage && totalPages > 1 && (
        <nav
          aria-label="ترقيم صفحات مكتبة المصادر"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] px-4 py-3"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => handlePageChange(page - 1)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
            <span>السابق</span>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {buildPaginationPages(page, totalPages).map((entry, idx) =>
              entry === 'ellipsis' ? (
                <span
                  key={`el_${idx}`}
                  className="px-2 text-xs text-[#1F1F1C]/50 select-none"
                >
                  …
                </span>
              ) : (
                <button
                  key={entry}
                  type="button"
                  onClick={() => handlePageChange(entry)}
                  className={`min-w-[36px] h-9 px-2.5 rounded-xl text-xs font-mono font-bold tabular-nums transition cursor-pointer ${
                    entry === page
                      ? 'bg-[#D97757] text-[#FAF7F2]'
                      : 'bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#1F1F1C] border border-[#D8C7B2]'
                  }`}
                >
                  {entry}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => handlePageChange(page + 1)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <span>التالي</span>
            <ChevronLeft className="w-4 h-4" />
          </button>
        </nav>
      )}

      {/* =====================================================================
          6. MODAL: ADD / EDIT RESOURCE + DIRECT S3 MULTI-VOLUME PDF UPLOAD
         ===================================================================== */}
      {resourceModalOpen && canManage && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1F1C]/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => {
            if (!isSavingResource && !isUploadingBatch) {
              setResourceModalOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إدارة المصدر ورفع ملفات PDF"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] shadow-2xl p-5 sm:p-7 space-y-5 my-auto"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#D8C7B2]">
              <div className="space-y-1">
                <h2 className="text-lg sm:text-xl font-extrabold font-display text-[#1F1F1C]">
                  {resourceModalMode === 'upload_only'
                    ? 'رفع مجلدات PDF إلى Amazon S3'
                    : resourceModalMode === 'edit'
                    ? 'تعديل بيانات المصدر والطبعة'
                    : 'إضافة مصدر جديد ورفع ملفات PDF'}
                </h2>
                <p className="text-xs text-[#1F1F1C]/70">
                  {resourceModalMode === 'upload_only' && activeUploadResource
                    ? `المصدر: ${activeUploadResource.title}`
                    : 'تُحفظ البيانات ثنائياً في قاعدة بيانات آدم برايم (PostgreSQL RDS) وفهرس جذوري فوراً.'}
                </p>
              </div>
              <button
                type="button"
                disabled={isSavingResource || isUploadingBatch}
                onClick={() => setResourceModalOpen(false)}
                className="w-9 h-9 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] flex items-center justify-center text-[#1F1F1C] cursor-pointer disabled:opacity-45 shrink-0"
                aria-label="إغلاق النافذة"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 2-Step Segmented Switcher (when creating or editing) */}
            {resourceModalMode !== 'upload_only' && (
              <div className="flex items-center gap-2 p-1 rounded-xl bg-[#E8DED2]/70 border border-[#D8C7B2]">
                <button
                  type="button"
                  onClick={() => setResourceModalStep(1)}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-display font-extrabold transition cursor-pointer ${
                    resourceModalStep === 1
                      ? 'bg-[#FAF7F2] text-[#D97757] shadow-2xs'
                      : 'text-[#1F1F1C]/75 hover:text-[#1F1F1C]'
                  }`}
                >
                  1. البيانات الببليوغرافية والطبعة
                </button>
                <button
                  type="button"
                  disabled={!activeUploadResource?.resource_id}
                  onClick={() => {
                    if (activeUploadResource?.resource_id) {
                      setResourceModalStep(2);
                    }
                  }}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-display font-extrabold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    resourceModalStep === 2
                      ? 'bg-[#FAF7F2] text-[#D97757] shadow-2xs'
                      : 'text-[#1F1F1C]/75 hover:text-[#1F1F1C]'
                  }`}
                >
                  2. رفع مجلدات PDF إلى Amazon S3
                </button>
              </div>
            )}

            {resourceFormError && (
              <div className="p-3 rounded-xl bg-[#FDF3EF] border border-[#D97757] text-[#9E3F21] text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{resourceFormError}</span>
              </div>
            )}

            {/* STEP 1: Bibliographic & Edition Form */}
            {resourceModalStep === 1 && resourceModalMode !== 'upload_only' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                  <div className="sm:col-span-8">
                    <label
                      htmlFor="res-title"
                      className="block text-xs font-display font-bold text-[#1F1F1C] mb-1.5"
                    >
                      عنوان الكتاب / المصدر <span className="text-[#D97757]">*</span>
                    </label>
                    <input
                      id="res-title"
                      type="text"
                      required
                      value={resourceForm.title}
                      onChange={(e) =>
                        setResourceForm((f) => ({ ...f, title: e.target.value }))
                      }
                      placeholder="مثال: جمهرة أنساب العرب"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm text-[#1F1F1C] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#D97757]"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="res-type"
                      className="block text-xs font-display font-bold text-[#1F1F1C] mb-1.5"
                    >
                      نوع المصدر
                    </label>
                    <select
                      id="res-type"
                      value={resourceForm.type}
                      onChange={(e) =>
                        setResourceForm((f) => ({ ...f, type: e.target.value }))
                      }
                      className="w-full h-11 px-3 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm font-semibold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                    >
                      {SOURCE_CATEGORIES.filter((c) => c.value !== 'ALL').map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-6">
                    <label
                      htmlFor="res-author"
                      className="block text-xs font-display font-bold text-[#1F1F1C] mb-1.5"
                    >
                      المؤلف / المحقق
                    </label>
                    <input
                      id="res-author"
                      type="text"
                      value={resourceForm.author}
                      onChange={(e) =>
                        setResourceForm((f) => ({ ...f, author: e.target.value }))
                      }
                      placeholder="مثال: أبو محمد علي بن حزم الأندلسي"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm text-[#1F1F1C] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#D97757]"
                    />
                  </div>

                  <div className="sm:col-span-6">
                    <label
                      htmlFor="res-publishers"
                      className="block text-xs font-display font-bold text-[#1F1F1C] mb-1.5"
                    >
                      دار النشر / الناشرون
                    </label>
                    <input
                      id="res-publishers"
                      type="text"
                      value={resourceForm.publishers}
                      onChange={(e) =>
                        setResourceForm((f) => ({ ...f, publishers: e.target.value }))
                      }
                      placeholder="مثال: دار المعارف — القاهرة"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm text-[#1F1F1C] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#D97757]"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="res-edition"
                      className="block text-xs font-display font-bold text-[#1F1F1C] mb-1.5"
                    >
                      وصف الطبعة
                    </label>
                    <input
                      id="res-edition"
                      type="text"
                      value={resourceForm.edition}
                      onChange={(e) =>
                        setResourceForm((f) => ({ ...f, edition: e.target.value }))
                      }
                      placeholder="مثال: الطبعة المحققة"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm text-[#1F1F1C] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#D97757]"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="res-edition-num"
                      className="block text-xs font-display font-bold text-[#1F1F1C] mb-1.5"
                    >
                      رقم الطبعة
                    </label>
                    <input
                      id="res-edition-num"
                      type="text"
                      value={resourceForm.edition_number}
                      onChange={(e) =>
                        setResourceForm((f) => ({
                          ...f,
                          edition_number: e.target.value,
                        }))
                      }
                      placeholder="مثال: 5 أو الأولى"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm text-[#1F1F1C] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#D97757]"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="res-pub-year"
                      className="block text-xs font-display font-bold text-[#1F1F1C] mb-1.5"
                    >
                      سنة النشر
                    </label>
                    <input
                      id="res-pub-year"
                      type="text"
                      value={resourceForm.pub_year}
                      onChange={(e) =>
                        setResourceForm((f) => ({ ...f, pub_year: e.target.value }))
                      }
                      placeholder="مثال: 1982 أو 1403 هـ"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm text-[#1F1F1C] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#D97757]"
                    />
                  </div>

                  <div className="sm:col-span-6">
                    <label
                      htmlFor="res-place"
                      className="block text-xs font-display font-bold text-[#1F1F1C] mb-1.5"
                    >
                      مكان النشر
                    </label>
                    <input
                      id="res-place"
                      type="text"
                      value={resourceForm.place_of_publication}
                      onChange={(e) =>
                        setResourceForm((f) => ({
                          ...f,
                          place_of_publication: e.target.value,
                        }))
                      }
                      placeholder="مثال: الرياض / بيروت / القاهرة"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm text-[#1F1F1C] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#D97757]"
                    />
                  </div>

                  <div className="sm:col-span-6">
                    <label
                      htmlFor="res-country"
                      className="block text-xs font-display font-bold text-[#1F1F1C] mb-1.5"
                    >
                      الدولة
                    </label>
                    <input
                      id="res-country"
                      type="text"
                      value={resourceForm.country}
                      onChange={(e) =>
                        setResourceForm((f) => ({ ...f, country: e.target.value }))
                      }
                      placeholder="مثال: المملكة العربية السعودية"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm text-[#1F1F1C] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#D97757]"
                    />
                  </div>

                  <div className="sm:col-span-12">
                    <label
                      htmlFor="res-notes"
                      className="block text-xs font-display font-bold text-[#1F1F1C] mb-1.5"
                    >
                      ملاحظات فهرسة وتحقيق
                    </label>
                    <textarea
                      id="res-notes"
                      rows={3}
                      value={resourceForm.notes}
                      onChange={(e) =>
                        setResourceForm((f) => ({ ...f, notes: e.target.value }))
                      }
                      placeholder="ملاحظات اختيارية حول المحقق أو جودة المسح الضوئي أو الطبعة..."
                      className="w-full p-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm text-[#1F1F1C] focus:bg-[#FDFBF7] focus:outline-none focus:border-[#D97757]"
                    />
                  </div>
                </div>

                {/* Step 1 Footer Buttons */}
                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-[#D8C7B2]">
                  <button
                    type="button"
                    disabled={isSavingResource}
                    onClick={() => setResourceModalOpen(false)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/80 text-[#1F1F1C] text-xs font-display font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>

                  <button
                    type="button"
                    disabled={isSavingResource}
                    onClick={() => void handleSaveResourceStep(false)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D97757] text-[#D97757] text-xs font-display font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                  >
                    {isSavingResource ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>حفظ وإغلاق</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSavingResource}
                    onClick={() => void handleSaveResourceStep(true)}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] text-xs sm:text-sm font-display font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-55"
                  >
                    {isSavingResource ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>حفظ والانتقال لرفع ملفات PDF</span>
                  </button>
                </div>
              </div>
            ) : (
              /* STEP 2: Direct Multi-Volume S3 PDF Upload Studio */
              <div className="space-y-4">
                {activeUploadResource && (
                  <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold text-[#1F1F1C]">
                        {activeUploadResource.title}
                      </span>
                      <span className="mx-2 text-[#D8C7B2]">·</span>
                      <span className="font-mono text-[#1F1F1C]/65" dir="ltr">
                        #{activeUploadResource.short_id || activeUploadResource.resource_id.slice(0, 8)}
                      </span>
                    </div>
                    <span className="font-bold text-[#D97757] tabular-nums">
                      المجلدات المسجلة حالياً: {formatNumber(activeUploadResource.existingVolumes.length)}
                    </span>
                  </div>
                )}

                {/* Drag & Drop Zone */}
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
                      appendPdfFilesToQueue(e.dataTransfer.files);
                    }
                  }}
                  className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition ${
                    isDraggingFiles
                      ? 'border-[#D97757] bg-[#FDF3EF]'
                      : 'border-[#D8C7B2] bg-[#F5F1E8]/70 hover:border-[#D97757]/70'
                  }`}
                >
                  <Upload className="w-8 h-8 text-[#D97757] mx-auto mb-2.5" />
                  <p className="text-sm font-display font-extrabold text-[#1F1F1C]">
                    اسحب وأفلت مجلداً أو عدة مجلدات PDF هنا
                  </p>
                  <p className="text-xs text-[#1F1F1C]/65 mt-1">
                    يُرفع كل ملف مباشرةً إلى Amazon S3 الموحد مع حساب آلي لعدد الصفحات وتسجيله في آدم برايم
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        appendPdfFilesToQueue(e.target.files);
                        e.target.value = '';
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={isUploadingBatch}
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 min-h-[42px] px-5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D97757] text-[#D97757] text-xs font-display font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    اختيار ملفات PDF من الجهاز
                  </button>
                </div>

                {/* Upload Queue List with Live Progress Bars */}
                {uploadQueue.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-display font-bold text-[#1F1F1C]">
                      قائمة الرفع ({formatNumber(uploadQueue.length)} ملف)
                    </div>
                    {uploadQueue.map((item) => (
                      <div
                        key={item.localId}
                        className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-[#1F1F1C] truncate">
                              {item.file.name}
                            </div>
                            <div className="text-[11px] text-[#1F1F1C]/65 tabular-nums">
                              الحجم: {formatBytes(item.file.size)}
                              {item.status === 'done' && item.calculatedPages
                                ? ` · تم التسجيل (${formatNumber(item.calculatedPages)} صفحة)`
                                : ''}
                            </div>
                          </div>

                          {item.status !== 'uploading' &&
                            item.status !== 'presigning' &&
                            item.status !== 'finalizing' && (
                              <button
                                type="button"
                                onClick={() => removeQueuedItem(item.localId)}
                                className="p-1.5 rounded-lg hover:bg-[#E8DED2] text-[#1F1F1C]/60 hover:text-[#D97757] cursor-pointer"
                                aria-label="إزالة الملف"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                        </div>

                        {/* Editable Volume Number & Description */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-3">
                            <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1">
                              رقم المجلد / الجزء
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={999}
                              disabled={item.status !== 'pending' && item.status !== 'error'}
                              value={item.volume}
                              onChange={(e) =>
                                updateQueuedItem(item.localId, {
                                  volume: Math.max(1, parseInt(e.target.value, 10) || 1),
                                })
                              }
                              className="w-full h-9 px-3 rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] text-base sm:text-xs font-mono font-bold text-[#1F1F1C] tabular-nums"
                            />
                          </div>
                          <div className="sm:col-span-9">
                            <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1">
                              وصف اختياري للمجلد (مثلاً: الجزء الأول — طبعة دار المعارف)
                            </label>
                            <input
                              type="text"
                              disabled={item.status !== 'pending' && item.status !== 'error'}
                              value={item.description}
                              onChange={(e) =>
                                updateQueuedItem(item.localId, {
                                  description: e.target.value,
                                })
                              }
                              placeholder="اختياري..."
                              className="w-full h-9 px-3 rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] text-base sm:text-xs text-[#1F1F1C]"
                            />
                          </div>
                        </div>

                        {/* Live Upload Progress Bar */}
                        {item.status !== 'pending' && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                              <span
                                className={
                                  item.status === 'error'
                                    ? 'text-[#9E3F21]'
                                    : item.status === 'done'
                                    ? 'text-[#166534]'
                                    : 'text-[#D97757]'
                                }
                              >
                                {item.status === 'presigning' &&
                                  'جاري تجهيز رابط الرفع الآمن إلى S3...'}
                                {item.status === 'uploading' &&
                                  `جاري الرفع إلى Amazon S3 (${formatBytes(
                                    item.uploadedBytes
                                  )} / ${formatBytes(item.totalBytes)})`}
                                {item.status === 'finalizing' &&
                                  'جاري حساب عدد الصفحات آلياً والتسجيل في آدم برايم...'}
                                {item.status === 'done' &&
                                  `✓ اكتمل الرفع والتوثيق${
                                    item.calculatedPages
                                      ? ` (${formatNumber(item.calculatedPages)} صفحة)`
                                      : ''
                                  }`}
                                {item.status === 'error' &&
                                  (item.errorMessage || 'حدث خطأ أثناء الرفع')}
                              </span>
                              <span className="font-mono text-[#1F1F1C]">
                                {item.progressPercent}%
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-[#E8DED2] overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-150 ${
                                  item.status === 'error'
                                    ? 'bg-[#DC2626]'
                                    : item.status === 'done'
                                    ? 'bg-[#16A34A]'
                                    : 'bg-[#D97757]'
                                }`}
                                style={{ width: `${item.progressPercent}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Step 2 Footer */}
                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-[#D8C7B2]">
                  <button
                    type="button"
                    disabled={isUploadingBatch}
                    onClick={() => setResourceModalOpen(false)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/80 text-[#1F1F1C] text-xs font-display font-bold cursor-pointer disabled:opacity-50"
                  >
                    إغلاق
                  </button>

                  <button
                    type="button"
                    disabled={isUploadingBatch || pendingUploadCount === 0}
                    onClick={() => void handleStartBatchUpload()}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] text-xs sm:text-sm font-display font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isUploadingBatch ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>جاري الرفع والتسجيل...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        <span>
                          بدء رفع {formatNumber(pendingUploadCount)} ملف إلى S3
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          7. MODAL: DUPLICATE EDITION RELINK (NO EDITION DELETION)
         ===================================================================== */}
      {relinkSourceItem && canManage && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1F1C]/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => {
            if (!isSubmittingRelink) setRelinkSourceItem(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="معالجة ازدواجية الربط"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] shadow-2xl p-5 sm:p-6 space-y-4 my-auto"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#D8C7B2]">
              <div className="space-y-1">
                <h2 className="text-lg font-extrabold font-display text-[#1F1F1C]">
                  🔗 معالجة ازدواجية ربط المصدر
                </h2>
                <p className="text-xs text-[#1F1F1C]/70 leading-relaxed">
                  تحويل مشاريع وإحالات السجل الفارغ من الـ PDF إلى الطبعة المرقمنة الصحيحة دون حذف أي طبعة حقيقية.
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmittingRelink}
                onClick={() => setRelinkSourceItem(null)}
                className="w-9 h-9 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] flex items-center justify-center text-[#1F1F1C] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Source (Empty) Record Summary */}
            <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-1.5 text-xs">
              <div className="font-bold text-[#9A3412]">
                السجل المكرر الفارغ (بدون ملف PDF):
              </div>
              <div className="text-sm font-extrabold font-display text-[#1F1F1C]">
                {relinkSourceItem.title}
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[#1F1F1C]/70 tabular-nums">
                <span className="font-mono" dir="ltr">
                  #{relinkSourceItem.short_id || relinkSourceItem.resource_id.slice(0, 8)}
                </span>
                {relinkSourceItem.alpha_records_count > 0 && (
                  <>
                    <span>·</span>
                    <span>ألفا: {formatNumber(relinkSourceItem.alpha_records_count)} سجل</span>
                  </>
                )}
                {relinkSourceItem.adam_projects.length > 0 && (
                  <>
                    <span>·</span>
                    <span>مشاريع: {relinkSourceItem.adam_projects.join('، ')}</span>
                  </>
                )}
              </div>
            </div>

            {/* Search Digitized Target Editions */}
            <div className="space-y-2">
              <label
                htmlFor="relink-target-search"
                className="block text-xs font-display font-bold text-[#1F1F1C]"
              >
                اختر الطبعة المرقمنة المستهدفة (تضم ملف PDF جاهز):
              </label>
              <div className="flex gap-2">
                <input
                  id="relink-target-search"
                  type="text"
                  value={relinkSearchQuery}
                  onChange={(e) => setRelinkSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void loadRelinkCandidates(
                        relinkSearchQuery,
                        relinkSourceItem.resource_id
                      );
                    }
                  }}
                  placeholder="ابحث عن الطبعة المرقمنة..."
                  className="flex-1 h-10 px-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-xs text-[#1F1F1C]"
                />
                <button
                  type="button"
                  onClick={() =>
                    void loadRelinkCandidates(
                      relinkSearchQuery,
                      relinkSourceItem.resource_id
                    )
                  }
                  className="px-4 h-10 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2] text-xs font-bold text-[#1F1F1C] cursor-pointer"
                >
                  بحث
                </button>
              </div>
            </div>

            {relinkError && (
              <div className="p-3 rounded-xl bg-[#FDF3EF] border border-[#D97757] text-[#9E3F21] text-xs font-bold">
                {relinkError}
              </div>
            )}

            {/* Candidate List */}
            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-0.5">
              {isLoadingRelinkCandidates ? (
                <div className="py-8 text-center text-xs text-[#1F1F1C]/65 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#D97757]" />
                  <span>جاري البحث عن الطبعات المرقمنة المطابقة...</span>
                </div>
              ) : relinkCandidates.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#1F1F1C]/65 rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2]">
                  لم يتم العثور على طبعات مرقمنة بهذا العنوان. يمكنك تعديل عبارة البحث أعلاه.
                </div>
              ) : (
                relinkCandidates.map((cand) => {
                  const isSelected = selectedTargetResourceId === cand.resource_id;
                  return (
                    <div
                      key={cand.resource_id}
                      onClick={() => setSelectedTargetResourceId(cand.resource_id)}
                      className={`rounded-2xl p-3.5 border transition cursor-pointer flex items-start justify-between gap-3 ${
                        isSelected
                          ? 'bg-[#FDF3EF] border-[#D97757]'
                          : 'bg-[#F5F1E8] border-[#D8C7B2] hover:border-[#D97757]/60'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs sm:text-sm font-extrabold font-display text-[#1F1F1C]">
                            {cand.title}
                          </span>
                          <span className="text-[11px] font-mono text-[#1F1F1C]/55" dir="ltr">
                            #{cand.short_id || cand.resource_id.slice(0, 8)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#1F1F1C]/75 tabular-nums">
                          {cand.author && <span>{cand.author}</span>}
                          {cand.publishers && <span>· {cand.publishers}</span>}
                          {cand.edition && <span>· {cand.edition}</span>}
                          {cand.pub_year && <span>· {cand.pub_year}</span>}
                          <span className="font-bold text-[#166534]">
                            · {formatNumber(cand.volumes_count)} مجلد (
                            {formatNumber(cand.total_pages_sum)} صفحة)
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLensSource(toLensEvidence(cand));
                        }}
                        className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] text-[11px] font-bold text-[#D97757] hover:bg-[#E8DED2] cursor-pointer"
                      >
                        معاينة
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <label className="flex items-center gap-2.5 text-xs font-bold text-[#1F1F1C] cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={relinkMoveProjects}
                onChange={(e) => setRelinkMoveProjects(e.target.checked)}
                className="w-4 h-4 accent-[#D97757] rounded"
              />
              <span>
                نقل مشاريع آدم برايم المرتبطة أيضاً إلى الطبعة المرقمنة المختارة (move_projects)
              </span>
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#D8C7B2]">
              <button
                type="button"
                disabled={isSubmittingRelink}
                onClick={() => setRelinkSourceItem(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E8DED2] text-xs font-bold text-[#1F1F1C] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={isSubmittingRelink || !selectedTargetResourceId}
                onClick={() => void handleConfirmRelinkDuplicate()}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] text-xs font-display font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSubmittingRelink ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Link2 className="w-4 h-4" />
                )}
                <span>تأكيد التحويل ومعالجة الازدواجية</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          8. JUTHORI MANUSCRIPT LENS DRAWER (LIVE PAGE & EDITION INSPECTION)
         ===================================================================== */}
      <ResearchSourceInspectorDrawer
        isOpen={Boolean(lensSource)}
        onClose={() => setLensSource(null)}
        source={lensSource}
        sourceIndex={0}
        ticketContext={{
          ticketId: 'central_library_inspection',
          familyName: lensSource?.source_book || 'مكتبة المصادر المركزية',
        }}
        sourceLinksMap={lensSourceLinksMap}
        onSourceLinkSaved={(rec) => {
          setLensSourceLinksMap((prev) => ({
            ...prev,
            [rec.normalizedTitleKey]: rec,
          }));
        }}
        isManager={canManage}
        activeStaffName={activeStaffName}
        isPrimarySource={false}
        onApproveAsPrimary={() => {}}
        onQuoteToKashafi={async () => {}}
        readOnlyPreviewMode={!canManage}
      />
    </div>
  );
};
