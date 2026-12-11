import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import {
  LineageSearchResult,
  RegistrationFormState,
  StorytellingChoiceHistoryEntry,
  StorytellingDisambiguationModal,
  StorytellingDisambiguationOption,
} from '../types/juthori';

interface StorytellingDiscoveryCardProps {
  familyName: string;
  modal: StorytellingDisambiguationModal;
  isLoading?: boolean;
  loadingChoiceId?: string | null;
  choiceHistory?: StorytellingChoiceHistoryEntry[];
  onSelectOption: (option: StorytellingDisambiguationOption) => void;
  onSubmitCustomAnswer?: (
    customText: string,
    modal: StorytellingDisambiguationModal
  ) => void | Promise<void>;
  onResetJourney?: () => void;
  showChoiceIdForResearcher?: boolean;
  /** When true, renders seamlessly inside an existing outer card without duplicate border/shadow */
  frameless?: boolean;
  className?: string;
}

/**
 * Strips parenthetical technical annotations or brackets so candidate choice chips
 * stay crisp and effortless to scan (e.g. `نجران`, `صعدة — باقم`, `همدان`, `مذحج`).
 */
export function cleanSmartChoiceChipLabel(raw?: string): string {
  if (!raw) return '';
  const stripped = raw
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s*\[[^\]]*\]\s*/g, ' ')
    .replace(/\s*\{[^}]*\}\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped || raw.trim();
}

function normalizeQuickArabic(input: string): string {
  return input
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/^ال/, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Maps a user's free-text clue from the smart question card onto the right
 * structured field of `/api/v1/juthori/lineage-search` based on the active stage/question.
 */
export function applyStorytellingCustomAnswerToForm(
  form: RegistrationFormState,
  customText: string,
  modal?: StorytellingDisambiguationModal | null
): {
  nextForm: RegistrationFormState;
  matchedOption?: StorytellingDisambiguationOption;
} {
  const trimmed = customText.trim();
  if (!trimmed) return { nextForm: form };

  const primaryOpts = (modal?.options || []).filter(
    (o) => !o.is_story_continue && !o.is_escalate
  );
  const normInput = normalizeQuickArabic(trimmed);
  const matchedOption = primaryOpts.find((opt) => {
    const cleanTitle = cleanSmartChoiceChipLabel(opt.title);
    const normTitle = normalizeQuickArabic(cleanTitle);
    return (
      normTitle === normInput ||
      (normInput.length >= 3 &&
        (normTitle.includes(normInput) || normInput.includes(normTitle)))
    );
  });

  const stageUpper = String(modal?.stage || '').toUpperCase();
  const textContext = `${modal?.title || ''} ${modal?.question_ar || ''} ${
    modal?.chapter_badge || ''
  }`;

  const isGeoStage =
    /GEO|LOC|REGION|ORIGIN|PLACE|CITY|VILLAGE/.test(stageUpper) ||
    /(منطقة|بلدة|قرية|وادي|موطن|محافظة|ديرة|مدينة|موضع)/.test(textContext);
  const isAncestorStage =
    /ANCEST|GRANDFATHER|FATHER|PATRONYM|LINEAGE_TOP/.test(stageUpper) ||
    /(جد|أجداد|الأجداد|سلف|الأب)/.test(textContext);
  const isBranchStage =
    /SUBTRIBE|BRANCH|FAKHDH|CLAN|BATN/.test(stageUpper) ||
    /(فرع|فخذ|بطن|عشيرة|حلف)/.test(textContext);
  const isTribeStage =
    /TRIBE|ROOT/.test(stageUpper) || /(قبيلة|قبائل)/.test(textContext);

  const nextForm: RegistrationFormState = { ...form };
  if (isGeoStage) {
    nextForm.originRegion = trimmed;
  } else if (isAncestorStage) {
    nextForm.grandfatherName = trimmed;
  } else if (isBranchStage) {
    nextForm.branchName = trimmed;
  } else if (isTribeStage) {
    nextForm.tribeName = trimmed;
  } else if (!nextForm.originRegion?.trim()) {
    nextForm.originRegion = trimmed;
  } else if (!nextForm.branchName?.trim()) {
    nextForm.branchName = trimmed;
  } else if (!nextForm.tribeName?.trim()) {
    nextForm.tribeName = trimmed;
  } else {
    nextForm.grandfatherName = trimmed;
  }

  return { nextForm, matchedOption };
}

/**
 * Synthesizes a StorytellingDisambiguationModal from legacy `disambiguationOptions`
 * when an older cached snapshot lacks a server-provided `disambiguation_modal`.
 */
export function resolveEffectiveStorytellingModal(
  result: LineageSearchResult
): StorytellingDisambiguationModal | null {
  if (
    result.disambiguation_modal &&
    Array.isArray(result.disambiguation_modal.options) &&
    result.disambiguation_modal.options.length > 0
  ) {
    return result.disambiguation_modal;
  }

  const legacyOpts = Array.isArray(result.disambiguationOptions)
    ? result.disambiguationOptions
    : [];
  if (legacyOpts.length === 0) return null;

  const isGeoStage = result.disambiguation_stage === 'STAGE_2_GEOGRAPHY';
  const mapped: StorytellingDisambiguationOption[] = legacyOpts.map((opt) => ({
    choice_id: opt.choice_id || opt.id,
    title: isGeoStage
      ? opt.geographicScope || opt.title
      : opt.originTribeLabel || opt.title,
    subtitle_ar: isGeoStage
      ? opt.originTribeLabel || opt.nearBranchHint || undefined
      : opt.subtitle_ar || opt.geographicScope || undefined,
    consensus_badge: opt.consensusBadge || opt.badge || undefined,
    badge: opt.badge,
    origin_tribe_label: opt.originTribeLabel,
    geographic_scope: opt.geographicScope,
    sources_count: opt.sourcesCount,
    is_story_continue: Boolean(opt.is_story_continue),
    is_escalate: Boolean(opt.is_escalate),
    is_consensus_winner: Boolean(opt.isConsensusWinner),
  }));

  mapped.push({
    choice_id: 'DONT_KNOW_ESCALATE',
    title: 'لا أعرف — الانتقال للخطوة التالية',
    is_escalate: true,
  });

  return {
    stage: result.disambiguation_stage || 'STAGE_1_TRIBE_ROOT',
    chapter_badge: isGeoStage ? 'الموطن والمنطقة' : 'لتضييق نطاق البحث',
    step_number: isGeoStage ? 2 : 1,
    total_steps: 4,
    title: 'لتضييق نطاق البحث',
    question_ar: isGeoStage
      ? 'ما المنطقة أو البلدة التي تعرف أن عائلتك ترجع إليها؟'
      : 'وجدنا مؤشرات قد تقود إلى اتصال موثوق، لكننا نحتاج إلى بعض المعلومات الإضافية للتمييز بين الاحتمالات المتاحة.',
    options: mapped,
  };
}

export const StorytellingDiscoveryCard: React.FC<
  StorytellingDiscoveryCardProps
> = ({
  familyName,
  modal,
  isLoading = false,
  loadingChoiceId = null,
  choiceHistory = [],
  onSelectOption,
  onSubmitCustomAnswer,
  onResetJourney,
  showChoiceIdForResearcher = false,
  frameless = false,
  className = '',
}) => {
  const [customInputText, setCustomInputText] = useState('');

  const totalSteps = Math.max(4, modal.total_steps || 4);
  const currentStep = Math.max(
    1,
    Math.min(totalSteps, modal.step_number || choiceHistory.length + 1)
  );
  const chapterBadge = cleanSmartChoiceChipLabel(
    modal.chapter_badge || `لتضييق نطاق البحث`
  );

  // Max 3 clean candidate choices from the server, rendered as effortless pill chips
  const primaryOptions = (modal.options || [])
    .filter((opt) => !opt.is_story_continue && !opt.is_escalate)
    .slice(0, 3);
  const continueOptions = (modal.options || []).filter(
    (opt) => opt.is_story_continue && !opt.is_escalate
  );
  const escalateOptions = (modal.options || []).filter((opt) => opt.is_escalate);

  // Single quiet skip / next-question text link (prioritize `is_story_continue`, else `is_escalate`)
  const singleSkipOption: StorytellingDisambiguationOption | null =
    continueOptions[0] || escalateOptions[0] || null;

  const stageKey = `${modal.stage || 'stage'}-${currentStep}-${primaryOptions.length}`;

  // Clear custom text input smoothly whenever the stage advances
  useEffect(() => {
    setCustomInputText('');
  }, [stageKey]);

  const handleCustomSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = customInputText.trim();
    if (!trimmed || isLoading) return;

    if (onSubmitCustomAnswer) {
      void onSubmitCustomAnswer(trimmed, modal);
      setCustomInputText('');
      return;
    }

    // Graceful fallback if parent only supplied `onSelectOption`
    const matched = primaryOptions.find(
      (opt) =>
        normalizeQuickArabic(cleanSmartChoiceChipLabel(opt.title)) ===
        normalizeQuickArabic(trimmed)
    );
    if (matched) {
      onSelectOption(matched);
    } else {
      onSelectOption({
        choice_id: `CUSTOM_USER_CLUE::${trimmed}`,
        title: trimmed,
      });
    }
    setCustomInputText('');
  };

  const skipLabel = singleSkipOption
    ? cleanSmartChoiceChipLabel(singleSkipOption.title) ||
      (singleSkipOption.is_story_continue
        ? 'لا أعرف — الانتقال للسؤال التالي'
        : 'لا أعرف تحديداً — تخطي')
    : '';

  const isSkipLoading =
    Boolean(singleSkipOption) &&
    isLoading &&
    loadingChoiceId === singleSkipOption?.choice_id;
  const isCustomSubmitting =
    isLoading &&
    Boolean(loadingChoiceId && loadingChoiceId.startsWith('CUSTOM_USER_CLUE'));

  return (
    <div
      dir="rtl"
      data-testid="storytelling-discovery-card"
      className={
        frameless
          ? `w-full text-right space-y-5 transition-all duration-300 ${className}`
          : `w-full rounded-3xl bg-[#FCF9F4] border border-[#E2D5C3] shadow-sm overflow-hidden text-right transition-all duration-300 ${className}`
      }
    >
      {/* Top Chapter & Progress Strip (Zero Technical Counts or Path Numbers) */}
      <div
        className={
          frameless
            ? 'pb-3.5 border-b border-[#EFE6D8] flex flex-wrap items-center justify-between gap-3'
            : 'px-5 py-3.5 bg-[#FAF6EE] border-b border-[#E8DEC8] flex flex-wrap items-center justify-between gap-3'
        }
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4E6DC] border border-[#E5C9B6] text-[#9E4F2F] text-[11px] sm:text-xs font-display font-bold">
            <Compass className="w-3.5 h-3.5 text-[#C26D4A] shrink-0" />
            <span>{chapterBadge || `جذور ${familyName}`}</span>
          </span>
        </div>

        {/* 4-Dot Illuminated Progress Indicator */}
        <div
          className="flex items-center gap-1.5 shrink-0"
          aria-label={`الخطوة ${currentStep} من ${totalSteps}`}
          title={`الخطوة ${currentStep} من ${totalSteps}`}
        >
          {Array.from({ length: totalSteps }).map((_, idx) => {
            const dotStep = idx + 1;
            const isCurrent = dotStep === currentStep;
            const isCompleted = dotStep < currentStep;
            return (
              <span
                key={dotStep}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  isCurrent
                    ? 'w-5 bg-[#C26D4A]'
                    : isCompleted
                    ? 'w-1.5 bg-[#C26D4A]/55'
                    : 'w-1.5 bg-[#DFD1BE]'
                }`}
              />
            );
          })}
          <span className="text-[11px] font-mono tabular-nums font-bold text-[#6E5A48] mr-1">
            {currentStep}/{totalSteps}
          </span>
        </div>
      </div>

      {/* Main Smart Question Content */}
      <div
        key={stageKey}
        className={
          frameless
            ? 'space-y-5 relative transition-opacity duration-300'
            : 'p-5 sm:p-6 space-y-5 relative transition-opacity duration-300'
        }
      >
        {/* Previous Choices Breadcrumb (when traversing multiple stages) */}
        {choiceHistory.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFE6D8]">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6E5A48]">
              {choiceHistory.map((entry, idx) => (
                <React.Fragment key={`${entry.choice_id}-${idx}`}>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F5EFE6] border border-[#E4D7C5] text-[#2C221E] font-medium">
                    {cleanSmartChoiceChipLabel(entry.choice_title)}
                  </span>
                  {idx < choiceHistory.length - 1 && (
                    <span className="text-[#C26D4A]">←</span>
                  )}
                </React.Fragment>
              ))}
            </div>
            {onResetJourney && (
              <button
                type="button"
                disabled={isLoading}
                onClick={onResetJourney}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9E4F2F] hover:text-[#2C221E] transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3 h-3" />
                <span>البدء من جديد</span>
              </button>
            )}
          </div>
        )}

        {/* Calm Question Copy */}
        <div className="space-y-1.5">
          {modal.question_ar ? (
            <h3 className="text-lg sm:text-xl font-display font-extrabold text-[#2C221E] leading-snug">
              {modal.question_ar}
            </h3>
          ) : modal.title ? (
            <h3 className="text-lg sm:text-xl font-display font-extrabold text-[#2C221E] leading-snug">
              {modal.title}
            </h3>
          ) : null}
          {modal.question_ar &&
            modal.title &&
            cleanSmartChoiceChipLabel(modal.title) !==
              cleanSmartChoiceChipLabel(modal.question_ar) &&
            modal.title.trim() !== 'لتضييق نطاق البحث' && (
              <p className="text-xs sm:text-sm text-[#6E5A48] leading-relaxed">
                {cleanSmartChoiceChipLabel(modal.title)}
              </p>
            )}
        </div>

        {/* Loading indicator during stage transition */}
        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[#F4E6DC]/60 border border-[#E5C9B6] text-xs font-semibold text-[#9E4F2F]">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>جارٍ مواصلة المطابقة والتحقق من المعلومات...</span>
          </div>
        )}

        {/* 1. Clean Candidate Pill / Choice Chips (Max 3, zero technical badges or parentheses) */}
        {primaryOptions.length > 0 && (
          <div
            data-testid="storytelling-choice-chips"
            className="flex flex-wrap items-center gap-2.5"
          >
            {primaryOptions.map((option, idx) => {
              const isOptionLoading =
                isLoading && loadingChoiceId === option.choice_id;
              const chipLabel = cleanSmartChoiceChipLabel(option.title);

              return (
                <button
                  key={`${option.choice_id}-${idx}`}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onSelectOption(option)}
                  data-testid={`storytelling-option-${idx}`}
                  className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-display font-bold border transition-all duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
                    isOptionLoading
                      ? 'bg-[#F4E6DC] border-[#C26D4A] text-[#9E4F2F] shadow-2xs'
                      : 'bg-white hover:bg-[#FAF6EE] border-[#D8C7B2] hover:border-[#C26D4A] text-[#2C221E] hover:text-[#9E4F2F] shadow-[0_2px_8px_-5px_rgba(44,34,30,0.18)]'
                  }`}
                >
                  {isOptionLoading && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C26D4A] shrink-0" />
                  )}
                  <span>{chipLabel}</span>
                  {showChoiceIdForResearcher && (
                    <span
                      dir="ltr"
                      className="text-[10px] font-mono text-[#7A6857]/80"
                    >
                      {option.choice_id}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* 2. Lightweight Optional Free-Text Input directly below the chips */}
        <form
          onSubmit={handleCustomSubmit}
          data-testid="storytelling-custom-input-form"
          className="flex items-center gap-2 pt-0.5"
        >
          <input
            type="text"
            value={customInputText}
            onChange={(e) => setCustomInputText(e.target.value)}
            disabled={isLoading}
            placeholder="أو اكتب ما تعرفه هنا..."
            aria-label="أو اكتب ما تعرفه هنا"
            className="flex-1 min-w-0 rounded-2xl bg-[#FDFBF7] border border-[#DFD1BE] focus:border-[#C26D4A] focus:bg-white focus:outline-none px-4 py-2.5 text-sm text-[#2C221E] placeholder:text-[#7A6857]/65 transition-colors disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isLoading || !customInputText.trim()}
            data-testid="storytelling-custom-submit-btn"
            className="inline-flex items-center justify-center gap-1.5 shrink-0 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-display font-bold bg-[#C26D4A] hover:bg-[#A85838] text-[#FAF6EE] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs"
          >
            {isCustomSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <>
                <span>تأكيد</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </form>

        {/* 3. Single Quiet Skip / Next-Question Text Link (`is_story_continue` or `is_escalate`) */}
        {singleSkipOption && (
          <div className="pt-1 flex justify-center text-center">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => onSelectOption(singleSkipOption)}
              data-testid={
                singleSkipOption.is_story_continue
                  ? 'storytelling-continue-0'
                  : 'storytelling-escalate-0'
              }
              className="inline-flex items-center gap-1.5 py-1 px-2 text-xs font-medium text-[#7A6857] hover:text-[#9E4F2F] underline-offset-4 hover:underline transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSkipLoading && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>{skipLabel}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
