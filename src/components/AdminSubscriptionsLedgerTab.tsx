import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  Filter,
  History,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import {
  AdminBillingLedgerRow,
  AdminBillingLedgerSummary,
  fetchAdminBillingLedger,
  getPlanCycleArabicLabel,
} from '../services/billingService';

interface AdminSubscriptionsLedgerTabProps {
  compactHeader?: boolean;
  /**
   * When rendered inside Tab 2 of «إدارة الطلبات وخدمة العملاء», hides the
   * redundant top banner and KPI cards because the parent workspace already
   * renders a single unified KPI strip above the 3 tabs.
   */
  embeddedMode?: boolean;
  /** Optional callback to propagate fresh live ledger snapshots back to the parent panel. */
  onLedgerLoaded?: (payload: {
    summary: AdminBillingLedgerSummary;
    rows: AdminBillingLedgerRow[];
    recentTransactions: AdminBillingLedgerRow[];
  }) => void;
}

const EMPTY_SUMMARY: AdminBillingLedgerSummary = {
  totalActiveSubscribers: 0,
  stripePaidSubscribers: 0,
  inviteCodeSubscribers: 0,
  totalStripeRevenueUsd: 0,
  breakdown: {
    basic_monthly: 0,
    basic_yearly: 0,
    premium_monthly: 0,
    premium_yearly: 0,
  },
};

function formatDateAr(raw?: string): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  try {
    return d.toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function formatStatusAr(raw?: string): { label: string; isPositive: boolean } {
  const clean = String(raw || 'active')
    .trim()
    .toLowerCase();
  if (
    clean === 'active' ||
    clean === 'paid' ||
    clean === 'completed' ||
    clean === 'succeeded' ||
    clean === 'trialing'
  ) {
    return { label: 'نشط', isPositive: true };
  }
  if (clean === 'past_due' || clean === 'pending') {
    return { label: 'قيد المراجعة', isPositive: false };
  }
  if (clean === 'canceled' || clean === 'cancelled') {
    return { label: 'ملغى', isPositive: false };
  }
  if (clean === 'expired') {
    return { label: 'منتهي', isPositive: false };
  }
  return { label: raw || 'نشط', isPositive: true };
}

export const AdminSubscriptionsLedgerTab: React.FC<
  AdminSubscriptionsLedgerTabProps
> = ({ compactHeader = false, embeddedMode = false, onLedgerLoaded }) => {
  const [channelFilter, setChannelFilter] = useState<'ALL' | 'STRIPE' | 'INVITE_CODE'>('ALL');
  const [planFilter, setPlanFilter] = useState<'ALL' | 'basic' | 'premium'>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [dataView, setDataView] = useState<'subscribers' | 'transactions'>('subscribers');

  const [summary, setSummary] = useState<AdminBillingLedgerSummary>(EMPTY_SUMMARY);
  const [subscriberRows, setSubscriberRows] = useState<AdminBillingLedgerRow[]>([]);
  const [transactionRows, setTransactionRows] = useState<AdminBillingLedgerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 260);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    const resp = await fetchAdminBillingLedger({
      channel: channelFilter,
      plan: planFilter,
      q: debouncedQuery || undefined,
    });

    if (!resp.ok) {
      setErrorMessage(
        resp.error || 'تعذّر جلب سجل الاشتراكات الحي من السيرفر حالياً.'
      );
      setLoading(false);
      return;
    }

    const nextSubscribers =
      resp.subscribers && resp.subscribers.length > 0 ? resp.subscribers : resp.rows;
    const nextTransactions = resp.recentTransactions ?? [];

    setSummary(resp.summary);
    setSubscriberRows(nextSubscribers);
    setTransactionRows(nextTransactions);

    // If active view is empty while the other dataset has records, automatically switch
    if (nextSubscribers.length === 0 && nextTransactions.length > 0) {
      setDataView('transactions');
    }

    setLastSyncedAt(
      new Date().toLocaleTimeString('ar-SA', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );

    if (
      onLedgerLoaded &&
      channelFilter === 'ALL' &&
      planFilter === 'ALL' &&
      !debouncedQuery
    ) {
      onLedgerLoaded({
        summary: resp.summary,
        rows: nextSubscribers,
        recentTransactions: nextTransactions,
      });
    }

    setLoading(false);
  }, [channelFilter, planFilter, debouncedQuery, onLedgerLoaded]);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  const displayedRows =
    dataView === 'transactions' && transactionRows.length > 0
      ? transactionRows
      : subscriberRows.length > 0
      ? subscriberRows
      : transactionRows;

  const handleCopySession = async (sessionId: string) => {
    try {
      await navigator.clipboard.writeText(sessionId);
      setCopiedId(sessionId);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div
      dir="rtl"
      data-testid="admin-live-subscriptions-ledger"
      className="space-y-4 font-['IBM_Plex_Sans_Arabic']"
    >
      {/* Standalone Header & KPI Cards (hidden in embeddedMode to avoid duplicating parent KPIs) */}
      {!embeddedMode && (
        <>
          <div className="bg-[#F5F1E8] rounded-2xl border border-[#D8C7B2] p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#1C2A3A]">
                  <CreditCard className="w-3.5 h-3.5 text-[#D97757]" />
                  <span>مراقبة الاشتراكات والإيرادات الحية — Stripe وأكواد الدعوة</span>
                </div>
                <h2
                  className={`${
                    compactHeader ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
                  } font-extrabold text-[#1F1F1C]`}
                >
                  سجل المشتركين الحي وتفصيل القنوات والباقات الأربع
                </h2>
                <p className="text-xs sm:text-sm text-[#1F1F1C]/70">
                  متصل مباشرةً بمحرك الاشتراكات الحي — يفرّق فورياً بين مدفوعات Stripe الفعلية وتفعيلات أكواد الدعوة المجانية.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                {lastSyncedAt && (
                  <span className="text-[11px] font-bold text-[#1F1F1C]/65 bg-[#FFFEFA] border border-[#D8C7B2] rounded-xl px-3 py-2 tabular-nums">
                    آخر تحديث: {lastSyncedAt}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void loadLedger()}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1C2A3A] hover:bg-[#13202E] text-white text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>تحديث حي</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div className="bg-[#FFFEFA] rounded-2xl border border-[#D8C7B2] p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1F1F1C]/70">
                  إجمالي المشتركين النشطين
                </span>
                <span className="w-8 h-8 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] flex items-center justify-center text-[#1C2A3A]">
                  <Users className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-[#1F1F1C] tabular-nums">
                  {summary.totalActiveSubscribers.toLocaleString('en-US')}
                </div>
                <div className="text-[11px] font-semibold text-[#1F1F1C]/60 mt-1">
                  جميع الباقات المفعّلة (أساسية ومميزة)
                </div>
              </div>
            </div>

            <div className="bg-[#FFFEFA] rounded-2xl border border-[#D8C7B2] p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#2E5239]">
                  💳 مشتركون بدفع حقيقي عبر Stripe
                </span>
                <span className="w-8 h-8 rounded-xl bg-[#EEF5F0] border border-[#C7DFCE] flex items-center justify-center text-[#2E5239]">
                  <CreditCard className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-black text-[#1F1F1C] tabular-nums">
                    {summary.stripePaidSubscribers.toLocaleString('en-US')}
                  </span>
                  <span
                    dir="ltr"
                    className="text-sm font-black text-[#2E5239] bg-[#EEF5F0] border border-[#C7DFCE] px-2.5 py-0.5 rounded-lg tabular-nums"
                  >
                    ${summary.totalStripeRevenueUsd.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
                <div className="text-[11px] font-semibold text-[#1F1F1C]/60 mt-1">
                  إيرادات فعلية مؤكدة عبر بوابة Stripe
                </div>
              </div>
            </div>

            <div className="bg-[#FFFEFA] rounded-2xl border border-[#D8C7B2] p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#9A6B2F]">
                  🎟️ مشتركون عبر كود الدعوة المجاني
                </span>
                <span className="w-8 h-8 rounded-xl bg-[#FBF3E4] border border-[#E6CFA6] flex items-center justify-center text-[#9A6B2F]">
                  <Ticket className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-black text-[#1F1F1C] tabular-nums">
                  {summary.inviteCodeSubscribers.toLocaleString('en-US')}
                </div>
                <div className="text-[11px] font-semibold text-[#1F1F1C]/60 mt-1">
                  تفعيل فوري بكود دعوة موثّق من الخادم ($0)
                </div>
              </div>
            </div>

            <div className="bg-[#1C2A3A] text-white rounded-2xl border border-[#2B3D52] p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#E6B86A]">
                  توزيع الباقات الأربع
                </span>
                <Crown className="w-4 h-4 text-[#E6B86A]" />
              </div>
              <div className="grid grid-cols-2 gap-1.5 mt-2.5 text-[11px]">
                <div className="rounded-lg bg-white/8 border border-white/10 px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-white/80 font-semibold">أساسية شهري</span>
                  <span className="font-black text-white tabular-nums">
                    {summary.breakdown.basic_monthly}
                  </span>
                </div>
                <div className="rounded-lg bg-white/8 border border-white/10 px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-white/80 font-semibold">أساسية سنوي</span>
                  <span className="font-black text-white tabular-nums">
                    {summary.breakdown.basic_yearly}
                  </span>
                </div>
                <div className="rounded-lg bg-[#E6B86A]/15 border border-[#E6B86A]/30 px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[#F5E0B5] font-semibold">مميزة شهري</span>
                  <span className="font-black text-[#E6B86A] tabular-nums">
                    {summary.breakdown.premium_monthly}
                  </span>
                </div>
                <div className="rounded-lg bg-[#E6B86A]/20 border border-[#E6B86A]/45 px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[#F5E0B5] font-semibold">مميزة سنوي</span>
                  <span className="font-black text-[#E6B86A] tabular-nums">
                    {summary.breakdown.premium_yearly}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Unified Filters, Search & Refresh Bar */}
      <div className="bg-[#FFFEFA] rounded-2xl border border-[#D8C7B2] p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#1F1F1C]/65 ml-1">
            <Filter className="w-3.5 h-3.5" />
            القناة:
          </span>
          {[
            { id: 'ALL' as const, label: 'الكل' },
            { id: 'STRIPE' as const, label: '💳 دفع Stripe' },
            { id: 'INVITE_CODE' as const, label: '🎟️ كود دعوة' },
          ].map((opt) => {
            const active = channelFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChannelFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer border whitespace-nowrap ${
                  active
                    ? 'bg-[#1C2A3A] text-white border-[#1C2A3A]'
                    : 'bg-[#F5F1E8]/70 text-[#1F1F1C]/80 border-[#D8C7B2] hover:bg-[#F5F1E8]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}

          <div className="h-5 w-px bg-[#D8C7B2] mx-1 hidden sm:block" />

          {[
            { id: 'ALL' as const, label: 'كل الباقات' },
            { id: 'basic' as const, label: 'الأساسية' },
            { id: 'premium' as const, label: 'المميزة' },
          ].map((opt) => {
            const active = planFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPlanFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border whitespace-nowrap ${
                  active
                    ? 'bg-[#D97757] text-white border-[#D97757]'
                    : 'bg-white text-[#1F1F1C]/75 border-[#D8C7B2] hover:bg-[#F5F1E8]/60'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#1F1F1C]/45 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="بحث بالاسم، العائلة، البريد، الكود أو Session..."
              className="w-full pr-8 pl-3 py-1.5 rounded-lg bg-[#FAF8F4] border border-[#D8C7B2] text-xs font-semibold text-[#1F1F1C] placeholder:text-[#1F1F1C]/45 focus:outline-none focus:ring-2 focus:ring-[#D97757]/35 focus:border-[#D97757]"
            />
          </div>

          {embeddedMode && (
            <button
              type="button"
              onClick={() => void loadLedger()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1C2A3A] hover:bg-[#13202E] text-white text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>تحديث حي</span>
            </button>
          )}
        </div>
      </div>

      {/* Error State */}
      {errorMessage && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-red-800 text-xs font-bold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadLedger()}
            className="px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Live Ledger Table */}
      <div className="bg-[#FFFEFA] rounded-2xl border border-[#D8C7B2] overflow-hidden">
        <div className="px-4 py-3 bg-[#F5F1E8]/80 border-b border-[#D8C7B2] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#1F1F1C]">
              <Sparkles className="w-4 h-4 text-[#D97757]" />
              <span>
                {dataView === 'transactions'
                  ? 'سجل الحركات والتفعيلات الأخيرة'
                  : 'سجل المشتركين النشطين'}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-white border border-[#D8C7B2] text-[11px] font-black text-[#1C2A3A] tabular-nums">
                {displayedRows.length} سجل
              </span>
            </div>

            {transactionRows.length > 0 && subscriberRows.length > 0 && (
              <div className="inline-flex items-center rounded-lg bg-white border border-[#D8C7B2] p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setDataView('subscribers')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    dataView === 'subscribers'
                      ? 'bg-[#1C2A3A] text-white'
                      : 'text-[#1F1F1C]/70 hover:text-[#1F1F1C]'
                  }`}
                >
                  <Users className="w-3 h-3" />
                  <span>المشتركون ({subscriberRows.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDataView('transactions')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    dataView === 'transactions'
                      ? 'bg-[#1C2A3A] text-white'
                      : 'text-[#1F1F1C]/70 hover:text-[#1F1F1C]'
                  }`}
                >
                  <History className="w-3 h-3" />
                  <span>الحركات الأخيرة ({transactionRows.length})</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {embeddedMode && lastSyncedAt && !loading && (
              <span className="text-[11px] font-semibold text-[#1F1F1C]/55 tabular-nums">
                آخر مزامنة: {lastSyncedAt}
              </span>
            )}
            {loading && (
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C2A3A]/75">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>جارٍ المزامنة...</span>
              </div>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-[#FAF8F4] border-b border-[#E7DCCB] text-[11px] font-extrabold text-[#1F1F1C]/70">
                <th className="py-3 px-4">المشترك والعائلة</th>
                <th className="py-3 px-4">الباقة والدورة</th>
                <th className="py-3 px-4">قناة التفعيل والمرجع</th>
                <th className="py-3 px-4">القيمة</th>
                <th className="py-3 px-4">التفعيل والتجديد</th>
                <th className="py-3 px-4">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7DA] text-xs">
              {loading && displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#1F1F1C]/65">
                    <div className="inline-flex items-center gap-2 font-bold">
                      <Loader2 className="w-4 h-4 animate-spin text-[#D97757]" />
                      <span>جارٍ تحميل سجل الاشتراكات الحي من السيرفر...</span>
                    </div>
                  </td>
                </tr>
              ) : displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#1F1F1C]/65">
                    <div className="font-bold text-sm text-[#1F1F1C]">
                      لا توجد اشتراكات مطابقة لمعايير التصفية الحالية
                    </div>
                    <p className="text-xs text-[#1F1F1C]/55 mt-1">
                      جرّب تغيير الفلتر أو مسح نص البحث، أو اضغط «تحديث حي» لمزامنة أحدث الاشتراكات.
                    </p>
                  </td>
                </tr>
              ) : (
                displayedRows.map((row) => {
                  const planLabel = getPlanCycleArabicLabel(
                    row.planTier,
                    row.billingCycle
                  );
                  const isStripe = row.activationChannel === 'STRIPE';
                  const isInvite = row.activationChannel === 'INVITE_CODE';
                  const statusMeta = formatStatusAr(row.status);
                  const isPremium = row.planTier === 'premium';

                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-[#FAF8F4]/90 transition-colors"
                    >
                      {/* Subscriber & Family */}
                      <td className="py-3 px-4 align-top">
                        <div className="font-extrabold text-[#1F1F1C]">
                          {row.userName}
                        </div>
                        <div className="text-[11px] font-semibold text-[#D97757] mt-0.5">
                          عائلة {row.familyName}
                        </div>
                        <div
                          dir="ltr"
                          className="text-[11px] text-[#1F1F1C]/60 font-mono mt-0.5 text-right"
                        >
                          {row.userEmail}
                        </div>
                      </td>

                      {/* Plan & Cycle */}
                      <td className="py-3 px-4 align-top">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border whitespace-nowrap ${
                            isPremium
                              ? 'bg-[#1C2A3A] text-[#E6B86A] border-[#1C2A3A]'
                              : 'bg-[#F5F1E8] text-[#1C2A3A] border-[#D8C7B2]'
                          }`}
                        >
                          {isPremium && <Crown className="w-3 h-3" />}
                          <span>{planLabel}</span>
                        </span>
                      </td>

                      {/* Activation Channel & Reference */}
                      <td className="py-3 px-4 align-top">
                        <div className="space-y-1.5">
                          {isStripe ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EEF5F0] text-[#2E5239] border border-[#C7DFCE] text-[11px] font-extrabold whitespace-nowrap">
                              <span>💳 دفع Stripe</span>
                            </span>
                          ) : isInvite ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FBF3E4] text-[#8B5E1A] border border-[#E6CFA6] text-[11px] font-extrabold whitespace-nowrap">
                              <span>
                                🎟️ كود دعوة
                                {row.inviteReference ? ` (${row.inviteReference})` : ''}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 text-[11px] font-extrabold whitespace-nowrap">
                              <span>⚙️ تفعيل إداري</span>
                            </span>
                          )}

                          {isStripe && row.stripeSessionId && (
                            <div className="flex items-center gap-1.5">
                              <code
                                dir="ltr"
                                className="text-[10px] font-mono bg-[#F5F1E8] text-[#1F1F1C]/75 px-2 py-0.5 rounded border border-[#D8C7B2] max-w-[190px] truncate"
                                title={row.stripeSessionId}
                              >
                                {row.stripeSessionId}
                              </code>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopySession(row.stripeSessionId!)
                                }
                                title="نسخ Stripe Session ID"
                                className="p-1 rounded-md hover:bg-[#F5F1E8] text-[#1F1F1C]/60 hover:text-[#1C2A3A] cursor-pointer"
                              >
                                {copiedId === row.stripeSessionId ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Amount */}
                      <td className="py-3 px-4 align-top">
                        {isInvite || row.amountUsd === 0 ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#FBF3E4] border border-[#E6CFA6] text-[#8B5E1A] font-extrabold text-[11px] tabular-nums">
                            $0 · مجاني
                          </span>
                        ) : (
                          <span
                            dir="ltr"
                            className="inline-block font-black text-[#2E5239] text-sm tabular-nums"
                          >
                            ${row.amountUsd.toFixed(2)}
                          </span>
                        )}
                      </td>

                      {/* Dates */}
                      <td className="py-3 px-4 align-top text-[11px]">
                        <div className="font-bold text-[#1F1F1C]">
                          تفعيل: {formatDateAr(row.activatedAt)}
                        </div>
                        <div className="text-[#1F1F1C]/60 mt-0.5">
                          التجديد: {formatDateAr(row.expiresAt)}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 align-top">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-extrabold border whitespace-nowrap ${
                            statusMeta.isPositive
                              ? 'bg-[#EEF5F0] text-[#2E5239] border-[#C7DFCE]'
                              : 'bg-[#FBF3E4] text-[#8B5E1A] border-[#E6CFA6]'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{statusMeta.label}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
