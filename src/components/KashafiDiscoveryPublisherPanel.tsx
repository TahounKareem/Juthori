import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Loader2, Send, Sparkles } from 'lucide-react';
import { KashafiDiscoveryCategory } from '../types/juthori';
import { createKashafiItem } from '../services/kashafiService';
import { fetchAllCustomerProfilesForResearch } from '../services/researchManagerService';

type ResearchCustomerProfileItem = Awaited<
  ReturnType<typeof fetchAllCustomerProfilesForResearch>
>[number];

interface KashafiDiscoveryPublisherPanelProps {
  activeStaffName: string;
  activeStaffRole: string;
  prefill?: {
    targetUserId?: string;
    targetFamilyName?: string;
    title?: string;
    summary?: string;
    sourceCitation?: string;
    pageReference?: string;
    excerptQuote?: string;
    relatedTicketId?: string;
  } | null;
  onPublished?: (
    msg: string,
    meta?: {
      targetUserId: string;
      targetFamilyName: string;
      title: string;
      category: KashafiDiscoveryCategory;
    }
  ) => void;
}

const DISCOVERY_CATEGORY_OPTIONS: Array<{
  value: KashafiDiscoveryCategory;
  label: string;
}> = [
  { value: 'sources', label: 'مصدر مرجعي' },
  { value: 'documents', label: 'وثيقة أرشيفية' },
  { value: 'stories', label: 'سيرة وتاريخ' },
];

export const KashafiDiscoveryPublisherPanel: React.FC<
  KashafiDiscoveryPublisherPanelProps
> = ({ activeStaffName, activeStaffRole, prefill, onPublished }) => {
  const [customers, setCustomers] = useState<ResearchCustomerProfileItem[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [category, setCategory] = useState<KashafiDiscoveryCategory>('sources');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [sourceCitation, setSourceCitation] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [pageReference, setPageReference] = useState('');
  const [centuryOrYear, setCenturyOrYear] = useState('');
  const [excerptQuote, setExcerptQuote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchAllCustomerProfilesForResearch()
      .then((list) => {
        if (!active) return;
        const sorted = [...list].sort((a, b) => {
          const aPrem = a.subscriptionTier === 'premium_annual' ? 1 : 0;
          const bPrem = b.subscriptionTier === 'premium_annual' ? 1 : 0;
          return bPrem - aPrem;
        });
        setCustomers(sorted);
        if (sorted.length > 0 && !selectedUserId) {
          setSelectedUserId(sorted[0].userId);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingCustomers(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.targetUserId) setSelectedUserId(prefill.targetUserId);
    if (prefill.title) setTitle(prefill.title);
    if (prefill.summary) setSummary(prefill.summary);
    if (prefill.sourceCitation) setSourceCitation(prefill.sourceCitation);
    if (prefill.pageReference) setPageReference(prefill.pageReference);
    if (prefill.excerptQuote) setExcerptQuote(prefill.excerptQuote);
  }, [prefill]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.userId === selectedUserId) || null,
    [customers, selectedUserId]
  );

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!selectedCustomer && !prefill?.targetUserId) {
      setFeedback({
        type: 'error',
        text: 'يرجى اختيار العميل المستهدف قبل نشر بطاقة الاكتشاف.',
      });
      return;
    }
    if (!title.trim() || !summary.trim()) {
      setFeedback({
        type: 'error',
        text: 'يرجى كتابة عنوان الاكتشاف والملخص التاريخي.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const targetUid = selectedCustomer?.userId || prefill?.targetUserId || '';
      const targetFamily =
        selectedCustomer?.familyName ||
        prefill?.targetFamilyName ||
        'العائلة الكريمة';

      await createKashafiItem({
        targetUserId: targetUid,
        targetUserEmail: selectedCustomer?.email,
        targetFamilyName: targetFamily,
        type: 'lineage_discovery',
        title: title.trim(),
        summary: summary.trim(),
        details: excerptQuote.trim() || undefined,
        sourceCitation: sourceCitation.trim() || undefined,
        bookAuthor: bookAuthor.trim() || undefined,
        pageReference: pageReference.trim() || undefined,
        centuryOrYear: centuryOrYear.trim() || undefined,
        excerptQuote: excerptQuote.trim() || undefined,
        discoveryCategory: category,
        relatedTicketId: prefill?.relatedTicketId,
        authorName: activeStaffName || 'هيئة بحوث جذوري',
        authorRole: activeStaffRole || 'مدير البحوث',
        approvalStatus: 'approved',
        approvedByName: activeStaffName || 'مدير البحوث',
        approvedAt: new Date().toISOString(),
      });

      const publishedTitle = title.trim();
      const okMsg = `تم نشر إضاءة كشّافي الموثقة لحساب عائلة «${targetFamily}» بنجاح ✓`;
      setFeedback({ type: 'success', text: okMsg });
      setTitle('');
      setSummary('');
      setSourceCitation('');
      setBookAuthor('');
      setPageReference('');
      setCenturyOrYear('');
      setExcerptQuote('');
      onPublished?.(okMsg, {
        targetUserId: targetUid,
        targetFamilyName: targetFamily,
        title: publishedTitle,
        category,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'تعذر حفظ بطاقة الاكتشاف حالياً، يرجى إعادة المحاولة.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      data-testid="kashafi-discovery-publisher-panel"
      className="rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] p-5 sm:p-6 space-y-4 shadow-2xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8DED2] pb-3.5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#F5F1E8] border border-[#D8C7B2] text-[#D97757] text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>محرر إثراء كشّافي للباقة المميزة</span>
          </div>
          <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C]">
            نشر بطاقة اكتشاف تاريخية موثقة إلى كشّافي العميل
          </h3>
          <p className="text-xs text-[#1F1F1C]/70">
            تصل البطاقة مباشرة إلى صفحة «كشّافي» وإشعارات العميل مع التوثيق المرجعي الكامل
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C]">
          <BookOpen className="w-3.5 h-3.5 text-[#D97757]" />
          <span>مصدر مرجعي · وثيقة · سيرة وتاريخ</span>
        </div>
      </div>

      <form onSubmit={handlePublish} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Target Customer Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1F1F1C]">
              العميل المستهدف
            </label>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              disabled={loadingCustomers}
              className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2.5 text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
            >
              {loadingCustomers ? (
                <option value="">جارٍ تحميل قائمة العملاء...</option>
              ) : customers.length === 0 ? (
                <option value="">لا يوجد عملاء مسجلون حالياً</option>
              ) : (
                customers.map((c) => {
                  const tierLabel =
                    c.subscriptionTier === 'premium_annual'
                      ? 'الباقة المميزة'
                      : 'الباقة الأساسية';
                  return (
                    <option key={c.userId} value={c.userId}>
                      {c.fullName} — عائلة {c.familyName} ({tierLabel})
                    </option>
                  );
                })
              )}
            </select>
          </div>

          {/* Discovery Category Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1F1F1C]">
              تصنيف الإضاءة التاريخية
            </label>
            <div className="grid grid-cols-3 gap-2">
              {DISCOVERY_CATEGORY_OPTIONS.map((opt) => {
                const active = category === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCategory(opt.value)}
                    className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757]'
                        : 'bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#1F1F1C] border-[#D8C7B2]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1F1F1C]">
              عنوان الاكتشاف أو الإضاءة
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: ذكر الأسرة ومواطن استقرارها في معجم الأسر"
              className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2 text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1F1F1C]">
              اسم المصدر أو الكتاب المرجعي
            </label>
            <input
              type="text"
              value={sourceCitation}
              onChange={(e) => setSourceCitation(e.target.value)}
              placeholder="اسم الكتاب أو الوثيقة الأرشيفية"
              className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2 text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#1F1F1C]">
              المؤلف أو الجهة
            </label>
            <input
              type="text"
              value={bookAuthor}
              onChange={(e) => setBookAuthor(e.target.value)}
              placeholder="اسم المؤلف أو الأرشيف"
              className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#1F1F1C]">
              الجزء والصفحة
            </label>
            <input
              type="text"
              value={pageReference}
              onChange={(e) => setPageReference(e.target.value)}
              placeholder="مثال: ج 2، ص 144"
              className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#1F1F1C]">
              الحقبة أو القرن
            </label>
            <input
              type="text"
              value={centuryOrYear}
              onChange={(e) => setCenturyOrYear(e.target.value)}
              placeholder="مثال: القرن الثالث عشر الهجري"
              className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#1F1F1C]">
            الملخص التحليلي للعميل
          </label>
          <textarea
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="ملخص واضح يبيّن للعميل قيمة هذا الاكتشاف وصلته بأسرته..."
            className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#1F1F1C]">
            نص الاقتباس المرجعي
          </label>
          <textarea
            rows={2}
            value={excerptQuote}
            onChange={(e) => setExcerptQuote(e.target.value)}
            placeholder="المقتطف النصي الموثق من المصدر أو الوثيقة..."
            className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
          />
        </div>

        {feedback && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-bold border flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-[#EDF5F0] border-[#2E5239]/35 text-[#2E5239]'
                : 'bg-[#FAF3EC] border-[#D97757]/50 text-[#D97757]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>نشر البطاقة في كشّافي العميل</span>
          </button>
        </div>
      </form>
    </section>
  );
};
