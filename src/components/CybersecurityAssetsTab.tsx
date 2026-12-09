import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  FileCode2,
  HardDrive,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  CyberIpRuleRecord,
  CybersecurityOverviewData,
  acceptFileIntegrityBaseline,
  createEmptyCybersecurityOverview,
  fetchCybersecurityOverview,
  formatBytesReadable,
  saveCyberIpRule,
  signDailyCyberChecklist,
  triggerSovereignBackup,
} from '../services/enterpriseExpansionService';
import { AutoTelemetryMissionStrip } from './AutoTelemetryMissionStrip';

interface CybersecurityAssetsTabProps {
  activeAdminId?: string;
  activeAdminName: string;
  activeAdminEmail: string;
  onToast?: (message: string) => void;
}

type CyberSubTab = 'daily_checklist' | 'backups_integrity' | 'anti_scraping_shield';

export const CybersecurityAssetsTab: React.FC<CybersecurityAssetsTabProps> = ({
  activeAdminId,
  activeAdminName,
  activeAdminEmail,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<CyberSubTab>('daily_checklist');
  const [overview, setOverview] = useState<CybersecurityOverviewData>(() =>
    createEmptyCybersecurityOverview()
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [inlineNotice, setInlineNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Interactive 5-Item Daily Checklist State
  const [chkBackups, setChkBackups] = useState(true);
  const [chkScraping, setChkScraping] = useState(true);
  const [chkLoginAudit, setChkLoginAudit] = useState(true);
  const [chkServerHealth, setChkServerHealth] = useState(true);
  const [chkFileIntegrity, setChkFileIntegrity] = useState(true);
  const [securityNotes, setSecurityNotes] = useState('');
  const [isSigningChecklist, setIsSigningChecklist] = useState(false);

  // Backup & Baseline Action States
  const [isTriggeringBackup, setIsTriggeringBackup] = useState(false);
  const [isAcceptingBaseline, setIsAcceptingBaseline] = useState(false);

  // IP Shield Rule Form State
  const [ipOrCidr, setIpOrCidr] = useState('');
  const [ipAction, setIpAction] = useState<'TARPIT_HONEYPOT' | 'HARD_BLOCK'>(
    'TARPIT_HONEYPOT'
  );
  const [ipReason, setIpReason] = useState('');
  const [isSavingIpRule, setIsSavingIpRule] = useState(false);
  const [togglingRuleId, setTogglingRuleId] = useState<string | null>(null);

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
      const data = await fetchCybersecurityOverview();
      setOverview(data);
      if (data.today_checklist) {
        setChkBackups(data.today_checklist.backups_verified);
        setChkScraping(data.today_checklist.anti_scraping_reviewed);
        setChkLoginAudit(data.today_checklist.login_audit_reviewed);
        setChkServerHealth(data.today_checklist.server_health_verified);
        setChkFileIntegrity(data.today_checklist.file_integrity_verified);
        setSecurityNotes(data.today_checklist.security_notes || '');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const allFiveChecked =
    chkBackups && chkScraping && chkLoginAudit && chkServerHealth && chkFileIntegrity;

  const handleSignChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allFiveChecked) {
      notify(
        'error',
        'يرجى مراجعة وتأشير بنود الفحص الأمني الخمسة كافة قبل الاعتماد والتوقيع.'
      );
      return;
    }
    setIsSigningChecklist(true);
    try {
      const res = await signDailyCyberChecklist({
        backups_verified: chkBackups,
        anti_scraping_reviewed: chkScraping,
        login_audit_reviewed: chkLoginAudit,
        server_health_verified: chkServerHealth,
        file_integrity_verified: chkFileIntegrity,
        security_notes: securityNotes,
        actor_name: activeAdminName,
        actor_email: activeAdminEmail,
      });
      if (!res.ok) {
        notify('error', res.error || 'تعذر اعتماد التشيك ليست اليومي.');
        return;
      }
      notify('success', 'تم اعتماد وتوقيع التشيك ليست الأمني لليوم بنجاح.');
      await loadData();
    } finally {
      setIsSigningChecklist(false);
    }
  };

  const handleTriggerBackup = async () => {
    setIsTriggeringBackup(true);
    try {
      const res = await triggerSovereignBackup({
        actor_name: activeAdminName,
        actor_email: activeAdminEmail,
      });
      if (!res.ok) {
        notify('error', res.error || 'تعذر إنشاء النسخة الاحتياطية السيادية.');
        return;
      }
      notify(
        'success',
        `تم إنشاء وفحص النسخة الاحتياطية السيادية بنجاح${
          res.snapshot_id ? ` (${res.snapshot_id})` : ''
        }.`
      );
      await loadData();
    } finally {
      setIsTriggeringBackup(false);
    }
  };

  const handleAcceptBaseline = async () => {
    setIsAcceptingBaseline(true);
    try {
      const res = await acceptFileIntegrityBaseline({
        actor_name: activeAdminName,
        actor_email: activeAdminEmail,
      });
      if (!res.ok) {
        notify('error', res.error || 'تعذر اعتماد خط الأساس الأمني.');
        return;
      }
      notify('success', 'تم اعتماد بصمات SHA-256 الحالية كخط أساس آمن رسمي.');
      await loadData();
    } finally {
      setIsAcceptingBaseline(false);
    }
  };

  const handleSaveIpRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ipOrCidr.trim()) {
      notify('error', 'يرجى إدخال عنوان IP أو نطاق CIDR.');
      return;
    }
    setIsSavingIpRule(true);
    try {
      const res = await saveCyberIpRule({
        ip_or_cidr: ipOrCidr,
        action: ipAction,
        reason: ipReason || 'نشاط Scraping آلي مشبوه',
        is_active: true,
        actor_name: activeAdminName,
        actor_email: activeAdminEmail,
      });
      if (!res.ok) {
        notify('error', res.error || 'تعذر إضافة قاعدة الحظر.');
        return;
      }
      notify('success', `تم تفعيل قاعدة الحماية ضد ${ipOrCidr.trim()} بنجاح.`);
      setIpOrCidr('');
      setIpReason('');
      await loadData();
    } finally {
      setIsSavingIpRule(false);
    }
  };

  const handleToggleIpRule = async (rule: CyberIpRuleRecord) => {
    setTogglingRuleId(rule.id);
    try {
      const res = await saveCyberIpRule({
        id: rule.id,
        ip_or_cidr: rule.ip_or_cidr,
        action:
          rule.action === 'HARD_BLOCK' ? 'HARD_BLOCK' : 'TARPIT_HONEYPOT',
        reason: rule.reason,
        is_active: !rule.is_active,
        actor_name: activeAdminName,
        actor_email: activeAdminEmail,
      });
      if (!res.ok) {
        notify('error', res.error || 'تعذر تحديث حالة قاعدة الشبكة.');
        return;
      }
      notify(
        'success',
        !rule.is_active
          ? `تم إعادة تفعيل القاعدة لـ ${rule.ip_or_cidr}.`
          : `تم رفع/إيقاف الحظر عن ${rule.ip_or_cidr}.`
      );
      await loadData();
    } finally {
      setTogglingRuleId(null);
    }
  };

  const health = overview.server_health;
  const integrity = overview.file_integrity;
  const controls = overview.anti_scraping_controls;
  const latestBackup = overview.backups[0] || null;
  const activeIpBlocksCount = overview.ip_watchlist.filter((r) => r.is_active).length;

  return (
    <div className="space-y-6" dir="rtl" data-testid="cybersecurity-assets-tab">
      {/* Unified Calm Warm Heritage Header with Integrated Sub-Tabs */}
      <div className="rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] px-5 py-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#2C221E] text-[#FAF6EE] border border-[#C26D4A]/40 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#C26D4A]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold font-display text-[#2C221E] truncate">
                  إدارة الأمن السيبراني وحماية الأصول
                </h2>
                <span
                  title={overview.connected ? 'متصل بالسيرفر الحي' : 'تعذر الاتصال'}
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    overview.connected ? 'bg-[#5E7052]' : 'bg-[#8E352B]'
                  }`}
                />
              </div>
              <p className="text-xs text-[#6B5744] mt-0.5">
                التشيك ليست الأمني اليومي الإلزامي، خزنة النسخ الاحتياطي السيادي، نزاهة الملفات (SHA-256)، ودرع مقاومة الـ Scraping
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center p-1 rounded-2xl bg-[#F3ECE1] border border-[#E4D6C5] gap-1">
              <button
                type="button"
                onClick={() => setSubTab('daily_checklist')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === 'daily_checklist'
                    ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-2xs'
                    : 'text-[#5C4736] hover:text-[#2C221E]'
                }`}
              >
                التشيك ليست اليومي وصحة الأصول
              </button>
              <button
                type="button"
                onClick={() => setSubTab('backups_integrity')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === 'backups_integrity'
                    ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-2xs'
                    : 'text-[#5C4736] hover:text-[#2C221E]'
                }`}
              >
                خزنة النسخ ونزاهة الملفات
              </button>
              <button
                type="button"
                onClick={() => setSubTab('anti_scraping_shield')}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === 'anti_scraping_shield'
                    ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-2xs'
                    : 'text-[#5C4736] hover:text-[#2C221E]'
                }`}
              >
                درع مقاومة الـ Scraping وحظر الشبكات
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              title="تحديث القياسات الأمنية الحية"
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
            className="text-[11px] underline cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 1: التشيك ليست اليومي الإلزامي وصحة الأصول
         ===================================================================== */}
      {subTab === 'daily_checklist' && (
        <div className="space-y-6">
          {/* Status Banner + 4 Live Telemetry KPI Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div
              className={`lg:col-span-2 rounded-3xl border p-5 flex flex-wrap items-center justify-between gap-4 ${
                overview.today_checklist_signed
                  ? 'bg-[#FCF9F4] border-[#C26D4A]/50'
                  : 'bg-[#FBF3F1] border-[#8E352B]/45'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    overview.today_checklist_signed
                      ? 'bg-[#2C221E] text-[#FAF6EE]'
                      : 'bg-[#8E352B] text-[#FAF6EE]'
                  }`}
                >
                  {overview.today_checklist_signed ? (
                    <CheckCircle2 className="w-6 h-6 text-[#C26D4A]" />
                  ) : (
                    <AlertTriangle className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <div className="text-[11px] font-mono text-[#7A6653]">
                    تاريخ اليوم (UTC): {overview.today_utc}
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold font-display text-[#2C221E] mt-0.5">
                    {overview.today_checklist_signed
                      ? 'مكتمل وموقّع اليوم ✓'
                      : '⚠️ مطلوب اعتماد الفحص الأمني اليومي'}
                  </h3>
                  <p className="text-xs text-[#6B5744] mt-0.5">
                    {overview.today_checklist_signed && overview.today_checklist
                      ? `اعتمده: ${overview.today_checklist.signed_by_name} · ${overview.today_checklist.signed_at_utc.replace('T', ' ').slice(0, 19)} UTC`
                      : 'يرجى فحص البنود الخمسة أدناه واعتماد التوقيع اليومي لحماية الأصول السيادية.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-[#E4D6C5] p-5 flex flex-col justify-center">
              <div className="text-xs font-bold text-[#7A6653]">
                نسبة الالتزام الشهري بالتشيك ليست
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-extrabold font-display text-[#C26D4A] tabular-nums">
                  {Math.round(overview.monthly_checklist_compliance_pct)}%
                </span>
                <span className="text-[11px] text-[#6B5744]">
                  مرتبطة آلياً بـ Score &amp; Tier
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#F3ECE1] mt-2.5 overflow-hidden">
                <div
                  className="h-full bg-[#C26D4A] rounded-full transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(overview.monthly_checklist_compliance_pct)
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Zero-Trust Auto-Telemetry Mission Strip (System-Locked Read-Only) */}
          <AutoTelemetryMissionStrip
            roleProfileKey="CYBERSECURITY_OPS"
            memberId={activeAdminId || activeAdminEmail}
            memberEmail={activeAdminEmail}
            memberName={activeAdminName}
            refreshKey={`${overview.today_checklist_signed}_${overview.backups.length}_${overview.file_integrity.modified_since_baseline}_${overview.ip_watchlist.length}`}
          />

          {/* Interactive 5-Item Daily Cyber Checklist with Live Telemetry */}
          <form
            onSubmit={handleSignChecklist}
            className="rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] p-5 sm:p-6 space-y-4"
          >
            <div className="border-b border-[#EAE0D2] pb-3.5">
              <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                قائمة الفحص الأمني اليومي الإلزامي (5 محاور سيادية)
              </h3>
              <p className="text-[11px] text-[#7A6653] mt-0.5">
                تعرض كل محطة قراءات الخادم الألماني الحية بجانبها للتثبت المباشر قبل التوقيع
              </p>
            </div>

            <div className="space-y-3">
              {/* Item 1: Backups */}
              <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-[#E4D6C5] cursor-pointer hover:border-[#C26D4A]/60 transition-colors">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={chkBackups}
                    onChange={(e) => setChkBackups(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#C26D4A]"
                  />
                  <div>
                    <div className="text-xs font-extrabold text-[#2C221E]">
                      1. التحقق من خزنة النسخ الاحتياطي واختبار الاستعادة (PRAGMA quick_check &amp; SHA-256)
                    </div>
                    <div className="text-[11px] text-[#7A6653] mt-0.5">
                      التثبت من سلامة قواعد البيانات وتطابق بصمة النسخة الأحدث
                    </div>
                  </div>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0D2] text-[11px] font-mono text-[#2C221E] shrink-0">
                  {latestBackup
                    ? `${overview.backups.length} نسخة · ${latestBackup.restore_drill_status}`
                    : 'لا توجد نسخ بعد'}
                </div>
              </label>

              {/* Item 2: Anti-Scraping */}
              <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-[#E4D6C5] cursor-pointer hover:border-[#C26D4A]/60 transition-colors">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={chkScraping}
                    onChange={(e) => setChkScraping(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#C26D4A]"
                  />
                  <div>
                    <div className="text-xs font-extrabold text-[#2C221E]">
                      2. مراجعة رادار مقاومة الـ Scraping وعناوين IP المشبوهة
                    </div>
                    <div className="text-[11px] text-[#7A6653] mt-0.5">
                      التأكد من فعالية ميزانية الجلسات ({controls.graph_traversal_budget_per_session}) والمصائد الرقمية
                    </div>
                  </div>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0D2] text-[11px] font-bold text-[#2C221E] shrink-0">
                  {activeIpBlocksCount} قاعدة حظر نشطة · Budget {controls.graph_traversal_budget_per_session}
                </div>
              </label>

              {/* Item 3: Login Audit */}
              <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-[#E4D6C5] cursor-pointer hover:border-[#C26D4A]/60 transition-colors">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={chkLoginAudit}
                    onChange={(e) => setChkLoginAudit(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#C26D4A]"
                  />
                  <div>
                    <div className="text-xs font-extrabold text-[#2C221E]">
                      3. فحص جلسات الدخول لبوابة الإدارة (/team) وبوابة الشركاء (/partner-portal)
                    </div>
                    <div className="text-[11px] text-[#7A6653] mt-0.5">
                      التأكد من عدم وجود محاولات تسلل أو تسرب لبيانات الاعتماد
                    </div>
                  </div>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0D2] text-[11px] font-bold text-[#2C221E] shrink-0">
                  Canary Watermark {controls.b2b_canary_watermarking_active ? 'نشط ✓' : 'متوقف'}
                </div>
              </label>

              {/* Item 4: German Server Health */}
              <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-[#E4D6C5] cursor-pointer hover:border-[#C26D4A]/60 transition-colors">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={chkServerHealth}
                    onChange={(e) => setChkServerHealth(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#C26D4A]"
                  />
                  <div>
                    <div className="text-xs font-extrabold text-[#2C221E]">
                      4. فحص صحة وموارد الخادم الألماني (القرص، الذاكرة RAM، المعالج CPU)
                    </div>
                    <div className="text-[11px] text-[#7A6653] mt-0.5">
                      ضمان عدم وجود اختناق موارد أو امتلاء غير متوقع للأقراص
                    </div>
                  </div>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0D2] text-[11px] font-mono text-[#2C221E] shrink-0">
                  Disk {health.disk_used_pct}% ({health.disk_free_gb}GB حر) · RAM {health.ram_used_pct}% · CPU {health.cpu_load_1m}
                </div>
              </label>

              {/* Item 5: Python File Integrity */}
              <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-[#E4D6C5] cursor-pointer hover:border-[#C26D4A]/60 transition-colors">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={chkFileIntegrity}
                    onChange={(e) => setChkFileIntegrity(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#C26D4A]"
                  />
                  <div>
                    <div className="text-xs font-extrabold text-[#2C221E]">
                      5. فحص نزاهة ملفات النظام البرمجية (.py Engine Integrity)
                    </div>
                    <div className="text-[11px] text-[#7A6653] mt-0.5">
                      التأكد من أن `modified_since_baseline == 0` وعدم وجود تعديلات غير مصرح بها
                    </div>
                  </div>
                </div>
                <div
                  className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold shrink-0 ${
                    integrity.modified_since_baseline === 0
                      ? 'bg-[#FAF6EE] border-[#EAE0D2] text-[#2C221E]'
                      : 'bg-[#FBF3F1] border-[#8E352B]/40 text-[#8E352B]'
                  }`}
                >
                  {integrity.total_engine_files} ملف · معدّلة: {integrity.modified_since_baseline}
                </div>
              </label>
            </div>

            <div className="space-y-2 pt-2">
              <label className="block text-xs font-bold text-[#3E2B1C]">
                ملاحظات الفحص الأمني لليوم (اختياري)
              </label>
              <textarea
                rows={2}
                value={securityNotes}
                onChange={(e) => setSecurityNotes(e.target.value)}
                placeholder="سجّل أي ملاحظات أو توصيات تحصين أمنية ليوم الفحص..."
                className="w-full px-4 py-2.5 rounded-2xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSigningChecklist || !allFiveChecked}
                className="px-5 py-2.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isSigningChecklist
                    ? 'جارٍ التوثيق والتوقيع...'
                    : 'اعتماد وتوقيع التشيك ليست الأمني لليوم'}
                </span>
              </button>
            </div>
          </form>

          {/* Daily Checklist History Table */}
          <div className="rounded-3xl bg-white border border-[#E4D6C5] overflow-hidden shadow-2xs">
            <div className="px-5 py-4 border-b border-[#EFE7DA]">
              <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                سجل توقيعات التشيك ليست الأمني اليومي ({overview.checklists_history.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#FAF6EE] text-[#6B5744] border-b border-[#EAE0D2]">
                  <tr>
                    <th className="py-3 px-4 font-bold">التاريخ (UTC)</th>
                    <th className="py-3 px-4 font-bold">المسؤول الموقّع</th>
                    <th className="py-3 px-4 font-bold">اكتمال المحاور الخمسة</th>
                    <th className="py-3 px-4 font-bold">الملاحظات الأمنية</th>
                    <th className="py-3 px-4 font-bold">وقت التوقيع</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8DC]">
                  {overview.checklists_history.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-[#7A6653]">
                        لم يُوقَّع سجل تشيك ليست سابق بعد.
                      </td>
                    </tr>
                  ) : (
                    overview.checklists_history.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FCF9F4]/80">
                        <td dir="ltr" className="py-3 px-4 font-mono font-bold text-right text-[#2C221E]">
                          {item.check_date_utc}
                        </td>
                        <td className="py-3 px-4 font-extrabold text-[#2C221E]">
                          {item.signed_by_name}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#E4D6C5] text-[11px] font-bold text-[#C26D4A]">
                            5 / 5 موثّق ✓
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#5C4736] max-w-sm truncate">
                          {item.security_notes || '—'}
                        </td>
                        <td dir="ltr" className="py-3 px-4 font-mono text-[11px] text-right text-[#7A6653]">
                          {item.signed_at_utc ? item.signed_at_utc.replace('T', ' ').slice(0, 19) : '—'}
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
          SUB-TAB 2: خزنة النسخ الاحتياطي السيادي ونزاهة الملفات
         ===================================================================== */}
      {subTab === 'backups_integrity' && (
        <div className="space-y-6">
          {/* Server Health Strip + Instant Sovereign Backup Trigger */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white border border-[#E4D6C5] p-4 flex items-center gap-3">
              <HardDrive className="w-5 h-5 text-[#C26D4A] shrink-0" />
              <div className="text-xs">
                <div className="text-[#7A6653] font-bold">مساحة القرص (Disk)</div>
                <div className="font-extrabold text-[#2C221E] tabular-nums mt-0.5">
                  {health.disk_used_gb} / {health.disk_total_gb} GB ({health.disk_used_pct}%)
                </div>
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-[#E4D6C5] p-4 flex items-center gap-3">
              <Cpu className="w-5 h-5 text-[#C26D4A] shrink-0" />
              <div className="text-xs">
                <div className="text-[#7A6653] font-bold">الذاكرة والمعالج (RAM / CPU)</div>
                <div className="font-extrabold text-[#2C221E] tabular-nums mt-0.5">
                  RAM {health.ram_used_pct}% ({health.ram_total_mb}MB) · CPU {health.cpu_load_1m}
                </div>
              </div>
            </div>
            <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D1BC] p-4 flex items-center justify-between gap-2">
              <div className="text-xs">
                <div className="text-[#7A6653] font-bold">بصمة الكود الموحدة</div>
                <div dir="ltr" className="font-mono text-[11px] font-bold text-[#2C221E] mt-0.5">
                  {(integrity.combined_code_sha256 || '—').slice(0, 16)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleTriggerBackup()}
                disabled={isTriggeringBackup}
                className="px-3.5 py-2 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5" />
                <span>
                  {isTriggeringBackup
                    ? 'جارٍ النسخ...'
                    : '+ نسخة احتياطية سيادية الآن'}
                </span>
              </button>
            </div>
          </div>

          {/* Sovereign Backups Table */}
          <div className="rounded-3xl bg-white border border-[#E4D6C5] overflow-hidden shadow-2xs">
            <div className="px-5 py-4 border-b border-[#EFE7DA] flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                سجل خزنة النسخ الاحتياطي السيادي ({overview.backups.length})
              </h3>
              <button
                type="button"
                onClick={() => void handleTriggerBackup()}
                disabled={isTriggeringBackup}
                className="px-4 py-2 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {isTriggeringBackup
                  ? 'جارٍ إنشاء النسخة وفحصها...'
                  : '+ إنشاء نسخة احتياطية سيادية فورية الآن'}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#FAF6EE] text-[#6B5744] border-b border-[#EAE0D2]">
                  <tr>
                    <th className="py-3 px-4 font-bold">معرّف اللقطة (Snapshot ID)</th>
                    <th className="py-3 px-4 font-bold">الحجم والقواعد</th>
                    <th className="py-3 px-4 font-bold">بصمة SHA-256</th>
                    <th className="py-3 px-4 font-bold">فحص الاستعادة</th>
                    <th className="py-3 px-4 font-bold">المنفّذ والتوقيت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8DC]">
                  {overview.backups.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-[#7A6653]">
                        لا توجد نسخ احتياطية مسجلة في الخزنة بعد.
                      </td>
                    </tr>
                  ) : (
                    overview.backups.map((b) => (
                      <tr key={b.snapshot_id} className="hover:bg-[#FCF9F4]/80">
                        <td dir="ltr" className="py-3 px-4 font-mono font-bold text-right text-[#2C221E]">
                          {b.snapshot_id}
                        </td>
                        <td className="py-3 px-4 tabular-nums">
                          <span className="font-extrabold text-[#2C221E]">
                            {formatBytesReadable(b.total_size_bytes)}
                          </span>{' '}
                          <span className="text-[11px] text-[#7A6653]">
                            ({b.databases_count} قواعد)
                          </span>
                        </td>
                        <td dir="ltr" className="py-3 px-4 font-mono text-[11px] text-right text-[#5C4736]">
                          {(b.manifest_sha256 || '—').slice(0, 18)}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#E4D6C5] text-[11px] font-bold text-[#2C221E]">
                            {b.restore_drill_status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[11px] text-[#6B5744]">
                          <div className="font-bold text-[#2C221E]">{b.triggered_by}</div>
                          <div dir="ltr" className="font-mono text-right">
                            {b.created_at_utc ? b.created_at_utc.replace('T', ' ').slice(0, 19) : '—'}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* File Integrity Table */}
          <div className="rounded-3xl bg-white border border-[#E4D6C5] overflow-hidden shadow-2xs">
            <div className="px-5 py-4 border-b border-[#EFE7DA] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-[#C26D4A]" />
                <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                  مراقب نزاهة ملفات المحرك البرمجية ({integrity.files.length} ملف · معدّلة: {integrity.modified_since_baseline})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => void handleAcceptBaseline()}
                disabled={isAcceptingBaseline}
                className="px-4 py-2 rounded-xl bg-[#2C221E] hover:bg-[#3E2B1C] text-[#FAF6EE] text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {isAcceptingBaseline
                  ? 'جارٍ الاعتماد...'
                  : 'اعتماد البصمة الحالية كخط أساس آمن'}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#FAF6EE] text-[#6B5744] border-b border-[#EAE0D2]">
                  <tr>
                    <th className="py-3 px-4 font-bold">اسم الملف</th>
                    <th className="py-3 px-4 font-bold">بصمة SHA-256 المختصرة</th>
                    <th className="py-3 px-4 font-bold">الحجم</th>
                    <th className="py-3 px-4 font-bold">حالة النزاهة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8DC]">
                  {integrity.files.map((f) => {
                    const clean = f.integrity_status === 'VERIFIED_CLEAN';
                    return (
                      <tr key={f.file_name} className="hover:bg-[#FCF9F4]/80">
                        <td dir="ltr" className="py-3 px-4 font-mono font-bold text-right text-[#2C221E]">
                          {f.file_name}
                        </td>
                        <td dir="ltr" className="py-3 px-4 font-mono text-[11px] text-right text-[#6B5744]">
                          {f.sha256_short}
                        </td>
                        <td className="py-3 px-4 tabular-nums text-[#5C4736]">
                          {f.file_size_kb} KB
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                              clean
                                ? 'bg-[#FAF6EE] border-[#E4D6C5] text-[#2C221E]'
                                : 'bg-[#FBF3F1] border-[#8E352B]/40 text-[#8E352B]'
                            }`}
                          >
                            {f.integrity_status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB 3: درع مقاومة الـ Scraping وحظر الشبكات
         ===================================================================== */}
      {subTab === 'anti_scraping_shield' && (
        <div className="space-y-6">
          {/* Active Protection Controls Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white border border-[#E4D6C5] p-4 space-y-1">
              <div className="text-[11px] font-bold text-[#7A6653]">
                ميزانية تصفح الشجرة للجلسة
              </div>
              <div className="text-xl font-extrabold font-display text-[#C26D4A] tabular-nums">
                {controls.graph_traversal_budget_per_session} عقدة/جلسة
              </div>
              <div className="text-[11px] text-[#6B5744]">Graph Traversal Budget</div>
            </div>

            <div className="rounded-2xl bg-white border border-[#E4D6C5] p-4 space-y-1">
              <div className="text-[11px] font-bold text-[#7A6653]">
                حقن الواجهة المرئية فقط
              </div>
              <div className="text-sm font-extrabold text-[#2C221E] pt-1">
                {controls.viewport_only_hydration ? 'مفعّل ومحصّن ✓' : 'متوقف'}
              </div>
              <div className="text-[11px] text-[#6B5744]">Viewport-Only Hydration</div>
            </div>

            <div className="rounded-2xl bg-white border border-[#E4D6C5] p-4 space-y-1">
              <div className="text-[11px] font-bold text-[#7A6653]">
                عُقد المصيدة للبوتات (Honeypot)
              </div>
              <div className="text-sm font-extrabold text-[#2C221E] pt-1">
                {controls.honeypot_ancestor_nodes_active ? 'نشطة وتراقب ✓' : 'متوقفة'}
              </div>
              <div className="text-[11px] text-[#6B5744]">Honeypot Ancestor Nodes</div>
            </div>

            <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D1BC] p-4 space-y-1">
              <div className="text-[11px] font-bold text-[#7A6653]">
                العلامات المائية لبيانات الشركاء
              </div>
              <div className="text-sm font-extrabold text-[#2C221E] pt-1">
                {controls.b2b_canary_watermarking_active ? 'مفعّلة تلقائياً ✓' : 'متوقفة'}
              </div>
              <div className="text-[11px] text-[#6B5744]">B2B Canary Watermarking</div>
            </div>
          </div>

          {/* Add IP Rule Form */}
          <form
            onSubmit={handleSaveIpRule}
            className="rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5 border-b border-[#EAE0D2] pb-3.5">
              <span className="w-8 h-8 rounded-xl bg-[#2C221E] text-[#C26D4A] flex items-center justify-center">
                <ShieldAlert className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                  إضافة عنوان IP أو نطاق شبكة مشبوه إلى درع الحماية
                </h3>
                <p className="text-[11px] text-[#7A6653]">
                  اختر بين إبطاء البوت وتضليله داخل مصيدة (TARPIT_HONEYPOT) أو الحظر الصارم الفوري (HARD_BLOCK)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  عنوان IP أو نطاق CIDR *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={ipOrCidr}
                  onChange={(e) => setIpOrCidr(e.target.value)}
                  placeholder="185.220.101.4 أو 45.12.0.0/16"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs font-mono text-[#2C221E]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  إجراء الدرع
                </label>
                <select
                  value={ipAction}
                  onChange={(e) =>
                    setIpAction(
                      e.target.value === 'HARD_BLOCK'
                        ? 'HARD_BLOCK'
                        : 'TARPIT_HONEYPOT'
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                >
                  <option value="TARPIT_HONEYPOT">مصيدة وإبطاء (TARPIT_HONEYPOT)</option>
                  <option value="HARD_BLOCK">حظر فوري صارم (HARD_BLOCK)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3E2B1C] mb-1.5">
                  سبب الرصد والحظر
                </label>
                <input
                  type="text"
                  value={ipReason}
                  onChange={(e) => setIpReason(e.target.value)}
                  placeholder="مثال: محاولة كشط متسلسل لشجرة آدم"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD2C0] text-xs text-[#2C221E]"
                />
              </div>

              <button
                type="submit"
                disabled={isSavingIpRule}
                className="px-4 py-2.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                <span>{isSavingIpRule ? 'جارٍ التفعيل...' : 'تفعيل قاعدة الحظر'}</span>
              </button>
            </div>
          </form>

          {/* IP Watchlist Table */}
          <div className="rounded-3xl bg-white border border-[#E4D6C5] overflow-hidden shadow-2xs">
            <div className="px-5 py-4 border-b border-[#EFE7DA] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#C26D4A]" />
              <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                قائمة الشبكات الخاضعة للدرع ({overview.ip_watchlist.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#FAF6EE] text-[#6B5744] border-b border-[#EAE0D2]">
                  <tr>
                    <th className="py-3 px-4 font-bold">العنوان / النطاق</th>
                    <th className="py-3 px-4 font-bold">نوع الإجراء</th>
                    <th className="py-3 px-4 font-bold">السبب</th>
                    <th className="py-3 px-4 font-bold">المحاولات المصدودة</th>
                    <th className="py-3 px-4 font-bold">الحالة</th>
                    <th className="py-3 px-4 font-bold">تحكم</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8DC]">
                  {overview.ip_watchlist.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#7A6653]">
                        قائمة المراقبة نظيفة — لم تُسجل شبكات محظورة حتى الآن.
                      </td>
                    </tr>
                  ) : (
                    overview.ip_watchlist.map((rule) => (
                      <tr key={rule.id} className="hover:bg-[#FCF9F4]/80">
                        <td dir="ltr" className="py-3 px-4 font-mono font-bold text-right text-[#2C221E]">
                          {rule.ip_or_cidr}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border ${
                              rule.action === 'HARD_BLOCK'
                                ? 'bg-[#FBF3F1] border-[#8E352B]/40 text-[#8E352B]'
                                : 'bg-[#FAF6EE] border-[#C26D4A]/40 text-[#C26D4A]'
                            }`}
                          >
                            {rule.action}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#5C4736]">{rule.reason}</td>
                        <td className="py-3 px-4 tabular-nums font-bold text-[#2C221E]">
                          {rule.hits_count.toLocaleString('en-US')}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#2C221E]">
                          {rule.is_active ? 'مفعّل' : 'موقوف'}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            disabled={togglingRuleId === rule.id}
                            onClick={() => void handleToggleIpRule(rule)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#FAF6EE] hover:bg-[#F3E9D8] border border-[#E4D6C5] text-[11px] font-bold text-[#2C221E] cursor-pointer disabled:opacity-50"
                          >
                            {rule.is_active ? 'إيقاف القاعدة' : 'إعادة التفعيل'}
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
    </div>
  );
};
