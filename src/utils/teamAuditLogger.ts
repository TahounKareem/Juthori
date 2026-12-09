/**
 * Centralized Team Audit Logger & Actor Identity Header Provider.
 * Records frontend/Firestore operations to `/api/v1/juthori/system-audit/log`
 * and injects URL-encoded `X-Actor-Name`, `X-Actor-Email`, and `X-Actor-Role`
 * headers into backend API requests so server-side middleware attributes every
 * action to the real authenticated staff member.
 */

import {
  JUTHORI_SYSTEM_AUDIT_LOG_URL,
  JUTHORI_SYSTEM_AUDIT_LOGS_URL,
  JUTHORI_SYSTEM_AUDIT_MASTER_STATS_URL,
  JUTHORI_SYSTEM_AUDIT_EXPORT_XLSX_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';
import { normalizeRole } from '../constants/rolesRegistry';

export type TeamAuditActionType =
  | 'LOGIN'
  | 'LOGOUT'
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'STATUS_CHANGE'
  | 'PERMISSION_CHANGE'
  | 'APPROVE'
  | 'EXPORT';

export type TeamAuditModuleKey =
  | 'ACCOUNTING'
  | 'RESEARCH'
  | 'ADAM_TREE'
  | 'USERS_RBAC'
  | 'CMS'
  | 'ORDERS_SUPPORT'
  | 'COMPLIANCE'
  | 'MARKETING'
  | 'PUBLIC_RELATIONS'
  | 'CYBERSECURITY'
  | 'EXECUTIVE'
  | 'LIBRARY'
  | 'SYSTEM_AUDIT';

export type TeamAuditSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export interface ActiveAuditActor {
  uid: string;
  displayName: string;
  email: string;
  role: string;
}

export interface LogTeamActionInput {
  action_type: TeamAuditActionType;
  module_key: TeamAuditModuleKey | string;
  module_label_ar: string;
  target_ref?: string;
  summary_ar: string;
  details?: Record<string, unknown> | string | null;
  severity?: TeamAuditSeverity;
  actorOverride?: Partial<ActiveAuditActor>;
}

const TEAM_PORTAL_SESSION_STORAGE_KEY = 'juthori_team_authenticated_session';
let activeActorMemory: ActiveAuditActor | null = null;

export function setActiveAuditActor(actor: {
  uid?: string;
  id?: string;
  displayName?: string;
  name?: string;
  email?: string;
  role?: string;
} | null): void {
  if (!actor || (!actor.email && !actor.displayName && !actor.name)) {
    activeActorMemory = null;
    return;
  }
  activeActorMemory = {
    uid: String(actor.uid || actor.id || actor.email || '').trim(),
    displayName: String(actor.displayName || actor.name || '').trim(),
    email: String(actor.email || '').trim().toLowerCase(),
    role: normalizeRole(actor.role),
  };
}

export function clearActiveAuditActor(): void {
  activeActorMemory = null;
}

export function getActiveAuditActor(): ActiveAuditActor | null {
  if (activeActorMemory && (activeActorMemory.email || activeActorMemory.displayName)) {
    return activeActorMemory;
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(TEAM_PORTAL_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      id?: string;
      canonicalMemberId?: string;
      name?: string;
      email?: string;
      role?: string;
    };
    if (!parsed || (!parsed.email && !parsed.name)) return null;
    return {
      uid: String(parsed.canonicalMemberId || parsed.id || parsed.email || '').trim(),
      displayName: String(parsed.name || '').trim(),
      email: String(parsed.email || '').trim().toLowerCase(),
      role: normalizeRole(parsed.role),
    };
  } catch {
    return null;
  }
}

/**
 * Produces URL-encoded actor headers (`X-Actor-Name`, `X-Actor-Email`, `X-Actor-Role`)
 * safe for HTTP/1.1 & Fetch Headers (ASCII-only via encodeURIComponent).
 */
export function getTeamActorHeaders(
  override?: Partial<ActiveAuditActor>
): Record<string, string> {
  const current = getActiveAuditActor();
  const name = String(override?.displayName || current?.displayName || '').trim();
  const email = String(override?.email || current?.email || '').trim().toLowerCase();
  const role = override?.role
    ? normalizeRole(override.role)
    : current?.role
    ? normalizeRole(current.role)
    : '';

  const headers: Record<string, string> = {};
  if (name) headers['X-Actor-Name'] = encodeURIComponent(name);
  if (email) headers['X-Actor-Email'] = encodeURIComponent(email);
  if (role) headers['X-Actor-Role'] = encodeURIComponent(role);
  return headers;
}

export const TEAM_AUDIT_SYNC_EVENT = 'juthori-team-audit-sync';

/**
 * Sends a team audit event in the background to `/api/v1/juthori/system-audit/log`.
 * Never throws or blocks user interactions.
 */
export async function logTeamAction(input: LogTeamActionInput): Promise<void> {
  try {
    const current = getActiveAuditActor();
    const uid = String(input.actorOverride?.uid || current?.uid || 'staff_unknown').trim();
    const displayName = String(
      input.actorOverride?.displayName || current?.displayName || 'عضو فريق'
    ).trim();
    const email = String(
      input.actorOverride?.email || current?.email || ''
    )
      .trim()
      .toLowerCase();
    const normalizedRole = normalizeRole(
      input.actorOverride?.role || current?.role || 'باحث مختص'
    );

    const severity: TeamAuditSeverity =
      input.severity ||
      (input.action_type === 'DELETE'
        ? 'CRITICAL'
        : input.action_type === 'PERMISSION_CHANGE'
        ? 'WARNING'
        : 'INFO');

    const payload = {
      uid,
      actor_uid: uid,
      actor_name: displayName,
      actor_email: email,
      actor_role: normalizedRole,
      action_type: input.action_type,
      module_key: input.module_key,
      module_label_ar: input.module_label_ar,
      target_ref: String(input.target_ref || '').trim().slice(0, 180),
      summary_ar: String(input.summary_ar || '').trim().slice(0, 600),
      details:
        input.details && typeof input.details === 'object'
          ? input.details
          : input.details
          ? { note: String(input.details).slice(0, 1200) }
          : {},
      severity,
      source: 'FRONTEND_CLIENT',
      client_timestamp_utc: new Date().toISOString(),
    };

    const resp = await fetchJuthoriWithTimeout(JUTHORI_SYSTEM_AUDIT_LOG_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...getTeamActorHeaders({
          uid,
          displayName,
          email,
          role: normalizedRole,
        }),
      },
      body: JSON.stringify(payload),
      timeoutMs: 8000,
    });

    if (resp.ok && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(TEAM_AUDIT_SYNC_EVENT));
    }
  } catch {
    // Non-blocking audit logging: never disrupt active staff workflow
  }
}

// =============================================================================
// SYSTEM AUDIT READ & EXPORT API CLIENT
// =============================================================================

export interface SystemAuditLogEntry {
  id: string;
  created_at_utc: string;
  actor_uid?: string;
  actor_name: string;
  actor_email: string;
  actor_role: string;
  action_type: string;
  module_key: string;
  module_label_ar: string;
  target_ref: string;
  summary_ar: string;
  details?: Record<string, unknown> | string | null;
  severity: string;
  ip_address: string;
  http_method?: string;
  http_path?: string;
}

export interface SystemAuditLogsResponse {
  ok: boolean;
  counters: {
    total_logs: number;
    today_logs: number;
    critical_logs: number;
  };
  actors: Array<{ name: string; email: string; role?: string }>;
  logs: SystemAuditLogEntry[];
  error?: string;
}

export interface SystemAuditMasterStatsResponse {
  ok: boolean;
  generated_at_utc?: string;
  executive_and_accounting?: {
    window?: {
      period_month?: string;
      start_date?: string;
      end_date?: string;
    };
    accounting?: {
      total_entries_all_time?: number;
      period_entries_count?: number;
      documented_rate_pct?: number;
      full_cycle_docs_pct?: number;
      undocumented_period_count?: number;
      unpaid_overdue_count?: number;
      paid_by_currency?: Record<string, number>;
      unpaid_by_currency?: Record<string, number>;
      refunded_by_currency?: Record<string, number>;
      normalized_paid_usd?: number;
      prev_normalized_paid_usd?: number;
      spend_delta_pct?: number;
      by_category?: Array<{ category: string; usd_equiv: number }>;
      top_vendors?: Array<{ vendor: string; usd_equiv: number }>;
    };
    scientific_factory?: {
      books_total?: number;
      books_by_status?: Record<string, number>;
      sovereign_directed_books?: number;
      pages_scanned_total?: number;
      clusters_total?: number;
      clusters_novel?: number;
      clusters_linked_to_adam?: number;
      clusters_multi_source_merged?: number;
      clusters_reviewed_count?: number;
      clusters_by_review?: Record<string, number>;
      mentions_total?: number;
      avg_cluster_confidence?: number;
      researcher_scopes?: Array<{
        researcher_id: string;
        email: string;
        display_name: string;
        role_title: string;
        is_active?: number;
      }>;
      active_subscriptions?: number;
      subscription_revenue_usd?: number;
      compliance_uploaded_files_count?: number;
    };
  };
  marketing?: {
    accounting_marketing_spend_usd?: number;
    effective_marketing_spend_usd?: number;
    attributed_revenue_usd?: number;
    paid_subscribers_count?: number;
    promo_activations_count?: number;
    cac_usd?: number;
    roas_multiplier?: number;
  };
  public_relations_b2b?: {
    inbound_partners_count?: number;
    manuscripts_ingested_total?: number;
    active_b2b_licenses?: number;
    annual_b2b_arr_usd?: number;
  };
  cybersecurity?: {
    today_checklist_signed?: boolean;
    monthly_checklist_compliance_pct?: number;
    server_health?: {
      disk_total_gb?: number;
      disk_used_gb?: number;
      disk_free_gb?: number;
      disk_used_pct?: number;
      cpu_load_1m?: number;
      ram_total_mb?: number;
      ram_used_pct?: number;
    };
    engine_files_verified?: number;
    modified_files?: number;
    backups_count?: number;
    blocked_ips_count?: number;
  };
  subscriptions?: {
    total_rows?: number;
    active_paid?: number;
    invite_code_users?: number;
  };
  research_scopes?: Array<{
    researcher_id?: string;
    email?: string;
    display_name?: string;
    role_title?: string;
    is_active?: number;
  }>;
  compliance_files_count?: number;
  error?: string;
}

export async function fetchSystemAuditMasterStats(params?: {
  period_month?: string;
  start_date?: string;
  end_date?: string;
}): Promise<SystemAuditMasterStatsResponse> {
  try {
    const qs = new URLSearchParams();
    if (params?.period_month) qs.set('period_month', params.period_month);
    if (params?.start_date) qs.set('start_date', params.start_date);
    if (params?.end_date) qs.set('end_date', params.end_date);
    const url = qs.toString()
      ? `${JUTHORI_SYSTEM_AUDIT_MASTER_STATS_URL}?${qs.toString()}`
      : JUTHORI_SYSTEM_AUDIT_MASTER_STATS_URL;

    const resp = await fetchJuthoriWithTimeout(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      timeoutMs: 12000,
    });
    const parsed = await safeParseJsonResponse<SystemAuditMasterStatsResponse>(resp);
    if (!parsed.ok || !parsed.data) {
      return { ok: false, error: parsed.error || 'تعذر تحميل الإحصائيات الشاملة.' };
    }
    return parsed.data;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم.',
    };
  }
}

export async function fetchSystemAuditLogs(params?: {
  q?: string;
  actor?: string;
  action_type?: string;
  module_key?: string;
  severity?: string;
  start_date?: string;
  end_date?: string;
  limit?: number;
}): Promise<SystemAuditLogsResponse> {
  try {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.actor) qs.set('actor', params.actor);
    if (params?.action_type) qs.set('action_type', params.action_type);
    if (params?.module_key) qs.set('module_key', params.module_key);
    if (params?.severity) qs.set('severity', params.severity);
    if (params?.start_date) qs.set('start_date', params.start_date);
    if (params?.end_date) qs.set('end_date', params.end_date);
    qs.set('limit', String(params?.limit || 250));

    const url = `${JUTHORI_SYSTEM_AUDIT_LOGS_URL}?${qs.toString()}`;
    const resp = await fetchJuthoriWithTimeout(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      timeoutMs: 12000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        counters: { total_logs: 0, today_logs: 0, critical_logs: 0 },
        actors: [],
        logs: [],
        error: parsed.error || 'تعذر تحميل سجل حركات الفريق.',
      };
    }

    const d = parsed.data;
    const rawLogs = Array.isArray(d.logs) ? d.logs : [];
    const logs: SystemAuditLogEntry[] = rawLogs
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((item, idx) => {
        let parsedDetails: Record<string, unknown> | string | null = null;
        if (item.details && typeof item.details === 'object') {
          parsedDetails = item.details as Record<string, unknown>;
        } else if (typeof item.details_json === 'string' && item.details_json.trim()) {
          try {
            parsedDetails = JSON.parse(item.details_json) as Record<string, unknown>;
          } catch {
            parsedDetails = item.details_json;
          }
        } else if (typeof item.details === 'string' && item.details.trim()) {
          try {
            parsedDetails = JSON.parse(item.details) as Record<string, unknown>;
          } catch {
            parsedDetails = item.details;
          }
        }

        const rawRole = String(item.actor_role || '');
        return {
          id: String(item.id ?? item.log_id ?? `audit_${idx}`),
          created_at_utc: String(
            item.created_at_utc ?? item.created_at ?? item.timestamp ?? ''
          ),
          actor_uid: String(item.actor_uid ?? item.uid ?? ''),
          actor_name: String(item.actor_name ?? item.actor ?? 'النظام'),
          actor_email: String(item.actor_email ?? ''),
          actor_role: rawRole ? normalizeRole(rawRole) : '',
          action_type: String(item.action_type ?? 'UPDATE').toUpperCase(),
          module_key: String(item.module_key ?? ''),
          module_label_ar: String(item.module_label_ar ?? item.module_key ?? ''),
          target_ref: String(item.target_ref ?? ''),
          summary_ar: String(item.summary_ar ?? item.summary ?? ''),
          details: parsedDetails,
          severity: String(item.severity ?? 'INFO').toUpperCase(),
          ip_address: String(item.ip_address ?? item.ip ?? '—'),
          http_method: String(item.http_method ?? ''),
          http_path: String(item.http_path ?? ''),
        };
      });

    const rawActors = Array.isArray(d.actors) ? d.actors : [];
    const actors = rawActors
      .map((a) => {
        if (typeof a === 'string') {
          return { name: a, email: '', role: '' };
        }
        if (a && typeof a === 'object') {
          const obj = a as Record<string, unknown>;
          return {
            name: String(obj.name ?? obj.actor_name ?? obj.email ?? ''),
            email: String(obj.email ?? obj.actor_email ?? ''),
            role: obj.role ? normalizeRole(String(obj.role)) : '',
          };
        }
        return null;
      })
      .filter((x): x is { name: string; email: string; role: string } =>
        Boolean(x && (x.name || x.email))
      );

    const countersRaw = (d.counters as Record<string, unknown> | undefined) || {};
    return {
      ok: true,
      counters: {
        total_logs: Number(countersRaw.total_logs ?? logs.length) || 0,
        today_logs: Number(countersRaw.today_logs ?? 0) || 0,
        critical_logs: Number(countersRaw.critical_logs ?? 0) || 0,
      },
      actors,
      logs,
    };
  } catch (err) {
    return {
      ok: false,
      counters: { total_logs: 0, today_logs: 0, critical_logs: 0 },
      actors: [],
      logs: [],
      error: err instanceof Error ? err.message : 'تعذر تحميل سجل الحركات.',
    };
  }
}

export function buildSystemAuditExportUrl(params?: {
  q?: string;
  actor?: string;
  action_type?: string;
  module_key?: string;
}): string {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.actor) qs.set('actor', params.actor);
  if (params?.action_type) qs.set('action_type', params.action_type);
  if (params?.module_key) qs.set('module_key', params.module_key);
  const str = qs.toString();
  return str
    ? `${JUTHORI_SYSTEM_AUDIT_EXPORT_XLSX_URL}?${str}`
    : JUTHORI_SYSTEM_AUDIT_EXPORT_XLSX_URL;
}
