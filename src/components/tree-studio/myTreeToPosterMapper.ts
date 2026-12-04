import type { InteractiveTreePerson } from '../InteractiveFamilyTreeBuilder';
import type { TreeDisplaySettings } from '../../utils/treeStudioConfig';
import type { LineageSearchResult } from '../../types/juthori';
import {
  PosterTreeNode,
  analyzePosterTree,
} from './treePosterLayoutEngine';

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

export interface MappedMyTreePosterBundle {
  root: PosterTreeNode;
  nodesCount: number;
  patriarchName: string;
  defaultPosterTitle: string;
  defaultSubtitle: string;
  defaultTribeOrHouseName: string;
  defaultHomelands: string;
  defaultAncestorsChain: string[];
  treeStructureSignature: string;
  activeFilterLabels: string[];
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
 * Deterministic structural fingerprint derived from all live individuals (IDs, names, parents, vital dates).
 * Any addition, edit, rename, or deletion in «شجرتي» immediately alters this hash so the German server
 * auto-increments the official sequential edition number on export!
 */
export function computeTreeStructureSignature(
  people: InteractiveTreePerson[],
  rootAncestorsChain: string[]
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

  const payload = `${canonicalRows.join('\n')}::ANC::${rootAncestorsChain
    .map((s) => s.trim())
    .filter(Boolean)
    .join('>')}`;

  // Dual 32-bit FNV-1a avalanche -> stable 16-hex-char structural digest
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
 * Live Zero-Isolation Mapper: transforms real `InteractiveTreePerson[]` and active screen filters
 * from «شجرتي» directly into a clean hierarchical `PosterTreeNode` + derived metadata & hash.
 */
export function mapMyTreeToPosterTree(params: {
  people: InteractiveTreePerson[];
  filters: MyTreeLiveFilterSnapshot;
  result: LineageSearchResult;
  verifiedSpineNames?: string[];
  customTitleFallback?: string;
}): MappedMyTreePosterBundle {
  const {
    people,
    filters,
    result,
    verifiedSpineNames = [],
    customTitleFallback,
  } = params;

  const familyName = (result.familyName || 'العائلة').trim();
  const activeFilterLabels: string[] = [];
  if (filters.hideFemales) activeFilterLabels.push('الذكور فقط (إخفاء الإناث)');
  else if (filters.femaleKunyaOnly) activeFilterLabels.push('عرض الإناث بالكنية فقط');
  if (filters.vitalStatusFilter === 'living') activeFilterLabels.push('الأحياء فقط');
  if (filters.vitalStatusFilter === 'deceased') activeFilterLabels.push('المتوفون فقط');
  if (filters.collapsedBranchIds.size > 0) {
    activeFilterLabels.push(`احترام ${filters.collapsedBranchIds.size} فرع مطوي`);
  }

  // Track which individuals actually have children in the complete real family tree
  const realChildCount = new Map<string, number>();
  for (const p of people) {
    if (p.fatherId) {
      realChildCount.set(p.fatherId, (realChildCount.get(p.fatherId) || 0) + 1);
    }
    if (p.motherId) {
      realChildCount.set(p.motherId, (realChildCount.get(p.motherId) || 0) + 1);
    }
  }

  // Build full parent->children adjacency BEFORE filtering so we can preserve lineage connectivity
  // even when vitalStatusFilter or hideFemales is active, and distinguish blood members from married-in spouses
  const allById = new Map<string, InteractiveTreePerson>();
  people.forEach((p) => allById.set(p.id, p));

  const isMarriedInSpouseOnly = (p: InteractiveTreePerson): boolean => {
    if (p.fatherId && allById.has(p.fatherId)) return false;
    if (p.motherId && allById.has(p.motherId)) return false;
    if (p.isRecordKeeper || p.isDirectSpineLineage || p.isBridgeAboveFamily) return false;
    if (Array.isArray(p.spouseIds) && p.spouseIds.length > 0) {
      // If any spouse has a blood parent or higher/equal lineage anchor, this node is a married-in spouse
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
      // Keep ancestors if they connect living descendants, otherwise filter out leaves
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

  for (const p of eligiblePeople) {
    const parentId =
      p.fatherId && eligibleById.has(p.fatherId)
        ? p.fatherId
        : p.motherId && eligibleById.has(p.motherId)
          ? p.motherId
          : undefined;
    if (parentId && parentId !== p.id) {
      parentOf.set(p.id, parentId);
      const list = childrenMap.get(parentId) || [];
      list.push(p);
      childrenMap.set(parentId, list);
    }
  }

  // Sort siblings according to active My Tree siblingSortOrder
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

  // Find root candidates (either focused branch root OR highest ancestor(s) without an in-set parent)
  let topRoots: InteractiveTreePerson[] = [];
  if (filters.focusSubtreeRootId && eligibleById.has(filters.focusSubtreeRootId)) {
    const focused = eligibleById.get(filters.focusSubtreeRootId)!;
    topRoots = [focused];
    activeFilterLabels.push(`التركيز على ذرية «${focused.firstName}»`);
  } else {
    topRoots = eligiblePeople.filter((p) => !parentOf.has(p.id));
    // Sort highest generationLevel first (oldest patriarch first)
    topRoots.sort((a, b) => (b.generationLevel || 0) - (a.generationLevel || 0));
  }

  const visited = new Set<string>();
  const buildPosterNode = (
    p: InteractiveTreePerson,
    depth: number
  ): PosterTreeNode => {
    visited.add(p.id);
    const isCollapsed = filters.collapsedBranchIds.has(p.id);
    const rawKids = isCollapsed ? [] : childrenMap.get(p.id) || [];
    const childNodes: PosterTreeNode[] = [];

    for (const kid of rawKids) {
      if (!visited.has(kid.id)) {
        childNodes.push(buildPosterNode(kid, depth + 1));
      }
    }

    const totalRealKids = realChildCount.get(p.id) || 0;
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
      hasOffspring: totalRealKids > 0,
      biographyNote: (p.biography || p.birthPlace || '').trim() || undefined,
      generation: depth + 1,
      gender: p.gender,
      badge,
      children: childNodes,
    };
  };

  let posterRoot: PosterTreeNode;
  if (topRoots.length === 1) {
    posterRoot = buildPosterNode(topRoots[0], 0);
  } else if (topRoots.length > 1) {
    // If the user has disconnected top-level siblings/branches, unify them cleanly under the family patriarch banner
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

  // Auto-derive upper ancestors chain:
  // 1) If focused on a branch, walk upward through real fathers above that focused branch first
  // 2) Then append verified Adam Tree / spine ancestors (excluding duplicates of the root name)
  const derivedAncestors: string[] = [];
  const seenAnc = new Set<string>([posterRoot.name.trim()]);

  if (filters.focusSubtreeRootId && allById.has(filters.focusSubtreeRootId)) {
    let cursor = allById.get(filters.focusSubtreeRootId);
    let guard = 0;
    while (cursor?.fatherId && allById.has(cursor.fatherId) && guard < 20) {
      const father = allById.get(cursor.fatherId)!;
      const nm = father.firstName.trim();
      if (nm && !seenAnc.has(nm)) {
        derivedAncestors.push(nm);
        seenAnc.add(nm);
      }
      cursor = father;
      guard++;
    }
  }

  for (const rawAnc of verifiedSpineNames) {
    const clean = (rawAnc || '').trim();
    if (!clean || seenAnc.has(clean)) continue;
    // Avoid duplicating the family name itself if it matches root
    if (clean === familyName && posterRoot.name.includes(familyName)) continue;
    derivedAncestors.push(clean);
    seenAnc.add(clean);
  }

  // Extract default homelands from result + unique birthPlaces of family elders
  const homelandSet = new Set<string>();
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
    homelandSet.size > 0
      ? Array.from(homelandSet).join(' — ')
      : 'المملكة العربية السعودية والوطن العربي';

  const stats = analyzePosterTree(posterRoot);
  const cleanFamilyTitle = familyName.startsWith('آل ')
    ? familyName
    : `أسرة ${familyName}`;
  const defaultPosterTitle =
    customTitleFallback?.trim() || `شجرة ${cleanFamilyTitle}`;
  const defaultSubtitle =
    result.rootTribeName && result.rootBranchName
      ? `ذرية ${posterRoot.name} — فرع ${result.rootBranchName} من ${result.rootTribeName}`
      : result.rootTribeName
        ? `ذرية ${posterRoot.name} من ${result.rootTribeName}`
        : `تفرعات وذرية ${posterRoot.name}`;

  const treeStructureSignature = computeTreeStructureSignature(
    eligiblePeople,
    derivedAncestors
  );

  return {
    root: posterRoot,
    nodesCount: stats.totalNodes,
    patriarchName: posterRoot.name,
    defaultPosterTitle,
    defaultSubtitle,
    defaultTribeOrHouseName:
      (result.rootTribeName || result.rootBranchName || cleanFamilyTitle).trim(),
    defaultHomelands,
    defaultAncestorsChain: derivedAncestors.slice(0, 14),
    treeStructureSignature,
    activeFilterLabels,
  };
}
