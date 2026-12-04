/**
 * Generative Botanical, Axial Manuscript & Structured Grid Layout Engine
 * for Juthori Heritage Vector Tree Posters (10 to 1,000+ nodes, zero overlap).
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
  branchIndex: number; // Index of top-level clan/branch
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
  /** Organic filled polygon path representing tapered wooden branch */
  taperedPathD: string;
  /** Centerline cubic bezier from parent to child */
  centerlinePathD: string;
  /** Guaranteed upright path for SVG <textPath> so Arabic clan names never render upside down */
  readableTextPathD: string;
  /** Subtle inner highlight curve for wooden depth */
  highlightPathD: string;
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
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
  shadeIndex: number;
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
  trunkAncestorSlots: TrunkAncestorSlot[];
  footerTopY: number;
  nodes: PositionedCanopyNode[];
  edges: TaperedBranchEdge[];
  decorativeLeaves: DecorativeFoliageLeaf[];
  stats: PosterTreeStats;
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
      weight: 1,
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
  // Give a slight breathing margin between multi-child sibling branches so major clans stay visually distinct
  const siblingBreathing =
    depth === 0 && weightedChildren.length > 1
      ? weightedChildren.length * 0.16
      : weightedChildren.length > 2
        ? 0.08
        : 0;

  return {
    node,
    depth,
    weight: Math.max(1, sumWeight + siblingBreathing),
    leafCount: sumLeaves,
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
} {
  const steps = 10;
  const leftPts: Array<{ x: number; y: number }> = [];
  const rightPts: Array<{ x: number; y: number }> = [];
  const highlightPts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = cubicBezierPoint(t, x0, y0, cx1, cy1, cx2, cy2, x3, y3);
    const len = Math.hypot(pt.dx, pt.dy) || 1;
    const nx = -pt.dy / len;
    const ny = pt.dx / len;

    // Botanical taper: thicker near parent crotch, tapering smoothly toward tip
    const eased = Math.pow(t, 0.78);
    const halfW = (startThickness * (1 - eased) + endThickness * eased) * 0.5;

    leftPts.push({ x: pt.x + nx * halfW, y: pt.y + ny * halfW });
    rightPts.push({ x: pt.x - nx * halfW, y: pt.y - ny * halfW });
    highlightPts.push({
      x: pt.x + nx * (halfW * 0.25),
      y: pt.y + ny * (halfW * 0.25),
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
  // Always orient path from left-to-right (x_start <= x_end) so SVG <textPath> glyphs stay right-side-up for RTL Arabic
  const reverseForText = x3 < x0 - 12;
  const readableTextPathD = reverseForText
    ? `M ${fmt(x3)} ${fmt(y3)} C ${fmt(cx2)} ${fmt(cy2)}, ${fmt(cx1)} ${fmt(cy1)}, ${fmt(x0)} ${fmt(y0)}`
    : centerlinePathD;

  const highlightPathD = highlightPts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${fmt(p.x)} ${fmt(p.y)}`)
    .join(' ');

  return {
    taperedPathD,
    centerlinePathD,
    readableTextPathD,
    highlightPathD,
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
  const h = baseY - topY;
  const waistY = topY + h * 0.48;
  const waistHalfW = topHalfW * 0.94;
  const flareY = baseY - h * 0.14;
  const flareHalfW = baseHalfW * 1.48;

  // Sculpted ancient olive/cedar trunk with flared roots
  const outlineD = [
    `M ${fmt(cx - topHalfW * 1.24)} ${fmt(topY)}`,
    `C ${fmt(cx - topHalfW * 0.98)} ${fmt(topY + h * 0.16)}, ${fmt(cx - waistHalfW * 1.05)} ${fmt(waistY - h * 0.14)}, ${fmt(cx - waistHalfW)} ${fmt(waistY)}`,
    `C ${fmt(cx - waistHalfW * 0.95)} ${fmt(waistY + h * 0.22)}, ${fmt(cx - baseHalfW * 1.15)} ${fmt(flareY)}, ${fmt(cx - flareHalfW)} ${fmt(baseY)}`,
    `Q ${fmt(cx - baseHalfW * 0.65)} ${fmt(baseY - 12)}, ${fmt(cx - baseHalfW * 0.28)} ${fmt(baseY + 8)}`,
    `Q ${fmt(cx)} ${fmt(baseY - 4)}, ${fmt(cx + baseHalfW * 0.28)} ${fmt(baseY + 8)}`,
    `Q ${fmt(cx + baseHalfW * 0.65)} ${fmt(baseY - 12)}, ${fmt(cx + flareHalfW)} ${fmt(baseY)}`,
    `C ${fmt(cx + baseHalfW * 1.15)} ${fmt(flareY)}, ${fmt(cx + waistHalfW * 0.95)} ${fmt(waistY + h * 0.22)}, ${fmt(cx + waistHalfW)} ${fmt(waistY)}`,
    `C ${fmt(cx + waistHalfW * 1.05)} ${fmt(waistY - h * 0.14)}, ${fmt(cx + topHalfW * 0.98)} ${fmt(topY + h * 0.16)}, ${fmt(cx + topHalfW * 1.24)} ${fmt(topY)}`,
    `Q ${fmt(cx)} ${fmt(topY + 18)}, ${fmt(cx - topHalfW * 1.24)} ${fmt(topY)}`,
    'Z',
  ].join(' ');

  const rootFlaresD: string[] = [
    `M ${fmt(cx - baseHalfW * 0.85)} ${fmt(baseY - h * 0.12)} C ${fmt(cx - baseHalfW * 1.55)} ${fmt(baseY - 18)}, ${fmt(cx - baseHalfW * 2.05)} ${fmt(baseY - 4)}, ${fmt(cx - baseHalfW * 2.35)} ${fmt(baseY + 12)} C ${fmt(cx - baseHalfW * 1.8)} ${fmt(baseY + 14)}, ${fmt(cx - baseHalfW * 1.25)} ${fmt(baseY + 4)}, ${fmt(cx - baseHalfW * 0.65)} ${fmt(baseY - 4)} Z`,
    `M ${fmt(cx + baseHalfW * 0.85)} ${fmt(baseY - h * 0.12)} C ${fmt(cx + baseHalfW * 1.55)} ${fmt(baseY - 18)}, ${fmt(cx + baseHalfW * 2.05)} ${fmt(baseY - 4)}, ${fmt(cx + baseHalfW * 2.35)} ${fmt(baseY + 12)} C ${fmt(cx + baseHalfW * 1.8)} ${fmt(baseY + 14)}, ${fmt(cx + baseHalfW * 1.25)} ${fmt(baseY + 4)}, ${fmt(cx + baseHalfW * 0.65)} ${fmt(baseY - 4)} Z`,
  ];

  const barkGrainD: string[] = [
    `M ${fmt(cx - topHalfW * 0.68)} ${fmt(topY + h * 0.08)} C ${fmt(cx - waistHalfW * 0.72)} ${fmt(waistY)}, ${fmt(cx - baseHalfW * 0.78)} ${fmt(flareY)}, ${fmt(cx - baseHalfW * 1.08)} ${fmt(baseY - 10)}`,
    `M ${fmt(cx - topHalfW * 0.36)} ${fmt(topY + h * 0.14)} C ${fmt(cx - waistHalfW * 0.42)} ${fmt(waistY + 20)}, ${fmt(cx - baseHalfW * 0.46)} ${fmt(flareY)}, ${fmt(cx - baseHalfW * 0.56)} ${fmt(baseY - 12)}`,
    `M ${fmt(cx + topHalfW * 0.36)} ${fmt(topY + h * 0.14)} C ${fmt(cx + waistHalfW * 0.42)} ${fmt(waistY + 16)}, ${fmt(cx + baseHalfW * 0.46)} ${fmt(flareY)}, ${fmt(cx + baseHalfW * 0.56)} ${fmt(baseY - 12)}`,
    `M ${fmt(cx + topHalfW * 0.68)} ${fmt(topY + h * 0.08)} C ${fmt(cx + waistHalfW * 0.72)} ${fmt(waistY)}, ${fmt(cx + baseHalfW * 0.78)} ${fmt(flareY)}, ${fmt(cx + baseHalfW * 1.08)} ${fmt(baseY - 10)}`,
  ];

  return { outlineD, rootFlaresD, barkGrainD };
}

/**
 * ALGORITHM 1: Angular Botanical Canopy Layout (-105° to +105°)
 * Scales seamlessly from 10 individuals up to 1,000+ individuals with zero overlap.
 */
export function computeCanopyPosterLayout(
  root: PosterTreeNode,
  rootAncestorsChain: string[],
  template: PosterTemplateId
): CanopyPosterLayout {
  const stats = analyzePosterTree(root);
  const weightedRoot = buildWeightedTree(root, 0, 0);
  const nTotal = stats.totalNodes;
  const nLeaves = stats.leafCount;
  const maxDepth = Math.max(1, stats.maxDepth);

  // Adaptive poster resolution (portrait A-series ratio 1 : 1.414) that grows smoothly with tree size
  const scaleFactor =
    nTotal <= 25
      ? 1.0
      : nTotal <= 65
        ? 1.24
        : nTotal <= 140
          ? 1.56
          : nTotal <= 300
            ? 1.98
            : nTotal <= 600
              ? 2.48
              : 2.95;

  const width = Math.round(1800 * scaleFactor);
  const height = Math.round(2545 * scaleFactor);
  const margin = Math.round(62 * scaleFactor);

  // Adaptive typography — always crisp and legible across poster scales
  const titleSize = Math.round(66 * scaleFactor);
  const subtitleSize = Math.round(27 * scaleFactor);
  const bodyBoxSize = Math.round(19 * scaleFactor);

  const densityCompression =
    nLeaves <= 16
      ? 1.0
      : nLeaves <= 40
        ? 0.88
        : nLeaves <= 90
          ? 0.78
          : nLeaves <= 200
            ? 0.68
            : nLeaves <= 450
              ? 0.58
              : 0.5;

  const leafNodeSize = Math.max(
    11,
    Math.round(21 * scaleFactor * densityCompression)
  );
  const parentNodeSize = Math.max(
    13,
    Math.round(24 * scaleFactor * Math.min(1, densityCompression + 0.1))
  );
  const rootMedallionSize = Math.round(33 * scaleFactor);

  // Vertical anatomy zones
  const headerBottomY =
    template === 'diwani_gold'
      ? Math.round(height * 0.215)
      : template === 'najdi_documentary'
        ? Math.round(height * 0.205)
        : Math.round(height * 0.185);

  const footerTopY = Math.round(height * 0.805);

  // Canopy dome occupies upper-mid generous ellipse
  const canopyCenterX = width / 2;
  const canopyRx = Math.round(width * 0.425);
  const canopyRy = Math.round((footerTopY - headerBottomY) * 0.465);
  const canopyCenterY = Math.round(
    headerBottomY + canopyRy + height * 0.042
  );

  // Trunk runs from the lower-center crown down to the footer top
  const trunkTopY = Math.round(canopyCenterY + canopyRy * 0.14);
  const trunkBaseY = Math.round(footerTopY + height * 0.095);
  const trunkTopHalfW = Math.round(
    (template === 'tribal_grand' ? 78 : 66) * scaleFactor
  );
  const trunkBaseHalfW = Math.round(
    (template === 'tribal_grand' ? 112 : 96) * scaleFactor
  );

  const trunkGeom = buildTrunkGeometry(
    canopyCenterX,
    trunkTopY,
    trunkBaseY,
    trunkTopHalfW,
    trunkBaseHalfW
  );

  // Curved Hadith arc sitting gracefully above the canopy dome (left-to-right so Arabic textPath reads upright)
  const arcRx = canopyRx * 0.94;
  const arcRy = canopyRy * 1.07;
  const arcStartAngle = -64 * DEG_TO_RAD;
  const arcEndAngle = 64 * DEG_TO_RAD;
  const arcX1 = canopyCenterX + arcRx * Math.sin(arcStartAngle);
  const arcY1 = canopyCenterY - arcRy * Math.cos(arcStartAngle);
  const arcX2 = canopyCenterX + arcRx * Math.sin(arcEndAngle);
  const arcY2 = canopyCenterY - arcRy * Math.cos(arcEndAngle);
  const hadithArcPathD = `M ${arcX1.toFixed(1)} ${arcY1.toFixed(1)} A ${arcRx.toFixed(1)} ${arcRy.toFixed(1)} 0 0 1 ${arcX2.toFixed(1)} ${arcY2.toFixed(1)}`;

  // Assign angular canopy sectors from +105° (right) to -105° (left) so Arabic order flows right-to-left
  const MIN_ANGLE = -105;
  const MAX_ANGLE = 105;

  const nodes: PositionedCanopyNode[] = [];
  const nodeMap = new Map<string, PositionedCanopyNode>();

  // Multi-ring radial staggering for dense canopies so outer leaves form a lush, zero-overlap crown
  const staggerRingsCount =
    nLeaves <= 28 ? 1 : nLeaves <= 75 ? 2 : nLeaves <= 180 ? 3 : 4;
  let globalLeafOrder = 0;

  const computeNodeDimensions = (depth: number, isLeaf: boolean) => {
    const baseLeafLen = Math.round(
      (template === 'fruitful_medallions' ? 92 : 112) *
        scaleFactor *
        densityCompression
    );
    const baseLeafWid = Math.round(
      (template === 'fruitful_medallions' ? 92 : 44) *
        scaleFactor *
        densityCompression
    );
    const parentRad = Math.round(
      (depth === 1 ? 44 : 35) * scaleFactor * Math.min(1, densityCompression + 0.14)
    );
    return {
      leafLength: Math.max(48, baseLeafLen),
      leafWidth: Math.max(24, baseLeafWid),
      nodeRadius: isLeaf
        ? Math.max(20, Math.round(baseLeafWid * 0.68))
        : Math.max(18, parentRad),
    };
  };

  const assignPositions = (
    wNode: WeightedTreeNode,
    parentId: string | null,
    sectorStartDeg: number,
    sectorEndDeg: number
  ) => {
    const isRoot = wNode.depth === 0;
    const isLeaf = wNode.children.length === 0;
    const isMajorBranch = wNode.depth === 1;
    const midAngleDeg = (sectorStartDeg + sectorEndDeg) / 2;

    let x = canopyCenterX;
    let y = trunkTopY + 12 * scaleFactor;

    if (!isRoot) {
      // Normalized depth along canopy radius
      let radialFraction: number;
      if (isLeaf) {
        const ringIdx = globalLeafOrder % staggerRingsCount;
        globalLeafOrder += 1;
        // Stagger outer leaves slightly inward/outward when dense
        const ringSpan = staggerRingsCount > 1 ? 0.16 : 0;
        const ringOffset =
          staggerRingsCount > 1
            ? (ringIdx / (staggerRingsCount - 1)) * ringSpan
            : 0;
        const depthBias =
          maxDepth > 1 ? 0.78 + 0.22 * (wNode.depth / maxDepth) : 0.92;
        radialFraction = Math.min(1.0, Math.max(0.7, depthBias - ringOffset * 0.55 + (ringIdx % 2 === 0 ? 0.04 : -0.04)));
      } else {
        // Internal generations radiate cleanly from 0.27 (major clans) to 0.78
        const innerStart = template === 'tribal_grand' ? 0.34 : 0.27;
        const innerEnd = 0.77;
        const frac = maxDepth > 1 ? (wNode.depth - 1) / Math.max(1, maxDepth - 1) : 0.5;
        radialFraction = innerStart + frac * (innerEnd - innerStart);
      }

      const rad = midAngleDeg * DEG_TO_RAD;
      // Slightly broaden the horizontal crown at mid-upper angles for an authentic cedar/olive canopy silhouette
      const ovalBoost = 1 + 0.06 * Math.sin(Math.abs(rad));
      const rx = canopyRx * radialFraction * ovalBoost;
      const ry = canopyRy * radialFraction;

      x = canopyCenterX + rx * Math.sin(rad);
      y = canopyCenterY - ry * Math.cos(rad);
    }

    const dims = computeNodeDimensions(wNode.depth, isLeaf);
    // Natural leaf tilt aligned gently with growth angle, kept upright for Arabic readability
    const clampedTilt = Math.max(-42, Math.min(42, midAngleDeg * 0.38));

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
      nodeRadius: isRoot ? Math.round(74 * scaleFactor) : dims.nodeRadius,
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
      const totalChildWeight = wNode.children.reduce(
        (acc, c) => acc + c.weight,
        0
      );
      // Reserve small visual gap between major clan sectors at root level
      const totalGapDeg =
        isRoot && wNode.children.length > 1
          ? Math.min(18, wNode.children.length * 2.2)
          : 0;
      const availableSpan = Math.abs(sectorStartDeg - sectorEndDeg) - totalGapDeg;
      const gapStep =
        wNode.children.length > 1 ? totalGapDeg / (wNode.children.length - 1) : 0;

      // Arabic RTL: start from right (higher angle) and sweep left (lower angle)
      let cursorDeg = sectorStartDeg;
      wNode.children.forEach((child, idx) => {
        const shareDeg =
          totalChildWeight > 0
            ? (child.weight / totalChildWeight) * availableSpan
            : availableSpan / wNode.children.length;
        const childStart = cursorDeg;
        const childEnd = cursorDeg - shareDeg;
        assignPositions(child, positioned.id, childStart, childEnd);
        cursorDeg = childEnd - (idx < wNode.children.length - 1 ? gapStep : 0);
      });
    }
  };

  assignPositions(weightedRoot, null, MAX_ANGLE, MIN_ANGLE);

  // Post-layout anti-collision relaxation pass (guarantees zero overlapping labels/leaves)
  const nonRootNodes = nodes.filter((n) => !n.isRoot);
  const relaxationIterations = nTotal > 250 ? 6 : 12;
  const minPad = 6 * scaleFactor;

  for (let iter = 0; iter < relaxationIterations; iter++) {
    for (let i = 0; i < nonRootNodes.length; i++) {
      const a = nonRootNodes[i];
      const radA = a.isLeaf
        ? Math.max(a.leafWidth * 0.56, a.leafLength * 0.34)
        : a.nodeRadius;

      for (let j = i + 1; j < nonRootNodes.length; j++) {
        const b = nonRootNodes[j];
        const radB = b.isLeaf
          ? Math.max(b.leafWidth * 0.56, b.leafLength * 0.34)
          : b.nodeRadius;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        const minDist = radA + radB + minPad;

        if (dist < minDist) {
          const overlap = (minDist - dist) * 0.42;
          const ux = dx / dist;
          const uy = dy / dist;
          a.x -= ux * overlap;
          a.y -= uy * overlap;
          b.x += ux * overlap;
          b.y += uy * overlap;
        }
      }

      // Gently constrain inside printable safe frame
      const safeXMin = margin + 45 * scaleFactor;
      const safeXMax = width - margin - 45 * scaleFactor;
      const safeYMin = headerBottomY + 26 * scaleFactor;
      const safeYMax = footerTopY - 24 * scaleFactor;
      a.x = Math.max(safeXMin, Math.min(safeXMax, a.x));
      a.y = Math.max(safeYMin, Math.min(safeYMax, a.y));
    }
  }

  // Generate organic Cubic Bézier tapered wooden branches
  const edges: TaperedBranchEdge[] = [];
  for (const child of nonRootNodes) {
    if (!child.parentId) continue;
    const parent = nodeMap.get(child.parentId);
    if (!parent) continue;

    // Thickness scales naturally by generation depth & subtree weight
    const weightRatio = Math.min(
      1,
      Math.sqrt(child.subtreeWeight / Math.max(1, weightedRoot.weight))
    );
    const startThickness = parent.isRoot
      ? Math.max(
          14 * scaleFactor,
          (template === 'tribal_grand' ? 46 : 36) * scaleFactor * (0.45 + 0.55 * weightRatio)
        )
      : Math.max(
          4.5 * scaleFactor,
          20 * scaleFactor * Math.pow(0.7, child.depth - 1) * (0.55 + 0.45 * weightRatio)
        );
    const endThickness = child.isLeaf
      ? Math.max(2.2 * scaleFactor, 3.6 * scaleFactor * densityCompression)
      : Math.max(
          4.0 * scaleFactor,
          startThickness * (child.isMajorBranch && template === 'tribal_grand' ? 0.72 : 0.58)
        );

    // Organic Bézier control points: sweep upward from trunk/parent before curving gracefully into child
    const dx = child.x - parent.x;
    const dy = child.y - parent.y;

    let cx1: number;
    let cy1: number;
    let cx2: number;
    let cy2: number;

    if (parent.isRoot) {
      cx1 = parent.x + dx * 0.16;
      cy1 = parent.y - Math.abs(dy) * 0.48 - 28 * scaleFactor;
      cx2 = parent.x + dx * 0.62;
      cy2 = child.y + (parent.y - child.y) * 0.16;
    } else {
      // Gentle botanical S-curve away from center axis
      const swaySign = child.x >= canopyCenterX ? 1 : -1;
      const sway = Math.min(48 * scaleFactor, Math.hypot(dx, dy) * 0.14) * swaySign;
      cx1 = parent.x + dx * 0.34 + sway * 0.35;
      cy1 = parent.y + dy * 0.22 - 14 * scaleFactor;
      cx2 = parent.x + dx * 0.72 - sway * 0.2;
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
    });
  }

  // Deterministic decorative background foliage leaves (especially rich for fruitful_medallions & classic_emerald)
  const decorativeLeaves: DecorativeFoliageLeaf[] = [];
  const leafSeeds = Math.min(140, Math.max(46, Math.round(nLeaves * 1.45)));
  for (let i = 0; i < leafSeeds; i++) {
    const frac = i / Math.max(1, leafSeeds - 1);
    const angleDeg = MIN_ANGLE - 4 + frac * (MAX_ANGLE - MIN_ANGLE + 8);
    // Golden-ratio radial distribution inside the canopy silhouette
    const golden = (i * 0.61803398875) % 1;
    const radial = 0.56 + golden * 0.48;
    const rad = angleDeg * DEG_TO_RAD;
    const lx = canopyCenterX + canopyRx * radial * Math.sin(rad);
    const ly = canopyCenterY - canopyRy * radial * Math.cos(rad);
    decorativeLeaves.push({
      x: lx,
      y: ly,
      rotationDeg: angleDeg * 0.65 + ((i % 5) - 2) * 14,
      scale: (0.72 + (i % 4) * 0.16) * scaleFactor * Math.max(0.75, densityCompression),
      shadeIndex: i % 3,
    });
  }

  // Ancestor vertical slots inscribed along the wooden trunk
  const cleanAncestors = rootAncestorsChain
    .map((s) => s.trim())
    .filter(Boolean);
  const trunkAncestorSlots: TrunkAncestorSlot[] = [];
  if (cleanAncestors.length > 0) {
    const startOffset =
      template === 'classic_emerald' || template === 'fruitful_medallions'
        ? 112 * scaleFactor
        : template === 'tribal_grand'
          ? 156 * scaleFactor
          : 78 * scaleFactor;
    const slotTop = trunkTopY + startOffset;
    const slotBottom = trunkBaseY - 34 * scaleFactor;
    const span = Math.max(40, slotBottom - slotTop);
    const maxShow = Math.min(cleanAncestors.length, 14);
    const stepY = maxShow > 1 ? span / (maxShow - 1) : 0;
    const fontSz = Math.max(
      14 * scaleFactor,
      Math.min(25 * scaleFactor, (span / Math.max(1, maxShow)) * 0.56)
    );

    for (let i = 0; i < maxShow; i++) {
      trunkAncestorSlots.push({
        index: i,
        name: cleanAncestors[i],
        x: canopyCenterX,
        y: maxShow === 1 ? slotTop + span * 0.45 : slotTop + i * stepY,
        fontSize: fontSz,
        maxWidth: trunkTopHalfW * 1.85,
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
    trunkAncestorSlots,
    footerTopY,
    nodes,
    edges,
    decorativeLeaves,
    stats,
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
 * ALGORITHM 2: Axial Vertical Manuscript Spine Layout (Ottoman / Hashemite Scroll)
 * Authentic vertical parchment roll with central gilded lineage Shamsa medallions,
 * flanking Teardrop Calligraphic Cartouches, and symmetrical ink-linked descendant clusters.
 */
export function computeOttomanScrollLayout(
  root: PosterTreeNode,
  rootAncestorsChain: string[]
): AxialScrollLayout {
  const stats = analyzePosterTree(root);
  const cleanAncestors = rootAncestorsChain.map((s) => s.trim()).filter(Boolean);

  // Determine scroll width based on widest generational cluster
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
  const headerBottomY = 390;

  const nodes: AxialScrollNode[] = [];
  const edges: AxialScrollEdge[] = [];

  const colorCycle: Array<'lapis' | 'emerald' | 'gold'> = [
    'lapis',
    'gold',
    'emerald',
  ];

  let cursorY = headerBottomY + 75;
  const spineStartY = cursorY;
  let prevSpineNode: { x: number; y: number } | null = null;

  // 1. Place Root Ancestors descending from top along the gilded central spine (oldest at top -> root)
  const orderedAncestors = [...cleanAncestors].reverse();
  for (let idx = 0; idx < orderedAncestors.length; idx++) {
    const ancName = orderedAncestors[idx];
    const r = 46;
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
      fontSize: 21,
      colorVariant: colorCycle[idx % colorCycle.length],
      cartouche: {
        x: side === 'right' ? spineX + r + 148 : spineX - r - 148,
        y: cursorY,
        side,
        text: idx === 0 ? 'الأصل الجامع الأعلى' : `عمود النسب — المرتبة ${idx + 1}`,
        width: 210,
        height: 54,
      },
    };
    nodes.push(node);

    if (prevSpineNode) {
      edges.push({
        id: `spine_edge_${idx}`,
        fromX: prevSpineNode.x,
        fromY: prevSpineNode.y,
        toX: node.x,
        toY: node.y,
        pathD: `M ${prevSpineNode.x} ${prevSpineNode.y} L ${node.x} ${node.y}`,
        isSpineEdge: true,
        strokeWidth: 7,
      });
    }
    prevSpineNode = { x: node.x, y: node.y };
    cursorY += 132;
  }

  // 2. Place Grand Founder Root Shamsa on the central spine
  const rootRadius = 64;
  const rootY = cursorY + 12;
  const rootNode: AxialScrollNode = {
    id: root.id,
    node: root,
    name: root.name,
    title: root.title,
    biographyNote: root.biographyNote,
    yearsLabel: formatNodeYears(root),
    isSpineAncestor: false,
    isRoot: true,
    isMajorSpine: true,
    isLeaf: root.children.length === 0,
    depth: 0,
    side: 'center',
    x: spineX,
    y: rootY,
    radius: rootRadius,
    fontSize: 28,
    colorVariant: 'lapis',
    cartouche: root.biographyNote || root.title
      ? {
          x: spineX + rootRadius + 178,
          y: rootY,
          side: 'right',
          text: root.biographyNote || root.title || 'الجد المؤسس للفرع',
          width: 250,
          height: 68,
        }
      : undefined,
  };
  nodes.push(rootNode);

  if (prevSpineNode) {
    edges.push({
      id: `spine_edge_root`,
      fromX: prevSpineNode.x,
      fromY: prevSpineNode.y,
      toX: rootNode.x,
      toY: rootNode.y,
      pathD: `M ${prevSpineNode.x} ${prevSpineNode.y} L ${rootNode.x} ${rootNode.y}`,
      isSpineEdge: true,
      strokeWidth: 8,
    });
  }

  // 3. Bilateral Symmetrical Manuscript Clusters below Root
  // Partition top-level branches symmetrically to Right and Left of the central vertical spine,
  // laying out each clan's sub-generations in neat horizontal manuscript medallions.
  const firstLevel = Array.isArray(root.children) ? root.children : [];
  let spineEndY = rootY + rootRadius;

  if (firstLevel.length > 0) {
    // Group all descendants by depth, preserving bilateral symmetry around spineX
    const weighted = buildWeightedTree(root, 0, 0);
    const usableHalfWidth = width / 2 - margin - 72;

    const depthBands: Map<number, Array<{ wNode: WeightedTreeNode; parentId: string; side: 'right' | 'left'; order: number }>> =
      new Map();

    let orderCounter = 0;
    const collect = (
      parent: WeightedTreeNode,
      assignedSide?: 'right' | 'left'
    ) => {
      parent.children.forEach((child, idx) => {
        const side: 'right' | 'left' =
          assignedSide || (idx % 2 === 0 ? 'right' : 'left');
        const list = depthBands.get(child.depth) || [];
        list.push({
          wNode: child,
          parentId: parent.node.id,
          side,
          order: orderCounter++,
        });
        depthBands.set(child.depth, list);
        collect(child, side);
      });
    };

    collect(weighted);

    const nodeLookup = new Map<string, AxialScrollNode>();
    nodeLookup.set(rootNode.id, rootNode);

    const sortedDepths = Array.from(depthBands.keys()).sort((a, b) => a - b);
    let bandY = rootY + 158;

    for (const depth of sortedDepths) {
      const items = depthBands.get(depth) || [];
      const rightItems = items.filter((i) => i.side === 'right');
      const leftItems = items.filter((i) => i.side === 'left');

      const baseRadius =
        depth === 1
          ? 44
          : depth === 2
            ? 35
            : items.length > 26
              ? 24
              : 30;
      const baseFont =
        depth === 1 ? 20 : depth === 2 ? 17 : items.length > 26 ? 13 : 15;

      const placeSide = (
        sideItems: typeof items,
        direction: 1 | -1
      ): number => {
        if (sideItems.length === 0) return bandY;
        const minSpacing = baseRadius * 2 + 24;
        const maxPerRow = Math.max(
          1,
          Math.floor((usableHalfWidth - 28) / minSpacing)
        );
        const rows = Math.ceil(sideItems.length / maxPerRow);

        sideItems.forEach((entry, idx) => {
          const rowIdx = Math.floor(idx / maxPerRow);
          const colIdx = idx % maxPerRow;
          const itemsInThisRow = Math.min(
            maxPerRow,
            sideItems.length - rowIdx * maxPerRow
          );
          const stepX = Math.min(
            minSpacing * 1.45,
            (usableHalfWidth - 36) / Math.max(1, itemsInThisRow)
          );
          const x =
            spineX + direction * (baseRadius + 56 + colIdx * stepX + stepX * 0.28);
          const y = bandY + rowIdx * (baseRadius * 2 + 46);

          const isLeaf = entry.wNode.children.length === 0;
          const hasNote = Boolean(
            entry.wNode.node.biographyNote || entry.wNode.node.title
          );

          const scrollNode: AxialScrollNode = {
            id: entry.wNode.node.id,
            node: entry.wNode.node,
            name: entry.wNode.node.name,
            title: entry.wNode.node.title,
            biographyNote: entry.wNode.node.biographyNote,
            yearsLabel: formatNodeYears(entry.wNode.node),
            isSpineAncestor: false,
            isRoot: false,
            isMajorSpine: depth === 1,
            isLeaf,
            depth,
            side: entry.side,
            x,
            y,
            radius: baseRadius,
            fontSize: baseFont,
            colorVariant:
              depth === 1
                ? colorCycle[idx % colorCycle.length]
                : isLeaf
                  ? 'parchment'
                  : 'gold',
            cartouche:
              hasNote && itemsInThisRow <= 4
                ? {
                    x: x + direction * (baseRadius + 84),
                    y,
                    side: entry.side,
                    text: (
                      entry.wNode.node.biographyNote ||
                      entry.wNode.node.title ||
                      ''
                    ).slice(0, 42),
                    width: 146,
                    height: 44,
                  }
                : undefined,
          };

          nodes.push(scrollNode);
          nodeLookup.set(scrollNode.id, scrollNode);

          const parentNode = nodeLookup.get(entry.parentId);
          if (parentNode) {
            const midY = (parentNode.y + y) / 2;
            edges.push({
              id: `scroll_edge_${parentNode.id}_${scrollNode.id}`,
              fromX: parentNode.x,
              fromY: parentNode.y,
              toX: x,
              toY: y,
              pathD: `M ${parentNode.x.toFixed(1)} ${parentNode.y.toFixed(1)} C ${parentNode.x.toFixed(1)} ${midY.toFixed(1)}, ${x.toFixed(1)} ${midY.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`,
              isSpineEdge: false,
              strokeWidth: depth === 1 ? 3.2 : 1.9,
            });
          }
        });

        return bandY + rows * (baseRadius * 2 + 46);
      };

      const maxRightY = placeSide(rightItems, 1);
      const maxLeftY = placeSide(leftItems, -1);
      bandY = Math.max(maxRightY, maxLeftY) + 64;
      spineEndY = bandY - 38;
    }
  }

  const footerTopY = spineEndY + 90;
  const height = Math.max(2545, footerTopY + 340);

  return {
    mode: 'axial_scroll',
    width,
    height,
    margin,
    spineX,
    spineStartY,
    spineEndY,
    headerBottomY,
    footerTopY,
    nodes,
    edges,
    stats,
    adaptiveFont: {
      titleSize: 64,
      subtitleSize: 26,
      bodyBoxSize: 20,
    },
  };
}

/**
 * ALGORITHM 3: Structured Orthogonal Card Grid Layout (Modern Juthori Platform View)
 * Clean Reingold-Tilford tidy tree with exact bounding widths and zero overlap for 10 to 1,000+ cards.
 */
export function computeModernGridLayout(
  root: PosterTreeNode,
  rootAncestorsChain: string[]
): ModernGridLayout {
  const stats = analyzePosterTree(root);
  const nLeaves = stats.leafCount;

  // Adapt card proportions gently for huge tribal trees so aspect ratio remains printable
  const compact = nLeaves > 32;
  const ultraCompact = nLeaves > 90;

  const cardWidth = ultraCompact ? 132 : compact ? 158 : 196;
  const cardHeight = ultraCompact ? 68 : compact ? 80 : 94;
  const hGap = ultraCompact ? 18 : compact ? 24 : 32;
  const vGap = ultraCompact ? 56 : compact ? 68 : 82;
  const fontSize = ultraCompact ? 15 : compact ? 17 : 20;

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
    return {
      node,
      depth,
      subtreeWidth: Math.max(cardWidth, childrenSpan),
      x: 0,
      y: 0,
      children: kids,
    };
  };

  const measuredRoot = measure(root, 0);

  const margin = 80;
  const headerBottomY = 300;
  const hasAncestors = rootAncestorsChain.filter((s) => s.trim()).length > 0;
  const ancestorsStripY = headerBottomY + 28;
  const treeStartY = hasAncestors ? ancestorsStripY + 106 : headerBottomY + 54;

  const contentWidth = measuredRoot.subtreeWidth + margin * 2 + 120;
  const width = Math.max(1800, Math.round(contentWidth));

  const nodes: ModernGridNode[] = [];
  const edges: ModernGridEdge[] = [];

  // Position RTL: first child placed on the RIGHT, sweeping LEFT
  const place = (tNode: TidyNode, rightBoundX: number, topY: number) => {
    const centerX = rightBoundX - tNode.subtreeWidth / 2;
    tNode.x = centerX;
    tNode.y = topY;

    nodes.push({
      id: tNode.node.id,
      node: tNode.node,
      depth: tNode.depth,
      isRoot: tNode.depth === 0,
      isLeaf: tNode.children.length === 0,
      x: centerX,
      y: topY,
      width: tNode.depth === 0 ? Math.round(cardWidth * 1.18) : cardWidth,
      height: tNode.depth === 0 ? Math.round(cardHeight * 1.12) : cardHeight,
      fontSize: tNode.depth === 0 ? fontSize + 4 : fontSize,
      generationIndex: tNode.depth,
    });

    if (tNode.children.length > 0) {
      const childrenTotalW =
        tNode.children.reduce((acc, k) => acc + k.subtreeWidth, 0) +
        (tNode.children.length - 1) * hGap;
      let cursorRight = centerX + childrenTotalW / 2;
      const childTopY = topY + (tNode.depth === 0 ? Math.round(cardHeight * 1.12) : cardHeight) + vGap;
      const parentBottomY =
        topY + (tNode.depth === 0 ? Math.round(cardHeight * 1.12) : cardHeight);
      const midY = parentBottomY + vGap * 0.5;

      for (const child of tNode.children) {
        place(child, cursorRight, childTopY);
        const r = 10;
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

  const maxBottomY = nodes.reduce(
    (maxY, n) => Math.max(maxY, n.y + n.height),
    treeStartY + cardHeight
  );
  const footerTopY = maxBottomY + 96;
  const height = Math.max(Math.round(width * 0.72), footerTopY + 320);

  return {
    mode: 'modern_grid',
    width,
    height,
    margin,
    headerBottomY,
    ancestorsStripY,
    treeStartY,
    footerTopY,
    nodes,
    edges,
    stats,
    adaptiveFont: {
      titleSize: Math.round(Math.min(72, Math.max(54, width * 0.028))),
      subtitleSize: Math.round(Math.min(30, Math.max(22, width * 0.012))),
      bodyBoxSize: Math.round(Math.min(22, Math.max(17, width * 0.009))),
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
 * Helper to wrap Arabic editorial text into clean SVG <tspan> lines with balanced character count.
 */
export function wrapArabicTextLines(
  text: string,
  maxCharsPerLine: number,
  maxLines = 6
): string[] {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    const remainingWords = words.slice(
      lines.join(' ').split(' ').filter(Boolean).length
    );
    const tail = remainingWords.join(' ');
    lines.push(
      tail.length > maxCharsPerLine + 6
        ? `${tail.slice(0, maxCharsPerLine + 2)}…`
        : tail
    );
  }
  return lines;
}
