import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Building2,
  Check,
  Copy,
  Eye,
  Handshake,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  RotateCw,
  ShieldCheck,
} from 'lucide-react';
import {
  B2bLicensedPartnerRecord,
  B2bPartnerEntitlements,
  InboundHeritagePartnerRecord,
  PartnershipsOverviewData,
  SaveB2bPartnerResult,
  createEmptyPartnershipsOverview,
  fetchPartnershipsOverview,
  saveB2bPartner,
  saveInboundHeritagePartner,
} from '../services/enterpriseExpansionService';
import { AutoTelemetryMissionStrip } from './AutoTelemetryMissionStrip';

interface PartnershipsLicensingTabProps {
  activeAdminId?: string;
  activeAdminName: string;
  activeAdminEmail: string;
  onToast?: (message: string) => void;
}

type PartnershipsSubTab = 'b2b_licenses' | 'inbound_heritage' | 'canary_audit';

const DEFAULT_ENTITLEMENTS: B2bPartnerEntitlements = {
  allow_lake4_transcriptions: true,
  allow_adam_branches: false,
  allow_catalog: true,
  allow_inscriptions_docs: false,
  restricted_tribes_or_regions: '',
  mask_living_persons: true,
};

const NEGOTIATION_STAGES = [
  { value: 'LEAD', label: 'تواصل أولي' },
  { value: 'DISCOVERY', label: 'تقييم الخزانة والوثائق' },
  { value: 'NDA_REVIEW', label: 'مراجعة اتفاقية السرية (NDA)' },
  { value: 'SIGNED', label: 'موقّعة وجاهزة للرقمنة' },
  { value: 'INGESTED', label: 'تم الإيداع في منجم التفريغ' },
];

export const PartnershipsLicensingTab: React.FC<PartnershipsLicensingTabProps> = ({
  activeAdminId,
  activeAdminName,
  activeAdminEmail,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<PartnershipsSubTab>('b2b_licenses');
  const [overview, setOverview] = useState<PartnershipsOverviewData>(() =>
    createEmptyPartnershipsOverview()
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [inlineNotice, setInlineNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Issued one-time credentials modal/card (never persisted in browser storage)
  const [issuedSecrets, setIssuedSecrets] = useState<SaveB2bPartnerResult | null>(null);

  // B2B Partner Form State
  const [editingB2bId, setEditingB2bId] = useState<string | null>(null);
  const [orgName, setOrgName] = useState('');
  const [orgType, setOrgType] = useState('جامعة / مركز أبحاث');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contractValue, setContractValue] = useState('12000');
  const [currency, setCurrency] = useState('USD');
  const [expiresAt, setExpiresAt] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [b2bNdaSigned, setB2bNdaSigned] = useState(false);
  const [b2bStatus, setB2bStatus] = useState('ACTIVE');
  const [portalUsername, setPortalUsername] = useState('');
  const [portalPassword, setPortalPassword] = useState('');
  const [rotateApiKey, setRotateApiKey] = useState(false);
  const [ipWhitelistRaw, setIpWhitelistRaw] = useState('');
  const [annualQuotaLimit, setAnnualQuotaLimit] = useState('50000');
  const [entitlements, setEntitlements] = useState<B2bPartnerEntitlements>({
    ...DEFAULT_ENTITLEMENTS,
  });
  const [b2bNotes, setB2bNotes] = useState('');
  const [isSavingB2b, setIsSavingB2b] = useState(false);

  // Inbound Heritage CRM Form State
  const [editingInboundId, setEditingInboundId] = useState<string | null>(null);
  const [inbOrgName, setInbOrgName] = useState('');
  const [inbType, setInbType] = useState('ديوان عائلي');
  const [inbContactPerson, setInbContactPerson] = useState('');
  const [inbContactChannel, setInbContactChannel] = useState('');
  const [inbCountryRegion, setInbCountryRegion] = useState('');
  const [inbStage, setInbStage] = useState('LEAD');
  const [inbNdaSigned, setInbNdaSigned] = useState(false);
  const [inbPromised, setInbPromised] = useState('0');
  const [inbIngested, setInbIngested] = useState('0');
  const [inbNotes, setInbNotes] = useState('');
  const [isSavingInbound, setIsSavingInbound] = useState(false);

  const notify = useCallback(
    (type: 'success' | 'error', text: string) => {
      setInlineNotice({ type, text });
      if (type === 'success' && onToast) onToast(text);
    },
    [onToast]
  );

  useEffect(() => {
    if (!inlineNotice) return;
    const t = setTimeout(() => setInlineNotice(null), 5500);
    return () => clearTimeout(t);
  }, [inlineNotice]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchPartnershipsOverview();
      setOverview(data);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const partnerPortalFullUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/partner-portal`
      : 'https://juthori.com/partner-portal';

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      notify('error', 'تعذر النسخ التلقائي إلى الحافظة.');
    }
  };

  const resetB2bForm = () => {
    setEditingB2bId(null);
    setOrgName('');
    setOrgType('جامعة / مركز أبحاث');
    setContactName('');
    setContactEmail('');
    setContractValue('12000');
    setCurrency('USD');
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    setExpiresAt(d.toISOString().slice(0, 10));
    setB2bNdaSigned(false);
    setB2bStatus('ACTIVE');
    setPortalUsername('');
    setPortalPassword('');
    setRotateApiKey(false);
    setIpWhitelistRaw('');
    setAnnualQuotaLimit('50000');
    setEntitlements({ ...DEFAULT_ENTITLEMENTS });
    setB2bNotes('');
  };

  const populateB2bForEdit = (p: B2bLicensedPartnerRecord) => {
    setEditingB2bId(p.id);
    setOrgName(p.organization_name);
    setOrgType(p.organization_type || 'جامعة / مركز أبحاث');
    setContactName(p.contact_name);
    setContactEmail(p.contact_email);
    setContractValue(String(p.contract_value));
    setCurrency(p.currency || 'USD');
    setExpiresAt(
      p.expires_at && p.expires_at !== '—' ? p.expires_at.slice(0, 10) : ''
    );
    setB2bNdaSigned(Boolean(p.nda_signed));
    setB2bStatus(p.status || 'ACTIVE');
    setPortalUsername(p.portal_username);
    setPortalPassword('');
    setRotateApiKey(false);
    setIpWhitelistRaw((p.ip_whitelist || []).join(', '));
    setAnnualQuotaLimit(String(p.annual_quota_limit || 50000));
    setEntitlements({ ...DEFAULT_ENTITLEMENTS, ...p.entitlements });
    setB2bNotes(p.notes || '');
  };

  const handleSaveB2b = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim() || !portalUsername.trim()) {
      notify('error', 'يرجى إدخال اسم الجهة الشريكة واسم مستخدم بوابة الشركاء.');
      return;
    }
    if (!b2bNdaSigned && b2bStatus === 'ACTIVE') {
      notify(
        'error',
        'قيد أمني إلزامي: لا يمكن تفعيل ترخيص شريك قبل توثيق توقيع اتفاقية السرية (NDA).'
      );
      return;
    }

    const ipList = ipWhitelistRaw
      .split(/[\n,،;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    setIsSavingB2b(true);
    try {
      const res = await saveB2bPartner({
        id: editingB2bId || undefined,
        organization_name: orgName,
        organization_type: orgType,
        contact_name: contactName || orgName,
        contact_email: contactEmail,
        contract_value: Number(contractValue) || 0,
        currency,
        expires_at: expiresAt,
        nda_signed: b2bNdaSigned,
        status: b2bStatus,
        portal_username: portalUsername,
        portal_password: portalPassword || undefined,
        rotate_api_key: rotateApiKey,
        ip_whitelist: ipList,
        annual_quota_limit: Number(annualQuotaLimit) || 50000,
        entitlements,
        notes: b2bNotes,
        actor_name: activeAdminName,
        actor_email: activeAdminEmail,
      });
      if (!res.ok) {
        notify('error', res.error || 'تعذر حفظ ترخيص الشريك.');
        return;
      }
      if (res.portal_password_once || res.api_key_once || res.canary_watermark_id) {
        setIssuedSecrets(res);
      }
      notify(
        'success',
        editingB2bId
          ? 'تم تحديث ترخيص وصلاحيات الشريك المؤسسي بنجاح.'
          : 'تم إصدار ترخيص الشريك المؤسسي وتوليد ختمه الرقمي بنجاح.'
      );
      resetB2bForm();
      await loadData();
    } finally {
      setIsSavingB2b(false);
    }
  };

  const resetInboundForm = () => {
    setEditingInboundId(null);
    setInbOrgName('');
    setInbType('ديوان عائلي');
    setInbContactPerson('');
    setInbContactChannel('');
    setInbCountryRegion('');
    setInbStage('LEAD');
    setInbNdaSigned(false);
    setInbPromised('0');
    setInbIngested('0');
    setInbNotes('');
  };

  const populateInboundForEdit = (item: InboundHeritagePartnerRecord) => {
    setEditingInboundId(item.id);
    setInbOrgName(item.organization_name);
    setInbType(item.partner_type || 'ديوان عائلي');
    setInbContactPerson(item.contact_person);
    setInbContactChannel(item.contact_channel || '');
    setInbCountryRegion(item.country_or_region);
    setInbStage(item.negotiation_stage || 'LEAD');
    setInbNdaSigned(Boolean(item.nda_signed));
    setInbPromised(String(item.manuscripts_promised));
    setInbIngested(String(item.manuscripts_ingested));
    setInbNotes(item.notes || '');
  };

  const handleSaveInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inbOrgName.trim()) {
      notify('error', 'يرجى إدخال اسم الديوان أو الخزانة أو النسّاب.');
      return;
    }
    setIsSavingInbound(true);
    try {
      const res = await saveInboundHeritagePartner({
        id: editingInboundId || undefined,
        organization_name: inbOrgName,
        partner_type: inbType,
        contact_person: inbContactPerson || '—',
        contact_channel: inbContactChannel,
        country_or_region: inbCountryRegion || '—',
        negotiation_stage: inbStage,
        nda_signed: inbNdaSigned,
        manuscripts_promised: Number(inbPromised) || 0,
        manuscripts_ingested: Number(inbIngested) || 0,
        notes: inbNotes,
        actor_name: activeAdminName,
        actor_email: activeAdminEmail,
      });
      if (!res.ok) {
        notify('error', res.error || 'تعذر حفظ سجل الشراكة التراثية.');
        return;
      }
      notify('success', 'تم حفظ بيانات الديوان / الخزانة بنجاح.');
      resetInboundForm();
      await loadData();
    } finally {
      setIsSavingInbound(false);
    }
  };

  const summary = overview.summary;

  return (
    <div className="space-y-6" dir="rtl" data-testid="partnerships-licensing-tab">
      {/* Unified Calm Warm Heritage Header with Integrated Sub-Tabs */}
      <div className="rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] px-5 py-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#F4EAE1] border border-[#DFCBB8] text-[#2C221E] flex items-center justify-center shrink-0">
              <Handshake className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold font-display text-[#2C221E] truncate">
                  إدارة الشراكات والتراخيص المؤسسية
                </h2>
                <span
                  title={overview.connected ? 'متصل بالسيرفر الحي' : 'تعذر الاتصال'}
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    overview.connected ? 'bg-[#5E7052]' : 'bg-[#8E352B]'
                  }`}
                />
              </div>
              <p className="text-xs text-[#6B5744] mt-0.5">
                تراخيص البيانات السنوية وبوابة الشركاء (B2B)، استقطاب خزائن ودواوين العائلات، ورقابة العلامات المائية (Canary)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center p-1 rounded-2xl bg-[#F3ECE1] border border-[#E4D6C5] gap-1">
              <button
                type="button"
                onClick={() => setSubTab('b2b_licenses')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === 'b2b_licenses'
                    ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-2xs'
                    : 'text-[#5C4736] hover:text-[#2C221E]'
                }`}
              >
                تراخيص البيانات وبوابة الشركاء (B2B)
              </button>
              <button
                type="button"
                onClick={() => setSubTab('inbound_heritage')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === 'inbound_heritage'
                    ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-2xs'
                    : 'text-[#5C4736] hover:text-[#2C221E]'
                }`}
              >
                استقطاب الخزائن والدواوين
              </button>
              <button
                type="button"
                onClick={() => setSubTab('canary_audit')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === 'canary_audit'
                    ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-2xs'
                    : 'text-[#5C4736] hover:text-[#2C221E]'
                }`}
              >
                رقابة استعلامات الشركاء (Canary)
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

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-[#E4D6C5] p-5 shadow-2xs">
          <div className="text-xs font-bold text-[#7A6653]">
            التراخيص المؤسسية النشطة (B2B)
          </div>
          <div className="mt-2 text-2xl font-extrabold font-display text-[#2C221E] tabular-nums">
            {summary.active_b2b_licenses.toLocaleString('en-US')}
          </div>
          <div className="mt-1 text-[11px] text-[#6B5744]">
            شركاء جامعيون ومنصات بحثية
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E4D6C5] p-5 shadow-2xs">
          <div className="text-xs font-bold text-[#7A6653]">
            قيمة عقود التراخيص السنوية (ARR)
          </div>
          <div className="mt-2 text-2xl font-extrabold font-display text-[#C26D4A] tabular-nums">
            ${summary.annual_b2b_arr_usd.toLocaleString('en-US', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-1 text-[11px] text-[#6B5744]">
            إيراد مؤسسي متكرر سنوياً
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E4D6C5] p-5 shadow-2xs">
          <div className="text-xs font-bold text-[#7A6653]">
            الدواوين والخزائن المستقطبة
          </div>
          <div className="mt-2 text-2xl font-extrabold font-display text-[#2C221E] tabular-nums">
            {summary.inbound_partners_count.toLocaleString('en-US')}
          </div>
          <div className="mt-1 text-[11px] text-[#6B5744]">
            خزائن عائلية ونسّابون مستقلون
          </div>
        </div>

        <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D1BC] p-5 shadow-2xs">
          <div className="text-xs font-bold text-[#7A6653]">
            المخطوطات المودعة في المنجم
          </div>
          <div className="mt-2 text-2xl font-extrabold font-display text-[#2C221E] tabular-nums">
            {summary.manuscripts_ingested_total.toLocaleString('en-US')}
          </div>
          <div className="mt-1 text-[11px] text-[#6B5744]">
            مخطوطات ووثائق دخلت Lake 4
          </div>
        </div>
      </div>

      {/* Zero-Trust Auto-Telemetry Mission Strip (System-Locked Read-Only) */}
      <AutoTelemetryMissionStrip
        roleProfileKey="PARTNERSHIPS_B2B"
        memberId={activeAdminId || activeAdminEmail}
        memberEmail={activeAdminEmail}
        memberName={activeAdminName}
        refreshKey={`${overview.b2b_partners.length}_${overview.inbound_heritage.length}_${summary.manuscripts_ingested_total}`}
      />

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
            className="text-[11px] underline cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* One-Time Issued Credentials Banner (Shown only immediately after creation / key rotation) */}
      {issuedSecrets && (
        <div className="rounded-3xl bg-[#2C221E] text-[#FAF6EE] border border-[#C26D4A]/60 p-5 space-y-3 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-5 h-5 text-[#C26D4A]" />
              <div>
                <h4 className="text-sm font-extrabold font-display">
                  بيانات دخول ومفاتيح الشريك الصادرة (تُعرض لمرة واحدة فقط)
                </h4>
                <p className="text-[11px] text-[#FAF6EE]/75">
                  احفظ هذه البيانات وسلّمها للشريك عبر قناة مشفّرة؛ لن تظهر كلمة المرور أو مفتاح الـ API مجدداً بعد الإغلاق.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIssuedSecrets(null)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
            >
              أتممت الحفظ — إغلاق
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            {issuedSecrets.portal_username && (
              <div className="rounded-2xl bg-white/10 p-3 space-y-1">
                <div className="text-[11px] text-[#FAF6EE]/70">اسم مستخدم البوابة</div>
                <div dir="ltr" className="font-mono text-xs font-bold select-all">
                  {issuedSecrets.portal_username}
                </div>
              </div>
            )}
            {issuedSecrets.portal_password_once && (
              <div className="rounded-2xl bg-white/10 p-3 space-y-1">
                <div className="text-[11px] text-[#FAF6EE]/70">كلمة المرور (مرة واحدة)</div>
                <div className="flex items-center justify-between gap-2">
                  <span dir="ltr" className="font-mono text-xs font-bold select-all truncate">
                    {issuedSecrets.portal_password_once}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(issuedSecrets.portal_password_once!, 'pass_once')
                    }
                    className="text-[11px] px-2 py-1 rounded-lg bg-[#C26D4A] text-[#FAF6EE] font-bold shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'pass_once' ? 'نُسخت' : 'نسخ'}
                  </button>
                </div>
              </div>
            )}
            {issuedSecrets.api_key_once && (
              <div className="rounded-2xl bg-white/10 p-3 space-y-1">
                <div className="text-[11px] text-[#FAF6EE]/70">Scoped API Key (مرة واحدة)</div>
                <div className="flex items-center justify-between gap-2">
                  <span dir="ltr" className="font-mono text-xs font-bold select-all truncate">
                    {issuedSecrets.api_key_once}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(issuedSecrets.api_key_once!, 'api_once')
                    }
                    className="text-[11px] px-2 py-1 rounded-lg bg-[#C26D4A] text-[#FAF6EE] font-bold shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'api_once' ? 'نُسخ' : 'نسخ'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[#FAF6EE]/70">الختم المائي الرقمي (Canary ID):</span>
              <span dir="ltr" className="font-mono font-bold text-[#E6B89C]">
                {issuedSecrets.canary_watermark_id || '—'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(partnerPortalFullUrl, 'portal_url_banner')}
              className="px-3.5 py-1.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'portal_url_banner' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>نسخ رابط بوابة الشركاء (/partner-portal)</span>
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 1: تراخيص البيانات وبوابة الشركاء (Outbound B2B)
         ===================================================================== */}
      {subTab === 'b2b_licenses' && (
        <div className="space-y-6">
          {/* Quick Partner Portal Access Strip */}
          <div className="rounded-2xl bg-[#FAF6EE] border border-[#E4D6C5] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Lock className="w-4 h-4 text-[#C26D4A] shrink-0" />
              <span className="font-bold text-[#2C221E]">
                رابط بوابة الشركاء المؤسسيين المعزولة:
              </span>
              <span dir="ltr" className="font-mono text-[#6B5744] select-all">
                {partnerPortalFullUrl}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(partnerPortalFullUrl, 'portal_url_top')}
              className="px-3.5 py-1.5 rounded-xl bg-white border border-[#DFD2C0] hover:border-[#C26D4A] text-xs font-extrabold text-[#2C221E] flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'portal_url_top' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#C26D4A]" />
                  <span>تم نسخ الرابط</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ رابط البوابة</span>
                </>
              )}
            </button>
          </div>

          {/* B2B Partner Form */}
          <form
            onSubmit={handleSaveB2b}
            className="rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE0D2] pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#F8EFE8] border border-[#E8D5C5] text-[#C26D4A] flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                    {editingB2bId
                      ? 'تعديل ترخيص وصلاحيات الشريك المؤسسي'
                      : 'إصدار ترخيص بيانات سنوي جديد لشريك مؤسسي (B2B)'}
                  </h3>
                  <p className="text-[11px] text-[#7A6653]">
                    توليد حساب بوابة معزول + مفتاح API محدد النطاق + ختم مائي رقمي (Canary) لكل شريك
                  </p>
                </div>
              </div>
              {editingB2bId && (
                <button
                  type="button"
                  onClick={resetB2bForm}
                  className="text-xs font-bold text-[#6B5744] underline cursor-pointer"
                >
                  إلغاء التعديل وإنشاء شريك جديد
                </button>
              )}
            </div>

            {/* Row 1: Org & Contact */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  اسم الجهة / الجامعة / المنصة *
                </label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="مثال: مركز دراسات التاريخ العربي"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  تصنيف الجهة
                </label>
                <select
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                >
                  <option value="جامعة / مركز أبحاث">جامعة / مركز أبحاث</option>
                  <option value="مكتبة وطنية / أرشيف">مكتبة وطنية / أرشيف</option>
                  <option value="منصة أنساب وتراث مرخصة">منصة أنساب وتراث مرخصة</option>
                  <option value="مؤسسة ثقافية / وقفية">مؤسسة ثقافية / وقفية</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  المسؤول المفوّض
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="د. ..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  البريد الرسمي للشريك
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="research@university.edu"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs font-mono text-[#2C221E]"
                />
              </div>
            </div>

            {/* Row 2: Contract & Auth */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  قيمة العقد السنوي
                </label>
                <input
                  type="number"
                  min={0}
                  value={contractValue}
                  onChange={(e) => setContractValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  العملة
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="SAR">SAR</option>
                  <option value="AED">AED</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  تاريخ انتهاء الترخيص
                </label>
                <input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  الحصة السنوية (سجل)
                </label>
                <input
                  type="number"
                  min={100}
                  value={annualQuotaLimit}
                  onChange={(e) => setAnnualQuotaLimit(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  حالة الترخيص
                </label>
                <select
                  value={b2bStatus}
                  onChange={(e) => setB2bStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                >
                  <option value="ACTIVE">نشط (ACTIVE)</option>
                  <option value="PENDING_NDA">بانتظار NDA</option>
                  <option value="SUSPENDED">موقوف (SUSPENDED)</option>
                </select>
              </div>
            </div>

            {/* Row 3: Portal Credentials & IP Whitelist */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  اسم مستخدم بوابة الشركاء *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={portalUsername}
                  onChange={(e) => setPortalUsername(e.target.value)}
                  placeholder="partner_ksu_history"
                  required
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs font-mono text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  كلمة مرور البوابة (اتركها فارغة للتوليد التلقائي)
                </label>
                <input
                  type="password"
                  dir="ltr"
                  value={portalPassword}
                  onChange={(e) => setPortalPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs font-mono text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  قائمة IPs المصرح لها (IP Whitelist)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={ipWhitelistRaw}
                  onChange={(e) => setIpWhitelistRaw(e.target.value)}
                  placeholder="196.12.40.10, 41.33.0.0/16"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs font-mono text-[#2C221E]"
                />
              </div>
            </div>

            {/* Granular Entitlements Matrix */}
            <div className="rounded-2xl bg-white border border-[#E4D6C5] p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-[#2C221E] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#C26D4A]" />
                  <span>مصفوفة الصلاحيات الحبيبية للشريك (Granular Entitlements)</span>
                </div>
                <span className="text-[11px] text-[#7A6653]">
                  لا يرى الشريك داخل /partner-portal إلا التبويبات المفعّلة هنا فقط
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0D2] cursor-pointer text-xs font-bold text-[#2C221E]">
                  <input
                    type="checkbox"
                    checked={entitlements.allow_lake4_transcriptions}
                    onChange={(e) =>
                      setEntitlements((prev) => ({
                        ...prev,
                        allow_lake4_transcriptions: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#C26D4A]"
                  />
                  <span>تفريغات منجم المصادر (Lake 4)</span>
                </label>

                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0D2] cursor-pointer text-xs font-bold text-[#2C221E]">
                  <input
                    type="checkbox"
                    checked={entitlements.allow_adam_branches}
                    onChange={(e) =>
                      setEntitlements((prev) => ({
                        ...prev,
                        allow_adam_branches: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#C26D4A]"
                  />
                  <span>فروع شجرة آدم (Adam Branches)</span>
                </label>

                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0D2] cursor-pointer text-xs font-bold text-[#2C221E]">
                  <input
                    type="checkbox"
                    checked={entitlements.allow_catalog}
                    onChange={(e) =>
                      setEntitlements((prev) => ({
                        ...prev,
                        allow_catalog: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#C26D4A]"
                  />
                  <span>كتالوج المصادر المركزية (Catalog)</span>
                </label>

                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0D2] cursor-pointer text-xs font-bold text-[#2C221E]">
                  <input
                    type="checkbox"
                    checked={entitlements.allow_inscriptions_docs}
                    onChange={(e) =>
                      setEntitlements((prev) => ({
                        ...prev,
                        allow_inscriptions_docs: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#C26D4A]"
                  />
                  <span>النقوش والوثائق التاريخية</span>
                </label>

                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0D2] cursor-pointer text-xs font-bold text-[#2C221E]">
                  <input
                    type="checkbox"
                    checked={entitlements.mask_living_persons}
                    onChange={(e) =>
                      setEntitlements((prev) => ({
                        ...prev,
                        mask_living_persons: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#C26D4A]"
                  />
                  <span>إخفاء بيانات الأحياء تلقائياً (Privacy Mask)</span>
                </label>

                <div>
                  <input
                    type="text"
                    value={entitlements.restricted_tribes_or_regions}
                    onChange={(e) =>
                      setEntitlements((prev) => ({
                        ...prev,
                        restricted_tribes_or_regions: e.target.value,
                      }))
                    }
                    placeholder="تقييد بقبائل أو أقاليم محددة (اختياري)"
                    className="w-full h-full px-3 py-2 rounded-xl bg-[#FAF6EE] border border-[#EAE0D2] text-xs text-[#2C221E]"
                  />
                </div>
              </div>
            </div>

            {/* NDA Gate & API Key Rotation */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2.5 cursor-pointer text-xs font-extrabold text-[#2C221E]">
                  <input
                    type="checkbox"
                    checked={b2bNdaSigned}
                    onChange={(e) => setB2bNdaSigned(e.target.checked)}
                    className="w-4 h-4 accent-[#C26D4A]"
                  />
                  <span>تأكيد توقيع اتفاقية السرية وحماية البيانات (NDA) *</span>
                </label>

                {editingB2bId && (
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-[#C26D4A]">
                    <input
                      type="checkbox"
                      checked={rotateApiKey}
                      onChange={(e) => setRotateApiKey(e.target.checked)}
                      className="w-4 h-4 accent-[#C26D4A]"
                    />
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>تدوير وإصدار Scoped API Key جديد</span>
                  </label>
                )}
              </div>

              <button
                type="submit"
                disabled={isSavingB2b}
                className="px-5 py-2.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {isSavingB2b
                    ? 'جارٍ الحفظ...'
                    : editingB2bId
                    ? 'حفظ تعديلات الترخيص'
                    : 'إصدار ترخيص الشريك'}
                </span>
              </button>
            </div>
          </form>

          {/* Active B2B Partners Table */}
          <div className="rounded-3xl bg-white border border-[#E4D6C5] overflow-hidden shadow-2xs">
            <div className="px-5 py-4 border-b border-[#EFE7DA]">
              <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                سجل الشركاء المرخصين وبوابة B2B ({overview.b2b_partners.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#FAF6EE] text-[#6B5744] border-b border-[#EAE0D2]">
                  <tr>
                    <th className="py-3 px-4 font-bold">الجهة الشريكة</th>
                    <th className="py-3 px-4 font-bold">العقد والانتهاء</th>
                    <th className="py-3 px-4 font-bold">الحصة السنوية</th>
                    <th className="py-3 px-4 font-bold">النطاقات المرخصة</th>
                    <th className="py-3 px-4 font-bold">الختم المائي (Canary)</th>
                    <th className="py-3 px-4 font-bold">NDA / الحالة</th>
                    <th className="py-3 px-4 font-bold">إدارة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8DC]">
                  {overview.b2b_partners.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#7A6653]">
                        لا توجد تراخيص مؤسسية صادرة بعد.
                      </td>
                    </tr>
                  ) : (
                    overview.b2b_partners.map((p) => {
                      const pct =
                        p.annual_quota_limit > 0
                          ? Math.min(
                              100,
                              Math.round((p.quota_used / p.annual_quota_limit) * 100)
                            )
                          : 0;
                      const scopes: string[] = [];
                      if (p.entitlements.allow_lake4_transcriptions) scopes.push('تفريغات');
                      if (p.entitlements.allow_adam_branches) scopes.push('شجرة آدم');
                      if (p.entitlements.allow_catalog) scopes.push('الكتالوج');
                      if (p.entitlements.allow_inscriptions_docs) scopes.push('نقوش');

                      return (
                        <tr key={p.id} className="hover:bg-[#FCF9F4]/80">
                          <td className="py-3 px-4">
                            <div className="font-extrabold text-[#2C221E]">
                              {p.organization_name}
                            </div>
                            <div dir="ltr" className="text-[11px] font-mono text-[#7A6653] text-right">
                              @{p.portal_username}
                            </div>
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            <div className="font-extrabold text-[#2C221E]">
                              {p.contract_value.toLocaleString('en-US')} {p.currency}
                            </div>
                            <div className="text-[11px] text-[#7A6653]">
                              ينتهي: {p.expires_at}
                            </div>
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            <div className="font-bold text-[#2C221E]">
                              {p.quota_used.toLocaleString('en-US')} /{' '}
                              {p.annual_quota_limit.toLocaleString('en-US')}
                            </div>
                            <div className="w-28 h-1.5 rounded-full bg-[#EFE7DA] mt-1 overflow-hidden">
                              <div
                                className="h-full bg-[#C26D4A] rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap gap-1">
                              {scopes.map((s) => (
                                <span
                                  key={s}
                                  className="px-2 py-0.5 rounded-md bg-[#FAF6EE] border border-[#E4D6C5] text-[10.5px] font-bold text-[#5C4736]"
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-[#C26D4A] font-bold">
                            {p.canary_watermark_id}
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-[11px] font-bold text-[#2C221E]">
                              {p.nda_signed ? 'NDA موثّق ✓' : 'بدون NDA'}
                            </div>
                            <div className="text-[10.5px] text-[#7A6653]">{p.status}</div>
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => populateB2bForEdit(p)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FAF6EE] hover:bg-[#F3E9D8] border border-[#E4D6C5] text-[11px] font-bold text-[#2C221E] cursor-pointer"
                            >
                              تعديل / تدوير
                            </button>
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
          SUB-TAB 2: استقطاب الخزائن والدواوين (Inbound Heritage CRM)
         ===================================================================== */}
      {subTab === 'inbound_heritage' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveInbound}
            className="rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#EAE0D2] pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#F8EFE8] border border-[#E8D5C5] text-[#C26D4A] flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                    {editingInboundId
                      ? 'تحديث ملف ديوان / خزانة وثائق'
                      : 'تسجيل شراكة خزانة عائلية / نسّاب / مكتبة خاصة'}
                  </h3>
                  <p className="text-[11px] text-[#7A6653]">
                    تتبع مراحل التفاوض وتوقيع السرية وعدد المخطوطات المودعة في منجم التفريغ (Lake 4)
                  </p>
                </div>
              </div>
              {editingInboundId && (
                <button
                  type="button"
                  onClick={resetInboundForm}
                  className="text-xs font-bold text-[#6B5744] underline cursor-pointer"
                >
                  إلغاء التعديل
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  اسم الديوان / الخزانة / النسّاب *
                </label>
                <input
                  type="text"
                  value={inbOrgName}
                  onChange={(e) => setInbOrgName(e.target.value)}
                  placeholder="مثال: خزانة آل ... للوثائق والمشجرات"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  النوع
                </label>
                <select
                  value={inbType}
                  onChange={(e) => setInbType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                >
                  <option value="ديوان عائلي">ديوان عائلي</option>
                  <option value="نسّاب مستقل">نسّاب مستقل</option>
                  <option value="مكتبة خاصة / وقفية">مكتبة خاصة / وقفية</option>
                  <option value="مركز وثائق إقليمي">مركز وثائق إقليمي</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  جهة الاتصال
                </label>
                <input
                  type="text"
                  value={inbContactPerson}
                  onChange={(e) => setInbContactPerson(e.target.value)}
                  placeholder="الاسم والصفة"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  الدولة / الإقليم
                </label>
                <input
                  type="text"
                  value={inbCountryRegion}
                  onChange={(e) => setInbCountryRegion(e.target.value)}
                  placeholder="السعودية / مصر / الشام / المغرب..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  مرحلة التفاوض
                </label>
                <select
                  value={inbStage}
                  onChange={(e) => setInbStage(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                >
                  {NEGOTIATION_STAGES.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  المخطوطات المتفق عليها
                </label>
                <input
                  type="number"
                  min={0}
                  value={inbPromised}
                  onChange={(e) => setInbPromised(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  المودعة فعلياً في Lake 4
                </label>
                <input
                  type="number"
                  min={0}
                  value={inbIngested}
                  onChange={(e) => setInbIngested(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] text-xs tabular-nums text-[#2C221E]"
                />
              </div>
              <label className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C0] cursor-pointer text-xs font-bold text-[#2C221E]">
                <input
                  type="checkbox"
                  checked={inbNdaSigned}
                  onChange={(e) => setInbNdaSigned(e.target.checked)}
                  className="w-4 h-4 accent-[#C26D4A]"
                />
                <span>اتفاقية NDA موقّعة</span>
              </label>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingInbound}
                className="px-5 py-2.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {isSavingInbound ? 'جارٍ الحفظ...' : 'حفظ ملف الخزانة / الديوان'}
              </button>
            </div>
          </form>

          <div className="rounded-3xl bg-white border border-[#E4D6C5] overflow-hidden shadow-2xs">
            <div className="px-5 py-4 border-b border-[#EFE7DA]">
              <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                سجل خزائن ودواوين العائلات المستقطبة ({overview.inbound_heritage.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#FAF6EE] text-[#6B5744] border-b border-[#EAE0D2]">
                  <tr>
                    <th className="py-3 px-4 font-bold">الديوان / الخزانة</th>
                    <th className="py-3 px-4 font-bold">جهة الاتصال والإقليم</th>
                    <th className="py-3 px-4 font-bold">المرحلة</th>
                    <th className="py-3 px-4 font-bold">NDA</th>
                    <th className="py-3 px-4 font-bold">المخطوطات (مودع / متفق)</th>
                    <th className="py-3 px-4 font-bold">إدارة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8DC]">
                  {overview.inbound_heritage.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#7A6653]">
                        لا توجد خزائن أو دواوين مسجلة بعد.
                      </td>
                    </tr>
                  ) : (
                    overview.inbound_heritage.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FCF9F4]/80">
                        <td className="py-3 px-4">
                          <div className="font-extrabold text-[#2C221E]">
                            {item.organization_name}
                          </div>
                          <div className="text-[11px] text-[#7A6653]">
                            {item.partner_type}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#2C221E]">
                            {item.contact_person}
                          </div>
                          <div className="text-[11px] text-[#7A6653]">
                            {item.country_or_region}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#E4D6C5] text-[11px] font-bold text-[#2C221E]">
                            {NEGOTIATION_STAGES.find(
                              (s) => s.value === item.negotiation_stage
                            )?.label || item.negotiation_stage}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-[#2C221E]">
                          {item.nda_signed ? 'موقّع ✓' : 'قيد الاستكمال'}
                        </td>
                        <td className="py-3 px-4 tabular-nums font-extrabold text-[#C26D4A]">
                          {item.manuscripts_ingested} / {item.manuscripts_promised}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => populateInboundForEdit(item)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E4D6C5] text-[11px] font-bold text-[#5C4736] cursor-pointer"
                          >
                            تحديث
                          </button>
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
          SUB-TAB 3: سجل رقابة استعلامات الشركاء (B2B Access & Canary Audit)
         ===================================================================== */}
      {subTab === 'canary_audit' && (
        <div className="rounded-3xl bg-white border border-[#E4D6C5] overflow-hidden shadow-2xs">
          <div className="px-5 py-4 border-b border-[#EFE7DA] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#C26D4A]" />
              <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                سجل تدقيق استعلامات الشركاء والختم المائي الرقمي ({overview.access_audit_logs.length})
              </h3>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#FAF6EE] text-[#6B5744] border-b border-[#EAE0D2]">
                <tr>
                  <th className="py-3 px-4 font-bold">الشريك</th>
                  <th className="py-3 px-4 font-bold">العملية والنطاق</th>
                  <th className="py-3 px-4 font-bold">السجلات المسحوبة</th>
                  <th className="py-3 px-4 font-bold">عنوان IP</th>
                  <th className="py-3 px-4 font-bold">Canary Watermark</th>
                  <th className="py-3 px-4 font-bold">التوقيت (UTC)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E8DC]">
                {overview.access_audit_logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#7A6653]">
                      لم تُسجّل استعلامات من بوابة الشركاء حتى الآن.
                    </td>
                  </tr>
                ) : (
                  overview.access_audit_logs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FCF9F4]/80">
                      <td className="py-3 px-4 font-extrabold text-[#2C221E]">
                        {log.organization_name}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-[#2C221E]">
                          {log.action_type}
                        </span>{' '}
                        <span className="text-[#7A6653]">· {log.queried_scope}</span>
                        {log.query_text && (
                          <div className="text-[11px] text-[#6B5744] truncate max-w-xs">
                            استعلام: {log.query_text}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-bold text-[#2C221E]">
                        {log.records_returned.toLocaleString('en-US')}
                      </td>
                      <td dir="ltr" className="py-3 px-4 font-mono text-[11px] text-right text-[#5C4736]">
                        {log.client_ip}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] font-bold text-[#C26D4A]">
                        {log.canary_watermark_id}
                      </td>
                      <td dir="ltr" className="py-3 px-4 font-mono text-[11px] text-right text-[#7A6653]">
                        {log.timestamp_utc ? log.timestamp_utc.replace('T', ' ').slice(0, 19) : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
