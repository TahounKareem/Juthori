import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Database,
  FileSpreadsheet,
  Filter,
  Globe,
  Loader2,
  Megaphone,
  Receipt,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trees,
} from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { staffDb as db } from '../services/firebase';
import { JuthoriUnifiedPageHeader } from './common/JuthoriUnifiedPageHeader';
import { normalizeRole } from '../constants/rolesRegistry';
import { TeamMemberRecord } from '../services/firestoreService';
import {
  SystemAuditLogEntry,
  SystemAuditMasterStatsResponse,
  TEAM_AUDIT_SYNC_EVENT,
  buildSystemAuditExportUrl,
  fetchSystemAuditLogs,
  fetchSystemAuditMasterStats,
  logTeamAction,
} from '../utils/teamAuditLogger';

export interface StatsAndTeamAuditTabProps {
  staffMembers?: TeamMemberRecord[];
  activeStaffName?: string;
  activeStaffEmail?: string;
  activeStaffRole?: string;
}

type StatsAuditSubTab = 'master_stats' | 'team_audit';
type PeriodPreset = 'today' | 'last_7d' | 'this_month' | 'last_90d' | 'all_time' | 'custom_month';

interface FirestoreSectorSnapshot {
  ordersTotal: number;
  ordersCompleted: number;
  ordersPending: number;
  charterRequestsTotal: number;
  supportTotal: number;
  supportOpen: number;
  supportResolved: number;
  articlesTotal: number;
  articlesPublished: number;
  articlesDraft: number;
  articlesViewsTotal: number;
  researchTicketsTotal: number;
  researchTicketsOpen: number;
  researchTicketsCompleted: number;
  adamProposalsTotal: number;
  adamProposalsPending: number;
  adamProposalsApproved: number;
  complianceConsentsTotal: number;
  cookieConsentsTotal: number;
  staffComplianceFilesTotal: number;
}

const EMPTY_FIRESTORE_SNAPSHOT: FirestoreSectorSnapshot = {
  ordersTotal: 0,
  ordersCompleted: 0,
  ordersPending: 0,
  charterRequestsTotal: 0,
  supportTotal: 0,
  supportOpen: 0,
  supportResolved: 0,
  articlesTotal: 0,
  articlesPublished: 0,
  articlesDraft: 0,
  articlesViewsTotal: 0,
  researchTicketsTotal: 0,
  researchTicketsOpen: 0,
  researchTicketsCompleted: 0,
  adamProposalsTotal: 0,
  adamProposalsPending: 0,
  adamProposalsApproved: 0,
  complianceConsentsTotal: 0,
  cookieConsentsTotal: 0,
  staffComplianceFilesTotal: 0,
};

const PERIOD_PRESETS: Array<{ id: PeriodPreset; label: string }> = [
  { id: 'this_month', label: 'هذا الشهر' },
  { id: 'last_7d', label: 'آخر 7 أيام' },
  { id: 'today', label: 'اليوم' },
  { id: 'last_90d', label: 'آخر 90 يوماً' },
  { id: 'all_time', label: 'كل الفترات' },
];

const ACTION_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'جميع الحركات' },
  { value: 'LOGIN', label: 'تسجيل دخول' },
  { value: 'LOGOUT', label: 'تسجيل خروج' },
  { value: 'CREATE', label: 'إنشاء / إضافة' },
  { value: 'UPDATE', label: 'تعديل / تحديث' },
  { value: 'DELETE', label: 'حذف' },
  { value: 'STATUS_CHANGE', label: 'تغيير حالة' },
  { value: 'PERMISSION_CHANGE', label: 'تعديل صلاحية / دور' },
  { value: 'APPROVE', label: 'اعتماد / تصديق' },
  { value: 'EXPORT', label: 'تصدير بيانات' },
];

const MODULE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'جميع اللوحات والأقسام' },
  { value: 'ORDERS_SUPPORT', label: 'الطلبات وخدمة العملاء' },
  { value: 'ACCOUNTING', label: 'المحاسبة والماليات' },
  { value: 'MARKETING', label: 'التسويق والنمو' },
  { value: 'PUBLIC_RELATIONS', label: 'العلاقات العامة والشراكات' },
  { value: 'COMPLIANCE', label: 'الإمتثال والشئون القانونية' },
  { value: 'CMS', label: 'تحرير المركز المعرفي' },
  { value: 'RESEARCH', label: 'مرصد البحوث' },
  { value: 'LIBRARY', label: 'مكتبة مصادر جذوري' },
  { value: 'ADAM_TREE', label: 'شجرة آدم والتصديق السيادي' },
  { value: 'CYBERSECURITY', label: 'الأمن السيبراني' },
  { value: 'EXECUTIVE', label: 'التقارير والتحليلات العليا' },
  { value: 'USERS_RBAC', label: 'المستخدمين والصلاحيات' },
  { value: 'SYSTEM_AUDIT', label: 'الإحصائيات وسجلات الفريق' },
];

const SEVERITY_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'كل مستويات الأهمية' },
  { value: 'CRITICAL', label: 'حركات الحذف والحرجة فقط' },
  { value: 'WARNING', label: 'تنبيهات الصلاحيات والتعديلات' },
  { value: 'INFO', label: 'حركات تشغيلية اعتيادية' },
];

function computePeriodRange(preset: PeriodPreset, customMonth: string) {
  const now = new Date();
  const isoDate = (d: Date) => d.toISOString().slice(0, 10);
  const currentMonth = isoDate(now).slice(0, 7);

  if (preset === 'today') {
    const today = isoDate(now);
    return { start_date: today, end_date: today, period_month: currentMonth };
  }
  if (preset === 'last_7d') {
    const start = new Date(now.getTime() - 6 * 86400000);
    return { start_date: isoDate(start), end_date: isoDate(now), period_month: currentMonth };
  }
  if (preset === 'last_90d') {
    const start = new Date(now.getTime() - 89 * 86400000);
    return { start_date: isoDate(start), end_date: isoDate(now), period_month: currentMonth };
  }
  if (preset === 'all_time') {
    return { start_date: '2024-01-01', end_date: isoDate(now), period_month: '' };
  }
  if (preset === 'custom_month' && /^\d{4}-\d{2}$/.test(customMonth)) {
    const [y, m] = customMonth.split('-').map(Number);
    const start = new Date(Date.UTC(y, m - 1, 1));
    const end = new Date(Date.UTC(y, m, 0));
    return {
      start_date: isoDate(start),
      end_date: isoDate(end),
      period_month: customMonth,
    };
  }
  // this_month default
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return {
    start_date: isoDate(start),
    end_date: isoDate(now),
    period_month: currentMonth,
  };
}

function formatNum(n?: number | null): string {
  const val = Number(n ?? 0);
  if (!Number.isFinite(val)) return '0';
  return val.toLocaleString('en-US');
}

function formatUsd(n?: number | null): string {
  const val = Number(n ?? 0);
  if (!Number.isFinite(val)) return '$0';
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTimeAr(raw?: string): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  try {
    return d.toLocaleString('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return raw.replace('T', ' ').slice(0, 16);
  }
}

function getActionMeta(actionType: string, severity: string): {
  label: string;
  className: string;
} {
  const upper = String(actionType || '').toUpperCase();
  const sev = String(severity || '').toUpperCase();

  if (upper === 'DELETE' || sev === 'CRITICAL') {
    return {
      label: upper === 'DELETE' ? 'حذف' : upper,
      className: 'bg-[#C26D4A] text-[#FAF6EE] border border-[#A55636]',
    };
  }
  if (upper === 'PERMISSION_CHANGE' || sev === 'WARNING') {
    return {
      label: upper === 'PERMISSION_CHANGE' ? 'تعديل صلاحية' : upper,
      className: 'bg-[#2C221E] text-[#FAF6EE] border border-[#2C221E]',
    };
  }
  if (upper === 'APPROVE') {
    return {
      label: 'اعتماد وتصديق',
      className: 'bg-[#F4E6DC] text-[#9A4E2F] border border-[#E5C9B6]',
    };
  }
  if (upper === 'CREATE') {
    return {
      label: 'إنشاء',
      className: 'bg-[#EFE6D8] text-[#2C221E] border border-[#DFD1BE]',
    };
  }
  if (upper === 'STATUS_CHANGE') {
    return {
      label: 'تغيير حالة',
      className: 'bg-[#EFE6D8] text-[#5C4736] border border-[#DFD1BE]',
    };
  }
  if (upper === 'LOGIN') {
    return {
      label: 'تسجيل دخول',
      className: 'bg-[#FAF6EE] text-[#5C4736] border border-[#E2D5C3]',
    };
  }
  if (upper === 'LOGOUT') {
    return {
      label: 'تسجيل خروج',
      className: 'bg-[#FAF6EE] text-[#7A634A] border border-[#E2D5C3]',
    };
  }
  if (upper === 'EXPORT') {
    return {
      label: 'تصدير',
      className: 'bg-[#F4E6DC] text-[#2C221E] border border-[#E5C9B6]',
    };
  }
  return {
    label: upper === 'UPDATE' ? 'تعديل' : upper || 'عملية',
    className: 'bg-[#FAF6EE] text-[#2C221E] border border-[#E2D5C3]',
  };
}

function getModuleLabelAr(key?: string, fallback?: string): string {
  if (fallback && /[\u0600-\u06FF]/.test(fallback)) return fallback;
  const matched = MODULE_OPTIONS.find((m) => m.value === String(key || '').toUpperCase());
  return matched ? matched.label : fallback || key || 'النظام';
}

interface MetricRowProps {
  label: string;
  value: string | number;
  highlight?: boolean;
}

const MetricRow: React.FC<MetricRowProps> = ({ label, value, highlight = false }) => (
  <div className="flex items-center justify-between gap-3 py-2 border-b border-[#EFE6D8] last:border-b-0 text-xs">
    <span className="text-[#5C4736] font-medium">{label}</span>
    <span
      className={`font-mono font-bold tabular-nums ${
        highlight ? 'text-[#C26D4A]' : 'text-[#2C221E]'
      }`}
    >
      {typeof value === 'number' ? formatNum(value) : value}
    </span>
  </div>
);

export const StatsAndTeamAuditTab: React.FC<StatsAndTeamAuditTabProps> = ({
  staffMembers = [],
}) => {
  const [activeSubTab, setActiveSubTab] = useState<StatsAuditSubTab>('master_stats');

  // --- TAB 1: MASTER STATS STATE ---
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('this_month');
  const [customMonth, setCustomMonth] = useState<string>(() =>
    new Date().toISOString().slice(0, 7)
  );
  const periodRange = useMemo(
    () => computePeriodRange(periodPreset, customMonth),
    [periodPreset, customMonth]
  );

  const [masterStats, setMasterStats] = useState<SystemAuditMasterStatsResponse | null>(
    null
  );
  const [firestoreSnapshot, setFirestoreSnapshot] = useState<FirestoreSectorSnapshot>(
    EMPTY_FIRESTORE_SNAPSHOT
  );
  const [loadingStats, setLoadingStats] = useState<boolean>(true);

  // --- TAB 2: TEAM AUDIT LOGS STATE ---
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [actorFilter, setActorFilter] = useState<string>('');
  const [actionTypeFilter, setActionTypeFilter] = useState<string>('');
  const [moduleFilter, setModuleFilter] = useState<string>('');
  const [severityFilter, setSeverityFilter] = useState<string>('');
  const [startDateFilter, setStartDateFilter] = useState<string>('');
  const [endDateFilter, setEndDateFilter] = useState<string>('');

  const [logs, setLogs] = useState<SystemAuditLogEntry[]>([]);
  const [logCounters, setLogCounters] = useState({
    total_logs: 0,
    today_logs: 0,
    critical_logs: 0,
  });
  const [serverActors, setServerActors] = useState<
    Array<{ name: string; email: string; role?: string }>
  >([]);
  const [loadingLogs, setLoadingLogs] = useState<boolean>(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 260);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadMasterStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const [serverResp, fsData] = await Promise.all([
        fetchSystemAuditMasterStats({
          start_date: periodRange.start_date,
          end_date: periodRange.end_date,
          period_month: periodRange.period_month || undefined,
        }),
        (async (): Promise<FirestoreSectorSnapshot> => {
          const safeDocs = async (colName: string) => {
            try {
              const snap = await getDocs(collection(db, colName));
              return snap.docs.map((d) => d.data() as Record<string, unknown>);
            } catch {
              return [];
            }
          };

          const [
            orders,
            charters,
            supports,
            articles,
            researchTickets,
            adamProposals,
            complianceConsents,
            cookieConsents,
            staffFiles,
          ] = await Promise.all([
            safeDocs('customer_orders'),
            safeDocs('charter_requests'),
            safeDocs('support_tickets'),
            safeDocs('knowledge_articles'),
            safeDocs('research_tickets'),
            safeDocs('adam_tree_staging_proposals'),
            safeDocs('compliance_consent_logs'),
            safeDocs('cookie_consent_logs'),
            safeDocs('compliance_staff_files'),
          ]);

          const ordersCompleted = orders.filter((o) => {
            const st = String(o.status || '').toLowerCase();
            return st.includes('مكتمل') || st.includes('تم') || st === 'completed';
          }).length;

          const supportResolved = supports.filter((t) => {
            const st = String(t.status || '').toLowerCase();
            return st.includes('محلول') || st.includes('مغلق') || st === 'resolved' || st === 'closed';
          }).length;

          const articlesPublished = articles.filter(
            (a) => String(a.status || 'published').toLowerCase() !== 'draft'
          ).length;
          const articlesViewsTotal = articles.reduce(
            (acc, a) => acc + (Number(a.views || 0) || 0),
            0
          );

          const researchCompleted = researchTickets.filter((t) => {
            const st = String(t.status || '').toLowerCase();
            return st.includes('مكتمل') || st.includes('معتمد') || st === 'completed';
          }).length;

          const adamPending = adamProposals.filter(
            (p) => String(p.status || 'pending').toLowerCase() === 'pending'
          ).length;
          const adamApproved = adamProposals.filter(
            (p) => String(p.status || '').toLowerCase() === 'approved'
          ).length;

          return {
            ordersTotal: orders.length,
            ordersCompleted,
            ordersPending: Math.max(0, orders.length - ordersCompleted),
            charterRequestsTotal: charters.length,
            supportTotal: supports.length,
            supportOpen: Math.max(0, supports.length - supportResolved),
            supportResolved,
            articlesTotal: articles.length,
            articlesPublished,
            articlesDraft: Math.max(0, articles.length - articlesPublished),
            articlesViewsTotal,
            researchTicketsTotal: researchTickets.length,
            researchTicketsOpen: Math.max(0, researchTickets.length - researchCompleted),
            researchTicketsCompleted: researchCompleted,
            adamProposalsTotal: adamProposals.length,
            adamProposalsPending: adamPending,
            adamProposalsApproved: adamApproved,
            complianceConsentsTotal: complianceConsents.length,
            cookieConsentsTotal: cookieConsents.length,
            staffComplianceFilesTotal: staffFiles.length,
          };
        })(),
      ]);

      if (serverResp.ok) {
        setMasterStats(serverResp);
      }
      setFirestoreSnapshot(fsData);
    } finally {
      setLoadingStats(false);
    }
  }, [periodRange]);

  const loadAuditLogs = useCallback(async () => {
    setLoadingLogs(true);
    setLogsError(null);
    try {
      const resp = await fetchSystemAuditLogs({
        q: debouncedSearch || undefined,
        actor: actorFilter || undefined,
        action_type: actionTypeFilter || undefined,
        module_key: moduleFilter || undefined,
        severity: severityFilter || undefined,
        start_date: startDateFilter || undefined,
        end_date: endDateFilter || undefined,
        limit: 250,
      });
      if (!resp.ok) {
        setLogsError(resp.error || 'تعذر تحميل سجل حركات الفريق حالياً.');
      }
      setLogs(resp.logs);
      setLogCounters(resp.counters);
      if (resp.actors.length > 0) {
        setServerActors(resp.actors);
      }
    } finally {
      setLoadingLogs(false);
    }
  }, [
    debouncedSearch,
    actorFilter,
    actionTypeFilter,
    moduleFilter,
    severityFilter,
    startDateFilter,
    endDateFilter,
  ]);

  useEffect(() => {
    void loadMasterStats();
  }, [loadMasterStats]);

  useEffect(() => {
    if (activeSubTab === 'team_audit') {
      void loadAuditLogs();
    }
  }, [activeSubTab, loadAuditLogs]);

  useEffect(() => {
    const onAuditSync = () => {
      if (activeSubTab === 'team_audit') {
        void loadAuditLogs();
      }
    };
    window.addEventListener(TEAM_AUDIT_SYNC_EVENT, onAuditSync);
    return () => window.removeEventListener(TEAM_AUDIT_SYNC_EVENT, onAuditSync);
  }, [activeSubTab, loadAuditLogs]);

  // Merge unique actors from server logs + unified staff list for dropdown
  const actorOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string }>();
    for (const m of staffMembers) {
      const key = (m.email || m.name || '').trim().toLowerCase();
      if (!key) continue;
      map.set(key, {
        value: m.email || m.name,
        label: `${m.name} — ${normalizeRole(m.role)}`,
      });
    }
    for (const a of serverActors) {
      const key = (a.email || a.name || '').trim().toLowerCase();
      if (!key || map.has(key)) continue;
      map.set(key, {
        value: a.email || a.name,
        label: a.role ? `${a.name} — ${normalizeRole(a.role)}` : a.name,
      });
    }
    return Array.from(map.values());
  }, [staffMembers, serverActors]);

  const handleExportExcel = () => {
    const url = buildSystemAuditExportUrl({
      q: debouncedSearch || undefined,
      actor: actorFilter || undefined,
      action_type: actionTypeFilter || undefined,
      module_key: moduleFilter || undefined,
    });
    const a = document.createElement('a');
    a.href = url;
    a.download = `juthori_team_audit_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    void logTeamAction({
      action_type: 'EXPORT',
      module_key: 'SYSTEM_AUDIT',
      module_label_ar: 'الإحصائيات وسجلات الفريق',
      summary_ar: 'تصدير سجل حركات الفريق إلى ملف Excel',
      details: {
        actorFilter,
        actionTypeFilter,
        moduleFilter,
        severityFilter,
      },
    });
  };

  const resetLogFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setActorFilter('');
    setActionTypeFilter('');
    setModuleFilter('');
    setSeverityFilter('');
    setStartDateFilter('');
    setEndDateFilter('');
  };

  const hasActiveFilters = Boolean(
    debouncedSearch ||
      actorFilter ||
      actionTypeFilter ||
      moduleFilter ||
      severityFilter ||
      startDateFilter ||
      endDateFilter
  );

  const accounting = masterStats?.executive_and_accounting?.accounting;
  const factory = masterStats?.executive_and_accounting?.scientific_factory;
  const marketing = masterStats?.marketing;
  const prB2b = masterStats?.public_relations_b2b;
  const cyber = masterStats?.cybersecurity;
  const subs = masterStats?.subscriptions;

  return (
    <div dir="rtl" className="w-full max-w-7xl mx-auto space-y-5 text-right">
      {/* Unified Institutional Header */}
      <JuthoriUnifiedPageHeader
        title="الإحصائيات وسجلات الفريق"
        icon={Activity}
        tabs={[
          { id: 'master_stats', label: 'الإحصائيات الشاملة والتفصيلية' },
          { id: 'team_audit', label: 'سجل حركات الفريق' },
        ]}
        activeTabId={activeSubTab}
        onTabChange={(id) => setActiveSubTab(id as StatsAuditSubTab)}
        actions={
          activeSubTab === 'team_audit' ? (
            <button
              type="button"
              onClick={handleExportExcel}
              className="h-10 px-4 rounded-xl bg-[#2C221E] hover:bg-[#1F1815] text-[#FAF6EE] text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-xs whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#C26D4A]" />
              <span>تصدير Excel</span>
            </button>
          ) : undefined
        }
      />

      {/* =====================================================================
          TAB 1: MASTER CROSS-SECTOR STATISTICS
         ===================================================================== */}
      {activeSubTab === 'master_stats' && (
        <div className="space-y-5">
          {/* Unified Period Selector */}
          <div className="bg-[#FCF9F4] rounded-2xl border border-[#E2D5C3] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {PERIOD_PRESETS.map((preset) => {
                const active = periodPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPeriodPreset(preset.id)}
                    className={`h-9 px-3 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#2C221E] text-[#FAF6EE]'
                        : 'bg-white text-[#5C4736] border border-[#E2D5C3] hover:border-[#C26D4A]/60 hover:text-[#2C221E]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}

              <label className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl bg-white border border-[#E2D5C3] focus-within:border-[#C26D4A] text-xs text-[#5C4736]">
                <Calendar className="w-3.5 h-3.5 text-[#8A735E]" />
                <input
                  type="month"
                  aria-label="اختيار شهر الإحصائيات"
                  value={customMonth}
                  onChange={(e) => {
                    if (e.target.value) {
                      setCustomMonth(e.target.value);
                      setPeriodPreset('custom_month');
                    }
                  }}
                  className="bg-transparent focus:outline-none font-mono text-xs text-[#2C221E] cursor-pointer"
                />
              </label>
            </div>

            <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#7A634A]">
              {loadingStats && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C26D4A]" />}
              <span>النطاق:</span>
              <span dir="ltr" className="font-semibold text-[#2C221E]">
                {periodRange.start_date} → {periodRange.end_date}
              </span>
            </div>
          </div>

          {/* 6 Institutional Sector Breakdown Panels */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Sector 1: Orders, Subscriptions & Customer Support */}
            <section className="bg-[#FCF9F4] rounded-2xl border border-[#E2D5C3] p-5 space-y-3">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#E2D5C3]">
                <div className="w-9 h-9 rounded-xl bg-[#F4E6DC] border border-[#E5C9B6] text-[#C26D4A] flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#2C221E] font-display">
                  الطلبات والاشتراكات وخدمة العملاء
                </h3>
              </div>
              <div>
                <MetricRow
                  label="إجمالي طلبات العملاء المسجلة"
                  value={firestoreSnapshot.ordersTotal}
                />
                <MetricRow
                  label="الطلبات المكتملة / قيد التنفيذ"
                  value={`${formatNum(firestoreSnapshot.ordersCompleted)} / ${formatNum(
                    firestoreSnapshot.ordersPending
                  )}`}
                />
                <MetricRow
                  label="المشتركون النشطون (مدفوع Stripe)"
                  value={subs?.active_paid ?? factory?.active_subscriptions ?? 0}
                  highlight
                />
                <MetricRow
                  label="التفعيلات عبر أكواد الدعوة"
                  value={subs?.invite_code_users ?? 0}
                />
                <MetricRow
                  label="طلبات مواثيق أمين السجل"
                  value={firestoreSnapshot.charterRequestsTotal}
                />
                <MetricRow
                  label="تذاكر الدعم الفني (مفتوحة / محلولة)"
                  value={`${formatNum(firestoreSnapshot.supportOpen)} / ${formatNum(
                    firestoreSnapshot.supportResolved
                  )}`}
                />
              </div>
            </section>

            {/* Sector 2: Accounting & Finance */}
            <section className="bg-[#FCF9F4] rounded-2xl border border-[#E2D5C3] p-5 space-y-3">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#E2D5C3]">
                <div className="w-9 h-9 rounded-xl bg-[#F4E6DC] border border-[#E5C9B6] text-[#C26D4A] flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#2C221E] font-display">
                  المحاسبة والماليات
                </h3>
              </div>
              <div>
                <MetricRow
                  label="إجمالي قيود المصروفات (التراكمي)"
                  value={accounting?.total_entries_all_time ?? 0}
                />
                <MetricRow
                  label="قيود المصروفات ضمن الفترة"
                  value={accounting?.period_entries_count ?? 0}
                />
                <MetricRow
                  label="المصروفات المسددة المعادلة (USD)"
                  value={formatUsd(accounting?.normalized_paid_usd)}
                  highlight
                />
                <MetricRow
                  label="إيرادات الاشتراكات المسجلة (USD)"
                  value={formatUsd(factory?.subscription_revenue_usd)}
                />
                <MetricRow
                  label="نسبة توثيق الفواتير والمرفقات"
                  value={`${Math.round(accounting?.documented_rate_pct ?? 0)}%`}
                />
                <MetricRow
                  label="قيود غير موثقة / متأخرة السداد"
                  value={`${formatNum(accounting?.undocumented_period_count)} / ${formatNum(
                    accounting?.unpaid_overdue_count
                  )}`}
                />
              </div>
            </section>

            {/* Sector 3: Marketing & Public Relations / B2B Partnerships */}
            <section className="bg-[#FCF9F4] rounded-2xl border border-[#E2D5C3] p-5 space-y-3">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#E2D5C3]">
                <div className="w-9 h-9 rounded-xl bg-[#F4E6DC] border border-[#E5C9B6] text-[#C26D4A] flex items-center justify-center shrink-0">
                  <Megaphone className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#2C221E] font-display">
                  التسويق والعلاقات العامة والشراكات
                </h3>
              </div>
              <div>
                <MetricRow
                  label="الإنفاق التسويقي الفعلي"
                  value={formatUsd(marketing?.effective_marketing_spend_usd)}
                />
                <MetricRow
                  label="الإيرادات التسويقية المنسوبة"
                  value={formatUsd(marketing?.attributed_revenue_usd)}
                  highlight
                />
                <MetricRow
                  label="تكلفة الاستحواذ (CAC) / عائد الإنفاق (ROAS)"
                  value={`${formatUsd(marketing?.cac_usd)} · ${Number(
                    marketing?.roas_multiplier ?? 0
                  ).toFixed(2)}x`}
                />
                <MetricRow
                  label="الشركاء المؤسسيون المعتمدون"
                  value={prB2b?.inbound_partners_count ?? 0}
                />
                <MetricRow
                  label="المخطوطات الواردة من الشركاء"
                  value={prB2b?.manuscripts_ingested_total ?? 0}
                />
                <MetricRow
                  label="التراخيص المؤسسية النشطة / العائد السنوي (ARR)"
                  value={`${formatNum(prB2b?.active_b2b_licenses)} · ${formatUsd(
                    prB2b?.annual_b2b_arr_usd
                  )}`}
                />
              </div>
            </section>

            {/* Sector 4: Knowledge Center & Editorial CMS */}
            <section className="bg-[#FCF9F4] rounded-2xl border border-[#E2D5C3] p-5 space-y-3">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#E2D5C3]">
                <div className="w-9 h-9 rounded-xl bg-[#F4E6DC] border border-[#E5C9B6] text-[#C26D4A] flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#2C221E] font-display">
                  المركز المعرفي والتحرير
                </h3>
              </div>
              <div>
                <MetricRow
                  label="إجمالي المواد المعرفية"
                  value={firestoreSnapshot.articlesTotal}
                />
                <MetricRow
                  label="المواد المنشورة للجمهور"
                  value={firestoreSnapshot.articlesPublished}
                  highlight
                />
                <MetricRow
                  label="المسودات قيد التحرير والمراجعة"
                  value={firestoreSnapshot.articlesDraft}
                />
                <MetricRow
                  label="إجمالي القراءات والمشاهدات"
                  value={firestoreSnapshot.articlesViewsTotal}
                />
                <MetricRow
                  label="أعضاء الفريق الموحّد المسجلون"
                  value={staffMembers.length}
                />
                <MetricRow
                  label="نطاقات الباحثين المفعّلة على الخادم"
                  value={
                    masterStats?.research_scopes?.length ??
                    factory?.researcher_scopes?.length ??
                    0
                  }
                />
              </div>
            </section>

            {/* Sector 5: Research, Adam Prime, Library & Lake 4 */}
            <section className="bg-[#FCF9F4] rounded-2xl border border-[#E2D5C3] p-5 space-y-3">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#E2D5C3]">
                <div className="w-9 h-9 rounded-xl bg-[#F4E6DC] border border-[#E5C9B6] text-[#C26D4A] flex items-center justify-center shrink-0">
                  <Trees className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#2C221E] font-display">
                  البحوث وشجرة آدم والمكتبة ومنجم التفريغ
                </h3>
              </div>
              <div>
                <MetricRow
                  label="تذاكر البحوث (نشطة / مكتملة)"
                  value={`${formatNum(firestoreSnapshot.researchTicketsOpen)} / ${formatNum(
                    firestoreSnapshot.researchTicketsCompleted
                  )}`}
                />
                <MetricRow
                  label="مسودات التصديق السيادي (معلقة / مصدّقة)"
                  value={`${formatNum(firestoreSnapshot.adamProposalsPending)} / ${formatNum(
                    firestoreSnapshot.adamProposalsApproved
                  )}`}
                  highlight
                />
                <MetricRow
                  label="مجلدات مصنع التفريغ (المجموع / الموجهة سيادياً)"
                  value={`${formatNum(factory?.books_total)} / ${formatNum(
                    factory?.sovereign_directed_books
                  )}`}
                />
                <MetricRow
                  label="الصفحات المقشرة آلياً"
                  value={factory?.pages_scanned_total ?? 0}
                />
                <MetricRow
                  label="إجمالي الشواهد والعناقيد المستخرجة"
                  value={`${formatNum(factory?.mentions_total)} شاهد · ${formatNum(
                    factory?.clusters_total
                  )} عنقود`}
                />
                <MetricRow
                  label="عناقيد متواطئة في مصدرين+ / مرتبطة بآدم"
                  value={`${formatNum(
                    factory?.clusters_multi_source_merged
                  )} / ${formatNum(factory?.clusters_linked_to_adam)}`}
                />
              </div>
            </section>

            {/* Sector 6: Compliance & Cybersecurity */}
            <section className="bg-[#FCF9F4] rounded-2xl border border-[#E2D5C3] p-5 space-y-3">
              <div className="flex items-center gap-2.5 pb-2 border-b border-[#E2D5C3]">
                <div className="w-9 h-9 rounded-xl bg-[#F4E6DC] border border-[#E5C9B6] text-[#C26D4A] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#2C221E] font-display">
                  الإمتثال والشئون القانونية والأمن السيبراني
                </h3>
              </div>
              <div>
                <MetricRow
                  label="سجلات موافقات وتوقيعات العملاء القانونية"
                  value={firestoreSnapshot.complianceConsentsTotal}
                />
                <MetricRow
                  label="سجلات موافقات ملفات الارتباط (GDPR)"
                  value={firestoreSnapshot.cookieConsentsTotal}
                />
                <MetricRow
                  label="مرفقات عقود الفريق المحفوظة"
                  value={
                    masterStats?.compliance_files_count ??
                    factory?.compliance_uploaded_files_count ??
                    firestoreSnapshot.staffComplianceFilesTotal
                  }
                />
                <MetricRow
                  label="نسبة الالتزام بالفحص الأمني الشهري"
                  value={`${Math.round(cyber?.monthly_checklist_compliance_pct ?? 0)}%`}
                  highlight
                />
                <MetricRow
                  label="موارد الخادم (القرص / الذاكرة RAM)"
                  value={`${Math.round(
                    cyber?.server_health?.disk_used_pct ?? 0
                  )}% قرص · ${Math.round(cyber?.server_health?.ram_used_pct ?? 0)}% RAM`}
                />
                <MetricRow
                  label="النسخ الاحتياطية / عناوين IP المحجوبة"
                  value={`${formatNum(cyber?.backups_count)} نسخة · ${formatNum(
                    cyber?.blocked_ips_count
                  )} محجوب`}
                />
              </div>
            </section>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: DETAILED TEAM AUDIT TRAIL
         ===================================================================== */}
      {activeSubTab === 'team_audit' && (
        <div className="space-y-4">
          {/* Calm Single-Row Telemetry Strip */}
          <div className="bg-[#FCF9F4] rounded-2xl border border-[#E2D5C3] px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-5">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#C26D4A]" />
                <span className="text-[#5C4736]">إجمالي الحركات المسجلة:</span>
                <span className="font-mono font-bold text-[#2C221E] tabular-nums">
                  {formatNum(logCounters.total_logs)}
                </span>
              </div>
              <span aria-hidden="true" className="text-[#DFD1BE]">
                |
              </span>
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#C26D4A]" />
                <span className="text-[#5C4736]">حركات اليوم:</span>
                <span className="font-mono font-bold text-[#2C221E] tabular-nums">
                  {formatNum(logCounters.today_logs)}
                </span>
              </div>
              <span aria-hidden="true" className="text-[#DFD1BE]">
                |
              </span>
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#C26D4A]" />
                <span className="text-[#5C4736]">حركات الحذف والحرجة:</span>
                <span className="font-mono font-bold text-[#C26D4A] tabular-nums">
                  {formatNum(logCounters.critical_logs)}
                </span>
              </div>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetLogFilters}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C26D4A] hover:text-[#9A4E2F] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>مسح جميع الفلاتر</span>
              </button>
            )}
          </div>

          {/* Search & Multi-Dimensional Filters */}
          <div className="bg-[#FCF9F4] rounded-2xl border border-[#E2D5C3] p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {/* Search Box */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#8A735E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="بحث بالملخص، الاسم، البريد أو المرجع..."
                  className="w-full h-10 pr-9 pl-3 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#2C221E] placeholder:text-[#8A735E] focus:outline-none focus:border-[#C26D4A]"
                />
              </div>

              {/* Actor Filter */}
              <div className="relative">
                <Filter className="w-3.5 h-3.5 text-[#8A735E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  aria-label="تصفية حسب عضو الفريق"
                  value={actorFilter}
                  onChange={(e) => setActorFilter(e.target.value)}
                  className="w-full h-10 pr-9 pl-3 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                >
                  <option value="">جميع أعضاء الفريق</option>
                  {actorOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Action Type Filter */}
              <select
                aria-label="تصفية حسب نوع الحركة"
                value={actionTypeFilter}
                onChange={(e) => setActionTypeFilter(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
              >
                {ACTION_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value || 'all_act'} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {/* Module Filter */}
              <select
                aria-label="تصفية حسب اللوحة أو القسم"
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
              >
                {MODULE_OPTIONS.map((opt) => (
                  <option key={opt.value || 'all_mod'} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Severity Filter */}
              <select
                aria-label="تصفية حسب مستوى الأهمية"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
              >
                {SEVERITY_OPTIONS.map((opt) => (
                  <option key={opt.value || 'all_sev'} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {/* Start Date */}
              <label className="flex items-center gap-2 h-10 px-3 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#5C4736]">
                <span className="shrink-0">من:</span>
                <input
                  type="date"
                  value={startDateFilter}
                  onChange={(e) => setStartDateFilter(e.target.value)}
                  className="flex-1 bg-transparent text-[#2C221E] font-mono text-xs focus:outline-none"
                />
              </label>

              {/* End Date */}
              <label className="flex items-center gap-2 h-10 px-3 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#5C4736]">
                <span className="shrink-0">إلى:</span>
                <input
                  type="date"
                  value={endDateFilter}
                  onChange={(e) => setEndDateFilter(e.target.value)}
                  className="flex-1 bg-transparent text-[#2C221E] font-mono text-xs focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* Audit Logs Table */}
          <div className="bg-white rounded-2xl border border-[#E2D5C3] overflow-hidden shadow-2xs">
            {logsError && (
              <div className="px-4 py-3 bg-[#F4E6DC] border-b border-[#E5C9B6] text-xs font-semibold text-[#8E352B]">
                {logsError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#FAF6EE] border-b border-[#E2D5C3] text-[11px] font-bold text-[#5C4736]">
                    <th className="py-3 px-4 whitespace-nowrap">الوقت والتاريخ</th>
                    <th className="py-3 px-4 whitespace-nowrap">عضو الفريق والدور</th>
                    <th className="py-3 px-4 whitespace-nowrap">نوع الحركة</th>
                    <th className="py-3 px-4 whitespace-nowrap">اللوحة / القسم</th>
                    <th className="py-3 px-4">ملخص العملية والمرجع</th>
                    <th className="py-3 px-4 whitespace-nowrap">عنوان IP</th>
                    <th className="py-3 px-4 whitespace-nowrap text-center">التفاصيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE6D8] text-xs">
                  {loadingLogs ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[#7A634A]">
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-[#C26D4A]" />
                          <span>جارٍ تحميل سجل حركات الفريق...</span>
                        </span>
                      </td>
                    </tr>
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[#7A634A]">
                        لا توجد حركات مطابقة لمعايير التصفية الحالية.
                      </td>
                    </tr>
                  ) : (
                    logs.map((entry) => {
                      const actionMeta = getActionMeta(entry.action_type, entry.severity);
                      const isExpanded = expandedLogId === entry.id;
                      const hasDetails =
                        entry.details &&
                        (typeof entry.details === 'string'
                          ? entry.details.trim().length > 0
                          : Object.keys(entry.details).length > 0);
                      const isDeleteOrCritical =
                        entry.action_type === 'DELETE' || entry.severity === 'CRITICAL';

                      return (
                        <React.Fragment key={entry.id}>
                          <tr
                            className={`transition-colors ${
                              isDeleteOrCritical
                                ? 'bg-[#FDF6F2] hover:bg-[#F9EAE2]'
                                : 'hover:bg-[#FCF9F4]'
                            }`}
                          >
                            <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-[#5C4736] tabular-nums">
                              {formatDateTimeAr(entry.created_at_utc)}
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-bold text-[#2C221E]">
                                {entry.actor_name || 'النظام'}
                              </div>
                              <div className="text-[11px] text-[#C26D4A] font-semibold">
                                {entry.actor_role ? normalizeRole(entry.actor_role) : 'آلي'}
                              </div>
                              {entry.actor_email && (
                                <div
                                  dir="ltr"
                                  className="text-[10px] font-mono text-[#7A634A] text-right"
                                >
                                  {entry.actor_email}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold ${actionMeta.className}`}
                              >
                                {actionMeta.label}
                              </span>
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap font-semibold text-[#2C221E]">
                              {getModuleLabelAr(entry.module_key, entry.module_label_ar)}
                            </td>

                            <td className="py-3 px-4 min-w-[260px]">
                              <div className="font-semibold text-[#2C221E] leading-relaxed">
                                {entry.summary_ar || '—'}
                              </div>
                              {entry.target_ref && (
                                <div
                                  dir="ltr"
                                  className="text-[10.5px] font-mono text-[#7A634A] mt-0.5 text-right"
                                >
                                  Ref: {entry.target_ref}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-[#5C4736]">
                              <span className="inline-flex items-center gap-1" dir="ltr">
                                <Globe className="w-3 h-3 text-[#8A735E]" />
                                {entry.ip_address || '—'}
                              </span>
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap text-center">
                              {hasDetails || entry.http_path ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedLogId(isExpanded ? null : entry.id)
                                  }
                                  className="h-8 px-2.5 rounded-lg bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#E2D5C3] text-[#2C221E] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <span>{isExpanded ? 'إخفاء' : 'معاينة'}</span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              ) : (
                                <span className="text-[#A89782]">—</span>
                              )}
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="bg-[#FAF6EE]/80">
                              <td colSpan={7} className="px-5 py-3.5">
                                <div className="rounded-xl bg-white border border-[#E2D5C3] p-3.5 space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#5C4736]">
                                    <span>تفاصيل السجل والبيانات المتأثرة</span>
                                    {entry.http_path && (
                                      <span dir="ltr" className="font-mono text-[#7A634A]">
                                        {entry.http_method || 'API'} {entry.http_path}
                                      </span>
                                    )}
                                  </div>
                                  <pre
                                    dir="ltr"
                                    className="text-[11px] font-mono text-[#2C221E] bg-[#FAF6EE] rounded-lg p-3 overflow-x-auto max-h-56 text-left"
                                  >
                                    {typeof entry.details === 'string'
                                      ? entry.details
                                      : JSON.stringify(entry.details ?? {}, null, 2)}
                                  </pre>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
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
