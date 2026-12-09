/**
 * Enterprise Expansion Service — Stage 11
 * Typed live API integration for:
 * 1. Marketing & Growth Management (`/api/v1/juthori/marketing/...`)
 * 2. Partnerships, Heritage Inbound CRM & B2B Data Licensing (`/api/v1/juthori/partnerships/...`)
 * 3. Isolated Institutional Partner Portal (`/api/v1/juthori/partner-portal/...`)
 * 4. Cybersecurity, Sovereign Backups & Asset Protection (`/api/v1/juthori/cybersecurity/...`)
 */

import {
  JUTHORI_CYBERSECURITY_ACCEPT_INTEGRITY_URL,
  JUTHORI_CYBERSECURITY_IP_RULE_URL,
  JUTHORI_CYBERSECURITY_OVERVIEW_URL,
  JUTHORI_CYBERSECURITY_SIGN_CHECKLIST_URL,
  JUTHORI_CYBERSECURITY_TRIGGER_BACKUP_URL,
  JUTHORI_MARKETING_AMBASSADOR_CODE_URL,
  JUTHORI_MARKETING_CAMPAIGN_URL,
  JUTHORI_MARKETING_OVERVIEW_URL,
  JUTHORI_MARKETING_SITE_BANNER_URL,
  JUTHORI_PARTNERSHIPS_B2B_PARTNER_URL,
  JUTHORI_PARTNERSHIPS_INBOUND_HERITAGE_URL,
  JUTHORI_PARTNERSHIPS_OVERVIEW_URL,
  JUTHORI_PARTNER_PORTAL_LOGIN_URL,
  JUTHORI_PARTNER_PORTAL_QUERY_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';

// =============================================================================
// SHARED SAFE HELPERS & SYNC EVENTS
// =============================================================================

export const ENTERPRISE_EXPANSION_SYNC_EVENT = 'juthori-enterprise-expansion-sync';

export function emitEnterpriseExpansionSync(
  domain: 'marketing' | 'partnerships' | 'cybersecurity'
): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent(ENTERPRISE_EXPANSION_SYNC_EVENT, { detail: { domain } })
    );
  } catch {
    // Ignore CustomEvent dispatch issues
  }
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

function toBool(v: unknown, fallback = false): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') {
    const lower = v.trim().toLowerCase();
    if (['true', '1', 'yes', 'active', 'on'].includes(lower)) return true;
    if (['false', '0', 'no', 'inactive', 'off'].includes(lower)) return false;
  }
  return fallback;
}

/**
 * Strictly validates that a navigation URL is either a safe relative path (`/foo`)
 * or an `http://` / `https://` URL. Rejects `javascript:`, `data:`, `vbscript:`, etc.
 */
export function sanitizeSafeActionUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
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

/**
 * Neutralizes spreadsheet formula injection for CSV exports (CWE-1236).
 */
function sanitizeCsvCell(val: unknown): string {
  let str =
    val === null || val === undefined
      ? ''
      : typeof val === 'object'
      ? JSON.stringify(val)
      : String(val);
  str = str.replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// =============================================================================
// 1. MARKETING & GROWTH MANAGEMENT
// =============================================================================

export interface MarketingEconomics {
  accounting_marketing_spend_usd: number;
  effective_marketing_spend_usd: number;
  attributed_revenue_usd: number;
  paid_subscribers_count: number;
  promo_activations_count: number;
  cac_usd: number;
  roas_multiplier: number;
}

export interface MarketingCampaignRecord {
  id: string;
  campaign_name: string;
  channel: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  landing_url: string;
  full_utm_url: string;
  budget_usd: number;
  spend_usd: number;
  clicks: number;
  leads_count: number;
  paid_conversions: number;
  revenue_usd: number;
  status: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface MarketingAmbassadorCodeRecord {
  id: string;
  code: string;
  ambassador_name: string;
  family_or_tribe: string;
  contact_info?: string;
  discount_pct: number;
  commission_pct: number;
  max_uses: number;
  activations_count: number;
  revenue_usd: number;
  status: string;
  notes?: string;
  created_at?: string;
}

export interface MarketingSiteBannerRecord {
  id: string;
  headline_ar: string;
  cta_label_ar: string;
  cta_url: string;
  is_active: boolean;
  updated_at?: string;
  updated_by?: string;
}

export interface MarketingOverviewData {
  ok: boolean;
  connected: boolean;
  economics: MarketingEconomics;
  campaigns: MarketingCampaignRecord[];
  ambassador_codes: MarketingAmbassadorCodeRecord[];
  banners: MarketingSiteBannerRecord[];
  error?: string;
}

export function createEmptyMarketingOverview(): MarketingOverviewData {
  return {
    ok: false,
    connected: false,
    economics: {
      accounting_marketing_spend_usd: 0,
      effective_marketing_spend_usd: 0,
      attributed_revenue_usd: 0,
      paid_subscribers_count: 0,
      promo_activations_count: 0,
      cac_usd: 0,
      roas_multiplier: 0,
    },
    campaigns: [],
    ambassador_codes: [],
    banners: [],
  };
}

export function buildMarketingUtmUrl(params: {
  landingUrl?: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}): string {
  const baseRaw = sanitizeSafeActionUrl(params.landingUrl) || 'https://juthori.com';
  const baseFull = baseRaw.startsWith('/') ? `https://juthori.com${baseRaw}` : baseRaw;
  try {
    const u = new URL(baseFull);
    if (params.utmSource.trim()) u.searchParams.set('utm_source', params.utmSource.trim());
    if (params.utmMedium.trim()) u.searchParams.set('utm_medium', params.utmMedium.trim());
    if (params.utmCampaign.trim()) u.searchParams.set('utm_campaign', params.utmCampaign.trim());
    return u.toString();
  } catch {
    return 'https://juthori.com';
  }
}

export async function fetchMarketingOverview(): Promise<MarketingOverviewData> {
  const empty = createEmptyMarketingOverview();
  try {
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_MARKETING_OVERVIEW_URL}?t=${Date.now()}`,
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
        ...empty,
        error:
          toStr(parsed.data?.detail ?? parsed.data?.error) ||
          parsed.error ||
          'تعذر تحميل بيانات التسويق والنمو.',
      };
    }

    const d = parsed.data;
    const rawEcon = (d.economics as Record<string, unknown> | undefined) || {};
    const economics: MarketingEconomics = {
      accounting_marketing_spend_usd: toNum(rawEcon.accounting_marketing_spend_usd, 0),
      effective_marketing_spend_usd: toNum(rawEcon.effective_marketing_spend_usd, 0),
      attributed_revenue_usd: toNum(rawEcon.attributed_revenue_usd, 0),
      paid_subscribers_count: toNum(rawEcon.paid_subscribers_count, 0),
      promo_activations_count: toNum(rawEcon.promo_activations_count, 0),
      cac_usd: toNum(rawEcon.cac_usd, 0),
      roas_multiplier: toNum(rawEcon.roas_multiplier, 0),
    };

    const rawCampaigns = Array.isArray(d.campaigns) ? d.campaigns : [];
    const campaigns: MarketingCampaignRecord[] = rawCampaigns
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((c, idx) => {
        const utm_source = toStr(c.utm_source ?? c.channel, 'direct');
        const utm_medium = toStr(c.utm_medium, 'social');
        const utm_campaign = toStr(c.utm_campaign ?? c.campaign_slug, `camp_${idx + 1}`);
        const landing_url = sanitizeSafeActionUrl(toStr(c.landing_url, 'https://juthori.com')) || 'https://juthori.com';
        const full_utm_url =
          sanitizeSafeActionUrl(toStr(c.full_utm_url ?? c.utm_url ?? c.tracking_url)) ||
          buildMarketingUtmUrl({
            landingUrl: landing_url,
            utmSource: utm_source,
            utmMedium: utm_medium,
            utmCampaign: utm_campaign,
          });
        return {
          id: toStr(c.id ?? c.campaign_id, `camp_${idx}`),
          campaign_name: toStr(c.campaign_name ?? c.name ?? c.title, 'حملة تسويقية'),
          channel: toStr(c.channel ?? utm_source, 'رقمية'),
          utm_source,
          utm_medium,
          utm_campaign,
          landing_url,
          full_utm_url,
          budget_usd: toNum(c.budget_usd ?? c.planned_budget_usd, 0),
          spend_usd: toNum(c.spend_usd ?? c.actual_spend_usd ?? c.budget_usd, 0),
          clicks: toNum(c.clicks ?? c.visits_count, 0),
          leads_count: toNum(c.leads_count ?? c.signups_count, 0),
          paid_conversions: toNum(c.paid_conversions ?? c.conversions_count, 0),
          revenue_usd: toNum(c.revenue_usd ?? c.attributed_revenue_usd, 0),
          status: toStr(c.status, 'ACTIVE'),
          notes: toStr(c.notes) || undefined,
          created_at: toStr(c.created_at ?? c.created_at_utc) || undefined,
          updated_at: toStr(c.updated_at ?? c.updated_at_utc) || undefined,
        };
      });

    const rawCodes = Array.isArray(d.ambassador_codes) ? d.ambassador_codes : [];
    const ambassador_codes: MarketingAmbassadorCodeRecord[] = rawCodes
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((a, idx) => ({
        id: toStr(a.id ?? a.code_id, `amb_${idx}`),
        code: toStr(a.code ?? a.promo_code, '').toUpperCase(),
        ambassador_name: toStr(a.ambassador_name ?? a.owner_name ?? a.name, 'سفير العائلة'),
        family_or_tribe: toStr(a.family_or_tribe ?? a.family_name ?? a.tribe_name, '—'),
        contact_info: toStr(a.contact_info ?? a.email ?? a.phone) || undefined,
        discount_pct: toNum(a.discount_pct ?? a.discount_percent, 15),
        commission_pct: toNum(a.commission_pct ?? a.commission_percent, 10),
        max_uses: toNum(a.max_uses ?? a.usage_limit, 100),
        activations_count: toNum(a.activations_count ?? a.uses_count ?? a.redemptions_count, 0),
        revenue_usd: toNum(a.revenue_usd ?? a.attributed_revenue_usd, 0),
        status: toStr(a.status, toBool(a.is_active, true) ? 'ACTIVE' : 'PAUSED'),
        notes: toStr(a.notes) || undefined,
        created_at: toStr(a.created_at ?? a.created_at_utc) || undefined,
      }));

    const rawBanners = Array.isArray(d.banners) ? d.banners : [];
    const banners: MarketingSiteBannerRecord[] = rawBanners
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((b, idx) => ({
        id: toStr(b.id ?? b.banner_id, `banner_${idx}`),
        headline_ar: toStr(b.headline_ar ?? b.title_ar ?? b.message_ar, ''),
        cta_label_ar: toStr(b.cta_label_ar ?? b.cta_text ?? b.button_label_ar, ''),
        cta_url: sanitizeSafeActionUrl(toStr(b.cta_url ?? b.target_url)),
        is_active: toBool(b.is_active, false),
        updated_at: toStr(b.updated_at ?? b.updated_at_utc ?? b.created_at) || undefined,
        updated_by: toStr(b.updated_by ?? b.actor_name) || undefined,
      }));

    return {
      ok: true,
      connected: true,
      economics,
      campaigns,
      ambassador_codes,
      banners,
    };
  } catch (err) {
    return {
      ...empty,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بخادم التسويق.',
    };
  }
}

export async function saveMarketingCampaign(payload: {
  id?: string;
  campaign_name: string;
  channel: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  landing_url?: string;
  budget_usd: number;
  spend_usd: number;
  clicks?: number;
  leads_count?: number;
  paid_conversions?: number;
  revenue_usd?: number;
  status?: string;
  notes?: string;
  actor_name: string;
  actor_email: string;
}): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> {
  const safeLanding = sanitizeSafeActionUrl(payload.landing_url) || 'https://juthori.com';
  const fullUtmUrl = buildMarketingUtmUrl({
    landingUrl: safeLanding,
    utmSource: payload.utm_source,
    utmMedium: payload.utm_medium,
    utmCampaign: payload.utm_campaign,
  });

  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_MARKETING_CAMPAIGN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        ...(payload.id ? { id: payload.id, campaign_id: payload.id } : {}),
        campaign_name: payload.campaign_name.trim(),
        name: payload.campaign_name.trim(),
        channel: payload.channel.trim(),
        utm_source: payload.utm_source.trim(),
        utm_medium: payload.utm_medium.trim(),
        utm_campaign: payload.utm_campaign.trim(),
        landing_url: safeLanding,
        full_utm_url: fullUtmUrl,
        utm_url: fullUtmUrl,
        budget_usd: Math.max(0, Number(payload.budget_usd) || 0),
        spend_usd: Math.max(0, Number(payload.spend_usd) || 0),
        clicks: Math.max(0, Math.round(Number(payload.clicks) || 0)),
        leads_count: Math.max(0, Math.round(Number(payload.leads_count) || 0)),
        paid_conversions: Math.max(0, Math.round(Number(payload.paid_conversions) || 0)),
        revenue_usd: Math.max(0, Number(payload.revenue_usd) || 0),
        status: payload.status || 'ACTIVE',
        notes: (payload.notes || '').trim(),
        actor_name: payload.actor_name,
        actor_email: payload.actor_email,
      }),
      timeoutMs: 12000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data && parsed.data.ok !== false) {
      emitEnterpriseExpansionSync('marketing');
      return { ok: true, data: parsed.data };
    }
    return {
      ok: false,
      error:
        toStr(parsed.data?.detail ?? parsed.data?.error) ||
        parsed.error ||
        'تعذر حفظ الحملة التسويقية.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'خطأ اتصال أثناء حفظ الحملة.',
    };
  }
}

export async function saveAmbassadorCode(payload: {
  id?: string;
  code: string;
  ambassador_name: string;
  family_or_tribe: string;
  contact_info?: string;
  discount_pct: number;
  commission_pct: number;
  max_uses: number;
  activations_count?: number;
  revenue_usd?: number;
  status?: string;
  notes?: string;
  actor_name: string;
  actor_email: string;
}): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> {
  const cleanCode = payload.code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  if (cleanCode.length < 3) {
    return {
      ok: false,
      error: 'يرجى إدخال كود خصم صالح (3 أحرف إنجليزية أو أرقام على الأقل).',
    };
  }

  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_MARKETING_AMBASSADOR_CODE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        ...(payload.id ? { id: payload.id, code_id: payload.id } : {}),
        code: cleanCode,
        promo_code: cleanCode,
        ambassador_name: payload.ambassador_name.trim(),
        family_or_tribe: payload.family_or_tribe.trim(),
        family_name: payload.family_or_tribe.trim(),
        contact_info: (payload.contact_info || '').trim(),
        discount_pct: Math.max(0, Math.min(90, Number(payload.discount_pct) || 0)),
        commission_pct: Math.max(0, Math.min(50, Number(payload.commission_pct) || 0)),
        max_uses: Math.max(1, Math.round(Number(payload.max_uses) || 100)),
        activations_count: Math.max(0, Math.round(Number(payload.activations_count) || 0)),
        revenue_usd: Math.max(0, Number(payload.revenue_usd) || 0),
        status: payload.status || 'ACTIVE',
        is_active: (payload.status || 'ACTIVE') === 'ACTIVE',
        notes: (payload.notes || '').trim(),
        actor_name: payload.actor_name,
        actor_email: payload.actor_email,
      }),
      timeoutMs: 12000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data && parsed.data.ok !== false) {
      emitEnterpriseExpansionSync('marketing');
      return { ok: true, data: parsed.data };
    }
    return {
      ok: false,
      error:
        toStr(parsed.data?.detail ?? parsed.data?.error) ||
        parsed.error ||
        'تعذر حفظ كود السفير.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'خطأ اتصال أثناء حفظ كود السفير.',
    };
  }
}

export async function saveMarketingSiteBanner(payload: {
  id?: string;
  headline_ar: string;
  cta_label_ar?: string;
  cta_url?: string;
  is_active: boolean;
  actor_name: string;
  actor_email: string;
}): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> {
  const rawCtaUrl = (payload.cta_url || '').trim();
  const safeCtaUrl = rawCtaUrl ? sanitizeSafeActionUrl(rawCtaUrl) : '';
  if (rawCtaUrl && !safeCtaUrl) {
    return {
      ok: false,
      error: 'رابط زر الإجراء غير صالح. يرجى استخدام رابط يبدأ بـ https:// أو /.',
    };
  }

  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_MARKETING_SITE_BANNER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        ...(payload.id ? { id: payload.id, banner_id: payload.id } : {}),
        headline_ar: payload.headline_ar.trim(),
        cta_label_ar: (payload.cta_label_ar || '').trim(),
        cta_url: safeCtaUrl,
        is_active: Boolean(payload.is_active),
        actor_name: payload.actor_name,
        actor_email: payload.actor_email,
      }),
      timeoutMs: 12000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data && parsed.data.ok !== false) {
      emitEnterpriseExpansionSync('marketing');
      return { ok: true, data: parsed.data };
    }
    return {
      ok: false,
      error:
        toStr(parsed.data?.detail ?? parsed.data?.error) ||
        parsed.error ||
        'تعذر تحديث شريط الإعلانات.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'خطأ اتصال أثناء حفظ الشريط الترويجي.',
    };
  }
}

// =============================================================================
// 2. PARTNERSHIPS, HERITAGE INBOUND CRM & B2B DATA LICENSING
// =============================================================================

export interface PartnershipsSummary {
  inbound_partners_count: number;
  manuscripts_ingested_total: number;
  active_b2b_licenses: number;
  annual_b2b_arr_usd: number;
}

export interface InboundHeritagePartnerRecord {
  id: string;
  organization_name: string;
  partner_type: string;
  contact_person: string;
  contact_channel?: string;
  country_or_region: string;
  negotiation_stage: string;
  nda_signed: boolean;
  manuscripts_promised: number;
  manuscripts_ingested: number;
  notes?: string;
  updated_at?: string;
}

export interface B2bPartnerEntitlements {
  allow_lake4_transcriptions: boolean;
  allow_adam_branches: boolean;
  allow_catalog: boolean;
  allow_inscriptions_docs: boolean;
  restricted_tribes_or_regions: string;
  mask_living_persons: boolean;
}

export interface B2bLicensedPartnerRecord {
  id: string;
  partner_code?: string;
  organization_name: string;
  organization_type: string;
  contact_name: string;
  contact_email: string;
  contract_value: number;
  currency: string;
  contract_start_date?: string;
  expires_at: string;
  nda_signed: boolean;
  status: string;
  portal_username: string;
  api_key_prefix?: string;
  canary_watermark_id: string;
  ip_whitelist: string[];
  annual_quota_limit: number;
  quota_used: number;
  entitlements: B2bPartnerEntitlements;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface B2bAccessAuditLogRecord {
  id: string;
  partner_id: string;
  organization_name: string;
  portal_username?: string;
  action_type: string;
  queried_scope: string;
  query_text?: string;
  records_returned: number;
  client_ip: string;
  canary_watermark_id: string;
  timestamp_utc: string;
}

export interface PartnershipsOverviewData {
  ok: boolean;
  connected: boolean;
  summary: PartnershipsSummary;
  inbound_heritage: InboundHeritagePartnerRecord[];
  b2b_partners: B2bLicensedPartnerRecord[];
  access_audit_logs: B2bAccessAuditLogRecord[];
  error?: string;
}

export function createEmptyPartnershipsOverview(): PartnershipsOverviewData {
  return {
    ok: false,
    connected: false,
    summary: {
      inbound_partners_count: 0,
      manuscripts_ingested_total: 0,
      active_b2b_licenses: 0,
      annual_b2b_arr_usd: 0,
    },
    inbound_heritage: [],
    b2b_partners: [],
    access_audit_logs: [],
  };
}

function normalizeEntitlements(raw: unknown): B2bPartnerEntitlements {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const restrictedRaw = obj.restricted_tribes_or_regions ?? obj.restricted_regions ?? obj.allowed_tribes ?? '';
  const restrictedStr = Array.isArray(restrictedRaw)
    ? restrictedRaw.map((x) => toStr(x)).filter(Boolean).join(', ')
    : toStr(restrictedRaw);

  return {
    allow_lake4_transcriptions: toBool(
      obj.allow_lake4_transcriptions ?? obj.allow_transcriptions,
      true
    ),
    allow_adam_branches: toBool(obj.allow_adam_branches ?? obj.allow_adam, false),
    allow_catalog: toBool(obj.allow_catalog ?? obj.allow_sources_catalog, true),
    allow_inscriptions_docs: toBool(
      obj.allow_inscriptions_docs ?? obj.allow_inscriptions,
      false
    ),
    restricted_tribes_or_regions: restrictedStr,
    mask_living_persons: toBool(obj.mask_living_persons ?? obj.auto_mask_living, true),
  };
}

export async function fetchPartnershipsOverview(): Promise<PartnershipsOverviewData> {
  const empty = createEmptyPartnershipsOverview();
  try {
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_PARTNERSHIPS_OVERVIEW_URL}?t=${Date.now()}`,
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
        ...empty,
        error:
          toStr(parsed.data?.detail ?? parsed.data?.error) ||
          parsed.error ||
          'تعذر تحميل بيانات الشراكات والتراخيص.',
      };
    }

    const d = parsed.data;
    const rawSummary = (d.summary as Record<string, unknown> | undefined) || {};
    const summary: PartnershipsSummary = {
      inbound_partners_count: toNum(rawSummary.inbound_partners_count, 0),
      manuscripts_ingested_total: toNum(rawSummary.manuscripts_ingested_total, 0),
      active_b2b_licenses: toNum(rawSummary.active_b2b_licenses, 0),
      annual_b2b_arr_usd: toNum(rawSummary.annual_b2b_arr_usd, 0),
    };

    const rawInbound = Array.isArray(d.inbound_heritage) ? d.inbound_heritage : [];
    const inbound_heritage: InboundHeritagePartnerRecord[] = rawInbound
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((item, idx) => ({
        id: toStr(item.id ?? item.partner_id, `inb_${idx}`),
        organization_name: toStr(
          item.organization_name ?? item.diwan_name ?? item.name,
          'ديوان / خزانة'
        ),
        partner_type: toStr(item.partner_type ?? item.category, 'ديوان عائلي'),
        contact_person: toStr(item.contact_person ?? item.contact_name, '—'),
        contact_channel: toStr(item.contact_channel ?? item.contact_email ?? item.phone) || undefined,
        country_or_region: toStr(item.country_or_region ?? item.country ?? item.region, '—'),
        negotiation_stage: toStr(item.negotiation_stage ?? item.stage ?? item.status, 'LEAD'),
        nda_signed: toBool(item.nda_signed, false),
        manuscripts_promised: toNum(item.manuscripts_promised ?? item.estimated_manuscripts, 0),
        manuscripts_ingested: toNum(item.manuscripts_ingested ?? item.ingested_count, 0),
        notes: toStr(item.notes) || undefined,
        updated_at: toStr(item.updated_at ?? item.updated_at_utc ?? item.created_at) || undefined,
      }));

    const rawB2b = Array.isArray(d.b2b_partners) ? d.b2b_partners : [];
    const b2b_partners: B2bLicensedPartnerRecord[] = rawB2b
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((p, idx) => {
        const rawIp = p.ip_whitelist;
        const ip_whitelist = Array.isArray(rawIp)
          ? rawIp.map((ip) => toStr(ip)).filter(Boolean)
          : typeof rawIp === 'string'
          ? rawIp
              .split(/[\n,،;]+/)
              .map((ip) => ip.trim())
              .filter(Boolean)
          : [];
        return {
          id: toStr(p.id ?? p.partner_id, `b2b_${idx}`),
          partner_code: toStr(p.partner_code) || undefined,
          organization_name: toStr(p.organization_name ?? p.org_name ?? p.name, 'شريك مؤسسي'),
          organization_type: toStr(p.organization_type ?? p.sector, 'جامعة / مركز بحثي'),
          contact_name: toStr(p.contact_name ?? p.contact_person, '—'),
          contact_email: toStr(p.contact_email, ''),
          contract_value: toNum(p.contract_value ?? p.annual_fee_usd ?? p.contract_value_usd, 0),
          currency: toStr(p.currency, 'USD').toUpperCase(),
          contract_start_date: toStr(p.contract_start_date) || undefined,
          expires_at: toStr(p.expires_at ?? p.license_expires_at ?? p.contract_end_date, '—'),
          nda_signed: toBool(p.nda_signed, false),
          status: toStr(p.status, 'ACTIVE'),
          portal_username: toStr(p.portal_username ?? p.username, ''),
          api_key_prefix: toStr(p.api_key_prefix ?? p.api_key_hint) || undefined,
          canary_watermark_id: toStr(p.canary_watermark_id ?? p.canary_token, 'JTH-CNY-PENDING'),
          ip_whitelist,
          annual_quota_limit: toNum(p.annual_quota_limit ?? p.quota_limit, 50000),
          quota_used: toNum(p.quota_used, 0),
          entitlements: normalizeEntitlements(p.entitlements ?? p.entitlements_json),
          notes: toStr(p.notes) || undefined,
          created_at: toStr(p.created_at ?? p.created_at_utc) || undefined,
          updated_at: toStr(p.updated_at ?? p.updated_at_utc) || undefined,
        };
      });

    const rawLogs = Array.isArray(d.access_audit_logs) ? d.access_audit_logs : [];
    const access_audit_logs: B2bAccessAuditLogRecord[] = rawLogs
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((l, idx) => ({
        id: toStr(l.id ?? l.log_id, `log_${idx}`),
        partner_id: toStr(l.partner_id, ''),
        organization_name: toStr(l.organization_name ?? l.partner_name, 'شريك مؤسسي'),
        portal_username: toStr(l.portal_username ?? l.username) || undefined,
        action_type: toStr(l.action_type ?? l.event_type, 'QUERY'),
        queried_scope: toStr(l.queried_scope ?? l.scope ?? l.dataset, '—'),
        query_text: toStr(l.query_text ?? l.query) || undefined,
        records_returned: toNum(l.records_returned ?? l.rows_count ?? l.result_count, 0),
        client_ip: toStr(l.client_ip ?? l.ip_address, '—'),
        canary_watermark_id: toStr(l.canary_watermark_id ?? l.canary_token, '—'),
        timestamp_utc: toStr(l.timestamp_utc ?? l.created_at_utc ?? l.created_at, ''),
      }));

    return {
      ok: true,
      connected: true,
      summary,
      inbound_heritage,
      b2b_partners,
      access_audit_logs,
    };
  } catch (err) {
    return {
      ...empty,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بخادم الشراكات.',
    };
  }
}

export interface SaveB2bPartnerResult {
  ok: boolean;
  portal_password_once?: string;
  api_key_once?: string;
  canary_watermark_id?: string;
  portal_username?: string;
  partner_id?: string;
  error?: string;
}

export async function saveB2bPartner(payload: {
  id?: string;
  organization_name: string;
  organization_type: string;
  contact_name: string;
  contact_email: string;
  contract_value: number;
  currency: string;
  expires_at: string;
  nda_signed: boolean;
  status: string;
  portal_username: string;
  portal_password?: string;
  rotate_api_key?: boolean;
  ip_whitelist: string[];
  annual_quota_limit: number;
  entitlements: B2bPartnerEntitlements;
  notes?: string;
  actor_name: string;
  actor_email: string;
}): Promise<SaveB2bPartnerResult> {
  if (!payload.nda_signed && payload.status === 'ACTIVE') {
    return {
      ok: false,
      error:
        'لا يمكن تفعيل ترخيص شريك مؤسسي قبل تأكيد توقيع اتفاقية السرية (NDA).',
    };
  }

  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_PARTNERSHIPS_B2B_PARTNER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        ...(payload.id ? { id: payload.id, partner_id: payload.id } : {}),
        organization_name: payload.organization_name.trim(),
        organization_type: payload.organization_type.trim(),
        contact_name: payload.contact_name.trim(),
        contact_email: payload.contact_email.trim().toLowerCase(),
        contract_value: Math.max(0, Number(payload.contract_value) || 0),
        contract_value_usd: Math.max(0, Number(payload.contract_value) || 0),
        currency: (payload.currency || 'USD').toUpperCase(),
        expires_at: payload.expires_at,
        license_expires_at: payload.expires_at,
        nda_signed: Boolean(payload.nda_signed),
        status: payload.status,
        portal_username: payload.portal_username.trim(),
        ...(payload.portal_password?.trim()
          ? { portal_password: payload.portal_password.trim() }
          : {}),
        rotate_api_key: Boolean(payload.rotate_api_key),
        ip_whitelist: payload.ip_whitelist,
        annual_quota_limit: Math.max(100, Math.round(Number(payload.annual_quota_limit) || 50000)),
        entitlements: payload.entitlements,
        notes: (payload.notes || '').trim(),
        actor_name: payload.actor_name,
        actor_email: payload.actor_email,
      }),
      timeoutMs: 12000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data && parsed.data.ok !== false) {
      emitEnterpriseExpansionSync('partnerships');
      return {
        ok: true,
        portal_password_once: toStr(parsed.data.portal_password_once) || undefined,
        api_key_once: toStr(parsed.data.api_key_once) || undefined,
        canary_watermark_id: toStr(parsed.data.canary_watermark_id) || undefined,
        portal_username:
          toStr(parsed.data.portal_username) || payload.portal_username.trim(),
        partner_id: toStr(parsed.data.partner_id ?? parsed.data.id) || undefined,
      };
    }
    return {
      ok: false,
      error:
        toStr(parsed.data?.detail ?? parsed.data?.error) ||
        parsed.error ||
        'تعذر حفظ ترخيص الشريك المؤسسي.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'خطأ اتصال أثناء حفظ الشريك.',
    };
  }
}

export async function saveInboundHeritagePartner(payload: {
  id?: string;
  organization_name: string;
  partner_type: string;
  contact_person: string;
  contact_channel?: string;
  country_or_region: string;
  negotiation_stage: string;
  nda_signed: boolean;
  manuscripts_promised: number;
  manuscripts_ingested: number;
  notes?: string;
  actor_name: string;
  actor_email: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_PARTNERSHIPS_INBOUND_HERITAGE_URL,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          ...(payload.id ? { id: payload.id, partner_id: payload.id } : {}),
          organization_name: payload.organization_name.trim(),
          diwan_name: payload.organization_name.trim(),
          partner_type: payload.partner_type.trim(),
          contact_person: payload.contact_person.trim(),
          contact_channel: (payload.contact_channel || '').trim(),
          country_or_region: payload.country_or_region.trim(),
          negotiation_stage: payload.negotiation_stage,
          nda_signed: Boolean(payload.nda_signed),
          manuscripts_promised: Math.max(0, Math.round(Number(payload.manuscripts_promised) || 0)),
          manuscripts_ingested: Math.max(0, Math.round(Number(payload.manuscripts_ingested) || 0)),
          notes: (payload.notes || '').trim(),
          actor_name: payload.actor_name,
          actor_email: payload.actor_email,
        }),
        timeoutMs: 12000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data && parsed.data.ok !== false) {
      emitEnterpriseExpansionSync('partnerships');
      return { ok: true };
    }
    return {
      ok: false,
      error:
        toStr(parsed.data?.detail ?? parsed.data?.error) ||
        parsed.error ||
        'تعذر حفظ سجل الشراكة التراثية.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'خطأ اتصال أثناء حفظ سجل الديوان.',
    };
  }
}

// =============================================================================
// 3. ISOLATED PARTNER INSTITUTIONAL PORTAL (`/partner-portal` — MEMORY TOKEN ONLY)
// =============================================================================

export type PartnerDatasetScope = 'TRANSCRIPTIONS' | 'ADAM_BRANCHES' | 'CATALOG';

export interface PartnerPortalSession {
  access_token: string;
  partner_id: string;
  organization_name: string;
  portal_username: string;
  expires_at: string;
  annual_quota_limit: number;
  quota_used: number;
  canary_watermark_id: string;
  entitlements: B2bPartnerEntitlements;
}

export interface PartnerPortalQueryResult {
  ok: boolean;
  scope: PartnerDatasetScope;
  records: Array<Record<string, unknown>>;
  total_returned: number;
  quota_used?: number;
  annual_quota_limit?: number;
  canary_watermark_id?: string;
  error?: string;
}

export async function partnerPortalLogin(
  username: string,
  password: string
): Promise<{ ok: boolean; session?: PartnerPortalSession; error?: string }> {
  const cleanUser = username.trim();
  const cleanPass = password;
  if (!cleanUser || !cleanPass) {
    return { ok: false, error: 'يرجى إدخال اسم المستخدم وكلمة المرور المؤسسية.' };
  }

  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_PARTNER_PORTAL_LOGIN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        username: cleanUser,
        portal_username: cleanUser,
        password: cleanPass,
        portal_password: cleanPass,
      }),
      timeoutMs: 12000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        error:
          toStr(parsed.data?.detail ?? parsed.data?.error) ||
          'تعذر التحقق من بيانات الدخول المؤسسية أو أن الترخيص غير نشط.',
      };
    }

    const d = parsed.data;
    const partnerObj =
      (d.partner as Record<string, unknown> | undefined) || d;
    const accessToken = toStr(
      d.access_token ?? d.token ?? d.session_token ?? partnerObj.access_token
    );
    if (!accessToken) {
      return { ok: false, error: 'لم يصدر الخادم رمز جلسة صالح للبوابة.' };
    }

    const session: PartnerPortalSession = {
      access_token: accessToken,
      partner_id: toStr(partnerObj.id ?? partnerObj.partner_id ?? d.partner_id, ''),
      organization_name: toStr(
        partnerObj.organization_name ?? d.organization_name,
        'شريك مؤسسي مرخّص'
      ),
      portal_username: toStr(
        partnerObj.portal_username ?? d.portal_username,
        cleanUser
      ),
      expires_at: toStr(
        partnerObj.expires_at ?? partnerObj.license_expires_at ?? d.expires_at,
        '—'
      ),
      annual_quota_limit: toNum(
        partnerObj.annual_quota_limit ?? d.annual_quota_limit,
        50000
      ),
      quota_used: toNum(partnerObj.quota_used ?? d.quota_used, 0),
      canary_watermark_id: toStr(
        partnerObj.canary_watermark_id ?? d.canary_watermark_id,
        'JTH-CNY-VERIFIED'
      ),
      entitlements: normalizeEntitlements(
        partnerObj.entitlements ?? d.entitlements
      ),
    };

    return { ok: true, session };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال ببوابة الشركاء.',
    };
  }
}

export async function partnerPortalQuery(params: {
  accessToken: string;
  scope: PartnerDatasetScope;
  query: string;
  limit?: number;
}): Promise<PartnerPortalQueryResult> {
  const safeLimit = Math.max(1, Math.min(200, Math.round(params.limit || 25)));
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_PARTNER_PORTAL_QUERY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${params.accessToken}`,
      },
      body: JSON.stringify({
        scope: params.scope,
        dataset: params.scope,
        query: params.query.trim(),
        q: params.query.trim(),
        limit: safeLimit,
      }),
      timeoutMs: 15000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        scope: params.scope,
        records: [],
        total_returned: 0,
        error:
          toStr(parsed.data?.detail ?? parsed.data?.error) ||
          parsed.error ||
          'تعذر تنفيذ الاستعلام أو تجاوزت الحصة المرخصة.',
      };
    }

    const d = parsed.data;
    const rawItems =
      (Array.isArray(d.records) && d.records) ||
      (Array.isArray(d.results) && d.results) ||
      (Array.isArray(d.items) && d.items) ||
      [];
    const records = rawItems.filter(
      (r): r is Record<string, unknown> => Boolean(r && typeof r === 'object')
    );

    return {
      ok: true,
      scope: params.scope,
      records,
      total_returned: toNum(d.total_returned ?? d.count, records.length),
      quota_used: d.quota_used != null ? toNum(d.quota_used) : undefined,
      annual_quota_limit:
        d.annual_quota_limit != null ? toNum(d.annual_quota_limit) : undefined,
      canary_watermark_id: toStr(d.canary_watermark_id) || undefined,
    };
  } catch (err) {
    return {
      ok: false,
      scope: params.scope,
      records: [],
      total_returned: 0,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بمحرك استعلام الشركاء.',
    };
  }
}

export function exportPartnerResultsJson(params: {
  organizationName: string;
  canaryWatermarkId: string;
  scope: PartnerDatasetScope;
  query: string;
  records: Array<Record<string, unknown>>;
}): void {
  const payload = {
    issuer: 'Juthori Institutional Data & Research Portal',
    licensed_to: params.organizationName,
    canary_watermark_id: params.canaryWatermarkId,
    exported_at_utc: new Date().toISOString(),
    scope: params.scope,
    query: params.query,
    total_records: params.records.length,
    records: params.records.map((r) => ({
      ...r,
      _juthori_canary_seal: params.canaryWatermarkId,
    })),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `juthori_${params.scope.toLowerCase()}_${params.canaryWatermarkId}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportPartnerResultsCsv(params: {
  organizationName: string;
  canaryWatermarkId: string;
  scope: PartnerDatasetScope;
  records: Array<Record<string, unknown>>;
}): void {
  if (!params.records.length) return;
  const keySet = new Set<string>();
  for (const row of params.records) {
    for (const k of Object.keys(row)) keySet.add(k);
  }
  const headers = [...Array.from(keySet), '_juthori_canary_seal', '_licensed_to'];
  const lines = [
    headers.map((h) => sanitizeCsvCell(h)).join(','),
    ...params.records.map((row) =>
      headers
        .map((h) => {
          if (h === '_juthori_canary_seal') return sanitizeCsvCell(params.canaryWatermarkId);
          if (h === '_licensed_to') return sanitizeCsvCell(params.organizationName);
          return sanitizeCsvCell(row[h]);
        })
        .join(',')
    ),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `juthori_${params.scope.toLowerCase()}_${params.canaryWatermarkId}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// =============================================================================
// 4. CYBERSECURITY & SOVEREIGN ASSET PROTECTION
// =============================================================================

export interface CyberServerHealth {
  disk_total_gb: number;
  disk_used_gb: number;
  disk_free_gb: number;
  disk_used_pct: number;
  cpu_load_1m: number;
  ram_total_mb: number;
  ram_used_pct: number;
}

export interface CyberIntegrityFileRecord {
  file_name: string;
  sha256_short: string;
  file_size_kb: number;
  integrity_status: string;
}

export interface CyberFileIntegritySummary {
  total_engine_files: number;
  modified_since_baseline: number;
  combined_code_sha256: string;
  files: CyberIntegrityFileRecord[];
}

export interface CyberBackupRecord {
  snapshot_id: string;
  created_at_utc: string;
  triggered_by: string;
  databases_count: number;
  total_size_bytes: number;
  manifest_sha256: string;
  vault_folder: string;
  restore_drill_status: string;
  status: string;
}

export interface CyberChecklistRecord {
  id: string;
  check_date_utc: string;
  signed_by_name: string;
  signed_by_email?: string;
  signed_at_utc: string;
  backups_verified: boolean;
  anti_scraping_reviewed: boolean;
  login_audit_reviewed: boolean;
  server_health_verified: boolean;
  file_integrity_verified: boolean;
  security_notes?: string;
}

export interface CyberIpRuleRecord {
  id: string;
  ip_or_cidr: string;
  action: 'TARPIT_HONEYPOT' | 'HARD_BLOCK' | string;
  reason: string;
  is_active: boolean;
  hits_count: number;
  created_by?: string;
  created_at_utc?: string;
}

export interface CyberAntiScrapingControls {
  graph_traversal_budget_per_session: number;
  viewport_only_hydration: boolean;
  honeypot_ancestor_nodes_active: boolean;
  b2b_canary_watermarking_active: boolean;
}

export interface CybersecurityOverviewData {
  ok: boolean;
  connected: boolean;
  today_utc: string;
  today_checklist_signed: boolean;
  today_checklist: CyberChecklistRecord | null;
  monthly_checklist_compliance_pct: number;
  server_health: CyberServerHealth;
  file_integrity: CyberFileIntegritySummary;
  backups: CyberBackupRecord[];
  checklists_history: CyberChecklistRecord[];
  ip_watchlist: CyberIpRuleRecord[];
  anti_scraping_controls: CyberAntiScrapingControls;
  error?: string;
}

export function createEmptyCybersecurityOverview(): CybersecurityOverviewData {
  return {
    ok: false,
    connected: false,
    today_utc: new Date().toISOString().slice(0, 10),
    today_checklist_signed: false,
    today_checklist: null,
    monthly_checklist_compliance_pct: 0,
    server_health: {
      disk_total_gb: 0,
      disk_used_gb: 0,
      disk_free_gb: 0,
      disk_used_pct: 0,
      cpu_load_1m: 0,
      ram_total_mb: 0,
      ram_used_pct: 0,
    },
    file_integrity: {
      total_engine_files: 0,
      modified_since_baseline: 0,
      combined_code_sha256: '',
      files: [],
    },
    backups: [],
    checklists_history: [],
    ip_watchlist: [],
    anti_scraping_controls: {
      graph_traversal_budget_per_session: 85,
      viewport_only_hydration: true,
      honeypot_ancestor_nodes_active: true,
      b2b_canary_watermarking_active: true,
    },
  };
}

function normalizeChecklistItem(
  c: Record<string, unknown>,
  idx: number
): CyberChecklistRecord {
  return {
    id: toStr(c.id ?? c.checklist_id, `chk_${idx}`),
    check_date_utc: toStr(c.check_date_utc ?? c.date_utc ?? c.check_date, ''),
    signed_by_name: toStr(c.signed_by_name ?? c.actor_name ?? c.signed_by, 'مدير الأمن السيبراني'),
    signed_by_email: toStr(c.signed_by_email ?? c.actor_email) || undefined,
    signed_at_utc: toStr(c.signed_at_utc ?? c.created_at_utc ?? c.created_at, ''),
    backups_verified: toBool(c.backups_verified ?? c.item_backups_verified, true),
    anti_scraping_reviewed: toBool(
      c.anti_scraping_reviewed ?? c.item_scraping_reviewed,
      true
    ),
    login_audit_reviewed: toBool(
      c.login_audit_reviewed ?? c.item_login_audit_reviewed,
      true
    ),
    server_health_verified: toBool(
      c.server_health_verified ?? c.item_server_health_verified,
      true
    ),
    file_integrity_verified: toBool(
      c.file_integrity_verified ?? c.item_file_integrity_verified,
      true
    ),
    security_notes: toStr(c.security_notes ?? c.notes) || undefined,
  };
}

export async function fetchCybersecurityOverview(): Promise<CybersecurityOverviewData> {
  const empty = createEmptyCybersecurityOverview();
  try {
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_CYBERSECURITY_OVERVIEW_URL}?t=${Date.now()}`,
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
        ...empty,
        error:
          toStr(parsed.data?.detail ?? parsed.data?.error) ||
          parsed.error ||
          'تعذر تحميل لوحة الأمن السيبراني.',
      };
    }

    const d = parsed.data;
    const rawHealth = (d.server_health as Record<string, unknown> | undefined) || {};
    const rawIntegrity =
      (d.file_integrity as Record<string, unknown> | undefined) || {};
    const rawControls =
      (d.anti_scraping_controls as Record<string, unknown> | undefined) || {};

    const filesRaw = Array.isArray(rawIntegrity.files) ? rawIntegrity.files : [];
    const files: CyberIntegrityFileRecord[] = filesRaw
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((f) => ({
        file_name: toStr(f.file_name ?? f.name, 'unknown.py'),
        sha256_short: toStr(f.sha256_short ?? f.sha256, ''),
        file_size_kb: toNum(f.file_size_kb, 0),
        integrity_status: toStr(f.integrity_status ?? f.status, 'VERIFIED_CLEAN'),
      }));

    const backupsRaw = Array.isArray(d.backups) ? d.backups : [];
    const backups: CyberBackupRecord[] = backupsRaw
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((b, idx) => ({
        snapshot_id: toStr(b.snapshot_id ?? b.id, `snap_${idx}`),
        created_at_utc: toStr(b.created_at_utc ?? b.created_at, ''),
        triggered_by: toStr(b.triggered_by, 'system'),
        databases_count: toNum(b.databases_count, 0),
        total_size_bytes: toNum(b.total_size_bytes, 0),
        manifest_sha256: toStr(b.manifest_sha256, ''),
        vault_folder: toStr(b.vault_folder, ''),
        restore_drill_status: toStr(b.restore_drill_status, 'VERIFIED_PRAGMA_OK'),
        status: toStr(b.status, 'SUCCESS'),
      }));

    const historyRaw = Array.isArray(d.checklists_history)
      ? d.checklists_history
      : [];
    const checklists_history: CyberChecklistRecord[] = historyRaw
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((c, idx) => normalizeChecklistItem(c, idx));

    const todayChecklistRaw =
      d.today_checklist && typeof d.today_checklist === 'object'
        ? normalizeChecklistItem(d.today_checklist as Record<string, unknown>, 0)
        : null;

    const ipRaw = Array.isArray(d.ip_watchlist) ? d.ip_watchlist : [];
    const ip_watchlist: CyberIpRuleRecord[] = ipRaw
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((r, idx) => ({
        id: toStr(r.id ?? r.rule_id, `ip_${idx}`),
        ip_or_cidr: toStr(r.ip_or_cidr ?? r.ip_address ?? r.ip, ''),
        action: toStr(r.action ?? r.rule_action, 'TARPIT_HONEYPOT'),
        reason: toStr(r.reason ?? r.note, 'نشاط كشط آلي مشبوه'),
        is_active: toBool(r.is_active, true),
        hits_count: toNum(r.hits_count ?? r.blocked_requests, 0),
        created_by: toStr(r.created_by ?? r.actor_name) || undefined,
        created_at_utc: toStr(r.created_at_utc ?? r.created_at) || undefined,
      }));

    return {
      ok: true,
      connected: true,
      today_utc: toStr(d.today_utc, empty.today_utc),
      today_checklist_signed: toBool(d.today_checklist_signed, false),
      today_checklist: todayChecklistRaw,
      monthly_checklist_compliance_pct: toNum(d.monthly_checklist_compliance_pct, 0),
      server_health: {
        disk_total_gb: toNum(rawHealth.disk_total_gb, 0),
        disk_used_gb: toNum(rawHealth.disk_used_gb, 0),
        disk_free_gb: toNum(rawHealth.disk_free_gb, 0),
        disk_used_pct: toNum(rawHealth.disk_used_pct, 0),
        cpu_load_1m: toNum(rawHealth.cpu_load_1m, 0),
        ram_total_mb: toNum(rawHealth.ram_total_mb, 0),
        ram_used_pct: toNum(rawHealth.ram_used_pct, 0),
      },
      file_integrity: {
        total_engine_files: toNum(rawIntegrity.total_engine_files, files.length),
        modified_since_baseline: toNum(rawIntegrity.modified_since_baseline, 0),
        combined_code_sha256: toStr(rawIntegrity.combined_code_sha256, ''),
        files,
      },
      backups,
      checklists_history,
      ip_watchlist,
      anti_scraping_controls: {
        graph_traversal_budget_per_session: toNum(
          rawControls.graph_traversal_budget_per_session,
          85
        ),
        viewport_only_hydration: toBool(rawControls.viewport_only_hydration, true),
        honeypot_ancestor_nodes_active: toBool(
          rawControls.honeypot_ancestor_nodes_active,
          true
        ),
        b2b_canary_watermarking_active: toBool(
          rawControls.b2b_canary_watermarking_active,
          true
        ),
      },
    };
  } catch (err) {
    return {
      ...empty,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بخادم الأمن السيبراني.',
    };
  }
}

export async function triggerSovereignBackup(payload: {
  actor_name: string;
  actor_email: string;
}): Promise<{ ok: boolean; snapshot_id?: string; error?: string }> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_CYBERSECURITY_TRIGGER_BACKUP_URL,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          triggered_by: payload.actor_name,
          actor_name: payload.actor_name,
          actor_email: payload.actor_email,
        }),
        timeoutMs: 30000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data && parsed.data.ok !== false) {
      emitEnterpriseExpansionSync('cybersecurity');
      return {
        ok: true,
        snapshot_id: toStr(parsed.data.snapshot_id) || undefined,
      };
    }
    return {
      ok: false,
      error:
        toStr(parsed.data?.detail ?? parsed.data?.error) ||
        parsed.error ||
        'تعذر إنشاء النسخة الاحتياطية السيادية.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'خطأ اتصال أثناء النسخ الاحتياطي.',
    };
  }
}

export async function signDailyCyberChecklist(payload: {
  backups_verified: boolean;
  anti_scraping_reviewed: boolean;
  login_audit_reviewed: boolean;
  server_health_verified: boolean;
  file_integrity_verified: boolean;
  security_notes: string;
  actor_name: string;
  actor_email: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_CYBERSECURITY_SIGN_CHECKLIST_URL,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          backups_verified: payload.backups_verified,
          anti_scraping_reviewed: payload.anti_scraping_reviewed,
          login_audit_reviewed: payload.login_audit_reviewed,
          server_health_verified: payload.server_health_verified,
          file_integrity_verified: payload.file_integrity_verified,
          security_notes: payload.security_notes.trim(),
          notes: payload.security_notes.trim(),
          signed_by_name: payload.actor_name,
          signed_by_email: payload.actor_email,
          actor_name: payload.actor_name,
          actor_email: payload.actor_email,
        }),
        timeoutMs: 12000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data && parsed.data.ok !== false) {
      emitEnterpriseExpansionSync('cybersecurity');
      return { ok: true };
    }
    return {
      ok: false,
      error:
        toStr(parsed.data?.detail ?? parsed.data?.error) ||
        parsed.error ||
        'تعذر توقيع التشيك ليست اليومي.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'خطأ اتصال أثناء اعتماد الفحص اليومي.',
    };
  }
}

export async function saveCyberIpRule(payload: {
  id?: string;
  ip_or_cidr: string;
  action: 'TARPIT_HONEYPOT' | 'HARD_BLOCK';
  reason: string;
  is_active: boolean;
  actor_name: string;
  actor_email: string;
}): Promise<{ ok: boolean; error?: string }> {
  const cleanIp = payload.ip_or_cidr.trim();
  const validIpOrCidr =
    /^([0-9]{1,3}\.){3}[0-9]{1,3}(\/([0-9]|[1-2][0-9]|3[0-2]))?$/.test(cleanIp) ||
    /^[0-9a-fA-F:]{3,45}(\/\d{1,3})?$/.test(cleanIp);
  if (!validIpOrCidr) {
    return {
      ok: false,
      error: 'يرجى إدخال عنوان IP أو نطاق CIDR صحيح (مثال: 185.220.101.4 أو 45.12.0.0/16).',
    };
  }

  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_CYBERSECURITY_IP_RULE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        ...(payload.id ? { id: payload.id, rule_id: payload.id } : {}),
        ip_or_cidr: cleanIp,
        ip_address: cleanIp,
        action: payload.action,
        rule_action: payload.action,
        reason: payload.reason.trim() || 'نشاط Scraping آلي مشبوه',
        is_active: Boolean(payload.is_active),
        actor_name: payload.actor_name,
        actor_email: payload.actor_email,
      }),
      timeoutMs: 12000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data && parsed.data.ok !== false) {
      emitEnterpriseExpansionSync('cybersecurity');
      return { ok: true };
    }
    return {
      ok: false,
      error:
        toStr(parsed.data?.detail ?? parsed.data?.error) ||
        parsed.error ||
        'تعذر حفظ قاعدة حظر الشبكة.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'خطأ اتصال أثناء تحديث درع الشبكة.',
    };
  }
}

export async function acceptFileIntegrityBaseline(payload: {
  actor_name: string;
  actor_email: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_CYBERSECURITY_ACCEPT_INTEGRITY_URL,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          actor_name: payload.actor_name,
          actor_email: payload.actor_email,
        }),
        timeoutMs: 12000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (parsed.ok && parsed.data && parsed.data.ok !== false) {
      emitEnterpriseExpansionSync('cybersecurity');
      return { ok: true };
    }
    return {
      ok: false,
      error:
        toStr(parsed.data?.detail ?? parsed.data?.error) ||
        parsed.error ||
        'تعذر اعتماد خط الأساس الأمني للملفات.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'خطأ اتصال أثناء اعتماد خط الأساس.',
    };
  }
}

export function formatBytesReadable(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
