import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  Sparkles,
} from 'lucide-react';
import { JuthoriLogo } from './JuthoriLogo';
import {
  LegalDocumentType,
  TermsAndPrivacyModal,
} from './TermsAndPrivacyModal';
import { ORIGIN_COUNTRY_OPTIONS } from '../data/arabCountries';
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
import type { SelectedPlanIntent } from './LandingPage';

export interface OnboardingRound1ExecutionResult {
  outcome: Round1MatchOutcome;
  result: LineageSearchResult;
}

interface OnboardingJourneyFlowProps {
  form: RegistrationFormState;
  onChangeForm: React.Dispatch<React.SetStateAction<RegistrationFormState>>;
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
}

type JourneyStage = 'step_1_form' | 'step_2_searching' | 'step_3_result' | 'step_4_plans';

const MIN_SEARCH_DWELL_MS = 2200;

export const OnboardingJourneyFlow: React.FC<OnboardingJourneyFlowProps> = ({
  form,
  onChangeForm,
  onBackToLanding,
  onOpenLogin,
  onExecuteRound1Signup,
  onGoogleRound1Signup,
  onSelectPaidPlan,
  onContinueFreeToMySpace,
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
  const [isGoogleLoading, setIsGoogleLoading] = useState<boolean>(false);
  const [round1Outcome, setRound1Outcome] =
    useState<Round1MatchOutcome>('no_reliable_match');
  const [matchedFamilyDisplay, setMatchedFamilyDisplay] = useState<string>(
    form.familyName || ''
  );
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');

  const emailInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  }, [stage]);

  useEffect(() => {
    if (stage !== 'step_1_form') return;
    const timer = window.setTimeout(() => {
      emailInputRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const validateStep1 = (requireEmailAndPassword: boolean): boolean => {
    const nextErrors: Partial<
      Record<keyof RegistrationFormState | 'general', string>
    > = {};

    if (requireEmailAndPassword) {
      const cleanEmail = form.email.trim();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        nextErrors.email = 'يرجى إدخال بريد إلكتروني صحيح.';
      }
      if (!form.password.trim() || form.password.trim().length < 6) {
        nextErrors.password =
          'يرجى اختيار كلمة مرور من 6 أحرف على الأقل لحفظ رحلتك.';
      }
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
        'يرجى الموافقة على شروط استخدام جذوري وسياسة الخصوصية للمتابعة.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmitStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1(true)) return;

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
          password: form.password.trim(),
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

  const handleGoogleContinue = async () => {
    if (!onGoogleRound1Signup) return;
    if (!validateStep1(false)) return;

    setErrors({});
    setIsGoogleLoading(true);
    const formSnapshot: RegistrationFormState = {
      ...form,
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

    try {
      const dwellPromise = new Promise<void>((resolve) =>
        window.setTimeout(resolve, MIN_SEARCH_DWELL_MS)
      );
      setStage('step_2_searching');
      const [execution] = await Promise.all([
        onGoogleRound1Signup({ formSnapshot }),
        dwellPromise,
      ]);
      if (!execution) {
        setStage('step_1_form');
        return;
      }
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
            'هذا الحساب مسجل كحساب إداري في منظومة فريق العمل ولا يمكن التسجيل به كحساب عائلي.',
        });
      } else if (!msg.includes('popup-closed-by-user')) {
        setErrors({
          general:
            'تعذر إتمام المتابعة بحساب Google حالياً. يمكنك المتابعة مباشرة عبر البريد الإلكتروني أعلاه.',
        });
      }
    } finally {
      setIsGoogleLoading(false);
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
      className="min-h-screen bg-[#F5F1E8] text-[#1F1F1C] flex flex-col selection:bg-[#D97757]/20 selection:text-[#1F1F1C]"
    >
      {/* Calm Minimal Top Header */}
      <header className="sticky top-0 z-30 bg-[#F5F1E8]/92 backdrop-blur-md border-b border-[#D8C7B2]/80">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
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
                SCREEN 01 — نقطة البداية
            ============================================================== */}
            {stage === 'step_1_form' && (
              <motion.section
                key="stage-1"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
                className="rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] p-6 sm:p-10 shadow-[0_20px_50px_-28px_rgba(31,31,28,0.16)] space-y-7"
              >
                <div className="space-y-2 text-right">
                  <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1F1F1C] leading-snug">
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

                <form onSubmit={handleSubmitStep1} className="space-y-5" noValidate>
                  {/* 6 Visible Core Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* 1. البريد الإلكتروني */}
                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor="onboarding-email"
                        className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                      >
                        البريد الإلكتروني
                      </label>
                      <input
                        ref={emailInputRef}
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
                            setErrors((prev) => ({ ...prev, email: undefined }));
                          }
                        }}
                        placeholder="name@example.com"
                        className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none px-4 py-3 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 transition-colors text-left"
                      />
                      {errors.email && (
                        <p className="text-xs font-bold text-[#B84A2D]">
                          {errors.email}
                        </p>
                      )}
                    </div>

                    {/* 2. الاسم */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="onboarding-first-name"
                        className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                      >
                        الاسم
                      </label>
                      <input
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
                        placeholder="مثال: عبد الله"
                        className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none px-4 py-3 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 transition-colors"
                      />
                      {errors.firstName && (
                        <p className="text-xs font-bold text-[#B84A2D]">
                          {errors.firstName}
                        </p>
                      )}
                    </div>

                    {/* 3. اسم العائلة */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="onboarding-family-name"
                        className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                      >
                        اسم العائلة
                      </label>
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
                        placeholder="مثال: القحطاني، السنوسي، الدوسري..."
                        className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none px-4 py-3 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 transition-colors"
                      />
                      {errors.familyName && (
                        <p className="text-xs font-bold text-[#B84A2D]">
                          {errors.familyName}
                        </p>
                      )}
                    </div>

                    {/* 4. اسم الأب */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="onboarding-father-name"
                        className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                      >
                        اسم الأب
                      </label>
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
                        placeholder="مثال: محمد"
                        className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none px-4 py-3 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 transition-colors"
                      />
                      {errors.fatherName && (
                        <p className="text-xs font-bold text-[#B84A2D]">
                          {errors.fatherName}
                        </p>
                      )}
                    </div>

                    {/* 5. الدولة الحالية */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="onboarding-current-country"
                        className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                      >
                        الدولة الحالية
                      </label>
                      <select
                        id="onboarding-current-country"
                        value={form.originCountry}
                        onChange={(e) => {
                          onChangeForm((prev) => ({
                            ...prev,
                            originCountry: e.target.value,
                          }));
                          if (errors.originCountry) {
                            setErrors((prev) => ({
                              ...prev,
                              originCountry: undefined,
                            }));
                          }
                        }}
                        className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none px-4 py-3 text-sm text-[#1F1F1C] transition-colors cursor-pointer"
                      >
                        {ORIGIN_COUNTRY_OPTIONS.map((countryName) => (
                          <option key={countryName} value={countryName}>
                            {countryName}
                          </option>
                        ))}
                        <option value="دولة أخرى (خارج العالم العربي)">
                          دولة أخرى (خارج العالم العربي)
                        </option>
                      </select>
                      {errors.originCountry && (
                        <p className="text-xs font-bold text-[#B84A2D]">
                          {errors.originCountry}
                        </p>
                      )}
                    </div>

                    {/* 6. أصل العائلة / المنطقة (bound directly to originRegion) */}
                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor="onboarding-origin-region"
                        className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                      >
                        أصل العائلة / المنطقة
                      </label>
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
                        placeholder="مثال: نجد، سراة عبيدة، صعيد مصر، الكرك، حلب، تعز..."
                        className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none px-4 py-3 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 transition-colors"
                      />
                      {errors.originRegion && (
                        <p className="text-xs font-bold text-[#B84A2D]">
                          {errors.originRegion}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Progressive Collapsible Optional Drawer: Tribe & Branch */}
                  <div className="rounded-2xl bg-[#F5F1E8]/80 border border-[#D8C7B2]/85 overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setShowOptionalTribeDrawer((prev) => !prev)
                      }
                      aria-expanded={showOptionalTribeDrawer}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-xs sm:text-sm font-display font-bold text-[#1F1F1C]/85 hover:text-[#1F1F1C] transition-colors cursor-pointer"
                    >
                      <span>+ إضافة القبيلة أو الفخذ (اختياري)</span>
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
                                القبيلة (اختياري)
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
                                placeholder="مثال: عتيبة، قحطان، بني سليم..."
                                className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none px-3.5 py-2.5 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 transition-colors"
                              />
                            </div>

                            <div className="space-y-1.5 pt-3">
                              <label
                                htmlFor="onboarding-branch-name"
                                className="block text-xs font-display font-bold text-[#1F1F1C]/85"
                              >
                                الفخذ / الفرع (اختياري)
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
                                placeholder="اسم الفخذ أو البطن إن كان معروفاً"
                                className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none px-3.5 py-2.5 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 transition-colors"
                              />
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Quiet Integrated Password for Saving the Private Journey */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="onboarding-password"
                        className="block text-xs sm:text-sm font-display font-bold text-[#1F1F1C]"
                      >
                        كلمة المرور لحفظ رحلتك
                      </label>
                      <span className="text-[11px] text-[#1F1F1C]/55">
                        6 أحرف على الأقل
                      </span>
                    </div>
                    <div className="relative">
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
                        className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none pl-11 pr-4 py-3 text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 transition-colors text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? 'إخفاء كلمة المرور'
                            : 'إظهار كلمة المرور'
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1F1F1C]/55 hover:text-[#1F1F1C] transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-xs font-bold text-[#B84A2D]">
                        {errors.password}
                      </p>
                    )}
                  </div>

                  {/* Terms & Privacy Checkbox */}
                  <div className="space-y-1.5 pt-1">
                    <label className="flex items-start gap-3 cursor-pointer select-none">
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
                        </button>
                        .
                      </span>
                    </label>
                    {errors.agreedToTerms && (
                      <p className="text-xs font-bold text-[#B84A2D]">
                        {errors.agreedToTerms}
                      </p>
                    )}
                  </div>

                  {/* Primary CTA */}
                  <div className="pt-2 space-y-3">
                    <button
                      type="submit"
                      className="w-full min-h-[52px] rounded-2xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-base font-display font-extrabold transition-colors cursor-pointer shadow-[0_10px_24px_-12px_rgba(217,119,87,0.65)]"
                    >
                      ابدأ رحلتي
                    </button>

                    {onGoogleRound1Signup && (
                      <button
                        type="button"
                        disabled={isGoogleLoading}
                        onClick={handleGoogleContinue}
                        className="w-full min-h-[46px] rounded-2xl bg-[#FDFBF7] hover:bg-[#E8DED2]/65 border border-[#D8C7B2] text-[#1F1F1C] text-xs sm:text-sm font-display font-bold transition-colors cursor-pointer flex items-center justify-center gap-2.5 disabled:opacity-60"
                      >
                        <svg
                          className="w-4 h-4 shrink-0"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                          />
                        </svg>
                        <span>المتابعة بحساب Google</span>
                      </button>
                    )}
                  </div>
                </form>

                {/* Faint Subtle Login Footer Link */}
                <div className="pt-2 border-t border-[#D8C7B2]/60 text-center">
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

                {/* Paid Plan Cards (Basic & Premium — Warm Ivory Palette) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-right">
                  {/* Basic Plan */}
                  <div className="rounded-2xl bg-[#FDFBF7] border border-[#D8C7B2] p-6 flex flex-col justify-between space-y-6">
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

                    <button
                      type="button"
                      onClick={() =>
                        onSelectPaidPlan({ planId: 'basic', billingCycle })
                      }
                      className="w-full min-h-[48px] rounded-xl bg-[#E8DED2] hover:bg-[#DFD2C2] border border-[#D8C7B2] text-[#1F1F1C] text-sm font-display font-extrabold transition-colors cursor-pointer"
                    >
                      اختيار الباقة الأساسية
                    </button>
                  </div>

                  {/* Premium Plan */}
                  <div className="rounded-2xl bg-[#FDFBF7] border-2 border-[#D97757] p-6 flex flex-col justify-between space-y-6 relative shadow-[0_12px_30px_-18px_rgba(217,119,87,0.35)]">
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

                    <button
                      type="button"
                      onClick={() =>
                        onSelectPaidPlan({ planId: 'premium', billingCycle })
                      }
                      className="w-full min-h-[48px] rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-sm font-display font-extrabold transition-colors cursor-pointer shadow-xs"
                    >
                      اختيار الباقة المميزة
                    </button>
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

      {/* Terms & Privacy Legal Modal */}
      {activeLegalModal && (
        <TermsAndPrivacyModal
          isOpen={true}
          documentType={activeLegalModal}
          onClose={() => setActiveLegalModal(null)}
        />
      )}
    </div>
  );
};
