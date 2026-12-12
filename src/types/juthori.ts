export enum AccountLegalType {
  Individual = 'individual',
  RecordKeeper = 'record_keeper',
}

export enum DashboardStateMode {
  State2MatchedUnpaid = 'state2_matched_unpaid',
  State1Paid5Basic = 'state1_paid_5_basic',
  State3Unmatched = 'state3_unmatched',
  AnnualVip = 'vip_annual',
}

export enum DashboardTab {
  Home = 'home',
  Lineage = 'lineage',
  MyTree = 'my_tree',
  MyVault = 'my_vault',
  MyExplorer = 'my_explorer',
  MySite = 'my_site',
  MyCommunity = 'my_community',
  ResearchTickets = 'research_tickets',
  Wallet = 'wallet',
}

export interface ArabCountryInfo {
  code: string;
  name: string;
  capital: string;
  regionLabel: string;
  slogan: string;
  heritageNote: string;
  heroImageUrl: string;
}

export interface SilentGeoMetadata {
  ip: string;
  ip_country: string;
  ip_country_code: string;
  ip_city: string;
  captured_at: string;
}

export interface RegistrationFormState {
  accountType: AccountLegalType;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  originCountry: string;
  originRegion?: string;
  tribeName: string;
  branchName: string;
  email: string;
  password: string;
  agreedToTerms: boolean;
}

export type HistoricalEraType =
  | 'contemporary'
  | 'late_families'
  | 'tribes_alliances'
  | 'ancient_kingdoms'
  | 'prophets_origins';

export type NodeRepresentation = 'INDIVIDUAL' | 'FAMILY' | 'TRIBE' | 'ALLIANCE';

export type Neo4jRelationType =
  | 'DIRECT_CHILD_OF'
  | 'DESCENDED_FROM'
  | 'DIRECT_DESCENDANT';

export type Neo4jRelationNature = 'DIRECT' | 'INDIRECT';

export type SpineConnectorLabel = 'بن (سليل مباشر)' | 'من (سليل غير مباشر)';

export interface UpperAncestorNode {
  id: string;
  orderNumber: number; // Sequential layer index (1..N), shown only in Researcher Studio
  name: string;
  code?: string; // Internal structural code (FE0, B2, B0, MM, etc.) — shown only in Researcher Studio
  rankLabel: string;
  isCodedStation: boolean; // True for coded stations, false for intermediate ancestors
  capsuleId?: string; // Intermediate ancestor group ID ('cap-1' .. 'cap-8') if uncoded
  eraNote?: string;
  region?: string;
  image_url?: string;
  avatar_url?: string;
  historicalEra?: HistoricalEraType;
  dataLakeSource?: 'adam_tree' | 'alpha_projects';
  representation?: NodeRepresentation;
  relation_type?: Neo4jRelationType;
  relation_nature?: Neo4jRelationNature;
  gender?: 'M' | 'F' | 'male' | 'female';
}

export interface AncestorCapsule {
  id: string;
  number: number;
  title: string; // حلقات الأجداد الوسيطين
  betweenFromOrder: number;
  betweenToOrder: number;
  betweenLabel: string;
  priceUsd: number;
  ancestors: UpperAncestorNode[];
}

export type AlphaPriorityTier =
  | 'PRIORITY_1_COUNTRY_BOOK'
  | 'PRIORITY_2_GENERAL_BOOK';

export interface ParsedOtherSourceLead {
  raw_citation: string;
  extracted_book_title: string;
  extracted_volume?: string | null;
  extracted_page?: string | null;
  linked_alpha_id: string;
  linked_record_name: string;
  verification_status: 'RAW_UNVERIFIED_LEAD' | 'VERIFIED_ADDON_SOURCE';
  adam_prime_source_id?: string;
  canonical_title?: string;
  author?: string;
  addon_unlock_price_usd?: number;
  formatted_verified_addon?: string;
  adam_prime_sync_status?: 'SYNCED_UNIFIED_ID';
  researcher_notes?: string;
  verified_at?: string;
}

export interface AdamPrimeRegistrySourceItem {
  source_id: string;
  title: string;
  canonical_title?: string;
  author?: string;
  country_scope?: string;
  adam_prime_synced?: boolean;
  origin_system?: string;
  volume?: string;
  page?: string;
  adam_prime_sync_status?: 'SYNCED_UNIFIED_ID';
}

export interface VerifiedAddonSourceItem {
  id?: string;
  source_id: string;
  canonical_title: string;
  author?: string;
  volume: string;
  page: string;
  attached_to_node: string;
  linked_alpha_id?: string;
  linked_record_name?: string;
  raw_citation?: string;
  family_name?: string;
  addon_unlock_price_usd: number;
  adam_prime_sync_status: 'SYNCED_UNIFIED_ID';
  formatted_verified_addon: string;
  verification_status: 'VERIFIED_ADDON_SOURCE';
  researcher_notes?: string;
  verified_at?: string;
}

export type LocalityMatchStatus =
  | 'EXPLICIT_LOCALITY_MATCH'
  | 'EXPLICIT_COUNTRY_MATCH'
  | 'UNSPECIFIED_NON_CONFLICTING_LOCALITY';

export interface CorroboratingAlphaEvidence {
  alpha_id: string;
  record_name: string;
  source_book: string;
  page?: string | null;
  volume?: string | null;
  lineage_ancestors?: string | null;
  child_branches?: string | null;
  locations?: string | null;
  notables?: string | null;
  priority_tier: AlphaPriorityTier;
  is_consensus_winner?: boolean;
  consensus_badge?: string;
  source_lake?: string | null;
  other_sources?: string | null;
  parsed_other_sources?: ParsedOtherSourceLead[];
  verified_addon_sources?: VerifiedAddonSourceItem[];
  data_lake_badge?: string | null;
  locality_match_status?: LocalityMatchStatus;
  locality_status_badge?: string | null;
  url?: string;
  source_url?: string;
  file_url?: string;
  s3_url?: string;
  download_url?: string;
  pdf_url?: string;
  book_url?: string;
  raw_text?: string;
  resource_id?: string | number | null;
  dig_id?: string | number | null;
  project_title?: string | null;
}

export interface SuggestedAdamBridgeForResearcher {
  matched_station_name: string;
  adam_node_id: string;
  adam_node_name: string;
  adam_chain_preview: string;
  confidence_label?: string;
}

export interface Lake3UnlinkedProjectRecord {
  record_id: string;
  project_source: string;
  family_or_tribe_name: string;
  snippet: string;
  locations?: string;
  notes?: string;
}

export interface BackgroundResearcherTicketPayload {
  ticket_id: string;
  ticket_type: string;
  priority: string;
  sources_count: number;
  description_ar: string;
}

export interface BlindDisambiguationOption {
  id: 'option_a' | 'option_b' | 'option_c';
  choice_id?: string;
  badge: string;
  title: string;
  subtitle_ar?: string;
  originTribeLabel?: string; // Stage 1 short origin/tribe label without intermediate chain spoilers (e.g. "بني لام", "بنو سعيد")
  geographicScope: string; // Stage 2 geographic localities (e.g. "العمارة / ميسان / واسط", "سوق الشيوخ / المنتفق / ذي قار")
  nearBranchHint: string;
  isConsensusWinner?: boolean;
  consensusBadge?: string; // e.g. "توافق (3) مصادر"
  sourcesCount?: number;
  is_story_continue?: boolean;
  is_escalate?: boolean;
  contributingSources?: CorroboratingAlphaEvidence[];
}

export interface StorytellingDisambiguationOption {
  choice_id: string;
  title: string;
  subtitle_ar?: string;
  consensus_badge?: string;
  badge?: string;
  origin_tribe_label?: string;
  geographic_scope?: string;
  sources_count?: number;
  is_story_continue?: boolean;
  is_escalate?: boolean;
  is_consensus_winner?: boolean;
  contributing_sources?: CorroboratingAlphaEvidence[];
}

export interface StorytellingDisambiguationModal {
  stage?: string;
  chapter_badge?: string;
  step_number?: number;
  total_steps?: number;
  candidates_count?: number;
  title?: string;
  question_ar?: string;
  subtitle_ar?: string;
  options: StorytellingDisambiguationOption[];
}

export interface StorytellingChoiceHistoryEntry {
  step_number: number;
  stage?: string;
  chapter_badge?: string;
  choice_id: string;
  choice_title: string;
  choice_subtitle?: string;
  chosen_at: string;
}

export interface ConsensusClusterGroup {
  clusterId: string;
  originTribeLabel: string;
  geographicScope: string;
  isConsensusWinner: boolean;
  sourcesCount: number;
  sharedNodes: string[];
  records: CorroboratingAlphaEvidence[];
  rootPreviewLabel: string;
  fullChainNodes: string[];
  hasExplicitLocalityMatch?: boolean;
  isUnspecifiedLocalityOnly?: boolean;
  localityStatusBadge?: string;
}

export interface CheckoutOrderRequest {
  id: string;
  type:
    | 'unlock_root_5'
    | 'upgrade_vip_60'
    | 'upgrade_basic'
    | 'upgrade_premium'
    | 'unlock_capsule'
    | 'unlock_all_capsules_12'
    | 'wallet_topup';
  title: string;
  subtitle: string;
  amountUsd: number;
  allowWalletPayment: boolean;
  capsuleId?: string;
  bonusWalletUsd?: number;
  targetPlanId?: 'basic' | 'premium';
  billingCycle?: 'monthly' | 'annual';
}

export interface LineageSearchResult {
  matched: boolean;
  engineSource: 'live_german_engine' | 'neo4j_verified_graph';
  primary_source_of_truth?:
    | 'ADAM_MASTER_TREE'
    | 'ALPHA_PROJECTS_MULTI_SOURCE_AGGREGATED'
    | 'DISAMBIGUATION_REQUIRED'
    | 'UNMATCHED_P1_TICKET';
  priorityTierMatched?:
    | 'TIER_1_ADAM_MASTER_TREE'
    | 'TIER_2_PRIORITY_1_COUNTRY_BOOK'
    | 'TIER_3_PRIORITY_2_GENERAL_BOOK'
    | 'TIER_4_UNMATCHED';
  clientName: string;
  fatherName: string;
  grandfatherName: string;
  familyName: string;
  familyCode: string;
  adamNodeId?: string;
  originCountry: string;
  originRegion?: string;
  resolvedGeoOntologyLabel?: string;
  inferred_client_countries?: string[];
  matched_location?: string;
  enrichedLocations?: string[];
  sibling_branches_in_record?: string[];
  siblingBranches?: string[];
  siblingBranchesLabel?: string;
  notables_in_record?: string[];
  rootBranchName: string;
  rootBranchCode: string;
  rootTribeName: string;
  rootTribeCode: string;
  rootSummaryLabel: string;
  upperAncestors: UpperAncestorNode[];
  adamSpineNodes: UpperAncestorNode[];
  /** Strict single-path available lineage from server (`chain_nodes` / `client_full_available_lineage`) for customer UI — never stitched */
  client_full_available_lineage?: UpperAncestorNode[];
  /** Explicit Adam Tree connection status from server (`CONNECTED_TO_ADAM` vs `PENDING_ADAM_BRIDGE`) */
  adam_link_status?: 'CONNECTED_TO_ADAM' | 'PENDING_ADAM_BRIDGE' | string;
  full_stitched_lineage_for_researcher?: UpperAncestorNode[];
  suggested_adam_bridge_for_researcher?: SuggestedAdamBridgeForResearcher;
  lake3_unlinked_projects_for_researcher?: Lake3UnlinkedProjectRecord[];
  ai_research_hypotheses?: string[];
  capsules: AncestorCapsule[];
  requiresBlindDisambiguation: boolean;
  disambiguation_stage?: string;
  disambiguation_modal?: StorytellingDisambiguationModal;
  storytellingChoiceHistory?: StorytellingChoiceHistoryEntry[];
  disambiguationOptions: BlindDisambiguationOption[];
  optionAResultOverride?: Partial<LineageSearchResult>;
  optionBResultOverride?: Partial<LineageSearchResult>;
  optionCResultOverride?: Partial<LineageSearchResult>;
  consensusClusterGroups?: ConsensusClusterGroup[];
  autoEscalatedMultiPathReason?: string;
  disambiguationPathsSummaryForTicket?: string;
  isAlphaOnlyBeforeMerge?: boolean;
  isAlphaMergedIntoAdam?: boolean;
  isAdamNodeEnrichedWithAlpha?: boolean;
  alphaParallelSource?: string;
  alphaBackgroundTicketCode?: string;
  verifiedSourceCitation: string;
  verified_sources?: string[];
  secondarySources: string[];
  alpha_evidence?: CorroboratingAlphaEvidence[];
  corroborating_alpha_evidence_for_researcher?: CorroboratingAlphaEvidence[];
  verifiedAddonSources?: VerifiedAddonSourceItem[];
  background_researcher_ticket?: BackgroundResearcherTicketPayload;
  query_time_ms?: number;
  historicalRegion: string;
  conflictingNarrativesNote: string;
  confidenceLabel: string;
  recommendedInitialState: DashboardStateMode;
  /** Round 1 silent matching classification (Outcome A / B / C) for onboarding & My Space */
  round1Outcome?: Round1MatchOutcome;
  /** Internal Round 1 criteria & candidate snapshot saved for researcher cockpit (never shown verbatim to customer) */
  round1Snapshot?: Round1InternalSnapshot;
  /** Scenario A user confirmation status for verified lineage connection */
  lineageConfirmationStatus?: LineageConfirmationStatus;
  /** Scenario B Round 2 narrowing answers provided by user after upgrade */
  round2Answers?: Round2NarrowingAnswers;
  /** ISO timestamp when a silent internal review ticket was opened for researchers */
  silentReviewRequestedAt?: string;
}

export type Round1MatchOutcome =
  | 'verified_match'
  | 'potential_match'
  | 'no_reliable_match';

export type LineageConfirmationStatus =
  | 'pending'
  | 'confirmed_by_user'
  | 'disputed_by_user';

export type SilentInternalTicketCaseType =
  | 'A_DISPUTED'
  | 'B_UNRESOLVED'
  | 'C_NO_RELIABLE_MATCH';

export interface Round2NarrowingAnswers {
  highestKnownAncestor?: string;
  preciseOriginLocality?: string;
  familyBranchOrSubtribe?: string;
  alternateFamilyName?: string;
  submittedAt?: string;
}

export interface Round1InternalSnapshot {
  outcome: Round1MatchOutcome;
  evaluatedAt: string;
  familyName: string;
  fatherName?: string;
  originCountry?: string;
  originRegion?: string;
  tribeName?: string;
  branchName?: string;
  candidateRootTribe?: string;
  candidateRootBranch?: string;
  sourcesCount?: number;
  requiresDisambiguation?: boolean;
  candidatePathsSummary?: string;
}

export type KashafiDiscoveryClueType =
  | 'old_epithet'
  | 'migration_town'
  | 'oral_tradition';

export interface KashafiDiscoveryClue {
  id: string;
  clueType: KashafiDiscoveryClueType;
  clueTypeLabelAr: string;
  content: string;
  createdAt: string;
}

export interface SilentInternalResearchTicketDossier {
  caseOriginType: SilentInternalTicketCaseType;
  caseOriginLabelAr: string;
  createdAt: string;
  originalUserData: {
    fullName: string;
    firstName: string;
    fatherName?: string;
    grandfatherName?: string;
    familyName: string;
    email: string;
    phone?: string;
    originCountry?: string;
    originRegion?: string;
    tribeName?: string;
    branchName?: string;
  };
  round2Answers?: Round2NarrowingAnswers;
  round1Summary: {
    outcome: Round1MatchOutcome;
    evaluatedAt?: string;
    candidateRootTribe?: string;
    candidateRootBranch?: string;
    sourcesCount?: number;
    requiresDisambiguation?: boolean;
    summaryLabel?: string;
  };
  testedMatchingCriteria: string[];
  userTreeSummary: {
    totalNodes: number;
    directLineNames: string[];
    sampleNames: string[];
  };
  candidateRootsAndHits: Array<{
    rootTribe?: string;
    rootBranch?: string;
    geographicScope?: string;
    sourcesCount?: number;
    citation?: string;
  }>;
  disputedCandidateLabel?: string;
  kashafiDiscoveryClues?: KashafiDiscoveryClue[];
}

export type MembershipTierGovernanceKey =
  | 'free'
  | 'basic_5usd'
  | 'annual_vip'
  | 'registrar';

export type StructuredWalletTxType =
  | 'TOPUP'
  | 'PURCHASE_ROOT_5USD'
  | 'UNLOCK_CAPSULE'
  | 'UPGRADE_ANNUAL_VIP'
  | 'UPGRADE_REGISTRAR'
  | 'REFERRAL_REWARD';

export type WalletTransactionStatus = 'COMPLETED' | 'PENDING' | 'FAILED';

export interface DashboardAccessCapabilities {
  subscriptionPlan: 'free' | 'basic' | 'premium';
  isVip: boolean;
  isMatched: boolean;
  isRootUnlocked: boolean;
  areUpperAncestorsUnlocked: boolean;
  showFifthBridgeNode: boolean;
  arePremiumTabsUnlocked: boolean;
  canUseKashafi: boolean;
  hasDirectCustomerSupport: boolean;
  canExportHighResTree: boolean;
  canAccessTreeDirectly: boolean;
  requiresCharterUpgradeForTree: boolean;
  tierHeaderTitle: string;
  membershipTierKey: MembershipTierGovernanceKey;
  maxTreeMembers: number;
  maxVaultDocuments: number | null;
  canPublishPublicSite: boolean;
  canInviteFamilyContributors: boolean;
  hasRegistrarBadge: boolean;
  hasPriorityResearchObservatory: boolean;
}

export interface CartItem {
  id: 'root_5_usd' | 'vip_annual_60_usd' | 'vip_annual_49_usd' | 'all_capsules_12_usd';
  title: string;
  subtitle: string;
  priceUsd: number;
  billingLabel: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  unread: boolean;
  actionType?: 'unlock_5' | 'upgrade_vip' | 'open_tree';
}

export interface ActivityLogEntry {
  id: string;
  action: string;
  detail: string;
  timestamp: string;
}

export interface TreePersonNode {
  id: string;
  name: string;
  relationLabel: string;
  birthYear: string;
  location: string;
  generation: number;
}

export interface VaultItem {
  id: string;
  title: string;
  category: 'مخطوطة نسب' | 'وثيقة عائلية' | 'صورة تاريخية' | 'صك وقف';
  year: string;
  restored: boolean;
  description: string;
}

// =============================================================================
// PHASE 4: RESEARCH MANAGER RBAC, 4-STATE LINEAGE DECISIONS, KASHAFI STUDIO
// & FREE LEAD RADAR TYPES
// =============================================================================

export type StaffRbacRole =
  | 'super_admin'
  | 'librarian'
  | 'research_manager'
  | 'researcher'
  | 'customer';

export type LineageConnectionDecisionStatus =
  | 'verified_connected'
  | 'partial_investigating'
  | 'needs_client_info'
  | 'insufficient_sources';

export type KashafiDiscoveryCategory =
  | 'sources'
  | 'documents'
  | 'stories'
  | 'ongoing';

export type ResearchDraftApprovalStatus =
  | 'draft'
  | 'pending_manager_approval'
  | 'approved'
  | 'returned';

export interface FreeLeadRadarSignal {
  active: boolean;
  activatedAt: string;
  activatedByName: string;
  matchStrengthLabel?: string;
  teaserNoteAr?: string;
  matchedRootPreviewInternal?: string; // Staff-only reference, NEVER shown to Free client
  convertedToTier?: 'basic' | 'premium' | null;
  convertedAt?: string;
}

export interface ResearchApprovalDraftRecord {
  id: string;
  draftKind: 'lineage_connection' | 'kashafi_discovery';
  status: ResearchDraftApprovalStatus;
  targetUserId: string;
  targetUserEmail?: string;
  targetClientName: string;
  targetFamilyName: string;
  targetPlanTier: 'free' | 'basic' | 'premium';
  relatedTicketId?: string;
  submittedByResearcherId: string;
  submittedByResearcherName: string;
  submittedAt: string;
  reviewedByManagerId?: string;
  reviewedByManagerName?: string;
  reviewedAt?: string;
  managerReviewNotes?: string;
  // Lineage Connection payload
  lineageDecision?: LineageConnectionDecisionStatus;
  verifiedRootBranch?: string;
  verifiedMotherTribe?: string;
  intermediateChainText?: string;
  verifiedSourcesText?: string;
  scholarlyNotes?: string;
  clientQuestionText?: string;
  // Kashafi Discovery payload (4 official categories)
  kashafiCategory?: KashafiDiscoveryCategory;
  kashafiTitle?: string;
  kashafiSummary?: string;
  kashafiDetails?: string;
  kashafiBookTitle?: string;
  kashafiBookAuthor?: string;
  kashafiCenturyOrYear?: string;
  kashafiPageReference?: string;
  kashafiExcerptQuote?: string;
  kashafiDocumentImageUrl?: string;
  kashafiDeliverableUrl?: string;
}

export interface MasterLineageCatalogEntry {
  id: string;
  entryKind: 'historical_root' | 'reference_book';
  rootName: string;
  motherTribe?: string;
  ancestralChainSummary?: string;
  regions: string[];
  bookTitle?: string;
  authorName?: string;
  centuryOrEra?: string;
  volumeOrPagesHint?: string;
  scholarlyNotes?: string;
  addedByName: string;
  createdAt: string;
  updatedAt: string;
}

