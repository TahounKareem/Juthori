import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Compass,
  Cpu,
  Crown,
  FileText,
  Filter,
  GitFork,
  GitMerge,
  GitPullRequest,
  GripVertical,
  Info,
  LayoutGrid,
  Leaf,
  Loader2,
  LocateFixed,
  Maximize2,
  MessageSquare,
  MessageSquareMore,
  Microscope,
  Minimize2,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pickaxe,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trees,
  Type,
  UploadCloud,
  UserCheck,
  UserCog,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { JuthoriUnifiedPageHeader } from './common/JuthoriUnifiedPageHeader';
import { logTeamAction } from '../utils/teamAuditLogger';
import { normalizeRole } from '../constants/rolesRegistry';
import { JUTHORI_SERVICE_ICONS } from '../config/serviceIcons';
import {
  WORKSPACE_ICON_ACTIVE_BTN_CLASS,
  WORKSPACE_ICON_BTN_CLASS,
  WorkspaceIconTooltip,
} from './UnifiedWorkspaceHeader';
import {
  TREE_ARABIC_FONT_OPTIONS,
  TREE_AVATAR_STYLE_OPTIONS,
  TREE_CARD_THEMES,
  TreeArabicFontId,
  TreeCanvasBackground,
  TreeCardDensity,
  TreeCardThemeId,
  TreeConnectorStyle,
  TreeNodeShape,
  getTreeArabicFontDefinition,
  getTreeCanvasBackgroundStyle,
} from '../utils/treeStudioConfig';
import {
  HeritageNodeAvatar,
  JUTHORI_SIGNATURE_AVATARS,
  TreeAvatarStyle,
} from './HeritageNodeAvatar';
import {
  AccountLegalType,
  AdamPrimeRegistrySourceItem,
  ConsensusClusterGroup,
  CorroboratingAlphaEvidence,
  DashboardStateMode,
  Lake3UnlinkedProjectRecord,
  LineageSearchResult,
  ParsedOtherSourceLead,
  SilentInternalResearchTicketDossier,
  SuggestedAdamBridgeForResearcher,
  UpperAncestorNode,
  VerifiedAddonSourceItem,
} from '../types/juthori';
import {
  AdamTreeInteractiveNode,
  EXPLICIT_LOCALITY_WINNER_BADGE_TEXT,
  GERMAN_ENGINE_BASE_URL,
  MASTER_ADAM_NODES_MAP,
  ORIGIN_REGION_SUGGESTIONS,
  UNSPECIFIED_LOCALITY_BADGE_TEXT,
  VALID_STRUCTURAL_ARC_CODES,
  buildAIResearchHypothesesForFamily,
  buildFullStitchedLineageForResearcher,
  buildLake3UnlinkedProjectsForResearcher,
  buildResolvedLineageFromDisambiguationOption,
  buildSuggestedAdamBridgeForResearcher,
  checkArcCodeRepresentationConflict,
  cleanAndUnrollLineageChain,
  computeCrossSourceConsensusClusters,
  detectAndStripInvertedPreamble,
  extractAllOtherSourceLeadsFromEvidence,
  extractBookVolPageFromEvidence,
  extractRawRecordAncestors,
  extractSpecificLocalityTokens,
  extractUnifiedVerifiedSourcesList,
  filterEvidenceByFamilyAndStrictGeography,
  formatAlphaEvidenceCitation,
  formatAlphaReferenceBadge,
  formatCompactSourceBracket,
  getCanonicalAdamNodeDedupKey,
  getInitialAdamTreeNodesById,
  getVerifiedAddonSourcesForEvidence,
  inspectNameInAdamMasterTree,
  isAdamNodeStructurallyCoded,
  isValidParsedOtherSourceLead,
  matchFamilyName,
  matchesFlexibleArabicSearch,
  mergeDetachedHistoricalEpithets,
  mergeVerifiedAddonSourceLists,
  normalizeArabic,
  normalizeArabicForSearch,
  normalizeArabicStem,
  normalizeLocalityTokenForMatching,
  parseOtherSourcesStringIntoLeads,
  resolveAdamTreeChildren,
  resolveDeterministicLineage,
  resolveResearcherDataLakeBadge,
  sanitizeAndNormalizeAdamNode,
  searchAdamPrimeUnifiedSourcesRegistry,
  searchJuthoriLineage,
  stemTribeToken,
  stitchLineageChains,
  stripPrefixes,
  tagConsensusWinnersOnEvidence,
  verifyAndAttachSecondarySourceToAdamPrime,
} from '../utils/lineageEngine';
import {
  ADAM_STAGING_SYNC_EVENT,
  AdamStagingProposalRecord,
  ScholarlyMacroId,
  fetchAdamStagingProposals,
  formatRelativeArabicTime,
  generateSmartScholarlyMacro,
  getAdamStagingActionMeta,
  isMaestroSovereignRole,
  loadMaestroApprovedAdamNodes,
  stageAdamTreeProposal,
  validateHistoricalNodeOnly,
} from '../services/adamSovereignFirewallService';
import { LineageSpineColumn } from './LineageSpineColumn';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, mirrorAuth, staffAuth } from '../services/firebase';
import {
  CanonicalTicketLifecycleStage,
  CustomerOrderRecord,
  ResearchTicketAttachmentRef,
  ResearchTicketData,
  ResearchTicketMessageData,
  ResearchTicketResolutionPayload,
  CandidateTrackSnapshot,
  TeamMemberRecord,
  fetchAllCustomerOrdersFromFirebase,
  fetchAllResearchTicketsForStaff,
  fetchAllTeamMembersFromFirebase,
  normalizeResearchTicketDocId,
  saveGeneratedResearchTicketToFirebase,
  sendCustomerNotification,
  subscribeStaffPortalCoreCollections,
  syncClientLineageTicketToFirebase,
  updateResearchTicketFullInFirebase,
  updateTicketStatus,
} from '../services/firestoreService';
import {
  TICKET_LIFECYCLE_STAGES,
  appendMessageToResearchTicket,
  resolveTicketLifecycleStage,
  updateTicketLifecycleAndResolutionByStaff,
} from '../services/priority4Service';
import {
  createKashafiItem,
  fetchAllKashafiOrdersForStaff,
} from '../services/kashafiService';
import { fetchAllCustomerProfilesForResearch } from '../services/researchManagerService';
import {
  MasterSourceLinkRecord,
  fetchMasterSourceLinksMap,
  parseAndNormalizeSourceCitation,
  resolveSourceDocumentUrl,
} from '../services/masterSourceLinksService';
import { ResearchSourceInspectorDrawer } from './ResearchSourceInspectorDrawer';
import { ResearchCompassTicketPanel } from './ResearchCompassTicketPanel';
import { DataLake4MineWorkspace } from './DataLake4MineWorkspace';
import {
  LAKE4_HARVEST_SYNC_EVENT,
  fetchLake4Stats,
} from '../services/lake4HarvestService';
import {
  JURISDICTION_TICKET_STATE_SYNC_EVENT,
  TICKET_WORKFLOW_BADGE_META,
  TicketWorkflowStateCode,
  TicketWorkflowStateRecord,
  evaluateJurisdictionRoutingLocal,
  fetchAllTicketWorkflowStates,
  formatJurisdictionBrief,
  getActiveResearchManagers,
  getTrackedWorkflowRecord,
  inferMmCodeFromLineageContext,
  isExecutiveMaestroOrGM,
  upsertTicketWorkflowState,
} from '../services/jurisdictionService';
import { ResearcherAssignmentPicker } from './ResearcherAssignmentPicker';
import {
  EmbeddedAdamTreeDiffDrawer,
  formatArcCodeWithArabicLabel,
} from './EmbeddedAdamTreeDiffDrawer';
import {
  GamifiedLineageGraftPanel,
  SovereignCompletionCard,
} from './GamifiedLineageGraftPanel';
import {
  P3ProactiveCandidate,
  P3StrategicSelectionMeta,
  PrecomputedTicketDiagnostic,
  ResearcherKpiTelemetry,
  TicketPriorityTier,
  fetchOrGenerateP3ProactiveTickets,
  formatDurationMmSs,
  loadResearcherKpiTelemetry,
  markAlphaNodeBridgedOnServer,
  saveResearcherKpiTelemetry,
} from '../utils/researcherKpiAndP3Engine';

export interface ExtractableLineageNode {
  id: string;
  name: string;
  nodeCode: string;
  relationType: 'bin' | 'aan';
  region: string;
}

export interface ResearcherStudioTicket {
  id: string;
  firestoreDocId?: string;
  userId?: string;
  queue: 'P1' | 'P2' | 'P3';
  priorityTier?: TicketPriorityTier;
  precomputed_diagnostic?: PrecomputedTicketDiagnostic;
  p3StrategicMeta?: P3StrategicSelectionMeta;
  ticketCategory?:
    | 'ADAM_NODE_ENRICHMENT'
    | 'ALPHA_TO_ADAM_LINK'
    | 'P1_CUSTOMER_SEARCH'
    | 'P3_PROACTIVE_MINING'
    | 'ASSIGNED_RESEARCH';
  assignedResearcherId?: string;
  assignedResearcherName?: string;
  adamNodeId?: string;
  alphaId?: string;
  fullAdamSpineCount?: number;
  fullAdamSpineStations?: string[];
  title: string;
  clientName: string;
  clientEmail?: string;
  familyName: string;
  subRootName: string;
  motherTribeName: string;
  locationLabel: string;
  status:
    | 'open'
    | 'investigating'
    | 'dropped_ready'
    | 'merged_closed'
    | 'CLOSED_AND_ENRICHED'
    | 'exported_adam_prime';
  createdAt: string;
  inferredCountries?: string[];
  corroboratingEvidence?: CorroboratingAlphaEvidence[];
  aiResearchHypotheses?: string[];
  fullStitchedLineage?: UpperAncestorNode[];
  suggestedAdamBridge?: SuggestedAdamBridgeForResearcher;
  lake3UnlinkedProjects?: Lake3UnlinkedProjectRecord[];
  copilotSources: {
    project: string;
    bookCitation: string;
    extractedSnippet: string;
  }[];
  suggestedAdamTarget: {
    confidencePercent: number;
    entryNodeName: string;
    fullChainPreview: string;
    rationale: string;
  };
  extractedNodes: ExtractableLineageNode[];
  researcherNotes?: string;
  clientPhone?: string;
  lifecycleStage?: CanonicalTicketLifecycleStage;
  priorityTag?: string;
  messages?: ResearchTicketMessageData[];
  attachments?: ResearchTicketAttachmentRef[];
  resolutionPayload?: ResearchTicketResolutionPayload;
  silentInternalDossier?: SilentInternalResearchTicketDossier;
  candidateTracks?: CandidateTrackSnapshot[];
  searchLocation?: string;
}

const OBSERVATORY_TRACK_META: Record<
  TicketPriorityTier,
  {
    code: string;
    emoji: string;
    shortLabel: string;
    fullLabel: string;
    englishHint: string;
    badgeClass: string;
    dotClass: string;
    activeTabClass: string;
    inactiveTabClass: string;
  }
> = {
  P1_CLIENT_UNMATCHED: {
    code: 'P1',
    emoji: '',
    shortLabel: 'تحقيق نسب مشترك',
    fullLabel: 'تحقيق نسب مشترك',
    englishHint: 'Subscriber Deep Investigation',
    badgeClass: 'bg-[#FDF1EE] border-[#D97757] text-[#B9382C]',
    dotClass: 'bg-[#C84337] ring-2 ring-[#F5CFC7]',
    activeTabClass: 'bg-[#B9382C] text-[#FAF7F2] border-[#992C22] shadow-2xs',
    inactiveTabClass:
      'bg-[#FDF5F3] text-[#8F281E] hover:bg-[#F9E6E1] border-[#E5B8AE]',
  },
  P2_CLIENT_ADAM_BRIDGE: {
    code: 'P2',
    emoji: '',
    shortLabel: 'مراجعة ربط مشترك',
    fullLabel: 'مراجعة ربط مشترك',
    englishHint: 'Subscriber Confirmed Bridge',
    badgeClass: 'bg-[#FAF3E1] border-[#C8943A] text-[#9A5B13]',
    dotClass: 'bg-[#D97706] ring-2 ring-[#F4DFB6]',
    activeTabClass: 'bg-[#B86A14] text-[#FAF7F2] border-[#94530E] shadow-2xs',
    inactiveTabClass:
      'bg-[#FBF5E9] text-[#8C5210] hover:bg-[#F4E7CE] border-[#DFC492]',
  },
  ASSIGNED_RESEARCH: {
    code: 'P2',
    emoji: '',
    shortLabel: 'تكليف بحثي إداري',
    fullLabel: 'تكليف بحثي إداري',
    englishHint: 'Manager / Compass Directive',
    badgeClass: 'bg-[#F4EFF9] border-[#A585CE] text-[#6B3FA0]',
    dotClass: 'bg-[#7C4BB5] ring-2 ring-[#DFD1F0]',
    activeTabClass: 'bg-[#6B3FA0] text-[#FAF7F2] border-[#532E80] shadow-2xs',
    inactiveTabClass:
      'bg-[#F6F2FA] text-[#5B328A] hover:bg-[#ECE3F5] border-[#CBB8E4]',
  },
  P3_PROACTIVE_ALPHA_ENRICHMENT: {
    code: 'P3',
    emoji: '',
    shortLabel: 'إثراء استباقي لشجرة آدم',
    fullLabel: 'إثراء استباقي لشجرة آدم',
    englishHint: 'Proactive Adam Tree Enrichment',
    badgeClass: 'bg-[#EEF1FA] border-[#818CF8] text-[#3730A3]',
    dotClass: 'bg-[#4F46E5] ring-2 ring-[#C7D2FE]',
    activeTabClass: 'bg-[#3730A3] text-[#FAF7F2] border-[#312E81] shadow-2xs',
    inactiveTabClass:
      'bg-[#F2F4FC] text-[#3730A3] hover:bg-[#E4E8FA] border-[#C7D2FE]',
  },
  P4_LAKE4_MULTI_SOURCE_HARVEST: {
    code: 'P4',
    emoji: '',
    shortLabel: 'منجم التفريغ الآلي',
    fullLabel: 'منجم التفريغ الآلي',
    englishHint: 'Automated Extraction Mine',
    badgeClass: 'bg-[#EDF5F0] border-[#6EA07E] text-[#2E5239]',
    dotClass: 'bg-[#2E5239] ring-2 ring-[#C5DFCD]',
    activeTabClass: 'bg-[#2E5239] text-[#FAF7F2] border-[#213D2A] shadow-2xs',
    inactiveTabClass:
      'bg-[#EFF6F1] text-[#264730] hover:bg-[#E0EFE4] border-[#A9CDB5]',
  },
};

/**
 * Canonical internal track keys — strictly decoupled from Arabic UI display labels.
 * Stored records in Firestore / localStorage may contain either legacy IDs or Arabic labels.
 */
export type NormalizedTicketTrackId =
  | 'P1'
  | 'P2_CLIENT'
  | 'P2_ADMIN'
  | 'P3'
  | 'P4';

export function normalizeTicketTrack(
  ticket:
    | {
        id?: string;
        ticketNumber?: string;
        track?: string;
        pathway?: string;
        type?: string;
        category?: string;
        ticketCategory?: string;
        priorityTier?: string;
        queue?: string;
        ticketType?: string;
        title?: string;
        additionalNotes?: string;
        userId?: string;
        familyName?: string;
        clientName?: string;
        userFullName?: string;
      }
    | null
    | undefined
): NormalizedTicketTrackId {
  if (!ticket) return 'P1';

  const rawTokens = [
    ticket.track,
    ticket.pathway,
    ticket.type,
    ticket.category,
    ticket.ticketCategory,
    ticket.priorityTier,
    ticket.queue,
    ticket.ticketType,
    ticket.ticketNumber,
    ticket.id,
  ]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join(' | ');

  const upper = rawTokens.toUpperCase();
  const titleAndNotes = `${ticket.title || ''} ${ticket.additionalNotes || ''}`;
  const combinedAll = `${rawTokens} ${titleAndNotes}`;
  const combinedUpper = combinedAll.toUpperCase();

  // 1. P4 — Data Lake 4 Automated Extraction Mine
  if (
    upper.includes('P4') ||
    upper.includes('LAKE4') ||
    upper.includes('LAKE_4') ||
    combinedAll.includes('منجم') ||
    combinedAll.includes('حصاد') ||
    combinedAll.includes('التفريغ الآلي')
  ) {
    return 'P4';
  }

  // 2. P3 — Proactive Adam Tree Enrichment
  if (
    upper.includes('P3') ||
    upper.includes('PROACTIVE') ||
    combinedAll.includes('استباقي') ||
    combinedAll.includes('إثراء استباقي')
  ) {
    return 'P3';
  }

  // 3. P2_ADMIN — Manager / Compass Research Directive
  if (
    upper.includes('P2_ADMIN') ||
    upper.includes('ASSIGNED_RESEARCH') ||
    upper.includes('ASG-') ||
    combinedAll.includes('تكليفي') ||
    combinedAll.includes('تكليف بحثي') ||
    combinedAll.includes('بوصلة')
  ) {
    return 'P2_ADMIN';
  }

  // 4. P2_CLIENT — Subscriber Confirmed Bridge / Alpha-to-Adam / Adam Node Enrichment
  if (
    upper.includes('P2_CLIENT') ||
    upper.includes('P2_CLIENT_ADAM_BRIDGE') ||
    upper.includes('ALPHA_TO_ADAM_LINK') ||
    upper.includes('ADAM_NODE_ENRICHMENT') ||
    upper.includes('ALP-ADAM') ||
    combinedAll.includes('ربط معتمد') ||
    combinedAll.includes('ربط مشترك') ||
    combinedAll.includes('مراجعة ربط') ||
    combinedAll.includes('إثراء شجرة آدم P2')
  ) {
    return 'P2_CLIENT';
  }

  // 5. P1 — Subscriber Foundational Lineage Investigation (explicit match OR any subscriber/family ticket fallback)
  if (
    upper.includes('P1') ||
    upper.includes('P1_CUSTOMER_SEARCH') ||
    upper.includes('P1_CLIENT_UNMATCHED') ||
    combinedUpper.includes('DIRECT_CUSTOMER') ||
    combinedAll.includes('عميل') ||
    combinedAll.includes('مشترك') ||
    combinedAll.includes('تحقيق نسب') ||
    combinedAll.includes('تأسيسي')
  ) {
    return 'P1';
  }

  const hasCustomerOrFamilyContext = Boolean(
    (ticket.userId && ticket.userId !== 'system_proactive_miner') ||
      ticket.familyName ||
      ticket.clientName ||
      ticket.userFullName
  );
  if (hasCustomerOrFamilyContext) {
    return 'P1';
  }

  if (upper.includes('P2')) {
    return 'P2_CLIENT';
  }

  return 'P1';
}

export function mapNormalizedTrackToPriorityTier(
  track: NormalizedTicketTrackId
): TicketPriorityTier {
  switch (track) {
    case 'P4':
      return 'P4_LAKE4_MULTI_SOURCE_HARVEST';
    case 'P3':
      return 'P3_PROACTIVE_ALPHA_ENRICHMENT';
    case 'P2_ADMIN':
      return 'ASSIGNED_RESEARCH';
    case 'P2_CLIENT':
      return 'P2_CLIENT_ADAM_BRIDGE';
    case 'P1':
    default:
      return 'P1_CLIENT_UNMATCHED';
  }
}

export function isTicketClosedStatus(
  status?: string | null
): boolean {
  const s = String(status || '').trim().toLowerCase();
  return (
    s === 'closed_and_enriched' ||
    s === 'merged_closed' ||
    s === 'resolved' ||
    s === 'completed' ||
    s === 'closed'
  );
}

export interface AdamPrimeCompletedBundle {
  taskId: string;
  title: string;
  familyName: string;
  subRootName: string;
  motherTribeName: string;
  locationLabel: string;
  targetAdamChain: string;
  verifiedCitation: string;
  nodes: ExtractableLineageNode[];
  imported: boolean;
}

interface ResearcherStudioProps {
  activePortalSection?:
    | 'research_studio'
    | 'adam_tree_management'
    | 'direct_search_inspection';
  onSelectPortalSection?: (
    section:
      | 'research_studio'
      | 'adam_tree_management'
      | 'direct_search_inspection'
  ) => void;
  currentFamilyName: string;
  currentClientResult?: LineageSearchResult;
  isAlphaAlreadyMerged: boolean;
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
    customExtractedNodes?: Array<{
      id: string;
      name: string;
      nodeCode: string;
      relationType: 'bin' | 'aan';
      region: string;
    }>;
    customJunctionNodeName?: string;
  }) => void;
  onBackToClientDashboard: () => void;
  onSwitchToClientPreview: (familyName: string) => void;
  activeStaffMember?: {
    id: string;
    name: string;
    role: string;
  };
  staffList?: TeamMemberRecord[];
  onOpenSovereignApproval?: () => void;
  initialFocusTicketId?: string | null;
  onClearInitialFocusTicketId?: () => void;
  initialResearchTickets?: ResearchTicketData[];
  customerOrders?: CustomerOrderRecord[];
  onResearchTicketsSynced?: (docs: ResearchTicketData[]) => void;
}

type ResearcherStudioSubTab =
  | 'direct_search'
  | 'ticket_inbox'
  | 'adam_tree_explorer'
  | 'drag_drop_linker';

const RESEARCHER_ARAB_COUNTRIES = [
  'السعودية',
  'سوريا',
  'العراق',
  'الأردن',
  'مصر',
  'السودان',
  'اليمن',
  'الإمارات',
  'الكويت',
  'قطر',
  'البحرين',
  'عُمان',
  'فلسطين',
  'لبنان',
  'ليبيا',
  'تونس',
  'الجزائر',
  'المغرب',
  'موريتانيا',
  'بقية العالم',
];

const ARC_CODE_OPTIONS: Array<{
  value: string;
  label: string;
}> = [
  { value: 'FE0', label: 'FE0 — اسم الشهرة / الأسرة المعاصرة' },
  { value: 'B9', label: 'B9 — فخذ قريب (مستوى 9)' },
  { value: 'B8', label: 'B8 — فخذ فرعي (مستوى 8)' },
  { value: 'B7', label: 'B7 — فخذ وسيط (مستوى 7)' },
  { value: 'B6', label: 'B6 — عشيرة / بطن فرعي (مستوى 6)' },
  { value: 'B5', label: 'B5 — عشيرة (مستوى 5)' },
  { value: 'B4', label: 'B4 — بطن (مستوى 4)' },
  { value: 'B3', label: 'B3 — عمارة (مستوى 3)' },
  { value: 'B2', label: 'B2 — الفخذ أو البطن المباشر' },
  { value: 'B1', label: 'B1 — البطن القبلي الأعلى' },
  { value: 'B0', label: 'B0 — الجد الجامع للفرع / القبيلة الفرعية' },
  { value: 'MT', label: 'MT — القبيلة الأم الجامعة' },
  { value: 'MF', label: 'MF — الحلف أو التكتل القبلي' },
  { value: 'M', label: 'M — الجذم العربي التاريخي' },
  { value: 'UNASSIGNED', label: 'بدون كود — طبقة الآباء / جد فردي وسيط' },
];

function splitAncestorsChain(raw?: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/(?:؛|⬅️|←|<-|->|—|،|\||>)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function formatCleanTicketTitle(rawTitle?: string | null): string {
  if (!rawTitle) return '';
  return rawTitle
    .replace(/^بحث\s+[إا]ستباقي\s*:\s*/u, '')
    .replace(/^تذكرة\s+بحث\s+عميل\s+مباشرة\s*:\s*/u, '')
    .replace(/^تذكرة\s+ربط\s+وإثراء\s+شجرة\s+آدم\s+من\s+مشاريع\s+ألفا\s*:\s*/u, 'وصل وإثراء ')
    .replace(/^تذكرة\s+إثراء\s+عقدة\s+شجرة\s+آدم\s*/u, 'إثراء عقدة شجرة آدم ')
    .replace(/⬅️/g, '←')
    .trim();
}

export const ResearcherStudio: React.FC<ResearcherStudioProps> = ({
  activePortalSection,
  onSelectPortalSection,
  currentFamilyName,
  currentClientResult,
  isAlphaAlreadyMerged,
  onApproveAlphaMergeIntoAdam,
  onSwitchToClientPreview,
  activeStaffMember,
  staffList,
  onOpenSovereignApproval,
  initialFocusTicketId,
  onClearInitialFocusTicketId,
  initialResearchTickets,
  customerOrders,
  onResearchTicketsSynced,
}) => {
  // =========================================================================
  // 5 HORIZONTAL SUB-TABS STATE (Synchronized with Top /Team Portal Section)
  // =========================================================================
  const [activeSubTab, setActiveSubTab] = useState<ResearcherStudioSubTab>(() => {
    if (activePortalSection === 'adam_tree_management') return 'adam_tree_explorer';
    if (activePortalSection === 'direct_search_inspection') return 'direct_search';
    return 'ticket_inbox';
  });

  useEffect(() => {
    if (activePortalSection === 'adam_tree_management') {
      setActiveSubTab('adam_tree_explorer');
    } else if (activePortalSection === 'direct_search_inspection') {
      setActiveSubTab('direct_search');
    } else if (activePortalSection === 'research_studio') {
      setActiveSubTab((curr) =>
        curr === 'adam_tree_explorer' || curr === 'direct_search'
          ? 'ticket_inbox'
          : curr
      );
    }
  }, [activePortalSection]);

  // Always start from the very top when switching between Boslet Al-Juthor, Research Observatory, and Adam Tree
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, [activeSubTab, activePortalSection]);

  const [toastBanner, setToastBanner] = useState<string | null>(null);
  const [openKashafiOrdersCount, setOpenKashafiOrdersCount] =
    useState<number>(0);

  useEffect(() => {
    let cancelled = false;
    fetchAllKashafiOrdersForStaff()
      .then((ords) => {
        if (cancelled) return;
        setOpenKashafiOrdersCount(
          ords.filter((o) => o.status === 'NEW' || o.status === 'IN_PROGRESS')
            .length
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeSubTab]);

  const showToast = (msg: string) => {
    setToastBanner(msg);
    setTimeout(() => setToastBanner(null), 6000);
  };

  // =========================================================================
  // UNIFIED RBAC + AWS S3 SOURCE LINKS + CUSTOMER PLAN TIERS + DRAWER STATES
  // =========================================================================
  const normalizedStaffRole = activeStaffMember?.role
    ? normalizeRole(activeStaffMember.role)
    : '';
  const isExecutiveUser = isExecutiveMaestroOrGM(normalizedStaffRole);
  const isSpecialistResearcherOnly = normalizedStaffRole === 'باحث مختص';
  const isResearchManagerOrAdmin =
    !isSpecialistResearcherOnly &&
    (normalizedStaffRole === 'مدير البحوث' ||
      normalizedStaffRole === 'المدير العام' ||
      normalizedStaffRole === 'المايسترو' ||
      isExecutiveUser ||
      isMaestroSovereignRole(normalizedStaffRole) ||
      !normalizedStaffRole);
  const canOpenSovereignRoom =
    isExecutiveUser && isMaestroSovereignRole(normalizedStaffRole);

  // Live Dual-Jurisdiction Ticket States & Executive Researcher Filter
  const [ticketStateMap, setTicketStateMap] = useState<
    Record<string, TicketWorkflowStateRecord>
  >({});
  const [executiveResearcherFilter, setExecutiveResearcherFilter] =
    useState<string>('ALL');
  const [isResearchManagerFilterOpen, setIsResearchManagerFilterOpen] =
    useState<boolean>(false);
  const researchManagerFilterRef = useRef<HTMLDivElement | null>(null);
  const [directiveOverrideConfirmed, setDirectiveOverrideConfirmed] =
    useState<boolean>(false);

  useEffect(() => {
    if (!isResearchManagerFilterOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        researchManagerFilterRef.current &&
        !researchManagerFilterRef.current.contains(event.target as Node)
      ) {
        setIsResearchManagerFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isResearchManagerFilterOpen]);

  useEffect(() => {
    let mounted = true;
    const syncStates = () => {
      void fetchAllTicketWorkflowStates().then((map) => {
        if (mounted) setTicketStateMap(map);
      });
    };
    syncStates();
    if (typeof window !== 'undefined') {
      window.addEventListener(JURISDICTION_TICKET_STATE_SYNC_EVENT, syncStates);
    }
    return () => {
      mounted = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener(
          JURISDICTION_TICKET_STATE_SYNC_EVENT,
          syncStates
        );
      }
    };
  }, []);

  const [masterSourceLinksMap, setMasterSourceLinksMap] = useState<
    Record<string, MasterSourceLinkRecord>
  >({});
  const [customerTierByKey, setCustomerTierByKey] = useState<
    Record<string, 'premium_annual' | 'basic_verified' | 'free'>
  >({});
  const [sourceInspectorState, setSourceInspectorState] = useState<{
    isOpen: boolean;
    source: CorroboratingAlphaEvidence | null;
    sourceIndex: number;
    ticket: ResearcherStudioTicket | null;
    readOnlyPreviewMode?: boolean;
    previewFamilyName?: string;
    openLake3NoteCardInitially?: boolean;
  }>({
    isOpen: false,
    source: null,
    sourceIndex: 0,
    ticket: null,
    readOnlyPreviewMode: false,
    previewFamilyName: '',
    openLake3NoteCardInitially: false,
  });
  const [adamDiffDrawerState, setAdamDiffDrawerState] = useState<{
    isOpen: boolean;
    queriedName: string;
    matchedNode: AdamTreeInteractiveNode | null;
    ticket: ResearcherStudioTicket | null;
  }>({
    isOpen: false,
    queriedName: '',
    matchedNode: null,
    ticket: null,
  });
  const [isSendingKashafiQuote, setIsSendingKashafiQuote] = useState(false);
  const [kashafiPublisherPrefill, setKashafiPublisherPrefill] = useState<{
    targetUserId?: string;
    targetFamilyName?: string;
    title?: string;
    summary?: string;
    sourceCitation?: string;
    pageReference?: string;
    excerptQuote?: string;
    relatedTicketId?: string;
  } | null>(null);
  const [sovereignCompletionBanner, setSovereignCompletionBanner] = useState<{
    familyName: string;
    addedLinksCount: number;
    nextTicketId?: string;
  } | null>(null);
  const [assigningTicketId, setAssigningTicketId] = useState<string | null>(
    null
  );

  useEffect(() => {
    let mounted = true;
    fetchMasterSourceLinksMap()
      .then((map) => {
        if (mounted) setMasterSourceLinksMap(map);
      })
      .catch(() => {});
    fetchAllCustomerProfilesForResearch()
      .then((profiles) => {
        if (!mounted) return;
        const map: Record<string, 'premium_annual' | 'basic_verified' | 'free'> = {};
        for (const p of profiles) {
          if (p.userId) map[p.userId] = p.subscriptionTier;
          if (p.email) map[p.email.trim().toLowerCase()] = p.subscriptionTier;
        }
        setCustomerTierByKey(map);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const resolveCustomerPlanBadgeForTicket = (
    t: ResearcherStudioTicket
  ): { label: string; isPremium: boolean } | null => {
    const isCustomer =
      Boolean(t.userId) && t.userId !== 'system_proactive_miner';
    if (!isCustomer) return null;
    const tier =
      (t.userId && customerTierByKey[t.userId]) ||
      (t.clientEmail && customerTierByKey[t.clientEmail.trim().toLowerCase()]) ||
      (t.priorityTag === 'PRIORITY_REGISTRAR' ? 'premium_annual' : 'basic_verified');
    if (tier === 'premium_annual') {
      return { label: 'الباقة المميزة', isPremium: true };
    }
    return { label: 'الباقة الأساسية', isPremium: false };
  };

  // =========================================================================
  // TAB 1: RESEARCHER DIRECT SEARCH TOOL STATE (أداة الفحص والبحث المباش)
  // =========================================================================
  const [directSearchFamilyName, setDirectSearchFamilyName] = useState('');
  const [directSearchTribeName, setDirectSearchTribeName] = useState('');
  const [directSearchBranchName, setDirectSearchBranchName] = useState('');
  const [directSearchCountry, setDirectSearchCountry] = useState(
    'غير محدد / كل الدول'
  );
  const [directSearchLocality, setDirectSearchLocality] = useState('');
  const [directSearchResult, setDirectSearchResult] =
    useState<LineageSearchResult | null>(null);
  const [rawSources, setRawSources] = useState<CorroboratingAlphaEvidence[]>([]);
  const [diagnosticSimStage, setDiagnosticSimStage] = useState<1 | 2>(1);
  const [diagnosticSimChoice, setDiagnosticSimChoice] =
    useState<string>('option_a');
  const [selectedAdamMatchIndex, setSelectedAdamMatchIndex] =
    useState<number>(0);
  const [isAdamBundleManualOverride, setIsAdamBundleManualOverride] = useState<
    boolean | null
  >(null);
  const [isRawBundleManualOverride, setIsRawBundleManualOverride] = useState<
    boolean | null
  >(null);
  const [remoteAdamMatchesForDirectSearch, setRemoteAdamMatchesForDirectSearch] =
    useState<AdamTreeInteractiveNode[]>([]);
  const [researchManagersList, setResearchManagersList] = useState<
    TeamMemberRecord[]
  >([]);
  const [selectedAssigneeManagerId, setSelectedAssigneeManagerId] =
    useState<string>('');
  const [createdAssignedTicketId, setCreatedAssignedTicketId] = useState<
    string | null
  >(null);
  const [isSavingAssignedTicket, setIsSavingAssignedTicket] =
    useState<boolean>(false);
  const [isDirectSearching, setIsDirectSearching] = useState<boolean>(false);
  const directSearchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchAllTeamMembersFromFirebase()
      .then((members) => {
        if (!mounted) return;
        const activeMembers = members.filter((m) => m.status === 'نشط');
        const explicitResearchManagers = activeMembers.filter(
          (m) => m.role === 'مدير البحوث'
        );
        const eligibleManagers =
          explicitResearchManagers.length > 0
            ? explicitResearchManagers
            : activeMembers.filter(
                (m) =>
                  m.role === 'مدير البحوث' ||
                  m.role === 'المايسترو' ||
                  m.role === 'مدير عام'
              );
        setResearchManagersList(eligibleManagers);
        if (eligibleManagers.length > 0) {
          setSelectedAssigneeManagerId((prev) =>
            prev && eligibleManagers.some((m) => m.id === prev)
              ? prev
              : eligibleManagers[0].id
          );
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const extractRawSourcesFromResult = (
    res: LineageSearchResult | null
  ): CorroboratingAlphaEvidence[] => {
    if (!res) return [];
    const primaryEvidenceArray =
      res.alpha_evidence && res.alpha_evidence.length > 0
        ? res.alpha_evidence
        : res.corroborating_alpha_evidence_for_researcher &&
          res.corroborating_alpha_evidence_for_researcher.length > 0
        ? res.corroborating_alpha_evidence_for_researcher
        : [];

    if (primaryEvidenceArray.length > 0) {
      return tagConsensusWinnersOnEvidence(
        res.familyName,
        primaryEvidenceArray.map((ev) => {
          const parsed = extractBookVolPageFromEvidence(ev);
          return {
            ...ev,
            source_book: parsed.book,
            volume: parsed.volume,
            page: parsed.page,
          };
        })
      );
    }
    if (res.consensusClusterGroups && res.consensusClusterGroups.length > 0) {
      const fromClusters = res.consensusClusterGroups.flatMap((c) => c.records || []);
      if (fromClusters.length > 0) {
        return tagConsensusWinnersOnEvidence(
          res.familyName,
          fromClusters.map((ev) => {
            const parsed = extractBookVolPageFromEvidence(ev);
            return {
              ...ev,
              source_book: parsed.book,
              volume: parsed.volume,
              page: parsed.page,
            };
          })
        );
      }
    }
    if (res.disambiguationOptions && res.disambiguationOptions.length > 0) {
      const fromOpts = res.disambiguationOptions.flatMap(
        (o) => o.contributingSources || []
      );
      if (fromOpts.length > 0) {
        return tagConsensusWinnersOnEvidence(res.familyName, fromOpts);
      }
    }
    if (
      !res.matched ||
      res.primary_source_of_truth === 'UNMATCHED_P1_TICKET' ||
      (res.primary_source_of_truth === 'ADAM_MASTER_TREE' &&
        !res.isAdamNodeEnrichedWithAlpha)
    ) {
      return [];
    }
    return (res.verified_sources || [])
      .filter(Boolean)
      .map((src, idx) => {
        const parsed = extractBookVolPageFromEvidence(src);
        return {
          alpha_id: `raw-src-${idx + 1}`,
          record_name: res.familyName,
          source_book: parsed.book,
          volume: parsed.volume || `${idx + 1}`,
          page: parsed.page || '—',
          lineage_ancestors: (
            res.full_stitched_lineage_for_researcher ||
            res.adamSpineNodes ||
            []
          )
            .map((n) => n.name)
            .join(' ؛ '),
          child_branches: (res.sibling_branches_in_record || []).join('، '),
          locations: res.originRegion || res.originCountry,
          priority_tier: 'PRIORITY_1_COUNTRY_BOOK',
          is_consensus_winner: true,
        };
      });
  };

  const runDirectInspectionSearch = (params?: {
    familyName?: string;
    tribeName?: string;
    branchName?: string;
    originCountry?: string;
    originLocality?: string;
  }): LineageSearchResult => {
    const fam = (params?.familyName ?? directSearchFamilyName).trim();
    const trb = (params?.tribeName ?? directSearchTribeName).trim();
    const brn = (params?.branchName ?? directSearchBranchName).trim();
    const cnt = params?.originCountry ?? directSearchCountry;
    const loc = (params?.originLocality ?? directSearchLocality).trim();

    return resolveDeterministicLineage({
      firstName: 'باحث',
      fatherName: '—',
      grandfatherName: '—',
      familyName: fam || trb || brn || 'غير محدد',
      originCountry: cnt === 'غير محدد / كل الدول' ? '' : cnt,
      originRegion: loc,
      tribeName: trb,
      branchName: brn,
    });
  };

  const triggerLiveEngineInspection = (params: {
    familyName: string;
    tribeName: string;
    branchName: string;
    originCountry: string;
    originLocality: string;
  }) => {
    // Cancel any previous in-flight search immediately so stale requests never block or overwrite
    if (directSearchAbortRef.current) {
      directSearchAbortRef.current.abort();
    }
    const abortController = new AbortController();
    directSearchAbortRef.current = abortController;

    // Instant 0ms loading feedback
    setIsDirectSearching(true);
    setRawSources([]);
    setRemoteAdamMatchesForDirectSearch([]);

    const targetQueryName =
      params.familyName.trim() ||
      params.tribeName.trim() ||
      params.branchName.trim() ||
      'غير محدد';

    const outerStrippedQuery = targetQueryName
      .replace(/^(?:عائلة|اسرة|أسرة|قبيلة|عشيرة|فخذ|فرع|آل|ال|بيت|بنو|بني|بنى|البو|ألبو|ذوي|ذوو|أولاد|اولاد|عيال)\s+/g, '')
      .trim();
    const kunyaStrippedQuery = outerStrippedQuery
      .replace(/^(?:أبو|ابو|أبي|ابي|بو)\s+/g, '')
      .trim();
    const uniqueAdamQueries = Array.from(
      new Set(
        [targetQueryName, outerStrippedQuery, kunyaStrippedQuery].filter(
          (q) => q && q !== 'غير محدد' && q.length >= 2
        )
      )
    );

    // Execute live Adam Tree endpoint & Alpha Lake lineage search in full parallel
    const adamSearchPromise = Promise.all(
      uniqueAdamQueries.map((qStr) =>
        fetch(`${GERMAN_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/search`, {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ query: qStr, limit: 30 }),
          signal: abortController.signal,
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      )
    )
      .then((responses) => {
        if (abortController.signal.aborted) return;
        const mergedById = new Map<string, AdamTreeInteractiveNode>();
        responses.forEach((data) => {
          if (!data) return;
          const incoming: any[] = Array.isArray(data.nodes)
            ? data.nodes
            : Array.isArray(data.data?.nodes)
            ? data.data.nodes
            : [];
          incoming.forEach((raw) => {
            const sanitized = sanitizeAndNormalizeAdamNode({
              node_id: String(raw.node_id || raw.id || ''),
              name: String(raw.name || ''),
              arc_code: String(raw.arc_code || 'UNASSIGNED'),
              representation: raw.representation || 'FAMILY',
              relation_nature: raw.relation_nature || 'DIRECT_DESCENDANT',
              parent_id: raw.parent_id ? String(raw.parent_id) : null,
              parent_name: raw.parent_name ? String(raw.parent_name) : undefined,
              geo_footprint: Array.isArray(raw.geo_footprint)
                ? raw.geo_footprint
                : [],
              enriched_sources: Array.isArray(raw.enriched_sources)
                ? raw.enriched_sources
                : [],
              enriched_branches: Array.isArray(raw.enriched_branches)
                ? raw.enriched_branches
                : [],
            });
            if (sanitized.node_id && !mergedById.has(sanitized.node_id)) {
              mergedById.set(sanitized.node_id, sanitized);
            }
          });
        });
        if (mergedById.size > 0 && !abortController.signal.aborted) {
          setRemoteAdamMatchesForDirectSearch(Array.from(mergedById.values()));
        }
      })
      .catch(() => {
        // Local Adam Master Tree nodes remain active
      });

    const alphaLineagePromise = searchJuthoriLineage(
      {
        accountType: AccountLegalType.Individual,
        firstName: 'باحث',
        fatherName: '—',
        grandfatherName: '—',
        familyName: targetQueryName,
        originCountry:
          params.originCountry === 'غير محدد / كل الدول'
            ? ''
            : params.originCountry,
        originRegion: params.originLocality.trim(),
        tribeName: params.tribeName.trim(),
        branchName: params.branchName.trim(),
        email: '',
        password: '',
        agreedToTerms: true,
      },
      undefined,
      undefined,
      abortController.signal
    )
      .then((liveRes) => {
        if (abortController.signal.aborted) return;
        setDirectSearchResult(liveRes);
        const extracted = extractRawSourcesFromResult(liveRes);
        setRawSources(extracted);
        setIsDirectSearching(false);
      })
      .catch((err) => {
        if (abortController.signal.aborted || err?.name === 'AbortError') {
          return;
        }
        const unmatchedFallback = runDirectInspectionSearch(params);
        setDirectSearchResult(unmatchedFallback);
        setRawSources([]);
        setIsDirectSearching(false);
      });

    Promise.allSettled([adamSearchPromise, alphaLineagePromise]).then(() => {
      if (!abortController.signal.aborted) {
        setIsDirectSearching(false);
      }
    });
  };

  const [bosletExpandedSections, setBosletExpandedSections] = useState<{
    searchBox: boolean;
    step1: boolean;
    step2: boolean;
    step3: boolean;
    step4: boolean;
    step5: boolean;
    spinePreview: boolean;
  }>({
    searchBox: true,
    step1: true,
    step2: true,
    step3: true,
    step4: true,
    step5: true,
    spinePreview: true,
  });

  const toggleBosletSection = (
    key:
      | 'searchBox'
      | 'step1'
      | 'step2'
      | 'step3'
      | 'step4'
      | 'step5'
      | 'spinePreview'
  ) => {
    setBosletExpandedSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const setAllBosletSections = (expanded: boolean) => {
    setIsAdamBundleManualOverride(expanded);
    setIsRawBundleManualOverride(expanded);
    setBosletExpandedSections({
      searchBox: expanded,
      step1: expanded,
      step2: expanded,
      step3: expanded,
      step4: expanded,
      step5: expanded,
      spinePreview: expanded,
    });
  };

  // UI/UX State for "مرصد جذوري | كشّاف الأنساب" in `ticket_inbox`
  const [isQueueSidebarCollapsed, setIsQueueSidebarCollapsed] =
    useState<boolean>(false);
  const [activeTicketWorkflowStep, setActiveTicketWorkflowStep] = useState<
    1 | 2 | 3 | 4
  >(1);
  const [showAllWorkflowStepsAtOnce, setShowAllWorkflowStepsAtOnce] =
    useState<boolean>(false);
  const [isClientCommsDrawerOpen, setIsClientCommsDrawerOpen] =
    useState<boolean>(false);
  const [isHeaderLineageExpandedByTicket, setIsHeaderLineageExpandedByTicket] =
    useState<Record<string, boolean>>({});
  const [expandedEvidenceChainByKey, setExpandedEvidenceChainByKey] =
    useState<Record<string, boolean>>({});
  const [isDeepCompassAccordionOpen, setIsDeepCompassAccordionOpen] =
    useState<boolean>(false);

  const handleExecuteDirectSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (
      !directSearchFamilyName.trim() &&
      !directSearchTribeName.trim() &&
      !directSearchBranchName.trim()
    ) {
      return;
    }
    setDiagnosticSimStage(1);
    setDiagnosticSimChoice('option_a');
    setSelectedAdamMatchIndex(0);
    setIsAdamBundleManualOverride(null);
    setIsRawBundleManualOverride(null);
    setCreatedAssignedTicketId(null);
    triggerLiveEngineInspection({
      familyName: directSearchFamilyName,
      tribeName: directSearchTribeName,
      branchName: directSearchBranchName,
      originCountry: directSearchCountry,
      originLocality: directSearchLocality,
    });
  };

  // =========================================================================
  // PILLAR 1 HELPER: REVERSE AUTO-HYDRATED DIAGNOSTIC ENGINE FOR ANY TICKET
  // =========================================================================
  const computeTicketDiagnosticContext = (
    familyName: string,
    rawEvidenceInput: CorroboratingAlphaEvidence[],
    fallbackSubRoot = '',
    fallbackMotherTribe = '',
    fallbackLocation = ''
  ): {
    precomputed: PrecomputedTicketDiagnostic;
    enrichedEvidence: CorroboratingAlphaEvidence[];
    cleanExtractedNodes: ExtractableLineageNode[];
    resolvedSubRoot: string;
    resolvedMotherTribe: string;
    allBranches: string[];
    allLocations: string[];
  } => {
    const cleanFam = familyName.replace(/^عائلة\s+/, '').trim();
    const taggedEvidence = tagConsensusWinnersOnEvidence(
      cleanFam,
      rawEvidenceInput.map((ev) => {
        const parsedRef = extractBookVolPageFromEvidence(ev);
        const parsedLeads =
          ev.other_sources && ev.other_sources.trim()
            ? parseOtherSourcesStringIntoLeads(
                ev.other_sources,
                ev.alpha_id,
                ev.record_name || cleanFam
              )
            : Array.isArray(ev.parsed_other_sources) &&
              ev.parsed_other_sources.length > 0
            ? parseOtherSourcesStringIntoLeads(
                ev.parsed_other_sources
                  .map((p) => p.raw_citation || p.extracted_book_title || '')
                  .filter(Boolean)
                  .join(' ؛ '),
                ev.alpha_id,
                ev.record_name || cleanFam
              )
            : [];
        return {
          ...ev,
          source_book: parsedRef.book || ev.source_book,
          volume: parsedRef.volume || ev.volume,
          page: parsedRef.page || ev.page,
          other_sources: parsedLeads.length > 0 ? ev.other_sources : null,
          parsed_other_sources: parsedLeads.length > 0 ? parsedLeads : undefined,
        };
      })
    );

    const clusters = computeCrossSourceConsensusClusters(
      cleanFam,
      taggedEvidence
    );
    const primaryCluster = clusters[0];

    const fullStitchedNames: string[] =
      primaryCluster && primaryCluster.fullChainNodes.length > 1
        ? primaryCluster.fullChainNodes
        : [
            cleanFam,
            ...(fallbackSubRoot ? [fallbackSubRoot] : []),
            ...(fallbackMotherTribe && fallbackMotherTribe !== fallbackSubRoot
              ? [fallbackMotherTribe]
              : []),
          ];

    const nonApexStations = fullStitchedNames.filter((st) => {
      const s = stemTribeToken(st);
      return (
        s !== 'قحطان' && s !== 'عدنان' && s !== 'قحطاني' && s !== 'عدناني'
      );
    });

    const resolvedSubRoot =
      (nonApexStations.length > 2
        ? nonApexStations[1]
        : fallbackSubRoot || nonApexStations[1] || cleanFam
      )
        .replace(/^بطن\s+/, '')
        .trim();

    const resolvedMotherTribe =
      (nonApexStations.length > 1
        ? nonApexStations[nonApexStations.length - 1]
        : fallbackMotherTribe || resolvedSubRoot
      )
        .replace(/^قبيلة\s+/, '')
        .trim();

    // Compute the 8-Stage Automated Pipeline Audit Bullets
    const searchedFamStem = stemTribeToken(cleanFam);
    const parentAttributedRecords = new Set<string>();
    const compoundUnrollExamples = new Set<string>();
    const variantsByStem = new Map<string, Set<string>>();
    const deduplicatedNodesSet = new Set<string>();
    const filteredNoiseTokensSet = new Set<string>();
    const invertedPreambleExamples: string[] = [];
    const detachedEpithetExamples = new Set<string>();
    const stemFreq = new Map<string, { display: string; count: number }>();
    const childBranchFreq = new Map<string, number>();

    taggedEvidence.forEach((ev) => {
      const recTitle = (ev.record_name || '').trim();
      const recStem = stemTribeToken(recTitle);
      const rawAncTokens = extractRawRecordAncestors(ev);
      if (recTitle && recStem && recStem !== searchedFamStem) {
        parentAttributedRecords.add(recTitle);
      }
      const seenStemsInRec = new Set<string>();
      rawAncTokens.forEach((tok) => {
        const trimmed = tok.trim();
        if (/\s+(?:بن|ابن)\s+/.test(trimmed)) {
          const parts = trimmed
            .split(/\s+(?:بن|ابن)\s+/)
            .map((p) => p.trim())
            .filter(Boolean);
          if (parts.length > 1) {
            compoundUnrollExamples.add(
              `«${trimmed}» إلى (${parts.join(' ⬅️ ')})`
            );
          }
        }
        if (
          trimmed.includes('الأصل قيل') ||
          trimmed.includes('تدّعي') ||
          trimmed.includes('رواية')
        ) {
          filteredNoiseTokensSet.add(trimmed);
        }
        trimmed
          .split(/\s+(?:بن|ابن)\s+/)
          .map((p) => p.trim())
          .filter(Boolean)
          .forEach((part) => {
            const st = stemTribeToken(part);
            if (!st) return;
            if (!variantsByStem.has(st)) variantsByStem.set(st, new Set());
            variantsByStem.get(st)!.add(part);
            if (seenStemsInRec.has(st)) {
              deduplicatedNodesSet.add(part);
            } else {
              seenStemsInRec.add(st);
            }
          });
      });

      seenStemsInRec.forEach((st) => {
        if (st === searchedFamStem) return;
        const curr = stemFreq.get(st);
        const surf = Array.from(variantsByStem.get(st) || [])[0] || st;
        if (curr) curr.count += 1;
        else stemFreq.set(st, { display: surf, count: 1 });
      });

      const rawSplit = String(ev.lineage_ancestors || '')
        .split(/(?:؛|⬅️|<-|->|—|،|\||>)/)
        .map((s) => s.trim())
        .filter(Boolean);
      const epithetFusion = mergeDetachedHistoricalEpithets(rawSplit);
      epithetFusion.fusionExamples.forEach((ex) =>
        detachedEpithetExamples.add(ex)
      );
      const invCheck = detectAndStripInvertedPreamble(
        rawSplit,
        ev.record_name || cleanFam
      );
      if (invCheck.wasInvertedPreambleStripped) {
        if (
          invCheck.relocatedApexTokens &&
          invCheck.relocatedApexTokens.length > 0
        ) {
          invertedPreambleExamples.push(
            `تم تجريد التمهيد المقلوب (${invCheck.strippedPreambleTokens.join(' ؛ ')}) في سجل «${ev.record_name || cleanFam}» وترحيل الجذر الأعلى (${invCheck.relocatedApexTokens.join(' ، ')}) إلى موضعه العلمي في قمة السلسلة بعد (${resolvedMotherTribe})`
          );
        } else {
          invertedPreambleExamples.push(
            `تم تجريد التمهيد المعكوس (${invCheck.strippedPreambleTokens.join(' ؛ ')}) في سجل «${ev.record_name || cleanFam}»`
          );
        }
      }

      (ev.child_branches || '')
        .split(/[|،,؛]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((b) =>
          childBranchFreq.set(b, (childBranchFreq.get(b) || 0) + 1)
        );
    });

    const mergedVariantGroups: string[] = [];
    variantsByStem.forEach((sSet) => {
      const arr = Array.from(sSet);
      if (arr.length >= 2) mergedVariantGroups.push(`(${arr.join(' / ')})`);
    });

    const sharedAnchorNames = Array.from(stemFreq.values())
      .filter((item) => item.count >= 2)
      .map((item) => item.display);

    const hiddenIntermediateCount = Math.max(0, fullStitchedNames.length - 3);
    const extractedLeads =
      extractAllOtherSourceLeadsFromEvidence(taggedEvidence);

    const pipelineAuditBullets: PrecomputedTicketDiagnostic['pipelineAuditBullets'] =
      taggedEvidence.length === 0
        ? [
            {
              icon: '⚠️',
              title: 'قرار التوجيه الآلي (P1 Deep Research)',
              detail: `لم يتم رصد مصادر خام مطابقة لاسم (${cleanFam}) في قواعد البيانات الحالية؛ تم توجيه التذكرة للتحقيق المعمق المباشر.`,
            },
          ]
        : [
            {
              icon: '🌿',
              title: 'إسناد الفرع للحاضنة الأم',
              detail:
                parentAttributedRecords.size > 0
                  ? `تم إسناد (${cleanFam}) إلى السجل الحاضن (${Array.from(parentAttributedRecords).join(' ، ')}).`
                  : `تطابق مباشر مع عنوان السجل الرئيس (${cleanFam}) في المعاجم.`,
            },
            {
              icon: '🔗',
              title: 'تفكيك الأسماء المركبة',
              detail:
                compoundUnrollExamples.size > 0
                  ? `تم تفكيك المركبات النسبية (بن/ابن) آلياً: ${Array.from(compoundUnrollExamples).join(' ، ')}.`
                  : 'جميع المحطات المرصودة وردت مفردة في السجلات الخام.',
            },
            {
              icon: '👑',
              title: 'دمج الألقاب التاريخية المفصولة وتوحيد التصحيف (Detached Epithet & Title Fusion)',
              detail:
                detachedEpithetExamples.size > 0
                  ? `تم رصد ودمج الألقاب التاريخية التي فُصلت عن أصحابها في التفريغ وتوحيدها مع المراجع الأخرى: ${Array.from(detachedEpithetExamples).join(' ، ')}.`
                  : 'تم فحص السلسلة لدمج أي ألقاب تاريخية مفصولة (مثل: البهلول، مزيقياء، ماء السماء، الغطريف، البطريق، العنقاء).',
            },
            {
              icon: '🔤',
              title: 'توحيد الرسم الإملائي والتصحيف المطبعي',
              detail:
                mergedVariantGroups.length > 0
                  ? `تم توحيد الصيغ ومعالجة التصحيفات المطبعية لدمج: ${mergedVariantGroups.join(' ، ')}.`
                  : 'تم تجريد البادئات وتوحيد الهمزات والتاء المربوطة عبر المراجع.',
            },
            {
              icon: '♻️',
              title: 'تنظيف التكرار الدائري',
              detail:
                deduplicatedNodesSet.size > 0
                  ? `تم حذف العُقد المكررة داخل السلسلة (${Array.from(deduplicatedNodesSet).join(' ، ')}) مع الاحتفاظ بأعلى موضع طبقي للجد.`
                  : 'السلسلة خالية من التكرار الدائري.',
            },
            {
              icon: '🔄',
              title: 'فلترة الشوائب وإصلاح التمهيد المعكوس',
              detail:
                invertedPreambleExamples.length > 0
                  ? invertedPreambleExamples.join(' — ')
                  : filteredNoiseTokensSet.size > 0
                  ? `تم تصفية الألفاظ المكانية والوصفية: (${Array.from(filteredNoiseTokensSet).join(' ، ')}).`
                  : 'تم فحص مطلع السلسلة ضد التمهيد المعكوس والشوائب الجغرافية مع حماية الأب المباشر من القص الخاطئ.',
            },
            {
              icon: '⚓',
              title: 'المحاذاة الطوبولوجية بالارتكاز',
              detail:
                sharedAnchorNames.length > 0
                  ? `تم استخدام عُقد الارتكاز المشتركة (${sharedAnchorNames.join(' ، ')}) لمحاذاة البطون الوسيطة تصاعدياً.`
                  : `تم ترتيب المحطات تصاعدياً من (${cleanFam}) حتى (${resolvedMotherTribe}).`,
            },
            {
              icon: '🧬',
              title: 'قرينة التوافق الجغرافي والمرجعي',
              detail: primaryCluster
                ? `توافق (${primaryCluster.sourcesCount}) مراجع ضمن النطاق الجغرافي (${primaryCluster.geographicScope})؛ إجمالي العناقيد: (${clusters.length}).`
                : `تم تجميع الشواهد وفق النطاق الجغرافي (${fallbackLocation || '—'}).`,
            },
            {
              icon: '⚖️',
              title: 'معادلة الأوزان وعقدتا الجذر (5$)',
              detail: `تم تثبيت الفرع الجامع (B2: ${resolvedSubRoot}) والقبيلة الأم (B0: ${resolvedMotherTribe}) مع طيّ (+${hiddenIntermediateCount} محطات وسيطة).`,
            },
          ];

    const cleanExtractedNodes: ExtractableLineageNode[] = fullStitchedNames.map(
      (stationName, idx) => {
        const cleanStation = stationName
          .replace(/^(بطن|قبيلة|فرع|فخذ)\s+/, '')
          .trim();
        const stStem = stemTribeToken(cleanStation);
        const isApex =
          stStem === 'قحطان' ||
          stStem === 'عدنان' ||
          stStem === 'قحطاني' ||
          stStem === 'عدناني';
        return {
          id: `node-hydrated-${cleanFam}-${idx}`,
          name: cleanStation,
          nodeCode:
            idx === 0
              ? 'FE0'
              : isApex
              ? 'M'
              : stStem === stemTribeToken(resolvedMotherTribe)
              ? 'B0'
              : stStem === stemTribeToken(resolvedSubRoot)
              ? 'B2'
              : idx === 1
              ? 'B2'
              : 'B1',
          relationType: idx === 0 ? 'bin' : 'aan',
          region:
            primaryCluster?.geographicScope ||
            fallbackLocation ||
            'الجزيرة العربية',
        };
      }
    );

    const allBranches = Array.from(
      new Set(
        taggedEvidence.flatMap((ev) =>
          (ev.child_branches || '')
            .split(/[|،,؛]/)
            .map((s) => s.trim())
            .filter(Boolean)
        )
      )
    );
    const allLocations = Array.from(
      new Set(
        [
          fallbackLocation,
          ...taggedEvidence.flatMap((ev) =>
            (ev.locations || '')
              .split(/[|،,؛/]/)
              .map((s) => s.trim())
              .filter(Boolean)
          ),
        ]
          .map((s) => (s || '').trim())
          .filter(Boolean)
      )
    );

    return {
      precomputed: {
        hydratedAt: new Date().toLocaleTimeString('ar-SA', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        rawSourcesCount: taggedEvidence.length,
        clustersCount: clusters.length,
        rootBranchB2: resolvedSubRoot,
        rootTribeB0: resolvedMotherTribe,
        fullStitchedNodes: fullStitchedNames,
        pipelineAuditBullets,
        extractedOtherSourcesCount: extractedLeads.length,
      },
      enrichedEvidence: taggedEvidence,
      cleanExtractedNodes,
      resolvedSubRoot,
      resolvedMotherTribe,
      allBranches,
      allLocations,
    };
  };

  // =========================================================================
  // BUILD REAL STRUCTURED TICKETS FROM ENGINE, FIRESTORE & P3 AUTO-MINING
  // =========================================================================
  const buildTicketFromLineageResult = (
    res: LineageSearchResult,
    clientNameLabel = 'عميل مسجل',
    customId?: string,
    firestoreDocId?: string,
    userId?: string
  ): ResearcherStudioTicket => {
    const cleanFam = res.familyName.replace(/^عائلة\s+/, '').trim();
    const isAdamEnrichment = Boolean(
      res.isAdamNodeEnrichedWithAlpha || res.adamNodeId
    );
    const rawEvidenceList =
      res.alpha_evidence && res.alpha_evidence.length > 0
        ? res.alpha_evidence
        : res.corroborating_alpha_evidence_for_researcher || [];

    const diag = computeTicketDiagnosticContext(
      cleanFam,
      rawEvidenceList,
      res.rootBranchName,
      res.rootTribeName,
      res.originRegion || res.originCountry
    );
    const evidenceList = diag.enrichedEvidence;

    const isAlphaLink = Boolean(
      !isAdamEnrichment &&
        (res.isAlphaOnlyBeforeMerge || evidenceList.length > 0)
    );

    const category: ResearcherStudioTicket['ticketCategory'] = isAdamEnrichment
      ? 'ADAM_NODE_ENRICHMENT'
      : isAlphaLink
      ? 'ALPHA_TO_ADAM_LINK'
      : 'P1_CUSTOMER_SEARCH';

    const priorityTier: TicketPriorityTier =
      category === 'P1_CUSTOMER_SEARCH'
        ? 'P1_CLIENT_UNMATCHED'
        : 'P2_CLIENT_ADAM_BRIDGE';

    const subRoot = diag.resolvedSubRoot;
    const motherTribe = diag.resolvedMotherTribe;

    const resolvedBridge: SuggestedAdamBridgeForResearcher | undefined =
      res.suggested_adam_bridge_for_researcher ||
      buildSuggestedAdamBridgeForResearcher(
        cleanFam,
        subRoot,
        motherTribe,
        res.adamNodeId
      );

    const resolvedStitchedLineage: UpperAncestorNode[] =
      res.full_stitched_lineage_for_researcher &&
      res.full_stitched_lineage_for_researcher.length > 0
        ? res.full_stitched_lineage_for_researcher
        : diag.cleanExtractedNodes.map((n, idx) => ({
            id: n.id,
            orderNumber: idx + 1,
            name: n.name,
            code: n.nodeCode,
            rankLabel:
              idx === 0 ? 'عقدة العائلة الموثقة' : 'محطة موثقة في سلسلة النسب',
            isCodedStation: true,
            region: n.region,
            eraNote: '',
            dataLakeSource: 'alpha_projects',
          }));

    const resolvedLake3: Lake3UnlinkedProjectRecord[] =
      res.lake3_unlinked_projects_for_researcher &&
      res.lake3_unlinked_projects_for_researcher.length > 0
        ? res.lake3_unlinked_projects_for_researcher
        : buildLake3UnlinkedProjectsForResearcher(
            cleanFam,
            motherTribe,
            res.originCountry || 'العراق'
          );

    const suggestedAdamEntry = resolvedBridge
      ? `${resolvedBridge.adam_node_id}: ${resolvedBridge.adam_chain_preview}`
      : motherTribe || subRoot || cleanFam;

    const ticketId =
      customId ||
      res.alphaBackgroundTicketCode ||
      res.background_researcher_ticket?.ticket_id ||
      (res.adamNodeId ? `#ENR-ADAM-${res.adamNodeId}` : `#TKT-${Date.now()}`);

    return {
      id: ticketId,
      firestoreDocId,
      userId,
      queue: category === 'P1_CUSTOMER_SEARCH' ? 'P1' : 'P2',
      priorityTier,
      precomputed_diagnostic: diag.precomputed,
      ticketCategory: category,
      adamNodeId: res.adamNodeId || resolvedBridge?.adam_node_id,
      fullAdamSpineCount: resolvedStitchedLineage.length,
      fullAdamSpineStations: resolvedStitchedLineage.map((u) => u.name),
      title:
        category === 'ADAM_NODE_ENRICHMENT'
          ? `إثراء عقدة شجرة آدم (${cleanFam}) — ${evidenceList.length} روايات ومصادر رديفة`
          : category === 'ALPHA_TO_ADAM_LINK'
          ? `وصل وإثراء (${cleanFam} ← ${subRoot} ← ${motherTribe}) بشجرة آدم`
          : `تحقيق وتوثيق عمود نسب (${cleanFam})`,
      clientName: clientNameLabel,
      familyName: cleanFam,
      subRootName: subRoot,
      motherTribeName: motherTribe,
      locationLabel:
        res.originRegion || res.originCountry || 'العراق / الجزيرة العربية',
      status:
        isAlphaAlreadyMerged && cleanFam === currentFamilyName
          ? 'CLOSED_AND_ENRICHED'
          : 'open',
      createdAt: 'الآن · متزامن مع Firebase',
      inferredCountries: res.inferred_client_countries || [
        res.originCountry || 'العراق',
      ],
      corroboratingEvidence: evidenceList,
      aiResearchHypotheses:
        res.ai_research_hypotheses && res.ai_research_hypotheses.length > 0
          ? res.ai_research_hypotheses
          : buildAIResearchHypothesesForFamily(
              cleanFam,
              evidenceList,
              resolvedBridge
            ),
      fullStitchedLineage: resolvedStitchedLineage,
      suggestedAdamBridge: resolvedBridge,
      lake3UnlinkedProjects: resolvedLake3,
      copilotSources:
        evidenceList.length > 0
          ? evidenceList.map((ev) => ({
              project:
                ev.priority_tier === 'PRIORITY_1_COUNTRY_BOOK'
                  ? 'أولوية 1: كتب دولة العميل (مشاريع ألفا)'
                  : 'أولوية 2: معاجم الأنساب العامة (مشاريع ألفا)',
              bookCitation: formatAlphaEvidenceCitation(ev),
              extractedSnippet: `السلسلة المستخرجة: ${
                ev.lineage_ancestors || cleanFam
              }`,
            }))
          : (res.verified_sources || [res.verifiedSourceCitation])
              .filter(Boolean)
              .map((src) => ({
                project: 'مشاريع ألفا للمخطوطات العربية',
                bookCitation: src,
                extractedSnippet: `رواية موثقة لـ (${cleanFam}) ضمن (${subRoot} ← ${motherTribe})`,
              })),
      suggestedAdamTarget: {
        confidencePercent: 98,
        entryNodeName: suggestedAdamEntry,
        fullChainPreview: resolvedBridge
          ? `${cleanFam} ← ${resolvedStitchedLineage
              .map((n) => n.name)
              .join(' ← ')} ← ${resolvedBridge.adam_chain_preview}`
          : `${cleanFam} ← ${resolvedStitchedLineage
              .map((n) => n.name)
              .join(' ← ')}`,
        rationale:
          resolvedBridge?.confidence_label ||
          `تقاطع موثق عند المحطة (${
            resolvedBridge?.matched_station_name || motherTribe || subRoot
          }).`,
      },
      extractedNodes: diag.cleanExtractedNodes,
    };
  };

  const buildTicketFromP3Candidate = (
    cand: P3ProactiveCandidate,
    firestoreDocId?: string
  ): ResearcherStudioTicket => {
    const diag = computeTicketDiagnosticContext(
      cand.familyName,
      cand.corroboratingEvidence,
      cand.subRootName,
      cand.motherTribeName,
      cand.locationLabel
    );
    const resolvedBridge = buildSuggestedAdamBridgeForResearcher(
      cand.familyName,
      diag.resolvedSubRoot,
      diag.resolvedMotherTribe,
      cand.adamNodeId
    );
    const resolvedLake3 = buildLake3UnlinkedProjectsForResearcher(
      cand.familyName,
      diag.resolvedMotherTribe,
      cand.inferredCountries[0] || 'الجزيرة العربية'
    );
    const stitchedNodes: UpperAncestorNode[] = diag.cleanExtractedNodes.map(
      (n, idx) => ({
        id: n.id,
        orderNumber: idx + 1,
        name: n.name,
        code: n.nodeCode,
        rankLabel:
          idx === 0 ? 'عقدة العائلة الموثقة' : 'محطة موثقة في سلسلة النسب',
        isCodedStation: true,
        region: n.region,
        eraNote: '',
        dataLakeSource: 'alpha_projects',
      })
    );

    const effectiveAdamNodeId =
      cand.adamNodeId || resolvedBridge?.adam_node_id || '';
    const chainPreviewFallback =
      resolvedBridge?.adam_chain_preview ||
      diag.resolvedMotherTribe ||
      diag.resolvedSubRoot ||
      cand.familyName;

    return {
      id: cand.ticketId,
      firestoreDocId,
      alphaId: cand.alphaId || cand.corroboratingEvidence[0]?.alpha_id,
      queue: 'P3',
      priorityTier: 'P3_PROACTIVE_ALPHA_ENRICHMENT',
      precomputed_diagnostic: diag.precomputed,
      p3StrategicMeta: {
        ...cand.strategicMeta,
        chain_stations_count: diag.cleanExtractedNodes.length,
        corroborating_sources_count: diag.enrichedEvidence.length,
      },
      ticketCategory: 'P3_PROACTIVE_MINING',
      adamNodeId: effectiveAdamNodeId,
      fullAdamSpineCount: stitchedNodes.length,
      fullAdamSpineStations: stitchedNodes.map((u) => u.name),
      title: `وصل وإثراء (${cand.familyName} ← ${diag.resolvedSubRoot} ← ${diag.resolvedMotherTribe}) بشجرة آدم`,
      clientName: 'قاعدة البيانات المركزية · إثراء استباقي',
      familyName: cand.familyName,
      subRootName: diag.resolvedSubRoot,
      motherTribeName: diag.resolvedMotherTribe,
      locationLabel: cand.locationLabel,
      status: 'open',
      createdAt: 'متزامن مع قاعدة البيانات و Firebase',
      inferredCountries: cand.inferredCountries,
      corroboratingEvidence: diag.enrichedEvidence,
      aiResearchHypotheses: buildAIResearchHypothesesForFamily(
        cand.familyName,
        diag.enrichedEvidence,
        resolvedBridge
      ),
      fullStitchedLineage: stitchedNodes,
      suggestedAdamBridge: resolvedBridge,
      lake3UnlinkedProjects: resolvedLake3,
      copilotSources: diag.enrichedEvidence.map((ev) => ({
        project: 'قاعدة بيانات ألفا (بحث إستباقي)',
        bookCitation: formatAlphaEvidenceCitation(ev),
        extractedSnippet: `السلسلة المستخرجة: ${ev.lineage_ancestors}`,
      })),
      suggestedAdamTarget: {
        confidencePercent: 98,
        entryNodeName: effectiveAdamNodeId
          ? `${effectiveAdamNodeId}: ${chainPreviewFallback}`
          : chainPreviewFallback,
        fullChainPreview: `${cand.familyName} ← ${stitchedNodes
          .map((n) => n.name)
          .join(' ← ')}${
          resolvedBridge ? ` ← ${resolvedBridge.adam_chain_preview}` : ''
        }`,
        rationale: `سجل حقيقي من قاعدة البيانات بوزن (${cand.strategicMeta.strategic_score} نقطة) جاهز للربط المباشر بشجرة آدم.`,
      },
      extractedNodes: diag.cleanExtractedNodes,
    };
  };

  // =========================================================================
  // PILLAR 3 STATE: RESEARCHER PRODUCTIVITY & KPI TELEMETRY
  // =========================================================================
  const [kpiTelemetry, setKpiTelemetry] = useState<ResearcherKpiTelemetry>(() =>
    loadResearcherKpiTelemetry()
  );
  const [activeTicketElapsedSeconds, setActiveTicketElapsedSeconds] =
    useState<number>(0);
  const [isDiagnosticDrawerOpen, setIsDiagnosticDrawerOpen] =
    useState<boolean>(false);
  const [isGeneratingP3Batch, setIsGeneratingP3Batch] =
    useState<boolean>(false);

  const recordKpiTicketCompletion = (
    ticket: ResearcherStudioTicket,
    verifiedSourcesCount: number
  ) => {
    const durationSec = Math.max(18, activeTicketElapsedSeconds || 45);
    const priorityKey: 'P1' | 'P2' | 'P3' =
      ticket.priorityTier === 'P1_CLIENT_UNMATCHED' || ticket.queue === 'P1'
        ? 'P1'
        : ticket.priorityTier === 'P3_PROACTIVE_ALPHA_ENRICHMENT' ||
          ticket.queue === 'P3'
        ? 'P3'
        : 'P2';
    const baseXp =
      priorityKey === 'P1' ? 150 : priorityKey === 'P2' ? 110 : 85;
    const speedBonusXp = durationSec <= 120 ? 20 : 10;
    const sourcesXp = verifiedSourcesCount * 15;
    const xpEarned = baseXp + speedBonusXp + sourcesXp;

    setKpiTelemetry((prev) => {
      const nextTimes = [...prev.handlingTimesSeconds.slice(-19), durationSec];
      const nextAvg = Math.round(
        nextTimes.reduce((a, b) => a + b, 0) / nextTimes.length
      );
      const nextState: ResearcherKpiTelemetry = {
        ...prev,
        completedTodayP1:
          prev.completedTodayP1 + (priorityKey === 'P1' ? 1 : 0),
        completedTodayP2:
          prev.completedTodayP2 + (priorityKey === 'P2' ? 1 : 0),
        completedTodayP3:
          prev.completedTodayP3 + (priorityKey === 'P3' ? 1 : 0),
        totalAlphaNodesBridged: prev.totalAlphaNodesBridged + 1,
        totalXpScore: prev.totalXpScore + xpEarned,
        handlingTimesSeconds: nextTimes,
        avgHandlingTimeSeconds: nextAvg,
        recentCompletedLog: [
          {
            ticketId: ticket.id,
            familyName: ticket.familyName,
            priority: priorityKey,
            durationSec,
            xpEarned,
            sourcesVerified: verifiedSourcesCount,
            completedAt: 'الآن',
            researcherName: 'كريم طاحون · المايسترو',
          },
          ...prev.recentCompletedLog.slice(0, 14),
        ],
      };
      return saveResearcherKpiTelemetry(nextState);
    });
    setActiveTicketElapsedSeconds(0);
  };

  // Initialize tickets strictly from real Firebase Firestore `research_tickets` (Zero Fake/Auto-Injected Tickets)
  const [tickets, setTickets] = useState<ResearcherStudioTicket[]>([]);
  const [isRefreshingTickets, setIsRefreshingTickets] = useState(false);
  const [staffReplyDraftByTicket, setStaffReplyDraftByTicket] = useState<
    Record<string, string>
  >({});
  const [sendingStaffReplyTicketId, setSendingStaffReplyTicketId] = useState<
    string | null
  >(null);
  const [updatingStageTicketId, setUpdatingStageTicketId] = useState<
    string | null
  >(null);
  const [previewCustomerAttachment, setPreviewCustomerAttachment] =
    useState<ResearchTicketAttachmentRef | null>(null);

  const synthesizeDocsFromOrders = (
    existingDocs: ResearchTicketData[],
    ordersSource?: CustomerOrderRecord[]
  ): ResearchTicketData[] => {
    const merged: ResearchTicketData[] = [...(existingDocs || [])];
    if (!ordersSource || ordersSource.length === 0) return merged;

    const existingUserIds = new Set<string>();
    const existingEmails = new Set<string>();
    const existingKeys = new Set<string>();

    for (const d of merged) {
      if (d?.userId) existingUserIds.add(String(d.userId).trim());
      if (d?.userEmail) existingEmails.add(String(d.userEmail).trim().toLowerCase());
      if (d?.id) existingKeys.add(String(d.id).trim().toLowerCase());
      if (d?.ticketNumber) {
        existingKeys.add(String(d.ticketNumber).trim().replace(/^#/, '').toLowerCase());
      }
    }

    for (const ord of ordersSource) {
      if (!ord || ord.id === 'ord_seed_almuqit_01') continue;
      const uid = String(ord.userId || ord.id || '').trim();
      const emailKey = String(ord.email || '').trim().toLowerCase();
      if (!uid) continue;
      if (
        existingUserIds.has(uid) ||
        (emailKey && existingEmails.has(emailKey))
      ) {
        continue;
      }

      const cleanFam = String(ord.familyName || ord.fullName || '')
        .replace(/^عائلة\s+/, '')
        .trim();
      if (!cleanFam) continue;

      const safeUserSlug = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 28);
      let famHashNum = 5381;
      for (let i = 0; i < cleanFam.length; i += 1) {
        famHashNum = ((famHashNum << 5) + famHashNum + cleanFam.charCodeAt(i)) >>> 0;
      }
      const famAsciiHash = famHashNum.toString(36);
      const docId = `tkt_${safeUserSlug}_${famAsciiHash}`
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 80);

      const ordTicketCode =
        ord.ticketId && ord.ticketId !== '—' ? ord.ticketId.trim() : '';
      const normOrdCode = ordTicketCode.replace(/^#/, '').toLowerCase();
      if (
        existingKeys.has(docId.toLowerCase()) ||
        (normOrdCode && existingKeys.has(normOrdCode))
      ) {
        continue;
      }

      const isAlphaOnly = ord.matchStatus === 'staged_3_nodes';
      const isNeedsReview =
        ord.matchStatus === 'open_research_ticket' ||
        String(ord.ticketType || '').includes('P1') ||
        ord.matchStatus !== 'auto_adam_full';

      const ticketCategory: ResearchTicketData['ticketCategory'] = isAlphaOnly
        ? 'ALPHA_TO_ADAM_LINK'
        : isNeedsReview
        ? 'P1_CUSTOMER_SEARCH'
        : 'ADAM_NODE_ENRICHMENT';

      const ticketNumber =
        ordTicketCode ||
        (ticketCategory === 'P1_CUSTOMER_SEARCH'
          ? `JTH-P1-${famAsciiHash.toUpperCase()}`
          : ticketCategory === 'ALPHA_TO_ADAM_LINK'
          ? `ALP-ADAM-${famAsciiHash.toUpperCase()}`
          : `JTH-VER-${famAsciiHash.toUpperCase()}`);

      const synthDoc: ResearchTicketData = {
        id: docId,
        ticketNumber,
        userId: uid,
        userFullName: (ord.fullName || cleanFam).trim(),
        userEmail: ord.email || '',
        userPhone: ord.phone || '',
        familyName: cleanFam,
        targetAncestor: cleanFam,
        tribeName: '',
        familyBranch: '',
        originCountry: (ord.originCountry || 'السعودية').trim(),
        originRegion: (ord.originRegion || '').trim(),
        verificationChoiceLabel:
          ord.nodesCountLabel || 'تذكرة تحقيق نسب مشترك متزامنة من سجل الطلبات',
        additionalNotes: `تذكرة تحقيق نسب مشترك (${cleanFam}) — متزامنة تلقائياً من سجل طلبات المشتركين.`,
        ticketCategory,
        adamNodeId: '',
        status: 'OPEN',
        lifecycleStage: 'OPEN',
        attachments: [],
        messages: [],
        assignedResearcherName: ord.assignedResearcher || 'فريق التحقيق النَّسبي',
        verifiedSources: '',
        studioPayloadJson: JSON.stringify({
          familyName: cleanFam,
          clientName: (ord.fullName || cleanFam).trim(),
          originCountry: (ord.originCountry || 'السعودية').trim(),
          originRegion: (ord.originRegion || '').trim(),
          matched: ord.matchStatus === 'auto_adam_full',
          isAlphaOnlyBeforeMerge: isAlphaOnly,
        }),
        clientNotified: false,
        openedAt: ord.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      existingUserIds.add(uid);
      if (emailKey) existingEmails.add(emailKey);
      existingKeys.add(docId.toLowerCase());
      existingKeys.add(ticketNumber.replace(/^#/, '').toLowerCase());
      merged.push(synthDoc);
    }

    return merged;
  };

  const hydrateDocsIntoStudioTickets = (
    rawDocs: ResearchTicketData[],
    fallbackOrders?: CustomerOrderRecord[]
  ): ResearcherStudioTicket[] => {
    const combinedDocs = synthesizeDocsFromOrders(rawDocs, fallbackOrders);
    const hydratedList: ResearcherStudioTicket[] = [];

    for (const docItem of (combinedDocs || []) as any[]) {
      try {
        if (!docItem) continue;
        let parsedPayload: Record<string, any> = {};
        if (
          typeof docItem.studioPayloadJson === 'string' &&
          docItem.studioPayloadJson.trim()
        ) {
          try {
            parsedPayload = JSON.parse(docItem.studioPayloadJson);
          } catch {
            parsedPayload = {};
          }
        }

        const fam = String(
          docItem.familyName ||
            parsedPayload.familyName ||
            docItem.targetAncestor ||
            docItem.userFullName ||
            parsedPayload.clientName ||
            docItem.userName ||
            docItem.title ||
            ''
        )
          .replace(/^عائلة\s+/, '')
          .trim();
        if (!fam || fam.startsWith('عشيرة ألفا')) continue;

        const resolvedTribe = String(
          docItem.tribeName ||
            parsedPayload.rootTribeName ||
            docItem.motherTribeName ||
            ''
        ).trim();
        const resolvedBranch = String(
          docItem.familyBranch ||
            parsedPayload.rootBranchName ||
            docItem.subRootName ||
            ''
        ).trim();
        const resolvedCountry = String(
          docItem.originCountry || parsedPayload.originCountry || ''
        ).trim();
        const resolvedRegion = String(
          docItem.originRegion || parsedPayload.originRegion || ''
        ).trim();

        const deterministic = resolveDeterministicLineage({
          firstName:
            docItem.userFullName ||
            parsedPayload.clientName ||
            docItem.userName ||
            'مشترك',
          fatherName: '—',
          grandfatherName: '—',
          familyName: fam,
          originCountry: resolvedCountry,
          originRegion: resolvedRegion,
          tribeName: resolvedTribe,
          branchName: resolvedBranch,
        });

        const resolvedEvidence: CorroboratingAlphaEvidence[] =
          Array.isArray(
            parsedPayload.corroborating_alpha_evidence_for_researcher
          ) &&
          parsedPayload.corroborating_alpha_evidence_for_researcher.length > 0
            ? parsedPayload.corroborating_alpha_evidence_for_researcher
            : Array.isArray(docItem.corroboratingEvidence) &&
              docItem.corroboratingEvidence.length > 0
            ? docItem.corroboratingEvidence
            : deterministic.corroborating_alpha_evidence_for_researcher || [];

        const resolvedSources: string[] =
          Array.isArray(parsedPayload.verified_sources) &&
          parsedPayload.verified_sources.length > 0
            ? parsedPayload.verified_sources
            : typeof docItem.verifiedSources === 'string' &&
              docItem.verifiedSources.trim()
            ? docItem.verifiedSources
                .split('|')
                .map((s: string) => s.trim())
                .filter(Boolean)
            : deterministic.verified_sources || [];

        const normalizedDocTrack = normalizeTicketTrack(docItem);

        const resolvedMatched =
          typeof parsedPayload.matched === 'boolean'
            ? parsedPayload.matched
            : normalizedDocTrack !== 'P1'
            ? true
            : deterministic.matched;

        const mergedResultForTicket: LineageSearchResult = {
          ...deterministic,
          matched: resolvedMatched,
          familyName: fam,
          originCountry: resolvedCountry || deterministic.originCountry,
          originRegion: resolvedRegion || deterministic.originRegion,
          rootBranchName: resolvedBranch || deterministic.rootBranchName,
          rootTribeName: resolvedTribe || deterministic.rootTribeName,
          isAlphaOnlyBeforeMerge:
            typeof parsedPayload.isAlphaOnlyBeforeMerge === 'boolean'
              ? parsedPayload.isAlphaOnlyBeforeMerge
              : deterministic.isAlphaOnlyBeforeMerge,
          isAlphaMergedIntoAdam:
            typeof parsedPayload.isAlphaMergedIntoAdam === 'boolean'
              ? parsedPayload.isAlphaMergedIntoAdam
              : deterministic.isAlphaMergedIntoAdam,
          adamNodeId:
            docItem.adamNodeId ||
            parsedPayload.adamNodeId ||
            deterministic.adamNodeId,
          verified_sources: resolvedSources,
          secondarySources: resolvedSources,
          corroborating_alpha_evidence_for_researcher: resolvedEvidence,
          adamSpineNodes:
            Array.isArray(parsedPayload.adamSpineNodes) &&
            parsedPayload.adamSpineNodes.length > 0
              ? parsedPayload.adamSpineNodes
              : deterministic.adamSpineNodes,
          full_stitched_lineage_for_researcher:
            Array.isArray(
              parsedPayload.full_stitched_lineage_for_researcher
            ) &&
            parsedPayload.full_stitched_lineage_for_researcher.length > 0
              ? parsedPayload.full_stitched_lineage_for_researcher
              : deterministic.full_stitched_lineage_for_researcher,
        };

        const clientDisplayLabel =
          docItem.userFullName ||
          parsedPayload.clientName ||
          docItem.userName ||
          `مشترك (${fam})`;

        const built = buildTicketFromLineageResult(
          mergedResultForTicket,
          clientDisplayLabel,
          docItem.ticketNumber ||
            `#FS-${String(docItem.id || '').slice(0, 6)}`,
          docItem.id,
          docItem.userId
        );

        built.alphaId =
          docItem.alphaId ||
          parsedPayload.alphaId ||
          resolvedEvidence[0]?.alpha_id;
        built.assignedResearcherId =
          docItem.assignedResearcherId ||
          parsedPayload.assignedResearcherId ||
          '';
        built.assignedResearcherName =
          docItem.assignedResearcherName ||
          parsedPayload.assignedResearcherName ||
          '';

        if (Array.isArray(parsedPayload.candidate_tracks)) {
          built.candidateTracks =
            parsedPayload.candidate_tracks as CandidateTrackSnapshot[];
        }
        if (
          typeof parsedPayload.search_location === 'string' &&
          parsedPayload.search_location.trim()
        ) {
          built.searchLocation = parsedPayload.search_location.trim();
          built.locationLabel = parsedPayload.search_location.trim();
        }

        // Apply decoupled normalized track (supports BOTH legacy codes & Arabic display labels)
        built.priorityTier = mapNormalizedTrackToPriorityTier(normalizedDocTrack);
        if (normalizedDocTrack === 'P3') {
          built.ticketCategory = 'P3_PROACTIVE_MINING';
          built.queue = 'P3';
          built.title = `وصل وإثراء (${fam} ← ${built.subRootName} ← ${built.motherTribeName}) بشجرة آدم`;
          if (parsedPayload.p3StrategicMeta) {
            built.p3StrategicMeta = parsedPayload.p3StrategicMeta;
          }
        } else if (normalizedDocTrack === 'P2_ADMIN') {
          built.ticketCategory = 'ASSIGNED_RESEARCH';
          built.queue = 'P2';
          if (
            typeof parsedPayload.neutralDirectiveTitle === 'string' &&
            parsedPayload.neutralDirectiveTitle.trim()
          ) {
            built.title = parsedPayload.neutralDirectiveTitle.trim();
          } else if (built.candidateTracks && built.candidateTracks.length > 0) {
            const scopePart = built.searchLocation
              ? ` — النطاق: ${built.searchLocation}`
              : '';
            built.title = `استقصاء وتحقيق نسبي: (${fam}${scopePart}) [${built.candidateTracks.length} مسارات محتملة]`;
          } else {
            built.title = `استقصاء وتحقيق نسبي: (${fam}${
              built.searchLocation ? ` — النطاق: ${built.searchLocation}` : ''
            })`;
          }
          if (built.candidateTracks && built.candidateTracks.length > 1) {
            built.subRootName = '';
            built.motherTribeName = '';
            built.fullStitchedLineage = [];
          }
        } else if (normalizedDocTrack === 'P4') {
          built.ticketCategory = 'P3_PROACTIVE_MINING';
          built.queue = 'P3';
        } else if (normalizedDocTrack === 'P1') {
          built.ticketCategory = 'P1_CUSTOMER_SEARCH';
          built.queue = 'P1';
        } else {
          built.ticketCategory =
            docItem.ticketCategory === 'ADAM_NODE_ENRICHMENT'
              ? 'ADAM_NODE_ENRICHMENT'
              : 'ALPHA_TO_ADAM_LINK';
          built.queue = 'P2';
        }

        if (docItem.additionalNotes && !built.researcherNotes) {
          built.researcherNotes = docItem.additionalNotes;
        }

        built.firestoreDocId = docItem.id || built.firestoreDocId;
        built.userId = docItem.userId || built.userId;
        built.clientEmail = docItem.userEmail || built.clientEmail;
        built.clientPhone = docItem.userPhone || built.clientPhone;
        built.lifecycleStage = resolveTicketLifecycleStage(docItem);
        built.priorityTag = docItem.priorityTag || undefined;
        built.messages = Array.isArray(docItem.messages)
          ? docItem.messages
          : [];
        built.attachments = Array.isArray(docItem.attachments)
          ? docItem.attachments
          : [];
        built.resolutionPayload = docItem.resolutionPayload || undefined;
        if (parsedPayload.silentInternalDossier) {
          built.silentInternalDossier =
            parsedPayload.silentInternalDossier as SilentInternalResearchTicketDossier;
        }

        const upperStatus = String(docItem.status || '').toUpperCase();
        if (
          docItem.status === 'resolved' ||
          docItem.status === 'completed' ||
          docItem.status === 'CLOSED_AND_ENRICHED' ||
          upperStatus === 'RESOLVED' ||
          upperStatus === 'CLOSED'
        ) {
          built.status = 'CLOSED_AND_ENRICHED';
        } else if (
          docItem.status === 'investigating' ||
          upperStatus === 'IN_REVIEW' ||
          upperStatus === 'NEEDS_INFO'
        ) {
          built.status = 'investigating';
        } else if (docItem.status === 'exported_adam_prime') {
          built.status = 'exported_adam_prime';
        }

        hydratedList.push(built);
      } catch (singleDocErr) {
        console.warn('[ResearcherStudio] Skipped malformed ticket doc:', singleDocErr);
      }
    }

    // Strictly deduplicate hydrated tickets by normalized id so React never encounters duplicate keys
    const uniqueHydratedList: ResearcherStudioTicket[] = [];
    const seenHydratedIds = new Set<string>();
    const seenFirestoreDocIds = new Set<string>();
    for (const item of hydratedList) {
      const normKey = String(item.id || '')
        .trim()
        .replace(/^#/, '')
        .toLowerCase();
      const normDocId = String(
        item.firestoreDocId || normalizeResearchTicketDocId(item.id)
      )
        .trim()
        .toLowerCase();
      if (
        !normKey ||
        seenHydratedIds.has(normKey) ||
        (normDocId && seenFirestoreDocIds.has(normDocId))
      ) {
        continue;
      }
      seenHydratedIds.add(normKey);
      if (normDocId) seenFirestoreDocIds.add(normDocId);
      uniqueHydratedList.push(item);
    }

    return uniqueHydratedList;
  };

  const latestLiveDocsRef = useRef<ResearchTicketData[]>(
    initialResearchTickets || []
  );
  const latestLiveOrdersRef = useRef<CustomerOrderRecord[]>(
    customerOrders || []
  );

  // Zero-Stale Live Sync: Always replace full ticket list unconditionally so deleted Firestore docs vanish immediately.
  const replaceHydratedTicketsState = useCallback(
    (uniqueHydratedList: ResearcherStudioTicket[]) => {
      setTickets(uniqueHydratedList);
    },
    []
  );

  const loadRealTicketsFromDatabase = async (showSpinner = false) => {
    if (showSpinner) setIsRefreshingTickets(true);
    try {
      const [firestoreDocs, fetchedOrders] = await Promise.all([
        fetchAllResearchTicketsForStaff(),
        fetchAllCustomerOrdersFromFirebase().catch(
          () => [] as CustomerOrderRecord[]
        ),
      ]);

      latestLiveDocsRef.current = firestoreDocs;
      latestLiveOrdersRef.current = fetchedOrders;
      onResearchTicketsSynced?.(firestoreDocs);

      const uniqueHydratedList = hydrateDocsIntoStudioTickets(
        firestoreDocs,
        fetchedOrders
      );
      replaceHydratedTicketsState(uniqueHydratedList);

      if (showSpinner) {
        const lakeRes = await fetchLake4Stats();
        if (lakeRes.ok) {
          setLake4ProactiveReadyCount(
            lakeRes.stats.ready_proactive_tickets ||
              lakeRes.stats.multi_source_corroborated_clusters ||
              lakeRes.stats.total_clustered_families ||
              0
          );
        }
      }
    } catch (err) {
      console.error('[ResearcherStudio] Firestore ticket sync error:', err);
    } finally {
      if (showSpinner) setIsRefreshingTickets(false);
    }
  };

  // Immediate instant hydration & live deletion propagation from AdminStaffPortal props
  useEffect(() => {
    if (initialResearchTickets !== undefined) {
      latestLiveDocsRef.current = initialResearchTickets;
    }
    if (customerOrders !== undefined) {
      latestLiveOrdersRef.current = customerOrders;
    }
    if (initialResearchTickets !== undefined || customerOrders !== undefined) {
      const hydratedFromProps = hydrateDocsIntoStudioTickets(
        latestLiveDocsRef.current,
        latestLiveOrdersRef.current
      );
      replaceHydratedTicketsState(hydratedFromProps);
    }
  }, [initialResearchTickets, customerOrders, replaceHydratedTicketsState]);

  // Direct parallel Firestore onSnapshot listener inside ResearcherStudio (zero-stale, immediate deletion sync)
  useEffect(() => {
    let disposed = false;
    let unsubLive: (() => void) | null = null;

    const attachDirectLiveSync = () => {
      if (disposed) return;
      if (unsubLive) {
        unsubLive();
        unsubLive = null;
      }
      unsubLive = subscribeStaffPortalCoreCollections({
        onResearchTicketsChange: (liveDocs) => {
          if (disposed) return;
          latestLiveDocsRef.current = liveDocs;
          onResearchTicketsSynced?.(liveDocs);
          const hydrated = hydrateDocsIntoStudioTickets(
            liveDocs,
            latestLiveOrdersRef.current
          );
          replaceHydratedTicketsState(hydrated);
        },
        onOrdersChange: (liveOrders) => {
          if (disposed) return;
          latestLiveOrdersRef.current = liveOrders;
          const hydrated = hydrateDocsIntoStudioTickets(
            latestLiveDocsRef.current,
            liveOrders
          );
          replaceHydratedTicketsState(hydrated);
        },
      });
    };

    attachDirectLiveSync();

    const onAuthSettled = (user: unknown) => {
      if (disposed || !user) return;
      attachDirectLiveSync();
      void loadRealTicketsFromDatabase(false);
    };
    const unsubStaff = onAuthStateChanged(staffAuth, onAuthSettled);
    const unsubPrimary = onAuthStateChanged(auth, onAuthSettled);
    const unsubMirror = onAuthStateChanged(mirrorAuth, onAuthSettled);

    return () => {
      disposed = true;
      if (unsubLive) unsubLive();
      unsubStaff();
      unsubPrimary();
      unsubMirror();
    };
  }, [replaceHydratedTicketsState]);

  // Unconditional mount hydration + re-sync on staff session / section / subtab / client changes
  useEffect(() => {
    void loadRealTicketsFromDatabase(false);
  }, [
    currentClientResult,
    activePortalSection,
    activeSubTab,
    activeStaffMember?.id,
  ]);

  // =========================================================================
  // PILLAR 2: 5 CLEAR NON-OVERLAPPING OBSERVATORY TRACKS
  // (P1 Client Deep -> P2 Client Confirmed -> P2 Manager Directive -> P3 Alpha/Lake3 -> P4 Lake 4 Mine)
  // =========================================================================
  const [inboxCategoryFilter, setInboxCategoryFilter] = useState<
    | 'ALL_PRIORITY_SORTED'
    | 'CUSTOMER_MESSAGES'
    | 'P1_CLIENT_UNMATCHED'
    | 'ASSIGNED_RESEARCH'
    | 'P2_CLIENT_ADAM_BRIDGE'
    | 'P3_PROACTIVE_ALPHA_ENRICHMENT'
    | 'P4_LAKE4_MULTI_SOURCE_HARVEST'
    | 'ALPHA_ADAM_ENRICHMENT'
    | 'DIRECT_CUSTOMER_TICKETS'
  >('ALL_PRIORITY_SORTED');

  // Live Data Lake 4 P4 proactive count for the 5th Observatory track tab
  const [lake4ProactiveReadyCount, setLake4ProactiveReadyCount] =
    useState<number>(0);

  // Explicit candidate track selection inside multi-track Manager Directive tickets
  // Default `null` = neutral comparison (zero single-path hijacking in Compass hints!)
  const [selectedCandidateTrackIdByTicket, setSelectedCandidateTrackIdByTicket] =
    useState<Record<string, string | null>>({});

  useEffect(() => {
    let active = true;
    const syncLake4Count = async () => {
      const res = await fetchLake4Stats();
      if (active && res.ok) {
        setLake4ProactiveReadyCount(
          res.stats.ready_proactive_tickets ||
            res.stats.multi_source_corroborated_clusters ||
            res.stats.total_clustered_families ||
            0
        );
      }
    };
    void syncLake4Count();
    const onSync = () => {
      void syncLake4Count();
    };
    window.addEventListener(LAKE4_HARVEST_SYNC_EVENT, onSync);
    return () => {
      active = false;
      window.removeEventListener(LAKE4_HARVEST_SYNC_EVENT, onSync);
    };
  }, []);

  const hasCustomerCorrespondence = (t: ResearcherStudioTicket): boolean =>
    Boolean(
      (t.messages && t.messages.length > 0) ||
        (t.attachments && t.attachments.length > 0) ||
        t.lifecycleStage === 'NEEDS_INFO'
    );

  const hasPendingCustomerReply = (t: ResearcherStudioTicket): boolean => {
    const msgs = t.messages || [];
    if (msgs.length === 0) return false;
    const lastMsg = msgs[msgs.length - 1];
    return lastMsg?.senderRole === 'customer';
  };

  const resolveTicketPriorityTier = (
    t: ResearcherStudioTicket
  ): TicketPriorityTier => {
    const normalized = normalizeTicketTrack(t);
    if (
      normalized === 'P2_CLIENT' &&
      Boolean(t.userId) &&
      t.userId !== 'system_proactive_miner' &&
      hasCustomerCorrespondence(t) &&
      t.ticketCategory !== 'ADAM_NODE_ENRICHMENT'
    ) {
      return 'P1_CLIENT_UNMATCHED';
    }
    return mapNormalizedTrackToPriorityTier(normalized);
  };

  const priorityRankScore = (t: ResearcherStudioTicket): number => {
    if (isTicketClosedStatus(t.status)) return 99;
    // Surface tickets with a fresh customer reply first!
    if (hasPendingCustomerReply(t)) return 0;
    const tier = resolveTicketPriorityTier(t);
    if (tier === 'P1_CLIENT_UNMATCHED') return 1;
    if (tier === 'P2_CLIENT_ADAM_BRIDGE') return 2;
    if (tier === 'ASSIGNED_RESEARCH') return 3;
    if (tier === 'P3_PROACTIVE_ALPHA_ENRICHMENT') return 4;
    return 5;
  };

  const activeResearchManagers = useMemo(() => {
    const pool = staffList && staffList.length > 0 ? staffList : researchManagersList;
    return getActiveResearchManagers(pool);
  }, [staffList, researchManagersList]);

  const resolveTicketEffectiveJurisdiction = useCallback(
    (t: ResearcherStudioTicket) => {
      const liveState =
        getTrackedWorkflowRecord(ticketStateMap, t.id) ||
        getTrackedWorkflowRecord(ticketStateMap, t.firestoreDocId);

      const isGenericName = (name?: string) => {
        const clean = (name || '').trim();
        return (
          !clean ||
          clean === 'فريق التحقيق النَّسبي' ||
          clean === 'فريق التحقيق النسبي' ||
          clean === 'مدير البحوث' ||
          clean === 'مدير البحوث والأنساب' ||
          clean === 'باحث مختص' ||
          clean === 'باحث أنساب' ||
          clean === 'باحث جذوري'
        );
      };

      const geoHint =
        t.inferredCountries?.[0] || t.searchLocation || t.locationLabel || '';
      const mmHint = inferMmCodeFromLineageContext(
        `${t.familyName || ''} ${t.subRootName || ''} ${t.motherTribeName || ''} ${
          t.title || ''
        }`
      );

      let assignedId = liveState?.assignedResearcherId || '';
      let assignedName = liveState?.assignedResearcherName || '';

      if (!assignedId && t.assignedResearcherId) {
        const matchedReal = activeResearchManagers.find(
          (m) => m.id === t.assignedResearcherId
        );
        if (matchedReal) {
          assignedId = matchedReal.id;
          assignedName = matchedReal.name;
        } else if (!isGenericName(t.assignedResearcherName)) {
          assignedId = t.assignedResearcherId;
          assignedName = t.assignedResearcherName || '';
        }
      }

      if (!assignedId && !isGenericName(t.assignedResearcherName)) {
        const matchedByName = activeResearchManagers.find(
          (m) => m.name.trim() === (t.assignedResearcherName || '').trim()
        );
        if (matchedByName) {
          assignedId = matchedByName.id;
          assignedName = matchedByName.name;
        }
      }

      if (!assignedId && activeResearchManagers.length > 0) {
        const routed = evaluateJurisdictionRoutingLocal(activeResearchManagers, {
          geoCountry: geoHint,
          mmCode: mmHint,
          contextText: `${t.familyName || ''} ${t.motherTribeName || ''} ${
            t.locationLabel || ''
          }`,
        });
        if (routed.recommendedMember) {
          assignedId = routed.recommendedMember.id;
          assignedName = routed.recommendedMember.name;
        }
      }

      const workflowState: TicketWorkflowStateCode =
        liveState?.workflowState ||
        (isTicketClosedStatus(t.status)
          ? 'SOVEREIGN_APPROVED'
          : t.lifecycleStage === 'IN_REVIEW' || t.lifecycleStage === 'NEEDS_INFO'
          ? 'IN_PROGRESS'
          : 'ASSIGNED_PENDING');

      return {
        assignedId,
        assignedName:
          assignedName ||
          (!isGenericName(t.assignedResearcherName)
            ? t.assignedResearcherName || ''
            : activeResearchManagers[0]?.name || 'مدير البحوث'),
        workflowState,
        geoHint,
        mmHint,
        liveState,
      };
    },
    [ticketStateMap, activeResearchManagers]
  );

  const activeVisibleTickets = useMemo(() => {
    const isAssignedToActiveStaff = (t: ResearcherStudioTicket): number => {
      if (!activeStaffMember) return 0;
      const meta = resolveTicketEffectiveJurisdiction(t);
      if (
        (meta.assignedId && meta.assignedId === activeStaffMember.id) ||
        (meta.assignedName &&
          meta.assignedName.trim() === activeStaffMember.name.trim()) ||
        (t.assignedResearcherId &&
          t.assignedResearcherId === activeStaffMember.id) ||
        (t.assignedResearcherName &&
          t.assignedResearcherName.trim() === activeStaffMember.name.trim())
      ) {
        return 1;
      }
      return 0;
    };

    const isGenericRoleAssignee = (name?: string) => {
      const clean = (name || '').trim();
      return (
        !clean ||
        clean === 'فريق التحقيق النَّسبي' ||
        clean === 'فريق التحقيق النسبي' ||
        clean === 'مدير البحوث' ||
        clean === 'مدير البحوث والأنساب' ||
        clean === 'باحث مختص' ||
        clean === 'باحث أنساب' ||
        clean === 'باحث جذوري'
      );
    };

    // Strict Workspace Isolation: Research Managers & Specialist Researchers see their assigned tickets
    // (plus unassigned/legacy-generic tickets for Research Managers so role-title normalization never drops tickets)
    let roleScoped = !isExecutiveUser
      ? tickets.filter((t) => {
          if (isAssignedToActiveStaff(t) === 1) return true;
          if (normalizedStaffRole === 'مدير البحوث') {
            const meta = resolveTicketEffectiveJurisdiction(t);
            const hasExplicitOtherManager =
              Boolean(meta.assignedId) &&
              meta.assignedId !== activeStaffMember?.id &&
              !isGenericRoleAssignee(meta.assignedName);
            return !hasExplicitOtherManager;
          }
          return false;
        })
      : tickets;

    if (isExecutiveUser && executiveResearcherFilter !== 'ALL') {
      const targetMgr = activeResearchManagers.find(
        (m) => m.id === executiveResearcherFilter
      );
      roleScoped = roleScoped.filter((t) => {
        const meta = resolveTicketEffectiveJurisdiction(t);
        return (
          meta.assignedId === executiveResearcherFilter ||
          (targetMgr ? meta.assignedName.trim() === targetMgr.name.trim() : false)
        );
      });
    }

    const openOnly = roleScoped.filter((t) => !isTicketClosedStatus(t.status));
    const effectiveList = openOnly.length > 0 ? openOnly : roleScoped;

    return [...effectiveList].sort((a, b) => {
      const rankDiff = priorityRankScore(a) - priorityRankScore(b);
      if (rankDiff !== 0) return rankDiff;
      const assigneeDiff =
        isAssignedToActiveStaff(b) - isAssignedToActiveStaff(a);
      if (assigneeDiff !== 0) return assigneeDiff;
      return (
        (b.p3StrategicMeta?.strategic_score || 0) -
        (a.p3StrategicMeta?.strategic_score || 0)
      );
    });
  }, [
    tickets,
    isExecutiveUser,
    activeStaffMember,
    executiveResearcherFilter,
    activeResearchManagers,
    resolveTicketEffectiveJurisdiction,
  ]);

  const filteredInboxTickets = useMemo(() => {
    if (inboxCategoryFilter === 'ALL_PRIORITY_SORTED') {
      // Never exclude any non-closed ticket regardless of legacy track/status format
      return activeVisibleTickets;
    }
    if (inboxCategoryFilter === 'CUSTOMER_MESSAGES') {
      return activeVisibleTickets.filter((t) => hasCustomerCorrespondence(t));
    }
    if (
      inboxCategoryFilter === 'P1_CLIENT_UNMATCHED' ||
      inboxCategoryFilter === 'DIRECT_CUSTOMER_TICKETS'
    ) {
      return activeVisibleTickets.filter(
        (t) => resolveTicketPriorityTier(t) === 'P1_CLIENT_UNMATCHED'
      );
    }
    if (inboxCategoryFilter === 'ASSIGNED_RESEARCH') {
      return activeVisibleTickets.filter(
        (t) => resolveTicketPriorityTier(t) === 'ASSIGNED_RESEARCH'
      );
    }
    if (inboxCategoryFilter === 'P2_CLIENT_ADAM_BRIDGE') {
      return activeVisibleTickets.filter(
        (t) => resolveTicketPriorityTier(t) === 'P2_CLIENT_ADAM_BRIDGE'
      );
    }
    if (inboxCategoryFilter === 'P3_PROACTIVE_ALPHA_ENRICHMENT') {
      return activeVisibleTickets.filter(
        (t) => resolveTicketPriorityTier(t) === 'P3_PROACTIVE_ALPHA_ENRICHMENT'
      );
    }
    if (inboxCategoryFilter === 'P4_LAKE4_MULTI_SOURCE_HARVEST') {
      return activeVisibleTickets.filter(
        (t) => resolveTicketPriorityTier(t) === 'P4_LAKE4_MULTI_SOURCE_HARVEST'
      );
    }
    return activeVisibleTickets;
  }, [activeVisibleTickets, inboxCategoryFilter]);

  const [selectedTicketId, setSelectedTicketId] = useState<string>('');

  useEffect(() => {
    if (!initialFocusTicketId || tickets.length === 0) return;
    const normTarget = initialFocusTicketId.replace(/^#/, '').trim().toLowerCase();
    const matched = tickets.find(
      (t) =>
        t.id.replace(/^#/, '').trim().toLowerCase() === normTarget ||
        (t.firestoreDocId || '').trim().toLowerCase() === normTarget
    );
    if (matched) {
      setActiveSubTab('ticket_inbox');
      setInboxCategoryFilter('ALL_PRIORITY_SORTED');
      setSelectedTicketId(matched.id);
      onClearInitialFocusTicketId?.();
    }
  }, [initialFocusTicketId, tickets, onClearInitialFocusTicketId]);

  useEffect(() => {
    if (
      filteredInboxTickets.length > 0 &&
      !filteredInboxTickets.some((t) => t.id === selectedTicketId)
    ) {
      setSelectedTicketId(filteredInboxTickets[0].id);
    }
  }, [filteredInboxTickets, selectedTicketId]);

  const selectedTicket = useMemo(
    () =>
      tickets.find((t) => t.id === selectedTicketId) ||
      filteredInboxTickets[0] ||
      tickets[0],
    [tickets, selectedTicketId, filteredInboxTickets]
  );

  // Active Ticket Timer: ticks every second while viewing an open ticket in `ticket_inbox`
  useEffect(() => {
    setActiveTicketElapsedSeconds(0);
  }, [selectedTicket?.id]);

  useEffect(() => {
    if (activeSubTab !== 'ticket_inbox' || !selectedTicket) return;
    if (
      selectedTicket.status === 'CLOSED_AND_ENRICHED' ||
      selectedTicket.status === 'merged_closed'
    ) {
      return;
    }
    const timer = setInterval(() => {
      setActiveTicketElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeSubTab, selectedTicket?.id, selectedTicket?.status]);

  const handleAutoRefillNextP3Tickets = async (count = 3) => {
    setIsGeneratingP3Batch(true);
    try {
      const excludedSet = new Set<string>(
        tickets
          .flatMap((t) => [
            t.familyName,
            t.id,
            t.id.replace(/^#/, ''),
            t.alphaId || '',
            ...(t.corroboratingEvidence || []).map((e) => e.alpha_id || ''),
          ])
          .filter(Boolean)
      );

      const newCands = await fetchOrGenerateP3ProactiveTickets(
        count,
        excludedSet
      );

      if (newCands.length === 0) {
        showToast(
          '⚠️ لا توجد دفعة إضافية جديدة غير معالجة حالياً في قاعدة البيانات.'
        );
        return;
      }

      // Enrich each candidate from the 3-Lake engine and persist directly to Firebase Firestore `research_tickets`
      const persistedTickets: ResearcherStudioTicket[] = [];
      for (const cand of newCands) {
        let enrichedCand = cand;
        try {
          const liveSearchRes = await searchJuthoriLineage({
            accountType: AccountLegalType.Individual,
            firstName: 'باحث',
            fatherName: '—',
            grandfatherName: '—',
            familyName: cand.familyName,
            originCountry: cand.inferredCountries[0] || '',
            originRegion: cand.locationLabel || '',
            tribeName: cand.motherTribeName || '',
            branchName: cand.subRootName || '',
            email: '',
            password: '',
            agreedToTerms: true,
          });
          const extraEvidence = extractRawSourcesFromResult(liveSearchRes);
          if (extraEvidence.length > 0) {
            const byKey = new Map<string, CorroboratingAlphaEvidence>();
            [...cand.corroboratingEvidence, ...extraEvidence].forEach((ev) => {
              const key = `${ev.alpha_id || ''}_${ev.source_book || ''}_${ev.page || ''}`;
              if (!byKey.has(key)) {
                byKey.set(key, ev);
              }
            });
            enrichedCand = {
              ...cand,
              adamNodeId: cand.adamNodeId || liveSearchRes.adamNodeId,
              corroboratingEvidence: Array.from(byKey.values()),
            };
          }
        } catch {
          // Keep candidate's primary database evidence
        }

        const builtTicket = buildTicketFromP3Candidate(enrichedCand);
        const citations = (builtTicket.corroboratingEvidence || []).map((ev) =>
          formatAlphaEvidenceCitation(ev)
        );
        const p3GeoHint =
          builtTicket.inferredCountries?.[0] || builtTicket.locationLabel || '';
        const p3MmHint = inferMmCodeFromLineageContext(
          `${builtTicket.familyName} ${builtTicket.subRootName || ''} ${
            builtTicket.motherTribeName || ''
          }`
        );
        const p3Route = evaluateJurisdictionRoutingLocal(
          activeResearchManagers,
          {
            geoCountry: p3GeoHint,
            mmCode: p3MmHint,
            contextText: `${builtTicket.familyName} ${
              builtTicket.motherTribeName || ''
            } ${p3GeoHint}`,
          }
        );
        if (p3Route.recommendedMember) {
          builtTicket.assignedResearcherId = p3Route.recommendedMember.id;
          builtTicket.assignedResearcherName = p3Route.recommendedMember.name;
        }

        const savedFirestoreDoc = await saveGeneratedResearchTicketToFirebase({
          ticketId: builtTicket.id,
          alphaId: builtTicket.alphaId,
          adamNodeId: builtTicket.adamNodeId,
          ticketCategory: 'P3_PROACTIVE_MINING',
          familyName: builtTicket.familyName,
          subRootName: builtTicket.subRootName,
          motherTribeName: builtTicket.motherTribeName,
          originCountry:
            builtTicket.inferredCountries?.[0] || 'الجزيرة العربية',
          originRegion: builtTicket.locationLabel,
          clientName: builtTicket.clientName,
          assignedResearcherId: builtTicket.assignedResearcherId,
          assignedResearcherName: builtTicket.assignedResearcherName,
          verifiedSources: citations,
          corroboratingAlphaEvidence: builtTicket.corroboratingEvidence || [],
          fullStitchedLineage: builtTicket.fullStitchedLineage || [],
          extractedNodes: builtTicket.extractedNodes || [],
          p3StrategicMeta: builtTicket.p3StrategicMeta,
          precomputedDiagnostic: builtTicket.precomputed_diagnostic,
        });

        builtTicket.firestoreDocId = savedFirestoreDoc.id;
        if (p3Route.recommendedMember) {
          const savedWf = await upsertTicketWorkflowState({
            entityId: builtTicket.id,
            entityType: 'research_ticket',
            assignedResearcherId: p3Route.recommendedMember.id,
            assignedResearcherName: p3Route.recommendedMember.name,
            workflowState: 'ASSIGNED_PENDING',
            sourceTrackLabelAr: 'إثراء استباقي',
            geoCountry: p3GeoHint || undefined,
            mmCode: p3MmHint || undefined,
            updatedBy: activeStaffMember?.name || 'الإدارة العليا',
          });
          setTicketStateMap((prev) => ({
            ...prev,
            [builtTicket.id]: savedWf,
          }));
        }
        persistedTickets.push(builtTicket);
      }

      if (persistedTickets.length > 0) {
        setTickets((prev) => {
          const existingIds = new Set(prev.map((t) => t.id));
          const uniqueNew = persistedTickets.filter(
            (b) => !existingIds.has(b.id)
          );
          return [...prev, ...uniqueNew];
        });
        setSelectedTicketId(persistedTickets[0].id);
        showToast(
          `✅ تم توليد (${persistedTickets.length}) تذاكر بحثية حقيقية من قاعدة البيانات وحفظها وربطها مباشرة بـ Firebase!`
        );
      }
    } finally {
      setIsGeneratingP3Batch(false);
    }
  };

  // Per-source researcher controls: included checkbox, primary spine radio, researcher note, Lake 3 inclusion, and Live Final Column Preview
  const [includedSourceIndices, setIncludedSourceIndices] = useState<
    Record<string, number[]>
  >({});
  const [primarySourceIndexByTicket, setPrimarySourceIndexByTicket] = useState<
    Record<string, number>
  >({});
  const [sourceResearcherNotes, setSourceResearcherNotes] = useState<
    Record<string, string>
  >({});
  const [includedLake3IdsByTicket, setIncludedLake3IdsByTicket] = useState<
    Record<string, string[]>
  >({});
  const [livePreviewNodesByTicket, setLivePreviewNodesByTicket] = useState<
    Record<string, ExtractableLineageNode[]>
  >({});
  const [appliedAdamBridgeByTicket, setAppliedAdamBridgeByTicket] = useState<
    Record<string, string>
  >({});

  // Inline Adam Tree inspection result when clicking any node in a source's lineage chain
  const [inlineChainInspection, setInlineChainInspection] = useState<{
    ticketId: string;
    sourceIdx: number;
    queriedName: string;
    foundInAdam: boolean;
    matchedNode: AdamTreeInteractiveNode | null;
    adamChainPreview: string[];
  } | null>(null);

  // Clarification request modal/inline box for Action C
  const [showClarificationBox, setShowClarificationBox] = useState(false);
  const [clarificationMessage, setClarificationMessage] = useState('');

  // Enrichment inputs for Action B
  const [enrichmentBranchesInput, setEnrichmentBranchesInput] = useState('');
  const [enrichmentNotablesInput, setEnrichmentNotablesInput] = useState('');
  const [enrichmentLocationsInput, setEnrichmentLocationsInput] = useState('');

  const getTicketIncludedIndices = (ticket: ResearcherStudioTicket): number[] => {
    if (includedSourceIndices[ticket.id]) {
      return includedSourceIndices[ticket.id];
    }
    const count =
      ticket.corroboratingEvidence?.length || ticket.copilotSources.length || 0;
    return Array.from({ length: count }, (_, i) => i);
  };

  const toggleSourceInclusion = (ticket: ResearcherStudioTicket, idx: number) => {
    const current = getTicketIncludedIndices(ticket);
    const updated = current.includes(idx)
      ? current.filter((i) => i !== idx)
      : [...current, idx];
    setIncludedSourceIndices((prev) => ({
      ...prev,
      [ticket.id]: updated,
    }));
  };

  const toggleLake3RecordInclusion = (
    ticketId: string,
    recordId: string
  ) => {
    setIncludedLake3IdsByTicket((prev) => {
      const curr = prev[ticketId] || [];
      const next = curr.includes(recordId)
        ? curr.filter((id) => id !== recordId)
        : [...curr, recordId];
      return { ...prev, [ticketId]: next };
    });
  };

  const getLivePreviewNodesForTicket = (
    ticket: ResearcherStudioTicket
  ): ExtractableLineageNode[] => {
    if (
      livePreviewNodesByTicket[ticket.id] &&
      livePreviewNodesByTicket[ticket.id].length > 0
    ) {
      return livePreviewNodesByTicket[ticket.id];
    }
    return ticket.extractedNodes && ticket.extractedNodes.length > 0
      ? ticket.extractedNodes
      : [
          {
            id: `node-fe0-${ticket.id}`,
            name: ticket.familyName,
            nodeCode: 'FE0',
            relationType: 'bin',
            region: ticket.locationLabel,
          },
          {
            id: `node-b2-${ticket.id}`,
            name: ticket.subRootName,
            nodeCode: 'B2',
            relationType: 'aan',
            region: ticket.locationLabel,
          },
          {
            id: `node-b0-${ticket.id}`,
            name: ticket.motherTribeName,
            nodeCode: 'B0',
            relationType: 'aan',
            region: ticket.locationLabel,
          },
        ];
  };

  const handleSetPrimaryNarrativeForTicket = (
    ticket: ResearcherStudioTicket,
    idx: number,
    ev: CorroboratingAlphaEvidence
  ) => {
    setPrimarySourceIndexByTicket((prev) => ({
      ...prev,
      [ticket.id]: idx,
    }));
    const chain = splitAncestorsChain(ev.lineage_ancestors);
    if (chain.length > 0) {
      const rebuilt: ExtractableLineageNode[] = chain.map((station, i) => ({
        id: `node-prim-${ticket.id}-${idx}-${i}`,
        name: station,
        nodeCode:
          i === 0
            ? 'FE0'
            : i === chain.length - 1
            ? 'B0'
            : i === 1
            ? 'B2'
            : 'B1',
        relationType: i === 0 ? 'bin' : 'aan',
        region: ev.locations || ticket.locationLabel,
      }));
      setLivePreviewNodesByTicket((prev) => ({
        ...prev,
        [ticket.id]: rebuilt,
      }));
      showToast(
        `⭐ تم تعيين رواية (${ev.source_book}) كرواية أساسية لعمود (${ticket.familyName}) وتحديث المعاينة الحية!`
      );
    }
  };

  const handleSpliceNarrativeAbovePrimary = (
    ticket: ResearcherStudioTicket,
    idx: number,
    ev: CorroboratingAlphaEvidence
  ) => {
    const currentNodes = getLivePreviewNodesForTicket(ticket);
    const secondaryChain = cleanAndUnrollLineageChain(
      splitAncestorsChain(ev.lineage_ancestors),
      ticket.familyName
    );
    const baseAncestors = currentNodes.slice(1).map((n) => n.name);
    const existingStems = new Set(
      currentNodes.map((n) => normalizeArabicStem(n.name))
    );

    // Rule 1: Use Anchor-Based Topological Alignment (`stitchLineageChains`) instead of appending at the end!
    const alignedAncestors = stitchLineageChains(
      baseAncestors,
      secondaryChain,
      ticket.familyName
    );

    const newlyInsertedNames = alignedAncestors.filter(
      (name) => !existingStems.has(normalizeArabicStem(name))
    );

    if (newlyInsertedNames.length === 0) {
      showToast('جميع أجداد هذه الرواية مدمجة بالفعل في معاينة العمود النهائي.');
      return;
    }

    const existingNodeByStem = new Map<string, ExtractableLineageNode>();
    currentNodes.slice(1).forEach((n) => {
      existingNodeByStem.set(normalizeArabicStem(n.name), n);
    });

    const familyRootNode: ExtractableLineageNode = currentNodes[0] || {
      id: `node-fam-${ticket.id}`,
      name: ticket.familyName,
      nodeCode: 'FE0',
      relationType: 'aan',
      region: ticket.locationLabel,
    };

    const rebuiltAncestors: ExtractableLineageNode[] = alignedAncestors.map(
      (stationName, sIdx) => {
        const stem = normalizeArabicStem(stationName);
        const prevNode = existingNodeByStem.get(stem);
        const isTopApex = sIdx === alignedAncestors.length - 1;
        if (prevNode) {
          return {
            ...prevNode,
            nodeCode: isTopApex
              ? 'B0'
              : prevNode.nodeCode === 'B0'
              ? 'B1'
              : prevNode.nodeCode,
          };
        }
        return {
          id: `node-splice-${ticket.id}-${idx}-${sIdx}-${Date.now()}`,
          name: stationName,
          nodeCode: isTopApex ? 'B0' : sIdx === 0 ? 'B2' : 'B1',
          relationType: 'aan',
          region: ev.locations || ticket.locationLabel,
        };
      }
    );

    const mergedList = [familyRootNode, ...rebuiltAncestors];

    setLivePreviewNodesByTicket((prev) => ({
      ...prev,
      [ticket.id]: mergedList,
    }));

    // Also ensure this source is checked/included
    const included = getTicketIncludedIndices(ticket);
    if (!included.includes(idx)) {
      setIncludedSourceIndices((prev) => ({
        ...prev,
        [ticket.id]: [...included, idx],
      }));
    }

    showToast(
      `🔗 تم خياطة ومحاذاة (${newlyInsertedNames.join(
        ' ⬅️ '
      )}) في موضعها النسبي الصحيح بالمرساة داخل معاينة العمود النهائي!`
    );
  };

  const handleUpdateLivePreviewNode = (
    ticket: ResearcherStudioTicket,
    nodeIndex: number,
    patch: Partial<ExtractableLineageNode>
  ) => {
    const current = [...getLivePreviewNodesForTicket(ticket)];
    if (!current[nodeIndex]) return;
    current[nodeIndex] = { ...current[nodeIndex], ...patch };
    setLivePreviewNodesByTicket((prev) => ({
      ...prev,
      [ticket.id]: current,
    }));
  };

  const handleMoveLivePreviewNode = (
    ticket: ResearcherStudioTicket,
    nodeIndex: number,
    direction: 'up' | 'down'
  ) => {
    const current = [...getLivePreviewNodesForTicket(ticket)];
    const targetIndex = direction === 'up' ? nodeIndex - 1 : nodeIndex + 1;
    if (targetIndex < 0 || targetIndex >= current.length) return;
    const temp = current[nodeIndex];
    current[nodeIndex] = current[targetIndex];
    current[targetIndex] = temp;
    setLivePreviewNodesByTicket((prev) => ({
      ...prev,
      [ticket.id]: current,
    }));
  };

  const handleRemoveLivePreviewNode = (
    ticket: ResearcherStudioTicket,
    nodeIndex: number
  ) => {
    const current = getLivePreviewNodesForTicket(ticket);
    if (current.length <= 2) return;
    setLivePreviewNodesByTicket((prev) => ({
      ...prev,
      [ticket.id]: current.filter((_, i) => i !== nodeIndex),
    }));
  };

  const handleInspectChainNodeInAdam = async (
    ticketId: string,
    sourceIdx: number,
    nodeName: string,
    contextHintNames?: string[]
  ) => {
    const localResult = inspectNameInAdamMasterTree(
      nodeName,
      adamGraphNodes,
      contextHintNames
    );
    const matchedTicketForDiff =
      tickets.find((t) => t.id === ticketId) || selectedTicket || null;
    setInlineChainInspection({
      ticketId,
      sourceIdx,
      queriedName: nodeName,
      foundInAdam: localResult.found,
      matchedNode: localResult.matchedNode,
      adamChainPreview: localResult.matchedNode
        ? [
            localResult.matchedNode.name,
            ...localResult.ancestorsUpToAdam.map((a) => a.name),
          ]
        : [],
    });
    setAdamDiffDrawerState({
      isOpen: true,
      queriedName: nodeName,
      matchedNode: localResult.matchedNode,
      ticket: matchedTicketForDiff,
    });

    // Also query backend POST /api/v1/juthori/adam-tree/search for live Port 8090 / Neo4j verification
    try {
      const resp = await fetch(
        `${GERMAN_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/search`,
        {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ query: nodeName, limit: 20 }),
        }
      );
      if (resp.ok) {
        const data = await resp.json();
        const remoteNodes: AdamTreeInteractiveNode[] = Array.isArray(data?.nodes)
          ? data.nodes
          : [];
        if (remoteNodes.length > 0 && !localResult.found) {
          const firstMatch = sanitizeAndNormalizeAdamNode({
            node_id: String(remoteNodes[0].node_id || ''),
            name: String(remoteNodes[0].name || nodeName),
            parent_id: remoteNodes[0].parent_id
              ? String(remoteNodes[0].parent_id)
              : null,
            parent_name: remoteNodes[0].parent_name,
            arc_code: String(remoteNodes[0].arc_code || 'UNASSIGNED'),
            representation: remoteNodes[0].representation || 'INDIVIDUAL',
            relation_nature:
              remoteNodes[0].relation_nature || 'DIRECT_DESCENDANT',
            geo_footprint: remoteNodes[0].geo_footprint || [],
            enriched_sources: remoteNodes[0].enriched_sources || [],
            enriched_branches: remoteNodes[0].enriched_branches || [],
          });
          setNodesById((prev) => ({
            ...prev,
            [firstMatch.node_id]: firstMatch,
          }));
          setInlineChainInspection({
            ticketId,
            sourceIdx,
            queriedName: nodeName,
            foundInAdam: true,
            matchedNode: firstMatch,
            adamChainPreview: [firstMatch.name, 'قحطان / عدنان', 'آدم عليه السلام'],
          });
        }
      }
    } catch {
      // Local graph inspection already displayed
    }
  };

  // =========================================================================
  // RULE 4: CONSENSUS & COMPETING PATHS MATRIX FOR RESEARCHERS
  // Displays "🌟 المسار المتوافق عليه في المصادر" & "📚 مسارات أخرى لنفس الاسم في المصادر للمقارنة"
  // =========================================================================
  const renderConsensusAndCompetingPathsMatrix = (
    familyName: string,
    evidenceList: CorroboratingAlphaEvidence[] | undefined,
    contextMode: 'direct_search' | 'ticket_inbox'
  ) => {
    const safeEvidence = evidenceList || [];
    if (safeEvidence.length === 0) return null;

    const clusters: ConsensusClusterGroup[] = computeCrossSourceConsensusClusters(
      familyName,
      safeEvidence
    );
    if (clusters.length === 0) return null;

    const consensusWinner =
      clusters.find((c) => c.isConsensusWinner) || clusters[0];
    const competingClusters = clusters.filter(
      (c) => c.clusterId !== consensusWinner.clusterId
    );

    return (
      <div
        data-testid={`researcher-consensus-matrix-${contextMode}`}
        className="space-y-4 rounded-2xl border border-[#D8C7B2] bg-[#F5F1E8] p-5 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C7B2] pb-3">
          <div>
            <h4 className="text-sm sm:text-base font-extrabold font-display text-[#1F1F1C]">
              مصفوفة التوافق والمقارنة بين المصادر لاسم ({familyName})
            </h4>
            <p className="text-xs mt-0.5 text-[#1F1F1C]/70">
              تحليل تقاطع نسب الأجداد والفروع الأبناء عبر ({safeEvidence.length}) سجلات مرصودة
            </p>
          </div>
          <span className="px-3 py-1 rounded-xl text-xs font-bold border bg-[#F5F1E8] border-[#D8C7B2] text-[#D97757]">
            {clusters.length === 1
              ? 'مسار موحد في المصادر ✓'
              : `${clusters.length} مسارات مرصودة للمقارنة`}
          </span>
        </div>

        {/* SECTION 1: مسار التوافق المرجعي المرجّح */}
        <div className="rounded-2xl border border-[#D97757]/50 bg-[#F5F1E8] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm sm:text-base font-extrabold font-display text-[#1F1F1C]">
                مسار التوافق المرجعي المرجّح
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#D97757] text-[#F5F1E8]">
                مرجّح في ({consensusWinner.sourcesCount}) مراجع
              </span>
              {consensusWinner.hasExplicitLocalityMatch && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]">
                  {EXPLICIT_LOCALITY_WINNER_BADGE_TEXT}
                </span>
              )}
              {consensusWinner.isUnspecifiedLocalityOnly && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]/70">
                  {UNSPECIFIED_LOCALITY_BADGE_TEXT}
                </span>
              )}
            </div>

            {contextMode === 'direct_search' &&
              directSearchResult?.optionAResultOverride && (
                <button
                  type="button"
                  onClick={() =>
                    setDirectSearchResult({
                      ...directSearchResult,
                      ...directSearchResult.optionAResultOverride,
                    })
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8] text-[11px] font-extrabold cursor-pointer transition-colors shadow-2xs"
                >
                  عرض هذا المسار في العمود أعلاه
                </button>
              )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl p-2.5 border bg-[#F5F1E8] border-[#D8C7B2]">
              <span className="text-[11px] block text-[#1F1F1C]/70">
                الأصل / القبيلة الأم المرجّحة:
              </span>
              <span className="font-extrabold text-[#D97757]">
                {consensusWinner.originTribeLabel}
              </span>
            </div>
            <div className="rounded-xl p-2.5 border bg-[#F5F1E8] border-[#D8C7B2]">
              <span className="text-[11px] block text-[#1F1F1C]/70">
                عقدتا الجذر:
              </span>
              <span className="font-bold text-[#D97757]">
                {consensusWinner.rootPreviewLabel}
              </span>
            </div>
            <div className="rounded-xl p-2.5 border bg-[#F5F1E8] border-[#D8C7B2]">
              <span className="text-[11px] block text-[#1F1F1C]/70">
                النطاق الجغرافي المتوافق عليه:
              </span>
              <span className="font-bold text-[#1F1F1C]">
                {consensusWinner.geographicScope}
              </span>
            </div>
          </div>

          <div className="rounded-xl p-3 border space-y-1.5 bg-[#F5F1E8] border-[#D8C7B2]">
            <div className="text-[11px] font-bold text-[#D97757]">
              السلسلة الكاملة المتفق عليها ({consensusWinner.sharedNodes.join(' ، ')}):
            </div>
            <p className="text-xs font-bold leading-relaxed text-[#1F1F1C]">
              {consensusWinner.fullChainNodes.join(' ← ')}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-bold text-[#D97757]">
                توافق {consensusWinner.records.length} مصادر:
              </span>
              {consensusWinner.records.map((ev: CorroboratingAlphaEvidence, i: number) => {
                const lakeBadge = resolveResearcherDataLakeBadge(ev);
                return (
                  <span
                    key={ev.alpha_id || i}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-bold shadow-2xs bg-[#F5F1E8] border-[#D8C7B2] font-sans text-[#1F1F1C]"
                  >
                    <span>{formatCompactSourceBracket(ev)}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded text-[10px] font-extrabold border ${lakeBadge.colorClass}`}
                    >
                      {lakeBadge.tag}
                    </span>
                    {ev.locality_match_status ===
                      'UNSPECIFIED_NON_CONFLICTING_LOCALITY' && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]/70">
                        {UNSPECIFIED_LOCALITY_BADGE_TEXT}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* SECTION 2: القائمة الكاملة لكافة المسارات والعناقيد المكتشفة */}
        <div
          data-testid="researcher-all-discovered-clusters-list"
          className="rounded-2xl border border-[#D8C7B2] bg-[#F5F1E8] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-sm sm:text-base font-extrabold block font-display text-[#D97757]">
                كافة المسارات المكتشفة في المصادر ({clusters.length} مسارات)
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F5F1E8] border border-[#D8C7B2] text-[#D97757]">
              {competingClusters.length > 0
                ? `${clusters.length} مسارات إجمالية (${competingClusters.length} مسارات موازية)`
                : 'مسار موحد بدون مسارات متعارضة'}
            </span>
          </div>

          {competingClusters.length === 0 ? (
            <p className="text-xs rounded-xl p-3 border text-[#1F1F1C]/70 bg-[#F5F1E8] border-[#D8C7B2] font-bold">
              جميع المصادر المرصودة لاسم ({familyName}) تتفق على مسار نسبي واحد ولا توجد روايات متعارضة.
            </p>
          ) : (
            <div className="space-y-3">
              {clusters.map((comp, clusterIdx) => {
                const chainCount = comp.fullChainNodes.length;
                const isShownToCustomer =
                  clusterIdx < 2 &&
                  !(
                    clusterIdx > 0 &&
                    consensusWinner.hasExplicitLocalityMatch &&
                    comp.isUnspecifiedLocalityOnly
                  );
                return (
                  <div
                    key={comp.clusterId}
                    className={`rounded-xl p-3.5 border space-y-2 ${
                      clusterIdx === 0
                        ? 'bg-[#F5F1E8] border-[#D97757]/60'
                        : 'bg-[#F5F1E8] border-[#D8C7B2]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-[#D97757] text-[#F5F1E8]">
                          مسار #{clusterIdx + 1}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-lg border text-xs font-extrabold bg-[#F5F1E8] border-[#D8C7B2] text-[#D97757]">
                          {comp.originTribeLabel}
                        </span>
                        <span className="text-xs font-bold text-[#1F1F1C]">
                          الجذر: {comp.rootPreviewLabel}
                        </span>
                        {comp.hasExplicitLocalityMatch && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold border bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2]">
                            {EXPLICIT_LOCALITY_WINNER_BADGE_TEXT}
                          </span>
                        )}
                        {comp.isUnspecifiedLocalityOnly && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-[#F5F1E8] text-[#1F1F1C]/70 border-[#D8C7B2]">
                            {UNSPECIFIED_LOCALITY_BADGE_TEXT}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-[#F5F1E8] text-[#1F1F1C]/70 border-[#D8C7B2]">
                          {comp.isUnspecifiedLocalityOnly && clusterIdx > 0
                            ? 'مسار مرجعي محتمل غير متعارض جغرافياً (مرصود للباحث)'
                            : isShownToCustomer
                            ? `✓ الخيار #${clusterIdx + 1} للعميل`
                            : 'مرصود للباحث فقط'}
                        </span>
                      </div>

                      {contextMode === 'direct_search' && directSearchResult && (
                        <button
                          type="button"
                          onClick={() => {
                            const syntheticOpt = {
                              id: (clusterIdx === 0
                                ? 'option_a'
                                : 'option_b') as 'option_a' | 'option_b',
                              choice_id: comp.clusterId,
                              badge: `توافق (${comp.sourcesCount}) مصادر`,
                              title: comp.originTribeLabel,
                              originTribeLabel: comp.originTribeLabel,
                              geographicScope: comp.geographicScope,
                              nearBranchHint: comp.rootPreviewLabel,
                              sourcesCount: comp.sourcesCount,
                              contributingSources: comp.records,
                            };
                            const resolved =
                              buildResolvedLineageFromDisambiguationOption(
                                directSearchResult,
                                syntheticOpt,
                                comp
                              );
                            setDirectSearchResult({
                              ...directSearchResult,
                              ...resolved,
                            });
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8] text-[11px] font-extrabold cursor-pointer transition-colors shadow-2xs"
                        >
                          معاينة مسار ({comp.originTribeLabel}) في العمود
                        </button>
                      )}
                    </div>

                    <div className="text-[11px] text-[#1F1F1C]/70">
                      <span className="font-bold text-[#D97757]">
                        النطاق الجغرافي:
                      </span>{' '}
                      {comp.geographicScope}
                    </div>

                    <div className="rounded-lg p-2.5 border text-xs leading-relaxed bg-[#F5F1E8] border-[#D8C7B2] text-[#1F1F1C]">
                      <span className="font-bold block mb-1 text-[#D97757]">
                        سلسلة نسب الأجداد ({chainCount} محطة):
                      </span>
                      {comp.fullChainNodes.join(' ← ')}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] font-bold text-[#D97757]">
                        توافق ({comp.records.length}) {comp.records.length === 1 ? 'مصدر' : 'مصادر'}:
                      </span>
                      {comp.records.map((ev: CorroboratingAlphaEvidence, idx: number) => {
                        const lakeBadge = resolveResearcherDataLakeBadge(ev);
                        return (
                          <span
                            key={ev.alpha_id || idx}
                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-bold shadow-2xs bg-[#F5F1E8] border-[#D8C7B2] font-sans text-[#1F1F1C]"
                          >
                            <span>{formatCompactSourceBracket(ev)}</span>
                            <span
                              className={`px-1.5 py-0.2 rounded text-[10px] font-extrabold border ${lakeBadge.colorClass}`}
                            >
                              {lakeBadge.tag}
                            </span>
                            {ev.locality_match_status ===
                              'UNSPECIFIED_NON_CONFLICTING_LOCALITY' && (
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]/70">
                                {UNSPECIFIED_LOCALITY_BADGE_TEXT}
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  // =========================================================================
  // SECTION 5 & GAMIFIED 3-STATION WORKSPACE STATE
  // =========================================================================
  const [adamPrimeSearchQuery] = useState<string>('');
  const [adamPrimeRegistryResults, setAdamPrimeRegistryResults] = useState<
    AdamPrimeRegistrySourceItem[]
  >([]);
  const [addonUnlockPricesByLeadKey, setAddonUnlockPricesByLeadKey] = useState<
    Record<string, number>
  >({});
  const [selectedAdamPrimeIdByLeadKey, setSelectedAdamPrimeIdByLeadKey] =
    useState<Record<string, string>>({});
  const [verifyingLeadKey, setVerifyingLeadKey] = useState<string | null>(null);
  const [openOneWordSearchByLeadKey, setOpenOneWordSearchByLeadKey] = useState<
    Record<string, boolean>
  >({});
  const [oneWordQueryByLeadKey, setOneWordQueryByLeadKey] = useState<
    Record<string, string>
  >({});

  // Gamified 3-Station Workspace per-ticket state
  const [quickAncestorInputByTicket, setQuickAncestorInputByTicket] = useState<
    Record<string, string>
  >({});
  const [quickAdamBridgeSearchByTicket, setQuickAdamBridgeSearchByTicket] =
    useState<Record<string, string>>({});
  const [selectedBranchPillsByTicket, setSelectedBranchPillsByTicket] =
    useState<Record<string, string[]>>({});
  const [selectedLocationPillsByTicket, setSelectedLocationPillsByTicket] =
    useState<Record<string, string[]>>({});
  const [station2ApprovedByTicket, setStation2ApprovedByTicket] = useState<
    Record<string, boolean>
  >({});

  useEffect(() => {
    let active = true;
    searchAdamPrimeUnifiedSourcesRegistry('').then((items) => {
      if (active) setAdamPrimeRegistryResults(items);
    });
    return () => {
      active = false;
    };
  }, []);

  const resolveAutoMatchedAdamPrimeSource = (
    lead: ParsedOtherSourceLead
  ): { source_id: string; title: string; author: string } => {
    const rawBookTitle = (lead.extracted_book_title || '').trim();
    const normBook = normalizeArabic(rawBookTitle);
    const normBookCore = normBook
      .replace(
        /\s+(?:للنويري|للقلقشندي|لياقوت(?:\s+الحموي)?|لابن\s+منظور|للزبيدي|للسويدي|لابن\s+حزم|لابن\s+عبد\s+ربه|للهمداني|للسمعاني|لابن\s+الكلبي|للبلاذري|لابن\s+خلدون|للمقريزي|للدباغ)$/u,
        ''
      )
      .trim();

    // Requirement 3(أ): Match against the 41/46 Core Registry (`APR-CORE-...`) ONLY on exact full title equality!
    // Never use partial `.includes()` so `معجم البلدان` (by Yaqut) NEVER takes the ID of `معجم البلدان والقبائل اليمنية`!
    const exactMatchedReg = adamPrimeRegistryResults.find((r) => {
      const rNorm = normalizeArabic(r.title);
      return rNorm === normBook || (normBookCore.length >= 5 && rNorm === normBookCore);
    });

    if (lead.adam_prime_source_id) {
      const found = adamPrimeRegistryResults.find(
        (r) => r.source_id === lead.adam_prime_source_id
      );
      // Guard against false server-side partial matches to `APR-CORE-...`
      if (
        !lead.adam_prime_source_id.startsWith('APR-CORE-') ||
        (found &&
          (normalizeArabic(found.title) === normBook ||
            normalizeArabic(found.title) === normBookCore))
      ) {
        return {
          source_id: lead.adam_prime_source_id,
          title:
            found?.title || lead.canonical_title || lead.extracted_book_title,
          author: found?.author || lead.author || 'محقق في سجل آدم برايم',
        };
      }
    }

    if (exactMatchedReg) {
      return {
        source_id: exactMatchedReg.source_id,
        title: exactMatchedReg.title,
        author: exactMatchedReg.author || 'محقق في سجل آدم برايم',
      };
    }

    // Requirement 3(ب): Differentiate books that share the first two words by their author
    // (`نهاية الأرب للنويري` != `نهاية الأرب للقلقشندي`)
    if (normBook.includes('نهايه الارب')) {
      if (normBook.includes('قلقشندي')) {
        return {
          source_id: 'APR-SRC-618209',
          title: 'نهاية الأرب في معرفة أنساب العرب للقلقشندي',
          author: 'أبو العباس القلقشندي',
        };
      }
      if (normBook.includes('نويري')) {
        return {
          source_id: 'APR-SRC-957172',
          title: 'نهاية الأرب في فنون الأدب للنويري',
          author: 'شهاب الدين النويري',
        };
      }
    }
    if (normBook === 'معجم البلدان' || normBook.includes('معجم البلدان لياقوت')) {
      return {
        source_id: 'APR-SRC-284510',
        title: 'معجم البلدان لياقوت الحموي',
        author: 'ياقوت الحموي',
      };
    }
    if (normBook.includes('لسان العرب')) {
      return {
        source_id: 'APR-SRC-319402',
        title: 'لسان العرب لابن منظور',
        author: 'ابن منظور',
      };
    }
    if (normBook.includes('تاج العروس')) {
      return {
        source_id: 'APR-SRC-482915',
        title: 'تاج العروس من جواهر القاموس للزبيدي',
        author: 'مرتضى الزبيدي',
      };
    }
    if (normBook.includes('سبائك الذهب') || normBook.includes('سويدي')) {
      return {
        source_id: 'APR-SRC-742910',
        title: 'سبائك الذهب في معرفة قبائل العرب',
        author: 'محمد أمين السويدي',
      };
    }
    if (normBook.includes('صبح الاعشي')) {
      return {
        source_id: 'APR-SRC-510384',
        title: 'صبح الأعشى في صناعة الإنشا',
        author: 'أبو العباس القلقشندي',
      };
    }
    if (normBook.includes('قلائد الجمان')) {
      return {
        source_id: 'APR-SRC-618204',
        title: 'قلائد الجمان في التعريف بقبائل عرب الزمان',
        author: 'أبو العباس القلقشندي',
      };
    }
    if (normBook.includes('جمهره انساب') || normBook.includes('ابن حزم')) {
      return {
        source_id: 'APR-SRC-304819',
        title: 'جمهرة أنساب العرب',
        author: 'ابن حزم الأندلسي',
      };
    }
    if (normBook.includes('عقد الفريد') || normBook.includes('عبد ربه')) {
      return {
        source_id: 'APR-SRC-429103',
        title: 'العقد الفريد',
        author: 'ابن عبد ربه الأندلسي',
      };
    }
    if (normBook.includes('اكليل') || normBook.includes('همداني')) {
      return {
        source_id: 'APR-SRC-839201',
        title: 'الإكليل من أخبار اليمن وأنساب حمير',
        author: 'الحسن بن أحمد الهمداني',
      };
    }

    // Hash the entire normalized book title (including author) so distinct books never collide
    const fullHashSeed = `${normBook}::${normalizeArabic(lead.author || '')}`;
    let hash = 0;
    for (let i = 0; i < fullHashSeed.length; i++) {
      hash = (hash * 31 + fullHashSeed.charCodeAt(i)) % 900000;
    }
    const codeNum = 100000 + Math.abs(hash);
    return {
      source_id: `APR-SRC-${codeNum}`,
      title: lead.canonical_title || lead.extracted_book_title,
      author: lead.author || 'سجل آدم برايم الموحد',
    };
  };

  const handleVerifyAndAttachOtherSourceLead = async (
    lead: ParsedOtherSourceLead,
    leadKey: string,
    contextMode: 'direct_search' | 'ticket_inbox'
  ) => {
    setVerifyingLeadKey(leadKey);
    try {
      const chosenPrice = addonUnlockPricesByLeadKey[leadKey] ?? 2;
      const autoMatch = resolveAutoMatchedAdamPrimeSource(lead);
      const chosenRegistryId =
        selectedAdamPrimeIdByLeadKey[leadKey] || autoMatch.source_id;
      const matchedReg = adamPrimeRegistryResults.find(
        (r) => r.source_id === chosenRegistryId
      );

      const resolvedBookTitle =
        matchedReg?.title ||
        autoMatch.title ||
        lead.canonical_title ||
        lead.extracted_book_title;
      const resolvedAuthor =
        matchedReg?.author ||
        autoMatch.author ||
        lead.author ||
        'محقق في سجل آدم برايم';
      const resolvedVolume = lead.extracted_volume || '—';
      const resolvedPage = lead.extracted_page || '—';

      const verifiedAddon: VerifiedAddonSourceItem =
        await verifyAndAttachSecondarySourceToAdamPrime({
          alpha_or_adam_node_id: lead.linked_alpha_id || 'ALP_NODE',
          linked_record_name: lead.linked_record_name,
          raw_citation: lead.raw_citation,
          book_title: resolvedBookTitle,
          author: resolvedAuthor,
          volume: resolvedVolume,
          page: resolvedPage,
          adam_prime_source_id: chosenRegistryId,
          addon_unlock_price_usd: chosenPrice,
          researcher_notes: `تم توثيق المرجع الثانوي (${resolvedBookTitle}) في سجل آدم برايم الموحد وربطه بالعقدة (${lead.linked_record_name}) بسعر فتح (${chosenPrice === 0 ? 'مجاني' : `$${chosenPrice}`})`,
        });

      const updateEvidenceArray = (
        evArr: CorroboratingAlphaEvidence[] | undefined
      ): CorroboratingAlphaEvidence[] => {
        if (!Array.isArray(evArr)) return [];
        return evArr.map((ev) => {
          if (
            ev.alpha_id !== lead.linked_alpha_id &&
            ev.record_name !== lead.linked_record_name
          ) {
            return ev;
          }
          const existingLeads =
            Array.isArray(ev.parsed_other_sources) &&
            ev.parsed_other_sources.length > 0
              ? ev.parsed_other_sources
              : ev.other_sources
              ? parseOtherSourcesStringIntoLeads(
                  ev.other_sources,
                  ev.alpha_id,
                  ev.record_name
                )
              : [];

          const updatedLeads = existingLeads.map((l) =>
            l.raw_citation === lead.raw_citation ||
            normalizeArabic(l.extracted_book_title) ===
              normalizeArabic(lead.extracted_book_title)
              ? {
                  ...l,
                  verification_status: 'VERIFIED_ADDON_SOURCE' as const,
                  adam_prime_source_id: verifiedAddon.source_id,
                  canonical_title: verifiedAddon.canonical_title,
                  author: verifiedAddon.author,
                  extracted_volume: verifiedAddon.volume,
                  extracted_page: verifiedAddon.page,
                  addon_unlock_price_usd: verifiedAddon.addon_unlock_price_usd,
                  formatted_verified_addon:
                    verifiedAddon.formatted_verified_addon,
                }
              : l
          );

          const updatedVerifiedAddons = mergeVerifiedAddonSourceLists(
            ev.verified_addon_sources,
            [verifiedAddon]
          );

          return {
            ...ev,
            parsed_other_sources: updatedLeads,
            verified_addon_sources: updatedVerifiedAddons,
          };
        });
      };

      if (contextMode === 'direct_search') {
        setRawSources((prev) => updateEvidenceArray(prev));
        setDirectSearchResult((prev) => {
          if (!prev) return prev;
          const updatedAlphaEv = updateEvidenceArray(prev.alpha_evidence);
          const updatedCorroborating = updateEvidenceArray(
            prev.corroborating_alpha_evidence_for_researcher
          );
          const mergedAddons = mergeVerifiedAddonSourceLists(
            prev.verifiedAddonSources,
            [verifiedAddon],
            getVerifiedAddonSourcesForEvidence(updatedCorroborating)
          );
          return {
            ...prev,
            alpha_evidence: updatedAlphaEv,
            corroborating_alpha_evidence_for_researcher: updatedCorroborating,
            verifiedAddonSources: mergedAddons,
          };
        });
      } else if (selectedTicket) {
        setTickets((prev) =>
          prev.map((t) =>
            t.id === selectedTicket.id
              ? {
                  ...t,
                  corroboratingEvidence: updateEvidenceArray(
                    t.corroboratingEvidence
                  ),
                }
              : t
          )
        );
      }

      const refreshed = await searchAdamPrimeUnifiedSourcesRegistry(
        adamPrimeSearchQuery
      );
      setAdamPrimeRegistryResults(refreshed);

      setKpiTelemetry((prev) =>
        saveResearcherKpiTelemetry({
          ...prev,
          totalAdamPrimeSourcesVerified:
            prev.totalAdamPrimeSourcesVerified + 1,
          totalXpScore: prev.totalXpScore + 25,
        })
      );

      showToast(
        `✨ تم توثيق «${verifiedAddon.canonical_title}» في آدم برايم [${verifiedAddon.source_id}] وإتاحته للعميل (${
          verifiedAddon.addon_unlock_price_usd === 0
            ? 'مجاني'
            : `$${verifiedAddon.addon_unlock_price_usd}`
        })! (+25 XP في عداد الإنتاجية) 🚀`
      );
    } finally {
      setVerifyingLeadKey(null);
    }
  };

  // =========================================================================
  // REQUIREMENT 2: SMART DIRECT TRANSFER FROM DIAGNOSTIC SEARCH TO TICKET ROOM
  // =========================================================================
  const handleTransferDiagnosticToTicketRoom = async (
    res: LineageSearchResult,
    rawEvidenceList: CorroboratingAlphaEvidence[],
    finalStitchedStations: UpperAncestorNode[],
    options?: {
      diagnosticClusters?: ConsensusClusterGroup[];
      searchLocation?: string;
    }
  ) => {
    if (isSavingAssignedTicket) return;
    const cleanFam = res.familyName.replace(/^عائلة\s+/, '').trim();

    const enrichedEvidence: CorroboratingAlphaEvidence[] = rawEvidenceList.map(
      (ev) => {
        const parsedLeads =
          Array.isArray(ev.parsed_other_sources) &&
          ev.parsed_other_sources.length > 0
            ? ev.parsed_other_sources
            : ev.other_sources && ev.other_sources.trim()
            ? parseOtherSourcesStringIntoLeads(
                ev.other_sources,
                ev.alpha_id,
                ev.record_name || cleanFam
              )
            : [];
        return {
          ...ev,
          parsed_other_sources: parsedLeads,
        };
      }
    );

    // Capture ALL competing candidate tracks from Roots Compass (preventing single-path hijacking!)
    const rawClusters = options?.diagnosticClusters || [];
    const candidateTracks: CandidateTrackSnapshot[] = rawClusters.map(
      (cluster, idx) => {
        const firstSubRoot =
          cluster.fullChainNodes.length > 1
            ? cluster.fullChainNodes[1]
            : cluster.originTribeLabel || '';
        const motherTribeLabel = cluster.originTribeLabel || '';
        const label =
          firstSubRoot &&
          motherTribeLabel &&
          stemTribeToken(firstSubRoot) !== stemTribeToken(motherTribeLabel)
            ? `${firstSubRoot} (${motherTribeLabel})`
            : motherTribeLabel || `المسار المرشح #${idx + 1}`;
        const sourceBooks = Array.from(
          new Set(
            (cluster.records || [])
              .map((ev) => formatAlphaEvidenceCitation(ev))
              .filter(Boolean)
          )
        );
        return {
          track_id: cluster.clusterId || `track_${idx + 1}`,
          label,
          sub_root: firstSubRoot,
          mother_tribe: motherTribeLabel,
          lineage_chain: cluster.fullChainNodes || [],
          geographic_scope: cluster.geographicScope || '',
          sources_count: cluster.sourcesCount || cluster.records?.length || 0,
          is_consensus_winner: Boolean(cluster.isConsensusWinner),
          source_books: sourceBooks,
          evidences: (cluster.records || []).slice(0, 8),
        };
      }
    );

    const hasMultipleTracks = candidateTracks.length > 1;

    // Preserve the exact original search location entered by the manager (e.g. `السعودية`)
    const explicitSearchLocParts = [
      directSearchCountry && directSearchCountry !== 'غير محدد / كل الدول'
        ? directSearchCountry.trim()
        : '',
      directSearchLocality.trim(),
    ].filter(Boolean);
    const searchLocation =
      (options?.searchLocation || '').trim() ||
      explicitSearchLocParts.join(' — ') ||
      [
        res.originCountry && !res.originCountry.includes('غير محدد')
          ? res.originCountry.trim()
          : '',
        res.originRegion && !res.originRegion.includes('غير محدد')
          ? res.originRegion.trim()
          : '',
      ]
        .filter(Boolean)
        .join(' — ');

    const scopePart = searchLocation ? ` — النطاق: ${searchLocation}` : '';
    const tracksPart =
      candidateTracks.length > 0
        ? ` [${candidateTracks.length} مسارات محتملة]`
        : '';
    const neutralDirectiveTitle = `استقصاء وتحقيق نسبي: (${cleanFam}${scopePart})${tracksPart}`;

    const allBranches = Array.from(
      new Set(
        [
          ...(res.sibling_branches_in_record || []),
          ...enrichedEvidence.flatMap((ev) =>
            (ev.child_branches || '')
              .split(/[|،,؛]/)
              .map((s) => s.trim())
              .filter(Boolean)
          ),
        ].filter(Boolean)
      )
    );

    const allLocations = Array.from(
      new Set(
        [
          searchLocation,
          res.originRegion,
          res.originCountry,
          ...enrichedEvidence.flatMap((ev) =>
            (ev.locations || '')
              .split(/[|،,؛/]/)
              .map((s) => s.trim())
              .filter(Boolean)
          ),
        ]
          .map((s) => (s || '').trim())
          .filter(Boolean)
      )
    );

    const subRoot = hasMultipleTracks
      ? ''
      : res.rootBranchName?.replace(/^بطن\s+/, '').trim() ||
        finalStitchedStations[1]?.name ||
        '';
    const motherTribe = hasMultipleTracks
      ? ''
      : res.rootTribeName?.replace(/^قبيلة\s+/, '').trim() ||
        finalStitchedStations[finalStitchedStations.length - 1]?.name ||
        '';

    const resolvedBridge: SuggestedAdamBridgeForResearcher | undefined =
      hasMultipleTracks
        ? undefined
        : res.suggested_adam_bridge_for_researcher ||
          buildSuggestedAdamBridgeForResearcher(
            cleanFam,
            subRoot,
            motherTribe,
            res.adamNodeId
          );

    const enrichedResultForTicket: LineageSearchResult = {
      ...res,
      originCountry:
        (directSearchCountry && directSearchCountry !== 'غير محدد / كل الدول'
          ? directSearchCountry.trim()
          : res.originCountry) || 'الجزيرة العربية',
      originRegion: searchLocation || res.originRegion,
      rootBranchName: subRoot,
      rootTribeName: motherTribe,
      alpha_evidence: enrichedEvidence,
      corroborating_alpha_evidence_for_researcher: enrichedEvidence,
      full_stitched_lineage_for_researcher: hasMultipleTracks
        ? []
        : finalStitchedStations.length > 0
        ? finalStitchedStations
        : res.full_stitched_lineage_for_researcher,
      suggested_adam_bridge_for_researcher: resolvedBridge,
      sibling_branches_in_record: allBranches,
    };

    const chosenManager =
      researchManagersList.find((m) => m.id === selectedAssigneeManagerId) ||
      researchManagersList[0] ||
      null;
    const assignedManagerId = chosenManager?.id || 'team_maestro_kareem';
    const assignedManagerName = chosenManager?.name || 'مدير البحوث';

    const newTkt = buildTicketFromLineageResult(
      enrichedResultForTicket,
      `استقصاء تكليفي (${cleanFam})`,
      `#ASG-${cleanFam.replace(/\s+/g, '_')}`
    );

    newTkt.ticketCategory = 'ASSIGNED_RESEARCH';
    newTkt.priorityTier = 'ASSIGNED_RESEARCH';
    newTkt.queue = 'P2';
    newTkt.firestoreDocId = normalizeResearchTicketDocId(newTkt.id);
    newTkt.assignedResearcherId = assignedManagerId;
    newTkt.assignedResearcherName = assignedManagerName;
    newTkt.title = neutralDirectiveTitle;
    newTkt.candidateTracks = candidateTracks;
    newTkt.searchLocation = searchLocation;
    if (searchLocation) {
      newTkt.locationLabel = searchLocation;
    }
    if (hasMultipleTracks) {
      newTkt.subRootName = '';
      newTkt.motherTribeName = '';
      newTkt.fullStitchedLineage = [];
    }

    if (!hasMultipleTracks && finalStitchedStations.length > 0) {
      newTkt.extractedNodes = finalStitchedStations.map((st, idx) => ({
        id: `node-transfer-${newTkt.id}-${idx}`,
        name: st.name.replace(/^(بطن|قبيلة|فرع|فخذ)\s+/, '').trim(),
        nodeCode:
          st.code ||
          (idx === 0
            ? 'FE0'
            : idx === finalStitchedStations.length - 1
            ? 'B0'
            : idx === 1
            ? 'B2'
            : 'B1'),
        relationType: (st.relation_nature === 'DIRECT' ? 'bin' : 'aan') as
          | 'bin'
          | 'aan',
        region: st.region || searchLocation || res.originCountry || '—',
      }));
    }

    setTickets((prev) => [
      newTkt,
      ...prev.filter((existing) => existing.id !== newTkt.id),
    ]);
    setSelectedCandidateTrackIdByTicket((prev) => ({
      ...prev,
      [newTkt.id]: null,
    }));
    setLivePreviewNodesByTicket((prev) => ({
      ...prev,
      [newTkt.id]: newTkt.extractedNodes,
    }));
    setIncludedSourceIndices((prev) => ({
      ...prev,
      [newTkt.id]: enrichedEvidence.map((_, i) => i),
    }));
    setSelectedBranchPillsByTicket((prev) => ({
      ...prev,
      [newTkt.id]: allBranches,
    }));
    setSelectedLocationPillsByTicket((prev) => ({
      ...prev,
      [newTkt.id]: allLocations,
    }));
    setEnrichmentBranchesInput(allBranches.join('، '));
    setEnrichmentLocationsInput(allLocations.join('، '));
    setSelectedTicketId(newTkt.id);

    setIsSavingAssignedTicket(true);
    try {
      const savedDoc = await saveGeneratedResearchTicketToFirebase({
        ticketId: newTkt.id,
        alphaId:
          newTkt.alphaId || newTkt.corroboratingEvidence?.[0]?.alpha_id || '',
        adamNodeId: hasMultipleTracks ? '' : newTkt.adamNodeId,
        ticketCategory: 'ASSIGNED_RESEARCH',
        familyName: newTkt.familyName,
        subRootName: newTkt.subRootName,
        motherTribeName: newTkt.motherTribeName,
        originCountry:
          (directSearchCountry && directSearchCountry !== 'غير محدد / كل الدول'
            ? directSearchCountry.trim()
            : newTkt.inferredCountries?.[0]) || 'الجزيرة العربية',
        originRegion: searchLocation || newTkt.locationLabel,
        clientName: newTkt.clientName,
        assignedResearcherId: assignedManagerId,
        assignedResearcherName: assignedManagerName,
        verifiedSources: (newTkt.corroboratingEvidence || []).map((ev) =>
          formatAlphaEvidenceCitation(ev)
        ),
        corroboratingAlphaEvidence: newTkt.corroboratingEvidence || [],
        fullStitchedLineage: newTkt.fullStitchedLineage || [],
        extractedNodes: newTkt.extractedNodes || [],
        precomputedDiagnostic: newTkt.precomputed_diagnostic,
        candidateTracks,
        searchLocation,
        neutralDirectiveTitle,
        additionalNotes: `تذكرة استقصاء تكليفي من بوصلة الجذور مسندة إلى (${assignedManagerName}) — ${neutralDirectiveTitle}.`,
      });
      setTickets((prev) =>
        prev.map((item) =>
          item.id === newTkt.id
            ? { ...item, firestoreDocId: savedDoc.id }
            : item
        )
      );
      const savedDirectiveWf = await upsertTicketWorkflowState({
        entityId: newTkt.id,
        entityType: 'research_ticket',
        assignedResearcherId: assignedManagerId,
        assignedResearcherName: assignedManagerName,
        workflowState: 'ASSIGNED_PENDING',
        sourceTrackLabelAr: 'تكليف بوصلة الجذور',
        geoCountry:
          (directSearchCountry && directSearchCountry !== 'غير محدد / كل الدول'
            ? directSearchCountry.trim()
            : newTkt.inferredCountries?.[0]) || undefined,
        mmCode: inferMmCodeFromLineageContext(
          `${newTkt.familyName} ${newTkt.motherTribeName || ''}`
        ),
        overrideOutOfScope: directiveOverrideConfirmed,
        updatedBy: activeStaffMember?.name || 'الإدارة العليا',
      });
      setTicketStateMap((prev) => ({
        ...prev,
        [newTkt.id]: savedDirectiveWf,
      }));
      setDirectiveOverrideConfirmed(false);
      setCreatedAssignedTicketId(newTkt.id);
      showToast(
        `🟣 تم إنشاء تذكرة استقصاء تكليفي محايدة (${neutralDirectiveTitle}) وإسنادها إلى (${assignedManagerName}) في مرصد البحوث!`
      );
    } catch (err) {
      console.error('[ResearcherStudio] Failed to persist assigned ticket:', err);
      setCreatedAssignedTicketId(newTkt.id);
      showToast(
        `⚠️ تم إدراج التذكرة محلياً لعائلة (${cleanFam})، يرجى الضغط على «تحديث» داخل مرصد البحوث للتحقق من مزامنتها السحابية.`
      );
    } finally {
      setIsSavingAssignedTicket(false);
    }
  };

  // =========================================================================
  // PILLAR 1: REVERSE AUTO-HYDRATION ON TICKET SELECTION IN `ticket_inbox`
  // Whenever a researcher selects any ticket in `ticket_inbox`, if it lacks
  // `precomputed_diagnostic` or station hydration, automatically run the
  // diagnostic engine in the background and inject Stations 1, 2, and 3!
  // =========================================================================
  useEffect(() => {
    if (!selectedTicket) return;
    const tId = selectedTicket.id;

    const hydrateTicketStationsAndDiagnostic = (
      tkt: ResearcherStudioTicket,
      evidenceToUse: CorroboratingAlphaEvidence[]
    ) => {
      const diag = computeTicketDiagnosticContext(
        tkt.familyName,
        evidenceToUse,
        tkt.subRootName,
        tkt.motherTribeName,
        tkt.locationLabel
      );

      setTickets((prev) =>
        prev.map((item) =>
          item.id === tId
            ? {
                ...item,
                precomputed_diagnostic: diag.precomputed,
                corroboratingEvidence: diag.enrichedEvidence,
                subRootName: diag.resolvedSubRoot || item.subRootName,
                motherTribeName:
                  diag.resolvedMotherTribe || item.motherTribeName,
                extractedNodes:
                  diag.cleanExtractedNodes.length > 0
                    ? diag.cleanExtractedNodes
                    : item.extractedNodes,
              }
            : item
        )
      );

      setLivePreviewNodesByTicket((prev) =>
        prev[tId] && prev[tId].length > 0
          ? prev
          : { ...prev, [tId]: diag.cleanExtractedNodes }
      );
      setIncludedSourceIndices((prev) =>
        prev[tId]
          ? prev
          : {
              ...prev,
              [tId]: diag.enrichedEvidence.map((_, idx) => idx),
            }
      );
      setSelectedBranchPillsByTicket((prev) =>
        prev[tId] ? prev : { ...prev, [tId]: diag.allBranches }
      );
      setSelectedLocationPillsByTicket((prev) =>
        prev[tId] ? prev : { ...prev, [tId]: diag.allLocations }
      );
    };

    if (!selectedTicket.precomputed_diagnostic) {
      if (
        selectedTicket.corroboratingEvidence &&
        selectedTicket.corroboratingEvidence.length > 0
      ) {
        hydrateTicketStationsAndDiagnostic(
          selectedTicket,
          selectedTicket.corroboratingEvidence
        );
      } else {
        searchJuthoriLineage({
          accountType: AccountLegalType.Individual,
          firstName: 'باحث',
          fatherName: '—',
          grandfatherName: '—',
          familyName: selectedTicket.familyName,
          originCountry: selectedTicket.inferredCountries?.[0] || '',
          originRegion: selectedTicket.locationLabel || '',
          tribeName: selectedTicket.motherTribeName || '',
          branchName: selectedTicket.subRootName || '',
          email: '',
          password: '',
          agreedToTerms: true,
        })
          .then((liveRes) => {
            const extracted = extractRawSourcesFromResult(liveRes);
            hydrateTicketStationsAndDiagnostic(selectedTicket, extracted);
          })
          .catch(() => {
            hydrateTicketStationsAndDiagnostic(selectedTicket, []);
          });
      }
    } else if (!livePreviewNodesByTicket[tId]) {
      hydrateTicketStationsAndDiagnostic(
        selectedTicket,
        selectedTicket.corroboratingEvidence || []
      );
    }
  }, [selectedTicket?.id]);

  // =========================================================================
  // REQUIREMENT 1: READ-ONLY COMPACT SECTION 5 FOR DIAGNOSTIC SEARCH (`direct_search`)
  // Strictly zero inputs, zero dropdowns, zero 41-book lists, zero search bars!
  // =========================================================================
  const renderCompactReadOnlyOtherSourcesSection = (
    familyName: string,
    evidenceList: CorroboratingAlphaEvidence[] | undefined
  ) => {
    const safeEvidence = evidenceList || [];
    const extractedLeads = extractAllOtherSourceLeadsFromEvidence(safeEvidence);
    const isExpanded = bosletExpandedSections.step5;

    return (
      <div
        data-testid="diagnostic-step5-secondary-sources-adam-prime-direct_search"
        className={`rounded-3xl transition-all duration-300 overflow-hidden ${
          isExpanded
            ? 'border border-[#D97757]/50 bg-[#F5F1E8] p-5 sm:p-6 shadow-xs space-y-4'
            : 'border border-[#D8C7B2] bg-[#F5F1E8] hover:border-[#D97757]/60 px-5 py-4 shadow-2xs'
        }`}
      >
        <div
          onClick={() => toggleBosletSection('step5')}
          className={`flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none ${
            isExpanded ? 'border-b border-[#D8C7B2] pb-3.5' : ''
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`w-8 h-8 rounded-xl font-mono text-xs font-extrabold flex items-center justify-center shrink-0 transition-all ${
                isExpanded
                  ? 'bg-[#D97757] text-[#F5F1E8] shadow-2xs'
                  : 'bg-[#F5F1E8] text-[#D97757] border border-[#D97757]/50'
              }`}
            >
              5
            </span>
            <h3 className="text-sm sm:text-base font-extrabold font-display text-[#1F1F1C]">
              القسم الخامس: المصادر الأخرى الخام المرصودة في الهامش
            </h3>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1 rounded-xl bg-[#F5F1E8] border border-[#D97757]/45 text-[#D97757] text-xs font-bold">
              {extractedLeads.length === 0
                ? '0 إحالات هامشية'
                : `${extractedLeads.length} إحالة مرجعية`}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleBosletSection('step5');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                isExpanded
                  ? 'bg-[#E8DED2] text-[#1F1F1C] border-[#D97757]/50 shadow-2xs'
                  : 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/40 hover:bg-[#E8DED2]/60'
              }`}
            >
              <span>{isExpanded ? 'طي القسم' : 'فتح وإبراز القسم'}</span>
              {isExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {isExpanded && (
          <>
            {extractedLeads.length === 0 ? (
              <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] px-4 py-3 text-xs text-[#1F1F1C]/70">
                لا توجد إحالات لمصادر أخرى خام في سجلات ({familyName}) الحالية.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {extractedLeads.map((lead, lIdx) => {
                  const autoMatch = resolveAutoMatchedAdamPrimeSource(lead);
                  const isVerified =
                    lead.verification_status === 'VERIFIED_ADDON_SOURCE';
                  return (
                    <div
                      key={`${lead.linked_alpha_id}-${lIdx}`}
                      data-testid={`compact-other-source-pill-${lIdx}`}
                      className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-3.5 shadow-2xs flex flex-col justify-between gap-2.5 hover:border-[#D97757] transition-all"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-xs font-extrabold font-display text-[#1F1F1C]">
                          📜 {lead.extracted_book_title || autoMatch.title}
                        </span>
                        <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
                          <span className="px-2 py-0.5 rounded bg-[#F5F1E8] text-[#D97757] border border-[#D97757]/45">
                            ج: {lead.extracted_volume || '—'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#F5F1E8] text-[#D97757] border border-[#D97757]/45">
                            ص: {lead.extracted_page || '—'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-2 border-t border-[#D8C7B2]">
                        <span className="text-[#1F1F1C]/70">
                          السجل المرتبط:{' '}
                          <strong className="text-[#1F1F1C]">
                            {lead.linked_record_name || familyName}
                          </strong>
                        </span>

                        <span
                          className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${
                            isVerified
                              ? 'bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2]'
                              : 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/45'
                          }`}
                        >
                          {isVerified
                            ? `[✅ موثق في آدم برايم: ${autoMatch.source_id}]`
                            : `[إحالة خام للباحث · مطابقة في آدم برايم: ${autoMatch.source_id}]`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  // =========================================================================
  // REQUIREMENT 3: GAMIFIED ALL-IN-ONE 3-STATION ACTION WORKSPACE IN TICKET INBOX
  // + PILLAR 1: EMBEDDED DIAGNOSTIC DRAWER (Reverse Auto-Hydrated Context)
  // + PILLAR 2: P3 STRATEGIC SELECTION SCORE & REASONS BANNER
  // =========================================================================
  const renderGamifiedTicketOperationsWorkspace = (
    ticket: ResearcherStudioTicket,
    step1DeepCompassSlot?: React.ReactNode
  ) => {
    const liveNodes = getLivePreviewNodesForTicket(ticket);
    const allTicketEvidence: CorroboratingAlphaEvidence[] =
      ticket.corroboratingEvidence && ticket.corroboratingEvidence.length > 0
        ? tagConsensusWinnersOnEvidence(
            ticket.familyName,
            ticket.corroboratingEvidence
          )
        : ticket.copilotSources.map(
            (cs, idx): CorroboratingAlphaEvidence => {
              const parsed = parseAndNormalizeSourceCitation(cs.bookCitation);
              return {
                alpha_id: `alpha-fallback-${idx}`,
                record_name: ticket.familyName,
                source_book: parsed.cleanBookTitle || cs.bookCitation,
                page: parsed.page || '—',
                volume: parsed.volume || '1',
                project_title: cs.project || undefined,
                raw_text: cs.extractedSnippet || undefined,
                lineage_ancestors: `${ticket.familyName} ⬅️ ${ticket.subRootName} ⬅️ ${ticket.motherTribeName}`,
                priority_tier: 'PRIORITY_1_COUNTRY_BOOK',
                is_consensus_winner: true,
              };
            }
          );

    const diagnosticCtx =
      ticket.precomputed_diagnostic ||
      computeTicketDiagnosticContext(
        ticket.familyName,
        allTicketEvidence,
        ticket.subRootName,
        ticket.motherTribeName,
        ticket.locationLabel
      ).precomputed;

    const extractedLeads =
      extractAllOtherSourceLeadsFromEvidence(allTicketEvidence);
    const verifiedLeadsCount = extractedLeads.filter(
      (l) => l.verification_status === 'VERIFIED_ADDON_SOURCE'
    ).length;

    const allCandidateBranches = Array.from(
      new Set(
        allTicketEvidence.flatMap((ev) =>
          (ev.child_branches || '')
            .split(/[|،,؛]/)
            .map((s) => s.trim())
            .filter(Boolean)
        )
      )
    );
    const allCandidateLocations = Array.from(
      new Set(
        [
          ticket.locationLabel,
          ...allTicketEvidence.flatMap((ev) =>
            (ev.locations || '')
              .split(/[|،,؛/]/)
              .map((s) => s.trim())
              .filter(Boolean)
          ),
        ]
          .map((s) => (s || '').trim())
          .filter(Boolean)
      )
    );

    const activeBranchPills =
      selectedBranchPillsByTicket[ticket.id] ?? allCandidateBranches;
    const activeLocationPills =
      selectedLocationPillsByTicket[ticket.id] ?? allCandidateLocations;
    const activeSourceIndices = getTicketIncludedIndices(ticket);

    const isBridgeConnected = Boolean(
      appliedAdamBridgeByTicket[ticket.id] ||
        ticket.status === 'CLOSED_AND_ENRICHED' ||
        ticket.status === 'merged_closed'
    );
    const isStation2Completed = Boolean(
      station2ApprovedByTicket[ticket.id] ||
        ticket.status === 'CLOSED_AND_ENRICHED' ||
        ticket.status === 'merged_closed'
    );
    const isStation3Completed =
      extractedLeads.length === 0 ||
      verifiedLeadsCount === extractedLeads.length;

    const station1Score = isBridgeConnected
      ? 35
      : liveNodes.length >= 2
      ? 15
      : 0;
    const station2Score = isStation2Completed
      ? 35
      : activeSourceIndices.length > 0 ||
        activeBranchPills.length > 0 ||
        activeLocationPills.length > 0
      ? 20
      : 0;
    const station3Score =
      extractedLeads.length === 0
        ? 30
        : Math.round((verifiedLeadsCount / extractedLeads.length) * 30);

    const questProgressPercent =
      ticket.status === 'CLOSED_AND_ENRICHED' ||
      ticket.status === 'merged_closed'
        ? 100
        : Math.min(100, station1Score + station2Score + station3Score);

    const quickAdamQuery = (
      quickAdamBridgeSearchByTicket[ticket.id] || ''
    ).trim();
    const quickAdamMatches = quickAdamQuery
      ? Object.values(nodesById)
          .filter((n) => matchesFlexibleArabicSearch(n.name, quickAdamQuery))
          .slice(0, 4)
      : [];

    const existingNodeStems = new Set(
      liveNodes.map((n) => normalizeArabicStem(n.name))
    );
    const lake3SuggestionNames = Array.from(
      new Set(
        [
          ...(ticket.lake3UnlinkedProjects || []).map(
            (r) => r.family_or_tribe_name
          ),
          ...allTicketEvidence.flatMap((ev) =>
            extractRawRecordAncestors(ev).slice(0, 6)
          ),
        ]
          .map((s) => (s || '').trim())
          .filter(
            (s) => s && !existingNodeStems.has(normalizeArabicStem(s))
          )
      )
    ).slice(0, 8);

    const handleQuickAddChipToChain = (rawName: string) => {
      const cleanName = rawName.trim();
      if (!cleanName) return;
      const nextNode: ExtractableLineageNode = {
        id: `node-chip-${ticket.id}-${Date.now()}`,
        name: cleanName,
        nodeCode: 'B1',
        relationType: 'aan',
        region: ticket.locationLabel,
      };
      const nextNodes =
        liveNodes.length >= 2
          ? [
              ...liveNodes.slice(0, liveNodes.length - 1),
              nextNode,
              liveNodes[liveNodes.length - 1],
            ]
          : [...liveNodes, nextNode];
      setLivePreviewNodesByTicket((prev) => ({
        ...prev,
        [ticket.id]: nextNodes,
      }));
      setQuickAncestorInputByTicket((prev) => ({
        ...prev,
        [ticket.id]: '',
      }));
      showToast(`🧩 تمت إضافة المحطة «${cleanName}» ككبسولة في سلسلة النسب!`);
    };

    const hypotheses =
      ticket.aiResearchHypotheses && ticket.aiResearchHypotheses.length > 0
        ? ticket.aiResearchHypotheses
        : buildAIResearchHypothesesForFamily(
            ticket.familyName,
            ticket.corroboratingEvidence || [],
            ticket.suggestedAdamBridge
          );

    const branchFreq = new Map<string, number>();
    const locationFreq = new Map<string, number>();
    allTicketEvidence.forEach((ev) => {
      const branches = (ev.child_branches || '')
        .split(/[|،,؛]/)
        .map((s) => s.trim())
        .filter(Boolean);
      new Set(branches).forEach((b) => {
        branchFreq.set(b, (branchFreq.get(b) || 0) + 1);
      });
      const locs = (ev.locations || '')
        .split(/[|،,؛/]/)
        .map((s) => s.trim())
        .filter(Boolean);
      new Set(locs).forEach((loc) => {
        locationFreq.set(loc, (locationFreq.get(loc) || 0) + 1);
      });
    });

    const indexedEvidence = allTicketEvidence.map((ev, originalIdx) => ({
      ev,
      originalIdx,
    }));
    const winnerItems = indexedEvidence.filter(
      (item) => item.ev.is_consensus_winner !== false
    );
    const competingItems = indexedEvidence.filter(
      (item) => item.ev.is_consensus_winner === false
    );

    const activeBridgePreview = (
      appliedAdamBridgeByTicket[ticket.id] ||
      ticket.suggestedAdamBridge?.adam_chain_preview ||
      'طيء ← كهلان ← سبأ ← قحطان ← آدم عليه السلام'
    ).replace(/⬅️/g, '←');

    const renderEvidenceCard = (
      ev: CorroboratingAlphaEvidence,
      idx: number
    ) => {
      const isIncluded = getTicketIncludedIndices(ticket).includes(idx);
      const isPrimary = (primarySourceIndexByTicket[ticket.id] ?? 0) === idx;
      const noteKey = `${ticket.id}-${idx}`;
      const chainStations = splitAncestorsChain(ev.lineage_ancestors);
      const displayChain =
        chainStations.length > 0
          ? chainStations
          : [ticket.familyName, ticket.subRootName, ticket.motherTribeName];

      const parsedBranches = (ev.child_branches || '')
        .split(/[|،,؛]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const parsedLocations = (ev.locations || '')
        .split(/[|،,؛/]/)
        .map((s) => s.trim())
        .filter(Boolean);

      return (
        <div
          key={ev.alpha_id || idx}
          className={`rounded-2xl border p-4 transition-all ${
            isPrimary
              ? 'bg-[#F5F1E8] border-2 border-[#D97757]'
              : isIncluded
              ? 'bg-[#F5F1E8] border-[#D8C7B2]'
              : 'bg-[#F5F1E8]/60 border-[#D8C7B2] opacity-60'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#D8C7B2]">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const parsedEv = parseAndNormalizeSourceCitation(ev);
                  const lakeBadge = resolveResearcherDataLakeBadge(ev);
                  return (
                    <>
                      <span className="text-xs font-bold text-[#1F1F1C]">
                        {idx + 1}. كتاب: {parsedEv.cleanBookTitle}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${lakeBadge.colorClass}`}
                      >
                        {lakeBadge.tag}
                      </span>
                      {(parsedEv.volume || parsedEv.page) && (
                        <span className="px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#D97757]/40 text-[#D97757] font-mono text-[11px] font-bold">
                          {[
                            parsedEv.volume ? `ج ${parsedEv.volume}` : '',
                            parsedEv.page ? `ص ${parsedEv.page}` : '',
                          ]
                            .filter(Boolean)
                            .join(' / ')}
                        </span>
                      )}
                    </>
                  );
                })()}
                {ev.consensus_badge && (
                  <span className="px-2 py-0.5 rounded bg-[#F5F1E8] text-[#D97757] border border-[#D8C7B2] text-[10px] font-bold">
                    {ev.consensus_badge}
                  </span>
                )}
                {(ev.locality_match_status ===
                  'UNSPECIFIED_NON_CONFLICTING_LOCALITY' ||
                  parsedLocations.length === 0) && (
                  <span className="px-2 py-0.5 rounded bg-[#F5F1E8] text-[#1F1F1C]/70 border border-[#D8C7B2] text-[10px] font-bold">
                    {UNSPECIFIED_LOCALITY_BADGE_TEXT}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#E8DED2] text-[#1F1F1C]/70">
                  {ev.priority_tier === 'PRIORITY_1_COUNTRY_BOOK'
                    ? 'مرجع دولة العميل'
                    : 'مرجع عام'}
                </span>
                {(Boolean(ev.other_sources && ev.other_sources.trim()) ||
                  (Array.isArray(ev.parsed_other_sources) &&
                    ev.parsed_other_sources.length > 0)) && (
                  <span className="px-2 py-0.5 rounded-full bg-[#F5F1E8] border border-[#D97757]/50 text-[#D97757] text-[10px] font-extrabold">
                    إحالات هامشية ({ev.parsed_other_sources?.length || 1})
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(() => {
                const docCheck = resolveSourceDocumentUrl(
                  ev,
                  masterSourceLinksMap
                );
                return (
                  <button
                    type="button"
                    onClick={() =>
                      setSourceInspectorState({
                        isOpen: true,
                        source: ev,
                        sourceIndex: idx,
                        ticket,
                      })
                    }
                    className="px-3 py-1 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D97757]/60 text-[#1F1F1C] text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all shadow-2xs"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#D97757]" />
                    <span>📖 فتح ومعاينة المصدر</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        docCheck.baseUrl
                          ? 'bg-[#EDF5F0] text-[#2E5239] border border-[#2E5239]/25'
                          : 'bg-[#E8DED2] text-[#1F1F1C]/75'
                      }`}
                    >
                      {docCheck.baseUrl ? 'PDF / S3' : 'أرشيف S3'}
                    </span>
                  </button>
                );
              })()}

              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[#D97757]/50 bg-[#F5F1E8] text-[11px] font-bold text-[#1F1F1C] cursor-pointer hover:border-[#D97757]">
                <input
                  type="checkbox"
                  checked={isIncluded}
                  onChange={() => toggleSourceInclusion(ticket, idx)}
                  className="w-3.5 h-3.5 accent-[#D97757] cursor-pointer"
                />
                <span>اعتماد المصدر</span>
              </label>

              <button
                type="button"
                onClick={() =>
                  handleSetPrimaryNarrativeForTicket(ticket, idx, ev)
                }
                className={`px-3 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all ${
                  isPrimary
                    ? 'bg-[#D97757] text-[#F5F1E8] shadow-2xs'
                    : 'bg-[#F5F1E8] border border-[#D97757]/50 text-[#1F1F1C] hover:border-[#D97757]'
                }`}
              >
                <Star className="w-3.5 h-3.5" />
                <span>
                  {isPrimary
                    ? 'الرواية الأساسية المعتمدة ✓'
                    : 'تعيين كرواية أساسية'}
                </span>
              </button>

              {!isPrimary && (
                <button
                  type="button"
                  onClick={() =>
                    handleSpliceNarrativeAbovePrimary(ticket, idx, ev)
                  }
                  className="px-3 py-1 rounded-xl bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all shadow-2xs"
                >
                  <GitMerge className="w-3.5 h-3.5" />
                  <span>دمج أجداد الرواية</span>
                </button>
              )}
            </div>
          </div>

          {(parsedBranches.length > 0 || parsedLocations.length > 0) && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#F5F1E8] rounded-xl p-3 border border-[#D8C7B2]">
              {parsedBranches.length > 0 && (
                <div>
                  <span className="text-[11px] font-bold text-[#1F1F1C]/70 block mb-1">
                    الفروع الأبناء المذكورة في السجل:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {parsedBranches.map((br, bIdx) => {
                      const isShared = (branchFreq.get(br) || 0) >= 2;
                      return (
                        <span
                          key={bIdx}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold flex items-center gap-1 ${
                            isShared
                              ? 'bg-[#F5F1E8] border border-[#D97757] text-[#D97757]'
                              : 'bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]'
                          }`}
                        >
                          <span>{br}</span>
                          {isShared && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#D97757] text-[#F5F1E8]">
                              مشترك
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {parsedLocations.length > 0 && (
                <div>
                  <span className="text-[11px] font-bold text-[#1F1F1C]/70 block mb-1">
                    المواطن والنطاق الجغرافي:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {parsedLocations.map((loc, lIdx) => {
                      const isShared = (locationFreq.get(loc) || 0) >= 2;
                      return (
                        <span
                          key={lIdx}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold flex items-center gap-1 ${
                            isShared
                              ? 'bg-[#F5F1E8] border border-[#D97757] text-[#D97757]'
                              : 'bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]'
                          }`}
                        >
                          <span>📍 {loc}</span>
                          {isShared && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#D97757] text-[#F5F1E8]">
                              مشترك
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-3">
            <span className="text-[11px] font-bold text-[#1F1F1C]/70 block mb-2">
              سلسلة نسب الأجداد في هذا المصدر (انقر على أي جد للفحص في شجرة آدم):
            </span>
            {(() => {
              const chainExpandKey = `${ticket.id}::ev-${idx}`;
              const isChainExpanded = Boolean(
                expandedEvidenceChainByKey[chainExpandKey]
              );
              const needsTruncation = displayChain.length > 8;
              const visibleChain =
                needsTruncation && !isChainExpanded
                  ? displayChain.slice(0, 8)
                  : displayChain;

              return (
                <div className="flex flex-wrap items-center gap-1.5">
                  {visibleChain.map((nodeName: string, nodeIdx: number) => {
                    const isInspected =
                      inlineChainInspection?.ticketId === ticket.id &&
                      inlineChainInspection?.sourceIdx === idx &&
                      inlineChainInspection?.queriedName === nodeName;
                    const isAnalyzedRootNode = nodeIdx === 0;
                    return (
                      <React.Fragment key={nodeIdx}>
                        <button
                          type="button"
                          onClick={() =>
                            handleInspectChainNodeInAdam(
                              ticket.id,
                              idx,
                              nodeName,
                              [
                                ...displayChain.slice(nodeIdx + 1),
                                ticket.subRootName,
                                ticket.motherTribeName,
                              ].filter(Boolean)
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                            isInspected
                              ? 'bg-[#FFFFFF] text-[#D97757] border-[#D97757] ring-2 ring-[#D97757]/40 shadow-2xs font-extrabold'
                              : isAnalyzedRootNode
                              ? 'bg-[#FFFFFF] text-[#D97757] border-[#D97757] hover:border-[#D97757] font-extrabold'
                              : 'bg-[#FAF7F2] hover:bg-[#E8DED2] text-[#1F1F1C] border-[#D8C7B2]'
                          }`}
                        >
                          <span>{nodeName}</span>
                          <span className="text-[10px] font-normal text-[#D97757]">
                            🔍
                          </span>
                        </button>
                        {nodeIdx < visibleChain.length - 1 && (
                          <span className="text-[#D97757] text-xs font-bold px-0.5">
                            ←
                          </span>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {needsTruncation && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedEvidenceChainByKey((prev) => ({
                          ...prev,
                          [chainExpandKey]: !prev[chainExpandKey],
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#FAF3EC] hover:bg-[#F3E2D5] border border-[#D97757]/55 text-[#D97757] text-[11px] font-display font-extrabold cursor-pointer transition-colors tabular-nums"
                    >
                      {isChainExpanded
                        ? 'طيّ السلسلة'
                        : `عرض كامل السلسلة (${displayChain.length})`}
                    </button>
                  )}
                </div>
              );
            })()}
          </div>

          {inlineChainInspection &&
            inlineChainInspection.ticketId === ticket.id &&
            inlineChainInspection.sourceIdx === idx && (
              <div className="mt-3 p-3.5 rounded-xl border text-xs bg-[#F5F1E8] text-[#D97757] border-[#D97757]/70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold">
                    {inlineChainInspection.foundInAdam &&
                    inlineChainInspection.matchedNode ? (
                      <span>
                        ✓ العقدة «{inlineChainInspection.queriedName}» مفهرسة
                        في شجرة آدم ({inlineChainInspection.matchedNode.arc_code} —{' '}
                        {inlineChainInspection.matchedNode.node_id})
                      </span>
                    ) : (
                      <span>
                        العقدة «{inlineChainInspection.queriedName}» غير
                        مفهرسة بعد في شجرة آدم — جاهزة للإدراج والربط المباشر
                      </span>
                    )}
                  </div>

                  {inlineChainInspection.foundInAdam &&
                    inlineChainInspection.matchedNode && (
                      <button
                        type="button"
                        onClick={() => {
                          setAdamDiffDrawerState({
                            isOpen: true,
                            queriedName: inlineChainInspection.queriedName,
                            matchedNode: inlineChainInspection.matchedNode,
                            ticket,
                          });
                        }}
                        className="px-3 py-1 rounded-lg bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8] text-[11px] font-bold cursor-pointer transition-all shadow-2xs"
                      >
                        🌳 استعراض موقع الالتقاء في شجرة آدم
                      </button>
                    )}
                </div>

                {inlineChainInspection.foundInAdam &&
                  inlineChainInspection.adamChainPreview.length > 0 && (
                    <p className="text-[11px] text-[#1F1F1C] mt-1.5 font-mono">
                      الاتصال في شجرة آدم:{' '}
                      {inlineChainInspection.adamChainPreview.join(' ← ')}
                    </p>
                  )}
              </div>
            )}

          <div className="mt-3 pt-2 border-t border-[#D8C7B2]">
            <input
              type="text"
              value={sourceResearcherNotes[noteKey] || ''}
              onChange={(e) =>
                setSourceResearcherNotes((prev) => ({
                  ...prev,
                  [noteKey]: e.target.value,
                }))
              }
              placeholder="ملاحظة الباحث التحقيقية على هذه الرواية (اختياري)..."
              className="w-full px-3 py-1.5 rounded-lg border border-[#D8C7B2] bg-[#F5F1E8] text-xs focus:outline-none focus:border-[#D97757]"
            />
          </div>
        </div>
      );
    };

    const WORKFLOW_STEPS = [
      {
        step: 1 as const,
        shortTitle: 'الفحص والأدلة المرجعية',
        title: '1. الفحص والأدلة المرجعية',
        sub: `${allTicketEvidence.length} مصادر مرصودة`,
        done: allTicketEvidence.length > 0,
      },
      {
        step: 2 as const,
        shortTitle: 'هندسة العمود وجسر شجرة آدم',
        title: '2. هندسة العمود وجسر شجرة آدم',
        sub: isBridgeConnected
          ? 'متصل بشجرة آدم ✓'
          : `${liveNodes.length} محطات في السلسلة`,
        done: isBridgeConnected,
      },
      {
        step: 3 as const,
        shortTitle: 'إثراء العقدة والمصادر الهامشية',
        title: '3. إثراء العقدة والمصادر الهامشية',
        sub: `المصادر (${activeSourceIndices.length}) · الهامش (${verifiedLeadsCount}/${extractedLeads.length})`,
        done: isStation2Completed && isStation3Completed,
      },
      {
        step: 4 as const,
        shortTitle: 'المعاينة النهائية والاعتماد',
        title: '4. المعاينة النهائية والاعتماد',
        sub: 'معاينة العمود النهائي',
        done:
          ticket.status === 'CLOSED_AND_ENRICHED' ||
          ticket.status === 'merged_closed',
      },
    ];

    const prevStepItem =
      activeTicketWorkflowStep > 1
        ? WORKFLOW_STEPS.find((s) => s.step === activeTicketWorkflowStep - 1)
        : null;
    const nextStepItem =
      activeTicketWorkflowStep < 4
        ? WORKFLOW_STEPS.find((s) => s.step === activeTicketWorkflowStep + 1)
        : null;

    return (
      <div
        data-testid="gamified-ticket-operations-workspace"
        className="space-y-4 relative"
      >
        {/* =========================================================
            GUIDED 4-STEP WORKFLOW STEPPER BAR (Strict Single Active Step Default)
        ========================================================= */}
        <div className="rounded-2xl bg-[#FAF7F2] text-[#1F1F1C] p-3.5 space-y-2.5 border border-[#D8C7B2]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h4 className="text-xs sm:text-sm font-extrabold font-display text-[#1F1F1C]">
                مراحل معالجة البحث وتوثيق النسب
              </h4>
              <span
                data-testid="quest-progress-percentage"
                className="px-2.5 py-0.5 rounded-lg bg-[#D97757]/12 border border-[#D97757]/35 text-[#D97757] font-mono text-[11px] font-extrabold tabular-nums"
              >
                {questProgressPercent}% مكتمل
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowAllWorkflowStepsAtOnce((prev) => !prev)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                showAllWorkflowStepsAtOnce
                  ? 'bg-[#1F1F1C] text-[#FAF7F2] border-[#1F1F1C]'
                  : 'bg-[#F5F1E8] hover:bg-[#E8DED2] border-[#D8C7B2] text-[#1F1F1C]/75'
              }`}
            >
              {showAllWorkflowStepsAtOnce ? 'العودة لعرض المرحلة النشطة' : 'عرض شامل'}
            </button>
          </div>

          {/* 4-STEP SEQUENTIAL WORKFLOW TABS BAR */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {WORKFLOW_STEPS.map((tabItem) => {
              const isCurrent =
                !showAllWorkflowStepsAtOnce &&
                activeTicketWorkflowStep === tabItem.step;
              return (
                <button
                  key={tabItem.step}
                  type="button"
                  data-testid={`workflow-tab-${tabItem.step}-btn`}
                  onClick={() => {
                    setShowAllWorkflowStepsAtOnce(false);
                    setActiveTicketWorkflowStep(tabItem.step);
                  }}
                  className={`rounded-xl px-3 py-2 border text-right transition-all cursor-pointer flex flex-col justify-between gap-0.5 ${
                    isCurrent
                      ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757] shadow-xs'
                      : 'bg-[#FFFFFF] border-[#D8C7B2] text-[#1F1F1C] hover:bg-[#F5F1E8] hover:border-[#D97757]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-extrabold leading-snug">
                      {tabItem.title}
                    </span>
                    {tabItem.done && (
                      <span
                        className={`text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded shrink-0 ${
                          isCurrent
                            ? 'bg-[#F5F1E8] text-[#D97757]'
                            : 'bg-[#EDF5F0] text-[#2E5239] border border-[#2E5239]/25'
                        }`}
                      >
                        ✓
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[10.5px] tabular-nums ${
                      isCurrent
                        ? 'text-[#F5F1E8]/95 font-bold'
                        : 'text-[#1F1F1C]/65 font-medium'
                    }`}
                  >
                    {tabItem.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ===================================================================
            WORKFLOW TAB 1: [1. الفحص والأدلة المرجعية]
            Front & Center: Sources & Narratives — Followed by 2 Collapsed Accordions
        =================================================================== */}
        <div
          data-testid="workflow-step-1-panel"
          className={
            activeTicketWorkflowStep === 1 || showAllWorkflowStepsAtOnce
              ? 'block space-y-4'
              : 'hidden'
          }
        >
          {/* 1A (PRIMARY FOCUS): مصفوفة تفكيك ومقارنة المصادر والروايات */}
          <div
            data-testid="lake2-corroborating-alpha-sources"
            className="space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold font-display text-[#1F1F1C]">
                المصادر والروايات المرصودة ({allTicketEvidence.length} مصادر)
              </h4>
              <span className="px-3 py-1 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] text-xs font-bold text-[#D97757] tabular-nums">
                المصادر المعتمدة للتوثيق:{' '}
                {getTicketIncludedIndices(ticket).length} من{' '}
                {allTicketEvidence.length}
              </span>
            </div>

            {/* GROUP 1: مراجع مسار التوافق الأساسي */}
            <div className="rounded-2xl border border-[#D97757]/55 bg-[#FAF7F2] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-extrabold font-display text-[#1F1F1C]">
                  مراجع مسار التوافق الأساسي
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-[#D97757] text-[#F5F1E8] text-[11px] font-bold tabular-nums">
                  {winnerItems.length} مصادر متفقة
                </span>
              </div>
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {winnerItems.map(({ ev, originalIdx }) =>
                  renderEvidenceCard(ev, originalIdx)
                )}
              </div>
            </div>

            {/* GROUP 2: روايات وسجلات أخرى لنفس الاسم للمقارنة والتحقيق */}
            {competingItems.length > 0 && (
              <div className="rounded-2xl border border-[#D8C7B2] bg-[#FAF7F2] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-extrabold font-display text-[#D97757]">
                    روايات أخرى لنفس الاسم للمقارنة والتحقيق
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-[#D97757] text-[11px] font-bold tabular-nums">
                    {competingItems.length} روايات موازية
                  </span>
                </div>
                <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
                  {competingItems.map(({ ev, originalIdx }) =>
                    renderEvidenceCard(ev, originalIdx)
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 1B: روافد البحيرة الثالثة والمشاريع الخاصة */}
          {ticket.lake3UnlinkedProjects &&
            ticket.lake3UnlinkedProjects.length > 0 && (
              <div
                data-testid="lake3-unlinked-projects"
                className="rounded-2xl border border-[#D8C7B2] bg-[#FAF7F2] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs sm:text-sm font-bold font-display text-[#1F1F1C]">
                    سجلات استئناسية داعمة من المشاريع الخاصة ({ticket.lake3UnlinkedProjects.length})
                  </h4>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {ticket.lake3UnlinkedProjects.map((rec) => {
                    const isAttached = (
                      includedLake3IdsByTicket[ticket.id] || []
                    ).includes(rec.record_id);
                    return (
                      <div
                        key={rec.record_id}
                        className={`rounded-xl border p-3.5 space-y-1.5 transition-all ${
                          isAttached
                            ? 'bg-[#FFFFFF] border-[#D97757]'
                            : 'bg-[#FFFFFF] border-[#D8C7B2]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-[#1F1F1C]">
                              {rec.project_source}
                            </span>
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#D8C7B2] text-[#D97757]">
                              {rec.family_or_tribe_name}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const parsedL3 = parseAndNormalizeSourceCitation(
                                  rec.project_source
                                );
                                setSourceInspectorState({
                                  isOpen: true,
                                  source: {
                                    alpha_id: `lake3-${rec.record_id}`,
                                    record_name: rec.family_or_tribe_name,
                                    source_book: parsedL3.cleanBookTitle,
                                    volume: parsedL3.volume || undefined,
                                    page: parsedL3.page || undefined,
                                    project_title: rec.project_source,
                                    locations: rec.locations || null,
                                    raw_text: rec.snippet,
                                    priority_tier: 'PRIORITY_2_GENERAL_BOOK',
                                  },
                                  sourceIndex: 0,
                                  ticket,
                                  readOnlyPreviewMode: false,
                                });
                              }}
                              className="px-3 py-1 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D97757]/60 text-[#1F1F1C] text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all"
                            >
                              <BookOpen className="w-3.5 h-3.5 text-[#D97757]" />
                              <span>📖 فتح ومعاينة المصدر</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                toggleLake3RecordInclusion(
                                  ticket.id,
                                  rec.record_id
                                )
                              }
                              className="px-3 py-1 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-[11px] font-bold cursor-pointer transition-all"
                            >
                              {isAttached
                                ? '✓ تم الإلحاق بالمصادر المعتمدة'
                                : '+ إلحاق بالمصادر المعتمدة'}
                            </button>
                          </div>
                        </div>
                        <p className="text-xs text-[#1F1F1C] leading-relaxed">
                          {rec.snippet}
                        </p>
                        {rec.locations && (
                          <p className="text-[11px] text-[#1F1F1C]/70">
                            📍 المواضع المذكورة: {rec.locations}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          {/* 1C: COLLAPSED ACCORDION 1 — بوصلة الاستقصاء العميق (ترشيح مصادر إضافية) */}
          {step1DeepCompassSlot && (
            <div
              data-testid="step1-deep-compass-accordion"
              className="rounded-2xl border border-[#D8C7B2] bg-[#FAF7F2] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setIsDeepCompassAccordionOpen((prev) => !prev)}
                className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-right hover:bg-[#EFE7DA]/65 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[#D97757]/12 border border-[#D97757]/30 text-[#D97757] flex items-center justify-center shrink-0">
                    <Compass className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="text-xs sm:text-sm font-display font-extrabold text-[#1F1F1C] block">
                      بوصلة الاستقصاء العميق (ترشيح مصادر إضافية ومقارنة المسارات)
                    </span>
                    <span className="text-[11px] text-[#1F1F1C]/65">
                      افتح لترشيح كتب مرجعية إضافية أو اختبار مسارات نسبية بديلة
                    </span>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] text-[#D97757] text-xs font-extrabold inline-flex items-center gap-1 shrink-0">
                  <span>{isDeepCompassAccordionOpen ? 'طيّ البوصلة' : 'فتح البوصلة'}</span>
                  {isDeepCompassAccordionOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </button>

              {isDeepCompassAccordionOpen && (
                <div className="p-4 pt-3 border-t border-[#D8C7B2] space-y-4 bg-[#F5F1E8]/60">
                  {step1DeepCompassSlot}
                </div>
              )}
            </div>
          )}

          {/* 1D: COLLAPSED ACCORDION 2 — تفاصيل التشخيص الآلي ومصفوفة التوافق (كشّاف الأنساب) */}
          <div
            data-testid="embedded-diagnostic-drawer"
            className="rounded-2xl border border-[#D8C7B2] bg-[#FAF7F2] text-[#1F1F1C] overflow-hidden"
          >
            <button
              type="button"
              data-testid="toggle-embedded-diagnostic-drawer-btn"
              onClick={() => setIsDiagnosticDrawerOpen((prev) => !prev)}
              className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-right hover:bg-[#EFE7DA]/65 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#F5F1E8] p-0.5 border border-[#D97757] shrink-0 flex items-center justify-center overflow-hidden">
                  <img
                    src="/assets/aistudio/Logo_Boslet_Alansab_8349b12d.jpg"
                    alt="كشّاف الأنساب"
                    className="w-full h-full object-cover rounded-full"
                  />
                </div>
                <div className="min-w-0">
                  <span className="text-xs sm:text-sm font-display font-extrabold text-[#1F1F1C] block">
                    تفاصيل التشخيص الآلي ومصفوفة التوافق (كشّاف الأنساب)
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#1F1F1C]/65 tabular-nums">
                    <span>
                      المصادر الخام: <strong className="text-[#D97757]">{diagnosticCtx.rawSourcesCount}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#D97757] font-bold">
                      عقدتا الجذر: {diagnosticCtx.rootBranchB2} ← {diagnosticCtx.rootTribeB0}
                    </span>
                  </div>
                </div>
              </div>

              <span className="px-3 py-1 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] text-[#D97757] text-xs font-extrabold inline-flex items-center gap-1 shrink-0">
                <span>
                  {isDiagnosticDrawerOpen ? 'طيّ التشخيص' : 'عرض التشخيص والمصفوفة'}
                </span>
                {isDiagnosticDrawerOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>

            {isDiagnosticDrawerOpen && (
              <div className="p-4 border-t border-[#D8C7B2] space-y-4 bg-[#F5F1E8]/60">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* 1. Raw Sources Summary inside Drawer (5 cols) */}
                  <div className="lg:col-span-5 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] p-3.5 space-y-2.5">
                    <h5 className="text-xs font-extrabold font-display text-[#D97757]">
                      ملخص المصادر الخام المرصودة ({allTicketEvidence.length})
                    </h5>
                    {allTicketEvidence.length === 0 ? (
                      <div className="rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] p-2.5 text-[11px] font-bold text-[#D97757]">
                        بحث عميل بدون تطابق مباشر في المعاجم الحالية — موجه للتحقيق المعمق.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {allTicketEvidence.map((ev, eIdx) => {
                          const lakeBadge = resolveResearcherDataLakeBadge(ev);
                          const rawChainTokens = extractRawRecordAncestors(ev);
                          return (
                            <div
                              key={ev.alpha_id || eIdx}
                              className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-2.5 space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <span className="px-2 py-0.5 rounded bg-[#FFFFFF] border border-[#D8C7B2] text-[#D97757] text-[10px] font-bold">
                                  {formatAlphaReferenceBadge(ev)}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${lakeBadge.colorClass}`}
                                >
                                  {lakeBadge.tag}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#1F1F1C] font-bold leading-relaxed">
                                {rawChainTokens.join(' ← ')}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 2. Pipeline Audit inside Drawer (7 cols) */}
                  <div className="lg:col-span-7 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="text-xs font-extrabold font-display text-[#D97757]">
                        سجل خطوات المعالجة والتحقق
                      </h5>
                      <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#D8C7B2] text-[#D97757] font-mono text-[10px] font-bold">
                        {diagnosticCtx.rootBranchB2} ← {diagnosticCtx.rootTribeB0}
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-[11px] text-[#1F1F1C] max-h-56 overflow-y-auto pr-1">
                      {diagnosticCtx.pipelineAuditBullets.map((b, bIdx) => (
                        <li
                          key={bIdx}
                          className="flex items-start gap-2 bg-[#FAF7F2] rounded-lg px-2.5 py-1.5 border border-[#D8C7B2]"
                        >
                          <span className="shrink-0">{b.icon}</span>
                          <div>
                            <strong className="text-[#D97757]">{b.title}:</strong>{' '}
                            <span>{b.detail}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Research Hypotheses inside Diagnostic Accordion */}
                <div
                  data-testid="section1-ai-research-hypothesis-and-bridge"
                  className="rounded-xl border border-[#D8C7B2] bg-[#FFFFFF] p-3.5 space-y-2"
                >
                  <h4 className="text-xs font-extrabold font-display text-[#D97757]">
                    خلاصة القرائن الاستدلالية للباحث
                  </h4>
                  <div className="space-y-1.5">
                    {hypotheses.map((hyp, hIdx) => (
                      <div
                        key={hIdx}
                        className="rounded-lg bg-[#FAF7F2] border border-[#D8C7B2]/80 px-3 py-2 text-xs text-[#1F1F1C] leading-relaxed font-medium"
                      >
                        {hyp}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Consensus Winner & Competing Paths Matrix inside Diagnostic Accordion */}
                {renderConsensusAndCompetingPathsMatrix(
                  ticket.familyName,
                  ticket.corroboratingEvidence,
                  'ticket_inbox'
                )}
              </div>
            )}
          </div>
        </div>

        {/* ===================================================================
            WORKFLOW TAB 2: [2. هندسة العمود وجسر شجرة آدم]
            2-Column Compact Station Grid + Adam Bridge Card (Zero Duplicate Graft Panel)
        =================================================================== */}
        <div
          data-testid="workflow-step-2-panel"
          className={
            activeTicketWorkflowStep === 2 || showAllWorkflowStepsAtOnce
              ? 'block space-y-4'
              : 'hidden'
          }
        >
          <div
            data-testid="workspace-station-1-lego-chain-builder"
            className="rounded-2xl border border-[#D8C7B2] bg-[#FAF7F2] p-4 sm:p-5 space-y-4"
          >
            {/* Header + Add Station CTA */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C7B2] pb-3">
              <div>
                <h5 className="text-sm font-extrabold font-display text-[#1F1F1C]">
                  هندسة عمود النسب وجسر شجرة آدم
                </h5>
                <p className="text-[11px] text-[#1F1F1C]/70">
                  عدّل اسم أي محطة أو رتبتها الهيكلية ونوع الرابط (بن / من)، أو أضف محطات جديدة بشبكة مدمجة
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] text-[#D97757] text-xs font-bold tabular-nums">
                  {liveNodes.length} محطات
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextNodes: ExtractableLineageNode[] = [
                      ...liveNodes,
                      {
                        id: `node-manual-${Date.now()}`,
                        name: 'جد / بطن جديد',
                        nodeCode: 'B1',
                        relationType: 'aan',
                        region: ticket.locationLabel,
                      },
                    ];
                    setLivePreviewNodesByTicket((prev) => ({
                      ...prev,
                      [ticket.id]: nextNodes,
                    }));
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>محطة جديدة</span>
                </button>
              </div>
            </div>

            {/* Quick Add Input & Suggestions Bar (Placed cleanly at TOP of Station Grid) */}
            <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-[240px]">
                <input
                  type="text"
                  value={quickAncestorInputByTicket[ticket.id] || ''}
                  onChange={(e) =>
                    setQuickAncestorInputByTicket((prev) => ({
                      ...prev,
                      [ticket.id]: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleQuickAddChipToChain(
                        quickAncestorInputByTicket[ticket.id] || ''
                      );
                    }
                  }}
                  placeholder="+ اكتب اسم جد واضغط Enter لإدراجه في السلسلة..."
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-[#D8C7B2] bg-[#FFFFFF] text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleQuickAddChipToChain(
                      quickAncestorInputByTicket[ticket.id] || ''
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  إدراج في السلسلة
                </button>
              </div>

              {lake3SuggestionNames.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-[#1F1F1C]/70">
                    مقترحات سريعة:
                  </span>
                  {lake3SuggestionNames.map((sugName, sIdx) => (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => handleQuickAddChipToChain(sugName)}
                      className="px-2 py-0.5 rounded-lg bg-[#FFFFFF] hover:bg-[#EFE7DA] border border-[#D8C7B2] text-[#D97757] text-[11px] font-bold cursor-pointer transition-all"
                    >
                      + {sugName}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 2-COLUMN COMPACT STATION GRID (Cuts 33-row vertical stack by >50%) */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 max-h-[520px] overflow-y-auto pr-1">
              {liveNodes.map((node, nIdx) => (
                <div
                  key={node.id || nIdx}
                  data-testid={`lego-chain-chip-${nIdx}`}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-[#D8C7B2] bg-[#FFFFFF] text-[#1F1F1C] text-xs font-bold shadow-[0_1px_4px_rgba(31,31,28,0.04)] hover:border-[#D97757]/70 transition-colors"
                >
                  <span className="w-6 h-6 rounded-lg bg-[#D97757] text-[#F5F1E8] font-mono text-[10.5px] font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                    {nIdx + 1}
                  </span>

                  <input
                    type="text"
                    value={node.name}
                    onChange={(e) =>
                      handleUpdateLivePreviewNode(ticket, nIdx, {
                        name: e.target.value,
                      })
                    }
                    className="flex-1 min-w-[90px] px-2 py-1 rounded-lg border border-[#D8C7B2] bg-[#FAF7F2] text-xs font-extrabold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                  />

                  <select
                    value={node.nodeCode || (nIdx === 0 ? 'FE0' : 'B1')}
                    onChange={(e) =>
                      handleUpdateLivePreviewNode(ticket, nIdx, {
                        nodeCode: e.target.value,
                      })
                    }
                    className="px-1.5 py-1 rounded-lg border border-[#D8C7B2] bg-[#FAF7F2] text-[#D97757] text-[11px] font-bold cursor-pointer max-w-[112px]"
                    title="المستوى الهيكلي للمحطة"
                  >
                    {ARC_CODE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {formatArcCodeWithArabicLabel(opt.value)}
                      </option>
                    ))}
                  </select>

                  <select
                    value={node.relationType}
                    onChange={(e) =>
                      handleUpdateLivePreviewNode(ticket, nIdx, {
                        relationType: e.target.value as 'bin' | 'aan',
                      })
                    }
                    className="px-1.5 py-1 rounded-lg border border-[#D8C7B2] bg-[#FAF7F2] text-[#1F1F1C] text-[11px] font-bold cursor-pointer shrink-0"
                    title="نوع الرابط النسبي"
                  >
                    <option value="bin">بن</option>
                    <option value="aan">من</option>
                  </select>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {nIdx > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleMoveLivePreviewNode(ticket, nIdx, 'up')
                        }
                        className="w-6 h-6 rounded-md bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2]/70 text-[#1F1F1C] text-[11px] flex items-center justify-center cursor-pointer"
                        title="تقديم المحطة"
                      >
                        ↑
                      </button>
                    )}
                    {nIdx < liveNodes.length - 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleMoveLivePreviewNode(ticket, nIdx, 'down')
                        }
                        className="w-6 h-6 rounded-md bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2]/70 text-[#1F1F1C] text-[11px] flex items-center justify-center cursor-pointer"
                        title="تأخير المحطة"
                      >
                        ↓
                      </button>
                    )}
                    {liveNodes.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          handleRemoveLivePreviewNode(ticket, nIdx)
                        }
                        className="w-6 h-6 rounded-md bg-[#FDF3EF] hover:bg-[#D97757] text-[#D97757] hover:text-[#F5F1E8] border border-[#D97757]/35 flex items-center justify-center text-xs font-extrabold cursor-pointer transition-colors"
                        title="حذف هذه العقدة من السلسلة"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Unified Adam Tree Bridge & Instant Search Panel (No Duplicate Graft Panel) */}
            <div
              data-testid="lake1-suggested-adam-bridge"
              className="rounded-2xl border border-[#D97757]/55 bg-[#FFFFFF] text-[#1F1F1C] p-4 sm:p-5 shadow-2xs space-y-3.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF3EC] border border-[#D97757]/40 text-[#D97757] text-[11px] font-bold">
                      جسر شجرة آدم المقترح
                    </span>
                    {ticket.suggestedAdamBridge && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] text-[#D97757] font-mono text-[11px] font-bold">
                        العقدة #{ticket.suggestedAdamBridge.adam_node_id} (
                        {ticket.suggestedAdamBridge.matched_station_name})
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm sm:text-base font-extrabold font-display text-[#1F1F1C]">
                    نقطة الالتقاء في شجرة آدم والاتصال الكامل حتى آدم عليه السلام
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const targetName =
                        ticket.suggestedAdamBridge?.adam_node_name ||
                        ticket.motherTribeName ||
                        liveNodes[liveNodes.length - 1]?.name ||
                        ticket.familyName;
                      const matchRes = inspectNameInAdamMasterTree(
                        targetName,
                        adamGraphNodes
                      );
                      setAdamDiffDrawerState({
                        isOpen: true,
                        queriedName: targetName,
                        matchedNode: matchRes.matchedNode,
                        ticket,
                      });
                    }}
                    className="px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D97757] text-[#D97757] text-xs font-extrabold cursor-pointer transition-all inline-flex items-center gap-1.5"
                  >
                    <span>🌳 استعراض موقع الالتقاء في شجرة آدم</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowAllWorkflowStepsAtOnce(false);
                      setActiveTicketWorkflowStep(4);
                    }}
                    className="px-3 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold cursor-pointer transition-all inline-flex items-center gap-1.5"
                  >
                    <span>معاينة التحام السلسلة بشجرة آدم</span>
                  </button>

                  <button
                    type="button"
                    data-testid="station1-connect-adam-bridge-btn"
                    onClick={() => {
                      const bridgePreview =
                        appliedAdamBridgeByTicket[ticket.id] ||
                        ticket.suggestedAdamBridge?.adam_chain_preview ||
                        activeBridgePreview;
                      setAppliedAdamBridgeByTicket((prev) => ({
                        ...prev,
                        [ticket.id]: bridgePreview,
                      }));
                      showToast(
                        `تم اعتماد ووصل أعلى السلسلة (${
                          liveNodes[liveNodes.length - 1]?.name ||
                          ticket.familyName
                        }) بشجرة آدم بنجاح ✓`
                      );
                    }}
                    className="px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-extrabold cursor-pointer transition-all inline-flex items-center gap-1.5 shadow-2xs"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {isBridgeConnected
                        ? '✓ تم وصل السلسلة بشجرة آدم'
                        : 'اعتماد ووصل السلسلة بشجرة آدم'}
                    </span>
                  </button>
                </div>
              </div>

              {ticket.suggestedAdamBridge && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-3">
                    <span className="text-[#1F1F1C]/65 block text-[11px]">
                      المحطة المطابقة من عمود العائلة:
                    </span>
                    <span className="font-extrabold text-[#D97757] text-sm">
                      {ticket.suggestedAdamBridge.matched_station_name}
                    </span>
                  </div>

                  <div className="sm:col-span-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-3">
                    <span className="text-[#1F1F1C]/65 block text-[11px]">
                      عقدة شجرة آدم المكتشفة وسلسلة اتصالها المباشر:
                    </span>
                    <span className="font-mono font-bold text-[#1F1F1C] text-xs">
                      {ticket.suggestedAdamBridge.adam_node_id}:{' '}
                      {ticket.suggestedAdamBridge.adam_chain_preview}
                    </span>
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-3 text-xs space-y-1">
                <span className="text-[#D97757] font-bold block">
                  الاتصال الكامل حتى آدم عليه السلام:
                </span>
                <p className="text-[#1F1F1C] font-mono leading-relaxed">
                  {liveNodes.map((n) => n.name).join(' ← ')} ←{' '}
                  <strong className="text-[#D97757]">
                    {activeBridgePreview}
                  </strong>
                </p>
              </div>

              <div className="pt-2 border-t border-[#EAE0D2] flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={quickAdamBridgeSearchByTicket[ticket.id] || ''}
                  onChange={(e) =>
                    setQuickAdamBridgeSearchByTicket((prev) => ({
                      ...prev,
                      [ticket.id]: e.target.value,
                    }))
                  }
                  placeholder="🔍 أو ابحث عن عقدة أخرى في شجرة آدم للربط المباشر..."
                  className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#D8C7B2] text-[#1F1F1C] placeholder:text-[#1F1F1C]/60 text-xs focus:outline-none focus:border-[#D97757] w-full sm:w-80"
                />
                {quickAdamMatches.map((mNode) => (
                  <button
                    key={mNode.node_id}
                    type="button"
                    onClick={() => {
                      const inspected = inspectNameInAdamMasterTree(
                        mNode.name,
                        adamGraphNodes
                      );
                      const chainText = [
                        mNode.name,
                        ...inspected.ancestorsUpToAdam.map((a) => a.name),
                      ].join(' ← ');
                      setAppliedAdamBridgeByTicket((prev) => ({
                        ...prev,
                        [ticket.id]: chainText,
                      }));
                      setQuickAdamBridgeSearchByTicket((prev) => ({
                        ...prev,
                        [ticket.id]: '',
                      }));
                      showToast(
                        `تم ربط السلسلة بعقدة شجرة آدم: ${mNode.name} (#${mNode.node_id}) ✓`
                      );
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] text-[11px] font-bold cursor-pointer"
                  >
                    ربط بـ {mNode.name} ({mNode.arc_code})
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ===================================================================
            WORKFLOW TAB 3: [3. إثراء العقدة والمصادر الهامشية]
            Balanced 2-Column Side-by-Side Layout with Scroll-Capped Pill Lists
        =================================================================== */}
        <div
          data-testid="workflow-step-3-panel"
          className={
            activeTicketWorkflowStep === 3 || showAllWorkflowStepsAtOnce
              ? 'block space-y-4'
              : 'hidden'
          }
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* RIGHT COLUMN: STATION 2 — NODE ENRICHMENT */}
            <div
              data-testid="workspace-station-2-node-enrichment"
              className="rounded-2xl border border-[#D8C7B2] bg-[#FAF7F2] p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C7B2] pb-3">
                <h5 className="text-sm font-extrabold font-display text-[#1F1F1C]">
                  إثراء العقدة بالمصادر والفروع والمواضع
                </h5>

                <button
                  type="button"
                  data-testid="station2-approve-enrichment-btn"
                  onClick={() => {
                    setStation2ApprovedByTicket((prev) => ({
                      ...prev,
                      [ticket.id]: true,
                    }));
                    setEnrichmentBranchesInput(activeBranchPills.join('، '));
                    setEnrichmentLocationsInput(activeLocationPills.join('، '));
                    showToast(
                      `تم اعتماد إثراء العقدة بـ (${activeSourceIndices.length}) مصادر أساسية و(${activeBranchPills.length}) فروع و(${activeLocationPills.length}) مواضع جغرافية ✓`
                    );
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-extrabold cursor-pointer transition-all shadow-2xs"
                >
                  {isStation2Completed
                    ? '✓ تم اعتماد عناصر الإثراء'
                    : 'اعتماد عناصر الإثراء المفعّلة'}
                </button>
              </div>

              <div className="space-y-3">
                <div className="rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] p-3 space-y-2">
                  <span className="text-xs font-extrabold text-[#1F1F1C] block tabular-nums">
                    المصادر الأساسية ({activeSourceIndices.length}/
                    {allTicketEvidence.length}):
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {allTicketEvidence.map((ev, idx) => {
                      const isSelected = activeSourceIndices.includes(idx);
                      return (
                        <button
                          key={ev.alpha_id || idx}
                          type="button"
                          onClick={() => toggleSourceInclusion(ticket, idx)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-all text-right ${
                            isSelected
                              ? 'bg-[#FAF3EC] border-[#D97757] text-[#D97757]'
                              : 'bg-[#FAF7F2] border-[#D8C7B2] text-[#1F1F1C]/70'
                          }`}
                        >
                          {isSelected ? '✓ ' : '+ '}
                          {formatCompactSourceBracket(ev)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] p-3 space-y-2">
                    <span className="text-xs font-extrabold text-[#1F1F1C] block tabular-nums">
                      الفروع الأبناء المستخرجة ({activeBranchPills.length}):
                    </span>
                    {allCandidateBranches.length === 0 ? (
                      <span className="text-[11px] text-[#1F1F1C]/65 block">
                        لا توجد فروع فرعية إضافية مسجلة في النص الخام
                      </span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 max-h-64 overflow-y-auto pr-1">
                        {allCandidateBranches.map((br, bIdx) => {
                          const isSelected = activeBranchPills.includes(br);
                          return (
                            <button
                              key={bIdx}
                              type="button"
                              onClick={() => {
                                const next = isSelected
                                  ? activeBranchPills.filter(
                                      (item) => item !== br
                                    )
                                  : [...activeBranchPills, br];
                                setSelectedBranchPillsByTicket((prev) => ({
                                  ...prev,
                                  [ticket.id]: next,
                                }));
                                setEnrichmentBranchesInput(next.join('، '));
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-all ${
                                isSelected
                                  ? 'bg-[#FAF3EC] border-[#D97757] text-[#D97757]'
                                  : 'bg-[#FAF7F2] border-[#D8C7B2] text-[#1F1F1C]/70'
                              }`}
                            >
                              {isSelected ? '✓ ' : '+ '}
                              {br}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] p-3 space-y-2">
                    <span className="text-xs font-extrabold text-[#1F1F1C] block tabular-nums">
                      المواضع الجغرافية ({activeLocationPills.length}):
                    </span>
                    <div className="flex flex-wrap gap-1.5 max-h-64 overflow-y-auto pr-1">
                      {allCandidateLocations.map((loc, lIdx) => {
                        const isSelected = activeLocationPills.includes(loc);
                        return (
                          <button
                            key={lIdx}
                            type="button"
                            onClick={() => {
                              const next = isSelected
                                ? activeLocationPills.filter(
                                    (item) => item !== loc
                                  )
                                : [...activeLocationPills, loc];
                              setSelectedLocationPillsByTicket((prev) => ({
                                ...prev,
                                [ticket.id]: next,
                              }));
                              setEnrichmentLocationsInput(next.join('، '));
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-all ${
                              isSelected
                                ? 'bg-[#FAF3EC] border-[#D97757] text-[#D97757]'
                                : 'bg-[#FAF7F2] border-[#D8C7B2] text-[#1F1F1C]/70'
                            }`}
                          >
                            {isSelected ? '✓ 📍 ' : '+ 📍 '}
                            {loc}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Extra Enrichment Fields */}
                <div className="bg-[#FFFFFF] rounded-xl border border-[#D8C7B2] p-3.5 space-y-2">
                  <h5 className="text-xs font-extrabold text-[#1F1F1C]">
                    بيانات الإثراء الإضافية للسجل (فروع شقيقة، أعلام، انتشار جغرافي):
                  </h5>
                  <div className="grid grid-cols-1 gap-2">
                    <input
                      type="text"
                      value={enrichmentBranchesInput}
                      onChange={(e) =>
                        setEnrichmentBranchesInput(e.target.value)
                      }
                      placeholder="فروع شقيقة (مفصولة بفاصلة)..."
                      className="px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] text-xs font-bold focus:outline-none focus:border-[#D97757]"
                    />
                    <input
                      type="text"
                      value={enrichmentNotablesInput}
                      onChange={(e) =>
                        setEnrichmentNotablesInput(e.target.value)
                      }
                      placeholder="أعلام وشخصيات بارزة..."
                      className="px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] text-xs font-bold focus:outline-none focus:border-[#D97757]"
                    />
                    <input
                      type="text"
                      value={enrichmentLocationsInput}
                      onChange={(e) =>
                        setEnrichmentLocationsInput(e.target.value)
                      }
                      placeholder="الانتشار الجغرافي الإضافي..."
                      className="px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] text-xs font-bold focus:outline-none focus:border-[#D97757]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* LEFT COLUMN: STATION 3 — SECONDARY SOURCES & ADAM PRIME SYNC */}
            <div
              data-testid="workspace-station-3-secondary-sources-adam-prime"
              className="rounded-2xl border border-[#D8C7B2] bg-[#FAF7F2] p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C7B2] pb-3">
                <h5 className="text-sm font-extrabold font-display text-[#1F1F1C]">
                  توثيق المصادر الإضافية والهامشية
                </h5>

                <span className="px-3 py-1 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] text-[#D97757] text-xs font-bold tabular-nums">
                  الموثق: {verifiedLeadsCount} من {extractedLeads.length}
                </span>
              </div>

              {extractedLeads.length === 0 ? (
                <div className="rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] p-4 text-xs font-bold text-[#1F1F1C]/65">
                  لا توجد إحالات هامشية معلقة لهذه التذكرة.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 max-h-[600px] overflow-y-auto pr-1">
                  {extractedLeads.map((lead, lIdx) => {
                    const leadKey = `ticket_inbox-${lead.linked_alpha_id}-${lIdx}`;
                    const isVerified =
                      lead.verification_status === 'VERIFIED_ADDON_SOURCE';
                    const currentPrice =
                      addonUnlockPricesByLeadKey[leadKey] ??
                      lead.addon_unlock_price_usd ??
                      2;
                    const autoMatch = resolveAutoMatchedAdamPrimeSource(lead);
                    const chosenId =
                      selectedAdamPrimeIdByLeadKey[leadKey] ||
                      autoMatch.source_id;
                    const isSearchOpen = Boolean(
                      openOneWordSearchByLeadKey[leadKey]
                    );
                    const oneWordQuery = (
                      oneWordQueryByLeadKey[leadKey] || ''
                    ).trim();
                    const compactSearchMatches = oneWordQuery
                      ? adamPrimeRegistryResults
                          .filter(
                            (r) =>
                              normalizeArabic(r.title).includes(
                                normalizeArabic(oneWordQuery)
                              ) ||
                              normalizeArabic(r.author || '').includes(
                                normalizeArabic(oneWordQuery)
                              )
                          )
                          .slice(0, 3)
                      : [];

                    return (
                      <div
                        key={leadKey}
                        data-testid={`ticket-secondary-source-card-${lIdx}`}
                        className={`rounded-2xl border p-3.5 transition-all space-y-3 bg-[#FFFFFF] ${
                          isVerified
                            ? 'border-[#D97757] shadow-2xs'
                            : 'border-[#D8C7B2] hover:border-[#D97757]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs sm:text-sm font-extrabold text-[#1F1F1C]">
                              {lead.extracted_book_title || autoMatch.title}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#D8C7B2] text-[#D97757] font-mono text-[11px] font-bold">
                              ج: {lead.extracted_volume || '—'}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#D8C7B2] text-[#D97757] font-mono text-[11px] font-bold">
                              ص: {lead.extracted_page || '—'}
                            </span>
                          </div>

                          <span
                            className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold border ${
                              isVerified
                                ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757]'
                                : 'bg-[#FAF7F2] text-[#D97757] border-[#D8C7B2]'
                            }`}
                          >
                            {isVerified
                              ? `✓ موثق (${chosenId})`
                              : `معرّف المرجع: ${chosenId}`}
                          </span>
                        </div>

                        {isSearchOpen && (
                          <div className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] p-2.5 flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={oneWordQueryByLeadKey[leadKey] || ''}
                              onChange={(e) =>
                                setOneWordQueryByLeadKey((prev) => ({
                                  ...prev,
                                  [leadKey]: e.target.value,
                                }))
                              }
                              placeholder="ابحث بكلمة واحدة في سجل المراجع الموحد (مثال: النويري، القلقشندي)..."
                              className="px-3 py-1 rounded-lg border border-[#D8C7B2] bg-[#FFFFFF] text-xs font-bold flex-1 min-w-[200px]"
                            />
                            {compactSearchMatches.map((reg) => (
                              <button
                                key={reg.source_id}
                                type="button"
                                onClick={() => {
                                  setSelectedAdamPrimeIdByLeadKey((prev) => ({
                                    ...prev,
                                    [leadKey]: reg.source_id,
                                  }));
                                  setOpenOneWordSearchByLeadKey((prev) => ({
                                    ...prev,
                                    [leadKey]: false,
                                  }));
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#D97757] text-[#F5F1E8] text-[11px] font-bold cursor-pointer"
                              >
                                اختيار [{reg.source_id}] {reg.title}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#EAE0D2]">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[11px] font-bold text-[#1F1F1C]/65 ml-1">
                              سعر الإتاحة:
                            </span>
                            {[
                              { label: 'مجاني', value: 0 },
                              { label: '$1', value: 1 },
                              { label: '$2', value: 2 },
                              { label: '$3', value: 3 },
                            ].map((priceOpt) => {
                              const isSelectedPrice =
                                currentPrice === priceOpt.value;
                              return (
                                <button
                                  key={priceOpt.value}
                                  type="button"
                                  onClick={() =>
                                    setAddonUnlockPricesByLeadKey((prev) => ({
                                      ...prev,
                                      [leadKey]: priceOpt.value,
                                    }))
                                  }
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer transition-all ${
                                    isSelectedPrice
                                      ? 'bg-[#D97757] border-[#D97757] text-[#F5F1E8]'
                                      : 'bg-[#FAF7F2] border-[#D8C7B2] text-[#1F1F1C] hover:bg-[#E8DED2]'
                                  }`}
                                >
                                  {priceOpt.label}
                                </button>
                              );
                            })}

                            <button
                              type="button"
                              onClick={() =>
                                setOpenOneWordSearchByLeadKey((prev) => ({
                                  ...prev,
                                  [leadKey]: !prev[leadKey],
                                }))
                              }
                              className="px-2 py-1 rounded-lg border border-[#D8C7B2] bg-[#FAF7F2] hover:bg-[#E8DED2] text-[11px] text-[#1F1F1C]/75 font-bold cursor-pointer mr-1"
                            >
                              🔍 بحث
                            </button>
                          </div>

                          <button
                            type="button"
                            disabled={verifyingLeadKey === leadKey}
                            onClick={() =>
                              handleVerifyAndAttachOtherSourceLead(
                                lead,
                                leadKey,
                                'ticket_inbox'
                              )
                            }
                            data-testid={`verify-and-attach-btn-${lIdx}`}
                            className="px-3.5 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-extrabold cursor-pointer transition-all inline-flex items-center gap-1.5"
                          >
                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {verifyingLeadKey === leadKey
                                ? 'جارٍ التوثيق...'
                                : isVerified
                                ? `✓ موثق (${
                                    currentPrice === 0
                                      ? 'مجاني'
                                      : `$${currentPrice}`
                                  })`
                                : 'اعتماد وتوثيق المرجع'}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ===================================================================
            WORKFLOW TAB 4: [4. المعاينة النهائية والاعتماد]
            4 KPI Cards + Adam Tree Constitutional Shield + Single Unified Graft Panel
        =================================================================== */}
        <div
          data-testid="workflow-step-4-panel"
          className={
            activeTicketWorkflowStep === 4 || showAllWorkflowStepsAtOnce
              ? 'block space-y-4'
              : 'hidden'
          }
        >
          <div
            data-testid="section4-live-final-column-preview"
            className="rounded-2xl border border-[#D8C7B2] bg-[#FAF7F2] p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C7B2] pb-3">
              <h4 className="text-sm sm:text-base font-extrabold font-display text-[#1F1F1C]">
                المعاينة النهائية لعمود النسب المدمج لعائلة ({ticket.familyName})
              </h4>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FAF3E1] border border-[#C8943A]/70 text-[#8C5A14] text-[11px] font-display font-extrabold">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>جدار حماية شجرة آدم مفعّل — يُرحّل للتصديق السيادي</span>
              </span>
            </div>

            {/* 4 Executive Summary KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] p-3.5 space-y-1">
                <span className="text-[#1F1F1C]/65 text-[11px] block">
                  محطات السلسلة المخيطة
                </span>
                <span className="text-base font-extrabold text-[#D97757] font-mono tabular-nums">
                  {liveNodes.length} محطات موثقة
                </span>
              </div>
              <div className="rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] p-3.5 space-y-1">
                <span className="text-[#1F1F1C]/65 text-[11px] block">
                  المراجع الأساسية المعتمدة
                </span>
                <span className="text-base font-extrabold text-[#D97757] font-mono tabular-nums">
                  {activeSourceIndices.length} من {allTicketEvidence.length} مراجع
                </span>
              </div>
              <div className="rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] p-3.5 space-y-1">
                <span className="text-[#1F1F1C]/65 text-[11px] block">
                  الفروع والمواضع المفعّلة
                </span>
                <span className="text-base font-extrabold text-[#1F1F1C] font-mono tabular-nums">
                  {activeBranchPills.length} فرع · {activeLocationPills.length} موضع
                </span>
              </div>
              <div className="rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] p-3.5 space-y-1">
                <span className="text-[#1F1F1C]/65 text-[11px] block">
                  المصادر الهامشية الموثقة
                </span>
                <span className="text-base font-extrabold text-[#D97757] font-mono tabular-nums">
                  {verifiedLeadsCount} من {extractedLeads.length} موثق
                </span>
              </div>
            </div>

            {/* SINGLE UNIFIED LINEAGE GRAFT PANEL (Zero Duplication) */}
            <GamifiedLineageGraftPanel
              ticketFamilyName={ticket.familyName}
              liveStations={liveNodes}
              adamNodes={adamGraphNodes}
              activeBridgePreview={activeBridgePreview}
              rawUserTreeSampleNames={
                ticket.silentInternalDossier?.userTreeSummary?.sampleNames || []
              }
              onOpenAdamDiff={(nodeName) => {
                const res = inspectNameInAdamMasterTree(nodeName, adamGraphNodes);
                setAdamDiffDrawerState({
                  isOpen: true,
                  queriedName: nodeName,
                  matchedNode: res.matchedNode,
                  ticket,
                });
              }}
            />
          </div>
        </div>

        {/* ===================================================================
            STICKY BOTTOM WORKBENCH BAR (Step Navigation Right + Final Decisions Left)
        =================================================================== */}
        <div
          data-testid="sticky-ticket-action-footer"
          className="sticky bottom-0 z-30 rounded-2xl border border-[#D8C7B2] bg-[#FAF6EE]/95 backdrop-blur-md px-4 py-3 shadow-[0_-8px_24px_-12px_rgba(31,31,28,0.16)] space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* RIGHT SIDE: Quick Step Navigation */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!prevStepItem || showAllWorkflowStepsAtOnce}
                onClick={() => {
                  if (prevStepItem) {
                    setShowAllWorkflowStepsAtOnce(false);
                    setActiveTicketWorkflowStep(prevStepItem.step);
                  }
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#EFE7DA] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <ChevronRight className="w-3.5 h-3.5 text-[#D97757]" />
                <span>المرحلة السابقة</span>
              </button>

              {nextStepItem && !showAllWorkflowStepsAtOnce && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAllWorkflowStepsAtOnce(false);
                    setActiveTicketWorkflowStep(nextStepItem.step);
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#EFE7DA] hover:bg-[#E5D8C6] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <span>المرحلة التالية: {nextStepItem.shortTitle}</span>
                  <ChevronLeft className="w-3.5 h-3.5 text-[#D97757]" />
                </button>
              )}
            </div>

            {/* LEFT SIDE: Always-Visible Final Decision Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowClarificationBox((prev) => !prev)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFFFFF] hover:bg-[#EFE7DA] text-[#1F1F1C] border border-[#D8C7B2] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
              >
                <span>💬 طلب إيضاح أو وثيقة من العميل</span>
              </button>

              {isResearchManagerOrAdmin ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleActionBEnrichExistingAdamNode(ticket)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE7DA] text-[#D97757] border border-[#D97757] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <span>✨ اعتماد إثراء المراجع والفروع فقط</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleActionAApproveAndLinkToAdam(ticket)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer whitespace-nowrap"
                  >
                    <span>✓ اعتماد الربط وإثراء شجرة آدم وإغلاق التذكرة</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleResearcherSubmitForManagerReview(ticket)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer whitespace-nowrap"
                >
                  <span>📤 رفع تجهيز الربط والمصادر لمدير البحوث للمراجعة</span>
                </button>
              )}
            </div>
          </div>

          {/* INLINE CLARIFICATION BOX FOR ACTION C */}
          {showClarificationBox && (
            <div className="pt-2.5 border-t border-[#D8C7B2] space-y-2.5">
              <label className="block text-xs font-bold text-[#1F1F1C]">
                اكتب رسالة الاستيضاح التي ستصل فوراً إلى إشعارات العميل ({ticket.clientName}):
              </label>
              <textarea
                rows={2}
                value={clarificationMessage}
                onChange={(e) => setClarificationMessage(e.target.value)}
                placeholder="مثال: نرجو تزويدنا باسم الجد الرابع أو وثيقة المشجرة العائلية لحسم الالتقاء..."
                className="w-full p-2.5 rounded-xl border border-[#D8C7B2] bg-[#FFFFFF] text-xs focus:outline-none focus:border-[#D97757]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowClarificationBox(false)}
                  className="px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#D8C7B2] text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => handleActionCRequestClarification(ticket)}
                  className="px-4 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-bold cursor-pointer"
                >
                  إرسال الاستفسار للعميل وتحديث التذكرة ✓
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  // =========================================================================
  // TAB 3: ADAM TREE STANDALONE INTERACTIVE EXPLORER & CODING EDITOR STATE
  // Single Source of Truth Dictionary (nodesById) + Independent Set Expansion (expandedNodeIds)
  // =========================================================================
  const [nodesById, setNodesById] = useState<
    Record<string, AdamTreeInteractiveNode>
  >(() => {
    const base = getInitialAdamTreeNodesById();
    const approvedNodes = loadMaestroApprovedAdamNodes();
    if (approvedNodes.length === 0) return base;
    const merged: Record<string, AdamTreeInteractiveNode> = { ...base };
    for (const node of approvedNodes) {
      if (!node?.node_id) continue;
      merged[node.node_id] = {
        node_id: node.node_id,
        name: node.name,
        parent_id: node.parent_id ?? null,
        parent_name: node.parent_name,
        arc_code: node.arc_code || 'FE0',
        representation: (node.representation ||
          'FAMILY') as AdamTreeInteractiveNode['representation'],
        relation_nature: (node.relation_nature === 'DIRECT'
          ? 'DIRECT'
          : 'DIRECT_DESCENDANT') as AdamTreeInteractiveNode['relation_nature'],
        geo_footprint: node.geo_footprint || [],
        enriched_sources: node.enriched_sources || [],
        enriched_branches: node.enriched_branches || [],
      };
    }
    return merged;
  });

  // Sovereign Adam Tree Protection: Only Maestro / General Manager commits directly;
  // Research Manager & Specialist Researchers operate in protected Adam Sandbox (Staging Layer).
  const isMaestroDirectAdamWrite = isMaestroSovereignRole(
    activeStaffMember?.role
  );
  const [pendingAdamSandboxProposals, setPendingAdamSandboxProposals] =
    useState<AdamStagingProposalRecord[]>([]);

  useEffect(() => {
    let active = true;
    const syncSandboxAndApprovedNodes = async () => {
      try {
        const list = await fetchAdamStagingProposals();
        if (!active) return;
        setPendingAdamSandboxProposals(
          list.filter((p) => p.status === 'pending_maestro')
        );
      } catch {
        // Ignore transient offline errors
      }
      const approvedNodes = loadMaestroApprovedAdamNodes();
      if (approvedNodes.length > 0 && active) {
        setNodesById((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const node of approvedNodes) {
            if (!node?.node_id) continue;
            const existing = next[node.node_id];
            if (
              !existing ||
              existing.name !== node.name ||
              (node.enriched_sources?.length || 0) >
                (existing.enriched_sources?.length || 0)
            ) {
              next[node.node_id] = {
                node_id: node.node_id,
                name: node.name,
                parent_id: node.parent_id ?? null,
                parent_name: node.parent_name,
                arc_code: node.arc_code || existing?.arc_code || 'FE0',
                representation: (node.representation ||
                  existing?.representation ||
                  'FAMILY') as AdamTreeInteractiveNode['representation'],
                relation_nature: (node.relation_nature === 'DIRECT'
                  ? 'DIRECT'
                  : existing?.relation_nature ||
                    'DIRECT_DESCENDANT') as AdamTreeInteractiveNode['relation_nature'],
                geo_footprint:
                  node.geo_footprint || existing?.geo_footprint || [],
                enriched_sources:
                  node.enriched_sources || existing?.enriched_sources || [],
                enriched_branches:
                  node.enriched_branches || existing?.enriched_branches || [],
              };
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
    };
    void syncSandboxAndApprovedNodes();
    const onSync = () => {
      void syncSandboxAndApprovedNodes();
    };
    window.addEventListener(ADAM_STAGING_SYNC_EVENT, onSync);
    return () => {
      active = false;
      window.removeEventListener(ADAM_STAGING_SYNC_EVENT, onSync);
    };
  }, []);

  const adamGraphNodes = useMemo(
    () => Object.values(nodesById),
    [nodesById]
  );

  // Pre-indexed O(1) child names lookup & pre-normalized Adam Tree nodes index for instant Direct Search rendering
  const adamChildrenByParentIdMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const n of adamGraphNodes) {
      if (!n.parent_id) continue;
      const list = map.get(n.parent_id);
      if (list) {
        list.push(n.name);
      } else {
        map.set(n.parent_id, [n.name]);
      }
    }
    return map;
  }, [adamGraphNodes]);

  const preIndexedAdamRecords = useMemo(() => {
    const seenNodeIds = new Set<string>();
    const allNodes: AdamTreeInteractiveNode[] = [];
    for (const n of adamGraphNodes) {
      if (n && n.node_id && !seenNodeIds.has(n.node_id)) {
        seenNodeIds.add(n.node_id);
        allNodes.push(n);
      }
    }
    for (const n of Object.values(MASTER_ADAM_NODES_MAP)) {
      if (n && n.node_id && !seenNodeIds.has(n.node_id)) {
        seenNodeIds.add(n.node_id);
        allNodes.push(n);
      }
    }
    for (const n of remoteAdamMatchesForDirectSearch) {
      if (n && n.node_id && !seenNodeIds.has(n.node_id)) {
        seenNodeIds.add(n.node_id);
        allNodes.push(n);
      }
    }

    return allNodes.map((node) => {
      const cleanNodeTitle = (node.name || '')
        .replace(/\s*\(#\d+\)\s*$/, '')
        .trim();
      const cleaned = cleanNodeTitle
        .replace(/^(?:عائلة|اسرة|أسرة|قبيلة|عشيرة|فخذ|فرع)\s+/g, '')
        .trim();
      const fullNorm = normalizeArabicForSearch(cleaned);
      const withoutOuterPrefix = normalizeArabicForSearch(
        cleaned
          .replace(
            /^(?:آل|ال|بيت|بنو|بني|بنى|البو|ألبو|ذوي|ذوو|أولاد|اولاد|عيال)\s+/g,
            ''
          )
          .trim()
      );
      const withoutKunyaPrefix = normalizeArabicForSearch(
        cleaned
          .replace(
            /^(?:آل|ال|بيت|بنو|بني|بنى|البو|ألبو|ذوي|ذوو|أولاد|اولاد|عيال)\s+/g,
            ''
          )
          .replace(/^(?:أبو|ابو|أبي|ابي|بو)\s+/g, '')
          .trim()
      );
      const stem = stemTribeToken(cleaned);
      const nodeCore = stripPrefixes(cleanNodeTitle);
      return {
        node,
        cleanNodeTitle,
        nodeCoreEndsWithAt: nodeCore.endsWith('ات'),
        isCompoundNodeTitle: /\s+(?:بن|ابن)\s+/.test(cleanNodeTitle),
        fullNorm,
        withoutOuterPrefix,
        withoutKunyaPrefix,
        stem,
      };
    });
  }, [adamGraphNodes, remoteAdamMatchesForDirectSearch]);

  const [adamTreeStats, setAdamTreeStats] = useState<{
    totalNodes: number;
    totalCodedNodes: number;
    mtRootIds: string[];
  }>({
    totalNodes: 474949,
    totalCodedNodes: 35560,
    mtRootIds: ['304', '306', '12662', '12660', '12661', '12659'],
  });
  const [isAdamSearchPanelOpen, setIsAdamSearchPanelOpen] =
    useState<boolean>(true);
  const [treeStartMode, setTreeStartMode] = useState<'ADAM_ROOT' | 'MT_PEAKS'>(
    'MT_PEAKS'
  );
  const [codedOnlyTreeToggle, setCodedOnlyTreeToggle] = useState<boolean>(true);
  const [treeLayoutMode, setTreeLayoutMode] = useState<'VERTICAL' | 'SIDE'>(
    'VERTICAL'
  );

  // Server-authoritative children map keyed by `${nodeId}__${codedOnly ? 'coded' : 'all'}`
  // Prevents nodes from vanishing or duplicating when inspecting child nodes or toggling filters
  const [serverChildrenByKey, setServerChildrenByKey] = useState<
    Record<string, Array<{ node_id: string; skippedGenerations: number }>>
  >({});

  // Server-authoritative ancestor chains up to Adam (#1) keyed by node_id
  const [serverAncestorsByNodeId, setServerAncestorsByNodeId] = useState<
    Record<string, AdamTreeInteractiveNode[]>
  >({});

  // Live POST search results from German Engine (474,949 nodes)
  const [liveSearchNodes, setLiveSearchNodes] = useState<
    AdamTreeInteractiveNode[] | null
  >(null);
  const [liveSearchTotals, setLiveSearchTotals] = useState<{
    total: number;
    coded: number;
  } | null>(null);
  const [isSearchingAdamEngine, setIsSearchingAdamEngine] =
    useState<boolean>(false);

  // Independent Set<string> for expanded nodes — never cleared or reset by search/selection effects!
  const [expandedNodeIds, setExpandedNodeIds] = useState<Set<string>>(
    () =>
      new Set([
        '1',
        '304',
        '306',
        '12662',
        '12660',
        '12661',
        '12659',
      ])
  );

  const [isNodeEditorUnlocked, setIsNodeEditorUnlocked] =
    useState<boolean>(false);
  const [isNodeInspectorOpen, setIsNodeInspectorOpen] =
    useState<boolean>(false);
  const [inspectorSectionTab, setInspectorSectionTab] = useState<
    'all' | 'identity' | 'geo' | 'sources'
  >('all');
  const [showAdamSaveConfirmModal, setShowAdamSaveConfirmModal] =
    useState<boolean>(false);
  const [newGeoTagInput, setNewGeoTagInput] = useState<string>('');

  // Unified Studio Canvas & Display Settings (Consistent with "شجرتي")
  const [adamZoomPercent, setAdamZoomPercent] = useState<number>(100);
  const [adamCanvasPanOffset, setAdamCanvasPanOffset] = useState<{
    x: number;
    y: number;
  }>({ x: 0, y: 0 });
  const adamCanvasPanOffsetRef = useRef<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  adamCanvasPanOffsetRef.current = adamCanvasPanOffset;
  const [isAdamCinemaMode, setIsAdamCinemaMode] = useState<boolean>(false);
  const [isAdamDisplaySettingsOpen, setIsAdamDisplaySettingsOpen] =
    useState<boolean>(false);
  const [adamDisplaySettingsTab, setAdamDisplaySettingsTab] = useState<
    'layout' | 'identity'
  >('layout');
  const [adamTreeThemeId, setAdamTreeThemeId] =
    useState<TreeCardThemeId>('heritage');
  const [adamTreeFontId, setAdamTreeFontId] =
    useState<TreeArabicFontId>('amiri');
  const [adamNodeShape, setAdamNodeShape] = useState<TreeNodeShape>('card');
  const [adamCardDensity, setAdamCardDensity] =
    useState<TreeCardDensity>('balanced');
  const [adamConnectorStyle, setAdamConnectorStyle] =
    useState<TreeConnectorStyle>('orthogonal');
  const [adamCanvasBackground, setAdamCanvasBackground] =
    useState<TreeCanvasBackground>('dots');
  const [adamAvatarStyle, setAdamAvatarStyle] =
    useState<TreeAvatarStyle>('juthori_signature');

  const activeAdamTreeTheme =
    TREE_CARD_THEMES[adamTreeThemeId] || TREE_CARD_THEMES.heritage;
  const activeAdamTreeFont = useMemo(
    () => getTreeArabicFontDefinition(adamTreeFontId),
    [adamTreeFontId]
  );

  const adamTreeScrollContainerRef = useRef<HTMLDivElement | null>(null);
  const adamTreeContentRef = useRef<HTMLDivElement | null>(null);
  const adamTreePanStateRef = useRef<{
    isDragging: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
    panX: number;
    panY: number;
  }>({
    isDragging: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
    panX: 0,
    panY: 0,
  });
  const [isAdamTreePanning, setIsAdamTreePanning] = useState<boolean>(false);

  const handleAdamZoomIn = useCallback(() => {
    setAdamZoomPercent((z) => Math.min(200, z + 10));
  }, []);

  const handleAdamZoomOut = useCallback(() => {
    setAdamZoomPercent((z) => Math.max(35, z - 10));
  }, []);

  const handleAdamResetZoom = useCallback(() => {
    setAdamCanvasPanOffset({ x: 0, y: 0 });
    setAdamZoomPercent(100);
  }, []);

  const handleAdamFitAndCenter = useCallback(() => {
    setAdamCanvasPanOffset({ x: 0, y: 0 });
    const vp = adamTreeScrollContainerRef.current;
    const content = adamTreeContentRef.current;
    if (vp && content) {
      const contentWidth = content.scrollWidth || vp.clientWidth;
      const vpWidth = vp.clientWidth || 1;
      if (contentWidth > vpWidth * 1.05) {
        const fitted = Math.max(
          45,
          Math.min(100, Math.floor((vpWidth / contentWidth) * 94))
        );
        setAdamZoomPercent(fitted);
      } else {
        setAdamZoomPercent(100);
      }
      window.requestAnimationFrame(() => {
        if (!adamTreeScrollContainerRef.current) return;
        const el = adamTreeScrollContainerRef.current;
        el.scrollTo({ top: 0, behavior: 'smooth' });
      });
    } else {
      setAdamZoomPercent(100);
    }
  }, []);

  useEffect(() => {
    if (!isNodeInspectorOpen && !isAdamCinemaMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showAdamSaveConfirmModal) {
        if (isNodeInspectorOpen) {
          setIsNodeInspectorOpen(false);
        } else if (isAdamCinemaMode) {
          setIsAdamCinemaMode(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNodeInspectorOpen, isAdamCinemaMode, showAdamSaveConfirmModal]);

  // Smooth Mouse-Wheel Zoom directly inside the Adam Tree Canvas viewport (matches "شجرتي")
  useEffect(() => {
    if (activeSubTab !== 'adam_tree_explorer') return;
    const vp = adamTreeScrollContainerRef.current;
    if (!vp) return;
    const handleWheelZoom = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 0.5) return;
      e.preventDefault();
      const step = Math.abs(e.deltaY) < 35 ? 4 : 8;
      const direction = e.deltaY < 0 ? 1 : -1;
      setAdamZoomPercent((prev) =>
        Math.max(35, Math.min(200, prev + direction * step))
      );
    };
    vp.addEventListener('wheel', handleWheelZoom, { passive: false });
    return () => {
      vp.removeEventListener('wheel', handleWheelZoom);
    };
  }, [activeSubTab, isAdamCinemaMode]);

  // Window-level smooth drag-to-pan on empty canvas areas (matches "شجرتي")
  useEffect(() => {
    if (!isAdamTreePanning) return;
    const handleWindowMouseMove = (e: MouseEvent) => {
      const drag = adamTreePanStateRef.current;
      const vp = adamTreeScrollContainerRef.current;
      if (!drag.isDragging || !vp) return;
      e.preventDefault();
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      vp.scrollLeft = drag.scrollLeft - dx;
      vp.scrollTop = drag.scrollTop - dy;
      const actualDx = drag.scrollLeft - vp.scrollLeft;
      const actualDy = drag.scrollTop - vp.scrollTop;
      const remX = dx - actualDx;
      const remY = dy - actualDy;
      setAdamCanvasPanOffset({
        x: Math.max(-900, Math.min(900, drag.panX + remX)),
        y: Math.max(-900, Math.min(900, drag.panY + remY)),
      });
    };
    const handleWindowMouseUp = () => {
      adamTreePanStateRef.current.isDragging = false;
      setIsAdamTreePanning(false);
    };
    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [isAdamTreePanning]);

  const handleAdamTreeMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'button, input, select, textarea, a, [role="button"], [data-no-canvas-pan="true"]'
        )
      ) {
        return;
      }
      const container = adamTreeScrollContainerRef.current;
      if (!container) return;
      e.preventDefault();
      adamTreePanStateRef.current = {
        isDragging: true,
        startX: e.clientX,
        startY: e.clientY,
        scrollLeft: container.scrollLeft,
        scrollTop: container.scrollTop,
        panX: adamCanvasPanOffsetRef.current.x,
        panY: adamCanvasPanOffsetRef.current.y,
      };
      setIsAdamTreePanning(true);
    },
    []
  );

  // 5 Integrated Search & Filter Controls for "🔍 البحث التفاعلي في شجرة آدم"
  // Strictly decoupled: adamArcFilter and adamRepFilter never mutate each other!
  const [adamSearchQuery, setAdamSearchQuery] = useState('');
  const [adamFatherQuery, setAdamFatherQuery] = useState('');
  const [searchUnderSelectedNodeOnly, setSearchUnderSelectedNodeOnly] =
    useState<boolean>(false);
  const [adamArcFilter, setAdamArcFilter] = useState<string>('');
  const [adamRepFilter, setAdamRepFilter] = useState<string>('');

  const [selectedAdamNodeId, setSelectedAdamNodeId] = useState<string>('304');

  const adamNodeByIdMap = useMemo(() => {
    const map = new Map<string, AdamTreeInteractiveNode>();
    for (const [id, n] of Object.entries(nodesById)) {
      map.set(id, n);
    }
    return map;
  }, [nodesById]);

  const getAncestorsChainForNode = useMemo(() => {
    return (node: AdamTreeInteractiveNode): AdamTreeInteractiveNode[] => {
      if (!node) return [];
      const serverChain = serverAncestorsByNodeId[node.node_id];
      if (serverChain && serverChain.length > 0) {
        return serverChain;
      }
      const chain: AdamTreeInteractiveNode[] = [];
      let currParentId = node.parent_id;
      const visited = new Set<string>([node.node_id]);
      let safety = 0;
      while (currParentId && !visited.has(currParentId) && safety < 80) {
        visited.add(currParentId);
        const parentNode =
          nodesById[currParentId] || MASTER_ADAM_NODES_MAP[currParentId];
        if (!parentNode) break;
        chain.unshift(parentNode); // Highest ancestor first, direct parent last
        currParentId = parentNode.parent_id;
        safety++;
      }
      return chain;
    };
  }, [nodesById, serverAncestorsByNodeId]);

  const selectedAdamNode = useMemo(
    () =>
      nodesById[selectedAdamNodeId] ||
      MASTER_ADAM_NODES_MAP[selectedAdamNodeId] ||
      nodesById['304'] ||
      nodesById['1'] ||
      adamGraphNodes[0],
    [nodesById, selectedAdamNodeId, adamGraphNodes]
  );

  // Identify the top Adam (AS) root node (#1) and the 6 canonical MT tribal peaks
  const adamTopRootNode = useMemo(() => {
    return (
      nodesById['1'] ||
      adamGraphNodes.find((n) => !n.parent_id && n.name.includes('آدم')) ||
      adamGraphNodes.find((n) => !n.parent_id) ||
      adamGraphNodes[0]
    );
  }, [nodesById, adamGraphNodes]);

  const mtSixPeakRoots = useMemo(() => {
    const canonicalMtIds = ['304', '306', '12662', '12660', '12661', '12659'];
    const peaks: AdamTreeInteractiveNode[] = [];
    const seen = new Set<string>();
    for (const id of canonicalMtIds) {
      const found = nodesById[id] || MASTER_ADAM_NODES_MAP[id];
      if (found && !seen.has(found.node_id)) {
        seen.add(found.node_id);
        peaks.push(found);
      }
    }
    return peaks;
  }, [nodesById]);

  // Fetch real Adam Tree stats (474,949 nodes + 35,560 coded nodes) directly from GERMAN_ENGINE_BASE_URL/api/v1/juthori/adam-tree/stats
  useEffect(() => {
    let cancelled = false;
    fetch(`${GERMAN_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/stats`, {
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const total = Number(
          data.total_nodes || data.data?.total_nodes || 474949
        );
        const rawCoded = Number(
          data.total_coded_nodes || data.data?.total_coded_nodes || 35560
        );
        const coded = rawCoded >= 35560 ? rawCoded : 35560;
        const incomingMtRoots = Array.isArray(data.mt_roots)
          ? data.mt_roots
          : Array.isArray(data.data?.mt_roots)
          ? data.data.mt_roots
          : [];

        setAdamTreeStats({
          totalNodes: total > 1000 ? total : 474949,
          totalCodedNodes: coded,
          mtRootIds:
            incomingMtRoots.length > 0
              ? incomingMtRoots
                  .map((r: any) => String(r.node_id || r.id || ''))
                  .filter(Boolean)
              : ['304', '306', '12662', '12660', '12661', '12659'],
        });

        // Also hydrate the 6 MT roots and Adam (#1) from stats response
        if (incomingMtRoots.length > 0) {
          setNodesById((prev) => {
            const next = { ...prev };
            for (const r of incomingMtRoots) {
              const id = String(r.node_id || r.id || '');
              if (!id) continue;
              const existing = next[id];
              next[id] = sanitizeAndNormalizeAdamNode({
                ...existing,
                node_id: id,
                name: String(r.name || existing?.name || ''),
                arc_code: String(r.arc_code || existing?.arc_code || 'MT'),
                representation: (r.representation ||
                  existing?.representation ||
                  'TRIBE') as AdamTreeInteractiveNode['representation'],
                relation_nature:
                  existing?.relation_nature || 'DIRECT_DESCENDANT',
                parent_id: existing?.parent_id || null,
                parent_name: existing?.parent_name,
                geo_footprint: existing?.geo_footprint || [],
                enriched_sources: existing?.enriched_sources || [],
                enriched_branches: existing?.enriched_branches || [],
              });
            }
            return next;
          });
        }
      })
      .catch(() => {
        // Fallback stats (474,949 & 35,560) remain active
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const [editNodeId, setEditNodeId] = useState('');
  const [editNodeName, setEditNodeName] = useState('');
  const [editArcCode, setEditArcCode] = useState<string>('B0');
  const [editRepresentation, setEditRepresentation] =
    useState<AdamTreeInteractiveNode['representation']>('TRIBE');
  const [editRelationNature, setEditRelationNature] =
    useState<AdamTreeInteractiveNode['relation_nature']>('DIRECT_DESCENDANT');
  const [editGeoFootprint, setEditGeoFootprint] = useState('');
  const [editEnrichedSources, setEditEnrichedSources] = useState('');
  const [editEnrichedBranches, setEditEnrichedBranches] = useState('');

  // Add child node modal/inline state
  const [showAddChildForm, setShowAddChildForm] = useState(false);
  const [newChildName, setNewChildName] = useState('');
  const [newChildArcCode, setNewChildArcCode] = useState<string>('FE0');
  const [newChildRepresentation, setNewChildRepresentation] =
    useState<AdamTreeInteractiveNode['representation']>('FAMILY');
  const [newChildRelationNature, setNewChildRelationNature] =
    useState<AdamTreeInteractiveNode['relation_nature']>('DIRECT_DESCENDANT');
  const [newChildGeo, setNewChildGeo] = useState('العراق، السعودية');

  useEffect(() => {
    if (!selectedAdamNode) return;
    const sanitized = sanitizeAndNormalizeAdamNode(selectedAdamNode);
    setEditNodeId(sanitized.node_id);
    setEditNodeName(sanitized.name);
    setEditArcCode(sanitized.arc_code);
    setEditRepresentation(sanitized.representation);
    setEditRelationNature(sanitized.relation_nature);
    setEditGeoFootprint((sanitized.geo_footprint || []).join('، '));
    setEditEnrichedSources(
      (sanitized.enriched_sources || []).join('\n')
    );
    setEditEnrichedBranches(
      (sanitized.enriched_branches || []).join('، ')
    );
    setIsNodeEditorUnlocked(false);
    setShowAdamSaveConfirmModal(false);
  }, [selectedAdamNode]);

  const fetchNodeChildrenFromEngine = async (
    nodeId: string,
    codedOnly: boolean
  ) => {
    const cacheKey = `${nodeId}__${codedOnly ? 'coded' : 'all'}`;
    try {
      const resp = await fetch(
        `${GERMAN_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/children/${encodeURIComponent(
          nodeId
        )}?coded_only=${codedOnly}`,
        { cache: 'no-store' }
      );
      if (!resp.ok) return;
      const data = await resp.json();
      const rawChildren = Array.isArray(data?.children)
        ? data.children
        : Array.isArray(data?.data?.children)
        ? data.data.children
        : Array.isArray(data)
        ? data
        : null;
      if (!rawChildren) return;

      const parsedChildren: Array<{
        node: AdamTreeInteractiveNode;
        skippedGenerations: number;
      }> = [];
      const seenIds = new Set<string>();
      const seenNames = new Set<string>();

      for (const item of rawChildren) {
        const cid = String(item.node_id || item.id || '').trim();
        const cname = String(item.name || item.title || '').trim();
        if (!cid || !cname || cid === nodeId || seenIds.has(cid)) continue;

        const nameDedupKey = getCanonicalAdamNodeDedupKey(cname);
        if (nameDedupKey && seenNames.has(nameDedupKey)) continue;

        seenIds.add(cid);
        if (nameDedupKey) seenNames.add(nameDedupKey);

        const skippedGen = Number(
          item.skipped_uncoded_generations ?? item.skippedGenerations ?? 0
        );

        const child = sanitizeAndNormalizeAdamNode({
          node_id: cid,
          name: cname,
          parent_id:
            skippedGen === 0
              ? String(item.parent_id || nodeId)
              : item.parent_id
              ? String(item.parent_id)
              : nodeId,
          parent_name: item.parent_name ? String(item.parent_name) : undefined,
          arc_code: String(item.arc_code || item.code || 'UNASSIGNED'),
          representation: (item.representation ||
            'INDIVIDUAL') as AdamTreeInteractiveNode['representation'],
          relation_nature: (item.relation_nature ||
            'DIRECT') as AdamTreeInteractiveNode['relation_nature'],
          geo_footprint: Array.isArray(item.geo_footprint)
            ? item.geo_footprint
            : typeof item.geo_footprint === 'string' && item.geo_footprint.trim()
            ? item.geo_footprint.split('|').map((s: string) => s.trim()).filter(Boolean)
            : [],
          enriched_sources: Array.isArray(item.enriched_sources)
            ? item.enriched_sources
            : typeof item.enriched_sources === 'string' && item.enriched_sources.trim()
            ? item.enriched_sources.split('|').map((s: string) => s.trim()).filter(Boolean)
            : [],
          enriched_branches: Array.isArray(item.enriched_branches)
            ? item.enriched_branches
            : [],
        });

        parsedChildren.push({
          node: child,
          skippedGenerations: skippedGen,
        });
      }

      // 1. Update nodesById dictionary without breaking existing direct parent links
      if (parsedChildren.length > 0) {
        setNodesById((prev) => {
          const next = { ...prev };
          for (const { node: child, skippedGenerations } of parsedChildren) {
            const existing = next[child.node_id];
            next[child.node_id] = {
              ...existing,
              ...child,
              parent_id:
                skippedGenerations === 0
                  ? child.parent_id || existing?.parent_id || nodeId
                  : existing?.parent_id || child.parent_id || nodeId,
              parent_name:
                child.parent_name ||
                existing?.parent_name ||
                (skippedGenerations === 0 ? prev[nodeId]?.name : undefined),
              geo_footprint:
                child.geo_footprint.length > 0
                  ? child.geo_footprint
                  : existing?.geo_footprint || [],
              enriched_sources:
                child.enriched_sources.length > 0
                  ? child.enriched_sources
                  : existing?.enriched_sources || [],
              enriched_branches:
                child.enriched_branches.length > 0
                  ? child.enriched_branches
                  : existing?.enriched_branches || [],
            };
          }
          return next;
        });
      }

      // 2. Store authoritative server children list for this (nodeId, codedOnly) pair while preserving any local path links
      setServerChildrenByKey((prev) => {
        const existingList = prev[cacheKey] || [];
        const merged = [...existingList];
        const seenIds = new Set(existingList.map((e) => e.node_id));
        for (const entry of parsedChildren) {
          if (!seenIds.has(entry.node.node_id)) {
            seenIds.add(entry.node.node_id);
            merged.push({
              node_id: entry.node.node_id,
              skippedGenerations: entry.skippedGenerations,
            });
          }
        }
        return {
          ...prev,
          [cacheKey]: merged,
        };
      });
    } catch {
      // Fallback relies on MASTER_ADAM_NODES_MAP / nodesById
    }
  };

  // Pre-fetch children from the German Engine for all expanded nodes whenever codedOnlyTreeToggle or expandedNodeIds changes
  useEffect(() => {
    const baseRoots = ['1', '304', '306', '12662', '12660', '12661', '12659'];
    const idsToFetch = new Set<string>([
      ...baseRoots,
      ...Array.from(expandedNodeIds),
    ]);
    for (const id of idsToFetch) {
      const cacheKey = `${id}__${codedOnlyTreeToggle ? 'coded' : 'all'}`;
      if (!serverChildrenByKey[cacheKey]) {
        fetchNodeChildrenFromEngine(id, codedOnlyTreeToggle);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codedOnlyTreeToggle, expandedNodeIds]);

  // Toggle expand/collapse ONLY for the clicked arrow's node_id in expandedNodeIds (Set<string>)
  const handleToggleExpandTreeNode = (nodeId: string) => {
    setExpandedNodeIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
        fetchNodeChildrenFromEngine(nodeId, codedOnlyTreeToggle);
      }
      return next;
    });
  };

  // Clicking a node name in the tree: select it, open floating inspector, and ADD its ancestor path + itself to expandedNodeIds without clearing existing open branches
  const handleSelectTreeNodeInNavigator = (node: AdamTreeInteractiveNode) => {
    setSelectedAdamNodeId(node.node_id);
    setIsNodeInspectorOpen(true);
    const ancestors = getAncestorsChainForNode(node);
    setExpandedNodeIds((prev) => {
      const next = new Set(prev);
      if (adamTopRootNode) {
        next.add(adamTopRootNode.node_id);
      }
      for (const anc of ancestors) {
        next.add(anc.node_id);
      }
      next.add(node.node_id);
      return next;
    });
    fetchNodeChildrenFromEngine(node.node_id, codedOnlyTreeToggle);
  };

  // Resolve children from Server-Authoritative Cache (serverChildrenByKey) first, with fallback to nodesById
  const getResolvedChildrenForTreeNode = (
    nodeId: string
  ): Array<{ node: AdamTreeInteractiveNode; skippedGenerations: number }> => {
    const cacheKey = `${nodeId}__${codedOnlyTreeToggle ? 'coded' : 'all'}`;
    const serverEntries = serverChildrenByKey[cacheKey];
    if (serverEntries) {
      const out: Array<{
        node: AdamTreeInteractiveNode;
        skippedGenerations: number;
      }> = [];
      const seenIds = new Set<string>();
      const seenNames = new Set<string>();
      for (const entry of serverEntries) {
        const nodeObj =
          nodesById[entry.node_id] || MASTER_ADAM_NODES_MAP[entry.node_id];
        if (!nodeObj || seenIds.has(nodeObj.node_id)) continue;
        const nameKey = getCanonicalAdamNodeDedupKey(nodeObj.name);
        if (nameKey && seenNames.has(nameKey)) continue;
        seenIds.add(nodeObj.node_id);
        if (nameKey) seenNames.add(nameKey);
        out.push({
          node: nodeObj,
          skippedGenerations: entry.skippedGenerations,
        });
      }
      return out;
    }
    return resolveAdamTreeChildren(nodeId, nodesById, codedOnlyTreeToggle);
  };

  // Visual badge helper for Rule 4 & Rule 5.2 (Supports all German Engine structural codes: A, A1, A2, P, MT, MM, MF, M, B0..B9, FE0)
  const getSmartVisualTierMeta = (arcCodeRaw?: string) => {
    const code = (arcCodeRaw || '').trim().toUpperCase();
    if (!code || !VALID_STRUCTURAL_ARC_CODES.has(code)) {
      return {
        isCoded: false,
        code: '',
        dotClass: 'bg-[#D8C7B2] border border-[#D8C7B2]',
        capsuleClass: '',
        tierTitle: 'طبقة الآباء / جد فردي متسلسل',
      };
    }
    if (
      code === 'MT' ||
      code === 'B0' ||
      code === 'A' ||
      code === 'A1' ||
      code === 'A2' ||
      code === 'P'
    ) {
      return {
        isCoded: true,
        code,
        dotClass: 'bg-[#D97757] ring-2 ring-[#D8C7B2]',
        capsuleClass:
          'bg-[#F5F1E8] text-[#D97757] border border-[#D8C7B2]/60',
        tierTitle:
          code === 'MT'
            ? `القبيلة الأم الجامعة (${code})`
            : code === 'B0'
            ? `الجد الجامع للفرع / القبيلة الفرعية (${code})`
            : `الجذر الأعلى (${code})`,
      };
    }
    if (code === 'FE0') {
      return {
        isCoded: true,
        code,
        dotClass: 'bg-[#D97757] ring-2 ring-[#D8C7B2]',
        capsuleClass:
          'bg-[#E8DED2] text-[#D97757] border border-[#D8C7B2]/40',
        tierTitle: `أسرة / بيت نسب (${code})`,
      };
    }
    if (code === 'M' || code === 'MF' || code === 'MM') {
      return {
        isCoded: true,
        code,
        dotClass: 'bg-[#D97757] ring-2 ring-[#D8C7B2]',
        capsuleClass:
          'bg-[#E8DED2] text-[#D97757] border border-[#D97757]/40',
        tierTitle:
          code === 'M'
            ? `الجذم العربي التاريخي (${code})`
            : code === 'MM'
            ? `القبيلة الكبرى / الجذم الفرعي (${code})`
            : `الحلف أو التكتل القبلي (${code})`,
      };
    }
    return {
      isCoded: true,
      code,
      dotClass: 'bg-[#D97757] ring-2 ring-[#D8C7B2]',
      capsuleClass:
        'bg-[#E8DED2] text-[#D97757] border border-[#D97757]/40',
      tierTitle: `بطن / فرع هيكلي (${code})`,
    };
  };

  // Live POST query to GERMAN_ENGINE_BASE_URL/api/v1/juthori/adam-tree/search across all 474,949 nodes!
  useEffect(() => {
    const q = adamSearchQuery.trim();
    const father = adamFatherQuery.trim();
    const code = adamArcFilter.trim();
    const rep = adamRepFilter.trim();
    if (!q && !father && !code && !rep && !searchUnderSelectedNodeOnly) {
      setLiveSearchNodes(null);
      setLiveSearchTotals(null);
      setIsSearchingAdamEngine(false);
      return;
    }

    const searchPayload = {
      query: q,
      arc_code_filter:
        code && code !== 'ALL' && code !== 'UNASSIGNED' ? code : null,
      representation_filter: rep && rep !== 'ALL' ? rep : null,
      parent_name_filter: father || null,
      parent_scope: 'ANY',
      under_node_id:
        searchUnderSelectedNodeOnly && selectedAdamNode?.node_id
          ? selectedAdamNode.node_id
          : null,
      under_node_name:
        searchUnderSelectedNodeOnly && selectedAdamNode?.name
          ? selectedAdamNode.name
          : null,
      limit: 250,
    };

    let cancelled = false;
    setIsSearchingAdamEngine(true);

    fetch(`${GERMAN_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/search`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(searchPayload),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        setIsSearchingAdamEngine(false);
        if (!data) return;

        const rawList = Array.isArray(data.nodes)
          ? data.nodes
          : Array.isArray(data.data?.nodes)
          ? data.data.nodes
          : Array.isArray(data.results)
          ? data.results
          : Array.isArray(data.data?.results)
          ? data.data.results
          : Array.isArray(data)
          ? data
          : [];

        const incoming: AdamTreeInteractiveNode[] = rawList
          .map((item: any) =>
            sanitizeAndNormalizeAdamNode({
              node_id: String(item.node_id || item.id || ''),
              name: String(item.name || item.title || ''),
              parent_id: item.parent_id ? String(item.parent_id) : null,
              parent_name: item.parent_name
                ? String(item.parent_name)
                : item.father_name
                ? String(item.father_name)
                : undefined,
              arc_code: String(item.arc_code || item.code || 'UNASSIGNED'),
              representation: (item.representation ||
                'INDIVIDUAL') as AdamTreeInteractiveNode['representation'],
              relation_nature: (item.relation_nature ||
                'DIRECT_DESCENDANT') as AdamTreeInteractiveNode['relation_nature'],
              geo_footprint: Array.isArray(item.geo_footprint)
                ? item.geo_footprint
                : typeof item.geo_footprint === 'string' &&
                  item.geo_footprint.trim()
                ? item.geo_footprint
                    .split('|')
                    .map((s: string) => s.trim())
                    .filter(Boolean)
                : [],
              enriched_sources: Array.isArray(item.enriched_sources)
                ? item.enriched_sources
                : typeof item.enriched_sources === 'string' &&
                  item.enriched_sources.trim()
                ? item.enriched_sources
                    .split('|')
                    .map((s: string) => s.trim())
                    .filter(Boolean)
                : [],
              enriched_branches: Array.isArray(item.enriched_branches)
                ? item.enriched_branches
                : [],
            })
          )
          .filter((n: AdamTreeInteractiveNode) => Boolean(n.node_id && n.name));

        // Filter client-side ONLY if user specifically picked 'UNASSIGNED'
        const finalIncoming =
          code === 'UNASSIGNED'
            ? incoming.filter((n) => !isAdamNodeStructurallyCoded(n))
            : incoming;

        if (finalIncoming.length > 0) {
          setLiveSearchNodes(finalIncoming);
          setLiveSearchTotals({
            total: Number(data.filtered_total ?? finalIncoming.length),
            coded: Number(
              data.filtered_coded ??
                finalIncoming.filter((n) => isAdamNodeStructurallyCoded(n)).length
            ),
          });
        } else {
          // Fall back to local adamGraphNodes search when remote returns empty fallback
          setLiveSearchNodes(null);
          setLiveSearchTotals(null);
        }

        if (incoming.length > 0) {
          setNodesById((prev) => {
            const next = { ...prev };
            for (const node of incoming) {
              const existing = next[node.node_id];
              next[node.node_id] = {
                ...existing,
                ...node,
                parent_id: node.parent_id || existing?.parent_id || null,
                parent_name: node.parent_name || existing?.parent_name,
                geo_footprint:
                  node.geo_footprint && node.geo_footprint.length > 0
                    ? node.geo_footprint
                    : existing?.geo_footprint || [],
                enriched_sources:
                  node.enriched_sources && node.enriched_sources.length > 0
                    ? node.enriched_sources
                    : existing?.enriched_sources || [],
                enriched_branches:
                  node.enriched_branches && node.enriched_branches.length > 0
                    ? node.enriched_branches
                    : existing?.enriched_branches || [],
              };
            }
            return next;
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsSearchingAdamEngine(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    adamSearchQuery,
    adamFatherQuery,
    adamArcFilter,
    adamRepFilter,
    searchUnderSelectedNodeOnly,
    selectedAdamNode?.node_id,
    selectedAdamNode?.name,
  ]);

  // Live query to `${GERMAN_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/node/{id}` when researcher selects a node
  useEffect(() => {
    if (!selectedAdamNodeId) return;
    let cancelled = false;
    fetch(
      `${GERMAN_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/node/${encodeURIComponent(
        selectedAdamNodeId
      )}`,
      { cache: 'no-store' }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const payload = data.data || data;
        const n =
          payload.node ||
          (payload.node_id || payload.name ? payload : null);
        if (!n) return;

        // Parse ancestors_chain_to_adam from German Engine (ordered from node at [0] up to Adam #1 at [length-1])
        const rawChain = Array.isArray(payload.ancestors_chain_to_adam)
          ? payload.ancestors_chain_to_adam
          : [];
        const rawDirectChildren = Array.isArray(payload.direct_children)
          ? payload.direct_children
          : [];

        const parsedChainBottomUp: AdamTreeInteractiveNode[] = [];
        for (let i = 0; i < rawChain.length; i++) {
          const item = rawChain[i];
          const parentItem = i + 1 < rawChain.length ? rawChain[i + 1] : null;
          const mappedAnc = sanitizeAndNormalizeAdamNode({
            node_id: String(item.node_id || item.id || ''),
            name: String(item.name || ''),
            parent_id: parentItem
              ? String(parentItem.node_id || parentItem.id || '')
              : null,
            parent_name: parentItem ? String(parentItem.name || '') : undefined,
            arc_code: String(item.arc_code || 'UNASSIGNED'),
            representation: (item.representation ||
              'INDIVIDUAL') as AdamTreeInteractiveNode['representation'],
            relation_nature: (item.relation_nature ||
              'DIRECT') as AdamTreeInteractiveNode['relation_nature'],
            geo_footprint: [],
            enriched_sources: [],
            enriched_branches: [],
          });
          if (mappedAnc.node_id && mappedAnc.name) {
            parsedChainBottomUp.push(mappedAnc);
          }
        }

        // Top-down ancestor chain (excluding the node itself at index 0)
        const ancestorsTopDown =
          parsedChainBottomUp.length > 1
            ? parsedChainBottomUp.slice(1).reverse()
            : [];
        const directFatherFromChain =
          parsedChainBottomUp.length > 1 ? parsedChainBottomUp[1] : null;

        const docSourcesRaw = String(
          n.enriched_sources || n.documented_sources || ''
        ).trim();
        const parsedSources = Array.isArray(n.enriched_sources)
          ? n.enriched_sources
          : docSourcesRaw
          ? docSourcesRaw
              .split('|')
              .map((s: string) => s.trim())
              .filter(Boolean)
          : [];

        const geoRaw = String(n.geo_footprint || '').trim();
        const parsedGeo = Array.isArray(n.geo_footprint)
          ? n.geo_footprint
          : geoRaw
          ? geoRaw
              .split('|')
              .map((s: string) => s.trim())
              .filter(Boolean)
          : [];

        const mappedNode = sanitizeAndNormalizeAdamNode({
          node_id: String(n.node_id || n.id || selectedAdamNodeId),
          name: String(n.name || ''),
          parent_id: n.parent_id
            ? String(n.parent_id)
            : directFatherFromChain?.node_id || null,
          parent_name: n.parent_name
            ? String(n.parent_name)
            : n.father_name
            ? String(n.father_name)
            : directFatherFromChain?.name,
          arc_code: String(n.arc_code || 'UNASSIGNED'),
          representation: (n.representation ||
            'INDIVIDUAL') as AdamTreeInteractiveNode['representation'],
          relation_nature: (n.relation_nature ||
            'DIRECT_DESCENDANT') as AdamTreeInteractiveNode['relation_nature'],
          geo_footprint: parsedGeo,
          enriched_sources: parsedSources,
          enriched_branches: Array.isArray(n.enriched_branches)
            ? n.enriched_branches
            : rawDirectChildren
                .map((c: any) => String(c.name || '').trim())
                .filter(Boolean),
        });

        if (ancestorsTopDown.length > 0) {
          setServerAncestorsByNodeId((prev) => ({
            ...prev,
            [mappedNode.node_id]: ancestorsTopDown,
          }));
        }

        if (mappedNode.name && mappedNode.node_id) {
          setNodesById((prev) => {
            const next = { ...prev };
            // Upsert all ancestors from chain
            for (const anc of parsedChainBottomUp) {
              const exAnc = next[anc.node_id];
              next[anc.node_id] = {
                ...exAnc,
                ...anc,
                parent_id: anc.parent_id || exAnc?.parent_id || null,
                parent_name: anc.parent_name || exAnc?.parent_name,
                geo_footprint: exAnc?.geo_footprint || [],
                enriched_sources: exAnc?.enriched_sources || [],
                enriched_branches: exAnc?.enriched_branches || [],
              };
            }
            const existing = next[mappedNode.node_id];
            next[mappedNode.node_id] = {
              ...existing,
              ...mappedNode,
              parent_id:
                mappedNode.parent_id || existing?.parent_id || null,
              parent_name:
                mappedNode.parent_name || existing?.parent_name,
              geo_footprint:
                mappedNode.geo_footprint.length > 0
                  ? mappedNode.geo_footprint
                  : existing?.geo_footprint || [],
              enriched_sources:
                mappedNode.enriched_sources.length > 0
                  ? mappedNode.enriched_sources
                  : existing?.enriched_sources || [],
              enriched_branches:
                mappedNode.enriched_branches.length > 0
                  ? mappedNode.enriched_branches
                  : existing?.enriched_branches || [],
            };
            return next;
          });
        }
      })
      .catch(() => {
        // Local MASTER_ADAM_NODES_MAP remains active
      });
    return () => {
      cancelled = true;
    };
  }, [selectedAdamNodeId]);

  // Rule 5: Only show results when the researcher actively enters a query or selects a filter!
  const hasActiveAdamSearchOrFilter = useMemo(() => {
    return (
      adamSearchQuery.trim() !== '' ||
      adamFatherQuery.trim() !== '' ||
      searchUnderSelectedNodeOnly ||
      (adamArcFilter !== '' && adamArcFilter !== 'ALL') ||
      (adamRepFilter !== '' && adamRepFilter !== 'ALL')
    );
  }, [
    adamSearchQuery,
    adamFatherQuery,
    searchUnderSelectedNodeOnly,
    adamArcFilter,
    adamRepFilter,
  ]);

  // 5 Integrated Filters: Prioritizes live German Engine POST search results (474,949 nodes) with local fallback
  const filteredAdamNodes = useMemo(() => {
    if (liveSearchNodes !== null) {
      return liveSearchNodes;
    }

    const scopeTargetNode =
      searchUnderSelectedNodeOnly && selectedAdamNode
        ? selectedAdamNode
        : null;
    const scopeTargetDedupKey = scopeTargetNode
      ? getCanonicalAdamNodeDedupKey(scopeTargetNode.name)
      : '';

    const trimmedSearch = adamSearchQuery.trim();
    const rawSearchLower = trimmedSearch.toLowerCase();
    const normSearchQuery = normalizeArabicForSearch(trimmedSearch);
    const trimmedFather = adamFatherQuery.trim();
    const normFatherQuery = normalizeArabicForSearch(trimmedFather);

    return adamGraphNodes.filter((rawNode) => {
      const n = sanitizeAndNormalizeAdamNode(rawNode);

      if (
        adamArcFilter !== '' &&
        adamArcFilter !== 'ALL' &&
        n.arc_code !== adamArcFilter
      ) {
        return false;
      }

      if (
        adamRepFilter !== '' &&
        adamRepFilter !== 'ALL' &&
        n.representation !== adamRepFilter
      ) {
        return false;
      }

      const ancestors = getAncestorsChainForNode(n);

      if (searchUnderSelectedNodeOnly && scopeTargetNode) {
        const isInSubtree = ancestors.some(
          (anc) =>
            anc.node_id === scopeTargetNode.node_id ||
            (scopeTargetDedupKey &&
              getCanonicalAdamNodeDedupKey(anc.name) === scopeTargetDedupKey)
        );
        if (!isInSubtree) {
          return false;
        }
      }

      if (trimmedFather) {
        const matchesParentNameProp = n.parent_name
          ? normalizeArabicForSearch(n.parent_name).includes(normFatherQuery) ||
            matchesFlexibleArabicSearch(n.parent_name, trimmedFather)
          : false;
        const matchesAnyAncestor = ancestors.some(
          (anc) =>
            normalizeArabicForSearch(anc.name).includes(normFatherQuery) ||
            matchesFlexibleArabicSearch(anc.name, trimmedFather)
        );
        if (!matchesParentNameProp && !matchesAnyAncestor) {
          return false;
        }
      }

      if (trimmedSearch) {
        const normNodeName = normalizeArabicForSearch(n.name);
        const nameMatch =
          (Boolean(normSearchQuery) &&
            (normNodeName.includes(normSearchQuery) ||
              normSearchQuery.includes(normNodeName))) ||
          matchesFlexibleArabicSearch(n.name, trimmedSearch);
        const idMatch = n.node_id.toLowerCase().includes(rawSearchLower);
        const geoMatch = (n.geo_footprint || []).some((g) =>
          matchesFlexibleArabicSearch(g, trimmedSearch)
        );
        if (!nameMatch && !idMatch && !geoMatch) {
          return false;
        }
      }

      return true;
    });
  }, [
    liveSearchNodes,
    adamGraphNodes,
    adamArcFilter,
    adamRepFilter,
    searchUnderSelectedNodeOnly,
    selectedAdamNode,
    adamFatherQuery,
    adamSearchQuery,
    getAncestorsChainForNode,
  ]);

  const filteredCodedNodesCount = useMemo(() => {
    if (liveSearchTotals) {
      return liveSearchTotals.coded;
    }
    return filteredAdamNodes.filter((n) => isAdamNodeStructurallyCoded(n))
      .length;
  }, [filteredAdamNodes, liveSearchTotals]);

  // Select node from search results -> fetch its full ancestor path from German Engine, expand all ancestors in tree, and scroll to it
  const handleSelectNodeFromSearchResults = async (
    targetNode: AdamTreeInteractiveNode
  ) => {
    setNodesById((prev) => ({
      ...prev,
      [targetNode.node_id]: {
        ...(prev[targetNode.node_id] || {}),
        ...targetNode,
      },
    }));
    setSelectedAdamNodeId(targetNode.node_id);
    setIsNodeInspectorOpen(true);

    // If codedOnlyTreeToggle is ON and the selected node is uncoded, turn off codedOnlyTreeToggle so it appears in the tree
    const nextCodedOnly =
      codedOnlyTreeToggle && !isAdamNodeStructurallyCoded(targetNode)
        ? false
        : codedOnlyTreeToggle;
    if (nextCodedOnly !== codedOnlyTreeToggle) {
      setCodedOnlyTreeToggle(false);
    }

    let ancestors = getAncestorsChainForNode(targetNode);

    // Inject local ancestor chain immediately so tree expands synchronously
    if (ancestors.length > 0) {
      const localPathTopDown = [...ancestors, targetNode];
      setServerChildrenByKey((prev) => {
        const next = { ...prev };
        for (let i = 0; i < localPathTopDown.length - 1; i++) {
          const pNode = localPathTopDown[i];
          const cNode = localPathTopDown[i + 1];
          for (const modeSuffix of ['coded', 'all']) {
            const key = `${pNode.node_id}__${modeSuffix}`;
            const existingList = next[key] || [];
            if (!existingList.some((e) => e.node_id === cNode.node_id)) {
              next[key] = [
                ...existingList,
                { node_id: cNode.node_id, skippedGenerations: 0 },
              ];
            }
          }
        }
        return next;
      });
    }

    // Fetch live ancestor chain from German Engine so even deep nodes (out of 474,949) expand their full tree branch!
    try {
      const resp = await fetch(
        `${GERMAN_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/node/${encodeURIComponent(
          targetNode.node_id
        )}`,
        { cache: 'no-store' }
      );
      if (resp.ok) {
        const data = await resp.json();
        const payload = data.data || data;
        const rawChain = Array.isArray(payload.ancestors_chain_to_adam)
          ? payload.ancestors_chain_to_adam
          : [];
        if (rawChain.length > 1) {
          const chainBottomUp: AdamTreeInteractiveNode[] = [];
          for (let i = 0; i < rawChain.length; i++) {
            const item = rawChain[i];
            const parentItem = i + 1 < rawChain.length ? rawChain[i + 1] : null;
            chainBottomUp.push(
              sanitizeAndNormalizeAdamNode({
                node_id: String(item.node_id || item.id || ''),
                name: String(item.name || ''),
                parent_id: parentItem
                  ? String(parentItem.node_id || parentItem.id || '')
                  : null,
                parent_name: parentItem
                  ? String(parentItem.name || '')
                  : undefined,
                arc_code: String(item.arc_code || 'UNASSIGNED'),
                representation: (item.representation ||
                  'INDIVIDUAL') as AdamTreeInteractiveNode['representation'],
                relation_nature: (item.relation_nature ||
                  'DIRECT') as AdamTreeInteractiveNode['relation_nature'],
                geo_footprint: [],
                enriched_sources: [],
                enriched_branches: [],
              })
            );
          }

          setNodesById((prev) => {
            const next = { ...prev };
            for (const cNode of chainBottomUp) {
              next[cNode.node_id] = {
                ...(next[cNode.node_id] || {}),
                ...cNode,
              };
            }
            return next;
          });

          ancestors = chainBottomUp.slice(1).reverse();

          // Inject each link of the chain into serverChildrenByKey so the tree branch is immediately visible
          const fullPathTopDown = [...ancestors, targetNode];
          setServerChildrenByKey((prev) => {
            const next = { ...prev };
            for (let i = 0; i < fullPathTopDown.length - 1; i++) {
              const pNode = fullPathTopDown[i];
              const cNode = fullPathTopDown[i + 1];
              for (const modeSuffix of ['coded', 'all']) {
                const key = `${pNode.node_id}__${modeSuffix}`;
                const existingList = next[key] || [];
                if (!existingList.some((e) => e.node_id === cNode.node_id)) {
                  next[key] = [
                    ...existingList,
                    { node_id: cNode.node_id, skippedGenerations: 0 },
                  ];
                }
              }
            }
            return next;
          });
        }
      }
    } catch {
      // Fallback to local ancestor chain
    }

    setExpandedNodeIds((prev) => {
      const next = new Set(prev);
      if (adamTopRootNode) {
        next.add(adamTopRootNode.node_id);
      }
      for (const anc of ancestors) {
        next.add(anc.node_id);
      }
      next.add(targetNode.node_id);
      return next;
    });

    // Ensure the node is visible if treeStartMode was MT_PEAKS and the node is above the 6 peaks
    if (treeStartMode === 'MT_PEAKS') {
      const peakIds = new Set(mtSixPeakRoots.map((p) => p.node_id));
      const isUnderPeaks =
        peakIds.has(targetNode.node_id) ||
        ancestors.some((a) => peakIds.has(a.node_id));
      if (!isUnderPeaks) {
        setTreeStartMode('ADAM_ROOT');
      }
    }

    setTimeout(() => {
      const domEl = document.getElementById(
        `adam-tree-node-btn-${targetNode.node_id}`
      );
      if (domEl && typeof domEl.scrollIntoView === 'function') {
        domEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 180);
  };

  // Open a matched Adam node directly inside the Adam Tree view in the same page:
  // 1) Populates & opens "🔍 البحث التفاعلي في شجرة آدم" with the direct search result
  // 2) Expands & scrolls "🧭 المستكشف الشجري التفاعلي في شجرة آدم" on the exact node
  // 3) Loads the node's full record in "⚙️ لوحة بيانات وتكويد السجل المختار (Node Coding Editor)"
  const handleOpenNodeDirectlyInAdamExplorer = (
    targetNode: AdamTreeInteractiveNode
  ) => {
    const cleanName = targetNode.name.replace(/\s*\(#\d+\)\s*$/, '').trim();
    setIsAdamSearchPanelOpen(true);
    setAdamSearchQuery(cleanName);
    setAdamFatherQuery('');
    setAdamArcFilter('');
    setAdamRepFilter('');
    setSearchUnderSelectedNodeOnly(false);
    setActiveSubTab('adam_tree_explorer');
    handleSelectNodeFromSearchResults(targetNode);
  };

  // Compute ancestor chain up to Adam (AS) for the selected node
  const selectedNodeAncestorsChain = useMemo(() => {
    if (!selectedAdamNode) return [];
    return getAncestorsChainForNode(selectedAdamNode);
  }, [selectedAdamNode, getAncestorsChainForNode]);

  const selectedParentNodeObj = useMemo(() => {
    if (!selectedAdamNode?.parent_id) return null;
    return (
      nodesById[selectedAdamNode.parent_id] ||
      MASTER_ADAM_NODES_MAP[selectedAdamNode.parent_id] ||
      null
    );
  }, [nodesById, selectedAdamNode]);

  // Rule 5.3: Check if current editor values have an Arc Code vs Representation conflict
  const editorCodingConflict = useMemo(() => {
    return checkArcCodeRepresentationConflict(editArcCode, editRepresentation);
  }, [editArcCode, editRepresentation]);

  // Compute pending changes diff for Mandatory Confirmation Modal
  const pendingNodeChangesDiff = useMemo(() => {
    if (!selectedAdamNode) return [];
    const diffs: Array<{
      fieldLabel: string;
      oldValue: string;
      newValue: string;
    }> = [];

    const trimmedName = editNodeName.trim() || selectedAdamNode.name;
    if (trimmedName !== selectedAdamNode.name) {
      diffs.push({
        fieldLabel: 'اسم السجل (name)',
        oldValue: selectedAdamNode.name,
        newValue: trimmedName,
      });
    }

    if (editArcCode !== selectedAdamNode.arc_code) {
      diffs.push({
        fieldLabel: 'الكود الهيكلي (Arc Code)',
        oldValue:
          selectedAdamNode.arc_code === 'UNASSIGNED'
            ? 'بدون كود (جد فردي)'
            : selectedAdamNode.arc_code,
        newValue:
          editArcCode === 'UNASSIGNED' ? 'بدون كود (جد فردي)' : editArcCode,
      });
    }

    if (editRepresentation !== selectedAdamNode.representation) {
      diffs.push({
        fieldLabel: 'تصنيف العقدة (Representation)',
        oldValue: selectedAdamNode.representation,
        newValue: editRepresentation,
      });
    }

    if (editRelationNature !== selectedAdamNode.relation_nature) {
      diffs.push({
        fieldLabel: 'طبيعة الرابط بالعقدة الأب',
        oldValue:
          selectedAdamNode.relation_nature === 'DIRECT'
            ? 'DIRECT — يظهر "بن"'
            : 'FROM — يظهر "من"',
        newValue:
          editRelationNature === 'DIRECT'
            ? 'DIRECT — يظهر "بن"'
            : 'FROM — يظهر "من"',
      });
    }

    const oldGeo = (selectedAdamNode.geo_footprint || []).join('، ');
    const newGeo = editGeoFootprint
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .join('، ');
    if (oldGeo !== newGeo) {
      diffs.push({
        fieldLabel: 'الموطن والانتشار الجغرافي',
        oldValue: oldGeo || '—',
        newValue: newGeo || '—',
      });
    }

    const oldBranches = (selectedAdamNode.enriched_branches || []).join('، ');
    const newBranches = editEnrichedBranches
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .join('، ');
    if (oldBranches !== newBranches) {
      diffs.push({
        fieldLabel: 'الفروع والأبناء المرتبطون بالسجل',
        oldValue: oldBranches || '—',
        newValue: newBranches || '—',
      });
    }

    const oldSources = (selectedAdamNode.enriched_sources || []).join(' | ');
    const newSources = editEnrichedSources
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .join(' | ');
    if (oldSources !== newSources) {
      diffs.push({
        fieldLabel: 'المصادر الموثقة وسجل الإثراء',
        oldValue: oldSources || '—',
        newValue: newSources || '—',
      });
    }

    return diffs;
  }, [
    selectedAdamNode,
    editNodeName,
    editArcCode,
    editRepresentation,
    editRelationNature,
    editGeoFootprint,
    editEnrichedBranches,
    editEnrichedSources,
  ]);

  const handleRequestSaveAdamNodeCoding = () => {
    if (!selectedAdamNode) return;
    setShowAdamSaveConfirmModal(true);
  };

  const handleConfirmAndSaveAdamNodeCoding = async () => {
    if (!selectedAdamNode) return;
    const resolvedRep = editorCodingConflict.hasConflict
      ? editorCodingConflict.suggestedRepresentation
      : editRepresentation;

    const updatedNode: AdamTreeInteractiveNode = {
      ...selectedAdamNode,
      node_id: selectedAdamNode.node_id,
      name: editNodeName.trim() || selectedAdamNode.name,
      arc_code: editArcCode,
      representation: resolvedRep,
      relation_nature: editRelationNature,
      geo_footprint: editGeoFootprint
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean),
      enriched_sources: editEnrichedSources
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      enriched_branches: editEnrichedBranches
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean),
    };

    // Strict Living-Persons Firewall guard even inside Adam Tree Editor
    const firewallCheck = validateHistoricalNodeOnly({
      name: updatedNode.name,
      relationLabel: updatedNode.name,
      isAlive: false,
      isHistoricalAncestor: true,
    });
    if (!firewallCheck.allowed) {
      setShowAdamSaveConfirmModal(false);
      showToast(`🛡️ ${firewallCheck.reasonAr}`);
      return;
    }

    // Non-Maestro Sandbox Protection: Stage edit instead of mutating Adam Master Tree directly
    if (!isMaestroDirectAdamWrite) {
      const parentNode = selectedAdamNode.parent_id
        ? nodesById[selectedAdamNode.parent_id]
        : undefined;
      const staged = await stageAdamTreeProposal({
        actionType: 'update_reference_node',
        targetNodeId: updatedNode.node_id,
        targetNodeName: updatedNode.name,
        parentNodeId: updatedNode.parent_id || undefined,
        parentNodeName: parentNode?.name || updatedNode.parent_name,
        ancestralChainPreview: parentNode?.name
          ? `${updatedNode.name} ← ${parentNode.name}`
          : updatedNode.name,
        sourceReferenceText:
          updatedNode.enriched_sources && updatedNode.enriched_sources.length > 0
            ? updatedNode.enriched_sources.join(' | ')
            : 'تحديث تكويد وبيانات عقدة مرجعية من محرر شجرة آدم',
        proposedNodePayload: {
          node_id: updatedNode.node_id,
          name: updatedNode.name,
          parent_id: updatedNode.parent_id ?? null,
          parent_name: parentNode?.name || updatedNode.parent_name,
          arc_code: updatedNode.arc_code,
          representation: updatedNode.representation,
          relation_nature: updatedNode.relation_nature,
          geo_footprint: updatedNode.geo_footprint,
          enriched_sources: updatedNode.enriched_sources,
          enriched_branches: updatedNode.enriched_branches,
        },
        previousNodeSnapshot: {
          node_id: selectedAdamNode.node_id,
          name: selectedAdamNode.name,
          parent_id: selectedAdamNode.parent_id ?? null,
          parent_name: selectedAdamNode.parent_name,
          arc_code: selectedAdamNode.arc_code,
          representation: selectedAdamNode.representation,
          relation_nature: selectedAdamNode.relation_nature,
          geo_footprint: selectedAdamNode.geo_footprint,
          enriched_sources: selectedAdamNode.enriched_sources,
          enriched_branches: selectedAdamNode.enriched_branches,
        },
        submittedByResearcherId: activeStaffMember?.id || 'staff_research_sandbox',
        submittedByResearcherName:
          activeStaffMember?.name || 'باحث هيئة الأنساب',
        approvedByManagerId:
          activeStaffMember?.role === 'مدير البحوث'
            ? activeStaffMember.id
            : undefined,
        approvedByManagerName:
          activeStaffMember?.role === 'مدير البحوث'
            ? activeStaffMember.name
            : undefined,
      });

      setShowAdamSaveConfirmModal(false);
      setIsNodeEditorUnlocked(false);
      if (!staged.ok) {
        showToast(`🛡️ ${staged.errorAr || 'تعذّر إرسال التعديل لطبقة الحماية.'}`);
        return;
      }
      showToast(
        `⏳ تم حفظ تعديل (${updatedNode.name}) في طبقة الحماية (Sandbox) — قيد التصديق النهائي للمايسترو ⏳`
      );
      return;
    }

    try {
      await fetch(
        `${GERMAN_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/update-node`,
        {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedNode),
        }
      );
    } catch {
      // Proceed with local state update if offline
    }

    setNodesById((prev) => ({
      ...prev,
      [selectedAdamNode.node_id]: updatedNode,
    }));
    setSelectedAdamNodeId(updatedNode.node_id);
    setShowAdamSaveConfirmModal(false);
    setIsNodeEditorUnlocked(false);
    showToast(
      `✅ تم اعتماد وتحديث سجل (${updatedNode.name}) في قاعدة بيانات شجرة آدم المركزية بنجاح!`
    );
  };

  const handleAddChildNodeToAdam = async () => {
    if (!selectedAdamNode || !newChildName.trim()) return;
    const trimmedChildName = newChildName.trim();

    // Strict Living-Persons Firewall check: block any contemporary/living markers from entering Adam Tree
    const firewallCheck = validateHistoricalNodeOnly({
      name: trimmedChildName,
      relationLabel: trimmedChildName,
      isAlive: false,
      isHistoricalAncestor: true,
    });
    if (!firewallCheck.allowed) {
      showToast(`🛡️ ${firewallCheck.reasonAr}`);
      return;
    }

    const newId = `ADAM-CUSTOM-${Date.now().toString().slice(-5)}`;
    const childConflict = checkArcCodeRepresentationConflict(
      newChildArcCode,
      newChildRepresentation
    );
    const childNode: AdamTreeInteractiveNode = {
      node_id: newId,
      name: trimmedChildName,
      parent_id: selectedAdamNode.node_id,
      parent_name: selectedAdamNode.name,
      arc_code: newChildArcCode,
      representation: childConflict.hasConflict
        ? childConflict.suggestedRepresentation
        : newChildRepresentation,
      relation_nature: newChildRelationNature,
      geo_footprint: newChildGeo
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean),
      enriched_sources: [],
      enriched_branches: [],
    };

    // Non-Maestro Sandbox Protection: Stage proposed vertical historical node instead of direct master write
    if (!isMaestroDirectAdamWrite) {
      const staged = await stageAdamTreeProposal({
        actionType: 'add_vertical_link',
        targetNodeId: childNode.node_id,
        targetNodeName: childNode.name,
        parentNodeId: selectedAdamNode.node_id,
        parentNodeName: selectedAdamNode.name,
        ancestralChainPreview: `${childNode.name} ← ${selectedAdamNode.name}`,
        sourceReferenceText: `اقتراح إضافة حلقة تاريخية أسفل (${selectedAdamNode.name}) من محرر شجرة آدم`,
        proposedNodePayload: {
          node_id: childNode.node_id,
          name: childNode.name,
          parent_id: selectedAdamNode.node_id,
          parent_name: selectedAdamNode.name,
          arc_code: childNode.arc_code,
          representation: childNode.representation,
          relation_nature: childNode.relation_nature,
          geo_footprint: childNode.geo_footprint,
          enriched_sources: childNode.enriched_sources,
          enriched_branches: childNode.enriched_branches,
        },
        submittedByResearcherId: activeStaffMember?.id || 'staff_research_sandbox',
        submittedByResearcherName:
          activeStaffMember?.name || 'باحث هيئة الأنساب',
        approvedByManagerId:
          activeStaffMember?.role === 'مدير البحوث'
            ? activeStaffMember.id
            : undefined,
        approvedByManagerName:
          activeStaffMember?.role === 'مدير البحوث'
            ? activeStaffMember.name
            : undefined,
      });

      setNewChildName('');
      setShowAddChildForm(false);
      if (!staged.ok) {
        showToast(`🛡️ ${staged.errorAr || 'تعذّر حفظ العقدة في طبقة الحماية.'}`);
        return;
      }
      showToast(
        `⏳ تم إرسال العقدة التاريخية (${childNode.name}) أسفل (${selectedAdamNode.name}) إلى طبقة الحماية — قيد التصديق النهائي للمايسترو ⏳`
      );
      return;
    }

    try {
      await fetch(
        `${GERMAN_ENGINE_BASE_URL}/api/v1/juthori/adam-tree/update-node`,
        {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(childNode),
        }
      );
    } catch {
      // Proceed with local state update
    }

    setNodesById((prev) => ({
      ...prev,
      [newId]: childNode,
    }));
    setExpandedNodeIds((prev) => new Set([...prev, selectedAdamNode.node_id, newId]));
    setSelectedAdamNodeId(newId);
    setNewChildName('');
    setShowAddChildForm(false);
    showToast(
      `تم إدراج العقدة الجديدة (${childNode.name}) تحت (${selectedAdamNode.name}) في شجرة آدم ✓`
    );
  };

  // =========================================================================
  // TAB 4: DRAG & DROP LINKING WORKBENCH STATE
  // =========================================================================
  const [droppedNodes, setDroppedNodes] = useState<ExtractableLineageNode[]>([]);
  const [selectedAdamTargetChain, setSelectedAdamTargetChain] = useState<string>(
    'بني لام ⬅️ طيء ⬅️ كهلان ⬅️ سبأ ⬅️ قحطان ⬅️ آدم'
  );
  const [approveSourcesChecked, setApproveSourcesChecked] = useState(true);
  const [isDraggingOverDropzone, setIsDraggingOverDropzone] = useState(false);

  const handleDragStartNode = (
    e: React.DragEvent<HTMLDivElement>,
    node: ExtractableLineageNode
  ) => {
    e.dataTransfer.setData('application/json', JSON.stringify(node));
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  const handleDropIntoAdamZone = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOverDropzone(false);
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (!raw) return;
      const node: ExtractableLineageNode = JSON.parse(raw);
      setDroppedNodes((prev) =>
        prev.some((n) => n.id === node.id) ? prev : [...prev, node]
      );
    } catch {
      // Ignore invalid payload
    }
  };

  // =========================================================================
  // TAB 5: ADAM PRIME BRIDGE STATE (ZERO DUMMY DATA!)
  // =========================================================================
  const [adamPrimeBundles, setAdamPrimeBundles] = useState<
    AdamPrimeCompletedBundle[]
  >([]);
  const [customJsonInput, setCustomJsonInput] = useState('');

  // =========================================================================
  // 4 OFFICIAL RESEARCHER DECISION ACTIONS (FOR TAB 2 & TAB 4)
  // =========================================================================
  // Action A: اعتماد ربط العمود بشجرة آدم وإثراء السجل وإقفال التذكرة
  const handleActionAApproveAndLinkToAdam = async (
    ticket: ResearcherStudioTicket
  ) => {
    const includedIdx = getTicketIncludedIndices(ticket);
    const primaryIdx = primarySourceIndexByTicket[ticket.id] ?? 0;
    const evList = ticket.corroboratingEvidence || [];

    const lake2SelectedCitations =
      evList.length > 0
        ? evList
            .filter((_, idx) => includedIdx.includes(idx))
            .map((ev, idx) => {
              const note = sourceResearcherNotes[`${ticket.id}-${idx}`];
              const base = formatAlphaEvidenceCitation(ev);
              return note ? `${base} — [تحقيق الباحث: ${note}]` : base;
            })
        : ticket.copilotSources.map((s) => s.bookCitation);

    const attachedLake3Ids = includedLake3IdsByTicket[ticket.id] || [];
    const lake3SelectedCitations = (ticket.lake3UnlinkedProjects || [])
      .filter((r) => attachedLake3Ids.includes(r.record_id))
      .map(
        (r) =>
          `${r.project_source} (${r.family_or_tribe_name}) — [رافد البحيرة 3]`
      );

    const selectedCitations = [
      ...lake2SelectedCitations,
      ...lake3SelectedCitations,
    ];

    const liveNodes = getLivePreviewNodesForTicket(ticket);
    const primaryEv = evList[primaryIdx] || evList[0];
    const primaryChain = splitAncestorsChain(primaryEv?.lineage_ancestors);
    const resolvedSubRoot =
      liveNodes[1]?.name || primaryChain[1] || ticket.subRootName;
    const resolvedMotherTribe =
      liveNodes[liveNodes.length - 1]?.name ||
      primaryChain[primaryChain.length - 1] ||
      ticket.motherTribeName;
    const customBridgeChain =
      appliedAdamBridgeByTicket[ticket.id] ||
      ticket.suggestedAdamBridge?.adam_chain_preview ||
      selectedAdamTargetChain;

    // 1. Add or update the family node inside our live Adam Tree Graph
    const parentAdamMatch = inspectNameInAdamMasterTree(
      resolvedMotherTribe,
      adamGraphNodes
    );
    const parentAdamNodeId =
      parentAdamMatch.matchedNode?.node_id || 'ADAM_BANILAM_302';

    const newAdamNodeId =
      ticket.adamNodeId || `ADAM-LINKED-${Date.now().toString().slice(-5)}`;

    const newlyLinkedAdamNode: AdamTreeInteractiveNode = {
      node_id: newAdamNodeId,
      name: ticket.familyName,
      parent_id: parentAdamNodeId,
      arc_code: 'FE0',
      representation: 'FAMILY',
      relation_nature: 'DIRECT_DESCENDANT',
      geo_footprint: ticket.inferredCountries || [ticket.locationLabel],
      enriched_sources: selectedCitations,
      enriched_branches: [resolvedSubRoot],
    };

    const ticketTierA = resolveTicketPriorityTier(ticket);
    const sourceTrackLabelArA =
      ticketTierA === 'ASSIGNED_RESEARCH'
        ? 'تكليف بوصلة الجذور'
        : ticketTierA === 'P3_PROACTIVE_ALPHA_ENRICHMENT'
        ? 'إثراء استباقي'
        : ticketTierA === 'P4_LAKE4_MULTI_SOURCE_HARVEST'
        ? 'منجم التفريغ الآلي'
        : 'تحقيق مشترك';
    const actorMemberA = activeResearchManagers.find(
      (m) =>
        (activeStaffMember?.id && m.id === activeStaffMember.id) ||
        m.name.trim() === (activeStaffMember?.name || '').trim()
    );
    const actorScopeLabelA = actorMemberA?.jurisdictionScope
      ? formatJurisdictionBrief(actorMemberA.jurisdictionScope)
      : undefined;

    // Always stage historical enrichment into Adam Tree Sandbox so it appears immediately in Sovereign Approval
    await stageAdamTreeProposal({
      actionType: 'relink_branch',
      targetNodeId: newAdamNodeId,
      targetNodeName: ticket.familyName,
      parentNodeId: parentAdamNodeId,
      parentNodeName: resolvedMotherTribe,
      ancestralChainPreview: `${liveNodes
        .map((n) => n.name)
        .join(' ← ')} ← ${resolvedMotherTribe}`,
      sourceReferenceText:
        selectedCitations.join(' | ') ||
        `توثيق مرصد البحوث للتذكرة ${ticket.id}`,
      proposedNodePayload: {
        node_id: newAdamNodeId,
        name: ticket.familyName,
        parent_id: parentAdamNodeId,
        parent_name: resolvedMotherTribe,
        arc_code: 'FE0',
        representation: 'FAMILY',
        relation_nature: 'DIRECT_DESCENDANT',
        geo_footprint: ticket.inferredCountries || [ticket.locationLabel],
        enriched_sources: selectedCitations,
        enriched_branches: [resolvedSubRoot],
      },
      submittedByResearcherId:
        activeStaffMember?.id || 'staff_research_observatory',
      submittedByResearcherName:
        activeStaffMember?.name ||
        ticket.assignedResearcherName ||
        'مدير البحوث',
      submittedByResearcherScope: actorScopeLabelA,
      sourceTrackLabelAr: sourceTrackLabelArA,
      approvedByManagerId: isResearchManagerOrAdmin
        ? activeStaffMember?.id || 'research_manager'
        : undefined,
      approvedByManagerName: isResearchManagerOrAdmin
        ? activeStaffMember?.name || 'مدير البحوث'
        : undefined,
      sourceTicketId: ticket.id,
      sourceFamilyName: ticket.familyName,
    });

    // 2. Call German Engine HTTPS endpoint + mark-alpha-bridged for Neo4j deduplication
    const closePayload = {
      ticket_id: ticket.id.replace(/^#/, ''),
      target_adam_node_id: String(newAdamNodeId),
      approved_sources: selectedCitations,
      approved_branches: [resolvedSubRoot],
      approved_locations: (
        ticket.inferredCountries || [ticket.locationLabel]
      ).join(' ، '),
      researcher_notes: `تم اعتماد ربط (${liveNodes
        .map((n) => n.name)
        .join(' ⬅️ ')}) بشجرة آدم`,
    };

    try {
      await fetch(
        `${GERMAN_ENGINE_BASE_URL}/api/v1/juthori/researcher/close-enrichment-ticket`,
        {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(closePayload),
        }
      );
    } catch {
      try {
        await fetch('/api/v1/juthori/researcher/close-enrichment-ticket', {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(closePayload),
        });
      } catch {
        // Offline fallback
      }
    }

    const allAlphaIds = Array.from(
      new Set(
        [ticket.alphaId, ...evList.map((e) => e.alpha_id)]
          .map((id) => String(id || '').trim())
          .filter(Boolean)
      )
    );

    await markAlphaNodeBridgedOnServer({
      ticketId: ticket.id,
      familyName: ticket.familyName,
      adamNodeId: newAdamNodeId,
      bridgedChain: liveNodes.map((n) => n.name),
      verifiedSources: selectedCitations,
      alphaIds: allAlphaIds,
      handlingTimeSeconds: Math.max(18, activeTicketElapsedSeconds || 45),
    });

    // 3. Update Firestore ticket status & send real customer notification
    let resolvedFirestoreDocId = ticket.firestoreDocId;
    if (!resolvedFirestoreDocId) {
      const createdDoc = await saveGeneratedResearchTicketToFirebase({
        ticketId: ticket.id,
        alphaId: ticket.alphaId,
        adamNodeId: newAdamNodeId,
        ticketCategory: ticket.ticketCategory || 'ALPHA_TO_ADAM_LINK',
        familyName: ticket.familyName,
        subRootName: resolvedSubRoot,
        motherTribeName: resolvedMotherTribe,
        originCountry: ticket.inferredCountries?.[0] || 'الجزيرة العربية',
        originRegion: ticket.locationLabel,
        clientName: ticket.clientName,
        verifiedSources: selectedCitations,
        corroboratingAlphaEvidence: evList,
        fullStitchedLineage: ticket.fullStitchedLineage || [],
        extractedNodes: liveNodes,
      });
      resolvedFirestoreDocId = createdDoc.id;
    }

    if (resolvedFirestoreDocId) {
      const staffId = activeStaffMember?.id || 'staff_research_observatory';
      const staffName =
        activeStaffMember?.name ||
        ticket.assignedResearcherName ||
        'مدير البحوث — مرصد جذوري';
      const nextFirestoreStage = isExecutiveUser ? 'RESOLVED' : 'IN_REVIEW';
      await updateResearchTicketFullInFirebase(resolvedFirestoreDocId, {
        status: nextFirestoreStage,
        lifecycleStage: nextFirestoreStage,
        adamNodeId: newAdamNodeId,
        verifiedSources: selectedCitations.join(' | '),
      });
      void logTeamAction({
        action_type: isExecutiveUser ? 'APPROVE' : 'STATUS_CHANGE',
        module_key: 'RESEARCH',
        module_label_ar: 'مرصد البحوث',
        target_ref: resolvedFirestoreDocId,
        summary_ar: isExecutiveUser
          ? `اعتماد وتوثيق ربط عائلة (${ticket.familyName}) في شجرة آدم`
          : `رفع مسودة توثيق عائلة (${ticket.familyName}) للمراجعة السيادية`,
        details: {
          ticketId: resolvedFirestoreDocId,
          familyName: ticket.familyName,
          nextStage: nextFirestoreStage,
        },
      });
      if (isExecutiveUser) {
        await updateTicketLifecycleAndResolutionByStaff({
          ticketId: resolvedFirestoreDocId,
          stage: 'RESOLVED',
          researcherId: staffId,
          researcherName: staffName,
          messageBody: `تم اعتماد وتوثيق ربط عائلة (${ticket.familyName}) بعمود نسبها التاريخي (${resolvedSubRoot} ⬅️ ${resolvedMotherTribe}) حتى آدم عليه السلام، ويمكنكم الآن اعتماده في سجلكم بنقرة واحدة.`,
          researchFindings: `تم التحقق من سلسلة النسب واعتماد اتصال الأسرة بـ (${resolvedSubRoot}) من قبيلة (${resolvedMotherTribe}) وتوثيق (${selectedCitations.length}) مراجع تاريخية.`,
          verifiedSources: selectedCitations.join(' | '),
          resolutionPayload: {
            decisionTitle: `قرار توثيق نسبي معتمد — عائلة ${ticket.familyName}`,
            verifiedRootBranch: resolvedSubRoot,
            verifiedRootTribe: resolvedMotherTribe,
            certifiedAncestorName: liveNodes[0]?.name || undefined,
            certifiedAncestorRank: liveNodes[0]?.nodeCode
              ? `عقدة معتمدة (${liveNodes[0].nodeCode})`
              : 'جد مرجعي معتمد بالمرصد',
            verifiedCitation: selectedCitations.join(' | '),
            summaryNotes: `تم ربط وتوثيق السلسلة (${liveNodes
              .map((n) => n.name)
              .join(' ⬅️ ')}) في شجرة آدم.`,
          },
        }).catch(() => {});
      }
    }
    if (
      isExecutiveUser &&
      ticket.userId &&
      ticket.userId !== 'system_proactive_miner'
    ) {
      await sendCustomerNotification({
        userId: ticket.userId,
        title: `🎉 تم اعتماد وربط عمود نسب (${ticket.familyName}) بشجرة آدم!`,
        body: `اعتمد فريق التحقيق ربط (${liveNodes
          .map((n) => n.name)
          .join(' ⬅️ ')}) حتى آدم عليه السلام مع توثيق (${selectedCitations.length}) مراجع تاريخية.`,
        category: 'ticket_update',
        senderRole: 'researcher',
      });
    }

    const savedWfA = await upsertTicketWorkflowState({
      entityId: ticket.id,
      entityType: 'research_ticket',
      assignedResearcherId:
        activeStaffMember?.id ||
        resolveTicketEffectiveJurisdiction(ticket).assignedId ||
        'researcher',
      assignedResearcherName:
        activeStaffMember?.name ||
        resolveTicketEffectiveJurisdiction(ticket).assignedName ||
        'مدير البحوث',
      workflowState: isExecutiveUser
        ? 'SOVEREIGN_APPROVED'
        : 'PENDING_SOVEREIGN_APPROVAL',
      sourceTrackLabelAr: sourceTrackLabelArA,
      geoCountry: ticket.inferredCountries?.[0] || ticket.locationLabel,
      updatedBy: activeStaffMember?.name || 'مدير البحوث',
    });
    setTicketStateMap((prev) => ({
      ...prev,
      [ticket.id]: savedWfA,
    }));

    // 4. Record KPI Telemetry
    recordKpiTicketCompletion(ticket, selectedCitations.length);

    let nextOpenTicketId: string | undefined;
    setTickets((prev) => {
      const updated = prev.map((t) =>
        t.id === ticket.id
          ? {
              ...t,
              firestoreDocId: resolvedFirestoreDocId,
              status: isExecutiveUser
                ? ('CLOSED_AND_ENRICHED' as const)
                : ('investigating' as const),
              lifecycleStage: isExecutiveUser
                ? ('RESOLVED' as const)
                : ('IN_REVIEW' as const),
              extractedNodes: liveNodes,
              subRootName: resolvedSubRoot,
              motherTribeName: resolvedMotherTribe,
            }
          : t
      );
      const nextOpen = updated
        .filter(
          (t) =>
            t.id !== ticket.id &&
            t.status !== 'CLOSED_AND_ENRICHED' &&
            t.status !== 'merged_closed'
        )
        .sort((a, b) => priorityRankScore(a) - priorityRankScore(b))[0];
      nextOpenTicketId = nextOpen?.id;
      return updated;
    });

    // Mandatory Sovereign Approval Closure: Only GM/Maestro writes directly to canonical Adam Tree
    if (isExecutiveUser) {
      onApproveAlphaMergeIntoAdam({
        familyName: ticket.familyName,
        subRootName: resolvedSubRoot,
        motherTribeName: resolvedMotherTribe,
        approveSources: true,
        isAdamEnrichmentOnly: false,
        addedVerifiedSources: selectedCitations,
        addedSiblingBranches: [resolvedSubRoot],
        addedLocations: ticket.inferredCountries || [ticket.locationLabel],
        customExtractedNodes: liveNodes,
        customJunctionNodeName: customBridgeChain,
      });
    }

    setSovereignCompletionBanner({
      familyName: ticket.familyName,
      addedLinksCount: Math.max(1, liveNodes.length),
      nextTicketId: nextOpenTicketId,
    });
    showToast(
      isExecutiveUser
        ? `✅ تم التصديق السيادي ودمج عمود نسب (${ticket.familyName}) في شجرة آدم الأم بنجاح ✓`
        : `👑 تم إكمال التحقيق وإحالة مخرجات عائلة (${ticket.familyName}) إلى طابور التصديق السيادي لإثراء شجرة آدم بانتظار اعتماد المايسترو/المدير العام ✓`
    );
  };

  // Action B: اعتماد إثراء المصادر والفروع فقط (للعقد الموجودة مسبقاً في شجرة آدم)
  const handleActionBEnrichExistingAdamNode = async (
    ticket: ResearcherStudioTicket
  ) => {
    const includedIdx = getTicketIncludedIndices(ticket);
    const evList = ticket.corroboratingEvidence || [];
    const selectedCitations =
      evList.length > 0
        ? evList
            .filter((_, idx) => includedIdx.includes(idx))
            .map((ev) => formatAlphaEvidenceCitation(ev))
        : ticket.copilotSources.map((s) => s.bookCitation);

    const parsedBranches = enrichmentBranchesInput
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedNotables = enrichmentNotablesInput
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedLocations = enrichmentLocationsInput
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const closePayloadB = {
      ticket_id: ticket.id.replace(/^#/, ''),
      target_adam_node_id: String(ticket.adamNodeId || '352'),
      approved_sources: selectedCitations,
      approved_branches: parsedBranches,
      approved_locations: parsedLocations.join(' ، '),
      researcher_notes: `تم اعتماد إثراء المراجع والفروع في مرصد البحوث (${ticket.familyName})`,
    };

    try {
      await fetch(
        `${GERMAN_ENGINE_BASE_URL}/api/v1/juthori/researcher/close-enrichment-ticket`,
        {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(closePayloadB),
        }
      );
    } catch {
      try {
        await fetch('/api/v1/juthori/researcher/close-enrichment-ticket', {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(closePayloadB),
        });
      } catch {
        // Offline fallback
      }
    }

    const allAlphaIdsB = Array.from(
      new Set(
        [ticket.alphaId, ...evList.map((e) => e.alpha_id)]
          .map((id) => String(id || '').trim())
          .filter(Boolean)
      )
    );

    await markAlphaNodeBridgedOnServer({
      ticketId: ticket.id,
      familyName: ticket.familyName,
      adamNodeId: ticket.adamNodeId || '352',
      bridgedChain: getLivePreviewNodesForTicket(ticket).map((n) => n.name),
      verifiedSources: selectedCitations,
      alphaIds: allAlphaIdsB,
      handlingTimeSeconds: Math.max(18, activeTicketElapsedSeconds || 45),
    });

    let resolvedFirestoreDocIdB = ticket.firestoreDocId;
    if (!resolvedFirestoreDocIdB) {
      const createdDocB = await saveGeneratedResearchTicketToFirebase({
        ticketId: ticket.id,
        alphaId: ticket.alphaId,
        adamNodeId: ticket.adamNodeId,
        ticketCategory: ticket.ticketCategory || 'ADAM_NODE_ENRICHMENT',
        familyName: ticket.familyName,
        subRootName: ticket.subRootName,
        motherTribeName: ticket.motherTribeName,
        originCountry: ticket.inferredCountries?.[0] || 'الجزيرة العربية',
        originRegion: ticket.locationLabel,
        clientName: ticket.clientName,
        verifiedSources: selectedCitations,
        corroboratingAlphaEvidence: evList,
      });
      resolvedFirestoreDocIdB = createdDocB.id;
    }

    if (resolvedFirestoreDocIdB) {
      const staffId = activeStaffMember?.id || 'staff_research_observatory';
      const staffName =
        activeStaffMember?.name ||
        ticket.assignedResearcherName ||
        'مدير البحوث — مرصد جذوري';
      const nextStageB = isExecutiveUser ? 'RESOLVED' : 'IN_REVIEW';
      await updateResearchTicketFullInFirebase(resolvedFirestoreDocIdB, {
        status: nextStageB,
        lifecycleStage: nextStageB,
        verifiedSources: selectedCitations.join(' | '),
      });
      if (isExecutiveUser) {
        await updateTicketLifecycleAndResolutionByStaff({
          ticketId: resolvedFirestoreDocIdB,
          stage: 'RESOLVED',
          researcherId: staffId,
          researcherName: staffName,
          messageBody: `تم إثراء وتوثيق سجل عائلة (${ticket.familyName}) بالمراجع والفروع التاريخية الإضافية في شجرة آدم.`,
          researchFindings: `تم تدقيق وإثراء عقدة (${ticket.familyName}) في شجرة آدم بعدد (${selectedCitations.length}) مصادر موثقة.`,
          verifiedSources: selectedCitations.join(' | '),
          resolutionPayload: {
            decisionTitle: `قرار إثراء وتوثيق مرجعي — عائلة ${ticket.familyName}`,
            verifiedRootBranch: ticket.subRootName || undefined,
            verifiedRootTribe: ticket.motherTribeName || undefined,
            verifiedCitation: selectedCitations.join(' | '),
            summaryNotes: `تم اعتماد إثراء السجل بالمصادر والفروع التاريخية الموثقة.`,
          },
        }).catch(() => {});
      }
    }

    const ticketTierB = resolveTicketPriorityTier(ticket);
    const sourceTrackLabelArB =
      ticketTierB === 'ASSIGNED_RESEARCH'
        ? 'تكليف بوصلة الجذور'
        : ticketTierB === 'P3_PROACTIVE_ALPHA_ENRICHMENT'
        ? 'إثراء استباقي'
        : ticketTierB === 'P4_LAKE4_MULTI_SOURCE_HARVEST'
        ? 'منجم التفريغ الآلي'
        : 'تحقيق مشترك';
    const actorMemberB = activeResearchManagers.find(
      (m) =>
        (activeStaffMember?.id && m.id === activeStaffMember.id) ||
        m.name.trim() === (activeStaffMember?.name || '').trim()
    );
    const actorScopeLabelB = actorMemberB?.jurisdictionScope
      ? formatJurisdictionBrief(actorMemberB.jurisdictionScope)
      : undefined;

    // Stage reference & branch enrichments into Adam Tree Sovereign Approval sandbox
    await stageAdamTreeProposal({
      actionType: 'update_reference_node',
      targetNodeId: String(ticket.adamNodeId || `ADAM-ENR-${Date.now().toString().slice(-5)}`),
      targetNodeName: ticket.familyName,
      parentNodeName: ticket.motherTribeName || ticket.subRootName,
      ancestralChainPreview: `${ticket.familyName} ← ${ticket.subRootName || ''} ← ${ticket.motherTribeName || ''}`,
      sourceReferenceText:
        selectedCitations.join(' | ') ||
        `إثراء مراجع وفروع التذكرة ${ticket.id}`,
      proposedNodePayload: {
        node_id: String(ticket.adamNodeId || `ADAM-ENR-${Date.now().toString().slice(-5)}`),
        name: ticket.familyName,
        parent_id: null,
        parent_name: ticket.motherTribeName || ticket.subRootName,
        arc_code: 'FE0',
        representation: 'FAMILY',
        relation_nature: 'DIRECT_DESCENDANT',
        geo_footprint: parsedLocations.length > 0 ? parsedLocations : [ticket.locationLabel],
        enriched_sources: selectedCitations,
        enriched_branches: parsedBranches,
      },
      submittedByResearcherId:
        activeStaffMember?.id || 'staff_research_observatory',
      submittedByResearcherName:
        activeStaffMember?.name ||
        ticket.assignedResearcherName ||
        'مدير البحوث',
      submittedByResearcherScope: actorScopeLabelB,
      sourceTrackLabelAr: sourceTrackLabelArB,
      approvedByManagerId: isResearchManagerOrAdmin
        ? activeStaffMember?.id || 'research_manager'
        : undefined,
      approvedByManagerName: isResearchManagerOrAdmin
        ? activeStaffMember?.name || 'مدير البحوث'
        : undefined,
      sourceTicketId: ticket.id,
      sourceFamilyName: ticket.familyName,
    });

    const savedWfB = await upsertTicketWorkflowState({
      entityId: ticket.id,
      entityType: 'research_ticket',
      assignedResearcherId:
        activeStaffMember?.id ||
        resolveTicketEffectiveJurisdiction(ticket).assignedId ||
        'researcher',
      assignedResearcherName:
        activeStaffMember?.name ||
        resolveTicketEffectiveJurisdiction(ticket).assignedName ||
        'مدير البحوث',
      workflowState: isExecutiveUser
        ? 'SOVEREIGN_APPROVED'
        : 'PENDING_SOVEREIGN_APPROVAL',
      sourceTrackLabelAr: sourceTrackLabelArB,
      geoCountry: parsedLocations[0] || ticket.inferredCountries?.[0] || ticket.locationLabel,
      updatedBy: activeStaffMember?.name || 'مدير البحوث',
    });
    setTicketStateMap((prev) => ({
      ...prev,
      [ticket.id]: savedWfB,
    }));

    recordKpiTicketCompletion(ticket, selectedCitations.length);

    let nextOpenTicketIdB: string | undefined;
    setTickets((prev) => {
      const updated = prev.map((t) =>
        t.id === ticket.id
          ? {
              ...t,
              firestoreDocId: resolvedFirestoreDocIdB,
              status: isExecutiveUser
                ? ('CLOSED_AND_ENRICHED' as const)
                : ('investigating' as const),
              lifecycleStage: isExecutiveUser
                ? ('RESOLVED' as const)
                : ('IN_REVIEW' as const),
            }
          : t
      );
      const nextOpen = updated
        .filter(
          (t) =>
            t.id !== ticket.id &&
            t.status !== 'CLOSED_AND_ENRICHED' &&
            t.status !== 'merged_closed'
        )
        .sort((a, b) => priorityRankScore(a) - priorityRankScore(b))[0];
      nextOpenTicketIdB = nextOpen?.id;
      return updated;
    });

    // Mandatory Sovereign Approval Closure: Only GM/Maestro writes directly to canonical Adam Tree
    if (isExecutiveUser) {
      onApproveAlphaMergeIntoAdam({
        familyName: ticket.familyName,
        subRootName: ticket.subRootName,
        motherTribeName: ticket.motherTribeName,
        approveSources: true,
        isAdamEnrichmentOnly: true,
        addedVerifiedSources: selectedCitations,
        addedSiblingBranches: parsedBranches,
        addedNotables: parsedNotables,
        addedLocations: parsedLocations,
      });
    }

    setSovereignCompletionBanner({
      familyName: ticket.familyName,
      addedLinksCount: Math.max(1, selectedCitations.length),
      nextTicketId: nextOpenTicketIdB,
    });
    showToast(
      isExecutiveUser
        ? `✅ تم التصديق السيادي وإثراء عقدة (${ticket.familyName}) في شجرة آدم بنجاح ✓`
        : `👑 تم إكمال إثراء المراجع والفروع لعائلة (${ticket.familyName}) وإحالتها لطابور التصديق السيادي بانتظار اعتماد المايسترو/المدير العام ✓`
    );
  };

  // Specialist Researcher Action: Prepare link & sources and escalate for Research Manager review
  const handleResearcherSubmitForManagerReview = async (
    ticket: ResearcherStudioTicket
  ) => {
    const liveNodes = getLivePreviewNodesForTicket(ticket);
    const includedIdx = getTicketIncludedIndices(ticket);
    const evList = ticket.corroboratingEvidence || [];
    const selectedCitations =
      evList.length > 0
        ? evList
            .filter((_, idx) => includedIdx.includes(idx))
            .map((ev) => formatAlphaEvidenceCitation(ev))
        : ticket.copilotSources.map((s) => s.bookCitation);

    const docId = ticket.firestoreDocId || ticket.id;
    const summaryText = `تجهيز باحث مختص (${activeStaffMember?.name || 'باحث'}): السلسلة المقترحة (${liveNodes
      .map((n) => n.name)
      .join(' ← ')}) مع (${selectedCitations.length}) مصادر موثقة — جاهز لاعتماد مدير البحوث.`;

    try {
      await updateResearchTicketFullInFirebase(docId, {
        status: 'IN_REVIEW',
        lifecycleStage: 'IN_REVIEW',
        researchFindings: summaryText,
        verifiedSources: selectedCitations.join(' | '),
      });
      void logTeamAction({
        action_type: 'STATUS_CHANGE',
        module_key: 'RESEARCH',
        module_label_ar: 'مرصد البحوث',
        target_ref: docId,
        summary_ar: `رفع تجهيز تذكرة عائلة (${ticket.familyName}) إلى مدير البحوث`,
      });
    } catch {
      // keep local state synchronized
    }

    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticket.id
          ? {
              ...t,
              lifecycleStage: 'IN_REVIEW',
              extractedNodes: liveNodes,
            }
          : t
      )
    );
    showToast(
      `تم رفع تجهيز الربط والمصادر لتذكرة عائلة (${ticket.familyName}) إلى مدير البحوث للمراجعة والاعتماد النهائي ✓`
    );
  };

  // Research Manager 1-Click Researcher Assignment Handler
  const assignableResearchers = useMemo(() => {
    const merged = new Map<string, TeamMemberRecord>();
    for (const m of staffList || []) {
      if (m.status !== 'موقوف') merged.set(m.id, m);
    }
    for (const m of researchManagersList || []) {
      if (m.status !== 'موقوف' && !merged.has(m.id)) merged.set(m.id, m);
    }
    return Array.from(merged.values()).filter((m) => {
      const r = normalizeRole(m.role);
      return (
        r === 'باحث مختص' ||
        r === 'مدير البحوث' ||
        r === 'المدير العام' ||
        r === 'المايسترو'
      );
    });
  }, [staffList, researchManagersList]);

  const handleQuickAssignTicketToResearcher = async (
    ticket: ResearcherStudioTicket,
    targetStaffId: string,
    overrideOutOfScope = false
  ) => {
    const targetMember =
      activeResearchManagers.find((m) => m.id === targetStaffId) ||
      assignableResearchers.find((m) => m.id === targetStaffId);
    if (!targetMember) return;
    setAssigningTicketId(ticket.id);
    try {
      const docId = ticket.firestoreDocId || ticket.id;
      await updateResearchTicketFullInFirebase(docId, {
        assignedResearcherId: targetMember.id,
        assignedResearcherName: targetMember.name,
        status: 'IN_REVIEW',
        lifecycleStage: 'IN_REVIEW',
      }).catch(() => {});
      void logTeamAction({
        action_type: 'UPDATE',
        module_key: 'RESEARCH',
        module_label_ar: 'مرصد البحوث',
        target_ref: docId,
        summary_ar: `إسناد تذكرة عائلة (${ticket.familyName}) إلى ${targetMember.name}`,
        details: {
          ticketId: docId,
          assignedResearcherId: targetMember.id,
          assignedResearcherName: targetMember.name,
        },
      });

      const meta = resolveTicketEffectiveJurisdiction(ticket);
      const savedWf = await upsertTicketWorkflowState({
        entityId: ticket.id,
        entityType: 'research_ticket',
        assignedResearcherId: targetMember.id,
        assignedResearcherName: targetMember.name,
        workflowState:
          meta.workflowState === 'SOVEREIGN_APPROVED'
            ? 'SOVEREIGN_APPROVED'
            : 'ASSIGNED_PENDING',
        geoCountry: meta.geoHint || undefined,
        mmCode: meta.mmHint || undefined,
        overrideOutOfScope,
        updatedBy: activeStaffMember?.name || 'الإدارة العليا',
      });
      setTicketStateMap((prev) => ({
        ...prev,
        [ticket.id]: savedWf,
      }));

      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticket.id
            ? {
                ...t,
                assignedResearcherId: targetMember.id,
                assignedResearcherName: targetMember.name,
                lifecycleStage:
                  t.lifecycleStage === 'OPEN' ? 'IN_REVIEW' : t.lifecycleStage,
              }
            : t
        )
      );
      showToast(
        `تم إسناد تذكرة عائلة (${ticket.familyName}) إلى ${targetMember.name} بنجاح ✓`
      );
    } finally {
      setAssigningTicketId(null);
    }
  };

  // 1-Click Quote & Send Source directly into Customer's Kashafi
  const handleQuickQuoteSourceToKashafi = async (
    ticket: ResearcherStudioTicket,
    source: CorroboratingAlphaEvidence,
    excerptText: string
  ) => {
    const pageRef = [
      source.volume ? `ج ${source.volume}` : '',
      source.page ? `ص ${source.page}` : '',
    ]
      .filter(Boolean)
      .join('، ');
    const titleText = `إضاءة مرجعية لعائلة ${ticket.familyName} من كتاب ${source.source_book}`;
    const summaryText = `ذكر موثق لعائلة ${ticket.familyName} وسلسلة نسبها في «${source.source_book}»${
      pageRef ? ` (${pageRef})` : ''
    }.`;

    const hasRealCustomer =
      Boolean(ticket.userId) && ticket.userId !== 'system_proactive_miner';

    if (!hasRealCustomer) {
      setKashafiPublisherPrefill({
        targetFamilyName: ticket.familyName,
        title: titleText,
        summary: summaryText,
        sourceCitation: source.source_book,
        pageReference: pageRef,
        excerptQuote: excerptText,
        relatedTicketId: ticket.id,
      });
      setSourceInspectorState((prev) => ({ ...prev, isOpen: false }));
      showToast(
        'تم نسخ بيانات الاقتباس — يمكنك نشر بطاقات الاكتشاف الموجهة من تبويب «استوديو كشّافي» داخل «إدارة التسويق والنمو».'
      );
      return;
    }

    setIsSendingKashafiQuote(true);
    try {
      await createKashafiItem({
        targetUserId: ticket.userId as string,
        targetUserEmail: ticket.clientEmail,
        targetFamilyName: ticket.familyName,
        type: 'lineage_discovery',
        title: titleText,
        summary: summaryText,
        details: excerptText,
        sourceCitation: source.source_book,
        pageReference: pageRef || undefined,
        excerptQuote: excerptText,
        discoveryCategory: 'sources',
        relatedTicketId: ticket.id,
        authorName: activeStaffMember?.name || 'هيئة بحوث جذوري',
        authorRole: activeStaffMember?.role || 'مدير البحوث',
        approvalStatus: 'approved',
        approvedByName: activeStaffMember?.name || 'مدير البحوث',
        approvedAt: new Date().toISOString(),
      });
      showToast(
        `✦ تم اقتباس المصدر وإرساله مباشرة إلى كشّافي العميل (${ticket.clientName || ticket.familyName}) بنجاح ✓`
      );
    } catch {
      showToast('تعذر إرسال الاقتباس إلى كشّافي حالياً، يرجى إعادة المحاولة.');
    } finally {
      setIsSendingKashafiQuote(false);
    }
  };

  // Direct Correspondence & Lifecycle Stage Actions from Research Manager / Researcher
  const handleSendStaffCorrespondence = async (
    ticket: ResearcherStudioTicket,
    mode: 'reply_in_review' | 'request_needs_info'
  ) => {
    const docId = ticket.firestoreDocId || ticket.id;
    const body = (staffReplyDraftByTicket[ticket.id] || '').trim();
    if (!body || !docId) return;

    const staffId = activeStaffMember?.id || 'staff_research_observatory';
    const staffName =
      activeStaffMember?.name ||
      ticket.assignedResearcherName ||
      'مدير البحوث — مرصد جذوري';
    const targetStage: CanonicalTicketLifecycleStage =
      mode === 'request_needs_info' ? 'NEEDS_INFO' : 'IN_REVIEW';

    setSendingStaffReplyTicketId(ticket.id);
    try {
      const updatedDoc = await updateTicketLifecycleAndResolutionByStaff({
        ticketId: docId,
        stage: targetStage,
        researcherId: staffId,
        researcherName: staffName,
        messageBody: body,
      });

      const fallbackMsg: ResearchTicketMessageData = {
        id: `msg_${Date.now()}`,
        ticketId: docId,
        senderRole: 'researcher',
        senderId: staffId,
        senderName: staffName,
        body,
        createdAt: new Date().toISOString(),
      };

      if (!updatedDoc) {
        await appendMessageToResearchTicket({
          ticketId: docId,
          senderRole: 'researcher',
          senderId: staffId,
          senderName: staffName,
          body,
        });
      }

      if (ticket.userId && ticket.userId !== 'system_proactive_miner') {
        await sendCustomerNotification({
          userId: ticket.userId,
          title:
            targetStage === 'NEEDS_INFO'
              ? `💬 طلب استكمال بيانات من الباحث حول عائلة (${ticket.familyName})`
              : `📜 رد جديد من مرصد البحوث حول طلب عائلة (${ticket.familyName})`,
          body,
          category: 'ticket_update',
          senderRole: 'researcher',
        }).catch(() => {});
      }

      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticket.id
            ? {
                ...t,
                status: 'investigating',
                lifecycleStage: targetStage,
                messages: updatedDoc?.messages || [
                  ...(t.messages || []),
                  fallbackMsg,
                ],
              }
            : t
        )
      );
      setStaffReplyDraftByTicket((prev) => ({ ...prev, [ticket.id]: '' }));
      showToast(
        targetStage === 'NEEDS_INFO'
          ? `💬 تم إرسال طلب الاستيضاح للعميل (${ticket.clientName}) وتحويل التذكرة إلى «بانتظار رد العميل» ✓`
          : `📜 تم إرسال رد الباحث وحفظه في سجل مراسلات العميل (${ticket.clientName}) ✓`
      );
    } finally {
      setSendingStaffReplyTicketId(null);
    }
  };

  const handleQuickUpdateTicketLifecycleStage = async (
    ticket: ResearcherStudioTicket,
    nextStage: CanonicalTicketLifecycleStage
  ) => {
    const docId = ticket.firestoreDocId || ticket.id;
    if (!docId) return;
    const staffId = activeStaffMember?.id || 'staff_research_observatory';
    const staffName =
      activeStaffMember?.name ||
      ticket.assignedResearcherName ||
      'مدير البحوث — مرصد جذوري';

    setUpdatingStageTicketId(ticket.id);
    try {
      const updatedDoc = await updateTicketLifecycleAndResolutionByStaff({
        ticketId: docId,
        stage: nextStage,
        researcherId: staffId,
        researcherName: staffName,
        resolutionPayload:
          nextStage === 'RESOLVED'
            ? ticket.resolutionPayload || {
                decisionTitle: `قرار توثيق نسبي معتمد — عائلة ${ticket.familyName}`,
                verifiedRootBranch: ticket.subRootName || undefined,
                verifiedRootTribe: ticket.motherTribeName || undefined,
                verifiedCitation: ticket.copilotSources
                  .map((s) => s.bookCitation)
                  .slice(0, 3)
                  .join(' | '),
                summaryNotes:
                  ticket.researcherNotes ||
                  `تم اعتماد نتيجة التحقيق النَّسبي لعائلة (${ticket.familyName}).`,
              }
            : undefined,
      });

      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticket.id
            ? {
                ...t,
                lifecycleStage: nextStage,
                status:
                  nextStage === 'RESOLVED' || nextStage === 'CLOSED'
                    ? 'CLOSED_AND_ENRICHED'
                    : 'investigating',
                resolutionPayload:
                  updatedDoc?.resolutionPayload || t.resolutionPayload,
              }
            : t
        )
      );
      showToast(`تم تحديث مرحلة التذكرة في حساب العميل إلى (${nextStage}) ✓`);
    } finally {
      setUpdatingStageTicketId(null);
    }
  };

  // Action C: طلب إيضاح أو بيانات إضافية من العميل (تحديث حالة التذكرة وحفظ المراسلة وإشعار العميل)
  const handleActionCRequestClarification = async (
    ticket: ResearcherStudioTicket
  ) => {
    const cleanBody = clarificationMessage.trim();
    if (!cleanBody) return;
    const staffId = activeStaffMember?.id || 'staff_research_observatory';
    const staffName =
      activeStaffMember?.name ||
      ticket.assignedResearcherName ||
      'مدير البحوث — مرصد جذوري';

    let savedMessages: ResearchTicketMessageData[] | undefined;
    if (ticket.firestoreDocId) {
      const updatedDoc = await updateTicketLifecycleAndResolutionByStaff({
        ticketId: ticket.firestoreDocId,
        stage: 'NEEDS_INFO',
        researcherId: staffId,
        researcherName: staffName,
        messageBody: cleanBody,
      });
      savedMessages = updatedDoc?.messages;
    }
    if (ticket.userId && ticket.userId !== 'system_proactive_miner') {
      await sendCustomerNotification({
        userId: ticket.userId,
        title: `💬 استفسار تحقيقي من الباحث حول تذكرة عائلة (${ticket.familyName})`,
        body: cleanBody,
        category: 'ticket_update',
        senderRole: 'researcher',
      });
    }

    const appendedLocalMsg: ResearchTicketMessageData = {
      id: `msg_${Date.now()}`,
      ticketId: ticket.firestoreDocId || ticket.id,
      senderRole: 'researcher',
      senderId: staffId,
      senderName: staffName,
      body: cleanBody,
      createdAt: new Date().toISOString(),
    };

    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticket.id
          ? {
              ...t,
              status: 'investigating',
              lifecycleStage: 'NEEDS_INFO',
              researcherNotes: cleanBody,
              messages: savedMessages || [...(t.messages || []), appendedLocalMsg],
            }
          : t
      )
    );
    setShowClarificationBox(false);
    setClarificationMessage('');
    showToast(
      `💬 تم تحويل التذكرة إلى «بانتظار استكمال العميل» وحفظ الاستفسار في خيط مراسلات العميل (${ticket.clientName}) ✓`
    );
  };

  return (
    <div
      dir="rtl"
      className="w-full min-h-[60vh] pb-6 transition-colors duration-300 bg-[#F5F1E8] text-[#1F1F1C]"
    >
      {/* TOAST FEEDBACK BANNER */}
      {toastBanner && (
        <div className="w-full mb-4">
          <div className="bg-[#F5F1E8] text-[#1F1F1C] border border-[#D97757] rounded-2xl p-4 flex items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#D97757] shrink-0" />
              <p className="text-xs sm:text-sm font-bold">{toastBanner}</p>
            </div>
            <button
              type="button"
              onClick={() => setToastBanner(null)}
              className="text-xs text-[#D97757] hover:text-[#1F1F1C] cursor-pointer font-bold"
            >
              إغلاق ✕
            </button>
          </div>
        </div>
      )}

      <div className="w-full">
        {/* ===================================================================
            SUB-TAB 1: 🧭 بوصلة الجذور (BOSLET AL-JUTHOR™ — DIAGNOSTIC COMPASS)
            Unified Warm Heritage Header Banner Matching Platform Identity
        =================================================================== */}
        {activeSubTab === 'direct_search' && (
          <div className="space-y-6 bg-[#F5F1E8] text-[#1F1F1C]">
            <JuthoriUnifiedPageHeader
              title="محاكي بحث الجذور"
              icon={Compass}
              actions={
                <>
                  <button
                    type="button"
                    onClick={() => setAllBosletSections(true)}
                    className="h-10 px-4 rounded-xl bg-[#C26D4A] hover:bg-[#AA5B3B] text-[#FAF6EE] text-xs font-bold transition-colors cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    فتح كافة الأقسام
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllBosletSections(false)}
                    className="h-10 px-3.5 rounded-xl bg-white hover:bg-[#FAF6EE] text-[#2C221E] border border-[#DFD1BE] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    طي الأقسام
                  </button>
                </>
              }
            />

            {/* ===============================================================
                INDEPENDENT COLLAPSIBLE BOX 0: محرك استعلام بوصلة الجذور
            =============================================================== */}
            <div
              className={`rounded-3xl transition-all duration-300 overflow-hidden ${
                bosletExpandedSections.searchBox
                  ? 'border border-[#D97757]/50 bg-[#F5F1E8] p-5 sm:p-6 shadow-xs space-y-4'
                  : 'border border-[#D8C7B2] bg-[#F5F1E8] hover:border-[#D97757]/60 px-5 py-4 shadow-2xs'
              }`}
            >
              <div
                onClick={() => toggleBosletSection('searchBox')}
                className={`flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none ${
                  bosletExpandedSections.searchBox
                    ? 'border-b border-[#D8C7B2] pb-3.5'
                    : ''
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                      bosletExpandedSections.searchBox
                        ? 'bg-[#D97757] text-[#F5F1E8] shadow-2xs'
                        : 'bg-[#F5F1E8] text-[#D97757] border border-[#D97757]/50'
                    }`}
                  >
                    <Search className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold font-display text-[#1F1F1C]">
                      مدخلات الفحص والاستعلام المرجعي في بوصلة الجذور
                    </h3>
                    <p className="text-xs text-[#1F1F1C]/70 mt-0.5">
                      ابحث باسم العائلة أو القبيلة أو الفرع لتشغيل الفحص التشخيصي عبر بحيرات البيانات وشجرة آدم
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleBosletSection('searchBox');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    bosletExpandedSections.searchBox
                      ? 'bg-[#E8DED2] text-[#1F1F1C] border-[#D97757]/50'
                      : 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/40 hover:bg-[#E8DED2]/60'
                  }`}
                >
                  <span>
                    {bosletExpandedSections.searchBox
                      ? 'طي نافذة البحث'
                      : 'فتح وإبراز نافذة البحث'}
                  </span>
                  {bosletExpandedSections.searchBox ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>

              {bosletExpandedSections.searchBox && (
                <form
                  onSubmit={handleExecuteDirectSearch}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 bg-[#F5F1E8] p-4 rounded-2xl border border-[#D8C7B2]"
                >
                  <div>
                    <label className="block text-[11px] font-bold text-[#D97757] mb-1">
                      اسم العائلة / الشهرة (FE0)
                    </label>
                    <input
                      type="text"
                      value={directSearchFamilyName}
                      onChange={(e) => setDirectSearchFamilyName(e.target.value)}
                      placeholder="مثال: قدم، ال قحيم، بيت جنديل، آل مقيت..."
                      className="w-full px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#F5F1E8] text-[#1F1F1C] placeholder-[#1F1F1C]/60 text-xs font-bold focus:outline-none focus:border-[#D97757]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#D97757] mb-1">
                      القبيلة (اختياري)
                    </label>
                    <input
                      type="text"
                      value={directSearchTribeName}
                      onChange={(e) => setDirectSearchTribeName(e.target.value)}
                      placeholder="مثال: قحطان، همدان، بني لام..."
                      className="w-full px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#F5F1E8] text-[#1F1F1C] placeholder-[#1F1F1C]/60 text-xs font-bold focus:outline-none focus:border-[#D97757]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#D97757] mb-1">
                      الفخذ / الفرع (اختياري)
                    </label>
                    <input
                      type="text"
                      value={directSearchBranchName}
                      onChange={(e) => setDirectSearchBranchName(e.target.value)}
                      placeholder="مثال: حاشد، البلاسم، آل برمان..."
                      className="w-full px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#F5F1E8] text-[#1F1F1C] placeholder-[#1F1F1C]/60 text-xs font-bold focus:outline-none focus:border-[#D97757]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#D97757] mb-1">
                      الدولة
                    </label>
                    <select
                      value={directSearchCountry}
                      onChange={(e) => setDirectSearchCountry(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#F5F1E8] text-[#1F1F1C] text-xs font-bold focus:outline-none focus:border-[#D97757]"
                    >
                      <option value="غير محدد / كل الدول">
                        غير محدد / كل الدول
                      </option>
                      {RESEARCHER_ARAB_COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#D97757] mb-1">
                      الموطن الأصلي
                    </label>
                    <input
                      type="text"
                      list="researcher-locality-datalist"
                      value={directSearchLocality}
                      onChange={(e) => setDirectSearchLocality(e.target.value)}
                      placeholder="مثال: العمارة، نجران، دير الزور..."
                      className="w-full px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#F5F1E8] text-[#1F1F1C] placeholder-[#1F1F1C]/60 text-xs font-bold focus:outline-none focus:border-[#D97757]"
                    />
                    <datalist id="researcher-locality-datalist">
                      {ORIGIN_REGION_SUGGESTIONS.map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={isDirectSearching}
                      data-testid="direct-search-submit-btn"
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold transition-all duration-150 flex items-center justify-center gap-2 ${
                        isDirectSearching
                          ? 'bg-gradient-to-l from-[#D97757] via-[#D97757] to-[#D97757] text-[#F5F1E8] animate-pulse shadow-md ring-2 ring-[#D97757]/70 cursor-wait'
                          : 'bg-[#D97757] hover:bg-[#D97757]/90 active:scale-[0.98] text-[#F5F1E8] shadow-2xs cursor-pointer'
                      }`}
                    >
                      {isDirectSearching ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                          <span>جاري فحص المسار...</span>
                        </>
                      ) : (
                        <>
                          <Search className="w-4 h-4 shrink-0" />
                          <span>فحص مسار الجذر</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {!directSearchResult ? (
              <div className="rounded-3xl border-2 border-dashed border-[#D97757]/50 bg-[#F5F1E8] p-10 text-center space-y-2">
                <Search className="w-9 h-9 text-[#D97757] mx-auto mb-2" />
                <p className="text-base font-bold font-display text-[#1F1F1C]">
                  أدخل اسم العائلة أو القبيلة واضغط على «فحص مسار الجذر» لتشغيل بوصلة الجذور
                </p>
                <p className="text-xs text-[#1F1F1C]/70">
                  ستظهر لك الأقسام المستقلة للمصادر الخام، ومحرك العنقدة والخياطة، والسلسلة المخيطة، ومحاكي التحقق قابلة للطي والإبراز
                </p>
              </div>
            ) : (
              (() => {
                const extractedFromCurrent =
                  extractRawSourcesFromResult(directSearchResult);
                const unfilteredRawEvidenceList: CorroboratingAlphaEvidence[] =
                  rawSources.length > 0
                    ? rawSources
                    : extractedFromCurrent;

                const activeSearchFamilyForFilter =
                  directSearchFamilyName.trim() ||
                  directSearchResult.familyName ||
                  '';
                const activeSearchCountryForFilter =
                  directSearchCountry &&
                  directSearchCountry !== 'غير محدد / كل الدول'
                    ? directSearchCountry.trim()
                    : directSearchResult.originCountry &&
                      !directSearchResult.originCountry.includes('غير محدد')
                    ? directSearchResult.originCountry.trim()
                    : '';
                const activeSearchLocalityForFilter =
                  directSearchLocality.trim() || '';

                const filteredEvidenceList: CorroboratingAlphaEvidence[] =
                  filterEvidenceByFamilyAndStrictGeography(
                    unfilteredRawEvidenceList,
                    activeSearchFamilyForFilter,
                    activeSearchCountryForFilter,
                    activeSearchLocalityForFilter
                  );

                const rawEvidenceList: CorroboratingAlphaEvidence[] =
                  tagConsensusWinnersOnEvidence(
                    directSearchResult.familyName,
                    filteredEvidenceList
                  );

                const diagnosticClusters: ConsensusClusterGroup[] =
                  rawEvidenceList.length === 0
                    ? []
                    : computeCrossSourceConsensusClusters(
                        directSearchResult.familyName,
                        rawEvidenceList
                      );

                const isDirectDeepResearchP1 =
                  rawEvidenceList.length === 0 ||
                  diagnosticClusters.length === 0;

                const primaryCluster =
                  diagnosticClusters.find((c) => c.isConsensusWinner) ||
                  diagnosticClusters[0];

                // Rule 3: If `primaryCluster` is an Explicit Locality Match Winner (`hasExplicitLocalityMatch === true`),
                // and all other clusters are unspecified-locality clusters (`isUnspecifiedLocalityOnly === true`),
                // the Locality Match Winner resolves directly without forcing a customer disambiguation modal,
                // while keeping the unspecified-locality clusters visible in the researcher's matrix!
                const hasOtherExplicitCluster = diagnosticClusters
                  .slice(1)
                  .some((c) => !c.isUnspecifiedLocalityOnly);

                const hasCompetingDisambiguationPaths =
                  !isDirectDeepResearchP1 &&
                  diagnosticClusters.length >= 2 &&
                  (!primaryCluster?.hasExplicitLocalityMatch ||
                    hasOtherExplicitCluster);

                const activeOptionIndex =
                  diagnosticSimChoice === 'option_b'
                    ? 1
                    : diagnosticSimChoice === 'option_c'
                    ? 2
                    : 0;
                const activeClusterForStitchedChain =
                  diagnosticClusters[activeOptionIndex] || primaryCluster;

                const contributingReferencesForStitchedPath: CorroboratingAlphaEvidence[] =
                  activeClusterForStitchedChain &&
                  activeClusterForStitchedChain.records.length > 0
                    ? activeClusterForStitchedChain.records
                    : rawEvidenceList.filter(
                        (e) => e.is_consensus_winner !== false
                      ).length > 0
                    ? rawEvidenceList.filter(
                        (e) => e.is_consensus_winner !== false
                      )
                    : rawEvidenceList;

                const stemFreq = new Map<string, { display: string; count: number }>();
                const childBranchFreq = new Map<string, number>();

                rawEvidenceList.forEach((ev) => {
                  const tokens = extractRawRecordAncestors(ev);
                  const uniqueStemsInSource = new Set<string>();
                  tokens.forEach((tok) => {
                    const st = stemTribeToken(tok);
                    if (!st || st === stemTribeToken(directSearchResult.familyName)) {
                      return;
                    }
                    if (!uniqueStemsInSource.has(st)) {
                      uniqueStemsInSource.add(st);
                      const prev = stemFreq.get(st);
                      stemFreq.set(st, {
                        display: prev ? prev.display : tok,
                        count: (prev ? prev.count : 0) + 1,
                      });
                    }
                  });

                  const branches = (ev.child_branches || '')
                    .split(/[|،,؛]/)
                    .map((s) => s.trim())
                    .filter(Boolean);
                  new Set(branches).forEach((b) => {
                    childBranchFreq.set(b, (childBranchFreq.get(b) || 0) + 1);
                  });
                });

                const sharedAnchorNames = Array.from(stemFreq.values())
                  .filter((item) => item.count >= 2)
                  .map((item) => item.display);

                const sharedChildBranches = Array.from(childBranchFreq.entries())
                  .filter(([, count]) => count >= 2)
                  .map(([name]) => name);

                const finalStitchedStations: UpperAncestorNode[] =
                  isDirectDeepResearchP1
                    ? []
                    : activeClusterForStitchedChain &&
                      activeClusterForStitchedChain.fullChainNodes.length > 1
                    ? activeClusterForStitchedChain.fullChainNodes.map(
                        (stationName, idx) => {
                          const stationStem = stemTribeToken(stationName);
                          const isAncientApexStation =
                            stationStem === 'قحطان' ||
                            stationStem === 'عدنان' ||
                            stationStem === 'قحطاني' ||
                            stationStem === 'عدناني';
                          return {
                            id: `stitched-diag-${idx + 1}`,
                            orderNumber: idx + 1,
                            name: stationName,
                            code:
                              idx === 0
                                ? 'FE0'
                                : isAncientApexStation
                                ? undefined
                                : stationStem ===
                                  stemTribeToken(directSearchResult.rootTribeName)
                                ? 'B0'
                                : stationStem ===
                                  stemTribeToken(directSearchResult.rootBranchName)
                                ? 'B2'
                                : idx ===
                                  activeClusterForStitchedChain.fullChainNodes.length - 1
                                ? 'B0'
                                : idx === 1
                                ? 'B2'
                                : undefined,
                            rankLabel:
                              idx === 0
                                ? 'عقدة العائلة الموثقة'
                                : isAncientApexStation
                                ? 'الجذر العروبي الأعلى'
                                : 'محطة موثقة في سلسلة النسب',
                            isCodedStation: true,
                            region:
                              activeClusterForStitchedChain.geographicScope ||
                              directSearchResult.originRegion,
                            eraNote: '',
                            dataLakeSource: 'alpha_projects',
                          };
                        }
                      )
                    : directSearchResult.full_stitched_lineage_for_researcher &&
                      directSearchResult.full_stitched_lineage_for_researcher.length > 0
                    ? directSearchResult.full_stitched_lineage_for_researcher
                    : directSearchResult.adamSpineNodes &&
                      directSearchResult.adamSpineNodes.length > 0
                    ? directSearchResult.adamSpineNodes
                    : directSearchResult.upperAncestors || [];

                const allCandidateDisambigOptions = !hasCompetingDisambiguationPaths
                  ? []
                  : diagnosticClusters.map((c, idx) => {
                      const firstSubRoot =
                        c.fullChainNodes.length > 1
                          ? c.fullChainNodes[1]
                          : c.originTribeLabel;
                      const topTribe = c.originTribeLabel;
                      const label =
                        firstSubRoot &&
                        topTribe &&
                        stemTribeToken(firstSubRoot) !== stemTribeToken(topTribe)
                          ? `${firstSubRoot} (${topTribe})`
                          : topTribe;
                      return {
                        id: (idx === 0
                          ? 'option_a'
                          : idx === 1
                          ? 'option_b'
                          : 'option_c') as 'option_a' | 'option_b' | 'option_c',
                        choice_id: c.clusterId,
                        badge:
                          c.sourcesCount >= 2
                            ? `توافق (${c.sourcesCount}) مصادر`
                            : idx === 0
                            ? 'المسار الأول المرصود في المصادر'
                            : `مسار موازٍ (${c.sourcesCount} مصدر)`,
                        title: label,
                        originTribeLabel: label,
                        geographicScope: c.geographicScope,
                        nearBranchHint: c.rootPreviewLabel,
                        isConsensusWinner: c.isConsensusWinner,
                        consensusBadge:
                          c.sourcesCount >= 2
                            ? `مرجّح في عدة مصادر (${c.sourcesCount} مراجع)`
                            : undefined,
                        sourcesCount: c.sourcesCount,
                        contributingSources: c.records,
                      };
                    });

                const candidateDisambigOptions = [...allCandidateDisambigOptions]
                  .sort(
                    (a, b) =>
                      (b.sourcesCount || b.contributingSources?.length || 0) -
                      (a.sourcesCount || a.contributingSources?.length || 0)
                  )
                  .slice(0, 2);

                const searchedFamStem = stemTribeToken(directSearchResult.familyName);

                const parentAttributedRecords = new Set<string>();
                rawEvidenceList.forEach((ev) => {
                  const recTitle = (ev.record_name || '').trim();
                  const recStem = stemTribeToken(recTitle);
                  const rawAncTokens = extractRawRecordAncestors(ev);
                  const secondStation = rawAncTokens[1]?.trim() || '';
                  if (recTitle && recStem && recStem !== searchedFamStem) {
                    parentAttributedRecords.add(recTitle);
                  } else if (
                    secondStation &&
                    stemTribeToken(secondStation) !== searchedFamStem &&
                    (secondStation.startsWith('آل ') ||
                      secondStation.startsWith('بيت ') ||
                      secondStation.startsWith('البو ') ||
                      secondStation === 'داور' ||
                      secondStation === 'الدوار' ||
                      secondStation === 'قدم')
                  ) {
                    parentAttributedRecords.add(secondStation);
                  }
                });
                const parentAttributionList = Array.from(parentAttributedRecords);

                const compoundUnrollExamples = new Set<string>();
                rawEvidenceList.forEach((ev) => {
                  extractRawRecordAncestors(ev).forEach((tok) => {
                    if (/\s+(?:بن|ابن)\s+/.test(tok)) {
                      const parts = tok
                        .split(/\s+(?:بن|ابن)\s+/)
                        .map((p) => p.trim())
                        .filter(Boolean);
                      if (parts.length > 1) {
                        compoundUnrollExamples.add(
                          `«${tok.trim()}» إلى (${parts.join(' ⬅️ ')})`
                        );
                      }
                    }
                  });
                });
                const compoundUnrollList = Array.from(compoundUnrollExamples);

                const variantsByStem = new Map<string, Set<string>>();
                rawEvidenceList.forEach((ev) => {
                  extractRawRecordAncestors(ev).forEach((tok) => {
                    const subParts = tok
                      .split(/\s+(?:بن|ابن)\s+/)
                      .map((p) => p.trim())
                      .filter(Boolean);
                    subParts.forEach((part) => {
                      const st = stemTribeToken(part);
                      if (!st) return;
                      if (!variantsByStem.has(st)) {
                        variantsByStem.set(st, new Set());
                      }
                      variantsByStem.get(st)!.add(part);
                    });
                  });
                });
                const mergedVariantGroups: string[] = [];
                variantsByStem.forEach((surfaceSet) => {
                  const arr = Array.from(surfaceSet);
                  if (arr.length >= 2) {
                    mergedVariantGroups.push(`(${arr.join(' / ')})`);
                  }
                });

                const deduplicatedNodesSet = new Set<string>();
                rawEvidenceList.forEach((ev) => {
                  const rawExpanded: string[] = [];
                  extractRawRecordAncestors(ev).forEach((tok) => {
                    tok
                      .split(/\s+(?:بن|ابن)\s+/)
                      .map((p) => p.trim())
                      .filter(Boolean)
                      .forEach((p) => rawExpanded.push(p));
                  });
                  const seenStemsInRec = new Set<string>();
                  rawExpanded.forEach((tok) => {
                    const st = stemTribeToken(tok);
                    if (!st) return;
                    if (seenStemsInRec.has(st)) {
                      deduplicatedNodesSet.add(tok);
                    } else {
                      seenStemsInRec.add(st);
                    }
                  });
                });
                const deduplicatedNodesList = Array.from(deduplicatedNodesSet);

                const filteredNoiseTokensSet = new Set<string>();
                rawEvidenceList.forEach((ev) => {
                  extractRawRecordAncestors(ev).forEach((tok) => {
                    const trimmed = tok.trim();
                    if (
                      /\(\s*(تدّعي|تدعي|الأصل قيل|الاصل قيل|رواية|بني|بنو|بو دبش|بيت دبش|أبي دبش|في\s+[^)]+)\s*\)/.test(
                        trimmed
                      ) ||
                      trimmed.includes('الأصل قيل') ||
                      trimmed.includes('تدّعي') ||
                      trimmed.includes('رواية')
                    ) {
                      filteredNoiseTokensSet.add(trimmed);
                    }
                  });
                });
                const filteredNoiseList = Array.from(filteredNoiseTokensSet);

                const invertedPreambleExamples: string[] = [];
                const detachedEpithetExamplesSet = new Set<string>();
                rawEvidenceList.forEach((ev) => {
                  const rawTokens = String(ev.lineage_ancestors || '')
                    .split(/(?:؛|⬅️|<-|->|—|،|\||>)/)
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const epithetFusion = mergeDetachedHistoricalEpithets(rawTokens);
                  epithetFusion.fusionExamples.forEach((ex) =>
                    detachedEpithetExamplesSet.add(ex)
                  );
                  const check = detectAndStripInvertedPreamble(
                    rawTokens,
                    ev.record_name || directSearchResult.familyName
                  );
                  if (check.wasInvertedPreambleStripped) {
                    const nonApexTail = check.cleanedTokensAfterSubject.filter(
                      (t) =>
                        !check.relocatedApexTokens.some(
                          (apx) => stemTribeToken(apx) === stemTribeToken(t)
                        )
                    );
                    const precedingMotherTribe =
                      nonApexTail.length > 0
                        ? nonApexTail[nonApexTail.length - 1]
                        : directSearchResult.rootTribeName;
                    if (
                      check.relocatedApexTokens &&
                      check.relocatedApexTokens.length > 0
                    ) {
                      invertedPreambleExamples.push(
                        `تم تجريد التمهيد المقلوب (${check.strippedPreambleTokens.join(' ؛ ')}) الذي سبق اسم صاحب السجل (${check.matchedSubjectToken}) في سجل «${ev.record_name || directSearchResult.familyName}» وترحيل الجذر الأعلى (${check.relocatedApexTokens.join(' ، ')}) إلى موضعه العلمي في قمة السلسلة بعد (${precedingMotherTribe})`
                      );
                    } else {
                      invertedPreambleExamples.push(
                        `تم تجريد التمهيد المقلوب (${check.strippedPreambleTokens.join(' ؛ ')}) الذي سبق اسم صاحب السجل (${check.matchedSubjectToken}) في سجل «${ev.record_name || directSearchResult.familyName}» لتبدأ السلسلة النظيفة من (${check.cleanedTokensAfterSubject.slice(0, 4).join(' ⬅️ ')})`
                      );
                    }
                  }
                });
                const detachedEpithetExamplesList = Array.from(
                  detachedEpithetExamplesSet
                );

                const totalStitchedCount = finalStitchedStations.length;
                const hiddenIntermediateCount = Math.max(0, totalStitchedCount - 3);

                // =============================================================
                // COMPUTE CONTAINER 1: ADAM MASTER TREE MATCHES, SPINE & BRIDGES
                // =============================================================
                const normalizeAndStripAdamSearchVariants = (raw: string) => {
                  const cleaned = (raw || '')
                    .replace(/\s*\(#\d+\)\s*$/, '')
                    .replace(/^(?:عائلة|اسرة|أسرة|قبيلة|عشيرة|فخذ|فرع)\s+/g, '')
                    .trim();
                  const fullNorm = normalizeArabicForSearch(cleaned);
                  const withoutOuterPrefix = normalizeArabicForSearch(
                    cleaned
                      .replace(
                        /^(?:آل|ال|بيت|بنو|بني|البو|ذوي|ذوو|أولاد|اولاد|عيال)\s+/g,
                        ''
                      )
                      .trim()
                  );
                  const withoutKunyaPrefix = normalizeArabicForSearch(
                    cleaned
                      .replace(
                        /^(?:آل|ال|بيت|بنو|بني|البو|ذوي|ذوو|أولاد|اولاد|عيال)\s+/g,
                        ''
                      )
                      .replace(/^(?:أبو|ابو|أبي|ابي|بو)\s+/g, '')
                      .trim()
                  );
                  const stem = stemTribeToken(cleaned);
                  return {
                    cleaned,
                    fullNorm,
                    withoutOuterPrefix,
                    withoutKunyaPrefix,
                    stem,
                  };
                };

                const cleanQueryName = (
                  directSearchFamilyName.trim() ||
                  directSearchTribeName.trim() ||
                  directSearchBranchName.trim() ||
                  directSearchResult.familyName ||
                  ''
                )
                  .replace(/^عائلة\s+/, '')
                  .trim();

                const queryVars = normalizeAndStripAdamSearchVariants(cleanQueryName);
                const isCompoundQueryName = /\s+(?:بن|ابن)\s+/.test(cleanQueryName);
                const queryCoreEndsWithAt = stripPrefixes(cleanQueryName).endsWith('ات');

                const candidateAdamPoolMap = new Map<
                  string,
                  AdamTreeInteractiveNode
                >();

                for (const indexed of preIndexedAdamRecords) {
                  const {
                    node,
                    cleanNodeTitle,
                    nodeCoreEndsWithAt,
                    isCompoundNodeTitle,
                    fullNorm,
                    withoutOuterPrefix,
                    withoutKunyaPrefix,
                    stem,
                  } = indexed;

                  // Strict Guard against `(ات)` root collision (e.g. `عرفات` vs `عرف`)
                  if (queryCoreEndsWithAt !== nodeCoreEndsWithAt) {
                    continue;
                  }

                  const isExactNorm =
                    Boolean(queryVars.fullNorm) &&
                    fullNorm === queryVars.fullNorm;

                  const isOuterPrefixTolerantMatch =
                    queryVars.withoutOuterPrefix.length >= 3 &&
                    (fullNorm === queryVars.withoutOuterPrefix ||
                      withoutOuterPrefix === queryVars.withoutOuterPrefix ||
                      withoutOuterPrefix === queryVars.fullNorm);

                  const isKunyaAndStemTolerantMatch =
                    !isCompoundQueryName &&
                    !isCompoundNodeTitle &&
                    ((queryVars.withoutKunyaPrefix.length >= 3 &&
                      (withoutOuterPrefix === queryVars.withoutKunyaPrefix ||
                        withoutKunyaPrefix === queryVars.withoutKunyaPrefix)) ||
                      (queryVars.stem.length >= 3 &&
                        stem === queryVars.stem));

                  if (
                    isExactNorm ||
                    isOuterPrefixTolerantMatch ||
                    isKunyaAndStemTolerantMatch ||
                    matchFamilyName(cleanNodeTitle, cleanQueryName)
                  ) {
                    if (!candidateAdamPoolMap.has(node.node_id)) {
                      candidateAdamPoolMap.set(node.node_id, node);
                    }
                  }
                }

                if (
                  directSearchResult.primary_source_of_truth ===
                    'ADAM_MASTER_TREE' &&
                  directSearchResult.adamNodeId
                ) {
                  const explicitNode =
                    nodesById[directSearchResult.adamNodeId] ||
                    MASTER_ADAM_NODES_MAP[directSearchResult.adamNodeId];
                  if (
                    explicitNode &&
                    !candidateAdamPoolMap.has(explicitNode.node_id)
                  ) {
                    candidateAdamPoolMap.set(explicitNode.node_id, explicitNode);
                  }
                }

                let adamMatchedCandidates = Array.from(
                  candidateAdamPoolMap.values()
                ).map((node) => {
                  const chainAscending: AdamTreeInteractiveNode[] = [node];
                  let currParentId = node.parent_id;
                  const visitedIds = new Set<string>([node.node_id]);
                  let safety = 0;

                  while (currParentId && !visitedIds.has(currParentId) && safety < 80) {
                    visitedIds.add(currParentId);
                    const pNode =
                      nodesById[currParentId] ||
                      MASTER_ADAM_NODES_MAP[currParentId];
                    if (!pNode) break;
                    chainAscending.push(pNode);
                    currParentId = pNode.parent_id;
                    safety++;
                  }

                  if (
                    chainAscending.length === 1 &&
                    node.parent_name &&
                    node.parent_name.trim()
                  ) {
                    const parentInspect = inspectNameInAdamMasterTree(
                      node.parent_name,
                      adamGraphNodes
                    );
                    if (parentInspect.found && parentInspect.matchedNode) {
                      chainAscending.push(
                        parentInspect.matchedNode,
                        ...parentInspect.ancestorsUpToAdam
                      );
                    } else {
                      chainAscending.push({
                        node_id: node.parent_id || 'parent-ref',
                        name: node.parent_name,
                        arc_code: 'B1',
                        representation: 'TRIBE',
                        relation_nature: 'DIRECT_DESCENDANT',
                        parent_id: '1',
                        geo_footprint: node.geo_footprint || [],
                        enriched_sources: [],
                        enriched_branches: [],
                      });
                    }
                  }

                  const lastInChain = chainAscending[chainAscending.length - 1];
                  if (
                    lastInChain &&
                    !lastInChain.name.includes('آدم') &&
                    nodesById['1']
                  ) {
                    chainAscending.push(nodesById['1']);
                  }

                  const ancestorsOnly = chainAscending.slice(1);
                  const motherTribeNode =
                    ancestorsOnly.find(
                      (a) => a.arc_code === 'B0' || a.arc_code === 'MT'
                    ) ||
                    ancestorsOnly[Math.min(2, Math.max(0, ancestorsOnly.length - 1))] ||
                    ancestorsOnly[0] ||
                    node;
                  const subRootNode =
                    ancestorsOnly.find(
                      (a) =>
                        a.arc_code === 'B2' ||
                        a.arc_code === 'B3' ||
                        a.arc_code === 'B1'
                    ) ||
                    ancestorsOnly[0] ||
                    node;

                  const parentPreviewStations = ancestorsOnly
                    .slice(0, 3)
                    .filter((st) => !st.name.includes('آدم'))
                    .map((st) => st.name.replace(/\s*\(#\d+\)\s*$/, '').trim())
                    .filter(Boolean);

                  const directChildNames =
                    adamChildrenByParentIdMap.get(node.node_id) || [];
                  const documentedBranches = Array.from(
                    new Set([
                      ...(node.enriched_branches || []),
                      ...directChildNames,
                    ])
                  ).filter(Boolean);

                  const documentedLocations = Array.from(
                    new Set([
                      ...(node.geo_footprint || []),
                      ...(motherTribeNode.geo_footprint || []).slice(0, 2),
                    ])
                  ).filter(Boolean);

                  const resolvedMotherTribe = motherTribeNode.name.replace(
                    /\s*\(#\d+\)\s*$/,
                    ''
                  );
                  const resolvedSubRoot = subRootNode.name.replace(
                    /\s*\(#\d+\)\s*$/,
                    ''
                  );

                  return {
                    node,
                    chainAscending,
                    motherTribeName: resolvedMotherTribe,
                    subRootName: resolvedSubRoot,
                    parentConnectionLabel:
                      parentPreviewStations.length > 0
                        ? parentPreviewStations.join(' ⬅️ ')
                        : resolvedSubRoot || resolvedMotherTribe,
                    documentedBranches,
                    documentedLocations,
                  };
                }).filter((cand) => {
                  // Exclude orphan / individual nodes (arc_code === 'UNASSIGNED') or synthetic 2-node chains (e.g. سنوسي ⬅️ علي ⬅️ آدم)
                  // that do not connect to a real historical tribe or apex lineage in Adam Tree
                  const nonAdamAncestors = cand.chainAscending
                    .slice(1)
                    .filter((st) => !st.name.includes('آدم'));
                  const hasKnownApexOrTribe = cand.chainAscending.some((st) => {
                    const cleanSt = st.name.replace(/\s*\(#\d+\)\s*$/, '').trim();
                    return (
                      st.arc_code === 'B0' ||
                      st.arc_code === 'MT' ||
                      st.arc_code === 'AD1' ||
                      cleanSt.includes('عدنان') ||
                      cleanSt.includes('قحطان') ||
                      cleanSt.includes('مضر') ||
                      cleanSt.includes('ربيعة') ||
                      cleanSt.includes('كهلان') ||
                      cleanSt.includes('حمير') ||
                      cleanSt.includes('قيس') ||
                      cleanSt.includes('سليم') ||
                      cleanSt.includes('هوازن') ||
                      cleanSt.includes('تميم') ||
                      cleanSt.includes('الأزد') ||
                      cleanSt.includes('طيء') ||
                      cleanSt.includes('قريش') ||
                      cleanSt.includes('هاشم') ||
                      cleanSt.includes('بكر') ||
                      cleanSt.includes('تغلب') ||
                      cleanSt.includes('قضاعة') ||
                      cleanSt.includes('همدان') ||
                      cleanSt.includes('مذحج') ||
                      cleanSt.includes('كندة')
                    );
                  });

                  if (
                    cand.node.arc_code === 'UNASSIGNED' &&
                    nonAdamAncestors.length <= 1 &&
                    !hasKnownApexOrTribe
                  ) {
                    return false;
                  }
                  if (nonAdamAncestors.length <= 1 && !hasKnownApexOrTribe) {
                    return false;
                  }
                  return true;
                });

                // Filter by entered Tribe / Branch when multiple Adam candidates exist
                const enteredTribeFilter = directSearchTribeName.trim();
                const enteredBranchFilter = directSearchBranchName.trim();
                if (
                  adamMatchedCandidates.length > 1 &&
                  (enteredTribeFilter || enteredBranchFilter)
                ) {
                  const tribeFilterVars =
                    normalizeAndStripAdamSearchVariants(enteredTribeFilter);
                  const branchFilterVars =
                    normalizeAndStripAdamSearchVariants(enteredBranchFilter);

                  const filteredByInput = adamMatchedCandidates.filter((cand) =>
                    cand.chainAscending.some((st) => {
                      const stVars = normalizeAndStripAdamSearchVariants(st.name);
                      const matchesTribe =
                        Boolean(enteredTribeFilter) &&
                        (stVars.fullNorm === tribeFilterVars.fullNorm ||
                          stVars.withoutOuterPrefix ===
                            tribeFilterVars.withoutOuterPrefix ||
                          (tribeFilterVars.stem.length >= 3 &&
                            stVars.stem === tribeFilterVars.stem));
                      const matchesBranch =
                        Boolean(enteredBranchFilter) &&
                        (stVars.fullNorm === branchFilterVars.fullNorm ||
                          stVars.withoutOuterPrefix ===
                            branchFilterVars.withoutOuterPrefix ||
                          (branchFilterVars.stem.length >= 3 &&
                            stVars.stem === branchFilterVars.stem));
                      return matchesTribe || matchesBranch;
                    })
                  );

                  if (filteredByInput.length > 0) {
                    adamMatchedCandidates = filteredByInput;
                  }
                }

                // =============================================================
                // UNIFICATION RULE: Synthesize Verified Adam Candidate from Final
                // Spine when directSearchResult has a complete Adam Tree spine
                // (e.g. «آل أبو معدية / العسران» from the 474,949-node Adam Tree)
                // =============================================================
                const resultSpineStations: UpperAncestorNode[] =
                  directSearchResult.adamSpineNodes &&
                  directSearchResult.adamSpineNodes.length > 1
                    ? directSearchResult.adamSpineNodes
                    : directSearchResult.full_stitched_lineage_for_researcher &&
                      directSearchResult.full_stitched_lineage_for_researcher
                        .length > 1
                    ? directSearchResult.full_stitched_lineage_for_researcher
                    : directSearchResult.upperAncestors &&
                      directSearchResult.upperAncestors.length > 0
                    ? [
                        {
                          id: directSearchResult.adamNodeId || 'adam-fe0',
                          orderNumber: 1,
                          name:
                            directSearchResult.familyName ||
                            cleanQueryName ||
                            'العائلة',
                          code: 'FE0',
                          rankLabel: 'عقدة العائلة الموثقة',
                          isCodedStation: true,
                          region: directSearchResult.originRegion || '',
                          eraNote: '',
                          dataLakeSource: 'adam_tree',
                        },
                        ...directSearchResult.upperAncestors,
                      ]
                    : [];

                const hasVerifiedSpineFromAdamTree =
                  Boolean(directSearchResult.matched) &&
                  resultSpineStations.length > 1 &&
                  (directSearchResult.primary_source_of_truth ===
                    'ADAM_MASTER_TREE' ||
                    directSearchResult.priorityTierMatched ===
                      'TIER_1_ADAM_MASTER_TREE' ||
                    resultSpineStations.some(
                      (s) => s.dataLakeSource === 'adam_tree'
                    ));

                if (hasVerifiedSpineFromAdamTree) {
                  const synthesizedChain: AdamTreeInteractiveNode[] =
                    resultSpineStations.map((st, idx) => ({
                      node_id: String(
                        idx === 0
                          ? directSearchResult.adamNodeId ||
                              st.id ||
                              `ADAM-${idx + 1}`
                          : st.id || `ADAM-ST-${idx + 1}`
                      ),
                      name: st.name.replace(/\s*\(#\d+\)\s*$/, '').trim(),
                      arc_code:
                        st.code ||
                        (idx === 0
                          ? 'FE0'
                          : idx === 1
                          ? 'B2'
                          : st.name.includes('آدم')
                          ? 'AD0'
                          : 'UNASSIGNED'),
                      representation:
                        idx === 0
                          ? 'FAMILY'
                          : st.name.includes('آدم')
                          ? 'INDIVIDUAL'
                          : 'TRIBE',
                      relation_nature: 'DIRECT_DESCENDANT',
                      parent_id:
                        idx < resultSpineStations.length - 1
                          ? String(
                              resultSpineStations[idx + 1]?.id ||
                                `ADAM-ST-${idx + 2}`
                            )
                          : null,
                      geo_footprint: st.region
                        ? [st.region]
                        : directSearchResult.originRegion
                        ? [directSearchResult.originRegion]
                        : [],
                      enriched_sources:
                        idx === 0 ? directSearchResult.verified_sources || [] : [],
                      enriched_branches:
                        idx === 0
                          ? directSearchResult.sibling_branches_in_record || []
                          : [],
                    }));

                  const startingNode = synthesizedChain[0];
                  const synthAncestors = synthesizedChain.slice(1);
                  const synthParentPreview = synthAncestors
                    .slice(0, 3)
                    .filter((st) => !st.name.includes('آدم'))
                    .map((st) => st.name)
                    .filter(Boolean);

                  const synthSubRoot =
                    (directSearchResult.rootBranchName &&
                    !directSearchResult.rootBranchName.includes('مقفل')
                      ? directSearchResult.rootBranchName
                      : '') ||
                    synthAncestors[0]?.name ||
                    startingNode.name;

                  const synthMotherTribe =
                    (directSearchResult.rootTribeName &&
                    !directSearchResult.rootTribeName.includes('مقفل')
                      ? directSearchResult.rootTribeName
                      : '') ||
                    enteredTribeFilter ||
                    synthAncestors[Math.min(2, Math.max(0, synthAncestors.length - 1))]
                      ?.name ||
                    synthSubRoot;

                  const synthParentConnectionLabel =
                    synthParentPreview.length > 0
                      ? synthParentPreview.join(' ⬅️ ')
                      : synthSubRoot !== synthMotherTribe
                      ? `${synthSubRoot} ⬅️ ${synthMotherTribe}`
                      : synthMotherTribe;

                  const synthLocations = Array.from(
                    new Set(
                      [
                        ...(directSearchResult.enrichedLocations || []),
                        directSearchResult.originRegion || '',
                        directSearchResult.matched_location || '',
                      ].filter(Boolean)
                    )
                  );

                  const synthBranches = Array.from(
                    new Set([
                      ...(directSearchResult.sibling_branches_in_record || []),
                      ...(directSearchResult.siblingBranches || []),
                    ])
                  ).filter(Boolean);

                  if (adamMatchedCandidates.length === 0) {
                    adamMatchedCandidates = [
                      {
                        node: startingNode,
                        chainAscending: synthesizedChain,
                        motherTribeName: synthMotherTribe,
                        subRootName: synthSubRoot,
                        parentConnectionLabel: synthParentConnectionLabel,
                        documentedBranches: synthBranches,
                        documentedLocations: synthLocations,
                      },
                    ];
                  } else if (
                    adamMatchedCandidates.length === 1 &&
                    synthesizedChain.length >
                      adamMatchedCandidates[0].chainAscending.length
                  ) {
                    adamMatchedCandidates[0] = {
                      ...adamMatchedCandidates[0],
                      chainAscending: synthesizedChain,
                      motherTribeName:
                        synthMotherTribe ||
                        adamMatchedCandidates[0].motherTribeName,
                      subRootName:
                        synthSubRoot || adamMatchedCandidates[0].subRootName,
                      parentConnectionLabel:
                        synthParentConnectionLabel ||
                        adamMatchedCandidates[0].parentConnectionLabel,
                    };
                  }
                }

                const safeSelectedAdamIdx =
                  selectedAdamMatchIndex < adamMatchedCandidates.length
                    ? selectedAdamMatchIndex
                    : 0;
                const activeAdamCandidate =
                  adamMatchedCandidates[safeSelectedAdamIdx] || null;

                // Check whether Adam Tree candidates match the entered locality / country and have valid tribal links
                const enteredLocNorm = normalizeLocalityTokenForMatching(
                  directSearchLocality.trim()
                );
                const enteredCountryNorm =
                  directSearchCountry &&
                  directSearchCountry !== 'غير محدد / كل الدول'
                    ? normalizeArabicForSearch(directSearchCountry.trim())
                    : '';

                const doesAdamCandidateMatchEnteredLocality = (
                  cand: (typeof adamMatchedCandidates)[number]
                ): boolean => {
                  const allCandGeo = [
                    ...cand.documentedLocations,
                    ...cand.chainAscending.flatMap(
                      (st) => st.geo_footprint || []
                    ),
                  ]
                    .map((g) => normalizeLocalityTokenForMatching(g))
                    .filter(Boolean);

                  if (enteredLocNorm) {
                    return (
                      allCandGeo.length > 0 &&
                      allCandGeo.some(
                        (g) =>
                          g.includes(enteredLocNorm) || enteredLocNorm.includes(g)
                      )
                    );
                  }
                  if (enteredCountryNorm) {
                    return (
                      allCandGeo.length > 0 &&
                      allCandGeo.some(
                        (g) =>
                          g.includes(enteredCountryNorm) ||
                          enteredCountryNorm.includes(g)
                      )
                    );
                  }
                  return true;
                };

                const hasAnyLocalityMatchingAdamCandidate =
                  adamMatchedCandidates.length > 0 &&
                  adamMatchedCandidates.some((cand) =>
                    doesAdamCandidateMatchEnteredLocality(cand)
                  );

                const hasInvalidOrUnlinkedTribeInAdamCandidates =
                  adamMatchedCandidates.some((cand) => {
                    const cleanMother = (cand.motherTribeName || '').trim();
                    const cleanNode = (cand.node.name || '')
                      .replace(/\s*\(#\d+\)\s*$/, '')
                      .trim();
                    return (
                      cand.node.arc_code === 'UNASSIGNED' ||
                      !cleanMother ||
                      cleanMother.includes('آدم') ||
                      (cleanMother === cleanNode &&
                        cand.chainAscending.length <= 2)
                    );
                  });

                // Requirement 1(b): Lock Adam Tree Disambiguation Simulator if nodes don't match entered locality,
                // or have unlinked/unclear tribal links, or are too numerous (> 3)
                const isAdamSimulatorLockedForSearch =
                  adamMatchedCandidates.length > 3 ||
                  hasInvalidOrUnlinkedTribeInAdamCandidates ||
                  ((Boolean(enteredLocNorm) || Boolean(enteredCountryNorm)) &&
                    !hasAnyLocalityMatchingAdamCandidate);

                // Requirement 4: Auto-collapse Container 1 whenever there is no clear, confirmed match
                // for the family or its original locality in Adam Tree!
                const hasClearConfirmedAdamMatch =
                  adamMatchedCandidates.length > 0 &&
                  hasAnyLocalityMatchingAdamCandidate &&
                  !hasInvalidOrUnlinkedTribeInAdamCandidates &&
                  !isAdamSimulatorLockedForSearch;

                const shouldAutoCollapseContainer1 = !hasClearConfirmedAdamMatch;

                const isContainer1Expanded =
                  isAdamBundleManualOverride !== null
                    ? isAdamBundleManualOverride
                    : !shouldAutoCollapseContainer1;

                // Smart Collapse behavior for Container 2:
                // Only mark as served from Adam when there is a TRUE confirmed Adam match AND 0 pending raw Alpha records
                const isServedFromAdamOnlyWithZeroAlpha =
                  rawEvidenceList.length === 0 && hasClearConfirmedAdamMatch;
                const hasZeroUnlinkedResultsWithoutAdamMatch =
                  rawEvidenceList.length === 0 && !hasClearConfirmedAdamMatch;
                const isContainer2Expanded =
                  isRawBundleManualOverride !== null
                    ? isRawBundleManualOverride
                    : !isServedFromAdamOnlyWithZeroAlpha;

                // Dynamic Final Result Source & Effective Result for Container 3
                const isFinalResultFromAdamTree =
                  hasClearConfirmedAdamMatch &&
                  (rawEvidenceList.length === 0 ||
                    directSearchResult.primary_source_of_truth ===
                      'ADAM_MASTER_TREE');

                // Aggregate all contributing historical sources (Books, Volumes, Pages)
                // across Container 2's stitched path, raw Alpha evidence, Adam Tree node enriched_sources, and server verified_sources_list
                const effectiveEvidenceForSources =
                  contributingReferencesForStitchedPath.length > 0
                    ? contributingReferencesForStitchedPath
                    : rawEvidenceList;

                const unifiedFinalVerifiedSources =
                  extractUnifiedVerifiedSourcesList({
                    alphaEvidence: effectiveEvidenceForSources,
                    nodeEnrichedSources:
                      activeAdamCandidate?.node.enriched_sources,
                    apiVerifiedSourcesList: (directSearchResult as any)
                      .verified_sources_list,
                    apiVerifiedSources: [
                      ...(directSearchResult.verified_sources || []),
                      ...(directSearchResult.secondarySources || []),
                    ],
                    fallbackCitation: directSearchResult.verifiedSourceCitation,
                  });

                const effectiveFinalResultForShowcase: LineageSearchResult =
                  activeAdamCandidate && isFinalResultFromAdamTree
                    ? {
                        ...directSearchResult,
                        matched: true,
                        primary_source_of_truth: 'ADAM_MASTER_TREE',
                        adamNodeId: activeAdamCandidate.node.node_id,
                        familyName: activeAdamCandidate.node.name.replace(
                          /\s*\(#\d+\)\s*$/,
                          ''
                        ),
                        rootBranchName: activeAdamCandidate.subRootName,
                        rootTribeName: activeAdamCandidate.motherTribeName,
                        originRegion:
                          activeAdamCandidate.documentedLocations.join(' · ') ||
                          directSearchResult.originRegion,
                        verified_sources: unifiedFinalVerifiedSources,
                        secondarySources: unifiedFinalVerifiedSources,
                        corroborating_alpha_evidence_for_researcher:
                          effectiveEvidenceForSources,
                        alpha_evidence: effectiveEvidenceForSources,
                        sibling_branches_in_record:
                          activeAdamCandidate.documentedBranches.length > 0
                            ? activeAdamCandidate.documentedBranches
                            : directSearchResult.sibling_branches_in_record,
                        adamSpineNodes: activeAdamCandidate.chainAscending.map(
                          (st, sIdx) => ({
                            id: `adam-st-${st.node_id}-${sIdx}`,
                            orderNumber: sIdx + 1,
                            name: st.name.replace(/\s*\(#\d+\)\s*$/, ''),
                            code:
                              st.arc_code && st.arc_code !== 'UNASSIGNED'
                                ? st.arc_code
                                : sIdx === 0
                                ? 'FE0'
                                : undefined,
                            rankLabel:
                              sIdx === 0
                                ? 'العقدة المطابقة في شجرة آدم'
                                : st.name.includes('آدم')
                                ? 'أبو البشر آدم عليه السلام'
                                : 'محطة موثقة في شجرة آدم الكبرى',
                            isCodedStation:
                              Boolean(st.arc_code) &&
                              st.arc_code !== 'UNASSIGNED',
                            region: (st.geo_footprint || [])[0] || '',
                            eraNote: st.era_note || '',
                            dataLakeSource: 'adam_tree',
                          })
                        ),
                        upperAncestors: activeAdamCandidate.chainAscending.map(
                          (st, sIdx) => ({
                            id: `adam-up-${st.node_id}-${sIdx}`,
                            orderNumber: sIdx + 1,
                            name: st.name.replace(/\s*\(#\d+\)\s*$/, ''),
                            code:
                              st.arc_code && st.arc_code !== 'UNASSIGNED'
                                ? st.arc_code
                                : sIdx === 0
                                ? 'FE0'
                                : undefined,
                            rankLabel:
                              sIdx === 0
                                ? 'العقدة المطابقة في شجرة آدم'
                                : 'محطة موثقة في شجرة آدم الكبرى',
                            isCodedStation:
                              Boolean(st.arc_code) &&
                              st.arc_code !== 'UNASSIGNED',
                            region: (st.geo_footprint || [])[0] || '',
                            eraNote: st.era_note || '',
                            dataLakeSource: 'adam_tree',
                          })
                        ),
                      }
                    : {
                        ...directSearchResult,
                        verified_sources: unifiedFinalVerifiedSources,
                        secondarySources: unifiedFinalVerifiedSources,
                        corroborating_alpha_evidence_for_researcher:
                          effectiveEvidenceForSources,
                        alpha_evidence: effectiveEvidenceForSources,
                      };

                return (
                  <div className="space-y-8">
                    {/* =========================================================
                        STANDALONE CENTERED TICKET CREATION BUTTON (NO SURROUNDING CARD/BOX)
                    ========================================================= */}
                    <div
                      data-testid="boslet-top-create-ticket-action-bar"
                      className="flex flex-wrap items-center justify-center gap-3 my-4"
                    >
                      {!createdAssignedTicketId ? (
                        <>
                          {activeResearchManagers.length > 0 && (
                            <div className="w-full max-w-xl">
                              <ResearcherAssignmentPicker
                                compact
                                staffList={activeResearchManagers}
                                selectedResearcherId={selectedAssigneeManagerId}
                                geoCountry={
                                  activeSearchCountryForFilter ||
                                  effectiveFinalResultForShowcase.originCountry ||
                                  ''
                                }
                                mmCode={inferMmCodeFromLineageContext(
                                  `${
                                    effectiveFinalResultForShowcase.familyName || ''
                                  } ${
                                    effectiveFinalResultForShowcase.rootTribeName || ''
                                  }`
                                )}
                                contextText={`${
                                  effectiveFinalResultForShowcase.familyName || ''
                                } ${
                                  effectiveFinalResultForShowcase.rootTribeName || ''
                                }`}
                                label="🎯 إسناد التكليف إلى مدير البحوث المختص:"
                                onSelectResearcher={(member, meta) => {
                                  setSelectedAssigneeManagerId(member.id);
                                  setDirectiveOverrideConfirmed(
                                    meta.overrideConfirmed
                                  );
                                }}
                              />
                            </div>
                          )}
                          <button
                            type="button"
                            disabled={isSavingAssignedTicket}
                            data-testid="top-create-assigned-ticket-btn"
                            onClick={() =>
                              handleTransferDiagnosticToTicketRoom(
                                effectiveFinalResultForShowcase,
                                rawEvidenceList,
                                finalStitchedStations,
                                {
                                  diagnosticClusters,
                                  searchLocation: [
                                    activeSearchCountryForFilter,
                                    activeSearchLocalityForFilter,
                                  ]
                                    .filter(Boolean)
                                    .join(' — '),
                                }
                              )
                            }
                            className="px-6 py-2.5 rounded-xl bg-gradient-to-l from-[#D97757] via-[#D97757] to-[#D97757] hover:from-[#D97757] hover:to-[#D97757] disabled:opacity-65 text-[#F5F1E8] text-xs sm:text-sm font-extrabold cursor-pointer transition-all shadow-sm hover:shadow-md flex items-center gap-2"
                          >
                            {isSavingAssignedTicket ? (
                              <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                            ) : (
                              <Plus className="w-4 h-4 shrink-0" />
                            )}
                            <span>
                              {isSavingAssignedTicket
                                ? 'جارٍ حفظ وإسناد التذكرة في مرصد البحوث...'
                                : 'إنشاء تذكرة بحثية في مرصد البحوث'}
                            </span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          data-testid="created-assigned-ticket-confirm-badge"
                          onClick={() => {
                            setInboxCategoryFilter('ASSIGNED_RESEARCH');
                            setSelectedTicketId(createdAssignedTicketId);
                            setActiveSubTab('ticket_inbox');
                            onSelectPortalSection?.('research_studio');
                          }}
                          className="px-6 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs sm:text-sm font-extrabold cursor-pointer transition-all shadow-sm flex items-center gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>✓ تم إنشاء التذكرة في مرصد البحوث — فتحها الآن</span>
                        </button>
                      )}
                    </div>

                    {/* =========================================================
                        CONTAINER 1: [🌳 فحص التطابق في شجرة آدم للأجداد]
                        Unified Warm Heritage Background matching Container 2 & 3
                    ========================================================= */}
                    <div
                      data-testid="boslet-container1-adam-tree"
                      className="rounded-3xl border-2 border-[#D97757]/80 bg-[#F5F1E8]/70 p-5 sm:p-6 shadow-sm text-[#1F1F1C] space-y-4"
                    >
                      <div
                        onClick={() =>
                          setIsAdamBundleManualOverride(!isContainer1Expanded)
                        }
                        className={`flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none ${
                          isContainer1Expanded
                            ? 'border-b-2 border-[#D8C7B2] pb-4'
                            : ''
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-11 h-11 rounded-2xl bg-[#D97757] text-[#F5F1E8] flex items-center justify-center text-xl shrink-0 shadow-xs">
                            🌳
                          </div>
                          <div>
                            {hasClearConfirmedAdamMatch && (
                              <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span
                                  data-testid="adam-container-header-counter"
                                  className="px-2.5 py-0.5 rounded-full bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]/70 text-[10px] font-bold"
                                >
                                  {adamMatchedCandidates.length === 1
                                    ? 'عُقد مرصودة في شجرة آدم: 1 (مرتبطة وموثقة ✓)'
                                    : `عُقد مرصودة في شجرة آدم: ${adamMatchedCandidates.length} (تعدد عُقد متشابهة)`}
                                </span>
                              </div>
                            )}
                            <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C]">
                              فحص التطابق في شجرة آدم للأجداد
                            </h3>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          {hasClearConfirmedAdamMatch &&
                            adamMatchedCandidates.length === 1 && (
                              <span className="px-3.5 py-1.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold">
                                ✅ تطابق مرجعي موثق ومرتبط في شجرة آدم للأجداد
                              </span>
                            )}
                          {hasClearConfirmedAdamMatch &&
                            adamMatchedCandidates.length > 1 && (
                              <span className="px-3.5 py-1.5 rounded-xl bg-[#F5F1E8] border border-[#D97757] text-[#D97757] text-xs font-extrabold">
                                🔍 تعدد نتائج متشابهة في شجرة آدم ({adamMatchedCandidates.length} عُقد) — يتطلب سؤال تحقق
                              </span>
                            )}
                          {!hasClearConfirmedAdamMatch && (
                            <span
                              data-testid="adam-container-auto-collapsed-badge"
                              className="px-3.5 py-1.5 rounded-xl bg-transparent border border-[#D97757] text-[#D97757] text-xs font-extrabold"
                            >
                              لم يتم العثور على تطابق واضح للعائلة أو لموطنها الأصلي مع البيانات المسجلة في شجرة آدم للأجداد
                            </span>
                          )}

                          <button
                            type="button"
                            data-testid="toggle-container1-adam-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsAdamBundleManualOverride(
                                !isContainer1Expanded
                              );
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#D97757] border border-[#D97757]/50 text-xs font-extrabold transition-all cursor-pointer shadow-2xs"
                          >
                            <span>
                              {isContainer1Expanded
                                ? 'طي حزمة شجرة آدم ▲'
                                : 'فتح حزمة شجرة آدم ▼'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {isContainer1Expanded && (
                        <div className="space-y-4">
                          {/* CASE A: SINGLE DIRECT OR LINKED MATCH IN ADAM MASTER TREE (1 Match) */}
                          {adamMatchedCandidates.length === 1 &&
                            activeAdamCandidate && (
                              <div
                                data-testid="adam-container-single-match"
                                className="rounded-2xl bg-[#F5F1E8] text-[#1F1F1C] border-2 border-[#D97757] p-4 sm:p-5 space-y-4 shadow-sm"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8C7B2] pb-3">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-3 py-1 rounded-xl bg-[#D97757] text-[#F5F1E8] text-xs font-extrabold">
                                      عقدة البداية: {activeAdamCandidate.node.name}
                                    </span>
                                    <span className="px-3 py-1 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold">
                                      نقطة الربط / الفرع الحاضن: {activeAdamCandidate.parentConnectionLabel}
                                    </span>
                                    <span className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#D97757]/60 text-[#D97757] text-xs font-extrabold">
                                      القبيلة الأم: {activeAdamCandidate.motherTribeName}
                                    </span>
                                    <span className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]/70 font-mono text-xs font-bold">
                                      معرف العقدة: #{activeAdamCandidate.node.node_id}
                                    </span>
                                  </div>

                                  {!isAdamSimulatorLockedForSearch ? (
                                    <span className="px-3 py-1 rounded-full bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold">
                                      ✅ تطابق مرجعي موثق ومرتبط في شجرة آدم الكبرى (SINGLE_ADAM_MATCH)
                                    </span>
                                  ) : (
                                    <span className="px-3 py-1 rounded-full bg-[#F5F1E8] border border-[#D97757] text-[#D97757] text-xs font-extrabold">
                                      ⚠️ الموضع الجغرافي للعقدة لا يطابق الموطن المدخل في البحث
                                    </span>
                                  )}
                                </div>

                                {/* Full Connected Chain Up To Adam (AS) */}
                                <div className="space-y-2">
                                  <div className="text-xs font-extrabold text-[#D97757]">
                                    شريط سلسلة الأجداد الكاملة في شجرة آدم من العائلة صعوداً حتى قمة السلسلة ({activeAdamCandidate.chainAscending.length} محطة موثقة):
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 bg-[#F5F1E8] p-3.5 rounded-xl border border-[#D8C7B2]">
                                    {activeAdamCandidate.chainAscending.map(
                                      (st, sIdx) => (
                                        <React.Fragment key={`${st.node_id}-${sIdx}`}>
                                          <span
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                                              sIdx === 0
                                                ? 'bg-[#F5F1E8] text-[#D97757] border-[#D97757] font-extrabold'
                                                : st.name.includes('آدم')
                                                ? 'bg-[#F5F1E8] text-[#D97757] border-[#D97757] font-extrabold'
                                                : 'bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2]'
                                            }`}
                                          >
                                            <span>
                                              {st.name.replace(/\s*\(#\d+\)\s*$/, '')}
                                            </span>
                                            {st.arc_code &&
                                              st.arc_code !== 'UNASSIGNED' && (
                                                <span
                                                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                                                    sIdx === 0
                                                      ? 'bg-[#F5F1E8] text-[#D97757] border border-[#D97757]/60'
                                                      : 'bg-[#F5F1E8] text-[#D97757] border border-[#D97757]/40'
                                                  }`}
                                                >
                                                  {st.arc_code}
                                                </span>
                                              )}
                                          </span>
                                          {sIdx <
                                            activeAdamCandidate.chainAscending
                                              .length -
                                              1 && (
                                            <span className="text-[#D97757] text-xs font-bold px-0.5">
                                              ←
                                            </span>
                                          )}
                                        </React.Fragment>
                                      )
                                    )}
                                  </div>
                                </div>

                                {/* Documented Locations, Branches & Researcher Direct Retrieval Note */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                                  <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 space-y-1">
                                    <span className="text-[11px] font-extrabold text-[#D97757] block">
                                      📍 المواضع والنطاق الجغرافي الموثق:
                                    </span>
                                    <p className="text-xs font-bold text-[#1F1F1C]">
                                      {activeAdamCandidate.documentedLocations
                                        .length > 0
                                        ? activeAdamCandidate.documentedLocations.join(
                                            ' · '
                                          )
                                        : directSearchResult.originRegion ||
                                          'الجزيرة العربية'}
                                    </p>
                                  </div>
                                  <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 space-y-1">
                                    <span className="text-[11px] font-extrabold text-[#D97757] block">
                                      🌿 الفروع والأبناء الموثقون في العقدة:
                                    </span>
                                    <p className="text-xs font-bold text-[#1F1F1C]">
                                      {activeAdamCandidate.documentedBranches
                                        .length > 0
                                        ? activeAdamCandidate.documentedBranches.join(
                                            ' ، '
                                          )
                                        : 'عقدة طرفية موثقة مباشرة في عمود النسب'}
                                    </p>
                                  </div>
                                  <div className="rounded-xl bg-[#F5F1E8]/70 border border-[#D8C7B2] p-3 space-y-1">
                                    <span className="text-[11px] font-extrabold text-[#1F1F1C] block">
                                      💡 ملاحظة للباحث:
                                    </span>
                                    <p className="text-xs font-extrabold text-[#1F1F1C]">
                                      {isAdamSimulatorLockedForSearch
                                        ? 'نظراً لاختلاف الموطن الجغرافي عن مدخلات البحث، لا يُعتمد هذا المسار تلقائياً للعميل إلا بعد التحقق.'
                                        : 'تم استرجاع المسار مباشرة من شجرة آدم الكبرى دون الحاجة لأسئلة تحقق إضافية'}
                                    </p>
                                  </div>
                                </div>

                                {isAdamSimulatorLockedForSearch && (
                                  <div
                                    data-testid="adam-tree-simulator-locked-notice"
                                    className="rounded-2xl bg-[#F5F1E8] border-2 border-[#D97757] p-4 text-xs sm:text-sm font-extrabold text-[#D97757] leading-relaxed"
                                  >
                                    🔒 تم إغلاق محاكي التحقق في شجرة آدم لهذا البحث — نظراً لعدم تطابق الموطن الأصلي أو عدم وضوح/اكتمال الربط القبلي للعُقد المرصودة، لا يتم عرض أسئلة تحقق عشوائية للعميل ولا يُعتمد على بيانات شجرة آدم هنا إلا بعد البحث المدقق.
                                  </div>
                                )}
                              </div>
                            )}

                          {/* CASE B: MULTIPLE SIMILAR MATCHES IN ADAM MASTER TREE (> 1 Matches) */}
                          {adamMatchedCandidates.length > 1 && (
                            <div
                              data-testid="adam-container-multiple-matches"
                              className="space-y-4"
                            >
                              {/* List of all similar nodes detected in Adam Tree */}
                              <div className="rounded-2xl bg-[#F5F1E8] text-[#1F1F1C] border border-[#D8C7B2] p-4 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h4 className="text-xs sm:text-sm font-extrabold font-display text-[#D97757]">
                                    📋 قائمة العُقد المتشابهة المرصودة في شجرة آدم ({adamMatchedCandidates.length} عُقد مطابقة للاسم):
                                  </h4>
                                  <span className="text-[11px] font-bold text-[#1F1F1C]/70">
                                    {isAdamSimulatorLockedForSearch
                                      ? 'عُقد مرجعية للباحث فقط (غير مطابقة للموطن الأصلي المدخل)'
                                      : 'انقر على أي عقدة أو خيار في محاكي أسئلة التحقق في شجرة آدم أدناه لمعاينة حسم المسار'}
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  {adamMatchedCandidates.map((cand, cIdx) => {
                                    const isSelected = cIdx === safeSelectedAdamIdx;
                                    return (
                                      <div
                                        key={cand.node.node_id}
                                        onClick={() => setSelectedAdamMatchIndex(cIdx)}
                                        className={`rounded-xl p-3.5 border-2 transition-all cursor-pointer space-y-2 ${
                                          isSelected
                                            ? 'bg-[#F5F1E8]/70 border-[#D97757] shadow-xs'
                                            : 'bg-[#F5F1E8] border-[#D8C7B2] hover:border-[#D97757]'
                                        }`}
                                      >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <div className="flex items-center gap-2">
                                            <span className="px-2 py-0.5 rounded bg-[#D97757] text-[#F5F1E8] font-mono text-[11px] font-extrabold">
                                              #{cand.node.node_id}
                                            </span>
                                            <span className="text-xs sm:text-sm font-extrabold text-[#1F1F1C]">
                                              {cand.node.name}
                                            </span>
                                            <span className="px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#D97757]/50 text-[#D97757] font-mono text-[10px] font-bold">
                                              {cand.node.arc_code}
                                            </span>
                                          </div>
                                          <span className="px-2.5 py-0.5 rounded-full bg-[#F5F1E8] border border-[#D97757]/60 text-[#D97757] text-[11px] font-extrabold">
                                            القبيلة الأم: {cand.motherTribeName}
                                          </span>
                                        </div>

                                        <div className="text-[11px] text-[#1F1F1C] bg-[#F5F1E8] p-2.5 rounded-lg border border-[#D8C7B2] leading-relaxed">
                                          <strong className="text-[#D97757]">
                                            السلسلة في شجرة آدم:
                                          </strong>{' '}
                                          {cand.chainAscending
                                            .map((n) =>
                                              n.name.replace(/\s*\(#\d+\)\s*$/, '')
                                            )
                                            .join(' ← ')}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Adam Tree Disambiguation Simulator (Locked when locality/tribe mismatches) */}
                              <div
                                data-testid="adam-tree-disambiguation-simulator"
                                className="rounded-2xl bg-[#F5F1E8] text-[#1F1F1C] border-2 border-[#D97757] p-4 sm:p-5 space-y-3.5 shadow-sm"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C7B2] pb-3">
                                  <div className="flex items-center gap-2">
                                    <span className="px-3 py-1 rounded-full bg-[#D97757] text-[#F5F1E8] text-xs font-extrabold">
                                      🎯 محاكي أسئلة التحقق في شجرة آدم
                                    </span>
                                    <span className="text-xs font-bold text-[#1F1F1C]/70">
                                      تفريق تفاعلي للعميل بين العُقد المتشابهة حسب القبيلة الأم والفرع الجامع والنطاق الجغرافي
                                    </span>
                                  </div>
                                  {!isAdamSimulatorLockedForSearch &&
                                    activeAdamCandidate && (
                                      <span className="px-3 py-1 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold">
                                        المسار المعاين حالياً: #{activeAdamCandidate.node.node_id} ({activeAdamCandidate.motherTribeName})
                                      </span>
                                    )}
                                </div>

                                {isAdamSimulatorLockedForSearch ? (
                                  <div
                                    data-testid="adam-tree-simulator-locked-notice"
                                    className="rounded-2xl bg-[#F5F1E8] border border-[#D97757] p-4 text-xs sm:text-sm font-extrabold text-[#D97757] leading-relaxed"
                                  >
                                    🔒 تم إغلاق محاكي التحقق في شجرة آدم لهذا البحث — نظراً لعدم تطابق الموطن الأصلي أو عدم وضوح/اكتمال الربط القبلي للعُقد المرصودة، لا يتم عرض أسئلة تحقق عشوائية للعميل ولا يُعتمد على بيانات شجرة آدم هنا إلا بعد البحث المدقق.
                                  </div>
                                ) : (
                                  <>
                                    <div className="text-xs sm:text-sm font-extrabold font-display text-[#1F1F1C]">
                                      سؤال التحقق للعميل: «رصدت شجرة آدم ({adamMatchedCandidates.length}) عُقد موثقة تحمل اسم ({cleanQueryName})؛ أيٌّ من هذه الفروع والقبائل الأم والمواضع يرتبط بأسرتكم؟»
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                      {adamMatchedCandidates.map((cand, cIdx) => {
                                        const isSelected =
                                          cIdx === safeSelectedAdamIdx;
                                        return (
                                          <button
                                            key={`sim-adam-${cand.node.node_id}`}
                                            type="button"
                                            onClick={() =>
                                              setSelectedAdamMatchIndex(cIdx)
                                            }
                                            className={`text-right p-3.5 rounded-xl border-2 transition-all cursor-pointer space-y-2 flex flex-col justify-between ${
                                              isSelected
                                                ? 'bg-[#F5F1E8]/90 border-[#D97757] shadow-xs'
                                                : 'bg-[#F5F1E8] border-[#D8C7B2] hover:border-[#D97757]'
                                            }`}
                                          >
                                            <div className="space-y-1.5">
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-extrabold text-[#1F1F1C]">
                                                  🔘 الخيار #{cIdx + 1}: فرع {cand.subRootName} ({cand.motherTribeName})
                                                </span>
                                                {isSelected && (
                                                  <span className="px-2 py-0.5 rounded bg-[#D97757] text-[#F5F1E8] text-[10px] font-extrabold">
                                                    قيد المعاينة ✓
                                                  </span>
                                                )}
                                              </div>
                                              <div className="text-[11px] text-[#1F1F1C]/70 font-bold">
                                                📍 الموضع:{' '}
                                                {cand.documentedLocations.join(
                                                  ' · '
                                                ) || 'الجزيرة العربية'}
                                              </div>
                                            </div>

                                            <div className="text-[11px] bg-[#F5F1E8] p-2 rounded-lg border border-[#D8C7B2] text-[#1F1F1C] font-bold">
                                              يحسم العمود إلى: {cand.node.name} ←{' '}
                                              {cand.parentConnectionLabel} ← آدم عليه السلام
                                            </div>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* =========================================================
                        CONTAINER 2: [📦 تحليل المشاريع الغير مربوطة بشجرة آدم للأجداد]
                        Unified Bordered Master Card wrapping Diagnostic Sections 1 to 5
                    ========================================================= */}
                    <div
                      data-testid="boslet-container2-raw-bundle"
                      className="rounded-3xl border-2 border-[#D97757]/80 bg-[#F5F1E8]/70 p-5 sm:p-6 shadow-sm space-y-5"
                    >
                      {/* Master Header of Container 2 */}
                      <div
                        onClick={() =>
                          setIsRawBundleManualOverride(!isContainer2Expanded)
                        }
                        className={`flex flex-wrap items-center justify-between gap-4 cursor-pointer select-none ${
                          isContainer2Expanded
                            ? 'border-b-2 border-[#D8C7B2] pb-4'
                            : ''
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-11 h-11 rounded-2xl bg-[#D97757] text-[#F5F1E8] flex items-center justify-center text-xl shrink-0 shadow-xs">
                            📦
                          </div>
                          <div>
                            <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C]">
                              تحليل المشاريع الغير مربوطة بشجرة آدم للأجداد
                            </h3>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          {isServedFromAdamOnlyWithZeroAlpha && (
                            <span
                              data-testid="raw-bundle-adam-served-badge"
                              className="px-3 py-1.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold"
                            >
                              ✓ المسار موثق بالكامل في شجرة آدم (الحزمة الأولى) — لا توجد سجلات خام معلقة في بحيرة ألفا لهذا الاسم
                            </span>
                          )}
                          {hasZeroUnlinkedResultsWithoutAdamMatch && (
                            <span
                              data-testid="raw-bundle-no-unlinked-results-badge"
                              className="px-3.5 py-1.5 rounded-xl bg-transparent border border-[#D97757] text-[#D97757] text-xs font-extrabold"
                            >
                              المسار لا توجد نتائج لهذا الإسم في المشاريع الغير مربوطة
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsRawBundleManualOverride(!isContainer2Expanded);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#D97757] border border-[#D97757]/50 text-xs font-extrabold transition-all cursor-pointer shadow-2xs"
                          >
                            <span>
                              {isContainer2Expanded
                                ? 'طي حزمة مصادر المشاريع'
                                : 'فتح حزمة مصادر المشاريع'}
                            </span>
                            {isContainer2Expanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {isContainer2Expanded && (
                        <div className="space-y-5">
                          {/* =========================================================
                              STEP 1 INDEPENDENT COLLAPSIBLE CARD:
                              القسم الأول — المصادر الخام المستخرجة من المعاجم (Raw Sources)
                          ========================================================= */}
                    <div
                      data-testid="diagnostic-step1-raw-sources"
                      className={`rounded-3xl transition-all duration-300 overflow-hidden ${
                        bosletExpandedSections.step1
                          ? 'border border-[#D97757]/50 bg-[#F5F1E8] p-5 sm:p-6 shadow-xs space-y-4'
                          : 'border border-[#D8C7B2] bg-[#F5F1E8] hover:border-[#D97757]/60 px-5 py-4 shadow-2xs'
                      }`}
                    >
                      <div
                        onClick={() => toggleBosletSection('step1')}
                        className={`flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none ${
                          bosletExpandedSections.step1
                            ? 'border-b border-[#D8C7B2] pb-3.5'
                            : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-8 h-8 rounded-xl font-mono text-sm font-extrabold flex items-center justify-center shrink-0 transition-all ${
                              bosletExpandedSections.step1
                                ? 'bg-[#D97757] text-[#F5F1E8] shadow-2xs'
                                : 'bg-[#F5F1E8] text-[#D97757] border border-[#D97757]/50'
                            }`}
                          >
                            1
                          </span>
                          <div>
                            <h3 className="text-sm sm:text-base font-extrabold font-display text-[#1F1F1C]">
                              القسم الأول: المصادر الخام المستخرجة من المعاجم وأمهات الكتب (Raw Sources)
                            </h3>
                            <p className="text-xs text-[#1F1F1C]/70 mt-0.5">
                              عرض نص وسلسلة كل مصدر خام كما وردت في المعجم أو المخطوطة بشكل منفصل مع التوثيق المرجعي الدقيق وشارة بحيرة البيانات للباحث
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="px-3 py-1 rounded-xl bg-[#F5F1E8] border border-[#D97757]/45 text-[#D97757] text-xs font-bold">
                            إجمالي المصادر الخام المرصودة: {rawEvidenceList.length}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleBosletSection('step1');
                            }}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              bosletExpandedSections.step1
                                ? 'bg-[#E8DED2] text-[#1F1F1C] border-[#D97757]/50'
                                : 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/40 hover:bg-[#E8DED2]/60'
                            }`}
                          >
                            <span>
                              {bosletExpandedSections.step1
                                ? 'طي القسم'
                                : 'فتح وإبراز القسم'}
                            </span>
                            {bosletExpandedSections.step1 ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {bosletExpandedSections.step1 && (
                        <>
                          {rawEvidenceList.length === 0 ? (
                            <div
                              data-testid="step1-no-matching-records-notice"
                              className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 text-xs font-bold text-[#D97757]"
                            >
                              {activeSearchLocalityForFilter
                                ? `لا يوجد سجل مطابق للموطن الأصلي (${activeSearchLocalityForFilter}) في الدولة المحددة (${
                                    activeSearchCountryForFilter || 'الدولة المحددة'
                                  }) لعائلة (${
                                    activeSearchFamilyForFilter ||
                                    directSearchResult.familyName
                                  }).`
                                : activeSearchCountryForFilter
                                ? `لا يوجد سجل مطابق لعائلة (${
                                    activeSearchFamilyForFilter ||
                                    directSearchResult.familyName
                                  }) في الدولة المحددة (${activeSearchCountryForFilter}).`
                                : 'لم يتم رصد مصادر خام مطابقة في قواعد البيانات الحالية، تم الإحالة للبحث المعمق'}
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {rawEvidenceList.map((ev, idx) => {
                                const rawTokens = extractRawRecordAncestors(ev);
                                const displayChainCapsules =
                                  rawTokens.length > 0
                                    ? rawTokens
                                    : [
                                        ev.lineage_ancestors ||
                                          ev.record_name ||
                                          directSearchResult.familyName,
                                      ];
                                const refBadgeText = formatAlphaReferenceBadge(ev);
                                const lakeBadge = resolveResearcherDataLakeBadge(ev);
                                const validCardOtherLeads =
                                  Array.isArray(ev.parsed_other_sources) &&
                                  ev.parsed_other_sources.length > 0
                                    ? ev.parsed_other_sources.filter(
                                        isValidParsedOtherSourceLead
                                      )
                                    : ev.other_sources
                                    ? parseOtherSourcesStringIntoLeads(
                                        ev.other_sources,
                                        ev.alpha_id,
                                        ev.record_name || directSearchResult.familyName
                                      )
                                    : [];
                                const isCardInWinningCluster =
                                  primaryCluster?.records.some(
                                    (r) => r.alpha_id === ev.alpha_id
                                  ) ?? ev.is_consensus_winner !== false;
                                const isUnspecifiedLocalityCard =
                                  ev.locality_match_status ===
                                    'UNSPECIFIED_NON_CONFLICTING_LOCALITY' ||
                                  (extractSpecificLocalityTokens(
                                    ev.locations,
                                    activeSearchCountryForFilter
                                  ).length === 0 &&
                                    (!ev.locations ||
                                      ev.locations.trim() === '' ||
                                      ev.locations.trim() === '—' ||
                                      ev.locations.includes('لم يُذكر موطن')));
                                const isExplicitLocalityWinnerCard =
                                  ev.locality_match_status ===
                                  'EXPLICIT_LOCALITY_MATCH';

                                return (
                                  <div
                                    key={ev.alpha_id || idx}
                                    className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 shadow-2xs space-y-3 flex flex-col justify-between hover:border-[#D97757] transition-all"
                                  >
                                    <div className="space-y-2.5">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="px-2.5 py-0.5 rounded-lg bg-[#D97757] text-[#F5F1E8] text-[11px] font-extrabold">
                                            المصدر الخام #{idx + 1}
                                          </span>
                                          <span
                                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                              isCardInWinningCluster
                                                ? 'bg-[#F5F1E8] text-[#1F1F1C] border-[#D8C7B2]'
                                                : 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/45'
                                            }`}
                                          >
                                            {isCardInWinningCluster
                                              ? 'ضمن عنقود التوافق الأساسي'
                                              : isUnspecifiedLocalityCard
                                              ? 'مسار مرجعي محتمل غير متعارض جغرافياً'
                                              : 'مسار منافس مستقل'}
                                          </span>
                                          {isExplicitLocalityWinnerCard && (
                                            <span
                                              data-testid={`raw-source-locality-winner-badge-${idx}`}
                                              className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#F5F1E8] text-[#1F1F1C] border border-[#D8C7B2]"
                                            >
                                              {EXPLICIT_LOCALITY_WINNER_BADGE_TEXT}
                                            </span>
                                          )}
                                          {isUnspecifiedLocalityCard && (
                                            <span
                                              data-testid={`raw-source-unspecified-locality-badge-${idx}`}
                                              className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F5F1E8] text-[#1F1F1C]/70 border border-[#D8C7B2]"
                                            >
                                              {UNSPECIFIED_LOCALITY_BADGE_TEXT}
                                            </span>
                                          )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span
                                            data-testid={`raw-source-ref-badge-${idx}`}
                                            className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#D97757]/45 text-[#D97757] text-[11px] font-bold shadow-2xs"
                                          >
                                            {refBadgeText}
                                          </span>
                                          <span
                                            data-testid={`raw-source-lake-badge-${idx}`}
                                            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${lakeBadge.colorClass}`}
                                          >
                                            {lakeBadge.tag}
                                          </span>
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#1F1F1C]/70">
                                        <div className="flex items-center gap-1.5">
                                          <span>اسم السجل في المعجم:</span>
                                          <strong className="text-[#1F1F1C]">
                                            {ev.record_name || directSearchResult.familyName}
                                          </strong>
                                        </div>
                                        {validCardOtherLeads.length > 0 && (
                                          <span
                                            data-testid={`raw-source-other-sources-badge-${idx}`}
                                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5F1E8] border border-[#D97757]/50 text-[#D97757] text-[10px] font-extrabold"
                                          >
                                            <span>📜</span>
                                            <span>
                                              إحالات لمصادر أخرى في الهامش (
                                              {validCardOtherLeads.length})
                                            </span>
                                          </span>
                                        )}
                                      </div>

                                      {/* Requirement 2(ب): Single Sequential Capsule Chain Box */}
                                      <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 space-y-2">
                                        <span className="text-[11px] font-bold text-[#D97757] block">
                                          السلسلة الخام كما وردت في المصدر:
                                        </span>
                                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                          {displayChainCapsules.map((tok, tIdx) => (
                                            <React.Fragment key={tIdx}>
                                              <span className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] shadow-2xs">
                                                {tok}
                                              </span>
                                              {tIdx < displayChainCapsules.length - 1 && (
                                                <span className="text-[#D97757] font-bold text-xs">
                                                  ⬅️
                                                </span>
                                              )}
                                            </React.Fragment>
                                          ))}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#D8C7B2] text-[11px]">
                                      <div>
                                        <span className="text-[#1F1F1C]/70 block">
                                          الفروع الأبناء في المصدر:
                                        </span>
                                        <span className="font-bold text-[#1F1F1C]">
                                          {ev.child_branches || '—'}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="text-[#1F1F1C]/70 block">
                                          النطاق الجغرافي في المصدر:
                                        </span>
                                        <span className="font-bold text-[#D97757]">
                                          {isUnspecifiedLocalityCard
                                            ? ev.locations &&
                                              ev.locations.trim() &&
                                              ev.locations.trim() !== '—' &&
                                              !ev.locations.includes('لم يُذكر موطن')
                                              ? `${ev.locations} · ${UNSPECIFIED_LOCALITY_BADGE_TEXT}`
                                              : UNSPECIFIED_LOCALITY_BADGE_TEXT
                                            : ev.locations || '—'}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {/* =========================================================
                        STEP 2 INDEPENDENT COLLAPSIBLE CARD:
                        القسم الثاني — محرك العنقدة والخياطة (Stitching Engine Logic)
                    ========================================================= */}
                    <div
                      data-testid="diagnostic-step2-stitching-logic"
                      className={`rounded-3xl transition-all duration-300 overflow-hidden ${
                        bosletExpandedSections.step2
                          ? 'border border-[#D97757]/50 bg-[#F5F1E8] p-5 sm:p-6 shadow-xs space-y-4'
                          : 'border border-[#D8C7B2] bg-[#F5F1E8] hover:border-[#D97757]/60 px-5 py-4 shadow-2xs'
                      }`}
                    >
                      <div
                        onClick={() => toggleBosletSection('step2')}
                        className={`flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none ${
                          bosletExpandedSections.step2
                            ? 'border-b border-[#D8C7B2] pb-3.5'
                            : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-8 h-8 rounded-xl font-mono text-sm font-extrabold flex items-center justify-center shrink-0 transition-all ${
                              bosletExpandedSections.step2
                                ? 'bg-[#D97757] text-[#F5F1E8] shadow-2xs'
                                : 'bg-[#F5F1E8] text-[#D97757] border border-[#D97757]/50'
                            }`}
                          >
                            2
                          </span>
                          <div>
                            <h3 className="text-sm sm:text-base font-extrabold font-display text-[#1F1F1C]">
                              القسم الثاني: محرك العنقدة والخياطة — السجل التشخيصي الكامل (Complete Automated Pipeline Audit)
                            </h3>
                            <p className="text-xs text-[#1F1F1C]/70 mt-0.5">
                              توثيق تفصيلي لكافة العمليات الخوارزمية المطبقة فعلياً على السجلات المرصودة من التنظيف والتفكيك حتى اختيار عقدتي الجذر
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="px-3 py-1 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] font-mono text-xs font-bold">
                            Complete Pipeline Audit (8 Stages)
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleBosletSection('step2');
                            }}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              bosletExpandedSections.step2
                                ? 'bg-[#E8DED2] text-[#1F1F1C] border-[#D97757]/50'
                                : 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/40 hover:bg-[#E8DED2]/60'
                            }`}
                          >
                            <span>
                              {bosletExpandedSections.step2
                                ? 'طي القسم'
                                : 'فتح وإبراز القسم'}
                            </span>
                            {bosletExpandedSections.step2 ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {bosletExpandedSections.step2 && (
                        <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 sm:p-5">
                          {isDirectDeepResearchP1 ? (
                            <ul className="space-y-3 text-xs sm:text-sm text-[#1F1F1C]">
                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">⚓</span>
                                <div>
                                  <strong className="text-[#D97757]">المحاذاة الطوبولوجية:</strong>{' '}
                                  لا توجد سلاسل خام مرصودة لاسم ({directSearchResult.familyName}) لإجراء محاذاة أو خياطة آلية.
                                </div>
                              </li>
                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">🧬</span>
                                <div>
                                  <strong className="text-[#D97757]">قرينة التوافق:</strong>{' '}
                                  0 عناقيد مطابقة في قواعد البيانات الحالية.
                                </div>
                              </li>
                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">⚠️</span>
                                <div>
                                  <strong className="text-[#D97757]">قرار التوجيه الآلي:</strong>{' '}
                                  لم يتم رصد مصادر خام مطابقة في قواعد البيانات الحالية، تم الإحالة لمسار تحقيق نسب مشترك.
                                </div>
                              </li>
                            </ul>
                          ) : (
                            <ul className="space-y-3 text-xs sm:text-sm text-[#1F1F1C]">
                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">🌿</span>
                                <div>
                                  <strong className="text-[#D97757]">
                                    إسناد الفرع للحاضنة الأم (Branch-to-Parent Attribution):
                                  </strong>{' '}
                                  {parentAttributionList.length > 0
                                    ? `تم رصد (${directSearchResult.familyName}) وإسناده إلى السجل الأم الحاضن (${parentAttributionList.join(' ، ')}) كأول محطة تلي العائلة في عمود النسب.`
                                    : `تطابق مباشر مع عنوان السجل الرئيس (${directSearchResult.familyName}) في المعاجم دون الحاجة لإسناد فرعي من حقل الفروع الأبناء.`}
                                </div>
                              </li>

                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">🔗</span>
                                <div>
                                  <strong className="text-[#D97757]">
                                    تفكيك الأسماء المركبة (Compound Name Unrolling):
                                  </strong>{' '}
                                  {compoundUnrollList.length > 0
                                    ? `تم تفكيك المركبات النسبية المحتوية على (بن/ابن) آلياً إلى محطات مستقلة متتالية: ${compoundUnrollList.join(' ، ')}.`
                                    : `جميع المحطات المرصودة في السجلات الخام وردت مفردة؛ لم يتطلب المسار تفكيك تراكيب إضافية (بن/ابن).`}
                                </div>
                              </li>

                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">👑</span>
                                <div>
                                  <strong className="text-[#D97757]">
                                    دمج الألقاب التاريخية المفصولة وتوحيد التصحيف (Detached Epithet & Title Fusion):
                                  </strong>{' '}
                                  {detachedEpithetExamplesList.length > 0
                                    ? `تم رصد ودمج الألقاب التاريخية التي فُصلت بفاصلة منقوطة عن أصحابها في التفريغ وتوحيدها في محطة قياسية واحدة عبر المراجع: ${detachedEpithetExamplesList.join(' ، ')}.`
                                    : `تم فحص السلسلة لدمج أي ألقاب تاريخية مفصولة في التفريغ (مثل: البهلول، مزيقياء، ماء السماء، الغطريف، البطريق، العنقاء) وتوحيدها مع المراجع الموازية.`}
                                </div>
                              </li>

                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">🔤</span>
                                <div>
                                  <strong className="text-[#D97757]">
                                    توحيد الرسم الإملائي والتصحيف المطبعي (Orthographic & OCR Normalization):
                                  </strong>{' '}
                                  {mergedVariantGroups.length > 0
                                    ? `تم توحيد الصيغ والبادئات (بنو/بني/آل/بيت/البو) ومعالجة التصحيفات المطبعية بين المعاجم لدمج: ${mergedVariantGroups.join(' ، ')}.`
                                    : `تم تجريد البادئات (بنو/بني/آل/بيت/البو) وتوحيد التاء المربوطة/الهاء والهمزات لضمان تطابق الجذور الصرفية عبر المراجع.`}
                                </div>
                              </li>

                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">♻️</span>
                                <div>
                                  <strong className="text-[#D97757]">
                                    تنظيف التكرار الدائري ومقدمات الاختصار (Loop & Prefix Deduplication):
                                  </strong>{' '}
                                  {deduplicatedNodesList.length > 0
                                    ? `تم رصد وحذف العُقد المكررة ومقدمات الاختصار داخل السلسلة (${deduplicatedNodesList.join(' ، ')}) مع الاحتفاظ بأعلى موضع طبقي للجد لمنع الدوران.`
                                    : `تم فحص السلسلة ضد التكرار الدائري وتجريد تكرار اسم العائلة (${directSearchResult.familyName}) في مطلع خانة الأجداد.`}
                                </div>
                              </li>

                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">🧹</span>
                                <div>
                                  <strong className="text-[#D97757]">
                                    فلترة الشوائب الجغرافية والوصفية (Noise & Geo-Token Filtering):
                                  </strong>{' '}
                                  {filteredNoiseList.length > 0
                                    ? `تم استبعاد وتصفية الألفاظ المكانية والعبارات الوصفية من خانات الأجداد: (${filteredNoiseList.join(' ، ')}).`
                                    : `تم فحص جميع محطات الأجداد للتأكد من خلوّها من أسماء المدن أو العبارات الوصفية (مثل: تدّعي، الأصل قيل، مساكنهم).`}
                                </div>
                              </li>

                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">🔄</span>
                                <div>
                                  <strong className="text-[#D97757]">
                                    إصلاح التمهيد المعكوس في التفريغ (Preamble Inversion Correction):
                                  </strong>{' '}
                                  {invertedPreambleExamples.length > 0
                                    ? invertedPreambleExamples.join(' — ')
                                    : `تم فحص مطلع السلسلة ضد التمهيد المعكوس للقبائل الكبرى؛ لم يُرصد انقلاب تمهيدي يسبق اسم صاحب السجل (${directSearchResult.familyName}).`}
                                </div>
                              </li>

                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">⚓</span>
                                <div>
                                  <strong className="text-[#D97757]">
                                    المحاذاة الطوبولوجية بالارتكاز (Anchor-Based Topological Alignment):
                                  </strong>{' '}
                                  {sharedAnchorNames.length > 0
                                    ? `تم استخدام عُقد الارتكاز المشتركة (${sharedAnchorNames.join(' ، ')}) كجسور لمحاذاة وإدراج البطون الوسيطة في موضعها الطبقي التصاعدي من (${directSearchResult.familyName}) حتى (${directSearchResult.rootTribeName}).`
                                    : `تم ترتيب المحطات تصاعدياً من عقدة العائلة (${directSearchResult.familyName}) حتى الجذر الأعلى (${directSearchResult.rootTribeName}).`}
                                </div>
                              </li>

                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">🧬</span>
                                <div>
                                  <strong className="text-[#D97757]">
                                    قرينة التوافق الجغرافي والمرجعي (Geo & Book Priority Consensus):
                                  </strong>{' '}
                                  {primaryCluster
                                    ? `توافق (${primaryCluster.sourcesCount}) مراجع في العنقود المتصدر ضمن النطاق الجغرافي المشترك (${primaryCluster.geographicScope})${
                                        sharedChildBranches.length > 0
                                          ? ` مع تقاطع الفروع الأبناء (${sharedChildBranches.join('، ')})`
                                          : ''
                                      }؛ إجمالي العناقيد المستقلة المرصودة: (${diagnosticClusters.length}).`
                                    : `تم تجميع الشواهد المرجعية وفق النطاق الجغرافي المرصود (${directSearchResult.matched_location || directSearchResult.originRegion || '—'}).`}
                                </div>
                              </li>

                              <li className="flex items-start gap-2.5 leading-relaxed">
                                <span className="shrink-0">⚖️</span>
                                <div>
                                  <strong className="text-[#D97757]">
                                    معادلة الأوزان واختيار عقدتي الجذر للـ 5$ (Weighted 2-Root Selection):
                                  </strong>{' '}
                                  تم اختيار عقدة الفرع الجامع (<strong className="text-[#1F1F1C]">B2: {directSearchResult.rootBranchName}</strong>) وعقدة القبيلة الأم العليا (<strong className="text-[#D97757]">B0: {directSearchResult.rootTribeName}</strong>) بناءً على ثقل التكرار المرجعي والوزن القبلي، مع طيّ (<strong className="text-[#D97757]">🔒 +{hiddenIntermediateCount} في السلسلة</strong>) من المحطات الوسيطة داخل كبسولة عمود النسب.
                                </div>
                              </li>
                            </ul>
                          )}
                        </div>
                      )}
                    </div>

                    {/* =========================================================
                        STEP 3 INDEPENDENT COLLAPSIBLE CARD:
                        القسم الثالث — النتيجة المجمعة والخياطة النهائية (Final Stitched Chain)
                    ========================================================= */}
                    {!isDirectDeepResearchP1 && (
                      <div
                        data-testid="diagnostic-step3-final-stitched-chain"
                        className={`rounded-3xl transition-all duration-300 overflow-hidden ${
                          bosletExpandedSections.step3
                            ? 'border border-[#D8C7B2] bg-[#F5F1E8] p-5 sm:p-6 shadow-xs space-y-4'
                            : 'border border-[#D8C7B2] bg-[#F5F1E8] hover:border-[#D8C7B2] px-5 py-4 shadow-2xs'
                        }`}
                      >
                        <div
                          onClick={() => toggleBosletSection('step3')}
                          className={`flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none ${
                            bosletExpandedSections.step3
                              ? 'border-b border-[#D8C7B2] pb-3.5'
                              : ''
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`w-8 h-8 rounded-xl font-mono text-sm font-extrabold flex items-center justify-center shrink-0 transition-all ${
                                bosletExpandedSections.step3
                                  ? 'bg-[#D97757] text-[#F5F1E8] shadow-2xs'
                                  : 'bg-[#F5F1E8] text-[#1F1F1C] border border-[#D8C7B2]'
                              }`}
                            >
                              3
                            </span>
                            <div>
                              <h3 className="text-sm sm:text-base font-extrabold font-display text-[#1F1F1C]">
                                القسم الثالث: النتيجة المجمعة والخياطة النهائية (Final Stitched Chain)
                              </h3>
                              <p className="text-xs text-[#1F1F1C]/70 mt-0.5">
                                عمود النسب النهائي المخيّط بعد دمج كافة المصادر المتوافقة ومحاذاة الأجداد من الأسفل إلى الأعلى
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="px-3 py-1 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-extrabold">
                              {finalStitchedStations.length} محطة مخيطة وموثقة ✓
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleBosletSection('step3');
                              }}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                bosletExpandedSections.step3
                                  ? 'bg-[#E8DED2] text-[#1F1F1C] border-[#D97757]/50'
                                  : 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/40 hover:bg-[#E8DED2]/60'
                              }`}
                            >
                              <span>
                                {bosletExpandedSections.step3
                                  ? 'طي القسم'
                                  : 'فتح وإبراز القسم'}
                              </span>
                              {bosletExpandedSections.step3 ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        {bosletExpandedSections.step3 && (
                          <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-bold text-[#1F1F1C]">
                                تسلسل المحطات المخيطة (من العائلة FE0 صعوداً إلى الجذر الأعلى):
                              </span>
                              <span className="text-[11px] font-bold text-[#D97757] bg-[#F5F1E8] px-3 py-1 rounded-lg border border-[#D97757]/45">
                                الفرع الجامع (B2): {directSearchResult.rootBranchName} · القبيلة الأم (B0): {directSearchResult.rootTribeName}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {finalStitchedStations.map((node, nIdx) => {
                                const isFamily = node.orderNumber === 1 || node.code === 'FE0';
                                const isRoot =
                                  node.code === 'B2' ||
                                  node.code === 'B1' ||
                                  node.code === 'B0' ||
                                  node.code === 'MT';
                                return (
                                  <React.Fragment key={node.id || nIdx}>
                                    <div
                                      className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-2 shadow-2xs ${
                                        isFamily
                                          ? 'bg-[#F5F1E8] border-[#D8C7B2] text-[#1F1F1C] font-extrabold'
                                          : isRoot
                                          ? 'bg-[#F5F1E8] border-[#D97757] text-[#D97757] font-extrabold'
                                          : 'bg-[#F5F1E8] border-[#D8C7B2] text-[#1F1F1C] font-bold'
                                      }`}
                                    >
                                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#E8DED2] text-[#1F1F1C]/70">
                                        #{nIdx + 1}
                                      </span>
                                      <span>{node.name}</span>
                                      {node.code && (
                                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F5F1E8] border border-[#D97757]/45 text-[#D97757]">
                                          {node.code}
                                        </span>
                                      )}
                                    </div>
                                    {nIdx < finalStitchedStations.length - 1 && (
                                      <span className="text-[#D97757] font-bold text-xs">
                                        ⬅️
                                      </span>
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </div>

                            {/* SUB-SECTION BELOW FINAL STITCHED CHAIN: المراجع المساهمة في هذا المسار */}
                            <div
                              data-testid="contributing-references-subsection"
                              className="pt-3.5 border-t border-[#D8C7B2] space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4 className="text-xs font-extrabold font-display text-[#D97757] flex items-center gap-1.5">
                                  <span>📚</span>
                                  <span>المراجع المساهمة في هذا المسار</span>
                                </h4>
                                <span className="text-[11px] font-bold text-[#1F1F1C] bg-[#F5F1E8] px-2.5 py-0.5 rounded-md border border-[#D8C7B2]">
                                  {contributingReferencesForStitchedPath.length}{' '}
                                  {contributingReferencesForStitchedPath.length === 1
                                    ? 'مرجع معتمد في الخياطة'
                                    : 'مراجع معتمدة في الخياطة'}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {contributingReferencesForStitchedPath.map(
                                  (refEv, rIdx) => {
                                    const lakeBadge = resolveResearcherDataLakeBadge(refEv);
                                    return (
                                      <span
                                        key={refEv.alpha_id || rIdx}
                                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-[11px] font-bold shadow-2xs"
                                      >
                                        <span>{formatAlphaReferenceBadge(refEv)}</span>
                                        <span
                                          className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${lakeBadge.colorClass}`}
                                        >
                                          {lakeBadge.tag}
                                        </span>
                                      </span>
                                    );
                                  }
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* =========================================================
                        STEP 4 INDEPENDENT COLLAPSIBLE CARD:
                        القسم الرابع — محاكي أسئلة التحقق للعميل وحسم التوافق السيبراني
                    ========================================================= */}
                    <div
                      data-testid="diagnostic-step4-disambiguation-simulator"
                      className={`rounded-3xl transition-all duration-300 overflow-hidden ${
                        bosletExpandedSections.step4
                          ? 'border border-[#D97757]/50 bg-[#F5F1E8] p-5 sm:p-6 shadow-xs space-y-5'
                          : 'border border-[#D8C7B2] bg-[#F5F1E8] hover:border-[#D97757]/60 px-5 py-4 shadow-2xs'
                      }`}
                    >
                      <div
                        onClick={() => toggleBosletSection('step4')}
                        className={`flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none ${
                          bosletExpandedSections.step4
                            ? 'border-b border-[#D8C7B2] pb-3.5'
                            : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-8 h-8 rounded-xl font-mono text-sm font-extrabold flex items-center justify-center shrink-0 transition-all ${
                              bosletExpandedSections.step4
                                ? 'bg-[#D97757] text-[#F5F1E8] shadow-2xs'
                                : 'bg-[#F5F1E8] text-[#D97757] border border-[#D97757]/50'
                            }`}
                          >
                            4
                          </span>
                          <div>
                            <h3 className="text-sm sm:text-base font-extrabold font-display text-[#1F1F1C]">
                              {isDirectDeepResearchP1
                                ? 'القسم الرابع: التوجيه المباشر لتذكرة تحقيق نسب مشترك'
                                : 'القسم الرابع: مصفوفة التوافق ومحاكي أسئلة التحقق للمشترك'}
                            </h3>
                            <p className="text-xs text-[#1F1F1C]/70 mt-0.5">
                              {isDirectDeepResearchP1
                                ? 'عدم وجود مصادر خام مطابقة — إحالة مباشرة إلى مسار تحقيق نسب مشترك'
                                : hasCompetingDisambiguationPaths
                                ? `عرض شامل لكافة العناقيد المتنافسة للباحث (${diagnosticClusters.length} مسارات)، مع تقليص سؤال المشترك إلى أقوى خيارين فقط + خيار «لا أعرف»`
                                : 'تطابق موحد في المصادر (عنقود واحد) — لا يُعرض سؤال تحقق للمشترك بل ينتقل مباشرة لبطاقة الجذر ($5)'}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                              isDirectDeepResearchP1
                                ? 'bg-[#F5F1E8] border-[#D97757]/50 text-[#D97757]'
                                : hasCompetingDisambiguationPaths
                                ? 'bg-[#F5F1E8] border-[#D97757]/50 text-[#D97757]'
                                : 'bg-[#F5F1E8] border-[#D8C7B2] text-[#1F1F1C]'
                            }`}
                          >
                            {isDirectDeepResearchP1
                              ? 'المخرج (ب) · تحقيق نسب مشترك'
                              : hasCompetingDisambiguationPaths
                              ? `يُعرض للعميل خياران فقط (أقوى مسارين من أصل ${diagnosticClusters.length} مسارات مرصودة للباحث)`
                              : 'SINGLE_MATCH · تطابق وحيد مباشر (بطاقة الجذر $5)'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleBosletSection('step4');
                            }}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              bosletExpandedSections.step4
                                ? 'bg-[#E8DED2] text-[#1F1F1C] border-[#D97757]/50'
                                : 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/40 hover:bg-[#E8DED2]/60'
                            }`}
                          >
                            <span>
                              {bosletExpandedSections.step4
                                ? 'طي القسم'
                                : 'فتح وإبراز القسم'}
                            </span>
                            {bosletExpandedSections.step4 ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {bosletExpandedSections.step4 && (
                        <>
                          {isDirectDeepResearchP1 ? (
                            <div
                              data-testid="direct-deep-research-p1-card"
                              className="p-5 rounded-2xl border border-[#D97757]/50 bg-[#F5F1E8] space-y-3 shadow-2xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="px-3 py-1 rounded-lg bg-[#D97757] text-[#F5F1E8] text-xs font-extrabold">
                                    المخرج (ب) · البحث المعمق
                                  </span>
                                  <span className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-[#D97757] text-xs font-extrabold">
                                    تذكرة تحقيق نسب مشترك نشطة
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newTkt = buildTicketFromLineageResult(
                                      directSearchResult,
                                      `فحص باحث (${directSearchResult.familyName})`
                                    );
                                    newTkt.firestoreDocId =
                                      normalizeResearchTicketDocId(newTkt.id);
                                    saveGeneratedResearchTicketToFirebase({
                                      ticketId: newTkt.id,
                                      adamNodeId: newTkt.adamNodeId,
                                      ticketCategory: 'P1_CUSTOMER_SEARCH',
                                      familyName: newTkt.familyName,
                                      subRootName: newTkt.subRootName,
                                      motherTribeName: newTkt.motherTribeName,
                                      originCountry:
                                        newTkt.inferredCountries?.[0] ||
                                        'الجزيرة العربية',
                                      originRegion: newTkt.locationLabel,
                                      clientName: newTkt.clientName,
                                      verifiedSources: [],
                                      corroboratingAlphaEvidence: [],
                                      precomputedDiagnostic:
                                        newTkt.precomputed_diagnostic,
                                    })
                                      .then((savedDoc) => {
                                        setTickets((prev) =>
                                          prev.map((item) =>
                                            item.id === newTkt.id
                                              ? {
                                                  ...item,
                                                  firestoreDocId: savedDoc.id,
                                                }
                                              : item
                                          )
                                        );
                                      })
                                      .catch(() => {});
                                    setTickets((prev) => [
                                      newTkt,
                                      ...prev.filter(
                                        (existing) => existing.id !== newTkt.id
                                      ),
                                    ]);
                                    setSelectedTicketId(newTkt.id);
                                    setActiveSubTab('ticket_inbox');
                                    onSelectPortalSection?.('research_studio');
                                  }}
                                  className="px-3.5 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8] text-xs font-extrabold cursor-pointer transition-colors"
                                >
                                  فتح كتذكرة تحقيق نسب مشترك
                                </button>
                              </div>
                              <div className="rounded-xl bg-[#F5F1E8] p-4 border border-[#D8C7B2] space-y-1.5">
                                <p className="text-sm font-extrabold font-display text-[#D97757]">
                                  لم يتم رصد مصادر خام مطابقة في قواعد البيانات الحالية، تم الإحالة للبحث المعمق
                                </p>
                                <p className="text-xs text-[#1F1F1C] leading-relaxed">
                                  نظراً لعدم وجود سجلات خام أو عناقيد مطابقة لاسم ({directSearchResult.familyName}) في قواعد البيانات الحالية، لا يُعرض للمشترك أي سؤال تحقق آلي ولا يُطالب بدفع $5، بل يتم توجيهه مباشرة إلى مسار <strong className="text-[#D97757]">«المخرج (ب) · تحقيق نسب مشترك»</strong> ليتولى فريق الباحثين التحقيق في المخطوطات والأوقاف.
                                </p>
                              </div>
                            </div>
                          ) : (
                            <>
                              {renderConsensusAndCompetingPathsMatrix(
                                directSearchResult.familyName,
                                rawEvidenceList,
                                'direct_search'
                              )}

                              {!hasCompetingDisambiguationPaths ? (
                                <div
                                  data-testid="sim-single-match-resolved"
                                  className="rounded-2xl border border-[#D8C7B2] bg-[#F5F1E8]/40 p-5 space-y-3 shadow-2xs"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="px-3 py-1 rounded-full bg-[#D97757] text-[#F5F1E8] text-xs font-extrabold">
                                      🎯 محاكاة حية لما يراه العميل في الواجهة الأمامية (SINGLE_MATCH)
                                    </span>
                                    <span className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-mono font-bold">
                                      requires_disambiguation = false
                                    </span>
                                  </div>
                                  <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-2">
                                    <p className="text-sm sm:text-base font-extrabold font-display text-[#1F1F1C]">
                                      ✅ المسار محسوم آلياً بتوافق المراجع — لا يُعرض سؤال تحقق للعميل بل ينتقل مباشرة لبطاقة الجذر (5$)
                                    </p>
                                    <p className="text-xs text-[#1F1F1C] leading-relaxed">
                                      بفضل توحيد الرسم الإملائي وتطابق الأجداد الوسيطين والنطاق الجغرافي ({primaryCluster?.geographicScope || directSearchResult.matched_location}) عبر ({primaryCluster?.sourcesCount || rawEvidenceList.length}) مراجع، تم دمج كافة السجلات في مسار توافق واحد (<strong className="text-[#D97757]">{directSearchResult.familyName} ⬅️ {directSearchResult.rootBranchName} ⬅️ {directSearchResult.rootTribeName}</strong>) وإسقاط سؤال التحقق الثنائي.
                                    </p>
                                  </div>
                                </div>
                              ) : (
                                /* Interactive Customer Verification Simulator when 2+ competing paths exist */
                                <div className="rounded-2xl border border-[#D97757]/50 bg-[#F5F1E8] p-5 space-y-4">
                                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8C7B2] pb-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="px-3 py-1 rounded-full bg-[#F5F1E8] border border-[#D97757]/50 text-[#D97757] text-xs font-extrabold">
                                        🎯 محاكاة حية لما يراه العميل في الواجهة الأمامية (أقوى مسارين فقط + خيار لا أعرف)
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setDiagnosticSimStage(1)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                                          diagnosticSimStage === 1
                                            ? 'bg-[#D97757] text-[#F5F1E8]'
                                            : 'bg-[#F5F1E8] text-[#D97757] border border-[#D8C7B2]'
                                        }`}
                                      >
                                        المرحلة 1: سؤال الأصل والقبيلة
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setDiagnosticSimStage(2)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                                          diagnosticSimStage === 2
                                            ? 'bg-[#D97757] text-[#F5F1E8]'
                                            : 'bg-[#F5F1E8] text-[#D97757] border border-[#D8C7B2]'
                                        }`}
                                      >
                                        المرحلة 2: سؤال الجغرافيا والمواضع
                                      </button>
                                    </div>
                                  </div>

                                  {diagnosticSimStage === 1 ? (
                                    <div className="space-y-3">
                                      <div className="text-sm font-extrabold font-display text-[#1F1F1C]">
                                        نص سؤال المرحلة 1 للعميل: «لتثبيت الجذر الصحيح لعائلة ({directSearchResult.familyName})، أيٌّ من هذين الأصلين يرتبط بأسرتكم؟»
                                      </div>
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {candidateDisambigOptions.slice(0, 2).map((opt, oIdx) => {
                                          const isSelected = diagnosticSimChoice === opt.id;
                                          const overrideObj =
                                            oIdx === 1
                                              ? directSearchResult.optionBResultOverride
                                              : oIdx === 2
                                              ? directSearchResult.optionCResultOverride
                                              : directSearchResult.optionAResultOverride;
                                          const matchedClusterForOpt =
                                            diagnosticClusters[oIdx] ||
                                            diagnosticClusters.find(
                                              (c) =>
                                                (opt.choice_id &&
                                                  c.records.some(
                                                    (r) =>
                                                      r.alpha_id &&
                                                      opt.choice_id?.includes(r.alpha_id)
                                                  )) ||
                                                stemTribeToken(c.originTribeLabel) ===
                                                  stemTribeToken(
                                                    opt.originTribeLabel || opt.title
                                                  )
                                            );

                                          const optSources: CorroboratingAlphaEvidence[] =
                                            opt.contributingSources &&
                                            opt.contributingSources.length > 0
                                              ? opt.contributingSources
                                              : matchedClusterForOpt?.records &&
                                                matchedClusterForOpt.records.length > 0
                                              ? matchedClusterForOpt.records
                                              : overrideObj
                                                  ?.corroborating_alpha_evidence_for_researcher &&
                                                overrideObj
                                                  .corroborating_alpha_evidence_for_researcher
                                                  .length > 0
                                              ? overrideObj.corroborating_alpha_evidence_for_researcher
                                              : rawEvidenceList.slice(oIdx, oIdx + 1);

                                          const fullStitchedChainForOpt =
                                            matchedClusterForOpt &&
                                            matchedClusterForOpt.fullChainNodes.length > 1
                                              ? matchedClusterForOpt.fullChainNodes.join(' ⬅️ ')
                                              : overrideObj?.full_stitched_lineage_for_researcher &&
                                                overrideObj.full_stitched_lineage_for_researcher
                                                  .length > 1
                                              ? overrideObj.full_stitched_lineage_for_researcher
                                                  .map((n) => n.name)
                                                  .join(' ⬅️ ')
                                              : `${directSearchResult.familyName} ⬅️ ${
                                                  opt.originTribeLabel || opt.title
                                                }`;

                                          return (
                                            <div
                                              key={opt.id}
                                              onClick={() => {
                                                setDiagnosticSimChoice(opt.id);
                                                if (overrideObj) {
                                                  setDirectSearchResult({
                                                    ...directSearchResult,
                                                    ...overrideObj,
                                                  });
                                                }
                                              }}
                                              className={`p-3.5 rounded-xl border-2 transition-all cursor-pointer space-y-2.5 ${
                                                isSelected
                                                  ? 'bg-[#F5F1E8] border-[#D97757] shadow-xs'
                                                  : 'bg-[#F5F1E8]/90 border-[#D8C7B2] hover:border-[#D97757]'
                                              }`}
                                            >
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs sm:text-sm font-extrabold font-display text-[#1F1F1C]">
                                                  🔘 الخيار #{oIdx + 1}: {opt.originTribeLabel || opt.title}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-full bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-[10px] font-bold">
                                                  {opt.badge}
                                                </span>
                                              </div>

                                              <div
                                                data-testid={`sim-stage1-option-sources-${oIdx}`}
                                                className="rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] p-2.5 space-y-1.5"
                                              >
                                                <div className="text-[11px] font-bold text-[#1F1F1C]/70 flex flex-wrap items-center gap-1.5">
                                                  <span>
                                                    توافق ({optSources.length}){' '}
                                                    {optSources.length === 1 ? 'مصدر:' : 'مصادر:'}
                                                  </span>
                                                  {optSources.map((srcEv, sIdx) => {
                                                    const parsedRef =
                                                      extractBookVolPageFromEvidence(srcEv);
                                                    return (
                                                      <React.Fragment key={srcEv.alpha_id || sIdx}>
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#D97757]/45 text-[#D97757] text-[11px] font-bold">
                                                          {`[${parsedRef.book} - ج: ${parsedRef.volume || '1'} - ص: ${parsedRef.page || '—'}]`}
                                                        </span>
                                                        {sIdx < optSources.length - 1 && (
                                                          <span className="text-[#D97757] font-bold">،</span>
                                                        )}
                                                      </React.Fragment>
                                                    );
                                                  })}
                                                </div>
                                              </div>

                                              <div className="text-[11px] text-[#1F1F1C] bg-[#F5F1E8] p-2.5 rounded-lg border border-[#D8C7B2] space-y-1">
                                                <div>
                                                  <strong className="text-[#D97757]">المسار الناتج:</strong>{' '}
                                                  {fullStitchedChainForOpt}
                                                </div>
                                                <div className="text-[#1F1F1C] font-bold">
                                                  <strong>الخطوة التالية للعميل (المخرج أ):</strong>{' '}
                                                  تُغلق نافذة التحقق وتظهر له بطاقة الجذر المقفلة (🔒 الجذر · افتح الآن $5)
                                                </div>
                                              </div>
                                            </div>
                                          );
                                        })}

                                        {/* Stage 1 "لا أعرف" Option */}
                                        <div
                                          onClick={() => {
                                            setDiagnosticSimChoice('not_sure_stage1');
                                            setDiagnosticSimStage(2);
                                          }}
                                          className="p-3.5 rounded-xl border-2 border-dashed border-[#D97757] bg-[#F5F1E8] hover:bg-[#E8DED2] transition-all cursor-pointer space-y-2"
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs sm:text-sm font-extrabold font-display text-[#D97757]">
                                              🔘 خيار: لا أعرف / لست متأكداً (الاحتكام للمواضع الجغرافية)
                                            </span>
                                            <span className="px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#D97757]/50 text-[10px] font-mono font-bold text-[#D97757]">
                                              NEED_LOCATION_STEP
                                            </span>
                                          </div>
                                          <div className="text-[11px] text-[#1F1F1C] bg-[#F5F1E8] p-2.5 rounded-lg border border-[#D8C7B2]">
                                            <strong className="text-[#1F1F1C]">الخطوة التالية للعميل:</strong> ينتقل العميل مجاناً وفوراً إلى <strong className="text-[#D97757]">المرحلة 2 (سؤال الجغرافيا والمواضع)</strong> دون مطالبته بدفع $5. (اضغط هنا لمعاينة المرحلة 2)
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="space-y-3">
                                      <div className="text-sm font-extrabold font-display text-[#1F1F1C]">
                                        نص سؤال المرحلة 2 للعميل: «لتحديد المسار النسبي آلياً، أيٌّ من هذه الحواضر أو المواضع يرتبط بأسرتكم؟»
                                      </div>
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {candidateDisambigOptions.slice(0, 2).map((opt, oIdx) => {
                                          const isSelected = diagnosticSimChoice === opt.id;
                                          const overrideObj =
                                            oIdx === 1
                                              ? directSearchResult.optionBResultOverride
                                              : oIdx === 2
                                              ? directSearchResult.optionCResultOverride
                                              : directSearchResult.optionAResultOverride;
                                          const matchedClusterForOpt =
                                            diagnosticClusters.find(
                                              (c) =>
                                                (opt.choice_id &&
                                                  c.records.some(
                                                    (r) =>
                                                      r.alpha_id &&
                                                      opt.choice_id?.includes(r.alpha_id)
                                                  )) ||
                                                stemTribeToken(c.originTribeLabel) ===
                                                  stemTribeToken(
                                                    opt.originTribeLabel || opt.title
                                                  )
                                            ) || diagnosticClusters[oIdx];
                                          const resultingTribe =
                                            matchedClusterForOpt?.originTribeLabel ||
                                            overrideObj?.rootTribeName ||
                                            opt.originTribeLabel ||
                                            opt.title;

                                          const optSources: CorroboratingAlphaEvidence[] =
                                            opt.contributingSources &&
                                            opt.contributingSources.length > 0
                                              ? opt.contributingSources
                                              : matchedClusterForOpt?.records &&
                                                matchedClusterForOpt.records.length > 0
                                              ? matchedClusterForOpt.records
                                              : overrideObj
                                                  ?.corroborating_alpha_evidence_for_researcher &&
                                                overrideObj
                                                  .corroborating_alpha_evidence_for_researcher
                                                  .length > 0
                                              ? overrideObj.corroborating_alpha_evidence_for_researcher
                                              : rawEvidenceList.slice(oIdx, oIdx + 1);

                                          const fullStitchedChainForOpt =
                                            matchedClusterForOpt &&
                                            matchedClusterForOpt.fullChainNodes.length > 1
                                              ? matchedClusterForOpt.fullChainNodes.join(' ⬅️ ')
                                              : overrideObj?.full_stitched_lineage_for_researcher &&
                                                overrideObj.full_stitched_lineage_for_researcher
                                                  .length > 1
                                              ? overrideObj.full_stitched_lineage_for_researcher
                                                  .map((n) => n.name)
                                                  .join(' ⬅️ ')
                                              : `${directSearchResult.familyName} ⬅️ ${resultingTribe}`;

                                          return (
                                            <div
                                              key={opt.id}
                                              onClick={() => {
                                                setDiagnosticSimChoice(opt.id);
                                                if (overrideObj) {
                                                  setDirectSearchResult({
                                                    ...directSearchResult,
                                                    ...overrideObj,
                                                  });
                                                }
                                              }}
                                              className={`p-3.5 rounded-xl border-2 transition-all cursor-pointer space-y-2.5 ${
                                                isSelected
                                                  ? 'bg-[#F5F1E8] border-[#D97757] shadow-xs'
                                                  : 'bg-[#F5F1E8]/90 border-[#D8C7B2] hover:border-[#D97757]'
                                              }`}
                                            >
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs sm:text-sm font-extrabold font-display text-[#1F1F1C]">
                                                  📍 الموضع الجغرافي #{oIdx + 1}: {opt.geographicScope}
                                                </span>
                                                <span className="px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-[10px] font-bold">
                                                  يحسم لصالح: {resultingTribe}
                                                </span>
                                              </div>

                                              <div
                                                data-testid={`sim-stage2-option-sources-${oIdx}`}
                                                className="rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] p-2.5 space-y-1.5"
                                              >
                                                <div className="text-[11px] font-bold text-[#1F1F1C]/70 flex flex-wrap items-center gap-1.5">
                                                  <span>
                                                    توافق ({optSources.length}){' '}
                                                    {optSources.length === 1 ? 'مصدر:' : 'مصادر:'}
                                                  </span>
                                                  {optSources.map((srcEv, sIdx) => {
                                                    const parsedRef =
                                                      extractBookVolPageFromEvidence(srcEv);
                                                    return (
                                                      <React.Fragment key={srcEv.alpha_id || sIdx}>
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#F5F1E8] border border-[#D97757]/45 text-[#D97757] text-[11px] font-bold">
                                                          {`[${parsedRef.book} - ج: ${parsedRef.volume || '1'} - ص: ${parsedRef.page || '—'}]`}
                                                        </span>
                                                        {sIdx < optSources.length - 1 && (
                                                          <span className="text-[#D97757] font-bold">،</span>
                                                        )}
                                                      </React.Fragment>
                                                    );
                                                  })}
                                                </div>
                                              </div>

                                              <div className="text-[11px] text-[#1F1F1C] bg-[#F5F1E8] p-2.5 rounded-lg border border-[#D8C7B2] space-y-1">
                                                <div>
                                                  <strong className="text-[#D97757]">المسار الناتج:</strong>{' '}
                                                  {fullStitchedChainForOpt}
                                                </div>
                                                <div className="text-[#1F1F1C] font-bold">
                                                  <strong>الخطوة التالية للعميل (المخرج أ):</strong>{' '}
                                                  تُغلق نافذة التحقق وتظهر له بطاقة الجذر المقفلة (🔒 الجذر · افتح الآن $5)
                                                </div>
                                              </div>
                                            </div>
                                          );
                                        })}

                                        {/* Stage 2 "لا أعرف / موضع آخر" Option -> Outcome B */}
                                        <div
                                          onClick={() =>
                                            setDiagnosticSimChoice('not_sure_escalate')
                                          }
                                          className={`p-3.5 rounded-xl border-2 border-dashed transition-all cursor-pointer space-y-2 ${
                                            diagnosticSimChoice === 'not_sure_escalate'
                                              ? 'border-[#D97757] bg-[#F5F1E8]'
                                              : 'border-[#D97757] bg-[#F5F1E8]/90 hover:bg-[#F5F1E8]'
                                          }`}
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs sm:text-sm font-extrabold font-display text-[#D97757]">
                                              🔘 خيار: لا أعرف / موضع آخر (فشل التحقق في المرحلتين)
                                            </span>
                                            <span className="px-2 py-0.5 rounded bg-[#D97757] text-[#F5F1E8] text-[10px] font-bold">
                                              المخرج (ب) · البحث المعمق
                                            </span>
                                          </div>
                                          <div className="text-[11px] text-[#1F1F1C] bg-[#F5F1E8] p-2.5 rounded-lg border border-[#D8C7B2] space-y-1">
                                            <div>
                                              <strong className="text-[#D97757]">الخطوة التالية للعميل (المخرج ب):</strong>{' '}
                                              يتم نقل العميل فوراً إلى شاشة <strong className="text-[#1F1F1C]">«البحث المعمق» (Deep Research)</strong> ليُطلب منه الاشتراك السنوي لفتح تذكرة بحث خاصة لدى الباحثين، دون مطالبته بدفع الـ $5 الخاصة بالجذر الآلي!
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </>
                          )}
                        </>
                      )}
                    </div>

                          {/* =========================================================
                              STEP 5 INDEPENDENT COLLAPSIBLE CARD:
                              القسم الخامس — المصادر الأخرى الخام (Read-Only Compact View)
                          ========================================================= */}
                          {renderCompactReadOnlyOtherSourcesSection(
                            directSearchResult.familyName,
                            rawEvidenceList
                          )}
                        </div>
                      )}
                    </div>

                    {/* =========================================================
                        VISUAL SEPARATOR BEFORE FINAL RESULT SHOWCASE CONTAINER
                    ========================================================= */}
                    <div className="relative py-2 flex items-center justify-center">
                      <div className="w-full border-t-2 border-dashed border-[#D97757]/60" />
                      <span className="absolute px-4 py-1 rounded-full bg-[#F5F1E8] border border-[#D97757] text-[#D97757] text-xs font-extrabold shadow-2xs">
                        👑 المخرج النهائي المعتمد للعميل
                      </span>
                    </div>

                    {/* =========================================================
                        CONTAINER 3: [👑 حزمة النتيجة النهائية — المخرج المعتمد وعمود النسب للعميل]
                        Final Result Showcase Container
                    ========================================================= */}
                    <div
                      data-testid="boslet-container3-final-result"
                      className={`rounded-3xl transition-all duration-300 overflow-hidden ${
                        bosletExpandedSections.spinePreview
                          ? 'border-2 border-[#D97757] bg-gradient-to-b from-[#F5F1E8] via-[#F5F1E8] to-[#F5F1E8] p-5 sm:p-6 shadow-md space-y-5'
                          : 'border-2 border-[#D97757]/70 bg-[#F5F1E8] hover:border-[#D97757] px-5 py-4 shadow-2xs'
                      }`}
                    >
                      <div
                        onClick={() => toggleBosletSection('spinePreview')}
                        className={`flex flex-wrap items-center justify-between gap-4 cursor-pointer select-none ${
                          bosletExpandedSections.spinePreview
                            ? 'border-b-2 border-[#D8C7B2] pb-4'
                            : ''
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#D97757] to-[#D97757] text-[#F5F1E8] flex items-center justify-center text-xl shrink-0 shadow-xs">
                            👑
                          </div>
                          <div>
                            <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C]">
                              النتيجة النهائية للفحص — معاينة بطاقة عمود النسب المعتمدة للعميل
                            </h3>
                            <p className="text-xs text-[#1F1F1C]/70 mt-0.5">
                              معاينة حية لبطاقة عمود نسب عائلة ({effectiveFinalResultForShowcase.familyName}) بكامل عقدها المتسلسلة، حالة الجذر المفتوح، المصادر المجمعة، والفروع الشقيقة
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleBosletSection('spinePreview');
                          }}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                            bosletExpandedSections.spinePreview
                              ? 'bg-[#E8DED2] text-[#1F1F1C] border-[#D97757]/50'
                              : 'bg-[#F5F1E8] text-[#D97757] border-[#D97757]/40 hover:bg-[#E8DED2]/60'
                          }`}
                        >
                          <span>
                            {bosletExpandedSections.spinePreview
                              ? 'طي الحزمة النهائية'
                              : 'فتح وإبراز الحزمة النهائية'}
                          </span>
                          {bosletExpandedSections.spinePreview ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      {bosletExpandedSections.spinePreview && (
                        <div className="pt-1">
                          <LineageSpineColumn
                            stateMode={DashboardStateMode.AnnualVip}
                            accountType={AccountLegalType.RecordKeeper}
                            result={effectiveFinalResultForShowcase}
                            bridgedAncestors={[]}
                            onAddBridgedAncestor={() => {}}
                            onUnlockRoot5Usd={() => {}}
                            onUpgradeAnnualVip={() => {}}
                            unlockedCapsules={(
                              effectiveFinalResultForShowcase.capsules || []
                            ).map((c) => c.id)}
                            onRequestUnlockCapsule={() => {}}
                            walletBalance={25}
                            isResearcherDirectPreview={true}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* ===================================================================
            OFFICIAL "مرصد البحوث" IDENTITY HEADER BANNER
            (Exact Same Dimensions, Layout & Unified Warm Heritage Colors as
             "بوصلة الجذور" and "شجرة آدم للأجداد")
        =================================================================== */}
        {/* ===================================================================
            COMPACT IDENTITY HEADER: "مرصد البحوث" (Direct Tickets Workspace — Zero Distracting Tabs)
        =================================================================== */}
        {activeSubTab === 'ticket_inbox' && (
          <JuthoriUnifiedPageHeader
            title="مرصد البحوث"
            icon={Microscope}
          />
        )}

        {/* ===================================================================
            RESEARCH TICKETS WORKSPACE (مرصد البحوث — غرفة عمليات الباحثين)
            Single-Row Grouped Icon-Only Dock with Instant Tooltips + Guided 4-Step Workbench
        =================================================================== */}
        {activeSubTab === 'ticket_inbox' && (
          <div className="space-y-3.5">
            {(() => {
              const p1Count = activeVisibleTickets.filter(
                (t) => resolveTicketPriorityTier(t) === 'P1_CLIENT_UNMATCHED'
              ).length;
              const p2ClientCount = activeVisibleTickets.filter(
                (t) => resolveTicketPriorityTier(t) === 'P2_CLIENT_ADAM_BRIDGE'
              ).length;
              const customerMsgCount = activeVisibleTickets.filter((t) =>
                hasCustomerCorrespondence(t)
              ).length;
              const assignedCount = activeVisibleTickets.filter(
                (t) => resolveTicketPriorityTier(t) === 'ASSIGNED_RESEARCH'
              ).length;
              const p3Count = activeVisibleTickets.filter(
                (t) =>
                  resolveTicketPriorityTier(t) ===
                  'P3_PROACTIVE_ALPHA_ENRICHMENT'
              ).length;

              const isDefaultAllFilter =
                inboxCategoryFilter === 'ALL_PRIORITY_SORTED';
              const isResearchManagerFiltered =
                executiveResearcherFilter !== 'ALL';
              const selectedResearchManagerObj = isResearchManagerFiltered
                ? activeResearchManagers.find(
                    (rm) => rm.id === executiveResearcherFilter
                  ) || null
                : null;

              const tooltipAlignClass = (align: 'center' | 'right' | 'left') =>
                align === 'right'
                  ? 'right-0'
                  : align === 'left'
                  ? 'left-0'
                  : 'left-1/2 -translate-x-1/2';

              const renderDockTooltip = (
                text: string,
                align: 'center' | 'right' | 'left' = 'center'
              ) => (
                <div
                  role="tooltip"
                  className={`pointer-events-none opacity-0 translate-y-1 group-hover/dock:opacity-100 group-hover/dock:translate-y-0 group-focus-within/dock:opacity-100 group-focus-within/dock:translate-y-0 transition-all duration-150 absolute bottom-full mb-2.5 ${tooltipAlignClass(
                    align
                  )} z-50 px-3 py-1.5 rounded-xl bg-[#2C221E] text-[#FAF6EE] text-[11px] font-display font-bold whitespace-nowrap shadow-[0_10px_28px_-8px_rgba(44,34,30,0.42)] border border-[#E2D5C3]/25`}
                >
                  {text}
                </div>
              );

              const activeTrackBtnClass =
                'bg-[#C26D4A] text-[#FAF6EE] border-[#A85A3A] ring-2 ring-[#C26D4A]/20 shadow-2xs';
              const inactiveTrackBtnClass =
                'bg-[#FCF9F4] text-[#2C221E]/80 hover:text-[#2C221E] hover:bg-[#EFE6D8] border-[#E2D5C3]';
              const activeBadgeClass = 'bg-white/20 text-[#FAF6EE]';
              const inactiveBadgeClass = 'bg-[#EFE6D8] text-[#2C221E]';

              return (
                <div
                  data-testid="researcher-grouped-icon-dock"
                  className="bg-[#FAF6EE] rounded-2xl border border-[#E2D5C3] px-3 py-2 shadow-2xs flex items-center justify-between gap-2 flex-nowrap overflow-visible"
                >
                  {/* RIGHT SIDE: GROUPS 1 + 2 + 3 (Strictly Single Horizontal Row) */}
                  <div className="flex items-center gap-1.5 flex-nowrap shrink-0 overflow-visible">
                    {/* GROUP 1: التحكم والعرض الشامل */}
                    <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
                      {/* 1. Sidebar Collapse / Expand */}
                      <div className="relative group/dock shrink-0">
                        <button
                          type="button"
                          data-testid="toggle-queue-sidebar-btn"
                          aria-label="طيّ أو إظهار قائمة التذاكر الجانبية"
                          onClick={() => {
                            if (
                              inboxCategoryFilter ===
                              'P4_LAKE4_MULTI_SOURCE_HARVEST'
                            ) {
                              setInboxCategoryFilter('ALL_PRIORITY_SORTED');
                              setIsQueueSidebarCollapsed(false);
                            } else {
                              setIsQueueSidebarCollapsed((prev) => !prev);
                            }
                          }}
                          className={`h-9 w-9 rounded-xl border inline-flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                            isQueueSidebarCollapsed &&
                            inboxCategoryFilter !==
                              'P4_LAKE4_MULTI_SOURCE_HARVEST'
                              ? 'bg-[#C26D4A] text-[#FAF6EE] border-[#A85A3A] shadow-2xs'
                              : inactiveTrackBtnClass
                          }`}
                        >
                          {isQueueSidebarCollapsed ? (
                            <PanelRightOpen className="w-4 h-4 shrink-0" />
                          ) : (
                            <PanelRightClose className="w-4 h-4 shrink-0" />
                          )}
                        </button>
                        {renderDockTooltip(
                          'طيّ / إظهار قائمة التذاكر الجانبية',
                          'right'
                        )}
                      </div>

                      {/* 2. All Active Research Tickets */}
                      <div className="relative group/dock shrink-0">
                        <button
                          type="button"
                          data-testid="queue-filter-all-priority"
                          aria-label="جميع التذاكر البحثية النشطة"
                          onClick={() =>
                            setInboxCategoryFilter('ALL_PRIORITY_SORTED')
                          }
                          className={`h-9 px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-xs transition-all cursor-pointer shrink-0 ${
                            isDefaultAllFilter
                              ? 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E] shadow-2xs'
                              : inactiveTrackBtnClass
                          }`}
                        >
                          <LayoutGrid className="w-4 h-4 shrink-0" />
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold tabular-nums leading-none ${
                              isDefaultAllFilter
                                ? 'bg-white/15 text-[#FAF6EE]'
                                : inactiveBadgeClass
                            }`}
                          >
                            {activeVisibleTickets.length}
                          </span>
                        </button>
                        {renderDockTooltip(
                          'جميع التذاكر البحثية النشطة',
                          'right'
                        )}
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className="w-px h-6 bg-[#E2D5C3] shrink-0 mx-0.5"
                    />

                    {/* GROUP 2: مسارات المشتركين */}
                    <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
                      {/* 3. تحقيق نسب مشترك */}
                      <div className="relative group/dock shrink-0">
                        <button
                          type="button"
                          data-testid="queue-filter-p1"
                          aria-label="تحقيق نسب مشترك (طلبات التوثيق التأسيسي)"
                          onClick={() => {
                            setInboxCategoryFilter('P1_CLIENT_UNMATCHED');
                            const firstMatch = tickets.find(
                              (t) =>
                                resolveTicketPriorityTier(t) ===
                                'P1_CLIENT_UNMATCHED'
                            );
                            if (firstMatch) setSelectedTicketId(firstMatch.id);
                          }}
                          className={`h-9 px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-xs transition-all cursor-pointer shrink-0 ${
                            inboxCategoryFilter === 'P1_CLIENT_UNMATCHED' ||
                            inboxCategoryFilter === 'DIRECT_CUSTOMER_TICKETS'
                              ? activeTrackBtnClass
                              : inactiveTrackBtnClass
                          }`}
                        >
                          <UserCheck className="w-4 h-4 shrink-0" />
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold tabular-nums leading-none ${
                              inboxCategoryFilter === 'P1_CLIENT_UNMATCHED' ||
                              inboxCategoryFilter === 'DIRECT_CUSTOMER_TICKETS'
                                ? activeBadgeClass
                                : inactiveBadgeClass
                            }`}
                          >
                            {p1Count}
                          </span>
                        </button>
                        {renderDockTooltip(
                          'تحقيق نسب مشترك (طلبات التوثيق التأسيسي)'
                        )}
                      </div>

                      {/* 4. مراجعة ربط نسبي مقترح من مشترك */}
                      <div className="relative group/dock shrink-0">
                        <button
                          type="button"
                          data-testid="queue-filter-p2"
                          aria-label="مراجعة ربط نسبي مقترح من مشترك"
                          onClick={() => {
                            setInboxCategoryFilter('P2_CLIENT_ADAM_BRIDGE');
                            const firstMatch = tickets.find(
                              (t) =>
                                resolveTicketPriorityTier(t) ===
                                'P2_CLIENT_ADAM_BRIDGE'
                            );
                            if (firstMatch) setSelectedTicketId(firstMatch.id);
                          }}
                          className={`h-9 px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-xs transition-all cursor-pointer shrink-0 ${
                            inboxCategoryFilter === 'P2_CLIENT_ADAM_BRIDGE'
                              ? activeTrackBtnClass
                              : inactiveTrackBtnClass
                          }`}
                        >
                          <GitPullRequest className="w-4 h-4 shrink-0" />
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold tabular-nums leading-none ${
                              inboxCategoryFilter === 'P2_CLIENT_ADAM_BRIDGE'
                                ? activeBadgeClass
                                : inactiveBadgeClass
                            }`}
                          >
                            {p2ClientCount}
                          </span>
                        </button>
                        {renderDockTooltip('مراجعة ربط نسبي مقترح من مشترك')}
                      </div>

                      {/* 5. ردود ومرفقات المشتركين الواردة */}
                      <div className="relative group/dock shrink-0">
                        <button
                          type="button"
                          data-testid="queue-filter-customer-messages"
                          aria-label="ردود ومرفقات المشتركين الواردة"
                          onClick={() => {
                            setInboxCategoryFilter('CUSTOMER_MESSAGES');
                            const firstMatch = tickets.find((t) =>
                              hasCustomerCorrespondence(t)
                            );
                            if (firstMatch) setSelectedTicketId(firstMatch.id);
                          }}
                          className={`h-9 px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-xs transition-all cursor-pointer shrink-0 ${
                            inboxCategoryFilter === 'CUSTOMER_MESSAGES'
                              ? activeTrackBtnClass
                              : inactiveTrackBtnClass
                          }`}
                        >
                          <MessageSquareMore className="w-4 h-4 shrink-0" />
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold tabular-nums leading-none ${
                              inboxCategoryFilter === 'CUSTOMER_MESSAGES'
                                ? activeBadgeClass
                                : inactiveBadgeClass
                            }`}
                          >
                            {customerMsgCount}
                          </span>
                        </button>
                        {renderDockTooltip('ردود ومرفقات المشتركين الواردة')}
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className="w-px h-6 bg-[#E2D5C3] shrink-0 mx-0.5"
                    />

                    {/* GROUP 3: مسارات الإثراء العلمي الداخلي لشجرة آدم */}
                    <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
                      {/* 6. تكليف بحثي مباشر من الإدارة وبوصلة الجذور */}
                      <div className="relative group/dock shrink-0">
                        <button
                          type="button"
                          data-testid="queue-filter-assigned"
                          aria-label="تكليف بحثي مباشر من الإدارة وبوصلة الجذور"
                          onClick={() => {
                            setInboxCategoryFilter('ASSIGNED_RESEARCH');
                            const firstMatch = tickets.find(
                              (t) =>
                                resolveTicketPriorityTier(t) ===
                                'ASSIGNED_RESEARCH'
                            );
                            if (firstMatch) setSelectedTicketId(firstMatch.id);
                          }}
                          className={`h-9 px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-xs transition-all cursor-pointer shrink-0 ${
                            inboxCategoryFilter === 'ASSIGNED_RESEARCH'
                              ? activeTrackBtnClass
                              : inactiveTrackBtnClass
                          }`}
                        >
                          <Compass className="w-4 h-4 shrink-0" />
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold tabular-nums leading-none ${
                              inboxCategoryFilter === 'ASSIGNED_RESEARCH'
                                ? activeBadgeClass
                                : inactiveBadgeClass
                            }`}
                          >
                            {assignedCount}
                          </span>
                        </button>
                        {renderDockTooltip(
                          'تكليف بحثي مباشر من الإدارة وبوصلة الجذور'
                        )}
                      </div>

                      {/* 7. مهام الإثراء الاستباقي ووصل الفروع */}
                      <div className="relative group/dock shrink-0">
                        <button
                          type="button"
                          data-testid="queue-filter-p3"
                          aria-label="مهام الإثراء الاستباقي ووصل الفروع"
                          onClick={() => {
                            setInboxCategoryFilter(
                              'P3_PROACTIVE_ALPHA_ENRICHMENT'
                            );
                            const firstMatch = tickets.find(
                              (t) =>
                                resolveTicketPriorityTier(t) ===
                                'P3_PROACTIVE_ALPHA_ENRICHMENT'
                            );
                            if (firstMatch) setSelectedTicketId(firstMatch.id);
                          }}
                          className={`h-9 px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-xs transition-all cursor-pointer shrink-0 ${
                            inboxCategoryFilter ===
                            'P3_PROACTIVE_ALPHA_ENRICHMENT'
                              ? activeTrackBtnClass
                              : inactiveTrackBtnClass
                          }`}
                        >
                          <Sparkles className="w-4 h-4 shrink-0" />
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold tabular-nums leading-none ${
                              inboxCategoryFilter ===
                              'P3_PROACTIVE_ALPHA_ENRICHMENT'
                                ? activeBadgeClass
                                : inactiveBadgeClass
                            }`}
                          >
                            {p3Count}
                          </span>
                        </button>
                        {renderDockTooltip('مهام الإثراء الاستباقي ووصل الفروع')}
                      </div>

                      {/* 8. تذاكر منجم التفريغ الآلي */}
                      <div className="relative group/dock shrink-0">
                        <button
                          type="button"
                          data-testid="queue-filter-p4-lake4"
                          aria-label="تذاكر منجم التفريغ الآلي"
                          onClick={() =>
                            setInboxCategoryFilter(
                              'P4_LAKE4_MULTI_SOURCE_HARVEST'
                            )
                          }
                          className={`h-9 px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-xs transition-all cursor-pointer shrink-0 ${
                            inboxCategoryFilter ===
                            'P4_LAKE4_MULTI_SOURCE_HARVEST'
                              ? activeTrackBtnClass
                              : inactiveTrackBtnClass
                          }`}
                        >
                          <Pickaxe className="w-4 h-4 shrink-0" />
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold tabular-nums leading-none ${
                              inboxCategoryFilter ===
                              'P4_LAKE4_MULTI_SOURCE_HARVEST'
                                ? activeBadgeClass
                                : inactiveBadgeClass
                            }`}
                          >
                            {lake4ProactiveReadyCount}
                          </span>
                        </button>
                        {renderDockTooltip('تذاكر منجم التفريغ الآلي')}
                      </div>
                    </div>
                  </div>

                  {/* LEFT SIDE: COMPACT RESEARCH MANAGER POPOVER + EXECUTIVE ACTIONS */}
                  <div className="flex items-center gap-1.5 flex-nowrap shrink-0 overflow-visible mr-auto">
                    {/* Compact Icon-Only Research Manager Filter with Click Popover (GM & Maestro ONLY) */}
                    {isExecutiveUser && activeResearchManagers.length > 0 && (
                      <div
                        ref={researchManagerFilterRef}
                        className="relative group/dock shrink-0"
                      >
                        <button
                          type="button"
                          data-testid="executive-research-manager-filter-btn"
                          aria-label="تصفية حسب مدير البحوث"
                          aria-expanded={isResearchManagerFilterOpen}
                          onClick={() =>
                            setIsResearchManagerFilterOpen((prev) => !prev)
                          }
                          className={`relative h-9 w-9 rounded-xl border inline-flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                            isResearchManagerFilterOpen ||
                            isResearchManagerFiltered
                              ? 'bg-[#2C221E] text-[#FAF6EE] border-[#2C221E] shadow-2xs'
                              : inactiveTrackBtnClass
                          }`}
                        >
                          <UserCog className="w-4 h-4 shrink-0" />
                          {isResearchManagerFiltered && (
                            <span
                              aria-hidden="true"
                              className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#C26D4A] ring-2 ring-[#FAF6EE]"
                            />
                          )}
                        </button>
                        {!isResearchManagerFilterOpen &&
                          renderDockTooltip(
                            selectedResearchManagerObj
                              ? `مدير البحوث: ${selectedResearchManagerObj.name}`
                              : 'تصفية حسب مدير البحوث',
                            'left'
                          )}
                        {isResearchManagerFilterOpen && (
                          <div
                            role="menu"
                            data-testid="executive-research-manager-popover"
                            className="absolute left-0 top-full mt-2 z-50 w-56 rounded-2xl bg-[#FCF9F4] border border-[#E2D5C3] shadow-[0_14px_34px_-10px_rgba(44,34,30,0.28)] p-1.5 text-right"
                          >
                            <div className="px-2.5 py-1.5 border-b border-[#E2D5C3]/70 mb-1">
                              <span className="text-[11px] font-display font-extrabold text-[#2C221E]/75">
                                تصفية حسب مدير البحوث
                              </span>
                            </div>
                            <button
                              type="button"
                              role="menuitemradio"
                              aria-checked={executiveResearcherFilter === 'ALL'}
                              onClick={() => {
                                setExecutiveResearcherFilter('ALL');
                                setIsResearchManagerFilterOpen(false);
                              }}
                              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-display font-bold transition-colors cursor-pointer ${
                                executiveResearcherFilter === 'ALL'
                                  ? 'bg-[#C26D4A] text-[#FAF6EE]'
                                  : 'text-[#2C221E] hover:bg-[#EFE6D8]'
                              }`}
                            >
                              <span>الكل</span>
                              {executiveResearcherFilter === 'ALL' && (
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              )}
                            </button>
                            {activeResearchManagers.map((rm) => {
                              const isSelected =
                                executiveResearcherFilter === rm.id;
                              return (
                                <button
                                  key={rm.id}
                                  type="button"
                                  role="menuitemradio"
                                  aria-checked={isSelected}
                                  onClick={() => {
                                    setExecutiveResearcherFilter(rm.id);
                                    setIsResearchManagerFilterOpen(false);
                                  }}
                                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-display font-bold transition-colors cursor-pointer mt-0.5 ${
                                    isSelected
                                      ? 'bg-[#C26D4A] text-[#FAF6EE]'
                                      : 'text-[#2C221E] hover:bg-[#EFE6D8]'
                                  }`}
                                >
                                  <span className="truncate">{rm.name}</span>
                                  {isSelected && (
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* GROUP 4: إجراءات التوليد والتصديق — Strictly Executive (GM & Maestro ONLY) */}
                    {isExecutiveUser && (
                      <>
                        <span
                          aria-hidden="true"
                          className="w-px h-6 bg-[#E2D5C3] shrink-0 mx-0.5"
                        />
                        <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
                          {/* 9. Generate Proactive Batch (Wand2) — Strictly GM & Maestro */}
                          <div className="relative group/dock shrink-0">
                            <button
                              type="button"
                              disabled={isGeneratingP3Batch}
                              onClick={() => handleAutoRefillNextP3Tickets(3)}
                              data-testid="auto-generate-p3-batch-btn"
                              aria-label="توليد دفعة مهام إثراء استباقي جديدة"
                              className="h-9 w-9 rounded-xl bg-[#FCF9F4] hover:bg-[#EFE6D8] hover:border-[#C26D4A]/50 text-[#2C221E] hover:text-[#C26D4A] border border-[#E2D5C3] inline-flex items-center justify-center cursor-pointer transition-all disabled:opacity-55 shrink-0"
                            >
                              {isGeneratingP3Batch ? (
                                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                              ) : (
                                <Wand2 className="w-4 h-4 shrink-0" />
                              )}
                            </button>
                            {renderDockTooltip(
                              isGeneratingP3Batch
                                ? 'جارٍ توليد دفعة مهام إثراء استباقي...'
                                : 'توليد دفعة مهام إثراء استباقي جديدة',
                              'left'
                            )}
                          </div>

                          {/* 10. Sovereign Approval Queue (Crown) — Strictly GM & Maestro */}
                          {canOpenSovereignRoom && onOpenSovereignApproval && (
                            <div className="relative group/dock shrink-0">
                              <button
                                type="button"
                                onClick={onOpenSovereignApproval}
                                data-testid="dock-sovereign-approval-btn"
                                aria-label="طابور التصديق السيادي لإثراء شجرة آدم"
                                className="h-9 w-9 rounded-xl bg-[#FCF9F4] hover:bg-[#C26D4A] border border-[#C26D4A]/40 text-[#C26D4A] hover:text-[#FAF6EE] inline-flex items-center justify-center cursor-pointer transition-all shadow-2xs shrink-0"
                              >
                                <Crown className="w-4 h-4 shrink-0" />
                              </button>
                              {renderDockTooltip(
                                'طابور التصديق السيادي لإثراء شجرة آدم',
                                'left'
                              )}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* ===================================================================
                TRACK 5 (🟢 P4): INTEGRATED DATA LAKE 4 AUTOMATED HARVEST MINE
            =================================================================== */}
            {inboxCategoryFilter === 'P4_LAKE4_MULTI_SOURCE_HARVEST' ? (
              <DataLake4MineWorkspace
                activeStaffName={activeStaffMember?.name || 'باحث جذوري'}
                activeStaffRole={activeStaffMember?.role || 'باحث مختص'}
                activeStaffId={activeStaffMember?.id}
                staffList={staffList}
                compactMode
                onToast={showToast}
                onOpenSovereignApproval={
                  isExecutiveUser ? onOpenSovereignApproval : undefined
                }
              />
            ) : (
            /* ===================================================================
                MAIN GRID: STICKY COLLAPSIBLE QUEUE (RIGHT) + TICKET WORKBENCH (LEFT)
            =================================================================== */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* RIGHT COLUMN (4 COLS WHEN EXPANDED): STICKY TICKET QUEUE SIDEBAR */}
              {!isQueueSidebarCollapsed && (
                <div
                  data-testid="sticky-ticket-queue-sidebar"
                  className="lg:col-span-4 bg-[#F5F1E8] rounded-2xl border border-[#D8C7B2] shadow-2xs overflow-hidden max-h-[48vh] lg:sticky lg:top-4 lg:max-h-[calc(100vh-32px)] flex flex-col"
                >
                  <div className="p-3.5 bg-[#F5F1E8] text-[#1F1F1C] border-b border-[#D8C7B2] flex items-center justify-between gap-2 shrink-0">
                    <h3 className="text-xs sm:text-sm font-extrabold font-display text-[#1F1F1C]">
                      تذاكر البحوث النشطة ({filteredInboxTickets.length})
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => loadRealTicketsFromDatabase(true)}
                        disabled={isRefreshingTickets}
                        title="تحديث التذاكر ومراسلات العملاء من السحابة"
                        className="px-2 py-1 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#D97757] border border-[#D8C7B2] text-[11px] font-extrabold transition-all cursor-pointer inline-flex items-center gap-1 disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${
                            isRefreshingTickets ? 'animate-spin' : ''
                          }`}
                        />
                        <span>تحديث</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsQueueSidebarCollapsed(true)}
                        className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#D97757] border border-[#D8C7B2] text-[11px] font-extrabold transition-all cursor-pointer"
                      >
                        طيّ ◀
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-[#D8C7B2]/60 overflow-y-auto flex-1">
                    {filteredInboxTickets.length === 0 ? (
                      <div className="p-8 text-center text-xs text-[#1F1F1C]/70">
                        لا توجد تذاكر بحثية حالياً ضمن هذا التصنيف.
                      </div>
                    ) : (
                      filteredInboxTickets.map((tkt, tktIdx) => {
                        const isSelected = selectedTicket?.id === tkt.id;
                        const tier = resolveTicketPriorityTier(tkt);
                        const trackMeta = OBSERVATORY_TRACK_META[tier];
                        const dotColorClass = trackMeta.dotClass;
                        const dotTitle = trackMeta.fullLabel;

                        const msgCount = tkt.messages?.length || 0;
                        const attCount = tkt.attachments?.length || 0;
                        const customerReplied = hasPendingCustomerReply(tkt);
                        const isCustomerTicket =
                          Boolean(tkt.userId) &&
                          tkt.userId !== 'system_proactive_miner';

                        return (
                          <button
                            key={`${tkt.id}-${tkt.firestoreDocId || tktIdx}`}
                            type="button"
                            onClick={() => {
                              setSelectedTicketId(tkt.id);
                              setInlineChainInspection(null);
                            }}
                            className={`w-full text-right p-3.5 transition-all cursor-pointer block ${
                              isSelected
                                ? 'bg-[#EFE7DA]'
                                : 'hover:bg-[#F5F1E8]/70'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="flex items-start gap-2.5 min-w-0">
                                <span
                                  className={`w-2.5 h-2.5 rounded-full shrink-0 mt-1.5 ${dotColorClass}`}
                                  title={dotTitle}
                                />
                                <div className="space-y-1.5 min-w-0">
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-display font-extrabold border ${trackMeta.badgeClass}`}
                                  >
                                    {trackMeta.fullLabel}
                                  </span>
                                  <h4 className="text-xs font-bold text-[#1F1F1C] leading-relaxed">
                                    {formatCleanTicketTitle(tkt.title)}
                                  </h4>
                                  <div className="flex flex-wrap items-center gap-1">
                                    {(() => {
                                      const planBadge =
                                        resolveCustomerPlanBadgeForTicket(tkt);
                                      if (!planBadge) return null;
                                      return (
                                        <span
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                                            planBadge.isPremium
                                              ? 'bg-[#FAF3EC] border-[#D97757] text-[#D97757]'
                                              : 'bg-[#FAF7F2] border-[#D8C7B2] text-[#1F1F1C]/80'
                                          }`}
                                        >
                                          <span>
                                            {planBadge.isPremium ? '✦ ' : ''}
                                            {planBadge.label}
                                          </span>
                                        </span>
                                      );
                                    })()}
                                    {(() => {
                                      const jMeta =
                                        resolveTicketEffectiveJurisdiction(tkt);
                                      const wfBadge =
                                        TICKET_WORKFLOW_BADGE_META[
                                          jMeta.workflowState
                                        ];
                                      return (
                                        <>
                                          {jMeta.assignedName && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-[10px] font-extrabold">
                                              <span>
                                                👤 يعمل عليها: {jMeta.assignedName}
                                              </span>
                                            </span>
                                          )}
                                          <span
                                            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${wfBadge.badgeClass}`}
                                          >
                                            {wfBadge.labelAr}
                                          </span>
                                        </>
                                      );
                                    })()}
                                    {tkt.priorityTag === 'PRIORITY_REGISTRAR' && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] text-[10px] font-extrabold">
                                        <span>أولوية أمين السجل</span>
                                      </span>
                                    )}
                                    {customerReplied && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-[10px] font-extrabold">
                                        <span>رد جديد من المشترك ({msgCount})</span>
                                      </span>
                                    )}
                                    {!customerReplied && msgCount > 0 && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5F1E8] border border-[#D97757]/45 text-[#D97757] text-[10px] font-bold">
                                        <span>{msgCount} مراسلات</span>
                                      </span>
                                    )}
                                    {tkt.lifecycleStage === 'NEEDS_INFO' && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-[10px] font-bold">
                                        <span>بانتظار رد المشترك</span>
                                      </span>
                                    )}
                                    {attCount > 0 && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-[10px] font-bold">
                                        <span>📎 {attCount} مرفقات</span>
                                      </span>
                                    )}
                                    {isCustomerTicket && tkt.clientName && (
                                      <span className="text-[10px] text-[#1F1F1C]/70 font-semibold">
                                        المشترك: {tkt.clientName}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <span className="shrink-0 text-[11px] font-bold text-[#D97757] bg-[#F5F1E8] border border-[#D8C7B2] px-2 py-0.5 rounded-md">
                                {tkt.corroboratingEvidence?.length ||
                                  tkt.copilotSources.length}{' '}
                                مصادر
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* LEFT COLUMN (8 COLS OR 12 COLS FULL-WIDTH WHEN SIDEBAR COLLAPSED): ACTIVE TICKET OPERATIONS ROOM */}
              <div
                className={`${
                  isQueueSidebarCollapsed ? 'lg:col-span-12' : 'lg:col-span-8'
                } space-y-5 transition-all`}
              >
                {selectedTicket ? (
                  <div className="bg-[#F5F1E8] rounded-2xl border border-[#D8C7B2] shadow-2xs">
                    {/* CLEAN 3-LINE TICKET HEADER + INLINE LIFECYCLE STAGES + COMMS DRAWER BUTTON */}
                    <div className="bg-[#FAF7F2] text-[#1F1F1C] border-b border-[#D8C7B2] rounded-t-2xl p-4 space-y-2.5">
                      {/* Row 1: Track / Plan / Location badges + Quick Assignment + Comms Drawer Trigger */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isQueueSidebarCollapsed && (
                            <button
                              type="button"
                              onClick={() => setIsQueueSidebarCollapsed(false)}
                              className="px-2.5 py-1 rounded-lg bg-[#D97757] text-[#F5F1E8] text-[11px] font-extrabold cursor-pointer flex items-center gap-1"
                            >
                              <span>إظهار تذاكر البحوث</span>
                            </button>
                          )}
                          {(() => {
                            const activeTrackMeta =
                              OBSERVATORY_TRACK_META[
                                resolveTicketPriorityTier(selectedTicket)
                              ];
                            return (
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-display font-extrabold border ${activeTrackMeta.badgeClass}`}
                              >
                                {activeTrackMeta.fullLabel}
                              </span>
                            );
                          })()}
                          {(() => {
                            const headerPlan =
                              resolveCustomerPlanBadgeForTicket(selectedTicket);
                            if (!headerPlan) return null;
                            return (
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${
                                  headerPlan.isPremium
                                    ? 'bg-[#FAF3EC] border-[#D97757] text-[#D97757]'
                                    : 'bg-[#F5F1E8] border-[#D8C7B2] text-[#1F1F1C]'
                                }`}
                              >
                                {headerPlan.isPremium ? '✦ ' : ''}
                                {headerPlan.label}
                              </span>
                            );
                          })()}
                          <span className="px-2 py-0.5 rounded-md bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-[11px] font-bold">
                            📍{' '}
                            {selectedTicket.searchLocation ||
                              selectedTicket.locationLabel}
                          </span>
                          {(() => {
                            const jMeta =
                              resolveTicketEffectiveJurisdiction(selectedTicket);
                            const wfBadge =
                              TICKET_WORKFLOW_BADGE_META[jMeta.workflowState];
                            return (
                              <>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] text-[11px] font-extrabold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#D97757] shrink-0" />
                                  <span>👤 يعمل عليها: {jMeta.assignedName}</span>
                                </span>
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10.5px] font-extrabold ${wfBadge.badgeClass}`}
                                >
                                  {wfBadge.labelAr}
                                </span>
                              </>
                            );
                          })()}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {/* Executive Quick Researcher Reassignment Picker with Out-of-Scope Warning */}
                          {isExecutiveUser &&
                            activeResearchManagers.length > 0 &&
                            (() => {
                              const jMeta =
                                resolveTicketEffectiveJurisdiction(
                                  selectedTicket
                                );
                              return (
                                <div className="w-full sm:w-auto sm:min-w-[290px]">
                                  <ResearcherAssignmentPicker
                                    compact
                                    staffList={activeResearchManagers}
                                    selectedResearcherId={jMeta.assignedId}
                                    geoCountry={jMeta.geoHint}
                                    mmCode={jMeta.mmHint}
                                    contextText={`${selectedTicket.familyName} ${
                                      selectedTicket.motherTribeName || ''
                                    }`}
                                    disabled={
                                      assigningTicketId === selectedTicket.id
                                    }
                                    onSelectResearcher={(member, meta) => {
                                      void handleQuickAssignTicketToResearcher(
                                        selectedTicket,
                                        member.id,
                                        meta.overrideConfirmed
                                      );
                                    }}
                                  />
                                </div>
                              );
                            })()}

                          {/* Client Comms & Dossier Slide-Over Drawer Trigger Button */}
                          {(() => {
                            const canOpenCommsDrawer =
                              (Boolean(selectedTicket.firestoreDocId) &&
                                selectedTicket.userId !==
                                  'system_proactive_miner' &&
                                (resolveTicketPriorityTier(selectedTicket) !==
                                  'P3_PROACTIVE_ALPHA_ENRICHMENT' ||
                                  hasCustomerCorrespondence(selectedTicket))) ||
                              Boolean(selectedTicket.silentInternalDossier) ||
                              (selectedTicket.messages?.length || 0) > 0 ||
                              (selectedTicket.attachments?.length || 0) > 0;
                            if (!canOpenCommsDrawer) return null;
                            const msgCount =
                              selectedTicket.messages?.length || 0;
                            const attCount =
                              selectedTicket.attachments?.length || 0;
                            const hasNewCustomerMsg =
                              hasPendingCustomerReply(selectedTicket);
                            return (
                              <button
                                type="button"
                                data-testid="open-client-comms-drawer-btn"
                                onClick={() => setIsClientCommsDrawerOpen(true)}
                                className={`relative px-3 py-1.5 rounded-xl text-[11px] font-display font-extrabold border transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                                  hasNewCustomerMsg
                                    ? 'bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2] border-[#D97757] shadow-2xs'
                                    : 'bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#1F1F1C] border-[#D97757]/60'
                                }`}
                              >
                                {hasNewCustomerMsg && (
                                  <span className="w-2 h-2 rounded-full bg-[#FAF7F2] animate-pulse shrink-0" />
                                )}
                                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  مراسلة المشترك والمرفقات ({msgCount})
                                </span>
                                {attCount > 0 && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                                      hasNewCustomerMsg
                                        ? 'bg-black/15 text-[#FAF7F2]'
                                        : 'bg-[#E8DED2] text-[#D97757]'
                                    }`}
                                  >
                                    📎 {attCount}
                                  </span>
                                )}
                              </button>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Row 2: Clean Title + Subscriber Context + Inline Lifecycle Stage Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
                          <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C]">
                            {formatCleanTicketTitle(selectedTicket.title)}
                          </h3>
                          {Boolean(selectedTicket.userId) &&
                            selectedTicket.userId !== 'system_proactive_miner' &&
                            selectedTicket.clientName && (
                              <span className="text-xs font-semibold text-[#1F1F1C]/65">
                                المشترك:{' '}
                                <strong className="text-[#1F1F1C]">
                                  {selectedTicket.clientName}
                                </strong>
                              </span>
                            )}
                        </div>

                        {Boolean(selectedTicket.firestoreDocId) &&
                          selectedTicket.userId !== 'system_proactive_miner' && (
                            <div className="flex flex-wrap items-center gap-1">
                              {TICKET_LIFECYCLE_STAGES.map((stItem) => {
                                const currentStage =
                                  selectedTicket.lifecycleStage || 'OPEN';
                                const isCurrent = currentStage === stItem.stage;
                                return (
                                  <button
                                    key={stItem.stage}
                                    type="button"
                                    disabled={
                                      updatingStageTicketId === selectedTicket.id
                                    }
                                    onClick={() =>
                                      handleQuickUpdateTicketLifecycleStage(
                                        selectedTicket,
                                        stItem.stage
                                      )
                                    }
                                    title={stItem.detailAr}
                                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border transition-all cursor-pointer disabled:opacity-50 ${
                                      isCurrent
                                        ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757] shadow-2xs'
                                        : 'bg-[#F5F1E8] hover:bg-[#E8DED2] text-[#1F1F1C]/75 border-[#D8C7B2]'
                                    }`}
                                  >
                                    {stItem.shortAr}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                      </div>

                      {/* Row 3: Compact Lineage Summary (First 3 ← +N middle ← Last 2) */}
                      {selectedTicket.fullStitchedLineage &&
                        selectedTicket.fullStitchedLineage.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 text-xs pt-0.5">
                            <span className="font-bold text-[#1F1F1C]/65 text-[11px]">
                              ملخص السلسلة:
                            </span>
                            {(() => {
                              const firstStation =
                                selectedTicket.fullStitchedLineage[0];
                              const isFirstStationSameAsFamily =
                                firstStation &&
                                normalizeArabic(firstStation.name) ===
                                  normalizeArabic(selectedTicket.familyName);
                              const stationsToRender = isFirstStationSameAsFamily
                                ? selectedTicket.fullStitchedLineage
                                : [
                                    {
                                      id: 'family-root-fe0',
                                      name: selectedTicket.familyName,
                                      code: 'FE0',
                                    },
                                    ...selectedTicket.fullStitchedLineage,
                                  ];
                              const isExpanded = Boolean(
                                isHeaderLineageExpandedByTicket[selectedTicket.id]
                              );
                              const shouldTruncate =
                                stationsToRender.length > 5 && !isExpanded;

                              const renderStationChip = (
                                st: { id?: string; name: string; code?: string },
                                isRoot: boolean,
                                keyVal: string | number
                              ) => (
                                <span
                                  key={keyVal}
                                  className={
                                    isRoot
                                      ? 'px-2 py-0.5 rounded-md bg-[#F5F1E8] border border-[#D97757] text-[#D97757] font-extrabold text-[11.5px]'
                                      : 'px-2 py-0.5 rounded-md bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C] font-bold text-[11.5px]'
                                  }
                                >
                                  {st.name}{' '}
                                  <span className="text-[10px] text-[#1F1F1C]/60">
                                    ({formatArcCodeWithArabicLabel(st.code)})
                                  </span>
                                </span>
                              );

                              if (shouldTruncate) {
                                const headStations = stationsToRender.slice(0, 3);
                                const tailStations = stationsToRender.slice(-2);
                                const hiddenCount = stationsToRender.length - 5;
                                return (
                                  <>
                                    {headStations.map((st, idx) => (
                                      <React.Fragment
                                        key={st.id || `head-${idx}`}
                                      >
                                        {idx > 0 && (
                                          <span className="text-[#D97757] font-bold">
                                            ←
                                          </span>
                                        )}
                                        {renderStationChip(
                                          st,
                                          idx === 0,
                                          st.id || `head-chip-${idx}`
                                        )}
                                      </React.Fragment>
                                    ))}
                                    <span className="text-[#D97757] font-bold">
                                      ←
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setIsHeaderLineageExpandedByTicket(
                                          (prev) => ({
                                            ...prev,
                                            [selectedTicket.id]: true,
                                          })
                                        )
                                      }
                                      className="px-2.5 py-0.5 rounded-md bg-[#EFE7DA] hover:bg-[#E8DED2] border border-[#D97757]/50 text-[#D97757] text-[11px] font-extrabold cursor-pointer transition-colors"
                                    >
                                      +{hiddenCount} محطة وسطى
                                    </button>
                                    {tailStations.map((st, idx) => (
                                      <React.Fragment
                                        key={st.id || `tail-${idx}`}
                                      >
                                        <span className="text-[#D97757] font-bold">
                                          ←
                                        </span>
                                        {renderStationChip(
                                          st,
                                          false,
                                          st.id || `tail-chip-${idx}`
                                        )}
                                      </React.Fragment>
                                    ))}
                                  </>
                                );
                              }

                              return (
                                <>
                                  {stationsToRender.map((st, idx) => (
                                    <React.Fragment key={st.id || idx}>
                                      {idx > 0 && (
                                        <span className="text-[#D97757] font-bold">
                                          ←
                                        </span>
                                      )}
                                      {renderStationChip(
                                        st,
                                        idx === 0,
                                        st.id || `full-chip-${idx}`
                                      )}
                                    </React.Fragment>
                                  ))}
                                  {stationsToRender.length > 5 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setIsHeaderLineageExpandedByTicket(
                                          (prev) => ({
                                            ...prev,
                                            [selectedTicket.id]: false,
                                          })
                                        )
                                      }
                                      className="px-2 py-0.5 rounded-md bg-[#E8DED2] hover:bg-[#D8C7B2] text-[#1F1F1C] text-[10.5px] font-bold cursor-pointer"
                                    >
                                      طيّ السلسلة
                                    </button>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        )}
                    </div>

                    <div className="p-4 sm:p-5 space-y-4">
                      {sovereignCompletionBanner && (
                        <SovereignCompletionCard
                          familyName={sovereignCompletionBanner.familyName}
                          addedLinksCount={
                            sovereignCompletionBanner.addedLinksCount
                          }
                          canOpenSovereignRoom={canOpenSovereignRoom}
                          onNextTicket={() => {
                            const nextId =
                              sovereignCompletionBanner.nextTicketId ||
                              filteredInboxTickets.find(
                                (t) =>
                                  t.id !== selectedTicket.id &&
                                  t.status !== 'CLOSED_AND_ENRICHED' &&
                                  t.status !== 'merged_closed'
                              )?.id;
                            setSovereignCompletionBanner(null);
                            if (nextId) {
                              setSelectedTicketId(nextId);
                            }
                          }}
                          onOpenSovereignApproval={() => {
                            setSovereignCompletionBanner(null);
                            onOpenSovereignApproval?.();
                          }}
                          onDismiss={() => setSovereignCompletionBanner(null)}
                        />
                      )}

                      {/* Build Deep Compass + Multi-Track Comparison node to inject into Step 1 Collapsed Accordion */}
                      {(() => {
                        const tracks = selectedTicket.candidateTracks || [];
                        const activeTrackId =
                          selectedCandidateTrackIdByTicket[selectedTicket.id] ||
                          null;
                        const activeTrack =
                          tracks.find((tr) => tr.track_id === activeTrackId) ||
                          null;
                        const hasMultiTracks = tracks.length > 1;
                        const originalSearchLoc =
                          selectedTicket.searchLocation ||
                          selectedTicket.locationLabel ||
                          '';

                        const compassTribeHint = activeTrack
                          ? activeTrack.mother_tribe || ''
                          : hasMultiTracks
                          ? ''
                          : selectedTicket.motherTribeName || '';

                        const compassAncestorsHints = activeTrack
                          ? activeTrack.lineage_chain
                          : hasMultiTracks
                          ? []
                          : [
                              selectedTicket.subRootName || '',
                              selectedTicket.motherTribeName || '',
                              ...(selectedTicket.fullStitchedLineage || []).map(
                                (st) => st.name
                              ),
                              ...(selectedTicket.fullAdamSpineStations || []),
                            ];

                        const step1DeepCompassSlot = (
                          <div className="space-y-4">
                            {tracks.length > 0 && (
                              <section
                                data-testid="candidate-tracks-comparison-matrix"
                                className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-4 space-y-3"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2.5">
                                  <div className="space-y-1">
                                    <h4 className="text-sm font-display font-extrabold text-[#6B3FA0]">
                                      ⚖️ مقارنة المسارات النسبية المحتملة ({tracks.length}{' '}
                                      مسارات مرصودة)
                                    </h4>
                                    <p className="text-xs text-[#1F1F1C]/70 leading-relaxed">
                                      النطاق الجغرافي الأصلي للبحث:{' '}
                                      <strong className="text-[#1F1F1C]">
                                        {originalSearchLoc || 'غير مقيد'}
                                      </strong>{' '}
                                      · اختر مساراً محدداً بيدك لاختباره في «بوصلة
                                      الاستقصاء العميق»، أو اترك الاختيار محايداً
                                      للبحث باسم العائلة والنطاق الأصلي فقط دون
                                      الانحياز لمسار واحد.
                                    </p>
                                  </div>

                                  {activeTrack && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedCandidateTrackIdByTicket(
                                          (prev) => ({
                                            ...prev,
                                            [selectedTicket.id]: null,
                                          })
                                        )
                                      }
                                      className="px-3 py-1.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-bold text-[#1F1F1C] cursor-pointer whitespace-nowrap"
                                    >
                                      ↺ العودة للبحث المحايد (بلا تحديد مسار)
                                    </button>
                                  )}
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  {tracks.map((tr, trIdx) => {
                                    const isChosen =
                                      activeTrackId === tr.track_id;
                                    return (
                                      <div
                                        key={`${selectedTicket.id}_track_${tr.track_id}_${trIdx}`}
                                        className={`rounded-2xl p-3.5 border transition-colors space-y-2.5 ${
                                          isChosen
                                            ? 'bg-[#F4EFF9] border-[#6B3FA0]'
                                            : 'bg-[#F5F1E8] border-[#D8C7B2]'
                                        }`}
                                      >
                                        <div className="flex items-start justify-between gap-2">
                                          <div className="space-y-0.5 min-w-0">
                                            <div className="text-xs font-display font-extrabold text-[#1F1F1C]">
                                              المسار {trIdx + 1}: {tr.label}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#1F1F1C]/65 tabular-nums">
                                              <span>
                                                {tr.sources_count} مصادر مرصودة
                                              </span>
                                              {tr.geographic_scope && (
                                                <>
                                                  <span aria-hidden="true">·</span>
                                                  <span>📍 {tr.geographic_scope}</span>
                                                </>
                                              )}
                                            </div>
                                          </div>
                                          {isChosen && (
                                            <span className="px-2 py-0.5 rounded-md bg-[#6B3FA0] text-[#FAF7F2] text-[10px] font-extrabold shrink-0">
                                              نشط بالبوصلة
                                            </span>
                                          )}
                                        </div>

                                        {tr.lineage_chain.length > 0 && (
                                          <div className="text-[11.5px] text-[#1F1F1C]/85 bg-[#FAF7F2] border border-[#D8C7B2]/80 rounded-xl px-2.5 py-2 leading-relaxed">
                                            {tr.lineage_chain.join(' ← ')}
                                          </div>
                                        )}

                                        {tr.source_books.length > 0 && (
                                          <div className="text-[11px] text-[#1F1F1C]/70 space-y-0.5">
                                            <span className="font-bold text-[#9A6B2F]">
                                              المصادر:
                                            </span>{' '}
                                            <span>
                                              {tr.source_books
                                                .slice(0, 3)
                                                .join(' · ')}
                                              {tr.source_books.length > 3
                                                ? ` (+${tr.source_books.length - 3})`
                                                : ''}
                                            </span>
                                          </div>
                                        )}

                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setSelectedCandidateTrackIdByTicket(
                                                (prev) => ({
                                                  ...prev,
                                                  [selectedTicket.id]: isChosen
                                                    ? null
                                                    : tr.track_id,
                                                })
                                              )
                                            }
                                            className={`px-3 py-1.5 rounded-xl text-[11px] font-display font-extrabold cursor-pointer transition-colors ${
                                              isChosen
                                                ? 'bg-[#6B3FA0] text-[#FAF7F2]'
                                                : 'bg-[#FAF7F2] hover:bg-[#EFE7DA] border border-[#A585CE] text-[#6B3FA0]'
                                            }`}
                                          >
                                            {isChosen
                                              ? '✓ مُختار لاختبار البوصلة (إلغاء)'
                                              : '🧭 اختيار هذا المسار لاختباره بالبوصلة'}
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => {
                                              const nextNodes: ExtractableLineageNode[] =
                                                tr.lineage_chain.map(
                                                  (stationName, sIdx) => ({
                                                    id: `adopted-track-${tr.track_id}-${sIdx}`,
                                                    name: stationName,
                                                    nodeCode:
                                                      sIdx === 0
                                                        ? 'FE0'
                                                        : sIdx ===
                                                          tr.lineage_chain
                                                            .length -
                                                            1
                                                        ? 'B0'
                                                        : sIdx === 1
                                                        ? 'B2'
                                                        : 'B1',
                                                    relationType: 'bin',
                                                    region:
                                                      tr.geographic_scope ||
                                                      originalSearchLoc ||
                                                      '—',
                                                  })
                                                );
                                              setTickets((prev) =>
                                                prev.map((item) =>
                                                  item.id === selectedTicket.id
                                                    ? {
                                                        ...item,
                                                        subRootName: tr.sub_root,
                                                        motherTribeName:
                                                          tr.mother_tribe,
                                                        extractedNodes:
                                                          nextNodes.length > 0
                                                            ? nextNodes
                                                            : item.extractedNodes,
                                                      }
                                                    : item
                                                )
                                              );
                                              if (nextNodes.length > 0) {
                                                setLivePreviewNodesByTicket(
                                                  (prev) => ({
                                                    ...prev,
                                                    [selectedTicket.id]:
                                                      nextNodes,
                                                  })
                                                );
                                              }
                                              setSelectedCandidateTrackIdByTicket(
                                                (prev) => ({
                                                  ...prev,
                                                  [selectedTicket.id]:
                                                    tr.track_id,
                                                })
                                              );
                                              showToast(
                                                `✓ تم اعتماد المسار «${tr.label}» كمسودة عمل وتوجيه بوصلة الاستقصاء إليه.`
                                              );
                                            }}
                                            className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-[11px] font-bold cursor-pointer"
                                          >
                                            اعتماد كمسودة للتذكرة
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </section>
                            )}

                            <ResearchCompassTicketPanel
                              ticketId={selectedTicket.id}
                              familyName={selectedTicket.familyName}
                              initialTribeHint={compassTribeHint}
                              initialLocationHint={originalSearchLoc}
                              ancestorsHints={compassAncestorsHints}
                              existingTicketBookTitles={[
                                ...(
                                  selectedTicket.corroboratingEvidence || []
                                ).map((ev) => ev.source_book),
                                ...(selectedTicket.copilotSources || []).map(
                                  (cs) => cs.bookCitation
                                ),
                              ]}
                              onOpenBookInLens={({
                                source,
                                openLake3NoteCard,
                              }) => {
                                setSourceInspectorState({
                                  isOpen: true,
                                  source,
                                  sourceIndex: 0,
                                  ticket: selectedTicket,
                                  readOnlyPreviewMode: false,
                                  previewFamilyName: selectedTicket.familyName,
                                  openLake3NoteCardInitially: openLake3NoteCard,
                                });
                              }}
                            />
                          </div>
                        );

                        return renderGamifiedTicketOperationsWorkspace(
                          selectedTicket,
                          step1DeepCompassSlot
                        );
                      })()}
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#F5F1E8] rounded-3xl border border-[#D8C7B2] p-8 sm:p-10 text-center space-y-4 shadow-2xs">
                    <div className="w-12 h-12 rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] text-[#D97757] flex items-center justify-center mx-auto">
                      <FileText className="w-6 h-6" />
                    </div>
                    <div className="space-y-1.5 max-w-lg mx-auto">
                      <h3 className="text-base sm:text-lg font-extrabold font-display text-[#1F1F1C]">
                        لا توجد تذاكر بحثية نشطة حالياً في هذا المسار
                      </h3>
                    </div>
                    {isExecutiveUser && (
                      <div className="pt-1 flex justify-center">
                        <button
                          type="button"
                          disabled={isGeneratingP3Batch}
                          onClick={() => handleAutoRefillNextP3Tickets(3)}
                          className="px-5 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8] text-xs sm:text-sm font-extrabold cursor-pointer transition-all shadow-2xs"
                        >
                          {isGeneratingP3Batch
                            ? 'جارٍ التوليد والربط بقاعدة البيانات...'
                            : 'توليد دفعة مهام إثراء استباقي جديدة'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            )}

            {/* ===================================================================
                SLIDE-OVER DRAWER: CUSTOMER CORRESPONDENCE, DOSSIER & ATTACHMENTS
            =================================================================== */}
            {isClientCommsDrawerOpen && selectedTicket && (
              <div
                data-testid="client-comms-slideover-backdrop"
                onClick={() => setIsClientCommsDrawerOpen(false)}
                className="fixed inset-0 z-50 bg-[#1F1F1C]/50 backdrop-blur-[2px] flex justify-end"
                role="dialog"
                aria-modal="true"
              >
                <div
                  data-testid="staff-customer-correspondence-panel"
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-2xl bg-[#FAF7F2] h-full shadow-2xl border-r border-[#D8C7B2] flex flex-col overflow-hidden text-right"
                >
                  {/* Sticky Drawer Header */}
                  <div className="shrink-0 bg-[#F5F1E8] border-b border-[#D8C7B2] p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] text-xs font-display font-extrabold">
                            <MessageSquare className="w-3.5 h-3.5 text-[#D97757]" />
                            <span>
                              سجل مراسلات المشترك، الملف الداخلي، والمرفقات
                            </span>
                          </span>
                          {selectedTicket.priorityTag ===
                            'PRIORITY_REGISTRAR' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#E8DED2] border border-[#D8C7B2] text-[11px] font-bold text-[#D97757]">
                              <ShieldCheck className="w-3.5 h-3.5 text-[#D97757]" />
                              <span>أولوية أمين السجل</span>
                            </span>
                          )}
                          {hasPendingCustomerReply(selectedTicket) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#D97757] text-[#FAF7F2] text-[11px] font-extrabold">
                              <span>رد جديد بانتظار المراجعة</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#1F1F1C]/75">
                          المشترك:{' '}
                          <strong className="text-[#1F1F1C]">
                            {selectedTicket.clientName || 'مشترك جذوري'}
                          </strong>
                          {selectedTicket.clientEmail
                            ? ` · ${selectedTicket.clientEmail}`
                            : ''}
                          {selectedTicket.clientPhone
                            ? ` · ${selectedTicket.clientPhone}`
                            : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsClientCommsDrawerOpen(false)}
                        aria-label="إغلاق لوحة مراسلات العميل"
                        className="w-8 h-8 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] flex items-center justify-center text-[#1F1F1C] cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Lifecycle Quick Stage Switcher inside Drawer */}
                    {Boolean(selectedTicket.firestoreDocId) &&
                      selectedTicket.userId !== 'system_proactive_miner' && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#D8C7B2]/60">
                          <span className="text-[11px] font-bold text-[#1F1F1C]/65 ml-1">
                            حالة التذكرة:
                          </span>
                          {TICKET_LIFECYCLE_STAGES.map((stItem) => {
                            const currentStage =
                              selectedTicket.lifecycleStage || 'OPEN';
                            const isCurrent = currentStage === stItem.stage;
                            return (
                              <button
                                key={stItem.stage}
                                type="button"
                                disabled={
                                  updatingStageTicketId === selectedTicket.id
                                }
                                onClick={() =>
                                  handleQuickUpdateTicketLifecycleStage(
                                    selectedTicket,
                                    stItem.stage
                                  )
                                }
                                title={stItem.detailAr}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer disabled:opacity-50 ${
                                  isCurrent
                                    ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757] shadow-2xs'
                                    : 'bg-[#FAF7F2] hover:bg-[#E8DED2] text-[#1F1F1C]/75 border-[#D8C7B2]'
                                }`}
                              >
                                {stItem.shortAr}
                              </button>
                            );
                          })}
                        </div>
                      )}
                  </div>

                  {/* Scrollable Drawer Body: Silent Dossier + Attachments + Messages Thread */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                    {/* Silent Internal Research Ticket 6-Part Dossier */}
                    {selectedTicket.silentInternalDossier && (
                      <div
                        data-testid="researcher-silent-internal-dossier"
                        className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-4 space-y-3.5 text-right"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DED2] pb-2.5">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-[#D97757] shrink-0" />
                            <span className="text-xs sm:text-sm font-display font-extrabold text-[#1F1F1C]">
                              ملف الحالة البحثي الداخلي (تذكرة صامتة)
                            </span>
                          </div>
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#E8DED2] border border-[#D8C7B2] text-[11px] font-display font-bold text-[#D97757]">
                            {
                              selectedTicket.silentInternalDossier
                                .caseOriginLabelAr
                            }
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#1F1F1C]/85">
                          {/* 1. Original User Data + Round 2 */}
                          <div className="rounded-xl bg-[#FDFBF7] border border-[#E8DED2] p-3 space-y-1.5">
                            <div className="font-display font-bold text-[#D97757]">
                              1. بيانات المستخدم الأصلية وإجابات الجولة الثانية
                            </div>
                            <div>
                              الاسم:{' '}
                              <strong className="text-[#1F1F1C]">
                                {selectedTicket.silentInternalDossier
                                  .originalUserData.fullName ||
                                  [
                                    selectedTicket.silentInternalDossier
                                      .originalUserData.firstName,
                                    selectedTicket.silentInternalDossier
                                      .originalUserData.fatherName,
                                    selectedTicket.silentInternalDossier
                                      .originalUserData.grandfatherName,
                                    selectedTicket.silentInternalDossier
                                      .originalUserData.familyName,
                                  ]
                                    .filter(Boolean)
                                    .join(' ')}
                              </strong>
                            </div>
                            <div>
                              الموطن:{' '}
                              <strong className="text-[#1F1F1C]">
                                {selectedTicket.silentInternalDossier
                                  .originalUserData.originCountry || '—'}
                                {selectedTicket.silentInternalDossier
                                  .originalUserData.originRegion
                                  ? ` · ${selectedTicket.silentInternalDossier.originalUserData.originRegion}`
                                  : ''}
                              </strong>
                            </div>
                            {(selectedTicket.silentInternalDossier
                              .originalUserData.branchName ||
                              selectedTicket.silentInternalDossier
                                .originalUserData.tribeName) && (
                              <div>
                                الفرع / القبيلة:{' '}
                                <strong className="text-[#1F1F1C]">
                                  {[
                                    selectedTicket.silentInternalDossier
                                      .originalUserData.branchName,
                                    selectedTicket.silentInternalDossier
                                      .originalUserData.tribeName,
                                  ]
                                    .filter(Boolean)
                                    .join(' — ')}
                                </strong>
                              </div>
                            )}
                            {selectedTicket.silentInternalDossier
                              .round2Answers && (
                              <div className="pt-1.5 mt-1.5 border-t border-[#E8DED2] space-y-1">
                                <div className="text-[11px] font-bold text-[#1F1F1C]">
                                  إجابات تضييق النطاق (Round 2):
                                </div>
                                {selectedTicket.silentInternalDossier
                                  .round2Answers.highestKnownAncestor && (
                                  <div>
                                    • الجد الأعلى:{' '}
                                    {
                                      selectedTicket.silentInternalDossier
                                        .round2Answers.highestKnownAncestor
                                    }
                                  </div>
                                )}
                                {selectedTicket.silentInternalDossier
                                  .round2Answers.preciseOriginLocality && (
                                  <div>
                                    • البلدة / المنطقة الدقيقة:{' '}
                                    {
                                      selectedTicket.silentInternalDossier
                                        .round2Answers.preciseOriginLocality
                                    }
                                  </div>
                                )}
                                {selectedTicket.silentInternalDossier
                                  .round2Answers.familyBranchOrSubtribe && (
                                  <div>
                                    • الفرع / الفخذ:{' '}
                                    {
                                      selectedTicket.silentInternalDossier
                                        .round2Answers.familyBranchOrSubtribe
                                    }
                                  </div>
                                )}
                                {selectedTicket.silentInternalDossier
                                  .round2Answers.alternateFamilyName && (
                                  <div>
                                    • اسم أو شهرة سابقة:{' '}
                                    {
                                      selectedTicket.silentInternalDossier
                                        .round2Answers.alternateFamilyName
                                    }
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* 2 & 3. Round 1 Summary & Tested Criteria */}
                          <div className="rounded-xl bg-[#FDFBF7] border border-[#E8DED2] p-3 space-y-1.5">
                            <div className="font-display font-bold text-[#D97757]">
                              2 و 3. ملخص الجولة الأولى ومعايير المطابقة
                            </div>
                            <p className="leading-relaxed">
                              {selectedTicket.silentInternalDossier
                                .round1Summary?.summaryLabel ||
                                selectedTicket.silentInternalDossier
                                  .round1Summary?.outcome}
                            </p>
                            {selectedTicket.silentInternalDossier
                              .disputedCandidateLabel && (
                              <div className="text-[#D97757] font-bold">
                                الاتصال المعترض عليه:{' '}
                                {
                                  selectedTicket.silentInternalDossier
                                    .disputedCandidateLabel
                                }
                              </div>
                            )}
                            {selectedTicket.silentInternalDossier
                              .testedMatchingCriteria &&
                              selectedTicket.silentInternalDossier
                                .testedMatchingCriteria.length > 0 && (
                                <div className="pt-1.5 mt-1.5 border-t border-[#E8DED2] space-y-0.5">
                                  <div className="text-[11px] font-bold text-[#1F1F1C]">
                                    المعايير المختبرة آلياً:
                                  </div>
                                  {selectedTicket.silentInternalDossier.testedMatchingCriteria.map(
                                    (cr: string, i: number) => (
                                      <div key={i}>• {cr}</div>
                                    )
                                  )}
                                </div>
                              )}
                          </div>

                          {/* 4. User Family Tree Info */}
                          <div className="rounded-xl bg-[#FDFBF7] border border-[#E8DED2] p-3 space-y-1">
                            <div className="font-display font-bold text-[#D97757]">
                              4. معلومات شجرة المستخدم («شجرتي»)
                            </div>
                            <div>
                              عدد الأفراد المدخلين:{' '}
                              <strong className="text-[#1F1F1C]">
                                {selectedTicket.silentInternalDossier
                                  .userTreeSummary?.totalNodes ?? 0}
                              </strong>
                            </div>
                            {selectedTicket.silentInternalDossier
                              .userTreeSummary?.sampleNames &&
                              selectedTicket.silentInternalDossier
                                .userTreeSummary.sampleNames.length > 0 && (
                                <div className="text-[#1F1F1C]/75 leading-relaxed">
                                  أسماء بارزة:{' '}
                                  {selectedTicket.silentInternalDossier.userTreeSummary.sampleNames.join(
                                    '، '
                                  )}
                                </div>
                              )}
                          </div>

                          {/* 5 & 6. Candidate Roots & Case Timestamp */}
                          <div className="rounded-xl bg-[#FDFBF7] border border-[#E8DED2] p-3 space-y-1">
                            <div className="font-display font-bold text-[#D97757]">
                              5 و 6. الجذور المرشحة وتاريخ الحالة
                            </div>
                            {selectedTicket.silentInternalDossier
                              .candidateRootsAndHits &&
                            selectedTicket.silentInternalDossier
                              .candidateRootsAndHits.length > 0 ? (
                              <div className="space-y-0.5">
                                {selectedTicket.silentInternalDossier.candidateRootsAndHits.map(
                                  (hit, i: number) => (
                                    <div key={i}>
                                      •{' '}
                                      {[
                                        hit.rootBranch,
                                        hit.rootTribe,
                                        hit.geographicScope,
                                        hit.citation,
                                      ]
                                        .filter(Boolean)
                                        .join(' — ')}
                                    </div>
                                  )
                                )}
                              </div>
                            ) : (
                              <div className="text-[#1F1F1C]/65">
                                لا توجد جذور مرشحة آلياً حتى الآن
                              </div>
                            )}
                            <div className="pt-1.5 mt-1.5 border-t border-[#E8DED2] text-[11px] text-[#1F1F1C]/65">
                              تاريخ تسجيل الحالة:{' '}
                              <span dir="ltr" className="font-mono">
                                {new Date(
                                  selectedTicket.silentInternalDossier.createdAt
                                ).toLocaleString('ar-SA')}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 7. خيوط الرصد المضافة من العميل عبر كشّافي */}
                        {selectedTicket.silentInternalDossier
                          .kashafiDiscoveryClues &&
                          selectedTicket.silentInternalDossier
                            .kashafiDiscoveryClues.length > 0 && (
                            <div className="rounded-xl bg-[#FDFBF7] border border-[#D97757]/40 p-3 space-y-2">
                              <div className="font-display font-bold text-xs text-[#D97757] flex items-center justify-between gap-2">
                                <span>
                                  ✦ خيوط الرصد المضافة من العميل عبر كشّافي
                                </span>
                                <span className="font-mono text-[11px] bg-[#F5F1E8] border border-[#D8C7B2] px-2 py-0.5 rounded text-[#1F1F1C]">
                                  {
                                    selectedTicket.silentInternalDossier
                                      .kashafiDiscoveryClues.length
                                  }
                                </span>
                              </div>
                              <div className="space-y-1.5">
                                {selectedTicket.silentInternalDossier.kashafiDiscoveryClues.map(
                                  (clue) => (
                                    <div
                                      key={clue.id}
                                      className="rounded-lg bg-[#FAF7F2] border border-[#E8DED2] px-3 py-2 flex flex-wrap items-start justify-between gap-2 text-xs"
                                    >
                                      <div className="space-y-0.5">
                                        <span className="text-[11px] font-display font-bold text-[#D97757]">
                                          {clue.clueTypeLabelAr}:
                                        </span>{' '}
                                        <span className="text-[#1F1F1C] font-medium">
                                          {clue.content}
                                        </span>
                                      </div>
                                      {clue.createdAt && (
                                        <span
                                          dir="ltr"
                                          className="text-[10px] font-mono text-[#1F1F1C]/55 shrink-0"
                                        >
                                          {new Date(
                                            clue.createdAt
                                          ).toLocaleDateString('ar-SA')}
                                        </span>
                                      )}
                                    </div>
                                  )
                                )}
                              </div>
                            </div>
                          )}
                      </div>
                    )}

                    {/* Customer Supporting Attachments (Vault & Uploaded Files) */}
                    {selectedTicket.attachments &&
                      selectedTicket.attachments.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-xs font-bold text-[#D97757] flex items-center gap-1.5">
                            <Paperclip className="w-3.5 h-3.5 text-[#D97757]" />
                            <span>
                              الوثائق والمشجرات المرفقة من العميل (
                              {selectedTicket.attachments.length}):
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {selectedTicket.attachments.map((att) => {
                              const imgSrc =
                                att.fileUrl || att.thumbnailUrl || '';
                              return (
                                <button
                                  key={att.id}
                                  type="button"
                                  onClick={() =>
                                    setPreviewCustomerAttachment(att)
                                  }
                                  className="inline-flex items-center gap-2 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D97757]/45 px-3 py-2 text-right transition-colors cursor-pointer shadow-2xs"
                                >
                                  {imgSrc &&
                                  (imgSrc.startsWith('data:image') ||
                                    imgSrc.startsWith('https://')) ? (
                                    <img
                                      src={att.thumbnailUrl || imgSrc}
                                      alt={att.title}
                                      className="w-9 h-9 rounded-lg object-cover border border-[#D8C7B2] shrink-0"
                                    />
                                  ) : (
                                    <div className="w-9 h-9 rounded-lg bg-[#FAF7F2] flex items-center justify-center text-[#D97757] shrink-0">
                                      <FileText className="w-4 h-4" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[#1F1F1C] max-w-[180px] truncate">
                                      {att.title}
                                    </div>
                                    <div className="text-[10px] text-[#D97757]">
                                      {att.sourceType === 'vault_ref'
                                        ? 'مرفق من خزانة العميل · اضغط للمعاينة'
                                        : 'مرفق مرفوع من العميل · اضغط للمعاينة'}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                    {/* Chronological Correspondence Thread */}
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-[#1F1F1C]">
                        خيط المراسلات المتبادلة مع العميل (
                        {selectedTicket.messages?.length || 0}):
                      </div>
                      {!selectedTicket.messages ||
                      selectedTicket.messages.length === 0 ? (
                        <div className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] p-3.5 text-xs text-[#1F1F1C]/70 leading-relaxed">
                          لا توجد رسائل متبادلة بعد على هذه التذكرة. يمكنك إرسال
                          استفسار أو طلب وثيقة إضافية من العميل أدناه، وسيظهر رده
                          ومرفقاته هنا مباشرةً.
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {selectedTicket.messages.map((msg) => {
                            const isCustomerMsg = msg.senderRole === 'customer';
                            return (
                              <div
                                key={msg.id}
                                className={`rounded-xl p-3 border text-xs space-y-1.5 ${
                                  isCustomerMsg
                                    ? 'bg-[#FFFFFF] border-[#D8C7B2] text-[#1F1F1C]'
                                    : 'bg-[#F5F1E8] border-[#D97757]/40 text-[#1F1F1C]'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-extrabold flex items-center gap-1.5">
                                    <span
                                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                        isCustomerMsg
                                          ? 'bg-[#D97757] text-[#F5F1E8]'
                                          : 'bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757]'
                                      }`}
                                    >
                                      {isCustomerMsg
                                        ? 'رد العميل'
                                        : 'مرصد البحوث'}
                                    </span>
                                    <span>{msg.senderName}</span>
                                  </span>
                                  <span className="text-[11px] text-[#1F1F1C]/65">
                                    {new Date(msg.createdAt).toLocaleString(
                                      'ar-SA',
                                      {
                                        dateStyle: 'short',
                                        timeStyle: 'short',
                                      }
                                    )}
                                  </span>
                                </div>
                                <p className="leading-relaxed whitespace-pre-wrap">
                                  {msg.body}
                                </p>
                                {msg.attachments &&
                                  msg.attachments.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                      {msg.attachments.map((att) => (
                                        <button
                                          key={att.id}
                                          type="button"
                                          onClick={() =>
                                            setPreviewCustomerAttachment(att)
                                          }
                                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#D97757]/40 text-[11px] font-bold text-[#D97757] hover:bg-[#E8DED2] cursor-pointer"
                                        >
                                          <Paperclip className="w-3 h-3 text-[#D97757]" />
                                          <span>{att.title}</span>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Sticky Drawer Footer: Composer + 4 Smart Scholarly Macros */}
                  {Boolean(selectedTicket.firestoreDocId) &&
                    selectedTicket.userId !== 'system_proactive_miner' && (
                      <div className="shrink-0 bg-[#F5F1E8] border-t border-[#D8C7B2] p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="block text-xs font-bold text-[#1F1F1C]">
                            إرسال رد باسم (
                            {activeStaffMember?.name ||
                              selectedTicket.assignedResearcherName ||
                              'مدير البحوث — مرصد جذوري'}
                            ):
                          </label>
                          <span className="text-[10.5px] text-[#1F1F1C]/65 font-semibold">
                            قوالب ردود علمية سريعة:
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              {
                                id: 'verified_lineage_macro',
                                label: 'قالب ربط موثق',
                              },
                              {
                                id: 'partial_overlap_macro',
                                label: 'قالب تقاطع جزئي',
                              },
                              {
                                id: 'request_document_macro',
                                label: 'قالب طلب إيضاح/وثيقة',
                              },
                              {
                                id: 'insufficient_sources_macro',
                                label: 'قالب عدم كفاية المصادر',
                              },
                            ] as Array<{
                              id: ScholarlyMacroId;
                              label: string;
                            }>
                          ).map((macro) => (
                            <button
                              key={macro.id}
                              type="button"
                              onClick={() => {
                                const generated = generateSmartScholarlyMacro(
                                  macro.id,
                                  {
                                    familyName: selectedTicket.familyName,
                                    branchName: selectedTicket.subRootName,
                                    motherTribe: selectedTicket.motherTribeName,
                                    region: selectedTicket.locationLabel,
                                    sourcesText: (
                                      selectedTicket.corroboratingEvidence || []
                                    )
                                      .slice(0, 2)
                                      .map((e) => e.source_book)
                                      .filter(Boolean)
                                      .join('، '),
                                  }
                                );
                                const text =
                                  generated.clientQuestionText ||
                                  generated.scholarlyNotes;
                                setStaffReplyDraftByTicket((prev) => ({
                                  ...prev,
                                  [selectedTicket.id]: text,
                                }));
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-[11px] font-bold cursor-pointer transition-colors"
                            >
                              ✦ {macro.label}
                            </button>
                          ))}
                        </div>

                        <textarea
                          rows={3}
                          value={
                            staffReplyDraftByTicket[selectedTicket.id] || ''
                          }
                          onChange={(e) =>
                            setStaffReplyDraftByTicket((prev) => ({
                              ...prev,
                              [selectedTicket.id]: e.target.value,
                            }))
                          }
                          placeholder="اكتب ردك على استفسار العميل، أو اختر أحد القوالب العلمية الجاهزة أعلاه..."
                          className="w-full rounded-xl bg-[#FAF7F2] border border-[#D97757]/45 p-2.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                        />

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={
                              sendingStaffReplyTicketId === selectedTicket.id ||
                              !(
                                staffReplyDraftByTicket[selectedTicket.id] || ''
                              ).trim()
                            }
                            onClick={() =>
                              handleSendStaffCorrespondence(
                                selectedTicket,
                                'request_needs_info'
                              )
                            }
                            className="px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D97757] text-[#D97757] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {sendingStaffReplyTicketId === selectedTicket.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <MessageSquare className="w-3.5 h-3.5" />
                            )}
                            <span>طلب استكمال بيانات أو وثائق من العميل</span>
                          </button>
                          <button
                            type="button"
                            disabled={
                              sendingStaffReplyTicketId === selectedTicket.id ||
                              !(
                                staffReplyDraftByTicket[selectedTicket.id] || ''
                              ).trim()
                            }
                            onClick={() =>
                              handleSendStaffCorrespondence(
                                selectedTicket,
                                'reply_in_review'
                              )
                            }
                            className="px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {sendingStaffReplyTicketId === selectedTicket.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            <span>إرسال رد ومتابعة الفحص</span>
                          </button>
                        </div>
                      </div>
                    )}
                </div>
              </div>
            )}

            {/* Lightbox Preview Modal for Customer Supporting Attachments */}
            {previewCustomerAttachment && (
              <div
                className="fixed inset-0 z-[60] bg-[#1F1F1C]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
                role="dialog"
                aria-modal="true"
              >
                <div className="bg-[#F5F1E8] rounded-3xl border-2 border-[#D97757] max-w-2xl w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4 text-right my-auto">
                  <div className="flex items-center justify-between border-b border-[#D8C7B2] pb-3">
                    <div>
                      <div className="text-[11px] font-bold text-[#D97757]">
                        {previewCustomerAttachment.sourceType === 'vault_ref'
                          ? 'وثيقة مساندة مرفقة من «خزانتي» الخاصة بالعميل'
                          : 'وثيقة مساندة مرفوعة مباشرة من العميل'}
                      </div>
                      <h4 className="text-sm sm:text-base font-display font-extrabold text-[#1F1F1C]">
                        {previewCustomerAttachment.title}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewCustomerAttachment(null)}
                      className="w-8 h-8 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] flex items-center justify-center text-[#1F1F1C] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {(previewCustomerAttachment.fileUrl ||
                    previewCustomerAttachment.thumbnailUrl) &&
                  ((
                    previewCustomerAttachment.fileUrl ||
                    previewCustomerAttachment.thumbnailUrl ||
                    ''
                  ).startsWith('data:image') ||
                    (
                      previewCustomerAttachment.fileUrl ||
                      previewCustomerAttachment.thumbnailUrl ||
                      ''
                    ).startsWith('https://')) ? (
                    <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 flex items-center justify-center max-h-[65vh] overflow-auto">
                      <img
                        src={
                          previewCustomerAttachment.fileUrl ||
                          previewCustomerAttachment.thumbnailUrl
                        }
                        alt={previewCustomerAttachment.title}
                        className="max-h-[58vh] w-auto rounded-xl object-contain"
                      />
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-6 text-center space-y-2">
                      <FileText className="w-8 h-8 text-[#D97757] mx-auto" />
                      <p className="text-xs text-[#1F1F1C]/70">
                        {previewCustomerAttachment.dateOrOccasion ||
                          'مرفق توثيقي مساند من العميل'}
                      </p>
                      {previewCustomerAttachment.fileUrl && (
                        <a
                          href={previewCustomerAttachment.fileUrl}
                          download={previewCustomerAttachment.title}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-bold"
                        >
                          <span>تنزيل / استعراض الملف المرفق</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===================================================================
            SUB-TAB 3: إدارة شجرة آدم (ADAM ANCESTRAL TREE™ — SPLIT-VIEW INTERACTIVE EXPLORER & CODING EDITOR)
        =================================================================== */}
        {activeSubTab === 'adam_tree_explorer' && (
          <div className="space-y-6">
            <JuthoriUnifiedPageHeader
              title="شجرة آدم للأجداد"
              icon={Trees}
            />

            {/* Adam Tree Sovereign Sandbox Status Strip (Warm Heritage Ivory — Zero Dark Backgrounds) */}
            {(!isMaestroDirectAdamWrite ||
              pendingAdamSandboxProposals.length > 0) && (
              <div
                data-testid="adam-tree-sandbox-banner"
                className="bg-[#FAF7F2] rounded-2xl border border-[#D8C7B2] px-5 py-4 shadow-2xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#F5F1E8] border border-[#D97757]/50 text-[#D97757] flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold font-display text-[#1F1F1C]">
                          {isMaestroDirectAdamWrite
                            ? 'طبقة الحماية السيادية (Adam Staging Layer)'
                            : 'وضع الحماية السيادية (Sandbox) مفعّل لشجرة آدم'}
                        </h3>
                        <span className="text-[11px] font-bold text-[#D97757]">
                          {isMaestroDirectAdamWrite
                            ? `· ${pendingAdamSandboxProposals.length} مقترح بانتظار تصديقك في غرفة التصديق السيادي ⏳`
                            : '· قيد التصديق النهائي للمايسترو ⏳'}
                        </span>
                      </div>
                      <p className="text-xs text-[#1F1F1C]/75 mt-1 leading-relaxed">
                        {isMaestroDirectAdamWrite
                          ? 'تتمتع بصلاحية الحفظ المباشر كمدير عام / مايسترو، بينما تُحفظ مقترحات فريق البحوث في طبقة العزل حتى تصادق عليها بضغطة زر. كما يعمل جدار عزل الأحياء لمنع دخول أي شخص معاصر.'
                          : 'أي إضافة لحلقة تاريخية أو تعديل لبيانات عقدة مرجعية يُحفظ في طبقة المقترحات الآمنة (Staging Layer) بوسم «قيد التصديق النهائي للمايسترو ⏳» دون المساس بنسخة شجرة آدم المركزية. كما يُحظر برمجياً إدخال بيانات الأحياء والأبناء.'}
                      </p>
                    </div>
                  </div>
                </div>

                {pendingAdamSandboxProposals.length > 0 && (
                  <div className="pt-2.5 border-t border-[#E8DED2] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {pendingAdamSandboxProposals.slice(0, 3).map((proposal) => {
                      const meta = getAdamStagingActionMeta(proposal.actionType);
                      return (
                        <div
                          key={proposal.id}
                          className="rounded-xl bg-[#F5F1E8] border border-[#D8C7B2]/80 px-3.5 py-2.5 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-extrabold text-[#D97757]">
                              {meta.labelAr}
                            </span>
                            <span className="text-[#1F1F1C]/55 font-medium">
                              ⏳ قيد التصديق
                            </span>
                          </div>
                          <p className="text-xs font-bold text-[#1F1F1C] line-clamp-2">
                            {proposal.summaryAr}
                          </p>
                          <p className="text-[11px] text-[#1F1F1C]/60">
                            بواسطة: {proposal.submittedByResearcherName} ·{' '}
                            {formatRelativeArabicTime(proposal.createdAt)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 1. COLLAPSIBLE TOP SEARCH & FILTER PANEL: 🔍 البحث التفاعلي في شجرة آدم */}
            <div className="bg-[#F5F1E8] rounded-3xl border border-[#D8C7B2]/90 p-5 shadow-xs space-y-4">
              {/* Collapsible Header with Title on Right and Collapse Arrow on Left */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <img
                    src="/assets/aistudio/Adam-Ancestral-Tree-Logo.209224b_dd7396cf.png"
                    alt="شجرة آدم"
                    className="w-10 h-10 rounded-full object-contain border border-[#D8C7B2] bg-[#F5F1E8] p-0.5 shrink-0"
                  />
                  <h2 className="text-base font-bold font-serif text-[#1F1F1C]">
                    🔍 البحث التفاعلي في شجرة آدم
                  </h2>

                  {/* Dynamic Filter Counter — Shown ONLY when researcher activates a search/filter */}
                  {hasActiveAdamSearchOrFilter && (
                    <div
                      data-testid="adam-tree-dynamic-filter-stat"
                      className="px-3.5 py-1.5 rounded-2xl bg-[#E8DED2]/90 border-2 border-[#D97757] text-[#1F1F1C] flex items-center gap-2 shadow-2xs animate-fadeIn"
                    >
                      <span className="w-2 h-2 rounded-full bg-[#D97757]" />
                      <span className="text-xs font-extrabold">
                        {isSearchingAdamEngine
                          ? 'جاري البحث في قاعدة البيانات (474,949 عقدة)...'
                          : `النتائج المطابقة للفلتر: ${(
                              liveSearchTotals?.total ?? filteredAdamNodes.length
                            ).toLocaleString('en-US')} عقدة (منها ${filteredCodedNodesCount.toLocaleString(
                              'en-US'
                            )} مكوّدة)`}
                      </span>
                    </div>
                  )}
                </div>

                {/* Far-left Prominent Standard Arrow Icon Button aligned with title */}
                <button
                  type="button"
                  onClick={() => setIsAdamSearchPanelOpen((prev) => !prev)}
                  aria-label={
                    isAdamSearchPanelOpen
                      ? 'طي لوحة البحث'
                      : 'فتح لوحة البحث'
                  }
                  title={
                    isAdamSearchPanelOpen
                      ? 'طي لوحة البحث'
                      : 'فتح لوحة البحث'
                  }
                  className="w-10 h-10 rounded-2xl bg-[#F5F1E8] hover:bg-[#E8DED2]/80 border border-[#D8C7B2]/60 text-[#D97757] flex items-center justify-center cursor-pointer transition-all shadow-2xs shrink-0"
                >
                  {isAdamSearchPanelOpen ? (
                    <ChevronUp className="w-5 h-5 stroke-[2.5]" />
                  ) : (
                    <ChevronDown className="w-5 h-5 stroke-[2.5]" />
                  )}
                </button>
              </div>

              {/* Collapsible Body: Clean Premium Filter Bar + Conditional Results */}
              {isAdamSearchPanelOpen && (
                <div className="space-y-4 pt-3 border-t border-[#D8C7B2]/80">
                  {/* Balanced 4-Column Search & Filter Grid Tuned for max-w-7xl */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                    {/* Field 1: البحث بالاسم أو المعرف */}
                    <div className="min-w-0">
                      <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1.5">
                        البحث بالاسم أو المعرف
                      </label>
                      <div className="relative">
                        <Search className="w-4 h-4 text-[#1F1F1C]/55 absolute right-3.5 top-3" />
                        <input
                          type="text"
                          value={adamSearchQuery}
                          onChange={(e) => setAdamSearchQuery(e.target.value)}
                          placeholder="اسم العقدة أو القبيلة أو العائلة (مثال: تميم)..."
                          className="w-full pr-10 pl-3 py-2.5 rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                        />
                      </div>
                    </div>

                    {/* Field 2: اسم الأب أو الجد الأعلى */}
                    <div className="min-w-0">
                      <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1.5">
                        اسم الأب أو الجد الأعلى
                      </label>
                      <input
                        type="text"
                        value={adamFatherQuery}
                        onChange={(e) => setAdamFatherQuery(e.target.value)}
                        placeholder="الأب أو الجد الأعلى (مثال: همدان، طيء)..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                      />
                    </div>

                    {/* Field 3: الكود الهيكلي */}
                    <div className="min-w-0">
                      <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1.5">
                        الكود الهيكلي
                      </label>
                      <select
                        value={adamArcFilter}
                        onChange={(e) => setAdamArcFilter(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                      >
                        <option value="">جميع الأكواد الهيكلية</option>
                        <option value="MT">MT — قبيلة أم جامعة</option>
                        <option value="MM">MM — جذم فرعي / قبيلة كبرى</option>
                        <option value="MF">MF — حلف قبلي</option>
                        <option value="M">M — جذم تاريخي</option>
                        <option value="P">P — جد جامع أصلي</option>
                        <option value="B0">B0 — قبيلة كبرى / جد جامع</option>
                        <option value="B1">B1 — بطن قبلي رئيسي</option>
                        <option value="B2">B2 — فخذ قبلي</option>
                        <option value="B3">B3 — عشيرة</option>
                        <option value="B4">B4 — فصيلة</option>
                        <option value="B5">B5 — رهط</option>
                        <option value="B6">B6 — لحمة</option>
                        <option value="B7">B7 — خامس</option>
                        <option value="B8">B8 — فخذ فرعي</option>
                        <option value="B9">B9 — فرع دقيق</option>
                        <option value="FE0">FE0 — عائلة / أسرة معاصرة</option>
                        <option value="UNASSIGNED">بدون كود — جد فردي متسلسل</option>
                      </select>
                    </div>

                    {/* Field 4: التصنيف (Pure Arabic options, default "" = جميع التصنيفات) */}
                    <div className="min-w-0">
                      <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1.5">
                        التصنيف
                      </label>
                      <select
                        value={adamRepFilter}
                        onChange={(e) => setAdamRepFilter(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] text-xs font-bold text-[#1F1F1C] focus:outline-none focus:border-[#D97757]"
                      >
                        <option value="">جميع التصنيفات</option>
                        <option value="TRIBE">قبيلة</option>
                        <option value="FAMILY">عائلة</option>
                        <option value="INDIVIDUAL">فرد</option>
                      </select>
                    </div>
                  </div>

                  {/* Scope Bar: Dedicated Tree-Scope Toggle Without Cramping the 4 Search Fields */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                    <button
                      type="button"
                      aria-pressed={searchUnderSelectedNodeOnly}
                      onClick={() =>
                        setSearchUnderSelectedNodeOnly((prev) => !prev)
                      }
                      className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-all inline-flex items-center gap-2 ${
                        searchUnderSelectedNodeOnly
                          ? 'bg-[#D97757] text-[#F5F1E8] border-[#D97757] shadow-2xs'
                          : 'bg-[#FAF7F2] hover:bg-[#E8DED2]/70 text-[#1F1F1C] border-[#D8C7B2]'
                      }`}
                      title={
                        selectedAdamNode
                          ? `البحث أسفل العقدة المحددة حالياً في الشجرة (${selectedAdamNode.name})`
                          : 'البحث أسفل العقدة المحددة حالياً في الشجرة'
                      }
                    >
                      <span>📍 البحث أسفل العقدة المحددة حالياً في الشجرة</span>
                      {selectedAdamNode && (
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10.5px] font-extrabold ${
                            searchUnderSelectedNodeOnly
                              ? 'bg-[#F5F1E8]/20 text-[#F5F1E8]'
                              : 'bg-[#E8DED2] text-[#D97757]'
                          }`}
                        >
                          {selectedAdamNode.name}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Active Filters Reset Bar */}
                  {hasActiveAdamSearchOrFilter && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#1F1F1C]/70">
                          انقر على أي نتيجة أدناه لتحديدها تلقائياً في الشجرة التفاعلية وفتح بياناتها في لوحة التكويد:
                        </span>
                        {searchUnderSelectedNodeOnly && (
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#E8DED2] text-[#1F1F1C] border border-[#D8C7B2] text-[11px] font-bold">
                            النطاق النشط: أسفل ({selectedAdamNode?.name})
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAdamSearchQuery('');
                          setAdamFatherQuery('');
                          setSearchUnderSelectedNodeOnly(false);
                          setAdamArcFilter('');
                          setAdamRepFilter('');
                        }}
                        className="px-3 py-1 rounded-xl bg-[#E8DED2] hover:bg-[#D8C7B2]/60 text-[#1F1F1C]/70 text-xs font-bold cursor-pointer transition-colors"
                      >
                        ✕ مسح كافة الفلاتر وإخفاء القائمة
                      </button>
                    </div>
                  )}

                  {/* Rule 5: ZERO random names when no search/filter is active; Organized Results List when active */}
                  {hasActiveAdamSearchOrFilter && (
                    <div
                      data-testid="adam-search-results-container"
                      className="rounded-2xl border border-[#D8C7B2] bg-[#F5F1E8] p-3 max-h-72 overflow-y-auto space-y-2"
                    >
                      {filteredAdamNodes.length === 0 ? (
                        <div className="text-center py-6 text-xs font-bold text-[#1F1F1C]/70">
                          لا توجد عقد مطابقة لمعايير البحث أو الفلتر المحددة حالياً.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {filteredAdamNodes.map((node) => {
                            const isSelected =
                              selectedAdamNode?.node_id === node.node_id;
                            const visualMeta = getSmartVisualTierMeta(
                              node.arc_code
                            );
                            const directFather = node.parent_id
                              ? adamNodeByIdMap.get(node.parent_id)
                              : null;

                            // Build concise lineage path preview (up to 4 ancestors)
                            const shortLineageNames: string[] = [];
                            let currParentId = node.parent_id;
                            let hop = 0;
                            while (currParentId && hop < 4) {
                              const pNode = adamNodeByIdMap.get(currParentId);
                              if (!pNode) break;
                              shortLineageNames.push(pNode.name);
                              currParentId = pNode.parent_id;
                              hop++;
                            }

                            const repLabel =
                              node.representation === 'TRIBE'
                                ? 'قبيلة'
                                : node.representation === 'FAMILY'
                                ? 'عائلة'
                                : 'فرد';

                            return (
                              <button
                                key={node.node_id}
                                type="button"
                                onClick={() =>
                                  handleSelectNodeFromSearchResults(node)
                                }
                                className={`p-3 rounded-xl text-right transition-all cursor-pointer flex items-start justify-between gap-3 border ${
                                  isSelected
                                    ? 'bg-[#F5F1E8] text-[#1F1F1C] border-2 border-[#D8C7B2] ring-2 ring-[#D8C7B2]/25 shadow-2xs'
                                    : 'bg-[#F5F1E8] hover:bg-[#F5F1E8]/70 text-[#1F1F1C] border-[#D8C7B2]/90'
                                }`}
                              >
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${visualMeta.dotClass}`}
                                    />
                                    <span className="text-xs font-extrabold text-[#1F1F1C]">
                                      {node.name}
                                    </span>
                                    {/^\d+$/.test(node.node_id) && (
                                      <span className="text-[10px] font-mono text-[#1F1F1C]/55">
                                        #{node.node_id}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-[#1F1F1C]/70 truncate">
                                    <strong className="text-[#1F1F1C]/70">
                                      الأب المباشر:
                                    </strong>{' '}
                                    {directFather
                                      ? directFather.name
                                      : node.parent_name || 'الجذر الأعلى'}{' '}
                                    {shortLineageNames.length > 1 && (
                                      <span className="text-[#1F1F1C]/55">
                                        ({' '}
                                        {shortLineageNames.join(' ⬅️ ')} )
                                      </span>
                                    )}
                                  </p>
                                </div>

                                <div className="flex flex-col items-end gap-1 shrink-0">
                                  {visualMeta.isCoded ? (
                                    <span
                                      className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-bold ${visualMeta.capsuleClass}`}
                                    >
                                      {visualMeta.code}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#E8DED2] text-[#1F1F1C]/70 border border-[#D8C7B2] font-bold">
                                      جد فردي
                                    </span>
                                  )}
                                  <span className="text-[10px] font-bold text-[#1F1F1C]/70">
                                    {repLabel}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* FULL-WIDTH STUDIO EXPLORER (UNIFIED WITH "شجرتي" DESIGN LANGUAGE) + SMART FLOATING INSPECTOR */}
            <div className="relative w-full space-y-3">
              {/* 1. UNIFIED COMPACT STUDIO HEADER BAR (ICON-ONLY CONTROLS WITH TOOLTIPS — MATCHES "شجرتي") */}
              <div
                data-testid="adam-tree-studio-header"
                className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3"
              >
                {/* Right: Title & Heritage Icon */}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] text-[#D97757] flex items-center justify-center shrink-0">
                    <GitFork className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm sm:text-base font-display font-extrabold text-[#1F1F1C] truncate">
                    المستكشف الشجري التفاعلي في شجرة آدم
                  </h3>
                </div>

                {/* Center: Unified Studio Zoom / Fit / Cinema Mode Dock (Matches TreeFloatingStudioDock in "شجرتي") */}
                <div
                  data-testid="adam-tree-studio-dock"
                  className="inline-flex items-center max-w-full overflow-x-auto no-scrollbar h-10 gap-0.5 px-1.5 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] text-[#1F1F1C] shadow-2xs"
                >
                  <WorkspaceIconTooltip label="تصغير العرض" placement="bottom">
                    <button
                      type="button"
                      onClick={handleAdamZoomOut}
                      aria-label="تصغير عرض شجرة آدم"
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-[#E8DED2] text-[#1F1F1C] transition-colors cursor-pointer"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                  </WorkspaceIconTooltip>

                  <WorkspaceIconTooltip
                    label="إعادة التكبير إلى 100%"
                    placement="bottom"
                  >
                    <button
                      type="button"
                      onClick={handleAdamResetZoom}
                      aria-label="إعادة التكبير إلى 100%"
                      className="px-1 py-1 rounded-lg text-[11.5px] font-mono font-bold tabular-nums min-w-[38px] text-center text-[#D97757] hover:bg-[#E8DED2] transition-colors cursor-pointer"
                      dir="ltr"
                    >
                      {adamZoomPercent}%
                    </button>
                  </WorkspaceIconTooltip>

                  <WorkspaceIconTooltip label="تكبير العرض" placement="bottom">
                    <button
                      type="button"
                      onClick={handleAdamZoomIn}
                      aria-label="تكبير عرض شجرة آدم"
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-[#E8DED2] text-[#1F1F1C] transition-colors cursor-pointer"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                  </WorkspaceIconTooltip>

                  <span
                    aria-hidden="true"
                    className="w-px h-4 mx-1 bg-[#D8C7B2]"
                  />

                  <WorkspaceIconTooltip
                    label="توسيط واحتواء الشجرة"
                    placement="bottom"
                  >
                    <button
                      type="button"
                      onClick={handleAdamFitAndCenter}
                      aria-label="توسيط واحتواء الشجرة"
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-[#E8DED2] text-[#D97757] transition-colors cursor-pointer"
                    >
                      <LocateFixed className="w-4 h-4" />
                    </button>
                  </WorkspaceIconTooltip>

                  <span
                    aria-hidden="true"
                    className="w-px h-4 mx-1 bg-[#D8C7B2]"
                  />

                  <WorkspaceIconTooltip
                    label={
                      isAdamCinemaMode
                        ? 'تصغير وإغلاق ملء الشاشة'
                        : 'ملء الشاشة للمستكشف الشجري'
                    }
                    placement="bottom"
                  >
                    <button
                      type="button"
                      data-testid="adam-tree-fullscreen-toggle"
                      onClick={() => setIsAdamCinemaMode((v) => !v)}
                      aria-label={
                        isAdamCinemaMode
                          ? 'تصغير وإغلاق ملء الشاشة'
                          : 'ملء الشاشة للمستكشف الشجري'
                      }
                      aria-pressed={isAdamCinemaMode}
                      className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                        isAdamCinemaMode
                          ? 'bg-[#D97757] text-[#F5F1E8] shadow-2xs'
                          : 'hover:bg-[#E8DED2] text-[#D97757]'
                      }`}
                    >
                      {isAdamCinemaMode ? (
                        <Minimize2 className="w-4 h-4" />
                      ) : (
                        <Maximize2 className="w-4 h-4" />
                      )}
                    </button>
                  </WorkspaceIconTooltip>
                </div>

                {/* Left: Simplified Icon-Only Controls (Layout Mode, Start Root, Coded-Only Filter, Studio Appearance Settings) */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Layout Mode Pair: Vertical vs Sideways (Icon-Only with Tooltip) */}
                  <div className="inline-flex items-center h-10 p-1 gap-0.5 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2]">
                    <WorkspaceIconTooltip
                      label="الوضع الرأسي (متدرج للأسفل)"
                      placement="bottom"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setTreeLayoutMode('VERTICAL');
                          setAdamCanvasPanOffset({ x: 0, y: 0 });
                        }}
                        aria-label="الوضع الرأسي"
                        aria-pressed={treeLayoutMode === 'VERTICAL'}
                        className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-all cursor-pointer ${
                          treeLayoutMode === 'VERTICAL'
                            ? 'bg-[#E8DED2] text-[#D97757] border border-[#D97757]/70 shadow-2xs'
                            : 'text-[#1F1F1C]/65 hover:bg-[#E8DED2]/60 hover:text-[#1F1F1C] border border-transparent'
                        }`}
                      >
                        <svg
                          width="18"
                          height="16"
                          viewBox="0 0 34 24"
                          fill="none"
                          aria-hidden="true"
                        >
                          <rect
                            x="12"
                            y="1.5"
                            width="10"
                            height="5"
                            rx="1.5"
                            fill="currentColor"
                          />
                          <path
                            d="M17 6.5V12M8 12H26M8 12V16M26 12V16"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                          <rect
                            x="3"
                            y="16"
                            width="10"
                            height="5"
                            rx="1.5"
                            stroke="currentColor"
                            strokeWidth="1.8"
                          />
                          <rect
                            x="21"
                            y="16"
                            width="10"
                            height="5"
                            rx="1.5"
                            stroke="currentColor"
                            strokeWidth="1.8"
                          />
                        </svg>
                      </button>
                    </WorkspaceIconTooltip>

                    <WorkspaceIconTooltip
                      label="الوضع الجانبي (أفقي متدرج)"
                      placement="bottom"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setTreeLayoutMode('SIDE');
                          setAdamCanvasPanOffset({ x: 0, y: 0 });
                        }}
                        aria-label="الوضع الجانبي"
                        aria-pressed={treeLayoutMode === 'SIDE'}
                        className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-all cursor-pointer ${
                          treeLayoutMode === 'SIDE'
                            ? 'bg-[#E8DED2] text-[#D97757] border border-[#D97757]/70 shadow-2xs'
                            : 'text-[#1F1F1C]/65 hover:bg-[#E8DED2]/60 hover:text-[#1F1F1C] border border-transparent'
                        }`}
                      >
                        <svg
                          width="18"
                          height="16"
                          viewBox="0 0 34 24"
                          fill="none"
                          aria-hidden="true"
                        >
                          <rect
                            x="23"
                            y="9"
                            width="9"
                            height="6"
                            rx="1.5"
                            fill="currentColor"
                          />
                          <path
                            d="M23 12H16M16 5V19M16 5H11M16 19H11"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                          <rect
                            x="2"
                            y="2.5"
                            width="9"
                            height="5"
                            rx="1.5"
                            stroke="currentColor"
                            strokeWidth="1.8"
                          />
                          <rect
                            x="2"
                            y="16.5"
                            width="9"
                            height="5"
                            rx="1.5"
                            stroke="currentColor"
                            strokeWidth="1.8"
                          />
                        </svg>
                      </button>
                    </WorkspaceIconTooltip>
                  </div>

                  {/* Starting Point Pair: MT Peaks vs Adam Root (Icon-Only with Tooltip) */}
                  <div className="inline-flex items-center h-10 p-1 gap-0.5 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2]">
                    <WorkspaceIconTooltip
                      label="البدء من الذروات القبلية الـ 6 (مستوى MT)"
                      placement="bottom"
                    >
                      <button
                        type="button"
                        onClick={() => setTreeStartMode('MT_PEAKS')}
                        aria-label="البدء من الذروات القبلية الـ 6"
                        aria-pressed={treeStartMode === 'MT_PEAKS'}
                        className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-all cursor-pointer ${
                          treeStartMode === 'MT_PEAKS'
                            ? 'bg-[#E8DED2] text-[#D97757] border border-[#D97757]/70 shadow-2xs'
                            : 'text-[#1F1F1C]/65 hover:bg-[#E8DED2]/60 hover:text-[#1F1F1C] border border-transparent'
                        }`}
                      >
                        <Compass className="w-4 h-4" />
                      </button>
                    </WorkspaceIconTooltip>

                    <WorkspaceIconTooltip
                      label="البدء من آدم عليه السلام"
                      placement="bottom"
                    >
                      <button
                        type="button"
                        onClick={() => setTreeStartMode('ADAM_ROOT')}
                        aria-label="البدء من آدم عليه السلام"
                        aria-pressed={treeStartMode === 'ADAM_ROOT'}
                        className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-all cursor-pointer ${
                          treeStartMode === 'ADAM_ROOT'
                            ? 'bg-[#E8DED2] text-[#D97757] border border-[#D97757]/70 shadow-2xs'
                            : 'text-[#1F1F1C]/65 hover:bg-[#E8DED2]/60 hover:text-[#1F1F1C] border border-transparent'
                        }`}
                      >
                        <Crown className="w-4 h-4" />
                      </button>
                    </WorkspaceIconTooltip>
                  </div>

                  {/* Coded-Only Toggle (Icon-Only with Tooltip) */}
                  <WorkspaceIconTooltip
                    label={
                      codedOnlyTreeToggle
                        ? 'عرض العقد المكودة فقط (مفعّل)'
                        : 'عرض جميع العقد (تفعيل المكودة فقط)'
                    }
                    placement="bottom"
                  >
                    <button
                      type="button"
                      role="switch"
                      aria-checked={codedOnlyTreeToggle}
                      aria-label="عرض العقد المكودة فقط"
                      onClick={() =>
                        setCodedOnlyTreeToggle((prev) => !prev)
                      }
                      className={
                        codedOnlyTreeToggle
                          ? WORKSPACE_ICON_ACTIVE_BTN_CLASS
                          : WORKSPACE_ICON_BTN_CLASS
                      }
                    >
                      <Filter className="w-4 h-4" />
                    </button>
                  </WorkspaceIconTooltip>

                  {/* Studio Display Settings Drawer Toggle (Matches "إعدادات شجرتي") */}
                  <WorkspaceIconTooltip
                    label="إعدادات عرض الشجرة والمظهر"
                    placement="bottom"
                    align="left"
                  >
                    <button
                      type="button"
                      data-testid="toggle-adam-tree-settings-btn"
                      aria-label="إعدادات عرض الشجرة والمظهر"
                      aria-pressed={isAdamDisplaySettingsOpen}
                      onClick={() =>
                        setIsAdamDisplaySettingsOpen((prev) => !prev)
                      }
                      className={
                        isAdamDisplaySettingsOpen
                          ? WORKSPACE_ICON_ACTIVE_BTN_CLASS
                          : WORKSPACE_ICON_BTN_CLASS
                      }
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                    </button>
                  </WorkspaceIconTooltip>
                </div>
              </div>

              {/* Inline Add Child Node Form (Triggered from Floating Node Inspector) */}
              {showAddChildForm && (
                <div className="p-4 rounded-2xl bg-[#F5F1E8] border-2 border-[#D97757]/60 shadow-sm space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h5 className="text-xs font-bold text-[#1F1F1C]">
                      إدراج عقدة فرعية جديدة مباشرة تحت ({selectedAdamNode?.name}):
                    </h5>
                    <button
                      type="button"
                      onClick={() => setShowAddChildForm(false)}
                      className="p-1 rounded-lg hover:bg-[#E8DED2] text-[#1F1F1C]/70 cursor-pointer"
                      aria-label="إغلاق نموذج إضافة فرع"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      type="text"
                      value={newChildName}
                      onChange={(e) => setNewChildName(e.target.value)}
                      placeholder="اسم العائلة أو الفرع أو الجد الجديد..."
                      className="px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] text-xs font-bold"
                    />
                    <select
                      value={newChildArcCode}
                      onChange={(e) => setNewChildArcCode(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] text-xs font-bold"
                    >
                      {ARC_CODE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newChildRepresentation}
                      onChange={(e) =>
                        setNewChildRepresentation(
                          e.target
                            .value as AdamTreeInteractiveNode['representation']
                        )
                      }
                      className="px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] text-xs font-bold"
                    >
                      <option value="FAMILY">FAMILY — أسرة</option>
                      <option value="TRIBE">TRIBE — قبيلة / فخذ</option>
                      <option value="INDIVIDUAL">INDIVIDUAL — فرد</option>
                      <option value="ALLIANCE">ALLIANCE — حلف</option>
                    </select>
                    <select
                      value={newChildRelationNature}
                      onChange={(e) =>
                        setNewChildRelationNature(
                          e.target
                            .value as AdamTreeInteractiveNode['relation_nature']
                        )
                      }
                      className="px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#FAF7F2] text-xs font-bold"
                    >
                      <option value="DIRECT_DESCENDANT">
                        FROM — يظهر &quot;من&quot;
                      </option>
                      <option value="DIRECT">
                        DIRECT — يظهر &quot;بن&quot;
                      </option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddChildForm(false)}
                      className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] text-xs font-bold cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={handleAddChildNodeToAdam}
                      className="px-4 py-1.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-bold cursor-pointer"
                    >
                      إدراج وحفظ في شجرة آدم ✓
                    </button>
                  </div>
                </div>
              )}

              {/* 2. MUSEUM STUDIO WORKSPACE: COLLAPSIBLE SETTINGS INSPECTOR + FULL-WIDTH INTERACTIVE CANVAS (MATCHES "شجرتي") */}
              <div
                data-testid="adam-tree-studio-workspace"
                className={
                  isAdamCinemaMode
                    ? 'fixed inset-0 z-50 flex flex-col bg-[#FAF6F0] overflow-hidden'
                    : `rounded-3xl border border-[#D8C7B2] shadow-sm relative overflow-hidden transition-colors flex flex-col`
                }
              >
                {/* Fullscreen Cinema Mode Top Bar (Shown ONLY when fullscreen is active) */}
                {isAdamCinemaMode && (
                  <div className="px-4 py-2.5 bg-[#F5F1E8]/95 backdrop-blur-xs border-b border-[#D8C7B2] flex flex-wrap items-center justify-between gap-2.5 text-[#1F1F1C] shrink-0 z-20">
                    <div className="flex items-center gap-2">
                      <WorkspaceIconTooltip
                        label="إعدادات عرض الشجرة والمظهر"
                        align="right"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setIsAdamDisplaySettingsOpen((prev) => !prev)
                          }
                          aria-label="إعدادات عرض الشجرة والمظهر"
                          className={
                            isAdamDisplaySettingsOpen
                              ? WORKSPACE_ICON_ACTIVE_BTN_CLASS
                              : WORKSPACE_ICON_BTN_CLASS
                          }
                        >
                          <SlidersHorizontal className="w-4 h-4" />
                        </button>
                      </WorkspaceIconTooltip>
                      <span className="text-sm font-display font-extrabold text-[#1F1F1C]">
                        شجرة آدم للأجداد
                      </span>
                    </div>

                    <div className="inline-flex items-center max-w-full overflow-x-auto no-scrollbar gap-1 px-2 py-1 rounded-xl bg-[#FAF7F2] border border-[#D8C7B2]">
                      <button
                        type="button"
                        onClick={handleAdamZoomOut}
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-[#E8DED2] cursor-pointer"
                        title="تصغير"
                      >
                        <ZoomOut className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleAdamResetZoom}
                        className="px-1.5 text-xs font-mono font-bold text-[#D97757] hover:bg-[#E8DED2] rounded-lg cursor-pointer"
                        dir="ltr"
                      >
                        {adamZoomPercent}%
                      </button>
                      <button
                        type="button"
                        onClick={handleAdamZoomIn}
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-[#E8DED2] cursor-pointer"
                        title="تكبير"
                      >
                        <ZoomIn className="w-4 h-4" />
                      </button>
                      <span className="w-px h-4 mx-1 bg-[#D8C7B2]" />
                      <button
                        type="button"
                        onClick={handleAdamFitAndCenter}
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-[#E8DED2] text-[#D97757] cursor-pointer"
                        title="توسيط واحتواء"
                      >
                        <LocateFixed className="w-4 h-4" />
                      </button>
                      <span className="w-px h-4 mx-1 bg-[#D8C7B2]" />
                      <button
                        type="button"
                        onClick={() => setIsAdamCinemaMode(false)}
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-[#D97757] text-[#F5F1E8] cursor-pointer"
                        title="إنهاء ملء الشاشة"
                      >
                        <Minimize2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                <div
                  className={`flex flex-col lg:flex-row relative flex-1 min-w-0 ${
                    isAdamCinemaMode ? 'min-h-0' : 'min-h-[64vh] max-h-[80vh]'
                  }`}
                >
                  {/* COLLAPSIBLE STUDIO DISPLAY SETTINGS DRAWER (MATCHES TreeStudioSideInspector IN "شجرتي") */}
                  {isAdamDisplaySettingsOpen && (
                    <aside
                      dir="rtl"
                      data-testid="adam-tree-settings-drawer"
                      aria-label="إعدادات عرض شجرة آدم"
                      className="fixed inset-x-0 bottom-0 z-[85] max-h-[80vh] rounded-t-3xl border-t-2 border-[#D97757]/60 bg-[#F5F1E8] text-[#1F1F1C] shadow-2xl flex flex-col lg:static lg:z-20 lg:w-[292px] xl:w-[308px] lg:shrink-0 lg:max-h-none lg:rounded-none lg:border-t-0 lg:border-e lg:border-[#D8C7B2] lg:shadow-none overflow-hidden"
                    >
                      <div className="px-2.5 py-2 bg-[#F5F1E8] border-b border-[#D8C7B2] shrink-0 flex items-stretch gap-1.5">
                        <div className="flex-1 grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#E8DED2] border border-[#D8C7B2]">
                          {(
                            [
                              {
                                id: 'layout' as const,
                                label: 'التخطيط والعرض',
                                icon: LayoutGrid,
                              },
                              {
                                id: 'identity' as const,
                                label: 'المظهر والخط',
                                icon: Palette,
                              },
                            ] as const
                          ).map((tab) => {
                            const Icon = tab.icon;
                            const active = adamDisplaySettingsTab === tab.id;
                            return (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => setAdamDisplaySettingsTab(tab.id)}
                                className={`py-1.5 px-2 rounded-lg text-[11px] font-display font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                  active
                                    ? 'bg-[#F5F1E8] text-[#D97757] shadow-xs border border-[#D97757]/45'
                                    : 'text-[#1F1F1C]/70 hover:text-[#D97757] border border-transparent'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                <span>{tab.label}</span>
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsAdamDisplaySettingsOpen(false)}
                          aria-label="إغلاق إعدادات العرض"
                          className="w-8 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] flex items-center justify-center text-[#1F1F1C]/75 hover:text-[#D97757] transition-colors cursor-pointer shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3">
                        {adamDisplaySettingsTab === 'layout' ? (
                          <>
                            {/* Group 1: Tree Orientation */}
                            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2.5">
                              <div className="text-[11px] font-display font-extrabold text-[#D97757]">
                                طريقة عرض الشجرة
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTreeLayoutMode('VERTICAL');
                                    setAdamCanvasPanOffset({ x: 0, y: 0 });
                                  }}
                                  className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                    treeLayoutMode === 'VERTICAL'
                                      ? 'bg-[#F5F1E8] border-[#D97757] text-[#D97757] shadow-2xs'
                                      : 'bg-[#F5F1E8]/60 border-[#D8C7B2] text-[#1F1F1C]/80 hover:border-[#D97757]/55'
                                  }`}
                                >
                                  <svg
                                    width="30"
                                    height="20"
                                    viewBox="0 0 34 24"
                                    fill="none"
                                    aria-hidden="true"
                                  >
                                    <rect
                                      x="12"
                                      y="1.5"
                                      width="10"
                                      height="5"
                                      rx="1.5"
                                      fill="currentColor"
                                    />
                                    <path
                                      d="M17 6.5V12M8 12H26M8 12V16M26 12V16"
                                      stroke="currentColor"
                                      strokeWidth="1.6"
                                      strokeLinecap="round"
                                    />
                                    <rect
                                      x="3"
                                      y="16"
                                      width="10"
                                      height="5"
                                      rx="1.5"
                                      stroke="currentColor"
                                      strokeWidth="1.4"
                                    />
                                    <rect
                                      x="21"
                                      y="16"
                                      width="10"
                                      height="5"
                                      rx="1.5"
                                      stroke="currentColor"
                                      strokeWidth="1.4"
                                    />
                                  </svg>
                                  <span className="text-[10.5px] font-display font-bold">
                                    عمودي متدرج
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setTreeLayoutMode('SIDE');
                                    setAdamCanvasPanOffset({ x: 0, y: 0 });
                                  }}
                                  className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                    treeLayoutMode === 'SIDE'
                                      ? 'bg-[#F5F1E8] border-[#D97757] text-[#D97757] shadow-2xs'
                                      : 'bg-[#F5F1E8]/60 border-[#D8C7B2] text-[#1F1F1C]/80 hover:border-[#D97757]/55'
                                  }`}
                                >
                                  <svg
                                    width="30"
                                    height="20"
                                    viewBox="0 0 34 24"
                                    fill="none"
                                    aria-hidden="true"
                                  >
                                    <rect
                                      x="23"
                                      y="9"
                                      width="9"
                                      height="6"
                                      rx="1.5"
                                      fill="currentColor"
                                    />
                                    <path
                                      d="M23 12H16M16 5V19M16 5H11M16 19H11"
                                      stroke="currentColor"
                                      strokeWidth="1.6"
                                      strokeLinecap="round"
                                    />
                                    <rect
                                      x="2"
                                      y="2.5"
                                      width="9"
                                      height="5"
                                      rx="1.5"
                                      stroke="currentColor"
                                      strokeWidth="1.4"
                                    />
                                    <rect
                                      x="2"
                                      y="16.5"
                                      width="9"
                                      height="5"
                                      rx="1.5"
                                      stroke="currentColor"
                                      strokeWidth="1.4"
                                    />
                                  </svg>
                                  <span className="text-[10.5px] font-display font-bold">
                                    جانبي أفقي
                                  </span>
                                </button>
                              </div>
                            </div>

                            {/* Group 2: Starting Point & Coded-Only Switch */}
                            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2.5">
                              <div className="text-[11px] font-display font-extrabold text-[#D97757]">
                                نقطة البدء والتصفية
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setTreeStartMode('MT_PEAKS')}
                                  className={`py-2 px-2 rounded-xl border text-[10.5px] font-display font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                    treeStartMode === 'MT_PEAKS'
                                      ? 'bg-[#F5F1E8] border-[#D97757] text-[#D97757]'
                                      : 'bg-[#F5F1E8]/60 border-[#D8C7B2] text-[#1F1F1C]/75 hover:bg-[#F5F1E8]'
                                  }`}
                                >
                                  <Compass className="w-3.5 h-3.5 shrink-0" />
                                  <span>الذروات الـ 6</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTreeStartMode('ADAM_ROOT')}
                                  className={`py-2 px-2 rounded-xl border text-[10.5px] font-display font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                    treeStartMode === 'ADAM_ROOT'
                                      ? 'bg-[#F5F1E8] border-[#D97757] text-[#D97757]'
                                      : 'bg-[#F5F1E8]/60 border-[#D8C7B2] text-[#1F1F1C]/75 hover:bg-[#F5F1E8]'
                                  }`}
                                >
                                  <Crown className="w-3.5 h-3.5 shrink-0" />
                                  <span>آدم عليه السلام</span>
                                </button>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#D8C7B2]/60">
                                <span className="text-[11px] font-display font-bold text-[#1F1F1C]">
                                  عرض العقد المكودة فقط
                                </span>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={codedOnlyTreeToggle}
                                  onClick={() =>
                                    setCodedOnlyTreeToggle((prev) => !prev)
                                  }
                                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                                    codedOnlyTreeToggle
                                      ? 'bg-[#D97757] border-[#D97757]'
                                      : 'bg-[#E8DED2] border-[#D97757]/45'
                                  }`}
                                >
                                  <span
                                    className={`pointer-events-none inline-block h-3.5 w-3.5 rounded-full bg-[#F5F1E8] shadow-xs transition-transform ${
                                      codedOnlyTreeToggle
                                        ? '-translate-x-4'
                                        : '-translate-x-0.5'
                                    }`}
                                  />
                                </button>
                              </div>
                            </div>

                            {/* Group 3: Node Shape (Matches "شجرتي") */}
                            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2.5">
                              <div className="text-[11px] font-display font-extrabold text-[#D97757]">
                                شكل العُقد في المشجرة
                              </div>
                              <div className="grid grid-cols-3 gap-1.5">
                                {(
                                  [
                                    {
                                      id: 'card' as const,
                                      label: 'بطاقة',
                                      icon: LayoutGrid,
                                    },
                                    {
                                      id: 'circle' as const,
                                      label: 'دائرة',
                                      icon: Circle,
                                    },
                                    {
                                      id: 'leaf' as const,
                                      label: 'ورقة',
                                      icon: Leaf,
                                    },
                                  ] as const
                                ).map((sh) => {
                                  const Icon = sh.icon;
                                  const active = adamNodeShape === sh.id;
                                  return (
                                    <button
                                      key={sh.id}
                                      type="button"
                                      onClick={() => setAdamNodeShape(sh.id)}
                                      className={`py-2 px-2 rounded-xl border text-[11px] font-display font-bold flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                                        active
                                          ? 'bg-[#F5F1E8] border-[#D97757] text-[#D97757]'
                                          : 'bg-[#F5F1E8]/60 border-[#D8C7B2] text-[#1F1F1C]/75 hover:bg-[#F5F1E8]'
                                      }`}
                                    >
                                      <Icon className="w-3.5 h-3.5" />
                                      <span>{sh.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Group 4: Card Density (Matches "شجرتي") */}
                            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2.5">
                              <div className="text-[11px] font-display font-extrabold text-[#D97757]">
                                كثافة عرض البطاقات
                              </div>
                              <div className="grid grid-cols-3 gap-1.5">
                                {(
                                  [
                                    { id: 'detailed' as const, label: 'مفصّل' },
                                    { id: 'balanced' as const, label: 'متوازن' },
                                    { id: 'compact' as const, label: 'مضغوط' },
                                  ] as const
                                ).map((den) => (
                                  <button
                                    key={den.id}
                                    type="button"
                                    onClick={() => setAdamCardDensity(den.id)}
                                    className={`py-2 px-2 rounded-xl border text-[10.5px] font-display font-bold transition-colors cursor-pointer ${
                                      adamCardDensity === den.id
                                        ? 'bg-[#F5F1E8] border-[#D97757] text-[#D97757]'
                                        : 'bg-[#F5F1E8]/60 border-[#D8C7B2] text-[#1F1F1C]/75 hover:bg-[#F5F1E8]'
                                    }`}
                                  >
                                    {den.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Group 5: Connector Style (Matches "شجرتي") */}
                            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2.5">
                              <div className="text-[11px] font-display font-extrabold text-[#D97757]">
                                نمط خطوط الربط النسبي
                              </div>
                              <div className="grid grid-cols-3 gap-1.5">
                                {(
                                  [
                                    {
                                      id: 'orthogonal' as const,
                                      label: 'هندسية',
                                    },
                                    {
                                      id: 'curved' as const,
                                      label: 'منحنية',
                                    },
                                    {
                                      id: 'heritage_branch' as const,
                                      label: 'غصن تراثي',
                                    },
                                  ] as const
                                ).map((cs) => (
                                  <button
                                    key={cs.id}
                                    type="button"
                                    onClick={() => setAdamConnectorStyle(cs.id)}
                                    className={`py-2 px-1.5 rounded-xl border text-[10.5px] font-display font-bold transition-colors cursor-pointer ${
                                      adamConnectorStyle === cs.id
                                        ? 'bg-[#F5F1E8] border-[#D97757] text-[#D97757]'
                                        : 'bg-[#F5F1E8]/60 border-[#D8C7B2] text-[#1F1F1C]/75 hover:bg-[#F5F1E8]'
                                    }`}
                                  >
                                    {cs.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Group 6: Canvas Surface (Matches "شجرتي") */}
                            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2.5">
                              <div className="text-[11px] font-display font-extrabold text-[#D97757]">
                                خلفية مساحة الرسم
                              </div>
                              <div className="grid grid-cols-3 gap-1.5">
                                {(
                                  [
                                    {
                                      id: 'dots' as const,
                                      label: 'شبكة نقطية',
                                    },
                                    {
                                      id: 'parchment' as const,
                                      label: 'رقّ مخطوطة',
                                    },
                                    {
                                      id: 'marble' as const,
                                      label: 'رخامي صافي',
                                    },
                                  ] as const
                                ).map((bg) => (
                                  <button
                                    key={bg.id}
                                    type="button"
                                    onClick={() =>
                                      setAdamCanvasBackground(bg.id)
                                    }
                                    className={`py-2 px-1.5 rounded-xl border text-[10.5px] font-display font-bold transition-colors cursor-pointer ${
                                      adamCanvasBackground === bg.id
                                        ? 'bg-[#F5F1E8] border-[#D97757] text-[#D97757]'
                                        : 'bg-[#F5F1E8]/60 border-[#D8C7B2] text-[#1F1F1C]/75 hover:bg-[#F5F1E8]'
                                    }`}
                                  >
                                    {bg.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </>
                        ) : (
                          <>
                            {/* Museum Themes (Unified with "شجرتي" & "موقعي" — Terracotta border selection, zero checkmarks) */}
                            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2.5">
                              <div className="text-[11px] font-display font-extrabold text-[#D97757] flex items-center gap-1.5">
                                <Palette className="w-3.5 h-3.5" />
                                <span>ثيمات الألوان المتحفية</span>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                {Object.values(TREE_CARD_THEMES).map((th) => {
                                  const active = adamTreeThemeId === th.id;
                                  return (
                                    <button
                                      key={th.id}
                                      type="button"
                                      onClick={() => setAdamTreeThemeId(th.id)}
                                      className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer space-y-1.5 ${
                                        active
                                          ? 'bg-[#F5F1E8] border-2 border-[#D97757] shadow-2xs'
                                          : 'bg-[#F5F1E8]/65 border-[#D8C7B2] hover:border-[#D97757]/55'
                                      }`}
                                    >
                                      <div className="flex items-center gap-1">
                                        {th.swatches.map((hex, sIdx) => (
                                          <span
                                            key={sIdx}
                                            className="w-3.5 h-3.5 rounded-full border border-[#1F1F1C]/15"
                                            style={{ backgroundColor: hex }}
                                          />
                                        ))}
                                      </div>
                                      <div className="text-[11px] font-display font-extrabold text-[#1F1F1C] leading-tight">
                                        {th.label}
                                      </div>
                                      <div className="text-[9.5px] text-[#1F1F1C]/60 leading-tight truncate">
                                        {th.subtitle}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Arabic Fonts (Unified with "شجرتي") */}
                            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2.5">
                              <div className="text-[11px] font-display font-extrabold text-[#D97757] flex items-center gap-1.5">
                                <Type className="w-3.5 h-3.5" />
                                <span>الخط العربي للمشجرة</span>
                              </div>
                              <div className="space-y-1.5">
                                {TREE_ARABIC_FONT_OPTIONS.map((fontOpt) => {
                                  const active = adamTreeFontId === fontOpt.id;
                                  return (
                                    <button
                                      key={fontOpt.id}
                                      type="button"
                                      onClick={() =>
                                        setAdamTreeFontId(fontOpt.id)
                                      }
                                      className={`w-full px-3 py-2 rounded-xl border text-right transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                        active
                                          ? 'bg-[#F5F1E8] border-2 border-[#D97757] text-[#1F1F1C]'
                                          : 'bg-[#F5F1E8]/65 border-[#D8C7B2] text-[#1F1F1C]/80 hover:border-[#D97757]/55'
                                      }`}
                                    >
                                      <span
                                        className="text-xs font-bold"
                                        style={{
                                          fontFamily: fontOpt.cssFamily,
                                        }}
                                      >
                                        {fontOpt.shortLabel}
                                      </span>
                                      <span
                                        className="text-[11px] text-[#1F1F1C]/60"
                                        style={{
                                          fontFamily: fontOpt.cssFamily,
                                        }}
                                      >
                                        شجرة آدم
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Avatar Styles (Unified with "شجرتي" & "عمود نسبي" — Default: juthori_signature) */}
                            <div className="rounded-2xl bg-[#FAF7F2] border border-[#D8C7B2] p-3.5 space-y-2.5">
                              <div className="text-[11px] font-display font-extrabold text-[#D97757]">
                                أنماط الصور الرمزية ({TREE_AVATAR_STYLE_OPTIONS.length} أنماط)
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                {TREE_AVATAR_STYLE_OPTIONS.map((av) => {
                                  const active = adamAvatarStyle === av.id;
                                  const isSignature =
                                    av.id === 'juthori_signature';
                                  return (
                                    <button
                                      key={av.id}
                                      type="button"
                                      onClick={() => setAdamAvatarStyle(av.id)}
                                      title={av.subtitle}
                                      className={`py-2 px-2.5 rounded-xl border text-[10.5px] font-display font-bold text-right transition-colors cursor-pointer ${
                                        isSignature
                                          ? 'col-span-2 flex items-center justify-between gap-2'
                                          : 'truncate'
                                      } ${
                                        active
                                          ? 'bg-[#F5F1E8] border-2 border-[#D97757] text-[#D97757]'
                                          : 'bg-[#F5F1E8]/65 border-[#D8C7B2] text-[#1F1F1C]/80 hover:border-[#D97757]/55'
                                      }`}
                                    >
                                      <span className="truncate">{av.label}</span>
                                      {isSignature && (
                                        <span className="inline-flex items-center shrink-0">
                                          <img
                                            src={
                                              JUTHORI_SIGNATURE_AVATARS.historicalMale
                                            }
                                            alt=""
                                            className="w-5 h-5 rounded-full object-cover border border-[#F5F1E8]"
                                          />
                                          <img
                                            src={
                                              JUTHORI_SIGNATURE_AVATARS.historicalFemale
                                            }
                                            alt=""
                                            className="w-5 h-5 rounded-full object-cover border border-[#F5F1E8] -mr-1.5"
                                          />
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </aside>
                  )}

                  {/* LIVE MUSEUM TREE CANVAS STAGE (EXACT VISUAL CONSISTENCY WITH "شجرتي") */}
                  <div
                    className="flex-1 min-w-0 relative flex flex-col overflow-hidden transition-colors"
                    style={{
                      ...getTreeCanvasBackgroundStyle(
                        activeAdamTreeTheme,
                        adamCanvasBackground
                      ),
                      fontFamily: activeAdamTreeFont.cssFamily,
                    }}
                  >
                    <div
                      ref={adamTreeScrollContainerRef}
                      data-testid="adam-top-down-hierarchical-tree"
                      dir="rtl"
                      onMouseDown={handleAdamTreeMouseDown}
                      className={`w-full flex-1 overflow-auto juthori-canvas-scroll touch-pan-x touch-pan-y px-4 sm:px-6 pt-6 pb-20 ${
                        isAdamTreePanning
                          ? 'cursor-grabbing select-none'
                          : 'cursor-grab'
                      }`}
                    >
                      <div
                        ref={adamTreeContentRef}
                        className="w-max min-w-full"
                        style={{
                          transform:
                            adamCanvasPanOffset.x !== 0 ||
                            adamCanvasPanOffset.y !== 0
                              ? `translate3d(${adamCanvasPanOffset.x}px, ${adamCanvasPanOffset.y}px, 0)`
                              : undefined,
                        }}
                      >
                        <div
                          className={
                            treeLayoutMode === 'VERTICAL'
                              ? 'w-max min-w-full transition-transform origin-top'
                              : 'w-max min-w-full transition-transform origin-top-right'
                          }
                          style={{
                            transform: `scale(${adamZoomPercent / 100})`,
                          }}
                        >
                          {(() => {
                            const topRoots =
                              treeStartMode === 'MT_PEAKS'
                                ? mtSixPeakRoots
                                : adamTopRootNode
                                ? [adamTopRootNode]
                                : [adamGraphNodes[0]].filter(Boolean);

                            const ancestorSet = new Set(
                              selectedNodeAncestorsChain.map((a) => a.node_id)
                            );

                            const stemThicknessClass =
                              adamConnectorStyle === 'heritage_branch'
                                ? 'w-[3px]'
                                : 'w-[1.5px]';
                            const barBorderClass =
                              adamConnectorStyle === 'heritage_branch'
                                ? 'border-t-[3px]'
                                : 'border-t-2';
                            const barRadiusClass =
                              adamConnectorStyle === 'curved'
                                ? 'rounded-t-2xl'
                                : '';

                            const getNodeCardShapeClass = () => {
                              if (adamNodeShape === 'circle') {
                                return adamCardDensity === 'compact'
                                  ? 'rounded-full px-3.5 py-2 min-w-[104px]'
                                  : 'rounded-full px-4 py-2.5 min-w-[126px]';
                              }
                              if (adamNodeShape === 'leaf') {
                                return adamCardDensity === 'compact'
                                  ? 'rounded-tr-3xl rounded-bl-3xl rounded-tl-lg rounded-br-lg px-3.5 py-2 min-w-[110px]'
                                  : 'rounded-tr-3xl rounded-bl-3xl rounded-tl-xl rounded-br-xl px-4 py-2.5 min-w-[132px]';
                              }
                              return adamCardDensity === 'compact'
                                ? 'rounded-xl px-2.5 py-1.5 min-w-[105px]'
                                : adamCardDensity === 'detailed'
                                ? 'rounded-2xl px-4 py-3 min-w-[148px]'
                                : 'rounded-2xl px-3.5 py-2.5 min-w-[128px]';
                            };

                            // MODE 1: VERTICAL TOP-DOWN MUSEUM TREE
                            const renderVerticalTreeBranch = (
                              node: AdamTreeInteractiveNode,
                              depth: number,
                              skippedGenerations: number,
                              visitedPath: Set<string>
                            ): React.ReactNode => {
                              if (
                                !node ||
                                visitedPath.has(node.node_id) ||
                                depth > 50
                              ) {
                                return null;
                              }
                              const nextVisited = new Set(visitedPath);
                              nextVisited.add(node.node_id);

                              const resolvedChildren =
                                getResolvedChildrenForTreeNode(node.node_id);
                              const isExpanded = expandedNodeIds.has(
                                node.node_id
                              );
                              const isSelected =
                                selectedAdamNode?.node_id === node.node_id;
                              const isOnSelectedPath = ancestorSet.has(
                                node.node_id
                              );
                              const visualMeta = getSmartVisualTierMeta(
                                node.arc_code
                              );

                              const cardSurfaceStyle: React.CSSProperties = {
                                backgroundColor: activeAdamTreeTheme.cardFillHex,
                                borderColor: isSelected
                                  ? '#D97757'
                                  : isOnSelectedPath
                                  ? activeAdamTreeTheme.primaryHex
                                  : activeAdamTreeTheme.cardStrokeHex,
                                color: activeAdamTreeTheme.textPrimaryHex,
                              };

                              return (
                                <div
                                  key={node.node_id}
                                  className="flex flex-col items-center select-none"
                                >
                                  {skippedGenerations > 0 && (
                                    <span
                                      className="mb-1 text-[9.5px] px-2 py-0.5 rounded-full border font-bold whitespace-nowrap"
                                      style={{
                                        backgroundColor:
                                          activeAdamTreeTheme.cardFillHex,
                                        borderColor:
                                          activeAdamTreeTheme.cardStrokeHex,
                                        color:
                                          activeAdamTreeTheme.textMutedHex,
                                      }}
                                    >
                                      +{skippedGenerations} جيل
                                    </span>
                                  )}

                                  {/* Museum Node Nameplate Card */}
                                  <div
                                    style={cardSurfaceStyle}
                                    className={`flex flex-col items-center border-2 transition-all shadow-xs hover:shadow-md ${getNodeCardShapeClass()} ${
                                      isSelected
                                        ? 'ring-3 ring-[#D97757]/25 shadow-md -translate-y-0.5'
                                        : ''
                                    }`}
                                  >
                                      <button
                                        id={`adam-tree-node-btn-${node.node_id}`}
                                        type="button"
                                        onClick={() =>
                                          handleSelectTreeNodeInNavigator(node)
                                        }
                                        title={visualMeta.tierTitle}
                                        className="flex flex-col items-center gap-1.5 cursor-pointer text-center"
                                      >
                                        <div
                                          className={`rounded-full overflow-hidden shrink-0 ${
                                            adamCardDensity === 'compact'
                                              ? 'w-8 h-8'
                                              : 'w-10 h-10'
                                          }`}
                                          style={{
                                            boxShadow: `0 0 0 1.5px ${
                                              isSelected
                                                ? '#D97757'
                                                : visualMeta.isCoded
                                                ? activeAdamTreeTheme.primaryHex
                                                : activeAdamTreeTheme.cardStrokeHex
                                            }`,
                                          }}
                                        >
                                          <HeritageNodeAvatar
                                            node={{
                                              name: node.name,
                                              code: node.arc_code,
                                              representation: node.representation,
                                              gender: node.gender,
                                            }}
                                            nodeOrigin="historical"
                                            avatarStyle={adamAvatarStyle}
                                            displayName={node.name}
                                            size={
                                              adamCardDensity === 'compact'
                                                ? 'xs'
                                                : 'sm'
                                            }
                                            className="!w-full !h-full !border-0"
                                          />
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                          <span
                                            className={`${
                                              adamCardDensity === 'compact'
                                                ? 'text-xs'
                                                : 'text-[13px]'
                                            } whitespace-nowrap ${
                                              isSelected || visualMeta.isCoded
                                                ? 'font-extrabold'
                                                : 'font-semibold opacity-85'
                                            }`}
                                            style={{
                                              color:
                                                activeAdamTreeTheme.textPrimaryHex,
                                            }}
                                          >
                                            {node.name}
                                          </span>
                                        </div>

                                      {(visualMeta.isCoded ||
                                        adamCardDensity === 'detailed') && (
                                        <div className="flex items-center justify-center gap-1 flex-wrap">
                                          {visualMeta.isCoded && (
                                            <span
                                              className="text-[9.5px] font-mono px-1.5 py-0.5 rounded-full font-bold border"
                                              style={{
                                                borderColor: `${activeAdamTreeTheme.primaryHex}55`,
                                                color:
                                                  activeAdamTreeTheme.primaryHex,
                                                backgroundColor: `${activeAdamTreeTheme.primaryHex}12`,
                                              }}
                                            >
                                              {visualMeta.code}
                                            </span>
                                          )}
                                          {adamCardDensity === 'detailed' && (
                                            <span
                                              className="text-[9.5px] font-semibold"
                                              style={{
                                                color:
                                                  activeAdamTreeTheme.textMutedHex,
                                              }}
                                            >
                                              {node.representation === 'TRIBE'
                                                ? 'قبيلة'
                                                : node.representation ===
                                                  'FAMILY'
                                                ? 'أسرة'
                                                : node.representation ===
                                                  'ALLIANCE'
                                                ? 'حلف'
                                                : 'فرد'}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </button>

                                    {/* Subtle Museum Expand/Collapse Pill */}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleToggleExpandTreeNode(node.node_id)
                                      }
                                      className="mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all border"
                                      style={{
                                        borderColor: isExpanded
                                          ? `${activeAdamTreeTheme.secondaryHex}75`
                                          : `${activeAdamTreeTheme.cardStrokeHex}80`,
                                        backgroundColor: isExpanded
                                          ? `${activeAdamTreeTheme.secondaryHex}16`
                                          : 'transparent',
                                        color: isExpanded
                                          ? activeAdamTreeTheme.secondaryHex
                                          : activeAdamTreeTheme.textMutedHex,
                                      }}
                                      title={
                                        isExpanded
                                          ? 'طي الأبناء'
                                          : 'فتح الأبناء'
                                      }
                                    >
                                      <span>{isExpanded ? '▴' : '▾'}</span>
                                      {resolvedChildren.length > 0 && (
                                        <span className="font-mono">
                                          {resolvedChildren.length}
                                        </span>
                                      )}
                                    </button>
                                  </div>

                                  {/* Downward Museum Connector + Children Row */}
                                  {isExpanded && resolvedChildren.length > 0 && (
                                    <div className="flex flex-col items-center">
                                      <div
                                        className={`${stemThicknessClass} h-4`}
                                        style={{
                                          backgroundColor:
                                            activeAdamTreeTheme.primaryHex,
                                          opacity: 0.65,
                                        }}
                                      />
                                      <div
                                        className={`flex items-start justify-center ${
                                          adamCardDensity === 'compact'
                                            ? 'gap-2.5'
                                            : 'gap-4'
                                        } pt-2.5 ${barBorderClass} ${barRadiusClass}`}
                                        style={{
                                          borderColor: `${activeAdamTreeTheme.primaryHex}66`,
                                        }}
                                      >
                                        {resolvedChildren.map((childEntry) => (
                                          <div
                                            key={childEntry.node.node_id}
                                            className="flex flex-col items-center"
                                          >
                                            {renderVerticalTreeBranch(
                                              childEntry.node,
                                              depth + 1,
                                              childEntry.skippedGenerations,
                                              nextVisited
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            };

                            // MODE 2: SIDEWAYS HIERARCHICAL MUSEUM TREE
                            const renderSideTreeBranch = (
                              node: AdamTreeInteractiveNode,
                              depth: number,
                              isLastSibling: boolean,
                              skippedGenerations: number,
                              visitedPath: Set<string>
                            ): React.ReactNode => {
                              if (
                                !node ||
                                visitedPath.has(node.node_id) ||
                                depth > 60
                              ) {
                                return null;
                              }
                              const nextVisited = new Set(visitedPath);
                              nextVisited.add(node.node_id);

                              const resolvedChildren =
                                getResolvedChildrenForTreeNode(node.node_id);
                              const hasChildren = resolvedChildren.length > 0;
                              const isExpanded = expandedNodeIds.has(
                                node.node_id
                              );
                              const isSelected =
                                selectedAdamNode?.node_id === node.node_id;
                              const isOnSelectedPath = ancestorSet.has(
                                node.node_id
                              );
                              const visualMeta = getSmartVisualTierMeta(
                                node.arc_code
                              );

                              return (
                                <div key={node.node_id} className="select-none">
                                  <div className="flex items-center gap-1.5 py-1">
                                    {depth > 0 && (
                                      <span
                                        className="font-mono text-xs pl-1 shrink-0"
                                        style={{
                                          color:
                                            activeAdamTreeTheme.textMutedHex,
                                        }}
                                      >
                                        {isLastSibling ? '└─' : '├─'}
                                      </span>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleToggleExpandTreeNode(node.node_id)
                                      }
                                      className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold transition-colors cursor-pointer shrink-0 border"
                                      style={{
                                        backgroundColor: isExpanded
                                          ? `${activeAdamTreeTheme.secondaryHex}18`
                                          : activeAdamTreeTheme.cardFillHex,
                                        borderColor: isExpanded
                                          ? activeAdamTreeTheme.secondaryHex
                                          : activeAdamTreeTheme.cardStrokeHex,
                                        color: isExpanded
                                          ? activeAdamTreeTheme.secondaryHex
                                          : activeAdamTreeTheme.textMutedHex,
                                      }}
                                      title={
                                        isExpanded
                                          ? 'طي الفروع المنحدرة'
                                          : `توسيع الفروع (${resolvedChildren.length})`
                                      }
                                    >
                                      {isExpanded ? '▾' : '▸'}
                                    </button>

                                    <button
                                      id={`adam-tree-node-btn-${node.node_id}`}
                                      type="button"
                                      onClick={() =>
                                        handleSelectTreeNodeInNavigator(node)
                                      }
                                      title={visualMeta.tierTitle}
                                      style={{
                                        backgroundColor:
                                          activeAdamTreeTheme.cardFillHex,
                                        borderColor: isSelected
                                          ? '#D97757'
                                          : isOnSelectedPath
                                          ? activeAdamTreeTheme.primaryHex
                                          : activeAdamTreeTheme.cardStrokeHex,
                                        color:
                                          activeAdamTreeTheme.textPrimaryHex,
                                      }}
                                      className={`group flex flex-wrap items-center gap-2 px-3 py-1.5 text-right transition-all cursor-pointer border-2 shadow-2xs ${
                                        adamNodeShape === 'circle'
                                          ? 'rounded-full'
                                          : adamNodeShape === 'leaf'
                                          ? 'rounded-tr-2xl rounded-bl-2xl rounded-tl-md rounded-br-md'
                                          : 'rounded-xl'
                                      } ${
                                        isSelected
                                          ? 'ring-2 ring-[#D97757]/25 shadow-sm'
                                          : 'hover:shadow-xs'
                                      }`}
                                    >
                                      <div
                                        className="w-7 h-7 rounded-full overflow-hidden shrink-0"
                                        style={{
                                          boxShadow: `0 0 0 1.5px ${
                                            isSelected
                                              ? '#D97757'
                                              : visualMeta.isCoded
                                              ? activeAdamTreeTheme.primaryHex
                                              : activeAdamTreeTheme.cardStrokeHex
                                          }`,
                                        }}
                                      >
                                        <HeritageNodeAvatar
                                          node={{
                                            name: node.name,
                                            code: node.arc_code,
                                            representation: node.representation,
                                            gender: node.gender,
                                          }}
                                          nodeOrigin="historical"
                                          avatarStyle={adamAvatarStyle}
                                          displayName={node.name}
                                          size="xs"
                                          className="!w-full !h-full !border-0"
                                        />
                                      </div>
                                      <span
                                        className={`text-xs ${
                                          isSelected || visualMeta.isCoded
                                            ? 'font-extrabold'
                                            : 'font-semibold opacity-85'
                                        }`}
                                      >
                                        {node.name}
                                      </span>
                                      {visualMeta.isCoded && (
                                        <span
                                          className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border"
                                          style={{
                                            borderColor: `${activeAdamTreeTheme.primaryHex}55`,
                                            color:
                                              activeAdamTreeTheme.primaryHex,
                                            backgroundColor: `${activeAdamTreeTheme.primaryHex}12`,
                                          }}
                                        >
                                          {visualMeta.code}
                                        </span>
                                      )}
                                      {skippedGenerations > 0 && (
                                        <span
                                          className="text-[10px] px-2 py-0.5 rounded-full border font-bold"
                                          style={{
                                            borderColor:
                                              activeAdamTreeTheme.cardStrokeHex,
                                            color:
                                              activeAdamTreeTheme.textMutedHex,
                                          }}
                                        >
                                          +{skippedGenerations} جيل
                                        </span>
                                      )}
                                      {hasChildren && (
                                        <span
                                          className="text-[10px] font-mono"
                                          style={{
                                            color:
                                              activeAdamTreeTheme.textMutedHex,
                                          }}
                                        >
                                          ({resolvedChildren.length})
                                        </span>
                                      )}
                                    </button>
                                  </div>

                                  {hasChildren && isExpanded && (
                                    <div
                                      className="mr-3 pr-3.5 border-r-2 space-y-0.5"
                                      style={{
                                        borderColor: `${activeAdamTreeTheme.primaryHex}55`,
                                      }}
                                    >
                                      {resolvedChildren.map(
                                        (childEntry, cIdx) =>
                                          renderSideTreeBranch(
                                            childEntry.node,
                                            depth + 1,
                                            cIdx ===
                                              resolvedChildren.length - 1,
                                            childEntry.skippedGenerations,
                                            nextVisited
                                          )
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            };

                            if (treeLayoutMode === 'VERTICAL') {
                              return (
                                <div className="flex items-start justify-center gap-6 min-w-max py-3 px-4">
                                  {topRoots.map((rootNode) =>
                                    renderVerticalTreeBranch(
                                      rootNode,
                                      0,
                                      0,
                                      new Set<string>()
                                    )
                                  )}
                                </div>
                              );
                            }

                            return (
                              <div className="space-y-1.5 py-2 px-3">
                                {topRoots.map((rootNode, rIdx) =>
                                  renderSideTreeBranch(
                                    rootNode,
                                    0,
                                    rIdx === topRoots.length - 1,
                                    0,
                                    new Set<string>()
                                  )
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* SMART FLOATING ON-DEMAND NODE INSPECTOR SHEET (NON-BLOCKING RTL LEFT-EDGE DRAWER) */}
              {isNodeInspectorOpen && selectedAdamNode && (
                <aside
                  data-testid="adam-floating-node-inspector"
                  aria-label="بطاقة بيانات وتكويد السجل المختار"
                  className="fixed top-4 bottom-4 left-4 z-[90] w-[min(520px,calc(100vw-2rem))] rounded-3xl bg-[#F5F1E8]/98 backdrop-blur-md border-2 border-[#D8C7B2] shadow-[0_24px_64px_-16px_rgba(31,31,28,0.28)] flex flex-col overflow-hidden"
                >
                  {/* STICKY HEADER: SELECTED NODE IDENTITY, ACTIONS, ANCESTRY TRAIL & QUICK TABS */}
                  <div
                    data-testid="selected-adam-node-warm-header"
                    className="shrink-0 bg-gradient-to-l from-[#F5F1E8] via-[#F5F1E8] to-[#E8DED2]/70 border-b border-[#D8C7B2] px-5 pt-4 pb-3 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 ring-1 ring-[#D8C7B2] shadow-2xs">
                          <HeritageNodeAvatar
                            node={{
                              name: selectedAdamNode.name,
                              code: selectedAdamNode.arc_code,
                              representation: selectedAdamNode.representation,
                              gender: selectedAdamNode.gender,
                            }}
                            nodeOrigin="historical"
                            avatarStyle={adamAvatarStyle}
                            displayName={selectedAdamNode.name}
                            size="md"
                            className="!w-full !h-full !border-0"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-extrabold text-[#D97757] tracking-wide">
                              بطاقة بيانات وتكويد العقدة
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#E8DED2] text-[#1F1F1C] text-[10px] font-bold">
                              {isNodeEditorUnlocked
                                ? 'وضع التحرير مفتوح'
                                : 'وضع القراءة المحمي'}
                            </span>
                          </div>
                          <h3 className="text-lg font-extrabold font-serif text-[#1F1F1C] mt-0.5 truncate">
                            {selectedAdamNode.name}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setIsNodeEditorUnlocked((prev) => !prev)
                          }
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 shadow-2xs ${
                            isNodeEditorUnlocked
                              ? 'bg-[#E8DED2] text-[#1F1F1C] hover:bg-[#D8C7B2]'
                              : 'bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8]'
                          }`}
                          title={
                            isNodeEditorUnlocked
                              ? 'قفل وضع التحرير'
                              : 'فتح تعديل بيانات العقدة'
                          }
                        >
                          <span>
                            {isNodeEditorUnlocked ? '🔒 قفل' : '✏️ تعديل'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setShowAddChildForm(true);
                            setIsNodeInspectorOpen(false);
                          }}
                          className="p-1.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] hover:border-[#D97757] text-[#1F1F1C] cursor-pointer transition-colors"
                          title={`إضافة فرع تحت (${selectedAdamNode.name})`}
                        >
                          <Plus className="w-4 h-4 text-[#D97757]" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsNodeInspectorOpen(false)}
                          className="p-1.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] hover:bg-[#E8DED2] text-[#1F1F1C] cursor-pointer transition-colors"
                          title="إغلاق البطاقة (Esc)"
                          aria-label="إغلاق بطاقة العقدة"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Refined Metadata Badges */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(() => {
                        const vMeta = getSmartVisualTierMeta(
                          selectedAdamNode.arc_code
                        );
                        return vMeta.isCoded ? (
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold ${vMeta.capsuleClass}`}
                          >
                            {vMeta.code}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]/70 text-[11px] font-bold">
                            جد فردي متسلسل
                          </span>
                        );
                      })()}

                      <span className="px-2 py-0.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2]/60 text-[#1F1F1C] text-[11px] font-bold">
                        {selectedAdamNode.representation === 'FAMILY'
                          ? 'أسرة (FAMILY)'
                          : selectedAdamNode.representation === 'TRIBE'
                          ? 'قبيلة (TRIBE)'
                          : selectedAdamNode.representation === 'ALLIANCE'
                          ? 'حلف (ALLIANCE)'
                          : 'فرد (INDIVIDUAL)'}
                      </span>

                      <span className="px-2 py-0.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2] text-[#1F1F1C]/70 font-mono text-[11px] font-bold">
                        ID: {selectedAdamNode.node_id}
                      </span>

                      <span className="px-2 py-0.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2]/50 text-[#1F1F1C]/75 text-[11px] font-semibold">
                        {selectedAdamNode.relation_nature === 'DIRECT'
                          ? 'بن'
                          : 'من'}{' '}
                        <strong className="text-[#1F1F1C]">
                          {selectedParentNodeObj?.name ||
                            selectedAdamNode.parent_name ||
                            'الجذر الأعلى'}
                        </strong>
                      </span>
                    </div>

                    {/* Interactive Clickable Ancestry Breadcrumb Trail */}
                    {selectedNodeAncestorsChain.length > 0 && (
                      <div className="flex items-center gap-1 overflow-x-auto pb-0.5 text-[11px]">
                        <span className="text-[#D97757] font-bold shrink-0">
                          السلسلة:
                        </span>
                        {selectedNodeAncestorsChain.slice(-6).map((anc) => (
                          <React.Fragment key={anc.node_id}>
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectTreeNodeInNavigator(anc)
                              }
                              className="px-2 py-0.5 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2]/80 hover:border-[#D97757] text-[#1F1F1C]/80 hover:text-[#1F1F1C] font-semibold whitespace-nowrap cursor-pointer transition-colors"
                              title={`الانتقال إلى بيانات (${anc.name})`}
                            >
                              {anc.name}
                            </button>
                            <span className="text-[#1F1F1C]/40 shrink-0">/</span>
                          </React.Fragment>
                        ))}
                        <span className="px-2 py-0.5 rounded-lg bg-[#E8DED2] text-[#1F1F1C] font-extrabold whitespace-nowrap">
                          {selectedAdamNode.name}
                        </span>
                      </div>
                    )}

                    {/* Compact Section Switcher */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 bg-[#E8DED2]/60 p-1 rounded-xl border border-[#D8C7B2]/70">
                      {(
                        [
                          { id: 'all', label: 'الكل' },
                          { id: 'identity', label: 'الهوية والتكويد' },
                          { id: 'geo', label: 'الجغرافيا' },
                          { id: 'sources', label: 'المصادر' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setInspectorSectionTab(tab.id)}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer truncate ${
                            inspectorSectionTab === tab.id
                              ? 'bg-[#F5F1E8] text-[#1F1F1C] border border-[#D97757]/60 shadow-2xs'
                              : 'text-[#1F1F1C]/70 hover:text-[#1F1F1C]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* SCROLLABLE 3 STRUCTURED INFORMATION BUNDLES */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                    {/* BUNDLE 1: 📌 الهوية والتكويد الهيكلي */}
                    {(inspectorSectionTab === 'all' ||
                      inspectorSectionTab === 'identity') && (
                      <div className="rounded-2xl border border-[#D8C7B2] bg-[#F5F1E8] p-4 space-y-3">
                        <div className="flex items-center justify-between border-b border-[#D8C7B2]/80 pb-2">
                          <h4 className="text-xs font-extrabold font-serif text-[#1F1F1C]">
                            📌 الحزمة 1: الهوية والتكويد الهيكلي
                          </h4>
                          <span className="text-[10px] text-[#1F1F1C]/65 font-bold">
                            المعرف محمي للقراءة
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1">
                              اسم السجل (name)
                            </label>
                            <input
                              type="text"
                              value={editNodeName}
                              disabled={!isNodeEditorUnlocked}
                              onChange={(e) => setEditNodeName(e.target.value)}
                              className={`w-full px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                                isNodeEditorUnlocked
                                  ? 'border-[#D97757] bg-[#F5F1E8] text-[#1F1F1C]'
                                  : 'border-[#D8C7B2] bg-[#E8DED2]/80 text-[#1F1F1C]/70 cursor-not-allowed'
                              }`}
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1">
                              معرف السجل (ID)
                            </label>
                            <input
                              type="text"
                              value={editNodeId}
                              readOnly
                              disabled
                              className="w-full px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#E8DED2] text-[#1F1F1C]/70 text-xs font-mono font-bold cursor-not-allowed"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1">
                            الكود الهيكلي (Arc Code)
                          </label>
                          <select
                            value={editArcCode}
                            disabled={!isNodeEditorUnlocked}
                            onChange={(e) => {
                              const nextCode = e.target.value;
                              setEditArcCode(nextCode);
                              const conflict =
                                checkArcCodeRepresentationConflict(
                                  nextCode,
                                  editRepresentation
                                );
                              if (conflict.hasConflict) {
                                setEditRepresentation(
                                  conflict.suggestedRepresentation
                                );
                              }
                            }}
                            className={`w-full px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                              isNodeEditorUnlocked
                                ? 'border-[#D97757] bg-[#F5F1E8] text-[#1F1F1C]'
                                : 'border-[#D8C7B2] bg-[#E8DED2]/80 text-[#1F1F1C]/70 cursor-not-allowed'
                            }`}
                          >
                            {ARC_CODE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1">
                              تصنيف العقدة (Representation)
                            </label>
                            <select
                              value={editRepresentation}
                              disabled={!isNodeEditorUnlocked}
                              onChange={(e) =>
                                setEditRepresentation(
                                  e.target
                                    .value as AdamTreeInteractiveNode['representation']
                                )
                              }
                              className={`w-full px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                                isNodeEditorUnlocked
                                  ? 'border-[#D97757] bg-[#F5F1E8] text-[#1F1F1C]'
                                  : 'border-[#D8C7B2] bg-[#E8DED2]/80 text-[#1F1F1C]/70 cursor-not-allowed'
                              }`}
                            >
                              <option value="INDIVIDUAL">
                                INDIVIDUAL — فرد
                              </option>
                              <option value="FAMILY">FAMILY — أسرة</option>
                              <option value="TRIBE">TRIBE — قبيلة</option>
                              <option value="ALLIANCE">ALLIANCE — حلف</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1">
                              طبيعة الرابط بالعقدة الأب
                            </label>
                            <select
                              value={editRelationNature}
                              disabled={!isNodeEditorUnlocked}
                              onChange={(e) =>
                                setEditRelationNature(
                                  e.target
                                    .value as AdamTreeInteractiveNode['relation_nature']
                                )
                              }
                              className={`w-full px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                                isNodeEditorUnlocked
                                  ? 'border-[#D97757] bg-[#F5F1E8] text-[#1F1F1C]'
                                  : 'border-[#D8C7B2] bg-[#E8DED2]/80 text-[#1F1F1C]/70 cursor-not-allowed'
                              }`}
                            >
                              <option value="DIRECT">
                                DIRECT — يظهر &quot;بن&quot;
                              </option>
                              <option value="DIRECT_DESCENDANT">
                                FROM — يظهر &quot;من&quot;
                              </option>
                            </select>
                          </div>
                        </div>

                        {/* Rule 5: Conflict Alert between Arc Code and Representation */}
                        {editorCodingConflict.hasConflict && (
                          <div className="p-3 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[#1F1F1C]">
                              ⚠️ {editorCodingConflict.message}
                            </span>
                            {isNodeEditorUnlocked && (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditRepresentation(
                                    editorCodingConflict.suggestedRepresentation
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg bg-[#D97757] text-[#F5F1E8] text-[10px] font-bold cursor-pointer"
                              >
                                تصحيح تلقائي إلى (
                                {editorCodingConflict.suggestedRepresentation})
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* BUNDLE 2: 🌍 النطاق الجغرافي والفروع الأبناء */}
                    {(inspectorSectionTab === 'all' ||
                      inspectorSectionTab === 'geo') && (
                      <div className="rounded-2xl border border-[#D8C7B2] bg-[#F5F1E8] p-4 space-y-3">
                        <h4 className="text-xs font-extrabold font-serif text-[#1F1F1C] border-b border-[#D8C7B2]/80 pb-2">
                          🌍 الحزمة 2: النطاق الجغرافي والفروع الأبناء
                        </h4>

                        <div>
                          <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1.5">
                            الموطن والانتشار الجغرافي (geo_footprint):
                          </label>
                          <div className="flex flex-wrap items-center gap-1.5 mb-2">
                            {editGeoFootprint
                              .split(/[،,]/)
                              .map((s) => s.trim())
                              .filter(Boolean)
                              .map((tag, tIdx) => (
                                <span
                                  key={tIdx}
                                  className="px-2.5 py-1 rounded-lg bg-[#F5F1E8] border border-[#D8C7B2]/60 text-xs font-bold text-[#D97757] flex items-center gap-1.5"
                                >
                                  <span>📍 {tag}</span>
                                  {isNodeEditorUnlocked && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const remaining = editGeoFootprint
                                          .split(/[،,]/)
                                          .map((s) => s.trim())
                                          .filter(Boolean)
                                          .filter((_, idx) => idx !== tIdx);
                                        setEditGeoFootprint(
                                          remaining.join('، ')
                                        );
                                      }}
                                      className="text-[#D97757] hover:text-[#1F1F1C] font-bold cursor-pointer"
                                      title="حذف الوسم الجغرافي"
                                    >
                                      ×
                                    </button>
                                  )}
                                </span>
                              ))}
                            {editGeoFootprint
                              .split(/[،,]/)
                              .map((s) => s.trim())
                              .filter(Boolean).length === 0 && (
                              <span className="text-[11px] text-[#1F1F1C]/55">
                                لا توجد وسوم جغرافية مسجلة حالياً
                              </span>
                            )}
                          </div>

                          {isNodeEditorUnlocked && (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={newGeoTagInput}
                                onChange={(e) =>
                                  setNewGeoTagInput(e.target.value)
                                }
                                placeholder="أضف دولة أو إقليماً جديداً (مثل: الحجاز، نجد، العراق)..."
                                className="flex-1 px-3 py-1.5 rounded-xl border border-[#D97757] bg-[#F5F1E8] text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const clean = newGeoTagInput.trim();
                                  if (!clean) return;
                                  const current = editGeoFootprint
                                    .split(/[،,]/)
                                    .map((s) => s.trim())
                                    .filter(Boolean);
                                  if (!current.includes(clean)) {
                                    setEditGeoFootprint(
                                      [...current, clean].join('، ')
                                    );
                                  }
                                  setNewGeoTagInput('');
                                }}
                                className="px-3 py-1.5 rounded-xl bg-[#D97757] text-[#F5F1E8] text-xs font-bold cursor-pointer"
                              >
                                + إضافة وسم
                              </button>
                            </div>
                          )}
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1">
                            الفروع والأبناء المرتبطون بالسجل
                            (enriched_branches):
                          </label>
                          <input
                            type="text"
                            value={editEnrichedBranches}
                            disabled={!isNodeEditorUnlocked}
                            onChange={(e) =>
                              setEditEnrichedBranches(e.target.value)
                            }
                            placeholder="فروع العائلة أو البطون المنحدرة (مفصولة بفاصلة)..."
                            className={`w-full px-3 py-2 rounded-xl border text-xs transition-colors ${
                              isNodeEditorUnlocked
                                ? 'border-[#D97757] bg-[#F5F1E8] text-[#1F1F1C]'
                                : 'border-[#D8C7B2] bg-[#E8DED2]/80 text-[#1F1F1C]/70 cursor-not-allowed'
                            }`}
                          />
                        </div>
                      </div>
                    )}

                    {/* BUNDLE 3: 📚 المصادر الموثقة وسجل الإثراء */}
                    {(inspectorSectionTab === 'all' ||
                      inspectorSectionTab === 'sources') && (
                      <div className="rounded-2xl border border-[#D8C7B2] bg-[#F5F1E8] p-4 space-y-3">
                        <h4 className="text-xs font-extrabold font-serif text-[#1F1F1C] border-b border-[#D8C7B2]/80 pb-2">
                          📚 الحزمة 3: المصادر الموثقة وسجل الإثراء
                        </h4>

                        <div>
                          <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1">
                            المراجع التاريخية المعتمدة للعقدة
                            (enriched_sources):
                          </label>
                          <textarea
                            rows={4}
                            value={editEnrichedSources}
                            disabled={!isNodeEditorUnlocked}
                            onChange={(e) =>
                              setEditEnrichedSources(e.target.value)
                            }
                            placeholder="كل مصدر تاريخي موثق في سطر مستقل..."
                            className={`w-full p-3 rounded-xl border text-xs transition-colors ${
                              isNodeEditorUnlocked
                                ? 'border-[#D97757] bg-[#F5F1E8] text-[#1F1F1C]'
                                : 'border-[#D8C7B2] bg-[#E8DED2]/80 text-[#1F1F1C]/70 cursor-not-allowed'
                            }`}
                          />
                        </div>

                        {editEnrichedSources
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean).length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            <span className="block text-[11px] font-bold text-[#1F1F1C]/70">
                              معاينة فورية للمصادر الموثقة (عارض PDF الحي):
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {editEnrichedSources
                                .split('\n')
                                .map((s) => s.trim())
                                .filter(Boolean)
                                .map((srcLine, sIdx) => {
                                  const parsedAdamSrc =
                                    parseAndNormalizeSourceCitation(srcLine);
                                  return (
                                    <button
                                      key={`${srcLine}-${sIdx}`}
                                      type="button"
                                      onClick={() =>
                                        setSourceInspectorState({
                                          isOpen: true,
                                          source: {
                                            alpha_id: `adam-src-${selectedAdamNode.node_id}-${sIdx}`,
                                            record_name: selectedAdamNode.name,
                                            source_book:
                                              parsedAdamSrc.cleanBookTitle,
                                            volume:
                                              parsedAdamSrc.volume || undefined,
                                            page:
                                              parsedAdamSrc.page || undefined,
                                            raw_text: srcLine,
                                            priority_tier:
                                              'PRIORITY_2_GENERAL_BOOK',
                                          },
                                          sourceIndex: sIdx,
                                          ticket: null,
                                          readOnlyPreviewMode: true,
                                          previewFamilyName:
                                            selectedAdamNode.name,
                                        })
                                      }
                                      className="px-2.5 py-1 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D97757]/55 text-[#1F1F1C] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                    >
                                      <BookOpen className="w-3 h-3 text-[#D97757]" />
                                      <span>
                                        {parsedAdamSrc.cleanBookTitle}
                                        {parsedAdamSrc.volume ||
                                        parsedAdamSrc.page
                                          ? ` (${[
                                              parsedAdamSrc.volume
                                                ? `ج${parsedAdamSrc.volume}`
                                                : '',
                                              parsedAdamSrc.page
                                                ? `ص${parsedAdamSrc.page}`
                                                : '',
                                            ]
                                              .filter(Boolean)
                                              .join(' ')})`
                                          : ''}
                                      </span>
                                    </button>
                                  );
                                })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* STICKY FOOTER: SAVE ACTION */}
                  <div className="shrink-0 border-t border-[#D8C7B2] bg-[#F5F1E8] px-5 py-3.5">
                    <button
                      type="button"
                      disabled={!isNodeEditorUnlocked}
                      onClick={handleRequestSaveAdamNodeCoding}
                      className={`w-full py-2.5 px-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all ${
                        isNodeEditorUnlocked
                          ? 'bg-[#D97757] hover:bg-[#D97757]/90 text-[#F5F1E8] cursor-pointer'
                          : 'bg-[#E8DED2] text-[#1F1F1C]/65 cursor-not-allowed'
                      }`}
                    >
                      <Save className="w-4 h-4" />
                      <span>
                        {isNodeEditorUnlocked
                          ? '💾 حفظ التعديلات (يتطلب التأكيد الإلزامي)'
                          : 'اضغط «✏️ تعديل» بالأعلى لفتح الحفظ والتحرير'}
                      </span>
                    </button>
                  </div>
                </aside>
              )}

              {/* 6.4 MANDATORY CONFIRMATION MODAL BEFORE SAVING TO ADAM TREE */}
              {showAdamSaveConfirmModal && selectedAdamNode && (
                <div
                  data-testid="adam-save-mandatory-confirmation-modal"
                  className="fixed inset-0 z-[95] bg-[#1F1F1C]/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
                >
                  <div className="bg-[#F5F1E8] border-2 border-[#D8C7B2] rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
                    <div className="space-y-1.5">
                      <span className="px-3 py-1 rounded-full bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-[11px] font-extrabold inline-block">
                        حماية قاعدة بيانات شجرة آدم المركزية
                      </span>
                      <h4 className="text-base font-extrabold font-serif text-[#1F1F1C] leading-relaxed">
                        ⚠️ تأكيد تحديث قاعدة بيانات شجرة آدم المركزية: هل أنت
                        متأكد من مراجعة واعتماد هذه التعديلات على السجل [
                        {selectedAdamNode.name}]؟
                      </h4>
                    </div>

                    {/* Diff Comparison Table */}
                    <div className="bg-[#F5F1E8] rounded-2xl border border-[#D8C7B2] overflow-x-auto">
                      <div className="min-w-[360px]">
                        <div className="grid grid-cols-3 bg-[#E8DED2] px-3.5 py-2 text-[11px] font-extrabold text-[#1F1F1C]/70 border-b border-[#D8C7B2]">
                          <span>الحقل</span>
                          <span>القيمة السابقة</span>
                          <span>القيمة الجديدة</span>
                        </div>
                      {pendingNodeChangesDiff.length === 0 ? (
                        <div className="p-4 text-xs text-[#1F1F1C]/70 text-center">
                          لم يتم تغيير أي قيمة عن البيانات المسجلة حالياً للسجل (
                          {selectedAdamNode.name}).
                        </div>
                      ) : (
                        <div className="divide-y divide-[#D8C7B2] max-h-60 overflow-y-auto">
                          {pendingNodeChangesDiff.map((diff, dIdx) => (
                            <div
                              key={dIdx}
                              className="grid grid-cols-3 gap-2 px-3.5 py-2.5 text-xs items-center"
                            >
                              <span className="font-bold text-[#1F1F1C]">
                                {diff.fieldLabel}
                              </span>
                              <span className="text-[#1F1F1C]/70 line-through break-words">
                                {diff.oldValue}
                              </span>
                              <span className="font-extrabold text-[#D97757] break-words">
                                {diff.newValue}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowAdamSaveConfirmModal(false)}
                        className="px-4 py-2.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] hover:bg-[#E8DED2] text-[#1F1F1C] text-xs font-bold cursor-pointer transition-all"
                      >
                        ❌ إلغاء وتراجع
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmAndSaveAdamNodeCoding}
                        className="px-5 py-2.5 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-extrabold cursor-pointer shadow-sm transition-all"
                      >
                        ✅ نعم، اعتمد التعديل النهائي
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================
            SUB-TAB 4: 🔗 الربط والسحب والإفلات (DRAG & DROP LINKING WORKBENCH)
        =================================================================== */}
        {activeSubTab === 'drag_drop_linker' && (
          <div className="bg-[#F5F1E8] rounded-3xl border border-[#D8C7B2]/90 p-6 shadow-xs space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D8C7B2] pb-4">
              <div>
                <h2 className="text-base font-bold font-serif text-[#1F1F1C]">
                  🔗 طاولة السحب والإفلات لربط عُقد التذاكر بشجرة آدم
                </h2>
                <p className="text-xs text-[#1F1F1C]/70">
                  اسحب العقد المستخرجة (FE0 / B2 / B0) من التذكرة المختارة وأفلتها في منطقة الربط الهيكلي بشجرة آدم
                </p>
              </div>

              <select
                value={selectedTicket?.id || ''}
                onChange={(e) => {
                  setSelectedTicketId(e.target.value);
                  setDroppedNodes([]);
                }}
                className="px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#F5F1E8] text-xs font-bold"
              >
                {tickets.map((t, tIdx) => (
                  <option key={`${t.id}-${t.firestoreDocId || tIdx}`} value={t.id}>
                    {t.id} — {t.familyName} ({t.subRootName} ⬅️{' '}
                    {t.motherTribeName})
                  </option>
                ))}
              </select>
            </div>

            {selectedTicket && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* DRAGGABLE SOURCE NODES */}
                <div className="p-5 rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-[#1F1F1C]">
                      1. العقد المستخرجة من تذكرة ({selectedTicket.familyName}):
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setDroppedNodes(selectedTicket.extractedNodes)
                      }
                      className="text-xs font-bold text-[#D97757] hover:underline cursor-pointer"
                    >
                      نقل جميع العقد دفعة واحدة ⬅️
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {selectedTicket.extractedNodes.map((node) => (
                      <div
                        key={node.id}
                        draggable
                        onDragStart={(e) => handleDragStartNode(e, node)}
                        className="p-3.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] hover:border-[#D97757] shadow-2xs flex items-center justify-between cursor-grab active:cursor-grabbing"
                      >
                        <div className="flex items-center gap-2.5">
                          <GripVertical className="w-4 h-4 text-[#1F1F1C]/55" />
                          <span className="px-2 py-0.5 rounded bg-[#E8DED2] text-[#1F1F1C] font-mono text-[10px] font-bold">
                            {node.nodeCode}
                          </span>
                          <span className="text-xs font-bold text-[#1F1F1C]">
                            {node.name}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#1F1F1C]/70">
                          {node.region}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* DROP TARGET ZONE */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingOverDropzone(true);
                  }}
                  onDragLeave={() => setIsDraggingOverDropzone(false)}
                  onDrop={handleDropIntoAdamZone}
                  className={`p-5 rounded-2xl border-2 border-dashed transition-all space-y-4 ${
                    isDraggingOverDropzone
                      ? 'border-[#D97757] bg-[#F5F1E8]/70'
                      : 'border-[#D8C7B2] bg-[#F5F1E8]'
                  }`}
                >
                  <h3 className="text-xs font-bold text-[#1F1F1C]">
                    2. منطقة الإسقاط والربط مع شجرة آدم (ADAM_MASTER_TREE):
                  </h3>

                  <div>
                    <label className="block text-[11px] font-bold text-[#1F1F1C]/70 mb-1">
                      نقطة الالتقاء المكتشفة آلياً في شجرة آدم (suggested_adam_bridge_for_researcher):
                    </label>
                    <select
                      value={selectedAdamTargetChain}
                      onChange={(e) =>
                        setSelectedAdamTargetChain(e.target.value)
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#D8C7B2] bg-[#F5F1E8] text-xs font-bold"
                    >
                      {selectedTicket.suggestedAdamBridge && (
                        <option
                          value={`${selectedTicket.suggestedAdamBridge.adam_node_id}: ${selectedTicket.suggestedAdamBridge.adam_chain_preview}`}
                        >
                          {selectedTicket.suggestedAdamBridge.adam_node_id}:{' '}
                          {
                            selectedTicket.suggestedAdamBridge
                              .adam_chain_preview
                          }{' '}
                          (مكتشف آلياً ✓)
                        </option>
                      )}
                      <option value="#8911: لأم ⬅️ عمرو ⬅️ طريف ⬅️ عمرو ⬅️ ثمامة ⬅️ مالك ⬅️ جدعاء ⬅️ ذهل">
                        #8911: لأم ⬅️ عمرو ⬅️ طريف ⬅️ عمرو ⬅️ ثمامة ⬅️ مالك ⬅️ جدعاء ⬅️ ذهل (بني لام — طيء)
                      </option>
                      <option value="#9420: جعفر الطيار ⬅️ أبي طالب ⬅️ عبد المطلب ⬅️ هاشم ⬅️ عبد مناف ⬅️ قصي">
                        #9420: جعفر الطيار ⬅️ أبي طالب ⬅️ عبد المطلب ⬅️ هاشم ⬅️ عبد مناف ⬅️ قصي (آل الطيار)
                      </option>
                      <option value="تميم ⬅️ مضر ⬅️ عدنان ⬅️ إسماعيل ⬅️ إبراهيم ⬅️ آدم">
                        تميم ⬅️ مضر ⬅️ عدنان ⬅️ إسماعيل ⬅️ إبراهيم ⬅️ آدم
                      </option>
                      <option value="مذحج (مالك) ⬅️ كهلان ⬅️ سبأ ⬅️ قحطان ⬅️ آدم">
                        مذحج (مالك) ⬅️ كهلان ⬅️ سبأ ⬅️ قحطان ⬅️ آدم
                      </option>
                      <option value="عنزة ⬅️ أسد ⬅️ ربيعة ⬅️ نزار ⬅️ معد ⬅️ عدنان ⬅️ آدم">
                        عنزة ⬅️ أسد ⬅️ ربيعة ⬅️ نزار ⬅️ معد ⬅️ عدنان ⬅️ آدم
                      </option>
                    </select>
                  </div>

                  {droppedNodes.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#1F1F1C]/70">
                      اسحب العقد من اليمين وأفلتها هنا لمعاينة السلسلة المتصلة قبل الاعتماد
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-1.5 p-3 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2]">
                        {droppedNodes.map((n) => (
                          <span
                            key={n.id}
                            className="px-2.5 py-1 rounded-lg bg-[#E8DED2] text-[#1F1F1C] text-xs font-bold"
                          >
                            {n.name} ({n.nodeCode}) ⬅️
                          </span>
                        ))}
                        <span className="px-2.5 py-1 rounded-lg bg-[#E8DED2] border border-[#D8C7B2] text-[#D97757] text-xs font-bold">
                          {selectedAdamTargetChain}
                        </span>
                      </div>

                      <label className="flex items-center gap-2 text-xs font-bold text-[#1F1F1C]/70 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={approveSourcesChecked}
                          onChange={(e) =>
                            setApproveSourcesChecked(e.target.checked)
                          }
                          className="w-4 h-4 accent-[#D97757]"
                        />
                        <span>
                          اعتماد وإرفاق كافة المصادر والروايات الموثقة في سجل العائلة
                        </span>
                      </label>

                      <button
                        type="button"
                        onClick={() =>
                          handleActionAApproveAndLinkToAdam(selectedTicket)
                        }
                        className="w-full py-3 rounded-xl bg-[#D97757] hover:bg-[#C46546] text-[#F5F1E8] text-xs font-bold cursor-pointer shadow-xs"
                      >
                        ✅ اعتماد الدمج النهائي في شجرة آدم وإقفال التذكرة
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

      </div>

      {/* IN-PAGE HYBRID AWS S3 SOURCE READER & AUTO-HIGHLIGHTER DRAWER */}
      <ResearchSourceInspectorDrawer
        isOpen={sourceInspectorState.isOpen}
        onClose={() =>
          setSourceInspectorState((prev) => ({ ...prev, isOpen: false }))
        }
        source={sourceInspectorState.source}
        sourceIndex={sourceInspectorState.sourceIndex}
        readOnlyPreviewMode={Boolean(sourceInspectorState.readOnlyPreviewMode)}
        openLake3NoteCardInitially={Boolean(
          sourceInspectorState.openLake3NoteCardInitially
        )}
        onLake3FindingSaved={({ submittedToSovereign }) => {
          showToast(
            submittedToSovereign
              ? '👑 تم حفظ التقييد في بحيرة المشاريع (Lake 3) ورفع المقترح إلى غرفة التصديق السيادي'
              : '💾 تم حفظ التقييد البحثي في بحيرة المشاريع (Lake 3) بنجاح'
          );
        }}
        ticketContext={{
          ticketId: sourceInspectorState.ticket?.id || '',
          familyName:
            sourceInspectorState.ticket?.familyName ||
            sourceInspectorState.previewFamilyName ||
            '',
          branchName: sourceInspectorState.ticket?.subRootName,
          motherTribe: sourceInspectorState.ticket?.motherTribeName,
          locationLabel: sourceInspectorState.ticket?.locationLabel,
          clientName: sourceInspectorState.ticket?.clientName,
          userId: sourceInspectorState.ticket?.userId,
          adamNodeId: sourceInspectorState.ticket?.adamNodeId,
          suggestedAdamTargetName:
            sourceInspectorState.ticket?.suggestedAdamTarget?.entryNodeName ||
            sourceInspectorState.ticket?.motherTribeName,
          projectName: 'مرصد بحوث جذوري',
        }}
        sourceLinksMap={masterSourceLinksMap}
        onSourceLinkSaved={(rec) => {
          setMasterSourceLinksMap((prev) => ({
            ...prev,
            [rec.normalizedTitleKey]: rec,
          }));
        }}
        onCitationRebound={(rebound) => {
          setSourceInspectorState((prev) => {
            if (!prev.source) return prev;
            const updatedSource = {
              ...prev.source,
              resource_id: rebound.target_resource_id,
              source_book: rebound.target_book_title,
              volume:
                rebound.target_volume !== undefined &&
                rebound.target_volume !== null
                  ? String(rebound.target_volume)
                  : prev.source.volume,
              page:
                rebound.target_page !== undefined &&
                rebound.target_page !== null
                  ? String(rebound.target_page)
                  : prev.source.page,
            };
            return {
              ...prev,
              source: updatedSource,
            };
          });
        }}
        isManager={isResearchManagerOrAdmin}
        activeStaffName={activeStaffMember?.name || 'مدير البحوث'}
        isPrimarySource={
          Boolean(sourceInspectorState.ticket) &&
          (primarySourceIndexByTicket[sourceInspectorState.ticket!.id] ?? 0) ===
            sourceInspectorState.sourceIndex
        }
        onApproveAsPrimary={() => {
          if (sourceInspectorState.ticket && sourceInspectorState.source) {
            handleSetPrimaryNarrativeForTicket(
              sourceInspectorState.ticket,
              sourceInspectorState.sourceIndex,
              sourceInspectorState.source
            );
          }
        }}
        onQuoteToKashafi={async ({ source, excerptText }) => {
          if (sourceInspectorState.ticket) {
            await handleQuickQuoteSourceToKashafi(
              sourceInspectorState.ticket,
              source,
              excerptText
            );
          }
        }}
        isSendingToKashafi={isSendingKashafiQuote}
      />

      {/* IN-PAGE EMBEDDED ADAM TREE RADAR & VISUAL DIFF DRAWER */}
      <EmbeddedAdamTreeDiffDrawer
        isOpen={adamDiffDrawerState.isOpen}
        onClose={() =>
          setAdamDiffDrawerState((prev) => ({ ...prev, isOpen: false }))
        }
        queriedName={adamDiffDrawerState.queriedName}
        allAdamNodes={adamGraphNodes}
        initialMatchedNode={adamDiffDrawerState.matchedNode}
        proposedChainNames={
          adamDiffDrawerState.ticket
            ? getLivePreviewNodesForTicket(adamDiffDrawerState.ticket).map(
                (n) => n.name
              )
            : []
        }
        ticketFamilyName={adamDiffDrawerState.ticket?.familyName || ''}
        ticketLocationLabel={adamDiffDrawerState.ticket?.locationLabel}
        onSelectJunctionNode={(node, chainPreview) => {
          if (!adamDiffDrawerState.ticket) return;
          const tId = adamDiffDrawerState.ticket.id;
          setAppliedAdamBridgeByTicket((prev) => ({
            ...prev,
            [tId]: chainPreview,
          }));
          showToast(
            `✓ تم اعتماد العقدة «${node.name}» كنقطة التقاء في شجرة آدم للتذكرة`
          );
        }}
      />
    </div>
  );
};
