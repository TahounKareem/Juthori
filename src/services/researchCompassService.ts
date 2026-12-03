/**
 * Stage 2 Research Compass, Zero-Cost Local OCR Extraction (PyMuPDF / Tesseract 5 Arabic),
 * Lake 3 Workbench Findings (:Lake3 isolation), and Sovereign Approval Enrichment Service.
 *
 * Connects directly to the official German HTTPS backend (`https://2-28-111-169.sslip.io`).
 */

import {
  JUTHORI_COMPASS_EXTRACT_PAGE_FREE_URL,
  JUTHORI_COMPASS_RECOMMEND_URL,
  JUTHORI_LAKE3_QUEUE_URL,
  JUTHORI_LAKE3_SAVE_FINDING_URL,
  JUTHORI_LINEAGE_SEARCH_URL,
  JUTHORI_SOVEREIGN_APPROVE_ENRICHMENT_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';
import { resolveCentralLibraryActorRole } from './centralLibraryService';
import {
  getInitialAdamTreeGraphNodes,
  matchesFlexibleArabicSearch,
} from '../utils/lineageEngine';

export const LAKE3_WORKBENCH_SYNC_EVENT = 'juthori-lake3-workbench-sync';

export function emitLake3WorkbenchSync(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LAKE3_WORKBENCH_SYNC_EVENT));
  }
}

export type Lake3FindingType =
  | 'READY_FOR_ENRICHMENT'
  | 'VERIFIED_PARTIAL'
  | 'DISPUTED_OPINIONS';

export type Lake3QueueStatusFilter =
  | 'all'
  | 'PENDING_SOVEREIGN_APPROVAL'
  | 'SOVEREIGN_APPROVED'
  | 'RETURNED_TO_LAKE3';

export type SovereignEnrichmentDecision = 'APPROVE' | 'RETURN';

export interface ResearchCompassScoreBreakdown {
  geo: number;
  tribe: number;
  cooccurrence: number;
  text_probe: number;
}

export interface ResearchCompassRecommendation {
  resource_id: string | number;
  short_id: string;
  title: string;
  author: string;
  edition: string;
  publishers: string;
  pub_year: string;
  volumes_count: number;
  total_pages_sum: number;
  total_score: number;
  score_breakdown: ResearchCompassScoreBreakdown;
  reasons: string[];
  is_unindexed_gem: boolean;
  suggested_volume: string | number | null;
  suggested_page: number | null;
  dig_id?: string | number | null;
}

export interface ResearchCompassRecommendRequest {
  family_name: string;
  tribe_hint?: string;
  location_hint?: string;
  ancestors_hints?: string[];
  exclude_titles?: string[];
  limit?: number;
}

export interface ResearchCompassRecommendResponse {
  ok: boolean;
  recommendations: ResearchCompassRecommendation[];
  error?: string;
}

export interface ExtractPageFreeRequest {
  resource_id: string | number;
  volume?: string | number | null;
  dig_id?: string | number | null;
  page: number;
  target_family?: string;
}

export interface ExtractPageFreeResponse {
  ok: boolean;
  engine_used: string;
  full_page_text: string;
  suggested_verbatim_quote: string;
  suggested_lineage_chain: string[];
  suggested_locations: string;
  citation_stamp: string;
  error?: string;
}

export interface SaveLake3FindingRequest {
  ticket_id: string;
  family_name: string;
  project_name?: string;
  finding_type: Lake3FindingType;
  lineage_chain: string[];
  verbatim_quote: string;
  locations?: string;
  researcher_notes?: string;
  researcher_name: string;
  resource_id?: string | number | null;
  dig_id?: string | number | null;
  book_title: string;
  edition?: string;
  volume?: string | number | null;
  printed_page?: string | number | null;
  pdf_page?: number | null;
  submit_for_sovereign_enrichment: boolean;
  target_adam_node_id?: string | null;
  target_adam_node_name?: string | null;
}

export interface SaveLake3FindingResponse {
  ok: boolean;
  finding_id?: string;
  proposal_id?: string | null;
  adam_tree_touched?: boolean;
  status?: string;
  message?: string;
  error?: string;
}

export interface Lake3FindingRecord {
  id: string;
  proposal_id: string;
  finding_id: string;
  ticket_id: string;
  family_name: string;
  project_name: string;
  finding_type: Lake3FindingType;
  status: string;
  lineage_chain: string[];
  verbatim_quote: string;
  locations: string;
  researcher_notes: string;
  researcher_name: string;
  resource_id: string | number | null;
  dig_id: string | number | null;
  book_title: string;
  edition: string;
  volume: string | number | null;
  printed_page: string | number | null;
  pdf_page: number | null;
  target_adam_node_id: string | null;
  target_adam_node_name: string | null;
  sovereign_note?: string | null;
  sovereign_decided_by?: string | null;
  sovereign_decided_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  submit_for_sovereign_enrichment?: boolean;
}

export interface Lake3QueueCounts {
  pending_sovereign_approval: number;
  sovereign_approved: number;
  returned_to_lake3: number;
  total_lake3_findings: number;
}

export interface Lake3QueueResponse {
  ok: boolean;
  sovereign_queue: Lake3FindingRecord[];
  lake3_findings: Lake3FindingRecord[];
  counts: Lake3QueueCounts;
  error?: string;
}

export interface SovereignApproveEnrichmentRequest {
  actor_role: string;
  proposal_id: string;
  decision: SovereignEnrichmentDecision;
  target_adam_node_id?: string | null;
  sovereign_note?: string;
}

export interface SovereignApproveEnrichmentResponse {
  ok: boolean;
  proposal_id?: string;
  decision?: SovereignEnrichmentDecision;
  status?: string;
  message?: string;
  injected_node_id?: string | null;
  error?: string;
}

export interface AdamTreeSearchCandidate {
  id: string;
  name: string;
  parentName?: string;
  arcCode?: string;
  chainPreview?: string;
  source: 'backend' | 'local_tree';
}

function normalizeStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val
      .map((item) => String(item ?? '').trim())
      .filter((s) => s.length > 0);
  }
  if (typeof val === 'string' && val.trim()) {
    return val
      .split(/[←←<>،,|]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim()) {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function normalizeNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const parsed = Number(val);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function normalizeRecommendation(
  raw: Record<string, unknown>,
  idx: number
): ResearchCompassRecommendation {
  const sb =
    raw.score_breakdown && typeof raw.score_breakdown === 'object'
      ? (raw.score_breakdown as Record<string, unknown>)
      : {};
  const rid =
    (raw.resource_id as string | number | undefined) ??
    (raw.id as string | number | undefined) ??
    `rec-${idx}`;
  return {
    resource_id: rid,
    short_id: String(raw.short_id ?? rid ?? ''),
    title: String(raw.title ?? raw.book_title ?? 'مصدر مرجعي غير مسمى').trim(),
    author: String(raw.author ?? '').trim(),
    edition: String(raw.edition ?? '').trim(),
    publishers: String(raw.publishers ?? '').trim(),
    pub_year: String(raw.pub_year ?? '').trim(),
    volumes_count: normalizeNumber(raw.volumes_count, 0),
    total_pages_sum: normalizeNumber(raw.total_pages_sum, 0),
    total_score: Math.max(0, Math.min(100, Math.round(normalizeNumber(raw.total_score, 0)))),
    score_breakdown: {
      geo: Math.round(normalizeNumber(sb.geo, 0)),
      tribe: Math.round(normalizeNumber(sb.tribe, 0)),
      cooccurrence: Math.round(normalizeNumber(sb.cooccurrence, 0)),
      text_probe: Math.round(normalizeNumber(sb.text_probe, 0)),
    },
    reasons: normalizeStringArray(raw.reasons),
    is_unindexed_gem: Boolean(raw.is_unindexed_gem),
    suggested_volume:
      raw.suggested_volume !== undefined && raw.suggested_volume !== null
        ? (raw.suggested_volume as string | number)
        : null,
    suggested_page: normalizeNullableNumber(raw.suggested_page),
    dig_id:
      raw.dig_id !== undefined && raw.dig_id !== null
        ? (raw.dig_id as string | number)
        : null,
  };
}

function normalizeFindingType(val: unknown): Lake3FindingType {
  const s = String(val || '').toUpperCase().trim();
  if (s === 'READY_FOR_ENRICHMENT') return 'READY_FOR_ENRICHMENT';
  if (s === 'DISPUTED_OPINIONS') return 'DISPUTED_OPINIONS';
  return 'VERIFIED_PARTIAL';
}

function normalizeLake3Record(
  raw: Record<string, unknown>,
  idx: number
): Lake3FindingRecord {
  const proposalId = String(
    raw.proposal_id ?? raw.id ?? raw.finding_id ?? `l3-${idx}`
  );
  const findingId = String(raw.finding_id ?? raw.id ?? proposalId);
  return {
    id: proposalId,
    proposal_id: proposalId,
    finding_id: findingId,
    ticket_id: String(raw.ticket_id ?? ''),
    family_name: String(raw.family_name ?? '').trim(),
    project_name: String(raw.project_name ?? '').trim(),
    finding_type: normalizeFindingType(raw.finding_type),
    status: String(raw.status ?? 'SAVED_IN_LAKE3').trim(),
    lineage_chain: normalizeStringArray(raw.lineage_chain),
    verbatim_quote: String(raw.verbatim_quote ?? '').trim(),
    locations: String(raw.locations ?? '').trim(),
    researcher_notes: String(raw.researcher_notes ?? '').trim(),
    researcher_name: String(raw.researcher_name ?? 'باحث مرصد جذوري').trim(),
    resource_id:
      raw.resource_id !== undefined && raw.resource_id !== null
        ? (raw.resource_id as string | number)
        : null,
    dig_id:
      raw.dig_id !== undefined && raw.dig_id !== null
        ? (raw.dig_id as string | number)
        : null,
    book_title: String(raw.book_title ?? raw.title ?? '').trim(),
    edition: String(raw.edition ?? '').trim(),
    volume:
      raw.volume !== undefined && raw.volume !== null
        ? (raw.volume as string | number)
        : null,
    printed_page:
      raw.printed_page !== undefined && raw.printed_page !== null
        ? (raw.printed_page as string | number)
        : null,
    pdf_page: normalizeNullableNumber(raw.pdf_page),
    target_adam_node_id:
      raw.target_adam_node_id !== undefined && raw.target_adam_node_id !== null
        ? String(raw.target_adam_node_id)
        : null,
    target_adam_node_name:
      raw.target_adam_node_name !== undefined &&
      raw.target_adam_node_name !== null
        ? String(raw.target_adam_node_name)
        : null,
    sovereign_note:
      raw.sovereign_note !== undefined && raw.sovereign_note !== null
        ? String(raw.sovereign_note)
        : null,
    sovereign_decided_by:
      raw.sovereign_decided_by !== undefined &&
      raw.sovereign_decided_by !== null
        ? String(raw.sovereign_decided_by)
        : null,
    sovereign_decided_at:
      raw.sovereign_decided_at !== undefined &&
      raw.sovereign_decided_at !== null
        ? String(raw.sovereign_decided_at)
        : null,
    created_at:
      raw.created_at !== undefined && raw.created_at !== null
        ? String(raw.created_at)
        : null,
    updated_at:
      raw.updated_at !== undefined && raw.updated_at !== null
        ? String(raw.updated_at)
        : null,
    submit_for_sovereign_enrichment: Boolean(
      raw.submit_for_sovereign_enrichment
    ),
  };
}

export function getLake3FindingTypeMeta(type: Lake3FindingType): {
  labelAr: string;
  shortLabelAr: string;
  accentClass: string;
} {
  switch (type) {
    case 'READY_FOR_ENRICHMENT':
      return {
        labelAr: 'مكتمل وجاهز لطلب إثراء شجرة آدم',
        shortLabelAr: 'مكتمل وجاهز للإثراء',
        accentClass: 'text-[#2E5239]',
      };
    case 'DISPUTED_OPINIONS':
      return {
        labelAr: 'رصد تعدد/تعارض روايات',
        shortLabelAr: 'تعدد/تعارض روايات',
        accentClass: 'text-[#9A6B2F]',
      };
    case 'VERIFIED_PARTIAL':
    default:
      return {
        labelAr: 'تقييد جزئي موثق ببحيرة المشاريع',
        shortLabelAr: 'تقييد جزئي موثق',
        accentClass: 'text-[#D97757]',
      };
  }
}

export function getLake3StatusMeta(status: string): {
  labelAr: string;
  textClass: string;
} {
  const s = (status || '').toUpperCase().trim();
  if (s === 'PENDING_SOVEREIGN_APPROVAL') {
    return {
      labelAr: 'بانتظار التصديق السيادي ⏳',
      textClass: 'text-[#9A6B2F]',
    };
  }
  if (s === 'SOVEREIGN_APPROVED') {
    return {
      labelAr: 'مُصادق سيادياً ومحقون بشجرة آدم ✓',
      textClass: 'text-[#2E5239]',
    };
  }
  if (s === 'RETURNED_TO_LAKE3') {
    return {
      labelAr: 'مُعاد لبحيرة المشاريع للمراجعة ↩',
      textClass: 'text-[#A84327]',
    };
  }
  return {
    labelAr: 'محفوظ في بحيرة المشاريع (Lake 3)',
    textClass: 'text-[#1F1F1C]/75',
  };
}

/**
 * 1. POST /api/v1/juthori/research-compass/recommend
 */
export async function fetchResearchCompassRecommendations(
  payload: ResearchCompassRecommendRequest,
  signal?: AbortSignal
): Promise<ResearchCompassRecommendResponse> {
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_COMPASS_RECOMMEND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        family_name: payload.family_name.trim(),
        tribe_hint: (payload.tribe_hint || '').trim(),
        location_hint: (payload.location_hint || '').trim(),
        ancestors_hints: (payload.ancestors_hints || [])
          .map((a) => a.trim())
          .filter(Boolean),
        exclude_titles: (payload.exclude_titles || [])
          .map((t) => t.trim())
          .filter(Boolean),
        limit: payload.limit ?? 8,
      }),
      timeoutMs: 20000,
      externalSignal: signal,
    });

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      const serverErr =
        parsed.data && typeof parsed.data.detail === 'string'
          ? parsed.data.detail
          : parsed.data && typeof parsed.data.error === 'string'
          ? parsed.data.error
          : parsed.error;
      return {
        ok: false,
        recommendations: [],
        error: serverErr || 'تعذر جلب ترشيحات بوصلة الاستقصاء العميق من السيرفر.',
      };
    }

    const rawList = Array.isArray(parsed.data.recommendations)
      ? (parsed.data.recommendations as Record<string, unknown>[])
      : [];

    return {
      ok: true,
      recommendations: rawList.map((item, idx) =>
        normalizeRecommendation(item, idx)
      ),
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      recommendations: [],
      error: isAbort
        ? 'تم إلغاء الطلب أو تجاوز المهلة.'
        : 'تعذر الاتصال بمحرك بوصلة الاستقصاء العميق حالياً.',
    };
  }
}

/**
 * 2. POST /api/v1/juthori/research-compass/extract-page-free
 * Zero-cost server-side PyMuPDF / Tesseract 5 Arabic OCR extraction.
 */
export async function extractPageFreeFromServer(
  payload: ExtractPageFreeRequest,
  signal?: AbortSignal
): Promise<ExtractPageFreeResponse> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_COMPASS_EXTRACT_PAGE_FREE_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          resource_id: payload.resource_id,
          volume: payload.volume ?? undefined,
          dig_id: payload.dig_id ?? undefined,
          page: Math.max(1, Math.round(payload.page)),
          target_family: (payload.target_family || '').trim(),
        }),
        timeoutMs: 40000,
        externalSignal: signal,
      }
    );

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      const serverErr =
        parsed.data && typeof parsed.data.detail === 'string'
          ? parsed.data.detail
          : parsed.data && typeof parsed.data.error === 'string'
          ? parsed.data.error
          : parsed.error;
      return {
        ok: false,
        engine_used: '',
        full_page_text: '',
        suggested_verbatim_quote: '',
        suggested_lineage_chain: [],
        suggested_locations: '',
        citation_stamp: '',
        error:
          serverErr ||
          'تعذر استخراج النص من هذه الصفحة عبر المحرك المحلي حالياً.',
      };
    }

    const d = parsed.data;
    const isOk = d.ok !== false;
    return {
      ok: isOk,
      engine_used: String(d.engine_used ?? 'PyMuPDF / Tesseract OCR').trim(),
      full_page_text: String(d.full_page_text ?? '').trim(),
      suggested_verbatim_quote: String(d.suggested_verbatim_quote ?? '').trim(),
      suggested_lineage_chain: normalizeStringArray(d.suggested_lineage_chain),
      suggested_locations: Array.isArray(d.suggested_locations)
        ? d.suggested_locations.map(String).filter(Boolean).join('، ')
        : String(d.suggested_locations ?? '').trim(),
      citation_stamp: String(d.citation_stamp ?? '').trim(),
      error: !isOk
        ? String(d.error ?? d.message ?? 'لم يُستخرج نص قابل للقراءة من الصفحة.')
        : undefined,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      engine_used: '',
      full_page_text: '',
      suggested_verbatim_quote: '',
      suggested_lineage_chain: [],
      suggested_locations: '',
      citation_stamp: '',
      error: isAbort
        ? 'استغرقت عملية القراءة الضوئية وقتاً أطول من المتوقع — يرجى المحاولة مرة أخرى.'
        : 'تعذر الاتصال بمحرك الاستخراج المجاني على السيرفر.',
    };
  }
}

/**
 * 3. POST /api/v1/juthori/lake3-workbench/save-finding
 */
export async function saveLake3FindingToServer(
  payload: SaveLake3FindingRequest
): Promise<SaveLake3FindingResponse> {
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_LAKE3_SAVE_FINDING_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        ticket_id: payload.ticket_id,
        family_name: payload.family_name.trim(),
        project_name: (payload.project_name || '').trim(),
        finding_type: payload.finding_type,
        lineage_chain: payload.lineage_chain
          .map((s) => s.trim())
          .filter(Boolean),
        verbatim_quote: payload.verbatim_quote.trim(),
        locations: (payload.locations || '').trim(),
        researcher_notes: (payload.researcher_notes || '').trim(),
        researcher_name: payload.researcher_name.trim() || 'باحث مرصد جذوري',
        resource_id: payload.resource_id ?? undefined,
        dig_id: payload.dig_id ?? undefined,
        book_title: payload.book_title.trim(),
        edition: (payload.edition || '').trim(),
        volume: payload.volume ?? undefined,
        printed_page: payload.printed_page ?? undefined,
        pdf_page: payload.pdf_page ?? undefined,
        submit_for_sovereign_enrichment: Boolean(
          payload.submit_for_sovereign_enrichment
        ),
        target_adam_node_id: payload.target_adam_node_id || undefined,
        target_adam_node_name: payload.target_adam_node_name || undefined,
      }),
      timeoutMs: 18000,
    });

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      const serverErr =
        parsed.data && typeof parsed.data.detail === 'string'
          ? parsed.data.detail
          : parsed.data && typeof parsed.data.error === 'string'
          ? parsed.data.error
          : parsed.error;
      return {
        ok: false,
        error: serverErr || 'تعذر حفظ التقييد البحثي في بحيرة المشاريع.',
      };
    }

    const d = parsed.data;
    const isOk = d.ok !== false;
    if (isOk) {
      emitLake3WorkbenchSync();
    }

    return {
      ok: isOk,
      finding_id: d.finding_id ? String(d.finding_id) : undefined,
      proposal_id: d.proposal_id ? String(d.proposal_id) : null,
      adam_tree_touched: Boolean(d.adam_tree_touched),
      status: d.status ? String(d.status) : undefined,
      message: d.message ? String(d.message) : undefined,
      error: !isOk
        ? String(d.error ?? d.detail ?? 'تعذر إتمام عملية الحفظ.')
        : undefined,
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر الاتصال بالسيرفر لحفظ التقييد في بحيرة المشاريع.',
    };
  }
}

/**
 * 4. GET /api/v1/juthori/lake3-workbench/queue
 */
export async function fetchLake3WorkbenchQueue(
  params?: {
    ticket_id?: string;
    status?: Lake3QueueStatusFilter;
  },
  signal?: AbortSignal
): Promise<Lake3QueueResponse> {
  try {
    const query = new URLSearchParams();
    if (params?.ticket_id) query.set('ticket_id', params.ticket_id);
    if (params?.status) query.set('status', params.status);
    const qs = query.toString();
    const url = qs ? `${JUTHORI_LAKE3_QUEUE_URL}?${qs}` : JUTHORI_LAKE3_QUEUE_URL;

    const resp = await fetchJuthoriWithTimeout(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      timeoutMs: 15000,
      externalSignal: signal,
    });

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        sovereign_queue: [],
        lake3_findings: [],
        counts: {
          pending_sovereign_approval: 0,
          sovereign_approved: 0,
          returned_to_lake3: 0,
          total_lake3_findings: 0,
        },
        error: parsed.error || 'تعذر جلب طابور بحيرة المشاريع والتصديق السيادي.',
      };
    }

    const d = parsed.data;
    const rawQueue = Array.isArray(d.sovereign_queue)
      ? (d.sovereign_queue as Record<string, unknown>[])
      : [];
    const rawFindings = Array.isArray(d.lake3_findings)
      ? (d.lake3_findings as Record<string, unknown>[])
      : [];

    const normalizedQueue = rawQueue.map((item, idx) =>
      normalizeLake3Record(item, idx)
    );
    const normalizedFindings = rawFindings.map((item, idx) =>
      normalizeLake3Record(item, idx)
    );

    const rawCounts =
      d.counts && typeof d.counts === 'object'
        ? (d.counts as Record<string, unknown>)
        : {};

    const pendingCount = normalizeNumber(
      rawCounts.pending_sovereign_approval ??
        rawCounts.PENDING_SOVEREIGN_APPROVAL ??
        rawCounts.pending,
      normalizedQueue.filter(
        (q) => q.status.toUpperCase() === 'PENDING_SOVEREIGN_APPROVAL'
      ).length
    );

    const approvedCount = normalizeNumber(
      rawCounts.sovereign_approved ??
        rawCounts.SOVEREIGN_APPROVED ??
        rawCounts.approved,
      normalizedQueue.filter(
        (q) => q.status.toUpperCase() === 'SOVEREIGN_APPROVED'
      ).length
    );

    const returnedCount = normalizeNumber(
      rawCounts.returned_to_lake3 ??
        rawCounts.RETURNED_TO_LAKE3 ??
        rawCounts.returned,
      normalizedQueue.filter(
        (q) => q.status.toUpperCase() === 'RETURNED_TO_LAKE3'
      ).length
    );

    return {
      ok: true,
      sovereign_queue: normalizedQueue,
      lake3_findings: normalizedFindings,
      counts: {
        pending_sovereign_approval: pendingCount,
        sovereign_approved: approvedCount,
        returned_to_lake3: returnedCount,
        total_lake3_findings: normalizeNumber(
          rawCounts.total_lake3_findings ?? rawCounts.total,
          normalizedFindings.length
        ),
      },
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      sovereign_queue: [],
      lake3_findings: [],
      counts: {
        pending_sovereign_approval: 0,
        sovereign_approved: 0,
        returned_to_lake3: 0,
        total_lake3_findings: 0,
      },
      error: isAbort
        ? undefined
        : 'تعذر الاتصال بالسيرفر لجلب طابور بحيرة المشاريع.',
    };
  }
}

/**
 * 5. POST /api/v1/juthori/sovereign/approve-enrichment
 * Exclusive to Maestro / General Manager — only APPROVE mutates Adam Tree on server.
 */
export async function submitSovereignEnrichmentDecision(
  payload: SovereignApproveEnrichmentRequest
): Promise<SovereignApproveEnrichmentResponse> {
  try {
    const normalizedRole = resolveCentralLibraryActorRole(payload.actor_role);
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_SOVEREIGN_APPROVE_ENRICHMENT_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          actor_role: normalizedRole,
          proposal_id: payload.proposal_id,
          decision: payload.decision,
          target_adam_node_id: payload.target_adam_node_id || undefined,
          sovereign_note: (payload.sovereign_note || '').trim(),
        }),
        timeoutMs: 18000,
      }
    );

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      const serverErr =
        parsed.data && typeof parsed.data.detail === 'string'
          ? parsed.data.detail
          : parsed.data && typeof parsed.data.error === 'string'
          ? parsed.data.error
          : parsed.error;
      return {
        ok: false,
        error: serverErr || 'تعذر تنفيذ القرار السيادي على السيرفر.',
      };
    }

    const d = parsed.data;
    const isOk = d.ok !== false;
    if (isOk) {
      emitLake3WorkbenchSync();
    }

    return {
      ok: isOk,
      proposal_id: d.proposal_id ? String(d.proposal_id) : payload.proposal_id,
      decision: payload.decision,
      status: d.status ? String(d.status) : undefined,
      message: d.message ? String(d.message) : undefined,
      injected_node_id: d.injected_node_id ? String(d.injected_node_id) : null,
      error: !isOk
        ? String(d.error ?? d.detail ?? 'تعذر اعتماد القرار السيادي.')
        : undefined,
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر الاتصال ببوابة التصديق السيادي على السيرفر.',
    };
  }
}

/**
 * Fast Adam Tree Node Finder for picking `target_adam_node_id` inside Lake 3 Note Card
 * and Sovereign Approval Queue. Combines live German backend search + local Adam Tree fallback.
 */
export async function searchAdamTreeCandidateNodes(
  query: string,
  signal?: AbortSignal
): Promise<AdamTreeSearchCandidate[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];

  const resultsMap = new Map<string, AdamTreeSearchCandidate>();

  // 1. Instant local Adam Tree graph match
  try {
    const localNodes = getInitialAdamTreeGraphNodes();
    for (const node of localNodes) {
      if (matchesFlexibleArabicSearch(node.name, clean)) {
        const key = String(node.node_id);
        if (!resultsMap.has(key)) {
          resultsMap.set(key, {
            id: key,
            name: node.name,
            parentName: node.parent_name,
            arcCode: node.arc_code,
            source: 'local_tree',
          });
        }
        if (resultsMap.size >= 8) break;
      }
    }
  } catch {
    // Ignore local search issues
  }

  // 2. Live backend Adam Tree search via official lineage-search endpoint
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_LINEAGE_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        family_name: clean,
        query: clean,
        limit: 8,
      }),
      timeoutMs: 9000,
      externalSignal: signal,
    });

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data) {
      const d = parsed.data;
      const candidates: Array<Record<string, unknown>> = [];

      if (Array.isArray(d.adam_matches)) {
        candidates.push(...(d.adam_matches as Record<string, unknown>[]));
      }
      if (Array.isArray(d.candidates)) {
        candidates.push(...(d.candidates as Record<string, unknown>[]));
      }
      if (Array.isArray(d.disambiguation_options)) {
        candidates.push(
          ...(d.disambiguation_options as Record<string, unknown>[])
        );
      }
      if (d.adam_node && typeof d.adam_node === 'object') {
        candidates.push(d.adam_node as Record<string, unknown>);
      }
      if (Array.isArray(d.spine)) {
        const spineArr = d.spine as Record<string, unknown>[];
        if (spineArr.length > 0) {
          candidates.push(spineArr[0]);
        }
      }

      for (const item of candidates) {
        const nodeId = String(
          item.adam_node_id ?? item.node_id ?? item.id ?? ''
        ).trim();
        const nodeName = String(
          item.name ?? item.node_name ?? item.entry_name ?? item.title ?? ''
        ).trim();
        if (!nodeId || !nodeName) continue;
        if (!resultsMap.has(nodeId)) {
          const chainArr = Array.isArray(item.lineage_chain)
            ? (item.lineage_chain as unknown[]).map(String).filter(Boolean)
            : Array.isArray(item.spine)
            ? (item.spine as Array<Record<string, unknown>>)
                .map((s) => String(s.name || ''))
                .filter(Boolean)
            : [];
          resultsMap.set(nodeId, {
            id: nodeId,
            name: nodeName,
            parentName: item.parent_name ? String(item.parent_name) : undefined,
            arcCode: item.arc_code ? String(item.arc_code) : undefined,
            chainPreview:
              chainArr.length > 0
                ? chainArr.slice(0, 5).join(' ← ')
                : item.chain_preview
                ? String(item.chain_preview)
                : undefined,
            source: 'backend',
          });
        }
      }
    }
  } catch {
    // Keep local results if backend search times out or aborts
  }

  return Array.from(resultsMap.values()).slice(0, 10);
}
