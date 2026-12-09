/**
 * Stage 12 — Zero-Trust Auto-Telemetry Checklist & 30-Day Discipline Heatmap Service
 * 100% System-Locked Read-Only Telemetry evaluated live on the German HTTPS server
 * (`/api/v1/juthori/telemetry/...`) using live Firestore signals + PostgreSQL/SQLite telemetry.
 */

import {
  JUTHORI_TELEMETRY_EVALUATE_CHECKLIST_URL,
  JUTHORI_TELEMETRY_TEAM_HEATMAPS_URL,
  JUTHORI_TELEMETRY_WAIVE_RED_DAY_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';
import type { RoleKpiProfileKey } from './executiveRoleKpiEngine';

export const TELEMETRY_CHECKLIST_SYNC_EVENT = 'juthori-telemetry-checklist-sync';

export type TelemetryCadence = 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type TelemetryItemStatus = 'GREEN' | 'IN_PROGRESS' | 'RED';
export type TelemetryHeatmapDayState =
  | 'GREEN'
  | 'WAIVED_GREEN'
  | 'IN_PROGRESS'
  | 'RED'
  | 'NO_DATA';

export interface TelemetryChecklistItem {
  item_id: string;
  cadence: TelemetryCadence;
  title_ar: string;
  status: TelemetryItemStatus;
  metric_badge: string;
  action_tab?: string;
  fix_hint_ar?: string;
  is_system_locked: boolean;
}

export interface TelemetryChecklistSummary {
  green_count: number;
  in_progress_count: number;
  red_count: number;
  total_count: number;
  completion_pct: number;
  live_xp_pulse: number;
  overall_state: TelemetryItemStatus;
}

export interface TelemetryHeatmapDay {
  date: string; // YYYY-MM-DD
  day_num: number; // 1..31
  state: TelemetryHeatmapDayState;
  red_reasons: string[];
  is_waived: boolean;
  snap_key?: string;
  waive_note?: string;
  waived_by?: string;
  waived_at?: string;
  completion_pct?: number;
}

export interface MemberDisciplineHeatmap {
  member_id: string;
  member_email?: string;
  member_name?: string;
  period_month: string;
  green_days: number;
  waived_days: number;
  unwaived_red_days: number;
  best_green_streak: number;
  streak_bonus_score: number;
  red_penalty_score: number;
  net_discipline_score_delta: number;
  days: TelemetryHeatmapDay[];
}

export interface EvaluateTelemetryChecklistRequest {
  member_id: string;
  member_email?: string;
  member_name?: string;
  role_profile_key: RoleKpiProfileKey;
  period_month?: string;
  firestore_signals?: Record<string, number | boolean | string>;
}

export interface EvaluateTelemetryChecklistResponse {
  ok: boolean;
  connected: boolean;
  role_profile_key: RoleKpiProfileKey;
  evaluated_at_utc?: string;
  summary: TelemetryChecklistSummary;
  items: TelemetryChecklistItem[];
  heatmap_30d?: MemberDisciplineHeatmap | null;
  error?: string;
}

export interface TeamDisciplineHeatmapsResponse {
  ok: boolean;
  connected: boolean;
  period_month: string;
  heatmaps: Record<string, MemberDisciplineHeatmap>;
  error?: string;
}

export interface WaiveRedDayRequest {
  snap_key: string;
  member_id?: string;
  member_email?: string;
  date?: string;
  period_month?: string;
  waive_note: string;
  waived_by: string;
}

export interface WaiveRedDayResponse {
  ok: boolean;
  message?: string;
  error?: string;
  heatmap?: MemberDisciplineHeatmap | null;
}

function toNum(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const cleaned = v.replace(/,/g, '').trim();
    if (!cleaned) return fallback;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function toStr(v: unknown, fallback = ''): string {
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return fallback;
}

export function getCurrentTelemetryYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function emitTelemetryChecklistSync(roleProfileKey?: RoleKpiProfileKey): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent(TELEMETRY_CHECKLIST_SYNC_EVENT, {
        detail: { role_profile_key: roleProfileKey || null, at: Date.now() },
      })
    );
  } catch {
    // Ignore CustomEvent issues
  }
}

function normalizeStatus(raw: unknown): TelemetryItemStatus {
  const s = toStr(raw, 'IN_PROGRESS').toUpperCase();
  if (s === 'GREEN' || s === 'WAIVED_GREEN' || s === 'PASS' || s === 'OK') return 'GREEN';
  if (s === 'RED' || s === 'FAIL' || s === 'BREACH' || s === 'OVERDUE') return 'RED';
  return 'IN_PROGRESS';
}

function normalizeCadence(raw: unknown): TelemetryCadence {
  const s = toStr(raw, 'DAILY').toUpperCase();
  if (s === 'WEEKLY') return 'WEEKLY';
  if (s === 'MONTHLY') return 'MONTHLY';
  return 'DAILY';
}

function normalizeHeatmapDayState(
  rawState: unknown,
  isWaived: boolean
): TelemetryHeatmapDayState {
  const s = toStr(rawState, 'NO_DATA').toUpperCase();
  if (s === 'WAIVED_GREEN' || (isWaived && (s === 'RED' || s === 'GREEN'))) {
    return 'WAIVED_GREEN';
  }
  if (s === 'GREEN') return 'GREEN';
  if (s === 'RED') return 'RED';
  if (s === 'IN_PROGRESS') return 'IN_PROGRESS';
  return 'NO_DATA';
}

function normalizeChecklistItem(
  raw: Record<string, unknown>,
  idx: number
): TelemetryChecklistItem {
  return {
    item_id: toStr(raw.item_id ?? raw.id ?? raw.code, `ITEM_${idx + 1}`),
    cadence: normalizeCadence(raw.cadence),
    title_ar: toStr(raw.title_ar ?? raw.title, 'مهمة تحقق آلية'),
    status: normalizeStatus(raw.status),
    metric_badge: toStr(raw.metric_badge ?? raw.badge, ''),
    action_tab: toStr(raw.action_tab) || undefined,
    fix_hint_ar: toStr(raw.fix_hint_ar ?? raw.fix_hint) || undefined,
    is_system_locked: raw.is_system_locked !== false,
  };
}

function normalizeHeatmapDay(
  raw: Record<string, unknown>,
  memberId: string,
  idx: number
): TelemetryHeatmapDay {
  const isWaived = Boolean(raw.is_waived ?? raw.waived ?? false);
  const date = toStr(raw.date ?? raw.snapshot_date);
  const dayNum = Math.max(1, Math.min(31, Math.round(toNum(raw.day_num ?? raw.day, idx + 1))));
  const redReasonsRaw = Array.isArray(raw.red_reasons)
    ? raw.red_reasons
    : Array.isArray(raw.reasons)
    ? raw.reasons
    : [];
  const red_reasons = redReasonsRaw
    .map((r) => toStr(r))
    .filter(Boolean);

  const explicitSnapKey = toStr(raw.snap_key ?? raw.snapshot_key ?? raw.id);
  const derivedSnapKey =
    explicitSnapKey || (memberId && date ? `${memberId}::${date}` : undefined);

  return {
    date,
    day_num: dayNum,
    state: normalizeHeatmapDayState(raw.state ?? raw.status, isWaived),
    red_reasons,
    is_waived: isWaived,
    snap_key: derivedSnapKey,
    waive_note: toStr(raw.waive_note ?? raw.waive_reason ?? raw.note) || undefined,
    waived_by: toStr(raw.waived_by) || undefined,
    waived_at: toStr(raw.waived_at) || undefined,
    completion_pct:
      raw.completion_pct !== undefined && raw.completion_pct !== null
        ? Math.round(toNum(raw.completion_pct, 0))
        : undefined,
  };
}

export function normalizeMemberDisciplineHeatmap(
  raw: Record<string, unknown>,
  fallbackMemberId = ''
): MemberDisciplineHeatmap {
  const memberId = toStr(raw.member_id ?? raw.staff_id, fallbackMemberId);
  const daysRaw = Array.isArray(raw.days) ? raw.days : [];
  const days: TelemetryHeatmapDay[] = daysRaw
    .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
    .map((d, idx) => normalizeHeatmapDay(d, memberId, idx));

  const waivedDays =
    raw.waived_days !== undefined
      ? toNum(raw.waived_days, 0)
      : days.filter((d) => d.state === 'WAIVED_GREEN' || d.is_waived).length;

  const streakBonus = Number(toNum(raw.streak_bonus_score, 0).toFixed(2));
  const redPenalty = Number(Math.abs(toNum(raw.red_penalty_score, 0)).toFixed(2));
  const rawNet =
    raw.net_discipline_score_delta !== undefined &&
    raw.net_discipline_score_delta !== null
      ? toNum(raw.net_discipline_score_delta, streakBonus - redPenalty)
      : streakBonus - redPenalty;

  return {
    member_id: memberId,
    member_email: toStr(raw.member_email ?? raw.email).toLowerCase() || undefined,
    member_name: toStr(raw.member_name ?? raw.name) || undefined,
    period_month: toStr(raw.period_month, getCurrentTelemetryYearMonth()),
    green_days: Math.max(0, Math.round(toNum(raw.green_days, 0))),
    waived_days: Math.max(0, Math.round(waivedDays)),
    unwaived_red_days: Math.max(0, Math.round(toNum(raw.unwaived_red_days, 0))),
    best_green_streak: Math.max(0, Math.round(toNum(raw.best_green_streak, 0))),
    streak_bonus_score: streakBonus,
    red_penalty_score: redPenalty,
    net_discipline_score_delta: Number(rawNet.toFixed(2)),
    days,
  };
}

export function buildEmptyMonthDays(periodMonth: string): TelemetryHeatmapDay[] {
  const match = /^(\d{4})-(\d{2})$/.exec(periodMonth);
  const year = match ? Number(match[1]) : new Date().getFullYear();
  const month = match ? Number(match[2]) : new Date().getMonth() + 1;
  const totalDays = new Date(year, month, 0).getDate();
  const out: TelemetryHeatmapDay[] = [];
  for (let d = 1; d <= totalDays; d++) {
    out.push({
      date: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      day_num: d,
      state: 'NO_DATA',
      red_reasons: [],
      is_waived: false,
    });
  }
  return out;
}

export function createEmptyMemberHeatmap(
  memberId: string,
  periodMonth: string
): MemberDisciplineHeatmap {
  return {
    member_id: memberId,
    period_month: periodMonth,
    green_days: 0,
    waived_days: 0,
    unwaived_red_days: 0,
    best_green_streak: 0,
    streak_bonus_score: 0,
    red_penalty_score: 0,
    net_discipline_score_delta: 0,
    days: buildEmptyMonthDays(periodMonth),
  };
}

export function lookupHeatmapForMember(
  heatmaps: Record<string, MemberDisciplineHeatmap> | undefined,
  member: { id?: string; email?: string; name?: string }
): MemberDisciplineHeatmap | null {
  if (!heatmaps) return null;
  const memberId = toStr(member.id);
  const memberEmail = toStr(member.email).toLowerCase();
  const emailPrefix = memberEmail.split('@')[0] || '';

  if (memberId && heatmaps[memberId]) return heatmaps[memberId];
  if (memberEmail && heatmaps[memberEmail]) return heatmaps[memberEmail];

  const entries = Object.values(heatmaps);
  for (const hm of entries) {
    if (memberId && hm.member_id && hm.member_id.toLowerCase() === memberId.toLowerCase()) {
      return hm;
    }
    if (memberEmail && hm.member_email && hm.member_email.toLowerCase() === memberEmail) {
      return hm;
    }
    if (memberEmail && hm.member_id && hm.member_id.toLowerCase() === memberEmail) {
      return hm;
    }
    if (
      emailPrefix &&
      emailPrefix.length >= 3 &&
      hm.member_id &&
      hm.member_id.toLowerCase() === emailPrefix
    ) {
      return hm;
    }
  }
  return null;
}

export async function evaluateAutoTelemetryChecklist(
  payload: EvaluateTelemetryChecklistRequest
): Promise<EvaluateTelemetryChecklistResponse> {
  const periodMonth = payload.period_month || getCurrentTelemetryYearMonth();
  const emptySummary: TelemetryChecklistSummary = {
    green_count: 0,
    in_progress_count: 0,
    red_count: 0,
    total_count: 0,
    completion_pct: 0,
    live_xp_pulse: 0,
    overall_state: 'IN_PROGRESS',
  };

  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_TELEMETRY_EVALUATE_CHECKLIST_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          member_id: payload.member_id,
          member_email: (payload.member_email || '').trim().toLowerCase(),
          member_name: (payload.member_name || '').trim(),
          role_profile_key: payload.role_profile_key,
          period_month: periodMonth,
          firestore_signals: payload.firestore_signals || {},
        }),
        cache: 'no-store',
        timeoutMs: 12000,
      }
    );

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        connected: false,
        role_profile_key: payload.role_profile_key,
        summary: emptySummary,
        items: [],
        heatmap_30d: null,
        error: parsed.error || 'تعذر الاتصال بمحرك التحقق التلقائي',
      };
    }

    const d = parsed.data;
    const rawItems = Array.isArray(d.items) ? d.items : [];
    const items = rawItems
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((x, idx) => normalizeChecklistItem(x, idx));

    const sRaw =
      d.summary && typeof d.summary === 'object'
        ? (d.summary as Record<string, unknown>)
        : {};
    const greenCount = Math.max(
      0,
      Math.round(
        toNum(
          sRaw.green_count,
          items.filter((i) => i.status === 'GREEN').length
        )
      )
    );
    const redCount = Math.max(
      0,
      Math.round(
        toNum(sRaw.red_count, items.filter((i) => i.status === 'RED').length)
      )
    );
    const inProgressCount = Math.max(
      0,
      Math.round(
        toNum(
          sRaw.in_progress_count,
          items.filter((i) => i.status === 'IN_PROGRESS').length
        )
      )
    );
    const totalCount = Math.max(
      items.length,
      Math.round(toNum(sRaw.total_count, items.length))
    );
    const completionPct = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          toNum(
            sRaw.completion_pct,
            totalCount > 0 ? (greenCount / totalCount) * 100 : 0
          )
        )
      )
    );

    const summary: TelemetryChecklistSummary = {
      green_count: greenCount,
      in_progress_count: inProgressCount,
      red_count: redCount,
      total_count: totalCount,
      completion_pct: completionPct,
      live_xp_pulse: Math.round(toNum(sRaw.live_xp_pulse, 0)),
      overall_state: normalizeStatus(
        sRaw.overall_state ??
          (redCount > 0 ? 'RED' : greenCount === totalCount && totalCount > 0 ? 'GREEN' : 'IN_PROGRESS')
      ),
    };

    const heatmapRaw =
      (d.heatmap_30d && typeof d.heatmap_30d === 'object'
        ? (d.heatmap_30d as Record<string, unknown>)
        : null) ||
      (d.heatmap && typeof d.heatmap === 'object'
        ? (d.heatmap as Record<string, unknown>)
        : null);

    return {
      ok: Boolean(d.ok ?? true),
      connected: true,
      role_profile_key: payload.role_profile_key,
      evaluated_at_utc: toStr(d.evaluated_at_utc) || undefined,
      summary,
      items,
      heatmap_30d: heatmapRaw
        ? normalizeMemberDisciplineHeatmap(heatmapRaw, payload.member_id)
        : null,
    };
  } catch (err) {
    return {
      ok: false,
      connected: false,
      role_profile_key: payload.role_profile_key,
      summary: emptySummary,
      items: [],
      heatmap_30d: null,
      error: err instanceof Error ? err.message : 'تعذر تحميل قائمة التحقق الآلية',
    };
  }
}

export async function fetchTeamDisciplineHeatmaps(
  periodMonth: string
): Promise<TeamDisciplineHeatmapsResponse> {
  const ym = periodMonth || getCurrentTelemetryYearMonth();
  const params = new URLSearchParams();
  params.set('period_month', ym);
  params.set('t', String(Date.now()));

  try {
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_TELEMETRY_TEAM_HEATMAPS_URL}?${params.toString()}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        timeoutMs: 12000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        connected: false,
        period_month: ym,
        heatmaps: {},
        error: parsed.error || 'تعذر تحميل خرائط انضباط الفريق',
      };
    }

    const d = parsed.data;
    const rawMap =
      d.heatmaps && typeof d.heatmaps === 'object'
        ? (d.heatmaps as Record<string, unknown>)
        : {};
    const heatmaps: Record<string, MemberDisciplineHeatmap> = {};
    for (const [k, v] of Object.entries(rawMap)) {
      if (v && typeof v === 'object') {
        heatmaps[k] = normalizeMemberDisciplineHeatmap(
          v as Record<string, unknown>,
          k
        );
      }
    }

    return {
      ok: Boolean(d.ok ?? true),
      connected: true,
      period_month: toStr(d.period_month, ym),
      heatmaps,
    };
  } catch (err) {
    return {
      ok: false,
      connected: false,
      period_month: ym,
      heatmaps: {},
      error: err instanceof Error ? err.message : 'تعذر جلب خرائط انضباط الفريق',
    };
  }
}

export async function waiveRedDisciplineDay(
  payload: WaiveRedDayRequest
): Promise<WaiveRedDayResponse> {
  const cleanNote = payload.waive_note.trim();
  if (!payload.snap_key.trim()) {
    return { ok: false, error: 'مفتاح السجل اليومي (snap_key) مفقود.' };
  }
  if (!cleanNote) {
    return { ok: false, error: 'يرجى كتابة ملاحظة موجزة لسبب الإعفاء السيادي.' };
  }

  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_TELEMETRY_WAIVE_RED_DAY_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          snap_key: payload.snap_key.trim(),
          member_id: payload.member_id || '',
          member_email: (payload.member_email || '').trim().toLowerCase(),
          date: payload.date || '',
          period_month: payload.period_month || getCurrentTelemetryYearMonth(),
          waive_note: cleanNote,
          waive_reason: cleanNote,
          note: cleanNote,
          waived_by: payload.waived_by.trim() || 'المدير العام',
        }),
        cache: 'no-store',
        timeoutMs: 12000,
      }
    );

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        error:
          toStr(parsed.data?.error ?? parsed.data?.detail) ||
          parsed.error ||
          'تعذر حفظ الإعفاء السيادي لليوم المحدد.',
      };
    }

    const hmRaw =
      parsed.data.heatmap && typeof parsed.data.heatmap === 'object'
        ? (parsed.data.heatmap as Record<string, unknown>)
        : parsed.data.heatmap_30d && typeof parsed.data.heatmap_30d === 'object'
        ? (parsed.data.heatmap_30d as Record<string, unknown>)
        : null;

    emitTelemetryChecklistSync();

    return {
      ok: true,
      message:
        toStr(parsed.data.message) ||
        'تم اعتماد الإعفاء السيادي وتحويل اليوم إلى حالة خضراء مع تحديث التقييم.',
      heatmap: hmRaw
        ? normalizeMemberDisciplineHeatmap(hmRaw, payload.member_id || '')
        : null,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالسيرفر لتنفيذ الإعفاء',
    };
  }
}
