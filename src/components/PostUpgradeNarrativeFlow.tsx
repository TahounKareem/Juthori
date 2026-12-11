import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Loader2,
  Sparkles,
} from 'lucide-react';
import {
  LineageSearchResult,
  RegistrationFormState,
  Round2NarrowingAnswers,
  SilentInternalTicketCaseType,
  StorytellingChoiceHistoryEntry,
  StorytellingDisambiguationModal,
  StorytellingDisambiguationOption,
} from '../types/juthori';
import {
  generateRound2NarrowingQuestions,
  runRound2LineageNarrowing,
} from '../utils/lineageEngine';
import { JuthoriLogo } from './JuthoriLogo';
import {
  StorytellingDiscoveryCard,
  resolveEffectiveStorytellingModal,
} from './StorytellingDiscoveryCard';

export type PostUpgradeNarrativeMode =
  | 'scenario_b_round2'
  | 'scenario_c_review'
  | 'scenario_a_disputed';

interface PostUpgradeNarrativeFlowProps {
  mode: PostUpgradeNarrativeMode;
  baseForm: RegistrationFormState;
  result: LineageSearchResult;
  geo?: { ip_country: string; ip_city: string };
  onRound2VerifiedMatch: (
    nextResult: LineageSearchResult,
    testedCriteria: string[]
  ) => void;
  onTriggerSilentTicket: (
    caseType: SilentInternalTicketCaseType,
    params: {
      result: LineageSearchResult;
      round2Answers?: Round2NarrowingAnswers;
      testedCriteria: string[];
    }
  ) => Promise<void> | void;
  onContinueToMySpace: () => void;
  /** When true, renders inline inside Simulator Section 1 without fixed full-screen overlay */
  inlineEmbedded?: boolean;
  /** When true, skips firing live silent tickets to Firestore (for simulator preview) */
  skipSilentTicketWrites?: boolean;
  /** Live server storytelling handlers for Scenario B candidate chips + free-text clue */
  onSelectStorytellingOption?: (
    option: StorytellingDisambiguationOption
  ) => void | Promise<void>;
  onSubmitStorytellingCustomAnswer?: (
    customText: string,
    modal: StorytellingDisambiguationModal
  ) => void | Promise<void>;
  onResetStorytellingJourney?: () => void | Promise<void>;
  isAdvancingStoryStage?: boolean;
  loadingStoryChoiceId?: string | null;
  storyChoiceHistory?: StorytellingChoiceHistoryEntry[];
}

type Round2Stage =
  | 'intro'
  | 'questions'
  | 'completed'
  | 'running'
  | 'unresolved_b'
  | 'unresolved_c';

export const PostUpgradeNarrativeFlow: React.FC<
  PostUpgradeNarrativeFlowProps
> = ({
  mode,
  baseForm,
  result,
  geo,
  onRound2VerifiedMatch,
  onTriggerSilentTicket,
  onContinueToMySpace,
  inlineEmbedded = false,
  skipSilentTicketWrites = false,
  onSelectStorytellingOption,
  onSubmitStorytellingCustomAnswer,
  onResetStorytellingJourney,
  isAdvancingStoryStage = false,
  loadingStoryChoiceId = null,
  storyChoiceHistory = [],
}) => {
  const questions = useMemo(
    () =>
      generateRound2NarrowingQuestions({
        grandfatherName: baseForm.grandfatherName || result.grandfatherName,
        originRegion: baseForm.originRegion || result.originRegion,
        tribeName: baseForm.tribeName,
        branchName: baseForm.branchName || result.rootBranchName,
        result,
      }),
    [
      baseForm.branchName,
      baseForm.grandfatherName,
      baseForm.originRegion,
      baseForm.tribeName,
      result,
    ]
  );

  const [round2Stage, setRound2Stage] = useState<Round2Stage>('intro');
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Round2NarrowingAnswers>({
    highestKnownAncestor: result.round2Answers?.highestKnownAncestor || '',
    preciseOriginLocality: result.round2Answers?.preciseOriginLocality || '',
    familyBranchOrSubtribe: result.round2Answers?.familyBranchOrSubtribe || '',
    alternateFamilyName: result.round2Answers?.alternateFamilyName || '',
  });

  // Ensure Scenario C fires its silent internal research ticket exactly once on entry
  const scenarioCTicketFiredRef = useRef<boolean>(false);
  useEffect(() => {
    if (
      mode !== 'scenario_c_review' ||
      scenarioCTicketFiredRef.current ||
      skipSilentTicketWrites
    ) {
      return;
    }
    scenarioCTicketFiredRef.current = true;
    const baselineCriteria: string[] = [
      `اسم العائلة: ${baseForm.familyName || result.familyName}`,
    ];
    if (baseForm.originRegion || result.originRegion) {
      baselineCriteria.push(
        `الموطن: ${baseForm.originRegion || result.originRegion}`
      );
    }
    if (baseForm.originCountry || result.originCountry) {
      baselineCriteria.push(
        `الدولة: ${baseForm.originCountry || result.originCountry}`
      );
    }
    if (baseForm.branchName) {
      baselineCriteria.push(`الفرع / القبيلة المدخلة: ${baseForm.branchName}`);
    }
    void onTriggerSilentTicket('C_NO_RELIABLE_MATCH', {
      result,
      testedCriteria: baselineCriteria,
    });
  }, [
    baseForm.branchName,
    baseForm.familyName,
    baseForm.originCountry,
    baseForm.originRegion,
    mode,
    onTriggerSilentTicket,
    result,
    skipSilentTicketWrites,
  ]);

  const activeQuestion = questions[currentQuestionIdx];
  const liveStoryModal = useMemo(
    () =>
      result.requiresBlindDisambiguation
        ? resolveEffectiveStorytellingModal(result)
        : null,
    [result]
  );

  // Sync live server storytelling resolution when user completes candidate chips / custom input
  useEffect(() => {
    if (
      mode !== 'scenario_b_round2' ||
      round2Stage !== 'questions' ||
      !onSelectStorytellingOption
    ) {
      return;
    }
    if (!result.requiresBlindDisambiguation && result.matched) {
      onRound2VerifiedMatch(result, []);
    } else if (
      !result.requiresBlindDisambiguation &&
      !result.matched &&
      storyChoiceHistory.length > 0
    ) {
      setRound2Stage('unresolved_b');
    }
  }, [
    mode,
    onRound2VerifiedMatch,
    onSelectStorytellingOption,
    result,
    round2Stage,
    storyChoiceHistory.length,
  ]);

  const handleAdvanceQuestion = (skipCurrent = false) => {
    if (skipCurrent && activeQuestion) {
      setAnswers((prev) => ({
        ...prev,
        [activeQuestion.id]: '',
      }));
    }
    if (currentQuestionIdx + 1 < questions.length) {
      setCurrentQuestionIdx((idx) => idx + 1);
    } else {
      setRound2Stage('completed');
    }
  };

  const handleRunRound2Matching = async () => {
    setRound2Stage('running');
    try {
      const outcomeRes = await runRound2LineageNarrowing({
        baseForm,
        previousResult: result,
        answers,
        geo,
      });

      if (outcomeRes.outcome === 'verified_match') {
        onRound2VerifiedMatch(outcomeRes.result, outcomeRes.testedCriteria);
        return;
      }

      if (outcomeRes.outcome === 'potential_match') {
        if (!skipSilentTicketWrites) {
          await Promise.resolve(
            onTriggerSilentTicket('B_UNRESOLVED', {
              result: outcomeRes.result,
              round2Answers: outcomeRes.result.round2Answers,
              testedCriteria: outcomeRes.testedCriteria,
            })
          );
        }
        setRound2Stage('unresolved_b');
        return;
      }

      if (!skipSilentTicketWrites) {
        await Promise.resolve(
          onTriggerSilentTicket('C_NO_RELIABLE_MATCH', {
            result: outcomeRes.result,
            round2Answers: outcomeRes.result.round2Answers,
            testedCriteria: outcomeRes.testedCriteria,
          })
        );
      }
      setRound2Stage('unresolved_c');
    } catch {
      if (!skipSilentTicketWrites) {
        await Promise.resolve(
          onTriggerSilentTicket('B_UNRESOLVED', {
            result,
            round2Answers: answers,
            testedCriteria: [
              `اسم العائلة: ${baseForm.familyName || result.familyName}`,
            ],
          })
        );
      }
      setRound2Stage('unresolved_b');
    }
  };

  const renderCardBody = () => {
    // -------------------------------------------------------------------------
    // SCENARIO A DISPUTED («✕ هذا ليس اتصالي»)
    // -------------------------------------------------------------------------
    if (mode === 'scenario_a_disputed') {
      return (
        <div
          data-testid="post-upgrade-scenario-a-disputed"
          className="space-y-6 text-right"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] flex items-center justify-center text-[#D97757]">
            <BookOpen className="w-6 h-6" />
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
              سنراجع اتصال عائلتك
            </h1>
            <p className="text-sm sm:text-base text-[#1F1F1C]/80 leading-relaxed">
              لم نتمكن من تأكيد أن هذا الاتصال يخص عائلتك. سنراجع المعلومات
              والمصادر المتاحة للبحث عن معطيات قد تساعد على الوصول إلى اتصال
              موثوق.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={onContinueToMySpace}
              className="w-full py-3.5 px-6 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm sm:text-base font-display font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              متابعة إلى عالمي
            </button>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // SCENARIO C (NO RELIABLE MATCH — DIRECT HONEST REVIEW SCREEN)
    // -------------------------------------------------------------------------
    if (mode === 'scenario_c_review') {
      return (
        <div
          data-testid="post-upgrade-scenario-c-review"
          className="space-y-6 text-right"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] flex items-center justify-center text-[#D97757]">
            <BookOpen className="w-6 h-6" />
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
              مراجعة اتصال عائلتك
            </h1>
            <p className="text-sm sm:text-base text-[#1F1F1C]/85 leading-relaxed">
              لم نتمكن من إثبات اتصال موثوق بالمعلومات المتاحة حتى الآن. تمت
              إتاحة مراجعة إضافية لحالتك، وسنراجع المعلومات والمصادر المتاحة
              للبحث عن أي معطيات قد تساعد في الوصول إلى اتصال موثوق.
            </p>
          </div>

          <div className="rounded-xl bg-[#FAF7F2] border border-[#E8DED2] px-4 py-3 text-xs text-[#1F1F1C]/70 leading-relaxed">
            هذه المراجعة لا تضمن العثور على اتصال، لكنها تتيح لنا العمل على
            حالتك وفق المعلومات والمصادر المتاحة.
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={onContinueToMySpace}
              className="w-full py-3.5 px-6 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm sm:text-base font-display font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              متابعة إلى عالمي
            </button>
          </div>
        </div>
      );
    }

    // -------------------------------------------------------------------------
    // SCENARIO B (POTENTIAL MATCH — ROUND 2 SMART NARROWING QUESTIONS)
    // -------------------------------------------------------------------------
    if (round2Stage === 'intro') {
      return (
        <div
          data-testid="post-upgrade-scenario-b-intro"
          className="space-y-6 text-right"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] flex items-center justify-center text-[#D97757]">
            <Compass className="w-6 h-6" />
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
              لتضييق نطاق البحث
            </h1>
            <p className="text-sm sm:text-base text-[#1F1F1C]/85 leading-relaxed">
              وجدنا مؤشرات قد تقود إلى اتصال موثوق، لكننا نحتاج إلى بعض المعلومات
              الإضافية للتمييز بين الاحتمالات المتاحة.
            </p>
            <p className="text-sm sm:text-base text-[#1F1F1C]/75 leading-relaxed">
              سنطرح عليك بعض الأسئلة القصيرة بناءً على المعلومات التي نحتاجها
              لمواصلة المطابقة.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                setCurrentQuestionIdx(0);
                setRound2Stage('questions');
              }}
              className="w-full py-3.5 px-6 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm sm:text-base font-display font-extrabold transition-colors cursor-pointer shadow-xs inline-flex items-center justify-center gap-2"
            >
              <span>لنبدأ</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      );
    }

    if (round2Stage === 'questions') {
      // Live server candidate chips + optional free-text input + single quiet skip link
      if (liveStoryModal && onSelectStorytellingOption) {
        return (
          <div data-testid="post-upgrade-scenario-b-live-chips">
            <StorytellingDiscoveryCard
              frameless={true}
              familyName={baseForm.familyName || result.familyName || 'عائلتك'}
              modal={liveStoryModal}
              isLoading={isAdvancingStoryStage}
              loadingChoiceId={loadingStoryChoiceId}
              choiceHistory={
                storyChoiceHistory.length > 0
                  ? storyChoiceHistory
                  : result.storytellingChoiceHistory || []
              }
              onSelectOption={onSelectStorytellingOption}
              onSubmitCustomAnswer={onSubmitStorytellingCustomAnswer}
              onResetJourney={onResetStorytellingJourney}
            />
          </div>
        );
      }

      if (!activeQuestion) return null;

      const currentVal = String(answers[activeQuestion.id] || '');
      const isLastQuestion = currentQuestionIdx + 1 >= questions.length;
      return (
        <div
          data-testid={`post-upgrade-scenario-b-question-${currentQuestionIdx}`}
          className="space-y-5 text-right"
        >
          {/* Quiet step progress indicator */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-display font-bold text-[#1F1F1C]/65">
              <span>
                السؤال {currentQuestionIdx + 1} من {questions.length}
              </span>
              {currentQuestionIdx > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentQuestionIdx((idx) => Math.max(0, idx - 1))
                  }
                  className="inline-flex items-center gap-1 text-[#1F1F1C]/70 hover:text-[#1F1F1C] cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>السابق</span>
                </button>
              )}
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#E8DED2] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#C26D4A] transition-all duration-300"
                style={{
                  width: `${Math.round(
                    ((currentQuestionIdx + 1) / questions.length) * 100
                  )}%`,
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#2C221E] leading-snug">
              {activeQuestion.questionAr}
            </h2>
          </div>

          {/* Lightweight optional text input + small confirm button */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAdvanceQuestion(false);
            }}
            className="flex items-center gap-2"
          >
            <input
              id={`round2-field-${activeQuestion.id}`}
              type="text"
              value={currentVal}
              onChange={(e) =>
                setAnswers((prev) => ({
                  ...prev,
                  [activeQuestion.id]: e.target.value,
                }))
              }
              placeholder="أو اكتب ما تعرفه هنا..."
              aria-label={activeQuestion.inputLabelAr}
              autoFocus
              className="flex-1 min-w-0 rounded-2xl bg-[#FDFBF7] border border-[#DFD1BE] focus:border-[#C26D4A] focus:bg-white focus:outline-none px-4 py-2.5 text-sm text-[#2C221E] placeholder:text-[#7A6857]/65 transition-colors"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 shrink-0 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-display font-bold bg-[#C26D4A] hover:bg-[#A85838] text-[#FAF6EE] transition-colors cursor-pointer shadow-2xs"
            >
              <span>{isLastQuestion ? 'متابعة' : 'تأكيد'}</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Single quiet skip / next-question text link */}
          <div className="pt-1 flex justify-center text-center">
            <button
              type="button"
              onClick={() => handleAdvanceQuestion(true)}
              className="inline-flex items-center gap-1.5 py-1 px-2 text-xs font-medium text-[#7A6857] hover:text-[#9E4F2F] underline-offset-4 hover:underline transition-colors cursor-pointer"
            >
              <span>
                {isLastQuestion
                  ? 'لا أعرف تحديداً — تخطي'
                  : 'لا أعرف — الانتقال للسؤال التالي'}
              </span>
            </button>
          </div>
        </div>
      );
    }

    if (round2Stage === 'completed') {
      return (
        <div
          data-testid="post-upgrade-scenario-b-completed"
          className="space-y-6 text-right"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] flex items-center justify-center text-[#D97757]">
            <CheckCircle2 className="w-6 h-6" />
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
              اكتملت المعلومات الإضافية
            </h1>
            <p className="text-sm sm:text-base text-[#1F1F1C]/80 leading-relaxed">
              سنستخدم هذه المعلومات لمواصلة المطابقة والتحقق من الاحتمالات
              والمصادر المتاحة.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleRunRound2Matching}
              className="w-full py-3.5 px-6 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm sm:text-base font-display font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              متابعة
            </button>
          </div>
        </div>
      );
    }

    if (round2Stage === 'running') {
      return (
        <div
          data-testid="post-upgrade-scenario-b-running"
          className="py-8 text-center space-y-4"
        >
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] flex items-center justify-center text-[#D97757]">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-display font-extrabold text-[#1F1F1C]">
              جارٍ التحقق من المعلومات الإضافية…
            </h2>
            <p className="text-sm text-[#1F1F1C]/70">
              نراجع الاحتمالات والمصادر المتاحة في ضوء ما أضفته لتضييق نطاق
              المطابقة.
            </p>
          </div>
        </div>
      );
    }

    if (round2Stage === 'unresolved_b') {
      return (
        <div
          data-testid="post-upgrade-scenario-b-unresolved"
          className="space-y-6 text-right"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] flex items-center justify-center text-[#D97757]">
            <Sparkles className="w-6 h-6" />
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
              ما زلنا بحاجة إلى معلومات إضافية لتأكيد الاتصال.
            </h1>
            <p className="text-sm sm:text-base text-[#1F1F1C]/80 leading-relaxed">
              حفظنا المعلومات التي شاركتها، وسنراجع المعلومات والمصادر المتاحة
              للبحث عن أي معطيات تساعد على الوصول إلى اتصال موثوق لعائلة «
              {baseForm.familyName || result.familyName}».
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={onContinueToMySpace}
              className="w-full py-3.5 px-6 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm sm:text-base font-display font-extrabold transition-colors cursor-pointer shadow-xs"
            >
              متابعة إلى عالمي
            </button>
          </div>
        </div>
      );
    }

    // unresolved_c
    return (
      <div
        data-testid="post-upgrade-scenario-b-no-reliable-match"
        className="space-y-6 text-right"
      >
        <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] flex items-center justify-center text-[#D97757]">
          <BookOpen className="w-6 h-6" />
        </div>

        <div className="space-y-3">
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
            لم نتمكن من إثبات اتصال موثوق حتى الآن.
          </h1>
          <p className="text-sm sm:text-base text-[#1F1F1C]/80 leading-relaxed">
            تم حفظ المعلومات التي شاركتها، وتظل إمكانية إعادة المراجعة متاحة
            مستقبلاً عند توفر معلومات أو مصادر جديدة.
          </p>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={onContinueToMySpace}
            className="w-full py-3.5 px-6 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm sm:text-base font-display font-extrabold transition-colors cursor-pointer shadow-xs"
          >
            متابعة إلى عالمي
          </button>
        </div>
      </div>
    );
  };

  if (inlineEmbedded) {
    return (
      <div
        dir="rtl"
        data-testid="post-upgrade-inline-card"
        className="w-full max-w-xl mx-auto my-2 rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] shadow-[0_14px_40px_-20px_rgba(31,31,28,0.12)] p-6 sm:p-9"
      >
        {renderCardBody()}
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[120] bg-[#F5F1E8] overflow-y-auto flex flex-col"
    >
      {/* Calm Heritage Top Bar */}
      <header className="w-full border-b border-[#E8DED2] bg-[#FAF7F2]/90 backdrop-blur-xs">
        <div className="max-w-3xl mx-auto px-5 py-4 flex items-center justify-between">
          <JuthoriLogo size="sm" />
          <span className="text-xs font-display font-bold text-[#1F1F1C]/65">
            عائلة {baseForm.familyName || result.familyName}
          </span>
        </div>
      </header>

      {/* Centered Serene Editorial Card */}
      <main className="flex-1 flex items-center justify-center px-5 py-10 sm:py-14">
        <div className="w-full max-w-xl rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] shadow-[0_14px_40px_-20px_rgba(31,31,28,0.14)] p-7 sm:p-10">
          {renderCardBody()}
        </div>
      </main>
    </div>
  );
};
