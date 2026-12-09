import React, { useEffect, useRef, useState } from 'react';
import { forceScrollToTop } from '../utils/scrollToTop';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { JuthoriLogo } from './JuthoriLogo';
import {
  LegalDocumentType,
  TermsAndPrivacyModal,
} from './TermsAndPrivacyModal';
import {
  ORIGIN_COUNTRY_OPTIONS,
  REST_OF_WORLD_COUNTRY,
  normalizeCountryName,
} from '../data/arabCountries';
import {
  LineageSearchResult,
  RegistrationFormState,
  Round1MatchOutcome,
} from '../types/juthori';
import {
  BillingCycle,
  SUBSCRIPTION_PLANS,
  formatPlanPriceUsd,
  getPlanPriceUsd,
} from '../config/subscriptionPlans';
import {
  PASSWORD_POLICY_ERROR_AR,
  PASSWORD_REQUIREMENT_ITEMS,
  evaluatePasswordPolicy,
} from '../utils/passwordValidation';
import type { SelectedPlanIntent } from './LandingPage';
import { LiveBillingSubscription } from '../services/billingService';
import { InviteCodeRedeemPanel } from './InviteCodeRedeemPanel';

export interface OnboardingRound1ExecutionResult {
  outcome: Round1MatchOutcome;
  result: LineageSearchResult;
}

interface OnboardingJourneyFlowProps {
  form: RegistrationFormState;
  onChangeForm: React.Dispatch<React.SetStateAction<RegistrationFormState>>;
  detectedCountry?: string;
  onManualCountryChange?: () => void;
  onBackToLanding: () => void;
  onOpenLogin: () => void;
  onExecuteRound1Signup: (params: {
    formSnapshot: RegistrationFormState;
    email: string;
    password: string;
  }) => Promise<OnboardingRound1ExecutionResult>;
  onGoogleRound1Signup?: (params: {
    formSnapshot: RegistrationFormState;
  }) => Promise<OnboardingRound1ExecutionResult | null>;
  onSelectPaidPlan: (intent: SelectedPlanIntent) => void;
  onContinueFreeToMySpace: () => void;
  userId?: string;
  onSubscriptionActivated?: (
    subscription: LiveBillingSubscription,
    messageAr?: string
  ) => void;
}

type JourneyStage = 'step_1_form' | 'step_2_searching' | 'step_3_result' | 'step_4_plans';

const MIN_SEARCH_DWELL_MS = 2200;

export const OnboardingJourneyFlow: React.FC<OnboardingJourneyFlowProps> = ({
  form,
  onChangeForm,
  detectedCountry,
  onManualCountryChange,
  onBackToLanding,
  onOpenLogin,
  onExecuteRound1Signup,
  onSelectPaidPlan,
  onContinueFreeToMySpace,
  userId = '',
  onSubscriptionActivated,
}) => {
  const [stage, setStage] = useState<JourneyStage>('step_1_form');
  const [showOptionalTribeDrawer, setShowOptionalTribeDrawer] = useState<boolean>(
    () => Boolean(form.tribeName?.trim() || form.branchName?.trim())
  );
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [activeLegalModal, setActiveLegalModal] =
    useState<LegalDocumentType | null>(null);
  const [errors, setErrors] = useState<
    Partial<Record<keyof RegistrationFormState | 'general', string>>
  >({});
  const [round1Outcome, setRound1Outcome] =
    useState<Round1MatchOutcome>('no_reliable_match');
  const [matchedFamilyDisplay, setMatchedFamilyDisplay] = useState<string>(
    form.familyName || ''
  );
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [activePlanCard, setActivePlanCard] = useState<'basic' | 'premium' | null>(null);
  const [hoveredPlanCard, setHoveredPlanCard] = useState<'basic' | 'premium' | null>(null);
  const highlightedPlanCard = hoveredPlanCard ?? activePlanCard;

  const firstNameInputRef = useRef<HTMLInputElement | null>(null);
  const hasInteractedWithCountryRef = useRef<boolean>(false);

  const passwordCheck = evaluatePasswordPolicy(form.password || '');

  const resolvedDefaultCountry = (() => {
    const normalizedDetected = normalizeCountryName(detectedCountry);
    if (normalizedDetected && ORIGIN_COUNTRY_OPTIONS.includes(normalizedDetected)) {
      return normalizedDetected;
    }
    return REST_OF_WORLD_COUNTRY;
  })();

  const effectiveSelectedCountry = (() => {
    const normalizedFormCountry = normalizeCountryName(form.originCountry);
    if (
      normalizedFormCountry &&
      ORIGIN_COUNTRY_OPTIONS.includes(normalizedFormCountry)
    ) {
      return normalizedFormCountry;
    }
    return resolvedDefaultCountry;
  })();

  useEffect(() => {
    if (hasInteractedWithCountryRef.current) return;
    const normalizedCurrent = normalizeCountryName(form.originCountry);
    if (
      !normalizedCurrent ||
      !ORIGIN_COUNTRY_OPTIONS.includes(normalizedCurrent) ||
      normalizedCurrent !== form.originCountry
    ) {
      const nextCountry =
        normalizedCurrent && ORIGIN_COUNTRY_OPTIONS.includes(normalizedCurrent)
          ? normalizedCurrent
          : resolvedDefaultCountry;
      if (form.originCountry !== nextCountry) {
        onChangeForm((prev) => ({ ...prev, originCountry: nextCountry }));
      }
    }
  }, [resolvedDefaultCountry, form.originCountry, onChangeForm]);

  useEffect(() => {
    forceScrollToTop({ blurActive: true });
  }, [stage]);

  useEffect(() => {
    if (stage !== 'step_1_form') return;
    const timer = window.setTimeout(() => {
      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        firstNameInputRef.current?.focus({ preventScroll: true });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const validateStep1 = (): boolean => {
    const nextErrors: Partial<
      Record<keyof RegistrationFormState | 'general', string>
    > = {};

    const cleanEmail = form.email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErrors.email = 'يرجى إدخال بريد إلكتروني صحيح.';
    }
    if (!evaluatePasswordPolicy(form.password || '').isValid) {
      nextErrors.password = PASSWORD_POLICY_ERROR_AR;
    }

    if (!form.firstName.trim()) {
      nextErrors.firstName = 'يرجى إدخال الاسم.';
    }
    if (!form.familyName.trim()) {
      nextErrors.familyName = 'يرجى إدخال اسم العائلة.';
    }
    if (!form.fatherName.trim()) {
      nextErrors.fatherName = 'يرجى إدخال اسم الأب.';
    }
    if (!form.originCountry.trim()) {
      nextErrors.originCountry = 'يرجى اختيار الدولة الحالية.';
    }
    if (!form.originRegion?.trim()) {
      nextErrors.originRegion = 'يرجى إدخال أصل العائلة أو المنطقة.';
    }
    if (!form.agreedToTerms) {
      nextErrors.agreedToTerms =
        'يرجى الموافقة على شروط استخدام جذوري وسياسة الخصوصية وعقد تقديم الخدمة للمتابعة.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmitStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1()) return;

    setErrors({});
    const formSnapshot: RegistrationFormState = {
      ...form,
      email: form.email.trim(),
      firstName: form.firstName.trim(),
      familyName: form.familyName.trim(),
      fatherName: form.fatherName.trim(),
      grandfatherName: (form.grandfatherName || '').trim(),
      originCountry: form.originCountry.trim(),
      originRegion: (form.originRegion || '').trim(),
      tribeName: (form.tribeName || '').trim(),
      branchName: (form.branchName || '').trim(),
    };
    setMatchedFamilyDisplay(formSnapshot.familyName);
    setStage('step_2_searching');

    const dwellPromise = new Promise<void>((resolve) =>
      window.setTimeout(resolve, MIN_SEARCH_DWELL_MS)
    );

    try {
      const [execution] = await Promise.all([
        onExecuteRound1Signup({
          formSnapshot,
          email: formSnapshot.email,
          password: form.password,
        }),
        dwellPromise,
      ]);
      setRound1Outcome(execution.outcome);
      setMatchedFamilyDisplay(
        execution.result.familyName || formSnapshot.familyName
      );
      setStage('step_3_result');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setStage('step_1_form');
      if (msg === 'TEAM_ACCOUNT_ISOLATED') {
        setErrors({
          general:
            'هذا البريد مسجل كحساب إداري في منظومة فريق العمل. يرجى استخدام بريد شخصي لبدء رحلتك.',
        });
      } else if (msg === 'WRONG_PASSWORD_EXISTING') {
        setErrors({
          general:
            'هذا البريد مسجل مسبقاً في جذوري وكلمة المرور غير مطابقة. يمكنك تسجيل الدخول من الرابط أسفل النموذج.',
        });
      } else {
        setErrors({
          general:
            'تعذر إتمام إنشاء الحساب في هذه اللحظة. يرجى مراجعة البيانات والمحاولة مجدداً.',
        });
      }
    }
  };

  const stageStepNumber =
    stage === 'step_1_form'
      ? 1
      : stage === 'step_2_searching'
      ? 2
      : 3;

  const basicPlan = SUBSCRIPTION_PLANS.basic;
  const premiumPlan = SUBSCRIPTION_PLANS.premium;

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#F5F1E8] text-[#1F1F1C] flex flex-col overflow-x-clip selection:bg-[#D97757]/20 selection:text-[#1F1F1C]"
    >
      {/* Calm Minimal Top Header */}
      <header className="sticky top-0 z-30 bg-[#F5F1E8]/92 backdrop-blur-md border-b border-[#D8C7B2]/80">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <JuthoriLogo
            size="sm"
            onClick={stage === 'step_1_form' ? onBackToLanding : undefined}
          />

          {/* Subtle 3-Step Story Indicator */}
          <div
            className="flex items-center gap-2 text-xs font-display font-bold text-[#1F1F1C]/65"
            aria-label="مراحل بدء الرحلة"
          >
            {[1, 2, 3].map((step) => {
              const isActive = step === stageStepNumber;
              const isDone = step < stageStepNumber;
              return (
                <span
                  key={step}
                  className={`inline-flex items-center justify-center rounded-full transition-all ${
                    isActive
                      ? 'px-3 py-1 bg-[#E8DED2] border border-[#D97757]/60 text-[#D97757]'
                      : isDone
                      ? 'w-6 h-6 bg-[#D97757]/15 border border-[#D97757]/40 text-[#D97757]'
                      : 'w-6 h-6 bg-[#FAF7F2] border border-[#D8C7B2] text-[#1F1F1C]/45'
                  }`}
                >
                  {isDone ? (
                    <Check className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <span className="font-mono text-[11px] tabular-nums">
                      0{step}
                    </span>
                  )}
                </span>
              );
            })}
          </div>

          {stage === 'step_1_form' ? (
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-display font-bold text-[#1F1F1C]/70 hover:text-[#1F1F1C] transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة</span>
            </button>
          ) : (
            <div className="w-16" aria-hidden="true" />
          )}
        </div>
      </header>

      {/* Main Centered Journey Canvas */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10 sm:py-16">
        <div className="w-full max-w-2xl">
          <AnimatePresence mode="wait">
            {/* ==============================================================
                SCREEN 01 — نقطة البداية (Editorial Lineage Manuscript UX)
            ============================================================== */}
            {stage === 'step_1_form' && (
              <motion.section
                key="stage-1"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
                className="relative overflow-hidden rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] p-6 sm:p-10 shadow-[0_28px_70px_-30px_rgba(31,31,28,0.18)] space-y-6"
              >
                {/* Manuscript Framing: Delicate Heritage Geometric Corner Ornaments */}
                <svg
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute top-3.5 right-3.5 w-7 h-7 text-[#D97757]/35"
                  viewBox="0 0 28 28"
                  fill="none"
                >
                  <path
                    d="M27 1H8C4.134 1 1 4.134 1 8V27"
                    stroke="currentColor"
                    strokeWidth="1"
                    transform="scale(-1,1) translate(-28,0)"
                  />
                  <path
                    d="M23 5H10C7.239 5 5 7.239 5 10V23"
                    stroke="currentColor"
                    strokeWidth="0.75"
                    strokeOpacity="0.55"
                    transform="scale(-1,1) translate(-28,0)"
                  />
                </svg>
                <svg
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute top-3.5 left-3.5 w-7 h-7 text-[#D97757]/35"
                  viewBox="0 0 28 28"
                  fill="none"
                >
                  <path
                    d="M27 1H8C4.134 1 1 4.134 1 8V27"
                    stroke="currentColor"
                    strokeWidth="1"
                  />
                  <path
                    d="M23 5H10C7.239 5 5 7.239 5 10V23"
                    stroke="currentColor"
                    strokeWidth="0.75"
                    strokeOpacity="0.55"
                  />
                </svg>
                <svg
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute bottom-3.5 right-3.5 w-7 h-7 text-[#D97757]/25"
                  viewBox="0 0 28 28"
                  fill="none"
                >
                  <path
                    d="M27 1H8C4.134 1 1 4.134 1 8V27"
                    stroke="currentColor"
                    strokeWidth="1"
                    transform="scale(-1,-1) translate(-28,-28)"
                  />
                </svg>
                <svg
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute bottom-3.5 left-3.5 w-7 h-7 text-[#D97757]/25"
                  viewBox="0 0 28 28"
                  fill="none"
                >
                  <path
                    d="M27 1H8C4.134 1 1 4.134 1 8V27"
                    stroke="currentColor"
                    strokeWidth="1"
                    transform="scale(1,-1) translate(0,-28)"
                  />
                </svg>

                {/* Subtle Lineage Tree Watermark (2.5% Opacity) in Upper Manuscript Backdrop */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 240 200"
                  fill="none"
                  className="pointer-events-none select-none absolute -top-6 left-4 w-56 sm:w-64 h-auto text-[#1F1F1C] opacity-[0.025]"
                >
                  <path
                    d="M120 185V88M120 128C96 120 74 106 58 84M120 128C144 120 166 106 182 84M120 100C102 88 88 70 80 48M120 100C138 88 152 70 160 48M120 88V30"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M120 185C100 178 82 179 64 190M120 185C140 178 158 179 176 190M120 185C112 192 106 196 100 198M120 185C128 192 134 196 140 198"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <circle cx="120" cy="24" r="7" stroke="currentColor" strokeWidth="2" />
                  <circle cx="80" cy="44" r="5.5" stroke="currentColor" strokeWidth="1.8" />
                  <circle cx="160" cy="44" r="5.5" stroke="currentColor" strokeWidth="1.8" />
                  <circle cx="56" cy="80" r="5" stroke="currentColor" strokeWidth="1.8" />
                  <circle cx="184" cy="80" r="5" stroke="currentColor" strokeWidth="1.8" />
                </svg>

                {/* Editorial Header */}
                <div className="relative space-y-2 text-right">
                  <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug text-balance">
                    لنبدأ بما تعرفه عن عائلتك.
                  </h1>
                  <p className="text-sm sm:text-base text-[#1F1F1C]/72 leading-relaxed">
                    بضع معلومات منك تساعدنا على بدء رحلتك.
                  </p>
                </div>

                {errors.general && (
                  <div className="rounded-2xl bg-[#D97757]/10 border border-[#D97757]/45 px-4 py-3 text-xs sm:text-sm font-display font-bold text-[#9A3F25] leading-relaxed">
                    {errors.general}
                  </div>
                )}

                <form
                  onSubmit={handleSubmitStep1}
                  className="relative space-y-5"
                  noValidate
                >
                  {/* Family & Identity Fields First */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Row 1 Right: الاسم */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="onboarding-first-name"
                        className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                      >
                        الاسم
                      </label>
                      <div className="relative">
                        <User
                          className="pointer-events-none w-4 h-4 text-[#1F1F1C]/42 absolute right-3.5 top-1/2 -translate-y-1/2"
                          strokeWidth={1.65}
                          aria-hidden="true"
                        />
                        <input
                          ref={firstNameInputRef}
                          id="onboarding-first-name"
                          type="text"
                          autoComplete="given-name"
                          value={form.firstName}
                          onChange={(e) => {
                            onChangeForm((prev) => ({
                              ...prev,
                              firstName: e.target.value,
                            }));
                            if (errors.firstName) {
                              setErrors((prev) => ({
                                ...prev,
                                firstName: undefined,
                              }));
                            }
                          }}
                          aria-invalid={Boolean(errors.firstName)}
                          className={`w-full rounded-xl border focus:outline-none focus:ring-2 pr-10 pl-4 py-3 text-sm text-[#1F1F1C] transition-all duration-150 ${
                            errors.firstName
                              ? 'bg-[#FFF8F7] border-[#C8372D] focus:bg-[#FFFDFC] focus:border-[#C8372D] focus:ring-[#C8372D]/20'
                              : 'bg-[#FAF7F2] border-[#D8C7B2] hover:border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757] focus:ring-[#D97757]/15'
                          }`}
                        />
                      </div>
                      {errors.firstName && (
                        <p className="text-xs font-bold text-[#C8372D]">
                          {errors.firstName}
                        </p>
                      )}
                    </div>

                    {/* Row 1 Left: اسم الأب */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="onboarding-father-name"
                        className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                      >
                        اسم الأب
                      </label>
                      <div className="relative">
                        <Users
                          className="pointer-events-none w-4 h-4 text-[#1F1F1C]/42 absolute right-3.5 top-1/2 -translate-y-1/2"
                          strokeWidth={1.65}
                          aria-hidden="true"
                        />
                        <input
                          id="onboarding-father-name"
                          type="text"
                          value={form.fatherName}
                          onChange={(e) => {
                            onChangeForm((prev) => ({
                              ...prev,
                              fatherName: e.target.value,
                            }));
                            if (errors.fatherName) {
                              setErrors((prev) => ({
                                ...prev,
                                fatherName: undefined,
                              }));
                            }
                          }}
                          aria-invalid={Boolean(errors.fatherName)}
                          className={`w-full rounded-xl border focus:outline-none focus:ring-2 pr-10 pl-4 py-3 text-sm text-[#1F1F1C] transition-all duration-150 ${
                            errors.fatherName
                              ? 'bg-[#FFF8F7] border-[#C8372D] focus:bg-[#FFFDFC] focus:border-[#C8372D] focus:ring-[#C8372D]/20'
                              : 'bg-[#FAF7F2] border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757] focus:ring-[#D97757]/15'
                          }`}
                        />
                      </div>
                      {errors.fatherName && (
                        <p className="text-xs font-bold text-[#C8372D]">
                          {errors.fatherName}
                        </p>
                      )}
                    </div>

                    {/* Row 2 Full-Width Spotlight Field: اسم العائلة */}
                    <div
                      className={`sm:col-span-2 rounded-2xl border p-4 space-y-2 transition-all duration-150 ${
                        errors.familyName
                          ? 'bg-[#FFF8F7] border-[#C8372D]/80 focus-within:border-[#C8372D] focus-within:ring-2 focus-within:ring-[#C8372D]/18'
                          : 'bg-[#F5F1E8]/90 border-[#D97757]/40 focus-within:border-[#D97757] focus-within:ring-2 focus-within:ring-[#D97757]/15'
                      }`}
                    >
                      <label
                        htmlFor="onboarding-family-name"
                        className="block text-xs sm:text-sm font-display font-extrabold text-[#1F1F1C]"
                      >
                        اسم العائلة
                      </label>

                      <div className="relative">
                        {/* Delicate Heritage Family Seal / Tree Icon on Right */}
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                          className="pointer-events-none w-5 h-5 text-[#D97757] absolute right-3.5 top-1/2 -translate-y-1/2"
                        >
                          <path
                            d="M12 20V9.5M12 13.5C9.4 12.7 7.5 11.1 6.4 8.8M12 13.5C14.6 12.7 16.5 11.1 17.6 8.8M12 9.5V5.2"
                            stroke="currentColor"
                            strokeWidth="1.65"
                            strokeLinecap="round"
                          />
                          <circle cx="12" cy="4.2" r="1.4" fill="currentColor" />
                          <circle cx="6.2" cy="8.2" r="1.2" fill="currentColor" />
                          <circle cx="17.8" cy="8.2" r="1.2" fill="currentColor" />
                        </svg>
                        <input
                          id="onboarding-family-name"
                          type="text"
                          autoComplete="family-name"
                          value={form.familyName}
                          onChange={(e) => {
                            onChangeForm((prev) => ({
                              ...prev,
                              familyName: e.target.value,
                            }));
                            if (errors.familyName) {
                              setErrors((prev) => ({
                                ...prev,
                                familyName: undefined,
                              }));
                            }
                          }}
                          aria-invalid={Boolean(errors.familyName)}
                          className={`w-full rounded-xl border focus:outline-none pr-11 pl-4 py-3 text-base sm:text-[17px] font-display font-bold text-[#1F1F1C] transition-all duration-150 ${
                            errors.familyName
                              ? 'bg-[#FFFDFC] border-[#C8372D] focus:border-[#C8372D]'
                              : 'bg-[#FDFBF7] border-[#D8C7B2]/90 focus:border-[#D97757]'
                          }`}
                        />
                      </div>

                      {errors.familyName && (
                        <p className="text-xs font-bold text-[#C8372D]">
                          {errors.familyName}
                        </p>
                      )}
                    </div>

                    {/* Row 3 Right: الدولة الحالية */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="onboarding-current-country"
                        className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                      >
                        الدولة الحالية
                      </label>
                      <div className="relative">
                        <Globe
                          className="pointer-events-none w-4 h-4 text-[#1F1F1C]/42 absolute right-3.5 top-1/2 -translate-y-1/2"
                          strokeWidth={1.65}
                          aria-hidden="true"
                        />
                        <select
                          id="onboarding-current-country"
                          value={effectiveSelectedCountry}
                          onChange={(e) => {
                            hasInteractedWithCountryRef.current = true;
                            onManualCountryChange?.();
                            onChangeForm((prev) => ({
                              ...prev,
                              originCountry: normalizeCountryName(e.target.value) || REST_OF_WORLD_COUNTRY,
                            }));
                            if (errors.originCountry) {
                              setErrors((prev) => ({
                                ...prev,
                                originCountry: undefined,
                              }));
                            }
                          }}
                          aria-invalid={Boolean(errors.originCountry)}
                          className={`w-full appearance-none rounded-xl border focus:outline-none focus:ring-2 pr-10 pl-9 py-3 text-sm text-[#1F1F1C] transition-all duration-150 cursor-pointer ${
                            errors.originCountry
                              ? 'bg-[#FFF8F7] border-[#C8372D] focus:bg-[#FFFDFC] focus:border-[#C8372D] focus:ring-[#C8372D]/20'
                              : 'bg-[#FAF7F2] border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757] focus:ring-[#D97757]/15'
                          }`}
                        >
                          {ORIGIN_COUNTRY_OPTIONS.map((countryName) => (
                            <option key={countryName} value={countryName}>
                              {countryName}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="pointer-events-none w-4 h-4 text-[#1F1F1C]/45 absolute left-3 top-1/2 -translate-y-1/2"
                          strokeWidth={1.65}
                          aria-hidden="true"
                        />
                      </div>
                      {errors.originCountry && (
                        <p className="text-xs font-bold text-[#C8372D]">
                          {errors.originCountry}
                        </p>
                      )}
                    </div>

                    {/* Row 3 Left: أصل العائلة / المنطقة (bound directly to originRegion / homeland) */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="onboarding-origin-region"
                        className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                      >
                        أصل العائلة / المنطقة
                      </label>
                      <div className="relative">
                        <MapPin
                          className="pointer-events-none w-4 h-4 text-[#1F1F1C]/42 absolute right-3.5 top-1/2 -translate-y-1/2"
                          strokeWidth={1.65}
                          aria-hidden="true"
                        />
                        <input
                          id="onboarding-origin-region"
                          type="text"
                          value={form.originRegion || ''}
                          onChange={(e) => {
                            onChangeForm((prev) => ({
                              ...prev,
                              originRegion: e.target.value,
                            }));
                            if (errors.originRegion) {
                              setErrors((prev) => ({
                                ...prev,
                                originRegion: undefined,
                              }));
                            }
                          }}
                          placeholder="الموطن الأصلي لعائلتك قد يختلف عن دولة إقامتك"
                          aria-invalid={Boolean(errors.originRegion)}
                          className={`w-full rounded-xl border focus:outline-none focus:ring-2 pr-10 pl-4 py-3 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 transition-all duration-150 ${
                            errors.originRegion
                              ? 'bg-[#FFF8F7] border-[#C8372D] focus:bg-[#FFFDFC] focus:border-[#C8372D] focus:ring-[#C8372D]/20'
                              : 'bg-[#FAF7F2] border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757] focus:ring-[#D97757]/15'
                          }`}
                        />
                      </div>
                      {errors.originRegion && (
                        <p className="text-xs font-bold text-[#C8372D]">
                          {errors.originRegion}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Progressive Collapsible Drawer: Tribe & Branches */}
                  <div className="rounded-2xl bg-[#F5F1E8]/70 border border-[#D8C7B2]/85 overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setShowOptionalTribeDrawer((prev) => !prev)
                      }
                      aria-expanded={showOptionalTribeDrawer}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-xs sm:text-sm font-display font-bold text-[#1F1F1C]/85 hover:text-[#1F1F1C] transition-colors cursor-pointer"
                    >
                      <span>+ إضافة القبيلة أو فروعها</span>
                      {showOptionalTribeDrawer ? (
                        <ChevronUp className="w-4 h-4 text-[#D97757] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#D97757] shrink-0" />
                      )}
                    </button>

                    <AnimatePresence initial={false}>
                      {showOptionalTribeDrawer && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <div className="px-4 pb-4 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[#D8C7B2]/60">
                            <div className="space-y-1.5 pt-3">
                              <label
                                htmlFor="onboarding-tribe-name"
                                className="block text-xs font-display font-bold text-[#1F1F1C]/85"
                              >
                                القبيلة
                              </label>
                              <input
                                id="onboarding-tribe-name"
                                type="text"
                                value={form.tribeName}
                                onChange={(e) =>
                                  onChangeForm((prev) => ({
                                    ...prev,
                                    tribeName: e.target.value,
                                  }))
                                }
                                className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:ring-2 focus:ring-[#D97757]/15 focus:outline-none px-3.5 py-2.5 text-sm text-[#1F1F1C] transition-all duration-150"
                              />
                            </div>

                            <div className="space-y-1.5 pt-3">
                              <label
                                htmlFor="onboarding-branch-name"
                                className="block text-xs font-display font-bold text-[#1F1F1C]/85"
                              >
                                الفخذ / الفرع
                              </label>
                              <input
                                id="onboarding-branch-name"
                                type="text"
                                value={form.branchName}
                                onChange={(e) =>
                                  onChangeForm((prev) => ({
                                    ...prev,
                                    branchName: e.target.value,
                                  }))
                                }
                                className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:ring-2 focus:ring-[#D97757]/15 focus:outline-none px-3.5 py-2.5 text-sm text-[#1F1F1C] transition-all duration-150"
                              />
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Calm Lower Credentials Divider & 2-Column Account-Saving Section */}
                  <div className="pt-2 space-y-4">
                    <div className="flex items-center gap-3">
                      <span
                        className="h-px flex-1 bg-[#D8C7B2]/75"
                        aria-hidden="true"
                      />
                      <span className="text-xs font-display font-bold text-[#1F1F1C]/58 whitespace-nowrap">
                        حفظ رحلتك ومساحتك الخاصة
                      </span>
                      <span
                        className="h-px flex-1 bg-[#D8C7B2]/75"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* البريد الإلكتروني */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="onboarding-email"
                          className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                        >
                          البريد الإلكتروني
                        </label>
                        <div className="relative">
                          <Mail
                            className="pointer-events-none w-4 h-4 text-[#1F1F1C]/42 absolute right-3.5 top-1/2 -translate-y-1/2"
                            strokeWidth={1.65}
                            aria-hidden="true"
                          />
                          <input
                            id="onboarding-email"
                            type="email"
                            dir="ltr"
                            autoComplete="email"
                            value={form.email}
                            onChange={(e) => {
                              onChangeForm((prev) => ({
                                ...prev,
                                email: e.target.value,
                              }));
                              if (errors.email) {
                                setErrors((prev) => ({
                                  ...prev,
                                  email: undefined,
                                }));
                              }
                            }}
                            placeholder="name@example.com"
                            aria-invalid={Boolean(errors.email)}
                            className={`w-full rounded-xl border focus:outline-none focus:ring-2 pr-10 pl-4 py-3 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/38 transition-all duration-150 text-left ${
                              errors.email
                                ? 'bg-[#FFF8F7] border-[#C8372D] focus:bg-[#FFFDFC] focus:border-[#C8372D] focus:ring-[#C8372D]/20'
                                : 'bg-[#FAF7F2] border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757] focus:ring-[#D97757]/15'
                            }`}
                          />
                        </div>
                        {errors.email && (
                          <p className="text-xs font-bold text-[#C8372D]">
                            {errors.email}
                          </p>
                        )}
                      </div>

                      {/* كلمة المرور لحفظ رحلتك */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="onboarding-password"
                            className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                          >
                            كلمة المرور لحفظ رحلتك
                          </label>
                          <span
                            className={`text-[11px] font-medium transition-colors ${
                              passwordCheck.isValid
                                ? 'text-[#2E5239]'
                                : errors.password
                                ? 'text-[#C8372D]'
                                : 'text-[#1F1F1C]/52'
                            }`}
                          >
                            {passwordCheck.isValid ? 'قوية ومطابقة' : '8+ خانات متنوعة'}
                          </span>
                        </div>
                        <div className="relative">
                          <KeyRound
                            className="pointer-events-none w-4 h-4 text-[#1F1F1C]/42 absolute right-3.5 top-1/2 -translate-y-1/2"
                            strokeWidth={1.65}
                            aria-hidden="true"
                          />
                          <input
                            id="onboarding-password"
                            type={showPassword ? 'text' : 'password'}
                            dir="ltr"
                            autoComplete="new-password"
                            value={form.password}
                            onChange={(e) => {
                              onChangeForm((prev) => ({
                                ...prev,
                                password: e.target.value,
                              }));
                              if (errors.password) {
                                setErrors((prev) => ({
                                  ...prev,
                                  password: undefined,
                                }));
                              }
                            }}
                            placeholder="••••••••"
                            aria-invalid={Boolean(errors.password)}
                            className={`w-full rounded-xl border focus:outline-none focus:ring-2 pl-10 pr-10 py-3 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/38 transition-all duration-150 text-left ${
                              errors.password
                                ? 'bg-[#FFF8F7] border-[#C8372D] focus:bg-[#FFFDFC] focus:border-[#C8372D] focus:ring-[#C8372D]/20'
                                : 'bg-[#FAF7F2] border-[#D8C7B2] focus:bg-[#FDFBF7] focus:border-[#D97757] focus:ring-[#D97757]/15'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={
                              showPassword
                                ? 'إخفاء كلمة المرور'
                                : 'إظهار كلمة المرور'
                            }
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1F1F1C]/50 hover:text-[#1F1F1C] transition-colors cursor-pointer"
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" strokeWidth={1.65} />
                            ) : (
                              <Eye className="w-4 h-4" strokeWidth={1.65} />
                            )}
                          </button>
                        </div>

                        {/* Concise Live Password Complexity Rules */}
                        <ul
                          aria-label="شروط كلمة المرور"
                          className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] leading-snug"
                        >
                          {PASSWORD_REQUIREMENT_ITEMS.map((item) => {
                            const met = passwordCheck[item.key];
                            const failedOnSubmit = Boolean(errors.password) && !met;
                            return (
                              <li
                                key={item.key}
                                className={`inline-flex items-center gap-1 transition-colors ${
                                  met
                                    ? 'text-[#2E5239] font-semibold'
                                    : failedOnSubmit
                                    ? 'text-[#C8372D] font-semibold'
                                    : 'text-[#1F1F1C]/55'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className={`w-3.5 h-3.5 rounded-full inline-flex items-center justify-center shrink-0 ${
                                    met
                                      ? 'bg-[#2E5239]/15 text-[#2E5239]'
                                      : failedOnSubmit
                                      ? 'bg-[#C8372D]/12 text-[#C8372D]'
                                      : 'bg-[#E8DED2] text-[#1F1F1C]/45'
                                  }`}
                                >
                                  {met ? (
                                    <Check className="w-2.5 h-2.5 stroke-[2.6]" />
                                  ) : (
                                    <span className="w-1 h-1 rounded-full bg-current" />
                                  )}
                                </span>
                                <span>{item.label}</span>
                              </li>
                            );
                          })}
                        </ul>

                        {errors.password && (
                          <p className="text-xs font-bold text-[#C8372D]">
                            {errors.password}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Terms & Privacy Checkbox */}
                  <div className="space-y-1.5 pt-1">
                    <label
                      className={`flex items-start gap-3 cursor-pointer select-none rounded-xl transition-all duration-150 ${
                        errors.agreedToTerms
                          ? 'border border-[#C8372D] bg-[#FFF8F7] px-3 py-2.5'
                          : 'py-0.5'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={form.agreedToTerms}
                        onChange={(e) => {
                          onChangeForm((prev) => ({
                            ...prev,
                            agreedToTerms: e.target.checked,
                          }));
                          if (errors.agreedToTerms) {
                            setErrors((prev) => ({
                              ...prev,
                              agreedToTerms: undefined,
                            }));
                          }
                        }}
                        aria-invalid={Boolean(errors.agreedToTerms)}
                        className="mt-1 w-4 h-4 rounded border-[#D8C7B2] accent-[#D97757] cursor-pointer shrink-0"
                      />
                      <span className="text-xs sm:text-sm text-[#1F1F1C]/80 leading-relaxed">
                        أوافق على{' '}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setActiveLegalModal('terms');
                          }}
                          className="font-display font-bold text-[#D97757] hover:underline cursor-pointer"
                        >
                          شروط استخدام جذوري
                        </button>{' '}
                        و
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setActiveLegalModal('privacy');
                          }}
                          className="font-display font-bold text-[#D97757] hover:underline cursor-pointer"
                        >
                          سياسة الخصوصية
                        </button>{' '}
                        و
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setActiveLegalModal('contract');
                          }}
                          className="font-display font-bold text-[#D97757] hover:underline cursor-pointer"
                        >
                          عقد تقديم الخدمة
                        </button>
                        ، وتوثيق موافقتي والتوقيع الإلكتروني تلقائياً في سجل التدقيق.
                      </span>
                    </label>
                    {errors.agreedToTerms && (
                      <p className="text-xs font-bold text-[#C8372D]">
                        {errors.agreedToTerms}
                      </p>
                    )}
                  </div>

                  {/* Single Primary CTA */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      className="w-full min-h-[52px] rounded-2xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-base font-display font-extrabold transition-colors duration-150 cursor-pointer shadow-[0_12px_26px_-12px_rgba(217,119,87,0.65)]"
                    >
                      ابدأ رحلتي
                    </button>
                  </div>
                </form>

                {/* Faint Subtle Login Footer Link */}
                <div className="relative pt-2 border-t border-[#D8C7B2]/60 text-center">
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="text-xs sm:text-sm text-[#1F1F1C]/60 hover:text-[#1F1F1C] transition-colors cursor-pointer"
                  >
                    لديك حساب بالفعل؟{' '}
                    <span className="font-display font-bold text-[#D97757]">
                      تسجيل الدخول
                    </span>
                  </button>
                </div>
              </motion.section>
            )}

            {/* ==============================================================
                SCREEN 02 — تأكيد البداية (Calm ~2.2s Transition)
            ============================================================== */}
            {stage === 'step_2_searching' && (
              <motion.section
                key="stage-2"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
                className="rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] px-6 sm:px-12 py-16 sm:py-20 shadow-[0_20px_50px_-28px_rgba(31,31,28,0.14)] text-center space-y-6"
              >
                {/* Minimal Elegant Pulse Emblem */}
                <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                  <motion.span
                    aria-hidden="true"
                    animate={{ scale: [1, 1.35, 1], opacity: [0.35, 0.08, 0.35] }}
                    transition={{
                      duration: 2.2,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="absolute inset-0 rounded-full bg-[#D97757]/30"
                  />
                  <span className="relative w-12 h-12 rounded-full bg-[#E8DED2] border border-[#D8C7B2] flex items-center justify-center text-[#D97757]">
                    <Sparkles className="w-5 h-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="space-y-3 max-w-md mx-auto">
                  <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C]">
                    بدأت رحلتك.
                  </h1>
                  <p className="text-sm sm:text-base text-[#1F1F1C]/75 leading-relaxed text-balance">
                    سنستخدم المعلومات التي شاركتها معنا لنبحث عن اتصال موثوق في
                    بيانات جذوري.
                  </p>
                </div>

                {/* Quiet Animated Bar + Calm Label */}
                <div className="pt-3 max-w-[220px] mx-auto space-y-3">
                  <div className="h-1 w-full rounded-full bg-[#E8DED2] overflow-hidden">
                    <motion.div
                      initial={{ x: '100%' }}
                      animate={{ x: '-100%' }}
                      transition={{
                        duration: 1.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="h-full w-1/2 rounded-full bg-[#D97757]"
                    />
                  </div>
                  <p className="text-xs sm:text-sm font-display font-bold text-[#D97757]">
                    جاري البحث...
                  </p>
                </div>
              </motion.section>
            )}

            {/* ==============================================================
                SCREEN 03 — نتائج البحث الأول (Round 1: Outcomes A / B / C)
            ============================================================== */}
            {stage === 'step_3_result' && (
              <motion.section
                key="stage-3"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28 }}
                className="rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] p-6 sm:p-10 shadow-[0_20px_50px_-28px_rgba(31,31,28,0.16)] text-center space-y-7"
              >
                {/* OUTCOME A — VERIFIED MATCH */}
                {round1Outcome === 'verified_match' && (
                  <>
                    <div className="space-y-2.5 max-w-lg mx-auto">
                      <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
                        وجدنا اتصالًا موثوقًا.
                      </h1>
                      <p className="text-sm sm:text-base text-[#1F1F1C]/75 leading-relaxed">
                        يبدو أن عائلتك ترتبط ببيانات موجودة في جذوري.
                      </p>
                    </div>

                    {/* Small Locked 3-Tier Preview (Zero Upper Station Name Spoilers) */}
                    <div className="max-w-sm mx-auto py-2 flex flex-col items-center">
                      {/* Tier 1: User's Family */}
                      <div className="w-full rounded-2xl bg-[#FDFBF7] border border-[#D97757]/60 px-5 py-3.5 text-center shadow-[0_6px_18px_-12px_rgba(31,31,28,0.16)]">
                        <span className="text-sm sm:text-base font-display font-extrabold text-[#1F1F1C]">
                          عائلتك ({matchedFamilyDisplay || form.familyName})
                        </span>
                      </div>

                      <div
                        aria-hidden="true"
                        className="flex flex-col items-center py-1.5 text-[#D97757]/75"
                      >
                        <span className="w-px h-4 bg-[#D8C7B2]" />
                        <ArrowDown className="w-4 h-4 -mt-1" />
                      </div>

                      {/* Tier 2: Locked Connected Layer */}
                      <div className="w-full rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] px-5 py-3.5 flex items-center justify-between gap-3">
                        <div className="text-right space-y-1">
                          <div className="text-xs sm:text-sm font-display font-extrabold text-[#D97757]">
                            🔒 مقفل [الطبقة المتصلة]
                          </div>
                          <div
                            aria-hidden="true"
                            className="h-2.5 w-32 rounded-full bg-[#D8C7B2]/80 blur-[3px]"
                          />
                        </div>
                        <span
                          aria-hidden="true"
                          className="w-8 h-8 rounded-full bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] flex items-center justify-center shrink-0"
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                      </div>

                      <div
                        aria-hidden="true"
                        className="flex flex-col items-center py-1.5 text-[#D97757]/55"
                      >
                        <span className="w-px h-4 bg-[#D8C7B2]" />
                        <ArrowDown className="w-4 h-4 -mt-1" />
                      </div>

                      {/* Tier 3: Locked Higher Layer */}
                      <div className="w-full rounded-2xl bg-[#F5F1E8]/80 border border-[#D8C7B2]/85 px-5 py-3.5 flex items-center justify-between gap-3">
                        <div className="text-right space-y-1">
                          <div className="text-xs sm:text-sm font-display font-bold text-[#1F1F1C]/75">
                            🔒 مقفل [طبقة أعلى]
                          </div>
                          <div
                            aria-hidden="true"
                            className="h-2.5 w-28 rounded-full bg-[#D8C7B2]/75 blur-[4px]"
                          />
                        </div>
                        <span
                          aria-hidden="true"
                          className="w-8 h-8 rounded-full bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C]/55 flex items-center justify-center shrink-0"
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>

                    <p className="text-sm sm:text-base text-[#1F1F1C]/78 leading-relaxed max-w-lg mx-auto text-balance">
                      أصبحت نتيجتك جاهزة للاكتشاف. قم بترقية حسابك للوصول إلى
                      اتصالك النسبي ومعرفة أين يلتقي نسب عائلتك بما هو موثق في
                      جذوري.
                    </p>

                    <div className="pt-1 max-w-sm mx-auto">
                      <button
                        type="button"
                        onClick={() => setStage('step_4_plans')}
                        className="w-full min-h-[52px] rounded-2xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-base font-display font-extrabold transition-colors cursor-pointer shadow-[0_10px_24px_-12px_rgba(217,119,87,0.65)]"
                      >
                        اكتشف اتصالك
                      </button>
                    </div>
                  </>
                )}

                {/* OUTCOME B — POTENTIAL MATCH */}
                {round1Outcome === 'potential_match' && (
                  <>
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] flex items-center justify-center">
                      <Sparkles className="w-5 h-5" aria-hidden="true" />
                    </div>

                    <div className="space-y-3 max-w-lg mx-auto">
                      <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
                        وجدنا مؤشرات تستحق مزيدًا من البحث.
                      </h1>
                      <p className="text-sm sm:text-base text-[#1F1F1C]/78 leading-relaxed text-balance">
                        المعلومات المتاحة تشير إلى احتمال وجود اتصال، لكنها لا
                        تكفي لتأكيده. ترقَّ لمواصلة العمل على مطابقة حالتك
                        والبحث عن معلومات قد تساعد في الوصول إلى اتصال موثوق.
                      </p>
                    </div>

                    <div className="pt-2 max-w-sm mx-auto">
                      <button
                        type="button"
                        onClick={() => setStage('step_4_plans')}
                        className="w-full min-h-[52px] rounded-2xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-base font-display font-extrabold transition-colors cursor-pointer shadow-[0_10px_24px_-12px_rgba(217,119,87,0.65)]"
                      >
                        مواصلة البحث
                      </button>
                    </div>
                  </>
                )}

                {/* OUTCOME C — NO RELIABLE MATCH YET */}
                {round1Outcome === 'no_reliable_match' && (
                  <>
                    <div className="space-y-3 max-w-lg mx-auto pt-2">
                      <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
                        لم نتمكن من إثبات اتصال موثوق حتى الآن.
                      </h1>
                      <p className="text-sm sm:text-base text-[#1F1F1C]/78 leading-relaxed text-balance">
                        المعلومات المتاحة لم تكن كافية لإثبات اتصال في هذه
                        المرحلة. يمكنك الترقية لإتاحة مراجعة إضافية لحالتك،
                        وإدراجها ضمن الحالات التي يمكن لفريق البحث العمل عليها
                        عند توفر معلومات أو مصادر مناسبة.
                      </p>
                    </div>

                    <div className="pt-2 max-w-sm mx-auto space-y-3">
                      <button
                        type="button"
                        onClick={() => setStage('step_4_plans')}
                        className="w-full min-h-[52px] rounded-2xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-base font-display font-extrabold transition-colors cursor-pointer shadow-[0_10px_24px_-12px_rgba(217,119,87,0.65)]"
                      >
                        إتاحة مراجعة إضافية
                      </button>
                      <p className="text-xs text-[#1F1F1C]/62 leading-relaxed">
                        الترقية لا تضمن العثور على اتصال، وإنما تتيح مستوى أوسع
                        من العمل على الحالة وفق المعلومات والمصادر المتاحة.
                      </p>
                    </div>
                  </>
                )}

                {/* Quiet Free Exit to مساحتي */}
                <div className="pt-4 border-t border-[#D8C7B2]/65">
                  <button
                    type="button"
                    onClick={onContinueFreeToMySpace}
                    className="text-xs sm:text-sm font-display font-bold text-[#1F1F1C]/65 hover:text-[#1F1F1C] transition-colors cursor-pointer"
                  >
                    المتابعة مجانًا إلى مساحتي الآن ←
                  </button>
                </div>
              </motion.section>
            )}

            {/* ==============================================================
                SCREEN 04 — LOGICAL MOMENT FOR PAID PLANS (Basic & Premium)
            ============================================================== */}
            {stage === 'step_4_plans' && (
              <motion.section
                key="stage-4"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28 }}
                className="rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] p-6 sm:p-9 shadow-[0_20px_50px_-28px_rgba(31,31,28,0.16)] space-y-7"
              >
                <div className="text-center space-y-2.5 max-w-lg mx-auto">
                  <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
                    اختر الباقة المناسبة لرحلة عائلتك
                  </h1>
                  <p className="text-sm text-[#1F1F1C]/72 leading-relaxed">
                    {round1Outcome === 'verified_match'
                      ? 'قم بترقية حسابك للوصول إلى اتصالك النسبي الموثّق واكتشاف ما يرتبط بعائلتك.'
                      : round1Outcome === 'potential_match'
                      ? 'اختر الباقة المناسبة لمواصلة العمل على مطابقة حالتك والبحث عن اتصال موثوق.'
                      : 'اختر الباقة المناسبة لإتاحة مراجعة إضافية لحالتك وتوسيع مساحة عائلتك.'}
                  </p>
                </div>

                {/* Monthly / Annual Billing Toggle */}
                <div className="flex justify-center">
                  <div
                    role="group"
                    aria-label="فترة الاشتراك"
                    className="inline-flex items-center p-1 rounded-2xl bg-[#E8DED2] border border-[#D8C7B2]"
                  >
                    <button
                      type="button"
                      onClick={() => setBillingCycle('monthly')}
                      className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-display font-bold transition-colors cursor-pointer ${
                        billingCycle === 'monthly'
                          ? 'bg-[#FDFBF7] text-[#1F1F1C] shadow-xs'
                          : 'text-[#1F1F1C]/70 hover:text-[#1F1F1C]'
                      }`}
                    >
                      شهري
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingCycle('annual')}
                      className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-display font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                        billingCycle === 'annual'
                          ? 'bg-[#FDFBF7] text-[#1F1F1C] shadow-xs'
                          : 'text-[#1F1F1C]/70 hover:text-[#1F1F1C]'
                      }`}
                    >
                      <span>سنوي</span>
                      <span className="text-[11px] font-bold text-[#D97757]">
                        وفّر 17%
                      </span>
                    </button>
                  </div>
                </div>

                {/* Paid Plan Cards (Basic & Premium — Warm Ivory Palette with Dynamic Terracotta Active Highlight) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-right">
                  {/* Basic Plan */}
                  <div
                    onMouseEnter={() => setHoveredPlanCard('basic')}
                    onMouseLeave={() => setHoveredPlanCard(null)}
                    onClick={() => setActivePlanCard('basic')}
                    onFocus={() => setActivePlanCard('basic')}
                    className={`rounded-2xl bg-[#FDFBF7] border-2 p-6 flex flex-col justify-between space-y-6 transition-all duration-200 ${
                      highlightedPlanCard === 'basic'
                        ? 'border-[#D97757] shadow-[0_12px_30px_-18px_rgba(217,119,87,0.38)]'
                        : 'border-[#D8C7B2]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#1F1F1C]">
                          {basicPlan.nameAr}
                        </h2>
                        <p className="text-xs sm:text-sm font-display font-bold text-[#D97757]">
                          {basicPlan.taglineAr}
                        </p>
                      </div>

                      <div className="pt-1 border-t border-[#D8C7B2]/60">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] tabular-nums">
                            {formatPlanPriceUsd(
                              getPlanPriceUsd('basic', billingCycle)
                            )}
                          </span>
                          <span className="text-xs text-[#1F1F1C]/65">
                            {billingCycle === 'annual' ? '/ سنة' : '/ شهر'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#1F1F1C]/55 mt-1">
                          {billingCycle === 'annual'
                            ? 'أو $7.99 شهرياً'
                            : 'أو $79.99 سنوياً'}
                        </p>
                      </div>

                      <ul className="space-y-2.5 text-xs sm:text-sm text-[#1F1F1C]/80">
                        {basicPlan.highlightsAr.slice(0, 4).map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-[#D97757] shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => {
                          setActivePlanCard('basic');
                          onSelectPaidPlan({ planId: 'basic', billingCycle });
                        }}
                        className={`w-full min-h-[48px] rounded-xl text-sm font-display font-extrabold transition-colors cursor-pointer ${
                          highlightedPlanCard === 'basic'
                            ? 'bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] shadow-xs border border-[#D97757]'
                            : 'bg-[#E8DED2] hover:bg-[#D97757] hover:text-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]'
                        }`}
                      >
                        اختيار الباقة الأساسية
                      </button>
                      <InviteCodeRedeemPanel
                        planTier="basic"
                        billingCycle={billingCycle}
                        compact={true}
                        userContext={{
                          userId: userId || form.email || 'guest',
                          userEmail: form.email || '',
                          userName: `${form.firstName} ${form.fatherName} ${form.familyName}`.trim(),
                          familyName: form.familyName || '',
                        }}
                        onSubscriptionActivated={onSubscriptionActivated}
                      />
                    </div>
                  </div>

                  {/* Premium Plan */}
                  <div
                    onMouseEnter={() => setHoveredPlanCard('premium')}
                    onMouseLeave={() => setHoveredPlanCard(null)}
                    onClick={() => setActivePlanCard('premium')}
                    onFocus={() => setActivePlanCard('premium')}
                    className={`rounded-2xl bg-[#FDFBF7] border-2 p-6 flex flex-col justify-between space-y-6 relative transition-all duration-200 ${
                      highlightedPlanCard === 'premium'
                        ? 'border-[#D97757] shadow-[0_12px_30px_-18px_rgba(217,119,87,0.38)]'
                        : 'border-[#D8C7B2]'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#1F1F1C]">
                            {premiumPlan.nameAr}
                          </h2>
                          <p className="text-xs sm:text-sm font-display font-bold text-[#D97757]">
                            {premiumPlan.taglineAr}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#F5F1E8] border border-[#D97757]/50 text-[10.5px] font-display font-extrabold text-[#D97757] shrink-0">
                          الأكثر شمولاً
                        </span>
                      </div>

                      <div className="pt-1 border-t border-[#D8C7B2]/60">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] tabular-nums">
                            {formatPlanPriceUsd(
                              getPlanPriceUsd('premium', billingCycle)
                            )}
                          </span>
                          <span className="text-xs text-[#1F1F1C]/65">
                            {billingCycle === 'annual' ? '/ سنة' : '/ شهر'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#1F1F1C]/55 mt-1">
                          {billingCycle === 'annual'
                            ? 'أو $14.99 شهرياً'
                            : 'أو $149.99 سنوياً'}
                        </p>
                      </div>

                      <ul className="space-y-2.5 text-xs sm:text-sm text-[#1F1F1C]/80">
                        {premiumPlan.highlightsAr.slice(0, 5).map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-[#D97757] shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => {
                          setActivePlanCard('premium');
                          onSelectPaidPlan({ planId: 'premium', billingCycle });
                        }}
                        className={`w-full min-h-[48px] rounded-xl text-sm font-display font-extrabold transition-colors cursor-pointer ${
                          highlightedPlanCard === 'premium'
                            ? 'bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] shadow-xs border border-[#D97757]'
                            : 'bg-[#E8DED2] hover:bg-[#D97757] hover:text-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]'
                        }`}
                      >
                        اختيار الباقة المميزة
                      </button>
                      <InviteCodeRedeemPanel
                        planTier="premium"
                        billingCycle={billingCycle}
                        compact={true}
                        userContext={{
                          userId: userId || form.email || 'guest',
                          userEmail: form.email || '',
                          userName: `${form.firstName} ${form.fatherName} ${form.familyName}`.trim(),
                          familyName: form.familyName || '',
                        }}
                        onSubscriptionActivated={onSubscriptionActivated}
                      />
                    </div>
                  </div>
                </div>

                {/* Back to Result + Quiet Free Exit to مساحتي */}
                <div className="pt-4 border-t border-[#D8C7B2]/65 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStage('step_3_result')}
                    className="inline-flex items-center gap-1.5 text-xs font-display font-bold text-[#1F1F1C]/60 hover:text-[#1F1F1C] transition-colors cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>العودة إلى النتيجة</span>
                  </button>

                  <button
                    type="button"
                    onClick={onContinueFreeToMySpace}
                    className="text-xs sm:text-sm font-display font-bold text-[#1F1F1C]/68 hover:text-[#1F1F1C] transition-colors cursor-pointer"
                  >
                    المتابعة مجانًا إلى مساحتي الآن ←
                  </button>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Terms, Privacy & Electronic Service Contract Legal Modal */}
      {activeLegalModal && (
        <TermsAndPrivacyModal
          isOpen={true}
          documentType={activeLegalModal}
          onClose={() => setActiveLegalModal(null)}
          onAgree={() => {
            onChangeForm((prev) => ({
              ...prev,
              agreedToTerms: true,
            }));
            setErrors((prev) => ({
              ...prev,
              agreedToTerms: undefined,
            }));
          }}
        />
      )}
    </div>
  );
};
