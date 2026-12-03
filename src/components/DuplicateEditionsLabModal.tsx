import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  FolderGit2,
  Loader2,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import {
  CentralLibraryActorRole,
  CentralLibraryResourceItem,
  deleteDuplicateCentralResource,
  fetchCentralLibrarySiblings,
  verifyDistinctCentralEdition,
} from '../services/centralLibraryService';
import { HeritageBookCoverFrame } from './CentralLibraryResourceModal';

interface DuplicateEditionsLabModalProps {
  isOpen: boolean;
  sourceItem: CentralLibraryResourceItem | null;
  actorRole: CentralLibraryActorRole;
  canManage: boolean;
  coverBustByResource: Record<string, number>;
  onClose: () => void;
  onInspectInLens: (item: CentralLibraryResourceItem) => void;
  onResolved: (message: string) => void;
}

function fmtNum(n?: number | null): string {
  return Number(n || 0).toLocaleString('en-US');
}

export const DuplicateEditionsLabModal: React.FC<
  DuplicateEditionsLabModalProps
> = ({
  isOpen,
  sourceItem,
  actorRole,
  canManage,
  coverBustByResource,
  onClose,
  onInspectInLens,
  onResolved,
}) => {
  const [siblings, setSiblings] = useState<CentralLibraryResourceItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const [busyResourceId, setBusyResourceId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [transferTargetByRow, setTransferTargetByRow] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    if (!isOpen || !sourceItem) return;
    const controller = new AbortController();
    setIsLoading(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    setConfirmDeleteId(null);

    void fetchCentralLibrarySiblings(sourceItem.resource_id, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        if (!res.ok) {
          setErrorMsg(res.error || 'تعذر جلب النسخ المشتركة في العنوان.');
          setSiblings([sourceItem]);
        } else {
          const list = res.siblings.length > 0 ? res.siblings : [sourceItem];
          // Sort digitized primary editions first so comparison is effortless
          const sorted = [...list].sort((a, b) => {
            if (a.has_pdf !== b.has_pdf) return a.has_pdf ? -1 : 1;
            return (b.total_pages_sum || 0) - (a.total_pages_sum || 0);
          });
          setSiblings(sorted);
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setErrorMsg('تعذر الاتصال بالخادم لفحص النسخ المتطابقة.');
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [isOpen, sourceItem]);

  // Default transfer target = strongest digitized sibling (excluding the row being deleted)
  const primaryDigitizedSibling = useMemo(() => {
    return (
      siblings.find((s) => s.has_pdf) ||
      siblings[0] ||
      null
    );
  }, [siblings]);

  if (!isOpen || !sourceItem) return null;

  const getDefaultTransferTarget = (rowId: string): string => {
    if (transferTargetByRow[rowId] !== undefined) {
      return transferTargetByRow[rowId];
    }
    const otherDigitized = siblings.find(
      (s) => s.resource_id !== rowId && s.has_pdf
    );
    if (otherDigitized) return otherDigitized.resource_id;
    const anyOther = siblings.find((s) => s.resource_id !== rowId);
    return anyOther ? anyOther.resource_id : '';
  };

  const handleVerifyDistinct = async (sib: CentralLibraryResourceItem) => {
    if (!canManage || busyResourceId) return;
    setBusyResourceId(sib.resource_id);
    setErrorMsg(null);
    const res = await verifyDistinctCentralEdition({
      actor_role: actorRole,
      resource_id: sib.resource_id,
      verified: true,
    });
    setBusyResourceId(null);
    if (!res.ok) {
      setErrorMsg(res.error || 'تعذر اعتماد النسخة كطبعة مستقلة.');
      return;
    }
    setSiblings((prev) =>
      prev.map((row) =>
        row.resource_id === sib.resource_id
          ? { ...row, is_verified_distinct_edition: true }
          : row
      )
    );
    const msg =
      res.message ||
      `✓ تم اعتماد «${sib.title}» (#${sib.short_id || sib.resource_id.slice(0, 8)}) كطبعة مستقلة رسمية.`;
    setFeedbackMsg(msg);
    onResolved(msg);
  };

  const handleConfirmDeleteDuplicate = async (
    sib: CentralLibraryResourceItem
  ) => {
    if (!canManage || busyResourceId) return;
    const targetId = getDefaultTransferTarget(sib.resource_id);
    setBusyResourceId(sib.resource_id);
    setErrorMsg(null);
    const res = await deleteDuplicateCentralResource({
      actor_role: actorRole,
      resource_id: sib.resource_id,
      transfer_to_resource_id: targetId || undefined,
    });
    setBusyResourceId(null);
    setConfirmDeleteId(null);

    if (!res.ok) {
      setErrorMsg(res.error || 'تعذر حذف النسخة المكررة.');
      return;
    }

    const remaining = siblings.filter(
      (row) => row.resource_id !== sib.resource_id
    );
    setSiblings(remaining);
    const msg =
      res.message ||
      `✓ تم دمج المشاريع وحذف النسخة المكررة (#${sib.short_id || sib.resource_id.slice(0, 8)}) بأمان تام.`;
    setFeedbackMsg(msg);
    onResolved(msg);

    if (remaining.length <= 1) {
      window.setTimeout(() => onClose(), 850);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-[#1F1F1C]/55 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      onClick={() => {
        if (!busyResourceId) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="مختبر فحص الازدواجية والطبعات المتعددة"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl max-h-[92dvh] rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] shadow-2xl flex flex-col overflow-hidden my-auto"
      >
        {/* Header */}
        <header className="px-5 sm:px-6 py-4 bg-[#F5F1E8] border-b border-[#D8C7B2] flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-display font-extrabold text-[#9A6B2F]">
              <Scale className="w-4 h-4 shrink-0" />
              <span>مختبر فحص الازدواجية والطبعات المتعددة (مقارنة جنباً إلى جنب)</span>
            </div>
            <h2 className="text-base sm:text-lg font-display font-extrabold text-[#1F1F1C] leading-snug">
              «{sourceItem.title}»
            </h2>
            <p className="text-[11.5px] text-[#1F1F1C]/65">
              يعرض المختبر جميع النسخ المشتركة في العنوان داخل قاعدة آدم برايم —
              بما فيها النسخ الفارغة بدون PDF — لحسم ما إذا كانت طبعة مستقلة
              رسمية أو تكراراً بالخطأ يُدمج ويُحذف بأمان.
            </p>
          </div>
          <button
            type="button"
            disabled={Boolean(busyResourceId)}
            onClick={onClose}
            aria-label="إغلاق مختبر المقارنة"
            className="w-9 h-9 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] flex items-center justify-center text-[#1F1F1C] cursor-pointer disabled:opacity-45 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Scrollable Comparison Workspace */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {errorMsg && (
            <div className="rounded-xl bg-[#FDF1EE] border border-[#D97757]/55 px-4 py-2.5 text-xs font-bold text-[#A84327] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {feedbackMsg && (
            <div className="rounded-xl bg-[#EDF5F0] border border-[#2E5239]/35 px-4 py-2.5 text-xs font-bold text-[#2E5239] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedbackMsg}</span>
            </div>
          )}

          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-6 h-6 text-[#9A6B2F] animate-spin" />
              <p className="text-xs font-display font-bold text-[#1F1F1C]/70">
                جارٍ استدعاء جميع النسخ والطبعات المشتركة في العنوان (بما فيها
                النسخ غير المرقمنة)...
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#1F1F1C]/70">
                <span className="font-display font-bold tabular-nums">
                  عدد النسخ المشتركة في العنوان: {fmtNum(siblings.length)} نسخة
                  (مرقمنة: {fmtNum(siblings.filter((s) => s.has_pdf).length)} ·
                  فارغة بدون PDF:{' '}
                  {fmtNum(siblings.filter((s) => !s.has_pdf).length)})
                </span>
                {primaryDigitizedSibling && (
                  <span className="text-[11px] text-[#2E5239] font-bold">
                    الطبعة المرقمنة الرئيسية المقترحة للاستقبال: #
                    {primaryDigitizedSibling.short_id ||
                      primaryDigitizedSibling.resource_id.slice(0, 8)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {siblings.map((sib) => {
                  const isBusy = busyResourceId === sib.resource_id;
                  const isConfirmingDel = confirmDeleteId === sib.resource_id;
                  const otherSiblings = siblings.filter(
                    (o) => o.resource_id !== sib.resource_id
                  );
                  const selectedTarget = getDefaultTransferTarget(
                    sib.resource_id
                  );
                  const isOriginCard =
                    sib.resource_id === sourceItem.resource_id;

                  return (
                    <article
                      key={sib.resource_id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                        sib.has_pdf
                          ? 'bg-[#FDFBF7] border-[#B4843F]/65'
                          : 'bg-[#F5F1E8] border-[#D8C7B2]'
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Top row: Cover + Core Bibliographic Comparison */}
                        <div className="flex items-start gap-3">
                          <HeritageBookCoverFrame
                            resourceId={sib.resource_id}
                            title={sib.title}
                            author={sib.author}
                            hasCustomCover={sib.has_custom_cover}
                            hasAnyCover={sib.has_any_cover}
                            cacheBuster={coverBustByResource[sib.resource_id]}
                            canUploadCover={false}
                            size="card"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono">
                              <span className="font-extrabold text-[#9A6B2F]">
                                #{sib.short_id || sib.resource_id.slice(0, 8)}
                              </span>
                              {isOriginCard && (
                                <span className="font-sans font-bold text-[#D97757]">
                                  · البطاقة المختارة
                                </span>
                              )}
                            </div>
                            <h3 className="text-sm font-display font-extrabold text-[#1F1F1C] leading-snug">
                              {sib.title}
                            </h3>
                            <div
                              className={`text-xs font-bold inline-flex items-center gap-1 tabular-nums ${
                                sib.has_pdf
                                  ? 'text-[#2E5239]'
                                  : 'text-[#A84327]'
                              }`}
                            >
                              <FileText className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {sib.has_pdf
                                  ? `مرقمنة: ${fmtNum(
                                      sib.volumes_count
                                    )} مجلد (${fmtNum(sib.total_pages_sum)} ص)`
                                  : 'فارغة بدون PDF'}
                              </span>
                            </div>
                            {sib.is_verified_distinct_edition && (
                              <div className="text-[11px] font-extrabold text-[#2E5239] inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>معتمدة كطبعة مستقلة</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Key Edition Diff Fields */}
                        <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DAC8] p-3 space-y-1.5 text-[11.5px] text-[#1F1F1C]/85">
                          <div>
                            <strong className="text-[#1F1F1C]/60">المؤلف: </strong>
                            <span>{sib.author || 'غير مسجل'}</span>
                          </div>
                          <div>
                            <strong className="text-[#1F1F1C]/60">الطبعة: </strong>
                            <span>
                              {[sib.edition, sib.edition_number ? `رقم ${sib.edition_number}` : null]
                                .filter(Boolean)
                                .join(' · ') || 'غير محددة'}
                            </span>
                          </div>
                          <div>
                            <strong className="text-[#1F1F1C]/60">الناشر: </strong>
                            <span>
                              {[sib.publishers, sib.pub_year]
                                .filter(Boolean)
                                .join(' · ') || 'غير محدد'}
                            </span>
                          </div>
                          <div className="pt-1 border-t border-[#E5DAC8] flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums">
                            <span className="inline-flex items-center gap-1 font-bold text-[#D97757]">
                              <FolderGit2 className="w-3 h-3" />
                              مشاريع آدم: {fmtNum(sib.adam_projects.length)}
                            </span>
                            <span className="text-[#1F1F1C]/65">
                              ألفا: {fmtNum(sib.alpha_records_count)}
                            </span>
                            <span className="text-[#1F1F1C]/65">
                              شجرة آدم: {fmtNum(sib.adam_mentions_count)}
                            </span>
                          </div>
                          {sib.adam_projects.length > 0 && (
                            <div className="text-[10.5px] text-[#1F1F1C]/70 leading-relaxed">
                              {sib.adam_projects.slice(0, 3).join(' · ')}
                              {sib.adam_projects.length > 3
                                ? ` (+${sib.adam_projects.length - 3})`
                                : ''}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 3 Decision Buttons */}
                      <div className="space-y-2 pt-2 border-t border-[#D8C7B2]/70">
                        {/* Decision 1: Preview in Lens (if has_pdf) */}
                        {sib.has_pdf && (
                          <button
                            type="button"
                            onClick={() => onInspectInLens(sib)}
                            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE7DA] border border-[#9A6B2F]/60 text-[#9A6B2F] text-xs font-display font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>👁 معاينة بالعدسة</span>
                          </button>
                        )}

                        {canManage && (
                          <>
                            {/* Decision 2: Verify as Distinct Official Edition */}
                            <button
                              type="button"
                              disabled={
                                Boolean(busyResourceId) ||
                                Boolean(sib.is_verified_distinct_edition)
                              }
                              onClick={() => void handleVerifyDistinct(sib)}
                              className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#EDF5F0] hover:bg-[#DFECE4] disabled:opacity-55 border border-[#2E5239]/40 text-[#2E5239] text-xs font-display font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              {isBusy && !isConfirmingDel ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {sib.is_verified_distinct_edition
                                  ? '✓ معتمدة كطبعة مستقلة'
                                  : '✓ اعتماد كطبعة مستقلة (ليست مكررة بالخطأ)'}
                              </span>
                            </button>

                            {/* Decision 3: Merge Projects & Safely Delete Duplicate */}
                            {otherSiblings.length > 0 && (
                              isConfirmingDel ? (
                                <div className="rounded-xl bg-[#FDF1EE] border border-[#D97757] p-3 space-y-2">
                                  <div className="text-[11px] font-bold text-[#A84327]">
                                    سيتم نقل أي مشاريع أو ملفات إلى الطبعة المختارة ثم حذف هذه النسخة المكررة:
                                  </div>
                                  <select
                                    aria-label="الطبعة المستقبِلة للمشاريع"
                                    value={selectedTarget}
                                    onChange={(e) =>
                                      setTransferTargetByRow((prev) => ({
                                        ...prev,
                                        [sib.resource_id]: e.target.value,
                                      }))
                                    }
                                    className="w-full rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] px-2.5 py-1.5 text-[11px] font-bold text-[#1F1F1C]"
                                  >
                                    {otherSiblings.map((target) => (
                                      <option
                                        key={target.resource_id}
                                        value={target.resource_id}
                                      >
                                        #{target.short_id || target.resource_id.slice(0, 8)} —{' '}
                                        {target.has_pdf
                                          ? `مرقمنة (${target.volumes_count} مجلد)`
                                          : 'بدون PDF'}
                                        {target.edition ? ` · ${target.edition}` : ''}
                                      </option>
                                    ))}
                                  </select>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleConfirmDeleteDuplicate(sib)
                                      }
                                      className="flex-1 min-h-[34px] px-3 py-1 rounded-lg bg-[#A84327] hover:bg-[#8E351D] text-[#FAF7F2] text-[11px] font-display font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                                    >
                                      {isBusy ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Trash2 className="w-3.5 h-3.5" />
                                      )}
                                      <span>تأكيد الدمج والحذف النهائي</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                                    >
                                      إلغاء
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={Boolean(busyResourceId)}
                                  onClick={() =>
                                    setConfirmDeleteId(sib.resource_id)
                                  }
                                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FDF1EE] hover:bg-[#F7E3DA] border border-[#D97757]/60 text-[#A84327] text-xs font-display font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>🗑️ دمج المشاريع وحذف النسخة المكررة</span>
                                </button>
                              )
                            )}
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <footer className="px-5 sm:px-6 py-3 bg-[#F5F1E8] border-t border-[#D8C7B2] flex items-center justify-end shrink-0">
          <button
            type="button"
            disabled={Boolean(busyResourceId)}
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-display font-bold text-[#1F1F1C] cursor-pointer"
          >
            إغلاق المختبر
          </button>
        </footer>
      </div>
    </div>
  );
};
