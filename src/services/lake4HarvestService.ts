import {
  JUTHORI_LAKE4_CLUSTERS_V2_URL,
  JUTHORI_LAKE4_REVIEW_CLUSTER_URL,
  JUTHORI_LAKE4_RUN_BATCH_URL,
  JUTHORI_LAKE4_SOVEREIGN_DISPATCHED_URL,
  JUTHORI_LAKE4_SOVEREIGN_DISPATCH_URL,
  JUTHORI_LAKE4_STATS_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';
import { emitLake3WorkbenchSync } from './researchCompassService';

export function isSovereignDispatchAuthorized(role: string): boolean {
  const clean = (role || '').trim().toLowerCase();
  return (
    clean.includes('مايسترو') ||
    clean.includes('maestro') ||
    clean.includes('مدير عام') ||
    clean.includes('general_manager')
  );
}

export const LAKE4_HARVEST_SYNC_EVENT = 'juthori-lake4-harvest-sync';

export function dispatchLake4HarvestSync(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LAKE4_HARVEST_SYNC_EVENT));
  }
}

export type Lake4ClusterStatusFilter =
  | 'READY_PROACTIVE'
  | 'VERIFIED_WAITING_ANCHOR'
  | 'SENT_TO_SOVEREIGN'
  | 'ALL';

export type Lake4ReviewAction =
  | 'APPROVE_TO_SOVEREIGN'
  | 'SAVE_VERIFIED_LAKE4'
  | 'DISMISS_NOISE';

export interface Lake4FactoryStats {
  queued_volumes_total: number;
  completed_volumes: number;
  in_progress_volumes: number;
  total_pages_peeled: number;
  total_raw_mentions: number;
  total_clustered_families: number;
  multi_source_corroborated_clusters: number;
  adam_linkable_clusters: number;
  ready_proactive_tickets: number;
  sent_to_sovereign_approval: number;
}

export interface Lake4ClusterEvidence {
  mention_id: string | number;
  resource_id: string;
  dig_id?: string | number | null;
  book_title: string;
  edition?: string | null;
  volume?: string | number | null;
  pdf_page?: number | null;
  verbatim_excerpt: string;
  lineage_chain: string[];
  locations: string[];
  notable_figures: string[];
  historical_years: string[];
}

export interface Lake4ClusterScoreBreakdown {
  multi_source_consensus: number;
  adam_linkability: number;
  lineage_and_geo: number;
  evidence_richness?: number;
  novelty_value: number;
}

export interface Lake4SovereignDispatchedSource {
  resource_id: string;
  book_title?: string | null;
  status?: string | null;
  directed_by?: string | null;
  director_note?: string | null;
  dispatched_at?: string | null;
  mentions_extracted: number;
  pages_peeled?: number;
  total_pages?: number;
  clusters_count?: number;
  volumes_completed?: number;
  volumes_total?: number;
}

export interface Lake4SovereignSummary {
  sovereign_clusters_count: number;
  directed_books: Lake4SovereignDispatchedSource[];
}

export interface Lake4ClusterRecord {
  cluster_key: string;
  display_name: string;
  primary_macro_tribe?: string | null;
  merged_lineage: string[];
  merged_locations: string[];
  sources_count: number;
  mentions_count: number;
  matched_adam_node_id?: string | null;
  matched_adam_node_name?: string | null;
  is_novel_to_alpha: boolean;
  confidence_score: number;
  status?: string | null;
  is_sovereign_direct?: boolean;
  directed_by?: string | null;
  director_note?: string | null;
  sovereign_source_title?: string | null;
  sovereign_resource_id?: string | null;
  score_breakdown: Lake4ClusterScoreBreakdown;
  evidences: Lake4ClusterEvidence[];
}

export interface Lake4StatsResult {
  ok: boolean;
  stats: Lake4FactoryStats;
  error?: string;
}

export interface Lake4ClustersResult {
  ok: boolean;
  clusters: Lake4ClusterRecord[];
  sovereign_summary?: Lake4SovereignSummary;
  total: number;
  limit: number;
  offset: number;
  error?: string;
}

export interface Lake4SovereignDispatchedSourcesResult {
  ok: boolean;
  dispatched_map: Record<string, Lake4SovereignDispatchedSource>;
  error?: string;
}

export interface Lake4SovereignDispatchPayload {
  resource_id: string;
  directed_by: string;
  director_note?: string;
}

export interface Lake4SovereignDispatchResult {
  ok: boolean;
  message?: string;
  dispatched_entry?: Lake4SovereignDispatchedSource;
  error?: string;
}

export interface Lake4RunBatchPayload {
  max_books?: number;
  max_pages_per_book?: number;
  allow_ocr_pages?: number;
}

export interface Lake4RunBatchResult {
  ok: boolean;
  message?: string;
  stats?: Partial<Lake4FactoryStats>;
  books_processed?: number;
  pages_peeled?: number;
  mentions_extracted?: number;
  clusters_updated?: number;
  error?: string;
}

export interface Lake4ReviewClusterPayload {
  cluster_key: string;
  action: Lake4ReviewAction;
  display_name: string;
  lineage_chain: string[];
  locations: string[];
  target_adam_node_id?: string | null;
  target_adam_node_name?: string | null;
  researcher_notes?: string;
  researcher_name: string;
}

export interface Lake4ReviewClusterResult {
  ok: boolean;
  adam_tree_touched: boolean;
  message?: string;
  status?: string;
  proposal_id?: string | null;
  error?: string;
}

export const EMPTY_LAKE4_STATS: Lake4FactoryStats = {
  queued_volumes_total: 0,
  completed_volumes: 0,
  in_progress_volumes: 0,
  total_pages_peeled: 0,
  total_raw_mentions: 0,
  total_clustered_families: 0,
  multi_source_corroborated_clusters: 0,
  adam_linkable_clusters: 0,
  ready_proactive_tickets: 0,
  sent_to_sovereign_approval: 0,
};

function toStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((v) => String(v ?? '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/[|،,؛←]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeStats(raw: Record<string, unknown> | null): Lake4FactoryStats {
  const s =
    raw && typeof raw.stats === 'object' && raw.stats !== null
      ? (raw.stats as Record<string, unknown>)
      : raw || {};
  return {
    queued_volumes_total: Number(s.queued_volumes_total ?? 0) || 0,
    completed_volumes: Number(s.completed_volumes ?? 0) || 0,
    in_progress_volumes: Number(s.in_progress_volumes ?? 0) || 0,
    total_pages_peeled: Number(s.total_pages_peeled ?? 0) || 0,
    total_raw_mentions: Number(s.total_raw_mentions ?? 0) || 0,
    total_clustered_families: Number(s.total_clustered_families ?? 0) || 0,
    multi_source_corroborated_clusters:
      Number(s.multi_source_corroborated_clusters ?? 0) || 0,
    adam_linkable_clusters: Number(s.adam_linkable_clusters ?? 0) || 0,
    ready_proactive_tickets: Number(s.ready_proactive_tickets ?? 0) || 0,
    sent_to_sovereign_approval: Number(s.sent_to_sovereign_approval ?? 0) || 0,
  };
}

function normalizeEvidence(raw: Record<string, unknown>, idx: number): Lake4ClusterEvidence {
  return {
    mention_id:
      raw.mention_id !== undefined && raw.mention_id !== null
        ? (raw.mention_id as string | number)
        : `m_${idx}`,
    resource_id: String(raw.resource_id ?? ''),
    dig_id:
      raw.dig_id !== undefined && raw.dig_id !== null
        ? (raw.dig_id as string | number)
        : null,
    book_title: String(raw.book_title ?? 'مصدر مرجعي غير مسمى'),
    edition: raw.edition ? String(raw.edition) : null,
    volume:
      raw.volume !== undefined && raw.volume !== null
        ? (raw.volume as string | number)
        : '1',
    pdf_page:
      raw.pdf_page !== undefined && raw.pdf_page !== null && Number.isFinite(Number(raw.pdf_page))
        ? Number(raw.pdf_page)
        : null,
    verbatim_excerpt: String(raw.verbatim_excerpt ?? ''),
    lineage_chain: toStringArray(raw.lineage_chain),
    locations: toStringArray(raw.locations),
    notable_figures: toStringArray(raw.notable_figures),
    historical_years: toStringArray(raw.historical_years),
  };
}

function normalizeSovereignBook(
  raw: Record<string, unknown>,
  fallbackResourceId?: string
): Lake4SovereignDispatchedSource {
  const rid = String(raw.resource_id ?? fallbackResourceId ?? '').trim();
  return {
    resource_id: rid,
    book_title:
      raw.book_title || raw.source_title || raw.title
        ? String(raw.book_title ?? raw.source_title ?? raw.title)
        : null,
    status: raw.status ? String(raw.status) : null,
    directed_by: raw.directed_by ? String(raw.directed_by) : null,
    director_note: raw.director_note ? String(raw.director_note) : null,
    dispatched_at:
      raw.dispatched_at || raw.created_at || raw.updated_at
        ? String(raw.dispatched_at ?? raw.created_at ?? raw.updated_at)
        : null,
    mentions_extracted:
      Number(raw.mentions_extracted ?? raw.mentions_count ?? 0) || 0,
    pages_peeled:
      raw.pages_peeled !== undefined && raw.pages_peeled !== null
        ? Number(raw.pages_peeled) || 0
        : undefined,
    total_pages:
      raw.total_pages !== undefined && raw.total_pages !== null
        ? Number(raw.total_pages) || 0
        : undefined,
    clusters_count:
      raw.clusters_count !== undefined && raw.clusters_count !== null
        ? Number(raw.clusters_count) || 0
        : undefined,
    volumes_completed:
      raw.volumes_completed !== undefined && raw.volumes_completed !== null
        ? Number(raw.volumes_completed) || 0
        : undefined,
    volumes_total:
      raw.volumes_total !== undefined && raw.volumes_total !== null
        ? Number(raw.volumes_total) || 0
        : undefined,
  };
}

function normalizeSovereignSummary(
  raw: unknown
): Lake4SovereignSummary | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const rawBooks = Array.isArray(obj.directed_books)
    ? obj.directed_books
    : Array.isArray(obj.books)
    ? obj.books
    : [];
  const directed_books = rawBooks
    .filter((b): b is Record<string, unknown> => Boolean(b) && typeof b === 'object')
    .map((b) => normalizeSovereignBook(b));
  return {
    sovereign_clusters_count:
      Number(obj.sovereign_clusters_count ?? obj.clusters_count ?? 0) || 0,
    directed_books,
  };
}

function normalizeCluster(raw: Record<string, unknown>, idx: number): Lake4ClusterRecord {
  const sb =
    raw.score_breakdown && typeof raw.score_breakdown === 'object'
      ? (raw.score_breakdown as Record<string, unknown>)
      : {};
  const rawEvs = Array.isArray(raw.evidences) ? raw.evidences : [];
  const evidences = rawEvs
    .filter((e): e is Record<string, unknown> => Boolean(e) && typeof e === 'object')
    .map((e, eIdx) => normalizeEvidence(e, eIdx));

  const isSovereignDirect = Boolean(
    raw.is_sovereign_direct ?? raw.sovereign_direct ?? false
  );
  const sovereignTitle =
    raw.sovereign_source_title || raw.directed_source_title || raw.book_title
      ? String(
          raw.sovereign_source_title ??
            raw.directed_source_title ??
            raw.book_title
        )
      : evidences[0]?.book_title || null;

  return {
    cluster_key: String(raw.cluster_key ?? `cluster_${idx}`),
    display_name: String(raw.display_name ?? 'عائلة مرصودة'),
    primary_macro_tribe: raw.primary_macro_tribe
      ? String(raw.primary_macro_tribe)
      : null,
    merged_lineage: toStringArray(raw.merged_lineage),
    merged_locations: toStringArray(raw.merged_locations),
    sources_count: Number(raw.sources_count ?? evidences.length) || 0,
    mentions_count: Number(raw.mentions_count ?? evidences.length) || 0,
    matched_adam_node_id: raw.matched_adam_node_id
      ? String(raw.matched_adam_node_id)
      : null,
    matched_adam_node_name: raw.matched_adam_node_name
      ? String(raw.matched_adam_node_name)
      : null,
    is_novel_to_alpha: Boolean(raw.is_novel_to_alpha),
    confidence_score: Number(raw.confidence_score ?? 0) || 0,
    status: raw.status ? String(raw.status) : null,
    is_sovereign_direct: isSovereignDirect,
    directed_by: raw.directed_by ? String(raw.directed_by) : null,
    director_note: raw.director_note ? String(raw.director_note) : null,
    sovereign_source_title: sovereignTitle,
    sovereign_resource_id: raw.sovereign_resource_id
      ? String(raw.sovereign_resource_id)
      : null,
    score_breakdown: {
      multi_source_consensus: Number(sb.multi_source_consensus ?? 0) || 0,
      adam_linkability: Number(sb.adam_linkability ?? 0) || 0,
      lineage_and_geo: Number(sb.lineage_and_geo ?? 0) || 0,
      evidence_richness:
        sb.evidence_richness !== undefined && sb.evidence_richness !== null
          ? Number(sb.evidence_richness) || 0
          : undefined,
      novelty_value: Number(sb.novelty_value ?? 0) || 0,
    },
    evidences,
  };
}

export async function fetchLake4Stats(
  signal?: AbortSignal
): Promise<Lake4StatsResult> {
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_LAKE4_STATS_URL, {
      method: 'GET',
      timeoutMs: 12000,
      externalSignal: signal,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        stats: EMPTY_LAKE4_STATS,
        error: parsed.error || 'تعذر تحميل إحصائيات منجم Data Lake 4.',
      };
    }
    return {
      ok: true,
      stats: normalizeStats(parsed.data),
    };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, stats: EMPTY_LAKE4_STATS, error: 'aborted' };
    }
    return {
      ok: false,
      stats: EMPTY_LAKE4_STATS,
      error: 'تعذر الاتصال بمحرك منجم Data Lake 4 حالياً.',
    };
  }
}

export async function fetchLake4Clusters(
  params: {
    q?: string;
    status?: Lake4ClusterStatusFilter;
    multi_source_only?: boolean;
    adam_linked_only?: boolean;
    sovereign_only?: boolean;
    limit?: number;
    offset?: number;
  } = {},
  signal?: AbortSignal
): Promise<Lake4ClustersResult> {
  const qs = new URLSearchParams();
  if (params.q && params.q.trim()) qs.set('q', params.q.trim());
  qs.set('status', params.status || 'READY_PROACTIVE');
  qs.set('multi_source_only', params.multi_source_only ? 'true' : 'false');
  qs.set('adam_linked_only', params.adam_linked_only ? 'true' : 'false');
  qs.set('sovereign_only', params.sovereign_only ? 'true' : 'false');
  qs.set('limit', String(params.limit ?? 25));
  qs.set('offset', String(params.offset ?? 0));

  try {
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_LAKE4_CLUSTERS_V2_URL}?${qs.toString()}`,
      {
        method: 'GET',
        timeoutMs: 18000,
        externalSignal: signal,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        clusters: [],
        total: 0,
        limit: params.limit ?? 25,
        offset: params.offset ?? 0,
        error: parsed.error || 'تعذر تحميل عناقيد منجم Data Lake 4.',
      };
    }

    const rawList = Array.isArray(parsed.data.clusters)
      ? parsed.data.clusters
      : Array.isArray(parsed.data.items)
      ? parsed.data.items
      : [];
    const clusters = rawList
      .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object')
      .map((c, idx) => normalizeCluster(c, idx));

    const sovereignSummary = normalizeSovereignSummary(
      parsed.data.sovereign_summary
    );

    return {
      ok: true,
      clusters,
      sovereign_summary: sovereignSummary,
      total: Number(parsed.data.total ?? parsed.data.total_filtered ?? clusters.length) || 0,
      limit: Number(parsed.data.limit ?? params.limit ?? 25) || 25,
      offset: Number(parsed.data.offset ?? params.offset ?? 0) || 0,
    };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        clusters: [],
        total: 0,
        limit: params.limit ?? 25,
        offset: params.offset ?? 0,
        error: 'aborted',
      };
    }
    return {
      ok: false,
      clusters: [],
      total: 0,
      limit: params.limit ?? 25,
      offset: params.offset ?? 0,
      error: 'تعذر الاتصال بمحرك العناقيد في منجم Data Lake 4.',
    };
  }
}

export async function fetchSovereignDispatchedSources(
  signal?: AbortSignal
): Promise<Lake4SovereignDispatchedSourcesResult> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_LAKE4_SOVEREIGN_DISPATCHED_URL,
      {
        method: 'GET',
        timeoutMs: 12000,
        externalSignal: signal,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        dispatched_map: {},
        error: parsed.error || 'تعذر جلب خريطة المصادر الموجهة للمنجم.',
      };
    }

    const dispatched_map: Record<string, Lake4SovereignDispatchedSource> = {};
    const rawMap = parsed.data.dispatched_map;
    if (rawMap && typeof rawMap === 'object' && !Array.isArray(rawMap)) {
      for (const [k, v] of Object.entries(rawMap as Record<string, unknown>)) {
        if (v && typeof v === 'object') {
          const entry = normalizeSovereignBook(v as Record<string, unknown>, k);
          const key = entry.resource_id || k;
          if (key) dispatched_map[key] = entry;
        }
      }
    } else if (Array.isArray(parsed.data.sources) || Array.isArray(parsed.data.items)) {
      const arr = (parsed.data.sources ?? parsed.data.items) as unknown[];
      for (const item of arr) {
        if (item && typeof item === 'object') {
          const entry = normalizeSovereignBook(item as Record<string, unknown>);
          if (entry.resource_id) dispatched_map[entry.resource_id] = entry;
        }
      }
    }

    return { ok: true, dispatched_map };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, dispatched_map: {}, error: 'aborted' };
    }
    return {
      ok: false,
      dispatched_map: {},
      error: 'تعذر الاتصال بمحرك المنجم لجلب المصادر الموجهة.',
    };
  }
}

export async function dispatchSourceToLake4Sovereign(
  payload: Lake4SovereignDispatchPayload
): Promise<Lake4SovereignDispatchResult> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_LAKE4_SOVEREIGN_DISPATCH_URL,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resource_id: payload.resource_id,
          directed_by: payload.directed_by.trim() || 'المايسترو',
          director_note: (payload.director_note || '').trim(),
        }),
        timeoutMs: 25000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        error:
          (parsed.data && typeof parsed.data.detail === 'string'
            ? parsed.data.detail
            : null) ||
          parsed.error ||
          'تعذر توجيه المصدر إلى منجم التفريغ الآلي حالياً.',
      };
    }

    dispatchLake4HarvestSync();
    const rawEntry =
      parsed.data.dispatched_entry &&
      typeof parsed.data.dispatched_entry === 'object'
        ? (parsed.data.dispatched_entry as Record<string, unknown>)
        : parsed.data.record && typeof parsed.data.record === 'object'
        ? (parsed.data.record as Record<string, unknown>)
        : parsed.data;

    return {
      ok: true,
      message:
        typeof parsed.data.message === 'string'
          ? parsed.data.message
          : 'تم إدراج المصدر في المسار السيادي المستقل وبدأ تقشيره فوراً بأولوية قصوى في منجم التفريغ الآلي.',
      dispatched_entry: normalizeSovereignBook(
        {
          ...rawEntry,
          resource_id: payload.resource_id,
          directed_by: rawEntry.directed_by ?? payload.directed_by,
          director_note: rawEntry.director_note ?? payload.director_note,
        },
        payload.resource_id
      ),
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر الاتصال بخادم المنجم لإطلاق التفريغ السيادي.',
    };
  }
}

export async function runLake4HarvestBatch(
  payload: Lake4RunBatchPayload = {
    max_books: 4,
    max_pages_per_book: 150,
    allow_ocr_pages: 6,
  }
): Promise<Lake4RunBatchResult> {
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_LAKE4_RUN_BATCH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        max_books: payload.max_books ?? 4,
        max_pages_per_book: payload.max_pages_per_book ?? 150,
        allow_ocr_pages: payload.allow_ocr_pages ?? 6,
      }),
      timeoutMs: 90000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        error:
          (parsed.data && typeof parsed.data.detail === 'string'
            ? parsed.data.detail
            : null) ||
          parsed.error ||
          'تعذر تشغيل وجبة الحصاد الفورية الآن.',
      };
    }

    dispatchLake4HarvestSync();
    return {
      ok: true,
      message:
        typeof parsed.data.message === 'string'
          ? parsed.data.message
          : 'تم تشغيل وجبة الحصاد والتقشير الآلي وتحديث العناقيد بنجاح.',
      books_processed: Number(parsed.data.books_processed ?? 0) || undefined,
      pages_peeled: Number(parsed.data.pages_peeled ?? 0) || undefined,
      mentions_extracted: Number(parsed.data.mentions_extracted ?? 0) || undefined,
      clusters_updated: Number(parsed.data.clusters_updated ?? 0) || undefined,
      stats:
        parsed.data.stats && typeof parsed.data.stats === 'object'
          ? normalizeStats(parsed.data.stats as Record<string, unknown>)
          : undefined,
    };
  } catch {
    return {
      ok: false,
      error: 'انتهت مهلة انتظار وجبة الحصاد أو تعذر الاتصال بالسيرفر.',
    };
  }
}

export async function reviewLake4Cluster(
  payload: Lake4ReviewClusterPayload
): Promise<Lake4ReviewClusterResult> {
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_LAKE4_REVIEW_CLUSTER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cluster_key: payload.cluster_key,
        action: payload.action,
        display_name: payload.display_name.trim(),
        lineage_chain: payload.lineage_chain
          .map((s) => s.trim())
          .filter(Boolean),
        locations: payload.locations.map((s) => s.trim()).filter(Boolean),
        target_adam_node_id: payload.target_adam_node_id || null,
        target_adam_node_name: payload.target_adam_node_name || null,
        researcher_notes: (payload.researcher_notes || '').trim(),
        researcher_name: payload.researcher_name.trim() || 'باحث جذوري',
      }),
      timeoutMs: 20000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        adam_tree_touched: false,
        error:
          (parsed.data && typeof parsed.data.detail === 'string'
            ? parsed.data.detail
            : null) ||
          parsed.error ||
          'تعذر حفظ قرار المراجعة لهذا العنقود.',
      };
    }

    dispatchLake4HarvestSync();
    if (payload.action === 'APPROVE_TO_SOVEREIGN') {
      emitLake3WorkbenchSync();
    }

    return {
      ok: true,
      adam_tree_touched: Boolean(parsed.data.adam_tree_touched ?? false),
      message:
        typeof parsed.data.message === 'string' ? parsed.data.message : undefined,
      status:
        typeof parsed.data.status === 'string' ? parsed.data.status : undefined,
      proposal_id:
        parsed.data.proposal_id !== undefined && parsed.data.proposal_id !== null
          ? String(parsed.data.proposal_id)
          : null,
    };
  } catch {
    return {
      ok: false,
      adam_tree_touched: false,
      error: 'تعذر الاتصال بالخادم لتسجيل قرار المراجعة.',
    };
  }
}
