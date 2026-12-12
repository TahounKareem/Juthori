import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  CheckCircle2,
  Clock,
  Crown,
  Database,
  Eye,
  Home,
  Loader2,
  Lock,
  Microscope,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  AccountLegalType,
  DashboardStateMode,
  LineageSearchResult,
  RegistrationFormState,
  Round1MatchOutcome,
  StorytellingChoiceHistoryEntry,
  StorytellingDisambiguationModal,
  StorytellingDisambiguationOption,
} from '../types/juthori';
import { TeamMemberRecord } from '../services/firestoreService';
import { classifyRound1Outcome } from '../utils/lineageEngine';
import { LineageSpineColumn } from './LineageSpineColumn';
import { PostUpgradeNarrativeFlow } from './PostUpgradeNarrativeFlow';
import { ResearcherAssignmentPicker } from './ResearcherAssignmentPicker';
import { inferMmCodeFromLineageContext } from '../services/jurisdictionService';

export type SimulatorTierKey = 'free' | 'basic' | 'premium';

type SimCustomerFlowStage =
  | 'initial'
  | 'a_confirmed_my_world'
  | 'a_disputed'
  | 'b_verified_spine'
  | 'my_world';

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
  onSubmitStorytellingCustomAnswer?: (
    customText: string,
    modal: StorytellingDisambiguationModal
  ) => void | Promise<void>;
  onResetStoryJourney: () => void | Promise<void>;
  /** Exact 1:1 4-stage Researcher Observatory workbench in Ticketless Simulation Mode */
  researcherObservatoryWorkbenchSlot: React.ReactNode;
  activeResearchManagers: TeamMemberRecord[];
  selectedAssigneeManagerId: string;
  onSelectAssigneeManager: (
    member: TeamMemberRecord,
    meta: { overrideConfirmed: boolean }
  ) => void;
  activeSearchCountryForFilter: string;
  createdAssignedTicketId: string | null;
  isSavingAssignedTicket: boolean;
  onCreateAssignedTicket: () => void;
  onOpenCreatedTicketInObservatory: () => void;
}

const SIM_TWO_STATE_OPTIONS: Array<{
  id: 'free' | 'subscribed';
  targetTier: SimulatorTierKey;
  label: string;
  shortDesc: string;
  icon: 'lock' | 'crown';
}> = [
  {
    id: 'free',
    targetTier: 'free',
    label: 'الباقة المجانية (قبل الاشتراك)',
    shortDesc:
      'عرض شاشات المخارج الثلاثة المعتمدة قبل الاشتراك (أ / ب / ج) بدون فتح الأسئلة الترجيحية',
    icon: 'lock',
  },
  {
    id: 'subscribed',
    targetTier: 'premium',
    label: 'الباقة الأساسية / المميزة (بعد الاشتراك)',
    shortDesc:
      'تجربة المشترك الكاملة: كامل عمود النسب المتاح أو جولة أسئلة تضييق النطاق وملاحظة الربط بشجرة آدم عند الحاجة',
    icon: 'crown',
  },
];

function formatPrimarySourceLabel(raw?: string): string {
  switch (raw) {
    case 'ADAM_MASTER_TREE':
      return 'شجرة آدم المرجعية الكبرى';
    case 'ALPHA_CONSENSUS':
      return 'إجماع مشاريع ألفا المرجعية';
    case 'LAKE3_UNLINKED':
      return 'مشاريع البحيرة الثالثة غير المربوطة';
    case 'STORYTELLING_DISAMBIGUATION':
      return 'رحلة التحقق القصصي متعددة المحطات';
    case 'NO_DIRECT_MATCH':
      return 'تحقيق مرجعي مباشر';
    default:
      return raw || 'محرك المطابقة الحي';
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
  onSubmitStorytellingCustomAnswer,
  onResetStoryJourney,
  researcherObservatoryWorkbenchSlot,
  activeResearchManagers,
  selectedAssigneeManagerId,
  onSelectAssigneeManager,
  activeSearchCountryForFilter,
  createdAssignedTicketId,
  isSavingAssignedTicket,
  onCreateAssignedTicket,
  onOpenCreatedTicketInObservatory,
}) => {
  const [showOptionalTicketDispatch, setShowOptionalTicketDispatch] =
    useState(false);
  const [simCustomerStage, setSimCustomerStage] =
    useState<SimCustomerFlowStage>('initial');
  const [simRound2VerifiedResult, setSimRound2VerifiedResult] =
    useState<LineageSearchResult | null>(null);
  const [simFlowResetKey, setSimFlowResetKey] = useState(0);

  const simRound1Outcome: Round1MatchOutcome = useMemo(() => {
    if (directSearchResult.requiresBlindDisambiguation) {
      return 'potential_match';
    }
    if (
      directSearchResult.round1Outcome === 'verified_match' ||
      directSearchResult.round1Outcome === 'potential_match' ||
      directSearchResult.round1Outcome === 'no_reliable_match'
    ) {
      return directSearchResult.round1Outcome;
    }
    if (directSearchResult.matched || effectiveFinalResultForShowcase.matched) {
      return 'verified_match';
    }
    return classifyRound1Outcome(directSearchResult);
  }, [directSearchResult, effectiveFinalResultForShowcase.matched]);

  // Reset sub-flow whenever a new sample result arrives
  const sampleFingerprint = `${directSearchResult.familyName || ''}|${
    directSearchResult.matched ? '1' : '0'
  }|${directSearchResult.requiresBlindDisambiguation ? '1' : '0'}|${simRound1Outcome}`;

  useEffect(() => {
    setSimCustomerStage('initial');
    setSimRound2VerifiedResult(null);
    setSimFlowResetKey((k) => k + 1);
  }, [sampleFingerprint]);

  // Switching back to Free resets the interactive post-upgrade stage
  useEffect(() => {
    if (simSubscriptionTier === 'free') {
      setSimCustomerStage('initial');
      setSimRound2VerifiedResult(null);
    }
  }, [simSubscriptionTier]);

  const simStateMode: DashboardStateMode =
    simSubscriptionTier === 'premium'
      ? DashboardStateMode.AnnualVip
      : simSubscriptionTier === 'basic'
      ? DashboardStateMode.State1Paid5Basic
      : DashboardStateMode.State2MatchedUnpaid;

  const baseCustomerResult =
    simRound2VerifiedResult ||
    (directSearchResult.requiresBlindDisambiguation
      ? directSearchResult
      : effectiveFinalResultForShowcase);

  const customerPreviewResult: LineageSearchResult = {
    ...baseCustomerResult,
    matched:
      simCustomerStage === 'b_verified_spine'
        ? true
        : baseCustomerResult.matched,
    requiresBlindDisambiguation:
      simCustomerStage === 'b_verified_spine'
        ? false
        : baseCustomerResult.requiresBlindDisambiguation,
    round1Outcome:
      simCustomerStage === 'b_verified_spine'
        ? 'verified_match'
        : simRound1Outcome,
    lineageConfirmationStatus:
      simCustomerStage === 'a_confirmed_my_world'
        ? 'confirmed_by_user'
        : simCustomerStage === 'a_disputed'
        ? 'disputed_by_user'
        : 'pending',
    clientName: firstName.trim() || baseCustomerResult.clientName || 'كريم',
    fatherName: fatherName.trim() || baseCustomerResult.fatherName || '',
    grandfatherName:
      grandfatherName.trim() || baseCustomerResult.grandfatherName || '',
    storytellingChoiceHistory:
      simStoryHistory.length > 0
        ? simStoryHistory
        : baseCustomerResult.storytellingChoiceHistory,
  };

  const simBaseForm: RegistrationFormState = useMemo(
    () => ({
      accountType: AccountLegalType.RecordKeeper,
      firstName: firstName.trim() || customerPreviewResult.clientName || 'كريم',
      fatherName: fatherName.trim() || customerPreviewResult.fatherName || '',
      grandfatherName:
        grandfatherName.trim() || customerPreviewResult.grandfatherName || '',
      familyName: customerPreviewResult.familyName || '',
      originCountry:
        activeSearchCountryForFilter ||
        customerPreviewResult.originCountry ||
        '',
      originRegion: customerPreviewResult.originRegion || '',
      tribeName: '',
      branchName: '',
      email: '',
      password: '',
      agreedToTerms: true,
    }),
    [
      activeSearchCountryForFilter,
      customerPreviewResult.clientName,
      customerPreviewResult.familyName,
      customerPreviewResult.fatherName,
      customerPreviewResult.grandfatherName,
      customerPreviewResult.originCountry,
      customerPreviewResult.originRegion,
      fatherName,
      firstName,
      grandfatherName,
    ]
  );

  const simUnlockedCapsules: string[] =
    simSubscriptionTier === 'premium'
      ? (customerPreviewResult.capsules || []).map((c) => c.id)
      : [];

  const isSubscribedPreview = simSubscriptionTier !== 'free';
  const activeTierMeta = isSubscribedPreview
    ? SIM_TWO_STATE_OPTIONS[1]
    : SIM_TWO_STATE_OPTIONS[0];

  const queryTimeMs =
    directSearchResult.query_time_ms ??
    effectiveFinalResultForShowcase.query_time_ms;
  const primarySourceOfTruth =
    directSearchResult.primary_source_of_truth ||
    effectiveFinalResultForShowcase.primary_source_of_truth;

  const handleResetCustomerPreviewStage = () => {
    setSimCustomerStage('initial');
    setSimRound2VerifiedResult(null);
    setSimFlowResetKey((k) => k + 1);
    void onResetStoryJourney();
  };

  const renderSection1CustomerExperience = () => {
    const familyLabel = customerPreviewResult.familyName || 'عائلتك';

    // -----------------------------------------------------------------------
    // 1) PRE-SUBSCRIPTION (الباقة المجانية) — VERBATIM OUTCOMES A / B / C ONLY
    //    ZERO narrowing questions before subscription!
    // -----------------------------------------------------------------------
    if (simSubscriptionTier === 'free') {
      if (simRound1Outcome === 'verified_match') {
        return (
          <div
            data-testid="sim-free-outcome-a"
            className="max-w-xl mx-auto my-2 rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] shadow-[0_14px_40px_-20px_rgba(31,31,28,0.12)] p-6 sm:p-9 text-center space-y-6"
          >
            <div className="space-y-2">
              <h4 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
                وجدنا اتصالاً موثوقاً
              </h4>
              <p className="text-sm sm:text-base text-[#1F1F1C]/75 leading-relaxed">
                يبدو أن عائلتك ترتبط ببيانات موجودة في جذوري
              </p>
            </div>

            {/* Small Vertical Locked Preview */}
            <div className="max-w-xs mx-auto flex flex-col items-center">
              <div className="w-full rounded-2xl bg-[#FAF7F2] border border-[#D97757]/60 px-5 py-3 text-center shadow-2xs">
                <span className="text-sm sm:text-base font-display font-extrabold text-[#1F1F1C]">
                  {familyLabel}
                </span>
              </div>

              <div
                aria-hidden="true"
                className="flex flex-col items-center py-1 text-[#D97757]/75"
              >
                <span className="w-px h-3.5 bg-[#D8C7B2]" />
                <ArrowDown className="w-4 h-4 -mt-1" />
              </div>

              <div className="w-full rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] px-5 py-3 flex items-center justify-between gap-3">
                <span className="text-xs sm:text-sm font-display font-extrabold text-[#C26D4A]">
                  [الطبقة المتصلة] مقفل
                </span>
                <span className="w-7 h-7 rounded-full bg-[#E8DED2] border border-[#D8C7B2] text-[#C26D4A] flex items-center justify-center shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                </span>
              </div>

              <div
                aria-hidden="true"
                className="flex flex-col items-center py-1 text-[#D97757]/55"
              >
                <span className="w-px h-3.5 bg-[#D8C7B2]" />
                <ArrowDown className="w-4 h-4 -mt-1" />
              </div>

              <div className="w-full rounded-2xl bg-[#F5F1E8]/80 border border-[#D8C7B2]/85 px-5 py-3 flex items-center justify-between gap-3">
                <span className="text-xs sm:text-sm font-display font-bold text-[#1F1F1C]/70">
                  [طبقة أعلى] مقفل
                </span>
                <span className="w-7 h-7 rounded-full bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C]/55 flex items-center justify-center shrink-0">
                  <Lock className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>

            <p className="text-sm sm:text-base text-[#1F1F1C]/80 leading-relaxed max-w-md mx-auto">
              أصبحت نتيجتك جاهزة للاكتشاف. قم بترقية حسابك للوصول إلى اتصالك
              النسبي ومعرفة أين يلتقي نسب عائلتك بما هو موثق في جذوري
            </p>

            <div className="max-w-sm mx-auto">
              <button
                type="button"
                onClick={() => onTierSwitch('premium')}
                className="w-full py-3.5 px-6 rounded-2xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm sm:text-base font-display font-extrabold transition-colors cursor-pointer shadow-xs"
              >
                اكتشف اتصالك
              </button>
            </div>
          </div>
        );
      }

      if (simRound1Outcome === 'potential_match') {
        return (
          <div
            data-testid="sim-free-outcome-b"
            className="max-w-xl mx-auto my-2 rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] shadow-[0_14px_40px_-20px_rgba(31,31,28,0.12)] p-6 sm:p-9 text-center space-y-6"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EFE6D8] border border-[#D8C7B2] text-[#D97757] flex items-center justify-center">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>

            <p className="text-base sm:text-lg font-display font-bold text-[#1F1F1C] leading-relaxed max-w-md mx-auto">
              وجدنا مؤشرات تستحق مزيداً من البحث. المعلومات المتاحة تشير إلى
              احتمال وجود اتصال، لكنها لا تكفي لتأكيده. ترقَّ لمواصلة العمل على
              مطابقة حالتك والبحث عن معلومات قد تساعد في الوصول إلى اتصال موثوق.
            </p>

            <div className="max-w-sm mx-auto">
              <button
                type="button"
                onClick={() => onTierSwitch('premium')}
                className="w-full py-3.5 px-6 rounded-2xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm sm:text-base font-display font-extrabold transition-colors cursor-pointer shadow-xs"
              >
                مواصلة البحث
              </button>
            </div>
          </div>
        );
      }

      // Outcome C — No Reliable Match (Free)
      return (
        <div
          data-testid="sim-free-outcome-c"
          className="max-w-xl mx-auto my-2 rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] shadow-[0_14px_40px_-20px_rgba(31,31,28,0.12)] p-6 sm:p-9 text-center space-y-6"
        >
          <div className="space-y-3 max-w-md mx-auto">
            <h4 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
              لم نتمكن من إثبات اتصال موثوق حتى الآن
            </h4>
            <p className="text-sm sm:text-base text-[#1F1F1C]/80 leading-relaxed">
              المعلومات المتاحة لم تكن كافية لإثبات اتصال في هذه المرحلة. يمكنك
              الترقية لإتاحة مراجعة إضافية لحالتك، وإدراجها ضمن الحالات التي
              يمكن لفريق البحث العمل عليها عند توفر معلومات أو مصادر مناسبة.
            </p>
          </div>

          <div className="max-w-sm mx-auto space-y-3">
            <button
              type="button"
              onClick={() => onTierSwitch('premium')}
              className="w-full py-3.5 px-6 rounded-2xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm sm:text-base font-display font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              إتاحة مراجعة إضافية
            </button>
            <p className="text-xs text-[#1F1F1C]/65 leading-relaxed">
              الترقية لا تضمن العثور على اتصال، وإنما تتيح مستوى أوسع من العمل
              على الحالة وفق المعلومات والمصادر المتاحة.
            </p>
          </div>
        </div>
      );
    }

    // -----------------------------------------------------------------------
    // 2) POST-SUBSCRIPTION (الباقة الأساسية / المميزة)
    // -----------------------------------------------------------------------

    // 2A. Landed in «عالمي — مساحتي» after confirming or completing flow
    if (
      simCustomerStage === 'a_confirmed_my_world' ||
      simCustomerStage === 'my_world'
    ) {
      return (
        <div
          data-testid="sim-my-world-landing-preview"
          className="max-w-xl mx-auto my-2 rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] shadow-[0_14px_40px_-20px_rgba(31,31,28,0.12)] p-6 sm:p-9 text-right space-y-5"
        >
          {simCustomerStage === 'a_confirmed_my_world' && (
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D97757]/45 px-4 py-3 flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#D97757] text-[#F5F1E8] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <span className="text-sm font-display font-extrabold text-[#1F1F1C]">
                تم تأكيد اتصالك النسبي.
              </span>
            </div>
          )}

          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] text-[#C26D4A] flex items-center justify-center shrink-0">
              <Home className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-xl font-display font-extrabold text-[#1F1F1C]">
                عالمي — مساحتي
              </h4>
              <p className="text-sm text-[#1F1F1C]/75 leading-relaxed">
                وصل العميل الآن إلى مساحته الخاصة في «عالمي» بتجربة{' '}
                <strong className="text-[#1F1F1C]">
                  الباقة الأساسية / المميزة
                </strong>{' '}
                لعائلة «{familyLabel}».
              </p>
            </div>
          </div>

          <div className="pt-1 flex justify-end">
            <button
              type="button"
              onClick={handleResetCustomerPreviewStage}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE6D8] border border-[#D8C7B2] text-xs font-extrabold text-[#2C221E] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#C26D4A]" />
              <span>العودة لمعاينة مسار العميل</span>
            </button>
          </div>
        </div>
      );
    }

    // 2B. Scenario A Disputed («✕ هذا ليس اتصالي» -> «سنراجع اتصال عائلتك»)
    if (simCustomerStage === 'a_disputed') {
      return (
        <PostUpgradeNarrativeFlow
          key={`sim-disputed-${simFlowResetKey}`}
          mode="scenario_a_disputed"
          baseForm={simBaseForm}
          result={customerPreviewResult}
          inlineEmbedded={true}
          skipSilentTicketWrites={true}
          onRound2VerifiedMatch={() => {}}
          onTriggerSilentTicket={() => {}}
          onContinueToMySpace={() => setSimCustomerStage('my_world')}
        />
      );
    }

    // 2C. Path A (Verified Match) OR Path B resolved to Verified Match -> «عمودي النسبي»
    if (
      simRound1Outcome === 'verified_match' ||
      simCustomerStage === 'b_verified_spine'
    ) {
      return (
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
          onSubmitStorytellingCustomAnswer={onSubmitStorytellingCustomAnswer}
          onResetStorytellingJourney={onResetStoryJourney}
          isAdvancingStoryStage={isSimAdvancingStory}
          loadingStoryChoiceId={simLoadingChoiceId}
          storyChoiceHistory={simStoryHistory}
          onConfirmVerifiedConnection={() => {
            window.setTimeout(() => {
              setSimCustomerStage('a_confirmed_my_world');
            }, 900);
          }}
          onDisputeVerifiedConnection={() => {
            setSimCustomerStage('a_disputed');
          }}
          onOpenMySpaceTab={() => setSimCustomerStage('a_confirmed_my_world')}
        />
      );
    }

    // 2D-Escalated: User escalated / skipped to end from Path B smart questions
    if (
      simStoryEscalatedNote &&
      simStoryHistory.length > 0 &&
      !customerPreviewResult.matched &&
      !customerPreviewResult.requiresBlindDisambiguation
    ) {
      return (
        <div
          data-testid="sim-path-b-escalated-closing"
          className="w-full max-w-xl mx-auto my-2 rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] shadow-[0_14px_40px_-20px_rgba(31,31,28,0.12)] p-6 sm:p-9 text-right space-y-6"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] flex items-center justify-center text-[#D97757]">
            <Sparkles className="w-6 h-6" />
          </div>

          <div className="space-y-3">
            <h4 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
              ما زلنا بحاجة إلى معلومات إضافية لتأكيد الاتصال.
            </h4>
            <p className="text-sm sm:text-base text-[#1F1F1C]/80 leading-relaxed">
              حفظنا المعلومات التي شاركتها، وسنراجع المعلومات والمصادر المتاحة
              للبحث عن أي معطيات تساعد على الوصول إلى اتصال موثوق لعائلة «
              {familyLabel}».
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => setSimCustomerStage('my_world')}
              className="w-full py-3.5 px-6 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm sm:text-base font-display font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              متابعة إلى عالمي
            </button>
          </div>
        </div>
      );
    }

    // 2D. Path B (Potential Match) -> Verbatim Intro + Live Candidate Chips & Smart Input + Closing
    if (simRound1Outcome === 'potential_match') {
      return (
        <PostUpgradeNarrativeFlow
          key={`sim-round2-${simFlowResetKey}`}
          mode="scenario_b_round2"
          baseForm={simBaseForm}
          result={customerPreviewResult}
          geo={{
            ip_country: activeSearchCountryForFilter || '',
            ip_city: customerPreviewResult.originRegion || '',
          }}
          inlineEmbedded={true}
          skipSilentTicketWrites={true}
          onSelectStorytellingOption={onSelectStorytellingOption}
          onSubmitStorytellingCustomAnswer={onSubmitStorytellingCustomAnswer}
          onResetStorytellingJourney={onResetStoryJourney}
          isAdvancingStoryStage={isSimAdvancingStory}
          loadingStoryChoiceId={simLoadingChoiceId}
          storyChoiceHistory={simStoryHistory}
          onRound2VerifiedMatch={(nextRes) => {
            setSimRound2VerifiedResult({
              ...nextRes,
              matched: true,
              requiresBlindDisambiguation: false,
              round1Outcome: 'verified_match',
              lineageConfirmationStatus: 'pending',
            });
            setSimCustomerStage('b_verified_spine');
          }}
          onTriggerSilentTicket={() => {}}
          onContinueToMySpace={() => setSimCustomerStage('my_world')}
        />
      );
    }

    // 2E. Path C (No Reliable Match) -> Direct Honest Review Screen (NO questions!)
    return (
      <PostUpgradeNarrativeFlow
        key={`sim-c-review-${simFlowResetKey}`}
        mode="scenario_c_review"
        baseForm={simBaseForm}
        result={customerPreviewResult}
        inlineEmbedded={true}
        skipSilentTicketWrites={true}
        onRound2VerifiedMatch={() => {}}
        onTriggerSilentTicket={() => {}}
        onContinueToMySpace={() => setSimCustomerStage('my_world')}
      />
    );
  };

  return (
    <div className="space-y-8" data-testid="simulator-workshop-results">
      {/* =====================================================================
          SECTION 1 (FULL WIDTH — TOP): معاينة شاشة العميل («عمودي النسبي» والرحلة)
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
                  معاينة شاشة العميل («عمودي النسبي»)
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

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            {simCustomerStage !== 'initial' && (
              <button
                type="button"
                onClick={handleResetCustomerPreviewStage}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FCF9F4] hover:bg-[#EFE6D8] border border-[#E2D5C3] text-xs font-extrabold text-[#2C221E] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#C26D4A]" />
                <span>إعادة الجولة</span>
              </button>
            )}

            {/* 2-State Segmented Toggle (Free Pre-Subscription vs Basic/Premium Post-Subscription) */}
            <div
              role="tablist"
              aria-label="تبديل حالة اشتراك معاينة العميل"
              data-testid="sim-tier-segmented-toggle"
              className="inline-flex flex-wrap sm:flex-nowrap items-center p-1 rounded-2xl bg-[#EFE6D8] border border-[#E2D5C3] gap-1"
            >
              {SIM_TWO_STATE_OPTIONS.map((opt) => {
                const isActive =
                  opt.id === 'free'
                    ? !isSubscribedPreview
                    : isSubscribedPreview;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    data-testid={`sim-tier-btn-${opt.id}`}
                    onClick={() => onTierSwitch(opt.targetTier)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-xs'
                        : 'text-[#2C221E]/75 hover:text-[#2C221E] hover:bg-[#FAF6EE]/70'
                    }`}
                  >
                    {opt.icon === 'lock' ? (
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Crown className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Exact Customer Flow View (Zero Technical Details) */}
        <div className="p-4 sm:p-6 bg-[#FAF6EE]/60">
          {renderSection1CustomerExperience()}
        </div>
      </section>

      {/* =====================================================================
          SECTION 2 (FULL WIDTH — BELOW SECTION 1): ما يظهر للباحث في مرصد البحوث
          1:1 Shared 4-Stage Research Workbench (Ticketless Simulation Mode)
      ===================================================================== */}
      <section
        data-testid="simulator-researcher-observatory-section"
        className="rounded-3xl border-2 border-[#D8C7B2] bg-[#F5F1E8] shadow-sm overflow-hidden"
      >
        {/* Quiet Section 2 Title Bar + Optional Ticket Conversion Trigger */}
        <div className="bg-[#FAF6EE] border-b border-[#E2D5C3] px-5 py-4 sm:px-6 flex flex-col gap-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#2C221E] text-[#FAF6EE] flex items-center justify-center shrink-0 shadow-xs">
                <Microscope className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-extrabold font-display text-[#2C221E]">
                  ما يظهر للباحث في «مرصد البحوث»
                </h3>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2C221E]/70">
                    <Database className="w-3.5 h-3.5 text-[#C26D4A]" />
                    <span>{formatPrimarySourceLabel(primarySourceOfTruth)}</span>
                  </span>
                  {typeof queryTimeMs === 'number' && (
                    <span
                      data-testid="sim-query-time-badge"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EFE6D8] border border-[#E2D5C3] text-[#2C221E] text-[11px] font-bold tabular-nums"
                    >
                      <Clock className="w-3 h-3 text-[#C26D4A]" />
                      <span>{queryTimeMs} ms</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quiet Optional Button to Convert Sample into a Real Ticket in مرصد البحوث */}
            <div
              data-testid="boslet-top-create-ticket-action-bar"
              className="flex flex-wrap items-center gap-2 self-start lg:self-auto"
            >
              {!createdAssignedTicketId ? (
                <button
                  type="button"
                  data-testid="top-create-assigned-ticket-btn"
                  disabled={isSavingAssignedTicket}
                  onClick={() => {
                    if (
                      activeResearchManagers.length > 0 &&
                      !showOptionalTicketDispatch
                    ) {
                      setShowOptionalTicketDispatch(true);
                    } else {
                      onCreateAssignedTicket();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FCF9F4] hover:bg-[#EFE6D8] border border-[#D8C7B2] text-[#2C221E] text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSavingAssignedTicket ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C26D4A]" />
                      <span>جاري التحويل...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5 text-[#C26D4A]" />
                      <span>تحويل العينة إلى تذكرة في مرصد البحوث</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="created-assigned-ticket-confirm-badge"
                  onClick={onOpenCreatedTicketInObservatory}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C26D4A] hover:bg-[#AE5D3D] text-[#FAF6EE] text-xs font-extrabold transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>تم إنشاء التذكرة — فتحها في مرصد البحوث</span>
                </button>
              )}
            </div>
          </div>

          {/* Optional Compact Assignee Picker (Only Revealed If Manager Clicks Convert to Ticket) */}
          {showOptionalTicketDispatch &&
            !createdAssignedTicketId &&
            activeResearchManagers.length > 0 && (
              <div className="pt-3 border-t border-[#E2D5C3] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex-1 max-w-xl">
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
                    label="إسناد التذكرة إلى مدير البحوث المختص:"
                    onSelectResearcher={onSelectAssigneeManager}
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowOptionalTicketDispatch(false)}
                    className="px-3 py-2 rounded-xl bg-[#FCF9F4] border border-[#D8C7B2] text-xs font-bold text-[#2C221E]/75 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    disabled={isSavingAssignedTicket}
                    onClick={onCreateAssignedTicket}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C26D4A] hover:bg-[#AE5D3D] text-[#FAF6EE] text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {isSavingAssignedTicket ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>تأكيد وإنشاء التذكرة</span>
                  </button>
                </div>
              </div>
            )}
        </div>

        {/* Exact 1:1 4-Stage Researcher Workbench (Ticketless Simulation Mode) */}
        <div
          data-testid="simulator-4stage-observatory-workbench"
          className="p-4 sm:p-6 bg-[#F5F1E8]"
        >
          {researcherObservatoryWorkbenchSlot}
        </div>
      </section>
    </div>
  );
};
