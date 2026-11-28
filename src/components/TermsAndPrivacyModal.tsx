import React from 'react';
import { CheckCircle2, FileText, Lock, ShieldCheck, X } from 'lucide-react';
import { TERMS_AND_PRIVACY_VERSION } from '../data/recordKeeperContractData';

export type LegalDocumentType = 'terms' | 'privacy';

interface TermsAndPrivacyModalProps {
  isOpen: boolean;
  documentType?: LegalDocumentType;
  onClose: () => void;
  onAgree?: () => void;
}

export const TermsAndPrivacyModal: React.FC<TermsAndPrivacyModalProps> = ({
  isOpen,
  documentType = 'terms',
  onClose,
  onAgree,
}) => {
  if (!isOpen) return null;

  const isPrivacy = documentType === 'privacy';

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-[#1F1F1C]/50 backdrop-blur-[2px] p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-and-privacy-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] rounded-3xl bg-[#FDFBF7] border border-[#D8C7B2] shadow-[0_24px_60px_-24px_rgba(31,31,28,0.28)] flex flex-col overflow-hidden text-right">
        <div className="bg-[#E8DED2] text-[#1F1F1C] px-5 py-4 flex items-center justify-between gap-3 border-b border-[#D8C7B2]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] text-[#D97757] flex items-center justify-center shrink-0">
              {isPrivacy ? (
                <Lock className="w-5 h-5" />
              ) : (
                <FileText className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="text-[11px] font-mono font-bold text-[#D97757]">
                {TERMS_AND_PRIVACY_VERSION} · GeneaLab LLC (USA)
              </div>
              <h3
                id="terms-and-privacy-modal-title"
                className="text-sm sm:text-base font-display font-extrabold text-[#1F1F1C]"
              >
                {isPrivacy ? 'سياسة الخصوصية وحماية البيانات' : 'شروط الاستخدام'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-[#FDFBF7] hover:bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] flex items-center justify-center cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs sm:text-sm text-[#1F1F1C]/90 leading-relaxed bg-[#FDFBF7]">
          {isPrivacy ? (
            <>
              <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-2">
                <div className="font-display font-bold text-[#1F1F1C]">
                  1. التزام حماية الخصوصية والتشفير
                </div>
                <p>
                  تلتزم شركة جينيا لاب (GeneaLab LLC) المشغّلة لمنصة «جذوري» (Juthori.com) بحماية خصوصية جميع البيانات الشخصية والعائلية المودعة في الحساب وفق معايير التشفير المعتمدة، ولا يتم بيع أو مشاركة بيانات التواصل الخاصة بالمستخدم مع أي أطراف خارجية.
                </p>
              </div>

              <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-2">
                <div className="font-display font-bold text-[#1F1F1C]">
                  2. خصوصية الأفراد الأحياء وعزل بيانات الحساب
                </div>
                <p>
                  تُحفظ شجرة العائلة ومقتنيات «خزانتي» في مساحة سحابية معزولة وخاصة بحساب المستخدم، ولا تُنشر بيانات الأفراد الأحياء أو الوثائق للعموم إلا وفق إعدادات الخصوصية الصريحة التي يحددها صاحب الحساب، كما لا تُدمج بيانات الأحياء في قاعدة الأنساب التاريخية العامة.
                </p>
              </div>

              <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-2">
                <div className="font-display font-bold text-[#1F1F1C]">
                  3. حقوق المستخدم وسجل التدقيق الإلكتروني (Audit Trail)
                </div>
                <p>
                  يحق للمستخدم الوصول إلى بياناته وتحديثها أو طلب حذفها عبر القنوات الرسمية المعتمدة. ويقوم النظام بتوثيق الموافقة الإلكترونية على سياسة الخصوصية ورقم إصدارها ({TERMS_AND_PRIVACY_VERSION}) والبصمة الزمنية في سجل التدقيق الإلكتروني (Audit Trail) المرتبط بالحساب.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-2">
                <div className="font-display font-bold text-[#1F1F1C]">
                  1. الإطار القانوني ونطاق استخدام المنصة
                </div>
                <p>
                  تُدار منصة «جذوري» (Juthori.com) بواسطة شركة جينيا لاب (GeneaLab LLC) المسجلة في الولايات المتحدة الأمريكية. يُنظم استخدام الحساب الوصول إلى أدوات استكشاف الأنساب وبناء شجرة العائلة وإدارة الخزانة الرقمية وفق الباقة المفعّلة في الحساب.
                </p>
              </div>

              <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-2">
                <div className="font-display font-bold text-[#1F1F1C]">
                  2. طبيعة نتائج البحث والتوثيق المرجعي
                </div>
                <p>
                  تعتمد المنصة على المطابقة العلمية والأرشيفية مع أمهات كتب ومصادر الأنساب العربية المعتمدة، وتُقدم النتائج بوصفها عملاً بحثياً وتوثيقياً مرجعياً لا يُعد إثباتاً قضائياً أو اعتماداً حكومياً رسمياً. كما يخضع البدء في تأسيس شجرة العائلة في «شجرتي» أو رفع المستندات والوثائق في «خزانتي» لتوقيع «عقد أمين السجل» المستقل قبل تفعيل الإضافة والرفع.
                </p>
              </div>

              <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-2">
                <div className="font-display font-bold text-[#1F1F1C]">
                  3. التوثيق في سجل التدقيق الإلكتروني (Audit Trail)
                </div>
                <p>
                  عند إنشاء الحساب، يقوم النظام آلياً بتسجيل موافقة المستخدم الإلكترونية على شروط الاستخدام، ورقم الإصدار ({TERMS_AND_PRIVACY_VERSION})، والبصمة الزمنية، وعنوان البروتوكول (IP) في سجل التدقيق القانوني (Audit Trail) المرتبط بالحساب لضمان الحجية والشفافية.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="bg-[#F5F1E8] border-t border-[#D8C7B2] px-5 py-3.5 flex items-center justify-between gap-3">
          {onAgree ? (
            <button
              type="button"
              onClick={() => {
                onAgree();
                onClose();
              }}
              className="px-5 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs sm:text-sm font-display font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              {isPrivacy ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>
                {isPrivacy
                  ? 'قرأت سياسة الخصوصية وأوافق عليها'
                  : 'أوافق على شروط الاستخدام'}
              </span>
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/80 border border-[#D8C7B2] text-[#1F1F1C] text-xs font-bold cursor-pointer transition-colors"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
