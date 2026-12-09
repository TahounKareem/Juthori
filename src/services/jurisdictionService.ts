import {
  JUTHORI_JURISDICTION_EVALUATE_ROUTING_URL,
  JUTHORI_JURISDICTION_MM_CODES_URL,
  JUTHORI_JURISDICTION_RESEARCHERS_UPSERT_URL,
  JUTHORI_JURISDICTION_TICKET_STATE_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';
import {
  ResearcherJurisdictionScope,
  TeamMemberRecord,
  updateTeamMemberJurisdictionInFirebase,
} from './firestoreService';

import {
  isSovereignExecutiveRole,
  normalizeRole,
} from '../constants/rolesRegistry';
import {
  REST_OF_WORLD_COUNTRY,
  normalizeCountryName,
} from '../data/arabCountries';

// =============================================================================
// 1. STRICT EXECUTIVE VISIBILITY HELPER (المدير العام & المايسترو فقط)
// =============================================================================
export function isExecutiveMaestroOrGM(role?: string | null): boolean {
  return isSovereignExecutiveRole(role);
}

export function isResearchManagerRole(role?: string | null): boolean {
  return normalizeRole(role) === 'مدير البحوث';
}

// =============================================================================
// 2. CANONICAL DUAL JURISDICTION CONSTANTS (GEO × MM CODES)
// =============================================================================
export const JURISDICTION_GEO_COUNTRIES: string[] = [
  'السعودية',
  'مصر',
  'اليمن',
  'العراق',
  'الكويت',
  'الإمارات',
  'قطر',
  'البحرين',
  'سلطنة عمان',
  'الأردن',
  'فلسطين',
  'سوريا',
  'لبنان',
  'السودان',
  'ليبيا',
  'تونس',
  'الجزائر',
  'المغرب',
  'موريتانيا',
  REST_OF_WORLD_COUNTRY,
];

export const DEFAULT_FULL_JURISDICTION_SCOPE: ResearcherJurisdictionScope = {
  all_geo: true,
  geo_countries: [],
  all_mm: true,
  mm_codes: [],
};

export interface JurisdictionMmCodeOption {
  code: string;
  label_ar: string;
  parent_group?: string;
  nodes_count?: number;
}

const FALLBACK_MM_CODES: JurisdictionMmCodeOption[] = [
  { code: 'MM-ADN', label_ar: 'عدنان (مضر وربيعة وقيس عيلان)' },
  { code: 'MM-QHT', label_ar: 'قحطان (كهلان وحمير وقضاعة)' },
  { code: 'MM-QRS', label_ar: 'قريش والأشراف وبنو هاشم' },
  { code: 'MM-TMM', label_ar: 'تميم وبطونها العدنانية' },
  { code: 'MM-QYS', label_ar: 'قيس عيلان (هوازن، سليم، غطفان، عتيبة، مطير)' },
  { code: 'MM-RBA', label_ar: 'ربيعة (عنزة، بكر، تغلب، عبد القيس)' },
  { code: 'MM-AZD', label_ar: 'الأزد (الأنصار، غامد، زهران، شمران، الأزد الشنوءة)' },
  { code: 'MM-MDH', label_ar: 'مذحج (عبيدة، سنحان، عنس، مراد، زبيد)' },
  { code: 'MM-HMD', label_ar: 'همدان (حاشد، بكيل، يام، وادعة)' },
  { code: 'MM-TAY', label_ar: 'طيء (شمر، بنو لام، فضول، آل كثير)' },
  { code: 'MM-QDA', label_ar: 'قضاعة (جهينة، بلي، عذرة، كلب، خولان)' },
  { code: 'MM-HMR', label_ar: 'حمير (قضاعة، يافع، ذو رعين، سيبان)' },
  { code: 'MM-KND', label_ar: 'كندة (السكون، السكاسك، تجيب)' },
  { code: 'MM-SHR', label_ar: 'الأشراف والطالبيون (الحسنيون والحسينيون)' },
  { code: 'MM-OTH', label_ar: 'أنساب وأسر عربية وعامة أخرى' },
];

const LOCAL_JURISDICTION_MAP_KEY = 'juthori_researchers_jurisdiction_map_v1';
const LOCAL_TICKET_STATE_MAP_KEY = 'juthori_jurisdiction_ticket_states_v1';
export const JURISDICTION_TICKET_STATE_SYNC_EVENT =
  'juthori:jurisdiction-ticket-state-sync';

let cachedMmCodes: JurisdictionMmCodeOption[] | null = null;

export function normalizeJurisdictionScope(
  raw?: Partial<ResearcherJurisdictionScope> | null
): ResearcherJurisdictionScope {
  if (!raw) {
    return { ...DEFAULT_FULL_JURISDICTION_SCOPE };
  }
  const geoList = Array.isArray(raw.geo_countries)
    ? Array.from(
        new Set(
          raw.geo_countries
            .map((s) => normalizeCountryName(String(s)))
            .filter(Boolean)
        )
      )
    : [];
  const mmList = Array.isArray(raw.mm_codes)
    ? Array.from(new Set(raw.mm_codes.map((s) => String(s).trim()).filter(Boolean)))
    : [];
  const allGeo =
    typeof raw.all_geo === 'boolean' ? raw.all_geo : geoList.length === 0;
  const allMm =
    typeof raw.all_mm === 'boolean' ? raw.all_mm : mmList.length === 0;
  return {
    all_geo: allGeo,
    geo_countries: allGeo ? [] : geoList,
    all_mm: allMm,
    mm_codes: allMm ? [] : mmList,
  };
}

export function formatJurisdictionBrief(
  scope?: Partial<ResearcherJurisdictionScope> | null
): string {
  const s = normalizeJurisdictionScope(scope);
  const geoPart = s.all_geo
    ? 'كل الدول'
    : s.geo_countries.length <= 2
    ? s.geo_countries.join('، ')
    : `${s.geo_countries.slice(0, 2).join('، ')} +${s.geo_countries.length - 2}`;
  const mmPart = s.all_mm
    ? 'كل رموز MM'
    : s.mm_codes.length <= 2
    ? s.mm_codes.join('، ')
    : `${s.mm_codes.slice(0, 2).join('، ')} +${s.mm_codes.length - 2}`;
  return `${geoPart} · ${mmPart}`;
}

function readLocalJurisdictionMap(): Record<string, ResearcherJurisdictionScope> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_JURISDICTION_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalJurisdictionEntry(
  memberId: string,
  scope: ResearcherJurisdictionScope
): void {
  if (typeof window === 'undefined' || !memberId) return;
  try {
    const map = readLocalJurisdictionMap();
    map[memberId] = scope;
    window.localStorage.setItem(LOCAL_JURISDICTION_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function getEffectiveResearcherScope(
  member?: TeamMemberRecord | null
): ResearcherJurisdictionScope {
  if (!member) return { ...DEFAULT_FULL_JURISDICTION_SCOPE };
  if (member.jurisdictionScope) {
    return normalizeJurisdictionScope(member.jurisdictionScope);
  }
  const localMap = readLocalJurisdictionMap();
  if (localMap[member.id]) {
    return normalizeJurisdictionScope(localMap[member.id]);
  }
  return { ...DEFAULT_FULL_JURISDICTION_SCOPE };
}

// =============================================================================
// 3. LIVE GERMAN BACKEND API: MM CODES & RESEARCHERS UPSERT
// =============================================================================
export async function fetchJurisdictionMmCodes(): Promise<JurisdictionMmCodeOption[]> {
  if (cachedMmCodes && cachedMmCodes.length > 0) {
    return cachedMmCodes;
  }
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_JURISDICTION_MM_CODES_URL, {
      method: 'GET',
      timeoutMs: 10000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data) {
      const rawList = Array.isArray(parsed.data.mm_codes)
        ? parsed.data.mm_codes
        : Array.isArray(parsed.data.codes)
        ? parsed.data.codes
        : Array.isArray(parsed.data.items)
        ? parsed.data.items
        : Array.isArray(parsed.data)
        ? (parsed.data as unknown[])
        : [];
      const normalized: JurisdictionMmCodeOption[] = rawList
        .map((item): JurisdictionMmCodeOption | null => {
          if (typeof item === 'string' && item.trim()) {
            return { code: item.trim(), label_ar: item.trim() };
          }
          if (item && typeof item === 'object') {
            const rec = item as Record<string, unknown>;
            const code = String(
              rec.code || rec.mm_code || rec.id || ''
            ).trim();
            if (!code) return null;
            const label = String(
              rec.label_ar || rec.label || rec.name || rec.title || code
            ).trim();
            return {
              code,
              label_ar: label,
              parent_group: rec.parent_group ? String(rec.parent_group) : undefined,
              nodes_count:
                typeof rec.nodes_count === 'number' ? rec.nodes_count : undefined,
            };
          }
          return null;
        })
        .filter((x): x is JurisdictionMmCodeOption => Boolean(x));

      if (normalized.length > 0) {
        cachedMmCodes = normalized;
        return normalized;
      }
    }
  } catch {
    // Graceful fallback below
  }
  cachedMmCodes = FALLBACK_MM_CODES;
  return FALLBACK_MM_CODES;
}

export async function upsertResearcherJurisdictionOnServer(
  member: TeamMemberRecord,
  scopeOverride?: ResearcherJurisdictionScope
): Promise<{ ok: boolean; error?: string }> {
  const scope = normalizeJurisdictionScope(
    scopeOverride || getEffectiveResearcherScope(member)
  );
  writeLocalJurisdictionEntry(member.id, scope);

  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_JURISDICTION_RESEARCHERS_UPSERT_URL,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        timeoutMs: 10000,
        body: JSON.stringify({
          researcher_id: member.id,
          researcher_name: member.name,
          email: member.email,
          role: member.role,
          status: member.status,
          all_geo: scope.all_geo,
          geo_countries: scope.geo_countries,
          all_mm: scope.all_mm,
          mm_codes: scope.mm_codes,
        }),
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    return {
      ok: parsed.ok,
      error: parsed.ok ? undefined : parsed.error,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'network_error',
    };
  }
}

const initializedManagerIds = new Set<string>();

/**
 * Automatically bootstraps any active `مدير البحوث` account that does not yet have
 * an explicit `jurisdictionScope` to `{ all_geo: true, all_mm: true }`, saves it to
 * Firestore, and syncs it immediately with `/api/v1/juthori/jurisdiction/researchers/upsert`.
 */
export async function initializeExistingResearchManagersJurisdiction(
  staffList: TeamMemberRecord[],
  onPatched?: (updatedMember: TeamMemberRecord) => void
): Promise<void> {
  const managers = (staffList || []).filter(
    (m) => m && m.status !== 'موقوف' && isResearchManagerRole(m.role)
  );
  for (const mgr of managers) {
    if (initializedManagerIds.has(mgr.id)) continue;
    initializedManagerIds.add(mgr.id);

    const hasExplicitScope = Boolean(
      mgr.jurisdictionScope &&
        (typeof mgr.jurisdictionScope.all_geo === 'boolean' ||
          typeof mgr.jurisdictionScope.all_mm === 'boolean')
    );
    const effectiveScope = hasExplicitScope
      ? normalizeJurisdictionScope(mgr.jurisdictionScope)
      : { ...DEFAULT_FULL_JURISDICTION_SCOPE };

    if (!hasExplicitScope) {
      const patched: TeamMemberRecord = {
        ...mgr,
        jurisdictionScope: effectiveScope,
      };
      onPatched?.(patched);
      void updateTeamMemberJurisdictionInFirebase(mgr.id, effectiveScope);
    }

    void upsertResearcherJurisdictionOnServer(mgr, effectiveScope);
  }
}

// =============================================================================
// 4. DUAL ROUTING ENGINE (GEO × MM CODES) + OUT-OF-SCOPE EVALUATION
// =============================================================================
function normalizeArabicGeoToken(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim()
    .toLowerCase();
}

export function normalizeCountryToJurisdictionBucket(
  rawGeo?: string | null
): string {
  const canonical = normalizeCountryName(rawGeo);
  if (canonical === REST_OF_WORLD_COUNTRY) {
    return REST_OF_WORLD_COUNTRY;
  }
  const norm = normalizeArabicGeoToken(canonical);
  if (!norm) return '';
  for (const c of JURISDICTION_GEO_COUNTRIES) {
    if (c === REST_OF_WORLD_COUNTRY) continue;
    const cn = normalizeArabicGeoToken(c);
    if (norm === cn || norm.includes(cn) || cn.includes(norm)) {
      return c;
    }
  }
  if (norm.includes('نجد') || norm.includes('الحجاز') || norm.includes('القصيم') || norm.includes('عسير') || norm.includes('الاحساء') || norm.includes('المملكه')) {
    return 'السعودية';
  }
  if (norm.includes('بغداد') || norm.includes('البصره') || norm.includes('الموصل') || norm.includes('النجف')) {
    return 'العراق';
  }
  if (norm.includes('صنعاء') || norm.includes('حضرموت') || norm.includes('عدن') || norm.includes('تعز')) {
    return 'اليمن';
  }
  if (norm.includes('القاهره') || norm.includes('الصعيد') || norm.includes('الاسكندريه')) {
    return 'مصر';
  }
  if (norm.includes('دمشق') || norm.includes('حلب') || norm.includes('الشام')) {
    return 'سوريا';
  }
  if (norm.includes('عمان') && !norm.includes('الاردن')) {
    return 'سلطنة عمان';
  }
  return REST_OF_WORLD_COUNTRY;
}

export function inferMmCodeFromLineageContext(contextText?: string | null): string {
  const norm = normalizeArabicGeoToken(contextText);
  if (!norm) return '';
  const explicitMmMatch = (contextText || '').match(/\bMM-[A-Z0-9_-]{2,20}\b/i);
  if (explicitMmMatch) return explicitMmMatch[0].toUpperCase();
  if (norm.includes('اشراف') || norm.includes('شريف') || norm.includes('هاشم') || norm.includes('حسين') || norm.includes('حسن')) return 'MM-SHR';
  if (norm.includes('قريش') || norm.includes('كنان')) return 'MM-QRS';
  if (norm.includes('تميم')) return 'MM-TMM';
  if (norm.includes('عتيب') || norm.includes('مطير') || norm.includes('هوازن') || norm.includes('سليم') || norm.includes('قيس')) return 'MM-QYS';
  if (norm.includes('عنزه') || norm.includes('ربيع') || norm.includes('تغلب') || norm.includes('بكر')) return 'MM-RBA';
  if (norm.includes('ازد') || norm.includes('غامد') || norm.includes('زهران') || norm.includes('انصار')) return 'MM-AZD';
  if (norm.includes('قحطان') || norm.includes('مذحج') || norm.includes('عبيد') || norm.includes('سنحان') || norm.includes('بشر')) return 'MM-MDH';
  if (norm.includes('همدان') || norm.includes('يام') || norm.includes('حاشد') || norm.includes('بكيل')) return 'MM-HMD';
  if (norm.includes('شمر') || norm.includes('طي') || norm.includes('لام')) return 'MM-TAY';
  if (norm.includes('قضاع') || norm.includes('جهين') || norm.includes('بلي')) return 'MM-QDA';
  if (norm.includes('حمير') || norm.includes('يافع')) return 'MM-HMR';
  if (norm.includes('كند')) return 'MM-KND';
  if (norm.includes('عدنان') || norm.includes('مضر')) return 'MM-ADN';
  return '';
}

export interface RoutingEvaluationInput {
  geoCountry?: string | null;
  mmCode?: string | null;
  contextText?: string | null;
}

export interface ResearcherScopeMatchResult {
  member: TeamMemberRecord;
  inGeoScope: boolean;
  inMmScope: boolean;
  isFullyInScope: boolean;
  specificityScore: number;
}

export interface RoutingEvaluationOutcome {
  resolvedGeoBucket: string;
  resolvedMmCode: string;
  recommendedManager: TeamMemberRecord | null;
  recommendedMember: TeamMemberRecord | null;
  allManagersEvaluated: ResearcherScopeMatchResult[];
  inScopeManagers: ResearcherScopeMatchResult[];
}

export function getActiveResearchManagers(
  staffList: TeamMemberRecord[]
): TeamMemberRecord[] {
  return (staffList || []).filter(
    (m) => m && m.status !== 'موقوف' && isResearchManagerRole(m.role)
  );
}

export function evaluateMemberMatchesTicketScope(
  member: TeamMemberRecord,
  input: RoutingEvaluationInput
): ResearcherScopeMatchResult {
  const scope = getEffectiveResearcherScope(member);
  const geoBucket = normalizeCountryToJurisdictionBucket(
    input.geoCountry || input.contextText
  );
  const mmCode =
    (input.mmCode || '').trim().toUpperCase() ||
    inferMmCodeFromLineageContext(input.contextText);

  const inGeoScope =
    scope.all_geo ||
    !geoBucket ||
    scope.geo_countries.some(
      (c) => normalizeArabicGeoToken(c) === normalizeArabicGeoToken(geoBucket)
    );

  const inMmScope =
    scope.all_mm ||
    !mmCode ||
    scope.mm_codes.some((c) => c.trim().toUpperCase() === mmCode);

  const isFullyInScope = inGeoScope && inMmScope;

  let specificityScore = 0;
  if (isFullyInScope) {
    specificityScore += 10;
    if (!scope.all_geo && geoBucket) specificityScore += 5;
    if (!scope.all_mm && mmCode) specificityScore += 5;
  }

  return {
    member,
    inGeoScope,
    inMmScope,
    isFullyInScope,
    specificityScore,
  };
}

export function evaluateJurisdictionRoutingLocal(
  staffList: TeamMemberRecord[],
  input: RoutingEvaluationInput
): RoutingEvaluationOutcome {
  const managers = getActiveResearchManagers(staffList);
  const resolvedGeoBucket = normalizeCountryToJurisdictionBucket(
    input.geoCountry || input.contextText
  );
  const resolvedMmCode =
    (input.mmCode || '').trim().toUpperCase() ||
    inferMmCodeFromLineageContext(input.contextText);

  const evaluated = managers.map((m) =>
    evaluateMemberMatchesTicketScope(m, {
      geoCountry: resolvedGeoBucket,
      mmCode: resolvedMmCode,
      contextText: input.contextText,
    })
  );

  const inScope = evaluated
    .filter((r) => r.isFullyInScope)
    .sort((a, b) => {
      if (b.specificityScore !== a.specificityScore) {
        return b.specificityScore - a.specificityScore;
      }
      return (a.member.assignedTickets || 0) - (b.member.assignedTickets || 0);
    });

  const best = inScope[0]?.member || managers[0] || null;
  return {
    resolvedGeoBucket,
    resolvedMmCode,
    recommendedManager: best,
    recommendedMember: best,
    allManagersEvaluated: evaluated,
    inScopeManagers: inScope,
  };
}

export async function evaluateJurisdictionRoutingRemote(
  staffList: TeamMemberRecord[],
  input: RoutingEvaluationInput & { selectedResearcherId?: string }
): Promise<RoutingEvaluationOutcome> {
  const local = evaluateJurisdictionRoutingLocal(staffList, input);
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_JURISDICTION_EVALUATE_ROUTING_URL,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        timeoutMs: 6000,
        body: JSON.stringify({
          geo_country: local.resolvedGeoBucket || input.geoCountry || '',
          mm_code: local.resolvedMmCode || input.mmCode || '',
          selected_researcher_id: input.selectedResearcherId || undefined,
        }),
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data) {
      const serverRecommendedId = String(
        parsed.data.recommended_researcher_id ||
          parsed.data.assigned_researcher_id ||
          ''
      ).trim();
      if (serverRecommendedId) {
        const matchedMgr = getActiveResearchManagers(staffList).find(
          (m) => m.id === serverRecommendedId
        );
        if (matchedMgr) {
          return {
            ...local,
            recommendedManager: matchedMgr,
            recommendedMember: matchedMgr,
          };
        }
      }
    }
  } catch {
    // Fallback to deterministic local evaluation seamlessly
  }
  return local;
}

// =============================================================================
// 5. LIVE TICKET WORKFLOW STATE TRACKER (4 CLEAR PROGRESS BADGES)
// =============================================================================
export type TicketWorkflowStateCode =
  | 'ASSIGNED_PENDING'
  | 'IN_PROGRESS'
  | 'PENDING_SOVEREIGN_APPROVAL'
  | 'SOVEREIGN_APPROVED';

export interface TicketWorkflowStateRecord {
  entityId: string;
  entityType: 'research_ticket' | 'lake4_cluster' | 'library_source';
  assignedResearcherId?: string;
  assignedResearcherName?: string;
  workflowState: TicketWorkflowStateCode;
  sourceTrackLabelAr?: string;
  geoCountry?: string;
  mmCode?: string;
  overrideOutOfScope?: boolean;
  updatedAt: string;
  updatedBy?: string;
}

export const TICKET_WORKFLOW_BADGE_META: Record<
  TicketWorkflowStateCode,
  {
    label: string;
    labelAr: string;
    shortLabel: string;
    badgeClass: string;
  }
> = {
  ASSIGNED_PENDING: {
    label: '🆕 مسندة بانتظار البدء',
    labelAr: '🆕 مسندة بانتظار البدء',
    shortLabel: 'مسندة بانتظار البدء',
    badgeClass: 'bg-[#F5F1E8] border-[#D8C7B2] text-[#5C4A38]',
  },
  IN_PROGRESS: {
    label: '⏳ قيد التحقيق والعمل',
    labelAr: '⏳ قيد التحقيق والعمل',
    shortLabel: 'قيد التحقيق والعمل',
    badgeClass: 'bg-[#FEF6E6] border-[#DFC492] text-[#9A5B13]',
  },
  PENDING_SOVEREIGN_APPROVAL: {
    label: '👑 مكتملة — أُحيلت لطابور التصديق السيادي',
    labelAr: '👑 مكتملة — أُحيلت لطابور التصديق السيادي',
    shortLabel: 'بانتظار التصديق السيادي',
    badgeClass: 'bg-[#FDF4E7] border-[#D8B979] text-[#8A5A19]',
  },
  SOVEREIGN_APPROVED: {
    label: '✅ معتمدة ومصدّقة في شجرة آدم',
    labelAr: '✅ معتمدة ومصدّقة في شجرة آدم',
    shortLabel: 'مصدّقة في شجرة آدم',
    badgeClass: 'bg-[#ECF6F0] border-[#8EC0A0] text-[#265A3A]',
  },
};

export function getTrackedWorkflowRecord(
  stateMap: Record<string, TicketWorkflowStateRecord>,
  entityId?: string | null
): TicketWorkflowStateRecord | undefined {
  if (!entityId) return undefined;
  const normKey = normalizeTicketStateEntityKey(entityId);
  return normKey ? stateMap[normKey] || stateMap[entityId] : undefined;
}

export function normalizeTicketStateEntityKey(rawId: string): string {
  return String(rawId || '')
    .trim()
    .replace(/^#/, '')
    .toLowerCase();
}

export function readLocalTicketWorkflowStateMap(): Record<
  string,
  TicketWorkflowStateRecord
> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_TICKET_STATE_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalTicketWorkflowStateRecord(
  record: TicketWorkflowStateRecord
): void {
  if (typeof window === 'undefined') return;
  const key = normalizeTicketStateEntityKey(record.entityId);
  if (!key) return;
  try {
    const map = readLocalTicketWorkflowStateMap();
    map[key] = record;
    window.localStorage.setItem(LOCAL_TICKET_STATE_MAP_KEY, JSON.stringify(map));
    window.dispatchEvent(
      new CustomEvent(JURISDICTION_TICKET_STATE_SYNC_EVENT, { detail: record })
    );
  } catch {
    // ignore storage errors
  }
}

export async function fetchAllTicketWorkflowStates(): Promise<
  Record<string, TicketWorkflowStateRecord>
> {
  const localMap = readLocalTicketWorkflowStateMap();
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_JURISDICTION_TICKET_STATE_URL,
      {
        method: 'GET',
        timeoutMs: 8000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data) {
      const merged: Record<string, TicketWorkflowStateRecord> = { ...localMap };
      const rawStates =
        (parsed.data.states as Record<string, unknown>) ||
        (parsed.data.ticket_states as Record<string, unknown>) ||
        (Array.isArray(parsed.data.items) ? parsed.data.items : null);

      const ingest = (entry: Record<string, unknown>, fallbackKey?: string) => {
        const entityId = String(
          entry.entity_id || entry.ticket_id || entry.entityId || fallbackKey || ''
        ).trim();
        if (!entityId) return;
        const normKey = normalizeTicketStateEntityKey(entityId);
        const rawState = String(
          entry.workflow_state || entry.workflowState || entry.status || ''
        )
          .trim()
          .toUpperCase();
        const workflowState: TicketWorkflowStateCode =
          rawState === 'SOVEREIGN_APPROVED'
            ? 'SOVEREIGN_APPROVED'
            : rawState === 'PENDING_SOVEREIGN_APPROVAL'
            ? 'PENDING_SOVEREIGN_APPROVAL'
            : rawState === 'IN_PROGRESS'
            ? 'IN_PROGRESS'
            : 'ASSIGNED_PENDING';

        const serverUpdatedAt = String(
          entry.updated_at || entry.updatedAt || ''
        );
        const localExisting = merged[normKey];
        if (
          localExisting &&
          localExisting.updatedAt &&
          serverUpdatedAt &&
          localExisting.updatedAt > serverUpdatedAt
        ) {
          return;
        }
        merged[normKey] = {
          entityId,
          entityType:
            (entry.entity_type as TicketWorkflowStateRecord['entityType']) ||
            'research_ticket',
          assignedResearcherId: entry.assigned_researcher_id
            ? String(entry.assigned_researcher_id)
            : localExisting?.assignedResearcherId,
          assignedResearcherName: entry.assigned_researcher_name
            ? String(entry.assigned_researcher_name)
            : localExisting?.assignedResearcherName,
          workflowState,
          sourceTrackLabelAr: entry.source_track_label
            ? String(entry.source_track_label)
            : localExisting?.sourceTrackLabelAr,
          geoCountry: entry.geo_country ? String(entry.geo_country) : undefined,
          mmCode: entry.mm_code ? String(entry.mm_code) : undefined,
          updatedAt: serverUpdatedAt || new Date().toISOString(),
          updatedBy: entry.updated_by ? String(entry.updated_by) : undefined,
        };
      };

      if (Array.isArray(rawStates)) {
        rawStates.forEach((item) => {
          if (item && typeof item === 'object') {
            ingest(item as Record<string, unknown>);
          }
        });
      } else if (rawStates && typeof rawStates === 'object') {
        Object.entries(rawStates).forEach(([k, v]) => {
          if (v && typeof v === 'object') {
            ingest(v as Record<string, unknown>, k);
          }
        });
      }

      try {
        window.localStorage.setItem(
          LOCAL_TICKET_STATE_MAP_KEY,
          JSON.stringify(merged)
        );
      } catch {
        // ignore
      }
      return merged;
    }
  } catch {
    // Graceful local cache return
  }
  return localMap;
}

export async function upsertTicketWorkflowState(
  record: Omit<TicketWorkflowStateRecord, 'updatedAt'> & { updatedAt?: string }
): Promise<TicketWorkflowStateRecord> {
  const fullRecord: TicketWorkflowStateRecord = {
    ...record,
    updatedAt: record.updatedAt || new Date().toISOString(),
  };
  writeLocalTicketWorkflowStateRecord(fullRecord);

  try {
    await fetchJuthoriWithTimeout(JUTHORI_JURISDICTION_TICKET_STATE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      timeoutMs: 8000,
      body: JSON.stringify({
        entity_id: fullRecord.entityId,
        entity_type: fullRecord.entityType,
        assigned_researcher_id: fullRecord.assignedResearcherId || null,
        assigned_researcher_name: fullRecord.assignedResearcherName || null,
        workflow_state: fullRecord.workflowState,
        source_track_label: fullRecord.sourceTrackLabelAr || null,
        geo_country: fullRecord.geoCountry || null,
        mm_code: fullRecord.mmCode || null,
        override_out_of_scope: Boolean(fullRecord.overrideOutOfScope),
        updated_by: fullRecord.updatedBy || null,
        updated_at: fullRecord.updatedAt,
      }),
    });
  } catch {
    // Local cache + sync event already applied
  }

  return fullRecord;
}

export function resolveWorkflowStateForEntity(
  entityId: string,
  stateMap: Record<string, TicketWorkflowStateRecord>,
  fallback?: {
    status?: string | null;
    lifecycleStage?: string | null;
    lake4Status?: string | null;
  }
): TicketWorkflowStateCode {
  const normKey = normalizeTicketStateEntityKey(entityId);
  const tracked = normKey ? stateMap[normKey] : undefined;
  if (tracked?.workflowState) {
    return tracked.workflowState;
  }

  const upperStatus = String(fallback?.status || '').toUpperCase();
  const upperStage = String(fallback?.lifecycleStage || '').toUpperCase();
  const upperLake4 = String(fallback?.lake4Status || '').toUpperCase();

  if (
    upperStatus === 'SOVEREIGN_APPROVED' ||
    upperStatus === 'CLOSED_AND_ENRICHED' ||
    upperStatus === 'MERGED_CLOSED' ||
    upperLake4 === 'SOVEREIGN_APPROVED'
  ) {
    return 'SOVEREIGN_APPROVED';
  }
  if (
    upperStatus === 'PENDING_SOVEREIGN_APPROVAL' ||
    upperStage === 'PENDING_SOVEREIGN_APPROVAL' ||
    upperLake4 === 'SENT_TO_SOVEREIGN'
  ) {
    return 'PENDING_SOVEREIGN_APPROVAL';
  }
  if (
    upperStatus === 'INVESTIGATING' ||
    upperStage === 'IN_REVIEW' ||
    upperStage === 'NEEDS_INFO' ||
    upperLake4 === 'VERIFIED_WAITING_ANCHOR'
  ) {
    return 'IN_PROGRESS';
  }
  return 'ASSIGNED_PENDING';
}
