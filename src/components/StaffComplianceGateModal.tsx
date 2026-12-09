import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Lock,
  LogOut,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  LegalDocumentCode,
  LegalDocumentRecord,
  StaffComplianceGateStatus,
  recordComplianceConsent,
} from '../services/complianceService';
import { logTeamAction } from '../utils/teamAuditLogger';
import { normalizeRole } from '../constants/rolesRegistry';

interface StaffComplianceGateModalProps {
  member: {
    id: string;
    fullName: string;
    email: string;
    role: string;
  };
  gateStatus: StaffComplianceGateStatus;
  onComplianceSigned: () => Promise<void> | void;
  onSignOut: () => void;
  onClose?: () => void;
}

export const StaffComplianceGateModal: React.FC<StaffComplianceGateModalProps> = ({
  member,
  gateStatus,
  onComplianceSigned,
  onSignOut,
  onClose,
}) => {
  const pendingDocs = useMemo<LegalDocumentRecord[]>(() => {
    const neededCodes = new Set<LegalDocumentCode>([
      ...gateStatus.missingDocCodes,
      ...gateStatus.outdatedDocCodes,
    ]);
    const list = gateStatus.requiredDocs.filter((d) =>
      neededCodes.has(d.docCode)
    );
    return list.length > 0 ? list : gateStatus.requiredDocs;
  }, [gateStatus]);

  const [activeDocCode, setActiveDocCode] = useState<LegalDocumentCode>(
    pendingDocs[0]?.docCode || 'TEAM_SERVICE_AGREEMENT'
  );
  const [ackServiceIp, setAckServiceIp] = useState(false);
  const [ackNdaConfidentiality, setAckNdaConfidentiality] = useState(false);
  const [typedFullName, setTypedFullName] = useState(member.fullName || '');
  const [nationalOrEmployeeId, setNationalOrEmployeeId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeDoc =
    pendingDocs.find((d) => d.docCode === activeDocCode) || pendingDocs[0];

  const cleanTypedName = typedFullName.trim().replace(/\s+/g, ' ');
  const nameWordsCount = cleanTypedName
    ? cleanTypedName.split(' ').filter((w) => w.length >= 2).length
    : 0;
  const isNameValid = cleanTypedName.length >= 6 && nameWordsCount >= 2;

  const canSubmit =
    !isSubmitting && ackServiceIp && ackNdaConfidentiality && isNameValid;

  const handleSignContracts = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!ackServiceIp || !ackNdaConfidentiality) {
      setErrorMsg(
        'يرجى تأكيد الإقرارين القانونيين الخاصين بعقد الخدمة وانتقال الملكية الفكرية واتفاقية السرية (NDA).'
      );
      return;
    }
    if (!isNameValid) {
      setErrorMsg(
        'يرجى كتابة الاسم القانوني الكامل (اسمين على الأقل) لاعتماد التوقيع الإلكتروني.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      for (const docRec of pendingDocs) {
        const statement =
          docRec.docCode === 'TEAM_NDA_CONFIDENTIALITY'
            ? `أقر أنا (${cleanTypedName}) بصفتي (${member.role}) بقراءتي الكاملة وقبولي الملزم لاتفاقية عدم الإفصاح وسرية البيانات وحماية أصول منصة جذوري (${docRec.currentVersion}) دون تحفظ.`
            : `أقر أنا (${cleanTypedName}) بصفتي (${member.role}) بقراءتي الكاملة وقبولي الملزم لعقد تقديم الخدمة والتكليف المهني وانتقال الملكية الفكرية لمنصة جذوري (${docRec.currentVersion}).`;

        await recordComplianceConsent({
          consentScope: 'STAFF',
          userId: member.id,
          userFullName: cleanTypedName,
          userEmail: member.email,
          staffRole: normalizeRole(member.role),
          typedLegalSignature: cleanTypedName,
          nationalOrEmployeeId: nationalOrEmployeeId.trim() || undefined,
          docCode: docRec.docCode,
          docTitleAr: docRec.titleAr,
          docVersion: docRec.currentVersion,
          docHash: docRec.currentHash,
          capturePoint: 'STAFF_PORTAL_GATE',
          consentStatementAr: statement,
        });
      }

      void logTeamAction({
        action_type: 'APPROVE',
        module_key: 'COMPLIANCE',
        module_label_ar: 'الإمتثال والشئون القانونية',
        target_ref: member.email,
        summary_ar: `توقيع عضو الفريق "${cleanTypedName}" على عقود الخدمة والسرية (NDA)`,
        details: {
          memberId: member.id,
          signedDocs: pendingDocs.map((d) => `${d.docCode}@${d.currentVersion}`),
        },
        actorOverride: {
          uid: member.id,
          displayName: cleanTypedName,
          email: member.email,
          role: normalizeRole(member.role),
        },
      });

      await onComplianceSigned();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'تعذر توثيق التوقيع الإلكتروني في الوقت الحالي؛ يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[120] bg-[#2C221E]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-4xl bg-[#FCF9F4] border border-[#D8C7B2] rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Top Sovereign Header */}
        <div className="bg-[#2C221E] text-[#FAF6EE] px-5 sm:px-7 py-5 border-b-4 border-[#C26D4A] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#3E2F28] border border-[#5C473D] flex items-center justify-center text-[#E8A988] shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-[#D9B89C] tracking-wide">
                بوابة الامتثال القانوني الإلزامي لفريق منصة جذوري — شركة جينيا لاب
              </p>
              <h2 className="text-base sm:text-lg font-bold text-[#FAF6EE] mt-0.5">
                {onClose
                  ? 'توقيع عقد الخدمة واتفاقية سرية البيانات (NDA)'
                  : 'توقيع عقد الخدمة واتفاقية سرية البيانات (NDA) قبل الدخول للوحة العمل'}
              </h2>
            </div>
          </div>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#3E2F28] text-[#EFE6D8] hover:bg-[#4F3C33] border border-[#5C473D] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>إغلاق</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#3E2F28] text-[#EFE6D8] hover:bg-[#4F3C33] border border-[#5C473D] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </button>
          )}
        </div>

        {/* Staff Identity & Required Status Summary */}
        <div className="px-5 sm:px-7 py-4 bg-[#F6EFE4] border-b border-[#E5D9C8] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[#4A3B32]">
            <span>
              عضو الفريق:{' '}
              <strong className="text-[#2C221E]">{member.fullName}</strong>
            </span>
            <span>
              الصفة الوظيفية:{' '}
              <strong className="text-[#2C221E]">{member.role}</strong>
            </span>
            <span dir="ltr" className="font-mono text-[#6B5744]">
              {member.email}
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 text-[#8E482A] font-semibold">
            <Lock className="w-3.5 h-3.5" />
            <span>
              {gateStatus.outdatedDocCodes.length > 0
                ? 'تم إصدار نسخة قانونية محدثة تتطلب إعادة التوقيع'
                : `مطلوب توقيع ${pendingDocs.length} وثيقة قانونية ملزمة`}
            </span>
          </div>
        </div>

        <form onSubmit={handleSignContracts} className="p-5 sm:p-7 space-y-5">
          {/* Document Selector Tabs (when 2 docs are required) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pendingDocs.map((docRec, idx) => {
              const isSelected = activeDoc?.docCode === docRec.docCode;
              const isOutdated = gateStatus.outdatedDocCodes.includes(
                docRec.docCode
              );
              return (
                <button
                  key={docRec.docCode}
                  type="button"
                  onClick={() => setActiveDocCode(docRec.docCode)}
                  className={`text-right p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                    isSelected
                      ? 'bg-[#FAF6EE] border-[#C26D4A] ring-1 ring-[#C26D4A]/40'
                      : 'bg-white border-[#E5D9C8] hover:border-[#CBB89E]'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      isSelected
                        ? 'bg-[#C26D4A] text-white'
                        : 'bg-[#F3EAE0] text-[#5C4736]'
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#8E482A]">
                        الوثيقة {idx + 1} · {docRec.currentVersion}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#F3EAE0] text-[#5C4736] font-semibold">
                        {isOutdated ? 'إصدار محدث' : 'توقيع إلزامي'}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-[#2C221E] mt-1 line-clamp-2">
                      {docRec.titleAr}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Full Verbatim Legal Text Viewer */}
          {activeDoc && (
            <div className="rounded-xl border border-[#DFD1BE] bg-white overflow-hidden">
              <div className="px-4 py-3 bg-[#FAF6EE] border-b border-[#E5D9C8] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#2C221E]">
                    {activeDoc.titleAr}
                  </h3>
                  {activeDoc.subtitleAr && (
                    <p className="text-[11px] text-[#6B5744] mt-0.5">
                      {activeDoc.subtitleAr}
                    </p>
                  )}
                </div>
                <div className="text-left" dir="ltr">
                  <span className="block text-[10px] font-mono text-[#6B5744]">
                    {activeDoc.docCode} · {activeDoc.currentVersion}
                  </span>
                  <span className="block text-[10px] font-mono text-[#8A7562]">
                    SHA-256: {activeDoc.currentHash.slice(0, 18)}…
                  </span>
                </div>
              </div>
              <div className="p-4 sm:p-5 max-h-60 overflow-y-auto bg-[#FFFDF9]">
                <pre className="whitespace-pre-wrap font-sans text-xs sm:text-[13px] leading-7 text-[#3A2D26]">
                  {activeDoc.contentAr}
                </pre>
              </div>
            </div>
          )}

          {/* Mandatory Explicit Checkboxes */}
          <div className="space-y-2.5 bg-[#FAF6EE] border border-[#E5D9C8] rounded-xl p-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={ackServiceIp}
                onChange={(e) => setAckServiceIp(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-[#CBB89E] accent-[#C26D4A]"
              />
              <span className="text-xs sm:text-[13px] text-[#2C221E] leading-relaxed">
                أقر بأنني قرأت كامل بنود{' '}
                <strong>عقد تقديم الخدمة والتكليف المهني وانتقال الملكية الفكرية</strong>{' '}
                وأوافق على أن تؤول ملكية كافة المخرجات البحثية والفهارس والسجلات المنجزة عبر المنصة حصرياً لشركة جينيا لاب (منصة جذوري).
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer pt-2 border-t border-[#EAE0D1]">
              <input
                type="checkbox"
                checked={ackNdaConfidentiality}
                onChange={(e) => setAckNdaConfidentiality(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-[#CBB89E] accent-[#C26D4A]"
              />
              <span className="text-xs sm:text-[13px] text-[#2C221E] leading-relaxed">
                أتعهد التزاماً قانونياً لا رجعة فيه ببنود{' '}
                <strong>اتفاقية عدم الإفصاح وسرية البيانات (NDA)</strong>، وعدم نسخ أو تصوير أو تسريب أي بيانات للعملاء أو شجرة آدم أو مكتبة المصادر طوال مدة العمل وبعدها، مع علمي بتوثيق البصمة الزمنية وعنوان IP وختم التوثيق الرقمي.
              </span>
            </label>
          </div>

          {/* Typed Electronic Signature Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#2C221E] mb-1.5">
                الاسم القانوني الكامل للتوقيع الإلكتروني{' '}
                <span className="text-[#C26D4A]">*</span>
              </label>
              <input
                type="text"
                value={typedFullName}
                onChange={(e) => setTypedFullName(e.target.value)}
                placeholder="مثال: عبد الله بن محمد السالم"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8C7B2] text-sm text-[#2C221E] focus:outline-none focus:border-[#C26D4A] focus:ring-2 focus:ring-[#C26D4A]/20"
              />
              <p className="text-[11px] text-[#7A6653] mt-1">
                يُعتمد هذا الاسم كتوقيع إلكتروني ملزم يُدرج حرفياً في ملفك القانوني.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2C221E] mb-1.5">
                رقم الهوية الوطنية أو الرقم الوظيفي{' '}
                <span className="text-[#8A7562] font-normal">(اختياري)</span>
              </label>
              <input
                type="text"
                value={nationalOrEmployeeId}
                onChange={(e) => setNationalOrEmployeeId(e.target.value)}
                placeholder="مثال: 109XXXXXXX أو JTH-EMP-014"
                dir="ltr"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8C7B2] text-sm font-mono text-left text-[#2C221E] focus:outline-none focus:border-[#C26D4A] focus:ring-2 focus:ring-[#C26D4A]/20"
              />
              <p className="text-[11px] text-[#7A6653] mt-1">
                يُحفظ بسرية تامة داخل سجل الامتثال الخاص بالإدارة القانونية فقط.
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FBECE7] border border-[#E2B4A2] text-[#8E3A1E] text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Action Footer */}
          <div className="pt-2 border-t border-[#E5D9C8] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[11px] text-[#6B5744]">
              <ShieldCheck className="w-4 h-4 text-[#C26D4A] shrink-0" />
              <span>
                يُوثَّق التوقيع ببصمة SHA-256 وختم زمني جنائي (UTC + IP + HMAC)
              </span>
            </div>

            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold bg-[#C26D4A] text-white hover:bg-[#AE5D3C] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جارٍ التوثيق وختم العقود…</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>أقر وأوقع إلكترونياً</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
