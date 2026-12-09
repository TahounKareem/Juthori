/**
 * Executive BI & Score/Tier Governance Service
 * Connects live Firebase Firestore telemetry with official German HTTPS backend
 * endpoints (`/api/v1/juthori/executive/...`) for monthly team performance scoring,
 * sovereign penalty waivers, payroll decisions, and accounting ledger posting.
 */

import {
  JUTHORI_EXECUTIVE_EXPORT_SCORECARD_XLSX_URL,
  JUTHORI_EXECUTIVE_LOG_EVENT_URL,
  JUTHORI_EXECUTIVE_OVERVIEW_URL,
  JUTHORI_EXECUTIVE_POST_DECISION_TO_ACCOUNTING_URL,
  JUTHORI_EXECUTIVE_SAVE_DECISION_URL,
  JUTHORI_EXECUTIVE_WAIVE_PENALTY_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';
import { ACCOUNTING_SYNC_EVENT } from './accountingService';
import type { AdamStagingProposalRecord } from './adamSovereignFirewallService';
import type {
  CharterRequestRecord,
  CustomerOrderRecord,
  KnowledgeArticleRecord,
  ResearchTicketData,
  SupportTicketRecord,
  TeamMemberRecord,
} from './firestoreService';
import type {
  CybersecurityOverviewData,
  MarketingOverviewData,
  PartnershipsOverviewData,
} from './enterpriseExpansionService';
import type { Lake4FactoryStats } from './lake4HarvestService';
import {
  MemberDisciplineHeatmap,
  createEmptyMemberHeatmap,
  lookupHeatmapForMember,
} from './telemetryChecklistService';
import {
  AccountingActorActivity,
  ComputedRoleKpiItem,
  DEFAULT_ROLE_KPI_PROFILES,
  ExecutiveComplianceSnapshot,
  RoleKpiMetricSchemaItem,
  RoleKpiPresetItem,
  RoleKpiProfileDefinition,
  RoleKpiProfileKey,
  SavedRoleMetricEntry,
  buildRoleMetricsSummary,
  computeMemberRoleKpis,
  formatKpiValueDisplay,
  loadLocalSavedRoleMetrics,
  lookupSavedRoleMetricsForMember,
  normalizeRoleKpiProfiles,
  normalizeSavedRoleMetrics,
  resolveMemberRoleKpiProfile,
  sanitizeSafeHttpUrl,
  saveExecutiveRoleMetrics,
} from './executiveRoleKpiEngine';

export type {
  AccountingActorActivity,
  ComputedRoleKpiItem,
  ExecutiveComplianceSnapshot,
  RoleKpiMetricSchemaItem,
  RoleKpiPresetItem,
  RoleKpiProfileDefinition,
  RoleKpiProfileKey,
  SavedRoleMetricEntry,
};
export {
  DEFAULT_ROLE_KPI_PROFILES,
  buildRoleMetricsSummary,
  formatKpiValueDisplay,
  loadLocalSavedRoleMetrics,
  resolveMemberRoleKpiProfile,
  sanitizeSafeHttpUrl,
  saveExecutiveRoleMetrics,
};

// =============================================================================
// PERIOD & DATE HELPERS
// =============================================================================
export type ExecutivePeriodPreset =
  | 'current_month'
  | 'last_month'
  | 'this_week'
  | 'today'
  | 'custom_month';

export interface ExecutivePeriodRange {
  preset: ExecutivePeriodPreset;
  period_month: string; // YYYY-MM
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  labelAr: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatIsoDateLocal(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function getCurrentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
}

export function computeExecutivePeriodRange(
  preset: ExecutivePeriodPreset,
  customMonth?: string
): ExecutivePeriodRange {
  const now = new Date();
  const todayIso = formatIsoDateLocal(now);

  if (preset === 'today') {
    const ym = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
    return {
      preset,
      period_month: ym,
      start_date: todayIso,
      end_date: todayIso,
      labelAr: 'اليوم',
    };
  }

  if (preset === 'this_week') {
    const start = new Date(now);
    const day = start.getDay(); // 0=Sun..6=Sat; align week start to Saturday/Sunday gracefully
    const diffToWeekStart = day === 6 ? 0 : day + 1;
    start.setDate(start.getDate() - diffToWeekStart);
    const ym = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
    return {
      preset,
      period_month: ym,
      start_date: formatIsoDateLocal(start),
      end_date: todayIso,
      labelAr: 'هذا الأسبوع',
    };
  }

  if (preset === 'last_month') {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const last = new Date(now.getFullYear(), now.getMonth(), 0);
    const ym = `${first.getFullYear()}-${pad2(first.getMonth() + 1)}`;
    return {
      preset,
      period_month: ym,
      start_date: formatIsoDateLocal(first),
      end_date: formatIsoDateLocal(last),
      labelAr: 'الشهر الماضي',
    };
  }

  if (preset === 'custom_month' && customMonth && /^\d{4}-\d{2}$/.test(customMonth)) {
    const [yStr, mStr] = customMonth.split('-');
    const y = Number(yStr);
    const m = Number(mStr);
    const first = new Date(y, m - 1, 1);
    const last = new Date(y, m, 0);
    return {
      preset,
      period_month: customMonth,
      start_date: formatIsoDateLocal(first),
      end_date: formatIsoDateLocal(last),
      labelAr: `دورة ${customMonth}`,
    };
  }

  // Default: current_month (payroll cycle)
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const ym = `${first.getFullYear()}-${pad2(first.getMonth() + 1)}`;
  return {
    preset: 'current_month',
    period_month: ym,
    start_date: formatIsoDateLocal(first),
    end_date: formatIsoDateLocal(last),
    labelAr: 'الشهر الحالي (دورة الرواتب)',
  };
}

// =============================================================================
// TYPES — EXECUTIVE BI OVERVIEW, AUDIT EVENTS & PAYROLL GOVERNANCE
// =============================================================================
export type PerformanceTier = 'S' | 'A' | 'B' | 'C' | 'D';
export type ExecutiveDecisionType = 'BONUS' | 'STANDARD' | 'DEDUCTION';
export type ExecutiveCurrency = 'EUR' | 'USD' | 'GBP' | 'EGP';
export type ExecutivePaymentStatus = 'UNPAID' | 'PAID';

export interface ExecutiveTierMeta {
  tier: PerformanceTier;
  titleAr: string;
  recommendationAr: string;
  badgeClass: string;
  barClass: string;
}

export function getTierMeta(tier: PerformanceTier): ExecutiveTierMeta {
  switch (tier) {
    case 'S':
      return {
        tier: 'S',
        titleAr: 'نخبوي',
        recommendationAr: 'توصية بمكافأة تميّز عليا',
        badgeClass: 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E]',
        barClass: 'bg-[#2C221E]',
      };
    case 'A':
      return {
        tier: 'A',
        titleAr: 'متميز',
        recommendationAr: 'توصية بمكافأة أداء',
        badgeClass: 'bg-[#FAF0E8] text-[#A85332] border-[#C26D4A]/45',
        barClass: 'bg-[#C26D4A]',
      };
    case 'B':
      return {
        tier: 'B',
        titleAr: 'ملتزم',
        recommendationAr: 'الأجر القياسي',
        badgeClass: 'bg-[#F7F1E7] text-[#5C4736] border-[#D8C7B2]',
        barClass: 'bg-[#8B6B4A]',
      };
    case 'C':
      return {
        tier: 'C',
        titleAr: 'تنبيه أداء',
        recommendationAr: 'مراجعة / توصية بخصم جزئي',
        badgeClass: 'bg-[#FDF3E7] text-[#A65A2A] border-[#C26D4A]/45',
        barClass: 'bg-[#C26D4A]',
      };
    case 'D':
    default:
      return {
        tier: 'D',
        titleAr: 'مخالفة جوهرية',
        recommendationAr: 'توصية بخصم إداري',
        badgeClass: 'bg-[#FCEEEB] text-[#8E352B] border-[#B65347]/45',
        barClass: 'bg-[#8E352B]',
      };
  }
}

export function resolveTierFromScore(score: number): PerformanceTier {
  if (score >= 92) return 'S';
  if (score >= 80) return 'A';
  if (score >= 65) return 'B';
  if (score >= 50) return 'C';
  return 'D';
}

export interface ExecutiveAuditEvent {
  event_id: string;
  member_id: string;
  member_name: string;
  member_email: string;
  period_month: string;
  event_type: string;
  points_delta: number;
  reference_code: string;
  reason: string;
  is_waived: boolean;
  waived_by?: string;
  waived_at?: string;
  waive_reason?: string;
  created_by?: string;
  created_at?: string;
}

export interface ExecutivePayrollDecision {
  decision_id?: string;
  member_id: string;
  member_name: string;
  member_email: string;
  member_role: string;
  period_month: string;
  score: number;
  tier: PerformanceTier;
  decision_type: ExecutiveDecisionType;
  base_salary: number;
  adjustment_amount: number;
  net_payout: number;
  currency: ExecutiveCurrency;
  payment_status: ExecutivePaymentStatus;
  gm_note: string;
  accounting_entry_id?: string | null;
  posted_to_accounting: boolean;
  posted_at?: string | null;
  updated_at?: string | null;
  updated_by?: string | null;
  role_profile_key?: RoleKpiProfileKey;
  role_metrics_summary?: string;
}

export interface ExecutiveResearcherScopeItem {
  researcher_id: string;
  researcher_name: string;
  email?: string;
  role?: string;
  status?: string;
  all_geo: boolean;
  geo_countries: string[];
  all_mm: boolean;
  mm_codes: string[];
  tickets_count?: number;
  clusters_count?: number;
}

export interface ExecutiveScientificFactory {
  adam_nodes_total: number;
  central_library_sources_total: number;
  books_total: number;
  pages_scanned_total: number;
  sovereign_directed_books: number;
  clusters_total: number;
  clusters_novel: number;
  clusters_linked_to_adam: number;
  clusters_multi_source_merged: number;
  clusters_reviewed_count: number;
  mentions_total: number;
  avg_cluster_confidence: number;
  pending_sovereign_proposals: number;
  active_subscriptions: number;
  subscription_revenue_usd: number;
  compliance_uploaded_files_count: number;
  researcher_scopes: ExecutiveResearcherScopeItem[];
}

export interface ExecutiveCategorySpendItem {
  category: string;
  amount_usd: number;
  count: number;
  share_pct: number;
}

export interface ExecutiveVendorSpendItem {
  vendor: string;
  amount_usd: number;
  count: number;
  currency?: string;
}

export interface ExecutiveHrPayrollEntry {
  id: string;
  description: string;
  receiver_vendor: string;
  paid: number;
  unpaid: number;
  currency: string;
  date_of_invoice: string;
  payment_date: string;
  notes: string;
}

export interface ExecutiveAccountingSnapshot {
  normalized_paid_usd: number;
  spend_delta_pct: number | null;
  documented_rate_pct: number;
  full_cycle_docs_pct: number;
  undocumented_period_count: number;
  unpaid_overdue_count: number;
  unpaid_invoices_count: number;
  period_entries_count: number;
  total_entries_count: number;
  paid_by_currency: Record<string, number>;
  unpaid_by_currency: Record<string, number>;
  refunded_by_currency: Record<string, number>;
  subscription_revenue_usd: number;
  by_category: ExecutiveCategorySpendItem[];
  top_vendors: ExecutiveVendorSpendItem[];
  hr_payroll_entries: ExecutiveHrPayrollEntry[];
  by_actor: Record<string, AccountingActorActivity>;
}

export interface ExecutiveOverviewData {
  ok: boolean;
  connected: boolean;
  period_month: string;
  start_date: string;
  end_date: string;
  scientific_factory: ExecutiveScientificFactory;
  accounting: ExecutiveAccountingSnapshot;
  audit_events: ExecutiveAuditEvent[];
  payroll_decisions: ExecutivePayrollDecision[];
  role_kpi_profiles: Record<RoleKpiProfileKey, RoleKpiProfileDefinition>;
  saved_role_metrics: Record<string, SavedRoleMetricEntry>;
  error?: string;
}

// =============================================================================
// DEFENSIVE NORMALIZERS
// =============================================================================
function toNum(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const cleaned = v.replace(/,/g, '').replace(/[^\d.-]/g, '').trim();
    if (!cleaned) return fallback;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function toNullableNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = toNum(v, Number.NaN);
  return Number.isFinite(n) ? n : null;
}

function toStr(v: unknown, fallback = ''): string {
  return v == null ? fallback : String(v).trim();
}

function toCurrencyRecord(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, val] of Object.entries(raw as Record<string, unknown>)) {
    const key = k.trim().toUpperCase();
    if (!key) continue;
    const amount = toNum(val, 0);
    if (amount !== 0) out[key] = amount;
  }
  return out;
}

function normalizeAuditEvent(raw: Record<string, unknown>): ExecutiveAuditEvent {
  const rawDelta = toNum(
    raw.points_delta ?? raw.points ?? raw.delta ?? raw.score_delta,
    0
  );
  const rawType = toStr(raw.event_type ?? raw.type ?? raw.kind, 'ADMIN_NOTE').toUpperCase();
  let normalizedDelta = rawDelta;
  if (
    rawDelta > 0 &&
    (rawType.includes('PENALTY') ||
      rawType.includes('DEDUCT') ||
      rawType.includes('BREACH') ||
      rawType.includes('REJECT') ||
      rawType.includes('VIOLATION'))
  ) {
    normalizedDelta = -Math.abs(rawDelta);
  }

  return {
    event_id: toStr(raw.event_id ?? raw.id ?? raw._id, `ev_${Math.random().toString(36).slice(2, 9)}`),
    member_id: toStr(raw.member_id ?? raw.staff_id ?? raw.researcher_id),
    member_name: toStr(raw.member_name ?? raw.staff_name ?? raw.researcher_name),
    member_email: toStr(raw.member_email ?? raw.staff_email ?? raw.email).toLowerCase(),
    period_month: toStr(raw.period_month ?? raw.month),
    event_type: rawType,
    points_delta: normalizedDelta,
    reference_code: toStr(raw.reference_code ?? raw.ref_code ?? raw.ticket_id),
    reason: toStr(raw.reason ?? raw.note ?? raw.description),
    is_waived: Boolean(raw.is_waived ?? raw.waived ?? false),
    waived_by: toStr(raw.waived_by) || undefined,
    waived_at: toStr(raw.waived_at) || undefined,
    waive_reason: toStr(raw.waive_reason) || undefined,
    created_by: toStr(raw.created_by ?? raw.actor_name) || undefined,
    created_at: toStr(raw.created_at ?? raw.timestamp) || undefined,
  };
}

function normalizePayrollDecision(
  raw: Record<string, unknown>
): ExecutivePayrollDecision {
  const decisionRaw = toStr(
    raw.decision_type ?? raw.decision ?? 'STANDARD'
  ).toUpperCase();
  const decision_type: ExecutiveDecisionType =
    decisionRaw === 'BONUS'
      ? 'BONUS'
      : decisionRaw === 'DEDUCTION'
      ? 'DEDUCTION'
      : 'STANDARD';

  const currRaw = toStr(raw.currency, 'USD').toUpperCase();
  const currency: ExecutiveCurrency =
    currRaw === 'EUR' || currRaw === 'GBP' || currRaw === 'EGP' || currRaw === 'USD'
      ? (currRaw as ExecutiveCurrency)
      : 'USD';

  const payRaw = toStr(raw.payment_status ?? raw.status, 'UNPAID').toUpperCase();
  const payment_status: ExecutivePaymentStatus =
    payRaw === 'PAID' ? 'PAID' : 'UNPAID';

  const score = Math.max(0, Math.min(100, Math.round(toNum(raw.score, 75))));
  const rawTier = toStr(raw.tier).toUpperCase();
  const tier: PerformanceTier =
    rawTier === 'S' || rawTier === 'A' || rawTier === 'B' || rawTier === 'C' || rawTier === 'D'
      ? (rawTier as PerformanceTier)
      : resolveTierFromScore(score);

  const base_salary = Math.max(0, toNum(raw.base_salary, 0));
  const adjustment_amount = Math.max(
    0,
    toNum(raw.adjustment_amount ?? raw.bonus_or_deduction_amount ?? raw.amount, 0)
  );
  const computedNet =
    decision_type === 'BONUS'
      ? base_salary + adjustment_amount
      : decision_type === 'DEDUCTION'
      ? Math.max(0, base_salary - adjustment_amount)
      : base_salary;
  const net_payout =
    raw.net_payout !== undefined && raw.net_payout !== null
      ? toNum(raw.net_payout, computedNet)
      : computedNet;

  const accountingEntryId = toStr(
    raw.accounting_entry_id ?? raw.entry_id
  ) || null;

  return {
    decision_id: toStr(raw.decision_id ?? raw.id) || undefined,
    member_id: toStr(raw.member_id ?? raw.staff_id),
    member_name: toStr(raw.member_name ?? raw.staff_name),
    member_email: toStr(raw.member_email ?? raw.staff_email ?? raw.email).toLowerCase(),
    member_role: toStr(raw.member_role ?? raw.role),
    period_month: toStr(raw.period_month ?? raw.month),
    score,
    tier,
    decision_type,
    base_salary,
    adjustment_amount,
    net_payout,
    currency,
    payment_status,
    gm_note: toStr(raw.gm_note ?? raw.notes ?? raw.note),
    accounting_entry_id: accountingEntryId,
    posted_to_accounting: Boolean(
      raw.posted_to_accounting ?? Boolean(accountingEntryId)
    ),
    posted_at: toStr(raw.posted_at) || null,
    updated_at: toStr(raw.updated_at) || null,
    updated_by: toStr(raw.updated_by) || null,
    role_profile_key: (toStr(raw.role_profile_key) || undefined) as
      | RoleKpiProfileKey
      | undefined,
    role_metrics_summary: toStr(raw.role_metrics_summary) || undefined,
  };
}

export function createEmptyExecutiveOverview(
  period: ExecutivePeriodRange
): ExecutiveOverviewData {
  return {
    ok: false,
    connected: false,
    period_month: period.period_month,
    start_date: period.start_date,
    end_date: period.end_date,
    scientific_factory: {
      adam_nodes_total: 474949,
      central_library_sources_total: 22960,
      books_total: 7845,
      pages_scanned_total: 0,
      sovereign_directed_books: 0,
      clusters_total: 743,
      clusters_novel: 0,
      clusters_linked_to_adam: 0,
      clusters_multi_source_merged: 0,
      clusters_reviewed_count: 0,
      mentions_total: 923,
      avg_cluster_confidence: 0,
      pending_sovereign_proposals: 0,
      active_subscriptions: 0,
      subscription_revenue_usd: 0,
      compliance_uploaded_files_count: 0,
      researcher_scopes: [],
    },
    accounting: {
      normalized_paid_usd: 0,
      spend_delta_pct: null,
      documented_rate_pct: 0,
      full_cycle_docs_pct: 0,
      undocumented_period_count: 0,
      unpaid_overdue_count: 0,
      unpaid_invoices_count: 0,
      period_entries_count: 0,
      total_entries_count: 0,
      paid_by_currency: {},
      unpaid_by_currency: {},
      refunded_by_currency: {},
      subscription_revenue_usd: 0,
      by_category: [],
      top_vendors: [],
      hr_payroll_entries: [],
      by_actor: {},
    },
    audit_events: [],
    payroll_decisions: [],
    role_kpi_profiles: { ...DEFAULT_ROLE_KPI_PROFILES },
    saved_role_metrics: {},
  };
}

// =============================================================================
// API CALLS (`/api/v1/juthori/executive/...`)
// =============================================================================
export async function fetchExecutiveOverview(
  period: ExecutivePeriodRange
): Promise<ExecutiveOverviewData> {
  const empty = createEmptyExecutiveOverview(period);
  const params = new URLSearchParams();
  params.set('period_month', period.period_month);
  params.set('start_date', period.start_date);
  params.set('end_date', period.end_date);
  params.set('t', String(Date.now()));

  const url = `${JUTHORI_EXECUTIVE_OVERVIEW_URL}?${params.toString()}`;

  try {
    const resp = await fetchJuthoriWithTimeout(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      timeoutMs: 15000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ...empty,
        ok: false,
        connected: false,
        error:
          toStr(parsed.data?.detail ?? parsed.data?.error) ||
          parsed.error ||
          'تعذر تحميل نظرة التحليلات العليا من الخادم.',
      };
    }

    const d = parsed.data;
    const rawSci =
      (d.scientific_factory as Record<string, unknown> | undefined) || {};
    const rawAcc =
      (d.accounting as Record<string, unknown> | undefined) || {};

    // Normalize researcher_scopes
    const rawScopes = Array.isArray(rawSci.researcher_scopes)
      ? rawSci.researcher_scopes
      : [];
    const researcher_scopes: ExecutiveResearcherScopeItem[] = rawScopes
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((s, idx) => ({
        researcher_id: toStr(s.researcher_id ?? s.id ?? `scope_${idx}`),
        researcher_name: toStr(s.researcher_name ?? s.name ?? 'باحث'),
        email: toStr(s.email) || undefined,
        role: toStr(s.role) || undefined,
        status: toStr(s.status) || undefined,
        all_geo: Boolean(s.all_geo),
        geo_countries: Array.isArray(s.geo_countries)
          ? s.geo_countries.map((c) => toStr(c)).filter(Boolean)
          : [],
        all_mm: Boolean(s.all_mm),
        mm_codes: Array.isArray(s.mm_codes)
          ? s.mm_codes.map((c) => toStr(c)).filter(Boolean)
          : [],
        tickets_count: s.tickets_count != null ? toNum(s.tickets_count) : undefined,
        clusters_count: s.clusters_count != null ? toNum(s.clusters_count) : undefined,
      }));

    // Normalize scientific_factory
    const rawConf = toNum(
      rawSci.avg_cluster_confidence ?? rawSci.avg_confidence_pct,
      0
    );
    const avgClusterConfidencePct =
      rawConf > 0 && rawConf <= 1 ? Math.round(rawConf * 100) : Math.round(rawConf);

    const scientific_factory: ExecutiveScientificFactory = {
      adam_nodes_total: toNum(
        rawSci.adam_nodes_total ?? rawSci.adam_tree_nodes_total,
        474949
      ),
      central_library_sources_total: toNum(
        rawSci.central_library_sources_total ?? rawSci.sources_total,
        22960
      ),
      books_total: toNum(rawSci.books_total ?? rawSci.queued_books_total, 7845),
      pages_scanned_total: toNum(
        rawSci.pages_scanned_total ?? rawSci.total_pages_peeled,
        0
      ),
      sovereign_directed_books: toNum(
        rawSci.sovereign_directed_books ?? rawSci.directed_books_count,
        0
      ),
      clusters_total: toNum(
        rawSci.clusters_total ?? rawSci.total_clustered_families,
        743
      ),
      clusters_novel: toNum(
        rawSci.clusters_novel ?? rawSci.novel_clusters_count,
        0
      ),
      clusters_linked_to_adam: toNum(
        rawSci.clusters_linked_to_adam ?? rawSci.adam_linkable_clusters,
        0
      ),
      clusters_multi_source_merged: toNum(
        rawSci.clusters_multi_source_merged ?? rawSci.multi_source_corroborated_clusters,
        0
      ),
      clusters_reviewed_count: toNum(
        rawSci.clusters_reviewed_count ?? rawSci.clusters_total,
        0
      ),
      mentions_total: toNum(
        rawSci.mentions_total ?? rawSci.total_raw_mentions,
        923
      ),
      avg_cluster_confidence: avgClusterConfidencePct,
      pending_sovereign_proposals: toNum(
        rawSci.pending_sovereign_proposals ?? rawSci.pending_sovereign_count,
        0
      ),
      active_subscriptions: toNum(rawSci.active_subscriptions, 0),
      subscription_revenue_usd: toNum(rawSci.subscription_revenue_usd, 0),
      compliance_uploaded_files_count: toNum(
        rawSci.compliance_uploaded_files_count,
        0
      ),
      researcher_scopes,
    };

    // Normalize accounting
    const rawCategories = Array.isArray(rawAcc.by_category)
      ? rawAcc.by_category
      : [];
    const totalCatUsd = rawCategories.reduce((sum, item) => {
      if (!item || typeof item !== 'object') return sum;
      const obj = item as Record<string, unknown>;
      return sum + toNum(obj.amount_usd ?? obj.total_usd ?? obj.amount ?? obj.paid, 0);
    }, 0);

    const by_category: ExecutiveCategorySpendItem[] = rawCategories
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((item) => {
        const amt = toNum(item.amount_usd ?? item.total_usd ?? item.amount ?? item.paid, 0);
        const share =
          item.share_pct != null
            ? toNum(item.share_pct, 0)
            : totalCatUsd > 0
            ? Math.round((amt / totalCatUsd) * 100)
            : 0;
        return {
          category: toStr(item.category ?? item.main_category ?? item.name, 'غير مصنف'),
          amount_usd: amt,
          count: toNum(item.count, 0),
          share_pct: share,
        };
      })
      .sort((a, b) => b.amount_usd - a.amount_usd);

    const rawVendors = Array.isArray(rawAcc.top_vendors) ? rawAcc.top_vendors : [];
    const top_vendors: ExecutiveVendorSpendItem[] = rawVendors
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((item) => ({
        vendor: toStr(item.vendor ?? item.receiver_vendor ?? item.name, 'مورد غير محدد'),
        amount_usd: toNum(item.amount_usd ?? item.total_usd ?? item.amount ?? item.paid, 0),
        count: toNum(item.count, 0),
        currency: toStr(item.currency) || undefined,
      }))
      .sort((a, b) => b.amount_usd - a.amount_usd);

    const rawHr = Array.isArray(rawAcc.hr_payroll_entries)
      ? rawAcc.hr_payroll_entries
      : [];
    const hr_payroll_entries: ExecutiveHrPayrollEntry[] = rawHr
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((item, idx) => ({
        id: toStr(item.id ?? item.entry_id, `hr_${idx}`),
        description: toStr(item.description, 'راتب / مكافأة'),
        receiver_vendor: toStr(item.receiver_vendor ?? item.vendor ?? item.employee_name, '—'),
        paid: toNum(item.paid, 0),
        unpaid: toNum(item.unpaid, 0),
        currency: toStr(item.currency, 'USD').toUpperCase(),
        date_of_invoice: toStr(item.date_of_invoice ?? item.entry_date),
        payment_date: toStr(item.payment_date),
        notes: toStr(item.notes),
      }));

    // Parse accounting.by_actor safely
    const by_actor: Record<string, AccountingActorActivity> = {};
    if (
      rawAcc.by_actor &&
      typeof rawAcc.by_actor === 'object' &&
      !Array.isArray(rawAcc.by_actor)
    ) {
      for (const [actorKey, val] of Object.entries(
        rawAcc.by_actor as Record<string, unknown>
      )) {
        if (!val || typeof val !== 'object') continue;
        const aObj = val as Record<string, unknown>;
        by_actor[actorKey] = {
          entries_logged: toNum(aObj.entries_logged ?? aObj.count, 0),
          documented: toNum(aObj.documented, 0),
          undocumented: toNum(aObj.undocumented, 0),
        };
      }
    }

    const accounting: ExecutiveAccountingSnapshot = {
      normalized_paid_usd: toNum(
        rawAcc.normalized_paid_usd ?? rawAcc.total_paid_usd,
        0
      ),
      spend_delta_pct: toNullableNum(rawAcc.spend_delta_pct),
      documented_rate_pct: Math.round(
        toNum(rawAcc.documented_rate_pct ?? rawAcc.documented_percent, 0)
      ),
      full_cycle_docs_pct: Math.round(
        toNum(rawAcc.full_cycle_docs_pct, 0)
      ),
      undocumented_period_count: toNum(rawAcc.undocumented_period_count, 0),
      unpaid_overdue_count: toNum(
        rawAcc.unpaid_overdue_count ?? rawAcc.unpaid_invoices_count,
        0
      ),
      unpaid_invoices_count: toNum(
        rawAcc.unpaid_invoices_count ??
          rawAcc.unpaid_overdue_count ??
          rawAcc.unpaid_count,
        0
      ),
      period_entries_count: toNum(
        rawAcc.period_entries_count ?? rawAcc.total_entries_count,
        0
      ),
      total_entries_count: toNum(
        rawAcc.total_entries_all_time ??
          rawAcc.total_entries_count ??
          rawAcc.total_count,
        0
      ),
      paid_by_currency: toCurrencyRecord(rawAcc.paid_by_currency),
      unpaid_by_currency: toCurrencyRecord(rawAcc.unpaid_by_currency),
      refunded_by_currency: toCurrencyRecord(rawAcc.refunded_by_currency),
      subscription_revenue_usd: toNum(
        rawAcc.subscription_revenue_usd ??
          rawAcc.revenues_usd ??
          rawSci.subscription_revenue_usd,
        0
      ),
      by_category,
      top_vendors,
      hr_payroll_entries,
      by_actor,
    };

    const rawAuditEvents = Array.isArray(d.audit_events) ? d.audit_events : [];
    const audit_events = rawAuditEvents
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map(normalizeAuditEvent);

    const rawDecisions = Array.isArray(d.payroll_decisions)
      ? d.payroll_decisions
      : [];
    const payroll_decisions = rawDecisions
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map(normalizePayrollDecision);

    const role_kpi_profiles = normalizeRoleKpiProfiles(d.role_kpi_profiles);
    const saved_role_metrics = normalizeSavedRoleMetrics(d.saved_role_metrics);

    return {
      ok: true,
      connected: true,
      period_month: toStr(
        (d.window as Record<string, unknown> | undefined)?.period_month ??
          d.period_month,
        period.period_month
      ),
      start_date: toStr(
        (d.window as Record<string, unknown> | undefined)?.start_date ??
          d.start_date,
        period.start_date
      ),
      end_date: toStr(
        (d.window as Record<string, unknown> | undefined)?.end_date ?? d.end_date,
        period.end_date
      ),
      scientific_factory,
      accounting,
      audit_events,
      payroll_decisions,
      role_kpi_profiles,
      saved_role_metrics,
    };
  } catch (err) {
    return {
      ...empty,
      ok: false,
      connected: false,
      error:
        err instanceof Error
          ? err.message
          : 'تعذر الاتصال بخادم التحليلات العليا.',
    };
  }
}

export async function exportExecutiveScorecardXlsx(
  periodMonth: string
): Promise<{ ok: boolean; error?: string }> {
  const now = new Date();
  const dd = pad2(now.getDate());
  const mm = pad2(now.getMonth() + 1);
  const yy = String(now.getFullYear()).slice(-2);
  const exportFileName = `GeneaLab_Executive_Scorecard_${dd}_${mm}_${yy}.xlsx`;

  const params = new URLSearchParams();
  if (periodMonth) params.set('period_month', periodMonth);
  params.set('t', String(Date.now()));
  const exportUrl = `${JUTHORI_EXECUTIVE_EXPORT_SCORECARD_XLSX_URL}?${params.toString()}`;

  try {
    const resp = await fetch(exportUrl, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!resp.ok) {
      return {
        ok: false,
        error: `تعذر تصدير كشف التقييم من الخادم (HTTP ${resp.status}).`,
      };
    }
    const blob = await resp.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = exportFileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return { ok: true };
  } catch {
    // Graceful direct download fallback if CORS blob read is blocked
    const a = document.createElement('a');
    a.href = exportUrl;
    a.download = exportFileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return { ok: true };
  }
}

export async function logExecutiveAuditEvent(payload: {
  member_id: string;
  member_name: string;
  member_email: string;
  period_month: string;
  event_type: 'BONUS' | 'PENALTY';
  points_delta: number;
  reference_code?: string;
  reason: string;
  actor_name: string;
  actor_email: string;
  actor_role: string;
}): Promise<{ ok: boolean; event?: ExecutiveAuditEvent; error?: string }> {
  try {
    const signedDelta =
      payload.event_type === 'PENALTY'
        ? -Math.abs(payload.points_delta)
        : Math.abs(payload.points_delta);

    const resp = await fetchJuthoriWithTimeout(JUTHORI_EXECUTIVE_LOG_EVENT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        member_id: payload.member_id,
        staff_id: payload.member_id,
        member_name: payload.member_name,
        staff_name: payload.member_name,
        member_email: payload.member_email,
        staff_email: payload.member_email,
        period_month: payload.period_month,
        event_type: payload.event_type,
        points_delta: signedDelta,
        reference_code: payload.reference_code || '',
        reason: payload.reason,
        actor_name: payload.actor_name,
        actor_email: payload.actor_email,
        actor_role: payload.actor_role,
      }),
      timeoutMs: 12000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        error:
          toStr(parsed.data?.detail ?? parsed.data?.error) ||
          parsed.error ||
          'تعذر تسجيل الحدث الإداري في الخادم.',
      };
    }
    const rawEv =
      (parsed.data.event as Record<string, unknown> | undefined) ||
      (parsed.data.audit_event as Record<string, unknown> | undefined) ||
      parsed.data;
    return {
      ok: true,
      event: normalizeAuditEvent({
        ...payload,
        points_delta: signedDelta,
        ...rawEv,
      }),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم.',
    };
  }
}

export async function waiveExecutivePenalty(payload: {
  event_id: string;
  waive_reason: string;
  actor_name: string;
  actor_email: string;
  actor_role: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_EXECUTIVE_WAIVE_PENALTY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      timeoutMs: 12000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || (parsed.data && parsed.data.ok === false)) {
      return {
        ok: false,
        error:
          toStr(parsed.data?.detail ?? parsed.data?.error) ||
          parsed.error ||
          'تعذر تنفيذ الإعفاء السيادي للمخالفة.',
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم.',
    };
  }
}

export async function saveExecutivePayrollDecision(
  payload: ExecutivePayrollDecision & {
    actor_name: string;
    actor_email: string;
    actor_role: string;
  }
): Promise<{ ok: boolean; decision?: ExecutivePayrollDecision; error?: string }> {
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_EXECUTIVE_SAVE_DECISION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        ...payload,
        staff_id: payload.member_id,
        staff_name: payload.member_name,
        staff_email: payload.member_email,
        role_profile_key: payload.role_profile_key || '',
        role_metrics_summary: payload.role_metrics_summary || '',
      }),
      timeoutMs: 15000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        error:
          toStr(parsed.data?.detail ?? parsed.data?.error) ||
          parsed.error ||
          'تعذر حفظ قرار التقييم المالي.',
      };
    }
    const rawDec =
      (parsed.data.decision as Record<string, unknown> | undefined) ||
      (parsed.data.payroll_decision as Record<string, unknown> | undefined) ||
      parsed.data;
    return {
      ok: true,
      decision: normalizePayrollDecision({ ...payload, ...rawDec }),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم.',
    };
  }
}

export async function postExecutiveDecisionToAccounting(
  payload: ExecutivePayrollDecision & {
    actor_name: string;
    actor_email: string;
    actor_role: string;
  }
): Promise<{
  ok: boolean;
  decision?: ExecutivePayrollDecision;
  accounting_entry_id?: string | null;
  error?: string;
}> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_EXECUTIVE_POST_DECISION_TO_ACCOUNTING_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          ...payload,
          staff_id: payload.member_id,
          staff_name: payload.member_name,
          staff_email: payload.member_email,
          role_profile_key: payload.role_profile_key || '',
          role_metrics_summary: payload.role_metrics_summary || '',
          entry_type: 'Salaries & HR',
          main_category: 'Employees',
        }),
        timeoutMs: 18000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        error:
          toStr(parsed.data?.detail ?? parsed.data?.error) ||
          parsed.error ||
          'تعذر ترحيل قرار الاستحقاق إلى سجل المحاسبة.',
      };
    }
    const rawDec =
      (parsed.data.decision as Record<string, unknown> | undefined) ||
      (parsed.data.payroll_decision as Record<string, unknown> | undefined) ||
      parsed.data;
    const entryId =
      toStr(
        parsed.data.accounting_entry_id ??
          rawDec.accounting_entry_id ??
          parsed.data.entry_id
      ) || null;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(ACCOUNTING_SYNC_EVENT));
    }

    return {
      ok: true,
      accounting_entry_id: entryId,
      decision: normalizePayrollDecision({
        ...payload,
        ...rawDec,
        accounting_entry_id: entryId,
        posted_to_accounting: true,
      }),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم.',
    };
  }
}

// =============================================================================
// TRANSPARENT SCORE (/100) & TIER ENGINE (FIRESTORE + SERVER AUDIT MERGE)
// =============================================================================
export interface MemberActivityBreakdown {
  completedTickets: number;
  openTickets: number;
  avgHandlingHours: number | null;
  slaWithinCount: number;
  slaBreachCount: number;
  proposalsApproved: number;
  proposalsRejected: number;
  proposalsPending: number;
  firstPassApprovalPct: number | null;
  publishedArticles: number;
  processedOrders: number;
  resolvedSupportCount: number;
}

export interface ComputedTeamScorecard {
  member: TeamMemberRecord;
  roleProfileKey: RoleKpiProfileKey;
  roleProfile: RoleKpiProfileDefinition;
  roleKpis: ComputedRoleKpiItem[];
  roleKpiBonusPoints: number;
  roleKpiPenaltyPoints: number;
  roleMetricsSummary: string;
  roleReferenceUrl: string;
  roleEvidenceNote: string;
  activity: MemberActivityBreakdown;
  baseScore: number; // 75
  activityBonusPoints: number;
  firstPassBonusPoints: number;
  autoPenaltyPoints: number; // <= 0
  serverBonusPoints: number; // >= 0
  serverPenaltyPoints: number; // <= 0
  disciplineHeatmap: MemberDisciplineHeatmap;
  disciplineStreakBonus: number; // >= 0
  disciplineRedPenalty: number; // <= 0
  disciplineNetDelta: number; // streak_bonus_score - red_penalty_score
  score: number; // 0..100
  tier: PerformanceTier;
  tierMeta: ExecutiveTierMeta;
  events: ExecutiveAuditEvent[];
  savedDecision: ExecutivePayrollDecision | null;
}

function extractIsoDay(raw?: string | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  return '';
}

export function isDateWithinRange(
  isoOrTimestamp: string | null | undefined,
  startDate: string,
  endDate: string
): boolean {
  const day = extractIsoDay(isoOrTimestamp);
  if (!day) return false;
  if (startDate && day < startDate) return false;
  if (endDate && day > endDate) return false;
  return true;
}

function normMatch(s?: string | null): string {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function matchesMember(
  member: TeamMemberRecord,
  candidateId?: string | null,
  candidateName?: string | null,
  candidateEmail?: string | null
): boolean {
  const mId = normMatch(member.id);
  const mCanonical = normMatch(member.canonicalMemberId);
  const mEmail = normMatch(member.email);
  const mName = normMatch(member.name);

  const cId = normMatch(candidateId);
  const cEmail = normMatch(candidateEmail);
  const cName = normMatch(candidateName);

  if (cId && (cId === mId || (mCanonical && cId === mCanonical))) return true;
  if (cEmail && mEmail && cEmail === mEmail) return true;
  if (cName && mName && (cName === mName || cName.includes(mName) || mName.includes(cName))) {
    return true;
  }
  return false;
}

export function isResearchTicketCompleted(ticket: ResearchTicketData): boolean {
  const st = String(ticket.status || '').toUpperCase();
  const stage = String(ticket.lifecycleStage || '').toUpperCase();
  return (
    stage === 'RESOLVED' ||
    stage === 'CLOSED' ||
    st === 'RESOLVED' ||
    st === 'CLOSED' ||
    st === 'COMPLETED' ||
    st === 'LINEAGE_FOUND' ||
    st === 'CLOSED_AND_ENRICHED' ||
    st === 'EXPORTED_ADAM_PRIME'
  );
}

export function computeTeamScorecards(params: {
  staffList: TeamMemberRecord[];
  period: ExecutivePeriodRange;
  researchTickets: ResearchTicketData[];
  adamProposals: AdamStagingProposalRecord[];
  knowledgeArticles: KnowledgeArticleRecord[];
  orders: CustomerOrderRecord[];
  supportTickets: SupportTicketRecord[];
  charterRequests?: CharterRequestRecord[];
  accounting?: ExecutiveAccountingSnapshot;
  scientificFactory?: ExecutiveScientificFactory;
  compliance?: ExecutiveComplianceSnapshot | null;
  marketingOverview?: MarketingOverviewData | null;
  partnershipsOverview?: PartnershipsOverviewData | null;
  cybersecurityOverview?: CybersecurityOverviewData | null;
  roleKpiProfiles?: Record<RoleKpiProfileKey, RoleKpiProfileDefinition>;
  savedRoleMetrics?: Record<string, SavedRoleMetricEntry>;
  teamHeatmaps?: Record<string, MemberDisciplineHeatmap>;
  auditEvents: ExecutiveAuditEvent[];
  payrollDecisions: ExecutivePayrollDecision[];
}): ComputedTeamScorecard[] {
  const {
    staffList,
    period,
    researchTickets,
    adamProposals,
    knowledgeArticles,
    orders,
    supportTickets,
    charterRequests = [],
    accounting,
    scientificFactory,
    compliance,
    marketingOverview,
    partnershipsOverview,
    cybersecurityOverview,
    roleKpiProfiles,
    savedRoleMetrics = {},
    teamHeatmaps = {},
    auditEvents,
    payrollDecisions,
  } = params;

  // Deduplicate canonical staff records (exclude shadow UID binding duplicates)
  const uniqueStaff = staffList.filter((m) => !m.isAuthUidBinding);
  const profiles = roleKpiProfiles || DEFAULT_ROLE_KPI_PROFILES;
  const localSavedMetrics = loadLocalSavedRoleMetrics(period.period_month);

  const allPeriodProposals = adamProposals.filter((p) =>
    isDateWithinRange(
      p.maestroDecidedAt || p.updatedAt || p.createdAt,
      period.start_date,
      period.end_date
    )
  );

  const periodPayrollDecisionsCount = payrollDecisions.filter(
    (d) => !d.period_month || d.period_month === period.period_month
  ).length;

  const accountingInput = accounting || {
    period_entries_count: 0,
    total_entries_count: 0,
    documented_rate_pct: 0,
    full_cycle_docs_pct: 0,
    undocumented_period_count: 0,
    unpaid_overdue_count: 0,
    unpaid_invoices_count: 0,
    by_actor: {},
  };

  const sciInput = scientificFactory || {
    sovereign_directed_books: 0,
    clusters_linked_to_adam: 0,
    clusters_multi_source_merged: 0,
    clusters_reviewed_count: 0,
    pending_sovereign_proposals: 0,
    compliance_uploaded_files_count: 0,
  };

  const scorecards = uniqueStaff.map((member): ComputedTeamScorecard => {
    // 1. Research Tickets attributed to this member
    const memberTickets = researchTickets.filter((t) =>
      matchesMember(member, t.assignedResearcherId, t.assignedResearcherName)
    );
    const completedInPeriod = memberTickets.filter(
      (t) =>
        isResearchTicketCompleted(t) &&
        isDateWithinRange(
          t.resolvedAt || t.updatedAt || t.openedAt || t.createdAt,
          period.start_date,
          period.end_date
        )
    );
    const openTickets = memberTickets.filter((t) => !isResearchTicketCompleted(t)).length;

    let handlingHoursSum = 0;
    let handlingHoursCount = 0;
    let slaWithinCount = 0;
    let slaBreachCount = 0;

    for (const t of completedInPeriod) {
      const startMs = Date.parse(t.openedAt || t.createdAt || '');
      const endMs = Date.parse(t.resolvedAt || t.updatedAt || '');
      if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
        const hrs = (endMs - startMs) / (1000 * 60 * 60);
        handlingHoursSum += hrs;
        handlingHoursCount += 1;
        const slaCapHrs =
          t.priorityTag === 'PRIORITY_REGISTRAR' ||
          t.ticketCategory === 'P1_CUSTOMER_SEARCH'
            ? 48
            : 72;
        if (hrs <= slaCapHrs) slaWithinCount += 1;
        else slaBreachCount += 1;
      } else {
        slaWithinCount += 1;
      }
    }

    const avgHandlingHours =
      handlingHoursCount > 0
        ? Number((handlingHoursSum / handlingHoursCount).toFixed(1))
        : null;

    // 2. Adam Tree Sovereign Proposals in period
    const memberProposals = allPeriodProposals.filter((p) =>
      matchesMember(
        member,
        p.submittedByResearcherId,
        p.submittedByResearcherName
      )
    );
    const proposalsApproved = memberProposals.filter(
      (p) => p.status === 'approved_by_maestro'
    ).length;
    const proposalsRejected = memberProposals.filter(
      (p) => p.status === 'rejected_by_maestro'
    ).length;
    const proposalsPending = memberProposals.filter(
      (p) => p.status === 'pending_maestro'
    ).length;
    const decidedProposals = proposalsApproved + proposalsRejected;
    const firstPassApprovalPct =
      decidedProposals > 0
        ? Math.round((proposalsApproved / decidedProposals) * 100)
        : null;

    // 3. Knowledge Center published articles in period
    const publishedArticles = knowledgeArticles.filter(
      (a) =>
        a.status === 'published' &&
        isDateWithinRange(
          a.publishDate || a.updatedAt || a.createdAt,
          period.start_date,
          period.end_date
        ) &&
        (matchesMember(member, undefined, a.authorName) ||
          matchesMember(member, undefined, a.author) ||
          matchesMember(member, undefined, a.editor))
    ).length;

    // 4. Customer orders & support attributed in period
    const processedOrders = orders.filter(
      (o) =>
        isDateWithinRange(o.createdAt, period.start_date, period.end_date) &&
        matchesMember(member, undefined, o.assignedResearcher) &&
        (o.slaStatus === 'مكتملة وتمت تغذية شجرة آدم' ||
          o.matchStatus === 'enriched_delivered')
    ).length;

    const roleStr = String(member.role || '');
    const resolvedSupportCount = supportTickets.filter(
      (st) =>
        st.status === 'تم الحل' &&
        isDateWithinRange(st.timestamp, period.start_date, period.end_date) &&
        (member.role === 'مدير إدارة الطلبات وخدمة العملاء' ||
          roleStr.includes('خدمة العملاء') ||
          roleStr.includes('الطلبات'))
    ).length;

    // 5. Polymorphic Role-Based KPI Engine (4 Specialized Live KPIs per Role)
    const savedEntry = lookupSavedRoleMetricsForMember(
      member,
      savedRoleMetrics,
      localSavedMetrics
    );

    const roleEvaluation = computeMemberRoleKpis({
      member,
      allStaff: uniqueStaff,
      periodMonth: period.period_month,
      startDate: period.start_date,
      endDate: period.end_date,
      profiles,
      savedEntry,
      memberCompletedTickets: completedInPeriod,
      memberAllTickets: memberTickets,
      memberPeriodProposals: memberProposals,
      allPeriodProposals,
      allProposals: adamProposals,
      memberSlaBreaches: slaBreachCount,
      memberFirstPassApprovalPct: firstPassApprovalPct,
      knowledgeArticles,
      orders,
      supportTickets,
      charterRequests,
      accounting: accountingInput,
      scientificFactory: sciInput,
      compliance,
      marketingOverview,
      partnershipsOverview,
      cybersecurityOverview,
      periodPayrollDecisionsCount,
    });

    // 6. Server Audit Events for this member in selected period_month
    const memberEvents = auditEvents.filter(
      (ev) =>
        (!ev.period_month || ev.period_month === period.period_month) &&
        matchesMember(member, ev.member_id, ev.member_name, ev.member_email)
    );

    const serverBonusPoints = memberEvents
      .filter((ev) => !ev.is_waived && ev.points_delta > 0)
      .reduce((acc, ev) => acc + ev.points_delta, 0);

    const serverPenaltyPoints = memberEvents
      .filter((ev) => !ev.is_waived && ev.points_delta < 0)
      .reduce((acc, ev) => acc + ev.points_delta, 0);

    // 6.5 30-Day Zero-Trust Auto-Telemetry Discipline Heatmap & Net Delta
    const disciplineHeatmap =
      lookupHeatmapForMember(teamHeatmaps, member) ||
      createEmptyMemberHeatmap(member.id, period.period_month);
    const disciplineStreakBonus = Number(
      Math.max(0, disciplineHeatmap.streak_bonus_score || 0).toFixed(2)
    );
    const disciplineRedPenalty = Number(
      (-Math.abs(disciplineHeatmap.red_penalty_score || 0)).toFixed(2)
    );
    const disciplineNetDelta = Number(
      (
        disciplineHeatmap.net_discipline_score_delta ??
        disciplineStreakBonus + disciplineRedPenalty
      ).toFixed(2)
    );

    // 7. Dynamic Polymorphic Governance Formula:
    // Base 75 + Role KPI Progress Points + 30-Day Discipline Delta + Quality Bonuses - Unwaived Penalties (clamped 0..100)
    const baseScore = 75;
    const rawTotal =
      baseScore +
      roleEvaluation.roleKpiBonusPoints +
      roleEvaluation.roleKpiPenaltyPoints +
      disciplineNetDelta +
      serverBonusPoints +
      serverPenaltyPoints;
    const score = Math.max(0, Math.min(100, Math.round(rawTotal)));
    const tier = resolveTierFromScore(score);

    const savedDecision =
      payrollDecisions.find(
        (dec) =>
          (!dec.period_month || dec.period_month === period.period_month) &&
          matchesMember(member, dec.member_id, dec.member_name, dec.member_email)
      ) || null;

    return {
      member,
      roleProfileKey: roleEvaluation.roleProfileKey,
      roleProfile: roleEvaluation.roleProfile,
      roleKpis: roleEvaluation.kpis,
      roleKpiBonusPoints: roleEvaluation.roleKpiBonusPoints,
      roleKpiPenaltyPoints: roleEvaluation.roleKpiPenaltyPoints,
      roleMetricsSummary: roleEvaluation.roleMetricsSummary,
      roleReferenceUrl: roleEvaluation.referenceUrl,
      roleEvidenceNote: roleEvaluation.evidenceNote,
      activity: {
        completedTickets: completedInPeriod.length,
        openTickets,
        avgHandlingHours,
        slaWithinCount,
        slaBreachCount,
        proposalsApproved,
        proposalsRejected,
        proposalsPending,
        firstPassApprovalPct,
        publishedArticles,
        processedOrders,
        resolvedSupportCount,
      },
      baseScore,
      activityBonusPoints: roleEvaluation.roleKpiBonusPoints,
      firstPassBonusPoints: 0,
      autoPenaltyPoints: roleEvaluation.roleKpiPenaltyPoints,
      serverBonusPoints,
      serverPenaltyPoints,
      disciplineHeatmap,
      disciplineStreakBonus,
      disciplineRedPenalty,
      disciplineNetDelta,
      score,
      tier,
      tierMeta: getTierMeta(tier),
      events: memberEvents,
      savedDecision,
    };
  });

  // Sort by highest score, then active status, then name
  return scorecards.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.member.name.localeCompare(b.member.name, 'ar');
  });
}

// =============================================================================
// GLOBAL SLA & QUEUE TELEMETRY HELPERS (TAB 1)
// =============================================================================
export interface ExecutiveSlaSummary {
  completedInPeriod: number;
  avgHandlingHours: number | null;
  slaCompliancePct: number;
  openPriorityTickets: number;
  pendingCustomerSupport: number;
}

export function computeGlobalSlaSummary(params: {
  period: ExecutivePeriodRange;
  researchTickets: ResearchTicketData[];
  orders: CustomerOrderRecord[];
  supportTickets: SupportTicketRecord[];
}): ExecutiveSlaSummary {
  const { period, researchTickets, orders, supportTickets } = params;

  const completedTickets = researchTickets.filter(
    (t) =>
      isResearchTicketCompleted(t) &&
      isDateWithinRange(
        t.resolvedAt || t.updatedAt || t.openedAt || t.createdAt,
        period.start_date,
        period.end_date
      )
  );
  const completedOrders = orders.filter(
    (o) =>
      (o.slaStatus === 'مكتملة وتمت تغذية شجرة آدم' ||
        o.matchStatus === 'enriched_delivered') &&
      isDateWithinRange(o.createdAt, period.start_date, period.end_date)
  );

  let hrsSum = 0;
  let hrsCount = 0;
  let withinSla = 0;

  for (const t of completedTickets) {
    const s = Date.parse(t.openedAt || t.createdAt || '');
    const e = Date.parse(t.resolvedAt || t.updatedAt || '');
    if (!Number.isNaN(s) && !Number.isNaN(e) && e >= s) {
      const hrs = (e - s) / (1000 * 60 * 60);
      hrsSum += hrs;
      hrsCount += 1;
      const cap =
        t.priorityTag === 'PRIORITY_REGISTRAR' ||
        t.ticketCategory === 'P1_CUSTOMER_SEARCH'
          ? 48
          : 72;
      if (hrs <= cap) withinSla += 1;
    } else {
      withinSla += 1;
    }
  }

  const totalCompleted = completedTickets.length + completedOrders.length;
  const slaCompliancePct =
    completedTickets.length > 0
      ? Math.round((withinSla / completedTickets.length) * 100)
      : totalCompleted > 0
      ? 100
      : 100;

  const openPriorityTickets = researchTickets.filter(
    (t) => !isResearchTicketCompleted(t)
  ).length;

  const openOrdersCount = orders.filter(
    (o) =>
      o.slaStatus === 'جديدة' ||
      o.slaStatus === 'قيد العمل' ||
      o.matchStatus === 'open_research_ticket' ||
      o.matchStatus === 'pending_geo_clarification'
  ).length;
  const openSupportCount = supportTickets.filter(
    (s) => s.status === 'مفتوح'
  ).length;

  return {
    completedInPeriod: totalCompleted,
    avgHandlingHours:
      hrsCount > 0 ? Number((hrsSum / hrsCount).toFixed(1)) : null,
    slaCompliancePct,
    openPriorityTickets,
    pendingCustomerSupport: openOrdersCount + openSupportCount,
  };
}

export function mergeResearcherScopesWithStaff(
  serverScopes: ExecutiveResearcherScopeItem[],
  staffList: TeamMemberRecord[],
  fallbackFormatFn?: (scope?: TeamMemberRecord['jurisdictionScope']) => string
): ExecutiveResearcherScopeItem[] {
  const uniqueStaff = staffList.filter((m) => !m.isAuthUidBinding);
  if (serverScopes.length > 0) {
    return serverScopes.map((sc) => {
      const matched = uniqueStaff.find((m) =>
        matchesMember(m, sc.researcher_id, sc.researcher_name, sc.email)
      );
      return {
        ...sc,
        role: sc.role || matched?.role,
        status: sc.status || matched?.status || 'نشط',
      };
    });
  }

  // Fallback gracefully to Firebase RBAC research managers & specialist researchers
  return uniqueStaff
    .filter((m) => {
      const r = String(m.role || '');
      return (
        m.role === 'مدير البحوث' ||
        m.role === 'باحث مختص' ||
        r.includes('بحوث') ||
        r.includes('باحث') ||
        Boolean(m.jurisdictionScope)
      );
    })
    .map((m) => ({
      researcher_id: m.id,
      researcher_name: m.name,
      email: m.email,
      role: m.role,
      status: m.status,
      all_geo: Boolean(m.jurisdictionScope?.all_geo ?? !m.jurisdictionScope?.geo_countries?.length),
      geo_countries: m.jurisdictionScope?.geo_countries || (m.specialtyRegion ? [m.specialtyRegion] : []),
      all_mm: Boolean(m.jurisdictionScope?.all_mm ?? !m.jurisdictionScope?.mm_codes?.length),
      mm_codes: m.jurisdictionScope?.mm_codes || [],
      tickets_count: m.completedTickets,
    }));
  void fallbackFormatFn;
}

export function formatCurrencyCompact(amount: number, currency: string): string {
  const curr = (currency || 'USD').toUpperCase();
  const formatted = Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  if (curr === 'USD') return `$${formatted}`;
  if (curr === 'EUR') return `€${formatted}`;
  if (curr === 'GBP') return `£${formatted}`;
  return `${formatted} ${curr}`;
}

export function formatHandlingHoursAr(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours)) return '—';
  if (hours < 1) {
    return `${Math.max(1, Math.round(hours * 60))} د`;
  }
  if (hours < 24) {
    return `${hours.toFixed(1)} س`;
  }
  return `${(hours / 24).toFixed(1)} يوم`;
}

export function resolveFallbackScientificFactory(
  overview: ExecutiveOverviewData,
  lake4Stats: Lake4FactoryStats,
  pendingSovereignAdamCount: number
): ExecutiveScientificFactory {
  const sci = overview.scientific_factory;
  return {
    ...sci,
    adam_nodes_total: sci.adam_nodes_total || 474949,
    central_library_sources_total: sci.central_library_sources_total || 22960,
    books_total: sci.books_total || lake4Stats.queued_volumes_total || 7845,
    pages_scanned_total:
      sci.pages_scanned_total || lake4Stats.total_pages_peeled || 0,
    clusters_total:
      sci.clusters_total || lake4Stats.total_clustered_families || 743,
    clusters_linked_to_adam:
      sci.clusters_linked_to_adam || lake4Stats.adam_linkable_clusters || 0,
    clusters_multi_source_merged:
      sci.clusters_multi_source_merged ||
      lake4Stats.multi_source_corroborated_clusters ||
      0,
    clusters_reviewed_count:
      sci.clusters_reviewed_count ||
      sci.clusters_total ||
      lake4Stats.total_clustered_families ||
      0,
    mentions_total: sci.mentions_total || lake4Stats.total_raw_mentions || 923,
    pending_sovereign_proposals: Math.max(
      sci.pending_sovereign_proposals || 0,
      pendingSovereignAdamCount || 0
    ),
  };
}
