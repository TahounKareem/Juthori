/**
 * Centralized Juthori Lineage Engine API Configuration (Official HTTPS Backend)
 * Single source of truth for both browser client (Vite / Hostinger Static) and Express server (`server.ts`).
 */

const FALLBACK_JUTHORI_ENGINE_BASE_URL = 'https://2-28-111-169.sslip.io';

/**
 * Normalizes any raw API URL (whether base URL or full `/api/v1/juthori/...` endpoint)
 * into a clean base URL without trailing slashes.
 */
export function resolveJuthoriEngineBaseUrl(rawUrl?: string | null): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return FALLBACK_JUTHORI_ENGINE_BASE_URL;
  const cleaned = trimmed
    .replace(/\/api\/v1\/juthori\/.*$/i, '')
    .replace(/\/api\/juthori\/.*$/i, '')
    .replace(/\/+$/, '');
  return cleaned || FALLBACK_JUTHORI_ENGINE_BASE_URL;
}

function readConfiguredEnvUrl(): string {
  // 1. Browser / Vite environment variable (`VITE_JUTHORI_API_URL`)
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
    if (metaEnv?.VITE_JUTHORI_API_URL) {
      return metaEnv.VITE_JUTHORI_API_URL;
    }
  } catch {
    // Ignore when running outside Vite
  }

  // 2. Node / Express server environment variable (`VITE_JUTHORI_API_URL`)
  try {
    if (typeof process !== 'undefined' && process?.env) {
      return process.env.VITE_JUTHORI_API_URL || '';
    }
  } catch {
    // Ignore in strict browser sandboxes
  }

  return '';
}

export const JUTHORI_ENGINE_BASE_URL: string = resolveJuthoriEngineBaseUrl(
  readConfiguredEnvUrl()
);

/**
 * Canonical direct HTTPS base URL for the German backend (`juthori_b2c_engine`).
 * Works identically on static production hosting (Hostinger) and local development with full CORS.
 */
export const JUTHORI_BACKEND_HTTPS_URL: string = JUTHORI_ENGINE_BASE_URL;

export function isJuthoriEnvUrlConfigured(): boolean {
  return Boolean(readConfiguredEnvUrl().trim());
}

/**
 * Safe network timeout (12 seconds) for upstream lineage engine requests
 * so UI buttons never freeze or hang indefinitely on slow/unreachable connections.
 */
export const JUTHORI_API_TIMEOUT_MS = 12000;

export const JUTHORI_LINEAGE_SEARCH_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/lineage-search`;
export const JUTHORI_PROXY_LINEAGE_SEARCH_URL = '/api/juthori/lineage-search';
export const JUTHORI_CLOSE_TICKET_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/researcher/close-enrichment-ticket`;
export const JUTHORI_RESOLVE_PDF_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/sources-registry/resolve-pdf`;
export const JUTHORI_CATALOG_STATS_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/sources-registry/catalog-stats`;
export const JUTHORI_PAGE_IMAGE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/sources-registry/page-image`;
export const JUTHORI_SAVE_OFFSET_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/sources-registry/save-offset`;
export const JUTHORI_EDITIONS_CANDIDATES_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/sources-registry/editions-and-candidates`;
export const JUTHORI_REBIND_CITATION_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/sources-registry/rebind-citation`;
export const JUTHORI_SEARCH_IN_BOOK_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/sources-registry/search-in-book`;

// Central Sources Library — Bidirectional Adam Prime RDS + Unified Amazon S3 Endpoints (v2_full_adam_prime)
export const JUTHORI_CENTRAL_LIBRARY_LIST_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/list`;
export const JUTHORI_CENTRAL_LIBRARY_SYNC_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/sync`;
export const JUTHORI_CENTRAL_LIBRARY_SAVE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/save-resource`;
export const JUTHORI_CENTRAL_LIBRARY_PRESIGN_PDF_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/presign-pdf-upload`;
export const JUTHORI_CENTRAL_LIBRARY_FINALIZE_PDF_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/finalize-pdf-upload`;
export const JUTHORI_CENTRAL_LIBRARY_DELETE_PDF_VOLUME_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/delete-pdf-volume`;
export const JUTHORI_CENTRAL_LIBRARY_RELINK_DUPLICATE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/relink-duplicate`;
export const JUTHORI_CENTRAL_LIBRARY_SIBLINGS_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/siblings`;
export const JUTHORI_CENTRAL_LIBRARY_VERIFY_DISTINCT_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/verify-distinct-edition`;
export const JUTHORI_CENTRAL_LIBRARY_DELETE_DUPLICATE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/delete-duplicate-resource`;
export const JUTHORI_CENTRAL_LIBRARY_COVER_IMAGE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/cover-image`;
export const JUTHORI_CENTRAL_LIBRARY_PRESIGN_COVER_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/presign-cover-upload`;
export const JUTHORI_CENTRAL_LIBRARY_FINALIZE_COVER_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/finalize-cover-upload`;
export const JUTHORI_CENTRAL_LIBRARY_LOOKUPS_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/central-library/lookups`;
export const JUTHORI_ADAM_TREE_SEARCH_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/adam-tree/search`;

// Stage 2 — Research Compass, Zero-Cost Local OCR Extraction, Lake 3 Workbench & Sovereign Approval
export const JUTHORI_COMPASS_RECOMMEND_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/research-compass/recommend`;
export const JUTHORI_COMPASS_EXTRACT_PAGE_FREE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/research-compass/extract-page-free`;
export const JUTHORI_LAKE3_SAVE_FINDING_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/lake3-workbench/save-finding`;
export const JUTHORI_LAKE3_QUEUE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/lake3-workbench/queue`;
export const JUTHORI_SOVEREIGN_APPROVE_ENRICHMENT_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/sovereign/approve-enrichment`;

// Stage 3 — Data Lake 4 Zero-Cost Automated Harvest Mine & Multi-Source Entity Clustering
export const JUTHORI_LAKE4_STATS_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/lake4/stats`;
export const JUTHORI_LAKE4_CLUSTERS_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/lake4/clusters`;
export const JUTHORI_LAKE4_CLUSTERS_V2_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/lake4/clusters-v2`;
export const JUTHORI_LAKE4_SOVEREIGN_DISPATCHED_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/lake4/sovereign-dispatched-sources`;
export const JUTHORI_LAKE4_SOVEREIGN_DISPATCH_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/lake4/sovereign-dispatch`;
export const JUTHORI_LAKE4_RUN_BATCH_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/lake4/run-harvest-batch`;
export const JUTHORI_LAKE4_REVIEW_CLUSTER_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/lake4/review-cluster`;

// Stage 4 — Heritage Family Tree Print Studio (Profiles, Sequential Editions & Official Document Codes)
export const JUTHORI_TREE_STUDIO_PROFILE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/tree-studio/profile`;
export const JUTHORI_TREE_STUDIO_SAVE_OR_EXPORT_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/tree-studio/save-or-export`;

// Stage 5 — Live Stripe Payments, Server-Verified Invite Codes & Admin Revenue Ledger
export const JUTHORI_BILLING_REDEEM_INVITE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/billing/redeem-invite`;
export const JUTHORI_BILLING_VERIFY_STRIPE_RETURN_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/billing/verify-stripe-return`;
export const JUTHORI_BILLING_STATUS_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/billing/status`;
export const JUTHORI_BILLING_ADMIN_LEDGER_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/billing/admin-ledger`;

// Stage 6 — User-Isolated Direct Family Node Custom Overlay (Never Mutates Canonical Adam Tree)
export const JUTHORI_FAMILY_NODE_CUSTOM_OVERLAY_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/family-node/custom-overlay`;

// Stage 7 — Multi-Researcher Dual Jurisdiction (Geo × MM Codes), Auto-Routing & Live Ticket State
export const JUTHORI_JURISDICTION_MM_CODES_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/jurisdiction/mm-codes`;
export const JUTHORI_JURISDICTION_RESEARCHERS_UPSERT_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/jurisdiction/researchers/upsert`;
export const JUTHORI_JURISDICTION_EVALUATE_ROUTING_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/jurisdiction/evaluate-routing`;
export const JUTHORI_JURISDICTION_TICKET_STATE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/jurisdiction/ticket-state`;

// Stage 8 — Smart Management Accounting (Invoices AI/Smart Intake, 17-Column Ledger, Lookups, Attachments & Filtered XLSX Export)
export const JUTHORI_ACCOUNTING_ENTRIES_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/entries`;
export const JUTHORI_ACCOUNTING_ENTRIES_UPSERT_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/entries/upsert`;
export const JUTHORI_ACCOUNTING_SETTLE_WITH_PROOF_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/entries/settle-with-proof`;
export const JUTHORI_ACCOUNTING_PARSE_INTAKE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/parse-intake`;
export const JUTHORI_ACCOUNTING_REPARSE_ENTRY_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/reparse-entry`;
export const JUTHORI_ACCOUNTING_REPARSE_ATTACHMENTS_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/reparse-attachments`;
export const JUTHORI_ACCOUNTING_LOOKUPS_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/lookups`;
export const JUTHORI_ACCOUNTING_LOOKUPS_ADD_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/lookups/add`;
export const JUTHORI_ACCOUNTING_EXPORT_XLSX_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/export.xlsx`;
export const JUTHORI_ACCOUNTING_ATTACHMENT_BASE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/attachment`;
export const JUTHORI_ACCOUNTING_UPLOAD_ATTACHMENT_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/upload-attachment`;
export const JUTHORI_ACCOUNTING_REVENUES_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/revenues`;
export const JUTHORI_ACCOUNTING_REVENUES_EXPORT_XLSX_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/revenues/export.xlsx`;
export const JUTHORI_ACCOUNTING_MOBILE_SCAN_BASE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/accounting/mobile-scan`;
export const JUTHORI_ACCOUNTING_MOBILE_SCAN_CREATE_URL = `${JUTHORI_ACCOUNTING_MOBILE_SCAN_BASE_URL}/create`;

// Stage 9 — Executive BI, Score/Tier Governance & Payroll-to-Accounting Sync
export const JUTHORI_EXECUTIVE_OVERVIEW_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/executive/overview`;
export const JUTHORI_EXECUTIVE_EXPORT_SCORECARD_XLSX_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/executive/export-scorecard.xlsx`;
export const JUTHORI_EXECUTIVE_LOG_EVENT_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/executive/log-event`;
export const JUTHORI_EXECUTIVE_WAIVE_PENALTY_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/executive/waive-penalty`;
export const JUTHORI_EXECUTIVE_SAVE_DECISION_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/executive/save-decision`;
export const JUTHORI_EXECUTIVE_POST_DECISION_TO_ACCOUNTING_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/executive/post-decision-to-accounting`;
export const JUTHORI_EXECUTIVE_SAVE_ROLE_METRICS_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/executive/save-role-metrics`;

// Stage 10 — Legal Compliance, Forensic HMAC Timestamps, Staff Attachments & GDPR Audit Trail
export const JUTHORI_COMPLIANCE_FORENSIC_STAMP_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/compliance/forensic-stamp`;
export const JUTHORI_COMPLIANCE_STAFF_FILES_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/compliance/staff-files`;
export const JUTHORI_COMPLIANCE_STAFF_FILES_UPLOAD_URL = `${JUTHORI_COMPLIANCE_STAFF_FILES_URL}/upload`;

// Stage 11 — Enterprise Expansion: Marketing & Growth, Partnerships & B2B Licensing, Isolated Partner Portal, Cybersecurity & Assets
export const JUTHORI_MARKETING_OVERVIEW_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/marketing/overview`;
export const JUTHORI_MARKETING_CAMPAIGN_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/marketing/campaign`;
export const JUTHORI_MARKETING_AMBASSADOR_CODE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/marketing/ambassador-code`;
export const JUTHORI_MARKETING_SITE_BANNER_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/marketing/site-banner`;

export const JUTHORI_PARTNERSHIPS_OVERVIEW_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/partnerships/overview`;
export const JUTHORI_PARTNERSHIPS_INBOUND_HERITAGE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/partnerships/inbound-heritage`;
export const JUTHORI_PARTNERSHIPS_B2B_PARTNER_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/partnerships/b2b-partner`;

export const JUTHORI_PARTNER_PORTAL_LOGIN_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/partner-portal/login`;
export const JUTHORI_PARTNER_PORTAL_QUERY_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/partner-portal/query`;

export const JUTHORI_CYBERSECURITY_OVERVIEW_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/cybersecurity/overview`;
export const JUTHORI_CYBERSECURITY_TRIGGER_BACKUP_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/cybersecurity/trigger-backup`;
export const JUTHORI_CYBERSECURITY_SIGN_CHECKLIST_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/cybersecurity/sign-daily-checklist`;
export const JUTHORI_CYBERSECURITY_IP_RULE_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/cybersecurity/ip-rule`;
export const JUTHORI_CYBERSECURITY_ACCEPT_INTEGRITY_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/cybersecurity/accept-integrity-baseline`;

// Stage 12 — Zero-Trust Auto-Telemetry Checklists, 30-Day Discipline Heatmaps & Sovereign Red-Day Waiver
export const JUTHORI_TELEMETRY_EVALUATE_CHECKLIST_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/telemetry/evaluate-checklist`;
export const JUTHORI_TELEMETRY_TEAM_HEATMAPS_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/telemetry/team-heatmaps`;
export const JUTHORI_TELEMETRY_WAIVE_RED_DAY_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/telemetry/waive-red-day`;

// Stage 13 — Unified System Audit, Master Institutional Stats & Team Activity Log
export const JUTHORI_SYSTEM_AUDIT_LOG_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/system-audit/log`;
export const JUTHORI_SYSTEM_AUDIT_LOGS_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/system-audit/logs`;
export const JUTHORI_SYSTEM_AUDIT_MASTER_STATS_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/system-audit/master-stats`;
export const JUTHORI_SYSTEM_AUDIT_EXPORT_XLSX_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/system-audit/export.xlsx`;

// Stage 14 — Public Knowledge Center & Homepage Featured Articles Mirror (Zero-Auth Visitor Feed)
export const JUTHORI_PUBLIC_CMS_FEED_URL = `${JUTHORI_BACKEND_HTTPS_URL}/api/v1/juthori/public/cms-feed`;

export interface SafeJsonResult<T = unknown> {
  ok: boolean;
  status: number;
  isJson: boolean;
  data: T | null;
  error?: string;
}

/**
 * Safely parses a `fetch` response as JSON after verifying `content-type` and guarding
 * against HTML 404/fallback pages (such as static hosting responses) so the UI never crashes.
 */
export async function safeParseJsonResponse<T = Record<string, unknown>>(
  resp: Response
): Promise<SafeJsonResult<T>> {
  const contentType = (resp.headers.get('content-type') || '').toLowerCase();
  let rawText = '';
  try {
    rawText = await resp.text();
  } catch {
    return {
      ok: false,
      status: resp.status,
      isJson: false,
      data: null,
      error: `تعذر قراءة استجابة الخادم (HTTP ${resp.status})`,
    };
  }

  const trimmed = rawText.trim();
  const looksLikeHtml =
    contentType.includes('text/html') ||
    /^<!doctype\s+html/i.test(trimmed) ||
    /^<html[\s>]/i.test(trimmed) ||
    trimmed.startsWith('<');

  if (looksLikeHtml || !trimmed) {
    return {
      ok: false,
      status: resp.status,
      isJson: false,
      data: null,
      error: looksLikeHtml
        ? `استجابة غير صالحة من الخادم (HTML بدلاً من JSON · HTTP ${resp.status})`
        : `استجابة فارغة من الخادم (HTTP ${resp.status})`,
    };
  }

  const declaredJson =
    contentType.includes('application/json') || contentType.includes('+json');

  try {
    const parsed = JSON.parse(trimmed) as T;
    const validPayload =
      declaredJson || (parsed !== null && typeof parsed === 'object');
    return {
      ok: resp.ok && validPayload,
      status: resp.status,
      isJson: validPayload,
      data: validPayload ? parsed : null,
      error: !resp.ok ? `HTTP ${resp.status}` : undefined,
    };
  } catch {
    return {
      ok: false,
      status: resp.status,
      isJson: false,
      data: null,
      error: `استجابة JSON غير صالحة من الخادم (HTTP ${resp.status})`,
    };
  }
}

function readTeamSessionActorHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem('juthori_team_authenticated_session');
    if (!raw) return {};
    const parsed = JSON.parse(raw) as {
      name?: string;
      email?: string;
      role?: string;
    };
    const out: Record<string, string> = {};
    if (parsed?.name && parsed.name.trim()) {
      out['X-Actor-Name'] = encodeURIComponent(parsed.name.trim());
    }
    if (parsed?.email && parsed.email.trim()) {
      out['X-Actor-Email'] = encodeURIComponent(parsed.email.trim().toLowerCase());
    }
    if (parsed?.role && parsed.role.trim()) {
      out['X-Actor-Role'] = encodeURIComponent(parsed.role.trim());
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Executes a `fetch` request protected by an `AbortController` timeout (default 12s)
 * and optional external `AbortSignal`. Automatically attaches encoded `X-Actor-*`
 * headers on Juthori backend requests so server audit middleware attributes every action.
 */
export async function fetchJuthoriWithTimeout(
  url: string,
  options: RequestInit & {
    timeoutMs?: number;
    externalSignal?: AbortSignal;
  } = {}
): Promise<Response> {
  const {
    timeoutMs = JUTHORI_API_TIMEOUT_MS,
    externalSignal,
    ...fetchInit
  } = options;

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  let mergedHeaders = fetchInit.headers;
  if (url.includes('/api/v1/juthori/')) {
    const actorHeaders = readTeamSessionActorHeaders();
    if (Object.keys(actorHeaders).length > 0) {
      const headersObj = new Headers(fetchInit.headers || undefined);
      for (const [k, v] of Object.entries(actorHeaders)) {
        if (!headersObj.has(k)) {
          headersObj.set(k, v);
        }
      }
      mergedHeaders = headersObj;
    }
  }

  try {
    return await fetch(url, {
      ...fetchInit,
      cache: fetchInit.cache ?? 'no-store',
      headers: mergedHeaders,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}
