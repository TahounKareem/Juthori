import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AutoTelemetryMissionStrip } from './AutoTelemetryMissionStrip';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Cookie,
  Download,
  Eye,
  FileCheck2,
  FileJson,
  FileText,
  History,
  Loader2,
  Lock,
  Paperclip,
  PenLine,
  Plus,
  Printer,
  Scale,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  CAPTURE_POINT_LABELS_AR,
  COMPLIANCE_SYNC_EVENT,
  ComplianceConsentLogRecord,
  ComplianceStaffFileRecord,
  CookieConsentLogRecord,
  LegalDocumentCode,
  LegalDocumentRecord,
  LegalDocumentVersionRecord,
  StaffComplianceGateStatus,
  UnifiedComplianceCustomerRecord,
  UnifiedComplianceStaffMember,
  checkStaffMemberComplianceStatus,
  compareSemverVersions,
  computeNextVersionString,
  computeSha256Hex,
  deleteStaffComplianceFile,
  exportLegalEvidenceJsonBundle,
  fetchAllComplianceConsentLogs,
  fetchAllCookieConsentLogs,
  fetchAllLegalDocumentVersions,
  fetchAllLegalDocuments,
  fetchAllStaffComplianceFiles,
  fetchUnifiedComplianceCustomersList,
  fetchUnifiedComplianceStaffList,
  getStaffComplianceFileContentUrl,
  isComplianceAuthorizedRole,
  isExemptFromStaffSigning,
  printAttachmentInline,
  printForensicLegalDossier,
  publishNewLegalDocumentVersion,
  subscribeToComplianceRealtime,
  uploadStaffComplianceFile,
} from '../services/complianceService';
import type {
  CustomerOrderRecord,
  LegalAuditTrailEntry,
  TeamMemberRecord,
} from '../services/firestoreService';
import { StaffComplianceGateModal } from './StaffComplianceGateModal';

type ComplianceSubTab =
  | 'clients_audit'
  | 'staff_nda'
  | 'contracts_versioning'
  | 'cookies_gdpr';

interface ComplianceManagementTabProps {
  actorUserId?: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  staffList: TeamMemberRecord[];
  ordersList?: CustomerOrderRecord[];
  legacyAuditTrailList?: LegalAuditTrailEntry[];
  onStatsChange?: (stats: {
    activeContractsCount: number;
    totalVerifiedConsents: number;
  }) => void;
  onToast?: (msg: string) => void;
}

interface GroupedClientDossier {
  key: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  consents: ComplianceConsentLogRecord[];
  latestSignedAtUtc: string;
  hasOutdatedVersion: boolean;
  isUnsigned: boolean;
  linkedCookie: CookieConsentLogRecord | null;
}

function formatBytesAr(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatUtcAndLocal(iso?: string): { utc: string; local: string } {
  if (!iso) return { utc: '—', local: '—' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { utc: iso, local: iso };
  const utc = `${d.toISOString().replace('T', ' ').slice(0, 19)} UTC`;
  let local = utc;
  try {
    local = d.toLocaleString('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    local = d.toLocaleString();
  }
  return { utc, local };
}

function shortHash(hash?: string): string {
  if (!hash) return '—';
  if (hash.length <= 18) return hash;
  return `${hash.slice(0, 10)}…${hash.slice(-8)}`;
}

export const ComplianceManagementTab: React.FC<ComplianceManagementTabProps> = ({
  actorUserId = '',
  actorName,
  actorEmail,
  actorRole,
  staffList,
  ordersList = [],
  legacyAuditTrailList = [],
  onStatsChange,
  onToast,
}) => {
  const isAuthorized = isComplianceAuthorizedRole(actorRole);

  const [activeSubTab, setActiveSubTab] =
    useState<ComplianceSubTab>('clients_audit');
  const [isLoading, setIsLoading] = useState(true);

  // Live Firestore collections & unified directories state
  const [legalDocs, setLegalDocs] = useState<LegalDocumentRecord[]>([]);
  const [legalVersions, setLegalVersions] = useState<
    LegalDocumentVersionRecord[]
  >([]);
  const [consentLogs, setConsentLogs] = useState<ComplianceConsentLogRecord[]>(
    []
  );
  const [cookieLogs, setCookieLogs] = useState<CookieConsentLogRecord[]>([]);
  const [staffFiles, setStaffFiles] = useState<ComplianceStaffFileRecord[]>([]);
  const [unifiedStaffList, setUnifiedStaffList] = useState<
    UnifiedComplianceStaffMember[]
  >(() =>
    staffList.map((m) => ({
      ...m,
      uid: m.id,
      legacyAttachments: [],
    }))
  );
  const [unifiedCustomers, setUnifiedCustomers] = useState<
    UnifiedComplianceCustomerRecord[]
  >([]);

  // Tab 1 (Clients Audit Trail) filters
  const [clientSearch, setClientSearch] = useState('');
  const [clientDocFilter, setClientDocFilter] = useState<string>('ALL');
  const [clientVersionFilter, setClientVersionFilter] = useState<
    'ALL' | 'LATEST' | 'OUTDATED' | 'UNSIGNED'
  >('ALL');
  const [clientDateFrom, setClientDateFrom] = useState('');
  const [clientDateTo, setClientDateTo] = useState('');
  const [selectedClientKey, setSelectedClientKey] = useState<string | null>(
    null
  );

  // Tab 2 (Staff NDA & Service) filters, upload modal, viewer modal & inline self-sign modal
  const [staffSearch, setStaffSearch] = useState('');
  const [staffStatusFilter, setStaffStatusFilter] = useState<
    'ALL' | 'COMPLIANT' | 'PENDING' | 'NEEDS_RENEWAL'
  >('ALL');
  const [attachingStaffMember, setAttachingStaffMember] =
    useState<UnifiedComplianceStaffMember | null>(null);
  const [attachFileBase64, setAttachFileBase64] = useState('');
  const [attachFileDataUrl, setAttachFileDataUrl] = useState('');
  const [attachFileMime, setAttachFileMime] = useState('');
  const [attachFileSize, setAttachFileSize] = useState(0);
  const [attachDocNameInput, setAttachDocNameInput] = useState('');
  const [attachDocTypeInput, setAttachDocTypeInput] = useState(
    'نسخة عقد ورقية موقعة (PDF)'
  );
  const [isSavingAttachment, setIsSavingAttachment] = useState(false);
  const attachFileInputRef = useRef<HTMLInputElement | null>(null);

  // Attachment Viewer Modal state
  const [viewingAttachmentsMember, setViewingAttachmentsMember] =
    useState<UnifiedComplianceStaffMember | null>(null);
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<string | null>(
    null
  );
  const [confirmDeleteAttachmentId, setConfirmDeleteAttachmentId] = useState<
    string | null
  >(null);
  const [isDeletingAttachment, setIsDeletingAttachment] = useState(false);

  // Inline Staff Signing Modal (for Maestro / logged-in staff signing directly from Compliance tab)
  const [selfSignGateStatus, setSelfSignGateStatus] =
    useState<StaffComplianceGateStatus | null>(null);
  const [isOpeningSelfSign, setIsOpeningSelfSign] = useState(false);

  // Tab 3 (Contracts & Immutable Versioning) editor state
  const [selectedDocCode, setSelectedDocCode] = useState<LegalDocumentCode>(
    'TEAM_SERVICE_AGREEMENT'
  );
  const [editTitleAr, setEditTitleAr] = useState('');
  const [editContentAr, setEditContentAr] = useState('');
  const [editUpgradeKind, setEditUpgradeKind] = useState<'MINOR' | 'MAJOR'>(
    'MINOR'
  );
  const [editRequiresReconsent, setEditRequiresReconsent] = useState(false);
  const [editChangelogAr, setEditChangelogAr] = useState('');
  const [livePreviewHash, setLivePreviewHash] = useState('');
  const [isPublishingVersion, setIsPublishingVersion] = useState(false);

  // Tab 4 (GDPR Cookie Log) filters
  const [cookieSearch, setCookieSearch] = useState('');
  const [cookieChoiceFilter, setCookieChoiceFilter] = useState<
    'ALL' | 'ACCEPT_ALL' | 'NECESSARY_ONLY' | 'CUSTOM'
  >('ALL');

  // Verbatim Historical Contract Text Preview Modal
  const [verbatimModalData, setVerbatimModalData] = useState<{
    titleAr: string;
    docCode: string;
    version: string;
    docHash: string;
    publishedAtUtc?: string;
    contentAr: string;
  } | null>(null);

  const loadComplianceWorkspace = useCallback(
    async (silent = false) => {
      if (!isAuthorized) return;
      if (!silent) setIsLoading(true);
      try {
        const [docs, versions, logs, cookies, files, mergedStaff] =
          await Promise.all([
            fetchAllLegalDocuments({
              autoSeedIfEmpty: true,
              actorName,
              actorRole,
            }),
            fetchAllLegalDocumentVersions(),
            fetchAllComplianceConsentLogs(),
            fetchAllCookieConsentLogs(),
            fetchAllStaffComplianceFiles(),
            fetchUnifiedComplianceStaffList(staffList),
          ]);
        setLegalDocs(docs);
        setLegalVersions(versions);
        setConsentLogs(logs);
        setCookieLogs(cookies);
        setStaffFiles(files);
        setUnifiedStaffList(mergedStaff);

        const customers = await fetchUnifiedComplianceCustomersList({
          seedOrders: ordersList,
          staffEmails: mergedStaff.map((m) => m.email),
        });
        setUnifiedCustomers(customers);
      } finally {
        setIsLoading(false);
      }
    },
    [actorName, actorRole, isAuthorized, staffList, ordersList]
  );

  // Initial load + live Firestore onSnapshot listeners (zero manual refresh button needed)
  useEffect(() => {
    if (!isAuthorized) return;
    void loadComplianceWorkspace(false);

    const unsubscribe = subscribeToComplianceRealtime({
      onDocumentsChange: (docs) => setLegalDocs(docs),
      onVersionsChange: (versions) => setLegalVersions(versions),
      onConsentLogsChange: (logs) => setConsentLogs(logs),
      onCookieLogsChange: (cookies) => setCookieLogs(cookies),
      onStaffFilesChange: (fsFiles) => {
        setStaffFiles((prev) => {
          const map = new Map<string, ComplianceStaffFileRecord>();
          prev.forEach((f) => map.set(f.fileId, f));
          fsFiles.forEach((f) => {
            const existing = map.get(f.fileId);
            map.set(f.fileId, {
              ...f,
              contentUrl: existing?.contentUrl || f.contentUrl,
              downloadUrl: existing?.downloadUrl || f.downloadUrl,
              inlineDataUrl: f.inlineDataUrl || existing?.inlineDataUrl,
            });
          });
          return Array.from(map.values()).sort((a, b) =>
            String(b.uploadedAtUtc || '').localeCompare(String(a.uploadedAtUtc || ''))
          );
        });
      },
      onTeamMembersChange: () => {
        void fetchUnifiedComplianceStaffList(staffList).then((merged) =>
          setUnifiedStaffList(merged)
        );
      },
    });

    const onSync = () => void loadComplianceWorkspace(true);
    window.addEventListener(COMPLIANCE_SYNC_EVENT, onSync);
    return () => {
      unsubscribe();
      window.removeEventListener(COMPLIANCE_SYNC_EVENT, onSync);
    };
  }, [isAuthorized, loadComplianceWorkspace, staffList]);

  // Auto-sync live server files & directories cleanly when switching tabs
  useEffect(() => {
    if (!isAuthorized) return;
    if (activeSubTab === 'staff_nda') {
      void Promise.all([
        fetchAllStaffComplianceFiles().then((files) => setStaffFiles(files)),
        fetchUnifiedComplianceStaffList(staffList).then((merged) =>
          setUnifiedStaffList(merged)
        ),
      ]);
    } else if (activeSubTab === 'clients_audit') {
      void fetchUnifiedComplianceCustomersList({
        seedOrders: ordersList,
        staffEmails: unifiedStaffList.map((m) => m.email),
      }).then((customers) => setUnifiedCustomers(customers));
    }
  }, [activeSubTab, isAuthorized, staffList, ordersList]);

  // Maps for fast lookup
  const docsMap = useMemo(() => {
    const map = new Map<string, LegalDocumentRecord>();
    legalDocs.forEach((d) => map.set(d.docCode, d));
    return map;
  }, [legalDocs]);

  const versionsMap = useMemo(() => {
    const map = new Map<string, LegalDocumentVersionRecord>();
    legalVersions.forEach((v) => map.set(v.id, v));
    return map;
  }, [legalVersions]);

  // Combine live `compliance_consent_logs` with any pre-existing legacy `audit_trail` records not yet mirrored
  const allUnifiedConsentLogs = useMemo<ComplianceConsentLogRecord[]>(() => {
    const byId = new Map<string, ComplianceConsentLogRecord>();
    consentLogs.forEach((c) => byId.set(c.id, c));

    legacyAuditTrailList.forEach((leg) => {
      const syntheticId = `legacy_${leg.id}`;
      const mappedCode: LegalDocumentCode =
        leg.eventType === 'RECORD_KEEPER_CONTRACT_SIGNATURE'
          ? 'KEEPER_CHARTER'
          : 'TERMS_OF_USE';
      const alreadyMirrored = consentLogs.some(
        (c) =>
          c.consentScope === 'CLIENT' &&
          c.userEmail.toLowerCase() === (leg.userEmail || '').toLowerCase() &&
          c.docCode === mappedCode &&
          Math.abs(
            Date.parse(c.signedAtUtc || '') - Date.parse(leg.signedAtIso || '')
          ) < 60000
      );
      if (!alreadyMirrored && !byId.has(syntheticId)) {
        const docRef = docsMap.get(mappedCode);
        byId.set(syntheticId, {
          id: syntheticId,
          consentId: leg.certificateCode || leg.id,
          consentScope: 'CLIENT',
          userId: leg.userId,
          userFullName: leg.userFullName,
          userEmail: (leg.userEmail || '').toLowerCase(),
          docCode: mappedCode,
          docTitleAr: leg.documentTitle || docRef?.titleAr || mappedCode,
          docVersion: leg.documentVersion || 'v1.0',
          docHash: docRef?.currentHash || 'LEGACY-AUDIT-SEALED',
          capturePoint:
            mappedCode === 'KEEPER_CHARTER'
              ? 'RECORD_KEEPER_CHARTER'
              : 'ACCOUNT_REGISTRATION',
          capturePointLabelAr:
            mappedCode === 'KEEPER_CHARTER'
              ? 'ميثاق أمين السجل'
              : 'التسجيل وإنشاء الحساب',
          consentStatementAr: leg.consentStatement,
          orderReference: leg.orderReference,
          ipAddress: leg.ipAddress || '127.0.0.1',
          ipCountry: leg.ipCountry,
          userAgent: leg.userAgent || 'Juthori Web Client',
          signedAtUtc: leg.signedAtIso,
          signedAtLocal: leg.signedAtFormatted,
          status: 'SEALED',
        });
      }
    });

    return Array.from(byId.values()).sort((a, b) =>
      (b.signedAtUtc || '').localeCompare(a.signedAtUtc || '')
    );
  }, [consentLogs, legacyAuditTrailList, docsMap]);

  // Bubble live stats up to AdminStaffPortal hub card
  useEffect(() => {
    onStatsChange?.({
      activeContractsCount: legalDocs.length || 9,
      totalVerifiedConsents: allUnifiedConsentLogs.length + cookieLogs.length,
    });
  }, [legalDocs.length, allUnifiedConsentLogs.length, cookieLogs.length, onStatsChange]);

  // Sync Tab 3 editor form whenever selected contract changes
  const activeEditingDoc = useMemo(
    () => docsMap.get(selectedDocCode) || legalDocs[0] || null,
    [docsMap, selectedDocCode, legalDocs]
  );

  useEffect(() => {
    if (!activeEditingDoc) return;
    setEditTitleAr(activeEditingDoc.titleAr);
    setEditContentAr(activeEditingDoc.contentAr);
    setEditUpgradeKind('MINOR');
    setEditRequiresReconsent(false);
    setEditChangelogAr('');
  }, [activeEditingDoc?.docCode, activeEditingDoc?.currentVersion]);

  useEffect(() => {
    let active = true;
    computeSha256Hex(editContentAr.trim()).then((h) => {
      if (active) setLivePreviewHash(h);
    });
    return () => {
      active = false;
    };
  }, [editContentAr]);

  // Helper to resolve verbatim historical text for any consent record
  const openVerbatimContractViewer = (log: ComplianceConsentLogRecord) => {
    const matchedVer = legalVersions.find(
      (v) =>
        v.docCode === log.docCode &&
        (v.docHash === log.docHash || v.version === log.docVersion)
    );
    const masterDoc = docsMap.get(log.docCode);
    setVerbatimModalData({
      titleAr: log.docTitleAr || masterDoc?.titleAr || log.docCode,
      docCode: log.docCode,
      version: log.docVersion,
      docHash: log.docHash,
      publishedAtUtc: matchedVer?.publishedAtUtc || masterDoc?.publishedAtUtc,
      contentAr:
        matchedVer?.contentAr ||
        masterDoc?.contentAr ||
        'النص الأرشيفي غير متوفر حالياً.',
    });
  };

  // ============================================================================
  // TAB 1 DATA: ALL REGISTERED CUSTOMERS MERGED WITH CLIENT AUDIT TRAIL
  // ============================================================================
  const clientLogs = useMemo(
    () => allUnifiedConsentLogs.filter((l) => l.consentScope === 'CLIENT'),
    [allUnifiedConsentLogs]
  );

  const groupedClients = useMemo<GroupedClientDossier[]>(() => {
    const map = new Map<string, GroupedClientDossier>();

    // 1. Seed ALL registered platform customers (users + customer_orders) first
    unifiedCustomers.forEach((cust) => {
      const key =
        (cust.email || '').trim().toLowerCase() || cust.userId;
      if (!key) return;
      const linkedCookie =
        cookieLogs.find(
          (ck) =>
            (ck.userId && ck.userId === cust.userId) ||
            (ck.userEmail && ck.userEmail.toLowerCase() === key)
        ) || null;
      map.set(key, {
        key,
        userId: cust.userId,
        fullName: cust.fullName || cust.email || 'عميل مسجل',
        email: cust.email || '',
        phone: cust.phone || '',
        consents: [],
        latestSignedAtUtc: '',
        hasOutdatedVersion: false,
        isUnsigned: true,
        linkedCookie,
      });
    });

    // 2. Link & merge all recorded forensic consent logs
    clientLogs.forEach((log) => {
      const key =
        (log.userEmail || '').trim().toLowerCase() || log.userId || log.id;
      const existing = map.get(key);
      const currentDoc = docsMap.get(log.docCode);
      const isOutdated = currentDoc
        ? compareSemverVersions(log.docVersion, currentDoc.currentVersion) < 0
        : false;

      if (!existing) {
        const linkedCookie =
          cookieLogs.find(
            (ck) =>
              (ck.userId && ck.userId === log.userId) ||
              (ck.userEmail && ck.userEmail.toLowerCase() === key) ||
              (log.visitorId && ck.visitorId === log.visitorId)
          ) || null;
        map.set(key, {
          key,
          userId: log.userId,
          fullName: log.userFullName,
          email: log.userEmail,
          phone: log.userPhone || '',
          consents: [log],
          latestSignedAtUtc: log.signedAtUtc,
          hasOutdatedVersion: isOutdated,
          isUnsigned: false,
          linkedCookie,
        });
      } else {
        existing.consents.push(log);
        existing.isUnsigned = false;
        if (!existing.phone && log.userPhone) existing.phone = log.userPhone;
        if (
          (!existing.fullName || existing.fullName === existing.email) &&
          log.userFullName
        ) {
          existing.fullName = log.userFullName;
        }
        if (
          (log.signedAtUtc || '').localeCompare(existing.latestSignedAtUtc) > 0
        ) {
          existing.latestSignedAtUtc = log.signedAtUtc;
        }
        if (isOutdated) existing.hasOutdatedVersion = true;
        if (!existing.linkedCookie && log.visitorId) {
          existing.linkedCookie =
            cookieLogs.find((ck) => ck.visitorId === log.visitorId) || null;
        }
      }
    });

    // Sort: signed customers by most recent signature first, then unsigned registered customers alphabetically
    return Array.from(map.values()).sort((a, b) => {
      if (a.latestSignedAtUtc && b.latestSignedAtUtc) {
        return b.latestSignedAtUtc.localeCompare(a.latestSignedAtUtc);
      }
      if (a.latestSignedAtUtc) return -1;
      if (b.latestSignedAtUtc) return 1;
      return a.fullName.localeCompare(b.fullName, 'ar');
    });
  }, [unifiedCustomers, clientLogs, docsMap, cookieLogs]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    return groupedClients.filter((client) => {
      if (q) {
        const haystack = [
          client.fullName,
          client.email,
          client.phone,
          client.userId,
          ...client.consents.flatMap((c) => [
            c.consentId,
            c.ipAddress,
            c.stripeReferenceId || '',
            c.orderReference || '',
            c.docCode,
            c.docTitleAr,
          ]),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (
        clientDocFilter !== 'ALL' &&
        !client.consents.some((c) => c.docCode === clientDocFilter)
      ) {
        return false;
      }

      if (clientVersionFilter === 'UNSIGNED' && !client.isUnsigned) {
        return false;
      }
      if (
        clientVersionFilter === 'OUTDATED' &&
        (client.isUnsigned || !client.hasOutdatedVersion)
      ) {
        return false;
      }
      if (
        clientVersionFilter === 'LATEST' &&
        (client.isUnsigned || client.hasOutdatedVersion)
      ) {
        return false;
      }

      if (clientDateFrom) {
        const fromMs = Date.parse(`${clientDateFrom}T00:00:00Z`);
        if (
          !Number.isNaN(fromMs) &&
          !client.consents.some((c) => Date.parse(c.signedAtUtc) >= fromMs)
        ) {
          return false;
        }
      }
      if (clientDateTo) {
        const toMs = Date.parse(`${clientDateTo}T23:59:59Z`);
        if (
          !Number.isNaN(toMs) &&
          !client.consents.some((c) => Date.parse(c.signedAtUtc) <= toMs)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [
    groupedClients,
    clientSearch,
    clientDocFilter,
    clientVersionFilter,
    clientDateFrom,
    clientDateTo,
  ]);

  const selectedClientDossier = useMemo(
    () => groupedClients.find((c) => c.key === selectedClientKey) || null,
    [groupedClients, selectedClientKey]
  );

  // ============================================================================
  // TAB 2 DATA: ALL STAFF & RESEARCHERS NDA + SERVICE CONTRACTS + ATTACHMENTS
  // ============================================================================
  const staffLogs = useMemo(
    () => allUnifiedConsentLogs.filter((l) => l.consentScope === 'STAFF'),
    [allUnifiedConsentLogs]
  );

  const staffComplianceRows = useMemo(() => {
    const serviceDoc = docsMap.get('TEAM_SERVICE_AGREEMENT');
    const ndaDoc = docsMap.get('TEAM_NDA_CONFIDENTIALITY');
    const cleanActorEmail = actorEmail.trim().toLowerCase();

    return unifiedStaffList.map((member) => {
      const cleanEmail = member.email.trim().toLowerCase();
      const memberKeys = new Set(
        [member.uid, member.id, cleanEmail]
          .filter(Boolean)
          .map((v) => String(v).trim().toLowerCase())
      );

      const memberLogs = staffLogs.filter(
        (l) =>
          memberKeys.has(String(l.userId || '').trim().toLowerCase()) ||
          (cleanEmail && (l.userEmail || '').trim().toLowerCase() === cleanEmail)
      );
      const serviceSig =
        memberLogs.find((l) => l.docCode === 'TEAM_SERVICE_AGREEMENT') || null;
      const ndaSig =
        memberLogs.find((l) => l.docCode === 'TEAM_NDA_CONFIDENTIALITY') || null;

      // ONLY General Manager (`المدير العام`) is exempt from signing
      const isExempt = isExemptFromStaffSigning(member.role);
      const isCurrentActor =
        (cleanActorEmail && cleanEmail === cleanActorEmail) ||
        (actorUserId && (member.id === actorUserId || member.uid === actorUserId));

      const serviceOutdated =
        Boolean(serviceSig && serviceDoc) &&
        compareSemverVersions(
          serviceSig!.docVersion,
          serviceDoc!.currentVersion
        ) < 0 &&
        serviceDoc!.requiresReconsent;
      const ndaOutdated =
        Boolean(ndaSig && ndaDoc) &&
        compareSemverVersions(ndaSig!.docVersion, ndaDoc!.currentVersion) < 0 &&
        ndaDoc!.requiresReconsent;

      let complianceStatus: 'COMPLIANT' | 'PENDING' | 'NEEDS_RENEWAL' =
        'PENDING';
      if (isExempt || (serviceSig && ndaSig && !serviceOutdated && !ndaOutdated)) {
        complianceStatus = 'COMPLIANT';
      } else if ((serviceSig || ndaSig) && (serviceOutdated || ndaOutdated)) {
        complianceStatus = 'NEEDS_RENEWAL';
      }

      const latestSig = memberLogs[0] || null;

      // Merge ALL attachments for this member (Server API + Firestore `compliance_staff_files` + Legacy consent & member attachments)
      const filesMap = new Map<string, ComplianceStaffFileRecord>();

      staffFiles.forEach((f) => {
        const fKey = (f.memberKey || '').trim().toLowerCase();
        const fEmail = (f.memberEmail || '').trim().toLowerCase();
        if (
          (fKey && memberKeys.has(fKey)) ||
          (fEmail && cleanEmail && fEmail === cleanEmail)
        ) {
          filesMap.set(f.fileId, f);
        }
      });

      memberLogs.forEach((log) => {
        if (log.attachedDocumentUrl && log.attachedDocumentUrl.trim()) {
          const legId = `legacy_consent_${log.id}`;
          const urlStr = log.attachedDocumentUrl.trim();
          const isPdf =
            urlStr.toLowerCase().includes('application/pdf') ||
            urlStr.toLowerCase().endsWith('.pdf') ||
            (log.attachedDocumentName || '').toLowerCase().endsWith('.pdf');
          filesMap.set(legId, {
            id: legId,
            fileId: legId,
            memberKey: member.uid || member.id || cleanEmail,
            memberEmail: cleanEmail,
            memberName: member.name,
            originalName: log.attachedDocumentName || 'مستند قانوني مرفق',
            mimeType: isPdf ? 'application/pdf' : 'image/png',
            docType: log.attachedDocumentType || 'نسخة عقد ورقية موقعة (PDF)',
            contentUrl: urlStr,
            downloadUrl: urlStr,
            inlineDataUrl: urlStr.startsWith('data:') ? urlStr : undefined,
            storageSource: 'legacy',
            uploadedByName: log.attachedDocumentAddedBy,
            uploadedAtUtc: log.attachedDocumentAddedAt || log.signedAtUtc,
            legacyConsentDocId: log.id,
          });
        }
      });

      (member.legacyAttachments || []).forEach((att) => {
        if (!filesMap.has(att.fileId)) {
          filesMap.set(att.fileId, att);
        }
      });

      const memberFiles = Array.from(filesMap.values()).sort((a, b) =>
        String(b.uploadedAtUtc || '').localeCompare(String(a.uploadedAtUtc || ''))
      );

      return {
        member,
        isExempt,
        isCurrentActor,
        memberLogs,
        serviceSig,
        ndaSig,
        complianceStatus,
        latestSig,
        memberFiles,
      };
    });
  }, [unifiedStaffList, staffLogs, staffFiles, docsMap, actorEmail, actorUserId]);

  const filteredStaffRows = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    return staffComplianceRows.filter((row) => {
      if (
        staffStatusFilter !== 'ALL' &&
        row.complianceStatus !== staffStatusFilter
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        row.member.name,
        row.member.email,
        row.member.role,
        row.latestSig?.typedLegalSignature || '',
        row.latestSig?.nationalOrEmployeeId || '',
        row.latestSig?.ipAddress || '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [staffComplianceRows, staffSearch, staffStatusFilter]);

  const viewingAttachmentsRow = useMemo(() => {
    if (!viewingAttachmentsMember) return null;
    return (
      staffComplianceRows.find(
        (r) =>
          r.member.id === viewingAttachmentsMember.id ||
          r.member.email.toLowerCase() ===
            viewingAttachmentsMember.email.toLowerCase()
      ) || null
    );
  }, [viewingAttachmentsMember, staffComplianceRows]);

  const activeViewingFile = useMemo<ComplianceStaffFileRecord | null>(() => {
    if (!viewingAttachmentsRow || viewingAttachmentsRow.memberFiles.length === 0) {
      return null;
    }
    return (
      viewingAttachmentsRow.memberFiles.find(
        (f) => f.fileId === selectedAttachmentId
      ) || viewingAttachmentsRow.memberFiles[0]
    );
  }, [viewingAttachmentsRow, selectedAttachmentId]);

  const handleOpenSelfSignModal = async (member: UnifiedComplianceStaffMember) => {
    setIsOpeningSelfSign(true);
    try {
      const status = await checkStaffMemberComplianceStatus({
        id: member.uid || member.id,
        email: member.email,
        role: member.role,
      });
      setSelfSignGateStatus(status);
    } catch (err) {
      onToast?.(
        err instanceof Error
          ? err.message
          : 'تعذر تجهيز نافذة التوقيع الإلكتروني حالياً.'
      );
    } finally {
      setIsOpeningSelfSign(false);
    }
  };

  const handleAttachFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedMimes = [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
    ];
    if (!allowedMimes.includes(file.type.toLowerCase())) {
      onToast?.(
        'الأنواع المدعومة فقط: ملفات PDF أو صور PNG / JPG / WEBP.'
      );
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      onToast?.('الحد الأقصى لحجم الملف المرفق هو 8 ميجابايت.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl) {
        const commaIdx = dataUrl.indexOf(',');
        const pureBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        setAttachFileDataUrl(dataUrl);
        setAttachFileBase64(pureBase64);
        setAttachFileMime(file.type.toLowerCase());
        setAttachFileSize(file.size);
        setAttachDocNameInput(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveStaffAttachment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachingStaffMember) return;
    const cleanName = attachDocNameInput.trim();
    if (!attachFileBase64 || !cleanName || !attachFileMime) {
      onToast?.('يرجى اختيار ملف PDF أو صورة صالحة مع تسمية المستند.');
      return;
    }

    setIsSavingAttachment(true);
    try {
      const uploaded = await uploadStaffComplianceFile({
        memberKey:
          attachingStaffMember.uid ||
          attachingStaffMember.id ||
          attachingStaffMember.email,
        memberEmail: attachingStaffMember.email,
        memberName: attachingStaffMember.name,
        originalName: cleanName,
        mimeType: attachFileMime,
        fileBase64: attachFileBase64,
        dataUrl: attachFileDataUrl,
        docType: attachDocTypeInput,
        sizeBytes: attachFileSize,
        actorName,
        actorRole,
      });

      setStaffFiles((prev) => [
        uploaded,
        ...prev.filter((f) => f.fileId !== uploaded.fileId),
      ]);
      onToast?.(
        `تم رفع وربط المرفق (${cleanName}) بملف ${attachingStaffMember.name} بنجاح ✓`
      );
      setAttachingStaffMember(null);
      setAttachFileBase64('');
      setAttachFileDataUrl('');
      setAttachFileMime('');
      setAttachFileSize(0);
      setAttachDocNameInput('');
    } catch (err) {
      onToast?.(
        err instanceof Error ? err.message : 'تعذر حفظ المرفق القانوني حالياً.'
      );
    } finally {
      setIsSavingAttachment(false);
    }
  };

  const handleDeleteStaffAttachment = async (file: ComplianceStaffFileRecord) => {
    setIsDeletingAttachment(true);
    try {
      await deleteStaffComplianceFile({
        fileId: file.fileId,
        legacyConsentDocId: file.legacyConsentDocId,
        actorRole,
      });
      setStaffFiles((prev) => prev.filter((f) => f.fileId !== file.fileId));
      if (file.legacyConsentDocId) {
        setConsentLogs((prev) =>
          prev.map((l) =>
            l.id === file.legacyConsentDocId
              ? {
                  ...l,
                  attachedDocumentUrl: '',
                  attachedDocumentName: '',
                  attachedDocumentType: '',
                }
              : l
          )
        );
      }
      setConfirmDeleteAttachmentId(null);
      setSelectedAttachmentId(null);
      onToast?.(`تم حذف المرفق (${file.originalName}) بنجاح ✓`);
    } catch (err) {
      onToast?.(
        err instanceof Error ? err.message : 'تعذر حذف المرفق حالياً.'
      );
    } finally {
      setIsDeletingAttachment(false);
    }
  };

  const resolveAttachmentPreviewUrl = (file: ComplianceStaffFileRecord): string => {
    if (file.storageSource === 'legacy') {
      return file.inlineDataUrl || file.contentUrl || '';
    }
    if (file.storageSource === 'firestore' && file.inlineDataUrl) {
      return file.inlineDataUrl;
    }
    return file.contentUrl || getStaffComplianceFileContentUrl(file.fileId, false);
  };

  const handleDownloadAttachment = (file: ComplianceStaffFileRecord) => {
    const a = document.createElement('a');
    if (file.storageSource === 'legacy' || file.storageSource === 'firestore') {
      a.href = file.inlineDataUrl || file.downloadUrl || file.contentUrl || '';
    } else {
      a.href =
        file.downloadUrl || getStaffComplianceFileContentUrl(file.fileId, true);
    }
    a.download = file.originalName || 'compliance_attachment';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // ============================================================================
  // TAB 3 HANDLER: IMMUTABLE VERSION PUBLISHER
  // ============================================================================
  const handlePublishNewVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEditingDoc) return;
    if (!editChangelogAr.trim()) {
      onToast?.('يرجى كتابة ملخص التغييرات (Changelog) قبل نشر الإصدار الجديد.');
      return;
    }
    setIsPublishingVersion(true);
    try {
      const { updatedDoc } = await publishNewLegalDocumentVersion({
        currentDoc: activeEditingDoc,
        newTitleAr: editTitleAr,
        newContentAr: editContentAr,
        upgradeKind: editUpgradeKind,
        changelogAr: editChangelogAr,
        requiresReconsent:
          editUpgradeKind === 'MAJOR' ? true : editRequiresReconsent,
        actorName,
        actorRole,
      });
      onToast?.(
        `تم نشر الإصدار ${updatedDoc.currentVersion} من «${updatedDoc.titleAr}» وحفظه في الأرشيف المحصّن ✓`
      );
      setEditChangelogAr('');
      await loadComplianceWorkspace(true);
    } catch (err) {
      onToast?.(
        err instanceof Error ? err.message : 'تعذر نشر الإصدار الجديد.'
      );
    } finally {
      setIsPublishingVersion(false);
    }
  };

  // ============================================================================
  // TAB 4 DATA: GDPR COOKIE LOGS
  // ============================================================================
  const cookieStats = useMemo(() => {
    const total = cookieLogs.length;
    return {
      total,
      necessary: total,
      functional: cookieLogs.filter((c) => c.functional).length,
      analytics: cookieLogs.filter((c) => c.analytics).length,
      marketing: cookieLogs.filter((c) => c.marketing).length,
      linkedAccounts: cookieLogs.filter((c) => Boolean(c.userId || c.userEmail))
        .length,
    };
  }, [cookieLogs]);

  const filteredCookies = useMemo(() => {
    const q = cookieSearch.trim().toLowerCase();
    return cookieLogs.filter((c) => {
      if (cookieChoiceFilter !== 'ALL' && c.choiceMode !== cookieChoiceFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        c.visitorId,
        c.userId || '',
        c.userEmail || '',
        c.userFullName || '',
        c.ipAddress || '',
        c.ipCountry || '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [cookieLogs, cookieSearch, cookieChoiceFilter]);

  if (!isAuthorized) {
    return (
      <div className="rounded-3xl bg-[#FCF9F4] border border-[#E5D9C8] p-10 text-center space-y-3">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F4EAE1] border border-[#DFCBB8] text-[#2C221E] flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-extrabold font-display text-[#2C221E]">
          لوحة إدارة الإمتثال والشئون القانونية محصورة بالصلاحيات العليا
        </h2>
        <p className="text-xs text-[#6B5744] max-w-md mx-auto leading-relaxed">
          الوصول إلى عقود المنصة وسجلات التدقيق الجنائي محصور حصراً بالمايسترو، المدير العام، ومدير الشئون القانونية.
        </p>
      </div>
    );
  }

  const staffDocs = legalDocs.filter((d) => d.audience === 'STAFF');
  const clientDocs = legalDocs.filter((d) => d.audience === 'CLIENT');
  const activeDocVersionsHistory = legalVersions.filter(
    (v) => v.docCode === activeEditingDoc?.docCode
  );

  // Live Firestore telemetry signals for LEGAL_COMPLIANCE auto-checklist
  const legalFirestoreSignals = useMemo(() => {
    const unsignedStaffCount = staffComplianceRows.filter(
      (r) => !r.isExempt && r.complianceStatus !== 'COMPLIANT'
    ).length;
    const activeContractsCount = legalDocs.length;
    const hashedContractsCount = legalDocs.filter(
      (d) => Boolean(d.currentHash && d.currentHash.trim())
    ).length;
    const unhashedContractsCount = Math.max(
      0,
      activeContractsCount - hashedContractsCount
    );
    const outdatedClientsCount = groupedClients.filter(
      (c) => c.hasOutdatedVersion
    ).length;
    const archivedFilesCount = staffFiles.length;
    return {
      unsigned_staff_count: unsignedStaffCount,
      unsigned_staff: unsignedStaffCount,
      staff_missing_nda: unsignedStaffCount,
      active_contracts_count: activeContractsCount,
      hashed_contracts_count: hashedContractsCount,
      unhashed_contracts_count: unhashedContractsCount,
      outdated_client_consents: outdatedClientsCount,
      outdated_clients: outdatedClientsCount,
      staff_files_count: archivedFilesCount,
      verified_contract_files: archivedFilesCount,
    };
  }, [staffComplianceRows, legalDocs, groupedClients, staffFiles]);

  return (
    <div dir="rtl" className="space-y-5">
      {/* =====================================================================
          CLEAN HEADER: TITLE ONLY + 4 INTEGRATED TABS (ZERO SUBTITLE / ZERO REFRESH BUTTON)
         ===================================================================== */}
      <div className="rounded-3xl bg-[#FCF9F4] border border-[#E2D4C0] shadow-xs px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        {/* Right: Main Title Only */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#F4EAE1] border border-[#DFCBB8] text-[#2C221E] flex items-center justify-center shrink-0">
            <Scale className="w-5 h-5" />
          </div>
          <h2 className="text-base sm:text-lg font-extrabold font-display text-[#2C221E] truncate">
            إدارة الإمتثال والشئون القانونية
          </h2>
        </div>

        {/* Left/Center: 4 Integrated Tabs (Active = Terracotta #C26D4A, Zero Count Badges) */}
        <div
          role="tablist"
          aria-label="أقسام لوحة إدارة الإمتثال"
          className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#F3ECE1] border border-[#E2D4C0]"
        >
          {(
            [
              { id: 'clients_audit', label: 'امتثال العملاء' },
              { id: 'staff_nda', label: 'عقود وسرية الفريق والباحثين' },
              { id: 'contracts_versioning', label: 'إدارة العقود والإصدارات' },
              { id: 'cookies_gdpr', label: 'سجل الكوكيز والزوار' },
            ] as Array<{ id: ComplianceSubTab; label: string }>
          ).map((tab) => {
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#C26D4A] text-[#FAF6EE] shadow-sm'
                    : 'text-[#5C4736] hover:text-[#2C221E] hover:bg-white/60'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Zero-Trust Auto-Telemetry Mission Strip (System-Locked Read-Only) */}
      <AutoTelemetryMissionStrip
        roleProfileKey="LEGAL_COMPLIANCE"
        memberId={actorUserId || actorEmail}
        memberEmail={actorEmail}
        memberName={actorName}
        firestoreSignals={legalFirestoreSignals}
        refreshKey={`${legalDocs.length}_${staffFiles.length}_${consentLogs.length}`}
      />

      {/* =====================================================================
          LOADING SKELETON
         ===================================================================== */}
      {isLoading ? (
        <div className="rounded-3xl bg-[#FCF9F4] border border-[#E2D4C0] p-12 text-center space-y-3">
          <Loader2 className="w-6 h-6 text-[#C26D4A] animate-spin mx-auto" />
          <p className="text-xs font-bold text-[#6B5744]">
            جاري تحميل العقود المعتمدة وسجلات التدقيق الجنائي...
          </p>
        </div>
      ) : (
        <>
          {/* =================================================================
              TAB 1: CLIENT AUDIT TRAIL (`امتثال العملاء`)
             ================================================================= */}
          {activeSubTab === 'clients_audit' && (
            <div className="space-y-4">
              {/* Clean Search & Logical Filters Strip (No Summary Counter Row) */}
              <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] p-4 space-y-2.5">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                  <div className="lg:col-span-5 relative">
                    <Search className="w-4 h-4 text-[#8C735B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="بحث فوري بالاسم، البريد، الهاتف، User ID، Consent ID، عنوان IP، أو مرجع Stripe..."
                      className="w-full h-10 pr-10 pl-3 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#2C221E] placeholder:text-[#8C735B] focus:outline-none focus:border-[#C26D4A]"
                    />
                  </div>

                  <div className="lg:col-span-3">
                    <select
                      aria-label="تصفية بنوع العقد"
                      value={clientDocFilter}
                      onChange={(e) => setClientDocFilter(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFD1BE] text-xs font-bold text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                    >
                      <option value="ALL">جميع عقود العملاء</option>
                      {clientDocs.map((d) => (
                        <option key={d.docCode} value={d.docCode}>
                          {d.titleAr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-2">
                    <select
                      aria-label="تصفية بحالة الإصدار"
                      value={clientVersionFilter}
                      onChange={(e) =>
                        setClientVersionFilter(
                          e.target.value as
                            | 'ALL'
                            | 'LATEST'
                            | 'OUTDATED'
                            | 'UNSIGNED'
                        )
                      }
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFD1BE] text-xs font-bold text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                    >
                      <option value="ALL">كل الحالات</option>
                      <option value="LATEST">أحدث إصدار فقط</option>
                      <option value="OUTDATED">إصدار قديم</option>
                      <option value="UNSIGNED">لم يوثّق بعد</option>
                    </select>
                  </div>

                  <div className="lg:col-span-2 flex items-center gap-1.5">
                    <input
                      type="date"
                      aria-label="من تاريخ"
                      value={clientDateFrom}
                      onChange={(e) => setClientDateFrom(e.target.value)}
                      className="w-1/2 h-10 px-2 rounded-xl bg-white border border-[#DFD1BE] text-[11px] text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                    />
                    <input
                      type="date"
                      aria-label="إلى تاريخ"
                      value={clientDateTo}
                      onChange={(e) => setClientDateTo(e.target.value)}
                      className="w-1/2 h-10 px-2 rounded-xl bg-white border border-[#DFD1BE] text-[11px] text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                    />
                  </div>
                </div>

                {(clientSearch ||
                  clientDocFilter !== 'ALL' ||
                  clientVersionFilter !== 'ALL' ||
                  clientDateFrom ||
                  clientDateTo) && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setClientSearch('');
                        setClientDocFilter('ALL');
                        setClientVersionFilter('ALL');
                        setClientDateFrom('');
                        setClientDateTo('');
                      }}
                      className="text-[11px] font-bold text-[#C26D4A] hover:underline cursor-pointer"
                    >
                      مسح الفلاتر
                    </button>
                  </div>
                )}
              </div>

              {/* Client Forensic Audit Table (All Registered Customers Included) */}
              <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] overflow-hidden">
                {filteredClients.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <ShieldCheck className="w-8 h-8 text-[#B59E86] mx-auto" />
                    <p className="text-sm font-bold text-[#2C221E]">
                      لا توجد سجلات عملاء مطابقة للبحث الحالي
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] text-right border-collapse">
                      <thead>
                        <tr className="bg-[#F5EFE6] border-b border-[#E2D4C0] text-[11px] font-extrabold text-[#5C4736]">
                          <th className="py-3 px-4">العميل والمعرّف</th>
                          <th className="py-3 px-4">العقود الموقّعة</th>
                          <th className="py-3 px-4">حالة الإصدار</th>
                          <th className="py-3 px-4">آخر توثيق (UTC)</th>
                          <th className="py-3 px-4">الكوكيز</th>
                          <th className="py-3 px-4">الملف الجنائي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE7DA] text-xs">
                        {filteredClients.map((client) => {
                          const ts = client.latestSignedAtUtc
                            ? formatUtcAndLocal(client.latestSignedAtUtc)
                            : null;
                          const distinctCodes = Array.from(
                            new Set(client.consents.map((c) => c.docCode))
                          );
                          return (
                            <tr
                              key={client.key}
                              className="hover:bg-[#FAF6EE] transition-colors"
                            >
                              <td className="py-3.5 px-4">
                                <div className="font-extrabold text-[#2C221E]">
                                  {client.fullName}
                                </div>
                                {client.email && (
                                  <div
                                    className="text-[11px] text-[#6B5744] font-mono"
                                    dir="ltr"
                                  >
                                    {client.email}
                                  </div>
                                )}
                                <div
                                  className="text-[10px] text-[#8C735B] font-mono"
                                  dir="ltr"
                                >
                                  UID: {client.userId}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                {client.isUnsigned ? (
                                  <div>
                                    <div className="font-bold text-[#7A6653]">
                                      لم يوثّق بعد
                                    </div>
                                    <div className="text-[11px] text-[#9A8470]">
                                      بانتظار الموافقة على العقود الجديدة
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <div className="font-bold text-[#2C221E] tabular-nums">
                                      {client.consents.length} توثيق ·{' '}
                                      {distinctCodes.length} عقد
                                    </div>
                                    <div className="text-[11px] text-[#6B5744] truncate max-w-[260px]">
                                      {distinctCodes.join(' · ')}
                                    </div>
                                  </>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                {client.isUnsigned ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#7A6653]">
                                    <Clock className="w-3.5 h-3.5 text-[#C26D4A]" />
                                    <span>لم يوثّق بعد</span>
                                  </span>
                                ) : client.hasOutdatedVersion ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#C26D4A]">
                                    <Clock className="w-3.5 h-3.5 text-[#C26D4A]" />
                                    <span>إصدار قديم</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#2C221E]">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#C26D4A]" />
                                    <span>أحدث إصدار</span>
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 tabular-nums">
                                {ts ? (
                                  <>
                                    <div className="text-[11px] font-bold text-[#2C221E]">
                                      {ts.local}
                                    </div>
                                    <div
                                      className="text-[10px] font-mono text-[#7A6653]"
                                      dir="ltr"
                                    >
                                      {ts.utc}
                                    </div>
                                  </>
                                ) : (
                                  <span className="text-[11px] text-[#8C735B]">
                                    —
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-[11px] text-[#5C4736]">
                                {client.linkedCookie
                                  ? client.linkedCookie.choiceMode ===
                                    'ACCEPT_ALL'
                                    ? 'قبول الكل'
                                    : client.linkedCookie.choiceMode ===
                                      'NECESSARY_ONLY'
                                    ? 'الضرورية فقط'
                                    : 'مخصص'
                                  : 'غير مرتبط بعد'}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedClientKey(client.key)
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#2C221E] hover:bg-[#3E2B1C] text-[#FAF6EE] text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>الملف الجنائي</span>
                                  </button>
                                  {!client.isUnsigned && (
                                    <button
                                      type="button"
                                      title="تصدير ملف الإثبات القانوني (PDF / طباعة)"
                                      onClick={() =>
                                        printForensicLegalDossier({
                                          subjectKind: 'CLIENT',
                                          subjectName: client.fullName,
                                          subjectEmail: client.email,
                                          subjectUserId: client.userId,
                                          subjectPhone: client.phone,
                                          consents: client.consents,
                                          versionsMap,
                                          docsMap,
                                          cookieConsent: client.linkedCookie,
                                          exportedByName: actorName,
                                        })
                                      }
                                      className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#DFD1BE] text-[#4A3728] transition cursor-pointer"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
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

          {/* =================================================================
              TAB 2: STAFF & RESEARCHERS NDA & SERVICE CONTRACTS
             ================================================================= */}
          {activeSubTab === 'staff_nda' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[260px]">
                  <Search className="w-4 h-4 text-[#8C735B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={staffSearch}
                    onChange={(e) => setStaffSearch(e.target.value)}
                    placeholder="ابحث باسم الباحث أو الموظف، البريد، الدور الوظيفي، الاسم الموقّع، أو الهوية..."
                    className="w-full h-10 pr-10 pl-3 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#2C221E] placeholder:text-[#8C735B] focus:outline-none focus:border-[#C26D4A]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: 'الكل' },
                      { id: 'COMPLIANT', label: 'مكتمل التوقيع' },
                      { id: 'PENDING', label: 'بانتظار التوقيع' },
                      { id: 'NEEDS_RENEWAL', label: 'مطلوب تجديد إصدار' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStaffStatusFilter(st.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                        staffStatusFilter === st.id
                          ? 'bg-[#2C221E] text-[#FAF6EE]'
                          : 'bg-[#FAF6EE] text-[#5C4736] border border-[#DFD1BE] hover:bg-[#EFE6D8]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Staff NDA Compliance Table — All Team Members Without Exclusion */}
              <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[920px] text-right border-collapse">
                    <thead>
                      <tr className="bg-[#F5EFE6] border-b border-[#E2D4C0] text-[11px] font-extrabold text-[#5C4736]">
                        <th className="py-3 px-4">العضو / الباحث والدور</th>
                        <th className="py-3 px-4">حالة الامتثال</th>
                        <th className="py-3 px-4">عقد تقديم الخدمة</th>
                        <th className="py-3 px-4">اتفاقية السرية (NDA)</th>
                        <th className="py-3 px-4">التوقيع الإلكتروني والمرجع</th>
                        <th className="py-3 px-4">المرفقات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE7DA] text-xs">
                      {filteredStaffRows.map((row) => {
                        const sigTs = row.latestSig
                          ? formatUtcAndLocal(row.latestSig.signedAtUtc)
                          : null;
                        return (
                          <tr
                            key={row.member.id || row.member.email}
                            className="hover:bg-[#FAF6EE] transition-colors"
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-[#2C221E]">
                                  {row.member.name}
                                </span>
                                {row.member.status === 'موقوف' && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#EFE6D8] text-[#7A6653] text-[10px] font-bold">
                                    موقوف
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-bold text-[#C26D4A]">
                                {row.member.role}
                              </div>
                              <div
                                className="text-[10px] font-mono text-[#7A6653]"
                                dir="ltr"
                              >
                                {row.member.email}
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex flex-col items-start gap-1.5">
                                {row.isExempt ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#2C221E]">
                                    <ShieldCheck className="w-3.5 h-3.5 text-[#C26D4A]" />
                                    <span>معفى (المدير العام)</span>
                                  </span>
                                ) : row.complianceStatus === 'COMPLIANT' ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#2C221E]">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#C26D4A]" />
                                    <span>مكتمل التوقيع</span>
                                  </span>
                                ) : row.complianceStatus === 'NEEDS_RENEWAL' ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#C26D4A]">
                                    <History className="w-3.5 h-3.5 text-[#C26D4A]" />
                                    <span>مطلوب تجديد إصدار</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#7A6653]">
                                    <Clock className="w-3.5 h-3.5 text-[#C26D4A]" />
                                    <span>بانتظار التوقيع</span>
                                  </span>
                                )}

                                {!row.isExempt &&
                                  row.isCurrentActor &&
                                  row.complianceStatus !== 'COMPLIANT' && (
                                    <button
                                      type="button"
                                      disabled={isOpeningSelfSign}
                                      onClick={() =>
                                        void handleOpenSelfSignModal(row.member)
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C26D4A] hover:bg-[#AD5D3D] text-[#FAF6EE] text-[10.5px] font-extrabold transition cursor-pointer disabled:opacity-60"
                                    >
                                      <PenLine className="w-3 h-3" />
                                      <span>توقيع الآن</span>
                                    </button>
                                  )}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 tabular-nums">
                              {row.serviceSig ? (
                                <div>
                                  <div className="font-bold text-[#2C221E]">
                                    موقّع · {row.serviceSig.docVersion}
                                  </div>
                                  <div
                                    className="text-[10px] font-mono text-[#7A6653]"
                                    dir="ltr"
                                  >
                                    {shortHash(row.serviceSig.docHash)}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[11px] text-[#8C735B]">
                                  {row.isExempt
                                    ? 'معفى (المدير العام)'
                                    : 'غير موقّع'}
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 tabular-nums">
                              {row.ndaSig ? (
                                <div>
                                  <div className="font-bold text-[#2C221E]">
                                    موقّع · {row.ndaSig.docVersion}
                                  </div>
                                  <div
                                    className="text-[10px] font-mono text-[#7A6653]"
                                    dir="ltr"
                                  >
                                    {shortHash(row.ndaSig.docHash)}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[11px] text-[#8C735B]">
                                  {row.isExempt
                                    ? 'معفى (المدير العام)'
                                    : 'غير موقّع'}
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4">
                              {row.latestSig ? (
                                <div className="space-y-0.5">
                                  <div className="font-extrabold text-[#2C221E]">
                                    {row.latestSig.typedLegalSignature ||
                                      row.latestSig.userFullName}
                                  </div>
                                  {row.latestSig.nationalOrEmployeeId && (
                                    <div
                                      className="text-[10px] font-mono text-[#6B5744]"
                                      dir="ltr"
                                    >
                                      ID: {row.latestSig.nationalOrEmployeeId}
                                    </div>
                                  )}
                                  <div className="text-[10px] text-[#7A6653] tabular-nums">
                                    {sigTs?.local} · IP: {row.latestSig.ipAddress}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[11px] text-[#8C735B]">
                                  {row.isExempt
                                    ? 'معفى (المدير العام)'
                                    : 'لم يُسجل توقيع بعد'}
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAttachingStaffMember(row.member);
                                    setAttachFileBase64('');
                                    setAttachFileDataUrl('');
                                    setAttachFileMime('');
                                    setAttachFileSize(0);
                                    setAttachDocNameInput('');
                                    setAttachDocTypeInput(
                                      'نسخة عقد ورقية موقعة (PDF)'
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#DFD1BE] text-[#4A3728] text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                                >
                                  <Plus className="w-3.5 h-3.5 text-[#C26D4A]" />
                                  <span>إرفاق عقد / هوية</span>
                                </button>

                                {row.memberFiles.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setViewingAttachmentsMember(row.member);
                                      setSelectedAttachmentId(
                                        row.memberFiles[0]?.fileId || null
                                      );
                                      setConfirmDeleteAttachmentId(null);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3D] text-[#FAF6EE] text-[11px] font-extrabold transition cursor-pointer whitespace-nowrap tabular-nums"
                                  >
                                    <Paperclip className="w-3.5 h-3.5" />
                                    <span>
                                      استعراض المرفقات ({row.memberFiles.length})
                                    </span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 3: CONTRACTS & IMMUTABLE VERSIONING (`إدارة العقود والإصدارات`)
             ================================================================= */}
          {activeSubTab === 'contracts_versioning' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Right Column: Categorized List of the 9 Official Contracts */}
              <div className="lg:col-span-4 space-y-4">
                {/* Category 1: Staff & Researchers */}
                <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] p-4 space-y-2.5">
                  <div className="flex items-center gap-2 pb-2 border-b border-[#EFE7DA]">
                    <UserCheck className="w-4 h-4 text-[#C26D4A]" />
                    <h3 className="text-xs font-extrabold font-display text-[#2C221E]">
                      عقود الفريق والباحثين (إلزامية)
                    </h3>
                  </div>
                  <div className="space-y-1.5">
                    {staffDocs.map((docItem) => {
                      const active = activeEditingDoc?.docCode === docItem.docCode;
                      return (
                        <button
                          key={docItem.docCode}
                          type="button"
                          onClick={() => setSelectedDocCode(docItem.docCode)}
                          className={`w-full text-right p-3 rounded-xl border transition cursor-pointer ${
                            active
                              ? 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E]'
                              : 'bg-white hover:bg-[#FAF6EE] text-[#2C221E] border-[#E5D9C8]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                              className={`text-[10px] font-mono font-bold ${
                                active ? 'text-[#E7B69B]' : 'text-[#8C735B]'
                              }`}
                              dir="ltr"
                            >
                              {docItem.docCode}
                            </span>
                            <span
                              className={`text-[10px] font-mono font-extrabold ${
                                active ? 'text-[#FAF6EE]' : 'text-[#C26D4A]'
                              }`}
                            >
                              {docItem.currentVersion}
                            </span>
                          </div>
                          <div className="text-xs font-extrabold leading-snug">
                            {docItem.titleAr}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Category 2: Clients & Public Visitors */}
                <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] p-4 space-y-2.5">
                  <div className="flex items-center gap-2 pb-2 border-b border-[#EFE7DA]">
                    <Users className="w-4 h-4 text-[#C26D4A]" />
                    <h3 className="text-xs font-extrabold font-display text-[#2C221E]">
                      عقود العملاء والزوار
                    </h3>
                  </div>
                  <div className="space-y-1.5">
                    {clientDocs.map((docItem) => {
                      const active = activeEditingDoc?.docCode === docItem.docCode;
                      return (
                        <button
                          key={docItem.docCode}
                          type="button"
                          onClick={() => setSelectedDocCode(docItem.docCode)}
                          className={`w-full text-right p-3 rounded-xl border transition cursor-pointer ${
                            active
                              ? 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E]'
                              : 'bg-white hover:bg-[#FAF6EE] text-[#2C221E] border-[#E5D9C8]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                              className={`text-[10px] font-mono font-bold ${
                                active ? 'text-[#E7B69B]' : 'text-[#8C735B]'
                              }`}
                              dir="ltr"
                            >
                              {docItem.docCode}
                            </span>
                            <span
                              className={`text-[10px] font-mono font-extrabold ${
                                active ? 'text-[#FAF6EE]' : 'text-[#C26D4A]'
                              }`}
                            >
                              {docItem.currentVersion}
                            </span>
                          </div>
                          <div className="text-xs font-extrabold leading-snug">
                            {docItem.titleAr}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Left Column: Immutable Version Publisher & Historical Archive */}
              <div className="lg:col-span-8 space-y-5">
                {activeEditingDoc && (
                  <form
                    onSubmit={handlePublishNewVersion}
                    className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#EFE7DA]">
                      <div>
                        <div className="flex items-center gap-2 text-[11px] font-mono text-[#7A6653]">
                          <span dir="ltr">{activeEditingDoc.docCode}</span>
                          <span>·</span>
                          <span>
                            الإصدار الساري:{' '}
                            <strong className="text-[#2C221E]">
                              {activeEditingDoc.currentVersion}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            الإصدار القادم:{' '}
                            <strong className="text-[#C26D4A]">
                              {computeNextVersionString(
                                activeEditingDoc.currentVersion,
                                editUpgradeKind
                              )}
                            </strong>
                          </span>
                        </div>
                        <h3 className="text-sm sm:text-base font-extrabold font-display text-[#2C221E] mt-1">
                          محرر الإصدارات غير القابل للتلاعب (Immutable Version Publisher)
                        </h3>
                      </div>

                      <div className="text-left text-[10px] font-mono text-[#6B5744] bg-[#FAF6EE] border border-[#DFD1BE] rounded-xl px-3 py-1.5">
                        <div>SHA-256 الحي للنص:</div>
                        <div dir="ltr" className="text-[#2C221E] font-bold">
                          {shortHash(livePreviewHash)}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#2C221E] mb-1.5">
                        عنوان الوثيقة القانونية
                      </label>
                      <input
                        type="text"
                        required
                        value={editTitleAr}
                        onChange={(e) => setEditTitleAr(e.target.value)}
                        className="w-full h-10 px-3.5 rounded-xl bg-white border border-[#DFD1BE] text-xs font-bold text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#2C221E] mb-1.5">
                        النص القانوني الكامل للإصدار الجديد
                      </label>
                      <textarea
                        rows={11}
                        required
                        value={editContentAr}
                        onChange={(e) => setEditContentAr(e.target.value)}
                        className="w-full p-3.5 rounded-xl bg-white border border-[#DFD1BE] text-xs leading-relaxed text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-[#2C221E]">
                          نوع الترقية القانونية
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditUpgradeKind('MINOR');
                            }}
                            className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                              editUpgradeKind === 'MINOR'
                                ? 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E]'
                                : 'bg-white text-[#5C4736] border-[#DFD1BE] hover:bg-[#FAF6EE]'
                            }`}
                          >
                            فرعية (Minor{' '}
                            {computeNextVersionString(
                              activeEditingDoc.currentVersion,
                              'MINOR'
                            )}
                            )
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditUpgradeKind('MAJOR');
                              setEditRequiresReconsent(true);
                            }}
                            className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                              editUpgradeKind === 'MAJOR'
                                ? 'bg-[#C26D4A] text-[#FAF6EE] border-[#C26D4A]'
                                : 'bg-white text-[#5C4736] border-[#DFD1BE] hover:bg-[#FAF6EE]'
                            }`}
                          >
                            جوهرية إلزامية (Major{' '}
                            {computeNextVersionString(
                              activeEditingDoc.currentVersion,
                              'MAJOR'
                            )}
                            )
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-[#2C221E]">
                          ملخص التغييرات (Changelog)
                        </label>
                        <input
                          type="text"
                          required
                          value={editChangelogAr}
                          onChange={(e) => setEditChangelogAr(e.target.value)}
                          placeholder="مثال: تشديد بند حماية أصول شجرة آدم وتمديد مدة السرية..."
                          className="w-full h-10 px-3.5 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#2C221E] placeholder:text-[#8C735B] focus:outline-none focus:border-[#C26D4A]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFE7DA]">
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-[#4A3728] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={
                            editUpgradeKind === 'MAJOR'
                              ? true
                              : editRequiresReconsent
                          }
                          disabled={editUpgradeKind === 'MAJOR'}
                          onChange={(e) =>
                            setEditRequiresReconsent(e.target.checked)
                          }
                          className="w-4 h-4 accent-[#C26D4A]"
                        />
                        <span>
                          تفعيل إعادة الموافقة الإلزامية (requires_reconsent) على هذا الإصدار
                        </span>
                      </label>

                      <button
                        type="submit"
                        disabled={isPublishingVersion}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3D] text-[#FAF6EE] text-xs font-extrabold transition cursor-pointer disabled:opacity-50"
                      >
                        <FileCheck2 className="w-4 h-4" />
                        <span>
                          {isPublishingVersion
                            ? 'جاري التشفير والنشر...'
                            : `اعتماد ونشر الإصدار ${computeNextVersionString(
                                activeEditingDoc.currentVersion,
                                editUpgradeKind
                              )}`}
                        </span>
                      </button>
                    </div>
                  </form>
                )}

                {/* Sealed Historical Versions Archive */}
                <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFE7DA]">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-[#C26D4A]" />
                      <h4 className="text-xs sm:text-sm font-extrabold font-display text-[#2C221E]">
                        الأرشيف التاريخي المغلق للإصدارات (غير قابل للحذف أو التعديل)
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold text-[#7A6653] tabular-nums">
                      {activeDocVersionsHistory.length} إصدار محفوظ
                    </span>
                  </div>

                  <div className="space-y-2">
                    {activeDocVersionsHistory.map((ver) => {
                      const ts = formatUtcAndLocal(ver.publishedAtUtc);
                      return (
                        <div
                          key={ver.id}
                          className="rounded-xl bg-white border border-[#E5D9C8] p-3.5 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-extrabold text-[#2C221E]">
                                {ver.version}
                              </span>
                              <span className="text-[#8C735B]">·</span>
                              <span className="text-[11px] font-bold text-[#C26D4A]">
                                {ver.upgradeKind === 'INITIAL'
                                  ? 'إصدار تأسيسي'
                                  : ver.upgradeKind === 'MAJOR'
                                  ? 'ترقية جوهرية إلزامية'
                                  : 'ترقية فرعية'}
                              </span>
                              {ver.isCurrent && (
                                <>
                                  <span className="text-[#8C735B]">·</span>
                                  <span className="text-[11px] font-extrabold text-[#2C221E]">
                                    الساري حالياً
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="text-[11px] text-[#5C4736]">
                              {ver.changelogAr || 'نسخة أرشيفية معتمدة'}
                            </p>
                            <div className="text-[10px] font-mono text-[#7A6653] flex flex-wrap items-center gap-2">
                              <span>بواسطة: {ver.publishedByName}</span>
                              <span>·</span>
                              <span dir="ltr">{ts.utc}</span>
                              <span>·</span>
                              <span dir="ltr">SHA-256: {shortHash(ver.docHash)}</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setVerbatimModalData({
                                titleAr: ver.titleAr,
                                docCode: ver.docCode,
                                version: ver.version,
                                docHash: ver.docHash,
                                publishedAtUtc: ver.publishedAtUtc,
                                contentAr: ver.contentAr,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#DFD1BE] text-[#4A3728] text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة النص الحرفي</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 4: GDPR COOKIE LOG (`سجل الكوكيز والزوار`)
              Order: 1) Search & Filter, 2) Logs Table, 3) 4-Category Summary BELOW Table
             ================================================================= */}
          {activeSubTab === 'cookies_gdpr' && (
            <div className="space-y-4">
              {/* 1. Search & Mode Filter FIRST */}
              <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[260px]">
                  <Search className="w-4 h-4 text-[#8C735B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={cookieSearch}
                    onChange={(e) => setCookieSearch(e.target.value)}
                    placeholder="بحث بمعرّف الزائر (Visitor ID)، بريد العميل المرتبط، أو عنوان IP..."
                    className="w-full h-10 pr-10 pl-3 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#2C221E] placeholder:text-[#8C735B] focus:outline-none focus:border-[#C26D4A]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: 'الكل' },
                      { id: 'ACCEPT_ALL', label: 'قبول الكل' },
                      { id: 'NECESSARY_ONLY', label: 'الضرورية فقط' },
                      { id: 'CUSTOM', label: 'تخصيص' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setCookieChoiceFilter(mode.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                        cookieChoiceFilter === mode.id
                          ? 'bg-[#C26D4A] text-[#FAF6EE]'
                          : 'bg-[#FAF6EE] text-[#5C4736] border border-[#DFD1BE] hover:bg-[#EFE6D8]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Cookie Consent Logs Table IMMEDIATELY BELOW Search */}
              <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] overflow-hidden">
                {filteredCookies.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <Cookie className="w-8 h-8 text-[#B59E86] mx-auto" />
                    <p className="text-sm font-bold text-[#2C221E]">
                      لا توجد سجلات موافقة كوكيز مطابقة حالياً
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] text-right border-collapse">
                      <thead>
                        <tr className="bg-[#F5EFE6] border-b border-[#E2D4C0] text-[11px] font-extrabold text-[#5C4736]">
                          <th className="py-3 px-4">معرّف الزائر / العميل</th>
                          <th className="py-3 px-4">الاختيار</th>
                          <th className="py-3 px-4">الضرورية · الوظيفية · التحليلية · التسويقية</th>
                          <th className="py-3 px-4">الإصدار و IP</th>
                          <th className="py-3 px-4">التوقيت (UTC)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE7DA] text-xs">
                        {filteredCookies.map((ck) => {
                          const ts = formatUtcAndLocal(ck.updatedAtUtc);
                          return (
                            <tr
                              key={ck.id}
                              className="hover:bg-[#FAF6EE] transition-colors"
                            >
                              <td className="py-3 px-4">
                                <div
                                  className="font-mono text-[11px] font-bold text-[#2C221E]"
                                  dir="ltr"
                                >
                                  {ck.visitorId}
                                </div>
                                {ck.userEmail ? (
                                  <div className="text-[11px] text-[#C26D4A] font-bold">
                                    {ck.userFullName || 'عميل مسجل'} ·{' '}
                                    <span dir="ltr" className="font-mono">
                                      {ck.userEmail}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="text-[10.5px] text-[#8C735B]">
                                    زائر غير مسجل الدخول بعد
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-4 font-bold text-[#2C221E]">
                                {ck.choiceMode === 'ACCEPT_ALL'
                                  ? 'قبول الكل'
                                  : ck.choiceMode === 'NECESSARY_ONLY'
                                  ? 'الضرورية فقط'
                                  : 'تخصيص'}
                              </td>
                              <td className="py-3 px-4 text-[11px] text-[#5C4736]">
                                <span>ضرورية: نعم</span>
                                <span className="mx-1.5 text-[#CBBBA6]">·</span>
                                <span>
                                  وظيفية: {ck.functional ? 'نعم' : 'لا'}
                                </span>
                                <span className="mx-1.5 text-[#CBBBA6]">·</span>
                                <span>
                                  تحليلية: {ck.analytics ? 'نعم' : 'لا'}
                                </span>
                                <span className="mx-1.5 text-[#CBBBA6]">·</span>
                                <span>
                                  تسويقية: {ck.marketing ? 'نعم' : 'لا'}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-mono text-[11px] text-[#6B5744]">
                                <div>{ck.policyVersion}</div>
                                <div dir="ltr" className="text-[10px]">
                                  {ck.ipAddress || '—'}
                                  {ck.ipCountry ? ` (${ck.ipCountry})` : ''}
                                </div>
                              </td>
                              <td
                                className="py-3 px-4 font-mono text-[10.5px] text-[#6B5744] tabular-nums"
                                dir="ltr"
                              >
                                {ts.utc}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* 3. 4-Category Summary Row MOVED BELOW the Logs Table */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  {
                    label: 'الضرورية (Strictly Necessary)',
                    count: cookieStats.necessary,
                    sub: 'مفعّلة دائماً لضمان أمن الجلسات',
                  },
                  {
                    label: 'الوظيفية (Functional)',
                    count: cookieStats.functional,
                    sub: 'حفظ تفضيلات التصفح واللغة',
                  },
                  {
                    label: 'التحليلية (Analytics)',
                    count: cookieStats.analytics,
                    sub: 'تحسين أداء وسرعة المنصة',
                  },
                  {
                    label: 'التسويقية (Marketing)',
                    count: cookieStats.marketing,
                    sub: `حسابات عملاء مرتبطة: ${cookieStats.linkedAccounts}`,
                  },
                ].map((stat, i) => (
                  <div
                    key={i}
                    className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] p-4 space-y-1"
                  >
                    <div className="text-[11px] font-bold text-[#6B5744]">
                      {stat.label}
                    </div>
                    <div className="text-xl font-extrabold font-mono text-[#2C221E] tabular-nums">
                      {stat.count.toLocaleString('ar-EG')}
                    </div>
                    <div className="text-[10.5px] text-[#7A6653]">
                      {stat.sub}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          DRAWER / MODAL 1: CLIENT FORENSIC LEGAL DOSSIER
         ===================================================================== */}
      {selectedClientDossier && (
        <div
          className="fixed inset-0 z-[110] bg-[#2C221E]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedClientKey(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[90vh] bg-[#FCF9F4] rounded-3xl border border-[#DFD1BE] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Dossier Header */}
            <div className="px-6 py-4 bg-[#F5EFE6] border-b border-[#E2D4C0] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold font-display text-[#2C221E]">
                  الملف القانوني الجنائي للعميل — {selectedClientDossier.fullName}
                </h3>
                <div className="text-[11px] text-[#6B5744] flex flex-wrap items-center gap-2 mt-0.5">
                  <span dir="ltr" className="font-mono">
                    {selectedClientDossier.email}
                  </span>
                  <span>·</span>
                  <span dir="ltr" className="font-mono">
                    UID: {selectedClientDossier.userId}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    printForensicLegalDossier({
                      subjectKind: 'CLIENT',
                      subjectName: selectedClientDossier.fullName,
                      subjectEmail: selectedClientDossier.email,
                      subjectUserId: selectedClientDossier.userId,
                      subjectPhone: selectedClientDossier.phone,
                      consents: selectedClientDossier.consents,
                      versionsMap,
                      docsMap,
                      cookieConsent: selectedClientDossier.linkedCookie,
                      exportedByName: actorName,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3D] text-[#FAF6EE] text-xs font-extrabold transition cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>تصدير ملف الإثبات القانوني للعميل</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportLegalEvidenceJsonBundle({
                      subjectKind: 'CLIENT',
                      subjectName: selectedClientDossier.fullName,
                      subjectEmail: selectedClientDossier.email,
                      subjectUserId: selectedClientDossier.userId,
                      consents: selectedClientDossier.consents,
                      versionsMap,
                      docsMap,
                      cookieConsent: selectedClientDossier.linkedCookie,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2C221E] hover:bg-[#3E2B1C] text-[#FAF6EE] text-xs font-bold transition cursor-pointer whitespace-nowrap"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>حزمة JSON</span>
                </button>
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={() => setSelectedClientKey(null)}
                  className="w-9 h-9 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#DFD1BE] text-[#4A3728] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Forensic Consent Timeline */}
            <div className="p-6 overflow-y-auto space-y-4">
              {selectedClientDossier.consents.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#E5D9C8] p-8 text-center space-y-2">
                  <Clock className="w-7 h-7 text-[#C26D4A] mx-auto" />
                  <p className="text-sm font-extrabold text-[#2C221E]">
                    لم يوثّق هذا العميل أي عقد ضمن منظومة الامتثال الجديدة بعد
                  </p>
                  <p className="text-xs text-[#6B5744]">
                    سيظهر سجل التوثيق الجنائي الكامل هنا تلقائياً فور موافقة العميل عند التسجيل، الدفع، أو تكليف البحث.
                  </p>
                </div>
              ) : (
                selectedClientDossier.consents.map((log) => {
                  const ts = formatUtcAndLocal(log.signedAtUtc);
                  return (
                    <div
                      key={log.id}
                      className="rounded-2xl bg-white border border-[#E5D9C8] border-r-4 border-r-[#C26D4A] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-mono text-[#7A6653]">
                            {log.docCode} · {log.capturePointLabelAr || CAPTURE_POINT_LABELS_AR[log.capturePoint] || log.capturePoint}
                          </div>
                          <h4 className="text-sm font-extrabold text-[#2C221E] mt-0.5">
                            {log.docTitleAr}
                          </h4>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg bg-[#2C221E] text-[#FAF6EE] text-[11px] font-mono font-bold">
                            {log.docVersion}
                          </span>
                          <button
                            type="button"
                            onClick={() => openVerbatimContractViewer(log)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#DFD1BE] text-[#4A3728] text-[11px] font-bold transition cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#C26D4A]" />
                            <span>معاينة النص التاريخي الحرفي</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px] bg-[#FAF6EE] rounded-xl p-3 border border-[#EFE7DA]">
                        <div>
                          <span className="text-[#7A6653]">معرّف الموافقة: </span>
                          <span dir="ltr" className="font-mono font-bold text-[#2C221E]">
                            {log.consentId}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#7A6653]">الوقت الدقيق: </span>
                          <span className="font-bold text-[#2C221E]">{ts.local}</span>{' '}
                          <span dir="ltr" className="font-mono text-[10px] text-[#7A6653]">
                            ({ts.utc})
                          </span>
                        </div>
                        <div>
                          <span className="text-[#7A6653]">عنوان IP والدولة: </span>
                          <span dir="ltr" className="font-mono font-bold text-[#2C221E]">
                            {log.ipAddress}
                            {log.ipCountry ? ` · ${log.ipCountry}` : ''}
                          </span>
                        </div>
                        {log.stripeReferenceId && (
                          <div>
                            <span className="text-[#7A6653]">مرجع Stripe: </span>
                            <span dir="ltr" className="font-mono font-bold text-[#C26D4A]">
                              {log.stripeReferenceId}
                            </span>
                          </div>
                        )}
                        <div className="md:col-span-2">
                          <span className="text-[#7A6653]">بصمة SHA-256: </span>
                          <span dir="ltr" className="font-mono text-[10.5px] text-[#2C221E] break-all">
                            {log.docHash}
                          </span>
                        </div>
                        <div className="md:col-span-2">
                          <span className="text-[#7A6653]">توقيع السيرفر HMAC: </span>
                          <span dir="ltr" className="font-mono text-[10.5px] text-[#2C221E] break-all">
                            {log.forensicStampHmac || '—'}
                          </span>
                        </div>
                        <div className="md:col-span-2">
                          <span className="text-[#7A6653]">المتصفح والجهاز (User-Agent): </span>
                          <span dir="ltr" className="font-mono text-[10px] text-[#5C4736] break-all">
                            {log.userAgent}
                          </span>
                        </div>
                        <div className="md:col-span-2 pt-1 border-t border-[#E5D9C8]">
                          <span className="text-[#7A6653]">نص الإقرار الحرفي: </span>
                          <span className="font-bold text-[#2C221E]">
                            {log.consentStatementAr}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Linked Cookie Consent Card */}
              {selectedClientDossier.linkedCookie && (
                <div className="rounded-2xl bg-[#FAF6EE] border border-[#DFD1BE] p-4 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 font-extrabold text-[#2C221E]">
                    <Cookie className="w-4 h-4 text-[#C26D4A]" />
                    <span>موافقة الكوكيز المرتبطة بهذا الحساب (GDPR)</span>
                  </div>
                  <div className="text-[11px] text-[#5C4736] flex flex-wrap items-center gap-2">
                    <span dir="ltr" className="font-mono">
                      Visitor: {selectedClientDossier.linkedCookie.visitorId}
                    </span>
                    <span>·</span>
                    <span>
                      الضرورية: نعم · الوظيفية:{' '}
                      {selectedClientDossier.linkedCookie.functional
                        ? 'نعم'
                        : 'لا'}{' '}
                      · التحليلية:{' '}
                      {selectedClientDossier.linkedCookie.analytics
                        ? 'نعم'
                        : 'لا'}{' '}
                      · التسويقية:{' '}
                      {selectedClientDossier.linkedCookie.marketing
                        ? 'نعم'
                        : 'لا'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: STAFF ATTACHMENT VIEWER MODAL (LIVE PREVIEW + PRINT + DOWNLOAD + DELETE)
         ===================================================================== */}
      {viewingAttachmentsRow && (
        <div
          className="fixed inset-0 z-[115] bg-[#2C221E]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => {
            setViewingAttachmentsMember(null);
            setConfirmDeleteAttachmentId(null);
          }}
        >
          <div
            className="w-full max-w-5xl max-h-[92vh] rounded-3xl bg-[#FCF9F4] border border-[#DFD1BE] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 sm:px-6 py-4 bg-[#F5EFE6] border-b border-[#E2D4C0] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold font-display text-[#2C221E]">
                  مرفقات العقود والهوية — {viewingAttachmentsRow.member.name}
                </h3>
                <p className="text-[11px] text-[#6B5744]">
                  {viewingAttachmentsRow.member.role} ·{' '}
                  <span dir="ltr" className="font-mono">
                    {viewingAttachmentsRow.member.email}
                  </span>{' '}
                  · {viewingAttachmentsRow.memberFiles.length} مرفق محفوظ
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingAttachmentsRow.member;
                    setViewingAttachmentsMember(null);
                    setAttachingStaffMember(target);
                    setAttachFileBase64('');
                    setAttachFileDataUrl('');
                    setAttachFileMime('');
                    setAttachFileSize(0);
                    setAttachDocNameInput('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#DFD1BE] text-[#4A3728] text-xs font-bold transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#C26D4A]" />
                  <span>إرفاق ملف جديد</span>
                </button>
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={() => {
                    setViewingAttachmentsMember(null);
                    setConfirmDeleteAttachmentId(null);
                  }}
                  className="w-9 h-9 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#DFD1BE] text-[#4A3728] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {viewingAttachmentsRow.memberFiles.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <Paperclip className="w-8 h-8 text-[#B59E86] mx-auto" />
                <p className="text-sm font-bold text-[#2C221E]">
                  لا توجد مرفقات محفوظة لهذا العضو حالياً
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
                {/* Attachment List Sidebar */}
                <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-l border-[#E2D4C0] bg-[#FAF6EE] p-3.5 overflow-y-auto space-y-2 max-h-48 lg:max-h-[74vh]">
                  {viewingAttachmentsRow.memberFiles.map((file) => {
                    const isSelected = activeViewingFile?.fileId === file.fileId;
                    const ts = formatUtcAndLocal(file.uploadedAtUtc);
                    return (
                      <button
                        key={file.fileId}
                        type="button"
                        onClick={() => {
                          setSelectedAttachmentId(file.fileId);
                          setConfirmDeleteAttachmentId(null);
                        }}
                        className={`w-full text-right p-3 rounded-2xl border transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E]'
                            : 'bg-white hover:bg-[#F5EFE6] text-[#2C221E] border-[#E5D9C8]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <FileText
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isSelected ? 'text-[#E7B69B]' : 'text-[#C26D4A]'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-extrabold truncate">
                              {file.originalName}
                            </div>
                            <div
                              className={`text-[10.5px] mt-0.5 truncate ${
                                isSelected ? 'text-[#E7D8C7]' : 'text-[#6B5744]'
                              }`}
                            >
                              {file.docType}
                            </div>
                            <div
                              className={`text-[10px] mt-1 flex items-center gap-2 ${
                                isSelected ? 'text-[#CBBBA6]' : 'text-[#8C735B]'
                              }`}
                            >
                              <span>{ts.local}</span>
                              {file.sizeBytes ? (
                                <>
                                  <span>·</span>
                                  <span dir="ltr" className="font-mono">
                                    {formatBytesAr(file.sizeBytes)}
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Live Preview & 3 Primary Action Buttons (Print, Download, Delete) */}
                {activeViewingFile && (
                  <div className="lg:col-span-8 flex flex-col min-h-0 bg-[#FCF9F4]">
                    {/* Top Action Bar for Selected Attachment */}
                    <div className="px-4 sm:px-5 py-3 bg-white border-b border-[#E5D9C8] flex flex-wrap items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#2C221E] truncate">
                          {activeViewingFile.originalName}
                        </div>
                        <div className="text-[10.5px] text-[#7A6653]">
                          {activeViewingFile.docType}
                          {activeViewingFile.uploadedByName
                            ? ` · رُفع بواسطة: ${activeViewingFile.uploadedByName}`
                            : ''}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            printAttachmentInline({
                              title: activeViewingFile.originalName,
                              url: resolveAttachmentPreviewUrl(activeViewingFile),
                              mimeType: activeViewingFile.mimeType,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2C221E] hover:bg-[#3E2B1C] text-[#FAF6EE] text-xs font-bold transition cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>طباعة</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadAttachment(activeViewingFile)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3D] text-[#FAF6EE] text-xs font-bold transition cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>تحميل</span>
                        </button>

                        {confirmDeleteAttachmentId === activeViewingFile.fileId ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FBECE7] border border-[#E2B4A2]">
                            <span className="text-[11px] font-bold text-[#8E3A1E]">
                              تأكيد الحذف؟
                            </span>
                            <button
                              type="button"
                              disabled={isDeletingAttachment}
                              onClick={() =>
                                void handleDeleteStaffAttachment(activeViewingFile)
                              }
                              className="px-2 py-0.5 rounded-lg bg-[#8E3A1E] text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                            >
                              {isDeletingAttachment ? 'جاري...' : 'نعم، احذف'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAttachmentId(null)}
                              className="px-2 py-0.5 rounded-lg bg-white text-[#4A3728] border border-[#DFD1BE] text-[11px] font-bold cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteAttachmentId(activeViewingFile.fileId)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#FBECE7] border border-[#DFD1BE] hover:border-[#E2B4A2] text-[#8E3A1E] text-xs font-bold transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Live Inline Preview Frame (PDF iframe or Image) */}
                    <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-[#F6EFE4]/70 min-h-[360px]">
                      {activeViewingFile.mimeType.toLowerCase().includes('pdf') ||
                      resolveAttachmentPreviewUrl(activeViewingFile).startsWith(
                        'data:application/pdf'
                      ) ? (
                        <iframe
                          key={activeViewingFile.fileId}
                          src={resolveAttachmentPreviewUrl(activeViewingFile)}
                          title={activeViewingFile.originalName}
                          className="w-full h-[60vh] rounded-2xl border border-[#DFD1BE] bg-white shadow-xs"
                        />
                      ) : (
                        <img
                          key={activeViewingFile.fileId}
                          src={resolveAttachmentPreviewUrl(activeViewingFile)}
                          alt={activeViewingFile.originalName}
                          className="max-w-full max-h-[60vh] object-contain rounded-2xl border border-[#DFD1BE] bg-white shadow-xs"
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: UPLOAD PDF / IMAGE ATTACHMENT TO STAFF FILE (SERVER + FIRESTORE)
         ===================================================================== */}
      {attachingStaffMember && (
        <div
          className="fixed inset-0 z-[118] bg-[#2C221E]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAttachingStaffMember(null)}
        >
          <form
            onSubmit={handleSaveStaffAttachment}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-[#FCF9F4] border border-[#DFD1BE] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#F5EFE6] border-b border-[#E2D4C0] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold font-display text-[#2C221E]">
                  إرفاق عقد أو مستند هوية — {attachingStaffMember.name}
                </h3>
                <p className="text-[11px] text-[#6B5744]">
                  رفع مباشر لملف PDF أو صورة (PNG / JPG / WEBP حتى 8 ميجابايت)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAttachingStaffMember(null)}
                className="w-8 h-8 rounded-xl bg-[#FAF6EE] border border-[#DFD1BE] text-[#4A3728] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#2C221E] mb-1">
                  تصنيف المستند
                </label>
                <select
                  value={attachDocTypeInput}
                  onChange={(e) => setAttachDocTypeInput(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFD1BE] text-xs font-bold text-[#2C221E]"
                >
                  <option value="نسخة عقد ورقية موقعة (PDF)">
                    نسخة عقد ورقية موقعة (PDF)
                  </option>
                  <option value="مستند إثبات هوية رسمي">
                    مستند إثبات هوية رسمي
                  </option>
                  <option value="اتفاقية سرية NDA موقعة">
                    اتفاقية سرية NDA موقعة
                  </option>
                  <option value="ملحق إداري أو تفويض">
                    ملحق إداري أو تفويض
                  </option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#2C221E]">
                  اختيار الملف من الجهاز
                </label>
                <input
                  ref={attachFileInputRef}
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  onChange={handleAttachFilePicked}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => attachFileInputRef.current?.click()}
                  className="w-full py-4 px-4 rounded-2xl bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-dashed border-[#CBBBA6] text-[#4A3728] text-xs font-bold flex flex-col items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Upload className="w-5 h-5 text-[#C26D4A]" />
                  <span>
                    {attachFileBase64
                      ? `تم اختيار: ${attachDocNameInput} (${formatBytesAr(attachFileSize)})`
                      : 'انقر لاختيار ملف PDF أو صورة هوية / عقد'}
                  </span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C221E] mb-1">
                  اسم المستند للعرض في السجل
                </label>
                <input
                  type="text"
                  required
                  value={attachDocNameInput}
                  onChange={(e) => setAttachDocNameInput(e.target.value)}
                  placeholder="مثال: Contract_NDA_Signed_2026.pdf"
                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#2C221E]"
                />
              </div>

              {!attachFileBase64 && (
                <div className="flex items-center gap-2 text-[11px] text-[#7A6653] bg-[#FAF6EE] border border-[#E5D9C8] rounded-xl px-3 py-2">
                  <AlertCircle className="w-3.5 h-3.5 text-[#C26D4A] shrink-0" />
                  <span>
                    سيُحفظ المرفق بشكل آمن ويمكن استعراضه وطباعته وتحميله مباشرة من الجدول.
                  </span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EFE7DA]">
                <button
                  type="button"
                  onClick={() => setAttachingStaffMember(null)}
                  className="px-4 py-2 rounded-xl bg-[#FAF6EE] border border-[#DFD1BE] text-xs font-bold text-[#4A3728] cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSavingAttachment || !attachFileBase64}
                  className="px-4 py-2 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3D] text-[#FAF6EE] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {isSavingAttachment ? 'جاري الرفع والحفظ...' : 'حفظ وربط المرفق'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* =====================================================================
          MODAL 3B: INLINE SELF-SIGNING MODAL (ALLOWS MAESTRO / LOGGED-IN STAFF TO SIGN DIRECTLY)
         ===================================================================== */}
      {selfSignGateStatus && (
        <StaffComplianceGateModal
          member={{
            id: actorUserId || actorEmail,
            fullName: actorName,
            email: actorEmail,
            role: actorRole,
          }}
          gateStatus={selfSignGateStatus}
          onClose={() => setSelfSignGateStatus(null)}
          onSignOut={() => setSelfSignGateStatus(null)}
          onComplianceSigned={async () => {
            setSelfSignGateStatus(null);
            onToast?.(
              'تم توثيق توقيعك الإلكتروني على عقد تقديم الخدمة واتفاقية سرية البيانات (NDA) بنجاح ✓'
            );
            await loadComplianceWorkspace(true);
          }}
        />
      )}

      {/* =====================================================================
          MODAL 4: VERBATIM HISTORICAL CONTRACT TEXT VIEWER
         ===================================================================== */}
      {verbatimModalData && (
        <div
          className="fixed inset-0 z-[120] bg-[#2C221E]/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setVerbatimModalData(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] rounded-3xl bg-[#FCF9F4] border border-[#DFD1BE] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#F5EFE6] border-b border-[#E2D4C0] flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono text-[#7A6653]">
                  {verbatimModalData.docCode} · الإصدار{' '}
                  {verbatimModalData.version}
                </div>
                <h3 className="text-sm sm:text-base font-extrabold font-display text-[#2C221E] mt-0.5">
                  {verbatimModalData.titleAr}
                </h3>
                <div
                  className="text-[10px] font-mono text-[#6B5744] mt-1 break-all"
                  dir="ltr"
                >
                  SHA-256: {verbatimModalData.docHash}
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setVerbatimModalData(null)}
                className="w-9 h-9 rounded-xl bg-[#FAF6EE] border border-[#DFD1BE] text-[#4A3728] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-[13px] leading-relaxed text-[#2C221E] bg-white border border-[#E5D9C8] rounded-2xl p-5">
                {verbatimModalData.contentAr}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
