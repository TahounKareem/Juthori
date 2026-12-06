import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, Loader2, X } from 'lucide-react';
import { ORIGIN_COUNTRY_OPTIONS } from '../data/arabCountries';
import {
  LegalDocumentType,
  TermsAndPrivacyModal,
} from './TermsAndPrivacyModal';

export interface GoogleProfileCompletionFields {
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  originCountry: string;
  originRegion: string;
  tribeName: string;
  branchName: string;
}

interface GoogleProfileCompletionModalProps {
  isOpen: boolean;
  email: string;
  displayName?: string;
  avatarUrl?: string;
  initialValues: GoogleProfileCompletionFields;
  isSubmitting?: boolean;
  onSubmit: (fields: GoogleProfileCompletionFields) => Promise<void> | void;
  onCancel: () => void;
}

export const GoogleProfileCompletionModal: React.FC<
  GoogleProfileCompletionModalProps
> = ({
  isOpen,
  email,
  displayName,
  avatarUrl,
  initialValues,
  isSubmitting = false,
  onSubmit,
  onCancel,
}) => {
  const [fields, setFields] =
    useState<GoogleProfileCompletionFields>(initialValues);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [activeLegalModal, setActiveLegalModal] =
    useState<LegalDocumentType | null>(null);
  const [errors, setErrors] = useState<
    Partial<
      Record<
        keyof GoogleProfileCompletionFields | 'agreedToTerms' | 'general',
        string
      >
    >
  >({});

  useEffect(() => {
    if (isOpen) {
      setFields(initialValues);
      setAgreedToTerms(false);
      setActiveLegalModal(null);
      setErrors({});
    }
  }, [isOpen, initialValues]);

  if (!isOpen) return null;

  const updateField = <K extends keyof GoogleProfileCompletionFields>(
    key: K,
    value: GoogleProfileCompletionFields[K]
  ) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      delete next.general;
      return next;
    });
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<
      Record<
        keyof GoogleProfileCompletionFields | 'agreedToTerms' | 'general',
        string
      >
    > = {};

    if (!fields.firstName.trim()) {
      nextErrors.firstName = 'يرجى إدخال الاسم الأول.';
    }
    if (!fields.familyName.trim()) {
      nextErrors.familyName = 'يرجى إدخال اسم العائلة.';
    }
    if (!fields.originCountry.trim()) {
      nextErrors.originCountry = 'يرجى اختيار الدولة.';
    }
    if (!agreedToTerms) {
      nextErrors.agreedToTerms =
        'يرجى تأكيد الموافقة على شروط الاستخدام وسياسة الخصوصية وعقد تقديم الخدمة لإتمام إنشاء الحساب.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    try {
      await onSubmit({
        firstName: fields.firstName.trim(),
        fatherName: fields.fatherName.trim(),
        grandfatherName: fields.grandfatherName.trim(),
        familyName: fields.familyName.trim(),
        originCountry: fields.originCountry.trim(),
        originRegion: fields.originRegion.trim(),
        tribeName: fields.tribeName.trim(),
        branchName: fields.branchName.trim(),
      });
    } catch {
      setErrors({
        general: 'تعذّر حفظ بيانات الحساب حالياً. يرجى المحاولة مجدداً.',
      });
    }
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-onboarding-title"
      className="fixed inset-0 z-[95] bg-[#1F1F1C]/45 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-[490px] max-h-[92dvh] overflow-y-auto rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] p-5 sm:p-6 shadow-[0_24px_60px_-24px_rgba(31,31,28,0.28)] text-[#1F1F1C] space-y-4 my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2
              id="google-onboarding-title"
              className="text-lg sm:text-xl font-display font-extrabold text-[#1F1F1C] leading-snug"
            >
              استكمل بياناتك لإنشاء حسابك
            </h2>
            <p className="text-xs text-[#1F1F1C]/70 leading-relaxed">
              تم التحقق من حساب Google بنجاح. أكمل الحقول المطلوبة لتأسيس بطاقتك في «شجرتي» وبدء التوثيق.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="إغلاق"
            className="p-1.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C]/70 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Verified Google Identity Strip */}
        <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] px-3.5 py-2.5 flex items-center gap-3">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName || email}
              className="w-9 h-9 rounded-full object-cover border border-[#D8C7B2] shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-[#E8DED2] border border-[#D8C7B2] flex items-center justify-center text-xs font-display font-extrabold text-[#D97757] shrink-0">
              G
            </div>
          )}
          <div className="min-w-0 flex-1">
            {displayName && (
              <p className="text-xs font-display font-extrabold text-[#1F1F1C] truncate">
                {displayName}
              </p>
            )}
            <p
              dir="ltr"
              className="text-[11px] text-[#1F1F1C]/70 text-right truncate"
            >
              {email}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2E5239] shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>موثّق</span>
          </span>
        </div>

        {/* Form */}
        <form onSubmit={handleFormSubmit} className="space-y-3" noValidate>
          {/* Row 1: First, Father, Grandfather */}
          <div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label
                  htmlFor="google-first-name"
                  className="block text-[11px] font-bold text-[#1F1F1C] mb-1 truncate"
                >
                  الاسم الأول *
                </label>
                <input
                  id="google-first-name"
                  type="text"
                  autoFocus
                  value={fields.firstName}
                  onChange={(e) => updateField('firstName', e.target.value)}
                  className="w-full h-9 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-2.5 text-sm text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
                />
              </div>

              <div>
                <label
                  htmlFor="google-father-name"
                  className="block text-[11px] font-bold text-[#1F1F1C] mb-1 truncate"
                >
                  اسم الأب
                </label>
                <input
                  id="google-father-name"
                  type="text"
                  value={fields.fatherName}
                  onChange={(e) => updateField('fatherName', e.target.value)}
                  className="w-full h-9 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-2.5 text-sm text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
                />
              </div>

              <div>
                <label
                  htmlFor="google-grandfather-name"
                  className="block text-[11px] font-bold text-[#1F1F1C] mb-1 truncate"
                >
                  اسم الجد
                </label>
                <input
                  id="google-grandfather-name"
                  type="text"
                  value={fields.grandfatherName}
                  onChange={(e) =>
                    updateField('grandfatherName', e.target.value)
                  }
                  className="w-full h-9 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-2.5 text-sm text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
                />
              </div>
            </div>
            {errors.firstName && (
              <p className="mt-1 text-[11px] text-[#D97757] font-semibold">
                {errors.firstName}
              </p>
            )}
          </div>

          {/* Row 2: Family Name & Country */}
          <div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="google-family-name"
                  className="block text-[11px] font-bold text-[#1F1F1C] mb-1 truncate"
                >
                  اسم العائلة *
                </label>
                <input
                  id="google-family-name"
                  type="text"
                  value={fields.familyName}
                  onChange={(e) => updateField('familyName', e.target.value)}
                  className="w-full h-9 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-2.5 text-sm text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
                />
              </div>

              <div>
                <label
                  htmlFor="google-origin-country"
                  className="block text-[11px] font-bold text-[#1F1F1C] mb-1 truncate"
                >
                  الدولة *
                </label>
                <div className="relative">
                  <select
                    id="google-origin-country"
                    value={fields.originCountry}
                    onChange={(e) =>
                      updateField('originCountry', e.target.value)
                    }
                    className="w-full h-9 appearance-none rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] pr-2.5 pl-7 text-xs sm:text-sm text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757] cursor-pointer"
                  >
                    <option value="">اختر الدولة</option>
                    {ORIGIN_COUNTRY_OPTIONS.map((country) => (
                      <option key={country} value={country}>
                        {country}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-3.5 h-3.5 text-[#1F1F1C]/65 pointer-events-none absolute left-2 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
            {(errors.familyName || errors.originCountry) && (
              <p className="mt-1 text-[11px] text-[#D97757] font-semibold">
                {errors.familyName || errors.originCountry}
              </p>
            )}
          </div>

          {/* Row 3: Origin Region, Tribe, Branch */}
          <div className="rounded-2xl border border-[#D8C7B2] bg-[#FAF7F2] p-3 space-y-2.5">
            <div>
              <label
                htmlFor="google-origin-region"
                className="block text-[11px] font-bold text-[#1F1F1C] mb-1"
              >
                الموطن الأصلي
              </label>
              <input
                id="google-origin-region"
                type="text"
                value={fields.originRegion}
                onChange={(e) => updateField('originRegion', e.target.value)}
                className="w-full h-9 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-2.5 text-xs sm:text-sm text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="google-tribe-name"
                  className="block text-[11px] font-bold text-[#1F1F1C] mb-1"
                >
                  القبيلة
                </label>
                <input
                  id="google-tribe-name"
                  type="text"
                  value={fields.tribeName}
                  onChange={(e) => updateField('tribeName', e.target.value)}
                  className="w-full h-9 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-2.5 text-xs sm:text-sm text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
                />
              </div>

              <div>
                <label
                  htmlFor="google-branch-name"
                  className="block text-[11px] font-bold text-[#1F1F1C] mb-1"
                >
                  فرع القبيلة / فخذ القبيلة
                </label>
                <input
                  id="google-branch-name"
                  type="text"
                  value={fields.branchName}
                  onChange={(e) => updateField('branchName', e.target.value)}
                  className="w-full h-9 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-2.5 text-xs sm:text-sm text-[#1F1F1C] focus:outline-none focus:bg-[#FDFBF7] focus:border-[#D97757]"
                />
              </div>
            </div>
          </div>

          {/* Mandatory Terms & Privacy Consent (Audit Trail) */}
          <div className="space-y-1">
            <label className="flex items-start gap-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreedToTerms}
                onChange={(e) => {
                  setAgreedToTerms(e.target.checked);
                  setErrors((prev) => {
                    const next = { ...prev };
                    delete next.agreedToTerms;
                    delete next.general;
                    return next;
                  });
                }}
                className="mt-0.5 w-4 h-4 rounded accent-[#D97757] shrink-0 cursor-pointer"
              />
              <span className="text-[11.5px] leading-relaxed text-[#1F1F1C]/85">
                أوافق على{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setActiveLegalModal('terms');
                  }}
                  className="font-display font-bold text-[#D97757] underline underline-offset-2 hover:text-[#C46546] cursor-pointer"
                >
                  شروط الاستخدام
                </button>{' '}
                و
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setActiveLegalModal('privacy');
                  }}
                  className="font-display font-bold text-[#D97757] underline underline-offset-2 hover:text-[#C46546] cursor-pointer"
                >
                  سياسة الخصوصية
                </button>{' '}
                و
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setActiveLegalModal('contract');
                  }}
                  className="font-display font-bold text-[#D97757] underline underline-offset-2 hover:text-[#C46546] cursor-pointer"
                >
                  عقد تقديم الخدمة
                </button>{' '}
                وتوثيق موافقتي والتوقيع الإلكتروني في سجل التدقيق.
              </span>
            </label>
            {errors.agreedToTerms && (
              <p className="text-[11px] text-[#D97757] font-semibold">
                {errors.agreedToTerms}
              </p>
            )}
          </div>

          {errors.general && (
            <div
              role="alert"
              className="rounded-xl bg-[#E8DED2] border border-[#D97757] px-3 py-2 text-[11.5px] font-bold text-[#1F1F1C]"
            >
              {errors.general}
            </div>
          )}

          {/* Actions */}
          <div className="pt-1 flex items-center gap-2.5">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-2xl bg-[#D97757] hover:bg-[#C46546] disabled:opacity-65 text-[#F5F1E8] font-display font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري تأسيس حسابك...</span>
                </>
              ) : (
                <span>تأكيد البيانات وبدء حسابك المجاني</span>
              )}
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="min-h-[44px] px-4 rounded-2xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-display font-bold text-[#1F1F1C] cursor-pointer disabled:opacity-50"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>

      <TermsAndPrivacyModal
        isOpen={Boolean(activeLegalModal)}
        documentType={activeLegalModal || 'terms'}
        onClose={() => setActiveLegalModal(null)}
        onAgree={() => {
          setAgreedToTerms(true);
          setErrors((prev) => {
            const next = { ...prev };
            delete next.agreedToTerms;
            return next;
          });
        }}
      />
    </div>
  );
};
