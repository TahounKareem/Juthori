/**
 * Central Sources Library Service (Bidirectional Sync: Juthori <-> Adam Prime PostgreSQL RDS + Amazon S3)
 * Handles listing, filtering, differential sync, bibliographic CRUD, direct 2-step S3 PDF uploads
 * with live XMLHttpRequest progress tracking, and safe duplicate edition relinking.
 */

import {
  JUTHORI_CENTRAL_LIBRARY_FINALIZE_PDF_URL,
  JUTHORI_CENTRAL_LIBRARY_LIST_URL,
  JUTHORI_CENTRAL_LIBRARY_PRESIGN_PDF_URL,
  JUTHORI_CENTRAL_LIBRARY_RELINK_DUPLICATE_URL,
  JUTHORI_CENTRAL_LIBRARY_SAVE_URL,
  JUTHORI_CENTRAL_LIBRARY_SYNC_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';

export type CentralLibraryActorRole =
  | 'maestro'
  | 'general_manager'
  | 'librarian'
  | 'research_manager'
  | 'researcher';

export type CentralLibraryPdfFilter = 'all' | 'with_pdf' | 'without_pdf';

export type CentralLibraryUsageFilter =
  | 'all'
  | 'linked_any'
  | 'alpha'
  | 'adam_projects'
  | 'unindexed_gems'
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

export interface CentralLibraryResourceItem {
  resource_id: string;
  short_id?: string | null;
  title: string;
  author?: string | null;
  type?: string | null;
  edition?: string | null;
  edition_number?: string | number | null;
  publishers?: string | null;
  pub_year?: string | number | null;
  place_of_publication?: string | null;
  country?: string | null;
  notes?: string | null;
  has_pdf: boolean;
  volumes_count: number;
  total_pages_sum: number;
  files: CentralLibraryFileItem[];
  adam_projects: string[];
  alpha_records_count: number;
  adam_mentions_count: number;
  lake3_records_count: number;
  siblings_editions_count: number;
  is_calibrated: boolean;
  updated?: string | null;
}

export interface CentralLibraryStats {
  total_resources: number;
  with_pdf: number;
  without_pdf: number;
  total_pdf_files?: number;
  linked_any: number;
  linked_alpha: number;
  linked_adam_projects: number;
  linked_lake3?: number;
  unindexed_gems: number;
  duplicate_editions: number;
  calibrated: number;
}

export interface CentralLibrarySyncMeta {
  last_synced_at?: string | null;
  last_sync_status?: string | null;
  last_sync_mode?: string | null;
  last_sync_duration_ms?: number | null;
  synced_resources_count?: number | null;
  synced_files_count?: number | null;
  source?: string | null;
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
  pdf_filter?: CentralLibraryPdfFilter;
  usage_filter?: CentralLibraryUsageFilter;
  category?: string;
  page?: number;
  page_size?: number;
}

export interface SaveCentralResourcePayload {
  actor_role: CentralLibraryActorRole;
  resource_id?: string;
  title: string;
  type?: string;
  author?: string;
  edition?: string;
  edition_number?: string;
  publishers?: string;
  pub_year?: string;
  place_of_publication?: string;
  country?: string;
  notes?: string;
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
 * Exclusively grants full Central Library management (add/edit/upload S3 PDF/relink/sync)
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

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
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
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/[،,|]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeResourceItem(
  raw: Record<string, unknown>
): CentralLibraryResourceItem {
  const rawFiles = Array.isArray(raw.files) ? raw.files : [];
  const files: CentralLibraryFileItem[] = rawFiles
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
    .map((f) => ({
      dig_id: (f.dig_id as string | number | null) ?? null,
      volume: (f.volume as number | string | null) ?? null,
      label: typeof f.label === 'string' ? f.label : null,
      name: typeof f.name === 'string' ? f.name : typeof f.filename === 'string' ? f.filename : null,
      filename: typeof f.filename === 'string' ? f.filename : typeof f.name === 'string' ? f.name : null,
      s3_key: typeof f.s3_key === 'string' ? f.s3_key : null,
      pages: f.pages !== undefined && f.pages !== null ? asNumber(f.pages) : null,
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

  return {
    resource_id: String(raw.resource_id || raw.id || ''),
    short_id: typeof raw.short_id === 'string' ? raw.short_id : null,
    title: String(raw.title || raw.clean_book_title || 'مصدر بدون عنوان').trim(),
    author: typeof raw.author === 'string' ? raw.author : null,
    type: typeof raw.type === 'string' ? raw.type : 'BOOK',
    edition: typeof raw.edition === 'string' ? raw.edition : null,
    edition_number:
      raw.edition_number !== undefined && raw.edition_number !== null
        ? String(raw.edition_number)
        : null,
    publishers: typeof raw.publishers === 'string' ? raw.publishers : null,
    pub_year:
      raw.pub_year !== undefined && raw.pub_year !== null
        ? String(raw.pub_year)
        : null,
    place_of_publication:
      typeof raw.place_of_publication === 'string'
        ? raw.place_of_publication
        : null,
    country: typeof raw.country === 'string' ? raw.country : null,
    notes: typeof raw.notes === 'string' ? raw.notes : null,
    has_pdf: hasPdf,
    volumes_count: volumesCount,
    total_pages_sum: asNumber(raw.total_pages_sum, 0),
    files,
    adam_projects: normalizeAdamProjects(raw.adam_projects),
    alpha_records_count: asNumber(raw.alpha_records_count, 0),
    adam_mentions_count: asNumber(raw.adam_mentions_count, 0),
    lake3_records_count: asNumber(raw.lake3_records_count, 0),
    siblings_editions_count: asNumber(raw.siblings_editions_count, 1),
    is_calibrated: Boolean(raw.is_calibrated),
    updated: typeof raw.updated === 'string' ? raw.updated : null,
  };
}

function normalizeStats(raw: unknown): CentralLibraryStats {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const total = asNumber(s.total_resources ?? s.total ?? s.catalog_total, 0);
  const withPdf = asNumber(s.with_pdf ?? s.digitized_resources, 0);
  return {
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
    linked_lake3: s.linked_lake3 !== undefined ? asNumber(s.linked_lake3) : undefined,
    unindexed_gems: asNumber(s.unindexed_gems, 0),
    duplicate_editions: asNumber(s.duplicate_editions, 0),
    calibrated: asNumber(s.calibrated, 0),
  };
}

export async function fetchCentralLibraryList(
  params: CentralLibraryListParams,
  externalSignal?: AbortSignal
): Promise<CentralLibraryListResponse> {
  const qs = new URLSearchParams();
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
  qs.set('page', String(Math.max(1, params.page || 1)));
  qs.set('page_size', String(params.page_size || 25));

  try {
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_CENTRAL_LIBRARY_LIST_URL}?${qs.toString()}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 18000,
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
      author: (payload.author || '').trim(),
      edition: (payload.edition || '').trim(),
      edition_number: (payload.edition_number || '').trim(),
      publishers: (payload.publishers || '').trim(),
      pub_year: (payload.pub_year || '').trim(),
      place_of_publication: (payload.place_of_publication || '').trim(),
      country: (payload.country || '').trim(),
      notes: (payload.notes || '').trim(),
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
      timeoutMs: 25000,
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
        parsed.data.resource_id || rawItem?.resource_id || payload.resource_id || ''
      ),
      short_id:
        typeof parsed.data.short_id === 'string'
          ? parsed.data.short_id
          : rawItem?.short_id || undefined,
      item: rawItem,
      message:
        typeof parsed.data.message === 'string'
          ? parsed.data.message
          : 'تم حفظ بيانات المصدر ثنائياً في آدم برايم وجذوري بنجاح.',
    };
  } catch {
    return {
      ok: false,
      error: 'تعذر الاتصال بالخادم أثناء حفظ بيانات المصدر.',
    };
  }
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
  onProgress?: (progress: { percent: number; loaded: number; total: number }) => void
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
      dig_id: (parsed.data.dig_id as string | number | undefined),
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
