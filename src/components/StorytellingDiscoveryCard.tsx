import React from 'react';
import {
  ChevronLeft,
  Compass,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  LineageSearchResult,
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
  onResetJourney?: () => void;
  showChoiceIdForResearcher?: boolean;
  className?: string;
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
    title: 'لا أعرف تحديداً — أَحِل الملف لمرصد البحوث للتحقيق المرجعي',
    is_escalate: true,
  });

  return {
    stage: result.disambiguation_stage || 'STAGE_1_TRIBE_ROOT',
    chapter_badge: isGeoStage
      ? 'المحطة الثانية · بوصلة الديار والمنشأ'
      : 'المحطة الأولى · ملامح الأصل والقبيلة',
    step_number: isGeoStage ? 2 : 1,
    total_steps: 4,
    candidates_count:
      result.consensusClusterGroups?.length || legacyOpts.length,
    title: `رحلة ترجيح جذر عائلة (${result.familyName})`,
    question_ar: isGeoStage
      ? 'أيٌّ من هذه الحواضر أو الديار التاريخية يرتبط بذاكرة عائلتكم وموطنها القديم؟'
      : 'رصدت بوصلة جذوري أكثر من مسار تاريخي يحمل اسم عائلتكم؛ أيٌّ من هذه الأصول الأقرب لرواية العائلة؟',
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
  onResetJourney,
  showChoiceIdForResearcher = false,
  className = '',
}) => {
  const totalSteps = Math.max(4, modal.total_steps || 4);
  const currentStep = Math.max(
    1,
    Math.min(totalSteps, modal.step_number || choiceHistory.length + 1)
  );
  const chapterBadge =
    modal.chapter_badge || `المحطة ${currentStep} · استكشاف جذور (${familyName})`;
  const candidatesCount =
    typeof modal.candidates_count === 'number' && modal.candidates_count > 0
      ? modal.candidates_count
      : null;

  const primaryOptions = (modal.options || []).filter(
    (opt) => !opt.is_story_continue && !opt.is_escalate
  );
  const continueOptions = (modal.options || []).filter(
    (opt) => opt.is_story_continue && !opt.is_escalate
  );
  const escalateOptions = (modal.options || []).filter((opt) => opt.is_escalate);

  const stageKey = `${modal.stage || 'stage'}-${currentStep}-${primaryOptions.length}`;

  return (
    <div
      dir="rtl"
      data-testid="storytelling-discovery-card"
      className={`w-full rounded-3xl bg-[#FCF9F4] border border-[#E2D5C3] shadow-sm overflow-hidden text-right transition-all duration-300 ${className}`}
    >
      {/* Top Chapter & Progress Strip */}
      <div className="px-5 py-3.5 bg-[#FAF6EE] border-b border-[#E8DEC8] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#F4E6DC] border border-[#E5C9B6] text-[#9E4F2F] text-[11px] sm:text-xs font-display font-bold">
            <Compass className="w-3.5 h-3.5 text-[#C26D4A] shrink-0" />
            <span>{chapterBadge}</span>
          </span>

          {candidatesCount !== null && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#EFE6D8] border border-[#DFD1BE] text-[#5C4736] text-[11px] font-semibold tabular-nums">
              <Sparkles className="w-3 h-3 text-[#C26D4A] shrink-0" />
              <span>{candidatesCount} مسارات تاريخية قيد الترجيح</span>
            </span>
          )}
        </div>

        {/* 4-Dot Illuminated Progress Indicator */}
        <div
          className="flex items-center gap-1.5 shrink-0"
          aria-label={`المحطة ${currentStep} من ${totalSteps}`}
          title={`المحطة ${currentStep} من ${totalSteps}`}
        >
          {Array.from({ length: totalSteps }).map((_, idx) => {
            const dotStep = idx + 1;
            const isCurrent = dotStep === currentStep;
            const isCompleted = dotStep < currentStep;
            return (
              <span
                key={dotStep}
                className={`h-2 rounded-full transition-all duration-300 ${
                  isCurrent
                    ? 'w-6 bg-[#C26D4A] shadow-2xs'
                    : isCompleted
                    ? 'w-2 bg-[#C26D4A]/60'
                    : 'w-2 bg-[#DFD1BE]'
                }`}
              />
            );
          })}
          <span className="text-[11px] font-mono tabular-nums font-bold text-[#6E5A48] mr-1">
            {currentStep}/{totalSteps}
          </span>
        </div>
      </div>

      {/* Main Storytelling Stage Content with Smooth Transition */}
      <div
        key={stageKey}
        className="p-5 sm:p-6 space-y-4 relative transition-opacity duration-300"
      >
        {/* Previous Choices Breadcrumb (when traversing multiple stages) */}
        {choiceHistory.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EFE6D8]">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6E5A48]">
              <span className="font-bold text-[#5C4736]">مسار الرحلة:</span>
              {choiceHistory.map((entry, idx) => (
                <React.Fragment key={`${entry.choice_id}-${idx}`}>
                  <span className="px-2 py-0.5 rounded-lg bg-[#F5EFE6] border border-[#E4D7C5] text-[#2C221E] font-medium">
                    {entry.choice_title}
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
                <span>إعادة من البداية</span>
              </button>
            )}
          </div>
        )}

        {/* Station Title & Warm Narrative Question */}
        <div className="space-y-1.5">
          {modal.title && (
            <h3 className="text-base sm:text-lg font-display font-bold text-[#2C221E] leading-snug">
              {modal.title}
            </h3>
          )}
          {modal.question_ar && (
            <p className="text-xs sm:text-sm text-[#5C4736] leading-relaxed font-normal">
              {modal.question_ar}
            </p>
          )}
        </div>

        {/* Loading indicator during stage transition */}
        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[#F4E6DC]/60 border border-[#E5C9B6] text-xs font-semibold text-[#9E4F2F]">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>جاري قراءة المحطة التالية في بوصلة الأنساب...</span>
          </div>
        )}

        {/* Primary Interactive Option Cards (Unlimited count) */}
        <div className="space-y-2.5">
          {primaryOptions.map((option, idx) => {
            const isOptionLoading =
              isLoading && loadingChoiceId === option.choice_id;
            const subtitleText =
              option.subtitle_ar || option.geographic_scope || '';
            const consensusBadge = option.consensus_badge || option.badge || '';

            return (
              <button
                key={`${option.choice_id}-${idx}`}
                type="button"
                disabled={isLoading}
                onClick={() => onSelectOption(option)}
                data-testid={`storytelling-option-${idx}`}
                className={`w-full text-right rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 cursor-pointer group disabled:opacity-65 disabled:cursor-wait ${
                  isOptionLoading
                    ? 'bg-[#F4E6DC]/80 border-[#C26D4A] shadow-xs'
                    : 'bg-white hover:bg-[#FAF6EE] border-[#DFD1BE] hover:border-[#C26D4A] hover:shadow-xs'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm sm:text-[15px] font-display font-bold text-[#2C221E] group-hover:text-[#9E4F2F] transition-colors leading-snug">
                        {option.title}
                      </span>
                      {consensusBadge && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#F4E6DC]/80 border border-[#E5C9B6] text-[#9E4F2F] text-[10px] sm:text-[11px] font-semibold whitespace-nowrap">
                          {consensusBadge}
                        </span>
                      )}
                    </div>

                    {subtitleText && (
                      <p className="text-xs text-[#6E5A48] leading-relaxed">
                        {subtitleText}
                      </p>
                    )}

                    {showChoiceIdForResearcher && (
                      <div
                        dir="ltr"
                        className="text-[10px] font-mono text-[#7A6857] pt-0.5 truncate text-right"
                      >
                        choice_id: {option.choice_id}
                      </div>
                    )}
                  </div>

                  <span className="w-8 h-8 rounded-xl bg-[#FAF6EE] group-hover:bg-[#C26D4A] border border-[#E2D5C3] group-hover:border-[#C26D4A] text-[#6E5A48] group-hover:text-[#FAF6EE] flex items-center justify-center shrink-0 transition-colors mt-0.5">
                    {isOptionLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ChevronLeft className="w-4 h-4" />
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Calm Sandy Continue-to-Next-Stage Buttons (`is_story_continue`) */}
        {continueOptions.length > 0 && (
          <div className="space-y-2 pt-1">
            {continueOptions.map((option, idx) => {
              const isOptionLoading =
                isLoading && loadingChoiceId === option.choice_id;
              return (
                <button
                  key={`${option.choice_id}-continue-${idx}`}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onSelectOption(option)}
                  data-testid={`storytelling-continue-${idx}`}
                  className="w-full text-right rounded-xl px-4 py-3 bg-[#EFE6D8]/85 hover:bg-[#E7DAC6] border border-[#D8C7B2] text-[#2C221E] transition-colors cursor-pointer flex items-center justify-between gap-3 disabled:opacity-65 disabled:cursor-wait"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs sm:text-sm font-display font-bold text-[#2C221E]">
                      {option.title}
                    </div>
                    {option.subtitle_ar && (
                      <div className="text-[11px] text-[#6E5A48]">
                        {option.subtitle_ar}
                      </div>
                    )}
                    {showChoiceIdForResearcher && (
                      <div
                        dir="ltr"
                        className="text-[10px] font-mono text-[#7A6857] text-right"
                      >
                        choice_id: {option.choice_id}
                      </div>
                    )}
                  </div>
                  <span className="w-7 h-7 rounded-lg bg-[#FCF9F4] border border-[#D8C7B2] text-[#9E4F2F] flex items-center justify-center shrink-0">
                    {isOptionLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ChevronLeft className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Quiet Unobtrusive Bottom Link for Research Observatory Escalation (`is_escalate`) */}
        {escalateOptions.length > 0 && (
          <div className="pt-2 border-t border-[#EFE6D8] flex flex-col items-center justify-center gap-1 text-center">
            {escalateOptions.map((option, idx) => {
              const isOptionLoading =
                isLoading && loadingChoiceId === option.choice_id;
              return (
                <button
                  key={`${option.choice_id}-escalate-${idx}`}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onSelectOption(option)}
                  data-testid={`storytelling-escalate-${idx}`}
                  className="inline-flex items-center gap-1.5 py-1 px-2 text-xs font-medium text-[#7A6857] hover:text-[#9E4F2F] underline-offset-4 hover:underline transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isOptionLoading && (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  )}
                  <span>{option.title}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
