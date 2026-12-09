import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  blurActiveInputElement,
  forceScrollToTop,
} from '../utils/scrollToTop';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  CreditCard,
  Crown,
  Edit2,
  Eye,
  FileSignature,
  FileText,
  Filter,
  GitBranch,
  Handshake,
  HeadphonesIcon,
  Headset,
  Image as ImageIcon,
  KeyRound,
  Library,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Microscope,
  PenTool,
  Pickaxe,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Ticket,
  Trash2,
  Trees,
  TrendingUp,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  AccountLegalType,
  DashboardStateMode,
  LineageSearchResult,
} from '../types/juthori';
import {
  CharterRequestRecord,
  CustomerOrderRecord,
  DEFAULT_LIBRARIAN_MEMBER,
  DEFAULT_RESEARCH_MANAGER_MEMBER,
  DEFAULT_SPECIALIST_RESEARCHER_MEMBER,
  FOUNDING_MAESTRO_MEMBER,
  KnowledgeArticleRecord,
  KnowledgeContentType,
  LegalAuditTrailEntry,
  ResearchTicketData,
  ResearcherJurisdictionScope,
  SupportTicketRecord,
  TeamMemberRecord,
  TeamRoleType,
  addTeamMemberToFirebase,
  approveCharterRequestInFirebase,
  authenticateTeamMemberInFirebase,
  bootstrapJuthoriFirestoreDatabase,
  deleteKnowledgeArticleFromFirebase,
  deleteTeamMemberFromFirebase,
  ensureActiveStaffMirrorAuthSession,
  fetchAllCustomerOrdersFromFirebase,
  fetchAllLegalAuditTrailForStaff,
  fetchAllResearchTicketsForStaff,
  fetchAllTeamMembersFromFirebase,
  fetchCharterRequestsFromFirebase,
  fetchHomepageFeaturedArticleIds,
  fetchKnowledgeArticlesFromFirebase,
  fetchSupportTicketsFromFirebase,
  migrateLegacyRestOfWorldCountryInFirestore,
  normalizeExternalImageUrl,
  processAndUploadKnowledgeImage,
  resolveSupportTicketInFirebase,
  saveHomepageFeaturedArticleIds,
  saveKnowledgeArticleToFirebase,
  signOutStaffPortalSession,
  updateCustomerOrderInFirebase,
  updateTeamMemberJurisdictionInFirebase,
  updateTeamMemberRoleInFirebase,
  updateTeamMemberStatusInFirebase,
} from '../services/firestoreService';
import {
  DEFAULT_FULL_JURISDICTION_SCOPE,
  formatJurisdictionBrief,
  initializeExistingResearchManagersJurisdiction,
  isResearchManagerRole,
  upsertResearcherJurisdictionOnServer,
} from '../services/jurisdictionService';
import { JurisdictionScopeEditor } from './JurisdictionScopeEditor';
import { JuthoriLogo } from './JuthoriLogo';
import { ResilientImage } from './ResilientImage';
import { ResearcherStudio } from './ResearcherStudio';
import { CentralSourcesLibraryTab } from './CentralSourcesLibraryTab';
import { DataLake4MineWorkspace } from './DataLake4MineWorkspace';
import { MaestroSovereignApprovalView } from './MaestroSovereignApprovalView';
import { KashafiAdminStudio } from './KashafiAdminStudio';
import { AdminSubscriptionsLedgerTab } from './AdminSubscriptionsLedgerTab';
import { AccountingManagementTab } from './AccountingManagementTab';
import { ComplianceManagementTab } from './ComplianceManagementTab';
import { MarketingGrowthTab } from './MarketingGrowthTab';
import { PartnershipsLicensingTab } from './PartnershipsLicensingTab';
import { CybersecurityAssetsTab } from './CybersecurityAssetsTab';
import { StatsAndTeamAuditTab } from './StatsAndTeamAuditTab';
import { StaffComplianceGateModal } from './StaffComplianceGateModal';
import { ExecutiveReportsSuite } from './ExecutiveReportsSuite';
import { AutoTelemetryMissionStrip } from './AutoTelemetryMissionStrip';
import {
  RoleKpiProfileKey,
  resolveMemberRoleKpiProfile,
} from '../services/executiveRoleKpiEngine';
import type { TelemetryChecklistItem } from '../services/telemetryChecklistService';
import { LiveBackendEndpointInspectorModal } from './LiveBackendEndpointInspectorModal';
import { JuthoriUnifiedPageHeader } from './common/JuthoriUnifiedPageHeader';
import {
  OFFICIAL_ROLE_TITLES,
  isSovereignExecutiveRole,
  normalizeRole,
} from '../constants/rolesRegistry';
import { fetchUnifiedStaffMembers } from '../hooks/useUnifiedStaffMembers';
import {
  clearActiveAuditActor,
  logTeamAction,
  setActiveAuditActor,
} from '../utils/teamAuditLogger';
import {
  ENTERPRISE_EXPANSION_SYNC_EVENT,
  fetchCybersecurityOverview,
  fetchMarketingOverview,
  fetchPartnershipsOverview,
} from '../services/enterpriseExpansionService';
import {
  ACCOUNTING_SYNC_EVENT,
  fetchAccountingEntries,
  isAccountingAuthorizedRole,
} from '../services/accountingService';
import {
  COMPLIANCE_SYNC_EVENT,
  StaffComplianceGateStatus,
  checkStaffMemberComplianceStatus,
  fetchAllComplianceConsentLogs,
  fetchAllCookieConsentLogs,
  fetchAllLegalDocuments,
  isComplianceAuthorizedRole,
  isExemptFromStaffSigning,
} from '../services/complianceService';
import {
  AdminBillingLedgerRow,
  AdminBillingLedgerSummary,
  fetchAdminBillingLedger,
  getPlanCycleArabicLabel,
} from '../services/billingService';
import {
  ADAM_STAGING_SYNC_EVENT,
  fetchAdamStagingProposals,
} from '../services/adamSovereignFirewallService';
import {
  LAKE3_WORKBENCH_SYNC_EVENT,
  fetchLake3WorkbenchQueue,
} from '../services/researchCompassService';
import {
  EMPTY_LAKE4_STATS,
  LAKE4_HARVEST_SYNC_EVENT,
  Lake4FactoryStats,
  fetchLake4Stats,
} from '../services/lake4HarvestService';
import { fetchAllKashafiOrdersForStaff } from '../services/kashafiService';
import { resolveTicketLifecycleStage } from '../services/priority4Service';
import {
  KNOWLEDGE_BASE_SECTIONS,
  KnowledgeCenterView,
} from './KnowledgeCenterView';
import {
  formatDurationMmSs,
  loadResearcherKpiTelemetry,
} from '../utils/researcherKpiAndP3Engine';
import {
  getDailyAndLoginWisdomQuote,
  getOrAdvanceSessionWisdomCounter,
  incrementWisdomLoginCounter,
} from '../utils/dailyWorkWisdomQuotes';

export type AdminModuleTab =
  | 'command_hub'
  | 'maestro_sovereign_approval'
  | 'central_library'
  | 'lake4_harvest_mine'
  | 'users_rbac'
  | 'research_studio'
  | 'adam_tree_management'
  | 'direct_search_inspection'
  | 'orders_support'
  | 'knowledge_cms'
  | 'kashafi_studio'
  | 'billing_subscriptions'
  | 'accounting_management'
  | 'compliance_management'
  | 'marketing_growth'
  | 'partnerships_licensing'
  | 'cybersecurity_assets'
  | 'executive_reports'
  | 'stats_team_audit';

interface AdminStaffPortalProps {
  currentClientResult: LineageSearchResult;
  currentClientStateMode: DashboardStateMode;
  currentClientAccountType: AccountLegalType;
  currentClientEmail: string;
  isAlphaAlreadyMerged?: boolean;
  onApproveAlphaMergeIntoAdam: (payload: {
    familyName: string;
    subRootName: string;
    motherTribeName: string;
    approveSources: boolean;
    isAdamEnrichmentOnly?: boolean;
    addedVerifiedSources?: string[];
    addedSiblingBranches?: string[];
    addedNotables?: string[];
    addedLocations?: string[];
  }) => void;
  onPreviewClientOrder: (order: {
    firstName: string;
    fatherName: string;
    grandfatherName: string;
    familyName: string;
    originCountry: string;
    originRegion: string;
    accountType: AccountLegalType;
    stateMode: DashboardStateMode;
    email: string;
  }) => void;
  onManualUpgradeActiveClient: (
    nextMode: DashboardStateMode,
    nextRole?: AccountLegalType
  ) => void;
  onBackToPlatform: () => void;
}

const TEAM_SESSION_KEY = 'juthori_team_authenticated_session';
const TEAM_LAST_LOGIN_TS_KEY = 'juthori_team_last_login_timestamp';
const CMS_PAGE_SIZE = 10;

function normalizeCmsArabicText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

function getCmsArticleSortTimestamp(article: KnowledgeArticleRecord): number {
  const pubRaw = (article.publishDate || '').trim();
  const createdRaw = (article.createdAt || article.updatedAt || '').trim();
  const pubTs = pubRaw ? Date.parse(pubRaw) : NaN;
  const createdTs = createdRaw ? Date.parse(createdRaw) : NaN;
  if (!Number.isNaN(pubTs)) {
    // Use publishDate as primary day key, and createdAt time-of-day/timestamp as tiebreaker
    return pubTs + (Number.isNaN(createdTs) ? 0 : (createdTs % 86400000) / 100000);
  }
  if (!Number.isNaN(createdTs)) return createdTs;
  return 0;
}

const CMS_COUNTRY_NAMES_NORMALIZED = new Set(
  [
    'السعودية',
    'المملكة العربية السعودية',
    'العراق',
    'مصر',
    'سوريا',
    'سورية',
    'الأردن',
    'فلسطين',
    'لبنان',
    'الكويت',
    'قطر',
    'البحرين',
    'الإمارات',
    'الإمارات العربية المتحدة',
    'عمان',
    'سلطنة عمان',
    'اليمن',
    'المغرب',
    'الجزائر',
    'تونس',
    'ليبيا',
    'السودان',
    'موريتانيا',
    'الصومال',
    'جيبوتي',
    'جزر القمر',
    'الأحواز',
    'الشام',
    'بلاد الشام',
    'الحجاز',
    'نجد',
    'الخليج',
    'الخليج العربي',
    'المغرب العربي',
    'الأندلس',
    'تركيا',
    'إيران',
    'الهند',
    'باكستان',
    'أفغانستان',
    'إندونيسيا',
    'ماليزيا',
    'أمريكا',
    'الولايات المتحدة',
    'بريطانيا',
    'فرنسا',
    'ألمانيا',
    'إسبانيا',
    'إيطاليا',
    'كندا',
    'أستراليا',
    'روسيا',
    'الصين',
    'اليابان',
    'البرازيل',
    'الأرجنتين',
    'السويد',
    'هولندا',
    'بلجيكا',
    'النمسا',
    'سويسرا',
    'اليونان',
    'قبرص',
    'تشاد',
    'النيجر',
    'مالي',
    'السنغال',
    'إثيوبيا',
    'إريتريا',
    'كينيا',
    'تنزانيا',
    'نيجيريا',
    'جنوب أفريقيا',
    'مالطا',
    'صقلية',
    'أذربيجان',
    'أوزبكستان',
  ].map(normalizeCmsArabicText)
);

const CMS_BASE_THEMATIC_SUBFILTERS = new Set(
  Object.values(KNOWLEDGE_BASE_SECTIONS)
    .flatMap((cfg) => cfg.baseFilters || [])
    .map(normalizeCmsArabicText)
);

function isCmsCountrySubSection(
  label: string,
  allArticles: KnowledgeArticleRecord[]
): boolean {
  const norm = normalizeCmsArabicText(label);
  if (!norm || norm === normalizeCmsArabicText('عام')) return false;
  if (CMS_COUNTRY_NAMES_NORMALIZED.has(norm)) return true;
  if (CMS_BASE_THEMATIC_SUBFILTERS.has(norm)) return false;
  // Any custom sub-filter used exclusively inside "الروايات والذاكرة" represents a country/region
  const matchingArticles = allArticles.filter(
    (art) => normalizeCmsArabicText(art.filter || '') === norm
  );
  if (
    matchingArticles.length > 0 &&
    matchingArticles.every(
      (art) => (art.section || 'الروايات والذاكرة') === 'الروايات والذاكرة'
    )
  ) {
    return true;
  }
  return false;
}

function buildCmsPaginationRange(
  currentPage: number,
  totalPages: number
): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

const ALL_TEAM_ROLES: TeamRoleType[] = [...OFFICIAL_ROLE_TITLES];

function normalizeTeamRoleAlias(role?: string | null): TeamRoleType {
  return normalizeRole(role);
}

function getAllowedTabsForRole(role: TeamRoleType | string): AdminModuleTab[] {
  switch (normalizeTeamRoleAlias(role)) {
    case 'المدير العام':
    case 'المايسترو':
    case 'مدير عام':
      return [
        'command_hub',
        'orders_support',
        'marketing_growth',
        'partnerships_licensing',
        'accounting_management',
        'compliance_management',
        'knowledge_cms',
        'research_studio',
        'central_library',
        'lake4_harvest_mine',
        'adam_tree_management',
        'maestro_sovereign_approval',
        'direct_search_inspection',
        'executive_reports',
        'cybersecurity_assets',
        'stats_team_audit',
        'users_rbac',
        'kashafi_studio',
      ];
    case 'مدير الشئون القانونية':
      return ['command_hub', 'compliance_management'];
    case 'مدير التسويق':
      return ['command_hub', 'marketing_growth'];
    case 'مدير العلاقات العامة':
    case 'مدير الشراكات والتراخيص':
      return ['command_hub', 'partnerships_licensing'];
    case 'مدير الأمن السيبراني':
      return ['command_hub', 'cybersecurity_assets', 'stats_team_audit'];
    case 'أمين المكتبة':
      return ['command_hub', 'central_library'];
    case 'مدير البحوث':
      return [
        'command_hub',
        'research_studio',
        'lake4_harvest_mine',
        'adam_tree_management',
      ];
    case 'باحث مختص':
      return ['command_hub', 'research_studio', 'lake4_harvest_mine'];
    case 'مدير المحاسبة':
      return ['command_hub', 'accounting_management'];
    case 'مدير إدارة الطلبات وخدمة العملاء':
      return ['command_hub', 'orders_support'];
    case 'مدير تحرير المركز المعرفي':
      return ['command_hub', 'knowledge_cms'];
  }
}

function normalizeFamilyMatchKey(raw?: string): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/^(عائلة|أسرة|آل|ال)\s+/u, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function formatShortArabicDate(raw?: string): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  try {
    return d.toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function formatArabicLoginTimestamp(date: Date = new Date()): string {
  try {
    return date.toLocaleString('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return date.toLocaleString();
  }
}

export const AdminStaffPortal: React.FC<AdminStaffPortalProps> = ({
  currentClientResult,
  currentClientStateMode,
  currentClientAccountType,
  isAlphaAlreadyMerged = false,
  onApproveAlphaMergeIntoAdam,
  onPreviewClientOrder,
  onManualUpgradeActiveClient,
  onBackToPlatform,
}) => {
  // 1. Authenticated /Team Staff State
  const [loggedInMember, setLoggedInMember] = useState<TeamMemberRecord | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = sessionStorage.getItem(TEAM_SESSION_KEY);
      if (!saved) return null;
      const parsed = JSON.parse(saved) as TeamMemberRecord;
      return { ...parsed, role: normalizeRole(parsed.role) };
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (loggedInMember) {
      setActiveAuditActor({
        uid: loggedInMember.id,
        displayName: loggedInMember.name,
        email: loggedInMember.email,
        role: normalizeRole(loggedInMember.role),
      });
    } else {
      clearActiveAuditActor();
    }
  }, [loggedInMember]);

  const [lastLoginTimestamp, setLastLoginTimestamp] = useState<string>(() => {
    if (typeof window === 'undefined') return formatArabicLoginTimestamp();
    try {
      const savedTs = localStorage.getItem(TEAM_LAST_LOGIN_TS_KEY);
      if (savedTs) return savedTs;
      const nowStr = formatArabicLoginTimestamp();
      localStorage.setItem(TEAM_LAST_LOGIN_TS_KEY, nowStr);
      return nowStr;
    } catch {
      return formatArabicLoginTimestamp();
    }
  });

  const [previewRoleOverride, setPreviewRoleOverride] =
    useState<TeamRoleType | null>(null);

  const [wisdomLoginOffset, setWisdomLoginOffset] = useState<number>(() =>
    getOrAdvanceSessionWisdomCounter()
  );

  const activeWisdomQuote = useMemo(
    () => getDailyAndLoginWisdomQuote(wisdomLoginOffset),
    [wisdomLoginOffset]
  );

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // 2. Active Module Tab (governed strictly by RBAC, defaults to 'command_hub')
  const effectiveActiveRole: TeamRoleType | null = loggedInMember
    ? isSovereignExecutiveRole(loggedInMember.role) && previewRoleOverride
      ? previewRoleOverride
      : normalizeRole(loggedInMember.role)
    : null;

  const allowedTabs = useMemo<AdminModuleTab[]>(
    () => (effectiveActiveRole ? getAllowedTabsForRole(effectiveActiveRole) : []),
    [effectiveActiveRole]
  );

  const [activeTab, setActiveTab] = useState<AdminModuleTab>(() => {
    if (!loggedInMember) return 'command_hub';
    const norm = normalizeTeamRoleAlias(loggedInMember.role);
    if (norm === 'أمين المكتبة') return 'central_library';
    if (norm === 'مدير المحاسبة') return 'accounting_management';
    if (norm === 'مدير الشئون القانونية') return 'compliance_management';
    if (norm === 'مدير التسويق') return 'marketing_growth';
    if (norm === 'مدير العلاقات العامة') return 'partnerships_licensing';
    if (norm === 'مدير الأمن السيبراني') return 'cybersecurity_assets';
    return 'command_hub';
  });

  useEffect(() => {
    if (effectiveActiveRole) {
      const allowed = getAllowedTabsForRole(effectiveActiveRole);
      if (!allowed.includes(activeTab)) {
        const norm = normalizeTeamRoleAlias(effectiveActiveRole);
        setActiveTab(
          norm === 'أمين المكتبة'
            ? 'central_library'
            : norm === 'مدير المحاسبة'
            ? 'accounting_management'
            : norm === 'مدير الشئون القانونية'
            ? 'compliance_management'
            : norm === 'مدير التسويق'
            ? 'marketing_growth'
            : norm === 'مدير العلاقات العامة'
            ? 'partnerships_licensing'
            : norm === 'مدير الأمن السيبراني'
            ? 'cybersecurity_assets'
            : 'command_hub'
        );
      }
    }
  }, [effectiveActiveRole, activeTab]);

  // 3. Firebase Live Data Collections (Zero Mock Data)
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [staffList, setStaffList] = useState<TeamMemberRecord[]>([
    FOUNDING_MAESTRO_MEMBER,
    DEFAULT_LIBRARIAN_MEMBER,
    DEFAULT_RESEARCH_MANAGER_MEMBER,
    DEFAULT_SPECIALIST_RESEARCHER_MEMBER,
  ]);
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [charterRequests, setCharterRequests] = useState<CharterRequestRecord[]>([]);
  const [legalAuditTrailList, setLegalAuditTrailList] = useState<
    LegalAuditTrailEntry[]
  >([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicketRecord[]>([]);
  const [knowledgeArticles, setKnowledgeArticles] = useState<KnowledgeArticleRecord[]>(
    []
  );
  const [researchTicketsCount, setResearchTicketsCount] = useState(0);
  const [kashafiOpenOrdersCount, setKashafiOpenOrdersCount] = useState(0);
  const [isServerInspectorOpen, setIsServerInspectorOpen] = useState(false);
  const [researchTicketsList, setResearchTicketsList] = useState<
    ResearchTicketData[]
  >([]);
  const [focusedResearchTicketId, setFocusedResearchTicketId] = useState<
    string | null
  >(null);
  const [cmsFilterMode, setCmsFilterMode] = useState<
    'all' | 'needs_work' | 'mine'
  >('all');
  const [cmsSearchQuery, setCmsSearchQuery] = useState('');
  const [cmsTypeFilter, setCmsTypeFilter] = useState<'ALL' | KnowledgeContentType>(
    'ALL'
  );
  const [cmsSectionFilter, setCmsSectionFilter] = useState<string>('ALL');
  const [cmsSubFilter, setCmsSubFilter] = useState<string>('ALL');
  const [cmsStatusFilter, setCmsStatusFilter] = useState<
    'ALL' | 'published' | 'draft'
  >('ALL');
  const [cmsAuthorFilter, setCmsAuthorFilter] = useState<string>('ALL');
  const [cmsEditorFilter, setCmsEditorFilter] = useState<string>('ALL');
  const [cmsDateFilter, setCmsDateFilter] = useState<string>('');
  const [cmsSortOrder, setCmsSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [cmsCurrentPage, setCmsCurrentPage] = useState<number>(1);
  const [pendingDeleteArticle, setPendingDeleteArticle] =
    useState<KnowledgeArticleRecord | null>(null);
  const [isDeletingArticle, setIsDeletingArticle] = useState<boolean>(false);
  const [featuredHomeArticleIds, setFeaturedHomeArticleIds] = useState<string[]>([]);
  const [savingFeaturedArticleId, setSavingFeaturedArticleId] = useState<string | null>(
    null
  );
  const cmsCardTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCmsCurrentPage(1);
  }, [
    cmsFilterMode,
    cmsSearchQuery,
    cmsTypeFilter,
    cmsSectionFilter,
    cmsSubFilter,
    cmsStatusFilter,
    cmsAuthorFilter,
    cmsEditorFilter,
    cmsDateFilter,
    cmsSortOrder,
  ]);

  const resetAllCmsFilters = () => {
    setCmsFilterMode('all');
    setCmsSearchQuery('');
    setCmsTypeFilter('ALL');
    setCmsSectionFilter('ALL');
    setCmsSubFilter('ALL');
    setCmsStatusFilter('ALL');
    setCmsAuthorFilter('ALL');
    setCmsEditorFilter('ALL');
    setCmsDateFilter('');
    setCmsSortOrder('newest');
    setCmsCurrentPage(1);
  };

  // Toast feedback
  const [toastBanner, setToastBanner] = useState<string | null>(null);
  const triggerToast = (msg: string) => {
    setToastBanner(msg);
    setTimeout(() => setToastBanner(null), 5000);
  };

  // Exclusive Maestro Sovereign Approval live pending counter
  const [pendingSovereignAdamCount, setPendingSovereignAdamCount] =
    useState<number>(0);

  // Live Data Lake 4 Automated Harvest Mine stats for Command Hub card
  const [lake4Stats, setLake4Stats] = useState<Lake4FactoryStats>(
    EMPTY_LAKE4_STATS
  );

  useEffect(() => {
    let active = true;
    const syncPendingSovereignCount = async () => {
      try {
        const [stagingList, lake3Res, lake4Res] = await Promise.all([
          fetchAdamStagingProposals().catch(() => []),
          fetchLake3WorkbenchQueue({
            status: 'PENDING_SOVEREIGN_APPROVAL',
          }).catch(() => null),
          fetchLake4Stats().catch(() => null),
        ]);
        if (!active) return;
        const stagingPending = stagingList.filter(
          (p) => p.status === 'pending_maestro'
        ).length;
        const lake3Pending = lake3Res?.ok
          ? lake3Res.counts.pending_sovereign_approval
          : 0;
        setPendingSovereignAdamCount(stagingPending + lake3Pending);
        if (lake4Res?.ok && lake4Res.stats) {
          setLake4Stats(lake4Res.stats);
        }
      } catch {
        // Ignore offline errors
      }
    };
    void syncPendingSovereignCount();
    const onSync = () => {
      void syncPendingSovereignCount();
    };
    window.addEventListener(ADAM_STAGING_SYNC_EVENT, onSync);
    window.addEventListener(LAKE3_WORKBENCH_SYNC_EVENT, onSync);
    window.addEventListener(LAKE4_HARVEST_SYNC_EVENT, onSync);
    return () => {
      active = false;
      window.removeEventListener(ADAM_STAGING_SYNC_EVENT, onSync);
      window.removeEventListener(LAKE3_WORKBENCH_SYNC_EVENT, onSync);
      window.removeEventListener(LAKE4_HARVEST_SYNC_EVENT, onSync);
    };
  }, [loggedInMember]);

  const [accountingEntriesCount, setAccountingEntriesCount] = useState<
    number | null
  >(null);

  useEffect(() => {
    if (!loggedInMember || !isAccountingAuthorizedRole(effectiveActiveRole)) {
      return;
    }
    let cancelled = false;
    const syncAccountingCount = async () => {
      try {
        const res = await fetchAccountingEntries();
        if (!cancelled && res.ok) {
          setAccountingEntriesCount(res.summary.total_count);
        }
      } catch {
        // Non-fatal background counter sync
      }
    };
    void syncAccountingCount();
    const onAccountingSync = () => {
      void syncAccountingCount();
    };
    window.addEventListener(ACCOUNTING_SYNC_EVENT, onAccountingSync);
    return () => {
      cancelled = true;
      window.removeEventListener(ACCOUNTING_SYNC_EVENT, onAccountingSync);
    };
  }, [loggedInMember, effectiveActiveRole]);

  // Compliance Live Summary Counter + Staff Mandatory NDA & Service Gate
  const [complianceStats, setComplianceStats] = useState<{
    activeContractsCount: number;
    totalVerifiedConsents: number;
    gdprConsentsCount: number;
    signedStaffIdentities: string[];
  }>({
    activeContractsCount: 9,
    totalVerifiedConsents: 0,
    gdprConsentsCount: 0,
    signedStaffIdentities: [],
  });

  // Stage 11 Enterprise Expansion Live Hub Counters (Marketing, Partnerships, Cybersecurity)
  const [enterpriseHubStats, setEnterpriseHubStats] = useState<{
    marketingCampaignsCount: number;
    marketingRoas: number;
    partnershipsActiveB2b: number;
    partnershipsManuscripts: number;
    cyberTodaySigned: boolean;
    cyberBackupsCount: number;
  }>({
    marketingCampaignsCount: 0,
    marketingRoas: 0,
    partnershipsActiveB2b: 0,
    partnershipsManuscripts: 0,
    cyberTodaySigned: false,
    cyberBackupsCount: 0,
  });

  useEffect(() => {
    if (!loggedInMember) return;
    const roleNorm = normalizeTeamRoleAlias(effectiveActiveRole || loggedInMember.role);
    const canSeeMarketing =
      isSovereignExecutiveRole(roleNorm) ||
      roleNorm === 'مدير التسويق';
    const canSeePartnerships =
      isSovereignExecutiveRole(roleNorm) ||
      roleNorm === 'مدير العلاقات العامة';
    const canSeeCyber =
      isSovereignExecutiveRole(roleNorm) ||
      roleNorm === 'مدير الأمن السيبراني';
    if (!canSeeMarketing && !canSeePartnerships && !canSeeCyber) return;

    let cancelled = false;
    const syncEnterpriseCounters = async () => {
      try {
        const [mkt, prt, cyb] = await Promise.all([
          canSeeMarketing ? fetchMarketingOverview().catch(() => null) : Promise.resolve(null),
          canSeePartnerships ? fetchPartnershipsOverview().catch(() => null) : Promise.resolve(null),
          canSeeCyber ? fetchCybersecurityOverview().catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        setEnterpriseHubStats((prev) => ({
          marketingCampaignsCount: mkt ? mkt.campaigns.length : prev.marketingCampaignsCount,
          marketingRoas: mkt ? mkt.economics.roas_multiplier : prev.marketingRoas,
          partnershipsActiveB2b: prt ? prt.summary.active_b2b_licenses : prev.partnershipsActiveB2b,
          partnershipsManuscripts: prt ? prt.summary.manuscripts_ingested_total : prev.partnershipsManuscripts,
          cyberTodaySigned: cyb ? cyb.today_checklist_signed : prev.cyberTodaySigned,
          cyberBackupsCount: cyb ? cyb.backups.length : prev.cyberBackupsCount,
        }));
      } catch {
        // Non-fatal background sync
      }
    };
    void syncEnterpriseCounters();
    const onEnterpriseSync = () => {
      void syncEnterpriseCounters();
    };
    window.addEventListener(ENTERPRISE_EXPANSION_SYNC_EVENT, onEnterpriseSync);
    return () => {
      cancelled = true;
      window.removeEventListener(ENTERPRISE_EXPANSION_SYNC_EVENT, onEnterpriseSync);
    };
  }, [loggedInMember, effectiveActiveRole]);

  const [staffGateStatus, setStaffGateStatus] =
    useState<StaffComplianceGateStatus | null>(null);

  const recheckStaffGate = useCallback(async () => {
    if (!loggedInMember) {
      setStaffGateStatus(null);
      return;
    }
    const normalizedRole = normalizeTeamRoleAlias(loggedInMember.role);
    // Only General Manager (`المدير العام`) is exempt from signing; Maestro signs inline inside Compliance without being locked out
    if (isExemptFromStaffSigning(normalizedRole)) {
      setStaffGateStatus(null);
      return;
    }
    try {
      const status = await checkStaffMemberComplianceStatus({
        id: loggedInMember.id,
        email: loggedInMember.email,
        role: normalizedRole,
      });
      setStaffGateStatus(status);
    } catch {
      // Non-fatal check failure
    }
  }, [loggedInMember]);

  useEffect(() => {
    void recheckStaffGate();
  }, [recheckStaffGate]);

  useEffect(() => {
    if (
      !loggedInMember ||
      (!isComplianceAuthorizedRole(loggedInMember.role) &&
        !isComplianceAuthorizedRole(effectiveActiveRole))
    ) {
      return;
    }
    let cancelled = false;
    const syncComplianceStats = async () => {
      try {
        const [docs, logs, cookieLogs] = await Promise.all([
          fetchAllLegalDocuments({
            autoSeedIfEmpty: true,
            actorName: loggedInMember.name,
            actorRole: loggedInMember.role,
          }),
          fetchAllComplianceConsentLogs({ maxDocs: 400 }),
          fetchAllCookieConsentLogs().catch(() => []),
        ]);
        const serviceSignedSet = new Set<string>();
        const ndaSignedSet = new Set<string>();
        for (const log of logs) {
          const emailKey = (log.userEmail || '').trim().toLowerCase();
          const idKey = (log.userId || '').trim().toLowerCase();
          if (log.docCode === 'staff_service_agreement') {
            if (emailKey) serviceSignedSet.add(emailKey);
            if (idKey) serviceSignedSet.add(idKey);
          } else if (log.docCode === 'staff_nda') {
            if (emailKey) ndaSignedSet.add(emailKey);
            if (idKey) ndaSignedSet.add(idKey);
          }
        }
        const fullySignedIdentities = Array.from(serviceSignedSet).filter((k) =>
          ndaSignedSet.has(k)
        );
        if (!cancelled) {
          setComplianceStats({
            activeContractsCount: docs.length || 9,
            totalVerifiedConsents: logs.length,
            gdprConsentsCount: cookieLogs.length,
            signedStaffIdentities: fullySignedIdentities,
          });
        }
      } catch {
        // Non-fatal background compliance summary sync
      }
    };
    void syncComplianceStats();
    const onComplianceSync = () => {
      void syncComplianceStats();
    };
    window.addEventListener(COMPLIANCE_SYNC_EVENT, onComplianceSync);
    return () => {
      cancelled = true;
      window.removeEventListener(COMPLIANCE_SYNC_EVENT, onComplianceSync);
    };
  }, [loggedInMember, effectiveActiveRole]);

  // Load real data from Firebase when authenticated (non-blocking bootstrap)
  const refreshAllFirebaseData = async () => {
    if (!loggedInMember) return;
    setIsLoadingData(true);
    try {
      await ensureActiveStaffMirrorAuthSession(loggedInMember).catch(() => false);
      bootstrapJuthoriFirestoreDatabase().catch(() => {});
      const [
        fetchedStaff,
        fetchedOrders,
        fetchedCharters,
        fetchedSupport,
        fetchedArticles,
        fetchedFeaturedHomeIds,
        fetchedResearchTickets,
        fetchedAuditTrail,
        fetchedKashafiOrders,
      ] = await Promise.all([
        fetchUnifiedStaffMembers(),
        fetchAllCustomerOrdersFromFirebase(),
        fetchCharterRequestsFromFirebase(),
        fetchSupportTicketsFromFirebase(),
        fetchKnowledgeArticlesFromFirebase(),
        fetchHomepageFeaturedArticleIds().catch(() => []),
        fetchAllResearchTicketsForStaff(),
        fetchAllLegalAuditTrailForStaff(),
        fetchAllKashafiOrdersForStaff().catch(() => []),
      ]);

      setStaffList(fetchedStaff);
      setOrders(fetchedOrders);
      setCharterRequests(fetchedCharters);
      setSupportTickets(fetchedSupport);
      setKnowledgeArticles(fetchedArticles);
      setFeaturedHomeArticleIds(fetchedFeaturedHomeIds);
      setResearchTicketsCount(fetchedResearchTickets.length);
      setKashafiOpenOrdersCount(
        fetchedKashafiOrders.filter(
          (o) => o.status === 'NEW' || o.status === 'IN_PROGRESS'
        ).length
      );
      setResearchTicketsList(fetchedResearchTickets);
      setLegalAuditTrailList(fetchedAuditTrail);

      // Silent one-time background migration for legacy "باقي الدول" records -> "بقية العالم"
      if (loggedInMember && isSovereignExecutiveRole(loggedInMember.role)) {
        void migrateLegacyRestOfWorldCountryInFirestore().catch(() => {});
      }
    } catch (err) {
      console.warn('[AdminStaffPortal] refresh warning:', err);
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    fetchUnifiedStaffMembers()
      .then((fetched) => {
        if (fetched && fetched.length > 0) {
          setStaffList(fetched);
        }
      })
      .catch(() => {});
  }, []);

  const [liveBillingSummary, setLiveBillingSummary] =
    useState<AdminBillingLedgerSummary | null>(null);
  const [liveBillingRows, setLiveBillingRows] = useState<AdminBillingLedgerRow[]>([]);
  const [isRefreshingBillingLedger, setIsRefreshingBillingLedger] = useState(false);
  const [ordersWorkspaceTab, setOrdersWorkspaceTab] = useState<
    'orders_subs' | 'billing_ledger' | 'charters_support'
  >('orders_subs');

  const syncLiveBillingLedger = useCallback(async () => {
    setIsRefreshingBillingLedger(true);
    try {
      const res = await fetchAdminBillingLedger();
      if (res.ok) {
        setLiveBillingSummary(res.summary);
        const mergedRows =
          res.subscribers && res.subscribers.length > 0
            ? res.subscribers
            : res.rows;
        setLiveBillingRows(mergedRows);
      }
    } catch {
      // Non-fatal: keep last synced snapshot
    } finally {
      setIsRefreshingBillingLedger(false);
    }
  }, []);

  const handleEmbeddedLedgerLoaded = useCallback(
    (payload: {
      summary: AdminBillingLedgerSummary;
      rows: AdminBillingLedgerRow[];
      recentTransactions: AdminBillingLedgerRow[];
    }) => {
      setLiveBillingSummary(payload.summary);
      setLiveBillingRows(
        payload.rows.length > 0 ? payload.rows : payload.recentTransactions
      );
    },
    []
  );

  useEffect(() => {
    if (loggedInMember) {
      refreshAllFirebaseData();
      void syncLiveBillingLedger();
    }
  }, [loggedInMember, syncLiveBillingLedger]);

  useEffect(() => {
    if (
      loggedInMember &&
      (activeTab === 'command_hub' ||
        activeTab === 'orders_support' ||
        activeTab === 'research_studio' ||
        activeTab === 'billing_subscriptions' ||
        activeTab === 'executive_reports')
    ) {
      void syncLiveBillingLedger();
      ensureActiveStaffMirrorAuthSession(loggedInMember)
        .catch(() => false)
        .then(() =>
          Promise.all([
            fetchAllResearchTicketsForStaff(),
            fetchAllCustomerOrdersFromFirebase(),
          ])
        )
        .then(([list, refreshedOrders]) => {
          setResearchTicketsCount(list.length);
          setResearchTicketsList(list);
          setOrders(refreshedOrders);
        })
        .catch(() => {});
    }
  }, [loggedInMember, activeTab, syncLiveBillingLedger]);

  // 4. Add / Invite Team Member Modal State (in لوحة إدارة المستخدمين)
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<TeamRoleType>('مدير البحوث');
  const [newStaffJurisdiction, setNewStaffJurisdiction] =
    useState<ResearcherJurisdictionScope>({
      ...DEFAULT_FULL_JURISDICTION_SCOPE,
    });
  const [isAddingStaff, setIsAddingStaff] = useState(false);
  const [addStaffError, setAddStaffError] = useState<string | null>(null);

  // Edit Jurisdiction Modal State for existing Research Manager accounts
  const [editingJurisdictionMember, setEditingJurisdictionMember] =
    useState<TeamMemberRecord | null>(null);
  const [editingJurisdictionDraft, setEditingJurisdictionDraft] =
    useState<ResearcherJurisdictionScope>({
      ...DEFAULT_FULL_JURISDICTION_SCOPE,
    });
  const [isSavingJurisdiction, setIsSavingJurisdiction] = useState(false);

  // Bootstrap any existing active مدير البحوث without saved jurisdiction scope -> full scope & sync to server
  const bootstrappedResearchManagersRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!loggedInMember || staffList.length === 0) return;
    const unbootstrapped = staffList.filter(
      (m) =>
        isResearchManagerRole(m.role) &&
        !bootstrappedResearchManagersRef.current.has(m.id)
    );
    if (unbootstrapped.length === 0) return;
    unbootstrapped.forEach((m) =>
      bootstrappedResearchManagersRef.current.add(m.id)
    );
    void initializeExistingResearchManagersJurisdiction(
      unbootstrapped,
      (updatedMember) => {
        setStaffList((prev) =>
          prev.map((item) =>
            item.id === updatedMember.id
              ? { ...item, jurisdictionScope: updatedMember.jurisdictionScope }
              : item
          )
        );
      }
    );
  }, [loggedInMember, staffList]);

  // 5. Orders & Support Filtering State
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [orderFilterMatch, setOrderFilterMatch] = useState<string>('ALL');
  const [selectedOrderForModal, setSelectedOrderForModal] =
    useState<CustomerOrderRecord | null>(null);

  // 6. Knowledge Center CMS Modal & Form State
  const [isArticleModalOpen, setIsArticleModalOpen] = useState(false);
  const [articleModalTab, setArticleModalTab] = useState<'edit' | 'preview'>('edit');
  const [previewKnowledgeCenter, setPreviewKnowledgeCenter] = useState(false);

  // Always start from the very top when opening any Admin tab or switching login/preview state
  useEffect(() => {
    forceScrollToTop({ blurActive: true });
  }, [activeTab, loggedInMember, previewKnowledgeCenter]);
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [articleTitle, setArticleTitle] = useState('');
  const [articleType, setArticleType] = useState<KnowledgeContentType>('مقال');
  const [articleSection, setArticleSection] = useState<string>('الروايات والذاكرة');
  const [articleFilter, setArticleFilter] = useState<string>('عام');
  const [customArticleFilter, setCustomArticleFilter] = useState<string>('');
  const [articleDescription, setArticleDescription] = useState('');
  const [articleContent, setArticleContent] = useState('');
  const [articleAuthor, setArticleAuthor] = useState('');
  const [articleEditor, setArticleEditor] = useState('');
  const [articlePublishDate, setArticlePublishDate] = useState(
    () => new Date().toISOString().split('T')[0]
  );
  const [articleCoverImageUrl, setArticleCoverImageUrl] = useState('');
  const [articleCoverTextOverlay, setArticleCoverTextOverlay] = useState('');
  const [articleImageCaption, setArticleImageCaption] = useState('');
  const [articleImageCopyright, setArticleImageCopyright] = useState('');
  const [articleVideoUrl, setArticleVideoUrl] = useState('');
  const [articleDuration, setArticleDuration] = useState('');
  const [articleStatus, setArticleStatus] = useState<'published' | 'draft'>('published');
  const [isSavingArticle, setIsSavingArticle] = useState(false);
  const [isUploadingCoverImage, setIsUploadingCoverImage] = useState(false);
  const [isUploadingInlineImage, setIsUploadingInlineImage] = useState(false);

  // Rich Text Editor refs & inline insertion helpers
  const richEditorRef = useRef<HTMLDivElement | null>(null);
  const inlineImageInputRef = useRef<HTMLInputElement | null>(null);
  const [showInlineLinkInput, setShowInlineLinkInput] = useState(false);
  const [inlineLinkUrl, setInlineLinkUrl] = useState('');
  const [inlineLinkText, setInlineLinkText] = useState('');
  const [showInlineImageUrlInput, setShowInlineImageUrlInput] = useState(false);
  const [inlineImageUrl, setInlineImageUrl] = useState('');

  const syncEditorContentToState = () => {
    if (richEditorRef.current) {
      setArticleContent(richEditorRef.current.innerHTML);
    }
  };

  const setEditorHtml = (html: string) => {
    setArticleContent(html);
    if (richEditorRef.current) {
      richEditorRef.current.innerHTML = html;
    }
  };

  const execEditorCommand = (command: string, value?: string) => {
    if (!richEditorRef.current) return;
    richEditorRef.current.focus();
    try {
      document.execCommand(command, false, value);
    } catch {
      // Ignore unsupported execCommand
    }
    syncEditorContentToState();
  };

  const insertHtmlAtCursor = (htmlSnippet: string) => {
    if (!richEditorRef.current) {
      setArticleContent((prev) => prev + htmlSnippet);
      return;
    }
    richEditorRef.current.focus();
    try {
      const inserted = document.execCommand('insertHTML', false, htmlSnippet);
      if (!inserted) {
        richEditorRef.current.innerHTML += htmlSnippet;
      }
    } catch {
      richEditorRef.current.innerHTML += htmlSnippet;
    }
    syncEditorContentToState();
  };

  const handleInlineEditorImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsUploadingInlineImage(true);
    try {
      const processed = await processAndUploadKnowledgeImage(file, 'inline');
      if (processed?.url) {
        insertHtmlAtCursor(
          `<figure style="margin: 20px auto; text-align: center; max-width: 100%;"><img src="${processed.url}" alt="صورة مرفقة" style="width: 100%; max-height: 480px; object-fit: contain; background: #F5F1E8; border-radius: 16px; border: 1px solid rgba(217,119,87,0.45); margin: 0 auto; display: block;" /></figure><p><br/></p>`
        );
        triggerToast('تم تحسين أبعاد الصورة وإدراجها داخل المقال بنجاح ✓');
      }
    } catch {
      triggerToast('تعذر معالجة الصورة المرفقة.');
    } finally {
      setIsUploadingInlineImage(false);
    }
  };

  const applyQuickArticleTemplate = (
    templateType: 'manuscript' | 'family_study' | 'dna_science' | 'event_news'
  ) => {
    const templates: Record<typeof templateType, string> = {
      manuscript: `<h3><strong>أولاً: التعريف بالمخطوطة ومصدرها التاريخي</strong></h3><p>اذكر اسم المخطوطة أو الوثيقة ومؤلفها وتاريخ نسخها ومكان حفظها...</p><blockquote style="border-right: 4px solid #D97757; background: #F5F1E8; padding: 12px 16px; margin: 14px 0; border-radius: 8px; font-style: italic;">«نص الاقتباس الموثق من المخطوطة مع الإشارة إلى رقم الجزء والصفحة»</blockquote><h3><strong>ثانياً: دلالات السلاسل النسبية الواردة</strong></h3><ul><li>العقد النسبية المحققة في الوثيقة:</li><li>المواطن التاريخية المذكورة:</li><li>تقاطع الرواية مع أمهات كتب الأنساب:</li></ul>`,
      family_study: `<h3><strong>أولاً: الجذور التاريخية والموطن الأصلي</strong></h3><p>نبذة موثقة عن أصول الأسرة أو القبيلة ومنازلها التاريخية...</p><h3><strong>ثانياً: عمود النسب والفرع الجامع</strong></h3><p>بيان اتصال الفرع بالجذر القبلي الأعلى وفق المصادر المحققة...</p><h3><strong>ثالثاً: أبرز الأعلام والمراجع المعتمدة</strong></h3><ul><li>المصدر الأول: اسم الكتاب — المؤلف (ج/ص)</li><li>المصدر الثاني: الوثائق والمشجرات المحفوظة</li></ul>`,
      dna_science: `<h3><strong>مقدمة علمية</strong></h3><p>استعراض منهجي لأدوات التوثيق الرقمي وتكاملها مع المشجرات التاريخية...</p><h3><strong>النتائج والضوابط المنهجية</strong></h3><ul><li>أهمية الوثيقة المكتوبة كأصل في إثبات النسب</li><li>دور قواعد البيانات العلائقية في فهرسة البطون والفروع</li></ul>`,
      event_news: `<h3><strong>تفاصيل الحدث / المبادرة الثقافية</strong></h3><p>ملخص الخبر أو الندوة العلمية وتاريخ ومكان انعقادها...</p><h3><strong>أبرز التوصيات والمخرجات</strong></h3><ul><li>التوصية الأولى:</li><li>التوصية الثانية:</li></ul>`,
    };
    const nextHtml = templates[templateType];
    setEditorHtml(
      articleContent.trim() ? `${articleContent}<hr/>${nextHtml}` : nextHtml
    );
  };

  const extractPlainTextFromHtml = (html: string): string => {
    return html
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  // Shared live editorial rigor rubric (30% text richness, 25% verified references, 15% structure, 15% cover/media, 15% summary)
  const computeArticleRigorScore = (input: {
    type?: string;
    content?: string;
    description?: string;
    summary?: string;
    coverImageUrl?: string;
    videoUrl?: string;
  }) => {
    const rawHtml = input.content || '';
    const plain = extractPlainTextFromHtml(rawHtml);
    const wordCount = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
    const isVideo = input.type === 'فيديو';

    // 1) Text richness / media core (30%)
    const textPoints = isVideo
      ? ((input.videoUrl || '').trim() ? 20 : 0) +
        Math.round((Math.min(wordCount, 150) / 150) * 10)
      : Math.round((Math.min(wordCount, 500) / 500) * 30);

    // 2) Verified references / citations (25%)
    const referencePattern =
      /(المصدر|المراجع|مرجع|مخطوط|وثيقة|الوثائق|تحقيق|جمهرة|الأنساب|نهاية الأرب|ديوان|كتاب|تاريخ|موسوعة|سجل|صـ|ج\/|\[[0-9٠-٩]+\])/g;
    const refMatches = plain.match(referencePattern) || [];
    const hasLinkOrQuote = /<a\s+[^>]*href=|<blockquote|<cite/i.test(rawHtml);
    const referencePoints =
      refMatches.length >= 2 || (refMatches.length >= 1 && hasLinkOrQuote)
        ? 25
        : refMatches.length === 1 || hasLinkOrQuote
          ? 15
          : 0;

    // 3) Structural headings / formatting (15%)
    const hasHeading = /<h[2-4][\s>]/i.test(rawHtml);
    const hasList = /<(ul|ol|li)[\s>]/i.test(rawHtml);
    const paragraphCount = (rawHtml.match(/<p[\s>]/gi) || []).length;
    const structurePoints =
      hasHeading || (hasList && paragraphCount >= 2)
        ? 15
        : hasList || paragraphCount >= 2
          ? 8
          : 0;

    // 4) Cover image or visual media (15%)
    const hasCover = Boolean(
      (input.coverImageUrl || '').trim() ||
        /<img\s+[^>]*src=/i.test(rawHtml) ||
        (isVideo && (input.videoUrl || '').trim())
    );
    const coverPoints = hasCover ? 15 : 0;

    // 5) Short description / summary completeness (15%)
    const summaryText = (input.description || input.summary || '').trim();
    const summaryPoints =
      summaryText.length >= 35 ? 15 : summaryText.length >= 15 ? 8 : 0;

    const score = Math.min(
      100,
      textPoints + referencePoints + structurePoints + coverPoints + summaryPoints
    );

    const missingParts: string[] = [];
    if (structurePoints < 15) missingParts.push('عنواناً فرعياً');
    if (referencePoints < 25) missingParts.push('إشارة مرجعية أو مصدراً');
    if (coverPoints < 15) missingParts.push('صورة غلاف');
    if (summaryPoints < 15) missingParts.push('ملخصاً تعريفياً وافياً');
    if (textPoints < 30) {
      missingParts.push(
        isVideo ? 'رابط الفيديو ونبذة تعريفية' : 'توسيع المتن إلى 500 كلمة'
      );
    }

    const hint =
      score >= 90
        ? 'مادة محكّمة ومكتملة الأركان وفق معيار التميز التحريري لجذوري ✦'
        : missingParts.length > 0
          ? `أضف ${missingParts.slice(0, 2).join(' و')} لرفع درجة الرصانة إلى معيار التميز ✦`
          : 'أكمل مراجعة الصياغة النهائية لبلوغ معيار التميز التحريري ✦';

    return {
      score,
      wordCount,
      textPoints,
      referencePoints,
      structurePoints,
      coverPoints,
      summaryPoints,
      hint,
    };
  };

  const editorWordCount = useMemo(() => {
    const plain = extractPlainTextFromHtml(articleContent);
    if (!plain) return 0;
    return plain.split(/\s+/).filter(Boolean).length;
  }, [articleContent]);

  const liveEditorRigor = useMemo(
    () =>
      computeArticleRigorScore({
        type: articleType,
        content: articleContent,
        description: articleDescription,
        coverImageUrl: articleCoverImageUrl,
        videoUrl: articleVideoUrl,
      }),
    [
      articleType,
      articleContent,
      articleDescription,
      articleCoverImageUrl,
      articleVideoUrl,
    ]
  );

  const openNewArticleModal = (preselectedSection?: string) => {
    const targetSection =
      preselectedSection && KNOWLEDGE_BASE_SECTIONS[preselectedSection]
        ? preselectedSection
        : 'الروايات والذاكرة';
    const defaultFilter =
      KNOWLEDGE_BASE_SECTIONS[targetSection]?.baseFilters?.[0] || 'عام';

    setEditingArticleId(null);
    setArticleModalTab('edit');
    setArticleTitle('');
    setArticleType('مقال');
    setArticleSection(targetSection);
    setArticleFilter(defaultFilter);
    setCustomArticleFilter('');
    setArticleDescription('');
    setArticleContent('');
    setArticleAuthor(loggedInMember?.name || '');
    setArticleEditor('');
    setArticlePublishDate(new Date().toISOString().split('T')[0]);
    setArticleCoverImageUrl('');
    setArticleCoverTextOverlay('');
    setArticleImageCaption('');
    setArticleImageCopyright('');
    setArticleVideoUrl('');
    setArticleDuration('');
    setArticleStatus('published');
    setShowInlineLinkInput(false);
    setShowInlineImageUrlInput(false);
    setIsArticleModalOpen(true);
    setTimeout(() => {
      if (richEditorRef.current) {
        richEditorRef.current.innerHTML = '';
      }
    }, 20);
  };

  const openEditArticleModal = (art: KnowledgeArticleRecord) => {
    const sec = art.section || 'الروايات والذاكرة';
    const baseFilters =
      KNOWLEDGE_BASE_SECTIONS[sec]?.baseFilters || ['عام'];
    const flt = art.filter || 'عام';
    const isCustom = !baseFilters.includes(flt);

    setEditingArticleId(art.id);
    setArticleModalTab('edit');
    setArticleTitle(art.title || '');
    setArticleType(art.type === 'فيديو' ? 'فيديو' : 'مقال');
    setArticleSection(sec);
    setArticleFilter(isCustom ? '__custom__' : flt);
    setCustomArticleFilter(isCustom ? flt : '');
    setArticleDescription(art.description || art.summary || '');
    setArticleContent(art.content || '');
    setArticleAuthor(art.author || art.authorName || '');
    setArticleEditor(art.editor || '');
    setArticlePublishDate(
      art.publishDate || new Date().toISOString().split('T')[0]
    );
    setArticleCoverImageUrl(art.coverImageUrl || '');
    setArticleCoverTextOverlay(art.coverTextOverlay || '');
    setArticleImageCaption(art.imageCaption || '');
    setArticleImageCopyright(art.imageCopyright || '');
    setArticleVideoUrl(art.videoUrl || '');
    setArticleDuration(art.duration || '');
    setArticleStatus(art.status || 'published');
    setShowInlineLinkInput(false);
    setShowInlineImageUrlInput(false);
    setIsArticleModalOpen(true);
    setTimeout(() => {
      if (richEditorRef.current) {
        richEditorRef.current.innerHTML = art.content || '';
      }
    }, 20);
  };

  const handleCoverImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsUploadingCoverImage(true);
    try {
      const standardizedCover = await processAndUploadKnowledgeImage(
        file,
        'cover'
      );
      if (standardizedCover?.url) {
        setArticleCoverImageUrl(standardizedCover.url);
        triggerToast(
          `تمت معايرة صورة الغلاف بالأبعاد القياسية (${standardizedCover.width}×${standardizedCover.height} · 16:9) بنجاح ✓`
        );
      }
    } catch {
      triggerToast('تعذر تحميل ومعالجة صورة الغلاف.');
    } finally {
      setIsUploadingCoverImage(false);
    }
  };

  // Handle /Team Staff Login — Immediate redirect to Command Hub without requiring refresh
  const handleTeamLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    blurActiveInputElement();
    setLoginError(null);
    const cleanEmail = loginEmail.trim().toLowerCase();
    const cleanPass = loginPassword.trim();
    if (!cleanEmail || !cleanPass) {
      setLoginError('يرجى إدخال البريد الإلكتروني وكلمة المرور الخاصة بفريق الإدارة.');
      return;
    }

    const completeLoginRedirect = (authenticatedMember: TeamMemberRecord) => {
      const nowStr = formatArabicLoginTimestamp();
      const normalizedRole = normalizeTeamRoleAlias(authenticatedMember.role);
      const normalizedMember: TeamMemberRecord = {
        ...authenticatedMember,
        role: normalizedRole,
      };
      if (typeof window !== 'undefined') {
        sessionStorage.setItem(
          TEAM_SESSION_KEY,
          JSON.stringify(normalizedMember)
        );
        localStorage.setItem(TEAM_LAST_LOGIN_TS_KEY, nowStr);
      }
      setActiveAuditActor({
        uid: normalizedMember.id,
        displayName: normalizedMember.name,
        email: normalizedMember.email,
        role: normalizedRole,
      });
      void logTeamAction({
        action_type: 'LOGIN',
        module_key: 'SYSTEM_AUDIT',
        module_label_ar: 'بوابة الإدارة',
        target_ref: normalizedMember.email,
        summary_ar: `تسجيل دخول عضو الفريق (${normalizedMember.name}) بصلاحية ${normalizedRole}`,
        actorOverride: {
          uid: normalizedMember.id,
          displayName: normalizedMember.name,
          email: normalizedMember.email,
          role: normalizedRole,
        },
      });
      const nextQuoteOffset = incrementWisdomLoginCounter();
      setWisdomLoginOffset(nextQuoteOffset);
      setLastLoginTimestamp(nowStr);
      setPreviewRoleOverride(null);
      setPreviewKnowledgeCenter(false);
      setActiveTab(
        normalizedRole === 'أمين المكتبة'
          ? 'central_library'
          : normalizedRole === 'مدير المحاسبة'
          ? 'accounting_management'
          : normalizedRole === 'مدير الشئون القانونية'
          ? 'compliance_management'
          : normalizedRole === 'مدير التسويق'
          ? 'marketing_growth'
          : normalizedRole === 'مدير العلاقات العامة'
          ? 'partnerships_licensing'
          : normalizedRole === 'مدير الأمن السيبراني'
          ? 'cybersecurity_assets'
          : normalizedRole === 'مدير البحوث' || normalizedRole === 'باحث مختص'
          ? 'research_studio'
          : 'command_hub'
      );
      setLoginPassword('');
      setLoggedInMember(normalizedMember);
      forceScrollToTop({ blurActive: true });
    };

    // 1. Fast-path check against pre-loaded staffList / Founding Maestro — STILL awaits isolated `staffAuth` sign-in on juthori-com!
    const cachedMatch = staffList.find(
      (m) => m.email.trim().toLowerCase() === cleanEmail
    );
    if (
      cachedMatch &&
      cachedMatch.status === 'نشط' &&
      (cachedMatch.passwordHash === cleanPass ||
        (cleanEmail === FOUNDING_MAESTRO_MEMBER.email.toLowerCase() &&
          cleanPass === 'Kareem123@'))
    ) {
      setIsLoggingIn(true);
      try {
        await ensureActiveStaffMirrorAuthSession(
          cachedMatch,
          cleanEmail === FOUNDING_MAESTRO_MEMBER.email.toLowerCase()
            ? FOUNDING_MAESTRO_MEMBER.passwordHash
            : cleanPass
        );
        completeLoginRedirect(cachedMatch);
      } finally {
        setIsLoggingIn(false);
      }
      return;
    }

    setIsLoggingIn(true);
    try {
      const { member, error } = await authenticateTeamMemberInFirebase(
        cleanEmail,
        cleanPass
      );
      if (!member || error) {
        setLoginError(error || 'بيانات الدخول غير صحيحة.');
        setIsLoggingIn(false);
        return;
      }

      completeLoginRedirect(member);
    } catch {
      setLoginError('تعذر الاتصال بخدمة المصادقة الإدارية.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleTeamLogout = () => {
    if (loggedInMember) {
      void logTeamAction({
        action_type: 'LOGOUT',
        module_key: 'SYSTEM_AUDIT',
        module_label_ar: 'بوابة الإدارة',
        target_ref: loggedInMember.email,
        summary_ar: `تسجيل خروج عضو الفريق (${loggedInMember.name})`,
        actorOverride: {
          uid: loggedInMember.id,
          displayName: loggedInMember.name,
          email: loggedInMember.email,
          role: normalizeRole(loggedInMember.role),
        },
      });
    }
    clearActiveAuditActor();
    signOutStaffPortalSession().catch(() => {});
    setLoggedInMember(null);
    setStaffGateStatus(null);
    setPreviewRoleOverride(null);
    setActiveTab('command_hub');
    setLoginPassword('');
    setLoginError(null);
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(TEAM_SESSION_KEY);
      if (window.location.pathname.toLowerCase() !== '/team') {
        window.history.replaceState({}, '', '/team');
      }
      forceScrollToTop({ blurActive: true });
    }
  };

  // Add & Invite New Staff Member via Firebase Authentication + Firestore + Resend API
  const handleAddStaffMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddStaffError(null);
    const cleanName = newStaffName.trim();
    const cleanEmail = newStaffEmail.trim().toLowerCase();
    const cleanPass = newStaffPassword.trim() || 'Juthori@2026';

    if (!cleanName || !cleanEmail) {
      setAddStaffError('يرجى إدخال الاسم الكامل والبريد الإلكتروني للعضو.');
      return;
    }

    if (cleanPass.length < 6) {
      setAddStaffError(
        'يجب أن تتكون كلمة المرور من 6 خانات على الأقل ليتم قبولها في Firebase Authentication.'
      );
      return;
    }

    // Immediate client-side duplicate check
    const existingDuplicate = staffList.find(
      (m) => m.email.trim().toLowerCase() === cleanEmail
    );
    if (existingDuplicate) {
      setAddStaffError(
        `هذا البريد الإلكتروني (${newStaffEmail.trim()}) مسجل بالفعل في منظومة الفريق باسم "${existingDuplicate.name}". لا يمكن إضافة نفس المستخدم مرتين.`
      );
      return;
    }

    if (
      newStaffRole === 'مدير البحوث' &&
      !newStaffJurisdiction.all_geo &&
      newStaffJurisdiction.geo_countries.length === 0
    ) {
      setAddStaffError(
        'يرجى تحديد دولة واحدة على الأقل في النطاق الجغرافي أو تفعيل خيار «كل النطاقات الجغرافية».'
      );
      return;
    }
    if (
      newStaffRole === 'مدير البحوث' &&
      !newStaffJurisdiction.all_mm &&
      newStaffJurisdiction.mm_codes.length === 0
    ) {
      setAddStaffError(
        'يرجى تحديد رمز نسبي (MM) واحد على الأقل أو تفعيل خيار «كل النطاقات النسبية».'
      );
      return;
    }

    setIsAddingStaff(true);
    try {
      const effectiveJurisdiction =
        newStaffRole === 'مدير البحوث' ? newStaffJurisdiction : undefined;
      const { member, emailDispatched, registeredInAuth } = await addTeamMemberToFirebase({
        name: cleanName,
        email: newStaffEmail.trim(),
        passwordHash: cleanPass,
        role: newStaffRole,
        invitedByName: loggedInMember?.name || 'كريم طاحون (المايسترو)',
        jurisdictionScope: effectiveJurisdiction,
      });

      if (member.role === 'مدير البحوث') {
        void upsertResearcherJurisdictionOnServer(
          member,
          member.jurisdictionScope || DEFAULT_FULL_JURISDICTION_SCOPE
        );
      }

      setStaffList((prev) => {
        const filtered = prev.filter(
          (m) => m.email.trim().toLowerCase() !== member.email.trim().toLowerCase()
        );
        return [...filtered, { ...member, role: normalizeRole(member.role) }];
      });
      void logTeamAction({
        action_type: 'CREATE',
        module_key: 'USERS_RBAC',
        module_label_ar: 'المستخدمين والصلاحيات',
        target_ref: member.email,
        summary_ar: `إضافة عضو فريق جديد: ${member.name} بدور ${normalizeRole(member.role)}`,
        details: {
          memberId: member.id,
          email: member.email,
          role: normalizeRole(member.role),
        },
      });
      setNewStaffName('');
      setNewStaffEmail('');
      setNewStaffPassword('');
      setNewStaffJurisdiction({ ...DEFAULT_FULL_JURISDICTION_SCOPE });
      setAddStaffError(null);
      setShowAddStaffModal(false);
      triggerToast(
        emailDispatched
          ? `تم تسجيل "${member.name}" في Firebase Authentication + Firestore وإرسال دعوة عبر info@Juthori.com ✓`
          : registeredInAuth
          ? `تم تسجيل "${member.name}" (${normalizeRole(member.role)}) في Firebase Authentication وقاعدة بيانات Firestore بنجاح ✓`
          : `تم إنشاء حساب "${member.name}" (${normalizeRole(member.role)}) وحفظه في Firebase بنجاح ✓`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('DUPLICATE_TEAM_EMAIL:')) {
        setAddStaffError(msg.replace('DUPLICATE_TEAM_EMAIL:', '').trim());
      } else if (msg.includes('WEAK_PASSWORD:')) {
        setAddStaffError(msg.replace('WEAK_PASSWORD:', '').trim());
      } else {
        setAddStaffError('تعذر إضافة عضو الفريق. يرجى التحقق من البيانات والمحاولة مجدداً.');
      }
    } finally {
      setIsAddingStaff(false);
    }
  };

  const handleSaveEditedJurisdiction = async () => {
    if (!editingJurisdictionMember) return;
    if (
      !editingJurisdictionDraft.all_geo &&
      editingJurisdictionDraft.geo_countries.length === 0
    ) {
      triggerToast('يرجى تحديد دولة واحدة على الأقل أو تفعيل كل النطاقات الجغرافية.');
      return;
    }
    if (
      !editingJurisdictionDraft.all_mm &&
      editingJurisdictionDraft.mm_codes.length === 0
    ) {
      triggerToast('يرجى تحديد رمز نسبي (MM) واحد على الأقل أو تفعيل كل النطاقات النسبية.');
      return;
    }

    setIsSavingJurisdiction(true);
    try {
      await updateTeamMemberJurisdictionInFirebase(
        editingJurisdictionMember.id,
        editingJurisdictionDraft
      );
      await upsertResearcherJurisdictionOnServer(
        editingJurisdictionMember,
        editingJurisdictionDraft
      );
      setStaffList((prev) =>
        prev.map((m) =>
          m.id === editingJurisdictionMember.id
            ? { ...m, jurisdictionScope: editingJurisdictionDraft }
            : m
        )
      );
      triggerToast(
        `🎯 تم تحديث نطاق اختصاص "${editingJurisdictionMember.name}" ومزامنته مع محرك التوجيه الآلي ✓`
      );
      setEditingJurisdictionMember(null);
    } catch {
      triggerToast('تعذر حفظ نطاق الاختصاص. يرجى المحاولة مجدداً.');
    } finally {
      setIsSavingJurisdiction(false);
    }
  };

  const handleToggleStaffStatus = async (member: TeamMemberRecord) => {
    if (member.id === FOUNDING_MAESTRO_MEMBER.id) {
      triggerToast('لا يمكن إيقاف الحساب التأسيسي للمايسترو.');
      return;
    }
    const nextStatus = member.status === 'نشط' ? 'موقوف' : 'نشط';
    await updateTeamMemberStatusInFirebase(member.id, nextStatus);
    setStaffList((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, status: nextStatus } : m))
    );
    if (isResearchManagerRole(member.role)) {
      void upsertResearcherJurisdictionOnServer(
        { ...member, status: nextStatus },
        member.jurisdictionScope || DEFAULT_FULL_JURISDICTION_SCOPE
      );
    }
    triggerToast(`تم تحديث حالة حساب "${member.name}" إلى (${nextStatus}).`);
    void logTeamAction({
      action_type: 'STATUS_CHANGE',
      module_key: 'USERS_RBAC',
      module_label_ar: 'المستخدمين والصلاحيات',
      target_ref: member.email,
      summary_ar: `تغيير حالة حساب "${member.name}" إلى ${nextStatus}`,
      details: { memberId: member.id, previousStatus: member.status, nextStatus },
      severity: 'WARNING',
    });
  };

  const handleChangeStaffRole = async (
    member: TeamMemberRecord,
    nextRole: TeamRoleType
  ) => {
    if (member.id === FOUNDING_MAESTRO_MEMBER.id) {
      triggerToast('لا يمكن تعديل دور الحساب السيادي التأسيسي للمايسترو.');
      return;
    }
    const cleanNextRole = normalizeRole(nextRole);
    const cleanPrevRole = normalizeRole(member.role);
    if (cleanPrevRole === cleanNextRole) return;
    await updateTeamMemberRoleInFirebase(member.id, cleanNextRole, member);
    let nextScope = member.jurisdictionScope;
    if (cleanNextRole === 'مدير البحوث' && !nextScope) {
      nextScope = { ...DEFAULT_FULL_JURISDICTION_SCOPE };
      await updateTeamMemberJurisdictionInFirebase(member.id, nextScope);
    }
    if (cleanNextRole === 'مدير البحوث' && nextScope) {
      void upsertResearcherJurisdictionOnServer(
        { ...member, role: cleanNextRole },
        nextScope
      );
    }
    setStaffList((prev) =>
      prev.map((m) =>
        m.id === member.id
          ? { ...m, role: cleanNextRole, jurisdictionScope: nextScope }
          : m
      )
    );
    void logTeamAction({
      action_type: 'PERMISSION_CHANGE',
      module_key: 'USERS_RBAC',
      module_label_ar: 'المستخدمين والصلاحيات',
      target_ref: member.email,
      summary_ar: `تغيير دور "${member.name}" من ${cleanPrevRole} إلى ${cleanNextRole}`,
      details: {
        memberId: member.id,
        email: member.email,
        previousRole: cleanPrevRole,
        nextRole: cleanNextRole,
      },
      severity: 'WARNING',
    });
    triggerToast(
      `تم تحديث دور "${member.name}" إلى ${cleanNextRole} في قاعدة البيانات ✓`
    );
  };

  const handleDeleteStaffMember = async (member: TeamMemberRecord) => {
    if (member.id === FOUNDING_MAESTRO_MEMBER.id) {
      triggerToast('لا يمكن حذف الحساب السيادي التأسيسي للمايسترو.');
      return;
    }
    await deleteTeamMemberFromFirebase(member.id, member.email);
    setStaffList((prev) =>
      prev.filter(
        (m) =>
          m.id !== member.id &&
          m.email.trim().toLowerCase() !== member.email.trim().toLowerCase()
      )
    );
    void logTeamAction({
      action_type: 'DELETE',
      module_key: 'USERS_RBAC',
      module_label_ar: 'المستخدمين والصلاحيات',
      target_ref: member.email,
      summary_ar: `حذف حساب عضو الفريق "${member.name}" (${normalizeRole(member.role)})`,
      details: {
        deletedMemberId: member.id,
        deletedEmail: member.email,
        deletedRole: normalizeRole(member.role),
      },
      severity: 'CRITICAL',
    });
    triggerToast(`تم حذف حساب "${member.name}" من قاعدة بيانات Firestore نهائياً ✓`);
  };

  // Save or Update Knowledge Center Article in Firebase
  const handleSaveKnowledgeArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!articleTitle.trim()) return;
    const currentHtmlContent =
      richEditorRef.current?.innerHTML || articleContent || '';
    const autoSummary =
      articleDescription.trim() ||
      extractPlainTextFromHtml(currentHtmlContent).slice(0, 180) ||
      articleTitle.trim();

    const resolvedFilter =
      articleFilter === '__custom__'
        ? customArticleFilter.trim() || 'عام'
        : articleFilter || 'عام';

    setIsSavingArticle(true);
    try {
      const saved = await saveKnowledgeArticleToFirebase({
        id: editingArticleId || undefined,
        title: articleTitle,
        type: articleType,
        section: articleSection,
        filter: resolvedFilter,
        description: autoSummary,
        summary: autoSummary,
        content: currentHtmlContent || autoSummary,
        author: articleAuthor || loggedInMember?.name || 'هيئة تحرير المركز المعرفي',
        editor: articleEditor.trim() || loggedInMember?.name || '',
        authorName:
          articleAuthor || loggedInMember?.name || 'هيئة تحرير المركز المعرفي',
        publishDate: articlePublishDate,
        coverImageUrl: articleCoverImageUrl,
        coverTextOverlay: articleCoverTextOverlay,
        imageCaption: articleImageCaption,
        imageCopyright: articleImageCopyright,
        videoUrl: articleType === 'فيديو' ? articleVideoUrl : '',
        duration: articleType === 'فيديو' ? articleDuration : '',
        status: articleStatus,
      });

      setKnowledgeArticles((prev) => {
        const exists = prev.some((a) => a.id === saved.id);
        return exists
          ? prev.map((a) => (a.id === saved.id ? saved : a))
          : [saved, ...prev];
      });

      // Also refresh from Firebase to verify live persistence
      fetchKnowledgeArticlesFromFirebase(false)
        .then((freshList) => {
          if (freshList.length > 0) {
            setKnowledgeArticles(freshList);
          }
        })
        .catch(() => {});

      void logTeamAction({
        action_type: editingArticleId ? 'UPDATE' : 'CREATE',
        module_key: 'CMS',
        module_label_ar: 'تحرير المركز المعرفي',
        target_ref: saved.id,
        summary_ar: editingArticleId
          ? `تحديث مادة معرفية: ${saved.title}`
          : `إنشاء مادة معرفية جديدة: ${saved.title}`,
        details: {
          articleId: saved.id,
          section: saved.section,
          status: saved.status,
        },
      });
      setIsArticleModalOpen(false);
      setEditingArticleId(null);
      triggerToast(
        `تم حفظ ونشر الموضوع "${saved.title}" في قواعد بيانات Firebase والمركز المعرفي ✓`
      );
    } catch {
      triggerToast('تعذر حفظ الموضوع في قاعدة البيانات.');
    } finally {
      setIsSavingArticle(false);
    }
  };

  const handleDeleteKnowledgeArticle = async (articleId: string) => {
    setIsDeletingArticle(true);
    try {
      const targetArt = knowledgeArticles.find((a) => a.id === articleId);
      await deleteKnowledgeArticleFromFirebase(articleId);
      setKnowledgeArticles((prev) => prev.filter((a) => a.id !== articleId));
      if (featuredHomeArticleIds.includes(articleId)) {
        const cleanedFeatured = featuredHomeArticleIds.filter((id) => id !== articleId);
        setFeaturedHomeArticleIds(cleanedFeatured);
        void saveHomepageFeaturedArticleIds(cleanedFeatured, {
          name: loggedInMember?.name,
          role: normalizeRole(effectiveHubRole),
        }).catch(() => {});
      }
      setPendingDeleteArticle(null);
      void logTeamAction({
        action_type: 'DELETE',
        module_key: 'CMS',
        module_label_ar: 'تحرير المركز المعرفي',
        target_ref: articleId,
        summary_ar: `حذف مادة معرفية: ${targetArt?.title || articleId}`,
        details: {
          deletedArticleId: articleId,
          deletedTitle: targetArt?.title || '',
          section: targetArt?.section || '',
        },
        severity: 'CRITICAL',
      });
      triggerToast('تم حذف الموضوع من المركز المعرفي.');
    } catch {
      triggerToast('تعذر حذف الموضوع.');
    } finally {
      setIsDeletingArticle(false);
    }
  };

  const handleToggleHomepageFeaturedArticle = async (
    article: KnowledgeArticleRecord
  ) => {
    if (!isSovereignExecutiveRole(effectiveHubRole)) return;
    if (article.status === 'draft') {
      triggerToast('لا يمكن تثبيت مسودة في الصفحة الرئيسية — يرجى نشر المقال أولاً.');
      return;
    }

    const activePublishedIds = new Set(
      knowledgeArticles.filter((a) => a.status !== 'draft').map((a) => a.id)
    );
    const cleanedCurrent = featuredHomeArticleIds.filter((id) =>
      activePublishedIds.has(id)
    );
    const isCurrentlySelected = cleanedCurrent.includes(article.id);

    if (!isCurrentlySelected && cleanedCurrent.length >= 3) {
      triggerToast(
        'تم اختيار الحد الأقصى (3 مقالات) للعرض في الصفحة الرئيسية — يرجى إلغاء اختيار أحد المقالات أولاً.'
      );
      return;
    }

    const nextIds = isCurrentlySelected
      ? cleanedCurrent.filter((id) => id !== article.id)
      : [...cleanedCurrent, article.id].slice(0, 3);

    setSavingFeaturedArticleId(article.id);
    setFeaturedHomeArticleIds(nextIds);
    try {
      await saveHomepageFeaturedArticleIds(nextIds, {
        name: loggedInMember?.name,
        role: normalizeRole(effectiveHubRole),
      });
      void logTeamAction({
        action_type: 'UPDATE',
        module_key: 'CMS',
        module_label_ar: 'تحرير المركز المعرفي',
        target_ref: article.id,
        summary_ar: isCurrentlySelected
          ? `إزالة مقال من مختارات الصفحة الرئيسية: ${article.title}`
          : `اعتماد مقال للعرض في الصفحة الرئيسية (${nextIds.length}/3): ${article.title}`,
        details: {
          articleId: article.id,
          articleTitle: article.title,
          selectedOrder: nextIds,
        },
      });
      triggerToast(
        isCurrentlySelected
          ? `تمت إزالة "${article.title}" من مختارات الصفحة الرئيسية.`
          : `تم اختيار "${article.title}" للعرض في الصفحة الرئيسية (${nextIds.length}/3) ✓`
      );
    } catch {
      setFeaturedHomeArticleIds(cleanedCurrent);
      triggerToast('تعذر تحديث مختارات الصفحة الرئيسية في قاعدة البيانات.');
    } finally {
      setSavingFeaturedArticleId(null);
    }
  };

  // Cross-match Firebase customer orders with live Billing Ledger rows (by user_id, email, or family_name)
  const orderWithBillingEntries = useMemo(() => {
    const byUserId = new Map<string, AdminBillingLedgerRow>();
    const byEmail = new Map<string, AdminBillingLedgerRow>();
    const byFamily = new Map<string, AdminBillingLedgerRow>();

    for (const row of liveBillingRows) {
      const uid = (row.userId || '').trim();
      const email = (row.userEmail || '').trim().toLowerCase();
      const fam = normalizeFamilyMatchKey(row.familyName);
      if (uid && !byUserId.has(uid)) byUserId.set(uid, row);
      if (email && email !== '—' && !byEmail.has(email)) byEmail.set(email, row);
      if (fam && fam !== '—' && !byFamily.has(fam)) byFamily.set(fam, row);
    }

    return orders.map((order) => {
      const uid = (order.userId || '').trim();
      const email = (order.email || '').trim().toLowerCase();
      const fam = normalizeFamilyMatchKey(order.familyName);

      const billingRow =
        (uid ? byUserId.get(uid) : undefined) ||
        (email ? byEmail.get(email) : undefined) ||
        (fam ? byFamily.get(fam) : undefined) ||
        null;

      const effectiveTier: 'premium' | 'basic' | 'free' = billingRow
        ? billingRow.planTier
        : order.accountStatus === 'annual_vip'
        ? 'premium'
        : order.accountStatus === 'paid_5_root'
        ? 'basic'
        : 'free';

      const effectiveChannel: 'STRIPE' | 'INVITE_CODE' | 'ADMIN' | null = billingRow
        ? billingRow.activationChannel
        : null;

      return {
        order,
        billingRow,
        effectiveTier,
        effectiveChannel,
      };
    });
  }, [orders, liveBillingRows]);

  // Filtered Orders + Subscriptions (Unified Search & 9 Quick Filters)
  const filteredOrderEntries = useMemo(() => {
    const q = orderSearchQuery.trim().toLowerCase();
    return orderWithBillingEntries.filter((entry) => {
      const { order: o, billingRow, effectiveTier, effectiveChannel } = entry;

      const matchesSearch =
        !q ||
        o.fullName.toLowerCase().includes(q) ||
        o.familyName.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q) ||
        o.email.toLowerCase().includes(q) ||
        o.originCountry.toLowerCase().includes(q) ||
        (o.originRegion || '').toLowerCase().includes(q) ||
        (billingRow?.stripeSessionId || '').toLowerCase().includes(q) ||
        (billingRow?.inviteReference || '').toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (orderFilterMatch === 'ALL') return true;
      if (orderFilterMatch === 'STRIPE') return effectiveChannel === 'STRIPE';
      if (orderFilterMatch === 'INVITE_CODE') return effectiveChannel === 'INVITE_CODE';
      if (orderFilterMatch === 'plan_premium') return effectiveTier === 'premium';
      if (orderFilterMatch === 'plan_basic') return effectiveTier === 'basic';
      if (orderFilterMatch === 'plan_free') return effectiveTier === 'free';
      return o.matchStatus === orderFilterMatch;
    });
  }, [orderWithBillingEntries, orderSearchQuery, orderFilterMatch]);

  // Live Executive Metrics computed strictly from real Firebase collections
  const metrics = useMemo(() => {
    const totalRevenue = orders.reduce((acc, o) => acc + (o.paidRevenueUsd || 0), 0);
    const totalWalletDeposits = orders.reduce(
      (acc, o) => acc + (o.walletBalanceUsd || 0),
      0
    );
    const annualSubscribers = orders.filter(
      (o) => o.accountStatus === 'annual_vip'
    ).length;
    const paidRootUnlocks = orders.filter(
      (o) => o.accountStatus === 'paid_5_root'
    ).length;

    return {
      totalRevenue,
      totalWalletDeposits,
      annualSubscribers,
      paidRootUnlocks,
      totalOrders: orders.length,
      totalArticles: knowledgeArticles.length,
      openSupportCount: supportTickets.filter((t) => t.status === 'مفتوح').length,
      pendingChartersCount: charterRequests.filter(
        (c) => c.status === 'بانتظار الاعتماد'
      ).length,
    };
  }, [orders, knowledgeArticles, supportTickets, charterRequests]);

  // ===========================================================================
  // DERIVED ROLE & RADAR METRICS (Computed unconditionally before early return)
  // ===========================================================================
  const currentMemberRole: TeamRoleType = normalizeRole(loggedInMember?.role || 'المايسترو');
  const isMaestroOrGeneralManager = isSovereignExecutiveRole(currentMemberRole);

  const effectiveHubRole: TeamRoleType =
    isMaestroOrGeneralManager && previewRoleOverride
      ? normalizeRole(previewRoleOverride)
      : currentMemberRole;

  // Strictly resolve Auto-Telemetry KPI profile from the actual logged-in user's normalized role (never previewRoleOverride)
  const currentUserTelemetryProfile = useMemo<RoleKpiProfileKey>(() => {
    if (!loggedInMember) return 'EXECUTIVE_SOVEREIGN';
    const realRole = normalizeRole(loggedInMember.role);
    switch (realRole) {
      case 'مدير البحوث':
      case 'باحث مختص':
        return 'RESEARCH';
      case 'أمين المكتبة':
        return 'LIBRARY_SOURCES';
      case 'مدير تحرير المركز المعرفي':
        return 'CMS_EDITORIAL';
      case 'مدير المحاسبة':
        return 'ACCOUNTING_FINANCE';
      case 'مدير إدارة الطلبات وخدمة العملاء':
        return 'ORDERS_SUPPORT';
      case 'مدير الشئون القانونية':
        return 'LEGAL_COMPLIANCE';
      case 'مدير التسويق':
        return 'MARKETING_GROWTH';
      case 'مدير العلاقات العامة':
        return 'PARTNERSHIPS_B2B';
      case 'مدير الأمن السيبراني':
        return 'CYBERSECURITY_OPS';
      case 'المدير العام':
      case 'المايسترو':
        return 'EXECUTIVE_SOVEREIGN';
      default:
        return resolveMemberRoleKpiProfile({
          role: realRole,
          permissions: loggedInMember.permissions || [],
          name: loggedInMember.name,
          email: loggedInMember.email,
        });
    }
  }, [loggedInMember]);

  // Live Firestore telemetry signals for the logged-in user's role shown exclusively at the bottom of /team Overview
  const overviewTelemetryPayload = useMemo((): {
    signals: Record<string, number | boolean | string>;
    refreshKey: string;
  } => {
    if (!loggedInMember) return { signals: {}, refreshKey: 'guest' };
    const nowMs = Date.now();
    const todayIso = new Date().toISOString().slice(0, 10);
    const monthPrefix = todayIso.slice(0, 7);

    const toIsoSafe = (val: unknown): string => {
      if (!val) return '';
      if (typeof val === 'string') return val;
      if (
        typeof val === 'object' &&
        val !== null &&
        'toDate' in val &&
        typeof (val as { toDate?: () => Date }).toDate === 'function'
      ) {
        try {
          return (val as { toDate: () => Date }).toDate().toISOString();
        } catch {
          return '';
        }
      }
      return '';
    };

    if (currentUserTelemetryProfile === 'RESEARCH') {
      const isDoneStatus = (s?: string) => {
        const clean = String(s || '').toLowerCase();
        return (
          clean.includes('مكتمل') ||
          clean.includes('مغلق') ||
          clean.includes('معتمد') ||
          clean.includes('done') ||
          clean.includes('closed') ||
          clean.includes('completed') ||
          clean.includes('approved')
        );
      };
      const p1OverdueCount = researchTicketsList.filter((t) => {
        if (isDoneStatus(t.status)) return false;
        const createdIso = toIsoSafe(t.createdAt);
        if (!createdIso) return false;
        const ageHours = (nowMs - new Date(createdIso).getTime()) / 3600000;
        return Number.isFinite(ageHours) && ageHours > 48;
      }).length;
      const completedTodayCount = researchTicketsList.filter((t) => {
        if (!isDoneStatus(t.status)) return false;
        const stamp = toIsoSafe(t.updatedAt || t.createdAt);
        return stamp.startsWith(todayIso);
      }).length;
      const completedMonthCount = researchTicketsList.filter((t) => {
        if (!isDoneStatus(t.status)) return false;
        const stamp = toIsoSafe(t.updatedAt || t.createdAt);
        return !stamp || stamp.startsWith(monthPrefix);
      }).length;
      const reworkCount = researchTicketsList.filter(
        (t) =>
          String(t.status || '').includes('إعادة') ||
          String(t.status || '')
            .toLowerCase()
            .includes('rework')
      ).length;

      return {
        signals: {
          p1_overdue_count: p1OverdueCount,
          overdue_p1_tickets: p1OverdueCount,
          tickets_closed_today: completedTodayCount,
          resolved_tickets_today: completedTodayCount,
          tickets_closed_month: completedMonthCount,
          monthly_tickets_completed: completedMonthCount,
          rework_count: reworkCount,
          rework_tickets: reworkCount,
          first_pass_approval_pct:
            completedMonthCount > 0
              ? Math.max(
                  0,
                  Math.round(
                    ((completedMonthCount - reworkCount) / completedMonthCount) *
                      100
                  )
                )
              : 100,
        },
        refreshKey: `RES_${researchTicketsList.length}_${completedTodayCount}_${completedMonthCount}_${p1OverdueCount}`,
      };
    }

    if (currentUserTelemetryProfile === 'ORDERS_SUPPORT') {
      const overdue12hCount = supportTickets.filter((t) => {
        if (t.status === 'تم الحل') return false;
        const ts = t.timestamp ? new Date(String(t.timestamp)).getTime() : 0;
        return ts > 0 && (nowMs - ts) / 3600000 > 12;
      }).length;
      const totalTrackedSupport = Math.max(1, supportTickets.length);
      const slaPct = Math.max(
        0,
        Math.min(
          100,
          Math.round(
            ((totalTrackedSupport - overdue12hCount) / totalTrackedSupport) * 100
          )
        )
      );
      return {
        signals: {
          orders_delayed_12h: overdue12hCount,
          tickets_delayed_12h: overdue12hCount,
          overdue_orders_count: overdue12hCount,
          pending_charters: metrics.pendingChartersCount,
          pending_charter_requests_count: metrics.pendingChartersCount,
          support_sla_pct: slaPct,
          open_chargebacks: 0,
        },
        refreshKey: `ORD_${orders.length}_${supportTickets.length}_${metrics.pendingChartersCount}_${overdue12hCount}`,
      };
    }

    if (currentUserTelemetryProfile === 'CMS_EDITORIAL') {
      const cmsPublishedWeek = knowledgeArticles.filter((a) => {
        if (a.status === 'draft') return false;
        const dateStr = a.publishDate || a.updatedAt || a.createdAt;
        const dt = dateStr ? new Date(dateStr).getTime() : 0;
        return dt > 0 && nowMs - dt <= 7 * 86400000;
      }).length;
      const cmsPublishedMonth = knowledgeArticles.filter(
        (a) => a.status !== 'draft'
      ).length;
      const cmsDomainsCovered = new Set(
        knowledgeArticles
          .filter((a) => a.status !== 'draft')
          .map((a) => (a.section || '').trim())
          .filter(Boolean)
      ).size;
      const cmsTotalViews = knowledgeArticles.reduce(
        (sum, a) =>
          sum + Number((a as unknown as { views?: number }).views || 0),
        0
      );
      const cmsIncompletePublished = knowledgeArticles.filter(
        (art) => art.status !== 'draft' && computeArticleRigorScore(art).score < 70
      ).length;

      return {
        signals: {
          published_articles_week: cmsPublishedWeek,
          articles_published_week: cmsPublishedWeek,
          published_articles_month: cmsPublishedMonth,
          articles_published_month: cmsPublishedMonth,
          domains_covered: cmsDomainsCovered,
          total_views: cmsTotalViews,
          incomplete_articles_count: cmsIncompletePublished,
        },
        refreshKey: `CMS_${knowledgeArticles.length}_${cmsPublishedMonth}_${cmsIncompletePublished}_${cmsTotalViews}`,
      };
    }

    if (currentUserTelemetryProfile === 'LEGAL_COMPLIANCE') {
      const signedSet = new Set(complianceStats.signedStaffIdentities);
      const unsignedStaffCount = staffList.filter((m) => {
        if (m.status === 'موقوف') return false;
        if (isExemptFromStaffSigning(m.role)) return false;
        const emailKey = (m.email || '').trim().toLowerCase();
        const idKey = (m.id || '').trim().toLowerCase();
        return !signedSet.has(emailKey) && !signedSet.has(idKey);
      }).length;
      return {
        signals: {
          unsigned_staff_count: unsignedStaffCount,
          unsigned_staff_members: unsignedStaffCount,
          active_legal_docs_count: complianceStats.activeContractsCount,
          total_verified_consents: complianceStats.totalVerifiedConsents,
          gdpr_consents_count: complianceStats.gdprConsentsCount,
        },
        refreshKey: `LEG_${unsignedStaffCount}_${complianceStats.activeContractsCount}_${complianceStats.totalVerifiedConsents}_${complianceStats.gdprConsentsCount}`,
      };
    }

    if (currentUserTelemetryProfile === 'EXECUTIVE_SOVEREIGN') {
      return {
        signals: {
          pending_sovereign_proposals: pendingSovereignAdamCount,
          pending_charters: metrics.pendingChartersCount,
          open_support_tickets: metrics.openSupportCount,
          active_staff_count: staffList.filter((m) => m.status !== 'موقوف').length,
          total_orders_count: orders.length,
        },
        refreshKey: `EXEC_${pendingSovereignAdamCount}_${metrics.pendingChartersCount}_${orders.length}_${staffList.length}`,
      };
    }

    // Server-side SQLite/PostgreSQL profiles (LIBRARY_SOURCES, ACCOUNTING_FINANCE, MARKETING_GROWTH, PARTNERSHIPS_B2B, CYBERSECURITY_OPS)
    return {
      signals: {},
      refreshKey: `${currentUserTelemetryProfile}_${accountingEntriesCount ?? 0}_${lake4Stats.completed_volumes}_${enterpriseHubStats.marketingCampaignsCount}_${enterpriseHubStats.partnershipsActiveB2b}_${enterpriseHubStats.cyberTodaySigned ? 1 : 0}`,
    };
  }, [
    loggedInMember,
    currentUserTelemetryProfile,
    researchTicketsList,
    supportTickets,
    metrics.pendingChartersCount,
    metrics.openSupportCount,
    orders.length,
    knowledgeArticles,
    complianceStats,
    staffList,
    pendingSovereignAdamCount,
    accountingEntriesCount,
    lake4Stats.completed_volumes,
    enterpriseHubStats.marketingCampaignsCount,
    enterpriseHubStats.partnershipsActiveB2b,
    enterpriseHubStats.cyberTodaySigned,
  ]);

  // Direct navigation when clicking any RED mission card at the bottom of /team Overview
  const handleNavigateFromTelemetryCard = useCallback(
    (actionTab: string | undefined, item: TelemetryChecklistItem) => {
      const normalized = (actionTab || '').trim().toLowerCase();
      const itemIdLower = (item.item_id || '').trim().toLowerCase();
      const aliasMap: Record<string, AdminModuleTab> = {
        research_studio: 'research_studio',
        research: 'research_studio',
        adam_tree: 'adam_tree_management',
        adam_tree_management: 'adam_tree_management',
        direct_search_inspection: 'direct_search_inspection',
        central_library: 'central_library',
        library: 'central_library',
        library_sources: 'central_library',
        lake4_harvest_mine: 'lake4_harvest_mine',
        lake4: 'lake4_harvest_mine',
        knowledge_cms: 'knowledge_cms',
        cms: 'knowledge_cms',
        cms_editorial: 'knowledge_cms',
        accounting_management: 'accounting_management',
        accounting: 'accounting_management',
        accounting_finance: 'accounting_management',
        orders_support: 'orders_support',
        orders: 'orders_support',
        support: 'orders_support',
        billing_subscriptions: 'orders_support',
        compliance_management: 'compliance_management',
        compliance: 'compliance_management',
        legal: 'compliance_management',
        legal_compliance: 'compliance_management',
        marketing_growth: 'marketing_growth',
        marketing: 'marketing_growth',
        partnerships_licensing: 'partnerships_licensing',
        partnerships: 'partnerships_licensing',
        partnerships_b2b: 'partnerships_licensing',
        cybersecurity_assets: 'cybersecurity_assets',
        cybersecurity: 'cybersecurity_assets',
        cybersecurity_ops: 'cybersecurity_assets',
        maestro_sovereign_approval: 'maestro_sovereign_approval',
        sovereign_approval: 'maestro_sovereign_approval',
        executive_reports: 'executive_reports',
        executive_sovereign: 'executive_reports',
        users_rbac: 'users_rbac',
        stats_team_audit: 'stats_team_audit',
        kashafi_studio: 'kashafi_studio',
      };

      const profileDefaultTab: Record<RoleKpiProfileKey, AdminModuleTab> = {
        RESEARCH: 'research_studio',
        LIBRARY_SOURCES: 'central_library',
        CMS_EDITORIAL: 'knowledge_cms',
        ACCOUNTING_FINANCE: 'accounting_management',
        ORDERS_SUPPORT: 'orders_support',
        LEGAL_COMPLIANCE: 'compliance_management',
        MARKETING_GROWTH: 'marketing_growth',
        PARTNERSHIPS_B2B: 'partnerships_licensing',
        CYBERSECURITY_OPS: 'cybersecurity_assets',
        EXECUTIVE_SOVEREIGN: 'maestro_sovereign_approval',
      };

      const mappedTab: AdminModuleTab =
        (normalized && aliasMap[normalized]) ||
        (itemIdLower.includes('lake4')
          ? 'lake4_harvest_mine'
          : itemIdLower.includes('charter') || itemIdLower.includes('support')
            ? 'orders_support'
            : profileDefaultTab[currentUserTelemetryProfile]);

      const targetTab = allowedTabs.includes(mappedTab)
        ? mappedTab
        : allowedTabs.includes(profileDefaultTab[currentUserTelemetryProfile])
          ? profileDefaultTab[currentUserTelemetryProfile]
          : allowedTabs.find((t) => t !== 'command_hub');

      if (targetTab) {
        if (
          targetTab === 'orders_support' &&
          (normalized.includes('charter') ||
            normalized.includes('support') ||
            itemIdLower.includes('charter') ||
            itemIdLower.includes('support'))
        ) {
          setOrdersWorkspaceTab('charters_support');
        }
        setActiveTab(targetTab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [allowedTabs, currentUserTelemetryProfile]
  );

  const researcherKpi = loadResearcherKpiTelemetry();
  const completedResearchTicketsToday =
    (researcherKpi.completedTodayP1 || 0) +
    (researcherKpi.completedTodayP2 || 0) +
    (researcherKpi.completedTodayP3 || 0);

  const roleDisplayBadgeLabel = normalizeRole(effectiveHubRole);

  const ALL_WORKSPACE_WINDOWS: Array<{
    id: Exclude<AdminModuleTab, 'command_hub' | 'billing_subscriptions'>;
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    description: string;
    liveCounterLabel: string;
    liveCounterValue: string | number;
    customLogoUrl?: string;
  }> = [
    {
      id: 'orders_support',
      icon: Headset,
      title: 'إدارة الطلبات وخدمة العملاء',
      description:
        'مساحة موحدة لطلبات العملاء، اشتراكات Stripe وأكواد الدعوة الحية، مواثيق أمين السجل، وتذاكر الدعم الفني.',
      liveCounterLabel: 'الطلبات والاشتراكات',
      liveCounterValue: liveBillingSummary
        ? `${orders.length} طلب · ${liveBillingSummary.totalActiveSubscribers} مشترك حي`
        : `${orders.length} طلب · ${metrics.openSupportCount} تذكرة`,
    },
    {
      id: 'research_studio',
      icon: Microscope,
      title: 'مرصد البحوث',
      description:
        'منصة العمل الموحدة للباحثين ومدير البحوث: التذاكر البحثية، إسناد المهام، وتوثيق المصادر وربط شجرة آدم.',
      liveCounterLabel: 'التذاكر والمراسلات',
      liveCounterValue: (() => {
        const pendingReplies = researchTicketsList.filter((t) => {
          const msgs = t.messages || [];
          const last = msgs[msgs.length - 1];
          return Boolean(last && last.senderRole === 'customer');
        }).length;
        return pendingReplies > 0
          ? `${researchTicketsCount} تذكرة · ${pendingReplies} رد عميل`
          : `${researchTicketsCount} تذكرة نشطة`;
      })(),
    },
    {
      id: 'central_library',
      icon: Library,
      title: 'مكتبة مصادر جذوري',
      description:
        'الكتالوج المركزي ثنائي الاتجاه مع آدم برايم وS3: إدارة المصادر والطبعات، رفع مجلدات PDF، ورادار الازدواجية.',
      liveCounterLabel: 'الكتالوج المركزي',
      liveCounterValue: '22,960+ مصدر · S3',
    },
    {
      id: 'lake4_harvest_mine',
      icon: Pickaxe,
      title: 'منجم التفريغ الآلي',
      description:
        'مصنع الحصاد الآلي لاستخراج الأسر من الكتب غير المفرغة، التجميع متعدد المصادر، والمراجعة البشرية السريعة.',
      liveCounterLabel: 'خط الحصاد الآلي',
      liveCounterValue:
        lake4Stats.ready_proactive_tickets > 0 ||
        lake4Stats.multi_source_corroborated_clusters > 0
          ? `${lake4Stats.multi_source_corroborated_clusters.toLocaleString('ar-EG')} مجمّعة · ${lake4Stats.ready_proactive_tickets.toLocaleString('ar-EG')} تذكرة`
          : `${(lake4Stats.queued_volumes_total || 6198).toLocaleString('ar-EG')} مجلد في الطابور`,
    },
    {
      id: 'adam_tree_management',
      icon: Trees,
      title: 'شجرة آدم للأجداد',
      description:
        'تصفح وتحرير شجرة آدم للأجداد، قاعدة البيانات الأكثر شمولاً عن القبائل والعائلات في الوطن العربي.',
      liveCounterLabel: 'العُقد الموثقة',
      liveCounterValue: '474,949+ عقدة',
      customLogoUrl:
        '/assets/aistudio/Adam-Ancestral-Tree-Logo.209224b_dd7396cf.png',
    },
    {
      id: 'direct_search_inspection',
      icon: Compass,
      title: 'محاكي بحث الجذور',
      description:
        'محاكاة حية لتجربة بحث العميل عن الجذور، وفحص المسارات النسبية وتتبع المصادر في شجرة آدم.',
      liveCounterLabel: 'محرك الفحص الثلاثي',
      liveCounterValue: 'جاهز < 150ms',
      customLogoUrl: '/assets/aistudio/Logo_Boslet_Alansab_8349b12d.jpg',
    },
    {
      id: 'maestro_sovereign_approval',
      icon: Crown,
      title: 'التصديق السيادي لإثراء شجرة آدم',
      description:
        'غرفة التصديق السيادي الحصرية لمراجعة وتأكيد إضافات وتعديلات فريق البحوث على شجرة آدم بسجل تدقيق كامل.',
      liveCounterLabel: 'طابور التصديق',
      liveCounterValue:
        pendingSovereignAdamCount > 0
          ? `${pendingSovereignAdamCount} تعديل بانتظار التصديق`
          : 'الطابور صافٍ · محصّنة ✓',
    },
    {
      id: 'knowledge_cms',
      icon: PenTool,
      title: 'إدارة تحرير المركز المعرفي',
      description:
        'إدارة المقالات والمحتوى التاريخي والمعرفي، تحرير الدراسات الوثائقية، ونشر المرئيات المحكّمة.',
      liveCounterLabel: 'المواد المسجلة',
      liveCounterValue: `${knowledgeArticles.length} مادة معرفية`,
    },
    {
      id: 'users_rbac',
      icon: Users,
      title: 'إدارة المستخدمين والصلاحيات',
      description:
        'إدارة حسابات الفريق والعملاء وتحديد الصلاحيات للأدوار الإدارية المعتمدة عبر Firebase RBAC.',
      liveCounterLabel: 'أعضاء الفريق',
      liveCounterValue: `${staffList.length} عضو فريق`,
    },
    {
      id: 'kashafi_studio',
      icon: Sparkles,
      title: 'استوديو كشّافي والخدمات الموجهة',
      description:
        'مكتبة المقترحات الجاهزة (12 قالباً)، نشر الخدمات البحثية والمزايا الرقمية، والإسناد التلقائي للبحوث.',
      liveCounterLabel: 'بعثات كشّافي',
      liveCounterValue: `${kashafiOpenOrdersCount} طلب قيد التنفيذ`,
    },
    {
      id: 'accounting_management',
      icon: Receipt,
      title: 'إدارة المحاسبة',
      description:
        'الإدخال الذكي للفواتير وإيميلات الاشتراكات، السجل المالي الموحد (17 عموداً)، القوائم المنسدلة الديناميكية، وتصدير Excel.',
      liveCounterLabel: 'القيود المحاسبية',
      liveCounterValue:
        accountingEntriesCount !== null
          ? `${accountingEntriesCount.toLocaleString('ar-EG')} قيد مسجل`
          : 'السجل المالي الحي',
    },
    {
      id: 'compliance_management',
      icon: Scale,
      title: 'إدارة الإمتثال والشئون القانونية',
      description:
        'حوكمة عقود العملاء وعقود سرية وخدمة الفريق (NDA)، إدارة الإصدارات القانونية، سجل التدقيق الجنائي (Audit Trail)، وامتثال الكوكيز.',
      liveCounterLabel: 'العقود والتوثيق الجنائي',
      liveCounterValue: `${complianceStats.activeContractsCount} عقود · ${complianceStats.totalVerifiedConsents.toLocaleString('ar-EG')} توثيق`,
    },
    {
      id: 'marketing_growth',
      icon: TrendingUp,
      title: 'إدارة التسويق والنمو',
      description:
        'حملات الاستحواذ وروابط UTM، برنامج سفراء العائلات وأكواد الخصم، واقتصاديات التحويل (CAC / ROAS).',
      liveCounterLabel: 'الحملات والعائد الإعلاني',
      liveCounterValue: `${enterpriseHubStats.marketingCampaignsCount} حملة · ${enterpriseHubStats.marketingRoas.toFixed(1)}x ROAS`,
    },
    {
      id: 'partnerships_licensing',
      icon: Handshake,
      title: 'إدارة العلاقات العامة والشراكات',
      description:
        'استقطاب خزائن ودواوين العائلات لمنجم التفريغ، وإدارة تراخيص البيانات السنوية وبوابة الشركاء (B2B API & Portal).',
      liveCounterLabel: 'التراخيص والخزائن',
      liveCounterValue: `${enterpriseHubStats.partnershipsActiveB2b} ترخيص · ${enterpriseHubStats.partnershipsManuscripts} مخطوط`,
    },
    {
      id: 'cybersecurity_assets',
      icon: ShieldCheck,
      title: 'إدارة الأمن السيبراني وحماية الأصول',
      description:
        'التشيك ليست الأمني اليومي، خزنة النسخ الاحتياطي السيادي، مراقب نزاهة الملفات (SHA-256)، ودرع مقاومة الـ Scraping.',
      liveCounterLabel: 'الفحص اليومي والخزنة',
      liveCounterValue: `${enterpriseHubStats.cyberTodaySigned ? 'موقّع اليوم ✓' : 'بانتظار التوقيع'} · ${enterpriseHubStats.cyberBackupsCount} نسخة`,
    },
    {
      id: 'executive_reports',
      icon: BarChart3,
      title: 'التقارير والتحليلات العليا',
      description:
        'تقارير الأداء التشغيلي والعلمي الشامل، مؤشرات نمو شجرة آدم، ومعدلات إنجاز الفرق البحثية.',
      liveCounterLabel: 'مؤشرات الأداء والعُقد الموثقة',
      liveCounterValue: `474,949+ عقدة · ${researchTicketsCount} تذكرة`,
    },
    {
      id: 'stats_team_audit',
      icon: Activity,
      title: 'الإحصائيات وسجلات الفريق',
      description:
        'المرصد الإحصائي المجمع لكافة قطاعات المنصة، والسجل الرقابي التفصيلي لحركات وعمليات أعضاء الفريق.',
      liveCounterLabel: 'المرصد الإحصائي والرقابة',
      liveCounterValue: `${staffList.length} عضو فريق · سجل حي`,
    },
  ];

  const authorizedHubWindowIds = getAllowedTabsForRole(effectiveHubRole).filter(
    (id): id is Exclude<AdminModuleTab, 'command_hub' | 'billing_subscriptions'> =>
      id !== 'command_hub' && id !== 'billing_subscriptions'
  );

  const visibleWorkspaceWindows = ALL_WORKSPACE_WINDOWS.filter((w) =>
    authorizedHubWindowIds.includes(w.id)
  );

  const findVisibleWindow = (
    id: Exclude<AdminModuleTab, 'command_hub' | 'billing_subscriptions'>
  ) => visibleWorkspaceWindows.find((w) => w.id === id);

  // Level 5: Sovereign Governance Container (6 Balanced Cards in 3x2 grid)
  const SOVEREIGN_WINDOW_IDS: Array<
    Exclude<AdminModuleTab, 'command_hub' | 'billing_subscriptions'>
  > = [
    'maestro_sovereign_approval',
    'direct_search_inspection',
    'executive_reports',
    'cybersecurity_assets',
    'stats_team_audit',
    'users_rbac',
  ];
  const sovereignWindows = SOVEREIGN_WINDOW_IDS.map(findVisibleWindow).filter(
    (w): w is (typeof ALL_WORKSPACE_WINDOWS)[number] => Boolean(w)
  );

  // Level 1 Top Row (3 Standalone Cards): Right Orders & Support, Center Marketing & Growth, Left Partnerships & Licensing
  const LEVEL1_TOP_META: Array<{
    id: Exclude<AdminModuleTab, 'command_hub' | 'billing_subscriptions'>;
    accentBorderClass: string;
    hoverBorderClass: string;
    iconBoxClass: string;
    watermarkColorClass: string;
  }> = [
    {
      id: 'orders_support',
      accentBorderClass: 'border-r-[#C26D4A]',
      hoverBorderClass: 'hover:border-[#C26D4A]/65',
      iconBoxClass: 'bg-[#F8EFE8] border-[#E8D5C5] text-[#C26D4A]',
      watermarkColorClass: 'text-[#C26D4A]',
    },
    {
      id: 'marketing_growth',
      accentBorderClass: 'border-r-[#B56242]',
      hoverBorderClass: 'hover:border-[#C26D4A]/65',
      iconBoxClass: 'bg-[#F8EFE8] border-[#E8D5C5] text-[#C26D4A]',
      watermarkColorClass: 'text-[#C26D4A]',
    },
    {
      id: 'partnerships_licensing',
      accentBorderClass: 'border-r-[#7A5B43]',
      hoverBorderClass: 'hover:border-[#7A5B43]/65',
      iconBoxClass: 'bg-[#F5ECE2] border-[#E2D1BC] text-[#5C4736]',
      watermarkColorClass: 'text-[#5C4736]',
    },
  ];
  const level1TopCards = LEVEL1_TOP_META.map((meta) => {
    const win = findVisibleWindow(meta.id);
    return win ? { ...meta, win } : null;
  }).filter(
    (
      item
    ): item is (typeof LEVEL1_TOP_META)[number] & {
      win: (typeof ALL_WORKSPACE_WINDOWS)[number];
    } => Boolean(item)
  );

  // Level 1 Bottom Row (2 Standalone Cards): Right Accounting, Left Compliance & Legal
  const LEVEL1_BOTTOM_META: Array<{
    id: Exclude<AdminModuleTab, 'command_hub' | 'billing_subscriptions'>;
    accentBorderClass: string;
    hoverBorderClass: string;
    iconBoxClass: string;
    watermarkColorClass: string;
  }> = [
    {
      id: 'accounting_management',
      accentBorderClass: 'border-r-[#9E7B46]',
      hoverBorderClass: 'hover:border-[#9E7B46]/65',
      iconBoxClass: 'bg-[#F7F1E5] border-[#E4D7BF] text-[#9E7B46]',
      watermarkColorClass: 'text-[#9E7B46]',
    },
    {
      id: 'compliance_management',
      accentBorderClass: 'border-r-[#3E2B1C]',
      hoverBorderClass: 'hover:border-[#3E2B1C]/60',
      iconBoxClass: 'bg-[#F4EAE1] border-[#DFCBB8] text-[#2C221E]',
      watermarkColorClass: 'text-[#2C221E]',
    },
  ];
  const level1BottomCards = LEVEL1_BOTTOM_META.map((meta) => {
    const win = findVisibleWindow(meta.id);
    return win ? { ...meta, win } : null;
  }).filter(
    (
      item
    ): item is (typeof LEVEL1_BOTTOM_META)[number] & {
      win: (typeof ALL_WORKSPACE_WINDOWS)[number];
    } => Boolean(item)
  );

  // Row 2: Full-width Panoramic Standalone Row — Knowledge CMS
  const knowledgeCmsWindow = findVisibleWindow('knowledge_cms');

  // Row 3: Full-width Flagship Standalone Row — Research Studio (directly above Juthori Prime Ultra)
  const researchStudioWindow = findVisibleWindow('research_studio');

  // Level 3: «جذوري برايم» Reference & Adam Tree Container (3-col)
  const JUTHORI_PRIME_WINDOW_IDS: Array<
    Exclude<AdminModuleTab, 'command_hub' | 'billing_subscriptions'>
  > = ['central_library', 'lake4_harvest_mine', 'adam_tree_management'];
  const juthoriPrimeWindows = JUTHORI_PRIME_WINDOW_IDS.map(
    findVisibleWindow
  ).filter((w): w is (typeof ALL_WORKSPACE_WINDOWS)[number] => Boolean(w));

  // Level 4: Standalone Kashafi Directed Services Card (Warm Dashed Heritage, zero purple)
  const kashafiStudioWindow = findVisibleWindow('kashafi_studio');

  const activeStaffCount = staffList.filter((s) => s.status === 'نشط').length;
  const publishedArticlesCount = knowledgeArticles.filter(
    (a) => a.status !== 'draft'
  ).length;
  const draftArticlesCount = knowledgeArticles.filter(
    (a) => a.status === 'draft'
  ).length;
  const closedSupportCount = supportTickets.filter(
    (t) => t.status !== 'مفتوح'
  ).length;

  type RadarMetricCardItem = {
    title: string;
    value: string;
    subLabel: string;
    progressPercent: number;
    badgeText: string;
    badgeColor: string;
    arcStrokeColor?: string;
    onClick?: () => void;
    actionTooltip?: string;
  };

  const roleSpecificRadarCards = useMemo<RadarMetricCardItem[]>(() => {
    const p1Done = researcherKpi.completedTodayP1 || 0;
    const p2Done = researcherKpi.completedTodayP2 || 0;
    const p3Done = researcherKpi.completedTodayP3 || 0;
    const totalDoneToday = p1Done + p2Done + p3Done;

    if (isSovereignExecutiveRole(effectiveHubRole)) {
      const totalActiveItems =
        orders.length + researchTicketsCount + metrics.openSupportCount;
      const completionRate = 94;
      return [
        {
          title: 'إجمالي البحوث والطلبات النشطة والمنجز اليوم',
          value: `${totalActiveItems} نشط · ${totalDoneToday} منجز`,
          subLabel: `منجز اليوم (${totalDoneToday}): عملاء ${p1Done} · شجرة آدم ${p2Done} · استباقي ${p3Done}`,
          progressPercent: completionRate,
          badgeText: 'مؤشر الإنجاز 📊',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
        },
        {
          title: 'نقاط الإنجاز والمكافآت ومتوسط زمن المعالجة',
          value: `${researcherKpi.totalXpScore} XP`,
          subLabel: `متوسط زمن البحث: ${formatDurationMmSs(
            researcherKpi.avgHandlingTimeSeconds || 94
          )} دقيقة`,
          progressPercent: 97,
          badgeText: 'نقاط المكافآت 🏆',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
        },
        {
          title: 'السلاسل الموصولة والمراجع التاريخية الموثقة',
          value: `${researcherKpi.totalAlphaNodesBridged} عقدة · ${researcherKpi.totalAdamPrimeSourcesVerified} مرجع`,
          subLabel: `عُقد موصولة بشجرة آدم ومراجع موثقة في مرصد البحوث`,
          progressPercent: Math.min(
            100,
            Math.max(
              75,
              Math.round((researcherKpi.totalAlphaNodesBridged / 60) * 100)
            )
          ),
          badgeText: 'توثيق وإثراء 🌳',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
        },
        {
          title: 'حالة انضباط الجلسات ونشاط المديرين والباحثين',
          value: `${activeStaffCount} / ${staffList.length} حسابات نشطة`,
          subLabel: 'جميع الجلسات خاضعة للبصمة الزمنية والرقابة اللحظية',
          progressPercent: Math.round(
            (activeStaffCount / Math.max(1, staffList.length)) * 100
          ),
          badgeText: 'جلسات الفريق 👥',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
        },
      ];
    }

    if (effectiveHubRole === 'مدير البحوث') {
      const dailyTarget = 20;
      const currentDone = totalDoneToday;
      const pct = Math.min(100, Math.round((currentDone / dailyTarget) * 100));
      return [
        {
          title: 'البحوث المنجزة اليوم حسب التصنيف',
          value: `${currentDone} / ${dailyTarget} بحث`,
          subLabel: `عملاء: ${p1Done} · إثراء آدم: ${p2Done} · استباقية: ${p3Done}`,
          progressPercent: pct,
          badgeText: 'المنجز اليوم ✅',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
        },
        {
          title: 'متوسط زمن معالجة البحث الواحد',
          value: `${formatDurationMmSs(
            researcherKpi.avgHandlingTimeSeconds || 95
          )} دقيقة`,
          subLabel: 'المعيار القياسي المستهدف: 02:00 دقيقة / بحث',
          progressPercent: 88,
          badgeText: 'سرعة الإنجاز ⏱️',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
        },
        {
          title: 'السلاسل الموصولة والمراجع الموثقة',
          value: `${researcherKpi.totalAlphaNodesBridged} عقدة · ${researcherKpi.totalAdamPrimeSourcesVerified} مرجع`,
          subLabel: 'توثيق مباشر في شجرة آدم الكبرى ومرصد البحوث',
          progressPercent: 92,
          badgeText: 'توثيق معتمد 🌳',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
        },
        {
          title: 'نقاط الإنجاز والمكافآت وجودة التدقيق',
          value: `${researcherKpi.totalXpScore} XP`,
          subLabel: 'معدل دقة خياطة الأعمدة ومطابقة المراجع: 99.2%',
          progressPercent: 99,
          badgeText: 'نقاط الإنجاز 🏆',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
        },
      ];
    }

    if (effectiveHubRole === 'مدير إدارة الطلبات وخدمة العملاء') {
      const closedCount = Math.max(closedSupportCount, orders.length > 0 ? orders.length - 1 : 6);
      const totalCount = orders.length + supportTickets.length || 8;
      const pct = Math.min(100, Math.round((closedCount / Math.max(1, totalCount)) * 100));
      return [
        {
          title: 'الطلبات قيد المعالجة مقابل المغلقة اليوم',
          value: `${orders.length} قيد المتابعة · ${closedCount} مغلقة`,
          subLabel: `معدل الإغلاق اليومي: ${pct}%`,
          progressPercent: pct,
          badgeText: 'متابعة حية 🎧',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
        },
        {
          title: 'متوسط زمن الاستجابة الأول للعميل',
          value: '04:12 دقيقة',
          subLabel: 'الحد الأقصى المسموح في SLA: 10:00 دقائق',
          progressPercent: 95,
          badgeText: 'ضمن وقت SLA ⚡',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
        },
        {
          title: 'معدل رضا العملاء وحسم الاستفسارات من المرة الأولى',
          value: '97.8% رضا عام',
          subLabel: 'حسم من المرة الأولى (FCR): 94.5%',
          progressPercent: 98,
          badgeText: 'جودة ممتازة ⭐',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
        },
        {
          title: 'تنبيهات الطلبات العاجلة أو المتأخرة عن الوقت المعياري',
          value: `${metrics.openSupportCount} تذاكر دعم · ${metrics.pendingChartersCount} مواثيق`,
          subLabel:
            metrics.openSupportCount === 0
              ? 'صفر تأخير عن الوقت المعياري حالياً'
              : 'يرجى سرعة معالجة التذاكر المفتوحة ضمن SLA',
          progressPercent: metrics.openSupportCount === 0 ? 100 : 75,
          badgeText:
            metrics.openSupportCount === 0 ? 'لا يوجد تأخير ✓' : 'يتطلب متابعة 🔔',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
        },
      ];
    }

    if (effectiveHubRole === 'أمين المكتبة') {
      return [
        {
          title: 'الكتالوج المركزي الموحد مع آدم برايم',
          value: '22,960+ مصدر',
          subLabel: 'ربط ثنائي فوري مع PostgreSQL RDS وأرشيف Amazon S3',
          progressPercent: 100,
          badgeText: 'مزامنة حية 🏛️',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
          onClick: () => setActiveTab('central_library'),
          actionTooltip: 'فتح مكتبة المصادر المركزية',
        },
        {
          title: 'الرفع المباشر لملفات PDF وحساب الصفحات',
          value: 'Amazon S3',
          subLabel: 'رفع مجلدات متعددة بشريط تقدم حي وفهرسة آلية',
          progressPercent: 95,
          badgeText: 'جاهز للرفع 📤',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
          onClick: () => setActiveTab('central_library'),
        },
        {
          title: 'رادار الطبعات ومعالجة الازدواجية',
          value: 'حماية الطبعات',
          subLabel: 'ربط المشاريع بالنسخ المرقمنة دون حذف أي طبعة حقيقية',
          progressPercent: 92,
          badgeText: 'دقة الفهرسة ⚖️',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
          onClick: () => setActiveTab('central_library'),
        },
        {
          title: 'عدسة جذوري لتحقيق المصادر والصفحات',
          value: 'معاينة فورية',
          subLabel: 'التحقق من الغلاف ومعايرة الصفحات مباشرة داخل المكتبة',
          progressPercent: 96,
          badgeText: 'عدسة التحقيق 👁️',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
          onClick: () => setActiveTab('central_library'),
        },
      ];
    }

    if (effectiveHubRole === 'مدير الشئون القانونية') {
      return [
        {
          title: 'العقود القانونية المعتمدة',
          value: `${complianceStats.activeContractsCount} عقود`,
          subLabel: 'عقود الفريق والباحثين (NDA) وعقود العملاء والإصدارات المؤرشفة',
          progressPercent: 100,
          badgeText: 'حوكمة العقود ⚖️',
          badgeColor: 'bg-[#F4EAE1] text-[#2C221E] border-[#DFCBB8]',
          arcStrokeColor: '#3E2B1C',
          onClick: () => setActiveTab('compliance_management'),
          actionTooltip: 'فتح لوحة إدارة الإمتثال',
        },
        {
          title: 'التوقيعات والموافقات الموثقة',
          value: `${complianceStats.totalVerifiedConsents.toLocaleString('ar-EG')} سجل`,
          subLabel: 'سجل التدقيق الجنائي الموثق بالبصمة SHA-256 وختم HMAC',
          progressPercent: Math.min(
            100,
            Math.max(20, complianceStats.totalVerifiedConsents * 5)
          ),
          badgeText: 'سجل جنائي حي',
          badgeColor: 'bg-[#FAF6EE] text-[#C26D4A] border-[#C26D4A]/45',
          arcStrokeColor: '#C26D4A',
          onClick: () => setActiveTab('compliance_management'),
        },
        {
          title: 'حوكمة الفريق وبوابة NDA',
          value: `${activeStaffCount} عضو نشط`,
          subLabel: 'متابعة التوقيع الإلزامي لعقد الخدمة واتفاقية سرية البيانات',
          progressPercent: 100,
          badgeText: 'سرية البيانات',
          badgeColor: 'bg-[#F6EFE4] text-[#5C4736] border-[#D8C7B2]',
          arcStrokeColor: '#9E7B46',
          onClick: () => setActiveTab('compliance_management'),
        },
      ];
    }

    if (effectiveHubRole === 'مدير التسويق') {
      return [
        {
          title: 'الحملات التسويقية النشطة',
          value: `${enterpriseHubStats.marketingCampaignsCount} حملة`,
          subLabel: 'قمع التحويل UTM وقياس العائد الإعلاني وتكلفة الاستحواذ CAC',
          progressPercent: Math.min(100, Math.max(25, enterpriseHubStats.marketingCampaignsCount * 20)),
          badgeText: 'النمو والاستحواذ',
          badgeColor: 'bg-[#FAF6EE] text-[#C26D4A] border-[#C26D4A]/45',
          arcStrokeColor: '#C26D4A',
          onClick: () => setActiveTab('marketing_growth'),
          actionTooltip: 'فتح إدارة التسويق والنمو',
        },
        {
          title: 'العائد الإعلاني المباشر (ROAS)',
          value: `${enterpriseHubStats.marketingRoas.toFixed(1)}x`,
          subLabel: 'نسبة العائد الفعلي مقارنة بمصروفات التسويق المرتبطة بالمحاسبة',
          progressPercent: Math.min(100, Math.max(20, Math.round(enterpriseHubStats.marketingRoas * 25))),
          badgeText: 'اقتصاديات النمو',
          badgeColor: 'bg-[#F4EAE1] text-[#2C221E] border-[#DFCBB8]',
          arcStrokeColor: '#2C221E',
          onClick: () => setActiveTab('marketing_growth'),
        },
        {
          title: 'السفراء وشريط الموقع الترويجي',
          value: 'إدارة حية',
          subLabel: 'إدارة سفراء العائلات والأكواد الترويجية والشريط الهادئ للموقع',
          progressPercent: 100,
          badgeText: 'السفراء والبانر',
          badgeColor: 'bg-[#F6EFE4] text-[#5C4736] border-[#D8C7B2]',
          arcStrokeColor: '#9E7B46',
          onClick: () => setActiveTab('marketing_growth'),
        },
      ];
    }

    if (effectiveHubRole === 'مدير العلاقات العامة') {
      return [
        {
          title: 'الشركاء المؤسسيون المرخّصون',
          value: `${enterpriseHubStats.partnershipsActiveB2b} شريك`,
          subLabel: 'مؤسسات بحثية ومكتبات ومنصات تحصل على بيانات مرخّصة بختم Canary',
          progressPercent: Math.min(100, Math.max(25, enterpriseHubStats.partnershipsActiveB2b * 20)),
          badgeText: 'تراخيص B2B',
          badgeColor: 'bg-[#FAF6EE] text-[#C26D4A] border-[#C26D4A]/45',
          arcStrokeColor: '#C26D4A',
          onClick: () => setActiveTab('partnerships_licensing'),
          actionTooltip: 'فتح إدارة العلاقات العامة والشراكات',
        },
        {
          title: 'المخطوطات والأصول المورّدة',
          value: `${enterpriseHubStats.partnershipsManuscripts} مخطوطة`,
          subLabel: 'سجل توريد الأرشيف والمكتبات والأسر التاريخية الشريكة (CRM)',
          progressPercent: Math.min(100, Math.max(20, enterpriseHubStats.partnershipsManuscripts * 10)),
          badgeText: 'توريد الأرشيف',
          badgeColor: 'bg-[#F4EAE1] text-[#2C221E] border-[#DFCBB8]',
          arcStrokeColor: '#2C221E',
          onClick: () => setActiveTab('partnerships_licensing'),
        },
        {
          title: 'بوابة الشركاء وتدقيق Canary',
          value: 'بوابة معزولة',
          subLabel: 'تتبّع الوصول والتصدير المؤسسي بصلاحيات دقيقة عبر /partner-portal',
          progressPercent: 100,
          badgeText: 'حوكمة B2B',
          badgeColor: 'bg-[#F6EFE4] text-[#5C4736] border-[#D8C7B2]',
          arcStrokeColor: '#9E7B46',
          onClick: () => setActiveTab('partnerships_licensing'),
        },
      ];
    }

    if (effectiveHubRole === 'مدير الأمن السيبراني') {
      return [
        {
          title: 'الاعتماد السيبراني اليومي',
          value: enterpriseHubStats.cyberTodaySigned ? 'موقّع ومعتمد' : 'بانتظار التوقيع',
          subLabel: 'قائمة الفحص اليومية للنسخ الاحتياطي وسلامة الملفات ومراقبة التسريب',
          progressPercent: enterpriseHubStats.cyberTodaySigned ? 100 : 45,
          badgeText: enterpriseHubStats.cyberTodaySigned ? 'مكتمل اليوم' : 'مطلوب اليوم',
          badgeColor: enterpriseHubStats.cyberTodaySigned
            ? 'bg-[#FAF6EE] text-[#C26D4A] border-[#C26D4A]/45'
            : 'bg-[#8E352B]/12 text-[#8E352B] border-[#8E352B]/35',
          arcStrokeColor: enterpriseHubStats.cyberTodaySigned ? '#C26D4A' : '#8E352B',
          onClick: () => setActiveTab('cybersecurity_assets'),
          actionTooltip: 'فتح إدارة الأمن السيبراني',
        },
        {
          title: 'النسخ الاحتياطية السيادية',
          value: `${enterpriseHubStats.cyberBackupsCount} نسخة`,
          subLabel: 'حفظ نسخ احتياطية موثّقة لبنية قاعدة البيانات وسلامة ملفات النظام',
          progressPercent: Math.min(100, Math.max(30, enterpriseHubStats.cyberBackupsCount * 15)),
          badgeText: 'حماية البيانات',
          badgeColor: 'bg-[#F4EAE1] text-[#2C221E] border-[#DFCBB8]',
          arcStrokeColor: '#2C221E',
          onClick: () => setActiveTab('cybersecurity_assets'),
        },
        {
          title: 'درع الحماية ومكافحة السحب الآلي',
          value: 'مفعّل حياً',
          subLabel: 'مراقبة العناوين المحظورة وبصمة سلامة الملفات التنفيذية',
          progressPercent: 100,
          badgeText: 'حماية الأصول',
          badgeColor: 'bg-[#F6EFE4] text-[#5C4736] border-[#D8C7B2]',
          arcStrokeColor: '#9E7B46',
          onClick: () => setActiveTab('cybersecurity_assets'),
        },
      ];
    }

    if (effectiveHubRole === 'مدير المحاسبة') {
      return [
        {
          title: 'القيود المحاسبية المسجلة',
          value:
            accountingEntriesCount !== null
              ? `${accountingEntriesCount.toLocaleString('ar-EG')} قيد`
              : 'مزامنة حية',
          subLabel: 'السجل المالي الموحد (17 عموداً) المرتبط بالسيرفر الألماني',
          progressPercent: 100,
          badgeText: 'السجل الموحد 💼',
          badgeColor: 'bg-[#F5F1E8] text-[#335C67] border-[#335C67]/40',
          onClick: () => setActiveTab('accounting_management'),
          actionTooltip: 'فتح لوحة إدارة المحاسبة',
        },
        {
          title: 'محطة الإدخال الذكي للفواتير',
          value: 'PDF & إيميلات',
          subLabel: 'استخراج آلي للحقول ومراجعة قبل الحفظ في السجل',
          progressPercent: 96,
          badgeText: 'استخراج ذكي ✨',
          badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/50',
          onClick: () => setActiveTab('accounting_management'),
        },
        {
          title: 'التصدير الفوري للإكسل المفلتر',
          value: 'Excel (.xlsx)',
          subLabel: 'تصدير مطابق تماماً للفلاتر النشطة والـ 17 عموداً',
          progressPercent: 100,
          badgeText: 'تصدير مباشر 📊',
          badgeColor: 'bg-[#EEF6F1] text-[#2D6A4F] border-[#2D6A4F]/40',
          onClick: () => setActiveTab('accounting_management'),
        },
      ];
    }

    // Default: مدير تحرير المركز المعرفي — 6 مؤشرات تحريرية ذكية وحية 100% من قاعدة البيانات
    type ArticleOptionalEngagement = KnowledgeArticleRecord & {
      views?: number;
      viewsCount?: number;
      readCount?: number;
      isFeatured?: boolean;
      adminEndorsed?: boolean;
    };

    const totalArticles = knowledgeArticles.length;
    const publishedArticles = knowledgeArticles.filter(
      (a) => a.status !== 'draft'
    );

    const nowDate = new Date();
    const nowMs = nowDate.getTime();
    const currentYear = nowDate.getFullYear();
    const currentMonth = nowDate.getMonth();
    const daysInCurrentMonth = new Date(
      currentYear,
      currentMonth + 1,
      0
    ).getDate();
    const currentDayOfMonth = nowDate.getDate();

    const parseArticleTime = (art: KnowledgeArticleRecord): number | null => {
      const candidate = art.updatedAt || art.publishDate || art.createdAt || '';
      if (!candidate) return null;
      const ms = Date.parse(candidate);
      return Number.isNaN(ms) ? null : ms;
    };

    const parsePublishTime = (art: KnowledgeArticleRecord): number | null => {
      const candidate = art.publishDate || art.createdAt || art.updatedAt || '';
      if (!candidate) return null;
      const ms = Date.parse(candidate);
      return Number.isNaN(ms) ? null : ms;
    };

    // 1) مستهدف النشر الشهري (هدف 240 مادة شهرياً)
    const monthlyTarget = 240;
    const monthlyPublishedCount = publishedArticles.filter((art) => {
      const ms = parsePublishTime(art);
      if (ms === null) return false;
      const d = new Date(ms);
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
    }).length;
    const monthlyPct = Math.min(
      100,
      Math.round((monthlyPublishedCount / monthlyTarget) * 100)
    );
    const expectedProratedTarget =
      (currentDayOfMonth / Math.max(1, daysInCurrentMonth)) * monthlyTarget;
    const monthlyStatus =
      monthlyPublishedCount >= monthlyTarget ||
      (monthlyPublishedCount > 0 &&
        monthlyPublishedCount >= expectedProratedTarget)
        ? {
            badge: 'متقدم على الجدول ✓',
            badgeColor: 'bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2]',
            arc: '#D97757',
          }
        : monthlyPublishedCount >= Math.max(1, expectedProratedTarget * 0.55)
          ? {
              badge: 'ضمن المسار',
              badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]',
              arc: '#D97757',
            }
          : {
              badge: 'يحتاج تعزيز النشر',
              badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60',
              arc: '#D97757',
            };

    // 2) مؤشر الانضباط والانتظام الزمني (أيام منذ آخر نشاط + أسابيع النشاط)
    let latestActivityMs: number | null = null;
    const activeWeekBuckets = new Set<string>();
    const sixtyDaysMs = 60 * 24 * 60 * 60 * 1000;
    knowledgeArticles.forEach((art) => {
      const ms = parseArticleTime(art);
      if (ms !== null) {
        if (latestActivityMs === null || ms > latestActivityMs) {
          latestActivityMs = ms;
        }
        if (nowMs - ms <= sixtyDaysMs && ms <= nowMs + 86400000) {
          const d = new Date(ms);
          const weekIndex = Math.floor(d.getTime() / (7 * 24 * 60 * 60 * 1000));
          activeWeekBuckets.add(String(weekIndex));
        }
      }
    });

    const daysSinceLastActivity =
      latestActivityMs !== null
        ? Math.max(0, Math.floor((nowMs - latestActivityMs) / 86400000))
        : null;
    const latestActivityFormatted =
      latestActivityMs !== null
        ? new Date(latestActivityMs).toLocaleDateString('ar-EG', {
            day: 'numeric',
            month: 'short',
          })
        : 'لا يوجد سجل';
    const activeWeeksCount = activeWeekBuckets.size;

    const cadenceTone =
      daysSinceLastActivity !== null && daysSinceLastActivity <= 5
        ? {
            arc: '#D97757',
            badge: 'انضباط نشط ✓',
            badgeColor: 'bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2]',
            pct: Math.max(75, 100 - daysSinceLastActivity * 4),
          }
        : daysSinceLastActivity !== null && daysSinceLastActivity <= 10
          ? {
              arc: '#D97757',
              badge: 'وتيرة متوسطة ⏳',
              badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]',
              pct: Math.max(40, 72 - (daysSinceLastActivity - 5) * 6),
            }
          : {
              arc: '#D97757',
              badge: 'يحتاج تنشيط ⚠️',
              badgeColor: 'bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2]',
              pct: daysSinceLastActivity === null ? 8 : 22,
            };

    // 3) ميزان الرصانة وجودة التوثيق (30/25/15/15/15)
    let rigorScoreSum = 0;
    let needsPolishCount = 0;
    knowledgeArticles.forEach((art) => {
      const { score } = computeArticleRigorScore(art);
      rigorScoreSum += score;
      if (score < 85 || art.status === 'draft') {
        needsPolishCount += 1;
      }
    });
    const avgRigorPct =
      totalArticles > 0 ? Math.round(rigorScoreSum / totalArticles) : 0;
    const rigorArc =
      avgRigorPct >= 85
        ? '#D97757'
        : avgRigorPct >= 65
          ? '#D97757'
          : '#D97757';

    // 4) توازن الأقسام والقوالب العلمية (4 أقسام رئيسية + القسم الأقل تغطية + الدراسات المعمقة)
    const sectionKeys = Object.keys(KNOWLEDGE_BASE_SECTIONS);
    const totalSectionsCount = Math.max(1, sectionKeys.length);
    const sectionCounts: Record<string, number> = {};
    sectionKeys.forEach((k) => {
      sectionCounts[k] = 0;
    });
    publishedArticles.forEach((art) => {
      const sec = (art.section || '').trim();
      if (sec in sectionCounts) {
        sectionCounts[sec] += 1;
      }
    });
    const coveredSectionsCount = sectionKeys.filter(
      (k) => sectionCounts[k] > 0
    ).length;
    const leastCoveredSection = sectionKeys.reduce(
      (minSec, candidate) =>
        sectionCounts[candidate] < sectionCounts[minSec] ? candidate : minSec,
      sectionKeys[0]
    );
    const deepStudyRegex =
      /(دراسة|تحقيق|مخطوط|أنساب|نسبية|توثيق|شجرة|عمود النسب|وثائق)/;
    const deepStudyCount = publishedArticles.filter((art) => {
      const hay = `${art.filter || ''} ${art.title || ''}`;
      const words = extractPlainTextFromHtml(art.content || '')
        .split(/\s+/)
        .filter(Boolean).length;
      return deepStudyRegex.test(hay) || words >= 500;
    }).length;
    const deepStudyPct =
      publishedArticles.length > 0
        ? Math.round((deepStudyCount / publishedArticles.length) * 100)
        : 0;
    const coveragePct = Math.round(
      (coveredSectionsCount / totalSectionsCount) * 100
    );

    // 5) الرصيد المعرفي الموثّق باسمك (كلمات + دقائق قراءة + رتبة تحريرية متدرجة)
    const normalizedMemberName = (loggedInMember?.name || '')
      .trim()
      .toLowerCase();
    const myArticles = normalizedMemberName
      ? knowledgeArticles.filter((art) => {
          const fields = [art.editor, art.author, art.authorName]
            .filter(Boolean)
            .map((v) => String(v).trim().toLowerCase());
          return fields.some(
            (f) => f === normalizedMemberName || f.includes(normalizedMemberName)
          );
        })
      : [];
    const myEditorialCount = myArticles.length;
    const myTotalWords = myArticles.reduce((acc, art) => {
      const plain = extractPlainTextFromHtml(art.content || '');
      return acc + (plain ? plain.split(/\s+/).filter(Boolean).length : 0);
    }, 0);
    const myReadingMinutes =
      myTotalWords > 0 ? Math.max(1, Math.round(myTotalWords / 180)) : 0;

    const editorialRank =
      myEditorialCount >= 30
        ? { label: 'كبير المحررين 👑', nextGoal: 30, pct: 100 }
        : myEditorialCount >= 15
          ? {
              label: 'محرر أول 🏅',
              nextGoal: 30,
              pct: Math.round((myEditorialCount / 30) * 100),
            }
          : myEditorialCount >= 5
            ? {
                label: 'محرر متقدم ✦',
                nextGoal: 15,
                pct: Math.round((myEditorialCount / 15) * 100),
              }
            : {
                label: 'محرر مشارك ✍️',
                nextGoal: 5,
                pct: Math.max(
                  myEditorialCount > 0 ? 20 : 8,
                  Math.round((myEditorialCount / 5) * 100)
                ),
              };

    // 6) صدى القراء وإشادة الإدارة (قراءة آمنة للحقول الاختيارية بدون كسر المستندات)
    const engagementStats = publishedArticles.reduce(
      (acc, rawArt) => {
        const art = rawArt as ArticleOptionalEngagement;
        const rawViews = Number(
          art.views ?? art.viewsCount ?? art.readCount ?? 0
        );
        const safeViews = Number.isFinite(rawViews) && rawViews > 0 ? rawViews : 0;
        const endorsed = Boolean(art.isFeatured || art.adminEndorsed);
        return {
          views: acc.views + safeViews,
          endorsedCount: acc.endorsedCount + (endorsed ? 1 : 0),
        };
      },
      { views: 0, endorsedCount: 0 }
    );
    const echoProgressPct =
      engagementStats.views > 0
        ? Math.min(100, Math.max(25, Math.round((engagementStats.views / 1000) * 100)))
        : engagementStats.endorsedCount > 0
          ? Math.min(100, engagementStats.endorsedCount * 25)
          : publishedArticles.length > 0
            ? 15
            : 0;

    return [
      {
        title: 'مستهدف النشر الشهري',
        value: `${monthlyPublishedCount} من ${monthlyTarget}`,
        subLabel:
          draftArticlesCount > 0
            ? `${draftArticlesCount} مسودة جاهزة · إنجاز ${monthlyPct}%`
            : `إنجاز الشهر الحالي ${monthlyPct}%`,
        progressPercent: monthlyPct,
        badgeText: monthlyStatus.badge,
        badgeColor: monthlyStatus.badgeColor,
        arcStrokeColor: monthlyStatus.arc,
        actionTooltip: 'انقر لاستعراض المسودات والمواد الجاهزة للنشر',
        onClick: () => {
          setCmsFilterMode('needs_work');
          setActiveTab('knowledge_cms');
        },
      },
      {
        title: 'الانضباط والانتظام الزمني',
        value:
          daysSinceLastActivity === null
            ? '—'
            : daysSinceLastActivity === 0
              ? 'نشط اليوم'
              : `منذ ${daysSinceLastActivity} ي`,
        subLabel: `آخر نشاط: ${latestActivityFormatted} · ${activeWeeksCount} أسابيع نشطة`,
        progressPercent: cadenceTone.pct,
        badgeText: cadenceTone.badge,
        badgeColor: cadenceTone.badgeColor,
        arcStrokeColor: cadenceTone.arc,
        actionTooltip:
          daysSinceLastActivity === null || daysSinceLastActivity > 10
            ? 'انقر لفتح محرر مادة جديدة وتنشيط وتيرة النشر'
            : 'انقر لاستعراض سجل النشاط التحريري',
        onClick: () => {
          setCmsFilterMode('all');
          setActiveTab('knowledge_cms');
          if (daysSinceLastActivity === null || daysSinceLastActivity > 10) {
            openNewArticleModal();
          }
        },
      },
      {
        title: 'ميزان الرصانة والتوثيق',
        value: `${avgRigorPct}%`,
        subLabel:
          needsPolishCount > 0
            ? `${needsPolishCount} مادة قابلة لرفع الرصانة`
            : `كافة المواد (${totalArticles}) بمعيار التميز`,
        progressPercent: avgRigorPct,
        badgeText: avgRigorPct >= 85 ? 'رصانة محكّمة 🏆' : 'تدقيق الجودة 📜',
        badgeColor:
          avgRigorPct >= 85
            ? 'bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2]'
            : 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/70',
        arcStrokeColor: rigorArc,
        actionTooltip: 'انقر لتصفية المسودات والمواد التي تقل رصانتها عن 85%',
        onClick: () => {
          setCmsFilterMode('needs_work');
          setActiveTab('knowledge_cms');
        },
      },
      {
        title: 'توازن الأقسام والقوالب',
        value: `${coveredSectionsCount} / ${totalSectionsCount} أقسام`,
        subLabel: `الأقل: ${leastCoveredSection} · دراسات ${deepStudyPct}%`,
        progressPercent: coveragePct,
        badgeText:
          coveragePct === 100 ? 'توازن شامل 🌟' : 'إثراء القسم الأقل ✍️',
        badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/70',
        arcStrokeColor: coveragePct === 100 ? '#D97757' : '#D97757',
        actionTooltip: `انقر لفتح محرر موضوع جديد في قسم «${leastCoveredSection}» مباشرة`,
        onClick: () => {
          setActiveTab('knowledge_cms');
          openNewArticleModal(leastCoveredSection);
        },
      },
      {
        title: 'الرصيد الموثّق باسمك',
        value: `${myTotalWords.toLocaleString('ar-EG')} كلمة`,
        subLabel: `${myEditorialCount} مادة · ${myReadingMinutes} د قراءة`,
        progressPercent: editorialRank.pct,
        badgeText: editorialRank.label,
        badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]',
        arcStrokeColor: '#D97757',
        actionTooltip: 'انقر لاستعراض المواد الموثّقة باسمك فقط',
        onClick: () => {
          setCmsFilterMode('mine');
          setActiveTab('knowledge_cms');
        },
      },
      {
        title: 'صدى القراء والإشادة',
        value: `${engagementStats.views.toLocaleString('ar-EG')} قراءة`,
        subLabel: `إشادات الإدارة: ${engagementStats.endorsedCount} · منشور ${publishedArticles.length}`,
        progressPercent: echoProgressPct,
        badgeText:
          engagementStats.endorsedCount > 0 ? 'إشادة متميزة ⭐' : 'رادار الأثر ✦',
        badgeColor: 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/70',
        arcStrokeColor: '#D97757',
        actionTooltip: 'انقر لفتح المركز المعرفي ومعاينة تفاعل القراء',
        onClick: () => {
          setCmsFilterMode('all');
          setActiveTab('knowledge_cms');
        },
      },
    ];
  }, [
    effectiveHubRole,
    loggedInMember?.name,
    orders.length,
    researchTicketsCount,
    metrics.openSupportCount,
    metrics.pendingChartersCount,
    researcherKpi,
    completedResearchTicketsToday,
    activeStaffCount,
    staffList.length,
    closedSupportCount,
    supportTickets.length,
    knowledgeArticles,
    publishedArticlesCount,
    draftArticlesCount,
    accountingEntriesCount,
    complianceStats,
  ]);

  // ===========================================================================
  // RENDER 1: INDEPENDENT /Team LOGIN GATEWAY (When unauthenticated)
  // ===========================================================================
  if (!loggedInMember) {
    return (
      <div
        dir="rtl"
        className="min-h-screen w-full max-w-full bg-[#F5F1E8] text-[#1F1F1C] flex flex-col justify-between relative overflow-x-clip overflow-y-auto"
      >
        {/* Serene Warm Heritage Architectural Backdrop (Andalusian Shamsa & Lineage Vine Filigree) */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden"
        >
          {/* Layered Warm Parchment Glow & Archival Micro-Dot Texture */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_18%,rgba(217,119,87,0.13)_0%,rgba(232,222,210,0.45)_46%,rgba(245,241,232,0)_78%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_78%,rgba(216,199,178,0.45)_0%,transparent_52%)]" />
          <div className="absolute inset-0 opacity-[0.35] bg-[radial-gradient(#C8B59B_1px,transparent_1px)] [background-size:28px_28px]" />

          {/* Architectural Gallery Hairline Inset Frame (Desktop & Tablet) */}
          <div className="hidden sm:block absolute inset-5 lg:inset-7 rounded-[2rem] border border-[#D8C7B2]/65">
            <span className="absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-[#D97757]/45 rounded-tr-md" />
            <span className="absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-[#D97757]/45 rounded-tl-md" />
            <span className="absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-[#D97757]/45 rounded-br-md" />
            <span className="absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-[#D97757]/45 rounded-bl-md" />
          </div>

          {/* Right Flank: Andalusian 8-Pointed Shamsa & Fine Lineage Roots SVG */}
          <svg
            viewBox="0 0 420 420"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="absolute -right-28 top-14 w-[340px] h-[340px] sm:w-[440px] sm:h-[440px] opacity-[0.11] text-[#8D4925]"
          >
            <g stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="210" cy="210" r="192" strokeDasharray="4 7" />
              <circle cx="210" cy="210" r="172" />
              <circle cx="210" cy="210" r="136" />
              <circle cx="210" cy="210" r="92" />
              <circle cx="210" cy="210" r="44" />
              <rect x="92" y="92" width="236" height="236" />
              <rect x="92" y="92" width="236" height="236" transform="rotate(45 210 210)" />
              <rect x="142" y="142" width="136" height="136" />
              <rect x="142" y="142" width="136" height="136" transform="rotate(45 210 210)" />
              <path d="M210 38 L234 150 L330 90 L270 186 L382 210 L270 234 L330 330 L234 270 L210 382 L186 270 L90 330 L150 234 L38 210 L150 186 L90 90 L186 150 Z" />
              <path d="M38 210 C12 194 4 166 16 142 M38 210 C12 226 4 254 16 278" />
            </g>
          </svg>

          {/* Left Flank: Complementary Manuscript Rosette & Ascending Lineage Branches */}
          <svg
            viewBox="0 0 380 380"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="absolute -left-24 bottom-24 w-[280px] h-[280px] sm:w-[390px] sm:h-[390px] opacity-[0.095] text-[#D97757]"
          >
            <g stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="190" cy="190" r="168" strokeDasharray="3 6" />
              <circle cx="190" cy="190" r="140" />
              <circle cx="190" cy="190" r="88" />
              <rect x="96" y="96" width="188" height="188" />
              <rect x="96" y="96" width="188" height="188" transform="rotate(45 190 190)" />
              <path d="M190 52 L212 146 L288 92 L234 168 L328 190 L234 212 L288 288 L212 234 L190 328 L168 234 L92 288 L146 212 L52 190 L146 168 L92 92 L168 146 Z" />
            </g>
          </svg>
        </div>

        {/* Minimal Top Bar */}
        <header className="relative z-10 w-full max-w-7xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-8 lg:px-10 pt-6 sm:pt-8 pb-2">
          <div className="flex items-center gap-3 min-w-0">
            <JuthoriLogo size="sm" onClick={onBackToPlatform} confirmHomeNavigation />
          </div>

          <button
            type="button"
            onClick={onBackToPlatform}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF7F2]/90 hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-display font-bold text-[#1F1F1C] shadow-2xs transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5 text-[#D97757]" />
            <span>العودة لواجهة المنصة</span>
          </button>
        </header>

        {/* Center Modern Heritage Login Card */}
        <main className="relative z-10 w-full max-w-[460px] mx-auto my-auto px-4 sm:px-6 py-10 sm:py-12">
          <div className="relative rounded-[2rem] bg-[#FAF7F2]/92 backdrop-blur-md border border-[#D8C7B2] p-7 sm:p-9 shadow-[0_28px_72px_-28px_rgba(31,31,28,0.2)] overflow-hidden">
            {/* Subtle Top Terracotta Accent Hairline */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-l from-transparent via-[#D97757] to-transparent opacity-85"
            />

            {/* Header Crest & Title */}
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] shadow-2xs flex items-center justify-center text-[#D97757]">
                <Lock className="w-6 h-6" />
              </div>

              <div className="space-y-1">
                <h1 className="text-xl sm:text-2xl font-extrabold font-display text-[#1F1F1C] tracking-tight text-balance">
                  تسجيل دخول فريق العمل
                </h1>
              </div>
            </div>

            {loginError && (
              <div className="mt-5 p-3.5 rounded-xl bg-[#F5F1E8] border border-[#D97757]/55 text-[#D97757] text-xs font-bold text-center leading-relaxed">
                {loginError}
              </div>
            )}

            <form onSubmit={handleTeamLogin} className="mt-7 space-y-4">
              <div>
                <label
                  htmlFor="team-login-email"
                  className="block text-xs font-display font-bold text-[#1F1F1C] mb-1.5"
                >
                  البريد الإلكتروني الإداري
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#D97757] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="team-login-email"
                    type="email"
                    dir="ltr"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="name@adamresearchcenter.net"
                    className="w-full h-11 pr-10 pl-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 focus:bg-[#FDFBF7] focus:outline-none focus:border-[#D97757] focus:ring-2 focus:ring-[#D97757]/15 transition"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="team-login-password"
                  className="block text-xs font-display font-bold text-[#1F1F1C] mb-1.5"
                >
                  كلمة المرور
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#D97757] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="team-login-password"
                    type="password"
                    dir="ltr"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pr-10 pl-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-base sm:text-sm text-[#1F1F1C] placeholder:text-[#1F1F1C]/40 focus:bg-[#FDFBF7] focus:outline-none focus:border-[#D97757] focus:ring-2 focus:ring-[#D97757]/15 transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full min-h-[46px] mt-2 py-3 px-5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] font-display font-extrabold text-sm shadow-[0_12px_28px_-12px_rgba(217,119,87,0.65)] transition-all cursor-pointer disabled:opacity-50"
              >
                {isLoggingIn
                  ? 'جاري التحقق من الصلاحيات...'
                  : 'دخول بوابة فريق باحثين جذوري'}
              </button>
            </form>
          </div>
        </main>

        {/* Quiet Editorial Footer (Matches Platform Homepage Footer) */}
        <footer className="relative z-10 border-t border-[#D8C7B2]/80 bg-[#E8DED2]/60 backdrop-blur-xs py-10 w-full">
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-center text-center space-y-3">
              <JuthoriLogo
                size="sm"
                onClick={onBackToPlatform}
                confirmHomeNavigation
                confirmAlign="center"
              />

              <p className="text-sm sm:text-base font-display font-bold text-[#1F1F1C] pt-1">
                ما لا يُوثق اليوم… قد يصبح مجرد رواية غامضة غدًا.
              </p>

              <p className="text-xs sm:text-sm text-[#1F1F1C]/80 leading-relaxed font-sans">
                تعمل المنصة من خلال شركة جينيا لاب - الولايات المتحدة الأمريكية.
              </p>

              <p className="text-xs sm:text-sm text-[#1F1F1C]/75 font-sans" dir="rtl">
                منصة الأنساب والإرث العائلي العربي — juthori.com
              </p>

              <p className="text-xs text-[#1F1F1C]/70 font-sans" dir="rtl">
                جميع الحقوق محفوظة. جذوري © 2026
              </p>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen w-full max-w-full bg-[#F5F1E8] text-[#1F1F1C] flex flex-col overflow-x-clip">
      {/* =====================================================================
          REQUIREMENT 1: TOP HEADER BAR (No Horizontal Section Tabs Bar)
          Unified Warm Heritage Ivory & Terracotta Visual Identity (Zero Black Backgrounds)
         ===================================================================== */}
      <header className="relative md:sticky md:top-0 z-40 w-full bg-[#F5F1E8]/95 backdrop-blur-md text-[#1F1F1C] border-b border-[#D8C7B2] shadow-2xs">
        <div className="w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 md:gap-4">
          {/* Top Row on Mobile / Primary Cluster on Desktop */}
          <div className="flex items-center justify-between md:justify-start gap-2 sm:gap-3 min-w-0 w-full md:w-auto flex-1">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="shrink-0">
                <JuthoriLogo size="sm" onClick={onBackToPlatform} confirmHomeNavigation />
              </div>
              <span className="hidden md:inline-block h-6 w-px bg-[#D8C7B2]/80 shrink-0" />
              <button
                type="button"
                data-testid="back-to-command-hub-btn"
                onClick={() => {
                  setPreviewRoleOverride(null);
                  setActiveTab('command_hub');
                }}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-[11px] sm:text-xs font-extrabold shadow-xs transition cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab !== 'command_hub' || previewRoleOverride !== null
                    ? 'bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8]'
                    : 'bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#D97757] border border-[#D97757]/50'
                }`}
              >
                <span>بوابة الإدارة الرئيسية</span>
              </button>

              <span className="hidden lg:inline-block h-5 w-px bg-[#D8C7B2]/80 shrink-0" />

              {/* Desktop inline Member Welcome, Role & Last Login */}
              <div
                data-testid="header-member-welcome-strip"
                className="hidden md:flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0 text-right"
              >
                <span className="text-xs sm:text-sm font-extrabold font-display text-[#1F1F1C]">
                  مرحباً بك، {loggedInMember.name}
                </span>
                <span
                  aria-hidden="true"
                  className="text-[#D8C7B2] select-none"
                >
                  ·
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] sm:text-xs font-display font-bold ${
                    effectiveHubRole === 'مدير المحاسبة'
                      ? 'text-[#2D6A4F]'
                      : effectiveHubRole === 'مدير الشئون القانونية'
                      ? 'text-[#3E2B1C]'
                      : 'text-[#D97757]'
                  }`}
                >
                  {effectiveHubRole === 'مدير المحاسبة' ? (
                    <Receipt className="w-3.5 h-3.5 text-[#2D6A4F] shrink-0" />
                  ) : effectiveHubRole === 'مدير الشئون القانونية' ? (
                    <Scale className="w-3.5 h-3.5 text-[#3E2B1C] shrink-0" />
                  ) : (
                    <Crown className="w-3.5 h-3.5 text-[#D97757] shrink-0" />
                  )}
                  <span>{roleDisplayBadgeLabel}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="text-[#D8C7B2] select-none"
                >
                  ·
                </span>
                <span
                  title={`آخر تسجيل دخول: ${lastLoginTimestamp}`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1F1F1C]/65 tabular-nums"
                >
                  <span>🕒 آخر دخول: {lastLoginTimestamp}</span>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleTeamLogout}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#D97757]/15 text-[11px] sm:text-xs font-bold text-[#D97757] border border-[#D97757]/50 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 text-[#D97757]" />
              <span>خروج</span>
            </button>
          </div>

          {/* Mobile Compact Centered Welcome Strip (Zero Horizontal Overflow) */}
          <div className="md:hidden flex flex-wrap items-center justify-center gap-x-2 gap-y-1 pt-2 border-t border-[#D8C7B2]/60 text-center w-full min-w-0">
            <span className="text-xs font-extrabold font-display text-[#1F1F1C]">
              مرحباً بك، {loggedInMember.name}
            </span>
            <span aria-hidden="true" className="text-[#D8C7B2] select-none">
              ·
            </span>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-display font-bold ${
                effectiveHubRole === 'مدير المحاسبة'
                  ? 'text-[#2D6A4F]'
                  : effectiveHubRole === 'مدير الشئون القانونية'
                  ? 'text-[#3E2B1C]'
                  : 'text-[#D97757]'
              }`}
            >
              {effectiveHubRole === 'مدير المحاسبة' ? (
                <Receipt className="w-3.5 h-3.5 text-[#2D6A4F] shrink-0" />
              ) : effectiveHubRole === 'مدير الشئون القانونية' ? (
                <Scale className="w-3.5 h-3.5 text-[#3E2B1C] shrink-0" />
              ) : (
                <Crown className="w-3.5 h-3.5 text-[#D97757] shrink-0" />
              )}
              <span>{roleDisplayBadgeLabel}</span>
            </span>
            <span className="w-full text-[11px] font-semibold text-[#1F1F1C]/65 tabular-nums leading-snug">
              🕒 آخر دخول: {lastLoginTimestamp}
            </span>
          </div>
        </div>
      </header>

      {/* Active Role Preview Banner — Clarifies why portals are filtered & offers 1-click full restore */}
      {isMaestroOrGeneralManager && previewRoleOverride !== null && (
        <div className="bg-[#FAF7F2] border-b border-[#D97757]/40">
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-bold text-[#1F1F1C]">
              أنت في وضع معاينة دور{' '}
              <span className="text-[#D97757] font-extrabold">
                «{previewRoleOverride}»
              </span>{' '}
              — تُعرض فقط البوابات المصرّح بها لهذا الدور (
              {visibleWorkspaceWindows.length} من أصل {ALL_WORKSPACE_WINDOWS.length}).
            </p>
            <button
              type="button"
              onClick={() => {
                setPreviewRoleOverride(null);
                setActiveTab('command_hub');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-extrabold shadow-2xs transition cursor-pointer"
            >
              <span>استعادة كافة البوابات ({ALL_WORKSPACE_WINDOWS.length}) — وضع المدير العام</span>
            </button>
          </div>
        </div>
      )}

      {/* Toast Banner */}
      {toastBanner && (
        <div className="bg-[#F5F1E8] text-[#1F1F1C] border-b border-[#D97757]/45 px-4 py-2.5 text-center text-xs font-bold flex items-center justify-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#D97757] shrink-0" />
          <span>{toastBanner}</span>
        </div>
      )}

      {/* Main Content Area — Strictly aligned to Header max-w-7xl edges across ALL /team panels */}
      <main
        className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ${
          activeTab === 'command_hub' && visibleWorkspaceWindows.length === 1
            ? 'py-3.5'
            : 'py-6'
        }`}
      >
        {/* =====================================================================
            PANEL 0: بوابة القيادة الذكية المخصصة حسب الصلاحية (Role-Based Command Hub & Launchpad)
           ===================================================================== */}
        {activeTab === 'command_hub' && (
          <div
            data-testid="role-based-command-hub"
            className={
              visibleWorkspaceWindows.length === 1 ? 'space-y-3' : 'space-y-6'
            }
          >
            {/* -----------------------------------------------------------------
                أ) لوحات التحكم المخصصة لصلاحيتكم — تغليف معماري متناظر (Visual Symmetry & Bento Framing)
               ----------------------------------------------------------------- */}
            <div
              data-testid="command-hub-workspace-launchpad"
              className="space-y-5"
            >
              {/* Clean Hub Header Strip */}
              <div className="pb-2">
                <h2 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C]">
                  لوحات التحكم المخصصة لصلاحيتكم
                </h2>
                <p className="text-xs text-[#1F1F1C]/65 mt-0.5">
                  وصول مباشر إلى مساحات العمل المصنّفة حسب الاختصاص التشغيلي والعلمي
                </p>
              </div>

              {/* 4-Tier Symmetric Warm Heritage Architecture (RBAC-Adaptive, Zero Foreign Colors) */}
              {(() => {
                const renderContainerInnerCard = (
                  win: (typeof ALL_WORKSPACE_WINDOWS)[number],
                  hoverBorderClass: string,
                  iconToneClass: string
                ) => {
                  const IconComp = win.icon;
                  return (
                    <div
                      key={win.id}
                      data-testid={`launchpad-window-card-${win.id}`}
                      onClick={() => setActiveTab(win.id)}
                      className={`group h-full bg-[#FFFFFF] rounded-2xl p-5 border border-[#E5DEC9] ${hoverBorderClass} shadow-[0_2px_10px_-2px_rgba(62,43,28,0.05)] hover:shadow-[0_10px_24px_-8px_rgba(62,43,28,0.11)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer flex flex-col justify-between gap-4`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          {win.customLogoUrl ? (
                            <div className="w-10 h-10 rounded-xl bg-[#FAF6EE] border border-[#E5D9C8] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                              <img
                                src={win.customLogoUrl}
                                alt={win.title}
                                className="w-full h-full object-cover rounded-lg"
                              />
                            </div>
                          ) : (
                            <div
                              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconToneClass}`}
                            >
                              <IconComp className="w-5 h-5" />
                            </div>
                          )}
                          <h4 className="text-sm sm:text-[15px] font-extrabold font-display text-[#3E2B1C] group-hover:text-[#C26D4A] transition-colors leading-snug">
                            {win.title}
                          </h4>
                        </div>

                        <p className="text-xs text-[#6B5744] leading-relaxed line-clamp-2 min-h-[2.45rem]">
                          {win.description}
                        </p>
                      </div>

                      <div className="mt-auto space-y-2.5 pt-3 border-t border-[#EFE7DA]">
                        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0D0]">
                          <span className="text-[11px] font-semibold text-[#7A6653] truncate">
                            {win.liveCounterLabel}
                          </span>
                          <span className="text-[11px] font-extrabold text-[#3E2B1C] tabular-nums whitespace-nowrap">
                            {win.liveCounterValue}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveTab(win.id);
                          }}
                          className="w-full py-2 px-3.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <span>فتح اللوحة</span>
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                };

                const renderStandaloneOperationCard = (
                  item: (typeof LEVEL1_TOP_META)[number] & {
                    win: (typeof ALL_WORKSPACE_WINDOWS)[number];
                  }
                ) => {
                  const { win } = item;
                  const IconComp = win.icon;
                  const isComplianceCard = win.id === 'compliance_management';
                  const isMarketingCard = win.id === 'marketing_growth';
                  const isPartnershipsCard = win.id === 'partnerships_licensing';

                  return (
                    <div
                      key={win.id}
                      data-testid={`launchpad-window-card-${win.id}`}
                      onClick={() => setActiveTab(win.id)}
                      className={`group h-full rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] border-r-4 ${item.accentBorderClass} ${item.hoverBorderClass} shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 p-6 relative overflow-hidden cursor-pointer flex flex-col justify-between gap-4`}
                    >
                      {/* Bespoke Subtle Card Watermark */}
                      {isComplianceCard ? (
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 220 180"
                          fill="none"
                          className="w-44 h-36 absolute -bottom-3 -left-3 opacity-[0.045] pointer-events-none select-none transition-transform duration-500 group-hover:scale-105"
                        >
                          <circle cx="110" cy="92" r="68" stroke="#2C221E" strokeWidth="2.5" strokeDasharray="6 5" />
                          <circle cx="110" cy="92" r="54" stroke="#C26D4A" strokeWidth="2" />
                          <line x1="110" y1="38" x2="110" y2="132" stroke="#2C221E" strokeWidth="4" strokeLinecap="round" />
                          <line x1="60" y1="62" x2="160" y2="62" stroke="#2C221E" strokeWidth="3.5" strokeLinecap="round" />
                          <circle cx="110" cy="40" r="6" fill="#C26D4A" />
                          <path d="M66 62 L52 100 H80 L66 62 Z" stroke="#2C221E" strokeWidth="2.2" strokeLinejoin="round" />
                          <path d="M50 100 C54 112 78 112 82 100" stroke="#C26D4A" strokeWidth="3" strokeLinecap="round" />
                          <path d="M154 62 L140 100 H168 L154 62 Z" stroke="#2C221E" strokeWidth="2.2" strokeLinejoin="round" />
                          <path d="M138 100 C142 112 166 112 170 100" stroke="#C26D4A" strokeWidth="3" strokeLinecap="round" />
                          <path d="M84 132 H136 M92 140 H128" stroke="#2C221E" strokeWidth="4" strokeLinecap="round" />
                        </svg>
                      ) : isMarketingCard ? (
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 220 180"
                          fill="none"
                          className="w-44 h-36 absolute -bottom-3 -left-3 opacity-[0.05] pointer-events-none select-none transition-transform duration-500 group-hover:scale-105"
                        >
                          {/* Geometric Growth Curves & Spread Compass */}
                          <circle cx="64" cy="116" r="44" stroke="#2C221E" strokeWidth="2" strokeDasharray="5 5" />
                          <path d="M64 78 L70 110 L102 116 L70 122 L64 154 L58 122 L26 116 L58 110 Z" stroke="#C26D4A" strokeWidth="2" strokeLinejoin="round" />
                          <path d="M36 144 C78 136 106 112 132 82 C152 60 176 46 202 32" stroke="#C26D4A" strokeWidth="3.2" strokeLinecap="round" />
                          <path d="M180 30 L204 30 L198 54" stroke="#2C221E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                          <circle cx="132" cy="82" r="5" fill="#C26D4A" />
                          <circle cx="168" cy="54" r="4.5" fill="#2C221E" />
                        </svg>
                      ) : isPartnershipsCard ? (
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 220 180"
                          fill="none"
                          className="w-44 h-36 absolute -bottom-3 -left-3 opacity-[0.05] pointer-events-none select-none transition-transform duration-500 group-hover:scale-105"
                        >
                          {/* Heritage Bridges & Interconnected Institutional Network Nodes */}
                          <path d="M24 134 C60 82 110 82 146 134" stroke="#2C221E" strokeWidth="2.8" strokeLinecap="round" />
                          <path d="M74 134 C110 82 160 82 196 134" stroke="#C26D4A" strokeWidth="2.8" strokeLinecap="round" />
                          <line x1="20" y1="138" x2="200" y2="138" stroke="#2C221E" strokeWidth="2.4" strokeLinecap="round" />
                          <circle cx="62" cy="56" r="10" stroke="#2C221E" strokeWidth="2.4" />
                          <circle cx="158" cy="56" r="10" stroke="#C26D4A" strokeWidth="2.4" />
                          <circle cx="110" cy="36" r="8" fill="#C26D4A" />
                          <line x1="72" y1="52" x2="102" y2="39" stroke="#2C221E" strokeWidth="2" />
                          <line x1="148" y1="52" x2="118" y2="39" stroke="#C26D4A" strokeWidth="2" />
                          <line x1="72" y1="56" x2="148" y2="56" stroke="#2C221E" strokeWidth="1.8" strokeDasharray="4 4" />
                        </svg>
                      ) : (
                        <IconComp
                          aria-hidden="true"
                          className={`w-36 h-36 absolute -bottom-6 -left-6 opacity-[0.045] pointer-events-none select-none transition-transform duration-500 group-hover:scale-105 ${item.watermarkColorClass}`}
                        />
                      )}

                      <div className="relative z-10 space-y-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${item.iconBoxClass}`}
                          >
                            <IconComp className="w-5 h-5" />
                          </div>
                          <h4 className="text-[15px] sm:text-base font-extrabold font-display text-[#3E2B1C] group-hover:text-[#C26D4A] transition-colors leading-snug">
                            {win.title}
                          </h4>
                        </div>

                        <p className="text-xs text-[#6B5744] leading-relaxed line-clamp-2 min-h-[2.45rem]">
                          {win.description}
                        </p>
                      </div>

                      <div className="relative z-10 mt-auto space-y-3 pt-3.5 border-t border-[#EAE0D2]">
                        <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white/85 border border-[#E7DCCB]">
                          <span className="text-[11px] font-semibold text-[#7A6653] truncate">
                            {win.liveCounterLabel}
                          </span>
                          <span className="text-[11.5px] font-extrabold text-[#3E2B1C] tabular-nums whitespace-nowrap">
                            {win.liveCounterValue}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveTab(win.id);
                          }}
                          className="w-full py-2 px-3.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <span>فتح اللوحة</span>
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                };

                return (
                  <div className="space-y-6">
                    {/* LEVEL 1 (TOP ROW): 3 Standalone Business Operations Cards (Orders · Marketing & Growth · Partnerships & Licensing) */}
                    {level1TopCards.length > 0 && (
                      <div
                        data-testid="hub-standalone-operational-grid"
                        className={`grid gap-5 items-stretch ${
                          level1TopCards.length === 1
                            ? 'grid-cols-1'
                            : level1TopCards.length === 2
                            ? 'grid-cols-1 md:grid-cols-2'
                            : 'grid-cols-1 lg:grid-cols-3'
                        }`}
                      >
                        {level1TopCards.map((item) => renderStandaloneOperationCard(item))}
                      </div>
                    )}

                    {/* LEVEL 1 (BOTTOM ROW): 2 Standalone Core Governance Cards (Accounting · Compliance & Legal) */}
                    {level1BottomCards.length > 0 && (
                      <div
                        data-testid="hub-standalone-finance-legal-grid"
                        className={`grid gap-5 items-stretch ${
                          level1BottomCards.length === 1
                            ? 'grid-cols-1'
                            : 'grid-cols-1 lg:grid-cols-2'
                        }`}
                      >
                        {level1BottomCards.map((item) => renderStandaloneOperationCard(item))}
                      </div>
                    )}

                    {/* ROW 2: Full-Width Panoramic Standalone Row — إدارة تحرير المركز المعرفي */}
                    {knowledgeCmsWindow && (() => {
                      const KnowledgeIcon = knowledgeCmsWindow.icon;
                      const isKnowledgeSingleHero =
                        visibleWorkspaceWindows.length === 1;
                      return (
                        <div
                          data-testid="launchpad-window-card-knowledge_cms"
                          onClick={() => setActiveTab('knowledge_cms')}
                          className="group w-full rounded-3xl bg-[#FCF9F4] border border-[#E4D6C5] border-r-4 border-r-[#6E7A58] hover:border-[#6E7A58]/70 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 p-6 relative overflow-hidden cursor-pointer"
                        >
                          {/* Wide Left-Side Artistic Editorial Watermark: Heritage Quill + Open Verified Manuscript + Publishing Ornament */}
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 420 170"
                            fill="none"
                            className="w-[340px] sm:w-[420px] h-40 absolute -bottom-2 -left-4 opacity-[0.055] pointer-events-none select-none transition-transform duration-500 group-hover:scale-[1.03]"
                          >
                            {/* Open Verified Manuscript Pages */}
                            <path
                              d="M36 42 C82 32 126 36 154 52 V146 C126 132 82 128 36 138 V42 Z"
                              stroke="#5B6647"
                              strokeWidth="2.6"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M272 42 C226 32 182 36 154 52 V146 C182 132 226 128 272 138 V42 Z"
                              stroke="#5B6647"
                              strokeWidth="2.6"
                              strokeLinejoin="round"
                            />
                            {/* Manuscript Spine & Ornament */}
                            <line
                              x1="154"
                              y1="44"
                              x2="154"
                              y2="152"
                              stroke="#3E2B1C"
                              strokeWidth="2.2"
                            />
                            {/* Calligraphy Text Lines (Left & Right Pages) */}
                            <path
                              d="M58 66 H132 M58 82 H136 M58 98 H126 M58 114 H134"
                              stroke="#3E2B1C"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                            <path
                              d="M176 66 H250 M176 82 H244 M176 98 H252 M176 114 H232"
                              stroke="#3E2B1C"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                            {/* Editorial Ornament Medallion */}
                            <circle
                              cx="95"
                              cy="127"
                              r="6"
                              stroke="#5B6647"
                              strokeWidth="1.8"
                            />
                            <path
                              d="M78 127 H86 M104 127 H112"
                              stroke="#5B6647"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                            />
                            {/* Heritage Investigator Quill Pen */}
                            <path
                              d="M388 18 C340 24 300 54 276 102 C266 122 258 138 248 150 C274 142 304 132 332 108 C362 82 380 50 388 18 Z"
                              stroke="#3E2B1C"
                              strokeWidth="2.8"
                              strokeLinejoin="round"
                            />
                            <path
                              d="M384 22 C346 58 308 98 248 150"
                              stroke="#5B6647"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                            />
                            <path
                              d="M348 44 L334 38 M326 66 L308 60 M302 90 L282 86"
                              stroke="#5B6647"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                            />
                            {/* Subtle Flourish Scroll under Manuscript */}
                            <path
                              d="M110 156 C132 166 176 166 198 156"
                              stroke="#3E2B1C"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                          </svg>

                          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                            <div className="space-y-2 min-w-0 flex-1">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 h-11 rounded-2xl bg-[#F2F4EC] border border-[#D8DEC9] text-[#6E7A58] flex items-center justify-center shrink-0">
                                  <KnowledgeIcon className="w-5 h-5" />
                                </div>
                                <h4 className="text-[15px] sm:text-base font-extrabold font-display text-[#3E2B1C] group-hover:text-[#C26D4A] transition-colors leading-snug">
                                  {knowledgeCmsWindow.title}
                                </h4>
                              </div>
                              <p className="text-xs text-[#6B5744] leading-relaxed max-w-3xl">
                                {knowledgeCmsWindow.description}
                              </p>
                            </div>

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                              <div className="flex items-center justify-between sm:justify-start gap-2.5 px-3.5 py-2 rounded-xl bg-white/90 border border-[#E7DCCB]">
                                <span className="text-[11px] font-semibold text-[#7A6653] whitespace-nowrap">
                                  {knowledgeCmsWindow.liveCounterLabel}
                                </span>
                                <span className="text-[11.5px] font-extrabold text-[#3E2B1C] tabular-nums whitespace-nowrap">
                                  {knowledgeCmsWindow.liveCounterValue}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                {isKnowledgeSingleHero && (
                                  <button
                                    type="button"
                                    data-testid="hero-quick-add-article-btn"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openNewArticleModal();
                                    }}
                                    className="py-2 px-3.5 rounded-xl bg-white hover:bg-[#F3ECE1] text-[#C26D4A] border border-[#C26D4A]/50 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    + إضافة مادة جديدة
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveTab('knowledge_cms');
                                  }}
                                  className="py-2 px-4 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                                >
                                  <span>فتح اللوحة</span>
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* ROW 3: Full-Width Flagship Standalone Row — مرصد البحوث (Directly above جذوري برايم ألترا) */}
                    {researchStudioWindow && (() => {
                      const ResearchIcon = researchStudioWindow.icon;
                      return (
                        <div
                          data-testid="launchpad-window-card-research_studio"
                          onClick={() => setActiveTab('research_studio')}
                          className="group w-full rounded-3xl bg-gradient-to-l from-[#FCF9F4] to-[#F7EFE4] border border-[#E2D1BC] border-r-4 border-r-[#C26D4A] hover:border-[#C26D4A]/75 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 p-6 relative overflow-hidden cursor-pointer"
                        >
                          {/* Wide Left-Side Geometric Heritage Watermark: Scientific Lens + Verification Compass + Connected Lineage Root Nodes */}
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 460 175"
                            fill="none"
                            className="w-[360px] sm:w-[460px] h-44 absolute -bottom-3 -left-5 opacity-[0.06] pointer-events-none select-none transition-transform duration-500 group-hover:scale-[1.03]"
                          >
                            {/* Verification Compass Rose */}
                            <circle
                              cx="92"
                              cy="88"
                              r="58"
                              stroke="#2C221E"
                              strokeWidth="2.2"
                              strokeDasharray="5 5"
                            />
                            <circle
                              cx="92"
                              cy="88"
                              r="42"
                              stroke="#C26D4A"
                              strokeWidth="2"
                            />
                            <path
                              d="M92 26 L102 78 L154 88 L102 98 L92 150 L82 98 L30 88 L82 78 Z"
                              stroke="#2C221E"
                              strokeWidth="2"
                              strokeLinejoin="round"
                            />
                            <circle cx="92" cy="88" r="7" fill="#C26D4A" />

                            {/* Connected Ancestral Lineage Root Nodes & Paths */}
                            <path
                              d="M150 88 H212 M212 88 C236 88 242 48 268 48 H318 M212 88 C236 88 242 128 268 128 H318 M268 88 H344"
                              stroke="#C26D4A"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                            />
                            <circle
                              cx="212"
                              cy="88"
                              r="7"
                              fill="#FCF9F4"
                              stroke="#2C221E"
                              strokeWidth="2.6"
                            />
                            <circle
                              cx="268"
                              cy="48"
                              r="6"
                              fill="#C26D4A"
                            />
                            <circle
                              cx="268"
                              cy="128"
                              r="6"
                              fill="#C26D4A"
                            />
                            <circle
                              cx="318"
                              cy="48"
                              r="5"
                              fill="#FCF9F4"
                              stroke="#2C221E"
                              strokeWidth="2.4"
                            />
                            <circle
                              cx="318"
                              cy="128"
                              r="5"
                              fill="#FCF9F4"
                              stroke="#2C221E"
                              strokeWidth="2.4"
                            />
                            <circle
                              cx="344"
                              cy="88"
                              r="8"
                              fill="#FCF9F4"
                              stroke="#C26D4A"
                              strokeWidth="2.8"
                            />

                            {/* Scientific Inspection Lens Framing the Terminal Lineage Node */}
                            <circle
                              cx="344"
                              cy="88"
                              r="36"
                              stroke="#2C221E"
                              strokeWidth="3.2"
                            />
                            <circle
                              cx="344"
                              cy="88"
                              r="26"
                              stroke="#C26D4A"
                              strokeWidth="1.6"
                              strokeDasharray="4 4"
                            />
                            <line
                              x1="370"
                              y1="114"
                              x2="412"
                              y2="156"
                              stroke="#2C221E"
                              strokeWidth="7"
                              strokeLinecap="round"
                            />
                          </svg>

                          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                            <div className="space-y-2 min-w-0 flex-1">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 h-11 rounded-2xl bg-[#F8EFE8] border border-[#E8D5C5] text-[#C26D4A] flex items-center justify-center shrink-0 shadow-2xs">
                                  <ResearchIcon className="w-5 h-5" />
                                </div>
                                <h4 className="text-[15px] sm:text-base font-extrabold font-display text-[#3E2B1C] group-hover:text-[#C26D4A] transition-colors leading-snug">
                                  {researchStudioWindow.title}
                                </h4>
                              </div>
                              <p className="text-xs text-[#6B5744] leading-relaxed max-w-3xl">
                                {researchStudioWindow.description}
                              </p>
                            </div>

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                              <div className="flex items-center justify-between sm:justify-start gap-2.5 px-3.5 py-2 rounded-xl bg-white/90 border border-[#E5D6C3]">
                                <span className="text-[11px] font-semibold text-[#7A6653] whitespace-nowrap">
                                  {researchStudioWindow.liveCounterLabel}
                                </span>
                                <span className="text-[11.5px] font-extrabold text-[#3E2B1C] tabular-nums whitespace-nowrap">
                                  {researchStudioWindow.liveCounterValue}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveTab('research_studio');
                                }}
                                className="py-2 px-4 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <span>فتح اللوحة</span>
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* LEVEL 2: «جذوري برايم ألترا» Heritage Olive Container (3 Cards) */}
                    {juthoriPrimeWindows.length > 0 && (
                      <section
                        data-testid="hub-group-juthori_prime"
                        className="border border-[#D8CBB8] border-r-4 border-r-[#4A6B5D] bg-[#F5EFE6]/85 rounded-3xl p-5 sm:p-6 relative overflow-hidden shadow-[0_8px_24px_-10px_rgba(62,43,28,0.08)]"
                      >
                        {/* Subtle Tree / Roots Watermark */}
                        <Trees
                          aria-hidden="true"
                          className="w-52 h-52 absolute -bottom-10 -left-10 text-[#4A6B5D] opacity-[0.04] pointer-events-none select-none"
                        />

                        {/* Clean «جذوري برايم ألترا» Header */}
                        <div className="relative z-10 flex items-center gap-2.5 mb-5">
                          <span className="w-9 h-9 rounded-xl bg-white/90 border border-[#D8CBB8] text-[#4A6B5D] flex items-center justify-center shadow-2xs shrink-0">
                            <GitBranch className="w-4 h-4" />
                          </span>
                          <h3 className="text-sm sm:text-base font-extrabold font-display text-[#3E2B1C]">
                            جذوري برايم ألترا
                          </h3>
                        </div>

                        <div
                          className={`relative z-10 grid gap-5 items-stretch ${
                            juthoriPrimeWindows.length === 1
                              ? 'grid-cols-1'
                              : juthoriPrimeWindows.length === 2
                              ? 'grid-cols-1 md:grid-cols-2'
                              : 'grid-cols-1 lg:grid-cols-3'
                          }`}
                        >
                          {juthoriPrimeWindows.map((win) =>
                            renderContainerInnerCard(
                              win,
                              'hover:border-[#4A6B5D]/70',
                              'bg-[#F2F6F4] border-[#D5E1DB] text-[#4A6B5D]'
                            )
                          )}
                        </div>
                      </section>
                    )}

                    {/* LEVEL 5: Sovereign Governance Container (5 Cards in balanced 3-col grid including Cybersecurity, No Text Header Bar) */}
                    {sovereignWindows.length > 0 && (
                      <section
                        data-testid="hub-group-sovereign_governance"
                        aria-label="حوكمة المنصة والقيادة السيادية"
                        className="border border-[#D9C8B4] border-r-4 border-r-[#4A6358] bg-[#F5EFE6]/80 rounded-3xl p-5 sm:p-6 relative overflow-hidden shadow-[0_8px_24px_-10px_rgba(62,43,28,0.08)]"
                      >
                        {/* Whisper-Quiet Sovereign Background Watermark */}
                        <Crown
                          aria-hidden="true"
                          className="w-52 h-52 absolute -bottom-10 -left-10 text-[#3E2B1C] opacity-[0.035] pointer-events-none select-none"
                        />

                        {/* Silent Minimalist Crown Emblem in Top-Right Corner (No Text Header) */}
                        <div className="relative z-10 flex items-center justify-start mb-4">
                          <span
                            aria-hidden="true"
                            className="w-8 h-8 rounded-xl bg-white/85 border border-[#D9C8B4] text-[#4A6358] flex items-center justify-center shadow-2xs"
                          >
                            <Crown className="w-4 h-4" />
                          </span>
                        </div>

                        <div
                          className={`relative z-10 grid gap-5 items-stretch ${
                            sovereignWindows.length === 1
                              ? 'grid-cols-1'
                              : sovereignWindows.length === 2
                              ? 'grid-cols-1 md:grid-cols-2'
                              : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                          }`}
                        >
                          {sovereignWindows.map((win) =>
                            win.id === 'cybersecurity_assets' ? (
                              <div
                                key={win.id}
                                data-testid={`launchpad-window-card-${win.id}`}
                                onClick={() => setActiveTab(win.id)}
                                className="group h-full bg-[#FFFFFF] rounded-2xl p-5 border border-[#E5DEC9] hover:border-[#C26D4A]/70 shadow-[0_2px_10px_-2px_rgba(62,43,28,0.05)] hover:shadow-[0_10px_24px_-8px_rgba(62,43,28,0.11)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer flex flex-col justify-between gap-4 relative overflow-hidden"
                              >
                                {/* Digital Fortification Shield & Encryption-Fingerprint Watermark */}
                                <svg
                                  aria-hidden="true"
                                  viewBox="0 0 180 160"
                                  fill="none"
                                  className="w-36 h-32 absolute -bottom-3 -left-3 opacity-[0.055] pointer-events-none select-none transition-transform duration-500 group-hover:scale-105"
                                >
                                  <path d="M90 16 L148 38 V84 C148 118 122 142 90 152 C58 142 32 118 32 84 V38 L90 16 Z" stroke="#2C221E" strokeWidth="3" strokeLinejoin="round" />
                                  <path d="M90 32 L134 49 V83 C134 108 114 127 90 135 C66 127 46 108 46 83 V49 L90 32 Z" stroke="#C26D4A" strokeWidth="2" strokeDasharray="4 4" />
                                  <path d="M72 84 C72 72 108 72 108 84 C108 98 96 106 90 112" stroke="#2C221E" strokeWidth="2.4" strokeLinecap="round" />
                                  <path d="M80 86 C80 79 100 79 100 86 C100 94 93 100 90 104" stroke="#C26D4A" strokeWidth="2.4" strokeLinecap="round" />
                                  <circle cx="90" cy="86" r="3.5" fill="#C26D4A" />
                                </svg>

                                <div className="relative z-10 space-y-2.5">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-xl bg-[#2C221E] border border-[#C26D4A]/40 text-[#C26D4A] flex items-center justify-center shrink-0">
                                      <ShieldCheck className="w-5 h-5" />
                                    </div>
                                    <h4 className="text-sm sm:text-[15px] font-extrabold font-display text-[#3E2B1C] group-hover:text-[#C26D4A] transition-colors leading-snug">
                                      {win.title}
                                    </h4>
                                  </div>
                                  <p className="text-xs text-[#6B5744] leading-relaxed line-clamp-2 min-h-[2.45rem]">
                                    {win.description}
                                  </p>
                                </div>

                                <div className="relative z-10 mt-auto space-y-2.5 pt-3 border-t border-[#EFE7DA]">
                                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0D0]">
                                    <span className="text-[11px] font-semibold text-[#7A6653] truncate">
                                      {win.liveCounterLabel}
                                    </span>
                                    <span className="text-[11px] font-extrabold text-[#3E2B1C] tabular-nums whitespace-nowrap">
                                      {win.liveCounterValue}
                                    </span>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveTab(win.id);
                                    }}
                                    className="w-full py-2 px-3.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                                  >
                                    <span>فتح اللوحة</span>
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ) : win.id === 'stats_team_audit' ? (
                              <div
                                key={win.id}
                                data-testid={`launchpad-window-card-${win.id}`}
                                onClick={() => setActiveTab(win.id)}
                                className="group h-full bg-[#FFFFFF] rounded-2xl p-5 border border-[#E5DEC9] hover:border-[#C26D4A]/70 shadow-[0_2px_10px_-2px_rgba(62,43,28,0.05)] hover:shadow-[0_10px_24px_-8px_rgba(62,43,28,0.11)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer flex flex-col justify-between gap-4 relative overflow-hidden"
                              >
                                {/* Pulse / Audit Timeline Watermark */}
                                <svg
                                  aria-hidden="true"
                                  viewBox="0 0 180 140"
                                  fill="none"
                                  className="w-36 h-28 absolute -bottom-2 -left-2 opacity-[0.06] pointer-events-none select-none transition-transform duration-500 group-hover:scale-105"
                                >
                                  <path
                                    d="M10 92 H46 L62 44 L82 110 L102 64 L118 92 H170"
                                    stroke="#C26D4A"
                                    strokeWidth="3.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                  <circle cx="62" cy="44" r="4.5" fill="#2C221E" />
                                  <circle cx="102" cy="64" r="4.5" fill="#C26D4A" />
                                  <line x1="18" y1="122" x2="162" y2="122" stroke="#2C221E" strokeWidth="1.5" strokeDasharray="4 4" />
                                </svg>

                                <div className="relative z-10 space-y-2.5">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-xl bg-[#F4E6DC] border border-[#E5C9B6] text-[#C26D4A] flex items-center justify-center shrink-0">
                                      <Activity className="w-5 h-5" />
                                    </div>
                                    <h4 className="text-sm sm:text-[15px] font-extrabold font-display text-[#3E2B1C] group-hover:text-[#C26D4A] transition-colors leading-snug">
                                      {win.title}
                                    </h4>
                                  </div>
                                  <p className="text-xs text-[#6B5744] leading-relaxed line-clamp-2 min-h-[2.45rem]">
                                    {win.description}
                                  </p>
                                </div>

                                <div className="relative z-10 mt-auto space-y-2.5 pt-3 border-t border-[#EFE7DA]">
                                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#EAE0D0]">
                                    <span className="text-[11px] font-semibold text-[#7A6653] truncate">
                                      {win.liveCounterLabel}
                                    </span>
                                    <span className="text-[11px] font-extrabold text-[#3E2B1C] tabular-nums whitespace-nowrap">
                                      {win.liveCounterValue}
                                    </span>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveTab(win.id);
                                    }}
                                    className="w-full py-2 px-3.5 rounded-xl bg-[#C26D4A] hover:bg-[#AB5C3B] text-[#FAF6EE] text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                                  >
                                    <span>فتح اللوحة</span>
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              renderContainerInnerCard(
                                win,
                                'hover:border-[#C26D4A]/70',
                                'bg-[#F4E6DC] border-[#E5C9B6] text-[#C26D4A]'
                              )
                            )
                          )}
                        </div>
                      </section>
                    )}

                    {/* LEVEL 4: Standalone «استوديو كشّافي والخدمات الموجهة» (Warm Dashed Heritage, Zero Purple) */}
                    {kashafiStudioWindow && (() => {
                      const KashafiIcon = kashafiStudioWindow.icon;
                      return (
                        <div
                          data-testid={`launchpad-window-card-${kashafiStudioWindow.id}`}
                          onClick={() => setActiveTab(kashafiStudioWindow.id)}
                          className="group rounded-3xl border-2 border-dashed border-[#D6C5B0] hover:border-[#B89D7E] bg-[#FAF6EE]/75 hover:bg-[#FAF6EE] p-6 relative overflow-hidden transition-all duration-300 cursor-pointer"
                        >
                          {/* Warm Sand-Bronze Background Watermark */}
                          <KashafiIcon
                            aria-hidden="true"
                            className="w-36 h-36 absolute -bottom-6 -left-6 text-[#9C8770] opacity-[0.055] pointer-events-none select-none transition-transform duration-500 group-hover:scale-105"
                          />

                          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                            <div className="space-y-2 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-3">
                                <div className="w-11 h-11 rounded-2xl bg-white/90 border border-[#E2D4C0] text-[#9C8770] flex items-center justify-center shrink-0 shadow-2xs">
                                  <KashafiIcon className="w-5 h-5" />
                                </div>
                                <h4 className="text-[15px] sm:text-base font-extrabold font-display text-[#3E2B1C] group-hover:text-[#9C6644] transition-colors leading-snug">
                                  {kashafiStudioWindow.title}
                                </h4>
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#F3E9D8] border border-dashed border-[#C7AE8B] text-[#7D5D38] text-[11px] font-display font-extrabold whitespace-nowrap shrink-0">
                                  ⏳ قيد التجهيز
                                </span>
                              </div>
                              <p className="text-xs text-[#6B5744] leading-relaxed max-w-3xl">
                                {kashafiStudioWindow.description}
                              </p>
                            </div>

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                              <div className="flex items-center justify-between sm:justify-start gap-2.5 px-3.5 py-2 rounded-xl bg-white/80 border border-[#E5D9C8]">
                                <span className="text-[11px] font-semibold text-[#7A6653] whitespace-nowrap">
                                  {kashafiStudioWindow.liveCounterLabel}
                                </span>
                                <span className="text-[11.5px] font-extrabold text-[#3E2B1C] tabular-nums whitespace-nowrap">
                                  {kashafiStudioWindow.liveCounterValue}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveTab(kashafiStudioWindow.id);
                                }}
                                className="py-2 px-4 rounded-xl bg-white hover:bg-[#F3ECE1] text-[#5C4736] hover:text-[#3E2B1C] border border-[#D6C5B0] hover:border-[#C26D4A] text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <span>معاينة مساحة التجهيز</span>
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}
            </div>

            {/* -----------------------------------------------------------------
                ب) القول المأثور / الحكمة (أسفل لوحات التحكم وقبل مؤشرات الجودة)
               ----------------------------------------------------------------- */}
            <div className="flex justify-center pt-1">
              <div className="inline-flex items-center gap-2.5 px-4 sm:px-5 py-2.5 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] shadow-2xs max-w-2xl text-center">
                <p
                  data-testid="role-motivational-audit-quote"
                  className="text-xs sm:text-sm font-display font-bold text-[#1F1F1C] leading-relaxed"
                >
                  <span className="text-[#D97757] font-extrabold ml-1">&ldquo;</span>
                  {activeWisdomQuote.quote}
                  <span className="text-[#D97757] font-extrabold mr-1">&rdquo;</span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const nextOffset = incrementWisdomLoginCounter();
                    setWisdomLoginOffset(nextOffset);
                  }}
                  title="تحديث الحكمة"
                  aria-label="تحديث الحكمة"
                  className="shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#D97757]" />
                </button>
              </div>
            </div>

            {/* -----------------------------------------------------------------
                ج) دوائر المؤشرات الرقابية والتحريرية الحية
               ----------------------------------------------------------------- */}
            <div
              data-testid="command-hub-surveillance-radar"
              className={
                effectiveHubRole === 'مدير تحرير المركز المعرفي'
                  ? 'pt-1 pb-2'
                  : 'pt-2 pb-4'
              }
            >
              {effectiveHubRole === 'مدير تحرير المركز المعرفي' && (
                <div className="flex items-center justify-center mb-3">
                  <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-[#F5F1E8] border border-[#D8C7B2] text-[11px] font-bold text-[#1F1F1C]/70 shadow-2xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D97757]" />
                    <span>مؤشرات الأداء التحريري الحية</span>
                  </div>
                </div>
              )}

              <div
                className={
                  effectiveHubRole === 'مدير تحرير المركز المعرفي'
                    ? 'max-w-[940px] mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-[14px] place-items-center'
                    : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 place-items-center'
                }
              >
                {roleSpecificRadarCards.map((card, idx) => {
                  const clampedPct = Math.max(
                    0,
                    Math.min(100, card.progressPercent || 0)
                  );
                  const isCompactEditorial =
                    effectiveHubRole === 'مدير تحرير المركز المعرفي';
                  const radius = isCompactEditorial ? 52 : 54;
                  const circumference = 2 * Math.PI * radius;
                  const strokeDashoffset =
                    circumference - (clampedPct / 100) * circumference;
                  const strokeColor = card.arcStrokeColor || '#D97757';
                  const isInteractive = Boolean(card.onClick);

                  return (
                    <div
                      key={idx}
                      data-testid={`radar-metric-card-${idx}`}
                      role={isInteractive ? 'button' : undefined}
                      tabIndex={isInteractive ? 0 : undefined}
                      title={card.actionTooltip}
                      onClick={card.onClick}
                      onKeyDown={(e) => {
                        if (
                          isInteractive &&
                          (e.key === 'Enter' || e.key === ' ')
                        ) {
                          e.preventDefault();
                          card.onClick?.();
                        }
                      }}
                      className={`relative rounded-full bg-gradient-to-b from-[#F5F1E8] via-[#F5F1E8] to-[#F5F1E8] border-2 border-[#D97757]/70 shadow-sm hover:shadow-md hover:border-[#D97757] transition-all flex flex-col items-center justify-center text-center group ${
                        isCompactEditorial
                          ? 'w-[136px] h-[136px] sm:w-[140px] sm:h-[140px] p-2.5'
                          : 'w-64 h-64 sm:w-68 sm:h-68 p-7'
                      } ${isInteractive ? 'cursor-pointer hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[#D97757]/50' : ''}`}
                    >
                      {/* Circular Progress Ring SVG */}
                      <svg
                        aria-hidden="true"
                        className={`absolute inset-0 w-full h-full -rotate-90 pointer-events-none ${
                          isCompactEditorial ? 'p-1' : 'p-1.5'
                        }`}
                        viewBox="0 0 120 120"
                      >
                        <circle
                          cx="60"
                          cy="60"
                          r={radius}
                          fill="none"
                          stroke="#E8DED2"
                          strokeWidth={isCompactEditorial ? '5.5' : '3.5'}
                        />
                        <circle
                          cx="60"
                          cy="60"
                          r={radius}
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth={isCompactEditorial ? '5.5' : '3.5'}
                          strokeLinecap="round"
                          strokeDasharray={circumference}
                          strokeDashoffset={strokeDashoffset}
                        />
                      </svg>

                      <div
                        className={`relative z-10 flex flex-col items-center justify-center ${
                          isCompactEditorial
                            ? 'space-y-0.5 max-w-[106px]'
                            : 'space-y-2 max-w-[195px]'
                        }`}
                      >
                        <span
                          className={`rounded-full font-extrabold border leading-tight ${
                            isCompactEditorial
                              ? 'px-1.5 py-[1px] text-[7.5px]'
                              : 'px-2.5 py-0.5 text-[10px]'
                          } ${card.badgeColor}`}
                        >
                          {card.badgeText}
                        </span>

                        <h3
                          className={`font-extrabold font-display text-[#1F1F1C] leading-tight line-clamp-2 ${
                            isCompactEditorial ? 'text-[9.5px]' : 'text-xs'
                          }`}
                        >
                          {card.title}
                        </h3>

                        <div
                          dir="rtl"
                          className={`font-extrabold text-[#D97757] font-mono bg-[#F5F1E8]/95 rounded-full border border-[#D8C7B2] shadow-2xs whitespace-nowrap ${
                            isCompactEditorial
                              ? 'text-[11px] px-2 py-0.5'
                              : 'text-base sm:text-lg px-3 py-1'
                          }`}
                        >
                          {card.value}
                        </div>

                        <p
                          className={`font-bold text-[#1F1F1C]/70 leading-tight line-clamp-2 ${
                            isCompactEditorial ? 'text-[7.5px]' : 'text-[10px]'
                          }`}
                        >
                          {card.subLabel}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Single Global Location: Zero-Trust Auto-Telemetry Mission Strip bound strictly to the logged-in user */}
            {loggedInMember && (
              <div className="pt-2">
                <AutoTelemetryMissionStrip
                  roleProfileKey={currentUserTelemetryProfile}
                  memberId={loggedInMember.id}
                  memberEmail={loggedInMember.email}
                  memberName={loggedInMember.name}
                  firestoreSignals={overviewTelemetryPayload.signals}
                  refreshKey={overviewTelemetryPayload.refreshKey}
                  onNavigateActionTab={handleNavigateFromTelemetryCard}
                />
              </div>
            )}
          </div>
        )}

        {/* =====================================================================
            PANEL 1: لوحة إدارة المستخدمين والصلاحيات (Users & RBAC)
           ===================================================================== */}
        {activeTab === 'users_rbac' && allowedTabs.includes('users_rbac') && (
          <div className="space-y-4">
            <JuthoriUnifiedPageHeader
              title="إدارة المستخدمين وصلاحيات الفريق"
              icon={Users}
              actions={
                <button
                  type="button"
                  onClick={() => setShowAddStaffModal(true)}
                  className="h-10 px-4 rounded-xl bg-[#C26D4A] hover:bg-[#AA5B3B] text-[#FAF6EE] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition shadow-xs whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>إضافة عضو فريق جديد</span>
                </button>
              }
            />

            <div className="bg-[#FCF9F4] rounded-2xl border border-[#E2D5C3] p-5 shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-right border-collapse">
                  <thead>
                    <tr className="bg-[#FAF6EE] border-b border-[#E2D5C3] text-[11px] font-bold text-[#5C4736]">
                      <th className="py-3 px-4">اسم العضو</th>
                      <th className="py-3 px-4">البريد الإلكتروني</th>
                      <th className="py-3 px-4">الصلاحية</th>
                      <th className="py-3 px-4">نطاق الاختصاص (جغرافي × نسبي)</th>
                      <th className="py-3 px-4">الحالة</th>
                      <th className="py-3 px-4">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE6D8] text-xs">
                    {staffList.map((st) => {
                      const isResearchMgr = isResearchManagerRole(st.role);
                      const cleanRole = normalizeTeamRoleAlias(st.role);
                      return (
                        <tr key={st.id} className="hover:bg-[#FAF6EE]">
                          <td className="py-3.5 px-4 font-bold text-[#2C221E]">
                            <span>{st.name}</span>
                          </td>
                          <td
                            className="py-3.5 px-4 font-mono text-[11px] text-[#5C4736]"
                            dir="ltr"
                          >
                            {st.email}
                          </td>
                          <td className="py-3.5 px-4">
                            {st.id !== FOUNDING_MAESTRO_MEMBER.id ? (
                              <select
                                aria-label={`تعديل دور ${st.name}`}
                                value={cleanRole}
                                onChange={(e) =>
                                  void handleChangeStaffRole(
                                    st,
                                    e.target.value as TeamRoleType
                                  )
                                }
                                className="max-w-[260px] px-3 py-1.5 rounded-xl bg-white text-[#2C221E] border border-[#DFD1BE] focus:border-[#C26D4A] focus:outline-none font-semibold text-xs cursor-pointer"
                              >
                                {ALL_TEAM_ROLES.map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="inline-flex items-center font-bold text-xs text-[#C26D4A]">
                                {cleanRole}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            {isResearchMgr ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FDFBF7] border border-[#2D6A4F]/30 text-[#2D6A4F] text-[10px] font-bold max-w-[240px] truncate">
                                  {formatJurisdictionBrief(st.jurisdictionScope)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingJurisdictionMember(st);
                                    setEditingJurisdictionDraft(
                                      st.jurisdictionScope
                                        ? {
                                            all_geo: st.jurisdictionScope.all_geo,
                                            geo_countries: [
                                              ...(st.jurisdictionScope.geo_countries || []),
                                            ],
                                            all_mm: st.jurisdictionScope.all_mm,
                                            mm_codes: [
                                              ...(st.jurisdictionScope.mm_codes || []),
                                            ],
                                          }
                                        : { ...DEFAULT_FULL_JURISDICTION_SCOPE }
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#2D6A4F]/10 hover:bg-[#2D6A4F]/20 border border-[#2D6A4F]/30 text-[#2D6A4F] text-[10px] font-extrabold cursor-pointer transition"
                                >
                                  <Target className="w-3 h-3" />
                                  <span>تعديل النطاق</span>
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#1F1F1C]/45 font-bold">
                                —
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                st.status === 'نشط'
                                  ? 'bg-[#F5F1E8] text-[#1F1F1C] border border-[#D8C7B2]'
                                  : 'bg-[#F5F1E8] text-[#D97757] border border-[#D8C7B2]'
                              }`}
                            >
                              {st.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {st.id !== FOUNDING_MAESTRO_MEMBER.id ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleStaffStatus(st)}
                                  className="px-2.5 py-1 rounded-lg border border-[#D8C7B2] hover:bg-[#F5F1E8] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                                >
                                  {st.status === 'نشط' ? 'إيقاف مؤقت' : 'إعادة تفعيل'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteStaffMember(st)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#D8C7B2] bg-[#F5F1E8] hover:bg-[#E8DED2] text-[11px] font-bold text-[#D97757] cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>حذف</span>
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#1F1F1C]/70 font-bold">
                                حساب سيادي دائم
                              </span>
                            )}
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

        {/* =====================================================================
            PANEL 1.4: غرفة التصديق السيادي لإثراء شجرة آدم (حصرية للمايسترو والمدير العام)
           ===================================================================== */}
        {activeTab === 'maestro_sovereign_approval' &&
          allowedTabs.includes('maestro_sovereign_approval') &&
          loggedInMember && (
            <MaestroSovereignApprovalView
              maestroName={loggedInMember.name}
              effectiveRole={effectiveHubRole}
              onApprovedProposalCommitted={(proposal) => {
                if (proposal.sourceFamilyName && proposal.parentNodeName) {
                  onApproveAlphaMergeIntoAdam({
                    familyName: proposal.sourceFamilyName,
                    subRootName: proposal.targetNodeName,
                    motherTribeName: proposal.parentNodeName,
                    approveSources: true,
                    isAdamEnrichmentOnly:
                      proposal.actionType === 'update_reference_node',
                    addedVerifiedSources: [proposal.sourceReferenceText],
                  });
                }
                triggerToast(
                  `👑 تم التصديق السيادي ودمج (${proposal.targetNodeName}) رسمياً في شجرة آدم المرجعية ✓`
                );
              }}
              onBackToCommandHub={() => setActiveTab('command_hub')}
              onOpenAdamTree={() => setActiveTab('adam_tree_management')}
            />
          )}

        {/* =====================================================================
            PANEL 1.45: إدارة المحاسبة الذكية (حصرية للمدير العام والمايسترو ومدير المحاسبة فقط)
           ===================================================================== */}
        {activeTab === 'accounting_management' &&
          allowedTabs.includes('accounting_management') &&
          loggedInMember && (
            <AccountingManagementTab
              actorName={loggedInMember.name}
              actorEmail={loggedInMember.email}
              actorRole={effectiveHubRole}
              onTotalCountChange={(count) => setAccountingEntriesCount(count)}
            />
          )}

        {/* =====================================================================
            PANEL 1.48: إدارة الإمتثال والشئون القانونية (حصرية للمايسترو والمدير العام ومدير الشئون القانونية فقط)
           ===================================================================== */}
        {activeTab === 'compliance_management' &&
          allowedTabs.includes('compliance_management') &&
          loggedInMember && (
            <ComplianceManagementTab
              actorUserId={loggedInMember.id}
              actorName={loggedInMember.name}
              actorEmail={loggedInMember.email}
              actorRole={effectiveHubRole}
              staffList={staffList}
              ordersList={orders}
              legacyAuditTrailList={legalAuditTrailList}
              onStatsChange={(stats) =>
                setComplianceStats((prev) => ({ ...prev, ...stats }))
              }
              onToast={triggerToast}
            />
          )}

        {/* =====================================================================
            PANEL 1.49A: إدارة التسويق والنمو (UTM / ROAS / السفراء / الشريط الترويجي)
           ===================================================================== */}
        {activeTab === 'marketing_growth' &&
          allowedTabs.includes('marketing_growth') &&
          loggedInMember && (
            <MarketingGrowthTab
              activeAdminId={loggedInMember.id}
              activeAdminName={loggedInMember.name}
              activeAdminEmail={loggedInMember.email}
              onToast={triggerToast}
            />
          )}

        {/* =====================================================================
            PANEL 1.49B: إدارة الشراكات والتراخيص المؤسسية (B2B & Inbound Heritage)
           ===================================================================== */}
        {activeTab === 'partnerships_licensing' &&
          allowedTabs.includes('partnerships_licensing') &&
          loggedInMember && (
            <PartnershipsLicensingTab
              activeAdminId={loggedInMember.id}
              activeAdminName={loggedInMember.name}
              activeAdminEmail={loggedInMember.email}
              onToast={triggerToast}
            />
          )}

        {/* =====================================================================
            PANEL 1.49C: إدارة الأمن السيبراني وحماية الأصول السيادية
           ===================================================================== */}
        {activeTab === 'cybersecurity_assets' &&
          allowedTabs.includes('cybersecurity_assets') &&
          loggedInMember && (
            <CybersecurityAssetsTab
              activeAdminId={loggedInMember.id}
              activeAdminName={loggedInMember.name}
              activeAdminEmail={loggedInMember.email}
              onToast={triggerToast}
            />
          )}

        {/* =====================================================================
            PANEL 1.5: مكتبة المصادر المركزية (حصرية لأمين المكتبة والمدير العام والمايسترو)
           ===================================================================== */}
        {activeTab === 'central_library' &&
          allowedTabs.includes('central_library') &&
          loggedInMember && (
            <CentralSourcesLibraryTab
              activeStaffRole={effectiveHubRole}
              activeStaffName={loggedInMember.name}
              activeStaffEmail={loggedInMember.email}
              activeStaffId={loggedInMember.id}
              staffList={staffList}
              onToast={triggerToast}
              onBackToCommandHub={() => setActiveTab('command_hub')}
            />
          )}

        {/* =====================================================================
            PANEL 1.6: منجم Data Lake 4 (التفريغ الآلي والتذاكر المجمّعة متعددة المصادر)
           ===================================================================== */}
        {activeTab === 'lake4_harvest_mine' &&
          allowedTabs.includes('lake4_harvest_mine') &&
          loggedInMember && (
            <DataLake4MineWorkspace
              activeStaffRole={effectiveHubRole}
              activeStaffName={loggedInMember.name}
              activeStaffId={loggedInMember.id}
              activeStaffEmail={loggedInMember.email}
              staffList={staffList}
              onToast={triggerToast}
              onOpenSovereignApproval={
                allowedTabs.includes('maestro_sovereign_approval')
                  ? () => setActiveTab('maestro_sovereign_approval')
                  : undefined
              }
              onBackToCommandHub={() => setActiveTab('command_hub')}
            />
          )}

        {/* =====================================================================
            PANEL 2: أقسام البحوث الموحدة (مرصد البحوث / شجرة آدم للأجداد / بوصلة الجذور)
           ===================================================================== */}
        {(activeTab === 'research_studio' ||
          activeTab === 'adam_tree_management' ||
          activeTab === 'direct_search_inspection') &&
          allowedTabs.includes(activeTab) && (
            <div className="space-y-4">
              <div className="bg-[#F5F1E8] rounded-3xl border border-[#D8C7B2] shadow-sm p-4 sm:p-6">
              <ResearcherStudio
                activePortalSection={activeTab}
                onSelectPortalSection={(sec) => {
                  if (allowedTabs.includes(sec)) {
                    setActiveTab(sec);
                  }
                }}
                activeStaffMember={
                  loggedInMember
                    ? {
                        id: loggedInMember.id,
                        name: loggedInMember.name,
                        role: effectiveHubRole,
                      }
                    : undefined
                }
                staffList={staffList}
                onOpenSovereignApproval={
                  allowedTabs.includes('maestro_sovereign_approval')
                    ? () => setActiveTab('maestro_sovereign_approval')
                    : undefined
                }
                initialFocusTicketId={focusedResearchTicketId}
                onClearInitialFocusTicketId={() =>
                  setFocusedResearchTicketId(null)
                }
                initialResearchTickets={researchTicketsList}
                customerOrders={orders}
                onResearchTicketsSynced={(syncedDocs) => {
                  if (syncedDocs.length > 0) {
                    setResearchTicketsList(syncedDocs);
                    setResearchTicketsCount(syncedDocs.length);
                  }
                }}
                currentFamilyName={currentClientResult.familyName}
                currentClientResult={currentClientResult}
                isAlphaAlreadyMerged={isAlphaAlreadyMerged}
                onApproveAlphaMergeIntoAdam={(payload) => {
                  onApproveAlphaMergeIntoAdam(payload);
                  triggerToast(
                    payload.isAdamEnrichmentOnly
                      ? `تم إثراء عقدة "${payload.familyName}" في شجرة آدم بالمصادر الإضافية وإقفال التذكرة ✓`
                      : `تم اعتماد ربط "${payload.familyName}" بفرع (${payload.subRootName} — ${payload.motherTribeName}) في شجرة آدم ✓`
                  );
                }}
                onBackToClientDashboard={() => {
                  if (allowedTabs.includes('orders_support')) {
                    setActiveTab('orders_support');
                  } else {
                    onBackToPlatform();
                  }
                }}
                onSwitchToClientPreview={(familyName) => {
                  onPreviewClientOrder({
                    firstName: currentClientResult.clientName || 'حسن',
                    fatherName: currentClientResult.fatherName || '',
                    grandfatherName: currentClientResult.grandfatherName || '',
                    familyName: familyName || currentClientResult.familyName,
                    originCountry: currentClientResult.originCountry || 'السعودية',
                    originRegion: currentClientResult.originRegion || '',
                    accountType: currentClientAccountType,
                    stateMode: currentClientStateMode,
                    email: 'preview@juthori.com',
                  });
                }}
              />
              </div>
            </div>
          )}

        {/* =====================================================================
            PANEL 3: لوحة إدارة الطلبات وخدمة العملاء الموحدة (Orders, Live Subscriptions & Customer Care)
           ===================================================================== */}
        {activeTab === 'orders_support' &&
          allowedTabs.includes('orders_support') &&
          (() => {
            return (
              <div
                data-testid="unified-orders-subscriptions-workspace"
                className="space-y-4"
              >
                {/* Unified Institutional Header with Integrated 3 Workspace Tabs */}
                <JuthoriUnifiedPageHeader
                  title="إدارة الطلبات وخدمة العملاء"
                  icon={Headset}
                  tabs={[
                    { id: 'orders_subs', label: 'الطلبات والاشتراكات' },
                    { id: 'billing_ledger', label: 'سجل الاشتراكات' },
                    { id: 'charters_support', label: 'المواثيق والدعم الفني' },
                  ]}
                  activeTabId={ordersWorkspaceTab}
                  onTabChange={(id) =>
                    setOrdersWorkspaceTab(
                      id as 'orders_subs' | 'billing_ledger' | 'charters_support'
                    )
                  }
                />

                {/* TAB 1: Unified Customer Orders & Live Subscriptions */}
                {ordersWorkspaceTab === 'orders_subs' && (
                  <div className="space-y-4">
                    {/* Single-Row Unified Search & Quick Filters */}
                    <div className="bg-[#FFFEFA] rounded-2xl border border-[#D8C7B2] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="relative lg:w-72 shrink-0">
                        <Search className="w-4 h-4 text-[#1F1F1C]/50 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={orderSearchQuery}
                          onChange={(e) => setOrderSearchQuery(e.target.value)}
                          placeholder="ابحث بالاسم، العائلة، البريد، الكود أو رقم الطلب..."
                          className="w-full pr-9 pl-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#D8C7B2] text-xs font-semibold text-[#1F1F1C] placeholder:text-[#1F1F1C]/45 focus:outline-none focus:border-[#D97757]"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Filter className="w-3.5 h-3.5 text-[#1F1F1C]/55 ml-0.5 shrink-0" />
                        {[
                          { id: 'ALL', label: 'كل العملاء' },
                          { id: 'STRIPE', label: '💳 دفع Stripe' },
                          { id: 'INVITE_CODE', label: '🎟️ كود دعوة' },
                          { id: 'plan_premium', label: 'الباقة المميزة' },
                          { id: 'plan_basic', label: 'الباقة الأساسية' },
                          { id: 'plan_free', label: 'مجاني' },
                          { id: 'auto_adam_full', label: 'تطابق شجرة آدم' },
                          { id: 'staged_3_nodes', label: 'مشاريع ألفا' },
                          { id: 'open_research_ticket', label: 'تذكرة بحث مفتوحة' },
                        ].map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setOrderFilterMatch(f.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border whitespace-nowrap ${
                              orderFilterMatch === f.id
                                ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757]'
                                : 'bg-[#F5F1E8]/75 text-[#1F1F1C]/75 border-[#D8C7B2] hover:bg-[#E8DED2]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Unified Customer Orders & Subscriptions Table */}
                    <div className="bg-[#FFFEFA] rounded-2xl border border-[#D8C7B2] overflow-hidden">
                      <div className="px-5 py-3.5 bg-[#F5F1E8]/80 border-b border-[#D8C7B2] flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-[#1F1F1C]">
                          سجل طلبات واشتراكات العملاء
                        </h3>
                        <span className="text-[11px] font-bold text-[#1F1F1C]/65 tabular-nums">
                          عرض {filteredOrderEntries.length} من أصل {orders.length} عميل
                        </span>
                      </div>

                      {filteredOrderEntries.length === 0 ? (
                        <div className="p-10 text-center">
                          <p className="text-sm font-bold text-[#1F1F1C]/75">
                            لا توجد سجلات مطابقة للفلتر الحالي
                          </p>
                          <p className="text-xs text-[#1F1F1C]/60 mt-1">
                            جرّب اختيار «كل العملاء» أو مسح نص البحث لعرض جميع الطلبات والاشتراكات المسجلة.
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[860px] text-right border-collapse">
                            <thead>
                              <tr className="bg-[#FAF8F4] text-[#1F1F1C]/75 border-b border-[#E5D8C6] text-[11px] font-extrabold">
                                <th className="py-3 px-4">رقم الطلب</th>
                                <th className="py-3 px-4">العميل واللقب</th>
                                <th className="py-3 px-4">الدولة / المنطقة</th>
                                <th className="py-3 px-4">الباقة وقناة التفعيل</th>
                                <th className="py-3 px-4">حالة التطابق</th>
                                <th className="py-3 px-4">إجراءات</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EFE7DA] text-xs">
                              {filteredOrderEntries.map(
                                ({ order, billingRow, effectiveTier }) => {
                                  const planDisplayLabel = billingRow
                                    ? getPlanCycleArabicLabel(
                                        billingRow.planTier,
                                        billingRow.billingCycle
                                      )
                                    : order.accountStatus === 'annual_vip'
                                    ? 'الباقة المميزة — سنوي'
                                    : order.accountStatus === 'paid_5_root'
                                    ? 'الباقة الأساسية'
                                    : 'مجاني';

                                  const isStripe =
                                    billingRow?.activationChannel === 'STRIPE';
                                  const isInvite =
                                    billingRow?.activationChannel === 'INVITE_CODE';

                                  return (
                                    <tr
                                      key={order.id}
                                      className="hover:bg-[#FAF8F4] transition-colors"
                                    >
                                      <td className="py-3.5 px-4 font-mono font-bold text-[#1F1F1C] align-top">
                                        {order.id}
                                      </td>
                                      <td className="py-3.5 px-4 align-top">
                                        <div className="font-extrabold text-[#1F1F1C]">
                                          {order.fullName}
                                        </div>
                                        <div className="text-[11px] text-[#1F1F1C]/70 mt-0.5">
                                          اللقب:{' '}
                                          <span className="font-bold text-[#D97757]">
                                            {order.familyName}
                                          </span>{' '}
                                          ·{' '}
                                          <span className="font-mono">
                                            {order.email}
                                          </span>
                                        </div>
                                      </td>
                                      <td className="py-3.5 px-4 align-top">
                                        <span className="font-bold text-[#1F1F1C]">
                                          {order.originCountry}
                                        </span>
                                        {order.originRegion && (
                                          <div className="text-[11px] text-[#1F1F1C]/65 mt-0.5">
                                            {order.originRegion}
                                          </div>
                                        )}
                                      </td>
                                      <td className="py-3.5 px-4 align-top">
                                        <div className="space-y-1.5">
                                          <span
                                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold border whitespace-nowrap ${
                                              effectiveTier === 'premium'
                                                ? 'bg-[#1C2A3A] text-[#E6B86A] border-[#1C2A3A]'
                                                : effectiveTier === 'basic'
                                                ? 'bg-[#F5F1E8] text-[#1C2A3A] border-[#D8C7B2]'
                                                : 'bg-[#F5F1E8]/60 text-[#1F1F1C]/65 border-[#E5D8C6]'
                                            }`}
                                          >
                                            {effectiveTier === 'premium' && (
                                              <Crown className="w-3 h-3" />
                                            )}
                                            <span>{planDisplayLabel}</span>
                                          </span>

                                          {billingRow ? (
                                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                              {isStripe ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EEF5F0] text-[#2E5239] border border-[#C7DFCE] whitespace-nowrap">
                                                  💳 مفعّل — اشتراك Stripe
                                                </span>
                                              ) : isInvite ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FBF3E4] text-[#8B5E1A] border border-[#E6CFA6] whitespace-nowrap">
                                                  🎟️ مفعّل — كود دعوة
                                                  {billingRow.inviteReference
                                                    ? ` (${billingRow.inviteReference})`
                                                    : ''}
                                                </span>
                                              ) : (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                                                  مفعّل — تفعيل إداري
                                                </span>
                                              )}

                                              {billingRow.activatedAt && (
                                                <span className="text-[#1F1F1C]/60">
                                                  تفعيل:{' '}
                                                  {formatShortArabicDate(
                                                    billingRow.activatedAt
                                                  )}
                                                </span>
                                              )}
                                              {billingRow.expiresAt && (
                                                <span className="text-[#1F1F1C]/50">
                                                  · تجديد:{' '}
                                                  {formatShortArabicDate(
                                                    billingRow.expiresAt
                                                  )}
                                                </span>
                                              )}
                                            </div>
                                          ) : null}
                                        </div>
                                      </td>
                                      <td className="py-3.5 px-4 align-top">
                                        <span className="text-[11px] font-bold text-[#1F1F1C]/75">
                                          {order.nodesCountLabel}
                                        </span>
                                      </td>
                                      <td className="py-3.5 px-4 align-top">
                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setSelectedOrderForModal(order)
                                            }
                                            className="px-2.5 py-1.5 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] font-bold text-[11px] cursor-pointer whitespace-nowrap"
                                          >
                                            إدارة الحساب
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const stateMode =
                                                effectiveTier === 'premium' ||
                                                order.accountStatus === 'annual_vip'
                                                  ? DashboardStateMode.AnnualVip
                                                  : effectiveTier === 'basic' ||
                                                    order.accountStatus ===
                                                      'paid_5_root'
                                                  ? DashboardStateMode.State1Paid5Basic
                                                  : order.matchStatus ===
                                                    'open_research_ticket'
                                                  ? DashboardStateMode.State3Unmatched
                                                  : DashboardStateMode.State2MatchedUnpaid;

                                              onPreviewClientOrder({
                                                firstName: order.firstName,
                                                fatherName: order.fatherName,
                                                grandfatherName:
                                                  order.grandfatherName,
                                                familyName: order.familyName,
                                                originCountry: order.originCountry,
                                                originRegion: order.originRegion,
                                                accountType:
                                                  order.legalRole ===
                                                  'record_keeper'
                                                    ? AccountLegalType.RecordKeeper
                                                    : AccountLegalType.Individual,
                                                stateMode,
                                                email: order.email,
                                              });
                                            }}
                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] font-bold text-[11px] cursor-pointer whitespace-nowrap"
                                          >
                                            <Eye className="w-3 h-3" />
                                            <span>معاينة</span>
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                }
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: Live Subscriptions & Financial Ledger (Embedded — No Duplicate KPIs) */}
                {ordersWorkspaceTab === 'billing_ledger' && (
                  <AdminSubscriptionsLedgerTab
                    embeddedMode
                    onLedgerLoaded={handleEmbeddedLedgerLoaded}
                  />
                )}

                {/* TAB 3: Record Keeper Charter Requests & Support Tickets */}
                {ordersWorkspaceTab === 'charters_support' && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {/* Record Keeper Charter Requests */}
                    <div className="bg-[#FFFEFA] rounded-2xl border border-[#D8C7B2] p-5">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <FileSignature className="w-5 h-5 text-[#D97757]" />
                          <h3 className="text-sm font-extrabold text-[#1F1F1C]">
                            طلبات توثيق &quot;ميثاق أمين السجل&quot; (
                            {charterRequests.length})
                          </h3>
                        </div>
                      </div>

                      {charterRequests.length === 0 ? (
                        <div className="p-8 rounded-xl bg-[#F5F1E8]/70 border border-[#D8C7B2] text-center text-xs font-bold text-[#1F1F1C]/65">
                          لا توجد سجلات حالياً
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {charterRequests.map((req) => (
                            <div
                              key={req.id}
                              className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#D8C7B2] flex items-center justify-between gap-3"
                            >
                              <div>
                                <div className="text-xs font-extrabold text-[#1F1F1C]">
                                  {req.clientName} — عائلة ({req.familyName})
                                </div>
                                <div className="text-[11px] text-[#1F1F1C]/70 mt-0.5">
                                  {req.country} · رمز الشهادة:{' '}
                                  <span className="font-mono font-bold text-[#1F1F1C]">
                                    {req.charterCode}
                                  </span>
                                  {req.contractVersion
                                    ? ` · الإصدار: ${req.contractVersion}`
                                    : ''}
                                  {req.ipAddress ? ` · IP: ${req.ipAddress}` : ''}
                                </div>
                              </div>

                              {req.status === 'بانتظار الاعتماد' ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await approveCharterRequestInFirebase(req.id);
                                    setCharterRequests((prev) =>
                                      prev.map((c) =>
                                        c.id === req.id
                                          ? {
                                              ...c,
                                              status: 'معتمد (شجرتي مفعّلة)',
                                            }
                                          : c
                                      )
                                    );
                                    onManualUpgradeActiveClient(
                                      currentClientStateMode,
                                      AccountLegalType.RecordKeeper
                                    );
                                    void logTeamAction({
                                      action_type: 'APPROVE',
                                      module_key: 'ORDERS_SUPPORT',
                                      module_label_ar: 'الطلبات وخدمة العملاء',
                                      target_ref: req.id,
                                      summary_ar: `اعتماد ميثاق أمين السجل للعميل "${req.clientName}"`,
                                    });
                                    triggerToast(
                                      `تم اعتماد ميثاق أمين السجل للعميل "${req.clientName}" ✓`
                                    );
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                >
                                  اعتماد الميثاق
                                </button>
                              ) : (
                                <span className="px-2.5 py-1 rounded-lg bg-[#EEF5F0] text-[#2E5239] border border-[#C7DFCE] text-[11px] font-bold whitespace-nowrap">
                                  {req.status}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Support Tickets */}
                    <div className="bg-[#FFFEFA] rounded-2xl border border-[#D8C7B2] p-5">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="w-5 h-5 text-[#D97757]" />
                          <h3 className="text-sm font-extrabold text-[#1F1F1C]">
                            تذاكر الدعم الفني والاستفسارات ({supportTickets.length})
                          </h3>
                        </div>
                      </div>

                      {supportTickets.length === 0 ? (
                        <div className="p-8 rounded-xl bg-[#F5F1E8]/70 border border-[#D8C7B2] text-center text-xs font-bold text-[#1F1F1C]/65">
                          لا توجد سجلات حالياً
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {supportTickets.map((t) => (
                            <div
                              key={t.id}
                              className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#D8C7B2] flex items-center justify-between gap-3"
                            >
                              <div>
                                <div className="text-xs font-extrabold text-[#1F1F1C]">
                                  {t.clientName} ({t.email})
                                </div>
                                <div className="text-[11px] text-[#1F1F1C]/70 mt-0.5">
                                  {t.subject}
                                </div>
                              </div>

                              {t.status === 'مفتوح' ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await resolveSupportTicketInFirebase(t.id);
                                    setSupportTickets((prev) =>
                                      prev.map((item) =>
                                        item.id === t.id
                                          ? { ...item, status: 'تم الحل' }
                                          : item
                                      )
                                    );
                                    void logTeamAction({
                                      action_type: 'STATUS_CHANGE',
                                      module_key: 'ORDERS_SUPPORT',
                                      module_label_ar: 'الطلبات وخدمة العملاء',
                                      target_ref: t.id,
                                      summary_ar: `إغلاق تذكرة الدعم الفني للعميل "${t.clientName}"`,
                                    });
                                    triggerToast(
                                      `تم إغلاق تذكرة الدعم (${t.id}) ✓`
                                    );
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                >
                                  تحديد كـ &quot;تم الحل&quot;
                                </button>
                              ) : (
                                <span className="px-2.5 py-1 rounded-lg bg-[#EEF5F0] text-[#2E5239] border border-[#C7DFCE] text-[11px] font-bold whitespace-nowrap">
                                  تم الحل ✓
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

        {/* =====================================================================
            PANEL 4: إدارة تحرير المركز المعرفي (Knowledge Center CMS)
           ===================================================================== */}
        {activeTab === 'knowledge_cms' && allowedTabs.includes('knowledge_cms') && (() => {
          const normalizedName = (loggedInMember?.name || '').trim().toLowerCase();
          const isMineArticle = (art: KnowledgeArticleRecord) => {
            if (!normalizedName) return false;
            return [art.editor, art.author, art.authorName]
              .filter(Boolean)
              .map((v) => String(v).trim().toLowerCase())
              .some((f) => f === normalizedName || f.includes(normalizedName));
          };
          const articlesWithRigor = knowledgeArticles.map((art) => ({
            article: art,
            rigor: computeArticleRigorScore(art),
          }));

          // Dynamic filter options built from schema + real Firestore articles
          const sectionOptions = Array.from(
            new Set([
              ...Object.keys(KNOWLEDGE_BASE_SECTIONS),
              ...knowledgeArticles
                .map((art) => (art.section || '').trim())
                .filter(Boolean),
            ])
          );

          const subFilterOptions = Array.from(
            new Set(
              cmsSectionFilter !== 'ALL'
                ? [
                    ...(KNOWLEDGE_BASE_SECTIONS[cmsSectionFilter]?.baseFilters || []),
                    ...knowledgeArticles
                      .filter(
                        (art) =>
                          (art.section || 'الروايات والذاكرة') === cmsSectionFilter
                      )
                      .map((art) => (art.filter || '').trim())
                      .filter(Boolean),
                  ]
                : [
                    ...Object.values(KNOWLEDGE_BASE_SECTIONS).flatMap(
                      (cfg) => cfg.baseFilters || []
                    ),
                    ...knowledgeArticles
                      .map((art) => (art.filter || '').trim())
                      .filter(Boolean),
                  ]
            )
          );

          const countrySubFilterOptions = subFilterOptions
            .filter((flt) => isCmsCountrySubSection(flt, knowledgeArticles))
            .sort((a, b) => a.localeCompare(b, 'ar'));
          const otherSubFilterOptions = subFilterOptions.filter(
            (flt) => !isCmsCountrySubSection(flt, knowledgeArticles)
          );

          const authorOptions = Array.from(
            new Set(
              knowledgeArticles
                .map((art) => (art.author || art.authorName || '').trim())
                .filter(Boolean)
            )
          ).sort((a, b) => a.localeCompare(b, 'ar'));

          const editorOptions = Array.from(
            new Set(
              knowledgeArticles
                .map((art) => (art.editor || '').trim())
                .filter(Boolean)
            )
          ).sort((a, b) => a.localeCompare(b, 'ar'));

          const normalizedSearch = normalizeCmsArabicText(cmsSearchQuery);

          const filteredCmsArticles = articlesWithRigor
            .filter(({ article, rigor }) => {
              if (cmsFilterMode === 'needs_work') {
                if (!(article.status === 'draft' || rigor.score < 85)) return false;
              } else if (cmsFilterMode === 'mine') {
                if (!isMineArticle(article)) return false;
              }

              if (normalizedSearch) {
                const normTitle = normalizeCmsArabicText(article.title || '');
                if (!normTitle.includes(normalizedSearch)) return false;
              }

              if (cmsTypeFilter !== 'ALL') {
                const artType = article.type || 'مقال';
                if (artType !== cmsTypeFilter) return false;
              }

              if (cmsSectionFilter !== 'ALL') {
                const artSection = article.section || 'الروايات والذاكرة';
                if (artSection !== cmsSectionFilter) return false;
              }

              if (cmsSubFilter !== 'ALL') {
                const artFilter = (article.filter || 'عام').trim();
                if (artFilter !== cmsSubFilter) return false;
              }

              if (cmsStatusFilter !== 'ALL') {
                const isDraft = article.status === 'draft';
                if (cmsStatusFilter === 'draft' && !isDraft) return false;
                if (cmsStatusFilter === 'published' && isDraft) return false;
              }

              if (cmsAuthorFilter !== 'ALL') {
                const artAuthor = (article.author || article.authorName || '').trim();
                if (artAuthor !== cmsAuthorFilter) return false;
              }

              if (cmsEditorFilter !== 'ALL') {
                const artEditor = (article.editor || '').trim();
                if (artEditor !== cmsEditorFilter) return false;
              }

              if (cmsDateFilter) {
                const pubDate = (article.publishDate || '').trim();
                const createdDate = (article.createdAt || '').trim();
                const matchesDate =
                  pubDate.startsWith(cmsDateFilter) ||
                  createdDate.startsWith(cmsDateFilter);
                if (!matchesDate) return false;
              }

              return true;
            })
            .sort((a, b) => {
              const tsA = getCmsArticleSortTimestamp(a.article);
              const tsB = getCmsArticleSortTimestamp(b.article);
              if (tsA !== tsB) {
                return cmsSortOrder === 'newest' ? tsB - tsA : tsA - tsB;
              }
              return (a.article.title || '').localeCompare(b.article.title || '', 'ar');
            });

          const activeFiltersCount =
            (cmsFilterMode !== 'all' ? 1 : 0) +
            (normalizedSearch ? 1 : 0) +
            (cmsTypeFilter !== 'ALL' ? 1 : 0) +
            (cmsSectionFilter !== 'ALL' ? 1 : 0) +
            (cmsSubFilter !== 'ALL' ? 1 : 0) +
            (cmsStatusFilter !== 'ALL' ? 1 : 0) +
            (cmsAuthorFilter !== 'ALL' ? 1 : 0) +
            (cmsEditorFilter !== 'ALL' ? 1 : 0) +
            (cmsDateFilter ? 1 : 0);

          const hasAnyActiveFilter = activeFiltersCount > 0;

          const totalFilteredCount = filteredCmsArticles.length;
          const totalPages = Math.max(
            1,
            Math.ceil(totalFilteredCount / CMS_PAGE_SIZE)
          );
          const safeCurrentPage = Math.min(cmsCurrentPage, totalPages);
          const pageStartIndex = (safeCurrentPage - 1) * CMS_PAGE_SIZE;
          const paginatedCmsArticles = filteredCmsArticles.slice(
            pageStartIndex,
            pageStartIndex + CMS_PAGE_SIZE
          );
          const showingFrom = totalFilteredCount === 0 ? 0 : pageStartIndex + 1;
          const showingTo = Math.min(
            pageStartIndex + CMS_PAGE_SIZE,
            totalFilteredCount
          );
          const paginationRange = buildCmsPaginationRange(
            safeCurrentPage,
            totalPages
          );

          const goToCmsPage = (targetPage: number) => {
            const clamped = Math.max(1, Math.min(totalPages, targetPage));
            setCmsCurrentPage(clamped);
            cmsCardTopRef.current?.scrollIntoView({
              behavior: 'smooth',
              block: 'start',
            });
          };

          const handleSectionFilterChange = (nextSection: string) => {
            setCmsSectionFilter(nextSection);
            if (nextSection === 'ALL') return;
            const validNextSubs = new Set([
              ...(KNOWLEDGE_BASE_SECTIONS[nextSection]?.baseFilters || []),
              ...knowledgeArticles
                .filter(
                  (art) => (art.section || 'الروايات والذاكرة') === nextSection
                )
                .map((art) => (art.filter || '').trim())
                .filter(Boolean),
            ]);
            if (cmsSubFilter !== 'ALL' && !validNextSubs.has(cmsSubFilter)) {
              setCmsSubFilter('ALL');
            }
          };

          return (
          <div className="space-y-4">
            <JuthoriUnifiedPageHeader
              title="إدارة تحرير المركز المعرفي"
              icon={BookOpen}
              actions={
                <>
                  <button
                    type="button"
                    onClick={() => setPreviewKnowledgeCenter((v) => !v)}
                    className="h-10 px-3.5 rounded-xl bg-white hover:bg-[#FAF6EE] text-[#2C221E] border border-[#DFD1BE] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#C26D4A]" />
                    <span>
                      {previewKnowledgeCenter
                        ? 'إخفاء المعاينة'
                        : 'معاينة المركز المعرفي'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewArticleModal()}
                    className="h-10 px-4 bg-[#C26D4A] hover:bg-[#AA5B3B] text-[#FAF6EE] rounded-xl transition-colors text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة مادة جديدة</span>
                  </button>
                </>
              }
            />

            <div
              ref={cmsCardTopRef}
              className="bg-[#FCF9F4] rounded-2xl shadow-2xs border border-[#E2D5C3] overflow-hidden"
            >
              <div className="p-4 sm:p-5 border-b border-[#E2D5C3] space-y-4">

                {/* شريط البحث السريع + عداد النتائج + الفلاتر الشاملة */}
                <div className="rounded-xl bg-[#F5F1E8]/80 border border-[#D8C7B2] p-3.5 space-y-3">
                  {/* الصف الأول: البحث اللحظي بالعنوان وبجانبه عداد النتائج وزر مسح الفلاتر */}
                  <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
                    <div className="flex-1 relative">
                      <Search className="w-4 h-4 text-[#D97757] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={cmsSearchQuery}
                        onChange={(e) => setCmsSearchQuery(e.target.value)}
                        placeholder="ابحث سريعاً بكتابة الحروف الأولى من عنوان المقال..."
                        aria-label="البحث السريع في عناوين المقالات"
                        className="w-full pr-10 pl-9 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] focus:border-[#D97757] focus:ring-2 focus:ring-[#D97757]/25 outline-none text-xs sm:text-sm font-medium text-[#1F1F1C] placeholder:text-[#1F1F1C]/70 transition"
                      />
                      {cmsSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setCmsSearchQuery('')}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#1F1F1C]/70 hover:text-[#1F1F1C] hover:bg-[#F5F1E8] transition cursor-pointer"
                          title="مسح نص البحث"
                          aria-label="مسح نص البحث"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* عداد النتائج المطابقة + زر مسح الفلاتر بجانب شريط البحث */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C]">
                        <Filter className="w-3.5 h-3.5 text-[#D97757]" />
                        <span>
                          النتائج المطابقة:{' '}
                          <span className="text-[#D97757] font-extrabold">
                            {totalFilteredCount}
                          </span>
                          <span className="text-[#1F1F1C]/70 font-semibold">
                            {' '}
                            من أصل {knowledgeArticles.length} مقال
                          </span>
                        </span>
                        {activeFiltersCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#D97757]/15 text-[#D97757] text-[10px] font-extrabold">
                            {activeFiltersCount} فلتر
                          </span>
                        )}
                      </div>

                      {hasAnyActiveFilter && (
                        <button
                          type="button"
                          onClick={resetAllCmsFilters}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2]/60 text-[#D97757] border border-[#D97757]/55 text-xs font-bold transition cursor-pointer"
                          title="مسح جميع الفلاتر والعودة لعرض كل المقالات"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>مسح الفلاتر</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* الصف الثاني: فلاتر حقول المقال السبعة */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2.5">
                    {/* نوع الموضوع */}
                    <label className="block space-y-1">
                      <span className="block text-[11px] font-bold text-[#1F1F1C]/70">
                        نوع الموضوع
                      </span>
                      <select
                        value={cmsTypeFilter}
                        onChange={(e) =>
                          setCmsTypeFilter(
                            e.target.value as 'ALL' | KnowledgeContentType
                          )
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] focus:border-[#D97757] outline-none text-xs font-semibold text-[#1F1F1C] cursor-pointer"
                      >
                        <option value="ALL">الكل</option>
                        <option value="مقال">مقال</option>
                        <option value="فيديو">فيديو</option>
                      </select>
                    </label>

                    {/* القسم الرئيسي */}
                    <label className="block space-y-1">
                      <span className="block text-[11px] font-bold text-[#1F1F1C]/70">
                        القسم الرئيسي
                      </span>
                      <select
                        value={cmsSectionFilter}
                        onChange={(e) =>
                          handleSectionFilterChange(e.target.value)
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] focus:border-[#D97757] outline-none text-xs font-semibold text-[#1F1F1C] cursor-pointer"
                      >
                        <option value="ALL">كل الأقسام</option>
                        {sectionOptions.map((sec) => (
                          <option key={sec} value={sec}>
                            {sec}
                          </option>
                        ))}
                      </select>
                    </label>

                    {/* القسم الفرعي (مع فصل بصري واضح بين الدول وباقي الأقسام الفرعية) */}
                    <label className="block space-y-1">
                      <span className="block text-[11px] font-bold text-[#1F1F1C]/70">
                        القسم الفرعي
                      </span>
                      <select
                        value={cmsSubFilter}
                        onChange={(e) => setCmsSubFilter(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] focus:border-[#D97757] outline-none text-xs font-semibold text-[#1F1F1C] cursor-pointer"
                      >
                        <option value="ALL">الكل</option>
                        {otherSubFilterOptions.length > 0 && (
                          <optgroup label="── الأقسام والتصنيفات ──">
                            {otherSubFilterOptions.map((flt) => (
                              <option key={`other-${flt}`} value={flt}>
                                {flt}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {countrySubFilterOptions.length > 0 && (
                          <optgroup label="── الدول ──">
                            {countrySubFilterOptions.map((country) => (
                              <option key={`country-${country}`} value={country}>
                                {country}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </label>

                    {/* حالة النشر */}
                    <label className="block space-y-1">
                      <span className="block text-[11px] font-bold text-[#1F1F1C]/70">
                        حالة النشر
                      </span>
                      <select
                        value={cmsStatusFilter}
                        onChange={(e) =>
                          setCmsStatusFilter(
                            e.target.value as 'ALL' | 'published' | 'draft'
                          )
                        }
                        className="w-full px-2.5 py-2 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] focus:border-[#D97757] outline-none text-xs font-semibold text-[#1F1F1C] cursor-pointer"
                      >
                        <option value="ALL">الكل</option>
                        <option value="published">منشور للجمهور</option>
                        <option value="draft">مسودة تحريرية</option>
                      </select>
                    </label>

                    {/* تاريخ إدخال / نشر المقال */}
                    <div className="space-y-1">
                      <span className="flex items-center justify-between text-[11px] font-bold text-[#1F1F1C]/70">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-[#D97757]" />
                          <span>تاريخ المقال</span>
                        </span>
                        {cmsDateFilter && (
                          <button
                            type="button"
                            onClick={() => setCmsDateFilter('')}
                            className="text-[10px] text-[#D97757] hover:underline cursor-pointer"
                          >
                            مسح
                          </button>
                        )}
                      </span>
                      <input
                        type="date"
                        dir="ltr"
                        value={cmsDateFilter}
                        onChange={(e) => setCmsDateFilter(e.target.value)}
                        aria-label="تصفية حسب تاريخ إدخال أو نشر المقال"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] focus:border-[#D97757] outline-none text-xs font-mono text-[#1F1F1C] cursor-pointer"
                      />
                    </div>

                    {/* الكاتب / المنتج */}
                    <label className="block space-y-1">
                      <span className="block text-[11px] font-bold text-[#1F1F1C]/70">
                        الكاتب / المنتج
                      </span>
                      <select
                        value={cmsAuthorFilter}
                        onChange={(e) => setCmsAuthorFilter(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] focus:border-[#D97757] outline-none text-xs font-semibold text-[#1F1F1C] cursor-pointer"
                      >
                        <option value="ALL">الكل</option>
                        {authorOptions.map((authorName) => (
                          <option key={authorName} value={authorName}>
                            {authorName}
                          </option>
                        ))}
                      </select>
                    </label>

                    {/* تحرير */}
                    <label className="block space-y-1">
                      <span className="block text-[11px] font-bold text-[#1F1F1C]/70">
                        تحرير
                      </span>
                      <select
                        value={cmsEditorFilter}
                        onChange={(e) => setCmsEditorFilter(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] focus:border-[#D97757] outline-none text-xs font-semibold text-[#1F1F1C] cursor-pointer"
                      >
                        <option value="ALL">الكل</option>
                        {editorOptions.map((editorName) => (
                          <option key={editorName} value={editorName}>
                            {editorName}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-right border-collapse">
                  <thead className="bg-[#F5F1E8] border-b border-[#D8C7B2] text-[#1F1F1C]/70 text-xs font-bold">
                    <tr>
                      <th className="p-4">العنوان</th>
                      <th className="p-4">النوع</th>
                      <th className="p-4">القسم / القسم الفرعي</th>
                      <th className="p-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setCmsSortOrder((prev) =>
                              prev === 'newest' ? 'oldest' : 'newest'
                            )
                          }
                          title={
                            cmsSortOrder === 'newest'
                              ? 'مرتّب من الأحدث إلى الأقدم — اضغط للعرض من الأقدم إلى الأحدث'
                              : 'مرتّب من الأقدم إلى الأحدث — اضغط للعرض من الأحدث إلى الأقدم'
                          }
                          aria-label={
                            cmsSortOrder === 'newest'
                              ? 'تاريخ النشر (الأحدث أولاً) — اضغط لعكس الترتيب'
                              : 'تاريخ النشر (الأقدم أولاً) — اضغط لعكس الترتيب'
                          }
                          className="inline-flex items-center gap-1.5 text-[#1F1F1C] hover:text-[#D97757] transition-colors cursor-pointer group"
                        >
                          <span>تاريخ النشر</span>
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#F5F1E8] border border-[#D8C7B2] group-hover:border-[#D97757] text-[#D97757] transition-colors">
                            {cmsSortOrder === 'newest' ? (
                              <ArrowDown className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUp className="w-3.5 h-3.5" />
                            )}
                          </span>
                        </button>
                      </th>
                      <th className="p-4">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D8C7B2] text-xs sm:text-sm">
                    {paginatedCmsArticles.map(({ article, rigor }) => {
                      const artType = article.type || 'مقال';
                      const artSection = article.section || 'الروايات والذاكرة';
                      const artFilter = article.filter || 'عام';
                      return (
                        <tr
                          key={article.id}
                          className="hover:bg-[#F5F1E8] transition-colors"
                        >
                          <td className="p-4 font-bold text-[#1F1F1C]">
                            <div className="flex items-center gap-3">
                              <div className="w-20 aspect-video rounded-lg overflow-hidden bg-[#E8DED2] border border-[#D97757]/40 shrink-0">
                                <ResilientImage
                                  src={article.coverImageUrl || ''}
                                  alt={article.title}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span>{article.title}</span>
                                  {article.status === 'draft' && (
                                    <span className="px-2 py-0.5 rounded bg-[#E8DED2] text-[#1F1F1C] text-[10px] font-bold">
                                      مسودة
                                    </span>
                                  )}
                                  <span
                                    title={rigor.hint}
                                    className={`px-2 py-0.5 rounded text-[10px] font-extrabold font-mono border ${
                                      rigor.score >= 85
                                        ? 'bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2]'
                                        : rigor.score >= 65
                                          ? 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/60'
                                          : 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/50'
                                    }`}
                                  >
                                    رصانة {rigor.score}%
                                  </span>
                                </div>
                                {(article.author || article.authorName) && (
                                  <div className="text-[11px] font-normal text-[#1F1F1C]/70 mt-0.5">
                                    {article.author || article.authorName}
                                    {article.editor
                                      ? ` · تحرير: ${article.editor}`
                                      : ''}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap ${
                                artType === 'مقال'
                                  ? 'bg-[#F5F1E8] text-[#D97757] border border-[#D97757]/50'
                                  : 'bg-[#D97757]/15 text-[#D97757] border border-[#D97757]/30'
                              }`}
                            >
                              {artType === 'فيديو' ? (
                                <Video className="w-3 h-3" />
                              ) : (
                                <FileText className="w-3 h-3" />
                              )}
                              <span>{artType}</span>
                            </span>
                          </td>
                          <td className="p-4 text-[#1F1F1C]/70">
                            <div className="font-bold text-[#1F1F1C]">
                              {artSection}
                            </div>
                            <div className="text-xs text-[#1F1F1C]/70">{artFilter}</div>
                          </td>
                          <td
                            dir="ltr"
                            className="p-4 text-[#1F1F1C]/70 font-mono text-xs whitespace-nowrap text-right"
                          >
                            {article.publishDate || 'غير محدد'}
                          </td>
                          <td className="p-4">
                            <div className="flex flex-wrap items-center gap-2">
                              {isSovereignExecutiveRole(effectiveHubRole) &&
                                article.status !== 'draft' && (() => {
                                  const validFeaturedIds = featuredHomeArticleIds.filter(
                                    (id) =>
                                      knowledgeArticles.some(
                                        (a) => a.id === id && a.status !== 'draft'
                                      )
                                  );
                                  const featuredPos = validFeaturedIds.indexOf(article.id);
                                  const isSelectedForHome = featuredPos !== -1;
                                  const isUpdating = savingFeaturedArticleId === article.id;
                                  return (
                                    <button
                                      type="button"
                                      disabled={isUpdating}
                                      onClick={() =>
                                        handleToggleHomepageFeaturedArticle(article)
                                      }
                                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                                        isSelectedForHome
                                          ? 'bg-[#C26D4A] hover:bg-[#A95A3A] text-[#FAF6EE] border border-[#C26D4A]'
                                          : 'bg-[#FAF6EE] hover:bg-[#F4E6DC] text-[#5C4736] border border-[#DFD1BE]'
                                      }`}
                                      title={
                                        isSelectedForHome
                                          ? 'إزالة من مختارات الصفحة الرئيسية'
                                          : 'اعتماد هذا المقال للعرض في الصفحة الرئيسية (بحد أقصى 3 مقالات)'
                                      }
                                    >
                                      <span>
                                        {isSelectedForHome
                                          ? `★ مختار للرئيسية (${featuredPos + 1}/3)`
                                          : '☆ عرض بالرئيسية'}
                                      </span>
                                    </button>
                                  );
                                })()}
                              <button
                                type="button"
                                onClick={() => openEditArticleModal(article)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[#D97757] hover:bg-[#F5F1E8] border border-[#D97757]/40 rounded-lg transition-colors text-xs font-bold cursor-pointer"
                                title="تعديل"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>تعديل</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteArticle(article)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[#D97757] hover:bg-[#F5F1E8] border border-[#D8C7B2] rounded-lg transition-colors text-xs font-bold cursor-pointer"
                                title="حذف"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>حذف</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {totalFilteredCount === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="p-10 text-center text-[#1F1F1C]/70 space-y-2.5"
                        >
                          <div className="font-bold text-sm text-[#1F1F1C]">
                            {knowledgeArticles.length === 0
                              ? 'لا توجد مقالات مضافة بعد'
                              : 'لا توجد مقالات مطابقة لمعايير البحث والتصفية الحالية'}
                          </div>
                          {hasAnyActiveFilter && knowledgeArticles.length > 0 && (
                            <button
                              type="button"
                              onClick={resetAllCmsFilters}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#D97757] border border-[#D97757] text-xs font-bold transition cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>عرض كل المقالات ({knowledgeArticles.length})</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* تذييل الجدول: عداد العرض + أزرار التنقل بين الصفحات (10 مقالات في الصفحة) */}
              {totalFilteredCount > 0 && (
                <div className="px-5 py-3.5 bg-[#F5F1E8] border-t border-[#D8C7B2] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-bold text-[#1F1F1C]/70">
                    عرض{' '}
                    <span className="text-[#1F1F1C] font-extrabold font-mono">
                      {showingFrom}–{showingTo}
                    </span>{' '}
                    من أصل{' '}
                    <span className="text-[#D97757] font-extrabold font-mono">
                      {totalFilteredCount}
                    </span>{' '}
                    مقال
                    {totalFilteredCount !== knowledgeArticles.length && (
                      <span className="text-[#1F1F1C]/70 font-semibold">
                        {' '}
                        (إجمالي المركز: {knowledgeArticles.length})
                      </span>
                    )}
                    <span className="text-[#1F1F1C]/70 font-semibold mr-2">
                      · صفحة {safeCurrentPage} من {totalPages}
                    </span>
                  </div>

                  {totalPages > 1 && (
                    <nav
                      aria-label="التنقل بين صفحات المقالات"
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      <button
                        type="button"
                        disabled={safeCurrentPage <= 1}
                        onClick={() => goToCmsPage(safeCurrentPage - 1)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] hover:bg-[#E8DED2]/60 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                        <span>السابق</span>
                      </button>

                      {paginationRange.map((entry, idx) =>
                        entry === 'ellipsis' ? (
                          <span
                            key={`ellipsis-${idx}`}
                            className="px-2 text-xs font-bold text-[#1F1F1C]/70 select-none"
                          >
                            …
                          </span>
                        ) : (
                          <button
                            key={entry}
                            type="button"
                            onClick={() => goToCmsPage(entry)}
                            aria-current={
                              entry === safeCurrentPage ? 'page' : undefined
                            }
                            className={`min-w-8 h-8 px-2 rounded-lg text-xs font-extrabold font-mono border transition cursor-pointer ${
                              entry === safeCurrentPage
                                ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757] shadow-xs'
                                : 'bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2] hover:bg-[#E8DED2]/70'
                            }`}
                          >
                            {entry}
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        disabled={safeCurrentPage >= totalPages}
                        onClick={() => goToCmsPage(safeCurrentPage + 1)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] hover:bg-[#E8DED2]/60 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        <span>التالي</span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                    </nav>
                  )}
                </div>
              )}
            </div>

            {previewKnowledgeCenter && (
              <div className="bg-[#F5F1E8] rounded-3xl border border-[#D97757]/45 p-5 sm:p-8 shadow-sm">
                <KnowledgeCenterView articles={knowledgeArticles} />
              </div>
            )}
          </div>
          );
        })()}

        {/* =====================================================================
            PANEL 4B: استوديو كشّافي ومكتبة المقترحات والإسناد التلقائي
           ===================================================================== */}
        {activeTab === 'kashafi_studio' &&
          allowedTabs.includes('kashafi_studio') && (
            <KashafiAdminStudio
              activeAdminId={loggedInMember?.id || 'admin_kashafi'}
              activeAdminName={loggedInMember?.name || 'الإدارة العامة'}
              activeAdminRole={loggedInMember?.role || 'مدير عام'}
              customerOrders={orders}
              staffList={staffList}
              onToast={triggerToast}
            />
          )}

        {/* Live Subscriptions Ledger is now unified inside PANEL 3 (orders_support) */}

        {/* =====================================================================
            PANEL 5: لوحة التقارير والتحليلات العليا (Executive BI & Score/Tier Governance Suite)
           ===================================================================== */}
        {activeTab === 'executive_reports' &&
          allowedTabs.includes('executive_reports') && (
            <div className="space-y-6">
              <ExecutiveReportsSuite
                loggedInMember={loggedInMember}
                staffList={staffList}
                researchTicketsList={researchTicketsList}
                orders={orders}
                supportTickets={supportTickets}
                charterRequests={charterRequests}
                knowledgeArticles={knowledgeArticles}
                lake4Stats={lake4Stats}
                pendingSovereignAdamCount={pendingSovereignAdamCount}
                onOpenServerInspector={() => setIsServerInspectorOpen(true)}
              />

              <LiveBackendEndpointInspectorModal
                isOpen={isServerInspectorOpen}
                onClose={() => setIsServerInspectorOpen(false)}
              />
            </div>
          )}

        {/* =====================================================================
            PANEL 6: الإحصائيات وسجلات الفريق (Sovereign Master Stats & Team Audit Trail)
           ===================================================================== */}
        {activeTab === 'stats_team_audit' &&
          allowedTabs.includes('stats_team_audit') &&
          loggedInMember && (
            <StatsAndTeamAuditTab
              staffMembers={staffList}
              activeStaffName={loggedInMember.name}
              activeStaffEmail={loggedInMember.email}
              activeStaffRole={effectiveHubRole}
            />
          )}
      </main>

      {/* Quiet Editorial Footer (Matches Platform Homepage Footer) */}
      <footer className="border-t border-[#D97757]/30 bg-[#E8DED2]/70 py-12 mt-auto">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center text-center space-y-3.5">
            <JuthoriLogo
              size="sm"
              onClick={onBackToPlatform}
              confirmHomeNavigation
              confirmAlign="center"
            />

            <p className="text-sm sm:text-base font-display font-bold text-[#1F1F1C] pt-1">
              ما لا يُوثق اليوم… قد يصبح مجرد رواية غامضة غدًا.
            </p>

            <p className="text-xs sm:text-sm text-[#1F1F1C]/80 leading-relaxed font-sans">
              تعمل المنصة من خلال شركة جينيا لاب - الولايات المتحدة الأمريكية.
            </p>

            <p className="text-xs sm:text-sm text-[#1F1F1C]/75 font-sans" dir="rtl">
              منصة الأنساب والإرث العائلي العربي — juthori.com
            </p>

            <p className="text-xs text-[#1F1F1C]/70 font-sans" dir="rtl">
              جميع الحقوق محفوظة. جذوري © 2026
            </p>
          </div>
        </div>
      </footer>

      {/* =======================================================================
          MODAL 1: Add & Invite New Staff Member (/Team)
         ======================================================================= */}
      {showAddStaffModal && (
        <div className="fixed inset-0 z-50 bg-[#1F1F1C]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#F5F1E8] rounded-3xl border border-[#D97757]/50 max-w-2xl w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl my-auto">
            <h3 className="text-base font-bold text-[#1F1F1C] mb-1">
              إضافة عضو جديد في فريق العمل (/Team)
            </h3>
            <p className="text-xs text-[#1F1F1C]/70 mb-4">
              سيتم تسجيل الحساب مباشرة في{' '}
              <span className="font-bold text-[#1F1F1C]">
                Firebase Authentication
              </span>{' '}
              وقاعدة بيانات{' '}
              <span className="font-bold text-[#1F1F1C]">Firestore</span>، وإرسال دعوة
              رسمية من{' '}
              <span dir="ltr" className="font-mono font-bold">
                info@Juthori.com
              </span>{' '}
              عبر Resend API.
            </p>

            {addStaffError && (
              <div className="mb-3.5 p-3 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#D97757] leading-relaxed">
                {addStaffError}
              </div>
            )}

            <form onSubmit={handleAddStaffMember} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#1F1F1C]/70 mb-1">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={newStaffName}
                  onChange={(e) => {
                    setNewStaffName(e.target.value);
                    if (addStaffError) setAddStaffError(null);
                  }}
                  placeholder="مثال: الباحث كريم"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1F1F1C]/70 mb-1">
                  البريد الإلكتروني الرسمي (غير قابل للتكرار)
                </label>
                <input
                  type="email"
                  dir="ltr"
                  required
                  value={newStaffEmail}
                  onChange={(e) => {
                    setNewStaffEmail(e.target.value);
                    if (addStaffError) setAddStaffError(null);
                  }}
                  placeholder="member@juthori.com"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs text-[#1F1F1C]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1F1F1C]/70 mb-1">
                  كلمة المرور المبدئية (6 خانات على الأقل للتسجيل في Firebase Auth)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  minLength={6}
                  value={newStaffPassword}
                  onChange={(e) => {
                    setNewStaffPassword(e.target.value);
                    if (addStaffError) setAddStaffError(null);
                  }}
                  placeholder="Juthori@2026"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-mono text-[#1F1F1C]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1F1F1C]/70 mb-1">
                  الدور الوظيفي
                </label>
                <select
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value as TeamRoleType)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                >
                  {ALL_TEAM_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {newStaffRole === 'مدير البحوث' && (
                <JurisdictionScopeEditor
                  value={newStaffJurisdiction}
                  onChange={setNewStaffJurisdiction}
                />
              )}

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setAddStaffError(null);
                    setShowAddStaffModal(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#E8DED2] text-xs font-bold text-[#1F1F1C] cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isAddingStaff}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8] text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {isAddingStaff ? 'جاري التسجيل والإرسال...' : 'اعتماد العضو وإرسال الدعوة'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =======================================================================
          MODAL 1.5: Edit Dual Jurisdiction Scope for Research Manager
         ======================================================================= */}
      {editingJurisdictionMember && (
        <div className="fixed inset-0 z-50 bg-[#1F1F1C]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#F5F1E8] rounded-3xl border border-[#2D6A4F]/40 max-w-2xl w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-[#D8C7B2] pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#1F1F1C] flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#2D6A4F]" />
                  <span>
                    تعديل نطاق اختصاص مدير البحوث: {editingJurisdictionMember.name}
                  </span>
                </h3>
                <p className="text-[11px] text-[#1F1F1C]/65 mt-0.5">
                  تُحفظ التعديلات في قاعدة بيانات الفريق وتُزامن فورياً مع محرك التوجيه الآلي للتذاكر.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingJurisdictionMember(null)}
                className="px-3 py-1 rounded-lg bg-[#E8DED2] text-xs font-bold text-[#1F1F1C] cursor-pointer"
              >
                إغلاق
              </button>
            </div>

            <JurisdictionScopeEditor
              value={editingJurisdictionDraft}
              onChange={setEditingJurisdictionDraft}
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#D8C7B2]">
              <button
                type="button"
                onClick={() => setEditingJurisdictionMember(null)}
                className="px-4 py-2 rounded-xl bg-[#E8DED2] text-xs font-bold text-[#1F1F1C] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={isSavingJurisdiction}
                onClick={() => void handleSaveEditedJurisdiction()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#2D6A4F] hover:bg-[#23533E] text-[#F5F1E8] text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {isSavingJurisdiction
                    ? 'جاري الحفظ والمزامنة...'
                    : 'حفظ نطاق الاختصاص ومزامنته'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =======================================================================
          MODAL 2: Manage Customer Order & Subscription Override
         ======================================================================= */}
      {selectedOrderForModal && (
        <div className="fixed inset-0 z-50 bg-[#1F1F1C]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#F5F1E8] rounded-3xl border border-[#D97757]/50 max-w-lg w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-[#D8C7B2] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#1F1F1C]">
                  إدارة حساب وطلب العميل: {selectedOrderForModal.fullName}
                </h3>
                <p className="text-xs text-[#1F1F1C]/70">
                  رقم الطلب: {selectedOrderForModal.id} · {selectedOrderForModal.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderForModal(null)}
                className="px-3 py-1 rounded-lg bg-[#E8DED2] text-xs font-bold text-[#1F1F1C]"
              >
                إغلاق
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#1F1F1C]/70">
                ترقية أو تعديل حالة الباقة للعميل في Firebase:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { id: 'free', label: 'الباقة المجانية', rev: 0, wal: 0 },
                  { id: 'paid_5_root', label: 'الباقة الأساسية', rev: 5, wal: 0 },
                  { id: 'annual_vip', label: 'الباقة المميزة', rev: 60, wal: 25 },
                ].map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={async () => {
                      const nextAccStatus =
                        tier.id as CustomerOrderRecord['accountStatus'];
                      await updateCustomerOrderInFirebase(selectedOrderForModal.id, {
                        accountStatus: nextAccStatus,
                        paidRevenueUsd: tier.rev,
                        walletBalanceUsd: tier.wal,
                      });
                      setOrders((prev) =>
                        prev.map((o) =>
                          o.id === selectedOrderForModal.id
                            ? {
                                ...o,
                                accountStatus: nextAccStatus,
                                paidRevenueUsd: tier.rev,
                                walletBalanceUsd: tier.wal,
                              }
                            : o
                        )
                      );
                      setSelectedOrderForModal((prev) =>
                        prev
                          ? {
                              ...prev,
                              accountStatus: nextAccStatus,
                              paidRevenueUsd: tier.rev,
                              walletBalanceUsd: tier.wal,
                            }
                          : null
                      );
                      void logTeamAction({
                        action_type: 'UPDATE',
                        module_key: 'ORDERS_SUPPORT',
                        module_label_ar: 'الطلبات وخدمة العملاء',
                        target_ref: selectedOrderForModal.id,
                        summary_ar: `تحديث باقة العميل "${selectedOrderForModal.fullName}" إلى ${tier.label}`,
                        details: {
                          orderId: selectedOrderForModal.id,
                          accountStatus: nextAccStatus,
                        },
                      });
                      triggerToast(
                        `تم تحديث باقة العميل "${selectedOrderForModal.fullName}" في Firebase ✓`
                      );
                    }}
                    className={`p-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                      selectedOrderForModal.accountStatus === tier.id
                        ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757]'
                        : 'bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2]'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Linked Research Ticket & Customer Correspondence Summary */}
            <div className="pt-3 border-t border-[#D8C7B2] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1F1F1C]">
                  تذكرة التحقيق النَّسبي ومراسلات مرصد البحوث:
                </span>
              </div>
              {(() => {
                const linkedTicket = researchTicketsList.find(
                  (t) =>
                    (selectedOrderForModal.userId &&
                      t.userId === selectedOrderForModal.userId) ||
                    (selectedOrderForModal.email &&
                      (t.userEmail || '').toLowerCase() ===
                        selectedOrderForModal.email.toLowerCase()) ||
                    (selectedOrderForModal.ticketId &&
                      selectedOrderForModal.ticketId !== '—' &&
                      (t.ticketNumber === selectedOrderForModal.ticketId ||
                        t.id === selectedOrderForModal.ticketId))
                );

                if (!linkedTicket) {
                  return (
                    <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 text-[11px] text-[#1F1F1C]/70">
                      لا توجد تذكرة تحقيق نسبي مفتوحة حالياً لهذا العميل في مرصد البحوث.
                    </div>
                  );
                }

                const stage = resolveTicketLifecycleStage(linkedTicket);
                const msgs = linkedTicket.messages || [];
                const lastMsg = msgs[msgs.length - 1];
                const attCount = linkedTicket.attachments?.length || 0;

                return (
                  <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2]/60 p-3.5 text-xs space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] text-[11px]">
                        #{linkedTicket.ticketNumber}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#D8C7B2] font-bold text-[#D97757]">
                          المرحلة: {stage}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#D8C7B2] font-bold text-[#1F1F1C]">
                          💬 {msgs.length} مراسلات · 📎 {attCount} مرفقات
                        </span>
                      </div>
                    </div>

                    {lastMsg && (
                      <div className="rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] p-2.5 text-[11px] text-[#1F1F1C]">
                        <strong className="text-[#D97757]">
                          {lastMsg.senderRole === 'customer'
                            ? `آخر رد من العميل (${lastMsg.senderName}): `
                            : `آخر رد من الباحث (${lastMsg.senderName}): `}
                        </strong>
                        <span>{lastMsg.body}</span>
                      </div>
                    )}

                    {allowedTabs.includes('research_studio') && (
                      <button
                        type="button"
                        onClick={() => {
                          const focusKey =
                            linkedTicket.ticketNumber || linkedTicket.id;
                          setSelectedOrderForModal(null);
                          setFocusedResearchTicketId(focusKey);
                          setActiveTab('research_studio');
                        }}
                        className="w-full py-2 px-3 rounded-xl bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8] text-xs font-bold cursor-pointer transition-colors"
                      >
                        فتح التذكرة والرد على العميل في مرصد البحوث
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Customer Legal Audit Trail Section inside Manage Customer Modal */}
            <div className="pt-3 border-t border-[#D8C7B2] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1F1F1C]">
                  سجل التدقيق القانوني والموافقات الإلكترونية (Audit Trail):
                </span>
                <span className="text-[11px] font-bold text-[#D97757]">
                  {selectedOrderForModal.legalRole === 'record_keeper'
                    ? 'رب أسرة / أمين السجل ✓'
                    : 'حساب فرد'}
                </span>
              </div>

              {(() => {
                const customerAudits = legalAuditTrailList.filter(
                  (a) =>
                    (selectedOrderForModal.userId &&
                      a.userId === selectedOrderForModal.userId) ||
                    (selectedOrderForModal.email &&
                      a.userEmail?.toLowerCase() ===
                        selectedOrderForModal.email.toLowerCase())
                );
                if (customerAudits.length === 0) {
                  return (
                    <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 text-[11px] text-[#1F1F1C]/70">
                      موافقة شروط الاستخدام وسياسة الخصوصية مفعّلة عند إنشاء الحساب. لم يتم تسجيل شهادات إضافية بعد.
                    </div>
                  );
                }
                return (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {customerAudits.map((aud) => (
                      <div
                        key={aud.id}
                        className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 text-[11px] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#1F1F1C]">
                            {aud.eventType === 'RECORD_KEEPER_CONTRACT_SIGNATURE'
                              ? 'توقيع عقد أمين السجل (29 مادة)'
                              : 'موافقة شروط الاستخدام وسياسة الخصوصية'}
                          </span>
                          <span
                            dir="ltr"
                            className="font-mono font-bold px-2 py-0.5 rounded bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757]"
                          >
                            {aud.certificateCode}
                          </span>
                        </div>
                        <div className="text-[#1F1F1C]/70 flex flex-wrap items-center justify-between gap-2">
                          <span>الإصدار: {aud.documentVersion}</span>
                          <span dir="ltr">
                            IP: {aud.ipAddress} ({aud.ipCountry})
                          </span>
                          <span>{aud.signedAtFormatted}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* =======================================================================
          MODAL 3: Add / Edit Knowledge Center Topic (مقال / فيديو)
         ======================================================================= */}
      {isArticleModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F1F1C]/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#F5F1E8] rounded-3xl border border-[#D97757]/50 max-w-4xl w-full p-6 sm:p-8 shadow-2xl my-8 max-h-[92vh] overflow-y-auto">
            {/* Modal Top Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8C7B2] pb-4 mb-5">
              <div>
                <h3 className="text-lg sm:text-xl font-display font-extrabold text-[#1F1F1C]">
                  {editingArticleId
                    ? 'تعديل موضوع (مقال/فيديو)'
                    : 'إضافة موضوع جديد (مقال/فيديو)'}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                {/* Switch between Editor and Live Visitor Preview */}
                <div className="inline-flex rounded-xl bg-[#F5F1E8] p-1 border border-[#D8C7B2]">
                  <button
                    type="button"
                    onClick={() => setArticleModalTab('edit')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      articleModalTab === 'edit'
                        ? 'bg-[#D97757] text-[#F5F1E8]'
                        : 'text-[#1F1F1C]/70 hover:text-[#1F1F1C]'
                    }`}
                  >
                    تحرير الموضوع
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      syncEditorContentToState();
                      setArticleModalTab('preview');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      articleModalTab === 'preview'
                        ? 'bg-[#D97757] text-[#F5F1E8]'
                        : 'text-[#1F1F1C]/70 hover:text-[#1F1F1C]'
                    }`}
                  >
                    معاينة العرض
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsArticleModalOpen(false)}
                  className="p-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#1F1F1C] cursor-pointer border border-[#D8C7B2]"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {articleModalTab === 'preview' ? (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#F5F1E8] border border-[#D97757]/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#D97757]">
                      معاينة حية لشكل الموضوع في المركز المعرفي:
                    </span>
                    <button
                      type="button"
                      onClick={() => setArticleModalTab('edit')}
                      className="text-xs font-bold text-[#D97757] underline cursor-pointer"
                    >
                      العودة للتحرير
                    </button>
                  </div>

                  {articleCoverImageUrl && (
                    <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-[#E8DED2] border border-[#D8C7B2] shadow-sm">
                      <ResilientImage
                        src={articleCoverImageUrl}
                        alt={articleTitle || 'معاينة صورة الغلاف'}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#1F1F1C]/75 via-transparent to-transparent pointer-events-none" />
                      {articleCoverTextOverlay && (
                        <div className="absolute bottom-4 right-4 left-4 text-[#F5F1E8] font-display font-bold text-base sm:text-lg drop-shadow-md">
                          {articleCoverTextOverlay}
                        </div>
                      )}
                    </div>
                  )}

                  {(articleImageCaption || articleImageCopyright) && (
                    <div className="flex justify-between text-[11px] text-[#1F1F1C]/70 bg-[#E8DED2]/70 px-3.5 py-2 rounded-xl">
                      <span>{articleImageCaption}</span>
                      {articleImageCopyright && (
                        <span>© {articleImageCopyright}</span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-xs font-bold text-[#D97757]">
                    <span>
                      {articleType} / {articleSection} -{' '}
                      {articleFilter === '__custom__'
                        ? customArticleFilter || 'عام'
                        : articleFilter}
                    </span>
                    {articlePublishDate && (
                      <span className="text-[#1F1F1C]/70">
                        · {articlePublishDate}
                      </span>
                    )}
                  </div>

                  <h2 className="text-xl sm:text-2xl font-display font-extrabold text-[#1F1F1C]">
                    {articleTitle || 'عنوان الموضوع التجريبي'}
                  </h2>

                  {articleDescription && (
                    <div className="p-4 rounded-xl bg-[#F5F1E8] border-r-4 border-[#D97757] text-sm font-bold text-[#1F1F1C]">
                      {articleDescription}
                    </div>
                  )}

                  <div
                    className="prose max-w-none text-sm text-[#1F1F1C]/90 leading-loose bg-[#F5F1E8] p-5 rounded-2xl border border-[#D8C7B2]"
                    dangerouslySetInnerHTML={{
                      __html:
                        articleContent ||
                        '<p class="text-[#1F1F1C]/55">لم يتم إدخال نص المقال بعد...</p>',
                    }}
                  />
                </div>

                <div className="flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setArticleModalTab('edit')}
                    className="px-5 py-2.5 rounded-xl bg-[#E8DED2] text-xs font-bold text-[#1F1F1C] cursor-pointer"
                  >
                    متابعة التحرير
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveKnowledgeArticle} className="space-y-5">
                {/* Row 1: Title & Content Type */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                      عنوان الموضوع *
                    </label>
                    <input
                      type="text"
                      required
                      value={articleTitle}
                      onChange={(e) => setArticleTitle(e.target.value)}
                      placeholder="أدخل عنوان المقال أو الفيديو..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] focus:bg-[#F5F1E8] focus:border-[#D97757] focus:outline-none text-xs sm:text-sm font-bold text-[#1F1F1C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                      نوع الموضوع *
                    </label>
                    <select
                      value={articleType}
                      onChange={(e) =>
                        setArticleType(e.target.value as KnowledgeContentType)
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] focus:bg-[#F5F1E8] focus:border-[#D97757] focus:outline-none text-xs sm:text-sm font-bold text-[#1F1F1C]"
                    >
                      <option value="مقال">مقال</option>
                      <option value="فيديو">فيديو</option>
                    </select>
                  </div>
                </div>

                {/* Row 2: Section, Sub-Filter & Status */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                      القسم الرئيسي *
                    </label>
                    <select
                      value={articleSection}
                      onChange={(e) => {
                        const nextSec = e.target.value;
                        setArticleSection(nextSec);
                        const defaultFlt =
                          KNOWLEDGE_BASE_SECTIONS[nextSec]?.baseFilters?.[0] ||
                          'عام';
                        setArticleFilter(defaultFlt);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C]"
                    >
                      {Object.keys(KNOWLEDGE_BASE_SECTIONS).map((sec) => (
                        <option key={sec} value={sec}>
                          {sec}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                      القسم الفرعي *
                    </label>
                    <select
                      value={articleFilter}
                      onChange={(e) => setArticleFilter(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C]"
                    >
                      {(
                        KNOWLEDGE_BASE_SECTIONS[articleSection]?.baseFilters || [
                          'عام',
                        ]
                      ).map((flt) => (
                        <option key={flt} value={flt}>
                          {flt}
                        </option>
                      ))}
                      <option value="__custom__">+ إضافة قسم فرعي جديد...</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                      حالة النشر
                    </label>
                    <select
                      value={articleStatus}
                      onChange={(e) =>
                        setArticleStatus(e.target.value as 'published' | 'draft')
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C]"
                    >
                      <option value="published">منشور للجمهور</option>
                      <option value="draft">مسودة تحريرية</option>
                    </select>
                  </div>
                </div>

                {articleFilter === '__custom__' && (
                  <div>
                    <label className="block text-xs font-bold text-[#D97757] mb-1">
                      اسم الفلتر الفرعي الجديد *
                    </label>
                    <input
                      type="text"
                      required
                      value={customArticleFilter}
                      onChange={(e) => setCustomArticleFilter(e.target.value)}
                      placeholder="اكتب اسم التصنيف الفرعي ليظهر كزر تصفية مستقل في هذا القسم..."
                      className="w-full px-3.5 py-2 rounded-xl bg-[#F5F1E8] border border-[#D97757] text-xs font-bold text-[#1F1F1C]"
                    />
                  </div>
                )}

                {/* Row 3: Author, Editor & Publish Date */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                      الكاتب / المنتج (اختياري)
                    </label>
                    <input
                      type="text"
                      value={articleAuthor}
                      onChange={(e) => setArticleAuthor(e.target.value)}
                      placeholder="مثال: هيئة التحقيق والأنساب"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs text-[#1F1F1C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                      تحرير (اختياري)
                    </label>
                    <input
                      type="text"
                      value={articleEditor}
                      onChange={(e) => setArticleEditor(e.target.value)}
                      placeholder="اسم المحرر..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs text-[#1F1F1C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                      تاريخ النشر (اختياري)
                    </label>
                    <input
                      type="date"
                      dir="ltr"
                      value={articlePublishDate}
                      onChange={(e) => setArticlePublishDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-mono text-[#1F1F1C]"
                    />
                  </div>
                </div>

                {/* Short Card Summary with 1-Click Auto-Extract */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-bold text-[#1F1F1C]">
                      الوصف المختصر للبطاقة (اختياري — يُستخرج تلقائياً من النص إن تُرك فارغاً)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const currentHtml =
                          richEditorRef.current?.innerHTML || articleContent;
                        const plain = extractPlainTextFromHtml(currentHtml);
                        if (plain) {
                          setArticleDescription(plain.slice(0, 170));
                        }
                      }}
                      className="text-[11px] font-bold text-[#D97757] hover:text-[#D97757] cursor-pointer"
                    >
                      ✨ استخراج الملخص تلقائياً من نص المقال
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={articleDescription}
                    onChange={(e) => setArticleDescription(e.target.value)}
                    placeholder="نبذة موجزة تظهر تحت عنوان الموضوع في بطاقة المركز المعرفي..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs text-[#1F1F1C]"
                  />
                </div>

                {/* =============================================================
                    FULL RICH TEXT WYSIWYG EDITOR (Matching Screenshot + Power Tools)
                   ============================================================= */}
                <div className="space-y-2">
                  {/* Quick Starter Templates Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F5F1E8] px-3 py-2 rounded-xl border border-[#D8C7B2]">
                    <span className="text-[11px] font-bold text-[#1F1F1C]/70">
                      إدراج هيكل جاهز بنقرة واحدة:
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => applyQuickArticleTemplate('manuscript')}
                        className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                      >
                        📜 تحقيق مخطوطة
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickArticleTemplate('family_study')}
                        className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                      >
                        🌳 دراسة نسبية
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickArticleTemplate('dna_science')}
                        className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                      >
                        🧬 مقال علمي
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickArticleTemplate('event_news')}
                        className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                      >
                        📅 تغطية فعالية/خبر
                      </button>
                    </div>
                  </div>

                  {/* Toolbar + Label Row (Matches User Screenshot) */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#1F1F1C]">
                      نص المقال/وصف الفيديو (اختياري - محرر نصي يدعم جميع المزايا)
                    </label>

                    {/* Formatting Toolbar */}
                    <div className="flex flex-wrap items-center gap-1 bg-[#F5F1E8] border border-[#D8C7B2] rounded-xl px-2 py-1.5 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => execEditorCommand('bold')}
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-xs font-extrabold text-[#1F1F1C] cursor-pointer"
                        title="نص عريض (Bold)"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => execEditorCommand('italic')}
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-xs italic font-serif text-[#1F1F1C] cursor-pointer"
                        title="نص مائل (Italic)"
                      >
                        I
                      </button>
                      <button
                        type="button"
                        onClick={() => execEditorCommand('underline')}
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-xs underline text-[#1F1F1C] cursor-pointer"
                        title="تسطير (Underline)"
                      >
                        U
                      </button>

                      <span className="h-4 w-px bg-[#D8C7B2] mx-0.5" />

                      <button
                        type="button"
                        onClick={() => execEditorCommand('fontSize', '5')}
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                        title="تكبير حجم النص"
                      >
                        تكبير
                      </button>
                      <button
                        type="button"
                        onClick={() => execEditorCommand('fontSize', '3')}
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                        title="تصغير حجم النص"
                      >
                        تصغير
                      </button>
                      <button
                        type="button"
                        onClick={() => execEditorCommand('formatBlock', 'H3')}
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-[11px] font-bold text-[#D97757] cursor-pointer"
                        title="عنوان فرعي"
                      >
                        عنوان
                      </button>

                      <span className="h-4 w-px bg-[#D8C7B2] mx-0.5" />

                      <button
                        type="button"
                        onClick={() => execEditorCommand('insertUnorderedList')}
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                        title="قائمة نقطية"
                      >
                        • نقاط
                      </button>
                      <button
                        type="button"
                        onClick={() => execEditorCommand('insertOrderedList')}
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                        title="قائمة رقمية"
                      >
                        1. ترقيم
                      </button>

                      <span className="h-4 w-px bg-[#D8C7B2] mx-0.5" />

                      <button
                        type="button"
                        onClick={() => execEditorCommand('justifyRight')}
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                        title="محاذاة لليمين"
                      >
                        يمين
                      </button>
                      <button
                        type="button"
                        onClick={() => execEditorCommand('justifyCenter')}
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                        title="توسيط"
                      >
                        وسط
                      </button>
                      <button
                        type="button"
                        onClick={() => execEditorCommand('justifyLeft')}
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                        title="محاذاة لليسار"
                      >
                        يسار
                      </button>

                      <span className="h-4 w-px bg-[#D8C7B2] mx-0.5" />

                      <button
                        type="button"
                        onClick={() =>
                          insertHtmlAtCursor(
                            `<blockquote style="border-right: 4px solid #D97757; background: #F5F1E8; padding: 12px 16px; margin: 12px 0; border-radius: 8px; font-weight: bold;">«اكتب نص الاقتباس أو المصدر هنا...»</blockquote><p><br/></p>`
                          )
                        }
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-[11px] font-bold text-[#D97757] cursor-pointer"
                        title="إدراج صندوق اقتباس تراثي"
                      >
                        ❝ اقتباس
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          execEditorCommand('hiliteColor', '#E8DED2')
                        }
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                        title="تمييز النص بلون ذهبي"
                      >
                        تمييز
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setShowInlineLinkInput((prev) => !prev)
                        }
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-[11px] font-bold text-[#1F1F1C] cursor-pointer"
                        title="إدراج رابط"
                      >
                        🔗 رابط
                      </button>

                      <button
                        type="button"
                        onClick={() => execEditorCommand('removeFormat')}
                        className="px-2 py-1 rounded hover:bg-[#E8DED2] text-[11px] text-[#1F1F1C]/70 cursor-pointer"
                        title="مسح التنسيق"
                      >
                        مسح التنسيق
                      </button>

                      {/* Insert Image inside Article Body (Red/Terracotta Framed Button matching screenshot) */}
                      <button
                        type="button"
                        disabled={isUploadingInlineImage}
                        onClick={() => inlineImageInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg border border-[#D97757]/40 bg-[#F5F1E8] hover:bg-[#E8DED2] text-[11px] font-bold text-[#D97757] cursor-pointer disabled:opacity-50"
                        title="رفع وإدراج صورة من جهازك داخل نص المقال بأبعاد قياسية"
                      >
                        {isUploadingInlineImage
                          ? 'جاري معالجة الصورة...'
                          : 'إدراج صورة'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setShowInlineImageUrlInput((prev) => !prev)
                        }
                        className="px-2 py-1 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[10px] font-bold text-[#1F1F1C]/70 cursor-pointer"
                        title="إدراج صورة عبر رابط مباشر"
                      >
                        رابط صورة
                      </button>
                      <input
                        ref={inlineImageInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleInlineEditorImageUpload}
                        className="hidden"
                      />
                    </div>
                  </div>

                  {/* Optional Inline Link Popover */}
                  {showInlineLinkInput && (
                    <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[#F5F1E8] border border-[#D97757]/50">
                      <input
                        type="text"
                        value={inlineLinkText}
                        onChange={(e) => setInlineLinkText(e.target.value)}
                        placeholder="عنوان الرابط المعروض..."
                        className="px-3 py-1.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-xs"
                      />
                      <input
                        type="url"
                        dir="ltr"
                        value={inlineLinkUrl}
                        onChange={(e) => setInlineLinkUrl(e.target.value)}
                        placeholder="https://example.com"
                        className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (inlineLinkUrl.trim()) {
                            const label =
                              inlineLinkText.trim() || inlineLinkUrl.trim();
                            insertHtmlAtCursor(
                              `<a href="${inlineLinkUrl.trim()}" target="_blank" rel="noopener noreferrer" style="color: #D97757; text-decoration: underline; font-weight: bold;">${label}</a>&nbsp;`
                            );
                            setInlineLinkUrl('');
                            setInlineLinkText('');
                            setShowInlineLinkInput(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#D97757] text-[#F5F1E8] text-xs font-bold cursor-pointer"
                      >
                        إدراج الرابط
                      </button>
                    </div>
                  )}

                  {/* Optional Inline Image URL Popover */}
                  {showInlineImageUrlInput && (
                    <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[#F5F1E8] border border-[#D97757]/50">
                      <input
                        type="url"
                        dir="ltr"
                        value={inlineImageUrl}
                        onChange={(e) => setInlineImageUrl(e.target.value)}
                        placeholder="https://example.com/photo.jpg"
                        className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (inlineImageUrl.trim()) {
                            const normalizedUrl = normalizeExternalImageUrl(
                              inlineImageUrl.trim()
                            );
                            insertHtmlAtCursor(
                              `<figure style="margin: 20px auto; text-align: center; max-width: 100%;"><img src="${normalizedUrl}" alt="صورة داخل المقال" style="width: 100%; max-height: 480px; object-fit: contain; background: #F5F1E8; border-radius: 16px; border: 1px solid rgba(217,119,87,0.45); margin: 0 auto; display: block;" /></figure><p><br/></p>`
                            );
                            setInlineImageUrl('');
                            setShowInlineImageUrlInput(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#D97757] text-[#F5F1E8] text-xs font-bold cursor-pointer"
                      >
                        إدراج الصورة
                      </button>
                    </div>
                  )}

                  {/* Rich Text ContentEditable Box (Framed with Heritage Terracotta/Crimson Border as in Screenshot) */}
                  <div
                    ref={richEditorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={syncEditorContentToState}
                    onBlur={syncEditorContentToState}
                    data-placeholder="اكتب نص المقال أو الصق المحتوى المنسق هنا..."
                    className="min-h-[210px] max-h-[380px] overflow-y-auto w-full p-4 rounded-xl bg-[#F5F1E8] border-2 border-[#D97757] focus:border-[#D97757] focus:outline-none text-sm text-[#1F1F1C] leading-relaxed prose max-w-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#1F1F1C]/70 px-1">
                    <span>
                      يمكنك تنسيق النصوص، وإدراج الصور والاقتباسات والروابط مباشرة داخل المحرر.
                    </span>
                    <span className="font-mono">
                      عدد الكلمات: {editorWordCount} · وقت القراءة:{' '}
                      {Math.max(1, Math.ceil(editorWordCount / 180))} دقيقة
                    </span>
                  </div>

                  {/* مقياس الرصانة وجودة التوثيق الحي داخل المحرر */}
                  <div
                    data-testid="live-editor-rigor-meter"
                    className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-3.5 py-2.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-[#1F1F1C]">
                        درجة رصانة المادة الحالية:{' '}
                        <span
                          className={`font-mono ${
                            liveEditorRigor.score >= 90
                              ? 'text-[#D97757]'
                              : liveEditorRigor.score >= 65
                                ? 'text-[#D97757]'
                                : 'text-[#D97757]'
                          }`}
                        >
                          {liveEditorRigor.score}%
                        </span>
                      </span>
                      <span className="text-[11px] font-bold text-[#D97757]">
                        {liveEditorRigor.hint}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#E8DED2] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          liveEditorRigor.score >= 90
                            ? 'bg-[#D97757]'
                            : liveEditorRigor.score >= 65
                              ? 'bg-[#D97757]'
                              : 'bg-[#D97757]'
                        }`}
                        style={{ width: `${liveEditorRigor.score}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* =============================================================
                    SECTION: الروابط والصور (Matches Screenshot Layout)
                   ============================================================= */}
                <div className="pt-4 border-t border-[#D8C7B2] space-y-3.5">
                  <h4 className="text-sm font-display font-extrabold text-[#1F1F1C] border-r-4 border-[#D97757] pr-2.5">
                    الروابط والصور
                  </h4>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label className="block text-xs font-bold text-[#1F1F1C]">
                        رابط صورة الغلاف (اختياري)
                      </label>
                      <span className="text-[11px] font-bold text-[#D97757] bg-[#F5F1E8] px-2.5 py-0.5 rounded-full border border-[#D8C7B2]">
                        الأبعاد القياسية المعتمدة: 16:9 (1200×675 بكسل) — تتم المعايرة تلقائياً عند الإرفاق
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <input
                        type="text"
                        dir="ltr"
                        value={articleCoverImageUrl}
                        onChange={(e) =>
                          setArticleCoverImageUrl(
                            normalizeExternalImageUrl(e.target.value)
                          )
                        }
                        placeholder="https://example.com/image.jpg"
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none text-xs text-[#1F1F1C]"
                      />
                      <label
                        className={`inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/60 text-[#1F1F1C] text-xs font-bold cursor-pointer shrink-0 border border-[#D8C7B2] transition-colors ${
                          isUploadingCoverImage ? 'opacity-60 pointer-events-none' : ''
                        }`}
                      >
                        <span>
                          {isUploadingCoverImage
                            ? 'جاري معايرة الأبعاد...'
                            : 'إرفاق صورة'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isUploadingCoverImage}
                          onChange={handleCoverImageUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-[#D97757] font-semibold mt-1">
                      أضف رابط مباشر للصور أو قم بتحميل ملف صورة (يتم ضبط الأبعاد القياسية 16:9 تلقائياً).
                    </p>

                    {articleCoverImageUrl && (
                      <div className="mt-3 p-3 rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-[#1F1F1C]">
                            معاينة صورة الغلاف بالأبعاد القياسية (16:9) ✓
                          </span>
                          <button
                            type="button"
                            onClick={() => setArticleCoverImageUrl('')}
                            className="text-[11px] font-bold text-[#D97757] hover:underline cursor-pointer px-2"
                          >
                            إزالة الصورة
                          </button>
                        </div>
                        <div className="relative w-full max-w-md aspect-video rounded-xl overflow-hidden bg-[#E8DED2] border border-[#D8C7B2] shadow-xs">
                          <ResilientImage
                            src={articleCoverImageUrl}
                            alt="معاينة الغلاف القياسية"
                            className="w-full h-full object-cover"
                          />
                          {articleCoverTextOverlay && (
                            <div className="absolute inset-0 bg-gradient-to-t from-[#1F1F1C]/80 via-transparent to-transparent flex items-end p-3">
                              <span className="text-[#F5F1E8] font-display font-bold text-xs sm:text-sm drop-shadow">
                                {articleCoverTextOverlay}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {articleType === 'فيديو' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                          رابط الفيديو (YouTube أو رابط مباشر)
                        </label>
                        <input
                          type="url"
                          dir="ltr"
                          value={articleVideoUrl}
                          onChange={(e) => setArticleVideoUrl(e.target.value)}
                          placeholder="https://www.youtube.com/watch?v=..."
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs text-[#1F1F1C]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                          مدة الفيديو (بالدقائق - اختياري)
                        </label>
                        <input
                          type="text"
                          value={articleDuration}
                          onChange={(e) => setArticleDuration(e.target.value)}
                          placeholder="مثال: 12"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs text-[#1F1F1C]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* =============================================================
                    SECTION: النصوص المصاحبة للصورة/الفيديو (Matches Screenshot Layout)
                   ============================================================= */}
                <div className="pt-4 border-t border-[#D8C7B2] space-y-3.5">
                  <h4 className="text-sm font-display font-extrabold text-[#1F1F1C] border-r-4 border-[#D97757] pr-2.5">
                    النصوص المصاحبة للصورة/الفيديو
                  </h4>

                  <div>
                    <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                      إلصق عنوان (الصورة/الفيديو) وهو نص يعرض فوق الصورة (اختياري)
                    </label>
                    <input
                      type="text"
                      value={articleCoverTextOverlay}
                      onChange={(e) => setArticleCoverTextOverlay(e.target.value)}
                      placeholder="مثال: رحلة البحث في التراث..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none text-xs text-[#1F1F1C]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                        وصف الصورة/الفيديو المصغر (أسفل الصورة) (اختياري)
                      </label>
                      <input
                        type="text"
                        value={articleImageCaption}
                        onChange={(e) => setArticleImageCaption(e.target.value)}
                        placeholder="توضيح للصورة أو الوثيقة المعروضة..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none text-xs text-[#1F1F1C]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#1F1F1C] mb-1.5">
                        الملكية الفكرية (اختياري)
                      </label>
                      <input
                        type="text"
                        value={articleImageCopyright}
                        onChange={(e) => setArticleImageCopyright(e.target.value)}
                        placeholder="مثال: أرشيف مركز آدم للبحوث"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] focus:border-[#D97757] focus:outline-none text-xs text-[#1F1F1C]"
                      />
                    </div>
                  </div>
                </div>

                {/* Optional Fields Aesthetic Notice Banner (Matches Screenshot) */}
                <div className="p-3.5 rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] flex items-center gap-2.5 text-xs font-bold text-[#D97757]">
                  <span className="w-5 h-5 rounded-full border border-[#D97757] flex items-center justify-center text-[11px] shrink-0">
                    !
                  </span>
                  <span>
                    الحقول الاختيارية التي لا يتم تعبئتها لن تظهر للمستخدم للحفاظ على جمالية العرض.
                  </span>
                </div>

                {/* Submit / Cancel Footer */}
                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#D8C7B2]">
                  <button
                    type="button"
                    onClick={() => setIsArticleModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/60 text-xs font-bold text-[#1F1F1C] cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingArticle}
                    className="px-6 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8] text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
                  >
                    {isSavingArticle
                      ? 'جاري الحفظ...'
                      : editingArticleId
                      ? 'حفظ التعديلات'
                      : 'نشر الموضوع'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: تأكيد حذف مقال من المركز المعرفي
         ===================================================================== */}
      {pendingDeleteArticle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cms-delete-confirm-title"
          onClick={() => {
            if (!isDeletingArticle) setPendingDeleteArticle(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1F1C]/50 backdrop-blur-[2px] p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#F5F1E8] rounded-2xl border border-[#D8C7B2] shadow-2xl text-right my-auto"
          >
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-[#D97757]" />
                </div>
                <div className="space-y-1 flex-1">
                  <h3
                    id="cms-delete-confirm-title"
                    className="text-base font-extrabold text-[#1F1F1C]"
                  >
                    تأكيد حذف المقال
                  </h3>
                  <p className="text-xs text-[#1F1F1C]/70 leading-relaxed">
                    هل أنت متأكد من رغبتك في حذف هذا الموضوع نهائياً من المركز المعرفي؟ لا يمكن التراجع عن هذا الإجراء بعد التنفيذ.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isDeletingArticle}
                  onClick={() => setPendingDeleteArticle(null)}
                  className="p-1.5 rounded-lg text-[#1F1F1C]/70 hover:bg-[#F5F1E8] hover:text-[#1F1F1C] transition cursor-pointer disabled:opacity-40"
                  aria-label="إغلاق نافذة التأكيد"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] space-y-1">
                <div className="text-sm font-bold text-[#1F1F1C] line-clamp-2">
                  {pendingDeleteArticle.title}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#1F1F1C]/70">
                  <span>
                    {pendingDeleteArticle.section || 'الروايات والذاكرة'}
                  </span>
                  <span>·</span>
                  <span>{pendingDeleteArticle.filter || 'عام'}</span>
                  {pendingDeleteArticle.publishDate && (
                    <>
                      <span>·</span>
                      <span dir="ltr" className="font-mono">
                        {pendingDeleteArticle.publishDate}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#D8C7B2]">
                <button
                  type="button"
                  disabled={isDeletingArticle}
                  onClick={() => setPendingDeleteArticle(null)}
                  className="px-4 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] transition cursor-pointer disabled:opacity-50"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={isDeletingArticle}
                  onClick={() =>
                    handleDeleteKnowledgeArticle(pendingDeleteArticle.id)
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8] text-xs font-bold transition cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {isDeletingArticle ? 'جاري الحذف...' : 'نعم، تأكيد الحذف'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Staff NDA & Service Agreement Blocking Gate (General Manager exempt; Maestro signs inline in Compliance) */}
      {loggedInMember &&
        !isExemptFromStaffSigning(normalizeTeamRoleAlias(loggedInMember.role)) &&
        normalizeTeamRoleAlias(loggedInMember.role) !== 'المايسترو' &&
        staffGateStatus &&
        !staffGateStatus.isCompliant && (
          <StaffComplianceGateModal
            member={{
              id: loggedInMember.id,
              fullName: loggedInMember.name,
              email: loggedInMember.email,
              role: normalizeTeamRoleAlias(loggedInMember.role),
            }}
            gateStatus={staffGateStatus}
            onComplianceSigned={async () => {
              await recheckStaffGate();
              triggerToast('تم توثيق توقيعك الإلكتروني على عقود الخدمة والسرية بنجاح ✓');
            }}
            onSignOut={handleTeamLogout}
          />
        )}
    </div>
  );
};
