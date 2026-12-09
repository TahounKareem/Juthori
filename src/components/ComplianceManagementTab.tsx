import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Cookie,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileJson,
  FileSignature,
  FileText,
  Filter,
  Fingerprint,
  Globe,
  History,
  Lock,
  Paperclip,
  Printer,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  CAPTURE_POINT_LABELS_AR,
  COMPLIANCE_SYNC_EVENT,
  ComplianceConsentLogRecord,
  CookieConsentLogRecord,
  LegalDocumentCode,
  LegalDocumentRecord,
  LegalDocumentVersionRecord,
  STAFF_MANDATORY_DOC_CODES,
  attachSignedDocumentToConsentLog,
  compareSemverVersions,
  computeNextVersionString,
  computeSha256Hex,
  exportLegalEvidenceJsonBundle,
  fetchAllComplianceConsentLogs,
  fetchAllCookieConsentLogs,
  fetchAllLegalDocumentVersions,
  fetchAllLegalDocuments,
  isComplianceAuthorizedRole,
  printForensicLegalDossier,
  publishNewLegalDocumentVersion,
  recordComplianceConsent,
} from '../services/complianceService';
import type {
  LegalAuditTrailEntry,
  TeamMemberRecord,
} from '../services/firestoreService';

type ComplianceSubTab =
  | 'clients_audit'
  | 'staff_nda'
  | 'contracts_versioning'
  | 'cookies_gdpr';

interface ComplianceManagementTabProps {
  actorName: string;
  actorEmail: string;
  actorRole: string;
  staffList: TeamMemberRecord[];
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
  linkedCookie: CookieConsentLogRecord | null;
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
  actorName,
  actorEmail,
  actorRole,
  staffList,
  legacyAuditTrailList = [],
  onStatsChange,
  onToast,
}) => {
  const isAuthorized = isComplianceAuthorizedRole(actorRole);

  const [activeSubTab, setActiveSubTab] =
    useState<ComplianceSubTab>('clients_audit');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Live Firestore collections state
  const [legalDocs, setLegalDocs] = useState<LegalDocumentRecord[]>([]);
  const [legalVersions, setLegalVersions] = useState<
    LegalDocumentVersionRecord[]
  >([]);
  const [consentLogs, setConsentLogs] = useState<ComplianceConsentLogRecord[]>(
    []
  );
  const [cookieLogs, setCookieLogs] = useState<CookieConsentLogRecord[]>([]);

  // Tab 1 (Clients Audit Trail) filters
  const [clientSearch, setClientSearch] = useState('');
  const [clientDocFilter, setClientDocFilter] = useState<string>('ALL');
  const [clientVersionFilter, setClientVersionFilter] = useState<
    'ALL' | 'LATEST' | 'OUTDATED'
  >('ALL');
  const [clientDateFrom, setClientDateFrom] = useState('');
  const [clientDateTo, setClientDateTo] = useState('');
  const [selectedClientKey, setSelectedClientKey] = useState<string | null>(
    null
  );

  // Tab 2 (Staff NDA & Service) filters & attachment modal
  const [staffSearch, setStaffSearch] = useState('');
  const [staffStatusFilter, setStaffStatusFilter] = useState<
    'ALL' | 'COMPLIANT' | 'PENDING' | 'NEEDS_RENEWAL'
  >('ALL');
  const [selectedStaffMember, setSelectedStaffMember] =
    useState<TeamMemberRecord | null>(null);
  const [attachingStaffMember, setAttachingStaffMember] =
    useState<TeamMemberRecord | null>(null);
  const [attachDocUrlInput, setAttachDocUrlInput] = useState('');
  const [attachDocNameInput, setAttachDocNameInput] = useState('');
  const [attachDocTypeInput, setAttachDocTypeInput] = useState(
    'نسخة عقد ورقية موقعة (PDF)'
  );
  const [isSavingAttachment, setIsSavingAttachment] = useState(false);
  const attachFileInputRef = useRef<HTMLInputElement | null>(null);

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
      if (silent) setIsRefreshing(true);
      else setIsLoading(true);
      try {
        const [docs, versions, logs, cookies] = await Promise.all([
          fetchAllLegalDocuments({
            autoSeedIfEmpty: true,
            actorName,
            actorRole,
          }),
          fetchAllLegalDocumentVersions(),
          fetchAllComplianceConsentLogs(),
          fetchAllCookieConsentLogs(),
        ]);
        setLegalDocs(docs);
        setLegalVersions(versions);
        setConsentLogs(logs);
        setCookieLogs(cookies);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [actorName, actorRole, isAuthorized]
  );

  useEffect(() => {
    void loadComplianceWorkspace(false);
    const onSync = () => void loadComplianceWorkspace(true);
    window.addEventListener(COMPLIANCE_SYNC_EVENT, onSync);
    return () => window.removeEventListener(COMPLIANCE_SYNC_EVENT, onSync);
  }, [loadComplianceWorkspace]);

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
  // TAB 1 DATA: CLIENT AUDIT TRAIL GROUPED BY CLIENT
  // ============================================================================
  const clientLogs = useMemo(
    () => allUnifiedConsentLogs.filter((l) => l.consentScope === 'CLIENT'),
    [allUnifiedConsentLogs]
  );

  const groupedClients = useMemo<GroupedClientDossier[]>(() => {
    const map = new Map<string, GroupedClientDossier>();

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
              (ck.userEmail &&
                ck.userEmail.toLowerCase() === key) ||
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
          linkedCookie,
        });
      } else {
        existing.consents.push(log);
        if (!existing.phone && log.userPhone) existing.phone = log.userPhone;
        if (
          (log.signedAtUtc || '').localeCompare(existing.latestSignedAtUtc) > 0
        ) {
          existing.latestSignedAtUtc = log.signedAtUtc;
        }
        if (isOutdated) existing.hasOutdatedVersion = true;
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      b.latestSignedAtUtc.localeCompare(a.latestSignedAtUtc)
    );
  }, [clientLogs, docsMap, cookieLogs]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    return groupedClients.filter((client) => {
      // Search across client identity + all consent forensic fields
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

      if (clientVersionFilter === 'OUTDATED' && !client.hasOutdatedVersion) {
        return false;
      }
      if (clientVersionFilter === 'LATEST' && client.hasOutdatedVersion) {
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
  // TAB 2 DATA: STAFF & RESEARCHERS NDA + SERVICE CONTRACTS
  // ============================================================================
  const staffLogs = useMemo(
    () => allUnifiedConsentLogs.filter((l) => l.consentScope === 'STAFF'),
    [allUnifiedConsentLogs]
  );

  const staffComplianceRows = useMemo(() => {
    const serviceDoc = docsMap.get('TEAM_SERVICE_AGREEMENT');
    const ndaDoc = docsMap.get('TEAM_NDA_CONFIDENTIALITY');

    return staffList.map((member) => {
      const cleanEmail = member.email.trim().toLowerCase();
      const memberLogs = staffLogs.filter(
        (l) =>
          l.userId === member.id ||
          (l.userEmail || '').trim().toLowerCase() === cleanEmail
      );
      const serviceSig =
        memberLogs.find((l) => l.docCode === 'TEAM_SERVICE_AGREEMENT') || null;
      const ndaSig =
        memberLogs.find((l) => l.docCode === 'TEAM_NDA_CONFIDENTIALITY') || null;

      const isMaestro = member.role === 'المايسترو';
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
      if (isMaestro || (serviceSig && ndaSig && !serviceOutdated && !ndaOutdated)) {
        complianceStatus = 'COMPLIANT';
      } else if ((serviceSig || ndaSig) && (serviceOutdated || ndaOutdated)) {
        complianceStatus = 'NEEDS_RENEWAL';
      }

      const latestSig = memberLogs[0] || null;
      const attachedLog =
        memberLogs.find((l) => Boolean(l.attachedDocumentUrl)) || null;

      return {
        member,
        isMaestro,
        memberLogs,
        serviceSig,
        ndaSig,
        complianceStatus,
        latestSig,
        attachedLog,
      };
    });
  }, [staffList, staffLogs, docsMap]);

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

  const handleAttachFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 310 * 1024) {
      onToast?.(
        'الحد الأقصى لحجم النسخة المرفقة مباشرة هو 300 كيلوبايت (يمكنك أيضاً لصق رابط أرشيفي مباشر للنسخة الورقية).'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl) {
        setAttachDocUrlInput(dataUrl);
        if (!attachDocNameInput.trim()) {
          setAttachDocNameInput(file.name);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveStaffAttachment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachingStaffMember) return;
    const cleanUrl = attachDocUrlInput.trim();
    const cleanName = attachDocNameInput.trim();
    if (!cleanUrl || !cleanName) {
      onToast?.('يرجى رفع ملف أو إدخال رابط النسخة الموقعة مع تسمية المستند.');
      return;
    }

    setIsSavingAttachment(true);
    try {
      const row = staffComplianceRows.find(
        (r) => r.member.id === attachingStaffMember.id
      );
      let targetLogId = row?.ndaSig?.id || row?.serviceSig?.id || '';

      // If staff member hasn't signed electronically yet, create a sealed archival NDA record first so the paper PDF attaches cleanly
      if (!targetLogId) {
        const created = await recordComplianceConsent({
          consentScope: 'STAFF',
          userId: attachingStaffMember.id,
          userFullName: attachingStaffMember.name,
          userEmail: attachingStaffMember.email,
          staffRole: attachingStaffMember.role,
          typedLegalSignature: `${attachingStaffMember.name} (توثيق نسخة ورقية بواسطة الإدارة القانونية)`,
          docCode: 'TEAM_NDA_CONFIDENTIALITY',
          capturePoint: 'STAFF_PORTAL_GATE',
          consentStatementAr:
            'تم إيداع نسخة ورقية/مستند إثبات هوية موقع من العضو في ملفه القانوني بواسطة إدارة الامتثال.',
        });
        targetLogId = created.id;
      }

      await attachSignedDocumentToConsentLog({
        consentDocId: targetLogId,
        attachedDocumentUrl: cleanUrl,
        attachedDocumentName: cleanName,
        attachedDocumentType: attachDocTypeInput,
        actorName,
        actorRole,
      });

      onToast?.(
        `تم ربط المستند القانوني (${cleanName}) بملف ${attachingStaffMember.name} بنجاح ✓`
      );
      setAttachingStaffMember(null);
      setAttachDocUrlInput('');
      setAttachDocNameInput('');
      await loadComplianceWorkspace(true);
    } catch (err) {
      onToast?.(
        err instanceof Error ? err.message : 'تعذر حفظ المرفق القانوني حالياً.'
      );
    } finally {
      setIsSavingAttachment(false);
    }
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

  return (
    <div dir="rtl" className="space-y-5">
      {/* =====================================================================
          UNIFIED CALM HEADER WITH 4 INTEGRATED TABS (ZERO NUMBERS BESIDE TABS)
         ===================================================================== */}
      <div className="rounded-3xl bg-[#FCF9F4] border border-[#E2D4C0] shadow-xs px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        {/* Right: Title & Calm Icon */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[#F4EAE1] border border-[#DFCBB8] text-[#2C221E] flex items-center justify-center shrink-0">
            <Scale className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold font-display text-[#2C221E] truncate">
              إدارة الإمتثال والشئون القانونية
            </h2>
            <p className="text-[11px] text-[#6B5744] truncate">
              حوكمة العقود، التوقيع الإلكتروني الجنائي، سرية الفريق (NDA)، وامتثال الكوكيز (GDPR)
            </p>
          </div>
        </div>

        {/* Center: 4 Integrated Tabs (Active = Terracotta #C26D4A, Zero Count Badges) */}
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

        {/* Left: Calm Refresh Action */}
        <button
          type="button"
          onClick={() => void loadComplianceWorkspace(true)}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#DFD1BE] text-[#4A3728] text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-[#C26D4A] ${
              isRefreshing ? 'animate-spin' : ''
            }`}
          />
          <span>تحديث السجل</span>
        </button>
      </div>

      {/* =====================================================================
          LOADING SKELETON
         ===================================================================== */}
      {isLoading ? (
        <div className="rounded-3xl bg-[#FCF9F4] border border-[#E2D4C0] p-12 text-center space-y-3">
          <RefreshCw className="w-6 h-6 text-[#C26D4A] animate-spin mx-auto" />
          <p className="text-xs font-bold text-[#6B5744]">
            جاري تحميل العقود المعتمدة وسجلات التدقيق الجنائي من Firebase Firestore...
          </p>
        </div>
      ) : (
        <>
          {/* =================================================================
              TAB 1: CLIENT AUDIT TRAIL (`امتثال العملاء`)
             ================================================================= */}
          {activeSubTab === 'clients_audit' && (
            <div className="space-y-4">
              {/* Search & Logical Filters Strip */}
              <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] p-4 space-y-3">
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
                          e.target.value as 'ALL' | 'LATEST' | 'OUTDATED'
                        )
                      }
                      className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFD1BE] text-xs font-bold text-[#2C221E] focus:outline-none focus:border-[#C26D4A]"
                    >
                      <option value="ALL">كل الإصدارات</option>
                      <option value="LATEST">أحدث إصدار فقط</option>
                      <option value="OUTDATED">إصدار قديم</option>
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

                {/* Quiet Summary Metrics Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EFE7DA] text-xs text-[#6B5744]">
                  <div className="flex flex-wrap items-center gap-3 tabular-nums">
                    <span>
                      إجمالي العملاء الموثّقين:{' '}
                      <strong className="text-[#2C221E]">
                        {filteredClients.length}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      إجمالي الموافقات الجنائية:{' '}
                      <strong className="text-[#2C221E]">
                        {clientLogs.length}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      يتطلب تحديث إصدار:{' '}
                      <strong className="text-[#C26D4A]">
                        {
                          groupedClients.filter((c) => c.hasOutdatedVersion)
                            .length
                        }
                      </strong>
                    </span>
                  </div>
                  {(clientSearch ||
                    clientDocFilter !== 'ALL' ||
                    clientVersionFilter !== 'ALL' ||
                    clientDateFrom ||
                    clientDateTo) && (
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
                  )}
                </div>
              </div>

              {/* Client Forensic Audit Table */}
              <div className="rounded-2xl bg-[#FCF9F4] border border-[#E2D4C0] overflow-hidden">
                {filteredClients.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <ShieldCheck className="w-8 h-8 text-[#B59E86] mx-auto" />
                    <p className="text-sm font-bold text-[#2C221E]">
                      لا توجد سجلات موافقات مطابقة للبحث الحالي
                    </p>
                    <p className="text-xs text-[#6B5744]">
                      تُوثَّق هنا تلقائياً كل موافقة عميل عند التسجيل، الدفع عبر Stripe، تكليف البحث، أو توقيع ميثاق أمين السجل.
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
                          const ts = formatUtcAndLocal(
                            client.latestSignedAtUtc
                          );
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
                                <div
                                  className="text-[11px] text-[#6B5744] font-mono"
                                  dir="ltr"
                                >
                                  {client.email}
                                </div>
                                <div
                                  className="text-[10px] text-[#8C735B] font-mono"
                                  dir="ltr"
                                >
                                  UID: {client.userId}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-bold text-[#2C221E] tabular-nums">
                                  {client.consents.length} توثيق ·{' '}
                                  {distinctCodes.length} عقد
                                </div>
                                <div className="text-[11px] text-[#6B5744] truncate max-w-[260px]">
                                  {distinctCodes.join(' · ')}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-extrabold ${
                                    client.hasOutdatedVersion
                                      ? 'text-[#C26D4A]'
                                      : 'text-[#2C221E]'
                                  }`}
                                >
                                  {client.hasOutdatedVersion ? (
                                    <>
                                      <Clock className="w-3.5 h-3.5 text-[#C26D4A]" />
                                      <span>إصدار قديم</span>
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5 text-[#C26D4A]" />
                                      <span>أحدث إصدار</span>
                                    </>
                                  )}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 tabular-nums">
                                <div className="text-[11px] font-bold text-[#2C221E]">
                                  {ts.local}
                                </div>
                                <div
                                  className="text-[10px] font-mono text-[#7A6653]"
                                  dir="ltr"
                                >
                                  {ts.utc}
                                </div>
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

              {/* Staff NDA Compliance Table */}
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
                        <th className="py-3 px-4">المستندات والتصدير</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE7DA] text-xs">
                      {filteredStaffRows.map((row) => {
                        const sigTs = row.latestSig
                          ? formatUtcAndLocal(row.latestSig.signedAtUtc)
                          : null;
                        return (
                          <tr
                            key={row.member.id}
                            className="hover:bg-[#FAF6EE] transition-colors"
                          >
                            <td className="py-3.5 px-4">
                              <div className="font-extrabold text-[#2C221E]">
                                {row.member.name}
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
                              {row.isMaestro ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#2C221E]">
                                  <ShieldCheck className="w-3.5 h-3.5 text-[#C26D4A]" />
                                  <span>حساب المالك السيادي</span>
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
                                  {row.isMaestro ? 'معفى (المؤسس)' : 'غير موقّع'}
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
                                  {row.isMaestro ? 'معفى (المؤسس)' : 'غير موقّع'}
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
                                  لم يُسجل توقيع بعد
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedStaffMember(row.member)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#2C221E] hover:bg-[#3E2B1C] text-[#FAF6EE] text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>التفاصيل</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setAttachingStaffMember(row.member);
                                    setAttachDocUrlInput(
                                      row.attachedLog?.attachedDocumentUrl || ''
                                    );
                                    setAttachDocNameInput(
                                      row.attachedLog?.attachedDocumentName || ''
                                    );
                                    setAttachDocTypeInput(
                                      row.attachedLog?.attachedDocumentType ||
                                        'نسخة عقد ورقية موقعة (PDF)'
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-[#DFD1BE] text-[#4A3728] text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                                >
                                  <Paperclip className="w-3.5 h-3.5 text-[#C26D4A]" />
                                  <span>
                                    {row.attachedLog
                                      ? 'نسخة مرفقة'
                                      : 'إرفاق PDF/هوية'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  title="تصدير الملف القانوني وعقود السرية للعضو (PDF / Print Dossier)"
                                  onClick={() =>
                                    printForensicLegalDossier({
                                      subjectKind: 'STAFF',
                                      subjectName: row.member.name,
                                      subjectEmail: row.member.email,
                                      subjectUserId: row.member.id,
                                      staffRole: row.member.role,
                                      consents: row.memberLogs,
                                      versionsMap,
                                      docsMap,
                                      exportedByName: actorName,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3D] text-[#FAF6EE] text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  <span>تصدير Dossier</span>
                                </button>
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
             ================================================================= */}
          {activeSubTab === 'cookies_gdpr' && (
            <div className="space-y-4">
              {/* 4-Category Summary Row */}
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

              {/* Search & Mode Filter */}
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

              {/* Cookie Consent Logs Table */}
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
              {selectedClientDossier.consents.map((log) => {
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
              })}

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
          MODAL 2: STAFF MEMBER LEGAL & NDA DETAILS DOSSIER
         ===================================================================== */}
      {selectedStaffMember && (() => {
        const row = staffComplianceRows.find(
          (r) => r.member.id === selectedStaffMember.id
        );
        if (!row) return null;
        return (
          <div
            className="fixed inset-0 z-[110] bg-[#2C221E]/65 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedStaffMember(null)}
          >
            <div
              className="w-full max-w-3xl max-h-[90vh] bg-[#FCF9F4] rounded-3xl border border-[#DFD1BE] shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 bg-[#F5EFE6] border-b border-[#E2D4C0] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold font-display text-[#2C221E]">
                    الملف القانوني وعقود السرية — {row.member.name}
                  </h3>
                  <p className="text-[11px] text-[#6B5744]">
                    {row.member.role} ·{' '}
                    <span dir="ltr" className="font-mono">
                      {row.member.email}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      printForensicLegalDossier({
                        subjectKind: 'STAFF',
                        subjectName: row.member.name,
                        subjectEmail: row.member.email,
                        subjectUserId: row.member.id,
                        staffRole: row.member.role,
                        consents: row.memberLogs,
                        versionsMap,
                        docsMap,
                        exportedByName: actorName,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3D] text-[#FAF6EE] text-xs font-extrabold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>تصدير Dossier (PDF)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportLegalEvidenceJsonBundle({
                        subjectKind: 'STAFF',
                        subjectName: row.member.name,
                        subjectEmail: row.member.email,
                        subjectUserId: row.member.id,
                        consents: row.memberLogs,
                        versionsMap,
                        docsMap,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2C221E] text-[#FAF6EE] text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                  <button
                    type="button"
                    aria-label="إغلاق"
                    onClick={() => setSelectedStaffMember(null)}
                    className="w-9 h-9 rounded-xl bg-[#FAF6EE] border border-[#DFD1BE] text-[#4A3728] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-6 overflow-y-auto space-y-3.5">
                {row.memberLogs.length === 0 ? (
                  <div className="rounded-2xl bg-white border border-[#E5D9C8] p-8 text-center text-xs text-[#6B5744]">
                    {row.isMaestro
                      ? 'حساب المايسترو المالك معفى من بوابة التوقيع الإلزامي.'
                      : 'لم يقم العضو بتوقيع عقد تقديم الخدمة واتفاقية عدم الإفصاح (NDA) بعد. ستظهر له بوابة التوقيع الإلزامي تلقائياً فور دخوله إلى بوابة الفريق.'}
                  </div>
                ) : (
                  row.memberLogs.map((log) => {
                    const ts = formatUtcAndLocal(log.signedAtUtc);
                    return (
                      <div
                        key={log.id}
                        className="rounded-2xl bg-white border border-[#E5D9C8] border-r-4 border-r-[#2C221E] p-4 space-y-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[10.5px] font-mono text-[#7A6653]">
                              {log.docCode} · {log.docVersion}
                            </div>
                            <h4 className="font-extrabold text-[#2C221E]">
                              {log.docTitleAr}
                            </h4>
                          </div>
                          <button
                            type="button"
                            onClick={() => openVerbatimContractViewer(log)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF6EE] border border-[#DFD1BE] text-[#4A3728] text-[11px] font-bold cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#C26D4A]" />
                            <span>النص الحرفي</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-[#FAF6EE] rounded-xl p-3 border border-[#EFE7DA] text-[11px]">
                          <div>
                            <span className="text-[#7A6653]">الاسم الموقّع: </span>
                            <strong className="text-[#2C221E]">
                              {log.typedLegalSignature || log.userFullName}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[#7A6653]">الهوية / المرجع: </span>
                            <span dir="ltr" className="font-mono font-bold">
                              {log.nationalOrEmployeeId || '—'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#7A6653]">التاريخ (UTC): </span>
                            <span dir="ltr" className="font-mono">
                              {ts.utc}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#7A6653]">IP: </span>
                            <span dir="ltr" className="font-mono">
                              {log.ipAddress}
                            </span>
                          </div>
                          <div className="sm:col-span-2">
                            <span className="text-[#7A6653]">SHA-256: </span>
                            <span dir="ltr" className="font-mono text-[10px] break-all">
                              {log.docHash}
                            </span>
                          </div>
                          {log.forensicStampHmac && (
                            <div className="sm:col-span-2">
                              <span className="text-[#7A6653]">ختم HMAC: </span>
                              <span dir="ltr" className="font-mono text-[10px] break-all">
                                {log.forensicStampHmac}
                              </span>
                            </div>
                          )}
                          {log.attachedDocumentUrl && (
                            <div className="sm:col-span-2 pt-1.5 border-t border-[#E5D9C8] flex items-center justify-between gap-2">
                              <div>
                                <span className="text-[#7A6653]">المستند المرفق: </span>
                                <strong className="text-[#2C221E]">
                                  {log.attachedDocumentName || 'مستند مرفق'}
                                </strong>{' '}
                                ({log.attachedDocumentType})
                              </div>
                              <a
                                href={log.attachedDocumentUrl}
                                download={log.attachedDocumentName || 'staff-legal-doc'}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[#C26D4A] font-bold hover:underline"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>فتح / تنزيل</span>
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* =====================================================================
          MODAL 3: ATTACH PAPER PDF / ID DOCUMENT TO STAFF LEGAL FILE
         ===================================================================== */}
      {attachingStaffMember && (
        <div
          className="fixed inset-0 z-[115] bg-[#2C221E]/65 backdrop-blur-xs flex items-center justify-center p-4"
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
                  إرفاق نسخة موقعة أو مستند هوية — {attachingStaffMember.name}
                </h3>
                <p className="text-[11px] text-[#6B5744]">
                  توثيق إضافي اختياري لملف العضو القانوني (PDF أو صورة أو رابط أرشيفي)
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
                  نوع المستند المرفق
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
                  <option value="ملحق سرية NDA مخصص">
                    ملحق سرية NDA مخصص
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C221E] mb-1">
                  اسم المستند
                </label>
                <input
                  type="text"
                  required
                  value={attachDocNameInput}
                  onChange={(e) => setAttachDocNameInput(e.target.value)}
                  placeholder="مثال: NDA_Signed_2026.pdf"
                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFD1BE] text-xs text-[#2C221E]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#2C221E]">
                  رفع ملف مباشر (حتى 300KB) أو لصق رابط أرشيفي
                </label>
                <input
                  ref={attachFileInputRef}
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={handleAttachFilePicked}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => attachFileInputRef.current?.click()}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE6D8] border border-dashed border-[#CBBBA6] text-[#4A3728] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#C26D4A]" />
                  <span>اختيار ملف PDF أو صورة من الجهاز</span>
                </button>
                <input
                  type="text"
                  dir="ltr"
                  value={
                    attachDocUrlInput.startsWith('data:')
                      ? '[تم تحميل الملف بنجاح وجاهز للحفظ]'
                      : attachDocUrlInput
                  }
                  onChange={(e) => setAttachDocUrlInput(e.target.value)}
                  placeholder="https://... أو ارفع ملفاً من الزر أعلاه"
                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#DFD1BE] text-xs font-mono text-[#2C221E]"
                />
              </div>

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
                  disabled={isSavingAttachment}
                  className="px-4 py-2 rounded-xl bg-[#C26D4A] hover:bg-[#AD5D3D] text-[#FAF6EE] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {isSavingAttachment ? 'جاري الحفظ...' : 'حفظ وربط المستند'}
                </button>
              </div>
            </div>
          </form>
        </div>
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
