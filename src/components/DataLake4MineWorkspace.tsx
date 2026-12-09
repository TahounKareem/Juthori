import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crown,
  Database,
  Eye,
  Flame,
  Gem,
  GitBranch,
  Layers,
  Loader2,
  MapPin,
  Pickaxe,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  EMPTY_LAKE4_STATS,
  LAKE4_HARVEST_SYNC_EVENT,
  Lake4ClusterEvidence,
  Lake4ClusterRecord,
  Lake4ClusterStatusFilter,
  Lake4FactoryStats,
  Lake4ReviewAction,
  Lake4SovereignSummary,
  fetchLake4Clusters,
  fetchLake4Stats,
  reviewLake4Cluster,
  runLake4HarvestBatch,
} from '../services/lake4HarvestService';
import {
  AdamTreeSearchCandidate,
  searchAdamTreeCandidateNodes,
} from '../services/researchCompassService';
import { CorroboratingAlphaEvidence } from '../types/juthori';
import { MasterSourceLinkRecord } from '../services/masterSourceLinksService';
import { ResearchSourceInspectorDrawer } from './ResearchSourceInspectorDrawer';
import { TeamMemberRecord } from '../services/firestoreService';
import { stageAdamTreeProposal } from '../services/adamSovereignFirewallService';
import {
  JURISDICTION_TICKET_STATE_SYNC_EVENT,
  TICKET_WORKFLOW_BADGE_META,
  TicketWorkflowStateRecord,
  evaluateJurisdictionRoutingLocal,
  fetchAllTicketWorkflowStates,
  formatJurisdictionBrief,
  getActiveResearchManagers,
  getTrackedWorkflowRecord,
  inferMmCodeFromLineageContext,
  isExecutiveMaestroOrGM,
  upsertTicketWorkflowState,
} from '../services/jurisdictionService';
import { ResearcherAssignmentPicker } from './ResearcherAssignmentPicker';
import { AutoTelemetryMissionStrip } from './AutoTelemetryMissionStrip';

export interface DataLake4MineWorkspaceProps {
  activeStaffName: string;
  activeStaffRole: string;
  activeStaffId?: string;
  activeStaffEmail?: string;
  staffList?: TeamMemberRecord[];
  compactMode?: boolean;
  onToast?: (message: string) => void;
  onOpenSovereignApproval?: () => void;
  onBackToCommandHub?: () => void;
}

const PAGE_LIMIT = 25;

function formatNum(n?: number | null): string {
  return Number(n || 0).toLocaleString('en-US');
}

function getDirectedBookStatusMeta(status?: string | null): {
  label: string;
  badgeClass: string;
} {
  const clean = (status || '').trim().toUpperCase();
  if (clean === 'COMPLETED' || clean === 'DONE' || clean === 'FINISHED') {
    return {
      label: 'مكتمل التقشير',
      badgeClass: 'bg-[#EDF5F0] border-[#2E5239]/35 text-[#2E5239]',
    };
  }
  if (
    clean === 'IN_PROGRESS' ||
    clean === 'RUNNING' ||
    clean === 'PEELING' ||
    clean === 'ACTIVE'
  ) {
    return {
      label: 'قيد التقشير السيادي',
      badgeClass: 'bg-[#FDF5E6] border-[#C8943A] text-[#8C5A14]',
    };
  }
  if (clean === 'FAILED' || clean === 'ERROR') {
    return {
      label: 'يحتاج إعادة محاولة',
      badgeClass: 'bg-[#FDF1EE] border-[#D97757]/60 text-[#A84327]',
    };
  }
  return {
    label: 'في المسار السيادي',
    badgeClass: 'bg-[#FAF7F2] border-[#C8943A]/60 text-[#8C5A14]',
  };
}

function canTriggerHarvestBatch(role: string): boolean {
  const r = (role || '').trim().toLowerCase();
  return (
    r.includes('مايسترو') ||
    r.includes('maestro') ||
    r.includes('مدير عام') ||
    r.includes('general_manager') ||
    r.includes('مدير البحوث') ||
    r.includes('research_manager')
  );
}

function normalizeArabicEntityForCompare(value?: string | null): string {
  if (!value) return '';
  return value
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function stripGenealogyPrefix(normalized: string): string {
  return normalized
    .replace(/^(?:عائله|اسره|قبيله|ال|بني|بنو|اولاد|ذوي|ذوو)\s+/u, '')
    .replace(/^ال(?=\S{2,})/u, '')
    .trim();
}

function getAdamTreeRelationBadge(cluster: Lake4ClusterRecord): {
  label: string;
  badgeClass: string;
} {
  const hasAdamNode = Boolean(
    cluster.matched_adam_node_id &&
      String(cluster.matched_adam_node_id).trim().length > 0
  );

  if (!hasAdamNode) {
    return {
      label: '🧭 كيان نسبي مستخرج بانتظار تحديد العقدة الأم',
      badgeClass:
        'bg-[#F5F1E8] border-[#D8C7B2] text-[#1F1F1C]/75',
    };
  }

  const nodeName = (
    cluster.matched_adam_node_name ||
    cluster.matched_adam_node_id ||
    ''
  ).trim();
  const normCluster = normalizeArabicEntityForCompare(cluster.display_name);
  const normNode = normalizeArabicEntityForCompare(nodeName);
  const coreCluster = stripGenealogyPrefix(normCluster);
  const coreNode = stripGenealogyPrefix(normNode);

  const isSameNode =
    (normCluster.length > 0 && normCluster === normNode) ||
    (coreCluster.length > 0 && coreCluster === coreNode);

  if (isSameNode) {
    return {
      label: `📚 تعزيز مرجعي ومواطن لعقدة (${nodeName})`,
      badgeClass:
        'bg-[#FAF3E1] border-[#C8943A]/45 text-[#8C5A14]',
    };
  }

  return {
    label: `🌱 فرع مقترح لإثراء عقدة (${nodeName})`,
    badgeClass:
      'bg-[#EDF5F0] border-[#2E5239]/35 text-[#2E5239]',
  };
}

function buildLensEvidenceFromLake4(
  cluster: Lake4ClusterRecord,
  ev: Lake4ClusterEvidence
): CorroboratingAlphaEvidence {
  return {
    alpha_id: `lake4_${cluster.cluster_key}_${String(ev.mention_id)}`,
    record_name: cluster.display_name,
    source_book: ev.book_title,
    resource_id: ev.resource_id || undefined,
    dig_id: ev.dig_id ?? undefined,
    volume:
      ev.volume !== null && ev.volume !== undefined && String(ev.volume).trim() !== ''
        ? String(ev.volume)
        : '1',
    page:
      ev.pdf_page !== null && ev.pdf_page !== undefined
        ? String(ev.pdf_page)
        : '1',
    locations: ev.locations.length > 0 ? ev.locations.join(' · ') : undefined,
    lineage_ancestors:
      ev.lineage_chain.length > 0 ? ev.lineage_chain.join(' ← ') : undefined,
    notables:
      ev.notable_figures.length > 0 ? ev.notable_figures.join(' · ') : undefined,
    priority_tier: 'PRIORITY_1_COUNTRY_BOOK',
    source_lake: 'منجم Data Lake 4 (التفريغ الآلي)',
    data_lake_badge: ev.edition
      ? `${ev.edition} · Lake 4`
      : 'منجم التفريغ الآلي · Data Lake 4',
    raw_text: ev.verbatim_excerpt || undefined,
  };
}

export const DataLake4MineWorkspace: React.FC<DataLake4MineWorkspaceProps> = ({
  activeStaffName,
  activeStaffRole,
  activeStaffId,
  activeStaffEmail = '',
  staffList = [],
  compactMode = false,
  onToast,
  onOpenSovereignApproval,
}) => {
  const isExecutiveUser = useMemo(
    () => isExecutiveMaestroOrGM(activeStaffRole),
    [activeStaffRole]
  );
  const activeResearchManagers = useMemo(
    () => getActiveResearchManagers(staffList),
    [staffList]
  );
  const allowHarvestTrigger = useMemo(
    () => canTriggerHarvestBatch(activeStaffRole),
    [activeStaffRole]
  );

  // Live Jurisdiction Ticket State Map & Executive Researcher Filter
  const [ticketStateMap, setTicketStateMap] = useState<
    Record<string, TicketWorkflowStateRecord>
  >({});
  const [executiveResearcherFilter, setExecutiveResearcherFilter] =
    useState<string>('ALL');

  useEffect(() => {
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
  }, []);

  // Live Factory Stats
  const [stats, setStats] = useState<Lake4FactoryStats>(EMPTY_LAKE4_STATS);
  const [loadingStats, setLoadingStats] = useState<boolean>(true);
  const [runningBatch, setRunningBatch] = useState<boolean>(false);

  // Filters & Pagination
  const [statusFilter, setStatusFilter] =
    useState<Lake4ClusterStatusFilter>('READY_PROACTIVE');
  const [sovereignOnly, setSovereignOnly] = useState<boolean>(false);
  const [multiSourceOnly, setMultiSourceOnly] = useState<boolean>(false);
  const [adamLinkedOnly, setAdamLinkedOnly] = useState<boolean>(false);
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [offset, setOffset] = useState<number>(0);

  // Sovereign Track Summary & Collapsible Books Strip
  const [sovereignSummary, setSovereignSummary] =
    useState<Lake4SovereignSummary | null>(null);
  const [directedBooksExpanded, setDirectedBooksExpanded] =
    useState<boolean>(true);

  // Clusters Queue
  const [clusters, setClusters] = useState<Lake4ClusterRecord[]>([]);
  const [totalClusters, setTotalClusters] = useState<number>(0);
  const [loadingClusters, setLoadingClusters] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedClusterKey, setSelectedClusterKey] = useState<string>('');

  // Active Cluster Rapid Editor State
  const [editDisplayName, setEditDisplayName] = useState<string>('');
  const [editLineageChain, setEditLineageChain] = useState<string[]>([]);
  const [newStationInput, setNewStationInput] = useState<string>('');
  const [editLocationsInput, setEditLocationsInput] = useState<string>('');
  const [targetAdamNodeId, setTargetAdamNodeId] = useState<string>('');
  const [targetAdamNodeName, setTargetAdamNodeName] = useState<string>('');
  const [researcherNotes, setResearcherNotes] = useState<string>('');
  const [submittingAction, setSubmittingAction] =
    useState<Lake4ReviewAction | null>(null);

  // Live Adam Tree Parent Node Search
  const [showAdamPicker, setShowAdamPicker] = useState<boolean>(false);
  const [adamSearchQuery, setAdamSearchQuery] = useState<string>('');
  const [adamSearchResults, setAdamSearchResults] = useState<
    AdamTreeSearchCandidate[]
  >([]);
  const [isSearchingAdam, setIsSearchingAdam] = useState<boolean>(false);
  const adamAbortRef = useRef<AbortController | null>(null);

  // Inline Banner Feedback
  const [inlineBanner, setInlineBanner] = useState<{
    type: 'success' | 'error';
    text: string;
    showSovereignCta?: boolean;
  } | null>(null);

  // Manuscript Lens Drawer
  const [lensSource, setLensSource] =
    useState<CorroboratingAlphaEvidence | null>(null);
  const [lensSourceLinksMap, setLensSourceLinksMap] = useState<
    Record<string, MasterSourceLinkRecord>
  >({});

  const notify = useCallback(
    (
      text: string,
      type: 'success' | 'error' = 'success',
      showSovereignCta = false
    ) => {
      setInlineBanner({ type, text, showSovereignCta });
      if (type === 'success' && onToast) {
        onToast(text);
      }
      window.setTimeout(() => {
        setInlineBanner((prev) => (prev?.text === text ? null : prev));
      }, 7500);
    },
    [onToast]
  );

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setOffset(0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Load Factory Stats
  const loadStats = useCallback(async (signal?: AbortSignal) => {
    setLoadingStats(true);
    const res = await fetchLake4Stats(signal);
    if (signal?.aborted) return;
    if (res.ok) {
      setStats(res.stats);
    }
    setLoadingStats(false);
  }, []);

  // Load Clusters
  const clustersReqIdRef = useRef(0);
  const loadClusters = useCallback(
    async (opts?: { silent?: boolean }) => {
      const reqId = ++clustersReqIdRef.current;
      const controller = new AbortController();
      if (!opts?.silent) {
        setLoadingClusters(true);
      }
      setErrorMessage(null);

      let res = await fetchLake4Clusters(
        {
          q: debouncedQuery,
          status: statusFilter,
          multi_source_only: multiSourceOnly,
          adam_linked_only: adamLinkedOnly,
          sovereign_only: sovereignOnly,
          limit: PAGE_LIMIT,
          offset,
        },
        controller.signal
      );

      if (reqId !== clustersReqIdRef.current) return;

      // If READY_PROACTIVE returns 0 clusters on initial open (e.g. server holds 150 clusters across statuses),
      // automatically widen to 'ALL' so clicking the 150-badge icon never renders an empty queue!
      if (
        res.ok &&
        res.clusters.length === 0 &&
        statusFilter === 'READY_PROACTIVE' &&
        !debouncedQuery &&
        !multiSourceOnly &&
        !adamLinkedOnly &&
        !sovereignOnly &&
        offset === 0
      ) {
        const allRes = await fetchLake4Clusters(
          {
            status: 'ALL',
            multi_source_only: false,
            adam_linked_only: false,
            sovereign_only: false,
            limit: PAGE_LIMIT,
            offset: 0,
          },
          controller.signal
        );
        if (reqId !== clustersReqIdRef.current) return;
        if (allRes.ok && allRes.clusters.length > 0) {
          res = allRes;
          setStatusFilter('ALL');
        }
      }

      if (!res.ok) {
        setErrorMessage(res.error || 'تعذر تحميل عناقيد منجم Data Lake 4.');
        setLoadingClusters(false);
        return;
      }

      setClusters(res.clusters);
      setTotalClusters(res.total);
      if (res.sovereign_summary) {
        setSovereignSummary(res.sovereign_summary);
      }
      setSelectedClusterKey((prev) => {
        if (prev && res.clusters.some((c) => c.cluster_key === prev)) {
          return prev;
        }
        return res.clusters[0]?.cluster_key || '';
      });
      setLoadingClusters(false);
    },
    [
      debouncedQuery,
      statusFilter,
      multiSourceOnly,
      adamLinkedOnly,
      sovereignOnly,
      offset,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadStats(controller.signal);
    const onSync = () => {
      void loadStats();
      void loadClusters({ silent: true });
    };
    window.addEventListener(LAKE4_HARVEST_SYNC_EVENT, onSync);
    return () => {
      controller.abort();
      window.removeEventListener(LAKE4_HARVEST_SYNC_EVENT, onSync);
    };
  }, [loadStats, loadClusters]);

  useEffect(() => {
    void loadClusters();
  }, [loadClusters]);

  const resolveClusterJurisdictionMeta = useCallback(
    (cluster: Lake4ClusterRecord) => {
      const liveState = getTrackedWorkflowRecord(
        ticketStateMap,
        cluster.cluster_key
      );
      const geoHint = cluster.merged_locations?.[0] || '';
      const mmHint = inferMmCodeFromLineageContext(
        `${cluster.display_name} ${cluster.primary_macro_tribe || ''} ${(
          cluster.merged_lineage || []
        ).join(' ')}`
      );
      const autoRoute = evaluateJurisdictionRoutingLocal(staffList, {
        geoCountry: geoHint,
        mmCode: mmHint,
        contextText: `${cluster.display_name} ${cluster.primary_macro_tribe || ''} ${(
          cluster.merged_locations || []
        ).join(' ')}`,
      });
      const assignedId =
        liveState?.assignedResearcherId ||
        autoRoute.recommendedMember?.id ||
        '';
      const assignedName =
        liveState?.assignedResearcherName ||
        autoRoute.recommendedMember?.name ||
        '';
      const workflowState =
        liveState?.workflowState ||
        (cluster.status === 'SENT_TO_SOVEREIGN'
          ? 'PENDING_SOVEREIGN_APPROVAL'
          : cluster.status === 'VERIFIED_WAITING_ANCHOR'
          ? 'IN_PROGRESS'
          : 'ASSIGNED_PENDING');
      return {
        assignedId,
        assignedName,
        workflowState,
        geoHint,
        mmHint,
        liveState,
      };
    },
    [ticketStateMap, staffList]
  );

  // Strict Workspace Isolation for non-executive Research Managers + Executive Filter for GM/Maestro
  const visibleClusters = useMemo(() => {
    return clusters.filter((cluster) => {
      const meta = resolveClusterJurisdictionMeta(cluster);
      if (!isExecutiveUser) {
        if (activeStaffId && meta.assignedId) {
          return (
            meta.assignedId === activeStaffId ||
            (activeStaffName &&
              meta.assignedName.trim() === activeStaffName.trim())
          );
        }
        if (activeStaffName && meta.assignedName) {
          return meta.assignedName.trim() === activeStaffName.trim();
        }
        return true;
      }
      if (executiveResearcherFilter !== 'ALL') {
        const target = activeResearchManagers.find(
          (m) => m.id === executiveResearcherFilter
        );
        return (
          meta.assignedId === executiveResearcherFilter ||
          (target ? meta.assignedName.trim() === target.name.trim() : false)
        );
      }
      return true;
    });
  }, [
    clusters,
    resolveClusterJurisdictionMeta,
    isExecutiveUser,
    activeStaffId,
    activeStaffName,
    executiveResearcherFilter,
    activeResearchManagers,
  ]);

  const activeCluster = useMemo(
    () =>
      visibleClusters.find((c) => c.cluster_key === selectedClusterKey) ||
      visibleClusters[0] ||
      null,
    [visibleClusters, selectedClusterKey]
  );

  // Hydrate quick editor whenever activeCluster changes
  useEffect(() => {
    if (!activeCluster) {
      setEditDisplayName('');
      setEditLineageChain([]);
      setEditLocationsInput('');
      setTargetAdamNodeId('');
      setTargetAdamNodeName('');
      setResearcherNotes('');
      setShowAdamPicker(false);
      setAdamSearchQuery('');
      setAdamSearchResults([]);
      return;
    }
    setEditDisplayName(activeCluster.display_name || '');
    setEditLineageChain(activeCluster.merged_lineage || []);
    setEditLocationsInput((activeCluster.merged_locations || []).join('، '));
    setTargetAdamNodeId(activeCluster.matched_adam_node_id || '');
    setTargetAdamNodeName(activeCluster.matched_adam_node_name || '');
    setResearcherNotes('');
    setNewStationInput('');
    setShowAdamPicker(false);
    setAdamSearchQuery(
      activeCluster.matched_adam_node_name ||
        activeCluster.primary_macro_tribe ||
        activeCluster.merged_lineage[activeCluster.merged_lineage.length - 1] ||
        ''
    );
    setAdamSearchResults([]);
  }, [activeCluster?.cluster_key]);

  // Live Adam Tree Node Search
  useEffect(() => {
    if (!showAdamPicker) return;
    const q = adamSearchQuery.trim();
    if (q.length < 2) {
      setAdamSearchResults([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      adamAbortRef.current?.abort();
      const ctrl = new AbortController();
      adamAbortRef.current = ctrl;
      setIsSearchingAdam(true);
      const list = await searchAdamTreeCandidateNodes(q, ctrl.signal);
      if (!cancelled && !ctrl.signal.aborted) {
        setAdamSearchResults(list);
        setIsSearchingAdam(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [adamSearchQuery, showAdamPicker]);

  const handleRunHarvestBatchNow = async () => {
    if (!allowHarvestTrigger || runningBatch) return;
    setRunningBatch(true);
    const res = await runLake4HarvestBatch({
      max_books: 4,
      max_pages_per_book: 150,
      allow_ocr_pages: 6,
    });
    setRunningBatch(false);
    if (!res.ok) {
      notify(res.error || 'تعذر تشغيل وجبة الحصاد الفورية.', 'error');
      return;
    }
    const details: string[] = [];
    if (res.books_processed) details.push(`${formatNum(res.books_processed)} كتب`);
    if (res.pages_peeled) details.push(`${formatNum(res.pages_peeled)} صفحة مقشرة`);
    if (res.mentions_extracted) details.push(`${formatNum(res.mentions_extracted)} شاهد`);
    if (res.clusters_updated) details.push(`${formatNum(res.clusters_updated)} عنقود`);
    notify(
      details.length > 0
        ? `⚡ اكتملت وجبة الحصاد الفورية: ${details.join(' · ')}.`
        : res.message || '⚡ تم تشغيل وجبة الحصاد الآلي وتحديث العناقيد بنجاح.'
    );
    void loadStats();
    void loadClusters({ silent: true });
  };

  const handleAddLineageStation = () => {
    const clean = newStationInput.trim();
    if (!clean) return;
    setEditLineageChain((prev) => [...prev, clean]);
    setNewStationInput('');
  };

  const handleRemoveLineageStation = (idx: number) => {
    setEditLineageChain((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleMoveLineageStation = (idx: number, dir: -1 | 1) => {
    setEditLineageChain((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const handleSubmitReview = async (action: Lake4ReviewAction) => {
    if (!activeCluster || submittingAction) return;
    const cleanName = editDisplayName.trim() || activeCluster.display_name;
    const cleanLocations = editLocationsInput
      .split(/[،,|؛]/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (
      action === 'APPROVE_TO_SOVEREIGN' &&
      !targetAdamNodeId &&
      !targetAdamNodeName.trim()
    ) {
      notify(
        'يرجى تأكيد العقدة الأم في شجرة آدم قبل الرفع لبوابة التصديق السيادي، أو اختر «حفظ كعنقود محقق بانتظار عقدة أم».',
        'error'
      );
      setShowAdamPicker(true);
      return;
    }

    setSubmittingAction(action);
    const res = await reviewLake4Cluster({
      cluster_key: activeCluster.cluster_key,
      action,
      display_name: cleanName,
      lineage_chain: editLineageChain,
      locations: cleanLocations,
      target_adam_node_id: targetAdamNodeId || null,
      target_adam_node_name: targetAdamNodeName.trim() || null,
      researcher_notes: researcherNotes,
      researcher_name: activeStaffName || 'باحث جذوري',
    });
    setSubmittingAction(null);

    if (!res.ok) {
      notify(res.error || 'تعذر تنفيذ قرار المراجعة لهذا العنقود.', 'error');
      return;
    }

    if (action === 'APPROVE_TO_SOVEREIGN') {
      const currentActorMember = staffList.find(
        (m) =>
          (activeStaffId && m.id === activeStaffId) ||
          m.name.trim() === (activeStaffName || '').trim()
      );
      const actorScopeLabel = currentActorMember?.jurisdictionScope
        ? formatJurisdictionBrief(currentActorMember.jurisdictionScope)
        : undefined;
      const evidenceSummary = (activeCluster.evidences || [])
        .slice(0, 4)
        .map(
          (ev) =>
            `${ev.book_title}${ev.volume ? ` (ج${ev.volume}` : ''}${
              ev.pdf_page ? `${ev.volume ? ' / ' : ' ('}ص${ev.pdf_page})` : ev.volume ? ')' : ''
            }`
        )
        .join(' · ');

      await stageAdamTreeProposal({
        actionType: 'add_vertical_link',
        targetNodeId: `lake4_${activeCluster.cluster_key}`,
        targetNodeName: cleanName,
        parentNodeId: targetAdamNodeId || undefined,
        parentNodeName:
          targetAdamNodeName.trim() ||
          activeCluster.primary_macro_tribe ||
          'شجرة آدم المرجعية',
        ancestralChainPreview:
          editLineageChain.length > 0
            ? editLineageChain.join(' ← ')
            : activeCluster.primary_macro_tribe || undefined,
        sourceReferenceText:
          evidenceSummary || 'توثيق منجم التفريغ الآلي (Data Lake 4)',
        submittedByResearcherId: activeStaffId || 'lake4_researcher',
        submittedByResearcherName: activeStaffName || 'مدير البحوث',
        submittedByResearcherScope: actorScopeLabel,
        sourceTrackLabelAr: 'منجم التفريغ الآلي',
        sourceTicketId: activeCluster.cluster_key,
        sourceFamilyName: cleanName,
      });

      const savedState = await upsertTicketWorkflowState({
        entityId: activeCluster.cluster_key,
        entityType: 'lake4_cluster',
        assignedResearcherId:
          activeStaffId ||
          resolveClusterJurisdictionMeta(activeCluster).assignedId ||
          'researcher',
        assignedResearcherName:
          activeStaffName ||
          resolveClusterJurisdictionMeta(activeCluster).assignedName ||
          'مدير البحوث',
        workflowState: 'PENDING_SOVEREIGN_APPROVAL',
        sourceTrackLabelAr: 'منجم التفريغ الآلي',
        geoCountry: cleanLocations[0] || undefined,
        updatedBy: activeStaffName || 'مدير البحوث',
      });
      setTicketStateMap((prev) => ({
        ...prev,
        [activeCluster.cluster_key]: savedState,
      }));

      notify(
        `👑 تم اعتماد عنقود «${cleanName}» (${formatNum(
          activeCluster.sources_count
        )} مصادر) وإحالته لطابور التصديق السيادي لإثراء شجرة آدم دون مساس مباشر بشجرة آدم ✓`,
        'success',
        true
      );
    } else if (action === 'SAVE_VERIFIED_LAKE4') {
      const savedState = await upsertTicketWorkflowState({
        entityId: activeCluster.cluster_key,
        entityType: 'lake4_cluster',
        assignedResearcherId:
          activeStaffId ||
          resolveClusterJurisdictionMeta(activeCluster).assignedId ||
          'researcher',
        assignedResearcherName:
          activeStaffName ||
          resolveClusterJurisdictionMeta(activeCluster).assignedName ||
          'مدير البحوث',
        workflowState: 'IN_PROGRESS',
        sourceTrackLabelAr: 'منجم التفريغ الآلي',
        geoCountry: cleanLocations[0] || undefined,
        updatedBy: activeStaffName || 'مدير البحوث',
      });
      setTicketStateMap((prev) => ({
        ...prev,
        [activeCluster.cluster_key]: savedState,
      }));
      notify(
        `💾 تم حفظ عنقود «${cleanName}» كعنقود محقق في البحيرة الرابعة بانتظار عقدة أم.`
      );
    } else {
      notify(`✓ تم استبعاد عنقود «${cleanName}» كضوضاء تقشير آلي.`);
    }

    // Advance cleanly to next cluster in current queue
    const currentIdx = clusters.findIndex(
      (c) => c.cluster_key === activeCluster.cluster_key
    );
    const remaining = clusters.filter(
      (c) => c.cluster_key !== activeCluster.cluster_key
    );
    setClusters(remaining);
    setTotalClusters((prev) => Math.max(0, prev - 1));
    const nextCandidate =
      remaining[Math.min(currentIdx, Math.max(0, remaining.length - 1))] || null;
    setSelectedClusterKey(nextCandidate?.cluster_key || '');

    void loadStats();
    if (remaining.length === 0) {
      void loadClusters({ silent: true });
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalClusters / PAGE_LIMIT));
  const currentPage = Math.floor(offset / PAGE_LIMIT) + 1;

  return (
    <div dir="rtl" className="w-full space-y-5 text-right">
      {/* =====================================================================
          1. LIVE FACTORY MONITORING HEADER & KPI GRID
         ===================================================================== */}
      <section className="rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#1F1F1C]/65">
              <span className="font-display font-bold text-[#2E5239]">
                منجم التفريغ الآلي · Data Lake 4
              </span>
              <span aria-hidden="true">·</span>
              <span>تقشير محلي بتكلفة 0$ (PyMuPDF + Tesseract OCR)</span>
              <span aria-hidden="true">·</span>
              <span>تجميع متعدد المصادر بالعائلة</span>
            </div>
            <h2
              className={`${
                compactMode ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
              } font-display font-extrabold text-[#1F1F1C] tracking-tight`}
            >
              ⛏️ منجم Data Lake 4 — التفريغ الآلي والتذاكر المجمّعة متعددة المصادر
            </h2>
            <p className="text-xs sm:text-[13px] text-[#1F1F1C]/70 max-w-3xl leading-relaxed">
              يحصد المحرك آلياً كنوز المكتبة المرقمنة ويجمع كل الشواهد المستقلة
              لكل عائلة في عنقود واحد مرتب حسب التواطؤ المرجعي والثقة؛ ليراجعها
              الباحث بالعدسة في 45 ثانية ويرفع المعتمد منها لبوابة التصديق السيادي.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                void loadStats();
                void loadClusters();
              }}
              disabled={loadingStats || loadingClusters}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#9A6B2F] ${
                  loadingStats || loadingClusters ? 'animate-spin' : ''
                }`}
              />
              <span>تحديث المصنع</span>
            </button>

            {allowHarvestTrigger && (
              <button
                type="button"
                disabled={runningBatch}
                onClick={handleRunHarvestBatchNow}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2E5239] hover:bg-[#23412C] text-[#FAF7F2] text-xs font-display font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs whitespace-nowrap disabled:opacity-60"
              >
                {runningBatch ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Zap className="w-3.5 h-3.5 text-[#F6C86E]" />
                )}
                <span>
                  {runningBatch
                    ? 'جارٍ تشغيل وجبة الحصاد والتقشير...'
                    : '⚡ تشغيل وجبة حصاد فورية الآن'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Constitutional Firewall Bar */}
        <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2 text-[#1F1F1C]/85 min-w-0">
            <ShieldCheck className="w-4 h-4 text-[#9A6B2F] shrink-0" />
            <span className="leading-relaxed">
              <strong className="font-display text-[#1F1F1C]">
                ضمان دستوري صارم:
              </strong>{' '}
              لا يمس منجم Data Lake 4 شجرة آدم مباشرةً أبداً — كل عنقود يُعتمد هنا
              يُرحَّل بشواهده المتعددة إلى طابور{' '}
              <strong className="text-[#9A6B2F]">
                «👑 التصديق السيادي لإثراء شجرة آدم»
              </strong>
              .
            </span>
          </div>
          {onOpenSovereignApproval && (
            <button
              type="button"
              onClick={onOpenSovereignApproval}
              className="px-3 py-1 rounded-lg bg-[#FAF5E8] hover:bg-[#EFE4CC] border border-[#C8943A]/70 text-[#8C5A14] text-[11px] font-display font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>
                فتح بوابة التصديق السيادي ({formatNum(stats.sent_to_sovereign_approval)})
              </span>
            </button>
          )}
        </div>

        {/* Inline Feedback Banner */}
        {inlineBanner && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-bold border flex flex-wrap items-center justify-between gap-3 ${
              inlineBanner.type === 'success'
                ? 'bg-[#EDF5F0] border-[#2E5239]/35 text-[#2E5239]'
                : 'bg-[#FDF1EE] border-[#D97757]/45 text-[#A84327]'
            }`}
          >
            <span>{inlineBanner.text}</span>
            <div className="flex items-center gap-2">
              {inlineBanner.showSovereignCta && onOpenSovereignApproval && (
                <button
                  type="button"
                  onClick={onOpenSovereignApproval}
                  className="px-2.5 py-1 rounded-lg bg-[#2E5239] text-[#FAF7F2] text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  👑 مراجعة في التصديق السيادي
                </button>
              )}
              <button
                type="button"
                onClick={() => setInlineBanner(null)}
                aria-label="إغلاق"
                className="p-0.5 cursor-pointer opacity-70 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Live Factory Monitoring KPI Cards (6 Balanced Metrics) */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {/* KPI 1: Queued Volumes Total */}
          <div className="rounded-2xl p-3.5 bg-[#F5F1E8] border border-[#D8C7B2]">
            <div className="text-[11px] font-display font-bold text-[#1F1F1C]/65 flex items-center justify-between gap-1">
              <span>الكنوز في خط الإنتاج</span>
              <Database className="w-3.5 h-3.5 text-[#9A6B2F]" />
            </div>
            <div className="text-xl font-mono font-extrabold tabular-nums text-[#1F1F1C] mt-1">
              {stats.queued_volumes_total > 0
                ? formatNum(stats.queued_volumes_total)
                : '6,198+'}
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 mt-0.5 tabular-nums">
              أُنجز {formatNum(stats.completed_volumes)} · جارٍ{' '}
              {formatNum(stats.in_progress_volumes)}
            </div>
          </div>

          {/* KPI 2: Pages Peeled */}
          <div className="rounded-2xl p-3.5 bg-[#F5F1E8] border border-[#D8C7B2]">
            <div className="text-[11px] font-display font-bold text-[#1F1F1C]/65 flex items-center justify-between gap-1">
              <span>الصفحات المقشرة آلياً</span>
              <Layers className="w-3.5 h-3.5 text-[#9A6B2F]" />
            </div>
            <div className="text-xl font-mono font-extrabold tabular-nums text-[#1F1F1C] mt-1">
              {formatNum(stats.total_pages_peeled)}
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 mt-0.5">
              PyMuPDF + OCR محلي
            </div>
          </div>

          {/* KPI 3: Raw Mentions */}
          <div className="rounded-2xl p-3.5 bg-[#F5F1E8] border border-[#D8C7B2]">
            <div className="text-[11px] font-display font-bold text-[#1F1F1C]/65 flex items-center justify-between gap-1">
              <span>الشواهد المستخرجة</span>
              <BookOpen className="w-3.5 h-3.5 text-[#D97757]" />
            </div>
            <div className="text-xl font-mono font-extrabold tabular-nums text-[#1F1F1C] mt-1">
              {formatNum(stats.total_raw_mentions)}
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 mt-0.5 tabular-nums">
              مجمّعة في {formatNum(stats.total_clustered_families)} عائلة
            </div>
          </div>

          {/* KPI 4: Multi-Source Corroborated Clusters (Golden Prominent Highlight!) */}
          <button
            type="button"
            onClick={() => {
              setMultiSourceOnly((prev) => !prev);
              setOffset(0);
            }}
            className={`rounded-2xl p-3.5 text-right border-2 transition-colors cursor-pointer ${
              multiSourceOnly
                ? 'bg-[#FDF3DC] border-[#B47D22] shadow-xs'
                : 'bg-[#FAF3E1] hover:bg-[#F5E8C8] border-[#C8943A]'
            }`}
          >
            <div className="text-[11px] font-display font-extrabold text-[#8C5A14] flex items-center justify-between gap-1">
              <span>💎 متواطئة في مصدرين+</span>
              <Gem className="w-3.5 h-3.5 text-[#9A6B2F]" />
            </div>
            <div className="text-xl font-mono font-extrabold tabular-nums text-[#8C5A14] mt-1">
              {formatNum(stats.multi_source_corroborated_clusters)}
            </div>
            <div className="text-[10.5px] text-[#8C5A14]/80 mt-0.5 font-bold">
              {multiSourceOnly ? '✓ الفلتر الذهبي مفعّل' : 'انقر للتصفية الفورية'}
            </div>
          </button>

          {/* KPI 5: Adam Linkable Clusters */}
          <button
            type="button"
            onClick={() => {
              setAdamLinkedOnly((prev) => !prev);
              setOffset(0);
            }}
            className={`rounded-2xl p-3.5 text-right border transition-colors cursor-pointer ${
              adamLinkedOnly
                ? 'bg-[#EDF5F0] border-[#2E5239]'
                : 'bg-[#F5F1E8] hover:bg-[#EFE7DA] border-[#D8C7B2]'
            }`}
          >
            <div className="text-[11px] font-display font-bold text-[#2E5239] flex items-center justify-between gap-1">
              <span>🌳 جاهزة للربط بآدم</span>
              <GitBranch className="w-3.5 h-3.5 text-[#2E5239]" />
            </div>
            <div className="text-xl font-mono font-extrabold tabular-nums text-[#2E5239] mt-1">
              {formatNum(stats.adam_linkable_clusters)}
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/60 mt-0.5">
              {adamLinkedOnly ? '✓ فلتر عقد آدم مفعّل' : 'مرصود لها عقدة أم'}
            </div>
          </button>

          {/* KPI 6: Ready Tickets & Sovereign Approvals */}
          <div className="rounded-2xl p-3.5 bg-[#F5F1E8] border border-[#D8C7B2]">
            <div className="text-[11px] font-display font-bold text-[#1F1F1C]/65 flex items-center justify-between gap-1">
              <span>تذاكر جاهزة / للتصديق</span>
              <Crown className="w-3.5 h-3.5 text-[#9A6B2F]" />
            </div>
            <div className="text-xl font-mono font-extrabold tabular-nums text-[#D97757] mt-1">
              {formatNum(stats.ready_proactive_tickets)}
            </div>
            <div className="text-[10.5px] text-[#2E5239] font-bold mt-0.5 tabular-nums">
              رُفع للتصديق: {formatNum(stats.sent_to_sovereign_approval)}
            </div>
          </div>
        </div>
      </section>

      {/* Zero-Trust Auto-Telemetry Mission Strip (System-Locked Read-Only) */}
      <AutoTelemetryMissionStrip
        roleProfileKey="LIBRARY_SOURCES"
        memberId={activeStaffId || activeStaffEmail || activeStaffName}
        memberEmail={activeStaffEmail}
        memberName={activeStaffName}
        refreshKey={`${stats.total_clustered_families}_${stats.adam_linkable_clusters}_${stats.ready_proactive_tickets}`}
      />

      {/* =====================================================================
          1.5 COLLAPSIBLE MANAGEMENT-DIRECTED BOOKS PROGRESS STRIP
         ===================================================================== */}
      {sovereignSummary && sovereignSummary.directed_books.length > 0 && (
        <section className="rounded-2xl bg-[#FAF3E1] border border-[#C8943A]/75 overflow-hidden">
          <button
            type="button"
            onClick={() => setDirectedBooksExpanded((prev) => !prev)}
            className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-right hover:bg-[#F3E5C2]/55 transition-colors cursor-pointer"
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#F3E5C2] border border-[#C8943A] flex items-center justify-center shrink-0">
                <Crown className="w-3.5 h-3.5 text-[#8C5A14]" />
              </span>
              <span className="text-xs sm:text-sm font-display font-extrabold text-[#1F1F1C]">
                الكتب الموجهة عبر المسار السيادي من الإدارة (
                {formatNum(sovereignSummary.directed_books.length)})
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-[#FAF7F2] border border-[#C8943A]/60 text-[11px] font-display font-extrabold text-[#8C5A14] tabular-nums">
                {formatNum(sovereignSummary.sovereign_clusters_count)} عنقود بأولوية قصوى
              </span>
            </div>

            <span className="inline-flex items-center gap-1 text-[11px] font-display font-bold text-[#8C5A14] shrink-0">
              <span>{directedBooksExpanded ? 'طي الشريط' : 'عرض التفاصيل'}</span>
              {directedBooksExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          {directedBooksExpanded && (
            <div className="px-4 pb-3.5 pt-1 border-t border-[#C8943A]/35 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {sovereignSummary.directed_books.map((book) => {
                const statusMeta = getDirectedBookStatusMeta(book.status);
                const pagesPeeled = Number(book.pages_peeled ?? 0);
                const totalPages = Number(book.total_pages ?? 0);
                const progressPct =
                  totalPages > 0
                    ? Math.min(100, Math.round((pagesPeeled / totalPages) * 100))
                    : null;

                return (
                  <div
                    key={book.resource_id}
                    className="rounded-xl bg-[#FAF7F2] border border-[#C8943A]/55 p-3 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-display font-extrabold text-[#1F1F1C] leading-snug line-clamp-2">
                        {book.book_title || `مصدر #${book.resource_id}`}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-display font-extrabold whitespace-nowrap shrink-0 ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#1F1F1C]/75 tabular-nums">
                      <span className="font-bold text-[#8C5A14]">
                        {formatNum(book.mentions_extracted)} شاهد مستخرج
                      </span>
                      {(pagesPeeled > 0 || totalPages > 0) && (
                        <>
                          <span aria-hidden="true" className="text-[#D8C7B2]">
                            ·
                          </span>
                          <span>
                            تقشير:{' '}
                            {totalPages > 0
                              ? `${formatNum(pagesPeeled)} / ${formatNum(totalPages)} صفحة`
                              : `${formatNum(pagesPeeled)} صفحة`}
                          </span>
                        </>
                      )}
                      {book.directed_by && (
                        <>
                          <span aria-hidden="true" className="text-[#D8C7B2]">
                            ·
                          </span>
                          <span>توجيه: {book.directed_by}</span>
                        </>
                      )}
                    </div>

                    {progressPct !== null && (
                      <div className="w-full h-1.5 rounded-full bg-[#EFE7DA] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#C8943A] transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    )}

                    {book.director_note && (
                      <div className="text-[11px] text-[#8C5A14] bg-[#FAF3E1]/80 border border-[#C8943A]/35 rounded-lg px-2.5 py-1.5 leading-relaxed">
                        <span className="font-extrabold">توجيه الإدارة:</span>{' '}
                        {book.director_note}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* =====================================================================
          2. SMART FILTER BAR FOR PROACTIVE DATA LAKE 4 CLUSTERS
         ===================================================================== */}
      <section className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* 1-Click Priority Toggle 0: Direct Management Sovereign Track */}
          <button
            type="button"
            onClick={() => {
              setSovereignOnly((prev) => !prev);
              setOffset(0);
            }}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-display font-extrabold border inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap tabular-nums ${
              sovereignOnly
                ? 'bg-[#8C5A14] text-[#FAF7F2] border-[#6E450B] shadow-xs'
                : 'bg-[#FDF5E6] hover:bg-[#F7E8C8] text-[#8C5A14] border-[#C8943A]'
            }`}
          >
            <Crown className="w-3.5 h-3.5 shrink-0" />
            <span>
              👑 بتوجيه مباشر من الإدارة (
              {formatNum(sovereignSummary?.sovereign_clusters_count || 0)})
            </span>
          </button>

          {/* 1-Click Priority Toggle 1: Multi-Source Consensus */}
          <button
            type="button"
            onClick={() => {
              setMultiSourceOnly((prev) => !prev);
              setOffset(0);
            }}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-display font-extrabold border inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              multiSourceOnly
                ? 'bg-[#B47D22] text-[#FAF7F2] border-[#9A6B2F] shadow-xs'
                : 'bg-[#FAF3E1] hover:bg-[#F3E5C2] text-[#8C5A14] border-[#C8943A]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 shrink-0" />
            <span>🔥 أولوية التواطؤ المرجعي (عائلات وثّقها مصدران فأكثر)</span>
          </button>

          {/* 1-Click Priority Toggle 2: Adam Linkable */}
          <button
            type="button"
            onClick={() => {
              setAdamLinkedOnly((prev) => !prev);
              setOffset(0);
            }}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-display font-extrabold border inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              adamLinkedOnly
                ? 'bg-[#2E5239] text-[#FAF7F2] border-[#2E5239] shadow-xs'
                : 'bg-[#EDF5F0] hover:bg-[#DFEDE4] text-[#2E5239] border-[#2E5239]/40'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5 shrink-0" />
            <span>🌳 جاهزة للوصل المباشر بعقدة في شجرة آدم</span>
          </button>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#1F1F1C]/45 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث باسم العائلة أو القبيلة الكبرى أو البلدة..."
              className="w-full min-h-[40px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] pr-10 pl-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
            />
          </div>

          {/* Executive Researcher Filter (GM & Maestro ONLY) */}
          {isExecutiveUser && activeResearchManagers.length > 0 && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2]">
              <span className="text-[11px] font-display font-extrabold text-[#1F1F1C]/80 whitespace-nowrap">
                👤 تصفية حسب مدير البحوث:
              </span>
              <select
                aria-label="تصفية عناقيد المنجم حسب مدير البحوث"
                value={executiveResearcherFilter}
                onChange={(e) => setExecutiveResearcherFilter(e.target.value)}
                className="bg-transparent text-xs font-display font-bold text-[#1F1F1C] focus:outline-none cursor-pointer"
              >
                <option value="ALL">الكل ({formatNum(clusters.length)})</option>
                {activeResearchManagers.map((rm) => (
                  <option key={rm.id} value={rm.id}>
                    {rm.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Status Segmented Tabs */}
          <div
            role="tablist"
            aria-label="حالة عناقيد Data Lake 4"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EFE7DA] border border-[#D8C7B2]"
          >
            {(
              [
                { id: 'READY_PROACTIVE', label: 'جاهزة للمراجعة' },
                { id: 'VERIFIED_WAITING_ANCHOR', label: 'بانتظار عقدة أم' },
                { id: 'SENT_TO_SOVEREIGN', label: 'مرفوعة للتصديق' },
                { id: 'ALL', label: 'الكل' },
              ] as Array<{ id: Lake4ClusterStatusFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab.id}
                onClick={() => {
                  setStatusFilter(tab.id);
                  setOffset(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-[#FAF7F2] text-[#1F1F1C] shadow-xs'
                    : 'text-[#1F1F1C]/65 hover:text-[#1F1F1C]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. SPLIT WORKBENCH: CLUSTER QUEUE (RIGHT) + 45-SEC RAPID REVIEW (LEFT)
         ===================================================================== */}
      {errorMessage ? (
        <div className="rounded-2xl bg-[#FDF1EE] border border-[#D97757]/50 p-6 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-[#A84327] mx-auto" />
          <p className="text-sm font-display font-bold text-[#A84327]">
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={() => void loadClusters()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#D97757] text-[#FAF7F2] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : loadingClusters ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" aria-busy="true">
          <div className="lg:col-span-4 space-y-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 space-y-2 animate-pulse"
              >
                <div className="h-4 w-2/3 rounded bg-[#E8DED2]" />
                <div className="h-3 w-1/2 rounded bg-[#E8DED2]/80" />
              </div>
            ))}
          </div>
          <div className="lg:col-span-8 rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] p-6 space-y-4 animate-pulse">
            <div className="h-6 w-1/2 rounded bg-[#E8DED2]" />
            <div className="h-24 w-full rounded-xl bg-[#E8DED2]/60" />
            <div className="h-32 w-full rounded-xl bg-[#E8DED2]/50" />
          </div>
        </div>
      ) : visibleClusters.length === 0 ? (
        <div className="rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] p-10 text-center space-y-3">
          <Pickaxe className="w-9 h-9 text-[#2E5239]/75 mx-auto" />
          <h3 className="text-base font-display font-extrabold text-[#1F1F1C]">
            لا توجد عناقيد مطابقة لمعايير التصفية الحالية
          </h3>
          <p className="text-xs sm:text-sm text-[#1F1F1C]/65 max-w-md mx-auto">
            جرّب توسيع الفلاتر (أو تبديل الحالة إلى «الكل»)، أو تشغيل وجبة حصاد
            فورية جديدة من الكنوز المرقمنة.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {(sovereignOnly ||
              multiSourceOnly ||
              adamLinkedOnly ||
              debouncedQuery ||
              statusFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSovereignOnly(false);
                  setMultiSourceOnly(false);
                  setAdamLinkedOnly(false);
                  setSearchInput('');
                  setDebouncedQuery('');
                  setStatusFilter('ALL');
                  setOffset(0);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/80 text-[#1F1F1C] text-xs font-display font-bold cursor-pointer"
              >
                عرض جميع العناقيد
              </button>
            )}
            {allowHarvestTrigger && (
              <button
                type="button"
                disabled={runningBatch}
                onClick={handleRunHarvestBatchNow}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2E5239] hover:bg-[#23412C] text-[#FAF7F2] text-xs font-display font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5 text-[#F6C86E]" />
                <span>⚡ تشغيل وجبة حصاد فورية الآن</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* RIGHT COLUMN (4 COLS): SORTED CLUSTER QUEUE */}
          <aside className="lg:col-span-4 rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] overflow-hidden lg:sticky lg:top-4 lg:max-h-[82vh] flex flex-col">
            <div className="px-4 py-3 bg-[#F5F1E8] border-b border-[#D8C7B2] flex items-center justify-between gap-2 shrink-0">
              <div className="text-xs font-display font-extrabold text-[#1F1F1C] tabular-nums">
                عناقيد المنجم ({formatNum(visibleClusters.length)})
              </div>
              <span className="text-[11px] text-[#1F1F1C]/60">
                {isExecutiveUser ? 'مرتبة بالتواطؤ ثم الثقة' : 'عناقيد نطاق اختصاصك فقط'}
              </span>
            </div>

            <div className="divide-y divide-[#D8C7B2]/60 overflow-y-auto flex-1 max-h-[46vh] lg:max-h-none">
              {visibleClusters.map((cluster) => {
                const isSelected =
                  activeCluster?.cluster_key === cluster.cluster_key;
                const isSovereignDirect = Boolean(cluster.is_sovereign_direct);
                const isMultiSource = cluster.sources_count >= 2;
                const confPct = Math.round(
                  cluster.confidence_score <= 1
                    ? cluster.confidence_score * 100
                    : cluster.confidence_score
                );
                const adamRelation = getAdamTreeRelationBadge(cluster);
                const jMeta = resolveClusterJurisdictionMeta(cluster);
                const wfBadge = TICKET_WORKFLOW_BADGE_META[jMeta.workflowState];

                return (
                  <button
                    key={cluster.cluster_key}
                    type="button"
                    onClick={() => setSelectedClusterKey(cluster.cluster_key)}
                    className={`w-full text-right p-3.5 transition-colors cursor-pointer block ${
                      isSovereignDirect
                        ? isSelected
                          ? 'bg-[#F5E7C4] border-r-4 border-r-[#C8943A] ring-1 ring-inset ring-[#C8943A]/75'
                          : 'bg-[#FDF7E8] hover:bg-[#FAF0D7] border-r-4 border-r-[#C8943A] ring-1 ring-inset ring-[#C8943A]/45'
                        : isSelected
                        ? 'bg-[#EFE7DA]'
                        : 'bg-[#FAF7F2] hover:bg-[#F5F1E8]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1.5">
                        {isSovereignDirect && (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FAF3E1] border border-[#C8943A] text-[#8C5A14] text-[10.5px] font-display font-extrabold">
                              <Crown className="w-3 h-3 text-[#B47D22] shrink-0" />
                              <span>👑 أولوية — توجيه الإدارة</span>
                            </span>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-display font-extrabold text-[#1F1F1C]">
                            {cluster.display_name}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#1F1F1C]/65">
                          {cluster.primary_macro_tribe && (
                            <span className="font-bold text-[#1F1F1C]/80">
                              {cluster.primary_macro_tribe}
                            </span>
                          )}
                          {cluster.merged_locations.length > 0 && (
                            <>
                              {cluster.primary_macro_tribe && (
                                <span aria-hidden="true">·</span>
                              )}
                              <span>
                                {cluster.merged_locations.slice(0, 2).join('، ')}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className={`inline-block max-w-full truncate px-2 py-0.5 rounded-lg border text-[10.5px] font-display font-bold ${adamRelation.badgeClass}`}
                            title={adamRelation.label}
                          >
                            {adamRelation.label}
                          </span>
                        </div>

                        {isExecutiveUser && (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            {jMeta.assignedName && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#FDFBF7] border border-[#D8C7B2] text-[#1F1F1C] text-[10px] font-bold">
                                👤 يعمل عليها: {jMeta.assignedName}
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${wfBadge.badgeClass}`}
                            >
                              {wfBadge.labelAr}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="shrink-0 text-left space-y-1">
                        <div
                          className={`px-2 py-0.5 rounded-lg text-[10.5px] font-display font-extrabold tabular-nums whitespace-nowrap border ${
                            isMultiSource
                              ? 'bg-[#FAF3E1] border-[#C8943A] text-[#8C5A14]'
                              : 'bg-[#F5F1E8] border-[#D8C7B2] text-[#1F1F1C]/75'
                          }`}
                        >
                          {formatNum(cluster.sources_count)} مصادر
                        </div>
                        <div className="text-[10.5px] font-mono font-bold text-[#1F1F1C]/65 tabular-nums text-center">
                          ثقة {confPct}%
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Pagination Footer */}
            {totalPages > 1 && (
              <div className="px-3.5 py-2.5 bg-[#F5F1E8] border-t border-[#D8C7B2] flex items-center justify-between gap-2 text-xs shrink-0">
                <button
                  type="button"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] text-[#1F1F1C] font-bold disabled:opacity-45 cursor-pointer inline-flex items-center gap-1"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span>السابق</span>
                </button>
                <span className="font-mono text-[11px] text-[#1F1F1C]/70 tabular-nums">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={offset + PAGE_LIMIT >= totalClusters}
                  onClick={() => setOffset(offset + PAGE_LIMIT)}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] text-[#1F1F1C] font-bold disabled:opacity-45 cursor-pointer inline-flex items-center gap-1"
                >
                  <span>التالي</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </aside>

          {/* LEFT COLUMN (8 COLS): 45-SECOND RAPID HUMAN REVIEW WORKBENCH */}
          <div className="lg:col-span-8">
            {activeCluster ? (
              <article className="rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] overflow-hidden">
                {/* Cluster Unified Header */}
                <div className="p-5 sm:p-6 bg-[#F5F1E8] border-b border-[#D8C7B2] space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {activeCluster.is_sovereign_direct && (
                          <span className="px-2.5 py-1 rounded-lg bg-[#FAF3E1] border border-[#C8943A] text-[#8C5A14] font-display font-extrabold inline-flex items-center gap-1">
                            <Crown className="w-3.5 h-3.5 text-[#B47D22] shrink-0" />
                            <span>👑 أولوية — توجيه الإدارة</span>
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-1 rounded-lg font-display font-extrabold tabular-nums border ${
                            activeCluster.sources_count >= 2
                              ? 'bg-[#FAF3E1] border-[#C8943A] text-[#8C5A14]'
                              : 'bg-[#FAF7F2] border-[#D8C7B2] text-[#1F1F1C]'
                          }`}
                        >
                          {activeCluster.sources_count >= 2 ? '💎 ' : '📚 '}
                          موثق في {formatNum(activeCluster.sources_count)} مصادر
                          مستقلة · ثقة{' '}
                          {Math.round(
                            activeCluster.confidence_score <= 1
                              ? activeCluster.confidence_score * 100
                              : activeCluster.confidence_score
                          )}
                          %
                        </span>
                        {(() => {
                          const activeAdamRelation =
                            getAdamTreeRelationBadge(activeCluster);
                          return (
                            <span
                              className={`px-2.5 py-1 rounded-lg border text-xs font-display font-bold ${activeAdamRelation.badgeClass}`}
                            >
                              {activeAdamRelation.label}
                            </span>
                          );
                        })()}
                      </div>

                      <h3 className="text-xl sm:text-2xl font-display font-extrabold text-[#1F1F1C] leading-snug">
                        {activeCluster.display_name}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#1F1F1C]/70">
                        {activeCluster.primary_macro_tribe && (
                          <span>
                            القبيلة الكبرى:{' '}
                            <strong className="text-[#1F1F1C]">
                              {activeCluster.primary_macro_tribe}
                            </strong>
                          </span>
                        )}
                        {activeCluster.merged_locations.length > 0 && (
                          <>
                            {activeCluster.primary_macro_tribe && (
                              <span aria-hidden="true">·</span>
                            )}
                            <span>
                              المواطن المرصودة:{' '}
                              <strong className="text-[#1F1F1C]">
                                {activeCluster.merged_locations.join('، ')}
                              </strong>
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          إجمالي الشواهد: {formatNum(activeCluster.mentions_count)}
                        </span>
                      </div>
                    </div>

                    {/* Transparent Score Breakdown */}
                    <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-[#FAF7F2] border border-[#D8C7B2] rounded-xl p-2.5 shrink-0 tabular-nums">
                      <div className="text-[#1F1F1C]/70">
                        تواطؤ المصادر:{' '}
                        <strong className="font-mono text-[#8C5A14]">
                          {activeCluster.score_breakdown.multi_source_consensus}
                        </strong>
                      </div>
                      <div className="text-[#1F1F1C]/70">
                        ربط شجرة آدم:{' '}
                        <strong className="font-mono text-[#2E5239]">
                          {activeCluster.score_breakdown.adam_linkability}
                        </strong>
                      </div>
                      <div className="text-[#1F1F1C]/70">
                        النسب والموطن:{' '}
                        <strong className="font-mono text-[#1F1F1C]">
                          {activeCluster.score_breakdown.lineage_and_geo}
                        </strong>
                      </div>
                      <div className="text-[#1F1F1C]/70">
                        ثراء الشاهد:{' '}
                        <strong className="font-mono text-[#D97757]">
                          {activeCluster.score_breakdown.evidence_richness ??
                            activeCluster.score_breakdown.novelty_value ??
                            0}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Body Content */}
                <div className="p-5 sm:p-6 space-y-6">
                  {/* SOVEREIGN MANAGEMENT DIRECTIVE CALLOUT (IF DIRECTED BY MANAGEMENT) */}
                  {activeCluster.is_sovereign_direct && (
                    <div className="rounded-2xl bg-[#FAF3E1] border border-[#C8943A] p-4 space-y-2">
                      <div className="flex items-start gap-2.5">
                        <span className="w-7 h-7 rounded-lg bg-[#F3E5C2] border border-[#C8943A] flex items-center justify-center shrink-0 mt-0.5">
                          <Zap className="w-3.5 h-3.5 text-[#8C5A14]" />
                        </span>
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs sm:text-sm font-display font-extrabold text-[#1F1F1C] leading-relaxed">
                            ⚡ وارد عبر المسار السيادي المباشر بتوجيه من:{' '}
                            <span className="text-[#8C5A14]">
                              {activeCluster.directed_by || 'الإدارة العليا'}
                            </span>{' '}
                            — المصدر الموجه:{' '}
                            <span className="text-[#8C5A14]">
                              «
                              {activeCluster.sovereign_source_title ||
                                activeCluster.evidences[0]?.book_title ||
                                'مصدر موجه'}
                              »
                            </span>
                          </p>
                          {activeCluster.director_note && (
                            <div className="rounded-xl bg-[#FAF7F2] border border-[#C8943A]/50 px-3 py-2 text-xs text-[#1F1F1C]/85 leading-relaxed">
                              <span className="font-display font-extrabold text-[#8C5A14]">
                                ملاحظة التوجيه الإداري للباحثين:
                              </span>{' '}
                              {activeCluster.director_note}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SECTION A: MULTI-SOURCE EVIDENCES WITH 1-CLICK MANUSCRIPT LENS */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-display font-extrabold text-[#1F1F1C] inline-flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4 text-[#9A6B2F]" />
                        <span>
                          الشواهد المرجعية المجمّعة ({formatNum(activeCluster.evidences.length)})
                        </span>
                      </h4>
                      <span className="text-[11px] text-[#1F1F1C]/60">
                        طابق النص المقشر بالعدسة بضغطة واحدة
                      </span>
                    </div>

                    <div className="divide-y divide-[#D8C7B2]/75 rounded-2xl border border-[#D8C7B2] bg-[#FDFBF7] overflow-hidden">
                      {activeCluster.evidences.map((ev, eIdx) => {
                        const volLabel =
                          ev.volume !== null && ev.volume !== undefined
                            ? `ج ${ev.volume}`
                            : 'ج 1';
                        const pageLabel =
                          ev.pdf_page !== null && ev.pdf_page !== undefined
                            ? `ص ${ev.pdf_page}`
                            : 'ص 1';

                        return (
                          <div
                            key={`${activeCluster.cluster_key}_ev_${String(
                              ev.mention_id
                            )}_${eIdx}`}
                            className="p-4 space-y-2.5"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                              <div className="space-y-0.5 min-w-0">
                                <div className="text-sm font-display font-extrabold text-[#1F1F1C]">
                                  {eIdx + 1}. {ev.book_title}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#1F1F1C]/65 tabular-nums">
                                  {ev.edition && <span>{ev.edition}</span>}
                                  {ev.edition && <span aria-hidden="true">·</span>}
                                  <span>{volLabel}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{pageLabel}</span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setLensSource(
                                    buildLensEvidenceFromLake4(activeCluster, ev)
                                  )
                                }
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FAF3EC] hover:bg-[#F3E2D4] border border-[#D97757]/65 text-[#A84327] text-xs font-display font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>
                                  👁 افتح الصفحة الأصلية بالعدسة ({volLabel} {pageLabel})
                                </span>
                              </button>
                            </div>

                            {/* Verbatim Excerpt */}
                            {ev.verbatim_excerpt && (
                              <blockquote className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2]/80 px-3.5 py-2.5 text-xs sm:text-[13px] text-[#1F1F1C] leading-relaxed">
                                «{ev.verbatim_excerpt}»
                              </blockquote>
                            )}

                            {/* Extracted Lineage, Locations, Notables, Years */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-[#1F1F1C]/75">
                              {ev.lineage_chain.length > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <GitBranch className="w-3.5 h-3.5 text-[#9A6B2F] shrink-0" />
                                  <strong className="text-[#1F1F1C]">النسب:</strong>{' '}
                                  <span>{ev.lineage_chain.join(' ← ')}</span>
                                </span>
                              )}
                              {ev.locations.length > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5 text-[#2E5239] shrink-0" />
                                  <strong className="text-[#1F1F1C]">الموطن:</strong>{' '}
                                  <span>{ev.locations.join('، ')}</span>
                                </span>
                              )}
                              {ev.notable_figures.length > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <Users className="w-3.5 h-3.5 text-[#D97757] shrink-0" />
                                  <strong className="text-[#1F1F1C]">أعلام:</strong>{' '}
                                  <span>{ev.notable_figures.join('، ')}</span>
                                </span>
                              )}
                              {ev.historical_years.length > 0 && (
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Calendar className="w-3.5 h-3.5 text-[#9A6B2F] shrink-0" />
                                  <strong className="text-[#1F1F1C]">تواريخ:</strong>{' '}
                                  <span>{ev.historical_years.join(' · ')}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* SECTION B: 45-SECOND CURATION EDITOR & ADAM PARENT ANCHOR */}
                  <div className="pt-4 border-t border-[#D8C7B2]/80 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-display font-extrabold text-[#1F1F1C] inline-flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-[#D97757]" />
                        <span>التنقيح السريع وتأكيد العقدة الأم في شجرة آدم</span>
                      </h4>
                      <span className="text-[11px] text-[#1F1F1C]/60">
                        المراجع: {activeStaffName}
                      </span>
                    </div>

                    {isExecutiveUser &&
                      activeResearchManagers.length > 0 &&
                      activeCluster &&
                      (() => {
                        const jMeta =
                          resolveClusterJurisdictionMeta(activeCluster);
                        return (
                          <ResearcherAssignmentPicker
                            compact
                            staffList={staffList}
                            selectedResearcherId={jMeta.assignedId}
                            geoCountry={jMeta.geoHint}
                            mmCode={jMeta.mmHint}
                            contextText={`${activeCluster.display_name} ${
                              activeCluster.primary_macro_tribe || ''
                            }`}
                            label="👤 إسناد / إعادة إسناد هذا العنقود لمدير البحوث:"
                            onSelectResearcher={async (member, meta) => {
                              const saved = await upsertTicketWorkflowState({
                                entityId: activeCluster.cluster_key,
                                entityType: 'lake4_cluster',
                                assignedResearcherId: member.id,
                                assignedResearcherName: member.name,
                                workflowState:
                                  jMeta.workflowState === 'SOVEREIGN_APPROVED'
                                    ? 'SOVEREIGN_APPROVED'
                                    : 'ASSIGNED_PENDING',
                                sourceTrackLabelAr: 'منجم التفريغ الآلي',
                                geoCountry: jMeta.geoHint || undefined,
                                mmCode: jMeta.mmHint || undefined,
                                overrideOutOfScope: meta.overrideConfirmed,
                                updatedBy: activeStaffName || 'الإدارة العليا',
                              });
                              setTicketStateMap((prev) => ({
                                ...prev,
                                [activeCluster.cluster_key]: saved,
                              }));
                              notify(
                                `✓ تم إسناد عنقود «${activeCluster.display_name}» إلى مدير البحوث (${member.name})`
                              );
                            }}
                          />
                        );
                      })()}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-display font-bold text-[#1F1F1C]/80 block">
                          اسم الأسرة / العشيرة المنقح
                        </label>
                        <input
                          type="text"
                          value={editDisplayName}
                          onChange={(e) => setEditDisplayName(e.target.value)}
                          className="w-full min-h-[40px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-display font-bold text-[#1F1F1C]/80 block">
                          المواطن والديار الموثقة (افصل بفاصلة)
                        </label>
                        <input
                          type="text"
                          value={editLocationsInput}
                          onChange={(e) => setEditLocationsInput(e.target.value)}
                          placeholder="مثال: الرياض، نجد، القصيم"
                          className="w-full min-h-[40px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                        />
                      </div>
                    </div>

                    {/* Lineage Chain Interactive Stations Editor */}
                    <div className="space-y-2">
                      <label className="text-xs font-display font-bold text-[#1F1F1C]/80 block">
                        سلسلة النسب الموحدة (من الأدنى إلى الأعلى)
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] min-h-[46px]">
                        {editLineageChain.length === 0 ? (
                          <span className="text-xs text-[#1F1F1C]/50">
                            لم تُضف محطات بعد — أضف محطات النسب أدناه
                          </span>
                        ) : (
                          editLineageChain.map((station, sIdx) => (
                            <React.Fragment key={`${station}_${sIdx}`}>
                              {sIdx > 0 && (
                                <span className="text-[#9A6B2F] font-bold text-xs">
                                  ←
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C]">
                                <span>{station}</span>
                                <button
                                  type="button"
                                  disabled={sIdx === 0}
                                  onClick={() => handleMoveLineageStation(sIdx, -1)}
                                  title="تقديم المحطة"
                                  className="text-[#1F1F1C]/45 hover:text-[#1F1F1C] disabled:opacity-25 cursor-pointer"
                                >
                                  <ChevronRight className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={sIdx === editLineageChain.length - 1}
                                  onClick={() => handleMoveLineageStation(sIdx, 1)}
                                  title="تأخير المحطة"
                                  className="text-[#1F1F1C]/45 hover:text-[#1F1F1C] disabled:opacity-25 cursor-pointer"
                                >
                                  <ChevronLeft className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLineageStation(sIdx)}
                                  aria-label={`حذف ${station}`}
                                  className="text-[#A84327]/70 hover:text-[#A84327] cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            </React.Fragment>
                          ))
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newStationInput}
                          onChange={(e) => setNewStationInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddLineageStation();
                            }
                          }}
                          placeholder="أضف محطة جد أو بطن أو قبيلة أم واضغط Enter..."
                          className="flex-1 min-h-[38px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                        />
                        <button
                          type="button"
                          onClick={handleAddLineageStation}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2] text-[#1F1F1C] text-xs font-display font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة محطة</span>
                        </button>
                      </div>
                    </div>

                    {/* Target Adam Tree Parent Node Anchor */}
                    <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="text-xs font-display font-extrabold text-[#2E5239]">
                            🌳 العقدة الأم المقترحة في شجرة آدم للأجداد
                          </div>
                          {targetAdamNodeName ? (
                            <div className="text-xs font-bold text-[#1F1F1C] flex flex-wrap items-center gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#2E5239] shrink-0" />
                              <span>{targetAdamNodeName}</span>
                              {targetAdamNodeId && (
                                <span className="font-mono text-[11px] text-[#1F1F1C]/55">
                                  #{targetAdamNodeId}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="text-[11px] text-[#8C5A14]">
                              لم تُحدد عقدة أم بعد — ابحث في شجرة آدم لتأكيد موضع
                              الوصل أو احفظه بانتظار عقدة أم.
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setShowAdamPicker((p) => !p)}
                            className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-display font-bold text-[#1F1F1C] cursor-pointer whitespace-nowrap"
                          >
                            {showAdamPicker
                              ? 'إغلاق البحث'
                              : targetAdamNodeName
                              ? 'تغيير العقدة الأم'
                              : 'بحث واختيار عقدة أم'}
                          </button>
                          {targetAdamNodeName && (
                            <button
                              type="button"
                              onClick={() => {
                                setTargetAdamNodeId('');
                                setTargetAdamNodeName('');
                              }}
                              title="مسح العقدة المختارة"
                              className="p-1.5 rounded-lg bg-[#FDF1EE] hover:bg-[#F7E3DA] border border-[#D97757]/40 text-[#A84327] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {showAdamPicker && (
                        <div className="space-y-2 pt-1">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-[#1F1F1C]/45 absolute right-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={adamSearchQuery}
                              onChange={(e) => setAdamSearchQuery(e.target.value)}
                              placeholder="ابحث داخل شجرة آدم (474,949+ عقدة)..."
                              className="w-full min-h-[38px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] pr-9 pl-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                            />
                            {isSearchingAdam && (
                              <Loader2 className="w-3.5 h-3.5 text-[#2E5239] animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
                            )}
                          </div>

                          {adamSearchResults.length > 0 && (
                            <div className="max-h-48 overflow-y-auto divide-y divide-[#D8C7B2]/60 rounded-xl border border-[#D8C7B2] bg-[#FAF7F2]">
                              {adamSearchResults.map((cand) => {
                                const isPicked =
                                  String(cand.id) === String(targetAdamNodeId);
                                return (
                                  <button
                                    key={cand.id}
                                    type="button"
                                    onClick={() => {
                                      setTargetAdamNodeId(String(cand.id));
                                      setTargetAdamNodeName(cand.name);
                                      setShowAdamPicker(false);
                                    }}
                                    className={`w-full text-right px-3 py-2 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                      isPicked
                                        ? 'bg-[#EDF5F0] text-[#2E5239]'
                                        : 'hover:bg-[#F5F1E8] text-[#1F1F1C]'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <div className="font-display font-bold truncate">
                                        {cand.name}
                                        {cand.arcCode && (
                                          <span className="font-mono text-[10.5px] text-[#9A6B2F] mr-1.5">
                                            [{cand.arcCode}]
                                          </span>
                                        )}
                                      </div>
                                      {(cand.chainPreview || cand.parentName) && (
                                        <div className="text-[11px] text-[#1F1F1C]/60 truncate">
                                          {cand.chainPreview || cand.parentName}
                                        </div>
                                      )}
                                    </div>
                                    {isPicked ? (
                                      <Check className="w-4 h-4 text-[#2E5239] shrink-0" />
                                    ) : (
                                      <span className="text-[11px] font-bold text-[#2E5239] shrink-0">
                                        اختيار
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Researcher Notes */}
                    <div className="space-y-1">
                      <label className="text-xs font-display font-bold text-[#1F1F1C]/80 block">
                        ملاحظات الباحث الموثّق (تُرفق للمايسترو في بوابة التصديق السيادي)
                      </label>
                      <textarea
                        rows={2}
                        value={researcherNotes}
                        onChange={(e) => setResearcherNotes(e.target.value)}
                        placeholder="أضف ملخص المطابقة البصرية أو أي تنبيه للمايسترو..."
                        className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] p-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F] resize-y"
                      />
                    </div>

                    {/* THREE DECISIVE ACTION BUTTONS */}
                    <div className="pt-2 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
                      <button
                        type="button"
                        disabled={Boolean(submittingAction)}
                        onClick={() => handleSubmitReview('APPROVE_TO_SOVEREIGN')}
                        className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] text-xs sm:text-[13px] font-display font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs disabled:opacity-60"
                      >
                        {submittingAction === 'APPROVE_TO_SOVEREIGN' ? (
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        ) : (
                          <Crown className="w-4 h-4 shrink-0" />
                        )}
                        <span>
                          👑 اعتماد المراجعة ورفع لبوابة التصديق السيادي لإثراء شجرة آدم
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(submittingAction)}
                        onClick={() => handleSubmitReview('SAVE_VERIFIED_LAKE4')}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#EDF5F0] hover:bg-[#DFEDE4] border border-[#2E5239]/50 text-[#2E5239] text-xs font-display font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
                      >
                        {submittingAction === 'SAVE_VERIFIED_LAKE4' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <Save className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          💾 حفظ كعنقود محقق في البحيرة الرابعة بانتظار عقدة أم
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(submittingAction)}
                        onClick={() => handleSubmitReview('DISMISS_NOISE')}
                        className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FDF1EE] hover:bg-[#F7E3DA] border border-[#D97757]/55 text-[#A84327] text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
                      >
                        {submittingAction === 'DISMISS_NOISE' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <X className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>✕ استبعاد (ضوضاء تقشير آلي)</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ) : null}
          </div>
        </div>
      )}

      {/* Manuscript Lens Drawer for Instant 1-Click PDF Verification */}
      {lensSource && (
        <ResearchSourceInspectorDrawer
          isOpen={Boolean(lensSource)}
          onClose={() => setLensSource(null)}
          source={lensSource}
          sourceIndex={0}
          ticketContext={{
            ticketId: activeCluster?.cluster_key || 'lake4-mine',
            familyName: activeCluster?.display_name || lensSource.record_name,
            locationLabel: editLocationsInput.trim() || undefined,
            adamNodeId: targetAdamNodeId || undefined,
            suggestedAdamTargetName: targetAdamNodeName || undefined,
            projectName: 'منجم Data Lake 4 الآلي',
          }}
          sourceLinksMap={lensSourceLinksMap}
          onSourceLinkSaved={(savedRecord: MasterSourceLinkRecord) => {
            setLensSourceLinksMap((prev) => ({
              ...prev,
              [savedRecord.id]: savedRecord,
            }));
          }}
          isManager={allowHarvestTrigger}
          activeStaffName={activeStaffName}
          isPrimarySource={false}
          onApproveAsPrimary={() => {
            notify('تم توثيق المعاينة المرجعية داخل بطاقة العنقود.', 'success');
          }}
          onQuoteToKashafi={async () => {
            notify(
              'هذه الصفحة مرتبطة بمنجم Data Lake 4 — اعتمد العنقود لرفعه لبوابة التصديق السيادي.',
              'success'
            );
          }}
          readOnlyPreviewMode={false}
        />
      )}
    </div>
  );
};
