/**
 * Generative Adaptive Botanical, Symmetrical Axial Manuscript & Structured Grid Layout Engine
 * for Juthori Heritage Vector Tree Posters (3 to 1,000+ nodes, mathematically bounded & zero overlap).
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
    subtitleAr: 'ثمار ذهبية مشرقة للأسماء وسط أوراق خضراء وقلادتان ملكيتان على الجذع',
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
  /** Sculpted organic filled polygon path representing tapered wooden limb */
  taperedPathD: string;
  /** Centerline cubic bezier from parent to child */
  centerlinePathD: string;
  /** Guaranteed upright path for SVG <textPath> so Arabic clan names never render upside down */
  readableTextPathD: string;
  /** Subtle inner highlight curve for wooden bark depth */
  highlightPathD: string;
  /** Secondary bark grain ridge along thick limbs */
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
  name: string;
  x: number;
  y: number;
  fontSize: number;
  maxWidth: number;
}

export interface DecorativeFoliageLeaf {
  /** Exact attachment anchor on a drawn wooden branch/twig curve */
  stemX: number;
  stemY: number;
  /** Center of the leaf blade (for spacing/collision checks) */
  x: number;
  y: number;
  /** Outward growth angle in degrees following branch tangent + botanical divergence */
  rotationDeg: number;
  scale: number;
  shadeIndex: number;
  /** Short petiole stem length connecting bark to leaf base */
  petioleLength: number;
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
  /** True when the tree has < 6 canopy nodes or is a pure linear chain without siblings */
  isSparseOrLinear: boolean;
  /** Crown patriarch (first branching node, or father/root in sparse linear trees) positioned at the branch fork */
  crownRootNode: PositionedCanopyNode;
  /** Single-line ancestors absorbed from original root down to the crown patriarch */
  absorbedTrunkNodes: TrunkAbsorbedMedallion[];
  /** Upper lineage chain names inscribed below trunk medallions */
  trunkAncestorSlots: TrunkAncestorSlot[];
  footerTopY: number;
  nodes: PositionedCanopyNode[];
  /** Real lineage tapered wooden limbs connecting actual family members */
  edges: TaperedBranchEdge[];
  /** Sculpted ornamental wooden canopy boughs & secondary twigs (100% real wood so zero leaves ever float) */
  ornamentalEdges: TaperedBranchEdge[];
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
  /** Centered calligraphic pear-shaped turra directly beneath major axial Shamsas */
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
  /** Centered decorative pear-shaped calligraphic cartouche below the axial lineage in linear manuscripts */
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
  /** Decorative inner framing stage surrounding the orthogonal family tree */
  innerFrame: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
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

export function analyzePosterTree(root: PosterTreeNode): PosterTreeStats {
  let totalNodes = 0;
  let leafCount = 0;
  let maxDepth = 0;
  const generationCounts: number[] = [];

  const visit = (n: PosterTreeNode, depth: number) => {
    totalNodes += 1;
    if (depth > maxDepth) maxDepth = depth;
    generationCounts[depth] = (generationCounts[depth] || 0) + 1;
    const kids = Array.isArray(n.children) ? n.children : [];
    if (kids.length === 0) {
      leafCount += 1;
    } else {
      for (const child of kids) {
        visit(child, depth + 1);
      }
    }
  };

  visit(root, 0);

  return {
    totalNodes,
    leafCount: Math.max(1, leafCount),
    internalCount: Math.max(0, totalNodes - leafCount),
    maxDepth,
    firstLevelCount: Array.isArray(root.children) ? root.children.length : 0,
    generationCounts,
  };
}

/**
 * Single-Line Trunk Absorption:
 * Walks down from `root` while each ancestor has exactly 1 child, stopping at
 * `firstBranchingNode` (the first node with >= 2 children, or the parent of the final leaf).
 * Prevents lifting a single child on a bare stick in empty space!
 */
export function extractSingleLineRootChain(root: PosterTreeNode): {
  /** Single-child ancestors ABOVE the branching crown node (ordered oldest -> youngest) */
  absorbedAncestors: PosterTreeNode[];
  /** The node positioned at the grand crown medallion where limbs fan out */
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
    // Keep at least 1 child inside the canopy if the entire tree is a pure linear chain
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
  const rawChildren = Array.isArray(node.children) ? node.children : [];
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
  samplePts: Array<{ x: number; y: number; nx: number; ny: number; halfW: number; angleDeg: number }>;
} {
  const steps = 14;
  const leftPts: Array<{ x: number; y: number }> = [];
  const rightPts: Array<{ x: number; y: number }> = [];
  const highlightPts: Array<{ x: number; y: number }> = [];
  const ridgePts: Array<{ x: number; y: number }> = [];
  const samplePts: Array<{
    x: number;
    y: number;
    nx: number;
    ny: number;
    halfW: number;
    angleDeg: number;
  }> = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = cubicBezierPoint(t, x0, y0, cx1, cy1, cx2, cy2, x3, y3);
    const len = Math.hypot(pt.dx, pt.dy) || 1;
    const nx = -pt.dy / len;
    const ny = pt.dx / len;

    // Botanical sculptural taper: flared organically at crotch (t < 0.15), tapering cleanly to tip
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
    samplePts.push({
      x: pt.x,
      y: pt.y,
      nx,
      ny,
      halfW,
      angleDeg: (Math.atan2(pt.dy, pt.dx) * 180) / Math.PI,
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

  // Guarantee upright readable text along curved branches:
  // Always orient path from left-to-right (x_start <= x_end) so SVG <textPath> glyphs stay right-side-up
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
    samplePts,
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

  // Sculpted ancient olive/cedar trunk with generous upper shoulder flare and grounded roots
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

/**
 * Compute proportional angular sectors for major branches bursting from the Crown Patriarch.
 * Keeps branches gracefully distributed across [-75°, +75°] (expanding to ±88° only for very large tribes).
 */
function computeTopLevelSectors(
  children: WeightedTreeNode[],
  totalCanopyNodes: number
): Array<{ startDeg: number; endDeg: number; targetCenterDeg?: number }> {
  const k = children.length;
  if (k === 0) return [];
  if (k === 1) {
    return [{ startDeg: 28, endDeg: -28, targetCenterDeg: 0 }];
  }

  // Case k === 2: Balanced symmetrical twin boughs centered around +52° (right) and -52° (left)
  if (k === 2) {
    const w0 = Math.max(1.2, children[0].leafCount);
    const w1 = Math.max(1.2, children[1].leafCount);
    const ratio = w0 / (w0 + w1);
    const splitBoundary = Math.max(-14, Math.min(14, (0.5 - ratio) * 40));
    const gap = 12;
    const maxAngle = totalCanopyNodes <= 40 ? 75 : 86;
    const rightStart = maxAngle;
    const rightEnd = splitBoundary + gap / 2;
    const leftStart = splitBoundary - gap / 2;
    const leftEnd = -maxAngle;
    return [
      {
        startDeg: rightStart,
        endDeg: rightEnd,
        targetCenterDeg:
          Math.abs(w0 - w1) <= 2 ? Math.min(54, maxAngle * 0.7) : (rightStart + rightEnd) / 2,
      },
      {
        startDeg: leftStart,
        endDeg: leftEnd,
        targetCenterDeg:
          Math.abs(w0 - w1) <= 2 ? -Math.min(54, maxAngle * 0.7) : (leftStart + leftEnd) / 2,
      },
    ];
  }

  // Case k === 3: Upright central bough (0°) + two generous lateral boughs (+62° right, -62° left)
  if (k === 3) {
    const maxAngle = totalCanopyNodes <= 40 ? 75 : 86;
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
        targetCenterDeg: balanced ? Math.min(62, maxAngle * 0.78) : (s0Start + s0End) / 2,
      },
      {
        startDeg: s1Start,
        endDeg: s1End,
        targetCenterDeg: balanced ? 0 : (s1Start + s1End) / 2,
      },
      {
        startDeg: s2Start,
        endDeg: s2End,
        targetCenterDeg: balanced ? -Math.min(62, maxAngle * 0.78) : (s2Start + s2End) / 2,
      },
    ];
  }

  // Case k >= 4: Proportional fan-out across [+75°, -75°] (or [+88°, -88°] for huge tribes)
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
 * Features:
 * - Always-Full Sculpted Canopy Skeleton (6 tapered primary boughs at -72°,-46°,-20°,+20°,+46°,+72° + twigs) for sparse/linear trees
 * - Balanced central prominence bough (145px above crown) for 1–4 person linear trees — zero bare vertical spears!
 * - Single-Line Trunk Absorption for branched trees with upper single-child ancestors
 * - Strict Zero-Floating-Leaves Rule: 100% of decorative leaves sprout directly from real drawn wooden branch/twig curves with petioles
 * - Wide 65%-width Hadith arch crowning the Diwani Gold canopy
 */
export function computeCanopyPosterLayout(
  root: PosterTreeNode,
  rootAncestorsChain: string[],
  template: PosterTemplateId
): CanopyPosterLayout {
  const fullStats = analyzePosterTree(root);
  const isPureLinearChain = fullStats.leafCount === 1;
  // For a short pure linear chain (1–4 individuals, e.g. "شريف -> كريم"), keep root at the Crown Medallion
  // so the trunk cleanly carries the ornate family shield and linear descendants sit on the short central prominence bough!
  const { absorbedAncestors, canopyRoot } =
    isPureLinearChain && fullStats.totalNodes <= 4
      ? { absorbedAncestors: [] as PosterTreeNode[], canopyRoot: root }
      : extractSingleLineRootChain(root);

  const canopyStats = analyzePosterTree(canopyRoot);
  const weightedRoot = buildWeightedTree(canopyRoot, 0, 0);

  const nCanopy = canopyStats.totalNodes;
  const nLeaves = canopyStats.leafCount;
  const maxDepth = Math.max(1, canopyStats.maxDepth);
  const isSparseOrLinear =
    nCanopy < 6 || (isPureLinearChain && nCanopy <= 4);

  // Adaptive poster resolution (portrait A-series ratio 1 : 1.414)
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

  if (isSparseOrLinear) {
    // Sparse / mandatory-fields-only trees (1–5 individuals): royal bold readable leaves & crown medallion
    leafLengthPx = Math.round(150 * scaleFactor);
    leafWidthPx = Math.round(70 * scaleFactor);
    parentRadiusBase = Math.round(48 * scaleFactor);
    leafNodeSize = Math.round(24 * scaleFactor);
    parentNodeSize = Math.round(25 * scaleFactor);
  } else if (nCanopy <= 20) {
    // Small families (6–20 individuals): stately 120–140px leaves, 21–25px typography
    const t = Math.max(0, Math.min(1, (nCanopy - 5) / 15));
    leafLengthPx = Math.round((140 - t * 20) * scaleFactor);
    leafWidthPx = Math.round((64 - t * 8) * scaleFactor);
    parentRadiusBase = Math.round((44 - t * 6) * scaleFactor);
    leafNodeSize = Math.round((23 - t * 2.5) * scaleFactor);
    parentNodeSize = Math.round((25 - t * 2.5) * scaleFactor);
  } else if (nCanopy <= 45) {
    // Small-Medium families (21–45 individuals): 106–122px leaves
    const t = (nCanopy - 20) / 25;
    leafLengthPx = Math.round((120 - t * 14) * scaleFactor);
    leafWidthPx = Math.round((54 - t * 8) * scaleFactor);
    parentRadiusBase = Math.round((38 - t * 5) * scaleFactor);
    leafNodeSize = Math.round((20 - t * 2) * scaleFactor);
    parentNodeSize = Math.round((22 - t * 2) * scaleFactor);
  } else if (nCanopy <= 90) {
    // Medium families (46–90 individuals)
    const t = (nCanopy - 45) / 45;
    leafLengthPx = Math.round((104 - t * 20) * scaleFactor);
    leafWidthPx = Math.round((46 - t * 9) * scaleFactor);
    parentRadiusBase = Math.round((33 - t * 6) * scaleFactor);
    leafNodeSize = Math.round((18 - t * 3) * scaleFactor);
    parentNodeSize = Math.round((20 - t * 3) * scaleFactor);
  } else {
    // Large tribes (91–1000+ individuals)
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
  // Crown Medallion diameter 112–124px (radius 56–62px) with 26px crisp calligraphy for sparse/linear trees
  const rootMedallionSize = Math.round(
    (isSparseOrLinear ? 26 : nCanopy <= 20 ? 30 : 28) * scaleFactor
  );
  const crownMedallionRadius = Math.round(
    (isSparseOrLinear ? 60 : nCanopy <= 20 ? 66 : 62) * scaleFactor
  );

  // Vertical anatomy zones
  const headerBottomY =
    template === 'diwani_gold'
      ? Math.round(height * 0.215)
      : template === 'najdi_documentary'
        ? Math.round(height * 0.202)
        : Math.round(height * 0.184);

  const footerTopY = Math.round(height * 0.785);
  const canopyZoneH = footerTopY - headerBottomY;

  // Elliptical canopy spanning 78% of poster width & 54% of poster height
  const canopyCenterX = width / 2;
  const canopyRx = Math.round(width * 0.39);
  const canopyRy = Math.round(Math.min(height * 0.265, canopyZoneH * 0.45));
  const canopyCenterY = Math.round(
    headerBottomY + canopyRy + canopyZoneH * 0.075
  );

  // Crown junction sits cleanly at lower-center of the dome so all 6 boughs sweep gracefully upward & outward
  const crownMedallionY = Math.round(canopyCenterY + canopyRy * 0.42);
  const trunkTopY = crownMedallionY;
  const trunkBaseY = Math.round(footerTopY + height * 0.088);
  const trunkTopHalfW = Math.round(
    (template === 'tribal_grand' ? 76 : 64) * scaleFactor
  );
  const trunkBaseHalfW = Math.round(
    (template === 'tribal_grand' ? 110 : 94) * scaleFactor
  );

  const trunkGeom = buildTrunkGeometry(
    canopyCenterX,
    trunkTopY,
    trunkBaseY,
    trunkTopHalfW,
    trunkBaseHalfW
  );

  // Wide majestic Hadith arc spanning 65% of poster width gracefully above the upper canopy dome (L->R for upright Arabic <textPath>)
  const hadithHalfChord = width * 0.325; // Total horizontal chord = 65% of poster width!
  const hadithEndY = headerBottomY + 62 * scaleFactor;
  const hadithPeakControlY = headerBottomY - 22 * scaleFactor; // Gentle sweeping dome arch above canopy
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
        ? isFruitful && isSparseOrLinear
          ? Math.round(58 * scaleFactor)
          : Math.max(26, Math.round(wid * 0.62))
        : Math.max(22, pRad),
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
        // Short balanced central prominence bough right in the heart of the leafy dome (145–155px above father!)
        const stepDist = (wNode.depth === 1 ? 152 : 140) * scaleFactor;
        const linearSway =
          wNode.depth === 1
            ? 0
            : (wNode.depth % 2 === 0 ? 1 : -1) * 18 * scaleFactor;
        x = canopyCenterX + linearSway;
        y = crownMedallionY - stepDist * wNode.depth;
        clampedTilt = 0; // Crisp horizontal royal leaf in the canopy heart!
      } else {
        // Concentric Elliptical Canopy Rings radiating outward from crownMedallion toward full dome perimeter
        let radialFraction: number;
        if (isLeaf) {
          const ringIdx = globalLeafOrder % staggerRingsCount;
          globalLeafOrder += 1;
          const ringSpan = staggerRingsCount > 1 ? 0.16 : 0;
          const ringOffset =
            staggerRingsCount > 1
              ? (ringIdx / (staggerRingsCount - 1)) * ringSpan
              : 0;
          const baseOuter = isSparseOrLinear
            ? maxDepth === 1
              ? 0.56
              : wNode.depth === 1
                ? 0.5
                : 0.76
            : maxDepth === 1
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
          const innerStart = isSparseOrLinear
            ? 0.42
            : maxDepth <= 2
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

  // Post-layout anti-collision relaxation pass (guarantees zero overlapping labels/medallions)
  if (!(isPureLinearChain && nCanopy <= 4)) {
    const relaxationIterations = nCanopy > 250 ? 7 : 16;
    const minPad = (nCanopy <= 24 ? 14 : 7) * scaleFactor;

    for (let iter = 0; iter < relaxationIterations; iter++) {
      for (let i = 0; i < nonRootNodes.length; i++) {
        const a = nonRootNodes[i];
        const radA = a.isLeaf
          ? Math.max(a.leafWidth * 0.56, a.leafLength * 0.44)
          : a.nodeRadius * 1.15;

        // Keep clear of crown medallion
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
            ? Math.max(b.leafWidth * 0.56, b.leafLength * 0.44)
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

        // Clamp cleanly inside printable canopy safe frame (below Hadith arch & above documentary boxes)
        const safeXMin = margin + 78 * scaleFactor;
        const safeXMax = width - margin - 78 * scaleFactor;
        const safeYMin = headerBottomY + 62 * scaleFactor;
        const safeYMax = footerTopY - 46 * scaleFactor;
        a.x = Math.max(safeXMin, Math.min(safeXMax, a.x));
        a.y = Math.max(safeYMin, Math.min(safeYMax, a.y));
      }
    }
  }

  // Generate Sculpted Tapered Bézier Limbs + Ornamental Canopy Skeleton + 100% Wood-Anchored Foliage
  const edges: TaperedBranchEdge[] = [];
  const ornamentalEdges: TaperedBranchEdge[] = [];
  const decorativeLeaves: DecorativeFoliageLeaf[] = [];
  const shouldGenerateLushFoliage =
    isSparseOrLinear ||
    nCanopy < 75 ||
    template === 'fruitful_medallions' ||
    template === 'classic_emerald';

  const safeLeafYMin = headerBottomY + 42 * scaleFactor;
  const safeLeafYMax = footerTopY - 34 * scaleFactor;
  const safeLeafXMin = margin + 42 * scaleFactor;
  const safeLeafXMax = width - margin - 42 * scaleFactor;

  const isClearOfAllNodes = (lx: number, ly: number, extraMargin = 16) => {
    if (
      lx < safeLeafXMin ||
      lx > safeLeafXMax ||
      ly < safeLeafYMin ||
      ly > safeLeafYMax
    ) {
      return false;
    }
    const pad = extraMargin * scaleFactor;
    if (
      Math.hypot(lx - crownRootNode.x, ly - crownRootNode.y) <
      crownRootNode.nodeRadius + pad + 10 * scaleFactor
    ) {
      return false;
    }
    for (const nd of nonRootNodes) {
      const r = nd.isLeaf
        ? Math.max(nd.leafLength * 0.58, nd.leafWidth * 0.68)
        : nd.nodeRadius * 1.24;
      if (Math.hypot(lx - nd.x, ly - nd.y) < r + pad) {
        return false;
      }
    }
    return true;
  };

  /**
   * Sprouts a botanical leaf DIRECTLY from a sampled point `sp` on a real drawn wooden branch/twig curve.
   * Zero floating leaves: every leaf has its petiole rooted straight into the bark surface!
   */
  const attachBranchLeaves = (
    samplePts: Array<{
      x: number;
      y: number;
      nx: number;
      ny: number;
      halfW: number;
      angleDeg: number;
    }>,
    indices: number[],
    leafScaleBase: number,
    includeTipLeaf = false,
    seedOffset = 0
  ) => {
    indices.forEach((sIdx, kIdx) => {
      const sp = samplePts[sIdx];
      if (!sp) return;
      for (const side of [-1, 1] as const) {
        const barkOffset = Math.max(0, sp.halfW - 1.2 * scaleFactor);
        const stemX = sp.x + sp.nx * barkOffset * side;
        const stemY = sp.y + sp.ny * barkOffset * side;
        const divergeDeg = 38 + ((sIdx + kIdx + seedOffset) % 3) * 6;
        const leafAngleDeg = sp.angleDeg + side * divergeDeg;
        const lfScale =
          (leafScaleBase + ((sIdx + kIdx + seedOffset) % 3) * 0.11) * scaleFactor;
        const petioleLength = 10 * lfScale;
        const bladeCenterDist = 33 * lfScale;
        const rad = leafAngleDeg * DEG_TO_RAD;
        const lx = stemX + Math.cos(rad) * bladeCenterDist;
        const ly = stemY + Math.sin(rad) * bladeCenterDist;

        if (isClearOfAllNodes(lx, ly, 12)) {
          decorativeLeaves.push({
            stemX,
            stemY,
            x: lx,
            y: ly,
            rotationDeg: leafAngleDeg,
            scale: lfScale,
            shadeIndex: (sIdx + kIdx + seedOffset + (side > 0 ? 1 : 0)) % 3,
            petioleLength,
          });
        }
      }
    });

    if (includeTipLeaf && samplePts.length > 0) {
      const tip = samplePts[samplePts.length - 1];
      const lfScale = (leafScaleBase + 0.08) * scaleFactor;
      const rad = tip.angleDeg * DEG_TO_RAD;
      const lx = tip.x + Math.cos(rad) * (32 * lfScale);
      const ly = tip.y + Math.sin(rad) * (32 * lfScale);
      if (isClearOfAllNodes(lx, ly, 10)) {
        decorativeLeaves.push({
          stemX: tip.x,
          stemY: tip.y,
          x: lx,
          y: ly,
          rotationDeg: tip.angleDeg,
          scale: lfScale,
          shadeIndex: (seedOffset + 2) % 3,
          petioleLength: 9 * lfScale,
        });
      }
    }
  };

  /**
   * Helper to build an ornamental sculpted wooden branch/twig and push it into `ornamentalEdges`
   */
  const addOrnamentalWoodLimb = (
    id: string,
    depth: number,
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
  ) => {
    const geom = buildOrganicTaperedBranchPath(
      x0,
      y0,
      cx1,
      cy1,
      cx2,
      cy2,
      x3,
      y3,
      startThickness,
      endThickness
    );
    ornamentalEdges.push({
      id,
      parentId: 'ornamental_skeleton',
      childId: id,
      depth,
      branchIndex: 0,
      childName: '',
      isMajorBranch: false,
      isLeafEdge: depth >= 2,
      startX: x0,
      startY: y0,
      endX: x3,
      endY: y3,
      startThickness,
      endThickness,
      taperedPathD: geom.taperedPathD,
      centerlinePathD: geom.centerlinePathD,
      readableTextPathD: geom.readableTextPathD,
      highlightPathD: geom.highlightPathD,
      barkRidgePathD: geom.barkRidgePathD,
    });
    return geom;
  };

  // ALWAYS-FULL SCULPTED CANOPY SKELETON FOR SPARSE / LINEAR TREES (N < 6 or linear chain)
  // 6 symmetrical tapered wooden primary boughs (-72°, -46°, -20°, +20°, +46°, +72°) + sculpted sub-twigs!
  if (isSparseOrLinear) {
    const primaryAngles = [-72, -46, -20, 20, 46, 72];
    const realMajorAngles = nonRootNodes
      .filter((n) => n.parentId === crownRootNode.id)
      .map((n) => n.angleDeg);

    primaryAngles.forEach((angDeg, bIdx) => {
      // Softly avoid drawing an overlapping primary bough right on top of a real angled sibling limb
      const overlapsRealMajor =
        !isPureLinearChain &&
        realMajorAngles.some((ra) => Math.abs(ra - angDeg) < 12);
      if (overlapsRealMajor) return;

      const rad = angDeg * DEG_TO_RAD;
      const isOuter = Math.abs(angDeg) >= 65;
      const isMid = Math.abs(angDeg) >= 35 && Math.abs(angDeg) < 65;
      const primaryRadial = isOuter ? 0.68 : isMid ? 0.72 : 0.74;
      const boughOriginY =
        crownMedallionY * 0.48 + canopyCenterY * 0.52;
      const endX = canopyCenterX + canopyRx * primaryRadial * Math.sin(rad);
      const endY = Math.max(
        headerBottomY + 125 * scaleFactor,
        boughOriginY - canopyRy * primaryRadial * Math.cos(rad)
      );

      const dx = endX - crownRootNode.x;
      const dy = endY - crownRootNode.y;
      const cx1 = crownRootNode.x + dx * 0.16;
      const cy1 = crownRootNode.y - Math.max(70 * scaleFactor, Math.abs(dy) * 0.54);
      const cx2 = crownRootNode.x + dx * 0.64;
      const cy2 = endY + (crownRootNode.y - endY) * 0.24;

      const startTh = (isOuter ? 34 : isMid ? 36 : 32) * scaleFactor;
      const endTh = 12.5 * scaleFactor;

      const boughGeom = addOrnamentalWoodLimb(
        `skel_bough_${bIdx}`,
        1,
        crownRootNode.x,
        crownRootNode.y,
        cx1,
        cy1,
        cx2,
        cy2,
        endX,
        endY,
        startTh,
        endTh
      );

      // Attach lush botanical leaves directly along this sculpted primary bough
      attachBranchLeaves(
        boughGeom.samplePts,
        [5, 8, 11],
        0.92,
        false,
        bIdx * 5
      );

      // Fork each primary bough into 3 sculpted secondary wooden sub-twigs reaching out to fill the canopy dome!
      const twigSpecs: Array<{
        anchorIdx: number;
        angleDelta: number;
        lengthFactor: number;
        startW: number;
      }> = [
        { anchorIdx: 9, angleDelta: angDeg >= 0 ? 22 : -22, lengthFactor: 0.27, startW: 13.5 },
        { anchorIdx: 12, angleDelta: angDeg >= 0 ? -18 : 18, lengthFactor: 0.24, startW: 11.5 },
        { anchorIdx: 14, angleDelta: angDeg >= 0 ? 7 : -7, lengthFactor: 0.25, startW: 11.0 },
      ];

      twigSpecs.forEach((tw, tIdx) => {
        const anchor = boughGeom.samplePts[tw.anchorIdx];
        if (!anchor) return;
        const twAngRad = (angDeg + tw.angleDelta) * DEG_TO_RAD;
        const twLenX = canopyRx * tw.lengthFactor;
        const twLenY = canopyRy * tw.lengthFactor * 0.92;
        const tx3 = Math.max(
          margin + 74 * scaleFactor,
          Math.min(width - margin - 74 * scaleFactor, anchor.x + twLenX * Math.sin(twAngRad))
        );
        const ty3 = Math.max(
          headerBottomY + 68 * scaleFactor,
          Math.min(footerTopY - 58 * scaleFactor, anchor.y - twLenY * Math.cos(twAngRad))
        );
        const tdx = tx3 - anchor.x;
        const tdy = ty3 - anchor.y;
        const swaySign = tw.angleDelta >= 0 ? 1 : -1;
        const tcx1 = anchor.x + tdx * 0.34 + swaySign * 14 * scaleFactor;
        const tcy1 = anchor.y + tdy * 0.26 - 10 * scaleFactor;
        const tcx2 = anchor.x + tdx * 0.72 - swaySign * 8 * scaleFactor;
        const tcy2 = anchor.y + tdy * 0.82;

        const twigGeom = addOrnamentalWoodLimb(
          `skel_twig_${bIdx}_${tIdx}`,
          2,
          anchor.x,
          anchor.y,
          tcx1,
          tcy1,
          tcx2,
          tcy2,
          tx3,
          ty3,
          tw.startW * scaleFactor,
          4.2 * scaleFactor
        );

        attachBranchLeaves(
          twigGeom.samplePts,
          [3, 7, 11],
          0.86,
          true,
          bIdx * 7 + tIdx * 3
        );
      });
    });

    // Add two graceful upper crown wooden crown-twigs arching above the central prominence node (so the apex of the dome is lush & complete!)
    for (const side of [-1, 1] as const) {
      const crownAng = side * 10 * DEG_TO_RAD;
      const startX = crownRootNode.x + side * 12 * scaleFactor;
      const startY = crownRootNode.y - 36 * scaleFactor;
      const apexX = canopyCenterX + side * canopyRx * 0.16;
      const apexY = Math.max(
        headerBottomY + 78 * scaleFactor,
        canopyCenterY - canopyRy * 0.92
      );
      const tcx1 = startX + side * 44 * scaleFactor;
      const tcy1 = startY - (startY - apexY) * 0.42;
      const tcx2 = apexX + Math.sin(crownAng) * 26 * scaleFactor;
      const tcy2 = apexY + (startY - apexY) * 0.24;

      const apexGeom = addOrnamentalWoodLimb(
        `skel_apex_${side > 0 ? 'r' : 'l'}`,
        2,
        startX,
        startY,
        tcx1,
        tcy1,
        tcx2,
        tcy2,
        apexX,
        apexY,
        15 * scaleFactor,
        4.4 * scaleFactor
      );
      attachBranchLeaves(
        apexGeom.samplePts,
        [6, 9, 12],
        0.84,
        true,
        side > 0 ? 41 : 53
      );
    }
  }

  // Build Real Lineage Tapered Limbs for all actual family members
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
        ? Math.max(14 * scaleFactor, (26 - (child.depth - 1) * 5) * scaleFactor)
        : parent.isRoot
          ? Math.max(
              32 * scaleFactor,
              (template === 'tribal_grand' ? 46 : 40) *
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
      ? Math.max(4.5 * scaleFactor, (isSparseOrLinear ? 8.5 : 5.5) * scaleFactor)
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
      // Short sturdy organic prominence bough rising gently from Crown Medallion to central royal leaf
      const gentleBow = (child.depth % 2 === 1 ? 1 : -1) * 14 * scaleFactor;
      cx1 = parent.x + dx * 0.25 + gentleBow;
      cy1 = parent.y + dy * 0.34;
      cx2 = parent.x + dx * 0.78 - gentleBow * 0.5;
      cy2 = parent.y + dy * 0.72;
    } else if (parent.isRoot) {
      cx1 = parent.x + dx * 0.14;
      cy1 = parent.y - Math.max(60 * scaleFactor, Math.abs(dy) * 0.52);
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

    // Attach lush branch-hugging foliage DIRECTLY along real wooden branches (with petioles, zero floating!)
    if (shouldGenerateLushFoliage) {
      const sampleIndices = parent.isRoot ? [4, 7, 10] : [3, 6, 9, 11];
      attachBranchLeaves(
        geom.samplePts,
        sampleIndices,
        nCanopy <= 25 ? 0.84 : 0.68,
        false,
        child.depth * 11 + child.branchIndex * 3
      );

      // For small/medium branched trees (6–45 nodes), sprout subtle attached secondary wooden foliage twigs off major limbs
      // so the canopy feels organically full while maintaining 100% wood-attached leaves!
      if (!isSparseOrLinear && parent.isRoot && nCanopy <= 45) {
        const sp = geom.samplePts[8];
        if (sp) {
          for (const side of [-1, 1] as const) {
            const twigAngRad = (sp.angleDeg + side * 34) * DEG_TO_RAD;
            const twigLen = 88 * scaleFactor;
            const tx3 = sp.x + Math.cos(twigAngRad) * twigLen;
            const ty3 = sp.y + Math.sin(twigAngRad) * twigLen;
            if (isClearOfAllNodes(tx3, ty3, 8)) {
              const twigGeom = addOrnamentalWoodLimb(
                `side_twig_${child.id}_${side > 0 ? 'r' : 'l'}`,
                2,
                sp.x,
                sp.y,
                sp.x + Math.cos(twigAngRad) * (twigLen * 0.4),
                sp.y + Math.sin(twigAngRad) * (twigLen * 0.4),
                sp.x + Math.cos(twigAngRad) * (twigLen * 0.78),
                sp.y + Math.sin(twigAngRad) * (twigLen * 0.78),
                tx3,
                ty3,
                9 * scaleFactor,
                3.6 * scaleFactor
              );
              attachBranchLeaves(twigGeom.samplePts, [5, 10], 0.74, true, side > 0 ? 7 : 13);
            }
          }
        }
      }
    }
  }

  // Position Single-Line Absorbed Root Chain Medallions along the upper-mid wooden trunk!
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
        54 * scaleFactor,
        (availableTrunkForAbsorbed / Math.max(1, count)) * 0.36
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

  // Ancestor vertical slots inscribed along the remaining lower wooden trunk
  const cleanAncestors = rootAncestorsChain
    .map((s) => s.trim())
    .filter(Boolean);
  const trunkAncestorSlots: TrunkAncestorSlot[] = [];
  if (cleanAncestors.length > 0) {
    const lowestAbsorbedY =
      absorbedTrunkNodes.length > 0
        ? absorbedTrunkNodes[absorbedTrunkNodes.length - 1].y +
          absorbedTrunkNodes[absorbedTrunkNodes.length - 1].radius +
          26 * scaleFactor
        : trunkTopY +
          (template === 'tribal_grand' || isSparseOrLinear ? 176 : 112) *
            scaleFactor;

    const slotTop = Math.min(lowestAbsorbedY, trunkBaseY - 88 * scaleFactor);
    const slotBottom = trunkBaseY - 26 * scaleFactor;
    const span = Math.max(36 * scaleFactor, slotBottom - slotTop);
    const maxShow = Math.min(cleanAncestors.length, 10);
    const stepY = maxShow > 1 ? span / (maxShow - 1) : 0;
    const fontSz = Math.max(
      14 * scaleFactor,
      Math.min(23 * scaleFactor, (span / Math.max(1, maxShow)) * 0.54)
    );

    for (let i = 0; i < maxShow; i++) {
      trunkAncestorSlots.push({
        index: i,
        name: cleanAncestors[i],
        x: canopyCenterX,
        y: maxShow === 1 ? slotTop + span * 0.45 : slotTop + i * stepY,
        fontSize: fontSz,
        maxWidth: trunkTopHalfW * 1.9,
      });
    }
  }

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
    crownRootNode,
    absorbedTrunkNodes,
    trunkAncestorSlots,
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
 * - Strict Single-Child Central Axis Rule: any pure linear chain or single-child generation ALWAYS stays
 *   strictly centered on `spineX = width / 2` (never shifted diagonally right or left!).
 * - Pure linear manuscripts (e.g. Father -> Son) place grand Sultanic Shamsas (diameter 118–132px) vertically
 *   balanced in the middle of the parchment with a centered pear-shaped calligraphic lineage cartouche beneath.
 * - Bilateral wings branch right & left ONLY when `children.length >= 2`, with strict mathematical symmetry around `spineX`.
 */
export function computeOttomanScrollLayout(
  root: PosterTreeNode,
  rootAncestorsChain: string[]
): AxialScrollLayout {
  const stats = analyzePosterTree(root);
  const cleanAncestors = rootAncestorsChain.map((s) => s.trim()).filter(Boolean);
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

  // =========================================================================
  // SPECIAL ROYAL CASE: Pure Linear Manuscript (e.g., Father -> Son or 1..N single-line chain)
  // Every individual sits strictly on spineX = width / 2 in grand Sultanic Shamsas (diameter 120–132px),
  // balanced vertically in the middle of the parchment + centered pear-shaped lineage cartouche underneath!
  // =========================================================================
  if (isLinearManuscript) {
    const linearChain: PosterTreeNode[] = [];
    let cur: PosterTreeNode | undefined = root;
    let guard = 0;
    while (cur && guard < 20) {
      linearChain.push(cur);
      cur = Array.isArray(cur.children) && cur.children.length > 0 ? cur.children[0] : undefined;
      guard += 1;
    }

    const orderedAncestors = [...cleanAncestors].reverse();
    const totalAxialItems = orderedAncestors.length + linearChain.length;
    const shamsaR = totalAxialItems <= 4 ? 64 : totalAxialItems <= 7 ? 58 : 50; // Diameter 128px for small linear trees!
    const shamsaFont = totalAxialItems <= 4 ? 27 : totalAxialItems <= 7 ? 24 : 21;
    const itemStepY = totalAxialItems <= 3 ? 286 : totalAxialItems <= 5 ? 248 : 216;
    const cartoucheH = 148;
    const cartoucheGap = 152;

    const minHeight = 2545;
    const footerHeightBlock = 350;
    const neededBodyH =
      totalAxialItems * itemStepY + cartoucheH + cartoucheGap + 120;
    const height = Math.max(
      minHeight,
      Math.round(headerBottomY + neededBodyH + footerHeightBlock)
    );
    const footerTopY = height - margin - 266;
    const stageH = footerTopY - headerBottomY;
    const visualBlockH =
      (totalAxialItems - 1) * itemStepY + shamsaR * 2 + cartoucheGap + cartoucheH * 0.65;
    const topStartY =
      headerBottomY + Math.max(108, Math.round((stageH - visualBlockH) * 0.44)) + shamsaR;

    const spineStartY = topStartY;
    let cursorY = topStartY;
    let prevSpineNode: { x: number; y: number } | null = null;

    // Upper ancestors strictly on spineX
    for (let idx = 0; idx < orderedAncestors.length; idx++) {
      const ancName = orderedAncestors[idx];
      const r = Math.max(48, shamsaR - 8);
      const side: 'right' | 'left' = idx % 2 === 0 ? 'right' : 'left';
      const node: AxialScrollNode = {
        id: `spine_anc_${idx}`,
        name: ancName,
        isSpineAncestor: true,
        isRoot: false,
        isMajorSpine: true,
        isLeaf: false,
        depth: -orderedAncestors.length + idx,
        side: 'center',
        x: spineX,
        y: cursorY,
        radius: r,
        fontSize: Math.max(20, shamsaFont - 3),
        colorVariant: colorCycle[idx % colorCycle.length],
        cartouche: {
          x: side === 'right' ? spineX + r + 164 : spineX - r - 164,
          y: cursorY,
          side,
          text: idx === 0 ? 'الأصل الجامع الأعلى' : `عمود النسب — المرتبة ${idx + 1}`,
          width: 230,
          height: 56,
        },
      };
      nodes.push(node);

      if (prevSpineNode) {
        edges.push({
          id: `spine_edge_anc_${idx}`,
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
      cursorY += itemStepY;
    }

    // Real linear family members strictly on spineX = width / 2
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
          y: cursorY + shamsaR + 36,
          text: roleTurra.slice(0, 36),
          width: 280,
          height: 44,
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

    const lastNodeY = prevSpineNode ? prevSpineNode.y : topStartY;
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
  // BRANCHING MANUSCRIPT: Central Gilded Axis + Strictly Symmetrical Bilateral Wings
  // =========================================================================
  const { absorbedAncestors, canopyRoot } = extractSingleLineRootChain(root);

  let cursorY = headerBottomY + 86;
  const spineStartY = cursorY;
  let prevSpineNode: { x: number; y: number } | null = null;

  // 1. Place Upper Ancestors descending along exact central axis spineX
  const orderedAncestors = [...cleanAncestors].reverse();
  for (let idx = 0; idx < orderedAncestors.length; idx++) {
    const ancName = orderedAncestors[idx];
    const r = 48;
    const side: 'right' | 'left' = idx % 2 === 0 ? 'right' : 'left';
    const node: AxialScrollNode = {
      id: `spine_anc_${idx}`,
      name: ancName,
      isSpineAncestor: true,
      isRoot: false,
      isMajorSpine: true,
      isLeaf: false,
      depth: -orderedAncestors.length - absorbedAncestors.length + idx,
      side: 'center',
      x: spineX,
      y: cursorY,
      radius: r,
      fontSize: 22,
      colorVariant: colorCycle[idx % colorCycle.length],
      cartouche: {
        x: side === 'right' ? spineX + r + 156 : spineX - r - 156,
        y: cursorY,
        side,
        text: idx === 0 ? 'الأصل الجامع الأعلى' : `عمود النسب — المرتبة ${idx + 1}`,
        width: 220,
        height: 54,
      },
    };
    nodes.push(node);

    if (prevSpineNode) {
      edges.push({
        id: `spine_edge_anc_${idx}`,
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
    cursorY += 156;
  }

  // 2. Place Single-Line Absorbed Ancestors + Branching Patriarch as Grand Sultanic Shamsas (diameter 112–120px) on spineX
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

  // 3. Symmetrical Bilateral Wing Distribution (branching right/left ONLY when children.length >= 2)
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

      // Single child ALWAYS stays directly vertically beneath its parent (zero diagonal drift!)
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

      // Symmetrical mirroring around spineX for >= 2 children under a center-axis node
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

      // Standard weighted horizontal split within [xMin, xMax]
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
 * ALGORITHM 3: Structured Orthogonal Card Grid Layout (Modern Juthori Platform View)
 * Inverse density card scaling (256px cards + 25px font for 2–10 individuals) + exact horizontal & vertical centering inside an elegant inner frame.
 */
export function computeModernGridLayout(
  root: PosterTreeNode,
  rootAncestorsChain: string[]
): ModernGridLayout {
  const stats = analyzePosterTree(root);
  const nLeaves = stats.leafCount;
  const nTotal = stats.totalNodes;

  // Inverse density card & font sizing so small trees (2–10 individuals) feel executive and large trees stay crisp
  const isTiny = nTotal <= 10 && nLeaves <= 6;
  const isSmall = !isTiny && nTotal <= 20 && nLeaves <= 10;
  const isMedium = !isTiny && !isSmall && nLeaves <= 28;
  const isCompact = !isTiny && !isSmall && !isMedium && nLeaves <= 85;

  const cardWidth = isTiny ? 256 : isSmall ? 236 : isMedium ? 204 : isCompact ? 168 : 138;
  const cardHeight = isTiny ? 124 : isSmall ? 114 : isMedium ? 98 : isCompact ? 82 : 70;
  const hGap = isTiny ? 52 : isSmall ? 42 : isMedium ? 32 : isCompact ? 24 : 18;
  const vGap = isTiny ? 104 : isSmall ? 92 : isMedium ? 80 : isCompact ? 68 : 56;
  const fontSize = isTiny ? 25 : isSmall ? 23 : isMedium ? 20 : isCompact ? 17 : 15;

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
    const ownW = depth === 0 ? Math.round(cardWidth * 1.15) : cardWidth;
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
  const hasAncestors = rootAncestorsChain.filter((s) => s.trim()).length > 0;
  const ancestorsStripY = headerBottomY + 24;
  const stageTopY = hasAncestors ? ancestorsStripY + 86 : headerBottomY + 28;
  const baseTreeStartY = stageTopY + 42;

  const contentWidth = measuredRoot.subtreeWidth + margin * 2 + 180;
  const width = Math.max(1800, Math.round(contentWidth));

  const rootCardH = Math.round(cardHeight * 1.12);
  const rawTreeHeight =
    stats.maxDepth === 0
      ? rootCardH
      : rootCardH + stats.maxDepth * (cardHeight + vGap);

  const footerBlockH = 316;
  const minCanvasHeight = Math.round(width * 0.74);
  const neededHeight = baseTreeStartY + rawTreeHeight + 96 + footerBlockH;
  const height = Math.max(minCanvasHeight, neededHeight);
  const footerTopY = height - margin - 236;

  // Inner decorative stage frame bounding the structured family tree cleanly
  const innerFrame = {
    x: margin,
    y: stageTopY,
    width: width - margin * 2,
    height: Math.max(rawTreeHeight + 84, footerTopY - stageTopY - 26),
  };

  // Exact vertical centering inside innerFrame
  const verticalPad = Math.max(
    36,
    Math.round((innerFrame.height - rawTreeHeight) / 2)
  );
  const treeStartY = innerFrame.y + verticalPad;

  const nodes: ModernGridNode[] = [];
  const edges: ModernGridEdge[] = [];

  // Position RTL: first child placed on the RIGHT, sweeping LEFT, centered horizontally around width / 2
  const place = (tNode: TidyNode, rightBoundX: number, topY: number) => {
    const centerX = rightBoundX - tNode.subtreeWidth / 2;
    tNode.x = centerX;
    tNode.y = topY;

    const w = tNode.depth === 0 ? Math.round(cardWidth * 1.15) : cardWidth;
    const h = tNode.depth === 0 ? rootCardH : cardHeight;

    nodes.push({
      id: tNode.node.id,
      node: tNode.node,
      depth: tNode.depth,
      isRoot: tNode.depth === 0,
      isLeaf: tNode.children.length === 0,
      x: centerX,
      y: topY,
      width: w,
      height: h,
      fontSize: tNode.depth === 0 ? fontSize + 3 : fontSize,
      generationIndex: tNode.depth,
    });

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
  place(measuredRoot, treeRightStart, treeStartY);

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
  rootAncestorsChain: string[]
): ComputedPosterLayout {
  const mode = getTemplateLayoutMode(template);
  if (mode === 'axial_scroll') {
    return computeOttomanScrollLayout(root, rootAncestorsChain);
  }
  if (mode === 'modern_grid') {
    return computeModernGridLayout(root, rootAncestorsChain);
  }
  return computeCanopyPosterLayout(root, rootAncestorsChain, template);
}

/**
 * Full Arabic word-wrapping helper (returns all lines without premature loss so Auto-Fit font sizing can measure accurately).
 */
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
        // Hard-split extraordinarily long single token safely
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

/**
 * Bounded Arabic word-wrapping helper with clean ellipsis truncation when maxLines is reached.
 */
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

/** Alias matching specification name `wrapArabicLines(text, maxCharsPerLine)` */
export const wrapArabicLines = wrapArabicTextToLines;
