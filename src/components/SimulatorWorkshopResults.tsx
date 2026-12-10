import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Crown,
  Database,
  Eye,
  GitBranch,
  Layers,
  Link2,
  Loader2,
  Lock,
  MapPin,
  Microscope,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import {
  AccountLegalType,
  ConsensusClusterGroup,
  CorroboratingAlphaEvidence,
  DashboardStateMode,
  Lake3UnlinkedProjectRecord,
  LineageSearchResult,
  StorytellingChoiceHistoryEntry,
  StorytellingDisambiguationOption,
  UpperAncestorNode,
} from '../types/juthori';
import { TeamMemberRecord } from '../services/firestoreService';
import { LineageSpineColumn } from './LineageSpineColumn';
import { ResearcherAssignmentPicker } from './ResearcherAssignmentPicker';
import { inferMmCodeFromLineageContext } from '../services/jurisdictionService';

export type SimulatorTierKey = 'free' | 'basic' | 'premium';

interface SimulatorWorkshopResultsProps {
  directSearchResult: LineageSearchResult;
  effectiveFinalResultForShowcase: LineageSearchResult;
  simSubscriptionTier: SimulatorTierKey;
  isSimTierSwitching: boolean;
  onTierSwitch: (nextTier: SimulatorTierKey) => void;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  simStoryHistory: StorytellingChoiceHistoryEntry[];
  simStoryEscalatedNote: string | null;
  isSimAdvancingStory: boolean;
  simLoadingChoiceId: string | null;
  onSelectStorytellingOption: (
    option: StorytellingDisambiguationOption
  ) => void | Promise<void>;
  onResetStoryJourney: () => void | Promise<void>;
  rawServerStitchedForXRay: UpperAncestorNode[];
  finalStitchedStations: UpperAncestorNode[];
  rawServerAlphaForXRay: CorroboratingAlphaEvidence[];
  rawEvidenceList: CorroboratingAlphaEvidence[];
  rawServerLake3ForXRay: Lake3UnlinkedProjectRecord[];
  diagnosticClusters: ConsensusClusterGroup[];
  showAdvancedDiagnosticMatrix: boolean;
  onToggleAdvancedDiagnosticMatrix: () => void;
  activeResearchManagers: TeamMemberRecord[];
  selectedAssigneeManagerId: string;
  onSelectAssigneeManager: (
    member: TeamMemberRecord,
    meta: { overrideConfirmed: boolean }
  ) => void;
  activeSearchCountryForFilter: string;
  activeSearchLocalityForFilter: string;
  createdAssignedTicketId: string | null;
  isSavingAssignedTicket: boolean;
  onCreateAssignedTicket: () => void;
  onOpenCreatedTicketInObservatory: () => void;
}

const TIER_OPTIONS: Array<{
  key: SimulatorTierKey;
  label: string;
  shortDesc: string;
  icon: 'lock' | 'shield' | 'crown';
}> = [
  {
    key: 'free',
    label: 'الباقة المجانية',
    shortDesc: 'تأكيد وجود الجذر مع إبقاء العقدتين والكبسولات والمصادر مغلقة',
    icon: 'lock',
  },
  {
    key: 'basic',
    label: 'الباقة الأساسية',
    shortDesc: 'إظهار العقدتين الأساسيتين فقط مع إبقاء الوسيطين والمصادر للترقية',
    icon: 'shield',
  },
  {
    key: 'premium',
    label: 'الباقة المميزة',
    shortDesc: 'فتح عمود النسب المتصل بالكامل وجميع الكبسولات والمصادر الموثقة',
    icon: 'crown',
  },
];

function formatPrimarySourceLabel(raw?: string): string {
  switch (raw) {
    case 'ADAM_MASTER_TREE':
      return 'شجرة آدم المرجعية الكبرى (ADAM_MASTER_TREE)';
    case 'ALPHA_CONSENSUS':
      return 'إجماع مشاريع ألفا المرجعية (ALPHA_CONSENSUS)';
    case 'LAKE3_UNLINKED':
      return 'مشاريع البحيرة الثالثة غير المربوطة (LAKE3_UNLINKED)';
    case 'STORYTELLING_DISAMBIGUATION':
      return 'رحلة التحقق القصصي متعددة المحطات (STORYTELLING_DISAMBIGUATION)';
    case 'NO_DIRECT_MATCH':
      return 'لم يُعثر على مطابقة مباشرة — تحقيق بشري (NO_DIRECT_MATCH)';
    default:
      return raw || 'محرك المطابقة الحي (Juthori Engine)';
  }
}

export const SimulatorWorkshopResults: React.FC<
  SimulatorWorkshopResultsProps
> = ({
  directSearchResult,
  effectiveFinalResultForShowcase,
  simSubscriptionTier,
  isSimTierSwitching,
  onTierSwitch,
  firstName,
  fatherName,
  grandfatherName,
  simStoryHistory,
  simStoryEscalatedNote,
  isSimAdvancingStory,
  simLoadingChoiceId,
  onSelectStorytellingOption,
  onResetStoryJourney,
  rawServerStitchedForXRay,
  finalStitchedStations,
  rawServerAlphaForXRay,
  rawEvidenceList,
  rawServerLake3ForXRay,
  diagnosticClusters,
  showAdvancedDiagnosticMatrix,
  onToggleAdvancedDiagnosticMatrix,
  activeResearchManagers,
  selectedAssigneeManagerId,
  onSelectAssigneeManager,
  activeSearchCountryForFilter,
  activeSearchLocalityForFilter,
  createdAssignedTicketId,
  isSavingAssignedTicket,
  onCreateAssignedTicket,
  onOpenCreatedTicketInObservatory,
}) => {
  const simStateMode: DashboardStateMode =
    simSubscriptionTier === 'premium'
      ? DashboardStateMode.AnnualVip
      : simSubscriptionTier === 'basic'
      ? DashboardStateMode.State1Paid5Basic
      : DashboardStateMode.State2MatchedUnpaid;

  const baseCustomerResult = directSearchResult.requiresBlindDisambiguation
    ? directSearchResult
    : effectiveFinalResultForShowcase;

  const customerPreviewResult: LineageSearchResult = {
    ...baseCustomerResult,
    clientName: firstName.trim() || baseCustomerResult.clientName || 'كريم',
    fatherName: fatherName.trim() || baseCustomerResult.fatherName || '',
    grandfatherName:
      grandfatherName.trim() || baseCustomerResult.grandfatherName || '',
    storytellingChoiceHistory:
      simStoryHistory.length > 0
        ? simStoryHistory
        : baseCustomerResult.storytellingChoiceHistory,
  };

  const simUnlockedCapsules: string[] =
    simSubscriptionTier === 'premium'
      ? (customerPreviewResult.capsules || []).map((c) => c.id)
      : [];

  const activeTierMeta =
    TIER_OPTIONS.find((t) => t.key === simSubscriptionTier) || TIER_OPTIONS[0];

  const stitchedNodesForDisplay: UpperAncestorNode[] =
    rawServerStitchedForXRay.length > 0
      ? rawServerStitchedForXRay
      : finalStitchedStations;

  const alphaRecordsForObservatory: CorroboratingAlphaEvidence[] =
    rawServerAlphaForXRay.length > 0 ? rawServerAlphaForXRay : rawEvidenceList;

  const suggestedBridge =
    directSearchResult.suggested_adam_bridge_for_researcher ||
    effectiveFinalResultForShowcase.suggested_adam_bridge_for_researcher ||
    null;
  const aiHypotheses =
    directSearchResult.ai_research_hypotheses?.length
      ? directSearchResult.ai_research_hypotheses
      : effectiveFinalResultForShowcase.ai_research_hypotheses || [];
  const bgTicket =
    directSearchResult.background_researcher_ticket ||
    effectiveFinalResultForShowcase.background_researcher_ticket ||
    null;

  const queryTimeMs =
    directSearchResult.query_time_ms ??
    effectiveFinalResultForShowcase.query_time_ms;
  const primarySourceOfTruth =
    directSearchResult.primary_source_of_truth ||
    effectiveFinalResultForShowcase.primary_source_of_truth;

  return (
    <div className="space-y-8" data-testid="simulator-workshop-results">
      {/* =====================================================================
          SECTION 1 (FULL WIDTH — TOP): ما يظهر للعميل في صفحة عمود نسبي
          With Instant 3-Tier Segmented Toggle (المجانية · الأساسية · المميزة)
      ===================================================================== */}
      <section
        data-testid="simulator-customer-preview-section"
        className="rounded-3xl border-2 border-[#C26D4A]/45 bg-[#FCF9F4] shadow-sm overflow-hidden"
      >
        {/* Section 1 Header + 3-Tier Segmented Control */}
        <div className="bg-[#FAF6EE] border-b border-[#E2D5C3] px-5 py-4 sm:px-6 sm:py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#C26D4A] text-[#FAF6EE] flex items-center justify-center shrink-0 shadow-xs">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-extrabold font-display text-[#2C221E]">
                  ما يظهر للعميل في صفحة «عمود نسبي»
                </h3>
                {isSimTierSwitching && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#C26D4A]/10 border border-[#C26D4A]/30 text-[#C26D4A] text-[11px] font-bold">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    تحديث الباقة...
                  </span>
                )}
              </div>
              <p className="text-xs text-[#2C221E]/70 mt-0.5">
                {activeTierMeta.shortDesc}
              </p>
            </div>
          </div>

          {/* 3-Tier Segmented Toggle */}
          <div
            role="tablist"
            aria-label="تبديل باقة معاينة العميل"
            data-testid="sim-tier-segmented-toggle"
            className="inline-flex flex-wrap sm:flex-nowrap items-center p-1 rounded-2xl bg-[#EFE6D8] border border-[#E2D5C3] gap-1 self-start lg:self-auto"
          >
            {TIER_OPTIONS.map((tier) => {
              const isActive = simSubscriptionTier === tier.key;
              return (
                <button
                  key={tier.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`sim-tier-btn-${tier.key}`}
                  onClick={() => onTierSwitch(tier.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-xs'
                      : 'text-[#2C221E]/75 hover:text-[#2C221E] hover:bg-[#FAF6EE]/70'
                  }`}
                >
                  {tier.icon === 'lock' && <Lock className="w-3.5 h-3.5 shrink-0" />}
                  {tier.icon === 'shield' && (
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  )}
                  {tier.icon === 'crown' && <Crown className="w-3.5 h-3.5 shrink-0" />}
                  <span>{tier.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Storytelling Journey Breadcrumb (if client stepped through multi-stage questions) */}
        {(simStoryHistory.length > 0 || simStoryEscalatedNote) && (
          <div className="px-5 py-3 sm:px-6 bg-[#F6EFE2] border-b border-[#E2D5C3] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-[#2C221E]">
                <Compass className="w-3.5 h-3.5 text-[#C26D4A]" />
                مسار رحلة الاستكشاف القصصي:
              </span>
              {simStoryHistory.map((step, idx) => (
                <React.Fragment key={`${step.choice_id}-${idx}`}>
                  <span className="px-2.5 py-1 rounded-lg bg-[#FCF9F4] border border-[#E2D5C3] text-[#2C221E] font-bold">
                    {step.chapter_badge ? `${step.chapter_badge}: ` : `محطة ${step.step_number}: `}
                    {step.choice_title}
                  </span>
                  {idx < simStoryHistory.length - 1 && (
                    <span className="text-[#C26D4A] font-bold">←</span>
                  )}
                </React.Fragment>
              ))}
            </div>
            <button
              type="button"
              onClick={onResetStoryJourney}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FCF9F4] border border-[#C26D4A]/40 text-[#C26D4A] hover:bg-[#C26D4A] hover:text-[#FAF6EE] text-xs font-extrabold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة رحلة الاستكشاف</span>
            </button>
          </div>
        )}

        {simStoryEscalatedNote && (
          <div className="mx-5 mt-4 sm:mx-6 rounded-2xl border border-[#C26D4A]/40 bg-[#C26D4A]/10 px-4 py-3 text-xs font-bold text-[#2C221E] flex items-center gap-2.5">
            <Ticket className="w-4 h-4 text-[#C26D4A] shrink-0" />
            <span>{simStoryEscalatedNote}</span>
          </div>
        )}

        {/* Exact Customer Lineage Spine Column View */}
        <div className="p-4 sm:p-6 bg-[#FAF6EE]/60">
          <LineageSpineColumn
            stateMode={simStateMode}
            accountType={AccountLegalType.RecordKeeper}
            result={customerPreviewResult}
            bridgedAncestors={[]}
            onAddBridgedAncestor={() => {}}
            onUnlockRoot5Usd={() => onTierSwitch('basic')}
            onUpgradeAnnualVip={() => onTierSwitch('premium')}
            unlockedCapsules={simUnlockedCapsules}
            onRequestUnlockCapsule={() => onTierSwitch('premium')}
            onRequestUnlockAllCapsulesBundle={() => onTierSwitch('premium')}
            walletBalance={0}
            isSimulatorPreview={true}
            isResearcherDirectPreview={false}
            onSelectStorytellingOption={onSelectStorytellingOption}
            onResetStorytellingJourney={onResetStoryJourney}
            isAdvancingStoryStage={isSimAdvancingStory}
            loadingStoryChoiceId={simLoadingChoiceId}
            storyChoiceHistory={simStoryHistory}
            onEscalateVerificationToTicket={() => onCreateAssignedTicket()}
            onCreateResearchTicket={() => onCreateAssignedTicket()}
          />
        </div>
      </section>

      {/* =====================================================================
          SECTION 2 (FULL WIDTH — BELOW SECTION 1): ما يظهر للباحث في مرصد البحوث
          100% Unredacted Researcher X-Ray & Engine Evidence
      ===================================================================== */}
      <section
        data-testid="simulator-researcher-observatory-section"
        className="rounded-3xl border-2 border-[#2C221E]/20 bg-[#FCF9F4] shadow-sm overflow-hidden"
      >
        {/* Section 2 Header + Ticket Creation & Assignment Bar */}
        <div className="bg-[#2C221E] text-[#FAF6EE] px-5 py-4 sm:px-6 sm:py-5 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#C26D4A] text-[#FAF6EE] flex items-center justify-center shrink-0">
                <Microscope className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-extrabold font-display text-[#FAF6EE]">
                  ما يظهر للباحث في «مرصد البحوث»
                </h3>
                <p className="text-xs text-[#FAF6EE]/75 mt-0.5">
                  كامل البيانات التشخيصية والأدلة المرجعية الخام كما تصل للباحث في تذكرة المرصد دون أي حجب
                </p>
              </div>
            </div>

            {/* Metadata chips: Source of Truth + Latency */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF6EE]/10 border border-[#FAF6EE]/20 text-[#FAF6EE] text-[11px] font-bold">
                <Database className="w-3.5 h-3.5 text-[#E5A382]" />
                <span>{formatPrimarySourceLabel(primarySourceOfTruth)}</span>
              </span>
              {typeof queryTimeMs === 'number' && (
                <span
                  data-testid="sim-query-time-badge"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C26D4A]/25 border border-[#C26D4A]/50 text-[#FAF6EE] text-[11px] font-extrabold"
                >
                  <Clock className="w-3.5 h-3.5 text-[#E5A382]" />
                  <span>زمن الاستجابة: {queryTimeMs} ms</span>
                </span>
              )}
            </div>
          </div>

          {/* Ticket Dispatch Bar */}
          <div
            data-testid="boslet-top-create-ticket-action-bar"
            className="pt-3 border-t border-[#FAF6EE]/15 flex flex-col md:flex-row md:items-center justify-between gap-3"
          >
            {!createdAssignedTicketId ? (
              <>
                {activeResearchManagers.length > 0 ? (
                  <div className="flex-1 max-w-xl bg-[#FAF6EE] text-[#2C221E] rounded-2xl p-2">
                    <ResearcherAssignmentPicker
                      compact
                      staffList={activeResearchManagers}
                      selectedResearcherId={selectedAssigneeManagerId}
                      geoCountry={
                        activeSearchCountryForFilter ||
                        effectiveFinalResultForShowcase.originCountry ||
                        ''
                      }
                      mmCode={inferMmCodeFromLineageContext(
                        `${effectiveFinalResultForShowcase.familyName || ''} ${
                          effectiveFinalResultForShowcase.rootTribeName || ''
                        }`
                      )}
                      contextText={`${
                        effectiveFinalResultForShowcase.familyName || ''
                      } ${effectiveFinalResultForShowcase.rootTribeName || ''}`}
                      label="إسناد التكليف إلى مدير البحوث المختص:"
                      onSelectResearcher={onSelectAssigneeManager}
                    />
                  </div>
                ) : (
                  <span className="text-xs text-[#FAF6EE]/70">
                    يمكنك تحويل هذه العينة بكامل أدلتها الخام مباشرة إلى تذكرة بحثية في مرصد البحوث.
                  </span>
                )}
                <button
                  type="button"
                  disabled={isSavingAssignedTicket}
                  data-testid="top-create-assigned-ticket-btn"
                  onClick={onCreateAssignedTicket}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C26D4A] hover:bg-[#AE5D3D] text-[#FAF6EE] text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                >
                  {isSavingAssignedTicket ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري إنشاء التذكرة...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>تحويل العينة إلى تذكرة في مرصد البحوث</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <div className="w-full flex flex-wrap items-center justify-between gap-3 bg-[#FAF6EE]/10 border border-[#FAF6EE]/20 rounded-2xl px-4 py-2.5">
                <span className="inline-flex items-center gap-2 text-xs font-extrabold text-[#FAF6EE]">
                  <CheckCircle2 className="w-4 h-4 text-[#8AD3A2]" />
                  <span>
                    تم إنشاء التذكرة وحفظ كامل الأدلة الخام في مرصد البحوث ({createdAssignedTicketId})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onOpenCreatedTicketInObservatory}
                  className="px-4 py-1.5 rounded-xl bg-[#C26D4A] hover:bg-[#AE5D3D] text-[#FAF6EE] text-xs font-extrabold transition-colors cursor-pointer"
                >
                  فتح التذكرة في مرصد البحوث
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Section 2 Body — 4 Unredacted Observatory Modules */}
        <div className="p-5 sm:p-6 space-y-6">
          {/* ---------------------------------------------------------------
              BLOCK 1: عمود النسب المخيّط الكامل للباحث (full_stitched_lineage_for_researcher)
          --------------------------------------------------------------- */}
          <div
            data-testid="researcher-stitched-lineage-block"
            className="rounded-2xl border border-[#E2D5C3] bg-[#FAF6EE] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D5C3] pb-3">
              <div className="flex items-center gap-2.5">
                <GitBranch className="w-4 h-4 text-[#C26D4A]" />
                <h4 className="text-sm font-extrabold text-[#2C221E]">
                  1. عمود النسب المخيّط الكامل للباحث
                </h4>
              </div>
              <span className="text-[11px] font-bold text-[#2C221E]/70 bg-[#FCF9F4] border border-[#E2D5C3] px-2.5 py-1 rounded-lg">
                {stitchedNodesForDisplay.length} محطة موثقة
              </span>
            </div>

            {stitchedNodesForDisplay.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {stitchedNodesForDisplay.map((node, idx) => (
                  <React.Fragment key={`${node.id || node.name}-${idx}`}>
                    <div className="px-3 py-2 rounded-xl bg-[#FCF9F4] border border-[#E2D5C3] flex flex-col gap-0.5 min-w-[110px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-extrabold text-[#C26D4A]">
                          #{node.orderNumber || idx + 1}
                        </span>
                        {node.code && (
                          <span className="px-1.5 py-0.5 rounded bg-[#2C221E] text-[#FAF6EE] text-[9px] font-mono font-bold">
                            {node.code}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-extrabold text-[#2C221E]">
                        {node.name}
                      </span>
                      {(node.rankLabel || node.region) && (
                        <span className="text-[10px] text-[#2C221E]/60 truncate max-w-[180px]">
                          {node.rankLabel}
                          {node.region ? ` · ${node.region}` : ''}
                        </span>
                      )}
                    </div>
                    {idx < stitchedNodesForDisplay.length - 1 && (
                      <span className="text-[#C26D4A] font-extrabold text-sm">
                        ←
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#2C221E]/65 bg-[#FCF9F4] border border-dashed border-[#E2D5C3] rounded-xl p-4">
                لم يُعد المحرك سلسلة مخيّطة مكتملة لهذه العينة بعد (قد تكون الحالة في مرحلة الاستكشاف القصصي أو بانتظار تحقيق الباحث).
              </p>
            )}
          </div>

          {/* ---------------------------------------------------------------
              BLOCK 2: جسر الربط بشجرة آدم + الفرضيات الاستدلالية + التذكرة الخلفية
          --------------------------------------------------------------- */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* 2A: Suggested Adam Bridge */}
            <div
              data-testid="researcher-adam-bridge-block"
              className="rounded-2xl border border-[#E2D5C3] bg-[#FAF6EE] p-4 space-y-3"
            >
              <div className="flex items-center gap-2 border-b border-[#E2D5C3] pb-2.5">
                <Link2 className="w-4 h-4 text-[#C26D4A]" />
                <h4 className="text-xs sm:text-sm font-extrabold text-[#2C221E]">
                  2. جسر الربط المقترح بشجرة آدم
                </h4>
              </div>
              {suggestedBridge ? (
                <div className="space-y-2 text-xs">
                  <div className="rounded-xl bg-[#FCF9F4] border border-[#E2D5C3] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#2C221E]/60 font-bold">العقدة المطابقة:</span>
                      <span className="font-extrabold text-[#2C221E]">
                        {suggestedBridge.adam_node_name || suggestedBridge.matched_station_name}
                      </span>
                    </div>
                    {suggestedBridge.adam_node_id && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#2C221E]/60 font-bold">معرّف عقدة آدم:</span>
                        <span className="font-mono text-[11px] font-bold text-[#C26D4A]">
                          {suggestedBridge.adam_node_id}
                        </span>
                      </div>
                    )}
                    {suggestedBridge.confidence_label && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#2C221E]/60 font-bold">درجة التطابق:</span>
                        <span className="px-2 py-0.5 rounded-md bg-[#C26D4A]/15 text-[#C26D4A] font-extrabold text-[11px]">
                          {suggestedBridge.confidence_label}
                        </span>
                      </div>
                    )}
                  </div>
                  {suggestedBridge.adam_chain_preview && (
                    <div className="rounded-xl bg-[#FCF9F4] border border-[#E2D5C3] p-3">
                      <div className="text-[11px] font-bold text-[#2C221E]/60 mb-1">
                        معاينة سلسلة الربط نحو آدم:
                      </div>
                      <p className="text-xs font-bold text-[#2C221E] leading-relaxed">
                        {suggestedBridge.adam_chain_preview}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#2C221E]/60 leading-relaxed">
                  لا يوجد جسر ربط تلقائي مقترح بشجرة آدم في استجابة المحرك لهذه العينة.
                </p>
              )}
            </div>

            {/* 2B: AI / Inferential Research Hypotheses */}
            <div
              data-testid="researcher-hypotheses-block"
              className="rounded-2xl border border-[#E2D5C3] bg-[#FAF6EE] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#E2D5C3] pb-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C26D4A]" />
                  <h4 className="text-xs sm:text-sm font-extrabold text-[#2C221E]">
                    الفرضيات البحثية الاستدلالية
                  </h4>
                </div>
                <span className="text-[11px] font-bold text-[#C26D4A]">
                  {aiHypotheses.length}
                </span>
              </div>
              {aiHypotheses.length > 0 ? (
                <ul className="space-y-2">
                  {aiHypotheses.map((hyp, hIdx) => (
                    <li
                      key={hIdx}
                      className="rounded-xl bg-[#FCF9F4] border border-[#E2D5C3] p-2.5 text-xs text-[#2C221E] leading-relaxed flex items-start gap-2"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#C26D4A]/15 text-[#C26D4A] text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                        {hIdx + 1}
                      </span>
                      <span>{hyp}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#2C221E]/60 leading-relaxed">
                  لم يُصدر المحرك فرضيات استدلالية إضافية لهذه العينة.
                </p>
              )}
            </div>

            {/* 2C: Background Researcher Ticket Payload */}
            <div
              data-testid="researcher-background-ticket-block"
              className="rounded-2xl border border-[#E2D5C3] bg-[#FAF6EE] p-4 space-y-3"
            >
              <div className="flex items-center gap-2 border-b border-[#E2D5C3] pb-2.5">
                <Ticket className="w-4 h-4 text-[#C26D4A]" />
                <h4 className="text-xs sm:text-sm font-extrabold text-[#2C221E]">
                  تفاصيل التذكرة الخلفية للباحث
                </h4>
              </div>
              {bgTicket ? (
                <div className="space-y-2 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {bgTicket.ticket_id && (
                      <span className="px-2 py-0.5 rounded-md bg-[#2C221E] text-[#FAF6EE] font-mono text-[10px] font-bold">
                        {bgTicket.ticket_id}
                      </span>
                    )}
                    {bgTicket.priority && (
                      <span className="px-2 py-0.5 rounded-md bg-[#C26D4A]/15 text-[#C26D4A] text-[10px] font-extrabold">
                        الأولوية: {bgTicket.priority}
                      </span>
                    )}
                    {bgTicket.ticket_type && (
                      <span className="px-2 py-0.5 rounded-md bg-[#FCF9F4] border border-[#E2D5C3] text-[#2C221E] text-[10px] font-bold">
                        {bgTicket.ticket_type}
                      </span>
                    )}
                    {typeof bgTicket.sources_count === 'number' && (
                      <span className="px-2 py-0.5 rounded-md bg-[#FCF9F4] border border-[#E2D5C3] text-[#2C221E] text-[10px] font-bold">
                        المصادر: {bgTicket.sources_count}
                      </span>
                    )}
                  </div>
                  {bgTicket.description_ar && (
                    <p className="rounded-xl bg-[#FCF9F4] border border-[#E2D5C3] p-3 text-xs text-[#2C221E] leading-relaxed">
                      {bgTicket.description_ar}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#2C221E]/60 leading-relaxed">
                  لا توجد تذكرة خلفية تلقائية مُولّدة لهذه العينة من المحرك.
                </p>
              )}
            </div>
          </div>

          {/* ---------------------------------------------------------------
              BLOCK 3: شواهد وسجلات مشاريع ألفا المرجعية والبديلة
          --------------------------------------------------------------- */}
          <div
            data-testid="researcher-alpha-evidence-block"
            className="rounded-2xl border border-[#E2D5C3] bg-[#FAF6EE] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D5C3] pb-3">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 text-[#C26D4A]" />
                <h4 className="text-sm font-extrabold text-[#2C221E]">
                  3. شواهد وسجلات مشاريع ألفا المرجعية والبديلة
                </h4>
              </div>
              <span className="text-[11px] font-bold text-[#2C221E]/70 bg-[#FCF9F4] border border-[#E2D5C3] px-2.5 py-1 rounded-lg">
                {alphaRecordsForObservatory.length} شاهد مرجعي
              </span>
            </div>

            {alphaRecordsForObservatory.length > 0 ? (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                {alphaRecordsForObservatory.map((ev, idx) => (
                  <div
                    key={`${ev.alpha_id || ev.record_name}-${idx}`}
                    className="rounded-2xl border border-[#E2D5C3] bg-[#FCF9F4] p-4 space-y-2.5"
                  >
                    {/* Record Header */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-[#2C221E]">
                          {ev.record_name || 'سجل مرجعي'}
                        </div>
                        <div className="text-xs font-bold text-[#C26D4A] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>{ev.source_book || 'مرجع غير محدد'}</span>
                          {ev.volume && <span>· الجزء/المجلد: {ev.volume}</span>}
                          {ev.page && <span>· ص {ev.page}</span>}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ev.alpha_id && (
                          <span className="px-2 py-0.5 rounded bg-[#2C221E]/10 text-[#2C221E] font-mono text-[10px] font-bold">
                            {ev.alpha_id}
                          </span>
                        )}
                        {ev.consensus_badge && (
                          <span className="px-2 py-0.5 rounded bg-[#C26D4A]/15 text-[#C26D4A] text-[10px] font-extrabold">
                            {ev.consensus_badge}
                          </span>
                        )}
                        {ev.locality_status_badge && (
                          <span className="px-2 py-0.5 rounded bg-[#FAF6EE] border border-[#E2D5C3] text-[#2C221E]/80 text-[10px] font-bold">
                            {ev.locality_status_badge}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Structured Evidence Fields */}
                    <div className="space-y-1.5 text-xs pt-1 border-t border-[#E2D5C3]/70">
                      {ev.lineage_ancestors && (
                        <div>
                          <span className="font-extrabold text-[#2C221E]/70">
                            سلسلة النسب:{' '}
                          </span>
                          <span className="font-bold text-[#2C221E] leading-relaxed">
                            {ev.lineage_ancestors}
                          </span>
                        </div>
                      )}
                      {ev.child_branches && (
                        <div>
                          <span className="font-extrabold text-[#2C221E]/70">
                            الفروع والأفخاذ:{' '}
                          </span>
                          <span className="text-[#2C221E]/85 leading-relaxed">
                            {ev.child_branches}
                          </span>
                        </div>
                      )}
                      {ev.locations && (
                        <div className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#C26D4A] shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-[#2C221E]/70">المواضع والديار: </strong>
                            <span className="text-[#2C221E]/85">{ev.locations}</span>
                          </span>
                        </div>
                      )}
                      {ev.notables && (
                        <div className="flex items-start gap-1.5">
                          <Users className="w-3.5 h-3.5 text-[#C26D4A] shrink-0 mt-0.5" />
                          <span>
                            <strong className="text-[#2C221E]/70">الأعلام والشخصيات: </strong>
                            <span className="text-[#2C221E]/85">{ev.notables}</span>
                          </span>
                        </div>
                      )}
                      {ev.other_sources && (
                        <div>
                          <span className="font-extrabold text-[#2C221E]/70">
                            مصادر مساندة:{' '}
                          </span>
                          <span className="text-[#2C221E]/75">{ev.other_sources}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#2C221E]/65 bg-[#FCF9F4] border border-dashed border-[#E2D5C3] rounded-xl p-4">
                لا توجد شواهد أو سجلات بديلة في مشاريع ألفا لهذه العينة.
              </p>
            )}
          </div>

          {/* ---------------------------------------------------------------
              BLOCK 4: المشاريع المحفوظة غير المربوطة بشجرة آدم بعد (Lake 3)
          --------------------------------------------------------------- */}
          <div
            data-testid="researcher-lake3-block"
            className="rounded-2xl border border-[#E2D5C3] bg-[#FAF6EE] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D5C3] pb-3">
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-[#C26D4A]" />
                <h4 className="text-sm font-extrabold text-[#2C221E]">
                  4. المشاريع المحفوظة غير المربوطة بشجرة آدم بعد (Lake 3)
                </h4>
              </div>
              <span className="text-[11px] font-bold text-[#2C221E]/70 bg-[#FCF9F4] border border-[#E2D5C3] px-2.5 py-1 rounded-lg">
                {rawServerLake3ForXRay.length} مشروع محفوظ
              </span>
            </div>

            {rawServerLake3ForXRay.length > 0 ? (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                {rawServerLake3ForXRay.map((rec, lIdx) => (
                  <div
                    key={`${rec.record_id || rec.family_or_tribe_name}-${lIdx}`}
                    className="rounded-2xl border border-[#E2D5C3] bg-[#FCF9F4] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-[#2C221E]">
                        {rec.family_or_tribe_name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {rec.project_source && (
                          <span className="px-2 py-0.5 rounded bg-[#C26D4A]/15 text-[#C26D4A] text-[10px] font-extrabold">
                            {rec.project_source}
                          </span>
                        )}
                        {rec.record_id && (
                          <span className="px-2 py-0.5 rounded bg-[#2C221E]/10 text-[#2C221E] font-mono text-[10px] font-bold">
                            {rec.record_id}
                          </span>
                        )}
                      </div>
                    </div>
                    {rec.snippet && (
                      <p className="text-xs text-[#2C221E]/85 leading-relaxed">
                        {rec.snippet}
                      </p>
                    )}
                    {rec.locations && (
                      <div className="text-[11px] text-[#2C221E]/70 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#C26D4A] shrink-0" />
                        <span>{rec.locations}</span>
                      </div>
                    )}
                    {rec.notes && (
                      <p className="text-[11px] text-[#2C221E]/65 border-t border-[#E2D5C3]/70 pt-1.5">
                        {rec.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#2C221E]/65 bg-[#FCF9F4] border border-dashed border-[#E2D5C3] rounded-xl p-4">
                لا توجد سجلات محفوظة غير مربوطة بشجرة آدم (Lake 3) لهذه العينة.
              </p>
            )}
          </div>

          {/* ---------------------------------------------------------------
              OPTIONAL COLLAPSED DRAWER: مصفوفة العنقدة والتوافق المتقدمة
          --------------------------------------------------------------- */}
          {diagnosticClusters.length > 0 && (
            <div className="rounded-2xl border border-[#E2D5C3] bg-[#FAF6EE]/70 overflow-hidden">
              <button
                type="button"
                onClick={onToggleAdvancedDiagnosticMatrix}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 text-xs font-extrabold text-[#2C221E] hover:bg-[#FAF6EE] transition-colors cursor-pointer"
              >
                <span>
                  مصفوفة العنقدة والتوافق المتقدمة ({diagnosticClusters.length}{' '}
                  {diagnosticClusters.length === 1 ? 'عنقود' : 'عناقيد'})
                </span>
                {showAdvancedDiagnosticMatrix ? (
                  <ChevronUp className="w-4 h-4 text-[#C26D4A]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#C26D4A]" />
                )}
              </button>

              {showAdvancedDiagnosticMatrix && (
                <div className="px-4 pb-4 pt-1 grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-[#E2D5C3]">
                  {diagnosticClusters.map((cluster, cIdx) => (
                    <div
                      key={cluster.clusterId || cIdx}
                      className="rounded-xl border border-[#E2D5C3] bg-[#FCF9F4] p-3 space-y-1.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-extrabold text-[#2C221E]">
                          {cluster.originTribeLabel ||
                            cluster.rootPreviewLabel ||
                            `عنقود ${cIdx + 1}`}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#C26D4A]/15 text-[#C26D4A] text-[10px] font-extrabold">
                          {cluster.isConsensusWinner
                            ? 'المسار المرجّح'
                            : 'مسار بديل'}{' '}
                          · {cluster.records.length} مصادر
                        </span>
                      </div>
                      {cluster.rootPreviewLabel && (
                        <div className="text-[11px] text-[#2C221E]/75">
                          معاينة الجذر: {cluster.rootPreviewLabel}
                        </div>
                      )}
                      {cluster.geographicScope && (
                        <div className="text-[11px] text-[#2C221E]/65">
                          النطاق الجغرافي: {cluster.geographicScope}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
