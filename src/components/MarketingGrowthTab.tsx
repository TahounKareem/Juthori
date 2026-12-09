import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Megaphone,
  Plus,
  RefreshCw,
  Tag,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  MarketingAmbassadorCodeRecord,
  MarketingCampaignRecord,
  MarketingOverviewData,
  buildMarketingUtmUrl,
  createEmptyMarketingOverview,
  fetchMarketingOverview,
  sanitizeSafeActionUrl,
  saveAmbassadorCode,
  saveMarketingCampaign,
  saveMarketingSiteBanner,
} from '../services/enterpriseExpansionService';
import { AutoTelemetryMissionStrip } from './AutoTelemetryMissionStrip';

interface MarketingGrowthTabProps {
  activeAdminId?: string;
  activeAdminName: string;
  activeAdminEmail: string;
  onToast?: (message: string) => void;
}

type MarketingSubTab = 'funnel_campaigns' | 'ambassadors' | 'site_banner';

const CHANNEL_OPTIONS = [
  'إعلانات ميتا (Meta)',
  'إعلانات جوجل (Google)',
  'منصة X (تويتر)',
  'تيك توك / يوتيوب',
  'سفراء العائلات والمحتوى العضوي',
  'النشرة البريدية والواتساب',
];

export const MarketingGrowthTab: React.FC<MarketingGrowthTabProps> = ({
  activeAdminId,
  activeAdminName,
  activeAdminEmail,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<MarketingSubTab>('funnel_campaigns');
  const [overview, setOverview] = useState<MarketingOverviewData>(() =>
    createEmptyMarketingOverview()
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [inlineNotice, setInlineNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Campaign Builder Form State
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);
  const [campaignName, setCampaignName] = useState('');
  const [campaignChannel, setCampaignChannel] = useState(CHANNEL_OPTIONS[0]);
  const [utmSource, setUtmSource] = useState('meta');
  const [utmMedium, setUtmMedium] = useState('paid_social');
  const [utmCampaign, setUtmCampaign] = useState('');
  const [landingUrl, setLandingUrl] = useState('https://juthori.com');
  const [budgetUsd, setBudgetUsd] = useState('500');
  const [spendUsd, setSpendUsd] = useState('0');
  const [clicks, setClicks] = useState('0');
  const [leadsCount, setLeadsCount] = useState('0');
  const [paidConversions, setPaidConversions] = useState('0');
  const [revenueUsd, setRevenueUsd] = useState('0');
  const [campaignStatus, setCampaignStatus] = useState('ACTIVE');
  const [campaignNotes, setCampaignNotes] = useState('');
  const [isSavingCampaign, setIsSavingCampaign] = useState(false);

  // Ambassador Code Form State
  const [editingCodeId, setEditingCodeId] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [ambassadorName, setAmbassadorName] = useState('');
  const [familyOrTribe, setFamilyOrTribe] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [discountPct, setDiscountPct] = useState('15');
  const [commissionPct, setCommissionPct] = useState('10');
  const [maxUses, setMaxUses] = useState('100');
  const [codeStatus, setCodeStatus] = useState('ACTIVE');
  const [codeNotes, setCodeNotes] = useState('');
  const [isSavingCode, setIsSavingCode] = useState(false);

  // Site Banner Form State
  const [bannerId, setBannerId] = useState<string | undefined>(undefined);
  const [bannerHeadline, setBannerHeadline] = useState('');
  const [bannerCtaLabel, setBannerCtaLabel] = useState('');
  const [bannerCtaUrl, setBannerCtaUrl] = useState('');
  const [bannerIsActive, setBannerIsActive] = useState(false);
  const [isSavingBanner, setIsSavingBanner] = useState(false);

  const notify = useCallback(
    (type: 'success' | 'error', text: string) => {
      setInlineNotice({ type, text });
      if (type === 'success' && onToast) onToast(text);
    },
    [onToast]
  );

  useEffect(() => {
    if (!inlineNotice) return;
    const t = setTimeout(() => setInlineNotice(null), 5000);
    return () => clearTimeout(t);
  }, [inlineNotice]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchMarketingOverview();
      setOverview(data);
      if (data.banners.length > 0) {
        const primary =
          data.banners.find((b) => b.is_active) || data.banners[0];
        setBannerId(primary.id);
        setBannerHeadline(primary.headline_ar || '');
        setBannerCtaLabel(primary.cta_label_ar || '');
        setBannerCtaUrl(primary.cta_url || '');
        setBannerIsActive(Boolean(primary.is_active));
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const previewUtmUrl = useMemo(
    () =>
      buildMarketingUtmUrl({
        landingUrl,
        utmSource: utmSource || 'social',
        utmMedium: utmMedium || 'campaign',
        utmCampaign: utmCampaign || 'juthori_growth',
      }),
    [landingUrl, utmSource, utmMedium, utmCampaign]
  );

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      notify('error', 'تعذر النسخ التلقائي إلى الحافظة.');
    }
  };

  const resetCampaignForm = () => {
    setEditingCampaignId(null);
    setCampaignName('');
    setCampaignChannel(CHANNEL_OPTIONS[0]);
    setUtmSource('meta');
    setUtmMedium('paid_social');
    setUtmCampaign('');
    setLandingUrl('https://juthori.com');
    setBudgetUsd('500');
    setSpendUsd('0');
    setClicks('0');
    setLeadsCount('0');
    setPaidConversions('0');
    setRevenueUsd('0');
    setCampaignStatus('ACTIVE');
    setCampaignNotes('');
  };

  const populateCampaignForEdit = (c: MarketingCampaignRecord) => {
    setEditingCampaignId(c.id);
    setCampaignName(c.campaign_name);
    setCampaignChannel(c.channel || CHANNEL_OPTIONS[0]);
    setUtmSource(c.utm_source);
    setUtmMedium(c.utm_medium);
    setUtmCampaign(c.utm_campaign);
    setLandingUrl(c.landing_url || 'https://juthori.com');
    setBudgetUsd(String(c.budget_usd));
    setSpendUsd(String(c.spend_usd));
    setClicks(String(c.clicks));
    setLeadsCount(String(c.leads_count));
    setPaidConversions(String(c.paid_conversions));
    setRevenueUsd(String(c.revenue_usd));
    setCampaignStatus(c.status || 'ACTIVE');
    setCampaignNotes(c.notes || '');
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignName.trim() || !utmCampaign.trim()) {
      notify('error', 'يرجى إدخال اسم الحملة ومعرّف UTM Campaign.');
      return;
    }
    setIsSavingCampaign(true);
    try {
      const res = await saveMarketingCampaign({
        id: editingCampaignId || undefined,
        campaign_name: campaignName,
        channel: campaignChannel,
        utm_source: utmSource || 'direct',
        utm_medium: utmMedium || 'campaign',
        utm_campaign: utmCampaign,
        landing_url: landingUrl,
        budget_usd: Number(budgetUsd) || 0,
        spend_usd: Number(spendUsd) || 0,
        clicks: Number(clicks) || 0,
        leads_count: Number(leadsCount) || 0,
        paid_conversions: Number(paidConversions) || 0,
        revenue_usd: Number(revenueUsd) || 0,
        status: campaignStatus,
        notes: campaignNotes,
        actor_name: activeAdminName,
        actor_email: activeAdminEmail,
      });
      if (!res.ok) {
        notify('error', res.error || 'تعذر حفظ الحملة.');
        return;
      }
      notify(
        'success',
        editingCampaignId
          ? 'تم تحديث بيانات الحملة التسويقية بنجاح.'
          : 'تم إنشاء الحملة وتوليد رابط UTM بنجاح.'
      );
      resetCampaignForm();
      await loadData();
    } finally {
      setIsSavingCampaign(false);
    }
  };

  const resetCodeForm = () => {
    setEditingCodeId(null);
    setPromoCode('');
    setAmbassadorName('');
    setFamilyOrTribe('');
    setContactInfo('');
    setDiscountPct('15');
    setCommissionPct('10');
    setMaxUses('100');
    setCodeStatus('ACTIVE');
    setCodeNotes('');
  };

  const populateCodeForEdit = (a: MarketingAmbassadorCodeRecord) => {
    setEditingCodeId(a.id);
    setPromoCode(a.code);
    setAmbassadorName(a.ambassador_name);
    setFamilyOrTribe(a.family_or_tribe);
    setContactInfo(a.contact_info || '');
    setDiscountPct(String(a.discount_pct));
    setCommissionPct(String(a.commission_pct));
    setMaxUses(String(a.max_uses));
    setCodeStatus(a.status || 'ACTIVE');
    setCodeNotes(a.notes || '');
  };

  const handleSaveAmbassadorCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim() || !ambassadorName.trim()) {
      notify('error', 'يرجى إدخال كود الخصم واسم السفير.');
      return;
    }
    setIsSavingCode(true);
    try {
      const res = await saveAmbassadorCode({
        id: editingCodeId || undefined,
        code: promoCode,
        ambassador_name: ambassadorName,
        family_or_tribe: familyOrTribe || 'عام',
        contact_info: contactInfo,
        discount_pct: Number(discountPct) || 0,
        commission_pct: Number(commissionPct) || 0,
        max_uses: Number(maxUses) || 100,
        status: codeStatus,
        notes: codeNotes,
        actor_name: activeAdminName,
        actor_email: activeAdminEmail,
      });
      if (!res.ok) {
        notify('error', res.error || 'تعذر حفظ كود السفير.');
        return;
      }
      notify(
        'success',
        editingCodeId
          ? 'تم تحديث كود السفير بنجاح.'
          : 'تم إصدار كود سفير العائلة بنجاح.'
      );
      resetCodeForm();
      await loadData();
    } finally {
      setIsSavingCode(false);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerHeadline.trim()) {
      notify('error', 'يرجى كتابة نص الإعلان الترويجي أولاً.');
      return;
    }
    setIsSavingBanner(true);
    try {
      const res = await saveMarketingSiteBanner({
        id: bannerId,
        headline_ar: bannerHeadline,
        cta_label_ar: bannerCtaLabel,
        cta_url: bannerCtaUrl,
        is_active: bannerIsActive,
        actor_name: activeAdminName,
        actor_email: activeAdminEmail,
      });
      if (!res.ok) {
        notify('error', res.error || 'تعذر حفظ شريط الإعلانات.');
        return;
      }
      notify(
        'success',
        bannerIsActive
          ? 'تم تفعيل ونشر شريط الإعلانات الترويجي على الموقع.'
          : 'تم حفظ إعدادات شريط الإعلانات بحالة متوقف.'
      );
      await loadData();
    } finally {
      setIsSavingBanner(false);
    }
  };

  const econ = overview.economics;
  const safePreviewBannerUrl = sanitizeSafeActionUrl(bannerCtaUrl);

  return (
    <div className="space-y-6" dir="rtl" data-testid="marketing-growth-tab">
      {/* Unified Calm Warm Heritage Header with Integrated Sub-Tabs */}
      <div className="rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] px-5 py-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#F8EFE8] border border-[#E8D5C5] text-[#C26D4A] flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold font-display text-[#2C221E] truncate">
                  إدارة التسويق والنمو
                </h2>
                <span
                  title={overview.connected ? 'متصل بالسيرفر الحي' : 'تعذر الاتصال'}
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    overview.connected ? 'bg-[#5E7052]' : 'bg-[#8E352B]'
                  }`}
                />
              </div>
              <p className="text-xs text-[#6B5744] mt-0.5">
                حملات الاستحواذ وروابط UTM، سفراء العائلات وأكواد الخصم، واقتصاديات التحويل (CAC / ROAS)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center p-1 rounded-2xl bg-[#F3ECE1] border border-[#E4D6C5] gap-1">
              <button
                type="button"
                onClick={() => setSubTab('funnel_campaigns')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === 'funnel_campaigns'
                    ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-2xs'
                    : 'text-[#5C4736] hover:text-[#2C221E]'
                }`}
              >
                قمع النمو والحملات (UTM & ROAS)
              </button>
              <button
                type="button"
                onClick={() => setSubTab('ambassadors')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === 'ambassadors'
                    ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-2xs'
                    : 'text-[#5C4736] hover:text-[#2C221E]'
                }`}
              >
                سفراء العائلات وأكواد الخصم
              </button>
              <button
                type="button"
                onClick={() => setSubTab('site_banner')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === 'site_banner'
                    ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-2xs'
                    : 'text-[#5C4736] hover:text-[#2C221E]'
                }`}
              >
                شريط الإعلانات الترويجي
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              title="تحديث البيانات الحية"
              className="w-9 h-9 rounded-xl bg-white border border-[#E4D6C5] hover:border-[#C26D4A] text-[#5C4736] hover:text-[#C26D4A] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {inlineNotice && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-bold border flex items-center justify-between gap-3 ${
            inlineNotice.type === 'success'
              ? 'bg-[#FAF6EE] border-[#C26D4A]/45 text-[#2C221E]'
              : 'bg-[#FBF3F1] border-[#8E352B]/40 text-[#8E352B]'
          }`}
        >
          <span>{inlineNotice.text}</span>
          <button
            type="button"
            onClick={() => setInlineNotice(null)}
            className="text-[11px] underline opacity-75 hover:opacity-100 cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 1: قمع النمو والحملات (UTM & ROAS)
         ===================================================================== */}
      {subTab === 'funnel_campaigns' && (
        <div className="space-y-6">
          {/* 4 Live Economics KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white border border-[#E4D6C5] p-5 shadow-2xs">
              <div className="text-xs font-bold text-[#7A6653]">
                الإنفاق التسويقي الفعلي
              </div>
              <div className="mt-2 text-2xl font-extrabold font-display text-[#2C221E] tabular-nums">
                ${econ.effective_marketing_spend_usd.toLocaleString('en-US', { maximumFractionDigits: 2 })}
              </div>
              <div className="mt-1.5 text-[11px] text-[#6B5744]">
                من المحاسبة: ${econ.accounting_marketing_spend_usd.toLocaleString('en-US')}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-[#E4D6C5] p-5 shadow-2xs">
              <div className="text-xs font-bold text-[#7A6653]">
                المشتركون المدفوعون
              </div>
              <div className="mt-2 text-2xl font-extrabold font-display text-[#2C221E] tabular-nums">
                {econ.paid_subscribers_count.toLocaleString('en-US')}
              </div>
              <div className="mt-1.5 text-[11px] text-[#6B5744]">
                إيراد منسوب: ${econ.attributed_revenue_usd.toLocaleString('en-US', { maximumFractionDigits: 2 })}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-[#E4D6C5] p-5 shadow-2xs">
              <div className="text-xs font-bold text-[#7A6653]">
                تكلفة الاستحواذ (CAC)
              </div>
              <div className="mt-2 text-2xl font-extrabold font-display text-[#C26D4A] tabular-nums">
                ${econ.cac_usd.toLocaleString('en-US', { maximumFractionDigits: 2 })}
              </div>
              <div className="mt-1.5 text-[11px] text-[#6B5744]">
                متوسط تكلفة المشترك المدفوع
              </div>
            </div>

            <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D1BC] p-5 shadow-2xs">
              <div className="text-xs font-bold text-[#7A6653]">
                العائد على الإنفاق (ROAS)
              </div>
              <div className="mt-2 text-2xl font-extrabold font-display text-[#2C221E] tabular-nums">
                {econ.roas_multiplier.toFixed(2)}x
              </div>
              <div className="mt-1.5 text-[11px] text-[#6B5744]">
                تفعيلات الأكواد: {econ.promo_activations_count.toLocaleString('en-US')}
              </div>
            </div>
          </div>

          {/* Zero-Trust Auto-Telemetry Mission Strip (System-Locked Read-Only) */}
          <AutoTelemetryMissionStrip
            roleProfileKey="MARKETING_GROWTH"
            memberId={activeAdminId || activeAdminEmail}
            memberEmail={activeAdminEmail}
            memberName={activeAdminName}
            refreshKey={`${overview.campaigns.length}_${overview.ambassador_codes.length}_${overview.banners.length}_${econ.roas_multiplier}`}
          />

          {/* UTM Campaign Builder Form */}
          <form
            onSubmit={handleSaveCampaign}
            className="rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE0D2] pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#F8EFE8] border border-[#E8D5C5] text-[#C26D4A] flex items-center justify-center">
                  <Link2 className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                    {editingCampaignId
                      ? 'تعديل بيانات الحملة ورابط UTM'
                      : 'منشئ الحملات وروابط التتبع (UTM Builder)'}
                  </h3>
                  <p className="text-[11px] text-[#7A6653]">
                    ولّد رابط تتبع رسمي لكل قناة إعلانية وسجّل الميزانية والتحويلات مباشرة
                  </p>
                </div>
              </div>
              {editingCampaignId && (
                <button
                  type="button"
                  onClick={resetCampaignForm}
                  className="text-xs font-bold text-[#6B5744] hover:text-[#2C221E] underline cursor-pointer"
                >
                  إلغاء التعديل وإنشاء حملة جديدة
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  اسم الحملة *
                </label>
                <input
                  type="text"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  placeholder="مثال: حملة توثيق أنساب الخليج — ربيع 2026"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  القناة الإعلانية
                </label>
                <select
                  value={campaignChannel}
                  onChange={(e) => setCampaignChannel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                >
                  {CHANNEL_OPTIONS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  الحالة
                </label>
                <select
                  value={campaignStatus}
                  onChange={(e) => setCampaignStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                >
                  <option value="ACTIVE">نشطة (ACTIVE)</option>
                  <option value="PAUSED">متوقفة مؤقتاً (PAUSED)</option>
                  <option value="COMPLETED">مكتملة (COMPLETED)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  utm_source
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={utmSource}
                  onChange={(e) => setUtmSource(e.target.value)}
                  placeholder="meta / google / x"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs font-mono text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  utm_medium
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={utmMedium}
                  onChange={(e) => setUtmMedium(e.target.value)}
                  placeholder="paid_social / cpc"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs font-mono text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  utm_campaign *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={utmCampaign}
                  onChange={(e) => setUtmCampaign(e.target.value)}
                  placeholder="gulf_lineage_q2"
                  required
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs font-mono text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  رابط صفحة الهبوط
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={landingUrl}
                  onChange={(e) => setLandingUrl(e.target.value)}
                  placeholder="https://juthori.com"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs font-mono text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#5C4736] mb-1">
                  الميزانية ($)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={budgetUsd}
                  onChange={(e) => setBudgetUsd(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4736] mb-1">
                  المنصرف ($)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={spendUsd}
                  onChange={(e) => setSpendUsd(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4736] mb-1">
                  النقرات
                </label>
                <input
                  type="number"
                  min={0}
                  value={clicks}
                  onChange={(e) => setClicks(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4736] mb-1">
                  التسجيلات
                </label>
                <input
                  type="number"
                  min={0}
                  value={leadsCount}
                  onChange={(e) => setLeadsCount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4736] mb-1">
                  اشتراكات مدفوعة
                </label>
                <input
                  type="number"
                  min={0}
                  value={paidConversions}
                  onChange={(e) => setPaidConversions(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#5C4736] mb-1">
                  الإيراد المحقق ($)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={revenueUsd}
                  onChange={(e) => setRevenueUsd(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
            </div>

            {/* Live Copyable Generated UTM URL Preview */}
            <div className="rounded-2xl bg-[#FAF6EE] border border-[#E4D6C5] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#7A6653] mb-1">
                  معاينة رابط التتبع الرسمي الجاهز للنسخ (UTM URL)
                </div>
                <div
                  dir="ltr"
                  className="text-xs font-mono text-[#2C221E] truncate select-all"
                >
                  {previewUtmUrl}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyText(previewUtmUrl, 'preview_utm')}
                  className="px-3 py-2 rounded-xl bg-white border border-[#DFD2C0] hover:border-[#C26D4A] text-xs font-bold text-[#2C221E] flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === 'preview_utm' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#C26D4A]" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ الرابط</span>
                    </>
                  )}
                </button>
                <button
                  type="submit"
                  disabled={isSavingCampaign}
                  className="px-4 py-2 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {isSavingCampaign
                      ? 'جارٍ الحفظ...'
                      : editingCampaignId
                      ? 'حفظ التعديلات'
                      : 'تسجيل الحملة'}
                  </span>
                </button>
              </div>
            </div>
          </form>

          {/* Campaigns Performance Table */}
          <div className="rounded-3xl bg-white border border-[#E4D6C5] overflow-hidden shadow-2xs">
            <div className="px-5 py-4 border-b border-[#EFE7DA] flex items-center justify-between gap-3">
              <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                سجل الحملات وأداء التحويل ({overview.campaigns.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#FAF6EE] text-[#6B5744] border-b border-[#EAE0D2]">
                  <tr>
                    <th className="py-3 px-4 font-bold">الحملة والقناة</th>
                    <th className="py-3 px-4 font-bold">معرّف UTM</th>
                    <th className="py-3 px-4 font-bold">المنصرف / الميزانية</th>
                    <th className="py-3 px-4 font-bold">التحويلات</th>
                    <th className="py-3 px-4 font-bold">الإيراد وROAS</th>
                    <th className="py-3 px-4 font-bold">الحالة</th>
                    <th className="py-3 px-4 font-bold">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8DC]">
                  {overview.campaigns.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-10 text-center text-[#7A6653]"
                      >
                        لا توجد حملات مسجلة بعد — ابدأ بإنشاء أول حملة من النموذج أعلاه.
                      </td>
                    </tr>
                  ) : (
                    overview.campaigns.map((c) => {
                      const roas =
                        c.spend_usd > 0 ? c.revenue_usd / c.spend_usd : 0;
                      return (
                        <tr key={c.id} className="hover:bg-[#FCF9F4]/80">
                          <td className="py-3 px-4">
                            <div className="font-extrabold text-[#2C221E]">
                              {c.campaign_name}
                            </div>
                            <div className="text-[11px] text-[#7A6653]">
                              {c.channel}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-[#5C4736]">
                            <div>{c.utm_source} / {c.utm_medium}</div>
                            <div className="text-[#C26D4A] font-bold">
                              {c.utm_campaign}
                            </div>
                          </td>
                          <td className="py-3 px-4 tabular-nums font-bold text-[#2C221E]">
                            ${c.spend_usd.toLocaleString('en-US')} / $
                            {c.budget_usd.toLocaleString('en-US')}
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            <span className="font-extrabold text-[#2C221E]">
                              {c.paid_conversions}
                            </span>{' '}
                            <span className="text-[11px] text-[#7A6653]">
                              مدفوع ({c.leads_count} تسجيل)
                            </span>
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            <div className="font-extrabold text-[#2C221E]">
                              ${c.revenue_usd.toLocaleString('en-US')}
                            </div>
                            <div className="text-[11px] text-[#C26D4A] font-bold">
                              {roas.toFixed(2)}x ROAS
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                                c.status === 'ACTIVE'
                                  ? 'bg-[#FAF6EE] border-[#C26D4A]/40 text-[#C26D4A]'
                                  : 'bg-[#F5EFE6] border-[#DFD2C0] text-[#6B5744]'
                              }`}
                            >
                              {c.status}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyText(c.full_utm_url, c.id)
                                }
                                title="نسخ رابط UTM الكامل"
                                className="px-2.5 py-1.5 rounded-lg bg-[#FAF6EE] hover:bg-[#F3E9D8] border border-[#E4D6C5] text-[11px] font-bold text-[#2C221E] flex items-center gap-1 cursor-pointer"
                              >
                                {copiedId === c.id ? (
                                  <Check className="w-3 h-3 text-[#C26D4A]" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>UTM</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => populateCampaignForEdit(c)}
                                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#FAF6EE] border border-[#E4D6C5] text-[11px] font-bold text-[#5C4736] cursor-pointer"
                              >
                                تعديل
                              </button>
                            </div>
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
      )}

      {/* =====================================================================
          SUB-TAB 2: سفراء العائلات وأكواد الخصم (Ambassadors & Promo Codes)
         ===================================================================== */}
      {subTab === 'ambassadors' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveAmbassadorCode}
            className="rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#EAE0D2] pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#F8EFE8] border border-[#E8D5C5] text-[#C26D4A] flex items-center justify-center">
                  <Tag className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                    {editingCodeId
                      ? 'تعديل كود سفير العائلة'
                      : 'إصدار كود سفير عائلة / خصم ترويجي جديد'}
                  </h3>
                  <p className="text-[11px] text-[#7A6653]">
                    إصدار أكواد مخصصة لمؤثري الأنساب ومجالس العائلات مع تتبع التفعيلات والعائد
                  </p>
                </div>
              </div>
              {editingCodeId && (
                <button
                  type="button"
                  onClick={resetCodeForm}
                  className="text-xs font-bold text-[#6B5744] underline cursor-pointer"
                >
                  إلغاء التعديل
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  كود الخصم (إنجليزي) *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="ALSAUD15"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs font-mono font-bold uppercase text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  اسم السفير / المؤثر *
                </label>
                <input
                  type="text"
                  value={ambassadorName}
                  onChange={(e) => setAmbassadorName(e.target.value)}
                  placeholder="الشيخ / الباحث..."
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  العائلة / القبيلة / الديوان
                </label>
                <input
                  type="text"
                  value={familyOrTribe}
                  onChange={(e) => setFamilyOrTribe(e.target.value)}
                  placeholder="مثال: ديوان آل فلان"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  وسيلة التواصل
                </label>
                <input
                  type="text"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="بريد أو جوال"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  نسبة الخصم للعميل (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={discountPct}
                  onChange={(e) => setDiscountPct(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  عمولة السفير (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={commissionPct}
                  onChange={(e) => setCommissionPct(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  الحد الأقصى للاستخدام
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  حالة الكود
                </label>
                <select
                  value={codeStatus}
                  onChange={(e) => setCodeStatus(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                >
                  <option value="ACTIVE">نشط (ACTIVE)</option>
                  <option value="PAUSED">متوقف (PAUSED)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingCode}
                className="px-5 py-2.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Users className="w-4 h-4" />
                <span>
                  {isSavingCode
                    ? 'جارٍ الحفظ...'
                    : editingCodeId
                    ? 'تحديث الكود'
                    : 'إصدار كود السفير'}
                </span>
              </button>
            </div>
          </form>

          {/* Ambassadors Table */}
          <div className="rounded-3xl bg-white border border-[#E4D6C5] overflow-hidden shadow-2xs">
            <div className="px-5 py-4 border-b border-[#EFE7DA]">
              <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                سجل سفراء العائلات والأكواد الفعالة ({overview.ambassador_codes.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#FAF6EE] text-[#6B5744] border-b border-[#EAE0D2]">
                  <tr>
                    <th className="py-3 px-4 font-bold">الكود</th>
                    <th className="py-3 px-4 font-bold">السفير والعائلة</th>
                    <th className="py-3 px-4 font-bold">الخصم / العمولة</th>
                    <th className="py-3 px-4 font-bold">التفعيلات</th>
                    <th className="py-3 px-4 font-bold">العائد المحقق</th>
                    <th className="py-3 px-4 font-bold">الحالة</th>
                    <th className="py-3 px-4 font-bold">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8DC]">
                  {overview.ambassador_codes.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#7A6653]">
                        لا توجد أكواد سفراء مسجلة حتى الآن.
                      </td>
                    </tr>
                  ) : (
                    overview.ambassador_codes.map((a) => (
                      <tr key={a.id} className="hover:bg-[#FCF9F4]/80">
                        <td className="py-3 px-4 font-mono font-extrabold text-[#C26D4A]">
                          {a.code}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-extrabold text-[#2C221E]">
                            {a.ambassador_name}
                          </div>
                          <div className="text-[11px] text-[#7A6653]">
                            {a.family_or_tribe}
                          </div>
                        </td>
                        <td className="py-3 px-4 tabular-nums">
                          خصم {a.discount_pct}% · عمولة {a.commission_pct}%
                        </td>
                        <td className="py-3 px-4 tabular-nums font-bold text-[#2C221E]">
                          {a.activations_count} / {a.max_uses}
                        </td>
                        <td className="py-3 px-4 tabular-nums font-extrabold text-[#2C221E]">
                          ${a.revenue_usd.toLocaleString('en-US')}
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#E4D6C5] text-[11px] font-bold text-[#2C221E]">
                            {a.status}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleCopyText(a.code, `code_${a.id}`)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FAF6EE] border border-[#E4D6C5] text-[11px] font-bold text-[#2C221E] cursor-pointer"
                            >
                              {copiedId === `code_${a.id}` ? 'تم النسخ' : 'نسخ'}
                            </button>
                            <button
                              type="button"
                              onClick={() => populateCodeForEdit(a)}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E4D6C5] text-[11px] font-bold text-[#5C4736] cursor-pointer"
                            >
                              تعديل
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 3: شريط الإعلانات والتنبيهات الترويجية للموقع
         ===================================================================== */}
      {subTab === 'site_banner' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveBanner}
            className="rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#EAE0D2] pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#F8EFE8] border border-[#E8D5C5] text-[#C26D4A] flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                    التحكم بشريط الإعلانات الترويجي العلوي للمنصة
                  </h3>
                  <p className="text-[11px] text-[#7A6653]">
                    عند التفعيل، يظهر الشريط بهدوء في أعلى الصفحة العامة للعملاء مع زر إجراء مباشر
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0]">
                <input
                  type="checkbox"
                  checked={bannerIsActive}
                  onChange={(e) => setBannerIsActive(e.target.checked)}
                  className="w-4 h-4 accent-[#C26D4A]"
                />
                <span className="text-xs font-extrabold text-[#2C221E]">
                  {bannerIsActive ? 'مفعّل ومنشور حالياً' : 'متوقف حالياً'}
                </span>
              </label>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  نص الإعلان الترويجي (headline_ar) *
                </label>
                <input
                  type="text"
                  value={bannerHeadline}
                  onChange={(e) => setBannerHeadline(e.target.value)}
                  placeholder="مثال: عرض تأسيس مشجرة العائلة السنوية — احصل على خصم خاص لأمناء السجل"
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                    نص زر الإجراء (cta_label_ar)
                  </label>
                  <input
                    type="text"
                    value={bannerCtaLabel}
                    onChange={(e) => setBannerCtaLabel(e.target.value)}
                    placeholder="مثال: استكشف الباقات"
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                    رابط زر الإجراء (cta_url)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={bannerCtaUrl}
                    onChange={(e) => setBannerCtaUrl(e.target.value)}
                    placeholder="https://juthori.com أو /?view=dashboard"
                    className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs font-mono text-[#2C221E]"
                  />
                </div>
              </div>
            </div>

            {/* Live Banner Preview */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-[#7A6653]">
                معاينة حية لمظهر الشريط في المنصة
              </div>
              <div className="rounded-2xl bg-[#2C221E] text-[#FAF6EE] px-4 py-3 flex flex-wrap items-center justify-center gap-3 text-xs">
                <span className="font-bold">
                  {bannerHeadline.trim() || 'اكتب نص الشريط الترويجي لمعاينته هنا...'}
                </span>
                {bannerCtaLabel.trim() && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#C26D4A] text-[#FAF6EE] font-extrabold text-[11px]">
                    <span>{bannerCtaLabel}</span>
                    {safePreviewBannerUrl && <ExternalLink className="w-3 h-3" />}
                  </span>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingBanner}
                className="px-5 py-2.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {isSavingBanner ? 'جارٍ الحفظ...' : 'حفظ ونشر إعدادات الشريط'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
