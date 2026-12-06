import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Download,
  FileCode2,
  FileText,
  GitBranch,
  Grid2x2,
  History,
  Image as ImageIcon,
  Loader2,
  Lock,
  Maximize2,
  Move,
  Package,
  Palette,
  Plus,
  Printer,
  RotateCcw,
  Ruler,
  Save,
  Scissors,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  InteractiveTreePerson,
  TreeSpineDepthMode,
} from '../InteractiveFamilyTreeBuilder';
import type { TreeDisplaySettings } from '../../utils/treeStudioConfig';
import type {
  AncestorCapsule,
  DashboardAccessCapabilities,
  LineageSearchResult,
  UpperAncestorNode,
} from '../../types/juthori';
import type { UpgradePromptRequest } from '../UpgradeToPremiumModal';
import {
  HERITAGE_POSTER_TEMPLATES,
  HeritageTreePosterRenderer,
  PosterDocumentMetadata,
  PosterTemplateId,
} from './HeritageTreePosterRenderer';
import {
  PosterRootScope,
  buildMyTreeFilterSnapshot,
  computeTreeStructureSignature,
  mapMyTreeToPosterTree,
  resolveInitialPosterRootScope,
  resolvePosterSubscriptionContext,
} from './myTreeToPosterMapper';
import {
  PAPER_SIZE_SPECS,
  exportPosterAsPrintPdf,
  exportPosterAsUltraHdPng,
  exportPosterAsVectorSvg,
  getOrientedPageDimensionsMm,
  parseTilingGrid,
  recommendPosterSheetConfig,
} from './treePosterExporter';
import {
  StudioPaperOrientation,
  StudioPaperSizeId,
  StudioTilingGrid,
  TreeStudioProfileData,
  TreeStudioServerState,
  fetchTreeStudioProfile,
  formatArabicEditionLabel,
  getCurrentArabicDates,
  saveOrExportTreeStudioProfile,
} from '../../services/treeStudioService';
import type { FamilyNodeCustomOverlay } from '../../services/familyNodeOverlayService';
import {
  InviteCodeRedeemPanel,
  type BillingUserContext,
} from '../InviteCodeRedeemPanel';
import {
  launchStripeCheckout,
  type LiveBillingSubscription,
  type PaidPlanTier,
} from '../../services/billingService';
import type { BillingCycle } from '../../config/subscriptionPlans';

type StudioTabId = 'template' | 'accreditation' | 'paper' | 'export';

export interface FamilyTreePrintStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Real tree identifier tied to this user & family */
  treeId: string;
  /** Real live people state from «شجرتي» */
  people: InteractiveTreePerson[];
  /** Active display & filter settings currently active on «شجرتي» */
  displaySettings: TreeDisplaySettings;
  isInvitedGuestHideFemales?: boolean;
  focusSubtreeRootId: string | null;
  collapsedBranchIds: Set<string>;
  /** Real family search/lineage result & verified Adam Tree spine metadata */
  result: LineageSearchResult;
  /** Real subscription capabilities governing Basic vs Premium vs Free node access */
  caps?: Partial<DashboardAccessCapabilities>;
  /** Real structured upper spine nodes from «شجرتي» (governed by caps & unlockedCapsules) */
  spineNodes?: UpperAncestorNode[];
  /** Real ancestor capsules & unlocked capsule IDs from «شجرتي» */
  capsules?: AncestorCapsule[];
  unlockedCapsules?: string[];
  /** Active depth selector currently chosen on «شجرتي» */
  activeSpineDepth?: TreeSpineDepthMode;
  /** Whether lineage connection is disputed or unconfirmed */
  isConnectionDisputedOrUnconfirmed?: boolean;
  /** User-isolated Direct Family custom overlay (kunya, epithet, wasm/azwa, homelands, historical bio) */
  familyNodeOverlay?: FamilyNodeCustomOverlay | null;
  /** Authenticated user context for live Stripe checkout & invite code activation */
  userContext?: BillingUserContext | null;
  /** Callback invoked immediately when an invite code activates a paid subscription */
  onSubscriptionActivated?: (
    subscription: LiveBillingSubscription,
    messageAr?: string
  ) => void;
  /** Opens real platform upgrade modal when a Basic/Free user clicks a Premium-only scope */
  onRequirePremiumAction?: (req: UpgradePromptRequest) => void;
  /** Legacy fallback prop (kept optional for backwards compatibility) */
  verifiedSpineNames?: string[];
  onLogExport?: (formatLabel: string, documentCode: string) => void;
}

const DEFAULT_QURAN_VERSE =
  '﴿يَا أَيُّهَا النَّاسُ إِنَّا خَلَقْنَاكُم مِّن ذَكَرٍ وَأُنثَىٰ وَجَعَلْنَاكُمْ شُعُوبًا وَقَبَائِلَ لِتَعَارَفُوا ۚ إِنَّ أَكْرَمَكُمْ عِندَ اللَّهِ أَتْقَاكُمْ﴾';
const DEFAULT_HADITH =
  'قال ﷺ: «تعلّموا من أنسابكم ما تصلون به أرحامكم، فإن صلة الرحم محبة في الأهل، مثراة في المال، منسأة في الأثر»';
const DEFAULT_BISMILLAH = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';

const APPROVER_ROLE_PRESETS = [
  'عميد الأسرة',
  'شيخ القبيلة',
  'رئيس لجنة النسب',
  'أمين السجل العائلي',
];

const TILING_OPTIONS: Array<{
  id: StudioTilingGrid;
  label: string;
  sheetsLabel: string;
}> = [
  { id: '1x1', label: 'لوحة واحدة كاملة', sheetsLabel: '1 ورقة' },
  { id: '2x2', label: 'تقسيم 2 × 2', sheetsLabel: '4 ورقات + خريطة' },
  { id: '3x3', label: 'تقسيم 3 × 3', sheetsLabel: '9 ورقات + خريطة' },
  { id: '4x4', label: 'تقسيم 4 × 4', sheetsLabel: '16 ورقة + خريطة' },
];

export const FamilyTreePrintStudioModal: React.FC<
  FamilyTreePrintStudioModalProps
> = ({
  isOpen,
  onClose,
  treeId,
  people,
  displaySettings,
  isInvitedGuestHideFemales = false,
  focusSubtreeRootId,
  collapsedBranchIds,
  result,
  caps,
  spineNodes,
  capsules,
  unlockedCapsules = [],
  activeSpineDepth,
  isConnectionDisputedOrUnconfirmed,
  familyNodeOverlay,
  userContext,
  onSubscriptionActivated,
  onRequirePremiumAction,
  onLogExport,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTabId>('template');
  const [gateBillingCycle, setGateBillingCycle] =
    useState<BillingCycle>('monthly');
  const [selectedGatePlan, setSelectedGatePlan] =
    useState<PaidPlanTier>('premium');

  const resolvedSpineNodes = useMemo(
    () => spineNodes ?? result.adamSpineNodes ?? [],
    [spineNodes, result.adamSpineNodes]
  );
  const resolvedCapsules = useMemo(
    () => capsules ?? result.capsules ?? [],
    [capsules, result.capsules]
  );

  // Real subscription governance context (Basic vs Premium vs Free — Zero Locked Leakage!)
  const subscriptionContext = useMemo(
    () =>
      resolvePosterSubscriptionContext({
        caps,
        result,
        spineNodes: resolvedSpineNodes,
        capsules: resolvedCapsules,
        unlockedCapsules,
        isConnectionDisputedOrUnconfirmed,
      }),
    [
      caps,
      result,
      resolvedSpineNodes,
      resolvedCapsules,
      unlockedCapsules,
      isConnectionDisputedOrUnconfirmed,
    ]
  );

  // Tree Root Scope («نطاق بداية المشجرة») synced initially with active depth selector on «شجرتي»
  const [rootScope, setRootScope] = useState<PosterRootScope>(() =>
    resolveInitialPosterRootScope({
      activeSpineDepth,
      subCtx: subscriptionContext,
    })
  );

  // Manual user-added extra ancestors ONLY (strictly isolated from platform locked nodes)
  const [extraCustomAncestors, setExtraCustomAncestors] = useState<string[]>([]);

  // Local display overrides synced initially with My Tree active filters
  const [showDates, setShowDates] = useState<boolean>(displaySettings.showDates);
  const [showTitles, setShowTitles] = useState<boolean>(
    displaySettings.showHonorific || displaySettings.showEpithet
  );
  const [showDeceasedMarkers, setShowDeceasedMarkers] = useState<boolean>(
    displaySettings.showDeceasedDignityFrame
  );
  const [hideFemalesOverride, setHideFemalesOverride] = useState<boolean>(
    displaySettings.femalePrivacyMode === 'hide_females' ||
      isInvitedGuestHideFemales
  );

  // Sync studio display toggles & root scope when modal opens with fresh My Tree state
  useEffect(() => {
    if (!isOpen) return;
    setShowDates(displaySettings.showDates);
    setShowTitles(displaySettings.showHonorific || displaySettings.showEpithet);
    setShowDeceasedMarkers(displaySettings.showDeceasedDignityFrame);
    setHideFemalesOverride(
      displaySettings.femalePrivacyMode === 'hide_females' ||
        isInvitedGuestHideFemales
    );
    setRootScope(
      resolveInitialPosterRootScope({
        activeSpineDepth,
        subCtx: subscriptionContext,
      })
    );
  }, [
    isOpen,
    displaySettings.showDates,
    displaySettings.showHonorific,
    displaySettings.showEpithet,
    displaySettings.showDeceasedDignityFrame,
    displaySettings.femalePrivacyMode,
    isInvitedGuestHideFemales,
    activeSpineDepth,
    subscriptionContext,
  ]);

  // 1. Live Zero-Isolation Mapper with Strict Tier Governance
  const mappedTree = useMemo(() => {
    const baseFilters = buildMyTreeFilterSnapshot({
      displaySettings,
      isInvitedGuestHideFemales,
      focusSubtreeRootId,
      collapsedBranchIds,
    });
    return mapMyTreeToPosterTree({
      people,
      filters: {
        ...baseFilters,
        hideFemales: hideFemalesOverride,
        showDates,
        showHonorific: showTitles,
        showEpithet: showTitles,
        showDeceasedDignityFrame: showDeceasedMarkers,
      },
      result,
      spineNodes: resolvedSpineNodes,
      capsules: resolvedCapsules,
      unlockedCapsules,
      caps,
      isConnectionDisputedOrUnconfirmed,
      rootScope,
      extraCustomAncestors,
      customTitleFallback: displaySettings.poster?.customTitle,
      familyNodeOverlay,
    });
  }, [
    people,
    displaySettings,
    isInvitedGuestHideFemales,
    focusSubtreeRootId,
    collapsedBranchIds,
    hideFemalesOverride,
    showDates,
    showTitles,
    showDeceasedMarkers,
    result,
    resolvedSpineNodes,
    resolvedCapsules,
    unlockedCapsules,
    caps,
    isConnectionDisputedOrUnconfirmed,
    rootScope,
    extraCustomAncestors,
    familyNodeOverlay,
  ]);

  // 2. Studio Editable Profile State (Template, Accreditation, Paper, Tiling)
  const [template, setTemplate] = useState<PosterTemplateId>(() =>
    subscriptionContext.isBasic ? 'modern_platform' : 'diwani_gold'
  );
  const [posterTitle, setPosterTitle] = useState<string>(
    mappedTree.defaultPosterTitle
  );
  const [subtitle, setSubtitle] = useState<string>(mappedTree.defaultSubtitle);
  const [tribeOrHouseName, setTribeOrHouseName] = useState<string>(
    mappedTree.defaultTribeOrHouseName
  );
  const [homelands, setHomelands] = useState<string>(mappedTree.defaultHomelands);
  const [newAncestorInput, setNewAncestorInput] = useState<string>('');
  const [bismillah, setBismillah] = useState<string>(DEFAULT_BISMILLAH);
  const [quranVerse, setQuranVerse] = useState<string>(DEFAULT_QURAN_VERSE);
  const [hadithText, setHadithText] = useState<string>(DEFAULT_HADITH);
  const [historicalIntro, setHistoricalIntro] = useState<string>(
    mappedTree.defaultHistoricalIntro ||
      `تُوثّق هذه المشجرة المباركة تفرعات ${mappedTree.patriarchName} وأعقابهم الكرام، صلةً للرحم وحفظاً للأنساب وتخليداً لذكر الأجداد للأجيال القادمة.`
  );
  const [sourcesAndNotes, setSourcesAndNotes] = useState<string>(
    'تم إعداد ومراجعة هذه النسخة اعتماداً على الوثائق الأسرية المحققة، وشهادات كبار الأسرة، وسجل منصة جذوري للأنساب.'
  );
  const [preparedBy, setPreparedBy] = useState<string>(
    'لجنة الجمع والتوثيق الأسري'
  );
  const [reviewedBy, setReviewedBy] = useState<string>(
    'هيئة المراجعة والتدقيق النسبي'
  );
  const [approverRole, setApproverRole] = useState<string>('عميد الأسرة');
  const [approverName, setApproverName] = useState<string>('');
  const [sealTitle, setSealTitle] = useState<string>(
    `لجنة أنساب ${result.familyName || mappedTree.patriarchName}`
  );
  const [customSealDataUrl, setCustomSealDataUrl] = useState<string | null>(
    null
  );

  // Paper & Multi-Sheet Tiling State
  const [paperSize, setPaperSize] = useState<StudioPaperSizeId>(() =>
    subscriptionContext.isBasic ? 'A4' : 'A2'
  );
  const [orientation, setOrientation] =
    useState<StudioPaperOrientation>('portrait');
  const [tilingGrid, setTilingGrid] = useState<StudioTilingGrid>('1x1');
  const [showTilingPreviewLines, setShowTilingPreviewLines] =
    useState<boolean>(true);
  const [forceNewEdition, setForceNewEdition] = useState<boolean>(false);

  // Server Sync & Sequential Editions State
  const [serverState, setServerState] = useState<TreeStudioServerState | null>(
    null
  );
  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(false);
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);
  const [activeExportKind, setActiveExportKind] = useState<
    'pdf' | 'svg' | 'png' | null
  >(null);
  const [showArchiveHistory, setShowArchiveHistory] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Interactive Zoom & Pan Preview State
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDraggingCanvas, setIsDraggingCanvas] = useState<boolean>(false);
  const dragOriginRef = useRef<{
    startX: number;
    startY: number;
    panX: number;
    panY: number;
  }>({ startX: 0, startY: 0, panX: 0, panY: 0 });
  const posterSvgRef = useRef<SVGSVGElement | null>(null);
  const sealFileInputRef = useRef<HTMLInputElement | null>(null);
  const hydratedTreeIdRef = useRef<string | null>(null);

  // Compute live structural hash incorporating authorized lineage + active scope
  const liveTreeSignature = useMemo(
    () =>
      computeTreeStructureSignature(
        people,
        mappedTree.authorizedLineage.authorizedAncestorNames,
        mappedTree.authorizedLineage.effectiveScope
      ),
    [
      people,
      mappedTree.authorizedLineage.authorizedAncestorNames,
      mappedTree.authorizedLineage.effectiveScope,
    ]
  );

  // Enforce Basic-tier hard boundaries immediately whenever modal opens or tier resolves
  useEffect(() => {
    if (!isOpen || !subscriptionContext.isBasic) return;
    setTemplate('modern_platform');
    setRootScope('family_only');
    setPaperSize('A4');
    setTilingGrid('1x1');
  }, [isOpen, subscriptionContext.isBasic]);

  // Reflect latest Direct Family Custom Overlay into subtitle / homelands / historical intro when opening
  useEffect(() => {
    if (!isOpen || !familyNodeOverlay) return;
    if (mappedTree.defaultSubtitle) {
      setSubtitle(mappedTree.defaultSubtitle);
    }
    if (familyNodeOverlay.detailedHomelands.trim()) {
      setHomelands(familyNodeOverlay.detailedHomelands.trim());
    }
    if (familyNodeOverlay.historicalBioNotes.trim()) {
      setHistoricalIntro(familyNodeOverlay.historicalBioNotes.trim());
    }
  }, [isOpen, familyNodeOverlay, mappedTree.defaultSubtitle]);

  // Fetch saved profile & sequential edition archive from German backend when opened
  useEffect(() => {
    if (!isOpen || subscriptionContext.isFree) return;
    let active = true;
    const controller = new AbortController();
    setIsLoadingProfile(true);
    setStatusBanner(null);

    fetchTreeStudioProfile(treeId, mappedTree.treeStructureSignature, controller.signal)
      .then((res) => {
        if (!active) return;
        setServerState(res);

        // Hydrate editable fields from server profile once per tree open (if saved previously)
        if (hydratedTreeIdRef.current !== treeId) {
          hydratedTreeIdRef.current = treeId;
          const p = res.profile;
          if (p) {
            if (subscriptionContext.isBasic) {
              setTemplate('modern_platform');
              setRootScope('family_only');
              setPaperSize('A4');
              setTilingGrid('1x1');
            } else {
              if (p.template) setTemplate(p.template);
              if (p.rootScope) {
                if (
                  p.rootScope === 'full_adam' &&
                  subscriptionContext.canUseFullAdamScope
                ) {
                  setRootScope('full_adam');
                } else if (
                  p.rootScope === 'tribal_roots' &&
                  subscriptionContext.canUseTribalRootsScope
                ) {
                  setRootScope('tribal_roots');
                } else if (p.rootScope === 'family_only') {
                  setRootScope('family_only');
                }
              }
              if (p.paperSize) setPaperSize(p.paperSize);
              if (p.tilingGrid) setTilingGrid(p.tilingGrid);
            }
            if (p.posterTitle) setPosterTitle(p.posterTitle);
            if (p.subtitle) setSubtitle(p.subtitle);
            if (p.tribeOrHouseName) setTribeOrHouseName(p.tribeOrHouseName);
            if (p.homelands) setHomelands(p.homelands);
            if (Array.isArray(p.rootAncestorsChain)) {
              const spineNameSet = new Set(
                resolvedSpineNodes.map((n) => n.name.trim())
              );
              const manualOnly = p.rootAncestorsChain.filter(
                (nm) => nm.trim() && !spineNameSet.has(nm.trim())
              );
              setExtraCustomAncestors(manualOnly);
            }
            if (p.bismillah) setBismillah(p.bismillah);
            if (p.quranVerse) setQuranVerse(p.quranVerse);
            if (p.hadithText) setHadithText(p.hadithText);
            if (p.historicalIntro) setHistoricalIntro(p.historicalIntro);
            if (p.sourcesAndNotes) setSourcesAndNotes(p.sourcesAndNotes);
            if (p.preparedBy) setPreparedBy(p.preparedBy);
            if (p.reviewedBy) setReviewedBy(p.reviewedBy);
            if (p.approverRole) setApproverRole(p.approverRole);
            if (p.approverName) setApproverName(p.approverName);
            if (p.sealTitle) setSealTitle(p.sealTitle);
            if (p.customSealDataUrl) setCustomSealDataUrl(p.customSealDataUrl);
            if (p.orientation) setOrientation(p.orientation);
          } else {
            // Fresh tree: auto-populate smart defaults from live My Tree data + isolated family overlay
            setPosterTitle(mappedTree.defaultPosterTitle);
            setSubtitle(mappedTree.defaultSubtitle);
            setTribeOrHouseName(mappedTree.defaultTribeOrHouseName);
            setHomelands(mappedTree.defaultHomelands);
            if (mappedTree.defaultHistoricalIntro) {
              setHistoricalIntro(mappedTree.defaultHistoricalIntro);
            }
            setExtraCustomAncestors([]);
            if (subscriptionContext.isBasic) {
              setTemplate('modern_platform');
              setRootScope('family_only');
              setPaperSize('A4');
              setTilingGrid('1x1');
            } else {
              const autoAdvice = recommendPosterSheetConfig({
                nodesCount: mappedTree.nodesCount,
                paperSize: 'A2',
                orientation: 'portrait',
                tilingGrid: '1x1',
              });
              setPaperSize(autoAdvice.recommendedPaper);
            }
          }
        }
      })
      .finally(() => {
        if (active) setIsLoadingProfile(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    isOpen,
    treeId,
    mappedTree.treeStructureSignature,
    mappedTree.defaultPosterTitle,
    mappedTree.defaultSubtitle,
    mappedTree.defaultTribeOrHouseName,
    mappedTree.defaultHomelands,
    mappedTree.defaultHistoricalIntro,
    mappedTree.nodesCount,
    subscriptionContext.isFree,
    subscriptionContext.isBasic,
    subscriptionContext.canUseFullAdamScope,
    subscriptionContext.canUseTribalRootsScope,
    resolvedSpineNodes,
  ]);

  // Reset hydration marker on close so next open picks up any newly edited tree structure
  useEffect(() => {
    if (!isOpen) {
      hydratedTreeIdRef.current = null;
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
  }, [isOpen]);

  // Smart Clarity & Multi-Sheet Tiling Advisor
  const clarityAdvisor = useMemo(
    () =>
      recommendPosterSheetConfig({
        nodesCount: mappedTree.nodesCount,
        paperSize,
        orientation,
        tilingGrid,
      }),
    [mappedTree.nodesCount, paperSize, orientation, tilingGrid]
  );

  const parsedTiling = useMemo(() => parseTilingGrid(tilingGrid), [tilingGrid]);
  const orientedPageMm = useMemo(
    () => getOrientedPageDimensionsMm(paperSize, orientation),
    [paperSize, orientation]
  );

  const datesFallback = useMemo(() => getCurrentArabicDates(), []);
  const activeEditionLabel =
    serverState?.will_increment_on_export || forceNewEdition
      ? serverState?.next_edition_label || formatArabicEditionLabel(1)
      : serverState?.current_edition_label || formatArabicEditionLabel(1);
  const activeDocumentCode =
    serverState?.document_code || `JTH-${liveTreeSignature.slice(5, 11).toUpperCase()}-E01`;
  const activeHijriDate = serverState?.hijri_date || datesFallback.hijri;
  const activeGregorianDate =
    serverState?.gregorian_date || datesFallback.gregorian;

  const buildCurrentProfilePayload = useCallback((): TreeStudioProfileData => {
    return {
      template,
      rootScope: mappedTree.authorizedLineage.effectiveScope,
      posterTitle,
      subtitle,
      tribeOrHouseName,
      homelands,
      rootAncestorsChain: extraCustomAncestors,
      bismillah,
      quranVerse,
      hadithText,
      historicalIntro,
      sourcesAndNotes,
      preparedBy,
      reviewedBy,
      approverRole,
      approverName,
      sealTitle,
      customSealDataUrl,
      paperSize,
      orientation,
      tilingGrid,
      showDates,
      showTitles,
      showDeceasedMarkers,
    };
  }, [
    template,
    mappedTree.authorizedLineage.effectiveScope,
    posterTitle,
    subtitle,
    tribeOrHouseName,
    homelands,
    extraCustomAncestors,
    bismillah,
    quranVerse,
    hadithText,
    historicalIntro,
    sourcesAndNotes,
    preparedBy,
    reviewedBy,
    approverRole,
    approverName,
    sealTitle,
    customSealDataUrl,
    paperSize,
    orientation,
    tilingGrid,
    showDates,
    showTitles,
    showDeceasedMarkers,
  ]);

  const posterMetadata: PosterDocumentMetadata = useMemo(
    () => ({
      posterTitle,
      subtitle,
      tribeOrHouseName,
      bismillah,
      quranVerse,
      hadithText,
      homelands,
      historicalIntro,
      sourcesAndNotes,
      preparedBy,
      reviewedBy,
      approverRole,
      approvedBy: approverName.trim() || approverRole,
      editionNumber: activeEditionLabel,
      hijriDate: activeHijriDate,
      gregorianDate: activeGregorianDate,
      verificationCode: activeDocumentCode,
      sealTitle,
      customSealDataUrl,
      showFooterWatermark: true,
      safeLineageRibbonText: mappedTree.authorizedLineage.safeLineageRibbonText,
      royalNasabFriezeText: mappedTree.authorizedLineage.royalNasabFriezeText,
    }),
    [
      posterTitle,
      subtitle,
      tribeOrHouseName,
      bismillah,
      quranVerse,
      hadithText,
      homelands,
      historicalIntro,
      sourcesAndNotes,
      preparedBy,
      reviewedBy,
      approverRole,
      approverName,
      activeEditionLabel,
      activeHijriDate,
      activeGregorianDate,
      activeDocumentCode,
      sealTitle,
      customSealDataUrl,
      mappedTree.authorizedLineage.safeLineageRibbonText,
      mappedTree.authorizedLineage.royalNasabFriezeText,
    ]
  );

  // Save draft profile without issuing a new official edition
  const handleSaveDraftProfile = async () => {
    setIsSavingProfile(true);
    setStatusBanner(null);
    const saved = await saveOrExportTreeStudioProfile({
      tree_id: treeId,
      tree_structure_signature: liveTreeSignature,
      nodes_count: mappedTree.nodesCount,
      issue_official_edition: false,
      profile: buildCurrentProfilePayload(),
    });
    setServerState(saved);
    setIsSavingProfile(false);
    setStatusBanner({
      type: 'success',
      text:
        saved.source === 'server'
          ? 'تم حفظ تخصيصات المشجرة وبيانات الاعتماد على خادم جذوري بنجاح.'
          : 'تم حفظ تخصيصات المشجرة محلياً بنجاح (جاهزة للمزامنة).',
    });
  };

  // Helper: trigger Premium upgrade prompt for locked Basic-tier Studio controls
  const triggerPremiumStudioUpgrade = (title: string, description: string) => {
    if (onRequirePremiumAction) {
      onRequirePremiumAction({
        feature: 'lineage_connection',
        requiredTier: 'premium',
        title,
        description,
      });
    }
    setStatusBanner({
      type: 'info',
      text: `👑 ${title} — حصري للباقة المميزة.`,
    });
  };

  // Issue sequential edition on German backend -> wait for SVG stamp update -> export PDF / SVG / PNG
  const handleOfficialExport = async (format: 'pdf' | 'svg' | 'png') => {
    if (activeExportKind) return;
    if (subscriptionContext.isFree) return;
    if (subscriptionContext.isBasic && format !== 'pdf') {
      triggerPremiumStudioUpgrade(
        format === 'svg'
          ? 'تصدير الملف المتجهي اللانهائي (Vector SVG)'
          : 'تصدير الصورة الفائقة الوضوح (Ultra-HD PNG 300 DPI)',
        'رقِّ إلى الباقة المميزة لفتح جميع صيغ التصدير المتقدمة (SVG و PNG فائق الدقة) إلى جانب جميع القوالب السبعة ومقاسات A3 حتى A0.'
      );
      return;
    }
    setActiveExportKind(format);
    setStatusBanner(null);

    try {
      const issued = await saveOrExportTreeStudioProfile({
        tree_id: treeId,
        tree_structure_signature: liveTreeSignature,
        nodes_count: mappedTree.nodesCount,
        issue_official_edition: true,
        force_new_edition: forceNewEdition,
        profile: buildCurrentProfilePayload(),
      });
      setServerState(issued);
      setForceNewEdition(false);

      // Wait two animation frames so the freshly issued edition number & JTH code paint onto the SVG DOM
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );

      const svgEl = posterSvgRef.current;
      if (!svgEl) {
        throw new Error('تعذر الوصول إلى عنصر المشجرة المتجهي للتصدير.');
      }

      const safeFileSlug = (posterTitle || result.familyName || 'juthori-tree')
        .replace(/[^\u0600-\u06FFa-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 48);
      const filenameBase = `${safeFileSlug}_${issued.document_code}`;

      if (format === 'svg') {
        exportPosterAsVectorSvg(svgEl, filenameBase);
        onLogExport?.('Vector SVG', issued.document_code);
        setStatusBanner({
          type: 'success',
          text: `تم إصدار وتنزيل الملف المتجهي اللانهائي (${issued.current_edition_label} · ${issued.document_code}).`,
        });
      } else if (format === 'png') {
        await exportPosterAsUltraHdPng(svgEl, filenameBase, 4600);
        onLogExport?.('Ultra-HD PNG 300 DPI', issued.document_code);
        setStatusBanner({
          type: 'success',
          text: `تم إصدار وتنزيل الصورة الفائقة الوضوح 300 DPI (${issued.current_edition_label} · ${issued.document_code}).`,
        });
      } else {
        const pdfRes = await exportPosterAsPrintPdf(svgEl, filenameBase, {
          paperSize,
          orientation,
          tilingGrid,
          documentCode: issued.document_code,
          editionLabel: issued.current_edition_label,
        });
        const label =
          parsedTiling.totalSheets > 1
            ? `Print PDF (${paperSize} · ${tilingGrid} · ${pdfRes.pagesCount} pages)`
            : `Print PDF (${paperSize} 300 DPI)`;
        onLogExport?.(label, issued.document_code);
        setStatusBanner({
          type: 'success',
          text:
            parsedTiling.totalSheets > 1
              ? `تم إصدار ملف PDF المطبعي متعدد الأوراق (${pdfRes.pagesCount} صفحات شامل خريطة التجميع وهامش اللصق 12 مم وعلامات المقص) — ${issued.current_edition_label}.`
              : `تم إصدار وتنزيل ملف PDF المطبعي بمقاس ${paperSize.toUpperCase()} (${issued.current_edition_label} · ${issued.document_code}).`,
        });
      }
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'حدث خطأ أثناء تجهيز ملف التصدير المطبعي.',
      });
    } finally {
      setActiveExportKind(null);
    }
  };

  // Tree Root Scope selector handler (enforcing strict Basic vs Premium governance)
  const handleSelectRootScope = (target: PosterRootScope) => {
    if (target === 'family_only') {
      setRootScope('family_only');
      return;
    }
    if (target === 'tribal_roots') {
      if (!subscriptionContext.isPremium) {
        triggerPremiumStudioUpgrade(
          'إظهار الجذر القبلي والفروع الموثقة في المشجرة المطبوعة',
          'رقِّ إلى الباقة المميزة لفتح نطاق الجذر القبلي والفروع الموثقة وجميع القوالب السبعة ومقاسات الطباعة الكبيرة.'
        );
        return;
      }
      if (!subscriptionContext.canUseTribalRootsScope) {
        setStatusBanner({
          type: 'info',
          text: 'خيار «الجذر القبلي والفروع المعروفة» يُفعّل فور تأكيد اتصال العائلة بعمود النسب.',
        });
        return;
      }
      setRootScope('tribal_roots');
      return;
    }
    if (target === 'full_adam') {
      if (!subscriptionContext.isPremium) {
        triggerPremiumStudioUpgrade(
          'العمود النسبي الكامل حتى آدم عليه السلام — حصري للباقة المميزة',
          'رقِّ إلى الباقة المميزة لفتح جميع الحلقات النسبية المغلقة وإخراج مشجرتك بإفريز عمود النسب السلطاني الكامل حتى آدم عليه السلام.'
        );
        return;
      }
      if (!subscriptionContext.hasAdamConnection) {
        setStatusBanner({
          type: 'info',
          text: 'سيتاح خيار العمود النسبي الكامل حتى آدم عليه السلام فور اعتماد ربط عائلتك بشجرة آدم.',
        });
        return;
      }
      setRootScope('full_adam');
    }
  };

  // Manual custom ancestors chips management (strictly separate from platform spine nodes)
  const handleAddAncestor = () => {
    const clean = newAncestorInput.trim();
    if (!clean) return;
    setExtraCustomAncestors((prev) => [...prev, clean]);
    setNewAncestorInput('');
  };

  const handleMoveAncestor = (index: number, delta: -1 | 1) => {
    setExtraCustomAncestors((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleUploadSealImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setStatusBanner({
        type: 'error',
        text: 'يرجى اختيار ملف صورة صالح بصيغة PNG أو JPG للختم الرسمي.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomSealDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Interactive preview pan handlers
  const handlePointerDownCanvas = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setIsDraggingCanvas(true);
    dragOriginRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMoveCanvas = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingCanvas) return;
    const dx = e.clientX - dragOriginRef.current.startX;
    const dy = e.clientY - dragOriginRef.current.startY;
    setPan({
      x: dragOriginRef.current.panX + dx,
      y: dragOriginRef.current.panY + dy,
    });
  };

  const handlePointerUpCanvas = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingCanvas) return;
    setIsDraggingCanvas(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  if (!isOpen) return null;

  // ============================================================================
  // FREE TIER HARD GATE — Studio Workspace & Export Are Completely Locked!
  // Renders a luxury Upgrade Gate Modal with live Stripe checkout & Invite Code.
  // ============================================================================
  if (subscriptionContext.isFree) {
    const resolvedBillingUser: BillingUserContext = {
      userId: userContext?.userId || userContext?.userEmail || treeId,
      userEmail: userContext?.userEmail || '',
      userName: userContext?.userName || result.clientName || '',
      familyName: userContext?.familyName || result.familyName || '',
    };
    const isYearly = gateBillingCycle === 'annual';
    const basicPriceLabel = isYearly ? '$79.99 / سنة' : '$7.99 / شهر';
    const premiumPriceLabel = isYearly ? '$149.99 / سنة' : '$14.99 / شهر';

    const handleLaunchGateStripe = (tier: PaidPlanTier) => {
      launchStripeCheckout({
        userId: resolvedBillingUser.userId,
        userEmail: resolvedBillingUser.userEmail,
        userName: resolvedBillingUser.userName,
        familyName: resolvedBillingUser.familyName,
        planTier: tier,
        billingCycle: gateBillingCycle,
      });
    };

    return (
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label="ترقية الباقة لفتح استوديو تصميم وطباعة المشجرة"
        data-testid="print-studio-free-upgrade-gate"
        className="fixed inset-0 z-[120] bg-[#1F1F1C]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      >
        <div className="w-full max-w-3xl rounded-3xl bg-[#FAF7F2] border border-[#D8C7B2] shadow-2xl overflow-hidden my-auto">
          {/* Header */}
          <div className="px-5 sm:px-7 py-5 bg-[#F5F1E8] border-b border-[#D8C7B2] flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#2E5239] text-[#FAF7F2] flex items-center justify-center shrink-0">
                <Printer className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-display font-extrabold text-[#D97757] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>ميزة حصرية للباقتين الأساسية والمميزة</span>
                </div>
                <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#1F1F1C] mt-0.5">
                  استوديو تصميم وطباعة المشجرة الفاخرة
                </h2>
                <p className="text-xs sm:text-[13px] text-[#1F1F1C]/72 mt-1 leading-relaxed">
                  حوّل مشجرة عائلتك إلى لوحة مطبعية فاخرة عالية الدقة (300 DPI) موثقة بالختم العائلي ورقم الإصدار المتسلسل. اختر الباقة المناسبة للفتح الفوري:
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نافذة الترقية"
              className="w-9 h-9 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 sm:p-7 space-y-5 max-h-[80vh] overflow-y-auto">
            {/* Billing Cycle Switch */}
            <div className="flex items-center justify-center">
              <div className="inline-flex items-center p-1 rounded-2xl bg-[#EFE9DF] border border-[#D8C7B2]">
                <button
                  type="button"
                  onClick={() => setGateBillingCycle('monthly')}
                  className={`px-4 py-1.5 rounded-xl text-xs font-display font-extrabold transition-colors cursor-pointer ${
                    !isYearly
                      ? 'bg-[#FFFEFA] text-[#1F1F1C] shadow-2xs'
                      : 'text-[#1F1F1C]/65 hover:text-[#1F1F1C]'
                  }`}
                >
                  شهري
                </button>
                <button
                  type="button"
                  onClick={() => setGateBillingCycle('annual')}
                  className={`px-4 py-1.5 rounded-xl text-xs font-display font-extrabold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    isYearly
                      ? 'bg-[#FFFEFA] text-[#1F1F1C] shadow-2xs'
                      : 'text-[#1F1F1C]/65 hover:text-[#1F1F1C]'
                  }`}
                >
                  <span>سنوي</span>
                  <span className="text-[10px] font-bold text-[#D97757]">
                    وفّر 17%
                  </span>
                </button>
              </div>
            </div>

            {/* 2 Plan Comparison Cards (Terracotta #D97757 active selection highlight) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* BASIC PLAN CARD */}
              <div
                onClick={() => setSelectedGatePlan('basic')}
                className={`rounded-2xl bg-[#FFFEFA] p-5 flex flex-col justify-between gap-4 transition-all cursor-pointer border-2 ${
                  selectedGatePlan === 'basic'
                    ? 'border-[#D97757] shadow-md'
                    : 'border-[#D8C7B2] hover:border-[#D97757]/55'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-display font-extrabold text-[#1F1F1C]">
                      الباقة الأساسية
                    </h3>
                    <span className="text-xs font-display font-extrabold text-[#2E5239]">
                      {basicPriceLabel}
                    </span>
                  </div>
                  <p className="text-xs text-[#1F1F1C]/70 leading-relaxed">
                    طباعة منظمة لمشجرة عائلتك بالقالب الحديث المعتمد.
                  </p>
                  <ul className="space-y-2 text-xs text-[#1F1F1C]/85">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#2E5239] shrink-0 mt-0.5" />
                      <span>قالب المنظور الهيكلي الحديث لمنصة جذوري</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#2E5239] shrink-0 mt-0.5" />
                      <span>نطاق اسم العائلة المباشر ومقاس A4 القياسي (لوحة واحدة)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#2E5239] shrink-0 mt-0.5" />
                      <span>تصدير ملف PDF مطبعي عالي الدقة (300 DPI) مع التوثيق والختم</span>
                    </li>
                  </ul>
                </div>

                <div
                  className="space-y-2.5 pt-2 border-t border-[#E8DED2]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => handleLaunchGateStripe('basic')}
                    className={`w-full min-h-[42px] rounded-xl text-xs sm:text-sm font-display font-extrabold transition-colors cursor-pointer ${
                      selectedGatePlan === 'basic'
                        ? 'bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2]'
                        : 'bg-[#E8DED2] hover:bg-[#D8C7B2] text-[#1F1F1C]'
                    }`}
                  >
                    اختيار الباقة الأساسية
                  </button>
                  <InviteCodeRedeemPanel
                    planTier="basic"
                    billingCycle={gateBillingCycle}
                    userContext={resolvedBillingUser}
                    compact={true}
                    onSubscriptionActivated={(sub, msg) => {
                      onSubscriptionActivated?.(sub, msg);
                    }}
                  />
                </div>
              </div>

              {/* PREMIUM PLAN CARD */}
              <div
                onClick={() => setSelectedGatePlan('premium')}
                className={`rounded-2xl bg-[#FFFEFA] p-5 flex flex-col justify-between gap-4 transition-all cursor-pointer border-2 ${
                  selectedGatePlan === 'premium'
                    ? 'border-[#D97757] shadow-md'
                    : 'border-[#D8C7B2] hover:border-[#D97757]/55'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-[#9A6B2F]" />
                      <h3 className="text-base font-display font-extrabold text-[#1F1F1C]">
                        الباقة المميزة
                      </h3>
                    </div>
                    <span className="text-xs font-display font-extrabold text-[#9A6B2F]">
                      {premiumPriceLabel}
                    </span>
                  </div>
                  <p className="text-xs text-[#1F1F1C]/70 leading-relaxed">
                    تجربة الاستوديو الكاملة بلا قيود للمطابع الكبرى والديوانيات.
                  </p>
                  <ul className="space-y-2 text-xs text-[#1F1F1C]/85">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#9A6B2F] shrink-0 mt-0.5" />
                      <span>جميع القوالب التراثية الـ 7 الفاخرة (الديواني، الشجرة، الطومار، والأندلسي...)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#9A6B2F] shrink-0 mt-0.5" />
                      <span>جميع المقاسات (A4 حتى A0 والطومار) + التقسيم متعدد الأوراق (2×2 حتى 4×4)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#9A6B2F] shrink-0 mt-0.5" />
                      <span>تصدير PDF + Vector SVG اللانهائي + Ultra-HD PNG 300 DPI</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#9A6B2F] shrink-0 mt-0.5" />
                      <span>فتح الجذر القبلي وعمود النسب السلطاني الكامل حتى آدم عليه السلام</span>
                    </li>
                  </ul>
                </div>

                <div
                  className="space-y-2.5 pt-2 border-t border-[#E8DED2]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => handleLaunchGateStripe('premium')}
                    className={`w-full min-h-[42px] rounded-xl text-xs sm:text-sm font-display font-extrabold transition-colors cursor-pointer ${
                      selectedGatePlan === 'premium'
                        ? 'bg-[#D97757] hover:bg-[#C46546] text-[#FAF7F2]'
                        : 'bg-[#E8DED2] hover:bg-[#D8C7B2] text-[#1F1F1C]'
                    }`}
                  >
                    اختيار الباقة المميزة
                  </button>
                  <InviteCodeRedeemPanel
                    planTier="premium"
                    billingCycle={gateBillingCycle}
                    userContext={resolvedBillingUser}
                    compact={true}
                    onSubscriptionActivated={(sub, msg) => {
                      onSubscriptionActivated?.(sub, msg);
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="استوديو تصميم وطباعة المشجرة الفاخرة"
      className="fixed inset-0 z-[120] bg-[#1F1F1C]/65 backdrop-blur-xs flex flex-col overflow-hidden"
    >
      <div className="flex-1 min-h-0 m-0 sm:m-3 lg:m-4 rounded-none sm:rounded-3xl bg-[#F5F1E8] border border-[#D8C7B2] shadow-2xl flex flex-col overflow-hidden">
        {/* TOP STUDIO HEADER */}
        <header className="px-4 sm:px-6 py-3 bg-[#FAF7F2] border-b border-[#D8C7B2] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#2E5239] text-[#FAF7F2] flex items-center justify-center shrink-0">
              <Printer className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-display font-extrabold text-[#1F1F1C] truncate">
                استوديو تصميم وطباعة المشجرة الفاخرة
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#1F1F1C]/65">
                <span className="font-bold text-[#2E5239]">
                  مربوط حياً ببيانات «شجرتي» ({mappedTree.nodesCount} فرد)
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-[#9A6B2F]">
                  {activeEditionLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px]">
                  {activeDocumentCode}
                </span>
                {mappedTree.activeFilterLabels.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#D97757] font-bold">
                      فلاتر نشطة: {mappedTree.activeFilterLabels.join(' / ')}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isSavingProfile}
              onClick={handleSaveDraftProfile}
              className="h-9 px-3.5 rounded-xl bg-[#F5F1E8] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {isSavingProfile ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5 text-[#2E5239]" />
              )}
              <span>حفظ التخصيصات</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الاستوديو"
              className="w-9 h-9 rounded-xl bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* INLINE STATUS FEEDBACK BANNER */}
        {statusBanner && (
          <div
            className={`px-5 py-2.5 text-xs font-display font-bold flex items-center justify-between gap-3 border-b shrink-0 ${
              statusBanner.type === 'error'
                ? 'bg-[#FDF1EE] border-[#D97757]/50 text-[#A84327]'
                : statusBanner.type === 'info'
                  ? 'bg-[#FAF3E1] border-[#C8943A]/45 text-[#8C5A14]'
                  : 'bg-[#EDF5F0] border-[#2E5239]/35 text-[#2E5239]'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-xs underline cursor-pointer shrink-0"
            >
              إخفاء
            </button>
          </div>
        )}

        {/* MAIN SPLIT WORKSPACE: RIGHT 4-TAB INSPECTOR + LEFT INTERACTIVE LIVE PREVIEW */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* RIGHT CONTROL PANEL (4 TABS) */}
          <aside className="w-full lg:w-[440px] xl:w-[475px] bg-[#FAF7F2] border-b lg:border-b-0 lg:border-l border-[#D8C7B2] flex flex-col min-h-0 max-h-[52vh] lg:max-h-none shrink-0">
            {/* 4 Segmented Studio Tabs */}
            <div className="p-2.5 bg-[#F5F1E8] border-b border-[#D8C7B2] grid grid-cols-4 gap-1.5 shrink-0">
              {(
                [
                  { id: 'template', label: 'القالب', icon: Palette },
                  { id: 'accreditation', label: 'التوثيق', icon: ScrollText },
                  { id: 'paper', label: 'المقاس', icon: Ruler },
                  { id: 'export', label: 'التصدير', icon: Download },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[40px] px-2 py-2 rounded-xl text-xs font-display font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#2E5239] text-[#FAF7F2] shadow-2xs'
                        : 'bg-[#FAF7F2] text-[#1F1F1C]/75 hover:text-[#1F1F1C] border border-[#D8C7B2]/80'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Tab Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* ============================================================
                  TAB 1: TREE ROOT SCOPE, 7 HERITAGE TEMPLATES & DISPLAY TOGGLES
                 ============================================================ */}
              {activeTab === 'template' && (
                <>
                  {/* 3-Option Tree Root Scope («نطاق بداية المشجرة») synced with My Tree & Subscription Tier */}
                  <div className="space-y-2 pb-4 border-b border-[#D8C7B2]">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-display font-extrabold text-[#1F1F1C] inline-flex items-center gap-1.5">
                        <GitBranch className="w-4 h-4 text-[#2E5239]" />
                        <span>نطاق بداية المشجرة</span>
                      </h3>
                      <span className="text-[11px] font-bold text-[#9A6B2F]">
                        {subscriptionContext.isPremium
                          ? 'العضوية المميزة'
                          : subscriptionContext.isBasic
                            ? 'الباقة الأساسية'
                            : 'الباقة المجانية'}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {(
                        [
                          {
                            id: 'tribal_roots' as PosterRootScope,
                            title: 'من الجذر القبلي والفروع المعروفة',
                            desc: !subscriptionContext.isPremium
                              ? 'يعرض بيت العائلة والفروع الموثقة حتى القبيلة الأم على الجذع'
                              : subscriptionContext.hasLockedIntermediateNodes
                                ? 'يعرض البيت والمحطات المفتوحة مع إشارة «اتصال نسبي موثق» للحلقات المغلقة'
                                : 'يعرض بيت العائلة والفروع الموثقة حتى القبيلة الأم',
                            locked: !subscriptionContext.canUseTribalRootsScope,
                            lockLabel: !subscriptionContext.isPremium
                              ? '👑 حصري للباقة المميزة'
                              : 'بانتظار تأكيد الاتصال',
                            isPremiumExclusive: !subscriptionContext.isPremium,
                          },
                          {
                            id: 'family_only' as PosterRootScope,
                            title: 'من اسم العائلة فقط',
                            desc: 'يبدأ من الجد الجامع وبيت العائلة مباشرة بدون الجذور القبلية العليا',
                            locked: false,
                            lockLabel: '',
                            isPremiumExclusive: false,
                          },
                          {
                            id: 'full_adam' as PosterRootScope,
                            title: 'العمود النسبي الكامل حتى آدم عليه السلام',
                            desc: subscriptionContext.canUseFullAdamScope
                              ? 'أهم 5 محطات على الجذع + إفريز عمود النسب السلطاني المتصل حتى آدم عليه السلام'
                              : !subscriptionContext.isPremium
                                ? 'يفتح السلسلة النسبية الكاملة المتصلة بإفريز سلطاني مذهّب حتى آدم عليه السلام'
                                : 'يتاح فور اعتماد ربط عائلتك بشجرة آدم',
                            locked: !subscriptionContext.canUseFullAdamScope,
                            lockLabel: !subscriptionContext.isPremium
                              ? '👑 حصري للباقة المميزة'
                              : 'بانتظار الربط بشجرة آدم',
                            isPremiumExclusive: !subscriptionContext.isPremium,
                          },
                        ] as const
                      ).map((opt) => {
                        const isActive =
                          mappedTree.authorizedLineage.effectiveScope === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectRootScope(opt.id)}
                            className={`w-full text-right px-3 py-2.5 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-2.5 ${
                              isActive
                                ? 'bg-[#EDF5F0] border-[#2E5239] shadow-2xs'
                                : opt.isPremiumExclusive
                                  ? 'bg-[#FAF3E1]/80 hover:bg-[#FAF3E1] border-[#C8943A]/55'
                                  : opt.locked
                                    ? 'bg-[#F5F1E8]/55 border-[#D8C7B2]/80 opacity-85'
                                    : 'bg-[#F5F1E8]/70 hover:bg-[#F5F1E8] border-[#D8C7B2]'
                            }`}
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-display font-extrabold text-[#1F1F1C]">
                                  {opt.title}
                                </span>
                                {opt.locked && opt.lockLabel && (
                                  <span
                                    className={`text-[10px] font-display font-extrabold px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 ${
                                      opt.isPremiumExclusive
                                        ? 'bg-[#9A6B2F] text-[#FAF7F2]'
                                        : 'bg-[#E8DED2] text-[#5B4F43]'
                                    }`}
                                  >
                                    {opt.isPremiumExclusive ? (
                                      <Crown className="w-2.5 h-2.5" />
                                    ) : (
                                      <Lock className="w-2.5 h-2.5" />
                                    )}
                                    <span>{opt.lockLabel}</span>
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#1F1F1C]/68 leading-snug">
                                {opt.desc}
                              </p>
                            </div>
                            <div className="pt-0.5 shrink-0">
                              {isActive ? (
                                <CheckCircle2 className="w-4 h-4 text-[#2E5239]" />
                              ) : opt.locked ? (
                                <Lock className="w-3.5 h-3.5 text-[#9A6B2F]" />
                              ) : (
                                <span className="block w-4 h-4 rounded-full border-2 border-[#C8B9A6]" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-display font-extrabold text-[#1F1F1C]">
                        اختر القالب التراثي للمشجرة (7 تصاميم فاخرة)
                      </h3>
                      <span className="text-[11px] text-[#9A6B2F] font-bold">
                        {subscriptionContext.isBasic
                          ? 'الباقة الأساسية · قالب 7'
                          : 'متجهي 100%'}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {HERITAGE_POSTER_TEMPLATES.map((tpl, idx) => {
                        const isLockedForBasic =
                          subscriptionContext.isBasic &&
                          tpl.id !== 'modern_platform';
                        const isPicked = !isLockedForBasic && template === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => {
                              if (isLockedForBasic) {
                                triggerPremiumStudioUpgrade(
                                  `قالب «${tpl.nameAr}» — حصري للباقة المميزة`,
                                  'رقِّ إلى الباقة المميزة لفتح القوالب التراثية الـ 7 الفاخرة، ومقاسات الطباعة حتى A0 والطومار، والتصدير بجميع الصيغ.'
                                );
                                return;
                              }
                              setTemplate(tpl.id);
                            }}
                            className={`w-full text-right p-3 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                              isPicked
                                ? 'bg-[#EDF5F0] border-[#2E5239] shadow-2xs'
                                : isLockedForBasic
                                  ? 'bg-[#FAF3E1]/60 hover:bg-[#FAF3E1] border-[#C8943A]/45 opacity-90'
                                  : 'bg-[#F5F1E8]/70 hover:bg-[#F5F1E8] border-[#D8C7B2]'
                            }`}
                          >
                            {/* Visual Mini Palette Swatch Card */}
                            <div
                              className="w-12 h-14 rounded-xl border border-[#D8C7B2] overflow-hidden shrink-0 flex flex-col shadow-2xs relative"
                              style={{ backgroundColor: tpl.previewSwatches[0] }}
                            >
                              <div
                                className="h-3.5 w-full"
                                style={{ backgroundColor: tpl.previewSwatches[1] }}
                              />
                              <div className="flex-1 flex items-center justify-center p-1">
                                <div
                                  className="w-6 h-6 rounded-full border flex items-center justify-center"
                                  style={{
                                    backgroundColor: tpl.previewSwatches[2],
                                    borderColor: tpl.previewSwatches[1],
                                  }}
                                >
                                  {isLockedForBasic && (
                                    <Lock className="w-3 h-3 text-[#FAF7F2]" />
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex-1 min-w-0 space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs sm:text-[13px] font-display font-extrabold text-[#1F1F1C] truncate">
                                  {idx + 1}. {tpl.nameAr}
                                </span>
                                {isPicked ? (
                                  <CheckCircle2 className="w-4 h-4 text-[#2E5239] shrink-0" />
                                ) : isLockedForBasic ? (
                                  <span className="text-[10px] font-display font-extrabold px-1.5 py-0.5 rounded-md bg-[#9A6B2F] text-[#FAF7F2] inline-flex items-center gap-1 shrink-0">
                                    <Crown className="w-2.5 h-2.5" />
                                    <span>حصري للباقة المميزة</span>
                                  </span>
                                ) : null}
                              </div>
                              <p className="text-[11px] text-[#1F1F1C]/70 leading-relaxed">
                                {tpl.subtitleAr}
                              </p>
                              <p className="text-[10.5px] text-[#9A6B2F] font-semibold">
                                {isLockedForBasic
                                  ? 'اضغط للترقية الفورية وفتح القوالب السبعة'
                                  : tpl.idealForAr}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick Live Display Switches synced with My Tree */}
                  <div className="pt-4 border-t border-[#D8C7B2] space-y-2.5">
                    <h4 className="text-xs font-display font-extrabold text-[#1F1F1C]">
                      خيارات العرض المتزامنة مع «شجرتي»
                    </h4>
                    <div className="divide-y divide-[#D8C7B2]/75 rounded-2xl border border-[#D8C7B2] bg-[#F5F1E8]/60 px-3.5">
                      {(
                        [
                          {
                            label: 'إظهار التواريخ (الميلاد / الوفاة)',
                            checked: showDates,
                            onToggle: () => setShowDates((v) => !v),
                          },
                          {
                            label: 'إظهار الألقاب والصفات والكنى',
                            checked: showTitles,
                            onToggle: () => setShowTitles((v) => !v),
                          },
                          {
                            label: 'إظهار رموز المتوفين (رحمهم الله)',
                            checked: showDeceasedMarkers,
                            onToggle: () => setShowDeceasedMarkers((v) => !v),
                          },
                          {
                            label: 'عرض الذكور فقط (إخفاء الإناث في اللوحة)',
                            checked: hideFemalesOverride,
                            onToggle: () => setHideFemalesOverride((v) => !v),
                          },
                        ] as const
                      ).map((sw) => (
                        <label
                          key={sw.label}
                          className="py-2.5 flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <span className="text-xs font-display font-bold text-[#1F1F1C]">
                            {sw.label}
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={sw.checked}
                            onClick={sw.onToggle}
                            className={`w-10 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                              sw.checked ? 'bg-[#2E5239]' : 'bg-[#D8C7B2]'
                            }`}
                          >
                            <span
                              className={`block w-5 h-5 rounded-full bg-[#FAF7F2] shadow-xs transition-transform ${
                                sw.checked ? '-translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* ============================================================
                  TAB 2: ACCREDITATION, LINEAGE, SEAL & SOVEREIGN EDITION ARCHIVE
                 ============================================================ */}
              {activeTab === 'accreditation' && (
                <div className="space-y-4">
                  {/* Primary Titles & Homelands */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-display font-extrabold text-[#9A6B2F]">
                      العنوان والنسب والمواطن
                    </h3>
                    <div>
                      <label className="block text-[11px] font-bold text-[#1F1F1C]/80 mb-1">
                        عنوان المشجرة الرئيسي
                      </label>
                      <input
                        type="text"
                        value={posterTitle}
                        onChange={(e) => setPosterTitle(e.target.value)}
                        className="w-full min-h-[38px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-[#1F1F1C]/80 mb-1">
                          سطر النسب الفرعي
                        </label>
                        <input
                          type="text"
                          value={subtitle}
                          onChange={(e) => setSubtitle(e.target.value)}
                          className="w-full min-h-[38px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#1F1F1C]/80 mb-1">
                          القبيلة / البيت الجامع (للدرع والقلادة)
                        </label>
                        <input
                          type="text"
                          value={tribeOrHouseName}
                          onChange={(e) => setTribeOrHouseName(e.target.value)}
                          className="w-full min-h-[38px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#1F1F1C]/80 mb-1">
                        حواضر ومواطن الأسرة والبلدان
                      </label>
                      <input
                        type="text"
                        value={homelands}
                        onChange={(e) => setHomelands(e.target.value)}
                        className="w-full min-h-[38px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                      />
                    </div>
                  </div>

                  {/* Authorized Lineage Stations (Zero Locked Leakage) + Optional Manual Custom Elders */}
                  <div className="pt-3 border-t border-[#D8C7B2] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-display font-extrabold text-[#9A6B2F]">
                        محطات عمود النسب المعتمدة في اللوحة (بحد أقصى 5 على الجذع)
                      </h3>
                      <span className="text-[10.5px] text-[#1F1F1C]/60">
                        {mappedTree.authorizedLineage.trunkStations.length} محطة
                      </span>
                    </div>

                    {mappedTree.authorizedLineage.trunkStations.length > 0 ? (
                      <div className="space-y-1">
                        {mappedTree.authorizedLineage.trunkStations.map((st, idx) => (
                          <div
                            key={st.id}
                            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-xs ${
                              st.kind === 'verified_gap'
                                ? 'bg-[#FAF3E1] border-[#C8943A]/55 border-dashed text-[#784E14]'
                                : 'bg-[#EDF5F0]/75 border-[#2E5239]/25 text-[#1F1F1C]'
                            }`}
                          >
                            <span className="font-display font-bold truncate">
                              {st.kind === 'verified_gap'
                                ? st.name
                                : `${idx + 1}. ${st.name}`}
                            </span>
                            <span className="text-[10.5px] font-semibold opacity-75 shrink-0">
                              {st.kind === 'verified_gap'
                                ? 'حلقات محمية · باقة مميزة'
                                : st.roleLabel || 'موثق'}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#1F1F1C]/65 bg-[#F5F1E8] border border-[#D8C7B2] rounded-xl px-3 py-2">
                        النطاق النشط يعرض شجرة العائلة مباشرةً بدءاً من الجد الجامع.
                      </p>
                    )}

                    {mappedTree.authorizedLineage.royalNasabFriezeText && (
                      <div className="rounded-xl bg-[#FAF3E1] border border-[#C8943A]/50 px-3 py-2 text-[11px] text-[#6E4711] font-display font-bold leading-relaxed">
                        ✦ إفريز عمود النسب السلطاني مفعّل — يعرض السلسلة النسبية المتصلة كاملةً بوضوح متحفي أسفل اللوحة (أو في صدر طومار المخطوطة).
                      </div>
                    )}

                    <div className="pt-1 space-y-2">
                      <label className="block text-[11px] font-bold text-[#1F1F1C]/75">
                        إضافة أجداد أسريين إضافيين يدوياً (اختياري)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={newAncestorInput}
                          onChange={(e) => setNewAncestorInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddAncestor();
                            }
                          }}
                          placeholder="أضف جداً أسرياً إضافياً..."
                          className="flex-1 min-h-[36px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                        />
                        <button
                          type="button"
                          onClick={handleAddAncestor}
                          className="min-h-[36px] px-3 rounded-xl bg-[#2E5239] hover:bg-[#23412C] text-[#FAF7F2] text-xs font-display font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة</span>
                        </button>
                      </div>
                      {extraCustomAncestors.length > 0 && (
                        <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
                          {extraCustomAncestors.map((anc, idx) => (
                            <div
                              key={`${anc}_${idx}`}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#F5F1E8] border border-[#D8C7B2] text-xs"
                            >
                              <span className="font-display font-bold text-[#1F1F1C] truncate">
                                {idx + 1}. {anc}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveAncestor(idx, -1)}
                                  aria-label="تحريك لأعلى"
                                  className="p-1 rounded-lg hover:bg-[#E8DED2] disabled:opacity-35 cursor-pointer"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === extraCustomAncestors.length - 1}
                                  onClick={() => handleMoveAncestor(idx, 1)}
                                  aria-label="تحريك لأسفل"
                                  className="p-1 rounded-lg hover:bg-[#E8DED2] disabled:opacity-35 cursor-pointer"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExtraCustomAncestors((prev) =>
                                      prev.filter((_, i) => i !== idx)
                                    )
                                  }
                                  aria-label="حذف"
                                  className="p-1 rounded-lg hover:bg-[#FDF1EE] text-[#A84327] cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quran Verse, Hadith, Historical Intro & Sources */}
                  <div className="pt-3 border-t border-[#D8C7B2] space-y-2.5">
                    <h3 className="text-xs font-display font-extrabold text-[#9A6B2F]">
                      الآية والحديث والمقدمة والمصادر
                    </h3>
                    <div>
                      <label className="block text-[11px] font-bold text-[#1F1F1C]/80 mb-1">
                        الآية القرآنية في الترويسة
                      </label>
                      <textarea
                        rows={2}
                        value={quranVerse}
                        onChange={(e) => setQuranVerse(e.target.value)}
                        className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] p-2.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#1F1F1C]/80 mb-1">
                        الحديث الشريف في القوس / الترويسة
                      </label>
                      <textarea
                        rows={2}
                        value={hadithText}
                        onChange={(e) => setHadithText(e.target.value)}
                        className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] p-2.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#1F1F1C]/80 mb-1">
                        مقدمة ونبذة تاريخية عن الأسرة
                      </label>
                      <textarea
                        rows={3}
                        value={historicalIntro}
                        onChange={(e) => setHistoricalIntro(e.target.value)}
                        className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] p-2.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#1F1F1C]/80 mb-1">
                        هوامش التوثيق والمصادر المعتمدة
                      </label>
                      <textarea
                        rows={2}
                        value={sourcesAndNotes}
                        onChange={(e) => setSourcesAndNotes(e.target.value)}
                        className="w-full rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] p-2.5 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                      />
                    </div>
                  </div>

                  {/* Traditional Accreditation & Custom Family Seal Upload */}
                  <div className="pt-3 border-t border-[#D8C7B2] space-y-2.5">
                    <h3 className="text-xs font-display font-extrabold text-[#9A6B2F]">
                      بيانات التوثيق العرفي والاعتماد والختم الرسمي
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-[#1F1F1C]/80 mb-1">
                          جمع وإعداد
                        </label>
                        <input
                          type="text"
                          value={preparedBy}
                          onChange={(e) => setPreparedBy(e.target.value)}
                          className="w-full min-h-[38px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#1F1F1C]/80 mb-1">
                          مراجعة وتدقيق نسبي
                        </label>
                        <input
                          type="text"
                          value={reviewedBy}
                          onChange={(e) => setReviewedBy(e.target.value)}
                          className="w-full min-h-[38px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-[#1F1F1C]/80 mb-1">
                          صفة المعتمد
                        </label>
                        <select
                          value={
                            APPROVER_ROLE_PRESETS.includes(approverRole)
                              ? approverRole
                              : APPROVER_ROLE_PRESETS[0]
                          }
                          onChange={(e) => setApproverRole(e.target.value)}
                          className="w-full min-h-[38px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                        >
                          {APPROVER_ROLE_PRESETS.map((roleOpt) => (
                            <option key={roleOpt} value={roleOpt}>
                              {roleOpt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#1F1F1C]/80 mb-1">
                          اسم المعتمد
                        </label>
                        <input
                          type="text"
                          value={approverName}
                          onChange={(e) => setApproverName(e.target.value)}
                          placeholder="مثال: الشيخ عبد الله بن محمد"
                          className="w-full min-h-[38px] rounded-xl bg-[#FDFBF7] border border-[#D8C7B2] px-3 text-xs text-[#1F1F1C] focus:outline-none focus:border-[#2E5239]"
                        />
                      </div>
                    </div>

                    {/* Optional Custom Seal / Logo Upload */}
                    <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-display font-bold text-[#1F1F1C]">
                          ختم أو شعار الأسرة الاختياري (PNG / JPG)
                        </span>
                        <input
                          ref={sealFileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleUploadSealImage}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => sealFileInputRef.current?.click()}
                          className="h-8 px-3 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-xs font-display font-bold text-[#2E5239] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{customSealDataUrl ? 'تغيير الشعار' : 'رفع شعار'}</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        value={sealTitle}
                        onChange={(e) => setSealTitle(e.target.value)}
                        placeholder="نص الختم الدائري الرسمي"
                        className="w-full min-h-[34px] rounded-lg bg-[#FDFBF7] border border-[#D8C7B2] px-2.5 text-xs text-[#1F1F1C]"
                      />
                      {customSealDataUrl && (
                        <div className="flex items-center justify-between gap-3 pt-1">
                          <div className="flex items-center gap-2">
                            <img
                              src={customSealDataUrl}
                              alt="شعار الأسرة المرفوع"
                              className="w-10 h-10 rounded-full object-cover border border-[#8C2D22]"
                            />
                            <span className="text-[11px] font-bold text-[#2E5239]">
                              تم إدراج الشعار داخل إطار الختم الرسمي على اللوحة
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setCustomSealDataUrl(null)}
                            className="text-[11px] text-[#A84327] font-bold hover:underline cursor-pointer"
                          >
                            إزالة
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Sovereign Secured Platform Imprint & Sequential Editions Archive */}
                  <div className="pt-3 border-t border-[#D8C7B2]">
                    <div className="rounded-2xl bg-[#EDF5F0] border border-[#2E5239]/35 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-display font-extrabold text-[#2E5239]">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>القسم السيادي المؤمّن وترقيم الإصدارات التلقائي</span>
                        </div>
                        {isLoadingProfile && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2E5239]" />
                        )}
                      </div>

                      <div className="text-[11.5px] text-[#1F1F1C]/85 space-y-1 leading-relaxed">
                        <div>
                          <span className="text-[#1F1F1C]/60">بصمة التوثيق: </span>
                          <strong>
                            تصميم وتوثيق رقمي: منصة جذوري للأنساب (Juthori.com)
                          </strong>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>
                            <span className="text-[#1F1F1C]/60">الإصدار: </span>
                            <strong className="text-[#2E5239]">
                              {activeEditionLabel}
                            </strong>
                          </span>
                          <span>
                            <span className="text-[#1F1F1C]/60">كود الوثيقة: </span>
                            <strong className="font-mono text-[11px]">
                              {activeDocumentCode}
                            </strong>
                          </span>
                        </div>
                        <div>
                          <span className="text-[#1F1F1C]/60">التاريخ المعتمد: </span>
                          <strong>
                            {activeHijriDate} · {activeGregorianDate}
                          </strong>
                        </div>
                      </div>

                      {/* Collapsible Archive of Past Issued Editions */}
                      <div className="pt-2 border-t border-[#2E5239]/20">
                        <button
                          type="button"
                          onClick={() => setShowArchiveHistory((v) => !v)}
                          className="w-full flex items-center justify-between text-xs font-display font-bold text-[#2E5239] cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <History className="w-3.5 h-3.5" />
                            <span>
                              أرشيف الإصدارات السابقة لهذه الشجرة (
                              {serverState?.editions_history.length || 0})
                            </span>
                          </span>
                          {showArchiveHistory ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>

                        {showArchiveHistory && (
                          <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto">
                            {serverState &&
                            serverState.editions_history.length > 0 ? (
                              serverState.editions_history.map((ed) => (
                                <div
                                  key={`${ed.document_code}_${ed.edition_number}`}
                                  className="rounded-xl bg-[#FAF7F2] border border-[#D8C7B2] px-2.5 py-2 text-[11px] space-y-0.5"
                                >
                                  <div className="flex items-center justify-between gap-2 font-bold text-[#1F1F1C]">
                                    <span>{ed.edition_label}</span>
                                    <span className="font-mono text-[10.5px] text-[#9A6B2F]">
                                      {ed.document_code}
                                    </span>
                                  </div>
                                  <div className="text-[#1F1F1C]/65 flex flex-wrap gap-x-2">
                                    <span>{ed.nodes_count} فرد</span>
                                    <span>·</span>
                                    <span>{ed.hijri_date || ed.gregorian_date}</span>
                                  </div>
                                  {ed.change_summary && (
                                    <div className="text-[#2E5239] text-[10.5px]">
                                      {ed.change_summary}
                                    </div>
                                  )}
                                </div>
                              ))
                            ) : (
                              <p className="text-[11px] text-[#1F1F1C]/65 py-1">
                                لم تُصدر نسخة مطبعية سابقة لهذه الشجرة بعد — أول تصدير سيسجّل «الإصدار الأول» تلقائياً.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================
                  TAB 3: PAPER SIZE (A4 -> A0) & SMART MULTI-SHEET TILER
                 ============================================================ */}
              {activeTab === 'paper' && (
                <div className="space-y-4">
                  {/* Paper Size Selector */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-display font-extrabold text-[#1F1F1C]">
                      مقاس الورق القياسي (A4 حتى A0 + الطومار)
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {PAPER_SIZE_SPECS.map((spec) => {
                        const isLockedForBasic =
                          subscriptionContext.isBasic && spec.id !== 'A4';
                        const active = !isLockedForBasic && paperSize === spec.id;
                        return (
                          <button
                            key={spec.id}
                            type="button"
                            onClick={() => {
                              if (isLockedForBasic) {
                                triggerPremiumStudioUpgrade(
                                  `مقاس الطباعة ${spec.labelAr} — حصري للباقة المميزة`,
                                  'الباقة الأساسية تشمل مقاس A4 القياسي. رقِّ إلى الباقة المميزة لفتح جميع المقاسات الكبيرة (A3 حتى A0 والطومار) والتقسيم متعدد الأوراق.'
                                );
                                return;
                              }
                              setPaperSize(spec.id);
                            }}
                            className={`text-right p-2.5 rounded-xl border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#EDF5F0] border-[#2E5239] text-[#1F1F1C]'
                                : isLockedForBasic
                                  ? 'bg-[#FAF3E1]/60 hover:bg-[#FAF3E1] border-[#C8943A]/45 text-[#1F1F1C]/80'
                                  : 'bg-[#F5F1E8]/70 hover:bg-[#F5F1E8] border-[#D8C7B2] text-[#1F1F1C]/80'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-display font-extrabold">
                                {spec.labelAr}
                              </span>
                              {isLockedForBasic && (
                                <span className="text-[9.5px] font-display font-extrabold px-1.5 py-0.5 rounded bg-[#9A6B2F] text-[#FAF7F2] inline-flex items-center gap-0.5 shrink-0">
                                  <Crown className="w-2.5 h-2.5" />
                                  <span>مميزة</span>
                                </span>
                              )}
                            </div>
                            <div className="text-[10.5px] font-mono text-[#9A6B2F] mt-0.5 tabular-nums">
                              {spec.widthMm} × {spec.heightMm} مم
                            </div>
                            <div className="text-[10px] text-[#1F1F1C]/60 mt-0.5 leading-snug">
                              {isLockedForBasic
                                ? '👑 حصري للباقة المميزة'
                                : spec.bestForAr}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Orientation */}
                  <div className="space-y-2 pt-3 border-t border-[#D8C7B2]">
                    <h3 className="text-xs font-display font-extrabold text-[#1F1F1C]">
                      اتجاه الورقة
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'portrait', label: 'طولي (Portrait)' },
                          { id: 'landscape', label: 'عرضي (Landscape)' },
                        ] as const
                      ).map((ori) => (
                        <button
                          key={ori.id}
                          type="button"
                          onClick={() => setOrientation(ori.id)}
                          className={`min-h-[38px] px-3 rounded-xl border text-xs font-display font-bold cursor-pointer transition-colors ${
                            orientation === ori.id
                              ? 'bg-[#2E5239] border-[#2E5239] text-[#FAF7F2]'
                              : 'bg-[#F5F1E8] border-[#D8C7B2] text-[#1F1F1C]'
                          }`}
                        >
                          {ori.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Smart Clarity Advisor */}
                  <div
                    className={`rounded-2xl border p-3.5 space-y-2 ${
                      clarityAdvisor.clarityGrade === 'excellent'
                        ? 'bg-[#EDF5F0] border-[#2E5239]/40'
                        : clarityAdvisor.clarityGrade === 'good'
                          ? 'bg-[#FAF3E1] border-[#C8943A]/45'
                          : 'bg-[#FDF1EE] border-[#D97757]/55'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-display font-extrabold text-[#1F1F1C] inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#9A6B2F]" />
                        <span>مستشار الوضوح والتقسيم الذكي</span>
                      </span>
                      <span className="text-[11px] font-mono font-bold text-[#2E5239] tabular-nums">
                        ~{clarityAdvisor.estimatedNameHeightMm} مم/اسم
                      </span>
                    </div>
                    <div className="text-xs font-display font-bold text-[#1F1F1C]">
                      {clarityAdvisor.clarityLabelAr}
                    </div>
                    <p className="text-[11px] text-[#1F1F1C]/75 leading-relaxed">
                      {clarityAdvisor.adviceAr}
                    </p>
                    <div className="text-[11px] text-[#1F1F1C]/65 tabular-nums">
                      الأبعاد المجمّعة النهائية: {clarityAdvisor.effectiveTotalWidthMm} ×{' '}
                      {clarityAdvisor.effectiveTotalHeightMm} مم (حجم الورقة الواحدة:{' '}
                      {orientedPageMm.widthMm} × {orientedPageMm.heightMm} مم)
                    </div>
                    {(paperSize !== clarityAdvisor.recommendedPaper ||
                      tilingGrid !== clarityAdvisor.recommendedGrid) &&
                      (subscriptionContext.isBasic &&
                      (clarityAdvisor.recommendedPaper !== 'A4' ||
                        clarityAdvisor.recommendedGrid !== '1x1') ? (
                        <button
                          type="button"
                          onClick={() =>
                            triggerPremiumStudioUpgrade(
                              `فتح مقاس ${clarityAdvisor.recommendedPaper} والتقسيم ${clarityAdvisor.recommendedGrid}`,
                              'رقِّ إلى الباقة المميزة لتطبيق المقاسات الكبيرة والتقسيم متعدد الأوراق بوضوح مطبعي مثالي.'
                            )
                          }
                          className="mt-1 h-8 px-3 rounded-lg bg-[#9A6B2F] hover:bg-[#7D5524] text-[#FAF7F2] text-[11px] font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Crown className="w-3.5 h-3.5" />
                          <span>
                            ترقية للباقة المميزة لفتح ({clarityAdvisor.recommendedPaper} ·{' '}
                            {clarityAdvisor.recommendedGrid})
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setPaperSize(clarityAdvisor.recommendedPaper);
                            setTilingGrid(clarityAdvisor.recommendedGrid);
                          }}
                          className="mt-1 h-8 px-3 rounded-lg bg-[#2E5239] hover:bg-[#223F2B] text-[#FAF7F2] text-[11px] font-display font-bold cursor-pointer transition-colors"
                        >
                          تطبيق المقترح المثالي ({clarityAdvisor.recommendedPaper} ·{' '}
                          {clarityAdvisor.recommendedGrid})
                        </button>
                      ))}
                  </div>

                  {/* Multi-Sheet Poster Tiling Grid */}
                  <div className="space-y-2.5 pt-3 border-t border-[#D8C7B2]">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-display font-extrabold text-[#1F1F1C] inline-flex items-center gap-1.5">
                        <Grid2x2 className="w-3.5 h-3.5 text-[#D97757]" />
                        <span>وضع الإخراج والتقسيم متعدد الأوراق</span>
                      </h3>
                      <span className="text-[10.5px] text-[#1F1F1C]/60">
                        تداخل لصق 12 مم + علامات قص
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {TILING_OPTIONS.map((opt) => {
                        const isLockedForBasic =
                          subscriptionContext.isBasic && opt.id !== '1x1';
                        const active = !isLockedForBasic && tilingGrid === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              if (isLockedForBasic) {
                                triggerPremiumStudioUpgrade(
                                  `التقسيم متعدد الأوراق (${opt.label}) — حصري للباقة المميزة`,
                                  'رقِّ إلى الباقة المميزة لتقسيم المشجرة على عدة ورقات (2×2 حتى 4×4) مع خريطة تجميع وهامش لصق 12 مم.'
                                );
                                return;
                              }
                              setTilingGrid(opt.id);
                            }}
                            className={`p-2.5 rounded-xl border text-right cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#FDF1EE] border-[#D97757] text-[#1F1F1C]'
                                : isLockedForBasic
                                  ? 'bg-[#FAF3E1]/60 hover:bg-[#FAF3E1] border-[#C8943A]/45 text-[#1F1F1C]/80'
                                  : 'bg-[#F5F1E8]/70 hover:bg-[#F5F1E8] border-[#D8C7B2] text-[#1F1F1C]/80'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-display font-extrabold">
                                {opt.label}
                              </span>
                              {isLockedForBasic && (
                                <Crown className="w-3 h-3 text-[#9A6B2F] shrink-0" />
                              )}
                            </div>
                            <div className="text-[10.5px] text-[#9A6B2F] font-semibold mt-0.5">
                              {isLockedForBasic
                                ? '👑 حصري للباقة المميزة'
                                : opt.sheetsLabel}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {parsedTiling.totalSheets > 1 && (
                      <label className="flex items-center justify-between gap-2 pt-1 text-xs font-display font-bold text-[#1F1F1C] cursor-pointer">
                        <span className="inline-flex items-center gap-1.5">
                          <Scissors className="w-3.5 h-3.5 text-[#D97757]" />
                          <span>إظهار خطوط التقطيع وأرقام الأوراق فوق المعاينة</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={showTilingPreviewLines}
                          onChange={(e) =>
                            setShowTilingPreviewLines(e.target.checked)
                          }
                          className="accent-[#D97757] w-4 h-4 cursor-pointer"
                        />
                      </label>
                    )}
                  </div>
                </div>
              )}

              {/* ============================================================
                  TAB 4: HIGH-RES PRINT EXPORT (PDF 300 DPI / SVG / PNG)
                 ============================================================ */}
              {activeTab === 'export' && (
                <div className="space-y-4">
                  {/* Live Auto-Edition Upgrade Notice */}
                  <div className="rounded-2xl bg-[#FAF3E1] border border-[#C8943A]/45 p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-display font-extrabold text-[#8C5A14]">
                      <Award className="w-4 h-4 shrink-0" />
                      <span>
                        {serverState?.will_increment_on_export
                          ? `تم رصد تحديث جديد — سيتم ترقية الوثيقة تلقائياً إلى «${serverState.next_edition_label}»`
                          : `جاهز للتصدير برقم «${activeEditionLabel}» (${activeDocumentCode})`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#1F1F1C]/75 leading-relaxed">
                      قبل تحميل أي ملف مطبعي يتم تثبيت رقم الإصدار وكود التحقق الرقمي وحفظ التخصيصات تلقائياً على خادم جذوري لضمان التسلسل الرسمي لإصدارات عائلتك.
                    </p>
                    <label className="flex items-center gap-2 text-[11px] font-display font-bold text-[#1F1F1C] cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={forceNewEdition}
                        onChange={(e) => setForceNewEdition(e.target.checked)}
                        className="accent-[#2E5239] w-3.5 h-3.5 cursor-pointer"
                      />
                      <span>
                        إصدار رقم جديد متسلسل ({serverState?.next_edition_label || 'الإصدار التالي'}) حتى لو لم تتغير الأسماء
                      </span>
                    </label>
                  </div>

                  {/* 3 Print-Ready Export Action Buttons */}
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={Boolean(activeExportKind)}
                      onClick={() => handleOfficialExport('pdf')}
                      className="w-full text-right p-4 rounded-2xl bg-[#2E5239] hover:bg-[#24422D] text-[#FAF7F2] transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-between gap-3 shadow-sm"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="text-sm font-display font-extrabold flex items-center gap-2">
                          <FileText className="w-4 h-4 shrink-0" />
                          <span>ملف PDF مطبعي عالي الدقة (300 DPI)</span>
                        </div>
                        <p className="text-[11px] text-[#FAF7F2]/80 leading-relaxed">
                          {parsedTiling.totalSheets > 1
                            ? `متعدد الصفحات (${parsedTiling.totalSheets + 1} صفحات): صفحة خريطة التجميع + ${parsedTiling.totalSheets} ورقات مقاس ${paperSize} مع هامش لصق 12 مم وعلامات القص ✂`
                            : `صفحة واحدة كاملة بالمقاس المليمتري الدقيق ${paperSize} (${orientedPageMm.widthMm} × ${orientedPageMm.heightMm} مم) جاهزة للمطبعة.`}
                        </p>
                      </div>
                      {activeExportKind === 'pdf' ? (
                        <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                      ) : (
                        <Download className="w-5 h-5 shrink-0" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(activeExportKind)}
                      onClick={() => handleOfficialExport('svg')}
                      className={`w-full text-right p-3.5 rounded-2xl border-2 text-[#1F1F1C] transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-between gap-3 ${
                        subscriptionContext.isBasic
                          ? 'bg-[#FAF3E1]/70 hover:bg-[#FAF3E1] border-[#C8943A]/55'
                          : 'bg-[#FAF7F2] hover:bg-[#F5F1E8] border-[#9A6B2F]'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs sm:text-[13px] font-display font-extrabold text-[#1F1F1C] flex flex-wrap items-center gap-2">
                          <FileCode2 className="w-4 h-4 text-[#9A6B2F] shrink-0" />
                          <span>ملف متجهي أصلي للمطابع الكبرى (Infinite Vector SVG)</span>
                          {subscriptionContext.isBasic && (
                            <span className="text-[10px] font-display font-extrabold px-1.5 py-0.5 rounded-md bg-[#9A6B2F] text-[#FAF7F2] inline-flex items-center gap-1">
                              <Crown className="w-2.5 h-2.5" />
                              <span>حصري للباقة المميزة</span>
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#1F1F1C]/65">
                          قابل للتكبير اللانهائي على جداريات A0 وما فوق بدون أي بكسلة.
                        </p>
                      </div>
                      {activeExportKind === 'svg' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#9A6B2F] shrink-0" />
                      ) : subscriptionContext.isBasic ? (
                        <Lock className="w-4 h-4 text-[#9A6B2F] shrink-0" />
                      ) : (
                        <Download className="w-4 h-4 text-[#9A6B2F] shrink-0" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(activeExportKind)}
                      onClick={() => handleOfficialExport('png')}
                      className={`w-full text-right p-3.5 rounded-2xl border text-[#1F1F1C] transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-between gap-3 ${
                        subscriptionContext.isBasic
                          ? 'bg-[#FAF3E1]/70 hover:bg-[#FAF3E1] border-[#C8943A]/55'
                          : 'bg-[#FAF7F2] hover:bg-[#F5F1E8] border-[#D8C7B2]'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs sm:text-[13px] font-display font-extrabold text-[#1F1F1C] flex flex-wrap items-center gap-2">
                          <ImageIcon className="w-4 h-4 text-[#D97757] shrink-0" />
                          <span>صورة فائقة الوضوح (Ultra-HD PNG 300 DPI)</span>
                          {subscriptionContext.isBasic && (
                            <span className="text-[10px] font-display font-extrabold px-1.5 py-0.5 rounded-md bg-[#9A6B2F] text-[#FAF7F2] inline-flex items-center gap-1">
                              <Crown className="w-2.5 h-2.5" />
                              <span>حصري للباقة المميزة</span>
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#1F1F1C]/65">
                          مثالية للمشاركة الفورية عبر واتساب الأسرة والعرض على الشاشات الكبيرة.
                        </p>
                      </div>
                      {activeExportKind === 'png' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#D97757] shrink-0" />
                      ) : subscriptionContext.isBasic ? (
                        <Lock className="w-4 h-4 text-[#9A6B2F] shrink-0" />
                      ) : (
                        <Download className="w-4 h-4 text-[#D97757] shrink-0" />
                      )}
                    </button>
                  </div>

                  {/* Future Museum-Framed Print Fulfillment Card */}
                  <div className="pt-3 border-t border-[#D8C7B2]">
                    <div className="rounded-2xl bg-[#F5F1E8] border border-[#D8C7B2] p-3.5 flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#FAF3E1] border border-[#C8943A]/45 text-[#9A6B2F] flex items-center justify-center shrink-0">
                        <Package className="w-4 h-4" />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="text-xs font-display font-extrabold text-[#1F1F1C]">
                          طلب طباعة متحفية مؤطرة وشحن لباب المنزل (قريباً في جذوري)
                        </div>
                        <p className="text-[11px] text-[#1F1F1C]/65 leading-relaxed">
                          طباعة فاخرة على كانفس قطني أو ورق أرشيفي مذهب داخل برواز خشبي مصنّع يدوياً مع شحن مباشر لدول الخليج والعالم العربي.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* LEFT INTERACTIVE LIVE PREVIEW STAGE (ZOOM, PAN & LIVE TILING OVERLAY) */}
          <section className="flex-1 min-w-0 min-h-[320px] bg-[#E8DED2] relative flex flex-col overflow-hidden">
            {/* Floating Zoom / Pan / Fit Controls */}
            <div className="px-4 py-2 bg-[#F5F1E8]/95 border-b border-[#D8C7B2] flex flex-wrap items-center justify-between gap-2 shrink-0 z-10">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.15).toFixed(2))))}
                  aria-label="تصغير المعاينة"
                  className="w-8 h-8 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] flex items-center justify-center cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="min-w-[52px] text-center font-mono text-xs font-bold text-[#1F1F1C] tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.2).toFixed(2))))}
                  aria-label="تكبير المعاينة"
                  className="w-8 h-8 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] flex items-center justify-center cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="h-8 px-2.5 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-[11px] font-display font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#2E5239]" />
                  <span>ملاءمة</span>
                </button>
                {(pan.x !== 0 || pan.y !== 0) && (
                  <button
                    type="button"
                    onClick={() => setPan({ x: 0, y: 0 })}
                    className="h-8 px-2 rounded-lg bg-[#FAF7F2] hover:bg-[#E8DED2] border border-[#D8C7B2] text-[#1F1F1C] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>توسيط</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[#1F1F1C]/70 font-display font-semibold">
                <span className="inline-flex items-center gap-1">
                  <Move className="w-3.5 h-3.5 text-[#9A6B2F]" />
                  <span>اسحب اللوحة للتحريك</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#2E5239] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {paperSize.toUpperCase()} ({orientation === 'portrait' ? 'طولي' : 'عرضي'})
                    {parsedTiling.totalSheets > 1 ? ` · شبكة ${tilingGrid}` : ''}
                  </span>
                </span>
              </div>
            </div>

            {/* Interactive Poster Viewport */}
            <div
              onPointerDown={handlePointerDownCanvas}
              onPointerMove={handlePointerMoveCanvas}
              onPointerUp={handlePointerUpCanvas}
              onPointerCancel={handlePointerUpCanvas}
              onWheel={(e) => {
                if (e.ctrlKey || e.metaKey) {
                  e.preventDefault();
                  const delta = e.deltaY < 0 ? 0.14 : -0.14;
                  setZoom((z) =>
                    Math.min(3.5, Math.max(0.45, Number((z + delta).toFixed(2))))
                  );
                }
              }}
              className={`flex-1 min-h-0 overflow-hidden flex items-center justify-center p-4 sm:p-6 select-none ${
                isDraggingCanvas ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <div
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                }}
                className="transition-transform duration-75 ease-out max-h-full max-w-full flex items-center justify-center"
              >
                <div className="bg-[#FAF7F2] rounded-lg shadow-2xl border border-[#C6B39A] overflow-hidden w-[min(78vw,640px)] lg:w-[min(48vw,680px)] max-h-[78vh] flex items-center justify-center">
                  <HeritageTreePosterRenderer
                    ref={posterSvgRef}
                    template={template}
                    root={mappedTree.root}
                    rootAncestorsChain={
                      mappedTree.authorizedLineage.authorizedAncestorNames
                    }
                    trunkStations={mappedTree.authorizedLineage.trunkStations}
                    modernUpperStationsTopDown={
                      mappedTree.authorizedLineage.modernUpperStationsTopDown
                    }
                    royalNasabFriezeText={
                      mappedTree.authorizedLineage.royalNasabFriezeText
                    }
                    metadata={posterMetadata}
                    showGenerationYears={showDates}
                    showTitles={showTitles}
                    showDeceasedMarkers={showDeceasedMarkers}
                    tilingOverlay={
                      showTilingPreviewLines && parsedTiling.totalSheets > 1
                        ? { cols: parsedTiling.cols, rows: parsedTiling.rows }
                        : null
                    }
                    className="w-full h-full max-h-[78vh] block"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default FamilyTreePrintStudioModal;
