import {
  JUTHORI_ACCOUNTING_ATTACHMENT_BASE_URL,
  JUTHORI_ACCOUNTING_ENTRIES_UPSERT_URL,
  JUTHORI_ACCOUNTING_ENTRIES_URL,
  JUTHORI_ACCOUNTING_EXPORT_XLSX_URL,
  JUTHORI_ACCOUNTING_LOOKUPS_ADD_URL,
  JUTHORI_ACCOUNTING_LOOKUPS_URL,
  JUTHORI_ACCOUNTING_PARSE_INTAKE_URL,
  JUTHORI_ACCOUNTING_REVENUES_EXPORT_XLSX_URL,
  JUTHORI_ACCOUNTING_REVENUES_URL,
  fetchJuthoriWithTimeout,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';
import {
  fetchAdminBillingLedger,
  getPlanCycleArabicLabel,
  normalizeActivationChannel,
  normalizePaidPlanTier,
  toBackendBillingCycle,
} from './billingService';

export const ACCOUNTING_SYNC_EVENT = 'juthori-accounting-sync';

export type AccountingLookupField =
  | 'cost_center'
  | 'entry_type'
  | 'main_category'
  | 'sub_category'
  | 'receiver_vendor'
  | 'currency';

export interface AccountingLookups {
  cost_center: string[];
  entry_type: string[];
  main_category: string[];
  sub_category: string[];
  receiver_vendor: string[];
  currency: string[];
}

export const DEFAULT_ACCOUNTING_LOOKUPS: AccountingLookups = {
  cost_center: ['JAM', 'Adam', 'General'],
  entry_type: [
    'Vendors & Purchases',
    'Operating Expenses',
    'Salaries & HR',
    'Rent & Utilities',
    'Marketing',
    'Unexpected Expenses',
  ],
  main_category: [
    'App Development',
    'Data Engineering',
    'Digital Services',
    'APIs',
    'Licensing',
    'Data Provider',
    'Holding & Administration',
    'Technical Vendor',
    'Travel',
    'Accommodation',
    'Hospitality',
    'Project Manager',
    'Employees',
    'Researchers',
    'Coordinators',
    'Offices',
    'Digital Campaigns',
    'Offline Campaigns',
  ],
  sub_category: [
    'Custom Development',
    'Custom Modifications',
    'Adjustments & Enhancements',
    'Custom API',
    'Development Committee',
    'Strategic Planning',
    'Assets Management',
    'Investors Relations',
    'Branches',
    'Tax',
    'Legal',
    'Consulting',
    'Accounting',
    'Meta',
    'Google',
  ],
  receiver_vendor: [
    'KALDI',
    'Backup',
    'Seeds Foundation',
    'IGNA',
    'RCR',
    'Helena',
    'Government',
    'Milos Dimetrijcvc',
    'CMS',
    'Car Services',
    'Suhoversnik',
    'Other',
    'Kareem Tahoun',
  ],
  currency: ['EUR', 'USD', 'GBP', 'SAR', 'AED', 'EGP'],
};

export interface AccountingEntryRecord {
  id: string;
  entry_id?: string;
  payment_date: string;
  transaction_id: string;
  cost_center: string;
  entry_type: string;
  main_category: string;
  sub_category: string;
  description: string;
  invoice_no: string;
  receiver_vendor: string;
  paid: number;
  unpaid: number;
  date_of_invoice: string;
  currency: string;
  requested_by: string;
  approved_by: string;
  notes: string;
  documented: 'Yes' | 'No';
  attachment_id?: string | null;
  attachment_filename?: string | null;
  attachment_mime_type?: string | null;
  email_text?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
}

export interface AccountingCurrencyTotals {
  currency: string;
  paid: number;
  unpaid: number;
  count: number;
}

export interface AccountingSummary {
  total_count: number;
  documented_count: number;
  documented_percent: number;
  paid_count: number;
  unpaid_count: number;
  by_currency: Record<string, { paid: number; unpaid: number; count?: number }>;
  currency_list: AccountingCurrencyTotals[];
}

export interface AccountingFilterParams {
  search?: string;
  cost_center?: string;
  entry_type?: string;
  main_category?: string;
  sub_category?: string;
  receiver_vendor?: string;
  currency?: string;
  payment_status?: '' | 'paid' | 'unpaid';
  documented?: '' | 'Yes' | 'No';
  date_from?: string;
  date_to?: string;
}

export interface AccountingParseIntakePayload {
  filename?: string;
  mime_type?: string;
  file_base64?: string;
  email_text?: string;
}

export interface AccountingParseIntakeResult {
  ok: boolean;
  draft: Partial<AccountingEntryRecord>;
  extracted_preview: string;
  attachment_id?: string | null;
  attachment_filename?: string | null;
  attachment_mime_type?: string | null;
  confidence?: number | null;
  warnings?: string[];
  error?: string;
}

/**
 * Strict RBAC gate: ONLY General Manager, Maestro, and Accounting Manager may view or access
 * the Smart Management Accounting workspace.
 */
export function isAccountingAuthorizedRole(role?: string | null): boolean {
  const normalized = String(role || '').trim();
  return (
    normalized === 'المايسترو' ||
    normalized === 'مدير عام' ||
    normalized === 'المدير العام' ||
    normalized === 'مدير المحاسبة' ||
    normalized === 'accounting_manager'
  );
}

export function createBlankAccountingEntry(
  actorName = ''
): AccountingEntryRecord {
  const todayIso = new Date().toISOString().slice(0, 10);
  return {
    id: '',
    payment_date: todayIso,
    transaction_id: '',
    cost_center: 'General',
    entry_type: 'Operating Expenses',
    main_category: '',
    sub_category: '',
    description: '',
    invoice_no: '',
    receiver_vendor: '',
    paid: 0,
    unpaid: 0,
    date_of_invoice: todayIso,
    currency: 'EUR',
    requested_by: actorName || '',
    approved_by: '',
    notes: '',
    documented: 'No',
    attachment_id: null,
    attachment_filename: null,
    attachment_mime_type: null,
    email_text: null,
  };
}

function parseNumericAmount(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/,/g, '').replace(/[^\d.-]/g, '').trim();
    if (!cleaned) return 0;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function normalizeDateIso(val: unknown): string {
  const raw = String(val || '').trim();
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return raw;
}

function normalizeDocumentedFlag(
  raw: unknown,
  hasAttachmentOrEmail: boolean
): 'Yes' | 'No' {
  if (typeof raw === 'boolean') return raw ? 'Yes' : 'No';
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'yes' || s === 'true' || s === '1' || s === 'نعم') return 'Yes';
  if (s === 'no' || s === 'false' || s === '0' || s === 'لا') return 'No';
  return hasAttachmentOrEmail ? 'Yes' : 'No';
}

export function normalizeAccountingEntry(
  rawObj: Record<string, unknown>
): AccountingEntryRecord {
  const id = String(
    rawObj.id ?? rawObj.entry_id ?? rawObj._id ?? ''
  ).trim();
  const attachmentId =
    rawObj.attachment_id != null && String(rawObj.attachment_id).trim()
      ? String(rawObj.attachment_id).trim()
      : null;
  const emailText =
    rawObj.email_text != null && String(rawObj.email_text).trim()
      ? String(rawObj.email_text)
      : rawObj.raw_email_text != null && String(rawObj.raw_email_text).trim()
      ? String(rawObj.raw_email_text)
      : rawObj.source_email_text != null &&
        String(rawObj.source_email_text).trim()
      ? String(rawObj.source_email_text)
      : null;

  const hasDoc = Boolean(attachmentId || emailText);

  return {
    id,
    entry_id: id || undefined,
    payment_date: normalizeDateIso(
      rawObj.payment_date ?? rawObj['Payment date'] ?? ''
    ),
    transaction_id: String(
      rawObj.transaction_id ?? rawObj['Transaction ID'] ?? ''
    ).trim(),
    cost_center: String(
      rawObj.cost_center ?? rawObj['Cost center'] ?? 'General'
    ).trim(),
    entry_type: String(
      rawObj.entry_type ?? rawObj.type ?? rawObj['Type'] ?? ''
    ).trim(),
    main_category: String(
      rawObj.main_category ?? rawObj['Main Category'] ?? ''
    ).trim(),
    sub_category: String(
      rawObj.sub_category ?? rawObj['Sub Category'] ?? ''
    ).trim(),
    description: String(
      rawObj.description ?? rawObj.Decription ?? rawObj.Description ?? ''
    ).trim(),
    invoice_no: String(
      rawObj.invoice_no ?? rawObj['Invoice No.'] ?? rawObj.invoice_number ?? ''
    ).trim(),
    receiver_vendor: String(
      rawObj.receiver_vendor ??
        rawObj['Receiver / Vendor'] ??
        rawObj.vendor ??
        ''
    ).trim(),
    paid: parseNumericAmount(rawObj.paid ?? rawObj['Paid']),
    unpaid: parseNumericAmount(rawObj.unpaid ?? rawObj['Unpaid']),
    date_of_invoice: normalizeDateIso(
      rawObj.date_of_invoice ?? rawObj['Date of invoice'] ?? ''
    ),
    currency: String(
      rawObj.currency ?? rawObj['Currency'] ?? 'EUR'
    )
      .trim()
      .toUpperCase(),
    requested_by: String(
      rawObj.requested_by ?? rawObj['Requested By'] ?? ''
    ).trim(),
    approved_by: String(
      rawObj.approved_by ?? rawObj['Approved By'] ?? ''
    ).trim(),
    notes: String(rawObj.notes ?? rawObj['Notes'] ?? '').trim(),
    documented: normalizeDocumentedFlag(
      rawObj.documented ?? rawObj['Documented'],
      hasDoc
    ),
    attachment_id: attachmentId,
    attachment_filename: rawObj.attachment_filename
      ? String(rawObj.attachment_filename)
      : null,
    attachment_mime_type: rawObj.attachment_mime_type
      ? String(rawObj.attachment_mime_type)
      : null,
    email_text: emailText,
    created_at: rawObj.created_at ? String(rawObj.created_at) : null,
    updated_at: rawObj.updated_at ? String(rawObj.updated_at) : null,
    created_by: rawObj.created_by ? String(rawObj.created_by) : null,
    updated_by: rawObj.updated_by ? String(rawObj.updated_by) : null,
  };
}

export function computeAccountingSummary(
  entries: AccountingEntryRecord[],
  serverSummary?: Record<string, unknown> | null
): AccountingSummary {
  const byCurrencyMap: Record<
    string,
    { paid: number; unpaid: number; count: number }
  > = {};

  let documentedCount = 0;
  let paidCount = 0;
  let unpaidCount = 0;

  for (const row of entries) {
    const curr = (row.currency || 'EUR').toUpperCase();
    if (!byCurrencyMap[curr]) {
      byCurrencyMap[curr] = { paid: 0, unpaid: 0, count: 0 };
    }
    byCurrencyMap[curr].paid += Number(row.paid || 0);
    byCurrencyMap[curr].unpaid += Number(row.unpaid || 0);
    byCurrencyMap[curr].count += 1;

    if (row.documented === 'Yes') documentedCount += 1;
    if (Number(row.paid || 0) > 0) paidCount += 1;
    if (Number(row.unpaid || 0) > 0) unpaidCount += 1;
  }

  // Merge server `by_currency` if provided and non-empty
  const rawServerByCurrency =
    serverSummary &&
    typeof serverSummary.by_currency === 'object' &&
    serverSummary.by_currency !== null
      ? (serverSummary.by_currency as Record<string, Record<string, unknown>>)
      : null;

  const finalByCurrency: Record<
    string,
    { paid: number; unpaid: number; count: number }
  > = {};

  if (rawServerByCurrency && Object.keys(rawServerByCurrency).length > 0) {
    for (const [currKey, vals] of Object.entries(rawServerByCurrency)) {
      const curr = currKey.toUpperCase();
      finalByCurrency[curr] = {
        paid: parseNumericAmount(vals?.paid ?? vals?.total_paid),
        unpaid: parseNumericAmount(vals?.unpaid ?? vals?.total_unpaid),
        count: parseNumericAmount(vals?.count) || byCurrencyMap[curr]?.count || 0,
      };
    }
  } else {
    Object.assign(finalByCurrency, byCurrencyMap);
  }

  const totalCount =
    serverSummary && typeof serverSummary.total_count === 'number'
      ? serverSummary.total_count
      : serverSummary && typeof serverSummary.count === 'number'
      ? serverSummary.count
      : entries.length;

  const finalDocCount =
    serverSummary && typeof serverSummary.documented_count === 'number'
      ? serverSummary.documented_count
      : documentedCount;

  const documentedPercent =
    serverSummary && typeof serverSummary.documented_percent === 'number'
      ? Math.round(serverSummary.documented_percent)
      : totalCount > 0
      ? Math.round((finalDocCount / totalCount) * 100)
      : 0;

  const currencyOrder = ['EUR', 'USD', 'GBP', 'SAR', 'AED', 'EGP'];
  const currencyList: AccountingCurrencyTotals[] = Object.entries(
    finalByCurrency
  )
    .map(([currency, stats]) => ({
      currency,
      paid: Number(stats.paid || 0),
      unpaid: Number(stats.unpaid || 0),
      count: Number(stats.count || 0),
    }))
    .sort((a, b) => {
      const idxA = currencyOrder.indexOf(a.currency);
      const idxB = currencyOrder.indexOf(b.currency);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.currency.localeCompare(b.currency);
    });

  return {
    total_count: totalCount,
    documented_count: finalDocCount,
    documented_percent: documentedPercent,
    paid_count: paidCount,
    unpaid_count: unpaidCount,
    by_currency: finalByCurrency,
    currency_list: currencyList,
  };
}

function mergeUniqueStrings(base: string[], extra: unknown): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const pushClean = (val: unknown) => {
    const s = String(val || '').trim();
    if (!s) return;
    const key = s.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(s);
    }
  };
  if (Array.isArray(extra)) {
    extra.forEach(pushClean);
  }
  base.forEach(pushClean);
  return out;
}

export function buildAccountingFilterQueryString(
  filters: AccountingFilterParams = {}
): string {
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  if (filters.cost_center?.trim())
    params.set('cost_center', filters.cost_center.trim());
  if (filters.entry_type?.trim())
    params.set('entry_type', filters.entry_type.trim());
  if (filters.main_category?.trim())
    params.set('main_category', filters.main_category.trim());
  if (filters.sub_category?.trim())
    params.set('sub_category', filters.sub_category.trim());
  if (filters.receiver_vendor?.trim())
    params.set('receiver_vendor', filters.receiver_vendor.trim());
  if (filters.currency?.trim()) params.set('currency', filters.currency.trim());
  if (filters.payment_status)
    params.set('payment_status', filters.payment_status);
  if (filters.documented) params.set('documented', filters.documented);
  if (filters.date_from?.trim())
    params.set('date_from', filters.date_from.trim());
  if (filters.date_to?.trim()) params.set('date_to', filters.date_to.trim());
  return params.toString();
}

export function buildAccountingExportXlsxUrl(
  filters: AccountingFilterParams = {}
): string {
  const qs = buildAccountingFilterQueryString(filters);
  return qs
    ? `${JUTHORI_ACCOUNTING_EXPORT_XLSX_URL}?${qs}`
    : JUTHORI_ACCOUNTING_EXPORT_XLSX_URL;
}

export function buildAccountingAttachmentUrl(attachmentId: string): string {
  return `${JUTHORI_ACCOUNTING_ATTACHMENT_BASE_URL}/${encodeURIComponent(
    attachmentId
  )}`;
}

export async function fetchAccountingLookups(): Promise<{
  ok: boolean;
  lookups: AccountingLookups;
  error?: string;
}> {
  try {
    const resp = await fetchJuthoriWithTimeout(JUTHORI_ACCOUNTING_LOOKUPS_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      timeoutMs: 12000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        lookups: { ...DEFAULT_ACCOUNTING_LOOKUPS },
        error: parsed.error || 'تعذر تحميل القوائم المنسدلة من الخادم',
      };
    }

    const raw =
      (parsed.data.lookups as Record<string, unknown> | undefined) ||
      parsed.data;

    return {
      ok: true,
      lookups: {
        cost_center: mergeUniqueStrings(
          DEFAULT_ACCOUNTING_LOOKUPS.cost_center,
          raw.cost_center ?? raw.cost_centers
        ),
        entry_type: mergeUniqueStrings(
          DEFAULT_ACCOUNTING_LOOKUPS.entry_type,
          raw.entry_type ?? raw.entry_types ?? raw.type ?? raw.types
        ),
        main_category: mergeUniqueStrings(
          DEFAULT_ACCOUNTING_LOOKUPS.main_category,
          raw.main_category ?? raw.main_categories
        ),
        sub_category: mergeUniqueStrings(
          DEFAULT_ACCOUNTING_LOOKUPS.sub_category,
          raw.sub_category ?? raw.sub_categories
        ),
        receiver_vendor: mergeUniqueStrings(
          DEFAULT_ACCOUNTING_LOOKUPS.receiver_vendor,
          raw.receiver_vendor ?? raw.receiver_vendors ?? raw.vendors
        ),
        currency: mergeUniqueStrings(
          DEFAULT_ACCOUNTING_LOOKUPS.currency,
          raw.currency ?? raw.currencies
        ),
      },
    };
  } catch (err) {
    return {
      ok: false,
      lookups: { ...DEFAULT_ACCOUNTING_LOOKUPS },
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم',
    };
  }
}

export async function addAccountingLookupOption(
  field: AccountingLookupField,
  value: string
): Promise<{
  ok: boolean;
  lookups?: AccountingLookups;
  error?: string;
}> {
  const cleanVal = value.trim();
  if (!cleanVal) {
    return { ok: false, error: 'يرجى إدخال قيمة صالحة للإضافة.' };
  }
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_ACCOUNTING_LOOKUPS_ADD_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          field,
          lookup_type: field,
          category: field,
          value: cleanVal,
        }),
        timeoutMs: 12000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok) {
      return {
        ok: false,
        error:
          (parsed.data?.detail as string) ||
          (parsed.data?.error as string) ||
          parsed.error ||
          'تعذر إضافة الخيار الجديد إلى القائمة',
      };
    }

    const refreshed = await fetchAccountingLookups();
    return { ok: true, lookups: refreshed.lookups };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم',
    };
  }
}

export async function fetchAccountingEntries(
  filters: AccountingFilterParams = {}
): Promise<{
  ok: boolean;
  entries: AccountingEntryRecord[];
  summary: AccountingSummary;
  error?: string;
}> {
  const qs = buildAccountingFilterQueryString(filters);
  const url = qs
    ? `${JUTHORI_ACCOUNTING_ENTRIES_URL}?${qs}`
    : JUTHORI_ACCOUNTING_ENTRIES_URL;

  try {
    const resp = await fetchJuthoriWithTimeout(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      timeoutMs: 15000,
    });
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        entries: [],
        summary: computeAccountingSummary([]),
        error:
          (parsed.data?.detail as string) ||
          (parsed.data?.error as string) ||
          parsed.error ||
          'تعذر جلب السجل المحاسبي من الخادم',
      };
    }

    const rawList = Array.isArray(parsed.data.entries)
      ? parsed.data.entries
      : Array.isArray(parsed.data.items)
      ? parsed.data.items
      : Array.isArray(parsed.data.rows)
      ? parsed.data.rows
      : Array.isArray(parsed.data.data)
      ? parsed.data.data
      : [];

    const normalized = rawList
      .filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object')
      )
      .map(normalizeAccountingEntry);

    const serverSummary =
      parsed.data.summary && typeof parsed.data.summary === 'object'
        ? (parsed.data.summary as Record<string, unknown>)
        : null;

    return {
      ok: true,
      entries: normalized,
      summary: computeAccountingSummary(normalized, serverSummary),
    };
  } catch (err) {
    return {
      ok: false,
      entries: [],
      summary: computeAccountingSummary([]),
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم',
    };
  }
}

export async function parseAccountingIntake(
  payload: AccountingParseIntakePayload
): Promise<AccountingParseIntakeResult> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_ACCOUNTING_PARSE_INTAKE_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          filename: payload.filename || '',
          mime_type: payload.mime_type || '',
          file_base64: payload.file_base64 || '',
          email_text: payload.email_text || '',
        }),
        timeoutMs: 45000,
      }
    );

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        draft: {},
        extracted_preview: '',
        error:
          (parsed.data?.detail as string) ||
          (parsed.data?.error as string) ||
          parsed.error ||
          'تعذر استخراج بيانات الفاتورة أو الإيميل آلياً',
      };
    }

    const rawDraft =
      (parsed.data.draft as Record<string, unknown> | undefined) ||
      (parsed.data.entry as Record<string, unknown> | undefined) ||
      parsed.data;

    const attachmentId =
      (parsed.data.attachment_id as string | undefined) ||
      (rawDraft.attachment_id as string | undefined) ||
      null;

    const normalizedDraft = normalizeAccountingEntry({
      ...rawDraft,
      attachment_id: attachmentId ?? rawDraft.attachment_id,
      attachment_filename:
        parsed.data.attachment_filename ??
        rawDraft.attachment_filename ??
        payload.filename ??
        null,
      attachment_mime_type:
        parsed.data.attachment_mime_type ??
        rawDraft.attachment_mime_type ??
        payload.mime_type ??
        null,
      email_text:
        rawDraft.email_text ??
        parsed.data.email_text ??
        (payload.email_text?.trim() ? payload.email_text : null),
      documented:
        rawDraft.documented ??
        (attachmentId || payload.file_base64 || payload.email_text?.trim()
          ? 'Yes'
          : 'No'),
    });

    const extractedPreview = String(
      parsed.data.extracted_preview ??
        parsed.data.preview_text ??
        parsed.data.raw_text ??
        payload.email_text ??
        ''
    );

    return {
      ok: true,
      draft: normalizedDraft,
      extracted_preview: extractedPreview,
      attachment_id: attachmentId,
      attachment_filename:
        (parsed.data.attachment_filename as string | undefined) ||
        payload.filename ||
        null,
      attachment_mime_type:
        (parsed.data.attachment_mime_type as string | undefined) ||
        payload.mime_type ||
        null,
      confidence:
        typeof parsed.data.confidence === 'number'
          ? parsed.data.confidence
          : null,
      warnings: Array.isArray(parsed.data.warnings)
        ? parsed.data.warnings.map(String)
        : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      draft: {},
      extracted_preview: '',
      error:
        err instanceof Error
          ? err.message
          : 'انتهت مهلة الاتصال بمحرك الاستخراج الذكي',
    };
  }
}

export async function upsertAccountingEntry(
  entry: AccountingEntryRecord,
  actor?: { name?: string; email?: string; role?: string }
): Promise<{
  ok: boolean;
  entry?: AccountingEntryRecord;
  error?: string;
}> {
  try {
    const bodyPayload: Record<string, unknown> = {
      id: entry.id || undefined,
      entry_id: entry.id || entry.entry_id || undefined,
      payment_date: entry.payment_date || '',
      transaction_id: entry.transaction_id || '',
      cost_center: entry.cost_center || 'General',
      entry_type: entry.entry_type || '',
      main_category: entry.main_category || '',
      sub_category: entry.sub_category || '',
      description: entry.description || '',
      invoice_no: entry.invoice_no || '',
      receiver_vendor: entry.receiver_vendor || '',
      paid: Number(entry.paid || 0),
      unpaid: Number(entry.unpaid || 0),
      date_of_invoice: entry.date_of_invoice || '',
      currency: (entry.currency || 'EUR').toUpperCase(),
      requested_by: entry.requested_by || '',
      approved_by: entry.approved_by || '',
      notes: entry.notes || '',
      documented: entry.documented === 'Yes' ? 'Yes' : 'No',
      attachment_id: entry.attachment_id || null,
      attachment_filename: entry.attachment_filename || null,
      attachment_mime_type: entry.attachment_mime_type || null,
      email_text: entry.email_text || null,
      actor_name: actor?.name || '',
      actor_email: actor?.email || '',
      actor_role: actor?.role || '',
    };

    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_ACCOUNTING_ENTRIES_UPSERT_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(bodyPayload),
        timeoutMs: 15000,
      }
    );

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        error:
          (parsed.data?.detail as string) ||
          (parsed.data?.error as string) ||
          parsed.error ||
          'تعذر حفظ القيد المحاسبي في السجل',
      };
    }

    const savedRaw =
      (parsed.data.entry as Record<string, unknown> | undefined) ||
      (parsed.data.item as Record<string, unknown> | undefined) ||
      parsed.data;

    const savedEntry = normalizeAccountingEntry({
      ...bodyPayload,
      ...savedRaw,
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(ACCOUNTING_SYNC_EVENT));
    }

    return { ok: true, entry: savedEntry };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم',
    };
  }
}

export async function deleteAccountingEntry(
  entryId: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanId = String(entryId || '').trim();
  if (!cleanId) return { ok: false, error: 'معرّف القيد غير صالح.' };

  try {
    const resp = await fetchJuthoriWithTimeout(
      `${JUTHORI_ACCOUNTING_ENTRIES_URL}/${encodeURIComponent(cleanId)}`,
      {
        method: 'DELETE',
        headers: { Accept: 'application/json' },
        timeoutMs: 12000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok && resp.status !== 204) {
      return {
        ok: false,
        error:
          (parsed.data?.detail as string) ||
          (parsed.data?.error as string) ||
          parsed.error ||
          'تعذر حذف القيد المحاسبي',
      };
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(ACCOUNTING_SYNC_EVENT));
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم',
    };
  }
}

export function formatAccountingMoney(
  amount: number,
  currency?: string
): string {
  const num = Number(amount || 0);
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return currency ? `${formatted} ${currency}` : formatted;
}

// ============================================================================
// LIVE STRIPE SUBSCRIPTION REVENUES (EXCLUSIVE TO ACCOUNTING MODULE)
// ============================================================================

export type AccountingRevenueChannel = 'STRIPE' | 'INVITE_CODE' | 'ADMIN';

export interface AccountingRevenueRow {
  id: string;
  payment_date: string;
  stripe_session_id: string;
  subscriber_name: string;
  subscriber_email: string;
  family_name: string;
  plan_tier: 'basic' | 'premium' | 'other';
  billing_cycle: 'monthly' | 'yearly';
  plan_key: string;
  plan_label: string;
  activation_channel: AccountingRevenueChannel;
  invite_code: string;
  amount: number;
  currency: string;
  subscription_status: string;
  activated_at?: string;
  expires_at?: string;
  source?: 'accounting_api' | 'billing_ledger';
}

export interface AccountingRevenueSummary {
  net_stripe_revenue_usd: number;
  stripe_paid_count: number;
  invite_code_count: number;
  arpu_usd: number;
  total_count: number;
}

export interface AccountingRevenueFilterParams {
  search?: string;
  channel?: '' | 'STRIPE' | 'INVITE_CODE';
  plan?: string;
  date_from?: string;
  date_to?: string;
}

export function buildAccountingRevenuesFilterQueryString(
  filters: AccountingRevenueFilterParams = {}
): string {
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  if (filters.channel?.trim()) params.set('channel', filters.channel.trim());
  if (filters.plan?.trim()) params.set('plan', filters.plan.trim());
  if (filters.date_from?.trim())
    params.set('date_from', filters.date_from.trim());
  if (filters.date_to?.trim()) params.set('date_to', filters.date_to.trim());
  return params.toString();
}

export function buildAccountingRevenuesExportXlsxUrl(
  filters: AccountingRevenueFilterParams = {}
): string {
  const qs = buildAccountingRevenuesFilterQueryString(filters);
  return qs
    ? `${JUTHORI_ACCOUNTING_REVENUES_EXPORT_XLSX_URL}?${qs}`
    : JUTHORI_ACCOUNTING_REVENUES_EXPORT_XLSX_URL;
}

function normalizeRevenueRow(
  raw: Record<string, unknown>,
  source: 'accounting_api' | 'billing_ledger'
): AccountingRevenueRow {
  const rawChannel =
    raw.activation_channel ??
    raw.activationChannel ??
    raw.channel ??
    raw.payment_channel ??
    (raw.invite_code || raw.inviteReference ? 'INVITE_CODE' : 'STRIPE');
  const activationChannel = normalizeActivationChannel(String(rawChannel || 'STRIPE'));

  const rawPlanTier = normalizePaidPlanTier(
    String(
      raw.plan_tier ??
        raw.planTier ??
        raw.plan ??
        raw.subscription_tier ??
        raw.tier ??
        ''
    )
  );
  const billingCycle = toBackendBillingCycle(
    String(raw.billing_cycle ?? raw.billingCycle ?? raw.cycle ?? 'monthly')
  );
  const planTier: 'basic' | 'premium' | 'other' = rawPlanTier || 'other';
  const planKey =
    rawPlanTier
      ? `${rawPlanTier}_${billingCycle}`
      : String(raw.plan_key ?? raw.plan ?? 'other').trim().toLowerCase();

  const planLabel =
    String(raw.plan_label ?? raw.planLabel ?? '').trim() ||
    (rawPlanTier
      ? getPlanCycleArabicLabel(rawPlanTier, billingCycle)
      : String(raw.plan ?? 'باقة اشتراك'));

  const rawAmount = parseNumericAmount(
    raw.amount ??
      raw.amount_usd ??
      raw.amountUsd ??
      raw.paid_amount ??
      raw.net_amount ??
      0
  );
  // Strict accounting rule: free invite code activations are ALWAYS $0
  const amount = activationChannel === 'INVITE_CODE' ? 0 : rawAmount;

  const paymentDate = normalizeDateIso(
    raw.payment_date ??
      raw.paid_at ??
      raw.activated_at ??
      raw.activatedAt ??
      raw.created_at ??
      ''
  );

  const sessionId = String(
    raw.stripe_session_id ??
      raw.stripeSessionId ??
      raw.session_id ??
      raw.transaction_id ??
      raw.reference_id ??
      ''
  ).trim();

  const email = String(
    raw.subscriber_email ?? raw.user_email ?? raw.userEmail ?? raw.email ?? ''
  ).trim();

  const id =
    String(raw.id ?? raw.revenue_id ?? raw.subscription_id ?? '').trim() ||
    sessionId ||
    `${email}_${paymentDate}_${planKey}`;

  return {
    id,
    payment_date: paymentDate,
    stripe_session_id: sessionId,
    subscriber_name:
      String(
        raw.subscriber_name ?? raw.user_name ?? raw.userName ?? raw.full_name ?? ''
      ).trim() || 'مشترك جذوري',
    subscriber_email: email,
    family_name:
      String(
        raw.family_name ?? raw.familyName ?? raw.surname ?? ''
      ).trim() || '—',
    plan_tier: planTier,
    billing_cycle: billingCycle,
    plan_key: planKey,
    plan_label: planLabel,
    activation_channel: activationChannel,
    invite_code: String(
      raw.invite_code ?? raw.inviteReference ?? raw.promo_code ?? ''
    ).trim(),
    amount,
    currency: String(raw.currency || 'USD').trim().toUpperCase(),
    subscription_status: String(
      raw.subscription_status ?? raw.status ?? 'active'
    ).trim(),
    activated_at: raw.activated_at
      ? String(raw.activated_at)
      : raw.activatedAt
      ? String(raw.activatedAt)
      : paymentDate,
    expires_at: raw.expires_at
      ? String(raw.expires_at)
      : raw.expiresAt
      ? String(raw.expiresAt)
      : undefined,
    source,
  };
}

function matchesRevenueFilters(
  row: AccountingRevenueRow,
  filters: AccountingRevenueFilterParams
): boolean {
  if (filters.channel && row.activation_channel !== filters.channel) {
    return false;
  }
  if (filters.plan) {
    const fPlan = filters.plan.toLowerCase();
    if (
      fPlan === 'basic' ||
      fPlan === 'premium'
    ) {
      if (row.plan_tier !== fPlan) return false;
    } else if (row.plan_key !== fPlan) {
      return false;
    }
  }
  if (filters.date_from && row.payment_date) {
    if (row.payment_date.slice(0, 10) < filters.date_from) return false;
  }
  if (filters.date_to && row.payment_date) {
    if (row.payment_date.slice(0, 10) > filters.date_to) return false;
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    const hay = [
      row.subscriber_name,
      row.subscriber_email,
      row.family_name,
      row.stripe_session_id,
      row.invite_code,
      row.plan_label,
    ]
      .join(' ')
      .toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

export function computeAccountingRevenueSummary(
  rows: AccountingRevenueRow[]
): AccountingRevenueSummary {
  let netStripeRevenueUsd = 0;
  let stripePaidCount = 0;
  let inviteCodeCount = 0;

  for (const row of rows) {
    if (row.activation_channel === 'INVITE_CODE') {
      inviteCodeCount += 1;
    } else if (row.activation_channel === 'STRIPE') {
      const amt = Number(row.amount || 0);
      if (amt > 0) {
        netStripeRevenueUsd += amt;
        stripePaidCount += 1;
      } else {
        // Paid checkout entry with zero reported amount still counted under Stripe only if explicitly paid
        stripePaidCount += 1;
      }
    }
  }

  const arpuUsd =
    stripePaidCount > 0 ? netStripeRevenueUsd / stripePaidCount : 0;

  return {
    net_stripe_revenue_usd: Number(netStripeRevenueUsd.toFixed(2)),
    stripe_paid_count: stripePaidCount,
    invite_code_count: inviteCodeCount,
    arpu_usd: Number(arpuUsd.toFixed(2)),
    total_count: rows.length,
  };
}

export async function fetchAccountingRevenues(
  filters: AccountingRevenueFilterParams = {}
): Promise<{
  ok: boolean;
  rows: AccountingRevenueRow[];
  summary: AccountingRevenueSummary;
  error?: string;
}> {
  const qs = buildAccountingRevenuesFilterQueryString(filters);
  const url = qs
    ? `${JUTHORI_ACCOUNTING_REVENUES_URL}?${qs}`
    : JUTHORI_ACCOUNTING_REVENUES_URL;

  const [primaryRes, ledgerRes] = await Promise.allSettled([
    (async () => {
      const resp = await fetchJuthoriWithTimeout(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeoutMs: 15000,
      });
      return safeParseJsonResponse<Record<string, unknown>>(resp);
    })(),
    fetchAdminBillingLedger().catch(() => null),
  ]);

  const mergedRows: AccountingRevenueRow[] = [];
  const seenKeys = new Set<string>();
  let primaryOk = false;
  let primaryError: string | undefined;

  const makeDedupKey = (r: AccountingRevenueRow): string => {
    if (r.stripe_session_id) return `sess:${r.stripe_session_id.toLowerCase()}`;
    return `usr:${r.subscriber_email.toLowerCase()}|${r.activation_channel}|${r.plan_key}|${r.payment_date.slice(0, 10)}`;
  };

  if (primaryRes.status === 'fulfilled' && primaryRes.value.ok && primaryRes.value.data) {
    primaryOk = true;
    const d = primaryRes.value.data;
    const rawList = Array.isArray(d.revenues)
      ? d.revenues
      : Array.isArray(d.entries)
      ? d.entries
      : Array.isArray(d.items)
      ? d.items
      : Array.isArray(d.rows)
      ? d.rows
      : Array.isArray(d.data)
      ? d.data
      : [];

    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const normalized = normalizeRevenueRow(
        item as Record<string, unknown>,
        'accounting_api'
      );
      const key = makeDedupKey(normalized);
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        mergedRows.push(normalized);
      }
    }
  } else if (primaryRes.status === 'fulfilled') {
    primaryError =
      (primaryRes.value.data?.detail as string) ||
      (primaryRes.value.data?.error as string) ||
      primaryRes.value.error;
  } else {
    primaryError =
      primaryRes.reason instanceof Error
        ? primaryRes.reason.message
        : 'تعذر الاتصال بمحرك الإيرادات';
  }

  // Synchronize any confirmed platform billing ledger subscriptions not yet returned by accounting/revenues
  let ledgerOk = false;
  if (ledgerRes.status === 'fulfilled' && ledgerRes.value && ledgerRes.value.ok) {
    ledgerOk = true;
    const billingSourceRows =
      ledgerRes.value.recentTransactions &&
      ledgerRes.value.recentTransactions.length > 0
        ? ledgerRes.value.recentTransactions
        : ledgerRes.value.subscribers && ledgerRes.value.subscribers.length > 0
        ? ledgerRes.value.subscribers
        : ledgerRes.value.rows || [];

    for (const bRow of billingSourceRows) {
      const normalized = normalizeRevenueRow(
        bRow as unknown as Record<string, unknown>,
        'billing_ledger'
      );
      const key = makeDedupKey(normalized);
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        mergedRows.push(normalized);
      }
    }
  }

  if (!primaryOk && !ledgerOk) {
    return {
      ok: false,
      rows: [],
      summary: computeAccountingRevenueSummary([]),
      error: primaryError || 'تعذر جلب سجل إيرادات الاشتراكات الحية من الخادم.',
    };
  }

  const filteredRows = mergedRows
    .filter((r) => matchesRevenueFilters(r, filters))
    .sort((a, b) => (b.payment_date || '').localeCompare(a.payment_date || ''));

  return {
    ok: true,
    rows: filteredRows,
    summary: computeAccountingRevenueSummary(filteredRows),
  };
}

