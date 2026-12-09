import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Copy,
  Crown,
  Database,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  FolderGit2,
  Gem,
  Layers,
  Link2,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { CorroboratingAlphaEvidence } from '../types/juthori';
import {
  CentralLibraryActorRole,
  CentralLibraryFileItem,
  CentralLibraryLookups,
  CentralLibraryPdfFilter,
  CentralLibraryResourceItem,
  CentralLibraryScope,
  CentralLibraryStats,
  CentralLibrarySyncMeta,
  CentralLibraryUsageFilter,
  canManageCentralLibrary,
  deleteCentralLibraryPdfVolume,
  fetchCentralLibraryList,
  fetchCentralLibraryLookups,
  relinkDuplicateCentralResource,
  resolveCentralLibraryActorRole,
  triggerCentralLibrarySync,
  uploadAndFinalizeResourceCover,
} from '../services/centralLibraryService';
import {
  CentralLibraryResourceModal,
  HeritageBookCoverFrame,
  ResourceModalTabKey,
} from './CentralLibraryResourceModal';
import { DuplicateEditionsLabModal } from './DuplicateEditionsLabModal';
import { ResearchSourceInspectorDrawer } from './ResearchSourceInspectorDrawer';
import { MasterSourceLinkRecord } from '../services/masterSourceLinksService';
import {
  LAKE4_HARVEST_SYNC_EVENT,
  Lake4SovereignDispatchedSource,
  dispatchSourceToLake4Sovereign,
  fetchSovereignDispatchedSources,
  isSovereignDispatchAuthorized,
} from '../services/lake4HarvestService';
import { TeamMemberRecord } from '../services/firestoreService';
import {
  JURISDICTION_TICKET_STATE_SYNC_EVENT,
  TICKET_WORKFLOW_BADGE_META,
  TicketWorkflowStateRecord,
  evaluateJurisdictionRoutingLocal,
  fetchAllTicketWorkflowStates,
  getTrackedWorkflowRecord,
  inferMmCodeFromLineageContext,
  isExecutiveMaestroOrGM,
  upsertTicketWorkflowState,
} from '../services/jurisdictionService';
import { ResearcherAssignmentPicker } from './ResearcherAssignmentPicker';
import { forceScrollToTop } from '../utils/scrollToTop';
import { AutoTelemetryMissionStrip } from './AutoTelemetryMissionStrip';

interface CentralSourcesLibraryTabProps {
  activeStaffRole: string;
  activeStaffName: string;
  activeStaffEmail?: string;
  activeStaffId?: string;
  staffList?: TeamMemberRecord[];
  onToast?: (message: string) => void;
  onBackToCommandHub?: () => void;
}

const SOURCE_CATEGORIES: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'جميع الأنواع' },
  { value: 'BOOK', label: 'كتاب مرجعي (BOOK)' },
  { value: 'MANUSCRIPT', label: 'مخطوطة (MANUSCRIPT)' },
  { value: 'DOCUMENT', label: 'وثيقة (DOCUMENT)' },
  { value: 'TREE', label: 'مشجرة نسبية (TREE)' },
  { value: 'EPIGRAPHY', label: 'نقش أثري (EPIGRAPHY)' },
  { value: 'PERIODICAL', label: 'دورية / مجلة (PERIODICAL)' },
  { value: 'THESIS', label: 'رسالة علمية (THESIS)' },
  { value: 'ARCHIVE', label: 'أرشيف / سجل (ARCHIVE)' },
];

const SOURCE_TYPE_LABELS: Record<string, string> = {
  BOOK: 'كتاب',
  MANUSCRIPT: 'مخطوطة',
  DOCUMENT: 'وثيقة',
  TREE: 'مشجرة',
  EPIGRAPHY: 'نقش',
  PERIODICAL: 'دورية',
  THESIS: 'رسالة علمية',
  ARCHIVE: 'أرشيف',
};

const EMPTY_LOOKUPS: CentralLibraryLookups = {
  countries: [],
  geo_arcs_level_1: [],
  geo_arcs_level_2: [],
  tags: [],
  categories: [],
  subtypes: [],
  possession_formats: ['PDF', 'مطبوع ورقي', 'مخطوط مصور', 'نسخة إلكترونية'],
  review_statuses: [
    'قيد المراجعة',
    'تمت المراجعة',
    'معتمد',
    'يحتاج استكمال بيانات',
  ],
};

function formatNumber(n?: number | null): string {
  return Number(n || 0).toLocaleString('en-US');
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

function formatTriBoolAr(val?: boolean | string | null): string {
  if (val === true || val === 'true') return 'نعم';
  if (val === false || val === 'false') return 'لا';
  return 'غير محدد';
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

function toLensEvidence(
  item: CentralLibraryResourceItem,
  specificFile?: CentralLibraryFileItem | null
): CorroboratingAlphaEvidence {
  const targetFile = specificFile || item.files?.[0];
  const firstVol =
    targetFile?.volume !== undefined &&
    targetFile?.volume !== null &&
    String(targetFile.volume).trim() !== ''
      ? String(targetFile.volume)
      : '1';
  return {
    alpha_id: `central_lib_${item.resource_id}_${String(
      targetFile?.dig_id ?? firstVol
    )}`,
    record_name: item.title,
    source_book: item.title,
    resource_id: item.resource_id,
    dig_id: targetFile?.dig_id ?? undefined,
    volume: firstVol,
    page: '1',
    priority_tier: 'PRIORITY_1_COUNTRY_BOOK',
    source_lake: item.adam_projects[0] || 'مكتبة المصادر المركزية',
    project_title: item.adam_projects[0] || undefined,
    data_lake_badge: item.author
      ? `المؤلف: ${item.author}`
      : 'مكتبة جذوري المركزية',
  };
}

export const CentralSourcesLibraryTab: React.FC<
  CentralSourcesLibraryTabProps
> = ({
  activeStaffRole,
  activeStaffName,
  activeStaffEmail = '',
  activeStaffId = '',
  staffList = [],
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
  const canSovereignDispatch = useMemo(
    () =>
      isExecutiveMaestroOrGM(activeStaffRole) &&
      isSovereignDispatchAuthorized(activeStaffRole),
    [activeStaffRole]
  );

  // Lookups Dictionary (Countries, Geo Arcs, Tags, Categories, Possession Formats)
  const [lookups, setLookups] = useState<CentralLibraryLookups>(EMPTY_LOOKUPS);

  // Sovereign Dispatch Map & Modal State (Strictly Maestro & General Manager)
  const [dispatchedMap, setDispatchedMap] = useState<
    Record<string, Lake4SovereignDispatchedSource>
  >({});
  const [ticketStateMap, setTicketStateMap] = useState<
    Record<string, TicketWorkflowStateRecord>
  >({});
  const [sovereignDispatchItem, setSovereignDispatchItem] =
    useState<CentralLibraryResourceItem | null>(null);
  const [sovereignDirectorNote, setSovereignDirectorNote] =
    useState<string>('');
  const [dispatchAssignedResearcherId, setDispatchAssignedResearcherId] =
    useState<string>('');
  const [dispatchOverrideConfirmed, setDispatchOverrideConfirmed] =
    useState<boolean>(false);
  const [isDispatchingSovereign, setIsDispatchingSovereign] =
    useState<boolean>(false);
  const [sovereignDispatchError, setSovereignDispatchError] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (!canSovereignDispatch) return;
    let mounted = true;
    const syncStates = () => {
      void fetchAllTicketWorkflowStates().then((map) => {
        if (mounted) setTicketStateMap(map);
      });
    };
    syncStates();
    if (typeof window !== 'undefined') {
      window.addEventListener(JURISDICTION_TICKET_STATE_SYNC_EVENT, syncStates);
    }
    return () => {
      mounted = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener(
          JURISDICTION_TICKET_STATE_SYNC_EVENT,
          syncStates
        );
      }
    };
  }, [canSovereignDispatch]);

  // Query & Filter State (Default scope=genealogy isolates DASI foreign epigraphy)
  const [scope, setScope] = useState<CentralLibraryScope>('genealogy');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [pdfFilter, setPdfFilter] = useState<CentralLibraryPdfFilter>('all');
  const [usageFilter, setUsageFilter] =
    useState<CentralLibraryUsageFilter>('all');
  const [category, setCategory] = useState<string>('ALL');
  const [tagFilterInput, setTagFilterInput] = useState<string>('');
  const [debouncedTagFilter, setDebouncedTagFilter] = useState<string>('');
  const [geoFilterInput, setGeoFilterInput] = useState<string>('');
  const [debouncedGeoFilter, setDebouncedGeoFilter] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  // Catalog Data State
  const [items, setItems] = useState<CentralLibraryResourceItem[]>([]);
  const [totalFiltered, setTotalFiltered] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [stats, setStats] = useState<CentralLibraryStats>({
    total_all_db: 0,
    isolated_epigraphy_count: 0,
    total_resources: 0,
    with_pdf: 0,
    without_pdf: 0,
    linked_any: 0,
    linked_alpha: 0,
    linked_adam_projects: 0,
    unindexed_gems: 0,
    uncoded_gems: 0,
    duplicate_editions: 0,
    calibrated: 0,
  });
  const [syncMeta, setSyncMeta] = useState<CentralLibrarySyncMeta>({});
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Card Expansion, Inline Volume Delete & Cover State
  const [expandedVolumesIds, setExpandedVolumesIds] = useState<
    Record<string, boolean>
  >({});
  const [expandedFullCardIds, setExpandedFullCardIds] = useState<
    Record<string, boolean>
  >({});
  const [expandedProjectsIds, setExpandedProjectsIds] = useState<
    Record<string, boolean>
  >({});
  const [confirmDeleteVolKey, setConfirmDeleteVolKey] = useState<string | null>(
    null
  );
  const [deletingVolKey, setDeletingVolKey] = useState<string | null>(null);
  const [coverBustByResource, setCoverBustByResource] = useState<
    Record<string, number>
  >({});
  const [uploadingCoverResourceId, setUploadingCoverResourceId] = useState<
    string | null
  >(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [inlineBanner, setInlineBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Lens Inspector State
  const [lensSource, setLensSource] =
    useState<CorroboratingAlphaEvidence | null>(null);
  const [lensSourceLinksMap, setLensSourceLinksMap] = useState<
    Record<string, MasterSourceLinkRecord>
  >({});

  // 5-Tab Add / Edit Comprehensive Modal State
  const [resourceModalOpen, setResourceModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] =
    useState<CentralLibraryResourceItem | null>(null);
  const [modalInitialTab, setModalInitialTab] =
    useState<ResourceModalTabKey>('identity');

  // Interactive Duplicate Editions Comparison Lab Modal State
  const [siblingsLabItem, setSiblingsLabItem] =
    useState<CentralLibraryResourceItem | null>(null);

  // Duplicate Relink Modal State
  const [relinkSourceItem, setRelinkSourceItem] =
    useState<CentralLibraryResourceItem | null>(null);
  const [relinkSearchQuery, setRelinkSearchQuery] = useState<string>('');
  const [relinkCandidates, setRelinkCandidates] = useState<
    CentralLibraryResourceItem[]
  >([]);
  const [isLoadingRelinkCandidates, setIsLoadingRelinkCandidates] =
    useState<boolean>(false);
  const [selectedTargetResourceId, setSelectedTargetResourceId] =
    useState<string>('');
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

  // Load Adam Prime lookups dictionary on mount
  useEffect(() => {
    const controller = new AbortController();
    fetchCentralLibraryLookups(undefined, controller.signal).then((res) => {
      if (!controller.signal.aborted) {
        setLookups(res);
      }
    });
    return () => controller.abort();
  }, []);

  // Load Sovereign Dispatched Sources Map (Maestro & General Manager only)
  const loadSovereignDispatchedMap = useCallback(
    async (signal?: AbortSignal) => {
      if (!canSovereignDispatch) {
        setDispatchedMap({});
        return;
      }
      const res = await fetchSovereignDispatchedSources(signal);
      if (signal?.aborted) return;
      if (res.ok) {
        setDispatchedMap(res.dispatched_map);
      }
    },
    [canSovereignDispatch]
  );

  useEffect(() => {
    if (!canSovereignDispatch) {
      setDispatchedMap({});
      return;
    }
    const controller = new AbortController();
    void loadSovereignDispatchedMap(controller.signal);
    const onLake4Sync = () => {
      void loadSovereignDispatchedMap();
    };
    window.addEventListener(LAKE4_HARVEST_SYNC_EVENT, onLake4Sync);
    return () => {
      controller.abort();
      window.removeEventListener(LAKE4_HARVEST_SYNC_EVENT, onLake4Sync);
    };
  }, [canSovereignDispatch, loadSovereignDispatchedMap]);

  // Debounce search, tag filter, and geo filter
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedTagFilter(tagFilterInput.trim());
      setPage(1);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [tagFilterInput]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedGeoFilter(geoFilterInput.trim());
      setPage(1);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [geoFilterInput]);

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
          scope,
          q: debouncedQuery,
          pdf_filter: pdfFilter,
          usage_filter: usageFilter,
          category,
          tag_filter: debouncedTagFilter,
          geo_filter: debouncedGeoFilter,
          page,
          page_size: pageSize,
        },
        controller.signal
      );

      if (reqId !== fetchCounterRef.current) return;

      if (!res.ok) {
        setErrorMessage(
          res.error || 'تعذر تحميل بيانات مكتبة المصادر المركزية.'
        );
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
    [
      scope,
      debouncedQuery,
      pdfFilter,
      usageFilter,
      category,
      debouncedTagFilter,
      debouncedGeoFilter,
      page,
      pageSize,
    ]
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
    notify(
      res.message || 'تمت المزامنة التفاضلية مع قاعدة بيانات آدم برايم بنجاح.'
    );
    void loadCatalog({ silent: true });
  };

  // Direct S3 Cover Upload from Catalog Card Hover Button
  const handleQuickCoverUpload = async (
    item: CentralLibraryResourceItem,
    file: File
  ) => {
    if (!canManage) return;
    setUploadingCoverResourceId(item.resource_id);
    const res = await uploadAndFinalizeResourceCover({
      actorRole,
      resourceId: item.resource_id,
      file,
    });
    setUploadingCoverResourceId(null);

    if (!res.ok) {
      notify(res.error || 'تعذر تحديث صورة الغلاف.', 'error');
      return;
    }

    const nowTick = Date.now();
    setCoverBustByResource((prev) => ({
      ...prev,
      [item.resource_id]: nowTick,
    }));
    setItems((prev) =>
      prev.map((row) =>
        row.resource_id === item.resource_id
          ? {
              ...row,
              has_custom_cover: true,
              has_any_cover: true,
              media_key: res.media_key || row.media_key,
            }
          : row
      )
    );
    notify(`🖼️ تم تحديث غلاف «${item.title}» ثنائياً في S3 وآدم برايم بنجاح.`);
  };

  // Delete erroneously uploaded PDF volume directly from card volumes dropdown
  const handleDeleteCardPdfVolume = async (
    item: CentralLibraryResourceItem,
    fileItem: CentralLibraryFileItem
  ) => {
    if (!canManage || fileItem.dig_id === null || fileItem.dig_id === undefined) {
      return;
    }
    const key = `${item.resource_id}::${String(fileItem.dig_id)}`;
    setDeletingVolKey(key);
    const res = await deleteCentralLibraryPdfVolume({
      actor_role: actorRole,
      resource_id: item.resource_id,
      dig_id: fileItem.dig_id,
      delete_from_s3: false,
    });
    setDeletingVolKey(null);
    setConfirmDeleteVolKey(null);

    if (!res.ok) {
      notify(res.error || 'تعذر حذف مجلد الـ PDF.', 'error');
      return;
    }

    setItems((prev) =>
      prev.map((row) => {
        if (row.resource_id !== item.resource_id) return row;
        const nextFiles = row.files.filter(
          (f) => String(f.dig_id ?? '') !== String(fileItem.dig_id)
        );
        return {
          ...row,
          files: nextFiles,
          volumes_count: nextFiles.length,
          has_pdf: nextFiles.length > 0,
        };
      })
    );
    notify(
      res.message ||
        `✓ تم حذف المجلد من «${item.title}» وتحديث قائمة الملفات فوراً.`
    );
    void loadCatalog({ silent: true });
  };

  const handleCopyResourceId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === page) return;
    setPage(clamped);
    forceScrollToTop();
  };

  const resetAllFilters = () => {
    setSearchInput('');
    setDebouncedQuery('');
    setPdfFilter('all');
    setUsageFilter('all');
    setCategory('ALL');
    setTagFilterInput('');
    setDebouncedTagFilter('');
    setGeoFilterInput('');
    setDebouncedGeoFilter('');
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    debouncedQuery ||
      pdfFilter !== 'all' ||
      usageFilter !== 'all' ||
      category !== 'ALL' ||
      debouncedTagFilter ||
      debouncedGeoFilter
  );

  // Sovereign Dispatch Modal Handlers (Maestro & General Manager only)
  const openSovereignDispatchModal = (item: CentralLibraryResourceItem) => {
    if (!canSovereignDispatch) return;
    const existing = dispatchedMap[item.resource_id];
    const existingWorkflow = getTrackedWorkflowRecord(
      ticketStateMap,
      item.resource_id
    );
    const geoHint =
      item.country ||
      item.countries_names?.[0] ||
      item.geo_arc_hierarchy?.[0] ||
      '';
    const mmHint =
      item.segmentary_MM ||
      inferMmCodeFromLineageContext(
        `${item.title} ${(item.segmentary_tribes || []).join(' ')} ${(item.tags || []).join(' ')}`
      );
    const autoRoute = evaluateJurisdictionRoutingLocal(staffList, {
      geoCountry: geoHint,
      mmCode: mmHint,
      contextText: `${item.title} ${geoHint}`,
    });
    setSovereignDispatchItem(item);
    setSovereignDirectorNote(existing?.director_note || '');
    setDispatchAssignedResearcherId(
      existingWorkflow?.assignedResearcherId ||
        autoRoute.recommendedMember?.id ||
        ''
    );
    setDispatchOverrideConfirmed(false);
    setSovereignDispatchError(null);
  };

  const handleConfirmSovereignDispatch = async () => {
    if (!canSovereignDispatch || !sovereignDispatchItem || isDispatchingSovereign) {
      return;
    }
    setIsDispatchingSovereign(true);
    setSovereignDispatchError(null);

    const targetItem = sovereignDispatchItem;
    const noteText = sovereignDirectorNote.trim();
    const chosenMember = staffList.find(
      (m) => m.id === dispatchAssignedResearcherId
    );
    const geoHint =
      targetItem.country ||
      targetItem.countries_names?.[0] ||
      targetItem.geo_arc_hierarchy?.[0] ||
      '';
    const mmHint =
      targetItem.segmentary_MM ||
      inferMmCodeFromLineageContext(
        `${targetItem.title} ${(targetItem.segmentary_tribes || []).join(' ')} ${(targetItem.tags || []).join(' ')}`
      );
    const res = await dispatchSourceToLake4Sovereign({
      resource_id: targetItem.resource_id,
      directed_by: (activeStaffName || '').trim() || 'الإدارة العليا',
      director_note: noteText,
    });

    setIsDispatchingSovereign(false);
    if (!res.ok) {
      setSovereignDispatchError(
        res.error || 'تعذر إطلاق التفريغ الفوري في المسار السيادي حالياً.'
      );
      return;
    }

    if (chosenMember) {
      const savedWorkflow = await upsertTicketWorkflowState({
        entityId: targetItem.resource_id,
        entityType: 'library_source',
        assignedResearcherId: chosenMember.id,
        assignedResearcherName: chosenMember.name,
        workflowState: 'ASSIGNED_PENDING',
        sourceTrackLabelAr: 'توجيه مكتبة المصادر للمنجم',
        geoCountry: geoHint || undefined,
        mmCode: mmHint || undefined,
        overrideOutOfScope: dispatchOverrideConfirmed,
        updatedBy: activeStaffName || 'الإدارة العليا',
      });
      setTicketStateMap((prev) => ({
        ...prev,
        [targetItem.resource_id]: savedWorkflow,
      }));
    }

    setDispatchedMap((prev) => {
      const existing = prev[targetItem.resource_id];
      const nextEntry: Lake4SovereignDispatchedSource = {
        resource_id: targetItem.resource_id,
        book_title:
          res.dispatched_entry?.book_title ||
          existing?.book_title ||
          targetItem.title,
        status: res.dispatched_entry?.status || 'IN_PROGRESS',
        directed_by:
          res.dispatched_entry?.directed_by ||
          (activeStaffName || '').trim() ||
          'الإدارة العليا',
        director_note:
          noteText ||
          res.dispatched_entry?.director_note ||
          existing?.director_note ||
          null,
        dispatched_at:
          res.dispatched_entry?.dispatched_at || new Date().toISOString(),
        mentions_extracted:
          res.dispatched_entry?.mentions_extracted ??
          existing?.mentions_extracted ??
          0,
        pages_peeled:
          res.dispatched_entry?.pages_peeled ?? existing?.pages_peeled,
        total_pages:
          res.dispatched_entry?.total_pages ?? existing?.total_pages,
        clusters_count:
          res.dispatched_entry?.clusters_count ?? existing?.clusters_count,
        volumes_completed:
          res.dispatched_entry?.volumes_completed ??
          existing?.volumes_completed,
        volumes_total:
          res.dispatched_entry?.volumes_total ??
          existing?.volumes_total ??
          (targetItem.volumes_count || targetItem.files.length),
      };
      return {
        ...prev,
        [targetItem.resource_id]: nextEntry,
      };
    });

    setSovereignDispatchItem(null);
    setSovereignDirectorNote('');
    setSovereignDispatchError(null);
    notify(
      'تم إدراج المصدر في المسار السيادي المستقل وبدأ تقشيره فوراً بأولوية قصوى في منجم التفريغ الآلي',
      'success'
    );
    void loadSovereignDispatchedMap();
  };

  // Modal Open Helpers
  const openCreateModal = () => {
    setEditingItem(null);
    setModalInitialTab('identity');
    setResourceModalOpen(true);
  };

  const openEditModal = (
    item: CentralLibraryResourceItem,
    tab: ResourceModalTabKey = 'identity'
  ) => {
    setEditingItem(item);
    setModalInitialTab(tab);
    setResourceModalOpen(true);
  };

  // Duplicate Relink Modal Helpers
  const openRelinkModal = (item: CentralLibraryResourceItem) => {
    setRelinkSourceItem(item);
    setRelinkSearchQuery(item.title);
    setSelectedTargetResourceId('');
    setRelinkMoveProjects(true);
    setRelinkError(null);
  };

  useEffect(() => {
    if (!relinkSourceItem) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsLoadingRelinkCandidates(true);
      const res = await fetchCentralLibraryList(
        {
          q: relinkSearchQuery.trim() || relinkSourceItem.title,
          pdf_filter: 'with_pdf',
          page: 1,
          page_size: 20,
        },
        controller.signal
      );
      if (!controller.signal.aborted) {
        setRelinkCandidates(
          res.ok
            ? res.items.filter(
                (cand) => cand.resource_id !== relinkSourceItem.resource_id
              )
            : []
        );
        setIsLoadingRelinkCandidates(false);
      }
    }, 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [relinkSourceItem, relinkSearchQuery]);

  const handleConfirmRelink = async () => {
    if (!relinkSourceItem || !selectedTargetResourceId || isSubmittingRelink) {
      return;
    }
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
        '✓ تم تحويل المشاريع والإحالات إلى الطبعة المرقمنة بنجاح.'
    );
    setRelinkSourceItem(null);
    void loadCatalog({ silent: true });
  };

  const geoDatalistOptions = useMemo(() => {
    const names = new Set<string>();
    for (const g of lookups.geo_arcs_level_1) names.add(g.name);
    for (const g of lookups.geo_arcs_level_2) {
      names.add(g.name);
      if (g.full_path) names.add(g.full_path);
    }
    for (const c of lookups.countries) names.add(c.name);
    return Array.from(names).slice(0, 120);
  }, [lookups]);

  return (
    <div dir="rtl" className="w-full max-w-7xl mx-auto space-y-5 text-right">
      {/* =====================================================================
          1. SOVEREIGN HEADER & BIDIRECTIONAL SYNC CONTROLS
         ===================================================================== */}
      <section className="rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#1F1F1C]/65">
              <span className="font-display font-bold text-[#9A6B2F]">
                مكتبة المصادر المركزية · الإصدار الشامل آدم برايم
              </span>
              <span aria-hidden="true">·</span>
              <span>مزامنة ثنائية PostgreSQL RDS + Amazon S3</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                آخر مزامنة: {formatSyncTimestamp(syncMeta.last_synced_at)}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-extrabold text-[#1F1F1C] tracking-tight">
              🏛️ مكتبة المصادر المركزية الموحدة
            </h1>
            <p className="text-xs sm:text-[13px] text-[#1F1F1C]/70 max-w-3xl leading-relaxed">
              كتالوج شامل يغطي 100% من جداول «آدم برايم» بأغلفة الكتب الأصلية،
              والنطاقات الجغرافية، والوسوم، وترميز القبائل والعائلات لتغذية بوصلة
              الاستقصاء العميق، مع رفع مباشر للـ PDF والأغلفة إلى Amazon S3.
            </p>
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={isSyncing}
                onClick={handleSyncWithAdamPrime}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55 whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#9A6B2F] ${
                    isSyncing ? 'animate-spin' : ''
                  }`}
                />
                <span>
                  {isSyncing
                    ? 'جارٍ المزامنة مع آدم برايم...'
                    : '🔄 مزامنة فورية مع آدم برايم'}
                </span>
              </button>

              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] text-xs font-display font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>➕ إضافة مصدر جديد ورفع PDF</span>
              </button>
            </div>
          )}
        </div>

        {/* Calm Scope Switcher: Genealogy Default vs Isolated DASI Epigraphy Archive vs All */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div
            role="tablist"
            aria-label="نطاق مكتبة المصادر"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EFE7DA] border border-[#D8C7B2]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'genealogy'}
              onClick={() => {
                setScope('genealogy');
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-display font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                scope === 'genealogy'
                  ? 'bg-[#FAF7F2] text-[#1F1F1C] shadow-xs'
                  : 'text-[#1F1F1C]/65 hover:text-[#1F1F1C]'
              }`}
            >
              📚 مكتبة الأنساب والتراث (الافتراضي)
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={scope === 'epigraphy_archive'}
              onClick={() => {
                setScope('epigraphy_archive');
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                scope === 'epigraphy_archive'
                  ? 'bg-[#FAF7F2] text-[#1F1F1C] shadow-xs'
                  : 'text-[#1F1F1C]/65 hover:text-[#1F1F1C]'
              }`}
            >
              🪨 أرشيف النقوش القديمة المعزول (
              {formatNumber(stats.isolated_epigraphy_count)})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={scope === 'all'}
              onClick={() => {
                setScope('all');
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                scope === 'all'
                  ? 'bg-[#FAF7F2] text-[#1F1F1C] shadow-xs'
                  : 'text-[#1F1F1C]/65 hover:text-[#1F1F1C]'
              }`}
            >
              الكل
              {stats.total_all_db ? ` (${formatNumber(stats.total_all_db)})` : ''}
            </button>
          </div>

          {scope === 'genealogy' && (stats.isolated_epigraphy_count || 0) > 0 && (
            <span className="text-[11px] text-[#1F1F1C]/60 tabular-nums">
              معزول تلقائياً: {formatNumber(stats.isolated_epigraphy_count)} نقش
              حجري أجنبي (DASI) خارج مسار الباحثين
            </span>
          )}
        </div>

        {/* Inline Feedback Banner */}
        {inlineBanner && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-bold border flex items-center justify-between gap-3 ${
              inlineBanner.type === 'success'
                ? 'bg-[#EDF5F0] border-[#2E5239]/35 text-[#2E5239]'
                : 'bg-[#FDF1EE] border-[#D97757]/45 text-[#A84327]'
            }`}
          >
            <span>{inlineBanner.text}</span>
            <button
              type="button"
              onClick={() => setInlineBanner(null)}
              aria-label="إغلاق"
              className="p-0.5 cursor-pointer opacity-70 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* ===================================================================
            2. CLICKABLE SOVEREIGN KPI CARDS (6 BALANCED METRICS)
           =================================================================== */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {/* KPI 1: Total Catalog */}
          <button
            type="button"
            onClick={resetAllFilters}
            className={`rounded-2xl p-3.5 text-right border transition-colors cursor-pointer ${
              !hasActiveFilters
                ? 'bg-[#FAF5E8] border-[#9A6B2F]'
                : 'bg-[#F5F1E8] hover:bg-[#EFE7DA] border-[#D8C7B2]'
            }`}
          >
            <div className="text-[11px] font-display font-bold text-[#1F1F1C]/65 flex items-center justify-between gap-1">
              <span>إجمالي الكتالوج</span>
              <Database className="w-3.5 h-3.5 text-[#9A6B2F]" />
            </div>
            <div className="text-xl font-mono font-extrabold tabular-nums text-[#1F1F1C] mt-1">
              {formatNumber(stats.total_resources)}
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 mt-0.5 tabular-nums">
              {stats.with_custom_cover
                ? `${formatNumber(stats.with_custom_cover)} غلاف رسمي`
                : 'آدم برايم + جذوري'}
            </div>
          </button>

          {/* KPI 2: Digitized PDF */}
          <button
            type="button"
            onClick={() => {
              setPdfFilter('with_pdf');
              setUsageFilter('all');
              setPage(1);
            }}
            className={`rounded-2xl p-3.5 text-right border transition-colors cursor-pointer ${
              pdfFilter === 'with_pdf' && usageFilter === 'all'
                ? 'bg-[#EDF5F0] border-[#2E5239]'
                : 'bg-[#F5F1E8] hover:bg-[#EFE7DA] border-[#D8C7B2]'
            }`}
          >
            <div className="text-[11px] font-display font-bold text-[#1F1F1C]/65 flex items-center justify-between gap-1">
              <span>مصادر مرقمنة PDF</span>
              <FileText className="w-3.5 h-3.5 text-[#2E5239]" />
            </div>
            <div className="text-xl font-mono font-extrabold tabular-nums text-[#2E5239] mt-1">
              {formatNumber(stats.with_pdf)}
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 mt-0.5 tabular-nums">
              بدون PDF: {formatNumber(stats.without_pdf)}
            </div>
          </button>

          {/* KPI 3: Linked Alpha + Adam Projects */}
          <button
            type="button"
            onClick={() => {
              setPdfFilter('all');
              setUsageFilter('linked_any');
              setPage(1);
            }}
            className={`rounded-2xl p-3.5 text-right border transition-colors cursor-pointer ${
              usageFilter === 'linked_any'
                ? 'bg-[#FAF5E8] border-[#D97757]'
                : 'bg-[#F5F1E8] hover:bg-[#EFE7DA] border-[#D8C7B2]'
            }`}
          >
            <div className="text-[11px] font-display font-bold text-[#1F1F1C]/65 flex items-center justify-between gap-1">
              <span>مرتبطة بالبحيرات</span>
              <FolderGit2 className="w-3.5 h-3.5 text-[#D97757]" />
            </div>
            <div className="text-xl font-mono font-extrabold tabular-nums text-[#1F1F1C] mt-1">
              {formatNumber(stats.linked_any)}
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 mt-0.5 tabular-nums">
              ألفا {formatNumber(stats.linked_alpha)} · مشاريع{' '}
              {formatNumber(stats.linked_adam_projects)}
            </div>
          </button>

          {/* KPI 4: Unindexed Digitized Gems */}
          <button
            type="button"
            onClick={() => {
              setPdfFilter('all');
              setUsageFilter('unindexed_gems');
              setPage(1);
            }}
            className={`rounded-2xl p-3.5 text-right border transition-colors cursor-pointer ${
              usageFilter === 'unindexed_gems'
                ? 'bg-[#FAF5E8] border-[#9A6B2F]'
                : 'bg-[#F5F1E8] hover:bg-[#EFE7DA] border-[#D8C7B2]'
            }`}
          >
            <div className="text-[11px] font-display font-bold text-[#1F1F1C]/65 flex items-center justify-between gap-1">
              <span>💎 كنوز غير مفرغة</span>
              <Gem className="w-3.5 h-3.5 text-[#9A6B2F]" />
            </div>
            <div className="text-xl font-mono font-extrabold tabular-nums text-[#9A6B2F] mt-1">
              {formatNumber(stats.unindexed_gems)}
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 mt-0.5">
              مرقمنة ولم تُفرّغ بعد
            </div>
          </button>

          {/* KPI 5: Uncoded Gems Needing Compass Coding */}
          <button
            type="button"
            onClick={() => {
              setPdfFilter('all');
              setUsageFilter('uncoded_gems');
              setPage(1);
            }}
            className={`rounded-2xl p-3.5 text-right border transition-colors cursor-pointer ${
              usageFilter === 'uncoded_gems'
                ? 'bg-[#FAF5E8] border-[#D97757]'
                : 'bg-[#F5F1E8] hover:bg-[#EFE7DA] border-[#D8C7B2]'
            }`}
          >
            <div className="text-[11px] font-display font-bold text-[#1F1F1C]/65 flex items-center justify-between gap-1">
              <span>🧭 تحتاج ترميزاً للبوصلة</span>
              <Compass className="w-3.5 h-3.5 text-[#D97757]" />
            </div>
            <div className="text-xl font-mono font-extrabold tabular-nums text-[#D97757] mt-1">
              {stats.uncoded_gems !== undefined
                ? formatNumber(stats.uncoded_gems)
                : 'عرض'}
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 mt-0.5">
              مرقمنة بلا وسوم أو قبائل
            </div>
          </button>

          {/* KPI 6: Duplicate Editions Radar */}
          <button
            type="button"
            onClick={() => {
              setPdfFilter('all');
              setUsageFilter('duplicate_editions');
              setPage(1);
            }}
            className={`rounded-2xl p-3.5 text-right border transition-colors cursor-pointer ${
              usageFilter === 'duplicate_editions'
                ? 'bg-[#FDF3EF] border-[#D97757]'
                : 'bg-[#F5F1E8] hover:bg-[#EFE7DA] border-[#D8C7B2]'
            }`}
          >
            <div className="text-[11px] font-display font-bold text-[#1F1F1C]/65 flex items-center justify-between gap-1">
              <span>⚖️ رادار الطبعات المكررة</span>
              <Scale className="w-3.5 h-3.5 text-[#9E3F21]" />
            </div>
            <div className="text-xl font-mono font-extrabold tabular-nums text-[#9E3F21] mt-1">
              {formatNumber(stats.duplicate_editions)}
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 mt-0.5">
              لمعالجة ازدواجية الربط
            </div>
          </button>
        </div>
      </section>

      {/* Zero-Trust Auto-Telemetry Mission Strip (System-Locked Read-Only) */}
      <AutoTelemetryMissionStrip
        roleProfileKey="LIBRARY_SOURCES"
        memberId={activeStaffId || activeStaffEmail || activeStaffName}
        memberEmail={activeStaffEmail}
        memberName={activeStaffName}
        refreshKey={`${stats.total_resources}_${stats.with_pdf}_${stats.duplicate_editions}`}
      />

      {/* =====================================================================
          3. ADVANCED SEARCH & MULTI-FACET FILTER BAR (INCLUDING TAG & GEO)
         ===================================================================== */}
      <section className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
          {/* Primary Search */}
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-[#1F1F1C]/45 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث بعنوان الكتاب، المؤلف، المحقق، الناشر، ISBN أو المعرّف..."
              className="w-full min-h-[42px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] pr-10 pl-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
            />
          </div>

          {/* Tag Quick Filter */}
          <div className="lg:col-span-3 relative">
            <Tag className="w-3.5 h-3.5 text-[#9A6B2F] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              list="central-lib-filter-tags"
              value={tagFilterInput}
              onChange={(e) => setTagFilterInput(e.target.value)}
              placeholder="تصفية بالوسم (مثال: أنساب، نجد)..."
              className="w-full min-h-[42px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] pr-9 pl-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
            />
            <datalist id="central-lib-filter-tags">
              {lookups.tags.slice(0, 80).map((t) => (
                <option key={t.name} value={t.name} />
              ))}
            </datalist>
          </div>

          {/* Geo Quick Filter */}
          <div className="lg:col-span-4 relative">
            <MapPin className="w-3.5 h-3.5 text-[#9A6B2F] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              list="central-lib-filter-geos"
              value={geoFilterInput}
              onChange={(e) => setGeoFilterInput(e.target.value)}
              placeholder="تصفية بالنطاق الجغرافي أو الدولة (Arc Group)..."
              className="w-full min-h-[42px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] pr-9 pl-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
            />
            <datalist id="central-lib-filter-geos">
              {geoDatalistOptions.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Second Row: PDF Filter, Usage Filter (with uncoded_gems), Category, Page Size */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-[#1F1F1C]/60 inline-flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-[#9A6B2F]" />
              <span>تصفية:</span>
            </span>

            <select
              aria-label="حالة الرقمنة PDF"
              value={pdfFilter}
              onChange={(e) => {
                setPdfFilter(e.target.value as CentralLibraryPdfFilter);
                setPage(1);
              }}
              className="min-h-[38px] rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-1.5 text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F] cursor-pointer"
            >
              <option value="all">الكل (مرقمن وغير مرقمن)</option>
              <option value="with_pdf">مرقمن (يوجد PDF)</option>
              <option value="without_pdf">غير مرقمن (بدون PDF)</option>
            </select>

            <select
              aria-label="الاستخدام والترميز"
              value={usageFilter}
              onChange={(e) => {
                setUsageFilter(e.target.value as CentralLibraryUsageFilter);
                setPage(1);
              }}
              className="min-h-[38px] rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-1.5 text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F] cursor-pointer"
            >
              <option value="all">جميع حالات الارتباط</option>
              <option value="uncoded_gems">
                🧭 كنوز تحتاج ترميزاً للبوصلة (uncoded_gems)
              </option>
              <option value="unindexed_gems">💎 كنوز مرقمنة غير مفرغة بعد</option>
              <option value="linked_any">مرتبطة بأي بحيرة أو مشروع</option>
              <option value="alpha">مرتبطة ببحيرة ألفا</option>
              <option value="adam_projects">مرتبطة بمشاريع آدم برايم</option>
              <option value="duplicate_editions">⚖️ طبعات مكررة بنفس العنوان</option>
              <option value="calibrated">✓ معايرة الغلاف والترقيم</option>
            </select>

            <select
              aria-label="نوع المصدر"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="min-h-[38px] rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-1.5 text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F] cursor-pointer"
            >
              {SOURCE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FDF1EE] hover:bg-[#F7E3DA] border border-[#D97757]/45 text-xs font-bold text-[#A84327] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 text-xs text-[#1F1F1C]/65">
            <span className="tabular-nums font-bold">
              النتائج: {formatNumber(totalFiltered)} مصدر
            </span>
            <span aria-hidden="true">·</span>
            <select
              aria-label="عدد العناصر بالصفحة"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] px-2 py-1 text-xs font-mono font-bold text-[#1F1F1C]"
            >
              <option value={25}>25 / صفحة</option>
              <option value={50}>50 / صفحة</option>
            </select>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. CATALOG LIST (WITH 3:4 BOOK COVERS, CODING FINGERPRINT & FULL CARD)
         ===================================================================== */}
      {errorMessage ? (
        <div className="rounded-2xl bg-[#FDF1EE] border border-[#D97757]/50 p-6 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-[#A84327] mx-auto" />
          <p className="text-sm font-display font-bold text-[#A84327]">
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={() => void loadCatalog()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D97757] text-[#FAF7F2] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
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
              className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-5 flex gap-4 animate-pulse"
            >
              <div className="w-[96px] aspect-[3/4] rounded-xl bg-[#E8DED2] shrink-0" />
              <div className="space-y-2.5 flex-1">
                <div className="h-5 w-2/3 max-w-md rounded-lg bg-[#E8DED2]" />
                <div className="h-3.5 w-1/2 max-w-xs rounded-lg bg-[#E8DED2]/80" />
                <div className="h-3.5 w-3/4 rounded-lg bg-[#E8DED2]/60" />
              </div>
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
            جرّب تعديل عبارة البحث أو الوسم أو النطاق الجغرافي، أو أضف مصدراً
            جديداً إلى الكتالوج الموحد.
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
        <div className="space-y-3.5">
          {items.map((item) => {
            const isVolumesExpanded = Boolean(
              expandedVolumesIds[item.resource_id]
            );
            const isFullCardExpanded = Boolean(
              expandedFullCardIds[item.resource_id]
            );
            const isProjectsExpanded = Boolean(
              expandedProjectsIds[item.resource_id]
            );

            const primaryMetaParts = [
              item.author ? `المؤلف: ${item.author}` : null,
              item.editor_verifier ? `تحقيق: ${item.editor_verifier}` : null,
              item.translators ? `ترجمة: ${item.translators}` : null,
              item.publishers ? `الناشر: ${item.publishers}` : null,
              item.edition ? `الطبعة: ${item.edition}` : null,
              item.pub_year ? `سنة ${item.pub_year}` : null,
            ].filter(Boolean) as string[];

            const classificationMetaParts = [
              item.book_category
                ? item.book_subcategory
                  ? `${item.book_category} / ${item.book_subcategory}`
                  : item.book_category
                : item.subtype || null,
              item.language ? `اللغة: ${item.language}` : null,
              item.possession_format.length > 0
                ? `الحيازة: ${item.possession_format.join('، ')}`
                : null,
              item.isbn ? `ISBN: ${item.isbn}` : null,
            ].filter(Boolean) as string[];

            const geoList = Array.from(
              new Set([
                ...item.geo_arc_hierarchy,
                ...item.countries_names,
                ...(item.country ? [item.country] : []),
              ])
            );

            const tribalList = Array.from(
              new Set([
                ...item.linked_adam_segments.map((s) => s.name),
                ...item.segmentary_tribes,
                ...(item.segmentary_B0 ? [item.segmentary_B0] : []),
              ])
            );

            const hasCompassCoding =
              geoList.length > 0 ||
              tribalList.length > 0 ||
              item.tags.length > 0;

            const showRelinkButton =
              canManage && !item.has_pdf && item.siblings_editions_count > 1;

            return (
              <article
                key={item.resource_id}
                className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] hover:border-[#9A6B2F]/70 transition-colors p-4 sm:p-5 space-y-3.5"
              >
                {/* Main Row: Right Cover Frame + Center Details + Actions */}
                <div className="flex flex-col sm:flex-row items-start gap-4">
                  {/* 1. Heritage 3:4 Book Cover Frame */}
                  <HeritageBookCoverFrame
                    resourceId={item.resource_id}
                    title={item.title}
                    author={item.author}
                    hasCustomCover={item.has_custom_cover}
                    hasAnyCover={item.has_any_cover}
                    cacheBuster={coverBustByResource[item.resource_id]}
                    canUploadCover={canManage}
                    isUploadingCover={
                      uploadingCoverResourceId === item.resource_id
                    }
                    onSelectCoverFile={(file) =>
                      void handleQuickCoverUpload(item, file)
                    }
                    size="card"
                  />

                  {/* 2. Center Content & Actions */}
                  <div className="flex-1 min-w-0 w-full space-y-2.5">
                    <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        {/* Title + Type + Copyable ID */}
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                          <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C] leading-snug">
                            {item.title}
                          </h3>
                          <span className="text-[11px] font-bold text-[#9A6B2F]">
                            {SOURCE_TYPE_LABELS[
                              (item.type || 'BOOK').toUpperCase()
                            ] ||
                              item.type ||
                              'كتاب'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyResourceId(item.resource_id)
                            }
                            title={`نسخ المعرّف: ${item.resource_id}`}
                            className="inline-flex items-center gap-1 text-[11px] font-mono text-[#1F1F1C]/55 hover:text-[#D97757] transition cursor-pointer"
                            dir="ltr"
                          >
                            <span>
                              #{item.short_id || item.resource_id.slice(0, 8)}
                            </span>
                            {copiedId === item.resource_id ? (
                              <Check className="w-3 h-3 text-[#2E5239]" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>

                        {/* Line 1: Author, Verifier, Translator, Publisher, Edition */}
                        {primaryMetaParts.length > 0 && (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#1F1F1C]/80 leading-relaxed">
                            {primaryMetaParts.map((part, pIdx) => (
                              <React.Fragment key={pIdx}>
                                {pIdx > 0 && (
                                  <span
                                    aria-hidden="true"
                                    className="text-[#D8C7B2]"
                                  >
                                    ·
                                  </span>
                                )}
                                <span>{part}</span>
                              </React.Fragment>
                            ))}
                          </div>
                        )}

                        {/* Line 2: Category, Subcategory, Language, Possession, ISBN */}
                        {classificationMetaParts.length > 0 && (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#1F1F1C]/65">
                            {classificationMetaParts.map((part, cIdx) => (
                              <React.Fragment key={cIdx}>
                                {cIdx > 0 && (
                                  <span
                                    aria-hidden="true"
                                    className="text-[#D8C7B2]"
                                  >
                                    ·
                                  </span>
                                )}
                                <span>{part}</span>
                              </React.Fragment>
                            ))}
                          </div>
                        )}

                        {/* Line 3: Digitization & Live Lake Linkage */}
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 font-bold tabular-nums ${
                              item.has_pdf ? 'text-[#2E5239]' : 'text-[#9A3412]'
                            }`}
                          >
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            {item.has_pdf
                              ? `مرقمن: ${formatNumber(
                                  item.volumes_count
                                )} مجلد (${formatNumber(
                                  item.total_pages_sum
                                )} ص)`
                              : 'غير مرقمن (بدون PDF)'}
                          </span>

                          {item.is_calibrated && (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-[#D8C7B2]"
                              >
                                ·
                              </span>
                              <span className="font-bold text-[#2E5239]">
                                ✓ مُعاير الغلاف
                              </span>
                            </>
                          )}

                          {item.alpha_records_count > 0 && (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-[#D8C7B2]"
                              >
                                ·
                              </span>
                              <span className="font-bold text-[#1F1F1C] tabular-nums">
                                ألفا: {formatNumber(item.alpha_records_count)}
                              </span>
                            </>
                          )}

                          {item.adam_mentions_count > 0 && (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-[#D8C7B2]"
                              >
                                ·
                              </span>
                              <span className="font-bold text-[#1F1F1C] tabular-nums">
                                شجرة آدم: {formatNumber(item.adam_mentions_count)}
                              </span>
                            </>
                          )}

                          {item.lake3_records_count > 0 && (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-[#D8C7B2]"
                              >
                                ·
                              </span>
                              <span className="font-bold text-[#1F1F1C] tabular-nums">
                                بحيرة 3: {formatNumber(item.lake3_records_count)}
                              </span>
                            </>
                          )}

                          {item.siblings_editions_count > 1 &&
                            !item.is_verified_distinct_edition && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-[#D8C7B2]"
                                >
                                  ·
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setSiblingsLabItem(item)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#FDF5E6] hover:bg-[#F7E8C8] border border-[#C8943A]/70 text-[#8C5A14] font-display font-extrabold text-[11px] cursor-pointer transition-colors tabular-nums whitespace-nowrap"
                                >
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    ⚠️ {formatNumber(item.siblings_editions_count)}{' '}
                                    نسخ/طبعات بنفس العنوان — افحص وقارن
                                  </span>
                                </button>
                              </>
                            )}
                        </div>
                      </div>

                      {/* Row Actions Cluster */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {item.has_pdf ? (
                          <button
                            type="button"
                            onClick={() =>
                              setLensSource(
                                toLensEvidence(item, item.files?.[0])
                              )
                            }
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D97757]/55 text-[#D97757] text-xs font-display font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>👁 معاينة بالعدسة</span>
                          </button>
                        ) : canManage ? (
                          <button
                            type="button"
                            onClick={() => openEditModal(item, 'pdf_volumes')}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FAF5E8] hover:bg-[#EFE4CC] border border-[#B4843F]/65 text-[#8C5E1A] text-xs font-display font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>📤 ارفع PDF لتفعيل العدسة</span>
                          </button>
                        ) : (
                          <span className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]/50 text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
                            <span>بدون PDF مرقمن</span>
                          </span>
                        )}

                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(item, 'identity')}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-display font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                            >
                              <Pencil className="w-3.5 h-3.5 text-[#9A6B2F]" />
                              <span>تعديل شامل</span>
                            </button>

                            {item.has_pdf && (
                              <button
                                type="button"
                                onClick={() =>
                                  openEditModal(item, 'pdf_volumes')
                                }
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] text-xs font-display font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>رفع مجلد PDF</span>
                              </button>
                            )}

                            {showRelinkButton && (
                              <button
                                type="button"
                                onClick={() => setSiblingsLabItem(item)}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FDF3EF] hover:bg-[#F7E3DA] border border-[#D97757] text-[#9E3F21] text-xs font-display font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                              >
                                <Scale className="w-3.5 h-3.5" />
                                <span>فحص الازدواجية</span>
                              </button>
                            )}
                          </>
                        )}

                        {/* Sovereign Dispatch to Data Lake 4 Mine (Strictly Maestro & General Manager) */}
                        {canSovereignDispatch &&
                          (item.has_pdf || item.files.length > 0) &&
                          (() => {
                            const dispatchedInfo =
                              dispatchedMap[item.resource_id];
                            if (dispatchedInfo) {
                              const liveState = getTrackedWorkflowRecord(
                                ticketStateMap,
                                item.resource_id
                              );
                              const fallbackRoute =
                                !liveState && staffList.length > 0
                                  ? evaluateJurisdictionRoutingLocal(staffList, {
                                      geoCountry:
                                        item.country ||
                                        item.countries_names?.[0] ||
                                        item.geo_arc_hierarchy?.[0] ||
                                        '',
                                      mmCode: item.segmentary_MM || undefined,
                                      contextText: item.title,
                                    }).recommendedMember
                                  : null;
                              const assigneeLabel =
                                liveState?.assignedResearcherName ||
                                fallbackRoute?.name ||
                                null;
                              const badgeMeta =
                                TICKET_WORKFLOW_BADGE_META[
                                  liveState?.workflowState ||
                                    (dispatchedInfo.mentions_extracted > 0
                                      ? 'IN_PROGRESS'
                                      : 'ASSIGNED_PENDING')
                                ];
                              return (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <div className="inline-flex items-center rounded-xl bg-[#FAF3E1] border border-[#C8943A] overflow-hidden">
                                    <span
                                      title={
                                        dispatchedInfo.director_note
                                          ? `توجيه: ${dispatchedInfo.director_note}`
                                          : 'مصدر موجه عبر المسار السيادي في منجم التفريغ الآلي'
                                      }
                                      className="min-h-[38px] px-3 py-1.5 text-[#8C5A14] text-xs font-display font-extrabold inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap"
                                    >
                                      <Crown className="w-3.5 h-3.5 text-[#B47D22] shrink-0" />
                                      <span>
                                        👑 موجه للمنجم (
                                        {formatNumber(
                                          dispatchedInfo.mentions_extracted
                                        )}{' '}
                                        شاهد)
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openSovereignDispatchModal(item)
                                      }
                                      title="إعادة توجيه المصدر أو تغيير مدير البحوث المسند إليه"
                                      className="min-h-[38px] px-2.5 py-1.5 border-r border-[#C8943A]/60 bg-[#F3E5C2]/70 hover:bg-[#ECD7A5] text-[#7A4D0D] text-[11px] font-display font-extrabold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                                    >
                                      <RefreshCw className="w-3 h-3 shrink-0" />
                                      <span>إعادة توجيه</span>
                                    </button>
                                  </div>
                                  {assigneeLabel && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FDFBF7] border border-[#D8C7B2] text-[#1F1F1C] text-[11px] font-bold">
                                      👤 يعمل عليها: {assigneeLabel}
                                    </span>
                                  )}
                                  <span
                                    className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-extrabold ${badgeMeta.badgeClass}`}
                                  >
                                    {badgeMeta.labelAr}
                                  </span>
                                </div>
                              );
                            }

                            return (
                              <button
                                type="button"
                                onClick={() => openSovereignDispatchModal(item)}
                                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#FAF3E1] hover:bg-[#F3E5C2] border border-[#C8943A] text-[#8C5A14] text-xs font-display font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                              >
                                <Zap className="w-3.5 h-3.5 text-[#B47D22] shrink-0" />
                                <span>⚡ توجيه لمنجم التفريغ الآلي</span>
                              </button>
                            );
                          })()}
                      </div>
                    </div>

                    {/* 3. Dedicated Compass Coding Fingerprint Strip */}
                    <div className="rounded-xl bg-[#F5F1E8]/85 border border-[#D8C7B2]/80 px-3.5 py-2.5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-display font-extrabold text-[#9A6B2F] inline-flex items-center gap-1">
                          <Compass className="w-3.5 h-3.5 shrink-0" />
                          <span>🧭 بصمة الترشيح والترميز البحثي</span>
                        </span>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => openEditModal(item, 'compass_coding')}
                            className="text-[11px] font-display font-bold text-[#9A6B2F] hover:underline cursor-pointer"
                          >
                            {hasCompassCoding
                              ? 'تحديث الترميز'
                              : '+ إضافة ترميز البوصلة الآن'}
                          </button>
                        )}
                      </div>

                      {hasCompassCoding ? (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#1F1F1C]/85">
                          {geoList.length > 0 && (
                            <span className="inline-flex flex-wrap items-center gap-1">
                              <span className="font-bold text-[#1F1F1C]/65">
                                📍 النطاق:
                              </span>
                              {geoList.slice(0, 4).map((g, idx) => (
                                <React.Fragment key={g}>
                                  {idx > 0 && (
                                    <span className="text-[#D8C7B2]">·</span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setGeoFilterInput(g);
                                      setDebouncedGeoFilter(g);
                                      setPage(1);
                                    }}
                                    className="font-bold text-[#1F1F1C] hover:text-[#9A6B2F] hover:underline cursor-pointer"
                                  >
                                    {g}
                                  </button>
                                </React.Fragment>
                              ))}
                              {geoList.length > 4 && (
                                <span className="text-[#1F1F1C]/55">
                                  +{geoList.length - 4}
                                </span>
                              )}
                            </span>
                          )}

                          {tribalList.length > 0 && (
                            <span className="inline-flex flex-wrap items-center gap-1">
                              <span className="font-bold text-[#1F1F1C]/65">
                                🧬 القبائل والعائلات:
                              </span>
                              <span className="font-bold text-[#2E5239]">
                                {tribalList.slice(0, 5).join(' · ')}
                                {tribalList.length > 5
                                  ? ` (+${tribalList.length - 5})`
                                  : ''}
                              </span>
                            </span>
                          )}

                          {item.tags.length > 0 && (
                            <span className="inline-flex flex-wrap items-center gap-1">
                              <span className="font-bold text-[#1F1F1C]/65">
                                🏷️ الوسوم:
                              </span>
                              {item.tags.slice(0, 6).map((tg, idx) => (
                                <React.Fragment key={tg}>
                                  {idx > 0 && (
                                    <span className="text-[#D8C7B2]">·</span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTagFilterInput(tg);
                                      setDebouncedTagFilter(tg);
                                      setPage(1);
                                    }}
                                    className="font-bold text-[#D97757] hover:underline cursor-pointer"
                                  >
                                    #{tg}
                                  </button>
                                </React.Fragment>
                              ))}
                              {item.tags.length > 6 && (
                                <span className="text-[#1F1F1C]/55">
                                  +{item.tags.length - 6}
                                </span>
                              )}
                            </span>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#1F1F1C]/55">
                          لم يُضف لهذا المصدر نطاق جغرافي أو قبائل أو وسوم بعد —
                          ترميزه يرفع دقة ترشيحه في بوصلة الاستقصاء العميق.
                        </p>
                      )}
                    </div>

                    {/* Linked Adam Prime Projects */}
                    {item.adam_projects.length > 0 && (() => {
                      const hasManyProjects = item.adam_projects.length > 3;
                      const visibleProjects =
                        hasManyProjects && !isProjectsExpanded
                          ? item.adam_projects.slice(0, 2)
                          : item.adam_projects;
                      const hiddenCount = item.adam_projects.length - 2;

                      return (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#1F1F1C]/80">
                          <span className="font-display font-bold text-[#D97757] ml-0.5">
                            مشاريع آدم برايم:
                          </span>
                          {visibleProjects.map((project, projIdx) => (
                            <span
                              key={`${item.resource_id}_proj_${projIdx}`}
                              title={project}
                              className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-[11px] font-medium text-[#1F1F1C]/85 max-w-full sm:max-w-[280px] truncate"
                            >
                              {project}
                            </span>
                          ))}
                          {hasManyProjects && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedProjectsIds((prev) => ({
                                  ...prev,
                                  [item.resource_id]: !prev[item.resource_id],
                                }))
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#FDF3EF] hover:bg-[#F7E3DA] border border-[#D97757]/50 text-[#A84327] text-[11px] font-display font-bold cursor-pointer transition-colors tabular-nums whitespace-nowrap"
                            >
                              {isProjectsExpanded ? (
                                <>
                                  <ChevronUp className="w-3 h-3 shrink-0" />
                                  <span>إخفاء المشاريع الإضافية</span>
                                </>
                              ) : (
                                <span>+{hiddenCount} مشاريع تجزئة أخرى</span>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Footer Toggles: Volumes List + Full Archival Detail Card */}
                <div className="pt-2.5 border-t border-[#D8C7B2]/60 flex flex-wrap items-center gap-x-5 gap-y-2">
                  {item.files.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedVolumesIds((prev) => ({
                          ...prev,
                          [item.resource_id]: !prev[item.resource_id],
                        }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F1F1C]/75 hover:text-[#D97757] transition cursor-pointer"
                    >
                      {isVolumesExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                      <span className="tabular-nums">
                        {isVolumesExpanded
                          ? 'إخفاء المجلدات المرقمنة'
                          : `عرض المجلدات المرقمنة (${formatNumber(
                              item.files.length
                            )})`}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedFullCardIds((prev) => ({
                        ...prev,
                        [item.resource_id]: !prev[item.resource_id],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A6B2F] hover:text-[#78511F] transition cursor-pointer"
                  >
                    {isFullCardExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isFullCardExpanded
                        ? 'إخفاء البطاقة التفصيلية الكاملة'
                        : 'عرض البطاقة التفصيلية الكاملة (الحقوق، المراجعة، البطاقة الذهبية والصلات)'}
                    </span>
                  </button>
                </div>

                {/* Expandable Digitized Volumes */}
                {isVolumesExpanded && item.files.length > 0 && (
                  <div className="divide-y divide-[#D8C7B2]/55 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2]/80 px-3.5 py-1">
                    {canSovereignDispatch && (() => {
                      const dispatchedInfo = dispatchedMap[item.resource_id];
                      return (
                        <div className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="inline-flex items-center gap-1.5 text-[#8C5A14] font-display font-extrabold">
                            <Crown className="w-3.5 h-3.5 text-[#B47D22] shrink-0" />
                            <span>
                              {dispatchedInfo
                                ? `👑 موجه للمنجم (${formatNumber(
                                    dispatchedInfo.mentions_extracted
                                  )} شاهد${
                                    dispatchedInfo.directed_by
                                      ? ` · بتوجيه ${dispatchedInfo.directed_by}`
                                      : ''
                                  })`
                                : 'توجيه جميع مجلدات هذا المصدر إلى منجم التفريغ الآلي بالمسار السيادي'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openSovereignDispatchModal(item)}
                            className="px-3 py-1 rounded-lg bg-[#FAF3E1] hover:bg-[#F3E5C2] border border-[#C8943A] text-[#8C5A14] text-[11px] font-display font-extrabold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
                          >
                            <Zap className="w-3 h-3 text-[#B47D22] shrink-0" />
                            <span>
                              {dispatchedInfo
                                ? 'إعادة التوجيه / تحديث الملاحظة'
                                : '⚡ توجيه لمنجم التفريغ الآلي'}
                            </span>
                          </button>
                        </div>
                      );
                    })()}
                    {item.files.map((fileItem, fIdx) => {
                      const hasDig =
                        fileItem.dig_id !== null &&
                        fileItem.dig_id !== undefined;
                      const volKey = hasDig
                        ? `${item.resource_id}::${String(fileItem.dig_id)}`
                        : '';
                      const isConfirmingDel =
                        hasDig && confirmDeleteVolKey === volKey;
                      const isDeletingVol =
                        hasDig && deletingVolKey === volKey;

                      return (
                        <div
                          key={`${item.resource_id}_file_${
                            fileItem.dig_id || fIdx
                          }`}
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
                            {fileItem.total_pages || fileItem.pages ? (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-[#D8C7B2]"
                                >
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

                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setLensSource(toLensEvidence(item, fileItem))
                              }
                              className="text-[11px] font-bold text-[#D97757] hover:underline cursor-pointer whitespace-nowrap"
                            >
                              فتح هذا المجلد بالعدسة
                            </button>

                            {canManage && hasDig && (
                              isConfirmingDel ? (
                                <span className="inline-flex items-center gap-1.5 bg-[#FDF1EE] border border-[#D97757] rounded-lg px-2 py-0.5">
                                  <span className="text-[10.5px] font-bold text-[#A84327]">
                                    تأكيد؟
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isDeletingVol}
                                    onClick={() =>
                                      void handleDeleteCardPdfVolume(
                                        item,
                                        fileItem
                                      )
                                    }
                                    className="px-1.5 py-0.5 rounded bg-[#A84327] text-[#FAF7F2] text-[10.5px] font-extrabold cursor-pointer disabled:opacity-50"
                                  >
                                    {isDeletingVol ? 'جارٍ...' : 'حذف'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDeletingVol}
                                    onClick={() => setConfirmDeleteVolKey(null)}
                                    className="px-1.5 py-0.5 rounded bg-[#FAF7F2] border border-[#D8C7B2] text-[10.5px] font-bold text-[#1F1F1C] cursor-pointer"
                                  >
                                    إلغاء
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={Boolean(deletingVolKey)}
                                  onClick={() => setConfirmDeleteVolKey(volKey)}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A84327] hover:underline cursor-pointer disabled:opacity-45 whitespace-nowrap"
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
                )}

                {/* Expandable Full Adam Prime Archival Detail Card */}
                {isFullCardExpanded && (
                  <div className="rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    {/* Column 1: Description, Golden Notes & Edition Extras */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-display font-extrabold text-[#9A6B2F]">
                        الوصف والبطاقة الذهبية والطبعة
                      </div>
                      {item.description && (
                        <p className="text-[#1F1F1C]/85 leading-relaxed">
                          <strong className="text-[#1F1F1C]">الوصف: </strong>
                          {item.description}
                        </p>
                      )}
                      {item.golden_notes && (
                        <p className="text-[#8C5E1A] leading-relaxed bg-[#FAF5E8] border border-[#C8A66B]/50 rounded-lg p-2.5">
                          <strong>✦ البطاقة الذهبية: </strong>
                          {item.golden_notes}
                        </p>
                      )}
                      {item.notes && (
                        <p className="text-[#1F1F1C]/75">
                          <strong>ملاحظات: </strong>
                          {item.notes}
                        </p>
                      )}
                      {item.other_identifications && (
                        <p className="text-[#1F1F1C]/75">
                          <strong>تعريفات أخرى: </strong>
                          {item.other_identifications}
                        </p>
                      )}
                      {item.distributors && (
                        <p className="text-[#1F1F1C]/75">
                          <strong>الموزع: </strong>
                          {item.distributors}
                        </p>
                      )}
                      {item.national_isbn && (
                        <p className="text-[#1F1F1C]/75 font-mono">
                          <strong>National ISBN: </strong>
                          {item.national_isbn}
                        </p>
                      )}
                      {item.possible_locations && (
                        <p className="text-[#1F1F1C]/75">
                          <strong>مواضع توافر النسخة: </strong>
                          {item.possible_locations}
                        </p>
                      )}
                      {!item.description &&
                        !item.golden_notes &&
                        !item.notes && (
                          <p className="text-[#1F1F1C]/50">
                            لا توجد ملاحظات وصفية مسجلة.
                          </p>
                        )}
                    </div>

                    {/* Column 2: Review, Contributors & Copyrights */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-display font-extrabold text-[#9A6B2F] flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>المراجعة والحقوق وفريق التحقيق</span>
                      </div>
                      <p className="text-[#1F1F1C]/80">
                        <strong>حالة المراجعة: </strong>
                        {item.review_status || 'غير محددة'}
                        {item.reviewers ? ` · المراجعون: ${item.reviewers}` : ''}
                      </p>
                      <p className="text-[#1F1F1C]/80">
                        <strong>حقوق النشر مطلوبة: </strong>
                        {formatTriBoolAr(item.copyrights_required)} ·{' '}
                        <strong>لدينا ترخيص: </strong>
                        {formatTriBoolAr(item.copyrights)}
                      </p>
                      {item.copyright_details && (
                        <p className="text-[#1F1F1C]/75">
                          <strong>تفاصيل الحقوق: </strong>
                          {item.copyright_details}
                        </p>
                      )}
                      {item.prepared_by_list.length > 0 && (
                        <p className="text-[#1F1F1C]/75">
                          <strong>إعداد: </strong>
                          {item.prepared_by_list.join('، ')}
                        </p>
                      )}
                      {item.revised_by_list.length > 0 && (
                        <p className="text-[#1F1F1C]/75">
                          <strong>مراجعة: </strong>
                          {item.revised_by_list.join('، ')}
                        </p>
                      )}
                      {item.certified_by_list.length > 0 && (
                        <p className="text-[#1F1F1C]/75">
                          <strong>توثيق/اعتماد: </strong>
                          {item.certified_by_list.join('، ')}
                        </p>
                      )}
                      {item.tree_quality && (
                        <p className="text-[#1F1F1C]/75">
                          <strong>جودة المشجرة: </strong>
                          {item.tree_quality}
                        </p>
                      )}
                      {item.external_url && (
                        <a
                          href={item.external_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#9A6B2F] font-bold hover:underline break-all"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span>فتح الرابط الخارجي للمصدر</span>
                        </a>
                      )}
                    </div>

                    {/* Column 3: Related Resources, Manuscript & Epigraphy */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-display font-extrabold text-[#9A6B2F]">
                        المصادر ذات الصلة والبيانات التخصصية
                      </div>
                      {item.related_resources_resolved.length > 0 ? (
                        <ul className="space-y-1">
                          {item.related_resources_resolved.map((rel) => (
                            <li key={rel.resource_id}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSearchInput(rel.title);
                                  setDebouncedQuery(rel.title);
                                  setPage(1);
                                }}
                                className="text-right font-bold text-[#D97757] hover:underline cursor-pointer"
                              >
                                ↗ {rel.title}
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[#1F1F1C]/50">
                          لا توجد مصادر ذات صلة مرتبطة حالياً.
                        </p>
                      )}

                      {item.manuscript_categories &&
                        item.manuscript_categories.length > 0 && (
                          <p className="text-[#1F1F1C]/75">
                            <strong>تصنيفات المخطوطة: </strong>
                            {item.manuscript_categories.join(' · ')}
                          </p>
                        )}

                      {(item.origin || item.origin_category_name) && (
                        <p className="text-[#1F1F1C]/75">
                          <strong>الأصل/النشأة: </strong>
                          {[
                            item.origin,
                            item.origin_category_name,
                            item.origin_subcategory_name,
                          ]
                            .filter(Boolean)
                            .join(' / ')}
                        </p>
                      )}

                      {item.epigraphy && (
                        <div className="rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] p-2.5 text-[11px] text-[#1F1F1C]/80">
                          <strong className="block text-[#9A6B2F] mb-1">
                            بيانات النقوش (Epigraphy):
                          </strong>
                          {typeof item.epigraphy === 'string'
                            ? item.epigraphy
                            : Object.entries(item.epigraphy)
                                .filter(([, v]) => v !== null && v !== '')
                                .map(([k, v]) => `${k}: ${String(v)}`)
                                .join(' · ')}
                        </div>
                      )}
                    </div>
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
          6. COMPREHENSIVE 5-TAB RESOURCE MODAL (FULL ADAM PRIME SCHEMA)
         ===================================================================== */}
      {canManage && (
        <CentralLibraryResourceModal
          isOpen={resourceModalOpen}
          onClose={() => setResourceModalOpen(false)}
          actorRole={actorRole}
          lookups={lookups}
          editingItem={editingItem}
          initialTab={modalInitialTab}
          coverCacheBuster={
            editingItem ? coverBustByResource[editingItem.resource_id] : undefined
          }
          onSaved={(msg) => {
            notify(msg, 'success');
            void loadCatalog({ silent: true });
          }}
          onCoverUpdated={(rid) => {
            const nowTick = Date.now();
            setCoverBustByResource((prev) => ({ ...prev, [rid]: nowTick }));
            setItems((prev) =>
              prev.map((row) =>
                row.resource_id === rid
                  ? { ...row, has_custom_cover: true, has_any_cover: true }
                  : row
              )
            );
          }}
        />
      )}

      {/* =====================================================================
          7. DUPLICATE EDITION RELINK MODAL
         ===================================================================== */}
      {relinkSourceItem && canManage && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1F1C]/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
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
            <div className="flex items-start justify-between gap-3 border-b border-[#D8C7B2] pb-3">
              <div className="space-y-0.5">
                <h3 className="text-base sm:text-lg font-display font-extrabold text-[#1F1F1C]">
                  🔗 معالجة ازدواجية ربط الطبعات (دون حذف أي طبعة)
                </h3>
                <p className="text-xs text-[#1F1F1C]/70">
                  المصدر غير المرقمن: <strong>{relinkSourceItem.title}</strong>
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmittingRelink}
                onClick={() => setRelinkSourceItem(null)}
                className="w-8 h-8 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] flex items-center justify-center text-[#1F1F1C] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {relinkError && (
              <div className="rounded-xl bg-[#FDF1EE] border border-[#D97757]/50 px-3.5 py-2 text-xs font-bold text-[#A84327]">
                {relinkError}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-display font-bold text-[#1F1F1C] block">
                ابحث واختر النسخة المرقمنة (PDF) المستهدفة لتحويل الارتباطات إليها:
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#1F1F1C]/45 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={relinkSearchQuery}
                  onChange={(e) => setRelinkSearchQuery(e.target.value)}
                  placeholder="ابحث باسم الكتاب..."
                  className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] pr-9 pl-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                />
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto divide-y divide-[#D8C7B2]/60 rounded-xl border border-[#D8C7B2] bg-[#FDFBF7]">
              {isLoadingRelinkCandidates ? (
                <div className="p-6 text-center text-xs text-[#1F1F1C]/60 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#9A6B2F]" />
                  <span>جارٍ البحث عن النسخ المرقمنة المطابقة...</span>
                </div>
              ) : relinkCandidates.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#1F1F1C]/60">
                  لم يُعثر على طبعات مرقمنة مطابقة لهذا البحث.
                </div>
              ) : (
                relinkCandidates.map((cand) => {
                  const selected =
                    selectedTargetResourceId === cand.resource_id;
                  return (
                    <div
                      key={cand.resource_id}
                      onClick={() =>
                        setSelectedTargetResourceId(cand.resource_id)
                      }
                      className={`p-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#FAF5E8]'
                          : 'hover:bg-[#F5F1E8]/70'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs font-display font-extrabold text-[#1F1F1C]">
                          {cand.title}
                        </div>
                        <div className="text-[11px] text-[#1F1F1C]/65 font-mono tabular-nums">
                          {cand.author ? `${cand.author} · ` : ''}
                          {cand.volumes_count} مجلد ({cand.total_pages_sum} ص) · #
                          {cand.short_id || cand.resource_id.slice(0, 8)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLensSource(toLensEvidence(cand));
                          }}
                          className="text-[11px] font-bold text-[#9A6B2F] hover:underline cursor-pointer"
                        >
                          معاينة
                        </button>
                        <span
                          className={`text-xs font-extrabold ${
                            selected ? 'text-[#2E5239]' : 'text-[#1F1F1C]/40'
                          }`}
                        >
                          {selected ? '✓ محدد' : 'اختيار'}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-[#1F1F1C] cursor-pointer">
              <input
                type="checkbox"
                checked={relinkMoveProjects}
                onChange={(e) => setRelinkMoveProjects(e.target.checked)}
                className="accent-[#D97757]"
              />
              <span>
                نقل ارتباطات مشاريع آدم برايم أيضاً إلى الطبعة المرقمنة المختارة
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D8C7B2]">
              <button
                type="button"
                disabled={isSubmittingRelink}
                onClick={() => setRelinkSourceItem(null)}
                className="px-4 py-2 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={!selectedTargetResourceId || isSubmittingRelink}
                onClick={() => void handleConfirmRelink()}
                className="px-5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] disabled:opacity-50 text-[#FAF7F2] text-xs font-display font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isSubmittingRelink && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>تأكيد التحويل ومعالجة الازدواجية</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          7.4 SOVEREIGN DISPATCH TO DATA LAKE 4 MINE MODAL (MAESTRO / GM ONLY)
         ===================================================================== */}
      {canSovereignDispatch && sovereignDispatchItem && (() => {
        const existingDispatch = dispatchedMap[sovereignDispatchItem.resource_id];
        const volumesAvailable =
          sovereignDispatchItem.volumes_count ||
          sovereignDispatchItem.files.length;
        const totalPdfPages = sovereignDispatchItem.files.reduce(
          (acc, f) => acc + Number(f.total_pages || f.pages || 0),
          0
        );

        return (
          <div
            className="fixed inset-0 z-50 bg-[#1F1F1C]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => {
              if (!isDispatchingSovereign) {
                setSovereignDispatchItem(null);
              }
            }}
          >
            <div
              dir="rtl"
              role="dialog"
              aria-modal="true"
              aria-label="توجيه مصدر لمنجم التفريغ الآلي"
              className="w-full max-w-xl rounded-3xl bg-[#FAF7F2] border border-[#C8943A] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-5 py-4 bg-[#FAF3E1] border-b border-[#C8943A]/60 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#F3E5C2] border border-[#C8943A] flex items-center justify-center shrink-0 mt-0.5">
                    <Crown className="w-4 h-4 text-[#8C5A14]" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <h3 className="text-base font-display font-extrabold text-[#1F1F1C]">
                      {existingDispatch
                        ? 'إعادة توجيه المصدر في المسار السيادي'
                        : 'توجيه مصدر لمنجم التفريغ الآلي'}
                    </h3>
                    <p className="text-[11.5px] text-[#8C5A14] font-bold">
                      مسار سيادي مستقل بأولوية قصوى · Data Lake 4 Mine
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isDispatchingSovereign}
                  onClick={() => setSovereignDispatchItem(null)}
                  className="p-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]/70 cursor-pointer disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 space-y-4">
                {/* Source Summary Card */}
                <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-3.5 space-y-2">
                  <div className="text-sm font-display font-extrabold text-[#1F1F1C] leading-snug">
                    {sovereignDispatchItem.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#1F1F1C]/75 tabular-nums">
                    <span className="inline-flex items-center gap-1 font-bold text-[#2E5239]">
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {formatNumber(volumesAvailable)} مجلد PDF متاح للتفريغ
                      </span>
                    </span>
                    {totalPdfPages > 0 && (
                      <>
                        <span aria-hidden="true" className="text-[#D8C7B2]">
                          ·
                        </span>
                        <span>{formatNumber(totalPdfPages)} صفحة إجمالاً</span>
                      </>
                    )}
                    {sovereignDispatchItem.author && (
                      <>
                        <span aria-hidden="true" className="text-[#D8C7B2]">
                          ·
                        </span>
                        <span>المؤلف: {sovereignDispatchItem.author}</span>
                      </>
                    )}
                  </div>
                  {existingDispatch && (
                    <div className="pt-2 border-t border-[#D8C7B2]/70 flex flex-wrap items-center gap-2 text-[11px] text-[#8C5A14] font-bold tabular-nums">
                      <span>
                        👑 حالة التوجيه السابقة: استُخرج{' '}
                        {formatNumber(existingDispatch.mentions_extracted)} شاهد
                      </span>
                      {existingDispatch.directed_by && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>بواسطة: {existingDispatch.directed_by}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Dual-Jurisdiction Researcher Assignment Picker */}
                {staffList.length > 0 && (
                  <ResearcherAssignmentPicker
                    staffList={staffList}
                    selectedResearcherId={dispatchAssignedResearcherId}
                    onSelectResearcher={(member, meta) => {
                      setDispatchAssignedResearcherId(member.id);
                      setDispatchOverrideConfirmed(meta.overrideConfirmed);
                    }}
                    geoCountry={
                      sovereignDispatchItem.country ||
                      sovereignDispatchItem.countries_names?.[0] ||
                      sovereignDispatchItem.geo_arc_hierarchy?.[0] ||
                      ''
                    }
                    mmCode={
                      sovereignDispatchItem.segmentary_MM ||
                      inferMmCodeFromLineageContext(
                        `${sovereignDispatchItem.title} ${(
                          sovereignDispatchItem.segmentary_tribes || []
                        ).join(' ')} ${(sovereignDispatchItem.tags || []).join(' ')}`
                      )
                    }
                    contextText={sovereignDispatchItem.title}
                    label="🎯 إسناد هذا المصدر إلى مدير البحوث المختص (توجيه آلي حسب النطاق)"
                  />
                )}

                {/* Optional Director Note Field */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="sovereign-director-note-input"
                    className="block text-xs font-display font-extrabold text-[#1F1F1C]"
                  >
                    ملاحظة توجيهية للباحثين (تظهر على تذاكر هذا المصدر في المنجم)
                  </label>
                  <textarea
                    id="sovereign-director-note-input"
                    rows={3}
                    value={sovereignDirectorNote}
                    onChange={(e) => setSovereignDirectorNote(e.target.value)}
                    disabled={isDispatchingSovereign}
                    placeholder="مثال: أولوية قصوى لتوثيق بطون وأفخاذ هذا المصدر"
                    className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3.5 py-2.5 text-xs text-[#1F1F1C] leading-relaxed focus:outline-none focus:border-[#C8943A] disabled:opacity-60"
                  />
                  <p className="text-[11px] text-[#1F1F1C]/60">
                    سيُوثّق التوجيه باسم:{' '}
                    <strong className="text-[#1F1F1C]">
                      {activeStaffName || 'الإدارة العليا'}
                    </strong>{' '}
                    وسيظهر في أعلى طابور منجم التفريغ الآلي فور الإطلاق.
                  </p>
                </div>

                {sovereignDispatchError && (
                  <div className="rounded-xl bg-[#FDF1EE] border border-[#D97757]/60 px-3.5 py-2.5 text-xs font-bold text-[#A84327] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{sovereignDispatchError}</span>
                  </div>
                )}

                {/* Modal Footer */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#D8C7B2]">
                  <button
                    type="button"
                    disabled={isDispatchingSovereign}
                    onClick={() => setSovereignDispatchItem(null)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-display font-bold text-[#1F1F1C] cursor-pointer disabled:opacity-50"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    disabled={isDispatchingSovereign}
                    onClick={() => void handleConfirmSovereignDispatch()}
                    className="min-h-[40px] px-5 py-2 rounded-xl bg-[#B47D22] hover:bg-[#9A6B2F] disabled:opacity-60 text-[#FAF7F2] text-xs font-display font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition"
                  >
                    {isDispatchingSovereign ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <Rocket className="w-4 h-4 shrink-0" />
                    )}
                    <span>🚀 إطلاق التفريغ الفوري في المسار السيادي</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* =====================================================================
          7.5 INTERACTIVE DUPLICATE EDITIONS COMPARISON LAB MODAL
         ===================================================================== */}
      <DuplicateEditionsLabModal
        isOpen={Boolean(siblingsLabItem)}
        sourceItem={siblingsLabItem}
        actorRole={actorRole}
        canManage={canManage}
        coverBustByResource={coverBustByResource}
        onClose={() => setSiblingsLabItem(null)}
        onInspectInLens={(targetSib) =>
          setLensSource(toLensEvidence(targetSib, targetSib.files?.[0]))
        }
        onResolved={(msg) => {
          notify(msg, 'success');
          void loadCatalog({ silent: true });
        }}
      />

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
