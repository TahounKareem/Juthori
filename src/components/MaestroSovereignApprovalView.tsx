import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Database,
  Eye,
  GitBranch,
  History,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ADAM_STAGING_SYNC_EVENT,
  AdamStagingProposalRecord,
  approveAdamStagingProposalAsMaestro,
  approveAllPendingAdamProposalsAsMaestro,
  fetchAdamStagingProposals,
  formatRelativeArabicTime,
  getAdamStagingActionMeta,
  isMaestroSovereignRole,
  rejectAdamStagingProposalAsMaestro,
} from '../services/adamSovereignFirewallService';
import {
  AdamTreeSearchCandidate,
  LAKE3_WORKBENCH_SYNC_EVENT,
  Lake3FindingRecord,
  SovereignEnrichmentDecision,
  fetchLake3WorkbenchQueue,
  getLake3FindingTypeMeta,
  getLake3StatusMeta,
  searchAdamTreeCandidateNodes,
  submitSovereignEnrichmentDecision,
} from '../services/researchCompassService';
import { CorroboratingAlphaEvidence } from '../types/juthori';
import { MasterSourceLinkRecord } from '../services/masterSourceLinksService';
import { ResearchSourceInspectorDrawer } from './ResearchSourceInspectorDrawer';
import { upsertTicketWorkflowState } from '../services/jurisdictionService';

export interface MaestroSovereignApprovalViewProps {
  maestroName: string;
  effectiveRole: string;
  onApprovedProposalCommitted?: (proposal: AdamStagingProposalRecord) => void;
  onBackToCommandHub?: () => void;
  onOpenAdamTree?: () => void;
}

const BASE_ADAM_NODES_COUNT = 474949;

function getInitials(name?: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ب';
  if (parts.length === 1) return parts[0].slice(0, 1);
  return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`;
}

function buildLensEvidenceFromLake3Proposal(
  item: Lake3FindingRecord
): CorroboratingAlphaEvidence {
  return {
    alpha_id: `sovereign_lake3_${item.proposal_id}`,
    record_name: item.family_name || item.book_title,
    source_book: item.book_title,
    resource_id: item.resource_id ?? undefined,
    volume:
      item.volume !== null && item.volume !== undefined
        ? String(item.volume)
        : '1',
    page:
      item.pdf_page !== null && item.pdf_page !== undefined
        ? String(item.pdf_page)
        : item.printed_page !== null && item.printed_page !== undefined
        ? String(item.printed_page)
        : '1',
    locations: item.locations || undefined,
    lineage_ancestors:
      item.lineage_chain.length > 0
        ? item.lineage_chain.join(' ← ')
        : undefined,
    priority_tier: 'PRIORITY_1_COUNTRY_BOOK',
    source_lake: item.project_name || 'بحيرة المشاريع (Lake 3)',
    data_lake_badge: `تقييد بحثي · ${item.researcher_name}`,
    raw_text: item.verbatim_quote || undefined,
  };
}

export const MaestroSovereignApprovalView: React.FC<
  MaestroSovereignApprovalViewProps
> = ({
  maestroName,
  effectiveRole,
  onApprovedProposalCommitted,
  onBackToCommandHub,
  onOpenAdamTree,
}) => {
  const isAuthorizedMaestro = isMaestroSovereignRole(effectiveRole);

  // Local / Firestore Adam Sandbox Staging Proposals
  const [proposals, setProposals] = useState<AdamStagingProposalRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // German Backend Lake 3 Sovereign Queue Proposals
  const [lake3Queue, setLake3Queue] = useState<Lake3FindingRecord[]>([]);
  const [loadingLake3, setLoadingLake3] = useState(true);
  const [lake3Error, setLake3Error] = useState<string | null>(null);
  const [processingLake3Id, setProcessingLake3Id] = useState<string | null>(
    null
  );
  const [sovereignNoteByProposal, setSovereignNoteByProposal] = useState<
    Record<string, string>
  >({});
  const [overrideTargetByProposal, setOverrideTargetByProposal] = useState<
    Record<string, { id: string; name: string }>
  >({});
  const [editingTargetProposalId, setEditingTargetProposalId] = useState<
    string | null
  >(null);
  const [adamNodeSearchQuery, setAdamNodeSearchQuery] = useState('');
  const [adamNodeSearchResults, setAdamNodeSearchResults] = useState<
    AdamTreeSearchCandidate[]
  >([]);
  const [isSearchingAdamNode, setIsSearchingAdamNode] = useState(false);
  const adamSearchAbortRef = useRef<AbortController | null>(null);

  // Manuscript Lens Drawer for Sovereign Visual Verification
  const [lensItem, setLensItem] = useState<Lake3FindingRecord | null>(null);
  const [lensSourceLinksMap, setLensSourceLinksMap] = useState<
    Record<string, MasterSourceLinkRecord>
  >({});

  // View State
  const [viewMode, setViewMode] = useState<'pending' | 'history'>('pending');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [approvingAll, setApprovingAll] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionNote, setRejectionNote] = useState('');
  const [celebrationBanner, setCelebrationBanner] = useState<string | null>(
    null
  );

  const loadProposals = useCallback(async () => {
    const list = await fetchAdamStagingProposals();
    setProposals(list);
    setLoading(false);
  }, []);

  const loadLake3SovereignQueue = useCallback(async () => {
    setLoadingLake3(true);
    setLake3Error(null);
    try {
      const res = await fetchLake3WorkbenchQueue({ status: 'all' });
      if (!res.ok) {
        setLake3Error(
          res.error || 'تعذر جلب طابور مقترحات بحيرة المشاريع من السيرفر.'
        );
      } else {
        setLake3Queue(res.sovereign_queue);
      }
    } finally {
      setLoadingLake3(false);
    }
  }, []);

  useEffect(() => {
    void loadProposals();
    void loadLake3SovereignQueue();
    const onStagingSync = () => {
      void loadProposals();
    };
    const onLake3Sync = () => {
      void loadLake3SovereignQueue();
    };
    window.addEventListener(ADAM_STAGING_SYNC_EVENT, onStagingSync);
    window.addEventListener(LAKE3_WORKBENCH_SYNC_EVENT, onLake3Sync);
    return () => {
      window.removeEventListener(ADAM_STAGING_SYNC_EVENT, onStagingSync);
      window.removeEventListener(LAKE3_WORKBENCH_SYNC_EVENT, onLake3Sync);
    };
  }, [loadProposals, loadLake3SovereignQueue]);

  // Debounced Adam Tree target node override search
  useEffect(() => {
    const q = adamNodeSearchQuery.trim();
    if (!editingTargetProposalId || q.length < 2) {
      setAdamNodeSearchResults([]);
      setIsSearchingAdamNode(false);
      return;
    }
    const timer = setTimeout(() => {
      if (adamSearchAbortRef.current) adamSearchAbortRef.current.abort();
      const controller = new AbortController();
      adamSearchAbortRef.current = controller;
      setIsSearchingAdamNode(true);
      searchAdamTreeCandidateNodes(q, controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) {
            setAdamNodeSearchResults(res);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsSearchingAdamNode(false);
          }
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [adamNodeSearchQuery, editingTargetProposalId]);

  useEffect(() => {
    return () => {
      if (adamSearchAbortRef.current) adamSearchAbortRef.current.abort();
    };
  }, []);

  const pendingProposals = useMemo(
    () => proposals.filter((p) => p.status === 'pending_maestro'),
    [proposals]
  );

  const historyProposals = useMemo(
    () => proposals.filter((p) => p.status !== 'pending_maestro'),
    [proposals]
  );

  const pendingLake3Proposals = useMemo(
    () =>
      lake3Queue.filter(
        (item) => item.status.toUpperCase() === 'PENDING_SOVEREIGN_APPROVAL'
      ),
    [lake3Queue]
  );

  const historyLake3Proposals = useMemo(
    () =>
      lake3Queue.filter(
        (item) => item.status.toUpperCase() !== 'PENDING_SOVEREIGN_APPROVAL'
      ),
    [lake3Queue]
  );

  const approvedTotalCount = useMemo(() => {
    const stagingApproved = proposals.filter(
      (p) => p.status === 'approved_by_maestro'
    ).length;
    const lake3Approved = lake3Queue.filter(
      (item) => item.status.toUpperCase() === 'SOVEREIGN_APPROVED'
    ).length;
    return stagingApproved + lake3Approved;
  }, [proposals, lake3Queue]);

  const totalPendingCombined =
    pendingProposals.length + pendingLake3Proposals.length;
  const totalHistoryCombined =
    historyProposals.length + historyLake3Proposals.length;

  const purityProgressPercent = useMemo(() => {
    const total = totalPendingCombined + totalHistoryCombined;
    if (total === 0) return 100;
    return Math.min(
      100,
      Math.max(12, Math.round((totalHistoryCombined / total) * 100))
    );
  }, [totalPendingCombined, totalHistoryCombined]);

  const showCelebration = (msg: string) => {
    setCelebrationBanner(msg);
    setTimeout(() => {
      setCelebrationBanner((prev) => (prev === msg ? null : prev));
    }, 5600);
  };

  if (!isAuthorizedMaestro) {
    return (
      <div className="w-full max-w-7xl mx-auto">
        <div className="rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] p-10 text-center space-y-4 shadow-xs">
          <div className="w-14 h-14 rounded-full bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-display font-extrabold text-[#1F1F1C]">
            غرفة التصديق السيادي لشجرة آدم حصرية للمايسترو والمدير العام فقط
          </h2>
          <p className="text-xs text-[#1F1F1C]/65 max-w-lg mx-auto leading-relaxed">
            كافة اقتراحات الباحثين ومخرجات بحيرة المشاريع (Lake 3) تُحفظ بأمان
            بمعزل تام عن شجرة آدم وتُعرض هنا للتصديق السيادي النهائي قبل حقنها
            في شجرة آدم الأم.
          </p>
          {onBackToCommandHub && (
            <button
              type="button"
              onClick={onBackToCommandHub}
              className="px-5 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-display font-bold cursor-pointer transition-colors"
            >
              العودة إلى بوابة الإدارة الرئيسية
            </button>
          )}
        </div>
      </div>
    );
  }

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleLake3SovereignDecision = async (
    item: Lake3FindingRecord,
    decision: SovereignEnrichmentDecision
  ) => {
    const note = (sovereignNoteByProposal[item.proposal_id] || '').trim();
    const chosenTarget = overrideTargetByProposal[item.proposal_id];
    const effectiveTargetNodeId =
      chosenTarget?.id || item.target_adam_node_id || undefined;

    setProcessingLake3Id(item.proposal_id);
    setLake3Error(null);
    try {
      const res = await submitSovereignEnrichmentDecision({
        actor_role: effectiveRole,
        proposal_id: item.proposal_id,
        decision,
        target_adam_node_id: effectiveTargetNodeId,
        sovereign_note: note,
      });

      if (!res.ok) {
        setLake3Error(res.error || 'تعذر تنفيذ القرار السيادي على السيرفر.');
        return;
      }

      const nextStatus =
        decision === 'APPROVE' ? 'SOVEREIGN_APPROVED' : 'RETURNED_TO_LAKE3';
      setLake3Queue((prev) =>
        prev.map((q) =>
          q.proposal_id === item.proposal_id
            ? {
                ...q,
                status: nextStatus,
                target_adam_node_id:
                  effectiveTargetNodeId ?? q.target_adam_node_id,
                target_adam_node_name:
                  chosenTarget?.name ?? q.target_adam_node_name,
                sovereign_note: note || q.sovereign_note,
                sovereign_decided_by: maestroName,
                sovereign_decided_at: new Date().toISOString(),
              }
            : q
        )
      );

      if (decision === 'APPROVE') {
        void upsertTicketWorkflowState({
          entityId: item.proposal_id,
          entityType: 'research_ticket',
          assignedResearcherId: item.researcher_name || 'researcher',
          assignedResearcherName: item.researcher_name || 'مدير البحوث',
          workflowState: 'SOVEREIGN_APPROVED',
          sourceTrackLabelAr: 'بحيرة المشاريع (Lake 3)',
          updatedBy: maestroName,
        });
        showCelebration(
          `👑 تم التصديق السيادي وحقن مخرجات عائلة «${item.family_name}» ومصادرها الموثقة داخل شجرة آدم الرسمية بنجاح ✦`
        );
      } else {
        showCelebration(
          `↩ تمت إعادة مقترح «${item.family_name}» إلى بحيرة المشاريع (Lake 3) للمراجعة دون المساس بشجرة آدم.`
        );
      }
    } finally {
      setProcessingLake3Id(null);
    }
  };

  const handleApproveSingle = async (proposal: AdamStagingProposalRecord) => {
    setProcessingId(proposal.id);
    try {
      const res = await approveAdamStagingProposalAsMaestro({
        proposal,
        maestroName,
        maestroRole: effectiveRole,
      });
      if (res.ok && res.updated) {
        setProposals((prev) =>
          prev.map((p) => (p.id === res.updated!.id ? res.updated! : p))
        );
        if (proposal.sourceTicketId) {
          void upsertTicketWorkflowState({
            entityId: proposal.sourceTicketId,
            entityType:
              proposal.sourceTrackLabelAr === 'منجم التفريغ الآلي'
                ? 'lake4_cluster'
                : 'research_ticket',
            assignedResearcherId: proposal.submittedByResearcherId,
            assignedResearcherName: proposal.submittedByResearcherName,
            workflowState: 'SOVEREIGN_APPROVED',
            sourceTrackLabelAr: proposal.sourceTrackLabelAr,
            updatedBy: maestroName,
          });
        }
        onApprovedProposalCommitted?.(res.updated);
        showCelebration(
          `✦ تم التصديق السيادي ودمج «${proposal.targetNodeName}» في شجرة آدم الأم بنجاح — ارتفع رصيد العقد الموثقة!`
        );
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleApproveAll = async () => {
    if (pendingProposals.length === 0) return;
    setApprovingAll(true);
    try {
      const res = await approveAllPendingAdamProposalsAsMaestro({
        proposals,
        maestroName,
        maestroRole: effectiveRole,
      });
      if (res.ok && res.approvedCount > 0) {
        for (const p of pendingProposals) {
          if (p.sourceTicketId) {
            void upsertTicketWorkflowState({
              entityId: p.sourceTicketId,
              entityType:
                p.sourceTrackLabelAr === 'منجم التفريغ الآلي'
                  ? 'lake4_cluster'
                  : 'research_ticket',
              assignedResearcherId: p.submittedByResearcherId,
              assignedResearcherName: p.submittedByResearcherName,
              workflowState: 'SOVEREIGN_APPROVED',
              sourceTrackLabelAr: p.sourceTrackLabelAr,
              updatedBy: maestroName,
            });
          }
          onApprovedProposalCommitted?.({
            ...p,
            status: 'approved_by_maestro',
            maestroDecidedByName: maestroName,
            maestroDecidedAt: new Date().toISOString(),
          });
        }
        setProposals(res.updatedList);
        showCelebration(
          `👑 تم التصديق السيادي ودمج ${res.approvedCount} ${
            res.approvedCount === 1 ? 'تعديل مرجعي' : 'تعديلات مرجعية'
          } في شجرة آدم الأم دفعةً واحدة بنجاح ✦`
        );
      }
    } finally {
      setApprovingAll(false);
    }
  };

  const handleConfirmReject = async (proposal: AdamStagingProposalRecord) => {
    setProcessingId(proposal.id);
    try {
      const res = await rejectAdamStagingProposalAsMaestro({
        proposal,
        maestroName,
        maestroRole: effectiveRole,
        rejectionNote,
      });
      if (res.ok && res.updated) {
        setProposals((prev) =>
          prev.map((p) => (p.id === res.updated!.id ? res.updated! : p))
        );
        setRejectingId(null);
        setRejectionNote('');
        showCelebration(
          `تم ردّ التعديل المقترح على «${proposal.targetNodeName}» دون المساس بقاعدة شجرة آدم الأم.`
        );
      }
    } finally {
      setProcessingId(null);
    }
  };

  const lensEvidence = useMemo(
    () => (lensItem ? buildLensEvidenceFromLake3Proposal(lensItem) : null),
    [lensItem]
  );

  return (
    <div className="w-full max-w-7xl mx-auto space-y-5 text-right">
      {/* =====================================================================
          1. SOVEREIGN ACHIEVEMENT & PURITY BAR (TOP ANCHOR)
      ====================================================================== */}
      <section className="rounded-3xl bg-gradient-to-l from-[#FAF6EE] via-[#FDFBF7] to-[#F5EFE4] border border-[#D8C7B2] p-6 shadow-[0_3px_20px_rgba(31,31,28,0.035)] space-y-5 relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-l from-[#D97757] via-[#D8C7B2] to-transparent" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] flex items-center justify-center shrink-0 shadow-2xs">
              <Crown className="w-6 h-6" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#D97757] font-display font-bold">
                <span>بوابة المايسترو السيادية الحصرية</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#1F1F1C]/65">
                  عزل تام لبحيرة المشاريع (Lake 3) وحماية شجرة آدم 100%
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-display font-extrabold text-[#1F1F1C] tracking-tight">
                التصديق السيادي لإثراء شجرة آدم
              </h1>
              <p className="text-xs sm:text-[13px] text-[#1F1F1C]/65 max-w-2xl leading-relaxed">
                مراجعة مقترحات الإثراء الموثقة بالمخطوطات القادمة من بحيرة
                المشاريع (Lake 3) وتعديلات فريق البحوث قبل حقنها رسمياً داخل عقد
                شجرة آدم المرجعية.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                void loadProposals();
                void loadLake3SovereignQueue();
              }}
              className="px-3.5 py-2.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#9A6B2F] ${
                  loadingLake3 ? 'animate-spin' : ''
                }`}
              />
              <span>تحديث الطابور</span>
            </button>

            {onOpenAdamTree && (
              <button
                type="button"
                onClick={onOpenAdamTree}
                className="px-4 py-2.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <GitBranch className="w-4 h-4 text-[#D97757]" />
                <span>معاينة شجرة آدم</span>
              </button>
            )}

            {pendingProposals.length > 0 && (
              <button
                type="button"
                disabled={approvingAll}
                onClick={handleApproveAll}
                className="px-5 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] disabled:opacity-45 text-[#F5F1E8] text-xs sm:text-[13px] font-display font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all shadow-[0_4px_16px_rgba(217,119,87,0.28)]"
              >
                <CheckCheck className="w-4 h-4 shrink-0" />
                <span>
                  {approvingAll
                    ? 'جارٍ التصديق والدمج الجماعي...'
                    : `✦ تصديق مسودات الشجرة (${pendingProposals.length})`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Adam Tree Purity & Growth Progress Strip */}
        <div className="rounded-2xl bg-[#F5F1E8]/90 border border-[#D8C7B2]/80 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-display font-bold text-[#1F1F1C]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#2E5239]" />
                <span>مؤشر نقاء ونمو شجرة آدم</span>
              </span>
              <span aria-hidden="true" className="text-[#D8C7B2]">
                ·
              </span>
              <span className="tabular-nums text-[#2E5239]">
                {(BASE_ADAM_NODES_COUNT + approvedTotalCount).toLocaleString(
                  'en-US'
                )}{' '}
                عقدة تاريخية نقية
              </span>
              {pendingLake3Proposals.length > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#D8C7B2]">
                    ·
                  </span>
                  <span className="text-[#9A6B2F] tabular-nums">
                    {pendingLake3Proposals.length} مقترح من بحيرة المشاريع بانتظار
                    التصديق
                  </span>
                </>
              )}
              {approvedTotalCount > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#D8C7B2]">
                    ·
                  </span>
                  <span className="text-[#D97757] tabular-nums">
                    +{approvedTotalCount} إثراء مصادق عليه
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11.5px] font-display font-bold tabular-nums text-[#1F1F1C]/75">
              <span>
                {totalPendingCombined === 0
                  ? 'الطابور صافٍ تماماً 100% ✦'
                  : `${totalPendingCombined} قيد التصديق · إنجاز ${purityProgressPercent}%`}
              </span>
            </div>
          </div>

          <div className="w-full h-2.5 rounded-full bg-[#E8DED2] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-l from-[#D97757] via-[#C8844A] to-[#2E5239] transition-all duration-500"
              style={{ width: `${purityProgressPercent}%` }}
            />
          </div>
        </div>
      </section>

      {/* Celebratory Confirmation Toast Banner */}
      {celebrationBanner && (
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#2E5239]/40 px-5 py-3.5 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5 text-xs sm:text-[13px] font-display font-bold text-[#2E5239]">
            <Sparkles className="w-4.5 h-4.5 text-[#D97757] shrink-0" />
            <span>{celebrationBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setCelebrationBanner(null)}
            aria-label="إغلاق التنبيه"
            className="p-1 rounded-lg hover:bg-[#E8DED2] text-[#1F1F1C]/60 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Backend Lake 3 Error Notice */}
      {lake3Error && (
        <div className="rounded-2xl bg-[#FDF1EE] border border-[#D97757]/45 px-5 py-3 flex items-center justify-between gap-3 text-xs font-bold text-[#A84327]">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{lake3Error}</span>
          </span>
          <button
            type="button"
            onClick={() => void loadLake3SovereignQueue()}
            className="underline cursor-pointer shrink-0"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* =====================================================================
          2. VIEW SEGMENTED SWITCH (PENDING FEED vs SOVEREIGN AUDIT LOG)
      ====================================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#E8DED2]/75 border border-[#D8C7B2]"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'pending'}
            onClick={() => setViewMode('pending')}
            className={`px-4 py-2 rounded-xl text-xs font-display font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              viewMode === 'pending'
                ? 'bg-[#D97757] text-[#F5F1E8] shadow-2xs'
                : 'text-[#1F1F1C]/80 hover:bg-[#FAF7F2]/70'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>جاهز للتصديق السيادي</span>
            <span
              className={`tabular-nums font-extrabold ${
                viewMode === 'pending' ? 'text-[#F5F1E8]' : 'text-[#D97757]'
              }`}
            >
              ({totalPendingCombined})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'history'}
            onClick={() => setViewMode('history')}
            className={`px-4 py-2 rounded-xl text-xs font-display font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              viewMode === 'history'
                ? 'bg-[#D97757] text-[#F5F1E8] shadow-2xs'
                : 'text-[#1F1F1C]/80 hover:bg-[#FAF7F2]/70'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>سجل التصديقات السيادية السابقة</span>
            <span
              className={`tabular-nums font-extrabold ${
                viewMode === 'history' ? 'text-[#F5F1E8]' : 'text-[#1F1F1C]/65'
              }`}
            >
              ({totalHistoryCombined})
            </span>
          </button>
        </div>

        <p className="text-xs text-[#1F1F1C]/60">
          يمكن للمايسترو معاينة صفحة المخطوطة الأصلية بالعدسة قبل اعتماد أي حقن
          في شجرة آدم
        </p>
      </div>

      {/* =====================================================================
          3. PENDING VIEW: LAKE 3 ENRICHMENT QUEUE + STAGING SANDBOX PROPOSALS
      ====================================================================== */}
      {loading && loadingLake3 ? (
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-10 text-center text-xs text-[#1F1F1C]/65 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#9A6B2F]" />
          <span>جارٍ تحميل طابور التصديق السيادي لشجرة آدم...</span>
        </div>
      ) : viewMode === 'pending' ? (
        <div className="space-y-6">
          {/* 3A. LAKE 3 WORKBENCH SOVEREIGN QUEUE (OFFICIAL GERMAN BACKEND) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#9A6B2F]" />
                <h2 className="text-sm font-display font-extrabold text-[#1F1F1C]">
                  مقترحات الإثراء الموثقة من بحيرة المشاريع (Lake 3)
                  <span className="text-[#9A6B2F] font-mono tabular-nums mr-1.5">
                    ({pendingLake3Proposals.length})
                  </span>
                </h2>
              </div>
              <span className="text-[11.5px] text-[#1F1F1C]/60">
                الحقن المباشر في شجرة آدم لا يتم إلا عند الضغط على «تصديق سيادي
                وحقن في شجرة آدم»
              </span>
            </div>

            {loadingLake3 && pendingLake3Proposals.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-6 text-center text-xs text-[#1F1F1C]/60">
                جارٍ فحص طابور بحيرة المشاريع...
              </div>
            ) : pendingLake3Proposals.length === 0 ? (
              <div className="rounded-2xl bg-[#FDFBF7] border border-[#D8C7B2]/80 px-5 py-4 text-xs text-[#1F1F1C]/65 flex items-center justify-between gap-3">
                <span>
                  لا توجد مقترحات معلقة حالياً قادمة من بحيرة المشاريع (Lake 3).
                </span>
                <span className="text-[#2E5239] font-bold">شجرة آدم محصّنة ✓</span>
              </div>
            ) : (
              <div className="space-y-4">
                {pendingLake3Proposals.map((item) => {
                  const typeMeta = getLake3FindingTypeMeta(item.finding_type);
                  const isBusy = processingLake3Id === item.proposal_id;
                  const chosenTarget =
                    overrideTargetByProposal[item.proposal_id];
                  const effectiveTargetName =
                    chosenTarget?.name || item.target_adam_node_name || '';
                  const effectiveTargetId =
                    chosenTarget?.id || item.target_adam_node_id || '';
                  const isEditingTarget =
                    editingTargetProposalId === item.proposal_id;

                  return (
                    <article
                      key={item.proposal_id}
                      data-testid={`lake3-sovereign-card-${item.proposal_id}`}
                      className="rounded-2xl bg-[#FDFBF7] border border-[#D8C7B2] hover:border-[#9A6B2F]/70 shadow-[0_2px_14px_rgba(31,31,28,0.03)] transition-all overflow-hidden"
                    >
                      <div className="p-5 space-y-4">
                        {/* Top Metadata Line (Zero-Pill Clean Typography) */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-display font-bold">
                            <span className="text-[#9A6B2F]">
                              مقترح إثراء من بحيرة المشاريع (Lake 3)
                            </span>
                            <span aria-hidden="true" className="text-[#D8C7B2]">
                              ·
                            </span>
                            <span className={typeMeta.accentClass}>
                              {typeMeta.labelAr}
                            </span>
                            {item.project_name && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-[#D8C7B2]"
                                >
                                  ·
                                </span>
                                <span className="text-[#1F1F1C]/65">
                                  المشروع: {item.project_name}
                                </span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-[11.5px] text-[#1F1F1C]/60">
                            <span>الباحث: {item.researcher_name}</span>
                            {item.created_at && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {formatRelativeArabicTime(item.created_at)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Family Heading + Extracted Lineage Chain */}
                        <div className="space-y-1.5">
                          <h3 className="text-base sm:text-lg font-display font-extrabold text-[#1F1F1C]">
                            الأسرة / الفرع: {item.family_name}
                          </h3>
                          {item.lineage_chain.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 text-xs font-display font-bold text-[#1F1F1C]">
                              <span className="text-[#1F1F1C]/60 font-semibold">
                                سلسلة النسب المستخرجة:
                              </span>
                              {item.lineage_chain.map((step, sIdx) => (
                                <React.Fragment key={`${step}-${sIdx}`}>
                                  {sIdx > 0 && (
                                    <span className="text-[#D97757] font-extrabold">
                                      ←
                                    </span>
                                  )}
                                  <span
                                    className={
                                      sIdx === 0
                                        ? 'text-[#D97757] font-extrabold'
                                        : 'text-[#1F1F1C]'
                                    }
                                  >
                                    {step}
                                  </span>
                                </React.Fragment>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Verbatim Quote */}
                        {item.verbatim_quote && (
                          <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DAC6] p-3.5 text-xs sm:text-[13px] leading-relaxed text-[#1F1F1C]/90 whitespace-pre-wrap">
                            «{item.verbatim_quote}»
                          </div>
                        )}

                        {/* Provenance Grid: Source Stamp + Locations + Target Adam Node */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          {/* Manuscript Source Citation + Lens Visual Verification Trigger */}
                          <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2]/80 p-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-[#1F1F1C]/60 inline-flex items-center gap-1">
                                <BookOpen className="w-3.5 h-3.5 text-[#9A6B2F]" />
                                <span>المرجع التراثي الموثق</span>
                              </span>
                              {item.resource_id && (
                                <button
                                  type="button"
                                  data-testid={`sovereign-open-lens-${item.proposal_id}`}
                                  onClick={() => setLensItem(item)}
                                  className="px-3 py-1 rounded-lg bg-[#9A6B2F] hover:bg-[#825824] text-[#FAF7F2] text-[11px] font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>👁 فتح صفحة المخطوطة الموثقة بالعدسة</span>
                                </button>
                              )}
                            </div>

                            <div className="font-display font-bold text-[#1F1F1C]">
                              {item.book_title || 'مصدر غير مسمى'}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#1F1F1C]/70 font-mono tabular-nums">
                              {item.edition && (
                                <span className="font-sans">{item.edition}</span>
                              )}
                              {item.volume && <span>· ج {item.volume}</span>}
                              {item.printed_page && (
                                <span>· ص مطبوعة {item.printed_page}</span>
                              )}
                              {item.pdf_page && (
                                <span>· PDF ص {item.pdf_page}</span>
                              )}
                            </div>
                            {item.locations && (
                              <div className="text-[11.5px] text-[#1F1F1C]/75 flex items-center gap-1 pt-0.5">
                                <MapPin className="w-3 h-3 text-[#9A6B2F] shrink-0" />
                                <span>المواطن: {item.locations}</span>
                              </div>
                            )}
                            {item.researcher_notes && (
                              <div className="text-[11.5px] text-[#1F1F1C]/70">
                                ملاحظة الباحث: {item.researcher_notes}
                              </div>
                            )}
                          </div>

                          {/* Target Adam Tree Node + Optional Maestro Override */}
                          <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2]/80 p-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-[#1F1F1C]/60 inline-flex items-center gap-1">
                                <GitBranch className="w-3.5 h-3.5 text-[#2E5239]" />
                                <span>العقدة المستهدفة للحقن في شجرة آدم</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditingTarget) {
                                    setEditingTargetProposalId(null);
                                    setAdamNodeSearchQuery('');
                                  } else {
                                    setEditingTargetProposalId(item.proposal_id);
                                    setAdamNodeSearchQuery(
                                      effectiveTargetName || ''
                                    );
                                  }
                                }}
                                className="text-[11px] font-display font-bold text-[#9A6B2F] hover:underline cursor-pointer"
                              >
                                {isEditingTarget
                                  ? 'إغلاق التعديل'
                                  : 'تعديل العقدة المستهدفة'}
                              </button>
                            </div>

                            <div className="font-display font-extrabold text-[#2E5239] text-sm">
                              {effectiveTargetName ||
                                (effectiveTargetId
                                  ? `عقدة #${effectiveTargetId}`
                                  : 'لم تُحدد عقدة مستهدفة بعد')}
                              {effectiveTargetId && effectiveTargetName && (
                                <span className="font-mono text-[11px] text-[#1F1F1C]/55 mr-1.5 font-normal">
                                  (#{effectiveTargetId})
                                </span>
                              )}
                            </div>

                            {isEditingTarget && (
                              <div className="space-y-1.5 pt-1">
                                <div className="relative">
                                  <Search className="w-3.5 h-3.5 text-[#1F1F1C]/45 absolute right-2.5 top-1/2 -translate-y-1/2" />
                                  <input
                                    type="text"
                                    value={adamNodeSearchQuery}
                                    onChange={(e) =>
                                      setAdamNodeSearchQuery(e.target.value)
                                    }
                                    placeholder="ابحث عن العقدة في شجرة آدم..."
                                    className="w-full rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] pr-8 pl-3 py-1.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                                  />
                                  {isSearchingAdamNode && (
                                    <Loader2 className="w-3.5 h-3.5 text-[#9A6B2F] animate-spin absolute left-2.5 top-1/2 -translate-y-1/2" />
                                  )}
                                </div>
                                {adamNodeSearchResults.length > 0 && (
                                  <div className="max-h-36 overflow-y-auto divide-y divide-[#D8C7B2]/60 rounded-lg border border-[#D8C7B2] bg-[#FAF7F2]">
                                    {adamNodeSearchResults.map((cand) => (
                                      <button
                                        key={cand.id}
                                        type="button"
                                        onClick={() => {
                                          setOverrideTargetByProposal(
                                            (prev) => ({
                                              ...prev,
                                              [item.proposal_id]: {
                                                id: cand.id,
                                                name: cand.name,
                                              },
                                            })
                                          );
                                          setEditingTargetProposalId(null);
                                          setAdamNodeSearchQuery('');
                                        }}
                                        className="w-full px-2.5 py-1.5 text-right hover:bg-[#F5EFE2] flex items-center justify-between gap-2 cursor-pointer"
                                      >
                                        <span className="font-bold text-[#1F1F1C] truncate">
                                          {cand.name}
                                        </span>
                                        <span className="font-mono text-[10.5px] text-[#9A6B2F] shrink-0">
                                          #{cand.id}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Sovereign Note Input */}
                            <div className="pt-1">
                              <input
                                type="text"
                                value={
                                  sovereignNoteByProposal[item.proposal_id] ||
                                  ''
                                }
                                onChange={(e) =>
                                  setSovereignNoteByProposal((prev) => ({
                                    ...prev,
                                    [item.proposal_id]: e.target.value,
                                  }))
                                }
                                placeholder="ملاحظة سيادية (تُحفظ مع قرار الاعتماد أو الإعادة)..."
                                className="w-full rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] px-3 py-1.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#9A6B2F]"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Sovereign Decision Action Row */}
                        <div className="pt-2 border-t border-[#D8C7B2]/70 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
                          <button
                            type="button"
                            data-testid={`sovereign-return-${item.proposal_id}`}
                            disabled={isBusy}
                            onClick={() =>
                              void handleLake3SovereignDecision(item, 'RETURN')
                            }
                            className="px-4 py-2.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] disabled:opacity-50 text-[#1F1F1C] hover:text-[#A84327] text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>↩ إعادة لبحيرة المشاريع للمراجعة</span>
                          </button>

                          <button
                            type="button"
                            data-testid={`sovereign-approve-${item.proposal_id}`}
                            disabled={isBusy}
                            onClick={() =>
                              void handleLake3SovereignDecision(item, 'APPROVE')
                            }
                            className="px-5 py-2.5 rounded-xl bg-[#2E5239] hover:bg-[#23412C] disabled:opacity-50 text-[#FAF7F2] text-xs sm:text-[13px] font-display font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-all shadow-[0_3px_12px_rgba(46,82,57,0.22)]"
                          >
                            {isBusy ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Crown className="w-4 h-4" />
                            )}
                            <span>
                              {isBusy
                                ? 'جارٍ الحقن في شجرة آدم...'
                                : '👑 تصديق سيادي وحقن في شجرة آدم'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3B. EXISTING ADAM TREE SANDBOX STAGING PROPOSALS */}
          {pendingProposals.length > 0 && (
            <section className="space-y-3 pt-2 border-t border-[#D8C7B2]/70">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#D97757]" />
                <h2 className="text-sm font-display font-extrabold text-[#1F1F1C]">
                  مسودات تعديل عقد شجرة آدم المباشرة (Sandbox)
                  <span className="text-[#D97757] font-mono tabular-nums mr-1.5">
                    ({pendingProposals.length})
                  </span>
                </h2>
              </div>

              <div className="space-y-3.5">
                {pendingProposals.map((proposal) => {
                  const actionMeta = getAdamStagingActionMeta(
                    proposal.actionType
                  );
                  const isExpanded = expandedIds.has(proposal.id);
                  const isBusy = processingId === proposal.id;
                  const isRejectOpen = rejectingId === proposal.id;

                  return (
                    <article
                      key={proposal.id}
                      className="rounded-2xl bg-[#FDFBF7] border border-[#D8C7B2] hover:border-[#D97757]/60 shadow-[0_2px_14px_rgba(31,31,28,0.03)] transition-all overflow-hidden"
                    >
                      <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-2.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-display font-bold">
                            <span className="text-[#D97757]">
                              {actionMeta.labelAr}
                            </span>
                            <span aria-hidden="true" className="text-[#D8C7B2]">
                              ·
                            </span>
                            <span className="text-[#2E5239] inline-flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>جد تاريخي موثق (خالي من الأحياء)</span>
                            </span>
                            {proposal.sourceTrackLabelAr && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-[#D8C7B2]"
                                >
                                  ·
                                </span>
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#FAF3E1] border border-[#C8943A]/50 text-[#8C5A14] text-[10.5px] font-display font-extrabold">
                                  مسار: {proposal.sourceTrackLabelAr}
                                </span>
                              </>
                            )}
                            {proposal.sourceFamilyName && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-[#D8C7B2]"
                                >
                                  ·
                                </span>
                                <span className="text-[#1F1F1C]/60">
                                  ملف عائلة {proposal.sourceFamilyName}
                                </span>
                              </>
                            )}
                          </div>

                          <p className="text-[15px] sm:text-base font-display font-extrabold text-[#1F1F1C] leading-relaxed">
                            {proposal.summaryAr}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 pt-1 text-xs text-[#1F1F1C]/75">
                            <span className="inline-flex items-center gap-2">
                              <span className="w-7 h-7 rounded-full bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] text-[11px] font-display font-extrabold flex items-center justify-center shrink-0">
                                {getInitials(
                                  proposal.submittedByResearcherName
                                )}
                              </span>
                              <span>
                                مدير البحوث:{' '}
                                <strong className="text-[#1F1F1C]">
                                  {proposal.submittedByResearcherName}
                                </strong>
                              </span>
                              {proposal.submittedByResearcherScope && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#EDF5F0] border border-[#2E5239]/30 text-[#2E5239] text-[10.5px] font-bold">
                                  {proposal.submittedByResearcherScope}
                                </span>
                              )}
                            </span>

                            {proposal.approvedByManagerName && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-[#D8C7B2]"
                                >
                                  ·
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <UserCheck className="w-3.5 h-3.5 text-[#2E5239]" />
                                  <span>
                                    مراجعة مدير البحوث:{' '}
                                    <strong className="text-[#1F1F1C]">
                                      {proposal.approvedByManagerName}
                                    </strong>
                                  </span>
                                </span>
                              </>
                            )}

                            <span aria-hidden="true" className="text-[#D8C7B2]">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#1F1F1C]/65">
                              <Clock className="w-3.5 h-3.5 text-[#D97757]/80" />
                              <span>
                                {formatRelativeArabicTime(proposal.createdAt)}
                              </span>
                            </span>

                            <span aria-hidden="true" className="text-[#D8C7B2]">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#1F1F1C]/80 max-w-md truncate">
                              <BookOpen className="w-3.5 h-3.5 text-[#D97757] shrink-0" />
                              <span className="truncate">
                                {proposal.sourceReferenceText}
                              </span>
                            </span>
                          </div>

                          <div className="pt-0.5">
                            <button
                              type="button"
                              onClick={() => toggleExpand(proposal.id)}
                              className="inline-flex items-center gap-1.5 text-[11.5px] font-display font-bold text-[#D97757] hover:text-[#B85C3E] cursor-pointer transition-colors"
                            >
                              <span>
                                {isExpanded
                                  ? 'إخفاء معاينة العقدة والمسار'
                                  : 'معاينة سريعة للعقدة والأب والمصدر التراثي'}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-[#D8C7B2]/50">
                          <button
                            type="button"
                            disabled={isBusy || approvingAll}
                            onClick={() => handleApproveSingle(proposal)}
                            className="flex-1 lg:flex-none px-5 py-2.5 rounded-full bg-[#2E5239] hover:bg-[#23412C] disabled:opacity-50 text-[#F5F1E8] text-xs sm:text-[13px] font-display font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-[0_3px_12px_rgba(46,82,57,0.22)]"
                          >
                            <Check className="w-4 h-4 stroke-[2.75]" />
                            <span>{isBusy ? 'جارٍ الدمج...' : 'تأكيد'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy || approvingAll}
                            onClick={() => {
                              if (isRejectOpen) {
                                setRejectingId(null);
                                setRejectionNote('');
                              } else {
                                setRejectingId(proposal.id);
                                setRejectionNote('');
                              }
                            }}
                            className="flex-1 lg:flex-none px-4 py-2.5 rounded-full bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] disabled:opacity-50 text-[#1F1F1C] hover:text-[#D97757] text-xs sm:text-[13px] font-display font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <X className="w-4 h-4" />
                            <span>رفض</span>
                          </button>
                        </div>
                      </div>

                      {isRejectOpen && (
                        <div className="px-5 py-3.5 bg-[#FAF6EE] border-t border-[#D8C7B2]/70 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                          <input
                            type="text"
                            value={rejectionNote}
                            onChange={(e) => setRejectionNote(e.target.value)}
                            placeholder="ملاحظة سريعة لمدير البحوث (اختياري)..."
                            className="flex-1 px-3.5 py-2 rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] text-xs text-[#1F1F1C] focus:outline-none"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleConfirmReject(proposal)}
                              className="px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-display font-bold cursor-pointer transition-colors"
                            >
                              تأكيد الرفض
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingId(null);
                                setRejectionNote('');
                              }}
                              className="px-3 py-2 rounded-xl bg-[#E8DED2] text-[#1F1F1C] text-xs font-bold cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      )}

                      {isExpanded && (
                        <div className="px-5 py-4 bg-[#FAF7F2] border-t border-[#D8C7B2]/65 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                          <div className="space-y-1">
                            <span className="text-[11px] font-display font-bold text-[#1F1F1C]/55 block">
                              العقدة الأم والمسار العمودي في شجرة آدم
                            </span>
                            <p className="font-display font-bold text-[#1F1F1C]">
                              {proposal.parentNodeName || 'شجرة آدم المرجعية'}
                            </p>
                            {proposal.ancestralChainPreview && (
                              <p className="text-[11.5px] text-[#D97757] leading-relaxed">
                                {proposal.ancestralChainPreview}
                              </p>
                            )}
                          </div>

                          <div className="space-y-1">
                            <span className="text-[11px] font-display font-bold text-[#1F1F1C]/55 block">
                              بيانات العقدة التاريخية المقترحة
                            </span>
                            <p className="font-display font-bold text-[#1F1F1C]">
                              {proposal.targetNodeName}
                            </p>
                            <p className="text-[11.5px] text-[#1F1F1C]/70">
                              الرمز المرجعي:{' '}
                              {proposal.proposedNodePayload?.arc_code || 'FE0'}{' '}
                              · التمثيل:{' '}
                              {proposal.proposedNodePayload?.representation ||
                                'HISTORICAL_BRANCH'}
                            </p>
                          </div>

                          <div className="space-y-1">
                            <span className="text-[11px] font-display font-bold text-[#1F1F1C]/55 block">
                              المصدر التراثي والتوثيق المعتمد
                            </span>
                            <p className="text-[#1F1F1C] leading-relaxed">
                              {proposal.sourceReferenceText}
                            </p>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* =====================================================================
            4. SOVEREIGN AUDIT HISTORY LOG (LAKE 3 + SANDBOX)
        ====================================================================== */
        <div className="rounded-2xl bg-[#FDFBF7] border border-[#D8C7B2] overflow-hidden">
          {totalHistoryCombined === 0 ? (
            <div className="p-8 text-center text-xs text-[#1F1F1C]/60">
              لا توجد قرارات سيادية سابقة مسجلة بعد.
            </div>
          ) : (
            <div className="divide-y divide-[#D8C7B2]/60">
              {historyLake3Proposals.map((item) => {
                const statusMeta = getLake3StatusMeta(item.status);
                const typeMeta = getLake3FindingTypeMeta(item.finding_type);
                return (
                  <div
                    key={`l3-hist-${item.proposal_id}`}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-display font-bold">
                        <span className={statusMeta.textClass}>
                          {statusMeta.labelAr}
                        </span>
                        <span aria-hidden="true" className="text-[#D8C7B2]">
                          ·
                        </span>
                        <span className="text-[#9A6B2F]">
                          بحيرة المشاريع (Lake 3)
                        </span>
                        <span aria-hidden="true" className="text-[#D8C7B2]">
                          ·
                        </span>
                        <span className={typeMeta.accentClass}>
                          {typeMeta.shortLabelAr}
                        </span>
                      </div>
                      <p className="text-sm font-display font-bold text-[#1F1F1C]">
                        {item.family_name}
                        {item.lineage_chain.length > 0
                          ? ` — ${item.lineage_chain.join(' ← ')}`
                          : ''}
                      </p>
                      <p className="text-[11.5px] text-[#1F1F1C]/65">
                        الباحث: {item.researcher_name}
                        {item.book_title ? ` · المصدر: ${item.book_title}` : ''}
                        {item.target_adam_node_name
                          ? ` · العقدة المستهدفة: ${item.target_adam_node_name}`
                          : ''}
                        {item.sovereign_decided_at
                          ? ` · ${formatRelativeArabicTime(
                              item.sovereign_decided_at
                            )}`
                          : ''}
                      </p>
                      {item.sovereign_note && (
                        <p className="text-[11.5px] text-[#9A6B2F] font-bold">
                          ملاحظة التصديق السيادي: {item.sovereign_note}
                        </p>
                      )}
                    </div>

                    {item.resource_id && (
                      <button
                        type="button"
                        onClick={() => setLensItem(item)}
                        className="px-3 py-1.5 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#9A6B2F]" />
                        <span>معاينة المخطوطة</span>
                      </button>
                    )}
                  </div>
                );
              })}

              {historyProposals.map((item) => {
                const isApproved = item.status === 'approved_by_maestro';
                const actionMeta = getAdamStagingActionMeta(item.actionType);
                return (
                  <div
                    key={item.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-display font-bold">
                        <span
                          className={
                            isApproved ? 'text-[#2E5239]' : 'text-[#9E2A2B]'
                          }
                        >
                          {isApproved
                            ? '✓ تم التصديق والدمج في شجرة آدم'
                            : '✕ مرفوض سيادياً'}
                        </span>
                        <span aria-hidden="true" className="text-[#D8C7B2]">
                          ·
                        </span>
                        <span className="text-[#D97757]">
                          {actionMeta.labelAr}
                        </span>
                      </div>
                      <p className="text-sm font-display font-bold text-[#1F1F1C]">
                        {item.summaryAr}
                      </p>
                      <p className="text-[11.5px] text-[#1F1F1C]/65">
                        الباحث: {item.submittedByResearcherName}
                        {item.approvedByManagerName
                          ? ` · مدير البحوث: ${item.approvedByManagerName}`
                          : ''}
                        {item.maestroDecidedByName
                          ? ` · القرار السيادي: ${item.maestroDecidedByName}`
                          : ''}
                        {' · '}
                        {formatRelativeArabicTime(
                          item.maestroDecidedAt || item.updatedAt
                        )}
                      </p>
                      {item.maestroRejectionNote && (
                        <p className="text-[11.5px] text-[#9E2A2B]">
                          ملاحظة المايسترو: {item.maestroRejectionNote}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          5. VISUAL MANUSCRIPT VERIFICATION LENS DRAWER FOR MAESTRO
      ====================================================================== */}
      <ResearchSourceInspectorDrawer
        isOpen={Boolean(lensItem && lensEvidence)}
        onClose={() => setLensItem(null)}
        source={lensEvidence}
        sourceIndex={0}
        ticketContext={{
          ticketId: lensItem?.ticket_id || 'sovereign_verification',
          familyName: lensItem?.family_name || 'التحقق السيادي',
          locationLabel: lensItem?.locations || undefined,
        }}
        sourceLinksMap={lensSourceLinksMap}
        onSourceLinkSaved={(rec) => {
          setLensSourceLinksMap((prev) => ({
            ...prev,
            [rec.normalizedTitleKey]: rec,
          }));
        }}
        isManager={true}
        activeStaffName={maestroName}
        isPrimarySource={false}
        onApproveAsPrimary={() => {}}
        onQuoteToKashafi={async () => {}}
        readOnlyPreviewMode={true}
      />
    </div>
  );
};
