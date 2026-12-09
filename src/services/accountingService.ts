import { GoogleGenAI, Type } from '@google/genai';
import {
  JUTHORI_ACCOUNTING_ATTACHMENT_BASE_URL,
  JUTHORI_ACCOUNTING_ENTRIES_UPSERT_URL,
  JUTHORI_ACCOUNTING_ENTRIES_URL,
  JUTHORI_ACCOUNTING_EXPORT_XLSX_URL,
  JUTHORI_ACCOUNTING_LOOKUPS_ADD_URL,
  JUTHORI_ACCOUNTING_LOOKUPS_URL,
  JUTHORI_ACCOUNTING_MOBILE_SCAN_BASE_URL,
  JUTHORI_ACCOUNTING_MOBILE_SCAN_CREATE_URL,
  JUTHORI_ACCOUNTING_PARSE_INTAKE_URL,
  JUTHORI_ACCOUNTING_REPARSE_ATTACHMENTS_URL,
  JUTHORI_ACCOUNTING_REPARSE_ENTRY_URL,
  JUTHORI_ACCOUNTING_REVENUES_EXPORT_XLSX_URL,
  JUTHORI_ACCOUNTING_REVENUES_URL,
  JUTHORI_ACCOUNTING_SETTLE_WITH_PROOF_URL,
  JUTHORI_ACCOUNTING_UPLOAD_ATTACHMENT_URL,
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

export const DEFAULT_ACCOUNTING_COST_CENTER = 'Juthori';
export const DEFAULT_ACCOUNTING_REQUESTED_BY = 'Kareem Tahoun';
export const DEFAULT_ACCOUNTING_APPROVED_BY = 'Hassan Al Amri';

export const DEFAULT_ACCOUNTING_LOOKUPS: AccountingLookups = {
  cost_center: ['Juthori', 'JAM', 'Adam', 'General'],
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
    'Backup Co.',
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

export type AccountingDocRole =
  | 'AUTO'
  | 'INVOICE'
  | 'RECEIPT'
  | 'BANK_SLIP'
  | 'PO_CONTRACT'
  | 'CREDIT_NOTE'
  | 'STATEMENT';

export interface AccountingDocRoleOption {
  value: AccountingDocRole;
  labelAr: string;
  shortAr: string;
  labelEn: string;
  icon: string;
}

export const ACCOUNTING_DOC_ROLE_OPTIONS: AccountingDocRoleOption[] = [
  {
    value: 'AUTO',
    labelAr: 'كشف تلقائي (AUTO)',
    shortAr: 'تلقائي',
    labelEn: 'Auto Detect',
    icon: '✨',
  },
  {
    value: 'INVOICE',
    labelAr: 'فاتورة (Invoice)',
    shortAr: 'فاتورة',
    labelEn: 'Invoice',
    icon: '📄',
  },
  {
    value: 'RECEIPT',
    labelAr: 'إيصال سداد إلكتروني (Payment Receipt)',
    shortAr: 'إيصال سداد',
    labelEn: 'Payment Receipt',
    icon: '🧾',
  },
  {
    value: 'BANK_SLIP',
    labelAr: 'إشعار تحويل بنكي (Bank Transfer Slip)',
    shortAr: 'تحويل بنكي',
    labelEn: 'Bank Transfer Slip',
    icon: '🏦',
  },
  {
    value: 'PO_CONTRACT',
    labelAr: 'عرض سعر / أمر شراء / عقد',
    shortAr: 'عقد / أمر شراء',
    labelEn: 'Quote / PO / Contract',
    icon: '📑',
  },
  {
    value: 'CREDIT_NOTE',
    labelAr: 'إشعار دائن / استرداد (Credit Note)',
    shortAr: 'إشعار دائن',
    labelEn: 'Credit Note / Refund',
    icon: '↩️',
  },
  {
    value: 'STATEMENT',
    labelAr: 'كشف حساب / تسوية عهدة',
    shortAr: 'كشف حساب',
    labelEn: 'Statement / Expense Claim',
    icon: '📊',
  },
];

export function normalizeDocRole(raw?: unknown): AccountingDocRole {
  const s = String(raw || '').trim().toUpperCase();
  const valid: AccountingDocRole[] = [
    'AUTO',
    'INVOICE',
    'RECEIPT',
    'BANK_SLIP',
    'PO_CONTRACT',
    'CREDIT_NOTE',
    'STATEMENT',
  ];
  if (valid.includes(s as AccountingDocRole)) {
    return s as AccountingDocRole;
  }
  if (s.includes('RECEIPT') || s.includes('PAY')) return 'RECEIPT';
  if (s.includes('BANK') || s.includes('WIRE') || s.includes('TRANSFER')) return 'BANK_SLIP';
  if (s.includes('CONTRACT') || s.includes('QUOTE') || s.includes('PO')) return 'PO_CONTRACT';
  if (s.includes('CREDIT') || s.includes('REFUND')) return 'CREDIT_NOTE';
  if (s.includes('STATEMENT') || s.includes('CLAIM')) return 'STATEMENT';
  if (s.includes('INV')) return 'INVOICE';
  return 'INVOICE';
}

export function getAccountingDocRoleMeta(role?: unknown): AccountingDocRoleOption {
  const normalized = String(role || '').trim().toUpperCase();
  const exact = ACCOUNTING_DOC_ROLE_OPTIONS.find((o) => o.value === normalized);
  return exact || ACCOUNTING_DOC_ROLE_OPTIONS[1];
}

export interface AccountingAttachmentItem {
  attachment_id: string;
  filename: string;
  mime_type: string;
  doc_role: AccountingDocRole;
  uploaded_at?: string | null;
  local_data_url?: string | null;
}

export type AccountingSettlementMode =
  | 'PAID'
  | 'UNPAID'
  | 'PARTIAL'
  | 'REFUNDED';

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
  settlement_mode?: AccountingSettlementMode;
  refunded_amount?: number;
  refund_date?: string;
  date_of_invoice: string;
  entry_date?: string;
  currency: string;
  requested_by: string;
  approved_by: string;
  notes: string;
  documented: 'Yes' | 'No';
  attachment_id?: string | null;
  attachment_filename?: string | null;
  attachment_mime_type?: string | null;
  attachments: AccountingAttachmentItem[];
  email_text?: string | null;
  detected_vendor_hint?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
}

export interface EntryDocumentationStatus {
  level: 'complete' | 'partial' | 'none';
  badgeIcon: '🟢' | '🟡' | '⚪';
  label: string;
  attachmentsCount: number;
  hasInvoice: boolean;
  hasPaymentProof: boolean;
  hasEmail: boolean;
}

export function getEntryDocumentationStatus(
  entry: Pick<AccountingEntryRecord, 'attachments' | 'attachment_id' | 'email_text'>
): EntryDocumentationStatus {
  const list = Array.isArray(entry.attachments) ? entry.attachments : [];
  const hasLegacy = Boolean(entry.attachment_id && list.length === 0);
  const effectiveCount = list.length + (hasLegacy ? 1 : 0);
  const hasEmail = Boolean(entry.email_text && entry.email_text.trim());

  const hasInvoice =
    hasLegacy ||
    list.some((a) => a.doc_role === 'INVOICE' || a.doc_role === 'AUTO');
  const hasPaymentProof = list.some(
    (a) =>
      a.doc_role === 'RECEIPT' ||
      a.doc_role === 'BANK_SLIP' ||
      a.doc_role === 'CREDIT_NOTE'
  );

  if (hasInvoice && hasPaymentProof) {
    return {
      level: 'complete',
      badgeIcon: '🟢',
      label: 'فاتورة + إيصال',
      attachmentsCount: effectiveCount,
      hasInvoice,
      hasPaymentProof,
      hasEmail,
    };
  }
  if (hasInvoice) {
    return {
      level: 'partial',
      badgeIcon: '🟡',
      label: 'فاتورة فقط',
      attachmentsCount: effectiveCount,
      hasInvoice,
      hasPaymentProof,
      hasEmail,
    };
  }
  if (hasPaymentProof) {
    return {
      level: 'partial',
      badgeIcon: '🟡',
      label: 'إيصال فقط',
      attachmentsCount: effectiveCount,
      hasInvoice,
      hasPaymentProof,
      hasEmail,
    };
  }
  if (effectiveCount > 0) {
    const firstMeta = getAccountingDocRoleMeta(list[0]?.doc_role);
    return {
      level: 'partial',
      badgeIcon: '🟡',
      label: `${firstMeta.shortAr} فقط`,
      attachmentsCount: effectiveCount,
      hasInvoice,
      hasPaymentProof,
      hasEmail,
    };
  }
  if (hasEmail) {
    return {
      level: 'partial',
      badgeIcon: '🟡',
      label: 'إيميل فقط',
      attachmentsCount: 0,
      hasInvoice,
      hasPaymentProof,
      hasEmail,
    };
  }

  return {
    level: 'none',
    badgeIcon: '⚪',
    label: 'غير موثق',
    attachmentsCount: 0,
    hasInvoice: false,
    hasPaymentProof: false,
    hasEmail: false,
  };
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
  payment_status?: '' | 'paid' | 'unpaid' | 'refunded';
  documented?: '' | 'Yes' | 'No';
  date_from?: string;
  date_to?: string;
}

export interface AccountingParseIntakeFileItem {
  filename: string;
  mime_type: string;
  file_base64: string;
  doc_role: AccountingDocRole;
}

export interface AccountingParseIntakePayload {
  files?: AccountingParseIntakeFileItem[];
  filename?: string;
  mime_type?: string;
  file_base64?: string;
  email_text?: string;
  is_already_paid?: boolean;
  deep_ocr?: boolean;
  lookups?: AccountingLookups;
}

export interface AccountingCodedAttachmentItem {
  attachment_id?: string;
  filename?: string;
  coded_filename?: string;
  doc_role?: AccountingDocRole;
}

export interface AccountingReconciliationMatch {
  entry_id: string;
  description: string;
  unpaid: number;
  paid: number;
  currency: string;
  invoice_no: string;
  receiver_vendor?: string;
  date_of_invoice?: string;
  payment_date?: string;
  reason?: string;
  score?: number;
}

export interface AccountingReconciliationDuplicate {
  reason: string;
  entry: {
    entry_id: string;
    description?: string;
    invoice_no?: string;
    payment_date?: string;
    date_of_invoice?: string;
    paid?: number;
    unpaid?: number;
    currency?: string;
    receiver_vendor?: string;
  };
}

export interface AccountingReconciliationData {
  open_unpaid_matches: AccountingReconciliationMatch[];
  exact_duplicates: AccountingReconciliationDuplicate[];
}

export type AccountingExtractionSource = 'local_free' | 'gemini_fallback';

export interface AccountingParseIntakeResult {
  ok: boolean;
  draft: Partial<AccountingEntryRecord>;
  extracted_preview: string;
  extraction_source?: AccountingExtractionSource;
  attachment_id?: string | null;
  attachment_filename?: string | null;
  attachment_mime_type?: string | null;
  attachments?: AccountingAttachmentItem[];
  coded_attachments?: AccountingCodedAttachmentItem[];
  detected_vendor_hint?: string | null;
  reconciliation?: AccountingReconciliationData;
  confidence?: number | null;
  warnings?: string[];
  error?: string;
}

/**
 * Generates a standardized coded attachment filename such as:
 *   Receipt_Google_Google — CLOUD Credit_06_04_2026.jpg
 * Preserves the original extension (.pdf / .jpg / .png / .webp).
 */
export function buildCodedAttachmentName(
  form: Partial<AccountingEntryRecord>,
  originalName: string,
  index = 0,
  docRole?: AccountingDocRole
): string {
  const rawOrig = String(originalName || '').trim();
  const extMatch = rawOrig.match(/\.([a-z0-9]{2,5})$/i);
  const ext = extMatch ? `.${extMatch[1].toLowerCase()}` : '.jpg';

  const contextBlob = [
    rawOrig,
    form.description || '',
    form.notes || '',
    form.email_text || '',
  ]
    .join(' ')
    .toLowerCase();

  const isReceipt =
    docRole === 'RECEIPT' ||
    docRole === 'BANK_SLIP' ||
    /\b(receipt|payment\s+receipt|payment\s+confirmation|payment\s+slip|bank\s+slip|إيصال|سداد)\b/i.test(
      contextBlob
    ) ||
    (docRole !== 'INVOICE' &&
      /\bpayment\b/i.test(contextBlob) &&
      !/\binvoice\b/i.test(contextBlob));

  const prefix = isReceipt ? 'Receipt' : 'Invoice';

  const sanitizeSegment = (val: string, maxLen: number): string =>
    val
      .replace(/[\\/:*?"<>|\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLen)
      .trim();

  const cleanVendor =
    sanitizeSegment(String(form.receiver_vendor || ''), 36) || 'Vendor';

  const rawDesc = String(form.description || form.main_category || '').trim();
  const cleanDesc = sanitizeSegment(rawDesc, 64);

  const isoDate = normalizeDateIso(
    form.date_of_invoice ||
      form.payment_date ||
      form.refund_date ||
      form.entry_date ||
      ''
  );
  let dateDdMmYyyy = '';
  if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const [yyyy, mm, dd] = isoDate.split('-');
    dateDdMmYyyy = `${dd}_${mm}_${yyyy}`;
  }

  const segments = [prefix, cleanVendor];
  if (cleanDesc && cleanDesc.toLowerCase() !== cleanVendor.toLowerCase()) {
    segments.push(cleanDesc);
  }
  if (dateDdMmYyyy) {
    segments.push(dateDdMmYyyy);
  }

  const suffix = index > 0 ? `_${index + 1}` : '';
  return `${segments.join('_')}${suffix}${ext}`;
}

export interface SettleWithProofPayload {
  entry_id: string;
  transaction_id?: string;
  payment_date?: string;
  ready_attachments?: Array<{
    attachment_id: string;
    filename: string;
    mime_type: string;
    doc_role: AccountingDocRole;
    uploaded_at?: string | null;
  }>;
  files?: AccountingParseIntakeFileItem[];
  filename?: string;
  mime_type?: string;
  file_base64?: string;
  doc_role?: AccountingDocRole;
  email_text?: string;
}

/**
 * Strict RBAC gate: ONLY General Manager, Maestro, and Accounting Manager may view or access
 * the Smart Management Accounting workspace.
 */
export function isAccountingAuthorizedRole(role?: string | null): boolean {
  const clean = String(role || '').trim().toLowerCase();
  if (!clean) return false;
  return (
    clean.includes('مايسترو') ||
    clean.includes('مدير عام') ||
    clean.includes('المدير العام') ||
    clean.includes('المحاسبة') ||
    clean === 'maestro' ||
    clean === 'general_manager' ||
    clean === 'accounting_manager' ||
    clean === 'accounting_director'
  );
}

/**
 * Creates a fresh blank entry for new manual or smart-intake records with
 * standard default ownership fields (Cost Center: Juthori, Requested By: Kareem Tahoun,
 * Approved By: Hassan Al Amri) while keeping classification & vendor fields empty.
 */
export function createBlankAccountingEntry(): AccountingEntryRecord {
  return {
    id: '',
    payment_date: '',
    transaction_id: '',
    cost_center: DEFAULT_ACCOUNTING_COST_CENTER,
    entry_type: '',
    main_category: '',
    sub_category: '',
    description: '',
    invoice_no: '',
    receiver_vendor: '',
    paid: 0,
    unpaid: 0,
    settlement_mode: 'PAID',
    refunded_amount: 0,
    refund_date: '',
    date_of_invoice: '',
    currency: 'EUR',
    requested_by: DEFAULT_ACCOUNTING_REQUESTED_BY,
    approved_by: DEFAULT_ACCOUNTING_APPROVED_BY,
    notes: '',
    documented: 'No',
    attachment_id: null,
    attachment_filename: null,
    attachment_mime_type: null,
    attachments: [],
    email_text: null,
    detected_vendor_hint: null,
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

export function normalizeDateIso(val: unknown): string {
  const raw = String(val || '').trim();
  if (!raw) return '';
  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const euroMatch = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (euroMatch) {
    const [, d, m, y] = euroMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return '';
}

export function getEntryPrimaryDate(
  entry: Pick<
    AccountingEntryRecord,
    'date_of_invoice' | 'payment_date' | 'refund_date' | 'entry_date' | 'created_at'
  >
): string {
  return (
    normalizeDateIso(entry.date_of_invoice) ||
    normalizeDateIso(entry.payment_date) ||
    normalizeDateIso(entry.refund_date) ||
    normalizeDateIso(entry.entry_date) ||
    normalizeDateIso(entry.created_at) ||
    ''
  );
}

export function sortAccountingEntriesByPrimaryDate(
  list: AccountingEntryRecord[]
): AccountingEntryRecord[] {
  return [...list].sort((a, b) => {
    const da = getEntryPrimaryDate(a);
    const db = getEntryPrimaryDate(b);
    if (da !== db) return db.localeCompare(da);
    const ua = String(a.updated_at || a.created_at || '');
    const ub = String(b.updated_at || b.created_at || '');
    return ub.localeCompare(ua);
  });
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

export function ensureValidAccountingFilename(
  rawName: unknown,
  mimeType: string,
  fallbackPrefix = 'camera_scan'
): string {
  const cleanMime = String(mimeType || 'image/jpeg').trim().toLowerCase();
  const ext = cleanMime.includes('pdf')
    ? 'pdf'
    : cleanMime.includes('png')
    ? 'png'
    : cleanMime.includes('webp')
    ? 'webp'
    : 'jpg';
  const candidate = String(rawName || '').trim();
  if (!candidate || candidate.toLowerCase() === 'document') {
    return `${fallbackPrefix}_${Date.now()}.${ext}`;
  }
  if (!/\.[a-z0-9]{2,5}$/i.test(candidate)) {
    return `${candidate}.${ext}`;
  }
  return candidate;
}

function normalizeAttachmentsList(
  rawList: unknown,
  legacyId?: string | null,
  legacyFilename?: string | null,
  legacyMime?: string | null
): AccountingAttachmentItem[] {
  const out: AccountingAttachmentItem[] = [];
  const seen = new Set<string>();

  if (Array.isArray(rawList)) {
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const attId = String(obj.attachment_id ?? obj.id ?? '').trim();
      if (!attId || seen.has(attId)) continue;
      seen.add(attId);
      const mimeType =
        String(obj.mime_type ?? obj.content_type ?? 'image/jpeg').trim() ||
        'image/jpeg';
      out.push({
        attachment_id: attId,
        filename: ensureValidAccountingFilename(
          obj.filename ?? obj.original_filename,
          mimeType,
          'camera_scan'
        ),
        mime_type: mimeType,
        doc_role: normalizeDocRole(obj.doc_role ?? obj.role ?? obj.type ?? 'INVOICE'),
        uploaded_at: obj.uploaded_at ? String(obj.uploaded_at) : null,
        local_data_url: obj.local_data_url ? String(obj.local_data_url) : null,
      });
    }
  }

  if (legacyId && !seen.has(legacyId)) {
    seen.add(legacyId);
    const lMime = legacyMime || 'application/pdf';
    out.unshift({
      attachment_id: legacyId,
      filename: ensureValidAccountingFilename(legacyFilename, lMime, 'invoice'),
      mime_type: lMime,
      doc_role: 'INVOICE',
      uploaded_at: null,
      local_data_url: null,
    });
  }

  return out;
}

export function normalizeAccountingEntry(
  rawObj: Record<string, unknown>
): AccountingEntryRecord {
  const id = String(
    rawObj.id ?? rawObj.entry_id ?? rawObj._id ?? ''
  ).trim();
  const legacyAttachmentId =
    rawObj.attachment_id != null && String(rawObj.attachment_id).trim()
      ? String(rawObj.attachment_id).trim()
      : null;
  const legacyFilename = rawObj.attachment_filename
    ? String(rawObj.attachment_filename)
    : null;
  const legacyMime = rawObj.attachment_mime_type
    ? String(rawObj.attachment_mime_type)
    : null;

  const attachments = normalizeAttachmentsList(
    rawObj.attachments,
    legacyAttachmentId,
    legacyFilename,
    legacyMime
  );
  const primaryAtt = attachments[0] || null;
  const attachmentId = primaryAtt?.attachment_id ?? legacyAttachmentId;

  const emailText =
    rawObj.email_text != null && String(rawObj.email_text).trim()
      ? String(rawObj.email_text)
      : rawObj.raw_email_text != null && String(rawObj.raw_email_text).trim()
      ? String(rawObj.raw_email_text)
      : rawObj.source_email_text != null &&
        String(rawObj.source_email_text).trim()
      ? String(rawObj.source_email_text)
      : null;

  const hasDoc = Boolean(attachments.length > 0 || attachmentId || emailText);
  const detectedVendorHint =
    rawObj.detected_vendor_hint != null &&
    String(rawObj.detected_vendor_hint).trim()
      ? String(rawObj.detected_vendor_hint).trim()
      : null;

  const paidNum = parseNumericAmount(rawObj.paid ?? rawObj['Paid']);
  const unpaidNum = parseNumericAmount(rawObj.unpaid ?? rawObj['Unpaid']);
  const notesStr = String(rawObj.notes ?? rawObj['Notes'] ?? '').trim();

  // Extract refund metadata from explicit fields or server-injected [Refunded: X CUR on YYYY-MM-DD] tag
  let refundedAmount = parseNumericAmount(
    rawObj.refunded_amount ?? rawObj['Refunded Amount']
  );
  let refundDate = normalizeDateIso(
    rawObj.refund_date ?? rawObj['Refund Date'] ?? ''
  );
  const refundTagMatch = notesStr.match(
    /\[Refunded:\s*([\d,.]+)\s*[A-Z]{0,5}(?:\s+on\s+(\d{4}-\d{2}-\d{2}))?\]/i
  );
  if (refundedAmount === 0 && refundTagMatch?.[1]) {
    refundedAmount = parseNumericAmount(refundTagMatch[1]);
  }
  if (!refundDate && refundTagMatch?.[2]) {
    refundDate = normalizeDateIso(refundTagMatch[2]);
  }

  const rawSettlement = String(
    rawObj.settlement_mode ?? rawObj.payment_status ?? ''
  )
    .trim()
    .toUpperCase();
  let settlementMode: AccountingSettlementMode;
  if (
    rawSettlement === 'REFUNDED' ||
    refundedAmount > 0 ||
    Boolean(refundTagMatch)
  ) {
    settlementMode = 'REFUNDED';
  } else if (rawSettlement === 'PARTIAL' || (paidNum > 0 && unpaidNum > 0)) {
    settlementMode = 'PARTIAL';
  } else if (rawSettlement === 'UNPAID' || (unpaidNum > 0 && paidNum === 0)) {
    settlementMode = 'UNPAID';
  } else {
    settlementMode = 'PAID';
  }

  const paymentDateIso = normalizeDateIso(
    rawObj.payment_date ?? rawObj['Payment date'] ?? ''
  );
  if (settlementMode === 'REFUNDED' && !refundDate && paymentDateIso) {
    refundDate = paymentDateIso;
  }

  return {
    id,
    entry_id: id || undefined,
    payment_date: paymentDateIso,
    transaction_id: String(
      rawObj.transaction_id ?? rawObj['Transaction ID'] ?? ''
    ).trim(),
    cost_center: String(
      rawObj.cost_center ?? rawObj['Cost center'] ?? ''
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
    paid: paidNum,
    unpaid: unpaidNum,
    settlement_mode: settlementMode,
    refunded_amount: refundedAmount,
    refund_date: refundDate,
    date_of_invoice: normalizeDateIso(
      rawObj.date_of_invoice ?? rawObj['Date of invoice'] ?? ''
    ),
    entry_date: normalizeDateIso(
      rawObj.entry_date ?? rawObj['Entry Date'] ?? ''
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
    notes: notesStr,
    documented: normalizeDocumentedFlag(
      rawObj.documented ?? rawObj['Documented'],
      hasDoc
    ),
    attachment_id: attachmentId,
    attachment_filename: primaryAtt?.filename ?? legacyFilename,
    attachment_mime_type: primaryAtt?.mime_type ?? legacyMime,
    attachments,
    email_text: emailText,
    detected_vendor_hint: detectedVendorHint,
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
      lookups: normalizeAccountingLookups(raw),
    };
  } catch (err) {
    return {
      ok: false,
      lookups: { ...DEFAULT_ACCOUNTING_LOOKUPS },
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم',
    };
  }
}

function normalizeAccountingLookups(
  raw: Record<string, unknown>
): AccountingLookups {
  return {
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
  };
}

function extractApiDetailError(
  data: Record<string, unknown> | null | undefined
): string | undefined {
  if (!data) return undefined;
  const detail = data.detail;
  if (typeof detail === 'string' && detail.trim()) return detail.trim();
  if (Array.isArray(detail) && detail.length > 0) {
    const msgs = detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && 'msg' in item) {
          return String((item as { msg?: unknown }).msg || '');
        }
        return '';
      })
      .filter(Boolean);
    if (msgs.length > 0) return msgs.join(' — ');
  }
  if (typeof data.error === 'string' && data.error.trim()) {
    return data.error.trim();
  }
  if (typeof data.message === 'string' && data.message.trim()) {
    return data.message.trim();
  }
  return undefined;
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
          field_key: field,
          option_value: cleanVal,
        }),
        timeoutMs: 12000,
      }
    );
    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok) {
      return {
        ok: false,
        error:
          extractApiDetailError(parsed.data) ||
          parsed.error ||
          'تعذر إضافة الخيار الجديد إلى القائمة',
      };
    }

    const rawLookups = parsed.data?.lookups;
    let nextLookups: AccountingLookups;
    if (rawLookups && typeof rawLookups === 'object' && !Array.isArray(rawLookups)) {
      nextLookups = normalizeAccountingLookups(
        rawLookups as Record<string, unknown>
      );
    } else {
      const refreshed = await fetchAccountingLookups();
      nextLookups = refreshed.lookups;
    }

    if (!nextLookups[field].includes(cleanVal)) {
      nextLookups = {
        ...nextLookups,
        [field]: [...nextLookups[field], cleanVal],
      };
    }

    return { ok: true, lookups: nextLookups };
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
  const dateFromIso = normalizeDateIso(filters.date_from);
  const dateToIso = normalizeDateIso(filters.date_to);
  const hasClientDateRange = Boolean(dateFromIso || dateToIso);
  // Apply date_from / date_to accurately on primaryDate (date_of_invoice || payment_date || refund_date || entry_date)
  // rather than letting a server entry_date filter exclude entries whose invoice date falls in range.
  const serverFilters: AccountingFilterParams = {
    ...filters,
    date_from: undefined,
    date_to: undefined,
  };
  const qs = buildAccountingFilterQueryString(serverFilters);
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

    const normalizedAll = rawList
      .filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object')
      )
      .map(normalizeAccountingEntry);

    const filteredByDate = hasClientDateRange
      ? normalizedAll.filter((entry) => {
          const pDate = getEntryPrimaryDate(entry);
          if (!pDate) return false;
          if (dateFromIso && pDate < dateFromIso) return false;
          if (dateToIso && pDate > dateToIso) return false;
          return true;
        })
      : normalizedAll;

    const sortedEntries = sortAccountingEntriesByPrimaryDate(filteredByDate);

    const serverSummary =
      !hasClientDateRange &&
      parsed.data.summary &&
      typeof parsed.data.summary === 'object'
        ? (parsed.data.summary as Record<string, unknown>)
        : null;

    return {
      ok: true,
      entries: sortedEntries,
      summary: computeAccountingSummary(sortedEntries, serverSummary),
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

const FORBIDDEN_BILL_TO_VENDORS = [
  'spectrum labs',
  'genealab',
  'kareem tahoun',
  'hassan al amri',
  'hassan alamri',
  'juthori',
];

function isForbiddenBillToVendorName(val?: string | null): boolean {
  const lower = String(val || '').trim().toLowerCase();
  if (!lower) return false;
  return FORBIDDEN_BILL_TO_VENDORS.some((bad) => lower.includes(bad));
}

export interface GeminiVisionParseResult {
  ok: boolean;
  skipped?: boolean;
  draft?: Partial<AccountingEntryRecord>;
  detected_vendor_hint?: string | null;
  extracted_text_summary?: string;
  extraction_source?: AccountingExtractionSource;
  reconciliation?: AccountingReconciliationData | null;
  coded_attachments?: AccountingCodedAttachmentItem[];
  used_deep_vision?: boolean;
  error?: string;
}

function getBrowserGeminiApiKey(): string {
  try {
    const procEnv =
      typeof process !== 'undefined' && process && process.env
        ? process.env
        : undefined;
    const fromProcess = String(procEnv?.GEMINI_API_KEY || '').trim();
    if (fromProcess) return fromProcess;
  } catch {
    // ignore in strict browser environments
  }
  try {
    const metaEnv = (
      import.meta as unknown as { env?: Record<string, string | undefined> }
    )?.env;
    const fromVite = String(
      metaEnv?.VITE_GEMINI_API_KEY || metaEnv?.GEMINI_API_KEY || ''
    ).trim();
    if (fromVite) return fromVite;
  } catch {
    // ignore
  }
  return '';
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Calls the official German backend endpoint (`POST /api/v1/juthori/accounting/reparse-attachments`
 * with automatic fallback to `POST /api/v1/juthori/accounting/reparse-entry`) to re-extract
 * structured accounting fields from already-saved attachments + email text.
 */
export async function reparseAccountingEntry(payload: {
  attachment_ids: string[];
  email_text?: string;
  deep_ocr?: boolean;
}): Promise<AccountingParseIntakeResult> {
  const cleanIds = Array.from(
    new Set(
      (payload.attachment_ids || [])
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  );
  const cleanEmailText = String(payload.email_text || '').trim();
  const deepOcr = Boolean(payload.deep_ocr);

  if (cleanIds.length === 0 && !cleanEmailText) {
    return {
      ok: false,
      draft: {},
      extracted_preview: '',
      error: 'لا توجد مرفقات محفوظة أو نص بريد لإعادة استخراج البيانات.',
    };
  }

  const requestBody = JSON.stringify({
    attachment_ids: cleanIds,
    email_text: cleanEmailText,
    deep_ocr: deepOcr,
  });

  try {
    let resp = await fetchJuthoriWithTimeout(
      deepOcr
        ? JUTHORI_ACCOUNTING_REPARSE_ATTACHMENTS_URL
        : JUTHORI_ACCOUNTING_REPARSE_ENTRY_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: requestBody,
        timeoutMs: 60000,
      }
    );

    if (deepOcr && (resp.status === 404 || resp.status === 405)) {
      resp = await fetchJuthoriWithTimeout(
        JUTHORI_ACCOUNTING_REPARSE_ENTRY_URL,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: requestBody,
          timeoutMs: 60000,
        }
      );
    }

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data || parsed.data.ok === false) {
      return {
        ok: false,
        draft: {},
        extracted_preview: '',
        error:
          (parsed.data?.detail as string) ||
          (parsed.data?.error as string) ||
          parsed.error ||
          'تعذر إعادة قراءة المرفقات من خادم المحاسبة.',
      };
    }

    const rawDraft =
      (parsed.data.draft as Record<string, unknown> | undefined) ||
      (parsed.data.entry as Record<string, unknown> | undefined) ||
      parsed.data;

    const rawAttachments = Array.isArray(parsed.data.attachments)
      ? parsed.data.attachments
      : Array.isArray(rawDraft.attachments)
      ? rawDraft.attachments
      : [];

    const rawCodedAttachments: AccountingCodedAttachmentItem[] = Array.isArray(
      parsed.data.coded_attachments
    )
      ? (parsed.data.coded_attachments as AccountingCodedAttachmentItem[])
      : [];

    const normalizedDraft = normalizeAccountingEntry({
      ...rawDraft,
      attachments: rawAttachments,
    });

    const rawVendor = String(normalizedDraft.receiver_vendor || '').trim();
    const cleanVendor = isForbiddenBillToVendorName(rawVendor) ? '' : rawVendor;
    const rawHint = String(
      parsed.data.detected_vendor_hint ??
        normalizedDraft.detected_vendor_hint ??
        ''
    ).trim();
    const cleanHint = isForbiddenBillToVendorName(rawHint)
      ? null
      : rawHint || null;

    const finalDraft: AccountingEntryRecord = {
      ...normalizedDraft,
      receiver_vendor: cleanVendor,
      detected_vendor_hint: cleanHint,
      cost_center:
        (normalizedDraft.cost_center || '').trim() ||
        DEFAULT_ACCOUNTING_COST_CENTER,
      requested_by:
        (normalizedDraft.requested_by || '').trim() ||
        DEFAULT_ACCOUNTING_REQUESTED_BY,
      approved_by:
        (normalizedDraft.approved_by || '').trim() ||
        DEFAULT_ACCOUNTING_APPROVED_BY,
    };

    return {
      ok: true,
      draft: finalDraft,
      attachment_id:
        (parsed.data.attachment_id as string | null) ||
        finalDraft.attachment_id ||
        cleanIds[0] ||
        null,
      attachment_filename:
        (parsed.data.attachment_filename as string | null) ||
        finalDraft.attachment_filename ||
        null,
      attachments: finalDraft.attachments,
      coded_attachments: rawCodedAttachments,
      detected_vendor_hint: cleanHint,
      extracted_preview: String(
        parsed.data.extracted_preview ||
          parsed.data.extracted_text_summary ||
          ''
      ).trim(),
      extraction_source:
        parsed.data.extraction_source === 'gemini_fallback'
          ? 'gemini_fallback'
          : 'local_free',
    };
  } catch (err) {
    return {
      ok: false,
      draft: {},
      extracted_preview: '',
      error:
        err instanceof Error
          ? err.message
          : 'تعذر الاتصال بخادم المحاسبة لإعادة قراءة المرفق.',
    };
  }
}

/**
 * Calls Gemini 2.5 Flash directly via `@google/genai` in the browser ONLY when a Gemini API key
 * is configured in the runtime environment. Never calls any relative `/api/...` route (so external
 * static hosting like Hostinger never returns HTML 404).
 */
export async function extractAccountingViaGeminiVision(payload: {
  files: AccountingParseIntakeFileItem[];
  email_text?: string;
  is_already_paid?: boolean;
  lookups?: AccountingLookups;
}): Promise<GeminiVisionParseResult> {
  const apiKey = getBrowserGeminiApiKey();
  if (!apiKey) {
    return {
      ok: false,
      skipped: true,
    };
  }

  const supportedMimes = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]);

  const fileParts: Array<{ inlineData: { data: string; mimeType: string } }> =
    [];
  for (const item of (payload.files || []).slice(0, 4)) {
    let rawB64 = String(item.file_base64 || '').trim();
    let mime = String(item.mime_type || 'image/jpeg').trim().toLowerCase();
    if (rawB64.startsWith('data:')) {
      const commaIdx = rawB64.indexOf(',');
      const mMatch = rawB64.match(/^data:([^;]+);base64,/i);
      if (mMatch?.[1]) mime = mMatch[1].toLowerCase();
      rawB64 = commaIdx >= 0 ? rawB64.slice(commaIdx + 1) : rawB64;
    }
    if (mime === 'image/jpg') mime = 'image/jpeg';
    if (!rawB64 || !supportedMimes.has(mime)) continue;
    fileParts.push({
      inlineData: {
        data: rawB64.replace(/\s+/g, ''),
        mimeType: mime,
      },
    });
  }

  const emailText = String(payload.email_text || '').trim();
  if (fileParts.length === 0 && !emailText) {
    return {
      ok: false,
      error: 'لا توجد ملفات صور/PDF أو نص بريد إلكتروني للاستخراج البصري.',
    };
  }

  const activeLookups = payload.lookups || DEFAULT_ACCOUNTING_LOOKUPS;
  const entryTypes = (activeLookups.entry_type || []).filter(Boolean);
  const mainCategories = (activeLookups.main_category || []).filter(Boolean);
  const subCategories = (activeLookups.sub_category || []).filter(Boolean);
  const receiverVendors = (activeLookups.receiver_vendor || []).filter(Boolean);
  const currencies =
    (activeLookups.currency || []).filter(Boolean).length > 0
      ? activeLookups.currency
      : ['EUR', 'USD', 'GBP', 'SAR', 'AED', 'EGP'];

  const promptText = `You are a senior corporate financial accountant extracting structured invoice/receipt data from photographed paper documents, multi-column European hotel/travel invoices, PDFs, or confirmation emails.

Extract fields accurately and return ONLY valid JSON matching the schema.

CRITICAL EXTRACTION RULES:
1. EUROPEAN & INTERNATIONAL NUMBERS:
   - Parse European decimal commas accurately: e.g. "€762,10" or "762,10 EUR" -> 762.10 with currency "EUR"; "1.250,50 €" -> 1250.50.
   - Currency must be a 3-letter ISO code (prefer one of: ${currencies.join(', ')}). Detect € -> EUR, $ -> USD, £ -> GBP, ر.س/SAR -> SAR, د.إ/AED -> AED, EGP -> EGP.

2. PAID vs UNPAID SETTLEMENT LOGIC:
   - If the document shows ANY proof of full payment such as "BALANCE 0,00", "BALANCE €0,00", "Balance Due: 0.00", "Card payment", "VISA", "Mastercard", "AMEX", "Amount Paid", "PAID", "Receipt", "Total Paid" equaling the invoice total, OR if is_already_paid=${payload.is_already_paid ? 'true' : 'false'}:
     * Set settlement_mode = "PAID", paid = total invoice amount, unpaid = 0.
   - If the document shows an open unpaid balance due (no payment proof and balance > 0):
     * Set settlement_mode = "UNPAID", paid = 0, unpaid = total amount due.
   - If partial payment is explicitly shown:
     * Set settlement_mode = "PARTIAL", paid = paid amount, unpaid = remaining balance.

3. DATES (STRICT ISO YYYY-MM-DD):
   - Parse European DD/MM/YYYY or DD.MM.YYYY accurately (e.g. "19/07/2026" -> "2026-07-19").
   - date_of_invoice: invoice issue/document date in YYYY-MM-DD (or "" if absent).
   - payment_date: payment/card transaction date in YYYY-MM-DD. If PAID and no separate payment date appears, match date_of_invoice. If UNPAID, set "".

4. IDENTIFIERS & DESCRIPTION:
   - invoice_no: exact invoice/folio/document number.
   - transaction_id: payment reference / card auth / bank transfer / Stripe TX ID if present, else "".
   - description: concise professional English accounting summary "[Issuer/Vendor Brand] — [Main Service/Plan & Period]".

5. APPROVED LOOKUP LISTS (PREFER EXACT VALUES FROM THESE LISTS):
   - entry_type options: ${JSON.stringify(entryTypes)}
   - main_category options: ${JSON.stringify(mainCategories)}
   - sub_category options: ${JSON.stringify(subCategories)}
   - receiver_vendor options: ${JSON.stringify(receiverVendors)}

6. STRICT ZERO-GUESSING & BILL-TO EXCLUSION RULE:
   - NEVER extract our own company, client, guest, or Bill-To recipient (e.g., "Spectrum Labs", "GeneaLab", "Kareem Tahoun", "Hassan Al Amri", "Juthori") as vendor/issuer!
   - detected_vendor_hint: actual issuing merchant/hotel/supplier name from letterhead/logo/footer.
   - receiver_vendor: set to the matched entry in receiver_vendor options (case-insensitive) OR the clean explicit vendor brand name if clearly visible on the invoice header.
   - ALWAYS return cost_center = "", requested_by = "", approved_by = "". Never guess them.

${emailText ? `Additional confirmation email / notes text provided by user:\n"""\n${emailText.slice(0, 6000)}\n"""` : ''}`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [...fileParts, { text: promptText }],
        },
      ],
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            settlement_mode: { type: Type.STRING },
            paid: { type: Type.NUMBER },
            unpaid: { type: Type.NUMBER },
            currency: { type: Type.STRING },
            date_of_invoice: { type: Type.STRING },
            payment_date: { type: Type.STRING },
            invoice_no: { type: Type.STRING },
            transaction_id: { type: Type.STRING },
            description: { type: Type.STRING },
            entry_type: { type: Type.STRING },
            main_category: { type: Type.STRING },
            sub_category: { type: Type.STRING },
            receiver_vendor: { type: Type.STRING },
            detected_vendor_hint: { type: Type.STRING },
            cost_center: { type: Type.STRING },
            requested_by: { type: Type.STRING },
            approved_by: { type: Type.STRING },
            extracted_text_summary: { type: Type.STRING },
          },
          required: [
            'settlement_mode',
            'paid',
            'unpaid',
            'currency',
            'date_of_invoice',
            'payment_date',
            'invoice_no',
            'transaction_id',
            'description',
            'detected_vendor_hint',
          ],
        },
      },
    });

    const rawText = String(response.text || '').trim();
    if (!rawText) {
      return {
        ok: false,
        error: 'استجابة فارغة من محرك الرؤية البصرية.',
      };
    }

    const cleanedJson = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const rawDraft = JSON.parse(cleanedJson) as Record<string, unknown>;

    const normalized = normalizeAccountingEntry({
      ...rawDraft,
      cost_center: '',
      requested_by: '',
      approved_by: '',
    });

    const cleanHint = isForbiddenBillToVendorName(normalized.detected_vendor_hint)
      ? null
      : normalized.detected_vendor_hint || null;
    const cleanVendor = isForbiddenBillToVendorName(normalized.receiver_vendor)
      ? ''
      : normalized.receiver_vendor;

    return {
      ok: true,
      draft: {
        ...normalized,
        receiver_vendor: cleanVendor,
        detected_vendor_hint: cleanHint,
        cost_center: '',
        requested_by: '',
        approved_by: '',
      },
      detected_vendor_hint: cleanHint,
      extracted_text_summary: String(
        rawDraft.extracted_text_summary || ''
      ).trim(),
      extraction_source: 'gemini_fallback',
      used_deep_vision: true,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'تعذر الاتصال بمحرك الرؤية البصرية الذكية.',
    };
  }
}

/**
 * Re-extracts accounting fields for an attachment in MODAL 1:
 * - Always calls the official German backend first (`reparse-entry` for saved attachments or
 *   `parse-intake` for unsaved local files). Zero relative `/api/...` calls!
 * - In `deep` mode, if a browser Gemini API key is configured, additionally fetches the attachment
 *   bytes from the German server (or uses `local_data_url`), converts ArrayBuffer -> base64, and
 *   runs Gemini 2.5 Flash directly via `@google/genai` to refine/audit the fields.
 * - If no Gemini API key exists (e.g., on Hostinger), seamlessly returns the German server result
 *   without throwing any 404 or error!
 */
export async function extractAccountingFromAttachment(
  att: AccountingAttachmentItem,
  options?: {
    lookups?: AccountingLookups;
    email_text?: string;
    is_already_paid?: boolean;
    allAttachmentIds?: string[];
    mode?: 'reparse' | 'deep';
  }
): Promise<GeminiVisionParseResult> {
  const mode = options?.mode || 'deep';
  const emailText = String(options?.email_text || '').trim();

  // Collect all saved attachment IDs (guaranteeing active attachment ID is included if saved)
  const savedIds = Array.from(
    new Set(
      [
        ...(options?.allAttachmentIds || []),
        att.attachment_id ? String(att.attachment_id).trim() : '',
      ]
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  );

  // Extract local base64 if present in memory (unsaved / newly attached file)
  let localMime = String(att.mime_type || 'image/jpeg').trim() || 'image/jpeg';
  let localBase64 = '';
  if (att.local_data_url && att.local_data_url.startsWith('data:')) {
    const commaIdx = att.local_data_url.indexOf(',');
    const mMatch = att.local_data_url.match(/^data:([^;]+);base64,/i);
    if (mMatch?.[1]) localMime = mMatch[1];
    localBase64 =
      commaIdx >= 0
        ? att.local_data_url.slice(commaIdx + 1)
        : att.local_data_url;
  }

  // STEP 1: Call the German server directly (`reparse-attachments` / `reparse-entry` for saved IDs, or `parse-intake` with deep_ocr for local-only files)
  let serverResult: AccountingParseIntakeResult | null = null;
  if (savedIds.length > 0) {
    serverResult = await reparseAccountingEntry({
      attachment_ids: savedIds,
      email_text: emailText,
      deep_ocr: mode === 'deep',
    });
  } else if (localBase64 || emailText) {
    serverResult = await parseAccountingIntake({
      files: localBase64
        ? [
            {
              filename: ensureValidAccountingFilename(att.filename, localMime),
              mime_type: localMime,
              file_base64: localBase64,
              doc_role: att.doc_role || 'AUTO',
            },
          ]
        : [],
      email_text: emailText,
      is_already_paid: options?.is_already_paid,
      deep_ocr: mode === 'deep',
      lookups: options?.lookups,
    });
  }

  // If mode is 'reparse', return the German server result directly
  if (mode === 'reparse') {
    if (serverResult?.ok && serverResult.draft) {
      return {
        ok: true,
        draft: serverResult.draft,
        detected_vendor_hint: serverResult.detected_vendor_hint || null,
        extracted_text_summary: serverResult.extracted_preview || '',
        extraction_source: serverResult.extraction_source || 'local_free',
        reconciliation: serverResult.reconciliation || null,
        coded_attachments: serverResult.coded_attachments || [],
        used_deep_vision: false,
      };
    }
    return {
      ok: false,
      error:
        serverResult?.error ||
        'تعذر استخراج البيانات من هذا المرفق عبر خادم المحاسبة.',
    };
  }

  // STEP 2 (Deep Mode): Check if a browser Gemini API key is configured.
  // If NOT configured (e.g., on Hostinger static deployment), smoothly rely on the German server result!
  const apiKey = getBrowserGeminiApiKey();
  if (!apiKey) {
    if (serverResult?.ok && serverResult.draft) {
      return {
        ok: true,
        draft: serverResult.draft,
        detected_vendor_hint: serverResult.detected_vendor_hint || null,
        extracted_text_summary: serverResult.extracted_preview || '',
        extraction_source: serverResult.extraction_source || 'local_free',
        reconciliation: serverResult.reconciliation || null,
        coded_attachments: serverResult.coded_attachments || [],
        used_deep_vision: false,
      };
    }
    return {
      ok: false,
      error:
        serverResult?.error ||
        'تعذر إعادة قراءة هذا المرفق من خادم المحاسبة.',
    };
  }

  // Gemini key is available: obtain attachment bytes (local memory or direct German server attachment URL)
  let visionMime = localMime;
  let visionBase64 = localBase64;
  if (!visionBase64 && att.attachment_id) {
    try {
      const resp = await fetchJuthoriWithTimeout(
        buildAccountingAttachmentUrl(att.attachment_id),
        { method: 'GET', timeoutMs: 30000 }
      );
      if (resp.ok) {
        const contentType = resp.headers.get('content-type');
        if (contentType && !contentType.includes('text/html')) {
          visionMime = contentType.split(';')[0].trim() || visionMime;
        }
        const buffer = await resp.arrayBuffer();
        if (buffer.byteLength > 0) {
          visionBase64 = arrayBufferToBase64(buffer);
        }
      }
    } catch {
      // Fall back smoothly to serverResult below if attachment fetch fails
    }
  }

  if (visionBase64) {
    const filename = ensureValidAccountingFilename(att.filename, visionMime);
    const visionRes = await extractAccountingViaGeminiVision({
      files: [
        {
          filename,
          mime_type: visionMime,
          file_base64: visionBase64,
          doc_role: att.doc_role || 'AUTO',
        },
      ],
      email_text: emailText,
      is_already_paid: options?.is_already_paid,
      lookups: options?.lookups,
    });

    if (visionRes.ok && visionRes.draft) {
      const mergedDraft =
        serverResult?.ok && serverResult.draft
          ? mergeServerAndVisionDraft(
              normalizeAccountingEntry(
                serverResult.draft as Record<string, unknown>
              ),
              visionRes.draft,
              Boolean(options?.is_already_paid)
            )
          : visionRes.draft;
      return {
        ok: true,
        draft: mergedDraft,
        detected_vendor_hint:
          visionRes.detected_vendor_hint ||
          serverResult?.detected_vendor_hint ||
          null,
        extracted_text_summary:
          visionRes.extracted_text_summary ||
          serverResult?.extracted_preview ||
          '',
        extraction_source: 'gemini_fallback',
        reconciliation: serverResult?.reconciliation || null,
        coded_attachments: serverResult?.coded_attachments || [],
        used_deep_vision: true,
      };
    }
  }

  // Graceful fallback to German server result if Gemini vision didn't return a draft
  if (serverResult?.ok && serverResult.draft) {
    return {
      ok: true,
      draft: serverResult.draft,
      detected_vendor_hint: serverResult.detected_vendor_hint || null,
      extracted_text_summary: serverResult.extracted_preview || '',
      extraction_source: serverResult.extraction_source || 'local_free',
      reconciliation: serverResult.reconciliation || null,
      coded_attachments: serverResult.coded_attachments || [],
      used_deep_vision: false,
    };
  }

  return {
    ok: false,
    error:
      serverResult?.error || 'تعذر إتمام القراءة الذكية العميقة لهذا المرفق.',
  };
}

function mergeServerAndVisionDraft(
  serverDraft: AccountingEntryRecord,
  visionDraft: Partial<AccountingEntryRecord> | undefined,
  isAlreadyPaid: boolean
): AccountingEntryRecord {
  if (!visionDraft) {
    return {
      ...serverDraft,
      cost_center:
        (serverDraft.cost_center || '').trim() ||
        DEFAULT_ACCOUNTING_COST_CENTER,
      requested_by:
        (serverDraft.requested_by || '').trim() ||
        DEFAULT_ACCOUNTING_REQUESTED_BY,
      approved_by:
        (serverDraft.approved_by || '').trim() ||
        DEFAULT_ACCOUNTING_APPROVED_BY,
      receiver_vendor: isForbiddenBillToVendorName(serverDraft.receiver_vendor)
        ? ''
        : serverDraft.receiver_vendor,
      detected_vendor_hint: isForbiddenBillToVendorName(
        serverDraft.detected_vendor_hint
      )
        ? null
        : serverDraft.detected_vendor_hint,
    };
  }

  const visionPaid = Number(visionDraft.paid || 0);
  const visionUnpaid = Number(visionDraft.unpaid || 0);
  const visionTotal = visionPaid + visionUnpaid;
  const serverTotal =
    Number(serverDraft.paid || 0) + Number(serverDraft.unpaid || 0);

  let paid = serverDraft.paid;
  let unpaid = serverDraft.unpaid;
  let currency = serverDraft.currency || 'EUR';

  if (visionTotal > 0) {
    paid = visionPaid;
    unpaid = visionUnpaid;
    if (visionDraft.currency) currency = visionDraft.currency;
  } else if (serverTotal === 0 && visionDraft.currency) {
    currency = visionDraft.currency;
  }

  if (isAlreadyPaid) {
    const total = Number((paid + unpaid).toFixed(2));
    paid = total;
    unpaid = 0;
  }

  const dateOfInvoice =
    serverDraft.date_of_invoice || visionDraft.date_of_invoice || '';
  let paymentDate =
    visionDraft.payment_date || serverDraft.payment_date || '';
  if (paid > 0 && unpaid === 0 && !paymentDate && dateOfInvoice) {
    paymentDate = dateOfInvoice;
  } else if (paid === 0 && unpaid > 0) {
    paymentDate = '';
  }

  const invoiceNo = visionDraft.invoice_no || serverDraft.invoice_no || '';
  const transactionId =
    visionDraft.transaction_id || serverDraft.transaction_id || '';
  const description =
    visionDraft.description && visionDraft.description.trim().length >= 4
      ? visionDraft.description.trim()
      : serverDraft.description || '';

  const entryType = visionDraft.entry_type || serverDraft.entry_type || '';
  const mainCategory =
    visionDraft.main_category || serverDraft.main_category || '';
  const subCategory =
    visionDraft.sub_category || serverDraft.sub_category || '';

  const rawHint =
    visionDraft.detected_vendor_hint || serverDraft.detected_vendor_hint || '';
  const detectedVendorHint = isForbiddenBillToVendorName(rawHint)
    ? null
    : rawHint.trim() || null;

  const rawVendor =
    visionDraft.receiver_vendor || serverDraft.receiver_vendor || '';
  const receiverVendor = isForbiddenBillToVendorName(rawVendor)
    ? ''
    : rawVendor.trim();

  return {
    ...serverDraft,
    paid,
    unpaid,
    currency,
    date_of_invoice: dateOfInvoice,
    payment_date: paymentDate,
    invoice_no: invoiceNo,
    transaction_id: transactionId,
    description,
    entry_type: entryType,
    main_category: mainCategory,
    sub_category: subCategory,
    receiver_vendor: receiverVendor,
    detected_vendor_hint: detectedVendorHint,
    // Default ownership fields for new entries (preserving explicit server values if provided)
    cost_center:
      (serverDraft.cost_center || '').trim() || DEFAULT_ACCOUNTING_COST_CENTER,
    requested_by:
      (serverDraft.requested_by || '').trim() ||
      DEFAULT_ACCOUNTING_REQUESTED_BY,
    approved_by:
      (serverDraft.approved_by || '').trim() || DEFAULT_ACCOUNTING_APPROVED_BY,
  };
}

export async function parseAccountingIntake(
  payload: AccountingParseIntakePayload
): Promise<AccountingParseIntakeResult> {
  try {
    const rawFiles: AccountingParseIntakeFileItem[] =
      Array.isArray(payload.files) && payload.files.length > 0
        ? payload.files
        : payload.file_base64
        ? [
            {
              filename: payload.filename || '',
              mime_type: payload.mime_type || 'image/jpeg',
              file_base64: payload.file_base64,
              doc_role: 'AUTO',
            },
          ]
        : [];

    // Always guarantee clean filenames with extensions and valid MIME types
    const normalizedFiles: AccountingParseIntakeFileItem[] = rawFiles.map(
      (f) => {
        const cleanMime = String(f.mime_type || 'image/jpeg').trim() || 'image/jpeg';
        return {
          ...f,
          mime_type: cleanMime,
          filename: ensureValidAccountingFilename(
            f.filename,
            cleanMime,
            cleanMime.includes('pdf') ? 'invoice' : 'camera_scan'
          ),
        };
      }
    );

    const firstFile = normalizedFiles[0];
    const hasVisualFiles = normalizedFiles.some((f) => {
      const m = f.mime_type.toLowerCase();
      return (
        m.startsWith('image/') ||
        m === 'application/pdf' ||
        /\.(jpe?g|png|webp|pdf)$/i.test(f.filename)
      );
    });

    // STEP 1 (STRICT COST GOVERNANCE): Call ONLY the free local German server OCR first ($0 API cost).
    // Never run Gemini in parallel!
    let parsed: {
      ok: boolean;
      status: number;
      data: Record<string, unknown> | null;
      error?: string;
    };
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
            files: normalizedFiles,
            filename: firstFile?.filename || payload.filename || '',
            mime_type: firstFile?.mime_type || payload.mime_type || '',
            file_base64: firstFile?.file_base64 || payload.file_base64 || '',
            email_text: payload.email_text || '',
            is_already_paid: Boolean(payload.is_already_paid),
            deep_ocr: Boolean(payload.deep_ocr),
          }),
          timeoutMs: 60000,
        }
      );
      parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    } catch (serverErr) {
      parsed = {
        ok: false,
        status: 0,
        data: null,
        error:
          serverErr instanceof Error
            ? serverErr.message
            : 'تعذر الاتصال بخادم المحاسبة',
      };
    }

    // If local server completely failed/unreachable and we have visual attachments, try Gemini Vision Fallback
    if (!parsed.ok || !parsed.data) {
      if (hasVisualFiles) {
        const visionFallback = await extractAccountingViaGeminiVision({
          files: normalizedFiles,
          email_text: payload.email_text || '',
          is_already_paid: Boolean(payload.is_already_paid),
          lookups: payload.lookups,
        });
        if (visionFallback.ok && visionFallback.draft) {
          const salvaged = mergeServerAndVisionDraft(
            createBlankAccountingEntry(),
            visionFallback.draft,
            Boolean(payload.is_already_paid)
          );
          return {
            ok: true,
            draft: {
              ...salvaged,
              documented:
                normalizedFiles.length > 0 || payload.email_text?.trim()
                  ? 'Yes'
                  : 'No',
            },
            extracted_preview:
              visionFallback.extracted_text_summary || payload.email_text || '',
            extraction_source: 'gemini_fallback',
            detected_vendor_hint:
              visionFallback.detected_vendor_hint || salvaged.detected_vendor_hint,
            warnings: [
              'تم الاستخراج عبر المحرك البصري الاحتياطي (Fallback)؛ يرجى التحقق من حفظ المرفق عند الحفظ.',
            ],
          };
        }
      }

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

    const rawAttachments = Array.isArray(parsed.data.attachments)
      ? parsed.data.attachments
      : Array.isArray(rawDraft.attachments)
      ? rawDraft.attachments
      : [];

    const detectedVendorHint =
      (rawDraft.detected_vendor_hint as string | undefined) ||
      (parsed.data.detected_vendor_hint as string | undefined) ||
      null;

    const serverNormalizedDraft = normalizeAccountingEntry({
      ...rawDraft,
      attachments: rawAttachments,
      attachment_id: attachmentId ?? rawDraft.attachment_id,
      attachment_filename:
        parsed.data.attachment_filename ??
        rawDraft.attachment_filename ??
        firstFile?.filename ??
        payload.filename ??
        null,
      attachment_mime_type:
        parsed.data.attachment_mime_type ??
        rawDraft.attachment_mime_type ??
        firstFile?.mime_type ??
        payload.mime_type ??
        null,
      email_text:
        rawDraft.email_text ??
        parsed.data.email_text ??
        (payload.email_text?.trim() ? payload.email_text : null),
      detected_vendor_hint: detectedVendorHint,
      documented:
        rawDraft.documented ??
        (rawAttachments.length > 0 ||
        attachmentId ||
        normalizedFiles.length > 0 ||
        payload.email_text?.trim()
          ? 'Yes'
          : 'No'),
    });

    // STEP 2 (STRICT FALLBACK GATE):
    // If local free OCR extracted an amount (paid > 0 || unpaid > 0) OR invoice_no / transaction_id,
    // accept the free local server result immediately and DO NOT call Gemini API ($0 Cost).
    const localExtractedAmount =
      Number(serverNormalizedDraft.paid || 0) > 0 ||
      Number(serverNormalizedDraft.unpaid || 0) > 0;
    const localExtractedRef =
      Boolean(String(serverNormalizedDraft.invoice_no || '').trim()) ||
      Boolean(String(serverNormalizedDraft.transaction_id || '').trim());
    const localSucceeded = localExtractedAmount || localExtractedRef;

    let visionRes: GeminiVisionParseResult | null = null;
    let extractionSource: AccountingExtractionSource = 'local_free';

    if (!localSucceeded && hasVisualFiles) {
      // ONLY invoke Gemini Vision Fallback when local OCR completely failed to extract amount & invoice/TX ref
      visionRes = await extractAccountingViaGeminiVision({
        files: normalizedFiles,
        email_text: payload.email_text || '',
        is_already_paid: Boolean(payload.is_already_paid),
        lookups: payload.lookups,
      });
      if (visionRes.ok && visionRes.draft) {
        extractionSource = 'gemini_fallback';
      }
    }

    const hasPaymentProofFile =
      normalizedFiles.some(
        (f) => f.doc_role === 'RECEIPT' || f.doc_role === 'BANK_SLIP'
      ) ||
      serverNormalizedDraft.attachments.some(
        (a) => a.doc_role === 'RECEIPT' || a.doc_role === 'BANK_SLIP'
      );

    const mergedDraft = mergeServerAndVisionDraft(
      serverNormalizedDraft,
      visionRes?.ok ? visionRes.draft : undefined,
      Boolean(payload.is_already_paid) || hasPaymentProofFile
    );

    const extractedPreview = String(
      parsed.data.extracted_preview ??
        parsed.data.preview_text ??
        parsed.data.raw_text ??
        visionRes?.extracted_text_summary ??
        payload.email_text ??
        ''
    );

    // Normalize Reconciliation & Duplicate Guard payload
    const rawRec =
      (parsed.data.reconciliation as Record<string, unknown> | undefined) ||
      (rawDraft.reconciliation as Record<string, unknown> | undefined) ||
      null;

    const openUnpaidMatches: AccountingReconciliationMatch[] = [];
    if (rawRec && Array.isArray(rawRec.open_unpaid_matches)) {
      for (const item of rawRec.open_unpaid_matches) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const nested =
          obj.entry && typeof obj.entry === 'object'
            ? (obj.entry as Record<string, unknown>)
            : obj;
        const matchId = String(
          obj.entry_id ?? obj.id ?? nested.entry_id ?? nested.id ?? ''
        ).trim();
        if (!matchId) continue;
        openUnpaidMatches.push({
          entry_id: matchId,
          description: String(
            obj.description ?? nested.description ?? ''
          ).trim(),
          unpaid: parseNumericAmount(obj.unpaid ?? nested.unpaid),
          paid: parseNumericAmount(obj.paid ?? nested.paid),
          currency: String(
            obj.currency ?? nested.currency ?? 'EUR'
          )
            .trim()
            .toUpperCase(),
          invoice_no: String(
            obj.invoice_no ?? nested.invoice_no ?? ''
          ).trim(),
          receiver_vendor: String(
            obj.receiver_vendor ?? nested.receiver_vendor ?? ''
          ).trim(),
          date_of_invoice: normalizeDateIso(
            obj.date_of_invoice ?? nested.date_of_invoice ?? ''
          ),
          payment_date: normalizeDateIso(
            obj.payment_date ?? nested.payment_date ?? ''
          ),
          reason: obj.reason ? String(obj.reason).trim() : undefined,
          score: typeof obj.score === 'number' ? obj.score : undefined,
        });
      }
    }

    const exactDuplicates: AccountingReconciliationDuplicate[] = [];
    if (rawRec && Array.isArray(rawRec.exact_duplicates)) {
      for (const item of rawRec.exact_duplicates) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const nested =
          obj.entry && typeof obj.entry === 'object'
            ? (obj.entry as Record<string, unknown>)
            : obj;
        exactDuplicates.push({
          reason:
            String(obj.reason ?? 'تطابق بيانات مع قيد سابق').trim() ||
            'تطابق بيانات مع قيد سابق',
          entry: {
            entry_id: String(
              nested.entry_id ?? nested.id ?? obj.entry_id ?? ''
            ).trim(),
            description: String(nested.description ?? '').trim() || undefined,
            invoice_no: String(nested.invoice_no ?? '').trim() || undefined,
            payment_date: normalizeDateIso(nested.payment_date ?? ''),
            date_of_invoice: normalizeDateIso(nested.date_of_invoice ?? ''),
            paid: parseNumericAmount(nested.paid),
            unpaid: parseNumericAmount(nested.unpaid),
            currency: String(nested.currency ?? '').trim().toUpperCase() || undefined,
            receiver_vendor:
              String(nested.receiver_vendor ?? '').trim() || undefined,
          },
        });
      }
    }

    const reconciliation: AccountingReconciliationData = {
      open_unpaid_matches: openUnpaidMatches,
      exact_duplicates: exactDuplicates,
    };

    const finalVendorHint =
      mergedDraft.detected_vendor_hint ||
      (detectedVendorHint && !isForbiddenBillToVendorName(detectedVendorHint)
        ? String(detectedVendorHint).trim()
        : null);

    return {
      ok: true,
      draft: mergedDraft,
      extracted_preview: extractedPreview,
      extraction_source: extractionSource,
      attachment_id: mergedDraft.attachment_id,
      attachment_filename: mergedDraft.attachment_filename,
      attachment_mime_type: mergedDraft.attachment_mime_type,
      attachments: mergedDraft.attachments,
      detected_vendor_hint: finalVendorHint,
      reconciliation,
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

/**
 * Settles an existing Unpaid entry in-place (`One Economic Event = One Row + Document Folder`),
 * optionally running server-side OCR on an attached payment receipt / confirmation email
 * to extract Transaction ID and Payment date without altering invoice date or metadata.
 */
export async function settleAccountingEntryWithProof(
  payload: SettleWithProofPayload,
  actor?: { name?: string; email?: string; role?: string }
): Promise<{
  ok: boolean;
  entry?: AccountingEntryRecord;
  extracted_payment_date?: string;
  extracted_transaction_id?: string;
  error?: string;
}> {
  const cleanEntryId = String(payload.entry_id || '').trim();
  if (!cleanEntryId) {
    return { ok: false, error: 'معرّف القيد المفتوح غير صالح.' };
  }

  try {
    const bodyPayload: Record<string, unknown> = {
      entry_id: cleanEntryId,
      transaction_id: payload.transaction_id || '',
      payment_date: payload.payment_date || '',
      email_text: payload.email_text || '',
      actor_name: actor?.name || '',
      actor_email: actor?.email || '',
      actor_role: actor?.role || '',
    };

    if (Array.isArray(payload.ready_attachments) && payload.ready_attachments.length > 0) {
      bodyPayload.ready_attachments = payload.ready_attachments;
    }

    if (Array.isArray(payload.files) && payload.files.length > 0) {
      bodyPayload.files = payload.files;
      bodyPayload.filename = payload.files[0].filename;
      bodyPayload.mime_type = payload.files[0].mime_type;
      bodyPayload.file_base64 = payload.files[0].file_base64;
      bodyPayload.doc_role = payload.files[0].doc_role;
    } else if (payload.file_base64) {
      bodyPayload.filename = payload.filename || 'receipt.pdf';
      bodyPayload.mime_type = payload.mime_type || 'application/pdf';
      bodyPayload.file_base64 = payload.file_base64;
      bodyPayload.doc_role = payload.doc_role || 'RECEIPT';
      bodyPayload.files = [
        {
          filename: bodyPayload.filename,
          mime_type: bodyPayload.mime_type,
          file_base64: payload.file_base64,
          doc_role: bodyPayload.doc_role,
        },
      ];
    }

    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_ACCOUNTING_SETTLE_WITH_PROOF_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(bodyPayload),
        timeoutMs: 60000,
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
          'تعذر إتمام تسديد القيد وإلحاق الإيصال في الخادم',
      };
    }

    const savedRaw =
      (parsed.data.entry as Record<string, unknown> | undefined) ||
      (parsed.data.item as Record<string, unknown> | undefined) ||
      null;

    const savedEntry = savedRaw ? normalizeAccountingEntry(savedRaw) : undefined;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(ACCOUNTING_SYNC_EVENT));
    }

    return {
      ok: true,
      entry: savedEntry,
      extracted_payment_date: savedEntry?.payment_date || undefined,
      extracted_transaction_id: savedEntry?.transaction_id || undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'انتهت مهلة الاتصال بالخادم أثناء تسديد القيد',
    };
  }
}

export async function uploadAccountingAttachment(payload: {
  filename: string;
  mime_type: string;
  file_base64: string;
  doc_role: AccountingDocRole;
  entry_id?: string;
}): Promise<{
  ok: boolean;
  attachment?: AccountingAttachmentItem;
  error?: string;
}> {
  try {
    const safeMime = String(payload.mime_type || 'image/jpeg').trim() || 'image/jpeg';
    const safeFilename = ensureValidAccountingFilename(
      payload.filename,
      safeMime,
      safeMime.includes('pdf') ? 'invoice' : 'camera_scan'
    );

    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_ACCOUNTING_UPLOAD_ATTACHMENT_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          filename: safeFilename,
          mime_type: safeMime,
          file_base64: payload.file_base64,
          doc_role: payload.doc_role === 'AUTO' ? 'INVOICE' : payload.doc_role,
          entry_id: payload.entry_id || undefined,
        }),
        timeoutMs: 30000,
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
          'تعذر رفع المستند المكمل إلى الخادم',
      };
    }

    const rawAtt =
      (parsed.data.attachment as Record<string, unknown> | undefined) ||
      parsed.data;

    const attachmentId = String(
      rawAtt.attachment_id ?? rawAtt.id ?? parsed.data.attachment_id ?? ''
    ).trim();

    if (!attachmentId) {
      return {
        ok: false,
        error: 'لم يُرجع الخادم معرّف المرفق بعد الرفع.',
      };
    }

    return {
      ok: true,
      attachment: {
        attachment_id: attachmentId,
        filename: String(rawAtt.filename ?? payload.filename).trim(),
        mime_type: String(rawAtt.mime_type ?? payload.mime_type).trim(),
        doc_role: normalizeDocRole(rawAtt.doc_role ?? payload.doc_role),
        uploaded_at: rawAtt.uploaded_at
          ? String(rawAtt.uploaded_at)
          : new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم أثناء رفع المستند',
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
    const cleanAttachments = (entry.attachments || []).map((a) => ({
      attachment_id: a.attachment_id,
      filename: a.filename,
      mime_type: a.mime_type,
      doc_role: a.doc_role,
      uploaded_at: a.uploaded_at || null,
    }));
    const primaryAtt = cleanAttachments[0] || null;

    const resolvedSettlementMode: AccountingSettlementMode =
      entry.settlement_mode === 'REFUNDED' || Number(entry.refunded_amount || 0) > 0
        ? 'REFUNDED'
        : entry.settlement_mode ||
          (Number(entry.paid || 0) > 0 && Number(entry.unpaid || 0) > 0
            ? 'PARTIAL'
            : Number(entry.unpaid || 0) > 0 && Number(entry.paid || 0) === 0
            ? 'UNPAID'
            : 'PAID');

    const cleanInvoiceDate = normalizeDateIso(entry.date_of_invoice || '');
    const cleanRefundDate =
      resolvedSettlementMode === 'REFUNDED'
        ? normalizeDateIso(entry.refund_date || entry.payment_date || '')
        : '';
    const cleanPaymentDate =
      resolvedSettlementMode === 'REFUNDED'
        ? cleanRefundDate
        : resolvedSettlementMode === 'UNPAID'
        ? ''
        : normalizeDateIso(entry.payment_date || '');
    const cleanEntryDate =
      cleanInvoiceDate ||
      normalizeDateIso(entry.entry_date || '') ||
      cleanPaymentDate;

    const bodyPayload: Record<string, unknown> = {
      id: entry.id || undefined,
      entry_id: entry.id || entry.entry_id || undefined,
      payment_date: cleanPaymentDate,
      transaction_id: entry.transaction_id || '',
      cost_center: entry.cost_center || '',
      entry_type: entry.entry_type || '',
      main_category: entry.main_category || '',
      sub_category: entry.sub_category || '',
      description: entry.description || '',
      invoice_no: entry.invoice_no || '',
      receiver_vendor: entry.receiver_vendor || '',
      paid: Number(entry.paid || 0),
      unpaid:
        resolvedSettlementMode === 'REFUNDED' ? 0 : Number(entry.unpaid || 0),
      settlement_mode: resolvedSettlementMode,
      refunded_amount:
        resolvedSettlementMode === 'REFUNDED'
          ? Number(entry.refunded_amount || 0)
          : 0,
      refund_date: cleanRefundDate,
      date_of_invoice: cleanInvoiceDate,
      entry_date: cleanEntryDate,
      currency: (entry.currency || 'EUR').toUpperCase(),
      requested_by: entry.requested_by || '',
      approved_by: entry.approved_by || '',
      notes: entry.notes || '',
      documented:
        cleanAttachments.length > 0 || Boolean(entry.email_text?.trim())
          ? 'Yes'
          : 'No',
      attachments: cleanAttachments,
      attachment_id: primaryAtt?.attachment_id ?? entry.attachment_id ?? null,
      attachment_filename:
        primaryAtt?.filename ?? entry.attachment_filename ?? null,
      attachment_mime_type:
        primaryAtt?.mime_type ?? entry.attachment_mime_type ?? null,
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

    const normalizedSaved = normalizeAccountingEntry({
      ...bodyPayload,
      ...savedRaw,
    });
    const savedEntry: AccountingEntryRecord = {
      ...normalizedSaved,
      date_of_invoice: cleanInvoiceDate || normalizedSaved.date_of_invoice,
      entry_date: cleanEntryDate || normalizedSaved.entry_date,
      payment_date:
        resolvedSettlementMode === 'REFUNDED'
          ? cleanRefundDate || normalizedSaved.payment_date
          : resolvedSettlementMode === 'UNPAID'
          ? ''
          : cleanPaymentDate || normalizedSaved.payment_date,
      refund_date:
        resolvedSettlementMode === 'REFUNDED'
          ? cleanRefundDate || normalizedSaved.refund_date
          : '',
    };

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

// ============================================================================
// MOBILE QR INSTANT SCAN HANDOFF (DESKTOP <-> PHONE CAMERA)
// ============================================================================

export interface MobileScanReceivedFile {
  filename: string;
  mime_type: string;
  base64: string;
  dataUrl: string;
  size: number;
  doc_role: AccountingDocRole;
}

export interface MobileScanCreateResult {
  ok: boolean;
  token?: string;
  capture_url?: string;
  expires_in_seconds?: number;
  error?: string;
}

export interface MobileScanStatusResult {
  ok: boolean;
  status: 'waiting' | 'completed' | 'expired' | 'error';
  files: MobileScanReceivedFile[];
  error?: string;
}

export function buildMobileScanCaptureUrl(token: string): string {
  return `${JUTHORI_ACCOUNTING_MOBILE_SCAN_BASE_URL}/${encodeURIComponent(
    token
  )}/capture`;
}

function estimateBase64ByteLength(b64: string): number {
  const clean = b64.replace(/\s+/g, '');
  if (!clean) return 0;
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

function normalizeMobileScanFileItem(
  raw: unknown,
  idx: number,
  fallbackRole: AccountingDocRole = 'AUTO'
): MobileScanReceivedFile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  let rawBase64 = String(
    obj.file_base64 ?? obj.base64 ?? obj.data ?? obj.content_base64 ?? ''
  ).trim();
  const rawDataUrl = String(obj.data_url ?? obj.dataUrl ?? '').trim();

  let mime = String(
    obj.mime_type ?? obj.content_type ?? obj.type ?? 'image/jpeg'
  ).trim();

  if (!rawBase64 && rawDataUrl) {
    const commaIdx = rawDataUrl.indexOf(',');
    rawBase64 = commaIdx >= 0 ? rawDataUrl.slice(commaIdx + 1) : rawDataUrl;
    const mMatch = rawDataUrl.match(/^data:([^;]+);base64,/i);
    if (mMatch?.[1]) mime = mMatch[1];
  } else if (rawBase64.startsWith('data:')) {
    const commaIdx = rawBase64.indexOf(',');
    const mMatch = rawBase64.match(/^data:([^;]+);base64,/i);
    if (mMatch?.[1]) mime = mMatch[1];
    rawBase64 = commaIdx >= 0 ? rawBase64.slice(commaIdx + 1) : rawBase64;
  }

  if (!rawBase64) return null;

  const cleanMime = mime || 'image/jpeg';
  const rawName = String(
    obj.filename ?? obj.original_filename ?? obj.name ?? ''
  ).trim();
  const filename = ensureValidAccountingFilename(
    rawName,
    cleanMime,
    `camera_scan_${idx + 1}`
  );

  const dataUrl =
    rawDataUrl && rawDataUrl.startsWith('data:')
      ? rawDataUrl
      : `data:${cleanMime};base64,${rawBase64}`;

  const rawSize = parseNumericAmount(obj.size ?? obj.size_bytes ?? 0);
  const size = rawSize > 0 ? rawSize : estimateBase64ByteLength(rawBase64);

  const docRole = obj.doc_role
    ? normalizeDocRole(obj.doc_role)
    : fallbackRole;

  return {
    filename,
    mime_type: cleanMime,
    base64: rawBase64,
    dataUrl,
    size,
    doc_role: docRole,
  };
}

export async function createMobileScanSession(options?: {
  purpose?: 'intake' | 'quick_settle' | 'complementary';
  entry_id?: string;
  default_doc_role?: AccountingDocRole;
  actor_name?: string;
  actor_email?: string;
}): Promise<MobileScanCreateResult> {
  try {
    const resp = await fetchJuthoriWithTimeout(
      JUTHORI_ACCOUNTING_MOBILE_SCAN_CREATE_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          purpose: options?.purpose || 'intake',
          entry_id: options?.entry_id || undefined,
          default_doc_role: options?.default_doc_role || 'AUTO',
          actor_name: options?.actor_name || '',
          actor_email: options?.actor_email || '',
        }),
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
          'تعذر إنشاء جلسة المسح بكاميرا الموبايل من الخادم',
      };
    }

    const token = String(
      parsed.data.token ?? parsed.data.session_token ?? parsed.data.id ?? ''
    ).trim();

    if (!token) {
      return {
        ok: false,
        error: 'لم يُرجع الخادم رمز جلسة المسح المؤقت (token).',
      };
    }

    const captureUrl =
      String(
        parsed.data.capture_url ?? parsed.data.url ?? ''
      ).trim() || buildMobileScanCaptureUrl(token);

    const expiresIn = parseNumericAmount(
      parsed.data.expires_in_seconds ?? parsed.data.expires_in ?? 600
    );

    return {
      ok: true,
      token,
      capture_url: captureUrl,
      expires_in_seconds: expiresIn > 0 ? expiresIn : 600,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'تعذر الاتصال بالخادم لتوليد رمز QR',
    };
  }
}

export async function pollMobileScanSessionStatus(
  token: string,
  fallbackRole: AccountingDocRole = 'AUTO'
): Promise<MobileScanStatusResult> {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) {
    return {
      ok: false,
      status: 'error',
      files: [],
      error: 'رمز جلسة المسح غير صالح.',
    };
  }

  try {
    const url = `${JUTHORI_ACCOUNTING_MOBILE_SCAN_BASE_URL}/${encodeURIComponent(
      cleanToken
    )}/status`;
    const resp = await fetchJuthoriWithTimeout(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      timeoutMs: 10000,
    });

    if (resp.status === 404 || resp.status === 410) {
      return {
        ok: true,
        status: 'expired',
        files: [],
        error: 'انتهت صلاحية جلسة المسح المؤقتة. اضغط لتوليد رمز QR جديد.',
      };
    }

    const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
    if (!parsed.ok || !parsed.data) {
      return {
        ok: false,
        status: 'error',
        files: [],
        error:
          (parsed.data?.detail as string) ||
          (parsed.data?.error as string) ||
          parsed.error ||
          'تعذر فحص حالة جلسة المسح',
      };
    }

    const rawStatus = String(parsed.data.status ?? '').trim().toLowerCase();
    const rawFilesList = Array.isArray(parsed.data.files)
      ? parsed.data.files
      : Array.isArray(parsed.data.attachments)
      ? parsed.data.attachments
      : Array.isArray(parsed.data.images)
      ? parsed.data.images
      : parsed.data.file && typeof parsed.data.file === 'object'
      ? [parsed.data.file]
      : [];

    const normalizedFiles: MobileScanReceivedFile[] = [];
    rawFilesList.forEach((item, idx) => {
      const normalized = normalizeMobileScanFileItem(item, idx, fallbackRole);
      if (normalized) normalizedFiles.push(normalized);
    });

    if (rawStatus === 'expired' || rawStatus === 'not_found') {
      return {
        ok: true,
        status: 'expired',
        files: [],
        error: 'انتهت صلاحية رمز QR. يمكنك توليد رمز جديد بضغطة واحدة.',
      };
    }

    if (
      normalizedFiles.length > 0 ||
      rawStatus === 'completed' ||
      rawStatus === 'uploaded' ||
      rawStatus === 'ready' ||
      rawStatus === 'done' ||
      rawStatus === 'received'
    ) {
      return {
        ok: true,
        status: normalizedFiles.length > 0 ? 'completed' : 'waiting',
        files: normalizedFiles,
      };
    }

    return {
      ok: true,
      status: 'waiting',
      files: [],
    };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      files: [],
      error:
        err instanceof Error
          ? err.message
          : 'تعذر التواصل مع خادم المسح اللحظي',
    };
  }
}


