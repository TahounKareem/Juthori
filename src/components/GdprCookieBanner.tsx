import React, { useEffect, useState } from 'react';
import { Check, Cookie, Settings2, ShieldCheck, X } from 'lucide-react';
import {
  OFFICIAL_JUTHORI_LEGAL_TEMPLATES,
  getSavedLocalCookiePreferences,
  recordCookieConsent,
} from '../services/complianceService';

interface GdprCookieBannerProps {
  hidden?: boolean;
  userId?: string;
  userEmail?: string;
  userFullName?: string;
}

export const GdprCookieBanner: React.FC<GdprCookieBannerProps> = ({
  hidden = false,
  userId,
  userEmail,
  userFullName,
}) => {
  const [visible, setVisible] = useState(false);
  const [showCustomizeModal, setShowCustomizeModal] = useState(false);
  const [showPolicySummary, setShowPolicySummary] = useState(false);
  const [functional, setFunctional] = useState(true);
  const [analytics, setAnalytics] = useState(true);
  const [marketing, setMarketing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (hidden) {
      setVisible(false);
      return;
    }
    const existing = getSavedLocalCookiePreferences();
    if (!existing) {
      const timer = window.setTimeout(() => setVisible(true), 600);
      return () => window.clearTimeout(timer);
    }
    setVisible(false);
  }, [hidden]);

  const cookieTemplate = OFFICIAL_JUTHORI_LEGAL_TEMPLATES.find(
    (t) => t.docCode === 'COOKIE_CMP'
  );

  const handleSave = async (
    mode: 'ACCEPT_ALL' | 'NECESSARY_ONLY' | 'CUSTOM',
    prefs?: { functional: boolean; analytics: boolean; marketing: boolean }
  ) => {
    setIsSaving(true);
    try {
      const resolved =
        mode === 'ACCEPT_ALL'
          ? { functional: true, analytics: true, marketing: true }
          : mode === 'NECESSARY_ONLY'
          ? { functional: false, analytics: false, marketing: false }
          : prefs || { functional, analytics, marketing };

      await recordCookieConsent({
        functional: resolved.functional,
        analytics: resolved.analytics,
        marketing: resolved.marketing,
        choiceMode: mode,
        userId: userId || undefined,
        userEmail: userEmail || undefined,
        userFullName: userFullName || undefined,
      });
      setVisible(false);
      setShowCustomizeModal(false);
    } finally {
      setIsSaving(false);
    }
  };

  if (hidden || (!visible && !showCustomizeModal)) {
    return null;
  }

  return (
    <>
      {/* Calm Juthori Bottom GDPR Banner */}
      {visible && !showCustomizeModal && (
        <div
          dir="rtl"
          role="dialog"
          aria-label="تفضيلات ملفات الارتباط والخصوصية"
          className="fixed bottom-4 left-4 right-4 z-[85] max-w-4xl mx-auto"
        >
          <div className="bg-[#FCF9F4] border border-[#D8C7B2] border-r-4 border-r-[#C26D4A] rounded-2xl shadow-xl px-4 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#F4EAE1] border border-[#DFCBB8] text-[#C26D4A] flex items-center justify-center shrink-0 mt-0.5">
                <Cookie className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-[#2C221E]">
                  نحترم خصوصيتك في منصة جذوري (GDPR)
                </h3>
                <p className="text-xs text-[#5C4B40] leading-relaxed">
                  نستخدم ملفات ارتباط ضرورية لأمن الجلسات، وأخرى اختيارية لتحسين سرعة البحث وتجربة عرض المشجرة. يمكنك قبول الكل أو الاكتفاء بالضرورية أو تخصيص اختياراتك.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSave('ACCEPT_ALL')}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#C26D4A] text-white hover:bg-[#AE5D3C] transition-colors cursor-pointer disabled:opacity-60"
              >
                قبول الكل
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSave('NECESSARY_ONLY')}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#2C221E] text-[#FAF6EE] hover:bg-[#3F312B] transition-colors cursor-pointer disabled:opacity-60"
              >
                الضرورية فقط
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setShowCustomizeModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#FAF6EE] border border-[#D8C7B2] text-[#2C221E] hover:bg-[#F3EAE0] transition-colors cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5 text-[#7A6653]" />
                <span>تخصيص</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detailed GDPR Cookie Preferences Modal */}
      {showCustomizeModal && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[95] bg-[#2C221E]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-xl bg-[#FCF9F4] border border-[#D8C7B2] rounded-2xl shadow-2xl overflow-hidden my-auto">
            <div className="px-5 py-4 bg-[#FAF6EE] border-b border-[#E5D9C8] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#F4EAE1] border border-[#DFCBB8] text-[#C26D4A] flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#2C221E]">
                    تخصيص تفضيلات ملفات الارتباط (GDPR / ePrivacy)
                  </h3>
                  <p className="text-[11px] text-[#6B5744]">
                    تُوثَّق اختياراتك في سجل الامتثال وتُربط بحسابك عند تسجيل الدخول
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomizeModal(false)}
                className="p-1.5 rounded-lg text-[#6B5744] hover:bg-[#EFE6D8] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              {/* Strictly Necessary */}
              <div className="p-3.5 rounded-xl bg-white border border-[#E5D9C8] flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#2C221E]">
                    ملفات الارتباط الضرورية (Strictly Necessary)
                  </p>
                  <p className="text-[11px] text-[#6B5744] mt-0.5 leading-relaxed">
                    أساسية للمصادقة وأمن الجلسات وحماية النماذج ولا يمكن تعطيلها.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F4EAE1] text-[#6E4934] text-[11px] font-bold shrink-0">
                  <Check className="w-3 h-3" />
                  <span>مفعّلة دائماً</span>
                </span>
              </div>

              {/* Functional */}
              <label className="p-3.5 rounded-xl bg-white border border-[#E5D9C8] flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-[#2C221E]">
                    ملفات وظيفية (Functional)
                  </p>
                  <p className="text-[11px] text-[#6B5744] mt-0.5 leading-relaxed">
                    تحفظ تفضيلات العرض والخط واللغة وتجعل تنقلك داخل المنصة أكثر سلاسة.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={functional}
                  onChange={(e) => setFunctional(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded accent-[#C26D4A]"
                />
              </label>

              {/* Analytics */}
              <label className="p-3.5 rounded-xl bg-white border border-[#E5D9C8] flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-[#2C221E]">
                    ملفات تحليلية (Analytics)
                  </p>
                  <p className="text-[11px] text-[#6B5744] mt-0.5 leading-relaxed">
                    تساعدنا في قياس سرعة الصفحات وجودة محرك البحث النسبي دون بيع أي بيانات.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded accent-[#C26D4A]"
                />
              </label>

              {/* Marketing */}
              <label className="p-3.5 rounded-xl bg-white border border-[#E5D9C8] flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-[#2C221E]">
                    ملفات تسويقية (Marketing)
                  </p>
                  <p className="text-[11px] text-[#6B5744] mt-0.5 leading-relaxed">
                    تُستخدم فقط بموافقتك لقياس فعالية الحملات التعريفية بخدمات جذوري.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={marketing}
                  onChange={(e) => setMarketing(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded accent-[#C26D4A]"
                />
              </label>

              {/* Expandable Official Cookie Policy */}
              {cookieTemplate && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowPolicySummary((v) => !v)}
                    className="text-[11px] font-semibold text-[#C26D4A] hover:underline cursor-pointer"
                  >
                    {showPolicySummary
                      ? 'إخفاء نص سياسة ملفات الارتباط (COOKIE_CMP)'
                      : 'عرض نص سياسة ملفات الارتباط الرسمية (COOKIE_CMP)'}
                  </button>
                  {showPolicySummary && (
                    <div className="mt-2 p-3 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] max-h-40 overflow-y-auto">
                      <pre className="whitespace-pre-wrap font-sans text-[11px] leading-6 text-[#4A3B32]">
                        {cookieTemplate.contentAr}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="px-5 py-4 bg-[#FAF6EE] border-t border-[#E5D9C8] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSave('NECESSARY_ONLY')}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-[#D8C7B2] text-[#2C221E] hover:bg-[#F3EAE0] cursor-pointer"
              >
                الاكتفاء بالضرورية فقط
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() =>
                    handleSave('CUSTOM', { functional, analytics, marketing })
                  }
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#2C221E] text-[#FAF6EE] hover:bg-[#3F312B] cursor-pointer"
                >
                  حفظ التفضيلات
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSave('ACCEPT_ALL')}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#C26D4A] text-white hover:bg-[#AE5D3C] cursor-pointer"
                >
                  قبول الكل
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
