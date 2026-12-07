/**
 * Generative Adaptive Botanical, Symmetrical Axial Manuscript & Structured Grid Layout Engine
 * for Juthori Heritage Vector Tree Posters (1 to 1,000+ nodes, mathematically bounded & zero overlap).
 *
 * MASTERPIECE RULES:
 * 1. Strict `1 Leaf = 1 Real Registered Name` — ZERO empty filler leaves & ZERO phantom ornamental branches.
 * 2. Compact Proportional Crest for small founding trees (1–5 individuals): short 95–120px sturdy wooden bough,
 *    grand 120px crown medallion, 165px bold royal leaf / 60px golden fruit, framed by a non-botanical Arabesque halo.
 * 3. Strict Trunk Cap (MAX 5 dignified stations) + verified-gap connector (`⋯ اتصال نسبي موثق ⋯`) with zero locked leakage.
 * 4. Museum-grade `Royal Continuous Nasab Frieze` for complete lineage up to آدم عليه السلام (and top gilded cartouche in Ottoman Scroll).
 * 5. Full unified structural hierarchy in Template 7 (`modern_platform`) matching «شجرتي» 100%.
 */

export type PosterTemplateId =
  | 'diwani_gold'
  | 'classic_emerald'
  | 'tribal_grand'
  | 'najdi_documentary'
  | 'fruitful_medallions'
  | 'ottoman_scroll'
  | 'modern_platform';

export type PosterLayoutMode = 'canopy' | 'axial_scroll' | 'modern_grid';

export interface PosterTemplateMetadata {
  id: PosterTemplateId;
  nameAr: string;
  subtitleAr: string;
  idealForAr: string;
  layoutMode: PosterLayoutMode;
  previewSwatches: [string, string, string];
}

export const HERITAGE_POSTER_TEMPLATES: PosterTemplateMetadata[] = [
  {
    id: 'diwani_gold',
    nameAr: 'الديواني المذهّب الملكي',
    subtitleAr: 'تاج نباتي مذهب وقوس حديث صلة الرحم وأوراق زمردية وذهبية',
    idealForAr: 'مثالي للعائلات المتوسطة والكبيرة ولوحات المجالس الرسمية',
    layoutMode: 'canopy',
    previewSwatches: ['#F9F4E8', '#C69538', '#1F6F5C'],
  },
  {
    id: 'classic_emerald',
    nameAr: 'الأصالة الكلاسيكي الأخضر',
    subtitleAr: 'خلفية أطباق نجمية وقلادة الجد الجامع المذهّبة وأوراق خضراء مائلة',
    idealForAr: 'مثالي للشجرات العائلية الواضحة والطباعة المنزلية الفاخرة',
    layoutMode: 'canopy',
    previewSwatches: ['#FBF6EC', '#B8862D', '#217A3C'],
  },
  {
    id: 'tribal_grand',
    nameAr: 'دوحة القبائل والعشائر الكبرى',
    subtitleAr: 'أسماء البطون والأفخاذ منحنية على الأغصان الذهبية وختم رسمي للقبيلة',
    idealForAr: 'مثالي للقبائل والعشائر الضخمة ومتعددة الأفخاذ (100 – 1000+ فرد)',
    layoutMode: 'canopy',
    previewSwatches: ['#F8F2E4', '#B9872B', '#1F6B43'],
  },
  {
    id: 'najdi_documentary',
    nameAr: 'التوثيقي النجدي المعتمد',
    subtitleAr: 'إطار السدو التراثي ودوائر كريمية مذهبة للآباء وتوثيق الحواضر والاعتماد',
    idealForAr: 'مثالي للمشجرات الموثقة المعتمدة من عميد الأسرة ولجنة الأنساب',
    layoutMode: 'canopy',
    previewSwatches: ['#F7EFE1', '#8C5E2A', '#266A3E'],
  },
  {
    id: 'fruitful_medallions',
    nameAr: 'الدوحة المثمرة المشرقة',
    subtitleAr: 'ثمار ذهبية مشرقة للأسماء وقلادات الجذور الموثقة على الجذع',
    idealForAr: 'مثالي للوضوح الفائق للأسماء من مسافة بعيدة في القاعات والديوانيات',
    layoutMode: 'canopy',
    previewSwatches: ['#FDFBF5', '#F6DF6B', '#287D44'],
  },
  {
    id: 'ottoman_scroll',
    nameAr: 'طومار المخطوطة السلطانية والهاشمية',
    subtitleAr: 'رقّ معتق وعمود نسب محوري بشمسات لازوردية وطرر إجاصية للتراجم',
    idealForAr: 'مثالي للمخطوطات التاريخية وعمود النسب والتراجم الموثقة',
    layoutMode: 'axial_scroll',
    previewSwatches: ['#EFE3CC', '#1E4D8C', '#9C7A97'],
  },
  {
    id: 'modern_platform',
    nameAr: 'المنظور الهيكلي الحديث لمنصة جذوري',
    subtitleAr: 'بطاقات هيكلية متعامدة بألوان الأجيال وشارات التوثيق وإطار طباعة رسمي',
    idealForAr: 'مثالي لمن يفضل القراءة الهيكلية المنظمة المطابقة للوحة التفاعلية',
    layoutMode: 'modern_grid',
    previewSwatches: ['#FAF7F2', '#2E5239', '#D97757'],
  },
];

export interface PosterTreeNode {
  id: string;
  name: string;
  title?: string;
  birthYear?: string;
  deathYear?: string;
  isDeceased?: boolean;
  hasOffspring?: boolean;
  biographyNote?: string;
  generation?: number;
  gender?: 'male' | 'female';
  badge?: string;
  children: PosterTreeNode[];
}

export interface PosterTrunkStation {
  id: string;
  kind: 'station' | 'verified_gap';
  name: string;
  roleLabel?: string;
  tier: 'family_house' | 'branch' | 'tribe' | 'historical' | 'ancestor' | 'gap';
  hiddenCount?: number;
}

export interface PosterLayoutOptions {
  /** Authorized trunk stations (MAX 5), ordered closest-to-family -> oldest root */
  trunkStations?: PosterTrunkStation[];
  /** Authorized upper structural stations for Template 7, ordered oldest/top -> closest/bottom */
  modernUpperStationsTopDown?: PosterTrunkStation[];
  /** Full continuous Nasab text for the museum-grade Royal Nasab Frieze (full_adam / >5 unlocked stations) */
  royalNasabFriezeText?: string | null;
}

export interface PosterDocumentMetadata {
  posterTitle: string;
  subtitle?: string;
  tribeOrHouseName?: string;
  bismillah?: string;
  quranVerse?: string;
  hadithText?: string;
  homelands?: string;
  historicalIntro?: string;
  sourcesAndNotes?: string;
  preparedBy?: string;
  reviewedBy?: string;
  approverRole?: string;
  approvedBy?: string;
  editionNumber?: string;
  hijriDate?: string;
  gregorianDate?: string;
  verificationCode?: string;
  sealTitle?: string;
  customSealDataUrl?: string | null;
  showFooterWatermark?: boolean;
  /** Safe authorized lineage ribbon string (never contains locked names) */
  safeLineageRibbonText?: string;
  /** Continuous Royal Nasab Frieze text when Full Adam scope or >5 unlocked upper stations are active */
  royalNasabFriezeText?: string | null;
}

export interface PosterTreeStats {
  totalNodes: number;
  leafCount: number;
  internalCount: number;
  maxDepth: number;
  firstLevelCount: number;
  generationCounts: number[];
}

export interface PositionedCanopyNode {
  id: string;
  node: PosterTreeNode;
  depth: number;
  isRoot: boolean;
  isLeaf: boolean;
  isMajorBranch: boolean;
  parentId: string | null;
  branchIndex: number;
  subtreeWeight: number;
  x: number;
  y: number;
  /** Angle in degrees where 0 = top zenith, positive = right, negative = left */
  angleDeg: number;
  angleStartDeg: number;
  angleEndDeg: number;
  leafRotationDeg: number;
  nodeRadius: number;
  leafLength: number;
  leafWidth: number;
  fontSize: number;
}

export interface TaperedBranchEdge {
  id: string;
  parentId: string;
  childId: string;
  depth: number;
  branchIndex: number;
  childName: string;
  isMajorBranch: boolean;
  isLeafEdge: boolean;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  startThickness: number;
  endThickness: number;
  taperedPathD: string;
  centerlinePathD: string;
  readableTextPathD: string;
  highlightPathD: string;
  barkRidgePathD: string;
}

export interface TrunkAbsorbedMedallion {
  id: string;
  node: PosterTreeNode;
  x: number;
  y: number;
  radius: number;
  fontSize: number;
  roleLabel: string;
  yearsLabel: string;
}

export interface TrunkAncestorSlot {
  index: number;
  id: string;
  kind: 'station' | 'verified_gap';
  name: string;
  roleLabel?: string;
  tier: PosterTrunkStation['tier'];
  x: number;
  y: number;
  fontSize: number;
  maxWidth: number;
}

export interface DecorativeFoliageLeaf {
  stemX: number;
  stemY: number;
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
  shadeIndex: number;
  petioleLength: number;
}

export interface NasabFriezeBandBox {
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
}

export interface CanopyPosterLayout {
  mode: 'canopy';
  width: number;
  height: number;
  margin: number;
  headerBottomY: number;
  canopyCenterX: number;
  canopyCenterY: number;
  canopyRx: number;
  canopyRy: number;
  hadithArcPathD: string;
  trunkTopY: number;
  trunkBaseY: number;
  trunkTopHalfWidth: number;
  trunkBaseHalfWidth: number;
  trunkOutlinePathD: string;
  trunkRootFlaresD: string[];
  barkGrainPathsD: string[];
  /** True when the canopy has 1–5 real registered individuals (triggers Compact Proportional Crest + Arabesque Halo) */
  isSparseOrLinear: boolean;
  isCompactCrest: boolean;
  /** Subtle non-botanical Islamic Arabesque Medallion Ring behind compact crests (zero empty leaves!) */
  crestHalo: {
    cx: number;
    cy: number;
    outerRadius: number;
    innerRadius: number;
  } | null;
  crownRootNode: PositionedCanopyNode;
  absorbedTrunkNodes: TrunkAbsorbedMedallion[];
  /** Up to 5 dignified root stations (plus verified-gap badges) inscribed along the wooden trunk */
  trunkAncestorSlots: TrunkAncestorSlot[];
  /** Optional museum-grade Royal Continuous Nasab Frieze band at base of poster (when full_adam / >5 stations) */
  nasabFriezeBand: NasabFriezeBandBox | null;
  footerTopY: number;
  nodes: PositionedCanopyNode[];
  /** 100% REAL lineage wooden limbs connecting actual registered family members */
  edges: TaperedBranchEdge[];
  /** Always empty (`[]`) — strict Zero Phantom Branches rule */
  ornamentalEdges: TaperedBranchEdge[];
  /** Always empty (`[]`) — strict `1 Leaf = 1 Real Registered Name` rule */
  decorativeLeaves: DecorativeFoliageLeaf[];
  stats: PosterTreeStats;
  canopyNodeCount: number;
  adaptiveFont: {
    titleSize: number;
    subtitleSize: number;
    rootMedallionSize: number;
    parentNodeSize: number;
    leafNodeSize: number;
    bodyBoxSize: number;
  };
}

export interface AxialScrollNode {
  id: string;
  node?: PosterTreeNode;
  name: string;
  title?: string;
  biographyNote?: string;
  yearsLabel?: string;
  isSpineAncestor: boolean;
  isVerifiedGap?: boolean;
  isRoot: boolean;
  isMajorSpine: boolean;
  isLeaf: boolean;
  depth: number;
  side: 'center' | 'right' | 'left';
  x: number;
  y: number;
  radius: number;
  fontSize: number;
  colorVariant: 'lapis' | 'emerald' | 'gold' | 'parchment';
  underTurra?: {
    x: number;
    y: number;
    text: string;
    width: number;
    height: number;
  };
  cartouche?: {
    x: number;
    y: number;
    side: 'right' | 'left';
    text: string;
    width: number;
    height: number;
  };
}

export interface AxialScrollEdge {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  pathD: string;
  isSpineEdge: boolean;
  strokeWidth: number;
}

export interface AxialScrollLayout {
  mode: 'axial_scroll';
  width: number;
  height: number;
  margin: number;
  spineX: number;
  spineStartY: number;
  spineEndY: number;
  headerBottomY: number;
  footerTopY: number;
  isLinearManuscript: boolean;
  /** Top gilded narrative medallion in صدر الطومار above the Grand Patriarch Shamsa (for Full Adam / >5 ancestors) */
  topNasabCartouche?: {
    x: number;
    y: number;
    width: number;
    height: number;
    title: string;
    text: string;
  };
  closingPearCartouche?: {
    x: number;
    y: number;
    width: number;
    height: number;
    title: string;
    subtitle: string;
  };
  nodes: AxialScrollNode[];
  edges: AxialScrollEdge[];
  stats: PosterTreeStats;
  adaptiveFont: {
    titleSize: number;
    subtitleSize: number;
    bodyBoxSize: number;
  };
}

export interface ModernGridNode {
  id: string;
  node: PosterTreeNode;
  /** Distinguishes real entered family members from authorized upper root stations & verified-gap markers */
  nodeKind:
    | 'member'
    | 'tribe'
    | 'branch'
    | 'family_house'
    | 'ancestor'
    | 'historical'
    | 'verified_gap';
  roleLabel?: string;
  depth: number;
  isRoot: boolean;
  isLeaf: boolean;
  x: number; // Center X
  y: number; // Top Y
  width: number;
  height: number;
  fontSize: number;
  generationIndex: number;
}

export interface ModernGridEdge {
  id: string;
  parentId: string;
  childId: string;
  pathD: string;
  generationIndex: number;
  isUpperSpineEdge?: boolean;
}

export interface ModernGridLayout {
  mode: 'modern_grid';
  width: number;
  height: number;
  margin: number;
  headerBottomY: number;
  ancestorsStripY: number;
  treeStartY: number;
  footerTopY: number;
  innerFrame: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  nasabFriezeBand: NasabFriezeBandBox | null;
  nodes: ModernGridNode[];
  edges: ModernGridEdge[];
  stats: PosterTreeStats;
  adaptiveFont: {
    titleSize: number;
    subtitleSize: number;
    bodyBoxSize: number;
  };
}

export type ComputedPosterLayout =
  | CanopyPosterLayout
  | AxialScrollLayout
  | ModernGridLayout;

interface WeightedTreeNode {
  node: PosterTreeNode;
  depth: number;
  weight: number;
  leafCount: number;
  branchIndex: number;
  children: WeightedTreeNode[];
}

const DEG_TO_RAD = Math.PI / 180;

export function getTemplateLayoutMode(template: PosterTemplateId): PosterLayoutMode {
  if (template === 'ottoman_scroll') return 'axial_scroll';
  if (template === 'modern_platform') return 'modern_grid';
  return 'canopy';
}

export function formatNodeYears(node: PosterTreeNode): string {
  const b = (node.birthYear || '').trim();
  const d = (node.deathYear || '').trim();
  if (b && d) return `${b} – ${d}`;
  if (d) return `ت ${d}`;
  if (b) return `و ${b}`;
  return '';
}

/**
 * Strict Patrilineal Poster Sanitizer:
 * Guarantees female nodes NEVER branch downward or produce descendant edges in any of the 7 print templates.
 */
export function enforcePatrilinealPosterTree(
  node: PosterTreeNode
): PosterTreeNode {
  if (node.gender === 'female') {
    return {
      ...node,
      hasOffspring: false,
      children: [],
    };
  }
  const rawChildren = Array.isArray(node.children) ? node.children : [];
  return {
    ...node,
    children: rawChildren.map((child) => enforcePatrilinealPosterTree(child)),
  };
}

export function analyzePosterTree(root: PosterTreeNode): PosterTreeStats {
  const safeRoot = enforcePatrilinealPosterTree(root);
  let totalNodes = 0;
  let leafCount = 0;
  let maxDepth = 0;
  const generationCounts: number[] = [];

  const visit = (n: PosterTreeNode, depth: number) => {
    totalNodes += 1;
    if (depth > maxDepth) maxDepth = depth;
    generationCounts[depth] = (generationCounts[depth] || 0) + 1;
    const kids =
      n.gender === 'female' ? [] : Array.isArray(n.children) ? n.children : [];
    if (kids.length === 0) {
      leafCount += 1;
    } else {
      for (const child of kids) {
        visit(child, depth + 1);
      }
    }
  };

  visit(safeRoot, 0);

  return {
    totalNodes,
    leafCount: Math.max(1, leafCount),
    internalCount: Math.max(0, totalNodes - leafCount),
    maxDepth,
    firstLevelCount: Array.isArray(safeRoot.children)
      ? safeRoot.children.length
      : 0,
    generationCounts,
  };
}

function normalizeStationsFromFallback(
  rootAncestorsChain: string[],
  provided?: PosterTrunkStation[]
): PosterTrunkStation[] {
  if (Array.isArray(provided)) {
    return provided.slice(0, 5);
  }
  return rootAncestorsChain
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((name, idx, arr) => ({
      id: `fallback_anc_${idx}`,
      kind: 'station' as const,
      name,
      roleLabel:
        idx === 0
          ? 'بيت العائلة'
          : idx === arr.length - 1
            ? 'الجذر الأعلى'
            : 'عمود النسب',
      tier:
        idx === 0
          ? ('family_house' as const)
          : idx === arr.length - 1
            ? ('tribe' as const)
            : ('branch' as const),
    }));
}

export function extractSingleLineRootChain(root: PosterTreeNode): {
  absorbedAncestors: PosterTreeNode[];
  canopyRoot: PosterTreeNode;
} {
  const absorbedAncestors: PosterTreeNode[] = [];
  let cursor = root;
  let guard = 0;

  while (
    Array.isArray(cursor.children) &&
    cursor.children.length === 1 &&
    guard < 8
  ) {
    const onlyChild = cursor.children[0];
    if (!onlyChild.children || onlyChild.children.length === 0) {
      break;
    }
    absorbedAncestors.push(cursor);
    cursor = onlyChild;
    guard += 1;
  }

  return {
    absorbedAncestors,
    canopyRoot: cursor,
  };
}

function buildWeightedTree(
  node: PosterTreeNode,
  depth = 0,
  branchIndex = 0
): WeightedTreeNode {
  const rawChildren =
    node.gender === 'female'
      ? []
      : Array.isArray(node.children)
        ? node.children
        : [];
  if (rawChildren.length === 0) {
    return {
      node,
      depth,
      weight: 1.2,
      leafCount: 1,
      branchIndex,
      children: [],
    };
  }

  const weightedChildren = rawChildren.map((child, idx) =>
    buildWeightedTree(child, depth + 1, depth === 0 ? idx : branchIndex)
  );

  const sumWeight = weightedChildren.reduce((acc, c) => acc + c.weight, 0);
  const sumLeaves = weightedChildren.reduce((acc, c) => acc + c.leafCount, 0);
  const siblingBreathing =
    depth === 0 && weightedChildren.length > 1
      ? weightedChildren.length * 0.14
      : weightedChildren.length > 2
        ? 0.06
        : 0;

  return {
    node,
    depth,
    weight: Math.max(1.2, sumWeight + siblingBreathing),
    leafCount: Math.max(1, sumLeaves),
    branchIndex,
    children: weightedChildren,
  };
}

function cubicBezierPoint(
  t: number,
  x0: number,
  y0: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x3: number,
  y3: number
): { x: number; y: number; dx: number; dy: number } {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  const x = uuu * x0 + 3 * uu * t * cx1 + 3 * u * tt * cx2 + ttt * x3;
  const y = uuu * y0 + 3 * uu * t * cy1 + 3 * u * tt * cy2 + ttt * y3;

  const dx =
    3 * uu * (cx1 - x0) + 6 * u * t * (cx2 - cx1) + 3 * tt * (x3 - cx2);
  const dy =
    3 * uu * (cy1 - y0) + 6 * u * t * (cy2 - cy1) + 3 * tt * (y3 - cy2);

  return { x, y, dx, dy };
}

function buildOrganicTaperedBranchPath(
  x0: number,
  y0: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x3: number,
  y3: number,
  startThickness: number,
  endThickness: number
): {
  taperedPathD: string;
  centerlinePathD: string;
  readableTextPathD: string;
  highlightPathD: string;
  barkRidgePathD: string;
} {
  const steps = 14;
  const leftPts: Array<{ x: number; y: number }> = [];
  const rightPts: Array<{ x: number; y: number }> = [];
  const highlightPts: Array<{ x: number; y: number }> = [];
  const ridgePts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = cubicBezierPoint(t, x0, y0, cx1, cy1, cx2, cy2, x3, y3);
    const len = Math.hypot(pt.dx, pt.dy) || 1;
    const nx = -pt.dy / len;
    const ny = pt.dx / len;

    const crotchFlare = i === 0 ? 1.18 : i === 1 ? 1.07 : 1.0;
    const eased = Math.pow(t, 0.72);
    const halfW =
      (startThickness * (1 - eased) + endThickness * eased) * 0.5 * crotchFlare;

    leftPts.push({ x: pt.x + nx * halfW, y: pt.y + ny * halfW });
    rightPts.push({ x: pt.x - nx * halfW, y: pt.y - ny * halfW });
    highlightPts.push({
      x: pt.x + nx * (halfW * 0.28),
      y: pt.y + ny * (halfW * 0.28),
    });
    ridgePts.push({
      x: pt.x - nx * (halfW * 0.34),
      y: pt.y - ny * (halfW * 0.34),
    });
  }

  const fmt = (n: number) => n.toFixed(1);
  const leftStr = leftPts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${fmt(p.x)} ${fmt(p.y)}`)
    .join(' ');
  const rightStr = rightPts
    .reverse()
    .map((p) => `L ${fmt(p.x)} ${fmt(p.y)}`)
    .join(' ');

  const taperedPathD = `${leftStr} ${rightStr} Z`;
  const centerlinePathD = `M ${fmt(x0)} ${fmt(y0)} C ${fmt(cx1)} ${fmt(cy1)}, ${fmt(cx2)} ${fmt(cy2)}, ${fmt(x3)} ${fmt(y3)}`;

  const reverseForText = x3 < x0 - 10;
  const readableTextPathD = reverseForText
    ? `M ${fmt(x3)} ${fmt(y3)} C ${fmt(cx2)} ${fmt(cy2)}, ${fmt(cx1)} ${fmt(cy1)}, ${fmt(x0)} ${fmt(y0)}`
    : centerlinePathD;

  const highlightPathD = highlightPts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${fmt(p.x)} ${fmt(p.y)}`)
    .join(' ');
  const barkRidgePathD = ridgePts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${fmt(p.x)} ${fmt(p.y)}`)
    .join(' ');

  return {
    taperedPathD,
    centerlinePathD,
    readableTextPathD,
    highlightPathD,
    barkRidgePathD,
  };
}

function buildTrunkGeometry(
  cx: number,
  topY: number,
  baseY: number,
  topHalfW: number,
  baseHalfW: number
): {
  outlineD: string;
  rootFlaresD: string[];
  barkGrainD: string[];
} {
  const fmt = (n: number) => n.toFixed(1);
  const h = Math.max(120, baseY - topY);
  const waistY = topY + h * 0.46;
  const waistHalfW = topHalfW * 0.92;
  const flareY = baseY - h * 0.16;
  const flareHalfW = baseHalfW * 1.52;

  const outlineD = [
    `M ${fmt(cx - topHalfW * 1.32)} ${fmt(topY)}`,
    `C ${fmt(cx - topHalfW * 1.02)} ${fmt(topY + h * 0.16)}, ${fmt(cx - waistHalfW * 1.06)} ${fmt(waistY - h * 0.14)}, ${fmt(cx - waistHalfW)} ${fmt(waistY)}`,
    `C ${fmt(cx - waistHalfW * 0.94)} ${fmt(waistY + h * 0.24)}, ${fmt(cx - baseHalfW * 1.18)} ${fmt(flareY)}, ${fmt(cx - flareHalfW)} ${fmt(baseY)}`,
    `Q ${fmt(cx - baseHalfW * 0.68)} ${fmt(baseY - 12)}, ${fmt(cx - baseHalfW * 0.28)} ${fmt(baseY + 8)}`,
    `Q ${fmt(cx)} ${fmt(baseY - 4)}, ${fmt(cx + baseHalfW * 0.28)} ${fmt(baseY + 8)}`,
    `Q ${fmt(cx + baseHalfW * 0.68)} ${fmt(baseY - 12)}, ${fmt(cx + flareHalfW)} ${fmt(baseY)}`,
    `C ${fmt(cx + baseHalfW * 1.18)} ${fmt(flareY)}, ${fmt(cx + waistHalfW * 0.94)} ${fmt(waistY + h * 0.24)}, ${fmt(cx + waistHalfW)} ${fmt(waistY)}`,
    `C ${fmt(cx + waistHalfW * 1.06)} ${fmt(waistY - h * 0.14)}, ${fmt(cx + topHalfW * 1.02)} ${fmt(topY + h * 0.16)}, ${fmt(cx + topHalfW * 1.32)} ${fmt(topY)}`,
    `Q ${fmt(cx)} ${fmt(topY + 20)}, ${fmt(cx - topHalfW * 1.32)} ${fmt(topY)}`,
    'Z',
  ].join(' ');

  const rootFlaresD: string[] = [
    `M ${fmt(cx - baseHalfW * 0.85)} ${fmt(baseY - h * 0.14)} C ${fmt(cx - baseHalfW * 1.62)} ${fmt(baseY - 18)}, ${fmt(cx - baseHalfW * 2.15)} ${fmt(baseY - 4)}, ${fmt(cx - baseHalfW * 2.48)} ${fmt(baseY + 12)} C ${fmt(cx - baseHalfW * 1.85)} ${fmt(baseY + 15)}, ${fmt(cx - baseHalfW * 1.28)} ${fmt(baseY + 4)}, ${fmt(cx - baseHalfW * 0.65)} ${fmt(baseY - 4)} Z`,
    `M ${fmt(cx + baseHalfW * 0.85)} ${fmt(baseY - h * 0.14)} C ${fmt(cx + baseHalfW * 1.62)} ${fmt(baseY - 18)}, ${fmt(cx + baseHalfW * 2.15)} ${fmt(baseY - 4)}, ${fmt(cx + baseHalfW * 2.48)} ${fmt(baseY + 12)} C ${fmt(cx + baseHalfW * 1.85)} ${fmt(baseY + 15)}, ${fmt(cx + baseHalfW * 1.28)} ${fmt(baseY + 4)}, ${fmt(cx + baseHalfW * 0.65)} ${fmt(baseY - 4)} Z`,
  ];

  const barkGrainD: string[] = [
    `M ${fmt(cx - topHalfW * 0.72)} ${fmt(topY + h * 0.08)} C ${fmt(cx - waistHalfW * 0.74)} ${fmt(waistY)}, ${fmt(cx - baseHalfW * 0.8)} ${fmt(flareY)}, ${fmt(cx - baseHalfW * 1.12)} ${fmt(baseY - 10)}`,
    `M ${fmt(cx - topHalfW * 0.36)} ${fmt(topY + h * 0.14)} C ${fmt(cx - waistHalfW * 0.44)} ${fmt(waistY + 18)}, ${fmt(cx - baseHalfW * 0.48)} ${fmt(flareY)}, ${fmt(cx - baseHalfW * 0.58)} ${fmt(baseY - 12)}`,
    `M ${fmt(cx + topHalfW * 0.36)} ${fmt(topY + h * 0.14)} C ${fmt(cx + waistHalfW * 0.44)} ${fmt(waistY + 16)}, ${fmt(cx + baseHalfW * 0.48)} ${fmt(flareY)}, ${fmt(cx + baseHalfW * 0.58)} ${fmt(baseY - 12)}`,
    `M ${fmt(cx + topHalfW * 0.72)} ${fmt(topY + h * 0.08)} C ${fmt(cx + waistHalfW * 0.74)} ${fmt(waistY)}, ${fmt(cx + baseHalfW * 0.8)} ${fmt(flareY)}, ${fmt(cx + baseHalfW * 1.12)} ${fmt(baseY - 10)}`,
  ];

  return { outlineD, rootFlaresD, barkGrainD };
}

function computeTopLevelSectors(
  children: WeightedTreeNode[],
  totalCanopyNodes: number
): Array<{ startDeg: number; endDeg: number; targetCenterDeg?: number }> {
  const k = children.length;
  if (k === 0) return [];
  if (k === 1) {
    return [{ startDeg: 28, endDeg: -28, targetCenterDeg: 0 }];
  }

  if (k === 2) {
    const w0 = Math.max(1.2, children[0].leafCount);
    const w1 = Math.max(1.2, children[1].leafCount);
    const ratio = w0 / (w0 + w1);
    const splitBoundary = Math.max(-14, Math.min(14, (0.5 - ratio) * 40));
    const gap = 12;
    const maxAngle = totalCanopyNodes <= 5 ? 58 : totalCanopyNodes <= 40 ? 75 : 86;
    const rightStart = maxAngle;
    const rightEnd = splitBoundary + gap / 2;
    const leftStart = splitBoundary - gap / 2;
    const leftEnd = -maxAngle;
    return [
      {
        startDeg: rightStart,
        endDeg: rightEnd,
        targetCenterDeg:
          Math.abs(w0 - w1) <= 2 ? Math.min(48, maxAngle * 0.76) : (rightStart + rightEnd) / 2,
      },
      {
        startDeg: leftStart,
        endDeg: leftEnd,
        targetCenterDeg:
          Math.abs(w0 - w1) <= 2 ? -Math.min(48, maxAngle * 0.76) : (leftStart + leftEnd) / 2,
      },
    ];
  }

  if (k === 3) {
    const maxAngle = totalCanopyNodes <= 5 ? 64 : totalCanopyNodes <= 40 ? 75 : 86;
    const weights = children.map((c) => Math.max(1.2, c.leafCount));
    const totalW = weights[0] + weights[1] + weights[2];
    const totalSpan = maxAngle * 2;
    const gap = 8;
    const usableSpan = totalSpan - gap * 2;
    const shares = weights.map((w) =>
      Math.max(32, Math.min(68, (w / totalW) * usableSpan))
    );
    const shareSum = shares[0] + shares[1] + shares[2];
    const normShares = shares.map((s) => (s / shareSum) * usableSpan);

    const s0Start = maxAngle;
    const s0End = s0Start - normShares[0];
    const s1Start = s0End - gap;
    const s1End = s1Start - normShares[1];
    const s2Start = s1End - gap;
    const s2End = -maxAngle;

    const balanced =
      Math.max(...weights) / Math.max(1, Math.min(...weights)) <= 1.8;

    return [
      {
        startDeg: s0Start,
        endDeg: s0End,
        targetCenterDeg: balanced ? Math.min(58, maxAngle * 0.82) : (s0Start + s0End) / 2,
      },
      {
        startDeg: s1Start,
        endDeg: s1End,
        targetCenterDeg: balanced ? 0 : (s1Start + s1End) / 2,
      },
      {
        startDeg: s2Start,
        endDeg: s2End,
        targetCenterDeg: balanced ? -Math.min(58, maxAngle * 0.82) : (s2Start + s2End) / 2,
      },
    ];
  }

  const MAX_ANG = totalCanopyNodes <= 40 ? 75 : totalCanopyNodes <= 120 ? 84 : 90;
  const MIN_ANG = -MAX_ANG;
  const totalGap = Math.min(18, (k - 1) * 2.2);
  const gapStep = totalGap / Math.max(1, k - 1);
  const availableSpan = MAX_ANG - MIN_ANG - totalGap;
  const weights = children.map((c) => Math.max(1.2, c.leafCount));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);

  let cursor = MAX_ANG;
  return children.map((_, idx) => {
    const share = (weights[idx] / totalWeight) * availableSpan;
    const startDeg = cursor;
    const endDeg = cursor - share;
    cursor = endDeg - (idx < k - 1 ? gapStep : 0);
    return { startDeg, endDeg };
  });
}

/**
 * ALGORITHM 1: Adaptive Botanical Canopy Layout (Templates 1 – 5)
 * - ZERO empty leaves & ZERO phantom ornamental branches (`1 Leaf = 1 Real Registered Name`).
 * - Compact Proportional Crest for 1–5 individuals: stately trunk carrying authorized roots only,
 *   120px Crown Medallion (28px font), short sturdy 95–120px prominence bough, 165px bold royal leaf
 *   (or 60px golden fruit), framed by a subtle non-botanical Arabesque Medallion Ring!
 * - Max 5 stations on the wooden trunk + museum-grade `Royal Continuous Nasab Frieze` when full_adam is active.
 */
export function computeCanopyPosterLayout(
  root: PosterTreeNode,
  rootAncestorsChain: string[],
  template: PosterTemplateId,
  options?: PosterLayoutOptions
): CanopyPosterLayout {
  const fullStats = analyzePosterTree(root);
  const isPureLinearChain = fullStats.leafCount === 1;
  const { absorbedAncestors, canopyRoot } =
    isPureLinearChain && fullStats.totalNodes <= 4
      ? { absorbedAncestors: [] as PosterTreeNode[], canopyRoot: root }
      : extractSingleLineRootChain(root);

  const canopyStats = analyzePosterTree(canopyRoot);
  const weightedRoot = buildWeightedTree(canopyRoot, 0, 0);

  const nCanopy = canopyStats.totalNodes;
  const nLeaves = canopyStats.leafCount;
  const maxDepth = Math.max(1, canopyStats.maxDepth);
  const isCompactCrest = nCanopy <= 5;
  const isSparseOrLinear = isCompactCrest;

  const scaleFactor =
    fullStats.totalNodes <= 30
      ? 1.0
      : fullStats.totalNodes <= 75
        ? 1.24
        : fullStats.totalNodes <= 150
          ? 1.56
          : fullStats.totalNodes <= 320
            ? 1.98
            : fullStats.totalNodes <= 620
              ? 2.48
              : 2.95;

  const width = Math.round(1800 * scaleFactor);
  const height = Math.round(2545 * scaleFactor);
  const margin = Math.round(62 * scaleFactor);

  // Inverse Density Scaling based on N = nCanopy
  let leafLengthPx: number;
  let leafWidthPx: number;
  let parentRadiusBase: number;
  let leafNodeSize: number;
  let parentNodeSize: number;

  if (isCompactCrest) {
    // Founding/Compact Crest (1–5 individuals): 165px bold royal leaf, 26px crisp calligraphy
    leafLengthPx = Math.round(165 * scaleFactor);
    leafWidthPx = Math.round(76 * scaleFactor);
    parentRadiusBase = Math.round(52 * scaleFactor);
    leafNodeSize = Math.round(26 * scaleFactor);
    parentNodeSize = Math.round(26 * scaleFactor);
  } else if (nCanopy <= 20) {
    const t = Math.max(0, Math.min(1, (nCanopy - 5) / 15));
    leafLengthPx = Math.round((146 - t * 22) * scaleFactor);
    leafWidthPx = Math.round((66 - t * 8) * scaleFactor);
    parentRadiusBase = Math.round((46 - t * 6) * scaleFactor);
    leafNodeSize = Math.round((24 - t * 2.5) * scaleFactor);
    parentNodeSize = Math.round((25 - t * 2.5) * scaleFactor);
  } else if (nCanopy <= 45) {
    const t = (nCanopy - 20) / 25;
    leafLengthPx = Math.round((122 - t * 14) * scaleFactor);
    leafWidthPx = Math.round((56 - t * 8) * scaleFactor);
    parentRadiusBase = Math.round((38 - t * 5) * scaleFactor);
    leafNodeSize = Math.round((20 - t * 2) * scaleFactor);
    parentNodeSize = Math.round((22 - t * 2) * scaleFactor);
  } else if (nCanopy <= 90) {
    const t = (nCanopy - 45) / 45;
    leafLengthPx = Math.round((104 - t * 20) * scaleFactor);
    leafWidthPx = Math.round((46 - t * 9) * scaleFactor);
    parentRadiusBase = Math.round((33 - t * 6) * scaleFactor);
    leafNodeSize = Math.round((18 - t * 3) * scaleFactor);
    parentNodeSize = Math.round((20 - t * 3) * scaleFactor);
  } else {
    const t = Math.min(1, (nCanopy - 90) / 380);
    leafLengthPx = Math.max(54, Math.round((82 - t * 24) * scaleFactor));
    leafWidthPx = Math.max(26, Math.round((36 - t * 9) * scaleFactor));
    parentRadiusBase = Math.max(20, Math.round((27 - t * 7) * scaleFactor));
    leafNodeSize = Math.max(12, Math.round((15 - t * 3) * scaleFactor));
    parentNodeSize = Math.max(14, Math.round((17 - t * 3) * scaleFactor));
  }

  const titleSize = Math.round(62 * scaleFactor);
  const subtitleSize = Math.round(25 * scaleFactor);
  const bodyBoxSize = Math.round(18 * scaleFactor);
  // Crown Medallion diameter 120px (radius 60px), 28px typography for Compact Crest!
  const rootMedallionSize = Math.round(
    (isCompactCrest ? 28 : nCanopy <= 20 ? 29 : 28) * scaleFactor
  );
  const crownMedallionRadius = Math.round(
    (isCompactCrest ? 60 : nCanopy <= 20 ? 64 : 60) * scaleFactor
  );

  // Reserve optional Royal Continuous Nasab Frieze band when full_adam or >5 unlocked upper stations are active
  const hasFrieze = Boolean(options?.royalNasabFriezeText?.trim());
  const friezeHeight = hasFrieze ? Math.round(122 * scaleFactor) : 0;

  const headerBottomY =
    template === 'diwani_gold'
      ? Math.round(height * 0.215)
      : template === 'najdi_documentary'
        ? Math.round(height * 0.202)
        : Math.round(height * 0.184);

  // Shift footer up slightly when Royal Nasab Frieze occupies the base so zero overlap occurs
  const footerTopY = hasFrieze
    ? Math.round(height * 0.735)
    : Math.round(height * 0.785);
  const canopyZoneH = footerTopY - headerBottomY;

  const canopyCenterX = width / 2;
  const canopyRx = Math.round(
    isCompactCrest ? width * 0.31 : width * 0.39
  );
  const canopyRy = Math.round(
    isCompactCrest
      ? Math.min(height * 0.2, canopyZoneH * 0.38)
      : Math.min(height * 0.265, canopyZoneH * 0.45)
  );
  const canopyCenterY = Math.round(
    headerBottomY + canopyRy + canopyZoneH * (isCompactCrest ? 0.14 : 0.075)
  );

  // Resolve authorized trunk stations (strictly max 5 stations!)
  const resolvedTrunkStations = normalizeStationsFromFallback(
    rootAncestorsChain,
    options?.trunkStations
  );

  // Proportional trunk geometry:
  // For Compact Crest (1–5 individuals), keep Crown Medallion balanced near the visual heart of the canvas
  // while leaving dignified proportional room on the wooden trunk for 1..5 authorized root stations!
  const stationCount = resolvedTrunkStations.length;
  const desiredTrunkHeight = isCompactCrest
    ? Math.round(
        Math.min(
          canopyZoneH * 0.56,
          Math.max(320, 235 + stationCount * 76) * scaleFactor
        )
      )
    : Math.round(canopyZoneH * 0.42);

  const trunkBaseY = Math.round(footerTopY + height * (hasFrieze ? 0.045 : 0.08));
  const crownMedallionY = isCompactCrest
    ? Math.max(
        Math.round(headerBottomY + (isPureLinearChain ? 290 : 340) * scaleFactor),
        Math.min(
          Math.round(canopyCenterY + canopyRy * 0.34),
          trunkBaseY - desiredTrunkHeight
        )
      )
    : Math.round(canopyCenterY + canopyRy * 0.42);

  const trunkTopY = crownMedallionY;
  const trunkTopHalfW = Math.round(
    (template === 'tribal_grand' ? 78 : isCompactCrest ? 70 : 64) * scaleFactor
  );
  const trunkBaseHalfW = Math.round(
    (template === 'tribal_grand' ? 114 : isCompactCrest ? 102 : 94) * scaleFactor
  );

  const trunkGeom = buildTrunkGeometry(
    canopyCenterX,
    trunkTopY,
    trunkBaseY,
    trunkTopHalfW,
    trunkBaseHalfW
  );

  // Wide majestic Hadith arc spanning 65% of poster width above the canopy
  const hadithHalfChord = width * 0.325;
  const hadithEndY = headerBottomY + 62 * scaleFactor;
  const hadithPeakControlY = headerBottomY - 22 * scaleFactor;
  const hadithArcPathD = `M ${(canopyCenterX - hadithHalfChord).toFixed(1)} ${hadithEndY.toFixed(1)} Q ${canopyCenterX.toFixed(1)} ${hadithPeakControlY.toFixed(1)} ${(canopyCenterX + hadithHalfChord).toFixed(1)} ${hadithEndY.toFixed(1)}`;

  const nodes: PositionedCanopyNode[] = [];
  const nodeMap = new Map<string, PositionedCanopyNode>();

  const staggerRingsCount =
    nLeaves <= 22 ? 1 : nLeaves <= 65 ? 2 : nLeaves <= 170 ? 3 : 4;
  let globalLeafOrder = 0;

  const computeNodeDims = (depth: number, isLeaf: boolean) => {
    const isFruitful = template === 'fruitful_medallions';
    const len = isFruitful ? Math.round(leafLengthPx * 0.88) : leafLengthPx;
    const wid = isFruitful ? Math.round(leafLengthPx * 0.88) : leafWidthPx;
    const pRad =
      depth === 1
        ? Math.round(parentRadiusBase * 1.06)
        : Math.round(parentRadiusBase * 0.9);
    return {
      leafLength: Math.max(52, len),
      leafWidth: Math.max(26, wid),
      nodeRadius: isLeaf
        ? isFruitful && isCompactCrest
          ? Math.round(60 * scaleFactor)
          : isFruitful
            ? Math.max(30, Math.round(wid * 0.56))
            : Math.max(26, Math.round(wid * 0.62))
        : Math.max(24, pRad),
    };
  };

  const assignPositions = (
    wNode: WeightedTreeNode,
    parentId: string | null,
    sectorStartDeg: number,
    sectorEndDeg: number,
    overrideCenterDeg?: number
  ) => {
    const isRoot = wNode.depth === 0;
    const isLeaf = wNode.children.length === 0;
    const isMajorBranch = wNode.depth === 1;
    const midAngleDeg =
      overrideCenterDeg !== undefined
        ? overrideCenterDeg
        : (sectorStartDeg + sectorEndDeg) / 2;

    let x = canopyCenterX;
    let y = crownMedallionY;
    let clampedTilt = Math.max(-30, Math.min(30, midAngleDeg * 0.3));

    if (!isRoot) {
      if (isPureLinearChain && nCanopy <= 4) {
        // COMPACT PROPORTIONAL CREST RULE:
        // Short, sturdy, balanced wooden bough (95–120px clear distance -> ~112px visible stem + radii)!
        // Distance between Crown center (r=60) and Son leaf center (halfH=38) = 198px -> clear wood limb ~100–110px!
        const firstStepDist =
          (template === 'fruitful_medallions' ? 216 : 204) * scaleFactor;
        const nextStepDist =
          (template === 'fruitful_medallions' ? 172 : 158) * scaleFactor;
        const linearSway =
          wNode.depth === 1
            ? 0
            : (wNode.depth % 2 === 0 ? 1 : -1) * 18 * scaleFactor;
        x = canopyCenterX + linearSway;
        y =
          crownMedallionY -
          (wNode.depth === 1
            ? firstStepDist
            : firstStepDist + (wNode.depth - 1) * nextStepDist);
        clampedTilt = 0; // Royal horizontal leaf in heart of the Arabesque crest!
      } else if (isCompactCrest) {
        // 3–5 individuals with real siblings: compact proportional wooden limbs radiating cleanly!
        const rad = midAngleDeg * DEG_TO_RAD;
        const compactDist =
          (wNode.depth === 1
            ? maxDepth === 1
              ? 248
              : 210
            : 210 + (wNode.depth - 1) * 165) * scaleFactor;
        x = canopyCenterX + compactDist * 1.08 * Math.sin(rad);
        y = crownMedallionY - compactDist * 0.92 * Math.cos(rad);
        clampedTilt = Math.max(-22, Math.min(22, midAngleDeg * 0.25));
      } else {
        // Medium & Large trees (6–1000+ individuals): Concentric Elliptical Canopy Rings
        let radialFraction: number;
        if (isLeaf) {
          const ringIdx = globalLeafOrder % staggerRingsCount;
          globalLeafOrder += 1;
          const ringSpan = staggerRingsCount > 1 ? 0.16 : 0;
          const ringOffset =
            staggerRingsCount > 1
              ? (ringIdx / (staggerRingsCount - 1)) * ringSpan
              : 0;
          const baseOuter =
            maxDepth === 1
              ? 0.72
              : maxDepth === 2
                ? wNode.depth === 1
                  ? 0.62
                  : 0.88
                : 0.76 + 0.18 * (wNode.depth / maxDepth);
          radialFraction = Math.min(
            0.96,
            Math.max(
              0.46,
              baseOuter - ringOffset * 0.5 + (ringIdx % 2 === 0 ? 0.025 : -0.025)
            )
          );
        } else {
          const innerStart =
            maxDepth <= 2
              ? 0.45
              : template === 'tribal_grand'
                ? 0.4
                : 0.36;
          const innerEnd = 0.74;
          const frac =
            maxDepth > 2 ? (wNode.depth - 1) / Math.max(1, maxDepth - 2) : 0;
          radialFraction = innerStart + frac * (innerEnd - innerStart);
        }

        const rad = midAngleDeg * DEG_TO_RAD;
        const ovalBoost = 1 + 0.04 * Math.sin(Math.abs(rad));
        const rx = canopyRx * radialFraction * ovalBoost;
        const ry = canopyRy * radialFraction;

        const originY =
          crownMedallionY * (1 - radialFraction * 0.68) +
          canopyCenterY * (radialFraction * 0.68);

        x = canopyCenterX + rx * Math.sin(rad);
        y = originY - ry * Math.cos(rad);
      }
    }

    const dims = computeNodeDims(wNode.depth, isLeaf);

    const positioned: PositionedCanopyNode = {
      id: wNode.node.id,
      node: wNode.node,
      depth: wNode.depth,
      isRoot,
      isLeaf,
      isMajorBranch,
      parentId,
      branchIndex: wNode.branchIndex,
      subtreeWeight: wNode.weight,
      x,
      y,
      angleDeg: isRoot ? 0 : midAngleDeg,
      angleStartDeg: sectorStartDeg,
      angleEndDeg: sectorEndDeg,
      leafRotationDeg: clampedTilt,
      nodeRadius: isRoot ? crownMedallionRadius : dims.nodeRadius,
      leafLength: dims.leafLength,
      leafWidth: dims.leafWidth,
      fontSize: isRoot
        ? rootMedallionSize
        : isLeaf
          ? leafNodeSize
          : parentNodeSize,
    };

    nodes.push(positioned);
    nodeMap.set(positioned.id, positioned);

    if (wNode.children.length > 0) {
      if (isRoot) {
        const sectors = computeTopLevelSectors(wNode.children, nCanopy);
        wNode.children.forEach((child, idx) => {
          const sec = sectors[idx];
          assignPositions(
            child,
            positioned.id,
            sec.startDeg,
            sec.endDeg,
            sec.targetCenterDeg
          );
        });
      } else {
        const totalChildWeight = wNode.children.reduce(
          (acc, c) => acc + Math.max(1.2, c.leafCount),
          0
        );
        const span = Math.abs(sectorStartDeg - sectorEndDeg);
        let cursorDeg = sectorStartDeg;
        wNode.children.forEach((child) => {
          const w = Math.max(1.2, child.leafCount);
          const shareDeg =
            totalChildWeight > 0
              ? (w / totalChildWeight) * span
              : span / wNode.children.length;
          const childStart = cursorDeg;
          const childEnd = cursorDeg - shareDeg;
          assignPositions(child, positioned.id, childStart, childEnd);
          cursorDeg = childEnd;
        });
      }
    }
  };

  assignPositions(weightedRoot, null, 75, -75, 0);

  const crownRootNode = nodes[0];
  const nonRootNodes = nodes.filter((n) => !n.isRoot);

  // Post-layout anti-collision relaxation pass (skip for pure linear 1–4 crest which is exact)
  if (!(isPureLinearChain && nCanopy <= 4)) {
    const relaxationIterations = nCanopy > 250 ? 7 : 16;
    const minPad = (nCanopy <= 24 ? 16 : 7) * scaleFactor;

    for (let iter = 0; iter < relaxationIterations; iter++) {
      for (let i = 0; i < nonRootNodes.length; i++) {
        const a = nonRootNodes[i];
        const radA = a.isLeaf
          ? Math.max(a.leafWidth * 0.56, a.leafLength * 0.46)
          : a.nodeRadius * 1.15;

        {
          const dxR = a.x - crownRootNode.x;
          const dyR = a.y - crownRootNode.y;
          const distR = Math.hypot(dxR, dyR) || 0.01;
          const minCrownDist =
            radA + crownRootNode.nodeRadius + 24 * scaleFactor;
          if (distR < minCrownDist) {
            const push = (minCrownDist - distR) * 0.55;
            a.x += (dxR / distR) * push;
            a.y += (dyR / distR) * push;
          }
        }

        for (let j = i + 1; j < nonRootNodes.length; j++) {
          const b = nonRootNodes[j];
          const radB = b.isLeaf
            ? Math.max(b.leafWidth * 0.56, b.leafLength * 0.46)
            : b.nodeRadius * 1.15;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const minDist = radA + radB + minPad;

          if (dist < minDist) {
            const overlap = (minDist - dist) * 0.45;
            const ux = dx / dist;
            const uy = dy / dist;
            a.x -= ux * overlap;
            a.y -= uy * overlap;
            b.x += ux * overlap;
            b.y += uy * overlap;
          }
        }

        const safeXMin = margin + 78 * scaleFactor;
        const safeXMax = width - margin - 78 * scaleFactor;
        const safeYMin = headerBottomY + 68 * scaleFactor;
        const safeYMax = footerTopY - 46 * scaleFactor;
        a.x = Math.max(safeXMin, Math.min(safeXMax, a.x));
        a.y = Math.max(safeYMin, Math.min(safeYMax, a.y));
      }
    }
  }

  // Build ONLY REAL Lineage Tapered Limbs connecting actual registered family members
  // STRICT RULE: ZERO ornamental/phantom branches & ZERO empty filler leaves!
  const edges: TaperedBranchEdge[] = [];
  const ornamentalEdges: TaperedBranchEdge[] = [];
  const decorativeLeaves: DecorativeFoliageLeaf[] = [];

  for (const child of nonRootNodes) {
    if (!child.parentId) continue;
    const parent = nodeMap.get(child.parentId);
    if (!parent) continue;

    const weightRatio = Math.min(
      1,
      Math.sqrt(child.subtreeWeight / Math.max(1, weightedRoot.weight))
    );

    const startThickness =
      isPureLinearChain && nCanopy <= 4
        ? Math.max(16 * scaleFactor, (30 - (child.depth - 1) * 5) * scaleFactor)
        : parent.isRoot
          ? Math.max(
              30 * scaleFactor,
              (template === 'tribal_grand' ? 46 : 38) *
                scaleFactor *
                (0.78 + 0.22 * weightRatio)
            )
          : child.depth === 2
            ? Math.max(14 * scaleFactor, 22 * scaleFactor * (0.7 + 0.3 * weightRatio))
            : Math.max(
                6 * scaleFactor,
                13 * scaleFactor * Math.pow(0.74, Math.max(0, child.depth - 2))
              );

    const endThickness = child.isLeaf
      ? Math.max(5 * scaleFactor, (isCompactCrest ? 11.5 : 6) * scaleFactor)
      : Math.max(
          8 * scaleFactor,
          startThickness *
            (child.isMajorBranch && template === 'tribal_grand' ? 0.68 : 0.54)
        );

    const dx = child.x - parent.x;
    const dy = child.y - parent.y;

    let cx1: number;
    let cy1: number;
    let cx2: number;
    let cy2: number;

    if (isPureLinearChain && nCanopy <= 4) {
      const gentleBow = (child.depth % 2 === 1 ? 1 : -1) * 16 * scaleFactor;
      cx1 = parent.x + dx * 0.24 + gentleBow;
      cy1 = parent.y + dy * 0.35;
      cx2 = parent.x + dx * 0.78 - gentleBow * 0.5;
      cy2 = parent.y + dy * 0.72;
    } else if (parent.isRoot) {
      cx1 = parent.x + dx * 0.14;
      cy1 = parent.y - Math.max(56 * scaleFactor, Math.abs(dy) * 0.52);
      cx2 = parent.x + dx * 0.62;
      cy2 = child.y + (parent.y - child.y) * 0.22;
    } else {
      const swaySign = child.x >= canopyCenterX ? 1 : -1;
      const sway =
        Math.min(54 * scaleFactor, Math.hypot(dx, dy) * 0.16) * swaySign;
      cx1 = parent.x + dx * 0.32 + sway * 0.34;
      cy1 = parent.y + dy * 0.22 - 16 * scaleFactor;
      cx2 = parent.x + dx * 0.72 - sway * 0.18;
      cy2 = parent.y + dy * 0.84;
    }

    const geom = buildOrganicTaperedBranchPath(
      parent.x,
      parent.y,
      cx1,
      cy1,
      cx2,
      cy2,
      child.x,
      child.y,
      startThickness,
      endThickness
    );

    edges.push({
      id: `edge_${parent.id}_${child.id}`,
      parentId: parent.id,
      childId: child.id,
      depth: child.depth,
      branchIndex: child.branchIndex,
      childName: child.node.name,
      isMajorBranch: child.isMajorBranch,
      isLeafEdge: child.isLeaf,
      startX: parent.x,
      startY: parent.y,
      endX: child.x,
      endY: child.y,
      startThickness,
      endThickness,
      taperedPathD: geom.taperedPathD,
      centerlinePathD: geom.centerlinePathD,
      readableTextPathD: geom.readableTextPathD,
      highlightPathD: geom.highlightPathD,
      barkRidgePathD: geom.barkRidgePathD,
    });
  }

  // Compute Subtle Non-Botanical Arabesque Medallion Ring Halo for Compact Crests (1–5 individuals)
  let crestHalo: CanopyPosterLayout['crestHalo'] = null;
  if (isCompactCrest) {
    const minNodeY = Math.min(...nodes.map((n) => n.y));
    const maxNodeY = Math.max(crownRootNode.y, ...nodes.map((n) => n.y));
    const haloCy = Math.round((minNodeY + maxNodeY) * 0.5);
    const spanR = Math.max(
      270 * scaleFactor,
      (maxNodeY - minNodeY) * 0.5 + 185 * scaleFactor
    );
    const maxAllowedR = Math.min(
      width * 0.33,
      haloCy - headerBottomY - 24 * scaleFactor,
      footerTopY - haloCy + 70 * scaleFactor
    );
    const outerRadius = Math.max(220 * scaleFactor, Math.min(spanR, maxAllowedR));
    crestHalo = {
      cx: canopyCenterX,
      cy: haloCy,
      outerRadius,
      innerRadius: outerRadius * 0.78,
    };
  }

  // Position Single-Line Absorbed Root Chain Medallions along upper wooden trunk
  const absorbedTrunkNodes: TrunkAbsorbedMedallion[] = [];
  const descendingAbsorbed = [...absorbedAncestors].reverse();
  const crownBottomEdge =
    crownMedallionY + crownRootNode.nodeRadius + 24 * scaleFactor;
  const availableTrunkForAbsorbed = Math.max(
    80 * scaleFactor,
    trunkBaseY - crownBottomEdge - 32 * scaleFactor
  );

  if (descendingAbsorbed.length > 0) {
    const count = descendingAbsorbed.length;
    const medRadius = Math.max(
      34 * scaleFactor,
      Math.min(
        52 * scaleFactor,
        (availableTrunkForAbsorbed / Math.max(1, count)) * 0.34
      )
    );
    const stepY =
      count === 1
        ? 0
        : Math.min(
            medRadius * 2.35,
            (availableTrunkForAbsorbed - medRadius * 2) / (count - 1)
          );
    const firstY =
      count === 1
        ? crownBottomEdge + Math.min(medRadius * 1.18, availableTrunkForAbsorbed * 0.34)
        : crownBottomEdge + medRadius + 8 * scaleFactor;

    descendingAbsorbed.forEach((ancNode, idx) => {
      const isTopPatriarch = idx === descendingAbsorbed.length - 1;
      absorbedTrunkNodes.push({
        id: ancNode.id,
        node: ancNode,
        x: canopyCenterX,
        y: firstY + idx * stepY,
        radius: medRadius,
        fontSize: Math.round(medRadius * 0.44),
        roleLabel: isTopPatriarch ? 'الجد الأعلى' : 'عمود الجذع',
        yearsLabel: formatNodeYears(ancNode),
      });
    });
  }

  // Authorized Trunk Station Slots (STRICT MAX 5 STATIONS — large legible plaques + verified-gap connector)
  const trunkAncestorSlots: TrunkAncestorSlot[] = [];
  if (resolvedTrunkStations.length > 0) {
    const lowestAbsorbedY =
      absorbedTrunkNodes.length > 0
        ? absorbedTrunkNodes[absorbedTrunkNodes.length - 1].y +
          absorbedTrunkNodes[absorbedTrunkNodes.length - 1].radius +
          34 * scaleFactor
        : crownMedallionY + crownRootNode.nodeRadius + 46 * scaleFactor;

    const slotTop = Math.min(lowestAbsorbedY, trunkBaseY - 90 * scaleFactor);
    const slotBottom = trunkBaseY - 34 * scaleFactor;
    const span = Math.max(48 * scaleFactor, slotBottom - slotTop);
    const maxShow = Math.min(resolvedTrunkStations.length, 5);
    const stepY = maxShow > 1 ? span / (maxShow - 1) : 0;
    const baseFontSz = Math.max(
      17 * scaleFactor,
      Math.min(25 * scaleFactor, (span / Math.max(1, maxShow)) * 0.48)
    );

    for (let i = 0; i < maxShow; i++) {
      const st = resolvedTrunkStations[i];
      trunkAncestorSlots.push({
        index: i,
        id: st.id,
        kind: st.kind,
        name: st.name,
        roleLabel: st.roleLabel,
        tier: st.tier,
        x: canopyCenterX,
        y: maxShow === 1 ? slotTop + span * 0.36 : slotTop + i * stepY,
        fontSize: st.kind === 'verified_gap' ? Math.round(baseFontSz * 0.78) : baseFontSz,
        maxWidth: trunkTopHalfW * 2.5,
      });
    }
  }

  // Museum-grade Royal Continuous Nasab Frieze band at base of poster (when full_adam or >5 unlocked stations)
  const nasabFriezeBand: NasabFriezeBandBox | null = hasFrieze
    ? {
        x: margin + 22 * scaleFactor,
        y: height - margin - 54 * scaleFactor - friezeHeight - 10 * scaleFactor,
        width: width - (margin + 22 * scaleFactor) * 2,
        height: friezeHeight,
        text: options!.royalNasabFriezeText!.trim(),
      }
    : null;

  return {
    mode: 'canopy',
    width,
    height,
    margin,
    headerBottomY,
    canopyCenterX,
    canopyCenterY,
    canopyRx,
    canopyRy,
    hadithArcPathD,
    trunkTopY,
    trunkBaseY,
    trunkTopHalfWidth: trunkTopHalfW,
    trunkBaseHalfWidth: trunkBaseHalfW,
    trunkOutlinePathD: trunkGeom.outlineD,
    trunkRootFlaresD: trunkGeom.rootFlaresD,
    barkGrainPathsD: trunkGeom.barkGrainD,
    isSparseOrLinear,
    isCompactCrest,
    crestHalo,
    crownRootNode,
    absorbedTrunkNodes,
    trunkAncestorSlots,
    nasabFriezeBand,
    footerTopY,
    nodes,
    edges,
    ornamentalEdges,
    decorativeLeaves,
    stats: fullStats,
    canopyNodeCount: nCanopy,
    adaptiveFont: {
      titleSize,
      subtitleSize,
      rootMedallionSize,
      parentNodeSize,
      leafNodeSize,
      bodyBoxSize,
    },
  };
}

/**
 * ALGORITHM 2: Symmetrical Axial Vertical Manuscript Spine Layout (Ottoman / Hashemite Scroll)
 * - Supports top Gilded Narrative Medallion (`topNasabCartouche`) in صدر الطومار above the Grand Patriarch Shamsa
 *   whenever `full_adam` or >5 unlocked upper ancestors are active.
 * - Supports `verified_gap` markers (`⋯ اتصال نسبي موثق ⋯`) centered cleanly on `spineX` with zero locked leakage.
 * - Pure linear manuscripts stay strictly on `spineX = width / 2`.
 */
export function computeOttomanScrollLayout(
  root: PosterTreeNode,
  rootAncestorsChain: string[],
  options?: PosterLayoutOptions
): AxialScrollLayout {
  const stats = analyzePosterTree(root);
  const resolvedStations = normalizeStationsFromFallback(
    rootAncestorsChain,
    options?.trunkStations
  );
  const orderedStationsTopDown = [...resolvedStations].reverse();
  const hasTopNasab = Boolean(options?.royalNasabFriezeText?.trim());
  const isLinearManuscript = stats.leafCount === 1;

  const maxGenWidth = Math.max(...stats.generationCounts, 1);
  const width =
    maxGenWidth <= 10
      ? 1800
      : maxGenWidth <= 24
        ? 2200
        : maxGenWidth <= 50
          ? 2700
          : 3300;
  const margin = 84;
  const spineX = width / 2;
  const headerBottomY = 396;
  const usableHalfWidth = width / 2 - margin - 54;

  const nodes: AxialScrollNode[] = [];
  const edges: AxialScrollEdge[] = [];
  const nodeLookup = new Map<string, AxialScrollNode>();

  const colorCycle: Array<'lapis' | 'gold' | 'emerald'> = [
    'lapis',
    'gold',
    'emerald',
  ];

  const topCartoucheH = hasTopNasab ? 168 : 0;
  const topCartoucheY = hasTopNasab ? headerBottomY + 104 : headerBottomY;
  const topNasabCartouche = hasTopNasab
    ? {
        x: spineX,
        y: topCartoucheY,
        width: Math.min(1320, width - margin * 2 - 120),
        height: topCartoucheH,
        title: 'قلادة عمود النسب السلطاني المتصل',
        text: options!.royalNasabFriezeText!.trim(),
      }
    : undefined;

  const contentTopAfterNasab = hasTopNasab
    ? topCartoucheY + topCartoucheH / 2 + 52
    : headerBottomY + 24;

  // =========================================================================
  // PURE LINEAR MANUSCRIPT (strictly centered on spineX = width / 2)
  // =========================================================================
  if (isLinearManuscript) {
    const linearChain: PosterTreeNode[] = [];
    let cur: PosterTreeNode | undefined = root;
    let guard = 0;
    while (cur && guard < 20) {
      linearChain.push(cur);
      cur =
        Array.isArray(cur.children) && cur.children.length > 0
          ? cur.children[0]
          : undefined;
      guard += 1;
    }

    const totalAxialItems = orderedStationsTopDown.length + linearChain.length;
    const shamsaR = totalAxialItems <= 4 ? 64 : totalAxialItems <= 7 ? 56 : 48;
    const shamsaFont = totalAxialItems <= 4 ? 27 : totalAxialItems <= 7 ? 23 : 20;
    const itemStepY = totalAxialItems <= 3 ? 272 : totalAxialItems <= 6 ? 216 : 188;
    const cartoucheH = 142;
    const cartoucheGap = 132;

    const minHeight = 2545;
    const footerHeightBlock = 350;
    const neededBodyH =
      totalAxialItems * itemStepY + cartoucheH + cartoucheGap + 120;
    const height = Math.max(
      minHeight,
      Math.round(contentTopAfterNasab + neededBodyH + footerHeightBlock)
    );
    const footerTopY = height - margin - 266;
    const stageH = footerTopY - contentTopAfterNasab;
    const visualBlockH =
      Math.max(1, totalAxialItems - 1) * itemStepY +
      shamsaR * 2 +
      cartoucheGap +
      cartoucheH * 0.65;
    const topStartY =
      contentTopAfterNasab +
      Math.max(58, Math.round((stageH - visualBlockH) * 0.36)) +
      shamsaR;

    const spineStartY = topStartY;
    let cursorY = topStartY;
    let prevSpineNode: { x: number; y: number } | null = null;

    orderedStationsTopDown.forEach((st, idx) => {
      const isGap = st.kind === 'verified_gap';
      const r = isGap ? 26 : Math.max(46, shamsaR - 6);
      const side: 'right' | 'left' = idx % 2 === 0 ? 'right' : 'left';
      const node: AxialScrollNode = {
        id: `spine_st_${st.id}_${idx}`,
        name: st.name,
        isSpineAncestor: true,
        isVerifiedGap: isGap,
        isRoot: false,
        isMajorSpine: !isGap,
        isLeaf: false,
        depth: -orderedStationsTopDown.length + idx,
        side: 'center',
        x: spineX,
        y: cursorY,
        radius: r,
        fontSize: isGap ? 17 : Math.max(20, shamsaFont - 2),
        colorVariant: isGap
          ? 'parchment'
          : st.tier === 'tribe'
            ? 'lapis'
            : st.tier === 'family_house'
              ? 'emerald'
              : colorCycle[idx % colorCycle.length],
        cartouche: isGap
          ? undefined
          : {
              x: side === 'right' ? spineX + r + 164 : spineX - r - 164,
              y: cursorY,
              side,
              text: st.roleLabel || (idx === 0 ? 'الأصل الجامع الأعلى' : 'عمود النسب الموثق'),
              width: 226,
              height: 54,
            },
      };
      nodes.push(node);

      if (prevSpineNode) {
        edges.push({
          id: `spine_edge_st_${idx}`,
          fromX: spineX,
          fromY: prevSpineNode.y,
          toX: spineX,
          toY: node.y,
          pathD: `M ${spineX} ${prevSpineNode.y} L ${spineX} ${node.y}`,
          isSpineEdge: true,
          strokeWidth: 9,
        });
      }
      prevSpineNode = { x: spineX, y: node.y };
      cursorY += isGap ? Math.round(itemStepY * 0.62) : itemStepY;
    });

    linearChain.forEach((member, idx) => {
      const isFirst = idx === 0;
      const isLast = idx === linearChain.length - 1;
      const roleTurra =
        member.biographyNote ||
        member.title ||
        (isFirst
          ? 'الجد المؤسس وعمود النسب'
          : isLast
            ? 'الفرع المعاصر الموثق'
            : `الجيل ${idx + 1} — عمود النسب المباشر`);

      const axialNode: AxialScrollNode = {
        id: member.id,
        node: member,
        name: member.name,
        title: member.title,
        biographyNote: member.biographyNote,
        yearsLabel: formatNodeYears(member),
        isSpineAncestor: false,
        isRoot: isFirst,
        isMajorSpine: true,
        isLeaf: isLast,
        depth: idx,
        side: 'center',
        x: spineX,
        y: cursorY,
        radius: shamsaR,
        fontSize: shamsaFont,
        colorVariant: isFirst ? 'lapis' : isLast ? 'gold' : 'emerald',
        underTurra: {
          x: spineX,
          y: cursorY + shamsaR + 34,
          text: roleTurra.slice(0, 36),
          width: 276,
          height: 42,
        },
      };
      nodes.push(axialNode);
      nodeLookup.set(axialNode.id, axialNode);

      if (prevSpineNode) {
        edges.push({
          id: `spine_edge_lin_${member.id}`,
          fromX: spineX,
          fromY: prevSpineNode.y,
          toX: spineX,
          toY: axialNode.y,
          pathD: `M ${spineX} ${prevSpineNode.y} L ${spineX} ${axialNode.y}`,
          isSpineEdge: true,
          strokeWidth: 10,
        });
      }
      prevSpineNode = { x: spineX, y: axialNode.y };
      cursorY += itemStepY;
    });

    const lastNodeY =
      nodes.length > 0 ? nodes[nodes.length - 1].y : topStartY;
    const pearCenterY = Math.min(
      footerTopY - 118,
      lastNodeY + shamsaR + cartoucheGap
    );
    const linearNamesChain = linearChain
      .slice()
      .reverse()
      .map((m) => m.name)
      .join(' بن ');

    return {
      mode: 'axial_scroll',
      width,
      height,
      margin,
      spineX,
      spineStartY,
      spineEndY: pearCenterY - cartoucheH * 0.48,
      headerBottomY,
      footerTopY,
      isLinearManuscript: true,
      topNasabCartouche,
      closingPearCartouche: {
        x: spineX,
        y: pearCenterY,
        width: 540,
        height: cartoucheH,
        title: `عمود نسب ${linearNamesChain}`,
        subtitle: `طومار نسب موثق (${stats.totalNodes} فرداً عبر ${stats.maxDepth + 1} أجيال) — محفوظ رقمياً عبر منصة جذوري`,
      },
      nodes,
      edges,
      stats,
      adaptiveFont: {
        titleSize: 62,
        subtitleSize: 25,
        bodyBoxSize: 19,
      },
    };
  }

  // =========================================================================
  // BRANCHING MANUSCRIPT
  // =========================================================================
  const { absorbedAncestors, canopyRoot } = extractSingleLineRootChain(root);

  let cursorY = contentTopAfterNasab + 64;
  const spineStartY = cursorY;
  let prevSpineNode: { x: number; y: number } | null = null;

  orderedStationsTopDown.forEach((st, idx) => {
    const isGap = st.kind === 'verified_gap';
    const r = isGap ? 24 : 48;
    const side: 'right' | 'left' = idx % 2 === 0 ? 'right' : 'left';
    const node: AxialScrollNode = {
      id: `spine_st_${st.id}_${idx}`,
      name: st.name,
      isSpineAncestor: true,
      isVerifiedGap: isGap,
      isRoot: false,
      isMajorSpine: !isGap,
      isLeaf: false,
      depth: -orderedStationsTopDown.length - absorbedAncestors.length + idx,
      side: 'center',
      x: spineX,
      y: cursorY,
      radius: r,
      fontSize: isGap ? 16 : 22,
      colorVariant: isGap
        ? 'parchment'
        : st.tier === 'tribe'
          ? 'lapis'
          : st.tier === 'family_house'
            ? 'emerald'
            : colorCycle[idx % colorCycle.length],
      cartouche: isGap
        ? undefined
        : {
            x: side === 'right' ? spineX + r + 156 : spineX - r - 156,
            y: cursorY,
            side,
            text: st.roleLabel || (idx === 0 ? 'الأصل الجامع الأعلى' : 'عمود النسب الموثق'),
            width: 220,
            height: 54,
          },
    };
    nodes.push(node);

    if (prevSpineNode) {
      edges.push({
        id: `spine_edge_st_${idx}`,
        fromX: prevSpineNode.x,
        fromY: prevSpineNode.y,
        toX: node.x,
        toY: node.y,
        pathD: `M ${prevSpineNode.x} ${prevSpineNode.y} L ${node.x} ${node.y}`,
        isSpineEdge: true,
        strokeWidth: 8,
      });
    }
    prevSpineNode = { x: node.x, y: node.y };
    cursorY += isGap ? 104 : 156;
  });

  const spinePatriarchs: PosterTreeNode[] = [...absorbedAncestors, canopyRoot];
  let branchingRootAxial: AxialScrollNode | null = null;

  for (let idx = 0; idx < spinePatriarchs.length; idx++) {
    const pat = spinePatriarchs[idx];
    const isTopOriginalRoot = idx === 0;
    const isBranchingHub = idx === spinePatriarchs.length - 1;
    const r = isBranchingHub ? 58 : 52;
    const turraText =
      pat.biographyNote ||
      pat.title ||
      (isTopOriginalRoot
        ? 'الجد المؤسس الأعلى'
        : isBranchingHub
          ? 'مفترق الفروع والذرية'
          : 'عمود النسب المباشر');

    const patNode: AxialScrollNode = {
      id: pat.id,
      node: pat,
      name: pat.name,
      title: pat.title,
      biographyNote: pat.biographyNote,
      yearsLabel: formatNodeYears(pat),
      isSpineAncestor: false,
      isRoot: isTopOriginalRoot || isBranchingHub,
      isMajorSpine: true,
      isLeaf: pat.children.length === 0,
      depth: idx,
      side: 'center',
      x: spineX,
      y: cursorY,
      radius: r,
      fontSize: isBranchingHub ? 26 : 24,
      colorVariant: isBranchingHub ? 'lapis' : idx % 2 === 0 ? 'gold' : 'emerald',
      underTurra: {
        x: spineX,
        y: cursorY + r + 32,
        text: turraText.slice(0, 34),
        width: 248,
        height: 40,
      },
    };
    nodes.push(patNode);
    nodeLookup.set(patNode.id, patNode);

    if (prevSpineNode) {
      edges.push({
        id: `spine_edge_pat_${pat.id}`,
        fromX: prevSpineNode.x,
        fromY: prevSpineNode.y,
        toX: patNode.x,
        toY: patNode.y,
        pathD: `M ${prevSpineNode.x} ${prevSpineNode.y} L ${patNode.x} ${patNode.y}`,
        isSpineEdge: true,
        strokeWidth: 9,
      });
    }

    prevSpineNode = { x: patNode.x, y: patNode.y };
    branchingRootAxial = patNode;
    cursorY += isBranchingHub ? 214 : 198;
  }

  let spineEndY = branchingRootAxial ? branchingRootAxial.y + 60 : cursorY;

  const branchChildren = Array.isArray(canopyRoot.children)
    ? canopyRoot.children
    : [];

  if (branchChildren.length > 0 && branchingRootAxial) {
    const hubNode = branchingRootAxial as AxialScrollNode;
    const isSmallTree = stats.totalNodes <= 24;
    const majorR = isSmallTree ? 50 : stats.totalNodes <= 65 ? 42 : 34;
    const childR = isSmallTree ? 42 : stats.totalNodes <= 65 ? 34 : 26;
    const majorFont = isSmallTree ? 22 : stats.totalNodes <= 65 ? 19 : 16;
    const childFont = isSmallTree ? 19 : stats.totalNodes <= 65 ? 16 : 13;
    const rowStepY = isSmallTree ? 166 : 138;

    const placeSubtreeInSpan = (
      branchNode: PosterTreeNode,
      parentAxial: AxialScrollNode,
      xMin: number,
      xMax: number,
      yTop: number,
      side: 'center' | 'right' | 'left',
      depthLevel: number,
      colorIdx: number
    ): number => {
      const centerX = side === 'center' ? spineX : (xMin + xMax) / 2;
      const isMajor = depthLevel === 1;
      const isLeaf = !branchNode.children || branchNode.children.length === 0;
      const r = isMajor ? majorR : Math.max(24, childR - Math.max(0, depthLevel - 2) * 3);
      const fSize = isMajor
        ? majorFont
        : Math.max(12, childFont - Math.max(0, depthLevel - 2) * 1.5);

      const axialNode: AxialScrollNode = {
        id: branchNode.id,
        node: branchNode,
        name: branchNode.name,
        title: branchNode.title,
        biographyNote: branchNode.biographyNote,
        yearsLabel: formatNodeYears(branchNode),
        isSpineAncestor: false,
        isRoot: false,
        isMajorSpine: isMajor,
        isLeaf,
        depth: depthLevel,
        side,
        x: centerX,
        y: yTop,
        radius: r,
        fontSize: Math.round(fSize),
        colorVariant: isMajor
          ? colorCycle[colorIdx % colorCycle.length]
          : isLeaf
            ? 'parchment'
            : 'gold',
      };
      nodes.push(axialNode);
      nodeLookup.set(axialNode.id, axialNode);

      const midY = (parentAxial.y + yTop) / 2;
      edges.push({
        id: `scroll_edge_${parentAxial.id}_${axialNode.id}`,
        fromX: parentAxial.x,
        fromY: parentAxial.y,
        toX: centerX,
        toY: yTop,
        pathD:
          Math.abs(parentAxial.x - centerX) < 3
            ? `M ${parentAxial.x.toFixed(1)} ${parentAxial.y.toFixed(1)} L ${centerX.toFixed(1)} ${yTop.toFixed(1)}`
            : `M ${parentAxial.x.toFixed(1)} ${parentAxial.y.toFixed(1)} C ${parentAxial.x.toFixed(1)} ${midY.toFixed(1)}, ${centerX.toFixed(1)} ${midY.toFixed(1)}, ${centerX.toFixed(1)} ${yTop.toFixed(1)}`,
        isSpineEdge: Math.abs(parentAxial.x - spineX) < 3 && Math.abs(centerX - spineX) < 3,
        strokeWidth: isMajor ? 4.2 : 2.5,
      });

      const kids = Array.isArray(branchNode.children) ? branchNode.children : [];
      if (kids.length === 0) return yTop + r;

      if (kids.length === 1) {
        return placeSubtreeInSpan(
          kids[0],
          axialNode,
          xMin,
          xMax,
          yTop + rowStepY,
          side,
          depthLevel + 1,
          colorIdx + 1
        );
      }

      const spanW = Math.max(r * 2 + 24, xMax - xMin);
      const minChildSlotW = childR * 2 + 34;
      const maxPerRow = Math.max(1, Math.floor(spanW / minChildSlotW));
      let deepestY = yTop + r;

      if (side === 'center' && kids.length >= 2 && kids.length <= maxPerRow) {
        const totalBandW = Math.min(
          usableHalfWidth * 1.72,
          kids.length * Math.max(minChildSlotW, 190)
        );
        const slotW = totalBandW / kids.length;
        const rightEdge = spineX + totalBandW / 2;

        kids.forEach((kNode, kIdx) => {
          const cMax = rightEdge - kIdx * slotW;
          const cMin = cMax - slotW;
          const mid = (cMin + cMax) / 2;
          const childSide: 'right' | 'left' | 'center' =
            mid > spineX + 10 ? 'right' : mid < spineX - 10 ? 'left' : 'center';
          const bottom = placeSubtreeInSpan(
            kNode,
            axialNode,
            cMin,
            cMax,
            yTop + rowStepY,
            childSide,
            depthLevel + 1,
            colorIdx + kIdx + 1
          );
          if (bottom > deepestY) deepestY = bottom;
        });
        return deepestY;
      }

      if (kids.length <= maxPerRow) {
        const kidWeights = kids.map((k) => Math.max(1, analyzePosterTree(k).leafCount));
        const sumW = kidWeights.reduce((a, b) => a + b, 0);
        let rightCursor = xMax;
        kids.forEach((kNode, kIdx) => {
          const wFrac = kidWeights[kIdx] / sumW;
          const cSpan = Math.max(minChildSlotW * 0.85, spanW * wFrac);
          const cMax = rightCursor;
          const cMin = Math.max(xMin, rightCursor - cSpan);
          rightCursor = cMin;
          const bottom = placeSubtreeInSpan(
            kNode,
            axialNode,
            cMin,
            cMax,
            yTop + rowStepY,
            side,
            depthLevel + 1,
            colorIdx + kIdx
          );
          if (bottom > deepestY) deepestY = bottom;
        });
      } else {
        let curRowY = yTop + rowStepY;
        for (let rStart = 0; rStart < kids.length; rStart += maxPerRow) {
          const rowSlice = kids.slice(rStart, rStart + maxPerRow);
          const slotW = spanW / rowSlice.length;
          let rowDeepest = curRowY + childR;
          rowSlice.forEach((kNode, colIdx) => {
            const cMax = xMax - colIdx * slotW;
            const cMin = cMax - slotW;
            const bottom = placeSubtreeInSpan(
              kNode,
              axialNode,
              cMin,
              cMax,
              curRowY,
              side,
              depthLevel + 1,
              colorIdx + rStart + colIdx
            );
            if (bottom > rowDeepest) rowDeepest = bottom;
          });
          deepestY = Math.max(deepestY, rowDeepest);
          curRowY = rowDeepest + 92;
        }
      }

      return deepestY;
    };

    const pairCount = Math.floor(branchChildren.length / 2);
    const hasOddCenterBranch = branchChildren.length % 2 === 1;
    let tierY = cursorY;

    const spineClearance = 56;
    const wingSpan = usableHalfWidth - spineClearance;

    for (let p = 0; p < pairCount; p++) {
      const rightBranch = branchChildren[p * 2];
      const leftBranch = branchChildren[p * 2 + 1];

      const rightBottom = placeSubtreeInSpan(
        rightBranch,
        hubNode,
        spineX + spineClearance,
        spineX + spineClearance + wingSpan,
        tierY,
        'right',
        1,
        p * 2
      );
      const leftBottom = placeSubtreeInSpan(
        leftBranch,
        hubNode,
        spineX - spineClearance - wingSpan,
        spineX - spineClearance,
        tierY,
        'left',
        1,
        p * 2 + 1
      );

      tierY = Math.max(rightBottom, leftBottom) + (isSmallTree ? 155 : 124);
      spineEndY = Math.max(spineEndY, tierY - 70);
    }

    if (hasOddCenterBranch) {
      const oddBranch = branchChildren[branchChildren.length - 1];
      const oddY = pairCount > 0 ? tierY - 22 : cursorY;
      const oddBottom = placeSubtreeInSpan(
        oddBranch,
        hubNode,
        spineX - usableHalfWidth * 0.92,
        spineX + usableHalfWidth * 0.92,
        oddY,
        'center',
        1,
        branchChildren.length - 1
      );
      spineEndY = Math.max(spineEndY, oddY + majorR + 18);
      tierY = oddBottom + 96;
    }

    cursorY = Math.max(cursorY, tierY);
  }

  const minHeight = 2545;
  const contentBottom = Math.max(cursorY, spineEndY + 90);
  const footerHeightBlock = 350;
  const height = Math.max(minHeight, Math.round(contentBottom + footerHeightBlock));
  const footerTopY = height - margin - 266;
  const finalSpineEndY = Math.min(footerTopY - 42, Math.max(spineEndY, footerTopY - 120));

  return {
    mode: 'axial_scroll',
    width,
    height,
    margin,
    spineX,
    spineStartY,
    spineEndY: finalSpineEndY,
    headerBottomY,
    footerTopY,
    isLinearManuscript: false,
    topNasabCartouche,
    nodes,
    edges,
    stats,
    adaptiveFont: {
      titleSize: 62,
      subtitleSize: 25,
      bodyBoxSize: 19,
    },
  };
}

/**
 * ALGORITHM 3: Structured Orthogonal Card Grid Layout (Template 7 — Modern Juthori Platform View)
 * Renders the COMPLETE unified hierarchy matching «شجرتي» 100%:
 * - All authorized upper root stations (e.g., يوسف الهمداني -> ⋯ اتصال نسبي موثق ⋯ -> الغيار -> سمالوس)
 *   as real tiered structural cards / verified-gap connectors directly above the entered family tree (`شريف -> كريم` & all branches)!
 * - Supports Royal Continuous Nasab Frieze at the base when `full_adam` is active.
 */
export function computeModernGridLayout(
  root: PosterTreeNode,
  rootAncestorsChain: string[],
  options?: PosterLayoutOptions
): ModernGridLayout {
  const stats = analyzePosterTree(root);
  const nLeaves = stats.leafCount;
  const nTotal = stats.totalNodes;

  // Resolve authorized upper structural stations (top-down: oldest root -> family house)
  const upperStationsTopDown: PosterTrunkStation[] = Array.isArray(
    options?.modernUpperStationsTopDown
  )
    ? options!.modernUpperStationsTopDown
    : normalizeStationsFromFallback(rootAncestorsChain, options?.trunkStations).reverse();

  const hasFrieze = Boolean(options?.royalNasabFriezeText?.trim());
  const friezeHeight = hasFrieze ? 118 : 0;

  const isTiny = nTotal <= 10 && nLeaves <= 6;
  const isSmall = !isTiny && nTotal <= 20 && nLeaves <= 10;
  const isMedium = !isTiny && !isSmall && nLeaves <= 28;
  const isCompact = !isTiny && !isSmall && !isMedium && nLeaves <= 85;

  const cardWidth = isTiny ? 276 : isSmall ? 240 : isMedium ? 206 : isCompact ? 168 : 138;
  const cardHeight = isTiny ? 118 : isSmall ? 110 : isMedium ? 96 : isCompact ? 82 : 70;
  const upperCardWidth = Math.round(cardWidth * 1.18);
  const upperCardHeight = isTiny ? 104 : 96;
  const gapPillHeight = 52;
  const hGap = isTiny ? 52 : isSmall ? 42 : isMedium ? 32 : isCompact ? 24 : 18;
  const vGap = isTiny ? 74 : isSmall ? 68 : isMedium ? 64 : isCompact ? 58 : 52;
  const upperVGap = 48;
  const fontSize = isTiny ? 24 : isSmall ? 22 : isMedium ? 19 : isCompact ? 17 : 15;

  interface TidyNode {
    node: PosterTreeNode;
    depth: number;
    subtreeWidth: number;
    x: number;
    y: number;
    children: TidyNode[];
  }

  const measure = (node: PosterTreeNode, depth: number): TidyNode => {
    const kids = (Array.isArray(node.children) ? node.children : []).map((c) =>
      measure(c, depth + 1)
    );
    const childrenSpan =
      kids.length > 0
        ? kids.reduce((acc, k) => acc + k.subtreeWidth, 0) +
          (kids.length - 1) * hGap
        : 0;
    const ownW = depth === 0 ? Math.round(cardWidth * 1.12) : cardWidth;
    return {
      node,
      depth,
      subtreeWidth: Math.max(ownW, childrenSpan),
      x: 0,
      y: 0,
      children: kids,
    };
  };

  const measuredRoot = measure(root, 0);

  const margin = 80;
  const headerBottomY = 304;
  const ancestorsStripY = headerBottomY + 24;
  const stageTopY = headerBottomY + 28;

  const contentWidth = Math.max(
    measuredRoot.subtreeWidth + margin * 2 + 180,
    upperCardWidth + margin * 2 + 320
  );
  const width = Math.max(1800, Math.round(contentWidth));
  const cx = width / 2;

  // Calculate total vertical height of upper structural spine + entered family tree
  const upperSpineTotalH = upperStationsTopDown.reduce((acc, st) => {
    const h = st.kind === 'verified_gap' ? gapPillHeight : upperCardHeight;
    return acc + h + upperVGap;
  }, 0);

  const rootCardH = Math.round(cardHeight * 1.1);
  const familyTreeHeight =
    stats.maxDepth === 0
      ? rootCardH
      : rootCardH + stats.maxDepth * (cardHeight + vGap);

  const rawTreeHeight = upperSpineTotalH + familyTreeHeight;

  const footerBlockH = 316 + (hasFrieze ? friezeHeight + 16 : 0);
  const minCanvasHeight = Math.round(width * 0.92);
  const neededHeight = stageTopY + rawTreeHeight + 128 + footerBlockH;
  const height = Math.max(minCanvasHeight, neededHeight);
  const footerTopY = height - margin - 236 - (hasFrieze ? friezeHeight + 16 : 0);

  const innerFrame = {
    x: margin,
    y: stageTopY,
    width: width - margin * 2,
    height: Math.max(rawTreeHeight + 92, footerTopY - stageTopY - 26),
  };

  const verticalPad = Math.max(
    42,
    Math.round((innerFrame.height - rawTreeHeight) / 2)
  );
  const treeStartY = innerFrame.y + verticalPad;

  const nodes: ModernGridNode[] = [];
  const edges: ModernGridEdge[] = [];

  // 1. Place Authorized Upper Structural Stations vertically along center axis `cx`
  let cursorY = treeStartY;
  let prevUpperNode: { id: string; bottomY: number } | null = null;

  upperStationsTopDown.forEach((st, idx) => {
    const isGap = st.kind === 'verified_gap';
    const w = isGap ? Math.min(340, upperCardWidth * 0.95) : upperCardWidth;
    const h = isGap ? gapPillHeight : upperCardHeight;
    const nodeId = `mod_upper_${st.id}_${idx}`;

    nodes.push({
      id: nodeId,
      node: {
        id: nodeId,
        name: st.name,
        title: st.roleLabel,
        badge: isGap ? undefined : 'موثق',
        children: [],
      },
      nodeKind: isGap ? 'verified_gap' : st.tier === 'gap' ? 'verified_gap' : st.tier,
      roleLabel: st.roleLabel,
      depth: -upperStationsTopDown.length + idx,
      isRoot: false,
      isLeaf: false,
      x: cx,
      y: cursorY,
      width: w,
      height: h,
      fontSize: isGap ? 17 : Math.max(18, fontSize + 1),
      generationIndex: 0,
    });

    if (prevUpperNode) {
      edges.push({
        id: `mod_upper_edge_${prevUpperNode.id}_${nodeId}`,
        parentId: prevUpperNode.id,
        childId: nodeId,
        pathD: `M ${cx.toFixed(1)} ${prevUpperNode.bottomY.toFixed(1)} L ${cx.toFixed(1)} ${cursorY.toFixed(1)}`,
        generationIndex: 0,
        isUpperSpineEdge: true,
      });
    }

    prevUpperNode = { id: nodeId, bottomY: cursorY + h };
    cursorY += h + upperVGap;
  });

  // 2. Place Entered Family Tree right beneath the lowest upper station (connected cleanly!)
  const familyStartY = cursorY;

  const place = (tNode: TidyNode, rightBoundX: number, topY: number) => {
    const centerX = rightBoundX - tNode.subtreeWidth / 2;
    tNode.x = centerX;
    tNode.y = topY;

    const w = tNode.depth === 0 ? Math.round(cardWidth * 1.12) : cardWidth;
    const h = tNode.depth === 0 ? rootCardH : cardHeight;

    nodes.push({
      id: tNode.node.id,
      node: tNode.node,
      nodeKind: 'member',
      depth: tNode.depth,
      isRoot: tNode.depth === 0,
      isLeaf: tNode.children.length === 0,
      x: centerX,
      y: topY,
      width: w,
      height: h,
      fontSize: tNode.depth === 0 ? fontSize + 2 : fontSize,
      generationIndex: tNode.depth,
    });

    if (tNode.depth === 0 && prevUpperNode) {
      const midY = (prevUpperNode.bottomY + topY) / 2;
      const dx = centerX - cx;
      const pathD =
        Math.abs(dx) < 2
          ? `M ${cx.toFixed(1)} ${prevUpperNode.bottomY.toFixed(1)} L ${centerX.toFixed(1)} ${topY.toFixed(1)}`
          : `M ${cx.toFixed(1)} ${prevUpperNode.bottomY.toFixed(1)} L ${cx.toFixed(1)} ${midY.toFixed(1)} L ${centerX.toFixed(1)} ${midY.toFixed(1)} L ${centerX.toFixed(1)} ${topY.toFixed(1)}`;
      edges.push({
        id: `mod_upper_link_root_${tNode.node.id}`,
        parentId: prevUpperNode.id,
        childId: tNode.node.id,
        pathD,
        generationIndex: 0,
        isUpperSpineEdge: true,
      });
    }

    if (tNode.children.length > 0) {
      const childrenTotalW =
        tNode.children.reduce((acc, k) => acc + k.subtreeWidth, 0) +
        (tNode.children.length - 1) * hGap;
      let cursorRight = centerX + childrenTotalW / 2;
      const parentBottomY = topY + h;
      const childTopY = parentBottomY + vGap;
      const midY = parentBottomY + vGap * 0.5;

      for (const child of tNode.children) {
        place(child, cursorRight, childTopY);
        const r = 12;
        const dx = child.x - centerX;
        let pathD: string;
        if (Math.abs(dx) < 2) {
          pathD = `M ${centerX.toFixed(1)} ${parentBottomY.toFixed(1)} L ${child.x.toFixed(1)} ${childTopY.toFixed(1)}`;
        } else {
          const sign = dx > 0 ? 1 : -1;
          const corner = Math.min(r, Math.abs(dx) * 0.4, vGap * 0.35);
          pathD = [
            `M ${centerX.toFixed(1)} ${parentBottomY.toFixed(1)}`,
            `L ${centerX.toFixed(1)} ${(midY - corner).toFixed(1)}`,
            `Q ${centerX.toFixed(1)} ${midY.toFixed(1)} ${(centerX + sign * corner).toFixed(1)} ${midY.toFixed(1)}`,
            `L ${(child.x - sign * corner).toFixed(1)} ${midY.toFixed(1)}`,
            `Q ${child.x.toFixed(1)} ${midY.toFixed(1)} ${child.x.toFixed(1)} ${(midY + corner).toFixed(1)}`,
            `L ${child.x.toFixed(1)} ${childTopY.toFixed(1)}`,
          ].join(' ');
        }

        edges.push({
          id: `grid_edge_${tNode.node.id}_${child.node.id}`,
          parentId: tNode.node.id,
          childId: child.node.id,
          pathD,
          generationIndex: tNode.depth,
        });

        cursorRight -= child.subtreeWidth + hGap;
      }
    }
  };

  const treeRightStart = (width + measuredRoot.subtreeWidth) / 2;
  place(measuredRoot, treeRightStart, familyStartY);

  const nasabFriezeBand: NasabFriezeBandBox | null = hasFrieze
    ? {
        x: margin,
        y: height - margin - 50 - friezeHeight - 14,
        width: width - margin * 2,
        height: friezeHeight,
        text: options!.royalNasabFriezeText!.trim(),
      }
    : null;

  return {
    mode: 'modern_grid',
    width,
    height,
    margin,
    headerBottomY,
    ancestorsStripY,
    treeStartY,
    footerTopY,
    innerFrame,
    nasabFriezeBand,
    nodes,
    edges,
    stats,
    adaptiveFont: {
      titleSize: Math.round(Math.min(68, Math.max(52, width * 0.028))),
      subtitleSize: Math.round(Math.min(28, Math.max(21, width * 0.012))),
      bodyBoxSize: Math.round(Math.min(20, Math.max(17, width * 0.009))),
    },
  };
}

export function computeHeritagePosterLayout(
  template: PosterTemplateId,
  root: PosterTreeNode,
  rootAncestorsChain: string[],
  options?: PosterLayoutOptions
): ComputedPosterLayout {
  const safeRoot = enforcePatrilinealPosterTree(root);
  const mode = getTemplateLayoutMode(template);
  if (mode === 'axial_scroll') {
    return computeOttomanScrollLayout(safeRoot, rootAncestorsChain, options);
  }
  if (mode === 'modern_grid') {
    return computeModernGridLayout(safeRoot, rootAncestorsChain, options);
  }
  return computeCanopyPosterLayout(
    safeRoot,
    rootAncestorsChain,
    template,
    options
  );
}

export function wrapArabicTextToLines(
  text: string,
  maxCharsPerLine: number
): string[] {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const safeMax = Math.max(8, Math.floor(maxCharsPerLine));
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      if (word.length <= safeMax) {
        current = word;
      } else {
        let rest = word;
        while (rest.length > safeMax) {
          lines.push(rest.slice(0, safeMax));
          rest = rest.slice(safeMax);
        }
        current = rest;
      }
      continue;
    }

    const candidate = `${current} ${word}`;
    if (candidate.length <= safeMax) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines;
}

export function wrapArabicTextLines(
  text: string,
  maxCharsPerLine: number,
  maxLines = 6
): string[] {
  const all = wrapArabicTextToLines(text, maxCharsPerLine);
  if (all.length <= maxLines) return all;
  const sliced = all.slice(0, maxLines);
  const last = sliced[maxLines - 1];
  const safeMax = Math.max(8, Math.floor(maxCharsPerLine));
  sliced[maxLines - 1] =
    last.length >= safeMax - 1 ? `${last.slice(0, safeMax - 2)}…` : `${last}…`;
  return sliced;
}

export const wrapArabicLines = wrapArabicTextToLines;
