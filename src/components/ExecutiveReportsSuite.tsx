import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  ExternalLink,
  FileSpreadsheet,
  GitBranch,
  Layers,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Scale,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  Undo2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  AdamStagingProposalRecord,
  fetchAdamStagingProposals,
} from '../services/adamSovereignFirewallService';
import {
  fetchAllComplianceConsentLogs,
  fetchAllLegalDocuments,
  fetchAllStaffComplianceFiles,
  fetchUnifiedComplianceCustomersList,
} from '../services/complianceService';
import {
  ComputedTeamScorecard,
  ExecutiveAuditEvent,
  ExecutiveComplianceSnapshot,
  ExecutiveCurrency,
  ExecutiveDecisionType,
  ExecutiveOverviewData,
  ExecutivePaymentStatus,
  ExecutivePayrollDecision,
  ExecutivePeriodPreset,
  PerformanceTier,
  RoleKpiPresetItem,
  computeExecutivePeriodRange,
  computeGlobalSlaSummary,
  computeTeamScorecards,
  createEmptyExecutiveOverview,
  exportExecutiveScorecardXlsx,
  fetchExecutiveOverview,
  formatCurrencyCompact,
  formatHandlingHoursAr,
  formatKpiValueDisplay,
  getCurrentYearMonth,
  logExecutiveAuditEvent,
  mergeResearcherScopesWithStaff,
  postExecutiveDecisionToAccounting,
  resolveFallbackScientificFactory,
  saveExecutivePayrollDecision,
  saveExecutiveRoleMetrics,
  waiveExecutivePenalty,
} from '../services/executiveBiService';
import type {
  CharterRequestRecord,
  CustomerOrderRecord,
  KnowledgeArticleRecord,
  ResearchTicketData,
  SupportTicketRecord,
  TeamMemberRecord,
} from '../services/firestoreService';
import type { Lake4FactoryStats } from '../services/lake4HarvestService';
import {
  CybersecurityOverviewData,
  MarketingOverviewData,
  PartnershipsOverviewData,
  fetchCybersecurityOverview,
  fetchMarketingOverview,
  fetchPartnershipsOverview,
} from '../services/enterpriseExpansionService';
import {
  MemberDisciplineHeatmap,
  TelemetryHeatmapDay,
  fetchTeamDisciplineHeatmaps,
  waiveRedDisciplineDay,
} from '../services/telemetryChecklistService';

type ExecutiveWorkspaceTab =
  | 'pulse'
  | 'team_governance'
  | 'scientific_factory'
  | 'finance_ops';

export interface ExecutiveReportsSuiteProps {
  loggedInMember: TeamMemberRecord | null;
  staffList: TeamMemberRecord[];
  researchTicketsList: ResearchTicketData[];
  orders: CustomerOrderRecord[];
  supportTickets: SupportTicketRecord[];
  charterRequests?: CharterRequestRecord[];
  knowledgeArticles: KnowledgeArticleRecord[];
  lake4Stats: Lake4FactoryStats;
  pendingSovereignAdamCount: number;
  onOpenServerInspector?: () => void;
}

interface DecisionFormState {
  decision_type: ExecutiveDecisionType;
  base_salary: string;
  adjustment_amount: string;
  currency: ExecutiveCurrency;
  payment_status: ExecutivePaymentStatus;
  gm_note: string;
}

interface NewEventFormState {
  event_type: 'BONUS' | 'PENALTY';
  points_delta: string;
  reference_code: string;
  reason: string;
}

interface RoleMetricsEditorState {
  values: Record<string, string>;
  reference_url: string;
  evidence_note: string;
}

const PERIOD_PRESETS: Array<{ id: ExecutivePeriodPreset; label: string }> = [
  { id: 'current_month', label: 'الشهر الحالي (دورة الرواتب)' },
  { id: 'last_month', label: 'الشهر الماضي' },
  { id: 'this_week', label: 'هذا الأسبوع' },
  { id: 'today', label: 'اليوم' },
];

const WORKSPACE_TABS: Array<{ id: ExecutiveWorkspaceTab; label: string }> = [
  { id: 'pulse', label: 'النبض التنفيذي الشامل' },
  {
    id: 'team_governance',
    label: 'تقييم الفريق والمكافآت والخصومات (Score & Tier)',
  },
  { id: 'scientific_factory', label: 'جودة شجرة آدم ومصنع التفريغ' },
  { id: 'finance_ops', label: 'كفاءة الماليات والتشغيل' },
];

const TIER_FILTERS: Array<'ALL' | PerformanceTier> = [
  'ALL',
  'S',
  'A',
  'B',
  'C',
  'D',
];

function buildDefaultDecisionForm(card: ComputedTeamScorecard): DecisionFormState {
  if (card.savedDecision) {
    return {
      decision_type: card.savedDecision.decision_type,
      base_salary:
        card.savedDecision.base_salary > 0
          ? String(card.savedDecision.base_salary)
          : '',
      adjustment_amount:
        card.savedDecision.adjustment_amount > 0
          ? String(card.savedDecision.adjustment_amount)
          : '',
      currency: card.savedDecision.currency,
      payment_status: card.savedDecision.payment_status,
      gm_note: card.savedDecision.gm_note || '',
    };
  }
  const recommendedType: ExecutiveDecisionType =
    card.tier === 'S' || card.tier === 'A'
      ? 'BONUS'
      : card.tier === 'C' || card.tier === 'D'
      ? 'DEDUCTION'
      : 'STANDARD';
  return {
    decision_type: recommendedType,
    base_salary: '',
    adjustment_amount: '',
    currency: 'USD',
    payment_status: 'UNPAID',
    gm_note: '',
  };
}

function formatEventTypeAr(eventType: string, pointsDelta: number): string {
  const upper = (eventType || '').toUpperCase();
  if (upper.includes('SOVEREIGN')) return 'تصديق سيادي';
  if (upper.includes('SLA')) return 'التزام SLA';
  if (upper.includes('QUALITY')) return 'جودة علمية';
  if (pointsDelta < 0 || upper.includes('PENALTY') || upper.includes('DEDUCT')) {
    return 'مخالفة إدارية';
  }
  return 'مكافأة نقاط';
}

export const ExecutiveReportsSuite: React.FC<ExecutiveReportsSuiteProps> = ({
  loggedInMember,
  staffList,
  researchTicketsList,
  orders,
  supportTickets,
  charterRequests = [],
  knowledgeArticles,
  lake4Stats,
  pendingSovereignAdamCount,
  onOpenServerInspector,
}) => {
  // Active tab & period state
  const [activeTab, setActiveTab] = useState<ExecutiveWorkspaceTab>('pulse');
  const [periodPreset, setPeriodPreset] =
    useState<ExecutivePeriodPreset>('current_month');
  const [customMonth, setCustomMonth] = useState<string>(() =>
    getCurrentYearMonth()
  );

  const periodRange = useMemo(
    () => computeExecutivePeriodRange(periodPreset, customMonth),
    [periodPreset, customMonth]
  );

  // Server overview + Adam staging proposals + live Firestore compliance snapshot
  const [overview, setOverview] = useState<ExecutiveOverviewData>(() =>
    createEmptyExecutiveOverview(
      computeExecutivePeriodRange('current_month', getCurrentYearMonth())
    )
  );
  const [isLoadingOverview, setIsLoadingOverview] = useState<boolean>(true);
  const [adamProposals, setAdamProposals] = useState<
    AdamStagingProposalRecord[]
  >([]);
  const [complianceSnapshot, setComplianceSnapshot] =
    useState<ExecutiveComplianceSnapshot | null>(null);
  const [marketingSnapshot, setMarketingSnapshot] =
    useState<MarketingOverviewData | null>(null);
  const [partnershipsSnapshot, setPartnershipsSnapshot] =
    useState<PartnershipsOverviewData | null>(null);
  const [cybersecuritySnapshot, setCybersecuritySnapshot] =
    useState<CybersecurityOverviewData | null>(null);
  const [teamHeatmaps, setTeamHeatmaps] = useState<
    Record<string, MemberDisciplineHeatmap>
  >({});
  const [selectedRedDay, setSelectedRedDay] = useState<{
    memberId: string;
    day: TelemetryHeatmapDay;
  } | null>(null);
  const [waiveRedDayNote, setWaiveRedDayNote] = useState<string>('');
  const [isWaivingRedDay, setIsWaivingRedDay] = useState<boolean>(false);
  const [hoveredHeatmapDay, setHoveredHeatmapDay] = useState<{
    memberId: string;
    day: TelemetryHeatmapDay;
  } | null>(null);
  const [isExportingScorecard, setIsExportingScorecard] =
    useState<boolean>(false);

  // Toast feedback
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const showToast = useCallback(
    (type: 'success' | 'error', message: string) => {
      setToast({ type, message });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const ordersRef = useRef<CustomerOrderRecord[]>(orders);
  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  // Load live Executive Overview + Firestore Adam Staging Proposals + Live Compliance & Enterprise Snapshots
  const loadExecutiveData = useCallback(async () => {
    setIsLoadingOverview(true);
    try {
      const [
        overviewRes,
        proposalsRes,
        legalDocsRes,
        consentLogsRes,
        staffFilesRes,
        customersRes,
        marketingRes,
        partnershipsRes,
        cyberRes,
        heatmapsRes,
      ] = await Promise.all([
        fetchExecutiveOverview(periodRange),
        fetchAdamStagingProposals().catch(() => []),
        fetchAllLegalDocuments().catch(() => []),
        fetchAllComplianceConsentLogs().catch(() => []),
        fetchAllStaffComplianceFiles().catch(() => []),
        fetchUnifiedComplianceCustomersList({
          seedOrders: ordersRef.current,
        }).catch(() => []),
        fetchMarketingOverview().catch(() => null),
        fetchPartnershipsOverview().catch(() => null),
        fetchCybersecurityOverview().catch(() => null),
        fetchTeamDisciplineHeatmaps(periodRange.period_month).catch(() => null),
      ]);
      setOverview(overviewRes);
      setAdamProposals(proposalsRes);
      setComplianceSnapshot({
        legalDocuments: legalDocsRes,
        consentLogs: consentLogsRes,
        staffFiles: staffFilesRes,
        trackedCustomersCount: customersRes.length,
      });
      setMarketingSnapshot(marketingRes);
      setPartnershipsSnapshot(partnershipsRes);
      setCybersecuritySnapshot(cyberRes);
      if (heatmapsRes?.ok) {
        setTeamHeatmaps(heatmapsRes.heatmaps || {});
      } else {
        setTeamHeatmaps({});
      }
    } finally {
      setIsLoadingOverview(false);
    }
  }, [periodRange]);

  useEffect(() => {
    void loadExecutiveData();
  }, [loadExecutiveData]);

  // Derived live metrics
  const scientificFactory = useMemo(
    () =>
      resolveFallbackScientificFactory(
        overview,
        lake4Stats,
        pendingSovereignAdamCount
      ),
    [overview, lake4Stats, pendingSovereignAdamCount]
  );

  const globalSla = useMemo(
    () =>
      computeGlobalSlaSummary({
        period: periodRange,
        researchTickets: researchTicketsList,
        orders,
        supportTickets,
      }),
    [periodRange, researchTicketsList, orders, supportTickets]
  );

  const scorecards = useMemo(
    () =>
      computeTeamScorecards({
        staffList,
        period: periodRange,
        researchTickets: researchTicketsList,
        adamProposals,
        knowledgeArticles,
        orders,
        supportTickets,
        charterRequests,
        accounting: overview.accounting,
        scientificFactory,
        compliance: complianceSnapshot,
        marketingOverview: marketingSnapshot,
        partnershipsOverview: partnershipsSnapshot,
        cybersecurityOverview: cybersecuritySnapshot,
        roleKpiProfiles: overview.role_kpi_profiles,
        savedRoleMetrics: overview.saved_role_metrics,
        teamHeatmaps,
        auditEvents: overview.audit_events,
        payrollDecisions: overview.payroll_decisions,
      }),
    [
      staffList,
      periodRange,
      researchTicketsList,
      adamProposals,
      knowledgeArticles,
      orders,
      supportTickets,
      charterRequests,
      overview.accounting,
      scientificFactory,
      complianceSnapshot,
      marketingSnapshot,
      partnershipsSnapshot,
      cybersecuritySnapshot,
      overview.role_kpi_profiles,
      overview.saved_role_metrics,
      teamHeatmaps,
      overview.audit_events,
      overview.payroll_decisions,
    ]
  );

  // Sovereign GM / Maestro handler: waive a RED discipline day -> turns WAIVED_GREEN & recalculates Score
  const handleConfirmWaiveRedDay = useCallback(
    async (card: ComputedTeamScorecard, day: TelemetryHeatmapDay) => {
      const cleanNote = waiveRedDayNote.trim();
      if (!cleanNote) {
        showToast('error', 'يرجى كتابة سبب وملاحظة الإعفاء السيادي أولاً.');
        return;
      }
      const snapKey =
        day.snap_key || `${card.disciplineHeatmap.member_id || card.member.id}::${day.date}`;
      setIsWaivingRedDay(true);
      try {
        const res = await waiveRedDisciplineDay({
          snap_key: snapKey,
          member_id: card.disciplineHeatmap.member_id || card.member.id,
          member_email: card.member.email,
          date: day.date,
          period_month: periodRange.period_month,
          waive_note: cleanNote,
          waived_by: loggedInMember?.name || 'المدير العام',
        });
        if (!res.ok) {
          showToast('error', res.error || 'تعذر تنفيذ الإعفاء السيادي.');
          return;
        }
        // Optimistically update the heatmap immediately while refreshing server state
        setTeamHeatmaps((prev) => {
          const targetKey = card.disciplineHeatmap.member_id || card.member.id;
          if (res.heatmap) {
            return { ...prev, [targetKey]: res.heatmap };
          }
          const existing = prev[targetKey] || card.disciplineHeatmap;
          const updatedDays = existing.days.map((d) =>
            d.date === day.date
              ? {
                  ...d,
                  state: 'WAIVED_GREEN' as const,
                  is_waived: true,
                  waive_note: cleanNote,
                  waived_by: loggedInMember?.name || 'المدير العام',
                }
              : d
          );
          const nextUnwaivedRed = Math.max(0, existing.unwaived_red_days - 1);
          const nextWaived = existing.waived_days + 1;
          const nextRedPenalty =
            existing.unwaived_red_days > 0
              ? Number(
                  (
                    existing.red_penalty_score *
                    (nextUnwaivedRed / existing.unwaived_red_days)
                  ).toFixed(2)
                )
              : 0;
          return {
            ...prev,
            [targetKey]: {
              ...existing,
              waived_days: nextWaived,
              unwaived_red_days: nextUnwaivedRed,
              red_penalty_score: nextRedPenalty,
              net_discipline_score_delta: Number(
                (existing.streak_bonus_score - nextRedPenalty).toFixed(2)
              ),
              days: updatedDays,
            },
          };
        });
        setSelectedRedDay(null);
        setWaiveRedDayNote('');
        showToast(
          'success',
          res.message || `تم اعتماد الإعفاء السيادي ليوم ${day.date} وإعادة احتساب الـ Score ✓`
        );
        void loadExecutiveData();
      } finally {
        setIsWaivingRedDay(false);
      }
    },
    [waiveRedDayNote, periodRange.period_month, loggedInMember?.name, showToast, loadExecutiveData]
  );

  const mergedResearcherScopes = useMemo(
    () =>
      mergeResearcherScopesWithStaff(
        scientificFactory.researcher_scopes,
        staffList
      ),
    [scientificFactory.researcher_scopes, staffList]
  );

  // Team governance filters & expanded drawer state
  const [teamSearch, setTeamSearch] = useState<string>('');
  const [tierFilter, setTierFilter] = useState<'ALL' | PerformanceTier>('ALL');
  const [expandedMemberId, setExpandedMemberId] = useState<string | null>(null);
  const [decisionForms, setDecisionForms] = useState<
    Record<string, DecisionFormState>
  >({});

  // Inline Role Metrics Sync Editor state inside drawer
  const [openRoleMetricsMemberId, setOpenRoleMetricsMemberId] = useState<
    string | null
  >(null);
  const [roleMetricsEditor, setRoleMetricsEditor] =
    useState<RoleMetricsEditorState>({
      values: {},
      reference_url: '',
      evidence_note: '',
    });
  const [isSavingRoleMetrics, setIsSavingRoleMetrics] = useState<boolean>(false);

  // Event logger & penalty waiver state inside drawer
  const [openEventFormMemberId, setOpenEventFormMemberId] = useState<
    string | null
  >(null);
  const [newEventForm, setNewEventForm] = useState<NewEventFormState>({
    event_type: 'BONUS',
    points_delta: '5',
    reference_code: '',
    reason: '',
  });
  const [isSubmittingEvent, setIsSubmittingEvent] = useState<boolean>(false);

  const [waivingEventId, setWaivingEventId] = useState<string | null>(null);
  const [waiveReasonInput, setWaiveReasonInput] = useState<string>('');
  const [isSubmittingWaive, setIsSubmittingWaive] = useState<boolean>(false);

  const [savingDecisionMemberId, setSavingDecisionMemberId] = useState<
    string | null
  >(null);
  const [postingAccountingMemberId, setPostingAccountingMemberId] = useState<
    string | null
  >(null);

  const actorName = loggedInMember?.name || 'المدير العام';
  const actorEmail = loggedInMember?.email || '';
  const actorRole = loggedInMember?.role || 'مدير عام';

  // Reset local decision draft overrides when month changes
  useEffect(() => {
    setDecisionForms({});
    setOpenEventFormMemberId(null);
    setOpenRoleMetricsMemberId(null);
    setWaivingEventId(null);
  }, [periodRange.period_month]);

  const getDecisionForm = (card: ComputedTeamScorecard): DecisionFormState => {
    return decisionForms[card.member.id] || buildDefaultDecisionForm(card);
  };

  const updateDecisionForm = (
    card: ComputedTeamScorecard,
    patch: Partial<DecisionFormState>
  ) => {
    setDecisionForms((prev) => ({
      ...prev,
      [card.member.id]: {
        ...(prev[card.member.id] || buildDefaultDecisionForm(card)),
        ...patch,
      },
    }));
  };

  const computeNetPayoutFromForm = (form: DecisionFormState): number => {
    const base = Math.max(0, Number(form.base_salary || 0));
    const adj = Math.max(0, Number(form.adjustment_amount || 0));
    if (form.decision_type === 'BONUS') return Number((base + adj).toFixed(2));
    if (form.decision_type === 'DEDUCTION') {
      return Number(Math.max(0, base - adj).toFixed(2));
    }
    return Number(base.toFixed(2));
  };

  const filteredScorecards = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    return scorecards.filter((card) => {
      if (tierFilter !== 'ALL' && card.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        card.member.name.toLowerCase().includes(q) ||
        card.member.role.toLowerCase().includes(q) ||
        card.member.email.toLowerCase().includes(q)
      );
    });
  }, [scorecards, teamSearch, tierFilter]);

  const teamStats = useMemo(() => {
    const total = scorecards.length;
    const avgScore =
      total > 0
        ? Math.round(
            scorecards.reduce((s, c) => s + c.score, 0) / total
          )
        : 0;
    const postedCount = scorecards.filter(
      (c) => c.savedDecision?.posted_to_accounting
    ).length;
    const byTier: Record<PerformanceTier, number> = {
      S: 0,
      A: 0,
      B: 0,
      C: 0,
      D: 0,
    };
    for (const c of scorecards) {
      byTier[c.tier] += 1;
    }
    return { total, avgScore, postedCount, byTier };
  }, [scorecards]);

  // Handlers
  const handleExportScorecard = async () => {
    if (isExportingScorecard) return;
    setIsExportingScorecard(true);
    const res = await exportExecutiveScorecardXlsx(periodRange.period_month);
    setIsExportingScorecard(false);
    if (!res.ok) {
      showToast('error', res.error || 'تعذر تصدير كشف التقييم.');
    } else {
      showToast(
        'success',
        `تم تجهيز وتنزيل كشف التقييم لدورة ${periodRange.period_month}.`
      );
    }
  };

  const handleToggleMemberDrawer = (card: ComputedTeamScorecard) => {
    if (expandedMemberId === card.member.id) {
      setExpandedMemberId(null);
      return;
    }
    setExpandedMemberId(card.member.id);
    setOpenEventFormMemberId(null);
    setOpenRoleMetricsMemberId(null);
    setWaivingEventId(null);
    setDecisionForms((prev) =>
      prev[card.member.id]
        ? prev
        : { ...prev, [card.member.id]: buildDefaultDecisionForm(card) }
    );
  };

  const handleToggleRoleMetricsEditor = (card: ComputedTeamScorecard) => {
    if (openRoleMetricsMemberId === card.member.id) {
      setOpenRoleMetricsMemberId(null);
      return;
    }
    const initialValues: Record<string, string> = {};
    for (const kpi of card.roleKpis) {
      initialValues[kpi.key] = String(kpi.value);
    }
    setRoleMetricsEditor({
      values: initialValues,
      reference_url: card.roleReferenceUrl || '',
      evidence_note: card.roleEvidenceNote || '',
    });
    setOpenRoleMetricsMemberId(card.member.id);
    setOpenEventFormMemberId(null);
  };

  const handleSaveRoleMetrics = async (
    card: ComputedTeamScorecard,
    e: React.FormEvent
  ) => {
    e.preventDefault();
    const numericMetrics: Record<string, number> = {};
    for (const kpi of card.roleKpis) {
      const rawStr = roleMetricsEditor.values[kpi.key];
      const parsed = Number(rawStr === '' || rawStr === undefined ? kpi.value : rawStr);
      if (!Number.isFinite(parsed) || parsed < 0) {
        showToast('error', `يرجى إدخال رقم صحيح غير سالب لمؤشر «${kpi.label_ar}».`);
        return;
      }
      numericMetrics[kpi.key] = kpi.unit === '%' ? Math.min(100, parsed) : parsed;
    }

    setIsSavingRoleMetrics(true);
    const res = await saveExecutiveRoleMetrics({
      period_month: periodRange.period_month,
      member_id: card.member.id,
      member_name: card.member.name,
      member_email: card.member.email,
      role_profile_key: card.roleProfileKey,
      metrics: numericMetrics,
      reference_url: roleMetricsEditor.reference_url.trim(),
      evidence_note: roleMetricsEditor.evidence_note.trim(),
      actor_name: actorName,
      actor_email: actorEmail,
      actor_role: actorRole,
    });
    setIsSavingRoleMetrics(false);

    if (!res.ok || !res.savedEntry) {
      showToast('error', res.error || 'تعذر حفظ وتحديث مؤشرات الدور.');
      return;
    }

    const entry = res.savedEntry;
    const idKey = card.member.id.trim().toLowerCase();
    const emailKey = card.member.email.trim().toLowerCase();
    setOverview((prev) => ({
      ...prev,
      saved_role_metrics: {
        ...prev.saved_role_metrics,
        [idKey]: entry,
        ...(emailKey ? { [emailKey]: entry } : {}),
      },
    }));

    setOpenRoleMetricsMemberId(null);
    showToast(
      'success',
      `تم تحديث مؤشرات دور «${card.roleProfile.label_ar}» لـ ${card.member.name} وإعادة احتساب التقييم والتصنيف فوراً.`
    );
  };

  const handleApplyRolePreset = (preset: RoleKpiPresetItem) => {
    setNewEventForm((prev) => ({
      ...prev,
      event_type: preset.direction,
      points_delta: String(preset.score_delta),
      reason: preset.reason_ar,
    }));
  };

  const handleSubmitAuditEvent = async (
    card: ComputedTeamScorecard,
    e: React.FormEvent
  ) => {
    e.preventDefault();
    const pts = Number(newEventForm.points_delta || 0);
    if (!Number.isFinite(pts) || pts <= 0) {
      showToast('error', 'يرجى إدخال عدد نقاط صحيح أكبر من الصفر.');
      return;
    }
    if (!newEventForm.reason.trim()) {
      showToast('error', 'يرجى كتابة سبب تسجيل النقاط أو المخالفة.');
      return;
    }
    setIsSubmittingEvent(true);
    const res = await logExecutiveAuditEvent({
      member_id: card.member.id,
      member_name: card.member.name,
      member_email: card.member.email,
      period_month: periodRange.period_month,
      event_type: newEventForm.event_type,
      points_delta: pts,
      reference_code: newEventForm.reference_code.trim(),
      reason: newEventForm.reason.trim(),
      actor_name: actorName,
      actor_email: actorEmail,
      actor_role: actorRole,
    });
    setIsSubmittingEvent(false);

    if (!res.ok) {
      showToast('error', res.error || 'تعذر تسجيل الحدث الإداري.');
      return;
    }

    if (res.event) {
      setOverview((prev) => ({
        ...prev,
        audit_events: [res.event as ExecutiveAuditEvent, ...prev.audit_events],
      }));
    }
    setNewEventForm({
      event_type: 'BONUS',
      points_delta: '5',
      reference_code: '',
      reason: '',
    });
    setOpenEventFormMemberId(null);
    showToast(
      'success',
      newEventForm.event_type === 'BONUS'
        ? `تمت إضافة +${pts} نقطة لـ ${card.member.name} وإعادة حساب التقييم.`
        : `تم تسجيل مخالفة (-${pts} نقطة) على ${card.member.name} وإعادة حساب التقييم.`
    );
    void loadExecutiveData();
  };

  const handleConfirmWaivePenalty = async (event: ExecutiveAuditEvent) => {
    if (!waiveReasonInput.trim()) {
      showToast('error', 'يرجى إدخال سبب الإعفاء السيادي.');
      return;
    }
    setIsSubmittingWaive(true);
    const res = await waiveExecutivePenalty({
      event_id: event.event_id,
      waive_reason: waiveReasonInput.trim(),
      actor_name: actorName,
      actor_email: actorEmail,
      actor_role: actorRole,
    });
    setIsSubmittingWaive(false);

    if (!res.ok) {
      showToast('error', res.error || 'تعذر تنفيذ الإعفاء السيادي.');
      return;
    }

    // Immediate optimistic recalculation of Score & Tier
    setOverview((prev) => ({
      ...prev,
      audit_events: prev.audit_events.map((ev) =>
        ev.event_id === event.event_id
          ? {
              ...ev,
              is_waived: true,
              waive_reason: waiveReasonInput.trim(),
              waived_by: actorName,
              waived_at: new Date().toISOString(),
            }
          : ev
      ),
    }));
    setWaivingEventId(null);
    setWaiveReasonInput('');
    showToast(
      'success',
      'تم تنفيذ الإعفاء السيادي وإعادة احتساب الـ Score والتصنيف فوراً.'
    );
    void loadExecutiveData();
  };

  const buildDecisionPayload = (
    card: ComputedTeamScorecard
  ): ExecutivePayrollDecision & {
    actor_name: string;
    actor_email: string;
    actor_role: string;
  } => {
    const form = getDecisionForm(card);
    const base_salary = Math.max(0, Number(form.base_salary || 0));
    const adjustment_amount =
      form.decision_type === 'STANDARD'
        ? 0
        : Math.max(0, Number(form.adjustment_amount || 0));
    const net_payout = computeNetPayoutFromForm(form);
    return {
      decision_id: card.savedDecision?.decision_id,
      member_id: card.member.id,
      member_name: card.member.name,
      member_email: card.member.email,
      member_role: card.member.role,
      period_month: periodRange.period_month,
      score: card.score,
      tier: card.tier,
      decision_type: form.decision_type,
      base_salary,
      adjustment_amount,
      net_payout,
      currency: form.currency,
      payment_status: form.payment_status,
      gm_note: form.gm_note.trim(),
      accounting_entry_id: card.savedDecision?.accounting_entry_id || null,
      posted_to_accounting: Boolean(card.savedDecision?.posted_to_accounting),
      role_profile_key: card.roleProfileKey,
      role_metrics_summary: card.roleMetricsSummary,
      actor_name: actorName,
      actor_email: actorEmail,
      actor_role: actorRole,
    };
  };

  const mergeDecisionIntoOverview = (dec: ExecutivePayrollDecision) => {
    setOverview((prev) => {
      const idx = prev.payroll_decisions.findIndex(
        (d) =>
          d.period_month === dec.period_month &&
          (d.member_id === dec.member_id ||
            (d.member_email && d.member_email === dec.member_email))
      );
      if (idx >= 0) {
        const next = [...prev.payroll_decisions];
        next[idx] = dec;
        return { ...prev, payroll_decisions: next };
      }
      return {
        ...prev,
        payroll_decisions: [dec, ...prev.payroll_decisions],
      };
    });
  };

  const handleSaveDecision = async (card: ComputedTeamScorecard) => {
    setSavingDecisionMemberId(card.member.id);
    const payload = buildDecisionPayload(card);
    const res = await saveExecutivePayrollDecision(payload);
    setSavingDecisionMemberId(null);

    if (!res.ok) {
      showToast('error', res.error || 'تعذر حفظ قرار التقييم.');
      return;
    }
    if (res.decision) {
      mergeDecisionIntoOverview(res.decision);
    }
    showToast(
      'success',
      `تم حفظ تقييم وقرار ${card.member.name} لدورة ${periodRange.period_month}.`
    );
  };

  const handlePostDecisionToAccounting = async (
    card: ComputedTeamScorecard
  ) => {
    setPostingAccountingMemberId(card.member.id);
    const payload = buildDecisionPayload(card);
    const res = await postExecutiveDecisionToAccounting(payload);
    setPostingAccountingMemberId(null);

    if (!res.ok) {
      showToast(
        'error',
        res.error || 'تعذر ترحيل قرار الاستحقاق إلى سجل المحاسبة.'
      );
      return;
    }
    if (res.decision) {
      mergeDecisionIntoOverview(res.decision);
    }
    showToast(
      'success',
      res.accounting_entry_id
        ? `تم اعتماد وترحيل استحقاق ${card.member.name} إلى المحاسبة (قيد #${res.accounting_entry_id}).`
        : `تم اعتماد وترحيل استحقاق ${card.member.name} إلى سجل المحاسبة (Salaries & HR).`
    );
    void loadExecutiveData();
  };

  const accounting = overview.accounting;
  const maxCategoryUsd = useMemo(
    () =>
      accounting.by_category.reduce(
        (max, item) => Math.max(max, item.amount_usd),
        0
      ) || 1,
    [accounting.by_category]
  );
  const maxVendorUsd = useMemo(
    () =>
      accounting.top_vendors.reduce(
        (max, item) => Math.max(max, item.amount_usd),
        0
      ) || 1,
    [accounting.top_vendors]
  );

  const canInspectServer =
    loggedInMember?.role === 'المايسترو' ||
    loggedInMember?.role === 'مدير عام';

  return (
    <div className="space-y-5" dir="rtl">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-semibold ${
            toast.type === 'success'
              ? 'bg-[#FAF6EE] border-[#C26D4A]/40 text-[#2C221E]'
              : 'bg-[#FCEEEB] border-[#B65347]/40 text-[#8E352B]'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="إغلاق التنبيه"
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* =====================================================================
          1. UNIFIED CALM EXECUTIVE HEADER & PERIOD CONTROL BAR
         ===================================================================== */}
      <div className="bg-[#FAF6EE] rounded-2xl border border-[#E5D9C8] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Right: Clean Title + Quiet Connection Status Dot */}
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="text-base sm:text-lg font-display font-extrabold text-[#3E2B1C] tracking-tight">
              التقارير والتحليلات العليا
            </h2>
            <button
              type="button"
              onClick={canInspectServer ? onOpenServerInspector : undefined}
              disabled={!canInspectServer}
              title={
                overview.connected
                  ? 'متصل بخادم التحليلات العليا (اضغط للتشخيص)'
                  : 'وضع القراءة المباشرة من Firestore (اضغط لفحص الخادم)'
              }
              aria-label={
                overview.connected
                  ? 'متصل بخادم التحليلات العليا'
                  : 'فحص اتصال الخادم'
              }
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-1.5 py-0.5 rounded-md transition ${
                canInspectServer
                  ? 'hover:bg-[#EFE7DA] cursor-pointer'
                  : 'cursor-default'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  overview.connected
                    ? 'bg-[#2D6A4F]'
                    : isLoadingOverview
                    ? 'bg-[#C26D4A]'
                    : 'bg-[#B5652E]'
                }`}
              />
              <span className="text-[#6B5744] hidden sm:inline">
                {overview.connected
                  ? 'متصل حي'
                  : isLoadingOverview
                  ? 'جارٍ المزامنة'
                  : 'مزامنة Firestore'}
              </span>
            </button>
          </div>

          {/* Left: Refresh + Prominent Emerald Scorecard Excel Export */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadExecutiveData()}
              disabled={isLoadingOverview}
              title="تحديث البيانات الحية"
              aria-label="تحديث البيانات الحية"
              className="h-10 w-10 rounded-xl bg-[#FFFFFF] hover:bg-[#F3ECE1] border border-[#E5D9C8] text-[#6B5744] hover:text-[#3E2B1C] flex items-center justify-center transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoadingOverview ? 'animate-spin' : ''}`}
              />
            </button>

            <button
              type="button"
              data-testid="executive-export-scorecard-btn"
              onClick={handleExportScorecard}
              disabled={isExportingScorecard}
              title="تصدير كشف التقييم الشهري بصيغة Excel"
              className="h-10 px-4 rounded-xl inline-flex items-center gap-2 bg-[#2D6A4F] hover:bg-[#23533D] active:scale-[0.99] text-[#FAF6EE] border border-[#23533D]/20 text-xs sm:text-[13px] font-semibold shadow-sm hover:shadow transition-all shrink-0 cursor-pointer whitespace-nowrap disabled:opacity-65"
            >
              {isExportingScorecard ? (
                <Loader2 className="w-4 h-4 text-[#E6F2EC] animate-spin" />
              ) : (
                <FileSpreadsheet className="w-4 h-4 text-[#E6F2EC]" />
              )}
              <span>تصدير كشف التقييم Excel</span>
            </button>
          </div>
        </div>

        {/* Period & Payroll Cycle Selector Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5D9C8]/80">
          <div className="flex flex-wrap items-center gap-1.5">
            {PERIOD_PRESETS.map((preset) => {
              const active = periodPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPeriodPreset(preset.id)}
                  className={`h-9 px-3 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#3E2B1C] text-[#FAF6EE] shadow-2xs'
                      : 'bg-[#FFFFFF] text-[#5C4736] border border-[#E5D9C8] hover:border-[#C26D4A]/50 hover:text-[#3E2B1C]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}

            <label className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5D9C8] focus-within:border-[#C26D4A] text-xs text-[#5C4736]">
              <Calendar className="w-3.5 h-3.5 text-[#8A735E] shrink-0" />
              <input
                type="month"
                aria-label="اختيار شهر محدد"
                value={
                  periodPreset === 'custom_month'
                    ? customMonth
                    : periodRange.period_month
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val) {
                    setCustomMonth(val);
                    setPeriodPreset('custom_month');
                  }
                }}
                className="bg-transparent focus:outline-none font-mono text-xs text-[#3E2B1C] cursor-pointer"
              />
            </label>
          </div>

          <div className="text-[11px] font-mono tabular-nums text-[#7A634A] flex items-center gap-1.5">
            <span>النطاق:</span>
            <span dir="ltr" className="font-semibold text-[#3E2B1C]">
              {periodRange.start_date} → {periodRange.end_date}
            </span>
          </div>
        </div>
      </div>

      {/* =====================================================================
          2. FOUR SEPARATED WORKSPACE TABS (PREVENT VERTICAL OVERCROWDING)
         ===================================================================== */}
      <div
        role="tablist"
        aria-label="مساحات عمل التقارير العليا"
        className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#F3ECE1] border border-[#E5D9C8] overflow-x-auto"
      >
        {WORKSPACE_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-fit h-10 px-4 rounded-xl text-xs sm:text-[13px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#FFFFFF] text-[#3E2B1C] shadow-xs border border-[#E5D9C8]'
                  : 'text-[#6B5744] hover:text-[#3E2B1C] hover:bg-[#FAF6EE]/70'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          TAB 1: النبض التنفيذي الشامل
         ===================================================================== */}
      {activeTab === 'pulse' && (
        <div className="space-y-5">
          {/* 4 Clean Executive KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* KPI 1: Adam Tree Growth & Sovereign Approval */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#6B5744]">
                  نمو شجرة آدم والتصديق السيادي
                </span>
                <GitBranch className="w-4 h-4 text-[#C26D4A] shrink-0" />
              </div>
              <div className="text-2xl font-extrabold text-[#3E2B1C] font-mono tabular-nums">
                +{scientificFactory.adam_nodes_total.toLocaleString('en-US')}
              </div>
              <div className="text-[11.5px] text-[#6B5744] tabular-nums">
                {scientificFactory.pending_sovereign_proposals > 0 ? (
                  <span className="font-semibold text-[#C26D4A]">
                    {scientificFactory.pending_sovereign_proposals} مقترح بانتظار
                    التصديق السيادي الآن
                  </span>
                ) : (
                  <span className="font-semibold text-[#2D6A4F]">
                    لا توجد مقترحات معلقة بالتصديق
                  </span>
                )}
              </div>
            </div>

            {/* KPI 2: Tickets & Orders within SLA */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#6B5744]">
                  إنجاز التذاكر والطلبات ضمن SLA
                </span>
                <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] shrink-0" />
              </div>
              <div className="text-2xl font-extrabold text-[#3E2B1C] font-mono tabular-nums">
                {globalSla.completedInPeriod.toLocaleString('en-US')}
              </div>
              <div className="text-[11.5px] text-[#6B5744] flex items-center gap-1.5 font-mono tabular-nums">
                <span>
                  AHT: {formatHandlingHoursAr(globalSla.avgHandlingHours)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#2D6A4F]">
                  التزام {globalSla.slaCompliancePct}%
                </span>
              </div>
            </div>

            {/* KPI 3: Scientific Factory & Central Library */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#6B5744]">
                  مصنع التفريغ والمكتبة المركزية
                </span>
                <BookOpen className="w-4 h-4 text-[#8B6B4A] shrink-0" />
              </div>
              <div className="text-2xl font-extrabold text-[#3E2B1C] font-mono tabular-nums">
                +
                {scientificFactory.central_library_sources_total.toLocaleString(
                  'en-US'
                )}
              </div>
              <div className="text-[11.5px] text-[#6B5744] flex items-center gap-1.5 font-mono tabular-nums">
                <span>
                  {scientificFactory.clusters_total.toLocaleString('en-US')} كتلة
                  نسبية
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {scientificFactory.mentions_total.toLocaleString('en-US')} إشارة
                </span>
              </div>
            </div>

            {/* KPI 4: Financial Pulse & Accounting Documentation */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#6B5744]">
                  النبض المالي والتوثيق المحاسبي
                </span>
                <Wallet className="w-4 h-4 text-[#C26D4A] shrink-0" />
              </div>
              <div className="flex items-baseline gap-2">
                <span
                  dir="ltr"
                  className="text-2xl font-extrabold text-[#3E2B1C] font-mono tabular-nums"
                >
                  {formatCurrencyCompact(accounting.normalized_paid_usd, 'USD')}
                </span>
                {accounting.spend_delta_pct !== null && (
                  <span
                    dir="ltr"
                    className={`inline-flex items-center gap-0.5 text-[11px] font-mono font-bold tabular-nums ${
                      accounting.spend_delta_pct <= 0
                        ? 'text-[#2D6A4F]'
                        : 'text-[#C26D4A]'
                    }`}
                  >
                    {accounting.spend_delta_pct <= 0 ? (
                      <TrendingDown className="w-3 h-3" />
                    ) : (
                      <TrendingUp className="w-3 h-3" />
                    )}
                    {accounting.spend_delta_pct > 0 ? '+' : ''}
                    {accounting.spend_delta_pct}%
                  </span>
                )}
              </div>
              <div className="text-[11.5px] text-[#6B5744] font-mono tabular-nums">
                توثيق القيود بالمرفقات:{' '}
                <span className="font-bold text-[#3E2B1C]">
                  {accounting.documented_rate_pct}%
                </span>
              </div>
            </div>
          </div>

          {/* Live Queue Bottlenecks — Calm Horizontal 4-Tile Strip */}
          <div className="bg-[#FAF6EE] rounded-2xl border border-[#E5D9C8] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#3E2B1C]">
                رادار الاختناقات الحية
              </h3>
              <span className="text-[11px] text-[#7A634A]">
                مواضع تراكم الأعمال المفتوحة حالياً عبر المنظومة
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-[#FFFFFF] rounded-xl border border-[#E5D9C8] px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11.5px] font-semibold text-[#6B5744] truncate">
                    بانتظار التصديق السيادي
                  </div>
                  <div className="text-[10.5px] text-[#8A735E] mt-0.5">
                    مقترحات شجرة آدم
                  </div>
                </div>
                <div
                  className={`text-xl font-extrabold font-mono tabular-nums shrink-0 ${
                    scientificFactory.pending_sovereign_proposals > 0
                      ? 'text-[#C26D4A]'
                      : 'text-[#2D6A4F]'
                  }`}
                >
                  {scientificFactory.pending_sovereign_proposals}
                </div>
              </div>

              <div className="bg-[#FFFFFF] rounded-xl border border-[#E5D9C8] px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11.5px] font-semibold text-[#6B5744] truncate">
                    تذاكر بحوث مفتوحة
                  </div>
                  <div className="text-[10.5px] text-[#8A735E] mt-0.5 font-mono">
                    P1 / P2
                  </div>
                </div>
                <div
                  className={`text-xl font-extrabold font-mono tabular-nums shrink-0 ${
                    globalSla.openPriorityTickets > 0
                      ? 'text-[#C26D4A]'
                      : 'text-[#2D6A4F]'
                  }`}
                >
                  {globalSla.openPriorityTickets}
                </div>
              </div>

              <div className="bg-[#FFFFFF] rounded-xl border border-[#E5D9C8] px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11.5px] font-semibold text-[#6B5744] truncate">
                    طلبات عملاء ودعم معلقة
                  </div>
                  <div className="text-[10.5px] text-[#8A735E] mt-0.5">
                    طلبات وتذاكر خدمة العملاء
                  </div>
                </div>
                <div
                  className={`text-xl font-extrabold font-mono tabular-nums shrink-0 ${
                    globalSla.pendingCustomerSupport > 0
                      ? 'text-[#B5652E]'
                      : 'text-[#2D6A4F]'
                  }`}
                >
                  {globalSla.pendingCustomerSupport}
                </div>
              </div>

              <div className="bg-[#FFFFFF] rounded-xl border border-[#E5D9C8] px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11.5px] font-semibold text-[#6B5744] truncate">
                    فواتير مستحقة غير مسددة
                  </div>
                  <div className="text-[10.5px] text-[#8A735E] mt-0.5 font-mono">
                    Unpaid
                  </div>
                </div>
                <div
                  className={`text-xl font-extrabold font-mono tabular-nums shrink-0 ${
                    accounting.unpaid_invoices_count > 0
                      ? 'text-[#9E3B33]'
                      : 'text-[#2D6A4F]'
                  }`}
                >
                  {accounting.unpaid_invoices_count}
                </div>
              </div>
            </div>
          </div>

          {/* Concise Executive Cross-Jump Summary Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('team_governance')}
              className="text-right bg-[#FFFFFF] hover:bg-[#FAF6EE] rounded-2xl border border-[#E5D9C8] hover:border-[#C26D4A]/50 p-4 transition cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#3E2B1C]">
                  تقييم الفريق ودورة الرواتب
                </span>
                <Users className="w-4 h-4 text-[#C26D4A]" />
              </div>
              <div className="text-xs text-[#6B5744] font-mono tabular-nums">
                {teamStats.total} عضو مقيّم · متوسط {teamStats.avgScore}/100 ·{' '}
                {teamStats.postedCount} مرحّل للمحاسبة
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('scientific_factory')}
              className="text-right bg-[#FFFFFF] hover:bg-[#FAF6EE] rounded-2xl border border-[#E5D9C8] hover:border-[#C26D4A]/50 p-4 transition cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#3E2B1C]">
                  قمع التفريغ الآلي ونطاقات الباحثين
                </span>
                <Layers className="w-4 h-4 text-[#8B6B4A]" />
              </div>
              <div className="text-xs text-[#6B5744] font-mono tabular-nums">
                {scientificFactory.books_total.toLocaleString('en-US')} كتاب ·{' '}
                {scientificFactory.clusters_novel.toLocaleString('en-US')} نسب
                جديد · ثقة {scientificFactory.avg_cluster_confidence}%
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('finance_ops')}
              className="text-right bg-[#FFFFFF] hover:bg-[#FAF6EE] rounded-2xl border border-[#E5D9C8] hover:border-[#C26D4A]/50 p-4 transition cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#3E2B1C]">
                  الماليات والتصنيفات وقيود الرواتب
                </span>
                <Coins className="w-4 h-4 text-[#2D6A4F]" />
              </div>
              <div className="text-xs text-[#6B5744] font-mono tabular-nums">
                إيرادات الاشتراكات:{' '}
                {formatCurrencyCompact(
                  accounting.subscription_revenue_usd,
                  'USD'
                )}{' '}
                · {accounting.hr_payroll_entries.length} قيد رواتب
              </div>
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: تقييم الفريق والمكافآت والخصومات (Score & Tier)
         ===================================================================== */}
      {activeTab === 'team_governance' && (
        <div className="space-y-4">
          {/* Clean Summary + Search & Tier Filter Bar */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C4736] tabular-nums">
              <span className="font-bold text-[#2C221E]">
                أعضاء الفريق: {teamStats.total}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                متوسط التقييم:{' '}
                <strong className="font-mono text-[#2C221E]">
                  {teamStats.avgScore}/100
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                المرحّل للمحاسبة:{' '}
                <strong className="font-mono text-[#C26D4A]">
                  {teamStats.postedCount}
                </strong>
              </span>
              <span aria-hidden="true" className="hidden md:inline">
                ·
              </span>
              <span className="hidden md:inline font-mono text-[11px] text-[#7A634A]">
                S:{teamStats.byTier.S} · A:{teamStats.byTier.A} · B:
                {teamStats.byTier.B} · C:{teamStats.byTier.C} · D:
                {teamStats.byTier.D}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A735E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  placeholder="بحث بالاسم أو الدور..."
                  className="h-9 pr-8 pl-3 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs text-[#2C221E] w-48"
                />
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F3ECE1] border border-[#E5D9C8]">
                {TIER_FILTERS.map((tf) => {
                  const active = tierFilter === tf;
                  return (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setTierFilter(tf)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono transition cursor-pointer ${
                        active
                          ? 'bg-[#2C221E] text-[#FAF6EE] shadow-2xs'
                          : 'text-[#5C4736] hover:text-[#2C221E]'
                      }`}
                    >
                      {tf === 'ALL' ? 'الكل' : tf}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Polymorphic Governance Formula Banner */}
          <div className="px-4 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] text-[11.5px] text-[#5C4736] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-[#2C221E]">
                معادلة الحوكمة التخصصية:
              </strong>{' '}
              75 نقطة أساسية + نقاط مؤشرات الدور الوظيفي التخصصية + مكافآت
              الجودة − المخالفات غير المعفاة.
            </span>
            <span className="font-mono text-[11px] text-[#7A634A]">
              اضغط على أي عضو لفتح درج الحوكمة التخصصية والقرار المالي
            </span>
          </div>

          {/* Team Members Scoreboard List with Expandable Polymorphic Governance Drawer */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] divide-y divide-[#EFE7DA] overflow-hidden">
            {filteredScorecards.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#7A634A]">
                لا يوجد أعضاء فريق مطابقون لمعايير البحث الحالية.
              </div>
            ) : (
              filteredScorecards.map((card) => {
                const isExpanded = expandedMemberId === card.member.id;
                const form = getDecisionForm(card);
                const computedNet = computeNetPayoutFromForm(form);
                const activePenaltiesCount = card.events.filter(
                  (ev) => !ev.is_waived && ev.points_delta < 0
                ).length;

                return (
                  <div key={card.member.id} className="transition-colors">
                    {/* Clickable Summary Row — Displays ONLY Role-Specialized Live KPIs */}
                    <button
                      type="button"
                      onClick={() => handleToggleMemberDrawer(card)}
                      className={`w-full text-right px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition cursor-pointer ${
                        isExpanded ? 'bg-[#FAF6EE]' : 'hover:bg-[#FAF6EE]/60'
                      }`}
                    >
                      {/* Identity, Role & Resolved KPI Profile */}
                      <div className="flex items-center gap-3 min-w-0 lg:w-[29%]">
                        <div
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center font-mono text-sm font-extrabold shrink-0 ${card.tierMeta.badgeClass}`}
                        >
                          {card.tier}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-extrabold text-[#2C221E] truncate">
                              {card.member.name}
                            </span>
                            {card.member.status === 'موقوف' && (
                              <span className="text-[10.5px] font-bold text-[#8E352B]">
                                (موقوف)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#7A634A] flex items-center gap-1.5 truncate">
                            <span className="font-semibold text-[#5C4736]">
                              {card.member.role}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#C26D4A] truncate">
                              {card.roleProfile.label_ar}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Polymorphic Live Role KPIs Strip (Never displays research tickets for non-researchers) */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#5C4736] font-mono tabular-nums lg:flex-1">
                        {card.roleKpis.map((kpi, idx) => (
                          <React.Fragment key={kpi.key}>
                            {idx > 0 && <span aria-hidden="true">·</span>}
                            <span className="whitespace-nowrap">
                              {kpi.short_label_ar}:{' '}
                              <strong
                                className={
                                  kpi.is_penalty
                                    ? kpi.value > 0
                                      ? 'text-[#8E352B]'
                                      : 'text-[#2C221E]'
                                    : kpi.progressPct >= 80
                                    ? 'text-[#C26D4A]'
                                    : 'text-[#2C221E]'
                                }
                              >
                                {formatKpiValueDisplay(kpi)}
                              </strong>
                            </span>
                          </React.Fragment>
                        ))}
                        {activePenaltiesCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#8E352B] font-semibold">
                              {activePenaltiesCount} مخالفة نشطة
                            </span>
                          </>
                        )}

                        {/* Compact 30-Day Discipline Heatmap Strip on Member Row */}
                        <div className="w-full pt-1.5 flex flex-wrap items-center gap-2">
                          <div
                            className="inline-flex items-center gap-[3px]"
                            aria-label={`شريط انضباط 30 يوماً للعضو ${card.member.name}`}
                          >
                            {card.disciplineHeatmap.days.map((day) => {
                              const sqColor =
                                day.state === 'GREEN' || day.state === 'WAIVED_GREEN'
                                  ? 'bg-[#5B8C6A]'
                                  : day.state === 'RED'
                                  ? 'bg-[#C85A44]'
                                  : day.state === 'IN_PROGRESS'
                                  ? 'bg-[#DFCBB8]'
                                  : 'bg-[#EFE8DC]';
                              const dayTitle =
                                day.state === 'RED' && day.red_reasons.length > 0
                                  ? `${day.date} — مخالفة: ${day.red_reasons.join(' | ')}`
                                  : day.state === 'WAIVED_GREEN'
                                  ? `${day.date} — إعفاء سيادي أخضر${day.waive_note ? `: ${day.waive_note}` : ''}`
                                  : day.state === 'GREEN'
                                  ? `${day.date} — يوم مكتمل ✓`
                                  : day.state === 'IN_PROGRESS'
                                  ? `${day.date} — قيد الإنجاز`
                                  : `${day.date} — بلا سجل بعد`;
                              return (
                                <span
                                  key={day.date}
                                  title={dayTitle}
                                  className={`w-[9px] h-[9px] rounded-[2px] inline-block ${sqColor}`}
                                />
                              );
                            })}
                          </div>
                          <span className="text-[10.5px] font-mono tabular-nums text-[#7A634A]">
                            انضباط:
                            <strong
                              className={`mr-1 ${
                                card.disciplineNetDelta > 0
                                  ? 'text-[#264E33]'
                                  : card.disciplineNetDelta < 0
                                  ? 'text-[#963624]'
                                  : 'text-[#5C4736]'
                              }`}
                            >
                              {card.disciplineNetDelta > 0
                                ? `+${card.disciplineNetDelta}`
                                : card.disciplineNetDelta}
                            </strong>
                            {card.disciplineHeatmap.unwaived_red_days > 0 && (
                              <span className="text-[#963624] mr-1.5">
                                ({card.disciplineHeatmap.unwaived_red_days} أحمر)
                              </span>
                            )}
                          </span>
                        </div>
                      </div>

                      {/* Score, Tier Label, Accounting Status & Chevron */}
                      <div className="flex items-center justify-between lg:justify-end gap-4 shrink-0">
                        <div className="text-left sm:text-right">
                          <div className="flex items-center gap-2 justify-end">
                            <span className="text-base font-extrabold font-mono tabular-nums text-[#2C221E]">
                              {card.score}
                              <span className="text-[11px] font-normal text-[#8A735E]">
                                /100
                              </span>
                            </span>
                            <span className="text-[11px] font-bold text-[#5C4736]">
                              {card.tierMeta.titleAr}
                            </span>
                          </div>
                          <div className="text-[10.5px] text-[#7A634A]">
                            {card.savedDecision?.posted_to_accounting ? (
                              <span className="text-[#2C221E] font-bold">
                                ✓ مرحّل للمحاسبة
                                {card.savedDecision.accounting_entry_id
                                  ? ` · #${card.savedDecision.accounting_entry_id}`
                                  : ''}
                              </span>
                            ) : card.savedDecision ? (
                              <span className="text-[#C26D4A] font-semibold">
                                قرار محفوظ بانتظار الترحيل
                              </span>
                            ) : (
                              <span>{card.tierMeta.recommendationAr}</span>
                            )}
                          </div>
                        </div>

                        <div className="w-8 h-8 rounded-lg bg-[#F3ECE1] text-[#5C4736] flex items-center justify-center shrink-0">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </div>
                      </div>
                    </button>

                    {/* =======================================================
                        EXPANDABLE POLYMORPHIC GOVERNANCE DRAWER
                       ======================================================= */}
                    {isExpanded && (
                      <div className="bg-[#FAF6EE]/80 border-t border-[#E5D9C8] px-4 sm:px-6 py-5 space-y-5">
                        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                          {/* SECTION 1: Polymorphic Role KPIs, Quick Sync & Audit Evidence (7 cols) */}
                          <div className="xl:col-span-7 bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-4 sm:p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFE7DA]">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <Scale className="w-4 h-4 text-[#C26D4A] shrink-0" />
                                  <h4 className="text-xs sm:text-sm font-extrabold text-[#2C221E]">
                                    1. مؤشرات الدور التخصصية وسجل الأدلة
                                  </h4>
                                </div>
                                <div className="text-[11px] text-[#7A634A] mt-0.5">
                                  قالب التقييم المفعّل:{' '}
                                  <span className="font-bold text-[#C26D4A]">
                                    {card.roleProfile.label_ar}
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleRoleMetricsEditor(card)
                                  }
                                  className={`h-8 px-3 rounded-lg border text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                                    openRoleMetricsMemberId === card.member.id
                                      ? 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E]'
                                      : 'bg-[#FAF6EE] hover:bg-[#F3ECE1] border-[#D8C7B2] text-[#2C221E]'
                                  }`}
                                >
                                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#C26D4A]" />
                                  <span>تحديث مؤشرات الدور</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenRoleMetricsMemberId(null);
                                    setOpenEventFormMemberId((cur) =>
                                      cur === card.member.id
                                        ? null
                                        : card.member.id
                                    );
                                  }}
                                  className={`h-8 px-3 rounded-lg border text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                                    openEventFormMemberId === card.member.id
                                      ? 'bg-[#C26D4A] text-[#FAF6EE] border-[#C26D4A]'
                                      : 'bg-[#FAF6EE] hover:bg-[#F3ECE1] border-[#D8C7B2] text-[#2C221E]'
                                  }`}
                                >
                                  <Plus
                                    className={`w-3.5 h-3.5 ${
                                      openEventFormMemberId === card.member.id
                                        ? 'text-[#FAF6EE]'
                                        : 'text-[#C26D4A]'
                                    }`}
                                  />
                                  <span>تسجيل نقاط مكافأة / مخالفة إدارية</span>
                                </button>
                              </div>
                            </div>

                            {/* Transparent Score Breakdown Row (5 Boxes incl. 30-Day Discipline Delta) */}
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                              <div className="rounded-xl bg-[#FAF6EE] border border-[#EFE7DA] p-2.5">
                                <div className="text-[10.5px] text-[#7A634A]">
                                  الرصيد الأساسي
                                </div>
                                <div className="text-sm font-extrabold font-mono tabular-nums text-[#2C221E] mt-0.5">
                                  {card.baseScore}
                                </div>
                              </div>
                              <div className="rounded-xl bg-[#FAF0E8] border border-[#C26D4A]/25 p-2.5">
                                <div className="text-[10.5px] text-[#A85332]">
                                  نقاط الدور والمكافآت
                                </div>
                                <div className="text-sm font-extrabold font-mono tabular-nums text-[#A85332] mt-0.5">
                                  +
                                  {card.roleKpiBonusPoints +
                                    card.serverBonusPoints}
                                </div>
                              </div>
                              <div
                                className={`rounded-xl border p-2.5 ${
                                  card.disciplineNetDelta > 0
                                    ? 'bg-[#EDF5F0] border-[#C5DEC9]'
                                    : card.disciplineNetDelta < 0
                                    ? 'bg-[#FCEEEB] border-[#EABCB2]'
                                    : 'bg-[#FAF6EE] border-[#EFE7DA]'
                                }`}
                              >
                                <div className="text-[10.5px] text-[#5C4736]">
                                  انضباط الـ 30 يوماً
                                </div>
                                <div
                                  className={`text-sm font-extrabold font-mono tabular-nums mt-0.5 ${
                                    card.disciplineNetDelta > 0
                                      ? 'text-[#264E33]'
                                      : card.disciplineNetDelta < 0
                                      ? 'text-[#963624]'
                                      : 'text-[#5C4736]'
                                  }`}
                                >
                                  {card.disciplineNetDelta > 0
                                    ? `+${card.disciplineNetDelta}`
                                    : card.disciplineNetDelta}
                                </div>
                              </div>
                              <div className="rounded-xl bg-[#FCEEEB]/70 border border-[#B65347]/25 p-2.5">
                                <div className="text-[10.5px] text-[#8E352B]">
                                  المخالفات غير المعفاة
                                </div>
                                <div className="text-sm font-extrabold font-mono tabular-nums text-[#8E352B] mt-0.5">
                                  {card.roleKpiPenaltyPoints +
                                    card.serverPenaltyPoints}
                                </div>
                              </div>
                              <div className="rounded-xl bg-[#2C221E] border border-[#2C221E] p-2.5 col-span-2 sm:col-span-1">
                                <div className="text-[10.5px] text-[#E5D9C8]">
                                  النتيجة والتصنيف
                                </div>
                                <div className="text-sm font-extrabold font-mono tabular-nums text-[#FAF6EE] mt-0.5">
                                  {card.score}/100 ({card.tier})
                                </div>
                              </div>
                            </div>

                            {/* Interactive 30-Day Discipline Heatmap & Sovereign Red-Day Waiver */}
                            <div className="rounded-xl bg-[#FCF9F4] border border-[#E5D9C8] p-3.5 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <div className="text-xs font-extrabold text-[#2C221E]">
                                    خريطة انضباط الـ 30 يوماً ({periodRange.period_month})
                                  </div>
                                  <div className="text-[11px] text-[#7A634A] font-mono tabular-nums mt-0.5">
                                    أيام خضراء: {card.disciplineHeatmap.green_days} · سلسلة متواصلة: {card.disciplineHeatmap.best_green_streak} يوم (+{card.disciplineStreakBonus}) · أيام حمراء غير معفاة: {card.disciplineHeatmap.unwaived_red_days} ({card.disciplineRedPenalty})
                                  </div>
                                </div>

                                {/* Compact Legend */}
                                <div className="flex flex-wrap items-center gap-2.5 text-[10.5px] text-[#6B5A4E]">
                                  <span className="inline-flex items-center gap-1">
                                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#5B8C6A]" />
                                    مكتمل / معفى
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#DFCBB8]" />
                                    قيد الإنجاز
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#C85A44]" />
                                    مخالفة (انقر للإعفاء)
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#EFE8DC]" />
                                    بلا سجل
                                  </span>
                                </div>
                              </div>

                              {/* 30/31 Day Interactive Grid */}
                              <div className="flex flex-wrap items-center gap-1.5">
                                {card.disciplineHeatmap.days.map((day) => {
                                  const isRed = day.state === 'RED';
                                  const isSelectedRed =
                                    selectedRedDay?.memberId === card.member.id &&
                                    selectedRedDay?.day.date === day.date;
                                  const cellColor =
                                    day.state === 'GREEN' || day.state === 'WAIVED_GREEN'
                                      ? 'bg-[#5B8C6A] text-[#FAF6EE]'
                                      : isRed
                                      ? 'bg-[#C85A44] text-[#FAF6EE] hover:bg-[#A6422F] cursor-pointer'
                                      : day.state === 'IN_PROGRESS'
                                      ? 'bg-[#DFCBB8] text-[#4A392C]'
                                      : 'bg-[#EFE8DC] text-[#8A735E]';

                                  return (
                                    <button
                                      key={day.date}
                                      type="button"
                                      onMouseEnter={() =>
                                        setHoveredHeatmapDay({
                                          memberId: card.member.id,
                                          day,
                                        })
                                      }
                                      onMouseLeave={() =>
                                        setHoveredHeatmapDay((cur) =>
                                          cur?.memberId === card.member.id &&
                                          cur?.day.date === day.date
                                            ? null
                                            : cur
                                        )
                                      }
                                      onClick={() => {
                                        if (!isRed) return;
                                        setSelectedRedDay((cur) =>
                                          cur?.memberId === card.member.id &&
                                          cur?.day.date === day.date
                                            ? null
                                            : { memberId: card.member.id, day }
                                        );
                                        setWaiveRedDayNote('');
                                      }}
                                      aria-label={`يوم ${day.day_num} (${day.date})`}
                                      className={`w-6 h-6 rounded-[5px] text-[10px] font-mono font-bold tabular-nums flex items-center justify-center transition ${cellColor} ${
                                        isSelectedRed
                                          ? 'ring-2 ring-[#2C221E] ring-offset-1'
                                          : ''
                                      } ${!isRed ? 'cursor-default' : ''}`}
                                    >
                                      {day.day_num}
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Hover Tooltip Bar (Immediate Date & Auto Red Reasons Readout) */}
                              {hoveredHeatmapDay?.memberId === card.member.id && (
                                <div
                                  className={`rounded-lg border px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 ${
                                    hoveredHeatmapDay.day.state === 'RED'
                                      ? 'bg-[#FCEEEB] border-[#EABCB2] text-[#963624]'
                                      : hoveredHeatmapDay.day.state === 'GREEN' ||
                                        hoveredHeatmapDay.day.state === 'WAIVED_GREEN'
                                      ? 'bg-[#EDF5F0] border-[#C5DEC9] text-[#264E33]'
                                      : 'bg-[#FAF6EE] border-[#E2D5C3] text-[#5C4736]'
                                  }`}
                                >
                                  <div className="font-mono font-bold tabular-nums">
                                    {hoveredHeatmapDay.day.date}
                                  </div>
                                  <div className="flex-1 text-right">
                                    {hoveredHeatmapDay.day.state === 'RED' ? (
                                      <span>
                                        مخالفة آلية مسجلة:{' '}
                                        <strong>
                                          {hoveredHeatmapDay.day.red_reasons.length > 0
                                            ? hoveredHeatmapDay.day.red_reasons.join(' · ')
                                            : 'تأخر إغلاق مهام اليوم'}
                                        </strong>{' '}
                                        (انقر على المربع الأحمر للإعفاء السيادي)
                                      </span>
                                    ) : hoveredHeatmapDay.day.state === 'WAIVED_GREEN' ? (
                                      <span>
                                        إعفاء سيادي معتمد ✓
                                        {hoveredHeatmapDay.day.waive_note
                                          ? ` — ${hoveredHeatmapDay.day.waive_note}`
                                          : ''}
                                      </span>
                                    ) : hoveredHeatmapDay.day.state === 'GREEN' ? (
                                      <span>يوم مكتمل 100% وفق قواعد البيانات الحية ✓</span>
                                    ) : hoveredHeatmapDay.day.state === 'IN_PROGRESS' ? (
                                      <span>يوم قيد الإنجاز ضمن المهلة النظامية</span>
                                    ) : (
                                      <span>لا يوجد سجل تشغيلي لهذا اليوم بعد</span>
                                    )}
                                  </div>
                                </div>
                              )}

                              {/* Sovereign Red-Day Waiver Inline Form (GM & Maestro) */}
                              {selectedRedDay?.memberId === card.member.id && (
                                <div className="rounded-xl bg-[#FCEEEB] border border-[#EABCB2] p-3.5 space-y-2.5">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="space-y-0.5">
                                      <div className="text-xs font-extrabold text-[#963624]">
                                        إعفاء سيادي لهذا اليوم — {selectedRedDay.day.date}
                                      </div>
                                      <div className="text-[11px] text-[#7A3526]">
                                        الأسباب الآلية المسجلة:{' '}
                                        {selectedRedDay.day.red_reasons.length > 0
                                          ? selectedRedDay.day.red_reasons.join(' · ')
                                          : 'عدم اكتمال أحد معايير الانضباط اليومية'}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedRedDay(null);
                                        setWaiveRedDayNote('');
                                      }}
                                      aria-label="إغلاق نموذج الإعفاء"
                                      className="text-[#963624] hover:text-[#2C221E] cursor-pointer"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>

                                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                    <input
                                      type="text"
                                      value={waiveRedDayNote}
                                      onChange={(e) => setWaiveRedDayNote(e.target.value)}
                                      placeholder="اكتب ملاحظة الإعفاء السيادي (مثال: إجازة رسمية معتمدة أو عطل تقني خارجي)..."
                                      className="flex-1 h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#DFB9AF] focus:border-[#C26D4A] focus:outline-none text-xs text-[#2C221E]"
                                    />
                                    <button
                                      type="button"
                                      disabled={isWaivingRedDay}
                                      onClick={() =>
                                        void handleConfirmWaiveRedDay(
                                          card,
                                          selectedRedDay.day
                                        )
                                      }
                                      className="h-9 px-4 rounded-lg bg-[#2C221E] hover:bg-[#3F312B] text-[#FAF6EE] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                                    >
                                      {isWaivingRedDay && (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      )}
                                      <ShieldCheck className="w-3.5 h-3.5 text-[#C26D4A]" />
                                      <span>إعفاء سيادي لهذا اليوم</span>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* 4 Role-Specialized Live KPI Cards */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {card.roleKpis.map((kpi) => {
                                const isAlertPenalty =
                                  kpi.is_penalty && kpi.value > 0;
                                return (
                                  <div
                                    key={kpi.key}
                                    className="rounded-xl bg-[#FAF6EE]/80 border border-[#E5D9C8] p-3 space-y-2"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="text-[11.5px] font-bold text-[#2C221E] leading-snug">
                                          {kpi.label_ar}
                                        </div>
                                        <div className="text-[10.5px] text-[#7A634A] font-mono tabular-nums mt-0.5">
                                          {kpi.is_penalty
                                            ? 'الهدف الشهري: 0'
                                            : `الهدف: ${kpi.target.toLocaleString('en-US')}${kpi.unit === '%' ? '%' : kpi.unit ? ` ${kpi.unit}` : ''}`}
                                          {kpi.isManualOverride
                                            ? ' · محدّث يدوياً'
                                            : ''}
                                        </div>
                                      </div>
                                      <div className="text-left shrink-0">
                                        <div
                                          className={`text-base font-extrabold font-mono tabular-nums ${
                                            isAlertPenalty
                                              ? 'text-[#8E352B]'
                                              : 'text-[#2C221E]'
                                          }`}
                                        >
                                          {formatKpiValueDisplay(kpi)}
                                        </div>
                                        <div
                                          className={`text-[10.5px] font-mono font-bold tabular-nums ${
                                            kpi.pointsDelta < 0
                                              ? 'text-[#8E352B]'
                                              : kpi.pointsDelta > 0
                                              ? 'text-[#C26D4A]'
                                              : 'text-[#8A735E]'
                                          }`}
                                        >
                                          {kpi.pointsDelta > 0 ? '+' : ''}
                                          {kpi.pointsDelta} نقطة
                                        </div>
                                      </div>
                                    </div>

                                    <div className="h-1.5 rounded-full bg-[#EAE0D0] overflow-hidden">
                                      <div
                                        className={`h-full rounded-full transition-all ${
                                          isAlertPenalty
                                            ? 'bg-[#8E352B]'
                                            : 'bg-[#C26D4A]'
                                        }`}
                                        style={{
                                          width: `${Math.min(
                                            100,
                                            Math.max(0, kpi.progressPct)
                                          )}%`,
                                        }}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Verified External Reference URL / Evidence Note (e.g. CMS external syndications) */}
                            {(card.roleReferenceUrl || card.roleEvidenceNote) && (
                              <div className="rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] px-3.5 py-2.5 text-[11.5px] text-[#5C4736] flex flex-wrap items-center justify-between gap-2">
                                <div className="space-y-0.5 min-w-0">
                                  {card.roleEvidenceNote && (
                                    <div>
                                      <span className="font-bold text-[#2C221E]">
                                        ملاحظة التحقق:{' '}
                                      </span>
                                      <span>{card.roleEvidenceNote}</span>
                                    </div>
                                  )}
                                  {card.roleReferenceUrl && (
                                    <a
                                      href={card.roleReferenceUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[#C26D4A] hover:text-[#9E4E2E] font-semibold underline underline-offset-2"
                                    >
                                      <ExternalLink className="w-3 h-3 shrink-0" />
                                      <span className="truncate max-w-sm" dir="ltr">
                                        {card.roleReferenceUrl}
                                      </span>
                                    </a>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Inline Quick Role Metrics Sync Editor (`save-role-metrics`) */}
                            {openRoleMetricsMemberId === card.member.id && (
                              <form
                                onSubmit={(e) =>
                                  void handleSaveRoleMetrics(card, e)
                                }
                                className="rounded-xl bg-[#FAF6EE] border border-[#C26D4A]/40 p-4 space-y-3.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <div className="text-xs font-extrabold text-[#2C221E]">
                                      تحديث ومزامنة مؤشرات دور «
                                      {card.roleProfile.label_ar}»
                                    </div>
                                    <div className="text-[11px] text-[#7A634A] mt-0.5">
                                      يمكنك تأكيد أو تحديث الأرقام التكميلية
                                      الميدانية لدورة {periodRange.period_month}{' '}
                                      وسيُعاد احتساب الـ Score والتصنيف فوراً.
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenRoleMetricsMemberId(null)
                                    }
                                    aria-label="إغلاق محرر المؤشرات"
                                    className="text-[#7A634A] hover:text-[#2C221E] cursor-pointer"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  {card.roleKpis.map((kpi) => (
                                    <div key={kpi.key} className="space-y-1">
                                      <label className="block text-[11px] font-bold text-[#2C221E]">
                                        {kpi.label_ar}
                                        {kpi.unit ? (
                                          <span className="font-normal text-[#7A634A]">
                                            {' '}
                                            ({kpi.unit})
                                          </span>
                                        ) : null}
                                      </label>
                                      <input
                                        type="number"
                                        min={0}
                                        max={kpi.unit === '%' ? 100 : 10000000}
                                        step="any"
                                        value={
                                          roleMetricsEditor.values[kpi.key] ??
                                          String(kpi.value)
                                        }
                                        onChange={(e) =>
                                          setRoleMetricsEditor((prev) => ({
                                            ...prev,
                                            values: {
                                              ...prev.values,
                                              [kpi.key]: e.target.value,
                                            },
                                          }))
                                        }
                                        className="w-full h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#D8C7B2] focus:border-[#C26D4A] focus:outline-none text-xs font-mono tabular-nums text-[#2C221E]"
                                      />
                                      <div className="text-[10px] text-[#8A735E] font-mono tabular-nums">
                                        القراءة الحية التلقائية:{' '}
                                        {kpi.autoValue.toLocaleString('en-US')}
                                        {kpi.unit === '%' ? '%' : ''} · الهدف:{' '}
                                        {kpi.target}
                                      </div>
                                    </div>
                                  ))}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div className="space-y-1">
                                    <label className="block text-[11px] font-semibold text-[#5C4736]">
                                      {card.roleProfileKey === 'CMS_EDITORIAL'
                                        ? 'رابط الإثبات / إعادة النشر في منصة كبرى (اختياري)'
                                        : 'رابط مرجعي للتوثيق (اختياري)'}
                                    </label>
                                    <input
                                      type="url"
                                      dir="ltr"
                                      placeholder="https://..."
                                      value={roleMetricsEditor.reference_url}
                                      onChange={(e) =>
                                        setRoleMetricsEditor((prev) => ({
                                          ...prev,
                                          reference_url: e.target.value,
                                        }))
                                      }
                                      className="w-full h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#D8C7B2] focus:border-[#C26D4A] focus:outline-none text-xs font-mono text-[#2C221E]"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <label className="block text-[11px] font-semibold text-[#5C4736]">
                                      ملاحظة توثيقية موجزة (اختياري)
                                    </label>
                                    <input
                                      type="text"
                                      placeholder="مثال: تأكيد إعادة نشر مقالين واستكمال مراجعة الطبعات"
                                      value={roleMetricsEditor.evidence_note}
                                      onChange={(e) =>
                                        setRoleMetricsEditor((prev) => ({
                                          ...prev,
                                          evidence_note: e.target.value,
                                        }))
                                      }
                                      className="w-full h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#D8C7B2] focus:border-[#C26D4A] focus:outline-none text-xs text-[#2C221E]"
                                    />
                                  </div>
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenRoleMetricsMemberId(null)
                                    }
                                    className="h-8 px-3 rounded-lg text-xs font-semibold text-[#5C4736] hover:text-[#2C221E] cursor-pointer"
                                  >
                                    إلغاء
                                  </button>
                                  <button
                                    type="submit"
                                    disabled={isSavingRoleMetrics}
                                    className="h-8 px-4 rounded-lg bg-[#C26D4A] hover:bg-[#AD5D3C] text-[#FAF6EE] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                  >
                                    {isSavingRoleMetrics && (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    )}
                                    <span>حفظ ومزامنة المؤشرات</span>
                                  </button>
                                </div>
                              </form>
                            )}

                            {/* Inline Log New Bonus / Penalty Event Form with Role-Aware Quick Presets */}
                            {openEventFormMemberId === card.member.id && (
                              <form
                                onSubmit={(e) =>
                                  void handleSubmitAuditEvent(card, e)
                                }
                                className="rounded-xl bg-[#FAF6EE] border border-[#D8C7B2] p-3.5 space-y-3"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-extrabold text-[#2C221E]">
                                    توثيق حدث تقييم جديد لدورة{' '}
                                    {periodRange.period_month}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenEventFormMemberId(null)
                                    }
                                    aria-label="إغلاق نموذج الحدث"
                                    className="text-[#7A634A] hover:text-[#2C221E] cursor-pointer"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>

                                {/* Role-Aware Quick Presets */}
                                {card.roleProfile.presets.length > 0 && (
                                  <div className="space-y-1.5">
                                    <div className="text-[11px] font-bold text-[#5C4736]">
                                      اختصارات سريعة مخصصة لدور «
                                      {card.roleProfile.label_ar}»:
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                      {card.roleProfile.presets.map(
                                        (preset, pIdx) => {
                                          const isBonus =
                                            preset.direction === 'BONUS';
                                          return (
                                            <button
                                              key={`${card.roleProfileKey}_preset_${pIdx}`}
                                              type="button"
                                              onClick={() =>
                                                handleApplyRolePreset(preset)
                                              }
                                              className={`text-right px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                                                isBonus
                                                  ? 'bg-[#FFFFFF] hover:bg-[#FAF0E8] border-[#D8C7B2] hover:border-[#C26D4A] text-[#2C221E]'
                                                  : 'bg-[#FDF5F3] hover:bg-[#FCE8E3] border-[#D9B8B2] text-[#8E352B]'
                                              }`}
                                            >
                                              <span
                                                dir="ltr"
                                                className={`font-mono font-extrabold ml-1.5 ${
                                                  isBonus
                                                    ? 'text-[#C26D4A]'
                                                    : 'text-[#8E352B]'
                                                }`}
                                              >
                                                {isBonus ? '+' : '-'}
                                                {preset.score_delta}
                                              </span>
                                              <span>{preset.reason_ar}</span>
                                            </button>
                                          );
                                        }
                                      )}
                                    </div>
                                  </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                  <div className="space-y-1">
                                    <label className="block text-[11px] font-semibold text-[#5C4736]">
                                      نوع الحدث
                                    </label>
                                    <select
                                      value={newEventForm.event_type}
                                      onChange={(e) =>
                                        setNewEventForm((p) => ({
                                          ...p,
                                          event_type: e.target.value as
                                            | 'BONUS'
                                            | 'PENALTY',
                                        }))
                                      }
                                      className="w-full h-9 px-2.5 rounded-lg bg-[#FFFFFF] border border-[#D8C7B2] text-xs font-semibold text-[#2C221E]"
                                    >
                                      <option value="BONUS">
                                        مكافأة جودة / تميّز (+)
                                      </option>
                                      <option value="PENALTY">
                                        مخالفة تأخير / خطأ (−)
                                      </option>
                                    </select>
                                  </div>

                                  <div className="space-y-1">
                                    <label className="block text-[11px] font-semibold text-[#5C4736]">
                                      عدد النقاط
                                    </label>
                                    <input
                                      type="number"
                                      min={1}
                                      max={50}
                                      required
                                      value={newEventForm.points_delta}
                                      onChange={(e) =>
                                        setNewEventForm((p) => ({
                                          ...p,
                                          points_delta: e.target.value,
                                        }))
                                      }
                                      className="w-full h-9 px-2.5 rounded-lg bg-[#FFFFFF] border border-[#D8C7B2] text-xs font-mono text-[#2C221E]"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <label className="block text-[11px] font-semibold text-[#5C4736]">
                                      رمز المرجع (اختياري)
                                    </label>
                                    <input
                                      type="text"
                                      dir="ltr"
                                      placeholder="REF-104 / DOC-12"
                                      value={newEventForm.reference_code}
                                      onChange={(e) =>
                                        setNewEventForm((p) => ({
                                          ...p,
                                          reference_code: e.target.value,
                                        }))
                                      }
                                      className="w-full h-9 px-2.5 rounded-lg bg-[#FFFFFF] border border-[#D8C7B2] text-xs font-mono text-[#2C221E]"
                                    />
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <label className="block text-[11px] font-semibold text-[#5C4736]">
                                    السبب والمبرر التوثيقي
                                  </label>
                                  <input
                                    type="text"
                                    required
                                    placeholder="اختر اختصاراً من الأعلى أو اكتب سبباً مخصصاً..."
                                    value={newEventForm.reason}
                                    onChange={(e) =>
                                      setNewEventForm((p) => ({
                                        ...p,
                                        reason: e.target.value,
                                      }))
                                    }
                                    className="w-full h-9 px-3 rounded-lg bg-[#FFFFFF] border border-[#D8C7B2] text-xs text-[#2C221E]"
                                  />
                                </div>

                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenEventFormMemberId(null)
                                    }
                                    className="h-8 px-3 rounded-lg text-xs font-semibold text-[#5C4736] hover:text-[#2C221E] cursor-pointer"
                                  >
                                    إلغاء
                                  </button>
                                  <button
                                    type="submit"
                                    disabled={isSubmittingEvent}
                                    className="h-8 px-4 rounded-lg bg-[#C26D4A] hover:bg-[#AD5D3C] text-[#FAF6EE] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                  >
                                    {isSubmittingEvent && (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    )}
                                    <span>حفظ وتحديث النقاط</span>
                                  </button>
                                </div>
                              </form>
                            )}

                            {/* Recorded Server Audit Events List */}
                            <div className="space-y-2">
                              <div className="text-[11px] font-bold text-[#7A634A]">
                                سجل الأحداث والمخالفات المسجلة (
                                {card.events.length})
                              </div>

                              {card.events.length === 0 ? (
                                <div className="text-xs text-[#8A735E] py-4 text-center rounded-xl bg-[#FAF6EE]/50 border border-dashed border-[#E5D9C8]">
                                  لا توجد أحداث إضافية أو مخالفات مسجلة لهذا
                                  العضو في دورة {periodRange.period_month}.
                                </div>
                              ) : (
                                <div className="divide-y divide-[#EFE7DA] rounded-xl border border-[#EFE7DA] overflow-hidden">
                                  {card.events.map((ev) => {
                                    const isPenalty = ev.points_delta < 0;
                                    const isWaivingThis =
                                      waivingEventId === ev.event_id;
                                    return (
                                      <div
                                        key={ev.event_id}
                                        className="px-3.5 py-2.5 bg-[#FFFFFF] space-y-2"
                                      >
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                          <div className="space-y-0.5 min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                              <span
                                                className={`font-mono font-extrabold tabular-nums ${
                                                  ev.is_waived
                                                    ? 'line-through text-[#8A735E]'
                                                    : isPenalty
                                                    ? 'text-[#8E352B]'
                                                    : 'text-[#C26D4A]'
                                                }`}
                                              >
                                                {ev.points_delta > 0 ? '+' : ''}
                                                {ev.points_delta}
                                              </span>
                                              <span className="font-bold text-[#2C221E]">
                                                {formatEventTypeAr(
                                                  ev.event_type,
                                                  ev.points_delta
                                                )}
                                              </span>
                                              {ev.reference_code && (
                                                <span
                                                  dir="ltr"
                                                  className="font-mono text-[11px] text-[#7A634A]"
                                                >
                                                  ({ev.reference_code})
                                                </span>
                                              )}
                                              {ev.is_waived && (
                                                <span className="text-[11px] font-bold text-[#5C4736]">
                                                  · معفى سيادياً
                                                </span>
                                              )}
                                            </div>
                                            <p className="text-[11.5px] text-[#5C4736]">
                                              {ev.reason || 'بدون ملاحظة إضافية'}
                                            </p>
                                            {ev.is_waived && ev.waive_reason && (
                                              <p className="text-[11px] text-[#7A634A]">
                                                سبب الإعفاء: {ev.waive_reason}
                                                {ev.waived_by
                                                  ? ` (${ev.waived_by})`
                                                  : ''}
                                              </p>
                                            )}
                                          </div>

                                          {isPenalty && !ev.is_waived && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setWaivingEventId(
                                                  isWaivingThis
                                                    ? null
                                                    : ev.event_id
                                                );
                                                setWaiveReasonInput('');
                                              }}
                                              className="h-7 px-2.5 rounded-lg bg-[#FAF6EE] hover:bg-[#F3ECE1] border border-[#D8C7B2] text-[11px] font-bold text-[#2C221E] inline-flex items-center gap-1 cursor-pointer shrink-0"
                                            >
                                              <Undo2 className="w-3 h-3 text-[#C26D4A]" />
                                              <span>إعفاء سيادي</span>
                                            </button>
                                          )}
                                        </div>

                                        {isWaivingThis && (
                                          <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-[#EFE7DA]">
                                            <input
                                              type="text"
                                              value={waiveReasonInput}
                                              onChange={(e) =>
                                                setWaiveReasonInput(
                                                  e.target.value
                                                )
                                              }
                                              placeholder="اكتب سبب الإعفاء السيادي لإعادة احتساب النقاط..."
                                              className="flex-1 min-w-[200px] h-8 px-2.5 rounded-lg bg-[#FAF6EE] border border-[#D8C7B2] text-xs text-[#2C221E]"
                                            />
                                            <button
                                              type="button"
                                              disabled={isSubmittingWaive}
                                              onClick={() =>
                                                void handleConfirmWaivePenalty(
                                                  ev
                                                )
                                              }
                                              className="h-8 px-3 rounded-lg bg-[#2C221E] hover:bg-[#3E2B1C] text-[#FAF6EE] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                            >
                                              {isSubmittingWaive && (
                                                <Loader2 className="w-3 h-3 animate-spin" />
                                              )}
                                              <span>تأكيد الإعفاء</span>
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* SECTION 2 & 3: Sovereign Financial Decision Box & Posting Actions (5 cols) */}
                          <div className="xl:col-span-5 bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-4 sm:p-5 flex flex-col justify-between gap-4">
                            <div className="space-y-4">
                              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFE7DA]">
                                <div className="flex items-center gap-2">
                                  <Award className="w-4 h-4 text-[#C26D4A]" />
                                  <h4 className="text-xs sm:text-sm font-extrabold text-[#2C221E]">
                                    2. القرار المالي السيادي للمدير العام
                                  </h4>
                                </div>
                                {card.savedDecision?.posted_to_accounting && (
                                  <span className="text-[11px] font-bold text-[#2C221E] font-mono">
                                    ✓ مرحّل للمحاسبة
                                    {card.savedDecision.accounting_entry_id
                                      ? ` #${card.savedDecision.accounting_entry_id}`
                                      : ''}
                                  </span>
                                )}
                              </div>

                              {/* Decision Type Segmented Buttons (Calm Warm Palette) */}
                              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F3ECE1] border border-[#E5D9C8]">
                                {(
                                  [
                                    {
                                      id: 'BONUS',
                                      label: 'مكافأة أداء',
                                    },
                                    {
                                      id: 'STANDARD',
                                      label: 'اعتماد قياسي',
                                    },
                                    {
                                      id: 'DEDUCTION',
                                      label: 'خصم إداري',
                                    },
                                  ] as const
                                ).map((opt) => {
                                  const active = form.decision_type === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() =>
                                        updateDecisionForm(card, {
                                          decision_type: opt.id,
                                          ...(opt.id === 'STANDARD'
                                            ? { adjustment_amount: '' }
                                            : {}),
                                        })
                                      }
                                      className={`h-8 rounded-lg text-[11.5px] font-bold transition cursor-pointer ${
                                        active
                                          ? opt.id === 'BONUS'
                                            ? 'bg-[#C26D4A] text-[#FAF6EE]'
                                            : opt.id === 'DEDUCTION'
                                            ? 'bg-[#8E352B] text-[#FAF6EE]'
                                            : 'bg-[#2C221E] text-[#FAF6EE]'
                                          : 'text-[#5C4736] hover:bg-[#FAF6EE]'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Base Salary & Adjustment Amount */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                  <label className="block text-[11px] font-semibold text-[#5C4736]">
                                    الراتب الأساسي للشهر (اختياري)
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    placeholder="0.00"
                                    value={form.base_salary}
                                    onChange={(e) =>
                                      updateDecisionForm(card, {
                                        base_salary: e.target.value,
                                      })
                                    }
                                    className="w-full h-9 px-3 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs font-mono tabular-nums text-[#2C221E]"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="block text-[11px] font-semibold text-[#5C4736]">
                                    {form.decision_type === 'BONUS'
                                      ? 'مبلغ المكافأة (+)'
                                      : form.decision_type === 'DEDUCTION'
                                      ? 'مبلغ الخصم (−)'
                                      : 'مبلغ التعديل'}
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    disabled={form.decision_type === 'STANDARD'}
                                    placeholder="0.00"
                                    value={form.adjustment_amount}
                                    onChange={(e) =>
                                      updateDecisionForm(card, {
                                        adjustment_amount: e.target.value,
                                      })
                                    }
                                    className="w-full h-9 px-3 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs font-mono tabular-nums text-[#2C221E] disabled:opacity-50"
                                  />
                                </div>
                              </div>

                              {/* Currency & Payment Status */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                  <label className="block text-[11px] font-semibold text-[#5C4736]">
                                    العملة
                                  </label>
                                  <select
                                    value={form.currency}
                                    onChange={(e) =>
                                      updateDecisionForm(card, {
                                        currency: e.target
                                          .value as ExecutiveCurrency,
                                      })
                                    }
                                    className="w-full h-9 px-3 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs font-mono font-bold text-[#2C221E]"
                                  >
                                    <option value="EUR">EUR (€)</option>
                                    <option value="USD">USD ($)</option>
                                    <option value="GBP">GBP (£)</option>
                                    <option value="EGP">EGP</option>
                                  </select>
                                </div>

                                <div className="space-y-1">
                                  <label className="block text-[11px] font-semibold text-[#5C4736]">
                                    حالة السداد
                                  </label>
                                  <select
                                    value={form.payment_status}
                                    onChange={(e) =>
                                      updateDecisionForm(card, {
                                        payment_status: e.target
                                          .value as ExecutivePaymentStatus,
                                      })
                                    }
                                    className="w-full h-9 px-3 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs font-semibold text-[#2C221E]"
                                  >
                                    <option value="UNPAID">
                                      مستحق للصرف (Unpaid)
                                    </option>
                                    <option value="PAID">
                                      تم الصرف (Paid)
                                    </option>
                                  </select>
                                </div>
                              </div>

                              {/* GM Note + Auto-Attached Specialized KPIs Summary Preview */}
                              <div className="space-y-1.5">
                                <label className="block text-[11px] font-semibold text-[#5C4736]">
                                  ملاحظة المدير العام
                                </label>
                                <textarea
                                  rows={2}
                                  value={form.gm_note}
                                  onChange={(e) =>
                                    updateDecisionForm(card, {
                                      gm_note: e.target.value,
                                    })
                                  }
                                  placeholder="ملاحظة تنفيذية تُرفق في كشف التقييم وقيد المحاسبة..."
                                  className="w-full px-3 py-2 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs text-[#2C221E] resize-none"
                                />
                                <div className="text-[10.5px] text-[#7A634A] leading-relaxed font-mono">
                                  <span className="font-sans font-semibold text-[#5C4736]">
                                    ملخص المؤشرات المرفق بالتقرير والمحاسبة:{' '}
                                  </span>
                                  {card.roleMetricsSummary}
                                </div>
                              </div>

                              {/* Net Payout Display */}
                              <div className="rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] px-4 py-3 flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#5C4736]">
                                  صافي الاستحقاق المحسوب
                                </span>
                                <span
                                  dir="ltr"
                                  className="text-lg font-extrabold font-mono tabular-nums text-[#2C221E]"
                                >
                                  {formatCurrencyCompact(
                                    computedNet,
                                    form.currency
                                  )}
                                </span>
                              </div>
                            </div>

                            {/* SECTION 3: Save & Post to Accounting Buttons */}
                            <div className="pt-3 border-t border-[#EFE7DA] flex flex-wrap items-center gap-2.5">
                              <button
                                type="button"
                                disabled={
                                  savingDecisionMemberId === card.member.id ||
                                  postingAccountingMemberId === card.member.id
                                }
                                onClick={() => void handleSaveDecision(card)}
                                className="h-10 px-4 rounded-xl bg-[#FAF6EE] hover:bg-[#F3ECE1] border border-[#D8C7B2] text-xs font-bold text-[#2C221E] inline-flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60"
                              >
                                {savingDecisionMemberId === card.member.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <ShieldCheck className="w-3.5 h-3.5 text-[#5C4736]" />
                                )}
                                <span>حفظ التقييم</span>
                              </button>

                              <button
                                type="button"
                                disabled={
                                  postingAccountingMemberId ===
                                    card.member.id ||
                                  savingDecisionMemberId === card.member.id
                                }
                                onClick={() =>
                                  void handlePostDecisionToAccounting(card)
                                }
                                className="flex-1 h-10 px-4 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3C] text-[#FAF6EE] text-xs font-bold inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer transition whitespace-nowrap disabled:opacity-60"
                              >
                                {postingAccountingMemberId ===
                                card.member.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Send className="w-3.5 h-3.5" />
                                )}
                                <span>اعتماد وترحيل لسجل المحاسبة</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: جودة شجرة آدم ومصنع التفريغ
         ===================================================================== */}
      {activeTab === 'scientific_factory' && (
        <div className="space-y-5">
          {/* Mining Queue & Review Funnel (2 clean panels side-by-side) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Panel A: Harvest Mine Books Queue */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFE7DA]">
                <div>
                  <h3 className="text-sm font-extrabold text-[#3E2B1C]">
                    طابور كتب منجم التفريغ الآلي
                  </h3>
                  <p className="text-[11px] text-[#7A634A] mt-0.5">
                    إحصائيات المسح النصي والتوجيه السيادي للكتب المرجعية
                  </p>
                </div>
                <BookOpen className="w-4 h-4 text-[#C26D4A] shrink-0" />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-[#FAF6EE] border border-[#EFE7DA] p-3.5">
                  <div className="text-[11px] text-[#6B5744]">إجمالي الكتب</div>
                  <div className="text-xl font-extrabold font-mono tabular-nums text-[#3E2B1C] mt-1">
                    {scientificFactory.books_total.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF6EE] border border-[#EFE7DA] p-3.5">
                  <div className="text-[11px] text-[#6B5744]">
                    الصفحات الممسوحة
                  </div>
                  <div className="text-xl font-extrabold font-mono tabular-nums text-[#3E2B1C] mt-1">
                    {scientificFactory.pages_scanned_total.toLocaleString(
                      'en-US'
                    )}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF6EE] border border-[#EFE7DA] p-3.5">
                  <div className="text-[11px] text-[#6B5744]">
                    الموجهة سيادياً
                  </div>
                  <div className="text-xl font-extrabold font-mono tabular-nums text-[#C26D4A] mt-1">
                    {scientificFactory.sovereign_directed_books.toLocaleString(
                      'en-US'
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Panel B: Genealogical Clusters Review Funnel */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EFE7DA]">
                <div>
                  <h3 className="text-sm font-extrabold text-[#3E2B1C]">
                    قمع مراجعة الكتل النسبية والإشارات
                  </h3>
                  <p className="text-[11px] text-[#7A634A] mt-0.5">
                    الأنساب الجديدة على شجرة ألفا وجودة الثقة الخوارزمية
                  </p>
                </div>
                <Layers className="w-4 h-4 text-[#2D6A4F] shrink-0" />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-[#FAF6EE] border border-[#EFE7DA] p-3.5">
                  <div className="text-[11px] text-[#6B5744]">
                    إجمالي الكتل النسبية
                  </div>
                  <div className="text-xl font-extrabold font-mono tabular-nums text-[#3E2B1C] mt-1">
                    {scientificFactory.clusters_total.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="rounded-xl bg-[#EBF5EE]/60 border border-[#2D6A4F]/20 p-3.5">
                  <div className="text-[11px] text-[#2D6A4F]">
                    أنساب جديدة على ألفا
                  </div>
                  <div className="text-xl font-extrabold font-mono tabular-nums text-[#2D6A4F] mt-1">
                    {scientificFactory.clusters_novel.toLocaleString('en-US')}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF6EE] border border-[#EFE7DA] p-3.5">
                  <div className="text-[11px] text-[#6B5744]">
                    الإشارات المرجعية
                  </div>
                  <div className="text-xl font-extrabold font-mono tabular-nums text-[#3E2B1C] mt-1">
                    {scientificFactory.mentions_total.toLocaleString('en-US')}
                  </div>
                </div>
              </div>

              {/* Avg Cluster Confidence Progress Bar */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#5C4736]">
                    متوسط درجة الثقة للكتل النسبية
                  </span>
                  <span className="font-mono font-extrabold tabular-nums text-[#2D6A4F]">
                    {scientificFactory.avg_cluster_confidence}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#EFE7DA] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#2D6A4F] transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, scientificFactory.avg_cluster_confidence)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Researcher Geographic & Lineage Jurisdiction Scopes */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFE7DA]">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#C26D4A]" />
                <h3 className="text-sm font-extrabold text-[#3E2B1C]">
                  نطاقات الاختصاص الجغرافي والنسبي للباحثين
                </h3>
              </div>
              <span className="text-xs font-mono text-[#7A634A] tabular-nums">
                {mergedResearcherScopes.length} نطاق مسجل
              </span>
            </div>

            {mergedResearcherScopes.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#7A634A]">
                لا توجد نطاقات اختصاص مسجلة للباحثين حالياً.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {mergedResearcherScopes.map((scope) => (
                  <div
                    key={scope.researcher_id}
                    className="rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#3E2B1C] truncate">
                        {scope.researcher_name}
                      </span>
                      <span
                        className={`text-[10.5px] font-bold ${
                          scope.status === 'موقوف'
                            ? 'text-[#9E3B33]'
                            : 'text-[#2D6A4F]'
                        }`}
                      >
                        {scope.role || 'باحث'} · {scope.status || 'نشط'}
                      </span>
                    </div>

                    <div className="text-[11.5px] text-[#5C4736] space-y-1">
                      <div>
                        <span className="text-[#8A735E]">النطاق الجغرافي: </span>
                        <span className="font-semibold text-[#3E2B1C]">
                          {scope.all_geo
                            ? 'كافة الأقاليم والدول'
                            : scope.geo_countries.length > 0
                            ? scope.geo_countries.join(' · ')
                            : 'غير محدد'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#8A735E]">الأفرع النسبية: </span>
                        <span className="font-semibold font-mono text-[#3E2B1C]">
                          {scope.all_mm
                            ? 'جميع سلاسل MM'
                            : scope.mm_codes.length > 0
                            ? scope.mm_codes.join(' · ')
                            : 'عام'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: كفاءة الماليات والتشغيل
         ===================================================================== */}
      {activeTab === 'finance_ops' && (
        <div className="space-y-5">
          {/* Multi-Currency Financial Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Paid by currency */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-4 space-y-2">
              <div className="text-xs font-bold text-[#6B5744]">
                المدفوع الفعلي (حسب العملة)
              </div>
              {Object.keys(accounting.paid_by_currency).length === 0 ? (
                <div className="text-lg font-mono font-extrabold text-[#3E2B1C]">
                  $0
                </div>
              ) : (
                <div className="space-y-1">
                  {Object.entries(accounting.paid_by_currency).map(
                    ([curr, amt]) => (
                      <div
                        key={curr}
                        dir="ltr"
                        className="text-base font-extrabold font-mono tabular-nums text-[#3E2B1C]"
                      >
                        {formatCurrencyCompact(amt, curr)}
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            {/* Unpaid by currency */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-4 space-y-2">
              <div className="text-xs font-bold text-[#6B5744]">
                المستحق غير المدفوع (Unpaid)
              </div>
              {Object.keys(accounting.unpaid_by_currency).length === 0 ? (
                <div className="text-lg font-mono font-extrabold text-[#2D6A4F]">
                  $0
                </div>
              ) : (
                <div className="space-y-1">
                  {Object.entries(accounting.unpaid_by_currency).map(
                    ([curr, amt]) => (
                      <div
                        key={curr}
                        dir="ltr"
                        className="text-base font-extrabold font-mono tabular-nums text-[#C26D4A]"
                      >
                        {formatCurrencyCompact(amt, curr)}
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            {/* Refunded by currency */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-4 space-y-2">
              <div className="text-xs font-bold text-[#6B5744]">
                المبالغ المستردة (Refunded)
              </div>
              {Object.keys(accounting.refunded_by_currency).length === 0 ? (
                <div className="text-lg font-mono font-extrabold text-[#7A634A]">
                  $0
                </div>
              ) : (
                <div className="space-y-1">
                  {Object.entries(accounting.refunded_by_currency).map(
                    ([curr, amt]) => (
                      <div
                        key={curr}
                        dir="ltr"
                        className="text-base font-extrabold font-mono tabular-nums text-[#7A634A]"
                      >
                        {formatCurrencyCompact(amt, curr)}
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            {/* Subscription Revenue */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-4 space-y-2">
              <div className="text-xs font-bold text-[#6B5744]">
                إيرادات الاشتراكات (Stripe)
              </div>
              <div
                dir="ltr"
                className="text-2xl font-extrabold font-mono tabular-nums text-[#2D6A4F]"
              >
                {formatCurrencyCompact(
                  accounting.subscription_revenue_usd,
                  'USD'
                )}
              </div>
              <div className="text-[11px] text-[#7A634A]">
                دورة {periodRange.period_month}
              </div>
            </div>
          </div>

          {/* Horizontal Spend Bars: Top Categories & Top Vendors */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Top Categories */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#EFE7DA]">
                <h3 className="text-sm font-extrabold text-[#3E2B1C]">
                  أعلى التصنيفات إنفاقاً
                </h3>
                <span className="text-[11px] font-mono text-[#7A634A]">
                  USD المكافئ
                </span>
              </div>

              {accounting.by_category.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#7A634A]">
                  لا توجد مصروفات مصنّفة في هذه الفترة.
                </div>
              ) : (
                <div className="space-y-3">
                  {accounting.by_category.slice(0, 8).map((cat) => {
                    const pct = Math.max(
                      4,
                      Math.round((cat.amount_usd / maxCategoryUsd) * 100)
                    );
                    return (
                      <div key={cat.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-[#3E2B1C] truncate">
                            {cat.category}
                          </span>
                          <span
                            dir="ltr"
                            className="font-mono font-bold tabular-nums text-[#5C4736] shrink-0"
                          >
                            {formatCurrencyCompact(cat.amount_usd, 'USD')}
                            {cat.share_pct > 0 ? ` (${cat.share_pct}%)` : ''}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#F3ECE1] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#C26D4A]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Top Vendors */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#EFE7DA]">
                <h3 className="text-sm font-extrabold text-[#3E2B1C]">
                  أعلى الموردين والجهات
                </h3>
                <span className="text-[11px] font-mono text-[#7A634A]">
                  أعلى 8 موردين
                </span>
              </div>

              {accounting.top_vendors.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#7A634A]">
                  لا توجد بيانات موردين في هذه الفترة.
                </div>
              ) : (
                <div className="space-y-3">
                  {accounting.top_vendors.slice(0, 8).map((v) => {
                    const pct = Math.max(
                      4,
                      Math.round((v.amount_usd / maxVendorUsd) * 100)
                    );
                    return (
                      <div key={v.vendor} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-[#3E2B1C] truncate">
                            {v.vendor}
                          </span>
                          <span
                            dir="ltr"
                            className="font-mono font-bold tabular-nums text-[#5C4736] shrink-0"
                          >
                            {formatCurrencyCompact(
                              v.amount_usd,
                              v.currency || 'USD'
                            )}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#F3ECE1] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#6B5744]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Mini Table: Posted HR Payroll & Bonus Entries */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] overflow-hidden">
            <div className="px-5 py-3.5 bg-[#FAF6EE] border-b border-[#E5D9C8] flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#3E2B1C]">
                قيود الرواتب والمكافآت المرحّلة للمحاسبة (Salaries &amp; HR)
              </h3>
              <span className="text-xs font-mono tabular-nums text-[#7A634A]">
                {accounting.hr_payroll_entries.length} قيد
              </span>
            </div>

            {accounting.hr_payroll_entries.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#7A634A]">
                لم تُرحّل قيود رواتب أو مكافآت خلال الفترة المختارة بعد. يمكنك
                ترحيل قرارات الفريق مباشرة من تبويب «تقييم الفريق والمكافآت
                والخصومات».
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead className="bg-[#FAF6EE]/60 border-b border-[#EFE7DA] text-[#6B5744]">
                    <tr>
                      <th className="px-4 py-2.5 font-bold">التاريخ</th>
                      <th className="px-4 py-2.5 font-bold">الموظف / الجهة</th>
                      <th className="px-4 py-2.5 font-bold">البيان</th>
                      <th className="px-4 py-2.5 font-bold text-left">
                        المبلغ والحالة
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7DA]">
                    {accounting.hr_payroll_entries.map((row) => {
                      const isPaid = row.paid > 0 && row.unpaid === 0;
                      const amt = isPaid ? row.paid : row.unpaid || row.paid;
                      return (
                        <tr
                          key={row.id}
                          className="hover:bg-[#FAF6EE]/50 transition-colors"
                        >
                          <td className="px-4 py-3 font-mono tabular-nums text-[#6B5744] whitespace-nowrap">
                            {row.date_of_invoice || row.payment_date || '—'}
                          </td>
                          <td className="px-4 py-3 font-bold text-[#3E2B1C] whitespace-nowrap">
                            {row.receiver_vendor}
                          </td>
                          <td className="px-4 py-3 text-[#5C4736] max-w-md truncate">
                            {row.description}
                          </td>
                          <td className="px-4 py-3 text-left font-mono tabular-nums whitespace-nowrap">
                            <span
                              dir="ltr"
                              className="font-extrabold text-[#3E2B1C]"
                            >
                              {formatCurrencyCompact(amt, row.currency)}
                            </span>
                            <span className="mx-1.5 text-[#C8B9A6]">·</span>
                            <span
                              className={`font-sans text-[11px] font-bold ${
                                isPaid ? 'text-[#2D6A4F]' : 'text-[#C26D4A]'
                              }`}
                            >
                              {isPaid ? 'مدفوع' : 'مستحق'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
