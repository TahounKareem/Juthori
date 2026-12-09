/**
 * Single Source of Truth for Juthori's 12 Official Team Roles.
 * Strictly clean Arabic labels (zero emojis, zero parenthetical explanations),
 * deterministic ordering (General Manager first, then Maestro), and full
 * backwards-compatible normalization for legacy Firestore / API values.
 */

export type OfficialRoleCode =
  | 'general_manager'
  | 'maestro'
  | 'legal_director'
  | 'marketing_director'
  | 'pr_director'
  | 'cybersecurity_director'
  | 'research_director'
  | 'specialist_researcher'
  | 'librarian'
  | 'accounting_director'
  | 'orders_support_director'
  | 'cms_editorial_director';

export type OfficialRoleTitle =
  | 'المدير العام'
  | 'المايسترو'
  | 'مدير الشئون القانونية'
  | 'مدير التسويق'
  | 'مدير العلاقات العامة'
  | 'مدير الأمن السيبراني'
  | 'مدير البحوث'
  | 'باحث مختص'
  | 'أمين المكتبة'
  | 'مدير المحاسبة'
  | 'مدير إدارة الطلبات وخدمة العملاء'
  | 'مدير تحرير المركز المعرفي';

export interface OfficialRoleDefinition {
  order: number;
  code: OfficialRoleCode;
  titleAr: OfficialRoleTitle;
  kpiProfileKey:
    | 'EXECUTIVE_SOVEREIGN'
    | 'LEGAL_COMPLIANCE'
    | 'MARKETING_GROWTH'
    | 'PARTNERSHIPS_B2B'
    | 'CYBERSECURITY_OPS'
    | 'RESEARCH'
    | 'LIBRARY_SOURCES'
    | 'ACCOUNTING_FINANCE'
    | 'ORDERS_SUPPORT'
    | 'CMS_EDITORIAL';
}

export const OFFICIAL_ROLES_REGISTRY: readonly OfficialRoleDefinition[] = [
  {
    order: 1,
    code: 'general_manager',
    titleAr: 'المدير العام',
    kpiProfileKey: 'EXECUTIVE_SOVEREIGN',
  },
  {
    order: 2,
    code: 'maestro',
    titleAr: 'المايسترو',
    kpiProfileKey: 'EXECUTIVE_SOVEREIGN',
  },
  {
    order: 3,
    code: 'legal_director',
    titleAr: 'مدير الشئون القانونية',
    kpiProfileKey: 'LEGAL_COMPLIANCE',
  },
  {
    order: 4,
    code: 'marketing_director',
    titleAr: 'مدير التسويق',
    kpiProfileKey: 'MARKETING_GROWTH',
  },
  {
    order: 5,
    code: 'pr_director',
    titleAr: 'مدير العلاقات العامة',
    kpiProfileKey: 'PARTNERSHIPS_B2B',
  },
  {
    order: 6,
    code: 'cybersecurity_director',
    titleAr: 'مدير الأمن السيبراني',
    kpiProfileKey: 'CYBERSECURITY_OPS',
  },
  {
    order: 7,
    code: 'research_director',
    titleAr: 'مدير البحوث',
    kpiProfileKey: 'RESEARCH',
  },
  {
    order: 8,
    code: 'specialist_researcher',
    titleAr: 'باحث مختص',
    kpiProfileKey: 'RESEARCH',
  },
  {
    order: 9,
    code: 'librarian',
    titleAr: 'أمين المكتبة',
    kpiProfileKey: 'LIBRARY_SOURCES',
  },
  {
    order: 10,
    code: 'accounting_director',
    titleAr: 'مدير المحاسبة',
    kpiProfileKey: 'ACCOUNTING_FINANCE',
  },
  {
    order: 11,
    code: 'orders_support_director',
    titleAr: 'مدير إدارة الطلبات وخدمة العملاء',
    kpiProfileKey: 'ORDERS_SUPPORT',
  },
  {
    order: 12,
    code: 'cms_editorial_director',
    titleAr: 'مدير تحرير المركز المعرفي',
    kpiProfileKey: 'CMS_EDITORIAL',
  },
] as const;

export const OFFICIAL_ROLE_TITLES: readonly OfficialRoleTitle[] =
  OFFICIAL_ROLES_REGISTRY.map((r) => r.titleAr);

const ROLE_BY_TITLE = new Map<OfficialRoleTitle, OfficialRoleDefinition>(
  OFFICIAL_ROLES_REGISTRY.map((r) => [r.titleAr, r])
);

const ROLE_BY_CODE = new Map<OfficialRoleCode, OfficialRoleDefinition>(
  OFFICIAL_ROLES_REGISTRY.map((r) => [r.code, r])
);

/**
 * Strips emojis, decorative pictographs, and parenthetical notes `(...)` / `（...）`,
 * then collapses whitespace for clean role matching and display.
 */
export function stripRoleDecorations(rawRole?: string | null): string {
  return String(rawRole || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/（[^）]*）/g, ' ')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/[•·|—–-]+$/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ORDINARY_CUSTOMER_ROLE_VALUES = new Set([
  'user',
  'client',
  'customer',
  'member',
  'individual',
  'record_keeper',
  'guest',
  'visitor',
  'عميل',
  'مستخدم',
  'عضو',
  'فرد',
  'أمين سجل',
  'امين سجل',
]);

/**
 * Normalizes any raw/legacy Arabic or English role string (from Firestore, API, or UI)
 * into one of the 12 official clean Arabic staff role titles.
 * Returns `''` (ordinary customer) if empty, undefined, or a standard customer role
 * (`user`, `client`, `customer`, `member`, etc.) — NEVER coerces customers into staff.
 */
export function normalizeRole(rawRole?: string | null): OfficialRoleTitle | '' {
  const cleaned = stripRoleDecorations(rawRole);
  if (!cleaned) return '';

  const lower = cleaned.toLowerCase();
  if (ORDINARY_CUSTOMER_ROLE_VALUES.has(lower) || ORDINARY_CUSTOMER_ROLE_VALUES.has(cleaned)) {
    return '';
  }

  // Direct canonical Arabic match
  if (ROLE_BY_TITLE.has(cleaned as OfficialRoleTitle)) {
    return cleaned as OfficialRoleTitle;
  }

  // Direct canonical English code match
  if (ROLE_BY_CODE.has(lower as OfficialRoleCode)) {
    return ROLE_BY_CODE.get(lower as OfficialRoleCode)!.titleAr;
  }

  // 1. General Manager
  if (
    cleaned === 'مدير عام' ||
    cleaned === 'المدير العام' ||
    lower === 'gm' ||
    lower === 'general_manager' ||
    lower === 'general manager' ||
    cleaned.includes('مدير عام') ||
    cleaned.includes('المدير العام')
  ) {
    return 'المدير العام';
  }

  // 2. Maestro
  if (
    cleaned === 'المايسترو' ||
    cleaned.includes('مايسترو') ||
    lower === 'maestro' ||
    lower === 'super_admin' ||
    lower === 'founder'
  ) {
    return 'المايسترو';
  }

  // 3. Legal Director
  if (
    cleaned === 'مدير الشئون القانونية' ||
    cleaned === 'مدير الشؤون القانونية' ||
    cleaned.includes('القانونية') ||
    cleaned.includes('الشئون القانونية') ||
    cleaned.includes('الشؤون القانونية') ||
    cleaned.includes('امتثال') ||
    cleaned.includes('إمتثال') ||
    lower === 'legal_director' ||
    lower === 'legal' ||
    lower === 'compliance'
  ) {
    return 'مدير الشئون القانونية';
  }

  // 4. Marketing Director
  if (
    cleaned === 'مدير التسويق' ||
    cleaned === 'مدير التسويق والنمو' ||
    cleaned.includes('التسويق') ||
    cleaned.includes('تسويق') ||
    lower === 'marketing_director' ||
    lower === 'marketing' ||
    lower === 'growth'
  ) {
    return 'مدير التسويق';
  }

  // 5. Public Relations & Partnerships Director (maps legacy partnerships_director / مدير الشراكات والتراخيص)
  if (
    cleaned === 'مدير العلاقات العامة' ||
    cleaned === 'مدير الشراكات والتراخيص' ||
    cleaned === 'مدير الشراكات' ||
    cleaned.includes('العلاقات العامة') ||
    cleaned.includes('علاقات عامة') ||
    cleaned.includes('الشراكات') ||
    cleaned.includes('شراكات') ||
    cleaned.includes('التراخيص') ||
    lower === 'pr_director' ||
    lower === 'partnerships_director' ||
    lower === 'partnerships' ||
    lower === 'public_relations' ||
    lower === 'b2b'
  ) {
    return 'مدير العلاقات العامة';
  }

  // 6. Cybersecurity Director
  if (
    cleaned === 'مدير الأمن السيبراني' ||
    cleaned === 'مدير الامن السيبراني' ||
    cleaned === 'الأمن السيبراني' ||
    cleaned.includes('السيبراني') ||
    cleaned.includes('سيبراني') ||
    cleaned.includes('حماية الأصول') ||
    lower === 'cybersecurity_director' ||
    lower === 'cybersecurity' ||
    lower === 'cyber' ||
    lower === 'security'
  ) {
    return 'مدير الأمن السيبراني';
  }

  // 7. Research Director (maps legacy مدير البحوث والأنساب / مدير بحوث)
  if (
    cleaned === 'مدير البحوث' ||
    cleaned === 'مدير البحوث والأنساب' ||
    cleaned === 'مدير بحوث' ||
    cleaned.includes('مدير البحوث') ||
    cleaned.includes('مدير بحوث') ||
    lower === 'research_director' ||
    lower === 'research_manager'
  ) {
    return 'مدير البحوث';
  }

  // 8. Specialist Researcher
  if (
    cleaned === 'باحث مختص' ||
    cleaned === 'باحث' ||
    cleaned.includes('باحث') ||
    lower === 'specialist_researcher' ||
    lower === 'researcher'
  ) {
    return 'باحث مختص';
  }

  // 9. Librarian
  if (
    cleaned === 'أمين المكتبة' ||
    cleaned === 'امين المكتبة' ||
    cleaned.includes('المكتبة') ||
    cleaned.includes('مكتبة') ||
    lower === 'librarian' ||
    lower === 'library'
  ) {
    return 'أمين المكتبة';
  }

  // 10. Accounting Director
  if (
    cleaned === 'مدير المحاسبة' ||
    cleaned === 'مدير المحاسبة والماليات' ||
    cleaned.includes('المحاسبة') ||
    cleaned.includes('محاسب') ||
    cleaned.includes('الماليات') ||
    lower === 'accounting_director' ||
    lower === 'accounting_manager' ||
    lower === 'accounting' ||
    lower === 'finance'
  ) {
    return 'مدير المحاسبة';
  }

  // 11. Orders & Support Director
  if (
    cleaned === 'مدير إدارة الطلبات وخدمة العملاء' ||
    cleaned.includes('الطلبات') ||
    cleaned.includes('خدمة العملاء') ||
    cleaned.includes('الدعم') ||
    lower === 'orders_support_director' ||
    lower === 'orders_support' ||
    lower === 'support' ||
    lower === 'orders'
  ) {
    return 'مدير إدارة الطلبات وخدمة العملاء';
  }

  // 12. CMS Editorial Director
  if (
    cleaned === 'مدير تحرير المركز المعرفي' ||
    cleaned.includes('المركز المعرفي') ||
    cleaned.includes('تحرير') ||
    cleaned.includes('محرر') ||
    lower === 'cms_editorial_director' ||
    lower === 'cms_editorial' ||
    lower === 'editorial' ||
    lower === 'cms'
  ) {
    return 'مدير تحرير المركز المعرفي';
  }

  return '';
}

/**
 * Staff-only normalizer for verified `/team_members` records that must always map
 * to one of the 12 official staff titles.
 */
export function normalizeStaffRole(rawRole?: string | null): OfficialRoleTitle {
  return normalizeRole(rawRole) || 'باحث مختص';
}

/**
 * Checks whether a raw role string represents a valid administrative/staff role
 * (used when scanning generic `users` records to exclude ordinary customers).
 */
export function isRecognizedStaffRoleValue(rawRole?: string | null): boolean {
  const cleaned = stripRoleDecorations(rawRole);
  if (!cleaned) return false;
  const lower = cleaned.toLowerCase();
  if (
    lower === 'customer' ||
    lower === 'client' ||
    lower === 'user' ||
    lower === 'individual' ||
    lower === 'record_keeper' ||
    cleaned === 'عميل' ||
    cleaned === 'مستخدم' ||
    cleaned === 'فرد' ||
    cleaned === 'أمين سجل'
  ) {
    return false;
  }
  if (ROLE_BY_TITLE.has(cleaned as OfficialRoleTitle)) return true;
  if (ROLE_BY_CODE.has(lower as OfficialRoleCode)) return true;
  const keywords = [
    'مدير',
    'مايسترو',
    'باحث',
    'أمين المكتبة',
    'امين المكتبة',
    'شراكات',
    'علاقات عامة',
    'سيبراني',
    'محاسب',
    'تسويق',
    'قانون',
    'امتثال',
    'إمتثال',
    'تحرير',
    'maestro',
    'general_manager',
    'super_admin',
    'director',
    'researcher',
    'research_manager',
    'librarian',
    'accounting',
    'marketing',
    'partnerships',
    'cybersecurity',
    'legal',
    'editorial',
  ];
  return keywords.some((kw) => lower.includes(kw) || cleaned.includes(kw));
}

export function getRoleDefinition(rawRole?: string | null): OfficialRoleDefinition {
  const canonical = normalizeStaffRole(rawRole);
  return ROLE_BY_TITLE.get(canonical) || OFFICIAL_ROLES_REGISTRY[7];
}

export function getRoleCode(rawRole?: string | null): OfficialRoleCode {
  return getRoleDefinition(rawRole).code;
}

export function getRoleSortOrder(rawRole?: string | null): number {
  return getRoleDefinition(rawRole).order;
}

export function isGeneralManagerRole(rawRole?: string | null): boolean {
  return normalizeRole(rawRole) === 'المدير العام';
}

export function isMaestroRole(rawRole?: string | null): boolean {
  return normalizeRole(rawRole) === 'المايسترو';
}

export function isSovereignExecutiveRole(rawRole?: string | null): boolean {
  const r = normalizeRole(rawRole);
  return r === 'المدير العام' || r === 'المايسترو';
}
