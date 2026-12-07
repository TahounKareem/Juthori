import type { InteractiveTreePerson, TreeSpineDepthMode } from '../InteractiveFamilyTreeBuilder';
import type { TreeDisplaySettings } from '../../utils/treeStudioConfig';
import type {
  AncestorCapsule,
  DashboardAccessCapabilities,
  LineageSearchResult,
  UpperAncestorNode,
} from '../../types/juthori';
import {
  PosterTreeNode,
  PosterTrunkStation,
  analyzePosterTree,
} from './treePosterLayoutEngine';
import type { FamilyNodeCustomOverlay } from '../../services/familyNodeOverlayService';
import { isPatrilinealFemaleNode } from '../../utils/familyTreeLayout';

export type PosterRootScope = 'tribal_roots' | 'family_only' | 'full_adam';

export interface MyTreeLiveFilterSnapshot {
  hideFemales: boolean;
  femaleKunyaOnly: boolean;
  vitalStatusFilter: 'all' | 'living' | 'deceased';
  showDates: boolean;
  showHonorific: boolean;
  showEpithet: boolean;
  showKunya: boolean;
  showDeceasedDignityFrame: boolean;
  siblingSortOrder: 'added' | 'birth_oldest';
  focusSubtreeRootId: string | null;
  collapsedBranchIds: Set<string>;
}

export interface PosterSubscriptionContext {
  subscriptionPlan: 'free' | 'basic' | 'premium';
  isPremium: boolean;
  isBasic: boolean;
  isFree: boolean;
  isRootUnlocked: boolean;
  areUpperAncestorsUnlocked: boolean;
  hasAdamConnection: boolean;
  canUseFullAdamScope: boolean;
  canUseTribalRootsScope: boolean;
  isConnectionUnconfirmed: boolean;
  hasLockedIntermediateNodes: boolean;
}

export interface ResolvedAuthorizedLineage {
  /** Effective scope after enforcing subscription & connection governance */
  effectiveScope: PosterRootScope;
  /** Up to 5 dignified major stations for the wooden trunk (ordered closest-to-family -> oldest root) */
  trunkStations: PosterTrunkStation[];
  /** Full authorized upper structural stations for Template 7 (ordered oldest/top -> closest/bottom) */
  modernUpperStationsTopDown: PosterTrunkStation[];
  /** Only unlocked/authorized ancestor names (NEVER includes locked intermediate names) */
  authorizedAncestorNames: string[];
  /** Continuous museum-grade Nasab narrative for the Royal Frieze (when full_adam or >5 unlocked upper stations) */
  royalNasabFriezeText: string | null;
  /** Short safe bottom ribbon text reflecting ONLY authorized stations */
  safeLineageRibbonText: string;
  /** True if any locked gap was folded into `⋯ اتصال نسبي موثق ⋯` */
  hasFoldedVerifiedGap: boolean;
}

export interface MappedMyTreePosterBundle {
  root: PosterTreeNode;
  nodesCount: number;
  patriarchName: string;
  familyHouseName: string;
  defaultPosterTitle: string;
  defaultSubtitle: string;
  defaultTribeOrHouseName: string;
  defaultHomelands: string;
  defaultHistoricalIntro?: string;
  defaultAncestorsChain: string[];
  authorizedLineage: ResolvedAuthorizedLineage;
  subscriptionContext: PosterSubscriptionContext;
  treeStructureSignature: string;
  activeFilterLabels: string[];
}

function cleanNaturalAncestorLabel(raw?: string): string {
  return (raw || '')
    .replace(/^(القبيلة الأم|الفرع الجامع|العائلة المباشرة|بيت العائلة المباشر)\s*:\s*/u, '')
    .trim();
}

function extractSortableYear(raw?: string): number {
  if (!raw) return Number.MAX_SAFE_INTEGER;
  const western = raw.replace(/[٠-٩]/g, (d) =>
    String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  );
  const match = western.match(/\d{3,4}/);
  return match ? Number(match[0]) : Number.MAX_SAFE_INTEGER;
}

function formatPersonNameForPoster(
  p: InteractiveTreePerson,
  filters: MyTreeLiveFilterSnapshot
): string {
  const first = (p.firstName || '').trim();
  const kunya = (p.kunya || '').trim();

  if (p.gender === 'female' && (filters.femaleKunyaOnly || p.femalePrivacyMasked)) {
    if (kunya) return kunya;
    return first ? `كريمة (${first.slice(0, 1)}.)` : 'كريمة الأسرة';
  }

  return first || p.familyName || 'فرد في الشجرة';
}

function formatPersonTitleForPoster(
  p: InteractiveTreePerson,
  filters: MyTreeLiveFilterSnapshot
): string | undefined {
  const parts: string[] = [];
  if (filters.showHonorific && p.honorificTitle && p.honorificTitle !== 'بدون') {
    parts.push(p.honorificTitle.trim());
  }
  if (filters.showEpithet && p.epithet?.trim()) {
    parts.push(p.epithet.trim());
  }
  if (
    filters.showKunya &&
    p.kunya?.trim() &&
    !(p.gender === 'female' && (filters.femaleKunyaOnly || p.femalePrivacyMasked))
  ) {
    parts.push(p.kunya.trim());
  }
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

/**
 * Resolves the user's true subscription & Adam-Tree governance context for the Print Studio.
 */
export function resolvePosterSubscriptionContext(params: {
  caps?: Partial<DashboardAccessCapabilities>;
  result: LineageSearchResult;
  spineNodes?: UpperAncestorNode[];
  capsules?: AncestorCapsule[];
  unlockedCapsules?: string[];
  isConnectionDisputedOrUnconfirmed?: boolean;
}): PosterSubscriptionContext {
  const {
    caps,
    result,
    spineNodes = [],
    capsules = [],
    unlockedCapsules = [],
    isConnectionDisputedOrUnconfirmed,
  } = params;

  const isConnectionUnconfirmed =
    isConnectionDisputedOrUnconfirmed ??
    (!result.matched ||
      result.lineageConfirmationStatus === 'disputed_by_user' ||
      result.lineageConfirmationStatus === 'pending' ||
      Boolean(result.requiresBlindDisambiguation));

  const subscriptionPlan: 'free' | 'basic' | 'premium' =
    caps?.subscriptionPlan === 'premium' || caps?.isVip
      ? 'premium'
      : caps?.subscriptionPlan === 'basic' || caps?.isRootUnlocked
        ? 'basic'
        : 'free';

  const isPremium = subscriptionPlan === 'premium';
  const isBasic = subscriptionPlan === 'basic';
  const isFree = subscriptionPlan === 'free';
  const isRootUnlocked = Boolean(caps?.isRootUnlocked || isBasic || isPremium);
  const areUpperAncestorsUnlocked = Boolean(
    caps?.areUpperAncestorsUnlocked || isPremium
  );

  // Detect real Adam Tree linkage (not alpha-only before merge, and has upper Adam spine)
  const hasAdamNodeInSpine = spineNodes.some(
    (n) =>
      n.name.includes('آدم') ||
      n.historicalEra === 'prophets_origins' ||
      n.historicalEra === 'ancient_kingdoms' ||
      (n.orderNumber >= 4 && n.dataLakeSource !== 'alpha_projects')
  );
  const hasAdamConnection =
    !isConnectionUnconfirmed &&
    !result.isAlphaOnlyBeforeMerge &&
    (Boolean(result.isAlphaMergedIntoAdam) ||
      Boolean(result.isAdamNodeEnrichedWithAlpha) ||
      hasAdamNodeInSpine);

  // Strict Print Studio Tier Governance:
  // - Free: studio locked
  // - Basic: strictly family_only (tribal_roots & full_adam locked for Premium)
  // - Premium: full access to tribal_roots & full_adam (when connected)
  const canUseTribalRootsScope = !isConnectionUnconfirmed && isPremium;
  const canUseFullAdamScope = isPremium && hasAdamConnection;

  const hasLockedIntermediateNodes =
    !isPremium &&
    !isConnectionUnconfirmed &&
    (capsules.some((c) => !unlockedCapsules.includes(c.id)) ||
      spineNodes.some(
        (n) =>
          n.orderNumber > 1 &&
          !n.isCodedStation &&
          (!n.capsuleId || !unlockedCapsules.includes(n.capsuleId))
      ));

  return {
    subscriptionPlan,
    isPremium,
    isBasic,
    isFree,
    isRootUnlocked,
    areUpperAncestorsUnlocked,
    hasAdamConnection,
    canUseFullAdamScope,
    canUseTribalRootsScope,
    isConnectionUnconfirmed,
    hasLockedIntermediateNodes,
  };
}

/**
 * Syncs the initial Studio `PosterRootScope` directly with the active depth selector in «شجرتي».
 */
export function resolveInitialPosterRootScope(params: {
  activeSpineDepth?: TreeSpineDepthMode;
  subCtx: PosterSubscriptionContext;
}): PosterRootScope {
  const { activeSpineDepth, subCtx } = params;
  if (subCtx.isConnectionUnconfirmed || !subCtx.canUseTribalRootsScope) {
    return 'family_only';
  }
  if (activeSpineDepth === 'family') {
    return 'family_only';
  }
  if (
    (activeSpineDepth === 'adam_full' || activeSpineDepth === 'historical_stock') &&
    subCtx.canUseFullAdamScope
  ) {
    return 'full_adam';
  }
  return 'tribal_roots';
}

function classifyStationTier(
  node: UpperAncestorNode,
  result: LineageSearchResult
): PosterTrunkStation['tier'] {
  if (node.orderNumber === 1 || node.code === 'FE0') return 'family_house';
  if (
    node.code === 'B0' ||
    (result.rootTribeName && node.name.includes(cleanNaturalAncestorLabel(result.rootTribeName)))
  ) {
    return 'tribe';
  }
  if (
    node.code === 'B1' ||
    node.code === 'B2' ||
    (result.rootBranchName && node.name.includes(cleanNaturalAncestorLabel(result.rootBranchName)))
  ) {
    return 'branch';
  }
  if (
    node.historicalEra === 'prophets_origins' ||
    node.historicalEra === 'ancient_kingdoms' ||
    node.name.includes('آدم') ||
    node.name.includes('عدنان') ||
    node.name.includes('قحطان')
  ) {
    return 'historical';
  }
  return 'ancestor';
}

function buildRoleLabelForStation(
  node: UpperAncestorNode,
  tier: PosterTrunkStation['tier']
): string {
  if (node.rankLabel?.trim()) return node.rankLabel.trim();
  if (tier === 'family_house') return 'بيت العائلة';
  if (tier === 'tribe') return 'القبيلة الأم';
  if (tier === 'branch') return 'الفرع الجامع';
  if (tier === 'historical') return 'العمود التاريخي';
  return 'سلسلة النسب الموثقة';
}

/**
 * STRICT SUBSCRIPTION GOVERNANCE & MASTERPIECE LINEAGE RESOLVER:
 * - Zero locked node leakage for Free & Basic tiers (locked intermediate chains are folded into
 *   a single dignified `⋯ اتصال نسبي موثق ⋯` marker with ZERO locked names exposed).
 * - Basic tier connected/enriched in Adam tree sees ONLY coded milestone stations (Family + Coded Branch + Coded Tribe).
 * - Premium tier sees full unlocked lineage with zero locked gaps, and unlocks `full_adam` up to آدم عليه السلام.
 * - Trunk is strictly capped at MAX 5 dignified stations; remaining full lineage to Adam (AS) flows into
 *   the museum-grade `Royal Continuous Nasab Frieze` (`وهو ابن ... بن ... إلى آدم عليه السلام`).
 */
export function resolveAuthorizedPosterLineage(params: {
  requestedScope: PosterRootScope;
  subCtx: PosterSubscriptionContext;
  result: LineageSearchResult;
  spineNodes: UpperAncestorNode[];
  unlockedCapsules?: string[];
  familyHouseName: string;
  patriarchName: string;
  focusedAboveAncestors?: string[];
  extraCustomAncestors?: string[];
}): ResolvedAuthorizedLineage {
  const {
    requestedScope,
    subCtx,
    result,
    spineNodes,
    unlockedCapsules = [],
    familyHouseName,
    patriarchName,
    focusedAboveAncestors = [],
    extraCustomAncestors = [],
  } = params;

  // Enforce tier permissions strictly
  let effectiveScope: PosterRootScope = requestedScope;
  if (effectiveScope === 'full_adam' && !subCtx.canUseFullAdamScope) {
    effectiveScope = subCtx.canUseTribalRootsScope ? 'tribal_roots' : 'family_only';
  }
  if (effectiveScope === 'tribal_roots' && !subCtx.canUseTribalRootsScope) {
    effectiveScope = 'family_only';
  }

  const cleanFamily = cleanNaturalAncestorLabel(familyHouseName);
  const cleanPatriarch = patriarchName.trim();

  // Helper: deduplicated family house station
  const makeFamilyHouseStation = (): PosterTrunkStation => ({
    id: `station_family_house_${cleanFamily}`,
    kind: 'station',
    name: cleanFamily,
    roleLabel: 'بيت العائلة',
    tier: 'family_house',
  });

  // =========================================================================
  // SCOPE 1: `family_only` («من اسم العائلة فقط»)
  // =========================================================================
  if (effectiveScope === 'family_only') {
    const stations: PosterTrunkStation[] = [];
    // Include focused above fathers inside user's own entered family if zoomed into a subtree
    focusedAboveAncestors.forEach((anc, idx) => {
      const clean = anc.trim();
      if (clean && clean !== cleanPatriarch) {
        stations.push({
          id: `focus_anc_${idx}`,
          kind: 'station',
          name: clean,
          roleLabel: 'عمود الأسرة المباشر',
          tier: 'ancestor',
        });
      }
    });
    if (cleanFamily && !cleanPatriarch.includes(cleanFamily)) {
      stations.push(makeFamilyHouseStation());
    }
    const cappedTrunk = stations.slice(0, 5);
    const names = stations
      .filter((s) => s.kind === 'station')
      .map((s) => s.name);

    return {
      effectiveScope,
      trunkStations: cappedTrunk,
      modernUpperStationsTopDown: [...stations].reverse(),
      authorizedAncestorNames: names,
      royalNasabFriezeText: null,
      safeLineageRibbonText:
        names.length > 0
          ? `ذرية ${cleanPatriarch} — بيت ${cleanFamily}`
          : `ذرية ${cleanPatriarch}`,
      hasFoldedVerifiedGap: false,
    };
  }

  // Sort spineNodes ascending by orderNumber (1 = family house -> higher = tribe -> Adam)
  const orderedSpine = [...spineNodes].sort(
    (a, b) => (a.orderNumber || 0) - (b.orderNumber || 0)
  );

  // Locate key milestones in orderedSpine
  const motherTribeIdx = (() => {
    const idxByCode = orderedSpine.findIndex(
      (n) =>
        n.orderNumber > 1 &&
        (n.code === 'B0' ||
          (result.rootTribeName &&
            cleanNaturalAncestorLabel(n.name) ===
              cleanNaturalAncestorLabel(result.rootTribeName)))
    );
    if (idxByCode >= 0) return idxByCode;
    // Fallback: highest coded tribal/branch node before ancient_kingdoms/prophets_origins
    let lastTribal = -1;
    orderedSpine.forEach((n, i) => {
      if (
        n.orderNumber > 1 &&
        n.historicalEra !== 'prophets_origins' &&
        n.historicalEra !== 'ancient_kingdoms' &&
        (n.isCodedStation || i <= 4)
      ) {
        lastTribal = i;
      }
    });
    if (lastTribal >= 0) return lastTribal;
    return orderedSpine.length > 1 ? orderedSpine.length - 1 : 0;
  })();

  const upperCutoffOrder =
    effectiveScope === 'full_adam'
      ? Number.MAX_SAFE_INTEGER
      : orderedSpine[motherTribeIdx]?.orderNumber ?? Number.MAX_SAFE_INTEGER;

  // Build authorized sequence (ordered closest-to-family -> oldest)
  // STRICT ZERO-LEAKAGE: locked nodes NEVER enter this array!
  const authorizedSequence: PosterTrunkStation[] = [];
  const seenNames = new Set<string>([cleanPatriarch]);
  let hasFoldedVerifiedGap = false;
  let pendingHiddenCount = 0;

  // 1) Any focused fathers above the subtree root (user's own entered family)
  focusedAboveAncestors.forEach((anc, idx) => {
    const clean = anc.trim();
    if (clean && !seenNames.has(clean)) {
      authorizedSequence.push({
        id: `focus_anc_${idx}`,
        kind: 'station',
        name: clean,
        roleLabel: 'عمود الأسرة المباشر',
        tier: 'ancestor',
      });
      seenNames.add(clean);
    }
  });

  // 2) Walk orderedSpine up to upperCutoffOrder with strict tier filtering
  for (const node of orderedSpine) {
    if (node.orderNumber > upperCutoffOrder) break;
    const cleanName = cleanNaturalAncestorLabel(node.name);
    if (!cleanName) continue;

    // Order 1 = Family House node
    if (node.orderNumber === 1) {
      if (!seenNames.has(cleanName)) {
        authorizedSequence.push({
          id: node.id || `fe0_${cleanName}`,
          kind: 'station',
          name: cleanName,
          roleLabel: 'بيت العائلة',
          tier: 'family_house',
        });
        seenNames.add(cleanName);
      }
      continue;
    }

    // Decide authorization for this upper spine node
    let isAuthorizedNode = false;
    if (subCtx.isPremium) {
      // Premium sees EVERY node in the selected scope (no locked gaps!)
      isAuthorizedNode = true;
    } else if (subCtx.isBasic) {
      // Basic tier governance:
      // - If connected/enriched in Adam Tree: ONLY Coded Milestone Nodes (`isCodedStation === true`)
      // - If on initial path with locked capsules: ONLY open coded stations or explicitly unlocked capsules
      // - NEVER leak locked intermediate nodes!
      const isUnlockedCapsule = Boolean(
        node.capsuleId && unlockedCapsules.includes(node.capsuleId)
      );
      if (subCtx.hasAdamConnection || result.isAlphaMergedIntoAdam || result.isAdamNodeEnrichedWithAlpha) {
        isAuthorizedNode = Boolean(node.isCodedStation);
      } else {
        isAuthorizedNode = Boolean(node.isCodedStation || isUnlockedCapsule);
      }
    }

    if (!isAuthorizedNode) {
      pendingHiddenCount += 1;
      continue;
    }

    // If 1+ locked/hidden intermediate nodes were skipped right before this open station,
    // emit a single dignified verified connection marker (ZERO names leaked!)
    if (pendingHiddenCount > 0) {
      hasFoldedVerifiedGap = true;
      authorizedSequence.push({
        id: `verified_gap_before_${node.id}`,
        kind: 'verified_gap',
        name: '⋯ اتصال نسبي موثق ⋯',
        roleLabel: 'سلسلة موثقة',
        tier: 'gap',
        hiddenCount: pendingHiddenCount,
      });
      pendingHiddenCount = 0;
    }

    if (!seenNames.has(cleanName)) {
      const tier = classifyStationTier(node, result);
      authorizedSequence.push({
        id: node.id,
        kind: 'station',
        name: cleanName,
        roleLabel: buildRoleLabelForStation(node, tier),
        tier,
      });
      seenNames.add(cleanName);
    }
  }

  // Fallback: if no upper stations came from spineNodes yet result has unlocked rootBranchName / rootTribeName
  if (
    authorizedSequence.length === 0 &&
    cleanFamily &&
    !seenNames.has(cleanFamily)
  ) {
    authorizedSequence.push(makeFamilyHouseStation());
    seenNames.add(cleanFamily);
  }
  if (
    authorizedSequence.length <= 1 &&
    !subCtx.isConnectionUnconfirmed &&
    (subCtx.isRootUnlocked || subCtx.isPremium)
  ) {
    const rb = cleanNaturalAncestorLabel(result.rootBranchName);
    const rt = cleanNaturalAncestorLabel(result.rootTribeName);
    if (rb && !seenNames.has(rb)) {
      authorizedSequence.push({
        id: `fallback_branch_${rb}`,
        kind: 'station',
        name: rb,
        roleLabel: 'الفرع الجامع',
        tier: 'branch',
      });
      seenNames.add(rb);
    }
    if (rt && !seenNames.has(rt)) {
      authorizedSequence.push({
        id: `fallback_tribe_${rt}`,
        kind: 'station',
        name: rt,
        roleLabel: 'القبيلة الأم',
        tier: 'tribe',
      });
      seenNames.add(rt);
    }
  }

  // Append any manual custom ancestors added by user (only when not conflicting/duplicating)
  // NOTE: For Basic tier, prevent manually leaking any locked node name from spineNodes
  const lockedNamesBlacklist = new Set<string>();
  if (!subCtx.isPremium) {
    for (const n of orderedSpine) {
      const isOpen =
        n.orderNumber === 1 ||
        n.isCodedStation ||
        Boolean(n.capsuleId && unlockedCapsules.includes(n.capsuleId));
      if (!isOpen) {
        lockedNamesBlacklist.add(cleanNaturalAncestorLabel(n.name));
      }
    }
  }

  extraCustomAncestors.forEach((rawCustom, idx) => {
    const clean = cleanNaturalAncestorLabel(rawCustom);
    if (!clean || seenNames.has(clean) || lockedNamesBlacklist.has(clean)) return;
    authorizedSequence.push({
      id: `custom_anc_${idx}`,
      kind: 'station',
      name: clean,
      roleLabel: 'نسب مضاف',
      tier: 'ancestor',
    });
    seenNames.add(clean);
  });

  // =========================================================================
  // MASTERPIECE RULE: MAX 5 STATIONS ON THE WOODEN TRUNK!
  // Remainder of unbroken historical lineage up to Adam (AS) goes into the
  // museum-grade `Royal Continuous Nasab Frieze`!
  // =========================================================================
  const MAX_TRUNK_STATIONS = 5;
  let trunkStations: PosterTrunkStation[] = [];
  let friezeOverflowStations: PosterTrunkStation[] = [];

  if (authorizedSequence.length <= MAX_TRUNK_STATIONS) {
    trunkStations = authorizedSequence;
  } else {
    // Keep the first 4 closest stations (e.g., Family House + nearest branches) + the Mother Tribe / 5th milestone
    const firstPart = authorizedSequence.slice(0, 4);
    const remaining = authorizedSequence.slice(4);
    const tribeLandmark =
      remaining.find((s) => s.kind === 'station' && s.tier === 'tribe') ||
      remaining[0];
    if (tribeLandmark && !firstPart.some((s) => s.id === tribeLandmark.id)) {
      trunkStations = [...firstPart, tribeLandmark];
    } else {
      trunkStations = authorizedSequence.slice(0, MAX_TRUNK_STATIONS);
    }
    // Never end trunk with a dangling gap
    while (
      trunkStations.length > 0 &&
      trunkStations[trunkStations.length - 1].kind === 'verified_gap'
    ) {
      trunkStations.pop();
    }
    friezeOverflowStations = authorizedSequence;
  }

  const authorizedAncestorNames = authorizedSequence
    .filter((s) => s.kind === 'station')
    .map((s) => s.name);

  // Build Royal Continuous Nasab Frieze text when `full_adam` is active OR when > 5 unlocked upper stations exist
  let royalNasabFriezeText: string | null = null;
  if (
    effectiveScope === 'full_adam' ||
    (subCtx.isPremium && friezeOverflowStations.length > MAX_TRUNK_STATIONS)
  ) {
    const fullChainNames = [cleanPatriarch, ...authorizedAncestorNames].filter(
      Boolean
    );
    const lastIsAdam = fullChainNames.some((nm) => nm.includes('آدم'));
    if (fullChainNames.length > 1) {
      const joined = fullChainNames.join(' بن ');
      royalNasabFriezeText = lastIsAdam
        ? `وهو ${joined} عليه السلام — سلسلة نسب متصلة وموثقة عبر منصة جذوري للأنساب`
        : `وهو ${joined} — امتداد عمود النسب التاريخي الموثق عبر منصة جذوري للأنساب`;
    }
  }

  // Safe short lineage ribbon (NEVER leaks locked names!)
  const safeRibbonParts: string[] = [cleanPatriarch];
  for (const st of trunkStations) {
    if (st.kind === 'verified_gap') {
      safeRibbonParts.push('⋯ اتصال نسبي موثق ⋯');
    } else if (st.name && st.name !== cleanPatriarch) {
      safeRibbonParts.push(st.name);
    }
  }
  const safeLineageRibbonText = safeRibbonParts.join(' ⬅️ ');

  // Modern Platform (Template 7) upper structural cards:
  // For `full_adam`, cap structural upper cards at 5 dignified milestones + show complete chain in Royal Frieze
  // For `tribal_roots`, show all authorized stations (max 7 if unlocked, with `⋯ اتصال نسبي موثق ⋯` preserved!)
  const modernUpperStationsTopDown =
    effectiveScope === 'full_adam'
      ? [...trunkStations].reverse()
      : [...authorizedSequence.slice(0, 7)].reverse();

  return {
    effectiveScope,
    trunkStations,
    modernUpperStationsTopDown,
    authorizedAncestorNames,
    royalNasabFriezeText,
    safeLineageRibbonText,
    hasFoldedVerifiedGap,
  };
}

/**
 * Deterministic structural fingerprint derived from all live individuals & authorized lineage scope.
 */
export function computeTreeStructureSignature(
  people: InteractiveTreePerson[],
  rootAncestorsChain: string[],
  rootScope: PosterRootScope = 'tribal_roots'
): string {
  const canonicalRows = [...people]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((p) =>
      [
        p.id,
        (p.firstName || '').trim(),
        (p.familyName || '').trim(),
        p.fatherId || '',
        p.motherId || '',
        p.gender,
        p.vitalStatus || '',
        (p.birthDateValue || '').trim(),
        (p.deathDateValue || '').trim(),
        (p.honorificTitle || '').trim(),
        (p.epithet || '').trim(),
        (p.kunya || '').trim(),
      ].join('|')
    );

  const payload = `${canonicalRows.join('\n')}::SCOPE::${rootScope}::ANC::${rootAncestorsChain
    .map((s) => s.trim())
    .filter(Boolean)
    .join('>')}`;

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `tree_${hex1}${hex2}`;
}

export function buildMyTreeFilterSnapshot(params: {
  displaySettings: TreeDisplaySettings;
  isInvitedGuestHideFemales?: boolean;
  focusSubtreeRootId: string | null;
  collapsedBranchIds: Set<string>;
}): MyTreeLiveFilterSnapshot {
  const {
    displaySettings,
    isInvitedGuestHideFemales = false,
    focusSubtreeRootId,
    collapsedBranchIds,
  } = params;
  return {
    hideFemales:
      displaySettings.femalePrivacyMode === 'hide_females' ||
      isInvitedGuestHideFemales,
    femaleKunyaOnly: displaySettings.femalePrivacyMode === 'kunya_only',
    vitalStatusFilter: displaySettings.vitalStatusFilter,
    showDates: displaySettings.showDates,
    showHonorific: displaySettings.showHonorific,
    showEpithet: displaySettings.showEpithet,
    showKunya: displaySettings.showKunya,
    showDeceasedDignityFrame: displaySettings.showDeceasedDignityFrame,
    siblingSortOrder: displaySettings.siblingSortOrder,
    focusSubtreeRootId,
    collapsedBranchIds,
  };
}

/**
 * Live Zero-Isolation Mapper with Strict Subscription Governance:
 * Transforms real `InteractiveTreePerson[]`, active filters, `spineNodes`, `caps`, and `rootScope`
 * directly into a clean hierarchical `PosterTreeNode` + authorized lineage + structural hash.
 */
export function mapMyTreeToPosterTree(params: {
  people: InteractiveTreePerson[];
  filters: MyTreeLiveFilterSnapshot;
  result: LineageSearchResult;
  spineNodes?: UpperAncestorNode[];
  capsules?: AncestorCapsule[];
  unlockedCapsules?: string[];
  caps?: Partial<DashboardAccessCapabilities>;
  isConnectionDisputedOrUnconfirmed?: boolean;
  rootScope?: PosterRootScope;
  extraCustomAncestors?: string[];
  customTitleFallback?: string;
  familyNodeOverlay?: FamilyNodeCustomOverlay | null;
}): MappedMyTreePosterBundle {
  const {
    people,
    filters,
    result,
    spineNodes = result.adamSpineNodes || [],
    capsules = result.capsules || [],
    unlockedCapsules = [],
    caps,
    isConnectionDisputedOrUnconfirmed,
    rootScope = 'tribal_roots',
    extraCustomAncestors = [],
    customTitleFallback,
    familyNodeOverlay,
  } = params;

  const familyName = cleanNaturalAncestorLabel(result.familyName || 'العائلة');
  const activeFilterLabels: string[] = [];
  if (filters.hideFemales) activeFilterLabels.push('الذكور فقط (إخفاء الإناث)');
  else if (filters.femaleKunyaOnly) activeFilterLabels.push('عرض الإناث بالكنية فقط');
  if (filters.vitalStatusFilter === 'living') activeFilterLabels.push('الأحياء فقط');
  if (filters.vitalStatusFilter === 'deceased') activeFilterLabels.push('المتوفون فقط');
  if (filters.collapsedBranchIds.size > 0) {
    activeFilterLabels.push(`احترام ${filters.collapsedBranchIds.size} فرع مطوي`);
  }

  const allById = new Map<string, InteractiveTreePerson>();
  people.forEach((p) => allById.set(p.id, p));

  // Track real patrilineal child counts in complete family tree (female nodes NEVER branch downward)
  const realChildCount = new Map<string, number>();
  for (const p of people) {
    if (p.fatherId) {
      const father = allById.get(p.fatherId);
      if (!father || !isPatrilinealFemaleNode(father)) {
        realChildCount.set(p.fatherId, (realChildCount.get(p.fatherId) || 0) + 1);
      }
    }
  }

  const isMarriedInSpouseOnly = (p: InteractiveTreePerson): boolean => {
    if (p.fatherId && allById.has(p.fatherId)) return false;
    if (p.motherId && allById.has(p.motherId)) return false;
    if (p.isRecordKeeper || p.isDirectSpineLineage || p.isBridgeAboveFamily) return false;
    if (Array.isArray(p.spouseIds) && p.spouseIds.length > 0) {
      return p.spouseIds.some((sid) => {
        const sp = allById.get(sid);
        if (!sp) return false;
        return Boolean(
          sp.fatherId ||
            sp.motherId ||
            sp.isRecordKeeper ||
            sp.isDirectSpineLineage ||
            sp.gender === 'male'
        );
      });
    }
    return false;
  };

  // Eligible individuals according to active My Tree display filters
  const eligiblePeople = people.filter((p) => {
    if (filters.hideFemales && p.gender === 'female') return false;
    if (isMarriedInSpouseOnly(p)) return false;
    if (filters.vitalStatusFilter === 'living' && p.vitalStatus === 'deceased') {
      return (realChildCount.get(p.id) || 0) > 0;
    }
    if (filters.vitalStatusFilter === 'deceased' && p.vitalStatus !== 'deceased') {
      return (realChildCount.get(p.id) || 0) > 0;
    }
    return true;
  });

  const eligibleById = new Map<string, InteractiveTreePerson>();
  eligiblePeople.forEach((p) => eligibleById.set(p.id, p));

  const childrenMap = new Map<string, InteractiveTreePerson[]>();
  const parentOf = new Map<string, string>();

  // Strict Patrilineal Branching Rule: ONLY male fathers may be assigned as `parentId`
  for (const p of eligiblePeople) {
    const candidateFather = p.fatherId ? eligibleById.get(p.fatherId) : undefined;
    const parentId =
      candidateFather && !isPatrilinealFemaleNode(candidateFather)
        ? candidateFather.id
        : undefined;
    if (parentId && parentId !== p.id) {
      parentOf.set(p.id, parentId);
      const list = childrenMap.get(parentId) || [];
      list.push(p);
      childrenMap.set(parentId, list);
    }
  }

  if (filters.siblingSortOrder === 'birth_oldest') {
    for (const [pid, kids] of childrenMap.entries()) {
      kids.sort(
        (a, b) =>
          extractSortableYear(a.birthDateValue) -
          extractSortableYear(b.birthDateValue)
      );
      childrenMap.set(pid, kids);
    }
  }

  let topRoots: InteractiveTreePerson[] = [];
  if (filters.focusSubtreeRootId && eligibleById.has(filters.focusSubtreeRootId)) {
    const focused = eligibleById.get(filters.focusSubtreeRootId)!;
    topRoots = [focused];
    activeFilterLabels.push(`التركيز على ذرية «${focused.firstName}»`);
  } else {
    topRoots = eligiblePeople.filter((p) => !parentOf.has(p.id));
    topRoots.sort((a, b) => (b.generationLevel || 0) - (a.generationLevel || 0));
  }

  const visited = new Set<string>();
  const buildPosterNode = (
    p: InteractiveTreePerson,
    depth: number
  ): PosterTreeNode => {
    visited.add(p.id);
    const isFemale = isPatrilinealFemaleNode(p);
    const isCollapsed = filters.collapsedBranchIds.has(p.id);
    const rawKids = isFemale || isCollapsed ? [] : childrenMap.get(p.id) || [];
    const childNodes: PosterTreeNode[] = [];

    if (!isFemale) {
      for (const kid of rawKids) {
        if (!visited.has(kid.id)) {
          childNodes.push(buildPosterNode(kid, depth + 1));
        }
      }
    }

    const totalRealKids = isFemale ? 0 : realChildCount.get(p.id) || 0;
    const birthYear = (p.birthDateValue || '').trim() || undefined;
    const deathYear = (p.deathDateValue || '').trim() || undefined;
    const badge = p.isRecordKeeper
      ? 'أمين السجل'
      : p.prestigeBadge && p.prestigeBadge !== 'none'
        ? p.prestigeBadge === 'family_dean'
          ? 'عميد الأسرة'
          : p.prestigeBadge === 'historical_figure'
            ? 'علم تاريخي'
            : p.prestigeBadge === 'heritage_keeper'
              ? 'حافظ الإرث'
              : undefined
        : undefined;

    return {
      id: p.id,
      name: formatPersonNameForPoster(p, filters),
      title: formatPersonTitleForPoster(p, filters),
      birthYear,
      deathYear,
      isDeceased: p.vitalStatus === 'deceased',
      hasOffspring: isFemale ? false : totalRealKids > 0,
      biographyNote: (p.biography || p.birthPlace || '').trim() || undefined,
      generation: depth + 1,
      gender: p.gender,
      badge,
      children: isFemale ? [] : childNodes,
    };
  };

  let posterRoot: PosterTreeNode;
  if (topRoots.length === 1) {
    posterRoot = buildPosterNode(topRoots[0], 0);
  } else if (topRoots.length > 1) {
    posterRoot = {
      id: `root_house_${familyName}`,
      name: `آل ${familyName.replace(/^آل\s+/u, '')}`,
      title: 'البيت الجامع',
      hasOffspring: true,
      generation: 1,
      children: topRoots.map((r) => buildPosterNode(r, 1)),
    };
  } else {
    posterRoot = {
      id: `root_empty_${familyName}`,
      name: familyName,
      title: 'الجد الجامع',
      hasOffspring: false,
      generation: 1,
      children: [],
    };
  }

  // Focused above fathers (within user's own entered family)
  const focusedAboveAncestors: string[] = [];
  if (filters.focusSubtreeRootId && allById.has(filters.focusSubtreeRootId)) {
    let cursor = allById.get(filters.focusSubtreeRootId);
    let guard = 0;
    while (cursor?.fatherId && allById.has(cursor.fatherId) && guard < 20) {
      const father = allById.get(cursor.fatherId)!;
      const nm = father.firstName.trim();
      if (nm) focusedAboveAncestors.push(nm);
      cursor = father;
      guard++;
    }
  }

  // Subscription & Lineage Governance Resolution (Zero Locked Leakage!)
  const subscriptionContext = resolvePosterSubscriptionContext({
    caps,
    result,
    spineNodes,
    capsules,
    unlockedCapsules,
    isConnectionDisputedOrUnconfirmed,
  });

  const authorizedLineage = resolveAuthorizedPosterLineage({
    requestedScope: rootScope,
    subCtx: subscriptionContext,
    result,
    spineNodes,
    unlockedCapsules,
    familyHouseName: familyName,
    patriarchName: posterRoot.name,
    focusedAboveAncestors,
    extraCustomAncestors,
  });

  // Apply user-isolated Direct Family custom overlay details cleanly onto the family root / metadata
  const overlayBadgeParts = [
    familyNodeOverlay?.kunya?.trim(),
    familyNodeOverlay?.epithet?.trim(),
    familyNodeOverlay?.wasmOrAzwa?.trim(),
  ].filter(Boolean) as string[];

  if (overlayBadgeParts.length > 0 && posterRoot.id === 'house_root_virtual') {
    const existingTitle = (posterRoot.title || '').trim();
    const combinedOverlayTitle = overlayBadgeParts.join(' · ');
    posterRoot.title = existingTitle
      ? `${existingTitle} · ${combinedOverlayTitle}`
      : combinedOverlayTitle;
  }

  // Extract default homelands (prioritize user's isolated familyNodeOverlay.detailedHomelands)
  const homelandSet = new Set<string>();
  const customOverlayHomelands = (familyNodeOverlay?.detailedHomelands || '').trim();
  if (customOverlayHomelands) {
    homelandSet.add(customOverlayHomelands);
  }
  const geoCandidates = [
    result.originRegion,
    result.matched_location,
    result.originCountry,
    ...(result.enrichedLocations || []),
  ];
  for (const g of geoCandidates) {
    const clean = (g || '').trim();
    if (clean && homelandSet.size < 4) {
      homelandSet.add(clean);
    }
  }
  for (const p of people) {
    const bp = (p.birthPlace || '').trim();
    if (bp && homelandSet.size < 4) {
      homelandSet.add(bp);
    }
  }
  const defaultHomelands =
    customOverlayHomelands ||
    (homelandSet.size > 0
      ? Array.from(homelandSet).join(' — ')
      : 'المملكة العربية السعودية والوطن العربي');

  const stats = analyzePosterTree(posterRoot);
  const cleanFamilyTitle = familyName.startsWith('آل ')
    ? familyName
    : `أسرة ${familyName}`;
  const defaultPosterTitle =
    customTitleFallback?.trim() || `شجرة ${cleanFamilyTitle}`;

  // Build subtitle respecting rootScope, tier permissions & private family overlay
  const canMentionTribe =
    authorizedLineage.effectiveScope !== 'family_only' &&
    subscriptionContext.canUseTribalRootsScope;
  const cleanRootTribe = cleanNaturalAncestorLabel(result.rootTribeName);
  const cleanRootBranch = cleanNaturalAncestorLabel(result.rootBranchName);
  const baseSubtitle =
    canMentionTribe && cleanRootTribe && cleanRootBranch
      ? `ذرية ${posterRoot.name} — فرع ${cleanRootBranch} من ${cleanRootTribe}`
      : canMentionTribe && cleanRootTribe
        ? `ذرية ${posterRoot.name} من ${cleanRootTribe}`
        : `تفرعات وذرية ${posterRoot.name} — ${cleanFamilyTitle}`;
  const defaultSubtitle =
    overlayBadgeParts.length > 0
      ? `${baseSubtitle} (${overlayBadgeParts.join(' · ')})`
      : baseSubtitle;

  const defaultHistoricalIntro =
    (familyNodeOverlay?.historicalBioNotes || '').trim() || undefined;

  const treeStructureSignature = computeTreeStructureSignature(
    eligiblePeople,
    authorizedLineage.authorizedAncestorNames,
    authorizedLineage.effectiveScope
  );

  return {
    root: posterRoot,
    nodesCount: stats.totalNodes,
    patriarchName: posterRoot.name,
    familyHouseName: familyName,
    defaultPosterTitle,
    defaultSubtitle,
    defaultTribeOrHouseName:
      canMentionTribe && (cleanRootTribe || cleanRootBranch)
        ? cleanRootTribe || cleanRootBranch
        : cleanFamilyTitle,
    defaultHomelands,
    defaultHistoricalIntro,
    defaultAncestorsChain: authorizedLineage.authorizedAncestorNames,
    authorizedLineage,
    subscriptionContext,
    treeStructureSignature,
    activeFilterLabels,
  };
}
