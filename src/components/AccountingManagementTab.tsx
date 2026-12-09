import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AutoTelemetryMissionStrip } from './AutoTelemetryMissionStrip';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  CreditCard,
  Crop,
  Crown,
  Download,
  Edit2,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderOpen,
  LayoutList,
  Loader2,
  Lock,
  Mail,
  Paperclip,
  Plus,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Ticket,
  Trash2,
  TrendingUp,
  Upload,
  Wallet,
  WandSparkles,
  X,
} from 'lucide-react';
import {
  ACCOUNTING_DOC_ROLE_OPTIONS,
  AccountingAttachmentItem,
  AccountingDocRole,
  AccountingEntryRecord,
  AccountingExtractionSource,
  AccountingFilterParams,
  AccountingLookupField,
  AccountingLookups,
  AccountingReconciliationData,
  AccountingReconciliationMatch,
  AccountingRevenueFilterParams,
  AccountingRevenueRow,
  AccountingRevenueSummary,
  AccountingSummary,
  DEFAULT_ACCOUNTING_APPROVED_BY,
  DEFAULT_ACCOUNTING_COST_CENTER,
  DEFAULT_ACCOUNTING_LOOKUPS,
  DEFAULT_ACCOUNTING_REQUESTED_BY,
  MobileScanReceivedFile,
  addAccountingLookupOption,
  buildAccountingAttachmentUrl,
  buildAccountingExportXlsxUrl,
  buildAccountingRevenuesExportXlsxUrl,
  buildCodedAttachmentName,
  computeAccountingRevenueSummary,
  computeAccountingSummary,
  createBlankAccountingEntry,
  deleteAccountingEntry,
  extractAccountingFromAttachment,
  fetchAccountingEntries,
  fetchAccountingLookups,
  fetchAccountingRevenues,
  formatAccountingMoney,
  getAccountingDocRoleMeta,
  getEntryDocumentationStatus,
  getEntryPrimaryDate,
  isAccountingAuthorizedRole,
  normalizeDateIso,
  parseAccountingIntake,
  settleAccountingEntryWithProof,
  sortAccountingEntriesByPrimaryDate,
  uploadAccountingAttachment,
  upsertAccountingEntry,
} from '../services/accountingService';
import {
  DocumentScanEnhancerModal,
  MobileQrScanModal,
} from './AccountingScanModals';
import { QuickScreenshotCropModal } from './QuickScreenshotCropModal';
import { EnhancedScanResult } from '../utils/documentScanEnhancer';

interface AccountingManagementTabProps {
  actorName: string;
  actorEmail: string;
  actorRole: string;
  onTotalCountChange?: (count: number) => void;
}

type AccountingMainSection = 'expenses' | 'revenues';
type TableViewMode = 'smart' | 'excel_17';
type SettlementMode = 'paid' | 'unpaid' | 'partial' | 'refunded';
type ScanTargetContext =
  | 'intake'
  | 'quick_settle'
  | 'edit_modal'
  | 'standalone_modal';

interface IntakeQueuedFile {
  localId: string;
  filename: string;
  mime_type: string;
  size: number;
  base64: string;
  dataUrl: string;
  doc_role: AccountingDocRole;
}

type PreviewActiveTab =
  | { kind: 'attachment'; index: number }
  | { kind: 'email' };

interface InlineEditCellState {
  entryId: string;
  field: keyof AccountingEntryRecord;
  value: string;
}

interface PremiumDescriptionParts {
  vendor: string;
  title: string;
  titleIsLatin: boolean;
  dateRange: string | null;
  billingCycle: string | null;
}

function formatPremiumDescription(
  entry: Pick<AccountingEntryRecord, 'description' | 'receiver_vendor'>
): PremiumDescriptionParts {
  const rawDesc = (entry.description || '').trim();
  const explicitVendor = (entry.receiver_vendor || '').trim();

  const dateRanges: string[] = [];
  const billingCycles: string[] = [];

  const isDateLike = (txt: string): boolean =>
    /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}/i.test(
      txt
    ) ||
    /\b\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i.test(
      txt
    ) ||
    /\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/.test(txt) ||
    /\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/.test(txt);

  const isExplicitBillingCycle = (txt: string): boolean =>
    /^billed\s+every\s+(?:month|year|quarter|week|\d+\s+(?:months?|years?))$/i.test(
      txt
    );

  const formatDateRangeText = (txt: string): string => {
    let cleaned = txt.trim();
    cleaned = cleaned.replace(/\s+(?:to|until|through)\s+/gi, ' → ');
    cleaned = cleaned.replace(
      /([A-Za-z]+\s+\d{1,2}(?:,?\s*\d{4})?)\s*[-–—]\s*([A-Za-z]+\s+\d{1,2})/g,
      '$1 → $2'
    );
    cleaned = cleaned.replace(
      /(\d{4}-\d{2}-\d{2})\s*[-–—]\s*(\d{4}-\d{2}-\d{2})/g,
      '$1 → $2'
    );
    return cleaned;
  };

  const capitalizeFirst = (txt: string): string =>
    txt ? txt.charAt(0).toUpperCase() + txt.slice(1) : txt;

  const STANDALONE_ACCOUNTING_WORDS = new Set([
    'subscription',
    'subscriptions',
    'hosting',
    'credits',
    'credit',
    'license',
    'licenses',
    'licence',
    'licences',
    'plan',
    'plans',
    'domain',
    'domains',
    'renewal',
    'membership',
    'server',
    'servers',
    'storage',
    'cloud',
    'email',
    'workspace',
    'invoice',
    'payment',
    'service',
    'services',
    'support',
    'maintenance',
    'consulting',
    'accommodation',
    'hotel',
    'flight',
    'flights',
    'travel',
    'advertising',
    'ads',
    'marketing',
    'software',
    'tools',
    'api',
    'usage',
    'topup',
    'top-up',
    'balance',
    'deposit',
    'transfer',
    'fee',
    'fees',
    'tax',
    'taxes',
    'insurance',
    'payroll',
    'salary',
    'rent',
    'utilities',
    'internet',
    'telecom',
    'phone',
    'esim',
    'sim',
    'voip',
    'sms',
    'ssl',
    'cdn',
    'backup',
    'security',
    'analytics',
    'design',
    'printing',
    'shipping',
    'delivery',
    'equipment',
    'hardware',
    'supplies',
    'office',
    'legal',
    'accounting',
    'audit',
    'translation',
    'training',
    'course',
    'conference',
    'event',
    'ticket',
    'tickets',
    'catering',
    'hospitality',
    'meals',
    'fuel',
    'parking',
    'transport',
    'visa',
  ]);

  const AMBIGUOUS_BARE_TIER_WORDS = new Set([
    'creator',
    'pro',
    'plus',
    'starter',
    'basic',
    'standard',
    'premium',
    'enterprise',
    'business',
    'team',
    'teams',
    'personal',
    'individual',
    'growth',
    'scale',
    'ultimate',
    'max',
    'ultra',
    'lite',
    'mini',
    'free',
    'hobby',
    'professional',
    'essential',
    'essentials',
    'core',
    'advanced',
    'studio',
    'solo',
    'agency',
    'vip',
    'gold',
    'silver',
    'bronze',
    'tier',
  ]);

  // True only when remainder is a short bare tier/plan label alone (without parentheses),
  // e.g. "Creator", "Pro", "Plus", "Starter" — NOT self-explanatory words like "Subscription" or "Hosting".
  const isAmbiguousBareTierWord = (txt: string): boolean => {
    const clean = txt.trim();
    if (!clean || clean.includes('(') || clean.includes(')')) return false;
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length !== 1) return false;
    const lower = clean.toLowerCase();
    if (STANDALONE_ACCOUNTING_WORDS.has(lower)) return false;
    if (/[\u0600-\u06FF]/.test(clean)) return false;
    return AMBIGUOUS_BARE_TIER_WORDS.has(lower);
  };

  // Extract ONLY date ranges and explicit billing cycles ("billed every month|year");
  // keep all descriptive parentheses like "(per subscription)" intact in the service title,
  // and strip any bracketed refund audit notes like "[Refunded: ...]".
  const withoutMetaParens = rawDesc
    .replace(/\[Refunded:[^\]]*\]/gi, '')
    .replace(/\(([^()]+)\)/g, (fullMatch, inner: string) => {
      const trimmedInner = inner.trim();
      if (!trimmedInner) return '';
      if (isDateLike(trimmedInner)) {
        dateRanges.push(formatDateRangeText(trimmedInner));
        return '';
      }
      if (isExplicitBillingCycle(trimmedInner)) {
        billingCycles.push(capitalizeFirst(trimmedInner));
        return '';
      }
      return fullMatch;
    })
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s—–-]+|[\s—–-]+$/g, '')
    .trim();

  let vendor = explicitVendor;
  let title = withoutMetaParens;

  const dashSplit = title.match(/^([^—–-]{2,40}?)\s+[—–-]\s+(.+)$/);
  if (dashSplit) {
    const candidatePrefix = dashSplit[1].trim();
    const candidateRest = dashSplit[2].trim();
    const prefixMatchesVendor =
      !vendor ||
      candidatePrefix.toLowerCase() === vendor.toLowerCase() ||
      candidatePrefix.toLowerCase().includes(vendor.toLowerCase()) ||
      vendor.toLowerCase().includes(candidatePrefix.toLowerCase());

    if (prefixMatchesVendor) {
      // Always keep the vendor badge visible — never clear `vendor`!
      if (!vendor) vendor = candidatePrefix;
      title = isAmbiguousBareTierWord(candidateRest)
        ? `${candidatePrefix} ${candidateRest}`
        : candidateRest;
    }
  } else if (vendor) {
    const escapedVendor = vendor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const leadingVendorRe = new RegExp(
      `^${escapedVendor}\\s*(?:[:—–-]\\s*|\\s+[-—–]\\s+)`,
      'i'
    );
    if (leadingVendorRe.test(title)) {
      const remainder = title.replace(leadingVendorRe, '').trim();
      // Always keep the vendor badge visible — never clear `vendor`!
      title = isAmbiguousBareTierWord(remainder)
        ? `${vendor} ${remainder}`
        : remainder;
    } else if (title.toLowerCase() === vendor.toLowerCase()) {
      title = '';
    }
  }

  const titleIsLatin =
    /[A-Za-z]/.test(title) && !/[\u0600-\u06FF]/.test(title);

  return {
    vendor,
    title,
    titleIsLatin,
    dateRange: dateRanges[0] || null,
    billingCycle: billingCycles[0] || null,
  };
}

function inferSettlementMode(
  entry: Pick<
    AccountingEntryRecord,
    'paid' | 'unpaid' | 'settlement_mode' | 'refunded_amount'
  >
): SettlementMode {
  if (
    entry.settlement_mode === 'REFUNDED' ||
    Number(entry.refunded_amount || 0) > 0
  ) {
    return 'refunded';
  }
  const paid = Number(entry.paid || 0);
  const unpaid = Number(entry.unpaid || 0);
  if (paid > 0 && unpaid > 0) return 'partial';
  if (unpaid > 0 && paid === 0) return 'unpaid';
  return 'paid';
}

const FULL_17_COLUMNS: Array<{
  key: keyof AccountingEntryRecord;
  header: string;
  widthClass: string;
  kind: 'date' | 'text' | 'number' | 'lookup' | 'documented';
  lookupField?: AccountingLookupField;
}> = [
  { key: 'payment_date', header: 'Payment date', widthClass: 'min-w-[132px]', kind: 'date' },
  { key: 'transaction_id', header: 'Transaction ID', widthClass: 'min-w-[140px]', kind: 'text' },
  { key: 'cost_center', header: 'Cost center', widthClass: 'min-w-[115px]', kind: 'lookup', lookupField: 'cost_center' },
  { key: 'entry_type', header: 'Type', widthClass: 'min-w-[165px]', kind: 'lookup', lookupField: 'entry_type' },
  { key: 'main_category', header: 'Main Category', widthClass: 'min-w-[165px]', kind: 'lookup', lookupField: 'main_category' },
  { key: 'sub_category', header: 'Sub Category', widthClass: 'min-w-[165px]', kind: 'lookup', lookupField: 'sub_category' },
  { key: 'description', header: 'Decription', widthClass: 'min-w-[230px]', kind: 'text' },
  { key: 'invoice_no', header: 'Invoice No.', widthClass: 'min-w-[130px]', kind: 'text' },
  { key: 'receiver_vendor', header: 'Receiver / Vendor', widthClass: 'min-w-[165px]', kind: 'lookup', lookupField: 'receiver_vendor' },
  { key: 'paid', header: 'Paid', widthClass: 'min-w-[110px]', kind: 'number' },
  { key: 'unpaid', header: 'Unpaid', widthClass: 'min-w-[110px]', kind: 'number' },
  { key: 'date_of_invoice', header: 'Date of invoice', widthClass: 'min-w-[132px]', kind: 'date' },
  { key: 'currency', header: 'Currency', widthClass: 'min-w-[92px]', kind: 'lookup', lookupField: 'currency' },
  { key: 'requested_by', header: 'Requested By', widthClass: 'min-w-[135px]', kind: 'text' },
  { key: 'approved_by', header: 'Approved By', widthClass: 'min-w-[135px]', kind: 'text' },
  { key: 'notes', header: 'Notes', widthClass: 'min-w-[200px]', kind: 'text' },
  { key: 'documented', header: 'Documented', widthClass: 'min-w-[160px]', kind: 'documented' },
];

function isImageMimeOrName(mime?: string | null, filename?: string | null): boolean {
  const m = (mime || '').toLowerCase();
  if (m.startsWith('image/')) return true;
  const f = (filename || '').toLowerCase();
  return /\.(png|jpe?g|webp|gif)$/i.test(f);
}

function readFileAsBase64(file: File): Promise<{ base64: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      resolve({ base64, dataUrl });
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف المرفوع'));
    reader.readAsDataURL(file);
  });
}

function formatFileSizeKb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AccountingManagementTab: React.FC<AccountingManagementTabProps> = ({
  actorName,
  actorEmail,
  actorRole,
  onTotalCountChange,
}) => {
  const isAuthorized = isAccountingAuthorizedRole(actorRole);

  // Main Section Switcher: Management Expenses vs Live Stripe Revenues
  const [activeSection, setActiveSection] =
    useState<AccountingMainSection>('expenses');

  // Core Data State (Expenses)
  const [lookups, setLookups] = useState<AccountingLookups>({
    ...DEFAULT_ACCOUNTING_LOOKUPS,
  });
  const [entries, setEntries] = useState<AccountingEntryRecord[]>([]);
  const [summary, setSummary] = useState<AccountingSummary>(() =>
    computeAccountingSummary([])
  );

  // Core Data State (Live Stripe Revenues)
  const [revenueRows, setRevenueRows] = useState<AccountingRevenueRow[]>([]);
  const [revenueSummary, setRevenueSummary] = useState<AccountingRevenueSummary>(
    () => computeAccountingRevenueSummary([])
  );
  const [globalRevenueSummary, setGlobalRevenueSummary] =
    useState<AccountingRevenueSummary>(() => computeAccountingRevenueSummary([]));
  const [isLoadingRevenues, setIsLoadingRevenues] = useState<boolean>(true);
  const [revenuesError, setRevenuesError] = useState<string | null>(null);
  const [revSearchInput, setRevSearchInput] = useState<string>('');
  const [debouncedRevSearch, setDebouncedRevSearch] = useState<string>('');
  const [revChannelFilter, setRevChannelFilter] = useState<
    '' | 'STRIPE' | 'INVITE_CODE'
  >('');
  const [revPlanFilter, setRevPlanFilter] = useState<string>('');
  const [revDateFrom, setRevDateFrom] = useState<string>('');
  const [revDateTo, setRevDateTo] = useState<string>('');
  const [isRevExtraFiltersOpen, setIsRevExtraFiltersOpen] =
    useState<boolean>(false);
  const revExtraFilterRef = useRef<HTMLDivElement | null>(null);
  const [copiedSessionId, setCopiedSessionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastBanner, setToastBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Filters State
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [filterCostCenter, setFilterCostCenter] = useState<string>('');
  const [filterEntryType, setFilterEntryType] = useState<string>('');
  const [filterPaymentStatus, setFilterPaymentStatus] = useState<
    '' | 'paid' | 'unpaid' | 'refunded'
  >('');
  const [filterDateFrom, setFilterDateFrom] = useState<string>('');
  const [filterDateTo, setFilterDateTo] = useState<string>('');
  const [filterMainCategory, setFilterMainCategory] = useState<string>('');
  const [filterSubCategory, setFilterSubCategory] = useState<string>('');
  const [filterVendor, setFilterVendor] = useState<string>('');
  const [filterCurrency, setFilterCurrency] = useState<string>('');
  const [filterDocumented, setFilterDocumented] = useState<'' | 'Yes' | 'No'>('');
  const [isExtraFiltersOpen, setIsExtraFiltersOpen] = useState<boolean>(false);
  const extraFilterRef = useRef<HTMLDivElement | null>(null);

  // View Mode
  const [viewMode, setViewMode] = useState<TableViewMode>('smart');

  // Smart Intake Station State (Multi-File + Doc Role)
  const [isIntakeOpen, setIsIntakeOpen] = useState<boolean>(true);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [intakeFiles, setIntakeFiles] = useState<IntakeQueuedFile[]>([]);
  const [intakeEmailText, setIntakeEmailText] = useState<string>('');
  const [isParsingIntake, setIsParsingIntake] = useState<boolean>(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Review & Edit Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [editingDraft, setEditingDraft] = useState<AccountingEntryRecord>(() =>
    createBlankAccountingEntry()
  );
  const [settlementMode, setSettlementMode] = useState<SettlementMode>('paid');
  const [draftVendorHint, setDraftVendorHint] = useState<string | null>(null);
  const [isAddingVendorHint, setIsAddingVendorHint] = useState<boolean>(false);
  const [draftExtractedPreview, setDraftExtractedPreview] = useState<string>('');
  const [modalPreviewTab, setModalPreviewTab] = useState<PreviewActiveTab>({
    kind: 'attachment',
    index: 0,
  });
  const [editingAttRoleId, setEditingAttRoleId] = useState<string | null>(null);
  const [isUploadingComplementary, setIsUploadingComplementary] =
    useState<boolean>(false);
  const [complementaryError, setComplementaryError] = useState<string | null>(
    null
  );
  const complementaryFileInputRef = useRef<HTMLInputElement | null>(null);
  const [draftWarnings, setDraftWarnings] = useState<string[]>([]);
  const [draftReconciliation, setDraftReconciliation] =
    useState<AccountingReconciliationData | null>(null);
  const [settlingMatchEntryId, setSettlingMatchEntryId] = useState<
    string | null
  >(null);
  const [isSavingEntry, setIsSavingEntry] = useState<boolean>(false);
  const [saveEntryError, setSaveEntryError] = useState<string | null>(null);
  const [isExportingExcel, setIsExportingExcel] = useState<boolean>(false);
  const paymentDateManuallyEditedRef = useRef<boolean>(false);
  const originalEntryDateRef = useRef<string>('');

  // Inline `+` Lookup Quick-Add inside Modal
  const [addingLookupField, setAddingLookupField] =
    useState<AccountingLookupField | null>(null);
  const [newLookupInput, setNewLookupInput] = useState<string>('');
  const [isSavingLookup, setIsSavingLookup] = useState<boolean>(false);

  // Inline Double-Click Cell Edit in 17-Column Mode
  const [inlineCell, setInlineCell] = useState<InlineEditCellState | null>(null);
  const [isSavingInlineCell, setIsSavingInlineCell] = useState<boolean>(false);

  // Modals for Multi-Attachment Preview, Quick-Settle, Delete Confirmation
  const [previewEntryModal, setPreviewEntryModal] =
    useState<AccountingEntryRecord | null>(null);
  const [standalonePreviewTab, setStandalonePreviewTab] =
    useState<PreviewActiveTab>({ kind: 'attachment', index: 0 });
  const [standaloneUploadRole, setStandaloneUploadRole] =
    useState<AccountingDocRole>('RECEIPT');
  const [isUploadingStandaloneAtt, setIsUploadingStandaloneAtt] =
    useState<boolean>(false);
  const [standaloneUploadError, setStandaloneUploadError] = useState<
    string | null
  >(null);
  const standaloneFileInputRef = useRef<HTMLInputElement | null>(null);
  const [copiedEmail, setCopiedEmail] = useState<boolean>(false);

  const [quickSettleEntry, setQuickSettleEntry] =
    useState<AccountingEntryRecord | null>(null);
  const [quickSettleDate, setQuickSettleDate] = useState<string>('');
  const [quickSettleTransactionId, setQuickSettleTransactionId] =
    useState<string>('');
  const [quickSettleEmailText, setQuickSettleEmailText] = useState<string>('');
  const [quickSettleReceiptFile, setQuickSettleReceiptFile] =
    useState<IntakeQueuedFile | null>(null);
  const [quickSettleDocRole, setQuickSettleDocRole] =
    useState<AccountingDocRole>('RECEIPT');
  const [isQuickSettling, setIsQuickSettling] = useState<boolean>(false);
  const [quickSettleError, setQuickSettleError] = useState<string | null>(null);
  const quickSettleFileInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingDeleteEntry, setPendingDeleteEntry] =
    useState<AccountingEntryRecord | null>(null);
  const [isDeletingEntry, setIsDeletingEntry] = useState<boolean>(false);

  // Camera Scan Enhancer + Desktop Mobile QR Handoff State
  const cameraCaptureInputRef = useRef<HTMLInputElement | null>(null);
  const cameraTargetRef = useRef<ScanTargetContext>('intake');
  const [pendingScanCapture, setPendingScanCapture] = useState<{
    file: File | Blob;
    filename: string;
    target: ScanTargetContext;
    initialRole: AccountingDocRole;
  } | null>(null);
  const [qrScanModalTarget, setQrScanModalTarget] =
    useState<ScanTargetContext | null>(null);
  const [pendingCropPayload, setPendingCropPayload] = useState<{
    file: File | Blob | null;
    dataUrl?: string | null;
    filename?: string;
    target: 'intake' | 'edit_modal' | 'standalone_modal';
    replaceLocalId?: string | null;
  } | null>(null);
  const [isExtractingModalAtt, setIsExtractingModalAtt] =
    useState<boolean>(false);
  const [, setDraftExtractionSource] =
    useState<AccountingExtractionSource | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToastBanner({ type, message });
  }, []);

  useEffect(() => {
    if (!toastBanner) return;
    const t = setTimeout(() => setToastBanner(null), 4500);
    return () => clearTimeout(t);
  }, [toastBanner]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 260);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Close extra filters popovers on outside click
  useEffect(() => {
    if (!isExtraFiltersOpen && !isRevExtraFiltersOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        isExtraFiltersOpen &&
        extraFilterRef.current &&
        !extraFilterRef.current.contains(e.target as Node)
      ) {
        setIsExtraFiltersOpen(false);
      }
      if (
        isRevExtraFiltersOpen &&
        revExtraFilterRef.current &&
        !revExtraFilterRef.current.contains(e.target as Node)
      ) {
        setIsRevExtraFiltersOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isExtraFiltersOpen, isRevExtraFiltersOpen]);

  const serverFetchFilters = useMemo<AccountingFilterParams>(
    () => ({
      cost_center: filterCostCenter || undefined,
      entry_type: filterEntryType || undefined,
      payment_status: filterPaymentStatus || undefined,
      date_from: filterDateFrom || undefined,
      date_to: filterDateTo || undefined,
      main_category: filterMainCategory || undefined,
      sub_category: filterSubCategory || undefined,
      receiver_vendor: filterVendor || undefined,
      currency: filterCurrency || undefined,
      documented: filterDocumented || undefined,
    }),
    [
      filterCostCenter,
      filterEntryType,
      filterPaymentStatus,
      filterDateFrom,
      filterDateTo,
      filterMainCategory,
      filterSubCategory,
      filterVendor,
      filterCurrency,
      filterDocumented,
    ]
  );

  const activeFilters = useMemo<AccountingFilterParams>(
    () => ({
      ...serverFetchFilters,
      search: debouncedSearch || undefined,
    }),
    [serverFetchFilters, debouncedSearch]
  );

  const extraActiveCount = useMemo(() => {
    let c = 0;
    if (filterCostCenter) c++;
    if (filterEntryType) c++;
    if (filterPaymentStatus) c++;
    if (filterMainCategory) c++;
    if (filterSubCategory) c++;
    if (filterVendor) c++;
    if (filterCurrency) c++;
    if (filterDocumented) c++;
    return c;
  }, [
    filterCostCenter,
    filterEntryType,
    filterPaymentStatus,
    filterMainCategory,
    filterSubCategory,
    filterVendor,
    filterCurrency,
    filterDocumented,
  ]);

  const revExtraActiveCount = useMemo(() => {
    let c = 0;
    if (revChannelFilter) c++;
    if (revPlanFilter) c++;
    return c;
  }, [revChannelFilter, revPlanFilter]);

  const serverActiveFiltersCount = useMemo(() => {
    let c = extraActiveCount;
    if (filterDateFrom || filterDateTo) c++;
    return c;
  }, [extraActiveCount, filterDateFrom, filterDateTo]);

  const totalActiveFiltersCount = useMemo(() => {
    let c = serverActiveFiltersCount;
    if (searchInput.trim()) c++;
    return c;
  }, [serverActiveFiltersCount, searchInput]);

  // Instant case-insensitive multi-word search across ALL text & numeric fields of every entry
  const filteredEntries = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (!q) return entries;
    const tokens = q.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return entries;

    return entries.filter((entry) => {
      const legacyRecord = entry as unknown as Record<string, unknown>;
      const attachmentNames = Array.isArray(entry.attachments)
        ? entry.attachments.map((a) => a.filename).filter(Boolean)
        : [];
      const searchableBlob = [
        entry.receiver_vendor,
        legacyRecord.vendor,
        entry.description,
        entry.invoice_no,
        entry.transaction_id,
        entry.main_category,
        entry.sub_category,
        entry.entry_type,
        entry.cost_center,
        entry.requested_by,
        entry.approved_by,
        entry.notes,
        entry.currency,
        entry.settlement_mode,
        entry.date_of_invoice,
        entry.payment_date,
        entry.refund_date,
        entry.entry_date,
        entry.attachment_filename,
        legacyRecord.attachment_name,
        ...attachmentNames,
        entry.email_text,
        entry.paid,
        entry.unpaid,
        entry.refunded_amount,
      ]
        .filter((v) => v !== null && v !== undefined)
        .map((v) => String(v).toLowerCase())
        .join(' ');

      return tokens.every((tok) => searchableBlob.includes(tok));
    });
  }, [entries, searchInput]);

  const resetAllFilters = useCallback(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setFilterCostCenter('');
    setFilterEntryType('');
    setFilterPaymentStatus('');
    setFilterDateFrom('');
    setFilterDateTo('');
    setFilterMainCategory('');
    setFilterSubCategory('');
    setFilterVendor('');
    setFilterCurrency('');
    setFilterDocumented('');
  }, []);

  // Load Lookups once
  const loadLookups = useCallback(async () => {
    if (!isAuthorized) return;
    const res = await fetchAccountingLookups();
    setLookups(res.lookups);
  }, [isAuthorized]);

  // Load Entries whenever structured filters change (search runs instantaneously client-side)
  const loadEntries = useCallback(async () => {
    if (!isAuthorized) return;
    setIsLoading(true);
    setLoadError(null);
    const res = await fetchAccountingEntries(serverFetchFilters);
    if (res.ok) {
      setEntries(res.entries);
      setSummary(res.summary);
      if (serverActiveFiltersCount === 0 && onTotalCountChange) {
        onTotalCountChange(res.summary.total_count);
      }
    } else {
      setLoadError(res.error || 'تعذر جلب القيود المحاسبية من الخادم.');
    }
    setIsLoading(false);
  }, [
    isAuthorized,
    serverFetchFilters,
    serverActiveFiltersCount,
    onTotalCountChange,
  ]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  // Debounce revenues search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedRevSearch(revSearchInput.trim());
    }, 260);
    return () => clearTimeout(timer);
  }, [revSearchInput]);

  const activeRevenueFilters = useMemo<AccountingRevenueFilterParams>(
    () => ({
      search: debouncedRevSearch || undefined,
      channel: revChannelFilter || undefined,
      plan: revPlanFilter || undefined,
      date_from: revDateFrom || undefined,
      date_to: revDateTo || undefined,
    }),
    [
      debouncedRevSearch,
      revChannelFilter,
      revPlanFilter,
      revDateFrom,
      revDateTo,
    ]
  );

  const activeRevenueFiltersCount = useMemo(() => {
    let c = 0;
    if (debouncedRevSearch) c++;
    if (revChannelFilter) c++;
    if (revPlanFilter) c++;
    if (revDateFrom || revDateTo) c++;
    return c;
  }, [
    debouncedRevSearch,
    revChannelFilter,
    revPlanFilter,
    revDateFrom,
    revDateTo,
  ]);

  const resetRevenueFilters = useCallback(() => {
    setRevSearchInput('');
    setDebouncedRevSearch('');
    setRevChannelFilter('');
    setRevPlanFilter('');
    setRevDateFrom('');
    setRevDateTo('');
  }, []);

  const loadRevenues = useCallback(async () => {
    if (!isAuthorized) return;
    setIsLoadingRevenues(true);
    setRevenuesError(null);
    const res = await fetchAccountingRevenues(activeRevenueFilters);
    if (res.ok) {
      setRevenueRows(res.rows);
      setRevenueSummary(res.summary);
      if (activeRevenueFiltersCount === 0) {
        setGlobalRevenueSummary(res.summary);
      }
    } else {
      setRevenuesError(
        res.error || 'تعذر جلب سجل إيرادات الاشتراكات الحية من الخادم.'
      );
    }
    setIsLoadingRevenues(false);
  }, [isAuthorized, activeRevenueFilters, activeRevenueFiltersCount]);

  useEffect(() => {
    void loadRevenues();
  }, [loadRevenues]);

  const handleExportRevenuesExcel = () => {
    const url = buildAccountingRevenuesExportXlsxUrl(activeRevenueFilters);
    const link = document.createElement('a');
    link.href = url;
    link.download = `juthori-stripe-revenues-${new Date()
      .toISOString()
      .slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyStripeSession = async (sessionId: string) => {
    try {
      await navigator.clipboard.writeText(sessionId);
      setCopiedSessionId(sessionId);
      setTimeout(() => setCopiedSessionId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const formatRevenueStatusAr = (
    raw?: string
  ): { label: string; isPositive: boolean } => {
    const clean = String(raw || 'active')
      .trim()
      .toLowerCase();
    if (
      clean === 'active' ||
      clean === 'paid' ||
      clean === 'completed' ||
      clean === 'succeeded' ||
      clean === 'trialing'
    ) {
      return { label: 'نشط', isPositive: true };
    }
    if (clean === 'past_due' || clean === 'pending') {
      return { label: 'قيد المراجعة', isPositive: false };
    }
    if (clean === 'canceled' || clean === 'cancelled') {
      return { label: 'ملغى', isPositive: false };
    }
    if (clean === 'expired') {
      return { label: 'منتهي', isPositive: false };
    }
    return { label: raw || 'نشط', isPositive: true };
  };

  const usdPaidExpenses = summary.by_currency?.USD?.paid || 0;
  const netUsdPosition =
    globalRevenueSummary.net_stripe_revenue_usd - usdPaidExpenses;

  // Intake Multi-File Handling
  const validateAndReadQueuedFile = useCallback(
    async (
      file: File,
      defaultRole: AccountingDocRole = 'AUTO'
    ): Promise<{ ok: true; item: IntakeQueuedFile } | { ok: false; error: string }> => {
      const allowedMimes = [
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/webp',
      ];
      const extAllowed = /\.(pdf|png|jpe?g|webp)$/i.test(file.name);
      if (!allowedMimes.includes(file.type.toLowerCase()) && !extAllowed) {
        return {
          ok: false,
          error: `الملف «${file.name}» غير مدعوم. يرجى رفع PDF أو صورة (PNG / JPG / WEBP) فقط.`,
        };
      }
      if (file.size > 15 * 1024 * 1024) {
        return {
          ok: false,
          error: `حجم الملف «${file.name}» يتجاوز الحد المسموح (15 ميجابايت).`,
        };
      }
      try {
        const { base64, dataUrl } = await readFileAsBase64(file);
        return {
          ok: true,
          item: {
            localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            filename: file.name,
            mime_type:
              file.type ||
              (file.name.toLowerCase().endsWith('.pdf')
                ? 'application/pdf'
                : 'image/png'),
            size: file.size,
            base64,
            dataUrl,
            doc_role: defaultRole,
          },
        };
      } catch {
        return {
          ok: false,
          error: `تعذر قراءة الملف «${file.name}». يرجى المحاولة مرة أخرى.`,
        };
      }
    },
    []
  );

  const handleSelectIntakeFiles = useCallback(
    async (fileList: FileList | File[] | null) => {
      if (!fileList || fileList.length === 0) return;
      setIntakeError(null);
      const arr = Array.from(fileList);
      const nextItems: IntakeQueuedFile[] = [];
      for (const file of arr) {
        const res = await validateAndReadQueuedFile(file, 'AUTO');
        if (!res.ok) {
          setIntakeError(res.error);
        } else {
          nextItems.push(res.item);
        }
      }
      if (nextItems.length > 0) {
        setIntakeFiles((prev) => [...prev, ...nextItems]);
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [validateAndReadQueuedFile]
  );

  const handleUpdateIntakeFileRole = (
    localId: string,
    role: AccountingDocRole
  ) => {
    setIntakeFiles((prev) =>
      prev.map((f) => (f.localId === localId ? { ...f, doc_role: role } : f))
    );
  };

  const handleRemoveIntakeFile = (localId: string) => {
    setIntakeFiles((prev) => prev.filter((f) => f.localId !== localId));
  };

  // Smart Settlement Switch Handler (Paid / Unpaid / Partial / Refunded + Smart Date Sync)
  const handleSettlementModeChange = useCallback((nextMode: SettlementMode) => {
    setSettlementMode(nextMode);
    setEditingDraft((prev) => {
      const priorPaidUnpaid = Number(
        (Number(prev.paid || 0) + Number(prev.unpaid || 0)).toFixed(2)
      );
      const existingRefunded = Number(prev.refunded_amount || 0);
      const totalWithRefund = Number(
        (priorPaidUnpaid + existingRefunded).toFixed(2)
      );

      if (nextMode === 'refunded') {
        const nextRefunded =
          existingRefunded > 0 ? existingRefunded : priorPaidUnpaid;
        const nextNetPaid = existingRefunded > 0 ? Number(prev.paid || 0) : 0;
        const todayIso = new Date().toISOString().slice(0, 10);
        const resolvedRefundDate =
          normalizeDateIso(prev.refund_date) ||
          normalizeDateIso(prev.payment_date) ||
          todayIso;
        return {
          ...prev,
          settlement_mode: 'REFUNDED',
          refunded_amount: nextRefunded,
          paid: nextNetPaid,
          unpaid: 0,
          refund_date: resolvedRefundDate,
          payment_date: resolvedRefundDate,
        };
      }

      if (nextMode === 'paid') {
        const syncedPaymentDate =
          prev.payment_date || prev.date_of_invoice || '';
        const syncedInvoiceDate =
          prev.date_of_invoice || prev.payment_date || '';
        return {
          ...prev,
          settlement_mode: 'PAID',
          paid: totalWithRefund,
          unpaid: 0,
          refunded_amount: 0,
          refund_date: '',
          payment_date: syncedPaymentDate,
          date_of_invoice: syncedInvoiceDate,
        };
      }

      if (nextMode === 'unpaid') {
        return {
          ...prev,
          settlement_mode: 'UNPAID',
          paid: 0,
          unpaid: totalWithRefund,
          refunded_amount: 0,
          refund_date: '',
          payment_date: '',
        };
      }

      // Partial: unlock both Paid & Unpaid without discarding values
      return {
        ...prev,
        settlement_mode: 'PARTIAL',
        paid: existingRefunded > 0 && priorPaidUnpaid === 0 ? totalWithRefund : prev.paid,
        refunded_amount: 0,
        refund_date: '',
      };
    });
  }, []);

  const handleRunSmartParse = async (overrideFiles?: IntakeQueuedFile[]) => {
    const filesToParse = overrideFiles ?? intakeFiles;
    if (filesToParse.length === 0 && !intakeEmailText.trim()) {
      setIntakeError(
        'يرجى رفع ملف فاتورة/إيصال (PDF أو صورة) أو لصق نص إيميل تأكيد الاشتراك أولاً.'
      );
      return;
    }
    setIntakeError(null);
    setIsParsingIntake(true);

    const res = await parseAccountingIntake({
      files: filesToParse.map((f) => ({
        filename: f.filename,
        mime_type: f.mime_type,
        file_base64: f.base64,
        doc_role: f.doc_role,
      })),
      email_text: intakeEmailText.trim(),
      lookups,
    });

    setIsParsingIntake(false);

    if (!res.ok) {
      setIntakeError(
        res.error || 'تعذر الاستخراج الآلي للبيانات. يمكنك الإدخال اليدوي مباشرة.'
      );
      return;
    }

    const baseBlank = createBlankAccountingEntry();

    // Merge server attachments with local dataUrl previews for instant crisp rendering
    const serverAttachments: AccountingAttachmentItem[] =
      Array.isArray(res.attachments) && res.attachments.length > 0
        ? res.attachments.map((att, idx) => {
            const matchedLocal =
              filesToParse.find(
                (lf) => lf.filename.toLowerCase() === att.filename.toLowerCase()
              ) || filesToParse[idx];
            return {
              ...att,
              local_data_url: matchedLocal?.dataUrl || null,
            };
          })
        : res.attachment_id
        ? [
            {
              attachment_id: res.attachment_id,
              filename:
                res.attachment_filename ||
                filesToParse[0]?.filename ||
                'document.pdf',
              mime_type:
                res.attachment_mime_type ||
                filesToParse[0]?.mime_type ||
                'application/pdf',
              doc_role:
                filesToParse[0]?.doc_role && filesToParse[0].doc_role !== 'AUTO'
                  ? filesToParse[0].doc_role
                  : 'INVOICE',
              local_data_url: filesToParse[0]?.dataUrl || null,
            },
          ]
        : [];

    const hasDoc = Boolean(
      serverAttachments.length > 0 ||
        res.attachment_id ||
        filesToParse.length > 0 ||
        intakeEmailText.trim()
    );

    // Auto-sync explicit vendor returned by the German server into local lookups.receiver_vendor
    // (the backend now auto-registers newly detected explicit vendors like Seedance / Numero eSIM)
    const rawVendor = String(res.draft.receiver_vendor || '').trim();
    let vendorHint = String(
      res.detected_vendor_hint || res.draft.detected_vendor_hint || ''
    ).trim();

    const matchedLookupVendor = rawVendor
      ? lookups.receiver_vendor.find(
          (v) => v.toLowerCase() === rawVendor.toLowerCase()
        )
      : undefined;

    let resolvedVendor = '';
    if (rawVendor && rawVendor.toLowerCase() !== 'other') {
      resolvedVendor = matchedLookupVendor || rawVendor;
      if (!matchedLookupVendor) {
        setLookups((prev) => {
          if (
            prev.receiver_vendor.some(
              (v) => v.toLowerCase() === rawVendor.toLowerCase()
            )
          ) {
            return prev;
          }
          return {
            ...prev,
            receiver_vendor: [...prev.receiver_vendor, rawVendor],
          };
        });
      }
      if (vendorHint.toLowerCase() === resolvedVendor.toLowerCase()) {
        vendorHint = '';
      }
    } else if (rawVendor.toLowerCase() === 'other' && vendorHint) {
      // Never force "Other" when a specific vendor hint was detected
      resolvedVendor = '';
    }

    let paidVal = Number(res.draft.paid || 0);
    let unpaidVal = Number(res.draft.unpaid || 0);
    let invoiceDate = res.draft.date_of_invoice || '';
    let paymentDate = res.draft.payment_date || '';

    const hasPaymentProofAttachment =
      serverAttachments.some(
        (a) => a.doc_role === 'RECEIPT' || a.doc_role === 'BANK_SLIP'
      ) ||
      filesToParse.some(
        (f) => f.doc_role === 'RECEIPT' || f.doc_role === 'BANK_SLIP'
      );

    // Automatic settlement when a Receipt/Bank Slip accompanies the Invoice
    if (hasPaymentProofAttachment) {
      const total = Number((paidVal + unpaidVal).toFixed(2));
      if (total > 0) {
        paidVal = total;
        unpaidVal = 0;
      }
      if (!paymentDate && invoiceDate) paymentDate = invoiceDate;
      if (!invoiceDate && paymentDate) invoiceDate = paymentDate;
    }

    const inferredMode = inferSettlementMode({
      paid: paidVal,
      unpaid: unpaidVal,
      settlement_mode: res.draft.settlement_mode,
      refunded_amount: res.draft.refunded_amount,
    });

    // Smart Date Sync when Paid
    if (inferredMode === 'paid') {
      if (!paymentDate && invoiceDate) paymentDate = invoiceDate;
      if (!invoiceDate && paymentDate) invoiceDate = paymentDate;
    } else if (inferredMode === 'unpaid') {
      paymentDate = '';
    }

    const emailTextVal =
      res.draft.email_text ||
      (intakeEmailText.trim() ? intakeEmailText.trim() : null);

    setEditingDraft({
      ...baseBlank,
      ...res.draft,
      id: '',
      cost_center:
        (res.draft.cost_center || '').trim() || DEFAULT_ACCOUNTING_COST_CENTER,
      entry_type: res.draft.entry_type || '',
      main_category: res.draft.main_category || '',
      sub_category: res.draft.sub_category || '',
      receiver_vendor: resolvedVendor,
      requested_by:
        (res.draft.requested_by || '').trim() ||
        DEFAULT_ACCOUNTING_REQUESTED_BY,
      approved_by:
        (res.draft.approved_by || '').trim() || DEFAULT_ACCOUNTING_APPROVED_BY,
      paid: paidVal,
      unpaid: unpaidVal,
      date_of_invoice: invoiceDate,
      payment_date: paymentDate,
      attachments: serverAttachments,
      attachment_id: serverAttachments[0]?.attachment_id ?? null,
      attachment_filename: serverAttachments[0]?.filename ?? null,
      attachment_mime_type: serverAttachments[0]?.mime_type ?? null,
      email_text: emailTextVal,
      detected_vendor_hint: vendorHint || null,
      documented: hasDoc ? 'Yes' : res.draft.documented || 'No',
    });

    paymentDateManuallyEditedRef.current = false;
    originalEntryDateRef.current = '';
    setSettlementMode(inferredMode);
    setDraftVendorHint(vendorHint || null);
    setDraftExtractedPreview(res.extracted_preview || intakeEmailText.trim());
    setDraftExtractionSource(res.extraction_source || 'local_free');
    setModalPreviewTab(
      serverAttachments.length > 0
        ? { kind: 'attachment', index: 0 }
        : { kind: 'email' }
    );
    setComplementaryError(null);
    setDraftWarnings(res.warnings || []);
    setDraftReconciliation(res.reconciliation || null);
    setSettlingMatchEntryId(null);
    setSaveEntryError(null);
    setAddingLookupField(null);
    setIsEditModalOpen(true);
  };

  const openManualAddModal = () => {
    const blank = createBlankAccountingEntry();
    paymentDateManuallyEditedRef.current = false;
    originalEntryDateRef.current = '';
    setEditingDraft(blank);
    setSettlementMode('paid');
    setDraftVendorHint(null);
    setDraftExtractedPreview('');
    setDraftExtractionSource(null);
    setModalPreviewTab({ kind: 'attachment', index: 0 });
    setComplementaryError(null);
    setDraftWarnings([]);
    setDraftReconciliation(null);
    setSettlingMatchEntryId(null);
    setSaveEntryError(null);
    setAddingLookupField(null);
    setIsEditModalOpen(true);
  };

  const openEditRowModal = (entry: AccountingEntryRecord) => {
    const inferredMode = inferSettlementMode(entry);
    const normalizedInvoiceDate = normalizeDateIso(entry.date_of_invoice || '');
    const normalizedRefundDate =
      inferredMode === 'refunded'
        ? normalizeDateIso(entry.refund_date || entry.payment_date || '')
        : '';
    const normalizedPaymentDate =
      inferredMode === 'refunded'
        ? normalizedRefundDate
        : inferredMode === 'unpaid'
        ? ''
        : normalizeDateIso(entry.payment_date || '');
    paymentDateManuallyEditedRef.current = false;
    originalEntryDateRef.current =
      normalizeDateIso(entry.entry_date || '') ||
      normalizeDateIso(entry.created_at || '');
    const cloned: AccountingEntryRecord = {
      ...entry,
      date_of_invoice: normalizedInvoiceDate,
      payment_date: normalizedPaymentDate,
      refund_date: normalizedRefundDate,
      attachments: Array.isArray(entry.attachments) ? [...entry.attachments] : [],
    };
    setEditingDraft(cloned);
    setSettlementMode(inferredMode);
    setDraftVendorHint(cloned.detected_vendor_hint || null);
    setDraftExtractedPreview(cloned.email_text || '');
    setDraftExtractionSource(null);
    setModalPreviewTab(
      cloned.attachments.length > 0
        ? { kind: 'attachment', index: 0 }
        : { kind: 'email' }
    );
    setComplementaryError(null);
    setDraftWarnings([]);
    setDraftReconciliation(null);
    setSettlingMatchEntryId(null);
    setSaveEntryError(null);
    setAddingLookupField(null);
    setIsEditModalOpen(true);
  };

  // 1-Click Reconciliation: Attach proof to existing open Unpaid row & settle in-place
  const handleSettleMatchedOpenEntry = async (
    match: AccountingReconciliationMatch
  ) => {
    setSettlingMatchEntryId(match.entry_id);
    setSaveEntryError(null);

    const readyAttachments = (editingDraft.attachments || []).map((a) => ({
      attachment_id: a.attachment_id,
      filename: a.filename,
      mime_type: a.mime_type,
      doc_role: a.doc_role,
      uploaded_at: a.uploaded_at || null,
    }));

    const res = await settleAccountingEntryWithProof(
      {
        entry_id: match.entry_id,
        transaction_id: editingDraft.transaction_id || '',
        payment_date:
          editingDraft.payment_date || editingDraft.date_of_invoice || '',
        ready_attachments: readyAttachments,
        email_text: editingDraft.email_text || draftExtractedPreview || '',
      },
      {
        name: actorName,
        email: actorEmail,
        role: actorRole,
      }
    );

    setSettlingMatchEntryId(null);

    if (!res.ok) {
      setSaveEntryError(
        res.error || 'تعذر إلحاق المستند بالفاتورة المفتوحة وتسديدها.'
      );
      return;
    }

    setIsEditModalOpen(false);
    setDraftReconciliation(null);
    setIntakeFiles([]);
    setIntakeEmailText('');
    if (fileInputRef.current) fileInputRef.current.value = '';

    showToast(
      'success',
      `تم إلحاق المستند بالفاتورة المفتوحة (${match.invoice_no || match.description || 'القيد'}) وتسديدها بنجاح دون إنشاء صف مكرر.`
    );
    await loadEntries();
  };

  const openStandaloneAttachmentsModal = (
    entry: AccountingEntryRecord,
    initialTab?: PreviewActiveTab
  ) => {
    const cloned: AccountingEntryRecord = {
      ...entry,
      attachments: Array.isArray(entry.attachments) ? [...entry.attachments] : [],
    };
    setPreviewEntryModal(cloned);
    setStandaloneUploadError(null);
    setStandaloneUploadRole(
      cloned.attachments.some((a) => a.doc_role === 'INVOICE')
        ? 'RECEIPT'
        : 'INVOICE'
    );
    if (initialTab) {
      setStandalonePreviewTab(initialTab);
    } else if (cloned.attachments.length > 0) {
      setStandalonePreviewTab({ kind: 'attachment', index: 0 });
    } else {
      setStandalonePreviewTab({ kind: 'email' });
    }
  };

  const openQuickSettleModal = (entry: AccountingEntryRecord) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    setQuickSettleEntry(entry);
    setQuickSettleDate(entry.date_of_invoice || todayIso);
    setQuickSettleTransactionId(entry.transaction_id || '');
    setQuickSettleEmailText('');
    setQuickSettleReceiptFile(null);
    setQuickSettleDocRole('RECEIPT');
    setQuickSettleError(null);
  };

  const handleSelectQuickSettleFile = async (file: File | null) => {
    if (!file) return;
    setQuickSettleError(null);
    const res = await validateAndReadQueuedFile(file, quickSettleDocRole);
    if (!res.ok) {
      setQuickSettleError(res.error);
      return;
    }
    setQuickSettleReceiptFile(res.item);
    if (quickSettleFileInputRef.current) {
      quickSettleFileInputRef.current.value = '';
    }
  };

  const handleConfirmQuickSettle = async () => {
    if (!quickSettleEntry) return;
    setIsQuickSettling(true);
    setQuickSettleError(null);

    const todayIso = new Date().toISOString().slice(0, 10);
    const fallbackPayDate =
      quickSettleDate || quickSettleEntry.date_of_invoice || todayIso;

    const res = await settleAccountingEntryWithProof(
      {
        entry_id: quickSettleEntry.id,
        payment_date: fallbackPayDate,
        transaction_id: quickSettleTransactionId.trim(),
        email_text: quickSettleEmailText.trim(),
        files: quickSettleReceiptFile
          ? [
              {
                filename: quickSettleReceiptFile.filename,
                mime_type: quickSettleReceiptFile.mime_type,
                file_base64: quickSettleReceiptFile.base64,
                doc_role: quickSettleDocRole,
              },
            ]
          : undefined,
      },
      {
        name: actorName,
        email: actorEmail,
        role: actorRole,
      }
    );
    setIsQuickSettling(false);

    if (!res.ok) {
      setQuickSettleError(res.error || 'تعذر تسجيل السداد في الخادم.');
      return;
    }

    const settledAmount = Number(
      (
        Number(quickSettleEntry.paid || 0) +
        Number(quickSettleEntry.unpaid || 0)
      ).toFixed(2)
    );
    const hadProof = Boolean(
      quickSettleReceiptFile || quickSettleEmailText.trim()
    );

    setQuickSettleEntry(null);
    setQuickSettleReceiptFile(null);
    setQuickSettleEmailText('');
    setQuickSettleTransactionId('');

    showToast(
      'success',
      hadProof
        ? `تم قراءة الإيصال وإلحاقه وتسديد القيد (${formatAccountingMoney(
            settledAmount,
            quickSettleEntry.currency
          )}) بنجاح${res.extracted_transaction_id ? ` · TX: ${res.extracted_transaction_id}` : ''}.`
        : `تم تسجيل سداد القيد بالكامل (${formatAccountingMoney(
            settledAmount,
            quickSettleEntry.currency
          )}) بنجاح.`
    );
    await loadEntries();
  };

  const inferEditModalDefaultRole = (): AccountingDocRole =>
    editingDraft.attachments.some((a) => a.doc_role === 'INVOICE')
      ? 'RECEIPT'
      : 'INVOICE';

  // Global Smart Clipboard Paste Listener (Ctrl+V / Cmd+V for screenshots)
  useEffect(() => {
    if (!isAuthorized) return;

    const handleWindowPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items || items.length === 0) return;

      let imageItem: DataTransferItem | null = null;
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item && item.type && item.type.toLowerCase().startsWith('image/')) {
          imageItem = item;
          break;
        }
      }

      // Text-only clipboard: do not intercept so normal text pasting works everywhere
      if (!imageItem) return;

      const pastedFile = imageItem.getAsFile();
      if (!pastedFile) return;

      e.preventDefault();

      const target: 'intake' | 'edit_modal' | 'standalone_modal' =
        isEditModalOpen
          ? 'edit_modal'
          : previewEntryModal
          ? 'standalone_modal'
          : 'intake';

      if (target === 'intake') {
        setActiveSection('expenses');
        setIsIntakeOpen(true);
      }

      const ext = (pastedFile.type.split('/')[1] || 'png').replace(/[^a-z0-9]/gi, '') || 'png';
      setPendingCropPayload({
        file: pastedFile,
        dataUrl: null,
        filename:
          pastedFile.name && pastedFile.name.trim()
            ? pastedFile.name
            : `screenshot_invoice_${Date.now()}.${ext}`,
        target,
        replaceLocalId: null,
      });
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [isAuthorized, isEditModalOpen, previewEntryModal]);

  const handleManualClipboardPaste = async (
    target: 'intake' | 'edit_modal' | 'standalone_modal' = 'intake'
  ) => {
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.read === 'function'
      ) {
        const clipboardItems = await navigator.clipboard.read();
        for (const clipItem of clipboardItems) {
          const imageType = clipItem.types.find((t) =>
            t.toLowerCase().startsWith('image/')
          );
          if (imageType) {
            const blob = await clipItem.getType(imageType);
            const ext =
              (imageType.split('/')[1] || 'png').replace(/[^a-z0-9]/gi, '') || 'png';
            if (target === 'intake') {
              setActiveSection('expenses');
              setIsIntakeOpen(true);
            }
            setPendingCropPayload({
              file: blob,
              dataUrl: null,
              filename: `screenshot_invoice_${Date.now()}.${ext}`,
              target,
              replaceLocalId: null,
            });
            return;
          }
        }
        showToast(
          'success',
          'لا توجد صورة في الحافظة حالياً — انسخ لقطة شاشة ثم اضغط Ctrl + V مباشرةً.'
        );
        return;
      }
    } catch {
      // Clipboard API permission blocked or unsupported in iframe — guide user cleanly
    }
    showToast('success', 'اضغط Ctrl + V مباشرةً للصق لقطة الشاشة وقصّها');
  };

  const handleConfirmQuickCrop = async (
    croppedFile: File,
    instantParse: boolean
  ) => {
    const payload = pendingCropPayload;
    setPendingCropPayload(null);
    if (!payload) return;

    if (payload.target === 'edit_modal' || payload.target === 'standalone_modal') {
      await handleUploadComplementaryFile(croppedFile, payload.target);
      return;
    }

    const existingItem = payload.replaceLocalId
      ? intakeFiles.find((f) => f.localId === payload.replaceLocalId)
      : undefined;

    const validated = await validateAndReadQueuedFile(
      croppedFile,
      existingItem?.doc_role || 'AUTO'
    );
    if (!validated.ok) {
      setIntakeError(validated.error);
      return;
    }

    const nextFiles: IntakeQueuedFile[] = payload.replaceLocalId
      ? intakeFiles.map((f) =>
          f.localId === payload.replaceLocalId
            ? { ...validated.item, localId: payload.replaceLocalId }
            : f
        )
      : [...intakeFiles, validated.item];

    setIntakeError(null);
    setIntakeFiles(nextFiles);
    setIsIntakeOpen(true);

    if (instantParse) {
      void handleRunSmartParse(nextFiles);
    } else {
      showToast(
        'success',
        payload.replaceLocalId
          ? 'تم قص وتحديث الصورة بنجاح.'
          : 'تم قص وإرفاق الفاتورة في محطة الإدخال بنجاح.'
      );
    }
  };

  // Upload Complementary Attachment inside Edit Modal OR Standalone Preview Modal
  const handleUploadComplementaryFile = async (
    file: File | null,
    target: 'edit_modal' | 'standalone_modal'
  ) => {
    if (!file) return;
    const chosenRole =
      target === 'edit_modal'
        ? inferEditModalDefaultRole()
        : standaloneUploadRole;
    const validated = await validateAndReadQueuedFile(file, chosenRole);

    if (!validated.ok) {
      if (target === 'edit_modal') {
        setComplementaryError(validated.error);
      } else {
        setStandaloneUploadError(validated.error);
      }
      return;
    }

    if (target === 'edit_modal') {
      setComplementaryError(null);
      setIsUploadingComplementary(true);
    } else {
      setStandaloneUploadError(null);
      setIsUploadingStandaloneAtt(true);
    }

    const entryId =
      target === 'edit_modal'
        ? editingDraft.id || undefined
        : previewEntryModal?.id || undefined;

    const uploadRes = await uploadAccountingAttachment({
      filename: validated.item.filename,
      mime_type: validated.item.mime_type,
      file_base64: validated.item.base64,
      doc_role: chosenRole,
      entry_id: entryId,
    });

    if (target === 'edit_modal') {
      setIsUploadingComplementary(false);
      if (complementaryFileInputRef.current) {
        complementaryFileInputRef.current.value = '';
      }
    } else {
      setIsUploadingStandaloneAtt(false);
      if (standaloneFileInputRef.current) {
        standaloneFileInputRef.current.value = '';
      }
    }

    if (!uploadRes.ok || !uploadRes.attachment) {
      const msg = uploadRes.error || 'تعذر رفع المستند المكمل.';
      if (target === 'edit_modal') setComplementaryError(msg);
      else setStandaloneUploadError(msg);
      return;
    }

    const newAtt: AccountingAttachmentItem = {
      ...uploadRes.attachment,
      local_data_url: validated.item.dataUrl,
    };

    if (target === 'edit_modal') {
      const wasCoreEmpty =
        Number(editingDraft.paid || 0) === 0 &&
        Number(editingDraft.unpaid || 0) === 0 &&
        !String(editingDraft.invoice_no || '').trim();

      setEditingDraft((prev) => {
        const nextList = [...(prev.attachments || []), newAtt];
        const nextIdx = nextList.length - 1;
        setModalPreviewTab({ kind: 'attachment', index: nextIdx });
        return {
          ...prev,
          attachments: nextList,
          attachment_id: nextList[0]?.attachment_id ?? prev.attachment_id,
          attachment_filename:
            nextList[0]?.filename ?? prev.attachment_filename,
          attachment_mime_type:
            nextList[0]?.mime_type ?? prev.attachment_mime_type,
          documented: 'Yes',
        };
      });

      const isPaymentProofUpload =
        chosenRole === 'RECEIPT' || chosenRole === 'BANK_SLIP';
      const shouldMergeReceiptProof =
        isPaymentProofUpload &&
        (!String(editingDraft.transaction_id || '').trim() ||
          Number(editingDraft.unpaid || 0) > 0 ||
          !String(editingDraft.payment_date || '').trim());

      if (wasCoreEmpty || shouldMergeReceiptProof) {
        void runModalVisionExtractionOnFiles(
          [
            {
              filename: validated.item.filename,
              mime_type: validated.item.mime_type,
              file_base64: validated.item.base64,
              doc_role: chosenRole,
            },
          ],
          false,
          chosenRole
        );
      } else {
        showToast(
          'success',
          `تم إرفاق المستند المكمل (${getAccountingDocRoleMeta(newAtt.doc_role).shortAr}) للقيد.`
        );
      }
    } else if (previewEntryModal) {
      const nextList = [...(previewEntryModal.attachments || []), newAtt];
      const updatedEntry: AccountingEntryRecord = {
        ...previewEntryModal,
        attachments: nextList,
        attachment_id: nextList[0]?.attachment_id ?? previewEntryModal.attachment_id,
        attachment_filename:
          nextList[0]?.filename ?? previewEntryModal.attachment_filename,
        attachment_mime_type:
          nextList[0]?.mime_type ?? previewEntryModal.attachment_mime_type,
        documented: 'Yes',
      };
      const saveRes = await upsertAccountingEntry(updatedEntry, {
        name: actorName,
        email: actorEmail,
        role: actorRole,
      });
      if (!saveRes.ok) {
        setStandaloneUploadError(
          saveRes.error || 'تم رفع الملف ولكن تعذر ربطه بالقيد.'
        );
        return;
      }
      setPreviewEntryModal(updatedEntry);
      setStandalonePreviewTab({
        kind: 'attachment',
        index: nextList.length - 1,
      });
      showToast(
        'success',
        `تم إرفاق وحفظ المستند المكمل (${getAccountingDocRoleMeta(newAtt.doc_role).shortAr}) بنجاح.`
      );
      await loadEntries();
    }
  };

  // Upload one or more scanned / QR-received files as complementary documents
  const uploadScannedComplementaryBatch = async (
    items: Array<{
      filename: string;
      mime_type: string;
      base64: string;
      dataUrl: string;
      doc_role: AccountingDocRole;
    }>,
    target: 'edit_modal' | 'standalone_modal'
  ) => {
    if (items.length === 0) return;
    if (target === 'edit_modal') {
      setComplementaryError(null);
      setIsUploadingComplementary(true);
    } else {
      setStandaloneUploadError(null);
      setIsUploadingStandaloneAtt(true);
    }

    const entryId =
      target === 'edit_modal'
        ? editingDraft.id || undefined
        : previewEntryModal?.id || undefined;
    const fallbackRole =
      target === 'edit_modal'
        ? inferEditModalDefaultRole()
        : standaloneUploadRole;

    const uploadedItems: AccountingAttachmentItem[] = [];
    for (const item of items) {
      const effectiveRole =
        item.doc_role && item.doc_role !== 'AUTO'
          ? item.doc_role
          : fallbackRole;
      const uploadRes = await uploadAccountingAttachment({
        filename: item.filename,
        mime_type: item.mime_type,
        file_base64: item.base64,
        doc_role: effectiveRole,
        entry_id: entryId,
      });

      if (!uploadRes.ok || !uploadRes.attachment) {
        const msg = uploadRes.error || 'تعذر رفع المستند الممسوح إلى الخادم.';
        if (target === 'edit_modal') setComplementaryError(msg);
        else setStandaloneUploadError(msg);
      } else {
        uploadedItems.push({
          ...uploadRes.attachment,
          local_data_url: item.dataUrl,
        });
      }
    }

    if (target === 'edit_modal') {
      setIsUploadingComplementary(false);
    } else {
      setIsUploadingStandaloneAtt(false);
    }

    if (uploadedItems.length === 0) return;

    if (target === 'edit_modal') {
      const wasCoreEmpty =
        Number(editingDraft.paid || 0) === 0 &&
        Number(editingDraft.unpaid || 0) === 0 &&
        !String(editingDraft.invoice_no || '').trim();

      setEditingDraft((prev) => {
        const nextList = [...(prev.attachments || []), ...uploadedItems];
        setModalPreviewTab({
          kind: 'attachment',
          index: nextList.length - 1,
        });
        return {
          ...prev,
          attachments: nextList,
          attachment_id: nextList[0]?.attachment_id ?? prev.attachment_id,
          attachment_filename:
            nextList[0]?.filename ?? prev.attachment_filename,
          attachment_mime_type:
            nextList[0]?.mime_type ?? prev.attachment_mime_type,
          documented: 'Yes',
        };
      });

      const uploadedHasPaymentProof = uploadedItems.some(
        (u) => u.doc_role === 'RECEIPT' || u.doc_role === 'BANK_SLIP'
      );
      const shouldMergeReceiptProof =
        uploadedHasPaymentProof &&
        (!String(editingDraft.transaction_id || '').trim() ||
          Number(editingDraft.unpaid || 0) > 0 ||
          !String(editingDraft.payment_date || '').trim());
      const primaryUploadedRole: AccountingDocRole = uploadedHasPaymentProof
        ? uploadedItems.find(
            (u) => u.doc_role === 'RECEIPT' || u.doc_role === 'BANK_SLIP'
          )?.doc_role || 'RECEIPT'
        : uploadedItems[0]?.doc_role || 'AUTO';

      if (wasCoreEmpty || shouldMergeReceiptProof) {
        void runModalVisionExtractionOnFiles(
          items.map((it) => ({
            filename: it.filename,
            mime_type: it.mime_type,
            file_base64: it.base64,
            doc_role: it.doc_role || 'AUTO',
          })),
          false,
          primaryUploadedRole
        );
      } else {
        showToast(
          'success',
          `تم إرفاق ${uploadedItems.length} مستند ممسوح للقيد بنجاح.`
        );
      }
    } else if (previewEntryModal) {
      const nextList = [
        ...(previewEntryModal.attachments || []),
        ...uploadedItems,
      ];
      const updatedEntry: AccountingEntryRecord = {
        ...previewEntryModal,
        attachments: nextList,
        attachment_id:
          nextList[0]?.attachment_id ?? previewEntryModal.attachment_id,
        attachment_filename:
          nextList[0]?.filename ?? previewEntryModal.attachment_filename,
        attachment_mime_type:
          nextList[0]?.mime_type ?? previewEntryModal.attachment_mime_type,
        documented: 'Yes',
      };
      const saveRes = await upsertAccountingEntry(updatedEntry, {
        name: actorName,
        email: actorEmail,
        role: actorRole,
      });
      if (!saveRes.ok) {
        setStandaloneUploadError(
          saveRes.error || 'تم رفع المستند الممسوح ولكن تعذر ربطه بالقيد.'
        );
        return;
      }
      setPreviewEntryModal(updatedEntry);
      setStandalonePreviewTab({
        kind: 'attachment',
        index: nextList.length - 1,
      });
      showToast(
        'success',
        `تم مسح وإرفاق ${uploadedItems.length} مستند مكمّل وحفظه بالقيد بنجاح.`
      );
      await loadEntries();
    }
  };

  // Detect touch mobile/tablet vs desktop for unified smart camera button
  const isTouchMobileOrTabletDevice = (): boolean => {
    if (typeof window === 'undefined') return false;
    const coarsePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const ua = navigator.userAgent || '';
    const mobileUa = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua);
    const touchCompact =
      (navigator.maxTouchPoints || 0) > 0 && window.innerWidth <= 1024;
    return coarsePointer || mobileUa || touchCompact;
  };

  // Trigger Native Rear Camera (`capture="environment"`) for any accounting target
  const triggerNativeCameraScan = (target: ScanTargetContext) => {
    cameraTargetRef.current = target;
    if (cameraCaptureInputRef.current) {
      cameraCaptureInputRef.current.value = '';
      cameraCaptureInputRef.current.click();
    }
  };

  // Unified Smart Camera Button: native rear camera on mobile/tablet, QR handoff on desktop
  const handleSmartCameraScan = (target: ScanTargetContext) => {
    if (isTouchMobileOrTabletDevice()) {
      triggerNativeCameraScan(target);
    } else {
      setQrScanModalTarget(target);
    }
  };

  const getInitialDocRoleForTarget = (
    target: ScanTargetContext
  ): AccountingDocRole => {
    if (target === 'quick_settle') return quickSettleDocRole;
    if (target === 'edit_modal') return inferEditModalDefaultRole();
    if (target === 'standalone_modal') return standaloneUploadRole;
    return 'AUTO';
  };

  // Merge extracted data into MODAL 1 cleanly:
  // - Never violates Zero-Guessing on Cost Center / Requested By / Approved By
  // - When extracting from a RECEIPT / BANK_SLIP: preserves existing invoice_no & date_of_invoice,
  //   populates transaction_id & payment_date from the receipt, and auto-switches to Paid!
  const applyVisionDraftToEditingModal = (
    extracted: Partial<AccountingEntryRecord>,
    detectedHint: string | null,
    extractedTextSummary: string | undefined,
    overwriteExisting: boolean,
    sourceDocRole?: AccountingDocRole
  ) => {
    const rawVendor = String(extracted.receiver_vendor || '').trim();
    let vendorHint = String(
      detectedHint || extracted.detected_vendor_hint || ''
    ).trim();
    const matchedLookupVendor = rawVendor
      ? lookups.receiver_vendor.find(
          (v) => v.toLowerCase() === rawVendor.toLowerCase()
        )
      : undefined;
    let resolvedVendor = '';
    if (rawVendor && rawVendor.toLowerCase() !== 'other') {
      resolvedVendor = matchedLookupVendor || rawVendor;
      if (!matchedLookupVendor) {
        setLookups((prev) => {
          if (
            prev.receiver_vendor.some(
              (v) => v.toLowerCase() === rawVendor.toLowerCase()
            )
          ) {
            return prev;
          }
          return {
            ...prev,
            receiver_vendor: [...prev.receiver_vendor, rawVendor],
          };
        });
      }
      if (vendorHint.toLowerCase() === resolvedVendor.toLowerCase()) {
        vendorHint = '';
      }
    } else if (rawVendor.toLowerCase() === 'other' && vendorHint) {
      resolvedVendor = '';
    }

    const vPaid = Number(extracted.paid || 0);
    const vUnpaid = Number(extracted.unpaid || 0);
    const hasVisionMoney = vPaid + vUnpaid > 0;
    const isReceiptSource =
      sourceDocRole === 'RECEIPT' || sourceDocRole === 'BANK_SLIP';

    setEditingDraft((prev) => {
      const prevTotal = Number(prev.paid || 0) + Number(prev.unpaid || 0);
      const prevHasMoney = prevTotal > 0;
      const draftAlreadyHasReceipt = (prev.attachments || []).some(
        (a) => a.doc_role === 'RECEIPT' || a.doc_role === 'BANK_SLIP'
      );

      let nextPaid =
        hasVisionMoney && (overwriteExisting || !prevHasMoney)
          ? vPaid
          : prev.paid;
      let nextUnpaid =
        hasVisionMoney && (overwriteExisting || !prevHasMoney)
          ? vUnpaid
          : prev.unpaid;

      // Harmonize Invoice + Receipt: a receipt/bank slip settles the entry automatically to Paid
      if (isReceiptSource || draftAlreadyHasReceipt) {
        const combinedTotal = Number(
          (
            (hasVisionMoney && (!prevHasMoney || isReceiptSource)
              ? vPaid + vUnpaid
              : prevTotal) || nextPaid + nextUnpaid
          ).toFixed(2)
        );
        if (combinedTotal > 0) {
          nextPaid = combinedTotal;
          nextUnpaid = 0;
        }
      }

      const nextCurrency =
        extracted.currency && (overwriteExisting || !prevHasMoney)
          ? extracted.currency
          : prev.currency || 'EUR';

      const prevInvNo = String(prev.invoice_no || '').trim();
      const extInvNo = String(extracted.invoice_no || '').trim();
      const extTxId = String(extracted.transaction_id || '').trim();

      let nextInvoiceNo = prevInvNo;
      let nextTransactionId = String(prev.transaction_id || '').trim();
      let nextInvoiceDate = String(prev.date_of_invoice || '').trim();
      let nextPaymentDate = String(prev.payment_date || '').trim();

      if (isReceiptSource) {
        // Keep Invoice No. & Date of Invoice untouched when already extracted from the Invoice
        if (!nextInvoiceNo && extInvNo && extInvNo !== extTxId) {
          nextInvoiceNo = extInvNo;
        }
        // Populate Transaction ID from receipt (falling back to extInvNo if it differs from invoice_no)
        if (extTxId) {
          nextTransactionId = extTxId;
        } else if (extInvNo && prevInvNo && extInvNo !== prevInvNo) {
          nextTransactionId = extInvNo;
        }
        // Populate Payment Date from receipt without clobbering Date of Invoice
        const receiptPayDate =
          String(extracted.payment_date || '').trim() ||
          String(extracted.date_of_invoice || '').trim();
        if (receiptPayDate) {
          nextPaymentDate = receiptPayDate;
        }
        if (!nextInvoiceDate && receiptPayDate) {
          nextInvoiceDate = receiptPayDate;
        }
      } else {
        nextInvoiceNo =
          extInvNo && (overwriteExisting || !prevInvNo) ? extInvNo : prevInvNo;
        nextTransactionId =
          extTxId && (overwriteExisting || !nextTransactionId)
            ? extTxId
            : nextTransactionId;
        nextInvoiceDate =
          extracted.date_of_invoice && (overwriteExisting || !nextInvoiceDate)
            ? extracted.date_of_invoice
            : nextInvoiceDate;
        nextPaymentDate =
          extracted.payment_date && (overwriteExisting || !nextPaymentDate)
            ? extracted.payment_date
            : nextPaymentDate;
      }

      const inferredMode: SettlementMode =
        isReceiptSource && nextPaid > 0
          ? 'paid'
          : inferSettlementMode({
              paid: nextPaid,
              unpaid: nextUnpaid,
            });
      if (inferredMode === 'paid') {
        if (!nextPaymentDate && nextInvoiceDate) nextPaymentDate = nextInvoiceDate;
        if (!nextInvoiceDate && nextPaymentDate) nextInvoiceDate = nextPaymentDate;
      } else if (inferredMode === 'unpaid' && (overwriteExisting || !prevHasMoney)) {
        nextPaymentDate = '';
      }

      setSettlementMode(inferredMode);

      return {
        ...prev,
        paid: nextPaid,
        unpaid: nextUnpaid,
        currency: nextCurrency,
        date_of_invoice: nextInvoiceDate,
        payment_date: nextPaymentDate,
        invoice_no: nextInvoiceNo,
        transaction_id: nextTransactionId,
        description:
          extracted.description &&
          ((overwriteExisting && !isReceiptSource) || !prev.description)
            ? extracted.description
            : prev.description,
        entry_type:
          extracted.entry_type &&
          ((overwriteExisting && !isReceiptSource) || !prev.entry_type)
            ? extracted.entry_type
            : prev.entry_type,
        main_category:
          extracted.main_category &&
          ((overwriteExisting && !isReceiptSource) || !prev.main_category)
            ? extracted.main_category
            : prev.main_category,
        sub_category:
          extracted.sub_category &&
          ((overwriteExisting && !isReceiptSource) || !prev.sub_category)
            ? extracted.sub_category
            : prev.sub_category,
        receiver_vendor:
          resolvedVendor &&
          ((overwriteExisting && !isReceiptSource) || !prev.receiver_vendor)
            ? resolvedVendor
            : prev.receiver_vendor,
        detected_vendor_hint: vendorHint || prev.detected_vendor_hint || null,
        // Never overwrite or guess Cost Center / Requested By / Approved By
        cost_center: prev.cost_center,
        requested_by: prev.requested_by,
        approved_by: prev.approved_by,
      };
    });

    if (vendorHint) {
      setDraftVendorHint(vendorHint);
    }
    if (extractedTextSummary && !draftExtractedPreview) {
      setDraftExtractedPreview(extractedTextSummary);
    }
  };

  const runModalVisionExtractionOnFiles = async (
    files: Array<{
      filename: string;
      mime_type: string;
      file_base64: string;
      doc_role: AccountingDocRole;
    }>,
    overwriteExisting: boolean,
    sourceDocRole?: AccountingDocRole
  ) => {
    setIsExtractingModalAtt(true);
    setComplementaryError(null);
    // Strict Local Free OCR First — Gemini Fallback Only on Failure
    const res = await parseAccountingIntake({
      files,
      email_text: editingDraft.email_text || '',
      lookups,
    });
    setIsExtractingModalAtt(false);

    if (!res.ok || !res.draft) {
      if (overwriteExisting) {
        setComplementaryError(
          res.error || 'تعذر استخراج البيانات من هذا المرفق تلقائياً.'
        );
      } else {
        showToast(
          'success',
          'تم إرفاق المستند للقيد بنجاح (يمكنك تعبئة الحقول أو الضغط على إعادة قراءة ذكية عميقة).'
        );
      }
      return;
    }

    const usedSource: AccountingExtractionSource =
      res.extraction_source || 'local_free';
    setDraftExtractionSource(usedSource);
    if (res.reconciliation) {
      setDraftReconciliation(res.reconciliation);
    }

    const effectiveSourceRole =
      sourceDocRole ||
      (files.length === 1 ? files[0].doc_role : undefined);

    applyVisionDraftToEditingModal(
      res.draft,
      res.detected_vendor_hint || null,
      res.extracted_preview,
      overwriteExisting,
      effectiveSourceRole
    );
    showToast(
      'success',
      effectiveSourceRole === 'RECEIPT' || effectiveSourceRole === 'BANK_SLIP'
        ? '✅ تم دمج بيانات إيصال السداد (رقم العملية وتاريخ الدفع) وتحديث حالة القيد إلى «مسدد» مع الحفاظ على بيانات الفاتورة!'
        : usedSource === 'gemini_fallback'
        ? '✨ تم إرفاق المستند واستخراج بياناته عبر المحرك البصري الاحتياطي (Fallback)!'
        : '⚡ تم إرفاق المستند واستخراج بياناته تلقائياً بالمحرك المحلي المجاني ($0)!'
    );
  };

  const getCodedAttachmentDisplayName = (
    entryForm: Partial<AccountingEntryRecord>,
    att: AccountingAttachmentItem,
    idx: number
  ): string => {
    const hasEntryContext = Boolean(
      String(entryForm.receiver_vendor || '').trim() ||
        String(entryForm.description || '').trim() ||
        String(entryForm.date_of_invoice || entryForm.payment_date || '').trim()
    );
    if (!hasEntryContext) {
      return att.filename;
    }
    return buildCodedAttachmentName(entryForm, att.filename, idx, att.doc_role);
  };

  const handleExtractActiveAttachmentInModal = async (
    att: AccountingAttachmentItem,
    mode: 'reparse' | 'deep' = 'deep'
  ) => {
    setIsExtractingModalAtt(true);
    setComplementaryError(null);

    const activeId = String(att.attachment_id || '').trim();
    const allSavedAttachmentIds = Array.from(
      new Set(
        [
          activeId,
          ...(editingDraft.attachments || []).map((a) =>
            String(a.attachment_id || '').trim()
          ),
        ].filter(Boolean)
      )
    );

    const prevSnapshot = editingDraft;
    const res = await extractAccountingFromAttachment(att, {
      lookups,
      email_text: editingDraft.email_text || '',
      allAttachmentIds: allSavedAttachmentIds,
      mode,
    });
    setIsExtractingModalAtt(false);

    if (!res.ok || !res.draft) {
      setComplementaryError(
        res.error || 'تعذر إتمام القراءة الذكية العميقة لهذا المرفق.'
      );
      return;
    }

    setDraftExtractionSource(
      res.extraction_source ||
        (res.used_deep_vision ? 'gemini_fallback' : 'local_free')
    );
    if (res.reconciliation) {
      setDraftReconciliation(res.reconciliation);
    }

    // Count how many missing/zero/updated fields were enriched by the deep read
    const d = res.draft;
    let enrichedFields = 0;
    if (Number(d.paid || 0) > 0 && Number(d.paid || 0) !== Number(prevSnapshot.paid || 0)) {
      enrichedFields += 1;
    }
    if (Number(d.unpaid || 0) > 0 && Number(d.unpaid || 0) !== Number(prevSnapshot.unpaid || 0)) {
      enrichedFields += 1;
    }
    const textFields: Array<keyof AccountingEntryRecord> = [
      'transaction_id',
      'invoice_no',
      'date_of_invoice',
      'payment_date',
      'receiver_vendor',
      'description',
      'currency',
      'main_category',
      'sub_category',
      'entry_type',
    ];
    for (const key of textFields) {
      const incoming = String(d[key] ?? '').trim();
      const existing = String(prevSnapshot[key] ?? '').trim();
      if (incoming && incoming.toLowerCase() !== 'other' && incoming !== existing) {
        enrichedFields += 1;
      }
    }

    applyVisionDraftToEditingModal(
      res.draft,
      res.detected_vendor_hint || null,
      res.extracted_text_summary,
      true,
      att.doc_role
    );

    // Apply backend coded_attachments names if returned
    if (Array.isArray(res.coded_attachments) && res.coded_attachments.length > 0) {
      const codedById = new Map<string, string>();
      res.coded_attachments.forEach((ca) => {
        const id = String(ca.attachment_id || '').trim();
        const name = String(ca.coded_filename || ca.filename || '').trim();
        if (id && name) codedById.set(id, name);
      });
      if (codedById.size > 0) {
        setEditingDraft((prev) => {
          const updatedAtts = (prev.attachments || []).map((a) => {
            const coded = codedById.get(String(a.attachment_id || '').trim());
            return coded ? { ...a, filename: coded } : a;
          });
          return {
            ...prev,
            attachments: updatedAtts,
            attachment_filename:
              updatedAtts[0]?.filename ?? prev.attachment_filename,
          };
        });
      }
    }

    showToast(
      'success',
      enrichedFields > 0
        ? `تمت القراءة الذكية العميقة وإثراء ${enrichedFields} ${
            enrichedFields === 1 ? 'حقل' : enrichedFields === 2 ? 'حقلين' : 'حقول'
          } بنجاح.`
        : 'تمت القراءة الذكية العميقة — جميع حقول القيد محدثة بالكامل.'
    );
  };

  const handleNativeCameraFileSelected = (file: File | null) => {
    if (!file) return;
    const target = cameraTargetRef.current;
    setPendingScanCapture({
      file,
      filename: file.name || `camera_scan_${Date.now()}.jpg`,
      target,
      initialRole: getInitialDocRoleForTarget(target),
    });
    if (cameraCaptureInputRef.current) {
      cameraCaptureInputRef.current.value = '';
    }
  };

  const buildQueuedItemFromScan = (
    result: EnhancedScanResult,
    docRole: AccountingDocRole
  ): IntakeQueuedFile => ({
    localId: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    filename: result.filename,
    mime_type: result.mime_type,
    size: result.size,
    base64: result.base64,
    dataUrl: result.dataUrl,
    doc_role: docRole,
  });

  const handleConfirmEnhancedScan = (
    result: EnhancedScanResult,
    docRole: AccountingDocRole,
    options: { runSmartParse?: boolean }
  ) => {
    if (!pendingScanCapture) return;
    const target = pendingScanCapture.target;
    setPendingScanCapture(null);

    if (target === 'intake') {
      const queued = buildQueuedItemFromScan(result, docRole);
      const nextFiles = [...intakeFiles, queued];
      setIntakeFiles(nextFiles);
      setIntakeError(null);
      if (options.runSmartParse) {
        void handleRunSmartParse(nextFiles);
      } else {
        showToast(
          'success',
          'تمت إضافة المستند الممسوح إلى محطة الإدخال الذكي بنجاح.'
        );
      }
      return;
    }

    if (target === 'quick_settle') {
      const effectiveRole: AccountingDocRole =
        docRole === 'BANK_SLIP' ? 'BANK_SLIP' : 'RECEIPT';
      setQuickSettleDocRole(effectiveRole);
      setQuickSettleReceiptFile(buildQueuedItemFromScan(result, effectiveRole));
      setQuickSettleError(null);
      showToast(
        'success',
        'تم تحسين وإرفاق إيصال السداد الممسوح — اضغط تأكيد لقراءته وتسجيل السداد.'
      );
      return;
    }

    void uploadScannedComplementaryBatch(
      [
        {
          filename: result.filename,
          mime_type: result.mime_type,
          base64: result.base64,
          dataUrl: result.dataUrl,
          doc_role: docRole,
        },
      ],
      target
    );
  };

  const handleConfirmScanAndCaptureAnother = (
    result: EnhancedScanResult,
    docRole: AccountingDocRole
  ) => {
    if (!pendingScanCapture) return;
    const queued = buildQueuedItemFromScan(result, docRole);
    setIntakeFiles((prev) => [...prev, queued]);
    setIntakeError(null);
    setPendingScanCapture(null);
    showToast(
      'success',
      'تم اعتماد الصفحة الممسوحة — يمكنك الآن تصوير الصفحة أو الإيصال التالي.'
    );
    window.setTimeout(() => {
      triggerNativeCameraScan('intake');
    }, 120);
  };

  const handleMobileQrFilesReceived = (files: MobileScanReceivedFile[]) => {
    const target = qrScanModalTarget;
    setQrScanModalTarget(null);
    if (!target || files.length === 0) return;

    if (target === 'intake') {
      const incomingQueued: IntakeQueuedFile[] = files.map((f, idx) => ({
        localId: `qr-${Date.now()}-${idx}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        filename: f.filename,
        mime_type: f.mime_type,
        size: f.size,
        base64: f.base64,
        dataUrl: f.dataUrl,
        doc_role: f.doc_role || 'AUTO',
      }));
      const nextFiles = [...intakeFiles, ...incomingQueued];
      setIntakeFiles(nextFiles);
      setIntakeError(null);
      showToast(
        'success',
        `تم استلام ${incomingQueued.length} ملف من كاميرا الموبايل — جاري الاستخراج الذكي بالـ OCR...`
      );
      void handleRunSmartParse(nextFiles);
      return;
    }

    if (target === 'quick_settle') {
      const first = files[0];
      const effectiveRole: AccountingDocRole =
        first.doc_role === 'BANK_SLIP' ? 'BANK_SLIP' : quickSettleDocRole;
      setQuickSettleDocRole(effectiveRole);
      setQuickSettleReceiptFile({
        localId: `qr-settle-${Date.now()}`,
        filename: first.filename,
        mime_type: first.mime_type,
        size: first.size,
        base64: first.base64,
        dataUrl: first.dataUrl,
        doc_role: effectiveRole,
      });
      setQuickSettleError(null);
      showToast(
        'success',
        'تم استلام إيصال السداد من كاميرا الموبايل وإلحاقه بنافذة السداد فوراً!'
      );
      return;
    }

    void uploadScannedComplementaryBatch(
      files.map((f) => ({
        filename: f.filename,
        mime_type: f.mime_type,
        base64: f.base64,
        dataUrl: f.dataUrl,
        doc_role: f.doc_role,
      })),
      target
    );
  };

  const handleRemoveDraftAttachment = (attachmentId: string) => {
    if (editingAttRoleId === attachmentId) {
      setEditingAttRoleId(null);
    }
    setEditingDraft((prev) => {
      const nextList = (prev.attachments || []).filter(
        (a) => a.attachment_id !== attachmentId
      );
      if (nextList.length > 0) {
        setModalPreviewTab({ kind: 'attachment', index: 0 });
      } else if (draftExtractedPreview || prev.email_text) {
        setModalPreviewTab({ kind: 'email' });
      }
      return {
        ...prev,
        attachments: nextList,
        attachment_id: nextList[0]?.attachment_id ?? null,
        attachment_filename: nextList[0]?.filename ?? null,
        attachment_mime_type: nextList[0]?.mime_type ?? null,
        documented:
          nextList.length > 0 || Boolean(prev.email_text?.trim())
            ? 'Yes'
            : 'No',
      };
    });
  };

  const handleUpdateDraftAttachmentRole = (
    attachmentId: string,
    nextRole: AccountingDocRole
  ) => {
    setEditingDraft((prev) => ({
      ...prev,
      attachments: (prev.attachments || []).map((att) =>
        att.attachment_id === attachmentId
          ? { ...att, doc_role: nextRole }
          : att
      ),
    }));
    setEditingAttRoleId(null);
  };

  const appendLookupOptionLocal = (
    prev: AccountingLookups,
    field: AccountingLookupField,
    val: string
  ): AccountingLookups => {
    const existing = prev[field] || [];
    if (existing.includes(val)) return prev;
    return {
      ...prev,
      [field]: [...existing, val],
    };
  };

  const handleAcceptVendorHint = async (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    const hint = (
      draftVendorHint ||
      editingDraft.detected_vendor_hint ||
      ''
    ).trim();
    if (!hint) return;

    // Immediate optimistic update so the user sees the vendor selected right away
    setLookups((prev) => appendLookupOptionLocal(prev, 'receiver_vendor', hint));
    setEditingDraft((prev) => ({
      ...prev,
      receiver_vendor: hint,
      detected_vendor_hint: '',
    }));
    setDraftVendorHint(null);

    setIsAddingVendorHint(true);
    const res = await addAccountingLookupOption('receiver_vendor', hint);
    setIsAddingVendorHint(false);

    if (res.ok) {
      if (res.lookups) {
        setLookups(
          appendLookupOptionLocal(res.lookups, 'receiver_vendor', hint)
        );
      }
      showToast('success', `تمت إضافة المورد «${hint}» إلى القائمة واعتماده.`);
    } else {
      showToast(
        'error',
        res.error ||
          `تم اختيار «${hint}» مؤقتاً في النموذج، لكن تعذر حفظه في قائمة الخادم.`
      );
    }
  };

  const handleSaveEntryModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveEntryError(null);
    setIsSavingEntry(true);

    const autoDocumented: 'Yes' | 'No' =
      (editingDraft.attachments || []).length > 0 ||
      Boolean(editingDraft.email_text?.trim())
        ? 'Yes'
        : 'No';

    const resolvedSettlementMode =
      settlementMode === 'refunded'
        ? 'REFUNDED'
        : settlementMode === 'unpaid'
        ? 'UNPAID'
        : settlementMode === 'partial'
        ? 'PARTIAL'
        : 'PAID';

    const cleanInvoiceDate = normalizeDateIso(editingDraft.date_of_invoice || '');
    const cleanRefundDate =
      settlementMode === 'refunded'
        ? normalizeDateIso(
            editingDraft.refund_date || editingDraft.payment_date || ''
          )
        : '';
    const cleanPaymentDate =
      settlementMode === 'refunded'
        ? cleanRefundDate
        : settlementMode === 'unpaid'
        ? ''
        : normalizeDateIso(editingDraft.payment_date || '');
    const cleanEntryDate =
      cleanInvoiceDate ||
      normalizeDateIso(editingDraft.entry_date || '') ||
      cleanPaymentDate;

    const baseEntryForNaming: Partial<AccountingEntryRecord> = {
      ...editingDraft,
      date_of_invoice: cleanInvoiceDate,
      entry_date: cleanEntryDate,
      payment_date: cleanPaymentDate,
      refund_date: cleanRefundDate,
    };

    const codedAttachments = (editingDraft.attachments || []).map((att, idx) => ({
      ...att,
      filename: getCodedAttachmentDisplayName(baseEntryForNaming, att, idx),
    }));

    const payloadEntry: AccountingEntryRecord = {
      ...editingDraft,
      settlement_mode: resolvedSettlementMode,
      unpaid:
        settlementMode === 'refunded' ? 0 : Number(editingDraft.unpaid || 0),
      refunded_amount:
        settlementMode === 'refunded'
          ? Number(editingDraft.refunded_amount || 0)
          : 0,
      date_of_invoice: cleanInvoiceDate,
      entry_date: cleanEntryDate,
      payment_date: cleanPaymentDate,
      refund_date: cleanRefundDate,
      documented: autoDocumented,
      attachments: codedAttachments,
      attachment_filename:
        codedAttachments[0]?.filename ?? editingDraft.attachment_filename,
    };

    const res = await upsertAccountingEntry(payloadEntry, {
      name: actorName,
      email: actorEmail,
      role: actorRole,
    });

    setIsSavingEntry(false);

    if (!res.ok) {
      setSaveEntryError(res.error || 'تعذر حفظ القيد المحاسبي في السجل.');
      return;
    }

    // Immediate local state merge so updated dates/amounts appear in the table instantaneously
    const committedEntry: AccountingEntryRecord = res.entry
      ? {
          ...res.entry,
          date_of_invoice: cleanInvoiceDate || res.entry.date_of_invoice,
          entry_date: cleanEntryDate || res.entry.entry_date,
          payment_date:
            settlementMode === 'refunded'
              ? cleanRefundDate || res.entry.payment_date
              : settlementMode === 'unpaid'
              ? ''
              : cleanPaymentDate || res.entry.payment_date,
          refund_date:
            settlementMode === 'refunded'
              ? cleanRefundDate || res.entry.refund_date
              : '',
        }
      : payloadEntry;

    if (committedEntry.id) {
      setEntries((prev) => {
        const exists = prev.some((r) => r.id === committedEntry.id);
        const nextList = exists
          ? prev.map((r) => (r.id === committedEntry.id ? committedEntry : r))
          : [committedEntry, ...prev];
        const sortedNext = sortAccountingEntriesByPrimaryDate(nextList);
        setSummary(computeAccountingSummary(sortedNext));
        return sortedNext;
      });
    }

    setIsEditModalOpen(false);
    // Clear smart intake inputs after saving a newly parsed draft
    if (!editingDraft.id) {
      setIntakeFiles([]);
      setIntakeEmailText('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
    showToast(
      'success',
      editingDraft.id
        ? 'تم تحديث القيد المحاسبي وحفظ التعديلات بنجاح.'
        : 'تم اعتماد وحفظ الصف المحاسبي الجديد في السجل بنجاح.'
    );
    await loadEntries();
  };

  const handleAddNewLookupValue = async (
    field: AccountingLookupField,
    e?: React.MouseEvent | React.KeyboardEvent
  ) => {
    e?.preventDefault();
    e?.stopPropagation();
    const val = newLookupInput.trim();
    if (!val) return;

    // Immediate optimistic update so the new option appears and is selected right away
    setLookups((prev) => appendLookupOptionLocal(prev, field, val));
    setEditingDraft((prev) => ({
      ...prev,
      [field]: val,
      ...(field === 'receiver_vendor' ? { detected_vendor_hint: '' } : {}),
    }));
    if (field === 'receiver_vendor') {
      setDraftVendorHint(null);
    }
    setAddingLookupField(null);
    setNewLookupInput('');

    setIsSavingLookup(true);
    const res = await addAccountingLookupOption(field, val);
    setIsSavingLookup(false);

    if (res.ok) {
      if (res.lookups) {
        setLookups(appendLookupOptionLocal(res.lookups, field, val));
      }
      showToast('success', `تمت إضافة «${val}» إلى القائمة وتحديدها تلقائياً.`);
    } else {
      showToast(
        'error',
        res.error ||
          `تم اختيار «${val}» مؤقتاً في النموذج، لكن تعذر حفظها في قائمة الخادم.`
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteEntry) return;
    setIsDeletingEntry(true);
    const res = await deleteAccountingEntry(pendingDeleteEntry.id);
    setIsDeletingEntry(false);

    if (!res.ok) {
      showToast('error', res.error || 'تعذر حذف القيد المحاسبي.');
      return;
    }

    setPendingDeleteEntry(null);
    showToast('success', 'تم حذف القيد المحاسبي من السجل.');
    await loadEntries();
  };

  // Inline Double-Click Cell Commit (Full 17-Column Mode)
  const commitInlineCellEdit = async (entry: AccountingEntryRecord) => {
    if (!inlineCell || inlineCell.entryId !== entry.id) return;
    const { field, value } = inlineCell;
    const prevRaw = String(entry[field] ?? '');
    setInlineCell(null);

    if (value === prevRaw) return;

    const updated: AccountingEntryRecord = { ...entry };
    if (field === 'paid' || field === 'unpaid') {
      const num = Number(value.replace(/,/g, ''));
      updated[field] = Number.isFinite(num) ? num : 0;
    } else if (field === 'documented') {
      updated.documented = value === 'Yes' ? 'Yes' : 'No';
    } else {
      (updated as unknown as Record<string, unknown>)[field] = value;
    }

    setIsSavingInlineCell(true);
    // Optimistic update
    setEntries((prev) => prev.map((r) => (r.id === entry.id ? updated : r)));
    const res = await upsertAccountingEntry(updated, {
      name: actorName,
      email: actorEmail,
      role: actorRole,
    });
    setIsSavingInlineCell(false);

    if (!res.ok) {
      showToast('error', res.error || 'تعذر حفظ تعديل الخلية.');
      await loadEntries();
    } else {
      showToast('success', 'تم حفظ تعديل الخلية فورياً.');
      await loadEntries();
    }
  };

  const handleExportExcel = async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yy = String(now.getFullYear()).slice(-2);
    const exportFileName = `GeneaLab_Management_Account_${dd}_${mm}_${yy}.xlsx`;

    const baseUrl = buildAccountingExportXlsxUrl(activeFilters);
    const sep = baseUrl.includes('?') ? '&' : '?';
    const exportUrl = `${baseUrl}${sep}t=${Date.now()}`;

    try {
      const resp = await fetch(exportUrl, {
        method: 'GET',
        cache: 'no-store',
      });
      if (!resp.ok) {
        showToast(
          'error',
          `تعذر تصدير ملف الإكسل من الخادم (HTTP ${resp.status}).`
        );
        return;
      }
      const blob = await resp.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = exportFileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    } catch {
      const a = document.createElement('a');
      a.href = exportUrl;
      a.download = exportFileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } finally {
      setIsExportingExcel(false);
    }
  };

  // Strict RBAC guard
  if (!isAuthorized) {
    return (
      <div className="bg-[#FAF7F2] rounded-2xl border border-[#D8C7B2] p-8 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-[#EFE7DA] border border-[#D8C7B2] text-[#D97757] mx-auto flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="text-base font-extrabold font-display text-[#1F1F1C]">
          صلاحية مقيدة — إدارة المحاسبة
        </h3>
        <p className="text-xs text-[#1F1F1C]/70 max-w-md mx-auto leading-relaxed">
          هذه اللوحة مخصصة حصرياً لصلاحيات المدير العام والمايسترو ومدير المحاسبة.
        </p>
      </div>
    );
  }

  const renderLookupSelectWithAdd = (
    label: string,
    field: AccountingLookupField,
    options: string[],
    value: string
  ) => {
    const isAddingThis = addingLookupField === field;
    const trimmedValue = (value || '').trim();
    const hasExactMatch = Boolean(trimmedValue) && options.includes(trimmedValue);

    return (
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F1F1C]/80">
          {label}
        </label>

        {!isAddingThis ? (
          <select
            value={trimmedValue}
            onChange={(e) => {
              if (e.target.value === '__ADD_NEW__') {
                setAddingLookupField(field);
                setNewLookupInput('');
                return;
              }
              setEditingDraft((prev) => ({ ...prev, [field]: e.target.value }));
            }}
            className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none text-xs font-semibold text-[#1F1F1C]"
          >
            <option value="">— اختر —</option>
            {trimmedValue && !hasExactMatch && (
              <option value={trimmedValue}>{trimmedValue}</option>
            )}
            {options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            <option value="__ADD_NEW__">➕ إضافة خيار جديد...</option>
          </select>
        ) : (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              autoFocus
              value={newLookupInput}
              onChange={(e) => setNewLookupInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  void handleAddNewLookupValue(field, e);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  setAddingLookupField(null);
                  setNewLookupInput('');
                }
              }}
              placeholder="اكتب القيمة الجديدة..."
              className="flex-1 min-w-0 min-h-[44px] sm:min-h-[38px] px-2.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#D97757] focus:outline-none text-xs text-[#1F1F1C]"
            />
            <button
              type="button"
              disabled={isSavingLookup || !newLookupInput.trim()}
              onClick={(e) => void handleAddNewLookupValue(field, e)}
              title="حفظ واختيار"
              className="min-h-[44px] sm:min-h-[38px] px-2.5 py-2 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3D] text-[#FAF6EE] text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
            >
              {isSavingLookup ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setAddingLookupField(null);
                setNewLookupInput('');
              }}
              title="إلغاء"
              className="min-h-[44px] sm:min-h-[38px] px-2 py-2 rounded-xl bg-[#EFE7DA] hover:bg-[#D8C7B2]/60 text-[#1F1F1C] text-xs cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      data-testid="smart-accounting-workspace"
      className="space-y-5 text-right"
    >
      {/* Inline Toast Banner */}
      {toastBanner && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-bold ${
            toastBanner.type === 'success'
              ? 'bg-[#EEF6F1] border-[#2D6A4F]/35 text-[#1B4332]'
              : 'bg-[#FDF2EE] border-[#D97757]/45 text-[#8A2C12]'
          }`}
        >
          <div className="flex items-center gap-2">
            {toastBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#D97757] shrink-0" />
            )}
            <span>{toastBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastBanner(null)}
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
            aria-label="إغلاق الإشعار"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* =====================================================================
          1. WORKSPACE HEADER BAR + INTEGRATED ARCHITECTURAL DUAL-LEDGER SWITCHER
         ===================================================================== */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        {/* Right: Title & Icon */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] text-[#C26D4A] flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <h2 className="text-base sm:text-lg font-extrabold font-display text-[#3E2B1C] truncate">
            إدارة المحاسبة والماليات
          </h2>
        </div>

        {/* Center: Clean Architectural Dual-Ledger Switcher (No Count Badges) */}
        <div
          role="tablist"
          aria-label="أقسام إدارة المحاسبة والماليات"
          className="inline-flex items-center p-1 rounded-2xl bg-[#EFE6D8]/90 border border-[#DFD1BE] shadow-inner"
        >
          <button
            type="button"
            role="tab"
            data-testid="accounting-tab-expenses"
            aria-selected={activeSection === 'expenses'}
            onClick={() => setActiveSection('expenses')}
            className={`inline-flex items-center gap-2 text-xs sm:text-[13px] cursor-pointer whitespace-nowrap ${
              activeSection === 'expenses'
                ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-sm rounded-xl px-4 py-1.5 font-semibold transition-all duration-200'
                : 'text-[#5C4736] hover:text-[#2C221E] hover:bg-white/60 rounded-xl px-4 py-1.5 font-medium transition-all'
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            <span>المصروفات</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="accounting-tab-revenues"
            aria-selected={activeSection === 'revenues'}
            onClick={() => setActiveSection('revenues')}
            className={`inline-flex items-center gap-2 text-xs sm:text-[13px] cursor-pointer whitespace-nowrap ${
              activeSection === 'revenues'
                ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-sm rounded-xl px-4 py-1.5 font-semibold transition-all duration-200'
                : 'text-[#5C4736] hover:text-[#2C221E] hover:bg-white/60 rounded-xl px-4 py-1.5 font-medium transition-all'
            }`}
          >
            <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
            <span>الإيرادات</span>
          </button>
        </div>

        {/* Left: Refresh + Manual Add */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              void loadEntries();
              void loadRevenues();
            }}
            disabled={isLoading || isLoadingRevenues}
            title="تحديث البيانات"
            aria-label="تحديث البيانات"
            className="w-10 h-10 rounded-xl bg-[#FAF6EE] hover:bg-[#F3ECE1] border border-[#E5D9C8] text-[#3E2B1C] flex items-center justify-center cursor-pointer transition shrink-0 disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${
                isLoading || isLoadingRevenues ? 'animate-spin' : ''
              }`}
            />
          </button>

          {activeSection === 'expenses' && (
            <button
              type="button"
              data-testid="accounting-manual-add-btn"
              onClick={openManualAddModal}
              title="إضافة قيد يدوي"
              aria-label="إضافة قيد يدوي"
              className="w-10 h-10 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3B] text-white flex items-center justify-center cursor-pointer transition shrink-0 shadow-2xs"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* =====================================================================
          TAB 1: MANAGEMENT EXPENSES (ULTRA-COMPACT AI OCR INTAKE + FILTER BAR + LEDGER)
         ===================================================================== */}
      {activeSection === 'expenses' && (
        <>
          {/* 2. ULTRA-COMPACT HORIZONTAL AI VISION OCR INTAKE STATION */}
          <section className="relative bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] overflow-hidden">
            {/* Subtle Tech Watermark: Neural Circuit Nodes & Optical Reticle Grid */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none overflow-hidden"
            >
              <svg
                viewBox="0 0 420 180"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="absolute left-0 top-0 h-full w-[380px] max-w-[65%] opacity-[0.055]"
                preserveAspectRatio="xMinYMid slice"
              >
                {/* Optical Reticle Grid & Precision Scan Arcs */}
                <g stroke="#2C221E" strokeWidth="1">
                  <circle cx="96" cy="90" r="64" strokeDasharray="4 4" />
                  <circle cx="96" cy="90" r="42" />
                  <circle cx="96" cy="90" r="18" stroke="#C26D4A" strokeWidth="1.2" />
                  <line x1="18" y1="90" x2="174" y2="90" strokeDasharray="2 4" />
                  <line x1="96" y1="14" x2="96" y2="166" strokeDasharray="2 4" />
                  {/* Corner Optical Framing Brackets */}
                  <path d="M44 46 V34 H56" stroke="#C26D4A" strokeWidth="1.6" />
                  <path d="M148 46 V34 H136" stroke="#C26D4A" strokeWidth="1.6" />
                  <path d="M44 134 V146 H56" stroke="#C26D4A" strokeWidth="1.6" />
                  <path d="M148 134 V146 H136" stroke="#C26D4A" strokeWidth="1.6" />
                </g>

                {/* Neural Circuit Trace Paths */}
                <g stroke="#2C221E" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M160 56 H224 L244 36 H312" />
                  <path d="M162 90 H258 L276 72 H356" stroke="#C26D4A" />
                  <path d="M158 124 H212 L236 148 H328" />
                  <path d="M224 56 L248 80 H298" />
                  <path d="M276 72 L298 112 H374" />
                  <path d="M212 124 L232 104 H284" stroke="#C26D4A" />
                </g>

                {/* Micro Grid Dots & Neural Nodes */}
                <g fill="#2C221E">
                  <circle cx="224" cy="56" r="3" />
                  <circle cx="312" cy="36" r="3.5" />
                  <circle cx="298" cy="80" r="2.8" />
                  <circle cx="212" cy="124" r="3" />
                  <circle cx="328" cy="148" r="3.5" />
                  <circle cx="374" cy="112" r="2.8" />
                </g>
                <g fill="#C26D4A">
                  <circle cx="96" cy="90" r="3.5" />
                  <circle cx="258" cy="90" r="3.2" />
                  <circle cx="356" cy="72" r="4" />
                  <circle cx="284" cy="104" r="3" />
                </g>
              </svg>
            </div>

            <button
              type="button"
              onClick={() => setIsIntakeOpen((prev) => !prev)}
              title={isIntakeOpen ? 'طي المحطة' : 'فتح المحطة'}
              className="relative z-10 w-full px-4 py-2.5 bg-[#FAF6EE]/85 hover:bg-[#F3ECE1]/90 border-b border-[#E5D9C8] flex items-center justify-between gap-3 cursor-pointer transition text-right"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#F4E6DC] border border-[#E5C9B6] text-[#C26D4A] flex items-center justify-center shrink-0">
                  <WandSparkles className="w-4 h-4" />
                </span>
                <h3 className="text-[13px] sm:text-sm font-extrabold font-display text-[#3E2B1C] truncate">
                  صور أو إرفق الفواتير والإيصالات
                </h3>
                <span
                  dir="ltr"
                  className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-[#2C221E]/[0.06] border border-[#2C221E]/15 text-[10px] font-mono font-semibold tracking-wider text-[#5C4736] shrink-0"
                >
                  AI Vision OCR
                </span>
                {intakeFiles.length > 0 && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#C26D4A]/12 text-[#C26D4A] text-[10.5px] font-bold tabular-nums shrink-0">
                    {intakeFiles.length}{' '}
                    {intakeFiles.length === 1 ? 'مرفق' : 'مرفقات'}
                  </span>
                )}
              </div>

              <span
                title={isIntakeOpen ? 'طي المحطة' : 'فتح المحطة'}
                aria-label={isIntakeOpen ? 'طي المحطة' : 'فتح المحطة'}
                className="w-7 h-7 rounded-lg hover:bg-[#EFE7DA] text-[#6B5744] flex items-center justify-center shrink-0 transition"
              >
                {isIntakeOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>

            {isIntakeOpen && (
              <div className="relative z-10 px-4 pb-3 pt-2.5 space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) =>
                    void handleSelectIntakeFiles(e.target.files)
                  }
                  className="hidden"
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch">
                  {/* 7 Columns: Compact Horizontal Attachment, Scan & Paste Strip */}
                  <div className="lg:col-span-7 flex">
                    {intakeFiles.length === 0 ? (
                      <div
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            fileInputRef.current?.click();
                          }
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragOver(true);
                        }}
                        onDragLeave={() => setIsDragOver(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragOver(false);
                          void handleSelectIntakeFiles(e.dataTransfer.files);
                        }}
                        onClick={() => fileInputRef.current?.click()}
                        className={`w-full min-h-[68px] px-3.5 py-2 rounded-2xl border border-dashed flex flex-wrap items-center justify-between gap-2 cursor-pointer transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C26D4A]/50 ${
                          isDragOver
                            ? 'bg-[#FAF1E6] border-[#C26D4A] shadow-sm'
                            : 'bg-[#FCF9F4]/80 border-[#D6C4AE] hover:border-[#C26D4A]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-white border border-[#E8DDD0] text-[#C26D4A] flex items-center justify-center shrink-0 shadow-2xs">
                            <Upload className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#3E2B1C] leading-snug truncate">
                              اسحب الفواتير هنا أو الصق لقطة (Ctrl+V)
                            </div>
                            <div className="text-[11px] text-[#8C7A68] leading-tight">
                              PDF أو صور متعددة
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              fileInputRef.current?.click();
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 hover:bg-white text-[#5C4736] hover:text-[#3E2B1C] border border-[#E2D5C3] hover:border-[#C26D4A] text-[11.5px] font-medium shadow-[0_1px_2px_rgba(62,43,28,0.04)] transition-all cursor-pointer whitespace-nowrap"
                          >
                            <FolderOpen className="w-3.5 h-3.5 text-[#C26D4A] shrink-0" />
                            <span>اختيار ملف</span>
                          </button>

                          <button
                            type="button"
                            data-testid="intake-camera-scan-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSmartCameraScan('intake');
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 hover:bg-white text-[#5C4736] hover:text-[#3E2B1C] border border-[#E2D5C3] hover:border-[#C26D4A] text-[11.5px] font-medium shadow-[0_1px_2px_rgba(62,43,28,0.04)] transition-all cursor-pointer whitespace-nowrap"
                          >
                            <QrCode className="w-3.5 h-3.5 text-[#C26D4A] shrink-0" />
                            <span>سكان الموبايل</span>
                          </button>

                          <button
                            type="button"
                            data-testid="intake-clipboard-paste-btn"
                            title="لصق لقطة من الحافظة (Ctrl+V)"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleManualClipboardPaste('intake');
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 hover:bg-white text-[#5C4736] hover:text-[#3E2B1C] border border-[#E2D5C3] hover:border-[#C26D4A] text-[11.5px] font-medium shadow-[0_1px_2px_rgba(62,43,28,0.04)] transition-all cursor-pointer whitespace-nowrap"
                          >
                            <ClipboardPaste className="w-3.5 h-3.5 text-[#C26D4A] shrink-0" />
                            <span>لصق لقطة</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragOver(true);
                        }}
                        onDragLeave={() => setIsDragOver(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragOver(false);
                          void handleSelectIntakeFiles(e.dataTransfer.files);
                        }}
                        className={`w-full min-h-[68px] px-3 py-2 rounded-2xl border border-dashed flex flex-wrap items-center justify-between gap-2 transition-all duration-200 ${
                          isDragOver
                            ? 'bg-[#FAF1E6] border-[#C26D4A] shadow-sm'
                            : 'bg-[#FCF9F4]/80 border-[#D6C4AE]'
                        }`}
                      >
                        {/* Compact Horizontal File Chips */}
                        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                          {intakeFiles.map((qf) => (
                            <div
                              key={qf.localId}
                              className="inline-flex items-center gap-1.5 bg-white rounded-xl border border-[#E5D9C8] px-2 py-1 shadow-2xs max-w-full"
                            >
                              {isImageMimeOrName(qf.mime_type, qf.filename) ? (
                                <img
                                  src={qf.dataUrl}
                                  alt={qf.filename}
                                  className="w-6 h-6 rounded-md object-cover border border-[#E5D9C8] shrink-0"
                                />
                              ) : (
                                <div className="w-6 h-6 rounded-md bg-[#FAF6EE] border border-[#E5D9C8] text-[#C26D4A] flex items-center justify-center shrink-0">
                                  <FileText className="w-3.5 h-3.5" />
                                </div>
                              )}
                              <span
                                className="text-[11px] font-bold text-[#3E2B1C] truncate max-w-[115px]"
                                dir="ltr"
                                title={`${qf.filename} (${formatFileSizeKb(qf.size)})`}
                              >
                                {qf.filename}
                              </span>

                              <select
                                aria-label={`نوع المستند لـ ${qf.filename}`}
                                value={qf.doc_role}
                                onChange={(e) =>
                                  handleUpdateIntakeFileRole(
                                    qf.localId,
                                    e.target.value as AccountingDocRole
                                  )
                                }
                                className="px-1.5 py-0.5 rounded-md bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-[10.5px] font-semibold text-[#3E2B1C] cursor-pointer max-w-[105px]"
                              >
                                {ACCOUNTING_DOC_ROLE_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.icon} {opt.labelAr}
                                  </option>
                                ))}
                              </select>

                              {isImageMimeOrName(qf.mime_type, qf.filename) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingCropPayload({
                                      file: null,
                                      dataUrl: qf.dataUrl,
                                      filename: qf.filename,
                                      target: 'intake',
                                      replaceLocalId: qf.localId,
                                    })
                                  }
                                  className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-[#FAF1E6] text-[#8C7A68] hover:text-[#C26D4A] cursor-pointer transition shrink-0"
                                  title="قص وتشذيب الصورة"
                                  aria-label={`قص وتشذيب ${qf.filename}`}
                                >
                                  <Crop className="w-3 h-3" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleRemoveIntakeFile(qf.localId)}
                                className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-[#FDF2EE] text-[#8C7A68] hover:text-[#C26D4A] cursor-pointer transition shrink-0"
                                title="إزالة الملف"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Compact Inline Add / Scan / Paste Controls */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            title="إضافة ملف آخر"
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white hover:bg-[#FAF5EE] text-[#5C4736] hover:text-[#3E2B1C] border border-[#E2D5C3] hover:border-[#C26D4A] text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap"
                          >
                            <Plus className="w-3 h-3 text-[#C26D4A] shrink-0" />
                            <span>ملف</span>
                          </button>

                          <button
                            type="button"
                            data-testid="intake-camera-scan-btn"
                            title="سكان بكاميرا الموبايل"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSmartCameraScan('intake');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white hover:bg-[#FAF5EE] text-[#5C4736] hover:text-[#3E2B1C] border border-[#E2D5C3] hover:border-[#C26D4A] text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap"
                          >
                            <QrCode className="w-3 h-3 text-[#C26D4A] shrink-0" />
                            <span>سكان</span>
                          </button>

                          <button
                            type="button"
                            data-testid="intake-clipboard-paste-btn"
                            title="لصق لقطة من الحافظة (Ctrl+V)"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleManualClipboardPaste('intake');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white hover:bg-[#FAF5EE] text-[#5C4736] hover:text-[#3E2B1C] border border-[#E2D5C3] hover:border-[#C26D4A] text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap"
                          >
                            <ClipboardPaste className="w-3 h-3 text-[#C26D4A] shrink-0" />
                            <span>لصق</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3 Columns: Compact Auto-Expanding Email Paste Textarea */}
                  <div className="lg:col-span-3 relative flex">
                    <textarea
                      value={intakeEmailText}
                      onChange={(e) => setIntakeEmailText(e.target.value)}
                      placeholder="✉ لصق نص إيميل الدفع أو الاشتراك (اختياري)..."
                      aria-label="لصق نص إيميل تأكيد الدفع أو الاشتراك"
                      className="w-full h-[68px] focus:h-[110px] transition-all duration-200 rounded-2xl px-3 py-2 bg-[#FAF6EE]/90 border border-[#E5D9C8] focus:bg-[#FFFFFF] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C] placeholder:text-[#8C7A68] leading-relaxed resize-none"
                    />
                    {intakeEmailText && (
                      <button
                        type="button"
                        onClick={() => setIntakeEmailText('')}
                        title="مسح نص الإيميل"
                        aria-label="مسح نص الإيميل"
                        className="absolute left-2 top-2 w-5 h-5 rounded-md bg-white/90 hover:bg-[#FDF2EE] border border-[#E5D9C8] text-[#8C7A68] hover:text-[#C26D4A] flex items-center justify-center cursor-pointer transition"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {/* 2 Columns: Inline Convert to Accounting Entry CTA */}
                  <div className="lg:col-span-2 flex">
                    {(() => {
                      const isParseDisabled =
                        isParsingIntake ||
                        (intakeFiles.length === 0 && !intakeEmailText.trim());
                      return (
                        <button
                          type="button"
                          data-testid="accounting-smart-parse-btn"
                          disabled={isParseDisabled}
                          onClick={() => void handleRunSmartParse()}
                          title="تحويل المستند إلى قيد محاسبي"
                          className={`h-[68px] w-full px-4 rounded-2xl flex items-center justify-center gap-2 font-semibold text-xs whitespace-nowrap transition ${
                            isParseDisabled
                              ? 'bg-[#E6DCD0] text-[#9C8B7A] cursor-not-allowed'
                              : 'bg-[#C26D4A] hover:bg-[#AD5D3B] text-white cursor-pointer shadow-2xs'
                          }`}
                        >
                          {isParsingIntake ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                              <span>جاري التحويل...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-4 h-4 shrink-0" />
                              <span>تحويل لقيد محاسبي</span>
                            </>
                          )}
                        </button>
                      );
                    })()}
                  </div>
                </div>

                {intakeError && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FDF2EE] border border-[#C26D4A]/40 text-xs font-bold text-[#8A2C12]">
                    <AlertTriangle className="w-4 h-4 text-[#C26D4A] shrink-0" />
                    <span>{intakeError}</span>
                  </div>
                )}
              </div>
            )}
          </section>

      {/* =====================================================================
          3. SINGLE-ROW MINIMALIST FILTER BAR + VIEW SWITCHER + CHARCOAL ICON-ONLY EXCEL EXPORT
         ===================================================================== */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-3">
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
          {/* 1. Instant Full-Field Search with Clear Button */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#6B5744]/65 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث باسم المورد، البيان، التصنيف، رقم الفاتورة أو العملية..."
              className="w-full h-10 pr-9 pl-9 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:bg-[#FFFFFF] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C] placeholder:text-[#6B5744]/60"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                }}
                title="مسح البحث"
                aria-label="مسح البحث"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md hover:bg-[#EFE7DA] text-[#8C7A68] hover:text-[#3E2B1C] flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* 2. Inline Date Range right beside Search */}
          <div className="inline-flex items-center gap-1.5 h-10 px-2.5 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] shrink-0">
            <Calendar className="w-3.5 h-3.5 text-[#C26D4A] shrink-0" />
            <input
              type="date"
              aria-label="من تاريخ"
              title="من تاريخ"
              value={filterDateFrom}
              onChange={(e) => setFilterDateFrom(e.target.value)}
              className="bg-transparent text-[11.5px] font-mono text-[#3E2B1C] focus:outline-none cursor-pointer w-[118px]"
            />
            <span className="text-[11px] text-[#6B5744]/60 select-none">—</span>
            <input
              type="date"
              aria-label="إلى تاريخ"
              title="إلى تاريخ"
              value={filterDateTo}
              onChange={(e) => setFilterDateTo(e.target.value)}
              className="bg-transparent text-[11.5px] font-mono text-[#3E2B1C] focus:outline-none cursor-pointer w-[118px]"
            />
          </div>

          {/* 3. Icon-Only Filters Popover Button */}
          <div className="relative shrink-0" ref={extraFilterRef}>
            <button
              type="button"
              onClick={() => setIsExtraFiltersOpen((prev) => !prev)}
              title="فلاتر التصفية"
              aria-label="فلاتر التصفية"
              className={`relative w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition ${
                extraActiveCount > 0 || isExtraFiltersOpen
                  ? 'bg-[#FAF6EE] border-[#C26D4A] text-[#C26D4A]'
                  : 'bg-[#FAF6EE] hover:bg-[#F3ECE1] border-[#E5D9C8] text-[#3E2B1C]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              {extraActiveCount > 0 && (
                <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C26D4A] text-white text-[10px] font-mono font-bold tabular-nums flex items-center justify-center shadow-xs">
                  {extraActiveCount}
                </span>
              )}
            </button>

            {isExtraFiltersOpen && (
              <div className="absolute left-0 mt-2 w-80 sm:w-[420px] bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] shadow-xl p-4 z-40 space-y-3.5 text-right">
                <div className="flex items-center justify-between pb-2.5 border-b border-[#EFE7DA]">
                  <span className="text-xs font-extrabold text-[#3E2B1C] flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-[#C26D4A]" />
                    <span>فلاتر التصفية</span>
                  </span>
                  {totalActiveFiltersCount > 0 && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C26D4A] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>إعادة ضبط الفلاتر ({totalActiveFiltersCount})</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Cost Center */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#6B5744] mb-1">
                      مركز التكلفة (Cost center)
                    </label>
                    <select
                      aria-label="مركز التكلفة"
                      value={filterCostCenter}
                      onChange={(e) => setFilterCostCenter(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C]"
                    >
                      <option value="">الكل</option>
                      {lookups.cost_center.map((cc) => (
                        <option key={cc} value={cc}>
                          {cc}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Type */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#6B5744] mb-1">
                      النوع (Type)
                    </label>
                    <select
                      aria-label="النوع"
                      value={filterEntryType}
                      onChange={(e) => setFilterEntryType(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C]"
                    >
                      <option value="">الكل</option>
                      {lookups.entry_type.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Payment Status */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#6B5744] mb-1">
                      حالة السداد
                    </label>
                    <select
                      aria-label="حالة السداد"
                      value={filterPaymentStatus}
                      onChange={(e) =>
                        setFilterPaymentStatus(
                          e.target.value as '' | 'paid' | 'unpaid' | 'refunded'
                        )
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C]"
                    >
                      <option value="">الكل</option>
                      <option value="paid">مدفوع (Paid)</option>
                      <option value="unpaid">غير مدفوع (Unpaid)</option>
                      <option value="refunded">مسترد (Refunded)</option>
                    </select>
                  </div>

                  {/* Main Category */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#6B5744] mb-1">
                      التصنيف الرئيسي (Main Category)
                    </label>
                    <select
                      value={filterMainCategory}
                      onChange={(e) => setFilterMainCategory(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C]"
                    >
                      <option value="">الكل</option>
                      {lookups.main_category.map((mc) => (
                        <option key={mc} value={mc}>
                          {mc}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Sub Category */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#6B5744] mb-1">
                      التصنيف الفرعي (Sub Category)
                    </label>
                    <select
                      value={filterSubCategory}
                      onChange={(e) => setFilterSubCategory(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C]"
                    >
                      <option value="">الكل</option>
                      {lookups.sub_category.map((sc) => (
                        <option key={sc} value={sc}>
                          {sc}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Receiver / Vendor */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#6B5744] mb-1">
                      المورد (Vendor)
                    </label>
                    <select
                      value={filterVendor}
                      onChange={(e) => setFilterVendor(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C]"
                    >
                      <option value="">الكل</option>
                      {lookups.receiver_vendor.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Currency */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#6B5744] mb-1">
                      العملة (Currency)
                    </label>
                    <select
                      value={filterCurrency}
                      onChange={(e) => setFilterCurrency(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C]"
                    >
                      <option value="">الكل</option>
                      {lookups.currency.map((cur) => (
                        <option key={cur} value={cur}>
                          {cur}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Documented */}
                  <div>
                    <label className="block text-[11px] font-bold text-[#6B5744] mb-1">
                      التوثيق بالمرفقات
                    </label>
                    <select
                      value={filterDocumented}
                      onChange={(e) =>
                        setFilterDocumented(e.target.value as '' | 'Yes' | 'No')
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C]"
                    >
                      <option value="">الكل</option>
                      <option value="Yes">موثّق (Yes)</option>
                      <option value="No">غير موثّق (No)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 4. View Mode Switcher (Compact Auto vs Full Excel Table) */}
          <div
            role="tablist"
            aria-label="وضع عرض الجدول"
            className="h-10 p-1 rounded-xl bg-[#EFE7DA] border border-[#DFD2BF] inline-flex items-center gap-1 shrink-0"
          >
            <div className="relative group">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'smart'}
                aria-label="عرض تلقائي مدمج"
                title="عرض تلقائي مدمج"
                data-testid="accounting-view-smart"
                onClick={() => setViewMode('smart')}
                className={`w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition-all duration-150 ${
                  viewMode === 'smart'
                    ? 'bg-[#FFFFFF] text-[#C26D4A] shadow-xs ring-1 ring-[#E5D9C8]'
                    : 'text-[#6B5744] hover:text-[#3E2B1C] hover:bg-white/60'
                }`}
              >
                <LayoutList className="w-4 h-4" />
              </button>
              <span
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute top-full left-1/2 -translate-x-1/2 mt-1.5 px-2.5 py-1 rounded-lg bg-[#2C221E] text-[#FAF6EE] text-[11px] font-medium whitespace-nowrap shadow-md z-40"
              >
                عرض تلقائي مدمج
              </span>
            </div>

            <div className="relative group">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'excel_17'}
                aria-label="عرض جدول الإكسل الكامل"
                title="عرض جدول الإكسل الكامل"
                data-testid="accounting-view-excel"
                onClick={() => setViewMode('excel_17')}
                className={`w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition-all duration-150 ${
                  viewMode === 'excel_17'
                    ? 'bg-[#FFFFFF] text-[#C26D4A] shadow-xs ring-1 ring-[#E5D9C8]'
                    : 'text-[#6B5744] hover:text-[#3E2B1C] hover:bg-white/60'
                }`}
              >
                <Table2 className="w-4 h-4" />
              </button>
              <span
                role="tooltip"
                className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute top-full left-1/2 -translate-x-1/2 mt-1.5 px-2.5 py-1 rounded-lg bg-[#2C221E] text-[#FAF6EE] text-[11px] font-medium whitespace-nowrap shadow-md z-40"
              >
                عرض جدول الإكسل الكامل
              </span>
            </div>
          </div>

          {/* 5. Charcoal Icon-Only Excel Export Button with Floating Tooltip */}
          <button
            type="button"
            data-testid="accounting-export-xlsx-btn"
            onClick={handleExportExcel}
            disabled={isExportingExcel}
            title="تصدير ملف إكسل"
            aria-label="تصدير ملف إكسل"
            className="w-10 h-10 rounded-xl bg-[#2C221E] hover:bg-[#1E1613] active:scale-95 text-[#FAF6EE] border border-[#3E302A] shadow-sm flex items-center justify-center transition-all relative group shrink-0 cursor-pointer disabled:opacity-65 disabled:cursor-wait"
          >
            {isExportingExcel ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            <span
              role="tooltip"
              className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 absolute top-full left-0 mt-1.5 px-2.5 py-1 rounded-lg bg-[#2C221E] text-[#FAF6EE] text-[11px] font-medium whitespace-nowrap shadow-md z-40 border border-[#3E302A]"
            >
              تصدير ملف إكسل
            </span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          5. CLEAN LEDGER TABLE (STARTS DIRECTLY WITH COLUMN HEADERS)
         ===================================================================== */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] shadow-2xs overflow-hidden">
        {isSavingInlineCell && (
          <div className="px-4 py-1.5 bg-[#FAF6EE] border-b border-[#E5D9C8] text-[11.5px] font-semibold text-[#C26D4A] flex items-center gap-1.5">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>جاري حفظ تعديل الخلية...</span>
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-12 rounded-xl bg-[#FAF7F2] border border-[#EFE7DA] animate-pulse"
              />
            ))}
          </div>
        )}

        {/* Error State */}
        {!isLoading && loadError && (
          <div className="p-8 text-center space-y-3">
            <AlertTriangle className="w-7 h-7 text-[#D97757] mx-auto" />
            <div className="text-sm font-extrabold text-[#1F1F1C]">
              تعذر تحميل السجل المحاسبي
            </div>
            <p className="text-xs text-[#1F1F1C]/65 max-w-md mx-auto">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => void loadEntries()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D97757] text-white text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !loadError && filteredEntries.length === 0 && (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] text-[#335C67] mx-auto flex items-center justify-center">
              <Receipt className="w-6 h-6" />
            </div>
            <div className="text-sm font-extrabold text-[#1F1F1C]">
              {totalActiveFiltersCount > 0
                ? 'لا توجد قيود محاسبية مطابقة للبحث أو الفلاتر الحالية'
                : 'السجل المحاسبي فارغ حالياً'}
            </div>
            <p className="text-xs text-[#1F1F1C]/65 max-w-md mx-auto">
              {totalActiveFiltersCount > 0
                ? 'جرّب تعديل كلمة البحث أو إعادة ضبط البحث والفلاتر لعرض جميع القيود.'
                : 'ابدأ برفع فاتورة في محطة الإدخال الذكي أعلاه أو أضف أول قيد محاسبي يدوياً.'}
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {totalActiveFiltersCount > 0 ? (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EFE7DA] hover:bg-[#E5D9C7] text-[#2C221E] border border-[#DFD1BE] text-xs font-bold cursor-pointer transition"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#C26D4A]" />
                  <span>إعادة ضبط البحث والفلاتر</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openManualAddModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3B] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة أول قيد محاسبي</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* MODE 1: Smart Organized 6-Column View (Default) */}
        {!isLoading && !loadError && filteredEntries.length > 0 && viewMode === 'smart' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-right border-collapse">
              <thead>
                <tr className="bg-stone-50/75 border-b border-stone-200/75 text-[11.5px] font-medium text-stone-500">
                  <th className="py-3 px-4 font-medium">التاريخ ورقم الفاتورة</th>
                  <th className="py-3 px-4 font-medium">التصنيف</th>
                  <th className="py-3 px-4 font-medium">البيان والمورد</th>
                  <th className="py-3 px-4 font-medium">المدفوع / المستحق والعملة</th>
                  <th className="py-3 px-4 font-medium">المرفقات</th>
                  <th className="py-3 px-4 text-center font-medium">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-[13px]">
                {filteredEntries.map((entry) => {
                  const mainCategory = (entry.main_category || '').trim();
                  const entryType = (entry.entry_type || '').trim();
                  const subCategory = (entry.sub_category || '').trim();
                  const primaryCategory = mainCategory || entryType;
                  const secondaryParts = mainCategory
                    ? [entryType, subCategory].filter(Boolean)
                    : [subCategory].filter(Boolean);
                  const parsedDesc = formatPremiumDescription(entry);
                  const hasDescMeta = Boolean(
                    parsedDesc.dateRange || parsedDesc.billingCycle
                  );

                  return (
                    <tr
                      key={entry.id || `${entry.invoice_no}-${entry.payment_date}`}
                      className="hover:bg-stone-50/70 transition-colors duration-150"
                    >
                      {/* 1. Date & Invoice No */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                        {(() => {
                          const primaryDate = getEntryPrimaryDate(entry);
                          const rowMode = inferSettlementMode(entry);
                          const refDate =
                            normalizeDateIso(entry.refund_date) ||
                            normalizeDateIso(entry.payment_date);
                          const payDate = normalizeDateIso(entry.payment_date);
                          const invDate = normalizeDateIso(entry.date_of_invoice);

                          return (
                            <>
                              <div className="font-mono text-[13px] font-medium text-stone-800 tabular-nums">
                                {primaryDate}
                              </div>
                              {rowMode === 'refunded' && refDate && (
                                <div className="text-[11px] text-[#9E7B46] font-medium tabular-nums mt-0.5">
                                  استرداد:{' '}
                                  <span dir="ltr" className="font-mono">
                                    {refDate}
                                  </span>
                                </div>
                              )}
                              {rowMode === 'paid' &&
                                payDate &&
                                invDate &&
                                payDate !== invDate && (
                                  <div className="text-[11px] text-stone-400 tabular-nums mt-0.5">
                                    سداد:{' '}
                                    <span dir="ltr" className="font-mono">
                                      {payDate}
                                    </span>
                                  </div>
                                )}
                            </>
                          );
                        })()}
                        {entry.invoice_no && (
                          <div className="text-[11.5px] text-stone-400 font-mono tabular-nums mt-0.5">
                            #{entry.invoice_no}
                          </div>
                        )}
                        {entry.transaction_id && (
                          <div
                            className="text-[10.5px] text-stone-400/80 font-mono tabular-nums truncate max-w-[140px]"
                            title={entry.transaction_id}
                          >
                            TX: {entry.transaction_id}
                          </div>
                        )}
                      </td>

                      {/* 2. Classification (Calm hierarchy, no Cost Center badge in auto view) */}
                      <td className="py-3.5 px-4 align-middle">
                        <div className="flex flex-col items-start gap-0.5">
                          {primaryCategory && (
                            <div
                              dir="ltr"
                              className="text-[13px] font-medium text-stone-700 leading-snug"
                            >
                              {primaryCategory}
                            </div>
                          )}
                          {secondaryParts.length > 0 && (
                            <div
                              dir="ltr"
                              className="text-[11.5px] font-normal text-stone-400 leading-snug flex flex-wrap items-center gap-1"
                            >
                              {secondaryParts.map((part, partIdx) => (
                                <React.Fragment key={`${part}-${partIdx}`}>
                                  {partIdx > 0 && (
                                    <span
                                      className="text-stone-300"
                                      aria-hidden="true"
                                    >
                                      ›
                                    </span>
                                  )}
                                  <span>{part}</span>
                                </React.Fragment>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 3. Description & Vendor (Premium Structured Cell) */}
                      <td className="py-3.5 px-4 align-middle max-w-[360px]">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {parsedDesc.vendor && (
                              <span
                                dir={
                                  /[A-Za-z]/.test(parsedDesc.vendor) &&
                                  !/[\u0600-\u06FF]/.test(parsedDesc.vendor)
                                    ? 'ltr'
                                    : undefined
                                }
                                className="inline-flex items-center px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 text-[11.5px] font-semibold tracking-tight shrink-0"
                              >
                                {parsedDesc.vendor}
                              </span>
                            )}
                            {parsedDesc.title && (
                              <span
                                dir={parsedDesc.titleIsLatin ? 'ltr' : undefined}
                                className="text-[13.5px] font-medium text-stone-800 leading-snug"
                              >
                                {parsedDesc.title}
                              </span>
                            )}
                          </div>

                          {hasDescMeta && (
                            <div className="text-[11.5px] text-stone-400 flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 leading-snug">
                              {parsedDesc.dateRange && (
                                <span
                                  dir="ltr"
                                  className="inline-flex items-center gap-1 tabular-nums"
                                >
                                  <Calendar className="w-3 h-3 text-stone-400/80 shrink-0" />
                                  <span>{parsedDesc.dateRange}</span>
                                </span>
                              )}
                              {parsedDesc.billingCycle && (
                                <span dir="ltr" className="text-stone-400">
                                  {parsedDesc.billingCycle}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 4. Paid / Unpaid / Refunded & Currency */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap tabular-nums">
                        {entry.settlement_mode === 'REFUNDED' ||
                        Number(entry.refunded_amount || 0) > 0 ? (
                          <div className="flex items-baseline gap-1.5">
                            <span
                              dir="ltr"
                              className="font-mono text-[13.5px] font-semibold text-stone-500 line-through decoration-stone-300 tabular-nums"
                            >
                              {formatAccountingMoney(
                                Number(
                                  entry.refunded_amount || entry.paid || 0
                                ),
                                entry.currency
                              )}
                            </span>
                            <span className="text-xs font-normal text-stone-400">
                              مسترد
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            {entry.paid > 0 && (
                              <div className="flex items-baseline gap-1.5">
                                <span
                                  dir="ltr"
                                  className="font-mono text-[13.5px] font-semibold text-emerald-700 tabular-nums"
                                >
                                  {formatAccountingMoney(
                                    entry.paid,
                                    entry.currency
                                  )}
                                </span>
                                <span className="text-[11px] font-normal text-emerald-700/70">
                                  مدفوع
                                </span>
                              </div>
                            )}
                            {entry.unpaid > 0 && (
                              <div className="flex items-baseline gap-1.5">
                                <span
                                  dir="ltr"
                                  className="font-mono text-[13.5px] font-semibold text-amber-700 tabular-nums"
                                >
                                  {formatAccountingMoney(
                                    entry.unpaid,
                                    entry.currency
                                  )}
                                </span>
                                <span className="text-[11px] font-normal text-amber-700/75">
                                  مستحق
                                </span>
                              </div>
                            )}
                            {entry.paid === 0 && entry.unpaid === 0 && (
                              <div
                                dir="ltr"
                                className="font-mono text-[13px] font-medium text-stone-400 tabular-nums"
                              >
                                0 {entry.currency}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* 5. Attachments Only (No colored documentation badges) */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                        {(() => {
                          const attachmentsCount = entry.attachments.length;
                          const hasEmail = Boolean(entry.email_text?.trim());
                          const totalCount =
                            attachmentsCount > 0
                              ? attachmentsCount
                              : hasEmail
                              ? 1
                              : 0;

                          return totalCount > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                openStandaloneAttachmentsModal(entry)
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF6EE] hover:bg-[#F3ECE1] border border-[#E5D9C8] text-[#3E2B1C] text-[11.5px] font-medium cursor-pointer transition-colors"
                            >
                              <Paperclip className="w-3 h-3 text-[#6B5744]" />
                              <span className="tabular-nums">
                                المرفقات ({totalCount})
                              </span>
                            </button>
                          ) : (
                            <span className="text-stone-300 select-none">—</span>
                          );
                        })()}
                      </td>

                      {/* 6. Streamlined Actions (Edit, Delete, and compact Settle for Unpaid only) */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap text-center">
                        <div className="inline-flex items-center justify-center gap-1">
                          {entry.unpaid > 0 && (
                            <button
                              type="button"
                              data-testid="accounting-quick-settle-btn"
                              onClick={() => openQuickSettleModal(entry)}
                              title="تسجيل السداد"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50/80 hover:bg-emerald-100/80 border border-emerald-200/70 text-emerald-700 text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap"
                            >
                              <Check className="w-3 h-3" />
                              <span>تسديد</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditRowModal(entry)}
                            title="تعديل الصف"
                            aria-label="تعديل الصف"
                            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 cursor-pointer transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteEntry(entry)}
                            title="حذف القيد"
                            aria-label="حذف القيد"
                            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* MODE 2: Full 17-Column Excel View with Sticky First & Actions Columns */}
        {!isLoading && !loadError && filteredEntries.length > 0 && viewMode === 'excel_17' && (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#D8C7B2] text-[11px] font-extrabold text-[#1F1F1C]/80 whitespace-nowrap">
                  {FULL_17_COLUMNS.map((col, idx) => (
                    <th
                      key={col.key}
                      className={`py-2.5 px-3 border-l border-[#EFE7DA] ${col.widthClass} ${
                        idx === 0
                          ? 'sticky right-0 z-20 bg-[#F5F1E8] shadow-[-2px_0_6px_rgba(31,31,28,0.06)]'
                          : ''
                      }`}
                    >
                      <span dir="ltr" className="inline-block">
                        {col.header}
                      </span>
                    </th>
                  ))}
                  <th className="py-2.5 px-3 min-w-[130px] text-center sticky left-0 z-20 bg-[#F5F1E8] border-r border-[#D8C7B2] shadow-[2px_0_6px_rgba(31,31,28,0.06)]">
                    المرفق / إجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA] text-xs">
                {filteredEntries.map((entry) => (
                  <tr
                    key={entry.id || `${entry.invoice_no}-${entry.payment_date}`}
                    className="hover:bg-[#FBF8F3] transition-colors"
                  >
                    {FULL_17_COLUMNS.map((col, idx) => {
                      const isEditingThisCell =
                        inlineCell?.entryId === entry.id &&
                        inlineCell?.field === col.key;
                      const rawVal = entry[col.key];
                      const displayVal =
                        col.kind === 'number'
                          ? formatAccountingMoney(Number(rawVal || 0))
                          : String(rawVal ?? '');

                      const getExcelDocLinkLabel = (
                        role?: AccountingDocRole
                      ): string => {
                        switch (role) {
                          case 'INVOICE':
                            return '📄 Invoice';
                          case 'RECEIPT':
                            return '🧾 Receipt';
                          case 'BANK_SLIP':
                            return '🏦 Bank Slip';
                          case 'PO_CONTRACT':
                            return '📑 Contract';
                          case 'CREDIT_NOTE':
                            return '↩️ Credit Note';
                          case 'STATEMENT':
                            return '📊 Statement';
                          default:
                            return '📄 File';
                        }
                      };

                      return (
                        <td
                          key={col.key}
                          onDoubleClick={() => {
                            if (col.kind === 'documented') return;
                            setInlineCell({
                              entryId: entry.id,
                              field: col.key,
                              value: String(rawVal ?? ''),
                            });
                          }}
                          title={
                            col.kind === 'documented'
                              ? 'روابط المرفقات المباشرة'
                              : 'انقر نقراً مزدوجاً للتعديل السريع'
                          }
                          className={`py-2 px-3 border-l border-[#EFE7DA] align-middle ${
                            col.kind === 'documented' ? '' : 'cursor-cell'
                          } ${
                            col.kind === 'number' || col.kind === 'date'
                              ? 'font-mono tabular-nums'
                              : ''
                          } ${
                            idx === 0
                              ? 'sticky right-0 z-10 bg-[#FFFFFF] shadow-[-2px_0_6px_rgba(31,31,28,0.05)] font-bold'
                              : ''
                          }`}
                        >
                          {col.kind === 'documented' ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {entry.attachments.length > 0 ? (
                                entry.attachments.map((att, attIdx) => (
                                  <a
                                    key={`${att.attachment_id}-${attIdx}`}
                                    href={
                                      att.local_data_url ||
                                      buildAccountingAttachmentUrl(
                                        att.attachment_id
                                      )
                                    }
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={att.filename}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F4FAF6] hover:bg-[#E4F3E9] border border-[#2D6A4F]/25 text-[11px] font-bold text-[#1B4332] hover:underline whitespace-nowrap transition"
                                  >
                                    <span>
                                      {getExcelDocLinkLabel(att.doc_role)}
                                    </span>
                                  </a>
                                ))
                              ) : entry.email_text?.trim() ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openStandaloneAttachmentsModal(entry)
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FBF8F3] hover:bg-[#EFE7DA] border border-[#D8C7B2] text-[11px] font-bold text-[#335C67] hover:underline cursor-pointer whitespace-nowrap transition"
                                >
                                  <span>✉️ Email</span>
                                </button>
                              ) : (
                                <span className="text-[#1F1F1C]/40">—</span>
                              )}
                            </div>
                          ) : isEditingThisCell ? (
                            col.kind === 'lookup' && col.lookupField ? (
                              <select
                                autoFocus
                                value={inlineCell.value}
                                onChange={(e) =>
                                  setInlineCell({
                                    ...inlineCell,
                                    value: e.target.value,
                                  })
                                }
                                onBlur={() => void commitInlineCellEdit(entry)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    void commitInlineCellEdit(entry);
                                  } else if (e.key === 'Escape') {
                                    setInlineCell(null);
                                  }
                                }}
                                className="w-full px-1.5 py-1 rounded-md bg-[#FFFFFF] border border-[#D97757] text-xs focus:outline-none"
                              >
                                <option value="">—</option>
                                {inlineCell.value &&
                                  !lookups[col.lookupField].includes(
                                    inlineCell.value
                                  ) && (
                                    <option value={inlineCell.value}>
                                      {inlineCell.value}
                                    </option>
                                  )}
                                {lookups[col.lookupField].map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type={
                                  col.kind === 'date'
                                    ? 'date'
                                    : col.kind === 'number'
                                    ? 'number'
                                    : 'text'
                                }
                                step={col.kind === 'number' ? '0.01' : undefined}
                                autoFocus
                                value={inlineCell.value}
                                onChange={(e) =>
                                  setInlineCell({
                                    ...inlineCell,
                                    value: e.target.value,
                                  })
                                }
                                onBlur={() => void commitInlineCellEdit(entry)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    void commitInlineCellEdit(entry);
                                  } else if (e.key === 'Escape') {
                                    setInlineCell(null);
                                  }
                                }}
                                className="w-full px-1.5 py-1 rounded-md bg-[#FFFFFF] border border-[#D97757] text-xs focus:outline-none"
                              />
                            )
                          ) : idx === 0 && col.key === 'payment_date' ? (
                            (() => {
                              const primaryDate = getEntryPrimaryDate(entry);
                              const rowMode = inferSettlementMode(entry);
                              const refDate =
                                normalizeDateIso(entry.refund_date) ||
                                normalizeDateIso(entry.payment_date);
                              const payDate = normalizeDateIso(entry.payment_date);
                              const invDate = normalizeDateIso(
                                entry.date_of_invoice
                              );
                              return (
                                <div className="whitespace-nowrap">
                                  <div className="text-[#1F1F1C]">
                                    {primaryDate || '—'}
                                  </div>
                                  {rowMode === 'refunded' && refDate && (
                                    <div className="text-[10.5px] font-sans font-medium text-[#9E7B46] mt-0.5">
                                      استرداد:{' '}
                                      <span dir="ltr" className="font-mono">
                                        {refDate}
                                      </span>
                                    </div>
                                  )}
                                  {rowMode === 'paid' &&
                                    payDate &&
                                    invDate &&
                                    payDate !== invDate && (
                                      <div className="text-[10.5px] font-sans font-normal text-stone-400 mt-0.5">
                                        سداد:{' '}
                                        <span dir="ltr" className="font-mono">
                                          {payDate}
                                        </span>
                                      </div>
                                    )}
                                </div>
                              );
                            })()
                          ) : (
                            <span
                              className={
                                col.key === 'paid' && Number(rawVal || 0) > 0
                                  ? 'font-bold text-[#166534]'
                                  : col.key === 'unpaid' &&
                                    Number(rawVal || 0) > 0
                                  ? 'font-bold text-[#B45309]'
                                  : 'text-[#1F1F1C]'
                              }
                            >
                              {displayVal || '—'}
                            </span>
                          )}
                        </td>
                      );
                    })}

                    {/* Sticky Actions & Attachment Column */}
                    <td className="py-2.5 px-3 whitespace-nowrap text-center sticky left-0 z-10 bg-[#FFFFFF] border-r border-stone-200/80 shadow-[2px_0_6px_rgba(31,31,28,0.04)]">
                      <div className="inline-flex items-center gap-1">
                        {entry.unpaid > 0 && (
                          <button
                            type="button"
                            title="تسجيل السداد الفوري"
                            onClick={() => openQuickSettleModal(entry)}
                            className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-emerald-50/80 hover:bg-emerald-100/80 border border-emerald-200/70 text-emerald-700 text-[11px] font-medium cursor-pointer transition-colors"
                          >
                            <Check className="w-3 h-3" />
                            <span>تسديد</span>
                          </button>
                        )}
                        <button
                          type="button"
                          title="معاينة أو إرفاق مستندات القيد"
                          onClick={() => openStandaloneAttachmentsModal(entry)}
                          className={`inline-flex items-center gap-0.5 px-1.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                            entry.attachments.length > 0 || entry.email_text
                              ? 'bg-stone-50 hover:bg-stone-100 border-stone-200/80 text-stone-700'
                              : 'bg-white hover:bg-stone-50 border-stone-200/70 text-stone-400'
                          }`}
                        >
                          <Paperclip className="w-3 h-3" />
                          <span className="font-mono tabular-nums">
                            {entry.attachments.length}
                          </span>
                        </button>
                        <button
                          type="button"
                          title="تعديل الصف"
                          aria-label="تعديل الصف"
                          onClick={() => openEditRowModal(entry)}
                          className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 cursor-pointer transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="حذف القيد"
                          aria-label="حذف القيد"
                          onClick={() => setPendingDeleteEntry(entry)}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* =====================================================================
          4. MERGED 5 SYMMETRICAL KPI CARDS BELOW THE MAIN TABLE (ZERO DUPLICATION)
         ===================================================================== */}
      <section
        data-testid="accounting-bottom-kpi-summary"
        className="space-y-2.5 pt-1"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h3 className="text-xs font-extrabold font-display text-[#1F1F1C]">
            ملخص المؤشرات المالية والتوثيق
          </h3>
          <span className="text-[11px] text-[#1F1F1C]/55 tabular-nums">
            {totalActiveFiltersCount > 0
              ? `مؤشرات المصروفات محدثة وفق ${totalActiveFiltersCount} فلتر نشط`
              : 'مؤشرات السجل المحاسبي الكامل ومقارنة الإيرادات'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Card 1: Total Paid (Expenses) */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#D8C7B2] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#1F1F1C]/75">
                إجمالي المدفوع (Paid)
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#166534] shrink-0" />
            </div>
            <div className="space-y-1">
              {summary.currency_list.filter((c) => c.paid > 0).length > 0 ? (
                summary.currency_list
                  .filter((c) => c.paid > 0)
                  .map((c) => (
                    <div
                      key={c.currency}
                      className="flex items-baseline justify-between gap-1.5 tabular-nums"
                    >
                      <span
                        dir="ltr"
                        className="text-base font-extrabold text-[#166534] font-mono"
                      >
                        {formatAccountingMoney(c.paid)}
                      </span>
                      <span className="text-[10.5px] font-bold text-[#1F1F1C]/55 font-mono">
                        {c.currency}
                      </span>
                    </div>
                  ))
              ) : (
                <div className="text-base font-extrabold text-[#1F1F1C]/40 tabular-nums font-mono">
                  0.00
                </div>
              )}
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 tabular-nums pt-1.5 border-t border-[#EFE7DA]">
              {summary.paid_count} قيد مدفوع
            </div>
          </div>

          {/* Card 2: Total Unpaid (Open Dues) */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#D8C7B2] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#1F1F1C]/75">
                المستحق غير المدفوع (Unpaid)
              </span>
              <Receipt className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
            </div>
            <div className="space-y-1">
              {summary.currency_list.filter((c) => c.unpaid > 0).length > 0 ? (
                summary.currency_list
                  .filter((c) => c.unpaid > 0)
                  .map((c) => (
                    <div
                      key={c.currency}
                      className="flex items-baseline justify-between gap-1.5 tabular-nums"
                    >
                      <span
                        dir="ltr"
                        className="text-base font-extrabold text-[#B45309] font-mono"
                      >
                        {formatAccountingMoney(c.unpaid)}
                      </span>
                      <span className="text-[10.5px] font-bold text-[#1F1F1C]/55 font-mono">
                        {c.currency}
                      </span>
                    </div>
                  ))
              ) : (
                <div className="text-base font-extrabold text-[#2D6A4F] tabular-nums font-mono">
                  0.00
                </div>
              )}
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 tabular-nums pt-1.5 border-t border-[#EFE7DA]">
              {summary.unpaid_count > 0
                ? `${summary.unpaid_count} قيد مستحق`
                : 'لا توجد مستحقات مفتوحة'}
            </div>
          </div>

          {/* Card 3: Live Collected Stripe Revenues */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C7DFCE] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#2D6A4F]">
                إيرادات Stripe المحصّلة فعلياً
              </span>
              <ArrowDownLeft className="w-3.5 h-3.5 text-[#2D6A4F] shrink-0" />
            </div>
            <div
              dir="ltr"
              className="text-base font-extrabold font-mono text-[#166534] tabular-nums text-right"
            >
              $
              {globalRevenueSummary.net_stripe_revenue_usd.toLocaleString(
                'en-US',
                { minimumFractionDigits: 2, maximumFractionDigits: 2 }
              )}{' '}
              <span className="text-[10.5px] font-bold text-[#166534]/65">
                USD
              </span>
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 tabular-nums pt-1.5 border-t border-[#EFE7DA]">
              {globalRevenueSummary.stripe_paid_count} اشتراك مدفوع
            </div>
          </div>

          {/* Card 4: Net Cash Position (USD) */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#335C67]/30 p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#335C67]">
                صافي المركز النقدي (USD)
              </span>
              <Wallet className="w-3.5 h-3.5 text-[#335C67] shrink-0" />
            </div>
            <div
              dir="ltr"
              className={`text-base font-extrabold font-mono tabular-nums text-right ${
                netUsdPosition >= 0 ? 'text-[#166534]' : 'text-[#B45309]'
              }`}
            >
              {netUsdPosition >= 0 ? '+' : '-'}$
              {Math.abs(netUsdPosition).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{' '}
              <span className="text-[10.5px] font-bold text-[#1F1F1C]/55">
                USD
              </span>
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 pt-1.5 border-t border-[#EFE7DA]">
              إيرادات Stripe − مصروفات USD
            </div>
          </div>

          {/* Card 5: Merged Entries Count + Documentation Ratio */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#D8C7B2] p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#1F1F1C]/75">
                القيود ونسبة التوثيق (Documented)
              </span>
              <Paperclip className="w-3.5 h-3.5 text-[#2D6A4F] shrink-0" />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 tabular-nums">
                <span className="text-base font-extrabold text-[#1F1F1C] font-mono">
                  {summary.total_count.toLocaleString('en-US')}{' '}
                  <span className="text-[11px] font-bold text-[#1F1F1C]/60 font-sans">
                    قيد
                  </span>
                </span>
                <span className="text-xs font-extrabold text-[#2D6A4F] font-mono">
                  {summary.documented_percent}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#EFE7DA] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#2D6A4F] transition-all duration-300"
                  style={{
                    width: `${Math.min(100, summary.documented_percent)}%`,
                  }}
                />
              </div>
            </div>
            <div className="text-[10.5px] text-[#1F1F1C]/55 tabular-nums pt-1.5 border-t border-[#EFE7DA]">
              {summary.documented_count} / {summary.total_count} موثّق —{' '}
              {summary.documented_percent}%
            </div>
          </div>
        </div>
      </section>

      {/* Zero-Trust Auto-Telemetry Mission Strip (System-Locked Read-Only) */}
      <AutoTelemetryMissionStrip
        roleProfileKey="ACCOUNTING_FINANCE"
        memberId={actorEmail}
        memberEmail={actorEmail}
        memberName={actorName}
        refreshKey={`${entries.length}_${summary.documented_count}_${summary.unpaid_count}`}
      />
        </>
      )}

      {/* =====================================================================
          TAB 2: LIVE STRIPE SUBSCRIPTION REVENUES (EXCLUSIVE FINANCIAL TAB)
         ===================================================================== */}
      {activeSection === 'revenues' && (
        <div
          data-testid="accounting-stripe-revenues-panel"
          className="space-y-4"
        >
          {/* 4 Live Financial Revenue KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* KPI 1: Net Real Stripe Revenue ($) */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#C7DFCE] p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1F1F1C]/75">
                  صافي إيرادات Stripe المحصّلة فعلياً ($)
                </span>
                <span className="w-8 h-8 rounded-xl bg-[#EEF6F1] border border-[#C7DFCE] text-[#2D6A4F] flex items-center justify-center shrink-0">
                  <CreditCard className="w-4 h-4" />
                </span>
              </div>
              <div
                dir="ltr"
                className="text-2xl font-extrabold font-mono text-[#166534] tabular-nums text-right"
              >
                $
                {revenueSummary.net_stripe_revenue_usd.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </div>
              <div className="text-[11px] text-[#1F1F1C]/55 pt-1 border-t border-[#EFE7DA]">
                مدفوعات نقدية حقيقية فقط (تستبعد أكواد الدعوة المجانية)
              </div>
            </div>

            {/* KPI 2: Paid Stripe Checkout Count */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#D8C7B2] p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1F1F1C]/75">
                  عدد الاشتراكات المدفوعة (Stripe Checkout)
                </span>
                <span className="w-8 h-8 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-[#335C67] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
              </div>
              <div className="text-2xl font-extrabold font-mono text-[#1F1F1C] tabular-nums">
                {revenueSummary.stripe_paid_count.toLocaleString('en-US')}
              </div>
              <div className="text-[11px] text-[#1F1F1C]/55 pt-1 border-t border-[#EFE7DA]">
                اشتراكات مؤكدة الدفع عبر بوابة Stripe الحية
              </div>
            </div>

            {/* KPI 3: Free Invite Code Activations ($0) */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#E6CFA6] p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#8B5E1A]">
                  تفعيلات كود الدعوة التأسيسي / المجاني ($0)
                </span>
                <span className="w-8 h-8 rounded-xl bg-[#FBF3E4] border border-[#E6CFA6] text-[#8B5E1A] flex items-center justify-center shrink-0">
                  <Ticket className="w-4 h-4" />
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-extrabold font-mono text-[#1F1F1C] tabular-nums">
                  {revenueSummary.invite_code_count.toLocaleString('en-US')}
                </span>
                <span className="text-xs font-mono font-extrabold text-[#8B5E1A] tabular-nums">
                  $0.00
                </span>
              </div>
              <div className="text-[11px] text-[#1F1F1C]/55 pt-1 border-t border-[#EFE7DA]">
                فصل محاسبي شفاف عن المشتركين الدافعين
              </div>
            </div>

            {/* KPI 4: ARPU */}
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#D8C7B2] p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1F1F1C]/75">
                  متوسط العائد لكل اشتراك مدفوع (ARPU)
                </span>
                <span className="w-8 h-8 rounded-xl bg-[#335C67]/10 border border-[#335C67]/25 text-[#335C67] flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </span>
              </div>
              <div
                dir="ltr"
                className="text-2xl font-extrabold font-mono text-[#335C67] tabular-nums text-right"
              >
                $
                {revenueSummary.arpu_usd.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </div>
              <div className="text-[11px] text-[#1F1F1C]/55 pt-1 border-t border-[#EFE7DA]">
                متوسط التحصيل الفعلي لكل اشتراك Stripe مدفوع
              </div>
            </div>
          </div>

          {/* Single-Row Minimalist Revenue Filter Bar + Popover + Icon-Only Excel Export */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] p-3">
            <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
              {/* 1. Instant Search */}
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-[#6B5744]/65 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={revSearchInput}
                  onChange={(e) => setRevSearchInput(e.target.value)}
                  placeholder="اسم المشترك، البريد، اسم العائلة، أو رقم عملية Stripe Session ID..."
                  className="w-full h-10 pr-9 pl-3 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:bg-[#FFFFFF] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C] placeholder:text-[#6B5744]/60"
                />
              </div>

              {/* 2. Inline Date Range right beside Search */}
              <div className="inline-flex items-center gap-1.5 h-10 px-2.5 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] shrink-0">
                <Calendar className="w-3.5 h-3.5 text-[#C26D4A] shrink-0" />
                <input
                  type="date"
                  aria-label="إيرادات من تاريخ"
                  title="من تاريخ"
                  value={revDateFrom}
                  onChange={(e) => setRevDateFrom(e.target.value)}
                  className="bg-transparent text-[11.5px] font-mono text-[#3E2B1C] focus:outline-none cursor-pointer w-[118px]"
                />
                <span className="text-[11px] text-[#6B5744]/60 select-none">
                  —
                </span>
                <input
                  type="date"
                  aria-label="إيرادات إلى تاريخ"
                  title="إلى تاريخ"
                  value={revDateTo}
                  onChange={(e) => setRevDateTo(e.target.value)}
                  className="bg-transparent text-[11.5px] font-mono text-[#3E2B1C] focus:outline-none cursor-pointer w-[118px]"
                />
              </div>

              {/* 3. Icon-Only Revenue Filters Popover Button */}
              <div className="relative shrink-0" ref={revExtraFilterRef}>
                <button
                  type="button"
                  onClick={() => setIsRevExtraFiltersOpen((prev) => !prev)}
                  title="فلاتر التصفية"
                  aria-label="فلاتر التصفية"
                  className={`relative w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition ${
                    revExtraActiveCount > 0 || isRevExtraFiltersOpen
                      ? 'bg-[#FAF6EE] border-[#C26D4A] text-[#C26D4A]'
                      : 'bg-[#FAF6EE] hover:bg-[#F3ECE1] border-[#E5D9C8] text-[#3E2B1C]'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  {revExtraActiveCount > 0 && (
                    <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C26D4A] text-white text-[10px] font-mono font-bold tabular-nums flex items-center justify-center shadow-xs">
                      {revExtraActiveCount}
                    </span>
                  )}
                </button>

                {isRevExtraFiltersOpen && (
                  <div className="absolute left-0 mt-2 w-80 bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] shadow-xl p-4 z-40 space-y-3 text-right">
                    <div className="flex items-center justify-between pb-2.5 border-b border-[#EFE7DA]">
                      <span className="text-xs font-extrabold text-[#3E2B1C] flex items-center gap-1.5">
                        <Filter className="w-3.5 h-3.5 text-[#C26D4A]" />
                        <span>فلاتر الإيرادات</span>
                      </span>
                      {activeRevenueFiltersCount > 0 && (
                        <button
                          type="button"
                          onClick={resetRevenueFilters}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C26D4A] hover:underline cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>
                            إعادة ضبط ({activeRevenueFiltersCount})
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-[#6B5744] mb-1">
                          قناة التفعيل
                        </label>
                        <select
                          aria-label="قناة التفعيل"
                          value={revChannelFilter}
                          onChange={(e) =>
                            setRevChannelFilter(
                              e.target.value as '' | 'STRIPE' | 'INVITE_CODE'
                            )
                          }
                          className="w-full px-2.5 py-2 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C] cursor-pointer"
                        >
                          <option value="">الكل</option>
                          <option value="STRIPE">مدفوع عبر Stripe فقط</option>
                          <option value="INVITE_CODE">
                            كود دعوة مجاني فقط
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#6B5744] mb-1">
                          الباقة
                        </label>
                        <select
                          aria-label="الباقة"
                          value={revPlanFilter}
                          onChange={(e) => setRevPlanFilter(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] focus:border-[#C26D4A] focus:outline-none text-xs text-[#3E2B1C] cursor-pointer"
                        >
                          <option value="">الكل</option>
                          <option value="basic">الباقة الأساسية (الكل)</option>
                          <option value="basic_monthly">
                            الباقة الأساسية — شهري
                          </option>
                          <option value="basic_yearly">
                            الباقة الأساسية — سنوي
                          </option>
                          <option value="premium">الباقة المميزة (الكل)</option>
                          <option value="premium_monthly">
                            الباقة المميزة — شهري
                          </option>
                          <option value="premium_yearly">
                            الباقة المميزة — سنوي
                          </option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Icon-Only Revenues Excel Export (Juthori Heritage Palette) */}
              <button
                type="button"
                data-testid="accounting-revenues-export-xlsx-btn"
                onClick={handleExportRevenuesExcel}
                title="تحميل سجل الإيرادات Excel (.xlsx)"
                aria-label="تحميل سجل الإيرادات Excel (.xlsx)"
                className="w-10 h-10 rounded-xl bg-[#FAF6EE] hover:bg-[#F3ECE1] border border-[#E5D9C8] hover:border-[#C26D4A] text-[#3E2B1C] hover:text-[#C26D4A] flex items-center justify-center cursor-pointer transition shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Organized Live Stripe Revenues Table */}
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#E5D9C8] overflow-hidden">
            <div className="px-4 py-3 bg-[#FAF6EE]/80 border-b border-[#E5D9C8] flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-[#3E2B1C] flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#C26D4A]" />
                <span>سجل إيرادات الاشتراكات الحية</span>
                <span className="px-2 py-0.5 rounded-md bg-[#FFFFFF] border border-[#E5D9C8] text-[11px] font-mono tabular-nums text-[#6B5744]">
                  {revenueRows.length} سجل
                </span>
              </div>
              {isLoadingRevenues && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#C26D4A]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جارٍ المزامنة الحية...</span>
                </span>
              )}
            </div>

            {isLoadingRevenues && revenueRows.length === 0 ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-12 rounded-xl bg-[#FAF7F2] border border-[#EFE7DA] animate-pulse"
                  />
                ))}
              </div>
            ) : revenuesError && revenueRows.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <AlertTriangle className="w-7 h-7 text-[#D97757] mx-auto" />
                <div className="text-sm font-extrabold text-[#1F1F1C]">
                  تعذر جلب سجل الإيرادات
                </div>
                <p className="text-xs text-[#1F1F1C]/65 max-w-md mx-auto">
                  {revenuesError}
                </p>
                <button
                  type="button"
                  onClick={() => void loadRevenues()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2D6A4F] text-white text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>إعادة المحاولة</span>
                </button>
              </div>
            ) : revenueRows.length === 0 ? (
              <div className="p-10 text-center space-y-2.5">
                <div className="w-12 h-12 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] text-[#2D6A4F] mx-auto flex items-center justify-center">
                  <CreditCard className="w-6 h-6" />
                </div>
                <div className="text-sm font-extrabold text-[#1F1F1C]">
                  {activeRevenueFiltersCount > 0
                    ? 'لا توجد إيرادات أو اشتراكات مطابقة للفلاتر الحالية'
                    : 'لا توجد سجلات إيرادات مسجلة حتى الآن'}
                </div>
                {activeRevenueFiltersCount > 0 && (
                  <button
                    type="button"
                    onClick={resetRevenueFilters}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EFE7DA] hover:bg-[#E5D9C7] text-[#1F1F1C] text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة ضبط الفلاتر</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[960px] text-right border-collapse">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E5DEC9] text-[11px] font-extrabold text-[#1F1F1C]/70">
                      <th className="py-3 px-4">تاريخ الدفع</th>
                      <th className="py-3 px-4">رقم عملية Stripe (Session ID)</th>
                      <th className="py-3 px-4">المشترك وبريده وعائلته</th>
                      <th className="py-3 px-4">الباقة</th>
                      <th className="py-3 px-4">قناة التفعيل</th>
                      <th className="py-3 px-4">المبلغ المحصّل والعملة</th>
                      <th className="py-3 px-4">حالة الاشتراك</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7DA] text-xs">
                    {revenueRows.map((row) => {
                      const isStripe = row.activation_channel === 'STRIPE';
                      const isInvite = row.activation_channel === 'INVITE_CODE';
                      const statusMeta = formatRevenueStatusAr(
                        row.subscription_status
                      );

                      return (
                        <tr
                          key={row.id}
                          className="hover:bg-[#FBF8F3] transition-colors"
                        >
                          {/* 1. Payment Date */}
                          <td className="py-3 px-4 align-top whitespace-nowrap font-mono font-bold text-[#1F1F1C] tabular-nums">
                            {row.payment_date || '—'}
                          </td>

                          {/* 2. Copyable Stripe Session ID / Invite Ref */}
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            {row.stripe_session_id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <code
                                  dir="ltr"
                                  title={row.stripe_session_id}
                                  className="text-[11px] font-mono bg-[#FAF7F2] text-[#1F1F1C]/80 px-2 py-0.5 rounded-md border border-[#D8C7B2] max-w-[180px] truncate"
                                >
                                  {row.stripe_session_id}
                                </code>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyStripeSession(
                                      row.stripe_session_id
                                    )
                                  }
                                  title="نسخ Stripe Session ID"
                                  className="p-1 rounded-md hover:bg-[#EFE7DA] text-[#1F1F1C]/60 hover:text-[#1F1F1C] cursor-pointer transition"
                                >
                                  {copiedSessionId === row.stripe_session_id ? (
                                    <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            ) : row.invite_code ? (
                              <span
                                dir="ltr"
                                className="text-[11px] font-mono text-[#8B5E1A] bg-[#FBF3E4] border border-[#E6CFA6] px-2 py-0.5 rounded-md"
                              >
                                {row.invite_code}
                              </span>
                            ) : (
                              <span className="text-[#1F1F1C]/40">—</span>
                            )}
                          </td>

                          {/* 3. Subscriber Name, Email & Family */}
                          <td className="py-3 px-4 align-top">
                            <div className="font-extrabold text-[#1F1F1C]">
                              {row.subscriber_name}
                            </div>
                            <div className="text-[11px] font-semibold text-[#D97757] mt-0.5">
                              عائلة {row.family_name}
                            </div>
                            {row.subscriber_email && (
                              <div
                                dir="ltr"
                                className="text-[11px] font-mono text-[#1F1F1C]/60 text-right mt-0.5"
                              >
                                {row.subscriber_email}
                              </div>
                            )}
                          </td>

                          {/* 4. Plan */}
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${
                                row.plan_tier === 'premium'
                                  ? 'bg-[#1C2A3A] text-[#E6B86A] border-[#1C2A3A]'
                                  : 'bg-[#FAF7F2] text-[#1F1F1C] border-[#D8C7B2]'
                              }`}
                            >
                              {row.plan_tier === 'premium' && (
                                <Crown className="w-3 h-3" />
                              )}
                              <span>{row.plan_label}</span>
                            </span>
                          </td>

                          {/* 5. Activation Channel Badge */}
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            {isStripe ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF6F1] text-[#166534] border border-[#C7DFCE] text-[11px] font-extrabold">
                                <span>💳 دفع Stripe</span>
                              </span>
                            ) : isInvite ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FBF3E4] text-[#8B5E1A] border border-[#E6CFA6] text-[11px] font-extrabold">
                                <span>🎟️ كود دعوة مجاني</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5F1E8] text-[#1F1F1C]/80 border border-[#D8C7B2] text-[11px] font-extrabold">
                                <span>⚙️ تفعيل إداري</span>
                              </span>
                            )}
                          </td>

                          {/* 6. Collected Amount & Currency */}
                          <td className="py-3 px-4 align-top whitespace-nowrap tabular-nums font-mono">
                            {isInvite || row.amount === 0 ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#FBF3E4] border border-[#E6CFA6] text-[#8B5E1A] text-[11px] font-bold">
                                $0.00 · مجاني
                              </span>
                            ) : (
                              <span
                                dir="ltr"
                                className="inline-block text-sm font-extrabold text-[#166534]"
                              >
                                ${row.amount.toFixed(2)}{' '}
                                <span className="text-[10px] font-bold text-[#166534]/75">
                                  {row.currency}
                                </span>
                              </span>
                            )}
                          </td>

                          {/* 7. Subscription Status */}
                          <td className="py-3 px-4 align-top whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold ${
                                statusMeta.isPositive
                                  ? 'text-[#166534]'
                                  : 'text-[#B45309]'
                              }`}
                            >
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  statusMeta.isPositive
                                    ? 'bg-[#16A34A]'
                                    : 'bg-[#D97706]'
                                }`}
                              />
                              <span>{statusMeta.label}</span>
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 1: REVIEW & EDIT MODAL (SMART SETTLEMENT + ZERO-GUESSING + MULTI-ATTACHMENT)
         ===================================================================== */}
      {isEditModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!isSavingEntry) setIsEditModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1F1C]/55 backdrop-blur-[2px] p-2 sm:p-5 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-6xl max-h-[94dvh] bg-[#FAF7F2] rounded-2xl border border-[#D8C7B2] shadow-2xl flex flex-col overflow-hidden text-right my-auto"
          >
            {/* Modal Header (Pure Juthori Calm Minimalism) */}
            <div className="px-4 sm:px-5 py-3.5 bg-[#FFFFFF] border-b border-[#E2D5C3] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#F4E6DC] border border-[#E5C9B6] text-[#C26D4A] flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4" />
                </span>
                <h3 className="text-sm sm:text-base font-extrabold font-display text-[#2C221E] truncate">
                  مراجعة واعتماد القيد المحاسبي قبل الحفظ
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {editingDraft.attachments.length > 0 && (() => {
                  const headerTargetAtt =
                    modalPreviewTab.kind === 'attachment'
                      ? editingDraft.attachments[modalPreviewTab.index] ||
                        editingDraft.attachments[0]
                      : editingDraft.attachments[0];
                  if (!headerTargetAtt) return null;
                  return (
                    <button
                      type="button"
                      data-testid="modal-header-deep-vision-btn"
                      disabled={isExtractingModalAtt}
                      onClick={() =>
                        void handleExtractActiveAttachmentInModal(
                          headerTargetAtt,
                          'deep'
                        )
                      }
                      title="استدعاء القراءة الذكية العميقة لاستكمال وإثراء الحقول الناقصة من المرفقات"
                      className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#DFD1BE] hover:border-[#C26D4A] text-[#4A3728] text-xs font-semibold cursor-pointer transition whitespace-nowrap disabled:opacity-55"
                    >
                      {isExtractingModalAtt ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C26D4A]" />
                          <span>جاري القراءة العميقة...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-[#C26D4A] shrink-0" />
                          <span>✨ إعادة قراءة ذكية عميقة</span>
                        </>
                      )}
                    </button>
                  );
                })()}
                <button
                  type="button"
                  disabled={isSavingEntry}
                  onClick={() => setIsEditModalOpen(false)}
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl hover:bg-[#EFE6D8] text-[#5C4736] hover:text-[#2C221E] cursor-pointer shrink-0 transition"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <form
              onSubmit={handleSaveEntryModal}
              className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4"
            >
              {/* Reconciliation & Duplicate Guard Banners (Warm Juthori Palette) */}
              {draftReconciliation &&
                draftReconciliation.open_unpaid_matches.length > 0 && (
                  <div
                    data-testid="reconciliation-open-unpaid-banner"
                    className="rounded-xl bg-[#FAF1E6] border border-[#C26D4A]/35 p-3.5 space-y-2.5 text-xs text-[#3E2B1C]"
                  >
                    {draftReconciliation.open_unpaid_matches.map((match) => (
                      <div
                        key={match.entry_id}
                        className="flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5 flex-1 min-w-[240px]">
                          <div className="font-extrabold leading-relaxed">
                            تم رصد فاتورة مستحقة مفتوحة مطابقة في السجل (
                            {match.description ||
                              match.receiver_vendor ||
                              'قيد مستحق'}{' '}
                            —{' '}
                            <span className="font-mono tabular-nums">
                              {formatAccountingMoney(
                                match.unpaid,
                                match.currency
                              )}
                            </span>{' '}
                            — فاتورة: {match.invoice_no || 'بدون رقم'})
                          </div>
                          {match.reason && (
                            <div className="text-[11px] text-[#6B5643]">
                              {match.reason}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          data-testid="reconciliation-settle-match-btn"
                          disabled={
                            Boolean(settlingMatchEntryId) || isSavingEntry
                          }
                          onClick={() =>
                            void handleSettleMatchedOpenEntry(match)
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2C221E] hover:bg-[#1E1613] text-[#FAF6EE] text-xs font-semibold cursor-pointer transition whitespace-nowrap shrink-0 disabled:opacity-50"
                        >
                          {settlingMatchEntryId === match.entry_id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {settlingMatchEntryId === match.entry_id
                              ? 'جاري إلحاق المستند والتسديد...'
                              : 'إلحاق المستند بها وتسديدها الآن (بدلاً من إنشاء صف مكرر)'}
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

              {draftReconciliation &&
                draftReconciliation.exact_duplicates.length > 0 && (
                  <div
                    data-testid="reconciliation-duplicate-warning-banner"
                    className="rounded-xl bg-[#FAF1E6] border border-[#C26D4A]/40 px-4 py-3 space-y-1.5 text-xs text-[#6B3E26]"
                  >
                    {draftReconciliation.exact_duplicates.map((dup, idx) => (
                      <div
                        key={`${dup.entry.entry_id || idx}`}
                        className="font-bold leading-relaxed"
                      >
                        تنبيه تكرار محتمل: {dup.reason} في قيد سابق بتاريخ{' '}
                        <span className="font-mono font-extrabold tabular-nums">
                          {dup.entry.payment_date ||
                            dup.entry.date_of_invoice ||
                            '—'}
                        </span>
                        {dup.entry.invoice_no
                          ? ` (فاتورة #${dup.entry.invoice_no})`
                          : ''}
                      </div>
                    ))}
                  </div>
                )}

              {draftWarnings.length > 0 && (
                <div className="px-4 py-2.5 rounded-xl bg-[#FAF6EE] border border-[#DFD1BE] text-xs text-[#5C4736] space-y-0.5">
                  <div className="font-extrabold text-[#3E2B1C]">ملاحظات محرك الاستخراج:</div>
                  {draftWarnings.map((w, i) => (
                    <div key={i}>• {w}</div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
                {/* Form 3 Balanced Bundles (8 cols — stacks cleanly BELOW document preview on mobile/tablet) */}
                <div className="order-2 lg:order-1 lg:col-span-8 space-y-4">
                  {/* Bundle 1: Financials, Adaptive Settlement & Dates */}
                  <div className="bg-[#FFFFFF] rounded-xl border border-[#E2D5C3] p-3.5 sm:p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EFE6D8]">
                      <h4 className="text-xs font-extrabold text-[#2C221E]">
                        1. المالية وحالة السداد والتواريخ
                      </h4>

                      {/* Unified Juthori 4-Way Settlement Switch (No Green / Blue / Indigo) */}
                      <div
                        data-testid="smart-settlement-switch"
                        role="radiogroup"
                        aria-label="حالة السداد"
                        className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#FAF6EE] border border-[#E2D5C3]"
                      >
                        <button
                          type="button"
                          role="radio"
                          aria-checked={settlementMode === 'paid'}
                          onClick={() => handleSettlementModeChange('paid')}
                          className={`min-h-[32px] px-3 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer inline-flex items-center whitespace-nowrap ${
                            settlementMode === 'paid'
                              ? 'bg-[#C26D4A] text-[#FAF6EE] border-[#C26D4A] shadow-sm'
                              : 'bg-white text-[#6B5643] border-[#E2D5C3] hover:border-[#C26D4A]/60 hover:text-[#2C221E]'
                          }`}
                        >
                          <span>مسدد Paid</span>
                        </button>

                        <button
                          type="button"
                          role="radio"
                          aria-checked={settlementMode === 'unpaid'}
                          onClick={() => handleSettlementModeChange('unpaid')}
                          className={`min-h-[32px] px-3 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer inline-flex items-center whitespace-nowrap ${
                            settlementMode === 'unpaid'
                              ? 'bg-[#C26D4A] text-[#FAF6EE] border-[#C26D4A] shadow-sm'
                              : 'bg-white text-[#6B5643] border-[#E2D5C3] hover:border-[#C26D4A]/60 hover:text-[#2C221E]'
                          }`}
                        >
                          <span>مستحق Unpaid</span>
                        </button>

                        <button
                          type="button"
                          role="radio"
                          aria-checked={settlementMode === 'partial'}
                          onClick={() => handleSettlementModeChange('partial')}
                          className={`min-h-[32px] px-3 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer inline-flex items-center whitespace-nowrap ${
                            settlementMode === 'partial'
                              ? 'bg-[#C26D4A] text-[#FAF6EE] border-[#C26D4A] shadow-sm'
                              : 'bg-white text-[#6B5643] border-[#E2D5C3] hover:border-[#C26D4A]/60 hover:text-[#2C221E]'
                          }`}
                        >
                          <span>سداد جزئي Partial</span>
                        </button>

                        <button
                          type="button"
                          role="radio"
                          aria-checked={settlementMode === 'refunded'}
                          onClick={() => handleSettlementModeChange('refunded')}
                          className={`min-h-[32px] px-3 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer inline-flex items-center whitespace-nowrap ${
                            settlementMode === 'refunded'
                              ? 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E] shadow-sm'
                              : 'bg-white text-[#6B5643] border-[#E2D5C3] hover:border-[#C26D4A]/60 hover:text-[#2C221E]'
                          }`}
                        >
                          <span>مسترد Refunded</span>
                        </button>
                      </div>
                    </div>

                    {/* Row 1 (Adaptive — unified warm Juthori inputs) */}
                    <div
                      className={`grid gap-3 ${
                        settlementMode === 'paid'
                          ? 'grid-cols-2 md:grid-cols-4'
                          : settlementMode === 'unpaid'
                          ? 'grid-cols-1 sm:grid-cols-3'
                          : 'grid-cols-2 md:grid-cols-5'
                      }`}
                    >
                      {settlementMode === 'refunded' && (
                        <>
                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-bold text-[#4A3728]">
                              المبلغ المسترد (Refunded Amount)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={editingDraft.refunded_amount ?? 0}
                              onChange={(e) =>
                                setEditingDraft((p) => ({
                                  ...p,
                                  settlement_mode: 'REFUNDED',
                                  refunded_amount: Number(e.target.value || 0),
                                  unpaid: 0,
                                }))
                              }
                              className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl border text-xs font-mono font-bold tabular-nums focus:outline-none bg-[#FAF6EE] border-[#E2D5C3] focus:bg-[#FFFFFF] focus:border-[#C26D4A] text-[#2C221E]"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-[11px] font-bold text-[#4A3728]">
                              صافي المدفوع بعد الاسترداد (Paid)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={editingDraft.paid}
                              onChange={(e) =>
                                setEditingDraft((p) => ({
                                  ...p,
                                  settlement_mode: 'REFUNDED',
                                  paid: Number(e.target.value || 0),
                                  unpaid: 0,
                                }))
                              }
                              className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl border text-xs font-mono font-bold tabular-nums focus:outline-none bg-[#FAF6EE] border-[#E2D5C3] focus:bg-[#FFFFFF] focus:border-[#C26D4A] text-[#2C221E]"
                            />
                          </div>
                        </>
                      )}

                      {(settlementMode === 'paid' ||
                        settlementMode === 'partial') && (
                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-bold text-[#4A3728]">
                            المبلغ المدفوع (Paid)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={editingDraft.paid}
                            onChange={(e) =>
                              setEditingDraft((p) => ({
                                ...p,
                                paid: Number(e.target.value || 0),
                                unpaid:
                                  settlementMode === 'paid' ? 0 : p.unpaid,
                              }))
                            }
                            className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl border text-xs font-mono font-bold tabular-nums focus:outline-none bg-[#FAF6EE] border-[#E2D5C3] focus:bg-[#FFFFFF] focus:border-[#C26D4A] text-[#2C221E]"
                          />
                        </div>
                      )}

                      {(settlementMode === 'unpaid' ||
                        settlementMode === 'partial') && (
                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-bold text-[#4A3728]">
                            المبلغ المستحق (Unpaid)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={editingDraft.unpaid}
                            onChange={(e) =>
                              setEditingDraft((p) => ({
                                ...p,
                                unpaid: Number(e.target.value || 0),
                                paid: settlementMode === 'unpaid' ? 0 : p.paid,
                              }))
                            }
                            className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl border text-xs font-mono font-bold tabular-nums focus:outline-none bg-[#FAF6EE] border-[#E2D5C3] focus:bg-[#FFFFFF] focus:border-[#C26D4A] text-[#2C221E]"
                          />
                        </div>
                      )}

                      <div>
                        {renderLookupSelectWithAdd(
                          'العملة (Currency)',
                          'currency',
                          lookups.currency,
                          editingDraft.currency
                        )}
                      </div>

                      {settlementMode === 'refunded' && (
                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-bold text-[#4A3728]">
                            تاريخ الاسترداد (Refund Date)
                          </label>
                          <input
                            type="date"
                            value={editingDraft.refund_date || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditingDraft((p) => ({
                                ...p,
                                refund_date: val,
                                payment_date: val,
                              }));
                            }}
                            className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl bg-[#FAF6EE] border border-[#E2D5C3] focus:bg-[#FFFFFF] focus:border-[#C26D4A] focus:outline-none text-xs font-mono text-[#2C221E]"
                          />
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-[#1F1F1C]/80">
                          تاريخ الفاتورة (Date of invoice)
                        </label>
                        <input
                          type="date"
                          value={editingDraft.date_of_invoice}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditingDraft((p) => {
                              const prevInvoice = normalizeDateIso(
                                p.date_of_invoice || ''
                              );
                              const prevPayment = normalizeDateIso(
                                p.payment_date || ''
                              );
                              const origEntryDate =
                                originalEntryDateRef.current ||
                                normalizeDateIso(
                                  p.entry_date || p.created_at || ''
                                );
                              const shouldSyncPayment =
                                settlementMode === 'paid' &&
                                !paymentDateManuallyEditedRef.current &&
                                (!prevPayment ||
                                  prevPayment === prevInvoice ||
                                  (Boolean(origEntryDate) &&
                                    prevPayment === origEntryDate));
                              return {
                                ...p,
                                date_of_invoice: val,
                                payment_date: shouldSyncPayment
                                  ? val
                                  : p.payment_date,
                              };
                            });
                          }}
                          className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FFFFFF] focus:border-[#D97757] focus:outline-none text-xs font-mono text-[#1F1F1C]"
                        />
                      </div>

                      {(settlementMode === 'paid' ||
                        settlementMode === 'partial') && (
                        <div className="space-y-1.5">
                          <label className="block text-[11px] font-bold text-[#1F1F1C]/80">
                            تاريخ السداد (Payment date)
                          </label>
                          <input
                            type="date"
                            value={editingDraft.payment_date}
                            onChange={(e) => {
                              const val = e.target.value;
                              paymentDateManuallyEditedRef.current = true;
                              setEditingDraft((p) => ({
                                ...p,
                                payment_date: val,
                                date_of_invoice:
                                  settlementMode === 'paid' &&
                                  !p.date_of_invoice
                                    ? val
                                    : p.date_of_invoice,
                              }));
                            }}
                            className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FFFFFF] focus:border-[#D97757] focus:outline-none text-xs font-mono text-[#1F1F1C]"
                          />
                        </div>
                      )}
                    </div>

                    {/* Row 2: Invoice No. & Transaction ID (50% / 50%) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-[#1F1F1C]/80">
                          رقم الفاتورة (Invoice No.)
                        </label>
                        <input
                          type="text"
                          value={editingDraft.invoice_no}
                          onChange={(e) =>
                            setEditingDraft((p) => ({
                              ...p,
                              invoice_no: e.target.value,
                            }))
                          }
                          placeholder="INV-2026-001"
                          className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FFFFFF] focus:border-[#D97757] focus:outline-none text-xs font-mono text-[#1F1F1C]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-[#1F1F1C]/80">
                          رقم العملية (Transaction ID)
                        </label>
                        <input
                          type="text"
                          value={editingDraft.transaction_id}
                          onChange={(e) =>
                            setEditingDraft((p) => ({
                              ...p,
                              transaction_id: e.target.value,
                            }))
                          }
                          placeholder="رقم العملية أو الإيصال (Receipt # / Bank Ref / Stripe ID)"
                          className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FFFFFF] focus:border-[#D97757] focus:outline-none text-xs font-mono text-[#1F1F1C]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Bundle 2: Vendor, Description & Accounting Classification */}
                  <div className="bg-[#FFFFFF] rounded-xl border border-[#E2D5C3] p-3.5 sm:p-4 space-y-3.5">
                    <h4 className="text-xs font-extrabold text-[#2C221E] pb-2 border-b border-[#EFE6D8]">
                      2. المورد والبيان والتوجيه المحاسبي
                    </h4>

                    {/* Row 1: Vendor (4 cols) + Description (8 cols) */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                      <div className="md:col-span-4 space-y-1.5">
                        {renderLookupSelectWithAdd(
                          'المورد (Receiver / Vendor)',
                          'receiver_vendor',
                          lookups.receiver_vendor,
                          editingDraft.receiver_vendor
                        )}

                        {/* Calm Single-Line Inline Micro-Hint for Unlisted Vendor */}
                        {draftVendorHint && !editingDraft.receiver_vendor && (
                          <div
                            data-testid="accounting-vendor-hint-chip"
                            className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 pt-0.5 leading-snug"
                          >
                            <span>المورد بالمستند:</span>
                            <strong className="font-semibold text-stone-700">
                              {draftVendorHint}
                            </strong>
                            <button
                              type="button"
                              disabled={isAddingVendorHint}
                              onClick={(e) => void handleAcceptVendorHint(e)}
                              className="text-[#C26D4A] hover:underline font-semibold cursor-pointer transition disabled:opacity-50 whitespace-nowrap"
                            >
                              {isAddingVendorHint
                                ? 'جاري الإضافة...'
                                : '+ إضافة واعتماد'}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setDraftVendorHint(null);
                                setEditingDraft((prev) => ({
                                  ...prev,
                                  detected_vendor_hint: '',
                                }));
                              }}
                              title="تجاهل"
                              aria-label="تجاهل اقتراح المورد"
                              className="text-stone-400 hover:text-stone-600 px-0.5 cursor-pointer transition leading-none"
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="md:col-span-8 space-y-1.5">
                        <label className="block text-[11px] font-bold text-[#1F1F1C]/80">
                          البيان المحاسبي (Description)
                        </label>
                        <input
                          type="text"
                          value={editingDraft.description}
                          onChange={(e) =>
                            setEditingDraft((p) => ({
                              ...p,
                              description: e.target.value,
                            }))
                          }
                          placeholder="وصف واضح للمصروف أو الفاتورة..."
                          className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FFFFFF] focus:border-[#D97757] focus:outline-none text-xs text-[#1F1F1C]"
                        />
                      </div>
                    </div>

                    {/* Row 2: Cost Center / Type / Main Category / Sub Category (4 clean columns) */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {renderLookupSelectWithAdd(
                        'مركز التكلفة (Cost center)',
                        'cost_center',
                        lookups.cost_center,
                        editingDraft.cost_center
                      )}
                      {renderLookupSelectWithAdd(
                        'النوع (Type)',
                        'entry_type',
                        lookups.entry_type,
                        editingDraft.entry_type
                      )}
                      {renderLookupSelectWithAdd(
                        'التصنيف الرئيسي (Main Category)',
                        'main_category',
                        lookups.main_category,
                        editingDraft.main_category
                      )}
                      {renderLookupSelectWithAdd(
                        'التصنيف الفرعي (Sub Category)',
                        'sub_category',
                        lookups.sub_category,
                        editingDraft.sub_category
                      )}
                    </div>
                  </div>

                  {/* Bundle 3: Approvals & Notes (Documented is auto-computed in background) */}
                  <div className="bg-[#FFFFFF] rounded-xl border border-[#E2D5C3] p-3.5 sm:p-4 space-y-3">
                    <h4 className="text-xs font-extrabold text-[#2C221E] pb-2 border-b border-[#EFE6D8]">
                      3. الاعتماد والملاحظات
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-[#1F1F1C]/80">
                          طالب الصرف (Requested By)
                        </label>
                        <input
                          type="text"
                          value={editingDraft.requested_by}
                          onChange={(e) =>
                            setEditingDraft((p) => ({
                              ...p,
                              requested_by: e.target.value,
                            }))
                          }
                          placeholder="اتركه فارغاً أو أدخل مقدم الطلب"
                          className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FFFFFF] focus:border-[#D97757] focus:outline-none text-xs text-[#1F1F1C]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-[#1F1F1C]/80">
                          المعتمد (Approved By)
                        </label>
                        <input
                          type="text"
                          value={editingDraft.approved_by}
                          onChange={(e) =>
                            setEditingDraft((p) => ({
                              ...p,
                              approved_by: e.target.value,
                            }))
                          }
                          placeholder="اتركه فارغاً أو أدخل المعتمد"
                          className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FFFFFF] focus:border-[#D97757] focus:outline-none text-xs text-[#1F1F1C]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-[#1F1F1C]/80">
                        ملاحظات إضافية (Notes)
                      </label>
                      <textarea
                        rows={2}
                        value={editingDraft.notes}
                        onChange={(e) =>
                          setEditingDraft((p) => ({
                            ...p,
                            notes: e.target.value,
                          }))
                        }
                        placeholder="أي ملاحظات محاسبية إضافية..."
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FFFFFF] focus:border-[#D97757] focus:outline-none text-xs text-[#1F1F1C] resize-y"
                      />
                    </div>
                  </div>
                </div>

                {/* Side Sleek Multi-Attachment Switcher & Preview Panel (4 cols — Pure Juthori Palette) */}
                <div className="order-1 lg:order-2 lg:col-span-4 bg-[#FFFFFF] rounded-xl border border-[#E2D5C3] p-3.5 sm:p-4 space-y-3 lg:sticky lg:top-0">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFE6D8]">
                    <h4 className="text-xs font-extrabold text-[#2C221E] flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-[#C26D4A]" />
                      <span>
                        مرفقات القيد والمعاينة ({editingDraft.attachments.length})
                      </span>
                    </h4>
                    {(() => {
                      const ds = getEntryDocumentationStatus(editingDraft);
                      return (
                        <span className="text-[10.5px] font-semibold text-[#6B5643]">
                          {ds.label}
                        </span>
                      );
                    })()}
                  </div>

                  {/* Segmented File Pills Strip (Warm Charcoal Active Pill + Smart Coded Name) */}
                  <div
                    data-testid="modal-attachment-pills"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {editingDraft.attachments.map((att, idx) => {
                      const meta = getAccountingDocRoleMeta(att.doc_role);
                      const isActive =
                        modalPreviewTab.kind === 'attachment' &&
                        modalPreviewTab.index === idx;
                      const isEditingRole =
                        editingAttRoleId === att.attachment_id;
                      const codedName = getCodedAttachmentDisplayName(
                        editingDraft,
                        att,
                        idx
                      );
                      return (
                        <div
                          key={`${att.attachment_id}-${idx}`}
                          className={`inline-flex items-center gap-1 rounded-xl border text-[11px] font-semibold transition max-w-full ${
                            isActive
                              ? 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E] shadow-xs'
                              : 'bg-[#FAF6EE] text-[#4A3728] border-[#DFD1BE] hover:bg-[#EFE6D8]'
                          }`}
                        >
                          {isEditingRole ? (
                            <select
                              autoFocus
                              aria-label="تغيير نوع المرفق"
                              value={
                                att.doc_role && att.doc_role !== 'AUTO'
                                  ? att.doc_role
                                  : 'INVOICE'
                              }
                              onBlur={() => setEditingAttRoleId(null)}
                              onChange={(e) =>
                                handleUpdateDraftAttachmentRole(
                                  att.attachment_id,
                                  e.target.value as AccountingDocRole
                                )
                              }
                              className="mx-1 my-0.5 px-1.5 py-0.5 rounded bg-[#FFFFFF] text-[#2C221E] border border-[#C26D4A] text-[10.5px] font-bold focus:outline-none"
                            >
                              {ACCOUNTING_DOC_ROLE_OPTIONS.filter(
                                (o) => o.value !== 'AUTO'
                              ).map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.icon} {opt.shortAr}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingAttRoleId(att.attachment_id);
                              }}
                              title="اضغط لتغيير تصنيف المستند"
                              className={`inline-flex items-center gap-1 pr-2 pl-1 py-1.5 cursor-pointer shrink-0 transition ${
                                isActive
                                  ? 'text-[#E8A87C] hover:text-[#FAF6EE]'
                                  : 'text-[#C26D4A] hover:text-[#2C221E]'
                              }`}
                            >
                              <span className="underline decoration-dotted underline-offset-2">
                                {meta.shortAr}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setModalPreviewTab({
                                kind: 'attachment',
                                index: idx,
                              })
                            }
                            className="inline-flex items-center px-1 py-1.5 cursor-pointer truncate max-w-[165px]"
                            title={`معاينة ${codedName}`}
                          >
                            <span
                              dir="ltr"
                              className="truncate font-mono text-[10.5px]"
                            >
                              {codedName}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveDraftAttachment(att.attachment_id)
                            }
                            title="إزالة هذا المرفق"
                            className={`pl-1.5 pr-1 py-1.5 cursor-pointer ${
                              isActive
                                ? 'text-[#FAF6EE]/70 hover:text-[#FAF6EE]'
                                : 'text-[#8C7A68] hover:text-[#C26D4A]'
                            }`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}

                    {(draftExtractedPreview || editingDraft.email_text) && (
                      <button
                        type="button"
                        onClick={() => setModalPreviewTab({ kind: 'email' })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition whitespace-nowrap ${
                          modalPreviewTab.kind === 'email'
                            ? 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E]'
                            : 'bg-[#FAF6EE] text-[#4A3728] border-[#DFD1BE] hover:bg-[#EFE6D8]'
                        }`}
                      >
                        <span>نص الإيميل</span>
                      </button>
                    )}
                  </div>

                  {/* Calm Light Secondary Attachment Action Strip */}
                  <div className="space-y-1.5">
                    <input
                      ref={complementaryFileInputRef}
                      type="file"
                      accept="application/pdf,image/png,image/jpeg,image/webp"
                      onChange={(e) =>
                        void handleUploadComplementaryFile(
                          e.target.files?.[0] || null,
                          'edit_modal'
                        )
                      }
                      className="hidden"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid="modal-upload-complementary-btn"
                        disabled={isUploadingComplementary}
                        onClick={() =>
                          complementaryFileInputRef.current?.click()
                        }
                        className="min-h-[38px] inline-flex items-center justify-center gap-1.5 bg-[#FAF6EE] hover:bg-[#EFE6D8] text-[#4A3728] border border-[#DFD1BE] hover:border-[#C26D4A]/60 text-xs font-semibold rounded-xl py-1.5 px-3 cursor-pointer transition whitespace-nowrap disabled:opacity-50"
                      >
                        {isUploadingComplementary ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C26D4A]" />
                        ) : (
                          <Plus className="w-3.5 h-3.5 text-[#C26D4A]" />
                        )}
                        <span>إرفاق ملف</span>
                      </button>

                      <button
                        type="button"
                        data-testid="edit-modal-camera-scan-btn"
                        disabled={isUploadingComplementary}
                        onClick={() => handleSmartCameraScan('edit_modal')}
                        className="min-h-[38px] inline-flex items-center justify-center gap-1.5 bg-[#FAF6EE] hover:bg-[#EFE6D8] text-[#4A3728] border border-[#DFD1BE] hover:border-[#C26D4A]/60 text-xs font-semibold rounded-xl py-1.5 px-3 cursor-pointer transition whitespace-nowrap disabled:opacity-50"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#C26D4A] shrink-0" />
                        <span>مسح بالكاميرا</span>
                      </button>
                    </div>

                    {complementaryError && (
                      <div className="text-[11px] font-bold text-[#8A2C12]">
                        {complementaryError}
                      </div>
                    )}
                  </div>

                  {/* Unified Single-Frame Preview Viewport (No Duplicate Extract Button) */}
                  {(() => {
                    const activeIndex =
                      modalPreviewTab.kind === 'attachment'
                        ? modalPreviewTab.index < editingDraft.attachments.length
                          ? modalPreviewTab.index
                          : 0
                        : -1;
                    const activeAtt =
                      activeIndex >= 0
                        ? editingDraft.attachments[activeIndex] || null
                        : null;
                    const emailContent =
                      draftExtractedPreview || editingDraft.email_text || '';

                    if (modalPreviewTab.kind === 'email' && emailContent) {
                      return (
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold text-[#6B5643]">
                            النص المستخرج / إيميل التأكيد:
                          </div>
                          <pre
                            dir="auto"
                            className="p-3 rounded-xl bg-[#FAF6EE] border border-[#EFE6D8] text-[11px] text-[#2C221E]/85 whitespace-pre-wrap break-words max-h-80 overflow-y-auto font-sans leading-relaxed"
                          >
                            {emailContent}
                          </pre>
                        </div>
                      );
                    }

                    if (activeAtt) {
                      const srcUrl =
                        activeAtt.local_data_url ||
                        buildAccountingAttachmentUrl(activeAtt.attachment_id);
                      const codedDownloadName = getCodedAttachmentDisplayName(
                        editingDraft,
                        activeAtt,
                        activeIndex
                      );
                      return (
                        <div className="space-y-2">
                          <div className="rounded-xl border border-[#EFE6D8] overflow-hidden bg-[#FAF6EE]">
                            {isImageMimeOrName(
                              activeAtt.mime_type,
                              activeAtt.filename
                            ) ? (
                              <img
                                src={srcUrl}
                                alt={codedDownloadName}
                                className="w-full max-h-72 object-contain bg-white"
                              />
                            ) : (
                              <iframe
                                title={`معاينة ${codedDownloadName}`}
                                src={srcUrl}
                                className="w-full h-72 bg-white"
                              />
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] pt-0.5">
                            <span
                              dir="ltr"
                              title={codedDownloadName}
                              className="font-mono text-[#5C4736] truncate flex-1 min-w-0"
                            >
                              {codedDownloadName}
                            </span>
                            <a
                              href={srcUrl}
                              download={codedDownloadName}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#DFD1BE] text-[#C26D4A] hover:text-[#2C221E] font-semibold transition shrink-0"
                            >
                              <Download className="w-3 h-3" />
                              <span>تحميل</span>
                            </a>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div className="rounded-xl border border-dashed border-[#DFD1BE] bg-[#FAF6EE] p-6 text-center space-y-1.5">
                        <Paperclip className="w-5 h-5 text-[#8C7A68] mx-auto" />
                        <div className="text-xs font-bold text-[#4A3728]">
                          لا توجد مرفقات لهذا القيد بعد
                        </div>
                        <p className="text-[11px] text-[#7A6552]">
                          يمكنك إرفاق فاتورة أو إيصال سداد أو لصق لقطة شاشة مباشرة عبر Ctrl+V.
                        </p>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {saveEntryError && (
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#FDF2EE] border border-[#C26D4A]/40 text-xs font-bold text-[#8A2C12]">
                  <AlertTriangle className="w-4 h-4 text-[#C26D4A] shrink-0" />
                  <span>{saveEntryError}</span>
                </div>
              )}

              {/* Modal Footer (Authentic Juthori Terracotta Save CTA) */}
              <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-[#E2D5C3]">
                <button
                  type="button"
                  disabled={isSavingEntry}
                  onClick={() => setIsEditModalOpen(false)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#EFE6D8] hover:bg-[#E4D7C5] text-xs font-semibold text-[#4A3728] cursor-pointer transition disabled:opacity-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  data-testid="accounting-save-entry-btn"
                  disabled={isSavingEntry}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 bg-[#C26D4A] hover:bg-[#AD5D3D] text-[#FAF6EE] rounded-xl px-6 py-2.5 text-xs sm:text-[13px] font-semibold shadow-sm cursor-pointer transition disabled:opacity-50"
                >
                  {isSavingEntry ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري الحفظ في السجل...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>اعتماد وحفظ الصف في السجل</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: SLEEK MULTI-ATTACHMENT SWITCHER & COMPLEMENTARY UPLOAD MODAL
         ===================================================================== */}
      {previewEntryModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!isUploadingStandaloneAtt) {
              setPreviewEntryModal(null);
              setCopiedEmail(false);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1F1C]/60 backdrop-blur-[2px] p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl h-[86dvh] bg-[#FAF7F2] rounded-2xl border border-[#D8C7B2] shadow-2xl flex flex-col overflow-hidden text-right"
          >
            {/* Header */}
            <div className="px-5 py-3.5 bg-[#FFFFFF] border-b border-[#D8C7B2] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Paperclip className="w-4 h-4 text-[#D97757] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#1F1F1C] truncate">
                    مستندات ومرفقات القيد{' '}
                    {previewEntryModal.invoice_no
                      ? `(#${previewEntryModal.invoice_no})`
                      : ''}
                  </div>
                  <div className="text-[11px] text-[#1F1F1C]/60 truncate">
                    {previewEntryModal.receiver_vendor ||
                      previewEntryModal.description ||
                      'قيد محاسبي'}{' '}
                    ·{' '}
                    {(() => {
                      const ds = getEntryDocumentationStatus(previewEntryModal);
                      return `${ds.badgeIcon} ${ds.label}`;
                    })()}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {standalonePreviewTab.kind === 'attachment' &&
                  previewEntryModal.attachments[standalonePreviewTab.index] && (() => {
                    const activeStandaloneAtt =
                      previewEntryModal.attachments[standalonePreviewTab.index];
                    const codedStandaloneName = getCodedAttachmentDisplayName(
                      previewEntryModal,
                      activeStandaloneAtt,
                      standalonePreviewTab.index
                    );
                    return (
                      <a
                        href={buildAccountingAttachmentUrl(
                          activeStandaloneAtt.attachment_id
                        )}
                        download={codedStandaloneName}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3D] text-[#FAF6EE] text-xs font-semibold transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تحميل المرفق</span>
                      </a>
                    );
                  })()}
                {standalonePreviewTab.kind === 'email' &&
                  previewEntryModal.email_text && (
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(
                          previewEntryModal.email_text!
                        );
                        setCopiedEmail(true);
                        setTimeout(() => setCopiedEmail(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#DFD1BE] text-xs font-semibold text-[#4A3728] cursor-pointer"
                    >
                      {copiedEmail ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#C26D4A]" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ الإيميل</span>
                        </>
                      )}
                    </button>
                  )}
                <button
                  type="button"
                  disabled={isUploadingStandaloneAtt}
                  onClick={() => {
                    setPreviewEntryModal(null);
                    setCopiedEmail(false);
                  }}
                  className="p-1.5 rounded-lg hover:bg-[#EFE6D8] text-[#5C4736] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Segmented File Pills Switcher + Complementary Upload Strip */}
            <div className="px-5 py-2.5 bg-[#FAF6EE] border-b border-[#E2D5C3] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {previewEntryModal.attachments.map((att, idx) => {
                  const meta = getAccountingDocRoleMeta(att.doc_role);
                  const isActive =
                    standalonePreviewTab.kind === 'attachment' &&
                    standalonePreviewTab.index === idx;
                  const codedStandaloneName = getCodedAttachmentDisplayName(
                    previewEntryModal,
                    att,
                    idx
                  );
                  return (
                    <button
                      key={`${att.attachment_id}-${idx}`}
                      type="button"
                      onClick={() =>
                        setStandalonePreviewTab({
                          kind: 'attachment',
                          index: idx,
                        })
                      }
                      title={codedStandaloneName}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition max-w-[260px] ${
                        isActive
                          ? 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E]'
                          : 'bg-[#FFFFFF] text-[#4A3728] border-[#DFD1BE] hover:bg-[#EFE6D8]'
                      }`}
                    >
                      <span className="shrink-0">{meta.shortAr}:</span>
                      <span dir="ltr" className="truncate font-mono text-[11px]">
                        {codedStandaloneName}
                      </span>
                    </button>
                  );
                })}

                {previewEntryModal.email_text && (
                  <button
                    type="button"
                    onClick={() => setStandalonePreviewTab({ kind: 'email' })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                      standalonePreviewTab.kind === 'email'
                        ? 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E]'
                        : 'bg-[#FFFFFF] text-[#4A3728] border-[#DFD1BE] hover:bg-[#EFE6D8]'
                    }`}
                  >
                    <span>نص الإيميل</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <select
                  aria-label="نوع المستند المكمل للرفع"
                  value={standaloneUploadRole}
                  onChange={(e) =>
                    setStandaloneUploadRole(e.target.value as AccountingDocRole)
                  }
                  className="min-h-[36px] px-2 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#DFD1BE] text-[11px] font-semibold text-[#4A3728] focus:outline-none focus:border-[#C26D4A]"
                >
                  {ACCOUNTING_DOC_ROLE_OPTIONS.filter(
                    (o) => o.value !== 'AUTO'
                  ).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.icon} {opt.shortAr}
                    </option>
                  ))}
                </select>
                <input
                  ref={standaloneFileInputRef}
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) =>
                    void handleUploadComplementaryFile(
                      e.target.files?.[0] || null,
                      'standalone_modal'
                    )
                  }
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isUploadingStandaloneAtt}
                  onClick={() => standaloneFileInputRef.current?.click()}
                  className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] text-[#4A3728] border border-[#DFD1BE] hover:border-[#C26D4A]/60 text-xs font-semibold cursor-pointer transition whitespace-nowrap disabled:opacity-50"
                >
                  {isUploadingStandaloneAtt ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C26D4A]" />
                  ) : (
                    <Plus className="w-3.5 h-3.5 text-[#C26D4A]" />
                  )}
                  <span>إرفاق ملف</span>
                </button>
                <button
                  type="button"
                  data-testid="standalone-modal-camera-scan-btn"
                  disabled={isUploadingStandaloneAtt}
                  onClick={() => handleSmartCameraScan('standalone_modal')}
                  className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] text-[#4A3728] border border-[#DFD1BE] hover:border-[#C26D4A]/60 text-xs font-semibold cursor-pointer transition whitespace-nowrap disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5 text-[#C26D4A]" />
                  <span>مسح بالكاميرا</span>
                </button>
              </div>
            </div>

            {standaloneUploadError && (
              <div className="mx-5 mt-3 px-3 py-2 rounded-xl bg-[#FDF2EE] border border-[#D97757]/40 text-xs font-bold text-[#8A2C12]">
                {standaloneUploadError}
              </div>
            )}

            {/* Single Unified Preview Frame */}
            <div className="flex-1 bg-[#EFE7DA]/60 p-4 overflow-auto flex items-center justify-center">
              {standalonePreviewTab.kind === 'email' &&
              previewEntryModal.email_text ? (
                <pre
                  dir="auto"
                  className="w-full h-full p-5 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] text-xs text-[#1F1F1C] whitespace-pre-wrap break-words overflow-y-auto font-sans leading-relaxed"
                >
                  {previewEntryModal.email_text}
                </pre>
              ) : standalonePreviewTab.kind === 'attachment' &&
                previewEntryModal.attachments[standalonePreviewTab.index] ? (
                (() => {
                  const att =
                    previewEntryModal.attachments[standalonePreviewTab.index];
                  const url =
                    att.local_data_url ||
                    buildAccountingAttachmentUrl(att.attachment_id);
                  return isImageMimeOrName(att.mime_type, att.filename) ? (
                    <img
                      src={url}
                      alt={att.filename}
                      className="max-w-full max-h-full object-contain rounded-xl border border-[#D8C7B2] bg-white shadow-sm"
                    />
                  ) : (
                    <iframe
                      title={`معاينة ${att.filename}`}
                      src={url}
                      className="w-full h-full rounded-xl border border-[#D8C7B2] bg-white"
                    />
                  );
                })()
              ) : (
                <div className="text-center space-y-2 max-w-sm">
                  <Paperclip className="w-8 h-8 text-[#1F1F1C]/35 mx-auto" />
                  <div className="text-sm font-extrabold text-[#1F1F1C]">
                    لا توجد مرفقات محفوظة لهذا القيد
                  </div>
                  <p className="text-xs text-[#1F1F1C]/60">
                    اختر نوع المستند (فاتورة أو إيصال سداد) ثم اضغط «+ إرفاق مستند مكمل» لربطه فوراً بالقيد.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: SMART SETTLE MODAL FOR UNPAID ENTRIES (OCR PROOF OR DIRECT SETTLE)
         ===================================================================== */}
      {quickSettleEntry && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!isQuickSettling) setQuickSettleEntry(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1F1C]/55 backdrop-blur-[2px] p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#FAF7F2] rounded-2xl border border-[#D8C7B2] shadow-2xl p-5 space-y-4 text-right my-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#EEF6F1] border border-[#2D6A4F]/35 text-[#2D6A4F] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#1F1F1C]">
                    تسجيل السداد الذكي للقيد المستحق
                  </h3>
                  <p className="text-[11px] text-[#1F1F1C]/65">
                    يُحوّل نفس الصف من Unpaid إلى Paid دون المساس بتاريخ الفاتورة أو البيان أو مركز التكلفة
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isQuickSettling}
                onClick={() => setQuickSettleEntry(null)}
                className="p-1 rounded-lg hover:bg-[#EFE7DA] text-[#1F1F1C]/65 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Summary Box */}
            <div className="p-3 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] space-y-1 text-xs">
              <div className="font-extrabold text-[#1F1F1C]">
                {quickSettleEntry.receiver_vendor ||
                  quickSettleEntry.description ||
                  'قيد محاسبي'}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#1F1F1C]/65">
                <span>
                  {quickSettleEntry.invoice_no
                    ? `فاتورة #${quickSettleEntry.invoice_no}`
                    : 'بدون رقم فاتورة'}
                  {quickSettleEntry.date_of_invoice
                    ? ` · تاريخ الفاتورة: ${quickSettleEntry.date_of_invoice}`
                    : ''}
                </span>
                <span className="font-mono font-extrabold text-[#166534] tabular-nums">
                  المبلغ للسداد:{' '}
                  {formatAccountingMoney(
                    Number(quickSettleEntry.paid || 0) +
                      Number(quickSettleEntry.unpaid || 0),
                    quickSettleEntry.currency
                  )}
                </span>
              </div>
            </div>

            {/* Option 1: Optional Smart OCR Receipt File / Payment Email */}
            <div className="space-y-2.5 p-3.5 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-xs font-extrabold text-[#1F1F1C] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#335C67]" />
                    <span>إرفاق إيصال السداد أو إيميل الدفع (اختياري)</span>
                  </div>
                  <p className="text-[10.5px] text-[#1F1F1C]/60">
                    يقرأ السيرفر الإيصال آلياً لاستخراج Transaction ID وتاريخ الدفع الفعلي ويُلحقه بالقيد ليصبح 🟢 فاتورة + إيصال
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setQuickSettleDocRole('RECEIPT')}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer transition ${
                      quickSettleDocRole === 'RECEIPT'
                        ? 'bg-[#335C67] text-white'
                        : 'bg-[#FAF7F2] text-[#1F1F1C]/70 border border-[#D8C7B2]'
                    }`}
                  >
                    🧾 إيصال سداد
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickSettleDocRole('BANK_SLIP')}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer transition ${
                      quickSettleDocRole === 'BANK_SLIP'
                        ? 'bg-[#335C67] text-white'
                        : 'bg-[#FAF7F2] text-[#1F1F1C]/70 border border-[#D8C7B2]'
                    }`}
                  >
                    🏦 تحويل بنكي
                  </button>
                </div>
              </div>

              <input
                ref={quickSettleFileInputRef}
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp"
                onChange={(e) =>
                  void handleSelectQuickSettleFile(e.target.files?.[0] || null)
                }
                className="hidden"
              />

              {!quickSettleReceiptFile ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    data-testid="quick-settle-camera-scan-btn"
                    onClick={() => handleSmartCameraScan('quick_settle')}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#335C67] hover:bg-[#274851] text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-2 transition whitespace-nowrap"
                  >
                    <Camera className="w-4 h-4 shrink-0" />
                    <span>📷 مسح بالكاميرا</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => quickSettleFileInputRef.current?.click()}
                    className="w-full min-h-[44px] py-2 px-3 rounded-xl border border-dashed border-[#D8C7B2] hover:border-[#2D6A4F] bg-[#FAF7F2] text-[11px] font-bold text-[#1F1F1C]/75 cursor-pointer flex items-center justify-center gap-1.5 transition"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#2D6A4F]" />
                    <span>أو رفع إيصال السداد (PDF أو صورة) من الجهاز للقراءة الآلية</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-[#F4FAF6] border border-[#2D6A4F]/40 text-[11px]">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {isImageMimeOrName(
                      quickSettleReceiptFile.mime_type,
                      quickSettleReceiptFile.filename
                    ) && (
                      <img
                        src={quickSettleReceiptFile.dataUrl}
                        alt={quickSettleReceiptFile.filename}
                        className="w-10 h-10 rounded-lg object-cover border border-[#2D6A4F]/30 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div
                        dir="ltr"
                        className="font-mono font-bold text-[#166534] truncate"
                      >
                        {quickSettleReceiptFile.filename}
                      </div>
                      <div className="text-[10.5px] text-[#2D6A4F] font-semibold tabular-nums">
                        {formatFileSizeKb(quickSettleReceiptFile.size)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuickSettleReceiptFile(null)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-black/5 text-[#1F1F1C]/60 cursor-pointer shrink-0"
                    title="إزالة الإيصال"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <textarea
                rows={2}
                value={quickSettleEmailText}
                onChange={(e) => setQuickSettleEmailText(e.target.value)}
                placeholder="أو الصق هنا نص إيميل تأكيد السداد (اختياري) ليستخرج الخادم تاريخ الدفع ورقم العملية..."
                className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FFFFFF] focus:border-[#2D6A4F] focus:outline-none text-[11px] text-[#1F1F1C] resize-y"
              />
            </div>

            {/* Option 2: Direct Settlement Confirmation (Payment Date + Optional Transaction ID) */}
            <div className="space-y-3 p-3.5 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2]">
              <div className="text-xs font-extrabold text-[#1F1F1C]">
                بيانات السداد المباشر (تُستخدم مباشرةً أو كمرجع احتياطي)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#1F1F1C]/80">
                    Payment date (تاريخ السداد)
                  </label>
                  <input
                    type="date"
                    value={quickSettleDate}
                    onChange={(e) => setQuickSettleDate(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FFFFFF] focus:border-[#2D6A4F] focus:outline-none text-xs font-mono text-[#1F1F1C]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#1F1F1C]/80">
                    Transaction ID (اختياري)
                  </label>
                  <input
                    type="text"
                    value={quickSettleTransactionId}
                    onChange={(e) =>
                      setQuickSettleTransactionId(e.target.value)
                    }
                    placeholder="يُستخرج آلياً من الإيصال أو أدخله يدوياً"
                    className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] focus:bg-[#FFFFFF] focus:border-[#2D6A4F] focus:outline-none text-xs font-mono text-[#1F1F1C]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {quickSettleEntry.date_of_invoice && (
                  <button
                    type="button"
                    onClick={() =>
                      setQuickSettleDate(quickSettleEntry.date_of_invoice)
                    }
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#EFE7DA] hover:bg-[#E4D8C5] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                  >
                    نفس تاريخ الفاتورة ({quickSettleEntry.date_of_invoice})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setQuickSettleDate(new Date().toISOString().slice(0, 10))
                  }
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#EFE7DA] hover:bg-[#E4D8C5] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                >
                  تاريخ اليوم ({new Date().toISOString().slice(0, 10)})
                </button>
              </div>
            </div>

            {quickSettleError && (
              <div className="px-3 py-2 rounded-xl bg-[#FDF2EE] border border-[#D97757]/40 text-xs font-bold text-[#8A2C12]">
                {quickSettleError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:flex sm:items-center sm:justify-end gap-2 pt-2 border-t border-[#D8C7B2]">
              <button
                type="button"
                disabled={isQuickSettling}
                onClick={() => setQuickSettleEntry(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#EFE7DA] hover:bg-[#E3D7C5] text-xs font-bold text-[#1F1F1C] cursor-pointer disabled:opacity-50 order-2 sm:order-1"
              >
                إلغاء
              </button>
              <button
                type="button"
                data-testid="confirm-quick-settle-btn"
                disabled={isQuickSettling}
                onClick={() => void handleConfirmQuickSettle()}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#2D6A4F] hover:bg-[#23543E] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 order-1 sm:order-2"
              >
                {isQuickSettling ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>
                  {isQuickSettling
                    ? quickSettleReceiptFile || quickSettleEmailText.trim()
                      ? 'جاري قراءة الإيصال وتسجيل السداد...'
                      : 'جاري تسجيل السداد...'
                    : quickSettleReceiptFile || quickSettleEmailText.trim()
                    ? '✓ قراءة الإيصال وإلحاقه وتسجيل السداد'
                    : '✓ تأكيد تسجيل السداد بالكامل'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 4: DELETE CONFIRMATION MODAL
         ===================================================================== */}
      {pendingDeleteEntry && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!isDeletingEntry) setPendingDeleteEntry(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1F1C]/55 backdrop-blur-[2px] p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#FAF7F2] rounded-2xl border border-[#D8C7B2] shadow-2xl p-5 space-y-4 text-right"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FDF2EE] border border-[#D97757]/40 text-[#D97757] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1 flex-1">
                <h3 className="text-sm font-extrabold text-[#1F1F1C]">
                  تأكيد حذف القيد المحاسبي
                </h3>
                <p className="text-xs text-[#1F1F1C]/70 leading-relaxed">
                  هل أنت متأكد من حذف هذا الصف نهائياً من السجل المحاسبي؟ لا يمكن التراجع عن هذا الإجراء.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] text-xs space-y-1">
              <div className="font-bold text-[#1F1F1C]">
                {pendingDeleteEntry.description ||
                  pendingDeleteEntry.receiver_vendor ||
                  'قيد محاسبي'}
              </div>
              <div className="text-[11px] text-[#1F1F1C]/65 font-mono tabular-nums">
                {pendingDeleteEntry.payment_date ||
                  pendingDeleteEntry.date_of_invoice ||
                  '—'}{' '}
                ·{' '}
                {pendingDeleteEntry.invoice_no
                  ? `#${pendingDeleteEntry.invoice_no}`
                  : 'بدون رقم فاتورة'}{' '}
                ·{' '}
                {formatAccountingMoney(
                  pendingDeleteEntry.paid || pendingDeleteEntry.unpaid,
                  pendingDeleteEntry.currency
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D8C7B2]">
              <button
                type="button"
                disabled={isDeletingEntry}
                onClick={() => setPendingDeleteEntry(null)}
                className="px-4 py-2 rounded-xl bg-[#EFE7DA] hover:bg-[#E3D7C5] text-xs font-bold text-[#1F1F1C] cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={isDeletingEntry}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isDeletingEntry ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>{isDeletingEntry ? 'جاري الحذف...' : 'نعم، تأكيد الحذف'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden Native Rear Camera Input (`capture="environment"`) shared by all Scan triggers */}
      <input
        ref={cameraCaptureInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) =>
          handleNativeCameraFileSelected(e.target.files?.[0] || null)
        }
        className="hidden"
      />

      {/* MODAL 5: CLIENT-SIDE DOCUMENT SCAN ENHANCER (Scan Contrast / Color Original / Rotate 90°) */}
      <DocumentScanEnhancerModal
        sourceFile={pendingScanCapture?.file || null}
        sourceFilename={pendingScanCapture?.filename}
        initialDocRole={pendingScanCapture?.initialRole || 'AUTO'}
        allowAutoRoleOption={pendingScanCapture?.target === 'intake'}
        allowCaptureAnother={pendingScanCapture?.target === 'intake'}
        showAutoParseToggle={pendingScanCapture?.target === 'intake'}
        capturedCountSoFar={
          pendingScanCapture?.target === 'intake' ? intakeFiles.length : 0
        }
        onCancel={() => setPendingScanCapture(null)}
        onConfirmScan={handleConfirmEnhancedScan}
        onConfirmAndCaptureAnother={handleConfirmScanAndCaptureAnother}
      />

      {/* MODAL 6: DESKTOP INSTANT MOBILE QR SCAN HANDOFF (+ Live Polling + Webcam Fallback) */}
      <MobileQrScanModal
        isOpen={Boolean(qrScanModalTarget)}
        purpose={
          qrScanModalTarget === 'quick_settle'
            ? 'quick_settle'
            : qrScanModalTarget === 'edit_modal' ||
              qrScanModalTarget === 'standalone_modal'
            ? 'complementary'
            : 'intake'
        }
        entryId={
          qrScanModalTarget === 'quick_settle'
            ? quickSettleEntry?.id
            : qrScanModalTarget === 'edit_modal'
            ? editingDraft.id || undefined
            : qrScanModalTarget === 'standalone_modal'
            ? previewEntryModal?.id
            : undefined
        }
        defaultDocRole={
          qrScanModalTarget
            ? getInitialDocRoleForTarget(qrScanModalTarget)
            : 'AUTO'
        }
        actorName={actorName}
        actorEmail={actorEmail}
        onClose={() => setQrScanModalTarget(null)}
        onFilesReceived={handleMobileQrFilesReceived}
        onLocalWebcamCaptured={(blob, filename) => {
          const target = qrScanModalTarget || 'intake';
          setPendingScanCapture({
            file: blob,
            filename,
            target,
            initialRole: getInitialDocRoleForTarget(target),
          });
        }}
        onSelectLocalFile={() => {
          const target = qrScanModalTarget || 'intake';
          triggerNativeCameraScan(target);
        }}
      />

      {/* MODAL 7: ZERO-DEPENDENCY CLIPBOARD PASTE & QUICK INTERACTIVE SCREENSHOT CROPPER */}
      <QuickScreenshotCropModal
        isOpen={Boolean(pendingCropPayload)}
        sourceFile={pendingCropPayload?.file ?? null}
        sourceDataUrl={pendingCropPayload?.dataUrl ?? null}
        sourceFilename={pendingCropPayload?.filename}
        showInstantParseAction={pendingCropPayload?.target === 'intake'}
        onCancel={() => setPendingCropPayload(null)}
        onConfirmCrop={handleConfirmQuickCrop}
      />
    </div>
  );
};
