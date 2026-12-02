import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  Server,
  Upload,
  XCircle,
} from 'lucide-react';
import { CorroboratingAlphaEvidence } from '../types/juthori';
import {
  MasterSourceLinkRecord,
  ResolvePdfResponse,
  ServerSourcesCatalogStats,
  fetchServerSourcesCatalogStats,
  parseAndNormalizeSourceCitation,
  parseBulkSourceLinksInput,
  resolveSourceDocumentUrl,
  resolveSourcePdfFromServer,
  saveBulkMasterSourceLinks,
  saveMasterSourceLink,
} from '../services/masterSourceLinksService';
import {
  GERMAN_ENGINE_BASE_URL,
  extractApiRawEvidenceItems,
} from '../utils/lineageEngine';
import {
  JUTHORI_API_TIMEOUT_MS,
  JUTHORI_BACKEND_HTTPS_URL,
  fetchJuthoriWithTimeout,
  isJuthoriEnvUrlConfigured,
  safeParseJsonResponse,
} from '../config/juthoriApiConfig';

interface DiagnosticEndpointInfo {
  id: string;
  method: string;
  proxyPath: string;
  upstreamUrl: string;
  purposeAr: string;
}

interface EndpointsInventoryResponse {
  engineBaseUrl: string;
  envConfigured: boolean;
  timeoutMs: number;
  endpoints: DiagnosticEndpointInfo[];
}

interface LiveProbeResponse {
  ok: boolean;
  reachable: boolean;
  httpStatus: number | null;
  latencyMs: number;
  targetUrl: string;
  method: string;
  requestBody: Record<string, unknown> | null;
  rawPayload: unknown;
  errorMessage: string | null;
}

interface TicketSourceSnapshot {
  id: string;
  familyName: string;
  corroboratingEvidence?: CorroboratingAlphaEvidence[];
  copilotSources?: Array<{
    project: string;
    bookCitation: string;
    extractedSnippet: string;
  }>;
}

interface ServerSourcesDiagnosticTabProps {
  tickets: TicketSourceSnapshot[];
  sourceLinksMap: Record<string, MasterSourceLinkRecord>;
  onSourceLinkSaved: (record: MasterSourceLinkRecord) => void;
  onBulkSourceLinksSaved: (records: MasterSourceLinkRecord[]) => void;
  onTestOpenSourceInDrawer: (params: {
    source: CorroboratingAlphaEvidence;
    familyName: string;
  }) => void;
  isManager: boolean;
  activeStaffName: string;
}

interface CoverageMatrixRow {
  normalizedKey: string;
  cleanBookTitle: string;
  origins: Set<'tickets' | 'server_registry' | 'live_probe' | 'catalog'>;
  observedVolumes: number[];
  samplePage: number | null;
  sampleSource: CorroboratingAlphaEvidence;
  occurrencesCount: number;
  directServerUrl: string | null;
  catalogRecord: MasterSourceLinkRecord | null;
  hasReadyLink: boolean;
}

const URL_FIELD_KEYS = [
  's3_url',
  'pdf_url',
  'file_url',
  'source_url',
  'url',
  'book_url',
  'download_url',
  'aws_url',
  's3_link',
  'pdf_link',
  'document_url',
];

function inspectRawSourceObjects(rawPayload: unknown): {
  rawItems: Record<string, unknown>[];
  detectedKeys: string[];
  detectedUrlKeys: string[];
  itemsWithDirectUrlCount: number;
} {
  if (!rawPayload || typeof rawPayload !== 'object') {
    return {
      rawItems: [],
      detectedKeys: [],
      detectedUrlKeys: [],
      itemsWithDirectUrlCount: 0,
    };
  }
  const obj = rawPayload as Record<string, unknown>;
  const dataObj =
    obj.data && typeof obj.data === 'object'
      ? (obj.data as Record<string, unknown>)
      : null;

  const candidateArrays: unknown[] = [
    obj.alpha_evidence,
    obj.corroborating_alpha_evidence_for_researcher,
    obj.raw_sources,
    obj.sources,
    obj.records,
    dataObj?.alpha_evidence,
    dataObj?.corroborating_alpha_evidence_for_researcher,
    dataObj?.raw_sources,
    dataObj?.sources,
  ];

  let rawItems: Record<string, unknown>[] = [];
  for (const cand of candidateArrays) {
    if (Array.isArray(cand) && cand.length > 0) {
      rawItems = cand.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === 'object'
      );
      break;
    }
  }

  const keySet = new Set<string>();
  const urlKeySet = new Set<string>();
  let itemsWithDirectUrlCount = 0;

  for (const item of rawItems) {
    let itemHasUrl = false;
    for (const [k, v] of Object.entries(item)) {
      keySet.add(k);
      const isUrlKey =
        URL_FIELD_KEYS.includes(k.toLowerCase()) ||
        k.toLowerCase().includes('url') ||
        k.toLowerCase().includes('s3') ||
        k.toLowerCase().includes('pdf') ||
        k.toLowerCase().includes('link');
      if (isUrlKey && typeof v === 'string' && /^https?:\/\/\S+/i.test(v.trim())) {
        urlKeySet.add(k);
        itemHasUrl = true;
      }
    }
    if (itemHasUrl) {
      itemsWithDirectUrlCount += 1;
    }
  }

  return {
    rawItems,
    detectedKeys: Array.from(keySet),
    detectedUrlKeys: Array.from(urlKeySet),
    itemsWithDirectUrlCount,
  };
}

export const ServerSourcesDiagnosticTab: React.FC<
  ServerSourcesDiagnosticTabProps
> = ({
  tickets,
  sourceLinksMap,
  onSourceLinkSaved,
  onBulkSourceLinksSaved,
  onTestOpenSourceInDrawer,
  isManager,
  activeStaffName,
}) => {
  // 0. Live Unified Archive Catalog Stats (`GET /api/v1/juthori/sources-registry/catalog-stats`)
  const [catalogStats, setCatalogStats] =
    useState<ServerSourcesCatalogStats | null>(null);
  const [isLoadingCatalogStats, setIsLoadingCatalogStats] = useState(false);

  // 0b. Quick Book / Reference Tester (`POST /api/v1/juthori/sources-registry/resolve-pdf`)
  const [quickBookTitle, setQuickBookTitle] = useState('');
  const [quickBookVolume, setQuickBookVolume] = useState('');
  const [quickBookPage, setQuickBookPage] = useState('');
  const [quickBookResult, setQuickBookResult] =
    useState<ResolvePdfResponse | null>(null);
  const [isResolvingQuickBook, setIsResolvingQuickBook] = useState(false);

  // 1. Endpoint inventory + live health probes
  const [endpointsInfo, setEndpointsInfo] =
    useState<EndpointsInventoryResponse | null>(null);
  const [isLoadingEndpoints, setIsLoadingEndpoints] = useState(false);
  const [showAllEndpointsTable, setShowAllEndpointsTable] = useState(true);

  const [statsProbe, setStatsProbe] = useState<LiveProbeResponse | null>(null);
  const [isProbingStats, setIsProbingStats] = useState(false);

  const [registryProbe, setRegistryProbe] = useState<LiveProbeResponse | null>(
    null
  );
  const [isProbingRegistry, setIsProbingRegistry] = useState(false);
  const [showRegistryRawJson, setShowRegistryRawJson] = useState(false);

  // 2. Family / tribe live test tool
  const [testFamilyQuery, setTestFamilyQuery] = useState('');
  const [testCountryQuery, setTestCountryQuery] = useState('');
  const [familyProbe, setFamilyProbe] = useState<LiveProbeResponse | null>(null);
  const [isProbingFamily, setIsProbingFamily] = useState(false);
  const [showFamilyRawJson, setShowFamilyRawJson] = useState(true);
  const [copiedPayloadNotice, setCopiedPayloadNotice] = useState<string | null>(
    null
  );

  // 3. Coverage matrix search/filter + inline link editor + bulk import
  const [matrixSearch, setMatrixSearch] = useState('');
  const [matrixFilter, setMatrixFilter] = useState<'all' | 'linked' | 'unlinked'>(
    'all'
  );
  const [inlineDraftByKey, setInlineDraftByKey] = useState<
    Record<string, { url: string; volume: string; notes: string }>
  >({});
  const [editingRowKey, setEditingRowKey] = useState<string | null>(null);
  const [savingRowKey, setSavingRowKey] = useState<string | null>(null);
  const [rowMessageByKey, setRowMessageByKey] = useState<
    Record<string, { type: 'ok' | 'err'; text: string }>
  >({});

  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkRawInput, setBulkRawInput] = useState('');
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [bulkResultMessage, setBulkResultMessage] = useState<string | null>(null);

  const loadEndpointsInventory = useCallback(async () => {
    setIsLoadingEndpoints(true);
    try {
      const base = JUTHORI_BACKEND_HTTPS_URL || GERMAN_ENGINE_BASE_URL;
      setEndpointsInfo({
        engineBaseUrl: base,
        envConfigured: isJuthoriEnvUrlConfigured(),
        timeoutMs: JUTHORI_API_TIMEOUT_MS,
        endpoints: [
          {
            id: 'sources_resolve_pdf',
            method: 'POST',
            proxyPath: '/api/v1/juthori/sources-registry/resolve-pdf',
            upstreamUrl: `${base}/api/v1/juthori/sources-registry/resolve-pdf`,
            purposeAr:
              'الاستدعاء الحي لبيانات الطبعة والمجلدات الفريدة (dig_id) والطبعات المتاحة وفارق الترقيم المحفوظ',
          },
          {
            id: 'sources_page_image',
            method: 'GET',
            proxyPath: '/api/v1/juthori/sources-registry/page-image',
            upstreamUrl: `${base}/api/v1/juthori/sources-registry/page-image`,
            purposeAr:
              'تصيير صور صفحات المخطوطات والمصغرات (PNG) مع ترويسة إحداثيات التظليل X-Highlight-Boxes',
          },
          {
            id: 'sources_save_offset',
            method: 'POST',
            proxyPath: '/api/v1/juthori/sources-registry/save-offset',
            upstreamUrl: `${base}/api/v1/juthori/sources-registry/save-offset`,
            purposeAr:
              'حفظ وتثبيت معايرة فارق الترقيم (غلاف/مقدمة) لكل طبعة ومجلد (resource_id + dig_id)',
          },
          {
            id: 'sources_editions_candidates',
            method: 'GET',
            proxyPath: '/api/v1/juthori/sources-registry/editions-and-candidates',
            upstreamUrl: `${base}/api/v1/juthori/sources-registry/editions-and-candidates`,
            purposeAr:
              'البحث اللحظي الحر في 22,960 مصدراً مرقمناً لاكتشاف الطبعات المتقاربة والبديلة',
          },
          {
            id: 'sources_rebind_citation',
            method: 'POST',
            proxyPath: '/api/v1/juthori/sources-registry/rebind-citation',
            upstreamUrl: `${base}/api/v1/juthori/sources-registry/rebind-citation`,
            purposeAr:
              'تصحيح التوثيق لحظياً (إحالة مفردة أو افتراضي للكتاب) وحفظه على السيرفر وفي Neo4j',
          },
          {
            id: 'sources_catalog_stats',
            method: 'GET',
            proxyPath: '/api/v1/juthori/sources-registry/catalog-stats',
            upstreamUrl: `${base}/api/v1/juthori/sources-registry/catalog-stats`,
            purposeAr:
              'إحصائيات الكتالوج الموحّد (إجمالي المصادر + المصادر المرقمنة + مجلدات PDF)',
          },
          {
            id: 'lineage_search',
            method: 'POST',
            proxyPath: '/api/v1/juthori/lineage-search',
            upstreamUrl: `${base}/api/v1/juthori/lineage-search`,
            purposeAr:
              'محرك البحث الرئيسي في سلاسل الأنساب واسترجاع مصادر ألفا',
          },
          {
            id: 'sources_registry_search',
            method: 'GET',
            proxyPath: '/api/v1/juthori/sources-registry/search',
            upstreamUrl: `${base}/api/v1/juthori/sources-registry/search`,
            purposeAr: 'فهرس المصادر الموحّد (آدم برايم)',
          },
          {
            id: 'sources_registry_verify',
            method: 'POST',
            proxyPath: '/api/v1/juthori/sources-registry/verify-and-attach',
            upstreamUrl: `${base}/api/v1/juthori/sources-registry/verify-and-attach`,
            purposeAr: 'توثيق وربط مصدر ثانوي بسجل آدم برايم',
          },
          {
            id: 'adam_tree_stats',
            method: 'GET',
            proxyPath: '/api/v1/juthori/adam-tree/stats',
            upstreamUrl: `${base}/api/v1/juthori/adam-tree/stats`,
            purposeAr: 'إحصائيات شجرة آدم الحية وفحص جاهزية السيرفر',
          },
          {
            id: 'adam_tree_search',
            method: 'POST',
            proxyPath: '/api/v1/juthori/adam-tree/search',
            upstreamUrl: `${base}/api/v1/juthori/adam-tree/search`,
            purposeAr: 'البحث الحي في عقد شجرة آدم',
          },
          {
            id: 'adam_tree_children',
            method: 'GET',
            proxyPath: '/api/v1/juthori/adam-tree/children/:id',
            upstreamUrl: `${base}/api/v1/juthori/adam-tree/children/:id`,
            purposeAr: 'استعراض الأبناء والفروع المباشرة لعقدة في شجرة آدم',
          },
          {
            id: 'adam_tree_update',
            method: 'POST',
            proxyPath: '/api/v1/juthori/adam-tree/update-node',
            upstreamUrl: `${base}/api/v1/juthori/adam-tree/update-node`,
            purposeAr: 'تحديث وتوثيق بيانات عقدة في شجرة آدم',
          },
          {
            id: 'auto_generate_p3',
            method: 'GET',
            proxyPath: '/api/v1/juthori/tickets/auto-generate-p3',
            upstreamUrl: `${base}/api/v1/juthori/tickets/auto-generate-p3`,
            purposeAr: 'توليد تذاكر إثراء الأولوية الثالثة تلقائياً',
          },
          {
            id: 'mark_alpha_bridged',
            method: 'POST',
            proxyPath: '/api/v1/juthori/tickets/mark-alpha-bridged',
            upstreamUrl: `${base}/api/v1/juthori/tickets/mark-alpha-bridged`,
            purposeAr: 'اعتماد ربط سجل ألفا بعقدة شجرة آدم',
          },
          {
            id: 'close_enrichment_ticket',
            method: 'POST',
            proxyPath: '/api/v1/juthori/researcher/close-enrichment-ticket',
            upstreamUrl: `${base}/api/v1/juthori/researcher/close-enrichment-ticket`,
            purposeAr: 'إغلاق تذكرة الإثراء البحثي ومزامنتها مع الموتور',
          },
        ],
      });
    } finally {
      setIsLoadingEndpoints(false);
    }
  }, []);

  const runLiveProbe = useCallback(
    async (payload: {
      mode: 'adam_tree_stats' | 'sources_registry' | 'lineage_search';
      query?: string;
      familyName?: string;
      country?: string;
    }): Promise<LiveProbeResponse> => {
      const startedAt = Date.now();
      const base = JUTHORI_BACKEND_HTTPS_URL || GERMAN_ENGINE_BASE_URL;

      let targetUrl = `${base}/api/v1/juthori/adam-tree/stats`;
      let method: 'GET' | 'POST' = 'GET';
      let requestBody: Record<string, unknown> | null = null;

      if (payload.mode === 'sources_registry') {
        targetUrl = `${base}/api/v1/juthori/sources-registry/search?q=${encodeURIComponent(
          String(payload.query || '').trim()
        )}`;
        method = 'GET';
      } else if (payload.mode === 'lineage_search') {
        targetUrl = `${base}/api/v1/juthori/lineage-search`;
        method = 'POST';
        requestBody = {
          account_type: 'individual',
          first_name: 'اختبار',
          family_name: String(payload.familyName || '').trim(),
          origin_country: String(payload.country || '').trim() || 'غير محدد',
          subscription_tier: 'annual_vip',
          unlock_all_capsules: true,
        };
      }

      try {
        const resp = await fetchJuthoriWithTimeout(targetUrl, {
          method,
          headers: {
            Accept: 'application/json',
            ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
          },
          ...(method === 'POST' && requestBody
            ? { body: JSON.stringify(requestBody) }
            : {}),
          timeoutMs: 14000,
        });

        const parsed = await safeParseJsonResponse<unknown>(resp);
        return {
          ok: parsed.ok,
          reachable: true,
          httpStatus: resp.status,
          latencyMs: Date.now() - startedAt,
          targetUrl,
          method,
          requestBody,
          rawPayload: parsed.data,
          errorMessage: parsed.ok
            ? null
            : parsed.error || `أرجع السيرفر حالة HTTP ${resp.status}`,
        };
      } catch (err) {
        return {
          ok: false,
          reachable: false,
          httpStatus: null,
          latencyMs: Date.now() - startedAt,
          targetUrl,
          method,
          requestBody,
          rawPayload: null,
          errorMessage:
            err instanceof Error
              ? err.message
              : 'تعذر الوصول إلى السيرفر الألماني المباشر (HTTPS)',
        };
      }
    },
    []
  );

  const loadCatalogStats = useCallback(async () => {
    setIsLoadingCatalogStats(true);
    try {
      const stats = await fetchServerSourcesCatalogStats();
      setCatalogStats(stats);
    } finally {
      setIsLoadingCatalogStats(false);
    }
  }, []);

  const handleRunHealthAndRegistryAudit = useCallback(async () => {
    setIsProbingStats(true);
    setIsProbingRegistry(true);
    try {
      const [statsRes, regRes] = await Promise.all([
        runLiveProbe({ mode: 'adam_tree_stats' }),
        runLiveProbe({ mode: 'sources_registry', query: '' }),
        loadCatalogStats(),
      ]);
      setStatsProbe(statsRes);
      setRegistryProbe(regRes);
    } finally {
      setIsProbingStats(false);
      setIsProbingRegistry(false);
    }
  }, [runLiveProbe, loadCatalogStats]);

  useEffect(() => {
    void loadEndpointsInventory();
    void handleRunHealthAndRegistryAudit();
  }, [loadEndpointsInventory, handleRunHealthAndRegistryAudit]);

  const handleTestDirectCatalogBook = async (
    e: React.FormEvent,
    openImmediatelyInDrawer = false
  ) => {
    e.preventDefault();
    const rawTitle = quickBookTitle.trim();
    if (!rawTitle) return;
    const parsed = parseAndNormalizeSourceCitation(rawTitle);
    const vol = quickBookVolume.trim() || parsed.volume || undefined;
    const pg = quickBookPage.trim() || parsed.page || undefined;

    if (openImmediatelyInDrawer) {
      onTestOpenSourceInDrawer({
        source: {
          alpha_id: `catalog-direct-${Date.now()}`,
          record_name: parsed.cleanBookTitle,
          source_book: parsed.cleanBookTitle,
          volume: vol,
          page: pg,
          priority_tier: 'PRIORITY_2_GENERAL_BOOK',
        },
        familyName: '',
      });
    }

    setIsResolvingQuickBook(true);
    try {
      const res = await resolveSourcePdfFromServer({
        book_title: rawTitle,
        volume: vol,
        page: pg,
      });
      setQuickBookResult(res);
    } finally {
      setIsResolvingQuickBook(false);
    }
  };

  const handleRunFamilyProbe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFamily = testFamilyQuery.trim();
    if (!cleanFamily) return;
    setIsProbingFamily(true);
    try {
      const res = await runLiveProbe({
        mode: 'lineage_search',
        familyName: cleanFamily,
        country: testCountryQuery.trim(),
      });
      setFamilyProbe(res);
    } finally {
      setIsProbingFamily(false);
    }
  };

  // Extract live parsed evidence from the family test probe
  const familyProbeEvidence = useMemo(() => {
    if (!familyProbe?.ok || !familyProbe.rawPayload) return [];
    return extractApiRawEvidenceItems(
      familyProbe.rawPayload,
      testFamilyQuery.trim() || 'اختبار'
    );
  }, [familyProbe, testFamilyQuery]);

  const familyRawInspection = useMemo(
    () => inspectRawSourceObjects(familyProbe?.rawPayload),
    [familyProbe]
  );

  const registryRawInspection = useMemo(
    () => inspectRawSourceObjects(registryProbe?.rawPayload),
    [registryProbe]
  );

  const familyProbeResolutionSummary = useMemo(() => {
    let directServerCount = 0;
    let catalogMatchedCount = 0;
    let unlinkedCount = 0;
    for (const ev of familyProbeEvidence) {
      const resolved = resolveSourceDocumentUrl(ev, sourceLinksMap);
      if (resolved.baseUrl && !resolved.matchedFromCatalog) {
        directServerCount += 1;
      } else if (resolved.baseUrl && resolved.matchedFromCatalog) {
        catalogMatchedCount += 1;
      } else {
        unlinkedCount += 1;
      }
    }
    return {
      total: familyProbeEvidence.length,
      directServerCount,
      catalogMatchedCount,
      unlinkedCount,
    };
  }, [familyProbeEvidence, sourceLinksMap]);

  // Build unified Sources Link Coverage Matrix (deduplicated by pure normalized book title!)
  const coverageMatrix = useMemo<CoverageMatrixRow[]>(() => {
    const byKey = new Map<
      string,
      {
        cleanBookTitle: string;
        origins: Set<'tickets' | 'server_registry' | 'live_probe' | 'catalog'>;
        volumes: Set<number>;
        samplePage: number | null;
        sampleSource: CorroboratingAlphaEvidence | null;
        occurrencesCount: number;
        directServerUrl: string | null;
      }
    >();

    const registerEvidence = (
      ev: CorroboratingAlphaEvidence,
      origin: 'tickets' | 'server_registry' | 'live_probe'
    ) => {
      const parsed = parseAndNormalizeSourceCitation(ev);
      const key = parsed.normalizedTitleKey;
      if (!key || parsed.cleanBookTitle === 'مرجع أنساب موثق') return;

      const resolvedDirect = resolveSourceDocumentUrl(ev, {});
      let entry = byKey.get(key);
      if (!entry) {
        entry = {
          cleanBookTitle: parsed.cleanBookTitle,
          origins: new Set([origin]),
          volumes: new Set<number>(),
          samplePage: parsed.pageNumber,
          sampleSource: {
            ...ev,
            source_book: parsed.cleanBookTitle,
            volume: parsed.volume || ev.volume,
            page: parsed.page || ev.page,
          },
          occurrencesCount: 1,
          directServerUrl: resolvedDirect.baseUrl,
        };
        byKey.set(key, entry);
      } else {
        entry.origins.add(origin);
        entry.occurrencesCount += 1;
        if (!entry.samplePage && parsed.pageNumber) {
          entry.samplePage = parsed.pageNumber;
          entry.sampleSource = {
            ...ev,
            source_book: parsed.cleanBookTitle,
            volume: parsed.volume || ev.volume,
            page: parsed.page || ev.page,
          };
        }
        if (!entry.directServerUrl && resolvedDirect.baseUrl) {
          entry.directServerUrl = resolvedDirect.baseUrl;
        }
      }
      if (parsed.volumeNumber) {
        entry.volumes.add(parsed.volumeNumber);
      }
    };

    // 1. All sources observed in Studio tickets
    for (const t of tickets) {
      for (const ev of t.corroboratingEvidence || []) {
        registerEvidence(ev, 'tickets');
      }
      for (const cs of t.copilotSources || []) {
        if (!cs.bookCitation) continue;
        const parsed = parseAndNormalizeSourceCitation(cs.bookCitation);
        registerEvidence(
          {
            alpha_id: `copilot_${t.id}_${parsed.normalizedTitleKey}`,
            record_name: t.familyName,
            source_book: parsed.cleanBookTitle,
            volume: parsed.volume || undefined,
            page: parsed.page || undefined,
            raw_text: cs.extractedSnippet || undefined,
            priority_tier: 'PRIORITY_2_GENERAL_BOOK',
          },
          'tickets'
        );
      }
    }

    // 2. Live German server sources-registry items (ONLY if server genuinely responded ok)
    if (registryProbe?.ok && registryRawInspection.rawItems.length > 0) {
      for (let i = 0; i < registryRawInspection.rawItems.length; i += 1) {
        const raw = registryRawInspection.rawItems[i];
        const title = String(
          raw.canonical_title || raw.title || raw.source_book || raw.book_title || ''
        ).trim();
        if (!title) continue;
        const parsed = parseAndNormalizeSourceCitation(title);
        registerEvidence(
          {
            alpha_id: String(raw.source_id || `reg_${i + 1}`),
            record_name: title,
            source_book: parsed.cleanBookTitle,
            volume: parsed.volume || undefined,
            page: parsed.page || undefined,
            raw_text: raw.author ? `المؤلف: ${String(raw.author)}` : undefined,
            s3_url: typeof raw.s3_url === 'string' ? raw.s3_url : undefined,
            pdf_url: typeof raw.pdf_url === 'string' ? raw.pdf_url : undefined,
            file_url: typeof raw.file_url === 'string' ? raw.file_url : undefined,
            url: typeof raw.url === 'string' ? raw.url : undefined,
            priority_tier: 'PRIORITY_2_GENERAL_BOOK',
          },
          'server_registry'
        );
      }
    }

    // 3. Live family diagnostic probe results
    for (const ev of familyProbeEvidence) {
      registerEvidence(ev, 'live_probe');
    }

    // 4. All saved master_source_links records
    for (const [normKey, rec] of Object.entries(sourceLinksMap)) {
      const existing = byKey.get(normKey);
      if (existing) {
        existing.origins.add('catalog');
      } else {
        byKey.set(normKey, {
          cleanBookTitle: rec.bookTitle,
          origins: new Set(['catalog']),
          volumes: new Set(
            Object.keys(rec.volumeUrls || {})
              .map((k) => Number.parseInt(k.replace(/\D+/g, ''), 10))
              .filter((n) => Number.isFinite(n) && n > 0)
          ),
          samplePage: 1,
          sampleSource: {
            alpha_id: rec.id,
            record_name: rec.bookTitle,
            source_book: rec.bookTitle,
            volume: '1',
            page: '1',
            raw_text: rec.notes || 'مرجع مسجل في فهرس روابط AWS S3.',
            priority_tier: 'PRIORITY_2_GENERAL_BOOK',
          },
          occurrencesCount: 1,
          directServerUrl: null,
        });
      }
    }

    const rows: CoverageMatrixRow[] = [];
    byKey.forEach((entry, normKey) => {
      const catalogRecord = sourceLinksMap[normKey] || null;
      const sampleSource: CorroboratingAlphaEvidence = entry.sampleSource || {
        alpha_id: normKey,
        record_name: entry.cleanBookTitle,
        source_book: entry.cleanBookTitle,
        volume: entry.volumes.size > 0 ? String(Array.from(entry.volumes)[0]) : '1',
        page: entry.samplePage ? String(entry.samplePage) : '1',
        priority_tier: 'PRIORITY_2_GENERAL_BOOK',
      };
      const resolved = resolveSourceDocumentUrl(sampleSource, sourceLinksMap);
      rows.push({
        normalizedKey: normKey,
        cleanBookTitle: entry.cleanBookTitle,
        origins: entry.origins,
        observedVolumes: Array.from(entry.volumes).sort((a, b) => a - b),
        samplePage: entry.samplePage,
        sampleSource,
        occurrencesCount: entry.occurrencesCount,
        directServerUrl: entry.directServerUrl,
        catalogRecord,
        hasReadyLink: Boolean(resolved.baseUrl),
      });
    });

    return rows.sort((a, b) => {
      if (a.hasReadyLink !== b.hasReadyLink) return a.hasReadyLink ? 1 : -1;
      return b.occurrencesCount - a.occurrencesCount;
    });
  }, [
    tickets,
    registryProbe,
    registryRawInspection.rawItems,
    familyProbeEvidence,
    sourceLinksMap,
  ]);

  const coverageStats = useMemo(() => {
    const total = coverageMatrix.length;
    const linked = coverageMatrix.filter((r) => r.hasReadyLink).length;
    const unlinked = total - linked;
    return { total, linked, unlinked };
  }, [coverageMatrix]);

  const filteredCoverageRows = useMemo(() => {
    const q = matrixSearch.trim().toLowerCase();
    return coverageMatrix.filter((row) => {
      if (matrixFilter === 'linked' && !row.hasReadyLink) return false;
      if (matrixFilter === 'unlinked' && row.hasReadyLink) return false;
      if (q && !row.cleanBookTitle.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [coverageMatrix, matrixFilter, matrixSearch]);

  const parsedBulkPreview = useMemo(
    () => (bulkRawInput.trim() ? parseBulkSourceLinksInput(bulkRawInput) : null),
    [bulkRawInput]
  );

  const handleSaveInlineRow = async (row: CoverageMatrixRow) => {
    const draft = inlineDraftByKey[row.normalizedKey];
    const url = (draft?.url || '').trim();
    if (!url) {
      setRowMessageByKey((prev) => ({
        ...prev,
        [row.normalizedKey]: {
          type: 'err',
          text: 'يرجى إدخال رابط AWS S3 صالح يبدأ بـ https://',
        },
      }));
      return;
    }

    setSavingRowKey(row.normalizedKey);
    try {
      const res = await saveMasterSourceLink({
        bookTitle: row.cleanBookTitle,
        s3Url: url,
        volumeNumber: draft?.volume?.trim() || null,
        notes: draft?.notes?.trim() || undefined,
        updatedByName: activeStaffName || 'مدير البحوث',
      });
      if (!res.ok || !res.record) {
        setRowMessageByKey((prev) => ({
          ...prev,
          [row.normalizedKey]: {
            type: 'err',
            text: res.errorAr || 'تعذر حفظ الرابط.',
          },
        }));
      } else {
        onSourceLinkSaved(res.record);
        setEditingRowKey(null);
        setInlineDraftByKey((prev) => ({
          ...prev,
          [row.normalizedKey]: { url: '', volume: '', notes: '' },
        }));
        setRowMessageByKey((prev) => ({
          ...prev,
          [row.normalizedKey]: {
            type: 'ok',
            text: draft?.volume?.trim()
              ? `تم حفظ رابط الجزء (${draft.volume.trim()}) بنجاح ✓`
              : 'تم ربط الكتاب وحفظ الرابط في الفهرس بنجاح ✓',
          },
        }));
      }
    } finally {
      setSavingRowKey(null);
    }
  };

  const handleBulkSave = async () => {
    if (!parsedBulkPreview || parsedBulkPreview.rows.length === 0) return;
    setIsBulkSaving(true);
    setBulkResultMessage(null);
    try {
      const { savedRecords, failedCount } = await saveBulkMasterSourceLinks(
        parsedBulkPreview.rows,
        activeStaffName || 'مدير البحوث'
      );
      if (savedRecords.length > 0) {
        onBulkSourceLinksSaved(savedRecords);
      }
      setBulkResultMessage(
        `تم حفظ ${savedRecords.length} رابط كتاب/جزء في فهرس المصادر بنجاح${
          failedCount > 0 ? ` (تعذر حفظ ${failedCount})` : ''
        }.`
      );
      if (failedCount === 0) {
        setBulkRawInput('');
      }
    } finally {
      setIsBulkSaving(false);
    }
  };

  const handleBulkFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBulkRawInput(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const copyRawJson = (label: string, payload: unknown) => {
    try {
      void navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedPayloadNotice(`تم نسخ ${label}`);
      setTimeout(() => setCopiedPayloadNotice(null), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      data-testid="server-sources-diagnostic-tab"
      className="space-y-6 text-[#1F1F1C]"
    >
      {/* ===================================================================
          SECTION 0: UNIFIED ARCHIVE CATALOG STATS + DIRECT BOOK LIVE TESTER
          Connected to `/api/v1/juthori/sources-registry/catalog-stats`
          and `/api/v1/juthori/sources-registry/resolve-pdf`
      =================================================================== */}
      <section className="rounded-3xl bg-[#F5F1E8] border-2 border-[#D97757]/55 p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D8C7B2] pb-3.5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] text-[11px] font-extrabold">
                <BookOpen className="w-3.5 h-3.5" />
                <span>المكتبة المرجعية الموحدة · Amazon S3 Live Archive</span>
              </span>
              {catalogStats?.ok && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#EDF5F0] border border-[#2E5239]/30 text-[#2E5239] text-[11px] font-extrabold">
                  متصل بالكتالوج الحي ✓
                </span>
              )}
            </div>
            <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C]">
              مؤشر المكتبة المرجعية واختبار الفتح الفوري للمخطوطات والكتب (PDF / S3)
            </h3>
            <p className="text-xs text-[#1F1F1C]/75">
              إحصائيات حية مباشرة من خادم الأرشيف، مع أداة بحث واختبار فوري لفتح أي كتاب أو مرجع مباشرةً على الصفحة المطلوبة.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadCatalogStats()}
            disabled={isLoadingCatalogStats}
            className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-extrabold text-[#1F1F1C] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {isLoadingCatalogStats ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D97757]" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-[#D97757]" />
            )}
            <span>تحديث مؤشر المكتبة</span>
          </button>
        </div>

        {/* Live Catalog Stats Cards */}
        {isLoadingCatalogStats && !catalogStats ? (
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 flex items-center gap-2 text-xs text-[#1F1F1C]/75">
            <Loader2 className="w-4 h-4 animate-spin text-[#D97757]" />
            <span>جارٍ جلب إحصائيات الكتالوج الموحّد من السيرفر...</span>
          </div>
        ) : catalogStats?.ok ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4">
              <div className="text-xs font-bold text-[#1F1F1C]/70">
                إجمالي المصادر المفهرسة في الكتالوج
              </div>
              <div className="text-2xl font-extrabold font-display text-[#1F1F1C] mt-1">
                {catalogStats.total_resources.toLocaleString('en-US')}
              </div>
            </div>
            <div className="rounded-2xl bg-[#EDF5F0] border border-[#2E5239]/30 p-4">
              <div className="text-xs font-bold text-[#2E5239]">
                مصادر مرتبطة بملفات PDF على Amazon S3
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-extrabold font-display text-[#2E5239]">
                  {catalogStats.resources_with_pdf.toLocaleString('en-US')}
                </span>
                {catalogStats.total_resources > 0 && (
                  <span className="text-xs font-bold text-[#2E5239]/80">
                    (
                    {Math.round(
                      (catalogStats.resources_with_pdf /
                        catalogStats.total_resources) *
                        1000
                    ) / 10}
                    %)
                  </span>
                )}
              </div>
            </div>
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D97757]/45 p-4">
              <div className="text-xs font-bold text-[#D97757]">
                إجمالي مجلدات PDF المرقمنة الجاهزة للعرض
              </div>
              <div className="text-2xl font-extrabold font-display text-[#D97757] mt-1">
                {catalogStats.total_pdf_volumes.toLocaleString('en-US')}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#FDF1EE] border border-[#D97757]/40 p-3.5 text-xs text-[#A84327] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              تعذّر جلب إحصائيات الكتالوج من السيرفر حالياً
              {catalogStats?.error ? ` (${catalogStats.error})` : ''}.
            </span>
          </div>
        )}

        {/* Quick Book Search & Live Open Tester */}
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 space-y-3">
          <div className="space-y-0.5">
            <h4 className="text-sm font-extrabold font-display text-[#1F1F1C]">
              البحث الاختباري السريع وفتح أي كتاب من الكتالوج الموحّد
            </h4>
            <p className="text-[11px] text-[#1F1F1C]/70">
              اكتب اسم أي مرجع أو كتاب (مثل: <span className="font-bold">معجم البلدان والقبائل اليمنية</span> مع الصفحة <span className="font-bold">17</span> أو حتى بصيغة مدمجة <span className="font-bold">معجم البلدان والقبائل اليمنية (ج1 ص17)</span>) لفتحه ومعاينته فوراً.
            </p>
          </div>

          <form
            onSubmit={(e) => void handleTestDirectCatalogBook(e, true)}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
          >
            <div className="sm:col-span-6">
              <input
                type="text"
                value={quickBookTitle}
                onChange={(e) => setQuickBookTitle(e.target.value)}
                placeholder="اسم الكتاب أو المرجع (مثال: معجم البلدان والقبائل اليمنية)"
                className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3.5 py-2.5 text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
              />
            </div>
            <div className="sm:col-span-2">
              <input
                type="text"
                value={quickBookVolume}
                onChange={(e) => setQuickBookVolume(e.target.value)}
                placeholder="الجزء (اختياري)"
                className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2.5 text-xs text-center text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
              />
            </div>
            <div className="sm:col-span-2">
              <input
                type="text"
                value={quickBookPage}
                onChange={(e) => setQuickBookPage(e.target.value)}
                placeholder="الصفحة (مثال: 17)"
                className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-2.5 text-xs text-center text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={isResolvingQuickBook || !quickBookTitle.trim()}
                className="w-full h-full px-3.5 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {isResolvingQuickBook ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <BookOpen className="w-4 h-4" />
                )}
                <span>فتح ومعاينة</span>
              </button>
            </div>
          </form>

          {quickBookResult && (
            <div
              className={`rounded-xl border p-3 text-xs space-y-2 ${
                quickBookResult.has_pdf
                  ? 'bg-[#EDF5F0] border-[#2E5239]/30 text-[#1F1F1C]'
                  : 'bg-[#FDF1EE] border-[#D97757]/40 text-[#A84327]'
              }`}
            >
              {quickBookResult.has_pdf ? (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <div className="font-extrabold text-[#2E5239]">
                      ✓ تم العثور على المجلد في أرشيف Amazon S3:{' '}
                      {quickBookResult.clean_book_title || quickBookTitle}
                    </div>
                    <div className="text-[11px] text-[#1F1F1C]/75 flex flex-wrap items-center gap-2">
                      {quickBookResult.author && (
                        <span>المؤلف: {quickBookResult.author}</span>
                      )}
                      {quickBookResult.matched_file_name && (
                        <span className="font-mono">
                          · {quickBookResult.matched_file_name}
                        </span>
                      )}
                      {quickBookResult.total_pages && (
                        <span>· {quickBookResult.total_pages} صفحة</span>
                      )}
                      {quickBookResult.available_volumes.length > 0 && (
                        <span>
                          · الأجزاء المتاحة ({quickBookResult.available_volumes.length})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onTestOpenSourceInDrawer({
                          source: {
                            alpha_id: `catalog-direct-open-${Date.now()}`,
                            record_name:
                              quickBookResult.clean_book_title || quickBookTitle,
                            source_book:
                              quickBookResult.clean_book_title || quickBookTitle,
                            resource_id: quickBookResult.resource_id ?? undefined,
                            volume: quickBookResult.matched_file_volume
                              ? String(quickBookResult.matched_file_volume)
                              : quickBookVolume || undefined,
                            page: quickBookResult.page
                              ? String(quickBookResult.page)
                              : quickBookPage || undefined,
                            priority_tier: 'PRIORITY_2_GENERAL_BOOK',
                          },
                          familyName: '',
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>إعادة الفتح في العارض المدمج</span>
                    </button>
                    {quickBookResult.inline_url && (
                      <a
                        href={quickBookResult.inline_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#D97757]" />
                        <span>فتح في تبويب مستقل</span>
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  لم يُعثر على ملف PDF مرفوع لهذا العنوان في الكتالوج الموحّد
                  {quickBookResult.error ? ` (${quickBookResult.error})` : ''}.
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ===================================================================
          SECTION 1: LIVE BACKEND ENDPOINT INSPECTOR
      =================================================================== */}
      <section className="rounded-3xl bg-[#F5F1E8] border border-[#D8C7B2] p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D8C7B2] pb-3.5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] text-[11px] font-extrabold">
                <Server className="w-3.5 h-3.5" />
                <span>فحص حي مباشر · بدون أي بيانات وهمية</span>
              </span>
              {statsProbe && (
                <span
                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold border ${
                    statsProbe.ok
                      ? 'bg-[#EDF5F0] border-[#2E5239]/30 text-[#2E5239]'
                      : 'bg-[#FDF1EE] border-[#D97757]/50 text-[#A84327]'
                  }`}
                >
                  {statsProbe.ok
                    ? `السيرفر متصل ✓ · HTTP ${statsProbe.httpStatus} · ${statsProbe.latencyMs}ms`
                    : `السيرفر غير متاح حالياً · ${statsProbe.errorMessage || 'تعذر الاتصال'}`}
                </span>
              )}
            </div>
            <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C]">
              1. تشخيص نقاط نهاية السيرفر الألماني (Live Backend Endpoint Inspector)
            </h3>
            <p className="text-xs text-[#1F1F1C]/75">
              فحص شفاف للرابط الخلفي المتصل حالياً، كافة نقاط النهاية المعرّفة في المنصة، والحقول الخام الفعلية التي يعيدها السيرفر للمصادر.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleRunHealthAndRegistryAudit()}
            disabled={isProbingStats || isProbingRegistry}
            className="px-3.5 py-2 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
          >
            {isProbingStats || isProbingRegistry ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>إعادة الفحص الحي للسيرفر</span>
          </button>
        </div>

        {/* Active Base URL + Registry Probe Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-1.5">
            <div className="text-[11px] font-bold text-[#1F1F1C]/65">
              رابط السيرفر الألماني الفعلي (JUTHORI_ENGINE_BASE_URL)
            </div>
            <div
              dir="ltr"
              className="font-mono text-xs font-bold text-[#1F1F1C] bg-[#F5F1E8] border border-[#E8DED2] rounded-xl px-3 py-2 break-all"
            >
              {endpointsInfo?.engineBaseUrl || GERMAN_ENGINE_BASE_URL}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#1F1F1C]/75">
              <span>
                مصدر الإعداد:{' '}
                <strong>
                  {endpointsInfo?.envConfigured
                    ? 'متغير البيئة VITE_JUTHORI_API_URL'
                    : 'الرابط الافتراضي المعرّف في juthoriApiConfig.ts'}
                </strong>
              </span>
              <span>·</span>
              <span>
                نقاط النهاية المربوطة:{' '}
                <strong>{endpointsInfo?.endpoints.length ?? 0}</strong>
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#1F1F1C]/65">
                فحص سجل المصادر الموحّد (/api/v1/juthori/sources-registry/search)
              </span>
              {registryProbe && (
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                    registryProbe.ok
                      ? 'bg-[#EDF5F0] text-[#2E5239]'
                      : 'bg-[#FDF1EE] text-[#A84327]'
                  }`}
                >
                  {registryProbe.ok
                    ? `HTTP ${registryProbe.httpStatus} · ${registryProbe.latencyMs}ms`
                    : `فشل الاتصال (${registryProbe.httpStatus ?? 'Timeout'})`}
                </span>
              )}
            </div>

            {isProbingRegistry ? (
              <div className="flex items-center gap-2 text-xs text-[#1F1F1C]/70 py-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#D97757]" />
                <span>جارٍ فحص نقطة سجل المصادر على السيرفر الألماني...</span>
              </div>
            ) : registryProbe?.ok ? (
              <div className="space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#D8C7B2] font-bold">
                    المصادر الراجعة: {registryRawInspection.rawItems.length}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-bold border ${
                      registryRawInspection.itemsWithDirectUrlCount > 0
                        ? 'bg-[#EDF5F0] border-[#2E5239]/30 text-[#2E5239]'
                        : 'bg-[#FDF1EE] border-[#D97757]/40 text-[#A84327]'
                    }`}
                  >
                    حقول روابط AWS/PDF مباشرة من السيرفر:{' '}
                    {registryRawInspection.itemsWithDirectUrlCount}
                  </span>
                </div>
                <div className="text-[11px] text-[#1F1F1C]/70">
                  الحقول المستلمة:{' '}
                  <span className="font-mono" dir="ltr">
                    {registryRawInspection.detectedKeys.length > 0
                      ? registryRawInspection.detectedKeys.join(', ')
                      : 'لا توجد عناصر مصادر في الرد'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRegistryRawJson((p) => !p)}
                  className="text-[11px] font-extrabold text-[#D97757] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>
                    {showRegistryRawJson
                      ? 'إخفاء JSON الخام لسجل المصادر'
                      : 'عرض JSON الخام لسجل المصادر'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="text-xs text-[#A84327] bg-[#FDF1EE] border border-[#D97757]/35 rounded-xl px-3 py-2">
                {registryProbe?.errorMessage ||
                  'لم يستجب السيرفر الألماني على نقطة سجل المصادر (لا يتم حقن أي بيانات وهمية).'}
              </div>
            )}
          </div>
        </div>

        {showRegistryRawJson && registryProbe && (
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#1F1F1C]">
                الرد الخام (Raw JSON) — /api/v1/juthori/sources-registry/search
              </span>
              <button
                type="button"
                onClick={() => copyRawJson('JSON سجل المصادر', registryProbe.rawPayload)}
                className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3 text-[#D97757]" />
                <span>نسخ JSON</span>
              </button>
            </div>
            <pre
              dir="ltr"
              className="max-h-64 overflow-auto rounded-xl bg-[#F5F1E8] border border-[#E8DED2] p-3 text-[11px] font-mono text-[#1F1F1C] leading-relaxed"
            >
              {JSON.stringify(registryProbe.rawPayload, null, 2)}
            </pre>
          </div>
        )}

        {/* Collapsible Complete Endpoints Table */}
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowAllEndpointsTable((p) => !p)}
            className="w-full px-4 py-2.5 bg-[#E8DED2]/60 flex items-center justify-between text-xs font-extrabold text-[#1F1F1C] cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Activity className="w-3.5 h-3.5 text-[#D97757]" />
              <span>
                جدول كافة نقاط النهاية المربوطة بالسيرفر الخلفي (
                {endpointsInfo?.endpoints.length ?? 0})
              </span>
            </span>
            {showAllEndpointsTable ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showAllEndpointsTable && (
            <div className="overflow-x-auto">
              {isLoadingEndpoints ? (
                <div className="p-4 text-xs text-[#1F1F1C]/70 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#D97757]" />
                  <span>جارٍ جرد نقاط النهاية...</span>
                </div>
              ) : (
                <table className="w-full min-w-[680px] text-right text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F5F1E8] border-b border-[#D8C7B2] text-[11px] text-[#1F1F1C]/70">
                      <th className="px-3 py-2 font-bold">الطريقة</th>
                      <th className="px-3 py-2 font-bold">مسار الوسيط الداخلي</th>
                      <th className="px-3 py-2 font-bold">نقطة النهاية على السيرفر الألماني</th>
                      <th className="px-3 py-2 font-bold">الوظيفة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DED2]">
                    {(endpointsInfo?.endpoints || []).map((ep) => (
                      <tr key={ep.id} className="hover:bg-[#F5F1E8]/60">
                        <td className="px-3 py-2">
                          <span className="px-2 py-0.5 rounded bg-[#E8DED2] text-[#1F1F1C] font-mono text-[10px] font-extrabold">
                            {ep.method}
                          </span>
                        </td>
                        <td
                          dir="ltr"
                          className="px-3 py-2 font-mono text-[11px] text-[#1F1F1C] text-left"
                        >
                          {ep.proxyPath}
                        </td>
                        <td
                          dir="ltr"
                          className="px-3 py-2 font-mono text-[11px] text-[#D97757] text-left break-all"
                        >
                          {ep.upstreamUrl}
                        </td>
                        <td className="px-3 py-2 text-[#1F1F1C]/85">
                          {ep.purposeAr}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ===================================================================
          SECTION 2: LIVE FAMILY / TRIBE SERVER TEST & RAW JSON PAYLOAD VIEWER
      =================================================================== */}
      <section className="rounded-3xl bg-[#F5F1E8] border border-[#D8C7B2] p-5 space-y-4 shadow-2xs">
        <div className="space-y-1 border-b border-[#D8C7B2] pb-3">
          <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C]">
            2. اختبار اسم عائلة / قبيلة على السيرفر وفحص روابط مصادره (Live Raw Payload)
          </h3>
          <p className="text-xs text-[#1F1F1C]/75">
            أرسل استعلاماً حياً مباشراً إلى السيرفر الألماني لفحص عدد المصادر الراجعة، التحقق مما إذا كانت تحمل رابط ملف AWS S3 من السيرفر أم تعتمد على فهرس الروابط، ومعاينة الـ JSON الخام حرفياً.
          </p>
        </div>

        <form
          onSubmit={handleRunFamilyProbe}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
        >
          <div className="sm:col-span-6">
            <input
              type="text"
              value={testFamilyQuery}
              onChange={(e) => setTestFamilyQuery(e.target.value)}
              placeholder="اكتب اسم عائلة أو قبيلة للاختبار الحي (مثال: آل حصيان، خولان، الحارثي...)"
              className="w-full rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] px-3.5 py-2.5 text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
            />
          </div>
          <div className="sm:col-span-3">
            <input
              type="text"
              value={testCountryQuery}
              onChange={(e) => setTestCountryQuery(e.target.value)}
              placeholder="الدولة (اختياري)"
              className="w-full rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] px-3.5 py-2.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={isProbingFamily || !testFamilyQuery.trim()}
              className="w-full h-full px-4 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
            >
              {isProbingFamily ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>فحص حي على السيرفر</span>
            </button>
          </div>
        </form>

        {copiedPayloadNotice && (
          <div className="rounded-xl bg-[#EDF5F0] border border-[#2E5239]/30 px-3 py-2 text-xs font-bold text-[#2E5239]">
            {copiedPayloadNotice}
          </div>
        )}

        {familyProbe && (
          <div className="space-y-4">
            {/* Diagnostic Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3">
                <div className="text-[11px] text-[#1F1F1C]/65">حالة الاستجابة الحية</div>
                <div
                  className={`text-sm font-extrabold mt-0.5 ${
                    familyProbe.ok ? 'text-[#2E5239]' : 'text-[#A84327]'
                  }`}
                >
                  {familyProbe.ok
                    ? `HTTP ${familyProbe.httpStatus} · ${familyProbe.latencyMs}ms`
                    : `فشل (${familyProbe.httpStatus ?? 'غير متصل'})`}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3">
                <div className="text-[11px] text-[#1F1F1C]/65">المصادر الراجعة من السيرفر</div>
                <div className="text-sm font-extrabold text-[#1F1F1C] mt-0.5">
                  {familyProbeResolutionSummary.total} مصدر
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3">
                <div className="text-[11px] text-[#1F1F1C]/65">
                  روابط مرفقة مباشرة من السيرفر
                </div>
                <div
                  className={`text-sm font-extrabold mt-0.5 ${
                    familyProbeResolutionSummary.directServerCount > 0
                      ? 'text-[#2E5239]'
                      : 'text-[#D97757]'
                  }`}
                >
                  {familyProbeResolutionSummary.directServerCount} مباشر ·{' '}
                  {familyProbeResolutionSummary.catalogMatchedCount} من فهرس AWS
                </div>
              </div>
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3">
                <div className="text-[11px] text-[#1F1F1C]/65">
                  مصادر بدون رابط ملف بعد
                </div>
                <div className="text-sm font-extrabold text-[#A84327] mt-0.5">
                  {familyProbeResolutionSummary.unlinkedCount} مصدر
                </div>
              </div>
            </div>

            {!familyProbe.ok && (
              <div className="rounded-xl bg-[#FDF1EE] border border-[#D97757]/40 p-3 text-xs text-[#A84327] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {familyProbe.errorMessage ||
                    'لم يُرجع السيرفر الألماني استجابة صالحة لهذا الاستعلام.'}
                </span>
              </div>
            )}

            {/* Field Audit Verdict */}
            {familyProbe.ok && (
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 text-xs space-y-1.5">
                <div className="font-extrabold text-[#1F1F1C]">
                  تحليل حقول المصادر المرسلة من السيرفر الألماني:
                </div>
                <div className="text-[#1F1F1C]/80">
                  {familyRawInspection.detectedUrlKeys.length > 0 ? (
                    <span className="text-[#2E5239] font-bold">
                      ✓ السيرفر أرسل حقول روابط مباشرة:{' '}
                      <span className="font-mono" dir="ltr">
                        {familyRawInspection.detectedUrlKeys.join(', ')}
                      </span>
                    </span>
                  ) : (
                    <span className="text-[#A84327] font-bold">
                      ✕ السيرفر لم يُرسل أي حقل رابط ملف (s3_url / pdf_url / file_url / url) ضمن المصادر الراجعة — يرسل اسم الكتاب والجزء والصفحة والنص فقط، ويعتمد الفتح على فهرس روابط AWS S3 المكمّل أدناه.
                    </span>
                  )}
                </div>
                {familyRawInspection.detectedKeys.length > 0 && (
                  <div className="text-[11px] text-[#1F1F1C]/70">
                    كافة المفاتيح الفعلية في عناصر المصادر:{' '}
                    <span className="font-mono" dir="ltr">
                      {familyRawInspection.detectedKeys.join(', ')}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Parsed Sources Preview List */}
            {familyProbeEvidence.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-[#1F1F1C]">
                  المصادر الراجعة بعد التحليل الذكي لاسم الكتاب والجزء والصفحة ({familyProbeEvidence.length}):
                </div>
                <div className="space-y-2">
                  {familyProbeEvidence.map((ev, idx) => {
                    const resolved = resolveSourceDocumentUrl(ev, sourceLinksMap);
                    const parsed = resolved.parsedCitation;
                    return (
                      <div
                        key={ev.alpha_id || idx}
                        className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3 flex flex-wrap items-center justify-between gap-2.5"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-extrabold text-[#1F1F1C]">
                              {idx + 1}. {parsed.cleanBookTitle}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#D97757]/40 text-[#D97757] font-mono text-[11px] font-bold">
                              {[
                                parsed.volume ? `ج ${parsed.volume}` : 'ج —',
                                parsed.page ? `ص ${parsed.page}` : 'ص —',
                              ].join(' · ')}
                            </span>
                            {resolved.baseUrl ? (
                              <span className="px-2 py-0.5 rounded bg-[#EDF5F0] border border-[#2E5239]/30 text-[#2E5239] text-[10px] font-extrabold">
                                {resolved.matchedFromCatalog
                                  ? 'مربوط عبر فهرس AWS S3 ✓'
                                  : 'رابط مباشر من السيرفر ✓'}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-[#FDF1EE] border border-[#D97757]/40 text-[#A84327] text-[10px] font-extrabold">
                                بدون رابط ملف ✕
                              </span>
                            )}
                          </div>
                          {resolved.deepPageUrl && (
                            <div
                              dir="ltr"
                              className="font-mono text-[10px] text-[#1F1F1C]/65 truncate max-w-xl"
                            >
                              {resolved.deepPageUrl}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onTestOpenSourceInDrawer({
                              source: ev,
                              familyName: testFamilyQuery.trim(),
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D97757]/60 text-[#1F1F1C] text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[#D97757]" />
                          <span>
                            {parsed.pageNumber
                              ? `اختبار فتح عند ص ${parsed.pageNumber}`
                              : 'معاينة المصدر في الدرج'}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Verbatim Raw JSON Payload Preview */}
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] overflow-hidden">
              <div className="px-3.5 py-2.5 bg-[#E8DED2]/60 border-b border-[#D8C7B2] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowFamilyRawJson((p) => !p)}
                  className="text-xs font-extrabold text-[#1F1F1C] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5 text-[#D97757]" />
                  <span>معاينة الـ JSON الخام الفعلي من السيرفر الألماني (Raw API Source Payload)</span>
                  {showFamilyRawJson ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyRawJson('JSON استجابة البحث', familyProbe.rawPayload)
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3 text-[#D97757]" />
                  <span>نسخ JSON الخام</span>
                </button>
              </div>
              {showFamilyRawJson && (
                <pre
                  dir="ltr"
                  className="max-h-80 overflow-auto p-3.5 text-[11px] font-mono text-[#1F1F1C] bg-[#FAF7F2] leading-relaxed"
                >
                  {JSON.stringify(familyProbe.rawPayload, null, 2)}
                </pre>
              )}
            </div>
          </div>
        )}
      </section>

      {/* ===================================================================
          SECTION 3: SOURCES LINK COVERAGE MATRIX + BULK JSON/CSV IMPORTER
      =================================================================== */}
      <section className="rounded-3xl bg-[#F5F1E8] border border-[#D8C7B2] p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D8C7B2] pb-3.5">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C]">
              3. جدول جرد وتغطية روابط الكتب على AWS S3 (Sources Link Coverage Matrix)
            </h3>
            <p className="text-xs text-[#1F1F1C]/75">
              جرد موحّد لكافة الكتب والمراجع المرصودة عبر السيرفر والتذاكر والفهرس بعد تطهير أسمائها الصافية وفصل أرقام الأجزاء والصفحات.
            </p>
          </div>

          {isManager && (
            <button
              type="button"
              onClick={() => setShowBulkImport((p) => !p)}
              className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D97757] text-[#D97757] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>
                {showBulkImport
                  ? 'إغلاق الاستيراد الجماعي'
                  : 'استيراد دفعة روابط JSON / CSV'}
              </span>
            </button>
          )}
        </div>

        {/* Real Accurate Coverage Counters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4">
            <div className="text-xs font-bold text-[#1F1F1C]/70">
              إجمالي الكتب والمصادر المرصودة
            </div>
            <div className="text-2xl font-extrabold font-display text-[#1F1F1C] mt-1">
              {coverageStats.total}
            </div>
          </div>
          <div className="rounded-2xl bg-[#EDF5F0] border border-[#2E5239]/30 p-4">
            <div className="text-xs font-bold text-[#2E5239]">
              مصادر مربوطة برابط AWS S3 جاهز للفتح
            </div>
            <div className="text-2xl font-extrabold font-display text-[#2E5239] mt-1">
              {coverageStats.linked}
            </div>
          </div>
          <div className="rounded-2xl bg-[#FDF1EE] border border-[#D97757]/40 p-4">
            <div className="text-xs font-bold text-[#A84327]">
              مصادر بدون رابط ملف بعد (تحتاج استكمال)
            </div>
            <div className="text-2xl font-extrabold font-display text-[#A84327] mt-1">
              {coverageStats.unlinked}
            </div>
          </div>
        </div>

        {/* Bulk Import Panel (JSON / CSV) */}
        {isManager && showBulkImport && (
          <div className="rounded-2xl bg-[#FAF7F2] border-2 border-[#D97757]/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-[#1F1F1C]">
                  استيراد دفعة روابط كتب وأجزاء AWS S3 دفعة واحدة (JSON أو CSV)
                </h4>
                <p className="text-[11px] text-[#1F1F1C]/70 mt-0.5">
                  يدعم CSV بصيغة: <span className="font-mono">اسم الكتاب, https://...pdf, رقم الجزء اختياري</span> — أو JSON مصفوفة <span className="font-mono">{`[{"bookTitle":"...","s3Url":"...","volumeUrls":{"volume_1":"..."}}]`}</span>
                </p>
              </div>
              <label className="px-3 py-1.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#D97757]" />
                <span>رفع ملف JSON / CSV</span>
                <input
                  type="file"
                  accept=".json,.csv,.txt"
                  onChange={handleBulkFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              rows={5}
              dir="auto"
              value={bulkRawInput}
              onChange={(e) => setBulkRawInput(e.target.value)}
              placeholder={`مثال CSV:\nمعجم البلدان والقبائل اليمنية, https://bucket.s3.amazonaws.com/yemen-v1.pdf, 1\nمعجم البلدان والقبائل اليمنية, https://bucket.s3.amazonaws.com/yemen-v2.pdf, 2`}
              className="w-full rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 text-xs font-mono text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
            />

            {parsedBulkPreview && (
              <div className="space-y-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded bg-[#EDF5F0] border border-[#2E5239]/30 text-[#2E5239] font-bold">
                    صفوف صالحة جاهزة للحفظ: {parsedBulkPreview.rows.length}
                  </span>
                  {parsedBulkPreview.errors.length > 0 && (
                    <span className="px-2.5 py-0.5 rounded bg-[#FDF1EE] border border-[#D97757]/40 text-[#A84327] font-bold">
                      تنبيهات: {parsedBulkPreview.errors.length}
                    </span>
                  )}
                </div>
                {parsedBulkPreview.errors.slice(0, 4).map((err, i) => (
                  <div key={i} className="text-[11px] text-[#A84327]">
                    • {err}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              {bulkResultMessage ? (
                <span className="text-xs font-bold text-[#2E5239]">
                  {bulkResultMessage}
                </span>
              ) : (
                <span />
              )}
              <button
                type="button"
                disabled={
                  isBulkSaving ||
                  !parsedBulkPreview ||
                  parsedBulkPreview.rows.length === 0
                }
                onClick={() => void handleBulkSave()}
                className="px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isBulkSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  حفظ الدفعة في فهرس المصادر ({parsedBulkPreview?.rows.length || 0})
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#1F1F1C]/50 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={matrixSearch}
              onChange={(e) => setMatrixSearch(e.target.value)}
              placeholder="ابحث باسم الكتاب المرجعي الصافي..."
              className="w-full rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] pr-9 pl-3 py-2 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: `الكل (${coverageStats.total})` },
                { id: 'linked', label: `مربوط ✓ (${coverageStats.linked})` },
                { id: 'unlinked', label: `غير مربوط ✕ (${coverageStats.unlinked})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMatrixFilter(opt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer border transition-colors ${
                  matrixFilter === opt.id
                    ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757]'
                    : 'bg-[#FAF7F2] text-[#1F1F1C] hover:bg-[#E8DED2] border-[#D8C7B2]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Coverage Matrix Table */}
        {filteredCoverageRows.length === 0 ? (
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-6 text-center text-xs text-[#1F1F1C]/70">
            لا توجد كتب مطابقة للبحث الحالي. جرّب اختبار اسم عائلة في القسم 2 أعلاه أو استيراد روابط الكتب مباشرةً.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredCoverageRows.map((row) => {
              const isEditing = editingRowKey === row.normalizedKey;
              const draft = inlineDraftByKey[row.normalizedKey] || {
                url: row.catalogRecord?.s3Url || '',
                volume: '',
                notes: row.catalogRecord?.notes || '',
              };
              const rowMsg = rowMessageByKey[row.normalizedKey];
              const savedVolumeEntries = row.catalogRecord?.volumeUrls
                ? Object.entries(row.catalogRecord.volumeUrls)
                : [];
              const samplePageLabel = row.samplePage || 1;

              return (
                <div
                  key={row.normalizedKey}
                  className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[#1F1F1C]">
                          {row.cleanBookTitle}
                        </span>
                        {row.hasReadyLink ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EDF5F0] border border-[#2E5239]/30 text-[#2E5239] text-[11px] font-extrabold">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>مربوط برابط ✓</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FDF1EE] border border-[#D97757]/40 text-[#A84327] text-[11px] font-extrabold">
                            <XCircle className="w-3 h-3" />
                            <span>غير مربوط ✕</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#1F1F1C]/70">
                        <span>المصدر:</span>
                        {row.origins.has('server_registry') && (
                          <span className="px-1.5 py-0.5 rounded bg-[#E8DED2] font-bold">
                            سجل السيرفر
                          </span>
                        )}
                        {row.origins.has('live_probe') && (
                          <span className="px-1.5 py-0.5 rounded bg-[#E8DED2] font-bold">
                            اختبار حي
                          </span>
                        )}
                        {row.origins.has('tickets') && (
                          <span className="px-1.5 py-0.5 rounded bg-[#E8DED2] font-bold">
                            التذاكر ({row.occurrencesCount})
                          </span>
                        )}
                        {row.origins.has('catalog') && (
                          <span className="px-1.5 py-0.5 rounded bg-[#EDF5F0] text-[#2E5239] font-bold">
                            فهرس AWS S3
                          </span>
                        )}
                        {row.observedVolumes.length > 0 && (
                          <span>
                            · الأجزاء المرصودة:{' '}
                            <strong>
                              {row.observedVolumes.map((v) => `ج${v}`).join('، ')}
                            </strong>
                          </span>
                        )}
                      </div>

                      {savedVolumeEntries.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="text-[#1F1F1C]/65 font-bold">
                            روابط الأجزاء المحفوظة:
                          </span>
                          {savedVolumeEntries.map(([vk, vu]) => (
                            <a
                              key={vk}
                              href={vu}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#D8C7B2] hover:border-[#D97757] font-mono text-[#1F1F1C]"
                            >
                              {vk}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {row.hasReadyLink && (
                        <button
                          type="button"
                          onClick={() =>
                            onTestOpenSourceInDrawer({
                              source: {
                                ...row.sampleSource,
                                source_book: row.cleanBookTitle,
                                page: String(samplePageLabel),
                              },
                              familyName: row.sampleSource.record_name || '',
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>اختبار فتح الملف عند ص {samplePageLabel}</span>
                        </button>
                      )}

                      {isManager && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingRowKey(null);
                            } else {
                              setEditingRowKey(row.normalizedKey);
                              setInlineDraftByKey((prev) => ({
                                ...prev,
                                [row.normalizedKey]: prev[row.normalizedKey] || {
                                  url: row.catalogRecord?.s3Url || '',
                                  volume: '',
                                  notes: row.catalogRecord?.notes || '',
                                },
                              }));
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5 text-[#D97757]" />
                          <span>
                            {isEditing
                              ? 'إغلاق'
                              : row.hasReadyLink
                              ? 'تعديل / إضافة جزء'
                              : 'ربط رابط AWS S3'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inline Quick Link Form (Always open if editing, or quick input for unlinked if manager clicks) */}
                  {isManager && (isEditing || !row.hasReadyLink) && (
                    <div className="pt-2 border-t border-[#E8DED2] grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="url"
                        dir="ltr"
                        value={draft.url}
                        onChange={(e) =>
                          setInlineDraftByKey((prev) => ({
                            ...prev,
                            [row.normalizedKey]: {
                              ...draft,
                              url: e.target.value,
                            },
                          }))
                        }
                        placeholder="https://bucket-name.s3.amazonaws.com/books/file.pdf"
                        className="sm:col-span-7 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-1.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                      />
                      <input
                        type="text"
                        value={draft.volume}
                        onChange={(e) =>
                          setInlineDraftByKey((prev) => ({
                            ...prev,
                            [row.normalizedKey]: {
                              ...draft,
                              volume: e.target.value,
                            },
                          }))
                        }
                        placeholder="رقم الجزء (فارغ = الكتاب كامل)"
                        className="sm:col-span-3 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3 py-1.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                      />
                      <button
                        type="button"
                        disabled={savingRowKey === row.normalizedKey}
                        onClick={() => void handleSaveInlineRow(row)}
                        className="sm:col-span-2 px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C66546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        {savingRowKey === row.normalizedKey && (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        )}
                        <span>حفظ الرابط</span>
                      </button>
                    </div>
                  )}

                  {rowMsg && (
                    <div
                      className={`text-[11px] font-bold ${
                        rowMsg.type === 'ok' ? 'text-[#2E5239]' : 'text-[#A84327]'
                      }`}
                    >
                      {rowMsg.text}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
