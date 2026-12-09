/**
 * Polymorphic Role-Based KPI Engine for Juthori Executive Governance Suite.
 * Automatically resolves each staff member's specialized KPI profile based on their
 * Firebase RBAC role & permissions, computes live metrics from Firestore + German HTTPS
 * Executive Overview, merges saved manual/field overrides (`save-role-metrics`), and
 * calculates unified /100 score contributions and human-readable summaries.
 */

import {
  JUTHORI_EXECUTIVE_SAVE_ROLE_METRICS_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';
import type { AdamStagingProposalRecord } from './adamSovereignFirewallService';
import type {
  ComplianceConsentLogRecord,
  ComplianceStaffFileRecord,
  LegalDocumentRecord,
} from './complianceService';
import { isExemptFromStaffSigning } from './complianceService';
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

// =============================================================================
// 1. CANONICAL ROLE PROFILE TYPES & DEFINITIONS
// =============================================================================

export type RoleKpiProfileKey =
  | 'RESEARCH'
  | 'LIBRARY_SOURCES'
  | 'CMS_EDITORIAL'
  | 'ACCOUNTING_FINANCE'
  | 'ORDERS_SUPPORT'
  | 'LEGAL_COMPLIANCE'
  | 'MARKETING_GROWTH'
  | 'PARTNERSHIPS_B2B'
  | 'CYBERSECURITY_OPS'
  | 'EXECUTIVE_SOVEREIGN';

export interface RoleKpiMetricSchemaItem {
  key: string;
  label_ar: string;
  short_label_ar?: string;
  unit: string;
  target: number;
  weight: number;
  is_penalty?: boolean;
}

export interface RoleKpiPresetItem {
  direction: 'BONUS' | 'PENALTY';
  score_delta: number;
  xp_delta?: number;
  reason_ar: string;
}

export interface RoleKpiProfileDefinition {
  profile_key: RoleKpiProfileKey;
  label_ar: string;
  metrics_schema: RoleKpiMetricSchemaItem[];
  presets: RoleKpiPresetItem[];
}

export interface SavedRoleMetricEntry {
  member_id: string;
  member_email: string;
  member_name: string;
  period_month: string;
  role_profile_key: RoleKpiProfileKey;
  metrics: Record<string, number>;
  reference_url?: string;
  evidence_note?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface ComputedRoleKpiItem {
  key: string;
  label_ar: string;
  short_label_ar: string;
  unit: string;
  target: number;
  weight: number;
  is_penalty: boolean;
  value: number;
  autoValue: number;
  isManualOverride: boolean;
  progressPct: number; // 0..100 for positive KPIs, 0..100 risk fill for penalty KPIs
  pointsDelta: number; // signed contribution toward /100 score
}

export interface ExecutiveComplianceSnapshot {
  legalDocuments: LegalDocumentRecord[];
  consentLogs: ComplianceConsentLogRecord[];
  staffFiles: ComplianceStaffFileRecord[];
  trackedCustomersCount: number;
}

export interface AccountingActorActivity {
  entries_logged: number;
  documented: number;
  undocumented: number;
}

export interface AccountingRoleMetricsInput {
  period_entries_count: number;
  total_entries_count: number;
  documented_rate_pct: number;
  full_cycle_docs_pct: number;
  undocumented_period_count: number;
  unpaid_overdue_count: number;
  unpaid_invoices_count: number;
  by_actor: Record<string, AccountingActorActivity>;
}

export interface ScientificFactoryRoleMetricsInput {
  sovereign_directed_books: number;
  clusters_linked_to_adam: number;
  clusters_multi_source_merged: number;
  clusters_reviewed_count: number;
  pending_sovereign_proposals: number;
  compliance_uploaded_files_count: number;
}

const ALL_PROFILE_KEYS: RoleKpiProfileKey[] = [
  'RESEARCH',
  'LIBRARY_SOURCES',
  'CMS_EDITORIAL',
  'ACCOUNTING_FINANCE',
  'ORDERS_SUPPORT',
  'LEGAL_COMPLIANCE',
  'MARKETING_GROWTH',
  'PARTNERSHIPS_B2B',
  'CYBERSECURITY_OPS',
  'EXECUTIVE_SOVEREIGN',
];

const SHORT_METRIC_LABELS: Record<string, string> = {
  // RESEARCH
  tickets_completed: 'تذاكر منجزة',
  first_pass_approval_pct: 'قبول أول مرة',
  sources_linked: 'مصادر APR-SRC',
  sla_breaches: 'تجاوزات SLA',
  // LIBRARY_SOURCES
  duplicates_resolved: 'فك ازدواجية',
  adam_geo_tribe_links: 'ربط شجرة آدم',
  sources_added_enriched: 'مصادر وفهرسة',
  lake4_clusters_reviewed: 'كتل المنجم',
  // CMS_EDITORIAL
  articles_published: 'مقالات',
  domains_covered: 'نطاقات',
  total_views: 'مشاهدات',
  external_syndications: 'إعادة نشر',
  // ACCOUNTING_FINANCE
  entries_logged: 'قيود مسجلة',
  documented_rate_pct: 'توثيق مستندي',
  full_cycle_docs_pct: 'توثيق مكوّد',
  undocumented_or_overdue: 'غير موثق/متأخر',
  // ORDERS_SUPPORT
  orders_processed: 'طلبات معالجة',
  support_sla_pct: 'التزام SLA',
  keeper_charters_handled: 'مواثيق مفعّلة',
  delayed_tickets: 'متأخرة (+24س)',
  // LEGAL_COMPLIANCE
  staff_nda_completion_pct: 'اكتمال NDA',
  client_latest_consent_pct: 'امتثال العملاء',
  verified_contract_files: 'ملفات موثقة',
  compliance_gaps: 'ثغرات امتثال',
  // MARKETING_GROWTH
  paid_conversions: 'اشتراكات مدفوعة',
  roas_multiplier: 'عائد ROAS',
  ambassador_activations: 'تفعيلات السفراء',
  wasted_budget_campaigns: 'حملات بلا UTM/خاسرة',
  // PARTNERSHIPS_B2B
  b2b_licenses_closed: 'تراخيص B2B',
  heritage_manuscripts_ingested: 'مخطوطات للمنجم',
  active_diwan_partnerships: 'شراكات الدواوين',
  entitlement_or_nda_breaches: 'تجاوزات NDA/صلاحيات',
  // CYBERSECURITY_OPS
  daily_checklist_pct: 'التشيك ليست اليومي',
  verified_backups_pct: 'النسخ والاستعادة',
  scraping_threats_mitigated: 'تهديدات مصدودة',
  missed_checks_or_incidents: 'أيام ساقطة/ثغرات',
  // EXECUTIVE_SOVEREIGN
  sovereign_decisions: 'قرارات تصديق',
  sovereign_books_directed: 'كتب موجهة',
  governance_reviews: 'اعتمادات حوكمة',
  pending_sovereign_backlog: 'بانتظار التصديق',
};

export function getShortMetricLabel(key: string, fallbackLabel: string): string {
  return SHORT_METRIC_LABELS[key] || fallbackLabel;
}

export const DEFAULT_ROLE_KPI_PROFILES: Record<
  RoleKpiProfileKey,
  RoleKpiProfileDefinition
> = {
  RESEARCH: {
    profile_key: 'RESEARCH',
    label_ar: 'البحوث والتحقيق النسبي',
    metrics_schema: [
      {
        key: 'tickets_completed',
        label_ar: 'تذاكر بحثية منجزة',
        short_label_ar: 'تذاكر منجزة',
        unit: 'تذكرة',
        target: 15,
        weight: 8,
      },
      {
        key: 'first_pass_approval_pct',
        label_ar: 'قبول التصديق من أول مرة',
        short_label_ar: 'قبول أول مرة',
        unit: '%',
        target: 95,
        weight: 7,
      },
      {
        key: 'sources_linked',
        label_ar: 'مصادر أصلية موثقة (APR-SRC)',
        short_label_ar: 'مصادر APR-SRC',
        unit: 'مصدر',
        target: 20,
        weight: 5,
      },
      {
        key: 'sla_breaches',
        label_ar: 'تجاوزات مهلة SLA',
        short_label_ar: 'تجاوزات SLA',
        unit: 'مخالفة',
        target: 0,
        weight: -5,
        is_penalty: true,
      },
    ],
    presets: [
      {
        direction: 'BONUS',
        score_delta: 5,
        xp_delta: 80,
        reason_ar: 'تحقيق نسبي معقد موثق بمصادر أولية وقبول فوري في شجرة آدم',
      },
      {
        direction: 'BONUS',
        score_delta: 4,
        xp_delta: 60,
        reason_ar: 'إنجاز تذاكر أولوية قصوى (P1) بزمن قياسي ودقة كاملة',
      },
      {
        direction: 'PENALTY',
        score_delta: 6,
        xp_delta: 50,
        reason_ar: 'رفض مقترح في التصديق السيادي لخطأ في سلسلة النسب أو نقص التوثيق',
      },
      {
        direction: 'PENALTY',
        score_delta: 5,
        xp_delta: 40,
        reason_ar: 'تجاوز مهلة إنجاز التذكرة البحثية (SLA) دون مبرر علمي مسجل',
      },
      {
        direction: 'PENALTY',
        score_delta: 5,
        xp_delta: 40,
        reason_ar: 'إدخال عقدة نسبية مكررة موجودة مسبقاً في شجرة آدم',
      },
    ],
  },
  LIBRARY_SOURCES: {
    profile_key: 'LIBRARY_SOURCES',
    label_ar: 'مكتبة المصادر ومنجم التفريغ',
    metrics_schema: [
      {
        key: 'duplicates_resolved',
        label_ar: 'فك ازدواجية طبعات وتداخل نسخ',
        short_label_ar: 'فك ازدواجية',
        unit: 'معالجة',
        target: 25,
        weight: 7,
      },
      {
        key: 'adam_geo_tribe_links',
        label_ar: 'ربط مصادر بمواضع وقبائل شجرة آدم',
        short_label_ar: 'ربط شجرة آدم',
        unit: 'ربط مؤكد',
        target: 40,
        weight: 7,
      },
      {
        key: 'sources_added_enriched',
        label_ar: 'إضافة مصادر وتحسين بيانات فهرستها',
        short_label_ar: 'مصادر وفهرسة',
        unit: 'مصدر',
        target: 30,
        weight: 6,
      },
      {
        key: 'lake4_clusters_reviewed',
        label_ar: 'مراجعة وتصريف كتل منجم التفريغ',
        short_label_ar: 'كتل المنجم',
        unit: 'كتلة',
        target: 50,
        weight: 5,
      },
    ],
    presets: [
      {
        direction: 'BONUS',
        score_delta: 6,
        xp_delta: 90,
        reason_ar: 'فك إشكالية طبعات مكررة وتوحيد نسخ متداخلة عالية التعقيد في الكتالوج',
      },
      {
        direction: 'BONUS',
        score_delta: 5,
        xp_delta: 75,
        reason_ar: 'تأكيد ربط حزمة مصادر بمواضع جغرافية وقبائل وعائلات مرمزة في شجرة آدم',
      },
      {
        direction: 'BONUS',
        score_delta: 4,
        xp_delta: 60,
        reason_ar: 'إثراء وتدقيق البيانات الببليوغرافية ومجلدات مصادر جديدة بدقة قياسية',
      },
      {
        direction: 'PENALTY',
        score_delta: 6,
        xp_delta: 50,
        reason_ar: 'تمرير مصدر أو طبعة مكررة تجاوزت رادار الازدواجية دون فحص',
      },
      {
        direction: 'PENALTY',
        score_delta: 7,
        xp_delta: 60,
        reason_ar: 'خطأ في ربط مصدر بموضع جغرافي أو برمز قبيلة/عائلة في شجرة آدم',
      },
      {
        direction: 'PENALTY',
        score_delta: 4,
        xp_delta: 35,
        reason_ar: 'نقص أو خطأ في بيانات الفهرسة الأساسية (الطبعة / المحقق / مسار الملف)',
      },
    ],
  },
  CMS_EDITORIAL: {
    profile_key: 'CMS_EDITORIAL',
    label_ar: 'تحرير المركز المعرفي والنشر',
    metrics_schema: [
      {
        key: 'articles_published',
        label_ar: 'مقالات ودراسات محكّمة منشورة',
        short_label_ar: 'مقالات',
        unit: 'مادة',
        target: 12,
        weight: 7,
      },
      {
        key: 'domains_covered',
        label_ar: 'تنوع النطاقات والمحاور المغطاة',
        short_label_ar: 'نطاقات',
        unit: 'نطاق',
        target: 5,
        weight: 5,
      },
      {
        key: 'total_views',
        label_ar: 'مشاهدات وتصفح المحتوى المنشور',
        short_label_ar: 'مشاهدات',
        unit: 'مشاهدة',
        target: 2500,
        weight: 6,
      },
      {
        key: 'external_syndications',
        label_ar: 'إعادة نشر واستشهاد بصفحات ومواقع كبرى',
        short_label_ar: 'إعادة نشر',
        unit: 'منصة/موقع',
        target: 3,
        weight: 7,
      },
    ],
    presets: [
      {
        direction: 'BONUS',
        score_delta: 8,
        xp_delta: 120,
        reason_ar: 'إعادة نشر أو استشهاد بمادة معرفية في موقع أو صفحة ثقافية/تاريخية كبرى',
      },
      {
        direction: 'BONUS',
        score_delta: 5,
        xp_delta: 80,
        reason_ar: 'تحقيق معدل مشاهدات وتفاعل قياسي لمادة منشورة في المركز المعرفي',
      },
      {
        direction: 'BONUS',
        score_delta: 4,
        xp_delta: 60,
        reason_ar: 'تغطية نطاق تاريخي أو جغرافي جديد بدراسة محققة عالية الرصانة',
      },
      {
        direction: 'PENALTY',
        score_delta: 5,
        xp_delta: 45,
        reason_ar: 'التأخر عن جدول النشر الدوري المعتمد للمركز المعرفي',
      },
      {
        direction: 'PENALTY',
        score_delta: 8,
        xp_delta: 70,
        reason_ar: 'خطأ تاريخي أو علمي في مادة منشورة استدعى التصحيح أو السحب',
      },
      {
        direction: 'PENALTY',
        score_delta: 4,
        xp_delta: 35,
        reason_ar: 'إرجاع مسودة من المراجعة لضعف التوثيق المرجعي أو الصياغة',
      },
    ],
  },
  ACCOUNTING_FINANCE: {
    profile_key: 'ACCOUNTING_FINANCE',
    label_ar: 'المحاسبة والضبط المالي',
    metrics_schema: [
      {
        key: 'entries_logged',
        label_ar: 'قيود محاسبية مسجلة ومطابقة',
        short_label_ar: 'قيود مسجلة',
        unit: 'قيد',
        target: 25,
        weight: 6,
      },
      {
        key: 'documented_rate_pct',
        label_ar: 'نسبة توثيق المستندات والمرفقات',
        short_label_ar: 'توثيق مستندي',
        unit: '%',
        target: 100,
        weight: 9,
      },
      {
        key: 'full_cycle_docs_pct',
        label_ar: 'اكتمال التوثيق المزدوج والأسماء المكودة',
        short_label_ar: 'توثيق مكوّد',
        unit: '%',
        target: 95,
        weight: 5,
      },
      {
        key: 'undocumented_or_overdue',
        label_ar: 'قيود غير موثقة أو مستحقات متأخرة',
        short_label_ar: 'غير موثق/متأخر',
        unit: 'قيد',
        target: 0,
        weight: -5,
        is_penalty: true,
      },
    ],
    presets: [
      {
        direction: 'BONUS',
        score_delta: 6,
        xp_delta: 90,
        reason_ar: 'إقفال الدورة الشهرية بنسبة توثيق مستندي 100% ومطابقة صفرية الفروقات',
      },
      {
        direction: 'BONUS',
        score_delta: 4,
        xp_delta: 60,
        reason_ar: 'ضبط ومطابقة دقيقة للمستردات والاشتراكات متعددة العملات',
      },
      {
        direction: 'PENALTY',
        score_delta: 6,
        xp_delta: 50,
        reason_ar: 'وجود قيود محاسبية مسجلة بدون مرفق رسمي (فاتورة / إيصال)',
      },
      {
        direction: 'PENALTY',
        score_delta: 6,
        xp_delta: 50,
        reason_ar: 'تأخر تنبيه أو تسوية فاتورة مستحقة (Unpaid) بعد موعد استحقاقها',
      },
      {
        direction: 'PENALTY',
        score_delta: 5,
        xp_delta: 40,
        reason_ar: 'خطأ في توجيه التصنيف المحاسبي أو العملة أو تكرار قيد',
      },
    ],
  },
  ORDERS_SUPPORT: {
    profile_key: 'ORDERS_SUPPORT',
    label_ar: 'إدارة الطلبات وخدمة العملاء',
    metrics_schema: [
      {
        key: 'orders_processed',
        label_ar: 'طلبات واشتراكات معالجة',
        short_label_ar: 'طلبات معالجة',
        unit: 'طلب',
        target: 20,
        weight: 7,
      },
      {
        key: 'support_sla_pct',
        label_ar: 'الالتزام بسرعة الرد وإغلاق التذاكر',
        short_label_ar: 'التزام SLA',
        unit: '%',
        target: 95,
        weight: 8,
      },
      {
        key: 'keeper_charters_handled',
        label_ar: 'طلبات مواثيق أمين السجل المنجزة',
        short_label_ar: 'مواثيق مفعّلة',
        unit: 'طلب',
        target: 10,
        weight: 5,
      },
      {
        key: 'delayed_tickets',
        label_ar: 'طلبات / تذاكر متأخرة (+24 ساعة)',
        short_label_ar: 'متأخرة (+24س)',
        unit: 'تذكرة',
        target: 0,
        weight: -5,
        is_penalty: true,
      },
    ],
    presets: [
      {
        direction: 'BONUS',
        score_delta: 5,
        xp_delta: 80,
        reason_ar: 'سرعة استجابة قياسية وإغلاق طلبات العملاء وتذاكر الدعم برضا تام',
      },
      {
        direction: 'BONUS',
        score_delta: 5,
        xp_delta: 75,
        reason_ar: 'متابعة ناجحة لتفعيل اشتراكات العملاء وحل إشكاليات الدفع استباقياً',
      },
      {
        direction: 'PENALTY',
        score_delta: 6,
        xp_delta: 50,
        reason_ar: 'تأخر الرد على طلب عميل أو تذكرة دعم لأكثر من 24 ساعة',
      },
      {
        direction: 'PENALTY',
        score_delta: 5,
        xp_delta: 40,
        reason_ar: 'إعادة فتح تذكرة دعم بسبب إغلاقها برد غير مكتمل',
      },
    ],
  },
  LEGAL_COMPLIANCE: {
    profile_key: 'LEGAL_COMPLIANCE',
    label_ar: 'الإمتثال والشئون القانونية',
    metrics_schema: [
      {
        key: 'staff_nda_completion_pct',
        label_ar: 'استكمال عقود وسرية الفريق (NDA)',
        short_label_ar: 'اكتمال NDA',
        unit: '%',
        target: 100,
        weight: 8,
      },
      {
        key: 'client_latest_consent_pct',
        label_ar: 'امتثال العملاء لأحدث إصدار عقود',
        short_label_ar: 'امتثال العملاء',
        unit: '%',
        target: 95,
        weight: 6,
      },
      {
        key: 'verified_contract_files',
        label_ar: 'ملفات عقود وهويات موثقة ومرفقة',
        short_label_ar: 'ملفات موثقة',
        unit: 'ملف',
        target: 10,
        weight: 6,
      },
      {
        key: 'compliance_gaps',
        label_ar: 'ثغرات امتثال أو عقود ناقصة',
        short_label_ar: 'ثغرات امتثال',
        unit: 'ثغرة',
        target: 0,
        weight: -6,
        is_penalty: true,
      },
    ],
    presets: [
      {
        direction: 'BONUS',
        score_delta: 6,
        xp_delta: 90,
        reason_ar: 'إحكام ملفات الامتثال واستكمال توقيعات ومرفقات الفريق بنسبة 100%',
      },
      {
        direction: 'BONUS',
        score_delta: 5,
        xp_delta: 75,
        reason_ar: 'تحديث وإصدار صياغة قانونية محكمة لحماية الملكية الفكرية للمنصة',
      },
      {
        direction: 'PENALTY',
        score_delta: 8,
        xp_delta: 70,
        reason_ar: 'السماح بمباشرة عضو لمهامه دون استكمال توقيع وإرفاق عقد السرية (NDA)',
      },
      {
        direction: 'PENALTY',
        score_delta: 5,
        xp_delta: 45,
        reason_ar: 'تأخر معالجة ملف تدقيق قانوني أو طلب امتثال',
      },
    ],
  },
  MARKETING_GROWTH: {
    profile_key: 'MARKETING_GROWTH',
    label_ar: 'التسويق والنمو واكتساب المشتركين',
    metrics_schema: [
      {
        key: 'paid_conversions',
        label_ar: 'اشتراكات مدفوعة جديدة محققة',
        short_label_ar: 'اشتراكات مدفوعة',
        unit: 'مشترك',
        target: 25,
        weight: 8,
      },
      {
        key: 'roas_multiplier',
        label_ar: 'العائد على الإنفاق الإعلاني (ROAS)',
        short_label_ar: 'عائد ROAS',
        unit: 'x',
        target: 3,
        weight: 7,
      },
      {
        key: 'ambassador_activations',
        label_ar: 'تفعيلات أكواد سفراء العائلات',
        short_label_ar: 'تفعيلات السفراء',
        unit: 'تفعيل',
        target: 15,
        weight: 5,
      },
      {
        key: 'wasted_budget_campaigns',
        label_ar: 'حملات خاسرة بلا إيقاف أو بدون UTM',
        short_label_ar: 'حملات بلا UTM/خاسرة',
        unit: 'مخالفة',
        target: 0,
        weight: -6,
        is_penalty: true,
      },
    ],
    presets: [
      {
        direction: 'BONUS',
        score_delta: 7,
        xp_delta: 110,
        reason_ar:
          'تحقيق نمو اشتراكات مدفوعة بتكلفة استحواذ (CAC) أقل من المستهدف وعائد ROAS مرتفع',
      },
      {
        direction: 'BONUS',
        score_delta: 5,
        xp_delta: 80,
        reason_ar:
          'نجاح حملة سفراء العائلات والمحتوى في جلب مشتركين عضويين بتكلفة صفرية',
      },
      {
        direction: 'PENALTY',
        score_delta: 7,
        xp_delta: 60,
        reason_ar:
          'استنزاف ميزانية إعلانية بعائد سلبي دون إيقاف أو تحسين الحملة في الوقت المناسب',
      },
      {
        direction: 'PENALTY',
        score_delta: 5,
        xp_delta: 40,
        reason_ar: 'إطلاق حملات بدون روابط تتبع UTM أو إصدار أكواد خصم خارج الضوابط',
      },
    ],
  },
  PARTNERSHIPS_B2B: {
    profile_key: 'PARTNERSHIPS_B2B',
    label_ar: 'الشراكات والخزائن والتراخيص المؤسسية (B2B)',
    metrics_schema: [
      {
        key: 'b2b_licenses_closed',
        label_ar: 'عقود تراخيص مؤسسية سنوية (B2B)',
        short_label_ar: 'تراخيص B2B',
        unit: 'عقد',
        target: 2,
        weight: 9,
      },
      {
        key: 'heritage_manuscripts_ingested',
        label_ar: 'مخطوطات وخزائن مستقطبة للمنجم',
        short_label_ar: 'مخطوطات للمنجم',
        unit: 'مخطوط/مصدر',
        target: 20,
        weight: 7,
      },
      {
        key: 'active_diwan_partnerships',
        label_ar: 'اتفاقيات دواوين ونسابين مفعّلة',
        short_label_ar: 'شراكات الدواوين',
        unit: 'شراكة',
        target: 4,
        weight: 5,
      },
      {
        key: 'entitlement_or_nda_breaches',
        label_ar: 'فتح صلاحيات شريك قبل NDA أو تجاوز نطاق',
        short_label_ar: 'تجاوزات NDA/صلاحيات',
        unit: 'مخالفة',
        target: 0,
        weight: -9,
        is_penalty: true,
      },
    ],
    presets: [
      {
        direction: 'BONUS',
        score_delta: 10,
        xp_delta: 150,
        reason_ar:
          'إبرام عقد ترخيص بيانات سنوي (B2B API / Portal) مع جامعة أو منصة بحثية كبرى',
      },
      {
        direction: 'BONUS',
        score_delta: 7,
        xp_delta: 100,
        reason_ar:
          'استقطاب خزانة وثائق عائلية أو مخطوطات نادرة وإيداعها في منجم التفريغ',
      },
      {
        direction: 'PENALTY',
        score_delta: 10,
        xp_delta: 90,
        reason_ar:
          'تفعيل بوابة شريك خارجي قبل توثيق عقد السرية (NDA) أو منحه صلاحيات أوسع من عقده',
      },
      {
        direction: 'PENALTY',
        score_delta: 5,
        xp_delta: 45,
        reason_ar: 'ركود ملفات التفاوض المؤسسية أو تأخر متابعة تجديد عقد شريك',
      },
    ],
  },
  CYBERSECURITY_OPS: {
    profile_key: 'CYBERSECURITY_OPS',
    label_ar: 'الأمن السيبراني وحماية الأصول السيادية',
    metrics_schema: [
      {
        key: 'daily_checklist_pct',
        label_ar: 'الالتزام بالتشيك ليست الأمني اليومي',
        short_label_ar: 'التشيك ليست اليومي',
        unit: '%',
        target: 100,
        weight: 9,
      },
      {
        key: 'verified_backups_pct',
        label_ar: 'نجاح النسخ الاحتياطي وفحص الاستعادة',
        short_label_ar: 'النسخ والاستعادة',
        unit: '%',
        target: 100,
        weight: 8,
      },
      {
        key: 'scraping_threats_mitigated',
        label_ar: 'محاولات كشط وهجمات تم إحباطها',
        short_label_ar: 'تهديدات مصدودة',
        unit: 'عملية صد',
        target: 5,
        weight: 5,
      },
      {
        key: 'missed_checks_or_incidents',
        label_ar: 'أيام فحص ساقطة أو ثغرات/تسريبات غير مرصودة',
        short_label_ar: 'أيام ساقطة/ثغرات',
        unit: 'مخالفة جسيمة',
        target: 0,
        weight: -10,
        is_penalty: true,
      },
    ],
    presets: [
      {
        direction: 'BONUS',
        score_delta: 8,
        xp_delta: 120,
        reason_ar:
          'انضباط يومي 100% في التشيك ليست الأمني والنسخ الاحتياطي واختبار الاستعادة طوال الشهر',
      },
      {
        direction: 'BONUS',
        score_delta: 7,
        xp_delta: 110,
        reason_ar:
          'رصد وإحباط محاولة كشط آلي (Scraping) أو هجوم سيبراني استباقياً وتحصين الثغرة',
      },
      {
        direction: 'PENALTY',
        score_delta: 9,
        xp_delta: 80,
        reason_ar:
          'تفويت اعتماد التشيك ليست الأمني اليومي أو إهمال تنبيه نسخ احتياطي لأكثر من 24 ساعة',
      },
      {
        direction: 'PENALTY',
        score_delta: 12,
        xp_delta: 110,
        reason_ar:
          'استمرار نشاط Scraping آلي دون حظر أو ترك مفتاح API / ثغرة حرجة بلا معالجة',
      },
    ],
  },
  EXECUTIVE_SOVEREIGN: {
    profile_key: 'EXECUTIVE_SOVEREIGN',
    label_ar: 'القيادة والتصديق السيادي',
    metrics_schema: [
      {
        key: 'sovereign_decisions',
        label_ar: 'قرارات التصديق السيادي لشجرة آدم',
        short_label_ar: 'قرارات تصديق',
        unit: 'تصديق',
        target: 20,
        weight: 8,
      },
      {
        key: 'sovereign_books_directed',
        label_ar: 'مصادر موجهة سيادياً لمنجم التفريغ',
        short_label_ar: 'كتب موجهة',
        unit: 'مجلد',
        target: 15,
        weight: 6,
      },
      {
        key: 'governance_reviews',
        label_ar: 'اعتمادات الحوكمة والأداء المنجزة',
        short_label_ar: 'اعتمادات حوكمة',
        unit: 'قرار',
        target: 5,
        weight: 6,
      },
      {
        key: 'pending_sovereign_backlog',
        label_ar: 'مقترحات سيادية متأخرة بالطابور',
        short_label_ar: 'بانتظار التصديق',
        unit: 'مقترح',
        target: 0,
        weight: -3,
        is_penalty: true,
      },
    ],
    presets: [
      {
        direction: 'BONUS',
        score_delta: 6,
        xp_delta: 100,
        reason_ar: 'حسم طابور التصديق السيادي وتوجيه المصادر النادرة عالية الأثر',
      },
      {
        direction: 'PENALTY',
        score_delta: 4,
        xp_delta: 35,
        reason_ar: 'تراكم مقترحات التصديق السيادي المعلقة في الطابور',
      },
    ],
  },
};

// =============================================================================
// 2. SAFE VALIDATION & NORMALIZATION HELPERS
// =============================================================================

export function isRoleKpiProfileKey(val: unknown): val is RoleKpiProfileKey {
  return (
    typeof val === 'string' &&
    (ALL_PROFILE_KEYS as string[]).includes(val.trim().toUpperCase())
  );
}

/**
 * Strictly validates that an optional external reference URL uses http:// or https://.
 * Rejects javascript:, data:, vbscript:, or malformed strings.
 */
export function sanitizeSafeHttpUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function toFiniteNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/,/g, '').replace(/[^\d.-]/g, '').trim();
    if (!cleaned) return fallback;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function normText(s?: string | null): string {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function normalizeRoleKpiProfiles(
  rawProfiles: unknown
): Record<RoleKpiProfileKey, RoleKpiProfileDefinition> {
  const merged: Record<RoleKpiProfileKey, RoleKpiProfileDefinition> = {
    ...DEFAULT_ROLE_KPI_PROFILES,
  };
  if (!rawProfiles || typeof rawProfiles !== 'object' || Array.isArray(rawProfiles)) {
    return merged;
  }

  for (const key of ALL_PROFILE_KEYS) {
    const candidate = (rawProfiles as Record<string, unknown>)[key];
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      continue;
    }
    const obj = candidate as Record<string, unknown>;
    const fallback = DEFAULT_ROLE_KPI_PROFILES[key];

    const rawSchema = Array.isArray(obj.metrics_schema) ? obj.metrics_schema : [];
    const parsedSchema: RoleKpiMetricSchemaItem[] = rawSchema
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((item) => {
        const k = String(item.key || '').trim();
        const label = String(item.label_ar || k).trim();
        const weight = toFiniteNumber(item.weight, 5);
        return {
          key: k,
          label_ar: label,
          short_label_ar: getShortMetricLabel(k, label),
          unit: String(item.unit || '').trim(),
          target: Math.max(0, toFiniteNumber(item.target, 0)),
          weight,
          is_penalty: Boolean(item.is_penalty ?? weight < 0),
        };
      })
      .filter((item) => Boolean(item.key));

    const rawPresets = Array.isArray(obj.presets) ? obj.presets : [];
    const parsedPresets: RoleKpiPresetItem[] = rawPresets
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((p) => {
        const dirRaw = String(p.direction || 'BONUS').trim().toUpperCase();
        return {
          direction: (dirRaw === 'PENALTY' ? 'PENALTY' : 'BONUS') as 'BONUS' | 'PENALTY',
          score_delta: Math.max(1, Math.round(Math.abs(toFiniteNumber(p.score_delta, 5)))),
          xp_delta: p.xp_delta != null ? Math.max(0, Math.round(toFiniteNumber(p.xp_delta, 0))) : undefined,
          reason_ar: String(p.reason_ar || p.reason || '').trim(),
        };
      })
      .filter((p) => Boolean(p.reason_ar));

    merged[key] = {
      profile_key: key,
      label_ar: String(obj.label_ar || fallback.label_ar).trim(),
      metrics_schema: parsedSchema.length > 0 ? parsedSchema : fallback.metrics_schema,
      presets: parsedPresets.length > 0 ? parsedPresets : fallback.presets,
    };
  }

  return merged;
}

export function normalizeSavedRoleMetrics(
  rawSaved: unknown
): Record<string, SavedRoleMetricEntry> {
  const out: Record<string, SavedRoleMetricEntry> = {};
  if (!rawSaved || typeof rawSaved !== 'object') return out;

  const ingestItem = (fallbackKey: string, val: unknown) => {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return;
    const obj = val as Record<string, unknown>;
    const rawMetrics =
      (obj.metrics as Record<string, unknown> | undefined) ||
      (obj.metrics_json as Record<string, unknown> | undefined) ||
      obj;
    const metrics: Record<string, number> = {};
    const reservedKeys = new Set([
      'id',
      'member_id',
      'staff_id',
      'member_key',
      'member_email',
      'staff_email',
      'email',
      'member_name',
      'staff_name',
      'period_month',
      'role_profile_key',
      'profile_key',
      'reference_url',
      'evidence_url',
      'evidence_note',
      'note',
      'updated_at',
      'updated_by',
      'created_at',
      'metrics',
      'metrics_json',
    ]);

    if (rawMetrics && typeof rawMetrics === 'object' && !Array.isArray(rawMetrics)) {
      for (const [mk, mv] of Object.entries(rawMetrics)) {
        if (reservedKeys.has(mk)) continue;
        if (mv === null || mv === undefined || mv === '') continue;
        const num = toFiniteNumber(mv, Number.NaN);
        if (Number.isFinite(num) && num >= 0) {
          metrics[mk] = num;
        }
      }
    }

    const memberId = String(obj.member_id ?? obj.staff_id ?? obj.member_key ?? fallbackKey).trim();
    const memberEmail = String(obj.member_email ?? obj.staff_email ?? obj.email ?? '').trim().toLowerCase();
    const memberName = String(obj.member_name ?? obj.staff_name ?? '').trim();
    const profileRaw = String(obj.role_profile_key ?? obj.profile_key ?? 'RESEARCH').trim().toUpperCase();
    const roleProfileKey: RoleKpiProfileKey = isRoleKpiProfileKey(profileRaw)
      ? profileRaw
      : 'RESEARCH';

    const entry: SavedRoleMetricEntry = {
      member_id: memberId,
      member_email: memberEmail,
      member_name: memberName,
      period_month: String(obj.period_month ?? '').trim(),
      role_profile_key: roleProfileKey,
      metrics,
      reference_url: sanitizeSafeHttpUrl(String(obj.reference_url ?? obj.evidence_url ?? '')),
      evidence_note: String(obj.evidence_note ?? obj.note ?? '').trim() || undefined,
      updated_at: String(obj.updated_at ?? '').trim() || undefined,
      updated_by: String(obj.updated_by ?? '').trim() || undefined,
    };

    const key = normText(memberId || memberEmail || fallbackKey);
    if (key) out[key] = entry;
    if (memberEmail) out[normText(memberEmail)] = entry;
  };

  if (Array.isArray(rawSaved)) {
    rawSaved.forEach((item, idx) => ingestItem(`row_${idx}`, item));
  } else {
    for (const [k, v] of Object.entries(rawSaved as Record<string, unknown>)) {
      ingestItem(k, v);
    }
  }

  return out;
}

// =============================================================================
// 3. ROLE -> KPI PROFILE RESOLVER
// =============================================================================

export function resolveMemberRoleKpiProfile(
  member: Pick<TeamMemberRecord, 'role' | 'permissions' | 'name' | 'email'>
): RoleKpiProfileKey {
  const role = normText(member.role);
  const perms = (member.permissions || []).map((p) => normText(p)).join(' | ');
  const email = normText(member.email);
  const name = normText(member.name);

  // 1. Executive Sovereign (Maestro / General Manager)
  if (
    role.includes('مايسترو') ||
    role.includes('مدير عام') ||
    role.includes('المدير العام') ||
    role.includes('maestro') ||
    role.includes('general_manager') ||
    role.includes('super_admin')
  ) {
    return 'EXECUTIVE_SOVEREIGN';
  }

  // 2. Legal & Compliance Director
  if (
    role.includes('القانونية') ||
    role.includes('قانون') ||
    role.includes('امتثال') ||
    role.includes('إمتثال') ||
    role.includes('legal') ||
    role.includes('compliance')
  ) {
    return 'LEGAL_COMPLIANCE';
  }

  // 2B. Marketing & Growth Director
  if (
    role.includes('تسويق') ||
    role.includes('التسويق') ||
    role.includes('النمو') ||
    role.includes('marketing') ||
    role.includes('growth')
  ) {
    return 'MARKETING_GROWTH';
  }

  // 2C. Public Relations & Institutional Partnerships Director (`مدير العلاقات العامة` / legacy `مدير الشراكات والتراخيص`)
  if (
    role.includes('العلاقات العامة') ||
    role.includes('علاقات عامة') ||
    role.includes('الشراكات') ||
    role.includes('شراكات') ||
    role.includes('التراخيص') ||
    role.includes('تراخيص') ||
    role.includes('pr_director') ||
    role.includes('partnerships') ||
    role.includes('licensing') ||
    role.includes('b2b')
  ) {
    return 'PARTNERSHIPS_B2B';
  }

  // 2D. Cybersecurity & Sovereign Asset Protection Director
  if (
    role.includes('السيبراني') ||
    role.includes('سيبراني') ||
    role.includes('الأمن') ||
    role.includes('حماية الأصول') ||
    role.includes('cyber') ||
    role.includes('security')
  ) {
    return 'CYBERSECURITY_OPS';
  }

  // 3. Central Library & Lake 4 Sources Manager
  if (
    role.includes('أمين المكتبة') ||
    role.includes('امين المكتبة') ||
    role.includes('مكتبة') ||
    role.includes('مصادر') ||
    role.includes('تفريغ') ||
    role.includes('librarian') ||
    role.includes('library')
  ) {
    return 'LIBRARY_SOURCES';
  }

  // 4. CMS Editorial (Knowledge Center Editor / Editorial Manager)
  if (
    role.includes('المركز المعرفي') ||
    role.includes('تحرير') ||
    role.includes('محرر') ||
    role.includes('editorial') ||
    role.includes('cms') ||
    role.includes('content')
  ) {
    return 'CMS_EDITORIAL';
  }

  // 5. Accounting & Finance
  if (
    role.includes('المحاسبة') ||
    role.includes('الحسابات') ||
    role.includes('محاسب') ||
    role.includes('الماليات') ||
    role.includes('مالي') ||
    role.includes('accounting') ||
    role.includes('finance')
  ) {
    return 'ACCOUNTING_FINANCE';
  }

  // 6. Orders & Customer Support
  if (
    role.includes('الطلبات') ||
    role.includes('خدمة العملاء') ||
    role.includes('الدعم') ||
    role.includes('orders') ||
    role.includes('support') ||
    role.includes('customer')
  ) {
    return 'ORDERS_SUPPORT';
  }

  // 7. Research Manager & Specialist Researchers
  if (
    role.includes('بحوث') ||
    role.includes('باحث') ||
    role.includes('research')
  ) {
    return 'RESEARCH';
  }

  // Fallback inspection via permissions & account hints
  if (perms.includes('التسويق') || perms.includes('utm') || perms.includes('roas')) {
    return 'MARKETING_GROWTH';
  }
  if (perms.includes('الشراكات') || perms.includes('تراخيص') || perms.includes('b2b')) {
    return 'PARTNERSHIPS_B2B';
  }
  if (perms.includes('السيبراني') || perms.includes('النسخ الاحتياطي') || perms.includes('scraping')) {
    return 'CYBERSECURITY_OPS';
  }
  if (perms.includes('الامتثال') || perms.includes('الإمتثال') || perms.includes('القانونية')) {
    return 'LEGAL_COMPLIANCE';
  }
  if (perms.includes('المركز المعرفي') || perms.includes('تحرير')) {
    return 'CMS_EDITORIAL';
  }
  if (perms.includes('المحاسبة') || perms.includes('الماليات')) {
    return 'ACCOUNTING_FINANCE';
  }
  if (perms.includes('المكتبة') || perms.includes('مصادر') || perms.includes('منجم التفريغ')) {
    return 'LIBRARY_SOURCES';
  }
  if (
    perms.includes('الطلبات') ||
    perms.includes('خدمة العملاء') ||
    name.includes('طلبات') ||
    email.includes('orders') ||
    email.includes('support')
  ) {
    return 'ORDERS_SUPPORT';
  }
  if (perms.includes('المايسترو') || perms.includes('كامل الصلاحيات')) {
    return 'EXECUTIVE_SOVEREIGN';
  }

  return 'RESEARCH';
}

// =============================================================================
// 4. LOCAL CACHE FALLBACK + SERVER SAVE (`POST /api/v1/juthori/executive/save-role-metrics`)
// =============================================================================

const LOCAL_ROLE_METRICS_STORAGE_KEY = 'juthori_executive_saved_role_metrics_v1';

function buildLocalMetricStorageKey(periodMonth: string, memberId: string): string {
  return `${periodMonth}::${normText(memberId)}`;
}

export function loadLocalSavedRoleMetrics(
  periodMonth: string
): Record<string, SavedRoleMetricEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_ROLE_METRICS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, SavedRoleMetricEntry>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, SavedRoleMetricEntry> = {};
    for (const [k, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== 'object') continue;
      if (entry.period_month && entry.period_month !== periodMonth && !k.startsWith(`${periodMonth}::`)) {
        continue;
      }
      if (entry.member_id) out[normText(entry.member_id)] = entry;
      if (entry.member_email) out[normText(entry.member_email)] = entry;
    }
    return out;
  } catch {
    return {};
  }
}

function persistLocalSavedRoleMetric(entry: SavedRoleMetricEntry): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(LOCAL_ROLE_METRICS_STORAGE_KEY);
    const existing: Record<string, SavedRoleMetricEntry> = raw ? JSON.parse(raw) : {};
    existing[buildLocalMetricStorageKey(entry.period_month, entry.member_id)] = entry;
    window.localStorage.setItem(
      LOCAL_ROLE_METRICS_STORAGE_KEY,
      JSON.stringify(existing)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function lookupSavedRoleMetricsForMember(
  member: Pick<TeamMemberRecord, 'id' | 'canonicalMemberId' | 'email' | 'name'>,
  serverSaved: Record<string, SavedRoleMetricEntry>,
  localSaved: Record<string, SavedRoleMetricEntry>
): SavedRoleMetricEntry | null {
  const candidates = [
    normText(member.id),
    normText(member.canonicalMemberId),
    normText(member.email),
    normText(member.name),
  ].filter(Boolean);

  for (const key of candidates) {
    if (serverSaved[key]) return serverSaved[key];
  }
  for (const key of candidates) {
    if (localSaved[key]) return localSaved[key];
  }
  return null;
}

export async function saveExecutiveRoleMetrics(payload: {
  period_month: string;
  member_id: string;
  member_name: string;
  member_email: string;
  role_profile_key: RoleKpiProfileKey;
  metrics: Record<string, number>;
  reference_url?: string;
  evidence_note?: string;
  actor_name: string;
  actor_email: string;
  actor_role: string;
}): Promise<{
  ok: boolean;
  savedEntry?: SavedRoleMetricEntry;
  persistedRemote?: boolean;
  error?: string;
}> {
  // Sanitize & bound all numeric metrics (0 .. 10,000,000)
  const cleanMetrics: Record<string, number> = {};
  for (const [k, v] of Object.entries(payload.metrics || {})) {
    const key = String(k || '').trim();
    if (!key) continue;
    const n = toFiniteNumber(v, Number.NaN);
    if (Number.isFinite(n)) {
      cleanMetrics[key] = Math.max(0, Math.min(10_000_000, Math.round(n * 100) / 100));
    }
  }

  const rawRefUrl = String(payload.reference_url || '').trim();
  const safeRefUrl = rawRefUrl ? sanitizeSafeHttpUrl(rawRefUrl) : '';
  if (rawRefUrl && !safeRefUrl) {
    return {
      ok: false,
      error: 'الرابط المرجعي غير صالح. يرجى إدخال رابط يبدأ بـ https:// أو http://.',
    };
  }

  const cleanNote = String(payload.evidence_note || '').trim().slice(0, 600);
  const nowIso = new Date().toISOString();

  const savedEntry: SavedRoleMetricEntry = {
    member_id: payload.member_id,
    member_email: payload.member_email.trim().toLowerCase(),
    member_name: payload.member_name,
    period_month: payload.period_month,
    role_profile_key: payload.role_profile_key,
    metrics: cleanMetrics,
    reference_url: safeRefUrl || undefined,
    evidence_note: cleanNote || undefined,
    updated_at: nowIso,
    updated_by: payload.actor_name,
  };

  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_EXECUTIVE_SAVE_ROLE_METRICS_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          period_month: payload.period_month,
          member_id: payload.member_id,
          staff_id: payload.member_id,
          member_key: payload.member_id,
          member_name: payload.member_name,
          staff_name: payload.member_name,
          member_email: savedEntry.member_email,
          staff_email: savedEntry.member_email,
          role_profile_key: payload.role_profile_key,
          profile_key: payload.role_profile_key,
          metrics: cleanMetrics,
          reference_url: safeRefUrl,
          evidence_note: cleanNote,
          actor_name: payload.actor_name,
          actor_email: payload.actor_email,
          actor_role: payload.actor_role,
        }),
        timeoutMs: 12000,
      }
    );

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data && parsed.data.ok !== false) {
      persistLocalSavedRoleMetric(savedEntry);
      return { ok: true, savedEntry, persistedRemote: true };
    }

    // If remote returns a non-OK status, still persist locally so the GM doesn't lose data
    persistLocalSavedRoleMetric(savedEntry);
    return {
      ok: true,
      savedEntry,
      persistedRemote: false,
      error:
        String(parsed.data?.detail ?? parsed.data?.error ?? '').trim() ||
        parsed.error ||
        undefined,
    };
  } catch (err) {
    persistLocalSavedRoleMetric(savedEntry);
    return {
      ok: true,
      savedEntry,
      persistedRemote: false,
      error: err instanceof Error ? err.message : undefined,
    };
  }
}

// =============================================================================
// 5. LIVE ROLE KPI EXTRACTION & POLYMORPHIC SCORE COMPUTATION
// =============================================================================

function extractIsoDay(raw?: string | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  return '';
}

function isWithinRange(
  rawDate: string | null | undefined,
  startDate: string,
  endDate: string
): boolean {
  const day = extractIsoDay(rawDate);
  if (!day) return false;
  if (startDate && day < startDate) return false;
  if (endDate && day > endDate) return false;
  return true;
}

function matchesStaffIdentity(
  member: TeamMemberRecord,
  candidateId?: string | null,
  candidateName?: string | null,
  candidateEmail?: string | null
): boolean {
  const mId = normText(member.id);
  const mCanon = normText(member.canonicalMemberId);
  const mEmail = normText(member.email);
  const mName = normText(member.name);

  const cId = normText(candidateId);
  const cEmail = normText(candidateEmail);
  const cName = normText(candidateName);

  if (cId && (cId === mId || (mCanon && cId === mCanon))) return true;
  if (cEmail && mEmail && cEmail === mEmail) return true;
  if (cName && mName && (cName === mName || cName.includes(mName) || mName.includes(cName))) {
    return true;
  }
  return false;
}

function countAprSourcesInTicketsAndProposals(
  tickets: ResearchTicketData[],
  proposals: AdamStagingProposalRecord[]
): number {
  const uniqueRefs = new Set<string>();
  let fallbackCount = 0;

  for (const t of tickets) {
    const rawSources = String(t.verifiedSources || '').trim();
    const aprMatches = rawSources.match(/APR-SRC-[A-Z0-9_-]+/gi) || [];
    for (const m of aprMatches) uniqueRefs.add(m.toUpperCase());
    if (aprMatches.length === 0 && rawSources.length > 3) {
      fallbackCount += rawSources
        .split(/[\n,،;]+/)
        .map((s) => s.trim())
        .filter(Boolean).length;
    }
    const payloadStr = String(t.studioPayloadJson || '');
    const payloadMatches = payloadStr.match(/APR-SRC-[A-Z0-9_-]+/gi) || [];
    for (const m of payloadMatches) uniqueRefs.add(m.toUpperCase());
  }

  for (const p of proposals) {
    const raw = JSON.stringify(p);
    const matches = raw.match(/APR-SRC-[A-Z0-9_-]+/gi) || [];
    for (const m of matches) uniqueRefs.add(m.toUpperCase());
  }

  return uniqueRefs.size + fallbackCount;
}

export function computeMemberRoleKpis(params: {
  member: TeamMemberRecord;
  allStaff: TeamMemberRecord[];
  periodMonth: string;
  startDate: string;
  endDate: string;
  profiles: Record<RoleKpiProfileKey, RoleKpiProfileDefinition>;
  savedEntry: SavedRoleMetricEntry | null;
  // Research / Sovereign activity already sliced or raw
  memberCompletedTickets: ResearchTicketData[];
  memberAllTickets: ResearchTicketData[];
  memberPeriodProposals: AdamStagingProposalRecord[];
  allPeriodProposals: AdamStagingProposalRecord[];
  allProposals: AdamStagingProposalRecord[];
  memberSlaBreaches: number;
  memberFirstPassApprovalPct: number | null;
  // Knowledge Center
  knowledgeArticles: KnowledgeArticleRecord[];
  // Orders, Support, Charters
  orders: CustomerOrderRecord[];
  supportTickets: SupportTicketRecord[];
  charterRequests: CharterRequestRecord[];
  // Server Overview Snapshots
  accounting: AccountingRoleMetricsInput;
  scientificFactory: ScientificFactoryRoleMetricsInput;
  // Compliance Firestore Snapshot
  compliance?: ExecutiveComplianceSnapshot | null;
  // Enterprise Expansion Live Snapshots (Stage 11)
  marketingOverview?: MarketingOverviewData | null;
  partnershipsOverview?: PartnershipsOverviewData | null;
  cybersecurityOverview?: CybersecurityOverviewData | null;
  // Payroll decisions count in period (for EXECUTIVE_SOVEREIGN governance_reviews)
  periodPayrollDecisionsCount: number;
}): {
  roleProfileKey: RoleKpiProfileKey;
  roleProfile: RoleKpiProfileDefinition;
  kpis: ComputedRoleKpiItem[];
  roleKpiBonusPoints: number;
  roleKpiPenaltyPoints: number;
  roleMetricsSummary: string;
  referenceUrl: string;
  evidenceNote: string;
} {
  const {
    member,
    allStaff,
    startDate,
    endDate,
    profiles,
    savedEntry,
    memberCompletedTickets,
    memberAllTickets,
    memberPeriodProposals,
    allPeriodProposals,
    allProposals,
    memberSlaBreaches,
    memberFirstPassApprovalPct,
    knowledgeArticles,
    orders,
    supportTickets,
    charterRequests,
    accounting,
    scientificFactory,
    compliance,
    marketingOverview,
    partnershipsOverview,
    cybersecurityOverview,
    periodPayrollDecisionsCount,
  } = params;

  const roleProfileKey = resolveMemberRoleKpiProfile(member);
  const roleProfile =
    profiles[roleProfileKey] || DEFAULT_ROLE_KPI_PROFILES[roleProfileKey];

  // Compute live automatic values for each metric key of this role
  const autoMap: Record<string, number> = {};

  if (roleProfileKey === 'RESEARCH') {
    const nowMs = Date.now();
    // Include open overdue tickets past 72h SLA alongside completed SLA breaches
    const openOverdue = memberAllTickets.filter((t) => {
      const st = String(t.status || '').toUpperCase();
      const stage = String(t.lifecycleStage || '').toUpperCase();
      const closed =
        stage === 'RESOLVED' ||
        stage === 'CLOSED' ||
        st === 'RESOLVED' ||
        st === 'CLOSED' ||
        st === 'COMPLETED' ||
        st === 'LINEAGE_FOUND' ||
        st === 'CLOSED_AND_ENRICHED' ||
        st === 'EXPORTED_ADAM_PRIME';
      if (closed) return false;
      const startMs = Date.parse(t.openedAt || t.createdAt || '');
      if (Number.isNaN(startMs)) return false;
      const capHrs =
        t.priorityTag === 'PRIORITY_REGISTRAR' ||
        t.ticketCategory === 'P1_CUSTOMER_SEARCH'
          ? 48
          : 72;
      return (nowMs - startMs) / (1000 * 60 * 60) > capHrs;
    }).length;

    autoMap.tickets_completed = memberCompletedTickets.length;
    autoMap.first_pass_approval_pct =
      memberFirstPassApprovalPct !== null ? memberFirstPassApprovalPct : 0;
    autoMap.sources_linked = countAprSourcesInTicketsAndProposals(
      memberCompletedTickets,
      memberPeriodProposals
    );
    autoMap.sla_breaches = memberSlaBreaches + openOverdue;
  } else if (roleProfileKey === 'LIBRARY_SOURCES') {
    autoMap.duplicates_resolved = Math.max(
      0,
      scientificFactory.clusters_multi_source_merged || 0
    );
    autoMap.adam_geo_tribe_links = Math.max(
      0,
      scientificFactory.clusters_linked_to_adam || 0
    );
    autoMap.sources_added_enriched = Math.max(
      0,
      scientificFactory.sovereign_directed_books || 0
    );
    autoMap.lake4_clusters_reviewed = Math.max(
      0,
      scientificFactory.clusters_reviewed_count || 0
    );
  } else if (roleProfileKey === 'CMS_EDITORIAL') {
    const periodPublished = knowledgeArticles.filter(
      (a) =>
        a.status === 'published' &&
        isWithinRange(a.publishDate || a.updatedAt || a.createdAt, startDate, endDate)
    );
    const isCmsDirector =
      normText(member.role).includes('مدير تحرير') ||
      normText(member.role).includes('المركز المعرفي');

    const attributed = periodPublished.filter((a) => {
      if (
        matchesStaffIdentity(member, undefined, a.authorName) ||
        matchesStaffIdentity(member, undefined, a.author) ||
        matchesStaffIdentity(member, undefined, a.editor)
      ) {
        return true;
      }
      // If member is the CMS Director and article is authored by a generic editorial label
      // (not another specific staff member), attribute to CMS editorial oversight.
      if (isCmsDirector) {
        const matchedOther = allStaff.some(
          (other) =>
            other.id !== member.id &&
            !other.isAuthUidBinding &&
            (matchesStaffIdentity(other, undefined, a.authorName) ||
              matchesStaffIdentity(other, undefined, a.author))
        );
        return !matchedOther;
      }
      return false;
    });

    const distinctDomains = new Set<string>();
    let totalViews = 0;
    for (const art of attributed) {
      const domain = String(art.category || art.section || art.filter || '').trim();
      if (domain) distinctDomains.add(domain);
      const ext = art as KnowledgeArticleRecord & {
        views?: number;
        viewsCount?: number;
        readCount?: number;
        reads?: number;
      };
      const v = toFiniteNumber(
        ext.views ?? ext.viewsCount ?? ext.readCount ?? ext.reads ?? 0,
        0
      );
      if (v > 0) totalViews += v;
    }

    autoMap.articles_published = attributed.length;
    autoMap.domains_covered = distinctDomains.size;
    autoMap.total_views = Math.round(totalViews);
    autoMap.external_syndications = 0; // Manual / field-verified via save-role-metrics
  } else if (roleProfileKey === 'ACCOUNTING_FINANCE') {
    // Match actor in overview.accounting.by_actor if available; otherwise use period ledger totals
    let matchedActor: AccountingActorActivity | null = null;
    for (const [actorKey, stats] of Object.entries(accounting.by_actor || {})) {
      if (matchesStaffIdentity(member, undefined, actorKey, actorKey)) {
        matchedActor = stats;
        break;
      }
    }

    const entriesLogged = matchedActor
      ? matchedActor.entries_logged
      : accounting.period_entries_count;
    const docRatePct =
      matchedActor && matchedActor.entries_logged > 0
        ? Math.round((matchedActor.documented / matchedActor.entries_logged) * 100)
        : accounting.documented_rate_pct;
    const undocCount = matchedActor
      ? matchedActor.undocumented
      : accounting.undocumented_period_count;

    autoMap.entries_logged = Math.max(0, entriesLogged || 0);
    autoMap.documented_rate_pct = Math.max(0, Math.min(100, Math.round(docRatePct || 0)));
    autoMap.full_cycle_docs_pct = Math.max(
      0,
      Math.min(100, Math.round(accounting.full_cycle_docs_pct || 0))
    );
    autoMap.undocumented_or_overdue = Math.max(
      0,
      (undocCount || 0) + (accounting.unpaid_overdue_count || 0)
    );
  } else if (roleProfileKey === 'ORDERS_SUPPORT') {
    const nowMs = Date.now();
    const periodOrders = orders.filter((o) =>
      isWithinRange(o.createdAt, startDate, endDate)
    );
    const processedOrdersCount = periodOrders.filter(
      (o) =>
        o.slaStatus === 'مكتملة وتمت تغذية شجرة آدم' ||
        o.slaStatus === 'محولة لآدم برايم' ||
        o.matchStatus === 'enriched_delivered' ||
        o.matchStatus === 'auto_adam_full' ||
        o.accountStatus === 'paid_5_root' ||
        o.accountStatus === 'annual_vip'
    ).length;

    const periodSupport = supportTickets.filter((s) =>
      isWithinRange(s.timestamp, startDate, endDate)
    );
    const resolvedSupportCount = periodSupport.filter(
      (s) => s.status === 'تم الحل'
    ).length;

    const delayedSupport = supportTickets.filter((s) => {
      if (s.status !== 'مفتوح') return false;
      const ts = Date.parse(s.timestamp || '');
      if (Number.isNaN(ts)) return false;
      return (nowMs - ts) / (1000 * 60 * 60) > 24;
    }).length;

    const delayedOrders = orders.filter((o) => {
      const open =
        o.slaStatus === 'جديدة' ||
        o.matchStatus === 'pending_geo_clarification';
      if (!open) return false;
      const ts = Date.parse(o.createdAt || '');
      if (Number.isNaN(ts)) return false;
      return (nowMs - ts) / (1000 * 60 * 60) > 24;
    }).length;

    const totalSupportAndOrders = periodOrders.length + periodSupport.length;
    const totalHandled = processedOrdersCount + resolvedSupportCount;
    const supportSlaPct =
      totalSupportAndOrders > 0
        ? Math.min(100, Math.round((totalHandled / totalSupportAndOrders) * 100))
        : 0;

    const approvedChartersInPeriod = charterRequests.filter(
      (c) =>
        c.status === 'معتمد (شجرتي مفعّلة)' &&
        isWithinRange(c.submittedAt, startDate, endDate)
    ).length;

    autoMap.orders_processed = totalHandled;
    autoMap.support_sla_pct = supportSlaPct;
    autoMap.keeper_charters_handled = approvedChartersInPeriod;
    autoMap.delayed_tickets = delayedSupport + delayedOrders;
  } else if (roleProfileKey === 'LEGAL_COMPLIANCE') {
    const activeNonExemptStaff = allStaff.filter(
      (m) =>
        !m.isAuthUidBinding &&
        m.status !== 'موقوف' &&
        !isExemptFromStaffSigning(m.role)
    );

    const legalDocs = compliance?.legalDocuments || [];
    const consentLogs = compliance?.consentLogs || [];
    const staffFiles = compliance?.staffFiles || [];

    const serviceDocVer =
      legalDocs.find((d) => d.docCode === 'TEAM_SERVICE_AGREEMENT')?.currentVersion || '';
    const ndaDocVer =
      legalDocs.find((d) => d.docCode === 'TEAM_NDA_CONFIDENTIALITY')?.currentVersion || '';

    let staffFullyCompliant = 0;
    for (const sm of activeNonExemptStaff) {
      const smEmail = normText(sm.email);
      const smId = normText(sm.id);
      const hasService = consentLogs.some(
        (l) =>
          l.consentScope === 'STAFF' &&
          l.status === 'SEALED' &&
          l.docCode === 'TEAM_SERVICE_AGREEMENT' &&
          (!serviceDocVer || l.docVersion === serviceDocVer) &&
          (normText(l.userEmail) === smEmail || normText(l.userId) === smId)
      );
      const hasNda = consentLogs.some(
        (l) =>
          l.consentScope === 'STAFF' &&
          l.status === 'SEALED' &&
          l.docCode === 'TEAM_NDA_CONFIDENTIALITY' &&
          (!ndaDocVer || l.docVersion === ndaDocVer) &&
          (normText(l.userEmail) === smEmail || normText(l.userId) === smId)
      );
      if (hasService && hasNda) staffFullyCompliant += 1;
    }

    const staffNdaPct =
      activeNonExemptStaff.length > 0
        ? Math.round((staffFullyCompliant / activeNonExemptStaff.length) * 100)
        : 100;
    const complianceGaps = Math.max(
      0,
      activeNonExemptStaff.length - staffFullyCompliant
    );

    // Client compliance against latest client doc versions
    const latestClientVers = new Map<string, string>();
    for (const doc of legalDocs) {
      if (doc.audience === 'CLIENT' && doc.isActive) {
        latestClientVers.set(doc.docCode, doc.currentVersion);
      }
    }
    const compliantClientEmails = new Set<string>();
    const allLoggedClientEmails = new Set<string>();
    for (const l of consentLogs) {
      if (l.consentScope !== 'CLIENT') continue;
      const key = normText(l.userEmail || l.userId);
      if (!key) continue;
      allLoggedClientEmails.add(key);
      const latestVer = latestClientVers.get(String(l.docCode));
      if (l.status === 'SEALED' && (!latestVer || l.docVersion === latestVer)) {
        compliantClientEmails.add(key);
      }
    }
    const totalCustomersDenominator = Math.max(
      compliance?.trackedCustomersCount || 0,
      allLoggedClientEmails.size
    );
    const clientLatestConsentPct =
      totalCustomersDenominator > 0
        ? Math.min(
            100,
            Math.round((compliantClientEmails.size / totalCustomersDenominator) * 100)
          )
        : 0;

    autoMap.staff_nda_completion_pct = staffNdaPct;
    autoMap.client_latest_consent_pct = clientLatestConsentPct;
    autoMap.verified_contract_files = Math.max(
      staffFiles.length,
      scientificFactory.compliance_uploaded_files_count || 0
    );
    autoMap.compliance_gaps = complianceGaps;
  } else if (roleProfileKey === 'MARKETING_GROWTH') {
    const econ = marketingOverview?.economics;
    const campaigns = marketingOverview?.campaigns || [];
    const wastedOrMissingUtm = campaigns.filter(
      (c) =>
        (!c.utm_source || !c.utm_campaign) ||
        (c.status === 'ACTIVE' && c.spend_usd >= 100 && c.revenue_usd < c.spend_usd * 0.5)
    ).length;

    autoMap.paid_conversions = Math.max(0, econ?.paid_subscribers_count || 0);
    autoMap.roas_multiplier = Math.max(0, Number((econ?.roas_multiplier || 0).toFixed(2)));
    autoMap.ambassador_activations = Math.max(0, econ?.promo_activations_count || 0);
    autoMap.wasted_budget_campaigns = wastedOrMissingUtm;
  } else if (roleProfileKey === 'PARTNERSHIPS_B2B') {
    const summary = partnershipsOverview?.summary;
    const b2bList = partnershipsOverview?.b2b_partners || [];
    const inboundList = partnershipsOverview?.inbound_heritage || [];
    const activeDiwans = inboundList.filter(
      (p) =>
        p.nda_signed ||
        ['SIGNED', 'ACTIVE', 'INGESTED', 'COMPLETED'].includes(
          String(p.negotiation_stage || '').toUpperCase()
        )
    ).length;
    const ndaBreaches = b2bList.filter(
      (p) => p.status === 'ACTIVE' && !p.nda_signed
    ).length;

    autoMap.b2b_licenses_closed = Math.max(0, summary?.active_b2b_licenses || 0);
    autoMap.heritage_manuscripts_ingested = Math.max(
      0,
      summary?.manuscripts_ingested_total || 0
    );
    autoMap.active_diwan_partnerships = activeDiwans;
    autoMap.entitlement_or_nda_breaches = ndaBreaches;
  } else if (roleProfileKey === 'CYBERSECURITY_OPS') {
    const cyber = cybersecurityOverview;
    const backups = cyber?.backups || [];
    const verifiedBackups = backups.filter(
      (b) =>
        String(b.status || '').toUpperCase() === 'SUCCESS' ||
        String(b.restore_drill_status || '').toUpperCase().includes('VERIFIED')
    ).length;
    const verifiedBackupsPct =
      backups.length > 0
        ? Math.round((verifiedBackups / backups.length) * 100)
        : 0;
    const activeBlocks = (cyber?.ip_watchlist || []).filter((r) => r.is_active).length;
    const missedOrModified =
      (cyber && !cyber.today_checklist_signed ? 1 : 0) +
      Math.max(0, cyber?.file_integrity.modified_since_baseline || 0);

    autoMap.daily_checklist_pct = Math.max(
      0,
      Math.min(100, Math.round(cyber?.monthly_checklist_compliance_pct || 0))
    );
    autoMap.verified_backups_pct = verifiedBackupsPct;
    autoMap.scraping_threats_mitigated = activeBlocks;
    autoMap.missed_checks_or_incidents = missedOrModified;
  } else if (roleProfileKey === 'EXECUTIVE_SOVEREIGN') {
    const decidedInPeriod = allPeriodProposals.filter(
      (p) =>
        p.status === 'approved_by_maestro' || p.status === 'rejected_by_maestro'
    ).length;
    const pendingBacklog = Math.max(
      scientificFactory.pending_sovereign_proposals || 0,
      allProposals.filter((p) => p.status === 'pending_maestro').length
    );

    autoMap.sovereign_decisions = decidedInPeriod;
    autoMap.sovereign_books_directed = Math.max(
      0,
      scientificFactory.sovereign_directed_books || 0
    );
    autoMap.governance_reviews = Math.max(0, periodPayrollDecisionsCount);
    autoMap.pending_sovereign_backlog = pendingBacklog;
  }

  // Merge saved overrides & calculate weighted score contributions
  let roleKpiBonusPoints = 0;
  let roleKpiPenaltyPoints = 0;

  const kpis: ComputedRoleKpiItem[] = roleProfile.metrics_schema.map((item) => {
    const autoVal = toFiniteNumber(autoMap[item.key], 0);
    const hasOverride =
      Boolean(savedEntry?.metrics) &&
      Object.prototype.hasOwnProperty.call(savedEntry!.metrics, item.key) &&
      Number.isFinite(savedEntry!.metrics[item.key]);

    const finalVal = hasOverride ? savedEntry!.metrics[item.key] : autoVal;
    const isPenalty = Boolean(item.is_penalty || item.weight < 0);

    let progressPct = 0;
    let pointsDelta = 0;

    if (!isPenalty) {
      const weightAbs = Math.max(0, item.weight);
      if (item.target > 0) {
        const ratio = Math.min(1, Math.max(0, finalVal / item.target));
        progressPct = Math.round(ratio * 100);
        pointsDelta = Math.round(ratio * weightAbs * 10) / 10;
      } else {
        progressPct = finalVal > 0 ? 100 : 0;
        pointsDelta = finalVal > 0 ? weightAbs : 0;
      }
      roleKpiBonusPoints += pointsDelta;
    } else {
      const excess = Math.max(0, finalVal - Math.max(0, item.target));
      const perUnitPenalty = Math.abs(item.weight);
      const rawPenalty = Math.min(25, excess * perUnitPenalty);
      pointsDelta = rawPenalty > 0 ? -Math.round(rawPenalty * 10) / 10 : 0;
      progressPct = excess > 0 ? Math.min(100, Math.round(excess * 20)) : 0;
      roleKpiPenaltyPoints += pointsDelta;
    }

    return {
      key: item.key,
      label_ar: item.label_ar,
      short_label_ar: item.short_label_ar || getShortMetricLabel(item.key, item.label_ar),
      unit: item.unit,
      target: item.target,
      weight: item.weight,
      is_penalty: isPenalty,
      value: finalVal,
      autoValue: autoVal,
      isManualOverride: hasOverride,
      progressPct,
      pointsDelta,
    };
  });

  const roundedBonus = Math.round(roleKpiBonusPoints);
  const roundedPenalty = Math.round(roleKpiPenaltyPoints);

  return {
    roleProfileKey,
    roleProfile,
    kpis,
    roleKpiBonusPoints: roundedBonus,
    roleKpiPenaltyPoints: roundedPenalty,
    roleMetricsSummary: buildRoleMetricsSummary(kpis),
    referenceUrl: sanitizeSafeHttpUrl(savedEntry?.reference_url || ''),
    evidenceNote: savedEntry?.evidence_note || '',
  };
}

/**
 * Formats a member's 4 specialized KPIs into a compact Arabic summary line
 * for payroll decision notes, accounting ledger memos, and Executive Scorecard Excel export.
 * Example: `مقالات: 8 | نطاقات: 4 | مشاهدات: 3400 | إعادة نشر: 2`
 */
export function buildRoleMetricsSummary(kpis: ComputedRoleKpiItem[]): string {
  return kpis
    .map((k) => {
      const formattedVal =
        k.unit === '%'
          ? `${Math.round(k.value)}%`
          : Number.isInteger(k.value)
          ? String(k.value)
          : k.value.toFixed(1);
      return `${k.short_label_ar}: ${formattedVal}`;
    })
    .join(' | ');
}

export function formatKpiValueDisplay(kpi: Pick<ComputedRoleKpiItem, 'value' | 'unit'>): string {
  const numStr = Number.isInteger(kpi.value)
    ? kpi.value.toLocaleString('en-US')
    : kpi.value.toLocaleString('en-US', { maximumFractionDigits: 1 });
  if (kpi.unit === '%') return `${numStr}%`;
  return numStr;
}
