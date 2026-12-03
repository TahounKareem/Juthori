/**
 * Central Sources Library Service (v2_full_adam_prime — Bidirectional Sync: Juthori <-> Adam Prime PostgreSQL RDS + Amazon S3)
 * Handles 100% of Adam Prime resource fields, cover image retrieval & S3 cover upload,
 * lookups (countries, geo_arcs, tags, categories, possession formats), Adam Tree segment search,
 * differential sync, bibliographic CRUD, direct 2-step S3 PDF uploads with live progress,
 * and safe duplicate edition relinking.
 */

import {
  JUTHORI_ADAM_TREE_SEARCH_URL,
  JUTHORI_CENTRAL_LIBRARY_COVER_IMAGE_URL,
  JUTHORI_CENTRAL_LIBRARY_DELETE_DUPLICATE_URL,
  JUTHORI_CENTRAL_LIBRARY_DELETE_PDF_VOLUME_URL,
  JUTHORI_CENTRAL_LIBRARY_FINALIZE_COVER_URL,
  JUTHORI_CENTRAL_LIBRARY_FINALIZE_PDF_URL,
  JUTHORI_CENTRAL_LIBRARY_LIST_URL,
  JUTHORI_CENTRAL_LIBRARY_LOOKUPS_URL,
  JUTHORI_CENTRAL_LIBRARY_PRESIGN_COVER_URL,
  JUTHORI_CENTRAL_LIBRARY_PRESIGN_PDF_URL,
  JUTHORI_CENTRAL_LIBRARY_RELINK_DUPLICATE_URL,
  JUTHORI_CENTRAL_LIBRARY_SAVE_URL,
  JUTHORI_CENTRAL_LIBRARY_SIBLINGS_URL,
  JUTHORI_CENTRAL_LIBRARY_SYNC_URL,
  JUTHORI_CENTRAL_LIBRARY_VERIFY_DISTINCT_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';

export type CentralLibraryActorRole =
  | 'maestro'
  | 'general_manager'
  | 'librarian'
  | 'research_manager'
  | 'researcher';

export type CentralLibraryScope = 'genealogy' | 'epigraphy_archive' | 'all';

export type CentralLibraryPdfFilter = 'all' | 'with_pdf' | 'without_pdf';

export type CentralLibraryUsageFilter =
  | 'all'
  | 'linked_any'
  | 'alpha'
  | 'adam_projects'
  | 'unindexed_gems'
  | 'uncoded_gems'
  | 'duplicate_editions'
  | 'calibrated';

export interface CentralLibraryFileItem {
  dig_id?: string | number | null;
  volume?: number | string | null;
  label?: string | null;
  name?: string | null;
  filename?: string | null;
  s3_key?: string | null;
  pages?: number | null;
  total_pages?: number | null;
  description?: string | null;
  updated?: string | null;
}

export interface LinkedAdamSegmentRef {
  node_id: number;
  name: string;
  arc_code?: string | null;
  parent_name?: string | null;
}

export interface RelatedResourceRef {
  resource_id: string;
  title: string;
  short_id?: string | null;
}

export interface CentralLibraryResourceItem {
  resource_id: string;
  short_id?: string | null;
  title: string;

  // Identity & Classification
  type?: string | null;
  subtype?: string | null;
  book_category?: string | null;
  book_subcategory?: string | null;
  manuscript_categories?: string[] | null;
  origin?: string | null;
  origin_category_name?: string | null;
  origin_subcategory_name?: string | null;

  // Authorship, Verification & Translation
  author?: string | null;
  editor_verifier?: string | null;
  translators?: string | null;
  transcribers?: string | null;
  prepared_by_list: string[];
  revised_by_list: string[];
  certified_by_list: string[];
  moderated_by_list: string[];
  designed_by?: string | null;
  tree_quality?: string | null;

  // Possession, Publication, Edition & Description
  possession_format: string[];
  number_of_volumes_meta?: string | number | null;
  number_of_pages_meta?: string | number | null;
  language?: string | null;
  description?: string | null;
  other_identifications?: string | null;
  notes?: string | null;
  golden_notes?: string | null;
  edition?: string | null;
  edition_number?: string | number | null;
  edition_date?: string | null;
  publishers?: string | null;
  place_of_publication?: string | null;
  pub_year?: string | number | null;
  distributors?: string | null;
  isbn?: string | null;
  national_isbn?: string | null;
  possible_locations?: string | null;

  // Research Coding & Compass Triggers
  countries_names: string[];
  country_ids: string[];
  country?: string | null;
  geo_arc_hierarchy: string[];
  arc_level_1_id?: string | number | null;
  arc_level_2_id?: string | number | null;
  segmentary_B0?: string | null;
  segmentary_MF?: string | null;
  segmentary_MM?: string | null;
  segmentary_tribes: string[];
  linked_adam_segments: LinkedAdamSegmentRef[];
  tags: string[];

  // Review, Copyrights, Links, Cover & Epigraphy
  review_status?: string | null;
  reviewers?: string | null;
  copyrights_required?: boolean | string | null;
  copyrights?: boolean | string | null;
  copyright_details?: string | null;
  external_url?: string | null;
  media_key?: string | null;
  has_custom_cover: boolean;
  has_any_cover: boolean;
  related_resource_ids: string[];
  related_resources_resolved: RelatedResourceRef[];
  epigraphy?: Record<string, unknown> | string | null;

  // Digitization & Live Linkage Counts
  has_pdf: boolean;
  volumes_count: number;
  total_pages_sum: number;
  files: CentralLibraryFileItem[];
  adam_projects: string[];
  alpha_records_count: number;
  adam_mentions_count: number;
  lake3_records_count: number;
  siblings_editions_count: number;
  is_verified_distinct_edition?: boolean;
  is_calibrated: boolean;
  updated?: string | null;
}

export interface CentralLibraryStats {
  total_all_db?: number;
  isolated_epigraphy_count?: number;
  total_resources: number;
  with_pdf: number;
  without_pdf: number;
  total_pdf_files?: number;
  linked_any: number;
  linked_alpha: number;
  linked_adam_projects: number;
  linked_lake3?: number;
  unindexed_gems: number;
  uncoded_gems?: number;
  duplicate_editions: number;
  calibrated: number;
  with_custom_cover?: number;
}

export interface CentralLibrarySyncMeta {
  last_synced_at?: string | null;
  last_sync_status?: string | null;
  last_sync_mode?: string | null;
  last_sync_duration_ms?: number | null;
  synced_resources_count?: number | null;
  synced_files_count?: number | null;
  source?: string | null;
  schema_version?: string | null;
}

export interface CentralLibraryListResponse {
  ok: boolean;
  items: CentralLibraryResourceItem[];
  total_filtered: number;
  page: number;
  total_pages: number;
  stats: CentralLibraryStats;
  sync_meta: CentralLibrarySyncMeta;
  error?: string;
}

export interface CentralLibraryListParams {
  q?: string;
  scope?: CentralLibraryScope;
  pdf_filter?: CentralLibraryPdfFilter;
  usage_filter?: CentralLibraryUsageFilter;
  category?: string;
  tag_filter?: string;
  geo_filter?: string;
  page?: number;
  page_size?: number;
}

export interface LookupCountryOption {
  id: string;
  name: string;
  code?: string;
}

export interface LookupGeoArcOption {
  id: string;
  name: string;
  level: 1 | 2;
  parent_id?: string | null;
  full_path?: string;
}

export interface LookupTagOption {
  name: string;
  count?: number;
}

export interface CentralLibraryLookups {
  countries: LookupCountryOption[];
  geo_arcs_level_1: LookupGeoArcOption[];
  geo_arcs_level_2: LookupGeoArcOption[];
  tags: LookupTagOption[];
  categories: string[];
  subtypes: string[];
  possession_formats: string[];
  review_statuses: string[];
}

export interface SaveCentralResourcePayload {
  actor_role: CentralLibraryActorRole;
  resource_id?: string;
  title: string;

  // Tab 1: Identity, Authorship & Cover
  type?: string;
  subtype?: string;
  book_category?: string;
  book_subcategory?: string;
  possession_format?: string[];
  language?: string;
  author?: string;
  editor_verifier?: string;
  translators?: string;
  transcribers?: string;
  tree_quality?: string;
  description?: string;
  golden_notes?: string;
  other_identifications?: string;

  // Tab 2: Edition, Publication & Possession
  edition?: string;
  edition_number?: string;
  edition_date?: string;
  publishers?: string;
  place_of_publication?: string;
  pub_year?: string;
  distributors?: string;
  number_of_volumes_meta?: string;
  number_of_pages_meta?: string;
  isbn?: string;
  national_isbn?: string;
  possible_locations?: string;
  notes?: string;

  // Tab 3: Research Coding & Compass Triggers
  country?: string;
  country_ids?: string[];
  arc_level_1_id?: string | number | null;
  arc_level_2_id?: string | number | null;
  segmentary_B0?: string;
  segmentary_MF?: string;
  segmentary_MM?: string;
  segment_node_ids?: number[];
  tags?: string[];

  // Tab 4: Review, Copyrights & Related Links
  review_status?: string;
  reviewers?: string;
  copyrights_required?: boolean | null;
  copyrights?: boolean | null;
  copyright_details?: string;
  external_url?: string;
  related_resource_ids?: string[];
}

export interface SaveCentralResourceResponse {
  ok: boolean;
  resource_id?: string;
  short_id?: string;
  item?: CentralLibraryResourceItem;
  message?: string;
  error?: string;
}

export interface PresignPdfUploadResponse {
  ok: boolean;
  upload_url?: string;
  s3_key?: string;
  volume?: number;
  error?: string;
}

export interface FinalizePdfUploadPayload {
  actor_role: CentralLibraryActorRole;
  resource_id: string;
  s3_key: string;
  filename: string;
  volume: number;
  description?: string;
}

export interface FinalizePdfUploadResponse {
  ok: boolean;
  dig_id?: string | number;
  resource_id?: string;
  volume?: number;
  total_pages?: number;
  pages?: number;
  message?: string;
  error?: string;
}

export interface PresignCoverUploadResponse {
  ok: boolean;
  upload_url?: string;
  s3_key?: string;
  content_type?: string;
  error?: string;
}

export interface FinalizeCoverUploadResponse {
  ok: boolean;
  resource_id?: string;
  media_key?: string;
  has_custom_cover?: boolean;
  message?: string;
  error?: string;
}

export interface RelinkDuplicatePayload {
  actor_role: CentralLibraryActorRole;
  empty_resource_id: string;
  target_resource_id: string;
  move_projects?: boolean;
}

export interface RelinkDuplicateResponse {
  ok: boolean;
  moved_projects_count?: number;
  moved_citations_count?: number;
  message?: string;
  error?: string;
}

export interface CentralLibrarySyncResponse {
  ok: boolean;
  stats?: Partial<CentralLibraryStats>;
  sync_meta?: CentralLibrarySyncMeta;
  message?: string;
  error?: string;
}

/**
 * Maps Arabic/English TeamRoleType strings to the exact backend `actor_role` token.
 */
export function resolveCentralLibraryActorRole(
  role?: string | null
): CentralLibraryActorRole {
  const normalized = String(role || '').trim().toLowerCase();
  if (normalized === 'المايسترو' || normalized === 'maestro') {
    return 'maestro';
  }
  if (
    normalized === 'مدير عام' ||
    normalized === 'المدير العام' ||
    normalized === 'general_manager'
  ) {
    return 'general_manager';
  }
  if (normalized === 'أمين المكتبة' || normalized === 'librarian') {
    return 'librarian';
  }
  if (normalized === 'مدير البحوث' || normalized === 'research_manager') {
    return 'research_manager';
  }
  return 'researcher';
}

/**
 * Exclusively grants full Central Library management (add/edit/upload S3 PDF/cover/relink/sync)
 * to `maestro`, `general_manager`, and `librarian`.
 */
export function canManageCentralLibrary(role?: string | null): boolean {
  const actor = resolveCentralLibraryActorRole(role);
  return (
    actor === 'maestro' ||
    actor === 'general_manager' ||
    actor === 'librarian'
  );
}

/**
 * Builds the live German backend cover-image URL with optional cache-buster.
 */
export function buildCentralLibraryCoverImageUrl(
  resourceId: string,
  cacheBuster?: number | string
): string {
  const qs = new URLSearchParams({ resource_id: resourceId });
  if (cacheBuster !== undefined && cacheBuster !== null && cacheBuster !== '') {
    qs.set('t', String(cacheBuster));
  }
  return `${JUTHORI_CENTRAL_LIBRARY_COVER_IMAGE_URL}?${qs.toString()}`;
}

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asOptionalString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s.length > 0 ? s : null;
}

function asStringList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (typeof item === 'number') return String(item);
        if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          return String(
            obj.name || obj.title || obj.label || obj.tag || obj.value || ''
          ).trim();
        }
        return '';
      })
      .filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/[،,|]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function asOptionalBoolean(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const low = value.trim().toLowerCase();
    if (low === 'true' || low === '1' || low === 'yes' || low === 'نعم') {
      return true;
    }
    if (low === 'false' || low === '0' || low === 'no' || low === 'لا') {
      return false;
    }
  }
  if (typeof value === 'number') {
    return value !== 0;
  }
  return null;
}

function normalizeAdamProjects(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          return String(
            obj.title || obj.project_title || obj.name || ''
          ).trim();
        }
        return '';
      })
      .filter(Boolean);
  }
  return asStringList(raw);
}

function normalizeLinkedAdamSegments(raw: unknown): LinkedAdamSegmentRef[] {
  if (!Array.isArray(raw)) return [];
  const out: LinkedAdamSegmentRef[] = [];
  const seen = new Set<number>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const nid = Number(obj.node_id ?? obj.id);
    const name = String(obj.name ?? obj.title ?? '').trim();
    if (Number.isFinite(nid) && nid > 0 && name && !seen.has(nid)) {
      seen.add(nid);
      out.push({
        node_id: nid,
        name,
        arc_code: asOptionalString(obj.arc_code),
        parent_name: asOptionalString(obj.parent_name),
      });
    }
  }
  return out;
}

function normalizeRelatedResources(raw: unknown): RelatedResourceRef[] {
  if (!Array.isArray(raw)) return [];
  const out: RelatedResourceRef[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const rid = String(obj.resource_id ?? obj.id ?? '').trim();
    const title = String(obj.title ?? '').trim();
    if (rid && !seen.has(rid)) {
      seen.add(rid);
      out.push({
        resource_id: rid,
        title: title || `#${rid.slice(0, 8)}`,
        short_id: asOptionalString(obj.short_id),
      });
    }
  }
  return out;
}

function normalizeResourceItem(
  raw: Record<string, unknown>
): CentralLibraryResourceItem {
  const rawFiles = Array.isArray(raw.files) ? raw.files : [];
  const files: CentralLibraryFileItem[] = rawFiles
    .filter((f): f is Record<string, unknown> =>
      Boolean(f && typeof f === 'object')
    )
    .map((f) => ({
      dig_id: (f.dig_id as string | number | null) ?? null,
      volume: (f.volume as number | string | null) ?? null,
      label: typeof f.label === 'string' ? f.label : null,
      name:
        typeof f.name === 'string'
          ? f.name
          : typeof f.filename === 'string'
          ? f.filename
          : null,
      filename:
        typeof f.filename === 'string'
          ? f.filename
          : typeof f.name === 'string'
          ? f.name
          : null,
      s3_key: typeof f.s3_key === 'string' ? f.s3_key : null,
      pages:
        f.pages !== undefined && f.pages !== null ? asNumber(f.pages) : null,
      total_pages:
        f.total_pages !== undefined && f.total_pages !== null
          ? asNumber(f.total_pages)
          : f.pages !== undefined && f.pages !== null
          ? asNumber(f.pages)
          : null,
      description: typeof f.description === 'string' ? f.description : null,
      updated: typeof f.updated === 'string' ? f.updated : null,
    }));

  const volumesCount = asNumber(raw.volumes_count, files.length);
  const hasPdf =
    typeof raw.has_pdf === 'boolean'
      ? raw.has_pdf
      : volumesCount > 0 || files.length > 0;

  const hasCustomCover = Boolean(raw.has_custom_cover || raw.media_key);
  const hasAnyCover =
    typeof raw.has_any_cover === 'boolean'
      ? raw.has_any_cover
      : hasCustomCover || hasPdf;

  const relatedResolved = normalizeRelatedResources(
    raw.related_resources_resolved
  );
  const relatedIds = Array.isArray(raw.related_resource_ids)
    ? (raw.related_resource_ids as unknown[])
        .map((x) => String(x || '').trim())
        .filter(Boolean)
    : relatedResolved.map((r) => r.resource_id);

  return {
    resource_id: String(raw.resource_id || raw.id || ''),
    short_id: asOptionalString(raw.short_id),
    title: String(raw.title || raw.clean_book_title || 'مصدر بدون عنوان').trim(),

    // Identity & Classification
    type: asOptionalString(raw.type) || 'BOOK',
    subtype: asOptionalString(raw.subtype),
    book_category: asOptionalString(raw.book_category),
    book_subcategory: asOptionalString(raw.book_subcategory),
    manuscript_categories: Array.isArray(raw.manuscript_categories)
      ? asStringList(raw.manuscript_categories)
      : null,
    origin: asOptionalString(raw.origin),
    origin_category_name: asOptionalString(raw.origin_category_name),
    origin_subcategory_name: asOptionalString(raw.origin_subcategory_name),

    // Authorship & Verification
    author: asOptionalString(raw.author),
    editor_verifier: asOptionalString(raw.editor_verifier),
    translators: asOptionalString(raw.translators),
    transcribers: asOptionalString(raw.transcribers),
    prepared_by_list: asStringList(raw.prepared_by_list),
    revised_by_list: asStringList(raw.revised_by_list),
    certified_by_list: asStringList(raw.certified_by_list),
    moderated_by_list: asStringList(raw.moderated_by_list),
    designed_by: asOptionalString(raw.designed_by),
    tree_quality: asOptionalString(raw.tree_quality),

    // Possession, Publication, Edition & Description
    possession_format: asStringList(raw.possession_format),
    number_of_volumes_meta:
      raw.number_of_volumes_meta !== undefined &&
      raw.number_of_volumes_meta !== null
        ? String(raw.number_of_volumes_meta)
        : null,
    number_of_pages_meta:
      raw.number_of_pages_meta !== undefined &&
      raw.number_of_pages_meta !== null
        ? String(raw.number_of_pages_meta)
        : null,
    language: asOptionalString(raw.language),
    description: asOptionalString(raw.description),
    other_identifications: asOptionalString(raw.other_identifications),
    notes: asOptionalString(raw.notes),
    golden_notes: asOptionalString(raw.golden_notes),
    edition: asOptionalString(raw.edition),
    edition_number:
      raw.edition_number !== undefined && raw.edition_number !== null
        ? String(raw.edition_number)
        : null,
    edition_date: asOptionalString(raw.edition_date),
    publishers: asOptionalString(raw.publishers),
    place_of_publication: asOptionalString(raw.place_of_publication),
    pub_year:
      raw.pub_year !== undefined && raw.pub_year !== null
        ? String(raw.pub_year)
        : null,
    distributors: asOptionalString(raw.distributors),
    isbn: asOptionalString(raw.isbn),
    national_isbn: asOptionalString(raw.national_isbn ?? raw.national_ISBN),
    possible_locations: asOptionalString(raw.possible_locations),

    // Research Coding & Compass Triggers
    countries_names: asStringList(raw.countries_names),
    country_ids: asStringList(raw.country_ids),
    country: asOptionalString(raw.country),
    geo_arc_hierarchy: asStringList(raw.geo_arc_hierarchy),
    arc_level_1_id:
      raw.arc_level_1_id !== undefined && raw.arc_level_1_id !== null
        ? (raw.arc_level_1_id as string | number)
        : null,
    arc_level_2_id:
      raw.arc_level_2_id !== undefined && raw.arc_level_2_id !== null
        ? (raw.arc_level_2_id as string | number)
        : null,
    segmentary_B0: asOptionalString(raw.segmentary_B0),
    segmentary_MF: asOptionalString(raw.segmentary_MF),
    segmentary_MM: asOptionalString(raw.segmentary_MM),
    segmentary_tribes: asStringList(raw.segmentary_tribes),
    linked_adam_segments: normalizeLinkedAdamSegments(raw.linked_adam_segments),
    tags: asStringList(raw.tags),

    // Review, Rights, Links, Cover & Epigraphy
    review_status: asOptionalString(raw.review_status),
    reviewers: asOptionalString(raw.reviewers),
    copyrights_required: asOptionalBoolean(raw.copyrights_required),
    copyrights: asOptionalBoolean(raw.copyrights),
    copyright_details: asOptionalString(raw.copyright_details),
    external_url: asOptionalString(raw.external_url),
    media_key: asOptionalString(raw.media_key),
    has_custom_cover: hasCustomCover,
    has_any_cover: hasAnyCover,
    related_resource_ids: relatedIds,
    related_resources_resolved: relatedResolved,
    epigraphy:
      raw.epigraphy &&
      (typeof raw.epigraphy === 'string' || typeof raw.epigraphy === 'object')
        ? (raw.epigraphy as Record<string, unknown> | string)
        : null,

    // Digitization & Live Linkage Counts
    has_pdf: hasPdf,
    volumes_count: volumesCount,
    total_pages_sum: asNumber(raw.total_pages_sum, 0),
    files,
    adam_projects: normalizeAdamProjects(raw.adam_projects),
    alpha_records_count: asNumber(raw.alpha_records_count, 0),
    adam_mentions_count: asNumber(raw.adam_mentions_count, 0),
    lake3_records_count: asNumber(raw.lake3_records_count, 0),
    siblings_editions_count: asNumber(raw.siblings_editions_count, 1),
    is_verified_distinct_edition: Boolean(
      raw.is_verified_distinct_edition ??
        raw.verified_distinct_edition ??
        raw.distinct_edition_verified ??
        false
    ),
    is_calibrated: Boolean(raw.is_calibrated),
    updated: asOptionalString(raw.updated),
  };
}

function normalizeStats(raw: unknown): CentralLibraryStats {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const total = asNumber(s.total_resources ?? s.total ?? s.catalog_total, 0);
  const withPdf = asNumber(s.with_pdf ?? s.digitized_resources, 0);
  return {
    total_all_db:
      s.total_all_db !== undefined ? asNumber(s.total_all_db) : undefined,
    isolated_epigraphy_count:
      s.isolated_epigraphy_count !== undefined
        ? asNumber(s.isolated_epigraphy_count)
        : undefined,
    total_resources: total,
    with_pdf: withPdf,
    without_pdf: asNumber(s.without_pdf, Math.max(0, total - withPdf)),
    total_pdf_files:
      s.total_pdf_files !== undefined ? asNumber(s.total_pdf_files) : undefined,
    linked_any: asNumber(
      s.linked_any,
      asNumber(s.linked_alpha, 0) + asNumber(s.linked_adam_projects, 0)
    ),
    linked_alpha: asNumber(s.linked_alpha ?? s.alpha_linked, 0),
    linked_adam_projects: asNumber(
      s.linked_adam_projects ?? s.adam_projects_linked,
      0
    ),
    linked_lake3:
      s.linked_lake3 !== undefined ? asNumber(s.linked_lake3) : undefined,
    unindexed_gems: asNumber(s.unindexed_gems, 0),
    uncoded_gems:
      s.uncoded_gems !== undefined ? asNumber(s.uncoded_gems) : undefined,
    duplicate_editions: asNumber(s.duplicate_editions, 0),
    calibrated: asNumber(s.calibrated, 0),
    with_custom_cover:
      s.with_custom_cover !== undefined
        ? asNumber(s.with_custom_cover)
        : undefined,
  };
}

export async function fetchCentralLibraryList(
  params: CentralLibraryListParams,
  externalSignal?: AbortSignal
): Promise<CentralLibraryListResponse> {
  const qs = new URLSearchParams();
  qs.set('scope', params.scope || 'genealogy');
  if (params.q && params.q.trim()) qs.set('q', params.q.trim());
  if (params.pdf_filter && params.pdf_filter !== 'all') {
    qs.set('pdf_filter', params.pdf_filter);
  }
  if (params.usage_filter && params.usage_filter !== 'all') {
    qs.set('usage_filter', params.usage_filter);
  }
  if (params.category && params.category !== 'ALL') {
    qs.set('category', params.category);
  }
  if (params.tag_filter && params.tag_filter.trim()) {
    qs.set('tag_filter', params.tag_filter.trim());
  }
  if (params.geo_filter && params.geo_filter.trim()) {
    qs.set('geo_filter', params.geo_filter.trim());
  }
  qs.set('page', String(Math.max(1, params.page || 1)));
  qs.set('page_size', String(params.page_size || 25));

  try {
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_CENTRAL_LIBRARY_LIST_URL}?${qs.toString()}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 20000,
        externalSignal,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        items: [],
        total_filtered: 0,
        page: params.page || 1,
        total_pages: 1,
        stats: normalizeStats(null),
        sync_meta: {},
        error:
          (parsed.data && typeof parsed.data.error === 'string'
            ? parsed.data.error
            : parsed.error) || 'تعذر تحميل قائمة مكتبة المصادر المركزية.',
      };
    }

    const rawItems = Array.isArray(parsed.data.items)
      ? (parsed.data.items as Record<string, unknown>[])
      : [];

    return {
      ok: true,
      items: rawItems.map(normalizeResourceItem),
      total_filtered: asNumber(parsed.data.total_filtered, rawItems.length),
      page: asNumber(parsed.data.page, params.page || 1),
      total_pages: Math.max(1, asNumber(parsed.data.total_pages, 1)),
      stats: normalizeStats(parsed.data.stats),
      sync_meta:
        parsed.data.sync_meta && typeof parsed.data.sync_meta === 'object'
          ? (parsed.data.sync_meta as CentralLibrarySyncMeta)
          : {},
    };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      items: [],
      total_filtered: 0,
      page: params.page || 1,
      total_pages: 1,
      stats: normalizeStats(null),
      sync_meta: {},
      error: isAbort
        ? 'انتهت مهلة الاتصال بالخادم الألماني، يرجى إعادة المحاولة.'
        : 'تعذر الاتصال بخادم مكتبة المصادر المركزية حالياً.',
    };
  }
}

/**
 * Fetches official Adam Prime lookup dictionaries: countries, geo_arcs (level 1 & 2),
 * popular tags (filtered by optional `tag_q`), categories, subtypes, and possession formats.
 */
export async function fetchCentralLibraryLookups(
  tagQuery?: string,
  externalSignal?: AbortSignal
): Promise<CentralLibraryLookups> {
  const fallback: CentralLibraryLookups = {
    countries: [],
    geo_arcs_level_1: [],
    geo_arcs_level_2: [],
    tags: [],
    categories: [],
    subtypes: [],
    possession_formats: ['PDF', 'مطبوع ورقي', 'مخطوط مصور', 'نسخة إلكترونية'],
    review_statuses: [
      'قيد المراجعة',
      'تمت المراجعة',
      'معتمد',
      'يحتاج استكمال بيانات',
    ],
  };

  try {
    const qs = new URLSearchParams();
    if (tagQuery && tagQuery.trim()) {
      qs.set('tag_q', tagQuery.trim());
    }
    const url = qs.toString()
      ? `${JUTHORI_CENTRAL_LIBRARY_LOOKUPS_URL}?${qs.toString()}`
      : JUTHORI_CENTRAL_LIBRARY_LOOKUPS_URL;

    const resp = await fetchJuthoriWithTimeout(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      timeoutMs: 15000,
      externalSignal,
    });

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) return fallback;
    const d = parsed.data;

    // Countries
    const countries: LookupCountryOption[] = [];
    if (Array.isArray(d.countries)) {
      for (const c of d.countries) {
        if (typeof c === 'string' && c.trim()) {
          countries.push({ id: c.trim(), name: c.trim() });
        } else if (c && typeof c === 'object') {
          const obj = c as Record<string, unknown>;
          const id = String(obj.id ?? obj.country_id ?? obj.code ?? obj.name ?? '').trim();
          const name = String(obj.name ?? obj.name_ar ?? obj.label ?? id).trim();
          if (id && name) {
            countries.push({
              id,
              name,
              code: asOptionalString(obj.code) || undefined,
            });
          }
        }
      }
    }

    // Geo Arcs (supports either { level_1: [], level_2: [] } OR flat array with `level` field)
    const level1: LookupGeoArcOption[] = [];
    const level2: LookupGeoArcOption[] = [];

    const pushGeoArc = (rawArc: Record<string, unknown>, forcedLevel?: 1 | 2) => {
      const id = String(rawArc.id ?? rawArc.arc_id ?? '').trim();
      const name = String(
        rawArc.name ?? rawArc.label ?? rawArc.title ?? ''
      ).trim();
      if (!id || !name) return;
      const lvlRaw = forcedLevel ?? Number(rawArc.level ?? rawArc.depth ?? 1);
      const lvl: 1 | 2 = lvlRaw >= 2 ? 2 : 1;
      const parentId =
        rawArc.parent_id !== undefined && rawArc.parent_id !== null
          ? String(rawArc.parent_id)
          : null;
      const item: LookupGeoArcOption = {
        id,
        name,
        level: lvl,
        parent_id: parentId,
        full_path: asOptionalString(rawArc.full_path) || undefined,
      };
      if (lvl === 1) level1.push(item);
      else level2.push(item);
    };

    if (Array.isArray(d.geo_arcs)) {
      for (const g of d.geo_arcs) {
        if (g && typeof g === 'object') {
          pushGeoArc(g as Record<string, unknown>);
        }
      }
    } else if (d.geo_arcs && typeof d.geo_arcs === 'object') {
      const gObj = d.geo_arcs as Record<string, unknown>;
      if (Array.isArray(gObj.level_1)) {
        for (const g of gObj.level_1) {
          if (g && typeof g === 'object') {
            pushGeoArc(g as Record<string, unknown>, 1);
          }
        }
      }
      if (Array.isArray(gObj.level_2)) {
        for (const g of gObj.level_2) {
          if (g && typeof g === 'object') {
            pushGeoArc(g as Record<string, unknown>, 2);
          }
        }
      }
    }
    if (Array.isArray(d.geo_arcs_level_1)) {
      for (const g of d.geo_arcs_level_1) {
        if (g && typeof g === 'object') {
          pushGeoArc(g as Record<string, unknown>, 1);
        }
      }
    }
    if (Array.isArray(d.geo_arcs_level_2)) {
      for (const g of d.geo_arcs_level_2) {
        if (g && typeof g === 'object') {
          pushGeoArc(g as Record<string, unknown>, 2);
        }
      }
    }

    // Tags
    const tags: LookupTagOption[] = [];
    if (Array.isArray(d.tags)) {
      for (const t of d.tags) {
        if (typeof t === 'string' && t.trim()) {
          tags.push({ name: t.trim() });
        } else if (t && typeof t === 'object') {
          const obj = t as Record<string, unknown>;
          const name = String(obj.name ?? obj.tag ?? obj.label ?? '').trim();
          if (name) {
            tags.push({
              name,
              count:
                obj.count !== undefined ? asNumber(obj.count) : undefined,
            });
          }
        }
      }
    }

    const categories = asStringList(d.categories ?? d.book_categories);
    const subtypes = asStringList(d.subtypes);
    const possessionFormats = asStringList(
      d.possession_formats ?? d.possession_format
    );
    const reviewStatuses = asStringList(d.review_statuses);

    return {
      countries,
      geo_arcs_level_1: level1,
      geo_arcs_level_2: level2,
      tags,
      categories,
      subtypes,
      possession_formats:
        possessionFormats.length > 0
          ? possessionFormats
          : fallback.possession_formats,
      review_statuses:
        reviewStatuses.length > 0 ? reviewStatuses : fallback.review_statuses,
    };
  } catch {
    return fallback;
  }
}

/**
 * Instant search inside Adam Tree (`/api/v1/juthori/adam-tree/search`)
 * for attaching tribes & families (`segment_node_ids`) to a central library resource.
 */
export async function searchAdamTreeSegmentsForLibrary(
  query: string,
  externalSignal?: AbortSignal
): Promise<LinkedAdamSegmentRef[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];

  try {
    const qs = new URLSearchParams({ q: clean, limit: '15' });
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_ADAM_TREE_SEARCH_URL}?${qs.toString()}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 10000,
        externalSignal,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) return [];

    const rawList = Array.isArray(parsed.data.items)
      ? parsed.data.items
      : Array.isArray(parsed.data.results)
      ? parsed.data.results
      : Array.isArray(parsed.data.nodes)
      ? parsed.data.nodes
      : Array.isArray(parsed.data)
      ? (parsed.data as unknown[])
      : [];

    const out: LinkedAdamSegmentRef[] = [];
    const seen = new Set<number>();
    for (const entry of rawList) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const nid = Number(obj.node_id ?? obj.id ?? obj.adam_node_id);
      const name = String(obj.name ?? obj.node_name ?? obj.title ?? '').trim();
      if (Number.isFinite(nid) && nid > 0 && name && !seen.has(nid)) {
        seen.add(nid);
        out.push({
          node_id: nid,
          name,
          arc_code: asOptionalString(obj.arc_code),
          parent_name: asOptionalString(obj.parent_name ?? obj.parent),
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

export async function triggerCentralLibrarySync(
  actorRole: CentralLibraryActorRole,
  fullRebuild = false
): Promise<CentralLibrarySyncResponse> {
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_CENTRAL_LIBRARY_SYNC_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        actor_role: actorRole,
        full_rebuild: fullRebuild,
      }),
      timeoutMs: 45000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        error:
          (parsed.data &&
          typeof (parsed.data.error || parsed.data.detail) === 'string'
            ? String(parsed.data.error || parsed.data.detail)
            : parsed.error) || 'تعذر إتمام المزامنة مع قاعدة بيانات آدم برايم.',
      };
    }
    return {
      ok: parsed.data.ok !== false,
      stats:
        parsed.data.stats && typeof parsed.data.stats === 'object'
          ? normalizeStats(parsed.data.stats)
          : undefined,
      sync_meta:
        parsed.data.sync_meta && typeof parsed.data.sync_meta === 'object'
          ? (parsed.data.sync_meta as CentralLibrarySyncMeta)
          : undefined,
      message:
        typeof parsed.data.message === 'string'
          ? parsed.data.message
          : 'تمت المزامنة التفاضلية بنجاح مع قاعدة بيانات آدم برايم.',
      error:
        typeof parsed.data.error === 'string' ? parsed.data.error : undefined,
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر إرسال أمر المزامنة إلى الخادم الألماني.',
    };
  }
}

export async function saveCentralLibraryResource(
  payload: SaveCentralResourcePayload
): Promise<SaveCentralResourceResponse> {
  try {
    const body: Record<string, unknown> = {
      actor_role: payload.actor_role,
      title: payload.title.trim(),
      type: (payload.type || 'BOOK').trim(),
      subtype: (payload.subtype || '').trim(),
      book_category: (payload.book_category || '').trim(),
      book_subcategory: (payload.book_subcategory || '').trim(),
      possession_format: payload.possession_format || [],
      language: (payload.language || '').trim(),
      author: (payload.author || '').trim(),
      editor_verifier: (payload.editor_verifier || '').trim(),
      translators: (payload.translators || '').trim(),
      transcribers: (payload.transcribers || '').trim(),
      tree_quality: (payload.tree_quality || '').trim(),
      description: (payload.description || '').trim(),
      golden_notes: (payload.golden_notes || '').trim(),
      other_identifications: (payload.other_identifications || '').trim(),
      edition: (payload.edition || '').trim(),
      edition_number: (payload.edition_number || '').trim(),
      edition_date: (payload.edition_date || '').trim(),
      publishers: (payload.publishers || '').trim(),
      place_of_publication: (payload.place_of_publication || '').trim(),
      pub_year: (payload.pub_year || '').trim(),
      distributors: (payload.distributors || '').trim(),
      number_of_volumes_meta: (payload.number_of_volumes_meta || '').trim(),
      number_of_pages_meta: (payload.number_of_pages_meta || '').trim(),
      isbn: (payload.isbn || '').trim(),
      national_isbn: (payload.national_isbn || '').trim(),
      possible_locations: (payload.possible_locations || '').trim(),
      notes: (payload.notes || '').trim(),
      country: (payload.country || '').trim(),
      country_ids: payload.country_ids || [],
      arc_level_1_id:
        payload.arc_level_1_id !== undefined &&
        payload.arc_level_1_id !== null &&
        String(payload.arc_level_1_id).trim() !== ''
          ? payload.arc_level_1_id
          : null,
      arc_level_2_id:
        payload.arc_level_2_id !== undefined &&
        payload.arc_level_2_id !== null &&
        String(payload.arc_level_2_id).trim() !== ''
          ? payload.arc_level_2_id
          : null,
      segmentary_B0: (payload.segmentary_B0 || '').trim(),
      segmentary_MF: (payload.segmentary_MF || '').trim(),
      segmentary_MM: (payload.segmentary_MM || '').trim(),
      segment_node_ids: payload.segment_node_ids || [],
      tags: payload.tags || [],
      review_status: (payload.review_status || '').trim(),
      reviewers: (payload.reviewers || '').trim(),
      copyrights_required: payload.copyrights_required ?? null,
      copyrights: payload.copyrights ?? null,
      copyright_details: (payload.copyright_details || '').trim(),
      external_url: (payload.external_url || '').trim(),
      related_resource_ids: payload.related_resource_ids || [],
    };
    if (payload.resource_id && payload.resource_id.trim()) {
      body.resource_id = payload.resource_id.trim();
    }

    const resp = await fetchJuthoriWithTimeout(JUTHORI_CENTRAL_LIBRARY_SAVE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      timeoutMs: 28000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        error:
          (parsed.data &&
          typeof (parsed.data.error || parsed.data.detail) === 'string'
            ? String(parsed.data.error || parsed.data.detail)
            : parsed.error) || 'تعذر حفظ بيانات المصدر في آدم برايم وجذوري.',
      };
    }

    const rawItem =
      parsed.data.item && typeof parsed.data.item === 'object'
        ? normalizeResourceItem(parsed.data.item as Record<string, unknown>)
        : parsed.data.resource && typeof parsed.data.resource === 'object'
        ? normalizeResourceItem(parsed.data.resource as Record<string, unknown>)
        : undefined;

    return {
      ok: true,
      resource_id: String(
        parsed.data.resource_id ||
          rawItem?.resource_id ||
          payload.resource_id ||
          ''
      ),
      short_id:
        typeof parsed.data.short_id === 'string'
          ? parsed.data.short_id
          : rawItem?.short_id || undefined,
      item: rawItem,
      message:
        typeof parsed.data.message === 'string'
          ? parsed.data.message
          : 'تم حفظ بيانات المصدر الكاملة ثنائياً في آدم برايم وجذوري بنجاح.',
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر الاتصال بالخادم أثناء حفظ بيانات المصدر.',
    };
  }
}

/**
 * 2-Step Direct S3 Cover Image Upload (presign -> PUT -> finalize)
 */
export async function presignCentralLibraryCoverUpload(payload: {
  actor_role: CentralLibraryActorRole;
  resource_id: string;
  filename: string;
  content_type: string;
}): Promise<PresignCoverUploadResponse> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_CENTRAL_LIBRARY_PRESIGN_COVER_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        timeoutMs: 20000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || !parsed.data.upload_url) {
      return {
        ok: false,
        error:
          (parsed.data &&
          typeof (parsed.data.error || parsed.data.detail) === 'string'
            ? String(parsed.data.error || parsed.data.detail)
            : parsed.error) || 'تعذر استخراج رابط رفع صورة الغلاف إلى S3.',
      };
    }
    return {
      ok: true,
      upload_url: String(parsed.data.upload_url),
      s3_key: String(parsed.data.s3_key || ''),
      content_type: String(parsed.data.content_type || payload.content_type),
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر الاتصال بالخادم لاستخراج رابط رفع الغلاف.',
    };
  }
}

export async function uploadCoverImageDirectlyToS3(
  uploadUrl: string,
  file: File,
  contentType: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const resp = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
      },
      body: file,
    });
    if (!resp.ok) {
      return {
        ok: false,
        error: `رفض Amazon S3 رفع صورة الغلاف (HTTP ${resp.status}).`,
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'انقطع الاتصال أثناء رفع صورة الغلاف إلى Amazon S3.',
    };
  }
}

export async function finalizeCentralLibraryCoverUpload(payload: {
  actor_role: CentralLibraryActorRole;
  resource_id: string;
  s3_key: string;
}): Promise<FinalizeCoverUploadResponse> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_CENTRAL_LIBRARY_FINALIZE_COVER_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        timeoutMs: 20000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        error:
          (parsed.data &&
          typeof (parsed.data.error || parsed.data.detail) === 'string'
            ? String(parsed.data.error || parsed.data.detail)
            : parsed.error) || 'تعذر تثبيت صورة الغلاف في آدم برايم.',
      };
    }
    return {
      ok: true,
      resource_id: String(parsed.data.resource_id || payload.resource_id),
      media_key: asOptionalString(parsed.data.media_key) || payload.s3_key,
      has_custom_cover: true,
      message:
        typeof parsed.data.message === 'string'
          ? parsed.data.message
          : 'تم تحديث صورة غلاف المصدر ثنائياً في S3 وآدم برايم بنجاح.',
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر تأكيد تحديث صورة الغلاف على الخادم.',
    };
  }
}

/**
 * Full 2-step cover upload helper: presign -> PUT to S3 -> finalize in Adam Prime.
 */
export async function uploadAndFinalizeResourceCover(params: {
  actorRole: CentralLibraryActorRole;
  resourceId: string;
  file: File;
}): Promise<FinalizeCoverUploadResponse> {
  const contentType =
    params.file.type && params.file.type.startsWith('image/')
      ? params.file.type
      : 'image/jpeg';

  const presign = await presignCentralLibraryCoverUpload({
    actor_role: params.actorRole,
    resource_id: params.resourceId,
    filename: params.file.name || `cover_${params.resourceId}.jpg`,
    content_type: contentType,
  });
  if (!presign.ok || !presign.upload_url || !presign.s3_key) {
    return { ok: false, error: presign.error || 'تعذر تجهيز رفع الغلاف.' };
  }

  const putRes = await uploadCoverImageDirectlyToS3(
    presign.upload_url,
    params.file,
    presign.content_type || contentType
  );
  if (!putRes.ok) {
    return { ok: false, error: putRes.error };
  }

  return finalizeCentralLibraryCoverUpload({
    actor_role: params.actorRole,
    resource_id: params.resourceId,
    s3_key: presign.s3_key,
  });
}

export async function presignCentralLibraryPdfUpload(payload: {
  actor_role: CentralLibraryActorRole;
  resource_id: string;
  filename: string;
  volume: number;
}): Promise<PresignPdfUploadResponse> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_CENTRAL_LIBRARY_PRESIGN_PDF_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        timeoutMs: 20000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || !parsed.data.upload_url) {
      return {
        ok: false,
        error:
          (parsed.data &&
          typeof (parsed.data.error || parsed.data.detail) === 'string'
            ? String(parsed.data.error || parsed.data.detail)
            : parsed.error) || 'تعذر استخراج رابط الرفع الموقّع لـ Amazon S3.',
      };
    }

    return {
      ok: true,
      upload_url: String(parsed.data.upload_url),
      s3_key: String(parsed.data.s3_key || ''),
      volume: asNumber(parsed.data.volume, payload.volume),
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر الاتصال بالخادم لاستخراج رابط الرفع إلى S3.',
    };
  }
}

export function uploadPdfDirectlyToS3(
  uploadUrl: string,
  file: File,
  onProgress?: (progress: {
    percent: number;
    loaded: number;
    total: number;
  }) => void
): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', 'application/pdf');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const percent = Math.min(
          100,
          Math.max(0, Math.round((event.loaded / event.total) * 100))
        );
        onProgress?.({ percent, loaded: event.loaded, total: event.total });
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.({ percent: 100, loaded: file.size, total: file.size });
        resolve({ ok: true });
      } else {
        resolve({
          ok: false,
          error: `رفض Amazon S3 رفع الملف (HTTP ${xhr.status}).`,
        });
      }
    };

    xhr.onerror = () => {
      resolve({
        ok: false,
        error: 'انقطع الاتصال أثناء رفع ملف الـ PDF إلى Amazon S3.',
      });
    };

    xhr.onabort = () => {
      resolve({ ok: false, error: 'تم إلغاء عملية رفع الملف.' });
    };

    xhr.send(file);
  });
}

export async function finalizeCentralLibraryPdfUpload(
  payload: FinalizePdfUploadPayload
): Promise<FinalizePdfUploadResponse> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_CENTRAL_LIBRARY_FINALIZE_PDF_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        timeoutMs: 60000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        error:
          (parsed.data &&
          typeof (parsed.data.error || parsed.data.detail) === 'string'
            ? String(parsed.data.error || parsed.data.detail)
            : parsed.error) || 'تعذر تسجيل ملف الـ PDF وحساب صفحاته في آدم برايم.',
      };
    }

    const totalPages = asNumber(
      parsed.data.total_pages ?? parsed.data.pages,
      0
    );

    return {
      ok: true,
      dig_id: parsed.data.dig_id as string | number | undefined,
      resource_id: String(parsed.data.resource_id || payload.resource_id),
      volume: asNumber(parsed.data.volume, payload.volume),
      total_pages: totalPages,
      pages: totalPages,
      message:
        typeof parsed.data.message === 'string'
          ? parsed.data.message
          : 'تم تسجيل المجلد المرقمن وحساب صفحاته آلياً في آدم برايم وجذوري.',
    };
  } catch {
    return {
      ok: false,
      error: 'انتهت مهلة أو تعذر تأكيد تسجيل ملف الـ PDF على الخادم.',
    };
  }
}

export async function relinkDuplicateCentralResource(
  payload: RelinkDuplicatePayload
): Promise<RelinkDuplicateResponse> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_CENTRAL_LIBRARY_RELINK_DUPLICATE_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          actor_role: payload.actor_role,
          empty_resource_id: payload.empty_resource_id,
          target_resource_id: payload.target_resource_id,
          move_projects: payload.move_projects ?? true,
        }),
        timeoutMs: 30000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        error:
          (parsed.data &&
          typeof (parsed.data.error || parsed.data.detail) === 'string'
            ? String(parsed.data.error || parsed.data.detail)
            : parsed.error) || 'تعذر تنفيذ معالجة الازدواجية وإعادة الربط.',
      };
    }

    return {
      ok: true,
      moved_projects_count: asNumber(parsed.data.moved_projects_count, 0),
      moved_citations_count: asNumber(parsed.data.moved_citations_count, 0),
      message:
        typeof parsed.data.message === 'string'
          ? parsed.data.message
          : 'تم تحويل المشاريع والإحالات إلى الطبعة المرقمنة بنجاح دون حذف أي طبعة حقيقية.',
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر الاتصال بالخادم أثناء معالجة ازدواجية الربط.',
    };
  }
}

export interface CentralLibrarySiblingsResponse {
  ok: boolean;
  siblings: CentralLibraryResourceItem[];
  error?: string;
}

/**
 * Fetches ALL sibling editions/copies sharing the same title in Adam Prime
 * (including empty non-PDF copies) for side-by-side duplicate inspection.
 */
export async function fetchCentralLibrarySiblings(
  resourceId: string,
  externalSignal?: AbortSignal
): Promise<CentralLibrarySiblingsResponse> {
  try {
    const qs = new URLSearchParams({ resource_id: resourceId });
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_CENTRAL_LIBRARY_SIBLINGS_URL}?${qs.toString()}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 20000,
        externalSignal,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        siblings: [],
        error:
          (parsed.data &&
          typeof (parsed.data.error || parsed.data.detail) === 'string'
            ? String(parsed.data.error || parsed.data.detail)
            : parsed.error) || 'تعذر جلب النسخ والطبعات المتطابقة للمقارنة.',
      };
    }

    const rawList = Array.isArray(parsed.data.siblings)
      ? (parsed.data.siblings as Record<string, unknown>[])
      : Array.isArray(parsed.data.items)
      ? (parsed.data.items as Record<string, unknown>[])
      : [];

    return {
      ok: true,
      siblings: rawList.map(normalizeResourceItem),
    };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      siblings: [],
      error: isAbort
        ? 'تم إلغاء طلب مقارنة النسخ.'
        : 'تعذر الاتصال بالخادم لجلب النسخ المتطابقة.',
    };
  }
}

/**
 * Marks a resource copy as an official distinct edition (hiding duplicate warning).
 */
export async function verifyDistinctCentralEdition(payload: {
  actor_role: CentralLibraryActorRole;
  resource_id: string;
  verified?: boolean;
}): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_CENTRAL_LIBRARY_VERIFY_DISTINCT_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          actor_role: payload.actor_role,
          resource_id: payload.resource_id,
          verified: payload.verified ?? true,
        }),
        timeoutMs: 20000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        error:
          (parsed.data &&
          typeof (parsed.data.error || parsed.data.detail) === 'string'
            ? String(parsed.data.error || parsed.data.detail)
            : parsed.error) || 'تعذر اعتماد النسخة كطبعة مستقلة.',
      };
    }
    return {
      ok: true,
      message:
        typeof parsed.data.message === 'string'
          ? parsed.data.message
          : '✓ تم اعتماد النسخة كطبعة مستقلة رسمية وإزالة تنبيه الازدواجية.',
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر الاتصال بالخادم أثناء اعتماد الطبعة المستقلة.',
    };
  }
}

/**
 * Safely deletes an accidentally duplicated resource, optionally transferring
 * any linked Adam Prime projects or files to the approved primary edition.
 */
export async function deleteDuplicateCentralResource(payload: {
  actor_role: CentralLibraryActorRole;
  resource_id: string;
  transfer_to_resource_id?: string;
}): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const body: Record<string, unknown> = {
      actor_role: payload.actor_role,
      resource_id: payload.resource_id,
    };
    if (
      payload.transfer_to_resource_id &&
      payload.transfer_to_resource_id.trim()
    ) {
      body.transfer_to_resource_id = payload.transfer_to_resource_id.trim();
    }
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_CENTRAL_LIBRARY_DELETE_DUPLICATE_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
        timeoutMs: 30000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        error:
          (parsed.data &&
          typeof (parsed.data.error || parsed.data.detail) === 'string'
            ? String(parsed.data.error || parsed.data.detail)
            : parsed.error) || 'تعذر حذف النسخة المكررة.',
      };
    }
    return {
      ok: true,
      message:
        typeof parsed.data.message === 'string'
          ? parsed.data.message
          : '✓ تم دمج المشاريع وحذف النسخة المكررة بأمان تام.',
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر الاتصال بالخادم أثناء حذف النسخة المكررة.',
    };
  }
}

/**
 * Deletes an erroneously uploaded PDF volume from Adam Prime & Central Library.
 */
export async function deleteCentralLibraryPdfVolume(payload: {
  actor_role: CentralLibraryActorRole;
  resource_id: string;
  dig_id: string | number;
  delete_from_s3?: boolean;
}): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_CENTRAL_LIBRARY_DELETE_PDF_VOLUME_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          actor_role: payload.actor_role,
          resource_id: payload.resource_id,
          dig_id: payload.dig_id,
          delete_from_s3: payload.delete_from_s3 ?? false,
        }),
        timeoutMs: 25000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        error:
          (parsed.data &&
          typeof (parsed.data.error || parsed.data.detail) === 'string'
            ? String(parsed.data.error || parsed.data.detail)
            : parsed.error) || 'تعذر حذف مجلد الـ PDF.',
      };
    }
    return {
      ok: true,
      message:
        typeof parsed.data.message === 'string'
          ? parsed.data.message
          : '✓ تم حذف مجلد الـ PDF من بطاقة المصدر بنجاح.',
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر الاتصال بالخادم أثناء حذف مجلد الـ PDF.',
    };
  }
}
